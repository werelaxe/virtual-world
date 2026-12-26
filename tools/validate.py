#!/usr/bin/env python3
"""Check a baked city against docs/data-format.md and print a summary.

    .venv/bin/python -I tools/validate.py cities/spb
    .venv/bin/python -I tools/validate.py cities/spb --data .cache/bake/spb     # a --bbox test bake
    .venv/bin/python -I tools/validate.py cities/spb --max-messages 50

Exit status 0 when no invariant is broken, 1 otherwise. Reads only baked data (never the build cache).
Checked: manifest fields and chunk list; chunk / tile keys; every polygon (integer cm, no duplicate vertices,
at least 3 vertices, outer ring counter-clockwise, holes clockwise, valid and simple); clipped layers inside
the tile; land + roads + water covering each tile within 0.5 % without overlapping; areas disjoint and on
land; required fields and value ranges of buildings, parts, ways, rails, bridges, barriers, props, pois;
wall flag shape; parts and their parents; bridge parameters consistent across pieces; way `br` references;
carved passages (`tn` parts in pairs, PASSAGE flags, mouths `ao` 2.4 .. 6 m high); entrances on the outline;
synthesised trees, lamps and signals off the roadway, out of the water and out of buildings; prop and poi
positions in [0, tile) and bearings in [0, 360) ([0, 180) for road-axis props); far.vwz (every building present,
valid footprints); nav.vwz (column lengths, node and name references, polylines inside the bounds, bridge ids,
routes as connected runs of edges with at least 2 stops, border nodes flagged); overview.png (size, alpha,
manifest block); cities.json next to a bake in public/data.

Cross-layer checks with a budget (BUDGETS: a known residual is tolerated and printed as "tolerated", the check
fails only when it grows past its share): passage ways running through a ground-level solid (blocked passages),
steps of more than 0.3 m / 3 m where a way leaves a bridge deck onto another deck or the ground, mapped lamps,
trees and stops standing inside the roadway.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import shapely                                   # noqa: E402
import shapely.affinity                          # noqa: E402
from shapely.geometry import Polygon             # noqa: E402

from vw.chunks import read_vwz                   # noqa: E402
from vw.config import load_city                  # noqa: E402
from vw.geom import ring_area2                   # noqa: E402

MAX_H, MAX_LV = 600, 200        # the Ostankino Tower is 540 m high and carries 163 levels
ROOF_SHAPES = {"flat", "gabled", "hipped", "half-hipped", "pyramidal", "dome", "onion", "cone", "round", "skillion",
               "mansard", "gambrel", "saltbox"}
ERAS = {"historic", "soviet", "modern"}
#: fact source codes of a volume (docs/data-format.md, Building): `ys` of the year, `as` of the style
YEAR_SOURCES = {1: "landmark", 2: "heritage", 3: "osm", 4: "wikidata", 5: "gkh", 6: "heritage~", 7: "osm~",
                8: "wikidata~"}
STYLE_SOURCES = {1: "tag", 2: "source", 3: "year", 4: "estimate"}
SURFACES = {"asphalt", "sett", "paving_stones", "concrete", "gravel", "ground", "wood", "metal"}
DRIVABLE = {"motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary",
            "secondary_link", "tertiary", "tertiary_link", "unclassified", "residential", "living_street", "service",
            "track", "road", "busway", "raceway"}
FOOT = {"footway", "path", "pedestrian", "steps", "cycleway", "bridleway", "corridor", "platform"}
WATER_KINDS = {"river", "canal", "pond", "lake", "sea", "water", "basin", "reservoir", "harbour", "dock", "stream",
               "moat", "fountain", "pool"}
BARRIER_KINDS = {"fence", "wall", "hedge", "retaining_wall", "guard_rail", "handrail", "chain", "city_wall"}
COLOUR = re.compile(r"^#[0-9a-f]{6}$")
TOL_PARTITION = 0.005
#: props whose `d` is the bearing of a road, not a direction: half-open [0, 180)
AXIAL_PROPS = {"crossing", "gate", "liftgate", "bump"}
#: building kinds that have no walls to block a passage way
ROOFY = {"roof", "carport", "canopy", "porch", "balcony", "bridge", "tent"}
DECK_STEP = 0.3          # m: a way meeting another deck or the ground must not step more than this
CURB = 0.15              # curbHeight: the ground and the ends of every deck
#: tolerated imperfections: warning code -> (what it is counted against, largest share that still passes).
#: Each is a cross-layer check of a known residual (see the summary for the numbers of the current bake).
BUDGETS = {
    "passage: way runs >= 1.5 m through a ground-level solid (blocked)": ("passage way pieces", 0.01),
    "bridge: way joint steps more than 0.3 m between decks / deck and ground": ("bridge joints", 0.02),
    "bridge: way joint steps more than 3 m": ("bridge joints", 0.01),
    "prop: mapped lamp stands on the roadway": ("prop:lamp", 0.01),
    "prop: mapped tree stands on the roadway": ("prop:tree", 0.01),
    "prop: mapped stop stands on the roadway": ("prop:stop", 0.05),
}


class Report:
    def __init__(self):
        self.errors: Counter = Counter()
        self.warnings: Counter = Counter()
        self.examples: dict[str, list[str]] = defaultdict(list)
        self.counts: Counter = Counter()
        self.info: dict = {}

    def err(self, code: str, where: str):
        self.errors[code] += 1
        if len(self.examples[code]) < 5:
            self.examples[code].append(where)

    def warn(self, code: str, where: str):
        """A known, tolerated imperfection: counted and shown, fails the check only beyond its budget (BUDGETS)."""
        self.warnings[code] += 1
        if len(self.examples[code]) < 5:
            self.examples[code].append(where)

    def merge(self, other: "Report"):
        self.errors.update(other.errors)
        self.warnings.update(other.warnings)
        self.counts.update(other.counts)
        for k, v in other.examples.items():
            self.examples[k].extend(v[:max(0, 5 - len(self.examples[k]))])
        for k, v in other.info.items():
            if k == "bridges":
                self.info.setdefault(k, {})
                for bid, params in v.items():
                    self.info[k].setdefault(bid, []).extend(params)
            elif k == "ends":
                mine = self.info.setdefault(k, {})
                for key, brs in v.items():
                    mine.setdefault(key, set()).update(brs)
            elif k in ("way_br", "building_ids", "plain"):
                self.info.setdefault(k, set()).update(v)
            elif k == "hp":
                self.info.setdefault(k, {}).update(v)
            elif k == "worst_partition":
                if v[0] > self.info.get(k, (0, ""))[0]:
                    self.info[k] = v
            elif k == "max_vertices":
                self.info[k] = max(self.info.get(k, 0), v)


def check_ring(r, ccw: bool, rep: Report, where: str) -> bool:
    if not isinstance(r, list) or len(r) < 6 or len(r) % 2:
        rep.err("ring: fewer than 3 vertices or odd length", where)
        return False
    if not all(type(v) is int for v in r):
        rep.err("ring: coordinates are not integers", where)
        return False
    n = len(r) // 2
    for k in range(n):
        k2 = (k + 1) % n
        if r[2 * k] == r[2 * k2] and r[2 * k + 1] == r[2 * k2 + 1]:
            rep.err("ring: consecutive duplicate vertex (or closed ring)", where)
            return False
    a2 = ring_area2(r)
    if a2 == 0:
        rep.err("ring: zero area", where)
        return False
    if (a2 > 0) != ccw:
        rep.err("ring: wrong winding (outer must be CCW, holes CW)", where)
        return False
    return True


def to_polygon(p, rep: Report, where: str, clipped: bool, tmax: int):
    """Validate one baked Polygon; return the shapely polygon in tile-relative CENTIMETRES, or None.

    Geometry is tested in the stored integer coordinates, which are exact in floating point: scaling to metres
    first would move vertices by rounding and turn rings that merely touch into self-intersections.
    """
    if not isinstance(p, list) or not p:
        rep.err("polygon: not a list of rings", where)
        return None
    ok = True
    for ri, r in enumerate(p):
        ok = check_ring(r, ri == 0, rep, where) and ok
    if not ok:
        return None
    rep.counts["vertices"] += sum(len(r) // 2 for r in p)
    if clipped:
        for r in p:
            if min(r) < 0 or max(r) > tmax:
                rep.err("polygon: clipped layer leaves the tile", where)
                return None
    rings = [[(r[k], r[k + 1]) for k in range(0, len(r), 2)] for r in p]
    poly = Polygon(rings[0], rings[1:])
    if not poly.is_valid:
        rep.err("polygon: not valid (" + shapely.is_valid_reason(poly).split("[")[0].strip() + ")", where)
        return None
    return poly


def check_line(pl, rep: Report, where: str, clipped: bool, tmax: int) -> bool:
    if not isinstance(pl, list) or len(pl) < 4 or len(pl) % 2 or not all(type(v) is int for v in pl):
        rep.err("polyline: needs at least 2 integer points", where)
        return False
    for k in range(0, len(pl) - 2, 2):
        if pl[k] == pl[k + 2] and pl[k + 1] == pl[k + 3]:
            rep.err("polyline: consecutive duplicate point", where)
            return False
    if clipped and (min(pl) < 0 or max(pl) > tmax):
        rep.err("polyline: clipped layer leaves the tile", where)
        return False
    return True


def check_volume(b: dict, rep: Report, where: str, is_part: bool, tmax: int):
    for key in ("id", "k", "h", "lv", "rs", "rh", "era", "p"):
        if key not in b:
            rep.err(f"{'part' if is_part else 'building'}: missing {key}", where)
            return None
    h, mh, rh = b["h"], b.get("mh", 0), b["rh"]
    if not (isinstance(h, (int, float)) and 0 < h <= MAX_H):
        rep.err(f"volume: h out of range (0, {MAX_H}]", where)
    if not (isinstance(mh, (int, float)) and 0 <= mh < h):
        rep.err("volume: mh not in [0, h)", where)
    if not (isinstance(rh, (int, float)) and 0 <= rh <= h - mh + 1e-9):
        rep.err("volume: rh not in [0, h - mh]", where)
    if not (type(b["lv"]) is int and 1 <= b["lv"] <= MAX_LV):
        rep.err(f"volume: lv not an integer in [1, {MAX_LV}]", where)
    if b["rs"] not in ROOF_SHAPES:
        rep.err("volume: unknown roof shape", where + f" rs={b['rs']}")
    if b["rs"] == "flat" and rh != 0:
        rep.err("volume: flat roof with rh != 0", where)
    if b["era"] not in ERAS:
        rep.err("volume: unknown era", where)
    for key in ("c", "rc"):
        if key in b and not (isinstance(b[key], str) and COLOUR.match(b[key])):
            rep.err(f"volume: {key} is not #rrggbb", where)
    if "rd" in b and not (isinstance(b["rd"], (int, float)) and 0 <= b["rd"] < 360.001):
        rep.err("volume: rd not a compass bearing", where)
    if "ro" in b and b["ro"] not in ("along", "across"):
        rep.err("volume: ro not along|across", where)
    if "yr" in b and not (type(b["yr"]) is int and 1000 <= b["yr"] <= 2100):
        rep.err("volume: yr out of range", where)
    for key, fact, codes in (("ys", "yr", YEAR_SOURCES), ("as", "ar", STYLE_SOURCES)):
        if key not in b:
            continue
        if type(b[key]) is not int or b[key] not in codes:
            rep.err(f"volume: {key} is not a known source code", where + f" {key}={b[key]!r}")
        if fact not in b:
            rep.err(f"volume: {key} without {fact}", where)
    if is_part and "hp" in b:
        rep.err("part: has hp", where)
    if "arc" in b and (is_part or not isinstance(b["arc"], str) or not b["arc"].strip() or len(b["arc"]) > 200):
        rep.err("volume: arc only on buildings, a non-empty name of at most 200 characters", where)
    poly = to_polygon(b["p"], rep, where, False, tmax)
    if "wf" in b:
        wf = b["wf"]
        if (not isinstance(wf, list) or len(wf) != len(b["p"])
                or any(not isinstance(f, list) or len(f) != len(r) // 2 for f, r in zip(wf, b["p"]))):
            rep.err("volume: wf does not match the rings", where)
        elif any(type(v) is not int or not 0 <= v <= 7 for f in wf for v in f):
            rep.err("volume: wf value outside 0..7", where)
        elif any(v & 4 for f in wf for v in f) and not (is_part and b.get("tn") == 1):
            rep.err("volume: PASSAGE flag outside the lower half of a carved passage (tn: 1)", where)
    for en in b.get("en", ()):
        if not (isinstance(en, list) and len(en) == 3 and type(en[0]) is int and type(en[1]) is int):
            rep.err("building: malformed entrance", where)
        elif poly is not None and poly.boundary.distance(shapely.Point(en[0], en[1])) > 30:
            rep.err("building: entrance more than 0.3 m from the stored outline", where)
    if "tn" in b and not (is_part and b["tn"] in (1, 2) and "b" in b):
        rep.err("volume: tn only on parts with a parent, 1 or 2", where)
    if b.get("tn") == 1 and not (b["rs"] == "flat" and 2.39 <= h <= 6.01 and h - mh >= 0.99):  # MIN_HEIGHT .. 6 m
        rep.err("part: lower half of a passage is not a flat volume with its top 2.4 to 6 m above the ground", where)
    if "ao" in b:
        ok = not is_part and b.get("hp") == 1 and isinstance(b["ao"], list) and len(b["ao"]) > 0
        for q in b["ao"] if ok else ():
            if not (isinstance(q, list) and len(q) == 5 and all(type(v) is int for v in q) and 0 <= q[0] < len(b["p"])):
                ok = False
                break
            r = b["p"][q[0]]
            n = len(r) // 2
            if not 0 <= q[1] < n:
                ok = False
                break
            k0, k1 = q[1] * 2, (q[1] + 1) % n * 2
            length = math.hypot(r[k1] - r[k0], r[k1 + 1] - r[k0 + 1])
            if not (0 <= q[2] < q[3] <= length + 2 and 0 < q[4] < h * 100):
                ok = False
                break
            if not 240 <= q[4] <= 600:
                rep.err("building: passage mouth h outside 2.4 .. 6 m", where + f" h={q[4]}")
        if not ok:
            rep.err("building: malformed passage mouths (ao)", where)
    return poly


def _piece_ends(o: dict, i: int, j: int, tmax: int, ends: dict) -> None:
    """Record both ends of a way or rail piece (absolute, 5 cm cells) with its bridge id (0 on the ground)."""
    pl = o.get("pl")
    if not isinstance(pl, list) or len(pl) < 4:
        return
    br = o.get("br") or 0
    for q in (0, len(pl) - 2):
        key = (round((i * tmax + pl[q]) / 5), round((j * tmax + pl[q + 1]) / 5))
        ends.setdefault(key, set()).add(br)


def deck_height(params: tuple, e: float, n: float) -> float:
    """docs/data-format.md, BridgePiece: deck surface height at planar (e, n) metres. params as collected below:
    (k, ax, L, rise, ramp, th, wt, n, of)."""
    ax, L, rise, ramp = params[1], params[2], params[3], params[4]
    best, s_best, run = float("inf"), 0.0, 0.0
    for k in range(0, len(ax) - 2, 2):
        x0, y0, x1, y1 = ax[k], ax[k + 1], ax[k + 2], ax[k + 3]
        dx, dy = x1 - x0, y1 - y0
        l2 = dx * dx + dy * dy
        u = max(0.0, min(1.0, ((e - x0) * dx + (n - y0) * dy) / l2)) if l2 > 0 else 0.0
        d = math.hypot(x0 + u * dx - e, y0 + u * dy - n)
        if d < best:
            best, s_best = d, run + u * math.sqrt(l2)
        run += math.sqrt(l2)
    t = max(0.0, min(1.0, s_best / L)) if L > 0 else 0.0
    x = max(0.0, min(1.0, min(t, 1.0 - t) / ramp)) if ramp > 0 else 1.0
    return CURB + rise * x * x * (3.0 - 2.0 * x)


def check_chunk(args) -> Report:
    path, T, C, tile_range = args
    rep = Report()
    tmax = T * 100
    tile_area = float(tmax) * float(tmax)          # cm2: polygons are kept in centimetres
    key = Path(path).stem
    try:
        chunk = read_vwz(path)
    except Exception as e:                        # noqa: BLE001 - any unreadable chunk is one finding
        rep.err("chunk: unreadable", f"{key}: {e}")
        return rep
    if chunk.get("format") != 1:
        rep.err("chunk: format is not 1", key)
    if f"{chunk.get('ci')}_{chunk.get('cj')}" != key:
        rep.err("chunk: ci/cj do not match the file name", key)
    tiles = chunk.get("tiles")
    if not isinstance(tiles, dict) or not tiles:
        rep.err("chunk: no tiles", key)
        return rep
    bridges: dict[int, list] = defaultdict(list)
    way_br = set()
    building_ids = set()
    plain = set()                  # (tile key, id) of buildings without parts
    hp_parts: dict = {}            # (tile key, id) of a building with parts -> ids of its parts
    solids = []                    # footprints of the chunk's buildings in absolute centimetres
    ground_solids = []             # volumes standing on the ground with walls (not roofs, not raised), absolute cm
    passage_ways = []              # (line in absolute cm, where) of the passage way pieces (tn 1)
    ends: dict = {}                # way / rail piece ends: (x, y) in 5 cm units -> {bridge id or 0}
    synth_pts = []                 # (x, y, kind, wall mounted, where) of synthesised trees, lamps, signals, absolute cm
    mapped_pts = []                # (x, y, kind, where) of mapped lamps, trees and stops, tile cm
    worst = (0.0, "")
    max_vertices = 0
    for tkey, t in tiles.items():
        where_t = f"chunk {key} tile {tkey}"
        i, j = t.get("i"), t.get("j")
        if tkey != f"{i}_{j}":
            rep.err("tile: key does not match i/j", where_t)
            continue
        if (math.floor(i / C), math.floor(j / C)) != (chunk.get("ci"), chunk.get("cj")):
            rep.err("tile: in the wrong chunk", where_t)
        if not (tile_range[0] <= i <= tile_range[1] and tile_range[2] <= j <= tile_range[3]):
            rep.err("tile: outside manifest.tileRange", where_t)
        rep.counts["tiles"] += 1
        v0 = rep.counts["vertices"]

        # ---- ground partition
        classes = {}
        for field, getter in (("land", lambda o: o), ("roads", lambda o: o.get("p")), ("water", lambda o: o.get("p"))):
            polys = []
            for n, o in enumerate(t.get(field, ())):
                w = f"{where_t} {field}[{n}]"
                if field == "roads" and o.get("s") not in SURFACES:
                    rep.err("roads: unknown surface", w)
                if field == "water" and o.get("k") not in WATER_KINDS:
                    rep.err("water: unknown kind", w + f" k={o.get('k')}")
                poly = to_polygon(getter(o), rep, w, True, tmax)
                if poly is not None:
                    polys.append(poly)
            rep.counts[field] += len(polys)
            classes[field] = polys
        allp = [p for v in classes.values() for p in v]
        total = sum(p.area for p in allp)
        union = shapely.union_all(allp).area if allp else 0.0
        gap = (tile_area - union) / tile_area
        overlap = (total - union) / tile_area
        if max(abs(gap), overlap) > worst[0]:
            worst = (max(abs(gap), overlap), where_t)
        if abs(gap) > TOL_PARTITION:
            rep.err("partition: land + roads + water do not cover the tile within 0.5 %", f"{where_t} uncovered {gap:.4%}")
        if overlap > TOL_PARTITION:
            rep.err("partition: land / roads / water overlap by more than 0.5 %", f"{where_t} overlap {overlap:.4%}")

        # ---- areas: disjoint, on land
        apolys = []
        for n, a in enumerate(t.get("areas", ())):
            w = f"{where_t} areas[{n}]"
            if not isinstance(a.get("k"), str):
                rep.err("area: missing k", w)
            if "s" in a and not isinstance(a["s"], str):
                rep.err("area: s is not a string", w)
            poly = to_polygon(a.get("p"), rep, w, True, tmax)
            if poly is not None:
                apolys.append(poly)
        rep.counts["areas"] += len(apolys)
        if apolys:
            a_total = sum(p.area for p in apolys)
            a_union = shapely.union_all(apolys)
            if (a_total - a_union.area) / tile_area > TOL_PARTITION:
                rep.err("areas: overlap each other by more than 0.5 % of the tile", where_t)
            hard = shapely.union_all(classes["roads"] + classes["water"]) if classes["roads"] or classes["water"] else None
            if hard is not None and shapely.intersection(a_union, hard).area / tile_area > TOL_PARTITION:
                rep.err("areas: lie on roadway or water (more than 0.5 % of the tile)", where_t)

        # ---- buildings and parts
        ids_here = set()
        hp_here = set()
        for n, b in enumerate(t.get("buildings", ())):
            w = f"{where_t} building {b.get('id')}"
            poly = check_volume(b, rep, w, False, tmax)
            rep.counts["buildings"] += 1
            if "yr" in b:
                rep.counts["year " + YEAR_SOURCES.get(b.get("ys"), "unknown")] += 1
            if "ar" in b:
                rep.counts["style " + STYLE_SOURCES.get(b.get("as"), "unknown")] += 1
            if "arc" in b:
                rep.counts["architect"] += 1
            ids_here.add(b.get("id"))
            building_ids.add(b.get("id"))
            if b.get("hp"):
                hp_here.add(b.get("id"))
                hp_parts.setdefault((tkey, b.get("id")), [])
            else:
                plain.add((tkey, b.get("id")))
            if poly is not None:
                solids.append(shapely.affinity.translate(poly, i * tmax, j * tmax))
                if not b.get("hp") and b.get("k") not in ROOFY and b.get("mh", 0) < 2.4:
                    ground_solids.append(solids[-1])
                minx, miny, maxx, maxy = poly.bounds
                cx, cy = (minx + maxx) / 2, (miny + maxy) / 2
                if not (-2 <= cx <= tmax + 2 and -2 <= cy <= tmax + 2):
                    rep.err("building: bbox centre is not in its tile", w)
        parents_with_parts = set()
        lower: dict = defaultdict(set)      # parent id -> tops of the lower halves of its carved passages
        upper: dict = defaultdict(set)      # parent id -> bottoms of the upper halves
        for n, b in enumerate(t.get("parts", ())):
            w = f"{where_t} part {b.get('id')}"
            ppoly = check_volume(b, rep, w, True, tmax)
            rep.counts["parts"] += 1
            if ppoly is not None and b.get("tn") != 2 and b.get("k") not in ROOFY and b.get("mh", 0) < 2.4:
                ground_solids.append(shapely.affinity.translate(ppoly, i * tmax, j * tmax))
            if "b" in b:
                parents_with_parts.add(b["b"])
                if b["b"] not in ids_here:
                    rep.err("part: parent building is not in the same tile", w)
                elif b["b"] not in hp_here:
                    rep.err("part: parent building has no hp", w)
                else:
                    hp_parts[(tkey, b["b"])].append(b.get("id"))
                if b.get("tn") == 1:
                    lower[b["b"]].add(b.get("h"))
                    rep.counts["passage lower parts"] += 1
                elif b.get("tn") == 2:
                    upper[b["b"]].add(b.get("mh", 0))
                    rep.counts["passage upper parts"] += 1
        for bid in hp_here - parents_with_parts:
            rep.err("building: hp without parts", f"{where_t} building {bid}")
        for bid in set(lower) | set(upper):
            if not lower[bid] <= upper[bid]:    # an upper half may stand alone (a volume wholly over the passage)
                rep.err("passage: a lower half (tn 1, top h) without an upper half (tn 2) starting at that height",
                        f"{where_t} building {bid}: {sorted(lower[bid])} vs {sorted(upper[bid])}")
        carved = set(lower) | set(upper)
        for b in t.get("buildings", ()):
            if "ao" in b:
                rep.counts["passage mouths"] += len(b["ao"])
                if b.get("id") not in carved:
                    rep.err("building: ao without carved parts (tn)", f"{where_t} building {b.get('id')}")
            if b.get("id") in carved:
                rep.counts["carved buildings"] += 1

        # ---- ways, rails
        for n, wy in enumerate(t.get("ways", ())):
            w = f"{where_t} way {wy.get('id')}"
            rep.counts["ways"] += 1
            for keyname in ("id", "k", "w", "s", "s0", "pl"):
                if keyname not in wy:
                    rep.err(f"way: missing {keyname}", w)
                    break
            else:
                if wy["k"] in DRIVABLE:
                    if not (type(wy.get("ln")) is int and 1 <= wy["ln"] <= 16):
                        rep.err("way: drivable way without ln in [1, 16]", w)
                elif wy["k"] not in FOOT:
                    rep.err("way: unknown class", w + f" k={wy['k']}")
                if not (isinstance(wy["w"], (int, float)) and 0.3 <= wy["w"] <= 80):
                    rep.err("way: w out of range", w)
                if wy["s"] not in SURFACES:
                    rep.err("way: unknown surface", w + f" s={wy['s']}")
                if wy.get("ow", 1) not in (1, -1):
                    rep.err("way: ow not 1|-1", w)
                if not (type(wy.get("pk", 0)) is int and 0 <= wy.get("pk", 0) < 32 and ("pk" not in wy or wy["k"] in DRIVABLE)):
                    rep.err("way: pk outside 0..31 or on a foot way", w)
                if not (isinstance(wy["s0"], (int, float)) and wy["s0"] >= 0):
                    rep.err("way: s0 negative", w)
                check_line(wy["pl"], rep, w, True, tmax)
                if "br" in wy:
                    way_br.add(wy["br"])
                _piece_ends(wy, i, j, tmax, ends)
                pl = wy["pl"]
                if wy.get("tn") == 1 and isinstance(pl, list) and len(pl) >= 4:
                    passage_ways.append((shapely.LineString([(i * tmax + pl[k], j * tmax + pl[k + 1])
                                                             for k in range(0, len(pl) - 1, 2)]), w))
        for n, r in enumerate(t.get("rails", ())):
            w = f"{where_t} rail {r.get('id')}"
            rep.counts["rails"] += 1
            if r.get("k") not in ("tram", "rail"):
                rep.err("rail: k not tram|rail", w)
            if not isinstance(r.get("s0"), (int, float)):
                rep.err("rail: missing s0", w)
            check_line(r.get("pl"), rep, w, True, tmax)
            if "br" in r:
                way_br.add(r["br"])
            _piece_ends(r, i, j, tmax, ends)

        # ---- bridges
        deck_polys = []            # this tile's deck pieces, tile cm: synthesised props on a deck stand on it
        for n, b in enumerate(t.get("bridges", ())):
            w = f"{where_t} bridge {b.get('id')}"
            rep.counts["bridge pieces"] += 1
            missing = [k for k in ("id", "k", "p", "ax", "L", "rise", "ramp", "th", "wt") if k not in b]
            if missing:
                rep.err("bridge: missing " + missing[0], w)
                continue
            dp = to_polygon(b["p"], rep, w, True, tmax)
            if dp is not None:
                deck_polys.append(dp)
            if "of" in b and not (type(b["of"]) is int and b["of"] != b["id"]):
                rep.err("bridge: of is not another bridge's id", w)
            ax = b["ax"]
            if b["k"] not in ("road", "rail", "foot"):
                rep.err("bridge: k not road|rail|foot", w)
            if not (isinstance(ax, list) and len(ax) >= 4 and len(ax) % 2 == 0):
                rep.err("bridge: ax needs at least 2 points", w)
            else:
                length = sum(math.hypot(ax[k + 2] - ax[k], ax[k + 3] - ax[k + 1]) for k in range(0, len(ax) - 2, 2))
                if abs(length - b["L"]) > max(0.05, 0.002 * b["L"]):
                    rep.err("bridge: L is not the length of ax", w + f" L={b['L']} ax={length:.2f}")
            if not (b["L"] > 0 and b["rise"] >= 0 and 0 < b["ramp"] <= 0.5 and b["th"] > 0 and b["wt"] in (0, 1)):
                rep.err("bridge: L / rise / ramp / th / wt out of range", w)
            elif b["rise"] > 0 and 1.5 * b["rise"] / (b["ramp"] * b["L"]) > (
                    1.2 if "of" in b and b["k"] == "foot" else 0.75):
                rep.err("bridge: steeper than 75 % (120 % for a foot side ramp: stairs)", w)
            bridges[b["id"]].append((b["k"], tuple(ax), b["L"], b["rise"], b["ramp"], b["th"], b["wt"], b.get("n"),
                                     b.get("of")))

        # ---- barriers, props, pois
        for n, b in enumerate(t.get("barriers", ())):
            w = f"{where_t} barriers[{n}]"
            rep.counts["barriers"] += 1
            if b.get("k") not in BARRIER_KINDS:
                rep.err("barrier: unknown kind", w + f" k={b.get('k')}")
            if not (isinstance(b.get("h"), (int, float)) and 0 < b["h"] <= 30):
                rep.err("barrier: h out of range", w)
            if "mh" in b and not (isinstance(b["mh"], (int, float)) and 0 < b["mh"] <= 200):
                rep.err("barrier: mh out of range", w)
            check_line(b.get("pl"), rep, w, True, tmax)
        for n, p in enumerate(t.get("props", ())):
            w = f"{where_t} props[{n}] {p.get('k')}"
            rep.counts["props"] += 1
            rep.counts["prop:" + str(p.get("k"))] += 1
            if not isinstance(p.get("k"), str):
                rep.err("prop: missing k", w)
                continue
            if not (type(p.get("x")) is int and type(p.get("y")) is int and 0 <= p["x"] < tmax and 0 <= p["y"] < tmax):
                rep.err("prop: x / y not integers in [0, tile size)", w)
            k = p["k"]
            if "d" in p:
                top = 180 if k in AXIAL_PROPS else 360
                if not (isinstance(p["d"], (int, float)) and 0 <= p["d"] < top):
                    rep.err(f"prop: d not a bearing in [0, {top})", w + f" d={p['d']}")
            if k == "tree" and not (0.5 <= p.get("h", 0) <= 60 and 0.3 <= p.get("cr", 0) <= 15 and p.get("lt") in ("b", "n")):
                rep.err("prop: tree needs h, cr, lt", w)
            if k == "lamp" and not ("d" in p and p.get("t") in ("street", "park")):
                rep.err("prop: lamp needs d and t", w)
            if k in ("signal", "bench") and "d" not in p:
                rep.err(f"prop: {k} needs d", w)
            if k == "crossing" and not ("d" in p and p.get("w", 0) > 0):
                rep.err("prop: crossing needs d and w", w)
            if k == "fountain" and not p.get("r", 0) > 0:
                rep.err("prop: fountain needs r", w)
            if "g" in p and p["g"] != 1:
                rep.err("prop: g is not 1", w)
            if "m" in p and not (k == "lamp" and p["m"] == "wall"):
                rep.err("prop: m only on lamps, value wall", w)
            if type(p.get("x")) is not int or type(p.get("y")) is not int:
                continue
            if p.get("g") == 1 and k in ("tree", "lamp", "signal"):
                rep.counts["synthesised " + k + "s"] += 1
                synth_pts.append((i * tmax + p["x"], j * tmax + p["y"], k, p.get("m") == "wall", w))
            elif not p.get("g") and k in ("tree", "lamp", "stop") and p.get("m") != "wall":
                mapped_pts.append((p["x"], p["y"], k, w))
        mine = [q for q in synth_pts if q[4].startswith(where_t + " ")]
        road_core = shapely.union_all(classes["roads"]).buffer(-20) if classes["roads"] else None   # 0.2 m of grace
        for what, polys in (("on the roadway", classes["roads"]), ("in water", classes["water"])):
            # a wall lamp hangs on a wall, and the roadway may brush walls: it only has to stay out of the water;
            # a signal at a junction on a bridge stands on the deck, above the water
            pts = [q for q in mine if not (q[3] and what == "on the roadway")]
            if what == "in water" and pts and deck_polys:
                decks = shapely.union_all(deck_polys)
                pts = [q for q in pts if not shapely.contains_xy(decks, q[0] - i * tmax, q[1] - j * tmax)]
            if pts and polys:
                hard = road_core if what == "on the roadway" else shapely.union_all(polys).buffer(-20)
                for q, inside in zip(pts, shapely.contains_xy(hard, [q[0] - i * tmax for q in pts],
                                                              [q[1] - j * tmax for q in pts])):
                    if inside:
                        rep.err(f"prop: synthesised {q[2]} stands {what}", q[4])
        # mapped street furniture is moved to the kerb when it stands just inside the roadway (features.KERB_SNAP);
        # what lies deeper is a mapping matter (a lamp on a traffic island drawn as roadway): tolerated, counted
        here = [q for q in mapped_pts if q[3].startswith(where_t + " ")]
        if here and road_core is not None:
            for q, inside in zip(here, shapely.contains_xy(road_core, [q[0] for q in here], [q[1] for q in here])):
                if inside:
                    rep.warn(f"prop: mapped {q[2]} stands on the roadway", q[3])
        for n, p in enumerate(t.get("pois", ())):
            w = f"{where_t} pois[{n}]"
            rep.counts["pois"] += 1
            if not (isinstance(p.get("k"), str) and ":" in p["k"]):
                rep.err("poi: k is not <key>:<value>", w)
            if not (type(p.get("x")) is int and type(p.get("y")) is int and 0 <= p["x"] < tmax and 0 <= p["y"] < tmax):
                rep.err("poi: x / y not integers in [0, tile size)", w)
        max_vertices = max(max_vertices, rep.counts["vertices"] - v0)
    if synth_pts and solids:
        tree = shapely.STRtree(solids)
        pts = shapely.points([q[0] for q in synth_pts], [q[1] for q in synth_pts])
        for qi, bi in zip(*tree.query(pts, predicate="within")):
            q = synth_pts[qi]
            depth = solids[bi].boundary.distance(pts[qi])      # cm inside the footprint (courtyards are outside)
            if depth > (60 if q[3] else 30):                    # a wall lamp sits on the wall line
                rep.err(f"prop: synthesised {q[2]} stands inside a building", q[4])
    # carved passages: a passage way must not run through a volume that stands on the ground (a carved lower half
    # leaves the corridor open; a building or part the carving missed blocks it). Objects of the neighbouring
    # chunk are not seen here, which only hides a few blocked pieces at chunk borders.
    if passage_ways:
        rep.counts["passage way pieces"] += len(passage_ways)
        if ground_solids:
            tree = shapely.STRtree(ground_solids)
            for line, w in passage_ways:
                hit = tree.query(line, predicate="intersects")
                if len(hit):
                    inside = shapely.intersection(line, shapely.union_all([ground_solids[k] for k in hit])).length
                    if inside >= 150:
                        rep.warn("passage: way runs >= 1.5 m through a ground-level solid (blocked)",
                                 w + f" {inside / 100:.1f} m")
    rep.info = {"bridges": dict(bridges), "way_br": way_br, "building_ids": building_ids, "worst_partition": worst,
                "max_vertices": max_vertices, "plain": plain, "hp": hp_parts, "ends": ends}
    return rep


# ----------------------------------------------------------------------------- whole-city files

def check_far(data_dir: Path, m: dict, rep: Report) -> dict:
    """far.vwz: every building of the chunks is there (itself or through its parts), footprints are valid."""
    path = data_dir / "far.vwz"
    if not path.exists():
        rep.err("far.vwz is missing", str(path))
        return {}
    try:
        far = read_vwz(path)
    except Exception as e:                        # noqa: BLE001
        rep.err("far.vwz: unreadable", str(e))
        return {}
    if far.get("format") != 1 or not isinstance(far.get("tiles"), dict):
        rep.err("far.vwz: format is not 1 or no tiles", "far.vwz")
        return {}
    tr = m["tileRange"]
    tmax = m["tileSize"] * 100
    n = vertices = 0
    ids: dict[str, set] = {}
    for tkey, objs in far["tiles"].items():
        try:
            i, j = (int(v) for v in tkey.split("_"))
        except ValueError:
            rep.err("far.vwz: bad tile key", tkey)
            continue
        if not (tr["iMin"] <= i <= tr["iMax"] and tr["jMin"] <= j <= tr["jMax"]):
            rep.err("far.vwz: tile outside manifest.tileRange", tkey)
        here = ids.setdefault(tkey, set())
        for o in objs:
            w = f"far tile {tkey} {o.get('id')}"
            n += 1
            missing = [k for k in ("id", "h", "lv", "rs", "rh", "era", "p") if k not in o]
            if missing:
                rep.err("far: missing " + missing[0], w)
                continue
            here.add(o["id"])
            h, mh, rh = o["h"], o.get("mh", 0), o["rh"]
            if not (0 < h <= MAX_H and 0 <= mh < h and 0 <= rh <= h - mh + 1e-9):
                rep.err("far: h / mh / rh out of range", w)
            if o["rs"] not in ROOF_SHAPES or o["era"] not in ERAS:
                rep.err("far: unknown roof shape or era", w)
            for key in ("c", "rc"):
                if key in o and not (isinstance(o[key], str) and COLOUR.match(o[key])):
                    rep.err(f"far: {key} is not #rrggbb", w)
            before = rep.counts["vertices"]
            to_polygon(o["p"], rep, w, False, tmax)
            vertices += rep.counts["vertices"] - before
            rep.counts["vertices"] = before             # far vertices are reported separately
    for tkey, bid in rep.info.get("plain", ()):
        if bid not in ids.get(tkey, ()):
            rep.err("far: a building of the chunks is missing", f"tile {tkey} building {bid}")
    for (tkey, bid), parts in rep.info.get("hp", {}).items():
        here = ids.get(tkey, ())
        if bid not in here and not any(pid in here for pid in parts):
            rep.err("far: a building with parts is missing (neither its outline nor any part)", f"tile {tkey} building {bid}")
    return {"objects": n, "vertices": vertices, "bytes": path.stat().st_size}


def _columns(g: dict, names: list[str], rep: Report, where: str) -> int | None:
    """Common shape of a nav Graph. Returns the number of edges, None when it cannot be read."""
    try:
        nodes, edges, pl = g["nodes"], g["edges"], g["pl"]
        nn = len(nodes["x"])
        ne = len(edges["a"])
    except (KeyError, TypeError):
        rep.err("nav: graph without nodes / edges / pl", where)
        return None
    if not (len(nodes["y"]) == nn and len(nodes["f"]) == nn):
        rep.err("nav: node columns differ in length", where)
        return None
    for col in ["b", "pn", *names]:
        if col not in edges or len(edges[col]) != ne:
            rep.err("nav: edge column missing or of the wrong length", f"{where}.{col}")
            return None
    for col, v in edges.items():
        if any(type(x) is not int for x in v):
            rep.err("nav: edge column holds non-integers", f"{where}.{col}")
            return None
    if any(type(x) is not int for x in nodes["x"]) or any(type(x) is not int for x in nodes["y"]) or any(type(x) is not int for x in pl):
        rep.err("nav: coordinates are not integers", where)
        return None
    if any(not 0 <= v < nn for v in edges["a"]) or any(not 0 <= v < nn for v in edges["b"]):
        rep.err("nav: edge refers to a node that does not exist", where)
        return None
    if any(v < 0 for v in edges["pn"]) or 2 * sum(edges["pn"]) != len(pl):
        rep.err("nav: pl does not hold 2 * sum(pn) numbers", where)
        return None
    return ne


def _graph_geometry(g: dict, bounds_q, rep: Report, where: str) -> tuple[list[float], float]:
    """Decode the polylines: every point inside the bounds, no edge without length. Returns (edge lengths in
    coordinate units, total)."""
    x0, y0, x1, y1 = bounds_q
    nx, ny = g["nodes"]["x"], g["nodes"]["y"]
    ea, eb, pn, pl = g["edges"]["a"], g["edges"]["b"], g["edges"]["pn"], g["pl"]
    degree = Counter(ea) + Counter(eb)
    for k in range(len(nx)):
        if not (x0 - 1 <= nx[k] <= x1 + 1 and y0 - 1 <= ny[k] <= y1 + 1):
            rep.err("nav: node outside the bounds", f"{where} node {k}")
        on_border = min(abs(nx[k] - x0), abs(x1 - nx[k]), abs(ny[k] - y0), abs(y1 - ny[k])) <= 3
        if g["nodes"]["f"][k] & 32 and not on_border:
            rep.err("nav: BORDER node is not on the border", f"{where} node {k}")
        elif on_border and degree[k] < 2 and not g["nodes"]["f"][k] & 32:     # (a junction may lie there by chance)
            rep.err("nav: node on the border without BORDER", f"{where} node {k}")
    lengths = []
    o = 0
    for k in range(len(ea)):
        x, y = nx[ea[k]], ny[ea[k]]
        length = 0.0
        for _ in range(pn[k]):
            dx, dy = pl[o], pl[o + 1]
            o += 2
            if dx == 0 and dy == 0:
                rep.err("nav: repeated point in an edge polyline", f"{where} edge {k}")
            x += dx
            y += dy
            length += math.hypot(dx, dy)
            if not (x0 - 1 <= x <= x1 + 1 and y0 - 1 <= y <= y1 + 1):
                rep.err("nav: edge polyline leaves the bounds", f"{where} edge {k}")
        length += math.hypot(nx[eb[k]] - x, ny[eb[k]] - y)
        if length <= 0:
            rep.err("nav: edge without length", f"{where} edge {k}")
        if ea[k] == eb[k] and pn[k] < 2:
            rep.err("nav: loop edge with fewer than 2 interior points", f"{where} edge {k}")
        lengths.append(length)
    return lengths, sum(lengths)


def check_nav(data_dir: Path, m: dict, rep: Report, bridge_ids: set) -> dict:
    path = data_dir / "nav.vwz"
    if not path.exists():
        rep.err("nav.vwz is missing", str(path))
        return {}
    try:
        nav = read_vwz(path)
    except Exception as e:                        # noqa: BLE001
        rep.err("nav.vwz: unreadable", str(e))
        return {}
    for key in ("format", "scale", "bounds", "names", "streets", "tram", "rail", "water", "squares", "routes"):
        if key not in nav:
            rep.err("nav: missing " + key, "nav.vwz")
            return {}
    sc = nav["scale"]
    T, tr = m["tileSize"], m["tileRange"]
    want = [tr["iMin"] * T, tr["jMin"] * T, (tr["iMax"] + 1) * T, (tr["jMax"] + 1) * T]
    if nav["format"] != 1 or sc != 10 or list(nav["bounds"]) != want:
        rep.err("nav: format / scale / bounds are not 1 / 10 / the tile rectangle", f"{nav['format']} {sc} {nav['bounds']}")
        return {}
    names = nav["names"]
    if not (isinstance(names, list) and names and names[0] == "" and all(isinstance(v, str) for v in names)):
        rep.err("nav: names is not a string table starting with the empty string", "nav.vwz")
        return {}
    bq = [v * sc for v in want]
    out = {"bytes": path.stat().st_size}
    spec = {"streets": ["k", "n", "lf", "lb", "w", "sp", "br", "f", "sl", "sr"], "tram": ["br", "f"],
            "rail": ["br", "f"], "water": ["k", "n", "w", "wn"]}
    lengths = {}
    for gname, cols in spec.items():
        g = nav[gname]
        ne = _columns(g, cols, rep, gname)
        if ne is None:
            return out
        E = g["edges"]
        lengths[gname], total = _graph_geometry(g, bq, rep, gname)
        out[gname] = (len(g["nodes"]["x"]), ne, total / sc / 1000.0)
        if "k" in E:
            classes = g.get("classes")
            if not isinstance(classes, list) or any(not 0 <= v < len(classes) for v in E["k"]):
                rep.err("nav: class index outside classes", gname)
        if "n" in E and any(not 0 <= v < len(names) for v in E["n"]):
            rep.err("nav: name index outside names", gname)
        if "br" in E and set(E["br"]) - bridge_ids - {0}:
            rep.err("nav: br refers to a bridge that has no deck piece", f"{gname}: {sorted(set(E['br']) - bridge_ids - {0})[:5]}")
    S = nav["streets"]["edges"]
    foot_classes = {"footway", "path", "steps", "cycleway", "pedestrian"}
    classes = nav["streets"]["classes"]
    for k in range(len(S["a"])):
        cls = classes[S["k"][k]]
        drivable = S["lf"][k] + S["lb"][k] > 0
        if drivable == (cls in foot_classes) or cls not in DRIVABLE | FOOT:
            rep.err("nav: lanes do not fit the class (foot classes have none, drivable ones at least one)", f"streets edge {k} {cls}")
        if not (3 <= S["w"][k] <= 800 and 0 <= S["sp"][k] <= 130 and S["lf"][k] >= 0 and S["lb"][k] >= 0):
            rep.err("nav: w / sp / lanes out of range", f"streets edge {k}")
        if drivable and S["sp"][k] <= 0:
            rep.err("nav: drivable edge without a speed", f"streets edge {k}")
        if (S["sl"][k] or S["sr"][k]) and not drivable:
            rep.err("nav: sl / sr on a foot way", f"streets edge {k}")
        if not (0 <= S["sl"][k] <= 400 and 0 <= S["sr"][k] <= 400 and 0 <= S["f"][k] < 1024):
            rep.err("nav: sl / sr / f out of range", f"streets edge {k}")
    ML = S.get("ml")                    # optional: lanes kept right of a line shared with the opposite carriageway
    if ML is not None:
        if len(ML) != len(S["a"]):
            rep.err("nav: edge column missing or of the wrong length", "streets.ml")
        else:
            for k, v in enumerate(ML):
                if v and (not 0 < v < S["w"][k] / 2 or (S["lf"][k] > 0) == (S["lb"][k] > 0)):
                    rep.err("nav: ml outside the half width or not on a one-way carriageway", f"streets edge {k}")
            out["median limits"] = sum(1 for v in ML if v)
    PK = S.get("pk")                    # optional: rows of parked cars
    if PK is not None:
        if len(PK) != len(S["a"]) or any(type(v) is not int or not 0 <= v < 32 for v in PK):
            rep.err("nav: pk of the wrong length or outside 0..31", "streets.pk")
        elif any(v and not S["lf"][k] + S["lb"][k] for k, v in enumerate(PK)):
            rep.err("nav: pk on a foot way", "streets.pk")
        else:
            out["edges with a row of parked cars"] = sum(1 for v in PK if v & 15)
    out["signals"] = sum(1 for f in nav["streets"]["nodes"]["f"] if f & 1)
    out["crossings"] = sum(1 for f in nav["streets"]["nodes"]["f"] if f & 8)
    out["walkable sides"] = sum(1 for v in S["sl"] if v) + sum(1 for v in S["sr"] if v)
    W = nav["water"]["edges"]
    if any(not (0 <= wn <= w <= 60000) for w, wn in zip(W["w"], W["wn"])):
        rep.err("nav: water widths out of range (0 <= wn <= w)", "water")
    for n, st in enumerate(nav["rail"].get("stations", ())):
        if not (isinstance(st, dict) and 0 <= st.get("n", -1) < len(names)
                and bq[0] <= st.get("x", bq[0] - 1) <= bq[2] and bq[1] <= st.get("y", bq[1] - 1) <= bq[3]):
            rep.err("nav: malformed railway station", f"stations[{n}]")
    for n, sq in enumerate(nav["squares"]):
        w = f"nav squares[{n}]"
        if not (isinstance(sq, dict) and 0 <= sq.get("n", -1) < len(names)):
            rep.err("nav: malformed square", w)
            continue
        before = rep.counts["vertices"]
        to_polygon(sq.get("p"), rep, w, False, 0)
        rep.counts["vertices"] = before
    kinds = Counter()
    for r in nav["routes"]:
        w = f"route {r.get('id')} {r.get('ref')}"
        if not (isinstance(r, dict) and r.get("t") in ("bus", "trolleybus", "tram") and isinstance(r.get("ref"), str)
                and isinstance(r.get("n"), str) and isinstance(r.get("runs"), list) and r["runs"]
                and isinstance(r.get("stops"), list)):
            rep.err("route: malformed", w)
            continue
        if "c" in r and not (isinstance(r["c"], str) and COLOUR.match(r["c"])):
            rep.err("route: c is not #rrggbb", w)
        kinds[r["t"]] += 1
        gname = "tram" if r["t"] == "tram" else "streets"
        E = nav[gname]["edges"]
        ne = len(E["a"])
        ok = True
        for run in r["runs"]:
            if not (isinstance(run, list) and run and all(type(v) is int and v != 0 and abs(v) <= ne for v in run)):
                rep.err("route: a run is empty or refers to an edge that does not exist", w)
                ok = False
                break
            last = None
            for v in run:
                k = abs(v) - 1
                a, b = (E["a"][k], E["b"][k]) if v > 0 else (E["b"][k], E["a"][k])
                if last is not None and a != last:
                    rep.err("route: consecutive edges of a run do not share a node", w)
                    ok = False
                    break
                last = b
                if gname == "streets" and E["lf"][k] + E["lb"][k] == 0:
                    rep.err("route: runs along a foot way", w)
        if not ok:
            continue
        if len(r["stops"]) < 2:
            rep.err("route: fewer than 2 stops", w)
        for st in r["stops"]:
            if not (isinstance(st, list) and len(st) == 6 and all(type(v) is int for v in st)
                    and 0 <= st[0] < len(r["runs"]) and 0 <= st[1] < len(r["runs"][st[0]]) and 0 <= st[3] < len(names)
                    and bq[0] <= st[4] <= bq[2] and bq[1] <= st[5] <= bq[3]):
                rep.err("route: malformed stop", w)
                continue
            k = abs(r["runs"][st[0]][st[1]]) - 1
            if not 0 <= st[2] <= lengths[gname][k] + sc:
                rep.err("route: stop distance beyond its edge", w)
    out["routes"] = dict(kinds)
    out["stops"] = sum(len(r.get("stops", ())) for r in nav["routes"] if isinstance(r, dict))
    out["squares"] = len(nav["squares"])
    out["names"] = len(names)
    return out


def check_overview(data_dir: Path, m: dict, rep: Report) -> dict:
    path = data_dir / "overview.png"
    if not path.exists():
        rep.err("overview.png is missing", str(path))
        return {}
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = 4096 * 4096 + 1
    try:
        with Image.open(path) as im:
            im.load()
            w, h = im.size
            alpha = im.convert("RGBA").getchannel("A").histogram()
    except Exception as e:                        # noqa: BLE001
        rep.err("overview.png: unreadable", str(e))
        return {}
    if max(w, h) > 4096:
        rep.err("overview.png: longer than 4096 px", f"{w}x{h}")
    ov = m.get("overview")
    T, tr = m["tileSize"], m["tileRange"]
    want = {"minE": tr["iMin"] * T, "minN": tr["jMin"] * T, "maxE": (tr["iMax"] + 1) * T, "maxN": (tr["jMax"] + 1) * T}
    if not isinstance(ov, dict):
        rep.err("manifest: overview block is missing although overview.png exists", "manifest.json")
    else:
        if (ov.get("width"), ov.get("height")) != (w, h):
            rep.err("manifest: overview width / height differ from the image", f"{ov.get('width')}x{ov.get('height')} vs {w}x{h}")
        if any(abs(ov.get(k, 1e9) - v) > 1e-6 for k, v in want.items()):
            rep.err("manifest: overview bounds are not the tile rectangle", str(ov))
        ratio = (want["maxE"] - want["minE"]) / (want["maxN"] - want["minN"])
        if abs(w / h - ratio) > 0.01 * ratio:
            rep.err("overview.png: aspect ratio differs from its bounds", f"{w}x{h}")
    total = w * h
    if alpha[255] == 0:
        rep.err("overview.png: no opaque pixels", f"{w}x{h}")
    water_tiles = m.get("stats", {}).get("water", 0)
    if water_tiles and alpha[0] == 0:
        rep.err("overview.png: the city has water but no pixel is transparent", f"{w}x{h}")
    return {"size": (w, h), "bytes": path.stat().st_size, "transparent": alpha[0] / total,
            "partial": sum(alpha[1:255]) / total}


def check_cities(data_dir: Path, m: dict, rep: Report) -> list | None:
    """cities.json next to the city directory. Required only for a bake inside public/data."""
    path = data_dir.parent / "cities.json"
    required = data_dir.parent.name == "data" and data_dir.parent.parent.name == "public"
    if not path.exists():
        if required:
            rep.err("cities.json is missing", str(path))
        return None
    try:
        with open(path, encoding="utf-8") as f:
            cities = json.load(f)
        ok = isinstance(cities, list) and all(
            isinstance(c, dict) and isinstance(c.get("id"), str) and isinstance(c.get("name"), dict)
            and isinstance(c["name"].get("ru"), str) and isinstance(c["name"].get("en"), str) for c in cities)
    except (OSError, ValueError):
        ok = False
    if not ok:
        rep.err("cities.json: not a list of {id, name: {ru, en}}", str(path))
        return None
    ids = [c["id"] for c in cities]
    if len(set(ids)) != len(ids):
        rep.err("cities.json: duplicate ids", str(ids))
    if required and m.get("id") not in ids:
        rep.err("cities.json: does not list this city", str(ids))
    for cid in ids:
        if not (data_dir.parent / cid / "manifest.json").exists():
            rep.err("cities.json: lists a city that has no manifest", cid)
    return ids


def check_manifest(m: dict, data_dir: Path, rep: Report) -> None:
    for key in ("format", "id", "name", "origin", "bbox", "bounds", "tileSize", "chunkTiles", "tileRange", "chunks",
                "waterLevel", "curbHeight", "spawn", "timezoneOffsetHours", "style", "landmarks", "sim", "stats",
                "generated", "attribution"):
        if key not in m:
            rep.err("manifest: missing " + key, "manifest.json")
    if m.get("format") != 1:
        rep.err("manifest: format is not 1", "manifest.json")
    try:
        T = m["tileSize"]
        b, tr = m["bounds"], m["tileRange"]
        want = (math.floor(b["minE"] / T), math.floor((b["maxE"] - 1e-6) / T),
                math.floor(b["minN"] / T), math.floor((b["maxN"] - 1e-6) / T))
        if (tr["iMin"], tr["iMax"], tr["jMin"], tr["jMax"]) != want:
            rep.err("manifest: tileRange does not match bounds", f"{tr} vs {want}")
        R = 6378137.0
        o, bb = m["origin"], m["bbox"]
        e0 = R * math.cos(math.radians(o["lat"])) * math.radians(bb["minLon"] - o["lon"])
        n1 = R * math.radians(bb["maxLat"] - o["lat"])
        if abs(e0 - b["minE"]) > 0.02 or abs(n1 - b["maxN"]) > 0.02:
            rep.err("manifest: bounds are not the projected bbox", f"minE {b['minE']} vs {e0:.2f}")
        for lm in m["landmarks"]:
            if not ("e" in lm and "n" in lm):
                rep.err("manifest: landmark without e / n", str(lm.get("id")))
    except (KeyError, TypeError) as e:
        rep.err("manifest: malformed", str(e))
    files = {p.stem for p in (data_dir / "chunks").glob("*.vwz")}
    listed = m.get("chunks", [])
    if len(set(listed)) != len(listed):
        rep.err("manifest: duplicate chunk keys", "manifest.json")
    for key in sorted(files - set(listed)):
        rep.err("chunk file not listed in the manifest", key)
    for key in sorted(set(listed) - files):
        rep.err("manifest lists a chunk that does not exist", key)
    if "overview" in m and not (data_dir / m["overview"].get("file", "")).exists():
        rep.err("manifest: overview file does not exist", str(m["overview"].get("file")))


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("city", help="city directory, e.g. cities/spb")
    ap.add_argument("--data", help="baked data directory (default: public/data/<id>)")
    ap.add_argument("--max-messages", type=int, default=5, help="examples printed per kind of finding")
    ap.add_argument("--workers", type=int, default=min(8, os.cpu_count() or 1))
    args = ap.parse_args(argv)
    city = load_city(args.city, out_dir=args.data)
    data_dir = city.out_dir
    rep = Report()
    try:
        with open(data_dir / "manifest.json", encoding="utf-8") as f:
            m = json.load(f)
    except (OSError, ValueError) as e:
        print(f"FAIL: cannot read {data_dir / 'manifest.json'}: {e}")
        return 1
    check_manifest(m, data_dir, rep)
    T, C = m.get("tileSize", 250), m.get("chunkTiles", 4)
    tr = m.get("tileRange", {})
    tile_range = (tr.get("iMin", 0), tr.get("iMax", 0), tr.get("jMin", 0), tr.get("jMax", 0))
    paths = sorted((data_dir / "chunks").glob("*.vwz"))
    tasks = [(str(p), T, C, tile_range) for p in paths]
    if args.workers > 1 and len(tasks) > 4:
        with ProcessPoolExecutor(max_workers=args.workers) as ex:
            results = list(ex.map(check_chunk, tasks))
    else:
        results = [check_chunk(t) for t in tasks]
    for r in results:
        rep.merge(r)

    # ---- city-wide checks
    bridges = rep.info.get("bridges", {})
    for bid, pieces in bridges.items():
        if len(set(pieces)) > 1:
            rep.err("bridge: pieces of one bridge disagree on its parameters", f"bridge {bid}")
        of = pieces[0][8]
        if of is not None and (of not in bridges or bridges[of][0][8] is not None):
            rep.err("bridge: of names no bridge, or a side ramp", f"bridge {bid} of {of}")
    for br in rep.info.get("way_br", set()) - set(bridges):
        rep.err("way / rail: br refers to a bridge that has no deck piece", f"bridge {br}")
    # deck joints: where a way or rail piece on a bridge ends at the end of a piece on another bridge or on the
    # ground, both surfaces must meet within DECK_STEP (no vertical steps between decks and approaches)
    for key, brs in rep.info.get("ends", {}).items():
        if len(brs) < 2:
            continue
        e, n = key[0] * 0.05, key[1] * 0.05
        hs = [deck_height(bridges[b][0], e, n) if b else CURB for b in brs if not b or b in bridges]
        if len(hs) < 2:
            continue
        rep.counts["bridge joints"] += 1
        step = max(hs) - min(hs)
        where = f"e,n {e:.1f},{n:.1f} bridges {sorted(brs)} heights {sorted(round(h, 2) for h in hs)}"
        if step > DECK_STEP:
            rep.warn("bridge: way joint steps more than 0.3 m between decks / deck and ground", where)
        if step > 3.0:
            rep.warn("bridge: way joint steps more than 3 m", where)
    for code, n_warn in rep.warnings.items():
        base, share = BUDGETS.get(code, (None, 0.0))
        total = rep.counts.get(base, 0) if base else 0
        if n_warn > share * total:
            rep.err(f"over budget ({share:.0%} of {base}): {code}", f"{n_warn} of {total}")
    n_tiles_expected = (tile_range[1] - tile_range[0] + 1) * (tile_range[3] - tile_range[2] + 1)
    if rep.counts["tiles"] != n_tiles_expected:
        rep.err("tiles: some tiles of tileRange are missing (every tile has ground)",
                f"{rep.counts['tiles']} of {n_tiles_expected}")

    far = check_far(data_dir, m, rep) if "tileRange" in m else {}
    nav = check_nav(data_dir, m, rep, set(bridges)) if "tileRange" in m else {}
    overview = check_overview(data_dir, m, rep) if "tileRange" in m else {}
    cities = check_cities(data_dir, m, rep)
    cards = Path(args.city) / "landmarks-info.json"          # copied by stage manifest
    if cards.exists() and (not (data_dir / cards.name).exists()
                           or (data_dir / cards.name).read_bytes() != cards.read_bytes()):
        rep.err("landmarks-info.json: the copy beside the manifest is missing or old", "run --stages manifest")

    size = sum(p.stat().st_size for p in paths)
    largest = max(paths, key=lambda p: p.stat().st_size) if paths else None
    print(f"{data_dir}")
    print(f"  chunks {len(paths)}, tiles {rep.counts['tiles']} of {n_tiles_expected}, "
          f"{size / 1e6:.2f} MB on disk" + (f", largest {largest.name} {largest.stat().st_size / 1e3:.0f} kB" if largest else ""))
    print("  " + ", ".join(f"{k} {rep.counts[k]}" for k in ("buildings", "parts", "land", "roads", "water", "areas", "ways",
                                                            "rails", "bridge pieces", "barriers", "props", "pois")))
    print(f"  bridges {len(bridges)}, polygon vertices {rep.counts['vertices']}, "
          f"busiest tile {rep.info.get('max_vertices', 0)} polygon vertices")
    for fact in ("year", "style"):
        by = sorted(((k[len(fact) + 1:], v) for k, v in rep.counts.items() if k.startswith(fact + " ")),
                    key=lambda kv: -kv[1])
        print(f"  buildings with a {fact}: {sum(v for _, v in by)}, by source: " + ", ".join(f"{k} {v}" for k, v in by))
    print(f"  buildings with an architect: {rep.counts.get('architect', 0)}")
    props = sorted(((k[5:], v) for k, v in rep.counts.items() if k.startswith("prop:")), key=lambda kv: -kv[1])
    print("  props: " + ", ".join(f"{k} {v}" for k, v in props))
    wp = rep.info.get("worst_partition", (0.0, ""))
    print(f"  ground partition: worst tile is off by {wp[0]:.5%} ({wp[1]}); tolerance {TOL_PARTITION:.1%}")
    print(f"  passages: {rep.counts['carved buildings']} carved buildings, {rep.counts['passage lower parts']} lower and "
          f"{rep.counts['passage upper parts']} upper parts, {rep.counts['passage mouths']} mouths; synthesised: "
          f"{rep.counts['synthesised trees']} trees, {rep.counts['synthesised lamps']} lamps, "
          f"{rep.counts['synthesised signals']} signals")
    print(f"  cross-layer: {rep.counts['passage way pieces']} passage way pieces, {rep.counts['bridge joints']} "
          f"bridge joints (way ends where a deck meets another deck or the ground)")
    for code, n_warn in rep.warnings.most_common():
        base, share = BUDGETS.get(code, (None, 0.0))
        total = rep.counts.get(base, 0) if base else 0
        print(f"  tolerated: {n_warn} x {code} ({n_warn / max(1, total):.2%} of {total} {base}; budget {share:.0%})")
        for ex in rep.examples[code][:min(3, args.max_messages)]:
            print(f"            {ex}")
    total = size
    if far:
        total += far["bytes"]
        print(f"  far.vwz: {far['objects']} volumes, {far['vertices']} vertices, {far['bytes'] / 1e6:.2f} MB")
    if nav:
        total += nav["bytes"]
        graphs = ", ".join(f"{g} {nav[g][0]} nodes / {nav[g][1]} edges / {nav[g][2]:.0f} km"
                           for g in ("streets", "tram", "rail", "water") if g in nav)
        print(f"  nav.vwz: {graphs}; {nav.get('signals', 0)} signal and {nav.get('crossings', 0)} crossing nodes, "
              f"{nav.get('walkable sides', 0)} street sides to walk along, routes {nav.get('routes', {})} with "
              f"{nav.get('stops', 0)} stops, {nav.get('squares', 0)} squares; {nav['bytes'] / 1e6:.2f} MB")
    if overview:
        total += overview["bytes"]
        print(f"  overview.png: {overview['size'][0]}x{overview['size'][1]} px, {overview['transparent']:.1%} transparent, "
              f"{overview['bytes'] / 1e6:.2f} MB")
    if cities is not None:
        print(f"  cities.json: {', '.join(cities)}")
    print(f"  total {total / 1e6:.2f} MB (chunks + far + nav + overview)")
    if not rep.errors:
        print("OK: every invariant holds")
        return 0
    print(f"FAIL: {sum(rep.errors.values())} findings of {len(rep.errors)} kinds")
    for code, n in rep.errors.most_common():
        print(f"  {n:6d}  {code}")
        for ex in rep.examples[code][:args.max_messages]:
            print(f"            {ex}")
    return 1


if __name__ == "__main__":
    sys.exit(main())
