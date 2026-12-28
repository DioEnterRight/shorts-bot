"""The strict film judge for rough, mid and final (owner, 26 December 2026: "a great judger who judges rough, mid, final very properly ... the final should have no problems").

A stage is drawn once and read once, but whole: every second as MOTION (10 pictures a second), two big pictures of every second, and close series where something in the picture jumps
(a turning head, a hand, a popping thing: found by code). All parts are read at the same time by separate calls, a second look checks every named fault on its own close series.
What stays is ONE weak list per film, <out>/weak_list.json. It goes from stage to stage: every open fault is asked again by name, with a picture from before and one from now.
A film is final only when nothing is open. Open = a viewer can notice it on a phone, at first sight or when watching closely. What shows only in a stopped frame is "small": it is listed, repaired
when it is cheap, and does not block. Camera and taste are ideas and never block.

  python -m pipeline.film_judge look  <film.mp4> --stage rough|mid|final --out <folder> [--ep <episode>]     the one full reading of a stage (exit 0 = weak list empty)
  python -m pipeline.film_judge again <film.mp4 or folder of t<seconds>.jpg> --out <folder> [--ep <episode>]   after a repair: only the seconds round the open faults (stills: only the faults themselves)
  python -m pipeline.film_judge list  --out <folder>                                                          what is open (exit 0 = nothing)
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import json
import math
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from pipeline import intended, maker_talk, story_craft

STAGES = ("rough", "mid", "final")
FPS, COLS, ROWS = 10, 9, 2                # the motion sheets: one covers 1.8 seconds
PART = 5.0                                # seconds one call reads: three motion sheets with the overlap
LANES = 5
HOLDS = 32                                # so many things without a measured hold are asked in one reading
MODEL = "opus"
KINDS = {
    "see-through": "a head, body, cloth or thing that should be solid shows what is behind or inside it, or two faces or drawings of it at once, even in one single frame (look at every turn of a head)",
    "clipping": "one solid thing goes through another: hair, hat, arm, cloth, furniture, a wall, the floor, the camera inside something; a foot or hand that moves past a leg, rail or edge and is before it in one picture and behind it in the next",
    "hands": "a hand of the wrong shape for what it does (a boot or a lump where fingers should hold, clap or point; count the fingers you see), a hand that holds nothing, misses the thing or has come off the arm",
    "body": "a broken or twisted body, a limb that jumps, is missing, doubled or much too long, a face that slides off its head, eyes looking away from what the person acts on",
    "cut-off": "the person or thing the line is about is cut by the edge of the picture or hidden, so that a viewer misses the action",
    "floating": "a thing or a foot hangs in the air, stands in nothing, slides on the ground, or has no contact with what carries it",
    "flicker": "something pops in or out, blinks, jumps or changes shape, size, colour or place without a reason",
    "light": "light or shadow that is wrong for the place or changes without a reason, a face too dark to read, burnt-out white",
    "caption": "a caption that cannot be read, is cut off, hides a face or hides the one thing the line is about while it happens (one of several labels or things of the same kind is fine), or shows other words than the line",
    "sound": "a sound with no cause in the picture at that time, or a visible hit, step or fall whose sound comes clearly at another time",
    "story": "the picture contradicts the spoken line, the thing the line is about never happens or is never seen, or a thing, dress, hand or place differs from the shot before without a reason",
    "unfinished": "a bare, blocky or placeholder thing, a missing texture, an empty hole in the set, a visible edge of the world",
}
STYLE = """What is NORMAL here and no fault: drawn dolls with big heads, dark outlines, thin black line arms and legs, small simple hands, no nose; motion blur while something moves fast; a hard cut from one
picture to the next; captions that change word by word at one fixed height; now and then a look into the camera; a blink or a quick change of the face; somebody or something
in front hiding part of who stands behind (two heads that overlap are one before the other, not see-through); arms that lie as lines over the body; a tag, print or
mark that the story put on somebody; a mouth that moves a little while the narrator speaks; a person leaving or entering at the edge while another one carries the line."""
ROUGH = " This is the ROUGH: small picture, simple light, no motion blur. Do not name coarse pixels, missing blur or unpolished light; name everything else."
ASK = """You are the last strict judge of a short animated film before it is shown. The owner wants NO fault in it. You read only {span} of the {stage} now; others read the rest. This part is read once: what you do not
name now stays in the film, so name every fault, small and short ones too, also one that is there for a single frame.{rough}
The pictures: motion*.jpg = ten frames a second, read left to right, top to bottom, the time in seconds stands on each. Go through them frame by frame and compare each with the one before: heads (turning!), faces, hands,
things that are held, feet, edges. big*.jpg = larger frames, three in two seconds: look at hands, contacts, materials, captions. close*.jpg = places where code saw something jump: say what happens there, if it is a fault.
{style}
Kinds of faults:
{kinds}
other: anything else that a viewer would notice as wrong. Think for yourself.
{story}
Open every picture. Reply with ONLY JSON:
{{"faults": [{{"from": <second>, "to": <second>, "kind": "<kind>", "who": "<person or thing>", "where": "<place in the picture: upper left ...>", "what": "<what is wrong, up to 25 words>", "fix": "<the change that repairs it, up to 20 words>"}}],
 "ideas": ["<camera, taste or a better idea, up to 15 words; never a fault>"]}}
