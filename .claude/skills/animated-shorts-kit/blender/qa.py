"""QA rubric for a regenerated family (plain python, no Blender): python blender/qa.py <family>
Compares catalog/<family>.json with the committed one (git HEAD): ids kept, size within 15 % (w, h, d), triangle / KB caps,
and per GLB: >= 3 materials with roughness spread >= 0.25 (texture-free reel look needs material contrast). Exit 1 on FAIL."""

import json
import struct
import subprocess
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
CAP = {
    "rail": (65000, 950),
    "military": (60000, 900),
    "air": (60000, 900),
    "road": (40000, 600),
    "sea": (60000, 900),
    "buildings": (60000, 900),
    "nature": (60000, 900),
    "street": (25000, 600),
    "things": (15000, 300),
}
SMALL_NATURE = (15000, 300)  # single trees / bushes / rocks / grass


def glb_mats(path):
    b = path.read_bytes()
    n = struct.unpack_from("<I", b, 12)[0]
    j = json.loads(b[20 : 20 + n])
    rs = [m.get("pbrMetallicRoughness", {}).get("roughnessFactor", 1.0) for m in j.get("materials", [])]
    return len(rs), (max(rs) - min(rs)) if rs else 0.0


def main(fam):
    new = {r["name"]: r for r in json.loads((SKILL / "blender" / "catalog" / f"{fam}.json").read_text(encoding="utf-8"))}
    try:
        old_txt = subprocess.run(
            ["git", "show", f"HEAD:./catalog/{fam}.json"], cwd=SKILL / "blender", capture_output=True, text=True, encoding="utf-8", check=False
        ).stdout
        old = {r["name"]: r for r in json.loads(old_txt)}
    except (OSError, ValueError, TypeError):  # no git, no HEAD copy (a new family) or bad JSON
        old = {}
    bad = 0
    for k in sorted(set(old) - set(new)):
        print("FAIL missing id", k)
        bad += 1
    for k, r in new.items():
        notes = []
        cap_t, cap_kb = CAP.get(fam, (60000, 900))
        if fam == "nature" and not k.split("/")[-1].startswith(("hill", "treeline", "mountain")):
            cap_t, cap_kb = SMALL_NATURE
        if r["tris"] > cap_t:
            notes.append(f"tris {r['tris']} > {cap_t}")
        if r["kb"] > cap_kb:
            notes.append(f"kb {r['kb']} > {cap_kb}")
        o = old.get(k)
        if o:
            for i, ax in enumerate("whd"):
                a, b = o["size"][i], r["size"][i]
                if a > 0.05 and abs(b - a) / a > 0.15:
                    notes.append(f"size {ax} {a}->{b}")
        f = SKILL / "code" / "public" / "models" / r["file"]
        nm, spread = glb_mats(f)
        if nm < 3:
            notes.append(f"materials {nm} < 3")
        if spread < 0.25:
            notes.append(f"roughness spread {spread:.2f} < 0.25")
        st = "FAIL" if notes else "ok"
        bad += bool(notes)
        print(f"{st:4} {k:40} {r['tris']:>6}t {r['kb']:>6}KB mats={nm} " + "; ".join(notes))
    print("QA", fam, "FAIL" if bad else "PASS", f"({bad} problems)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
