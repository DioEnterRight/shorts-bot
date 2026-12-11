"""posecam.py -- <outbase> <glb> '<poses json>' '<camera json>' : one library GLB posed in headless Blender (EEVEE), one
render per pose from a fixed camera, so a part's motion is judged without the kit's moving lineup camera (rods on a
driver, a prop, a rudder, a sliding sash). Writes <outbase>_<i>.png and prints POSECAM lines.

poses  = [{"drive": 1.0, "door": 1, "rudder": 20}, ...]  keys: a part name, a part group or "drive" (metres along +X;
         every spin part of group 'wheel' turns drive / radius); values as the kit takes them (blender/PARTS.md):
         spin = turns (non-wheel groups) | hinge / slide = 0..1 | turn = degrees.
camera = {"loc": [x, y, z], "at": [x, y, z], "lens": 50, "size": [w, h]}  in the model's Blender frame (Z up, front +X).
The model stays put (drive only turns the wheels), so the strip shows the motion in place."""

import json
import math
import sys

import bpy
from mathutils import Quaternion, Vector

a = sys.argv[sys.argv.index("--") + 1 :]
out, glb, poses, cam_s = a[0], a[1], json.loads(a[2]), json.loads(a[3])
s = bpy.context.scene
for o in list(s.objects):
    bpy.data.objects.remove(o)
s.render.engine = "BLENDER_EEVEE"
s.render.resolution_x, s.render.resolution_y = cam_s.get("size", [640, 420])
s.view_settings.view_transform = "AgX"
w = bpy.data.worlds.new("w")
s.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.62, 0.8, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.85
bpy.ops.object.light_add(type="SUN", rotation=(math.radians(45), 0, math.radians(-40)))
bpy.context.object.data.energy = 3.4
bpy.ops.mesh.primitive_plane_add(size=80)
g = bpy.data.materials.new("ground")
g.use_nodes = True
g.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.4, 0.42, 0.36, 1)
bpy.context.object.data.materials.append(g)
bpy.ops.import_scene.gltf(filepath=glb)
parts = [o for o in s.objects if o.get("kit_kind")]
rest = {o.name: o.rotation_quaternion.copy() if o.rotation_mode == "QUATERNION" else o.rotation_euler.to_quaternion() for o in parts}
rloc = {o.name: o.location.copy() for o in parts}
bpy.ops.object.camera_add()
cam = bpy.context.object
s.camera = cam
cam.data.lens = cam_s.get("lens", 50)
cam.location = Vector(cam_s["loc"])
cam.rotation_euler = (Vector(cam_s["at"]) - cam.location).to_track_quat("-Z", "Y").to_euler()


def bl_axis(o):
    ax = Vector(o["kit_axis"])
    return Vector((ax.x, -ax.z, ax.y)).normalized()  # glTF (Y up) -> Blender (Z up)


files = []
for i, pose in enumerate(poses):
    for o in parts:
        k, grp = o["kit_kind"], o.get("kit_group", "")
        name = o.name.removeprefix("p_")
        v = pose.get(name, pose.get(grp))
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = rest[o.name].copy()
        o.location = rloc[o.name].copy()
        ang, off = 0.0, 0.0
        if k == "spin":
            if grp == "wheel" and "drive" in pose and o.get("kit_radius"):
                ang = pose["drive"] / o["kit_radius"]
            elif v is not None:
                ang = v * 2 * math.pi
        elif v is None:
            continue
        elif k == "hinge":
            ang = math.radians(o["kit_lo"] + v * (o["kit_hi"] - o["kit_lo"]))
        elif k == "turn":
            ang = math.radians(max(o["kit_lo"], min(o["kit_hi"], v)))
        elif k == "slide":
            off = v * o["kit_hi"]
        if ang:
            o.rotation_quaternion = Quaternion(bl_axis(o), ang) @ o.rotation_quaternion
        if off:
            o.location = o.location + bl_axis(o) * off  # parts rest unrotated: the model-frame axis is the local one
    bpy.context.view_layer.update()
    f = f"{out}_{i}.png"
    s.render.filepath = f
    bpy.ops.render.render(write_still=True)
    files.append(f)
    print("POSECAM", i, json.dumps(pose))
print("POSECAM_FILES", " ".join(files))
