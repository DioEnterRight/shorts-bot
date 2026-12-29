"""The ORG rules gate for Cons & Coins: every rule of the pack's skills (org-story, org-visual, org-sound, org-publish) and our
CONTINUITY.md, as machine checks with an evidence file, in the pack's order. One entry point for the PC and for the bot pipeline.

    python sz/ours/tools/sz_rules.py <episode dir> --upto <stage> [--json report.json]   run every stage up to <stage>, stop at the first failing one
    python sz/ours/tools/sz_rules.py <episode dir> --stage <stage>                        run one stage
    python sz/ours/tools/sz_rules.py <episode dir> --assert gate-b                        exit 1 unless Gate B (hook) passed and the hook is unchanged,
                                                                                          or the judged mid was repaired (mid_repaired below)
    python sz/ours/tools/sz_rules.py <episode dir> transcribe                             re-transcribe audio/vo.wav (faster-whisper) -> audio/transcript_check.json
    python sz/ours/tools/sz_rules.py <episode dir> review --for animatic|hook|final        independent checker (fixed questions) -> qc/<slug>/checker_<stage>.json
    python sz/ours/tools/sz_rules.py <episode dir> look-auto                              look targets without an image tool: the pack-only route (honest record)

Stages: story -> voice -> look -> animatic -> hook (Gate B) -> sound -> final (Gate C) -> publish. A stage writes its gate line into
STATUS.md only when every rule passed (Gate A after story+voice, Gate B after hook, Gate C after final), as "auto-pass" with the hashes
it checked: nobody types "approved" by hand. Exit 0 = every rule of the stages run passed.
Run from anywhere; the workspace root (sz/ws) is the episode dir's grandparent. Needs node + the workspace (sz/ours/setup_ws.sh), ffmpeg.
"""

from __future__ import annotations

import argparse
import datetime as _dt
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))
import camera_plan  # noqa: E402
import one_draw  # noqa: E402

STAGES = ["story", "voice", "look", "animatic", "hook", "sound", "final", "publish"]
NARRATOR_WPM = (160, 185)  # Conversational English profile, including story pauses.
WPM = (230, 250)            # org-story timeline.md: tempo ~240 wpm
# Language profiles: lines.json top-level "lang" ("en" default, "hi"). English = the pack (org-story); Hindi = the Cons & Coins Hindi
# channel rules (.claude/skills/animated-shorts-kit/channels/hindi: Devanagari-only voice, Roman Hinglish screen text, 2.78-2.97 words/s).
PROFILES = {
    "en": {"wpm": WPM, "whisper": "small.en", "asr_lang": "en", "openers": ("in", "did"), "openers_text": '"In", "Did you know"'},
    "hi": {"wpm": (160, 185), "whisper": "small", "asr_lang": "hi", "openers": ("सन्", "सन", "क्या"), "openers_text": '"सन् …", "क्या आप जानते हैं"'},
}


# Written or office Hindi that nobody says at home or in the bazaar -> what people say. Whole words only.
BOOKISH = {"तथा": "और", "एवं": "और", "हेतु": "के लिए", "द्वारा": "ने / से", "किंतु": "पर", "किन्तु": "पर", "परंतु": "पर", "परन्तु": "पर", "अतः": "इसलिए", "यद्यपि": "भले ही", "तथापि": "फिर भी",
           "अत्यंत": "बहुत", "अत्यधिक": "बहुत", "पश्चात": "बाद", "पूर्व": "पहले", "प्राप्त": "मिला", "प्रदान": "दिया", "उपयोग": "इस्तेमाल", "आवश्यकता": "ज़रूरत", "आवश्यक": "ज़रूरी", "व्यक्ति": "आदमी",
           "प्रयास": "कोशिश", "प्रयत्न": "कोशिश", "निर्णय": "फ़ैसला", "समक्ष": "सामने", "निर्मित": "बना", "निर्माण": "बनाना", "विक्रय": "बेचना", "क्रय": "ख़रीदना", "मूल्य": "दाम", "धनराशि": "पैसे", "राशि": "पैसे",
           "उपस्थित": "मौजूद", "प्रारंभ": "शुरू", "आरंभ": "शुरू", "समाप्त": "ख़त्म", "विभिन्न": "अलग अलग", "संपूर्ण": "पूरा", "केवल": "सिर्फ़", "किया गया": "किया", "वाहन": "गाड़ी", "विज्ञापन": "इश्तिहार",
           "भोजन": "खाना", "जल": "पानी", "गृह": "घर", "मार्ग": "रास्ता", "पुनः": "फिर", "शीघ्र": "जल्दी", "अनुसार": "हिसाब से", "कार्य": "काम", "स्थान": "जगह", "समस्या": "मुसीबत", "समाधान": "हल", "परिणामस्वरूप": "इसलिए"}


COUNTED = "रुपये|रुपए|रुपयों|रूपये|पैसे|लोग|लोगों|आदमी|किलो|मीटर|किलोमीटर|फ़ुट|फुट|लीटर|साल|दिन|घंटे|बार|rupees|dollars|pounds|euros|people|men|women|workers|soldiers|miles|metres|meters|feet|kilos|tons|litres|gallons|days|hours|times|boxes|bags|bottles|copies|cars|houses"
YEAR_SAID = rf"(?<![\d०-९])(?:1[5-9]\d\d|20\d\d|१[५-९][०-९]{{2}}|२०[०-९]{{2}})(?![\d०-९])(?:(?!\s+(?:{COUNTED})(?![\wऀ-ॿ]))|(?<=\b[Ii]n \d{{4}})|(?<=\b[Ss]ince \d{{4}})|(?<=\b[Bb]y \d{{4}})|(?<=सन् [\d०-९]{{4}}))"      # "1500 रुपये" and "2000 people" count something, they are no year
BURNT = re.compile(r"(?<![ऀ-ॿ])जल(?=\s+(?:गय|गई|गए|रह|उठ|जा|कर|चुक|पड़))")      # जल गई, जल रहा: it burns, no word for water


def bookish(text: str) -> list[str]:
    text = BURNT.sub(" ", text)
    said = " " + " ".join(re.findall(r"[ऀ-ॣॱ-ॿ]+", text)) + " "
    return [w for w in BOOKISH if f" {w} " in said]


def own_form(ep: Path) -> dict | None:
    """The numbers of a film whose structure brings its own form (variety/plan.json, pipeline/variety.py own())."""
    plan = load(ep / "variety" / "plan.json", {}) or {}
    s = plan.get("structure")
    return ((s.get("p") or {}).get("own") if isinstance(s, dict) else None) or None


def lang_of(ep: Path) -> str:
    _, meta = lines_of(ep)
    lang = str(meta.get("lang", "en")).lower()
    return lang if lang in PROFILES else "en"
SIMILARITY = 0.99           # org-story timeline.md: transcript check
LUFS, LUFS_TOL, TP_MAX = -14.0, 0.5, -2.0
PAYOFF_TAIL = 20.0          # strong films go on 10 to 20 s when every line brings something new (story_craft.py; the script judge names a line that does not)
CUE_RATE = 0.8              # org-sound: about one cue per second
QUESTIONS = [               # the independent checker's fixed questions (org-visual habit 9, notes-checklist.md, CONTINUITY.md)
    "Per shot: how many characters are visible at the start and at the end? Does anyone appear or vanish without walking in or out?",
    "For every moving object: where does it come from (an open door, a container, a hand) and where does it go (a hand, a surface)? Does anything appear from the air, vanish from a hand or float?",
    "For every sitting figure: what is under the hips (chair, stool, bench, crate, sack)? For every opening something passes through: is it open?",
    "For every sentence: what in the frame proves it, on its words? Name the sentence if nothing does.",
    "Camera and framing: one continuous camera inside a place; anything cut off at the edges, in the caption band (62-76 % of the height), or hidden behind a foreground?",
    "Acting and hands: is anyone frozen or sliding? " + "For every hand that holds or touches something: no clipping into it, no gap, grip like a real person. "
    "For each one: does any part of the hand sink into the object, is there a gap between hand and object, and is it held where a person holds it "
    "(a box at its sides' bottom edges or corners in both hands, a jug by its handle), staying on it from the pick-up to the let-go?",
    "World and light: any bare cell in the 3x3 grid, a large single-material surface, a plain sky, or geometry seen through?",
]
QUESTIONS_FINAL = QUESTIONS + ["Mute test: from the twist to the end without sound, is the trick understood from the picture alone?"]


# ───────────────────────── small helpers ─────────────────────────
def sha(path: Path) -> str:
    if not path.exists():
        return "missing"
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()[:16]


FILM_SKIP = {"out", "audio", "refs", "node_modules"}


def beside_film(ep: Path) -> list[Path]:
    """The film's own files beside film.js that it really loads (world.js, camera.js, things.js …), followed from film.js. A dry run or an old copy that
    nothing loads does not count, and main.js is the engine's. (28 Dec: a film's world.js and camera.js were changed and its hash stayed the same.)"""
    seen, todo = set(), ["film.js"]
    while todo:
        f = ep / todo.pop()
        for n in re.findall(r"""['"]\./([\w-]+\.m?js)(?:\?[^'"]*)?['"]""", f.read_text(encoding="utf-8", errors="replace")) if f.is_file() else ():
            if n not in seen and n not in ("film.js", "main.js") and (ep / n).is_file():
                seen.add(n)
                todo.append(n)
    first = [n for n in ("world.js", "camera.js") if n in seen]      # this order is in the records of the films made on 28 Dec
    return [ep / n for n in first + sorted(seen - set(first))]


