"""Gull Britannia: (vitrine) what the windows have in common: the room, its shelves and steps, cards, jars, tins, boxes, dummies."""
import math

import numpy as np
from PIL import ImageFilter

from kit import (HIGH, WIDE, Mesh, box, cyl, coil, ell, font, grid, join, knit, lathe, letters, lump, paper, puff, rbox, ring, showcard, smooth, ticket, tube)

WOODS = {'oak': '#8a5f35', 'pine': '#b98a52', 'mahogany': '#5a2a18', 'walnut': '#59391f', 'cream': '#d8cba6', 'green': '#2f4a38', 'white': '#e6e2d6', 'grey': '#8d8f8c'}


def wood(w, name='oak', gloss=0.7):
    return w.mat(WOODS.get(name, name), gloss, 0.35, mottle=0.35, ms=14)


def shop_behind(w, dark='#2a2118', things=('#6d5236', '#8a7a58', '#5a6058', '#74503c', '#a89868')):
    """The shop itself, dim, over the window's back: shelves and what is on them, out of the light."""
    im, d = paper(300, 130, dark)
    r = w.r
    for y in (38, 78, 118):
        x = 4
        while x < 292:
            a, h = int(r.integers(6, 22)), int(r.integers(12, 30))
            d.rectangle([x, y - h, x + a, y], fill=things[int(r.integers(len(things)))])
            x += a + int(r.integers(1, 9))
        d.rectangle([0, y, 300, y + 3], fill='#4a3622')
    return im.filter(ImageFilter.GaussianBlur(2.2))


def room(w, bed='#cfc4a4', back='cream', high=0.62, ceil='#d9d4c4', cloth=None, panel=None, dark='#2a2118', curtain=None, lamp=2.2, tile=None):
    """Bed, back, ceiling and the lamps behind the head. `high`: the height of the window's own back; over it is the shop."""
    D = w.deep
    if cloth:
        r = w.r
        ph = r.uniform(0, 6, 5)
        g = grid(150, 40, lambda u, v: (u * WIDE, np.minimum(1, v * 9) * (0.004 + 0.004 * np.sin(u * 2 * math.pi * 7 + ph[0] + v * 5) * np.sin(u * 2 * math.pi * 3 + ph[1] - v * 3) + 0.003 * np.sin(u * 2 * math.pi * 13 + ph[2])), v * D))
        g.uv = g.uv * [WIDE / 0.4, D / 0.4]
        w.add(g, w.mat(bed if not hasattr(cloth, 'size') else '#ffffff', 0.05, 0.8, 0.05, 260, tex=cloth if hasattr(cloth, 'size') else None))
    else:
        g = grid(1, 1, lambda u, v: (u * WIDE, 0 * u, v * D))
        if tile is not None:
            g.uv = g.uv * [WIDE / 0.6, D / 0.6]
        w.add(g, w.mat(bed if tile is None else '#ffffff', 0.35, 0.35, mottle=0.2, ms=20, tex=tile))
    if curtain:
        n = 34
        g = grid(560, 6, lambda u, v: (u * WIDE, v * high, D - 0.02 - 0.022 * np.sin(u * 2 * math.pi * n) - 0.008 * np.sin(u * 2 * math.pi * 11 + v)))
        w.add(g, w.mat(curtain, 0.15, 0.6))
        w.add(tube([(0, high + 0.005, D - 0.03), (WIDE / 2, high + 0.005, D - 0.03), (WIDE, high + 0.005, D - 0.03)], 0.011), w.metal('#c79a4a', 0.3))
    elif high > 0:
        w.add(box(WIDE + 0.001, high, 0.02).at(WIDE / 2, 0, D), wood(w, back, 0.3))
        if panel is None or panel:
            for i in range(6):
                w.add(rbox(0.4, max(0.1, high - 0.16), 0.02, 0.008).at(WIDE * (i + 0.5) / 6, 0.08, D - 0.012), wood(w, back, 0.3))
        w.add(box(WIDE + 0.001, 0.03, 0.05).at(WIDE / 2, high, D - 0.01), wood(w, back, 0.5))
    if high < HIGH - 0.05:
        im = shop_behind(w, dark)
        w.add(box(WIDE + 0.001, HIGH, 0.01).at(WIDE / 2, 0, D + 0.03), w.mat('#ffffff', tex=im, times=0.8))
    w.add(grid(1, 1, lambda u, v: (u * WIDE, 0 * u + HIGH + 0.0005, v * (D + 0.04))), w.mat(ceil))
    if lamp:
        w.add(grid(1, 1, lambda u, v: (u * WIDE, 0 * u + HIGH - 0.004, 0.02 + v * 0.05)), w.lamp(times=lamp))


