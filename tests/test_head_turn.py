"""A turning head is never see-through: add-ours.mjs puts lib/head_turn.js into the episode's figure.js, and front and back are drawn side by side, both solid."""

import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
pytestmark = pytest.mark.skipif(not shutil.which("node"), reason="needs node")


def test_an_episode_gets_the_solid_turn(tmp_path):
    engine = next((ROOT / "sz" / "pack" / "plugin" / "skills").glob("*/engine/cast/figure.js")).parents[1]
    ep = tmp_path / "episodes" / "x"
    (ep / "cast").mkdir(parents=True)
    (ep / "main.js").write_text("", encoding="utf-8")
    (tmp_path / "engine" / "sets").mkdir(parents=True)
    shutil.copy(engine / "cast" / "figure.js", ep / "cast")
    shutil.copy(engine / "sets" / "news_kit.js", tmp_path / "engine" / "sets")
    for _ in range(2):      # the second run changes nothing
        r = subprocess.run(["node", str(ROOT / "sz/ours/tools/add-ours.mjs"), "x"], cwd=tmp_path, capture_output=True, text=True, encoding="utf-8", check=False)
        assert r.returncode == 0, r.stderr
    s = (ep / "cast" / "figure.js").read_text(encoding="utf-8")
    assert s.count("headTurn(c, h, R, fx, fy, back") == 1 and s.count("import { headTurn }") == 1 and "h.x + push[0]" in s and (ep / "lib" / "head_turn.js").exists()
    (tmp_path / "f.mjs").write_text(s, encoding="utf-8")
    assert subprocess.run(["node", "--check", str(tmp_path / "f.mjs")], check=False).returncode == 0


def test_front_and_back_share_the_head_without_a_gap(tmp_path):
    (tmp_path / "h.mjs").write_text((ROOT / "sz/ours/lib/head_turn.js").read_text(encoding="utf-8"), encoding="utf-8")
    (tmp_path / "t.mjs").write_text("""import { headTurn } from './h.mjs';
for (const back of [.05, .5, .95]) { let poly = [], said = [];
  const c = { save() {}, restore() {}, beginPath() { poly = []; }, moveTo(x, y) { poly.push([x, y]); }, lineTo(x, y) { poly.push([x, y]); }, closePath() {}, clip() {} };
  const inside = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
  headTurn(c, { x: 0, y: 0 }, 1, .9, .1, back, side => said.push([side, poly]));
  let n = 0, two = 0, b = 0; for (let x = -.97; x < 1; x += .0613) for (let y = -.97; y < 1; y += .0617) { const k = said.filter(s => inside(s[1], x, y)); n += k.length === 0; two += k.length === 2; b += k.some(s => s[0] === 1); }
  console.log([back, n, two < 60, b].join(' ')); }""", encoding="utf-8")
    out = [r.split() for r in subprocess.run(["node", "t.mjs"], cwd=tmp_path, capture_output=True, text=True, check=True).stdout.split("\n") if r]
    assert all(r[1] == "0" and r[2] == "true" for r in out) and int(out[0][3]) < int(out[1][3]) < int(out[2][3]), out
