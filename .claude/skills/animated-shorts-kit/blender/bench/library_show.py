"""library_show.py : open in GUI Blender to watch the whole Blender model library load live.

  blender --python blender/bench/library_show.py [-- family ...]

Imports every GLB of code/public/models/blend/<family>/ a few per tick (bpy.app.timers, so the viewport redraws while
it loads), one labelled row per family (long families wrap), Material Preview shading, then frames everything.
Read-only: nothing is saved or exported."""

import sys
from pathlib import Path

import bpy
from mathutils import Vector

KIT = Path(__file__).resolve().parents[2]
BLEND = KIT / "code" / "public" / "models" / "blend"
ORDER = ["buildings", "military", "road", "rail", "air", "sea", "street", "nature", "things", "india"]
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
fams = [f for f in ORDER if (BLEND / f).is_dir() and (not args or f in args)]
fams += [p.name for p in sorted(BLEND.iterdir()) if p.is_dir() and p.name not in fams and (not args or p.name in args)]
queue = [(f, g) for f in fams for g in sorted((BLEND / f).glob("*.glb"))]
WRAP, GAP = 90.0, 1.2
state = {"fam": None, "x": 0.0, "y": 0.0, "row_d": 0.0, "done": 0, "total": len(queue)}


def ctx():
    win = bpy.context.window_manager.windows[0]
    area = next(a for a in win.screen.areas if a.type == "VIEW_3D")
    return {"window": win, "area": area, "region": next(r for r in area.regions if r.type == "WINDOW")}


def label(text, loc, size=1.6):
    cu = bpy.data.curves.new(text, "FONT")
    cu.body, cu.size = text, size
    ob = bpy.data.objects.new("label_" + text, cu)
    ob.location = loc
    bpy.context.scene.collection.objects.link(ob)


def bbox(objs):
    vs = [o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" for c in o.bound_box]
    if not vs:
        return Vector((0, 0, 0)), Vector((1, 1, 1))
    return Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))), Vector(
        (max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs))
    )


def setup():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for win in bpy.context.window_manager.windows:
        for a in win.screen.areas:
            if a.type == "VIEW_3D":
                a.spaces[0].shading.type = "MATERIAL"
                a.spaces[0].clip_end = 5000
    print(f"LIBRARY {state['total']} models in {len(fams)} families: {', '.join(fams)}")


def tick():
    s = state
    for _ in range(3):
        if not queue:
            with bpy.context.temp_override(**ctx()):
                bpy.ops.view3d.view_all()
            print("LIBRARY DONE", s["done"], "models")
            return None
        fam, glb = queue.pop(0)
        if fam != s["fam"]:  # a new family: new row, label at its start
            s["y"] -= s["row_d"] + (6.0 if s["fam"] else 0.0)
            s["x"], s["row_d"], s["fam"] = 0.0, 0.0, fam
            label(f"{fam} ({sum(1 for f, _ in queue if f == fam) + 1})", (-14.0, s["y"], 0.0))
        before = set(bpy.data.objects)
        with bpy.context.temp_override(**ctx()):
            bpy.ops.import_scene.gltf(filepath=str(glb))
        new = [o for o in bpy.data.objects if o not in before]
        lo, hi = bbox(new)
        w, d = hi.x - lo.x, hi.y - lo.y
        if s["x"] > 0 and s["x"] + w > WRAP:  # wrap a long family onto the next row
            s["y"] -= s["row_d"] + GAP * 2
            s["x"], s["row_d"] = 0.0, 0.0
        for o in new:
            if o.parent is None:
                o.location += Vector((s["x"] - lo.x, s["y"] - hi.y, -lo.z))
        s["x"] += w + GAP
        s["row_d"] = max(s["row_d"], d)
        s["done"] += 1
        if s["done"] % 25 == 0:
            print(f"LIBRARY {s['done']}/{s['total']} ({fam})")
    if s["done"] % 30 < 3:
        with bpy.context.temp_override(**ctx()):
            bpy.ops.view3d.view_all()
    return 0.01


setup()
bpy.app.timers.register(tick, first_interval=1.0)
