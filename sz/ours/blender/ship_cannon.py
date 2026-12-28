"""ship_cannon.py: the 6-pounder of HMS Dartmouth (wrecked 1690), iron, on a wooden sea carriage: a turned gun with its mouldings and a real bore, trunnions under cap squares, stepped and splayed cheeks, transom, two axletrees,
four solid trucks with linch pins, bed and quoin, ring and eye bolts. The breeching rope is made in the module. Muzzle towards +Z, the trunnion axis at z = 0. Output ship_cannon_mesh.js; module lib/en/props/ship_cannon.js."""
import math
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
from hb_parts import prism
from mathutils import Vector

OUT = Path(sys.argv[-1])
S.reset()
YT, YB = .560, .615                    # the trunnion axis, the bore's axis
MZ = 1.205                             # the muzzle face
GN = S.node("gun", (0, YT, 0))
# (distance from the muzzle face, radius), from the cascabel forward
PROF = [(2.29, 0), (2.284, .030), (2.262, .052), (2.238, .056), (2.222, .047), (2.200, .047), (2.176, .060), (2.148, .102), (2.122, .142), (2.116, .1615), (2.072, .1615), (2.068, .150), (2.046, .152), (2.038, .146), (2.022, .146),
        (2.014, .152), (2.000, .150), (1.994, .143), (1.480, .143), (1.470, .140), (1.456, .140), (1.450, .128), (1.440, .128), (1.434, .136), (1.424, .136), (1.420, .1235), (1.072, .1235), (1.066, .1305), (1.052, .1305), (1.046, .121),
        (1.040, .1185), (.240, .0868), (.236, .0962), (.222, .0975), (.214, .0862), (.150, .0845), (.100, .0920), (.060, .1070), (.046, .1090), (.030, .1050), (.012, .0990), (.002, .0920), (0, .0880), (0, .0475), (.006, .0455),
        (1.90, .0455), (1.905, 0)]
with S.part(name="barrel", longest=.11):
    S.lathe([(r, MZ - d) for d, r in PROF], (0, YB, 0), GN, "gun_iron", "Z", 48)
for s in (-1, 1):
    with S.part(name=f"trunnion {'L' if s < 0 else 'R'}", longest=.03):
        S.lathe([(0, .112), (.050, .112), (.050, .130), (.045, .132), (.045, .207), (.042, .211), (0, .211)], (0, YT, 0), GN, "gun_iron", "X", 32, rot=[] if s > 0 else [("Y", 180)])
# the vent in its little field, and the broad arrow
with S.part(name="vent", longest=.02):
    z = MZ - 1.955
    S.box(.030, .006, .055, (0, YB + .1435, z), GN, "gun_iron", .002)
    S.lathe([(0, 0), (.0065, 0), (.0065, .001), (0, .001)], (0, YB + .1466, z), GN, "slot", "Y", 16)
with S.part(name="broad arrow"):
    z = MZ - 1.70
    for x, a in ((-.011, -28), (0, 0), (.011, 28)):
        S.box(.006, .004, .048, (x, YB + .1432, z), GN, "gun_iron", .0012, rot=[("Y", a)])

# ── the carriage ──
def hw(z):
    return .129 - .0447 * z      # half the space between the cheeks: it follows the gun's taper


R_T = .0468
TOP = [(.30, .555), (.052, .560), (R_T + .002, .560)] + [(R_T * math.cos(math.radians(a)), YT - R_T * math.sin(math.radians(a))) for a in range(0, 181, 15)] + [(-R_T - .002, .560),
       (-.27, .560), (-.285, .545), (-.285, .500), (-.52, .500), (-.535, .485), (-.535, .440), (-.74, .440), (-.755, .425), (-.755, .380), (-.965, .380), (-.98, .360)]
