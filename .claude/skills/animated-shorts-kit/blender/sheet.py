"""Contact sheet for QA: python blender/sheet.py OUT.jpg [--w 240] [--cols 4] img1.png img2.png ...  (labels = file stems)"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw

a = sys.argv[1:]
out = a.pop(0)
w = int(a[a.index("--w") + 1]) if "--w" in a else 240
cols = int(a[a.index("--cols") + 1]) if "--cols" in a else 4
files = [x for i, x in enumerate(a) if not x.startswith("--") and (i == 0 or a[i - 1] not in ("--w", "--cols"))]
ims = [Image.open(f).convert("RGB") for f in files]
ims = [im.resize((w, int(im.height * w / im.width))) for im in ims]
h = max(im.height for im in ims)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * w, rows * (h + 14)), "white")
d = ImageDraw.Draw(sheet)
for i, (im, f) in enumerate(zip(ims, files)):
    x, y = (i % cols) * w, (i // cols) * (h + 14)
    sheet.paste(im, (x, y))
    d.text((x + 3, y + h + 1), Path(f).stem[:38], fill="black")
sheet.save(out, quality=82)
print("SHEET", out, len(ims))
