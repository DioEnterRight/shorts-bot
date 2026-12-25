"""VOICE FARM: one script's lines spoken by parallel GitHub jobs with a cloned voice (.github/workflows/voice-chunks.yml).
Hindi = VoxCPM2 Q8 in audio.cpp (voice sample + LoRA), English = Chatterbox (speaker file). Off unless voice.farm.enabled.

  make job:  share the lines by length -> temporary pre-release "voice-<vid>" (job.json) -> dispatch voice-chunks.yml
  N jobs:    fetch the voice pack -> load the model once -> one wav per line -> part_<k>.tgz[.enc] on the release
  make job:  wait -> decrypt and check every part -> a missing or bad part once more -> join in order -> delete the release
Anything still missing raises, and pipeline/voice.py gives the WHOLE script to its usual engines.

THREATS (the repo, its logs, releases, caches and artifacts are public):
- sample, transcript, LoRA, speaker file: only ever in a temp folder on a runner, fetched with secrets, deleted after use;
  never cached, uploaded or printed. Errors are fixed texts: a URL or a transcript cannot ride along in a traceback.
- spoken lines are clean voice material: AES-256 (openssl, PBKDF2, key VOICE_PART_KEY = a long random string) between machines;
  a private voice without a key is refused. The render farm bundle leaves the voice track out (farm.py, VOICE_PRIVATE).
- encryption hides, it does not sign: only someone with write access to the repo could swap a part.
- third-party code (pip packages, audio.cpp) runs next to the voice pack: main packages and audio.cpp pinned, secrets taken out of the
  environment first, no GitHub token in that step. A hostile package could still read the pack on that runner.
- the finished film carries the voice mixed with music and sound, and is public by design.

  python -m pipeline.voice_farm say --job job.json --part 0 --out out      # one machine (voice-chunks.yml)
  python -m pipeline.voice_farm try --lang hi                              # a whole farm run with the public test voice
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import traceback
import zipfile
from pathlib import Path
from urllib.parse import quote

from . import farm
from .common import MODELS, ROOT, load_config, log, run

WORKFLOW = "voice-chunks.yml"
ENGINES = {"hi": "voxcpm2", "en": "chatterbox"}
SECRETS = ("VOICE_PACK_SOURCE", "VOICE_GH_TOKEN", "VOICE_HF_TOKEN", "KAGGLE_USERNAME", "KAGGLE_KEY", "KAGGLE_API_TOKEN", "VOICE_PART_KEY", "GH_TOKEN", "GITHUB_TOKEN")
PACK_FILES = {"hi": ("hi_sample.wav", "hi_transcript.txt", "lora_weights.safetensors", "lora_config.json"), "en": ("en_speaker.pt",)}

# public models and the public test voice, pinned
ACPP = "https://github.com/0xShug0/audio.cpp"
ACPP_BIN = (f"{ACPP}/releases/download/v0.9.9/audio-v0.9.9-bin-ubuntu-x64-cpu-portable.tar.gz",
            "a5bd44b4b24f59fd2ad04f9ae9910c53ed6212cfda90ccdf045bad4fc2ad388f")
Q8 = ("https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/b0cc520b36ebcf0434a97184224a670677379895/VoxCPM2-GGUF/voxcpm2-q8_0.gguf",
      "8df1faf274e1bdeedef1fd9ddd6aba6632536f66f2e080991d2352af35ceef72")
Q8_PATH = MODELS / "voice" / "voxcpm2-q8_0.gguf"  # the one file voice-chunks.yml caches
TEST_SAMPLE = f"{ACPP}/raw/v0.9.9/assets/resources/b.wav"
TEST_SAID = "Some call me nature. Others call me Mother Nature. I've been here for over 4.5 billion years. 22,500 times longer than you."
CHATTERBOX = ("ResembleAI/chatterbox", "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18")
CHATTERBOX_FILES = ["ve.safetensors", "t3_cfg.safetensors", "s3gen.safetensors", "tokenizer.json", "conds.pt"]

TRY_LINES = {
    "hi": ["एक दुकानदार ने सुई का एक डिब्बा मँगवाया।", "फैक्ट्री ने हज़ार डिब्बे भेज दिए।", "दोपहर तक पूरी दुकान सुइयों से भर गई।",
           "खड़े होने की जगह नहीं बची, पर उसके पास एक लंबी दीवार थी।", "उसने दीवार पर एक बोर्ड टाँग दिया।", "एक सुई खरीदो, और साथ में एक कहानी मुफ्त ले जाओ।",
           "शाम तक बात पूरे बाज़ार में फैल गई।", "और रविवार को दुकान में सिर्फ कहानियाँ बची थीं।"],
    "en": ["A shopkeeper ordered one box of needles.", "The factory sent a thousand boxes.", "By noon the whole shop was full of needles.",
           "There was no room left to stand, but he had one long wall.", "So he hung a sign on that wall.",
           "Buy one needle, and take a story home for free.", "By evening the whole market was talking about it.",
           "And on Sunday, only the stories were left in the shop."],
}


class VoiceError(RuntimeError):
    """the message is a fixed text written here: safe for a public log"""


def enabled(cfg, lp):
    """config switch (off by default) + only in the Make video job, like farm.chunks_for"""
    f = cfg["voice"].get("farm") or {}
    if not f.get("enabled") or os.environ.get("RENDER_FARM") != "1" or not os.environ.get("GH_TOKEN"):
        return False
    return lp["code"] in f.get("languages", []) and lp["code"] in ENGINES


def share(lines, machines):
    """line numbers per machine: longest first to the least loaded one, so that all end together"""
    cost = [len(re.sub(r"\s", "", line)) + 1 for line in lines]
    n = max(1, min(int(machines), len(lines)))
    parts, load = [[] for _ in range(n)], [0] * n
    for i in sorted(range(len(lines)), key=lambda i: (-cost[i], i)):
        k = load.index(min(load))
        parts[k].append(i)
        load[k] += cost[i]
    return [sorted(p) for p in parts]


# ------------------------------------------------------------------ one machine


def _download(url, dest, sha=None, headers=None, auth=None):
    """url -> dest. No message here ever holds the url or the headers (private addresses pass through)."""
    import requests

    dest = Path(dest)
    if dest.exists() and sha and _sha(dest) == sha:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(dest.name + ".partial")
    for attempt in (1, 2, 3):
        try:
            # requests drops the Authorization header itself when the store redirects to another host
            with requests.get(url, headers=headers or {}, auth=auth, stream=True, timeout=600) as r:
                if r.status_code != 200:
                    raise VoiceError(f"download: the server answered {int(r.status_code)}")
                with open(tmp, "wb") as f:
                    for block in r.iter_content(1 << 22):
                        f.write(block)
            break
        except VoiceError:
            if attempt == 3:
                raise
        except Exception:  # noqa: BLE001 - its text would hold the url
            if attempt == 3:
                raise VoiceError("download failed") from None
        time.sleep(5 * attempt)
    if sha and _sha(tmp) != sha:
        raise VoiceError(f"download: wrong checksum for {dest.name}")
    tmp.replace(dest)
    return dest


def _sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while block := f.read(1 << 22):
            h.update(block)
    return h.hexdigest()


def _fetch_hf(kind, where, names, dest):
    repo, _, rev = where.partition("@")
    base = "https://huggingface.co/" + ("datasets/" if kind == "hfd" else "")
    token = os.environ.get("VOICE_HF_TOKEN", "").strip()
    for name in names:
        _download(f"{base}{repo}/resolve/{quote(rev or 'main', safe='')}/{name}", dest / name,
                  headers={"Authorization": f"Bearer {token}"} if token else {})


def _fetch_gh(where, names, dest):
    repo, _, rev = where.partition("@")
    token = os.environ.get("VOICE_GH_TOKEN", "").strip()
    if not token:
        raise VoiceError("voice pack: a private GitHub repository needs VOICE_GH_TOKEN")
    for name in names:
        _download(f"https://api.github.com/repos/{repo}/contents/voice/{name}?ref={quote(rev or 'main', safe='')}", dest / name,
                  headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github.raw+json"})


def pack_source():
    """VOICE_PACK_SOURCE (secret), or voice.farm.pack from the config once VOICE_GH_TOKEN is there; empty = public test voice"""
    source = os.environ.get("VOICE_PACK_SOURCE", "").strip()
    if not source and os.environ.get("VOICE_GH_TOKEN", "").strip():
        source = str((load_config()["voice"].get("farm") or {}).get("pack") or "")
    return source


def part_key():
    """VOICE_PART_KEY (secret), or a key made from VOICE_GH_TOKEN, so that one secret is enough; every machine gets the same"""
    key, token = (os.environ.get(n, "").strip() for n in ("VOICE_PART_KEY", "VOICE_GH_TOKEN"))
    return key or (hashlib.sha256(b"voice part " + token.encode()).hexdigest() if token else "")


def _fetch_kaggle(where, names, dest):
    user, key, token = (os.environ.get(n, "").strip() for n in ("KAGGLE_USERNAME", "KAGGLE_KEY", "KAGGLE_API_TOKEN"))
    if key.startswith("{") or not (token or (user and key)):
        raise VoiceError("voice pack: Kaggle needs KAGGLE_API_TOKEN, or KAGGLE_USERNAME and KAGGLE_KEY")
    packed = _download(f"https://www.kaggle.com/api/v1/datasets/download/{where}", dest / "dataset.zip",
                       headers={"Authorization": f"Bearer {token}"} if token else {}, auth=None if token else (user, key))
    with zipfile.ZipFile(packed) as z:
        have = set(z.namelist())
        for name in names:
            if name not in have:
                raise VoiceError(f"voice pack: {name} is not in the dataset")
            (dest / name).write_bytes(z.read(name))  # our own fixed names only: nothing else leaves the zip
    packed.unlink()


def voice_pack(lang, dest):
    """the voice of one language, into dest. pack_source() = gh:owner/repo[@rev] (private GitHub repo, files in voice/), hf:owner/repo[@rev] (model repo),
    hfd:owner/repo[@rev] (dataset repo) or kaggle:owner/dataset, holding PACK_FILES; empty = the public test voice.
    -> {private, sample, transcript, lora, speaker} (speaker None = Chatterbox's own stock voice)"""
    dest = Path(dest)
    dest.mkdir(parents=True, exist_ok=True)
    pack = {"private": False, "sample": None, "transcript": None, "lora": None, "speaker": None}
    source = pack_source()
    if not source:
        if lang == "hi":
            pack.update(sample=_download(TEST_SAMPLE, dest / "hi_sample.wav"), transcript=TEST_SAID)
        return pack
    kind, _, where = source.partition(":")
    if kind not in ("gh", "hf", "hfd", "kaggle") or not re.fullmatch(r"[\w.-]+/[\w.-]+(@[\w./-]+)?", where):
        raise VoiceError("voice pack: the source is not gh:owner/repo, hf:owner/repo, hfd:owner/repo or kaggle:owner/dataset")
    try:
        if kind == "kaggle":
            _fetch_kaggle(where, PACK_FILES[lang], dest)
        elif kind == "gh":
            _fetch_gh(where, PACK_FILES[lang], dest)
        else:
            _fetch_hf(kind, where, PACK_FILES[lang], dest)
        pack["private"] = True
        if lang == "hi":
            said = " ".join((dest / "hi_transcript.txt").read_text(encoding="utf-8-sig").split())
            if not said:
                raise VoiceError("voice pack: the transcript is empty")
            pack.update(sample=dest / "hi_sample.wav", transcript=said, lora=dest)
        else:
            pack["speaker"] = dest / "en_speaker.pt"
    except VoiceError:
        raise
    except Exception:  # noqa: BLE001 - its text could hold the address or the transcript
        raise VoiceError("voice pack: fetch failed") from None
    return pack


def _speak_hi(pack, texts, settings, work):
    """{line number: text} -> {line number: wav}, one audio.cpp process (= the model loads once)"""
    tar = _download(ACPP_BIN[0], work / "acpp.tar.gz", sha=ACPP_BIN[1])
    with tarfile.open(tar) as t:
        t.extractall(work / "acpp", filter="data")
    cli = next((work / "acpp").rglob("audiocpp_cli"))
    cli.chmod(0o755)
    start = time.time()
    _download(Q8[0], Q8_PATH, sha=Q8[1])
    log(f"voice farm: model file ready in {time.time() - start:.0f} s")
    order = sorted(texts)
    (work / "lines.txt").write_text("".join(texts[i] + "\n" for i in order), encoding="utf-8")
    out = work / "wav"
    out.mkdir(exist_ok=True)
    cmd = [str(cli), "--task", "clon", "--family", "voxcpm2", "--backend", "cpu", "--threads", str(os.cpu_count() or 4),
           "--model", str(Q8_PATH), "--batch-text-file", str(work / "lines.txt"), "--out-dir", str(out),
           "--num-inference-steps", str(int(settings["hi"]["steps"])), "--seed", str(int(settings["seed"])),
           "--voice-ref", str(pack["sample"]), "--reference-text", pack["transcript"], "--request-option", "ultimate_clone=true"]
    if pack["lora"]:
        cmd += ["--session-option", f"voxcpm2.lora={pack['lora']}"]
    clean = {k: v for k, v in os.environ.items() if k not in SECRETS}
    # not common.run (it logs the arguments, the transcript is one) and its output is never shown
    try:
        res = subprocess.run(cmd, cwd=cli.parent, env=clean, capture_output=True, text=True, errors="replace", timeout=1500, check=False)
    except Exception:  # noqa: BLE001 - its text would hold the command
        raise VoiceError("audio.cpp did not finish") from None
    if res.returncode:
        if not pack["private"]:  # the public test voice only: its output may quote the transcript
            print((str(res.stdout) + str(res.stderr))[-3000:], flush=True)
        raise VoiceError(f"audio.cpp ended with code {int(res.returncode)}")
    return {i: out / f"line_{n}.wav" for n, i in enumerate(order, 1)}  # audio.cpp names them by line of the text file


def _speak_en(pack, texts, settings, work):
    """{line number: text} -> {line number: wav}, Chatterbox loaded once"""
    import soundfile as sf
    import torch
    from chatterbox.tts import ChatterboxTTS, Conditionals
    from huggingface_hub import snapshot_download

    torch.set_num_threads(os.cpu_count() or 4)
    start = time.time()
    model_dir = snapshot_download(CHATTERBOX[0], revision=CHATTERBOX[1], allow_patterns=CHATTERBOX_FILES, token=False)
    model = ChatterboxTTS.from_local(Path(model_dir), device="cpu")
    if pack["speaker"]:
        model.conds = Conditionals.load(pack["speaker"])
    log(f"voice farm: model downloaded and loaded in {time.time() - start:.0f} s")
    wavs = {}
    for i in sorted(texts):
        torch.manual_seed(int(settings["seed"]))  # the same for every line: the result does not depend on the machine
        audio = model.generate(texts[i], **settings["en"]).flatten().cpu().numpy()
        wavs[i] = work / f"line_{i}.wav"
        sf.write(wavs[i], audio, model.sr, subtype="PCM_16")
    return wavs


SPEAK = {"hi": _speak_hi, "en": _speak_en}


def _check_wav(path):
    """a line that is missing, a blink long or silent fails its part"""
    import numpy as np
    import soundfile as sf

    if not Path(path).is_file():
        raise VoiceError("a spoken line is missing")
    audio, sr = sf.read(str(path), dtype="float32", always_2d=True)
    if len(audio) < 0.2 * sr or not np.isfinite(audio).all() or np.abs(audio).max() < 0.01:
        raise VoiceError("a spoken line came out empty")


def _openssl(src, dst, key, decrypt=False):
    cmd = ["openssl", "enc", "-aes-256-cbc", "-salt", "-pbkdf2", "-iter", "200000", "-md", "sha256",
           "-pass", "env:VOICE_PART_KEY", "-in", str(src), "-out", str(dst)] + (["-d"] if decrypt else [])
    res = subprocess.run(cmd, env={**os.environ, "VOICE_PART_KEY": key}, capture_output=True, check=False)
    if res.returncode:
        raise VoiceError("voice part: openssl " + ("could not decrypt" if decrypt else "could not encrypt"))
    return Path(dst)


def say(job_path, part, out_dir):
    """one machine: speak its lines and pack them -> part_<k>.tgz, or .tgz.enc when a key is set"""
    start = time.time()
    job = json.loads(Path(job_path).read_text(encoding="utf-8"))
    lang = job["lang"]
    settings = load_config()["voice"]["farm"]
    texts = {int(i): " ".join(job["lines"][i].split()) for i in job["parts"][part]}
    key = part_key()
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="voice-", dir=os.environ.get("RUNNER_TEMP") or None))  # outside every cached path
    held = {}
    try:
        if pack_source() and not key:
            raise VoiceError("a private voice needs VOICE_PART_KEY: its lines never travel unencrypted")
        pack = voice_pack(lang, tmp / "pack")
        held = {n: os.environ.pop(n) for n in SECRETS if n in os.environ}  # the model code gets none of them
        work = tmp / "work"
        work.mkdir()
        ready = time.time()
        wavs = SPEAK[lang](pack, texts, settings, work)
        for i in texts:
            _check_wav(wavs.get(i, work / "none"))
        # equal on every machine, or the join refuses: same voice files, model and settings
        same = {"lang": lang, "settings": settings, "sample": _sha(pack["sample"]) if pack["sample"] else None,
                "said": pack["transcript"], "speaker": _sha(pack["speaker"]) if pack["speaker"] else None,
                "lora": [_sha(pack["lora"] / n) for n in PACK_FILES["hi"][2:]] if pack["lora"] else None,
                "model": Q8[1] if lang == "hi" else CHATTERBOX[1]}
        meta = {"lines": sorted(texts), "private": pack["private"], "fingerprint": hashlib.sha256(json.dumps(same, sort_keys=True).encode()).hexdigest(),
                "seconds": {"setup": round(ready - start), "speak": round(time.time() - ready)}}
        (work / "meta.json").write_text(json.dumps(meta), encoding="utf-8")
        plain = tmp / f"part_{part}.tgz"
        with tarfile.open(plain, "w:gz") as t:
            t.add(work / "meta.json", arcname="meta.json")
            for i in sorted(texts):
                t.add(wavs[i], arcname=f"line_{i}.wav")
        if key:
            made = _openssl(plain, out_dir / f"part_{part}.tgz.enc", key)
        else:
            made = Path(shutil.copy(plain, out_dir / f"part_{part}.tgz"))
        log(f"voice farm: part {part}: {len(texts)} lines, {meta['seconds']}")
        return made
    finally:
        os.environ.update(held)
        shutil.rmtree(tmp, ignore_errors=True)


