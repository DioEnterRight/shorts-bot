"""fishing_boat_hull.py: hull of fishing_boat: planking with its two skins, keel, stem, sternpost, frames, stringers, deck beams, deck, bulwark, rubbing strake, rudder with its tiller, propeller, chocks."""
import math

import shapes as S
import ward_parts as P
import fishing_boat_lines as L
from fishing_boat_kit import PI, V, bar, boards, chain, flange, heads, loft, pipe, pole, rect, side, skin, slab, span

ST = 15            # strakes from the keel to the deck
W = .13            # their picture's width
HOLES = {"store hatch": (-4.20, -3.65, -.30, .30), "engine hatch": (-2.95, -2.35, -.70, -.10), "skylight": (-1.30, -.42, -.46, .46), "hold hatch": (.80, 1.80, -.55, .55), "companion": (2.98, 3.72, -.36, .36)}
BULK = {"store": -3.55, "engine": .28, "hold": 2.65, "chain": 4.95}      # bulkheads: 5 cm thick from here forward
FRAMES = [round(-5.05 + .42 * i, 3) for i in range(24)]       # stations of the frames and the deck beams
RAIL = lambda x: L.sheer(x) + .47 + .10 * max(0, (x - 1) / 4.8) ** 2


def build():
    # ── planking: bottom paint, the white line, blue; and the bare inner side ──
    T = [i / 64 for i in range(65)]
    T = sorted({*T, .004, .012, .988, .996})
    for name, mat, a, b, n in (("bottom planking", "bottom", 0, 1.925, 9), ("water line", "boot", 1.925, 1.985, 1), ("hull planking", "blue", 1.985, 9, 7)):
        for s in (1, -1):
            g, uv = [], []
            for t in T:
                va, vb = (L.vat(t, a) if a else 0), (L.vat(t, b) if b < 5 else 1)
                row, u = [], []
                for i in range(n + 1):
                    v = va + (vb - va) * i / n
                    x, y, z = L.P(t, v)
                    row.append((x, y, s * z))
                    u.append((v * ST * W, x))
                g.append(row)
                uv.append(u)
            with S.part(name=name, longest=.6):
                skin(g, uv, lambda c, s=s: (0, 0, s), "", mat)
    for s in (1, -1):
        TI = [i / 44 for i in range(45)]
        g = [[(p[0], p[1], s * max(.004, p[2])) for p in (L.inner(t, i / 13, L.PL) for i in range(14))] for t in TI]
        uv = [[(i / 13 * ST * W + 5 + s, g[k][i][0]) for i in range(14)] for k in range(len(TI))]
        with S.part(name="inner planking", longest=.5):
            skin(g, uv, lambda c, s=s: (0, 0, -s), "", "plank_in")
    # ── the backbone: one plank of oak 17 cm thick in several timbers ──
    k = L.KH
    with S.part(name="keel", longest=.9):
        side([(4.62, .56), (-5.30, .56), (-5.32, L.KB), (4.05, L.KB), (4.35, .30), (4.58, .42)], [], -k, k, "", "bottom_wood", .008)
    with S.part(name="stem", longest=.35):
        r = [L.P(1, i / 16)[:2] for i in range(17)]
        up = [(r[-1][0] + (r[-1][0] - r[-2][0]) * q / .18, r[-1][1] + q) for q in (.25, .66)]
        r = r + up
        out, inn = [], []
        for i, p in enumerate(r):
            a, b = V((*r[max(0, i - 1)], 0)), V((*r[min(len(r) - 1, i + 1)], 0))
            d = (b - a).normalized()
            n = V((d.y, -d.x, 0))
            out.append((p[0] + n.x * .15, p[1] + n.y * .15))
            inn.append((p[0] - n.x * .10, p[1] - n.y * .10))
        out[0], inn[0] = (4.45, .27), (4.30, .55)
        lo = [i for i, p in enumerate(r) if p[1] <= 1.95]
        c = lo[-1] + 1
        side(out[:c + 1] + inn[:c + 1][::-1], [], -k, k, "", "bottom_wood", .012)
        side(out[c:] + inn[c:][::-1], [], -k, k, "", "blue_wood", .012)
    with S.part(name="stem iron", longest=.4):
        bar([(p[0] + .004, p[1], 0) for p in out[2:]], .045, .012, "", "galv", up=(1, 0, 0))
    with S.part(name="deadwood", longest=.4):
        xs = [-2.8 - .1 * i for i in range(20)]
        side([(-2.8, .54), *[(x, L.rabbet(x) + .03) for x in xs], (-4.78, L.rabbet(-4.78) + .02), (-4.78, .54)], [], -k, k, "", "bottom_wood", .006)
        side([(-4.74, 1.47), (-4.74, L.rabbet(-4.74) + .04), (-5.2, L.rabbet(-5.2) + .04), (L.post(1.62) + .02, 1.62), (L.post(1.47) + .02, 1.47)], [], -k, k, "", "bottom_wood", .006)
    with S.part(name="sternpost", longest=.4):
        f = lambda y, d: (L.post(y) - d, y)
        side([f(.26, 0), f(1.95, 0), f(1.95, .15), f(.26, .15)], [], -k, k, "", "bottom_wood", .010)
        side([f(1.95, 0), f(3.33, 0), f(3.33, .15), f(1.95, .15)], [], -k, k, "", "blue_wood", .010)
    with S.part(name="heel iron", longest=.5):
        boards([span(-5.15, -5.98, .215, .245, -.05, .05)], "", "galv", .004)
        heads([((x, .215, 0), (0, -1, 0)) for x in (-5.2, -5.28)], .016, "", "galv")
        S.cyl(.016, .10, (xa(.30), .295, 0), "", "galv", "Y", 12, .002)
    # ── frames, keelson, floors, stringers, beams ──
    with S.part(name="frame", longest=.6):
        for i, x in enumerate(FRAMES):
            n = 9
            for s in (1, -1):
                a, b = L.sec(x, L.PL - .004, .03, .985, n), L.sec(x, L.PL + L.FR, .03, .985, n)
                a, b = [(max(.05, z), y) for z, y in a], [(max(.05, z), y) for z, y in b]
                loft([[(x - .04, y0, s * z0), (x + .04, y0, s * z0), (x + .04, y1, s * z1), (x - .04, y1, s * z1)] for (z0, y0), (z1, y1) in zip(a, b)], "", "frame_oak")
    with S.part(name="keelson", longest=.6):
        kx = [-4.95 + .3 * i for i in range(32)] + [4.62]
        top = lambda x: max(L.rabbet(x), .53 + .0 * x) + .12
        wd = lambda x, y: max(.03, min(.10, L.hw(x, y, .02)))      # narrower aft, where the planks draw in
        low = lambda x: max(L.rabbet(x) - .06, 1.485 if x < -4.6 else 0)      # aft of the deadwood it stays inside the timber over the propeller
        loft([[(x, low(x), -.05), (x, L.rabbet(x) + .05, -wd(x, L.rabbet(x) + .05)), (x, top(x), -wd(x, top(x))), (x, top(x), wd(x, top(x))), (x, L.rabbet(x) + .05, wd(x, L.rabbet(x) + .05)), (x, low(x), .05)] for x in kx], "", "frame_oak")
        stm = [L.P(1, i / 12)[:2] for i in range(13)]
        loft([[(x - .03, y, -.075), (x - .24, y + .03, -.075), (x - .24, y + .03, .075), (x - .03, y, .075)] for x, y in stm], "", "frame_oak")   # the apron behind the stem
        ps = [(L.post(y), y) for y in (1.45, 1.8, 2.2, 2.7)]
        loft([[(x + .02, y, -.075), (x + .22, y, -.075), (x + .22, y, .075), (x + .02, y, .075)] for x, y in ps], "", "frame_oak")
    for v, nm in ((.36, "bilge stringer"), (.70, "side stringer"), (.925, "beam shelf")):
        with S.part(name=nm, longest=.7):
            for s in (1, -1):
                R = []
                for i in range(26):
                    x = -5.0 + 9.9 * i / 25
                    d = .055 if nm != "beam shelf" else .075
                    q = [L.sec(x, o, v - d / 2 / 1.5, v + d / 2 / 1.5, 1) for o in (L.PL + L.FR - .006, L.PL + L.FR + .05)]
                    R.append([(x, q[0][0][1], s * max(.03, q[0][0][0])), (x, q[0][1][1], s * max(.03, q[0][1][0])), (x, q[1][1][1], s * max(.03, q[1][1][0])), (x, q[1][0][1], s * max(.03, q[1][0][0]))])
                loft(R, "", "frame_oak")
    with S.part(name="deck beam", longest=.6):
        for x in [*FRAMES, 5.10]:
            w = min(L.beam(x) - .07, *(L.hw(q, L.deck(q, L.beam(x) - .07) - .15) - .004 for q in (x - .045, x + .045)))      # the lower edge stays inside the planks at the lean ends
            cut = [(-w, w)]
            for a, b, c, d in HOLES.values():
                if a - .05 < x < b + .05:
                    cut = [q for l, r in cut for q in ((l, max(l, c - .03)), (min(r, d + .03), r)) if q[1] - q[0] > .06]
            for a, b in cut:
                n = max(1, round((b - a) / .45))
                loft([[(x - .045, L.deck(x, z) - .045, z), (x + .045, L.deck(x, z) - .045, z), (x + .045, L.deck(x, z) - .15, z), (x - .045, L.deck(x, z) - .15, z)] for z in (a + (b - a) * i / n for i in range(n + 1))], "", "beam_white")
        for a, b, c, d in HOLES.values():
            for z in (c - .035, d + .035):
                bar([(x, L.deck(x, z) - .105, z) for x in (a - .10, (a + b) / 2, b + .10)], .07, .12, "", "beam_white")
            for x in (a - .04, b + .04):
                bar([(x, L.deck(x, z) - .105, z) for z in (c - .05, (c + d) / 2, d + .05)], .07, .12, "", "beam_white")
    # ── deck: planks fore and aft, holes, a covering board round it ──
    xs = sorted({*[round(-5.72 + .3 * i, 3) for i in range(38)], 5.56, 5.68, *[q for h in HOLES.values() for q in h[:2]]})
    zz = [0, .10, .30, .36, .46, .55, .70, .90, 1.05]
    zl = lambda x: [z * min(1, L.beam(x) / 1.12) for z in zz] + [min(1, L.beam(x) / 1.12) * 1.05 + (L.beam(x) - .012 - min(1, L.beam(x) / 1.12) * 1.05) * q for q in (.5, 1)]
    full = lambda x: [-z for z in zl(x)[:0:-1]] + zl(x)
    zs = [-z for z in zz[:0:-1]] + zz

    def gone(i, j):
        j -= 2
        if not 0 <= j < len(zs) - 1:
            return False
        x, z = (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
        return any(a < x < b and c < z < d for a, b, c, d in HOLES.values())
    top = [[(x, L.deck(x, z), z) for z in full(x)] for x in xs]
    with S.part(name="deck", longest=.45):
        skin(top, [[(z, x) for _, _, z in r for x in (r[0][0],)] for r in top], lambda c: (0, 1, 0), "", "deck", drop=gone)
    with S.part(name="deck underside", longest=.5):
        skin([[(x, y - .05, z) for x, y, z in r] for r in top], [[(z, r[0][0]) for _, _, z in r] for r in top], lambda c: (0, -1, 0), "", "deck_under", drop=gone)
    with S.part(name="deck edge", longest=.6):
        for a, b, c, d in HOLES.values():
            for q in (((a, c), (b, c), (0, 0, 1)), ((a, d), (b, d), (0, 0, -1)), ((a, c), (a, d), (1, 0, 0)), ((b, c), (b, d), (-1, 0, 0))):
                (x0, z0), (x1, z1), lk = q
                pts = [(x0 + (x1 - x0) * i / 4 + lk[0] * .004, z0 + (z1 - z0) * i / 4 + lk[2] * .004) for i in range(5)]      # proud of the beams behind it
                skin([[(x, L.deck(x, z) + .002, z), (x, L.deck(x, z) - .16, z)] for x, z in pts], [[(0, i * .1), (.2, i * .1)] for i in range(5)], lambda c_, lk=lk: lk, "", "beam_white")
    XE = [-5.80 + .29 * i for i in range(40)] + [5.62]
    with S.part(name="covering board", longest=.8):
        for s in (1, -1):
            loft([[(x, L.deck(x, L.beam(x)) - .01, s * (L.beam(x) + .004)), (x, L.deck(x, L.beam(x)) + .030, s * (L.beam(x) + .004)), (x, L.deck(x, L.beam(x) * .9) + .022, s * max(.012, L.beam(x) - .20)), (x, L.deck(x, L.beam(x) * .9) - .02, s * max(.012, L.beam(x) - .20))] for x in XE], "", "white_wood")
    # ── bulwark: boards on stanchions, a gap for the water to run off, a broad rail; the rubbing strake with its iron ──
    hb = lambda x, y: L.beam(x) + (y - L.sheer(x)) * .10
    with S.part(name="bulwark", longest=.8):
        for s in (1, -1):
            for q in range(3):
                lo, hi = .065 + q * .125, .065 + q * .125 + .1235
                f = lambda x, k: L.sheer(x) + (RAIL(x) - L.sheer(x) - .025) / .445 * k
                loft([[(x, f(x, lo), s * hb(x, f(x, lo))), (x, f(x, hi), s * hb(x, f(x, hi))), (x, f(x, hi), s * max(.02, hb(x, f(x, hi)) - .032)), (x, f(x, lo), s * max(.02, hb(x, f(x, lo)) - .032))] for x in XE], "", "blue_wood")
    with S.part(name="bulwark stanchion", longest=.8):
        for x in [round(-5.35 + .60 * i, 3) for i in range(18)]:
            if L.beam(x) < .45:
                continue
            for s in (1, -1):
                y0, y1 = L.sheer(x) - .02, RAIL(x) - .01
                loft([[(x - .035, y, s * (hb(x, y) - .030)), (x + .035, y, s * (hb(x, y) - .030)), (x + .035, y, s * (hb(x, y) - .115)), (x - .035, y, s * (hb(x, y) - .115))] for y in (y0, (y0 + y1) / 2, y1)], "", "white_wood")
    with S.part(name="cap rail", longest=.8):
        for s in (1, -1):
            loft([[(x, RAIL(x) - .022, s * (hb(x, RAIL(x)) + .035)), (x, RAIL(x) + .012, s * (hb(x, RAIL(x)) + .035)), (x, RAIL(x) + .022, s * (hb(x, RAIL(x)) + .020)), (x, RAIL(x) + .022, s * max(.0, hb(x, RAIL(x)) - .115)), (x, RAIL(x) - .022, s * max(.0, hb(x, RAIL(x)) - .125))] for x in [-5.93, *XE, 5.76]], "", "rail_wood", angle=40)
    with S.part(name="rubbing strake", longest=.8):
        for s in (1, -1):
            sec = [(-.06, 0), (-.05, .045), (-.02, .078), (.02, .078), (.05, .045), (.06, 0)]
            loft([[(x, L.sheer(x) - .055 + a, s * (L.beam(x) - .012 + b)) for a, b in sec] for x in XE], "", "rail_wood", angle=60)
            bar([(x, L.sheer(x) - .055, s * (L.beam(x) + .071)) for x in XE], .045, .010, "", "galv", up=(0, 0, 1))
    with S.part(name="hawse plate"):
        for s in (1, -1):
            x = 5.02
            y, z = L.deck(x, .8) + .12, hb(x, L.sheer(x) + .16)
            flange((x, y, s * (z + .003)), .085, .014, "", "galv", "Z", 6)
    rudder()
    screw()
    chocks()


# ── rudder: hung on three irons behind the sternpost; its axis leans with the post ──
AX = (-L.RAKE, 1, 0)
xa = lambda y: L.post(y) - .15 - .055


def rudder():
    N = S.node("rudder", (xa(1.6), 1.6, 0))
    hinge = [.72, 1.52, 2.62]
    fwd, y = [], .36
    f = lambda y, d: (xa(y) - d, y)
    for h in hinge:
        fwd += [f(h - .075, .014), f(h - .075, .060), f(h + .075, .060), f(h + .075, .014)]
    blade = [f(.36, .014), *fwd, f(3.56, .014), f(3.56, .13), f(2.45, .13), f(2.15, .20), f(1.92, .40), f(1.70, .60), f(1.40, .68), f(.90, .67), f(.44, .58), f(.36, .52)]
    lo, hi = [q for q in blade if q[1] <= 1.93], [q for q in blade if q[1] >= 1.90]
    with S.part(name="rudder blade", longest=.3):
        side(blade, [], -.034, .034, N, "bottom_wood", .012)
    with S.part(name="rudder strap"):
        for h in hinge:
            for s in (1, -1):
                bar([(xa(h) - .004, h + .012, s * .0), (xa(h) - .05, h + .012, s * .038), (xa(h) - .42 * (1 if h < 2 else .27), h + .012, s * .038)], .050, .008, N, "galv", up=(0, 0, 1))
            S.cyl(.013, .16, (xa(h), h, 0), N, "galv", "Y", 12, .002, rot=[("Z", 16)])
            heads([((xa(h) - q, h + .012, s * .042), (0, 0, s)) for q in ((.12, .22, .34) if h < 2 else (.08,)) for s in (1, -1)], .012, N, "galv")
    with S.part(name="rudder gudgeon"):
        for h in hinge:
            q = h - .045
            P.ring([(.017, -.022), (.034, -.022), (.034, .022), (.017, .022)], (xa(q), q, 0), "", "galv", "Y", 16)
            for s in (1, -1):
                bar([(xa(q) + .018, q, s * .026), (L.post(q) - .156, q, s * .060), (L.post(q) - .14, q, s * .0905), (L.post(q) + .10, q, s * .0905)], .040, .010, "", "galv", up=(0, 0, 1))
    with S.part(name="tiller"):
        y = 3.475
        x = xa(y) - .07
        loft([[(x + .11, y - .05, -.055), (x + .11, y + .06, -.055), (x + .11, y + .06, .055), (x + .11, y - .05, .055)], [(x - .11, y - .05, -.055), (x - .11, y + .06, -.055), (x - .11, y + .06, .055), (x - .11, y - .05, .055)]], N, "galv", bevel=.006)
        P.sweep([(x + .08, y + .005, 0), (x + .5, y + .012, 0), (x + 1.02, y - .03, 0)], [.030, .024, .018], N, "galv", 10)
        S.lathe([(0, -.03), (.024, -.03), (.030, -.02), (.030, .02), (.024, .03), (0, .03)], (x + 1.02, y - .03, 0), N, "galv", "Y", 14)
    print("PACK tiller end", (round(x + 1.02, 3), y - .03), "axis at", round(xa(y), 3))


def screw():
    """the two-bladed propeller whose blades turn in the boss, the shaft's end, the bearing in the deadwood"""
    y, xp = L.SHAFT, -5.03
    N = S.node("propeller", (xp, y, 0))
    with S.part(name="propeller boss"):
        S.lathe([(0, .13), (.050, .125), (.082, .095), (.092, .05), (.092, -.05), (.080, -.085), (.050, -.13), (.018, -.150), (0, -.152)], (xp, y, 0), N, "bronze", "X", 28)
        heads([((xp + .02 * math.cos(a), y + .078 * math.sin(a), .078 * math.cos(a)), (0, math.sin(a), math.cos(a))) for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)], .012, N, "bronze")
    for k in (1, 2):
        s = 1 if k == 1 else -1
        B = S.node(f"propeller blade {k}", (xp, y + s * .092, 0), "propeller")
        with S.part(name=f"propeller blade {k}"):
            S.lathe([(0, -.006), (.052, -.006), (.056, 0), (.050, .012), (.030, .016), (0, .016)], (xp, y + s * .088, 0), B, "bronze", "Y", 20, rot=[("Z", 0 if s > 0 else 180)])
            rings = []
            for i in range(10):
                q = i / 9
                r = .098 + .322 * q
                w = .055 + .115 * math.sin(PI * min(1, .12 + q * .80)) ** .9 if q < .97 else .055
                if q > .85:
                    w *= math.sqrt(max(.12, 1 - ((q - .85) / .155) ** 2))
                tk = .016 * (1 - q) + .004
                tw = (52 - 26 * q) * PI / 180
                ring = []
                for a, b in ((-1, 0), (-.6, .8), (0, 1), (.6, .7), (1, 0), (.6, -.25), (0, -.3), (-.6, -.25)):
                    u, n = a * w, b * tk
                    ring.append((xp + s * 0 + (u * math.cos(tw) - n * math.sin(tw)) * 1, y + s * r, s * (u * math.sin(tw) + n * math.cos(tw))))
                rings.append(ring)
            loft(rings, B, "bronze", angle=60)
    with S.part(name="propeller shaft"):
        SH = S.node("propeller shaft", (-3.0, y, 0))
        P.sweep([(-1.40, y, 0), (-4.93, y, 0)], .032, SH, "steel", 14)
    with S.part(name="stern bearing"):
        S.lathe([(.034, -.03), (.085, -.03), (.095, -.02), (.095, .02), (.070, .05), (.034, .05)], (-4.80, y, 0), "", "bronze", "X", 24, rot=[("Y", 180)])


