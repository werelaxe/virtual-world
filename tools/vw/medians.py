"""Planted medians that only their trees show (stage `ground`, city.json `treeMedians`).

A street with two carriageways is mapped as two lines; the ground between them is roadway once the two half widths meet
(`ground.build_roadway`). Where the map has a row of trees there, as on the Garden Ring of Moscow, the trees stood on the
asphalt. Every row gets a strip of lawn with a kerb, no wider than a planted median, and never on the lanes."""
from __future__ import annotations

import numpy as np
import shapely
from shapely.geometry import LineString

from .geom import polygonal, polygons

DEEP = 1.5                  # m: a tree nearer to the kerb than this is moved behind it (features.KERB_SNAP)
STEP = 24.0                 # m: trees of one row are no farther apart
HALF = 1.6                  # m: half the width of the strip
LANE_KEEP = 1.4             # m: a strip may narrow a carriageway by this much on its side
CROSSING = 2.0              # m: free ground on either side of a crossing for pedestrians
SMALLEST = 12.0             # m²


def tree_strips(trees: list[tuple[float, float]], roadway: list, net: list) -> list:
    """Polygons of the strips. `trees`: planar positions; `roadway`: its polygons; `net`: the segments (roads.Seg)."""
    polys = [p for g in roadway for p in polygons(g)]
    if not trees or not polys:
        return []
    pts = shapely.points(np.asarray(trees, dtype=float))
    rt = shapely.STRtree(polys)
    ti, pi = rt.query(pts, predicate="within")
    deep = np.zeros(len(pts))
    for t, p in zip(ti, pi):
        deep[t] = max(deep[t], polys[p].exterior.distance(pts[t]) if not polys[p].interiors else polys[p].boundary.distance(pts[t]))
    pts = pts[deep > DEEP]
    if not len(pts):
        return []
    road = [s for s in net if s.fam == "road" and not s.tunnel and not s.passage and s.length > 0.1]
    axes = [LineString(s.pts) for s in road]
    at = shapely.STRtree(axes)
    links = []
    for a, b in zip(*shapely.STRtree(pts).query(pts, predicate="dwithin", distance=STEP)):
        if a < b:
            ln = LineString([pts[a].coords[0], pts[b].coords[0]])
            if not len(at.query(ln, predicate="intersects")):
                links.append(ln)
    if not links:
        return []
    strip = shapely.union_all(shapely.buffer(np.array(links, dtype=object), HALF, quad_segs=3))
    near = at.query(strip, predicate="dwithin", distance=20.0)
    lanes = [axes[k].buffer(max(0.5, road[k].hw - LANE_KEEP), quad_segs=2) for k in near]
    walks = [LineString(s.pts) for s in net if s.fam != "road" and not s.tunnel and s.length > 0.1]
    if walks:
        wt = shapely.STRtree(walks)
        lanes += [walks[k].buffer(CROSSING, cap_style="flat") for k in wt.query(strip, predicate="intersects")]
    if lanes:
        strip = shapely.difference(strip, shapely.union_all(np.array(lanes, dtype=object)))
    strip = polygonal(shapely.buffer(shapely.buffer(strip, -0.5, quad_segs=2), 0.5, quad_segs=2))
    return [p for p in polygons(strip) if p.area >= SMALLEST]
