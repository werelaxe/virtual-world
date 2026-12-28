#!/usr/bin/env python3
"""Pack the photo surfaces: free photographs of real mosaics, panels, reliefs, doors -> public/data/<city>/photos/.

    .venv/bin/python -I scripts/pack-photos.py [--city=spb] [--only=<landmark>] [--cache=.cache/photos] [--preview=<dir>] [--check]

Rules and the table of sources: docs/photos.md. What may be packed: only photographs under a free licence that is
written down (public domain, CC0, CC BY, CC BY-SA), of surfaces that code cannot draw. `scripts/photos/sources.json`
names every photograph (title, author, licence, page, sha256 of the file as downloaded) and every panel cut from it.

The raw files lie in the cache (git-ignored). They are untrusted data: only read as pictures, checked by sha256, never
run; start Python with -I. A panel goes through these steps, all in linear light:
1. straightened: the four `corners` of its bounding rectangle in the photograph become a rectangle of its real
   proportions (`metres`), at most `px` pixels on the long side (default and limit 1024), never finer than the photograph;
2. freed of the light of the photograph, gently: the smooth fall of brightness over the panel (a plane and a bowl fitted
   to the log luminance, `light.strength` of it taken out, never more than `light.limit` times), a colour cast only
   where a patch that is known to be neutral is named (`light.neutral`), a shaded part only where its outline is drawn
   by hand (`light.shade`). The picture itself keeps its colours: they are the point. Two exceptions for stone reliefs:
   `light.tone` (`#RRGGBB`) gives a panel photographed under coloured lamps the colour of its material and keeps only
   its light and dark; `light.heal` (`[[u0, v0, u1, v1, width], ...]`) paints over a wire that crosses the panel;
3. cut to its shape (`shape`: rect, arch, horseshoe, gable, keel, round, poly; scripts/photos/geometry.py): alpha is
   the mask, and the colours run on past the edge, so that no mip level brings a dark seam in;
4. measured: mean colour, and a coarse grid of colours for the surface to show until the picture is there.
All panels of a landmark go into one atlas `<landmark>.webp` (at most LIMIT bytes: the quality steps down until it fits)
and `index.json` lists rectangles, outlines, colours and credits (docs/data-format.md).

`--check` packs nothing: it says whether every file on disk is the one the index was made from.
"""
import hashlib
import importlib.util
import io
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.join(ROOT, 'scripts', 'photos')
LIMIT = 400 * 1024  # bytes of one atlas
LONG = 1024  # pixels of a panel, long side
GUTTER = 8
ATLAS = 2048
FREE = ('public domain', 'cc0', 'cc by 1.0', 'cc by 2.0', 'cc by 2.5', 'cc by 3.0', 'cc by 4.0', 'cc by-sa 1.0', 'cc by-sa 2.0', 'cc by-sa 2.5', 'cc by-sa 3.0', 'cc by-sa 4.0')
SURFACES = ('mosaic', 'paint', 'relief', 'wood', 'metal', 'stone')

_spec = importlib.util.spec_from_file_location('photo_geometry', os.path.join(HERE, 'geometry.py'))
G = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(G)


