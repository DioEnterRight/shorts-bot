"""The buyer's own channel on the finished film: a small name in the corner, and an end card (their question to the viewers, "Like & follow", their channel) after the last word.
And the last measurement of a finished file. studio.py package uses both."""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT = ROOT / "org" / "ours" / "fonts" / "Poppins-ExtraBold.ttf"
INK, PAPER, RED, GREEN = (36, 21, 42), (251, 247, 240), (211, 47, 47), (31, 122, 58)
W, H, FPS, CARD = 1080, 1920, 30, 3.4      # the card stays this long; everything on it is read one after the other
FOLLOW = .85


def font(size: float) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT), max(8, int(size)))


def wrap(d, text: str, size: int, width: float, most: int) -> tuple:
    while True:
        f, lines, cur = font(size), [], ""
        for w in text.split():
            if cur and d.textlength(f"{cur} {w}", font=f) > width:
                lines.append(cur)
                cur = w
            else:
                cur = f"{cur} {w}".strip()
        lines += [cur] if cur else []
        if len(lines) <= most or size < 26:
            return f, lines, size
        size = int(size * .92)


def pop(t: float) -> float:
    t = max(0., min(1., t))
    return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2 if t < 1 else 1.


def put(im: Image.Image, lay: Image.Image, s: float, alpha: float) -> None:
    box = lay.getbbox()
    if not box or alpha <= 0 or s <= 0:
        return
    c = lay.crop(box)
    c = c.resize((max(1, int(c.width * s)), max(1, int(c.height * s))), Image.LANCZOS) if abs(s - 1) > 1e-3 else c
    if alpha < 1:
        c.putalpha(c.getchannel("A").point(lambda v: int(v * alpha)))
    im.alpha_composite(c, (int((box[0] + box[2] - c.width) / 2), int((box[1] + box[3] - c.height) / 2)))


def corner(channel: str, to: Path) -> Path:
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d, f = ImageDraw.Draw(im), font(W * .034)
    tw, x1, y0, h = d.textlength(channel, font=f), W * .9, H * .15, W * .056
    d.rounded_rectangle((x1 - tw - h * .8, y0, x1, y0 + h), radius=h / 2, fill=(0, 0, 0, 130))
    d.text((x1 - tw - h * .4, y0 + h * .08), channel, font=f, fill=(255, 255, 255, 240))
    im.save(to)
    return to


def card(channel: str, question: str, t: float) -> Image.Image:
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(im).rectangle((0, 0, W, H), fill=(*INK, int(185 * min(1., t / .35))))
    x0, x1, top = .1 * W, .9 * W, .24 * H
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    f, lines, size = wrap(d, question, 66, x1 - x0 - 84, 4)
    low = top + 132 + size * 1.22 * len(lines)
    d.rounded_rectangle((x0, top, x1, low), 38, fill=PAPER, outline=INK, width=8)
    d.polygon([(x0 + 105, low - 5), (x0 + 180, low - 5), (x0 + 96, low + 60)], fill=PAPER, outline=INK)
    d.text((x0 + 42, top + 30), "COMMENT BELOW", font=font(36), fill=RED)
    for i, x in enumerate(lines):
        d.text((x0 + 42, top + 88 + i * size * 1.22), x, font=f, fill=INK)
    put(im, lay, pop(t / .3), min(1., t / .12))
    if t > FOLLOW:
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d, y, head = ImageDraw.Draw(lay), max(low + 120, .52 * H), "Like & follow"
        d.text(((W - d.textlength(head, font=font(56))) / 2, y), head, font=font(56), fill="white", stroke_width=5, stroke_fill=INK)
        size = 56
        while d.textlength(channel, font=font(size)) + 80 > x1 - x0 and size > 24:
            size -= 2
        w = d.textlength(channel, font=font(size)) + 80
        d.rounded_rectangle(((W - w) / 2, y + 96, (W + w) / 2, y + 196), 50, fill=GREEN, outline="white", width=5)
        d.text(((W - w) / 2 + 40, y + 146), channel, font=font(size), fill="white", anchor="lm")
        put(im, lay, pop((t - FOLLOW) / .28), min(1., (t - FOLLOW) / .1))
    return im


def probe(film: Path) -> dict:
    return json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(film)], check=True, capture_output=True).stdout.decode("utf-8", "replace"))


def apply(film: Path, out: Path, channel: str, question: str) -> None:
    """The corner name on the whole film; after its last picture the end card over that picture, which stands still."""
    work, dur, n = out.parent / "marks", float(probe(film)["format"]["duration"]), round(CARD * FPS)
    work.mkdir(parents=True, exist_ok=True)
    tag, mov = corner(channel, work / "corner.png"), work / "card.mov"
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "qtrle", str(mov)], stdin=subprocess.PIPE)
    for k in range(n):
        p.stdin.write(card(channel, question, k / FPS).tobytes())
    p.stdin.close()
    if p.wait():
        raise RuntimeError("the end card could not be written")
    graph = (f"[0:v]tpad=stop_mode=clone:stop_duration={CARD}[v0];[v0][1:v]overlay=0:0:enable='lt(t,{dur:.3f})':shortest=1[v1];[2:v]setpts=PTS+{dur:.3f}/TB[c];[v1][c]overlay=0:0:eof_action=pass,format=yuv420p[v];"
             f"[0:a]apad=pad_dur={CARD}[a]")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(film), "-loop", "1", "-i", str(tag), "-i", str(mov), "-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow",
                    "-crf", "16", "-r", str(FPS), "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-t", f"{dur + CARD:.3f}", "-movflags", "+faststart", str(out)], check=True)


def measure(film: Path, low: float = 10, high: float = 89) -> list[str]:
    """What is wrong with the finished file (nothing = [])."""
    info = probe(film)
    v, a = (next((s for s in info["streams"] if s["codec_type"] == k), None) for k in ("video", "audio"))
    out, dur = [], float(info["format"]["duration"])
    if not v or not a:
        return ["the file has no " + ("picture" if not v else "sound")]
    x, y = map(int, v["avg_frame_rate"].split("/"))
    if (v["width"], v["height"]) != (W, H):
        out.append(f"the picture is {v['width']}x{v['height']}, not {W}x{H}")
    if abs(x / max(1, y) - FPS) > .5:
        out.append(f"{x / max(1, y):.1f} pictures a second, not {FPS}")
    if v["codec_name"] != "h264" or v["pix_fmt"] != "yuv420p" or a["codec_name"] != "aac" or a["sample_rate"] != "48000":
        out.append(f"written as {v['codec_name']}/{v['pix_fmt']} and {a['codec_name']}@{a['sample_rate']}, wanted h264/yuv420p and aac@48000")
    if abs(float(v.get("duration", dur)) - float(a.get("duration", dur))) > .25:
        out.append(f"picture {float(v['duration']):.2f} s and sound {float(a['duration']):.2f} s are not the same length")
    if not low <= dur <= high:
        out.append(f"{dur:.1f} s long: a Short has {low:.0f} to {high:.0f} s")
    return out
