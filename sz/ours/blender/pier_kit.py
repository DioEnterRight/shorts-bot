"""pier_kit.py: what the three pier scripts share (pier.py, pier_booth.py, pier_things.py): measures, board shapes with their own grain, copies of one shape (written as PLACES beside the mesh pack), short makers.
Frame: metres, +Y up, y = 0 the sea bed (foot of the piles), the water at half tide at W, the deck's top at DK; +Z toward the shore, -Z out to sea; x = z = 0 the middle of the section."""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector, noise

import shapes as S
import ward_parts as P

R = random.Random(1904)
W, DK, HL, HW = 2.30, 5.50, 6.40, 3.05         # water, top of the deck, half length, half width of the planks
BAY = 4.267                                    # 14 ft from bent to bent
PLACES = {}                                    # shape -> [[x, y, z, qx, qy, qz, qw, sx, sy, sz, tone], ...]


def turn(rot):
    m = Matrix.Identity(4)
    for ax, deg in rot or ():
        m = m @ Matrix.Rotation(math.radians(deg), 4, ax)
    return m


def place(shape, at, rot=(), s=1.0, tone=None):
    q = turn(rot).to_quaternion()
    s = s if isinstance(s, (tuple, list)) else (s, s, s)
    PLACES.setdefault(shape, []).append([round(v, 4) for v in (*at, q.x, q.y, q.z, q.w, *s, R.uniform(.84, 1.12) if tone is None else tone)])


def proto(shape):
    """a shape that is only copied: a node of its own round its own zero"""
    return S.node("copy " + shape, (0, 0, 0), alone=True)


def grain(ax=None):
    return ("grain", R.random() * 3, R.random() * 3, ax)


def bar(w, h, d, at, node="", mat="deck", name=None, bevel=.005, rot=None, ax=None, longest=.6, seg=1):
    """a board or a beam: the grain along its longest side (or along ax), its own piece of the wood"""
    with S.part(**{k: v for k, v in (("name", name), ("longest", longest)) if v}):
        return S.box(w, h, d, at, node, mat, bevel, rot, seg, grain(ax))


def named(name, longest=None):
    return S.part(**{k: v for k, v in (("name", name), ("longest", longest)) if v})


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def put(name, make, at, rot=(), parent="", **o):
    """a thing made round its own zero, then turned and set down as a node of its own"""
    nd, n = S.node(name, at, parent=parent, alone=True), len(S.PARTS)
    make(nd, **o)
    m = Matrix.Translation(Vector(at)) @ turn(rot)
    for q in S.PARTS[n:]:
        q[0].data.transform(m)
    return nd


def bolt(at, r=.013, node="", mat="rust", axis="Z", name="bolt"):
    """a washer and a square nut on it"""
    turnto = {"Z": [], "-Z": [("Y", 180)], "X": [("Y", 90)], "-X": [("Y", -90)], "Y": [("X", -90)], "-Y": [("X", 90)]}[axis]
    m = turn(turnto)
    with named(name):
        S.cyl(r * 2.0, .005, Vector(at) + m @ Vector((0, 0, .0025)), node, mat, "Z", 10, 0, rot=turnto)
        S.box(r * 2, r * 2, r * 1.1, Vector(at) + m @ Vector((0, 0, .005 + r * .55)), node, mat, .002, [*turnto, ("Z", R.uniform(0, 90))], 1)
        S.cyl(r * .55, .008, Vector(at) + m @ Vector((0, 0, .005 + r * 1.1 + .003)), node, mat, "Z", 7, 0, rot=turnto)


def screw(at, r, node, mat, axis="Z", deg=20):
    """a slotted screw head; its slot is a bar let into the dome"""
    t = {"Z": [], "-Z": [("Y", 180)], "X": [("Y", 90)], "-X": [("Y", -90)]}[axis]
    m = turn(t)
    S.cyl(r, r * .5, Vector(at) + m @ Vector((0, 0, r * .25)), node, mat, "Z", 14, r * .15, rot=t)
    S.box(r * 1.7, r * .28, .0026, Vector(at) + m @ Vector((0, 0, r * .5 - .0010)), node, "slot", 0, [*t, ("Z", deg)], 1)


def trunk(node, r0, r1, h, seed, seg=18, rings=12, mat="pile", name="pile"):
    """a round pile: not quite round, not quite straight, its thick end up"""
    bm = bmesh.new()
    rows = []
    for j in range(rings + 1):
        y = h * j / rings
        r = r0 + (r1 - r0) * j / rings
        bx, bz = (.012 * noise.noise(Vector((seed, y * .5, k))) * min(1, (h - y) * 2) for k in (0, 7))
        rows.append([bm.verts.new((bx + r * q * math.cos(a), y, bz + r * q * math.sin(a))) for i in range(seg)
                     for a in [2 * math.pi * i / seg] for q in [1 + .05 * noise.noise(Vector((math.cos(a) * 1.4 + seed * 3, y * .7, math.sin(a) * 1.4)))]])
    lay = bm.loops.layers.uv.new("UVMap")
    for j in range(rings):
        for i in range(seg):
            f = bm.faces.new([rows[j][i], rows[j + 1][i], rows[j + 1][(i + 1) % seg], rows[j][(i + 1) % seg]])
            for lp, (a, b) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))):
                lp[lay].uv = (a / seg * 1.05, h * b / rings)
    for row, up in ((rows[0], False), (rows[-1], True)):
        f = bm.faces.new(row[::-1] if up else row)
        for lp in f.loops:
            lp[lay].uv = (lp.vert.co.x, lp.vert.co.z)
    me = bpy.data.meshes.new("m")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    with named(name, .55):
        return S._add(me, node, mat, uv="strip")