def sha256_of(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def load_source(key, src, cache):
    """The photograph as linear RGB floats (H, W, 3); refuses a file that is not the one written down."""
    lic = str(src.get('licence', '')).lower()
    if lic not in FREE:
        raise SystemExit(f'{key}: licence "{src.get("licence")}" is not one of the free licences (docs/photos.md)')
    for field in ('title', 'author', 'licenceUrl', 'page', 'sha256', 'file'):
        if not src.get(field):
            raise SystemExit(f'{key}: "{field}" is missing in sources.json')
    path = os.path.join(cache, os.path.basename(src['file']))
    if not os.path.isfile(path):
        raise SystemExit(f'{key}: {path} is not there. Fetch "{src["title"]}" (docs/photos.md, step 1)')
    got = sha256_of(path)
    if got != src['sha256']:
        raise SystemExit(f'{key}: {path} has sha256 {got}, sources.json says {src["sha256"]}: not the file that was looked at')
    Image.MAX_IMAGE_PIXELS = 80_000_000
    im = Image.open(path)
    im.load()
    im = im.convert('RGB')
    return G.srgb_to_linear(np.asarray(im, dtype=np.float32) / 255.0).astype(np.float32)


def warp(photo, corners, w, h, over=2):
    """The panel straightened to w x h pixels (linear RGB), `over` x `over` samples a pixel, bilinear in the photograph."""
    hm = G.panel_to_photo(corners)
    n = max(1, int(over))
    xs = (np.arange(w * n) + 0.5) / (w * n)
    ys = (np.arange(h * n) + 0.5) / (h * n)
    s, t = np.meshgrid(xs, ys)
    p = G.apply_h(hm, np.stack([s, t], axis=-1))
    x = np.clip(p[..., 0] - 0.5, 0, photo.shape[1] - 1.001)
    y = np.clip(p[..., 1] - 0.5, 0, photo.shape[0] - 1.001)
    x0, y0 = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    fx, fy = (x - x0)[..., None].astype(np.float32), (y - y0)[..., None].astype(np.float32)
    out = (photo[y0, x0] * (1 - fx) + photo[y0, x0 + 1] * fx) * (1 - fy) + (photo[y0 + 1, x0] * (1 - fx) + photo[y0 + 1, x0 + 1] * fx) * fy
    return out.reshape(h, n, w, n, 3).mean(axis=(1, 3))


def mask_of(pts, w, h, over=4):
    """Coverage 0..1 (H, W) of the outline `pts` (u right, v up)."""
    im = Image.new('L', (w * over, h * over), 0)
    ImageDraw.Draw(im).polygon([(u * w * over, (1 - v) * h * over) for u, v in pts], fill=255)
    return np.asarray(im.resize((w, h), Image.BOX), dtype=np.float32) / 255.0


def blur(a, radius):
    """A soft blur of a float picture (H, W): three box passes each way, about a Gaussian of `radius` pixels."""
    r = max(1, int(round(radius)))
    out = a.astype(np.float32)
    for axis in (0, 1):
        for _ in range(3):
            pad = [(0, 0), (0, 0)]
            pad[axis] = (r + 1, r)
            c = np.cumsum(np.pad(out, pad, mode='edge'), axis=axis, dtype=np.float64)
            n = out.shape[axis]
            hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
            lo = np.take(c, np.arange(0, n), axis=axis)
            out = ((hi - lo) / (2 * r + 1)).astype(np.float32)
    return out


def luminance(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def delight(rgb, mask, light):
    """Step 2 of the header. Returns the picture and what was done, for the log."""
    light = light or {}
    notes = []
    strength = float(light.get('strength', 0.5))
    limit = max(1.0, float(light.get('limit', 1.25)))
    if strength > 0:
        lum = np.maximum(luminance(rgb), 1e-4)
        surf = G.fit_light(np.log(lum), (mask > 0.99).astype(np.float32), int(light.get('order', 2)))
        gain = np.clip(np.exp(-strength * surf), 1 / limit, limit).astype(np.float32)
        inside = mask > 0.5
        notes.append(f'light {gain[inside].min():.2f}..{gain[inside].max():.2f}')
        rgb = rgb * gain[..., None]
    for sh in light.get('shade', []):
        # a part in shade, outlined by hand in the panel's square: lifted by `gain`, with a soft edge
        h, w = mask.shape
        im = Image.new('L', (w, h), 0)
        ImageDraw.Draw(im).polygon([(u * w, (1 - v) * h) for u, v in sh['poly']], fill=255)
        soft = blur(np.asarray(im, dtype=np.float32) / 255.0, max(1.0, float(sh.get('feather', 0.02)) * max(w, h)))
        rgb = rgb * (1 + (float(sh.get('gain', 1.2)) - 1) * soft)[..., None]
        notes.append(f'shade x{float(sh.get("gain", 1.2)):.2f}')
    neutral = light.get('neutral')
    if neutral:
        # a patch (u, v, radius in widths) that is grey in reality: its tint is the cast of the photograph
        h, w = mask.shape
        u, v, r = neutral
        yy, xx = np.mgrid[0:h, 0:w]
        patch = (xx - u * w) ** 2 + (yy - (1 - v) * h) ** 2 <= (r * w) ** 2
        if patch.sum() >= 16:
            mean = rgb[patch].mean(axis=0)
            cast = mean / max(1e-6, float(luminance(mean)))
            k = float(light.get('cast', 0.7))
            fix = np.clip(1 / np.maximum(cast, 1e-3), 0.85, 1.18) ** k
            rgb = rgb * fix.astype(np.float32)
            notes.append('cast ' + ' '.join(f'{f:.2f}' for f in fix))
    tone = light.get('tone')
    if tone:
        # a surface of one material photographed under coloured lamps (stone under sodium floodlight): its light and
        # dark are kept, its colour is that of the material, `#RRGGBB`, which the median of the panel takes
        colour = G.srgb_to_linear([int(tone[i:i + 2], 16) / 255.0 for i in (1, 3, 5)]).astype(np.float32)
        lum = luminance(rgb)
        mid = float(np.median(lum[mask > 0.5])) if (mask > 0.5).any() else 0.5
        rgb = (lum / max(mid, 1e-3))[..., None] * colour
        notes.append(f'tone {tone}')
    for u0, v0, u1, v1, wide in light.get('heal', []):
        # a thin thing before the surface (a wire) along a nearly level line in the panel's square, `wide` heights
        # thick: painted over with the mean of the rows just above and below it
        h, w = mask.shape
        px = max(2, round(wide * h))
        im = Image.new('L', (w, h), 0)
        ImageDraw.Draw(im).line([(u0 * w, (1 - v0) * h), (u1 * w, (1 - v1) * h)], fill=255, width=px)
        over = np.asarray(im) > 0
        rgb = np.where(over[..., None], (np.roll(rgb, px, axis=0) + np.roll(rgb, -px, axis=0)) / 2, rgb)
        notes.append('healed a line')
    # exposure: a photograph is no albedo. The brightest of the panel (its 99th percentile) is held at 0.78 or under.
    top = float(np.percentile(luminance(rgb)[mask > 0.5], 99)) if (mask > 0.5).any() else 0.5
    want = float(light.get('white', 0.78))
    k = float(np.clip(want / max(top, 1e-3), 0.7, 1.3)) if top > want or light.get('lift') else 1.0
    if abs(k - 1) > 0.005:
        rgb = rgb * k
        notes.append(f'exposure x{k:.2f}')
    return np.clip(rgb, 0, 1), ', '.join(notes) or 'as it is'


def bleed(rgb, mask):
    """Colours past the edge of the mask: every empty pixel takes the mean of the filled ones near it, in widening rings."""
    filled = (mask > 0.5).astype(np.float32)
    if filled.min() > 0:
        return rgb
    out = rgb * filled[..., None]
    radius = 2.0
    for _ in range(9):
        if filled.min() > 0:
            break
        wsum = blur(filled, radius)
        take = (filled == 0) & (wsum > 1e-3)
        for c in range(3):
            ch = blur(out[..., c], radius)
            out[..., c][take] = ch[take] / wsum[take]
        filled[take] = 1
        radius *= 2
    if filled.min() == 0:
        out[filled == 0] = rgb[mask > 0.5].mean(axis=0)
    return out


def grid_colours(rgb, mask, cols, rows):
    """Colours at the (cols + 1) x (rows + 1) corners of the grid, row by row from the TOP left: the mean of what the
    mask holds within half a cell of each (the mean of the panel where it holds nothing)."""
    h, w = mask.shape
    whole = (rgb * mask[..., None]).sum(axis=(0, 1)) / max(1e-6, mask.sum())
    out = []
    for j in range(rows + 1):
        for i in range(cols + 1):
            x0, x1 = round((i - 0.5) * w / cols), round((i + 0.5) * w / cols)
            y0, y1 = round((j - 0.5) * h / rows), round((j + 0.5) * h / rows)
            m = mask[max(0, y0):max(0, y1), max(0, x0):max(0, x1)]
            c = rgb[max(0, y0):max(0, y1), max(0, x0):max(0, x1)]
            out.append((c * m[..., None]).sum(axis=(0, 1)) / m.sum() if m.sum() > 4 else whole)
    return whole, out


def make_panel(pid, panel, photo, log):
    """One panel: its straightened, cleaned picture (RGBA floats, colour linear) and its entry for the index."""
    src_size = panel.get('of')
    corners = [list(map(float, c)) for c in panel['corners']]
    if src_size:
        # the corners were read off a copy of another size
        kx, ky = photo.shape[1] / src_size[0], photo.shape[0] / src_size[1]
        corners = [[c[0] * kx, c[1] * ky] for c in corners]
    if not G.is_convex_quad(corners):
        raise SystemExit(f'{pid}: the corners do not make a convex quadrilateral (top left, top right, bottom right, bottom left)')
    for x, y in corners:
        if not (-2 <= x <= photo.shape[1] + 2 and -2 <= y <= photo.shape[0] + 2):
            raise SystemExit(f'{pid}: corner {x:.0f}, {y:.0f} lies outside the photograph of {photo.shape[1]} x {photo.shape[0]}')
    metres = [float(panel['metres'][0]), float(panel['metres'][1])]
    surface = panel.get('surface', 'mosaic')
    if surface not in SURFACES:
        raise SystemExit(f'{pid}: surface "{surface}" is none of {", ".join(SURFACES)}')
    w, h = G.output_size(corners, metres, min(LONG, int(panel.get('px', LONG))))
    sw, sh = G.source_size(corners)
    rgb = warp(photo, corners, w, h, over=max(1, min(4, round(max(sw / w, sh / h) + 0.49))))
    shape = panel.get('shape', 'rect')
    pts = G.outline(shape, metres[0] / metres[1], 16)
    mask = mask_of(pts, w, h)
    rgb, did = delight(rgb, mask, panel.get('light'))
    cols, rows = G.grid_dims(metres[0] / metres[1])
    mean, grid = grid_colours(rgb, mask, cols, rows)
    rgb = bleed(rgb, mask)
    log(f'  {pid}: {w} x {h} px from {sw:.0f} x {sh:.0f} of the photograph ({w / metres[0]:.0f} px/m), {did}, mean {G.hex_of(mean)}')
    entry = {
        'm': [round(metres[0], 3), round(metres[1], 3)],
        'mean': G.hex_of(mean),
        'grid': [cols, rows, ''.join(G.hex_of(c)[1:] for c in grid)],
        'outline': [[round(u, 4), round(v, 4)] for u, v in pts],
        'surface': surface,
        'glint': round(float(panel.get('glint', 0.6 if surface == 'mosaic' else 0)), 2),
        'source': panel['source'],
        'shows': panel.get('shows', ''),
    }
    return np.dstack([rgb, mask]).astype(np.float32), entry


def compose(pictures):
    """All panels in one atlas (RGBA bytes, colour sRGB), each with its edge pixels repeated into the gutter."""
    sizes = [(p.shape[1], p.shape[0]) for p in pictures]
    aw, ah, at = G.shelf_pack(sizes, GUTTER, ATLAS)
    atlas = np.zeros((ah, aw, 4), dtype=np.float32)
    for p, (x, y) in zip(pictures, at):
        padded = np.pad(p, ((GUTTER, GUTTER), (GUTTER, GUTTER), (0, 0)), mode='edge')
        atlas[y - GUTTER:y + p.shape[0] + GUTTER, x - GUTTER:x + p.shape[1] + GUTTER] = padded
    # what no panel covers takes the colour of the nearest one: the last mip levels mix everything
    covered = np.zeros((ah, aw), dtype=np.float32)
    for p, (x, y) in zip(pictures, at):
        covered[y - GUTTER:y + p.shape[0] + GUTTER, x - GUTTER:x + p.shape[1] + GUTTER] = 1
    atlas[..., :3] = bleed(atlas[..., :3], covered)
    out = np.empty((ah, aw, 4), dtype=np.uint8)
    out[..., :3] = np.round(G.linear_to_srgb(atlas[..., :3]) * 255)
    out[..., 3] = np.round(np.clip(atlas[..., 3], 0, 1) * 255)
    return out, at


def encode(rgba, limit):
    """WebP under `limit` bytes: the best quality that fits (exact: the colours under alpha 0 are kept)."""
    im = Image.fromarray(rgba, 'RGBA')
    lo, hi, best = 30, 92, None
    while lo <= hi:
        q = (lo + hi) // 2
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=q, method=6, exact=True, alpha_quality=90)
        if buf.tell() <= limit:
            best, lo = (q, buf.getvalue()), q + 1
        else:
            hi = q - 1
    if best is None:
        raise SystemExit(f'the atlas does not fit {limit} bytes even at quality 30: give the panels fewer pixels ("px")')
    return best


def pack_landmark(city, landmark, spec, sources, cache, photos, preview, log):
    pictures, entries, ids = [], [], []
    for pid, panel in spec['panels'].items():
        key = panel['source']
        if key not in sources:
            raise SystemExit(f'{landmark}/{pid}: no source "{key}" in sources.json')
        if key not in photos:
            photos[key] = load_source(key, sources[key], cache)
        pic, entry = make_panel(f'{landmark}/{pid}', panel, photos[key], log)
        pictures.append(pic)
        entries.append(entry)
        ids.append(pid)
    rgba, at = compose(pictures)
    quality, data = encode(rgba, int(spec.get('limit', LIMIT)))
    out_dir = os.path.join(ROOT, 'public', 'data', city, 'photos')
    os.makedirs(out_dir, exist_ok=True)
    name = f'{landmark}.webp'
    with open(os.path.join(out_dir, name), 'wb') as f:
        f.write(data)
    ah, aw = rgba.shape[:2]
    panels = {}
    for pid, entry, pic, (x, y) in zip(ids, entries, pictures, at):
        entry = dict(entry)
        entry['uv'] = [round(v, 6) for v in G.atlas_uv(x, y, pic.shape[1], pic.shape[0], aw, ah)]
        entry['px'] = [x, y, pic.shape[1], pic.shape[0]]
        panels[pid] = entry
    if preview:
        os.makedirs(preview, exist_ok=True)
        Image.open(io.BytesIO(data)).convert('RGBA').save(os.path.join(preview, f'{city}-{landmark}.png'))
    log(f'  {name}: {aw} x {ah} px, quality {quality}, {len(data)} bytes; on the graphics card {aw * ah * 4 * 4 // 3 // 1024} kB with its mip levels')
    return {'file': name, 'bytes': len(data), 'size': [aw, ah], 'sha256': hashlib.sha256(data).hexdigest(), 'panels': panels}


def index_text(index):
    """The index as text: small (it is fetched by the game), yet one landmark and one source a line for the diffs."""
    one = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    table = lambda t: '{\n' + ',\n'.join(f'{one(k)}:{one(v)}' for k, v in t.items()) + '\n}'
    parts = [f'"version":{one(index["version"])}', f'"landmarks":{table(index["landmarks"])}', f'"sources":{table(index["sources"])}',
             f'"authors":{one(index["authors"])}', f'"note":{one(index["note"])}']
    return '{\n' + ',\n'.join(parts) + '\n}\n'


def main(argv):
    opts = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in argv if a.startswith('--'))
    cache = os.path.join(ROOT, opts.get('cache', os.path.join('.cache', 'photos')))
    with open(os.path.join(HERE, 'sources.json'), encoding='utf-8') as f:
        spec = json.load(f)
    sources = spec['sources']
    log = print
    bad = 0
    for city, landmarks in spec['cities'].items():
        if opts.get('city') and opts['city'] != city:
            continue
        index_path = os.path.join(ROOT, 'public', 'data', city, 'photos', 'index.json')
        index = {'version': 1, 'landmarks': {}, 'sources': {}, 'authors': []}
        if os.path.isfile(index_path):
            with open(index_path, encoding='utf-8') as f:
                index = json.load(f)
        if opts.get('check'):
            for lm, entry in index['landmarks'].items():
                path = os.path.join(os.path.dirname(index_path), entry['file'])
                ok = os.path.isfile(path) and sha256_of(path) == entry['sha256'] and os.path.getsize(path) == entry['bytes']
                log(f'{city}/{lm}: {"ok" if ok else "the file is not the one of the index"}')
                bad += 0 if ok else 1
            continue
        photos = {}
        log(f'{city}:')
        for lm, lm_spec in landmarks.items():
            if opts.get('only') and opts['only'] != lm:
                continue
            index['landmarks'][lm] = pack_landmark(city, lm, lm_spec, sources, cache, photos, opts.get('preview'), log)
        # only what is still asked for; credits of exactly the photographs in use
        index['landmarks'] = {k: v for k, v in sorted(index['landmarks'].items()) if k in landmarks}
        used = sorted({p['source'] for lm in index['landmarks'].values() for p in lm['panels'].values()})
        index['sources'] = {k: {f: sources[k][f] for f in ('title', 'author', 'licence', 'licenceUrl', 'page')} for k in used}
        index['authors'] = sorted({sources[k]['author'] for k in used})
        index['note'] = 'Made from the photographs listed in "sources"; a file made from a CC BY-SA photograph is offered under the same licence (docs/photos.md).'
        os.makedirs(os.path.dirname(index_path), exist_ok=True)
        with open(index_path, 'w', encoding='utf-8') as f:
            f.write(index_text(index))
        log(f'  index.json: {os.path.getsize(index_path)} bytes, {len(used)} photographs by {", ".join(index["authors"])}')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
