"""Sound of a Segment Zero film: the SOUND PLAN (which music, which places, which effects), the event list, the mix and its checks.

  python -m pipeline.sz_sound plan  <episode> [--work free] [--again]   audio/sound_plan.json, audio/music_plan.json and a draft audio/events.json
  python -m pipeline.sz_sound mix   <episode> [--stage rough|mid|final] [--hook] [--hear]   audio/mix.wav (mix_hook.wav), stems, audio/mix_report.json
  python -m pipeline.sz_sound check <episode> [--hook]                  prints the report again, exit 1 when a check failed
  python -m pipeline.sz_sound remember <episode>                        the film's sounds go into the history

The rules are the pack's (sz-sound: mix.md, music.md, sfx.md), the numbers are in LIMITS. Like pipeline/look.py, variety is code's work: the plan lists
three tracks that fit the script's mood and that none of the last ten films used; a model may choose one by its number. Effects are picked by tag,
the least recently used file first, never one file twice in a film. Every file, its measures and its licence: library/SOUND_INDEX.json in the kit.
Nobody here can listen: the checks measure, and the report says what was not measured.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import random
import re
from itertools import pairwise
from pathlib import Path

import numpy as np

from . import look, sound_approved, sz_key
from .common import ROOT, log
from .sz_loud import SR, blocks, db, duck, fade, limit, load, loudest, lufs, make_room, place, ride, soft_top, soften, texture, true_peak, voice_peak

LIB = ROOT / ".claude" / "skills" / "animated-shorts-kit" / "library"
INDEX = LIB / "SOUND_INDEX.json"
OURS = ROOT / "sz" / "ours" / "sound"
MIXKIT = OURS / "mixkit.json"
WINDOW = 10             # a track rests for this many films
KEEP = 30
TAIL = 1.35             # the picture goes on this long after the last word
STAGES = ("rough", "mid", "final")
KEY_LOCK = False        # ringing effects tuned to the music's key, music cut away from the narrator's pitch (sz_key.py)

EQUAL = .05             # two hits of a track whose measured power differs by no more are equally strong
LIMITS = {  # the pack's mix.md; loudness and peak as sz_rules has them
    "lufs": (-14.5, -13.5), "true_peak": -2.0, "music_under": (14.5, 18.0), "music_duck_db": 3.0, "hook_sfx_under": (3.0, 8.0),
    "cues_per_s": .8, "cues_first_5s": 3, "align_ms": 30, "hole_s": 1.0, "hole_db": -12.0, "words_heard": {"en": .95, "hi": .9}, "clear_voice": (.83, .6), "bed_gap_s": .6,
    "noise": {"hiss": -15.0, "hum": .65, "swell": 12.0, "notes": 1.5},       # a drone, hiss or pumping is noise under a narrator (measured: the film the owner called noisy had hum .89)
}


# ───────────────────────── library and history ─────────────────────────
def index(path: Path | None = None) -> dict:
    """The library; without a path also the Mixkit list (sz/ours/sound/mixkit.json): those files are not in git (their licence: use in films, no sharing of the raw file)."""
    d = json.loads(Path(path or INDEX).read_text(encoding="utf-8"))
    if path is None:
        # Measurements belong to the exact recording, even if a title is reused.
        scores = json.loads((OURS / "music_texture.json").read_text(encoding="utf-8"))
        for row in d["music"].values():
            if row.get("sha256") in scores:
                row["sound"] = scores[row["sha256"]]
    if path is None and MIXKIT.exists():
        m = json.loads(MIXKIT.read_text(encoding="utf-8"))
        d["music"], d["sfx"] = d["music"] | m["music"], d["sfx"] | m["sfx"]
    return d


def have(row: dict, base: Path = LIB) -> Path:
    """The sound's file; a Mixkit file is fetched the first time a film uses it and kept on this computer."""
    import urllib.request

    p = Path(base) / row["file"]
    if "url" not in row:
        return p
    if p.exists():
        if hashlib.sha256(p.read_bytes()).hexdigest() != row["sha256"]:
            raise OSError(f"{row['file']}: cached recording differs from its measurements")
        return p
    req = urllib.request.Request(row["url"], headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as f:
        data = f.read()
    if hashlib.sha256(data).hexdigest() != row["sha256"]:
        raise OSError(f"{row['file']}: the file at {row['url']} is another one now")
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data)
    return p


def usable(row: dict) -> bool:
    try:
        return have(row).exists()
    except OSError as e:
        log(f"sound: {row['file']} left out ({str(e)[:100]})", "WARN")
        return False


def read(p: Path):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def dump(p: Path, d) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")


def history_path() -> Path:
    """sz/ours/sound/history.json; SZ_SOUND_HISTORY names another file (tests and test films never write the channel's)."""
    return Path(os.environ.get("SZ_SOUND_HISTORY") or OURS / "history.json")


def history(path: Path | None = None) -> list[dict]:
    p = Path(path or history_path())
    return read(p)["films"] if p.exists() else []


def remember(slug: str, plan: dict, events: list[dict], path: Path | None = None) -> list[dict]:
    p = Path(path or history_path())
    films = [f for f in history(p) if f["slug"] != slug] + [{"slug": slug, "music": plan["music"]["id"], "tracks": plan.get("tracks", [plan["music"]["id"]]), "sfx": sorted({e["sfx"] for e in events if not e["event"].startswith("signature")})}]
    dump(p, {"about": "The sounds of the last Segment Zero films, newest last (pipeline/sz_sound.py): a track rests ten films, an effect goes to the back of its queue.", "films": films[-KEEP:]})
    return films[-KEEP:]


