"""Stage `features`: street centre lines, rails, barriers, mapped props and POIs.

Nothing is invented here except where a mapped object has to be placed (signals at the kerb of a signalised
junction, bollards along a mapped bollard row): those props carry `g: 1`. Unmapped trees and lamps are the
business of a later stage.

Cache layer written: `layer_features` (tile layer with ways, rails, barriers, props, pois).
"""
from __future__ import annotations

import math
import time
from collections import defaultdict

import numpy as np
import shapely
import shapely.ops
from shapely.geometry import LineString, Point
from shapely.ops import unary_union

from .config import TILE_SIZE, City
from .geo import bearing_deg, point_in_tile, stable_hash, unit_hash, wrap_bearing
from .geom import clip_line_to_tiles, encode_line, line_substring, pairs, polygons
from .ground import bridge_intervals
from .roads import Seg, load_network
from .store import Cache
from .tags import is_yes, parse_direction, parse_float, parse_length
from .tiles import TileLayer

BARRIER_KINDS = {"fence": 1.6, "wall": 2.2, "hedge": 1.2, "retaining_wall": 1.0, "guard_rail": 0.75, "handrail": 1.0,
                 "chain": 0.6, "city_wall": 6.0}
_BARRIER_ALIASES = {"jersey_barrier": "wall", "railing": "fence", "wire_fence": "fence"}
NEEDLE_GENERA = ("picea", "pinus", "larix", "abies", "thuja", "juniperus", "taxus", "pseudotsuga", "ель", "сосна",
                 "лиственница", "пихта", "туя")
#: amenity values that are not points of interest (street furniture, parking, ...)
AMENITY_SKIP = {"bench", "waste_basket", "waste_disposal", "bicycle_parking", "vending_machine", "parking",
                "parking_entrance", "parking_space", "recycling", "post_box", "clock", "fountain", "shelter",
                "telephone", "charging_station", "drinking_water", "payment_terminal", "parcel_locker", "smoking_area",
                "loading_dock", "motorcycle_parking", "grit_bin", "bbq", "hunting_stand", "atm", "lounger",
                "bicycle_repair_station", "compressed_air", "water_point", "trolley_bay", "letter_box", "give_box",
                "table", "weighbridge", "ticket_validator", "device_charging_station"}
POI_KEYS = ("shop", "amenity", "tourism", "office", "craft", "leisure", "healthcare", "historic", "club")
LEISURE_POI = {"fitness_centre", "sports_centre", "dance", "sauna", "escape_game", "bowling_alley", "amusement_arcade",
               "sports_hall", "stadium", "swimming_pool", "ice_rink", "indoor_play", "water_park", "miniature_golf",
               "park", "garden", "marina", "resort", "adult_gaming_centre", "hackerspace", "trampoline_park"}
TOURISM_SKIP = {"artwork", "information", "yes", "picnic_site", "camp_pitch"}
HISTORIC_SKIP = {"memorial", "yes", "tomb", "cannon", "milestone", "boundary_stone", "wayside_cross", "anchor",
                 "shield", "railway_car", "locomotive", "vehicle", "exhibit", "epigraph"}


#: props that stand on the pavement: mapped ones found this deep (m) inside the roadway are moved to the kerb
#: (mapping slack); deeper ones are left as mapped (lamps hung over the street, trees on a median the roadway
#: closes over). Signals the pipeline places itself are always moved off the roadway.
KERB_SNAP = {"lamp": 1.5, "tree": 1.5, "stop": 8.0}
KERB_CLEAR = {"lamp": 0.4, "tree": 0.8, "stop": 0.6, "signal": 0.4}
#: fences at the kerb found on the roadway: how deep at most (m), how long a stretch at least, how far behind the kerb
#: they are put, and the step they are looked at in
FENCE_SNAP = 2.5
FENCE_RUN = 6.0
FENCE_CLEAR = 0.25
FENCE_STEP = 2.0
FENCES = {"fence", "guard_rail", "handrail", "chain", "hedge"}
#: props whose `d` is an axis (a road, a gate): 0 <= d < 180
AXIAL = {"crossing", "gate", "liftgate", "bump"}


