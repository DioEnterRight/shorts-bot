"""One private English narrator, with performance direction chosen from each script."""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

# Controls are intentionally bounded. The voice embedding never changes between scenes.
#                         expression, articulation weight, tempo, pause scale
STYLE = {
    "mystery": (.47, .38, 1.00, 1.14),
    "playful": (.56, .34, 1.04, .92),
    "warm": (.44, .42, .97, 1.08),
    "action": (.54, .36, 1.07, .79),
    "reflective": (.38, .45, .95, 1.18),
    "curious": (.50, .39, 1.01, .98),
}
CUES = {
    "reflective": "grief tragic tragedy solemn memorial loss reflective",
    "mystery": "mystery heist theft stolen con scam suspense tense secret crime detective robbery thriller",
    "action": "race racing sports sport cricket chase rescue sprint urgent adventure championship",
    "playful": "comedy comic funny joke absurd playful silly sly whimsical ridiculous",
    "warm": "family kind kindness reunion hope hopeful heartwarming tender warm friendship",
    "curious": "explainer science invention discovery curious wonder puzzle",
}
#                  expression delta, tempo ratio, gap before, level delta in dB
BEATS = {
    "hook": (.065, 1.02, .14, .55),
    "build": (.005, 1.045, .16, .0),
    "turn": (-.055, .965, .34, -.65),
    "payoff": (.045, .985, .29, .4),
    "outro": (-.015, 1.01, .22, -.35),
}


def style_of(*sources):
    for source in sources:
        tokens = set(re.findall("[a-z]+", str(source or "").lower()))
        scores = {name: len(tokens.intersection(tags.split())) for name, tags in CUES.items()}
        if max(scores.values()):
            return max(scores, key=scores.get)
    return "curious"


def plan(spec):
    lines = spec["lines"]
    last = max((i for i, line in enumerate(lines) if not line.get("outro")), default=0)
    theme = style_of(spec.get("style"), spec.get("mood"), spec.get("niche"), spec.get("genre"), spec.get("theme"),
                     spec.get("topic"), " ".join(line["text"] for line in lines))

    def target(key):
        ref = spec.get(key)
        return ref.get("line") if isinstance(ref, dict) else ref

    result = []
    for i, line in enumerate(lines):
        beat = "build"
        if line.get("outro"):
            beat = "outro"
        elif not i:
            beat = "hook"
        elif line["id"] == target("twist"):
            beat = "turn"
        elif i == last or line["id"] == target("payoff"):
            beat = "payoff"
        elif re.match(r"^(but|until|except|instead|almost|yet)\b", line["text"], re.I):
            beat = "turn"
        if isinstance(line.get("beat"), str) and line["beat"] in BEATS:
            beat = line["beat"]
        local = line.get("style") or line.get("mood") or line.get("emotion")
        style = style_of(local, theme) if local else theme
        if not local and beat == "build":
            # A change in the action can interrupt the prevailing mood.
            style = style_of(line["text"], theme)
        exp, cfg, rate, pause = STYLE[style]
        delta, tempo, gap, db = BEATS[beat]
        # Keep the reveal intimate in a mystery, let a joke land without shouting.
        if beat == "build" and i > 1 and result[-1]["beat"] == "build":
            tempo *= .98 if i % 2 else 1.02
            db += .35 if i % 2 else -.2
            gap += .055 if i % 2 else 0
        if style == "mystery" and beat == "turn":
            gap += .09
            db -= .35
        if style == "playful" and beat == "payoff":
            delta, gap = -.035, .38
        controls = dict(exaggeration=round(min(.61, exp + delta), 3), cfg_weight=cfg,
                        temperature=.73 if beat in ("hook", "payoff") else .69)
        if style == "action" and beat == "hook":
            # Let the actor build urgency on the stressed words. Preserve the countdown pauses.
            controls.update(exaggeration=.78, cfg_weight=.29)
            rate = tempo = 1.
        gap = spec.get("pauses", {}).get(line["id"], round(pause * gap, 3))
        if not 0 <= float(gap) <= 60:
            raise ValueError("Invalid narration pause")
        result.append(dict(style=style, beat=beat, controls=controls, gap=float(gap),
                           rate=round(rate * tempo, 3), gain_db=db, emphasis=line.get("emphasis") or ""))
    return result


def profile():
    override = os.environ.get("SHORTS_NARRATOR_PROFILE")
    path = Path(override) if override else Path.home() / "shorts-bot-local/voice/english.json"
    return path if override or path.exists() else None