def tk(w, text, x, y, z, s=0.13, lean=14, ry=0, **k):
    """A price ticket, stood up."""
    im = ticket(text, **k)
    w.add(box(s, s * im.size[1] / im.size[0], 0.003).at(rx=lean, ry=ry).at(x, y, z), w.mat('#ffffff', 0.1, 0.6, tex=im))


def card(w, lines, x, y, z, s=0.45, lean=10, ry=0, aspect=0.66, hang=0, **k):
    """A show card; hung from the head by two strings if `hang`."""
    px = 420
    im = showcard(lines, px, int(px * aspect), **k)
    w.add(box(s, s * aspect, 0.006).at(rx=lean, ry=ry).at(x, y, z), w.mat('#ffffff', 0.1, 0.6, tex=im))
    if hang:
        for q in (-0.4, 0.4):
            w.add(tube([(x + q * s, y + s * aspect - 0.01, z), (x + q * s, (y + s * aspect + HIGH) / 2, z), (x + q * s, HIGH, z)], 0.0018, 5), w.mat('#c8b890'))


def shelf(w, y, z, d=0.2, x0=0.0, x1=WIDE, glass=True, mat=None, legs=True, t=0.008):
    """A shelf the length of the window, on uprights from the bed."""
    w.add(box(x1 - x0, t, d).at((x0 + x1) / 2, y - t, z), w.glass('#dff2e8') if glass else (mat or wood(w, 'cream')))
    if glass:  # its green edge
        w.add(box(x1 - x0, t, 0.003).at((x0 + x1) / 2, y - t, z - d / 2 - 0.002), w.mat('#8fc4b0', 0.9, 0.1))
    if legs:
        n = max(2, round((x1 - x0) / 0.75))
        for i in range(n):
            x = x0 + (x1 - x0) * (i + 0.5) / n
            for q in (-0.4, 0.4):
                w.add(cyl(0.006, y - t, 10, False).at(x, 0, z + q * d), w.metal('#d2cfc6', 0.2))


def step(w, x, y, z, ww, h, d, mat):
    w.add(rbox(ww, h, d, 0.006).at(x, y, z), mat)


def tin(w, x, y, z, r=0.037, h=0.11, col='#a8231c', word=None, band='#efe2bd', ink='#1f1a18', ry=0, pic=None):
    im, d = paper(400, 180, col)
    d.rectangle([0, 46, 400, 134], fill=band)
    d.rectangle([0, 8, 400, 14], fill=band)
    d.rectangle([0, 166, 400, 172], fill=band)
    if pic:
        for q in (-1, 1):
            d.ellipse([200 + q * 74 - 22, 66, 200 + q * 74 + 22, 114], fill=pic)
    if word:
        letters(d, word, 200, 90, 60, 'sans', ink, 104 if pic else 170)
    w.add(cyl(r, h, 26, False).at(ry=ry).at(x, y, z), w.mat('#ffffff', 0.8, 0.25, tex=im))
    m = w.metal('#d5d3cc', 0.25)
    for q in (0, h - 0.004):
        w.add(lathe([(r + 0.0005, 0), (r + 0.002, 0.002), (r + 0.0005, 0.004)], 26).at(x, y + q, z), m)
    w.add(lathe([(r, h - 0.001), (r * 0.9, h - 0.001), (r * 0.88, h - 0.004), (0, h - 0.004)], 26).at(x, y, z), m)


def pyramid(w, x, y, z, n, make, r, h, dz=0.8):
    """Tins in a pyramid: n along the foot, one row fewer each step up."""
    for k in range(n):
        for i in range(n - k):
            make(x + (i - (n - k - 1) / 2) * 2.04 * r, y + k * h, z + k * r * 0.12 * dz)


