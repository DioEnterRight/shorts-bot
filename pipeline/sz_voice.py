"""The ORG voice (1v): one narrator per language, spoken line by line, with real word times.

  python -m pipeline.sz_voice sz/ws/episodes/<slug> [--engine zonos|gemini|edge|kokoro] [--voice NAME]

English: ZONOS3-Mini (Apache-2.0 weights, CPU, sz/ours/sound/zonos_setup.sh), a stock voice chosen by its numbers against the bakery
reference (sz/ours/sound/voices.json); then edge-tts, then Kokoro. Hindi: Gemini TTS only (owner); when its quota runs out (429) edge-tts
finishes from the first line without audio (owner rule: never a full redo). English engines never mix inside one film.
A configured private English narrator takes priority on this machine. Explicit engine selection still runs stock benchmarks.

Input  <ep>/lines.json {"lang", "lines": [{id, text, roman?, outro?}], "pauses": {"l10": .3}}  (pause = silence before that line)
Output <ep>/audio/vo.wav (48 kHz mono), <ep>/timeline.json, <ep>/kit_timeline.json (as tools/vo_edge.py), <ep>/audio/voice.json (what spoke
each line). Word times: edge-tts gives its own; for the others Whisper hears the finished line and voice.align_words maps it onto the script.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import numpy as np
import soundfile as sf

from . import persons, story_craft
from . import voice as kit
from .common import MODELS, ROOT, load_config, log

SR = 48000
OURS = ROOT / "sz" / "ours" / "sound"
VOICES = OURS / "voices.json"
ZONOS = Path(os.environ.get("ZONOS3_DIR") or MODELS / "zonos3")
SPEED_LIMIT = 1.16      # atempo beyond this is heard as a chipmunk or a drawl: the pace is set by the engine, this only trims it
CLONE_SLOT = None       # No private voice is bundled with the project.
_WHISPER: dict = {}


def settings(lang: str) -> dict:
    return json.loads(VOICES.read_text(encoding="utf-8"))[lang]


# ───────────────────────── sound helpers ─────────────────────────
def to_sr(x: np.ndarray, sr: int, want: int = SR) -> np.ndarray:
    from math import gcd

    from scipy.signal import resample_poly

    if sr == want:
        return x.astype(np.float32)
    g = gcd(sr, want)
    return resample_poly(x, want // g, sr // g).astype(np.float32)


def span(x: np.ndarray, sr: int = SR, pad: float = .03, floor_db: float = -42) -> tuple[int, int]:
    """(first, last) sample of the speech in a line, with `pad` round it: 10 ms frames against the line's own loud level, so breaths and soft last words stay."""
    n = int(.01 * sr)
    k = len(x) // n
    if k < 3:
        return 0, len(x)
    rms = np.sqrt((x[: k * n].reshape(k, n) ** 2).mean(1) + 1e-12)
    on = np.flatnonzero(rms > np.percentile(rms, 95) * 10 ** (floor_db / 20))
    if not len(on):
        return 0, 0
    return max(0, int(on[0] * n - pad * sr)), min(len(x), int((on[-1] + 1) * n + pad * sr))


def trim(x: np.ndarray) -> np.ndarray:
    a, b = span(x)
    return x[a:b]


def squeeze(x: np.ndarray, longest: float, sr: int = SR) -> np.ndarray:
    """Pauses inside a line are cut to `longest` seconds (the engine's own comma pauses run long at film tempo)."""
    n = int(.01 * sr)
    k = len(x) // n
    rms = np.sqrt((x[: k * n].reshape(k, n) ** 2).mean(1) + 1e-12)
    quiet = rms < np.percentile(rms, 95) * 10 ** (-38 / 20)
    keep, i, most = np.ones(len(x), bool), 0, int(longest / .01)
    while i < k:
        j = i
        while j < k and quiet[j]:
            j += 1
        if j - i > most and i and j < k:
            a = (i + most // 2) * n
            keep[a: a + (j - i - most) * n] = False
        i = max(j, i + 1)
    return x[keep]


def speed(x: np.ndarray, f: float) -> np.ndarray:
    """Tempo change without pitch change (ffmpeg atempo)."""
    if abs(f - 1) < .01:
        return x
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "pipe:0", "-af", f"atempo={f:.4f}", "-f", "f32le", "pipe:1"],
                       input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).copy()


