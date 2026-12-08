"""glbinfo.py <glb>... : node tree of a GLB (name, children, translation, morph targets, kit_* extras) without Blender."""

import json
import struct
import sys

for f in sys.argv[1:]:
    with open(f, "rb") as fh:
        b = fh.read()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20 : 20 + n])
    print(f.replace("\\", "/").split("/")[-1], "nodes", len(j["nodes"]), "meshes", len(j["meshes"]))
    for i, nd in enumerate(j["nodes"]):
        m = j["meshes"][nd["mesh"]] if "mesh" in nd else None
        tg = m and any("targets" in p for p in m["primitives"])
        print(
            " ",
            i,
            nd.get("name"),
            "ch",
            nd.get("children", []),
            "t",
            [round(x, 3) for x in nd.get("translation", [])],
            "morph" if tg else "",
            nd.get("extras", {}) if "extras" in nd else "",
        )
