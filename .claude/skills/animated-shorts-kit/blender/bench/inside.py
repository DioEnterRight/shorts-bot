"""inside.py -- <out.png> <glb> '<view json>' [<glb B>] : an inside still of a library building (or a before | after pair
from the same camera): camera at view.cam looking at view.tgt (generator coords, metres, Z up), lens view.lens mm,
hinge/slide parts posed by view.open {name or group: 0..1, as the kit does: 0 closed, 1 open}, two point lights inside
plus a sun and sky. Proves furniture moved for a casement or a door still reads as a room (rule 6: inside before/after)."""

import json
import math
import sys

import bpy
from mathutils import Quaternion, Vector

a = sys.argv[sys.argv.index("--") + 1 :]
out, glbs, view = a[0], [a[1]] + a[3:4], json.loads(a[2])
W1 = 700


def gl2bl(v):
    return Vector((v[0], -v[2], v[1]))


def pose(objs, want):
    for p in objs:
        if "kit_kind" not in p or p["kit_kind"] not in ("hinge", "slide"):
            continue
        name = p.name.split(".")[0].removeprefix("p_")
        v = want.get(name, want.get(str(p.get("kit_group", ""))))
        if v is None:
            continue
        ax = gl2bl(list(p["kit_axis"])).normalized()
        lo, hi = float(p.get("kit_lo", 0)), float(p.get("kit_hi", 90))
        p.rotation_mode = "QUATERNION"
        if p["kit_kind"] == "hinge":
            p.rotation_quaternion = p.rotation_quaternion @ Quaternion(ax, math.radians(lo + v * (hi - lo)))
        else:
            p.location = p.location + ax * (v * hi)


def shot(glb, path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "BLENDER_EEVEE"
    s.render.resolution_x, s.render.resolution_y = W1, 560
    s.view_settings.view_transform = "AgX"
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.68, 0.85, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    bpy.ops.object.light_add(type="SUN", rotation=(math.radians(45), 0, math.radians(-30)))
    bpy.context.object.data.energy = 3.0
    bpy.ops.import_scene.gltf(filepath=glb)
    pose(list(s.objects), view.get("open", {}))
    cam_p, tgt = Vector(view["cam"]), Vector(view["tgt"])
    for c, e in ((cam_p + Vector((0, 0, 0.35)), 260), (cam_p.lerp(tgt, 0.6) + Vector((0, 0, 0.6)), 260)):
        bpy.ops.object.light_add(type="POINT", location=c)
        bpy.context.object.data.energy = e * view.get("light", 1.0)
        bpy.context.object.data.shadow_soft_size = 0.3
    bpy.ops.object.camera_add(location=cam_p)
    cam = bpy.context.object
    s.camera = cam
    cam.data.lens = view.get("lens", 18)
    cam.data.clip_start = 0.02
    cam.rotation_euler = (tgt - cam_p).to_track_quat("-Z", "Y").to_euler()
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)


paths = []
for k, g in enumerate(glbs):
    p = out if len(glbs) == 1 else out.replace(".png", f"_{k}.png")
    shot(g, p)
    paths.append(p)
print("INSIDE", " ".join(paths))
