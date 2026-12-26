"""Stage `water`: water polygons with kind and name.

Sources: natural=water / waterway=riverbank|dock / landuse=reservoir|basin areas, multipolygon relations the
extract holds only partly (rebuilt inside the window), the sea side of natural=coastline, and river / canal /
stream centre lines that have no mapped water area (buffered). Piers are cut out of the water (they become land).

Cache layers written:
  water   [{"k": river|canal|pond|lake|sea|water, "n": name?, "g": Polygon|MultiPolygon}]   mutually disjoint
  piers   [{"id", "g"}]                                                                     pier / jetty polygons
"""
from __future__ import annotations

import math

import numpy as np
import shapely
from shapely.geometry import LineString, MultiLineString, Point, box
from shapely.ops import polygonize, unary_union

from .config import City
from .geom import clean, pairs, polygonal, polygons
from .store import Cache
from .tags import parse_length

_KIND = {"river": "river", "canal": "canal", "pond": "pond", "lake": "lake", "reservoir": "pond", "basin": "pond",
         "moat": "canal", "oxbow": "river", "stream": "river", "harbour": "river", "lagoon": "lake", "ditch": "canal",
         "drain": "canal", "reflecting_pool": "pond", "lock": "canal", "fishpond": "pond"}
_LINE_WIDTH = {"river": 10.0, "canal": 7.0, "stream": 2.5}


def is_water_area(tags: dict) -> bool:
    if tags.get("tunnel") not in (None, "no") or tags.get("covered") == "yes" or tags.get("location") == "underground":
        return False
    if tags.get("natural") == "water":
        return tags.get("water") not in ("wastewater", "fountain")
    if tags.get("waterway") in ("riverbank", "dock"):
        return True
    return tags.get("landuse") in ("reservoir", "basin")


def water_kind(tags: dict) -> str:
    if tags.get("waterway") == "riverbank":
        return "river"
    if tags.get("waterway") == "dock":
        return "canal"
    return _KIND.get(tags.get("water", ""), "water")


def rebuild_partial_multipolygon(lines: list, window, land_points: list[tuple[float, float]]):
    """Rebuild the part of a multipolygon inside `window` from its boundary lines.

    The boundary is complete inside the window but its rings do not close (they continue outside the extract),
    so the lines are closed along the window edge and every resulting face is classified by parity: a face is
    inside when a straight path to a point known to be outside (`land_points`) crosses the boundary an odd
    number of times. Several reference points vote.
    """
    ls = [LineString(pairs(xy)) for xy in lines if len(xy) >= 4]
    if not ls:
        return shapely.Polygon()
    clipped = [shapely.intersection(l, window) for l in ls]
    clipped = [c for c in clipped if not c.is_empty]
    if not clipped:
        return shapely.Polygon()
    boundary = unary_union(clipped)
    faces = list(polygonize(unary_union([boundary, window.boundary])))
    inside = []
    for f in faces:
        p = f.representative_point()
        votes = 0
        total = 0
        for q in land_points:
            if f.contains(Point(q)):
                votes -= 3      # the face holds a known outside point
                total += 3
                continue
            cut = shapely.intersection(LineString([(p.x, p.y), q]), boundary)
            if cut.is_empty:
                n = 0
            elif cut.geom_type == "Point":
                n = 1
            elif cut.geom_type == "MultiPoint":
                n = len(cut.geoms)
            else:
                continue        # the path runs along the boundary: no vote
            votes += 1 if n % 2 else -1
            total += 1
        if total and votes > 0:
            inside.append(f)
    return polygonal(unary_union(inside)) if inside else shapely.Polygon()


