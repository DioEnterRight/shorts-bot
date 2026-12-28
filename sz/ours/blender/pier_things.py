"""pier_things.py: what stands and hangs on the pier's deck: two benches with cast-iron ends, two lamp posts, a life ring on its hook, a coil of rope, a litter barrel, a crate. Read by pier.py."""
import math

import shapes as S
import ward_parts as P
from pier_kit import DK, HW, R, bar, grain, named, put


# ── a slatted bench, 1.60 m, its seat to +Z ──
def bench(n):
    for s in (-1, 1):
        x = s * .70
        with named("bench end"):
            P.sweep(P.path([(x, .000, .245), (x, .050, .225), (x, .250, .175), (x, .405, .215), (x, .425, .190), (x, .405, -.120), (x, .470, -.190), (x, .840, -.300), (x, .872, -.335), (x, .850, -.365)], .06, 3), .0165, n, "iron", 7)
            P.sweep(P.path([(x, .400, -.100), (x, .240, -.110), (x, .060, -.225), (x, .000, -.265)], .06, 3), .0165, n, "iron", 7)
            P.sweep(P.path([(x, .250, .175), (x, .180, .030), (x, .240, -.110)], .10, 5), .0110, n, "iron", 8)
            P.sweep(P.path([(x, .408, .170), (x, .610, .205), (x, .655, .150), (x, .640, -.040), (x, .640, -.235)], .05, 4), .0125, n, "iron", 8)
            for z in (.245, -.265):
                S.box(.060, .012, .075, (x, .006, z), n, "iron", .003, None, 1)
    for i in range(6):
        z = .175 - i * .054
        bar(1.60, .020, .044, (0, .434 + (.004 if i in (0, 5) else 0), z), n, "slat", "bench slat", .004, longest=.5)
    for i in range(5):
        y = .520 + i * .078
        bar(1.60, .054, .018, (0, y, -.170 - (y - .470) * .297), n, "slat", "bench slat", .004, [("X", -16.5)], longest=.5)
    for s in (-1, 1):
        for i in range(6):
            with named("bench bolt"):
                S.cyl(.007, .004, (s * .70, .446 + (.004 if i in (0, 5) else 0), .175 - i * .054), n, "rust", "Y", 8, 0)


put("bench 1", bench, (HW - .52, DK, -2.05), [("Y", -90)])
put("bench 2", bench, (-HW + .52, DK, -3.05), [("Y", 90)])


# ── a lamp post of cast iron with one opal globe ──
def post(n):
    with named("lamp post"):
        S.lathe([(0, 0), (.150, 0), (.155, .012), (.150, .050), (.118, .070), (.108, .100), (.100, .420), (.112, .440), (.112, .465), (.080, .490), (.062, .540), (.052, 1.0), (.045, 2.55), (.060, 2.565), (.060, 2.590), (.044, 2.610), (.040, 2.72),
                 (.074, 2.755), (.110, 2.790), (.114, 2.806), (0, 2.806)], (0, 0, 0), n, "post", "Y", 18, 0)
        S.cyl(.013, .62, (0, 2.44, 0), n, "post", "X", 10, .002)           # the bar a ladder leans on
        for s in (-1, 1):
            S.lathe([(0, -.022), (.016, -.016), (.022, 0), (.016, .016), (0, .022)], (s * .325, 2.44, 0), n, "post", "X", 14)
        S.box(.070, .150, .012, (0, .270, .102), n, "post", .003, None, 1)
        for a in range(4):
            q = math.radians(45 + 90 * a)
            S.cyl(.012, .012, (.132 * math.cos(q), .066, .132 * math.sin(q)), n, "rust", "Y", 6, .002)
    with named("lamp globe"):
        S.lathe([(.075, 2.800), (.090, 2.812), *[(.165 * math.sin(a), 2.965 - .165 * math.cos(a)) for a in [math.radians(36 + i * 11.6) for i in range(12)]], (.030, 3.130), (0, 3.131)], (0, 0, 0), n, "globe", "Y", 26)
    with named("lamp post"):
        S.lathe([(0, 3.120), (.050, 3.124), (.050, 3.134), (.022, 3.150), (.014, 3.185), (0, 3.200)], (0, 0, 0), n, "post", "Y", 18)


put("lamp post 1", post, (HW - .42, DK, 4.35), [("Y", 90)])
put("lamp post 2", post, (-HW + .42, DK, -5.10), [("Y", 90)])


