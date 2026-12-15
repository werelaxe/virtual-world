"""Stage `far`: far.vwz, the simplified volumes of every building for the skyline (docs/data-format.md).

Input is the cache layer `buildings_resolved` (every baked Building and Part with its absolute footprint).
A building without parts is written as its outline; a building with `hp` is replaced by its parts, so that
domes, drums and spires survive. Parts that only exist because a building passage was carved are folded back:
a building whose parts are all carved halves is written as its outline, and the halves of a carved real part
are written as that part.
"""
from __future__ import annotations

import math
import time
from collections import defaultdict

import shapely
from shapely.geometry import Polygon

from . import FORMAT
from .chunks import write_vwz
from .config import TILE_SIZE, City
from .geom import GRID, encode_polygon, polygons
from .store import Cache

SIMPLIFY = 1.5          # m, tolerance for ordinary footprints
HOLE_MIN = 150.0        # m², smaller courtyards are closed
#: attributes copied into a FarBuilding when present (id, h, rs, rh, era are always present)
OPTIONAL = ("rd", "ro", "c", "rc", "ar", "nw")
#: a part of a building is kept only when it shows in the skyline or carries floor area
PART_MIN_AREA = 12.0    # m²: smaller parts are kept only when they are tall (spires, finials, columns)
PART_TALL = 5.0         # m of own height that makes a small part worth keeping


def simplify_footprint(poly: Polygon, tolerance: float = SIMPLIFY, hole_min: float = HOLE_MIN) -> Polygon | None:
    """Close small courtyards and simplify. The tolerance shrinks for small footprints so that a spire 2 m
    across stays a polygon instead of collapsing. Returns None when nothing usable is left."""
    if poly.is_empty or poly.area <= 0:
        return None
    holes = [h for h in poly.interiors if Polygon(h).area >= hole_min]
    p = Polygon(poly.exterior, holes)
    tol = min(tolerance, max(0.05, 0.12 * math.sqrt(p.area)))
    s = shapely.simplify(p, tol, preserve_topology=True)
    if not s.is_valid:
        s = shapely.make_valid(s)
    s = shapely.set_precision(s, GRID)
    best = None
    for q in polygons(s):
        if best is None or q.area > best.area:
            best = q
    if best is None or best.area < 0.2 * poly.area:
        # simplification destroyed the shape (very thin footprints): keep the original on the grid
        best = None
        for q in polygons(shapely.set_precision(p, GRID)):
            if best is None or q.area > best.area:
                best = q
    return best if best is not None and best.area > 0 else None


def far_object(a: dict, poly: Polygon, tile: tuple[int, int], mh: float | None = None) -> dict | None:
    s = simplify_footprint(poly)
    if s is None:
        return None
    enc = encode_polygon(s, tile[0] * TILE_SIZE, tile[1] * TILE_SIZE)
    if enc is None:
        return None
    o = {"id": a["id"], "h": a["h"]}
    m = a.get("mh", 0) if mh is None else mh
    if m:
        o["mh"] = m
    o["lv"] = a["lv"]
    o["rs"] = a["rs"]
    o["rh"] = a["rh"]
    for key in OPTIONAL:
        if key in a:
            o[key] = a[key]
    o["era"] = a["era"]
    o["p"] = enc
    return o


def build(resolved: list[dict], log=print) -> tuple[dict, dict]:
    """far.vwz content and statistics from `buildings_resolved` records."""
    buildings = [r for r in resolved if not r["part"]]
    parts_of: dict[int, list[dict]] = defaultdict(list)
    orphans = []
    for r in resolved:
        if r["part"]:
            b = r["a"].get("b")
            if b is None:
                orphans.append(r)
            else:
                parts_of[b].append(r)
    tiles: dict[tuple[int, int], list] = defaultdict(list)
    st = {"buildings": 0, "parts": 0, "folded": 0, "dropped_parts": 0, "failed": 0}

    def emit(r, mh=None, count="buildings"):
        o = far_object(r["a"], r["g"], tuple(r["tile"]), mh)
        if o is None:
            st["failed"] += 1
            return
        tiles[tuple(r["tile"])].append(o)
        st[count] += 1

    seen_hp: set[int] = set()
    for r in buildings:
        a = r["a"]
        kids = parts_of.get(a["id"], []) if a.get("hp") else []
        if not kids:
            emit(r)
            continue
        if all(k["a"].get("tn") for k in kids):
            # only the passage carving made parts: from afar it is the plain outline
            emit(r)
            st["folded"] += 1
            continue
        if a["id"] in seen_hp:
            continue            # a multipolygon building: its parts were written with the first outline
        seen_hp.add(a["id"])
        top = max(k["a"]["h"] for k in kids)
        for k in kids:
            ka = k["a"]
            if ka.get("tn") == 1:
                continue        # the lower half of a carved part: its upper half is written from the ground
            own = ka["h"] - ka.get("mh", 0)
            if k["g"].area < PART_MIN_AREA and own < PART_TALL and ka["h"] < top - 0.01:
                st["dropped_parts"] += 1
                continue
            emit(k, mh=k.get("mh0") if ka.get("tn") == 2 else None, count="parts")
    for r in orphans:
        emit(r, count="parts")
    out = {"format": FORMAT, "tiles": {f"{i}_{j}": v for (i, j), v in sorted(tiles.items())}}
    return out, st


def run(city: City, cache: Cache, log=print) -> dict:
    t0 = time.time()
    resolved = cache.load("buildings_resolved")
    out, st = build(resolved, log)
    city.out_dir.mkdir(parents=True, exist_ok=True)
    size = write_vwz(city.out_dir / "far.vwz", out)
    n_v = sum(len(r) // 2 for objs in out["tiles"].values() for o in objs for r in o["p"])
    st.update({"bytes": size, "tiles": len(out["tiles"]), "vertices": n_v})
    cache.save_json("far_info", st)
    log(f"  far: {st['buildings']} outlines ({st['folded']} with carved passages folded back) + {st['parts']} parts "
        f"in {st['tiles']} tiles, {st['dropped_parts']} minor parts dropped, {st['failed']} failed, {n_v} vertices, "
        f"{size / 1e6:.2f} MB -> {city.out_dir / 'far.vwz'} ({time.time() - t0:.1f}s)")
    return st
