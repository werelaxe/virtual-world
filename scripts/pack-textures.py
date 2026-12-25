#!/usr/bin/env python3
"""Pack the photo textures of the walls and the ground: raw CC0 materials -> public/data/textures/.

    .venv/bin/python -I scripts/pack-textures.py [--cache=.cache/textures] [--only=asphalt,brick]

Sources are ambientCG and Poly Haven only (both CC0); `docs/textures.md` lists them. Downloads are untrusted data: each
asset gets its own folder in the cache, nothing in it is ever run, only the named pictures are read.

What the runtime wants from a photo is its GRAIN, not its colour (the colour of a house or a street is ours): so
every picture is turned to linear light, divided by its own low frequencies (no patch of light or dirt that would show
the tiling), brought to the mean 1 and written as a ratio. Relief is kept as slopes, roughness as the difference from
its mean. Per material two files of SIZE pixels a side:

    <name>.color.webp    RGB = ratio to the mean, linear, 0..2 as 0..255
    <name>.relief.webp   grey, three pictures one above the other: slope along u, slope along v (-1..1 as 0..255),
                         and at half size the roughness difference (-0.5..0.5 as 0..255) in the left of the last band

Row 0 is the BOTTOM of the photograph (v grows upwards, as the wall does). `index.json`: names in layer order, metres a
side, mean colour, source, sha256. src/render/phototex.js repeats names and metres (a test compares them).
"""
import hashlib
import io
import json
import os
import sys
import urllib.request
import zipfile

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'data', 'textures')
SIZE = 1024
LIMIT = 9 * 1024 * 1024

# In layer order: do not reorder without src/render/phototex.js. `crop`: x, y, side in pixels of the source (a piece of one
# slab or block, made seamless here); without it the photo tiles by itself. `metres`: real side of what is packed.
# `smooth`: features larger than this share of the side are taken out. `gain`: contrast of the ratio.
# `relief`: strength of the slopes; `relief_from`: slopes and roughness of another cut or asset.
LAYERS = [
    dict(name='asphalt', lib='ambientcg', id='Asphalt023S', res='1K', metres=1.25, smooth=0.12, gain=1.0, chroma=0.6, relief=1.0),
    dict(name='asphaltFine', lib='ambientcg', id='Asphalt020S', res='1K', metres=1.85, smooth=0.12, gain=1.0, chroma=0.6, relief=1.0),
    dict(name='graniteGrey', lib='ambientcg', id='Granite002B', res='1K', metres=0.7, smooth=0.05, gain=0.85, chroma=1.0, relief=1.5,
         relief_from=dict(lib='polyhaven', id='granite_tile_03', res='4k', crop=(2790, 60, 1230))),
    dict(name='graniteRed', lib='polyhaven', id='granite_tile_03', res='4k', crop=(65, 2110, 1230), metres=0.54, smooth=0.15, gain=0.8, chroma=0.6, relief=1.5),
    dict(name='limestone', lib='polyhaven', id='sandstone_blocks_08', res='4k', crop=(1430, 860, 740), metres=0.7, smooth=0.25, gain=1.6, chroma=0.8, relief=1.0,
         relief_from=dict(lib='polyhaven', id='beige_wall_002', res='4k', crop=(300, 12, 1000))),
    dict(name='plaster', lib='polyhaven', id='painted_plaster_wall', res='2k', crop=(0, 0, 1229), metres=1.2, smooth=0.12, gain=1.0, chroma=0.5, relief=1.0),
    dict(name='plasterRough', lib='polyhaven', id='white_plaster_02', res='2k', metres=1.0, smooth=0.1, gain=1.0, chroma=0.5, relief=1.0),
    dict(name='brick', lib='ambientcg', id='Bricks085', res='1K', metres=2.2, smooth=0.35, gain=1.0, chroma=1.0, relief=1.0),
]
MAPS = {'ambientcg': dict(color='_Color.jpg', normal='_NormalGL.jpg', rough='_Roughness.jpg'),
        'polyhaven': dict(color='Diffuse', normal='nor_gl', rough='Rough')}


def fetch(url, path):
    if not os.path.exists(path):
        print('  get', url)
        req = urllib.request.Request(url, headers={'User-Agent': 'texture-packer/1.0'})
        with urllib.request.urlopen(req, timeout=180) as r:
            data = r.read()
        with open(path + '.part', 'wb') as f:
            f.write(data)
        os.replace(path + '.part', path)
    with open(path, 'rb') as f:
        return f.read()


