"""Deployed Modal app that renders one chunk of a Segment Zero page on a T4 at FULL final settings.

modal deploy sz/ours/gpu/modal_render.py      (once; pipeline/render_hosts.py calls render_chunk by name)

The image holds Chrome, ffmpeg, Node 22 and the channel workspace built from sz/pack at a pinned commit (setup_ws.sh,
the sz-setup way; a new commit in REF = a new image layer, the cached clone never goes stale). Each call gets the page's
folder as a tar (an episode under sz/ws/episodes/<slug>, or nothing for the pack's engine demo), renders frames [a, b)
with `procs` parallel render.mjs processes on the one GPU (ANGLE on Vulkan, proven NVIDIA in the 12 Dec probe; a
SwiftShader renderer fails the call) and returns the joined MP4 bytes, the per-process s/frame lines and the
container's peak memory.

`q` is the render query. Production always uses FINAL_Q (owner: final settings stay FULL). Measurements may pass a
heavier query (e.g. every frame at 32 sub-frames) to time the worst case; a query that lowers any FINAL_Q value is
refused, so a cheaper render can never come out of this app.
"""

import io
import subprocess
import tarfile
import time
from pathlib import Path
from urllib.parse import parse_qs

import modal

HERE = Path(__file__).resolve().parent
REF = "0e985ace09d39a1089aa937300a8107cec57693a"   # pinned shorts-bot commit for sz/pack + setup_ws.sh
FINAL_Q = "s=2&mb=6&mbmax=32&sh=.7"
FLAGS = "--use-angle=vulkan --enable-features=Vulkan"
WS = "/sz/shorts-bot/sz/ws"
STAGGER_S = 12   # seconds between render process starts in one container
image = (modal.Image.from_registry("ubuntu:24.04", add_python="3.12")
         .apt_install("curl", "git", "ca-certificates", "xz-utils", "ffmpeg", "kmod", "libvulkan1", "libegl1", "libgl1",
                      "libgles2", "libglvnd0", "fonts-liberation", "gnupg")
         .run_commands("curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb"
                       " && apt-get update -qq && apt-get install -y -qq /tmp/chrome.deb && rm /tmp/chrome.deb",
                       "curl -fsSL https://nodejs.org/dist/v22.12.0/node-v22.12.0-linux-x64.tar.xz | tar -xJ -C /opt"
                       " && ln -s /opt/node-v22.12.0-linux-x64/bin/node /usr/local/bin/node"
                       " && ln -s /opt/node-v22.12.0-linux-x64/bin/npm /usr/local/bin/npm",
                       "mkdir -p /sz/shorts-bot && cd /sz/shorts-bot && git init -q"
                       " && git remote add origin https://github.com/DioEnterRight/shorts-bot.git"
                       f" && git fetch -q --depth 1 origin {REF} && git checkout -q FETCH_HEAD"
                       " && bash /sz/shorts-bot/sz/ours/setup_ws.sh")
         .env({"NVIDIA_DRIVER_CAPABILITIES": "all"})
         .add_local_file(str(HERE / "chrome.sh"), "/gpu/chrome.sh"))
app = modal.App("sz-render", image=image)


def not_lower(q):
    """True when query q keeps every FINAL_Q setting at least as high (more supersampling / sub-frames / shutter)"""
    f, g = parse_qs(FINAL_Q), parse_qs(q)
    return all(k in g and float(g[k][0]) >= float(v[0]) for k, v in f.items())


def peak_mem_mib():
    for f in ("/sys/fs/cgroup/memory.peak", "/sys/fs/cgroup/memory/memory.max_usage_in_bytes"):
        try:
            return round(int(Path(f).read_text().split()[0]) / 2 ** 20)
        except (OSError, ValueError):
            continue
    return None