def loud(x: np.ndarray) -> float:
    """How loud a line is for the ear: RMS of its loud frames after the K weighting of BS.1770 (the same line, spoken lower or higher, else seems louder than it is)."""
    from scipy.signal import lfilter

    x = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x)
    x = lfilter([1., -2., 1.], [1, -1.99004745483398, .99007225036621], x)
    n = int(.02 * SR)
    r = np.sqrt((x[: len(x) // n * n].reshape(-1, n) ** 2).mean(1) + 1e-12)
    return float(np.sqrt(np.mean(r[r > r.max() * .1] ** 2)))


def level(segs: list[np.ndarray]) -> list[np.ndarray]:
    """Every line as loud as the median line, at most 12 dB either way."""
    L = [loud(x) for x in segs]
    mid = float(np.median(L))
    return [x * float(np.clip(mid / v, .25, 4)) for x, v in zip(segs, L)]


# ───────────────────────── word times ─────────────────────────
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = ". . twenty thirty forty fifty sixty seventy eighty ninety".split()


def say_number(n: int, year: bool = True) -> str:
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + (f" {ONES[n % 10]}" if n % 10 else "")
    if year and 1100 <= n < 2000 and n % 100:            # a year: nineteen sixty three, nineteen oh five
        return f"{say_number(n // 100)} {'oh ' if n % 100 < 10 else ''}{say_number(n % 100)}"
    for size, name in ((10 ** 9, "billion"), (10 ** 6, "million"), (1000, "thousand"), (100, "hundred")):
        if n >= size:
            return f"{say_number(n // size)} {name}" + (f" {say_number(n % size)}" if n % size else "")
    return ""


def say_numbers(text: str) -> str:
    """English digits as the words a narrator says. Zonos gives a line its time by its letters: "1963" got the time of four letters and ate the words after it."""
    text = re.sub(r"\d{1,3}(?:,\d{3})+", lambda m: say_number(int(m[0].replace(",", "")), False), text)
    text = re.sub(r"(\d+)\.(\d+)", lambda m: f"{say_number(int(m[1]))} point {' '.join(ONES[int(c)] for c in m[2])}", text)
    return re.sub(r"\d+", lambda m: say_number(int(m[0])), text)


def hear(x: np.ndarray, lang: str) -> list[tuple[float, float, str]]:
    """Whisper's words of one line: [(start, end, word)]."""
    from faster_whisper import WhisperModel

    name = os.environ.get("SZ_WHISPER_WORDS") or ("small" if lang == "hi" else "base.en")
    if name not in _WHISPER:
        _WHISPER[name] = WhisperModel(name, device="cpu", compute_type="int8")
    model = _WHISPER[name]
    digits = [i for t, i in model.hf_tokenizer.get_vocab().items() if any(c in "0123456789" for c in t) and not t.startswith("<|")]
    x = np.pad(to_sr(x, SR, 16000), (3200, 8000))         # silence around the line: without it Whisper drops a last word
    # no digits: what is said comes out as words, so a number is compared like every other word
    segs, _ = model.transcribe(x, suppress_tokens=[-1, *digits], language="hi" if lang == "hi" else "en", beam_size=5, word_timestamps=True)
    return [(max(0.0, float(w.start) - .2), max(0.0, float(w.end) - .2), w.word.strip()) for s in segs for w in s.words or []]


def word_spans(text: str, x: np.ndarray, marks: list | None, lang: str, ear=hear) -> list[tuple[float, float]]:
    dur = len(x) / SR
    return kit.align_words(text.split(), ear(x, lang) if marks is None else marks, dur)


# ───────────────────────── engines: each gives [(samples at SR, marks or None)] for the lines it is asked for ─────────────────────────
class Quota(RuntimeError):
    """The engine stopped at line `at` (0-based): what it spoke before that line stays."""

    def __init__(self, at: int, why: str):
        super().__init__(why)
        self.at = at


def zonos_ready() -> None:
    """The engine is built on the first line a runner speaks (about 5 minutes, then cached by the job if it caches models/zonos3). Linux only."""
    if not (ZONOS / "bin" / "zonos3-cli").exists() and sys.platform == "linux":
        log("voice: building Zonos3-Mini for the first time")
        subprocess.run(["bash", str(ROOT / "sz" / "ours" / "sound" / "zonos_setup.sh")], check=True, timeout=1500, cwd=ROOT)


def zonos_line(text: str, s: dict, seed: int) -> np.ndarray:
    zonos_ready()
    cli = ZONOS / "bin" / "zonos3-cli"
    with tempfile.TemporaryDirectory() as d:
        out = Path(d) / "l.wav"
        cmd = [str(cli), str(ZONOS / "gguf" / "backbone-ptq.gguf"), "--tts", text, str(out), "--cpu", "--seed", str(seed), "--max", "450",
               "--speaker-embedding", str(ZONOS / "gguf" / "voices" / f"{s['voice']}.npy"), "--speaking-rate", str(s["rate"]), "--headroom-db", "3"]
        for k, v in (s.get("controls") or {}).items():
            cmd += ["--control", f"{k}={v}"]
        p = subprocess.run(cmd, check=False, capture_output=True, text=True, timeout=600)
        if p.returncode or not out.exists():
            raise RuntimeError(f"zonos3-cli: {(p.stderr or p.stdout)[-300:]}")
        x, sr = sf.read(str(out), dtype="float32", always_2d=True)
    return to_sr(x.mean(1), sr)


def similar(text: str, heard: list, lang: str) -> float:
    """Share of the line's words Whisper hears in order (a quick check of one take, not the gate's transcript check)."""
    import difflib

    from .common import norm_text

    a, b = [norm_text(w) for w in (say_numbers(text) if lang == "en" else text).split()], [norm_text(w[2]) for w in heard]
    return difflib.SequenceMatcher(a=a, b=b, autojunk=False).ratio() if a and b else 0.0


def matches_ending(text: str, marks: list) -> bool:
    """Compare the last spoken word, ignoring punctuation and expanding digits."""
    from .common import norm_text

    def last(words):
        return next((norm_text(w) for w in reversed(say_numbers(words).split()) if norm_text(w)), "")

    expected = last(text)
    return bool(expected and expected == last(" ".join(m[2] for m in marks)))


def speak_zonos(lines: list[str], s: dict, lang: str, ear=hear) -> list:
    """Line by line; each line gets up to s["takes"] seeds, each a little slower (a quick line can lose its last words), and keeps the first one heard
    right, else the best heard. A line nobody can make out fails the engine: the next voice takes the film."""
    out = []
    for i, t in enumerate(lines):
        best, empty, k = None, 0, 0
        while k < int(s.get("takes", 3)) + min(empty, 4):
            x = zonos_line(say_numbers(t), dict(s, rate=float(s["rate"]) * .85 ** empty * .94 ** (k - empty)), int(s.get("seed", 7)) + 101 * k)
            x = squeeze(trim(x), float(s.get("inner_pause", .22)))
            k += 1
            if len(x) < .2 * SR:        # a line of one word can come out empty at a quick rate: the next take is slower
                empty += 1
                continue
            marks = ear(x, lang)
            # A high whole-line score can hide a missing final word. Retry
            # slower and never let a clipped take win as the fallback.
            r = similar(t, marks, lang)
            if lang == "en" and not matches_ending(t, marks):
                r = 0.0
            if best is None or r > best[0]:
                best = (r, x, marks)
            if r >= .97:
                break
        if best is None:
            raise RuntimeError(f"zonos: line {i + 1} came out empty")
        if best[0] < .7:
            raise RuntimeError(f"zonos: line {i + 1} is not what was written (heard {best[0]:.2f}: {' '.join(w[2] for w in best[2])[:80]})")
        out.append((best[1], best[2]))
    return out


def speak_edge(lines: list[str], s: dict, lang: str, ear=None) -> list:
    out = []
    for i, t in enumerate(lines):
        if i:
            time.sleep(1.2)     # spacing requests avoids Microsoft's throttling
        raw, marks = kit.edge_line(t, s["voice"], s.get("rate", "+0%"), 6)
        x = to_sr(raw, kit.SR)
        a0, b0 = span(x)
        if b0 - a0 < .2 * SR:
            raise RuntimeError(f"edge-tts line {i + 1} came out empty")
        lead = a0 / SR
        out.append((x[a0:b0], [(a - lead, b - lead, w) for a, b, w in marks]))
    return out


def speak_kokoro(lines: list[str], s: dict, lang: str, ear=None) -> list:
    from kokoro_onnx import Kokoro

    k = Kokoro(str(MODELS / "kokoro.onnx"), str(MODELS / "voices.bin"))
    lp = {"voice": s["voice"], "speed": s.get("speed", 1.15), "tts_lang": "hi" if lang == "hi" else "en-us"}
    return [(squeeze(trim(to_sr(np.asarray(a, np.float32), sr)), .22), None) for a, sr in (kit.speak(k, t, lp) for t in lines)]


GEMINI_API = "https://generativelanguage.googleapis.com/v1beta/interactions"


def _audio_in(j) -> str | None:
    """The longest base64 "data" string anywhere in the reply."""
    best = None
    for k, v in (j.items() if isinstance(j, dict) else enumerate(j) if isinstance(j, list) else ()):
        got = v if k == "data" and isinstance(v, str) else _audio_in(v)
        if got and len(got) > len(best or ""):
            best = got
    return best


def gemini_take(lines: list[str], s: dict, key: str) -> np.ndarray:
    """One request: every line in one take, so the tone holds. Gemini 3.8 reads `text` word for word; the style travels beside it
    (speech_metadata) and can never be read aloud. <long pause> between the lines is where gemini_tts.cut finds them again."""
    import base64
    import io
    import urllib.error
    import urllib.request

    from . import gemini_tts as g

    body = {"model": s["model"], "response_format": {"type": "audio"}, "generation_config": {"speech_config": [{"voice": s["voice"]}]},
            "input": [{"type": "user_input", "content": [{"type": "text", "text": " <long pause>\n".join(lines),
                                                          "annotations": [{"type": "speech_metadata", "style": s["style"]}]}]}]}
    req = urllib.request.Request(GEMINI_API, data=json.dumps(body).encode(), method="POST", headers={"Content-Type": "application/json", "x-goog-api-key": key})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=240) as r:
                data = _audio_in(json.load(r))
            if not data:
                raise g.GeminiError("the reply holds no audio")
            raw = base64.b64decode(data)
            if raw[:4] == b"RIFF":
                x, sr = sf.read(io.BytesIO(raw), dtype="float32", always_2d=True)
                return to_sr(x.mean(1), sr, g.SR)
            return np.frombuffer(raw[: len(raw) // 2 * 2], "<i2").astype(np.float32) / 32768.0
        except urllib.error.HTTPError as e:
            why = e.read().decode(errors="replace")[:300]
            if e.code < 500 or attempt == 2:        # 429 = quota: only Google resets it
                raise g.GeminiError(f"HTTP {e.code}: {why}") from None
        except (urllib.error.URLError, TimeoutError, ValueError) as e:
            if attempt == 2:
                raise g.GeminiError(f"no audio: {e}") from None
        time.sleep(5 * (attempt + 1))
    raise g.GeminiError("no audio")


def speak_gemini(lines: list[str], s: dict, lang: str, ear=None, take=gemini_take) -> list:
    """s["requests"] requests for the whole script (default 1: the free quota is small). A request that fails (429 ...) raises Quota with its
    first line, and `got` keeps the lines already spoken."""
    from . import gemini_tts as g

    key = g.api_key()
    if not key:
        raise g.GeminiError("no Google AI Studio key (FREELLMAPI_KEYS / GEMINI_API_KEY)")
    out, n = [], max(1, int(s.get("requests", 1)))
    size = -(-len(lines) // n)
    for a in range(0, len(lines), size):
        try:
            segs = g.cut(take(lines[a: a + size], s, key), lines[a: a + size])
        except g.GeminiError as e:
            err = Quota(a, f"Gemini stopped at line {a + 1}: {str(e)[:200]}")
            err.got = out
            raise err from None
        out += [(squeeze(trim(to_sr(x.astype(np.float32), g.SR)), float(s.get("inner_pause", .3))), None) for x in segs]
    return out


ENGINES = {"zonos": speak_zonos, "edge": speak_edge, "kokoro": speak_kokoro, "gemini": speak_gemini}


def speak(lines: list[str], lang: str, only: str | None = None, engines: dict | None = None, st: dict | None = None) -> tuple[list, list[str]]:
    """-> ([(samples, marks)], engine per line). The language's engines in order (voices.json). Hindi: what Gemini spoke stays and the next engine
    goes on from the line where it stopped. English: an engine that fails hands over the whole film (one voice per film)."""
    st, engines = st or settings(lang), engines or ENGINES
    order = [only] if only else st["order"]
    done: list = []
    by: list[str] = []
    errors = []
    for name in order:
        try:
            got = engines[name](lines[len(done):], st[name], lang)
            return done + got, by + [name] * len(got)
        except Quota as e:
            errors.append(str(e))
            kept = getattr(e, "got", [])
            done, by = done + kept, by + [name] * len(kept)
            log(f"{e}; the next voice goes on from line {len(done) + 1}", "WARN")
        except Exception as e:  # noqa: BLE001 - any engine failure hands over to the next one
            errors.append(f"{name}: {str(e)[:200]}")
            log(f"voice {errors[-1]}", "WARN")
    raise RuntimeError("no voice could speak the script: " + " | ".join(errors))


# ───────────────────────── the episode ─────────────────────────
def speed_of(ln: dict) -> float:
    return story_craft.feeling(ln.get("feel"))[0]


def felt(x: np.ndarray, feel: str | None) -> np.ndarray:
    """The line with its feeling (story_craft.feeling): a little slower or quicker, lower or higher. Its loudness stays: every line is equally loud."""
    quick, pitch, _ = story_craft.feeling(feel)
    if (quick, pitch) == (1.0, 1.0):
        return x
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "pipe:0", "-af", f"asetrate={round(SR * pitch)},aresample={SR},atempo={quick / pitch:.4f}",
                        "-f", "f32le", "pipe:1"], input=np.asarray(x, np.float32).tobytes(), capture_output=True, check=True)
    y = np.frombuffer(p.stdout, np.float32).copy()
    n = round(len(x) / quick)
    return y[:n] if len(y) >= n else np.pad(y, (0, n - len(y)))


def pause_before(prev: str, ln: dict, spec: dict, st: dict, after: float = 0.) -> float:
    if ln["id"] in spec.get("pauses", {}):
        return float(spec["pauses"][ln["id"]])
    return float(st["gap"] if prev.rstrip()[-1:] in ".!?।…\"" else st["gap"] * .6) + after


def fit_pace(segs: list, gaps: list[float], words: int, band: tuple[float, float], *, directed=False) -> tuple[list, float, float]:
    """The film's words a minute, pauses counted as the gate counts them, brought inside the band with at most SPEED_LIMIT of tempo change."""
    talk = sum(len(x) for x, _ in segs) / SR
    pause = sum(gaps)
    wpm = words / (talk + pause) * 60
    lo, hi = band[0] + 3, band[1] - 3
    if lo <= wpm <= hi:
        return segs, wpm, 1.0
    want = words / (lo if wpm < lo else hi) * 60 - pause
    f = float(np.clip(talk / max(want, .1), 1 / SPEED_LIMIT, SPEED_LIMIT))
    if directed:
        # Keep the real ending through the last overlap window of ffmpeg atempo.
        if abs(f - 1) < .01:
            return segs, wpm, 1.
        out = []
        for x, marks in segs:
            y = speed(np.pad(x, (0, SR // 5)), f)
            end = max(span(y, pad=.075)[1], round(len(x) / f))
            out.append((y[:end], [(a / f, b / f, w) for a, b, w in marks]))
        return out, words / (sum(len(x) for x, _ in out) / SR + pause) * 60, f
    out = [(speed(x, f), None if m is None else [(a / f, b / f, w) for a, b, w in m]) for x, m in segs]
    return out, words / (talk / f + pause) * 60, f


def band_of(lang: str) -> tuple[float, float]:
    """The gate's pace band (sz_rules PROFILES): one place decides it."""
    sys.path.insert(0, str(ROOT / "sz" / "ours" / "tools"))
    import sz_rules

    return sz_rules.NARRATOR_WPM if lang == "narrator" else tuple(sz_rules.PROFILES[lang]["wpm"])


def make(ep: Path, engine: str | None = None, engines: dict | None = None, ear=hear, st: dict | None = None) -> dict:
    ep = Path(ep)
    spec = json.loads((ep / "lines.json").read_text(encoding="utf-8"))
    lang = str(spec.get("lang", "en"))
    from . import narration

    path = narration.profile() if lang == "en" and engine is None and engines is None and st is None else None
    st = st or settings(lang)
    lines, voices = spec["lines"], persons.cast(spec)
    t0 = time.time()
    if path:
        segs, directions, actor = narration.record(path, spec)
        by = ["narrator"] * len(lines)
        st = dict(st, narrator={"actor": actor, "direction": {ln["id"]: d for ln, d in zip(lines, directions)}})
    else:
        mine = [i for i, x in enumerate(lines) if not persons.base(voices.get(persons.who(x)))]
        got, how = speak([lines[i].get("say") or lines[i]["text"] for i in mine], lang, engine, engines, st) if mine else ([], [])
        segs, by = [None] * len(lines), [how[0] if how else "edge"] * len(lines)
        for i, s, b in zip(mine, got, how, strict=True):
            segs[i], by[i] = s, b
    for p, v in voices.items():      # a person with another good voice
        if b := persons.base(v):
            theirs = [i for i, x in enumerate(lines) if persons.who(x) == p]
            got, _ = speak([lines[i].get("say") or lines[i]["text"] for i in theirs], lang, b[0], engines, {**st, b[0]: {**(st.get(b[0]) or {}), "voice": b[1]}})
            for i, s in zip(theirs, got, strict=True):
                segs[i] = s
    spoke = time.time() - t0
    if path:
        segs = [(x, m) for x, (_, m) in zip(level([x for x, _ in segs]), segs)]
    if voices:
        segs = persons.play(segs, lines, voices)
    if not path:
        segs = [(felt(x, ln.get("feel")), None if m is None else [(a / speed_of(ln), b / speed_of(ln), w) for a, b, w in m]) for (x, m), ln in zip(segs, lines, strict=True)]
    if voices or not path:      # after the persons' voices and the feelings: every line equally loud (owner, 27 December 2026)
        segs = [(x, m) for x, (_, m) in zip(level([x for x, _ in segs]), segs)]
    gaps = [pause_before(lines[i - 1]["text"], lines[i], spec, st, story_craft.feeling(lines[i - 1].get("feel"))[2]) for i in range(1, len(lines))]
    words = sum(len(x["text"].split()) for x in lines)
    if path:
        gaps = [d["gap"] for d in directions[1:]]
        if not voices:
            segs = [(x * 10 ** (d["gain_db"] / 20), m) for (x, m), d in zip(segs, directions)]
        band = band_of("narrator")
        if all(d["style"] in ("warm", "reflective") for d in directions):
            band = (band[0], min(175, band[1]))
    else:
        band = band_of(lang)
    segs, wpm, f = fit_pace(segs, gaps, words, band, directed=bool(path))
    if not path and wpm < band[0] + 1:      # the engine speaks slowly and its tempo is at the limit: the pauses between the lines give the rest, planned silences stay
        short, given = words / (band[0] + 1) * 60, spec.get("pauses") or {}
        free = [i for i, g in enumerate(gaps) if lines[i + 1]["id"] not in given]
        over, room = sum(len(x) for x, _ in segs) / SR + sum(gaps) - short, sum(gaps[i] for i in free) * .45
        if room:
            k = 1 - .45 * min(1, over / room)
            gaps = [g * k if i in free else g for i, g in enumerate(gaps)]
            wpm = words / (sum(len(x) for x, _ in segs) / SR + sum(gaps)) * 60
    t, pieces, tw, kitl = .15, [np.zeros(int(.15 * SR), np.float32)], [], []
    for i, (ln, (x, m)) in enumerate(zip(lines, segs)):
        if i:
            pieces.append(np.zeros(int(gaps[i - 1] * SR), np.float32))
            t += len(pieces[-1]) / SR
        ws = ln["text"].split()
        rom = str(ln["roman"]).split() if "roman" in ln else None
        if rom is not None and len(rom) != len(ws):
            raise ValueError(f"{ln['id']}: \"roman\" has {len(rom)} words, the Devanagari text {len(ws)}: one Roman word for each word")
        spans = word_spans(ln["text"], x, m, lang, ear)
        row = []
        for j, (w, (a, b)) in enumerate(zip(ws, spans)):
            tw.append({"i": len(tw), "w": w, "t0": round(t + a, 3), "t1": round(t + b, 3), "line": ln["id"]} | ({"roman": rom[j]} if rom else {}))
            row.append({"word": w, "start": round(t + a, 3), "end": round(t + b, 3)})
        kitl.append({"start": round(t, 3), "end": round(t + len(x) / SR, 3), "words": row, "outro": bool(ln.get("outro"))})
        n = int(.005 * SR)
        x = x.copy()
        x[:n] *= np.linspace(0, 1, n)
        x[-n:] *= np.linspace(1, 0, n)
        pieces.append(x)
        t += len(x) / SR
    audio = np.concatenate(pieces + [np.zeros(int(.3 * SR), np.float32)])
    audio = audio * min(1.0, .89 / max(1e-6, float(np.abs(audio).max())))
    (ep / "audio").mkdir(parents=True, exist_ok=True)
    sf.write(str(ep / "audio" / "vo.wav"), audio, SR, subtype="PCM_16")
    tl = {"dur": round(len(audio) / SR, 3), "lines": [{"id": x["id"], "text": x["text"]} for x in lines], "words": tw,
          "film_dur": round(tw[-1]["t1"] + 1.35, 3)}      # the picture goes on 1.35 s after the last word (org-sound mix.md): music tail, end card
    if path:
        tl["delivery"] = "narrator"
    (ep / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    (ep / "kit_timeline.json").write_text(json.dumps(kitl, ensure_ascii=False, indent=1), encoding="utf-8")
    rep = {"lang": lang, "engines": {x["id"]: b for x, b in zip(lines, by)}, "settings": {b: st[b] for b in dict.fromkeys(by)}, "wpm": round(wpm, 1), "tempo": round(f, 3),
           "dur": tl["dur"], "voices": voices, "speak_seconds": round(spoke, 1), "clone": actor if path else CLONE_SLOT}
    (ep / "audio" / "voice.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    if (first := "narrator" if path else engine or st["order"][0]) not in by or len(set(by)) > 1:      # never quietly another voice than the film was planned with
        rep["fell_back"] = f"{first} -> {'/'.join(dict.fromkeys(by))}"
        (ep / "audio" / "voice.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
        log(f"VOICE FELL BACK: wanted {first}, spoken by {'/'.join(dict.fromkeys(by))}. The film has ANOTHER VOICE than planned", "WARN")
    log(f"voice: {tl['dur']:.1f} s, {wpm:.0f} wpm, tempo x{f:.2f}, {'/'.join(dict.fromkeys(by))}, made in {spoke:.0f} s")
    return rep


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("episode", type=Path)
    ap.add_argument("--engine", choices=tuple(ENGINES))
    ap.add_argument("--voice", help="another stock voice of --engine")
    a = ap.parse_args()
    lang = json.loads((a.episode / "lines.json").read_text(encoding="utf-8")).get("lang", "en")
    st = settings(lang)
    if a.voice:
        st[a.engine or st["order"][0]]["voice"] = a.voice
    load_config()
    print(json.dumps(make(a.episode, a.engine, st=st if a.voice else None), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
