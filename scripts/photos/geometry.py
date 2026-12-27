"""Pure geometry of the photo packer (scripts/pack-photos.py): no files, no pictures. Tested by tools/tests/test_photo_geometry.py.

Coordinates:
- the photograph: pixels, x right, y DOWN;
- a panel: (u, v) in the unit square, u right, v UP (0 = its foot), the same square that the four `corners` of
  sources.json span in the photograph (top left, top right, bottom right, bottom left);
- the atlas: pixels, y down; `uv` in the index is u right, v DOWN, 0..1 over the whole atlas.
"""
import math

import numpy as np


def homography(src, dst):
    """The 3x3 matrix that takes the four points `src` to the four points `dst` (each [[x, y] x 4])."""
    a, b = [], []
    for (x, y), (X, Y) in zip(src, dst):
        a.append([x, y, 1, 0, 0, 0, -X * x, -X * y])
        a.append([0, 0, 0, x, y, 1, -Y * x, -Y * y])
        b += [X, Y]
    m = np.asarray(a, dtype=np.float64)
    if abs(np.linalg.det(m)) < 1e-12:
        raise ValueError('corners are degenerate (three on a line, or two the same)')
    h = np.linalg.solve(m, np.asarray(b, dtype=np.float64))
    return np.append(h, 1.0).reshape(3, 3)


def apply_h(h, pts):
    """Points (N x 2 array) through a homography."""
    p = np.asarray(pts, dtype=np.float64)
    w = h[2, 0] * p[..., 0] + h[2, 1] * p[..., 1] + h[2, 2]
    x = (h[0, 0] * p[..., 0] + h[0, 1] * p[..., 1] + h[0, 2]) / w
    y = (h[1, 0] * p[..., 0] + h[1, 1] * p[..., 1] + h[1, 2]) / w
    return np.stack([x, y], axis=-1)


def panel_to_photo(corners):
    """Homography from panel pixels-free (s, t) with s right 0..1 and t DOWN 0..1 to photograph pixels."""
    if len(corners) != 4:
        raise ValueError('a panel needs four corners: top left, top right, bottom right, bottom left')
    return homography([[0, 0], [1, 0], [1, 1], [0, 1]], corners)


def is_convex_quad(corners):
    """Do the four corners, in order, make a convex quadrilateral (no fold, no bow tie)?"""
    sign = 0
    for i in range(4):
        a, b, c = corners[i], corners[(i + 1) % 4], corners[(i + 2) % 4]
        z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        if abs(z) < 1e-9:
            return False
        s = 1 if z > 0 else -1
        if sign and s != sign:
            return False
        sign = s
    return True


def source_size(corners):
    """Width and height of the panel in pixels of the photograph (the longer of each pair of opposite sides)."""
    d = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1])
    tl, tr, br, bl = corners
    return max(d(tl, tr), d(bl, br)), max(d(tl, bl), d(tr, br))


def output_size(corners, metres, long_px=1024, upscale=1.0):
    """Pixels of the straightened panel: the real proportions `metres` (w, h), at most `long_px` on the long side and
    never finer than the photograph itself times `upscale`. Returns (w, h) integers."""
    sw, sh = source_size(corners)
    mw, mh = metres
    if not (mw > 0 and mh > 0):
        raise ValueError('the real size of a panel must be positive metres')
    # pixels a metre the photograph offers, the poorer of the two directions
    ppm = min(sw / mw, sh / mh) * upscale
    ppm = min(ppm, long_px / max(mw, mh))
    return max(8, round(mw * ppm)), max(8, round(mh * ppm))


