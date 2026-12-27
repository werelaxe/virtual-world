"""Stage `overview`: overview.png, the top-down picture of the ground (docs/data-format.md, "overview.png").

Drawn from the tile layers already in the cache (`layer_ground`, `layer_features`, `layer_synth`), so it shows
exactly what the chunks hold: land, area overlays, roadway by surface, bridge decks, rails, tree canopies.
Buildings are not drawn; water stays transparent.

The picture is rendered one tile row at a time at SUPERSAMPLE times the final resolution and reduced with a box
filter on premultiplied alpha, which antialiases every edge including the shore line. It is stored as an 8-bit
palette PNG with alpha (see `to_palette`), which browsers decode to RGBA.

Cache layer written: `overview_info` (JSON: size, bytes, pixel scale).
"""
from __future__ import annotations

import time

from PIL import Image, ImageDraw

from .config import TILE_SIZE, City
from .store import Cache

MAX_SIDE = 4096             # px, the long side never exceeds this
SUPERSAMPLE = 4

LAND = (171, 167, 158)
#: RGB given to fully transparent (water) pixels, so that texture filtering at the shore has a sane colour to blend
WATER_RGB = (72, 92, 104)
ROAD = {"asphalt": (104, 105, 109), "sett": (124, 114, 106), "paving_stones": (150, 145, 137),
        "concrete": (140, 139, 136), "gravel": (166, 154, 133), "ground": (150, 135, 110), "wood": (150, 119, 86),
        "metal": (120, 127, 134)}
AREA = {"grass": (128, 153, 96), "park": (119, 147, 92), "garden": (113, 146, 90), "forest": (88, 121, 74),
        "scrub": (112, 137, 86), "cemetery": (106, 134, 88), "flowerbed": (158, 150, 110), "sand": (201, 187, 148),
        "pitch": (112, 150, 100), "playground": (186, 162, 124), "parking": (124, 124, 128),
        "pedestrian": (163, 156, 145), "footway": (184, 178, 167), "steps": (160, 151, 141),
        "platform": (150, 146, 142), "pier": (151, 141, 127), "railway": (130, 122, 114),
        "construction": (170, 157, 132), "industrial": (160, 157, 152)}
#: areas are disjoint inside a tile; this order only matters for the half-covered pixels of shared edges
AREA_ORDER = ("industrial", "construction", "railway", "park", "cemetery", "garden", "forest", "scrub", "grass",
              "sand", "pitch", "playground", "flowerbed", "parking", "pedestrian", "platform", "pier", "footway",
              "steps")
BRIDGE = {"road": (112, 112, 115), "foot": (156, 147, 134), "rail": (116, 107, 99)}
BRIDGE_EDGE = (150, 146, 140)
RAIL = (62, 57, 54)
TRAM = (84, 84, 88)
TREE = {"b": (86, 120, 70), "n": (66, 100, 66)}
RAIL_WIDTH = 2.6            # m: a track with its sleepers
TRAM_WIDTH = 1.6


FINEST = 0.5                # m per pixel: a small test bake is not drawn finer than this


