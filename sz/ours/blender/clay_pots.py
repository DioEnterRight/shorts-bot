"""clay_pots.py: Indian unglazed earthen pots (ACM C-1124: 18 cm high, 22.5 cm across, mouth 13.3 cm; round base): a stack of three, two water pots side by side, straw rings, a saucer lid. Every pot has a wall and an
inside of its own. Output clay_pots_mesh.js; module lib/en/props/clay_pots.js."""
import math
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
from mathutils import Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
# the measured pot in its own units (metres): (radius, height) up the outside from the middle of the round base to the lip
OUTER = [(0, 0), (.026, .0015), (.052, .0075), (.076, .019), (.095, .034), (.107, .052), (.1125, .074), (.110, .096), (.100, .117), (.084, .134), (.068, .146), (.0605, .153), (.0600, .160), (.0650, .168), (.0725, .1735), (.0750, .1772), (.0730, .1800)]
INNER = [(.0690, .1800), (.0655, .1760), (.0565, .1640), (.0525, .1540), (.0545, .1470), (.0760, .1330), (.0930, .1140), (.1025, .0950), (.1045, .0740), (.0990, .0540), (.0875, .0380), (.0690, .0250), (.0470, .0145), (.0230, .0095), (0, .0085)]


def smooth(pts, n=4):
    """more points on the same curve (Catmull-Rom), so that the belly of a pot has no corners"""
    out = []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for j in range(n):
            t = j / n
            out.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    out.append(pts[-1])
    return [(max(0, r), y) for r, y in out]


def turned(prof, at, k, name, mat, seed, seg=64, node=""):
    """a profile turned round Y, scaled by k, hand-beaten a little out of true; the picture goes round it (u) and up it (v)"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    rings, up = [], [0]
    for a, b in zip(prof, prof[1:]):
        up.append(up[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    for r, y in prof:
        if r < 1e-6:
            rings.append([bm.verts.new((at[0], at[1] + y * k, at[2]))])
            continue
        ring = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            q = Vector((math.cos(a) * 1.7, y * 9, math.sin(a) * 1.7 + seed * 3.1))
            w = 1 + (.012 * noise.noise(q) + .003 * noise.noise(q * 3.7)) * (.35 if y > .15 or (seed == 7 and y > .012) else 1)
            ring.append(bm.verts.new((at[0] + r * k * w * math.cos(a), at[1] + y * k + .0012 * noise.noise(q * 2 + Vector((5, 1, 2))) * (y > .05), at[2] + r * k * w * math.sin(a))))
        rings.append(ring)
    for j, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(seg):
            n = (i + 1) % seg
            u0, u1 = i / seg * .72, (i + 1) / seg * .72      # once round = one width of the picture: no step where it closes
            if len(a) == 1:
                f, uvs = bm.faces.new([a[0], b[i], b[n]]), [((u0 + u1) / 2, up[j]), (u0, up[j + 1]), (u1, up[j + 1])]
            elif len(b) == 1:
                f, uvs = bm.faces.new([a[i], b[0], a[n]]), [(u0, up[j]), ((u0 + u1) / 2, up[j + 1]), (u1, up[j])]
            else:
                f, uvs = bm.faces.new([a[i], b[i], b[n], a[n]]), [(u0, up[j]), (u0, up[j + 1]), (u1, up[j + 1]), (u1, up[j])]
            for lp, uv in zip(f.loops, uvs):
                lp[lay].uv = (uv[0] + seed * .13, uv[1] * k)
    import bpy      # the winding above faces out of the clay whichever way the profile runs: no recalc (it guesses wrongly on an open bowl)
    me = bpy.data.meshes.new("t")
    bm.to_mesh(me)
    bm.free()
    with S.part(name=name, longest=.08):
        S._add(me, node, mat, angle=55, uv="strip")


def lip_up(prof):
    return prof


def pot(at, k, tag, seed, inside="clayin"):
    turned(smooth(OUTER, 3), at, k, f"pot {tag}", "clay", seed)
    turned([(.0730, .1800), (.0712, .1806), (.0690, .1800)], at, k, f"pot {tag}", "clay", seed)      # the flat of the lip
    turned(smooth(INNER, 3), at, k, f"inside {tag}", inside, seed)


def ring(at, r, tag, seed):
    """a ring of twisted straw: three strands wound round a circle"""
    with S.part(name=f"straw ring {tag}", longest=.04):
        for s in range(3):
            pts = []
            for i in range(120):
                a = 2 * math.pi * i / 120
                b = 11 * a + 2 * math.pi * s / 3
                q = r + .0078 * math.cos(b)
                pts.append((at[0] + q * math.cos(a), at[1] + .0165 + .0078 * math.sin(b), at[2] + q * math.sin(a)))
            P.sweep(pts, .0087, "", "straw", 8, closed=True)


# ── the stack: a big pot on its ring, the measured one in its mouth, a small one on top ──
SX = -.22
ring((SX, 0, 0), .078, "1", 1)
pot((SX, .013, 0), 1.30, "A", 1)
pot((SX + .004, .220, .002), 1.0, "B", 2)
pot((SX - .003, .374, -.001), .80, "C", 3)

# ── the two water pots, side by side, their lips level; the saucer lid lies on the first and goes across to the second ──
DX, EX, Z = .070, .305, .030
for x, tag, seed in ((DX, "D", 4), (EX, "E", 5)):
    ring((x, 0, Z), .060, tag, seed)
    pot((x, .012, Z), 1.0, tag, seed)
    turned([(0, .112), (.050, .112), (.0905, .112), (.0905, .108), (.070, .075), (0, .060)][::-1], (x, .012, Z), 1.0, f"water {tag}", "water", seed)
TOP = .012 + .1806 + .0014
# the knob on a true curve with close steps: five straight pieces looked cut with a knife
KNOB = [(.0135 + .0035 * (1 - math.sin(a)), .0195 - .0075 * math.cos(a)) for a in (math.pi / 2 * i / 6 for i in range(1, 7))] + [(.0135 + .0042 * math.sin(math.pi / 2 * i / 6) ** 1.6, .0195 + .0085 * i / 6) for i in range(1, 7)]
KNOB += [(.0177 * math.cos(a) ** .9 if a < 1.57 else 0, .0280 + .0085 * math.sin(a)) for a in (math.pi / 2 * i / 12 for i in range(1, 13))]
LD = S.node("saucer lid", (DX, TOP, Z))
turned([(0, 0), (.060, 0), (.079, .001), (.084, .006), (.083, .011), (.076, .012), (.060, .0085), (.030, .010), (.0185, .0112), *KNOB], (DX, TOP, Z), 1.0, "saucer lid", "claylid", 7, 96, LD)
S.write(OUT / "clay_pots_mesh.js", longest=.08, reach=.07)
