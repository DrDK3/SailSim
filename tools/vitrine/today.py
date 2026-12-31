"""SailSim: today's goods in the shop windows (the owner, 31 Dec 2026: "Replace the 1960s goods in the windows with today's").

Gull Britannia's displays (scenes.py) are of the 1967 it imagines: trilbies and ties, a tea urn on formica, a straw-covered
flask with a candle in it. The displays the commonest trades of today use take their places under the same names
(windowSheet.json `tiles`): ladies' wear and the outfitter's (both CLOTHING's), both cafes and the restaurant; and two cells
that today's town has no trade for hold displays of today's own (GALLERY in the wireless shop's, ICE CREAM in the
tobacconist's). The rest are Gull Britannia's still, with today's words: from the water, where the Squib sees them, a
display is a few pixels across (the owner, 31 Dec 2026: "Do not waste your time refining scenery that cannot be seen from
the squib"; docs/GRAPHICS_ROADMAP.md §7.6).

What is in each is from general knowledge of such windows on today's waterfronts (E), not from photographs of these shops.
No brand, maker's name, logo or person; every word painted is in windowWords.json (kit.say). Registered after scenes.py's own
(its last line imports this), so a name here takes the place of the one there.
"""
import math

import numpy as np
from PIL import ImageFilter

from kit import HIGH, WIDE, box, check, cyl, ell, grid, knit, lathe, letters, lump, paper, print_cloth, puff, rbox, tube, weave
from props import JACKET, JUMPER, bottle, card, cloth_on, fern, garment, jar, packet, room, shelf, tk, torso, wood
from scenes import cake, cake_stand, rope, scene, shoe, table, teacup

INK, PAPER = '#1e2a3a', '#fbfaf6'


def sign(w, lines, x, y, z, s=0.4, aspect=0.5, hang=1, ink=INK, ground=PAPER, edge=None, lean=10):
    """A printed card of today: plain letters on white, no sign-writer's border. lines: (text, weight[, colour])."""
    card(w, [(q[0], q[1], 'sans', q[2] if len(q) > 2 else ink) for q in lines], x, y, z, s, lean=lean, aspect=aspect, hang=hang, ground=ground, edge=edge, ink=ink)


def price(w, text, x, y, z, s=0.1, lean=14):
    tk(w, text, x, y, z, s, lean, ground=PAPER, ink=INK, face='sans')


def skirt(w, x, y, z, im, drop=0.5, hem=0.24, s=1.0, ry=0, gloss=0.05):
    """A skirt (or a dress's) from a dress form's waist, `drop` metres down to a hem `hem` wide each side."""
    prof = [(hem, -drop), (hem * 0.96, -drop * 0.7), (0.17 + (hem - 0.17) * 0.4, -drop * 0.35), (0.155, -0.04), (0.15, 0.0)]
    m = lathe(prof, 40).bend(lambda v: v * [1.16, 1, 0.7])

    def folds(v):
        a = np.arctan2(v[:, 2], v[:, 0])
        k = np.clip(-v[:, 1] / drop, 0, 1)
        r = 1 + 0.035 * k * np.sin(a * 9)
        return v * np.stack([r, np.ones_like(r), r], 1)
    w.add(m.bend(folds).at(s=s, ry=ry).at(x, y, z), w.mat('#ffffff', gloss, 0.6, 0.06, 320, tex=im))


def form(w, x, y, z, im, s=1.0, ry=0, wide=1.0, gloss=0.05, skirt_im=None, drop=0.5, hem=0.24, collar=None):
    """A dress form without a head, dressed: its top in `im`, a skirt in `skirt_im` below it if given."""
    torso(w, x, y, z, w.mat('#ffffff', gloss, 0.6, 0.06, 320, tex=im) if not isinstance(im, str) else w.mat(im, gloss, 0.35, 0.04, 200), s, True, True, ry, wide)
    if skirt_im is not None:
        skirt(w, x, y + 0.02, z, skirt_im, drop, hem, s, ry)
    if collar:  # a jacket's stand-up collar, and its zip
        w.add(lathe([(0.06, 0), (0.068, 0.02), (0.066, 0.06), (0.06, 0.065)], 28).bend(lambda v: v * [1.1, 1, 0.9]).at(s=s, ry=ry).at(x, y + 0.565 * s, z), w.mat(collar, gloss, 0.35))
        w.add(box(0.008, 0.6 * s, 0.006).at(rx=-6).at(x, y + 0.02, z - 0.112 * s), w.metal('#c8c8c4', 0.3))


def folded(w, x, y, z, cols, ww=0.26, d=0.2, h=0.035, tex=None, ry=0):
    """A pile of folded knitwear or shirts, one colour a layer."""
    for j, c in enumerate(cols):
        m = w.mat('#ffffff', 0.02, 0.8, 0.12, 260, tex=knit(c, rows=24)) if tex is None else w.mat('#ffffff', 0.02, 0.8, 0.1, 260, tex=tex[j % len(tex)])
        w.add(rbox(ww, h, d, h * 0.45).at(ry=ry + w.r.uniform(-4, 4)).at(x + w.r.uniform(-0.006, 0.006), y + j * h * 0.97, z), m)


def tote(w, x, y, z, col='#e8dcc4', band=None, ry=0):
    """A canvas bag stood up, its handles over it."""
    m = w.mat(col, 0.02, 0.85, 0.2, 300)
    w.add(puff([(0.08, 0.0, 1), (0.06, 0.98, 1), (0.94, 0.98, 1), (0.92, 0.0, 1)], 0.3, 0.035, curve=False).at(ry=ry).at(x, y, z), m)
    if band:
        w.add(box(0.27, 0.05, 0.002).at(ry=ry).at(x, y + 0.12, z - 0.035), w.mat(band, 0.05, 0.7))
    for q in (-1, 1):  # a handle on each face
        w.add(tube([(x - 0.07 * math.cos(a), y + 0.29 + 0.1 * math.sin(a), z + q * 0.022) for a in np.linspace(0, math.pi, 14)], 0.006, 6), m)