class Kerb:
    """Point queries against the roadway polygons (every surface): is a point on the carriageway, and where is
    the nearest spot on the pavement beside it."""

    def __init__(self, roadway: list[dict], footprints: list | None = None):
        polys = [p for r in roadway for p in polygons(r["g"])]
        self.polys = polys
        self.tree = shapely.STRtree(polys) if polys else None
        self.solids = [p for g in (footprints or ()) for p in polygons(g)]
        self.solid_tree = shapely.STRtree(self.solids) if self.solids else None

    def in_building(self, e: float, n: float, grace: float = 0.25) -> bool:
        """Does the point stand more than `grace` metres inside a building footprint?"""
        if self.solid_tree is None:
            return False
        pt = Point(e, n)
        for k in self.solid_tree.query(pt, predicate="within"):
            if self.solids[int(k)].boundary.distance(pt) > grace:
                return True
        return False

    def _hits(self, e: float, n: float) -> list[int]:
        if self.tree is None:
            return []
        cand = self.tree.query(Point(e, n))
        return [int(k) for k in cand if shapely.contains_xy(self.polys[int(k)], e, n)]

    def inside(self, e: float, n: float) -> bool:
        return bool(self._hits(e, n))

    def depth(self, e: float, n: float) -> float:
        """Distance from the point to the edge of the roadway it stands on (0 when it is not on the roadway)."""
        hits = self._hits(e, n)
        if not hits:
            return 0.0
        pt = Point(e, n)
        return max(self.polys[k].boundary.distance(pt) for k in hits)

    def push(self, e: float, n: float, dx: float, dy: float, clear: float, reach: float = 25.0):
        """Walk from (e, n) along the unit direction (dx, dy) until the point is `clear` metres past the edge of
        the roadway. None when the roadway does not end within `reach`."""
        s = 0.0
        while s <= reach:
            x, y = e + dx * s, n + dy * s
            if not self.inside(x, y):
                x2, y2 = x + dx * clear, y + dy * clear
                if not self.inside(x2, y2):
                    return x2, y2
            s += 0.25
        return None

    def nearest_out(self, e: float, n: float, clear: float):
        """The nearest spot `clear` metres outside the roadway (the point itself when it is not on it)."""
        hits = self._hits(e, n)
        if not hits:
            return e, n
        pt = Point(e, n)
        best = None
        for k in hits:
            q = shapely.ops.nearest_points(self.polys[k].boundary, pt)[0]
            d = q.distance(pt)
            if best is None or d > best[0]:          # the deepest polygon decides: overlapping surfaces
                best = (d, q)
        d, q = best
        ux, uy = (q.x - e) / (d or 1.0), (q.y - n) / (d or 1.0)
        got = self.push(e, n, ux, uy, clear, d + 2.0)
        return got if got is not None else (q.x + ux * clear, q.y + uy * clear)


def off_roadway(kerb: Kerb, pts: list) -> tuple[list, float]:
    """A fence drawn along the kerb of a street, moved off the roadway where the baked kerb lies behind it.

    The mapper drew the fence and the kerb where they are; the baked kerb follows a guessed width. Stretches of at
    least FENCE_RUN metres that stand on the roadway not deeper than FENCE_SNAP are moved to FENCE_CLEAR behind the
    kerb; a fence that crosses the roadway, or stands in the middle of it (between two directions), stays.
    Returns the line and the metres moved."""
    ln = LineString(pts)
    if ln.length < FENCE_RUN or kerb.tree is None or not len(kerb.tree.query(ln, predicate="intersects")):
        return pts, 0.0
    at = sorted({0.0, ln.length, *(ln.project(Point(p)) for p in pts), *np.arange(FENCE_STEP, ln.length, FENCE_STEP)})
    # (the vertices of the way keep their own places)
    line = shapely.get_coordinates(shapely.line_interpolate_point(ln, at)).tolist()
    deep = [kerb.depth(x, y) for x, y in line]
    moved = 0.0
    k = 0
    while k < len(line):
        if not 0.0 < deep[k] <= FENCE_SNAP:
            k += 1
            continue
        j = k
        while j + 1 < len(line) and 0.0 < deep[j + 1] <= FENCE_SNAP:
            j += 1
        if at[j] - at[k] >= FENCE_RUN:
            new = [kerb.nearest_out(x, y, FENCE_CLEAR) for x, y in line[k:j + 1]]
            far = max(math.hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(new, line[k:j + 1]))
            if LineString(new).length <= 1.15 * (at[j] - at[k]) and far <= FENCE_SNAP + 0.6:
                line[k:j + 1] = [list(q) for q in new]
                moved += at[j] - at[k]
        k = j + 1
    if moved == 0.0:
        return pts, 0.0
    return list(shapely.simplify(LineString(line), 0.06).coords), moved