BOT = [(-.98, .225), (-.87, .210), (-.69, .210), (-.58, .285), (-.10, .285), (.01, .230), (.27, .230), (.30, .26)]
for s in (-1, 1):
    pts = TOP + BOT
    bm = bmesh.new()
    a = [bm.verts.new((s * hw(z), y, z)) for z, y in pts]
    b = [bm.verts.new((s * (hw(z) + .090), y, z)) for z, y in pts]
    n = len(pts)
    for i in range(n):
        bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])
    bm.faces.new(a[::-1])
    bm.faces.new(b)
    with S.part(name=f"cheek {'L' if s < 0 else 'R'}", longest=.07):
        S._add(S._from_bm(bm), "", "oak", bevel=.006, angle=40, uv=("grain", .3 * s, .1, 2))
    # cap square over the trunnion: strap, two eye bolts, the key
    with S.part(name="cap square", longest=.03):
        x = s * (hw(0) + .045)
        arc_ = [(.0475 * math.cos(math.radians(a)), YT + .0475 * math.sin(math.radians(a))) for a in range(0, 181, 12)]
        outer = [(.110, YT + .001), (.060, YT + .002)] + [(.057 * math.cos(math.radians(a)), YT + .057 * math.sin(math.radians(a))) for a in range(0, 181, 12)] + [(-.060, YT + .002), (-.110, YT + .001)]
        inner = [(-.110, YT - .0005), *[(z, y) for z, y in reversed(arc_)], (.110, YT - .0005)]
        prism(outer + inner, x - .030, x + .030, mat="iron", bevel=.0012)
    for z in (-.090, .090):
        P.sweep([(x, YT - .02, z), (x, YT + .018, z)], .007, "", "iron", 10)
        S.cyl(.013, .006, (x, YT + .0065, z), "", "iron", "Y", 16, .001)
        P.sweep([(x + .016 * math.cos(math.radians(a)), YT + .030 + .016 * math.sin(math.radians(a)), z) for a in range(0, 361, 24)], .0048, "", "iron", 8)
    # bolts through the cheek and ring bolts for breeching and tackle
    for z, y in ((.20, .40), (.20, .29), (-.16, .34), (-.45, .34), (-.66, .30), (-.90, .29)):
        S.lathe([(0, 0), (.017, 0), (.015, .006), (.008, .010), (0, .011)], (s * (hw(z) + .090), y, z), "", "iron", "X", 16, rot=[] if s > 0 else [("Y", 180)])
    for name, z, y, r in (("breeching ring", -.40, .405, .048), ("tackle ring", -.90, .335, .030)):
        with S.part(name=name, longest=.02):
            xo = s * (hw(z) + .090)
            S.cyl(.018, .010, (xo + s * .004, y, z), "", "iron", "X", 16, .002)
            P.sweep([(xo + s * (.012 + .009 * math.cos(math.radians(a))), y + .009 * math.sin(math.radians(a)), z) for a in range(0, 361, 30)], .0050, "", "iron", 8)
            P.sweep([(xo + s * .027, y - r + r * math.cos(math.radians(a)) * 1.0 + .008, z + r * math.sin(math.radians(a))) for a in range(0, 361, 15)], .0085, "", "iron", 10)

with S.part(name="transom", longest=.06):
    S.box(2 * hw(.14) + .03, .170, .085, (0, .305, .140), "", "oak", .006, uv=("grain", .1, .2, 0))
for x in (-.06, .06):
    S.lathe([(0, 0), (.016, 0), (.014, .006), (0, .009)], (x, .33, .1825), "", "iron", "Z", 16)

# axletrees: square beams with round arms for the trucks
for name, z, y, xb, xa, rt, xt in (("fore", .14, .180, .232, .352, .180, .282), ("hind", -.78, .155, .258, .352, .155, .305)):
    with S.part(name=f"{name} axletree", longest=.06):
        S.box(2 * xb, .112, .118, (0, y, z), "", "oak", .008, uv=("grain", .4, .3, 0))
    for s in (-1, 1):
        S.lathe([(0, xb - .01), (.043, xb - .01), (.043, xa - .004), (.038, xa), (0, xa)], (0, y, z), "", "oak", "X", 24, rot=[] if s > 0 else [("Y", 180)])
        with S.part(name="linch pin", longest=.02):
            x = s * (xt + .055)
            S.box(.011, .100, .013, (x, y - .001, z), "", "iron", .002)
            S.box(.013, .014, .026, (x, y + .054, z), "", "iron", .002)
            S.lathe([(.046, 0), (.058, 0), (.058, .005), (.046, .005)], (s * (xt + .046), y, z), "", "iron", "X", 24, rot=[] if s > 0 else [("Y", 180)])
        nd = S.node(f"{name} truck {'L' if s < 0 else 'R'}", (s * xt, y, z))
        with S.part(longest=.05):
            P.ring([(.046, -.044), (.070, -.044), (.076, -.037), (rt - .040, -.037), (rt - .032, -.044), (rt - .008, -.044), (rt, -.036), (rt, .036), (rt - .008, .044), (rt - .032, .044), (rt - .040, .037), (.076, .037), (.070, .044), (.046, .044)], (s * xt, y, z), nd, "truck", "X", 48)
            for i in range(6):
                a = math.radians(60 * i + 20)
                for q in (-1, 1):
                    S.lathe([(0, 0), (.009, 0), (.008, .004), (0, .005)], (s * xt + q * .037, y + .112 * math.cos(a) * rt / .18, z + .112 * math.sin(a) * rt / .18), nd, "iron", "X", 10, rot=[] if q > 0 else [("Y", 180)])

# bed and quoin: the breech rests on the quoin; drawn back, the breech sinks and the muzzle lifts
with S.part(name="bed", longest=.06):
    S.box(.200, .028, .510, (0, .306, -.805), "", "oak", .005, uv=("grain", .2, .5, 2))
    S.box(.180, .085, .110, (0, .252, -.780), "", "oak", .006, uv=("grain", .7, .2, 0))
QN = S.node("quoin", (0, .320, -.91))
with S.part(name="quoin", longest=.04):
    prism([(-.777, .3205), (-1.040, .3205), (-1.040, .5175), (-.777, .3505)], -.075, .075, QN, "oak", .004)
with S.part(name="quoin handle", longest=.02):
    S.lathe([(0, 0), (.020, 0), (.016, .012), (.022, .026), (.016, .036), (0, .037)], (0, .395, -1.040), QN, "oak", "Z", 20, rot=[("Y", 180)])
S.write(OUT / "ship_cannon_mesh.js", longest=.09, reach=.10)