# ------------------------------------------------------------------ the make job


def _open_part(path, key, lines, work):
    """a downloaded part -> (meta, {line number: wav}); raises when it is not exactly what was asked"""
    path = Path(path)
    if path.name.endswith(".enc"):
        if not key:
            raise VoiceError("an encrypted part, but no VOICE_PART_KEY here")
        path = _openssl(path, path.with_suffix(""), key, decrypt=True)
        sealed = True
    else:
        sealed = False
    dest = work / path.stem
    with tarfile.open(path) as t:
        t.extractall(dest, filter="data")
    meta = json.loads((dest / "meta.json").read_text(encoding="utf-8"))
    if meta["lines"] != sorted(lines):
        raise VoiceError("a part holds the wrong lines")
    if meta["private"] and not sealed:
        raise VoiceError("a private part arrived unencrypted")
    wavs = {i: dest / f"line_{i}.wav" for i in meta["lines"]}
    for w in wavs.values():
        _check_wav(w)
    return meta, wavs


def _round(tag, rnd, waiting, parts, key, work, timeout):
    """wait for the parts of one dispatch -> ({part: (meta, wavs)}, parts still to do)"""
    done, bad, waiting = {}, [], list(waiting)
    start = time.time()
    while waiting:
        time.sleep(farm.POLL_SECONDS)
        have = farm._assets(tag) or set()
        for k in list(waiting):
            name = next((n for n in (f"part_{k}.tgz.enc", f"part_{k}.tgz") if n in have), None)
            if name:
                try:
                    run(["gh", "release", "download", tag, "-p", name, "-D", str(work), "--clobber"])
                    done[k] = _open_part(work / name, key, parts[k], work)
                except Exception as e:  # noqa: BLE001 - a broken download or part is spoken again
                    log(f"voice farm: part {k} unusable ({type(e).__name__}: {str(e)[:200]})", "WARN")
                    bad.append(k)
                    run(["gh", "release", "delete-asset", tag, name, "--yes"], check=False)
                waiting.remove(k)
            elif f"part_{k}.r{rnd}.failed" in have:
                log(f"voice farm: part {k} failed on its machine", "WARN")
                bad.append(k)
                waiting.remove(k)
        if waiting and time.time() - start > timeout:
            log(f"voice farm: parts {waiting} not done after {timeout // 60} min", "WARN")
            bad += waiting
            break
    return done, sorted(bad)