def _arc(cx, cy, rx, ry, a0, a1, n):
    return [(cx + rx * math.cos(a0 + (a1 - a0) * i / n), cy + ry * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def _bezier(p0, p1, p2, p3, n):
    out = []
    for i in range(n + 1):
        t = i / n
        k = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]
        out.append((k[0] * p0[0] + k[1] * p1[0] + k[2] * p2[0] + k[3] * p3[0], k[0] * p0[1] + k[1] * p1[1] + k[2] * p2[1] + k[3] * p3[1]))
    return out


def outline(shape, aspect=1.0, n=16):
    """The outline of a panel in its unit square (u right, v up), counter-clockwise from the bottom left.

    `shape` is a name or `{"type": name, ...}`; `aspect` = width / height in metres (a round arch is round in metres).
    - rect
    - arch: upright sides and a head; `rise` = height of the head in widths (default 0.5: a half circle)
    - horseshoe: a round head wider than the jambs; `jamb` = width between the jambs in widths (default 0.9)
    - gable: upright sides to `shoulder` (share of the height), then straight to the point; `cut` = rise of a flat
      arch cut out of the foot (share of the height, 0 = none): the tympanum over an arch
    - keel: the kokoshnik, a round head drawn out into a point (ogee)
    - round: an ellipse (a circle when the panel is square)
    - poly: `pts` as given ([[u, v], ...], counter-clockwise)
    """
    if isinstance(shape, str):
        shape = {'type': shape}
    kind = shape.get('type', 'rect')
    n = max(2, int(n))
    if kind == 'rect':
        pts = [(0, 0), (1, 0), (1, 1), (0, 1)]
    elif kind == 'arch':
        rise = min(float(shape.get('rise', 0.5)) * aspect, 1.0)
        pts = [(0, 0), (1, 0)] + _arc(0.5, 1 - rise, 0.5, rise, 0, math.pi, 2 * n)
    elif kind == 'horseshoe':
        jamb = min(max(float(shape.get('jamb', 0.9)), 0.3), 1.0)
        ry = min(0.5 * aspect, 0.5)  # the radius, in heights
        cy = 1 - ry
        a = math.acos(jamb)  # below the middle of the circle, where it meets the jambs
        x0, x1 = 0.5 - jamb / 2, 0.5 + jamb / 2
        pts = [(x0, 0), (x1, 0)] + _arc(0.5, cy, 0.5, ry, -a, math.pi + a, 2 * n)
        if cy - ry * math.sin(a) < 1e-6:
            raise ValueError('horseshoe: the panel is too low for its head')
    elif kind == 'gable':
        s = min(max(float(shape.get('shoulder', 0.3)), 0.0), 0.98)
        cut = min(max(float(shape.get('cut', 0.0)), 0.0), 0.9)
        foot = [(0, 0), (1, 0)]
        if cut > 0:
            # a circular arc (in the square) through (0, 0), (0.5, cut), (1, 0), listed left to right
            r = (0.25 + cut * cut) / (2 * cut)
            a = math.asin(min(1.0, 0.5 / r))
            foot = [(0.5 + r * math.sin(-a + 2 * a * i / n), cut - r + r * math.cos(-a + 2 * a * i / n)) for i in range(n + 1)]
            foot[0], foot[-1] = (0, 0), (1, 0)
        pts = foot + ([(1, s)] if s > 0 else []) + [(0.5, 1)] + ([(0, s)] if s > 0 else [])
    elif kind == 'keel':
        right = _bezier((1, 0), (1, 0.75), (0.58, 0.6), (0.5, 1), n)
        left = [(1 - x, y) for x, y in reversed(right)]
        pts = [(0, 0)] + right + left[1:-1]
    elif kind == 'round':
        pts = _arc(0.5, 0.5, 0.5, 0.5, -math.pi / 2, 1.5 * math.pi, 4 * n)[:-1]
    elif kind == 'poly':
        pts = [tuple(p) for p in shape['pts']]
        if len(pts) < 3:
            raise ValueError('poly: at least three points')
    else:
        raise ValueError(f'unknown shape "{kind}"')
    pts = [(min(1.0, max(0.0, float(u))), min(1.0, max(0.0, float(v)))) for u, v in pts]
    out = []
    for p in pts:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > 1e-6:
            out.append(p)
    if math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) <= 1e-6:
        out.pop()
    if polygon_area(out) < 0:
        out.reverse()
    return out


