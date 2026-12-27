"""Contact sheet of a folder of stills (t<seconds>.jpg), sorted by time, each labelled: python sz/ours/tools/sheet.py <dir> [cols] [width]"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw

d = Path(sys.argv[1])
cols = int(sys.argv[2]) if len(sys.argv) > 2 else 7
w = int(sys.argv[3]) if len(sys.argv) > 3 else 270
fs = sorted(d.glob("t*.jpg"), key=lambda p: float(p.stem[1:]))
ims = [Image.open(f) for f in fs]
h = int(ims[0].height * w / ims[0].width)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * w, rows * h), "black")
dr = ImageDraw.Draw(sheet)
for i, (f, im) in enumerate(zip(fs, ims)):
    x, y = (i % cols) * w, (i // cols) * h
    sheet.paste(im.resize((w, h)), (x, y))
    dr.rectangle([x, y, x + 64, y + 22], fill="black")
    dr.text((x + 4, y + 4), f.stem[1:], fill="yellow")
out = d.parent / (d.name + "_sheet.jpg")
sheet.save(out, quality=85)
print(out)
