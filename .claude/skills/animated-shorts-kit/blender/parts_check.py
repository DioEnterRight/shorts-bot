"""Moving-parts check (blender/PARTS.md): python blender/parts_check.py <family> [--strict]
Reads every GLB of the family catalog and validates the part nodes (kit_* glTF extras): known kind, unit axis, sane
ranges, wheel radius, track morph target; then the family rule: vehicles roll (wheel/track parts), buildings open
(a door part), things/street with an obvious moving part have it. Prints one line per variant; exit 1 on a problem."""

import json
import math
import struct
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
KINDS = {"spin", "track", "hinge", "turn", "slide"}
# thing (first id word) -> groups it must have (any one of each tuple)
NEED = {
    "tank": [("wheel",), ("track",), ("turret",), ("barrel",)],
    "car": [("wheel",), ("door",)],
    "van": [("wheel",), ("door",)],
    "bus": [("wheel",), ("door",)],
    "bike": [("wheel",)],
    "loco": [("wheel",)],
    "tender": [("wheel",)],
    "coach": [("wheel",), ("door",)],
    "plane": [("prop", "rotor"), ("wheel",)],
    "bomber": [("prop", "rotor"), ("wheel",)],
    "heli": [("rotor",)],
    "field": [("wheel",), ("barrel",)],
    "warship": [("turret",), ("barrel",)],
    "boat": [("prop", "oar", "rudder")],
    "house": [("door",)],
    "town": [("door",)],
    "supermarket": [("door",)],
    "shop": [("door",)],
    "cabin": [("door",)],
    "barracks": [("door",)],
    "watchtower": [("door", "hatch")],
    "station": [("door",)],
    "hangar": [("door",)],
    "sentry": [("door",)],
    "border": [("arm",)],
    "traffic": [],
    "mailbox": [("flap", "door", "lid")],
    "rail": [],
    "safe": [("door",)],
    "vault": [("door",)],
    # things (first id word of the thing kind)
    "deposit": [("door",)],
    "truck": [("wheel",), ("door",)],
    "tempo": [("wheel",)],
    "auto": [("wheel",)],
    "thela": [("wheel",)],
    "shopping": [("wheel",)],
    "almirah": [("door",)],
    "fridge": [("door",)],
    "crates": [("lid",)],
    "gift": [("lid",)],
    "coffin": [("lid",)],
    "ceiling": [("blade", "fan", "rotor")],
    "clock": [("hand",)],
    "wheel": [("wheel",)],
    "desk": [("drawer",)],
    "padlock": [("shackle",)],
    "pooja": [("door",)],
    "maneki": [("arm",)],
    "kitchen": [("door", "drawer")],
    "vending": [("flap", "door")],
    "hospital": [("wheel",)],
    "book": [("cover",)],
    "envelope": [("flap",)],
    "press": [("lever", "arm")],
    "bell": [("bell", "clapper")],
}


def glb_json(f):
    b = f.read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    return json.loads(b[20 : 20 + n])


def check(fam, strict=False):
    cat = json.loads((SKILL / "blender" / "catalog" / f"{fam}.json").read_text(encoding="utf-8"))
    bad = 0
    for r in cat:
        j = glb_json(SKILL / "code" / "public" / "models" / r["file"])
        notes, groups = [], {}
        for nd in j.get("nodes", []):
            ex = nd.get("extras") or {}
            if "kit_kind" not in ex:
                continue
            k, g = ex["kit_kind"], ex.get("kit_group", "")
            groups[g] = groups.get(g, 0) + 1
            if k not in KINDS:
                notes.append(f"{nd.get('name')}: kind {k}")
            ax = ex.get("kit_axis", [0, 0, 0])
            if abs(math.sqrt(sum(a * a for a in ax)) - 1) > 1e-3:
                notes.append(f"{nd.get('name')}: axis {ax}")
            if k == "spin" and g == "wheel" and not (0.02 < ex.get("kit_radius", 0) < 5):
                notes.append(f"{nd.get('name')}: wheel radius {ex.get('kit_radius')}")
            if k in ("hinge", "turn") and ex.get("kit_lo", 0) == ex.get("kit_hi", 0):
                notes.append(f"{nd.get('name')}: empty range")
            if k == "track":
                m = j["meshes"][nd["mesh"]] if "mesh" in nd else None
                if not m or not any("targets" in p for p in m["primitives"]) or not ex.get("kit_pitch"):
                    notes.append(f"{nd.get('name')}: track without roll morph / pitch")
        thing = r["name"].split("/")[-1].split("_")[0]
        for need in NEED.get(thing, []):
            if not any(groups.get(g) for g in need):
                notes.append("missing " + "/".join(need))
        if strict and not groups and thing not in NEED:
            notes.append("no parts")
        bad += bool(notes)
        print(
            ("ok  " if not notes else "BAD ")
            + f"{r['name']:<40} "
            + " ".join(f"{g}x{n}" for g, n in sorted(groups.items()))
            + ("  " + "; ".join(notes) if notes else "")
        )
    print(f"PARTS {fam} {'PASS' if not bad else 'FAIL'} ({bad} problems)")
    return bad


if __name__ == "__main__":
    sys.exit(1 if check(sys.argv[1], "--strict" in sys.argv) else 0)