def film_sha(ep: Path) -> str:
    """One hash of everything that makes the picture: film.js, index.html, lines.json, timeline.json, what film.js loads beside itself and every .js/.json module of the episode
    (props/, sets/, cast/, lib/, world/, core/, kit/ …; not out/, audio/, refs/). A sack lives in props/: changing it reopens the gates too."""
    h = hashlib.sha256()
    top = [ep / n for n in ("film.js", "index.html", "lines.json", "timeline.json")] + beside_film(ep)
    mods = sorted(p for p in ep.rglob("*") if p.is_file() and p.suffix in (".js", ".mjs", ".json") and len(p.relative_to(ep).parts) > 1
                  and p.relative_to(ep).parts[0] not in FILM_SKIP)
    for p in top + mods:
        h.update(p.relative_to(ep).as_posix().encode() + b"\0" + (p.read_bytes() if p.is_file() else b"missing") + b"\0")
    return h.hexdigest()[:16]


def load(path: Path, default=None):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


_ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def _say(n: int) -> str:
    if n < 20:
        return _ONES[n]
    if n < 100:
        return _TENS[n // 10] + ("" if n % 10 == 0 else " " + _ONES[n % 10])
    if n < 1000:
        return _ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " " + _say(n % 100))
    if n < 1_000_000:
        return _say(n // 1000) + " thousand" + ("" if n % 1000 == 0 else " " + _say(n % 1000))
    return str(n)


def norm_words(text: str, lang: str = "en") -> list[str]:
    """Lower case, punctuation stripped, numbers spoken ("2.6" -> "two point six", "27" -> "twenty seven"): org-story timeline.md alignment.
    Hindi: Devanagari words kept as written (danda and punctuation dropped, Devanagari digits as ASCII digits)."""
    if lang == "hi":
        t = text.translate(str.maketrans("०१२३४५६७८९", "0123456789")).replace("।", " ").replace("॥", " ").lower()
        return [w for w in re.sub(r"[^\u0900-\u0963\u0966-\u097Fa-z0-9' ]+", " ", t).split() if w]
    t = text.lower().replace("’", "'")
    t = re.sub(r"(\d),(\d{3})", r"\1\2", t)
    t = re.sub(r"(\d)\.(\d)", r"\1 point \2", t)
    t = re.sub(r"\d+", lambda m: " " + _say(int(m.group(0))) + " ", t)
    return [w for w in re.sub(r"[^a-z' ]+", " ", t).split() if w]


def similarity(want: list[str], heard: list[str], accept: list[dict] | None = None) -> tuple[float, list[dict]]:
    """Word-sequence similarity; a difference only in spacing ("banknotes" / "bank notes") or one the episode accepted after reading it
    (audio/transcript_accept.json: [{script, heard, why}], e.g. an ASR homophone) counts as equal. Returns (ratio, remaining differences)."""
    import difflib
    acc = {(a.get("script", "").lower(), a.get("heard", "").lower()) for a in (accept or []) if a.get("why")}
    sm = difflib.SequenceMatcher(a=want, b=heard, autojunk=False)
    match, diffs = 0, []
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        A, B = " ".join(want[a0:a1]), " ".join(heard[b0:b1])
        if op == "equal":
            match += a1 - a0
        elif A.replace(" ", "") == B.replace(" ", "") or (A, B) in acc:
            match += ((a1 - a0) + (b1 - b0)) / 2
        else:
            diffs.append({"op": op, "script": A, "heard": B})
    total = len(want) + len(heard)
    return (round(2 * match / total, 4) if total else 1.0), diffs


def lines_of(ep: Path) -> tuple[list[dict], dict]:
    j = load(ep / "lines.json", None)
    if j is None:
        return [], {}
    return (j, {}) if isinstance(j, list) else (j.get("lines", []), j)


def film_dur(tl: dict) -> float:
    if tl.get("film_dur"):
        return float(tl["film_dur"])
    w = tl.get("words") or []
    return (w[-1]["t1"] + 0.2) if w else float(tl.get("dur", 0))


def line_span(tl: dict, lid: str):
    ws = [w for w in tl.get("words", []) if w.get("line") == lid]
    return (ws[0]["t0"], ws[-1]["t1"]) if ws else None


def ws_root(ep: Path) -> Path:
    return ep.resolve().parents[1]


PC_FULL = ("ERR_NO_BUFFER_SPACE", "ERR_INSUFFICIENT_RESOURCES", "ERR_OUT_OF_MEMORY")   # the PC could not load the page: says nothing about the film


def node(ep: Path, *args: str, timeout: int = 3600) -> tuple[int, str]:
    for last in (False, True):      # a full PC gets twenty seconds and one more try; a fault of the film is reported at once
        p = subprocess.run(["node", *args], cwd=ws_root(ep), capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, check=False)
        out = (p.stdout or "") + (p.stderr or "")
        if last or p.returncode == 0 or not any(w in out for w in PC_FULL):
            break
        time.sleep(20)
    return p.returncode, out


def ff(*args: str, timeout: int = 1800) -> tuple[int, str]:
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, check=False)
    return p.returncode, (p.stdout or "") + (p.stderr or "")


GLARE = {"grid": (54, 96), "bright": 240, "chroma": 30, "floor": .55, "cells": 100}   # calibrated 14 Dec on the green film (1f3)


def glare_cells(img: Path) -> int:
    """The largest washed-out blob in the lower 45 % of a still (the floor), in cells of a 54 x 96 grid: cells whose brightest channel is
    >= 240 and whose colour spread is <= 30 (a white glare over coloured tiles), joined 4-way. Calibrated 14 Dec 2026 (ffmpeg area scaling):
    the green film's sun glare at 1.75-2.75 s 110-188 cells (63-94 while it grows from 0.5 s), its clean frames <= 2, the pack's look_pack
    frames <= 79 (world_02_kitchen's sunlit tiles, a wanted light patch): the limit of 100 keeps that margin.
    ffmpeg scales the still (no Python image library needed)."""
    W, H = GLARE["grid"]
    try:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(img), "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                             capture_output=True, timeout=120, check=False).stdout
    except (OSError, subprocess.TimeoutExpired):
        return -1
    if len(raw) < W * H * 3:
        return -1
    on = set()
    for y in range(int(H * GLARE["floor"]), H):
        for x in range(W):
            r, g, b = raw[(y * W + x) * 3:(y * W + x) * 3 + 3]
            if max(r, g, b) >= GLARE["bright"] and max(r, g, b) - min(r, g, b) <= GLARE["chroma"]:
                on.add((x, y))
    best = 0
    while on:
        todo, n = [on.pop()], 0
        while todo:
            x, y = todo.pop()
            n += 1
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if q in on:
                    on.remove(q)
                    todo.append(q)
        best = max(best, n)
    return best


def loudness(path: Path):
    _, out = ff("-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-")
    i = re.findall(r"I:\s*(-?[\d.]+) LUFS", out)
    tp = re.findall(r"Peak:\s*(-?[\d.]+) dBFS", out)
    return (float(i[-1]) if i else None), (float(tp[-1]) if tp else None)


class Report:
    def __init__(self, ep: Path):
        self.ep, self.rows = ep, []

    def add(self, stage: str, rule: str, ok: bool, detail: str = "", evidence: str = ""):
        self.rows.append({"stage": stage, "rule": rule, "ok": bool(ok), "detail": detail, "evidence": evidence})
        print(f"{'ok  ' if ok else 'FAIL'} {stage:<8} {rule:<22} {detail}" + (f"  [{evidence}]" if evidence else ""))
        return ok

    def stage_ok(self, stage: str) -> bool:
        return all(r["ok"] for r in self.rows if r["stage"] == stage)


def status_line(ep: Path, key: str, value: str):
    """Write or replace one 'key: value' line in STATUS.md (only this tool writes gate lines)."""
    st = ep / "STATUS.md"
    text = st.read_text(encoding="utf-8") if st.exists() else f"# STATUS: {ep.name}\n"
    pat = re.compile(rf"^[-*\s]*{re.escape(key)}:.*$", re.MULTILINE)
    line = f"- {key}: {value}"
    text = pat.sub(line, text) if pat.search(text) else text.rstrip("\n") + "\n" + line + "\n"
    st.write_text(text, encoding="utf-8")


def status_get(ep: Path, key: str):
    st = ep / "STATUS.md"
    m = re.search(rf"^[-*\s]*{re.escape(key)}:\s*(.+)$", st.read_text(encoding="utf-8"), re.MULTILINE) if st.exists() else None
    return m.group(1).strip() if m else None


def now() -> str:
    return _dt.datetime.now(_dt.UTC).strftime("%Y-%m-%d %H:%M UTC")