def load(path):
    cfg = json.loads(path.read_text(encoding="utf-8"))
    if hashlib.sha256(Path(cfg["actor"]).read_bytes()).hexdigest() != cfg["sha256"]:
        raise ValueError("Narrator identity changed. Refusing to substitute a voice.")
    return cfg


def takes(path, cfg, texts, directions, attempt=0):
    """Cache complete takes privately by speaker, spoken words, controls and retry."""
    folder = path.parent / "takes"
    folder.mkdir(exist_ok=True)
    jobs, files = {}, []
    for text, d in zip(texts, directions, strict=True):
        controls = dict(d["controls"])
        if attempt:
            controls.update(temperature=.66, cfg_weight=.44)
        key = hashlib.sha256(json.dumps([cfg["sha256"], text, controls, attempt], sort_keys=True).encode()).hexdigest()
        f = folder / (key + ".wav")
        files.append(f)
        if not f.exists():
            jobs[key] = dict(text=text, controls=controls, seed=int(key[:7], 16), output=str(f.resolve()))
    if jobs:
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            req = Path(tmp) / "request.json"
            req.write_text(json.dumps(list(jobs.values())), encoding="utf-8")
            subprocess.run([cfg["python"], str(Path(__file__).with_name("narrator_worker.py")), str(path), str(req)],
                           check=True, timeout=600 + 600 * len(jobs))
    return files


def transcribe(cfg, files):
    with tempfile.TemporaryDirectory() as tmp:
        req = Path(tmp) / "batch.json"
        req.write_text(json.dumps(dict(model=cfg["whisper"], files=list(map(str, files)))), encoding="utf-8")
        subprocess.run([cfg["asr_python"], str(Path(__file__).with_name("narrator_check.py")), str(req)],
                       check=True, timeout=180 + 120 * len(files))
        return json.loads(req.read_text(encoding="utf-8"))


def complete(text, marks):
    """Check both boundaries and coverage, allowing ASR spelling differences."""
    from difflib import SequenceMatcher
    from .sz_voice import say_numbers

    def tokens(s):
        return re.findall(r"[a-z0-9]+", say_numbers(re.sub(r"(\d)\s+\.(\d)", r"\1.\2", s.lower())))

    want = tokens(text)
    heard = tokens(" ".join(m[2] for m in marks))
    if not want or not heard:
        return False
    if "".join(want) == "".join(heard):
        return True
    if (want[0], want[-1]) != (heard[0], heard[-1]):
        return False
    matcher = SequenceMatcher(None, want, heard, autojunk=False)
    return matcher.ratio() >= .88 and all(op != "delete" for op, *_ in matcher.get_opcodes())


