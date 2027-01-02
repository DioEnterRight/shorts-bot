"""relief.py: cast ornament as height, normal and mask pictures, drawn in code (no photo, no scan, our own design).

    python sz/ours/blender/relief.py <out folder>      writes frieze.png and panel.png: R, G = normal x, y; B = height; A = cavity (1 = open, 0 = deep in a corner)
Scrolls, leaves and beads are laid as rounded ridges ("stamps" with a dome profile), so the relief is round like a casting and not cut out of a plate.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


class Relief:
    def __init__(self, w, h):
        self.h = np.zeros((h, w), np.float32)
        self.w, self.t = w, h

    def stamp(self, x, y, r, top=1.0, base=0.0):
        """one dome of radius r (pixels); overlapping domes keep the higher one"""
        x0, x1, y0, y1 = int(max(0, x - r - 1)), int(min(self.w, x + r + 2)), int(max(0, y - r - 1)), int(min(self.t, y + r + 2))
        if x1 <= x0 or y1 <= y0 or r < .6:
            return
        yy, xx = np.mgrid[y0:y1, x0:x1]
        d = 1 - ((xx - x) ** 2 + (yy - y) ** 2) / (r * r)
        z = np.where(d > 0, base + (top - base) * np.sqrt(np.clip(d, 0, 1)), 0)
        self.h[y0:y1, x0:x1] = np.maximum(self.h[y0:y1, x0:x1], z)

    def ridge(self, pts, width, top=1.0):
        """a ridge along points; width(s) and top at s = 0..1"""
        p = np.asarray(pts, float)
        seg = np.hypot(*np.diff(p, axis=0).T)
        s = np.r_[0, np.cumsum(seg)]
        n = max(2, int(s[-1] / 1.6))
        for u in np.linspace(0, 1, n):
            r = width(u)
            self.stamp(np.interp(u * s[-1], s, p[:, 0]), np.interp(u * s[-1], s, p[:, 1]), r, top * min(1, .45 + r / 16))

    def leaf(self, x, y, a, size, bend=.5, top=.9):
        """an acanthus lobe: a pointed ridge with side veins cut into it"""
        u = np.linspace(0, 1, 24)
        ang = a + bend * u
        px = x + np.cumsum(np.cos(ang)) * size / 24
        py = y + np.cumsum(np.sin(ang)) * size / 24
        self.ridge(np.c_[px, py], lambda s: size * .2 * np.sin(np.pi * min(1, s * .9 + .1)) ** .8 + .6, top)
        mid = [(px[i], py[i], ang[i]) for i in range(3, 22, 3)]
        for i, (mx, my, ma) in enumerate(mid):
            for side in (-1, 1):
                r = size * .11 * (1 - i / 9)
                q = ma + side * .9
                self.ridge([(mx, my), (mx + np.cos(q) * r * 1.9, my + np.sin(q) * r * 1.9)], lambda s, r=r: r * .62 * (1 - .5 * s), top * .8)

    def scroll(self, x, y, size, turns, a0, hand, leaves=5):
        """a spiral that ends in a boss, with leaves on its outside"""
        t = np.linspace(0, 1, 160)
        r = size * np.exp(-2.6 * t)
        a = a0 + hand * turns * 2 * np.pi * t
        p = np.c_[x + r * np.cos(a), y + r * np.sin(a)]
        self.ridge(p, lambda s: size * (.1 - .055 * s))
        self.stamp(x, y, size * .13, 1)
        for k in np.linspace(.02, .42, leaves):
            i = int(k * 159)
            self.leaf(p[i, 0], p[i, 1], a[i] + hand * .75, size * (.62 - .75 * k), -hand * 1.1)
        return p[0]

    def beads(self, x0, y0, x1, y1, r, gap=2.35):
        n = max(2, int(np.hypot(x1 - x0, y1 - y0) / (r * gap)))
        for u in np.linspace(0, 1, n):
            self.stamp(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, r, .85)

    def rope(self, x0, y0, x1, y1, r):
        d = np.array([x1 - x0, y1 - y0], float)
        L = np.hypot(*d)
        d /= L
        n = np.array([-d[1], d[0]])
        for u in np.arange(0, L, r * 1.15):
            c = np.array([x0, y0]) + d * u
            self.ridge([c - n * r * .8 - d * r * .55, c + n * r * .8 + d * r * .55], lambda s: r * .5, .8)

    def out(self, path, depth, stipple=.07, seed=7):
        g = np.random.default_rng(seed)
        ground = np.zeros_like(self.h)
        n = int(self.w * self.t / 190)   # the punched ground between the scrolls
        for x, y, r in zip(g.uniform(0, self.w, n), g.uniform(0, self.t, n), g.uniform(3, 5.5, n)):
            x0, y0 = int(x), int(y)
            yy, xx = np.mgrid[max(0, y0 - 6):min(self.t, y0 + 7), max(0, x0 - 6):min(self.w, x0 + 7)]
            d = np.clip(1 - ((xx - x) ** 2 + (yy - y) ** 2) / (r * r), 0, 1)
            s = ground[max(0, y0 - 6):min(self.t, y0 + 7), max(0, x0 - 6):min(self.w, x0 + 7)]
            np.maximum(s, stipple * np.sqrt(d), out=s)
        h = gaussian_filter(np.maximum(self.h, ground), .9)
        gy, gx = np.gradient(h * depth)
        k = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
        cav = np.clip(.62 + 1.5 * (h - gaussian_filter(h, 13)) + .9 * (h - gaussian_filter(h, 4)), 0, 1)
        img = np.stack([-gx * k * .5 + .5, gy * k * .5 + .5, h / max(1e-6, h.max()), cav], -1)
        Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), "RGBA").save(path)


def vine(r, circles, m_x=None, width=.105, fill=True):
    """a rinceau: one stem that runs round a row of circles, left and right in turn, and sends a leafy spiral into each. circles = [(x, y, radius, start angle, hand)]"""
    X = (lambda v: 2 * m_x - v) if m_x is not None else (lambda v: v)
    f = -1 if m_x is not None else 1
    for x, y, R, a0, hand in circles:
        t = np.linspace(0, 1, 260)
        turn = np.pi + 3.1 * np.pi * np.clip((t - .34) / .66, 0, 1)
        ang = a0 + hand * np.where(t < .34, np.pi * t / .34, turn)
        rad = R * np.where(t < .34, 1, 1 - .86 * np.clip((t - .34) / .66, 0, 1) ** .85)
        px, py = x + rad * np.cos(ang), y + rad * np.sin(ang)
        r.ridge(np.c_[X(px), py], lambda s, R=R: R * (width - .05 * s))
        r.stamp(X(px[-1]), py[-1], R * .15, 1)
        for q in range(5):   # the flower in the eye of the spiral
            w = q * 2 * np.pi / 5
            r.leaf(X(x + R * .1 * np.cos(w)), y + R * .1 * np.sin(w), w if f > 0 else np.pi - w, R * .3, 0, .8)
        dx, dy = np.gradient(px), np.gradient(py)
        head = np.arctan2(dy, dx)
        for k, z, side in ((.04, .62, 1), (.13, .66, 1), (.22, .7, 1), (.31, .62, 1), (.4, .52, 1), (.49, .46, 1), (.58, .4, 1), (.2, .42, -1), (.36, .4, -1), (.47, .34, -1)):
            i = int(k * 259)
            q = head[i] - hand * side * .62
            L = R * z * (.62 if side < 0 else .8)
            r.leaf(X(px[i]), py[i], q if f > 0 else np.pi - q, L, -hand * side * f * .9, .85)


def palmette(r, x, y, size, up=True, n=9, spread=1.18):
    d = -1 if up else 1
    for q in np.linspace(-spread, spread, n):
        r.leaf(x, y, d * np.pi / 2 + q, size * (1 - .3 * abs(q) / spread), .35 * np.sign(q) * (1 if up else -1), .95)
    r.stamp(x, y - d * size * .02, size * .16, 1)


def frieze():
    """the drawer's front, 4 : 1; also the lid"""
    r = Relief(2048, 512)
    R = 148
    row = []
    for i in range(3):
        x, up = 1024 + 262 + i * 2 * R, i % 2 == 0
        row.append((x, 256, R, np.pi, 1 if up else -1))
    for m in (None, 1024):
        vine(r, row, m)
    palmette(r, 1024, 290, 190)
    palmette(r, 1024, 306, 130, False, 5, .9)
    for y in (22, 490):
        r.rope(16, y, 2032, y, 12)
        r.ridge([(40, y + (24 if y < 256 else -24)), (2008, y + (24 if y < 256 else -24))], lambda s: 5, .7)
    for x in (22, 2026):
        r.rope(x, 16, x, 496, 12)
    return r


def panel():
    """a cheek of the case, square"""
    r = Relief(1024, 1024)
    for m in (None, 512):
        vine(r, [(728, 742, 172, np.pi, 1), (742, 398, 150, np.pi * .62, -1), (900, 560, 74, np.pi, 1), (905, 212, 80, np.pi * .8, 1), (905, 925, 66, np.pi * 1.2, -1)], m)
    palmette(r, 512, 420, 250, True, 11)
    palmette(r, 512, 640, 170, False, 7, 1.0)
    palmette(r, 512, 200, 150, True, 7, .9)
    r.ridge([(512, 430), (512, 650)], lambda s: 20)
    palmette(r, 512, 880, 110, False, 5, .9)
    return r


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    frieze().out(out / "frieze.png", 15)
    panel().out(out / "panel.png", 15)