def load(cache, src):
    """The three maps of an asset as bytes, with the sha256 of each."""
    d = os.path.join(cache, src['lib'] + '-' + src['id'])
    os.makedirs(d, exist_ok=True)
    names = MAPS[src['lib']]
    out = {}
    if src['lib'] == 'ambientcg':
        z = zipfile.ZipFile(io.BytesIO(fetch(f"https://ambientcg.com/get?file={src['id']}_{src['res']}-JPG.zip", os.path.join(d, src['res'] + '.zip'))))
        for k, suffix in names.items():
            member = [n for n in z.namelist() if n.endswith(suffix)]
            if len(member) != 1 or z.getinfo(member[0]).file_size > 64 << 20:
                raise SystemExit(f"{src['id']}: no usable map {suffix}")
            out[k] = z.read(member[0])
    else:
        files = json.loads(fetch(f"https://api.polyhaven.com/files/{src['id']}", os.path.join(d, 'files.json')))
        for k, key in names.items():
            f = files[key][src['res']]['jpg']
            if not f['url'].startswith('https://dl.polyhaven.org/'):
                raise SystemExit(f"{src['id']}: unexpected address {f['url']}")
            out[k] = fetch(f['url'], os.path.join(d, f"{k}_{src['res']}.jpg"))
            if hashlib.md5(out[k]).hexdigest() != f['md5']:
                raise SystemExit(f"{src['id']}: {k} does not match the md5 of the library")
    return out, {k: hashlib.sha256(v).hexdigest() for k, v in out.items()}


def picture(data, crop, grey=False):
    """Float array 0..1, bottom row first."""
    im = Image.open(io.BytesIO(data))
    a = np.asarray(im.convert('RGB'), np.float32)[..., :3] / 255 if im.mode != 'I;16' else np.repeat(np.asarray(im, np.float32)[..., None] / 65535, 3, 2)
    if crop:
        x, y, s = crop
        a = a[y:y + s, x:x + s]
        if a.shape[0] != s or a.shape[1] != s:
            raise SystemExit('crop outside of the picture')
    elif a.shape[1] == 2 * a.shape[0]:
        a = np.concatenate([a, a], 0)  # twice as wide as high: laid twice
    elif a.shape[0] != a.shape[1]:
        raise SystemExit(f'the picture is not square: {a.shape}')
    a = a[::-1]
    return a[..., :1] if grey else a


def resize(a, n):
    return np.stack([np.asarray(Image.fromarray(a[..., c]).resize((n, n), Image.LANCZOS), np.float32) for c in range(a.shape[2])], 2)


def blur(a, sigma, wrap):
    """Gaussian blur, periodic or mirrored at the edges."""
    n = a.shape[0]
    b = a if wrap else np.concatenate([np.concatenate([a, a[:, ::-1]], 1), np.concatenate([a, a[:, ::-1]], 1)[::-1]], 0)
    f = np.fft.fftfreq(b.shape[0])
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    out = np.stack([np.fft.ifft2(np.fft.fft2(b[..., c]) * g).real for c in range(b.shape[2])], 2).astype(np.float32)
    return out[:n, :n]


def seamless(a, border):
    """A zero-mean field larger than SIZE by `border`: its far edges are laid over the near ones, keeping the variance."""
    t = np.linspace(0, 1, border, dtype=np.float32) * np.pi / 2
    s, c = np.sin(t)[:, None, None], np.cos(t)[:, None, None]
    n = a.shape[0] - border
    a = np.concatenate([a[:border] * s + a[n:] * c, a[border:n]], 0)
    s, c = s.transpose(1, 0, 2), c.transpose(1, 0, 2)
    return np.concatenate([a[:, :border] * s + a[:, n:] * c, a[:, border:n]], 1)


def flat(data, src, smooth, grey=False, kind='ratio'):
    """High-passed, seamless, SIZE a side: a ratio minus 1, or a difference; and the mean of the source."""
    crop = src.get('crop')
    border = SIZE // 10 if crop else 0
    a = picture(data, crop, grey)
    if kind == 'ratio':
        a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4).astype(np.float32)
    elif kind == 'slope':
        v = a * 2 - 1
        a = np.clip(v[..., :2] / np.maximum(v[..., 2:], 0.2), -2, 2)
    mean = a.mean((0, 1))
    a = resize(a, SIZE + border)
    low = blur(a, smooth * SIZE / 2, not crop)
    a = a / np.maximum(low, 1e-3) - 1 if kind == 'ratio' else a - low
    if border:
        a = seamless(a, border)
    return a - a.mean((0, 1)), mean