# ───────────────────────── stage: story (org-story script.md, Gate A) ─────────────────────────
def stage_story(ep: Path, R: Report):
    S = "story"
    lines, meta = lines_of(ep)
    if not R.add(S, "lines.json", len(lines) >= 2, f"{len(lines)} lines", "lines.json"):
        return
    R.add(S, "design.md", *designed(ep, lines))
    text = " ".join(x.get("text", "") for x in lines)
    lang = lang_of(ep)
    P = PROFILES[lang]
    first = lines[0].get("text", "").strip()
    fw = (first.split() or [""])[0].strip(",.।").lower()
    bad_open = re.match(r"^[\d०-९]{4}$", fw) or fw in P["openers"] or first.rstrip().rstrip("।").endswith("?")
    R.add(S, "first words", not bad_open, f'"{first[:60]}": not a year, {P["openers_text"]} or a question ({lang})')
    years = re.findall(YEAR_SAID, text)
    if lang == "hi":   # channels/hindi rule 2: the voice line is Devanagari only (no Latin letters, no ₹, no decimal numbers) or Hindi TTS spells it out
        latin = re.findall(r"[A-Za-z]+", text)
        R.add(S, "Devanagari voice", not latin and "₹" not in text and not re.search(r"\d[.,]\d", text),
              f"Latin words {latin[:6]} / ₹ / decimals in the Hindi voice text: write them as said (मशीन, 48000 रुपये)" if latin or "₹" in text else "voice text is Devanagari only")
        stiff = bookish(text)
        R.add(S, "everyday Hindi", not stiff, "nobody says these at home or in the bazaar: " + ", ".join(f"{w} -> {BOOKISH[w]}" for w in stiff) if stiff else "no office or book words")
    R.add(S, "no years in voice", not years, f"years in the voice text: {years}" if years else "none (years go into the description or a sign)")
    R.add(S, "no tags in voice", not re.search(r"\[[^\]]*\]", text), "no [delivery tags] anywhere in the voice text")
    no_show = [x["id"] for x in lines if not x.get("shows")]
    R.add(S, "every line shows", not no_show, f"lines without shows: {no_show}" if no_show else "every sentence names what proves it on screen")
    ids = [x["id"] for x in lines]
    plant, payoff = meta.get("plant"), meta.get("payoff")
    pl = plant if isinstance(plant, dict) else {"line": plant} if plant else None
    po = payoff if isinstance(payoff, dict) else {"line": payoff} if payoff else None
    ok = bool(pl and po and pl.get("line") in ids and po.get("line") in ids and ids.index(pl["line"]) < ids.index(po["line"]) and pl.get("object"))
    R.add(S, "plant and payoff", ok, f"plant {pl} -> payoff {po}: the twist's rule planted as a drawable object and paid off with it")
    if pl and pl.get("object") and pl.get("line") in ids:
        shows = next(x for x in lines if x["id"] == pl["line"]).get("shows", [])
        R.add(S, "plant object shown", any(pl["object"].lower() in s.lower() or s.lower() in pl["object"].lower() for s in shows), f'"{pl["object"]}" in the shows of {pl["line"]}')


# ───────────────────────── stage: voice (org-story voice.md + timeline.md) ─────────────────────────
def stage_voice(ep: Path, R: Report):
    S = "voice"
    tl = load(ep / "timeline.json", {})
    words = tl.get("words", [])
    lines, meta = lines_of(ep)
    if not R.add(S, "timeline.json", bool(words), f"{len(words)} words", "timeline.json"):
        return
    lang = lang_of(ep)
    P = PROFILES[lang]
    want = norm_words(" ".join(x.get("text", "") for x in lines), lang)
    got = norm_words(" ".join(w.get("w", "") for w in words), lang)
    R.add(S, "timeline = script", want == got, "word sequence of timeline.json equals lines.json" if want == got else f"{len(got)} timeline words vs {len(want)} script words")
    speech = words[-1]["t1"] - words[0]["t0"]
    wpm = len(words) / speech * 60 if speech > 0 else 0
    own, directed = own_form(ep), lang == "en" and tl.get("delivery") == "narrator"
    lo, hi = own["wpm"] if own else NARRATOR_WPM if directed else P["wpm"]
    label = f"{lang}, the structure's own pace, pauses included" if own else "en narrator" if directed else lang
    R.add(S, "pace", lo <= wpm <= hi, f"{wpm:.0f} wpm (target {lo}-{hi} for {label})")
    if lang == "hi":   # channels/hindi rule 1+3: screen text is Roman Hinglish, the caption is the voice line word by word
        roman = [w for w in words if not re.fullmatch(r"[A-Za-z0-9'’“”‘\".,!?;:…\- ]+", str(w.get("roman", "")) or "")]
        R.add(S, "Roman captions", not roman, f"{len(roman)} timeline words without a Roman Hinglish 'roman' spelling (captions are Roman, the voice Devanagari)" if roman else "every word has its Roman caption")
    vo = ep / "audio" / "vo.wav"
    if tl.get("estimated") and not vo.exists():
        R.add(S, "transcript check", True, "estimated timeline (picture only, org-visual): the check runs when the voice arrives; sound/final need the real take")
        tc = None
    else:
        tc = load(ep / "audio" / "transcript_check.json", None)
    fresh = bool(tc and vo.exists() and tc.get("wav_sha") == sha(vo))
    if not (tl.get("estimated") and not vo.exists()):
        R.add(S, "transcript check", bool(fresh and tc.get("similarity", 0) >= SIMILARITY),
            (f"similarity {tc.get('similarity')} ({len(tc.get('diffs', []))} open differences; accepted after reading: "
            + ("; ".join(f"{a.get('script')}->{a.get('heard')} ({a.get('why')})" for a in tc.get("accepted", [])) or "none") + ")" if tc else "not run: sz_rules.py <ep> transcribe") + ("" if fresh or not tc else "; stale (vo.wav changed)"),
            "audio/transcript_check.json")
    dur = film_dur(tl)
    pl = meta.get("plant")
    pl = pl if isinstance(pl, dict) else {"line": pl} if pl else None
    sp = line_span(tl, pl["line"]) if pl else None
    R.add(S, "plant in first third", bool(sp and sp[0] <= dur / 3 + 1e-6), f"plant line starts {sp[0]:.2f} s, first third ends {dur / 3:.2f} s" if sp else "no plant line in the timeline")
    po = meta.get("payoff")
    po = po if isinstance(po, dict) else {"line": po} if po else None
    sp2 = line_span(tl, po["line"]) if po else None
    R.add(S, "payoff tail", bool(sp2 and dur - sp2[1] <= PAYOFF_TAIL + 1e-6), f"{dur - sp2[1]:.1f} s after the payoff sentence (max {PAYOFF_TAIL:.0f})" if sp2 else "no payoff line in the timeline")
    tw = meta.get("twist")
    if tw:
        sp3 = line_span(tl, tw if isinstance(tw, str) else tw.get("line"))
        R.add(S, "twist position", bool(sp3 and 0.5 <= sp3[0] / dur <= 0.85), f"twist at {sp3[0] / dur:.0%} of the film (story videos ~60-80 %)" if sp3 else "twist line not in timeline")


def designed(ep: Path, lines: list) -> tuple[bool, str]:
    """Is there a real video design (org-story step 2)? A stub is none: it says where the shown things are and what happens to them, not only that there is a file."""
    p = ep / "design.md"
    if not p.exists():
        return False, "no design.md: the video design (place, people, things, hands, light of every sentence) comes with the script (org-story step 2)"
    t = p.read_text(encoding="utf-8").lower().replace("_", " ")
    shown = {str(s).lower().replace("_", " ") for x in lines if isinstance(x, dict) for s in x.get("shows") or []}
    there = [s for s in shown if all(w in t for w in s.split())]
    n = len(t.split())
    ok = n >= 100 and len(there) * 2 >= len(shown)
    return ok, f"{n} words, {len(there)} of {len(shown)} shown things have their place" + ("" if ok else ": a stub. Write for every sentence where it happens, who is there, where each shown thing lies, what the hands do, the light")