# ───────────────────────── reading the script ─────────────────────────
CUES = [  # word starts (English, Hindi) -> the tag of the sound a viewer expects, its kind, its level against the voice (dB)
    ("train locomotive railway ट्रेन रेल इंजन", "train", "bed", -15), ("car truck van motor गाड़ी कार ट्रक मोटर", "car", "bed", -15), ("cart wagon carriage ठेल बैलगाड़ी ताँग", "cart", "bed", -16),
    ("ship boat harbour harbor जहाज़ नाव बंदरगाह", "ship_horn", "bed", -16), ("door gate दरवाज़", "door", "hit", -9), ("lock key ताल चाबी", "lock", "hit", -10), ("chain ज़ंजीर", "chain", "hit", -12),
    ("money cash coin dollar pound rupee paid pay sold sell price पैस रुपय सिक्क नोट बेच दाम कीमत", "coins", "hit", -10), ("till shop दुकान", "till", "hit", -11),
    ("paper letter ticket map note page contract कागज़ चिट्ठी टिकट नक्श पर्च", "paper", "hit", -12), ("stamp seal मुहर", "stamp", "hit", -9), ("write wrote pen signed लिख कलम दस्तख़त", "writing", "hit", -13),
    ("police prison jail judge पुलिस जेल", "metal", "hit", -10), ("box crate parcel sack basket बक्स डिब्ब बोरे बोरी बोरि बोरो संदूक टोकर", "thump", "hit", -10), ("glass bottle काँच शीश बोतल", "glass", "hit", -12),
    ("walk step ran run fled climbed चल भाग दौड़ सीढ़ि", "steps", "bed", -15), ("crowd people everyone भीड़ लोग", "crowd", "bed", -19), ("laugh joke हँस मज़ाक", "laugh", "hit", -13),
    ("shock gasp empty gone vanished गायब खाली", "gasp", "hit", -13), ("clock hour morning घड़ी सुबह घंट", "clock", "hit", -14), ("bell घंटी", "bell", "hit", -12),
    ("hammer nail broke हथौड़ कील तोड़", "hammer", "hit", -10), ("stone brick wall पत्थर ईंट दीवार", "stone", "hit", -11), ("rope tied रस्स बाँध", "rope", "hit", -13), ("cloth coat glove shirt कपड़ कोट दस्तान", "cloth", "hit", -13),
    ("water rain sea पानी बारिश समुद्र", "water", "hit", -14), ("machine factory मशीन फ़ैक्टर फैक्ट्र", "machine", "bed", -17), ("cheer won win जीत", "cheer", "bed", -16),
]
PLACES = [  # words of a line -> the ambience under it; a line's own "place" in lines.json wins
    ("market bazaar बाज़ार मंडी", "amb_market"), ("street town city crowd police सड़क शहर", "amb_street"), ("ship sea harbour harbor port boat जहाज़ समुद्र बंदरगाह", "amb_harbour"), ("night रात", "amb_night"),
    ("rain storm बारिश तूफ़ान", "amb_rain"), ("farm field barn village forest खेत गाँव जंगल", "amb_birds"), ("factory machine works मशीन फ़ैक्टर फैक्ट्र", "amb_factory"), ("station train railway स्टेशन ट्रेन रेल", "amb_station"),
    ("kitchen bakery restaurant cook रसोई होटल", "amb_kitchen"), ("office bank museum court room बैंक दफ़्तर अदालत म्यूज़ियम कमर", "amb_room"), ("wind snow mountain desert पहाड़ बर्फ़", "amb_wind"),
]
SCENE_MOODS = {"amb_market": "busy playful", "amb_street": "busy", "amb_harbour": "curious", "amb_night": "tense sly", "amb_rain": "sad tense", "amb_birds": "calm playful", "amb_factory": "busy",
               "amb_station": "tense", "amb_kitchen": "playful calm", "amb_room": "", "amb_wind": "curious sad"}       # a place's own colour; the words weigh more
HINDI_MOODS = {  # word starts, as look.MOOD_WORDS has them for English
    "tense": "चोर चुर लूट लुट पुलिस छिप छुप भाग ताल जेल पकड़ ख़तर खतर बंदूक पीछा गिरफ़्तार गिरफ्तार", "sly": "ठग धोख चाल नकली झूठ राज़ चुपके बेवकूफ़ बेवकूफ", "shock": "अचानक गायब ग़ायब धमाक टूट",
    "sad": "मर मौत अकेल गरीब ग़रीब रो उम्रकैद सज़ा सजा साल", "grand": "राजा महल सोन लाख करोड़ अरब", "hopeful": "जीत सपन नया कामयाब बचा", "curious": "कैसे क्यों अजीब सवाल", "serious": "अदालत कानून क़ानून जज टैक्स",
    "busy": "दुकान बाज़ार बेच ख़रीद ग्राहक मशीन", "playful": "खेल खिलौन नाच मोनोपोली", "funny": "हँस मज़ाक मज़े बोर बकरी गधा", "intimate": "माँ बेट भाई बहन दोस्त पत्नी", "calm": "सुबह घर चाय गाँव खेत"}
SMALL = ["cloth", "steps_one", "paper", "cloth", "thump", "steps_one", "rope", "paper"]     # foley that fills a silent stretch
STOP = set("a an the of in on at to for and or but so it its his her their he she they was were had did not one with by from as that this there then who को का की के ने से में पर और था थी थे है हैं एक वह उस यह इस तो भी कर".split())


def clean(w: str) -> str:
    return re.sub(r"[^\wऀ-ॿ]", "", w.lower())


SOUNDS = str.maketrans("टठथडढधखघछझभफशषणञङवळ", "तततदददकगचजबपससनननबल", "़्ािीुूृेैोौंँःॅॉअआइईउऊएऐओऔह")


def by_sound(w: str) -> str:
    """Hindi as its bare consonants: Whisper spells the same sound now with one letter, now with its neighbour (त/ट, ब/भ), and that is no lost word."""
    import unicodedata

    return unicodedata.normalize("NFD", clean(w)).translate(SOUNDS)


def starts(word: str, stems: str) -> bool:
    """A short stem takes short endings only: "car" is in cars, not in carpet."""
    w = clean(word)
    return any(w.startswith(s) and (len(s) > 3 or len(w) <= len(s) + 1) for s in map(clean, stems.split()))


def script_of(ep: Path) -> dict:
    j = read(Path(ep) / "lines.json")
    return j if isinstance(j, dict) else {"lines": j}


def spans(tl: dict) -> dict[str, tuple[int, int]]:
    """line id -> (its first word's index, its last word's index)"""
    out: dict[str, tuple[int, int]] = {}
    for w in tl["words"]:
        out[w["line"]] = (out.get(w["line"], (w["i"], 0))[0], w["i"])
    return out


def key_word(script: dict, tl: dict) -> int:
    """The hook's key word: lines.json "key_word" (a word index); else the hook's first word that its picture shows; else its last word with meaning."""
    if isinstance(script.get("key_word"), int):
        return script["key_word"]
    a, b = spans(tl)[script["lines"][0]["id"]]
    good = [w["i"] for w in tl["words"][a: b + 1] if clean(w["w"]) not in STOP and w["t0"] >= .6]
    shown = " ".join(map(str, script["lines"][0].get("shows") or [])).lower()
    named = [i for i in good if len(clean(tl["words"][i]["w"])) > 3 and clean(tl["words"][i]["w"])[:4] in shown]
    return named[0] if named else (good or [b])[-1]


def film_end(tl: dict) -> float:
    return float(tl.get("film_dur") or tl["words"][-1]["t1"] + TAIL)


def hook_end(script: dict, tl: dict) -> float:
    return min(film_end(tl), max(3.0, tl["words"][spans(tl)[script["lines"][0]["id"]][1]]["t1"] + .3))


# ───────────────────────── the SOUND PLAN ─────────────────────────
def line_words(ln: dict) -> list[str]:
    return re.split(r"[\s_,]+", ln["text"] + " " + " ".join(map(str, ln.get("shows") or [])))


def places(script: dict, tl: dict) -> list[tuple[int, str]]:
    """[(first word, ambience tag)] of the film's places: a line's own "place", else its words; a place from words holds 12 words at least."""
    sp, here, cuts = spans(tl), None, []
    for ln in script["lines"]:
        tag = ln.get("place") or next((t for stems, t in PLACES if any(starts(w, stems) for w in line_words(ln))), None)
        if tag and tag != here and (not cuts or ln.get("place") or sp[ln["id"]][0] - cuts[-1][0] >= 12):
            here = tag
            cuts.append((sp[ln["id"]][0], tag))
    cuts = cuts or [(0, "amb_room")]
    cuts[0] = (0, cuts[0][1])
    return cuts


