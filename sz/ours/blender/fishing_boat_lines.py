"""fishing_boat_lines.py: the lines of the motor cutter fishing_boat (numbers only, no Blender): hull surface, sheer, deck, the two ends. Metres; +X = the bow, +Y up, +Z = starboard; y = 0 is the ground, the keel stands
KB over it on its blocks. The skin is one surface P(t, v): t = 0 at the sternpost, 1 at the stem; v = 0 at the keel (the rabbet), 1 at the deck's edge."""
import math

KB = .25                     # under side of the keel over the ground
KT = .53                     # top of the keel = the rabbet amidships
KH = .085                    # half the thickness of keel, stem and sternpost
XS0, YS0, RAKE = -5.55, 1.58, .285      # the foot of the planking on the sternpost, and how the post leans aft
XD0, XD1 = -5.90, 5.80       # the deck's ends on post and stem
WL = 1.90                    # the water line: 1.65 m over the under side of the keel
PL, FR = .05, .10            # thickness of the planks, depth of the frames
SHAFT = 1.00                 # height of the propeller shaft


def ss(s):
    s = min(1, max(0, s))
    return s * s * (3 - 2 * s)


def rabbet(x):
    """height of the planking's lower edge along the keel: level, then up the run to the sternpost"""
    return KT + .97 * ss((-2.9 - x) / 1.85) + .08 * ss((-4.75 - x) / .8)


def sheer(x):
    return 2.50 + (.70 * ((x + 1.5) / 7.30) ** 2 if x > -1.5 else .30 * ((x + 1.5) / 4.40) ** 2)


def beam(x):
    """half breadth at the deck's edge, outside of the planks"""
    u, p, q = ((x + .2) / 6.0, 2.5, .72) if x > -.2 else ((-.2 - x) / 5.70, 2.7, .68)
    return KH + (2.0 - KH) * max(0.0, 1 - min(1, u) ** p) ** q


def bez(a, b, c, d, v):
    w = 1 - v
    return w * w * w * a + 3 * w * w * v * b + 3 * w * v * v * c + v * v * v * d


def _zy(t, v):
    x0, x1 = XS0 + t * (4.55 - XS0), XD0 + t * (XD1 - XD0)
    yr, yd, b = rabbet(x0), sheer(x1), beam(x1) - KH
    f, H = max(0, math.sin(math.pi * t)) ** .7, yd - yr
    return KH + bez(0, b * (.22 + .42 * f), b * (.62 + .42 * f), b, v), bez(yr, yr + H * (.22 - .12 * f), yr + H * (.62 - .20 * f), yd, v)


def post(y):
    """the fore face of the sternpost"""
    return XS0 - RAKE * (y - YS0)


def stem(v):
    return 4.55 + .92 * (1 - (1 - v) ** 2.4) + .33 * v


def ends(v):
    return post(_zy(0, v)[1]), stem(v)


def P(t, v):
    a, b = ends(v)
    z, y = _zy(t, v)
    return a + t * (b - a), y, z


def inner(t, v, off):
    """the surface moved inwards by off"""
    e = 1e-3
    a, b = P(max(0, t - e), v), P(min(1, t + e), v)
    c, d = P(t, max(0, v - e)), P(t, min(1, v + e))
    u, w = [q - p for p, q in zip(a, b)], [q - p for p, q in zip(c, d)]
    n = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0])
    l = math.sqrt(sum(q * q for q in n))
    s = -1 if n[2] > 0 else 1
    p = P(t, v)
    return [p[i] + s * off * n[i] / l for i in range(3)]


def at(x, v):
    """(z, y) of the outer skin in the upright plane at x"""
    a, b = ends(v)
    return _zy(min(1, max(0, (x - a) / (b - a))), v)


def sec(x, off=0.0, v0=0.0, v1=1.0, n=16):
    """the section at x, moved inwards by off: [(z, y)] from the keel to the deck, starboard"""
    out, e = [], 1e-3
    for i in range(n + 1):
        v = v0 + (v1 - v0) * i / n
        (za, ya), (zb, yb), (z, y) = at(x, max(0, v - e)), at(x, min(1, v + e)), at(x, v)
        dz, dy = zb - za, yb - ya
        l = math.hypot(dz, dy)
        out.append((z - off * dy / l, y + off * dz / l))
    return out


def hw(x, y, off=PL):
    """half the width inside at the height y"""
    s = sec(x, off, n=60)
    if y <= s[0][1]:
        return s[0][0]
    for (za, ya), (zb, yb) in zip(s, s[1:]):
        if ya <= y <= yb:
            return za + (zb - za) * (y - ya) / max(1e-9, yb - ya)
    return s[-1][0]


def vat(t, y):
    """v where the frame line t reaches the height y"""
    a, b = 0.0, 1.0
    for _ in range(40):
        m = (a + b) / 2
        a, b = (m, b) if _zy(t, m)[1] < y else (a, m)
    return (a + b) / 2


def deck(x, z=0.0):
    """top of the deck: a camber of 7 cm"""
    return sheer(x) + .07 * (1 - min(1, abs(z) / beam(x)) ** 2)


if __name__ == "__main__":
    print("stem", [tuple(round(q, 2) for q in P(1, v / 5)) for v in range(6)])
    print("stern", [tuple(round(q, 2) for q in P(0, v / 5)) for v in range(6)])
    for x in (-5, -4.5, -4, -3.5, -3, -2, -1, 0, 1, 2, 3, 3.5, 4, 4.5, 5):
        print(x, "sheer", round(sheer(x), 2), "beam", round(beam(x), 2), "rabbet", round(rabbet(x), 2), "inside at y", {y: round(hw(x, y), 2) for y in (.8, 1.0, 1.3, 1.6, 2.0, 2.4)})
