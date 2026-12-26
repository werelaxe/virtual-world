"""Geometry helpers: cleaning, ring orientation, quantisation to tile-relative centimetres, clipping to tiles.

All inputs are shapely geometries or coordinate sequences in planar metres. Encoded output follows
docs/data-format.md: rings are flat integer arrays `[x0, y0, x1, y1, ...]`, not closed, outer ring
counter-clockwise, holes clockwise.
"""
from __future__ import annotations

import math
from typing import Iterable, Iterator

import numpy as np
import shapely
from shapely.geometry import LineString, MultiPolygon, Polygon, box

GRID = 0.01          # output precision: 1 cm
CLOSING_LOSS = 1.0   # m2: a closing that lost a piece of its input as large as this is wrong (see `closing`)
MIN_AREA = 0.5       # m², polygons below this are slivers


# ----------------------------------------------------------------------------- polygons

def polygons(geom) -> list[Polygon]:
    """Flatten any geometry into its non-empty Polygon members (other dimensions are dropped)."""
    if geom is None or geom.is_empty:
        return []
    t = geom.geom_type
    if t == "Polygon":
        return [geom]
    if t in ("MultiPolygon", "GeometryCollection"):
        out = []
        for g in geom.geoms:
            out.extend(polygons(g))
        return out
    return []


def polygonal(geom):
    """The polygonal part of a geometry as a Polygon / MultiPolygon (possibly empty)."""
    ps = polygons(geom)
    if not ps:
        return Polygon()
    return ps[0] if len(ps) == 1 else MultiPolygon(ps)


def valid(geom):
    """`geom` itself when it is valid, else the polygonal part of its repair.

    `shapely.buffer` can return a polygon that crosses itself, above all for a negative distance with mitred joins;
    an overlay of such a polygon raises a GEOS TopologyException (`grid_size` does not help). Whatever goes from a
    buffer of real ground into an overlay passes through here. Valid input comes back untouched."""
    if geom is None or geom.is_empty or geom.is_valid:
        return geom
    return polygonal(shapely.make_valid(geom))


def _lost(geom, out) -> float:
    """The largest single piece of `geom` that `out` does not cover, m2. (Not the sum: rounded corners lose a hair each,
    which adds up to square metres over the roadway of a city.)"""
    rest = shapely.get_parts(shapely.difference(geom, out))
    return float(shapely.area(rest).max()) if len(rest) else 0.0


def closing(geom, d: float, **kw):
    """`geom` with its gaps narrower than 2 `d` closed: grown by `d` and shrunk back. Always valid, and never less
    than `geom` but for a hair at its corners.

    GEOS 3.14 gets the shrinking of a grown shape wrong now and then, above all with mitred joins: the ring crosses
    itself and whole pieces of the ground are gone (seen: 82 of 126 m2). A closing that lost ground is therefore
    computed again from the grown shape on a grid of 1 mm, then 1 cm, which removes the near-coincident corners that
    upset it. A right result comes back untouched."""
    if geom is None or geom.is_empty:
        return Polygon()
    grown = valid(shapely.buffer(geom, d, **kw))
    out = shapely.buffer(grown, -d, **kw)
    for grid in (0.001, 0.01):
        if out.is_valid and _lost(geom, out) < CLOSING_LOSS:
            return out
        out = shapely.buffer(shapely.set_precision(shapely.set_precision(grown, grid), 0.0), -d, **kw)
    out = valid(out)
    return out if _lost(geom, out) < CLOSING_LOSS else valid(shapely.union(out, geom))


def clean(geom, min_area: float = MIN_AREA):
    """make_valid + drop slivers. Returns a Polygon / MultiPolygon (possibly empty)."""
    if geom is None or geom.is_empty:
        return Polygon()
    if not geom.is_valid:
        geom = shapely.make_valid(geom)
    ps = [p for p in polygons(geom) if p.area >= min_area]
    if not ps:
        return Polygon()
    return ps[0] if len(ps) == 1 else MultiPolygon(ps)


