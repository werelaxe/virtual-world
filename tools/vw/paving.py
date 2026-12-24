"""Pavements from the kerb to the wall.

A pavement is mapped as a line; `ground.collect_areas` draws it 3 m wide wherever the line happens to lie. What is
left of the real pavement beside the ribbon, at the kerb and at the plinth, used to stay bare ground, which the
runtime covers with asphalt: a black strip 0.7 to 2.5 m wide along granite and pavers. `strip_fill` gives such
leftovers the material of the paved footway they lie along: narrow gaps between the footway and a kerb, a wall or
another mapped surface, and the small islands that are left in between. Mapped ground (lawns, tree strips, car parks)
is never touched, and beside a footway of asphalt nothing is to be done: the bare ground is asphalt already.
"""
from __future__ import annotations

import numpy as np
import shapely
from shapely.geometry import Polygon

from .geom import polygonal, polygons

#: gaps up to twice this wide are taken for the rest of the pavement, metres
CLOSE = 1.7
#: ... and no further from the paved footway than this
NEAR = 3.6
#: the paving runs this far under the wall, so that a recess of the front does not show the ground behind it
UNDER = 0.3
#: a leftover island up to this large (m²) is paved when most of its outline is paving
ISLAND = 40.0
ISLAND_EDGE = 0.55
#: input needed beyond the tile, metres
MARGIN = 2 * CLOSE + NEAR
#: surfaces that are laid of pieces
PAVED = ("sett", "paving_stones", "concrete")
PAVED_KINDS = ("footway", "pedestrian")
_PARAMS = dict(quad_segs=2, join_style="mitre", mitre_limit=2.0)


def _union(gs):
    return shapely.union_all(np.array(gs, dtype=object)) if len(gs) else Polygon()


def strip_fill(area_box, feats: list, roads: list, water: list, walls: list) -> list:
    """The leftover ground to pave inside `area_box` (a tile grown by MARGIN).

    `feats`: (kind, surface, polygon) of every mapped surface; `roads`, `water`, `walls`: polygons. Returns
    [(kind, surface, polygon)], disjoint from every input but the walls."""
    paved: dict = {}
    rest = []
    for kind, s, g in feats:
        if kind in PAVED_KINDS and s in PAVED:
            paved.setdefault((kind, s), []).append(g)
        else:
            rest.append(g)
    if not paved:
        return []
    paths = {ks: _union(gs) for ks, gs in paved.items()}
    ground = _union([*rest, *paths.values(), *roads, *water])
    wall = _union(walls)
    solid = shapely.union(ground, wall)
    free = shapely.difference(area_box, solid)
    if free.is_empty:
        return []
    closed = shapely.buffer(shapely.buffer(solid, CLOSE, **_PARAMS), -CLOSE, **_PARAMS)
    # (the outline of the closing runs a hair inside the solid at its corners: without the hair no slivers there)
    narrow = shapely.intersection(closed, free)
    plain = _union([g for kind, s, g in feats if kind in PAVED_KINDS and s not in PAVED])
    out = []
    taken = None
    todo = sorted(paths, key=lambda ks: -paths[ks].area)
    for ks in todo:
        g = shapely.intersection(narrow, shapely.buffer(paths[ks], NEAR, **_PARAMS))
        if not plain.is_empty:
            # between two footways the nearer one decides: the plain one keeps half of the way
            g = shapely.difference(g, shapely.difference(shapely.buffer(plain, 1.0, **_PARAMS),
                                                         shapely.buffer(paths[ks], 0.8, **_PARAMS)))
        if taken is not None:
            g = shapely.difference(g, taken)
        # only what touches the footway itself: no strips along a kerb across the lawn
        core = shapely.buffer(paths[ks], 0.05, **_PARAMS)
        g = _union([p for p in polygons(g) if p.area > 0.02 and p.intersects(core)])
        # the small islands the paving closes in
        done = shapely.union(g, paths[ks])
        left = [p for p in polygons(shapely.difference(free, done if taken is None else shapely.union(done, taken)))
                if p.area < ISLAND]
        edge = shapely.buffer(done, 0.03, **_PARAMS)
        more = [p for p in left if p.exterior.intersection(edge).length > ISLAND_EDGE * p.exterior.length]
        if more:
            g = _union([g, *more])
        if g.is_empty:
            continue
        taken = g if taken is None else shapely.union(taken, g)
        if not wall.is_empty:
            g = shapely.difference(shapely.buffer(g, UNDER, **_PARAMS), ground)
            g = shapely.intersection(g, shapely.union(wall, taken))
        g = polygonal(g)
        if not g.is_empty:
            out.append((ks[0], ks[1], g))
    return out


def neighbours(pieces: dict, tile: float, margin: float) -> dict:
    """What every tile needs from the tiles round it: {(i, j): [(record, polygon)]}.

    `pieces`: {(i, j): [(record, polygon clipped to the tile)]}."""
    recs, geoms, at = [], [], []
    for (i, j), items in pieces.items():
        for rec, g in items:
            recs.append(rec)
            geoms.append(g)
            at.append((i, j))
    out: dict = {ij: [] for ij in pieces}
    if not geoms:
        return out
    ga = np.array(geoms, dtype=object)
    ij = np.array(at)
    b = shapely.bounds(ga)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            if di == 0 and dj == 0:
                continue
            ti, tj = ij[:, 0] + di, ij[:, 1] + dj
            x0, y0 = ti * tile - margin, tj * tile - margin
            x1, y1 = (ti + 1) * tile + margin, (tj + 1) * tile + margin
            hit = np.nonzero((b[:, 0] < x1) & (b[:, 2] > x0) & (b[:, 1] < y1) & (b[:, 3] > y0))[0]
            if not len(hit):
                continue
            cut = shapely.intersection(ga[hit], shapely.box(x0[hit], y0[hit], x1[hit], y1[hit]))
            for k, g in zip(hit, cut):
                key = (int(ti[k]), int(tj[k]))
                if key in out and not g.is_empty:
                    g = polygonal(g)
                    if not g.is_empty:
                        out[key].append((recs[k], g))
    return out