# ── a life ring on its hook, with its line ──
def ring(n):
    with named("life ring"):
        P.ring([(.285 + .072 * math.cos(a), .050 * math.sin(a)) for a in [2 * math.pi * i / 14 for i in range(14)]], (0, 0, 0), n, "ring", "X", 44)
        for k in range(4):
            q = math.radians(45 + 90 * k)
            S.box(.108, .085, .152, (0, .285 * math.cos(q), .285 * math.sin(q)), n, "ring_band", .030, [("X", math.degrees(q))], 3)
    with named("life line"):
        pts = []
        for k in range(4):
            for j in range(8):
                a = math.radians(45 + 90 * k + 90 * j / 8)
                r = .372 + .030 * math.sin(math.pi * j / 8)
                pts.append((.0, r * math.cos(a), r * math.sin(a)))
        P.sweep(pts, .0062, n, "rope", 6, closed=True)


RZ = -.55
put("life ring", ring, (HW - .080, DK + .645, RZ))
with named("ring hook"):
    P.sweep(P.path([(HW - .036, DK + .745 + .25, RZ), (HW - .036, DK + .840, RZ), (HW - .150, DK + .840, RZ), (HW - .150, DK + .875, RZ)], .012, 4), .0055, "", "iron", 8)


# ── a coil of rope on the deck ──
def coil(n):
    with named("rope coil"):
        pts = []
        for i in range(5 * 22 + 1):
            a, lay = 2 * math.pi * i / 22, i // 22
            pts.append(((.205 + .012 * math.sin(a * 1.7 + lay)) * math.cos(a), .017 + .029 * i / 22 + .003 * math.sin(a * 3), (.205 + .010 * math.cos(a * 2.3 + lay)) * math.sin(a)))
        pts += [(.23, .150, .05), (.255, .070, .12), (.285, .018, .22), (.22, .016, .33)]
        P.sweep(pts, .0165, n, "rope", 7)


put("rope coil", coil, (HW - .55, DK, .55))


# ── a litter barrel: staves and iron hoops, open on top ──
def barrel(n):
    prof = [(0, 0), (.205, 0), (.215, .010), (.250, .20), (.262, .36), (.250, .52), (.222, .700), (.200, .700), (.226, .52), (.238, .36), (.226, .20), (.196, .030), (0, .030)]
    with named("litter barrel"):
        S.lathe(prof, (0, 0, 0), n, "barrel", "Y", 30, 0)
        for y, r in ((.060, .2275), (.200, .2525), (.520, .2525), (.655, .232)):
            P.ring([(r - .010, -.018), (r + .003, -.018), (r + .001, .018), (r - .010, .018)], (0, y, 0), n, "rust", "Y", 30)
    for i in range(5):
        with named("waste paper"):
            q, r = R.uniform(0, 6.28), R.uniform(.03, .13)
            S.box(R.uniform(.09, .15), .0022, R.uniform(.08, .13), (r * math.cos(q), .50 + .02 * i, r * math.sin(q)), n, "page", 0, [("Y", R.uniform(0, 180)), ("X", R.uniform(-28, 28))], 1)
    with named("waste paper"):
        S.box(.36, .006, .36, (0, .47, 0), n, "kraft", 0, None, 1)


put("litter barrel", barrel, (-HW + .62, DK, 3.05))


# ── a crate of empty bottles waiting for the cart ──
def crate(n):
    with named("bottle crate"):
        for s in (-1, 1):
            for y in (.045, .145):
                S.box(.46, .075, .012, (0, y, s * .154), n, "slat_raw", .002, None, 1, grain())
                S.box(.012, .075, .296, (s * .224, y, 0), n, "slat_raw", .002, None, 1, grain())
        for i in range(4):
            S.box(.436, .010, .066, (0, .007, -.108 + i * .072), n, "slat_raw", .002, None, 1, grain())
    for i in range(4):
        for j in range(3):
            if (i, j) in ((3, 0), (1, 2)):
                continue
            with named("empty bottle"):
                S.lathe([(0, .012), (.028, .012), (.031, .018), (.031, .135), (.024, .165), (.012, .195), (.011, .222), (.014, .224), (.014, .236), (.009, .236), (.008, .200), (0, .198)], (-.156 + i * .104, 0, -.096 + j * .096), n, "bottle", "Y", 11)


put("bottle crate", crate, (-HW + .56, DK, 3.72), [("Y", 82)])
