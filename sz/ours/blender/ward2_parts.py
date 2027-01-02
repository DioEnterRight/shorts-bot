"""ward2_parts.py: helpers of the ward tray, tea glass, table and locker (ward_tray.py …). ward_parts.py gives the bent tubes and shells; here: soft normals for round things,
rounded-rectangle shells by inset and height, a lumpy ball (cotton), a fluted screw cap."""
import math

import bmesh
import numpy as np
from mathutils import Vector, noise
import shapes as S
import ward_parts as P

_finish = S._finish


def _soft(ob, uv, longest):
    """shapes.py marks every bend over 40 degrees as a crease, which cuts rolled rims and balls into facets; parts with uv "round" keep bends under 70 degrees smooth"""
    if uv != "round":
        return _finish(ob, uv, longest)

    class Soft:
        log, pi = math.log, math.pi
        radians = staticmethod(lambda d: math.radians(70 if d == 40 else d))
    S.math = Soft
    try:
        return _finish(ob, "box", longest)
    finally:
        S.math = math


S._finish = _soft


def soften():
    """every part built so far with a plain box projection gets the soft normals"""
    S.PARTS[:] = [(ob, nd, mat, "round" if uv == "box" else uv, o) for ob, nd, mat, uv, o in S.PARTS]


def rect_shell(hx, hz, r, prof, at=(0, 0, 0), node="", mat="steel", n=8):
    """a dish of rounded-rectangle rings: prof = [(inset from the outline, height)], outside first, then over the rim and back inside; both ends are capped"""
    x0, y0, z0 = at
    rings = [[(x0 + x, y0 + y, z0 + z) for x, z in P.rounded(hx - d, hz - d, max(.004, r - d), 0, n)] for d, y in prof]
    return P.shell(rings, node, mat)


def rect_loop(hx, hz, r, y, at=(0, 0, 0), n=8):
    x0, y0, z0 = at
    return [(x0 + x, y0 + y, z0 + z) for x, z in P.rounded(hx, hz, r, 0, n)]


def lump(at, r, node="", mat="cotton", amp=.22, seed=1, squash=.85, subdiv=4):
    """a soft lumpy ball: an icosphere pushed in and out by noise"""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1)
    off = Vector((seed * 7.3, seed * 3.1, seed * 5.7))
    for v in bm.verts:
        d = v.co.normalized()
        k = 1 + amp * .8 * noise.noise(d * 1.6 + off) + amp * .5 * noise.noise(d * 3.6 + off) + amp * .22 * noise.noise(d * 8.5 + off)
        v.co = Vector((d.x * r * k, d.y * r * k * squash, d.z * r * k))
    return S._add(S._from_bm(bm), node, mat, at=at)


def fluted(at, r, h, node="", mat="cap", n=36, deep=.05):
    """a screw cap with its grip flutes and a rounded shoulder"""
    x0, y0, z0 = at

    def ring(k, y, flute=True):
        return [(x0 + r * k * (1 - (deep if flute and i % 2 else 0)) * math.cos(math.pi * i / n), y0 + y, z0 + r * k * (1 - (deep if flute and i % 2 else 0)) * math.sin(math.pi * i / n)) for i in range(2 * n)]
    return P.shell([ring(.93, 0, False), ring(1, .0008), ring(1, h - .0016), ring(.94, h - .0004, False), ring(.80, h, False), ring(.55, h + .0002, False)], node, mat)


def band(hx, hz, r, prof, at=(0, 0, 0), node="", mat="steel", n=8):
    """a closed frame: a section [(inset, height)] carried round a rounded rectangle (an edge trim, a moulded lip); the section goes outside first, then over the top and back inside"""
    x0, y0, z0 = at
    bm = bmesh.new()
    rings = [[bm.verts.new((x0 + x, y0 + y, z0 + z)) for x, z in P.rounded(hx - d, hz - d, max(.002, r - d), 0, n)] for d, y in prof]
    m = len(rings[0])
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for i in range(m):
            bm.faces.new([a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]])
    return S._add(S._from_bm(bm), node, mat, angle=50)
