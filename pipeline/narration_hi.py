"""Hindi delivery: how each part of a story is told, for any voice (the counterpart of STYLE and BEATS in narration.py, which are English).

Not used by production: Gemini speaks as before until the owner has picked a voice by ear. The numbers come from one measured Hindi reference film
(proof 2026-12-24_hindi_delivery): quick and tight while the story builds, wide gaps only where something turns, brighter at the payoff, a pause
before the closing joke. The expression values are chosen, not measured. Pure functions, nothing random: the same reading and script give the same sound.

    ds = plan(spec)                      # one direction per line: beat, gap, tempo, height, range, level, expression
    ds = fit(ds, facts(segs, texts))     # what this voice needs to get there, inside the limits
    x, marks = perform(x, marks, d)      # per line, after sz_voice.level()
    spec["pauses"] = pauses(spec, ds, performed)     # the silence to put between the pieces so that the gap heard is the one directed
"""
from __future__ import annotations

import re

import numpy as np

TEMPO_MAX = .10         # a post-process may change the tempo by a tenth ...
SHIFT_MAX = 2.0         # ... and the pitch by two semitones; beyond that a voice sounds worked on
RANGE_MAX = 1.3         # pitch movement is widened by at most this factor, never narrowed: a flat reading is a sad one
PACE = 5.65             # spoken syllables a second while talking
SPREAD = 4.8            # pitch spread of the whole reading in semitones

#            tempo   gap before the part, before its next lines   height st   range   level dB   expression   articulation weight
BEATS = {
    "hook": (.95, .25, .25, .2, 1.08, .3, .72, .32),
    "build": (1.07, .35, .15, -.6, 1.0, -.3, .65, .35),
    "turn": (.93, .56, .50, .3, 1.1, -.2, .70, .32),
    "payoff": (.94, .59, .50, .9, 1.0, 0., .75, .30),
    "joke": (1.0, .97, .35, -.3, 1.03, .5, .72, .32),
    "outro": (1.0, .40, .25, 0., 1.0, 0., .65, .35),
}
GEMINI_STYLE = (
    "a warm, lively Indian storyteller telling friends a funny story in everyday spoken Hindi, smiling and amused; the voice rises and falls widely; "
    "quick and light while the story builds, with hardly a gap between sentences; slower and closer, still playful, when things turn; bright and delighted at the "
    "payoff; a short pause, then the last joke tossed off dry and easy; never sad, never solemn, no announcer tone"
)


# ───────────────────────── the script ─────────────────────────
def syllables(text: str) -> int:
    """Spoken syllables of Devanagari text: vowel signs and letters, and the unwritten a, which falls silent at a word's end."""
    total = 0
    for word in re.findall(r"[\u0900-\u0963\u0970-\u097f]+", text):
        word, n, bare = word.replace("\u093c", ""), 0, False
        for c, after in zip(word, word[1:] + " "):
            if "\u0904" <= c <= "\u0914" or "\u093e" <= c <= "\u094c":
                n, bare = n + 1, False
            elif ("\u0915" <= c <= "\u0939" or "\u0958" <= c <= "\u095f") and after != "\u094d" and not "\u093e" <= after <= "\u094c":
                n, bare = n + 1, True
        total += max(1, n - (bare and n > 1))
    return total


def beats(spec: dict) -> list[str]:
    """The part each line belongs to. A line's own "beat" wins; else the script's twist and payoff lines and the last line decide."""
    lines = spec["lines"]

    def at(key):
        ref = spec.get(key)
        ref = ref.get("line") if isinstance(ref, dict) else ref
        return next((i for i, x in enumerate(lines) if x["id"] == ref), None)

    turn, payoff = at("twist"), at("payoff")
    last = max((i for i, x in enumerate(lines) if not x.get("outro")), default=0)
    if payoff is None and turn is not None:
        payoff = turn + 1
    out = []
    for i, line in enumerate(lines):
        if line.get("beat") in BEATS:
            beat = line["beat"]
        elif line.get("outro"):
            beat = "outro"
        elif i == 0:
            beat = "hook"
        elif i == turn:
            beat = "turn"
        elif payoff is not None and i >= payoff:
            beat = "joke" if i == last and i > payoff else "payoff"
        elif i == last:
            beat = "payoff"
        else:
            beat = "turn" if turn is not None and i > turn else "build"
        out.append(beat)
    return out


