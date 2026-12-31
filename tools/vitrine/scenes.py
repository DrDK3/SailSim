"""Gull Britannia: (vitrine) the displays, one function a window. What each shop showed is from general knowledge of such
windows in the 1960s and docs/1967/trades.md, not from photographs of these shops."""
import math

import numpy as np
from PIL import Image, ImageFilter

from kit import HIGH, WIDE, box, check, coil, cyl, ell, grid, join, knit, lathe, letters, lump, paper, print_cloth, puff, rbox, ring, rows_of, showcard, tube, weave
from props import (BOTTLE, DRESS, JACKET, JUMPER, bottle, bowl_of, card, cloth_on, fern, flowers, garment, head, jar, net, packet, plate, pyramid, rail, room, shelf, shop_behind, step, tin, tk, torso, wood)

SCENES = {}


def scene(name, deep=0.8):
    def d(fn):
        SCENES[name] = (fn, deep)
        return fn
    return d


RED, NAVY, CREAM, GREEN = '#a8231c', '#223a6a', '#efe6d0', '#2f5a3a'


# ------------------------------------------------------------------------------------------------------ food
def loaf(w, x, y, z, kind, ry=0, s=1.0):
    crust = w.mat('#a8652a', 0.35, 0.45, 0.5, 55, 0.55, 16)
    pale = w.mat('#d8a860', 0.2, 0.5, 0.5, 70, 0.5, 22)
    dark = w.mat('#7a3f18', 0.4, 0.4, 0.5, 60, 0.5, 18)
    if kind == 'cottage':
        w.add(lump(0.1, 0.062, 0.1, int(x * 97)).at(s=s).at(x, y + 0.055 * s, z), crust)
        w.add(lump(0.062, 0.045, 0.062, int(x * 55)).at(s=s).at(x, y + 0.135 * s, z), dark)
    elif kind == 'tin':
        def f(v):
            t = np.clip((v[:, 1] - 0.09) / 0.05, 0, 1)
            v[:, 0] *= 1 + 0.12 * t * (1 - 0.4 * t)
            v[:, 2] *= 1 + 0.1 * t
            v[:, 1] += 0.02 * t * np.cos(v[:, 0] * 14)
            return v
        w.add(rbox(0.2, 0.135, 0.11, 0.036, 6).bend(f).at(s=s, ry=ry).at(x, y, z), crust)
    elif kind == 'bloomer':
        m = ell(0.16, 0.055, 0.068, 26)
        a = np.clip(np.cos(m.v[:, 0] * 95) - 0.62, 0, 1) * (m.v[:, 1] > 0)
        m.v[:, 1] -= a * 0.02
        w.add(m.at(s=s, ry=ry).at(x, y + 0.048 * s, z), crust)
        for i in range(-2, 3):
            w.add(ell(0.007, 0.005, 0.04, 8).at(i * 0.066 * 0.98, 0.048 * math.sqrt(1 - (i * 0.066 / 0.17) ** 2), -0.012).at(s=s, ry=ry).at(x, y + 0.048 * s, z), pale)
    elif kind == 'cob':
        w.add(lump(0.095, 0.07, 0.095, int(x * 31) + 3, 0.05).at(s=s).at(x, y + 0.055 * s, z), pale)
        w.add(ell(0.075, 0.012, 0.01).at(s=s, ry=30).at(x, y + 0.122 * s, z), crust)
        w.add(ell(0.01, 0.012, 0.075).at(s=s, ry=30).at(x, y + 0.122 * s, z), crust)
    elif kind == 'plait':
        for i in range(7):
            w.add(ell(0.038, 0.03, 0.045).at(s=s, ry=32 if i % 2 else -32).at(x + (i - 3) * 0.04 * s, y + (0.034 + 0.012 * math.cos((i - 3) * 0.45)) * s, z), crust if i % 2 else dark)


def cake_stand(w, x, y, z, r=0.14, h=0.12):
    m = w.mat('#f2efe6', 1, 0.12)
    w.add(lathe([(0.07, 0), (0.07, 0.006), (0.02, 0.03), (0.014, h * 0.5), (0.03, h - 0.012), (r, h - 0.006), (r + 0.004, h), (r, h + 0.004), (r, h + 0.004), (0, h + 0.003)], 36).at(x, y, z), m)
    w.add(cyl(r * 0.93, 0.0015, 40).at(x, y + h + 0.004, z), w.mat('#ffffff', 0.05))


def cake(w, x, y, z, kind, r=0.1):
    if kind == 'sponge':
        g = w.mat('#d89a48', 0.05, 0.8, 0.5, 120, 0.3, 60)
        w.add(cyl(r, 0.035, 36).at(x, y, z), g)
        w.add(cyl(r * 1.01, 0.012, 36).at(x, y + 0.035, z), w.mat('#a8242a', 0.8, 0.15))
        w.add(cyl(r, 0.035, 36).at(x, y + 0.047, z), g)
        w.add(cyl(r * 0.97, 0.002, 36).at(x, y + 0.082, z), w.mat('#f6f2ea', 0, 1, 0.3, 200))
    elif kind == 'iced':
        i = w.mat('#f7f3ea', 0.7, 0.2)
        w.add(cyl(r, 0.08, 40).at(x, y, z), i)
        for k in range(16):
            a = k * math.pi / 8
            w.add(ell(0.013, 0.016, 0.013, 8).at(x + math.cos(a) * r * 0.92, y + 0.085, z + math.sin(a) * r * 0.92), i)
            w.add(ell(0.014, 0.012, 0.014, 8).at(x + math.cos(a) * r, y + 0.008, z + math.sin(a) * r), i)
        for k in range(6):
            a = k * math.pi / 3
            w.add(ell(0.011, 0.01, 0.011, 8).at(x + math.cos(a) * r * 0.5, y + 0.09, z + math.sin(a) * r * 0.5), w.mat('#c02a2a', 1, 0.1))
    elif kind == 'choc':
        w.add(cyl(r, 0.075, 40).at(x, y, z), w.mat('#3a1c10', 0.8, 0.22, 0.2, 60))
        for k in range(10):
            a = k * math.pi / 5
            w.add(ell(0.014, 0.012, 0.014, 8).at(x + math.cos(a) * r * 0.8, y + 0.08, z + math.sin(a) * r * 0.8), w.mat('#e8d8b8', 0.4, 0.3))


def buns(w, x, y, z, nx, nz, kind='bun', dx=0.085):
    """A tray of small things in rows."""
    w.add(rbox(nx * dx + 0.03, 0.012, nz * dx + 0.03, 0.005).at(x, y, z), w.metal('#b8b6ae', 0.35))
    r = w.r
    for i in range(nx):
        for j in range(nz):
            px, pz = x + (i - (nx - 1) / 2) * dx, z + (j - (nz - 1) / 2) * dx
            q = y + 0.012
            if kind == 'bun':
                w.add(lump(0.038, 0.026, 0.038, int(r.integers(999)), 0.05, 12).at(px, q + 0.02, pz), w.mat('#b06a28', 0.7, 0.25, 0.2, 60, 0.4, 25))
            elif kind == 'cross':
                w.add(lump(0.038, 0.027, 0.038, int(r.integers(999)), 0.04, 12).at(px, q + 0.02, pz), w.mat('#8a4a1c', 0.8, 0.2, mottle=0.4, ms=30))
            elif kind == 'tart':
                w.add(lathe([(0.024, 0), (0.036, 0.018), (0.039, 0.019), (0.034, 0.016), (0.034, 0.016), (0, 0.017)], 18).at(px, q, pz), w.mat('#d9a860', 0.1, 0.6, mottle=0.3))
                w.add(ell(0.031, 0.007, 0.031, 10).at(px, q + 0.016, pz), w.mat(['#a81820', '#e0a828', '#6a1838'][i % 3], 1, 0.08))
            elif kind == 'eclair':
                w.add(ell(0.02, 0.017, 0.04, 12).at(px, q + 0.016, pz), w.mat('#d8a050', 0.2, 0.5, 0.3, 80))
                w.add(ell(0.017, 0.008, 0.036, 12).at(px, q + 0.029, pz), w.mat('#2f160c', 1, 0.12))
            elif kind == 'fancy':
                c = ['#e8a0a8', '#f0dc88', '#b8d0a0', '#efe8da'][(i + j) % 4]
                w.add(rbox(0.05, 0.036, 0.05, 0.008).at(px, q, pz), w.mat(c, 0.6, 0.25))
                w.add(ell(0.009, n=8).at(px, q + 0.04, pz), w.mat('#b01c24', 1, 0.1))


