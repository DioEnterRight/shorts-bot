"""Is the film's sound the same on every computer? One small fixed film, its voice made here from sines (no narrator, nothing private), mixed by the real mixer.

  python sz/ours/sound/mix_hash.py run     <folder>              mixes it and writes hashes.json (every stage) and samples.npz
  python sz/ours/sound/mix_hash.py compare <folder> <folder>     two runs: here twice, or this computer's against a runner's
  python sz/ours/sound/mix_hash.py check   [folder]              runs and compares with the committed reference mix_ref.json (made on Windows); exit 1 = not the same sound
  python sz/ours/sound/mix_hash.py ref     <folder>              makes that reference again (after a wanted change of the mixer)

Three answers, never mixed up:
  equal      every sample of the finished mix is the same (SHA-256 of its 16-bit samples)
  tolerance  other hashes, but no compared sample differs by more than TOL_STEPS of the 65536 steps and the difference lies TOL_DB under the mix. This is NOT "equal":
             it says that the two computers round differently, and the first stage that differs is named (another decoder build is the usual cause)
  different  anything else: another choice of sounds, another length, a real change in the sound
The reference holds one sample in EVERY (both channels), not the whole mix: `check` compares those, `compare` uses all of them.
"""

from __future__ import annotations

import base64
import hashlib
import json
import platform
import shutil
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import sz_loud, sz_sound

SR = sz_sound.SR
REF = Path(__file__).with_name("mix_ref.json")
EVERY = 31
TOL_STEPS, TOL_DB = 4, -70.0        # 4 steps = -78 dBFS
CODE = ("pipeline/sz_sound.py", "pipeline/sz_loud.py", "sz/ours/sound/mix_hash.py")
LINES = ["A clerk paid for one glove and a map.", "He put the glove on the night guard.", "The guard opened the door and the box.", "Then a crowd came in from the street.",
         "The glove had no guard in it.", "So the clerk kept the money and the key."]


def sha(x: bytes) -> str:
    return hashlib.sha256(x).hexdigest()


def episode(ep: Path) -> None:
    """Six short lines; each word is a buzz with its own colour. Rounded to 16 bits, so the last digit of a sine does not reach the mixer."""
    t, words, wav = .15, [], np.zeros(20 * SR)
    n = int(.22 * SR)
    for k, line in enumerate(LINES, 1):
        for w in line.split():
            r = np.random.default_rng(len(words))
            amp = r.integers(0, 1000, 40) ** 3 / 1e9
            x = sum(a / np.sqrt(h) * np.sin(2 * np.pi * 140 * h * np.arange(n) / SR) for h, a in enumerate(amp, 1)) * np.sqrt(np.hanning(n))
            i = round(t * SR)
            wav[i: i + n] += x / np.abs(x).max() * .5
            words.append({"i": len(words), "w": w, "t0": round(t, 3), "t1": round(t + .22, 3), "line": f"l{k}"})
            t += .25
        t += .28
    end = words[-1]["t1"]
    (ep / "audio").mkdir(parents=True, exist_ok=True)
    sz_sound.dump(ep / "lines.json", {"lang": "en", "mood": ["tense", "sly"], "twist": {"line": "l5"}, "lines": [{"id": f"l{k}", "text": s} for k, s in enumerate(LINES, 1)]})
    sz_sound.dump(ep / "timeline.json", {"dur": round(end + .3, 3), "film_dur": round(end + 1.35, 3), "words": words})
    sf.write(str(ep / "audio" / "vo.wav"), np.round(wav[: int((end + .3) * SR)] * 32767).astype(np.int16), SR, subtype="PCM_16")


def versions() -> dict:
    import scipy

    ff = subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True, check=True).stdout.split("\n")[0]
    return {"system": platform.system(), "machine": platform.machine(), "python": platform.python_version(), "numpy": np.__version__, "scipy": scipy.__version__, "ffmpeg": ff}


