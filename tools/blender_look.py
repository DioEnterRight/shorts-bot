"""Blender LOOK TEST (owner's 2026-12-03 goal: "make the renderer blender"). Measures, changes nothing in the bot.

Renders one frame of a REAL compiled kit plan in headless Blender: the kit's own lit 3D scene of that frame, exported by
the kit (engine/render/sceneDump.tsx -> scene.glb + scene.json: camera, lights, sky, fog), rebuilt here with the same
camera and the same light rig, so a Remotion still and a Blender still of the same frame can be compared side by side.
Drawn people stay flat unlit cards (M01/M02); only the world is shaded by Blender.

  blender -b -P tools/blender_look.py -- --dump DIR --out OUT.png [--engine eevee|cycles] [--shade auto|toon|pbr]
         [--samples 32] [--percent 100] [--exposure 0] [--ink] [--repeat 1]

Blender renders linear light (Standard, no look) to a float EXR; the kit's own tone curve (scene.json gl: three.js
ACESFilmicToneMapping, copied from three's tonemapping_pars_fragment) and the sRGB encode are applied here, so the two
renderers are judged through the same curve. --repeat N renders N times and reports each (the first one compiles shaders).
--shade auto (default): a reel plan's dump (scene.json style "reel") renders pbr, any other toon. pbr keeps the kit's
own materials (reel PBR, clearcoat, metal) and lights them with the plan's HDRI too (scene.json env, look/reelEnv).
"""

import argparse
import json
import math
import pathlib
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

KIT_HDRI = pathlib.Path(__file__).resolve().parents[1] / ".claude/skills/animated-shorts-kit/code/public/textures/hdri"
INK = (0.0273, 0.0091, 0.0194)  # the kit's ink #241726 (linear)
Y_UP_TO_Z_UP = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # the glTF importer's axis change


def args():
    p = argparse.ArgumentParser()
    p.add_argument("--dump", default="", help="folder with scene.glb + scene.json (look test: one still)")
    p.add_argument("--out", default="", help="look test: the PNG to write")
    p.add_argument("--seq", default="", help="renderer: folder of f<frame>.glb + .json from the kit's scene dump")
    p.add_argument("--exr-dir", default="", help="renderer: where f<frame>.exr (linear, half float) go")
    p.add_argument("--clean", action="store_true", help="renderer: delete each dump once its frame is rendered")
    p.add_argument("--engine", default="eevee")
    p.add_argument("--shade", default="auto", choices=["auto", "toon", "pbr"])
    p.add_argument("--samples", type=int, default=32)
    p.add_argument("--percent", type=int, default=100)
    p.add_argument("--exposure", type=float, default=0.0)
    p.add_argument("--ink", action="store_true")
    p.add_argument("--repeat", type=int, default=1)
    return p.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])