def hanger_rail(w, y, z, items, x0=0.05, x1=WIDE - 0.05, col='#2a2a2a'):
    """A black steel rail at the back and what hangs from it: (kind, texture) along it."""
    w.add(tube([(x0, y, z), (x1, y, z)], 0.009, 8), w.metal(col, 0.4))
    for x in (x0, x1):
        w.add(cyl(0.009, y, 10).at(x, 0, z), w.metal(col, 0.4))
    n = len(items)
    for i, (kd, im) in enumerate(items):
        x = x0 + (i + 0.5) * (x1 - x0) / n
        garment(w, kd, x, y - 0.66, z, 0.62, im, 0.035, 0.004, i, lean=0, ry=60 + w.r.uniform(-10, 10))


# ------------------------------------------------------------------------------------------------------------- clothes
BRETON = weave('#f4f1ea', '#1c2a4a', 30, vertical=False)
LINEN = {c: cloth_on(weave(c, c, 2), 1) for c in ('#d8b25a', '#e8e0d0', '#5a7a6a', '#c86a4a', '#2a3a5a', '#e8c8c0')}
FLORAL = cloth_on(print_cloth('#f2ede4', ['#3a5a7a', '#c86a5a', '#8aa88a'], 21, n=50, big=14), 3)
DENIM = cloth_on(weave('#3a5478', '#2c4264', 64), 3)
TODAYS = [knit(c, rows=24) for c in ('#e8e2d4', '#2a3a5a', '#c8584a', '#8aa8a0', '#d8b25a', '#6a6a68')]


@scene("LADIES' WEAR")
def ladies(w):
    """Today's boutique: forms in a breton top and linen, a print dress, knitwear in piles, a bag, a sun hat, plimsolls."""
    room(w, back='#ebe7df', high=1.31, bed='#cdbfa8', panel=False, lamp=2.6)
    hanger_rail(w, 1.12, 0.7, [(JUMPER, TODAYS[i % 6]) if i % 3 else (JACKET, list(LINEN.values())[i % 6]) for i in range(11)])
    looks = [(BRETON, LINEN['#d8b25a'], 0.46, 0.22), (FLORAL, FLORAL, 0.58, 0.27), (LINEN['#e8e0d0'], DENIM, 0.5, 0.2)]
    for i, (top, low, drop, hem) in enumerate(looks):
        x = 0.5 + i
        form(w, x, 0.58, 0.44, top, 0.92, [-10, 6, 12][i], skirt_im=low, drop=drop, hem=hem)
        w.add(lathe([(0.13, 0), (0.13, 0.012), (0.03, 0.02)], 30).at(x, 0, 0.44), w.metal('#2a2a2a', 0.4))
    # Between them: a low table of knitwear, a bag and a straw hat; plimsolls and sandals at the glass.
    oak = wood(w, '#c8a880', 0.3)
    for x in (1.0, 2.0):
        w.add(rbox(0.5, 0.03, 0.32, 0.01).at(x, 0.24, 0.32), oak)
        for q in (-1, 1):
            w.add(rbox(0.03, 0.24, 0.28, 0.008).at(x + q * 0.22, 0, 0.32), oak)
    folded(w, 0.9, 0.27, 0.32, ['#e8e2d4', '#8aa8a0', '#2a3a5a', '#e8e2d4'])
    tote(w, 1.12, 0.27, 0.34, '#e6dcc6', '#2a3a5a', ry=-12)
    folded(w, 2.1, 0.27, 0.32, ['#c8584a', '#e8e2d4', '#d8b25a'])
    straw = w.mat('#d8be88', 0.02, 0.8, 0.5, 160)
    w.add(lathe([(0.0, 0.07), (0.075, 0.068), (0.085, 0.03), (0.09, 0.012), (0.17, 0.004), (0.18, 0.0), (0.17, -0.004), (0.09, 0.006), (0.0, 0.006)], 36).at(rx=-14).at(1.88, 0.3, 0.3), straw)
    w.add(lathe([(0.087, 0.012), (0.085, 0.03)], 36).at(rx=-14).at(1.88, 0.3, 0.3), w.mat('#1c2a4a', 0.1, 0.6))
    for x, c in ((0.18, '#f2f0ea'), (1.2, '#2a3a5a'), (2.2, '#c8a070')):
        for q in (0, 1):
            shoe(w, x + q * 0.11, 0, 0.13 + 0.02 * q, c, 0.27, 96 + 8 * q)
    price(w, '£45', 0.64, 0, 0.07, 0.1), price(w, '£65', 1.64, 0, 0.07, 0.1), price(w, '£55', 2.64, 0, 0.07, 0.1)
    sign(w, [('NEW SEASON', 1.6), ('LINEN AND COTTON', 1)], 2.0, 0.78, 0.3, 0.42, 0.42)


SHELL = {'red': '#c42a2c', 'navy': '#1c2a48', 'yellow': '#e2b21e', 'grey': '#5a6064', 'teal': '#2a6a72'}


def cap(w, x, y, z, col, ry=0):
    """A peaked cap on a shelf."""
    m = w.mat(col, 0.03, 0.8, 0.1, 260)
    w.add(ell(0.09, 0.07, 0.1, 18).bend(lambda v: v * np.stack([np.ones(len(v)), (v[:, 1] > 0) * 1.0, np.ones(len(v))], 1)).at(ry=ry).at(x, y, z), m)
    w.add(ell(0.075, 0.006, 0.06, 14).at(ry=ry).at(x - 0.1 * math.sin(math.radians(ry)), y + 0.004, z - 0.1 * math.cos(math.radians(ry))), m)


