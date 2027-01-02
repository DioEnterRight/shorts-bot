"""lib/feeling.js: every feeling comes short, mid and long, comes back to the calm face, and ends when the next one begins."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
FIGURE = next((ROOT / "sz/pack").rglob("engine/cast/figure.js"), None)


@pytest.mark.skipif(not shutil.which("node") or not FIGURE, reason="needs node and the pack")
def test_three_lengths(tmp_path):
    s = FIGURE.read_text(encoding="utf-8")
    faces = s[s.index("export const EX = {"): s.index("export function exprTrack")]
    track = s[s.index("export function exprTrack"):]
    base = re.search(r"^(?:export )?const E0 = .*?;$", s, re.MULTILINE | re.DOTALL)[0]
    (tmp_path / "cast").mkdir()
    (tmp_path / "lib").mkdir()
    (tmp_path / "package.json").write_text('{"type": "module"}', encoding="utf-8")
    help_ = ("const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sst = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };\n"
             "const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)), hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };\n")
    (tmp_path / "cast/figure.js").write_text(help_ + base + "\n" + faces + track[: track.index("\n}\n") + 3], encoding="utf-8")
    shutil.copyfile(ROOT / "sz/ours/lib/feeling.js", tmp_path / "lib/feeling.js")
    (tmp_path / "t.js").write_text("""import { feelings, FACES } from './lib/feeling.js';
const sm = (F, ts) => ts.map(t => +F(t).E.smile.toFixed(2)), out = {};
for (const z of ['short', 'mid', 'long']) out[z] = sm(feelings([[1, 'sad', z]]), [.9, 1.3, 1.9, 2.3, 3.2, 5.5]);
out.next = sm(feelings([[1, 'sad', 'long'], [2, 'smile', 'mid']]), [1.9, 2.5, 5]);
out.bad = []; for (const a of [['sad', 'huge'], ['robot', 'mid']]) try { feelings([[1, ...a]]); } catch (e) { out.bad.push(e.message.slice(0, 40)); }
out.faces = Object.keys(FACES).length; console.log(JSON.stringify(out));""", encoding="utf-8")
    out = json.loads(subprocess.run(["node", "t.js"], cwd=tmp_path, capture_output=True, text=True, check=True).stdout)
    calm, sad = out["mid"][0], -.9
    assert out["short"][1] == sad and out["short"][2:] == [calm] * 4                 # a flash
    assert out["mid"][1] == out["mid"][2] == sad and out["mid"][4:] == [calm] * 2    # one thought
    assert sad < out["long"][1] < calm and out["long"][4] == sad and out["long"][5] == calm      # it grows, stays, goes
    assert out["next"][1] == pytest.approx(.85) and out["next"][2] == calm and len(out["bad"]) == 2 and out["faces"] >= 22