def packet(w, x, y, z, ww=0.09, h=0.14, d=0.05, col='#24508a', word=None, band='#f0e6c8', ink='#1d2a48', ry=0, style=0, rx=0, rz=0):
    im, q = paper(180, 280, col)
    if style == 0:
        q.ellipse([14, 70, 166, 200], fill=band)
    elif style == 1:
        q.rectangle([0, 84, 180, 188], fill=band)
        q.rectangle([0, 20, 180, 30], fill=band)
        q.rectangle([0, 250, 180, 260], fill=band)
    else:
        q.polygon([(0, 60), (180, 110), (180, 220), (0, 170)], fill=band)
    if word:
        letters(q, word, 90, 136 if style != 2 else 140, 60, 'sans', ink, 126)
    w.add(box(ww, h, d).at(rx=rx, ry=ry, rz=rz).at(x, y, z), w.mat('#ffffff', 0.4, 0.4, tex=im))


JAR = [(0.03, 0), (0.062, 0.004), (0.066, 0.02), (0.066, 0.17), (0.058, 0.19), (0.046, 0.2), (0.046, 0.215)]


def jar(w, x, y, z, fill, s=1.0, word=None, lid='#2b1a12', level=0.8, big=0.011, n=130):
    """A sweet jar: glass, a stopper and what is in it."""
    w.add(lathe(JAR, 28).at(s=s).at(x, y, z), w.glass('#eef8f2'))
    w.add(lathe([(0.048, 0.21), (0.054, 0.214), (0.054, 0.236), (0.048, 0.24), (0.048, 0.24), (0, 0.242)], 24).at(s=s).at(x, y, z), w.mat(lid, 0.8, 0.25))
    ms = [w.mat(c, 0.7, 0.2) for c in fill]
    w.add(cyl(0.05, 0.17 * level, 20).at(s=s).at(x, y + 0.006, z), w.mat(fill[0], times=0.6))
    # A skin of sweets against the glass, on a core of their colour.
    r = w.r
    m = ell(big, big * 0.8, big, 6)
    for _ in range(n):
        a, h = r.uniform(0, 6.283), r.uniform(0.012, 0.17 * level)
        q = 0.0635 - big
        w.add(m.at(ry=r.uniform(0, 90), rz=r.uniform(-40, 40)).at(math.cos(a) * q * s + x, y + h * s, z + math.sin(a) * q * s, s=1), ms[int(r.integers(len(ms)))])
    for _ in range(26):
        a, q = r.uniform(0, 6.283), math.sqrt(r.uniform(0, 1)) * 0.05
        w.add(m.at(x + math.cos(a) * q * s, y + (0.17 * level + 0.008) * s, z + math.sin(a) * q * s), ms[int(r.integers(len(ms)))])
    if word:
        im, d = paper(160, 70, '#f2ead2')
        letters(d, word, 80, 35, 44, 'serif', '#5a1712', 140)
        g = grid(12, 1, lambda u, v: (np.sin((u - 0.5) * 1.5) * 0.0675 * s, (0.075 + v * 0.05) * s, -np.cos((u - 0.5) * 1.5) * 0.0675 * s))
        w.add(g.at(x, y, z), w.mat('#ffffff', 0.2, tex=im))


BOTTLE = [(0.0, 0.0), (0.034, 0.002), (0.037, 0.012), (0.037, 0.12), (0.03, 0.15), (0.013, 0.178), (0.012, 0.205), (0.015, 0.208), (0.015, 0.216)]


def bottle(w, x, y, z, col='#3a2412', s=1.0, sx=1.0, word=None, label='#efe5c8', cap='#1c1c1c', ink='#22304a', clear=False, prof=None):
    p = prof or BOTTLE
    w.add(lathe(p, 22).at(s=(s * sx, s, s * sx)).at(x, y, z), w.mat(col, 1, 0.06) if not clear else w.glass(col))
    top = p[-1]
    w.add(cyl(top[0] * 1.1, 0.02, 16).at(s=(s * sx, s, s * sx)).at(x, y + top[1] * s, z), w.mat(cap, 0.6, 0.3))
    if label:
        im, d = paper(150, 110, label)
        d.rectangle([5, 5, 144, 104], outline=ink, width=3)
        if word:
            letters(d, word, 75, 55, 56, 'serif', ink, 124)
        R = 0.0378 * s * sx
        g = grid(12, 1, lambda u, v: (np.sin((u - 0.5) * 2.1) * R, (0.035 + v * 0.06) * s, -np.cos((u - 0.5) * 2.1) * R))
        w.add(g.at(x, y, z), w.mat('#ffffff', 0.15, tex=im))