def scene_moods(script: dict, lines: list[dict], tag: str = "") -> list[str]:
    """How a scene feels, strongest first: its lines' own "mood", the words said and shown there (English and Hindi), the place, then the niche."""
    words, score = [w for ln in lines for w in line_words(ln)], {}
    for m in look.MOODS:
        score[m] = sum(any(clean(w).startswith(clean(q)) for q in look.MOOD_WORDS[m].split()) for w in words if len(clean(w)) > 2) + sum(starts(w, HINDI_MOODS[m]) for w in words)
        score[m] += 8 * sum(m == ln.get("mood") or m in (ln.get("mood") if isinstance(ln.get("mood"), list) else []) for ln in lines)
        score[m] += 1.5 * (m in SCENE_MOODS.get(tag, "").split()) + .5 * (m in look.NICHE_MOODS.get(str(script.get("niche", "")).lower(), ()))
    top = sorted((m for m in score if score[m] > 0), key=lambda m: (-score[m], look.MOODS.index(m)))
    return (top or look.moods(script))[:4]


def scenes(script: dict, tl: dict, hole: tuple[float, float]) -> list[dict]:
    """The film's music scenes, 1 to 3: before the twist (cut once more where the place and its mood change, 7 s at least on both sides), and after it."""
    lines, sp, words = script["lines"], spans(tl), tl["words"]
    k = next((n for n, ln in enumerate(lines) if words[sp[ln["id"]][0]]["t0"] >= hole[0]), len(lines))
    cuts = places(script, tl)
    tag_at = lambda i: [t for a, t in cuts if a <= i][-1]
    row = lambda a, b, t0, t1: {"t0": round(t0, 3), "t1": round(t1, 3), "lines": [x["id"] for x in lines[a:b]], "moods": scene_moods(script, lines[a:b], tag_at(sp[lines[a]["id"]][0]))}
    out, best = [row(0, k, 0.0, hole[1])], None
    for n in range(1, k):
        i = sp[lines[n]["id"]][0]
        t = words[i]["t0"] - .1
        if t < 7 or hole[0] - t < 7 or not (any(a == i for a, _ in cuts) or lines[n].get("mood")):
            continue
        a, b = row(0, n, 0.0, t), row(n, k, t, hole[1])
        if a["moods"][0] != b["moods"][0] and (best is None or abs(t - hole[0] / 2) < abs(best[0]["t1"] - hole[0] / 2)):
            best = [a, b]
    return (best or out) + ([row(k, len(lines), hole[1], film_end(tl))] if k < len(lines) else [])


def noisy(m: dict) -> bool:
    """Would this track be noise under a voice? (sz_loud.texture, measured when the library is built)"""
    s, L = m.get("sound"), LIMITS["noise"]
    return bool(s) and (s["hiss"] > L["hiss"] or s["hum"] > L["hum"] or s["swell"] > L["swell"] or s["notes"] < L["notes"])


def shortlist(script: dict, seed: str, last: list[dict], idx: dict, n: int = 3, tried=(), want: list[str] | None = None) -> list[str]:
    """n tracks: the script's moods and language first, none of the last ten films', the longest rested first among equals."""
    want, hi = want or look.moods(script), str(script.get("lang", "en")) == "hi"
    heard = lambda f: f.get("tracks") or [f["music"]]
    used = {t for f in last[-WINDOW:] for t in heard(f)}
    ago = {t: len(last) - 1 - k for k, f in enumerate(last) for t in heard(f)}
    rnd = random.Random(f"{seed}|{script.get('niche')}")
    rows = []
    # Adding fallback recordings must not change the seeded order of local choices.
    for tid, m in sorted(idx["music"].items(), key=lambda item: ("url" in item[1], item[0])):
        if tid in used or tid in tried or noisy(m):
            continue
        fit = sum(4 - i for i, w in enumerate(want[:4]) if w in m["moods"])
        s = fit + (1 if hi else -2) * ("indian" in m["tags"])
        rows.append((not fit, -(s + min(ago.get(tid, KEEP), KEEP) / KEEP + rnd.random()), tid))
    return [t for *_, t in sorted(rows)][:n]


def menu(cands: list[str], script: dict, idx: dict, scene: dict | None = None) -> str:
    rows = [f"{i}. {idx['music'][t]['what']} ({', '.join(idx['music'][t]['moods'])}; {idx['music'][t]['bpm']:.0f} beats a minute)" for i, t in enumerate(cands, 1)]
    return (f"SOUND PLAN. Three tracks, none used in the last ten films. Choose the one that carries {'THIS SCENE' if scene else 'THIS story'} (its moods: {', '.join(scene['moods'] if scene else look.moods(script))}). Answer with the number only.\n"
            + "\n".join(rows) + "\n\nSCRIPT:\n" + "\n".join(str(x.get("text", "")) for x in script["lines"] if not scene or x["id"] in scene["lines"]))


def moments(tl: dict, script: dict, kw: int) -> dict:
    """The film's three music moments: the hook's key word, the hole under the twist, the end of the last word."""
    words, sp, lines = tl["words"], spans(tl), script["lines"]
    tw = script.get("twist")
    tw = (tw.get("line") if isinstance(tw, dict) else tw) or lines[max(1, int(len(lines) * .7))]["id"]
    a = sp[tw][0]
    h0 = words[a - 1]["t1"]
    return {"key_word": kw, "downbeat_t": round(words[kw]["t0"], 3), "twist_hole": [round(h0, 3), round(max(h0 + 1.4, words[a]["t0"] + .9), 3)], "final_hit_t": round(words[-1]["t1"], 3)}


def cuts(m: dict, part: dict, mp: dict) -> list[dict]:
    """The places where a track can start for one scene, the best first; the ones after it are as strong (key lock chooses among them).
    Where a track starts for one scene: a strong downbeat of a full section on the hook's key word (first scene) or on the cut (a later one); the last
    scene is cut from its end, one of the track's own hits on the film's last word. Times are measured; the tempo is never changed."""
    full = lambda t: any(x <= t <= y for x, y in m["full"])
    power = lambda d: max((h["power"] for h in m["hits"] if abs(h["t"] - d) < .06), default=0)
    if part["t1"] > mp["final_hit_t"]:
        need = mp["final_hit_t"] - part["t0"]
        ends = [h for h in m["hits"] if h["t"] >= need + .05]
        if not ends:
            raise ValueError(f"{m['file']}: no hit of its own {need:.0f} s or more into the track")
        last = max(ends, key=lambda h: (bool(h.get("final")), h["power"]))
        same = [h for h in ends if h is not last and bool(h.get("final")) == bool(last.get("final")) and h["power"] >= last["power"] - EQUAL]
        return [{"from": round(h["t"] - need, 3), "hit": round(h["t"], 3)} for h in [last, *same]]
    on = mp["downbeat_t"] if part["t0"] == 0 else part["t0"]
    good = [d for d in m["downbeats"] if d >= on - part["t0"] and d - on + part["t1"] <= m["seconds"] - .5]
    if not good:
        raise ValueError(f"{m['file']}: too short for a scene of {part['t1'] - part['t0']:.0f} s")
    best = max(good[:40], key=lambda d: (full(d), power(d), -d))
    same = [d for d in good[:40] if d != best and full(d) == full(best) and power(d) >= power(best) - EQUAL]
    return [{"from": round(d - on + part["t0"], 3), "hit": round(d, 3)} for d in [best, *same]]


def cut_part(m: dict, part: dict, mp: dict) -> dict:
    return cuts(m, part, mp)[0]