def bakery(w, alt):
    room(w, back='white', high=0.5, bed='#ffffff', tile=check('#e8e4d8', '#c9d2cc', 4, mid=1), dark='#33261a')
    wd = wood(w, 'pine', 0.3)
    shelf(w, 0.4, 0.6, 0.3, glass=False, mat=wd)
    shelf(w, 0.8, 0.66, 0.26, glass=False, mat=wd)
    kinds = ['tin', 'cottage', 'bloomer', 'cob', 'plait'] if not alt else ['cottage', 'plait', 'tin', 'bloomer', 'cob']
    for k, (y, n) in enumerate(((0.4, 9), (0.8, 9))):
        for i in range(n):
            loaf(w, (i + 0.5) * WIDE / n, y, 0.62 + 0.02 * (i % 2), kinds[(i // 2 + k * 2) % 5], ry=w.r.uniform(-14, 14), s=1.32)
    for i, kd in enumerate((['bun', 'tart', 'eclair'], ['fancy', 'cross', 'tart'])[alt]):
        buns(w, 0.5 + i * 1.0, 0.03, 0.18, 8, 3, kd, 0.105)
    if not alt:
        for x, k in ((0.35, 'sponge'), (1.05, 'iced'), (1.75, 'choc'), (2.5, 'sponge')):
            cake_stand(w, x, 0, 0.43, 0.17, 0.12)
            cake(w, x, 0.127, 0.43, k, 0.14)
        card(w, [('TINNED LOAF', 2), ('1/2½', 3, 'show', RED)], 1.42, 0.02, 0.4, 0.24)
        card(w, [('YESTERDAY’S', 2), ('ALSO AVAILABLE', 1.4)], 2.78, 0.03, 0.36, 0.27)
    else:
        for i in range(6):
            loaf(w, 0.25 + i * 0.5, 0.0, 0.42, ['bloomer', 'cob', 'cottage'][i % 3], ry=w.r.uniform(-20, 20), s=1.35)
        card(w, [('BREAD', 2), ('WHITE, OR THE OTHER SORT', 1)], 1.5, 0.62, 0.42, 0.5, hang=1)
    for i, t in enumerate(['4d', '6d', '5½d'] if not alt else ['8d', '3d', '6d']):
        tk(w, t, 0.16 + i * 1.0, 0.05, 0.03, 0.13)
    for x, t in ((0.62, '1/2½'), (1.62, '1/4'), (2.6, '11d')):
        tk(w, t, x, 0.4, 0.44, 0.13)


@scene('BAKER')
def baker(w):
    bakery(w, 0)


@scene('bakerAlt')
def baker2(w):
    bakery(w, 1)


def ham(w, x, y, z, s=0.4, ry=0):
    o = [(0.42, 0.98, 1), (0.58, 0.98, 1), (0.6, 0.78), (0.82, 0.5), (0.86, 0.22), (0.66, 0.03), (0.34, 0.03), (0.14, 0.24), (0.2, 0.52), (0.4, 0.78)]
    im, d = paper(256, 256, '#c98a5a')
    d.ellipse([26, 120, 230, 262], fill='#e8cfa8')
    w.add(puff(o, s, s * 0.2).at(ry=ry).at(x, y, z), w.mat('#ffffff', 0.5, 0.35, 0.25, 40, 0.35, 20, tex=im))


def joint(w, x, y, z, s=1.0, seed=1):
    """A rolled joint, tied."""
    m = ell(0.12, 0.07, 0.07, 24)
    m.v[:, 1:] *= 1 + 0.05 * np.cos(m.v[:, :1] * 150)
    w.add(m.at(s=s, ry=w.r.uniform(-15, 15)).at(x, y + 0.062 * s, z), w.mat('#9a2a24', 0.6, 0.3, 0.3, 35, 0.9, 26))
    w.add(ell(0.1, 0.03, 0.066, 18).at(s=s).at(x, y + 0.104 * s, z), w.mat('#ead9bd', 0.5, 0.35, 0.3, 40, 0.3, 30))
    for i in range(-2, 3):
        w.add(ring(0.071 * math.sqrt(1 - (i * 0.04 / 0.135) ** 2) * s, 0.002 * s, 28, 5).at(ry=90).at(x + i * 0.04 * s, y + 0.062 * s, z), w.mat('#efe6d0'))


CHOP = [(0.05, 0.3), (0.2, 0.62), (0.45, 0.66), (0.62, 0.5), (0.95, 0.62), (0.98, 0.5), (0.6, 0.3), (0.45, 0.12), (0.18, 0.1)]


def chops(w, x, y, z, n, s=0.16, dx=0.09):
    im, d = paper(200, 200, '#eadcc2')
    d.polygon([(int(px * 200), int(200 - py * 200)) for px, py in ((0.12, 0.3), (0.24, 0.55), (0.44, 0.58), (0.56, 0.42), (0.42, 0.2), (0.2, 0.17))], fill='#a83028')
    w.add(rbox(n * dx + 0.14, 0.012, 0.2, 0.006).at(x, y, z), w.mat('#eef0ee', 1, 0.12))
    m = puff(CHOP, s, 0.02).at(rx=62)
    for i in range(n):
        w.add(m.at(x + (i - (n - 1) / 2) * dx, y + 0.02 + 0.004 * (i % 3), z - 0.04), w.mat('#ffffff', 0.7, 0.25, 0.1, 60, 0.25, 40, tex=im))


def sausages(w, x, y, z, n=10, r=0.017, hang=False, col='#b8604a'):
    m = w.mat(col, 0.7, 0.25, mottle=0.5, ms=60)
    if hang:
        for i in range(n):
            a = i * 0.9
            w.add(ell(r, 0.05, r, 14).at(rz=9 * math.sin(a * 1.7)).at(x + 0.018 * math.sin(a * 2.1), y - i * 0.09, z + 0.01 * math.cos(a)), m)
    else:
        w.add(rbox(0.34, 0.012, 0.2, 0.006).at(x, y, z), w.mat('#eef0ee', 1, 0.12))
        for j in range(2 + n // 8):
            for i in range(n):
                w.add(ell(r, r, 0.052, 12).at(ry=w.r.uniform(-8, 8)).at(x + (i - (n - 1) / 2) * r * 1.85 + 0.006 * (j % 2), y + 0.028 + j * r * 1.6, z + w.r.uniform(-0.01, 0.01)), m)


def butchery(w, alt):
    room(w, back='white', high=1.31, ceil='#e6e4dc', tile=None, bed='#e4e2dc', panel=False)
    tiles = grid(1, 1, lambda u, v: (u * WIDE, v * HIGH, 0 * u + w.deep - 0.012))
    im, d = paper(320, 160, '#eceae0')
    for i in range(9):
        d.line([(i * 40, 0), (i * 40, 160)], fill='#a8aaa4', width=3)
    for j in range(5):
        d.line([(0, j * 40), (320, j * 40)], fill='#a8aaa4', width=3)
    d.rectangle([0, 82, 320, 118], fill='#2c5a48')
    tiles.uv = tiles.uv * [WIDE / 1.2, HIGH / 0.6]
    w.add(tiles, w.mat('#ffffff', 1, 0.1, tex=im))
    rail(w, 1.2, 0.5, '#d8d6d0', 0.012)
    hooks = w.metal('#d0d0cc', 0.2)
    if not alt:
        for x, k in ((0.3, 'ham'), (0.75, 'saus'), (1.1, 'ham'), (1.5, 'bird'), (1.85, 'bird'), (2.3, 'ham'), (2.7, 'saus')):
            w.add(tube([(x, 1.21, 0.5), (x + 0.012, 1.17, 0.5), (x, 1.12, 0.5)], 0.004, 6), hooks)
            if k == 'ham':
                ham(w, x, 0.6, 0.5, 0.54)
            elif k == 'saus':
                sausages(w, x - 0.05, 1.08, 0.48, 6, hang=True), sausages(w, x + 0.05, 1.08, 0.5, 5, hang=True)
            else:
                skin = w.mat('#dcb890', 0.4, 0.4, 0.4, 90, 0.3, 40)
                w.add(ell(0.1, 0.16, 0.1, 18).at(x, 0.82, 0.5), skin)
                for q in (-1, 1):
                    w.add(ell(0.035, 0.075, 0.04, 12).at(rz=q * 14).at(x + q * 0.05, 1.0, 0.49), skin)
                    w.add(tube([(x + q * 0.045, 1.05, 0.5), (x + q * 0.02, 1.13, 0.5)], 0.008, 8), w.mat('#d0a040', 0.4))
                    w.add(ell(0.025, 0.07, 0.04, 12).at(rz=q * -12).at(x + q * 0.08, 0.87, 0.48), skin)
        for i in range(6):
            joint(w, 0.27 + i * 0.5, 0.012, 0.47, 1.75, i)
    else:
        for i in range(5):
            x = 0.3 + i * 0.6
            im2, d2 = paper(200, 300, '#e2cda8')
            d2.ellipse([40, 200, 170, 330], fill='#b04a3c')
            for k in range(9):
                d2.arc([-60, 30 + k * 15, 190, 90 + k * 15], 300, 60, fill='#b8584a', width=5)
            im2 = im2.filter(ImageFilter.GaussianBlur(3))
            o = [(0.3, 0.98), (0.6, 0.97), (0.72, 0.6), (0.7, 0.1), (0.5, 0.02), (0.3, 0.1), (0.26, 0.6)]
            w.add(tube([(x, 1.21, 0.5), (x + 0.012, 1.17, 0.5), (x, 1.12, 0.5)], 0.004, 6), hooks)
            w.add(puff(o, 0.8, 0.06, seed=i).at(ry=w.r.uniform(-14, 14)).at(x, 0.36, 0.52), w.mat('#ffffff', 0.5, 0.35, 0.2, 30, 0.3, 30, tex=im2))
        for i in range(4):
            sausages(w, 0.38 + i * 0.75, 0.0, 0.42, 14)
        card(w, [('MEAT', 3, 'serif', RED), ('TUESDAY', 2, 'serif')], 1.5, 0.12, 0.6, 0.42, ground='#f4f0e4')
    for i in range(4):
        if i % 2 == alt:
            chops(w, 0.38 + i * 0.75, 0, 0.2, 6, 0.2, 0.1)
        else:
            sausages(w, 0.3 + i * 0.75, 0, 0.16, 13)
            joint(w, 0.62 + i * 0.75, 0, 0.17, 1.15, i)
    par = w.mat('#2f6a28', 0.2, 0.6, 0.6, 90, 0.5, 60)
    for i in range(46):
        w.add(lump(0.026, 0.022, 0.02, i, 0.5, 8).at(i * WIDE / 46, 0.012, 0.045), par)
    for x, t in ((0.4, '5/6 lb'), (1.12, '3/4 lb'), (1.88, '6/2 lb'), (2.62, '2/9 lb')):
        tk(w, t, x, 0.03, 0.3, 0.13, ground='#ffffff', ink='#101010', face='sans', edge='#b02018')


@scene('BUTCHER')
def butcher(w):
    butchery(w, 0)


@scene('butcherAlt')
def butcher2(w):
    butchery(w, 1)


@scene('GROCER')
def grocer(w):
    room(w, back='green', high=0.4, bed='#e9dfc4', dark='#2c2318')
    sh = wood(w, 'cream', 0.4)
    shelf(w, 0.4, 0.6, 0.24, glass=False, mat=sh), shelf(w, 0.82, 0.64, 0.2, glass=False, mat=sh)
    kinds = [('#a8231c', 'PLUMS', '#7a2850'), ('#2a5a38', 'PEAS', '#5a9a3a'), ('#d09028', 'PEACHES', '#e0803a'), ('#223a6a', 'SOUP', None)]
    for i in range(4):
        x = 0.4 + i * 0.74
        c, t, p = kinds[i]
        pyramid(w, x, 0, 0.36, 5, lambda a, b, q, c=c, t=t, p=p: tin(w, a, b, q, 0.05, 0.12, c, t, pic=p, ry=w.r.uniform(-7, 7)), 0.05, 0.12)
        tk(w, ['1/9', '10d', '2/3', '1/1'][i], x, 0.0, 0.2, 0.12)
    packs = [('#24508a', 'SOAP', 1), ('#b8281e', 'TEA', 0), ('#d8a828', 'OATS', 1), ('#2f6a48', 'RICE', 0), ('#7a3a6a', 'STARCH', 2), ('#e8dcc0', 'FLOUR', 0)]
    x = 0.06
    i = 0
    while x < WIDE - 0.04:
        c, t, st = packs[(i // 4) % 6]
        packet(w, x + 0.05, 0.4, 0.58 + 0.01 * (i % 2), 0.095, 0.17, 0.05, c, t, style=st, ry=w.r.uniform(-5, 5), ink='#6a1a1a' if c == '#e8dcc0' else '#1d2a48', band='#f0e6c8' if c != '#e8dcc0' else '#c8a868')
        if i % 4 in (1, 2):
            packet(w, x + 0.05, 0.572, 0.6, 0.095, 0.17, 0.05, c, t, style=st, band='#f0e6c8' if c != '#e8dcc0' else '#c8a868')
        x += 0.102
        i += 1
    for i in range(19):
        x = 0.08 + i * WIDE / 19
        if i % 5 < 3:
            jar(w, x, 0.82, 0.62, [['#7a1c24', '#8a2430'], ['#d88a20', '#e09a30'], ['#5a6a24', '#7a8a34']][i // 5 % 3], 0.75, word='JAM' if i % 2 else None, n=60, big=0.014)
        else:
            bottle(w, x, 0.82, 0.62, ['#3a1c0c', '#6a3a10'][i % 2], 1.1, 1, 'SAUCE', cap='#8a1c18')
    card(w, [('TEA', 2.4, 'serif', RED), ('ONE PACKET', 1.1), ('PER PATRIOT', 1.1)], 0.78, 0.02, 0.13, 0.34)
    card(w, [('BISCUITS', 2), ('BROKEN 1/- lb', 1.5), ('UNBROKEN: ASK', 1.1)], 2.28, 0.02, 0.13, 0.36)


@scene('grocerThin')
def grocer2(w):
    """A shop on short supplies that has made the best of it: one tin, well lit."""
    room(w, back='green', high=0.4, bed='#e9dfc4', dark='#241d15')
    sh = wood(w, 'cream', 0.4)
    shelf(w, 0.4, 0.6, 0.24, glass=False, mat=sh), shelf(w, 0.82, 0.64, 0.2, glass=False, mat=sh)
    for i in range(5):
        x = 0.3 + i * 0.6
        pyramid(w, x, 0, 0.4, 3 if i != 2 else 1, lambda a, b, q: tin(w, a, b, q, 0.05, 0.12, '#5a6a48', 'BEETROOT', band='#e9dfc4', ry=w.r.uniform(-6, 6)), 0.05, 0.12)
    for i in range(24):
        if i % 6 < 3:
            packet(w, 0.08 + i * WIDE / 24, 0.4, 0.58, 0.1, 0.16, 0.06, '#8a8a80', 'SALT', style=1, ry=w.r.uniform(-10, 10))
        elif i % 6 == 4:
            tin(w, 0.08 + i * WIDE / 24, 0.4, 0.58, 0.05, 0.12, '#223a6a', 'SPRATS')
    for i in range(9):
        jar(w, 0.2 + i * 0.32, 0.82, 0.62, ['#7a2038', '#8a2c44'], 0.8, word='BEET', n=60, big=0.014)
    card(w, [('NO SUGAR', 3, 'serif', RED), ('NO POINT ASKING', 1.4)], 1.5, 0.05, 0.16, 0.52)
    card(w, [('ПЕРЕРЫВ', 2, 'sans', RED), ('BACK DIRECTLY', 1.4, 'sans')], 2.5, 0.52, 0.3, 0.34, hang=1, ground='#f4f0e4')
    for x, t in ((0.3, '1/4'), (2.7, '1/4')):
        tk(w, t, x, 0, 0.24, 0.12)


def greens(w, x, y, z, k, s=1.0, seed=0):
    r = w.r
    if k == 'cabbage':
        c = w.mat('#5f8a3a', 0.35, 0.45, 0.4, 30, 0.5, 18)
        o = w.mat('#8ab05a', 0.35, 0.45, 0.5, 30, 0.4, 25)
        w.add(lump(0.075 * s, 0.07 * s, 0.075 * s, seed, 0.06).at(x, y + 0.065 * s, z), o)
        for i in range(7):
            a = i * 0.9 + seed

            def fn(u, v, a=a):
                t, q = (u - 0.5) * 1.5, v
                R = (0.075 + 0.03 * q ** 3 + 0.004 * np.sin(u * 30) * q) * s
                p = -0.7 + q * 1.5
                return np.cos(a + t) * R * np.cos(p), y + 0.068 * s + R * np.sin(p), np.sin(a + t) * R * np.cos(p)
            w.add(grid(12, 8, fn).at(x, 0, z), c)
    elif k == 'cauli':
        w.add(lump(0.07 * s, 0.05 * s, 0.07 * s, seed, 0.1).at(x, y + 0.08 * s, z), w.mat('#efe6cc', 0.05, 0.8, 1.0, 130, 0.3, 80))
        g = w.mat('#5a8a3c', 0.3, 0.5, 0.3, 30, 0.4, 22)
        for i in range(8):
            a = i * 0.785
            w.add(grid(6, 6, lambda u, v: (np.cos(a + (u - 0.5) * 0.9) * (0.05 + 0.04 * v) * s, v * 0.115 * s, np.sin(a + (u - 0.5) * 0.9) * (0.05 + 0.04 * v) * s)).at(x, y, z), g)
    elif k == 'carrots':
        for i in range(8):
            q = (i - 3.5) * 0.02 * s
            w.add(lathe([(0.001, 0), (0.009, 0.05), (0.016, 0.14), (0.01, 0.15), (0, 0.15)], 12).at(s=s, rx=-78 - r.uniform(0, 8), ry=r.uniform(-14, 14) + 180).at(x + q, y + 0.015 + 0.018 * (i % 2), z - 0.03), w.mat('#d8641c', 0.4, 0.4, 0.3, 90, 0.2, 60))
        w.add(lump(0.07 * s, 0.03 * s, 0.05 * s, seed, 0.6).at(x, y + 0.035, z + 0.1), w.mat('#3f7a2c', 0.2, 0.6, 1, 60, 0.6, 50))
    elif k == 'leeks':
        for i in range(5):
            q = (i - 2) * 0.034 * s
            w.add(tube([(x + q, y + 0.02, z - 0.16), (x + q, y + 0.025, z), (x + q * 1.5, y + 0.045, z + 0.18)], [0.017, 0.016, 0.026], 10), w.mat('#dfe6c0', 0.5, 0.35))
            w.add(tube([(x + q, y + 0.025, z + 0.02), (x + q * 1.4, y + 0.045, z + 0.1), (x + q * 2, y + 0.05, z + 0.24)], [0.0175, 0.024, 0.03], 10), w.mat('#4a7a38', 0.4, 0.4))


def fruit(w, x, y, z, nx, nz, col, r=0.036, box_col='pine', kind='round', rows=2, lean=16):
    """A box of fruit tipped to the glass, each in its place."""
    W, D = nx * r * 2.02 + 0.03, nz * r * 1.9 + 0.03
    b = wood(w, box_col, 0.1)
    H = 0.09

    def put(m, mat, px, py, pz):
        c, s = math.cos(math.radians(lean)), math.sin(math.radians(lean))
        w.add(m.at(rx=-lean).at(x + px, y + py * c + pz * s + D / 2 * s, z - py * s + pz * c), mat)
    for q in (-1, 1):
        put(box(0.008, H, D).at(q * W / 2, 0, 0), b, 0, 0, 0)
        put(box(W, H * 0.8, 0.008).at(0, 0, q * D / 2), b, 0, 0, 0)
    put(box(W, 0.006, D), b, 0, 0, 0)
    rr = w.r
    ms = [w.mat(c, 0.8 if kind != 'spud' else 0.05, 0.25 if kind != 'spud' else 0.8, 0.15 if kind != 'round' else 0.04, 90, 0.35, 28) for c in col]
    for k in range(rows):
        for i in range(nx - k):
            for j in range(nz - k):
                px, pz = (i - (nx - k - 1) / 2) * r * 2.02, (j - (nz - k - 1) / 2) * r * 1.9
                m = lump(r, r * 0.92, r, int(rr.integers(999)), 0.05 if kind != 'spud' else 0.2, 12) if kind != 'lemon' else ell(r * 1.2, r * 0.85, r * 0.85, 12)
                put(m.at(ry=rr.uniform(0, 360), rx=rr.uniform(-20, 20)), ms[int(rr.integers(len(ms)))], px, 0.035 + r * 0.6 + k * r * 1.5, pz)


def bananas(w, x, y, z, n=9, hang=True):
    m = w.mat('#e0b428', 0.5, 0.35, mottle=0.35, ms=40)
    for t in range(2):
        for i in range(n):
            a = (i - (n - 1) / 2) * 0.26
            p = [(x + math.sin(a) * 0.05, y - t * 0.1, z - 0.02), (x + math.sin(a) * 0.1, y - 0.07 - t * 0.1, z - 0.06 * math.cos(a)), (x + math.sin(a) * 0.115, y - 0.15 - t * 0.1, z - 0.06 * math.cos(a)), (x + math.sin(a) * 0.1, y - 0.2 - t * 0.1, z - 0.035 * math.cos(a))]
            w.add(tube(p, [0.008, 0.017, 0.017, 0.006], 8), m)
    w.add(tube([(x, y - 0.14, z), (x, y + 0.03, z), (x, HIGH, z)], [0.016, 0.012, 0.004], 8), w.mat('#7a7a38', 0.2))


def fruiterer(w, alt):
    room(w, back='green', high=0.55, bed='#3f7a44', ceil='#cfcab8', dark='#26301e', panel=False)
    grass = w.mat('#4a8a3e', 0.05, 0.8, 0.5, 260, 0.5, 90)
    for k, (y, z) in enumerate(((0.0, 0.15), (0.16, 0.36), (0.36, 0.58))):
        step(w, WIDE / 2, -0.02, z + 0.06, WIDE + 0.1, y + 0.02, 0.24, grass)
    rowsf = [[('#c02a1c', '#d8a030'), ('#e8821c', '#e07a18'), ('#7aa02c', '#8ab03a'), ('#e8cc30', '#e0c030'), ('#6a1c34', '#7a2440')],
             [('#8a6a44', '#9a7a50'), ('#c8301c', '#b82418'), ('#e8821c', '#e07a18'), ('#b8501c', '#c86a2a'), ('#7aa02c', '#a0b848')]][alt]
    kinds = [['round', 'round', 'round', 'lemon', 'round'], ['spud', 'round', 'round', 'round', 'round']][alt]
    for i in range(5):
        fruit(w, 0.3 + i * 0.6, 0.0, 0.15, 7, 3, rowsf[i], 0.034 if kinds[i] != 'spud' else 0.04, kind=kinds[i], rows=2)
    veg = ['cabbage', 'cauli', 'carrots', 'cabbage', 'leeks', 'cauli'] if not alt else ['leeks', 'cabbage', 'cabbage', 'carrots', 'cauli', 'carrots']
    for i in range(12):
        greens(w, 0.14 + i * 0.25, 0.16, 0.34, veg[i // 2], 1.05, i)
    for i in range(5):
        fruit(w, 0.3 + i * 0.6, 0.36, 0.56, 6, 2, rowsf[(i + 2) % 5], 0.038, kind=kinds[(i + 2) % 5], rows=2, lean=22)
    rail(w, 1.24, 0.42, '#7a7a74', 0.01)
    for i in range(5):
        if (i + alt) % 2 == 0:
            bananas(w, 0.35 + i * 0.58, 1.12, 0.4)
        else:
            for k in range(9):
                a = k * 2.4
                w.add(lump(0.03, 0.028, 0.03, k, 0.05, 10).at(0.35 + i * 0.58 + 0.03 * math.cos(a), 1.14 - k * 0.036, 0.4 + 0.03 * math.sin(a)), w.mat('#b87a34', 0.7, 0.3, mottle=0.5, ms=30))
    for i, t in enumerate(['1/3 lb', '4 for 1/-', '10d lb', '3d each', '1/9 lb'] if not alt else ['4d lb', '1/6 lb', '5d each', '1/- lb', '8d lb']):
        tk(w, t, 0.3 + i * 0.6, 0.06, 0.04, 0.12, ground='#fdf8e6', ink='#14401c', face='show')
    for i, t in enumerate(['1/-', '1/4', '7d']):
        tk(w, t, 0.5 + i * 1.0, 0.18, 0.24, 0.11, ground='#fdf8e6', ink='#14401c')
    if alt:
        card(w, [('ORANGES', 2), ('WHEN THERE ARE ANY', 1)], 0.93, 0.62, 0.45, 0.36, hang=1, ink='#14401c', edge='#d8781c')
    else:
        card(w, [('DO NOT SQUEEZE', 1.4), ('THIS MEANS GULLS', 1)], 1.8, 0.6, 0.47, 0.42, hang=1, ink='#14401c', edge='#2f6a38')


@scene('GREENGROCER')
def greengrocer(w):
    fruiterer(w, 0)


@scene('greengrocerAlt')
def greengrocer2(w):
    fruiterer(w, 1)


FISH = [(0.02, 0.5), (0.1, 0.6), (0.34, 0.68), (0.66, 0.6), (0.83, 0.53), (0.98, 0.68, 1), (0.94, 0.5), (0.98, 0.32, 1), (0.83, 0.47), (0.62, 0.38), (0.34, 0.32), (0.1, 0.4)]


def fishes(w, x, y, z, s, n, back, belly, dx=0.07, ry=62, lean=74, spots=None):
    im, d = paper(256, 256, belly)
    d.rectangle([0, 0, 256, 118], fill=back)
    r = w.r
    if spots == 'mackerel':
        for i in range(26):
            d.line([(20 + i * 9, 80), (26 + i * 9 + (i % 3) * 3, 116)], fill='#16242c', width=4)
    elif spots:
        for i in range(14):
            q, e = r.uniform(50, 210), r.uniform(95, 150)
            d.ellipse([q - 6, e - 5, q + 6, e + 5], fill=spots)
    d.ellipse([18, 112, 32, 126], fill='#e8e0c0')
    d.ellipse([21, 115, 29, 123], fill='#101010')
    d.arc([30, 92, 66, 160], 280, 80, fill='#5a5a58', width=3)
    m = puff(FISH, s, s * 0.09).at(-0 , -s / 2, 0).at(rx=lean)
    mt = w.mat('#ffffff', 1.0, 0.22, 0.05, 160, 0.25, 40, tex=im)
    for i in range(n):
        w.add(m.at(ry=ry + r.uniform(-5, 5)).at(x + (i - (n - 1) / 2) * dx, y + 0.02 + 0.006 * (i % 2), z), mt)


@scene('FISHMONGER')
def fishmonger(w):
    room(w, back='white', high=1.31, bed='#dfe6e6', ceil='#e6e4dc', panel=False)
    im, d = paper(320, 160, '#dfe8e6')
    for i in range(9):
        d.line([(i * 40, 0), (i * 40, 160)], fill='#8fa6a4', width=3)
    for j in range(5):
        d.line([(0, j * 40), (320, j * 40)], fill='#8fa6a4', width=3)
    d.rectangle([0, 42, 320, 78], fill='#2a5a7a')
    g = grid(1, 1, lambda u, v: (u * WIDE, v * HIGH, 0 * u + w.deep - 0.012))
    g.uv = g.uv * [WIDE / 1.2, HIGH / 0.6]
    w.add(g, w.mat('#ffffff', 1, 0.1, tex=im))
    # A sloping slab of marble, crushed ice on it.
    slab = grid(200, 60, lambda u, v: (u * WIDE, 0.02 + v * 0.34 + 0.006 * np.sin(u * 310 + 9 * np.sin(v * 40)) * np.sin(v * 130 + 5 * np.sin(u * 90)), 0.04 + v * 0.62))
    w.add(slab, w.mat('#e9f1f4', 0.9, 0.15, 0.9, 110, 0.12, 60))
    sl = 0.55

    def on(z):
        return 0.03 + (z - 0.04) * sl
    fishes(w, 0.42, on(0.2), 0.16, 0.42, 7, '#2c5a5a', '#d8dcd6', 0.12, 38, 58, 'mackerel')
    fishes(w, 1.3, on(0.2), 0.16, 0.5, 5, '#8a7a5a', '#e0d8c4', 0.15, 36, 58, '#6a5a3a')
    fishes(w, 2.2, on(0.2), 0.16, 0.36, 8, '#4a5a66', '#dfe4e4', 0.1, 38, 58)
    o = [(0.5, 0.02), (0.8, 0.25), (0.86, 0.55), (0.62, 0.85), (0.66, 0.98, 1), (0.34, 0.98, 1), (0.38, 0.85), (0.14, 0.55), (0.2, 0.25)]
    im, d = paper(200, 200, '#7a5c3a')
    for i in range(14):
        a, b = w.r.uniform(40, 160), w.r.uniform(30, 170)
        d.ellipse([a - 7, b - 7, a + 7, b + 7], fill='#c8602a')
    for i in range(7):
        w.add(puff(o, 0.36, 0.028).at(rx=52, ry=w.r.uniform(-18, 18)).at(0.3 + i * 0.2, on(0.42), 0.4), w.mat('#ffffff', 0.9, 0.2, tex=im))
    lob = w.mat('#24324a', 0.9, 0.2, 0.3, 60, 0.5, 60)
    for x in (1.95, 2.55):
        y = on(0.46) + 0.03
        for k in range(7):
            w.add(ell(0.034 - k * 0.002, 0.026, 0.02, 12).at(x, y + 0.012 * k, 0.4 + k * 0.026), lob)
        w.add(ell(0.035, 0.028, 0.06, 12).at(x, y, 0.35), lob)
        for q in (-1, 1):
            w.add(ell(0.026, 0.02, 0.06, 12).at(ry=-q * 24).at(x + q * 0.09, y - 0.01, 0.24), lob)
            w.add(tube([(x + q * 0.03, y, 0.33), (x + q * 0.07, y, 0.3)], 0.01, 8), lob)
            w.add(tube([(x + q * 0.012, y + 0.02, 0.3), (x + q * 0.09, y + 0.07, 0.2), (x + q * 0.2, y + 0.05, 0.14)], 0.0025, 5), w.mat('#8a2a1c', 0.5))
    for i in range(18):
        w.add(ell(0.034, 0.012, 0.04, 10).at(ry=w.r.uniform(0, 360)).at(2.0 + (i % 6) * 0.075, on(0.6) + 0.015 + 0.01 * (i // 6), 0.58 - 0.05 * (i // 6)), w.mat('#1c2432', 0.9, 0.15, 0.3, 80))
    par = w.mat('#2f6a28', 0.2, 0.6, 0.6, 90, 0.5, 60)
    for i in range(40):
        w.add(lump(0.028, 0.022, 0.02, i, 0.5, 8).at(i * WIDE / 40, 0.02, 0.035), par)
    for i in range(6):
        w.add(ell(0.032, 0.022, 0.022, 12).at(0.95 + (i % 3) * 0.07, on(0.3) + 0.03, 0.12 + 0.03 * (i // 3)), w.mat('#e6c828', 0.6, 0.3, 0.1, 120))
    for x, t in ((0.42, '1/2 lb'), (1.3, '3/6 lb'), (2.2, '2/- lb')):
        tk(w, t, x, on(0.32) + 0.02, 0.32, 0.14, ground='#ffffff', ink='#12304a', face='sans', edge='#2a5a7a')
    rail(w, 1.24, 0.5, '#d8d6d0', 0.01)
    card(w, [('FRESH TODAY', 2), ('DATE ON REQUEST', 1.2)], 0.75, 0.72, 0.5, 0.5, hang=1, ink='#12304a', edge='#2a5a7a', ground='#f2f4f0')
    card(w, [('NOT FOR GULLS', 2)], 2.25, 0.78, 0.5, 0.5, hang=1, aspect=0.4, ink='#8d1812', edge='#8d1812', ground='#f2f4f0')


# ------------------------------------------------------------------------------------------------------ sweets, smoke, papers
SWEETS = [['#c02028', '#d84a50'], ['#e0a020', '#f0c848'], ['#f0e6d8', '#e8b8b8'], ['#3a1a10', '#5a2a18'], ['#4a8a3a', '#d8d040', '#c83020'], ['#e88a9a', '#f4dcd8'], ['#d86a18', '#e8902a'], ['#6a2a5a', '#8a4a7a'], ['#e8d8a0', '#c89a50']]


@scene('CONFECTIONER')
def confectioner(w):
    room(w, back='cream', high=0.36, bed='#d8a8a0', cloth=check('#f2dcd6', '#d88a8a', 8), dark='#3a2a22')
    sh = wood(w, 'white', 0.5)
    shelf(w, 0.38, 0.6, 0.22, glass=False, mat=sh), shelf(w, 0.79, 0.62, 0.2, glass=False, mat=sh)
    names = ['HUMBUGS', 'PEAR DROPS', 'MINTS', 'TOFFEE', 'MIXED', 'ROSE', 'BARLEY', 'VIOLETS', 'FUDGE']
    for k, y in enumerate((0.38, 0.79)):
        for i in range(17):
            q = (i + k * 4) % 9
            jar(w, (i + 0.5) * WIDE / 17, y, 0.6, SWEETS[q], 1.28, names[q], n=100, big=0.0125)
    for i in range(7):
        x = 0.22 + i * 0.43
        bowl_of(w, x, 0, 0.36, 0.15, 0, '#f2efe6')
        ms = [w.mat(c, 0.9, 0.12) for c in SWEETS[(i * 4 + 2) % 9]]
        for j in range(70):
            a, q = w.r.uniform(0, 6.28), math.sqrt(w.r.uniform(0, 1)) * 0.125
            w.add(rbox(0.024, 0.02, 0.024, 0.006, 2).at(ry=w.r.uniform(0, 90), rx=w.r.uniform(-30, 30)).at(x + q * math.cos(a), 0.07 + 0.045 * (1 - (q / 0.13) ** 2) + 0.01 * w.r.uniform(0, 1), 0.36 + q * math.sin(a)), ms[j % len(ms)])
    # Boxes with a ribbon, bars like bricks and a line of lollipops at the glass.
    for i in range(5):
        x = 0.32 + i * 0.6
        c = ['#7a1c30', '#24407a', '#c89a40', '#2f5a3a', '#7a1c30'][i]
        w.add(rbox(0.26, 0.19, 0.04, 0.006).at(rx=16).at(x, 0, 0.17), w.mat(c, 0.8, 0.2))
        rb = w.mat('#f0d890', 0.9, 0.2)
        w.add(box(0.03, 0.191, 0.042).at(-0.06, 0, 0).at(rx=16).at(x, 0, 0.169), rb), w.add(box(0.261, 0.03, 0.042).at(0, 0.08, 0).at(rx=16).at(x, 0, 0.169), rb)
        for q in (-1, 1):
            w.add(ell(0.035, 0.02, 0.014, 10).at(rz=q * 24).at(x - 0.06 + q * 0.03, 0.105, 0.17), rb)
    for i in range(26):
        if i % 6 < 3:
            x = 0.06 + i * WIDE / 26
            w.add(cyl(0.003, 0.13, 8).at(x, 0, 0.06), w.mat('#efe6d0'))
            w.add(ell(0.034, 0.034, 0.01, 14).at(x, 0.15, 0.06), w.mat(['#c82028', '#e8b020', '#3a8a40'][i % 3], 1, 0.08))
        else:
            packet(w, 0.06 + i * WIDE / 26, 0, 0.07, 0.085, 0.05, 0.03, ['#3a1c4a', '#a8231c', '#24508a'][i % 3], 'NUT' if i % 2 else 'MILK', style=1)
    card(w, [('SWEETS', 2.2, 'show', '#a8231c'), ('6d A QUARTER', 1.4), ('COMRADES FORM A LINE', 1)], 1.5, 0.56, 0.3, 0.46, hang=1)


@scene('TOBACCONIST')
def tobacconist(w):
    room(w, back='mahogany', high=0.72, bed='#4a2a1c', cloth=weave('#4e2c1e', '#5a3426', 32), dark='#24180f')
    m = wood(w, 'mahogany')
    shelf(w, 0.42, 0.62, 0.2, glass=False, mat=m), shelf(w, 0.8, 0.64, 0.2, glass=False, mat=m)
    # Jars of loose leaf over; packets like a wall under them.
    for i in range(14):
        x = 0.11 + i * WIDE / 14
        if i % 3:
            jar(w, x, 0.8, 0.62, [['#3a2010', '#5a3418'], ['#6a4420', '#4a2a12']][i % 2], 1.35, 'TWIST' if i % 2 else 'FLAKE', n=90, big=0.012, lid='#c79a4a')
        else:
            tin(w, x, 0.8, 0.62, 0.075, 0.19, ['#2f5a3a', '#7a1c1c', '#223a6a'][i // 3 % 3], 'SNUFF', band='#d8b860')
    cols = [('#f0e8d4', '#a8231c'), ('#223a6a', '#f0e6c8'), ('#a8231c', '#f0e6c8'), ('#2f5a3a', '#d8b860'), ('#d8b040', '#5a1c14')]
    for i in range(36):
        c, b = cols[(i // 4) % 5]
        for k in range(3):
            if (i * 7 + k * 5) % 11 != 0:
                packet(w, 0.045 + i * WIDE / 36, 0.42 + k * 0.088, 0.6, 0.066, 0.086, 0.03, c, None, band=b, style=(i // 4) % 3)
    # Pipes on a stand, a rank of them.
    def pipe(x, y, z, ry, col):
        b = w.mat(col, 0.9, 0.18, mottle=0.5, ms=60)
        s, c = math.sin(math.radians(ry)), math.cos(math.radians(ry))
        w.add(lathe([(0.012, 0), (0.024, 0.012), (0.026, 0.035), (0.022, 0.055), (0.022, 0.055), (0.015, 0.055), (0.014, 0.02), (0, 0.02)], 20).at(x, y, z), b)
        w.add(tube([(x, y + 0.012, z), (x + 0.05 * c, y + 0.026, z + 0.05 * s), (x + 0.09 * c, y + 0.05, z + 0.09 * s)], [0.012, 0.008, 0.007], 10), b)
        w.add(tube([(x + 0.088 * c, y + 0.049, z + 0.088 * s), (x + 0.13 * c, y + 0.068, z + 0.13 * s), (x + 0.165 * c, y + 0.072, z + 0.165 * s)], [0.0075, 0.006, 0.008], 10), w.mat('#101010', 1, 0.1))
    for k, (y, z) in enumerate(((0.0, 0.2), (0.12, 0.32), (0.24, 0.44))):
        step(w, WIDE / 2, y - 0.02 if k else -0.03, z, WIDE + 0.1, 0.03, 0.14, w.mat('#6a1c24', 0.05, 0.8))
        if k:
            w.add(box(WIDE, 0.12, 0.01).at(WIDE / 2, y - 0.12, z - 0.065), w.mat('#6a1c24', 0.05, 0.8))
        for i in range(12):
            if k < 2 or i % 3:
                pipe(0.1 + i * 0.25 + 0.06 * k, y + 0.012, z - 0.01, -14 + 8 * (i % 3), ['#6a3416', '#3a1a0c', '#8a4a1e'][(i + k) % 3])
    for i in range(3):
        x = 0.5 + i * 1.0
        w.add(box(0.3, 0.03, 0.2).at(rx=-20).at(x, 0.0, 0.09), wood(w, 'oak'))
        w.add(box(0.28, 0.2, 0.01).at(rx=16).at(x, 0.04, 0.2), wood(w, 'oak'))
        for j in range(9):
            w.add(cyl(0.0095, 0.15, 12).at(rx=-80).at(x - 0.11 + j * 0.0275, 0.052, 0.145), w.mat('#5a3418', 0.2, 0.5, 0.2, 120, 0.4, 90))
            w.add(cyl(0.0098, 0.018, 12, False).at(rx=-80).at(x - 0.11 + j * 0.0275, 0.057, 0.115), w.mat(['#c8a040', '#a8231c'][i % 2], 0.8, 0.2))
    card(w, [('PIPES', 2.4, 'serif', RED), ('SMOKED ON APPROVAL', 1)], 1.02, 0.4, 0.36, 0.36)
    card(w, [('MATCHES', 2, 'serif'), ('ONE PER CUSTOMER', 1.1)], 2.2, 0.4, 0.36, 0.34, aspect=0.55)


COVERS = ['ANGLING', 'KNITTING', 'GARDENS', 'BOATS', 'WIRELESS', 'HENS', 'THE HOME', 'STAMPS']


def cover(w, name, i):
    im, d = paper(150, 200, ['#c8302a', '#f0c83a', '#2a6a9a', '#3a8a4a', '#e8e0cc', '#7a2a5a', '#e88a3a', '#223a5a'][i % 8])
    r = w.r
    ink = '#f8f2e0' if i % 8 not in (1, 4) else '#7a1a14'
    k = i % 4
    if k == 0:  # a face
        d.ellipse([42, 70, 108, 160], fill='#e0b490'), d.pieslice([34, 54, 116, 140], 180, 360, fill='#4a2a18'), d.rectangle([20, 160, 130, 200], fill='#e8e0d0')
        d.ellipse([58, 108, 66, 114], fill='#201410'), d.ellipse([84, 108, 92, 114], fill='#201410'), d.arc([60, 118, 90, 142], 20, 160, fill='#a02a24', width=4)
    elif k == 1:  # flowers
        for _ in range(16):
            x, y, s = r.uniform(15, 135), r.uniform(70, 185), r.uniform(9, 18)
            d.ellipse([x - s, y - s, x + s, y + s], fill=['#c8302a', '#f0e6d0', '#d86a9a', '#3a7a3a'][int(r.integers(4))])
    elif k == 2:  # a boat on the water
        d.rectangle([8, 130, 142, 192], fill='#1c4a6a'), d.polygon([(75, 62), (75, 138), (118, 138)], fill='#f4efe0'), d.polygon([(70, 74), (70, 138), (36, 138)], fill='#e0d8c0'), d.polygon([(30, 142), (124, 142), (108, 160), (44, 160)], fill='#8a3a1c')
    else:  # a set, a cup, a thing in the middle
        d.rectangle([28, 78, 122, 172], fill='#efe6d0'), d.ellipse([46, 92, 104, 150], fill='#8a5a30'), d.rectangle([60, 150, 90, 166], fill='#3a2a1c')
    letters(d, name, 75, 32, 34, 'sans', ink, 138)
    # Printed in 1967: a dull ink on a cream paper.
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(0.8)), float)
    a = a * 0.62 + a.mean(-1, keepdims=True) * 0.3 + np.array([26, 20, 8])
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


HEADLINES = ['TEA: LATEST', 'QUEUE FORMS', 'FERRY LATE', 'GULL SOUGHT', 'WEATHER HELD', 'NOTHING HAS HAPPENED']


def newspaper(w, text, i):
    im, d = paper(220, 300, '#ebe6d6')
    letters(d, ['THE MORNING PAPER', 'THE EVENING PAPER'][i % 2], 110, 24, 26, 'serif', '#141414', 200)
    d.line([(10, 42), (210, 42)], fill='#141414', width=2)
    letters(d, text, 110, 66, 38, 'sans', '#141414', 200)
    for c in range(3):
        for y in range(92, 290, 7):
            if not (c == 1 and y < 190):
                d.line([(10 + c * 70, y), (68 + c * 70, y)], fill='#8a8678', width=2)
    d.rectangle([80, 94, 138, 184], fill='#6a665c'), d.ellipse([96, 106, 122, 140], fill='#b8b2a2'), d.rectangle([88, 146, 130, 184], fill='#3a3832')
    return im


def news(w, alt):
    room(w, back='pine', high=0.3, bed='#c8b088', dark='#2e2820')
    wd = wood(w, 'pine', 0.4)
    # Magazines overlapped on three raked racks up to eye level.
    for k in range(3):
        y, z = 0.32 + k * 0.29, 0.42 + k * 0.1
        w.add(box(WIDE, 0.03, 0.03).at(WIDE / 2, y - 0.03, z - 0.02), wd)
        n = 17
        for i in range(n):
            q = (i * 3 + k * 5 + alt * 2) % 8
            im = cover(w, COVERS[q], q + (i // 8))
            w.add(box(0.2, 0.27, 0.003).at(rx=12).at((i + 0.5 * (k % 2)) * WIDE / n + 0.09, y, z + 0.004 * (i % 2)), w.mat('#ffffff', 0.6, 0.25, tex=im))
    for i in range(10):
        im = newspaper(w, HEADLINES[(i // 2 + alt * 3) % 6], i // 2)
        w.add(box(0.27, 0.36, 0.012).at(rx=48).at(0.15 + i * 0.3, 0.02, 0.1 + 0.004 * (i % 2)), w.mat('#ffffff', 0.05, tex=im))
    if alt:
        card(w, [('ОЧЕРЕДЬ', 2, 'sans', RED), ('QUEUE HERE', 1.6, 'sans'), ('TO BE TOLD THERE IS NONE', 1, 'sans')], 1.5, 0.62, 0.2, 0.5, hang=1, ground='#f4f0e4')
        for i in range(9):
            packet(w, 0.2 + i * 0.32, 0, 0.44, 0.2, 0.26, 0.05, ['#c83a2a', '#2a6a9a', '#e0b030'][i % 3], ['JIGSAW', 'LUDO', 'SNAP'][i % 3], style=i % 3)
    else:
        card(w, [('PAPERS READ', 2, 'serif'), ('BY US FIRST', 1.6, 'serif', RED)], 0.8, 0.66, 0.2, 0.44, hang=1)
        card(w, [('WANTED', 2, 'serif', RED), ('BOY WITH BICYCLE', 1.3), ('OR BICYCLE', 1.3)], 2.3, 0.66, 0.2, 0.4, hang=1)
        for i in range(12):
            bottle(w, 0.12 + i * 0.25, 0, 0.42, ['#1c3a6a', '#101010', '#5a1c1c'][i % 3], 0.75, 1.3, 'INK')


@scene('NEWSAGENT')
def newsagent(w):
    news(w, 0)


@scene('newsAlt')
def newsagent2(w):
    news(w, 1)


def books(w, y, z, x0, x1, lo=0.17, hi=0.24, face=0.0, titles=()):
    """Spines along a shelf, some leaning, some face out."""
    r = w.r
    cols = ['#7a2418', '#24405a', '#2f5a3a', '#c8a860', '#4a2a4a', '#8a6a3a', '#d8d0b8', '#3a3a3a', '#a84a28', '#5a7a7a']
    x, k = x0, 0
    while x < x1 - 0.03:
        if r.uniform() < face and titles:
            t = titles[k % len(titles)]
            im, d = paper(150, 210, cols[k % 10])
            ink = '#f0e2b8' if k % 10 not in (3, 6) else '#4a1a14'
            d.rectangle([8, 8, 141, 201], outline=ink, width=3)
            letters(d, t, 75, 62, 44, 'serif', ink, 118)
            d.ellipse([48, 104, 102, 158], outline=ink, width=4), d.line([(48, 176), (102, 176)], fill=ink, width=4)
            w.add(box(0.15, 0.21, 0.025).at(rx=9).at(x + 0.085, y, z - 0.03), w.mat('#ffffff', 0.4, 0.35, tex=im))
            x += 0.18
            k += 1
            continue
        t, h = r.uniform(0.016, 0.042), r.uniform(lo, hi)
        c = cols[int(r.integers(10))]
        im, d = paper(24, 120, c)
        g = '#e0c070' if c not in ('#c8a860', '#d8d0b8') else '#5a2a1a'
        for q in (12, 18, 100, 106):
            d.line([(0, q), (24, q)], fill=g, width=2)
        d.rectangle([5, 34, 18, 72], fill=g)
        w.add(rbox(t, h, 0.15, 0.003, 2).at(x + t / 2, y, z), w.mat('#ffffff', 0.3, 0.4, tex=im))
        x += t + 0.0015


@scene('BOOKSELLER')
def bookseller(w):
    room(w, back='walnut', high=0.36, bed='#6a2a2a', cloth=True, dark='#2a1e14')
    wd = wood(w, 'walnut')
    T = ['TIDES', 'KNOTS', 'MOTHS', 'SOUP', 'HYMNS', 'OWLS', 'RUST', 'DREDGING']
    for k, y in enumerate((0.36, 0.68, 0.99)):
        shelf(w, y, 0.62, 0.22, glass=False, mat=wd, t=0.02, legs=False)
        books(w, y, 0.62, 0.0, WIDE, 0.17, 0.25, 0.09 if k < 2 else 0, T)
    for i in range(5):
        w.add(box(0.025, HIGH, 0.22).at(0.3 + i * 0.6, 0, 0.625), wd)
    # On the bed: open folios on stands, and piles.
    for i in range(6):
        x = 0.26 + i * 0.5
        if i % 2 == 0:
            im, d = paper(300, 200, '#f0e8d2')
            d.line([(150, 0), (150, 200)], fill='#a89878', width=5)
            for y in range(24, 184, 11):
                d.line([(170, y), (280, y)], fill='#7a7466', width=3)
            d.rectangle([20, 24, 130, 150], fill=['#a8b8a0', '#c8a878'][i // 2 % 2]), d.ellipse([40, 44, 108, 128], fill=['#4a6a4a', '#7a3a24'][i // 2 % 2])
            g = grid(24, 2, lambda u, v: ((u - 0.5) * 0.4, v * 0.27, -0.03 * np.abs(np.sin((u - 0.5) * 2 * math.pi)) ** 0.7))
            w.add(g.at(rx=28).at(x, 0.03, 0.2), w.mat('#ffffff', 0.1, tex=im))
            w.add(box(0.42, 0.28, 0.012).at(rx=28).at(x, 0.02, 0.215), wd)
        else:
            y = 0.0
            for j in range(5):
                h = w.r.uniform(0.025, 0.045)
                w.add(rbox(0.21 - j * 0.006, h, 0.16, 0.004, 2).at(ry=w.r.uniform(-16, 16)).at(x, y, 0.22), w.mat(['#7a2418', '#24405a', '#c8a860', '#2f5a3a', '#4a2a4a'][(i + j) % 5], 0.3, 0.4))
                y += h
    card(w, [('BOTH NEW BOOKS', 1.8, 'serif'), ('NOW IN', 1.4, 'show', RED)], 1.02, 0.02, 0.1, 0.34, aspect=0.5)
    card(w, [('BROWSERS WELCOME', 1.4, 'serif'), ('NAMES ARE TAKEN', 1.2, 'show', RED)], 2.5, 0.02, 0.1, 0.38, aspect=0.5)


# --------------------------------------------------------------------------------------------------- the chemist, the wool
CARBOY = [(0.0, 0.0), (0.06, 0.0), (0.09, 0.03), (0.105, 0.1), (0.085, 0.18), (0.035, 0.24), (0.028, 0.3), (0.036, 0.305), (0.036, 0.315)]
SQUARE = [(0.0, 0.0), (0.03, 0.002), (0.034, 0.01), (0.034, 0.1), (0.026, 0.115), (0.013, 0.12), (0.013, 0.14), (0.017, 0.142), (0.017, 0.15)]


def carboy(w, x, y, z, col, s=1.0):
    w.add(lathe([(r * 0.93, h) for r, h in CARBOY[:6]], 30).at(s=s).at(x, y + 0.004, z), w.mat(col, 0.2, 0.2, times=1.3))
    w.add(lathe(CARBOY, 32).at(s=s).at(x, y, z), w.glass('#f4faf6'))
    w.add(lathe([(0.02, 0.3), (0.03, 0.325), (0.034, 0.35), (0.02, 0.38), (0.008, 0.41), (0, 0.415)], 20).at(s=s).at(x, y, z), w.mat('#d8e8e4', 1, 0.05))


def chemistry(w, alt):
    room(w, back='mahogany', high=0.5, bed='#d8dcd0', cloth=True, dark='#241a12')
    m = wood(w, 'mahogany')
    shelf(w, 0.4, 0.58, 0.24), shelf(w, 0.76, 0.6, 0.2, legs=False)
    # The carboys, red, green and blue, are what a chemist is.
    for i, c in enumerate(('#c01420', '#127a3a', '#1c4ab0')):
        x = 0.5 + i * 1.0
        step(w, x, 0.4, 0.4, 0.26, 0.05, 0.26, m)
        carboy(w, x, 0.45, 0.4, c, 1.55)
    for i in range(30):
        x = 0.05 + i * WIDE / 30
        if abs((x - 0.5) % 1.0) < 0.13 or abs((x - 0.5) % 1.0) > 0.87:
            continue
        c, wd = [('#1c4a3a', 'TONIC'), ('#5a2a10', 'LINCTUS'), ('#1c3a7a', 'POISON'), ('#5a2a10', 'SENNA')][(i // 4 + alt) % 4]
        bottle(w, x, 0.4, 0.58, c, 1.45, 1, wd, prof=SQUARE)
        if i % 5 < 3:
            w.add(lathe([(0.036, 0), (0.038, 0.004), (0.038, 0.1), (0.03, 0.11), (0.03, 0.11), (0.036, 0.112), (0.036, 0.126), (0.01, 0.135), (0.012, 0.15), (0, 0.155)], 22).at(s=1.25).at(x, 0.76, 0.6), w.mat('#f0ece0', 1, 0.12))
            w.add(box(0.07, 0.03, 0.002).at(x, 0.83, 0.548), w.mat('#c8a040', 0.6, 0.3))
        else:
            bottle(w, x, 0.76, 0.6, ['#5a2a10', '#1c4a3a'][i % 2], 1.2, 1, None, prof=SQUARE)
    if not alt:
        for i in range(5):
            x = 0.3 + i * 0.6
            c, t = [('#e8c8c4', 'SOAP'), ('#c8d8e0', 'TALC'), ('#e6dcb4', 'BATH CUBES'), ('#c8d8e0', 'TALC'), ('#e8c8c4', 'SOAP')][i]
            pyramid(w, x, 0, 0.28, 4, lambda a, b, q: packet(w, a, b, q, 0.1, 0.075, 0.08, c, t, style=1, band='#f8f4e8', ink='#7a2a3a'), 0.052, 0.076)
        for i in range(7):
            x = 0.12 + i * 0.44
            w.add(tube([(x, 0.01, 0.1), (x + 0.1, 0.016, 0.1), (x + 0.2, 0.01, 0.1)], 0.007, 8), w.mat(['#c82a3a', '#2a6ab0', '#e0b030'][i % 3], 1, 0.1))
            w.add(box(0.04, 0.02, 0.014).at(x + 0.19, 0.016, 0.1), w.mat('#f8f6ee', 0.2))
        card(w, [('HOLIDAY SNAPS', 1.6, 'serif'), ('DEVELOPED AND', 1.1), ('INSPECTED', 1.3, 'show', RED)], 1.5, 0.0, 0.14, 0.36)
    else:
        for i in range(8):
            x = 0.2 + i * 0.375
            w.add(lathe([(0.0, 0.0), (0.045, 0.0), (0.05, 0.01), (0.05, 0.07), (0.05, 0.07), (0.053, 0.07), (0.053, 0.1), (0, 0.102)], 24).at(x, 0, 0.12), w.mat(['#f0dcd8', '#dce8ec'][i % 2], 1, 0.12))
            w.add(lathe([(0.0, 0.0), (0.028, 0.0), (0.03, 0.12), (0.012, 0.13), (0.012, 0.15), (0.02, 0.17), (0, 0.185)], 20).at(x + 0.16, 0, 0.2), w.glass('#f0dca8'))
            w.add(cyl(0.024, 0.09, 16).at(x + 0.16, 0.004, 0.2), w.mat('#d8a850', 0.5, 0.2))
        for i in range(3):
            x = 0.6 + i * 0.9
            w.add(rbox(0.3, 0.2, 0.16, 0.02).at(x, 0, 0.36), w.mat('#1c1c20', 0.7, 0.3, 0.3, 200))
            w.add(cyl(0.05, 0.07, 24).at(rx=-90).at(x, 0.1, 0.28), w.metal('#d8d8d4', 0.15))
            w.add(cyl(0.036, 0.004, 24).at(rx=-90).at(x, 0.1, 0.209), w.mat('#101830', 1, 0.03))
            w.add(box(0.07, 0.035, 0.01).at(x + 0.07, 0.15, 0.278), w.mat('#304050', 1, 0.05))
        card(w, [('SUN CREAM', 2, 'serif'), ('HALF PRICE. AGAIN', 1.2, 'show', RED)], 1.05, 0.0, 0.06, 0.34, aspect=0.5)
        card(w, [('COUGHS', 2, 'serif'), ('MUST BE DECLARED', 1.1, 'show', RED)], 2.0, 0.0, 0.06, 0.34, aspect=0.5)


@scene('CHEMIST')
def chemist(w):
    chemistry(w, 0)


@scene('chemistAlt')
def chemist2(w):
    chemistry(w, 1)


def ball(w, x, y, z, col, r=0.055, seed=0):
    """A ball of wool: strands wound three ways, a paper band."""
    m = ell(1, 1, 1, 26)
    p = m.v
    k = np.zeros(len(p))
    q = np.random.default_rng(seed)
    for _ in range(3):
        n = q.normal(size=3)
        n /= np.linalg.norm(n)
        d = p @ n
        k = np.maximum(k, (0.5 + 0.5 * np.cos(d * 34)) * np.exp(-(d * 1.5) ** 2))
    m.v = p * (0.93 + 0.08 * k[:, None]) * [r * 1.12, r * 0.92, r * 0.92]
    w.add(m.at(ry=q.uniform(-25, 25), rz=q.uniform(-12, 12)).at(x, y + r * 0.92, z), w.mat(col, 0, 0.9, 0.35, 420, 0.25, 90))
    if seed % 2 == 0:
        w.add(cyl(r * 0.99, r * 0.55, 24, False).at(rz=90).at(x + r * 0.27, y + r * 0.92, z), w.mat('#efe6cc', 0.2))


WOOLS = ['#a8242c', '#d8c49a', '#2a4a7a', '#7a9a6a', '#d88a9a', '#e0b040', '#5a3a5a', '#e6e0d0', '#3a6a5a', '#c86a3a']


@scene('WOOL SHOP')
def woolshop(w):
    room(w, back='cream', high=0.3, bed='#e2d6bc', cloth=True, dark='#33291e')
    # Pigeon-holes full of wool, colour by colour.
    wd = wood(w, 'white', 0.4)
    for k in range(5):
        y = 0.26 + k * 0.2
        w.add(box(WIDE, 0.012, 0.2).at(WIDE / 2, y, 0.68), wd)
        for i in range(10):
            if k == 0:
                w.add(box(0.012, 1.05, 0.2).at(i * 0.3, 0.26, 0.68), wd)
            c = WOOLS[(i * 3 + k * 7) % 10]
            for j in range(5):
                row = j // 3
                ball(w, i * 0.3 + 0.055 + (j % 3) * 0.095 + row * 0.047, y + 0.012 + row * 0.083, 0.65, c, 0.05, i * 31 + k * 7 + j)
    fair = knit('#d8c49a', [(0.1, 0.13, '#7a2418'), (0.15, 0.2, '#2a4a6a'), (0.22, 0.25, '#7a2418'), (0.5, 0.53, '#7a2418'), (0.55, 0.6, '#3a5a3a'), (0.62, 0.65, '#7a2418'), (0.8, 0.85, '#2a4a6a')], 256, 26)
    for i, (im, s) in enumerate(((fair, 0.66), (cloth_on(knit('#a8242c', rows=24), 3), 0.62), (cloth_on(knit('#e6e0d0', rows=16, dark=0.6), 2), 0.66))):
        garment(w, JUMPER, 0.5 + i * 1.0, 0.3, 0.34, s, im, 0.05, 0.004, i, lean=4)
    for i in range(11):
        x = 0.14 + i * WIDE / 11
        for j in range(3 if i % 2 else 1):
            ball(w, x + (j - 1) * 0.1 * (j < 2) if i % 2 else x, 0.1 if j == 2 else 0, 0.16, WOOLS[(i * 3 + 1) % 10], 0.06, i * 13 + j)
    for i in range(3):
        x = 0.98 + i * 1.0
        ball(w, x, 0.0, 0.3, WOOLS[(i * 4) % 10], 0.09, 90 + i)
        for q in (-1, 1):
            w.add(tube([(x - q * 0.06, 0.06, 0.28), (x + q * 0.14, 0.32, 0.2)], 0.004, 8), w.metal('#c8ccd0', 0.2))
            w.add(ell(0.009, n=8).at(x + q * 0.14, 0.32, 0.2), w.mat('#2a2a2a', 0.6))
    tk(w, '1/11 oz', 0.22, 0, 0.07, 0.16), tk(w, '2/3 oz', 2.72, 0, 0.07, 0.16)
    card(w, [('PATRIOTIC RED', 1.6, 'show', RED), ('ALL OTHER COLOURS', 1), ('WHILE THEY LAST', 1)], 1.5, 0.0, 0.08, 0.36)


# --------------------------------------------------------------------------------------------------------- cloth and clothes
PRINTS = [print_cloth('#e8dcc4', ['#c8483a', '#d88a5a', '#6a8a4a'], 1), print_cloth('#2a4468', ['#e8dcc4', '#c8a84a', '#8aa8c0'], 2), check('#e8e0d0', '#a83a34', 16), weave('#d8c8a0', '#6a7a4a', 20), print_cloth('#c88a94', ['#f0e4d8', '#8a3a4a', '#6a7a4a'], 3), check('#e8e0d0', '#3a5a8a', 16), print_cloth('#e0b84a', ['#f4ecd4', '#a85a24', '#5a6a34'], 4), weave('#5a3a4a', '#a88a8a', 24)]


def bolt(w, x, y, z, im, ww=0.14, h=0.62, lean=9, ry=0):
    """A bolt of cloth stood on end."""
    m = rbox(ww, h, 0.055, 0.024, 5)
    m.uv = m.v[:, :2] / 0.24
    w.add(m.at(rx=lean, ry=ry).at(x, y, z), w.mat('#ffffff', 0.05, 0.7, 0.04, 300, tex=im))


def swag(w, x, y, z, im, ww, drop, seed=0):
    """Cloth thrown over a stand: it falls in folds and lies out on the bed."""
    q = np.random.default_rng(seed).uniform(0, 6, 4)

    def fn(u, v):
        sp = 0.22 + 0.78 * v ** 0.7
        a = (u - 0.5) * ww * sp
        f = 0.026 * (0.3 + v) * np.sin(u * 2 * math.pi * 6 + q[0] + 0.6 * np.sin(v * 3)) + 0.01 * np.sin(u * 2 * math.pi * 13 + q[1])
        fall = np.clip(v / 0.74, 0, 1)
        out = np.clip((v - 0.7) / 0.3, 0, 1)
        return x + a, y + (1 - fall ** 1.15) * drop + 0.012 + np.maximum(0, f * 0.4) * out, z - 0.05 * fall - 0.27 * out + f * (1 - out * 0.6)
    g = grid(120, 60, fn)
    g.uv = g.uv * [ww / 0.24, 1.35 * drop / 0.24]
    w.add(g, w.mat('#ffffff', 0.12, 0.5, 0.03, 300, tex=im))


def drapery(w, alt):
    room(w, back='cream', high=0.5, bed='#cdbf9e', dark='#2e261c', panel=True)
    n = 17
    for i in range(n):
        bolt(w, (i + 0.5) * WIDE / n, 0.0, 0.62 + 0.02 * (i % 2), PRINTS[(i * 3 + alt) % 8], 0.15, 0.78 + 0.08 * math.sin(i * 1.7), 6)
    rail(w, 1.22, 0.5)
    for i in range(3):
        x = 0.5 + i * 1.0
        im = PRINTS[(i * 2 + 1 + alt * 3) % 8]
        w.add(cyl(0.015, 0.9, 12).at(x, 0, 0.42), wood(w, 'mahogany'))
        swag(w, x, 0, 0.42, im, 0.85, 0.92 - 0.16 * (i % 2), i + alt * 7)
        tk(w, ['4/11 yd', '6/6 yd', '3/9 yd'][i], x + 0.02, 0.05, 0.08, 0.17)
    if alt:
        for i in range(3):
            x = 1.0 + i
            torso(w, x, 0.4, 0.3, w.mat('#ffffff', 0.05, 0.8, 0.05, 300, tex=cloth_on(PRINTS[(i * 3) % 8], 3)), 1.05)
        card(w, [('CURTAINS', 2, 'serif'), ('TWO LEFT. NOT A PAIR', 1.1)], 0.5, 0.62, 0.16, 0.42, hang=1, aspect=0.5)
    else:
        for i in range(3):
            x = 1.0 + i
            for j in range(4):
                im = PRINTS[(i + j * 3) % 8]
                m = rbox(0.3, 0.05, 0.22, 0.02, 5)
                m.uv = m.v[:, [0, 2]] / 0.24
                w.add(m.at(ry=w.r.uniform(-7, 7)).at(x, j * 0.05, 0.3), w.mat('#ffffff', 0.05, 0.8, tex=im))
            for j in range(5):
                w.add(cyl(0.016, 0.035, 14).at(x - 0.14 + j * 0.07, 0.2, 0.26), w.mat(WOOLS[(i * 5 + j) % 10], 0.5, 0.3, 0.1, 400))
        card(w, [('REMNANTS', 2, 'serif', RED), ('MEASURED TWICE', 1.1)], 1.5, 0.74, 0.2, 0.4, hang=1, aspect=0.5)


@scene('DRAPER')
def draper(w):
    drapery(w, 0)


@scene('draperAlt')
def draper2(w):
    drapery(w, 1)


TWEED = check('#6a5a40', '#4a4234', 32)
SUITS = [cloth_on(q, 4) for q in (TWEED, weave('#2a3044', '#343c54', 40), check('#8a8474', '#6e6a5e', 24), weave('#4a4a48', '#3e3e3e', 40))]


def suited(w, x, y, z, k, s=0.9):
    """A jacket on a man's shoulders, with his shirt and tie."""
    garment(w, JACKET, x, y, z, s, SUITS[k % 4], 0.09, 0.005, k, lean=2, hanger=False)
    w.add(grid(8, 8, lambda u, v: ((u - 0.5) * 0.17 * s * v, (0.45 + 0.47 * v) * s, -0.092 - 0.012 * np.cos((u - 0.5) * 3))).at(x, y, z), w.mat('#eeeae0', 0.05))
    w.add(grid(4, 12, lambda u, v: ((u - 0.5) * (0.055 - 0.028 * v) * s, (0.44 + 0.43 * v) * s, -0.108 - 0.01 * np.cos((u - 0.5) * 3))).at(x, y, z), w.mat('#ffffff', 0.3, 0.4, tex=weave(['#7a1c24', '#24508a', '#3a5a3a'][k % 3], '#d8c890', 10)))
    w.add(ell(0.02 * s, 0.018 * s, 0.014).at(x, y + 0.885 * s, z - 0.112), w.mat(['#7a1c24', '#24508a', '#3a5a3a'][k % 3], 0.3))
    # Lapels, their edges catching the light, and the buttons.
    for q in (-1, 1):
        g = grid(4, 10, lambda u, v, q=q: (q * (0.012 + 0.095 * v - 0.055 * u * np.sin(np.clip(v * 1.15, 0, 1) * math.pi) ** 0.6 + 0.05 * u) * s, (0.44 + 0.47 * v) * s, -0.112 - 0.006 * u))
        w.add(g.at(x, y, z), w.mat('#ffffff', 0.05, 0.7, tex=SUITS[k % 4]))
    for j in range(2):
        w.add(ell(0.009, 0.009, 0.004, 8).at(x + 0.02, y + (0.41 - 0.11 * j) * s, z - 0.105), w.mat('#2a1c14', 0.8))
    w.add(cyl(0.05, 0.05, 20).at(x, y + 0.9 * s, z), w.mat('#eeeae0', 0.05))


def hat(w, x, y, z, k, s=1.0, kind='trilby'):
    c = ['#6a5038', '#3a3a3a', '#5a6048', '#2a3044'][k % 4]
    m = w.mat(c, 0.05, 0.8, 0.12, 300)
    if kind == 'trilby':
        def f(v):
            v[:, 1] += np.where(np.hypot(v[:, 0], v[:, 2]) > 0.09, 0.9 * (np.abs(v[:, 0]) - 0.08).clip(0) - 0.1 * (-v[:, 2]).clip(0), 0)
            v[:, 1] -= np.where(v[:, 1] > 0.08, 0.03 * np.exp(-(v[:, 0] / 0.025) ** 2), 0)
            v[:, 2] *= 1.18
            return v
        w.add(lathe([(0.15, 0.0), (0.09, 0.0), (0.088, 0.02), (0.08, 0.09), (0.066, 0.115), (0, 0.12)], 40).bend(f).at(s=s).at(x, y, z), m)
        w.add(lathe([(0.091, 0.004), (0.0895, 0.034)], 40).at(s=(s, s, s * 1.18)).at(x, y, z), w.mat('#1c1814', 0.4, 0.3))
    elif kind == 'cap':
        w.add(ell(0.125, 0.045, 0.14, 20).at(s=s, rx=-8).at(x, y + 0.045 * s, z), w.mat('#ffffff', 0.02, 0.9, 0.05, 300, tex=cloth_on(TWEED, 3)))
        w.add(ell(0.08, 0.01, 0.05, 14).at(s=s, rx=10).at(x, y + 0.022 * s, z - 0.13 * s), w.mat('#ffffff', 0.02, 0.9, tex=cloth_on(TWEED, 3)))


@scene('OUTFITTER')
def outfitter(w):
    room(w, back='oak', high=0.95, bed='#8a7a5c', cloth=True, dark='#261d14')
    for i in range(3):
        suited(w, 0.5 + i, 0.24, 0.5, i, 0.98)
        step(w, 0.5 + i, 0, 0.5, 0.34, 0.24, 0.26, wood(w, 'oak'))
    for i in range(6):
        x = 0.0 + i * 0.5
        if i % 2 == 0:
            w.add(cyl(0.012, 0.62 + 0.1 * (i % 4), 12).at(x, 0, 0.42), wood(w, 'mahogany'))
            hat(w, x, 0.62 + 0.1 * (i % 4), 0.42, i // 2, 1.05)
            w.add(cyl(0.012, 0.3, 12).at(x, 0, 0.24), wood(w, 'mahogany'))
            hat(w, x, 0.3, 0.24, i, 1.0, 'cap')
        else:
            # Folded shirts with a tie on each.
            for j in range(2):
                q = x + (j - 0.5) * 0.27
                w.add(rbox(0.23, 0.3, 0.03, 0.01).at(rx=50).at(q, 0.01, 0.1), w.mat('#ffffff', 0.05, tex=[weave('#eeeae0', '#a8b8cc', 40), check('#eeeae0', '#b89a8a', 30), weave('#eeeae0', '#eeeae0', 2)][(i + j) % 3]))
                for t in (-1, 1):
                    w.add(ell(0.032, 0.014, 0.012, 8).at(rx=50, rz=0).at(q + t * 0.03, 0.2, 0.245), w.mat('#f4f0e6', 0.05))
                w.add(grid(3, 8, lambda u, v: ((u - 0.5) * (0.05 - 0.02 * v), v * 0.27, 0 * u - 0.02)).at(rx=50).at(q, 0.02, 0.09), w.mat('#ffffff', 0.3, 0.4, tex=weave(['#7a1c24', '#24508a', '#3a5a3a', '#c8a040'][(i + j) % 4], '#d8c890', 8)))
    tk(w, '14 gns', 0.78, 0.0, 0.06, 0.15), tk(w, '11½ gns', 1.78, 0, 0.06, 0.16), tk(w, '27/6', 2.76, 0, 0.06, 0.13)
    card(w, [('SUITS', 2.2, 'serif'), ('FOR ANY OCCASION', 1.1), ('OR REGIME', 1.1, 'show', RED)], 1.0, 0.86, 0.3, 0.34, hang=1)


COATS = [cloth_on(PRINTS[4], 3), cloth_on(PRINTS[1], 3), cloth_on(check('#e8d8a8', '#c87a3a', 12), 3), cloth_on(PRINTS[6], 3)]


@scene("LADIES' WEAR")
def ladies(w):
    room(w, back='#c8b8b0', high=1.31, bed='#d8ccc0', cloth=True, panel=True)
    for i in range(3):
        x = 0.5 + i
        garment(w, DRESS, x, 0.1, 0.42, 0.95, COATS[(i * 1) % 4], 0.12, 0.014, i + 3, lean=0, hanger=False)
        head(w, x, 0.89, 0.4, s=0.9, hair=['#4a2a1a', '#c8a058', '#1c1614'][i], ry=[-14, 10, -6][i])
        for q in (-1, 1):
            m = w.mat('#d9b494', 0.4, 0.4)
            w.add(tube([(x + q * 0.23, 0.79, 0.4), (x + q * 0.29, 0.62, 0.38), (x + q * 0.21, 0.48, 0.27)], [0.032, 0.027, 0.02], 12), m)
        w.add(tube([(x - 0.12, 0.645, 0.33), (x, 0.635, 0.285), (x + 0.12, 0.645, 0.33)], 0.014, 8), w.mat('#2a2020', 0.7, 0.2))
        w.add(cyl(0.014, 0.2, 12).at(x, 0, 0.42), w.metal('#d8d6d0', 0.15))
    for i in range(3):
        x = 1.0 + i
        # A handbag, a pair of gloves, a scarf over a low stand.
        step(w, x, 0, 0.36, 0.3, 0.2, 0.22, w.mat('#efe8dc', 0.5, 0.3))
        c = ['#7a1c24', '#1c1c1c', '#c8a878'][i]
        w.add(puff([(0.06, 0.05), (0.02, 0.4), (0.12, 0.62), (0.88, 0.62), (0.98, 0.4), (0.94, 0.05)], 0.28, 0.05).at(rx=4).at(x, 0.2, 0.36), w.mat(c, 0.8, 0.22, 0.1, 90))
        w.add(tube([(x - 0.07 * math.cos(a), 0.36 + 0.1 * math.sin(a), 0.36) for a in np.linspace(0, math.pi, 14)], 0.006, 8), w.mat(c, 0.8, 0.22))
        w.add(box(0.05, 0.02, 0.02).at(x, 0.36, 0.33), w.metal('#d8b860', 0.15))
        for q in (-1, 1):
            w.add(puff([(0.3, 0.02, 1), (0.3, 0.45), (0.1, 0.6), (0.16, 0.7), (0.32, 0.62), (0.3, 0.95), (0.42, 0.98), (0.48, 0.7), (0.52, 1.0), (0.62, 0.98), (0.62, 0.68), (0.74, 0.9), (0.8, 0.84), (0.7, 0.5), (0.68, 0.02, 1)], 0.24, 0.014, 0.003).at(rx=62, ry=q * 14).at(x + q * 0.1, 0.01, 0.08), w.mat('#efe6d6', 0.05))
    tk(w, '69/11', 0.5, 0, 0.12, 0.16), tk(w, '5 gns', 1.5, 0, 0.12, 0.16), tk(w, '79/6', 2.5, 0, 0.12, 0.16)
    card(w, [('AS WORN IN EXETER', 1.4), ('LAST YEAR', 1.2, 'show', RED)], 1.0, 0.62, 0.3, 0.38, hang=1, aspect=0.42, ground='#f4ece4')


SMALL = [cloth_on(check('#f0e8e0', '#d87a8a', 14), 2), cloth_on(weave('#efe8d8', '#4a7ab0', 16), 2), cloth_on(knit('#e8c84a', rows=20), 2), cloth_on(check('#e8efe8', '#5a9a7a', 14), 2)]


@scene("CHILDREN'S WEAR")
def children(w):
    room(w, back='white', high=0.7, bed='#cfe0d8', cloth=True, dark='#3a342c')
    rail(w, 1.2, 0.5, '#e8e4d8')
    for i in range(6):
        x = 0.25 + i * 0.5
        garment(w, [DRESS, JUMPER][i % 2], x, 0.62, 0.5, 0.54, SMALL[(i * 3) % 4], 0.05, 0.007, i, lean=2)
    for i in range(3):
        x = 0.5 + i
        step(w, x, 0, 0.42, 0.36, 0.18, 0.24, w.mat('#efe8dc', 0.5, 0.3))
        garment(w, [JACKET, DRESS, JACKET][i], x, 0.18, 0.42, 0.5, [cloth_on(weave('#2a3a5a', '#2a3a5a', 2), 1), SMALL[0], cloth_on(TWEED, 4)][i], 0.06, 0.005, i + 9, lean=5, hanger=False)
    # A teddy bear, a spinning top, small shoes.
    for x, s, c in ((1.0, 1.15, '#a8742c'), (2.0, 0.95, '#8a5a34')):
        f = w.mat(c, 0, 0.9, 0.9, 260, 0.3, 80)
        w.add(ell(0.085 * s, 0.1 * s, 0.075 * s).at(x, 0.1 * s, 0.28), f)
        w.add(ell(0.07 * s, 0.065 * s, 0.065 * s).at(x, 0.24 * s, 0.27), f)
        w.add(ell(0.03 * s, 0.024 * s, 0.025 * s).at(x, 0.225 * s, 0.205), w.mat('#d8b078', 0, 0.9, 0.5, 260))
        w.add(ell(0.01 * s, 0.007 * s, 0.006).at(x, 0.238 * s, 0.182), w.mat('#1c1410', 0.8))
        for q in (-1, 1):
            w.add(ell(0.026 * s, 0.026 * s, 0.014 * s).at(x + q * 0.055 * s, 0.295 * s, 0.275), f)
            w.add(ell(0.008 * s).at(x + q * 0.026 * s, 0.256 * s, 0.208), w.mat('#1c1410', 1, 0.05))
            w.add(ell(0.032 * s, 0.075 * s, 0.032 * s).at(rz=q * 34).at(x + q * 0.1 * s, 0.13 * s, 0.25), f)
            w.add(ell(0.036 * s, 0.034 * s, 0.08 * s).at(ry=-q * 16).at(x + q * 0.06 * s, 0.035 * s, 0.2), f)
    for i in range(6):
        for q in (-1, 1):
            shoe(w, 0.25 + i * 0.5 + q * 0.045, 0, 0.09, ['#a8242c', '#1c1c1c', '#efe8dc'][i % 3], 0.13, ry=90 + q * 6)
    tk(w, '19/11', 0.72, 0, 0.2, 0.14), tk(w, '12/6', 1.72, 0, 0.2, 0.14)
    card(w, [('ROOM TO GROW', 1.6), ('SLEEVES EXTRA', 1.1, 'show', RED)], 1.5, 0.75, 0.3, 0.36, hang=1, aspect=0.46)


SHOE = [(0.02, 0.05, 1), (0.02, 0.24), (0.06, 0.52), (0.16, 0.6), (0.3, 0.5), (0.42, 0.42), (0.6, 0.32), (0.84, 0.27), (0.97, 0.18), (0.98, 0.07, 1), (0.6, 0.055), (0.4, 0.07)]


def shoe(w, x, y, z, col, s=0.29, ry=0, kind='low', heel=0.0):
    """A shoe or a boot, its toe to the street at ry 90."""
    n = 40
    t = np.linspace(0, 1, n)
    wd = 0.17 * np.interp(t, [0, 0.08, 0.3, 0.55, 0.75, 0.92, 1], [0.5, 0.78, 0.72, 0.92, 1.0, 0.72, 0.1])
    top = np.interp(t, [0, 0.03, 0.12, 0.3, 0.5, 0.7, 0.9, 1], [0.24, 0.3, 0.32, 0.28, 0.235, 0.18, 0.13, 0.05])
    if kind == 'boot':
        top = np.interp(t, [0, 0.03, 0.12, 0.34, 0.5, 0.7, 0.9, 1], [0.5, 0.62, 0.64, 0.6, 0.27, 0.2, 0.14, 0.05])
    lift = heel * np.interp(t, [0, 0.25, 0.65, 1], [1, 0.8, 0.05, 0])

    def body(u, v):
        k = np.rint(v * (n - 1)).astype(int)
        a = u * math.pi
        up = np.sin(a) ** 0.7
        side = np.cos(a)
        sq = np.sign(side) * np.abs(side) ** 0.6
        nar = 1 - 0.35 * up * (top[k] > 0.24)
        return (t[k] - 0.5) * s, (0.035 + lift[k] + up * (top[k])) * s, sq * wd[k] * nar * s
    m = grid(20, n - 1, body)
    w.add(m.at(ry=ry).at(x, y, z), w.mat(col, 1, 0.2, 0.03, 90))
    sole = grid(8, n - 1, lambda u, v: ((t[np.rint(v * (n - 1)).astype(int)] - 0.5) * s, (lift[np.rint(v * (n - 1)).astype(int)] + 0.045 * np.minimum(1, 4 * np.minimum(u, 1 - u) * 2)) * s, (np.clip(u * 1.4 - 0.2, 0, 1) - 0.5) * 2.16 * wd[np.rint(v * (n - 1)).astype(int)] * s))
    w.add(sole.at(ry=ry).at(x, y, z), w.mat('#2a1a10', 0.5, 0.3))
    h = max(0.04, heel)
    w.add(box(0.2 * s if not heel else 0.07 * s, h * s, 0.17 * s if not heel else 0.07 * s).at(-0.4 * s, 0, 0).at(ry=ry).at(x, y, z), w.mat('#1c120c', 0.5, 0.3))
    # The mouth, and the laces.
    if kind != 'boot':
        w.add(ell(0.15 * s, 0.012 * s, 0.085 * s, 12).at(rz=-8).at(-0.28 * s, (0.345 + 0.8 * heel) * s, 0).at(ry=ry).at(x, y, z), w.mat('#1a100a'))
    if not heel:
        for i in range(4):
            a = 0.0 + i * 0.045
            hh = np.interp(0.5 + a, t, top) + 0.045
            w.add(tube([(a * s, hh * s - 0.004, -0.05 * s), (a * s + 0.004, hh * s + 0.002, 0), (a * s, hh * s - 0.004, 0.05 * s)], 0.0028, 5).at(ry=ry).at(x, y, z), w.mat('#0e0a08' if col != '#1c1410' else '#5a4630', 0.2))


@scene('BOOTMAKER')
def bootmaker(w):
    room(w, back='cream', high=1.31, bed='#c8b48c', dark='#2a1e14')
    cols = ['#5a2c14', '#1c1410', '#8a4a20', '#3a1c10']
    for k, (y, z) in enumerate(((0.36, 0.42), (0.66, 0.54), (0.95, 0.64))):
        shelf(w, y, z, 0.24, t=0.01)
        for i in range(9):
            x = (i + 0.5 + 0.25 * (k % 2)) * WIDE / 9
            kd = 'boot' if (i // 3 + k) % 3 == 0 else 'low'
            hl = 0.2 if (i // 3 + k) % 3 == 1 else 0
            c = cols[(i // 3 + k) % 4] if not hl else ['#7a1c24', '#1c1c24', '#e0d4bc'][k]
            for q in (0, 1):
                shoe(w, x + (q - 0.5) * 0.1, y, z + 0.02 * q, c, 0.27, 116 + 8 * q if i % 2 else 64 + 8 * q, kd, hl)
    # The bench: a last, hammers, a strip of hides, boots in for mending.
    for i in range(5):
        x = 0.3 + i * 0.6
        if i % 2 == 0:
            for q in (0, 1):
                shoe(w, x + (q - 0.5) * 0.13, 0.0, 0.18, cols[(i + 1) % 4], 0.31, 80 + 14 * q, 'boot')
        else:
            w.add(cyl(0.05, 0.03, 20).at(x, 0, 0.2), w.metal('#4a4a4a', 0.45))
            w.add(cyl(0.014, 0.16, 12).at(x, 0, 0.2), w.metal('#4a4a4a', 0.45))
            shoe(w, x, 0.15, 0.2, '#8a4a20', 0.29, 50)
            w.add(tube([(x + 0.16, 0.012, 0.06), (x + 0.24, 0.016, 0.22)], 0.011, 10), wood(w, 'pine'))
            w.add(ell(0.045, 0.014, 0.016, 12).at(ry=-30).at(x + 0.16, 0.018, 0.06), w.metal('#8a8a8a', 0.3))
    for i in range(3):
        w.add(cyl(0.06, 0.34, 24).at(rz=90).at(0.8 + i, 0.07, 0.42), w.mat(['#8a5024', '#5a2c14', '#a8743c'][i], 0.4, 0.4, 0.2, 40))
    card(w, [('BOOTS MENDED', 1.6, 'serif'), ('WHILE YOU MARCH', 1.2, 'show', RED)], 1.2, 0.0, 0.07, 0.36, aspect=0.5)
    tk(w, '59/11', 0.55, 0.36, 0.31, 0.12), tk(w, '4 gns', 1.55, 0.36, 0.31, 0.12), tk(w, '49/6', 2.55, 0.66, 0.43, 0.12), tk(w, '8/6', 2.45, 0, 0.07, 0.14)


RUGS = [('#7a2420', '#d8b878', '#24344a'), ('#2a4a44', '#d8c8a0', '#8a3a28'), ('#8a6a3a', '#3a2a20', '#c8a870'), ('#4a3a5a', '#c8b8a0', '#a85a4a')]


def rug_im(k, w_=300, h=420):
    a, b, c = RUGS[k % 4]
    im, d = paper(w_, h, a)
    for q, col in ((14, b), (22, c), (44, b), (50, a)):
        d.rectangle([q, q, w_ - q, h - q], fill=col)
    for i in range(3):
        y = h * (0.26 + 0.24 * i)
        for s, col in ((52, b), (42, c), (26, b), (14, a)):
            d.polygon([(w_ / 2, y - s), (w_ / 2 + s * 1.3, y), (w_ / 2, y + s), (w_ / 2 - s * 1.3, y)], fill=col)
    for i in range(24):
        for e in (30, h - 36):
            d.rectangle([24 + i * 11, e, 29 + i * 11, e + 7], fill=b)
    return im


@scene('CARPETS')
def carpets(w):
    room(w, back='cream', high=1.31, bed='#8a7a60', panel=False)
    for i in range(3):
        x = 0.5 + i
        m = grid(30, 50, lambda u, v: ((u - 0.5) * 0.84, v * 1.2, 0.012 * np.sin(u * 9 + i) * v))
        w.add(m.at(x, 0.09, 0.7), w.mat('#ffffff', 0, 1, 0.5, 420, 0.15, 40, tex=rug_im(i)))
        for j in range(40):
            w.add(tube([(x - 0.41 + j * 0.021, 0.09, 0.69), (x - 0.41 + j * 0.021, 0.05, 0.685)], 0.003, 4), w.mat('#e0d4b8'))
    for i in range(12):
        x, k = (i + 0.5) * WIDE / 12, i % 4
        h = 0.5 + 0.28 * ((i * 5) % 7) / 7
        r = 0.075 + 0.012 * (i % 3)
        m = lathe([(r, 0), (r, h), (r, h), (r * 0.8, h), (r * 0.8, h), (0, h - 0.01)], 26)
        w.add(m.at(rx=3).at(x, 0, 0.46), w.mat('#ffffff', 0, 1, 0.5, 420, 0.1, 50, tex=cloth_on(rug_im(k + i // 4).resize((256, 256)), 2)))
        sp = np.linspace(0, 7 * math.pi, 90)
        w.add(tube(np.stack([x + sp / 22 * r * np.cos(sp), 0 * sp + h + 0.004, 0.485 + sp / 22 * r * np.sin(sp)], 1), 0.0035, 5), w.mat('#5a4a38'))
    for i in range(5):
        m = rbox(0.44, 0.03, 0.3, 0.012)
        m.uv = m.v[:, [0, 2]] / [0.44, 0.3] + 0.5
        w.add(m.at(rx=-10, ry=w.r.uniform(-8, 8)).at(0.3 + i * 0.6, 0.03, 0.2), w.mat('#ffffff', 0, 1, 0.5, 420, tex=rug_im(i + 1).rotate(90, expand=True)))
    card(w, [('FITTED', 2, 'serif'), ('APPROXIMATELY', 1.4, 'show', RED)], 1.0, 0.62, 0.24, 0.36, hang=1, aspect=0.5)
    tk(w, '32/6 yd', 1.5, 0.05, 0.05, 0.18), tk(w, '11 gns', 2.5, 0.05, 0.05, 0.18)


# ------------------------------------------------------------------------------------------------ tools, rope, old things
def cane(w, pts, r, col, **k):
    w.add(tube(pts, r, 10), w.mat(col, **k) if isinstance(col, str) else col)


def bucket(w, x, y, z, s=1.0, col='#b8bab8', rx=0):
    m = lathe([(0.1, 0), (0.105, 0.003), (0.145, 0.25), (0.152, 0.252), (0.152, 0.262), (0.14, 0.255), (0.1, 0.01), (0, 0.01)], 32)
    w.add(m.at(s=s, rx=rx).at(x, y, z), w.metal(col, 0.4, mottle=0.35, ms=30))
    w.add(tube([(0.15 * math.cos(a), 0.25 + 0.1 * math.sin(a), 0) for a in np.linspace(0, math.pi, 16)], 0.0035, 6).at(s=s, rx=rx).at(x, y, z), w.metal('#8a8c8a', 0.4))


def kettle(w, x, y, z, col='#a8b8c0', s=1.0):
    e = w.mat(col, 1, 0.12) if col != 'metal' else w.metal('#dcdcd8', 0.12)
    w.add(lathe([(0.09, 0), (0.1, 0.01), (0.1, 0.06), (0.08, 0.12), (0.04, 0.135), (0.04, 0.135), (0.036, 0.142), (0.01, 0.15), (0.012, 0.165), (0, 0.17)], 32).at(s=s).at(x, y, z), e)
    w.add(tube([(0.085, 0.05, 0), (0.13, 0.08, 0), (0.15, 0.125, 0)], [0.022, 0.014, 0.01], 12).at(s=s).at(x, y, z), e)
    w.add(tube([(0.085 * math.cos(a), 0.1 + 0.11 * math.sin(a), 0) for a in np.linspace(0.15, math.pi - 0.15, 16)], 0.007, 8).at(s=s).at(x, y, z), w.mat('#1c1c1c', 0.7))


def saucepan(w, x, y, z, r=0.09, h=0.09, col='#d8d8d4', ry=0, lid=True):
    m = w.metal(col, 0.2) if col[1] in 'cd' else w.mat(col, 1, 0.12)
    w.add(lathe([(r * 0.95, 0), (r, 0.006), (r, h), (r + 0.003, h + 0.002), (r - 0.003, h), (r - 0.003, 0.01), (0, 0.01)], 32).at(x, y, z), m)
    if lid:
        w.add(lathe([(r, h), (r * 0.9, h + 0.01), (0.012, h + 0.018), (0.012, h + 0.018), (0.012, h + 0.034), (0, h + 0.036)], 32).at(x, y, z), m)
    w.add(tube([(r, h * 0.75, 0), (r + 0.16, h * 0.8, 0)], 0.009, 10).at(ry=ry).at(x, y, z), w.mat('#241810', 0.6))


@scene('IRONMONGER')
def ironmonger(w):
    room(w, back='#4a5a4c', high=1.31, bed='#8a7a5c', panel=False)
    # A board of hand tools, each on its hook.
    st, hd = w.metal('#c8cac8', 0.25), wood(w, 'pine', 0.6)
    z = 0.74
    for i in range(10):
        x = 0.15 + i * 0.3
        k = i % 5
        if k == 0:  # a saw
            o = [(0.0, 0.5, 1), (0.72, 0.62, 1), (0.72, 0.3, 1), (0.0, 0.42, 1)]
            w.add(puff(o, 0.5, 0.003, curve=False).at(0.25, -0.23, 0).at(rz=-100).at(x, 1.1, z), st)
            w.add(puff([(0.02, 0.1), (0.0, 0.7), (0.4, 0.98), (0.9, 0.8), (0.96, 0.2), (0.5, 0.02)], 0.13, 0.012).at(x, 1.07, z), hd)
        elif k == 1:  # a hammer
            w.add(tube([(x, 0.72, z), (x, 1.04, z)], 0.014, 10), hd), w.add(cyl(0.019, 0.13, 16).at(rz=90).at(x + 0.06, 1.05, z), st)
        elif k == 2:  # shears
            for q in (-1, 1):
                w.add(tube([(x + q * 0.05, 0.98, z), (x + q * 0.025, 0.9, z), (x, 0.84, z)], 0.012, 10), hd)
                w.add(puff([(0.4, 1.0, 1), (0.6, 1.0, 1), (0.55, 0.3), (0.48, 0.0, 1)], 0.24, 0.006).at(rz=q * 5).at(x - q * 0.012, 0.63, z - 0.004 * q), st)
        elif k == 3:  # a trowel and a fork
            w.add(tube([(x, 0.9, z), (x, 1.05, z)], 0.014, 10), hd)
            w.add(puff([(0.44, 1.0, 1), (0.56, 1.0, 1), (0.62, 0.72), (0.74, 0.62), (0.68, 0.2), (0.5, 0.0), (0.32, 0.2), (0.26, 0.62), (0.38, 0.72)], 0.26, 0.012).at(x, 0.66, z), st)
        else:  # spanners in a row
            for j in range(4):
                w.add(puff([(0.42, 0.18), (0.44, 0.84), (0.3, 0.92), (0.38, 1.0, 1), (0.5, 0.92), (0.62, 1.0, 1), (0.7, 0.92), (0.56, 0.84), (0.58, 0.18), (0.68, 0.06), (0.5, 0.0), (0.32, 0.06)], 0.16 + j * 0.03, 0.006, curve=False).at(x - 0.075 + j * 0.05, 0.8, z), st)
    # Pans on a shelf, kettles, buckets, lamps, brushes, a pile of nails.
    shelf(w, 0.42, 0.5, 0.26, glass=False, mat=wood(w, 'pine', 0.3))
    for i in range(9):
        x = 0.16 + i * WIDE / 9
        if i % 3 == 0:
            kettle(w, x, 0.42, 0.5, ['#5a8aa0', 'metal', '#c84a30'][i // 3], 1.1)
        elif i % 3 == 1:
            saucepan(w, x, 0.42, 0.5, 0.085, 0.09, '#d8d8d4', 30), saucepan(w, x, 0.545, 0.5, 0.07, 0.07, '#d8d8d4', 30)
        else:
            w.add(lathe([(0.055, 0), (0.06, 0.03), (0.045, 0.045), (0.045, 0.045), (0.05, 0.1), (0.035, 0.17), (0.035, 0.17), (0.045, 0.175), (0.03, 0.21), (0, 0.215)], 28).at(x, 0.42, 0.5), w.mat('#a83028', 0.8, 0.2))
            w.add(lathe([(0.046, 0.05), (0.054, 0.1), (0.038, 0.165)], 28).at(x, 0.42, 0.5), w.glass('#f8f8ec'))
    for i in range(5):
        x = 0.3 + i * 0.6
        if i % 2 == 0:
            bucket(w, x, 0.0, 0.24, 0.95)
        else:
            for j in range(3):
                w.add(rbox(0.2, 0.035, 0.06, 0.01).at(ry=12).at(x - 0.02, 0.035 + j * 0.07, 0.22), hd), w.add(rbox(0.19, 0.036, 0.05, 0.004).at(ry=12).at(x - 0.02, j * 0.07, 0.22), w.mat('#c8a868', 0, 0.9, 1, 500))
    for i in range(10):
        x = 0.13 + i * 0.3
        w.add(box(0.17, 0.04, 0.12).at(x, 0, 0.075), hd)
        for j in range(26):
            a = w.r.uniform(0, 180)
            w.add(cyl(0.0035, 0.045, 5).at(rz=90 + w.r.uniform(-14, 14), ry=a).at(x + w.r.uniform(-0.05, 0.06), 0.044 + w.r.uniform(0, 0.012), 0.075 + w.r.uniform(-0.035, 0.035)), w.metal(['#c8cac8', '#c89a4a'][i % 2], 0.3))
    card(w, [('LOCKS FITTED', 1.6, 'serif'), ('ALSO REMOVED', 1.2, 'show', RED)], 0.95, 0.07, 0.03, 0.34, aspect=0.5)
    card(w, [('CANDLES', 1.7, 'serif'), ('BOTH ENDS INCLUDED', 1)], 2.72, 0.6, 0.36, 0.3, aspect=0.5, hang=1)
    tk(w, '18/6', 0.32, 0.03, 0.06, 0.13), tk(w, '7/11', 2.1, 0.42, 0.36, 0.12)


def rope(w, x, y, z, R=0.13, r=0.013, turns=6, col='#c8a86a'):
    n = 60 * turns
    a = np.linspace(0, turns * 2 * math.pi, n)
    m = tube(np.stack([R * np.cos(a), r + np.linspace(0, turns * 1.7 * r, n), R * np.sin(a)], 1), r, 10)
    w.add(m.at(x, y, z), w.mat('#ffffff', 0, 0.9, 0.2, 300, tex=ROPE.get(col) or ROPE.setdefault(col, strands(col))))


ROPE = {}


def strands(col):
    im, d = paper(64, 256, col)
    c = tuple(int(int(col[i:i + 2], 16) * 0.5) for i in (1, 3, 5))
    for i in range(-2, 64):
        d.line([(0, i * 8), (64, i * 8 + 24)], fill=c, width=2)
    big = paper(64, 256 * 6)[0]
    for i in range(6):
        big.paste(im, (0, i * 256))
    return big


@scene('CHANDLER')
def chandler(w):
    room(w, back='#2a4a5a', high=1.31, bed='#a89870', panel=False)
    br = w.metal('#d8a848', 0.15)
    im, d = paper(400, 280, '#d8d2b0')
    d.polygon([(0, 0), (150, 0), (120, 70), (160, 130), (110, 200), (130, 280), (0, 280)], fill='#c8b070'), d.polygon([(400, 0), (300, 0), (290, 90), (330, 170), (300, 280), (400, 280)], fill='#c8b070')
    for i in range(30):
        d.ellipse([170 + (i * 37) % 110, 10 + (i * 53) % 260, 173 + (i * 37) % 110, 13 + (i * 53) % 260], fill='#3a3a3a')
    for i in range(4):
        d.line([(220, 140), (220 + 160 * math.cos(i * 0.8 + 0.3), 140 + 160 * math.sin(i * 0.8 + 0.3))], fill='#8a5a7a', width=1)
    for x in (0.62, 2.35):
        w.add(box(0.9, 0.62, 0.004).at(x, 0.62, 0.785), w.mat('#ffffff', 0.05, tex=im))
    # Life rings, oilskins, a lantern, coils of rope, blocks, a brass lamp.
    for x in (1.5,):
        w.add(ring(0.24, 0.062, 48, 16).at(s=(1, 1, 0.7)).at(x, 0.9, 0.7), w.mat('#efe8d8', 0.4, 0.4))
        for q in range(4):
            a0 = q * math.pi / 2 + 0.5
            w.add(tube([(x + 0.24 * math.cos(a0 + t), 0.9 + 0.24 * math.sin(a0 + t), 0.7) for t in np.linspace(0, 0.45, 8)], 0.0655, 16), w.mat('#b82a1c', 0.4, 0.4))
    garment(w, JACKET, 0.32, 0.3, 0.52, 0.86, paper(64, 64, '#d8a818')[0], 0.08, 0.014, 4, lean=2, gloss=0.8)
    garment(w, JUMPER, 2.62, 0.36, 0.52, 0.76, cloth_on(knit('#1c2a4a', rows=26), 3), 0.07, 0.006, 5, lean=2)
    for i, (x, r, c) in enumerate(((0.75, 0.15, '#c8a86a'), (1.2, 0.12, '#e8e0cc'), (1.62, 0.16, '#a8844a'), (2.1, 0.13, '#c8a86a'), (2.55, 0.1, '#d8582a'), (0.25, 0.12, '#e8e0cc'))):
        rope(w, x, 0.0, 0.42, r, 0.016 - 0.003 * (i % 2), 7, c)
    for i in range(3):
        x = 0.98 + i * 0.78
        w.add(lathe([(0.075, 0), (0.08, 0.01), (0.08, 0.05), (0.06, 0.06), (0.06, 0.06), (0.062, 0.2), (0.075, 0.21), (0.075, 0.225), (0.045, 0.27), (0.03, 0.275), (0.03, 0.3), (0, 0.305)], 30).at(x, 0.22, 0.5), br)
        w.add(cyl(0.064, 0.13, 30, False).at(x, 0.285, 0.5), w.mat(['#b8141c', '#f0e8c8', '#127a3a'][i], 1, 0.06))
        step(w, x, 0, 0.52, 0.24, 0.22, 0.22, wood(w, 'mahogany'))
    for i in range(9):
        x = 0.16 + i * WIDE / 9
        k = i % 4
        if k == 0:  # a block
            w.add(ell(0.05, 0.075, 0.032, 16).at(rz=20).at(x, 0.07, 0.15), wood(w, 'oak')), w.add(ring(0.024, 0.006).at(x - 0.03, 0.155, 0.15), w.metal('#8a8c8a', 0.35)), w.add(cyl(0.03, 0.08, 18).at(rx=90).at(x, 0.07, 0.112), br)
        elif k == 1:  # a compass
            w.add(cyl(0.075, 0.04, 30).at(rx=30).at(x, 0.02, 0.14), br)
            f, q = paper(128, 128, '#f0ead8')
            q.polygon([(64, 12), (74, 64), (54, 64)], fill='#b02018'), q.polygon([(64, 116), (74, 64), (54, 64)], fill='#1a1a1a'), q.ellipse([6, 6, 122, 122], outline='#1a1a1a', width=4)
            w.add(grid(1, 1, lambda u, v: ((u - 0.5) * 0.1, 0 * u + 0.0412, (v - 0.5) * 0.1)).at(rx=-38).at(x, 0.028, 0.142), w.mat('#ffffff', 0.9, 0.05, tex=f))
        elif k == 2:  # shackles
            for j in range(4):
                w.add(tube([(0.018 * math.cos(a), 0.018 * math.sin(a), 0) for a in np.linspace(-0.5, math.pi + 0.5, 14)], 0.005, 8).at(rx=70, ry=w.r.uniform(0, 90)).at(x - 0.06 + j * 0.045, 0.01, 0.12 + 0.03 * (j % 2)), w.metal('#c8cac8', 0.25))
        else:
            tin(w, x - 0.05, 0, 0.14, 0.045, 0.1, '#24508a', 'TAR', ry=0), tin(w, x + 0.055, 0, 0.16, 0.045, 0.1, '#a8231c', 'VARNISH')
    card(w, [('ROPE', 2.4, 'serif', RED), ('NO QUESTIONS', 1.2)], 1.5, 0.0, 0.05, 0.32)
    card(w, [('TIDES AS USUAL', 1.5, 'serif'), ('BY ORDER', 1.1, 'show', RED)], 0.95, 0.66, 0.4, 0.36, aspect=0.45, hang=1)
    tk(w, '9d fathom', 1.2, 0.0, 0.2, 0.16)


def candlestick(w, x, y, z, s=1.0):
    w.add(lathe([(0.06, 0), (0.062, 0.01), (0.03, 0.025), (0.012, 0.05), (0.02, 0.07), (0.011, 0.1), (0.016, 0.15), (0.011, 0.19), (0.026, 0.215), (0.026, 0.215), (0.012, 0.22), (0.012, 0.24)], 26).at(s=s).at(x, y, z), w.metal('#d0a040', 0.18))
    w.add(cyl(0.011, 0.13, 14).at(s=s).at(x, y + 0.235 * s, z), w.mat('#efe6cc', 0.4, 0.4))


def clock(w, x, y, z, s=0.3):
    b = wood(w, 'mahogany')
    o = [(0.04, 0.02, 1), (0.04, 0.12, 1), (0.14, 0.16), (0.2, 0.34), (0.24, 0.72), (0.5, 0.96), (0.76, 0.72), (0.8, 0.34), (0.86, 0.16), (0.96, 0.12, 1), (0.96, 0.02, 1)]
    w.add(puff(o, s, 0.05, flat=0.7).at(x, y, z), b)
    f, d = paper(200, 200, '#f2ecd8')
    for i in range(12):
        a = i * math.pi / 6
        d.line([(100 + 74 * math.cos(a), 100 + 74 * math.sin(a)), (100 + 90 * math.cos(a), 100 + 90 * math.sin(a))], fill='#141414', width=8)
    d.line([(100, 100), (100 - 46, 100 - 26)], fill='#141414', width=9), d.line([(100, 100), (150, 56)], fill='#141414', width=6)
    m = cyl(0.17 * s, 0.012, 32)
    m.uv = np.stack([m.v[:, 0] / (0.34 * s) + 0.5, m.v[:, 2] / (0.34 * s) + 0.5], 1)
    w.add(m.at(rx=-90).at(x, y + 0.62 * s, z - 0.042), w.mat('#ffffff', 0.8, 0.06, tex=f))
    w.add(ring(0.175 * s, 0.006, 36).at(x, y + 0.62 * s, z - 0.054), w.metal('#d0a040', 0.15))


def picture(w, x, y, z, ww, h, k=0, gilt=True, lean=4):
    im, d = paper(240, int(240 * h / ww), ['#b8c4c0', '#6a5a40', '#c8b890'][k % 3])
    H = im.size[1]
    if k % 3 == 0:
        d.rectangle([0, H * 0.6, 240, H], fill='#3a5a5a'), d.polygon([(110, H * 0.2), (110, H * 0.66), (170, H * 0.66)], fill='#e8dcc0'), d.polygon([(80, H * 0.68), (180, H * 0.68), (160, H * 0.76), (98, H * 0.76)], fill='#4a2a1a'), d.polygon([(0, H * 0.6), (60, H * 0.42), (100, H * 0.6)], fill='#5a6a4a')
    elif k % 3 == 1:
        d.ellipse([80, H * 0.18, 160, H * 0.58], fill='#c89a78'), d.pieslice([40, H * 0.55, 200, H * 1.5], 180, 360, fill='#2a1c18'), d.pieslice([74, H * 0.1, 166, H * 0.45], 180, 360, fill='#8a8274'), d.polygon([(106, H * 0.57), (134, H * 0.57), (120, H * 0.76)], fill='#e8e0d0')
    else:
        d.rectangle([0, H * 0.55, 240, H], fill='#7a7a48'), d.ellipse([20, H * 0.2, 120, H * 0.62], fill='#4a5a34'), d.ellipse([130, H * 0.5, 200, H * 0.76], fill='#6a3a20'), d.rectangle([140, H * 0.7, 150, H * 0.86], fill='#4a2a18'), d.rectangle([180, H * 0.7, 190, H * 0.86], fill='#4a2a18')
    f = w.mat('#c89a40', 0.8, 0.25, 0.3, 90) if gilt else wood(w, 'mahogany')
    def put(m, mt):
        w.add(m.at(rx=lean).at(x, y, z), mt)
    put(box(ww, h, 0.01).at(0, 0, 0.005), w.mat('#ffffff', 0.6, 0.15, tex=im.filter(ImageFilter.GaussianBlur(1.2))))
    t = 0.035
    for q in (-1, 1):
        put(rbox(t, h + 2 * t, 0.03, 0.01).at(q * (ww + t) / 2, -t, 0), f), put(rbox(ww + 2 * t, t, 0.03, 0.01).at(0, -t if q < 0 else h, 0), f)


@scene('ANTIQUES')
def antiques(w):
    room(w, back='mahogany', high=0.9, bed='#5a2420', cloth=True, dark='#241a12')
    picture(w, 0.55, 0.52, 0.74, 0.56, 0.42, 0), picture(w, 1.4, 0.46, 0.74, 0.36, 0.5, 1), picture(w, 2.35, 0.52, 0.74, 0.6, 0.42, 2)
    # A chest with things on it, a round table, a chair.
    c = wood(w, 'mahogany')
    w.add(rbox(0.8, 0.42, 0.3, 0.008).at(0.52, 0, 0.56), c)
    for i in range(3):
        w.add(rbox(0.74, 0.115, 0.012, 0.005).at(0.52, 0.025 + i * 0.13, 0.405), wood(w, 'walnut', 1))
        for q in (-1, 1):
            w.add(ell(0.014, n=10).at(0.52 + q * 0.22, 0.085 + i * 0.13, 0.392), w.metal('#d0a040', 0.2))
    clock(w, 0.5, 0.42, 0.5, 0.36), candlestick(w, 0.2, 0.42, 0.5, 1.1), candlestick(w, 0.84, 0.42, 0.5, 1.1)
    w.add(lathe([(0.02, 0.0), (0.1, 0.01), (0.03, 0.05), (0.025, 0.2), (0.05, 0.26), (0.03, 0.33), (0.3, 0.345), (0.31, 0.355), (0.3, 0.365), (0.3, 0.365), (0, 0.366)], 48).at(1.5, 0, 0.45), c)
    for i in range(6):
        a = i * 1.047
        w.add(lathe([(0.014, 0), (0.028, 0.03), (0.034, 0.045), (0.03, 0.044), (0.012, 0.008), (0, 0.008)], 20).at(1.5 + 0.2 * math.cos(a), 0.37, 0.42 + 0.16 * math.sin(a)), w.mat(['#f0ece0', '#c8d4e0'][i % 2], 1, 0.1))
    w.add(lathe([(0.03, 0), (0.07, 0.03), (0.075, 0.07), (0.04, 0.115), (0.04, 0.115), (0.03, 0.125), (0.008, 0.13), (0.01, 0.145), (0, 0.15)], 30).at(1.5, 0.366, 0.4), w.metal('#dcdce0', 0.1))
    w.add(tube([(1.565, 0.41, 0.4), (1.61, 0.43, 0.39), (1.63, 0.475, 0.38)], [0.013, 0.01, 0.007], 10), w.metal('#dcdce0', 0.1))
    for q in (-1, 1):
        for r_ in (0, 1):
            w.add(tube([(2.3 + q * 0.19, 0, 0.36 + r_ * 0.3), (2.3 + q * 0.18, 0.36, 0.38 + r_ * 0.27)], 0.016, 10), c)
        w.add(tube([(2.3 + q * 0.18, 0.36, 0.65), (2.3 + q * 0.17, 0.62, 0.67), (2.3 + q * 0.18, 0.86, 0.7)], 0.017, 10), c)
    w.add(rbox(0.42, 0.05, 0.36, 0.02).at(2.3, 0.35, 0.5), w.mat('#7a2a24', 0.1, 0.6, 0.1, 100))
    w.add(puff([(0.02, 0.55), (0.1, 0.95), (0.5, 0.85), (0.9, 0.95), (0.98, 0.55), (0.7, 0.42), (0.58, 0.0), (0.42, 0.0), (0.3, 0.42)], 0.4, 0.016).at(2.3, 0.44, 0.67), c)
    # Brass, blue and white, a glass ship.
    for i, x in enumerate((0.98, 2.72, 2.88, 0.14)):
        plate(w, x, 0 if i in (0, 3) else 0.0, 0.3, 0.13 - 0.02 * (i == 2), mid='#2a4a8a')
    for x in (0.5, 1.15, 2.2):
        w.add(lathe([(0.03, 0), (0.05, 0.02), (0.07, 0.09), (0.05, 0.15), (0.03, 0.18), (0.045, 0.21)], 28).at(x, 0, 0.18), w.mat('#ffffff', 1, 0.1, tex=print_cloth('#f0ece2', ['#2a4a8a', '#4a6aa8'], int(x * 10), n=30, big=30)))
    for x in (0.75, 1.78, 2.6):
        w.add(ell(0.12, 0.055, 0.055, 22).at(x, 0.075, 0.16), w.glass('#eefaf4')), w.add(ell(0.05, 0.012, 0.014).at(x - 0.02, 0.05, 0.16), wood(w, 'walnut')), w.add(tube([(x + 0.11, 0.075, 0.16), (x + 0.17, 0.075, 0.16)], 0.014, 12), w.mat('#8a5a30'))
        for j in (-1, 0, 1):
            w.add(grid(3, 3, lambda u, v: (x - 0.02 + j * 0.03 + (u - 0.5) * 0.026, 0.062 + v * 0.045, 0.16 - 0.004 * np.sin(u * 3.1))), w.mat('#f0e8d4'))
    card(w, [('GENUINE', 2, 'serif'), ('IN PARTS', 1.6, 'show', RED)], 1.42, 0.0, 0.08, 0.3, aspect=0.6)
    card(w, [('NOT FOR SITTING ON', 1)], 2.3, 0.41, 0.36, 0.24, aspect=0.3)
    tk(w, '9 gns', 0.32, 0.0, 0.05, 0.12), tk(w, '£4', 0.98, 0, 0.12, 0.11)


def pasteboard(w, x, y, z, lines, ww, aspect, **k):
    card(w, lines, x, y, z, ww, aspect=aspect, **k)


@scene('AUCTION ROOMS')
def auction(w):
    room(w, back='pine', high=0.6, bed='#7a6a50', dark='#2c2318')
    c = wood(w, 'mahogany')
    # A piano, a wardrobe on its side, a grandfather clock, a stag's worth of lots, each with its number.
    w.add(rbox(1.15, 0.86, 0.3, 0.01).at(0.72, 0, 0.6), c), w.add(rbox(1.15, 0.04, 0.24, 0.01).at(0.72, 0.42, 0.36), c)
    keys, d = paper(520, 60, '#f2ecdc')
    for i in range(52):
        d.line([(i * 10, 0), (i * 10, 60)], fill='#8a8474', width=1)
        if i % 7 not in (2, 6):
            d.rectangle([i * 10 + 7, 0, i * 10 + 13, 38], fill='#141414')
    w.add(grid(1, 1, lambda u, v: (0.72 + (u - 0.5) * 1.02, 0 * u + 0.462, 0.27 + v * 0.13)), w.mat('#ffffff', 0.7, 0.1, tex=keys))
    for q in (-1, 1):
        w.add(rbox(0.36, 0.26, 0.01, 0.01).at(0.72 + q * 0.27, 0.54, 0.447), wood(w, 'walnut', 1))
        w.add(tube([(0.72 + q * 0.14, 0.7, 0.44), (0.72 + q * 0.14, 0.68, 0.38), (0.72 + q * 0.14, 0.73, 0.35)], 0.007, 8), w.metal('#d0a040', 0.2))
        w.add(tube([(0.72 + q * 0.52, 0, 0.27), (0.72 + q * 0.52, 0.42, 0.27)], 0.024, 12), c)
    clock(w, 0.4, 0.86, 0.6, 0.3), candlestick(w, 1.05, 0.86, 0.6, 1.0)
    picture(w, 1.62, 0.56, 0.72, 0.42, 0.52, 1), picture(w, 2.45, 0.62, 0.74, 0.62, 0.42, 0)
    w.add(rbox(0.5, 0.34, 0.3, 0.01).at(1.68, 0, 0.55), w.mat('#5a3a20', 0.4, 0.4, 0.2, 60))
    for q in (-0.16, 0.16):
        w.add(box(0.03, 0.345, 0.305).at(1.68 + q, 0, 0.549), w.mat('#2a1c10', 0.4))
    w.add(lathe([(0.0, 0.0), (0.12, 0.0), (0.02, 0.03), (0.02, 0.36), (0.02, 0.36), (0.14, 0.36), (0.09, 0.54), (0.088, 0.54)], 32).at(2.2, 0, 0.42), w.mat('#c8a868', 0.2, 0.6))
    for i in range(3):
        w.add(rbox(0.46 - i * 0.05, 0.13, 0.28, 0.02).at(ry=w.r.uniform(-6, 6)).at(2.66, i * 0.135, 0.5), w.mat(['#6a3a20', '#3a4a3a', '#8a6a3a'][i], 0.4, 0.4, 0.2, 60))
    ham_bell = w.metal('#d0a040', 0.15)
    w.add(lathe([(0.06, 0), (0.05, 0.02), (0.032, 0.06), (0.01, 0.075), (0.01, 0.075), (0.012, 0.13), (0, 0.135)], 24).at(1.3, 0, 0.18), ham_bell)
    w.add(cyl(0.03, 0.09, 20).at(rz=90).at(0.35, 0.035, 0.16), c), w.add(tube([(0.31, 0.035, 0.16), (0.42, 0.012, 0.02)], 0.009, 10), c)
    for i in range(5):
        w.add(lathe([(0.03, 0), (0.05, 0.02), (0.07, 0.09), (0.05, 0.15), (0.03, 0.18), (0.045, 0.21)], 28).at(s=0.8).at(1.75 + i * 0.24, 0, 0.2 + 0.04 * (i % 2)), w.mat('#ffffff', 1, 0.1, tex=print_cloth(['#f0ece2', '#c8a868', '#3a5a6a'][i % 3], ['#2a4a8a', '#a8483a'], i, n=30, big=30)))
    card(w, [('LOT 14', 2, 'sans'), ('ONE PIANO. HEAVY', 1.1)], 0.72, 0.05, 0.3, 0.34, aspect=0.5)
    card(w, [('SALE THURSDAY', 1.6, 'serif', RED), ('BIDDERS WILL KEEP', 1), ('THEIR HANDS STILL', 1)], 1.98, 0.68, 0.25, 0.42, hang=1)
    tk(w, 'LOT 15', 1.6, 0.0, 0.04, 0.17, face='sans', ink='#1a1a1a'), tk(w, 'LOT 16', 2.58, 0.0, 0.04, 0.17, face='sans', ink='#1a1a1a'), tk(w, 'LOT 9', 0.12, 0, 0.12, 0.14, face='sans', ink='#1a1a1a')


@scene('CHINA SHOP')
def china(w):
    room(w, back='white', high=1.31, bed='#d0dcd8', cloth=True, panel=False)
    for k, (y, z) in enumerate(((0.36, 0.56), (0.68, 0.6), (0.99, 0.64))):
        shelf(w, y, z, 0.26)
        for i in range(10):
            x = (i + 0.5) * WIDE / 10
            c = ['#2a4a8a', '#a8483a', '#3a7a5a', '#c89a3a'][(i // 2 + k) % 4]
            plate(w, x, y, z + 0.06, 0.125 if k < 2 else 0.12, rim=c, mid=c if (i + k) % 3 == 0 else None)
            if i % 2 == 0:
                teacup(w, x + 0.15, y, z - 0.06, c)
    for i in range(3):
        x = 0.5 + i
        c = ['#2a4a8a', '#3a7a5a', '#a8483a'][i]
        teapot(w, x, 0.0, 0.32, c, 1.25)
        for j in range(4):
            teacup(w, x - 0.32 + j * 0.2 + 0.03, 0, 0.13 + 0.05 * (j % 2), c)
        w.add(lathe([(0.03, 0), (0.05, 0.01), (0.065, 0.1), (0.045, 0.16), (0.06, 0.2)], 26).at(x + 0.5, 0, 0.3), w.mat('#f4f0e6', 1, 0.1))
        fig = w.mat('#f0e4d8', 1, 0.12)
        for q in (-1, 1):  # a pair of china dogs
            w.add(ell(0.045, 0.065, 0.04).at(x + 0.5 + q * 0.16, 0.06, 0.2), fig), w.add(ell(0.036, 0.034, 0.036).at(x + 0.5 + q * 0.16, 0.14, 0.185), fig), w.add(ell(0.014, 0.03, 0.012).at(x + 0.5 + q * 0.16 - 0.032, 0.125, 0.18), w.mat('#a85a2a', 1, 0.12)), w.add(ell(0.014, 0.03, 0.012).at(x + 0.5 + q * 0.16 + 0.032, 0.125, 0.18), w.mat('#a85a2a', 1, 0.12))
    card(w, [('BREAKAGES', 1.7, 'serif'), ('ARE NOT AN ACCIDENT', 1.1, 'show', RED)], 1.02, 0.0, 0.07, 0.34, aspect=0.46)
    card(w, [('ONE GULL ADMITTED', 1.3), ('IN 1961', 1), ('NEVER AGAIN', 1.2, 'show', RED)], 2.0, 0.0, 0.07, 0.34, aspect=0.6)
    tk(w, '3/11', 0.35, 0.36, 0.42, 0.12), tk(w, '42/-', 2.55, 0, 0.07, 0.14)


def teacup(w, x, y, z, c='#2a4a8a', s=1.0):
    m = w.mat('#f4f0e6', 1, 0.1)
    w.add(lathe([(0.03, 0), (0.05, 0.006), (0.075, 0.016), (0.074, 0.018), (0.04, 0.008), (0, 0.008)], 28).at(s=s).at(x, y, z), m)
    w.add(lathe([(0.02, 0.012), (0.024, 0.016), (0.04, 0.05), (0.044, 0.068), (0.041, 0.068), (0.03, 0.03), (0, 0.022)], 28).at(s=s).at(x, y, z), m)
    w.add(lathe([(0.0432, 0.056), (0.0446, 0.066)], 28).at(s=s).at(x, y, z), w.mat(c, 1, 0.1))
    w.add(tube([(0.04 + 0.022 * math.sin(a), 0.044 + 0.018 * math.cos(a), 0) for a in np.linspace(0, math.pi, 10)], 0.004, 7).at(s=s, ry=-25).at(x, y, z), m)


def teapot(w, x, y, z, c='#2a4a8a', s=1.0):
    m = w.mat('#ffffff', 1, 0.1, tex=print_cloth('#f4f0e6', [c, '#c8a868'], 9, n=16, big=26)) if c != 'brown' else w.mat('#4a2412', 1, 0.08)
    w.add(lathe([(0.04, 0), (0.05, 0.004), (0.082, 0.04), (0.086, 0.07), (0.07, 0.11), (0.042, 0.128), (0.042, 0.128), (0.036, 0.136), (0.01, 0.146), (0.013, 0.158), (0, 0.166)], 34).at(s=s).at(x, y, z), m)
    w.add(tube([(0.075, 0.055, 0), (0.115, 0.075, 0), (0.135, 0.125, 0)], [0.018, 0.012, 0.009], 12).at(s=s).at(x, y, z), m)
    w.add(tube([(-0.066 - 0.05 * math.sin(a), 0.07 + 0.042 * math.cos(a), 0) for a in np.linspace(0, math.pi, 14)], 0.0075, 8).at(s=s).at(x, y, z), m)


# ------------------------------------------------------------------------------------- the jeweller, the post, the wireless
def gem_pad(w, x, y, z, ww, h, col, nx, ny, kind):
    """A velvet pad with rings, watches or brooches in rows, raked to the street."""
    def put(m, mt):
        w.add(m.at(rx=32).at(x, y, z), mt)
    put(rbox(ww, h, 0.02, 0.008), w.mat(col, 0.05, 0.9, 0.05, 400))
    gold, sil = w.metal('#e8b850', 0.08), w.metal('#e8e8ec', 0.06)
    st = [w.mat(c, 1, 0.02, times=1.5) for c in ('#e8f4ff', '#c01830', '#1a48c0', '#f4faff', '#148a4a')]
    for i in range(nx):
        for j in range(ny):
            px, py = (i - (nx - 1) / 2) * ww / nx * 0.94, h * (j + 0.5) / ny
            m = gold if (i + j) % 3 else sil
            if kind == 'ring':
                put(ring(0.011, 0.0022, 24, 6).at(px, py, -0.016), m)
                put(ell(0.0065, 0.0065, 0.005, 8).at(px, py + 0.0125, -0.019), st[(i * 3 + j) % 5])
            elif kind == 'watch':
                put(box(0.015, h / ny * 0.86, 0.003).at(px, py - h / ny * 0.43, -0.014), w.mat(['#3a1c10', '#141414'][i % 2], 0.6, 0.3))
                put(cyl(0.017, 0.007, 24).at(rx=-90).at(px, py, -0.012), m)
                put(cyl(0.0145, 0.0005, 24).at(rx=-90).at(px, py, -0.0195), w.mat('#f4f0e0', 1, 0.04))
                put(box(0.0018, 0.011, 0.0006).at(px, py, -0.0212), w.mat('#101010')), put(box(0.008, 0.0018, 0.0006).at(px + 0.004, py, -0.0212), w.mat('#101010'))
            else:
                for k in range(6):
                    a = k * 1.047
                    put(ell(0.006, 0.006, 0.004, 7).at(px + 0.0125 * math.cos(a), py + 0.0125 * math.sin(a), -0.014), m)
                put(ell(0.008, 0.008, 0.006, 8).at(px, py, -0.016), st[(i + j * 2) % 5])


@scene('JEWELLER')
def jeweller(w):
    room(w, back='#2c3454', high=1.31, bed='#2a2c50', cloth=True, panel=False, lamp=3.2)
    vel = ['#241a4a', '#5a1420', '#1a2a5a']
    for k, (y, z) in enumerate(((0.44, 0.52), (0.82, 0.6))):
        shelf(w, y, z, 0.28)
    # Pads in front, watches behind, silver over them, clocks and a cup at the top.
    kinds = ['ring', 'watch', 'brooch', 'ring', 'watch', 'ring']
    for i in range(6):
        gem_pad(w, 0.25 + i * 0.5, 0.0, 0.1, 0.42, 0.2, vel[i % 3], 7 if kinds[i] != 'watch' else 6, 4 if kinds[i] != 'watch' else 2, kinds[i])
        gem_pad(w, 0.25 + i * 0.5, 0.03, 0.36, 0.42, 0.26, vel[(i + 1) % 3], 8 if kinds[i - 1] != 'watch' else 6, 5 if kinds[i - 1] != 'watch' else 2, kinds[i - 1])
    # Busts with necklaces.
    for i in range(6):
        x = 0.25 + i * 0.5
        if i % 2 == 0:
            w.add(lathe([(0.05, 0), (0.09, 0.02), (0.105, 0.12), (0.07, 0.19), (0.04, 0.23), (0.038, 0.3)], 32).bend(lambda v: v * [1, 1, 0.62]).at(x, 0.44, 0.5), w.mat('#e8e2d4', 0.05, 0.9))
            for j, (rr, dy) in enumerate(((0.052, 0.0), (0.072, 0.03))):
                for q in np.linspace(-1.25, 1.25, 25):
                    r_ = rr * (1 + 0.1 * j)
                    w.add(ell(0.0052 + 0.002 * math.cos(q), n=7).at(x + math.sin(q) * r_, 0.66 - dy - 0.085 * math.cos(q) - 0.03 * j, 0.5 - 0.062 * (0.45 + 0.42 * math.cos(q)) - 0.008), w.mat('#f8f2e6', 1, 0.08) if j == 0 else w.metal('#e8b850', 0.08))
        else:
            sil = w.metal('#ececf0', 0.05)
            w.add(cyl(0.16, 0.01, 40).at(x, 0.44, 0.5), sil)
            w.add(lathe([(0.03, 0), (0.05, 0.01), (0.068, 0.05), (0.05, 0.1), (0.035, 0.115), (0.02, 0.12), (0.006, 0.13), (0, 0.142)], 32).at(x - 0.05, 0.45, 0.5), sil)
            w.add(tube([(x - 0.11, 0.48, 0.49), (x - 0.15, 0.51, 0.48), (x - 0.16, 0.55, 0.47)], [0.011, 0.008, 0.006], 10), sil)
            w.add(lathe([(0.02, 0), (0.035, 0.008), (0.045, 0.045), (0.04, 0.065), (0.037, 0.065), (0.03, 0.02), (0, 0.015)], 28).at(x + 0.085, 0.45, 0.48), sil)
    for i in range(6):
        x = 0.25 + i * 0.5
        if i % 3 == 0:
            clock(w, x, 0.82, 0.6, 0.34)
        elif i % 3 == 1:
            g = w.metal('#e0b050', 0.08)
            w.add(lathe([(0.055, 0), (0.05, 0.02), (0.015, 0.04), (0.012, 0.09), (0.05, 0.12), (0.075, 0.19), (0.08, 0.25), (0.077, 0.25), (0.06, 0.15), (0, 0.13)], 34).at(x, 0.82, 0.6), g)
            for q in (-1, 1):
                w.add(tube([(x + q * 0.075, 1.05, 0.6), (x + q * 0.115, 1.04, 0.6), (x + q * 0.1, 0.97, 0.6), (x + q * 0.055, 0.95, 0.6)], 0.006, 8), g)
        else:
            candlestick(w, x - 0.08, 0.82, 0.6, 0.9), candlestick(w, x + 0.08, 0.82, 0.6, 0.9)
    card(w, [('WATCHES SET', 1.6, 'serif'), ('TO MOSCOW TIME', 1.3, 'show', RED), ('AND BACK, 2/6', 1)], 1.0, 0.0, 0.03, 0.27, aspect=0.6)
    card(w, [('RINGS', 1.6, 'serif'), ('HE NEED NOT KNOW', 1)], 2.5, 0.0, 0.03, 0.24, aspect=0.46)
    tk(w, '£12', 0.5, 0.44, 0.37, 0.09), tk(w, '39/6', 1.5, 0.44, 0.37, 0.09), tk(w, '£7', 2.5, 0.44, 0.37, 0.09)


@scene('POST OFFICE')
def post(w):
    room(w, back='green', high=1.31, bed='#8a6a44', panel=False)
    red = w.mat('#b0181c', 0.8, 0.2)
    bills = [[('POST EARLY', 1.4, 'sans', RED), ('IT IS READ', 1.1, 'sans'), ('IN ORDER', 1.1, 'sans')], [('PARCELS', 1.6, 'serif'), ('MUST NOT TICK', 1.2)], [('TELEGRAMS', 1.5, 'serif'), ('3d A WORD', 1.2), ('CHOOSE WELL', 1, 'show', RED)], [('SAVINGS', 1.6, 'serif', '#1c4a8a'), ('ARE COUNTED', 1.1)], [('LICENCES', 1.5, 'serif'), ('DOGS 7/6', 1.1), ('GULLS REFUSED', 1.1, 'show', RED)]]
    for i, b in enumerate(bills):
        card(w, b, 0.3 + i * 0.6, 0.66, 0.77, 0.46, lean=0, aspect=1.15, ground=['#f2ead2', '#e8d8b0', '#f2ead2', '#dce4e0', '#f2ead2'][i], edge=['#a8231c', '#3a5a3a', '#a8231c', '#1c4a8a', '#3a3a3a'][i])
    kraft = [w.mat(c, 0.05, 0.8, 0.1, 80, 0.15, 30) for c in ('#b08a58', '#a07a4a', '#c09a68')]
    str_ = w.mat('#e8dcc0')
    for i in range(12):
        x = 0.13 + i * 0.25
        y = 0
        for j in range(1 + (i * 7) % 3):
            ww, h, d = w.r.uniform(0.18, 0.27), w.r.uniform(0.1, 0.19), w.r.uniform(0.16, 0.24)
            a = w.r.uniform(-18, 18)
            m = box(ww, h, d).at(ry=a).at(x, y, 0.5)
            w.add(m, kraft[(i + j) % 3])
            for t in (box(0.005, h + 0.004, d + 0.004), box(ww + 0.004, 0.005, d + 0.004).at(0, h / 2, 0)):
                w.add(t.at(ry=a).at(x, y, 0.5), str_)
            w.add(box(0.03, 0.036, 0.002).at(ww / 2 - 0.03, h - 0.045, -d / 2 - 0.003).at(ry=a).at(x, y, 0.5), w.mat(['#7a2a5a', '#2a5a8a', '#a8231c'][j % 3], 0.1))
            y += h
    # A pillar box in small, for savings; a pair of scales; ink, string, envelopes.
    for x in (0.4, 1.9):
        w.add(lathe([(0.09, 0), (0.09, 0.03), (0.08, 0.035), (0.08, 0.3), (0.095, 0.31), (0.095, 0.335), (0.05, 0.36), (0, 0.365)], 32).at(x, 0, 0.2), red)
        w.add(box(0.08, 0.014, 0.01).at(x, 0.255, 0.119), w.mat('#0a0a0a')), w.add(box(0.05, 0.06, 0.004).at(x, 0.16, 0.119), w.mat('#efe6cc'))
    br = w.metal('#d8a848', 0.12)
    for x in (1.15, 2.6):
        w.add(rbox(0.34, 0.03, 0.14, 0.01).at(x, 0, 0.2), wood(w, 'mahogany')), w.add(cyl(0.01, 0.13, 12).at(x, 0.03, 0.2), br), w.add(box(0.26, 0.012, 0.012).at(x, 0.15, 0.2), br)
        for q in (-1, 1):
            w.add(cyl(0.06, 0.008, 28).at(x + q * 0.125, 0.165, 0.2), br)
        w.add(cyl(0.02, 0.03, 16).at(x + 0.125, 0.173, 0.2), br), w.add(box(0.09, 0.004, 0.06).at(x - 0.125, 0.174, 0.2), w.mat('#f4f0e4'))
    for i in range(14):
        x = 0.08 + i * WIDE / 14
        for j in range(5):
            w.add(box(0.15, 0.004, 0.09).at(ry=w.r.uniform(-10, 10)).at(x, j * 0.005, 0.07), w.mat(['#f2ecdc', '#d8c8a0', '#c8d8e4'][i % 3]))
        if i % 3 == 0:
            w.add(ell(0.03, 0.03, 0.03).bend(lambda v: v * (1 + 0.05 * np.sin(v[:, 1:2] * 500))).at(x, 0.05, 0.08), w.mat('#d8c090', 0, 0.9))


def telly(w, x, y, z, ww=0.56, h=0.44, on=True, name=None, k=0):
    b = wood(w, ['walnut', 'mahogany', 'oak'][k % 3], 1)
    w.add(rbox(ww, h, 0.34, 0.018).at(x, y, z), b)
    sw, sh = ww * 0.68, h * 0.8
    f, d = paper(200, 156, '#20282a')
    if on:  # the test card of nobody's station; a face reading the news
        d.rectangle([0, 0, 200, 156], fill='#8a989a')
        if k % 2 == 0:
            d.ellipse([44, 22, 156, 134], fill='#c8d4d4'), d.line([(100, 0), (100, 156)], fill='#3a4446', width=3), d.line([(0, 78), (200, 78)], fill='#3a4446', width=3)
            for i in range(6):
                d.rectangle([60 + i * 14, 94, 72 + i * 14, 112], fill=(40 + i * 36,) * 3)
        else:
            d.ellipse([74, 30, 126, 98], fill='#d4dcda'), d.pieslice([34, 88, 166, 240], 180, 360, fill='#3a4446'), d.pieslice([70, 22, 130, 70], 180, 360, fill='#30383a'), d.polygon([(92, 98), (108, 98), (100, 128)], fill='#e8eeec'), d.ellipse([84, 56, 91, 62], fill='#20282a'), d.ellipse([109, 56, 116, 62], fill='#20282a')
    g = grid(20, 16, lambda u, v: ((u - 0.5) * sw, (v - 0.5) * sh, -0.022 * np.cos((u - 0.5) * 2.6) * np.cos((v - 0.5) * 2.6)))
    w.add(rbox(sw + 0.04, sh + 0.04, 0.02, 0.01).at(x - ww * 0.12, y + h * 0.5 - sh / 2 - 0.02, z - 0.17), w.mat('#d8d0b8', 0.6, 0.25))
    w.add(g.at(x - ww * 0.12, y + h * 0.5, z - 0.175), w.mat('#ffffff', 1, 0.03, tex=f.filter(ImageFilter.GaussianBlur(1.5)), times=1.8 if on else 1))
    for i in range(3):
        w.add(cyl(0.02, 0.022, 18).at(rx=-90).at(x + ww * 0.37, y + h * (0.76 - i * 0.16), z - 0.17), w.metal('#d8b860', 0.2) if i == 0 else w.mat('#e8dfc4', 0.8))
    for i in range(6):
        w.add(box(0.1 * ww / 0.56, 0.005, 0.004).at(x + ww * 0.37, y + h * (0.12 + 0.045 * i), z - 0.171), w.mat('#1a120c'))


def wireless(w, x, y, z, k=0, s=1.0):
    ww, h = 0.42 * s, 0.25 * s
    w.add(rbox(ww, h, 0.18 * s, 0.03 * s, 6).at(x, y, z), wood(w, ['walnut', 'mahogany'][k % 2], 1) if k % 3 else w.mat('#e4dcc0', 1, 0.15))
    im = weave('#c8a868', '#8a6a38', 48).resize((128, 128))
    w.add(box(ww * 0.52, h * 0.7, 0.006).at(x - ww * 0.19, y + h * 0.16, z - 0.091 * s), w.mat('#ffffff', 0.1, tex=im))
    f, d = paper(160, 60, '#3a2c10')
    for j in range(3):
        d.line([(8, 14 + j * 16), (152, 14 + j * 16)], fill='#e8c860', width=2)
        for i in range(9):
            d.line([(12 + i * 17, 9 + j * 16), (12 + i * 17, 19 + j * 16)], fill='#e8c860', width=2)
    d.line([(96, 0), (96, 60)], fill='#e84a2a', width=3)
    w.add(box(ww * 0.36, h * 0.3, 0.006).at(x + ww * 0.27, y + h * 0.55, z - 0.092 * s), w.mat('#ffffff', 1, 0.05, tex=f, times=1.6))
    for q in (0, 1):
        w.add(cyl(0.022 * s, 0.02 * s, 18).at(rx=-90).at(x + ww * (0.18 + 0.18 * q), y + h * 0.3, z - 0.09 * s), w.mat('#e8dfc4', 0.8, 0.2))


@scene('RADIO AND TELEVISION')
def radio(w):
    room(w, back='#6a7a78', high=1.31, bed='#a08a68', panel=False)
    shelf(w, 0.62, 0.58, 0.32, glass=False, mat=wood(w, 'oak'), t=0.02)
    for i in range(3):
        telly(w, 0.5 + i, 0.03, 0.52, 0.62, 0.48, i != 1, k=i)
    for i in range(5):
        wireless(w, 0.3 + i * 0.6, 0.62, 0.58, i, 1.1)
    for i in range(5):
        x = 0.3 + i * 0.6
        if i % 2 == 0:  # a set in small, a row of valves
            for j in range(5):
                q = x - 0.12 + j * 0.06
                w.add(lathe([(0.013, 0), (0.014, 0.018), (0.014, 0.018), (0.018, 0.03), (0.018, 0.06), (0.006, 0.078), (0, 0.08)], 18).at(q, 0, 0.12), w.glass('#d8e0e4')), w.add(cyl(0.0145, 0.02, 16).at(q, 0, 0.12), w.mat('#1a1a1a', 0.6)), w.add(cyl(0.008, 0.045, 12).at(q, 0.02, 0.12), w.metal('#8a8c90', 0.3))
        else:  # a record player, its lid up
            w.add(rbox(0.36, 0.1, 0.28, 0.012).at(x, 0, 0.2), w.mat(['#a8322a', '#3a5a7a'][i // 2 % 2], 0.3, 0.5, 0.1, 200)), w.add(cyl(0.115, 0.012, 40).at(x - 0.03, 0.1, 0.2), w.mat('#141414', 1, 0.15)), w.add(cyl(0.036, 0.0135, 28).at(x - 0.03, 0.1, 0.2), w.mat('#c83a2a', 0.4)), w.add(tube([(x + 0.13, 0.125, 0.28), (x + 0.12, 0.13, 0.17), (x + 0.05, 0.12, 0.13)], 0.005, 8), w.metal('#d8d8d8', 0.2))
    rng = w.r
    for i in range(16):  # records along the top shelf's front, in their sleeves
        x = 0.1 + i * WIDE / 16
        if i % 4 < 2:
            f, d = paper(120, 120, ['#c83a2a', '#e0b030', '#2a5a8a', '#efe6d0', '#3a7a5a'][i % 5])
            d.ellipse([18, 18, 102, 102], fill=['#efe6d0', '#7a2a4a', '#e8c860', '#a8231c', '#efe6d0'][i % 5]), d.ellipse([44, 44, 76, 76], fill='#1a1a1a')
            w.add(box(0.18, 0.18, 0.004).at(rx=8, ry=rng.uniform(-5, 5)).at(x, 0.62, 0.43), w.mat('#ffffff', 0.5, 0.3, tex=f))
    card(w, [('RECEIVES', 1.4, 'serif'), ('BOTH STATIONS', 1.6, 'show', RED), ('THEY ARE THE SAME', 1)], 1.5, 0.0, 0.05, 0.36)
    card(w, [('THIS SET', 1.3, 'serif'), ('HAS LISTENED TO YOU', 1)], 1.5, 0.16, 0.335, 0.34, aspect=0.44)
    tk(w, '62 gns', 0.32, 0.02, 0.3, 0.14), tk(w, '59 gns', 2.72, 0.02, 0.3, 0.14), tk(w, '14 gns', 1.5, 0.62, 0.4, 0.12)


# ------------------------------------------------------------------------------- windows with a curtain: rooms, not stock
@scene('BANK', deep=0.7)
def bank(w):
    """Mahogany to the elbow, a wire blind with nothing on it, a plant, one notice."""
    room(w, back='mahogany', high=0.7, bed='#8a8274', tile=check('#b0a898', '#8a8274', 2, mid=1), dark='#3a2e22')
    mesh = check('#2a3a34', '#3e5048', 64)
    g = grid(1, 1, lambda u, v: (u * WIDE, v * 0.46, 0 * u + 0.1))
    g.uv = g.uv * [6, 1]
    w.add(g, w.mat('#ffffff', 0.2, 0.4, tex=mesh))
    rail(w, 0.46, 0.1, '#d8a848', 0.014), rail(w, 0.43, 0.095, '#d8a848', 0.005)
    for i in range(4):
        x = 0.375 + i * 0.75
        w.add(cyl(0.012, 0.47, 12).at(x + 0.375, 0, 0.085), w.metal('#d8a848', 0.15)), w.add(ell(0.02, n=12).at(x + 0.375, 0.49, 0.085), w.metal('#d8a848', 0.12))
    for x in (0.5, 2.5):
        step(w, x, 0, 0.42, 0.24, 0.42, 0.24, wood(w, 'mahogany')), fern(w, x, 0.42, 0.42, 0.42, '#a8783a', 22)
    gl = w.metal('#c89a40', 0.2)
    for x in (1.0, 2.0):  # green-shaded lamps on the desks behind
        w.add(cyl(0.012, 0.3, 12).at(x, 0.55, 0.52), gl), w.add(lathe([(0.12, 0), (0.11, 0.04), (0.05, 0.085), (0.02, 0.09)], 30).at(x, 0.83, 0.52), w.mat('#1a6a3c', 1, 0.08, times=1.4))
    card(w, [('ROUBLES', 2, 'serif'), ('AT THE USUAL RATE', 1.1), ('ONE FOR ONE', 1.1, 'show', RED)], 1.5, 0.55, 0.3, 0.44, hang=1, ground='#f4f0e4', edge='#2a3a34')


@scene('veiled')
def veiled(w):
    """A window that keeps itself to itself: half a net, an aspidistra, a lamp."""
    room(w, back='walnut', high=0.8, bed='#6a4a34', dark='#3a2c1e')
    net(w, 0, 0.72, 0.1)
    for x in (0.5, 2.0):
        step(w, x, 0, 0.4, 0.2, 0.55, 0.2, wood(w, 'mahogany')), fern(w, x, 0.55, 0.4, 0.44, '#3a5a7a', 20)
    for x in (1.25, 2.75):
        w.add(lathe([(0.05, 0), (0.05, 0.02), (0.016, 0.04), (0.03, 0.14), (0.014, 0.28), (0.014, 0.28), (0.13, 0.28), (0.085, 0.45), (0.084, 0.45)], 32).at(x, 0.55, 0.4), w.mat('#d8a868', 0.3, 0.5, times=1.3))


@scene('PRIVATE HOTEL')
def hotel(w):
    room(w, back='#8a5a4a', high=1.31, bed='#6a4a34', panel=True, dark='#3a2c1e')
    net(w, 0, 0.6, 0.12)
    # Heavy curtains tied back.
    for x0, q in ((0.0, 1), (1.5, -1), (1.5, 1), (3.0, -1)):
        def fn(u, v, x0=x0, q=q):
            ww = 0.12 + 0.3 * np.abs(v - 0.42) ** 1.2 * 1.5
            return x0 + q * (u * ww), v * HIGH, 0.2 + 0.022 * np.sin(u * 2 * math.pi * 5)
        w.add(grid(80, 40, fn), w.mat('#7a2030', 0.25, 0.45))
        w.add(tube([(x0, 0.56, 0.17), (x0 + q * 0.13, 0.55, 0.165)], 0.012, 8), w.mat('#d8b050', 0.4, 0.3))
    for x in (0.75, 2.25):
        step(w, x, 0, 0.42, 0.2, 0.5, 0.2, wood(w, 'mahogany')), fern(w, x, 0.5, 0.42, 0.44, '#c8b890', 20)
        picture(w, x - 0.34, 0.72, 0.67, 0.24, 0.28, 0), picture(w, x + 0.34, 0.72, 0.67, 0.24, 0.28, 2)
    card(w, [('VACANCIES', 1.8, 'serif'), ('OFFICERS EXCEPTED', 1, 'show', RED)], 0.75, 0.13, 0.05, 0.42, aspect=0.42, ground='#f4f0e4')
    card(w, [('BATHS', 1.6, 'serif'), ('BY APPOINTMENT', 1)], 2.25, 0.13, 0.05, 0.36, aspect=0.46, ground='#f4f0e4')


def table(w, x, z, cloth, h=0.36, r=0.34):
    def fn(u, v):
        a = u * 2 * math.pi
        q = np.clip(v / 0.6, 0, 1)
        d = np.clip((v - 0.6) / 0.4, 0, 1)
        R = r * q + 0.035 * d * (1 + np.sin(a * 9))
        return x + np.cos(a) * R, h - 0.24 * d, z + np.sin(a) * R * 0.62
    g = grid(140, 20, fn)
    g.uv = (g.v[:, [0, 2]] - [x, z]) / 0.3
    w.add(g, w.mat('#ffffff', 0.05, tex=cloth))
    w.add(cyl(0.03, h - 0.01, 14).at(x, 0, z), wood(w, 'mahogany'))


@scene('TEA ROOMS')
def tearooms(w):
    room(w, back='#c8a890', high=1.31, bed='#c8b088', panel=False)
    rail(w, 1.18, 0.1)
    # A frill along the head, and looped nets at the ends.
    f = grid(500, 6, lambda u, v: (u * WIDE, 1.18 - v * (0.16 + 0.02 * np.cos(u * 2 * math.pi * 12)), 0.1 - 0.012 * np.sin(u * 2 * math.pi * 36)))
    f.uv = f.uv * [40, 3]
    w.add(f, w.mat('#ffffff', 0, tex=knit('#efe9da', size=64, rows=16, dark=0.88)))
    for i in range(3):
        x = 0.5 + i
        table(w, x, 0.5, check('#f0e8dc', ['#c8606a', '#5a8ab0', '#6a9a6a'][i], 8))
        teapot(w, x - 0.1, 0.36, 0.48, ['#a8483a', '#2a4a8a', '#3a7a5a'][i], 1.05)
        teacup(w, x + 0.14, 0.36, 0.42, '#a8483a'), teacup(w, x - 0.24, 0.36, 0.38, '#a8483a')
        flowers(w, x + 0.12, 0.36, 0.56, n=14, s=0.9)
        picture(w, x + 0.5, 0.62, 0.775, 0.34, 0.26, i, False)
    for i in range(6):
        x = 0.25 + i * 0.5
        h = 0.08 + 0.08 * (i % 2)
        cake_stand(w, x, 0, 0.17, 0.125, h)
        if i % 3 == 0:
            cake(w, x, h + 0.006, 0.17, 'sponge', 0.105)
        elif i % 3 == 1:
            for j in range(7):  # scones, in a heap
                a = j * 1.047
                rr = 0.066 if j < 6 else 0
                w.add(lathe([(0.026, 0), (0.03, 0.008), (0.031, 0.024), (0.022, 0.032), (0, 0.034)], 18, 0.03).at(x + rr * math.cos(a), h + (0.006 if j < 6 else 0.035), 0.17 + rr * math.sin(a)), w.mat('#d8a868', 0.2, 0.5, 0.3, 80, 0.4, 40))
        else:
            cake(w, x, h + 0.006, 0.17, 'choc', 0.105)
    card(w, [('CREAM TEAS', 1.8, 'show', '#7a2a3a'), ('2/9', 1.5), ('JAM FIRST', 1)], 1.02, 0.66, 0.2, 0.4, hang=1)
    card(w, [('ЧАЙ', 2, 'sans', RED), ('IT MEANS TEA', 1)], 2.5, 0.72, 0.2, 0.3, hang=1, ground='#f4f0e4')


def cafe_(w, alt):
    room(w, back='#a8b8a0' if not alt else '#c8b078', high=1.31, bed='#d8cca8', tile=check('#d8ccb0', '#8a3a2c', 4, mid=1), panel=False)
    net(w, 0.0, 0.34, 0.1, n=26)
    ch = w.metal('#dcdcda', 0.1)
    form = [w.mat(c, 0.9, 0.12) for c in ('#c8403a', '#d8b848', '#4a8a9a')]
    for i in range(3):
        x = 0.5 + i
        # A table, its sauce, salt and sugar, and chairs of bent tube.
        w.add(rbox(0.62, 0.03, 0.4, 0.014).at(x, 0.4, 0.48), form[(i + alt) % 3]), w.add(rbox(0.625, 0.018, 0.405, 0.009).at(x, 0.406, 0.48), ch)
        for q in (-1, 1):
            w.add(cyl(0.012, 0.4, 10).at(x + q * 0.26, 0, 0.4), ch)
            w.add(tube([(x + q * 0.42, 0.0, 0.6), (x + q * 0.42, 0.5, 0.62), (x + q * 0.42, 0.72, 0.66), (x + q * 0.2, 0.72, 0.7)], 0.009, 8), ch)
            w.add(rbox(0.24, 0.16, 0.02, 0.01).at(x + q * 0.33, 0.55, 0.69), form[(i + 1) % 3])
        bottle(w, x - 0.08, 0.43, 0.46, '#a81c14', 0.85, 1, None, label=None, cap='#f0e8d8'), bottle(w, x, 0.43, 0.46, '#4a2010', 0.85, 1, 'SAUCE')
        for q in (0, 1):
            w.add(lathe([(0.02, 0), (0.024, 0.01), (0.024, 0.05), (0.018, 0.06), (0.018, 0.06), (0.019, 0.075), (0, 0.082)], 18).at(x + 0.08 + q * 0.055, 0.43, 0.43), w.mat('#f0ece0', 1, 0.1))
        teacup(w, x + 0.2, 0.43, 0.4, '#4a8a4a', 1.1), teacup(w, x - 0.22, 0.43, 0.38, '#4a8a4a', 1.1)
        if alt:
            plate(w, x + 0.5, 0.66, 0.77, 0.13, '#4a8a4a', lean=4)
        else:
            picture(w, x + 0.5, 0.82, 0.775, 0.3, 0.24, i + 1, False)
    # The urn, and the board.
    u = 1.0 if not alt else 2.0
    w.add(lathe([(0.12, 0), (0.12, 0.03), (0.1, 0.04), (0.13, 0.1), (0.13, 0.34), (0.1, 0.39), (0.1, 0.39), (0.04, 0.42), (0.02, 0.46), (0, 0.465)], 36).at(u, 0.42, 0.6), ch)
    w.add(tube([(u, 0.52, 0.47), (u, 0.52, 0.41), (u, 0.48, 0.405)], 0.012, 10), w.metal('#d0a040', 0.15))
    im, d = paper(320, 400, '#26302a')
    d.rectangle([4, 4, 315, 395], outline='#8a5f35', width=12)
    menu = [('EGG', '9d'), ('EGG CHIPS', '1/9'), ('CHIPS EGG', '1/10'), ('TOAST', '4d'), ('TEA', '4d'), ('MORE TEA', '4d')] if not alt else [('SOUP', '10d'), ('PIE', '1/8'), ('PIE LOOK', '2d'), ('PRUNES', '8d'), ('CUSTARD', '3d'), ('COFFEE', '6d')]
    letters(d, 'TODAY' if not alt else 'AS TODAY', 160, 44, 46, 'serif', '#f0ead8', 270)
    for i, (a, b) in enumerate(menu):
        letters(d, a, 34, 96 + i * 48, 38, 'serif', '#e8e2d0', 190, 'lm'), letters(d, b, 288, 96 + i * 48, 38, 'serif', '#f0d078', 80, 'rm')
    w.add(box(0.4, 0.5, 0.012).at(rx=4).at(2.0 if not alt else 1.0, 0.56, 0.24), w.mat('#ffffff', 0.05, tex=im))
    for q in (-0.15, 0.15):
        w.add(tube([(q + (2.0 if not alt else 1.0), 1.05, 0.27), (q + (2.0 if not alt else 1.0), 1.31, 0.27)], 0.002, 5), w.mat('#c8b890'))
    for i in range(3):
        cake_stand(w, 0.3 + i * 1.2, 0, 0.26, 0.13, 0.36)
        buns(w, 0.3 + i * 1.2, 0.366, 0.26, 2, 2, ['cross', 'fancy', 'bun'][(i + alt) % 3], 0.08)
    card(w, [('OPEN', 2, 'sans', '#1c6a3a'), ('MORE OR LESS', 1)], 0.72 if not alt else 2.72, 0.78, 0.08, 0.3, hang=1, aspect=0.5, ground='#f4f0e4')


@scene('CAFE')
def cafe(w):
    cafe_(w, 0)


@scene('cafeAlt')
def cafe2(w):
    cafe_(w, 1)


@scene('RESTAURANT')
def restaurant(w):
    room(w, back='#6a2a2c', high=1.31, bed='#5a2a24', panel=True)
    net(w, 0, 0.3, 0.09)
    for i in range(3):
        x = 0.5 + i
        table(w, x, 0.46, paper(16, 16, '#f2ece0')[0], 0.42, 0.4)
        # Straw flask with a candle that has run, glasses, a plate, a folded napkin.
        w.add(lathe([(0.0, 0.0), (0.05, 0.0), (0.066, 0.03), (0.062, 0.08), (0.03, 0.12), (0.03, 0.12), (0.014, 0.15), (0.013, 0.22)], 28).at(x, 0.42, 0.46), w.mat('#1c3a20', 1, 0.06))
        w.add(lathe([(0.052, 0.0), (0.069, 0.03), (0.066, 0.075)], 28).at(x, 0.42, 0.46), w.mat('#c89a50', 0.1, 0.7, 0.6, 300))
        w.add(cyl(0.011, 0.12, 14).at(x, 0.63, 0.46), w.mat('#d8c8a8', 0.4)), w.add(ell(0.006, 0.016, 0.006, 8).at(x, 0.765, 0.46), w.mat('#ffd890', times=2.5))
        for q in (-1, 1):
            w.add(lathe([(0.0, 0.0), (0.034, 0.0), (0.032, 0.003), (0.004, 0.008), (0.004, 0.07), (0.03, 0.095), (0.036, 0.13), (0.031, 0.165)], 26).at(x + q * 0.12, 0.42, 0.44), w.glass('#f4faf8'))
            w.add(lathe([(0, 0.0), (0.075, 0.0), (0.105, 0.012), (0.104, 0.014), (0.07, 0.004), (0, 0.004)], 34).at(x + q * 0.24, 0.424, 0.4), w.mat('#f4f0e8', 1, 0.1))
            w.add(lathe([(0.03, 0), (0.0, 0.1)], 14).at(x + q * 0.24, 0.43, 0.4), w.mat('#b03a3a', 0.05))
        w.add(tube([(x + 0.5, 1.31, 0.45), (x + 0.5, 1.08, 0.45)], 0.004, 6), w.mat('#2a2420')), w.add(lathe([(0.15, 0), (0.13, 0.04), (0.04, 0.13), (0.02, 0.14)], 32).at(x + 0.5, 0.96, 0.45), w.mat('#d88a48', 0.4, 0.4, times=1.5))
        picture(w, x, 0.8, 0.775, 0.44, 0.3, [0, 2, 0][i])
    card(w, [('DINNERS 8/6', 1.6, 'serif'), ('SERVED WITH GRAVITY', 1, 'show', RED)], 1.0, 0.05, 0.05, 0.42, aspect=0.44, ground='#f4ece0')
    card(w, [('FRENCH SPOKEN', 1.4, 'serif'), ('ABOUT', 1, 'show', RED)], 2.5, 0.05, 0.05, 0.34, aspect=0.44, ground='#f4ece0')


@scene('HAIRDRESSER')
def hairdresser(w):
    room(w, back='#c8a8b0', high=1.31, bed='#e0d4d0', cloth=True, panel=False)
    net(w, 0.0, 0.26, 0.42)
    hairs = ['#5a2f1a', '#d8b060', '#1c1614', '#a84a24']
    for i in range(4):
        x = 0.375 + i * 0.75
        step(w, x, 0, 0.3, 0.26, 0.3 + 0.08 * (i % 2), 0.22, w.mat('#efe6e2', 0.6, 0.25))
        head(w, x, 0.3 + 0.08 * (i % 2), 0.3, s=1.25, hair=hairs[i], ry=[-16, 12, -8, 18][i])
        # The set: rolls of hair over the head and at the neck.
        m = w.mat(hairs[i], 0.8, 0.25, 0.25, 160)
        y0 = 0.3 + 0.08 * (i % 2)
        for k in range(12):
            a = -0.2 + k * 0.32
            w.add(ell(0.04, 0.034, 0.036, 12).at(x + 0.115 * math.cos(a), y0 + 0.335 + 0.095 * math.sin(a), 0.29 + 0.02 * (k % 2)), m)
        for q in (-1, 1):
            w.add(ell(0.036, 0.05, 0.04, 12).at(x + q * 0.112, y0 + 0.24, 0.31), m)
    ch = w.metal('#dcdcda', 0.1)
    for i in range(3):  # a dryer on its stand behind
        x = 0.75 + i * 0.95
        w.add(cyl(0.014, 0.95, 12).at(x, 0, 0.62), ch), w.add(ell(0.15, 0.16, 0.16, 24).at(x, 0.98, 0.58), w.mat('#d8e0dc', 1, 0.08)), w.add(ring(0.13, 0.014).at(rx=70).at(x, 0.885, 0.53), ch)
    for i in range(22):
        x = 0.07 + i * WIDE / 22
        if min(abs(x - 0.75), abs(x - 2.25)) < 0.2:  # the cards
            continue
        if i % 6 < 4:
            bottle(w, x, 0, 0.1, ['#d88a9a', '#8ab0a8', '#d8c078', '#5a2a10'][i % 4], 0.8, 1, None, cap='#e8d8a8', prof=SQUARE if i % 2 else None)
        else:
            w.add(cyl(0.014, 0.07, 12, False).at(rz=90).at(x + 0.03, 0.016, 0.08), w.mat('#d86a7a', 0.3)), w.add(rbox(0.16, 0.012, 0.03, 0.005).at(ry=10).at(x + 0.02, 0, 0.14), w.mat('#6a3a1a', 1, 0.1))
    card(w, [('SHAMPOO AND SET', 1.4, 'serif'), ('7/6', 1.5, 'show', '#a83a5a')], 0.75, 0.0, 0.06, 0.3, aspect=0.6, ink='#5a2a3a', edge='#a83a5a')
    card(w, [('THE MOSCOW BOB', 1.4, 'serif'), ('EVERYBODY IS HAVING IT', 1, 'show', '#a83a5a')], 2.25, 0.0, 0.06, 0.36, aspect=0.5, ink='#5a2a3a', edge='#a83a5a')


# ----------------------------------------------------------------------------------------------- offices, works, services
def tiled(w, a='#eceae0', line='#a8aaa4', band='#2c5a48', at=82):
    im, d = paper(320, 160, a)
    for i in range(9):
        d.line([(i * 40, 0), (i * 40, 160)], fill=line, width=3)
    for j in range(5):
        d.line([(0, j * 40), (320, j * 40)], fill=line, width=3)
    d.rectangle([0, at, 320, at + 36], fill=band)
    g = grid(1, 1, lambda u, v: (u * WIDE, v * HIGH, 0 * u + w.deep - 0.012))
    g.uv = g.uv * [WIDE / 1.2, HIGH / 0.6]
    w.add(g, w.mat('#ffffff', 1, 0.1, tex=im))


@scene('FISH AND CHIPS')
def chippy(w):
    room(w, back='white', high=1.31, bed='#c8d0cc', ceil='#e6e4dc', panel=False)
    tiled(w, '#e8e6da', '#a8b0a8', '#2a6a7a', 2)
    st, col = w.metal('#d8dad8', 0.16), w.mat('#3a8a9a', 1, 0.1)
    # The range: enamel and steel, its pans under a hood.
    w.add(rbox(2.94, 0.5, 0.4, 0.03).at(1.5, 0, 0.56), col)
    for y in (0.08, 0.2, 0.32):
        w.add(box(2.95, 0.014, 0.41).at(1.5, y, 0.56), st)
    w.add(rbox(2.98, 0.035, 0.46, 0.012).at(1.5, 0.5, 0.55), st)
    chip = [w.mat(c, 0.5, 0.35) for c in ('#e0b050', '#d89a38', '#e8c468')]
    for i in range(3):
        x = 0.5 + i
        w.add(rbox(0.8, 0.26, 0.04, 0.01).at(x, 0.535, 0.44), w.glass('#e8f4f2'))
        w.add(box(0.8, 0.006, 0.3).at(x, 0.78, 0.55), st)
        for j in range(170 if i != 1 else 0):
            w.add(box(0.011, 0.011, w.r.uniform(0.05, 0.085)).at(ry=w.r.uniform(0, 180), rx=w.r.uniform(-28, 28)).at(x + w.r.uniform(-0.36, 0.36), 0.545 + w.r.uniform(0, 0.09), 0.56 + w.r.uniform(-0.1, 0.1)), chip[j % 3])
        if i == 1:
            for j in range(8):
                w.add(lump(0.12, 0.028, 0.05, j, 0.3).at(ry=w.r.uniform(60, 100), rx=-24).at(x - 0.34 + j * 0.097, 0.58, 0.55), w.mat('#c88a34', 0.5, 0.35, 0.9, 90, 0.4, 40))
    w.add(grid(1, 1, lambda u, v: (u * WIDE, 1.31 - v * 0.2, 0.7 - v * 0.24)), st), w.add(box(WIDE, 0.05, 0.02).at(1.5, 1.06, 0.46), col)
    # Vinegar, salt, a jar of eggs, pickles; newspapers to wrap in.
    for i in range(7):
        x = 0.22 + i * 0.43
        k = i % 3
        if k == 0:
            jar(w, x, 0, 0.18, ['#efe0c0', '#e8d4a8'], 1.25, 'EGGS', level=0.75, big=0.028, n=26)
        elif k == 1:
            bottle(w, x - 0.05, 0, 0.16, '#5a2c0c', 1.05, 1, None, label=None, cap='#efe6d0'), w.add(lathe([(0.026, 0), (0.03, 0.01), (0.026, 0.11), (0.026, 0.11), (0.028, 0.135), (0, 0.15)], 20).at(x + 0.06, 0, 0.16), w.mat('#e8e4d8', 1, 0.12))
        else:
            for j in range(9):
                w.add(box(0.34, 0.006, 0.25).at(ry=w.r.uniform(-7, 7)).at(x, j * 0.007, 0.17), w.mat('#ffffff', 0, tex=newspaper(w, 'NOTHING HAS HAPPENED', 1)) if j == 8 else w.mat('#dcd6c4'))
    im, d = paper(300, 340, '#20282a')
    d.rectangle([4, 4, 295, 335], outline='#8a5f35', width=10)
    for i, (a, b) in enumerate((('COD', '1/4'), ('PLAICE', '1/7'), ('CHIPS', '4d'), ('SCRAPS', 'FREE'), ('GULLS', 'NO'))):
        letters(d, a, 30, 54 + i * 60, 46, 'serif', '#f0ead8', 170, 'lm'), letters(d, b, 272, 54 + i * 60, 46, 'serif', '#f0d078', 90, 'rm')
    w.add(box(0.42, 0.476, 0.012).at(rx=4).at(1.0, 0.7, 0.26), w.mat('#ffffff', 0.05, tex=im))
    for q in (0.86, 1.14):
        w.add(tube([(q, 1.16, 0.3), (q, 1.31, 0.3)], 0.002, 5), w.mat('#c8b890'))
    card(w, [('FRYING TONIGHT', 1.5, 'serif', RED), ('SUBJECT TO COD', 1)], 2.25, 0.86, 0.26, 0.44, hang=1, aspect=0.44, ground='#f4f0e4')


@scene('LAUNDERETTE')
def launderette(w):
    room(w, back='#a8c0c4', high=1.31, bed='#c8ccc8', tile=check('#d8dcd8', '#6a8a90', 4, mid=1), panel=False)
    en, ch = w.mat('#eceeea', 1, 0.1), w.metal('#d8dad8', 0.12)
    for i in range(5):
        x = 0.3 + i * 0.6
        w.add(rbox(0.56, 0.9, 0.3, 0.025).at(x, 0, 0.64), en)
        w.add(ring(0.165, 0.022, 44, 12).at(x, 0.42, 0.485), ch)
        cl = [['#a83a34', '#e8e0d0', '#3a5a8a'], ['#e8e0d0', '#d8d0c0', '#c8b8a0'], ['#d88a9a', '#5a8a6a', '#e8e0d0'], ['#2a3a5a', '#5a5a50', '#8a3a2a'], ['#e0c050', '#e8e0d0', '#4a7a8a']][i]
        w.add(cyl(0.16, 0.01, 40).at(rx=-90).at(x, 0.42, 0.5), w.mat('#2a3234', times=0.8))
        for j in range(7):
            a = j * 0.9
            w.add(lump(0.065, 0.045, 0.02, j + i * 9, 0.4, 14).at(rz=j * 47).at(x + 0.085 * math.cos(a), 0.4 + 0.075 * math.sin(a), 0.487), w.mat(cl[j % 3], 0.05, 0.8, 0.3, 40))
        g = grid(20, 20, lambda u, v: ((u - 0.5) * 0.3, (v - 0.5) * 0.3, -0.05 * np.cos((u - 0.5) * 3) * np.cos((v - 0.5) * 3)))
        r2 = (g.v[:, 0] ** 2 + g.v[:, 1] ** 2)[g.f].max(1) < 0.152 ** 2
        g.f = g.f[r2]
        w.add(g.at(x, 0.42, 0.49), w.glass('#e4f0f2'))
        w.add(rbox(0.5, 0.12, 0.02, 0.01).at(x, 0.72, 0.482), w.mat('#5a8a94', 0.8, 0.2))
        for q in (0, 1):
            w.add(cyl(0.024, 0.02, 20).at(rx=-90).at(x + 0.12 + q * 0.075, 0.78, 0.475), ch)
        w.add(box(0.12, 0.05, 0.006).at(x - 0.14, 0.755, 0.47), w.mat('#1c2224', 1, 0.08))
    for i in range(6):
        packet(w, 0.25 + i * 0.5, 0.9, 0.62, 0.17, 0.23, 0.07, ['#2a5a9a', '#c83a2a', '#e0b030'][i % 3], ['SUDS', 'SOAP', 'SODA'][i % 3], style=i % 3, ry=w.r.uniform(-12, 12))
    # A bench, a basket, a pile folded by somebody careful.
    b = wood(w, 'pine')
    for q in range(3):
        w.add(rbox(2.7, 0.02, 0.055, 0.006).at(1.5, 0.2, 0.2 + q * 0.065), b)
    for x in (0.3, 1.5, 2.7):
        w.add(rbox(0.04, 0.2, 0.18, 0.006).at(x, 0, 0.265), b)
    wk = w.mat('#c89a58', 0.1, 0.7, 0.9, 160)
    for x in (0.75, 2.2):
        w.add(lathe([(0.14, 0), (0.2, 0.17), (0.2, 0.17), (0.208, 0.18), (0.2, 0.19), (0.19, 0.17), (0.13, 0.01)], 40).bend(lambda v: v * [1, 1, 0.55]).at(x, 0.22, 0.25), wk)
        for j in range(8):
            w.add(lump(0.08, 0.045, 0.05, j + int(x * 10), 0.4, 14).at(x + 0.13 * math.cos(j * 0.8), 0.405, 0.25 + 0.05 * math.sin(j * 0.8)), w.mat(['#e8e2d4', '#a83a34', '#3a5a8a', '#e0c050'][j % 4], 0.05, 0.8, 0.3, 40))
    for j in range(6):
        w.add(rbox(0.27, 0.03, 0.18, 0.013).at(ry=w.r.uniform(-4, 4)).at(1.48, 0.22 + j * 0.031, 0.25), w.mat('#ffffff', 0.05, tex=[weave('#efe9da', '#a8c0cc', 24), check('#efe9da', '#c86a6a', 12)][j % 2]))
    card(w, [('A WASH 2/6', 1.6, 'serif'), ('SOCKS RETURNED', 1), ('IN PAIRS, OFTEN', 1, 'show', RED)], 1.2, 0.86, 0.2, 0.42, hang=1, ground='#f4f4ee', edge='#2a5a7a')
    card(w, [('NO DYEING', 1.4, 'serif'), ('NOT EVEN RED', 1, 'show', RED)], 2.4, 0.9, 0.2, 0.34, hang=1, aspect=0.46, ground='#f4f4ee', edge='#2a5a7a')


@scene('NEWSPAPER OFFICE')
def paperoffice(w):
    room(w, back='oak', high=1.31, bed='#8a7250', panel=False)
    for i in range(7):  # last week's pages pinned up
        im = newspaper(w, HEADLINES[i % 6], i)
        w.add(box(0.37, 0.5, 0.004).at(0.215 + i * 0.4286, 0.68, 0.775), w.mat('#ffffff', 0, tex=im))
        for q in (-0.16, 0.16):
            w.add(ell(0.008).at(0.215 + i * 0.4286 + q, 1.16, 0.768), w.metal('#d8b040', 0.2))
    ik = w.mat('#16181a', 0.8, 0.25)
    for x in (0.55, 2.4):  # a typewriter with a sheet in it
        w.add(rbox(0.4, 0.09, 0.34, 0.03).at(x, 0.16, 0.36), ik), w.add(rbox(0.34, 0.12, 0.14, 0.03).at(x, 0.22, 0.44), ik)
        w.add(cyl(0.024, 0.46, 20).at(rz=90).at(x + 0.23, 0.36, 0.46), ik)
        sheet, d = paper(120, 150, '#f4f0e4')
        for q in range(11):
            d.line([(14, 20 + q * 11), (w.r.integers(70, 108), 20 + q * 11)], fill='#4a4a4a', width=3)
        w.add(grid(6, 10, lambda u, v: ((u - 0.5) * 0.24, 0.3 * v, 0.05 * v ** 2)).at(x, 0.35, 0.44), w.mat('#ffffff', 0, tex=sheet))
        for a in range(4):
            for b in range(10):
                w.add(cyl(0.012, 0.012, 14).at(x - 0.15 + b * 0.033 + 0.008 * (a % 2), 0.25 + a * 0.012 - 0.02, 0.215 + a * 0.032), w.mat('#e8e4d4', 0.8) if b % 9 else ik)
        step(w, x, 0, 0.38, 0.56, 0.16, 0.42, wood(w, 'oak'))
    for i in range(4):  # bundles tied with string
        x = 1.05 + (i % 2) * 0.5 + 0.0 * i
        y = 0.16 * (i // 2)
        for j in range(9):
            w.add(box(0.4, 0.015, 0.3).at(ry=w.r.uniform(-3, 3)).at(x + 0.17, y + j * 0.0165, 0.36), w.mat(['#e4deca', '#d8d2be'][j % 2]))
        w.add(box(0.012, 0.155, 0.31).at(x + 0.17, y, 0.36), w.mat('#b08a50')), w.add(box(0.41, 0.155, 0.01).at(x + 0.17, y, 0.36), w.mat('#b08a50'))
    f, d = paper(200, 140, '#8a8a82')
    for i, x in enumerate((0.2, 0.62, 1.05, 1.95, 2.38, 2.8)):  # photographs, for sale to those in them
        f, d = paper(200, 140, ['#a8a8a0', '#c0c0b8', '#989890'][i % 3])
        d.rectangle([0, 90, 200, 140], fill='#5a5a54')
        for q in range(5):
            k = 30 + q * 34 + (i * 7) % 11
            d.ellipse([k - 9, 44, k + 9, 66], fill='#dcdcd4'), d.rectangle([k - 13, 66, k + 13, 120], fill=['#2a2a28', '#6a6a64', '#ecece4'][(q + i) % 3])
        d.rectangle([0, 0, 199, 139], outline='#f4f4ee', width=8)
        w.add(box(0.27, 0.19, 0.004).at(rx=40).at(x, 0.005, 0.07), w.mat('#ffffff', 0.9, 0.1, tex=f))
    card(w, [('SMALL ADS', 1.7, 'serif'), ('LARGE REGRETS', 1, 'show', RED)], 1.5, 0.02, 0.09, 0.38, aspect=0.5)
    card(w, [('ALL THE NEWS', 1.6, 'serif'), ('THAT WAS APPROVED', 1.1, 'show', RED)], 1.5, 0.62, 0.5, 0.56, hang=1, aspect=0.4)


@scene('VARIETY STORE')
def variety(w):
    room(w, back='#c83a2e', high=0.5, bed='#e8dcc0', panel=False, dark='#3a2c20')
    shelf(w, 0.42, 0.56, 0.3, glass=False, mat=wood(w, 'white')), shelf(w, 0.82, 0.62, 0.26, glass=False, mat=wood(w, 'white'))
    pl = lambda c: w.mat(c, 1, 0.12)
    C = ['#d83a2a', '#e8b830', '#2a6ab0', '#3a9a5a', '#e8884a', '#efe6d4']
    for i in range(10):
        x = 0.15 + i * 0.3
        c = C[(i * 5) % 6]
        if i % 3 == 0:  # nests of bowls
            for j in range(4):
                w.add(lathe([(0.05, 0), (0.06, 0.005), (0.115 - j * 0.004, 0.09), (0.12 - j * 0.004, 0.092), (0.11 - j * 0.004, 0.088), (0.05, 0.008)], 30).at(x, 0.42 + j * 0.03, 0.55), pl(C[(i + j) % 6]))
        elif i % 3 == 1:  # a doll in a frock
            w.add(lathe([(0.1, 0), (0.09, 0.02), (0.035, 0.13), (0.045, 0.19), (0.02, 0.21)], 26, 0.05).at(x, 0.42, 0.54), w.mat('#ffffff', 0.05, tex=PRINTS[i % 8]))
            w.add(ell(0.042, 0.047, 0.042).at(x, 0.665, 0.54), w.mat('#e8c0a0', 0.8, 0.2)), w.add(ell(0.05, 0.046, 0.046).at(x, 0.682, 0.555), w.mat(['#c89a40', '#4a2a18', '#8a3a1c'][i // 3 % 3], 0.3, 0.5, 0.5, 200))
            for q in (-1, 1):
                w.add(ell(0.006).at(x + q * 0.015, 0.67, 0.5), w.mat('#1c1c30', 1, 0.05))
        else:  # brushes and dustpans
            w.add(rbox(0.2, 0.03, 0.06, 0.012).at(rz=80).at(x, 0.52, 0.54), pl(c)), w.add(rbox(0.19, 0.04, 0.045, 0.01).at(rz=80).at(x + 0.035, 0.52, 0.54), w.mat('#e8d8a8', 0, 0.9, 1, 400))
        j = (i * 7) % 4
        if j == 0:
            w.add(ell(0.11, n=22).at(x, 0.93, 0.6), w.mat('#ffffff', 1, 0.08, tex=weave(C[i % 6], '#f4ecd8', 8)))
        elif j == 1:
            bucket(w, x, 0.82, 0.6, 0.8, '#d8dad8')
        elif j == 2:
            for q in range(3):
                packet(w, x - 0.07 + q * 0.07, 0.82, 0.6, 0.066, 0.2 - 0.03 * q, 0.05, C[(i + q) % 6], ['PEGS', 'GLUE', 'PINS'][q], style=q)
        else:
            teapot(w, x, 0.82, 0.6, 'brown', 0.9)
    # On the bed: divided trays, each with its heap and its price.
    for i in range(8):
        x = 0.1875 + i * 0.375
        w.add(box(0.36, 0.1, 0.006).at(x, 0, 0.06), w.mat('#efe6d0', 0.6)), w.add(box(0.36, 0.17, 0.006).at(x, 0, 0.4), w.mat('#efe6d0', 0.6)), w.add(box(0.006, 0.13, 0.34).at(x - 0.1875, 0, 0.23), w.mat('#efe6d0', 0.6))
        ms = [pl(C[(i + q) % 6]) for q in range(3)]
        for q in range(46):
            a, b = w.r.uniform(-0.16, 0.16), w.r.uniform(0.09, 0.37)
            y = 0.06 + 0.1 * b + 0.03 * w.r.uniform()
            k = i % 4
            m = [ell(0.026, n=9), rbox(0.05, 0.026, 0.034, 0.008, 2).at(ry=w.r.uniform(0, 90), rz=w.r.uniform(-30, 30)), cyl(0.012, 0.075, 10).at(rz=90, ry=w.r.uniform(0, 180)), ring(0.03, 0.009, 18, 6).at(rx=w.r.uniform(20, 90), ry=w.r.uniform(0, 90))][k]
            w.add(m.at(x + a, y, b), ms[q % 3])
        tk(w, ['6d', '1/-', '3d', '9d', '2/6', '6d', '4d', '1/3'][i], x, 0.01, 0.045, 0.12, lean=4)
    card(w, [('EVERYTHING 6d', 1.8, 'serif', RED), ('EXCEPT WHERE SHOWN', 1)], 0.95, 0.62, 0.3, 0.5, hang=1, aspect=0.44)
    card(w, [('BUCKETS', 1.6, 'serif', '#24508a'), ('SPADES ON FRIDAY', 1)], 2.35, 0.62, 0.3, 0.42, hang=1, aspect=0.46, edge='#24508a')


@scene('MOTOR ENGINEERS')
def motor(w):
    room(w, back='#5a6a72', high=1.31, bed='#8a8a84', panel=False)
    rub = w.mat('#17181a', 0.5, 0.45, 0.1, 60)
    ch = w.metal('#d4d6d6', 0.12)

    def tyre(x, y, z, r=0.27, face=True, rx=0):
        m = lathe([(0.62, -0.17), (0.8, -0.22), (0.95, -0.2), (1.0, -0.13), (1.0, 0.13), (0.95, 0.2), (0.8, 0.22), (0.62, 0.17)], 48)
        a = np.arctan2(m.v[:, 2], m.v[:, 0])
        k = np.hypot(m.v[:, 0], m.v[:, 2]) > 0.97
        m.v[k] *= (1 - 0.014 * (np.sin(a[k] * 60) > 0))[:, None]
        w.add(m.at(s=r, rx=90 if face else 0).at(x, y, z), rub)
        if face:
            w.add(lathe([(0, 0.05), (0.2, 0.06), (0.24, 0.0), (0.5, -0.02), (0.6, 0.08), (0.64, 0.1)], 36).at(s=r, rx=-90).at(x, y, z), ch)
    for x in (0.36, 1.04):
        tyre(x, 0.3, 0.6, 0.3)
    for j in range(4):
        tyre(1.72, 0.06 + j * 0.115, 0.52, 0.27, False)
    # Plugs on a board, belts on nails, cans stacked, a battery, a lamp, spanners.
    w.add(box(1.2, 0.5, 0.02).at(0.7, 0.74, 0.77), wood(w, 'pine', 0.2))
    for i in range(10):
        for j in range(3):
            x, y = 0.18 + i * 0.115, 0.8 + j * 0.15
            w.add(cyl(0.013, 0.05, 14).at(x, y + 0.03, 0.74), w.mat('#f2eee2', 1, 0.1)), w.add(cyl(0.016, 0.018, 6).at(x, y + 0.014, 0.74), ch), w.add(cyl(0.009, 0.02, 10).at(x, y - 0.004, 0.74), ch), w.add(cyl(0.005, 0.014, 8).at(x, y + 0.08, 0.74), ch)
    for i in range(5):
        x = 1.6 + i * 0.13
        w.add(tube([(x + 0.045 * math.cos(a), 0.98 + 0.2 * math.sin(a), 0.75) for a in np.linspace(0, 2 * math.pi, 40)], 0.008, 6), rub)
    pyramid(w, 2.5, 0, 0.42, 5, lambda a, b, q: tin(w, a, b, q, 0.058, 0.15, '#2a5a3a', 'OIL', band='#e8c040'), 0.058, 0.15)
    for x in (0.7, 2.05):
        w.add(rbox(0.3, 0.17, 0.17, 0.008).at(x, 0, 0.2), w.mat('#141416', 0.7, 0.25))
        for j in range(6):
            w.add(cyl(0.013, 0.015, 14).at(x - 0.11 + j * 0.044, 0.17, 0.2), w.mat('#c83a2a', 0.8))
        for q in (-1, 1):
            w.add(cyl(0.012, 0.035, 12).at(x + q * 0.12, 0.17, 0.15), w.metal('#a8a8a8', 0.35))
    for x in (0.24, 1.3, 2.86):
        w.add(lathe([(0.0, 0.06), (0.05, 0.05), (0.09, 0.02), (0.095, 0.0)], 32).at(rx=90).at(x, 0.1, 0.18), ch), w.add(ell(0.09, 0.09, 0.025).at(x, 0.1, 0.17), w.glass('#eef6f8')), w.add(ring(0.095, 0.008).at(x, 0.1, 0.17), ch)
    for j in range(7):
        w.add(puff([(0.42, 0.18), (0.44, 0.84), (0.3, 0.92), (0.38, 1.0, 1), (0.5, 0.92), (0.62, 1.0, 1), (0.7, 0.92), (0.56, 0.84), (0.58, 0.18), (0.68, 0.06), (0.5, 0.0), (0.32, 0.06)], 0.13 + j * 0.018, 0.006, curve=False).at(rx=75).at(1.36 + j * 0.055, 0.012, 0.05), ch)
    card(w, [('REPAIRS WHILE', 1.3, 'serif'), ('YOU WAIT, TUESDAY', 1.1), ('BRING A BOOK', 1, 'show', RED)], 1.0, 0.0, 0.1, 0.36, edge='#24508a')
    card(w, [('LEFT-HAND DRIVE', 1.3, 'serif'), ('CONVERTED, EVENTUALLY', 1, 'show', RED)], 2.25, 0.96, 0.3, 0.44, hang=1, aspect=0.44, edge='#24508a')


def poster(w, k, ww=300, h=420):
    """A travel bill in flat inks."""
    sky, sea = [('#e8b870', '#c8603a'), ('#a8c8d0', '#1c5a7a'), ('#e8d8a8', '#3a7a6a'), ('#d88a6a', '#4a2a4a'), ('#c8d4c0', '#3a5a3a')][k % 5]
    im, d = paper(ww, h, sky)
    if k % 5 == 0:
        d.ellipse([170, 60, 250, 140], fill='#f4e4b8'), d.rectangle([0, 230, ww, 330], fill=sea), d.polygon([(40, 250), (250, 250), (220, 290), (80, 290)], fill='#f0ead8'), d.rectangle([110, 210, 180, 250], fill='#f0ead8'), d.rectangle([130, 170, 150, 212], fill='#a8231c')
    elif k % 5 == 1:
        d.polygon([(0, 260), (90, 90), (170, 220), (230, 130), (300, 250), (300, 330), (0, 330)], fill='#5a7a8a'), d.polygon([(60, 148), (90, 90), (122, 142), (94, 132)], fill='#f4f2ea'), d.rectangle([0, 290, 300, 330], fill=sea)
    elif k % 5 == 2:
        d.rectangle([0, 250, 300, 330], fill=sea), d.rectangle([30, 180, 270, 252], fill='#2f5a3a')
        for i in range(5):
            d.rectangle([46 + i * 44, 194, 78 + i * 44, 222], fill='#f0e4b8')
    elif k % 5 == 3:
        # SailSim: London by train (windowWords.json 'today'), not Gull Britannia's domes: a river, a bridge and a clock tower.
        d.rectangle([0, 270, 300, 330], fill='#3a4a6a')
        for i in range(6):
            d.rectangle([10 + i * 48, 200 + 14 * (i % 3), 50 + i * 48, 272], fill='#6a3a3a')
        d.rectangle([196, 92, 236, 272], fill='#c8a870'), d.polygon([(192, 94), (216, 40), (240, 94)], fill='#4a5a4a')
        d.ellipse([202, 104, 230, 132], fill='#f4ead0'), d.rectangle([0, 252, 300, 262], fill='#2a2a3a')
    else:
        d.ellipse([-60, 190, 200, 420], fill='#5a8a4a'), d.ellipse([120, 220, 400, 440], fill='#3a6a3a'), d.rectangle([190, 176, 230, 232], fill='#efe6d0'), d.polygon([(182, 178), (210, 140), (238, 178)], fill='#a83a2a')
    d.rectangle([0, 330, ww, h], fill='#f2ead4')
    a, b = [('PAIGNTON', 'NOW ABROAD'), ('TOTNES', 'THE HEIGHTS'), ('THE 9.40', 'IT GOES'), ('MOSCOW', 'BY COACH'), ('DITTISHAM', 'PERMIT NEEDED')][k % 5]
    letters(d, a, ww / 2, 356, 46, 'sans', '#7a1c18', ww * 0.86), letters(d, b, ww / 2, 396, 28, 'sans', '#2a2a2a', ww * 0.8)
    return im


@scene('TRAVEL AGENT')
def travel(w):
    room(w, back='#2a5a6a', high=1.31, bed='#c8b890', panel=False)
    for i in range(5):
        w.add(box(0.5, 0.7, 0.006).at(rx=3).at(0.3 + i * 0.6, 0.52, 0.74), w.mat('#ffffff', 0.3, 0.4, tex=poster(w, i)))
    # A liner in a case of air, a globe, a model of the coach, folders like roof tiles.
    wh, rd = w.mat('#f0ece0', 0.8, 0.2), w.mat('#a8231c', 0.8, 0.2)

    def hull(u, v):
        x = (u - 0.5) * 1.1
        k = np.clip(1 - np.abs(u - 0.5) * 2, 0, 1) ** 0.45
        a = (v - 0.5) * math.pi
        return 1.5 + x, 0.16 + 0.13 - 0.12 * np.cos(a) + 0.02 * np.abs(u - 0.5) * 2, 0.42 + np.sin(a) * 0.075 * k
    w.add(grid(50, 14, hull), w.mat('#1c2a3a', 0.8, 0.2)), w.add(rbox(1.0, 0.012, 0.13, 0.005).at(1.5, 0.285, 0.42), wh)
    for j, (l, z) in enumerate(((0.72, 0.1), (0.6, 0.085), (0.44, 0.07))):
        w.add(rbox(l, 0.036, z, 0.006).at(1.48, 0.297 + j * 0.036, 0.42), wh)
        for q in range(int(l / 0.03)):
            w.add(box(0.012, 0.012, 0.001).at(1.48 - l / 2 + 0.02 + q * 0.03, 0.309 + j * 0.036, 0.42 - z / 2 - 0.001), w.mat('#1c2a3a'))
    for q in (-0.12, 0.08):
        w.add(cyl(0.036, 0.12, 24).at(rz=5).at(1.48 + q, 0.4, 0.42), rd), w.add(cyl(0.037, 0.026, 24).at(rz=5).at(1.472 + q, 0.495, 0.42), w.mat('#141414', 0.6))
    for q in (-0.42, 0.4):
        w.add(cyl(0.004, 0.32, 8).at(1.5 + q, 0.29, 0.42), wh)
    step(w, 1.5, 0, 0.42, 1.0, 0.16, 0.2, wood(w, 'mahogany'))
    for x in (0.42, 2.6):
        im, d = paper(400, 200, '#4a8aa8')
        for q in range(26):
            a, b, s = w.r.uniform(0, 400), w.r.uniform(30, 170), w.r.uniform(8, 30)
            d.ellipse([a - s, b - s * 0.7, a + s, b + s * 0.7], fill=['#c8b060', '#6a8a4a', '#a83a30'][q % 3])
        w.add(ell(0.15, n=26).at(rz=-20).at(x, 0.27, 0.4), w.mat('#ffffff', 0.9, 0.12, tex=im)), w.add(ring(0.165, 0.006, 44).at(x, 0.27, 0.4), w.metal('#d0a040', 0.15)), w.add(lathe([(0.09, 0), (0.09, 0.015), (0.02, 0.04), (0.016, 0.11)], 26).at(x, 0, 0.4), wood(w, 'mahogany'))
    for i in range(18):
        x = 0.08 + i * WIDE / 18
        im, d = paper(110, 200, ['#c8402e', '#e8b838', '#2a6a9a', '#3a8a5a', '#d8763a'][(i // 3) % 5])
        d.rectangle([10, 90, 100, 180], fill='#f0e6cc'), letters(d, ['COACHES', 'FERRIES', 'TRAINS', 'WALKS', 'TOURS'][(i // 3) % 5], 55, 44, 30, 'sans', '#f8f2e0', 96), d.ellipse([30, 108, 80, 158], fill=['#2a6a9a', '#c8402e', '#6a8a4a'][i % 3])
        w.add(box(0.12, 0.215, 0.006).at(rx=34, ry=w.r.uniform(-7, 7)).at(x, 0.005, 0.09 + 0.012 * (i % 2)), w.mat('#ffffff', 0.7, 0.2, tex=im))
    card(w, [('WEYMOUTH', 1.8, 'serif', RED), ('14 DAYS, 11 STAMPS', 1.1)], 0.9, 0.36, 0.22, 0.44, hang=1, aspect=0.46)
    card(w, [('SINGLES ONLY', 1.6, 'serif'), ('RETURNS DISCUSSED', 1, 'show', RED)], 2.12, 0.36, 0.22, 0.44, hang=1, aspect=0.46)


@scene('shut')
def shut(w):
    """The blind is down: holland on a roller, creased, its cord and acorn, a card, flies."""
    im, d = paper(600, 280, '#cdbd94')
    a = np.asarray(im, float)
    y, x = np.mgrid[0:280, 0:600]
    n = sum(np.sin(x * f + ph) * k for f, ph, k in ((0.031, 1, 3), (0.0943, 4, 2), (0.211, 2, 1.2))) + 2.5 * np.sin(y * 0.09 + np.sin(x * 0.02) * 2)
    st = -14 * np.exp(-((x - 430) / 60.0) ** 2 - ((y - 40) / 50.0) ** 2) - 10 * np.exp(-((x - 120) / 40.0) ** 2 - ((y - 10) / 90.0) ** 2)
    im = Image.fromarray(np.clip(a + (n + st)[..., None], 0, 255).astype(np.uint8))
    w.add(grid(1, 1, lambda u, v: (u * WIDE, 0 * u, v * w.deep)), w.mat('#6a5038', 0.3, 0.5, mottle=0.4))
    w.add(grid(300, 30, lambda u, v: (u * WIDE, 0.1 + v * 1.21, 0.13 + 0.005 * np.sin(u * 40 + 2 * np.sin(v * 5)) * (1 - v) + 0.003 * np.sin(u * 90))), w.mat('#ffffff', 0.02, tex=im))
    w.add(rbox(3.01, 0.03, 0.016, 0.005).at(1.5, 0.085, 0.13), wood(w, 'pine'))
    w.add(grid(1, 1, lambda u, v: (u * WIDE, 0 * u + HIGH + 0.0005, v * 0.8)), w.mat('#d9d4c4')), w.add(box(WIDE, HIGH, 0.01).at(1.5, 0, w.deep), w.mat('#2a2118'))
    w.add(tube([(1.5, 0.09, 0.118), (1.5, 0.04, 0.115)], 0.003, 6), w.mat('#d8cca8')), w.add(ell(0.013, 0.02, 0.013).at(1.5, 0.028, 0.115), wood(w, 'oak'))
    for i in range(9):
        w.add(ell(0.006, 0.003, 0.004, 6).at(ry=w.r.uniform(0, 180)).at(w.r.uniform(0, 3), 0.004, w.r.uniform(0.02, 0.1)), w.mat('#141414', 0.6))
    card(w, [('CLOSED', 1.9, 'serif', RED), ('UNTIL OPEN', 1.1)], 1.05, 0.5, 0.06, 0.44, hang=1, aspect=0.5)
    im = newspaper(w, 'NOTHING HAS HAPPENED', 0)
    w.add(box(0.27, 0.36, 0.006).at(rx=84, ry=24).at(2.4, 0.012, 0.06), w.mat('#ffffff', 0, tex=im))


HOUSES = [('SEA VIEW', '£2,400'), ('VERY NEAR SEA', '£1,900'), ('IN SEA AT TIMES', '£600'), ('COTTAGE', '£1,250'), ('VILLA', '£4,100'), ('SHED', '£90'), ('ROOMS', '£3 WK'), ('MILL, NO WHEEL', '£1,700')]


@scene('ESTATE AGENT')
def estate(w):
    room(w, back='green', high=1.31, bed='#a88a60', panel=False)
    def bill(i):
        a, b = HOUSES[i % 8]
        im, d = paper(240, 300, '#f2ecd8')
        d.rectangle([14, 14, 226, 150], fill=['#a8bcc4', '#c0c8c0', '#b8b0a0'][i % 3]), d.rectangle([14, 116, 226, 150], fill=['#5a7a4a', '#4a6a7a'][i % 2])
        x, ww, h = 60 + (i * 17) % 40, 70 + (i * 23) % 40, 44 + (i * 11) % 22
        d.rectangle([x, 126 - h, x + ww, 128], fill=['#e8dcc4', '#c86a4a', '#d8d4cc', '#e0b890'][i % 4]), d.polygon([(x - 8, 127 - h), (x + ww / 2, 98 - h), (x + ww + 8, 127 - h)], fill=['#4a4a54', '#8a3a2a'][i % 2])
        for q in range(3):
            d.rectangle([x + 8 + q * ww / 3.2, 136 - h, x + 20 + q * ww / 3.2, 150 - h], fill='#2a3a44')
        letters(d, a, 120, 176, 36, 'serif', '#1a1a1a', 206)
        for q in range(5):
            d.line([(20, 206 + q * 10), (200 + (q * 13) % 20, 206 + q * 10)], fill='#8a8678', width=3)
        letters(d, b, 120, 276, 40, 'serif', '#a8231c', 200)
        return im
    n = 0
    for k, (y, z, m) in enumerate(((0.86, 0.72, 8), (0.42, 0.62, 8))):
        for i in range(m):
            if k and i in (3, 4):  # the card hangs here
                continue
            w.add(rbox(0.33, 0.41, 0.01, 0.004).at(rx=5).at((i + 0.5) * WIDE / m, y, z + 0.008), wood(w, 'mahogany')), w.add(box(0.31, 0.3875, 0.004).at(rx=5).at((i + 0.5) * WIDE / m, y + 0.011, z), w.mat('#ffffff', 0.2, tex=bill(n)))
            n += 3
    for i in range(6):
        w.add(box(0.31, 0.3875, 0.005).at(rx=52).at(0.25 + i * 0.5, 0.02, 0.12), w.mat('#ffffff', 0.2, tex=bill(i * 5 + 2)))
    # A model of a house, keys on a board.
    for x in (1.0, 2.0):
        w.add(rbox(0.26, 0.15, 0.17, 0.004).at(x, 0.0, 0.5), w.mat('#e8dcc4', 0.1)), w.add(puff([(0.0, 0.0, 1), (0.5, 0.5, 1), (1, 0, 1)], 0.3, 0.09, curve=False, flat=0.9).at(x, 0.15, 0.49), w.mat('#8a3a2a', 0.1, 0.7, 0.3, 90))
        for q in (-0.07, 0.07):
            w.add(box(0.04, 0.05, 0.004).at(x + q, 0.07, 0.413), w.mat('#2a3a44', 1, 0.05))
    card(w, [('SEA VIEWS', 1.7, 'serif'), ('SOME OF IT OURS', 1.1, 'show', RED)], 1.5, 0.47, 0.5, 0.6, hang=1, aspect=0.46)


@scene('DRY CLEANERS')
def cleaners(w):
    room(w, back='#a8bcb4', high=1.31, bed='#d0ccc0', panel=False)
    rail(w, 1.2, 0.56, '#d8dad8', 0.013)
    r = w.r
    for i in range(13):  # a rail of what has been done, each in its paper
        x = 0.1 + i * WIDE / 13
        kd = [JACKET, DRESS, JACKET][i % 3]
        c = [SUITS[i % 4], COATS[i % 4], SUITS[(i + 1) % 4]][i % 3]
        w.add(puff(kd, 0.74, 0.05, 0.006, 0.006, i, 0.3).at(ry=62 + r.uniform(-8, 8)).at(x, 0.44, 0.56), w.mat('#ffffff', 0.05, 0.6, tex=c))
        w.add(tube([(x, 1.12, 0.56), (x, 1.2, 0.55), (x + 0.02, 1.225, 0.55)], 0.003, 6), w.metal('#c8caca', 0.2))
        w.add(box(0.05, 0.08, 0.002).at(ry=r.uniform(-20, 20)).at(x + 0.02, 0.98, 0.42), w.mat(['#e8d868', '#e8a0a8', '#a8d0e0'][i % 3]))
    # One of each on show, before the rail, and parcels tied up.
    garment(w, DRESS, 0.72, 0.1, 0.3, 0.86, COATS[1], 0.08, 0.012, 3, lean=3), garment(w, JACKET, 2.2, 0.16, 0.3, 0.84, SUITS[0], 0.08, 0.005, 4, lean=3)
    for i in range(5):
        x = 0.28 + i * 0.61
        for j in range(1 + i % 2):
            a = r.uniform(-14, 14)
            w.add(rbox(0.3, 0.08, 0.2, 0.012).at(ry=a).at(x, j * 0.082, 0.14), w.mat('#b89060', 0.05, 0.8, 0.15, 70)), w.add(box(0.005, 0.083, 0.203).at(ry=a).at(x, j * 0.082, 0.14), w.mat('#efe6d0')), w.add(box(0.303, 0.083, 0.005).at(ry=a).at(x, j * 0.082, 0.14), w.mat('#efe6d0'))
    ch = w.metal('#d8dad8', 0.1)
    for x in (1.19,):
        w.add(rbox(0.3, 0.03, 0.13, 0.014).at(x, 0.0, 0.2), ch), w.add(rbox(0.24, 0.05, 0.1, 0.03).at(x, 0.03, 0.2), w.mat('#a8231c', 1, 0.1)), w.add(tube([(x - 0.09, 0.07, 0.2), (x - 0.07, 0.13, 0.2), (x + 0.07, 0.13, 0.2), (x + 0.09, 0.07, 0.2)], 0.013, 10), w.mat('#1a1a1a', 0.7))
    card(w, [('SUITS 7/6', 1.6, 'serif'), ('UNIFORMS', 1.2, 'serif'), ('SAME DAY, SILENTLY', 1, 'show', RED)], 1.46, 0.6, 0.24, 0.46, hang=1, ground='#f4f4ee', edge='#2a5a7a')
    card(w, [('STAINS', 1.6, 'serif'), ('ARE CONFIDENTIAL', 1.1, 'show', RED)], 2.415, 0.0, 0.04, 0.32, aspect=0.46, ground='#f4f4ee', edge='#2a5a7a')


@scene('ELECTRICITY SHOWROOM')
def electric(w):
    room(w, back='#c8b87a', high=1.31, bed='#b8bcb8', tile=check('#d8d8d0', '#a8b0b0', 4, mid=1), panel=False)
    en, ch, blk = w.mat('#f0f0ea', 1, 0.08), w.metal('#dadcdc', 0.1), w.mat('#1a1a1c', 0.8, 0.2)

    def cooker(x):
        w.add(rbox(0.52, 0.76, 0.3, 0.02).at(x, 0, 0.56), en), w.add(rbox(0.44, 0.4, 0.02, 0.012).at(x, 0.12, 0.405), en), w.add(rbox(0.3, 0.22, 0.012, 0.01).at(x, 0.2, 0.392), w.mat('#20282c', 1, 0.05))
        w.add(tube([(x - 0.19, 0.55, 0.385), (x, 0.555, 0.37), (x + 0.19, 0.55, 0.385)], 0.009, 10), ch)
        for q in range(4):
            w.add(cyl(0.02, 0.025, 18).at(rx=-90).at(x - 0.17 + q * 0.113, 0.66, 0.41), blk)
        for q in (-0.12, 0.12):
            w.add(cyl(0.085, 0.012, 32).at(x + q, 0.76, 0.52), blk)
            for r_ in (0.03, 0.055, 0.075):
                w.add(ring(r_, 0.006, 30, 6).at(rx=90).at(x + q, 0.775, 0.52), w.metal('#5a5a5c', 0.4))
        w.add(rbox(0.52, 0.22, 0.03, 0.01).at(x, 0.76, 0.7), en)
    cooker(0.35), cooker(2.05)
    kettle(w, 0.23, 0.785, 0.52, 'metal', 0.95)
    w.add(rbox(0.56, 1.14, 0.32, 0.05).at(1.2, 0, 0.58), en), w.add(box(0.565, 0.006, 0.325).at(1.2, 0.84, 0.578), w.mat('#a8aaa4')), w.add(rbox(0.025, 0.2, 0.03, 0.01).at(0.99, 0.6, 0.405), ch), w.add(box(0.1, 0.03, 0.004).at(1.2, 0.98, 0.418), w.mat('#24508a', 0.8))
    # Fires, aglow; irons; a mixer; lamps on a wire.
    for x in (0.72, 1.62, 2.72):
        w.add(rbox(0.36, 0.26, 0.1, 0.02).at(x, 0, 0.24), ch if x > 1 else w.mat('#8a5a30', 0.8))
        w.add(grid(20, 8, lambda u, v: (x + (u - 0.5) * 0.3, 0.05 + v * 0.17, 0.185 + 0.02 * np.sin(v * 3.1))), w.metal('#e8d0a0', 0.05))
        for q in (0.1, 0.17):
            w.add(cyl(0.009, 0.28, 12).at(rz=90).at(x + 0.14, q, 0.18), w.mat('#ff5a1c', times=3.2))
        for q in range(9):
            w.add(cyl(0.002, 0.18, 5).at(x - 0.14 + q * 0.035, 0.045, 0.165), ch)
    for i, x in enumerate((1.0, 1.32, 2.4)):
        w.add(rbox(0.2, 0.016, 0.1, 0.007).at(x, 0, 0.12), ch), w.add(ell(0.09, 0.035, 0.045).at(x, 0.02, 0.12), [en, w.mat('#c83a2a', 1, 0.1), w.mat('#5a9aa8', 1, 0.1)][i]), w.add(tube([(x - 0.06, 0.045, 0.12), (x - 0.045, 0.09, 0.12), (x + 0.05, 0.09, 0.12), (x + 0.065, 0.045, 0.12)], 0.01, 10), blk)
    for i in range(5):
        x = 0.15 + i * 0.65
        w.add(tube([(x, 1.31, 0.3), (x, 1.12, 0.3)], 0.003, 6), blk), w.add(lathe([(0.12, 0), (0.11, 0.03), (0.035, 0.1), (0.02, 0.12)], 30).at(x, 1.0, 0.3), w.mat(['#d8683a', '#e8dcc0', '#5a8a7a'][i % 3], 0.6, 0.3, times=1.3)), w.add(ell(0.032).at(x, 1.0, 0.3), w.mat('#fff0c8', times=2.6))
    card(w, [('ALL-ELECTRIC', 1.6, 'serif', '#24508a'), ('MOST EVENINGS', 1.1, 'show', RED)], 2.62, 0.52, 0.34, 0.44, hang=1, aspect=0.46, edge='#24508a')
    card(w, [('POWER CUTS', 1.5, 'serif'), ('BY SUBSCRIPTION', 1.1, 'show', RED)], 1.2, 0.2, 0.36, 0.34, aspect=0.46, edge='#24508a')
    tk(w, '£29 10s', 0.35, 0.02, 0.34, 0.16), tk(w, '£31', 2.05, 0.02, 0.34, 0.14)


# SailSim: today's goods take the places of 1967's, display by display (./today.py).
import today  # noqa: E402,F401
