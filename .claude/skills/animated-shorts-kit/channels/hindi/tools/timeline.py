#!/usr/bin/env python3
"""Build the frame-accurate timeline (edit decision list) from a dressed script + voice word timings + the chosen
reference's rhythm. Deterministic: models decide WHAT happens, this decides WHEN, to the frame.

  python3 tools/timeline.py script.json words.json out/timeline.json
  (words.json from edge-tts WordBoundary or tools/voice_kokoro.py; without real timings use --estimate)

Rules (profiles.json reference + animation sections):
- shots: a new shot at every set, light, people, shot or move change, or when the running shot would pass the reference's
  median; then split anything longer than the reference max at a word start and merge anything shorter than its min.
  Cuts land on word starts. Transition = cut (R5 may whip into a 'mistake' beat, max = reference count).
- camera keys: start framing from the hint; push/drift/pull scale over the shot; a landing key on the beat's
  emphasis word when it falls inside the shot.
- captions: Roman caption words chunked 3-5 (never splitting a ₹ amount or a quote), shown from the first word's start
  to the next chunk; karaoke highlight per word (hi_card) or plain (hi_headline).
- overlays: enter on their word with the measured enter animation; leave with the shot cut (or at video end for
  disclaimer/banner); stacked cards take region top_1 / top_2.
- sfx on their word; music: bed from frame 0 at the reference level, ducked under the voice, cues on turn/crisis/moral.
- outro: 3 s after the last word + the reference's end hold.
"""

import itertools
import json
import re
import sys

from common import FPS, PROFILES, PUNCT, load, ref, s2f, tokens

SFX_GAIN = {
    "pop": -12,
    "whoosh": -14,
    "ding": -10,
    "tick": -14,
    "scribble": -14,
    "boom": -8,
    "sting": -8,
    "cash": -10,
    "crowd_laugh": -16,
    "thud": -10,
    "shutter": -14,
    "paper": -14,
    "step": -16,
}
REGION = {
    "card": "top",
    "pill": "top",
    "bubble": "top_bubble",
    "calendar": "top_right",
    "ledger": "top",
    "sticker": "upper_mid",
    "banner": "top",
    "disclaimer": "top_left",
    "headline": "top",
}
ENTER = {
    "card": "card_enter",
    "pill": "pill_enter",
    "bubble": "bubble_enter",
    "sticker": "sticker_enter",
    "headline": "headline_enter",
    "banner": "banner_enter",
    "ledger": "card_enter",
    "calendar": "card_enter",
    "disclaimer": "pill_enter",
}


def word_time(beat_words, at, default):
    if at == "start" or not at:
        return default
    w = at[5:].strip(PUNCT)
    for x in beat_words:
        if x["w"].strip(PUNCT) == w:
            return x["s"]
    raise SystemExit(f"anchor '{at}' not found in beat words {[x['w'] for x in beat_words]}")


def chunks(words, n_max):
    """Split timed caption words into chunks of <= n_max words, breaking after punctuation first (tokens such as
    '₹1,60,000' are never split). A lone trailing word joins the previous chunk when it fits."""
    out, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) == n_max or (re.search(r"[,.!?;:…]$", w["w"]) and len(cur) >= 2):
            out.append(cur)
            cur = []
    if cur:
        if out and len(cur) == 1 and len(out[-1]) < n_max:
            out[-1] += cur
        else:
            out.append(cur)
    return out