def _pixels_per_tile(n_i: int, n_j: int, side: int = MAX_SIDE) -> int:
    """Whole pixels per tile, so that every tile border falls on a pixel border."""
    return max(1, min(side // max(n_i, n_j), int(TILE_SIZE / FINEST)))


def render(city: City, cache: Cache, log=print) -> Image.Image:
    i0, i1, j0, j1 = city.tile_range
    n_i, n_j = i1 - i0 + 1, j1 - j0 + 1
    ppt = _pixels_per_tile(n_i, n_j, int(city.cfg.get("overviewSide", MAX_SIDE)))
    ss = SUPERSAMPLE
    S = ppt * ss                                    # supersampled pixels per tile
    k = S / (TILE_SIZE * 100.0)                     # supersampled pixels per centimetre
    W, H = n_i * ppt, n_j * ppt
    ground = cache.load_json("layer_ground")
    features = cache.load_json("layer_features")
    synth = cache.load_json("layer_synth") if cache.has("layer_synth") else {}
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    def ring(flat, ox, oy):
        return [(ox + flat[q] * k, oy - flat[q + 1] * k) for q in range(0, len(flat), 2)]

    for row, j in enumerate(range(j1, j0 - 1, -1)):  # north first
        band = Image.new("RGBA", (n_i * S, S), (0, 0, 0, 0))
        draw = ImageDraw.Draw(band)

        def fill(rings, ox, oy, col):
            if len(rings) == 1:
                draw.polygon(ring(rings[0], ox, oy), fill=col)
                return
            mask = Image.new("L", (S + 2, S + 2), 0)
            md = ImageDraw.Draw(mask)
            x0 = int(ox) - 1
            md.polygon([(x - x0, y - (oy - S) + 1) for x, y in ring(rings[0], ox, oy)], fill=255)
            for hole in rings[1:]:
                md.polygon([(x - x0, y - (oy - S) + 1) for x, y in ring(hole, ox, oy)], fill=0)
            band.paste(col, (x0, int(oy - S) - 1), mask)

        def origin(i, jj):
            """Supersampled pixel position of the south-west corner of tile (i, jj) in this band."""
            return (i - i0) * S, S + (j - jj) * S

        for i in range(i0, i1 + 1):
            t = ground.get(f"{i}_{j}")
            if not t:
                continue
            ox, oy = origin(i, j)
            for p in t.get("land", ()):
                fill(p, ox, oy, LAND + (255,))
            areas = t.get("areas", ())
            for kind in AREA_ORDER:
                col = AREA[kind] + (255,)
                for a in areas:
                    if a["k"] == kind:
                        fill(a["p"], ox, oy, col)
            for r in t.get("roads", ()):
                fill(r["p"], ox, oy, ROAD.get(r["s"], ROAD["asphalt"]) + (255,))
        # tree canopies: under the bridges and the rails, over the ground
        for jj in (j - 1, j, j + 1):
            for i in range(i0, i1 + 1):
                ox, oy = origin(i, jj)
                for layer in (features, synth):
                    for p in layer.get(f"{i}_{jj}", {}).get("props", ()):
                        if p["k"] != "tree":
                            continue
                        r = max(1.2, p.get("cr", 2.5) * 0.9) * 100.0 * k
                        x, y = ox + p["x"] * k, oy - p["y"] * k
                        draw.ellipse((x - r, y - r, x + r, y + r), fill=TREE.get(p.get("lt"), TREE["b"]) + (255,))
        # bridge decks and rails spill over tile borders by their line width: draw the neighbouring rows too
        for jj in (j - 1, j, j + 1):
            for i in range(i0, i1 + 1):
                ox, oy = origin(i, jj)
                for b in ground.get(f"{i}_{jj}", {}).get("bridges", ()):
                    if jj == j:
                        fill(b["p"], ox, oy, BRIDGE.get(b["k"], BRIDGE["road"]) + (255,))
        for jj in (j - 1, j, j + 1):
            for i in range(i0, i1 + 1):
                ox, oy = origin(i, jj)
                for r in features.get(f"{i}_{jj}", {}).get("rails", ()):
                    tram = r["k"] == "tram"
                    width = max(1, int(round((TRAM_WIDTH if tram else RAIL_WIDTH) * 100.0 * k)))
                    if not tram:
                        width = max(width, ss)      # a railway track stays at least one final pixel wide
                    draw.line(ring(r["pl"], ox, oy), fill=(TRAM if tram else RAIL) + (255,), width=width)
        small = band.resize((W, ppt), Image.BOX)    # Pillow reduces RGBA on premultiplied alpha
        out.paste(small, (0, row * ppt))
    return out


N_OPAQUE = 216              # palette entries of fully opaque pixels
N_SHORE = 12                # colours of half transparent shore pixels, each with the alpha levels below
SHORE_ALPHA = (64, 128, 192)


def to_palette(img: Image.Image) -> tuple[Image.Image, bytes]:
    """Reduce the RGBA picture to an 8-bit palette image with per-entry alpha (PNG `tRNS`): a third of the size.

    Opaque pixels stay opaque (alpha 255) and get one of N_OPAQUE colours without dithering; water stays alpha 0
    and gets WATER_RGB, so that texture filtering at the shore blends towards a sane colour; the antialiased shore
    pixels get one of N_SHORE colours at one of the SHORE_ALPHA levels. Returns (image, alpha per palette entry).
    """
    import numpy as np
    arr = np.asarray(img.convert("RGBA"))
    alpha = arr[..., 3]
    rgb = Image.fromarray(np.ascontiguousarray(arr[..., :3]), "RGB")
    # the octree picks fewer, rounder colours than median cut: the same look at two thirds of the file size
    fine = rgb.quantize(colors=N_OPAQUE, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    coarse = rgb.quantize(colors=N_SHORE, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    idx = np.asarray(fine).astype(np.uint8).copy()
    lo, hi = SHORE_ALPHA[0] // 2, (SHORE_ALPHA[-1] + 255) // 2
    shore = (alpha >= lo) & (alpha < hi)
    level = np.clip((alpha.astype(np.int32) - lo) * len(SHORE_ALPHA) // (hi - lo), 0, len(SHORE_ALPHA) - 1)
    idx[shore] = (N_OPAQUE + np.asarray(coarse).astype(np.int32) * len(SHORE_ALPHA) + level)[shore]
    transparent = N_OPAQUE + N_SHORE * len(SHORE_ALPHA)
    idx[alpha < lo] = transparent
    pal = (fine.getpalette() + [0] * (N_OPAQUE * 3))[:N_OPAQUE * 3]
    cp = (coarse.getpalette() + [0] * (N_SHORE * 3))[:N_SHORE * 3]
    for c in range(N_SHORE):
        pal += cp[c * 3:c * 3 + 3] * len(SHORE_ALPHA)
    pal += list(WATER_RGB)
    trns = bytes([255] * N_OPAQUE + list(SHORE_ALPHA) * N_SHORE + [0])
    out = Image.fromarray(idx, "P")
    out.putpalette(pal)
    return out, trns


def run(city: City, cache: Cache, log=print) -> dict:
    t0 = time.time()
    img, trns = to_palette(render(city, cache, log))
    city.out_dir.mkdir(parents=True, exist_ok=True)
    path = city.out_dir / "overview.png"
    tmp = path.with_name("overview.png.tmp")
    img.save(tmp, format="PNG", optimize=True, transparency=trns)
    tmp.replace(path)
    tb = city.tile_bounds
    info = {"width": img.width, "height": img.height, "bytes": path.stat().st_size,
            "metresPerPixel": round((tb.max_e - tb.min_e) / img.width, 4)}
    cache.save_json("overview_info", info)
    log(f"  overview: {img.width}x{img.height} px, {info['metresPerPixel']} m/px, {info['bytes'] / 1e6:.2f} MB "
        f"-> {path} ({time.time() - t0:.1f}s)")
    return info