def sea_from_coastline(coast_lines: list, window):
    """Sea polygons inside `window` from natural=coastline ways (land is on the left of a coastline way)."""
    segs = []
    ls = []
    for xy in coast_lines:
        pts = pairs(xy)
        if len(pts) >= 2:
            ls.append(LineString(pts))
            segs.extend(zip(pts[:-1], pts[1:]))
    if not ls:
        return shapely.Polygon()
    clipped = [shapely.intersection(l, window) for l in ls]
    clipped = [c for c in clipped if not c.is_empty and c.length > 0]
    if not clipped:
        return shapely.Polygon()
    faces = list(polygonize(unary_union(clipped + [window.boundary])))
    if not faces:
        return shapely.Polygon()
    tree = shapely.STRtree(faces)
    sea_votes = np.zeros(len(faces))
    land_votes = np.zeros(len(faces))
    eps = 0.5
    for (x0, y0), (x1, y1) in segs:
        dx, dy = x1 - x0, y1 - y0
        d = math.hypot(dx, dy)
        if d < 1e-6:
            continue
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        if not window.contains(Point(mx, my)):
            continue
        rx, ry = dy / d, -dx / d          # right of the direction of travel = sea
        for sign, votes in ((1.0, sea_votes), (-1.0, land_votes)):
            pt = Point(mx + sign * eps * rx, my + sign * eps * ry)
            for k in tree.query(pt, predicate="intersects"):
                votes[k] += d
    sea = [f for k, f in enumerate(faces) if sea_votes[k] > land_votes[k]]
    return polygonal(unary_union(sea)) if sea else shapely.Polygon()