@scene('OUTFITTER')
def outfitter(w):
    """Today's sailing and outdoor clothes: shell jackets on forms, fleeces and jumpers in piles, deck shoes, a coil of rope."""
    room(w, back='#d9dcda', high=1.31, bed='#a89c88', panel=False, lamp=2.6)
    boards = wood(w, '#bca888', 0.2)
    shelf(w, 1.0, 0.72, 0.18, glass=False, mat=boards, legs=False, t=0.025)
    for i in range(9):
        x = 0.17 + i * WIDE / 9
        if i % 3 == 1:
            cap(w, x, 1.0, 0.72, ['#1c2a48', '#e8e2d4', '#c42a2c'][i // 3], ry=w.r.uniform(-15, 15))
        else:
            folded(w, x, 1.0, 0.72, [['#1c2a48', '#e8e2d4'], ['#5a6064', '#2a6a72'], ['#c42a2c', '#1c2a48']][i % 3], 0.24, 0.16, 0.04)
    for i, (c, k) in enumerate((('red', 'navy'), ('navy', 'grey'), ('yellow', 'navy'))):
        x = 0.5 + i
        form(w, x, 0.5, 0.48, SHELL[c], 0.95, [-8, 4, 10][i], wide=1.1, gloss=0.55, collar=SHELL[k])
        w.add(lathe([(0.13, 0), (0.13, 0.012), (0.03, 0.02)], 30).at(x, 0, 0.48), w.metal('#2a2a2a', 0.4))
        # A chest pocket's zip.
        w.add(box(0.07, 0.006, 0.004).at(rz=-12).at(x + 0.06, 0.5 + 0.42, 0.48 - 0.1), w.metal('#c8c8c4', 0.3))
    # Crates of fleeces and jumpers; deck shoes and a coil of rope at the glass.
    crate = wood(w, '#b89a70', 0.15)
    for x in (1.0, 2.0):
        w.add(rbox(0.42, 0.26, 0.3, 0.006).at(x, 0, 0.36), crate)
        folded(w, x, 0.26, 0.36, ['#e8e2d4', '#1c2a48', '#2a6a72', '#e8e2d4'] if x < 1.5 else ['#5a6064', '#c42a2c', '#1c2a48'], 0.3, 0.22, 0.045)
    for x, c in ((0.16, '#7a4a2a'), (1.24, '#2a3448'), (2.18, '#a87a4a')):
        for q in (0, 1):
            shoe(w, x + q * 0.11, 0, 0.13 + 0.02 * q, c, 0.28, 94 + 10 * q)
    # Jackets with their sleeves, hung flat on the back wall between the forms.
    for x, c in ((1.0, 'teal'), (2.0, 'red')):
        garment(w, JACKET, x, 0.44, 0.74, 0.52, paper(8, 8, SHELL[c])[0], 0.05, 0.004, int(x * 7), lean=0, gloss=0.5)
    rope(w, 0.84, 0, 0.16, 0.1, 0.011, 4, '#e8e2d4'), rope(w, 2.86, 0, 0.16, 0.09, 0.011, 3, '#2a3a6a')
    price(w, '£180', 0.64, 0, 0.07, 0.11), price(w, '£145', 1.64, 0, 0.07, 0.11), price(w, '£210', 2.64, 0, 0.07, 0.11)
    sign(w, [('WATERPROOF', 1.5), ('AND BREATHABLE', 1)], 2.0, 0.58, 0.24, 0.42, 0.42)


# ------------------------------------------------------------------------------------------------------ cafe, restaurant
def metro(w, a='#f2f0ea', line='#c4c2b8', to=HIGH):
    """White brick-laid tiles over the back, to `to` metres up."""
    im, d = paper(320, 160, a)
    for j in range(8):
        d.line([(0, j * 20), (320, j * 20)], fill=line, width=2)
        for i in range(5):
            x = i * 80 + (40 if j % 2 else 0)
            d.line([(x, j * 20), (x, j * 20 + 20)], fill=line, width=2)
    g = grid(1, 1, lambda u, v: (u * WIDE, v * to, 0 * u + w.deep - 0.012))
    g.uv = g.uv * [WIDE / 0.8, to / 0.4]
    w.add(g, w.mat('#ffffff', 0.9, 0.12, tex=im))


def pendant(w, x, z, drop=0.3, col='#2a2a2a', r=0.11):
    """A lamp on its flex from the ceiling: a metal dome, the bulb lit under it."""
    w.add(tube([(x, HIGH, z), (x, HIGH - drop, z)], 0.003, 6), w.mat('#1a1a1a'))
    w.add(lathe([(r, 0), (r * 0.98, 0.01), (r * 0.55, r * 0.7), (0.02, r * 0.85), (0.012, r * 0.9)], 32).at(x, HIGH - drop - r * 0.9, z), w.metal(col, 0.35))
    w.add(ell(0.03).at(x, HIGH - drop - r * 0.55, z), w.mat('#fff0c8', times=2.6))


def croissant(w, x, y, z, s=1.0, ry=0):
    a = np.linspace(0.5, math.pi * 2 - 0.5, 16)
    r = 0.045 * s
    w.add(tube([(r * math.cos(q), 0.016 * s, r * math.sin(q)) for q in a], list(0.006 * s + 0.018 * s * np.sin((a - 0.5) / (math.pi * 2 - 1) * math.pi) ** 0.8), 12).at(ry=ry).at(x, y, z), w.mat('#c8843a', 0.6, 0.3, 0.3, 90))


def flat_white(w, x, y, z, c='#f4f0e6', s=1.0):
    teacup(w, x, y, z, c, s)
    w.add(cyl(0.039 * s, 0.002, 24).at(x, y + 0.058 * s, z), w.mat('#e4cfa8', 0.3, 0.3))
    w.add(ell(0.014 * s, 0.001, 0.01 * s, 10).at(x, y + 0.061 * s, z), w.mat('#f4ead8', 0.3, 0.3))


def dome(w, x, y, z, kind, r=0.12, h=0.12):
    """A cake on its stand under a glass bell."""
    cake_stand(w, x, y, z, r + 0.02, h)
    cake(w, x, y + h + 0.006, z, kind, r * 0.8)
    w.add(lathe([(r + 0.012, 0), (r + 0.012, 0.12), (r * 0.8, 0.18), (0.02, 0.2), (0.014, 0.22), (0.02, 0.235), (0, 0.24)], 32).at(x, y + h + 0.004, z), w.glass('#f4faf8'))


def espresso(w, x, y, z, body='#e8e2d2'):
    """The machine on the counter: its body, two group heads with their handles, a steam wand, cups warming on top."""
    ch = w.metal('#dcdcda', 0.08)
    w.add(rbox(0.6, 0.38, 0.24, 0.02).at(x, y, z), w.mat(body, 1, 0.1))
    w.add(rbox(0.62, 0.03, 0.25, 0.01).at(x, y + 0.38, z), ch), w.add(rbox(0.58, 0.02, 0.12, 0.006).at(x, y + 0.02, z - 0.16), ch)
    w.add(box(0.6, 0.06, 0.01).at(x, y + 0.24, z - 0.122), ch)
    for q in (-1, 1):
        w.add(cyl(0.035, 0.05, 20).at(x + q * 0.15, y + 0.17, z - 0.15), ch)
        w.add(cyl(0.03, 0.025, 20).at(x + q * 0.15, y + 0.145, z - 0.15), ch)
        w.add(tube([(x + q * 0.15, y + 0.155, z - 0.17), (x + q * 0.15 + q * 0.02, y + 0.15, z - 0.28)], 0.011, 8), w.mat('#1a1a1a', 0.7, 0.2))
        teacup(w, x + q * 0.15, y + 0.03, z - 0.16, '#f4f0e6', 0.7)
    w.add(tube([(x + 0.27, y + 0.3, z - 0.13), (x + 0.3, y + 0.2, z - 0.17), (x + 0.3, y + 0.1, z - 0.18)], 0.005, 6), ch)
    for i in range(5):
        teacup(w, x - 0.2 + i * 0.1, y + 0.41, z + 0.02 * (i % 2), '#f4f0e6', 0.8)


def grinder(w, x, y, z):
    w.add(rbox(0.12, 0.24, 0.16, 0.02).at(x, y, z), w.mat('#1c1c1c', 0.8, 0.2))
    w.add(lathe([(0.03, 0), (0.07, 0.05), (0.075, 0.16), (0.075, 0.16), (0, 0.165)], 26).at(x, y + 0.24, z), w.glass('#f2f4f0'))
    w.add(cyl(0.068, 0.12, 24).at(x, y + 0.27, z), w.mat('#3a2010', 0.3, 0.6, 0.6, 400))


MENUS = [('COFFEE', [('FLAT WHITE', '£3.40'), ('LATTE', '£3.50'), ('CAPPUCCINO', '£3.50'), ('TEA', '£2.80'), ('CROISSANT', '£3'), ('BROWNIE', '£3.50')]),
         ('LUNCH', [('SOUP', '£6.50'), ('CRAB SANDWICH', '£11'), ('TOASTIE', '£7.50'), ('SALAD', '£9'), ('SCONE', '£3.80'), ('HOT CHOCOLATE', '£3.90')])]


def board(w, x, y, z, k, s=0.46):
    """A chalkboard menu on the wall."""
    head, menu = MENUS[k % 2]
    im, d = paper(320, 400, '#262a28')
    d.rectangle([4, 4, 315, 395], outline='#a88a62', width=12)
    letters(d, head, 160, 44, 44, 'sans', '#f0ead8', 270)
    for i, (a, b) in enumerate(menu):
        letters(d, a, 30, 100 + i * 48, 32, 'plain', '#e8e2d0', 200, 'lm'), letters(d, b, 290, 100 + i * 48, 32, 'plain', '#f0d078', 80, 'rm')
    w.add(box(s * 0.8, s, 0.012).at(x, y, z), w.mat('#ffffff', 0.05, tex=im.filter(ImageFilter.GaussianBlur(0.6))))


def cafe_(w, alt):
    """Today's coffee shop: the machine and grinder on a counter, cakes under glass, a board, small tables at the glass."""
    room(w, back='#e8e4da' if not alt else '#a8b8a8', high=1.31, bed='#a8865e' if not alt else '#8a7058', panel=False, lamp=2.4)
    metro(w, to=0.9 if not alt else HIGH)
    oak = wood(w, '#b08a5e', 0.4)
    front = w.mat('#2c4a4c' if not alt else '#efe9dc', 0.6, 0.3)
    x0, x1 = (0.55, 2.75) if not alt else (0.25, 2.45)
    w.add(rbox(x1 - x0, 0.5, 0.2, 0.01).at((x0 + x1) / 2, 0, 0.66), front), w.add(rbox(x1 - x0 + 0.03, 0.035, 0.23, 0.008).at((x0 + x1) / 2, 0.5, 0.65), oak)
    m = 1.55 if not alt else 1.25
    espresso(w, m, 0.535, 0.66, '#e8e2d2' if not alt else '#b8302a')
    grinder(w, m + 0.45, 0.535, 0.66)
    for i, x in enumerate((x0 + 0.25, x1 - 0.3)):
        dome(w, x, 0.535, 0.64, ['sponge', 'choc', 'iced'][(i + alt) % 3])
    for i in range(6):  # takeaway cups in a stack, lids on a few
        w.add(cyl(0.032, 0.1, 18, r2=0.04).at(m - 0.45, 0.535 + i * 0.022, 0.62), w.mat('#f2efe6', 0.4, 0.4))
    board(w, m + (0.85 if not alt else -0.75), 0.92, w.deep - 0.03, alt)
    shelf(w, 1.0, w.deep - 0.1, 0.14, x0=m - 0.55, x1=m + 0.45, glass=False, mat=oak, legs=False, t=0.025)
    for i in range(8):  # bags of beans and jars on the shelf
        x = m - 0.5 + i * 0.12
        if i % 3 == 2:
            jar(w, x, 1.0, w.deep - 0.1, ['#5a3018', '#3a2010'], 0.6, n=40, big=0.008, lid='#1c1c1c')
        else:
            packet(w, x, 1.0, w.deep - 0.1, 0.09, 0.16, 0.05, ['#d8c8a8', '#2a3a3a', '#a85a3a'][i % 3], 'COFFEE', band='#f4f0e6', ink=INK, style=1)
    for x in ((0.9, 2.1) if not alt else (1.25, 2.6)):
        pendant(w, x, 0.5, 0.24, ['#2a2a2a', '#d8d4c8'][alt])
    # Two small round tables at the glass, a flat white and a croissant on each; a plant.
    for i, x in enumerate((0.45, 2.3) if not alt else (0.9, 2.15)):
        w.add(cyl(0.2, 0.025, 36).at(x, 0.42, 0.3), w.mat('#f0eee8', 1, 0.1, mottle=0.2, ms=20))
        w.add(cyl(0.018, 0.42, 12).at(x, 0, 0.3), w.mat('#1c1c1c', 0.7, 0.3)), w.add(cyl(0.12, 0.015, 24).at(x, 0, 0.3), w.mat('#1c1c1c', 0.7, 0.3))
        flat_white(w, x - 0.07, 0.445, 0.26, '#f4f0e6', 1.05)
        w.add(cyl(0.075, 0.006, 28).at(x + 0.08, 0.445, 0.3), w.mat('#f4f0e6', 1, 0.1)), croissant(w, x + 0.08, 0.452, 0.3, 1.0, 30 + 40 * i)
    fern(w, 1.4 if not alt else 0.25, 0, 0.18, 0.36, '#e8e4dc', 14)
    sign(w, [('OPEN', 1.8, '#2c4a4c'), ('DOGS WELCOME', 1)], 0.95 if not alt else 2.62, 0.8, 0.1, 0.3, 0.5)


@scene('CAFE')
def cafe(w):
    cafe_(w, 0)


@scene('cafeAlt')
def cafe2(w):
    cafe_(w, 1)


WINE = [(0.0, 0.0), (0.036, 0.0), (0.037, 0.012), (0.037, 0.2), (0.03, 0.23), (0.014, 0.27), (0.013, 0.31), (0.015, 0.312), (0.015, 0.32)]


def painting(k, ww=300, h=240, seed=0):
    """A painting of today's: the estuary, its boats and its houses, or colour alone, in strokes of the brush."""
    r = np.random.default_rng(seed + k * 101)
    im, d = paper(ww, h, '#d8e0e4')
    kind = k % 5
    if kind == 0:  # the sea, a sail, the horizon
        for y in range(int(h * 0.55)):
            t = y / (h * 0.55)
            d.line([(0, y), (ww, y)], fill=(int(150 + 80 * t), int(180 + 50 * t), int(210 + 30 * t)))
        d.rectangle([0, h * 0.55, ww, h], fill='#2a5a7a'), d.rectangle([0, h * 0.55, ww, h * 0.6], fill='#5a8aa0')
        d.polygon([(ww * 0.55, h * 0.18), (ww * 0.55, h * 0.62), (ww * 0.72, h * 0.62)], fill='#f4f2ea'), d.polygon([(ww * 0.53, h * 0.26), (ww * 0.53, h * 0.6), (ww * 0.42, h * 0.6)], fill='#e8e4d8')
        d.polygon([(ww * 0.4, h * 0.63), (ww * 0.76, h * 0.63), (ww * 0.7, h * 0.68), (ww * 0.45, h * 0.68)], fill='#1c2a3a')
    elif kind == 1:  # houses up a hill over the water, and their reflections
        d.rectangle([0, 0, ww, h * 0.3], fill='#b8ccd8'), d.rectangle([0, h * 0.3, ww, h * 0.62], fill='#5a7a4a'), d.rectangle([0, h * 0.62, ww, h], fill='#3a6a80')
        cols = ['#f0e4c8', '#e8a0a0', '#a8c8d8', '#f0d070', '#f4f2ea', '#c8d8b0', '#e8b888']
        for j in range(3):
            x = r.uniform(-10, 10)
            while x < ww:
                bw, bh = r.uniform(18, 34), r.uniform(20, 34)
                y1 = h * (0.62 - 0.1 * j)
                c = cols[int(r.integers(len(cols)))]
                d.rectangle([x, y1 - bh, x + bw, y1], fill=c), d.polygon([(x - 2, y1 - bh), (x + bw / 2, y1 - bh - 10), (x + bw + 2, y1 - bh)], fill='#4a4a52')
                d.rectangle([x, y1 + 4 + j * 10, x + bw, y1 + 4 + j * 10 + bh * 0.5], fill=tuple(int(int(c[i:i + 2], 16) * 0.55 + 40) for i in (1, 3, 5)))
                x += bw + r.uniform(2, 8)
    elif kind == 2:  # colour alone
        for _ in range(9):
            c = ['#2a4a6a', '#e8b84a', '#c8584a', '#f2ede4', '#5a8a7a', '#1c2a3a'][int(r.integers(6))]
            x, y = r.uniform(-40, ww), r.uniform(-40, h)
            d.rectangle([x, y, x + r.uniform(60, 160), y + r.uniform(40, 120)], fill=c)
    elif kind == 3:  # the river at sunset between dark hills
        for y in range(h):
            t = y / h
            d.line([(0, y), (ww, y)], fill=(int(240 - 60 * t), int(170 - 70 * t), int(90 + 40 * t)))
        d.polygon([(0, h * 0.5), (ww * 0.3, h * 0.38), (ww * 0.55, h * 0.56), (0, h * 0.66)], fill='#3a2a3a'), d.polygon([(ww, h * 0.46), (ww * 0.62, h * 0.58), (ww, h * 0.7)], fill='#2a2030')
        d.polygon([(0, h * 0.66), (ww * 0.55, h * 0.56), (ww * 0.62, h * 0.58), (ww, h * 0.7), (ww, h), (0, h)], fill='#c8885a')
        d.ellipse([ww * 0.42, h * 0.3, ww * 0.52, h * 0.4], fill='#f8e4b0')
    else:  # a headland and its light
        d.rectangle([0, 0, ww, h * 0.5], fill='#c8dce4'), d.rectangle([0, h * 0.5, ww, h], fill='#2a6a8a')
        d.polygon([(ww * 0.3, h * 0.5), (ww * 0.55, h * 0.36), (ww, h * 0.34), (ww, h * 0.75), (ww * 0.4, h * 0.6)], fill='#5a7a44')
        d.rectangle([ww * 0.7, h * 0.14, ww * 0.76, h * 0.36], fill='#f4f2ea'), d.rectangle([ww * 0.7, h * 0.22, ww * 0.76, h * 0.26], fill='#c8302a'), d.polygon([(ww * 0.69, h * 0.14), (ww * 0.73, h * 0.08), (ww * 0.77, h * 0.14)], fill='#2a2a2a')
    # The brush: short strokes of the colour beneath, a little off.
    a = np.asarray(im, int)
    for _ in range(ww * h // 30):
        x, y = int(r.integers(ww)), int(r.integers(h))
        c = np.clip(a[y, x] + r.integers(-18, 19, 3), 0, 255)
        L, t = r.uniform(4, 11), r.uniform(-0.5, 0.5)
        d.line([(x, y), (x + L * math.cos(t), y + L * math.sin(t))], fill=tuple(int(q) for q in c), width=int(r.integers(2, 4)))
    return im.filter(ImageFilter.GaussianBlur(0.7))


def canvas(w, x, y, z, ww, h, k=0, frame=None, lean=2, seed=0):
    """A painting, stretched deep with no frame or in a thin one (`frame` its colour), hung with its foot at y."""
    im = painting(k, 300, int(300 * h / ww), seed)
    w.add(box(ww, h, 0.03).at(rx=lean).at(x, y, z), w.mat('#ffffff', 0.15, 0.5, tex=im))
    if frame:
        f, t = w.mat(frame, 0.4, 0.4), 0.02
        for q in (-1, 1):
            w.add(box(t, h + 2 * t, 0.04).at(q * (ww + t) / 2, -t, 0).at(rx=lean).at(x, y, z), f), w.add(box(ww + 2 * t, t, 0.04).at(0, -t if q < 0 else h, 0).at(rx=lean).at(x, y, z), f)


@scene('RESTAURANT')
def restaurant(w):
    """Today's restaurant: white cloths, a bottle and glasses, a tea light and a bud vase on each table, paintings, lamps."""
    room(w, back='#34474a', high=1.31, bed='#8a6c50', panel=False, lamp=2.0)
    for i in range(3):
        x = 0.5 + i
        table(w, x, 0.46, paper(16, 16, '#f6f4ee')[0], 0.42, 0.4)
        bottle(w, x - 0.04, 0.42, 0.52, ['#1c3020', '#3a1018', '#c8c098'][i], 1.0, 1, None, label='#efe8d8', cap='#2a1a1a' if i != 2 else '#d8c070', prof=WINE, clear=i == 2)
        for q in (-1, 1):
            w.add(lathe([(0.0, 0.0), (0.034, 0.0), (0.032, 0.003), (0.004, 0.008), (0.004, 0.08), (0.03, 0.1), (0.04, 0.14), (0.034, 0.19)], 26).at(x + q * 0.13, 0.42, 0.42), w.glass('#f4faf8'))
            w.add(lathe([(0, 0.0), (0.09, 0.0), (0.12, 0.012), (0.119, 0.014), (0.085, 0.004), (0, 0.004)], 34).at(x + q * 0.26, 0.424, 0.4), w.mat('#f4f2ec', 1, 0.1))
            w.add(rbox(0.1, 0.012, 0.1, 0.005).at(ry=45).at(x + q * 0.26, 0.43, 0.4), w.mat('#e8e4d8', 0.05, 0.7))
            for k in (-1, 1):
                w.add(box(0.008, 0.003, 0.17).at(x + q * 0.26 + k * 0.14, 0.422, 0.4), w.metal('#dcdcda', 0.15))
        w.add(cyl(0.024, 0.045, 18).at(x + 0.06, 0.42, 0.36), w.glass('#f0f4f0')), w.add(cyl(0.02, 0.012, 16).at(x + 0.06, 0.422, 0.36), w.mat('#f4f0e4', 0.4))
        w.add(ell(0.004, 0.011, 0.004, 8).at(x + 0.06, 0.448, 0.36), w.mat('#ffd890', times=2.8))
        w.add(lathe([(0.012, 0), (0.02, 0.02), (0.012, 0.07), (0.01, 0.09)], 18).at(x + 0.1, 0.42, 0.5), w.mat(['#e8e4dc', '#5a8a8a', '#d8c090'][i], 1, 0.1))
        w.add(tube([(x + 0.1, 0.5, 0.5), (x + 0.11, 0.58, 0.5), (x + 0.12, 0.64, 0.49)], 0.002, 5), w.mat('#3a5a2c', 0.3))
        w.add(ell(0.018, 0.014, 0.018, 10).at(x + 0.12, 0.65, 0.49), w.mat(['#e8584a', '#f2e8d8', '#e8b84a'][i], 0.1, 0.6))
        pendant(w, x + 0.5, 0.45, 0.22, '#1c1c1c', 0.12)
        canvas(w, x, 0.66, 0.775, 0.5, 0.36, [0, 3, 4][i], frame='#f2efe8', seed=7)
    sign(w, [('LOCAL FISH', 1.6), ('LUNCH FROM £14', 1)], 1.0, 0.05, 0.05, 0.4, 0.44, hang=0)
    sign(w, [('BOOKINGS', 1.5), ('RECOMMENDED', 1)], 2.0, 0.05, 0.05, 0.34, 0.44, hang=0)


# ------------------------------------------------------------------------------------------------------------- gallery
def cormorant(w, x, y, z, s=1.0, col='#5a4228'):
    """A bronze of a cormorant on its rock, its wings held out to dry."""
    b = w.metal(col, 0.3)
    w.add(lump(0.09, 0.05, 0.07, 3, 0.25).at(s=s).at(x, y + 0.04 * s, z), w.metal('#3a3a36', 0.5))
    w.add(ell(0.035, 0.09, 0.04, 16).at(s=s, rx=8).at(x, y + 0.17 * s, z), b)
    w.add(tube([(0, 0.24, 0), (0.0, 0.3, -0.01), (0.012, 0.34, -0.02)], [0.016, 0.013, 0.012], 10).at(s=s).at(x, y, z), b)
    w.add(ell(0.02, 0.016, 0.03, 10).at(s=s).at(x + 0.014 * s, y + 0.345 * s, z - 0.03 * s), b), w.add(lathe([(0.006, 0), (0, 0.05)], 8).at(rx=-80).at(s=s).at(x + 0.014 * s, y + 0.342 * s, z - 0.05 * s), b)
    for q in (-1, 1):
        w.add(puff([(0.0, 0.3), (0.3, 0.75), (0.7, 0.95), (1.0, 0.85, 1), (0.92, 0.5), (0.82, 0.62), (0.7, 0.3), (0.55, 0.45), (0.4, 0.1), (0.0, 0.05)], 0.2, 0.01).at(ry=0 if q > 0 else 180).at(s=s).at(x + q * 0.025 * s, y + 0.12 * s, z), b)


@scene('GALLERY')
def gallery(w):
    """Today's gallery: paintings of the estuary on white walls, a bronze on a plinth, pots on another, one on an easel."""
    room(w, back='#f2f0ec', high=1.31, bed='#cfc4b2', panel=False, lamp=2.8)
    for x, ww, h, k, fr in ((0.42, 0.62, 0.48, 1, None), (1.28, 0.78, 0.56, 0, '#1c1c1c'), (2.02, 0.34, 0.42, 2, '#f2efe8'), (2.6, 0.56, 0.44, 3, None)):
        canvas(w, x, 1.0 - h, 0.765, ww, h, k, frame=fr, seed=3)
        price(w, ['£1,250', '£2,400', '£650', '£1,800'][k % 4], x + ww / 2 - 0.05, 0.95 - h - 0.06, 0.76, 0.055, lean=2)
    canvas(w, 0.42, 0.58, 0.765, 0.24, 0.24, 4, frame='#b08a5e', seed=5), canvas(w, 2.6, 0.58, 0.765, 0.28, 0.2, 2, frame='#1c1c1c', seed=9)
    white = w.mat('#f4f2ee', 0.3, 0.4)
    w.add(rbox(0.3, 0.52, 0.3, 0.006).at(0.85, 0, 0.42), white)
    cormorant(w, 0.85, 0.52, 0.42, 1.15)
    w.add(rbox(0.42, 0.32, 0.3, 0.006).at(2.25, 0, 0.4), white)
    for i, (dx, c, sc) in enumerate(((-0.12, '#3a6a7a', 1.0), (0.0, '#d8ccb4', 1.4), (0.12, '#2a2a2a', 0.8))):
        w.add(lathe([(0.03, 0), (0.06, 0.04), (0.07, 0.12), (0.04, 0.2), (0.022, 0.24), (0.026, 0.26), (0.02, 0.26), (0, 0.04)], 30).at(s=sc).at(2.25 + dx, 0.32, 0.4 + 0.03 * (i % 2)), w.mat(c, 1, 0.15, 0.05, 120, 0.4, 25))
    # An easel near the glass with a harbour on it.
    oak = wood(w, '#b08a5e', 0.3)
    ex = 1.55
    for q in (-1, 1):
        w.add(tube([(ex + q * 0.2, 0, 0.3), (ex + q * 0.04, 1.0, 0.24)], 0.012, 8), oak)
    w.add(tube([(ex, 0, 0.44), (ex, 0.9, 0.26)], 0.012, 8), oak), w.add(box(0.44, 0.03, 0.05).at(ex, 0.36, 0.25), oak)
    canvas(w, ex, 0.39, 0.24, 0.42, 0.34, 1, lean=-8, seed=11)
    sign(w, [('ORIGINAL ART', 1.5), ('BY LOCAL ARTISTS', 1)], 2.62, 0.0, 0.08, 0.32, 0.46, hang=0)


# ----------------------------------------------------------------------------------------------------------- ice cream
FLAVOURS = ['#f4ead0', '#e8a4ac', '#bcd08c', '#5a3420', '#c4e6d4', '#f2e28a', '#d8a060', '#7a3a6a', '#f8f0dc', '#e8c8a0']
WAFFLE = check('#dca462', '#b88040', 20)


def cone(w, x, y, z, flavour=None, s=1.0, scoops=1):
    """A wafer cone, stood up; a scoop or two in it."""
    w.add(lathe([(0.0, 0.0), (0.032, 0.12), (0.035, 0.122), (0.035, 0.13), (0.0, 0.13)], 20).at(s=s).at(x, y, z), w.mat('#ffffff', 0.1, 0.6, 0.3, 200, tex=WAFFLE))
    for k in range(scoops if flavour is not None else 0):
        c = FLAVOURS[(flavour + k * 3) % len(FLAVOURS)]
        w.add(lump(0.038, 0.032, 0.038, flavour * 7 + k, 0.16, 16).at(s=s).at(x, y + (0.14 + 0.05 * k) * s, z), w.mat(c, 0.3, 0.45, 0.2, 140))


@scene('ICE CREAM')
def icecream(w):
    """Today's ice-cream parlour: a cabinet of tubs under a curved glass, cones in a stand, tubs to take home."""
    room(w, back='#cfe4dc', high=1.31, bed='#ebe6dc', panel=False, lamp=2.6)
    metro(w, to=0.7)
    st, en = w.metal('#d8dad8', 0.15), w.mat('#f4f2ee', 1, 0.1)
    w.add(rbox(2.7, 0.6, 0.3, 0.012).at(1.5, 0, 0.6), en), w.add(box(2.7, 0.08, 0.005).at(1.5, 0.08, 0.448), w.mat('#7ab8a8', 0.8, 0.2))
    w.add(rbox(2.72, 0.02, 0.32, 0.006).at(1.5, 0.6, 0.6), st)
    for i in range(10):  # the tubs, each heaped, a flake or a berry on some
        x = 0.27 + i * 0.274
        w.add(rbox(0.26, 0.06, 0.2, 0.008).at(x, 0.57, 0.6), st)
        c = FLAVOURS[i % len(FLAVOURS)]
        w.add(lump(0.12, 0.045, 0.085, i * 13, 0.12, 20).bend(lambda v: v * np.stack([np.ones(len(v)), (v[:, 1] > 0) * 0.9 + 0.1, np.ones(len(v))], 1)).at(x, 0.63, 0.6), w.mat(c, 0.35, 0.45, 0.25, 140))
        if i % 3 == 0:
            w.add(box(0.012, 0.05, 0.06).at(rz=20).at(x + 0.03, 0.66, 0.58), w.mat('#d8a058', 0.1, 0.6))
        elif i % 3 == 1:
            for j in range(3):
                w.add(ell(0.012, n=8).at(x - 0.03 + j * 0.03, 0.675, 0.58 + 0.01 * j), w.mat(['#a8182a', '#2a1a3a', '#e8c84a'][i % 3], 0.8, 0.2))
    g = grid(30, 10, lambda u, v: (0.15 + u * 2.7, 0.62 + 0.3 * np.sin(v * math.pi / 2), 0.45 + 0.2 * (1 - np.cos(v * math.pi / 2))))
    w.add(g, w.glass('#f2faf8'))
    # At the glass: cones in a stand, a stack of empty ones, tubs to take home, a jar of wafers.
    w.add(rbox(0.5, 0.06, 0.12, 0.01).at(0.55, 0, 0.18), wood(w, '#c8a880', 0.3))
    for j in range(5):
        cone(w, 0.35 + j * 0.1, 0.04, 0.18, j * 2, 1.0, 1 + j % 2)
    for j in range(7):
        w.add(lathe([(0.0, 0.0), (0.032, 0.12), (0.035, 0.122), (0.035, 0.13), (0.03, 0.13), (0.0, 0.01)], 20).at(1.15, 0.03 * j, 0.2), w.mat('#ffffff', 0.1, 0.6, 0.3, 200, tex=WAFFLE))
    for j in range(5):
        x = 1.6 + j * 0.15
        w.add(cyl(0.06, 0.1, 24).at(x, 0, 0.2 + 0.04 * (j % 2)), w.mat(['#f4ead0', '#e8a4ac', '#5a3420', '#c4e6d4', '#f2e28a'][j], 0.6, 0.3))
        w.add(cyl(0.062, 0.012, 24).at(x, 0.1, 0.2 + 0.04 * (j % 2)), w.mat('#f4f2ee', 0.6, 0.3))
    jar(w, 2.62, 0, 0.2, ['#d8a058', '#c89048'], 1.2, n=40, big=0.016, lid='#f4f2ee')
    sign(w, [('ICE CREAM', 1.6, '#2a6a62'), ('MADE IN DEVON', 1)], 1.95, 0.84, 0.24, 0.4, 0.44)
    price(w, '£3.50', 0.55, 0.06, 0.12, 0.1), price(w, '£6', 2.0, 0.12, 0.12, 0.09)