def snap(geom):
    """Snap to the 1 cm grid with valid output (collapsed parts are removed)."""
    if geom is None or geom.is_empty:
        return Polygon()
    return shapely.set_precision(geom, GRID)


def inset(geom, d: float, **kw):
    """`geom` shrunk by `d` metres (a negative buffer), computed in floating precision.

    Never call `shapely.buffer(g, -d)` on a geometry that carries a fixed precision (the result of `snap`,
    `set_precision` or an overlay with `grid_size`): GEOS then returns an EMPTY polygon for some inputs
    (1 footprint in 10 at d = 0.12 m, 1 in 20 at 0.25 m on the Saint Petersburg extract), which silently
    drops whatever was being tested for "is this thicker than 2 d".
    """
    if geom is None or geom.is_empty:
        return Polygon()
    return shapely.buffer(shapely.set_precision(geom, 0.0), -abs(d), **kw)


def thinner_than(geom, width: float) -> bool:
    """True when nothing of `geom` is wider than `width` metres (it vanishes when shrunk by half of it)."""
    return inset(geom, width / 2.0).is_empty


def ring_area2(flat) -> float:
    """Twice the signed area of a flat ring `[x0, y0, x1, y1, ...]` (positive = counter-clockwise)."""
    n = len(flat) // 2
    s = 0
    x0, y0 = flat[2 * n - 2], flat[2 * n - 1]
    for k in range(n):
        x1, y1 = flat[2 * k], flat[2 * k + 1]
        s += x0 * y1 - x1 * y0
        x0, y0 = x1, y1
    return s


def encode_ring(coords, ox: float, oy: float, ccw: bool) -> list[int] | None:
    """Quantise a ring to integer centimetres relative to (ox, oy).

    Removes the closing vertex, consecutive duplicates and exactly collinear vertices, and enforces the
    winding. Returns None when fewer than 3 vertices (or no area) remain.
    """
    pts: list[tuple[int, int]] = []
    for x, y in coords:
        q = (int(round((x - ox) * 100.0)), int(round((y - oy) * 100.0)))
        if not pts or pts[-1] != q:
            pts.append(q)
    while len(pts) > 1 and pts[0] == pts[-1]:
        pts.pop()
    # drop exactly collinear vertices (integer arithmetic, so shared edges stay identical)
    changed = True
    while changed and len(pts) >= 3:
        changed = False
        out = []
        n = len(pts)
        for k in range(n):
            ax, ay = pts[k - 1]
            bx, by = pts[k]
            cx, cy = pts[(k + 1) % n]
            cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx)
            if cross == 0:
                changed = True      # collinear (or a zero-width spike): drop the middle vertex
                continue
            out.append(pts[k])
        # dropping may create new consecutive duplicates
        ded = []
        for p in out:
            if not ded or ded[-1] != p:
                ded.append(p)
        while len(ded) > 1 and ded[0] == ded[-1]:
            ded.pop()
        pts = ded
    if len(pts) < 3:
        return None
    flat = [v for p in pts for v in p]
    a2 = ring_area2(flat)
    if a2 == 0:
        return None
    if (a2 > 0) != ccw:
        pts.reverse()
        flat = [v for p in pts for v in p]
    return flat


def encode_polygon(poly: Polygon, ox: float, oy: float) -> list[list[int]] | None:
    """Encode one valid polygon. Returns None when the outer ring degenerates."""
    outer = encode_ring(poly.exterior.coords, ox, oy, True)
    if outer is None:
        return None
    rings = [outer]
    for hole in poly.interiors:
        r = encode_ring(hole.coords, ox, oy, False)
        if r is not None:
            rings.append(r)
    return rings


def encode_polygons(geom, ox: float, oy: float, min_area: float = MIN_AREA) -> list[list[list[int]]]:
    """Snap to the grid, drop slivers and encode every polygon of `geom`."""
    out = []
    for p in polygons(snap(geom)):
        if p.area < min_area:
            continue
        enc = encode_polygon(p, ox, oy)
        if enc is not None:
            out.append(enc)
    return out