def _dir_at(seg: Seg, idx: int) -> tuple[float, float]:
    """Unit direction of travel along the way at node index `idx`."""
    pts = seg.pts
    a = pts[max(0, idx - 1)]
    b = pts[min(len(pts) - 1, idx + 1)]
    d = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
    return ((b[0] - a[0]) / d, (b[1] - a[1]) / d)


def run(city: City, cache: Cache, log=print) -> None:
    t0 = time.time()
    ways = cache.load("ways")
    nodes = cache.load("nodes")
    areas = cache.load("areas")
    bridges = cache.load("bridges")
    water = cache.load("water_final")
    i0, i1, j0, j1 = city.tile_range
    T = TILE_SIZE
    layer = TileLayer("features")

    def in_range(ij):
        return i0 <= ij[0] <= i1 and j0 <= ij[1] <= j1

    def tile_xy(e, n):
        return point_in_tile(e, n, T)

    net = load_network(ways, cache.load_json("streets"))
    cuts = bridge_intervals(bridges)

    # ------------------------------------------------------------------ ways and rails
    def stretches(seg: Seg):
        """[(s0, s1, bridge id or None)] covering the way."""
        iv = sorted(cuts.get(seg.id, ()))
        out = []
        s = 0.0
        for a, b, bid in iv:
            a, b = max(0.0, a), min(seg.length, b)
            if a - s > 0.05:
                out.append((s, a, None))
            if b - max(a, s) > 0.05:
                out.append((max(a, s), b, bid))
            s = max(s, b)
        if seg.length - s > 0.05:
            out.append((s, seg.length, None))
        return out

    n_ways = n_rails = 0
    for seg in net:
        if seg.tunnel or seg.tags.get("highway") in ("construction", "proposed"):
            continue
        for s0, s1, bid in stretches(seg):
            sub = seg.pts if (s0 <= 0.0 and s1 >= seg.length) else line_substring(seg.pts, s0, s1)
            if len(sub) < 2:
                continue
            for ij, pts, ps0 in clip_line_to_tiles(sub, T, s0):
                if not in_range(ij):
                    continue
                pl = encode_line(pts, ij[0] * T, ij[1] * T)
                if pl is None:
                    continue
                if seg.fam in ("road", "foot"):
                    r = seg.r
                    w = {"id": seg.id, "k": r["k"]}
                    if "n" in r:
                        w["n"] = r["n"]
                    if seg.fam == "road":
                        w["ln"] = r["ln"]
                    if r["ow"]:
                        w["ow"] = r["ow"]
                    w["w"] = r["w"]
                    if r.get("pk"):
                        w["pk"] = r["pk"]
                    w["s"] = r["s"]
                    if bid is not None:
                        w["br"] = bid
                    if seg.passage:
                        w["tn"] = 1
                    if r.get("lit"):
                        w["lit"] = 1
                    w["s0"] = round(ps0, 2)
                    w["pl"] = pl
                    layer.add(ij[0], ij[1], "ways", w)
                    n_ways += 1
                else:
                    rl = {"id": seg.id, "k": seg.r["k"]}
                    if bid is not None:
                        rl["br"] = bid
                    rl["s0"] = round(ps0, 2)
                    rl["pl"] = pl
                    layer.add(ij[0], ij[1], "rails", rl)
                    n_rails += 1
    log(f"  ways: {n_ways} pieces, rails: {n_rails} pieces ({time.time() - t0:.1f}s)")

    # ------------------------------------------------------------------ barriers
    water_edge = None
    if water:
        wb = unary_union([w["g"] for w in water]).boundary
        water_edge = shapely.buffer(wb, 2.5, quad_segs=2)
        shapely.prepare(water_edge)
    n_bar = 0
    fence_moved = 0.0
    kerb = Kerb(cache.load("roadway"), [r["g"] for r in cache.load("buildings_resolved") if not r["part"]])
    bollard_rows = []
    for w in ways:
        t = w["tags"]
        bk = t.get("barrier")
        if bk is None or len(w["xy"]) < 4:
            continue
        if bk == "bollard":
            bollard_rows.append(w)
            continue
        bk = _BARRIER_ALIASES.get(bk, bk)
        if bk not in BARRIER_KINDS:
            continue
        if t.get("tunnel") not in (None, "no") or t.get("indoor") not in (None, "no") or t.get("location") == "underground":
            continue
        lvl = parse_float(t.get("level"))
        if lvl is not None and lvl != 0:
            continue
        h = parse_length(t.get("height"))
        mh = parse_length(t.get("min_height"))
        if mh is None or not (0.05 <= mh <= 200):
            mh = 0.0
        if h is not None and mh > 0:
            h = h - mh                   # `height` is the top above the ground: a railing on top of a structure
        if h is None or not (0.1 <= h <= 30):
            h = BARRIER_KINDS[bk]
        pts = pairs(w["xy"])
        typ = t.get("fence_type") or t.get("wall") or t.get("material")
        along_water = False
        if water_edge is not None:
            ln = LineString(pts)
            if ln.length > 0 and water_edge.intersects(ln):
                along_water = shapely.intersection(ln, water_edge).length >= 0.6 * ln.length
        if bk in FENCES and not along_water:
            pts, m = off_roadway(kerb, pts)
            fence_moved += m
        for ij, pp, _ in clip_line_to_tiles(pts, T):
            if not in_range(ij):
                continue
            pl = encode_line(pp, ij[0] * T, ij[1] * T)
            if pl is None:
                continue
            b = {"k": bk, "h": round(h, 2)}
            if mh > 0:
                b["mh"] = round(mh, 2)
            if typ and typ not in ("no", "yes"):
                b["t"] = typ.strip().lower()
            if along_water:
                b["wt"] = 1
            b["pl"] = pl
            layer.add(ij[0], ij[1], "barriers", b)
            n_bar += 1
    log(f"  barriers: {n_bar} pieces, {fence_moved / 1000:.1f} km of fences moved off the roadway ({time.time() - t0:.1f}s)")

    # ------------------------------------------------------------------ props
    roads = [s for s in net if s.fam == "road" and not s.tunnel and s.tags.get("highway") not in ("construction", "proposed")]
    streets = [s for s in roads if s.r["k"] not in ("service", "track")]
    foots = [s for s in net if s.fam == "foot" and not s.tunnel]
    road_lines = np.array([LineString(s.pts) for s in roads], dtype=object)
    street_lines = np.array([LineString(s.pts) for s in streets], dtype=object)
    foot_lines = np.array([LineString(s.pts) for s in foots], dtype=object)
    road_tree = shapely.STRtree(road_lines) if len(road_lines) else None
    street_tree = shapely.STRtree(street_lines) if len(street_lines) else None
    foot_tree = shapely.STRtree(foot_lines) if len(foot_lines) else None
    node_roads: dict[int, list[tuple[int, int]]] = defaultdict(list)      # node id -> [(index in roads, node index)]
    for k, s in enumerate(roads):
        for idx, nid in enumerate(s.nd):
            node_roads[nid].append((k, idx))
    node_any: dict[int, list[tuple[Seg, int]]] = defaultdict(list)
    for s in net:
        if s.fam in ("road", "foot"):
            for idx, nid in enumerate(s.nd):
                node_any[nid].append((s, idx))

    counts: dict[str, int] = defaultdict(int)
    snapped: dict[str, int] = defaultdict(int)

    def add_prop(kind: str, e: float, n: float, **extra):
        if kind in KERB_SNAP and kerb.inside(e, n) and kerb.depth(e, n) <= KERB_SNAP[kind]:
            e, n = kerb.nearest_out(e, n, KERB_CLEAR[kind])
            snapped[kind] += 1
        ij, x, y = tile_xy(e, n)
        if not in_range(ij):
            return
        p = {"k": kind, "x": x, "y": y}
        for key, val in extra.items():
            if val is not None:
                p[key] = val
        if "d" in p:
            p["d"] = wrap_bearing(p["d"], 180.0 if kind in AXIAL else 360.0)
        layer.add(ij[0], ij[1], "props", p)
        counts[kind] += 1

    def nearest(tree, lines, e, n, max_d):
        """(index, distance, nearest point on the line, unit direction of the line there) or None."""
        if tree is None:
            return None
        pt = Point(e, n)
        res = tree.query_nearest(pt, max_distance=max_d, return_distance=True, all_matches=False)
        if len(res[0]) == 0:
            return None
        k = int(res[0][0])
        ln = lines[k]
        s = ln.project(pt)
        q = ln.interpolate(s)
        a = ln.interpolate(max(0.0, s - 0.5))
        b = ln.interpolate(min(ln.length, s + 0.5))
        d = math.hypot(b.x - a.x, b.y - a.y) or 1.0
        return k, float(res[1][0]), (q.x, q.y), ((b.x - a.x) / d, (b.y - a.y) / d)

    def towards_bearing(e, n, hit) -> float | None:
        if hit is None:
            return None
        qx, qy = hit[2]
        if abs(qx - e) + abs(qy - n) < 1e-6:
            return None
        return round(bearing_deg(qx - e, qy - n), 1)

    def road_bearing_keeping_right(e, n, hit) -> float | None:
        """Bearing of the road such that the point lies on its right side."""
        if hit is None:
            return None
        (qx, qy), (dx, dy) = hit[2], hit[3]
        cross = dx * (n - qy) - dy * (e - qx)       # > 0: the point is to the left of the direction
        if cross > 0:
            dx, dy = -dx, -dy
        return round(bearing_deg(dx, dy), 1)

    stations = [(n["e"], n["n"], n["tags"].get("name")) for n in nodes
                if n["tags"].get("railway") == "station" and (n["tags"].get("station") == "subway" or n["tags"].get("subway") == "yes")
                and n["tags"].get("name")]

    for nd in nodes:
        t = nd["tags"]
        e, n, nid = nd["e"], nd["n"], nd["id"]
        if t.get("location") in ("underground", "indoor") or t.get("indoor") in ("yes", "room"):
            continue
        lvl = parse_float(t.get("level"))
        underground = lvl is not None and lvl < 0
        hw = t.get("highway")
        am = t.get("amenity")
        if t.get("natural") == "tree":
            h = parse_length(t.get("height"))
            u = unit_hash("tree", nid)
            if h is None or not (1.0 <= h <= 60.0):
                h = 8.0 + 9.0 * u
            cr = parse_length(t.get("diameter_crown"))
            cr = cr / 2 if cr else h * (0.24 + 0.1 * unit_hash("crown", nid))
            genus = (t.get("genus") or t.get("species") or t.get("genus:ru") or "").lower()
            needle = t.get("leaf_type") == "needleleaved" or any(g in genus for g in NEEDLE_GENERA)
            if needle and "diameter_crown" not in t:
                cr *= 0.6
            add_prop("tree", e, n, h=round(h, 1), cr=round(min(8.0, max(1.0, cr)), 1), lt="n" if needle else "b")
        elif t.get("natural") == "shrub":
            add_prop("shrub", e, n)
        elif hw == "street_lamp":
            hit = nearest(road_tree, road_lines, e, n, 25.0)
            typ = "street"
            if hit is None:
                hit = nearest(foot_tree, foot_lines, e, n, 15.0)
                typ = "park"
            d = towards_bearing(e, n, hit)
            if d is None:
                d = round(360.0 * unit_hash("lamp", nid), 1)
            mount = t.get("lamp_mount") or t.get("support")
            add_prop("lamp", e, n, d=d, t=typ, m="wall" if mount in ("wall_mounted", "wall", "wall_mount") else None)
        elif hw == "traffic_signals":
            _signals(nd, node_roads, roads, add_prop, kerb, snapped)
        elif hw == "crossing":
            lst = node_roads.get(nid)
            if lst:
                k, idx = max(lst, key=lambda ki: roads[ki[0]].rank)
                s = roads[k]
                dx, dy = _dir_at(s, idx)
                sg = 1 if (t.get("crossing") == "traffic_signals" or is_yes(t.get("crossing:signals"))) else None
                add_prop("crossing", e, n, d=round(bearing_deg(dx, dy) % 180.0, 1), w=s.r["w"], sg=sg)
        elif am == "bench" and not underground:
            d = parse_direction(t.get("direction"))
            if d is None:
                hit = nearest(foot_tree, foot_lines, e, n, 8.0) or nearest(road_tree, road_lines, e, n, 12.0)
                d = towards_bearing(e, n, hit)
            if d is None:
                d = round(360.0 * unit_hash("bench", nid), 1)
            add_prop("bench", e, n, d=round(d, 1))
        elif am == "waste_basket" and not underground:
            add_prop("bin", e, n)
        elif t.get("barrier") == "bollard":
            add_prop("bollard", e, n)
        elif t.get("barrier") == "block":
            add_prop("block", e, n)
        elif t.get("barrier") in ("gate", "lift_gate", "swing_gate", "sliding_gate", "wicket_gate"):
            lst = node_any.get(nid)
            if lst and not any(s.tunnel and not s.passage for s, _ in lst):
                s, idx = max(lst, key=lambda si: si[0].rank)
                dx, dy = _dir_at(s, idx)
                kind = "liftgate" if t["barrier"] == "lift_gate" else "gate"
                add_prop(kind, e, n, d=round(bearing_deg(dx, dy) % 180.0, 1), w=s.r["w"])
        elif t.get("emergency") == "fire_hydrant":
            add_prop("hydrant", e, n)
        elif am == "post_box":
            add_prop("postbox", e, n)
        elif t.get("man_made") == "flagpole":
            add_prop("flagpole", e, n)
        elif t.get("advertising") == "column":
            add_prop("adcolumn", e, n)
        elif t.get("advertising") == "billboard":
            hit = nearest(road_tree, road_lines, e, n, 40.0)
            add_prop("billboard", e, n, d=towards_bearing(e, n, hit))
        elif am == "clock":
            sup = t.get("support")
            add_prop("clock", e, n, t="wall" if sup in ("wall_mounted", "wall", "wall_mount") else None)
        elif hw == "bus_stop" or (t.get("public_transport") == "platform" and
                                  (is_yes(t.get("bus")) or is_yes(t.get("tram")) or is_yes(t.get("trolleybus")) or hw == "bus_stop")):
            hit = nearest(street_tree, street_lines, e, n, 30.0)
            typ = "tram" if is_yes(t.get("tram")) and not is_yes(t.get("bus")) else ("trolleybus" if is_yes(t.get("trolleybus")) and not is_yes(t.get("bus")) else "bus")
            add_prop("stop", e, n, n_=t.get("name"), d=road_bearing_keeping_right(e, n, hit),
                     sh=1 if is_yes(t.get("shelter")) else None, t=typ)
        elif t.get("railway") == "subway_entrance":
            name = t.get("name")
            if not name and stations:
                best = min(stations, key=lambda s: (s[0] - e) ** 2 + (s[1] - n) ** 2)
                if (best[0] - e) ** 2 + (best[1] - n) ** 2 < 500.0 ** 2:
                    name = best[2]
            add_prop("subway", e, n, n_=name)
        elif am == "fountain":
            r = parse_length(t.get("diameter"))
            add_prop("fountain", e, n, r=round(min(30.0, max(0.5, r / 2)), 1) if r else 2.5, n_=t.get("name"))
        elif t.get("historic") in ("memorial", "monument") and not underground:
            add_prop("memorial", e, n, n_=t.get("name"), t=t.get("memorial") or ("monument" if t["historic"] == "monument" else "memorial"),
                     wd=t.get("wikidata"))
        elif t.get("tourism") == "artwork" and not underground:
            add_prop("artwork", e, n, n_=t.get("name"), t=t.get("artwork_type") or "sculpture")
        elif t.get("historic") == "cannon":
            add_prop("cannon", e, n)
        elif t.get("man_made") == "planter":
            add_prop("planter", e, n)
        elif t.get("man_made") == "chimney":
            h = parse_length(t.get("height"))
            add_prop("chimney", e, n, h=round(h, 1) if h and 3 <= h <= 400 else 35.0)
        elif t.get("man_made") in ("mast", "tower", "communications_tower"):
            h = parse_length(t.get("height"))
            add_prop("mast", e, n, h=round(h, 1) if h and 3 <= h <= 400 else (30.0 if t["man_made"] == "mast" else 25.0),
                     t=t.get("tower:type") or t["man_made"])
        elif t.get("traffic_calming") in ("bump", "hump", "table", "cushion", "rumble_strip"):
            lst = node_roads.get(nid)
            if lst:
                k, idx = max(lst, key=lambda ki: roads[ki[0]].rank)
                dx, dy = _dir_at(roads[k], idx)
                add_prop("bump", e, n, d=round(bearing_deg(dx, dy) % 180.0, 1), w=roads[k].r["w"])
        elif am == "bicycle_parking" and not underground:
            add_prop("bikeparking", e, n)
        elif t.get("man_made") == "manhole":
            add_prop("manhole", e, n)

    # mapped tree rows: the row is mapped, the single trees are not, so they are spaced along it (no `g`:
    # a later stage that plants unmapped trees must treat these as existing ones)
    n_row_trees = 0
    for w in ways:
        t = w["tags"]
        if t.get("natural") != "tree_row" or len(w["xy"]) < 4:
            continue
        ln = LineString(pairs(w["xy"]))
        if ln.length < 3.0:
            continue
        tagged_h = parse_length(t.get("height"))
        genus = (t.get("genus") or t.get("species") or t.get("genus:ru") or t.get("species:ru") or "").lower()
        needle = t.get("leaf_type") == "needleleaved" or any(g in genus for g in NEEDLE_GENERA)
        step = 6.0 + 2.5 * unit_hash("rowstep", w["id"])
        m = max(1, int(round(ln.length / step)))
        for q in range(m + 1):
            p = ln.interpolate(ln.length * q / m)
            u = unit_hash("rowtree", w["id"], q)
            h = tagged_h if tagged_h and 1.0 <= tagged_h <= 60.0 else 9.0 + 6.0 * u
            h *= 0.9 + 0.2 * unit_hash("rowh", w["id"], q)
            cr = h * (0.24 + 0.08 * unit_hash("rowcr", w["id"], q)) * (0.6 if needle else 1.0)
            add_prop("tree", p.x, p.y, h=round(h, 1), cr=round(min(8.0, max(1.0, cr)), 1), lt="n" if needle else "b", row=1)
            n_row_trees += 1
    # mapped rows of bollards
    for w in bollard_rows:
        pts = pairs(w["xy"])
        ln = LineString(pts)
        if ln.length < 0.5:
            continue
        m = max(1, int(round(ln.length / 1.5)))
        for q in range(m + 1):
            p = ln.interpolate(ln.length * q / m)
            add_prop("bollard", p.x, p.y, g=1)
    # fountains, memorials and artworks mapped as areas
    for a in areas:
        t = a["tags"]
        if t.get("location") in ("underground", "indoor"):
            continue
        c = a["g"].representative_point() if not a["g"].is_empty else None
        if c is None:
            continue
        if t.get("amenity") == "fountain":
            cc = a["g"].centroid
            add_prop("fountain", cc.x, cc.y, r=round(min(30.0, max(0.8, math.sqrt(a["g"].area / math.pi))), 1), n_=t.get("name"))
        elif t.get("historic") in ("memorial", "monument") and "building" not in t:
            cc = a["g"].centroid
            add_prop("memorial", cc.x, cc.y, n_=t.get("name"), t=t.get("memorial") or ("monument" if t["historic"] == "monument" else "memorial"),
                     wd=t.get("wikidata"))
        elif t.get("tourism") == "artwork" and "building" not in t:
            cc = a["g"].centroid
            add_prop("artwork", cc.x, cc.y, n_=t.get("name"), t=t.get("artwork_type") or "sculpture")
        elif t.get("public_transport") == "platform" and (is_yes(t.get("bus")) or is_yes(t.get("tram")) or is_yes(t.get("trolleybus"))):
            hit = nearest(street_tree, street_lines, c.x, c.y, 30.0)
            typ = "tram" if is_yes(t.get("tram")) and not is_yes(t.get("bus")) else "bus"
            add_prop("stop", c.x, c.y, n_=t.get("name"), d=road_bearing_keeping_right(c.x, c.y, hit),
                     sh=1 if is_yes(t.get("shelter")) else None, t=typ)
    # "n_" was used to keep the keyword free: rename to "n"
    for fields in layer.tiles.values():
        for p in fields.get("props", ()):
            if "n_" in p:
                p["n"] = p.pop("n_")
    left_out = {k: snapped.pop(k) for k in [k for k in snapped if "left out" in k]}
    log(f"  props: {sum(counts.values())} {dict(sorted(counts.items(), key=lambda kv: -kv[1]))}; "
        f"{n_row_trees} of the trees stand in mapped tree rows; moved off the roadway: {dict(snapped)}; "
        f"{left_out or 'no signal left out'} ({time.time() - t0:.1f}s)")

    # ------------------------------------------------------------------ pois
    n_poi = 0

    def poi_kind(t: dict) -> str | None:
        for key in POI_KEYS:
            v = t.get(key)
            if not v or v in ("no", "yes") and key != "shop":
                continue
            if key == "amenity" and v in AMENITY_SKIP:
                continue
            if key == "tourism" and v in TOURISM_SKIP:
                continue
            if key == "historic" and v in HISTORIC_SKIP:
                continue
            if key == "leisure" and v not in LEISURE_POI:
                continue
            if key == "shop" and v in ("no", "vacant"):
                continue
            return f"{key}:{v.split(';')[0].strip()}"
        if t.get("railway") == "station" or t.get("public_transport") == "station":
            return "railway:station"
        return None

    def add_poi(t: dict, e: float, n: float):
        nonlocal n_poi
        k = poi_kind(t)
        if k is None:
            return
        if t.get("location") == "underground" and not k.startswith("railway"):
            return
        ij, x, y = tile_xy(e, n)
        if not in_range(ij):
            return
        p = {"k": k}
        name = t.get("name") or t.get("name:ru") or t.get("brand")
        if name:
            p["n"] = name
        p["x"] = x
        p["y"] = y
        layer.add(ij[0], ij[1], "pois", p)
        n_poi += 1

    for nd in nodes:
        add_poi(nd["tags"], nd["e"], nd["n"])
    for a in areas:
        if a["g"].is_empty:
            continue
        c = a["g"].representative_point()
        add_poi(a["tags"], c.x, c.y)
    log(f"  pois: {n_poi} ({time.time() - t0:.1f}s)")
    layer.save(cache)