Name what is wrong for somebody who watches the film and knows nothing of its making. One fault = one entry, also when it lasts through the part; do not split it into several kinds. A place that is fine needs no word.
No fault at all = an empty list."""
# One reading found 14 of 22 known faults of the English mid (26 December 2026). What it missed is the list of a second reader, whose parts lie half a part further, so that no moment is only at an edge.
SECOND = """
Another judge reads the same seconds in general. You are the second one and go through EVERY picture with this list, one point after the other:
1 gesture and word: does the body do what is said just then (quiet = a finger at the lips, cutting = something is cut)? A thing that the line names must be seen, with its print or label.
2 who speaks: only for words in quotation marks (the rest is the narrator, whom nobody sees): is that person in the picture, and does nobody else move the mouth?
3 shadows: if people or things in this very light throw one, the others do too, in the same direction; no shadow lies there without its owner. (A place where no person throws a shadow is a choice of style.)
4 head and hair: compare head, hair, hat and face of each person from frame to frame: do they jump, flip, change shape or side for one or two frames?
5 edges of the world: where floor, paving, wall, sky or a table ends: clean and meant, or a step, a bare plate, a seam, a mirrored copy?
6 hands: count the fingers of each hand that holds or shows something; are both hands of one person alike?
7 speed: does the camera move so fast that nobody can see what the line is about?
"""
ASK_FILM = """You are the last strict judge of a short animated film before it is shown. The owner wants NO fault in it. Here is the whole {stage}, one or more frames a second in order, the time in seconds stands on each. Others look
at single frames; you look at the WHOLE:{rough} does each picture show what its line says; do people keep their dress, face, size and place from shot to shot; do things that were there vanish or change; does the light of one place
stay; is the person who carries the line in the picture; are the heads, hair and hands of those who matter cut by one of the four edges while the camera rests or talks about them (go through every picture, and above all
the first and the very last one, which stay in the eye); does the end follow from the start.
{style}
{story}
Reply with ONLY JSON in this form, and only real faults that a viewer would notice:
{{"faults": [{{"from": <second>, "to": <second>, "kind": "story|light|cut-off|flicker|unfinished|other", "who": "<person or thing>", "where": "<place in the picture>", "what": "<up to 25 words>", "fix": "<up to 20 words>"}}], "ideas": ["<up to 15 words>"]}}"""
ASK_EDGES = """You check ONE thing in a short animated film, nothing else: the four edges of the picture. {n} pictures in order, the time in seconds stands on each.
{style}
{story}
Go through every picture. Whose head or hair, face or acting hand is cut by an edge? Name it when it is somebody the line is about, who speaks, or who acts, and it lasts half a second or longer, or when it is
the first or the very last picture. A person who walks in or out, somebody in the background and the feet are fine.
Reply with ONLY JSON: {{"pictures": [{{"t": <second>, "cut": "<who and what, or nothing>"}} for EVERY picture], "faults": [{{"from": <second>, "to": <second>, "kind": "cut-off", "who": "<person>", "where": "<edge>", "what": "<up to 25 words>", "fix": "<up to 20 words>"}}]}}"""
ASK_HOLDS = """You check ONE thing in a short animated film, nothing else: what holds the things up. Each file shows one thing in its seconds, the time stands on each picture. {ring}Code measured that this thing stands still, that
no hand is near it and that nothing it knows is right under it. Code cannot see ropes, chains, hooks, glass, brackets or walls, so many of these things are fine. You can see them.
{style}
{story}
For every row find the thing and follow its edges: below, above, both sides. A rope, shelf or table somewhere near does not hold it: it must really touch the thing.
holds: in a few words what you SEE touching and holding it (rope, hook, wall, glass shelf, ground, another thing, or it flies by nature: bird, balloon, smoke, lamp light) | nothing = you see the thing, and open air all round it, or a gap
between it and what should hold it | unsure = the thing or its edge is hidden, cut off or too small to tell. Never answer with what must be there, only with what is there.
{rows}
Open every picture. Reply with ONLY JSON: {{"<id>": {{"thing": "<what it is, with its colour, 2 to 5 words>", "place": "<where in the picture>", "holds": "<words, nothing or unsure>", "why": "<what is at its lower and upper edge, up to 20 words>"}}, ...}}"""
ASK_CHECK = """Someone named faults in a short animated film. Look at each one again, on its own picture: the frames round the moment, the time in seconds stands on each, the last picture in the row is the largest view.
{style}
Per fault say
says: real = it is there; no = the pictures clearly show that it is not there, or it is normal in this style, or only a wish for another staging; unsure = these pictures do not settle it.
noticed: who sees it while the film runs at normal speed on a phone? anyone = a normal viewer at first sight; careful = somebody who watches closely or a second time (a head, face or hand that is wrong for three
frames or more is at least this); frame = only in a stopped picture (a tiny detail, one frame of a small thing, something that motion hides).
Clipping is a no only if one simply stands before the other in every picture; a limb that swings through the place where a leg, rail or edge stands is real.
Be neither kind nor picky. Do not repeat a fault that you cannot see.
{rows}
Open every picture. Reply with ONLY JSON: {{"<id>": {{"says": "real|no|unsure", "noticed": "anyone|careful|frame", "what": "<what you see there, up to 20 words>"}}, ...}}"""
ASK_GONE = """These faults were found in an earlier version of a short animated film and should be repaired now. Each picture shows BEFORE in the upper row and NOW in the lower row, at the same times.
{style}
gone = the fault is not there any more and nothing new is broken at that place; still = it is there, also if it is weaker; unsure = the pictures do not show the place or the moment.
{rows}
Open every picture. Reply with ONLY JSON: {{"<id>": {{"says": "gone|still|unsure", "what": "<what you see now, up to 20 words>"}}, ...}}"""


CLOSED = (      # the free reader: one picture sheet, small questions
    ("see-through", "Does any head, body or thing show another picture through it, or two faces at once?"), ("hands", "Is any hand a shapeless lump, missing, or away from the thing it should hold?"),
    ("body", "Is any arm, leg, head or body broken, doubled, missing or much too long?"), ("clipping", "Does any solid thing go through another solid thing, or the camera through something?"),
    ("cut-off", "Is the head or the hands of the main person cut off by the picture's edge for several frames in a row?"), ("floating", "Does any thing or foot hang in the air without support?"),
    ("flicker", "Does anything pop in or out, or change its shape, colour or place from one frame to the next?"), ("caption", "Is any caption unreadable, cut, or in front of a face?"),
    ("unfinished", "Is there an empty hole, a bare placeholder or a visible end of the world?"))


FREE_ASKS = {      # a sentence that stands only in this question -> what the free reader is asked per picture
    "You see them for the first time": 'What happens in these frames, and does something look like a mistake of the film? {"happens": "<15 words>", "looks": "right|mistake|unsure", "what": "<10 words or empty>"}',
    "Look with the explanation in mind": 'Something looks strange here, the maker explains: {row}\nCan you really see that in the frames? {"sees": "yes|no|unsure", "what": "<10 words>"}',
    "is it nothing but the wanted thing": 'Somebody named a fault, but the script wants something strange here: {row}\nIs the fault exactly the wanted thing, on that very person or thing? {"says": "meant|fault|unsure", "what": "<10 words>"}',
    "what holds the things up": 'What holds this thing up? {row}\nLook at its lower and upper edge. {"thing": "<what it is, with colour>", "place": "<where>", "holds": "<what you see touching and holding it, or nothing, or unsure>", "why": "<10 words>"}',
    "Does a viewer see it, and see that it is meant": 'The script wants this: {row}\nIs it there, and clearly meant? {"says": "clear|unclear|missing", "what": "<10 words>"}',
}


def ask_free(prompt: str, files: list) -> dict:
    """The stand-in when Claude cannot answer: a free vision model gets one picture at a time and closed questions, never the long page. It is weaker: every yes stays on the list until somebody
    calls it gone, and a stage it read is marked "free"."""
    from pipeline import director
    from pipeline.judge_quality import _parse

    def small_ask(text, f):
        for turn in (0, 1):
            j = _parse(director.ask_free(text + "\nReply with ONLY JSON.", [str(f)]))
            if isinstance(j, dict) and j:
                return j
        raise RuntimeError("the free reader gave no answer that can be read")
    head = "Frames of an animated film with drawn dolls (big heads, line arms, small simple hands are normal). The time in seconds stands above each frame.\n" + maker_talk.examples()
    other = next(((mark, q) for mark, q in FREE_ASKS.items() if mark in prompt), None)
    if other:      # fresh eyes, "is it meant", "does one see it": the same small way, one picture and one question
        out = {}
        for i, name, row in re.findall(r"^([FHi]\d+) \(([^,)]+)(.*(?:\n  wanted: .*)*)", prompt, re.M):
            f = next((x for x in files if Path(x).name == name), None)
            if f:
                out[i] = small_ask(head + other[1].replace("{row}", row.strip(" ,):")), f)
        return out
    rows = dict(re.findall(r"^(F\d+) \((.*)$", prompt, re.M))
    if rows:      # the second look, or gone / still: one fault, one picture
        gone = "BEFORE" in prompt
        out = {}
        for i, row in rows.items():
            f = next((x for x in files if Path(x).name.startswith(f"{i}.") or Path(x).name.startswith(f"{i}_")), None)
            if f:
                out[i] = small_ask(head + (f"Upper row BEFORE, lower row NOW. The fault was: {row}\nIs it gone in the lower row? {{\"says\": \"gone|still|unsure\", \"what\": \"<10 words>\"}}" if gone else
                                           f"Somebody named this fault: {row}\nDo you see it? {{\"says\": \"real|no|unsure\", \"noticed\": \"anyone|careful|frame\", \"what\": \"<10 words>\"}}"), f)
        return out
    form = '{"<number>": {"answer": "yes|no", "from": <second>, "to": <second>, "who": "<person or thing>", "where": "<place in the picture>", "what": "<what is wrong, 15 words>"}}'
    faults = []
    for f in files:
        j = small_ask(head + "\n".join(f"{n}. {q}" for n, (_, q) in enumerate(CLOSED, 1)) + f"\nAnswer every number, look at each frame: {form}", f)
        if len(j) < len(CLOSED) - 1:
            raise RuntimeError("the free reader left questions open")
        for n, (kind, _) in enumerate(CLOSED, 1):
            a = j.get(str(n)) or {}
            if isinstance(a, dict) and str(a.get("answer", "")).strip().lower().startswith("y"):
                faults.append({**a, "kind": kind})
    return {"faults": faults, "ideas": []}


READ_BY: set[str] = set()


def ask(prompt: str, files: list) -> dict:
    """Claude; when it cannot answer, the free reader with its small questions."""
    try:
        j = ask_claude(prompt, files)
        READ_BY.add("claude")
        return j
    except Exception as e:  # noqa: BLE001
        print(f"film judge: Claude gave no answer ({str(e)[:120]}), the free reader looks")
        j = ask_free(prompt, files)
        READ_BY.add("free")
        return j


def ask_claude(prompt: str, files: list) -> dict:
    """One Opus call that opens the pictures. No answer raises: silence is never a pass."""
    from pipeline import brain
    from pipeline.judge_quality import _parse

    files = [str(f) for f in files]
    raw = brain._call_claude(prompt + "\n\nOpen each with the Read tool, several in one turn:\n" + "\n".join(files), "Read", len(files) + 12, None, str(Path(files[0]).parent), 1500, MODEL, None)
    j = _parse(raw)
    if not isinstance(j, dict) or not j:
        raise RuntimeError("the judge gave no answer that can be read")
    return j


def every(one, jobs: list) -> list:
    """All jobs at once, each to its end. (ex.map throws the waiting ones away when the first one raises: a skill's reader then got 5 to 7 of 20 questions a turn.)"""
    with cf.ThreadPoolExecutor(LANES) as ex:
        fs = [ex.submit(one, j) for j in jobs]
    return [f.result() for f in fs]


def about(j: dict, f: dict) -> dict:
    """The answer about one fault; a bare word instead of an object ({"F1": "real"}) is its "says"."""
    v = j.get(f["id"])
    return v if isinstance(v, dict) else {"says": str(v or "none")}


def run(*cmd: str) -> bytes:
    r = subprocess.run([str(c) for c in cmd], capture_output=True, check=False)
    if r.returncode:
        raise RuntimeError(f"{cmd[0]}: {r.stderr.decode('utf-8', 'replace')[-300:]}")
    return r.stdout


def length(film: Path) -> float:
    return float(run("ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "format=duration", "-of", "csv=p=0", film).decode().strip())


RATE = 30


def frames(film: Path) -> list[Path]:
    """Every picture of the film, taken out once (720 wide), into a folder of its own that look() removes."""
    to = Path(tempfile.mkdtemp(prefix="film_frames_"))
    run("ffmpeg", "-v", "error", "-y", "-i", film, "-vf", f"fps={RATE}:round=down,scale=720:-2", "-q:v", "3", to / "f%05d.jpg")
    return sorted(to.glob("f*.jpg"))


def small(p: Path, width: int) -> Image.Image:
    with Image.open(p) as im:
        im.draft("RGB", (width, round(im.height * width / im.width)))      # the decoder itself makes it smaller: fast
        return im.convert("RGB").resize((width, round(im.height * width / im.width)))


def sheet(pics: list[tuple[float, Image.Image]], cols: int, to: Path, names: tuple = ()) -> Path:
    ims = list(pics)
    w, h = max(i.width for _, i in ims), max(i.height for _, i in ims)
    rows = -(-len(ims) // cols)
    out, d = Image.new("RGB", (cols * (w + 4), rows * (h + 22)), "white"), None
    d = ImageDraw.Draw(out)
    font = ImageFont.load_default(16)
    for k, (t, i) in enumerate(ims):
        x, y = (k % cols) * (w + 4), (k // cols) * (h + 22)
        out.paste(i, (x, y + 20))
        d.text((x + 3, y + 1), (f"{names[k // cols]} " if names else "") + f"{t:.2f}", fill="black", font=font)
    out.save(to, quality=88)
    return to


def jumps(film: Path, dur: float, every: float = 2.5) -> list[dict]:
    """Where one place of the picture changes much more than just before and after: a turn, a pop, a flicker. -> [{t, box in parts of the picture}], the strongest first, a cut is none."""
    import numpy as np

    w, h, b = 90, 160, 10
    raw = np.frombuffer(run("ffmpeg", "-v", "error", "-i", film, "-vf", f"fps=30,scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "gray", "-"), dtype=np.uint8)
    f = raw[: len(raw) // (w * h) * w * h].reshape(-1, h, w).astype(np.float32)
    if len(f) < 9:
        return []
    d = np.abs(np.diff(f, axis=0)).reshape(len(f) - 1, h // b, b, w // b, b).mean(axis=(2, 4))
    whole = d.mean(axis=(1, 2))
    pad = np.pad(d, ((6, 6), (0, 0), (0, 0)), mode="edge")
    calm = np.median(np.stack([pad[i: i + len(d)] for i in range(13)]), axis=0)
    s = d - calm - 1.5 * whole[:, None, None]          # a camera move changes everything: only what jumps more than the rest counts
    s[:, 10:12] *= .4                                 # the captions change here at every word
    near_ = np.median(np.stack([np.pad(whole, 6, mode="edge")[i: i + len(d)] for i in range(13)]), axis=0)
    cut = whole > np.maximum(12, 3 * near_)
    for i in np.flatnonzero(cut):
        s[max(0, i - 1): i + 2] = 0
    out: list[dict] = []
    for k in np.argsort(s.max(axis=(1, 2)))[::-1]:
        v = float(s[k].max())
        if v < 5 or len(out) >= dur / every:
            break
        t = (k + 1) / 30
        if any(abs(t - o["t"]) < .35 for o in out):
            continue
        y, x = np.unravel_index(int(s[k].argmax()), s[k].shape)
        out.append({"t": round(float(t), 2), "x": round(float((x + .5) * b / w), 2), "y": round(float((y + .5) * b / h), 2), "size": round(v, 1)})
    return sorted(out, key=lambda o: o["t"])


def crop(p: Path, x: float, y: float, part: float = .5) -> Image.Image:
    im = Image.open(p).convert("RGB")
    w, h = int(im.width * part), int(im.height * part)
    a, b = int(min(max(0, x * im.width - w / 2), im.width - w)), int(min(max(0, y * im.height - h / 2), im.height - h))
    return im.crop((a, b, a + w, b + h))


def story_of(ep: Path | None, a: float = 0, b: float = 1e9) -> str:
    """What is said and heard between a and b, from the episode's own files."""
    if not ep:
        return ""
    load = lambda f: json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    j, tl = load(Path(ep) / "lines.json"), load(Path(ep) / "timeline.json")
    lines = j.get("lines", []) if isinstance(j, dict) else j
    span: dict = {}
    for w in tl.get("words") or []:
        x, y = span.get(w.get("line"), (w.get("t0", 0), 0))
        span[w.get("line")] = (min(x, w.get("t0", 0)), max(y, w.get("t1", 0)))
    out = [f"{span[n['id']][0]:.1f}-{span[n['id']][1]:.1f} s: \"{n.get('text', '')}\"" + (f" (planned: {str(n['picture'])[:200]})" if n.get("picture") else "") + story_craft.asked(n)
           for n in lines if n.get("id") in span and span[n["id"]][1] >= a and span[n["id"]][0] <= b]
    seen = load(Path(ep).resolve().parents[1] / "qc" / Path(ep).name / "watch.json") or []      # tools/stagecheck.mjs
    seen = [f"{w['t0']:.1f}-{w['t1']:.1f} s {w['who']}: {w['msg']}" for w in seen if w["t1"] >= a and w["t0"] <= b]
    ev = load(Path(ep) / "audio" / "events.json")
    ev = ev.get("events", ev.get("cues", [])) if isinstance(ev, dict) else ev
    heard = [f"{float(e.get('t', e.get('at', -1))):.2f} {e.get('event') or e.get('what') or e.get('sfx') or ''}" for e in ev if isinstance(e, dict) and e.get("kind") != "bed" and a <= float(e.get("t", e.get("at", -1))) <= b]
    return ("Code measured these places. Look there with care; it may be meant or harmless: " + "; ".join(seen) + "\n" if seen else "") + ("What is said (the plan is only there so that you understand the scene; another staging than planned is NO fault, viewers never see the plan):\n" + "\n".join(out) if out else "") + ("\nSounds placed at (second, name): " + "; ".join(heard) + ". Name a sound only when a viewer would hear it as wrong: a loud hit, step or snap with nothing in the picture that could make it, or more than .25 s beside it. Small rustles and foley of things just out of the picture are fine." if heard else "")


BANDS = (300, 400, 510, 630, 770, 920, 1080, 1270, 1480, 1720, 2000, 2320, 2700, 3150, 3700, 4400, 5300, 6400)      # the ear's bands in which words live


def covered(voice, sfx, words: list[dict], rate: int = 16000) -> list[tuple[float, dict]]:
    """How much of each word lies under a sound effect, band by band (a ring covers a word without being louder than the voice): 0..1."""
    import numpy as np

    n, hop = 512, rate // 100

    def bands(a):
        f = np.stack([a[i: i + n] * np.hanning(n) for i in range(0, max(1, len(a) - n), hop)])
        p, hz = np.abs(np.fft.rfft(f, axis=1)) ** 2, np.fft.rfftfreq(n, 1 / rate)
        return np.stack([p[:, (hz >= a) & (hz < b)].sum(axis=1) for a, b in zip(BANDS, BANDS[1:], strict=False)], axis=1)
    v, x, out = bands(voice), bands(sfx), []
    for w in words:
        i, j = int(w["t0"] * 100), int(w["t1"] * 100)
        a, b = v[i:j], x[i:j]
        if len(a) < 8 or len(b) < len(a):
            continue
        need = a > .03 * a.max(axis=0)
        out.append((float(np.mean([(b[:, k] > .5 * a[:, k])[need[:, k]].mean() if need[:, k].any() else 0 for k in range(a.shape[1])])), w))
    return out


SAME = str.maketrans("\u091f\u0920\u0921\u0922\u0923\u0925\u0927\u0916\u0918\u091b\u091d\u092b\u092d\u0936\u0937", "\u0924\u0924\u0926\u0926\u0928\u0924\u0926\u0915\u0917\u091a\u091c\u092a\u092c\u0938\u0938")


def bones(text: str) -> list[str]:
    """The consonants of each word: a small listener spells vowels, breath and hard sounds of Hindi as it likes; which word it was stays in the bones."""
    out = [re.sub(r"[^b-df-hj-np-tv-z\u0915-\u0939]", "", w.lower().translate(SAME)) or w.lower() for w in re.findall(r"[\w\u0900-\u097f]+", text)]
    return [w for w in out if w]


def heard(lang: str, files: list[Path]) -> list[str] | None:
    """The words a speech model on this PC hears in each file; None = there is no such model here."""
    py = os.environ.get("SZ_ASR_PYTHON", "D:/sz_sound1v/venv/Scripts/python.exe")
    if not Path(py).exists():
        return None
    job = files[0].with_name("heard.json")
    job.write_text(json.dumps({"lang": lang, "files": [str(f) for f in files]}), encoding="utf-8")
    try:      # the listener needs 1 GB of memory: on a full PC it would crawl for half an hour and slow everybody down
        r = subprocess.run([py, str(Path(__file__).resolve().parents[1] / "sz" / "ours" / "tools" / "heard.py"), str(job)], capture_output=True, text=True, encoding="utf-8", errors="replace", check=False,
                           timeout=480)
    except subprocess.TimeoutExpired:
        print("film judge: the listener took too long on this busy PC, the measure alone speaks")
        return None
    if r.returncode:
        print(f"film judge: no listener ({r.stderr.strip()[-160:]})")
        return None
    return json.loads(job.read_text(encoding="utf-8"))


def drowned(ep: Path | None, listen=heard) -> list[dict]:
    """Spoken words that a sound effect covers. Measured first (covered); then the same second is heard twice, the voice alone and the whole mix: a word that is there alone and gone in the mix = a fault."""
    st = Path(ep) / "audio" / "stems" if ep else None
    if not st or not all((st / f"{n}.wav").exists() for n in ("voice", "sfx")):
        return []
    import numpy as np

    wav = lambda n: np.frombuffer(run("ffmpeg", "-v", "error", "-i", st / f"{n}.wav", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"), dtype=np.int16).astype(np.float32)
    words = json.loads((Path(ep) / "timeline.json").read_text(encoding="utf-8")).get("words") or []
    groups: list[list[dict]] = []
    for c, w in covered(wav("voice"), wav("sfx"), words):
        if c < .35:
            continue
        w = dict(w, c=c)
        if groups and w["line"] == groups[-1][-1]["line"] and w["t0"] - groups[-1][-1]["t1"] < .3:
            groups[-1].append(w)
        else:
            groups.append([w])
    if not groups:
        return []
    said = None
    parts = [st / f"{n}.wav" for n in ("voice", "sfx", "music") if (st / f"{n}.wav").exists()]
    lang = json.loads((Path(ep) / "lines.json").read_text(encoding="utf-8")).get("lang", "en")
    with tempfile.TemporaryDirectory(prefix="heard_") as td:
        files = []
        for k, g in enumerate(groups):
            line = [w for w in words if w["line"] == g[0]["line"]]
            a, b = max(0, line[0]["t0"] - .25), line[-1]["t1"] + .3      # the whole line: a listener has the rest of the sentence too
            for name, use in (("voice", parts[:1]), ("mix", parts)):
                f = Path(td) / f"{k}_{name}.wav"
                run("ffmpeg", "-v", "error", "-y", *[x for p in use for x in ("-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", str(p))], "-filter_complex", f"amix=inputs={len(use)}:normalize=0", "-ac", "1", "-ar", "16000", f)
                files.append(f)
        said = listen(lang, files)
    out = []
    for k, g in enumerate(groups):
        alone, mix = (said[2 * k], said[2 * k + 1]) if said else ("", "")
        lost = [b for w in g for b in bones(w.get("w", "")) if b in bones(alone) and bones(mix).count(b) < bones(alone).count(b)]      # heard alone, gone in the mix
        if said and not lost or not said and max(w["c"] for w in g) < .7:
            continue
        out.append({"from": round(g[0]["t0"], 2), "to": round(g[-1]["t1"], 2), "kind": "sound", "who": "the words " + " ".join(w.get("w", "") for w in g), "where": "in the mix",
                    "what": "a sound effect lies over these words" + (f": alone one hears \"{alone}\", in the mix \"{mix}\"" if said else ""), "fix": "lower the effect there or let it end before the words"})
    return out


def near(a: dict, b: dict) -> bool:
    """The same fault, named twice: two readers often give it two kinds."""
    if a["from"] > b["to"] + .4 or b["from"] > a["to"] + .4 or a.get("thing", b.get("thing")) != b.get("thing", a.get("thing")):
        return False
    words = lambda f: set(re.findall(r"[a-z]{4,}", f"{f['who']} {f['where']} {f['what']}".lower()))
    both = len(words(a) & words(b))
    return both >= 5 or a["kind"] == b["kind"] and (both >= 2 or a["who"].lower() == b["who"].lower())


def clean(f: dict, dur: float) -> dict | None:
    try:
        a, b = sorted((float(f["from"]), float(f.get("to", f["from"]))))
        if not str(f.get("what", "")).strip():
            return None
        return {"from": round(min(max(0, a), dur), 2), "to": round(min(max(0, b), dur), 2), "kind": str(f.get("kind", "other")).strip().lower(), **{k: str(f.get(k, "")).strip() for k in ("who", "where", "what", "fix")}}
    except (KeyError, TypeError, ValueError):
        return None


def look_closer(film, faults: list[dict], tmp: Path, asker) -> None:
    """What the second look could not settle is looked at once more, alone and with twice as many pictures. Still not to be seen for sure = doubted: it is listed, it does not hold the film."""
    def one(f):
        ser = at(film, moments(f, 12), 460)
        if not ser:
            return
        p = sheet(ser, 6, tmp / f"{f['id']}.jpg")
        try:
            v = about(asker(ASK_CHECK.format(style=STYLE, rows=f"{f['id']} ({p.name}, {f['from']:.2f}-{f['to']:.2f} s, {f['kind']}, {f['who']}, {f['where']}): {f['what']}"), [p]), f)
        except Exception as e:  # noqa: BLE001 - no answer: it stays open
            print(f"film judge: no third look ({str(e)[:120]})")
            return
        f["third_look"] = str(v.get("says", "none")).lower()
        f["seen"] = str(v.get("what", "")) or f["seen"]
        if f["third_look"] == "no":
            f["second_look"] = "no"
        elif f["third_look"] == "unsure":
            f["status"] = "small"
    every(one, faults)


def excuse(film, faults: list[dict], rows: list[dict], tmp: Path, asker) -> None:
    """A fault that is nothing but what the script wants (intended.py) goes: kind and seconds are checked here, the person and the look by eye. No clear answer = it stays a fault."""
    def one(f):
        have = intended.for_fault(f, rows)
        ser = at(film, moments(f, 6), 620) if have else []
        if not ser:
            return
        p = sheet(ser, 3, tmp / f"{f['id']}_meant.jpg")
        said = f"{f['id']} ({p.name}, {f['from']:.2f}-{f['to']:.2f} s, {f['kind']}, {f['who']}, {f['where']}): {f['what']}\n  wanted: " + "\n  wanted: ".join(map(intended.row, have))
        try:
            v = about(asker(intended.ASK_MEANT.format(style=STYLE, rows=said), [p]), f)
        except Exception as e:  # noqa: BLE001 - no answer: it stays a fault
            print(f"film judge: not asked whether it is meant ({str(e)[:120]})")
            return
        f["meant"] = str(v.get("says", "none")).lower()
        if f["meant"] == "meant":
            f.update(second_look="no", seen=f"wanted by the script: {v.get('what', '')}")
    every(one, faults)


def fresh_eyes(film, faults: list[dict], ep: Path | None, tmp: Path, asker, told: bool = False) -> dict:
    """Somebody who knows neither the fault nor the maker's answer sees the moment with a second before and after it. told: with the maker's reason."""
    def one(f):
        ser = at(film, [round(max(0, f["from"] - 1 + (f["to"] - f["from"] + 2) * i / 11), 2) for i in range(12)], 460)
        p = sheet(ser, 6, tmp / f"{f['id']}_fresh.jpg")
        if told:
            return asker(maker_talk.ASK_TOLD.format(style=STYLE, rows=f"{f['id']} ({p.name}, {f['from']:.2f}-{f['to']:.2f} s, {f['who']}): {maker_talk.reason(f)}"), [p]).get(f["id"]) or {}
        said = " ".join(re.findall(r'"([^"]+)"', story_of(ep, f["from"] - 1, f["to"] + 1))[:3])
        return asker(maker_talk.ASK_VIEWER.format(style=STYLE, said=f"The voice says meanwhile: {said}" if said else "", rows=f"{f['id']} ({p.name})"), [p]).get(f["id"]) or {}
    return dict(zip([f["id"] for f in faults], every(one, faults), strict=True))


def not_shown(film, rows: list[dict], tmp: Path, asker) -> list[dict]:
    """What the script wants and nobody can see, or what looks like a mistake, is a fault too."""
    files, asked = [], []
    for e in rows:
        ser = at(film, [round(e["t0"] + (e["t1"] - e["t0"]) * (i + .5) / 8, 2) for i in range(8)], 460) if "t0" in e else []
        if ser:
            files.append(sheet(ser, 4, tmp / f"{e['id']}_wanted.jpg"))
            asked.append((e, files[-1].name))
    if not asked:
        return []
    try:
        j = asker(intended.ASK_SHOWN.format(style=STYLE, rows="\n".join(f"{e['id']} ({n}): {intended.row(e)}" for e, n in asked)), files)
    except Exception as x:  # noqa: BLE001 - nobody looked: listed below as a doubt
        print(f"film judge: nobody looked for what the script wants ({str(x)[:120]})")
        j = {}
    out = []
    for e, _ in asked:
        v = j.get(e["id"]) if isinstance(j.get(e["id"]), dict) else {}
        says = str(v.get("says", "none")).lower()
        if says != "clear":
            out.append({"from": e["t0"], "to": e["t1"], "kind": "story", "who": str(e["who"]), "where": "in the picture", "what": f"wanted by the script ({e['what']}): " + {"unclear": "looks like a mistake", "missing": "not to be seen"}.get(says, "nobody could say whether it is clear") + f". {v.get('what', '')}",
                        "fix": f"make it clearly meant: {e.get('looks') or intended.WHAT[e['what']][0]}", "second_look": "real" if says in ("unclear", "missing") else "unsure", "noticed": "careful", "seen": str(v.get("what", "")),
                        "status": "open" if says in ("unclear", "missing") else "small"})
    return out


def heavy(f: dict) -> bool:
    """A wrong head, hand or body, something see-through or cut off for a tenth of a second or longer is never small, whoever says that motion hides it."""
    return f["kind"] in ("see-through", "clipping", "hands", "body", "cut-off") and f["to"] - f["from"] >= .1 - 1e-6


def moments(f: dict, n: int = 8) -> list[float]:
    """The times to look at for a fault: its whole span, a short one with a frame before and after."""
    a, b = f["from"], f["to"]
    a, b = (a - .13, b + .13) if b - a < 1 else (a, b)
    return [round(max(0, a + (b - a) * i / (n - 1)), 2) for i in range(n)]


def at(source: Path | list, ts: list[float], width: int) -> list[tuple[float, Image.Image]]:
    """The pictures at these times: from frames(), or from a folder of stills named t<seconds>.jpg (the nearest within .1 s, each once)."""
    if isinstance(source, list):
        return [(t, small(source[min(len(source) - 1, max(0, round(t * RATE)))], width)) for t in ts] if source else []
    have = [(float(m[1]), p) for p in Path(source).glob("t*.jpg") if (m := re.fullmatch(r"t(\d+(?:\.\d+)?)", p.stem))]
    out: list = []
    for t in ts:
        got = min(have, key=lambda h: abs(h[0] - t), default=None)
        if got and abs(got[0] - t) <= .1 and got not in out:
            out.append(got)
    return [(t, small(p, width)) for t, p in out]


def look_again(film: list[Path], faults: list[dict], tmp: Path, asker) -> None:
    """Every named fault once more on its own close series. Only a clear no takes it off the list."""
    def one(group):
        files, rows = [], []
        for f in group:
            ser = at(film, moments(f, 6), 620)
            if ser:
                p = sheet(ser, 3, tmp / f"{f['id']}.jpg")
                files.append(p)
                rows.append(f"{f['id']} ({f['id']}.jpg, {f['from']:.2f}-{f['to']:.2f} s, {f['kind']}, {f['who']}, {f['where']}): {f['what']}")
        try:
            j = asker(ASK_CHECK.format(style=STYLE, rows="\n".join(rows)), files) if files else {}
        except Exception as e:  # noqa: BLE001 - no second look: the fault stays
            print(f"film judge: no second look ({str(e)[:120]})")
            j = {}
        for f in group:
            v = about(j, f)
            f["second_look"] = str(v.get("says", "none")).lower()
            f["seen"] = str(v.get("what", ""))
            f["noticed"] = str(v.get("noticed", "")).lower()
            f["status"] = "small" if f["noticed"] == "frame" and not heavy(f) or f["kind"] == "sound" else "open"      # nobody hears a picture: a sound named by eye is a hint
    groups = [faults[i: i + 4] for i in range(0, len(faults), 4)]
    every(one, groups)


def held(film: list[Path], ep: Path | None, dur: float, tmp: Path, asker) -> list[dict]:
    """The things that code measured standing still in the air, each asked by name: what holds it? Only a clear "nothing" is a fault; a free look at the whole film names the big ones and misses the small ones."""
    rows = [o for o in maker_talk.hanging(maker_talk.scene(ep)) if o["from"] < dur - .1] if ep else []
    if len(rows) > HOLDS:
        print(f"film judge: {len(rows)} things without a measured hold, the {HOLDS} longest are asked: " + ", ".join(o["name"] for o in rows[HOLDS:])[:300] + " are not")
    rows = [{**o, "id": f"H{i}"} for i, o in enumerate(rows[:HOLDS], 1)]

    def one(group):
        files, lines = [], []
        for o in group:
            ts = [round(o["from"] + (min(o["to"], dur) - o["from"]) * (i + .5) / 3, 2) for i in range(3)]
            big, near_ = at(film, ts, 620), []
            for k, (t, im) in enumerate(big):
                w = min(o["where"], key=lambda q: abs(q[0] - t), default=None)
                if w:
                    near_.append((t, crop(film[min(len(film) - 1, round(t * RATE))], w[1], w[2], .4).resize(im.size)))
                    x, y, r = w[1] * im.width, w[2] * im.height, im.width * .13
                    ImageDraw.Draw(im).ellipse((x - r, y - r, x + r, y + r), outline=(255, 0, 200), width=3)
            files.append(sheet(big + near_, 3, tmp / f"{o['id']}_holds.jpg"))
            lines.append(f"{o['id']} ({files[-1].name}, {o['from']:.1f}-{o['to']:.1f} s): the maker calls it \"{o['name']}\"" + (f", {o['many']} of them" if o["many"] > 1 else ""))
        ring = "The upper row shows the whole picture with a thin pink ring round the place (the ring is ours), the lower row the same place larger, without it. " if any(o["where"] for o in group) else ""
        for turn in (0, 1):
            try:
                j = asker(ASK_HOLDS.format(ring=ring, style=STYLE, story=story_of(ep, group[0]["from"], group[0]["to"]) if len(group) == 1 else "", rows="\n".join(lines)), files)
                if all(isinstance(j.get(o["id"]), dict) and str(j[o["id"]].get("holds", "")).strip() for o in group):
                    return j
                raise RuntimeError("a thing without an answer")
            except Exception as e:  # noqa: BLE001
                if turn:
                    raise
                print(f"film judge: asked again what holds the things ({str(e)[:120]})")
    out = []
    with cf.ThreadPoolExecutor(LANES) as ex:
        groups = [rows[i: i + 4] for i in range(0, len(rows), 4)]
        for group, j in zip(groups, ex.map(one, groups), strict=True):
            for o in group:
                v = j[o["id"]]
                if str(v["holds"]).strip().lower().rstrip(".").startswith("nothing"):
                    f = clean({"from": o["from"], "to": o["to"], "kind": "floating", "who": v.get("thing") or o["name"], "where": v.get("place", ""), "what": f"hangs in the air, nothing holds it ({o['name']}): {v.get('why', '')}",
                               "fix": "put it down on something, or show what holds it and let it touch"}, dur)
                    out.append({**f, "thing": o["name"]})
    return out


def read_film(film: Path, pics: list[Path], stage: str, ep: Path | None, tmp: Path, asker=ask, only: list[float] | None = None) -> tuple[list[dict], list[str]]:
    """Every part of the film (or only the parts near these seconds) -> faults, ideas. A part without an answer is asked once more, then it raises: an unread second is never a pass."""
    dur = min(length(film), len(pics) / RATE)
    jump = jumps(film, dur)
    n30 = lambda a, b, step: [(round(i / RATE, 2), i) for i in range(0, len(pics), step) if a <= i / RATE < b]
    rough = ROUGH if stage == "rough" else ""
    jobs = []
    n = max(1, math.ceil(dur / PART - .1))
    spans = [("", k * dur / n, (k + 1) * dur / n) for k in range(n)]
    if only is None:
        edges = [0, *[(k + .5) * dur / n for k in range(n)], dur]
        spans += [(SECOND, a, b) for a, b in zip(edges, edges[1:], strict=False)]
    for k, (more, s, e) in enumerate(spans):
        if only is not None and not any(s - 1 <= t <= e + 1 for t in only):
            continue
        s0, e0, files = max(0, s - .2), e, []
        m = n30(s0, e0, RATE // FPS)
        for i in range(0, len(m), COLS * ROWS):
            files.append(sheet([(t, small(pics[x], 280)) for t, x in m[i: i + COLS * ROWS]], COLS, tmp / f"p{k:02d}_motion{i // (COLS * ROWS) + 1}.jpg"))
        g = n30(s, e, RATE * 2 // 3)
        for i in range(0, len(g), 4):
            files.append(sheet([(t, small(pics[x], 600)) for t, x in g[i: i + 4]], 4, tmp / f"p{k:02d}_big{i // 4 + 1}.jpg"))
        for i, o in enumerate(sorted((o for o in jump if s <= o["t"] < e), key=lambda o: -o["size"])[:2], 1):
            ser = [round(max(0, o["t"] + d / 30), 2) for d in (-4, -2, -1, 0, 1, 2, 3, 5)]
            files.append(sheet([(t, crop(pics[min(len(pics) - 1, round(t * RATE))], o["x"], o["y"])) for t in ser], 4, tmp / f"p{k:02d}_close{i}.jpg"))
        jobs.append((ASK.format(span=f"second {s:.1f} to {e:.1f}", stage=stage, rough=rough, style=STYLE, kinds="\n".join(f"{a}: {b}" for a, b in KINDS.items()), story=more + story_of(ep, s, e)), files))
    if only is None:
        few = [(t, small(pics[x], 280)) for t, x in n30(0, dur, max(1, round(RATE * dur / 53)))] + [(round(dur, 2), small(pics[-1], 280))]
        jobs.append((ASK_FILM.format(stage=stage, rough=rough, style=STYLE, story=story_of(ep)), [sheet(few[i: i + 27], 9, tmp / f"whole{i // 27 + 1}.jpg") for i in range(0, len(few), 27)]))

        per = [(t, small(pics[x], 280)) for t, x in n30(0, dur, RATE * 3 // 4)] + [(round(dur, 2), small(pics[-1], 280))]
        jobs.append((ASK_EDGES.format(n=len(per), style=STYLE, story=story_of(ep)), [sheet(per[i: i + 24], 8, tmp / f"edges{i // 24 + 1}.jpg") for i in range(0, len(per), 24)]))

    def one(job):
        for turn in (0, 1):
            try:
                j = asker(*job)
                if isinstance(j.get("faults"), list):
                    return j
                raise RuntimeError("no list of faults")
            except Exception as e:  # noqa: BLE001
                if turn:
                    raise
                print(f"film judge: asked again ({str(e)[:120]})")
    got = every(one, jobs)
    faults: list[dict] = []
    for j in got:
        for f in (clean(x, dur) for x in j["faults"] if isinstance(x, dict)):
            if f is None:
                continue
            twin = next((o for o in faults if near(o, f)), None)
            if twin:
                twin.update({"from": min(twin["from"], f["from"]), "to": max(twin["to"], f["to"])})
            else:
                faults.append(f)
    if only is None:
        names = lambda text: set(re.findall(r"[a-z]{3,}", text.lower())) - {"the", "and", "with", "small", "big", "one"}
        for f in held(pics, ep, dur, tmp, asker):
            twin = next((o for o in faults if o["kind"] == "floating" and "thing" not in o and o["from"] <= f["to"] and f["from"] <= o["to"] and names(o["who"]) & names(f["who"] + " " + f["thing"])), None)
            if twin:
                twin["thing"] = f["thing"]      # a free look named it too
            else:
                faults.append(f)
    return sorted(faults, key=lambda f: f["from"]), [str(i) for j in got for i in j.get("ideas") or []]


def load(out: Path) -> dict:
    p = Path(out) / "weak_list.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {"faults": [], "stages": [], "ideas": []}


def save(out: Path, w: dict) -> None:
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "weak_list.json").write_text(json.dumps(w, ensure_ascii=False, indent=1), encoding="utf-8")
    rows = [f"# Weak list ({len(open_ones(w))} open of {len(w['faults'])})", "", "Stages read: " + ", ".join(f"{s['stage']} ({s['found']} found, {s.get('small', 0)} small)" for s in w["stages"]), ""]
    rows += [f"- [{'x' if f['status'] == 'gone' else ' '}] {'(small) ' if f['status'] == 'small' else ''}**{f['id']}** {f['from']:.2f}-{f['to']:.2f} s, {f['kind']}, {f['who']}: {f['what']} -> {f['fix']}" + (f" (before and now: {f['pair']})" if f.get("pair") else f" ({f['before']})")
             for f in sorted(w["faults"], key=lambda f: (("open", "small", "gone").index(f["status"]), f["from"]))]
    rows += ["", "Ideas (never block):"] + [f"- {i}" for i in w["ideas"][-25:]]
    (out / "WEAK_LIST.md").write_text("\n".join(rows) + "\n", encoding="utf-8")


def open_ones(w: dict) -> list[dict]:
    return [f for f in w["faults"] if f["status"] == "open"]


def ask_gone(source: Path | list, faults: list[dict], out: Path, stage: str, tmp: Path, asker, loud: list) -> None:
    """Every open fault by name, the picture from before over the one from now. Only a clear "gone" closes it."""
    def one(group):
        files, rows = [], []
        for f in group:
            old = at(out / "before" / f["id"], [float(Path(p).stem[1:]) for p in f["frames"]], 420)
            now = at(source, [t for t, _ in old], 420)
            if not now:
                continue
            times = [min(old, key=lambda o, t=t: abs(o[0] - t)) for t, _ in now]
            p = out / f"{f['id']}_{stage}.jpg"
            n = len(now)
            sheet(times + now, n, p, ("BEFORE", "NOW"))
            f["pair"] = p.name
            files.append(p)
            rows.append(f"{f['id']} ({p.name}, {f['kind']}, {f['who']}, {f['where']}): {f['what']}")
        try:
            j = asker(ASK_GONE.format(style=STYLE, rows="\n".join(rows)), files) if files else {}
        except Exception as e:  # noqa: BLE001 - no answer closes nothing
            print(f"film judge: open faults not answered ({str(e)[:120]})")
            j = {}
        for f in group:
            v = about(j, f)
            says = str(v.get("says", "")).lower()
            if f["where"] == "in the mix":      # measured, so measured again
                says = "still" if any(d["from"] == f["from"] for d in loud) else "gone"
            f.setdefault("asked", []).append({"stage": stage, "says": says or "none", "what": str(v.get("what", ""))})
            if says == "gone":
                f["status"] = "gone"
    every(one, [faults[i: i + 4] for i in range(0, len(faults), 4)])


def look(film: Path, stage: str, out: Path, ep: Path | None = None, asker=ask, again: bool = False) -> dict:
    """Read a stage (again: only the seconds round the open faults) -> the weak list, saved."""
    film, out = Path(film), Path(out)
    w = load(out)
    if not again and any(s["stage"] == stage and not s.get("again") for s in w["stages"]):
        raise SystemExit(f"the {stage} was read once already: repair what is open, then `again` (no second full reading)")
    before = open_ones(w)
    READ_BY.clear()
    out.mkdir(parents=True, exist_ok=True)
    tmp, pics = Path(tempfile.mkdtemp(prefix="film_judge_")), None
    try:
        new: list[dict] = []
        pics = film if film.is_dir() else frames(film)
        if not film.is_dir():
            new, ideas = read_film(film, pics, stage, ep, tmp, asker, [t for f in before for t in (f["from"], f["to"])] if again else None)
            w["ideas"] += ideas
        mixed = any(f["where"] == "in the mix" for f in before)      # stills of a repair say nothing about the sound, and one listening is enough unless a word was covered
        loud = drowned(ep) if mixed or not again else []
        ask_gone(pics, before, out, f"{stage}{sum(s['stage'] == stage for s in w['stages']) or ''}", tmp, asker, loud)
        new = [f for f in new if not any(near(o, f) for o in w["faults"] if o["status"] == "open")]      # a small one from before hides nothing: it may be a big one now
        top = max([int(f["id"][1:]) for f in w["faults"]], default=0)
        for i, f in enumerate(new, top + 1):
            f.update(id=f"F{i}", found=stage, status="open")
        look_again(pics, new, tmp, asker)
        look_closer(pics, [f for f in new if f["second_look"] == "unsure" and f["status"] == "open"], tmp, asker)
        if not film.is_dir():
            maker_talk.talk(ep, [f for f in new if f["second_look"] != "no" and f["status"] == "open"], lambda rows, told: fresh_eyes(pics, rows, ep, tmp, asker, told))
        if wanted := intended.approved(ep):
            excuse(pics, [f for f in new if f["second_look"] != "no"], wanted, tmp, asker)
            for f in [] if again or film.is_dir() else not_shown(pics, wanted, tmp, asker):
                f.update(id=f"F{top + len(new) + 1}", found=stage)
                sheet(at(pics, moments(f, 6), 620), 3, tmp / f"{f['id']}.jpg")
                new.append(f)
        have = [f for f in loud if not film.is_dir() and not any(near(o, f) for o in w["faults"] if o["status"] != "gone")]
        for i, f in enumerate(have, top + len(new) + 1):
            sure = "alone one hears" in f["what"]      # only measured, nobody listened: a hint, no block
            f.update(id=f"F{i}", found=stage, status="open" if sure else "small", second_look="real" if sure else "unsure", noticed="careful", seen="heard in the mix" if sure else "measured in the stems")
            sheet(at(pics, moments(f, 6), 620), 3, tmp / f"F{i}.jpg")
        new += have
        for o in [o for o in w["faults"] if o["status"] == "small"]:
            same = [f for f in new if f["second_look"] != "no" and near(o, f)]
            if any(f["status"] == "open" for f in same):
                o["status"] = "gone"      # it stands on the list as the new, bigger one
            else:
                new = [f for f in new if f not in same]
        dropped = [f for f in new if f["second_look"] == "no"]
        for f in (keep := [f for f in new if f["second_look"] != "no"]):
            d = out / "before" / f["id"]
            shutil.rmtree(d, ignore_errors=True)
            d.mkdir(parents=True)
            f["frames"] = []
            for t, im in at(pics, moments(f, 4), 420):
                im.save(d / f"t{t:.2f}.jpg", quality=90)
                f["frames"].append(f"before/{f['id']}/t{t:.2f}.jpg")
            f["before"] = f"{f['id']}.jpg"
            shutil.copy(tmp / f"{f['id']}.jpg", out / f["before"])
        w["faults"] += keep
        w["stages"].append({"stage": stage, "read_by": "+".join(sorted(READ_BY)) or "claude", "film": film.name, "again": again, "found": sum(f["status"] == "open" for f in keep), "small": sum(f["status"] == "small" for f in keep), "dropped": [{k: f[k] for k in ("from", "to", "kind", "who", "what", "seen", "meant", "talk", "maker") if k in f} for f in dropped]})
        save(out, w)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        if isinstance(pics, list) and pics:
            shutil.rmtree(pics[0].parent, ignore_errors=True)
    return w


def fixes(w: dict) -> list[dict]:
    """The open faults in the words of the director's record (the time in "where" is read by one_draw.times)."""
    return [{"kind": f"judge:film-{f['kind']}", "about": "film", "film_id": f["id"], "where": f"{f['who']}, {f['where']}, {f['from']:.2f}-{f['to']:.2f} s", "what": f["what"], "fix": f["fix"] or f["what"]}
            for f in sorted(open_ones(w), key=lambda f: f["from"])]


def stage_film(ep: Path, stage: str) -> Path | None:
    """The drawn film of a stage. Rough and mid are whole films too (out/rough.mp4 small, out/mid.mp4): drawn here once, if nobody has."""
    p = Path(ep) / "out" / f"{stage}.mp4"
    if not p.exists() and stage in ("rough", "mid"):
        run("bash", (Path(__file__).resolve().parents[1] / "sz" / "ours" / "tools" / "render_stage.sh").as_posix(), Path(ep).name, stage)
    return p if p.exists() else None


def for_director(ep: Path, stage: str, out: Path, again: bool = False, asker=ask) -> dict:
    """The stage's film read (once) -> {"fixes": open faults, "gone": fixes of the ones closed now}."""
    film = stage_film(ep, stage)
    if film is None:
        raise RuntimeError(f"there is no {stage} film to read (out/{stage}.mp4)")
    was = {f["film_id"]: f for f in fixes(load(out))}
    w = load(out) if not again and any(s["stage"] == stage for s in load(out)["stages"]) else look(film, stage, out, ep, asker, again=again)
    now = fixes(w)
    return {"fixes": now, "gone": [f for i, f in was.items() if i not in {n["film_id"] for n in now}]}


STILL_GAP = 1.2      # s: a still shows a change only after it happened, the cut itself lies between it and the still before


def talk_stills(ep: Path, stage: str, fixes: list[dict], asker=ask, call=maker_talk.maker) -> list[dict]:
    """The stills judge's strange findings (judge_rules.STRANGE, with a second) in one round with the maker, looked at in the film itself -> the same list, each with its "talk"."""
    ask_ = []
    for i, f in enumerate(fixes):
        ts = intended.seconds(f.get("where"))
        if f.get("strange") in maker_talk.TALK and ts:
            ask_.append((i, {"id": f"F{i + 1}", "from": round(max(0, min(ts) - (STILL_GAP if f["strange"] == "flicker" else .2)), 2), "to": round(max(ts) + .2, 2), "kind": f["strange"], "who": "see the finding", "where": f["where"], "what": f["what"], "fix": f.get("fix", ""), "second_look": "real",
                             "status": "open", "seen": ""}))
    film = stage_film(ep, stage) if ask_ else None
    if not film:
        return fixes
    tmp, pics = Path(tempfile.mkdtemp(prefix="film_judge_")), frames(film)
    try:
        maker_talk.talk(ep, [f for _, f in ask_], lambda rows, told: fresh_eyes(pics, rows, ep, tmp, asker, told), call)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        shutil.rmtree(pics[0].parent, ignore_errors=True)
    out = [dict(f) for f in fixes]
    for i, f in ask_:
        out[i].update({k: f[k] for k in ("talk", "maker", "fix") if f.get(k)})
    return out


def show(w: dict) -> int:
    o = open_ones(w)
    for f in sorted(o, key=lambda f: f["from"]):
        print(f"{f['id']} {f['from']:.2f}-{f['to']:.2f} {f['kind']}, {f['who']}: {f['what']} -> {f['fix']}")
    print(f"{len(o)} open: not final" if o else "weak list empty")
    return int(bool(o))


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=("look", "again", "list"))
    ap.add_argument("film", nargs="?", type=Path)
    ap.add_argument("--stage", choices=STAGES, default=None)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--ep", type=Path)
    a = ap.parse_args(argv)
    if a.cmd == "list":
        return show(load(a.out))
    if a.film is None or not a.film.exists() or (a.cmd == "look" and not a.stage):
        ap.error("look needs a film and --stage, again needs a film or a folder of stills")
    done = load(a.out)["stages"]
    return show(look(a.film, a.stage or (done[-1]["stage"] if done else "final"), a.out, a.ep, again=a.cmd == "again"))


if __name__ == "__main__":
    import sys

    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main())
