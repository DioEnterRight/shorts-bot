"""ward_tray.py: a stainless-steel ward tray (.36 x .26 m, rolled rim) with a kidney dish and cotton balls, a glass syringe, artery forceps and two brown medicine bottles. The front right of the floor stays
clear (10 cm) for the carrom striker. Output ward_tray_mesh.js; module lib/hi/props/ward_tray.js."""
import math
import sys
from pathlib import Path

import bmesh
from mathutils import Vector, noise
import shapes as S
import ward_parts as P
import ward2_parts as Q

OUT = Path(sys.argv[-1])
S.reset()
FLOOR = .0036   # the top of the tray's floor
RAD = math.pi / 180

# ── the tray: one pressed sheet, walls leaning out, the rim rolled over outwards; a pressed bead round the floor ──
with S.part(name="ward tray", longest=.04):
    roll = [(.0045 - .0046 * math.cos(a * RAD), .0305 + .0046 * math.sin(a * RAD)) for a in (-60, -30, 10, 50, 90, 135, 180)]
    Q.rect_shell(.180, .130, .040, [(.0250, 0), (.0205, .0006), (.0165, .0026), (.0130, .0070), (.0075, .0245), (.0058, .0266), *roll, (.0096, .0284), (.0140, .0110), (.0170, .0062), (.0205, .0041), (.0250, FLOOR)], n=6)
    P.sweep(Q.rect_loop(.180 - .034, .130 - .034, .020, FLOOR - .0009), .0013, "", "steel", 6, closed=True, step=.025)

def tuft(at, r, node, seed, amp=.34, squash=.85):
    """a soft cotton ball: rounded lobes with creases between them (the wave folded back on itself), smooth all over"""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    off = Vector((seed * 7.3, seed * 3.1, seed * 5.7))
    for v in bm.verts:
        d = v.co.normalized()
        k = 1 + amp * (abs(noise.noise(d * 2.3 + off)) - .22) + amp * .25 * noise.noise(d * 1.2 + off)
        v.co = Vector((d.x * r * k, max(d.y * r * k * squash, -.72 * r), d.z * r * k))   # flat where it rests on the dish
    S._add(S._from_bm(bm), node, "cotton", at=at, angle=80)


# ── the kidney dish (lifts off with what is in it) ──
DISH = (-.060, FLOOR, -.050)
S.node("kidney dish", DISH)


def kidney(d, y, n=48, a=.080, b=.037, k=.021):
    out = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        x = (a - d) * c
        z = (b - d) * s + k * (min(1.0, abs(x) / a) ** 2) - k * .5
        out.append((DISH[0] + x, DISH[1] + y, DISH[2] + z))
    return out


rim = [(.0026 - .0027 * math.cos(a * RAD), .0285 + .0027 * math.sin(a * RAD)) for a in (-45, 0, 45, 90, 135, 180)]
P.shell([kidney(d, y) for d, y in [(.0140, 0), (.0100, .0008), (.0072, .0032), (.0046, .0090), (.0028, .0240), *rim, (.0062, .0240), (.0078, .0100), (.0105, .0048), (.0140, .0028)]], "kidney dish", "dish")
for i, (x, z, r, seed) in enumerate(((-.090, -.051, .0128, 3), (-.064, -.055, .0118, 8), (-.077, -.049, .0105, 5))):
    up = .0150 if i == 2 else 0   # the third lies on the other two: a small heap, clear of the walls
    nd = S.node(f"cotton ball {i + 1}", (x, FLOOR + .0028 + r * .8 + up, z), parent="kidney dish")
    tuft((x, FLOOR + .0028 + r * .8 + up, z), r, nd, seed)
tuft((-.040, FLOOR + .0118, -.051), .0108, "cotton ball 2", 11)

# ── a glass syringe: barrel with a luer nozzle and a finger flange; the plunger draws out ──
SY, SZ, SX = FLOOR + .0121, .016, -.086
S.node("glass syringe", (SX, FLOOR, SZ))
S.node("syringe plunger", (SX, SY, SZ), parent="glass syringe")
P.ring([(.0086, -.040), (.0086, .040), (.0073, .040), (.0073, -.040)], (SX, SY, SZ), "glass syringe", "glass", "X", 36)
S.lathe([(.0016, -.0570), (.0021, -.0562), (.0025, -.0475), (.0040, -.0455), (.0046, -.0420), (.0086, -.0398), (.0073, -.0385), (.0030, -.0415), (.0012, -.0470), (.0012, -.0565), (.0016, -.0570)], (SX, SY, SZ), "glass syringe", "glass", "X", 30)
P.ring([(.0073, .0385), (.0118, .0385), (.0121, .0400), (.0121, .0428), (.0112, .0442), (.0073, .0442)], (SX, SY, SZ), "glass syringe", "glass", "X", 36)
P.collar((SX - .0465, SY, SZ), .0035, .0050, "glass syringe", "steel", "X", 20)
S.lathe([(0, -.0300), (.0062, -.0300), (.0070, -.0285), (.0070, .0340), (.0055, .0360), (0, .0360)], (SX, SY, SZ), "syringe plunger", "ground", "X", 30)
S.lathe([(0, .0355), (.0046, .0355), (.0044, .0395), (.0040, .0540), (.0055, .0570), (.0096, .0582), (.0101, .0600), (.0101, .0636), (.0088, .0650), (0, .0650)], (SX, SY, SZ), "syringe plunger", "ground", "X", 30)

