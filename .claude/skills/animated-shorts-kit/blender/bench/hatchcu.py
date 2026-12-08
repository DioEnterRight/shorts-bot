"""hatchcu.py -- <outbase> <glb> [frac] : open every hinge part (kit_* extras) to frac*hi, then one EEVEE close-up per hinge,
looking down into the opening from the side away from its hinge. Writes <outbase>_<i>.png and prints them."""

import math
import sys

import bpy
from mathutils import Quaternion, Vector

a = sys.argv[sys.argv.index("--") + 1 :]
out, glb = a[0], a[1]
frac = float(a[2]) if len(a) > 2 else 1.0
s = bpy.context.scene
for o in list(s.objects):
    bpy.data.objects.remove(o)
s.render.engine = "BLENDER_EEVEE"
s.render.resolution_x = s.render.resolution_y = 420
s.view_settings.view_transform = "AgX"
w = bpy.data.worlds.new("w")
s.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.45, 0.6, 0.8, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.8
bpy.ops.object.light_add(type="SUN", rotation=(math.radians(40), 0, math.radians(-35)))
bpy.context.object.data.energy = 3.5
bpy.ops.mesh.primitive_plane_add(size=60)
bpy.ops.import_scene.gltf(filepath=glb)
bpy.ops.object.camera_add()
cam = bpy.context.object
s.camera = cam
cam.data.lens = 35
dg = bpy.context.evaluated_depsgraph_get()
hs = [o for o in s.objects if o.get("kit_kind") == "hinge"]


def centre(o):
    vs = [o.matrix_world @ v.co for v in o.data.vertices]
    return sum(vs, Vector()) / len(vs)


info = []
for o in hs:
    c = centre(o)
    piv = o.matrix_world.translation.copy()
    info.append((o, c, piv))
for o in hs:
    ax = Vector(o["kit_axis"])
    ax = Vector((ax.x, -ax.z, ax.y))
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Quaternion(ax, math.radians(o["kit_lo"] + frac * (o["kit_hi"] - o["kit_lo"]))) @ o.rotation_quaternion
bpy.context.view_layer.update()
files = []
for i, (o, c, piv) in enumerate(info):
    d = c - piv
    d.z = 0
    d = d.normalized() if d.length > 1e-4 else Vector((1, 0, 0))
    lat = Vector((0, 1 if c.y > 0 else -1, 0)) if abs(c.y) > 0.15 else d
    cam.location = c + lat * 0.6 + d * 0.25 + Vector((0, 0, 1.7))
    cam.rotation_euler = (c - Vector((0, 0, 0.15)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    f = f"{out}_{i}.png"
    s.render.filepath = f
    bpy.ops.render.render(write_still=True)
    files.append(f)
    print("SHOT", i, o.name)
print("HATCHCU", " ".join(files))
