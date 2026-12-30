"""Gull Britannia: (vitrine) the window dresser's kit: shapes, papers, cloths and cards for a shop window, in metres.

x runs along the glass, y up from the window's bed, z in from the glass. Everything is a mesh (points, faces, uv, smooth or not)
that a Window places with a material; scenes.py sets out the displays and make.py has them traced (trace.cpp) and packed.
All of it is made here: no photograph, no scan and no outside shape.
"""
import json
import math
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
WORDS = json.load(open(os.path.join(ROOT, 'src/render/fabric/windowWords.json'), encoding='utf8'))
SAID = set()

WIDE, HIGH = 3.0, 1.31  # goods.ts GOODS_WIDE; the opening from the cill to the top of the small lights
FALL, SEEN = 0.25, 1.44  # goods.ts GOODS_FALL, GOODS_SEEN

FACES = {
    'show': '/usr/share/fonts/truetype/crosextra/Caladea-BoldItalic.ttf',
    'serif': '/usr/share/fonts/truetype/crosextra/Caladea-Bold.ttf',
    'sans': '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
    'plain': '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
}


def font(name, px):
    return ImageFont.truetype(FACES[name], max(6, int(px)))


def lin(c):
    """An sRGB colour (0..255 or '#rrggbb') as linear light."""
    if isinstance(c, str):
        c = tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))
    c = np.asarray(c, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def say(text):
    """Every word painted in a window is in src/render/fabric/windowWords.json, or it is not painted.
    SailSim: and it is painted as today's word (WORDS['today']): no shillings and pence, nothing of the 1967 that Gull
    Britannia imagines, nothing in Russian."""
    if text not in WORDS['cards'] and text not in WORDS['russian']:
        if '--learn' not in sys.argv:
            raise SystemExit(f'not in windowWords.json: {text!r}')
    SAID.add(text)
    now = WORDS.get('today', {}).get(text, text)
    if any('\u0400' <= ch <= '\u04ff' for ch in now):
        raise SystemExit(f'SailSim: Russian in a window of today: {now!r}')
    return now


# ------------------------------------------------------------------------------------------------------------- shapes
class Mesh:
    def __init__(self, v, f, uv=None, smooth=True):
        self.v = np.asarray(v, float).reshape(-1, 3)
        self.f = np.asarray(f, int).reshape(-1, 3)
        self.uv = np.zeros((len(self.v), 2)) if uv is None else np.asarray(uv, float)
        self.smooth = smooth

    def at(self, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
        """Turned (degrees: rz, then rx, then ry), scaled and set down."""
        v = self.v * np.asarray(s, float)
        for ax, a in (('z', rz), ('x', rx), ('y', ry)):
            if a:
                c, q = math.cos(math.radians(a)), math.sin(math.radians(a))
                m = {'x': [[1, 0, 0], [0, c, -q], [0, q, c]], 'y': [[c, 0, q], [0, 1, 0], [-q, 0, c]], 'z': [[c, -q, 0], [q, c, 0], [0, 0, 1]]}[ax]
                v = v @ np.array(m).T
        return Mesh(v + [x, y, z], self.f, self.uv, self.smooth)

    def bend(self, fn):
        return Mesh(fn(self.v.copy()), self.f, self.uv, self.smooth)


def join(*ms):
    v, f, uv, n = [], [], [], 0
    for m in ms:
        v.append(m.v), f.append(m.f + n), uv.append(m.uv)
        n += len(m.v)
    return Mesh(np.vstack(v), np.vstack(f), np.vstack(uv), all(m.smooth for m in ms))


def grid(nu, nv, fn, uv=True):
    """A sheet: fn(u, v arrays) gives x, y, z."""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
    p = np.stack([np.broadcast_to(q, u.shape) for q in fn(u, v)], -1).reshape(-1, 3)
    i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)[None]).reshape(-1)
    f = np.vstack([np.stack([i, i + 1, i + nu + 2], 1), np.stack([i, i + nu + 2, i + nu + 1], 1)])
    return Mesh(p, f, np.stack([u.reshape(-1), v.reshape(-1)], 1))


def box(w, h, d):
    """Standing on its middle; uv whole on every face."""
    a, b = w / 2, d / 2
    q = []
    for n in ([(-a, 0, -b), (a, 0, -b), (a, h, -b), (-a, h, -b)], [(a, 0, b), (-a, 0, b), (-a, h, b), (a, h, b)], [(-a, 0, b), (-a, 0, -b), (-a, h, -b), (-a, h, b)],
              [(a, 0, -b), (a, 0, b), (a, h, b), (a, h, -b)], [(-a, h, -b), (a, h, -b), (a, h, b), (-a, h, b)], [(-a, 0, b), (a, 0, b), (a, 0, -b), (-a, 0, -b)]):
        q += n
    f = [[k + i for i in t] for k in range(0, 24, 4) for t in ((0, 1, 2), (0, 2, 3))]
    return Mesh(q, f, [(0, 0), (1, 0), (1, 1), (0, 1)] * 6, False)


