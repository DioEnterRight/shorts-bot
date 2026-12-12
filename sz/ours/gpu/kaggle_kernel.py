"""Build a private Kaggle script kernel that runs the SZ GPU host check on a T4 x2 session.

python sz/ours/gpu/kaggle_kernel.py <out_dir> [--plist "1 2 4"] [--frames 139] [--probe-only]
then: kaggle kernels push -p <out_dir> --accelerator NvidiaTeslaT4   (token from ~/.kaggle, never printed)

The kernel embeds sz/ours/gpu/* (so it does not wait for a push), clones the repo for sz/pack, sets the host up
(host_setup.sh), finds the Chrome flags that give WebGL on the NVIDIA GPU (probe.sh), times one frame's parts
(timing.mjs) and renders the demo at full final quality (bench.sh). Results land in /kaggle/working (kernel output).
"""

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
FILES = ["host_setup.sh", "chrome.sh", "probe.sh", "timing.mjs", "bench.sh"]
RUNNER = r'''
import os, subprocess, sys, time
EMB = {emb}
CFG = {cfg}
W = "/kaggle/working"; WORK = "/tmp/szwork"
os.makedirs(W + "/out", exist_ok=True)
LOG = open(W + "/out/host_log.txt", "a")
def sh(cmd, timeout=3600):
    t = time.time(); print("$", cmd, flush=True); LOG.write("$ " + cmd + "\n")
    p = subprocess.run(["bash", "-lc", cmd], capture_output=True, text=True, timeout=timeout)
    out = (p.stdout or "") + (p.stderr or ""); print(out, flush=True); LOG.write(out + "\n[rc %d, %.1f s]\n" % (p.returncode, time.time() - t)); LOG.flush()
    return out
gdir = WORK + "/gpu"; os.makedirs(gdir, exist_ok=True)
for k, v in EMB.items():
    open(gdir + "/" + k, "w").write(v)
sh("chmod +x %s/*.sh" % gdir)
t0 = time.time(); sh("bash %s/host_setup.sh %s %s" % (gdir, WORK, CFG["ref"]), 2400)
LOG.write("SETUP_SECONDS %.1f\n" % (time.time() - t0))
G = WORK + "/shorts-bot/sz/ours/gpu"; sh("mkdir -p %s && cp %s/* %s/ && chmod +x %s/*.sh" % (G, gdir, G, G))
ENV = "source %s/env.sh; " % WORK; WS = WORK + "/shorts-bot/sz/ws"
pr = sh(ENV + "bash %s/probe.sh %s" % (G, WS), 1800)
best = ([l.split("=", 1)[1] for l in pr.splitlines() if l.startswith("BEST_FLAGS=")] or [""])[0].strip()
LOG.write("BEST_FLAGS " + best + "\n")
if best and not CFG["probe_only"]:
    E = ENV + "export CHROME_PATH=%s/chrome.sh SZ_GPU_FLAGS='%s'; " % (G, best)
    sh(E + "cd %s && node %s/timing.mjs engine/index.html --q 's=2&mb=6&mbmax=32&sh=.7' --frames 0,35,70,105,138" % (WS, G), 1800)
    sh(E + "bash %s/bench.sh %s %s/out '%s' %d" % (G, WS, W, CFG["plist"], CFG["frames"]), 6 * 3600)
LOG.write("TOTAL_SECONDS %.1f\n" % (time.time() - t0)); LOG.close()
'''


def kaggle_user():
    """the Kaggle user name from the CLI's own config (~/.kaggle), so no handle lives in the repo"""
    from kaggle.api.kaggle_api_extended import KaggleApi
    api = KaggleApi()
    api.authenticate()
    return api.get_config_value(api.CONFIG_NAME_USER)


def build(out, plist, frames, probe_only, ref, user=None):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    emb = {f: (HERE / f).read_text(encoding="utf-8") for f in FILES}
    cfg = {"plist": plist, "frames": frames, "probe_only": probe_only, "ref": ref}
    (out / "run.py").write_text(RUNNER.replace("{emb}", repr(emb)).replace("{cfg}", repr(cfg)), encoding="utf-8")
    meta = {"id": f"{user or kaggle_user()}/sz-gpu-host", "title": "sz-gpu-host", "code_file": "run.py", "language": "python",
            "kernel_type": "script", "is_private": "true", "enable_gpu": "true", "enable_tpu": "false",
            "enable_internet": "true", "machine_shape": "NvidiaTeslaT4", "dataset_sources": [],
            "competition_sources": [], "kernel_sources": [], "model_sources": []}
    (out / "kernel-metadata.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return out


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("out"); a.add_argument("--plist", default="1 2 4"); a.add_argument("--frames", type=int, default=139)
    a.add_argument("--probe-only", action="store_true"); a.add_argument("--ref", default="Dio/advisor-fable-1d80b0")
    a.add_argument("--user", help="Kaggle user name (default: from the kaggle CLI config)")
    x = a.parse_args()
    print(build(x.out, x.plist, x.frames, x.probe_only, x.ref, x.user))
