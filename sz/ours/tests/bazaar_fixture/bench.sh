#!/usr/bin/env bash
# bench.sh: the episode sz/ws/episodes/ex-bazaar with the current files, our bazaar set and its font. From the repo root: bash sz/ours/tests/bazaar_fixture/bench.sh [stills <query> <t,..> <name>]
# Stills go to sz/ours/cast/proof/bazaar/<name>/ as small pictures and one sheet <name>.jpg.
set -e; cd "$(dirname "$0")/../../../ws"
[ -f episodes/ex-bazaar/main.js ] || node tools/new-episode.mjs ex-bazaar --with sets/town.js,sets/town_demo.js,sets/town_kit.js,sets/news_kit.js,cast/costumes_civil.js,cast/costumes_military.js >/dev/null
node ../ours/tools/add-ours.mjs ex-bazaar --force >/dev/null
mkdir -p episodes/ex-bazaar/sets; cp ../ours/sets/*.js episodes/ex-bazaar/sets/; cp ../../toon2d/fonts/Poppins-ExtraBold.ttf episodes/ex-bazaar/sets/
cp ../ours/tests/bazaar_fixture/film.js ../ours/tests/bazaar_fixture/timeline.json episodes/ex-bazaar/
[ "$1" = stills ] || exit 0
node tools/render.mjs episodes/ex-bazaar/index.html --q "nocap=1&$2" --stills "$3" --dir "qc/ex-bazaar/$4"
cd ../..; python3 - "$4" <<'P'
import glob, sys
from PIL import Image
n = sys.argv[1]; fs = sorted(glob.glob(f'sz/ws/qc/ex-bazaar/{n}/t*.jpg'), key=lambda f: float(f.replace('\\', '/').split('/t')[-1][:-4]))
ims = [Image.open(f).convert('RGB') for f in fs]; W = 1080 if len(ims) < 3 else 540 if len(ims) < 9 else 270; ims = [a.resize((W, a.height * W // a.width)) for a in ims]; c = min(len(ims), 2160 // W); s = Image.new('RGB', (W * c, ims[0].height * -(-len(ims) // c)))
for i, a in enumerate(ims): s.paste(a, (i % c * W, i // c * a.height))
s.save(f'sz/ours/cast/proof/bazaar/{n}.jpg', quality=88); print(n, len(ims), 'stills')
P
