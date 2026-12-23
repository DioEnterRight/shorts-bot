"""Make a sound the library does not have, with a free model on this machine. No account, no key, no service.

  python tools/sounds/generate.py --install sfx            one-time download of the pinned engine and model (4.1 GB; music 1.6 GB)
  python tools/sounds/generate.py "a clay pot smashing" --kind sfx --seconds 2 --seed 0

Four seeded candidates are cut the way the mixer cuts a cue, then measured by pipeline.sound_judge and compared with the
words by CLAP. The best one that passes both is kept, with a .json beside it that says how to make it again. Nothing
passes: exit code 3 and the reasons, never a weak pick. Not installed: exit code 4. A kept take is still only a
candidate: the final approval needs a listener, like every library sound (tools/sounds/approve.py).
With --scene '{"type": "shatter", "material": "clay"}' the takes come from the physics foley of synthesize.py, which needs no model.

SHORTS_SOUND_GEN is the folder of the engine, the models and the kept takes; SHORTS_CLAP_MODEL is the CLAP folder.
tools/sounds/import_local.py --folder <SHORTS_SOUND_GEN>/takes puts the kept takes in the local catalogue.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
from urllib.request import Request, urlopen
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from pipeline import sound_judge
from pipeline.sound_library import CACHE, atomic, matches, prepare, sha, tokens

SR = 48000
TAKES = 4
CUT = .1354966014623642  # sound_judge.calibrate() on the 50 listened pairs of 18 December 2026. Not a knob.
CHUNK = 16 * 1024**2

# The LICENSE at tag v0.9.9 and in the release file is the standard Apache-2.0 text under a ShugoAI copyright notice (that notice is
# why GitHub shows no licence). Bundled parts: ggml, cJSON, cpp-httplib, libyaml, utf8proc MIT, lz4 BSD-2, sentencepiece Apache-2.0.
RELEASE = "https://github.com/0xShug0/audio.cpp/releases/download/v0.9.9/"
ENGINE = dict(name="audio.cpp", version="v0.9.9", license="Apache-2.0", url="https://github.com/0xShug0/audio.cpp")
BUILDS = {  # one small native program runs both models; no PyTorch
    "win32": dict(file="audio-v0.9.9-bin-windows-x64-vulkan.zip", size=92304926, backend="vulkan",
                  sha256="5e85e515f4d0e61bc4ed531633ace5c424e9ff502e826f8a1d202cba3dd91d2b"),
    "linux": dict(file="audio-v0.9.9-bin-ubuntu-x64-cpu-portable.tar.gz", size=81688095, backend="cpu",
                  sha256="a5bd44b4b24f59fd2ad04f9ae9910c53ed6212cfda90ccdf045bad4fc2ad388f"),
}
HF = "https://huggingface.co/audio-cpp/"
MODELS = {
    "sfx": dict(
        name="MOSS-SoundEffect-v2.0", family="moss_soundeffect", file="moss-soundeffect-v2-q8_0.gguf", size=4001175520,
        url=HF + "audio.cpp-gguf/resolve/11e3c47bb075d56ca5ecce2a71efd10a912188a9/MOSS-SoundEffect-v2-GGUF/moss-soundeffect-v2-q8_0.gguf",
        sha256="99feab80176e5fdd178aa005fa5e4079f8f6a8c45e576b8c4b48f26981ce63a1",
        license="Apache-2.0", version="OpenMOSS-Team/MOSS-SoundEffect-v2.0@e35df4d82fbe87fcd5d14e5d100e349c0c3c076d, Q8_0",
        source="https://huggingface.co/OpenMOSS-Team/MOSS-SoundEffect-v2.0", longest=30., need=6 * 1024**3, ram=5 * 1024**3, options={"num_steps": "50"}),
    "music": dict(
        name="Magenta RealTime 2 small", family="magenta_realtime_2", file="magenta-rt2-small-f16.gguf", size=1529647616,
        url=HF + "Magenta-RealTime-2-GGUF/resolve/16ebc99233e394fdb673ca1de94f1c81b560b5a0/magenta-rt2-small-f16.gguf",
        sha256="8120598d1922f2fce13015947008776c4ba0d50f1871ccd0775246a378a68bda",
        license="CC-BY-4.0", version="google/magenta-realtime-2@696c73aabc7e667da01503ed99fa93be70a3b97e, small, F16",
        source="https://huggingface.co/google/magenta-realtime-2", longest=120., need=2 * 1024**3, ram=2 * 1024**3, options={}),
}


def home():
    return Path(os.getenv("SHORTS_SOUND_GEN") or CACHE / "gen")


def _ranges(url, size, path, workers=8):
    """Resumable download in parallel pieces. The caller checks the digest of the whole file."""
    part, done = path.with_name(path.name + ".part"), path.with_name(path.name + ".done")
    path.parent.mkdir(parents=True, exist_ok=True)
    have = set(json.loads(done.read_text())) if done.is_file() and part.is_file() else set()
    if not have:
        with part.open("wb") as f:
            f.truncate(size)

    def piece(start):
        end = min(start + CHUNK, size) - 1
        for attempt in range(6):
            try:
                with urlopen(Request(url, headers={"Range": f"bytes={start}-{end}"}), timeout=60) as r:
                    data = r.read(end - start + 2)
                if r.status != 206 or len(data) != end - start + 1:
                    raise ValueError("The server did not send the range that was asked for")
                return start, data
            except (OSError, ValueError):
                if attempt == 5:
                    raise
                time.sleep(2 ** attempt)

    todo = [s for s in range(0, size, CHUNK) if s not in have]
    with part.open("r+b") as f, ThreadPoolExecutor(workers) as pool:
        for start, data in pool.map(piece, todo):
            f.seek(start)
            f.write(data)
            f.flush()
            have.add(start)
            done.write_text(json.dumps(sorted(have)))
            print(f"\r{path.name} {len(have) * CHUNK * 100 // max(size, 1):>3}%", end="", file=sys.stderr, flush=True)
    print(file=sys.stderr)
    done.unlink()
    return part


def _get(spec, url, path):
    if matches(path, spec["sha256"]):
        return path
    part = _ranges(url, spec["size"], path)
    if not matches(part, spec["sha256"]):
        part.unlink()
        raise ValueError(f"{path.name}: wrong SHA-256, thrown away")
    part.replace(path)
    return path


def install(kind):
    """Download the pinned engine and one pinned model, checked by SHA-256. Weights are GGUF: data only, no code."""
    root = home()
    build = BUILDS[sys.platform]
    folder = root / "engine" / build["sha256"][:12]
    if not (folder / "ok").is_file():
        pack = _get(build, RELEASE + build["file"], root / "engine" / build["file"])
        shutil.rmtree(folder, ignore_errors=True)
        if pack.suffix == ".zip":
            with zipfile.ZipFile(pack) as z:
                z.extractall(folder)
        else:
            with tarfile.open(pack) as t:
                t.extractall(folder, filter="data")
        (folder / "ok").write_text(build["sha256"])
        pack.unlink()
    model = MODELS[kind]
    path = _get(model, model["url"], root / "models" / model["file"])
    atomic(path.with_name(path.name + ".sha256"), model["sha256"].encode())
    return path



class NotInstalled(Exception):
    """The engine, the model, CLAP or the free memory for it is not on this machine now. The pipeline goes on without it."""


class NoPass(Exception):
    """No candidate was good enough. Carries the reasons."""


def ready(kind):
    """The engine program and the model file, or NotInstalled with the reason."""
    build = BUILDS.get(sys.platform)
    if not build:
        raise NotInstalled("no engine for " + sys.platform)
    folder = home() / "engine" / build["sha256"][:12]
    programs = [p for p in folder.rglob("audiocpp_cli*") if p.is_file() and p.suffix in ("", ".exe")] if (folder / "ok").is_file() else []
    model = home() / "models" / MODELS[kind]["file"]
    mark = model.with_name(model.name + ".sha256")
    if not programs or not mark.is_file() or mark.read_text() != MODELS[kind]["sha256"] or model.stat().st_size != MODELS[kind]["size"]:
        raise NotInstalled(f"not installed: python tools/sounds/generate.py --install {kind}")
    return programs[0], model


def device(program, need, ram=0):
    """The processor. A graphics card only when SHORTS_SOUND_GPU=1 asks for it and the whole model fits: a model that did not fit made
    the driver reset the card, for every program that uses it (GTX 1650 with 4 GB, 23 December 2026)."""
    listed = subprocess.run([str(program), "--list-devices", "--json"], capture_output=True, text=True, timeout=60).stdout
    found = json.loads(listed[listed.index("{"):])["devices"]
    for d in found:
        if os.getenv("SHORTS_SOUND_GPU") == "1" and d["type"] == "gpu" and d["memory"]["free_bytes"] >= need:
            return ["--backend", d["backend"], "--device", str(d["index"])]
    free = max(d["memory"]["free_bytes"] for d in found if d["type"] == "cpu")
    if free < ram:
        raise NotInstalled(f"only {free / 1024**3:.1f} GB of memory is free, the model needs {ram / 1024**3:.1f}")
    return ["--backend", "cpu", "--threads", str(min(4, os.cpu_count() or 4))]


def render(kind, jobs, folder):
    """Run the model once for all jobs (dicts of id, text, seconds, seed). Returns {id: wav} for those that came out."""
    program, model = ready(kind)
    spec = MODELS[kind]
    folder = Path(folder).resolve()
    asks = [dict(id=j["id"], text=j["text"], options={"duration_sec": str(j["seconds"]), "seed": str(j["seed"]), **spec["options"]}) for j in jobs]
    (folder / "requests.json").write_text(json.dumps({"requests": asks}), encoding="utf8")
    run = subprocess.run([str(program), "--task", "gen", "--family", spec["family"], "--model", str(model), *device(program, spec["need"], spec["ram"]),
                          "--request-sequence", str(folder / "requests.json"), "--out-dir", str(folder), "--out-format", "float32"],
                         cwd=program.parent, capture_output=True, text=True, errors="replace")
    (folder / "engine.log").write_text(run.stdout + run.stderr, encoding="utf8")
    made = {j["id"]: folder / (j["id"] + ".wav") for j in jobs if (folder / (j["id"] + ".wav")).is_file()}
    if not made:
        raise RuntimeError("The engine made nothing: " + (run.stderr or run.stdout)[-800:])
    return made


def scene(event, jobs, folder):
    """The same, from the physics foley."""
    import soundfile as sf
    from tools.sounds.synthesize import physics
    made = {}
    for j in jobs:
        made[j["id"]] = Path(folder) / (j["id"] + ".wav")
        sf.write(made[j["id"]], physics(event, j["seed"]), SR, subtype="FLOAT")
    return made


def cut(raw, out, seconds):
    """Trim, protect the edges and leave headroom exactly as the mixer does, then store what the judge will measure."""
    import soundfile as sf
    with sound_judge._open(raw) as f:
        have = f.frames / f.samplerate
    sf.write(out, prepare(raw, min(seconds, have), SR), SR, subtype="PCM_24")
    return out


def assess(path, kind, clap):
    """The machine checks and the CLAP match. What only a listener can tick stays open in the verdict."""
    verdict = sound_judge.judge(path, kind="music" if kind == "music" else "sfx", clap=clap, threshold=CUT)
    why = [r for r in verdict["reasons"] if not r.startswith(("review missing", "vocals", "tempo", "Indian"))]
    return dict(passed=verdict["machine_ok"] and clap >= CUT, clap=clap, why=why, metrics=verdict["metrics"])


def pick(takes):
    """The passing take that matches the words best; the cleaner one on a tie. None when nothing passes."""
    return max((t for t in takes if t["passed"]), key=lambda t: (t["clap"], t["metrics"]["quality"], -t["seed"]), default=None)


def clap_scores(text, files):
    root = os.getenv("SHORTS_CLAP_MODEL")
    if not root or not Path(root).is_dir():
        raise NotInstalled("SHORTS_CLAP_MODEL does not name the CLAP folder, so nothing can be checked against the words")
    try:
        from tools.sounds.embed import Encoder
        encoder = Encoder(root)
    except ImportError as error:
        raise NotInstalled(f"CLAP needs torch and transformers: {error}") from error
    return [float(s) for s in encoder.audio(files) @ encoder.text([text])[0]]


def identity(text, kind, seconds, seed, event=None):
    """Everything that decides the result, so that a cached take is found by content and never outlives a change."""
    if event:
        source = dict(name="physics foley", event=event, license="CC0-1.0",
                      version=sha(Path(__file__).with_name("synthesize.py").read_bytes()))
    else:
        source = {k: MODELS[kind][k] for k in ("name", "version", "license", "source", "sha256", "options")}
        source["engine"] = {**ENGINE, "sha256": BUILDS.get(sys.platform, {}).get("sha256")}
    return dict(prompt=" ".join(text.split()), kind=kind, seconds=round(float(seconds), 1), seed=seed, takes=TAKES, model=source,
                threshold=CUT, judge=sha(Path(sound_judge.__file__).read_bytes()))


def _hit(folder):
    """A finished result: its manifest, or None when there is none or a file in it was changed."""
    try:
        note = json.loads((folder / "result.json").read_text(encoding="utf8"))
        if note["file"] is None or matches(folder / note["file"], note["sha256"]):
            return note
    except (OSError, KeyError, ValueError):
        pass
    return None


def make(text, kind="sfx", seconds=4., seed=0, event=None):
    """The best passing take of four as a catalogue row, or NoPass / NotInstalled. Both answers are cached."""
    if kind not in MODELS or not tokens(text):
        raise ValueError("Say in words what is heard, for sfx or music")
    if not .1 <= seconds <= MODELS[kind]["longest"] or type(seed) is not int or seed < 0:
        raise ValueError(f"{kind} takes .1 to {MODELS[kind]['longest']:g} seconds and a seed of 0 or more")
    who = identity(text, kind, seconds, seed, event)
    folder = home() / "takes" / kind / sha(json.dumps(who, sort_keys=True).encode())[:24]
    note = _hit(folder)
    if note is None:
        if not event:
            ready(kind)
        jobs = [dict(id=f"take-{s}", text=who["prompt"], seconds=who["seconds"], seed=s) for s in range(seed, seed + TAKES)]
        with tempfile.TemporaryDirectory() as tmp:
            made = scene(event, jobs, tmp) if event else render(kind, jobs, tmp)
            takes = []
            for job in jobs:
                try:
                    takes.append((job["seed"], cut(made[job["id"]], Path(tmp) / f"cut-{job['seed']}.wav", who["seconds"])))
                except (KeyError, ValueError):
                    continue  # nothing came out, or only silence
            scores = clap_scores(who["prompt"], [f for _, f in takes]) if takes else []
            judged = [dict(seed=s, file=str(f), **assess(f, kind, c)) for (s, f), c in zip(takes, scores)]
            best = pick(judged)
            note = dict(who, file=None, sha256=None, candidates=[{k: t[k] for k in ("seed", "passed", "clap", "why")} for t in judged])
            if best:
                data = Path(best["file"]).read_bytes()
                name = "-".join(tokens(who["prompt"])[:8]) + ".wav"
                atomic(folder / name, data)
                note.update(file=name, sha256=sha(data), chosen_seed=best["seed"], clap=best["clap"], metrics=best["metrics"])
            atomic(folder / "result.json", json.dumps(note, ensure_ascii=False, indent=1).encode())
    if note["file"] is None:
        raise NoPass("; ".join(f"seed {t['seed']}: CLAP {t['clap']:.3f}, {', '.join(t['why']) or 'ok'}" for t in note["candidates"])
                     or "every take was silent")
    return dict(id="generated_" + note["sha256"][:24], kind=kind, source="generated", name=note["prompt"], local=str((folder / note["file"]).resolve()),
                sha256=note["sha256"], tags=tokens(note["prompt"]), license=note["model"]["license"], url=note["model"].get("source"),
                clap=note["clap"], seed=note["chosen_seed"], **note["metrics"])


def callback(kind=None, min_len=0., max_len=1e7, **_):
    """For sound_library.select(): None unless SHORTS_SOUND_GEN is set and the model is there, so nothing changes without it."""
    kind = "music" if kind == "music" else "sfx"
    if not os.getenv("SHORTS_SOUND_GEN"):
        return None
    try:
        ready(kind)
    except NotInstalled:
        return None
    seconds = min(max(min_len, 20. if kind == "music" else 4.), max_len, MODELS[kind]["longest"])

    def generate(query, seed):
        if seed:  # the first call already tried four seeds and kept the best
            return None
        try:
            return make(query, kind, seconds)
        except (NoPass, NotInstalled) as reason:
            print(f"no generated sound for {query!r}: {reason}", file=sys.stderr)
            return None
    return generate


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("text", nargs="?")
    p.add_argument("--kind", choices=list(MODELS), default="sfx")
    p.add_argument("--seconds", type=float, default=4.)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--scene", type=json.loads, help="a scene event for the physics foley, as JSON")
    p.add_argument("--install", choices=list(MODELS))
    a = p.parse_args(argv)
    if a.install:
        print(install(a.install))
        return 0
    if not a.text:
        p.error("say what is heard")
    try:
        print(json.dumps(make(a.text, a.kind, a.seconds, a.seed, a.scene), ensure_ascii=False))
        return 0
    except NoPass as reason:
        print(f"no sound: {reason}", file=sys.stderr)
        return 3
    except NotInstalled as reason:
        print(reason, file=sys.stderr)
        return 4


if __name__ == "__main__":
    sys.exit(main())