def seam(a):
    """Step across the wrap compared with the strongest step between two neighbouring rows: up to about 1 no seam shows."""
    g = a.mean(2)
    return max(np.abs(g[0] - g[-1]).mean() / np.abs(np.diff(g, axis=0)).mean(1).max(), np.abs(g[:, 0] - g[:, -1]).mean() / np.abs(np.diff(g, axis=1)).mean(0).max())


def byte(a):
    return np.clip(np.round(a * 255), 0, 255).astype(np.uint8)


def pack(layer, cache):
    maps, sha = load(cache, layer)
    ratio, mean = flat(maps['color'], layer, layer['smooth'])
    lum = ratio @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    ratio = (lum[..., None] + (ratio - lum[..., None]) * layer['chroma']) * layer['gain'] + 1
    for _ in range(4):  # clipping moves the mean: bring it back
        ratio = np.clip(ratio, 0, 2)
        ratio /= ratio.mean((0, 1))
    rs, rmaps = layer, maps
    if 'relief_from' in layer:
        rs = layer['relief_from']
        rmaps, rsha = load(cache, rs)
        sha = dict(color=sha['color'], normal=rsha['normal'], rough=rsha['rough'])
    slope, _ = flat(rmaps['normal'], rs, layer['smooth'], kind='slope')
    slope *= layer['relief']
    rough, rmean = flat(rmaps['rough'], rs, layer['smooth'], grey=True, kind='diff')
    half = SIZE // 2
    relief = np.full((SIZE * 2 + half, SIZE), 128, np.uint8)
    relief[:SIZE] = byte(slope[..., 0] * 0.5 + 0.5)
    relief[SIZE:2 * SIZE] = byte(slope[..., 1] * 0.5 + 0.5)
    relief[2 * SIZE:, :half] = byte(resize(rough, half)[..., 0] + 0.5)
    files = {}
    for kind, im, q in (('color', Image.fromarray(byte(np.clip(ratio, 0, 2) / 2)), layer.get('q', 86)), ('relief', Image.fromarray(relief), layer.get('qr', 78))):
        path = os.path.join(OUT, f"{layer['name']}.{kind}.webp")
        im.save(path, quality=q, method=6)
        files[kind] = os.path.getsize(path)
    seams = seam(ratio), seam(slope)
    srgb = np.where(mean <= 0.0031308, mean * 12.92, 1.055 * mean ** (1 / 2.4) - 0.055)
    print(f"{layer['name']:13s} contrast {(ratio @ np.array([0.2126, 0.7152, 0.0722])).std():.3f} slope {slope.std():.3f} rough {rmean[0]:.2f}+-{rough.std():.3f}"
          f" seams {seams[0]:.2f} {seams[1]:.2f} files {files['color'] // 1024} + {files['relief'] // 1024} KB")
    if max(seams) > 1.2:
        raise SystemExit(f"{layer['name']}: the seam shows")
    page = {'ambientcg': 'https://ambientcg.com/view?id=', 'polyhaven': 'https://polyhaven.com/a/'}
    e = dict(name=layer['name'], metres=layer['metres'], mean='#%02x%02x%02x' % tuple(byte(srgb)), rough=round(float(rmean[0]), 3), source=page[layer['lib']] + layer['id'], sha256=sha)
    if 'relief_from' in layer:
        e['reliefSource'] = page[rs['lib']] + rs['id']
    return e


def main():
    args = dict((a.lstrip('-').split('=', 1) + ['1'])[:2] for a in sys.argv[1:])
    cache = os.path.abspath(args.get('cache', os.path.join(ROOT, '.cache', 'textures')))
    os.makedirs(cache, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    index = os.path.join(OUT, 'index.json')
    old = {e['name']: e for e in json.load(open(index))['layers']} if os.path.exists(index) else {}
    only = args['only'].split(',') if 'only' in args else None
    done = []
    for layer in LAYERS:
        if only and layer['name'] not in only:
            done += [old[layer['name']]] if layer['name'] in old else []
            continue
        e = pack(layer, cache)
        was = old.get(layer['name'])
        if was and was['source'] == e['source'] and was['sha256'] != e['sha256']:
            print(f"  note: the source files of {e['name']} differ from those packed before")
        done.append(e)
    with open(index, 'w') as f:
        json.dump(dict(size=SIZE, licence='CC0-1.0', layers=done), f, indent=1)
        f.write('\n')
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print(f'{total / 1048576:.2f} MB together')
    if total > LIMIT:
        raise SystemExit('over the limit of 9 MB: lower the quality of some layer (q, qr)')


if __name__ == '__main__':
    main()
