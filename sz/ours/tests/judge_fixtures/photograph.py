"""Photographs the judge's see-through fixtures (gap_props.js: real Segment Zero props, three of them broken on purpose) into tests/fixtures/judge/.

  bash C:/Users/Asus/shorts-bot-local/tools/render_turn.sh python sz/ours/tests/judge_fixtures/photograph.py        (needs sz/ws: bash sz/ours/setup_ws.sh)
"""

import shutil
import subprocess
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[4]
WS, EP = ROOT / "sz" / "ws", "judge-gaps"
NAMES = ["gap_ok_crate", "gap_ok_open", "gap_ok_wheel", "gap_bad_hole", "gap_bad_missing", "gap_bad_clip"]      # the order of the sets in gap_props.js; views 0-3 are the sheet


def node(*a):
    r = subprocess.run(["node", *a], cwd=WS, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
    if r.returncode:
        raise SystemExit((r.stdout + r.stderr)[-2500:])


if __name__ == "__main__":
    ep = WS / "episodes" / EP
    if not (ep / "main.js").exists():
        node("tools/new-episode.mjs", EP, "--with", "props/war_kit.js,props/cellar_dress.js,props/bicycle.js")
    elif not (ep / "sets" / "fort_layout.js").exists():
        node("tools/new-episode.mjs", EP, "--add", "props/war_kit.js,props/cellar_dress.js,props/bicycle.js")
    shutil.copy(Path(__file__).with_name("gap_props.js"), ep / "props" / "gap_props.js")
    out = WS / "qc" / EP
    shutil.rmtree(out, ignore_errors=True)
    node("tools/render.mjs", f"episodes/{EP}/index.html", "--q", "m=props/gap_props&s=1", "--stills", ",".join(str(i + 4) for i in range(len(NAMES))), "--dir", f"qc/{EP}")
    shots = sorted((p for p in out.rglob("*") if p.suffix in (".png", ".jpg")), key=lambda p: float("".join(c for c in p.stem if c.isdigit() or c == ".").strip(".")))
    print([p.name for p in shots])
    for name, p in zip(NAMES, shots, strict=True):
        im = Image.open(p).convert("RGB")
        w, h = im.size
        im.crop((0, (h - w * 4 // 3) // 2, w, (h + w * 4 // 3) // 2)).resize((540, 720), Image.Resampling.LANCZOS).save(ROOT / "tests" / "fixtures" / "judge" / f"{name}.jpg", quality=86)