def plan(spec: dict) -> list[dict]:
    """One direction per line. The gap is the silence before the line; the script's own "pauses" win."""
    out, lines = [], spec["lines"]
    for i, (line, beat) in enumerate(zip(lines, beats(spec))):
        tempo, first, following, height, wide, level, expression, weight = BEATS[beat]
        gap = first if not i or out[-1]["beat"] != beat else following
        if i and lines[i - 1]["text"].rstrip()[-1:] not in ".!?।…\"":
            gap *= .6                       # the sentence runs on, as sz_voice.pause_before has it
        gap = float(spec.get("pauses", {}).get(line["id"], round(gap, 3))) if i else 0.
        if not 0 <= gap <= 60:
            raise ValueError("Invalid narration pause")
        out.append(dict(beat=beat, gap=gap, tempo=tempo, height=height, range=wide, level=level, controls=dict(exaggeration=expression, cfg_weight=weight)))
    return out


# ───────────────────────── the voice ─────────────────────────
def pitch(x: np.ndarray, lo: float = 65., hi: float = 450.) -> np.ndarray:
    """Hz every 10 ms, nan where nothing is voiced (normalised autocorrelation of 40 ms at 16 kHz)."""
    from .sz_voice import SR, to_sr

    y = to_sr(np.asarray(x, np.float32), SR, 16000).astype(np.float64)
    size, hop, a, b = 640, 160, int(16000 / hi), int(16000 / lo)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(y, (size // 2, size)), size)[::hop][: len(y) // hop + 1]
    frames = (frames - frames.mean(1, keepdims=True)) * np.hanning(size)
    window = np.fft.irfft(np.abs(np.fft.rfft(np.hanning(size), 2048)) ** 2)[: b + 2]
    acf = np.fft.irfft(np.abs(np.fft.rfft(frames, 2048)) ** 2, axis=1)[:, : b + 2]
    power = acf[:, :1].copy()
    acf = acf / np.maximum(power, 1e-9) / (window / window[0])
    part = acf[:, a: b + 1]
    peak = (part >= acf[:, a - 1: b]) & (part > acf[:, a + 1: b + 2]) & (part >= .88 * part.max(1, keepdims=True))      # the shortest good period: no octave too low
    k = peak.argmax(1) + a
    f = np.where(peak.any(1) & (part.max(1) > .55) & (power[:, 0] > power.max() * 10 ** -3.2), 16000 / k, np.nan)
    if np.isfinite(f).any():
        f[np.abs(12 * np.log2(f / np.nanmedian(f))) > 14] = np.nan
        near = np.lib.stride_tricks.sliding_window_view(np.pad(f, 3, constant_values=np.nan), 7)     # a frame far from its 60 ms is a tracking error
        mid = np.array([np.median(w[np.isfinite(w)]) if np.isfinite(w).sum() > 2 else np.nan for w in near])
        f = np.where(np.abs(12 * np.log2(f / mid)) < 3, f, np.nan)
    return f


def talking(x: np.ndarray) -> float:
    """Seconds of speech, pauses of .12 s and more left out."""
    from .sz_voice import SR

    n = SR // 100
    level = np.sqrt((x[: len(x) // n * n].reshape(-1, n) ** 2).mean(1) + 1e-12)
    quiet = level < np.percentile(level, 95) * 10 ** (-30 / 20)
    edge = np.flatnonzero(np.diff(np.r_[0, quiet.astype(int), 0])).reshape(-1, 2)
    return (len(quiet) - sum(b - a for a, b in edge if b - a >= 12 or not a or b == len(quiet))) / 100


def hush(x: np.ndarray) -> tuple[float, float]:
    """Seconds before and after the speech in a piece that are too quiet to count (30 dB under its loud level): breath, a fading vowel, room."""
    from .sz_voice import SR, span

    a, b = span(x, pad=0, floor_db=-30)
    return a / SR, (len(x) - b) / SR


def pauses(spec: dict, directions: list[dict], segs: list[np.ndarray] | None = None) -> dict:
    """The gaps in the shape of lines.json "pauses", which sz_voice.make already reads; with the spoken pieces, less the quiet these already carry."""
    ends = [hush(x) for x in segs] if segs else [(0., 0.)] * len(directions)
    own = spec.get("pauses", {})
    return {line["id"]: d["gap"] if line["id"] in own else round(max(min(.03, d["gap"]), d["gap"] - ends[i - 1][1] - ends[i][0]), 3)
            for i, (line, d) in enumerate(zip(spec["lines"], directions)) if i}


def facts(segs: list[np.ndarray], texts: list[str]) -> dict:
    """The voice as the engine made it: syllables a second and pitch spread over the whole reading."""
    f = np.concatenate([pitch(x) for x in segs])
    f = f[np.isfinite(f)]
    return dict(pace=sum(map(syllables, texts)) / max(.1, sum(map(talking, segs))), spread=float(np.std(12 * np.log2(f / np.median(f)))) if len(f) else 0.)


def fit(directions: list[dict], voice: dict) -> list[dict]:
    """The same directions for this voice: a slow voice is hurried a little, a flat one moves more. A voice livelier than the target is not widened further."""
    base = float(np.clip(PACE / max(.1, voice["pace"]), 1 - TEMPO_MAX / 2, 1 + TEMPO_MAX / 2))
    wide = SPREAD / voice["spread"] if voice["spread"] else 1.
    return [dict(d, tempo=round(float(np.clip(d["tempo"] * base, 1 - TEMPO_MAX, 1 + TEMPO_MAX)), 3), range=round(float(np.clip(d["range"] * wide, 1, RANGE_MAX)), 3)) for d in directions]


def shift(f: np.ndarray, height: float, wide: float) -> np.ndarray:
    """Semitones to move every 10 ms frame by: the line's height, and its own movement made wider; smooth, never more than SHIFT_MAX."""
    if not np.isfinite(f).any():
        return np.full(len(f), float(np.clip(height, -SHIFT_MAX, SHIFT_MAX)))
    st = 12 * np.log2(f / np.nanmedian(f))
    ok = np.isfinite(st)
    at = np.arange(len(f))
    move = np.interp(at, at[ok], st[ok]) * (max(1., wide) - 1) + height
    kernel = np.hanning(13)[1:-1]
    move = np.convolve(np.pad(np.clip(move, -SHIFT_MAX, SHIFT_MAX), 5, mode="edge"), kernel / kernel.sum(), "valid")
    return np.clip(move, -SHIFT_MAX, SHIFT_MAX)


def grains(x: np.ndarray, f: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Where the voice's own periods lie: (sample of every pitch mark, voiced or not). Unvoiced stretches get a mark every 5 ms."""
    from .sz_voice import SR

    marks, voiced = [0], [False]
    edge = np.flatnonzero(np.diff(np.r_[0, np.isfinite(f).astype(int), 0])).reshape(-1, 2)
    runs = [(max(0, int((a - .5) * SR / 100)), min(len(x), int((b - .5) * SR / 100)), a, b) for a, b in edge if b - a >= 4]
    for start, stop, a, b in runs + [(len(x), len(x), 0, 0)]:
        while marks[-1] + SR // 200 <= start - SR // 400:
            marks.append(marks[-1] + SR // 200)
            voiced.append(False)
        if stop <= start:
            continue
        period = lambda t: SR / np.interp(t * 100 / SR, np.arange(a, b), f[a:b])
        middle = (start + stop) // 2
        reach = int(period(middle))
        lo = max(0, middle - reach // 2)
        first = lo + int(np.argmax(np.abs(x[lo: lo + reach])))
        found = [first]
        for way in (1, -1):         # from the middle outwards, each period laid on its neighbour where the two match best
            at = first
            while True:
                size = period(at)
                half, slack = int(size / 2), int(size * .15)
                next_ = int(round(at + way * size))
                if not start <= next_ < stop or min(at, next_) - half - slack < 0 or max(at, next_) + half + slack >= len(x):
                    break
                own = x[at - half: at + half]
                near = np.correlate(x[next_ - half - slack: next_ + half + slack], own, "valid")
                energy = np.convolve(x[next_ - half - slack: next_ + half + slack] ** 2, np.ones(len(own)), "valid")
                at = next_ - slack + int(np.argmax(near / np.sqrt(energy + 1e-9)))
                found.append(at)
        for m in sorted(found):
            if m > marks[-1] + SR // 2000:
                marks.append(m)
                voiced.append(True)
    return np.array(marks), np.array(voiced)


def stretch(x: np.ndarray, f: np.ndarray, tempo: float, move: np.ndarray) -> np.ndarray:
    """Tempo and pitch by moving the voice's own periods (pitch-synchronous overlap-add): the shape of every period, and so the timbre, stays.
    On these voices it left fewer level dips than ffmpeg's rubberband (proof 2026-12-24_hindi_delivery)."""
    from .sz_voice import SR

    x = np.asarray(x, np.float32)
    marks, voiced = grains(x, f)
    out = np.zeros(round(len(x) / tempo) + SR, np.float32)
    weight = np.zeros_like(out)
    gap = np.diff(marks, append=marks[-1] + SR // 200)
    before = np.r_[gap[0], gap[:-1]]
    most = SR // 50
    y = np.pad(x, (most, most))
    u = 0.
    while u * tempo < len(x):
        k = int(np.searchsorted(marks, u * tempo))
        k = min(len(marks) - 1, k if k == 0 or (k < len(marks) and marks[k] - u * tempo < u * tempo - marks[k - 1]) else k - 1)
        left, right = int(min(before[k], most)), int(min(gap[k], most))
        shape = np.r_[np.hanning(2 * left + 1)[:left], np.hanning(2 * right + 1)[right:]].astype(np.float32)
        a, at = marks[k] + most, int(round(u))
        cut = max(0, left - at)
        out[at - left + cut: at + right + 1] += (y[a - left: a + right + 1] * shape)[cut:]
        weight[at - left + cut: at + right + 1] += shape[cut:]
        ratio = 2 ** (move[min(len(move) - 1, int(marks[k] * 100 / SR))] / 12) if voiced[k] else 1.
        u += max(16, (right + left) / 2 / ratio)
    return (out / np.maximum(weight, .25))[: round(len(x) / tempo)]


def perform(x: np.ndarray, marks: list | None, d: dict) -> tuple[np.ndarray, list | None]:
    """One line as directed: tempo and pitch in one pass, then level. A neutral direction returns the line untouched."""
    tempo = float(d["tempo"])
    if not 1 - TEMPO_MAX - 1e-9 <= tempo <= 1 + TEMPO_MAX + 1e-9:
        raise ValueError(f"tempo {tempo} is beyond {TEMPO_MAX:.0%}")
    if abs(tempo - 1) >= .01 or abs(d["height"]) >= .05 or d["range"] > 1.01:
        tempo = 1. if abs(tempo - 1) < .01 else tempo
        f = pitch(x)
        x = stretch(x, f, tempo, shift(f, d["height"], d["range"]))
        marks = marks and [(a / tempo, b / tempo, w) for a, b, w in marks]
    if d["level"]:
        x = x * np.float32(10 ** (d["level"] / 20))
    return x, marks