def free_voice(mp: dict, idx: dict, get, f0: float | None) -> dict:
    """Key lock: of the equally strong cuts of each scene's own track, the one with the least music on the narrator's pitch and its next two harmonics."""
    if not f0:
        return mp
    parts = []
    for p in mp["parts"]:
        m = next(m for m in idx["music"].values() if m["file"] == p["track"])
        try:
            rows = cuts(m, p, mp)
        except ValueError:
            rows = []
        rows = [{"from": p["from"], "hit": p["hit"]}, *(c for c in rows if abs(c["hit"] - p["hit"]) > .01 and c["from"] >= 0)]
        x = get(p["track"])
        crowd = [sz_key.crowd(make_room(soften(x[int(c["from"] * SR): int((c["from"] + p["t1"] - p["t0"]) * SR)])), f0) for c in rows]
        k = int(np.argmin(crowd))
        parts.append(p | rows[k] | {"crowd_db": round(crowd[k], 1), "crowd_before_db": round(crowd[0], 1), "cuts": len(rows)})
    return mp | {"parts": parts}


def action_hit(words: list[dict], i: int) -> tuple[str, int] | None:
    """Prefer the sound of the object in context to a generic word stem.

    Exact forms keep 'board meeting', 'bracket' and unrelated Hindi stems silent.
    Read adjacent words only within this line, never across a cut.
    """
    def token(j):
        if 0 <= j < len(words) and words[j]["line"] == words[i]["line"]:
            return clean(words[j]["w"]).rstrip("।॥")
        return ""

    prev, word, following = token(i - 1), token(i), token(i + 1)
    if (word, following) in {("board", "game"), ("game", "board"), ("बोर्ड", "गेम"), ("गेम", "बोर्ड")}:
        return "piece", -12
    if word in {"banknote", "banknotes", "नोट", "नोटों"}:
        return "paper", -12
    if word in {"पैसों", "पाउंड", "रुपयों", "कॉइन्स"}:
        return "coins", -11
    if word in {"brake", "braked", "braking", "brakes", "ब्रेक", "battery", "batteries", "बैटरी"}:
        return "metal", -13
    if word == "बजे":
        return "clock", -14
    if word in {"wiped", "wiping"} or (word == "साफ़" and following in {"कर", "किया"}):
        return "cloth", -13
    if (prev, word) == ("human", "chain"):
        return "cloth", -15
    return None


class Picker:
    """Effects by tag: the least recently used file first, no file twice in one film."""

    def __init__(self, idx: dict, last: list[dict], seed: str):
        self.mark = idx.get("signature")         # the channel's own end-card sound: in every film, never anywhere else in it
        self.sfx, self.rnd, self.used, self.ago = idx["sfx"], random.Random(f"{seed}|sfx"), set(), {}
        for k, f in enumerate(reversed(last)):
            for s in f.get("sfx", []):
                self.ago.setdefault(s, k)

    def __call__(self, *tags: str) -> str | None:
        for tag in tags:
            pool = [s for s, v in self.sfx.items() if tag in v["tags"] and s != self.mark and v["sha256"] not in self.used]
            if pool:
                s = min(pool, key=lambda s: (-min(self.ago.get(s, KEEP), KEEP), self.rnd.random()))
                self.used.add(self.sfx[s]["sha256"])
                if "url" in self.sfx[s] and not usable(self.sfx[s]):
                    return self(*tags)
                return s
        return None


def draft_events(script: dict, tl: dict, mp: dict, idx: dict, last: list[dict], seed: str) -> list[dict]:
    """A first event list from the words alone; the film's maker corrects it against the picture. An ambience under every place, a sound on each word
    that names a thing with a sound, weight under the hook's blow, a riser in the twist hole, small foley where nothing else sounds."""
    pick, words, ev = Picker(idx, last, seed), tl["words"], []
    end, at = film_end(tl), lambda e: words[e["i"]]["t0"] + e["dt"]

    def add(i, dt, sfx, level, kind, what, **more):
        if sfx:
            ev.append({"i": i, "dt": round(dt, 3), "sfx": sfx, "db": level, "kind": kind, "event": what, **more})
        return sfx

    cuts = places(script, tl)
    for n, (i, tag) in enumerate(cuts):
        t0 = words[i]["t0"] - .25 if n else 0.0
        t1 = words[cuts[n + 1][0]]["t0"] + .25 if n + 1 < len(cuts) else end
        add(i, t0 - words[i]["t0"], pick(tag, "amb_room", "amb_street", "amb_wind"), -24, "bed", f"ambience: {tag[4:]}", dur=round(t1 - t0, 2), fade=.4)
        if n:
            add(i, -.1, pick("whoosh"), -17, "whoosh", "the move to the next place")
    kw, prev = mp["key_word"], -9.0
    blow = None
    for w in words:
        action = action_hit(words, w["i"])
        if action:
            # A second contact (e.g. banknotes after a sack lands) can be
            # closer than two long beds. Never substitute a different object.
            tag, level = action
            if w["t0"] - prev >= .35 and add(w["i"], 0.0, pick(tag), level, "hit", f"{tag}: \"{w['w']}\""):
                prev, blow = w["t0"], blow or w["i"] == kw
            continue
        for stems, tag, kind, level in CUES:
            if starts(w["w"], stems) and w["t0"] - prev >= (.45 if w["t0"] < 5 else .7):
                got = pick(tag)
                more = {"dur": round(min(idx["sfx"][got]["seconds"], 2.6), 2), "fade": .3} if got and kind == "bed" else {}
                if add(w["i"], 0.0, got, level, kind, f"{tag}: \"{w['w']}\"", **more):
                    prev, blow = w["t0"], blow or (w["i"] == kw and kind == "hit")
                    break
    add(kw, 0.0, pick("boom"), -11, "hit", "bass under the hook's key word")
    if not blow:
        add(kw, 0.0, pick("thump", "metal"), -9, "hit", "the hook's blow")
    i = next(w["i"] for w in words if w["t1"] >= mp["twist_hole"][0] - .01)
    add(i, mp["twist_hole"][1] - words[i]["t0"], pick("riser"), -15, "riser", "riser into the new section")
    add(len(words) - 1, words[-1]["t1"] - words[-1]["t0"], pick("boom", "thump"), -12, "hit", "weight under the last hit")
    if idx.get("signature"):
        add(len(words) - 1, words[-1]["t1"] - words[-1]["t0"] + .22, idx["signature"], -12, "hit", "signature: the end card")
    stuck = set()
    for k in range(80):
        ts = [0.0, *sorted(at(e) for e in ev if not e["event"].startswith("ambience")), end - TAIL]
        gap = next(((a, b) for a, b in pairwise(ts) if b - a > (.95 if a < 5 else 1.35) and (a, b) not in stuck), None)
        if gap is None:
            break
        mid = gap[0] + min(gap[1] - gap[0], 2.2) / 2
        w = min(words, key=lambda q: abs(q["t0"] - mid))
        got = pick(*SMALL[k % len(SMALL):], *SMALL[: k % len(SMALL)])
        if not got or min(abs(w["t0"] - t) for t in ts) < .2:
            stuck.add(gap)
            continue
        add(w["i"], 0.0, got, -15 if w["t0"] > 5 else -11, "hit", f"small foley: {got}")
    return sorted(ev, key=at)