def torso(w, x, y, z, mat, s=1.0, stand=True, neck=True, ry=0, wide=1.0):
    """A dressmaker's bust, 0.62 m from hip to neck at s 1, on a turned stand."""
    prof = [(0.150, 0.0), (0.158, 0.05), (0.155, 0.10), (0.128, 0.20), (0.115, 0.25), (0.125, 0.32), (0.150, 0.40), (0.152, 0.46), (0.150, 0.51), (0.120, 0.555), (0.070, 0.580), (0.050, 0.592), (0.046, 0.64)]
    m = lathe(prof, 36)

    def shape(v):
        t = np.clip((v[:, 1] - 0.36) / 0.1, 0, 1) * np.clip((0.56 - v[:, 1]) / 0.1, 0, 1)
        v[:, 2] *= 0.66
        # A chest, and the shoulders' width.
        v[:, 2] -= np.where(v[:, 2] < 0, 0.035 * t * np.exp(-((np.abs(v[:, 0]) - 0.065) / 0.05) ** 2), 0)
        k = np.clip((v[:, 1] - 0.4) / 0.12, 0, 1) * np.clip((0.6 - v[:, 1]) / 0.03, 0, 1)
        v[:, 0] *= (1.16 + 0.2 * k) * wide
        return v
    m = m.bend(shape).at(s=s, ry=ry).at(x, y, z)
    w.add(m, mat)
    if stand:
        b = wood(w, 'mahogany')
        w.add(cyl(0.014, max(y, 0.02), 12, False).at(x, 0, z), b)
        w.add(lathe([(0.12, 0), (0.12, 0.012), (0.05, 0.03), (0.015, 0.05)], 24).at(x, 0, z), b)
    if neck:
        w.add(lathe([(0.046, 0), (0.05, 0.006), (0.02, 0.018), (0.012, 0.03), (0.018, 0.045), (0, 0.055)], 20).at(s=s).at(x, y + 0.64 * s, z), wood(w, 'mahogany'))
    return m


def head(w, x, y, z, skin='#d9b494', hair=None, s=1.0, ry=0, hat=None):
    """A milliner's head: a face in the plainest shapes, on a long neck."""
    m = w.mat(skin, 0.5, 0.35)
    w.add(ell(0.075, 0.105, 0.09, 20).at(s=s, ry=ry).at(x, y + 0.23 * s, z), m)
    w.add(lathe([(0.075, 0), (0.06, 0.02), (0.044, 0.06), (0.042, 0.16)], 24).at(s=s).at(x, y, z), m)
    c, q = math.cos(math.radians(ry)), math.sin(math.radians(ry))

    def on(px, py, pz):
        return x + (px * c + pz * q) * s, y + py * s, z + (-px * q + pz * c) * s
    w.add(ell(0.011, 0.026, 0.016, 10).at(s=s, rx=-14).at(*on(0, 0.222, -0.09)), m)
    lips = w.mat('#a83a34', 0.5, 0.3)
    w.add(ell(0.02, 0.0065, 0.008, 10).at(s=s).at(*on(0, 0.178, -0.081)), lips)
    ink = w.mat('#2a1c18', 0.3)
    for k in (-1, 1):
        w.add(ell(0.014, 0.004, 0.006, 8).at(s=s, rz=-4 * k).at(*on(k * 0.032, 0.238, -0.08)), ink)
        w.add(ell(0.016, 0.0022, 0.005, 8).at(s=s, rz=-10 * k).at(*on(k * 0.032, 0.26, -0.079)), ink)
    if hair:
        w.add(ell(0.092, 0.1, 0.1, 22).bend(lambda v: v * (1 + 0.03 * np.sin(v[:, :1] * 160 + 9 * np.sin(v[:, 1:2] * 40)))).at(s=s, ry=ry).at(*on(0, 0.268, 0.022)), w.mat(hair, 0.6, 0.35, 0.25, 90))


