"""python try_gh.py <light=..+camera=..> ... <times>  → out/try_<n>.jpg, one row per look, full stills beside it"""
import sys; sys.path[:0] = ['.', 'sz/ours/tools']
import look_film as f, shutil
from PIL import Image
for k, n in enumerate(sys.argv[1:-1]):
    f.setup('look-film', dict(f.BASE, **dict(x.split('=') for x in n.split('+'))), None, None); shutil.rmtree(f.WS / 'qc/look-film/try', ignore_errors=True)
    f.stills('look-film', sys.argv[-1], 's=1' if False else '1', 'try'); fs = sorted((f.WS / 'qc/look-film/try').glob('t*.jpg'), key=lambda p: float(p.stem[1:])); B = [Image.open(p).convert('RGB').resize((540, 960)) for p in fs]
    o = Image.new('RGB', (540 * len(B), 960)); [o.paste(m, (540 * i, 0)) for i, m in enumerate(B)]; o.save(f"out/try_{k}_{n.replace('=', '-').replace('+', '_')}.jpg", quality=90); print(n, len(fs), flush=True)