def plan(ep: Path, work: str = "claude", choose=None, again: bool = False, idx: dict | None = None, last: list[dict] | None = None) -> dict:
    """The SOUND PLAN step. The same episode and history give the same plan; again=True drops the track tried last."""
    own, ep, idx = idx is None, Path(ep), idx or index()
    script, tl, f = script_of(ep), read(ep / "timeline.json"), ep / "audio" / "sound_plan.json"
    last = [x for x in (history() if last is None else last) if x["slug"] != ep.name]
    old = read(f) if f.exists() else None
    tried = [*old.get("tried", []), *old.get("tracks", [old["music"]["id"]])] if again and old else []
    mp = moments(tl, script, key_word(script, tl))
    parts, by, others = scenes(script, tl, tuple(mp["twist_hole"])), "code", []
    for p in parts:
        cands, errors, gone = [], [], {q["id"] for q in parts if "id" in q}
        # Match the final mix gate before offering a track to either chooser.
        # Prefer the main mood, then continue a fitting cue over a needless cut.
        moods = p["moods"][:3]
        ranked = shortlist(script, ep.name, last, idx, len(idx["music"]), tried, moods)
        fits = [t for t in ranked if set(moods).intersection(idx["music"][t]["moods"])]
        # Only fetch a recording if the local library cannot cover this scene.
        fits.sort(key=lambda t: ("url" in idx["music"][t] and t not in gone,
                                 moods[0] not in idx["music"][t]["moods"], t not in gone))
        for t in fits:
            m = idx["music"][t]
            try:
                cut = cut_part(m, p, mp)
            except ValueError as e:
                errors.append(str(e))
                continue
            if "url" in m and cands:
                break
            if "url" in m and not usable(m):
                continue
            cands.append((t, cut))
            if len(cands) == 3 or t in gone:
                break
        if not cands:
            detail = "; ".join(errors[:3]) or "no eligible track after noise, availability and rotation checks"
            raise ValueError(f"no track fits scene {p['lines'][0]} ({', '.join(moods)}): {detail}")
        k = 0
        if choose is not None and len(cands) > 1:
            try:
                m = re.search(r"[1-3]", str(choose(menu([t for t, _ in cands], script, idx, p))))
                if m and int(m.group()) <= len(cands):
                    k, by = int(m.group()) - 1, "model"
            except Exception as e:  # noqa: BLE001 - no answer: the code's first track stands
                log(f"sound: no choice from the model ({str(e)[:120]}): the first track stands")
        t, cut = cands[k]
        others += [q for q, _ in cands if q != t]
        p.update(id=t, track=idx["music"][t]["file"], track_moods=idx["music"][t]["moods"], **cut)
    tid, tracks = parts[0]["id"], list(dict.fromkeys(p["id"] for p in parts))
    mp |= {"track": parts[0]["track"], "parts": parts}
    out = {"music": {"id": tid, "what": idx["music"][tid]["what"]}, "tracks": tracks, "others": others, "by": by, "work": work, "moods": parts[0]["moods"],
           "scenes": [{"lines": p["lines"], "moods": p["moods"], "music": idx["music"][p["id"]]["what"]} for p in parts]}
    if tried:
        out["tried"] = tried
    dump(f, out)
    dump(ep / "audio" / "music_plan.json", dict(mp, id=tid))
    ev = draft_events(script, tl, mp, idx, last, ep.name)
    if own:     # the approvals belong to the real library, not to a list handed in
        ev = sound_approved.choose(ev, tl, last, idx, SR, rest=WINDOW, starts=starts)
    dump(ep / "audio" / "events.json", resolve(ev, tl))
    return out


def resolve(ev: list[dict], tl: dict) -> list[dict]:
    """"t" (seconds) of every cue from its word and offset, always on the timeline of now."""
    events = [dict(e, t=round(tl["words"][e["i"]]["t0"] + e["dt"], 3)) for e in ev]
    for event in events:
        if "library_id" in event:
            # Keep history and downstream cue sheets aligned with the actual recording.
            event["sfx"] = event["library_id"]
    return events


def brief(ep: Path) -> str:
    """The plan in words for the film's maker."""
    p, mp = read(Path(ep) / "audio" / "sound_plan.json"), read(Path(ep) / "audio" / "music_plan.json")
    each = "; ".join(f"{x['lines'][0]}-{x['lines'][-1]} ({', '.join(x['moods'][:2])}): {x['music']}" for x in p["scenes"])
    return (f"SOUND PLAN (audio/; keep the tracks, one for each scene's mood): {each}. The first downbeat falls on word {mp['key_word']} ({mp['downbeat_t']} s), the music stops under the twist at "
            f"{mp['twist_hole'][0]}-{mp['twist_hole'][1]} s, its last hit lands at {mp['final_hit_t']} s: put the film's events on those three moments. audio/events.json is a draft from the words; correct it against the picture.")


def ensure(ep: Path, work: str = "claude", choose=None) -> str | None:
    """The director's call: the plan is made once, when the voice is timed; -> its brief. A failure here never stops the picture: the sound stage reports what is missing."""
    ep = Path(ep)
    try:
        if not (ep / "audio" / "music_plan.json").exists():
            if not (ep / "audio" / "vo.wav").exists() or not (ep / "timeline.json").exists():
                return None
            plan(ep, work, choose)
        return brief(ep) if (ep / "audio" / "sound_plan.json").exists() else None
    except (OSError, ValueError, KeyError, StopIteration) as e:
        log(f"sound: no plan for {ep.name} ({type(e).__name__}: {str(e)[:160]})")
        return None


def remember_film(ep: Path) -> None:
    """A finished film's sounds go into the history (a film mixed without a plan has none)."""
    a = Path(ep) / "audio"
    if (a / "sound_plan.json").exists() and (a / "events.json").exists():
        remember(Path(ep).name, read(a / "sound_plan.json"), read(a / "events.json"))


# ───────────────────────── the mix ─────────────────────────
def music_bed(mp: dict, n: int, get) -> tuple[np.ndarray, np.ndarray]:
    """(each scene's track on the film's clock, all at one loudness, the gain ride with the hole under the twist). get(file) -> its samples."""
    bed, (h0, h1) = np.zeros((n, 2)), mp["twist_hole"]
    for p in mp["parts"]:
        src, last = get(p["track"]), p["t1"] > mp["final_hit_t"]
        pre = 0.0 if p["t0"] == 0 else min(.06, max(0.0, p["from"]))
        stop = p["hit"] + 1.3 if last else p["from"] + p["t1"] - p["t0"] + (0 if p["t1"] == h1 else .5)
        x = soften(src[max(0, int((p["from"] - pre) * SR)): int(stop * SR)])
        x = x * 10 ** ((-20 - lufs(x)) / 20)
        place(bed, fade(x, .01 if p["t0"] == 0 else .05, 1.0 if last else h1 - h0 if p["t1"] == h1 else .9), p["t0"] - pre + max(0.0, -p["from"]))
    return bed, ride(n, [(0, 0), (h0 - .12, 0), (h0 + .03, -18), (h1 - .08, -18), (h1, 0), (n / SR + 1, 0)])


def continuous_ambience(x: np.ndarray, seconds: float, gain_db: float) -> np.ndarray:
    """Use a continuous stretch of the same recording if the requested cut has a dropout."""
    cut = x[:int(seconds * SR)]
    if len(cut) <= 2 * SR:
        return x
    reference = loudest(cut, min(3.0, len(cut) / SR / 2))
    # Measure after the same voice-band EQ as the mix. The cue plays at
    # gain_db relative to narration, and the final gate still checks the whole bed.
    quiet = blocks(make_room(x), .4, .1) < 10 ** ((reference - gain_db - 45) / 10)
    hop = SR // 10
    count = 1 + (len(cut) - 4 * hop) // hop
    if ambience_gap(quiet[:count]) <= LIMITS["bed_gap_s"]:
        return x
    edges = np.flatnonzero(np.diff(np.r_[False, ~quiet, False]))
    # Leave 300 ms at the end of each window clear of the following quiet run.
    start, stop = max(edges.reshape(-1, 2), key=lambda pair: pair[1] - pair[0], default=(0, 0))
    if (stop - start) * hop <= 2 * SR:
        return x
    return x[start * hop:stop * hop]


