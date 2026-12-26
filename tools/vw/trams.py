"""Tram tracks between the two carriageways of a street.

A street with a tram is mapped as two one-way carriageways, and the gap between them, where the tracks lie, is a hole in
the roadway. In the city that gap is roadway: "the pair of tracks occupies the middle 6.4-7.0 m of the street, the surface
between the rails is flush with it" (street.md 9.8; Liteyny, Sredny, Zagorodny). Only where the carriageways stand further
apart for a long stretch have the tracks a strip of their own, with a kerb, ballast and sleepers (Novocherkassky, Lesnoy).
"""
from __future__ import annotations

from collections import defaultdict

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon

from .geom import polygonal, polygons, valid
from .roads import RANK, Seg

RESERVE_WIDTH = 7.0         # m: a gap wider than this, on the average of the street, is a strip of the tram's own
RESERVE_LENGTH = 150.0      # m it runs without a break; a short wide gap is a square or a stop
WIDEST = 12.0               # m: wider ground round a track is no gap between carriageways
BED = 1.6                   # m from the axis of a track to the edge of its bed
SLIVER = 0.8                # m: strips of an island beside a bed thinner than this go with the bed


def tram_ground(roadway: dict, net: list[Seg], feats: list, island_max: float) -> tuple[list, list, dict]:
    """What becomes of the holes of the roadway that a tram runs through.

    Returns (roadway to add, strips of the tram's own, numbers for the log). A gap along the tracks is filled at road level
    unless the street keeps its tram on a strip of its own; an island that a track only crosses, or that carries the
    platform of a stop, gets a flush bed through it. Ground larger than `island_max` with no tracks along it is left alone."""
    lines = [LineString(s.pts) for s in net if s.fam == "tram" and not s.tunnel and s.length > 0.5]
    stats = {"filled": 0, "beds": 0, "own": 0, "m2": 0.0}
    if not lines:
        return [], [], stats
    tracks = np.array(lines, dtype=object)
    tt = shapely.STRtree(tracks)
    streets = [s for s in net if s.fam == "road" and s.rank > RANK["service"] and s.length > 0.1]
    axes = np.array([LineString(s.pts) for s in streets], dtype=object)
    st = shapely.STRtree(axes)
    stops = [g for k, _, g in feats if k in ("platform", "steps")]
    pt = shapely.STRtree(stops) if stops else None

    road = shapely.union_all(np.array(list(roadway.values()), dtype=object))
    gaps, crossed = [], []
    for hole in (Polygon(r) for p in polygons(road) for r in p.interiors):
        ks = tt.query(hole, predicate="intersects")
        if not len(ks):
            continue
        mine = tracks[ks]
        run = float(shapely.length(shapely.intersection(mine, hole)).sum())
        half = hole.exterior.length / 2.0
        width = hole.area / half
        if run < 0.6 * half or width > WIDEST or (pt is not None and len(pt.query(hole, predicate="intersects"))):
            if hole.area < island_max:
                crossed.append((hole, mine))
            continue
        names: dict[str, float] = defaultdict(float)
        near = shapely.buffer(hole, 6.0, quad_segs=2)
        for k in st.query(near, predicate="intersects"):
            names[streets[k].r.get("n") or ""] += axes[k].intersection(near).length
        name = max(sorted(names), key=names.get) if names else ""
        gaps.append((name, hole, half))

    area, length, longest = defaultdict(float), defaultdict(float), defaultdict(float)
    for name, hole, half in gaps:
        area[name] += hole.area
        length[name] += half
        longest[name] = max(longest[name], half if hole.area / half > RESERVE_WIDTH else 0.0)
    own = {n for n in length if n and area[n] / length[n] > RESERVE_WIDTH and longest[n] > RESERVE_LENGTH}

    add, strips = [], []
    for name, hole, _ in gaps:
        if name in own:
            strips.append(("railway", None, hole))
            stats["own"] += 1
        else:
            add.append(shapely.buffer(hole, 0.02))
            stats["filled"] += 1
            stats["m2"] += hole.area
    for hole, mine in crossed:
        bed = shapely.union_all(shapely.buffer(mine, BED, cap_style="flat"))
        # the ground between two tracks and thin strips beside them go with the bed
        rest = valid(shapely.buffer(shapely.difference(hole, bed), -SLIVER / 2, join_style="mitre"))
        rest = valid(shapely.buffer(rest, SLIVER / 2, join_style="mitre"))
        rest = [p for p in polygons(polygonal(rest)) if p.area > 4.0]
        if stops:
            rest += [stops[k] for k in pt.query(hole, predicate="intersects")]
        g = shapely.difference(hole, shapely.union_all(np.array(rest, dtype=object))) if rest else hole
        g = polygonal(g)
        if not g.is_empty:
            add.append(shapely.buffer(g, 0.02))
            stats["beds"] += 1
            stats["m2"] += g.area
    return add, strips, stats