def rbox(w, h, d, r=0.01, n=4):
    """A box with rounded edges, standing on its middle."""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)
    out = []
    t = np.concatenate([np.linspace(-1, -0.5, n + 1) , np.linspace(0.5, 1, n + 1)])
    k = len(t) - 1
    for ax in range(3):
        for sg in (-1, 1):
            def fn(u, v, ax=ax, sg=sg):
                a, b = t[np.rint(u * k).astype(int)], t[np.rint(v * k).astype(int)]
                e = [None] * 3
                e[ax], e[(ax + 1) % 3], e[(ax + 2) % 3] = np.full(a.shape, float(sg)), a * sg, b
                half = [w / 2 - r, h / 2 - r, d / 2 - r]
                sgn = [np.sign(q) for q in e]
                m = [np.where(np.abs(q) >= 0.5, (np.abs(q) - 0.5) * 2, 0) * s for q, s in zip(e, sgn)]
                m[ax] = np.full(a.shape, float(sg))
                L = np.sqrt(m[0] ** 2 + m[1] ** 2 + m[2] ** 2)
                return [s * hf + r * q / L for s, hf, q in zip(sgn, half, m)]
            g = grid(k, k, fn)
            out.append(g)
    m = join(*out).at(0, h / 2, 0)
    m.uv = np.stack([m.v[:, 0] / w + 0.5, m.v[:, 1] / h], 1)
    return m


def lathe(prof, seg=28, wob=0):
    """Turned about y: prof is (radius, height) from the bottom; a repeated point makes a hard edge."""
    prof = np.asarray(prof, float)
    parts, start = [], 0
    for i in range(1, len(prof) + 1):
        if i == len(prof) or np.allclose(prof[i], prof[i - 1]):
            p = prof[start:i]
            start = i
            if len(p) < 2:
                continue
            L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])

            def fn(u, v, p=p):
                k = np.rint(v * (len(p) - 1)).astype(int)
                a = u * 2 * math.pi
                r = p[k, 0] * (1 + wob * np.sin(3 * a))
                return -np.sin(a) * r, p[k, 1], np.cos(a) * r
            m = grid(seg, len(p) - 1, fn)
            m.uv[:, 1] = np.repeat(L / max(L[-1], 1e-9), seg + 1)
            parts.append(m)
    return join(*parts)


def cyl(r, h, seg=24, top=True, r2=None):
    r2 = r if r2 is None else r2
    p = [(r, 0), (r2, h)] + ([(r2, h), (0, h)] if top else [])
    return lathe(p, seg)


def ell(a, b=None, c=None, n=16):
    b, c = a if b is None else b, a if c is None else c
    return grid(n + 6, n, lambda u, v: (a * np.sin(v * math.pi) * np.cos(u * 2 * math.pi), -b * np.cos(v * math.pi), c * np.sin(v * math.pi) * np.sin(u * 2 * math.pi)))


def lump(a, b, c, seed, amount=0.12, n=18):
    """A ball that is not quite one: potatoes, buns, stones."""
    r = np.random.default_rng(seed)
    w = r.normal(size=(6, 3)) * 2.2
    ph = r.uniform(0, 6.28, 6)
    m = ell(1, 1, 1, n)
    k = 1 + amount * np.sin(m.v @ w.T + ph).sum(1) / 3
    return Mesh(m.v * k[:, None] * [a, b, c], m.f, m.uv)