def cue_sound(e: dict, v: dict, base: Path, voice: float) -> tuple[np.ndarray, float]:
    """(the cue at its level against the voice, the seconds from its start to the moment that belongs on the word)"""
    x, kind = load(have(v, base)), e["kind"]
    if kind == "bed":
        want, f = float(e.get("dur") or len(x) / SR), float(e.get("fade", .4))
        x = x[int(v.get("from", 0) * SR):]
        if e.get("event", "").startswith("ambience"):
            x = continuous_ambience(x, want, float(e["db"]))
        while 2 * SR < len(x) < want * SR:          # a short ambience goes round, crossfaded into itself
            k = int(.8 * SR)
            x = np.concatenate([x[:-k], x[-k:] * np.linspace(1, 0, k)[:, None] + x[:k] * np.linspace(0, 1, k)[:, None], x[k:]])
        x = fade(x[: int(want * SR)], f, f)
        lead, ref = 0.0, loudest(x, min(3.0, max(.4, len(x) / SR / 2)))
    else:
        before, after = {"hit": (.12, .9), "whoosh": (.6, .7), "riser": (2.2, .25)}[kind]
        a = max(0, int((v["peak"] - before) * SR))
        x = fade(x[a: int((v["peak"] + float(e.get("dur", after))) * SR)], .005 if kind == "hit" else .08, .25 if kind == "hit" else .2)
        lead, ref = v["peak"] - a / SR, loudest(x, .1) - 3 if kind == "hit" else loudest(x, .4)
    return x * 10 ** ((voice + float(e["db"]) - ref) / 20), lead


def peak_at(x: np.ndarray) -> float:
    return int(np.argmax(np.abs(x).max(1))) / SR


def _mix_cue(e: dict, idx: dict, base: Path, voice: float) -> tuple[np.ndarray, float, str]:
    """Return leveled stereo samples, lead time and the identity of the source samples."""
    if "library_id" not in e:
        s = idx["sfx"][e["sfx"]]
        x, lead = cue_sound(e, s, base, voice)
        return x, lead, s["sha256"]

    from .sound_library import reviewed_audio
    if not {"verdict", "sample_sha256"} & e.keys():     # a cue of the bot's own choice names the sound only; the approval lies in the registry
        row = sound_approved.find(e["library_id"])
        x, digest = sound_approved.audio(row, SR), row["sample_sha256"]
    else:
        x, digest = reviewed_audio(e, SR), e["sample_sha256"]
    if x.ndim == 1:
        x = np.repeat(x[:, None], 2, axis=1)
    # The reviewed cut already has its fades. Never trim, loop or stretch after approval.
    kind = e["kind"]
    if kind == "bed":
        if e.get("dur") is not None and round(float(e["dur"]) * SR) != len(x):
            raise ValueError("Bed duration differs from the reviewed cut")
        lead, ref = 0., loudest(x, min(3., max(.4, len(x) / SR / 2)))
    elif kind in ("hit", "whoosh", "riser"):
        lead = peak_at(x)
        ref = loudest(x, .1) - 3 if kind == "hit" else loudest(x, .4)
    else:
        raise ValueError("Unknown reviewed cue kind")
    return x * 10 ** ((voice + float(e["db"]) - ref) / 20), lead, digest


def mix(ep: Path, stage: str = "final", hook: bool = False, idx: dict | None = None, base: Path = LIB, key_lock: bool | None = None) -> dict:
    """rough = voice and the places' ambience; mid = and every effect; final = and the music. Each one is mastered and checked.
    key_lock (default KEY_LOCK) works on the final only: without music there is no key."""
    import soundfile as sf

    ep, idx = Path(ep), idx or index()
    script, tl = script_of(ep), read(ep / "timeline.json")
    mp = read(ep / "audio" / "music_plan.json")
    ev = resolve(read(ep / "audio" / "events.json"), tl)
    dump(ep / "audio" / "events.json", ev)
    n = int(film_end(tl) * SR)
    v, rate = sf.read(str(ep / "audio" / "vo.wav"), dtype="float64", always_2d=True)
    if rate != SR:
        raise ValueError(f"vo.wav is {rate} Hz, the mix needs {SR}")
    voice = np.zeros((n, 2))
    place(voice, np.repeat(v[:, :1], 2, 1), 0)
    vl, top = lufs(voice), voice_peak(voice)
    get = lambda f: load(have(next(m for m in idx["music"].values() if m["file"] == f), base))
    lock, keys, tuned, bed = stage == "final" and (KEY_LOCK if key_lock is None else key_lock), [], [], None
    if lock:
        mp = free_voice(mp, idx, get, sz_key.pitch(voice[:, 0]))
        bed, hole = music_bed(mp, n, get)
        keys = sz_key.keys_of(mp["parts"], bed)
    beds, hits, cues = np.zeros((n, 2)), np.zeros((n, 2)), []
    for e in ev:
        amb = e["event"].startswith("ambience")
        if stage == "rough" and not amb:
            continue
        x, lead, digest = _mix_cue(e, idx, base, vl)
        if lock and e["kind"] in ("hit", "whoosh") and "library_id" not in e and e["sfx"] != idx.get("signature"):     # an approved cut and the channel's own sound stay as they are
            x, lead, done = sz_key.tune(x, lead, sz_key.at(keys, e["t"]))
            if done:
                tuned.append({"t": e["t"], "sfx": e["sfx"]} | done)
        x = x * min(1.0, .9 * top / max(1e-9, float(np.abs(x).max())))       # no cue over the voice's peaks
        place(beds if amb else hits, x, e["t"] - lead)
        off = peak_at(x) - lead if e["kind"] == "hit" else 0.0
        cues.append({"t": e["t"], "sfx": e["sfx"], "kind": e["kind"], "event": e["event"], "off_ms": round(off * 1000), "sha": digest})
    beds = make_room(beds)
    h, moved = int(5.5 * SR), 0.0
    if np.abs(hits[:h]).max() > 0:       # the first 5.5 s: the effects layer 5-6 LU under the voice
        moved = float(np.clip(lufs(voice[:h]) - lufs((hits + beds)[:h]) - 5.5, -4, 7))
        hits = hits * ride(n, [(0, moved), (5.2, moved), (5.8, 0), (n / SR + 1, 0)])[:, None]
    hits = soft_top(hits, top)
    music = np.zeros((n, 2))
    if stage == "final":
        if bed is None:
            bed, hole = music_bed(mp, n, get)
        g = duck(voice, LIMITS["music_duck_db"]) * ride(n, [(0, 1), (5, 1), (6.5, 0), (n / SR + 1, 0)])
        for a, b in quiet_lines(script, tl):
            g = g * ride(n, [(0, 0), (a - .15, 0), (a, -10), (b - .05, -10), (b + .1, 0), (n / SR + 1, 0)])
        bed = make_room(bed) * g[:, None]
        bed *= 10 ** ((vl - 16 - lufs(bed)) / 20)
        music = bed * hole[:, None]
    end = int((hook_end(script, tl) if hook else n / SR) * SR)
    out = fade((voice + beds + hits + music)[:end], 0, .15 if hook else .02)
    for _ in range(4):
        out = limit(out * 10 ** ((-14.0 - lufs(out)) / 20), LIMITS["true_peak"] - .3)
    sf.write(str(ep / "audio" / ("mix_hook.wav" if hook else "mix.wav")), out, SR, subtype="PCM_16")
    (ep / "audio" / "stems").mkdir(exist_ok=True)
    for k, x in (("voice", voice), ("sfx", hits + beds), ("music", music)):
        sf.write(str(ep / "audio" / "stems" / f"{k}.wav"), x, SR, subtype="FLOAT")
    rep = {"stage": stage, "hook": hook, "vo_sha": hashlib.sha256((ep / "audio" / "vo.wav").read_bytes()).hexdigest()[:16],
           **report(stage, hook, tl, mp, cues, voice, hits + beds, music, out), "hook_sfx_moved_db": round(moved, 1), "cues": cues,
           "not_measured": "whether a sound is the right one for what is seen (read the cue sheet against the picture), and how it feels to a listener"}
    if lock:
        rep["key_lock"] = {"scenes": [{"id": p["id"], "key": k and k["name"], "fit": k and k["fit"], "from": p["from"]} | {q: p[q] for q in ("crowd_db", "crowd_before_db", "cuts") if q in p}
                                      for p, (_, k) in zip(mp["parts"], keys)], "tuned": tuned}
    dump(ep / "audio" / ("mix_report_hook.json" if hook else "mix_report.json"), rep)
    return rep