def _signals(nd: dict, node_roads: dict, roads: list[Seg], add_prop, kerb: "Kerb | None" = None,
             snapped: dict | None = None) -> None:
    """Traffic signal props for a highway=traffic_signals node.

    A signal mapped on a way stands at that spot; one mapped on the junction node stands for every approach.
    Either way the prop is placed at the right-hand kerb of the traffic it controls; `d` is the bearing that
    traffic travels (the signal head faces the opposite way). The kerb is the edge of the baked roadway: a spot
    computed from the way's width that still lies on the carriageway (wide junctions, squares, slip lanes) is
    pushed to the right until it is 0.4 m past the kerb, or else to the nearest pavement. A spot that falls more
    than 0.25 m into a building footprint (a junction at an archway) slides along the arm, up to 8 m either way;
    an arm with no such spot gets no signal.
    """
    nid, e, n, t = nd["id"], nd["e"], nd["n"], nd["tags"]
    lst = node_roads.get(nid)
    if not lst:
        return
    arms = []        # (unit vector pointing away from the node along the arm, traffic can approach on it, seg)
    for k, idx in lst:
        s = roads[k]
        ow = s.r["ow"]
        if idx > 0:
            a = s.pts[idx - 1]
            d = math.hypot(a[0] - e, a[1] - n) or 1.0
            arms.append(((a[0] - e) / d, (a[1] - n) / d, ow >= 0, s))           # arm towards the start: traffic arrives going forward
        if idx < len(s.pts) - 1:
            b = s.pts[idx + 1]
            d = math.hypot(b[0] - e, b[1] - n) or 1.0
            arms.append(((b[0] - e) / d, (b[1] - n) / d, ow <= 0, s))           # arm towards the end: traffic arrives going backward
    direction = t.get("traffic_signals:direction") or t.get("direction")
    junction = len(arms) >= 3
    if not junction and direction in ("forward", "backward") and len(lst) == 1:
        k, idx = lst[0]
        s = roads[k]
        keep = []
        for ax, ay, can, seg in arms:
            dx, dy = _dir_at(s, idx)
            arrives_forward = (-ax * dx - ay * dy) > 0
            keep.append((ax, ay, can and (arrives_forward == (direction == "forward")), seg))
        arms = keep
    max_hw = max(a[3].hw for a in arms)
    for ax, ay, can, seg in arms:
        if not can or seg.r["k"] in ("service", "track") and junction:
            continue
        tx, ty = -ax, -ay                           # direction of travel towards the node
        rx, ry = ty, -tx                            # right of travel
        back0 = (max_hw + 3.0) if junction else 0.0
        side = seg.hw + 0.7
        spot = None
        # where the kerb spot falls into a building (a junction just outside an archway, a street under a building)
        # the signal moves along the arm, nearer the node first, until it stands clear of the walls
        for back in dict.fromkeys(max(0.0, back0 + o) for o in (0, -2, -4, -6, -8, 2, 4, 6, 8)):
            px, py = e + ax * back + rx * side, n + ay * back + ry * side
            moved = False
            if kerb is not None and kerb.inside(px, py):
                got = kerb.push(px, py, rx, ry, KERB_CLEAR["signal"])
                px, py = got if got is not None else kerb.nearest_out(px, py, KERB_CLEAR["signal"])
                moved = True
            if kerb is None or not kerb.in_building(px, py):
                spot = (px, py, moved)
                break
        if spot is None:
            if snapped is not None:
                snapped["signal left out: no kerb spot outside the buildings"] += 1
            continue
        px, py, moved = spot
        if moved and snapped is not None:
            snapped["signal"] += 1
        add_prop("signal", px, py, d=round(bearing_deg(tx, ty), 1), g=1 if junction else None)
