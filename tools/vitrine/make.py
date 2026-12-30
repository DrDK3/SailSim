"""Gull Britannia: (vitrine) the shop windows' displays, from their scenes to the sheet that ships.

    python3 -I -B tools/vitrine/make.py draw <folder> [TRADE ...] [--quick]   traces the displays (all, or those named) into <folder>
    python3 -I -B tools/vitrine/make.py pack <folder>                         the sheets in public/windows/ from them

It needs g++, numpy and Pillow (all on the machine that made the sheet; nothing here runs in the game or in CI). About a
minute a display on four slow cores. The layout is goods.ts's: src/render/fabric/windowSheet.json, which tests/fabric/shopWindows.test.ts reads too.
"""
import base64
import json
import os
import subprocess
import sys
import time

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

import kit  # noqa: E402
import scenes  # noqa: E402

LAY = json.load(open(os.path.join(kit.ROOT, 'src/render/fabric/windowSheet.json'), encoding='utf8'))
TW, TH, GX, GY, COLS = LAY['tile'][0], LAY['tile'][1], LAY['gutter'][0], LAY['gutter'][1], LAY['cols']
NAMES = LAY['tiles']
IW, IH = TW - 2 * GX, TH - 2 * GY
DEPTH = LAY['depth']


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def calm(a, passes=4):
    """Takes the tracer's grain out: the light alone is smoothed (the picture over the colour of what is seen), by a filter
    that widens a pass at a time and keeps to one surface (its depth, its slope, its colour) and to what the grain allows."""
    own, n, z = a[..., 4:7] + 0.02, a[..., 7:10], a[..., 3:4]
    c = np.minimum(a[..., :3], 6) / own
    var = a[..., 10:11] / own[..., 1:2] ** 2
    k5 = np.array([1, 4, 6, 4, 1]) / 16
    X = np.arange(c.shape[1])
    for p in range(passes):
        st = 1 << p
        tot, w, v2 = 0, 0, 0
        blur = sum(var[np.clip(np.arange(c.shape[0]) + dy, 0, c.shape[0] - 1)][:, (X + dx) % c.shape[1]] for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9
        sd = np.sqrt(blur) * 2.2 + 0.004
        y = c.mean(-1, keepdims=True)
        for dy in range(-2, 3):
            ys = np.clip(np.arange(c.shape[0]) + dy * st, 0, c.shape[0] - 1)
            for dx in range(-2, 3):
                xs = (X + dx * st) % c.shape[1]
                g = lambda q: q[ys][:, xs]
                k = k5[dy + 2] * k5[dx + 2] * np.exp(-np.abs(g(y) - y) / sd - np.abs(g(z) - z) / (0.012 * st) - ((g(n) - n) ** 2).sum(-1, keepdims=True) / 0.12 - ((g(own) - own) ** 2).sum(-1, keepdims=True) / 0.06)
                tot, w, v2 = tot + g(c) * k, w + k, v2 + g(var) * k * k
        c, var = tot / w, v2 / w ** 2
    return np.concatenate([c * own, z], -1)


def draw(folder, names, quick):
    os.makedirs(folder, exist_ok=True)
    exe = os.path.join(folder, 'trace')
    src = os.path.join(HERE, 'trace.cpp')
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(src):
        subprocess.run(['g++', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-o', exe, src], check=True)
    for name in names:
        t = time.time()
        fn, deep = scenes.SCENES[name]
        w = kit.Window(1967 + NAMES.index(name) * 7919, deep)
        fn(w)
        n = w.write(os.path.join(folder, 'scene.bin'))
        t1 = time.time()
        W, H = (IW, IH)
        out = os.path.join(folder, name.replace(' ', '_').replace("'", '') + '.bin')
        subprocess.run([exe, os.path.join(folder, 'scene.bin'), out, str(W), str(H), '20' if quick else '160'], check=True)
        a = calm(np.fromfile(out, np.float32).reshape(H, W, 11))
        if not quick:
            np.savez_compressed(out[:-4] + '.npz', a.astype(np.float16))
        os.remove(out)
        os.remove(os.path.join(folder, 'scene.bin'))
        Image.fromarray((srgb(a[::-1, :, :3]) * 255).astype(np.uint8)).save(out[:-4] + '.png')
        print(f'{name}: {n} triangles, {t1 - t:.1f} s to set out, {time.time() - t1:.1f} s to draw, mean {a[..., :3].mean():.3f}', flush=True)


def grade(c):
    """The tracer's light as the sheet's colour: a dark display opened up a little, the strongest colours held, the lights rolled off."""
    c = np.clip(c, 0, None)
    c = c * float(np.clip((0.19 / max(c.mean(), 1e-3)) ** 0.5, 0.95, 1.55))
    y = (c * [0.21, 0.72, 0.07]).sum(-1, keepdims=True)
    c = y + (c - y) * 0.86
    return np.where(c < 0.6, c, 0.6 + 0.4 * (1 - np.exp(-(c - 0.6) / 0.4)))


def pack(folder, missing_ok=False):
    """The sheets the game fetches: colour, and in the alpha how far back each thing stands (LAY['least'] at LAY['depth'] metres)."""
    rows = LAY['rows']
    c = np.zeros((rows * TH, COLS * TW, 3), np.float32)
    z = np.zeros((rows * TH, COLS * TW), np.float32)
    for i, name in enumerate(NAMES):
        p = os.path.join(folder, name.replace(' ', '_').replace("'", '') + '.npz')
        if not os.path.exists(p) and missing_ok:
            p = os.path.join(folder, 'BAKER.npz')
        a = np.load(p)['arr_0'].astype(np.float32)[::-1]
        # The lamp's tube at the window's head, 5 mm of white, was a broken line through every transom light: only its light is wanted.
        tube = np.where((a[:IH // 6, :, 3] < 0.12).mean(1) > 0.6)[0]
        if len(tube):
            a[max(tube[0] - 1, 0):tube[-1] + 2] = a[tube[-1] + 2]
        ys, xs = np.clip(np.arange(TH) - GY, 0, IH - 1), (np.arange(TW) - GX) % IW
        a = a[ys][:, xs]
        y, x = i // COLS * TH, i % COLS * TW
        c[y:y + TH, x:x + TW], z[y:y + TH, x:x + TW] = grade(a[..., :3]), a[..., 3]
    r = np.random.default_rng(1967)

    def save(c, z, name):
        rgb = np.clip(srgb(c) * 255 + r.uniform(-0.5, 0.5, c.shape[:2] + (1,)) + 0.5, 0, 255).astype(np.uint8)
        al = np.clip(255 - (255 - LAY['least']) * np.clip(z / DEPTH, 0, 1) + 0.5, LAY['least'], 255).astype(np.uint8)
        # Every step kept (4 mm): the format's own saving on the alpha left twelve depths in all, and a ticket with two depths
        # down its face came out twice.
        out = os.path.join(kit.ROOT, 'public/windows', name)
        Image.fromarray(np.dstack([rgb, al]), 'RGBA').save(out, quality=82, alpha_quality=100, method=6, exact=True)
        print(name, os.path.getsize(out) // 1024, 'kB', c.shape[1], 'by', c.shape[0])
    save(c, z, 'displays.webp')
    half = lambda q: q.reshape(q.shape[0] // 2, 2, q.shape[1] // 2, 2, -1).mean((1, 3))
    # A half's depth is the nearest of its four: a mean of near and far is a thing that is not there.
    zh = z.reshape(z.shape[0] // 2, 2, z.shape[1] // 2, 2).min((1, 3))
    save(half(c), zh, 'displays-half.webp')
    bw, bh = LAY['blurred']
    b = c.reshape(rows * bh, TH // bh, COLS * bw, TW // bw, 3).mean((1, 3))
    LAY['blur'] = base64.b64encode((srgb(b) * 255 + 0.5).astype(np.uint8).tobytes()).decode()
    t = LAY.pop('tiles')
    LAY['tiles'] = t
    with open(os.path.join(kit.ROOT, 'src/render/fabric/windowSheet.json'), 'w', encoding='utf8') as f:
        json.dump(LAY, f, ensure_ascii=False, indent=1)
        f.write('\n')


if __name__ == '__main__':
    a = [q for q in sys.argv[1:] if not q.startswith('--')]
    if a[0] == 'words':  # sets every display out and says what is painted and not listed, and what is listed and not painted
        for n in NAMES:
            scenes.SCENES[n][0](kit.Window(1, scenes.SCENES[n][1]))
        listed = set(kit.WORDS['cards']) | set(kit.WORDS['russian'])
        print(json.dumps({'not listed': sorted(kit.SAID - listed), 'not painted': sorted(listed - kit.SAID)}, ensure_ascii=False, indent=1))
    if a[0] == 'pack':
        pack(a[1], '--missing' in sys.argv)
    if a[0] == 'draw':
        draw(a[1], a[2:] or NAMES, '--quick' in sys.argv)
