"""The LOOK of a film as numbers: one signature and one distance for everything that asks "do these two films look alike?" (1f4).

Owner, 15 Dec: films made by free models all look the same (camera, motion, light) whatever the script; Claude's do not. Measured: each free film
is shot the safe way (square in front, holding still), though their spread from film to film is not smaller than Claude's. The fix is choice, not looser rules: a library of looks that are proven to pass the checks (sz/ours/look_library.json, LOOK_LIBRARY.md), a LOOK PLAN per
video (plan_look) and a novelty gate against the last films (novelty).

  signature(frames, fps, scene?)  small RGB frames of a film -> {camera, light, motion, pacing, framing?}. It reads pixels, so a posted mp4, an
                                  SZ animatic and the gate are measured by the same code; framing needs the scene (look_probe.mjs) and is
                                  left out when there is none.
  distance(a, b)                  -> {axis: 0 .. , "all": weighted mean}: 0 = the same look, 1 = as far apart as two Claude films of the same
                                  week are on average (SCALE is calibrated on them, proof 2026-12-15_look1f4/scale.json).

Every function is deterministic. No model is called here.
"""

from __future__ import annotations

import itertools
import json
import os
import re
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OURS = ROOT / "sz" / "ours"

W, H = 108, 192          # the measuring frame: 9:16, small enough for a whole film in memory
FPS = 8.0
CAPTION = (.60, .78)     # rows a burned-in caption may cover: never measured
MOVES = ("hold", "push", "pull", "pan", "tilt", "drift")


