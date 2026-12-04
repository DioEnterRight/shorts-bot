"""Blender renderer SPIKE (owner's 2026-12-03 goal: "make the renderer blender"). Measures, changes nothing in the bot.

Builds one representative Cons & Coins shot in headless Blender from the kit's own CC0 assets: a lit living room
(KayKit furniture glTF, painted walls, a window), the channel's light rig (warm key + cool fill + rim, 07_BASIC_LIGHT),
two flat 2D character cards (alpha PNG sprites on planes: drawn characters in a lit 3D world, M01/M02), ink outlines
(Freestyle), background focus blur on the subject (M17/M18), 1080x1920. Renders `frames` frames of a slow push-in and
writes per-frame seconds, so EEVEE and Cycles (CPU, the free runners have no GPU) can be compared for speed and look.

  blender -b -P tools/blender_spike.py -- --engine eevee|cycles --frames 6 --cards a.png,b.png --out out/spike
"""

import argparse
import json
import math
import pathlib
import sys
import time

import bpy

ROOT = pathlib.Path(__file__).resolve().parent.parent
MODELS = ROOT / ".claude" / "skills" / "animated-shorts-kit" / "code" / "public" / "models"
INK = (0.141, 0.090, 0.149)  # the kit's ink #241726


def args():
    p = argparse.ArgumentParser()
    p.add_argument("--engine", default="eevee")
    p.add_argument("--frames", type=int, default=6)
    p.add_argument("--samples", type=int, default=32)
    p.add_argument("--cards", default="")
    p.add_argument("--out", default="out/blender_spike")
    p.add_argument("--floor", action="store_true", help="speed floor: no ray tracing, no Freestyle, no focus blur")
    p.add_argument("--percent", type=int, default=100, help="render size in percent of 1080x1920")
    return p.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])


