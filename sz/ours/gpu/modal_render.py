"""Deployed Modal app that renders one chunk of a Segment Zero page on a T4 at FULL final settings.

modal deploy sz/ours/gpu/modal_render.py      (once; pipeline/render_hosts.py calls render_chunk by name)

The image holds Chrome, ffmpeg, Node 22 and the channel workspace built from sz/pack at a given ref (setup_ws.sh,
the sz-setup way). Each call gets the page's folder as a tar (an episode under sz/ws/episodes/<slug>, or nothing for
the pack's engine demo), renders frames [a, b) with `procs` parallel render.mjs processes on the one GPU (ANGLE on
Vulkan, proven NVIDIA in the 12 Dec probe; a SwiftShader renderer fails the call) and returns the joined MP4 bytes.
"""

import io
import subprocess
import tarfile
import time
from pathlib import Path

import modal

HERE = Path(__file__).resolve().parent
REF = "Dio/advisor-fable-1d80b0"
FINAL_Q = "s=2&mb=6&mbmax=32&sh=.7"
FLAGS = "--use-angle=vulkan --enable-features=Vulkan"
WS = "/sz/shorts-bot/sz/ws"
image = (modal.Image.from_registry("ubuntu:24.04", add_python="3.12")
         .apt_install("curl", "git", "ca-certificates", "xz-utils", "ffmpeg", "kmod", "libvulkan1", "libegl1", "libgl1",
                      "libgles2", "libglvnd0", "fonts-liberation", "gnupg")
         .run_commands("curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb"
                       " && apt-get update -qq && apt-get install -y -qq /tmp/chrome.deb && rm /tmp/chrome.deb",
                       "curl -fsSL https://nodejs.org/dist/v22.12.0/node-v22.12.0-linux-x64.tar.xz | tar -xJ -C /opt"
                       " && ln -s /opt/node-v22.12.0-linux-x64/bin/node /usr/local/bin/node"
                       " && ln -s /opt/node-v22.12.0-linux-x64/bin/npm /usr/local/bin/npm",
                       f"mkdir -p /sz && git clone -q --depth 1 -b {REF} https://github.com/DioEnterRight/shorts-bot.git"
                       " /sz/shorts-bot && bash /sz/shorts-bot/sz/ours/setup_ws.sh")
         .env({"NVIDIA_DRIVER_CAPABILITIES": "all"})
         .add_local_file(str(HERE / "chrome.sh"), "/gpu/chrome.sh"))
app = modal.App("sz-render", image=image)


@app.function(gpu="T4", cpu=4, memory=16384, timeout=3 * 3600, max_containers=10)
def render_chunk(page: str, a: int, b: int, page_tar: bytes = b"", procs: int = 3, fps: int = 30) -> dict:
    t0 = time.time()
    if page_tar:
        with tarfile.open(fileobj=io.BytesIO(page_tar), mode="r:gz") as tf:
            tf.extractall(WS, filter="data")
    env = {"PATH": "/usr/local/bin:/usr/bin:/bin", "CHROME_PATH": "/gpu/chrome.sh", "SZ_GPU_FLAGS": FLAGS, "HOME": "/root"}
    subprocess.run(["chmod", "+x", "/gpu/chrome.sh"], check=True)
    gpu = subprocess.run(["node", "tools/test-render/render.mjs", "--out", "/tmp/probe.mp4"], cwd=WS, env=env,
                         capture_output=True, text=True, check=False).stdout
    if "NVIDIA" not in gpu:
        raise RuntimeError("no NVIDIA WebGL renderer: " + gpu[-400:])
    n = max(1, min(procs, b - a))
    cuts = [a + (b - a) * i // n for i in range(n + 1)]
    ps = [subprocess.Popen(["node", "tools/render.mjs", page, "--q", FINAL_Q, "--t0", f"{cuts[i] / fps:.6f}",
                            "--t1", f"{cuts[i + 1] / fps:.6f}", "--out", f"/tmp/c{i}.mp4"], cwd=WS, env=env,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for i in range(n)]
    logs = [p.communicate()[0] for p in ps]
    if any(p.returncode for p in ps):
        raise RuntimeError("render failed: " + " | ".join(x[-300:] for x in logs))
    Path("/tmp/list.txt").write_text("".join(f"file '/tmp/c{i}.mp4'\n" for i in range(n)))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "/tmp/list.txt", "-c", "copy",
                    "/tmp/chunk.mp4"], check=True)
    return {"mp4": Path("/tmp/chunk.mp4").read_bytes(), "renderer": [x for x in gpu.splitlines() if "renderer" in x],
            "logs": [x.strip().splitlines()[-2:] for x in logs], "seconds": round(time.time() - t0, 1)}