JUMPER = [(0.36, 0.04, 1), (0.36, 0.5), (0.3, 0.42), (0.17, 0.12), (0.03, 0.17), (0.17, 0.62), (0.26, 0.86), (0.4, 0.95, 1), (0.5, 0.88), (0.6, 0.95, 1), (0.74, 0.86), (0.83, 0.62), (0.97, 0.17), (0.83, 0.12), (0.7, 0.42), (0.64, 0.5), (0.64, 0.04, 1)]
JACKET = [(0.29, 0.02, 1), (0.31, 0.45), (0.28, 0.4), (0.24, 0.1), (0.12, 0.1), (0.13, 0.5), (0.2, 0.84), (0.38, 0.95, 1), (0.5, 0.93), (0.62, 0.95, 1), (0.8, 0.84), (0.87, 0.5), (0.88, 0.1), (0.76, 0.1), (0.72, 0.4), (0.69, 0.45), (0.71, 0.02, 1)]
DRESS = [(0.2, 0.02, 1), (0.34, 0.34), (0.39, 0.56), (0.35, 0.72), (0.27, 0.68), (0.19, 0.78), (0.32, 0.93), (0.42, 0.97, 1), (0.5, 0.9), (0.58, 0.97, 1), (0.68, 0.93), (0.81, 0.78), (0.73, 0.68), (0.65, 0.72), (0.61, 0.56), (0.66, 0.34), (0.8, 0.02, 1)]


