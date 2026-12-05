#!/usr/bin/env python3
"""Frame-accurate timeline for an English script: script.json + words.json -> timeline.json (same schema family as the
Hindi skill). Rules from profiles.json camera (measured on this family):
- a 'shot' runs between edits; edits only where a beat has edit_in dissolve (4 frames) / cut / whip (6 frames);
- inside a shot the camera never stops: each camera key (from the scene's camera list) is reached by a move of
  0.6-1.5 s that ENDS on its word (velocity peak at 40 %); between moves the camera creeps (scale +1 %/s);
- captions: 1-2 words per chunk, hard switch, from each word start to the next chunk;
- EN1-only overlays enter on their word (labels 6 frames, stickers 5, bubbles 4) and hold to the beat end;
- music: bed from frame 0, darker on the cliff, lift on the reveal, sting at the callback; outro 3 s.

  python3 tools/timeline.py script.json words.json|--estimate out.json
"""

import itertools
import json
import re
import sys
from pathlib import Path

from common import FPS, PROFILES, PUNCT, load, s2f, tokens

SCALE = {"EWS": 0.8, "aerial": 0.8, "WS": 0.9, "FS": 1.0, "MS": 1.15, "MCU": 1.35, "CU": 1.6, "ECU": 2.0, "insert": 1.6, "pov": 1.1}
EDIT_FR = {"dissolve": 4, "whip": 6, "cut": 0, "none": 0}


def ref(rid):
    return {**PROFILES["family"], **PROFILES["references"][rid], "id": rid}


def wtime(words, at, default):
    if at == "start":
        return default
    w = at[5:].strip(PUNCT)
    for x in words:
        if x["w"].strip(PUNCT) == w:
            return x["s"]
    raise SystemExit(f"anchor {at} not in {[x['w'] for x in words]}")


def estimate_words(script):
    wps = ref(script["reference"])["words_per_second"]
    t, beats = 0.0, []
    for i, s in enumerate(script["scenes"]):
        ws = []
        for w in tokens(s["line"]):
            d = max(0.14, (len(w) + 1.5) / 5.2 / wps)
            ws.append({"w": w, "s": round(t, 3), "e": round(t + d, 3)})
            t += d
        beats.append({"i": i, "start_s": ws[0]["s"], "end_s": round(t, 3), "words": ws})
        t += 0.08
    k = sum(len(b["words"]) for b in beats) / wps / beats[-1]["end_s"]
    for b in beats:
        b["start_s"], b["end_s"] = round(b["start_s"] * k, 3), round(b["end_s"] * k, 3)
        for w in b["words"]:
            w["s"], w["e"] = round(w["s"] * k, 3), round(w["e"] * k, 3)
    return {"source": "estimate", "duration_s": beats[-1]["end_s"], "beats": beats}


