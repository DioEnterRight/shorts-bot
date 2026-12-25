"""python run_voxcpm2.py <workdir>   VoxCPM2 Q8 on the processor of a free runner: audio.cpp against llama.cpp-omni, same lines.
Public weights (SHA-256 or size checked) and a public sample voice. Loading and speaking are timed apart. Writes voxcpm2.json, keeps no audio."""
import hashlib
import json
import os
import re
import resource
import subprocess
import sys
import tarfile
import time
import urllib.request
import wave
from pathlib import Path

LINES = ["एक दुकानदार ने सुई का एक डिब्बा मँगवाया।", "फैक्ट्री ने हज़ार डिब्बे भेज दिए।", "दोपहर तक पूरी दुकान सुइयों से भर गई।",
         "खड़े होने की जगह नहीं बची, पर उसके पास एक लंबी दीवार थी।", "उसने दीवार पर एक बोर्ड टाँग दिया।", "एक सुई खरीदो, और साथ में एक कहानी मुफ्त ले जाओ।",
         "शाम तक बात पूरे बाज़ार में फैल गई।", "और रविवार को दुकान में सिर्फ कहानियाँ बची थीं।"]
AUDIOCPP = "https://github.com/0xShug0/audio.cpp"
HF = "https://huggingface.co"
Q8 = (f"{HF}/audio-cpp/audio.cpp-gguf/resolve/b0cc520b36ebcf0434a97184224a670677379895/VoxCPM2-GGUF/voxcpm2-q8_0.gguf",
      "8df1faf274e1bdeedef1fd9ddd6aba6632536f66f2e080991d2352af35ceef72")
OMNI = {"VoxCPM2-BaseLM-Q8_0.gguf": 1727309920, "VoxCPM2-Acoustic-F16.gguf": 1825096352}
SAID = "Some call me nature. Others call me Mother Nature. I've been here for over 4.5 billion years. 22,500 times longer than you."
THREADS = str(os.cpu_count() or 4)


def get(url, dest, sha=None, size=None):
    if not dest.exists():
        urllib.request.urlretrieve(url, dest)
    if size and dest.stat().st_size != size:
        sys.exit(f"wrong size: {dest.name}")
    if sha:
        h = hashlib.sha256()
        with open(dest, "rb") as f:
            while chunk := f.read(1 << 22):
                h.update(chunk)
        if h.hexdigest() != sha:
            sys.exit(f"SHA-256 mismatch: {dest.name}")
    return dest


def seconds(f):
    with wave.open(str(f)) as w:
        return w.getnframes() / w.getframerate()


def run(cmd, cwd, log):
    t = time.time()
    with open(log, "w") as f:
        code = subprocess.run([str(c) for c in cmd], cwd=cwd, stdout=f, stderr=subprocess.STDOUT, timeout=3000).returncode
    text = Path(log).read_text(errors="replace")
    if code:
        print(text[-3000:])
    return code, time.time() - t, text


def audiocpp(work):
    d = work / "acpp"
    d.mkdir(exist_ok=True)
    tar = get(f"{AUDIOCPP}/releases/download/v0.9.9/audio-v0.9.9-bin-ubuntu-x64-cpu-portable.tar.gz", work / "acpp.tar.gz")
    with tarfile.open(tar) as t:
        t.extractall(d, filter="data")
    cli = next(d.rglob("audiocpp_cli"))
    cli.chmod(0o755)
    model = get(Q8[0], work / "q8.gguf", sha=Q8[1])
    ref = get(f"{AUDIOCPP}/raw/v0.9.9/assets/resources/b.wav", work / "b.wav")
    out = {}
    for name, steps, lines, clone in (("load_and_one_short_line", 10, LINES[:1], True), ("steps_10", 10, LINES, True), ("steps_8", 8, LINES, True),
                                      ("steps_6", 6, LINES, True), ("steps_10_no_sample", 10, LINES, False)):
        o = work / f"a_{name}"
        o.mkdir(exist_ok=True)
        (work / "lines.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
        cmd = [cli, "--task", "clon" if clone else "tts", "--family", "voxcpm2", "--backend", "cpu", "--threads", THREADS, "--metrics", "--model", model,
               "--batch-text-file", work / "lines.txt", "--out-dir", o, "--num-inference-steps", steps]
        if clone:
            cmd += ["--voice-ref", ref, "--reference-text", SAID, "--request-option", "ultimate_clone=true"]
        code, took, log = run(cmd, cli.parent, work / f"a_{name}.log")
        talk = sum(seconds(f) for f in o.rglob("*.wav"))
        wall = [float(x) / 1000 for x in re.findall(r"metrics\[[^\]]*\]\.wall_ms=([\d.]+)", log)] or [float(x) / 1000 for x in re.findall(r"^metrics\.wall_ms=([\d.]+)", log, re.M)]
        out[name] = {"exit": code, "talk_s": round(talk, 1), "process_s": round(took, 1), "lines_s": [round(x, 1) for x in wall], "load_and_rest_s": round(took - sum(wall), 1),
                     "s_per_45s_without_load": round(sum(wall) / talk * 45) if talk and wall else None}
        print(name, out[name], flush=True)
    return out


def omni(work):
    d = work / "omni"
    t = time.time()
    subprocess.run(["git", "clone", "-q", "--depth", "1", "https://github.com/tc-mb/llama.cpp-omni.git", d], check=True)
    commit = subprocess.check_output(["git", "-C", d, "rev-parse", "HEAD"], text=True).strip()
    for c in (["cmake", "-B", "build", "-DCMAKE_BUILD_TYPE=Release"], ["cmake", "--build", "build", "--target", "voxcpm2-cli", "-j", THREADS]):
        if run(c, d, work / "omni_build.log")[0]:
            return {"commit": commit, "exit": "build failed"}
    out = {"commit": commit, "build_s": round(time.time() - t)}
    base, voice = (get(f"{HF}/DennisHuang648/VoxCPM2-GGUF/resolve/main/{n}", work / n, size=s) for n, s in OMNI.items())
    cli = next((d / "build").rglob("voxcpm2-cli"))
    (work / "omni_help.json").write_text(json.dumps(subprocess.run([cli, "--help"], capture_output=True, text=True).stdout[-3500:]))
    for i in (0, 3):                                    # a short and a long line, one process each: loading is in the time
        f = work / f"o_{i}.wav"
        code, took, log = run([cli, "--cpu", "-t", LINES[i], "-o", f, base, voice], d, work / f"o_{i}.log")
        times = [x.strip()[:160] for x in log.splitlines() if re.search(r"load|time|rtf|\bms\b|sec", x, re.I)][-14:]
        out[f"line_{i}"] = {"exit": code, "process_s": round(took, 1), "talk_s": round(seconds(f), 1) if f.exists() else 0, "its_own_times": times}
        print(i, out[f"line_{i}"], flush=True)
    return out


def main():
    work = Path(sys.argv[1]).resolve()
    res = {"engine": "voxcpm2-q8", "cpus": int(THREADS)}
    for name, job in (("audio.cpp", audiocpp), ("llama.cpp-omni", omni)):
        try:
            res[name] = job(work)
        except Exception as e:                          # one program failing must not hide the other's numbers
            res[name] = {"failed": f"{type(e).__name__}: {e}"[:300]}
        res["peak_mb_so_far_" + name] = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss // 1024
        (work / "voxcpm2.json").write_text(json.dumps(res, indent=1))


if __name__ == "__main__":
    main()