def collect(cfg, lines, lang, name, work):
    """every line spoken by the farm -> ({line number: wav}, private voice used)"""
    f = cfg["voice"]["farm"]
    key = part_key()
    if not f.get("allow_public") and not key:
        raise VoiceError("no VOICE_PART_KEY: the private voice cannot be used")
    parts = share(lines, f.get("machines", 5))
    tag = "voice-" + (re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:60] or "script")
    work = Path(work)
    work.mkdir(parents=True, exist_ok=True)
    job = work / "job.json"
    job.write_text(json.dumps({"lang": lang, "lines": lines, "parts": parts}, ensure_ascii=False), encoding="utf-8")
    sha = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    branch = os.environ.get("GITHUB_REF_NAME") or "main"
    log(f"voice farm: {len(lines)} lines on {len(parts)} machines ({ENGINES[lang]}, commit {sha[:7]})")

    def drop():
        run(["gh", "release", "delete", tag, "--yes", "--cleanup-tag"], check=False)

    drop()  # a leftover from a killed run
    farm._gh(["gh", "release", "create", tag, str(job), "--prerelease", "--title", f"voice lines {name} (temporary)",
              "--notes", "Voice farm input; deleted when the voice is done."], undo=drop)
    got, todo = {}, list(range(len(parts)))
    try:
        for rnd in (1, 2):  # a missing or failed part is spoken again once
            farm._gh(["gh", "workflow", "run", WORKFLOW, "--ref", branch, "-f", f"tag={tag}", "-f", f"sha={sha}", "-f", f"lang={lang}",
                      "-f", "parts=" + json.dumps(todo), "-f", f"round={rnd}"])
            done, todo = _round(tag, rnd, todo, parts, key, work, int(f.get("timeout_minutes", 20)) * 60)
            got.update(done)
            if not todo:
                break
            farm._cancel(tag, WORKFLOW)
        if todo:
            raise VoiceError(f"voice farm: parts {todo} failed twice")
    except BaseException:
        farm._cancel(tag, WORKFLOW)
        raise
    finally:
        drop()
    metas = [got[k][0] for k in sorted(got)]
    if len({m["fingerprint"] for m in metas}) != 1:
        raise VoiceError("voice farm: the machines did not use the same voice and settings")
    private = any(m["private"] for m in metas)
    if not private and not f.get("allow_public"):
        raise VoiceError("voice farm: only the public test voice was found (VOICE_PACK_SOURCE is not set)")
    log("voice farm: seconds per machine " + ", ".join(f"{m['seconds']['setup']}+{m['seconds']['speak']}" for m in metas))
    return {i: w for k in got for i, w in got[k][1].items()}, private


