"""glbsig.py <family> [ref] : compares every GLB of a family in the work tree with git <ref> (default HEAD) by
structure, not bytes (the exporter's meshopt stream is not byte-stable between runs): node names, kit_* extras and
transforms, per-primitive vertex / index counts and material, material colours. Prints SAME or the differences."""

import json
import struct
import subprocess
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parents[2]


def sig(b):
    n = struct.unpack_from("<I", b, 12)[0]
    j = json.loads(b[20 : 20 + n])
    acc = j.get("accessors", [])
    mats = [(m.get("name"), [round(x, 3) for x in m.get("pbrMetallicRoughness", {}).get("baseColorFactor", [])]) for m in j.get("materials", [])]
    nodes = sorted(
        (
            nd.get("name", ""),
            json.dumps(nd.get("extras", {}), sort_keys=True),
            tuple(round(x, 4) for x in nd.get("translation", [])),
            tuple(round(x, 4) for x in nd.get("rotation", [])),
            nd.get("mesh") is not None,
        )
        for nd in j.get("nodes", [])
    )
    meshes = [
        sorted((acc[p["attributes"]["POSITION"]]["count"], acc[p["indices"]]["count"] if "indices" in p else 0, p.get("material")) for p in m["primitives"])
        for m in j.get("meshes", [])
    ]
    return {"nodes": nodes, "meshes": meshes, "materials": mats}


fam, ref = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "HEAD"
bad = 0
for f in sorted((KIT / "code/public/models/blend" / fam).glob("*.glb")):
    rel = f.relative_to(KIT.parents[2]).as_posix()
    old = subprocess.run(["git", "show", f"{ref}:{rel}"], capture_output=True, cwd=KIT, check=False).stdout
    if not old:
        print("NEW", f.name)
        continue
    a, b = sig(old), sig(f.read_bytes())
    diff = [k for k in a if a[k] != b[k]]
    bad += bool(diff)
    print("SAME" if not diff else "DIFF " + ",".join(diff), f.name)
print("GLBSIG", fam, "same" if not bad else f"{bad} differ")