def _prepare(page_tar, flags):
    """unpack the episode, write the LF launcher, prove the NVIDIA WebGL renderer; returns (env, probe stdout)"""
    if page_tar:
        with tarfile.open(fileobj=io.BytesIO(page_tar), mode="r:gz") as tf:
            tf.extractall(WS, filter="data")
    # the launcher may come from a Windows checkout (CRLF): a copy with LF line ends, executable
    Path("/tmp/chrome.sh").write_bytes(Path("/gpu/chrome.sh").read_bytes().replace(b"\r\n", b"\n"))
    Path("/tmp/chrome.sh").chmod(0o755)
    env = {"PATH": "/usr/local/bin:/usr/bin:/bin", "CHROME_PATH": "/tmp/chrome.sh", "SZ_GPU_FLAGS": flags, "HOME": "/root"}
    pr = subprocess.run(["node", "tools/test-render/render.mjs", "--out", "/tmp/probe.mp4"], cwd=WS, env=env,
                        capture_output=True, text=True, check=False)
    if "NVIDIA" not in pr.stdout:
        raise RuntimeError(f"no NVIDIA WebGL renderer (rc {pr.returncode}): " + (pr.stdout + pr.stderr)[-600:])
    return env, pr.stdout


@app.function(gpu="T4", cpu=4, memory=16384, timeout=3 * 3600, max_containers=10)
def render_chunk(page: str, a: int, b: int, page_tar: bytes = b"", procs: int = 3, fps: int = 30,
                 q: str = FINAL_Q, flags: str = FLAGS) -> dict:
    if not not_lower(q):
        raise ValueError(f"query {q!r} lowers the final settings {FINAL_Q}")
    t0 = time.time()
    env, gpu = _prepare(page_tar, flags)
    t_ready = time.time()
    n = max(1, min(procs, b - a))
    cuts = [a + (b - a) * i // n for i in range(n + 1)]

    def start(i):
        return subprocess.Popen(["node", "tools/render.mjs", page, "--q", q, "--t0", f"{cuts[i] / fps:.6f}",
                                 "--t1", f"{cuts[i + 1] / fps:.6f}", "--out", f"/tmp/c{i}.mp4"], cwd=WS, env=env,
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    ps = []
    for i in range(n):   # staggered: the pack's render.mjs gives a page 120 s to get READY, and n heavy pages
        ps.append(start(i))   # loading at once on 4 cores can miss it
        if i < n - 1:
            time.sleep(STAGGER_S)
    logs = [p.communicate()[0] for p in ps]
    redo = [i for i, p in enumerate(ps) if p.returncode]
    for i in redo:       # a failed sub-range runs once more on its own (no load contention), then fails the call
        p = start(i)
        logs[i] = "[retried alone] " + p.communicate()[0]
        if p.returncode:
            raise RuntimeError("render failed: " + " | ".join(x[-300:] for x in logs))
    t_done = time.time()
    Path("/tmp/list.txt").write_text("".join(f"file '/tmp/c{i}.mp4'\n" for i in range(n)))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "/tmp/list.txt", "-c", "copy",
                    "/tmp/chunk.mp4"], check=True)
    return {"mp4": Path("/tmp/chunk.mp4").read_bytes(), "renderer": [x for x in gpu.splitlines() if "renderer" in x],
            "logs": [x.strip().splitlines()[-2:] for x in logs], "retried": redo, "seconds": round(time.time() - t0, 1),
            "setup_s": round(t_ready - t0, 1), "render_s": round(t_done - t_ready, 1), "peak_mem_mib": peak_mem_mib()}


@app.function(gpu="T4", cpu=4, memory=16384, timeout=3600, max_containers=10)
def timing(page: str, frames: str, page_tar: bytes = b"", q: str = FINAL_Q, flags: str = FLAGS) -> str:
    """measurement only: sz/ours/gpu/timing.mjs (draw / grab / transfer and sub-frames per frame) on this GPU with
    these Chrome flags, plus GPU utilisation and load average sampled while it runs"""
    env, gpu = _prepare(page_tar, flags)
    mon = subprocess.Popen(["bash", "-c", "while true; do echo \"gpu $(nvidia-smi --query-gpu=utilization.gpu "
                            "--format=csv,noheader) load $(cut -d' ' -f1 /proc/loadavg)\"; sleep 5; done"],
                           stdout=subprocess.PIPE, text=True)
    t = subprocess.run(["node", "/sz/shorts-bot/sz/ours/gpu/timing.mjs", page, "--q", q, "--frames", frames], cwd=WS,
                       env=env, capture_output=True, text=True, check=False)
    mon.kill()
    return f"flags {flags}\n{[x for x in gpu.splitlines() if 'renderer' in x]}\n{t.stdout}{t.stderr[-800:]}\n" + \
        "\n".join(mon.stdout.read().splitlines()[-40:])