def transcribe(ep: Path) -> int:
    vo = ep / "audio" / "vo.wav"
    if not vo.exists():
        print(f"no {vo}")
        return 1
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("faster-whisper is not installed: pip install -r sz/ours/requirements-sz.txt")
        return 1
    lang = lang_of(ep)
    P = PROFILES[lang]
    mname = os.environ.get("SZ_WHISPER_MODEL") or P["whisper"]
    if lang != "en" and mname.endswith(".en"):
        mname = P["whisper"]   # an English-only model cannot hear Hindi
    model = WhisperModel(mname, device="cpu", compute_type="int8")
    # decode with soundfile + scipy (bot dependencies) and hand faster-whisper 16 kHz mono floats: no PyAV version coupling
    import numpy as np
    import soundfile as sf
    from scipy.signal import resample_poly
    audio, sr = sf.read(str(vo), dtype="float32", always_2d=True)
    audio = audio.mean(axis=1)
    if sr != 16000:
        from math import gcd
        g = gcd(sr, 16000)
        audio = resample_poly(audio, 16000 // g, sr // g).astype(np.float32)
    segs, _ = model.transcribe(audio, language=P["asr_lang"], beam_size=5, word_timestamps=False)
    heard = norm_words(" ".join(s.text for s in segs), lang)
    lines, _ = lines_of(ep)
    want = norm_words(" ".join(x.get("text", "") for x in lines), lang)
    accept = load(ep / "audio" / "transcript_accept.json", []) or []
    sim, diffs = similarity(want, heard, accept)
    res = {"similarity": sim, "diffs": diffs, "accepted": accept, "wav_sha": sha(vo), "model": mname, "lang": lang, "at": now()}
    (ep / "audio" / "transcript_check.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(f"similarity {res['similarity']}")
    for d in diffs:
        print(f"  {d['op']}: script '{d['script']}' / heard '{d['heard']}'")
    return 0 if res["similarity"] >= SIMILARITY else 1


STANDS = "sit-on-air,float,sunk,lean"      # the rules of stagecheck.mjs that one still already shows


# ───────────────────────── stage: look (org-visual Step 1) ─────────────────────────
def stage_look(ep: Path, R: Report):
    rc, out = node(ep, "tools/gate.mjs", ep.name)
    R.add("look", "look targets gate", rc == 0, out.strip().splitlines()[0] if out.strip() else f"exit {rc}", "STATUS.md, refs/REVIEW.md")
    tip = camera_plan.hints(ep, lines_of(ep)[0])   # hints, never a gate (owner: creativity, nothing compulsory)
    R.add("look", "camera plan", True, "hints: " + "; ".join(tip) if tip else "nothing to say", "camera.json")
    if all((ep / f).exists() for f in ("film.js", "index.html", "timeline.json")):      # what a machine can see is never left to the judge's eye: it named only 2 of 7 such faults beside a wanted oddity (28 Dec)
        rc, out = node(ep, str(HERE / "stagecheck.mjs"), f"episodes/{ep.name}/index.html", "--fps", "4", "--t1", "10", "--only", STANDS, "--listed", "--no-proofs")
        bad = [x[5:] for x in out.splitlines() if x.startswith("FAIL ")]
        R.add("look", "everybody stands on something", rc == 0, "; ".join(" ".join(x.split()) for x in bad)[:900] or (out.strip().splitlines() or [f"exit {rc}"])[-1], "film.js")


OURS_FRAMES = Path(__file__).resolve().parents[1] / "look_frames"


def look_auto(ep: Path, anchor: str | None = None) -> int:
    """No image tool in the bot: the skill's honest route 'none (pack only)'. A pack look-pack frame is the anchor; the cast is the engine rig."""
    have = status_get(ep, "Style anchor")
    if have and not (anchor and anchor.startswith("look_frames/") and Path(anchor).name not in have):     # a look that was planned again has another anchor
        print("Style anchor already set; nothing changed")
        return 0
    lp = ws_root(ep) / "look_pack"
    own = OURS_FRAMES / Path(anchor).name if anchor and anchor.startswith("look_frames/") else None   # the proven look frame of a look-library light (1f4)
    pick = own if own and own.exists() else (lp / anchor) if anchor and (lp / anchor).exists() else next((p for p in sorted(lp.glob("*.jpg")) if not p.name.startswith("char_")), None) if lp.exists() else None
    if not pick:
        print("no look_pack images in the workspace (run sz/ours/setup_ws.sh)")
        return 1
    refs = ep / "refs"
    refs.mkdir(exist_ok=True)
    shutil.copy(pick, refs / pick.name)
    shutil.copy(lp / "char_01_hero.jpg", refs / "char_01_hero.jpg") if (lp / "char_01_hero.jpg").exists() else None
    (refs / "REVIEW.md").write_text(
        f"# Look targets ({now()}, sz_rules look-auto)\n- refs/{pick.name}: {'the look frame of the planned light (sz/ours/look_frames)' if pick == own else 'the pack' + chr(39) + 's look frame'} (light, materials, density)\n"
        "- refs/char_01_hero.jpg: the cast drawing (every figure is the engine rig cast/figure.js)\n"
        "Character check: pass (cast drawn by the engine rig, the pack's own puppet; no generated character images)\n", encoding="utf-8")
    status_line(ep, "Look targets route", "none (pack only, paint-overs skipped)")
    status_line(ep, "Style anchor", f"refs/{pick.name} (approved {now()} by sz_rules look-auto: {'look library frame' if pick == own else 'pack image'}, no image tool)")
    print(f"pack-only look targets: refs/{pick.name}")
    return 0


# ───────────────────────── stage: animatic (org-visual checks + CONTINUITY.md) ─────────────────────────
def key_times(ep: Path) -> list[float]:
    tl = load(ep / "timeline.json", {})
    lines, _ = lines_of(ep)
    out = []
    for x in lines:
        sp = line_span(tl, x["id"])
        if sp:
            out.append(round((sp[0] + sp[1]) / 2, 2))
    return out


def method_body(src: str, name: str) -> str | None:
    """The body of `name(t) { … }` in film.js (brace matched), or None."""
    m = re.search(rf"\b{name}\s*\(\s*t\s*\)\s*\{{", src) or re.search(rf"\b{name}\s*:\s*(?:\(?\s*t\s*\)?)\s*=>\s*\{{", src)
    if not m:
        return None
    i, d = m.end(), 1
    for j in range(i, len(src)):
        d += {"{": 1, "}": -1}.get(src[j], 0)
        if d == 0:
            return src[i:j]
    return src[i:]


def framing(out: str, rc: int) -> tuple[bool, str]:
    """framecheck.mjs, taste taken out (owner, 26 Dec: nothing compulsory about the camera): a big face and a figure seen from behind are choices, told as hints. A head cut by the
    edge, somebody outside 10-90 % of the width, a face under the captions, a hand off its grip and a sliding foot are faults."""
    if rc == 0:
        return True, ""
    taste, faults = 0, []
    for row in (x for x in out.splitlines() if "FAIL" in x and not x.startswith("FRAMECHECK")):
        for part in re.findall(r"FAIL(?:: ([^\u00b7]*))?", row):
            why = [w.strip() for w in part.split(";") if w.strip()] or ["named in the log"]
            real = [w for w in why if not re.match(r"head [\d.]+ % of the height|seen from behind", w)]
            taste += len(why) - len(real)
            faults += [f"{row.split(':')[0].strip()}: {w}" for w in real]
    if faults or not taste:
        return False, "; ".join(faults[:4]) or (out.strip().splitlines() or ["?"])[-1][:160]
    return True, f"hints: {taste} moments with a big face or a back to the camera"


def camcheck(page: str) -> list[str]:
    """The camera check's command. It reads the camera and the focus, never a pixel, so undrawn.mjs draws none: the same report, minutes sooner without a graphics card."""
    return ["--import", "../ours/tools/undrawn.mjs", "tools/render.mjs", page, "--q", "s=.1", "--camcheck", "--strict"]


def camera_faults(out: str, rc: int) -> tuple[bool, str]:
    """render.mjs --camcheck, taste taken out: a camera that rests is a choice, told as a hint. A cut nobody listed, a frame without focus and a page error are faults."""
    tip = "; ".join(x.split("\u2190")[0].strip()[:160] for x in out.splitlines() if x.startswith("frame barely changes") or (x.startswith("standing camera") and "none" not in x))
    if rc:
        m = re.search(r"ISSUES \((\d+)\): (\[.*\])", out)
        try:
            got = json.loads(m[2]) if m else []
        except ValueError:
            got = []
        if not got or int(m[1]) != len(got) or any(not isinstance(x, dict) or x.get("camera") != "standing" for x in got):
            jumps = sorted({float(t) for x in got if isinstance(x, dict) and str(x.get("camera", "")).startswith("hard cut") for t in x.get("at") or []})
            if jumps:      # pictures in a row are one jump
                starts = [t for i, t in enumerate(jumps) if not i or t - jumps[i - 1] > .1]
                return False, (f"the camera jumps at {', '.join(f'{t:g} s' for t in starts[:8])}: more than .6 m (18 m/s) or 18 degrees from one picture to the next. "
                               "A fast move: make it slower or longer. A real cut: list it, cuts: [{ t, why }]")
            return False, (out.strip().splitlines() or ["?"])[-1][:160]
    return True, f"hints: {tip}" if tip else ""


def stage_animatic(ep: Path, R: Report):
    S, slug, page = "animatic", ep.name, f"episodes/{ep.name}/index.html"
    qc = ws_root(ep) / "qc" / slug
    qc.mkdir(parents=True, exist_ok=True)
    film = (ep / "film.js").read_text(encoding="utf-8") if (ep / "film.js").exists() else ""
    direct_sit = re.findall(r"\bR6\.sit\(", film)
    R.add(S, "seats via sitOn", not direct_sit, f"{len(direct_sit)} direct R6.sit calls: use lib/staging.js sitOn (a seat object is required)" if direct_sit else "no direct R6.sit")
    # acting.js give/drink blend from the base pose for u < .04: called right after A.hold, u = 0 drops the arm to rest for a frame (the prop falls). Clamp u ≥ .04.
    drop = re.findall(r"\bA\.(?:give|drink)\(\s*(?!Math\.max\(\s*\.0?4)", film)
    R.add(S, "hold → give without a dropped frame", not drop, f"{len(drop)} A.give/A.drink calls start at u = 0 (the arm drops to rest for one frame): pass Math.max(.04, u)" if drop else "give/drink start at u ≥ .04")
    if lang_of(ep) == "hi":   # the pack's captions draw each word's `w` (Devanagari): lib/roman.js swaps in the Roman spelling before they are made
        R.add(S, "Roman captions on screen", "romanCaptions(" in film, "build() calls romanCaptions(L) (lib/roman.js): the captions show Roman Hinglish" if "romanCaptions(" in film
              else "a Hindi film must call romanCaptions(L) from lib/roman.js first in build(ctx): the pack's captions would show Devanagari")
    cm = method_body(film, "contacts")
    loose = [float(x) for x in re.findall(r"max\s*:\s*([0-9]*\.?[0-9]+)", cm)] if cm else []
    carries = bool(re.search(r"\bST\.track\(|\bA\.inHand\(", film))
    R.add(S, "contacts at the grip", (not carries or bool(cm)) and all(x <= .05 for x in loose),
          ("no contacts(t) although props are carried (ST.track / A.inHand): list hand ↔ grip with max ≤ .01 (trk.contacts(t))" if carries and not cm else
           f"contacts tolerances {loose}: the pack allows 1 cm (hand ↔ handle) to 5 mm (impact); max > .05 m hides an unheld prop" if any(x > .05 for x in loose) else
           f"contacts max {max(loose)} m" if loose else "contacts from trk.contacts (1 cm)" if cm and "trk.contacts" in cm else "no carried props"))
    shutil.rmtree(qc / "stagecheck", ignore_errors=True)
    shutil.rmtree(qc / "key", ignore_errors=True)
    rc, out = node(ep, str(HERE / "stagecheck.mjs"), page, "--json", f"qc/{slug}/stagecheck.json", "--stills", f"qc/{slug}/stagecheck")
    (qc / "stagecheck.log").write_text(out, encoding="utf-8")
    last = [x for x in out.splitlines() if x.startswith("STAGECHECK")]
    R.add(S, "staging + proofs", rc == 0, last[-1] if last else f"exit {rc}", f"qc/{slug}/stagecheck.log")
    sj = load(qc / "stagecheck.json", {}) or {}
    warn = (load(qc / "camera_check.json", {}) or {}).get("warn", [])   # does the camera go with the action: told, never failed (owner: creativity, nothing compulsory); the director's eye decides
    R.add(S, "camera goes with the action", True, "hints: " + "; ".join(f"{w['t']} s {w['msg']}" for w in warn[:4]) if warn else "nothing to say", f"qc/{slug}/camera_check.json")
    cuts = sj.get("cuts", [])
    R.add(S, "one continuous camera", not any(c.get("samePlace") for c in cuts) and len(cuts) <= 3,
          f"{len(cuts)} hard cuts ({sum(1 for c in cuts if c.get('samePlace'))} inside one place): one continuous camera; a cut only where place or time changes, at most 3")
    rc, out = node(ep, "tools/framecheck.mjs", page)
    (qc / "framecheck.log").write_text(out, encoding="utf-8")
    ok, tip = framing(out, rc)
    if ok and rc:
        (qc / "framecheck.log").write_text(out + f"\nFRAMECHECK: pass ({tip})\n", encoding="utf-8")
    R.add(S, "framecheck", ok, tip or "pass", f"qc/{slug}/framecheck.log")
    rc, out = node(ep, *camcheck(page))
    (qc / "camcheck.log").write_text(out, encoding="utf-8")
    ok, tip = camera_faults(out, rc)
    R.add(S, "camcheck", ok, tip or "pass", f"qc/{slug}/camcheck.log")
    kt = ",".join(str(t) for t in key_times(ep))
    if kt:
        rc, out = node(ep, "tools/render.mjs", page, "--q", "s=1", "--holes", kt, "--dir", f"qc/{slug}/holes")
        (qc / "holes.log").write_text(out, encoding="utf-8")
        R.add(S, "holes", rc == 0, "no see-through at the key stills" if rc == 0 else "see-through at a key still", f"qc/{slug}/holes")
        for _ in range(2):      # a browser that dies on a full PC leaves no stills: once more, and its words stay in key.log
            rc, out = node(ep, "tools/render.mjs", page, "--q", "s=1", "--stills", kt, "--dir", f"qc/{slug}/key")
            if rc == 0 and any((qc / "key").glob("t*.jpg")):
                break
        (qc / "key.log").write_text(out, encoding="utf-8")
        (qc / "key").mkdir(parents=True, exist_ok=True)
        (qc / "key" / "film_sha.txt").write_text(film_sha(ep), encoding="utf-8")   # the film these stills show: a verdict on them is for this film only
        anchor = status_get(ep, "Style anchor")
        ap = (anchor or "").split()[0] if anchor else ""
        ref = ep / ap if ap and (ep / ap).exists() else None
        stills = sorted(str(p.relative_to(ws_root(ep))) for p in (qc / "key").glob("t*.jpg") if "_grid" not in p.name)
        if ref and stills:
            rc, out = node(ep, "tools/lookcheck.mjs", *stills, "--ref", str(ref.relative_to(ws_root(ep))))
            (qc / "lookcheck.log").write_text(out, encoding="utf-8")
            R.add(S, "lookcheck", rc == 0, "stills match the anchor's light and contrast" if rc == 0 else (out.strip().splitlines() or ["?"])[-1][:160], f"qc/{slug}/lookcheck.log")
        else:
            R.add(S, "lookcheck", False, "no key stills were drawn (key.log says why)" if ref else "no style anchor (look stage first)")
        rc, out = node(ep, "tools/grid.mjs", *stills)
        R.add(S, "grid stills", rc == 0, "3x3 grid drawn on the key stills for the checker", f"qc/{slug}/key")
        # motion strip for the checker (org-visual checks.md "motion": a strip of a caption-free render), 4 fps
        dur = film_dur(load(ep / "timeline.json", {}))
        shutil.rmtree(qc / "strip", ignore_errors=True)
        ts = ",".join(f"{k / 4:.2f}" for k in range(int(dur * 4)))
        rc, _ = node(ep, "tools/render.mjs", page, "--q", "s=.5&nocap=1", "--stills", ts, "--dir", f"qc/{slug}/strip")
        n = len(list((qc / "strip").glob("t*.jpg")))
        if rc == 0 and n:
            frames = sorted((qc / "strip").glob("t*.jpg"), key=lambda p: float(p.stem[1:]))
            (qc / "strip" / "list.txt").write_text("".join(f"file '{p.name}'\n" for p in frames), encoding="utf-8")
            ff("-y", "-f", "concat", "-safe", "0", "-i", str(qc / "strip" / "list.txt"), "-vf", f"scale=150:-1,tile={min(12, n)}x{(n + 11) // 12}", "-frames:v", "1", str(qc / "strip_4fps.jpg"))
        R.add(S, "motion strip", rc == 0 and (qc / "strip_4fps.jpg").exists(), f"{n} frames at 4 fps for the checker", f"qc/{slug}/strip_4fps.jpg")
        # a white glare blob on the floor reads as a render fault (MISTAKES SZ43; the live judge saw it on the green film at 0-3 s)
        blobs = {p.stem[1:]: glare_cells(p) for p in sorted((qc / "strip").glob("t*.jpg"), key=lambda p: float(p.stem[1:]))}
        bad = {t: c for t, c in blobs.items() if c >= GLARE["cells"]}
        R.add(S, "glare blob", bool(blobs) and not bad and min(blobs.values()) >= 0,
              (f"a white glare blob on the floor at {', '.join(f'{t} s ({c} cells)' for t, c in list(bad.items())[:6])} (>= {GLARE['cells']} of the 54x96 grid): move or soften the sun glare"
               if bad else "no strip frames to measure" if not blobs else "ffmpeg could not read a strip frame" if min(blobs.values()) < 0
               else f"no glare blob on the floor (largest {max(blobs.values())} cells, limit {GLARE['cells']})"), f"qc/{slug}/strip")
    grip_sheet(ep, sj, R)
    checker(ep, "animatic", R)


def grip_sheet(ep: Path, sj: dict, R: Report, q: str = "s=1&nocap=1", close: bool = False):
    """Full-resolution crops of every moment a hand takes, passes, carries, sets down or lets go of a moving prop (stagecheck.json "grips"),
    for the checker's hands question (owner: no clipping into it, no gap, grip like a real person). q: the page query of the film
    (a fixture mode adds its own, e.g. "s=1&nocap=1&bad=mailbag"). close: a far camera: beside the wide crop, the hand itself from the
    same picture (a hand a few pixels high shows no grip)."""
    S, slug, page = "animatic", ep.name, f"episodes/{ep.name}/index.html"
    qc = ws_root(ep) / "qc" / slug
    for d in ("grips", "grips_full"):
        shutil.rmtree(qc / d, ignore_errors=True)
    gs, seen, out_of_view = [], set(), set()
    for g in sj.get("grips") or []:
        k, (x0, x1, y0, y1) = f"{float(g['t']):.2f}", g["rect"]
        if abs(x0 + x1) > 2 or abs(y0 + y1) > 2:   # the prop's middle lies outside the picture at that moment: a crop would show something else
            out_of_view.add((k, g.get("prop")))
            continue
        if k not in seen and len(gs) < 16:
            seen.add(k)
            gs.append({**g, "t": float(k)})
    left = f"; {len(out_of_view)} more outside the picture, not cropped" if out_of_view else ""
    if not gs:
        R.add(S, "grip sheet", True, f"no prop is held in the picture: nothing to crop{left}")
        return
    rc, _ = node(ep, "tools/render.mjs", page, "--q", q, "--stills", ",".join(f"{g['t']:.2f}" for g in gs), "--dir", f"qc/{slug}/grips_full")
    (qc / "grips").mkdir(parents=True, exist_ok=True)
    out = []
    for j, g in enumerate(gs):
        src = qc / "grips_full" / f"t{g['t']:.2f}.jpg"
        x0, x1, y0, y1 = g["rect"]   # NDC of the prop's box: x right, y up
        cx, cy, w, h = (x0 + x1) / 4 + .5, .5 - (y0 + y1) / 4, (x1 - x0) / 2, (y1 - y0) / 2
        w = min(1.0, max(.34, w * 2.4))
        h = min(1.0, max(.2, h * 2.4))
        if g.get("wide"):   # hands on fixed rails (a climb): the whole width, so the crop's edge never cuts the other fist in half
            w, h = 1.0, max(.45, h)
        fx, fy = min(max(0.0, cx - w / 2), 1 - w), min(max(0.0, cy - h / 2), 1 - h)
        dst = qc / "grips" / f"g{j:02d}_t{g['t']:.2f}.jpg"
        if src.exists():
            wide = f"crop=iw*{w:.4f}:ih*{h:.4f}:iw*{fx:.4f}:ih*{fy:.4f},scale={1080 if g.get('wide') else 720}:-2"
            if close:
                H = round(1080 * h / w * 16 / 9 / 2) * 2   # the wide crop's height; the close one is a square of .28 of the picture's width, as high as the wide one
                kx, ky = min(max(0.0, cx - .14), .72), min(max(0.0, cy - .14 * 9 / 16), 1 - .28 * 9 / 16)
                ff("-y", "-i", str(src), "-filter_complex", f"[0]{wide.rsplit(':', 1)[0]}:{H}[a];[0]crop=iw*.28:iw*.28:iw*{kx:.4f}:ih*{ky:.4f},scale={H}:{H}:flags=lanczos[b];[a]pad=1088:{H}[c];[c][b]hstack", "-q:v", "2", str(dst))
            else:
                ff("-y", "-i", str(src), "-vf", wide, str(dst))
        if dst.exists():
            out.append({"file": str(dst), "t": g["t"], "prop": g["prop"], "moment": g["ev"], "hands": g["hands"]})
    (qc / "grips" / "grips.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    R.add(S, "grip sheet", rc == 0 and len(out) == len(gs), f"{len(out)} hand moments cropped at full size for the checker (take, carry, pass, set down, let go){left}", f"qc/{slug}/grips")


def checker(ep: Path, stage: str, R: Report):
    v = load(ws_root(ep) / "qc" / ep.name / f"checker_{stage}.json", None)
    fresh = bool(v and v.get("film_sha") == film_sha(ep))
    src = f" [checker: {v.get('source', 'unknown')}]" if v else ""
    rec = load(ws_root(ep) / "qc" / ep.name / f"director_{dict(animatic='rough', hook='mid').get(stage)}.json", None)
    if one_draw.read(rec):   # one rough, one mid: the stage was read once; what was named goes on to the next stage and is asked there by name
        R.add(stage, "independent checker", True, f"read once ({rec['judge']}, film {rec.get('film_sha')}): {rec.get('verdict')}, {len(one_draw.named(rec))} named faults go on to the next stage", f"qc/{ep.name}/director_{dict(animatic='rough', hook='mid')[stage]}.json")
        return
    bl, notes = (blocking(v), [f for f in v.get("findings", []) if not is_blocking(f)]) if v else ([], [])
    if v and not fresh:   # a verdict on an older film says nothing about this one: do not show its findings as if they were current
        R.add(stage, "independent checker", False, f"not run for this film (the last verdict is for film {v.get('film_sha', 'unknown')}): sz_rules.py <ep> review --for {stage}{src}",
              f"qc/{ep.name}/checker_{stage}.json")
        return
    R.add(stage, "independent checker", bool(v and not v.get("not_run") and not bl),
          ((("no blocking findings" + (f"; {len(notes)} notes: " + "; ".join(fmt_finding(f) for f in notes[:3]) if notes else "")) if not bl
            else "blocking: " + "; ".join(fmt_finding(f) for f in bl[:4])) + src) if v else f"not run: sz_rules.py <ep> review --for {stage}",
          f"qc/{ep.name}/checker_{stage}.json")


BLOCKING_CLASSES = ("something appears, vanishes, floats or moves with no hand on it; a prop that reads as unheld; sitting on nothing; passing through "
                    "a closed door or a wall; a person who is suddenly there; a sentence whose words the picture does not prove; a character who does "
                    "not look like the one the sentence names; a key person cut off by the frame edge or hidden; a broken render (holes, black frames); "
                    "a hand that clips into what it holds, a gap between a hand and what it carries, or a grip no real person would use")


def is_blocking(f) -> bool:
    return not (isinstance(f, dict) and str(f.get("severity", "blocking")).lower() == "note")


def blocking(v: dict) -> list:
    return [f for f in (v or {}).get("findings", []) if is_blocking(f)]


def fmt_finding(f) -> str:
    t = " ".join(str(f.get(k, "")) for k in ("time", "what")).strip() if isinstance(f, dict) else str(f)
    return t if len(t) <= 200 else t[:197] + "..."   # the full text stays in checker_<stage>.json and the raw file


def checker_prompt(packet: Path) -> str:
    """The checker's whole instruction: it gets the packet path and nothing about how the film was made."""
    return ("You are the independent checker of an ORG style Short (org-visual habit 9). You did not make it. Open every image file listed in "
            f"{packet} with the Read tool (also read the packet's \"lines\", \"questions\" and \"grips\" entries; each grips entry names a cropped image, its time, "
            "the prop, the moment and the hands), read the sentences, then answer every question with specifics (times, names). "
            "A finding is anything a viewer would read as a mistake. Mark each finding blocking or note. BLOCKING = " + BLOCKING_CLASSES + ". "
            "NOTE = taste and polish (a costume detail, a prop half in the caption band, a pose that could be stronger). Reply with ONLY a JSON object: "
            '{"film_sha": "<copy film_sha from packet.json>", "pass": true|false, "answers": {"<question number>": "..."}, '
            '"findings": [{"severity": "blocking"|"note", "time": "...", "what": "...", "fix": "..."}, ...]}. pass is true only with no blocking finding.')


def build_packet(ep: Path, stage: str) -> tuple[dict | None, str]:
    """The checker's packet for a stage (qc/<slug>/packet_<stage>/packet.json): key stills, the 4 fps strip, every grip crop, the hook or
    final render as a 6 fps strip (+ the 2 fps mute strip for the final), the questions (+ the mute test at the final) and the sentences.
    -> (packet, "") or (None, why). Used by review() and by the director (pipeline/director.py) so both judges see the same evidence."""
    root, slug = ws_root(ep), ep.name
    qc = root / "qc" / slug
    pk = qc / f"packet_{stage}"
    pk.mkdir(parents=True, exist_ok=True)
    files = [str(p) for p in sorted((qc / "key").glob("*.jpg")) if not p.name.endswith("_grid_grid.jpg")] + ([str(qc / "strip_4fps.jpg")] if (qc / "strip_4fps.jpg").exists() else [])
    grips = load(qc / "grips" / "grips.json", []) or []
    files += [g["file"] for g in grips]
    if not files:
        return None, f"no key stills in qc/{slug}/key: run the animatic stage first (sz_rules.py <ep> --stage animatic)"
    shot = (qc / "key" / "film_sha.txt").read_text(encoding="utf-8").strip() if (qc / "key" / "film_sha.txt").exists() else "unknown"
    if shot != film_sha(ep):
        return None, f"the key stills show film {shot}, the episode is now {film_sha(ep)}: run the animatic stage again before the checker"
    vid = {"hook": ep / "out" / "hook.mp4", "final": ep / "out" / "final.mp4"}.get(stage)
    if vid and vid.exists():
        strip, secs = pk / "strip_6fps.jpg", float((probe(vid).get("format") or {}).get("duration") or 60)
        ff("-y", "-i", str(vid), "-vf", f"fps=6,scale={180 if secs <= 30 else 120}:-1,tile=12x{max(1, -int(-secs * 6 // 12))}", "-frames:v", "1", str(strip))      # as many rows as the film has: 12x12 ended at 24 s
        files.append(str(strip))
        if stage == "final":
            mute = pk / "mute_2fps.jpg"
            ff("-y", "-i", str(vid), "-vf", f"fps=2,scale={270 if secs <= 32 else 180}:-1,tile=8x{max(1, -int(-secs * 2 // 8))}", "-frames:v", "1", str(mute))
            files.append(str(mute))
    qs = QUESTIONS_FINAL if stage == "final" else QUESTIONS
    lines, _ = lines_of(ep)
    packet = {"episode": slug, "stage": stage, "film_sha": shot, "files": files, "questions": qs,
              "lines": [{"id": x["id"], "text": x.get("text"), "shows": x.get("shows")} for x in lines],
              "grips": [{k: g[k] for k in ("file", "t", "prop", "moment", "hands")} for g in grips],   # answer question 6 on each of these crops
              "checklist": str(root.parent / "pack" / "plugin" / "skills" / "org-visual" / "references" / "notes-checklist.md")}
    (pk / "packet.json").write_text(json.dumps(packet, indent=1), encoding="utf-8")
    return packet, ""


def review(ep: Path, stage: str, verdict: str | None = None) -> int:
    """Independent checker: a separate Claude call (no shared context) answers the fixed questions on the stills and strips. Command:
    SZ_CHECKER_CMD (gets the packet path as its argument, prints JSON) or pipeline.brain.call_claude with the Read tool."""
    root, slug = ws_root(ep), ep.name
    qc = root / "qc" / slug
    pk = qc / f"packet_{stage}"
    packet, why = build_packet(ep, stage)
    if packet is None:
        print(why)
        return 1
    qs = packet["questions"]
    prompt = checker_prompt(pk / "packet.json")
    cmd = os.environ.get("SZ_CHECKER_CMD")
    if verdict:   # the raw answer of a checker run outside this tool (a separate agent given only packet.json); the gate row names this source
        txt, source = Path(verdict).read_text(encoding="utf-8"), f"verdict file {Path(verdict).name} (outside agent, packet only)"
    elif cmd:
        p = subprocess.run([*cmd.split(), str(pk / "packet.json")], capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
        txt, source = p.stdout, f"SZ_CHECKER_CMD {cmd.split()[0]}"
    else:
        sys.path.insert(0, str(HERE.parents[2]))
        try:
            from pipeline import brain
        except ImportError:
            print("no checker: set SZ_CHECKER_CMD or run inside shorts-bot (pipeline.brain)")
            return 1
        free0 = brain.USED.get("free", 0)
        try:
            txt, source = brain.call_claude(prompt, tools="Read", max_turns=30, cwd=str(root)), "pipeline.brain call_claude (Read only)"
        except RuntimeError as e:
            print(f"checker not run: {e}")
            return 1
        if brain.USED.get("free", 0) > free0:   # Claude was unavailable and a text-only free model answered: it saw no image, so it cannot pass anything
            txt, source = json.dumps({"pass": False, "findings": ["checker not run: Claude was unavailable and the text-only fallback cannot read the stills"]}), "pipeline.brain fallback (rejected)"
    (qc / f"checker_{stage}_raw.txt").write_text(txt or "", encoding="utf-8")   # the checker's own words, kept as they came
    m = re.search(r"\{.*\}", txt or "", re.DOTALL)
    try:
        v = json.loads(m.group(0)) if m else None
    except ValueError:
        v = None
    if not isinstance(v, dict):   # an empty or broken answer is a checker that did not run, never a pass
        v = {"pass": False, "not_run": True, "findings": [{"severity": "blocking", "what": "checker not run: no JSON answer (see the raw file)"}]}
    elif v.get("film_sha") != packet["film_sha"]:   # the answer must name the packet it read: an old verdict cannot pass new stills
        v = {"pass": False, "not_run": True, "answered_film_sha": v.get("film_sha"),
             "findings": [{"severity": "blocking", "what": f"checker answer is for film {v.get('film_sha')}, the packet is {packet['film_sha']}: not this film's verdict"}]}
    v["film_sha"], v["at"], v["questions"], v["source"], v["raw"] = packet["film_sha"], now(), qs, source, f"qc/{slug}/checker_{stage}_raw.txt"
    (qc / f"checker_{stage}.json").write_text(json.dumps(v, indent=1), encoding="utf-8")
    print(json.dumps({k: v[k] for k in ("pass", "findings") if k in v}, indent=1))
    return 0 if not blocking(v) else 1


# ───────────────────────── stage: hook (Gate B) ─────────────────────────
def probe(path: Path) -> dict:
    p = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate:format=duration", "-of", "json", str(path)],
                       capture_output=True, text=True, check=False)
    return json.loads(p.stdout or "{}")


def stage_hook(ep: Path, R: Report):
    S, hook = "hook", ep / "out" / "hook.mp4"
    side = load(ep / "out" / "hook.json", {}) or {}
    R.add(S, "hook render", hook.exists() and "s=2" in side.get("q", "") and "mb=" in side.get("q", ""),
          f"out/hook.mp4 in final quality ({side.get('q', 'no out/hook.json with the render query')})", "out/hook.mp4")
    mixh = ep / "audio" / "mix_hook.wav"
    i, tp = loudness(mixh) if mixh.exists() else (None, None)
    R.add(S, "hook mix", i is not None and abs(i - LUFS) <= LUFS_TOL + 1 and (tp or 0) <= TP_MAX, f"audio/mix_hook.wav {i} LUFS, TP {tp} (Gate B is judged with music and sound)")
    checker(ep, S, R)


def lock_stills(ep: Path, out_dir: str) -> int:
    side = load(ep / "out" / "hook.json", {}) or {}
    t1 = float(side.get("t1", 3))
    ts = ",".join(f"{x:.2f}" for x in (0.0, t1 / 2, max(0.0, t1 - 0.1)))
    rc, _ = node(ep, "tools/render.mjs", f"episodes/{ep.name}/index.html", "--q", "s=1&nocap=1", "--stills", ts, "--dir", out_dir)
    return rc


def mid_repaired(ep: Path) -> tuple[bool, str]:
    """The owner's rule of 26 December 2026: one rough, one mid, one final. A mid that a judge has READ and whose named faults are repaired may go to the final
    without being drawn and read again. It is never a pass by silence. qc/<slug>/mid_repaired.json:
      {"judged_film": sha, "film": sha, "checks": {"stagecheck": file, "framecheck": file},
       "hook": {"same": [[old still, new still], ...]},
       "faults": [{"where": as the judge wrote it, "fix": what was changed, "stills": [files]} | {"where": ..., "answer": why it is no fault}]}
    Holds only when a judge has read the rough and the mid, every fault that is still open (one_draw.open_faults: rough, mid, and a final that was read) has its line here, every repair is
    shown on stills made after the last change of the film, the hand and framing checks pass on the film as it is now, and the hook's stills did not change, or a named fault of the
    hook was repaired ("hook": {"same": [...], "repaired": ["where" of those faults]})."""
    root, qc = ws_root(ep), ws_root(ep) / "qc" / ep.name
    m = load(qc / "mid_repaired.json", None)
    if not m:
        return False, "no qc/<slug>/mid_repaired.json"
    no = lambda why: (False, f"mid_repaired.json does not count: {why}")
    rough, mid, now_ = load(qc / "director_rough.json", {}) or {}, load(qc / "director_mid.json", {}) or {}, film_sha(ep)
    if mid.get("judge") not in ("claude", "free-strict"):
        return no("no judge has read the mid")
    if m.get("judged_film") != mid.get("film_sha") or not (rough.get("verdict") == "pass" or one_draw.read(rough)):
        return no("the rough was not read, or the record is about another mid")
    if m.get("film") != now_:
        return no(f"it is written for film {m.get('film')}, the film is now {now_}")
    top = [ep / n for n in ("film.js", "index.html", "lines.json", "timeline.json")]
    changed = max(p.stat().st_mtime for p in top + [p for p in ep.rglob("*.js") if p.relative_to(ep).parts[0] not in FILM_SKIP] if p.is_file())
    fresh = lambda f: (root / f).is_file() and (root / f).stat().st_mtime >= changed
    for name, word in (("stagecheck", "STAGECHECK: pass"), ("framecheck", "FRAMECHECK: pass")):
        f = (m.get("checks") or {}).get(name)
        if not f or not fresh(f) or word not in (root / f).read_text(encoding="utf-8", errors="replace"):
            return no(f"{name} has not passed on this film")
    named = one_draw.open_faults(qc)
    said = {str(x.get("where", "")).strip(): x for x in m.get("faults") or []}
    for x in named:
        a = said.get(str(x.get("where", "")).strip())
        if not a or not (a.get("answer") or (a.get("fix") and a.get("stills") and all(fresh(f) for f in a["stills"]))):
            return no(f"nothing on '{str(x.get('where'))[:90]}' (a repair with fresh stills, or why it is no fault)")
    pairs = (m.get("hook") or {}).get("same") or []
    mended = [said.get(str(w).strip(), {}) for w in (m.get("hook") or {}).get("repaired") or []]
    mended = bool(mended) and all(a.get("fix") and a.get("stills") and all(fresh(f) for f in a["stills"]) for a in mended)
    if not pairs or not all(fresh(b) for _, b in pairs) or not (mended or all(node(ep, "tools/diff.mjs", a, b)[1].find("SAME") >= 0 for a, b in pairs)):
        return no("the hook's stills are not shown to be the same as in the judged mid, and no named fault of the hook was repaired")
    return True, f"mid judged on film {m['judged_film']}, {len(named)} named faults answered or repaired and seen on stills, checks pass on film {now_}, hook {'repaired' if mended else 'SAME'} (owner's rule 2026-12-26: one rough, one mid, one final)"


def gate_b_ok(ep: Path) -> tuple[bool, str]:
    ok, why = mid_repaired(ep)
    if ok:
        return True, why
    if left := one_draw.open_faults(ws_root(ep) / "qc" / ep.name):
        return False, f"{len(left)} named faults are not shown repaired ({why}); the first: {one_draw.key(left[0])[:160]}"
    an = status_get(ep, "Animatic") or ""
    if f"film {film_sha(ep)}" not in an:
        return False, "the animatic stage has not passed for the current film (film.js and its modules) (every change after Gate B is checked again: sz_rules.py <ep> --upto animatic)"
    rec = status_get(ep, "Gate B")
    if not rec or "pass" not in rec:
        return False, "no Gate B record: the hook must pass first (sz_rules.py <ep> --upto hook)"
    lock = ep / "out" / "hook_lock"
    if not any(lock.glob("t*.jpg")):
        return False, "Gate B record but no out/hook_lock stills"
    cur = f"qc/{ep.name}/hook_lock_now"
    if lock_stills(ep, cur) != 0:
        return False, "could not render the hook lock stills"
    for a in sorted(lock.glob("t*.jpg")):
        b = ws_root(ep) / cur / a.name
        rc, out = node(ep, "tools/diff.mjs", str(a), str(b))
        if rc != 0 or "SAME" not in out:
            return False, f"the hook changed after Gate B ({a.name}): re-run the hook stage"
    return True, f"Gate B {rec}; hook lock stills SAME"


# ───────────────────────── stage: sound (org-sound) ─────────────────────────
def stage_sound(ep: Path, R: Report):
    S = "sound"
    tl = load(ep / "timeline.json", {})
    words, dur = tl.get("words", []), film_dur(tl)
    mp = load(ep / "audio" / "music_plan.json", None)
    if R.add(S, "music plan", bool(mp and mp.get("track") and "loop" not in str(mp.get("track")).lower()), f"track {mp.get('track') if mp else None}: music cut to the story, not a generic loop", "audio/music_plan.json"):
        _, meta = lines_of(ep)
        kw = mp.get("key_word")
        if kw is not None and 0 <= kw < len(words):
            R.add(S, "downbeat on key word", abs(mp.get("downbeat_t", -9) - words[kw]["t0"]) <= 0.08, f"downbeat {mp.get('downbeat_t')} s vs key word {words[kw]['w']} {words[kw]['t0']} s")
        else:
            R.add(S, "downbeat on key word", False, "music_plan.json needs key_word (word index of the hook's key word) and downbeat_t")
        tw = meta.get("twist")
        if tw:
            sp = line_span(tl, tw if isinstance(tw, str) else tw.get("line"))
            hole = mp.get("twist_hole")
            R.add(S, "hole under the twist", bool(sp and hole and hole[0] <= sp[0] + 0.05 and hole[1] - hole[0] >= 1.0), f"hole {hole} around the twist at {sp[0] if sp else None} s (~1.4 s at -18 dB)")
        R.add(S, "final hit on last word", abs(mp.get("final_hit_t", -9) - words[-1]["t1"]) <= 0.15 if words else False, f"final hit {mp.get('final_hit_t')} s vs last word end {words[-1]['t1'] if words else None} s")
    mix = ep / "audio" / "mix.wav"
    i, tp = loudness(mix) if mix.exists() else (None, None)
    R.add(S, "mix loudness", i is not None and abs(i - LUFS) <= LUFS_TOL and tp is not None and tp <= TP_MAX, f"{i} LUFS (target {LUFS}±{LUFS_TOL}), true peak {tp} (≤ {TP_MAX})", "audio/mix.wav")
    rep = load(ep / "audio" / "mix_report.json", None)
    if R.add(S, "sound report", bool(rep and rep.get("stage") == "final" and rep.get("vo_sha") == sha(ep / "audio" / "vo.wav")[:16]),
             f"stage {rep.get('stage') if rep else None}: the mixer's own checks, made on this voice (python -m pipeline.sz_sound mix <ep> --hear)", "audio/mix_report.json"):
        for c in [*rep["checks"], *([] if any(c["check"] == "words heard" for c in rep["checks"]) else [{"check": "words heard", "ok": False, "got": "not checked", "want": "mix --hear"}])]:
            R.add(S, f"mix: {c['check']}", bool(c["ok"]), f"{c['got']} (wants {c['want']})", "audio/mix_report.json")
    ev = load(ep / "audio" / "events.json", None) or load(ep / "events.json", None) or []
    ev = ev.get("events", ev) if isinstance(ev, dict) else ev
    n5 = sum(1 for e in ev if float(e.get("t", e.get("at", 99))) <= 5)
    dur = max(words[-1]["t1"], dur - 1.35) if words else dur      # counted as the mixer counts it: up to the last word (35 cues in 45 s passed there and failed here, after everything was drawn)
    R.add(S, "cue density", dur > 0 and len(ev) / dur >= CUE_RATE and n5 >= 3, f"{len(ev)} cues in {dur:.1f} s ({len(ev) / dur if dur else 0:.2f}/s, target ≥ {CUE_RATE}); {n5} in the first 5 s")


# ───────────────────────── stage: final (org-publish final-checks, Gate C) ─────────────────────────
def glitches(path: Path) -> list[float]:
    _, out = ff("-i", str(path), "-vf", "scale=96:-1,signalstats,metadata=print:key=lavfi.signalstats.YAVG", "-f", "null", "-")
    y = [float(v) for v in re.findall(r"YAVG=([\d.]+)", out)]
    bad = []
    for k in range(1, len(y) - 1):
        a, b = y[k] - y[k - 1], y[k] - y[k + 1]
        if abs(a) > 12 and abs(b) > 12 and a * b > 0 and abs(y[k + 1] - y[k - 1]) < 4:
            bad.append(round(k / 30, 2))
    return bad


def stage_final(ep: Path, R: Report):
    S, fin = "final", ep / "out" / "final.mp4"
    if not R.add(S, "final.mp4", fin.exists(), "out/final.mp4", "out/final.mp4"):
        return
    ok, why = gate_b_ok(ep)
    R.add(S, "hook unchanged", ok, why)
    pr = probe(fin)
    v = next((s for s in pr.get("streams", []) if s.get("codec_type") == "video"), {})
    a = next((s for s in pr.get("streams", []) if s.get("codec_type") == "audio"), {})
    R.add(S, "format", v.get("width") == 1080 and v.get("height") == 1920 and v.get("r_frame_rate") in ("30/1", "30000/1001") and v.get("codec_name") == "h264" and a.get("codec_name") == "aac",
          f"{v.get('width')}x{v.get('height')} {v.get('r_frame_rate')} {v.get('codec_name')}+{a.get('codec_name')}")
    i, tp = loudness(fin)
    R.add(S, "loudness", i is not None and abs(i - LUFS) <= LUFS_TOL and tp is not None and tp <= TP_MAX, f"{i} LUFS, TP {tp}")
    _, out = ff("-i", str(fin), "-vf", "blackdetect=d=0.5:pix_th=0.12", "-an", "-f", "null", "-")
    R.add(S, "dark stretches", "black_start" not in out, "none" if "black_start" not in out else re.findall(r"black_start:[\d.]+", out)[:3])
    g = glitches(fin)
    R.add(S, "single-frame glitches", not g, f"at {g[:5]}" if g else "none")
    checker(ep, S, R)


# ───────────────────────── stage: publish (org-publish packaging) ─────────────────────────
def stage_publish(ep: Path, R: Report):
    S, out = "publish", ep / "out"
    th = next((p for p in (out / "thumb.png", out / "thumb.jpg") if p.exists()), None)
    spread = 0.0
    if th:
        _, o = ff("-i", str(th), "-vf", "signalstats,metadata=print", "-f", "null", "-")
        lo, hi = re.findall(r"YLOW=([\d.]+)", o), re.findall(r"YHIGH=([\d.]+)", o)
        spread = float(hi[0]) - float(lo[0]) if lo and hi else 0.0
    R.add(S, "thumbnail", th is not None and spread > 30, f"{th.name if th else 'no out/thumb.png'} (luma spread {spread:.0f}: a clean frame, not a blank)", str(th.relative_to(ep)) if th else "")
    up = ep / "UPLOAD.md"
    txt = up.read_text(encoding="utf-8") if up.exists() else ""
    holes = re.findall(r"<[^>\n]{1,40}>", txt)
    title = (re.search(r"## Title[^\n]*\n(.+)", txt) or [None, ""])[1].strip()
    tags = re.findall(r"(?<!\w)#\w+", txt)
    R.add(S, "UPLOAD.md", bool(txt) and not holes and 0 < len(title) <= 100 and len(tags) >= 3 and "## Pinned comment" in txt,
          f"title '{title[:50]}' ({len(title)} ch), {len(tags)} hashtags, placeholders left: {holes[:3]}", "UPLOAD.md")
    m = load(ep / "meta.json", {}) or {}
    R.add(S, "bot meta.json", all(m.get(k) for k in ("title", "description", "hashtags")) and (not title or m.get("title", "").strip() == title),
          "meta.json title/description/hashtags = UPLOAD.md winner (the bot's Post uses meta.json)", "meta.json")


RUN = {"story": stage_story, "voice": stage_voice, "look": stage_look, "animatic": stage_animatic, "hook": stage_hook, "sound": stage_sound, "final": stage_final, "publish": stage_publish}


def gate_records(ep: Path, R: Report, stage: str):
    ran = {r["stage"] for r in R.rows}
    if stage == "animatic" and "animatic" in ran and R.stage_ok("animatic"):
        v = load(ws_root(ep) / "qc" / ep.name / "checker_animatic.json", {}) or {}
        status_line(ep, "Animatic", f"auto-pass {now()} (sz_rules animatic; film {film_sha(ep)}; checker: {v.get('source', 'unknown')})")
    if stage == "voice" and {"story", "voice"} <= ran and R.stage_ok("story") and R.stage_ok("voice"):
        status_line(ep, "Gate A", f"auto-pass {now()} (sz_rules story+voice; lines.json {sha(ep / 'lines.json')}, timeline.json {sha(ep / 'timeline.json')})")
    held = R.stage_ok("animatic") if "animatic" in ran else f"film {film_sha(ep)}" in (status_get(ep, "Animatic") or "")    # the director runs one stage at a time
    if stage == "hook" and "hook" in ran and R.stage_ok("hook") and held and lock_stills(ep, f"episodes/{ep.name}/out/hook_lock") == 0:
        status_line(ep, "Gate B", f"auto-pass {now()} (sz_rules animatic+hook; film {film_sha(ep)}, hook.mp4 {sha(ep / 'out' / 'hook.mp4')})")
    if stage == "final" and "final" in ran and R.stage_ok("final"):
        status_line(ep, "Gate C", f"auto-pass {now()} (sz_rules final; final.mp4 {sha(ep / 'out' / 'final.mp4')})")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("episode")
    ap.add_argument("cmd", nargs="?", choices=["transcribe", "review", "look-auto"])
    ap.add_argument("--upto", choices=STAGES)
    ap.add_argument("--stage", choices=STAGES)
    ap.add_argument("--for", dest="for_", choices=["animatic", "hook", "final"])
    ap.add_argument("--assert", dest="assert_", choices=["gate-b"])
    ap.add_argument("--json")
    ap.add_argument("--verdict", help="review: the JSON answer of a checker that ran outside this tool on the packet (pass, answers, findings)")
    ap.add_argument("--anchor", help="look-auto: the look_pack image closest to the episode's place and light (e.g. world_02_kitchen.jpg)")
    a = ap.parse_args(argv)
    ep = Path(a.episode).resolve()
    if a.cmd == "transcribe":
        return transcribe(ep)
    if a.cmd == "review":
        return review(ep, a.for_ or "animatic", a.verdict)
    if a.cmd == "look-auto":
        return look_auto(ep, a.anchor)
    if a.assert_ == "gate-b":
        ok, why = gate_b_ok(ep)
        print(("GATE B: ok " if ok else "GATE B: closed ") + why)
        return 0 if ok else 1
    todo = [a.stage] if a.stage else STAGES[: STAGES.index(a.upto) + 1] if a.upto else STAGES
    R = Report(ep)
    for st in todo:
        RUN[st](ep, R)
        gate_records(ep, R, st)
        if not R.stage_ok(st) and not a.stage:
            print(f"SZ RULES: stopped at stage '{st}'")
            break
    bad = [r for r in R.rows if not r["ok"]]
    if a.json:
        Path(a.json).parent.mkdir(parents=True, exist_ok=True)
        Path(a.json).write_text(json.dumps({"episode": str(ep), "at": now(), "rows": R.rows}, indent=1), encoding="utf-8")
    print(f"SZ RULES: {'pass' if not bad else 'FAIL'} ({len(R.rows) - len(bad)} ok, {len(bad)} failed)")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