def encode_line(coords, ox: float, oy: float) -> list[int] | None:
    """Quantise a polyline; consecutive duplicates are removed. None when fewer than 2 points remain."""
    flat: list[int] = []
    for x, y in coords:
        qx, qy = int(round((x - ox) * 100.0)), int(round((y - oy) * 100.0))
        if len(flat) >= 2 and flat[-2] == qx and flat[-1] == qy:
            continue
        flat.append(qx)
        flat.append(qy)
    return flat if len(flat) >= 4 else None


def decode_ring(flat, ox: float = 0.0, oy: float = 0.0) -> list[tuple[float, float]]:
    return [(flat[k] / 100.0 + ox, flat[k + 1] / 100.0 + oy) for k in range(0, len(flat), 2)]


def decode_polygon(rings, ox: float = 0.0, oy: float = 0.0) -> Polygon:
    return Polygon(decode_ring(rings[0], ox, oy), [decode_ring(r, ox, oy) for r in rings[1:]])


# ----------------------------------------------------------------------------- tiles

def tile_box(i: int, j: int, tile: float):
    return box(i * tile, j * tile, (i + 1) * tile, (j + 1) * tile)


def split_by_tiles(geom, tile: float, rng: tuple[int, int, int, int]) -> dict[tuple[int, int], object]:
    """Cut a polygonal geometry along the tile grid.

    `rng` = (iMin, iMax, jMin, jMax) inclusive; anything outside is discarded. Returns {(i, j): geometry}.
    Recursive halving keeps this fast for city-sized polygons (the roadway, the Neva).
    """
    out: dict[tuple[int, int], object] = {}
    if geom is None or geom.is_empty:
        return out

    def rec(g, a0, a1, b0, b1, clipped):
        if g.is_empty:
            return
        minx, miny, maxx, maxy = g.bounds
        a0 = max(a0, math.floor(minx / tile))
        a1 = min(a1, math.ceil(maxx / tile) - 1)
        b0 = max(b0, math.floor(miny / tile))
        b1 = min(b1, math.ceil(maxy / tile) - 1)
        if a0 > a1 or b0 > b1:
            return
        inside = (minx >= a0 * tile and maxx <= (a1 + 1) * tile and miny >= b0 * tile and maxy <= (b1 + 1) * tile)
        if a0 == a1 and b0 == b1:
            if not inside:
                g = polygonal(shapely.intersection(g, tile_box(a0, b0, tile)))
            if not g.is_empty:
                out[(a0, b0)] = g
            return
        if (a1 - a0) >= (b1 - b0):
            m = (a0 + a1) // 2
            left = box(a0 * tile, b0 * tile, (m + 1) * tile, (b1 + 1) * tile)
            right = box((m + 1) * tile, b0 * tile, (a1 + 1) * tile, (b1 + 1) * tile)
            rec(polygonal(shapely.intersection(g, left)), a0, m, b0, b1, True)
            rec(polygonal(shapely.intersection(g, right)), m + 1, a1, b0, b1, True)
        else:
            m = (b0 + b1) // 2
            lower = box(a0 * tile, b0 * tile, (a1 + 1) * tile, (m + 1) * tile)
            upper = box(a0 * tile, (m + 1) * tile, (a1 + 1) * tile, (b1 + 1) * tile)
            rec(polygonal(shapely.intersection(g, lower)), a0, a1, b0, m, True)
            rec(polygonal(shapely.intersection(g, upper)), a0, a1, m + 1, b1, True)

    rec(polygonal(geom), rng[0], rng[1], rng[2], rng[3], False)
    return out