# ───────────────────────── frames ─────────────────────────
def video_frames(path: Path | str, fps: float = FPS, t0: float = 0.0, dur: float | None = None) -> np.ndarray:
    """A video as small RGB frames (n, H, W, 3), uint8."""
    cmd = ["ffmpeg", "-v", "error", *(["-ss", f"{t0:.3f}"] if t0 else []), "-i", str(path), *(["-t", f"{dur:.3f}"] if dur else []),
           "-vf", f"fps={fps},scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    raw = subprocess.run(cmd, capture_output=True, timeout=900, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)


# ───────────────────────── camera: global motion per frame pair ─────────────────────────
def _grid(h: int, w: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Pixel coordinates from the picture's centre in frame widths, and the mask of rows no caption covers."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    keep = np.ones((h, w), np.float32)
    keep[int(CAPTION[0] * h): int(CAPTION[1] * h)] = 0
    keep[:1], keep[-1:], keep[:, :1], keep[:, -1:] = 0, 0, 0, 0
    return (xx - (w - 1) / 2) / w, (yy - (h - 1) / 2) / w, keep


_LEVELS = [(4, *_grid(H // 4, W // 4)), (2, *_grid(H // 2, W // 2)), (1, *_grid(H, W))]


def _down(g: np.ndarray, k: int) -> np.ndarray:
    return g if k == 1 else g[: g.shape[0] // k * k, : g.shape[1] // k * k].reshape(g.shape[0] // k, k, g.shape[1] // k, k).mean((1, 3))


def _warp(img: np.ndarray, x: np.ndarray, y: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """img sampled at pixel positions (x, y), bilinear, and the mask of positions inside it."""
    h, w = img.shape
    inside = ((x >= 0) & (x <= w - 1) & (y >= 0) & (y <= h - 1)).astype(np.float32)
    x, y = np.clip(x, 0, w - 1.001), np.clip(y, 0, h - 1.001)
    i, j = y.astype(np.int32), x.astype(np.int32)
    v, u = y - i, x - j
    return (img[i, j] * (1 - u) + img[i, j + 1] * u) * (1 - v) + (img[i + 1, j] * (1 - u) + img[i + 1, j + 1] * u) * v, inside


def _global(a: np.ndarray, b: np.ndarray) -> tuple[float, float, float, float]:
    """(zoom, pan, tilt, own): the similarity the whole picture moved by from grey frame a to b (direct, gradient based, coarse to fine:
    exact below a pixel, where a slow push lives); zoom = growth per frame, pan and tilt in frame widths (+ = the picture moves right, down);
    own = what still differs once the camera's move is taken out (the people and props), 0-1 of full scale."""
    z = tx = ty = 0.0
    own = 0.0
    for k, X, Y, keep in _LEVELS:
        p, q = _down(a, k), _down(b, k)
        h, w = p.shape
        for _ in range(4 if k > 1 else 3):
            # where the point at (X, Y) of a lies in b
            q2, ins = _warp(q, (X * (1 + z) + tx) * w + (w - 1) / 2, (Y * (1 + z) + ty) * w + (h - 1) / 2)
            gy, gx = np.gradient((p + q2) / 2)
            gx, gy = gx * w, gy * w
            e = q2 - p
            m = keep * ins
            if not m.any():                                   # the two pictures share nothing (a flash, a whip past its own frame): no move can be read
                return 0.0, 0.0, 0.0, float(np.abs(b - a).mean() / 255)
            s = 1.5 * float(np.median(np.abs(e[m > 0]))) + 1.0
            wt = m / (1 + (e / s) ** 2) ** 2                  # what moves by itself loses its vote
            A = np.stack([gx * X + gy * Y, gx, gy])
            M = np.einsum("iab,jab,ab->ij", A, A, wt) + np.eye(3) * 1e-3
            d = np.linalg.solve(M, -np.einsum("iab,ab,ab->i", A, e, wt))
            d = np.clip(d, -.12, .12)
            z, tx, ty = z + float(d[0]), tx + float(d[1]), ty + float(d[2])
            if np.abs(d).max() < 2e-5:
                break
        own = float((np.abs(e) * m).sum() / (m.sum() + 1e-6) / 255)
    return z, tx, ty, own


def camera_track(frames: np.ndarray, fps: float = FPS) -> dict:
    """Per frame pair: zoom, pan, tilt (per second), the picture's own motion, and the cuts (frame indices)."""
    g = frames[..., :3].astype(np.float32) @ np.array([.299, .587, .114], np.float32)
    n = len(g)
    small = g[:, ::6, ::6].reshape(n, -1)
    hist = np.stack([np.histogram(f, bins=24, range=(0, 255))[0] for f in g]).astype(float) / (H * W)
    dh = np.abs(np.diff(hist, axis=0)).sum(1)
    dp = np.abs(np.diff(small, axis=0)).mean(1)
    med = np.array([np.median(dp[max(0, i - 6): i + 7]) for i in range(len(dp))])
    cuts = [int(i + 1) for i in range(len(dp)) if dp[i] > 14 and dp[i] > 3.2 * (med[i] + 1) and dh[i] > .35]
    cs = set(cuts)
    rows = [(0.0,) * 4 if (i + 1) in cs else _global(g[i], g[i + 1]) for i in range(n - 1)]
    tr = np.array(rows, float).reshape(-1, 4)
    k = np.ones(5) / 5                                      # .6 s smoothing: the move, not the jitter of one pair
    sm = np.stack([np.convolve(np.pad(tr[:, j], 2, mode="edge"), k, mode="valid") for j in range(3)], 1) * fps if n > 6 else tr[:, :3] * fps
    return {"zoom": sm[:, 0], "pan": sm[:, 1], "tilt": sm[:, 2], "own": tr[:, 3] * fps, "cuts": cuts, "n": n, "fps": fps}


def move_classes(tr: dict) -> list[str]:
    """The camera's move at every frame pair, by its strongest part: a push or pull (the picture grows or shrinks), a pan (or an arc's
    sideways travel), a tilt or crane, a slow drift, or a hold."""
    out = []
    for z, p, t in zip(tr["zoom"], tr["pan"], tr["tilt"]):
        s = {"zoom": abs(z) * .35, "pan": abs(p), "tilt": abs(t)}   # the same scale: how far a point a third of the frame out travels
        k = max(s, key=s.get)
        v = s[k]
        out.append("hold" if v < .006 else "drift" if v < .018 else ("push" if z > 0 else "pull") if k == "zoom" else k)
    return out


# ───────────────────────── light ─────────────────────────
def light_of(frames: np.ndarray) -> dict:
    """The light and the colour of the film (caption rows left out): key, contrast, saturation, warmth, darkness, side, palette."""
    f = frames[:: max(1, len(frames) // 60)].astype(np.float32) / 255
    keep = np.r_[0: int(CAPTION[0] * H), int(CAPTION[1] * H): H]
    f = f[:, keep]
    y = f @ np.array([.299, .587, .114], np.float32)
    mx, mn = f.max(-1), f.min(-1)
    sat = (mx - mn) / (mx + 1e-4)
    top = y[:, : len(keep) // 3].mean()
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    d = mx - mn + 1e-6
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    pal = np.histogram(hue, bins=8, range=(0, 1), weights=sat * mx)[0]
    per = y.reshape(len(y), -1).mean(1)
    return {"key": float(y.mean()), "contrast": float(y.reshape(len(y), -1).std(1).mean()), "sat": float(sat.mean()), "warm": float((r - b).mean()),
            "dark": float((y < .16).mean()), "high": float((y > .85).mean()), "side": float((y[..., : W // 2].mean((1, 2)) - y[..., W // 2:].mean((1, 2))).mean()),
            "sky": float(top - y.mean()), "change": float(per.std()), "palette": [round(float(v), 4) for v in pal / (pal.sum() + 1e-9)]}


# ───────────────────────── the signature ─────────────────────────
def signature(frames: np.ndarray, fps: float = FPS, scene: dict | None = None) -> dict:
    tr = camera_track(frames, fps)
    mv = move_classes(tr)
    n = max(1, len(mv))
    share = {m: mv.count(m) / n for m in MOVES}
    turns = sum(1 for i in range(1, n) if mv[i] != mv[i - 1] and "hold" not in (mv[i], mv[i - 1]))
    first = mv[: int(2 * fps)] or ["hold"]
    secs = len(frames) / fps
    shots = np.diff([0, *tr["cuts"], len(frames)]) / fps
    own = tr["own"]
    sig = {
        "camera": {**{f"share_{m}": round(share[m], 4) for m in MOVES}, "zoom_rate": float(np.mean(tr["zoom"])), "zoom_abs": float(np.mean(np.abs(tr["zoom"]))),
                   "pan_rate": float(np.mean(tr["pan"])), "pan_abs": float(np.mean(np.abs(tr["pan"]))), "tilt_rate": float(np.mean(tr["tilt"])),
                   "tilt_abs": float(np.mean(np.abs(tr["tilt"]))), "open_zoom": float(np.mean(tr["zoom"][: int(2 * fps)])) if n else 0.0,
                   "open_pan": float(np.mean(tr["pan"][: int(2 * fps)])) if n else 0.0, "turns": turns / max(1e-6, secs)},
        "light": light_of(frames),
        "motion": {"own_mean": float(own.mean()), "own_p90": float(np.percentile(own, 90)), "burst": float(np.percentile(own, 95) / (own.mean() + 1e-4)),
                   "quiet": float((own < .04).mean()), "swing": float(np.std([own[i: i + int(2 * fps)].mean() for i in range(0, max(1, len(own) - 1), int(2 * fps))]))},
        "pacing": {"cuts_per_min": 60 * len(tr["cuts"]) / max(1e-6, secs), "shot_median": float(np.median(shots)), "shot_spread": float(np.std(shots))},
        "moves": {"first": max(set(first), key=first.count), "order": [max(set(q), key=q.count) for q in (mv[int(i * n / 8): int((i + 1) * n / 8)] or ["hold"] for i in range(8))]},
        "secs": round(secs, 2),
    }
    for k in ("framing", "path", "staging"):
        if scene and scene.get(k):
            sig[k] = scene[k]
    return json.loads(json.dumps(sig, default=float))


# ───────────────────────── one distance ─────────────────────────
AXES = ("camera", "framing", "light", "motion", "pacing")       # the axes of the library and of a plan
WEIGHT = {"camera": .22, "path": .22, "framing": .14, "light": .24, "motion": .12, "pacing": .06}
# one unit of every measure = its spread over the Claude-made films of 3-7 Dec 2026 (proof 2026-12-15_look1f4/scale.json); path and framing (read from
# an SZ scene) in plain units: a dolly of a third, an arc of 12 degrees, a crane of 0.6 m, a lens change of 8 degrees ...
SCALE: dict = {
    "camera": {"share_hold": 0.0562, "share_push": 0.0297, "share_pull": 0.0257, "share_pan": 0.0657, "share_tilt": 0.0694, "share_drift": 0.0622, "zoom_rate": 0.0116, "zoom_abs": 0.0185, "pan_rate": 0.0046, "pan_abs": 0.00911, "tilt_rate": 0.00742, "tilt_abs": 0.00761, "open_zoom": 0.024, "open_pan": 0.0143, "turns": 0.223},
    "light": {"key": 0.0685, "contrast": 0.0163, "sat": 0.0861, "warm": 0.0538, "dark": 0.1, "high": 0.0127, "side": 0.0146, "sky": 0.0299, "change": 0.0228},
    "motion": {"own_mean": 0.0594, "own_p90": 0.153, "burst": 0.271, "quiet": 0.0119, "swing": 0.0373},
    "pacing": {"cuts_per_min": 2.62, "shot_median": 2.25, "shot_spread": 2.27},
    "path": {"dolly": .3, "arc": 12.0, "crane": .6, "lens": 8.0, "slide": .3, "late": .15},
    "framing": {"dist": 1.5, "eye": .6, "fov": 12.0, "az": 10.0, "head": .03},
}
PAIR = 1.2      # the mean raw distance of two of those films: distance() divides by it, so 1 = as far apart as two Claude films


def _axis(a: dict, b: dict, unit: dict) -> float:
    d = [min(3.0, abs(a[k] - b[k]) / unit[k]) for k in unit if isinstance(a.get(k), (int, float)) and isinstance(b.get(k), (int, float))]
    if "palette" in a and "palette" in b:
        d += [min(3.0, 3 * sum(abs(x - y) for x, y in zip(a["palette"], b["palette"])))] * 2
    return sum(d) / len(d) if d else 0.0


# the staging, measured in the scene (look_probe.mjs): people in the picture, animals, how far apart they stand (m), how high somebody gets (m), how far they walk (m),
# how often the thing changes hands. Its own number, never part of "all": a new staging must not buy back a light or a camera that is too close
STAGE_SCALE = {"people": 1.0, "animals": 1.0, "spread": 1.0, "rise": .5, "travel": 1.0, "passes": 1.0}


def distance(a: dict, b: dict) -> dict:
    """How far apart two looks are, per axis and together (1 = two Claude films of one week, 0 = the same look)."""
    out = {ax: round(_axis(a[ax], b[ax], unit) / PAIR, 3) for ax, unit in SCALE.items() if a.get(ax) and b.get(ax)}
    w = sum(WEIGHT[ax] for ax in out) or 1
    out["all"] = round(sum(WEIGHT[ax] * v for ax, v in out.items()) / w, 3)
    if a.get("staging") and b.get("staging"):
        out["staging"] = round(_axis(a["staging"], b["staging"], STAGE_SCALE), 3)
    return out


# ───────────────────────── the library, the script's mood ─────────────────────────
LIBRARY = OURS / "look_library.json"
MOODS = ("calm", "serious", "tense", "sly", "shock", "sad", "grand", "hopeful", "curious", "intimate", "busy", "playful", "funny")
MOOD_WORDS = {   # what a script says -> how it should feel (word starts, lower case)
    "tense": "steal stole theft thief robb guard police escap hid hide wait lock alarm chase prison arrest danger gun trap",
    "sly": "con trick fool fake forg lie lied cheat secret quiet swap pretend bait swindl scam loophole",
    "shock": "sudden explod crash vanish disappear nobody never impossible strange gone",
    "sad": "lost poor died death alone cold ruin broke hunger widow grave bankrupt",
    "grand": "king queen palace empire army world million billion museum bank tower ship train",
    "hopeful": "won first saved new invent dream idea worked success grew built",
    "curious": "why how inside found discover notice question odd weird experiment",
    "serious": "law court judge tax debt rule govern contract paper sign",
    "busy": "factory shop queue sell sold market orders workers machine every price customer",
    "playful": "toy game candy children party dance song balloon",
    "funny": "absurd silly laugh duck goat potato cheese donkey chicken monkey",
    "intimate": "letter mother father son daughter friend brother sister whisper wife husband",
    "calm": "morning garden tea kitchen home village farm",
}
NICHE_MOODS = {"heist": ("tense", "sly", "shock"), "scam": ("sly", "funny", "tense"), "loophole": ("curious", "sly", "busy"), "business": ("busy", "hopeful", "serious"),
               "invention": ("curious", "hopeful", "playful"), "trick": ("playful", "funny", "curious")}
PLACE_WORDS = {"snow_farm": "snow winter ice frost frozen", "jetty": "ship boat harbour harbor port sea sailor dock captain", "barn_yard": "farm barn field cow hen village hay", "factory_yard": "factory yard works brick gate warehouse barrel store depot",
               "desert_pass": "desert sand cave camel gold mine", "town_square": "hall town square city street market crowd", "kitchen": "kitchen cook bake tea home", "stone_office": "castle fort letter desk ledger candle king",
               "field_lab": "radar tube lab experiment inventor tool workshop hut"}


def library(path: Path | None = None) -> dict:
    return json.loads(Path(path or LIBRARY).read_text(encoding="utf-8"))


def _text(script) -> str:
    j = script if isinstance(script, dict) else {}
    return " ".join(str(x.get("text", "")) for x in j.get("lines") or [] if isinstance(x, dict)).lower()


def _hits(text: str, words: str) -> int:
    return sum(1 for w in re.findall(r"[a-z]+", text) if any(w.startswith(s) for s in words.split()))


def moods(script: dict | None) -> list[str]:
    """The script's moods, strongest first: what it names itself ("mood"), the niche's, and the words it uses."""
    j = script if isinstance(script, dict) else {}
    own = [m for m in ([j["mood"]] if isinstance(j.get("mood"), str) else j.get("mood") or []) if m in MOODS]
    text, niche = _text(j), str(j.get("niche", "")).lower()
    score = {m: _hits(text, w) + (2 if m in NICHE_MOODS.get(niche, ()) else 0) + (6 if m in own else 0) for m, w in MOOD_WORDS.items()}
    top = sorted((m for m in score if score[m] > 0), key=lambda m: (-score[m], MOODS.index(m)))
    return (top or ["serious", "curious"])[:4]


# ───────────────────────── history ─────────────────────────
KEEP, WINDOW = 40, 10        # films kept in the file; films a new look is compared with


def history_path() -> Path:
    """sz/ours/look_history.json; SZ_LOOK_HISTORY names another file (tests and test films never write the channel's)."""
    return Path(os.environ.get("SZ_LOOK_HISTORY") or OURS / "look_history.json")


def history(path: Path | None = None) -> list[dict]:
    p = Path(path or history_path())
    return json.loads(p.read_text(encoding="utf-8")).get("films", []) if p.exists() else []


def remember(slug: str, plan: dict | None, sig: dict | None, work: str = "", path: Path | None = None) -> list[dict]:
    """The film's look goes into the history (its final passed). A film is in it once: a new final replaces the old entry."""
    p = Path(path or history_path())
    films = [f for f in history(p) if f.get("slug") != slug] + [{"slug": slug, "work": work, "look": ids(plan), "sig": sig}]
    p.parent.mkdir(parents=True, exist_ok=True)
    d = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    d = {"about": "The looks of the last ORG films, newest last (pipeline/look.py): a new film never repeats the combination of the last 10 and must measure apart from them. examples = the worked examples shown last.",
         "films": films[-KEEP:], "examples": d.get("examples", [])}
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    return films[-KEEP:]


def ids(plan: dict | None) -> dict:
    """{axis: option id} of a plan (or of an id map), its staging too."""
    return {ax: (plan[ax].get("id") if isinstance(plan[ax], dict) else plan[ax]) for ax in (*AXES, "staging") if plan and plan.get(ax)}


def shared(a: dict, b: dict) -> list[str]:
    a, b = ids(a), ids(b)
    return [ax for ax in AXES if a.get(ax) and a.get(ax) == b.get(ax)]


# ───────────────────────── the LOOK PLAN ─────────────────────────
MAX_SHARED = {"claude": 3, "free": 2}     # axes a new look may share with any one of the last films (5 axes; free work: stricter)
STAGING_RESTS = 3       # a staging is what a viewer remembers: two films close in time never share one, as long as another one tells the story
RESTS = {"light": 3, "camera": 2}         # what a viewer notices first: a light (and its place) rests for three films, a camera move for two


def plan_staging(script: dict | None, seed: int | str, last: list[dict] | None = None, lib: dict | None = None) -> dict:
    """Who stands where and does what: the staging that tells this script best and that none of the last three films used. An option is only
    offered when the script's own words carry all it needs (a dog, soldiers and a hall); handover needs nothing. {id, what, p}; only = True
    says that nothing else tells this story, so it may repeat (the gate reads it)."""
    import random

    opts, text, want = (lib or library())["staging"], _text(script), moods(script)
    rnd = random.Random(f"{seed}|staging")
    last = [ids(f.get("look")).get("staging") for f in (history() if last is None else last)][-WINDOW:]
    ok = [o for o, v in opts.items() if not v.get("off") and all(_words(text, w) for w in v["needs"])]      # off = a reason: built, not yet passed by the judge
    fresh = [o for o in ok if o not in last[-STAGING_RESTS:]]
    ago = lambda o: next((i for i, x in enumerate(reversed(last)) if x == o), WINDOW)
    score = {o: 3 * min(3, _words(text, opts[o]["words"])) + sum(4 - i for i, m in enumerate(want) if m in opts[o]["moods"]) + (2 if opts[o]["needs"] else 0) - max(0, 5 - ago(o)) + rnd.random() for o in ok}
    pick = max(fresh, key=lambda o: score[o]) if fresh else max(ok, key=ago)
    return {"id": pick, "what": opts[pick]["what"], "p": opts[pick]["p"], **({} if fresh else {"only": True})}


def _words(text: str, words: str) -> int:
    """How many of these whole words the text says (a word start is too loose here: "door" is in "doorbell", "pot" in "potato")."""
    said = set(re.findall(r"[a-z]+", text))
    return sum(1 for w in words.split() if w in said)


def _rank(opts: dict, want: list[str], last: list[dict], ax: str, text: str, at: list | tuple = ()) -> list[tuple[float, str]]:
    """Options of one axis by fit: the script's moods, its place words (light), and the places the staging belongs to (at), and how long ago the option was last used."""
    out = []
    for o, v in opts.items():
        s = sum((4 - i) for i, m in enumerate(want[:4]) if m in v["moods"])
        if ax == "light":
            s += 3 * min(3, _hits(text, PLACE_WORDS.get(v["p"].get("place"), ""))) + (8 if o in at else 0)
        for ago, f in enumerate(reversed(last)):        # the last film's options cost most
            if ids(f.get("look")).get(ax) == o:
                s -= max(.5, 5 - ago)
        out.append((s, o))
    return sorted(out, key=lambda x: (-x[0], x[1]))


def shortlist(script: dict | None, seed: int | str, last: list[dict] | None = None, work: str = "claude", lib: dict | None = None, n: int = 3, tried: list[dict] | None = None, staging: str | None = None) -> list[dict]:
    """n looks that fit the script, are no combination of the last 10 films, share at most MAX_SHARED axes with any of them and are unlike
    each other. Deterministic: same script, seed and history -> same list."""
    import random

    lib = lib or library()
    last = (history() if last is None else last)[-WINDOW:] + [{"slug": "tried", "look": t} for t in tried or []]
    niche = str((script or {}).get("niche", "")).lower()
    allowed = (lib.get("categories") or {}).get(niche) or {}
    want, text, rnd = moods(script), _text(script), random.Random(f"{seed}|{niche}|{work}")
    pools = {}
    for ax in AXES:
        opts = {o: v for o, v in lib[ax].items() if (not allowed.get(ax) or o in allowed[ax]) and not _clash({ax: o, "staging": staging}, lib)}
        ranked = _rank(opts, want, last, ax, text, (lib.get("staging") or {}).get(staging, {}).get("at", ()))
        cut = ranked[min(len(ranked), 5) - 1][0]
        pools[ax] = [(s, o) for s, o in ranked if s >= cut]         # the best five (and their equals) of the axis
    combos = [dict(zip(AXES, (o for _, o in c)), _s=sum(s for s, _ in c) + 6 * rnd.random()) for c in itertools.product(*(pools[ax] for ax in AXES))]
    combos.sort(key=lambda c: (-c["_s"], [c[ax] for ax in AXES]))
    films = [f for f in last if f.get("look")]
    fits = lambda c, limit: not _clash(c, lib) and all(len(shared(c, f["look"])) <= limit for f in films)
    rested = lambda c: all(c[ax] != ids(f["look"]).get(ax) for ax, n_ in RESTS.items() for f in films[-n_:])
    picked: list[dict] = []
    for limit in range(MAX_SHARED.get(work, 2), len(AXES)):          # a full history can leave nothing at the strict limit: one axis looser, never the same combination
        for c in combos:
            if len(picked) < n and fits(c, limit) and (rested(c) or limit > MAX_SHARED.get(work, 2)) and all(len(shared(c, p)) <= 2 for p in picked):
                picked.append({ax: c[ax] for ax in AXES})
        if len(picked) >= n:
            break
    return picked


ANCHOR_VIEW = {"low_hero": "low", "eye_normal": "level", "long_lens": "level"}     # every other framing looks from above


def anchor(plan: dict) -> str:
    """The style anchor of a planned film for `sz_rules.py <ep> look-auto --anchor`: the proven look frame of its light at its camera height."""
    look = ids(plan)
    return f"look_frames/{look['light']}.{ANCHOR_VIEW.get(look['framing'], 'high')}.jpg"


def _clash(c: dict, lib: dict) -> bool:
    """Options that cannot go together (the library's "never": a 7 m long lens in a 4 m room)."""
    for rule in lib.get("never") or []:
        if all(c.get(ax) in (v if isinstance(v, list) else [v]) for ax, v in rule.items() if ax in (*AXES, "staging")):
            return True
    return False


def plan_look(script: dict | None, seed: int | str, last: list[dict] | None = None, work: str = "claude", choose=None, lib: dict | None = None, tried: list[dict] | None = None) -> dict:
    """The LOOK PLAN of one film: code makes a shortlist of three looks (mood, seed, history), a model may choose one of them (choose(menu) ->
    1, 2 or 3; anything else = the first), and the library's own numbers go into the plan. The model never invents a number."""
    lib = lib or library()
    stage = plan_staging(script, seed, (history() if last is None else last) + [{"look": t} for t in tried or []], lib) if lib.get("staging") else None
    cands = shortlist(script, seed, last, work, lib, tried=tried, staging=stage and stage["id"])
    if not cands:
        raise ValueError("no look left for this script: the library's categories leave no combination the last films did not use")
    k, by = 0, "code"
    if choose is not None and len(cands) > 1:
        try:
            m = re.search(r"[1-9]", str(choose(menu(cands, script, lib))))
            if m and int(m.group()) <= len(cands):
                k, by = int(m.group()) - 1, "model"
        except Exception as e:  # noqa: BLE001 - no answer: the code's first choice stands
            print(f"look: no choice from the model ({str(e)[:120]}): the first look stands")
    out = {ax: {"id": cands[k][ax], "what": lib[ax][cands[k][ax]]["what"], "p": lib[ax][cands[k][ax]]["p"]} for ax in AXES}
    if stage:
        out["staging"] = stage
    return dict(out, moods=moods(script), seed=str(seed), work=work, by=by, others=[c for i, c in enumerate(cands) if i != k])


def menu(cands: list[dict], script: dict | None, lib: dict | None = None) -> str:
    """The shortlist in words, for the model that chooses."""
    lib = lib or library()
    rows = [f"{i}. " + " | ".join(f"{ax}: {lib[ax][c[ax]]['what']}" for ax in AXES) for i, c in enumerate(cands, 1)]
    return ("LOOK PLAN. Three looks, all proven, none used in the last ten films. Read the script and choose the one that tells THIS story best "
            f"(its moods: {', '.join(moods(script))}). Answer with the number only: 1, 2 or 3.\n" + "\n".join(rows) + "\n\nSCRIPT:\n" + "\n".join(
                str(x.get("text", "")) for x in (script or {}).get("lines") or [] if isinstance(x, dict)))


def brief(plan: dict) -> str:
    """The plan for the maker of the film (step_brief of the look and film steps)."""
    rows = [f"- {ax}: {plan[ax]['id']} ({plan[ax]['what']}) {json.dumps(plan[ax]['p'], ensure_ascii=False)}" for ax in AXES if plan.get(ax)]
    if s := plan.get("staging"):     # a ready staging that comes again is no idea: the film gets its own (owner, 26 Dec: creativity)
        rows.append(f"- staging: THIS FILM'S OWN. No ready one tells this story fresh (the nearest is {s['id']}: {s['what']}). Invent from the story who is there, where each would really be and what they do"
                    if s.get("only") else f"- staging: {s['id']} ({s['what']}) {json.dumps(s['p'], ensure_ascii=False)}; your own where the story has a better one")
    return ("LOOK PLAN OF THIS FILM (look/plan.json, used by lib/look.js, the staging by lib/stagings.js; its options were picked so that this film is unlike the last ten: keep them as the base, with "
            "their own numbers. On that base the film is yours: where the story asks for it the camera leaves the plan's move and comes back (ride() of lib/camera_ride.js), people do what this story needs. Each option has a worked run in "
            "sz/ours/look_library.json; the hands, staging and quality rules stay exactly as they are):\n" + "\n".join(rows)
            + f"\nStyle anchor: sz_rules.py <episode> look-auto --anchor {anchor(plan)}")


# ───────────────────────── the novelty gate ─────────────────────────
# the measured distance a new film keeps from each of the last 10. Calibrated on ten look films (tests/fixtures/look/ten_films.json): one plan with other people,
# another prop and mirrored measures .14-.25 from itself, two different plans .70-1.08; only the light changed .51 (the plan's own check stops that one)
MIN_APART = {"claude": .35, "free": .5}
# the measured staging against each of the last three films: the same staging with another cast and prop measures 0.0-.1, any two of the library .3 and more
MIN_STAGING = .25


def novelty(plan: dict | None, sig: dict | None, last: list[dict] | None = None, work: str = "claude") -> dict:
    """Is this look new? The plan's combination and the measured look against the last 10 films -> {ok, fixes, nearest}. A fix names the axes to
    change, never a quality rule to loosen."""
    last = (history() if last is None else last)[-WINDOW:]
    out: dict = {"ok": True, "fixes": [], "nearest": None, "compared": len(last)}
    if plan is None:
        if work == "free":
            out["fixes"].append({"kind": "look:no-plan", "what": "free-model work has no look plan", "where": "look/plan.json", "fix": "run the LOOK PLAN step (python -m pipeline.look plan <episode>) and build the film on it (lib/look.js)"})
        out["ok"] = not out["fixes"]
        return out
    for f in last:
        same = shared(plan, f.get("look") or {})
        if len(same) > MAX_SHARED.get(work, 2) and len(same) >= sum(1 for ax in AXES if ids(f.get("look")).get(ax)) - (1 if work == "free" else 0):
            out["fixes"].append({"kind": "look:repeat", "what": f"the look plan repeats {f['slug']} ({', '.join(same)})", "where": "look/plan.json",
                                 "fix": f"plan again (python -m pipeline.look plan <episode> --again): change {', '.join(a for a in ('camera', 'light', 'motion') if a in same) or same[0]}"})
    stage = plan.get("staging") or {}
    for f in [] if stage.get("only") else last[-STAGING_RESTS:]:
        same_id = stage.get("id") and stage["id"] == ids(f.get("look")).get("staging")
        d = distance(sig, f["sig"]).get("staging") if sig and f.get("sig") else None
        if same_id or (d is not None and d < MIN_STAGING):
            out["fixes"].append({"kind": "look:staging", "what": f"the same staging as {f['slug']}" + (f" ({stage['id']})" if same_id else "") + (f": measured {d:.2f} apart, needs {MIN_STAGING}" if d is not None else ""),
                                 "where": "look/plan.json" if same_id else "the film against look_history.json", "fix": "another staging from the library (python -m pipeline.look plan <episode> --again): other people, another action, not only another place"})
    if sig:
        near = sorted(((distance(sig, f["sig"]), f["slug"]) for f in last if f.get("sig")), key=lambda x: x[0]["all"])
        if near:
            d, slug = near[0]
            out["nearest"] = {"film": slug, **d}
            if d["all"] < MIN_APART.get(work, .5):
                low = sorted((k for k in d if k not in ("all", "staging")), key=lambda k: d[k])[:3]
                out["fixes"].append({"kind": "look:same", "what": f"looks like {slug}: {d['all']:.2f} apart, needs {MIN_APART.get(work, .5)} (closest in {', '.join(f'{k} {d[k]:.2f}' for k in low)})",
                                     "where": "the film against look_history.json", "fix": f"take another option of the library for {', '.join('camera' if k == 'path' else k for k in low[:2])} (python -m pipeline.look plan <episode> --again); every hand and staging rule stays"})
    out["ok"] = not out["fixes"]
    return out


# ───────────────────────── an episode's look ─────────────────────────
def load_plan(ep: Path) -> dict | None:
    p = Path(ep) / "look" / "plan.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def _script(ep: Path) -> dict:
    p = Path(ep) / "lines.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def plan_episode(ep: Path, work: str = "free", seed: int | str | None = None, choose=None, again: bool = False) -> dict:
    """The LOOK PLAN step: writes <episode>/look/plan.json (the seed is the episode's name, so a second run gives the same plan).
    again: the novelty gate said too close: the plans tried so far count as films to keep away from."""
    ep, old = Path(ep), load_plan(ep)
    tried = [*old.get("tried", []), ids(old)] if again and old else []
    last = [f for f in history() if f.get("slug") != ep.name]
    plan = plan_look(_script(ep), seed if seed is not None else ep.name, last, work, choose, tried=tried[-3:])
    if tried:
        plan["tried"] = tried
    (ep / "look").mkdir(parents=True, exist_ok=True)
    (ep / "look" / "plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
    return plan


def measure(ep: Path, out: Path | None = None) -> dict:
    """The film's measured look: look_probe.mjs plays it small (no captions) and reads its camera path and framing -> the signature."""
    from PIL import Image

    ep = Path(ep).resolve()
    ws = ep.parents[1]
    d = Path(out or _qc(ep))
    r = subprocess.run(["node", str(OURS / "tools" / "look_probe.mjs"), f"episodes/{ep.name}/index.html", "--dir", str(d)], cwd=ws, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
    if r.returncode:
        raise RuntimeError(f"look_probe: {(r.stdout + r.stderr)[-400:]}")
    scene = json.loads((d / "scene.json").read_text(encoding="utf-8"))
    frames = np.stack([np.asarray(Image.open(p).convert("RGB").resize((W, H), Image.Resampling.BOX)) for p in sorted(d.glob("f_*.jpg"))])
    sig = signature(frames, scene["fps"], scene)
    (d / "signature.json").write_text(json.dumps(sig, indent=1), encoding="utf-8")
    for p in d.glob("f_*.jpg"):
        p.unlink()
    return sig


def saved_signature(ep: Path) -> dict | None:
    """The signature the rough step measured (qc/<slug>/look_probe/signature.json), whatever film it was."""
    p = _qc(ep) / "signature.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def _qc(ep: Path) -> Path:
    ep = Path(ep).resolve()
    return (ep.parents[1] if ep.parent.name == "episodes" else ep) / "qc" / ep.name / "look_probe"


def signature_of(ep: Path, film: str) -> dict:
    """The film's signature: the saved one when it is of this film, else measured now."""
    sig = saved_signature(ep)
    if sig is None or sig.get("film") != film:
        sig = dict(measure(ep), film=film)
        (_qc(ep) / "signature.json").write_text(json.dumps(sig, indent=1), encoding="utf-8")
    return sig


def remember_film(ep: Path, plan: dict | None, work: str, film: str) -> None:
    """A finished film goes into the history, planned or not: free films must be unlike Claude's too. Measuring it may fail (no node, no
    browser): then only its plan is remembered, and a film without both is not remembered at all."""
    sig = saved_signature(ep)
    if sig is None:
        try:
            sig = signature_of(ep, film)
        except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as e:
            print(f"look: {Path(ep).name} was not measured: {str(e)[:160]}")
    if plan or sig:
        remember(Path(ep).name, plan, sig, work)


FRAME_AT = "1.3"        # s: just after the hook, everybody of the place is in the picture


def line_times(ep: Path) -> list[str]:
    """The middle of every sentence in the first 10 s (the scene that exists at the look step): the judge is asked whether each sentence has its thing in the frame, and one
    frame cannot answer that."""
    try:
        words = json.loads((Path(ep) / "timeline.json").read_text(encoding="utf-8")).get("words") or []
    except (OSError, ValueError, AttributeError):
        return []
    by: dict = {}
    for w in words:
        by.setdefault(w.get("line"), []).append(w)
    mid = [(v[0]["t0"] + v[-1]["t1"]) / 2 for v in by.values()]
    return [f"{t:.2f}" for t in mid if t < 10 and abs(t - float(FRAME_AT)) > .25]


def own_frames(ep: Path, film: str) -> tuple[list[Path], str | None]:
    """The look frame of a planned film, of the film as it is now: look/frame.jpg with look/frame.txt = the film it shows. Missing or of an
    older film: it is shot now (no captions). refs/ holds the style anchor, another film's picture, so it is never the answer.
    -> (frames, None) or ([], why)."""
    ep = Path(ep).resolve()
    jpg, txt = ep / "look" / "frame.jpg", ep / "look" / "frame.txt"       # .txt: a .json in here would change the film's hash
    out = _qc(ep).parent / "look_frame"
    more = lambda: [p for p in sorted(out.glob("t*.jpg"), key=lambda p: float(p.stem[1:])) if float(p.stem[1:]) != float(FRAME_AT)]
    times = line_times(ep)
    if jpg.exists() and txt.exists() and txt.read_text(encoding="utf-8").strip() == film and len(more()) >= len(times):
        return [jpg, *more()], None
    if not (ep / "index.html").exists() or not (ep / "film.js").exists():
        return [], "no film.js yet, so no frame of this film: build its first scene on the look plan, then judge the look"
    for p in out.glob("t*.jpg"):
        p.unlink()
    try:
        r = subprocess.run(["node", "tools/render.mjs", f"episodes/{ep.name}/index.html", "--q", "s=.5&nocap=1", "--stills", ",".join([FRAME_AT, *times]), "--dir", str(out)], cwd=ep.parents[1],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", check=False, timeout=1800)
        got = sorted(out.glob("t*.jpg"), key=lambda p: abs(float(p.stem[1:]) - float(FRAME_AT)))
        if r.returncode or not got:
            return [], f"the look frame could not be shot: {(r.stdout + r.stderr)[-300:]}"
    except (OSError, subprocess.SubprocessError) as e:
        return [], f"the look frame could not be shot: {str(e)[:300]}"
    jpg.parent.mkdir(exist_ok=True)      # a film without a look plan has no such folder yet
    jpg.write_bytes(got[0].read_bytes())
    txt.write_text(film, encoding="utf-8")
    return [jpg, *more()], None


def reel_row(ep: Path) -> dict:
    """compare_ref.py on the episode's look frame: how near its light and colour numbers sit to the 15 reference reels (band score) and to the
    closest reel frame (match score). Recorded with the look step; skipped where the reels are not (they never leave the owner's PC)."""
    frames = sorted((Path(ep) / "look").glob("*.jpg"))   # the film's own frame; refs/ holds the anchor, which is not our picture
    reels = Path(os.environ.get("REEL_REF_DIR", "C:/Users/Asus/shorts-bot-local/reel_ref/reference_channel"))
    if not frames or not reels.exists():
        return {"skipped": "no look frame" if not frames else "the reference reels are not on this machine"}
    import sys
    import tempfile

    tool = ROOT / ".claude" / "skills" / "animated-shorts-kit" / "code" / "src" / "engine" / "tools" / "compare_ref.py"
    with tempfile.TemporaryDirectory() as td:   # the side-by-side holds a reel frame: it is deleted, only the numbers stay
        r = subprocess.run([sys.executable, str(tool), str(frames[0]), "--auto", "--name", "look", "--out", td], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300, check=False)
        js = sorted(Path(td).rglob("look.json"))
        if r.returncode or not js:
            return {"skipped": f"compare_ref failed: {(r.stdout + r.stderr)[-160:]}"}
        d = json.loads(js[0].read_text(encoding="utf-8"))
    return {"frame": frames[0].name, "reel": d.get("reel"), "band_0_100": d.get("score_0_100"), "match_0_100": d.get("match_0_100")}


# ───────────────────────── the worked examples of free script work ─────────────────────────
EXAMPLES = OURS / "examples"


def examples(lang: str = "en") -> list[dict]:
    return json.loads((EXAMPLES / f"{'hi' if lang == 'hi' else 'en'}.json").read_text(encoding="utf-8"))["examples"]


def _used_examples() -> list[str]:
    p = history_path()
    return json.loads(p.read_text(encoding="utf-8")).get("examples", []) if p.exists() else []


def example_for(lang: str, seed: int | str, niche: str | None = None, used: list[str] | None = None) -> dict:
    """ONE worked example, another one for every video: of the script's niche first, never one of the last half of the pool that was shown
    (look_history.json "examples"), then by seed. Deterministic for the same seed and history."""
    import random

    pool = examples(lang)
    used = (_used_examples() if used is None else used)[-(len(pool) // 2):]
    key = lambda e: f"{'hi' if lang == 'hi' else 'en'}:{e['id']}"
    fresh = [e for e in pool if key(e) not in used] or pool
    same = [e for e in fresh if e["niche"] == str(niche or "").lower()]
    return random.Random(f"{seed}|{niche}").choice(same or fresh)


def note_example(lang: str, ex: dict) -> None:
    """The example a free script was written from goes into the history, so the next script gets another one."""
    p = history_path()
    d = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {"films": []}
    d["examples"] = [*d.get("examples", []), f"{'hi' if lang == 'hi' else 'en'}:{ex['id']}"][-KEEP:]
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")


def example_text(ex: dict) -> str:
    s = ex["script"]
    n = sum(len(x["text"].split()) for x in s["lines"])
    body = "{" + ",\n ".join(f'"{k}": ' + ("[\n  " + ",\n  ".join(json.dumps(x, ensure_ascii=False) for x in v) + "]" if k in ("lines", "models") else json.dumps(v, ensure_ascii=False)) for k, v in s.items()) + "}"
    return (f"WORKED EXAMPLE ({ex['niche']} niche, 45 s, {len(s['lines'])} lines, {n} words; sources: {ex['sources']}). It shows the FORM: line count, word count, one visible action per line, the plant and "
            f"where it pays off. Another video gets another example: never copy its story, its object or its sentences.\n{body}\nWHY IT PASSES: {ex['why']}; line 1 is the object doing the strange thing, every line "
            f"shows something, the twist ({s['twist']}) sits at 60-80 %, no year in the voice, every building and machine is in \"models\".")


def main(argv: list[str] | None = None) -> int:
    import argparse

    ap = argparse.ArgumentParser(description="The look of an ORG film: plan it, measure it, compare it with the last ten.")
    ap.add_argument("cmd", choices=("plan", "measure", "check", "remember"))
    ap.add_argument("episode", type=Path)
    ap.add_argument("--work", default="free", choices=("claude", "free"))
    ap.add_argument("--seed")
    ap.add_argument("--again", action="store_true", help="the last plan was too close to another film: plan another look")
    ap.add_argument("--pick", choices=("free", "claude"), help="let this model choose one of the three looks (default: the first)")
    a = ap.parse_args(argv)
    if a.cmd == "plan":
        from pipeline import director

        pick = {"free": director._free_only, "claude": director._claude_only}.get(a.pick)
        print(brief(plan_episode(a.episode, a.work, a.seed, pick, a.again)))
        return 0
    sig = measure(a.episode)
    if a.cmd == "measure":
        print(json.dumps(sig, indent=1))
        return 0
    if a.cmd == "remember":
        print(f"{len(remember(a.episode.name, load_plan(a.episode), sig, a.work))} films in {history_path()}")
        return 0
    res = novelty(load_plan(a.episode), sig, None, a.work)
    print(json.dumps(res, indent=1))
    return 0 if res["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
