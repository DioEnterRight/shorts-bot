"""Measures the staging of the ten test scenes (five told their own way, five handovers) -> tests/fixtures/look/stagings.json. From the repo root: python sz/ours/tests/look_scenes/measure_stagings.py"""

import json
import sys
from pathlib import Path

sys.path[:0] = ['.', 'sz/ours/tools']
import look_film as film
import look_scenes as sc

from pipeline import look

out = {}
F = Path('tests/fixtures/look/stagings.json')
for f, pre in (('scripts', ''), ('handover_scenes', 'handover.')):
    for r in json.loads(Path(f'sz/ours/tests/look_scenes/{f}.json').read_text(encoding='utf-8')):
        name = (pre + r['slug']) if pre else r['plan']['staging']['id']
        r = dict(r, slug='probe')
        sc.walk(r, [], None)
        ep = film.WS / 'episodes' / 'look-probe'
        try:
            out[name] = look.measure(ep)['staging']
        except (RuntimeError, OSError) as e:
            sys.exit(f'{name}: {str(e)[-300:]}')
        print(name, out[name], flush=True)
F.write_text(json.dumps(out, indent=1) + '\n', encoding='utf-8', newline='\n')
