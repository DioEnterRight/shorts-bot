"""Channel branding (config.yaml `brand`) for every Short, whichever engine drew it (kit or toon2d):

* the "@outrichguy" tag at the top-right INSIDE the 9:16 safe zone (x <= 90 %, y >= 15 %) on every frame
* a 4 s end card (spec phase 9, the same card as the channel packs: channels/english/tools/outro.py): the story's own
  comment question, like & follow @consandcoins and @outrichguy, and the outrichguy.com card, over the opening place
  with nobody in it (no face under the card)

add_outro(cfg, script)          -> script with the outro scene appended (before the voice is made)
force_outro_beat(plan, script)  -> the kit shot plan with a fixed last beat: the opening place, empty, the brand sign
apply(cfg, video, timeline, out)-> final video with the corner tag + the animated end card (>= outro_seconds long)
"""

import copy
import importlib.util
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from .common import ROOT, ffprobe, log, run

FONT = ROOT / "toon2d" / "fonts" / "PermanentMarker-Regular.ttf"  # the corner tag (channel look)
CARD_FONT = ROOT / "toon2d" / "fonts" / "Poppins-ExtraBold.ttf"  # the end card (clean, readable)
OUTRO_PY = ROOT / ".claude" / "skills" / "animated-shorts-kit" / "channels" / "english" / "tools" / "outro.py"


def _outro_card():
    """the channel packs' end card module (one source for every Short)"""
    spec = importlib.util.spec_from_file_location("cc_outro", OUTRO_PY)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def comment_hook(script):
    """the story's own end question (script.comment_hook); a question from the title only when a model left it out"""
    h = (script.get("comment_hook") or "").strip()
    if h:
        return h
    t = (script.get("title") or "").split("|")[0].strip().rstrip(".?!")
    hi = script.get("language") == "hi"
    return (
        (f"{t}: aap hote toh kya karte?" if hi else f"{t}: would you have seen it coming?")
        if t
        else ("Aap hote toh kya karte?" if hi else "Would you have seen that twist coming?")
    )


def add_outro(cfg, script):
    b = cfg["brand"]
    o = b["outro"].get(script.get("language", "en")) or b["outro"]["en"]
    script = copy.deepcopy(script)
    if script["scenes"] and script["scenes"][-1].get("outro"):
        return script
    said = (script.get("comment_hook_spoken") or "").strip()  # the question in the voice's own writing
    line = said if 0 < len(said.split()) <= 12 else o["spoken"]
    script["scenes"].append(
        {
            "line": line,
            "caption": o["caption"] if not said else comment_hook(script),
            "overlay": "",
            "emphasis": "",
            "outro": True,
            "visual": "OUTRO: the opening place with nobody in it, the channel sign; the end card sits on top.",
        }
    )
    return script


def force_outro_beat(plan, script):
    """The last beat of the kit plan = the outro: the opening place, empty, a CONS & COINS sign (no face under the card)."""
    if not isinstance(plan, dict) or not plan.get("beats") or not script["scenes"][-1].get("outro"):
        return plan
    plan = copy.deepcopy(plan)
    first = plan["beats"][0]
    beat = {
        "spot": first.get("spot"),
        "why": "outro: the end card over the empty opening place",
        "people": [],
        "props": [{"name": "brand", "thing": "sign", "at": "center", "label": "CONS & COINS"}],
        "camera": [{"at": "start", "on": ["prop:brand"], "size": "WS", "angle": 14, "height": 9}],
        "sfx": [["start", "ding"]],
    }
    n = len(script["scenes"])
    beats = plan["beats"][: n - 1]
    plan["beats"] = beats + [beat]
    return plan


def _font(size):
    return ImageFont.truetype(str(FONT), size)


def _centered(d, y, text, size, fill, stroke=0, W=1080):
    f = _font(size)
    while d.textlength(text, font=f) > W - 120 and size > 30:
        size -= 4
        f = _font(size)
    d.text(((W - d.textlength(text, font=f)) / 2, y), text, font=f, fill=fill, stroke_width=stroke, stroke_fill=(17, 17, 17))


def corner_tag(cfg, size, workdir):
    """the handle tag, top-right inside the 9:16 safe zone (x <= 0.90 W, y >= 0.15 H)"""
    b = cfg["brand"]
    W, H = size
    corner = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(corner)
    f = _font(round(W * 0.034))
    tw = d.textlength(b["corner_handle"], font=f)
    x1, y0, h = round(W * 0.90), round(H * 0.15), round(W * 0.056)
    d.rounded_rectangle((x1 - tw - h * 0.8, y0, x1, y0 + h), radius=h // 2, fill=(0, 0, 0, 130))
    d.text((x1 - tw - h * 0.4, y0 + h * 0.08), b["corner_handle"], font=f, fill=(255, 255, 255, 240))
    workdir.mkdir(parents=True, exist_ok=True)
    corner.save(workdir / "brand_corner.png")
    return workdir / "brand_corner.png"


def end_card(script, size, frames, workdir, fps=30):
    """the animated end card as a transparent video (frames long) -> path"""
    oc = _outro_card()
    W, H = size
    hook = comment_hook(script)
    out = workdir / "end_card.mov"
    p = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-c:v", "qtrle", str(out)],
        stdin=subprocess.PIPE,
    )
    for k in range(frames):
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        oc.draw(im, k, frames, hook, lambda z: ImageFont.truetype(str(CARD_FONT), z), fps)
        p.stdin.write(im.tobytes())
    p.stdin.close()
    if p.wait():
        raise RuntimeError("end card encode failed")
    return out


def apply(cfg, video, timeline, out, script=None):
    """Burn in the corner tag on every frame and the end card from the outro line on; hold the last frame so the
    outro lasts at least brand.outro_seconds."""
    info = ffprobe(video)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    dur = float(info["format"]["duration"])
    W, H = int(v["width"]), int(v["height"])
    start = float(timeline[-1]["words"][0]["start"]) if timeline and timeline[-1].get("words") else max(0.0, dur - 3)
    secs = float(cfg["brand"]["outro_seconds"])
    hold = max(0.0, start + secs - dur)
    work = Path(out).parent
    corner = corner_tag(cfg, (W, H), work)
    card = end_card(script or {}, (W, H), round((dur + hold - start) * 30), work)
    warn = _outro_card().check_timing(round(secs * 30))
    if warn:
        log("branding: " + warn, "WARN")
    fc = (
        f"[0:v]tpad=stop_mode=clone:stop_duration={hold:.3f}[v0];"
        f"[v0][1:v]overlay=0:0:enable='lt(t,{start:.3f})':shortest=1[v1];"
        f"[2:v]setpts=PTS+{start:.3f}/TB[c];"
        f"[v1][c]overlay=0:0:eof_action=pass[v];"
        f"[0:a]apad=pad_dur={hold:.3f}[a]"
    )
    run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            str(video),
            "-loop",
            "1",
            "-i",
            str(corner),
            "-i",
            str(card),
            "-filter_complex",
            fc,
            "-map",
            "[v]",
            "-map",
            "[a]",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-t",
            f"{dur + hold:.3f}",
            "-movflags",
            "+faststart",
            str(out),
        ]
    )
    log(f"branding: corner tag + end card from {start:.1f}s (held {hold:.1f}s extra)")
    (work / "brand.json").write_text(json.dumps({"outro_start": start, "held": hold, "hook": comment_hook(script or {})}), encoding="utf-8")
    return Path(out)
