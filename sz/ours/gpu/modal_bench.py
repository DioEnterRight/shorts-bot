"""Segment Zero full-final render check on a Modal T4 (same scripts as every Linux GPU host).

python -m modal run sz/ours/gpu/modal_bench.py --plist "1 2" --out <local dir>

The container gets Chrome + ffmpeg in the image; at run time host_setup.sh adds the NVIDIA graphics user-space for the
mounted driver version, clones the repo for sz/pack and builds sz/ws; probe.sh finds the Chrome flags that put WebGL on
the GPU (SwiftShader = failed run); timing.mjs splits one frame's time; bench.sh renders the demo (139 frames) at
FULL final settings with P parallel processes. Logs and MP4s come back to <local dir>.
"""

import io
import os
import tarfile
import time
from pathlib import Path

import modal

HERE = Path(__file__).resolve().parent
image = (modal.Image.from_registry("ubuntu:24.04", add_python="3.12")
         .apt_install("curl", "git", "ca-certificates", "xz-utils", "ffmpeg", "kmod", "pciutils", "libvulkan1",
                      "libegl1", "libgl1", "libgles2", "libglvnd0", "fonts-liberation", "gnupg")
         .run_commands("curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb"
                       " && apt-get update -qq && apt-get install -y -qq /tmp/chrome.deb && rm /tmp/chrome.deb")
         .env({"NVIDIA_DRIVER_CAPABILITIES": "all"})
         .add_local_dir(str(HERE), "/gpu"))
app = modal.App("sz-gpu-bench", image=image)


@app.function(gpu="T4", timeout=3 * 3600, cpu=4, memory=16384)
def bench(plist: str, ref: str, frames: int):
    import subprocess
    log = []

    def sh(cmd, timeout=3600):
        t = time.time()
        p = subprocess.run(["bash", "-lc", cmd], check=False, capture_output=True, text=True, timeout=timeout)
        out = (p.stdout or "") + (p.stderr or "")
        log.append(f"$ {cmd}\n{out}\n[rc {p.returncode}, {time.time() - t:.1f} s]\n")
        print(log[-1], flush=True)
        return out
    t0 = time.time()
    sh("cp -r /gpu /tmp/gpu && chmod +x /tmp/gpu/*.sh")
    sh(f"bash /tmp/gpu/host_setup.sh /tmp/szwork {ref}", 2400)
    log.append(f"SETUP_SECONDS {time.time() - t0:.1f}\n")
    g = "/tmp/szwork/shorts-bot/sz/ours/gpu"
    sh(f"mkdir -p {g} && cp /tmp/gpu/* {g}/ && chmod +x {g}/*.sh")
    env, ws = "source /tmp/szwork/env.sh; ", "/tmp/szwork/shorts-bot/sz/ws"
    pr = sh(env + f"bash {g}/probe.sh {ws}", 1800)
    best = ([x.split("=", 1)[1] for x in pr.splitlines() if x.startswith("BEST_FLAGS=")] or [""])[0].strip()
    log.append(f"BEST_FLAGS {best}\n")
    if best:
        e = env + f"export CHROME_PATH={g}/chrome.sh SZ_GPU_FLAGS='{best}'; "
        sh(e + f"cd {ws} && node {g}/timing.mjs engine/index.html --q 's=2&mb=6&mbmax=32&sh=.7' --frames 0,35,70,105,138", 1800)
        sh(e + f"bash {g}/bench.sh {ws} /tmp/out '{plist}' {frames}", 3 * 3600)
    log.append(f"TOTAL_SECONDS {time.time() - t0:.1f}\n")
    os.makedirs("/tmp/out", exist_ok=True)
    Path("/tmp/out/host_log.txt").write_text("".join(log))
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tf:
        tf.add("/tmp/out", arcname="out")
    return buf.getvalue()


@app.local_entrypoint()
def main(plist: str = "1 2", ref: str = "Dio/advisor-fable-1d80b0", frames: int = 139, out: str = "modal_out"):
    t = time.time()
    data = bench.remote(plist, ref, frames)
    Path(out).mkdir(parents=True, exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tf:
        tf.extractall(out, filter="data")
    print(f"done in {time.time() - t:.0f} s (incl. queue + image build) -> {out}")