def quiet_lines(script: dict, tl: dict) -> list[tuple[float, float]]:
    """Lines marked "quiet": true: the music goes down 10 dB under them."""
    sp = spans(tl)
    return [(tl["words"][sp[x["id"]][0]]["t0"], tl["words"][sp[x["id"]][1]]["t1"]) for x in script["lines"] if x.get("quiet")]


# ───────────────────────── checks ─────────────────────────
def report(stage: str, hook: bool, tl: dict, mp: dict, cues: list[dict], voice, sfx, music, out) -> dict:
    """Measured on the finished sound: {"numbers", "checks": [{check, ok, got, want, fix}]}."""
    L, C, dur = LIMITS, [], len(out) / SR
    add = lambda check, ok, got, want, fix: C.append({"check": check, "ok": bool(ok), "got": got, "want": want, "fix": fix})
    sfx, m, vo = sfx[: len(out)], music[: len(out)], voice[: len(out)]
    il, tp = lufs(out), true_peak(out)
    add("loudness", L["lufs"][0] <= il <= L["lufs"][1], round(il, 2), "-14 LUFS within .5", "run the mix again")
    add("true peak", tp <= L["true_peak"], round(tp, 2), f"<= {L['true_peak']} dBTP", "lower the limiter's ceiling")
    dead = blocks(sfx, .4, .1) < 10 ** ((lufs(vo) - 45) / 10)
    gap = ambience_gap(dead)
    add("ambience everywhere", any(c["event"].startswith("ambience") for c in cues) and gap <= L["bed_gap_s"], f"longest dead stretch {gap:.1f} s", f"<= {L['bed_gap_s']} s", "add a bed (event \"ambience: ...\") under the dead stretch")
    if stage != "rough":
        mine = [c for c in cues if c["t"] <= dur]
        rate, n5 = len(mine) / min(dur, film_end(tl) - TAIL), sum(c["t"] <= 5 for c in mine)
        add("cue density", rate >= L["cues_per_s"] and n5 >= L["cues_first_5s"], f"{rate:.2f} a second, {n5} in the first 5 s", f">= {L['cues_per_s']} a second, >= {L['cues_first_5s']} in 5 s", "put a sound on every visible event")
        off = [c["sfx"] for c in mine if abs(c["off_ms"]) > L["align_ms"]]
        add("on the word", not off, ", ".join(off[:4]) or f"worst {max((abs(c['off_ms']) for c in mine), default=0)} ms", f"peak within {L['align_ms']} ms", "correct the file's peak time in SOUND_INDEX.json")
        twice = len(cues) - len({c["sha"] for c in cues})
        add("no file twice", twice == 0, twice, 0, "take another file of the same tag")
        h = int(min(5.5, dur) * SR)
        u = lufs(vo[:h]) - lufs(sfx[:h])
        add("effects in the hook", L["hook_sfx_under"][0] <= u <= L["hook_sfx_under"][1], f"{u:.1f} LU under the voice", f"{L['hook_sfx_under'][0]:.0f}-{L['hook_sfx_under'][1]:.0f} LU", "raise the hook's hits 2-3 dB or add a close, heavy sound")
        over = 20 * np.log10(max(1e-9, float(np.abs(sfx).max())) / max(1e-9, voice_peak(voice)))
        add("nothing startles", over <= .5, f"loudest effect {over:+.1f} dB against the voice's peaks", "<= 0 dB", "lower that cue")
    if stage == "final" and not hook:
        u = lufs(vo) - lufs(m)
        add("music under the voice", L["music_under"][0] <= u <= L["music_under"][1], f"{u:.1f} LU", "14.5-18 LU", "change the music's level")
        t, N = texture(m), L["noise"]
        bad = [k for k, v in t.items() if (v < N[k] if k == "notes" else v > N[k])]
        add("music is not noise", not bad, ", ".join(f"{k} {v}" for k, v in t.items()), f"hiss <= {N['hiss']:.0f} dB, hum <= {N['hum']}, swell <= {N['swell']:.0f} dB, notes >= {N['notes']} a second", "take another track (plan --again)")
        odd = [f"{p['lines'][0]}-{p['lines'][-1]} is {'/'.join(p['moods'][:2])}, its track {'/'.join(p['track_moods'])}" for p in mp.get("parts", []) if not set(p["moods"][:3]) & set(p["track_moods"])]
        add("music fits each scene", bool(mp.get("parts")) and not odd, "; ".join(odd) or "; ".join(f"{p['lines'][0]}-{p['lines'][-1]} {p['moods'][0]}: {p['id']}" for p in mp.get("parts", [])) or "one track, no scenes",
            "every scene's track carries one of its three strongest moods", "name the scene's mood in lines.json (\"mood\") and plan again")
        mean, low, line = clear_voice(tl, vo, out)
        add("clear voice", mean >= L["clear_voice"][0] and low >= L["clear_voice"][1], f"{mean:.2f}, worst line {line} {low:.2f}", f"ESTOI >= {L['clear_voice'][0]}, every line >= {L['clear_voice'][1]}",
            "lower the cues under that line 3 dB, or the music")
        h0, h1 = mp["twist_hole"]
        lev = lambda a, b: db(np.mean(blocks(m[int(a * SR): int(b * SR)], .2, .05)))
        deep = lev(h0 + .15, h1 - .15) - lev(max(0, h0 - 3), h0 - .2)
        add("hole under the twist", h1 - h0 >= L["hole_s"] and deep <= L["hole_db"], f"{h1 - h0:.2f} s, {deep:.0f} dB", "about 1.4 s and -18 dB", "name the twist line in lines.json and plan again")
        late = hit_offset(m, mp["final_hit_t"])
        add("last hit on the last word", late is not None and abs(late) <= .15, None if late is None else f"{late * 1000:+.0f} ms", "within 150 ms", "take another track (plan --again)")
        beat = hit_offset(m, mp["downbeat_t"])
        add("downbeat on the key word", beat is not None and abs(beat) <= .08, None if beat is None else f"{beat * 1000:+.0f} ms", "within 80 ms", "take another track (plan --again)")
    nums = {"lufs": il, "true_peak": tp, "voice_lufs": lufs(vo), "sfx_lufs": lufs(sfx), "music_lufs": lufs(m), "seconds": dur}
    return {"numbers": {k: round(x, 2) for k, x in nums.items()}, "checks": C}


