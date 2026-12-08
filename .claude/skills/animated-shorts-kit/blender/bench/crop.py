import sys

from PIL import Image

# crop.py tag x0 y0 x1 y1 (fractions) frames...
t = sys.argv[1]
x0, y0, x1, y1 = map(float, sys.argv[2:6])
frs = sys.argv[6:]
ims = [Image.open(f'{t}__f{f}.png').convert('RGB') for f in frs]
W, H = ims[0].size
cs = [i.crop((int(W * x0), int(H * y0), int(W * x1), int(H * y1))) for i in ims]
s = max(1, int(700 / cs[0].width))
cs = [c.resize((c.width * s, c.height * s)) for c in cs]
o = Image.new('RGB', (cs[0].width, sum(c.height for c in cs)))
y = 0
for c in cs:
    o.paste(c, (0, y))
    y += c.height
o.save(f'{t}_crop.jpg', quality=88)
print(f'{t}_crop.jpg', o.size)