# ── artery forceps: two crossed arms on a screw joint, ring handles, a ratchet, tapering curved jaws ──
JX, JY, JZ = -.040, FLOOR + .0026, .056
S.node("steel forceps", (JX, FLOOR, JZ))
S.node("forceps arm", (JX, JY, JZ), parent="steel forceps")
for nd, s, lift in (("steel forceps", -1, 0.0), ("forceps arm", 1, .0047)):   # s: the side its ring lies on; its jaw lies on the other
    y = JY + lift
    cx, cz = JX - .094, JZ + s * .0136
    P.ring([(.0104 + .0023 * math.cos(a * math.pi / 5), .0023 * math.sin(a * math.pi / 5)) for a in range(8)], (cx, y, cz), nd, "nickel", "Y", 24)
    pts = P.path([(cx + .0110, y, cz - s * .0030), (cx + .034, y, JZ + s * .0056), (JX - .014, y, JZ + s * .0030), (JX, y, JZ)], .014, 6)
    P.sweep(pts, [.0021 for i in range(len(pts))], nd, "nickel", 8)
    jaw = [(JX + .001, y, JZ), (JX + .009, y, JZ - s * .0024), (JX + .018, y + .0005 - lift * .7, JZ - s * .0025), (JX + .028, y + .0022 - lift, JZ - s * .0018), (JX + .037, y + .0048 - lift, JZ - s * .0012), (JX + .043, y + .0068 - lift, JZ - s * .0009)]
    P.sweep(jaw, [.0022, .0020, .0017, .0014, .0010, .0006], nd, "nickel", 8)
    S.cyl(.0048, .0022, (JX, y, JZ), nd, "nickel", "Y", 24, .0006)
    for q in range(5):   # the grip teeth of the jaws
        S.box(.0009, .0016, .0017, (JX + .019 + q * .0038, y + .0006 + q * .0011 - lift * (.8 + q * .04), JZ - s * .0010), nd, "nickel", .0002)
    S.box(.0030, .0022, .0100, (cx + .0165, y, cz - s * .0085), nd, "nickel", .0005)   # the ratchet tongue
S.screw((JX, JY + .0062, JZ), .0024, "forceps arm", "nickel", "Y", turn=35)

# ── two brown medicine bottles with screw caps ──
for i, (x, z, cap) in enumerate(((.073, -.070, "cap_black"), (.119, -.050, "cap_white"))):
    nd = S.node(f"medicine bottle {i + 1}", (x, FLOOR, z))
    S.lathe([(0, 0), (.0152, 0), (.0176, .0010), (.0184, .0036), (.0184, .0420), (.0178, .0462), (.0150, .0500), (.0104, .0528), (.0090, .0548), (.0090, .0628), (.0094, .0640), (.0086, .0650),
             (.0074, .0642), (.0074, .0545), (.0092, .0512), (.0140, .0480), (.0163, .0440), (.0167, .0400), (.0167, .0060), (.0150, .0040), (0, .0038)], (x, FLOOR, z), nd, "glass_brown", "Y", 30)
    S.lathe([(0, .0042), (.0162, .0044), (.0165, .0060), (.0165, .0260 + i * .006), (0, .0262 + i * .006)], (x, FLOOR, z), nd, "medicine", "Y", 30)
    for k in range(2):
        P.ring([(.0093 + .0007 * math.cos(a * math.pi / 3), .0007 * math.sin(a * math.pi / 3)) for a in range(5)], (x, FLOOR + .0570 + k * .0028, z), nd, "glass_brown", "Y", 24)
    c = S.node(f"bottle cap {i + 1}", (x, FLOOR + .0560, z), parent=nd)
    Q.fluted((x, FLOOR + .0560, z), .0114, .0112, c, cap)

Q.soften()
P.bounds()
S.write(OUT / "ward_tray_mesh.js", longest=.05, reach=.028, rays=14)