def mat(name, color, rough=0.7, emission=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if emission:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emission
    return m


def box(name, size, loc, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name, o.scale = name, size
    o.data.materials.append(material)
    return o


def model(rel, loc, rot_z=0.0, scale=1.0):
    """import one KayKit glTF (models/index.json path) and place its root objects"""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(MODELS / rel))
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.parent is None:
            o.location = loc
            o.rotation_euler[2] = rot_z
            o.scale = (scale, scale, scale)
    return new


def card(png, loc, height, name):
    """a drawn character: an alpha-textured upright plane facing the camera (-Y), light-reactive with a little face light"""
    img = bpy.data.images.load(str(png))
    w, h = img.size
    bpy.ops.mesh.primitive_plane_add(size=1, location=(loc[0], loc[1], loc[2] + height / 2))
    o = bpy.context.object
    o.name = name
    o.rotation_euler = (math.radians(90), 0, 0)
    o.scale = (height * w / h, height, 1)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
    nt.links.new(t.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.25  # the kit's face light: drawn people never go muddy
    b.inputs["Roughness"].default_value = 0.9
    if hasattr(m, "surface_render_method"):
        m.surface_render_method = "DITHERED"
    elif hasattr(m, "blend_method"):
        m.blend_method = "CLIP"
    o.data.materials.append(m)
    return o


def light(kind, name, loc, target, energy, color, size=1.0):
    d = bpy.data.lights.new(name, kind)
    d.energy, d.color = energy, color
    if kind == "AREA":
        d.size = size
    o = bpy.data.objects.new(name, d)
    bpy.context.collection.objects.link(o)
    o.location = loc
    look = o.constraints.new("TRACK_TO")
    look.target, look.track_axis, look.up_axis = target, "TRACK_NEGATIVE_Z", "UP_Y"
    return o


def build(a):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, a.percent
    sc.render.fps = 30
    plaster, wood, trim = mat("plaster", (0.80, 0.62, 0.46)), mat("floor", (0.42, 0.25, 0.14), 0.45), mat("trim", (0.30, 0.18, 0.12))
    box("floor", (7, 7, 0.1), (0, 1.5, -0.05), wood)
    box("back_wall", (7, 0.1, 3.2), (0, 4.0, 1.6), plaster)
    box("left_wall", (0.1, 7, 3.2), (-3.0, 1.5, 1.6), plaster)
    box("ceiling", (7, 7, 0.1), (0, 1.5, 3.2), plaster)
    box("skirting", (7, 0.05, 0.15), (0, 3.94, 0.075), trim)
    box("window", (0.05, 1.4, 1.2), (-2.94, 2.2, 1.7), mat("window", (0.95, 0.85, 0.65), emission=4.0))
    for rel, loc, rz in (
        ("furniture/couch_pillows.gltf", (1.2, 3.2, 0), math.pi),
        ("furniture/armchair.gltf", (-1.6, 2.6, 0), math.pi * 0.8),
        ("furniture/lamp_standing.gltf", (2.4, 3.4, 0), 0),
        ("furniture/rug_oval_A.gltf", (0, 1.8, 0.01), 0),
        ("furniture/cabinet_medium_decorated.gltf", (-0.6, 3.7, 0), math.pi),
        ("furniture/pictureframe_large_A.gltf", (1.2, 3.94, 1.7), math.pi),
        ("furniture/book_set.gltf", (-0.6, 3.7, 1.0), math.pi),
    ):
        if (MODELS / rel).exists():
            model(rel, loc, rz)
    cards = [pathlib.Path(c) for c in a.cards.split(",") if c]
    people = bpy.data.collections.new("people")  # the cards carry their own drawn outline: Freestyle skips them
    sc.collection.children.link(people)
    for i, (png, x) in enumerate(zip(cards, (-0.55, 0.65))):
        c = card(png, (x, 1.2 + 0.25 * i, 0), 1.45, f"person{i + 1}")
        for col in list(c.users_collection):
            col.objects.unlink(c)
        people.objects.link(c)
    focus = bpy.data.objects.new("focus", None)
    bpy.context.collection.objects.link(focus)
    focus.location = (0, 1.3, 1.15)
    # light rig (07_BASIC_LIGHT): warm key high front-left, cool fill right, rim from behind, warm window spill
    light("AREA", "key", (-2.0, -1.2, 2.8), focus, 650, (1.0, 0.82, 0.62), 1.6)
    light("AREA", "fill", (2.6, -0.8, 1.6), focus, 160, (0.62, 0.74, 1.0), 2.5)
    light("SPOT", "rim", (0.4, 3.4, 2.7), focus, 500, (1.0, 0.9, 0.75))
    light("AREA", "window_spill", (-2.85, 2.2, 1.7), focus, 220, (1.0, 0.85, 0.6), 1.2)
    w = bpy.data.worlds.new("world")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.05, 0.045, 0.06, 1)
    cam_d = bpy.data.cameras.new("cam")
    cam_d.lens, cam_d.sensor_fit = 30, "VERTICAL"
    cam_d.dof.use_dof, cam_d.dof.focus_object, cam_d.dof.aperture_fstop = not a.floor, focus, 2.2
    cam = bpy.data.objects.new("cam", cam_d)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    aim = cam.constraints.new("TRACK_TO")
    aim.target, aim.track_axis, aim.up_axis = focus, "TRACK_NEGATIVE_Z", "UP_Y"
    for f, y in ((1, -3.6), (max(2, a.frames), -3.2)):  # slow push-in (the kit's ~2 s camera move)
        cam.location = (0.35, y, 1.55)
        cam.keyframe_insert("location", frame=f)
    sc.frame_start, sc.frame_end = 1, max(1, a.frames)
    # ink outlines on real edges only (M19/M20)
    sc.render.use_freestyle = not a.floor
    sc.render.line_thickness_mode = "ABSOLUTE"
    sc.render.line_thickness = 1.6
    fs = sc.view_layers[0].freestyle_settings
    ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new("ink")
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new("ink")
    ls.linestyle.color = INK
    ls.select_by_collection, ls.collection, ls.collection_negation = True, people, "EXCLUSIVE"  # a card plane's border is no edge
    # colour: filmic-type tone mapping, gentle contrast (M21)
    for vt, look in (("AgX", "AgX - Medium High Contrast"), ("AgX", "Medium High Contrast"), ("Filmic", "Medium High Contrast")):
        try:
            sc.view_settings.view_transform = vt
            sc.view_settings.look = look
            break
        except TypeError:
            continue
    engines = bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys()
    if a.engine == "cycles":
        sc.render.engine = "CYCLES"
        sc.cycles.device = "CPU"
        sc.cycles.samples = a.samples
        sc.cycles.use_denoising = True
        sc.cycles.max_bounces = 4
    else:
        sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
        sc.eevee.taa_render_samples = a.samples
        for k, v in (("use_raytracing", not a.floor), ("use_shadows", True), ("use_gtao", not a.floor)):
            if hasattr(sc.eevee, k):
                setattr(sc.eevee, k, v)
    sc.render.image_settings.file_format = "PNG"
    return sc


def main():
    a = args()
    out = pathlib.Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    t0 = time.perf_counter()
    sc = build(a)
    setup = time.perf_counter() - t0
    times = []
    for f in range(sc.frame_start, sc.frame_end + 1):
        sc.frame_set(f)
        sc.render.filepath = str(out / f"{a.engine}_{f:03d}.png")
        t = time.perf_counter()
        bpy.ops.render.render(write_still=True)
        times.append(round(time.perf_counter() - t, 2))
        print(f"SPIKE {a.engine} frame {f}: {times[-1]} s", flush=True)
    steady = times[1:] or times
    rep = {
        "engine": sc.render.engine,
        "blender": bpy.app.version_string,
        "samples": a.samples,
        "setup_s": round(setup, 1),
        "floor": a.floor,
        "size": f"{1080 * a.percent // 100}x{1920 * a.percent // 100}",
        "frame_s": times,
        "steady_mean_s": round(sum(steady) / len(steady), 2),
        "est_60s_video_min_1_job": round(sum(steady) / len(steady) * 1800 / 60, 1),
        "est_60s_video_min_6_jobs": round(sum(steady) / len(steady) * 1800 / 60 / 6, 1),
    }
    (out / f"{a.engine}_timing.json").write_text(json.dumps(rep, indent=1))
    try:  # a small preview + a full-resolution crop of the people (ink quality) for slow downloads
        last = bpy.data.images.load(str(out / f"{a.engine}_{sc.frame_end:03d}.png"))
        last.scale(540, 960)
        last.filepath_raw = str(out / f"preview_{a.engine}.png")
        last.save()
    except Exception as e:  # noqa: BLE001
        print(f"preview failed: {e}")
    print("SPIKE RESULT " + json.dumps(rep), flush=True)


if __name__ == "__main__":
    main()
