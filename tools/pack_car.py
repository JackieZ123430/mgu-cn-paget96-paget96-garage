#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only
# Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
"""Pack the rendered car turntable into assets/car/garage_car.bin (read by lib/car3d.js).

    python tools/pack_car.py <render dir> [--out assets/car/garage_car.bin]

<render dir> holds side/ (14 degrees up) and top/ (from above) from tools/car/render.py (Blender): PNG frames with a transparent
background and meta.json (where lamps, wheels and the exhaust land on each frame).

Every set (a camera height) is cut to the box that holds the car in all of its frames, so each frame
of a set has the same size: the renderer then only overwrites the picture as the car turns. Two sizes
per set, L and S; pixels are premultiplied RGBA (the renderer blends GL_ONE, 1 - alpha), each frame
Sub filtered (as PNG) and deflated on its own.

File: b'G20CAR04', uint32 LE index length, index JSON (utf-8), then the deflated frames.
"""
import json
import math
import os
import sys
import zlib

import numpy as np

from PIL import Image, ImageChops

SIZES = {'L': 960, 'S': 480}       # frame width before the cut, in screen pixels
# the tall pictures (nose up: the car from above, its cabin) are narrower
SIZES_TALL = {'L': 420, 'S': 240}


def load_set(d):
    meta = json.load(open(os.path.join(d, 'meta.json'), encoding='utf-8'))
    frames = []
    for fr in meta['frames']:
        im = Image.open(os.path.join(d, fr['name'] + '.png')).convert('RGBA')
        frames.append((fr, im))
    return meta, frames


def subfilter(a, clip=False):
    """Each byte less the one left of it in its row (PNG's Sub filter): the frames deflate about a quarter smaller.
    clip: the faintest of the floor's shadow (alpha under 24) goes, it only spreads the picture wide."""
    a = a.copy()
    if clip:
        a[a[..., 3] < 24] = 0
    if a.ndim == 2:
        a = a[..., None]
    d = a.astype(np.int16)
    d[:, 1:] -= a[:, :-1].astype(np.int16)
    return (d % 256).astype(np.uint8).tobytes()


def pack_set(meta, frames, d, size_name, blobs, off):
    W = (SIZES_TALL if meta['h'] > meta['w'] else SIZES)[size_name]
    k = W / meta['w']
    H = round(meta['h'] * k)
    groups = meta.get('groups', [])
    small = []
    box = None
    for fr, im in frames:
        s = im.convert('RGBa').resize((W, H), Image.LANCZOS)      # premultiplied while it is scaled
        a = s.getchannel('a').point(lambda v: 255 if v >= 24 else 0)
        b = a.getbbox()
        if b:
            box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
        small.append((fr, s))
    x0, y0, x1, y1 = box
    x0, y0, x1, y1 = max(0, x0 - 2), max(0, y0 - 2), min(W, x1 + 2), min(H, y1 + 2)
    pxm = max(meta['w'], meta['h']) / (36 / 70 * 13.5) * k          # screen px per metre at the car (camera 70 mm, 13.5 m away)
    out = {'w': x1 - x0, 'h': y1 - y0, 'cx': W / 2 - x0, 'cy': H / 2 - y0, 'pxm': round(pxm, 2), 'groups': groups, 'frames': []}

    def put(raw):
        nonlocal off
        z = zlib.compress(raw, 9)
        blobs.append(z)
        o = [off, len(z)]
        off += len(z)
        return o

    def gray(path):
        # one byte a pixel: the brightest of its channels (the mask is white, a lamp's light white)
        if not os.path.isfile(path):
            return None
        g = Image.open(path).convert('RGB').resize((W, H), Image.LANCZOS)
        r, gg, b = g.split()
        m = ImageChops.lighter(ImageChops.lighter(r, gg), b).crop((x0, y0, x1, y1))
        return subfilter(np.asarray(m))

    for fr, s in small:
        rec = {'yaw': fr['yaw']}
        rec['b'] = put(subfilter(np.asarray(s.crop((x0, y0, x1, y1))), clip=True))   # RGBa: premultiplied bytes
        m = gray(os.path.join(d, fr['name'] + '_paint.png'))
        if m is not None:
            rec['m'] = put(m)
        ov = {}
        for g in groups:
            o = gray(os.path.join(d, fr['name'] + '_' + g + '.png'))
            if o is not None and max(o) > 8:
                ov[g] = put(o)
        if ov:
            rec['o'] = ov
        pts = {n: [round(p[0] * k - x0, 1), round(p[1] * k - y0, 1), 1 if p[2] else 0] for n, p in fr['pts'].items()}
        hubs = [pts[h] for h in ('hub_lf', 'hub_rf', 'hub_lr', 'hub_rr') if h in pts]
        if hubs:
            # the ground under the middle of the car (hubs are 0.33 m up): where the floor glow goes
            gx = sum(h[0] for h in hubs) / len(hubs)
            gy = sum(h[1] for h in hubs) / len(hubs) + 0.33 * math.cos(math.radians(fr['elev'])) * pxm
            pts['ground'] = [round(gx, 1), round(gy, 1), 1]
        rec['p'] = pts
        out['frames'].append(rec)
    return out, off


def main(argv):
    if not argv:
        sys.exit(__doc__)
    src = argv[0]
    dst = argv[argv.index('--out') + 1] if '--out' in argv else os.path.join(os.path.dirname(__file__), '..', 'assets', 'car', 'garage_car.bin')
    index = {'v': 4, 'sets': {}}
    blobs, off = [], 0
    for name, elev in (('side', 14), ('top', 90), ('topv', 90), ('cabin', 90)):
        d = os.path.join(src, name)
        if not os.path.isdir(d):
            continue
        meta, frames = load_set(d)
        index['sets'][name] = {'elev': elev, 'step': (frames[1][0]['yaw'] - frames[0][0]['yaw']) if len(frames) > 1 else 360}
        for sz in SIZES:
            index['sets'][name][sz], off = pack_set(meta, frames, d, sz, blobs, off)
            print('%s %s: %d frames %dx%d, %.2f MB so far' % (name, sz, len(frames), index['sets'][name][sz]['w'], index['sets'][name][sz]['h'], off / 1e6))
    ib = json.dumps(index, separators=(',', ':')).encode('utf-8')
    os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True)
    with open(dst, 'wb') as f:
        f.write(b'G20CAR04')
        f.write(len(ib).to_bytes(4, 'little'))
        f.write(ib)
        for z in blobs:
            f.write(z)
    print('wrote %s (%.2f MB)' % (dst, os.path.getsize(dst) / 1e6))


if __name__ == '__main__':
    main(sys.argv[1:])