def clear_voice(tl: dict, voice: np.ndarray, out: np.ndarray) -> tuple[float, float, str]:
    """How much of the voice alone is still understood in the mix, line by line (ESTOI, the standard meter; the same in every language).
    Measured on two films: music 14 LU under the voice .87, 8 LU .80, as loud as the voice .66. -> (mean, the worst line's, its id)"""
    from pystoi import stoi

    got = {}
    for ln, (a, b) in spans(tl).items():
        t0, t1 = int(tl["words"][a]["t0"] * SR), int(tl["words"][b]["t1"] * SR)
        if t1 - t0 > .5 * SR and t1 <= len(out):        # the meter needs .4 s of speech
            got[ln] = float(stoi(voice[t0:t1].mean(1), out[t0:t1].mean(1), SR, extended=True))
    worst = min(got, key=got.get)
    return float(np.mean(list(got.values()))), got[worst], worst


def ambience_gap(dead) -> float:
    """Duration of the longest quiet run of 400 ms windows at 100 ms hops."""
    run = best = 0
    for quiet in dead:
        run = run + 1 if quiet else 0
        best = max(best, run)
    # Count deciseconds before converting to avoid rounding 0.6 above the limit.
    return (best + 3) / 10 if best else 0.0


def hit_offset(x: np.ndarray, t: float, reach: float = .3) -> float | None:
    """Seconds from t to the steepest rise of the sound within reach; None in silence."""
    a = max(0, int((t - reach) * SR))
    y = np.abs(x[a: int((t + reach) * SR)]).max(1)
    if not len(y) or y.max() <= 1e-5:
        return None
    k = 240
    e = np.sqrt((y[: len(y) // k * k].reshape(-1, k) ** 2).mean(1))
    rise = e[2:] - e[:-2]
    return (int(np.argmax(rise)) + 1) * k / SR + a / SR - t


def words_heard(ep: Path, wav: str = "mix.wav", ear=None) -> tuple[float, str]:
    """Is the narrator still understood? Each line on its own (Whisper skips stretches of a long file): what it hears in the mix against what it hears
    in the voice alone, letter by letter; a line as near to the script in the mix as in the voice alone has lost nothing. -> (share, the worst line)"""
    import difflib

    import soundfile as sf

    from . import sz_voice

    ear, ep = ear or sz_voice.hear, Path(ep)
    script, tl = script_of(ep), read(ep / "timeline.json")
    tracks = []
    for name in ("vo.wav", wav):
        x, sr = sf.read(str(ep / "audio" / name), dtype="float32", always_2d=True)
        tracks.append(sz_voice.to_sr(x.mean(1), sr))
    hindi = script.get("lang", "en") == "hi"
    plain = by_sound if hindi else clean
    same = lambda a, b: difflib.SequenceMatcher(a=a, b=b, autojunk=False).ratio()
    got, n, worst = 0.0, 0, (1.0, "")
    # Derive coverage from the planned edit. A truncated final must never be
    # mistaken for an intentional hook, even if the surviving lines are clear.
    limit = hook_end(script, tl) if Path(wav).name == "mix_hook.wav" else None
    bounds = spans(tl)
    windows = []
    for ln in script["lines"]:
        lid = ln["id"]
        if lid not in bounds:
            return 0.0, f"{lid} missing word times"
        a, b = bounds[lid]
        end = tl["words"][b]["t1"]
        if limit is not None and end > limit:
            continue
        for name, track in zip(("voice", "mix"), tracks):
            if end > len(track) / SR + .001:  # timeline timestamps round to milliseconds
                return 0.0, f"{lid} truncated {name}"
        windows.append((ln, max(0.0, tl["words"][a]["t0"] - .15), end + .15))
    for ln, t0, t1 in windows:
        alone, mixed = ("".join(plain(w[2]) for w in ear(x[int(t0 * SR): int(t1 * SR)], "hi" if hindi else "en")) for x in tracks)
        # Empty transcripts compare as identical. They provide no evidence of speech.
        if not alone or not mixed:
            missing = "voice" if not alone else "mix"
            return 0.0, f"{ln['id']} empty {missing} transcript"
        text = "".join(map(plain, (ln["text"] if hindi else sz_voice.say_numbers(ln["text"])).split()))
        r = max(same(alone, mixed), min(1.0, same(text, mixed) / max(.01, same(text, alone))))
        size = len(ln["text"])
        got, n, worst = got + r * size, n + size, min(worst, (round(r, 2), ln["id"]))
    return round(got / max(1, n), 3), f"{worst[1]} {worst[0]}"


def failures(rep: dict) -> list[dict]:
    """The director's form: one fix per failed check."""
    return [{"kind": f"sound:{c['check']}", "what": f"{c['check']}: {c['got']} (wants {c['want']})", "where": "audio/mix_report.json", "fix": c["fix"]} for c in rep["checks"] if not c["ok"]]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=("plan", "mix", "check", "remember"))
    ap.add_argument("episode", type=Path)
    ap.add_argument("--stage", default="final", choices=STAGES)
    ap.add_argument("--hook", action="store_true")
    ap.add_argument("--work", default="claude", choices=("claude", "free"))
    ap.add_argument("--again", action="store_true")
    ap.add_argument("--hear", action="store_true", help="also compare the words heard in the mix with the voice alone (Whisper)")
    a = ap.parse_args()
    audio = a.episode / "audio"
    if a.cmd == "plan":
        plan(a.episode, a.work, again=a.again)
        print(brief(a.episode))
        return 0
    if a.cmd == "remember":
        remember_film(a.episode)
        print(len(history()), "films in", history_path())
        return 0
    f = audio / ("mix_report_hook.json" if a.hook else "mix_report.json")
    rep = mix(a.episode, a.stage, a.hook) if a.cmd == "mix" else read(f)
    if a.hear:
        least = LIMITS["words_heard"]["hi" if script_of(a.episode).get("lang") == "hi" else "en"]        # Whisper's own Hindi spelling wavers more
        r, worst = words_heard(a.episode, "mix_hook.wav" if a.hook else "mix.wav")
        fix = "music or ambience down 1-2 dB"
        if "truncated" in worst or "missing word times" in worst:
            fix = "restore the complete voice, timeline and mix before checking the words"
        elif "empty" in worst:
            fix = "check the line for silence and verify the recognizer heard the narration"
        rep["checks"] = [c for c in rep["checks"] if c["check"] != "words heard"] + [
            {"check": "words heard", "ok": r >= least, "got": f"{r} (worst line {worst})", "want": f">= {least}", "fix": fix}]
        dump(f, rep)
    for c in rep["checks"]:
        print("ok  " if c["ok"] else "FAIL", c["check"], "|", c["got"], "| wants", c["want"])
    return 1 if failures(rep) else 0


if __name__ == "__main__":
    raise SystemExit(main())