def join(cfg, lines, wavs, workdir):
    """one wav per line -> (voice.wav, timeline, seconds), laid out as voice.py does its Gemini lines"""
    import numpy as np
    import soundfile as sf

    from . import voice

    gap = np.zeros(int(cfg["voice"]["gap_seconds"] * voice.SR), dtype=np.float32)
    t = 0.15
    pieces, timeline = [np.zeros(int(t * voice.SR), dtype=np.float32)], []
    for i, line in enumerate(lines):
        samples = voice._trim(voice._decode_mp3(Path(wavs[i]).read_bytes()))  # ffmpeg: any format -> 24 kHz mono
        dur = len(samples) / voice.SR
        words = line.split()
        weights = voice._word_weights(words)
        bounds = np.concatenate([[0], np.cumsum(weights)]) / weights.sum() * dur
        timeline.append({"start": t, "end": t + dur, "words": [{"word": w, "start": t + bounds[j], "end": t + bounds[j + 1]} for j, w in enumerate(words)]})
        pieces += [samples, gap]
        t += dur + len(gap) / voice.SR
    audio = np.concatenate(pieces)
    path = Path(workdir) / "voice.wav"
    sf.write(path, audio, voice.SR)
    log(f"Voice length: {len(audio) / voice.SR:.1f}s (voice farm)")
    return path, timeline, len(audio) / voice.SR