def run(city: City, cache: Cache, log=print) -> None:
    areas = cache.load("areas")
    ways = cache.load("ways")
    broken = cache.load("broken")
    buildings = cache.load("buildings")
    window = box(*city.window.as_tuple())

    feats: list[dict] = []
    for a in areas:
        t = a["tags"]
        if is_water_area(t) and a["g"].area >= 3.0:
            feats.append({"k": water_kind(t), "n": t.get("name"), "g": a["g"], "src": a["id"]})

    # --- multipolygons osmium could not assemble (the Neva)
    if broken:
        big = sorted(buildings, key=lambda b: -b["g"].area)[:400]
        step = max(1, len(big) // 7)
        land_pts = [(b["g"].representative_point().x, b["g"].representative_point().y) for b in big[::step]][:7]
        for b in broken:
            t = b["tags"]
            if not is_water_area(t):
                continue
            g = clean(rebuild_partial_multipolygon(b["lines"], window, land_pts), 3.0)
            if g.is_empty:
                log(f"  warning: could not rebuild water relation {-b['id']} ({t.get('name')})")
                continue
            log(f"  rebuilt incomplete water relation {-b['id']} ({t.get('name')}): {g.area / 1e6:.2f} km2 in the window")
            feats.append({"k": water_kind(t), "n": t.get("name"), "g": g, "src": b["id"]})

    # --- sea from coastline
    coast = [w["xy"] for w in ways if w["tags"].get("natural") == "coastline"]
    if coast:
        sea = clean(sea_from_coastline(coast, window), 3.0)
        if not sea.is_empty:
            name = (city.cfg.get("style", {}).get("seaName") or None)
            feats.append({"k": "sea", "n": name, "g": sea, "src": 0})
            log(f"  coastline: {len(coast)} ways -> sea {sea.area / 1e6:.2f} km2 in the window")

    # --- names (and kinds) from waterway centre lines
    wlines = []
    for w in ways:
        t = w["tags"]
        if t.get("waterway") in ("river", "canal", "stream") and t.get("tunnel") in (None, "no") and len(w["xy"]) >= 4:
            wlines.append((LineString(pairs(w["xy"])), t))
    if wlines:
        ltree = shapely.STRtree([l for l, _ in wlines])
        for f in feats:
            if f["n"] and f["k"] != "water":
                continue
            best: dict[tuple[str | None, str], float] = {}
            for k in ltree.query(f["g"], predicate="intersects"):
                l, t = wlines[k]
                ln = shapely.intersection(l, f["g"]).length
                key = (t.get("name"), t["waterway"])
                best[key] = best.get(key, 0.0) + ln
            named = {key: v for key, v in best.items() if key[0]}
            pick = max(named.items(), key=lambda kv: kv[1]) if named else (max(best.items(), key=lambda kv: kv[1]) if best else None)
            if pick and pick[1] >= 15.0:
                (name, wk), _ = pick
                if not f["n"] and name:
                    f["n"] = name
                if f["k"] == "water":
                    f["k"] = "canal" if wk == "canal" else "river"

    # --- centre lines without a mapped water area
    if wlines and feats:
        near_water = shapely.buffer(unary_union([f["g"] for f in feats]), 1.0)     # once: a second each in a big city
        n_added = 0
        for l, t in wlines:
            if t.get("intermittent") == "yes":
                continue
            rest = shapely.difference(l, near_water)
            if rest.length < max(10.0, 0.3 * l.length):
                continue
            width = parse_length(t.get("width")) or _LINE_WIDTH[t["waterway"]]
            width = min(max(width, 1.5), 40.0)
            g = clean(shapely.buffer(rest, width / 2, cap_style="flat", join_style="round", quad_segs=3), 3.0)
            if not g.is_empty:
                feats.append({"k": "canal" if t["waterway"] == "canal" else "river", "n": t.get("name"), "g": g, "src": 0})
                n_added += 1
        if n_added:
            log(f"  buffered {n_added} waterway centre lines that have no water area")

    # --- piers
    piers = []
    for a in areas:
        if a["tags"].get("man_made") in ("pier", "quay") and a["g"].area >= 1.0:
            piers.append({"id": a["id"], "g": a["g"], "floating": a["tags"].get("floating") == "yes"})
    area_ids = {a["id"] for a in areas}
    for w in ways:
        t = w["tags"]
        if t.get("man_made") == "pier" and w["id"] not in area_ids and len(w["xy"]) >= 4:
            pts = pairs(w["xy"])
            if pts[0] == pts[-1]:
                continue
            width = parse_length(t.get("width")) or 2.5
            g = clean(shapely.buffer(LineString(pts), min(max(width, 1.0), 12.0) / 2, cap_style="flat", join_style="mitre"), 1.0)
            if not g.is_empty:
                piers.append({"id": w["id"], "g": g, "floating": t.get("floating") == "yes"})
    pier_union = unary_union([p["g"] for p in piers]) if piers else None

    # --- make the features disjoint (bigger first), cut the piers out
    feats.sort(key=lambda f: (f["k"] == "sea", -f["g"].area))
    # (each is cut by the kept ones it meets only: one growing union of a whole big city takes minutes; `far_ring`, which
    # touches nothing, sends every one through the overlay, so that the rings begin at the same vertex as before)
    far_ring = shapely.Polygon(box(-1e6, -1e6, 1e6, 1e6).exterior, [box(-9e5, -9e5, 9e5, 9e5).exterior])
    out = []
    kept: dict[int, object] = {}
    ftree = shapely.STRtree([f["g"] for f in feats])
    for k, f in enumerate(feats):
        g = f["g"]
        over = [kept[int(q)] for q in sorted(ftree.query(g, predicate="intersects")) if int(q) in kept]
        g = shapely.difference(g, unary_union([*over, far_ring]))
        g = clean(g, 3.0)
        if g.is_empty:
            continue
        kept[k] = g
        if pier_union is not None:
            g = clean(shapely.difference(g, pier_union), 3.0)
            if g.is_empty:
                continue
        rec = {"k": f["k"], "g": g}
        if f["n"]:
            rec["n"] = f["n"]
        out.append(rec)

    cache.save("water", out)
    cache.save("piers", [{"id": p["id"], "g": p["g"]} for p in piers])
    total = sum(r["g"].area for r in out)
    kinds: dict[str, int] = {}
    for r in out:
        kinds[r["k"]] = kinds.get(r["k"], 0) + 1
    log(f"  water: {len(out)} features, {total / 1e6:.2f} km2 {kinds}; {len(piers)} piers")
