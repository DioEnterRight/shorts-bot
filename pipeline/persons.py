"""Every person of a film speaks with a voice of their own, although there are fewer good voices than people (owner, 27 December 2026): it is made from the one good voice by changing pitch, tone and speed.
One setting per person, the same in the whole film; the narrator stays as recorded; afterwards every line is equally loud (sz_voice.level).

lines.json: "who" on a line = the person who speaks it (left out or "narr" = the narrator), and "voices": {"<person>": "<setting>"}. A number after the setting makes it weaker or stronger: "old .7".
Where another good voice exists a person may have that one: "edge:hi-IN-SwaraNeural", or with a setting on top, "edge:hi-IN-SwaraNeural old".
"""
from __future__ import annotations

import subprocess
from functools import lru_cache

import numpy as np

from .common import log

SR = 48000
NARRATOR = ("", "narr", "narrator")
SETTINGS = {      # pitch and tone in semitones against the good voice (tone = the size of the throat, what makes a child or a giant), speed, for whom
    "child": (7.0, 3.2, 1.04, "a child"),
    "woman": (4.4, 1.6, 1.0, "a woman, when the good voice is a man's"),
    "man": (-5.0, -1.8, .98, "a man, when the good voice is a woman's"),
    "young": (2.4, 1.0, 1.06, "a young or excited person"),
    "sharp": (1.0, 2.6, 1.08, "a thin, nosy or bossy person"),
    "old": (-1.2, 1.2, .90, "an old person, slow"),
    "big": (-3.6, -2.4, .95, "a big, heavy person"),
    "deep": (-2.6, -.8, .97, "a calm or grim person"),
}
ORDER = ("young", "big", "sharp", "old", "deep", "child")      # for people the script gave no setting
LIMIT = (.3, 1.3)


def who(ln: dict) -> str:
    w = str(ln.get("who") or "").strip().lower()
    return "" if w in NARRATOR else w


def base(text) -> tuple[str, str] | None:
    """"edge:hi-IN-SwaraNeural old" -> ("edge", "hi-IN-SwaraNeural")."""
    engine, dots, voice = (str(text or "").split() or [""])[0].partition(":")
    return (engine, voice) if dots and engine and voice else None


def setting(text) -> tuple[float, float, float]:
    """"old .7" -> (pitch, tone, speed)."""
    if base(text):
        text = " ".join(str(text).split()[1:])
        if not text:
            return 0., 0., 1.
    name, _, much = str(text or "").strip().lower().partition(" ")
    if name not in SETTINGS:
        raise ValueError(f"no such voice setting: \"{text}\". One of: {', '.join(SETTINGS)}")
    try:
        k = float(much or 1)
    except ValueError:
        k = 0.
    if not LIMIT[0] <= k <= LIMIT[1]:
        raise ValueError(f"\"{text}\": the number after a voice setting goes from {LIMIT[0]} to {LIMIT[1]}")
    p, t, v, _ = SETTINGS[name]
    return p * k, t * k, 1 + (v - 1) * k


def cast(spec: dict) -> dict[str, str]:
    """Who speaks with which setting. Two people never share one; who has none gets a free one, always the same for the same script."""
    want = {str(k).strip().lower(): str(v) for k, v in (spec.get("voices") or {}).items()} if isinstance(spec.get("voices"), dict) else {}
    out: dict[str, str] = {}
    people = list(dict.fromkeys(w for ln in spec["lines"] if (w := who(ln))))
    for p in people:
        if p in want:
            mine = base(want[p]), setting(want[p])
            if twin := next((o for o, s in out.items() if (base(s), setting(s)) == mine), None):
                raise ValueError(f"{p} and {twin} have the same voice setting (\"{want[p]}\"): give each person one of their own")
            out[p] = want[p]
    for p in people:
        if p not in out:
            used = {setting(s) for s in out.values() if not base(s)}
            free = [f"{n}{k}" for k in ("", " .6") for n in ORDER if setting(f"{n}{k}") not in used]
            if not free:
                raise ValueError(f"{len(people)} people speak, that is more than there are clearly different voices: let the narrator say some of the lines")
            out[p] = free[0]
            log(f"voice of {p}: nobody chose one, it is \"{free[0]}\" now (lines.json \"voices\")", "WARN")
    return out


@lru_cache(1)
def has_rubberband() -> bool:
    return " rubberband " in subprocess.run(["ffmpeg", "-hide_banner", "-filters"], capture_output=True, text=True, check=True).stdout


def onset(x: np.ndarray) -> int:
    e = np.abs(x)
    on = np.flatnonzero(e > .06 * float(e.max() or 1))
    return int(on[0]) if len(on) else 0


def change(x: np.ndarray, how: tuple[float, float, float]) -> np.ndarray:
    """The line in another person's voice; its length is len(x) / speed. The tape trick moves pitch and tone together, then the pitch alone goes to its place (rubberband keeps the tone). An ffmpeg without
    rubberband moves both together, a little less far."""
    pitch, tone, quick = how
    if not has_rubberband():
        tone = pitch = (pitch + tone) / 2
    r = 2 ** (tone / 12)
    tail = f"rubberband=tempo={quick / r:.5f}:pitch={2 ** ((pitch - tone) / 12):.5f}:formant=preserved:pitchq=quality" if has_rubberband() else f"atempo={quick / r:.5f}"
    n, pad = round(len(x) / quick), SR // 5
    y = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "pipe:0", "-af", f"asetrate={round(SR * r)},aresample={SR},{tail}", "-f", "f32le", "pipe:1"],
                       input=np.pad(np.asarray(x, np.float32), (0, pad)).tobytes(), capture_output=True, check=True).stdout
    y = np.frombuffer(y, np.float32)
    late = onset(y) - round(onset(x) / quick)      # the filter's own delay: the word times must still fit
    y = y[late:] if late > 0 else np.pad(y, (-late, 0))
    return y[:n].copy() if len(y) >= n else np.pad(y, (0, n - len(y)))


def play(segs: list, lines: list[dict], voices: dict[str, str]) -> list:
    """[(samples, word marks)] with every person's own voice."""
    out = []
    for (x, marks), ln in zip(segs, lines, strict=True):
        if p := who(ln):
            how = setting(voices[p])
            x, marks = change(x, how), None if marks is None else [(a / how[2], b / how[2], w) for a, b, w in marks]
        out.append((x, marks))
    return out


MAKER = """WHO SPEAKS: the narrator tells the story. When a person speaks a line themself, that line gets "who": "<person>" (the narrator's lines: "who": "narr"), and lines.json gets "voices": {"<person>": "<setting>"}: each person one
setting of their own for the whole film, made from the one good voice. A line has one speaker. Choose what fits the person:
""" + "\n".join(f"- {k}: {v[3]}" for k, v in SETTINGS.items()) + """
A number makes it weaker or stronger, "old .7" (.3 to 1.3). Never two people with the same setting. If only the narrator speaks: leave "voices" out."""