def build(script, words):
    R = ref(script["reference"])
    A = PROFILES["animation"]
    sc = script["scenes"]
    if len(words["beats"]) != len(sc):
        raise SystemExit("words.json beats ≠ script beats")
    wb = words["beats"]
    end_hold = 0.3
    story_end = s2f(wb[-1]["end_s"] + end_hold)
    beats = []
    for i, (s, b) in enumerate(zip(sc, wb)):
        st = 0 if i == 0 else s2f(b["start_s"])
        en = s2f(wb[i + 1]["start_s"]) if i + 1 < len(wb) else story_end
        beats.append({"i": i, "slot": s["slot"], "people": s["people"], "start_f": st, "end_f": en, "start_s": round(st / FPS, 3), "end_s": round(en / FPS, 3)})

    # ---- shots
    med, mn, mx = (s2f(R["shots"][k]) for k in ("median_s", "min_s", "max_s"))
    cuts = []  # (frame, beat index)
    run_start, key = 0, None
    for b, s in zip(beats, sc):
        k = (s["set"], s.get("shot"), s.get("move"), s["light"], tuple(s["people"]))
        if key is None:
            key = k
            cuts.append((0, 0))
            continue
        if k != key or b["start_f"] - run_start >= med:
            cuts.append((b["start_f"], b["i"]))
            run_start = b["start_f"]
        key = k
    word_starts = [(s2f(w["s"]), bi) for bi, b in enumerate(wb) for w in b["words"]]
    bounds = [c[0] for c in cuts] + [story_end]
    fixed = True
    while fixed:  # split too-long shots at the word start nearest their middle
        fixed = False
        for a, z in itertools.pairwise(bounds):
            if z - a > mx:
                mid = (a + z) // 2
                cand = [f for f, _ in word_starts if a + mn <= f <= z - mn]
                if cand:
                    bounds.append(min(cand, key=lambda f: abs(f - mid)))
                    bounds.sort()
                    fixed = True
                    break
    merged = [bounds[0]]  # merge too-short shots into the previous one
    for f in bounds[1:-1]:
        if f - merged[-1] >= mn:
            merged.append(f)
    if bounds[-1] - merged[-1] < mn and len(merged) > 1:
        merged.pop()
    merged.append(bounds[-1])
    bounds = merged

    def beat_at(f):
        return max(b["i"] for b in beats if b["start_f"] <= f)

    whips_left = R["transitions"].get("whip", 0)
    shots = []
    for n, (a, z) in enumerate(itertools.pairwise(bounds)):
        bi = beat_at(a)
        s = sc[bi]
        move = s.get("move", "drift")
        scale = {"push": (1.0, 1.06), "drift": (1.0, 1.03), "pull": (1.08, 1.0), "static": (1.0, 1.0)}.get(move, (1.0, 1.04))
        keys = [
            {"f": a, "shot": s.get("shot", "MS"), "scale": scale[0], "subject": (s["people"] or ["set"])[0]},
            {"f": z, "shot": s.get("shot", "MS"), "scale": scale[1], "subject": (s["people"] or ["set"])[0]},
        ]
        emph = [w for w in wb[bi]["words"] if w["w"].strip(PUNCT) == s["emphasis"].strip(PUNCT)]
        if emph and a < s2f(emph[0]["s"]) < z:
            fe = s2f(emph[0]["s"])
            keys.insert(
                1,
                {
                    "f": fe,
                    "shot": s.get("shot", "MS"),
                    "scale": round(scale[0] + (scale[1] - scale[0]) * 0.8, 3),
                    "subject": (s["people"] or ["set"])[0],
                    "on": "emphasis",
                },
            )
        trans = {"kind": "none", "frames": 0} if n == 0 else {"kind": "cut", "frames": 0}
        if n and whips_left and s["slot"] == "mistake" and a == beats[bi]["start_f"]:
            trans, whips_left = {"kind": "whip", "frames": 6}, whips_left - 1
        shots.append(
            {
                "id": f"s{n + 1:02d}",
                "beat": bi,
                "start_f": a,
                "end_f": z,
                "start_s": round(a / FPS, 3),
                "end_s": round(z / FPS, 3),
                "set": s["set"],
                "light": s["light"],
                "shot": s.get("shot", "MS"),
                "move": move,
                "transition_in": trans,
                "camera_keys": keys,
                "people": s["people"],
            }
        )

    def shot_end(f):
        return next(x["end_f"] for x in shots if x["start_f"] <= f < x["end_f"])

    # ---- captions
    _lo, hi = R["caption"]["words_per_chunk"]
    caps = []
    for b in wb:
        for ch in chunks(b["words"], hi):
            caps.append({"start_f": s2f(ch[0]["s"]), "words": [{"w": w["w"], "start_f": s2f(w["s"]), "end_f": s2f(w["e"])} for w in ch]})
    for c, nxt in zip(caps, caps[1:] + [None]):
        c["end_f"] = nxt["start_f"] if nxt else story_end
        c["style"] = R["caption"]["style"]
        c["crossfade_frames"] = R["caption"]["chunk_crossfade_frames"]
        c["highlight"] = R["caption"]["highlight"]
    caps[0]["start_f"] = 0
    short = lambda c: (c["end_f"] - c["start_f"]) / FPS < A["min_caption_chunk_s"]
    i = 0
    while i < len(caps):  # too-short chunks: join the next one, else the previous one, else borrow the next chunk's first word
        c = caps[i]
        if not short(c):
            i += 1
            continue
        nx, pv = (caps[i + 1] if i + 1 < len(caps) else None), (caps[i - 1] if i > 0 else None)
        if nx and len(c["words"]) + len(nx["words"]) <= hi:
            nx["words"] = c["words"] + nx["words"]
            nx["start_f"] = c["start_f"]
            caps.pop(i)
        elif pv and len(c["words"]) + len(pv["words"]) <= hi:
            pv["words"] += c["words"]
            pv["end_f"] = c["end_f"]
            caps.pop(i)
        elif nx and len(nx["words"]) > 1:
            w = nx["words"].pop(0)
            c["words"].append(w)
            c["end_f"] = nx["start_f"] = nx["words"][0]["start_f"]
        else:
            i += 1

    # ---- overlays, acting, sfx
    ovs, acting, sfx, stack = [], [], [], {}
    for bi, (s, b) in enumerate(zip(sc, wb)):
        bstart = beats[bi]["start_f"]
        for k, o in enumerate(s.get("overlays", [])):
            f = s2f(word_time(b["words"], o["at"], bstart / FPS)) if o["at"] != "start" else bstart
            if o.get("until") == "video_end" or o["kind"] in ("disclaimer", "banner"):
                ex = story_end
            else:
                ex = shot_end(min(beats[bi]["end_f"] - 1, story_end - 1))
            region = REGION[o["kind"]]
            if o["kind"] == "card":
                live = [x for x in stack.get("card", []) if x["exit_f"] > f]
                region = "top_2" if live else "top_1"
                stack["card"] = live + [None]
            an = A[ENTER[o["kind"]]]
            item = {
                "id": f"o{bi + 1:02d}_{k}",
                "kind": o["kind"],
                "beat": bi,
                "enter_f": f,
                "enter_frames": an["frames"],
                "enter_scale": an.get("scale_keys"),
                "exit_f": ex,
                "exit": "cut" if ex != story_end else "end",
                "region": region,
                **{x: o[x] for x in ("head", "value", "tone", "text", "speaker", "label", "title", "pre", "sub", "color", "count_from") if x in o},
            }
            if o["kind"] == "ledger":
                item["rows"] = [
                    {
                        "label": r[0],
                        "value": r[1],
                        "write_f": s2f(word_time(b["words"], r[2], bstart / FPS)) if len(r) == 3 else f,
                        "write_frames": A["ledger_row_write"]["frames"],
                    }
                    for r in o["rows"]
                ]
            if o["kind"] == "card":
                stack["card"][-1] = item
            ovs.append(item)
        for a in s.get("acting", []):
            acting.append(
                {
                    "who": a["who"],
                    "f": s2f(word_time(b["words"], a["at"], bstart / FPS)) if a["at"] != "start" else bstart,
                    "pose": a["pose"],
                    "expression": a["expression"],
                    "beat": bi,
                }
            )
        for at, name in s.get("sfx", []):
            f = s2f(word_time(b["words"], at, bstart / FPS)) if at != "start" else bstart
            sfx.append({"f": f, "name": name, "gain_db": SFX_GAIN.get(name, -12), "beat": bi})
    for sh in shots[1:]:
        if sc[sh["beat"]]["set"] != sc[shots[shots.index(sh) - 1]["beat"]]["set"] and not any(x["f"] == sh["start_f"] and x["name"] == "whoosh" for x in sfx):
            sfx.append({"f": sh["start_f"], "name": "whoosh", "gain_db": SFX_GAIN["whoosh"] - 4, "beat": sh["beat"], "auto": True})
    sfx.sort(key=lambda x: x["f"])

    # ---- music
    bed = -R["bed_under_voice_db"]
    music = [{"f": 0, "cue": "bed_start", "gain_db": bed, "duck_under_voice_db": R["bed_under_voice_db"]}]
    for b in beats:
        if b["slot"] == "turn":
            music.append({"f": b["start_f"], "cue": "accent", "gain_db": bed + 3})
        if b["slot"] in ("mistake", "crisis") and "dusk" in R["light"]:
            music.append({"f": b["start_f"], "cue": "drop", "gain_db": bed - 4})
        if b["slot"] in ("insight", "revenue") and "dusk" in R["light"]:
            music.append({"f": b["start_f"], "cue": "lift", "gain_db": bed})
        if b["slot"] == "moral":
            music.append({"f": b["start_f"], "cue": "resolve", "gain_db": bed + 2})
    music = [m for k, m in enumerate(music) if k == 0 or m["cue"] != music[k - 1]["cue"]]
    outro_f = s2f(PROFILES["channel"]["outro_seconds"])
    music.append({"f": story_end, "cue": "outro", "gain_db": bed + 2})
    total = story_end + outro_f
    return {
        "reference": R["id"],
        "family": R["family"],
        "fps": FPS,
        "frame": PROFILES["frame"],
        "duration_f": total,
        "duration_s": round(total / FPS, 3),
        "voice_source": words["source"],
        "beats": beats,
        "captions": caps,
        "shots": shots,
        "overlays": ovs,
        "acting": acting,
        "sfx": sfx,
        "music": music,
        "mood": music_mood(script),
        "brand": {"handle": PROFILES["channel"]["corner_handle"], "position": PROFILES["channel"]["corner_position"]},
        "outro": outro_of(script, story_end, total),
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
    """the end card: the story's own comment question (Roman on screen, Devanagari for the voice) + like/follow + outrichguy.com"""
    hook = (script.get("comment_hook") or "").strip() or fallback_hook(script)
    said = (script.get("comment_hook_devanagari") or "").strip()
    return {
        "start_f": start,
        "end_f": total,
        "caption": PROFILES["channel"]["outro_caption"],
        "hook": hook,
        "spoken": said if len(said.split()) > 6 else (said + " " if said else "") + PROFILES["channel"]["outro_spoken_devanagari"],
    }  # fits the 4 s card


def fallback_hook(script):
    """only when a model left comment_hook out: a question from this story's title (never one stock line)"""
    t = (script.get("title") or "").split("|")[0].strip().rstrip(".?!")
    return f"{t}: aap hote toh kya karte?" if t else "Aap hote toh kya karte?"


def estimate_words(script):
    """No voice yet: spread the caption words at the reference pace (marked 'estimate')."""
    wps = ref(script["reference"])["words_per_second"]
    t, beats = 0.0, []
    for i, s in enumerate(script["scenes"]):
        cap = tokens(s["caption"])
        ws = []
        for w in cap:
            d = max(0.18, (len(w) + 2) / 6.5 / wps * 1.0)
            ws.append({"w": w, "s": round(t, 3), "e": round(t + d, 3)})
            t += d
        beats.append({"i": i, "start_s": ws[0]["s"], "end_s": round(t, 3), "words": ws})
        t += min(0.3, 0.12 + s.get("pause_after_s", 0))
    total = sum(len(b["words"]) for b in beats) / wps
    k = total / beats[-1]["end_s"]
    for b in beats:
        b["start_s"], b["end_s"] = round(b["start_s"] * k, 3), round(b["end_s"] * k, 3)
        for w in b["words"]:
            w["s"], w["e"] = round(w["s"] * k, 3), round(w["e"] * k, 3)
    return {"source": "estimate", "duration_s": beats[-1]["end_s"], "beats": beats}


if __name__ == "__main__":
    script = load(sys.argv[1])
    words = estimate_words(script) if sys.argv[2] == "--estimate" else load(sys.argv[2])
    tl = build(script, words)
    with open(sys.argv[3], "w", encoding="utf-8") as fh:
        json.dump(tl, fh, ensure_ascii=False, indent=1)
    d = [(x["end_f"] - x["start_f"]) / FPS for x in tl["shots"]]
    print(
        f"timeline {tl['duration_s']} s, {len(tl['shots'])} shots (median {sorted(d)[len(d) // 2]:.2f} s), "
        f"{len(tl['captions'])} caption chunks, {len(tl['overlays'])} overlays, {len(tl['sfx'])} sfx -> {sys.argv[3]}"
    )