def synthesize(cfg, script, lp, workdir):
    """the whole script with the cloned voice -> (wav path, timeline, seconds, engine); raises on any gap"""
    workdir = Path(workdir)
    lines = [sc["line"] for sc in script["scenes"]]
    work = workdir / "voice_farm"
    os.environ.pop("VOICE_PRIVATE", None)
    try:
        wavs, private = collect(cfg, lines, lp["code"], workdir.name, work)
        if private:
            os.environ["VOICE_PRIVATE"] = "1"  # farm.py keeps the voice track out of the public render bundle
        return (*join(cfg, lines, wavs, workdir), ENGINES[lp["code"]])
    finally:
        shutil.rmtree(work, ignore_errors=True)  # the clean single lines


def try_run(lang):
    """a real farm run on eight fixed lines, for testing on GitHub; keeps the joined wav only of the public voice"""
    cfg = load_config()
    cfg["voice"]["farm"]["allow_public"] = True
    out = ROOT / "out" / "voice_try" / lang
    out.mkdir(parents=True, exist_ok=True)
    start = time.time()
    path, _timeline, seconds, engine = synthesize(cfg, {"scenes": [{"line": x} for x in TRY_LINES[lang]]}, {"code": lang}, out)
    log(f"voice farm try: {engine} {seconds:.1f} s of speech in {time.time() - start:.0f} s")
    if os.environ.get("VOICE_PRIVATE") == "1":
        Path(path).unlink()


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("say", help="one machine's lines (used by voice-chunks.yml)")
    s.add_argument("--job", required=True)
    s.add_argument("--part", type=int, required=True)
    s.add_argument("--out", required=True)
    t = sub.add_parser("try", help="a whole farm run with test lines")
    t.add_argument("--lang", required=True, choices=sorted(ENGINES))
    a = ap.parse_args()
    try:
        if a.cmd == "say":
            say(a.job, a.part, a.out)
        else:
            try_run(a.lang)
    except BaseException as e:  # noqa: BLE001 - no traceback: it could quote a private path, address or text
        log(f"voice farm: {e if isinstance(e, VoiceError) else type(e).__name__}", "ERROR")
        if not any(os.environ.get(n, "").strip() for n in ("VOICE_PACK_SOURCE", "VOICE_GH_TOKEN")):  # public voice only: nothing private to quote
            traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()