def run(out: Path) -> dict:
    """The stages in the order they are made: a difference is named by the first one that is not the same."""
    out = Path(out)
    ep = out / "hash_film"
    shutil.rmtree(ep, ignore_errors=True)
    episode(ep)
    idx = sz_sound.index(sz_sound.INDEX)        # the committed library only: no download, no approval of a day
    sz_sound.plan(ep, idx=idx, last=[])
    rep = sz_sound.mix(ep, "final", idx=idx)
    a = ep / "audio"
    pcm = lambda f: sf.read(str(f), dtype="int16", always_2d=True)[0]
    ev, mp = sz_sound.read(a / "events.json"), sz_sound.read(a / "music_plan.json")
    files = sorted({idx["sfx"][e["sfx"]]["file"] for e in ev} | {p["track"] for p in mp["parts"]})
    stages = {"voice": sha(pcm(a / "vo.wav").tobytes()), "plan": sha(json.dumps([ev, mp], sort_keys=True).encode())}
    stages["library files"] = sha("".join(sha((sz_sound.LIB / f).read_bytes()) for f in files).encode())
    stages["decoded sounds"] = sha("".join(sha(sz_loud.load(sz_sound.LIB / f).astype("<f4").tobytes()) for f in files).encode())
    for s in ("voice", "sfx", "music"):
        stages[f"{s} stem"] = sha(sf.read(str(a / "stems" / f"{s}.wav"), dtype="float32")[0].astype("<f4").tobytes())
    mix = pcm(a / "mix.wav")
    stages["mix"] = sha(mix.astype("<i2").tobytes())
    got = {"stages": stages, "samples": len(mix), "lufs": rep["numbers"]["lufs"], "true_peak": rep["numbers"]["true_peak"], "made_on": versions(),
           "code": sha(b"".join((ROOT / f).read_bytes().replace(b"\r\n", b"\n") for f in CODE))}
    sz_sound.dump(out / "hashes.json", got)
    np.savez_compressed(out / "samples.npz", mix=mix)
    return got


def differ(one: dict, two: dict, x: np.ndarray, y: np.ndarray) -> dict:
    """The answer for two runs and the samples of both."""
    first = next((s for s in one["stages"] if one["stages"][s] != two["stages"].get(s)), None)
    r = {"answer": "equal", "first_difference": first, "compared_samples": int(x.size)}
    if one["stages"]["mix"] == two["stages"]["mix"]:
        return r
    if one["samples"] != two["samples"] or x.shape != y.shape:
        return r | {"answer": "different", "why": f"{one['samples']} samples against {two['samples']}"}
    d = x.astype(np.int64) - y.astype(np.int64)
    under = float(10 * np.log10(max((d ** 2).mean(), 1e-12) / max((x.astype(np.float64) ** 2).mean(), 1e-12)))
    r |= {"largest_step": int(np.abs(d).max()), "share_that_differs": round(float((d != 0).mean()), 4), "difference_db_under_mix": round(under, 1)}
    chosen = [s for s in ("voice", "plan", "library files") if one["stages"][s] != two["stages"][s]]
    ok = not chosen and r["largest_step"] <= TOL_STEPS and under <= TOL_DB
    return r | {"answer": "tolerance" if ok else "different"} | ({"why": "not the same input: " + ", ".join(chosen)} if chosen else {})


def make_ref(out: Path) -> None:
    got = run(out)
    some = np.load(out / "samples.npz")["mix"][::EVERY]
    sz_sound.dump(REF, got | {"every": EVERY, "some": base64.b64encode(zlib.compress(some.astype("<i2").tobytes(), 9)).decode()})


def check(out: Path) -> dict:
    ref, got = sz_sound.read(REF), run(out)
    if ref["code"] != got["code"]:
        return {"answer": "different", "why": "the mixer's code changed after the reference: python sz/ours/sound/mix_hash.py ref <folder>, on the same computer as before"}
    some = np.frombuffer(zlib.decompress(base64.b64decode(ref["some"])), "<i2").reshape(-1, 2)
    return differ(ref, got, some, np.load(out / "samples.npz")["mix"][:: ref["every"]]) | {"reference": ref["made_on"], "here": got["made_on"]}


def main() -> int:
    cmd, rest = sys.argv[1], [Path(p) for p in sys.argv[2:]]
    if cmd == "compare":
        one, two = (sz_sound.read(p / "hashes.json") for p in rest)
        r = differ(one, two, *(np.load(p / "samples.npz")["mix"] for p in rest)) | {"one": one["made_on"], "two": two["made_on"]}
    elif cmd == "check":
        with tempfile.TemporaryDirectory() as tmp:
            r = check(rest[0] if rest else Path(tmp))
    elif cmd == "ref":
        make_ref(rest[0])
        return 0
    else:
        r = run(rest[0])
    print(json.dumps(r, indent=1))
    return 1 if r.get("answer") == "different" else 0


if __name__ == "__main__":
    raise SystemExit(main())