def sentence_pause(y, timed):
    """Give a rushed, gentle reading one breath at an existing sentence break."""
    from .sz_voice import SR

    if len(timed) * 60 <= 185 * len(y) / SR:
        return y, timed
    gaps = [(timed[i][0] - end, i) for i, (_, end, word) in enumerate(timed[:-1], 1)
            if word.endswith((".", "!", "?"))]
    for gap, i in sorted(gaps, reverse=True):
        if not .13 <= gap < .78:
            continue
        # Word timestamps alone don't guarantee silence. Stay clear of both consonants.
        left = round((timed[i-1][1] + .04) * SR)
        right = round((timed[i][0] - .04) * SR)
        width = SR // 50
        frames = y[left:left + (right-left) // width * width].reshape(-1, width)
        peaks = np.max(np.abs(frames), axis=1)
        quiet = int(np.argmin(peaks))
        if peaks[quiet] > min(.008, .01 * np.max(np.abs(y))):
            continue
        cut = left + quiet * width + width // 2
        extra = round(SR * min(.50, .82 - gap, len(timed) * 60 / 172 - len(y) / SR))
        out = np.concatenate([y[:cut], np.zeros(extra, dtype=y.dtype), y[cut:]])
        fade = np.linspace(1, 0, SR // 250)
        out[cut-len(fade):cut] *= fade
        out[cut+extra:cut+extra+len(fade)] *= fade[::-1]
        dt = extra / SR
        return out, timed[:i] + [(a + dt, b + dt, w) for a, b, w in timed[i:]]
    return y, timed


def perform(x, marks, direction):
    """Preserve consonants through tempo changes. Give the focal words a smooth lift."""
    from .sz_voice import speed, SR, span

    a, b = span(x, pad=.075)
    if b - a < .12 * SR:
        raise ValueError("Empty narration")
    rate = direction["rate"]
    if direction["beat"] == "outro":
        # Leave space for the preceding word tail, a breath and the end card.
        rate = max(rate, min(1.14, (b - a) / SR / 3.22))
        direction["rate"] = rate
    if abs(rate - 1) < .01:
        rate = 1.
    y = speed(np.pad(x[a:b], (0, SR // 5)), rate)
    _, end = span(y, pad=.075)
    if not end:
        raise ValueError("No speech after tempo adjustment")
    y = y[:end].copy()
    limit = len(y) / SR
    timed = [(max(0., min(limit, (t - a / SR) / rate)), max(0., min(limit, (u - a / SR) / rate)), w)
             for t, u, w in marks]
    if direction.get("style") in ("warm", "reflective") and direction["beat"] != "outro":
        y, timed = sentence_pause(y, timed)
    focus = set(re.findall("[a-z0-9]+", str(direction["emphasis"]).lower()))
    # When the writer didn't mark emphasis, highlight one content word in the hook or reversal.
    if not focus and direction["beat"] in ("hook", "turn", "payoff"):
        candidates = [re.sub("[^a-z]", "", w.lower()) for _, _, w in timed]
        focus = {max(candidates, key=len, default="")} - {""}
    gain = np.zeros_like(y)
    for start, stop, word in timed:
        if re.sub("[^a-z0-9]", "", word.lower()) not in focus or stop <= start:
            continue
        left, right = int(start * SR), int(stop * SR)
        lo, hi = max(0, left - 2880), min(len(y), right + 4320)
        ramp = np.interp(np.arange(lo, hi), [left-2880, left, right, right+4320], [0, 1, 1, 0])
        gain[lo:hi] = np.maximum(gain[lo:hi], ramp)
    return y * 10 ** (gain * 1.65 / 20), timed


def record(path, spec):
    """Return verified samples and marks. Retry only failed lines with the same actor."""
    from .sz_voice import SR, say_numbers, to_sr

    cfg = load(path)
    directions = plan(spec)
    lines = spec["lines"]
    spoken = [say_numbers(line.get("say") or line["text"]) for line in lines]
    pending = list(range(len(lines)))
    audio = [None] * len(lines)
    for attempt in range(2):
        files = takes(path, cfg, [spoken[i] for i in pending], [directions[i] for i in pending], attempt)
        results = transcribe(cfg, files)
        failed = []
        for i, f, marks in zip(pending, files, results, strict=True):
            if not complete(spoken[i], marks):
                failed.append(i)
                continue
            x, sr = sf.read(f, dtype="float32")
            if x.ndim != 1 or not np.isfinite(x).all():
                raise ValueError("Invalid cached speech")
            audio[i] = perform(to_sr(x, sr, SR), marks, directions[i])
            directions[i]["take"] = attempt + 1
            if attempt:
                directions[i]["controls"].update(temperature=.66, cfg_weight=.44)
        if not failed:
            return audio, directions, cfg["sha256"][:12]
        pending = failed
    raise RuntimeError("Unverified narration in " + ", ".join(lines[i]["id"] for i in pending))


def daily(script, work):
    """Adapt the daily scene format without changing its caption text or sample rate."""
    from . import sz_voice, voice

    ep = work / "narration"
    ep.mkdir(parents=True, exist_ok=True)
    lines = [dict(scene, id=scene.get("id") or f"l{i+1}", text=scene["line"])
             for i, scene in enumerate(script["scenes"])]
    spec = {k: script[k] for k in ("topic", "theme", "niche", "genre", "style", "mood", "pauses", "twist", "payoff")
            if k in script}
    spec.update(lines=lines, lang="en")
    (ep / "lines.json").write_text(json.dumps(spec), encoding="utf-8")
    report = sz_voice.make(ep)
    if not report["clone"]:
        raise RuntimeError("Daily narration requires the private English actor")
    audio, sr = sf.read(ep / "audio" / "vo.wav")
    audio = sz_voice.to_sr(audio, sr, voice.SR)
    path = work / "voice.wav"
    sf.write(path, audio, voice.SR)
    timeline = json.loads((ep / "kit_timeline.json").read_text(encoding="utf-8"))
    return path, timeline, len(audio) / voice.SR, "narrator"
