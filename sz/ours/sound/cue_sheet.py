"""The sheet for the question no meter answers: does each sound have its cause on screen? One still per cue, at the cue's own time.

  python sz/ours/sound/cue_sheet.py <episode> <picture.mp4> [out.jpg]      reads audio/events.json, writes audio/cue_sheet.jpg
Ambience beds are listed under the grid with their stretch; read the sheet cue by cue and correct events.json (brains/*, packet sz_sound).
"""

import json
import subprocess
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H, COLS = 216, 384, 8


def main() -> None:
    ep, pic = Path(sys.argv[1]), sys.argv[2]
    out = Path(sys.argv[3]) if len(sys.argv) > 3 else ep / "audio" / "cue_sheet.jpg"
    ev = sorted(json.loads((ep / "audio" / "events.json").read_text(encoding="utf-8")), key=lambda e: e["t"])
    font = ImageFont.load_default(13)
    cues, beds = [e for e in ev if not e["event"].startswith("ambience")], [e for e in ev if e["event"].startswith("ambience")]
    rows = -(-len(cues) // COLS)
    sheet = Image.new("RGB", (COLS * W, rows * (H + 50) + 18 * len(beds) + 8), "white")
    d = ImageDraw.Draw(sheet)
    for k, e in enumerate(cues):
        x, y = k % COLS * W, k // COLS * (H + 50)
        p = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(0, e['t'] + .04):.3f}", "-i", pic, "-frames:v", "1", "-vf", f"scale={W}:{H}", "-f", "image2pipe", "-c:v", "png", "pipe:1"], capture_output=True, check=True)
        if p.stdout:
            sheet.paste(Image.open(BytesIO(p.stdout)), (x, y))
        what = e["event"].encode("latin-1", "replace").decode("latin-1")
        d.text((x + 4, y + H + 2), f"{k}. {e['t']:.2f} s  {e['db']} dB\n{e['sfx']}\n{what[:32]}", fill="black", font=font, spacing=1)
    for k, e in enumerate(beds):
        d.text((6, rows * (H + 50) + 18 * k + 4), f"{e['event']}: {e['sfx']}, {e['t']:.2f} - {e['t'] + e['dur']:.2f} s, {e['db']} dB", fill="black", font=font)
    sheet.save(out, quality=88)
    print(out, len(cues), "cues,", len(beds), "beds")


if __name__ == "__main__":
    main()
