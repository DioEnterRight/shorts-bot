"""mailbox_red.py: a US post-mounted street letter box of the round-top kind (Style B, 1912), medium size 15 1/2 x 9 1/2 x 24 in: a dome-topped box of riveted pressed steel on an iron post, a lid at the top front that pulls down,
a collection door with a card frame below, a sloped floor with letters on it, a guard under the slot. Raised letters U.S. MAIL, LETTERS, PULL DOWN. Output mailbox_red_mesh.js; module lib/en/props/mailbox_red.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P
from hb_parts import arc, prism, text

OUT = Path(sys.argv[-1])
S.reset()
Y0, F, B = .910, .114, -.1185          # the box floor, its front face, its back
ZC, R = (F + B) / 2, (F - B) / 2       # the dome: a half round from the front face to the back
YS = Y0 + .610 - R                     # where the dome starts
HW, T = .190, .004                     # half width, plate
LID = 64                               # how far up the dome the lid reaches, degrees from the front
YD0, YD1 = Y0 + .035, Y0 + .270        # the door's hole


def side_outline(k=0.0):
    return [(B + k, Y0 + k), (F - k, Y0 + k), *arc(ZC, YS, R - k, 0, 180, 30), (B + k, Y0 + k)][:-1]


# ── the two sides: arched plates with a raised bead round them ──
for s in (-1, 1):
    with S.part(name=f"side plate {'L' if s < 0 else 'R'}", longest=.035):
        prism(side_outline(), s * HW, s * (HW - T), mat="paint", bevel=.0012)
    bead = [(s * (HW + .0004), y, z) for z, y in side_outline(.007)]
    P.sweep(bead, .0038, "", "paint", 8, closed=True, step=.02)
    for y in (Y0 + .022, Y0 + .16, Y0 + .30, Y0 + .44):
        for z in (B + .016, F - .016):
            S.lathe([(0, 0), (.0046, 0), (.0040, .0022), (.0022, .0034), (0, .0036)], (s * HW, y, z), "", "paint", "X", 12, rot=[] if s > 0 else [("Y", 180)])
    rot = [("Y", 90 * s)]
    text("U.S.", .058, (s * HW, Y0 + .385, ZC), "", "gilt", rot=rot, fat=.018)
    text("MAIL", .058, (s * HW, Y0 + .312, ZC), "", "gilt", rot=rot, fat=.018)

# ── back and dome in one bent sheet, from the floor up the back and over to where the lid begins ──
with S.part(name="back plate", longest=.035):
    outer = [(B, Y0 + .001), *arc(ZC, YS, R - .0004, 180, LID, 44)]
    inner = [*arc(ZC, YS, R - .0036, LID, 180, 44), (B + .0032, Y0 + .001)]
    prism(outer + inner, -HW + T - .0005, HW - T + .0005, mat="paint", bevel=.0006)
with S.part(name="bottom plate", longest=.04):
    S.box(2 * HW - 2 * T + .001, .0045, F - B - .002, (0, Y0 + .00325, ZC), "", "paint", .001)
# the roof's front edge: a rolled drip rim the lid closes against
a = math.radians(LID + 5.0)
P.sweep([(-HW + T, YS + (R + .0006) * math.sin(a), ZC + (R + .0006) * math.cos(a)), (HW - T, YS + (R + .0006) * math.sin(a), ZC + (R + .0006) * math.cos(a))], .0034, "", "paint", 12, step=.03)

# ── the front below the lid: one plate with the door's hole, and the ledge over the door ──
with S.part(name="frame", longest=.035):
    outer = [(-HW + T, Y0 + .001), (HW - T, Y0 + .001), (HW - T, YS), (-HW + T, YS)]
    hole = [(-.150, YD0), (.150, YD0), (.150, YD1), (-.150, YD1)]
    S.plate(outer, [hole], .0036, (0, 0, F - .0036), "", "paint", .0008, seg=2)
S.box(2 * HW - 2 * T, .010, .009, (0, Y0 + .294, F + .0025), "", "paint", .0032)
P.sweep([(-HW + T, YS - .012, F + .001), (HW - T, YS - .012, F + .001)], .0042, "", "paint", 12, step=.03)
text("LETTERS", .050, (0, Y0 + .405, F), "", "gilt", fat=.02, space=1.06)
for x in (-.168, .168):
    for y in (Y0 + .02, Y0 + .32, Y0 + .47):
        S.lathe([(0, 0), (.0046, 0), (.0040, .0022), (.0022, .0032), (0, .0034)], (x, y, F), "", "paint", "Z", 12)

# ── the lid: follows the dome, hinged along its foot; side cheeks inside, a bar with two knobs ──
LN = S.node("letter lid", (0, YS, F))
with S.part(longest=.02):
    outer = arc(ZC, YS, R + .0034, 0.4, LID + 2, 40)
    inner = arc(ZC, YS, R + .0001, LID + 2, 0.4, 40)
    prism(outer + inner, -HW + T + .0012, HW - T - .0012, LN, "paint", .0008)
    for s in (-1, 1):   # cheeks: a thin sector that runs out with the lid
        cheek = [*arc(ZC, YS, R - .0012, 6, LID - 3, 14), *arc(ZC, YS, R - .030, LID - 6, 10, 10)]
        prism(cheek, s * (HW - T - .0030), s * (HW - T - .0052), LN, "iron", .0004)
    b = math.radians(56)
    hy, hz = YS + (R + .017) * math.sin(b), ZC + (R + .017) * math.cos(b)
    P.sweep([(-.170, hy, hz), (.170, hy, hz)], .0050, LN, "paint", 12, step=.03)
    for s in (-1, 1):
        S.lathe([(0, -.009), (.0062, -.0075), (.0092, 0), (.0062, .0075), (0, .009)], (s * .174, hy, hz), LN, "brass", "X", 20)
        P.sweep([(s * .148, YS + R * math.sin(b), ZC + R * math.cos(b)), (s * .148, hy, hz)], .0040, LN, "paint", 8)
t = math.radians(27)
text("PULL DOWN", .027, (0, YS + (R + .0032) * math.sin(t), ZC + (R + .0032) * math.cos(t)), LN, "gilt", depth=.0024, rot=[("X", -27)], fat=.02, space=1.08)
for s in (-1, 1):
    S.cyl(.0062, .0105, (s * (HW + .0015), YS, F - .001), "", "iron", "X", 16, .001)

# ── the collection door with its card frame and lock ──
DX = .158
HX, HZ = -DX - .0035, F + .0054
DF = F + .0006      # the door's back stands a hair off the frame
DR = S.node("collection door", (HX, (YD0 + YD1) / 2, HZ))
with S.part(longest=.03):
    S.plate([(x, y) for x, y in P.rounded(DX, (YD1 - YD0) / 2 + .008, .007, (YD0 + YD1) / 2, 5)], [], .0042, (0, 0, DF), DR, "paint", .0012, seg=2)
    for y in (YD0 + .012, YD1 - .012):   # stiffeners on the back
        S.box(.27, .010, .003, (0, y, F - .0009), DR, "iron", .0008)
CY = Y0 + .128
with S.part(name="card frame", longest=.02):
    S.plate(P.rounded(.084, .058, .006, CY, 4), [P.rounded(.068, .043, .003, CY, 3)], .0032, (0, 0, DF + .0042), DR, "paint", .0011, seg=2)
with S.part(name="collection card"):
    S.box(.140, .090, .0009, (0, CY, DF + .00475), DR, "card", .0002, uv=("plane", 0, -.070, .070, 1, CY - .045, CY + .045))
for x in (-.076, .076):
    for y in (CY - .050, CY + .050):
        P.screw((x, y, DF + .0076), .0032, DR, "brass", "Z", 35)
with S.part(name="lock", longest=.01):
    S.lathe([(0, 0), (.0135, 0), (.0135, .0022), (.0105, .0040), (.0085, .0050), (0, .0052)], (0, Y0 + .228, DF + .0042), DR, "brass", "Z", 28)
    S.box(.0030, .0062, .0008, (0, Y0 + .2262, DF + .0096), DR, "slot", .0002)
    S.cyl(.0026, .0009, (0, Y0 + .2300, DF + .0096), DR, "slot", "Z", 12, 0)
for y in (YD0 + .030, YD1 - .030):   # two hinges on the left: knuckles on the frame round the axis
    for k in (-.022, .022):
        S.cyl(.0030, .010, (HX, y + k, HZ), "", "iron", "Y", 14, .0006)
    S.cyl(.0016, .050, (HX, y, HZ), "", "iron", "Y", 10, 0)
    S.box(.008, .056, .0022, (HX - .006, y, F + .0010), "", "iron", .0006)

# ── inside: the sloped floor that leads the mail to the door, the guard under the slot, the letters ──
with S.part(name="chute floor", longest=.04):
    prism([(B + .0036, Y0 + .085), (F - .006, Y0 + .030), (F - .006, Y0 + .027), (B + .0036, Y0 + .081)], -HW + T, HW - T, mat="liner", bevel=.0004)
with S.part(name="guard plate", longest=.04):
    prism([(F - .004, YS - .006), (F - .004, YS - .009), (.014, YS - .066), (.014, YS - .063)], -HW + T, HW - T, mat="iron", bevel=.0004)
g = __import__("random").Random(9)
slope = math.degrees(math.atan2(.055, F - B - .010))
for i in range(11):
    x, z = -.095 + g.random() * .19, B + .055 + g.random() * .11
    k = (z - B - .0036) / (F - .006 - B - .0036)
    y = Y0 + .085 - .055 * k + .0030 + (i % 4) * .0042
    w, h = (.130, .082) if i % 3 else (.150, .095)
    with S.part(name=f"letters {i % 3 + 1}", longest=.05):
        S.box(w, .0032, h, (x, y, z), "", f"letter{i % 3}", .0008, rot=[("X", slope), ("Y", g.random() * 70 - 35)], uv=("plane", 0, x - w / 2, x + w / 2, 2, z + h / 2, z - h / 2))

# ── the post: saddle, two brackets, a turned iron pipe, a bolted flange ──
with S.part(name="saddle", longest=.03):
    S.box(.190, .014, .150, (0, Y0 - .0065, ZC), "", "post", .003)
for s in (-1, 1):
    with S.part(name="bracket", longest=.03):
        S.plate([(0, 0), (.052, 0), (.012, -.066), (0, -.070)], [], .010, (s * .028, Y0 - .012, ZC + .005 * s), "", "post", .0016, rot=[] if s > 0 else [("Y", 180)])
with S.part(name="post", longest=.06):
    S.lathe([(0, .012), (.062, .012), (.064, .030), (.056, .046), (.049, .060), (.047, .105), (.052, .118), (.052, .132), (.044, .146), (.042, .60), (.037, Y0 - .055), (.044, Y0 - .044), (.044, Y0 - .030), (.038, Y0 - .024), (.038, Y0 - .012), (0, Y0 - .012)],
            (0, 0, ZC), "", "post", "Y", 40)
with S.part(name="flange", longest=.04):
    S.lathe([(0, 0), (.110, 0), (.110, .008), (.104, .014), (.070, .018), (0, .018)], (0, 0, ZC), "", "post", "Y", 40)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        S.lathe([(0, 0), (.0125, 0), (.0125, .004), (.0090, .004), (.0090, .013), (.0070, .015), (0, .015)], (.088 * math.cos(a), .012, ZC + .088 * math.sin(a)), "", "iron", "Y", 6)
S.write(OUT / "mailbox_red_mesh.js", longest=.05, reach=.06)