def cloth_on(im, reps):
    """A cloth repeated over a garment's square."""
    s = im.size[0]
    q = max(1, int(round(reps)))
    out = im.resize((max(24, 768 // q),) * 2)
    big = paper(out.size[0] * q, out.size[1] * q)[0]
    for i in range(q):
        for j in range(q):
            big.paste(out, (i * out.size[0], j * out.size[1]))
    return big


def garment(w, kind, x, y, z, s, im, thick=0.05, folds=0.006, seed=1, lean=6, ry=0, gloss=0.05, hanger=True):
    w.add(puff(kind, s, thick, max(0.004, s / 150), folds, seed, 0.3).at(rx=lean, ry=ry).at(x, y, z), w.mat('#ffffff', gloss, 0.6, 0.06, 320, tex=im))
    if hanger:
        t = math.tan(math.radians(lean))
        w.add(tube([(x, y + s * 0.88, z + s * 0.88 * t), (x, y + s, z + s * t), (x + 0.02, y + s + 0.03, z + s * t), (x, y + s + 0.05, z + s * t), (x - 0.02, y + s + 0.035, z + s * t)], 0.0025, 6), w.metal('#8a8a88', 0.3))


def rail(w, y, z, col='#c79a4a', r=0.011):
    w.add(tube([(0, y, z), (WIDE / 2, y, z), (WIDE, y, z)], r), w.metal(col, 0.25))


def plate(w, x, y, z, r=0.12, rim='#2a4a8a', face='#f3f0e6', stand=True, lean=16, mid=None):
    """A plate on its edge, facing the street."""
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (256, 256), face)
    d = ImageDraw.Draw(im)
    for q, c in ((4, rim), (14, face), (20, rim), (24, face)):
        d.ellipse([q, q, 255 - q, 255 - q], fill=c)
    for i in range(18):
        a = i * 0.349
        d.ellipse([128 + 92 * math.cos(a) - 9, 128 + 92 * math.sin(a) - 9, 128 + 92 * math.cos(a) + 9, 128 + 92 * math.sin(a) + 9], fill=rim)
    if mid:
        for i in range(7):
            a = i * 0.9
            d.ellipse([128 + 24 * math.cos(a) - 15, 128 + 24 * math.sin(a) - 15, 128 + 24 * math.cos(a) + 15, 128 + 24 * math.sin(a) + 15], fill=mid)
    m = lathe([(0, 0.0), (0.62, 0.0), (0.7, 0.05), (1.0, 0.13)], 40)
    m.uv = np.stack([m.v[:, 0] / 2 + 0.5, m.v[:, 2] / 2 + 0.5], 1)
    w.add(m.at(s=r, rx=-90 + lean).at(x, y + r, z), w.mat('#ffffff', 1, 0.12, tex=im))


def bowl_of(w, x, y, z, r, items, col='#e8e4d8'):
    w.add(lathe([(r * 0.4, 0), (r * 0.45, 0.01), (r * 0.9, r * 0.45), (r, r * 0.62), (r * 0.95, r * 0.6), (r * 0.4, 0.02), (0, 0.02)], 30).at(x, y, z), w.mat(col, 1, 0.12))


def fern(w, x, y, z, s=0.3, pot='#8a4028', leaves=12, col='#2f5a2a'):
    """A pot plant: long leaves that go up and over."""
    w.add(lathe([(0.32, 0), (0.42, 0.55), (0.47, 0.56), (0.47, 0.68), (0.4, 0.68), (0.38, 0.6), (0, 0.6)], 24).at(s=s * 0.42).at(x, y, z), w.mat(pot, 0.3, 0.5, mottle=0.3))
    r = w.r
    m = [w.mat(col, 0.5, 0.4), w.mat('#4f7a34', 0.5, 0.4)]
    for i in range(leaves):
        a, up, out = i * 2.4 + r.uniform(-0.3, 0.3), r.uniform(0.7, 1.15) * s, r.uniform(0.3, 0.75) * s
        wd = 0.055 * s / 0.3 * r.uniform(0.7, 1)

        def fn(u, v, a=a, up=up, out=out, wd=wd):
            q = out * v ** 1.4
            h = s * 0.26 + up * (v - 0.55 * v ** 2.6)
            ww = (u - 0.5) * wd * np.sin(np.clip(v * 0.95 + 0.05, 0, 1) * math.pi) ** 0.7
            return q * math.cos(a) - ww * math.sin(a), h + 0.25 * np.abs(ww), q * math.sin(a) + ww * math.cos(a)
        w.add(grid(4, 16, fn).at(x, y, z), m[i % 2])


def flowers(w, x, y, z, cols=('#d84a4a', '#f0d050', '#f2efe4'), n=16, s=1.0, vase='#e8e4da'):
    w.add(lathe([(0.03, 0), (0.05, 0.02), (0.055, 0.07), (0.03, 0.13), (0.036, 0.16)], 24).at(s=s).at(x, y, z), w.mat(vase, 1, 0.12))
    r = w.r
    g = w.mat('#3a5a2c', 0.3)
    for i in range(n):
        a, q = r.uniform(0, 6.28), 0.11 * math.sqrt(r.uniform(0, 1)) * s
        h = (0.24 + r.uniform(-0.05, 0.09)) * s
        p = (x + math.cos(a) * q, y + h, z + math.sin(a) * q)
        w.add(tube([(x, y + 0.13 * s, z), ((x + p[0]) / 2, y + 0.2 * s, (z + p[2]) / 2), p], 0.002 * s, 5), g)
        m = w.mat(cols[i % len(cols)], 0.1, 0.6)
        for k in range(6):
            b = k * 1.047
            w.add(ell(0.013 * s, 0.006 * s, 0.011 * s, 6).at(p[0] + math.cos(b) * 0.013 * s, p[1] + math.sin(b) * 0.013 * s, p[2] - 0.004), m)
        w.add(ell(0.007 * s, n=6).at(p[0], p[1], p[2] - 0.01 * s), w.mat('#e0b030'))


def net(w, y0=0.0, y1=0.6, z=0.12, col='#e9e4d2', n=30, rod=True, thin=0.0):
    """A net curtain on a brass rod: soft folds over the lower part of the glass."""
    r = w.r
    ph = r.uniform(0, 6, 3)
    g = grid(600, 8, lambda u, v: (u * WIDE, y0 + v * (y1 - y0), z - 0.013 * np.sin(u * 2 * math.pi * n + 1.2 * np.sin(u * 2 * math.pi * 4 + ph[0])) - 0.006 * np.sin(u * 2 * math.pi * 9 + ph[1] + v)))
    im = knit(col, size=64, rows=16, dark=0.86)
    g.uv = g.uv * [60, 12]
    w.add(g, w.mat('#ffffff', 0, tex=im))
    if rod:
        rail(w, y1 - 0.02, z + 0.0, r=0.009)
