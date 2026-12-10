"""rv_clip.py: import GLBs, pose each hinge/slide part at v in VS (env RVCLIP_VS, default 0.5,1.0), report body triangles the part intersects
away from its hinge line (sweep collisions: casement into a bunk, door into a wall). Usage: blender -b -P rv_clip.py -- a.glb b.glb"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import closest_point_on_tri

VS = tuple(float(x) for x in os.environ.get('RVCLIP_VS', '0.5,1.0').split(','))  # pose values to test
NEAR = 0.2


def gl2bl(v):
    return Vector((v[0], -v[2], v[1]))


def tri_bm(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = ev.to_mesh()
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(obj.matrix_world)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    ev.to_mesh_clear()
    return bm


def mats_of(obj):
    return [m.name if m else '?' for m in obj.data.materials]


res = {}
for path in sys.argv[sys.argv.index('--') + 1 :]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    parts = [o for o in objs if 'kit_kind' in o]
    body = [o for o in objs if 'kit_kind' not in o]
    bpy.context.view_layer.update()
    bodybm = []
    for b in body:
        bm = tri_bm(b)
        bodybm.append((b, bm, BVHTree.FromBMesh(bm), mats_of(b)))
    name = path.replace('\\', '/').split('/')[-1]
    out = {}
    for p in parts:
        kind = p['kit_kind']
        if kind not in ('hinge', 'slide'):
            continue
        ax = gl2bl(list(p['kit_axis'])).normalized()
        lo, hi = float(p.get('kit_lo', 0)), float(p.get('kit_hi', 90))
        p.rotation_mode = 'QUATERNION'
        q0 = p.rotation_quaternion.copy()
        l0 = p.location.copy()
        piv = p.matrix_world.translation.copy()
        hits = {}
        for v in VS:
            if kind == 'hinge':
                p.rotation_quaternion = q0 @ Quaternion(ax, math.radians(lo + v * (hi - lo)))
            else:
                p.location = l0 + ax * (v * hi)
            bpy.context.view_layer.update()
            pbm = tri_bm(p)
            pt = BVHTree.FromBMesh(pbm)
            wax = (p.parent.matrix_world.to_3x3() @ ax).normalized() if p.parent else ax
            for b, bbm, bt, mts in bodybm:
                bbm.faces.ensure_lookup_table()
                pbm.faces.ensure_lookup_table()
                for i, j in pt.overlap(bt):
                    f = bbm.faces[j]
                    pc = pbm.faces[i].calc_center_median()
                    vv = [x.co for x in f.verts]
                    c = closest_point_on_tri(pc, vv[0], vv[1], vv[2])
                    if kind == 'hinge':
                        d = c - piv
                        dist = (d - wax * d.dot(wax)).length
                        if dist < NEAR:
                            continue
                    m = mts[f.material_index] if f.material_index < len(mts) else '?'
                    key = (v, m)
                    h = hits.setdefault(key, [0, None, 0.0])
                    h[0] += 1
                    dd = c - piv
                    far = (dd - wax * dd.dot(wax)).length if kind == 'hinge' else 9
                    if far >= h[2]:
                        h[2] = far
                        h[1] = tuple(round(x, 2) for x in c)
            pbm.free()
        p.rotation_quaternion = q0
        p.location = l0
        bpy.context.view_layer.update()
        if hits:
            out[p.name] = sorted([(k[0], k[1], h[0], (h[1], round(h[2], 2))) for k, h in hits.items()])
    res[name] = out
    for _, bm, _, _ in bodybm:
        bm.free()

for n, o in res.items():
    print('RVCLIP', n, 'parts_hit', len(o))
    for pn, rows in o.items():
        agg = {}
        for v, m, cnt, c in rows:
            agg.setdefault(v, []).append(f"{m}:{cnt}@{c}")
        print('RVCLIP   ', pn, ' | '.join(f"v{v}: " + ', '.join(a[:4]) for v, a in sorted(agg.items())))
