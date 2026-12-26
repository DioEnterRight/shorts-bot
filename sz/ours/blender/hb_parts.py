"""hb_parts.py: shapes shared by mailbox_red, stone_cross, ship_cannon, log_raft, clay_pots, stone_crypt, earth_mound: raised lettering, a section carried along X, a rough stone, a rough block. Metres, +Y up, +Z front."""
import math

import bmesh
import bpy
import shapes as S
from mathutils import Vector, noise


def text(s, size, at, node="", mat="gilt", depth=.003, rot=None, fat=.012, space=1.0):
    """one line of raised letters in Blender's own font, facing +Z, its back on the face at `at` (turn it with rot)"""
    cu = bpy.data.curves.new("t", "FONT")
    cu.body, cu.size, cu.align_x, cu.align_y = s, size, "CENTER", "CENTER"
    cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = depth / 2, .0004, 1, 3
    cu.offset, cu.space_character = size * fat, space
    tmp = bpy.data.objects.new("t", cu)
    bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.translate(bm, vec=(0, 0, depth / 2), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    return S._add(me, node, mat, at=at, rot=rot)


def prism(pts, x0, x1, node="", mat="brass", bevel=.001, angle=40):
    """a closed section [(z, y)] carried from x0 to x1"""
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for z, y in pts]
    b = [bm.verts.new((x1, y, z)) for z, y in pts]
    n = len(pts)
    for i in range(n):
        bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])
    bm.faces.new(a[::-1])
    bm.faces.new(b)
    return S._add(S._from_bm(bm), node, mat, bevel, 2, angle=angle)


def arc(cz, cy, r, a0, a1, n=20):
    """points (z, y) on a circle: 0 degrees = +Z, 90 = up"""
    return [(cz + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def rock(at, size, seed, node="", mat="stone", sub=4, amp=(.20, .09, .035), flat=None, rot=None, angle=70):
    """a stone: a ball of the given size (x, y, z) pushed in and out by noise; flat = the lowest share of its height that is cut level (it sits on the ground)"""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    off = Vector((seed * 3.7, seed * 1.9, seed * 5.3))
    for v in bm.verts:
        d = v.co.normalized()
        k = 1 + amp[0] * noise.noise(d * 1.4 + off) + amp[1] * noise.noise(d * 3.5 + off) + amp[2] * noise.noise(d * 10 + off)
        v.co = Vector((d.x * size[0] / 2 * k, d.y * size[1] / 2 * k, d.z * size[2] / 2 * k))
        if flat is not None:
            v.co.y = max(v.co.y, -size[1] / 2 * flat)
    return S._add(S._from_bm(bm), node, mat, at=at, rot=rot, angle=angle)