def tube(pts, r, seg=8, close=False):
    p = np.asarray(pts, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
    up = np.array([0, 1, 0]) if abs(t[:, 1]).mean() < 0.8 else np.array([1, 0, 0])
    a = np.cross(t, up)
    a /= np.linalg.norm(a, axis=1)[:, None] + 1e-9
    b = np.cross(t, a)
    rr = np.broadcast_to(np.asarray(r, float), (len(p),))

    def fn(u, v):
        k = np.rint(v * (len(p) - 1)).astype(int)
        q = p[k] + (a[k] * np.cos(u * 2 * math.pi)[..., None] + b[k] * np.sin(u * 2 * math.pi)[..., None]) * rr[k][..., None]
        return q[..., 0], q[..., 1], q[..., 2]
    return grid(seg, len(p) - 1, fn)


def ring(R, r, n=40, seg=8):
    a = np.linspace(0, 2 * math.pi, n + 1)
    return grid(seg, n, lambda u, v: ((R + r * np.cos(u * 2 * math.pi)) * np.cos(v * 2 * math.pi), (R + r * np.cos(u * 2 * math.pi)) * np.sin(v * 2 * math.pi), r * np.sin(u * 2 * math.pi)))


def coil(R, r, h, turns, n=160, seg=6):
    a = np.linspace(0, turns * 2 * math.pi, n)
    return tube(np.stack([R * np.cos(a), np.linspace(0, h, n), R * np.sin(a)], 1), r, seg)


def puff(pts, w, thick, cell=0.004, folds=0, seed=1, flat=0.0, curve=True):
    """An outline filled out like a cushion: garments, joints, fish, shoes. pts are 0..1 (y up) in a square of w metres, or a list of
    outlines. Its uv is the square. `folds` ruffles it; `flat` keeps its middle level."""
    polys = pts if isinstance(pts[0][0], (tuple, list)) else [pts]
    n = int(w / cell)
    im = Image.new('L', (n * 4, n * 4))
    d = ImageDraw.Draw(im)
    for p in polys:
        q = smooth(p) if curve else p
        d.polygon([(x * n * 4, (1 - y) * n * 4) for x, y in [e[:2] for e in q]], fill=255)
    m = np.asarray(im.resize((n, n), Image.BOX), float)[::-1] / 255
    k = np.pad(m > 0.5, 1)
    phi = np.zeros(k.shape)
    # The rise of a stretched skin: Poisson's equation, coarse to fine enough for a cushion.
    for _ in range(int(min(700, 3 * n + 120))):
        q = (np.roll(phi, 1, 0) + np.roll(phi, -1, 0) + np.roll(phi, 1, 1) + np.roll(phi, -1, 1)) / 4 + 1e-3
        phi = np.where(k, q, 0)
    z = np.sqrt(phi / max(phi.max(), 1e-9))
    if flat:
        z = np.minimum(z / (1 - flat), 1)
        z = 1 - (1 - z) ** 2
    z = z * thick
    ny, nx = k.shape
    X, Y = np.meshgrid((np.arange(nx) - 0.5) * cell, (np.arange(ny) - 0.5) * cell)
    if folds:
        r = np.random.default_rng(seed)
        for _ in range(7):
            a, f, ph = r.uniform(-0.5, 0.5), r.uniform(9, 34), r.uniform(0, 6)
            z = z + (z > 0) * folds * np.sin((X * math.cos(a) + Y * math.sin(a)) * f + ph) * np.minimum(1, z / (thick * 0.6)) / 2.2
    v = np.stack([X, Y, -z], -1).reshape(-1, 3)
    back = np.stack([X, Y, z * 0.35], -1).reshape(-1, 3)
    i = np.arange(ny * nx).reshape(ny, nx)
    ok = (k | np.roll(k, -1, 0) | np.roll(k, -1, 1) | np.roll(np.roll(k, -1, 0), -1, 1))[:-1, :-1]
    a, b, c, e = i[:-1, :-1][ok], i[:-1, 1:][ok], i[1:, 1:][ok], i[1:, :-1][ok]
    f = np.vstack([np.stack([a, b, c], 1), np.stack([a, c, e], 1)])
    uv = np.stack([X / w, Y / w], -1).reshape(-1, 2)
    return join(Mesh(v, f, uv), Mesh(back, f[:, ::-1], uv)).at(-w / 2, 0, 0)


def smooth(p, n=8):
    """A closed curve through the points; a point given as (x, y, 1) is a corner."""
    p = [tuple(q) if len(q) == 3 else (*q, 0) for q in p]
    out, m = [], len(p)
    for i in range(m):
        a, b, c, d = (np.array(p[(i + k) % m][:2]) for k in (-1, 0, 1, 2))
        t1 = (c - a) / 2 * (0 if p[i][2] else 1)
        t2 = (d - b) / 2 * (0 if p[(i + 1) % m][2] else 1)
        for s in np.linspace(0, 1, n, endpoint=False):
            out.append(tuple((2 * s ** 3 - 3 * s ** 2 + 1) * b + (s ** 3 - 2 * s ** 2 + s) * t1 + (-2 * s ** 3 + 3 * s ** 2) * c + (s ** 3 - s ** 2) * t2))
    return out


# -------------------------------------------------------------------------------------------------------------- papers
def paper(w, h, ground='#efe6d0'):
    im = Image.new('RGB', (int(w), int(h)), ground)
    return im, ImageDraw.Draw(im)


def letters(d, text, x, y, px, face='show', fill='#1a1a1a', wide=None, anchor='mm'):
    """Words, shrunk to the width they are given."""
    text = say(text)  # SailSim: today's word
    f = font(face, px)
    if wide:
        w = d.textlength(text, font=f)
        if w > wide:
            f = font(face, px * wide / w)
    d.text((x, y), text, font=f, fill=fill, anchor=anchor)


def ticket(text, ground='#f4ecd6', ink='#8d1812', edge=None, face='show', shape=(120, 84)):
    im, d = paper(*shape, ground)
    if edge:
        d.rectangle([3, 3, shape[0] - 4, shape[1] - 4], outline=edge, width=4)
    letters(d, text, shape[0] / 2, shape[1] / 2, shape[1] * 0.78, face, ink, shape[0] * 0.86)
    return im


def showcard(lines, w=300, h=200, ground='#efe4c4', ink='#2a1c14', edge='#7a1f18', faces=None):
    """A sign-writer's card: its lines share the height by their weights. lines: text or (text, weight, face, ink)."""
    im, d = paper(w, h, ground)
    if edge:
        d.rectangle([5, 5, w - 6, h - 6], outline=edge, width=4)
    L = [(q, 1, 'show', ink) if isinstance(q, str) else (q[0], q[1], q[2] if len(q) > 2 else 'show', q[3] if len(q) > 3 else ink) for q in lines]
    tot = sum(q[1] for q in L)
    y, room = h * 0.09, h * 0.82
    for text, k, face, col in L:
        rh = room * k / tot
        letters(d, text, w / 2, y + rh / 2, rh * 0.8, face, col, w * 0.86)
        y += rh
    return im


def weave(a, b, n=32, size=256, vertical=True):
    """A striped cloth."""
    x = np.arange(size) * n // size % 2
    t = np.where(x[None, :, None], np.array(Image.new('RGB', (1, 1), a))[0, 0], np.array(Image.new('RGB', (1, 1), b))[0, 0])
    t = np.broadcast_to(t, (size, size, 3)).astype(np.uint8)
    return Image.fromarray(t if vertical else t.transpose(1, 0, 2).copy())


def check(a, b, n=8, size=256, mid=None):
    """Gingham or a chequer."""
    ca, cb = np.array(Image.new('RGB', (2, 1), a))[0, 0].astype(float), np.array(Image.new('RGB', (2, 1), b))[0, 0].astype(float)
    k = (np.arange(size) * n // size % 2).astype(float)
    m = (k[:, None] + k[None]) / 2 if mid is None else (k[:, None] + k[None]) % 2
    return Image.fromarray((ca * (1 - m[..., None]) + cb * m[..., None]).astype(np.uint8))


def print_cloth(ground, inks, seed, size=256, n=60, big=16):
    """A flowered print, the same edge to edge."""
    r = np.random.default_rng(seed)
    im, d = paper(size, size, ground)
    for _ in range(n):
        x, y, s, c = r.uniform(0, size), r.uniform(0, size), r.uniform(0.5, 1) * big, inks[r.integers(len(inks))]
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                for a in np.arange(5) * 1.257 + r.uniform(0, 0.1):
                    px, py = x + ox + math.cos(a) * s * 0.5, y + oy + math.sin(a) * s * 0.5
                    d.ellipse([px - s * 0.38, py - s * 0.38, px + s * 0.38, py + s * 0.38], fill=c)
    return im


def knit(ground, bands=(), size=256, rows=32, dark=0.72):
    """Stocking stitch: rows of little vees; bands are (from, to, colour) up the cloth."""
    im, d = paper(size, size, ground)
    for a, b, c in bands:
        d.rectangle([0, size * (1 - b), size, size * (1 - a)], fill=c)
    t = np.asarray(im, float)
    y, x = np.mgrid[0:size, 0:size]
    k = size / rows
    v = np.abs(((y + np.abs((x / k) % 1 - 0.5) * k * 1.4) / k) % 1 - 0.5) * 2
    m = np.minimum(1, dark + (1 - dark) * 1.4 * (1 - v ** 2))
    m *= np.where(np.abs((x / k) % 1 - 0.0) < 0.12, 0.8, 1)
    return Image.fromarray(np.clip(t * m[..., None], 0, 255).astype(np.uint8))


def rows_of(images, cols, gap=0, ground='#222222'):
    """Pictures side by side on one sheet (a rack of covers)."""
    w, h = images[0].size
    n = math.ceil(len(images) / cols)
    out = Image.new('RGB', (cols * (w + gap), n * (h + gap)), ground)
    for i, q in enumerate(images):
        out.paste(q, ((i % cols) * (w + gap), (i // cols) * (h + gap)))
    return out


# -------------------------------------------------------------------------------------------------------------- window
class Window:
    """One display: 3 m of window that begins again at its own edge."""

    def __init__(self, seed, deep=0.8):
        self.r = np.random.default_rng(seed)
        self.deep = deep
        self.mats, self.texs, self.keys = [], [], {}
        self.tri = []

    def tex(self, im):
        self.texs.append(im.convert('RGB'))
        return len(self.texs) - 1

    def mat(self, col='#ffffff', gloss=0.0, rough=0.4, bump=0.0, bs=60, mottle=0.0, ms=30, kind=0, tex=None, times=1.0):
        key = (str(col), gloss, rough, bump, bs, mottle, ms, kind, id(tex) if tex is not None else None, times)
        if key not in self.keys:
            t = -1 if tex is None else self.tex(tex)
            self.keys[key] = len(self.mats)
            self.mats.append((*(lin(col) * times), gloss, rough, bump, bs, mottle, ms, kind, t))
            self.keep = getattr(self, 'keep', []) + [tex]
        return self.keys[key]

    def metal(self, col='#d8d8d4', rough=0.25, **k):
        return self.mat(col, 1, rough, kind=1, **k)

    def glass(self, col='#f4fbf6'):
        return self.mat(col, 1, 0, kind=2)

    def lamp(self, col='#ffdca0', times=3):
        return self.mat(col, kind=3, times=times)

    def add(self, mesh, mat, **at):
        """Set a shape in the window. What crosses an end comes in again at the other."""
        m = mesh.at(**at) if at else mesh
        p = m.v[m.f]
        fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
        L = np.linalg.norm(fn, axis=1)
        ok = L > 1e-12
        if m.smooth:
            vn = np.zeros_like(m.v)
            # Points that lie together share their normal (a tube's seam, a ball's pole).
            key = np.round(m.v, 6)
            _, inv = np.unique(key, axis=0, return_inverse=True)
            inv = inv.reshape(-1)
            acc = np.zeros((inv.max() + 1, 3))
            for k in range(3):
                np.add.at(acc, inv[m.f[:, k]], fn)
            # A hard edge of a turned thing has the same place twice: keep each part's own.
            vn = acc[inv]
            own = np.zeros_like(m.v)
            for k in range(3):
                np.add.at(own, m.f[:, k], fn)
            a = vn / (np.linalg.norm(vn, axis=1)[:, None] + 1e-20)
            b = own / (np.linalg.norm(own, axis=1)[:, None] + 1e-20)
            vn = np.where(((a * b).sum(1) > 0.8)[:, None], a, b)
            n = vn[m.f]
        else:
            n = np.repeat(fn[:, None] / (L[:, None, None] + 1e-20), 3, 1)
        self.tri.append((p[ok], n[ok], m.uv[m.f][ok], mat))
        return self

    def write(self, path):
        p = np.concatenate([t[0] for t in self.tri]).astype(np.float32)
        n = np.concatenate([t[1] for t in self.tri]).astype(np.float32)
        uv = np.concatenate([t[2] for t in self.tri]).astype(np.float32)
        mat = np.concatenate([np.full(len(t[0]), t[3], np.int32) for t in self.tri])
        # Three windows side by side, so far as they are seen or lit from the middle one.
        parts = [(p, n, uv, mat)]
        for s in (-WIDE, WIDE):
            q = p + np.array([s, 0, 0], np.float32)
            near = (q[:, :, 0].max(1) > -1.2) & (q[:, :, 0].min(1) < WIDE + 1.2)
            parts.append((q[near], n[near], uv[near], mat[near]))
        p, n, uv, mat = (np.concatenate([q[k] for q in parts]) for k in range(4))
        rec = np.zeros(len(p), np.dtype([('p', '<f4', 9), ('n', '<f4', 9), ('uv', '<f4', 6), ('m', '<i4')]))
        rec['p'], rec['n'], rec['uv'], rec['m'] = p.reshape(-1, 9), n.reshape(-1, 9), uv.reshape(-1, 6), mat
        with open(path, 'wb') as f:
            f.write(struct.pack('<5f3i', WIDE, HIGH, self.deep + 0.02, FALL, SEEN, len(rec), len(self.mats), len(self.texs)))
            f.write(rec.tobytes())
            for m in self.mats:
                f.write(struct.pack('<9f2i', *(float(q) for q in m[:9]), int(m[9]), int(m[10])))
            for t in self.texs:
                f.write(struct.pack('<2i', *t.size) + t.tobytes())
        return len(rec)