def clip_line_to_tiles(coords, tile: float, s_start: float = 0.0
                       ) -> list[tuple[tuple[int, int], list[tuple[float, float]], float]]:
    """Split a polyline where it crosses tile borders.

    Returns pieces `((i, j), [(e, n), ...], s0)` in order along the line; `s0` is the distance from the start
    of the line (plus `s_start`) to the first vertex of the piece. Consecutive pieces share their cut point.
    """
    pieces: list[tuple[tuple[int, int], list[tuple[float, float]], float]] = []
    cur_tile = None
    cur: list[tuple[float, float]] = []
    cur_s0 = s_start
    s = s_start
    pts = [(float(x), float(y)) for x, y in coords]
    for k in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[k], pts[k + 1]
        dx, dy = x1 - x0, y1 - y0
        seg = math.hypot(dx, dy)
        if seg == 0.0:
            continue
        ts = [0.0, 1.0]
        if dx != 0.0:
            lo, hi = (x0, x1) if x0 < x1 else (x1, x0)
            for g in range(math.floor(lo / tile) + 1, math.ceil(hi / tile)):
                ts.append((g * tile - x0) / dx)
        if dy != 0.0:
            lo, hi = (y0, y1) if y0 < y1 else (y1, y0)
            for g in range(math.floor(lo / tile) + 1, math.ceil(hi / tile)):
                ts.append((g * tile - y0) / dy)
        ts = sorted(t for t in set(ts) if 0.0 <= t <= 1.0)
        for a, b in zip(ts[:-1], ts[1:]):
            if b - a <= 1e-12:
                continue
            pa = (x0 + dx * a, y0 + dy * a)
            pb = (x0 + dx * b, y0 + dy * b)
            mid = ((pa[0] + pb[0]) * 0.5, (pa[1] + pb[1]) * 0.5)
            t_ij = (math.floor(mid[0] / tile), math.floor(mid[1] / tile))
            if t_ij != cur_tile:
                if cur_tile is not None and len(cur) >= 2:
                    pieces.append((cur_tile, cur, cur_s0))
                cur_tile = t_ij
                cur = [pa]
                cur_s0 = s + seg * a
            cur.append(pb)
        s += seg
    if cur_tile is not None and len(cur) >= 2:
        pieces.append((cur_tile, cur, cur_s0))
    return pieces


def line_substring(coords, s0: float, s1: float) -> list[tuple[float, float]]:
    """The part of a polyline between distances s0 and s1 from its start."""
    out: list[tuple[float, float]] = []
    s = 0.0
    pts = [(float(x), float(y)) for x, y in coords]
    for k in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[k], pts[k + 1]
        seg = math.hypot(x1 - x0, y1 - y0)
        if seg == 0.0:
            continue
        a, b = s, s + seg
        if b >= s0 and a <= s1:
            ta = max(0.0, (s0 - a) / seg)
            tb = min(1.0, (s1 - a) / seg)
            pa = (x0 + (x1 - x0) * ta, y0 + (y1 - y0) * ta)
            pb = (x0 + (x1 - x0) * tb, y0 + (y1 - y0) * tb)
            if not out or math.hypot(out[-1][0] - pa[0], out[-1][1] - pa[1]) > 1e-9:
                out.append(pa)
            if math.hypot(out[-1][0] - pb[0], out[-1][1] - pb[1]) > 1e-9:
                out.append(pb)
        s = b
    return out


def line_length(coords) -> float:
    pts = list(coords)
    return sum(math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]) for k in range(len(pts) - 1))


def pairs(flat) -> list[tuple[float, float]]:
    """Flat `[x0, y0, x1, y1, ...]` -> list of points."""
    return [(flat[k], flat[k + 1]) for k in range(0, len(flat), 2)]


def point_at(coords, s: float) -> tuple[tuple[float, float], tuple[float, float]]:
    """Point and unit direction at distance `s` along a polyline (clamped)."""
    pts = list(coords)
    acc = 0.0
    last_dir = (1.0, 0.0)
    for k in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[k], pts[k + 1]
        seg = math.hypot(x1 - x0, y1 - y0)
        if seg == 0.0:
            continue
        last_dir = ((x1 - x0) / seg, (y1 - y0) / seg)
        if acc + seg >= s:
            t = max(0.0, (s - acc) / seg)
            return (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t), last_dir
        acc += seg
    return (float(pts[-1][0]), float(pts[-1][1])), last_dir


def smoothstep(a: float, b: float, x: float) -> float:
    if b <= a:
        return 1.0 if x >= b else 0.0
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)