def polygon_area(pts):
    """Signed area (positive: counter-clockwise with v up)."""
    return 0.5 * sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))


def grid_dims(aspect, cells=30, most=8):
    """Columns and rows of the coarse colour grid of a panel: about `cells` squares, at most `most` a side."""
    cols = max(1, min(most, round(math.sqrt(cells * aspect))))
    rows = max(1, min(most, round(math.sqrt(cells / aspect))))
    return cols, rows


def shelf_pack(sizes, gutter=8, limit=2048, step=32):
    """Place rectangles `sizes` [(w, h)] in one atlas, each with `gutter` pixels round it, rows of the tallest first;
    of all widths tried the one with the least area wins. Returns (W, H, [(x, y)]) with x, y of each picture itself."""
    if not sizes:
        return 0, 0, []
    cells = [(w + 2 * gutter, h + 2 * gutter) for w, h in sizes]
    widest = max(c[0] for c in cells)
    if widest > limit or max(c[1] for c in cells) > limit:
        raise ValueError(f'a panel of {max(sizes)} px does not fit an atlas of {limit}')
    order = sorted(range(len(cells)), key=lambda i: (-cells[i][1], -cells[i][0], i))
    best = None
    width = widest
    while width <= limit:
        x = y = shelf = 0
        at = [None] * len(cells)
        for i in order:
            w, h = cells[i]
            if x + w > width:
                x, y, shelf = 0, y + shelf, 0
            at[i] = (x + gutter, y + gutter)
            x += w
            shelf = max(shelf, h)
        height = y + shelf
        used = max(a[0] + s[0] for a, s in zip(at, sizes)) + gutter
        if height <= limit:
            key = (used * height, abs(used - height))
            if best is None or key < best[0]:
                best = (key, used, height, at)
        width += step
    if best is None:
        raise ValueError(f'the panels do not fit an atlas of {limit} x {limit}')
    return best[1], best[2], best[3]


def atlas_uv(x, y, w, h, atlas_w, atlas_h):
    """uv of a picture at (x, y) of w x h pixels: [u0, v0, u1, v1], v down, half a texel in from its edge."""
    return [(x + 0.5) / atlas_w, (y + 0.5) / atlas_h, (x + w - 0.5) / atlas_w, (y + h - 0.5) / atlas_h]


def srgb_to_linear(c):
    c = np.asarray(c, dtype=np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(c):
    c = np.clip(np.asarray(c, dtype=np.float64), 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def hex_of(linear_rgb):
    """`#RRGGBB` of a linear colour."""
    s = np.round(linear_to_srgb(linear_rgb) * 255).astype(int)
    return '#%02X%02X%02X' % (int(s[0]), int(s[1]), int(s[2]))


def fit_light(log_l, weight, order=2):
    """The large-scale light of a picture: the least-squares polynomial surface (order 1: a plane, 2: with a bowl)
    of the log luminance `log_l` (H x W) where `weight` (H x W, 0..1) counts. Returns the surface minus its weighted
    mean, so that subtracting it keeps the mean brightness."""
    h, w = log_l.shape
    y, x = np.mgrid[0:h, 0:w]
    x = x / max(1, w - 1) * 2 - 1
    y = y / max(1, h - 1) * 2 - 1
    terms = [np.ones_like(x), x, y]
    if order >= 2:
        terms += [x * x, x * y, y * y]
    a = np.stack([t.ravel() for t in terms], axis=1)
    wt = weight.ravel().astype(np.float64)
    if wt.sum() < len(terms) * 4:
        return np.zeros_like(log_l)
    aw = a * wt[:, None]
    coef, *_ = np.linalg.lstsq(aw.T @ a, aw.T @ log_l.ravel(), rcond=None)
    surf = (a @ coef).reshape(h, w)
    return surf - (surf.ravel() * wt).sum() / wt.sum()