def build(script, words):
    R = ref(script["reference"])
    sc, wb = script["scenes"], words["beats"]
    end = s2f(wb[-1]["end_s"] + 0.3)
    beats = [
        {
            "i": i,
            "slot": s["slot"],
            "people": s["people"],
            "start_f": 0 if i == 0 else s2f(b["start_s"]),
            "end_f": s2f(wb[i + 1]["start_s"]) if i + 1 < len(wb) else end,
        }
        for i, (s, b) in enumerate(zip(sc, wb))
    ]
    for b in beats:
        b["start_s"], b["end_s"] = round(b["start_f"] / FPS, 3), round(b["end_f"] / FPS, 3)
    edits = [0] + [b["start_f"] for b, s in zip(beats, sc) if b["i"] and s.get("edit_in", "none") != "none"]
    whips = {}
    for b, s in zip(beats, sc):  # a camera key with move 'whip' is a whip-pan edit ending on its word
        for c in s.get("camera", []):
            if c["move"] == "whip" and c["at"] != "start":
                f = s2f(wtime(wb[b["i"]]["words"], c["at"], 0))
                whips[f] = True
                edits.append(f)
    edits = sorted(set(edits)) + [end]
    shots = []
    for n, (a, z) in enumerate(itertools.pairwise(edits)):
        bi = max(b["i"] for b in beats if b["start_f"] <= a)
        kind = "none" if n == 0 else "whip" if a in whips else sc[bi].get("edit_in", "cut")
        keys = []
        for b in beats:
            if not (a <= b["start_f"] < z):
                continue
            for c in sc[b["i"]].get("camera", []):
                f = b["start_f"] if c["at"] == "start" else s2f(wtime(wb[b["i"]]["words"], c["at"], 0))
                if not a <= f < z:
                    continue
                keys.append({"f": f, "shot": c["shot"], "move": c["move"], "on": c["on"], "scale": SCALE[c["shot"]], "beat": b["i"]})
        keys.sort(key=lambda k: k["f"])
        if not keys or keys[0]["f"] > a:
            keys.insert(
                0, {"f": a, "shot": keys[0]["shot"] if keys else "MS", "move": "creep", "on": "-", "scale": keys[0]["scale"] if keys else 1.15, "beat": bi}
            )
        out = []
        for k in keys:  # each key is the END of a move of 0.6-1.5 s that started before it
            if out:
                lead = min(s2f(1.5), max(s2f(0.6), (k["f"] - out[-1]["f"]) // 2))
                start = max(out[-1]["f"], k["f"] - lead)
                if start > out[-1]["f"]:
                    out.append({**out[-1], "f": start, "move": "creep", "scale": round(out[-1]["scale"] * (1 + 0.01 * (start - out[-1]["f"]) / FPS), 3)})
                k = {**k, "ease": {"peak_frac": PROFILES["camera"]["velocity_peak_frac"]}}
            out.append(k)
        out.append({**out[-1], "f": z, "move": "creep", "scale": round(out[-1]["scale"] * (1 + 0.01 * (z - out[-1]["f"]) / FPS), 3)})
        shots.append(
            {
                "id": f"s{n + 1:02d}",
                "beat": bi,
                "start_f": a,
                "end_f": z,
                "set": sc[bi]["set"],
                "light": sc[bi]["light"],
                "shot": out[0]["shot"],
                "move": "travel",
                "transition_in": {"kind": kind, "frames": EDIT_FR.get(kind, 0)},
                "camera_keys": out,
            }
        )
    caps = []
    for b in wb:
        cur = []
        for w in b["words"]:
            cur.append(w)
            if len(cur) == 2 or re.search(r"[,.!?;:]$", w["w"]) or len(w["w"]) > 9:
                caps.append(cur)
                cur = []
        if cur:
            caps.append(cur)
    captions = []
    for c, nxt in zip(caps, caps[1:] + [None]):
        captions.append(
            {
                "start_f": s2f(c[0]["s"]),
                "end_f": s2f(nxt[0]["s"]) if nxt else end,
                "style": "shadow_lower",
                "words": [{"w": x["w"], "start_f": s2f(x["s"]), "end_f": s2f(x["e"])} for x in c],
            }
        )
    ovs, acting, sfx = [], [], []
    for b, s in zip(beats, sc):
        ws = wb[b["i"]]["words"]
        for k, o in enumerate(s.get("overlays", [])):
            f = b["start_f"] if o["at"] == "start" else s2f(wtime(ws, o["at"], 0))
            ovs.append(
                {
                    "id": f"o{b['i'] + 1:02d}_{k}",
                    "kind": o["kind"],
                    "beat": b["i"],
                    "enter_f": f,
                    "enter_frames": PROFILES["animation"][f"{o['kind']}_enter_frames"],
                    "exit_f": b["end_f"],
                    "region": "near_target" if o["kind"] == "label" else "upper",
                    **{x: o[x] for x in ("text", "arrow", "target", "speaker") if x in o},
                }
            )
        for a in s.get("acting", []):
            acting.append(
                {
                    "who": a["who"],
                    "f": b["start_f"] if a["at"] == "start" else s2f(wtime(ws, a["at"], 0)),
                    "pose": a["pose"],
                    "expression": a["expression"],
                    "beat": b["i"],
                }
            )
        for at, name in s.get("sfx", []):
            sfx.append({"f": b["start_f"] if at == "start" else s2f(wtime(ws, at, 0)), "name": name, "gain_db": -10, "beat": b["i"]})
        if s.get("edit_in") == "dissolve":
            sfx.append({"f": max(0, b["start_f"] - 2), "name": "whoosh", "gain_db": -18, "beat": b["i"], "auto": True})
    bed = -R["bed_under_voice_db"]
    music = [{"f": 0, "cue": "bed_start", "gain_db": bed, "duck_under_voice_db": R["bed_under_voice_db"]}]
    for b in beats:
        cue = {"cliff": ("drop", -3), "reveal": ("lift", 2), "explain": ("lift", 2), "callback": ("resolve", 2)}.get(b["slot"])
        if cue and music[-1]["cue"] != cue[0]:
            music.append({"f": b["start_f"], "cue": cue[0], "gain_db": bed + cue[1]})
    total = end + s2f(PROFILES["channel"]["outro_seconds"])
    music.append({"f": end, "cue": "outro", "gain_db": bed + 2})
    return {
        "reference": R["id"],
        "fps": FPS,
        "frame": PROFILES["frame"],
        "duration_f": total,
        "duration_s": round(total / FPS, 3),
        "voice_source": words["source"],
        "beats": beats,
        "captions": captions,
        "shots": shots,
        "overlays": ovs,
        "acting": acting,
        "sfx": sorted(sfx, key=lambda x: x["f"]),
        "music": music,
        "mood": music_mood(script),
        "brand": {"handle": PROFILES["channel"]["corner_handle"]},
        "outro": outro_of(script, end, total),
    }


def music_mood(script):
    """the bed's mood from the STORY (spec 8.1): the script's mood word + what its scenes are about -> compose_bed.py mood"""
    t = " ".join([str(script.get("mood", ""))] + [str(x.get("visual", "")) + " " + str(x.get("line", "")) for x in script.get("scenes", [])]).lower()
    m = str(script.get("mood", "")).lower()
    for mood, words in (
        ("tense", ("tense", "heist", "robber", "thief", "chase", "danger", "threat", "crisis", "chor", "daku")),
        ("mystery", ("mystery", "eerie", "secret", "strange", "grave", "ghost", "rahasya")),
        ("dramatic", ("dramatic", "storm", "disaster", "war", "loss", "tragic")),
        ("calm", ("calm", "heartwarming", "gentle", "wholesome", "peaceful")),
    ):
        if any(w in m for w in words):
            return mood
    for mood, words in (
        ("tense", ("robber", "thief", "heist", "masked", "chor", "daku")),
        ("mystery", ("grave", "ghost", "secret")),
        ("dramatic", ("storm", "shipwreck", "flood")),
    ):
        if sum(t.count(w) for w in words) >= 2:
            return mood
    return "upbeat"


def outro_of(script, start, total):
    """the end card: the story's own comment question (script.comment_hook) + like/follow + the outrichguy.com card"""
    hook = (script.get("comment_hook") or "").strip() or fallback_hook(script)
    return {
        "start_f": start,
        "end_f": total,
        "caption": PROFILES["channel"]["outro_caption"],
        "hook": hook,
        "spoken": hook if len(hook.split()) > 7 else f"{hook} {PROFILES['channel']['outro_spoken']}",
    }  # fits the 4 s card


def fallback_hook(script):
    """only when a model left comment_hook out: a question built from this story's title (never one stock line)"""
    t = (script.get("title") or "").strip().rstrip(".?!")
    return f"{t}: would you have seen it coming?" if t else "Would you have seen that twist coming?"


if __name__ == "__main__":
    s = load(sys.argv[1])
    w = estimate_words(s) if sys.argv[2] == "--estimate" else load(sys.argv[2])
    tl = build(s, w)
    Path(sys.argv[3]).write_text(json.dumps(tl, ensure_ascii=False, indent=1), encoding="utf-8")
    d = [(x["end_f"] - x["start_f"]) / FPS for x in tl["shots"]]
    print(f"timeline {tl['duration_s']} s, {len(d)} shots (ASL {sum(d) / len(d):.2f} s), {len(tl['captions'])} captions -> {sys.argv[3]}")
