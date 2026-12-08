"""look_ab.py -- <out.png> <glb A> <glb B> [yaw deg] : renders two GLBs side by side in headless Blender (EEVEE, same sun,
sky, ground and a camera framed on the larger one), at rest pose (no part moved). Rule 6 proof: an old asset is replaced
only when the side-by-side shows the new one is better. A = before (e.g. `git show HEAD:<glb>`), B = after."""
import math
import os
import sys

import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
out, glbs = a[0], a[1:3]
yaw = math.radians(float(a[3])) if len(a) > 3 else math.radians(-35)
s = bpy.context.scene
for o in list(s.objects):
    bpy.data.objects.remove(o)
s.render.engine = "BLENDER_EEVEE"
s.render.resolution_x, s.render.resolution_y = 1100, 560
s.view_settings.view_transform = "AgX"
w = bpy.data.worlds.new("w")
s.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.68, 0.85, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
bpy.ops.object.light_add(type="SUN", rotation=(math.radians(42), 0, math.radians(-35)))
bpy.context.object.data.energy = 3.2
bpy.ops.mesh.primitive_plane_add(size=400)
g = bpy.data.materials.new("ground")
g.use_nodes = True
g.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.36, 0.38, 0.33, 1)
bpy.context.object.data.materials.append(g)

boxes = []
for k, f in enumerate(glbs):
    before = set(s.objects)
    bpy.ops.import_scene.gltf(filepath=f)
    new = [o for o in s.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    bpy.context.view_layer.update()
    vs = [o.matrix_world @ v.co for o in new if o.type == "MESH" for v in o.data.vertices]
    lo = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    hi = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    boxes.append((roots, lo, hi))
span = max(max((h - l).x, (h - l).y) for _, l, h in boxes)
height = max((h - l).z for _, l, h in boxes)
gap = span * 1.25
for k, (roots, lo, hi) in enumerate(boxes):
    c = (lo + hi) / 2
    for r in roots:
        r.location.x += (k - 0.5) * gap - c.x
        r.location.y -= c.y
bpy.ops.object.camera_add()
cam = bpy.context.object
s.camera = cam
cam.data.lens = 50
d = max(gap * 2.9, height * 2.6) * 1.15                          # both models whole in frame
tgt = Vector((0, 0, height * 0.45))
up = float(os.environ.get("AB_UP", "0.32"))   # camera height as a share of its distance (1.0+ looks down on roofs)
cam.location = tgt + Vector((math.sin(yaw) * d * 0.35, -math.cos(yaw) * d, d * up))
cam.rotation_euler = (tgt - cam.location).to_track_quat("-Z", "Y").to_euler()
s.render.filepath = out
bpy.ops.render.render(write_still=True)
print("LOOKAB", out)