def chocks():
    """the timber it stands on ashore: blocks under the keel and six shores with pads; a node of its own"""
    N = S.node("chocks", (0, 0, 0))
    with S.part(name="keel block", longest=.5):
        for x in (-4.7, -2.7, -.7, 1.3, 3.3):
            boards([span(x - .13, x + .13, .125, .247, -.46, .46), span(x - .15, x + .15, 0, .125, -.62, .62)], N, "chock_wood", .010)
    for x in (-2.7, -.2, 2.3):
        for s in (1, -1):
            v = .56
            z, y = L.at(x, v)
            (za, ya), (zb, yb) = L.at(x, v - .06), L.at(x, v + .06)
            d = V((0, yb - ya, s * (zb - za))).normalized()
            n = V((0, -abs(d.z), s * abs(d.y))).normalized()
            p = V((x, y, s * z)) + n * .032
            with S.part(name="shore pad", longest=.5):
                a, b = p - d * .22, p + d * .22
                bar([a, b], .20, .055, N, "chock_wood", up=n, bevel=.008)
            foot = V((x, .06, s * (z + .62)))
            top = p + n * .02
            with S.part(name="shore", longest=.6):
                e = (foot - top).normalized()
                pole([top, top.lerp(foot, .5), foot - e * -.0], [.062, .066, .070], N, "chock_wood", 10)
            with S.part(name="shore foot", longest=.6):
                boards([span(x - .22, x + .22, 0, .07, s * (z + .42), s * (z + .86)), (.10, .08, .16, (x + .0, .09, s * (z + .74)), (s * -14, 0, 0))], N, "chock_wood", .008)