def lin(hexs):
    """'#rrggbb' sRGB -> linear RGB"""
    c = [int(hexs[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def v3(p):
    """three.js position (Y up) -> Blender (Z up)"""
    return Y_UP_TO_Z_UP @ Vector(p)


def is_unlit(m):
    """the importer's KHR_materials_unlit graph (Light Path mix of emission/background): the drawn cards + basic props"""
    return m.node_tree and any(n.type == "LIGHT_PATH" for n in m.node_tree.nodes)


def toon(m):
    """world material -> the kit's look: Blender's own light (shadows, GI, AO) through Shader to RGB, banded like the
    kit's MeshToon gradient, times the material's colour (texture or factor)"""
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
    if not bsdf or not out:
        return
    col_in, alpha_in = bsdf.inputs["Base Color"], bsdf.inputs["Alpha"]
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    s2r = nt.nodes.new("ShaderNodeShaderToRGB")
    nt.links.new(diff.outputs[0], s2r.inputs[0])
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(s2r.outputs["Color"], bw.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")  # light amount -> 3 soft bands (shadow / mid / lit), like the kit's toon
    ramp.color_ramp.interpolation = "EASE"
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.34, 0.34, 0.36, 1)
    e[1].position, e[1].color = 0.62, (1.0, 1.0, 1.0, 1)
    mid = e.new(0.22)
    mid.color = (0.62, 0.62, 0.64, 1)
    e.new(0.95).color = (1.15, 1.15, 1.15, 1)
    nt.links.new(bw.outputs[0], ramp.inputs[0])
    hue = nt.nodes.new("ShaderNodeMix")  # keep the light's colour (warm sun / cool sky) on top of the bands
    hue.data_type, hue.blend_type = "RGBA", "MULTIPLY"
    hue.inputs[0].default_value = 1.0
    nt.links.new(ramp.outputs["Color"], hue.inputs[6])
    # the light's own colour at full strength (incoming light / its luminance: white light = 1,1,1), like the kit's
    # MeshToon where the albedo is multiplied by the coloured light (a warm lamp turns a teal shade green)
    lum = nt.nodes.new("ShaderNodeMath")
    lum.operation = "MAXIMUM"
    nt.links.new(bw.outputs[0], lum.inputs[0])
    lum.inputs[1].default_value = 1e-4
    chroma = nt.nodes.new("ShaderNodeVectorMath")
    chroma.operation = "DIVIDE"
    nt.links.new(s2r.outputs["Color"], chroma.inputs[0])
    nt.links.new(lum.outputs[0], chroma.inputs[1])
    nt.links.new(chroma.outputs[0], hue.inputs[7])
    paint = nt.nodes.new("ShaderNodeMix")
    paint.data_type, paint.blend_type = "RGBA", "MULTIPLY"
    paint.inputs[0].default_value = 1.0
    nt.links.new(hue.outputs[2], paint.inputs[6])
    if col_in.is_linked:
        nt.links.new(col_in.links[0].from_socket, paint.inputs[7])
    else:
        paint.inputs[7].default_value = col_in.default_value
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(paint.outputs[2], em.inputs[0])
    if alpha_in.is_linked or alpha_in.default_value < 1:
        tr, mix = nt.nodes.new("ShaderNodeBsdfTransparent"), nt.nodes.new("ShaderNodeMixShader")
        if alpha_in.is_linked:
            nt.links.new(alpha_in.links[0].from_socket, mix.inputs[0])
        else:
            mix.inputs[0].default_value = alpha_in.default_value
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
    else:
        nt.links.new(em.outputs[0], out.inputs["Surface"])


def light(kind, name, loc, energy, color, aim=None, **kw):
    d = bpy.data.lights.new(name, kind)
    d.energy, d.color = energy, color
    for k, v in kw.items():
        setattr(d, k, v)
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    if aim is not None:
        o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


_SUN_AZ = {}


def shade_for(shade, side):
    """--shade auto: a reel plan's dump (sidecar style "reel") -> pbr, any other -> toon; toon / pbr as given"""
    return shade if shade != "auto" else ("pbr" if side.get("style") == "reel" else "toon")


def hdri(nt, env, key_az):
    """the reel HDRI as a world Background (look/reelEnv): same file, same strength, turned about the vertical so its
    sun sits on the kit's key light (key_az = the key's azimuth in Blender, radians) -> the Background node"""
    img = bpy.data.images.load(str(KIT_HDRI / f"{env['hdri']}.hdr"), check_existing=True)
    if env["hdri"] not in _SUN_AZ:  # the brightest texel of the upper half = the sun, like reelEnv.sunAzimuth
        w, h = img.size
        px = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(px)
        lum = (px.reshape(h, w, 4)[h // 2 :, :, :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)).max(axis=0)
        _SUN_AZ[env["hdri"]] = (0.5 - int(lum.argmax()) / w) * 2 * math.pi  # Blender equirect: u = 0.5 - atan2(y, x) / 2pi
    tc, mp, tex, bg = (nt.nodes.new(t) for t in ("ShaderNodeTexCoord", "ShaderNodeMapping", "ShaderNodeTexEnvironment", "ShaderNodeBackground"))
    mp.inputs["Rotation"].default_value[2] = _SUN_AZ[env["hdri"]] - key_az  # the Mapping turns the lookup: world az = tex az - rot
    tex.image = img
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = float(env["intensity"])
    return bg


def build(a, side, glb):
    shade = shade_for(a.shade, side)
    reel = side.get("style") == "reel"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=str(glb))
    for o in list(bpy.data.objects):  # the dump's own lights / cameras: rebuilt below from the sidecar
        if o.type in ("LIGHT", "CAMERA"):
            bpy.data.objects.remove(o)
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        if hasattr(m, "surface_render_method"):
            m.surface_render_method = "DITHERED"
        if shade == "toon" and not is_unlit(m):
            toon(m)
        elif shade == "pbr" and not reel and not is_unlit(m):  # look test on a kit plan: toon-ish matte; reel: as made
            b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if b:
                b.inputs["Roughness"].default_value = max(0.6, b.inputs["Roughness"].default_value)
    # camera: same place, same vertical field of view
    c = side["camera"]
    cd = bpy.data.cameras.new("cam")
    cd.sensor_fit, cd.clip_start, cd.clip_end = "VERTICAL", c["near"], c["far"]
    cd.angle_y = math.radians(c["fov"])
    cam = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(cam)
    q = c["quat"]  # three.js [x, y, z, w]
    cam.matrix_world = Matrix.Translation(v3(c["pos"])) @ (Y_UP_TO_Z_UP @ Quaternion((q[3], q[0], q[1], q[2])).to_matrix()).to_4x4()
    sc.camera = cam
    # light rig from the kit (look/look.ts LOOK_LIGHTS): three.js physical units -> Blender (sun W/m2 = lux-like I,
    # point W = 4 pi I, ambient / hemisphere = world radiance I / pi)
    amb, sky, ground, key = (0, 0, 0), (0, 0, 0), (0, 0, 0), None
    for i, L in enumerate(side["lights"]):
        col = lin(L["color"])
        if L["type"] == "AmbientLight":
            amb = tuple(x * L["intensity"] / math.pi for x in col)
        elif L["type"] == "HemisphereLight":
            sky = tuple(x * L["intensity"] / math.pi for x in col)
            ground = tuple(x * L["intensity"] / math.pi for x in lin(L["ground"]))
        elif L["type"] == "DirectionalLight":
            o = light("SUN", f"sun{i}", v3(L["pos"]), L["intensity"], col, v3(L["target"]), angle=math.radians(2.5 if L["shadow"] else 8))
            if L["shadow"] and key is None:  # the key light (the one sun with shadows)
                key = v3(L["pos"]) - v3(L["target"])
            o.data.use_shadow = bool(L["shadow"])
        elif L["type"] == "PointLight":
            o = light("POINT", f"lamp{i}", v3(L["pos"]), 4 * math.pi * L["intensity"], col, shadow_soft_size=0.25)
            o.data.use_shadow = bool(L["shadow"])  # like the kit: a lamp casts shadows only when it does there
    w = bpy.data.worlds.new("world")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    # lighting: sky above / ground below (hemisphere) + ambient; camera rays see the plain sky colour like the kit
    geo, sep = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Generated"], sep.inputs[0])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs[1].default_value, mr.inputs[2].default_value = -1, 1
    nt.links.new(sep.outputs["Z"], mr.inputs[0])
    hemi = nt.nodes.new("ShaderNodeMix")
    hemi.data_type = "RGBA"
    hemi.inputs[6].default_value = (*[g + x for g, x in zip(ground, amb)], 1)
    hemi.inputs[7].default_value = (*[s + x for s, x in zip(sky, amb)], 1)
    nt.links.new(mr.outputs[0], hemi.inputs[0])
    lit, seen = nt.nodes.new("ShaderNodeBackground"), nt.nodes.new("ShaderNodeBackground")
    nt.links.new(hemi.outputs[2], lit.inputs[0])
    light_out = lit.outputs[0]
    if shade == "pbr" and side.get("env"):  # reel: the HDRI adds its sky light and reflections, like scene.environment
        add = nt.nodes.new("ShaderNodeAddShader")
        nt.links.new(lit.outputs[0], add.inputs[0])
        nt.links.new(hdri(nt, side["env"], math.atan2(key.y, key.x) if key else 0.0).outputs[0], add.inputs[1])
        light_out = add.outputs[0]
    seen.inputs[0].default_value = (*lin(side["background"] or "#4a86d8"), 1)
    lp, mix, out = nt.nodes.new("ShaderNodeLightPath"), nt.nodes.new("ShaderNodeMixShader"), nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
    nt.links.new(light_out, mix.inputs[1])
    nt.links.new(seen.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    # fog: the kit's linear fog via the mist pass in the compositor
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, a.percent
    if side.get("fog"):
        f = side["fog"]
        vl = sc.view_layers[0]
        vl.use_pass_mist = True
        w.mist_settings.start, w.mist_settings.depth, w.mist_settings.falloff = f["near"], f["far"] - f["near"], "LINEAR"
        sc.use_nodes = True
        ct = sc.node_tree
        ct.nodes.clear()
        rl, comp = ct.nodes.new("CompositorNodeRLayers"), ct.nodes.new("CompositorNodeComposite")
        fm = ct.nodes.new("CompositorNodeMixRGB")
        ct.links.new(rl.outputs["Mist"], fm.inputs[0])
        ct.links.new(rl.outputs["Image"], fm.inputs[1])
        fm.inputs[2].default_value = (*lin(f["color"]), 1)
        ct.links.new(fm.outputs[0], comp.inputs[0])
    # ink on real edges (M19/M20), cards excluded (unlit = they carry their own drawn line)
    if a.ink:
        sc.render.use_freestyle = True
        sc.render.line_thickness_mode, sc.render.line_thickness = "ABSOLUTE", 1.8
        cards = bpy.data.collections.new("cards")
        sc.collection.children.link(cards)
        for o in bpy.data.objects:
            if o.type == "MESH" and o.data.materials and all(m and is_unlit(m) for m in o.data.materials):
                cards.objects.link(o)
        fs = sc.view_layers[0].freestyle_settings
        ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new("ink")
        if ls.linestyle is None:
            ls.linestyle = bpy.data.linestyles.new("ink")
        ls.linestyle.color = INK
        ls.select_by_collection, ls.collection, ls.collection_negation = True, cards, "EXCLUSIVE"
        ls.select_border = False  # open mesh borders (tiles, kerbs) are no outline
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "None"  # judge the renderer, not a tone curve
    sc.view_settings.exposure = a.exposure
    engines = bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys()
    if a.engine == "cycles":
        sc.render.engine = "CYCLES"
        sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = "CPU", a.samples, True, 4
    else:
        sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
        sc.eevee.taa_render_samples = a.samples
        for k, v in (("use_raytracing", False), ("use_shadows", True), ("use_gtao", True)):
            if hasattr(sc.eevee, k):
                setattr(sc.eevee, k, v)
    im = sc.render.image_settings
    im.file_format, im.color_depth, im.color_mode = "OPEN_EXR", "16" if a.seq else "32", "RGB"
    if a.seq:
        im.exr_codec = "ZIP"
    sc.render.film_transparent = False
    return sc


# three.js ACESFilmicToneMapping (r187 tonemapping_pars_fragment.glsl.js); GLSL mat3(c0, c1, c2) * v == v @ [c0, c1, c2]
ACES_IN = np.array([[0.59719, 0.07600, 0.02840], [0.35458, 0.90834, 0.13383], [0.04823, 0.01566, 0.83777]])
ACES_OUT = np.array([[1.60475, -0.10208, -0.00327], [-0.53108, 1.10813, -0.07276], [-0.07367, -0.00605, 1.07602]])


def aces(rgb, exposure=1.0):
    c = (rgb * exposure / 0.6) @ ACES_IN
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081)
    return np.clip(c @ ACES_OUT, 0, 1)


def srgb(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-9), 1 / 2.4) - 0.055)


def finish(exr, png, gl):
    """linear EXR -> the kit's tone curve -> sRGB PNG"""
    im = bpy.data.images.load(str(exr))
    w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float64).reshape(h, w, 4)
    rgb = px[..., :3]
    if (gl or {}).get("toneMapping", 4) == 4:
        rgb = aces(rgb, (gl or {}).get("toneMappingExposure", 1.0))
    out = np.concatenate([srgb(np.clip(rgb, 0, 1)), np.ones((h, w, 1))], axis=2)
    o = bpy.data.images.new("out", w, h, alpha=True, float_buffer=False)
    o.colorspace_settings.name = "Non-Color"
    o.pixels[:] = out.astype(np.float32).ravel()
    o.filepath_raw, o.file_format = str(png), "PNG"
    o.save()


def render(sc, path):
    sc.render.filepath = str(path)
    t = time.perf_counter()
    bpy.ops.render.render(write_still=True)
    return round(time.perf_counter() - t, 2)


def sequence(a):
    """the renderer: every f<frame>.glb in --seq -> f<frame>.exr in --exr-dir (scene-linear; the kit's post chain does the
    rest in the final Remotion pass). Resumable: frames already rendered are skipped. One line per frame + a summary."""
    seq, out = pathlib.Path(a.seq), pathlib.Path(a.exr_dir)
    out.mkdir(parents=True, exist_ok=True)
    frames = sorted(int(p.stem[1:]) for p in seq.glob("f*.json"))
    if not frames:
        raise SystemExit(f"blender_look: no f<frame>.json in {seq}")
    times = []
    for fid in frames:
        exr = out / f"f{fid}.exr"
        if exr.exists():
            continue
        t0 = time.perf_counter()
        side = json.loads((seq / f"f{fid}.json").read_text())
        sc = build(a, side, seq / f"f{fid}.glb")
        sc.render.filepath = str(out / f"f{fid}.part.exr")
        bpy.ops.render.render(write_still=True)
        (out / f"f{fid}.part.exr").replace(exr)
        if a.clean:
            for ext in ("glb", "json"):
                (seq / f"f{fid}.{ext}").unlink(missing_ok=True)
        times.append(round(time.perf_counter() - t0, 2))
        print(f"BLENDER frame {fid}: {times[-1]} s", flush=True)
    rep = {
        "frames": len(frames),
        "rendered": len(times),
        "mean_s": round(sum(times) / max(1, len(times)), 2),
        "blender": bpy.app.version_string,
        "samples": a.samples,
        "percent": a.percent,
    }
    print("BLENDER RESULT " + json.dumps(rep), flush=True)


def main():
    a = args()
    if a.seq:
        return sequence(a)
    side = json.loads((pathlib.Path(a.dump) / "scene.json").read_text())
    out = pathlib.Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    t0 = time.perf_counter()
    sc = build(a, side, pathlib.Path(a.dump) / "scene.glb")
    setup = round(time.perf_counter() - t0, 1)
    rep = {
        "engine": sc.render.engine,
        "shade": shade_for(a.shade, side),
        "ink": a.ink,
        "samples": a.samples,
        "blender": bpy.app.version_string,
        "setup_s": setup,
        "objects": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
    }
    exr = out.with_suffix(".exr")
    rep["frame_s"] = [render(sc, exr) for _ in range(max(1, a.repeat))]
    finish(exr, out, side.get("gl"))
    print("LOOK RESULT " + json.dumps(rep), flush=True)


if __name__ == "__main__":
    main()
