"""Stage `ground`: roadway, water, land and area overlays per tile, plus the bridge deck pieces.

Per tile the stage guarantees (docs/data-format.md):
  * `water`, `roads` and `land` are mutually disjoint and together cover the tile rectangle;
  * `areas` are mutually disjoint, lie on land only (water and roadway removed);
  * every polygon is valid, on the 1 cm grid, outer ring counter-clockwise, at least MIN_AREA.

Cache layers written: `layer_ground` (tile layer), `roadway` [{"s": surface, "g"}] and `water_final`
[{"k", "n"?, "g"}] (water after culverts were cut out), both city-wide and unsplit, for later stages.
"""
from __future__ import annotations

import math
import os
import time
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

from .config import TILE_SIZE, City
from .geom import (GRID, MIN_AREA, clean, closing, encode_polygon, line_substring, polygonal, polygons, split_by_tiles,
                   thinner_than)
from .medians import tree_strips
from .paving import MARGIN, neighbours, strip_fill
from .roads import RANK, SURFACES, Seg, load_network, resolve_surface
from .store import Cache
from .tiles import TileLayer
from .trams import BED, tram_ground

#: surfaces of the roadway in the order a tile claims them: special surfaces first, asphalt takes what is left
ROAD_SURFACE_ORDER = ("sett", "paving_stones", "concrete", "gravel", "ground", "wood", "metal", "asphalt")
#: area kinds, top first: a kind is cut out of every kind after it
AREA_ORDER = ("steps", "footway", "platform", "pier", "flowerbed", "playground", "pitch", "sand", "scrub", "grass",
              "parking", "pedestrian", "forest", "garden", "cemetery", "railway", "construction", "industrial", "park")
MEDIAN_CLOSE = 2.0      # roadway gaps narrower than twice this are closed (fake medians, junction corners)
TWIN_STEP = 6.0         # m between the samples of `twin_fill`
ROAD_SIMPLIFY = 0.06
AREA_SIMPLIFY = 0.10
AREA_MIN = 1.0          # m², area overlay pieces below this are dropped


def area_kind(tags: dict) -> tuple[str, str | None] | None:
    """(kind, surface) of a ground overlay for an OSM area, or None."""
    if "building" in tags and tags["building"] != "no":
        return None
    if tags.get("location") in ("underground", "roof", "rooftop", "indoor") or tags.get("indoor") not in (None, "no"):
        return None
    if tags.get("tunnel") not in (None, "no") or (tags.get("layer") or "0").lstrip("+").startswith("-"):
        return None
    hw = tags.get("highway") or tags.get("area:highway")
    if hw in ("pedestrian", "footway", "path", "cycleway"):
        return "pedestrian", resolve_surface(tags, "pedestrian")
    if hw == "steps":
        return "steps", resolve_surface(tags, "steps")
    lu = tags.get("landuse")
    if lu in ("grass", "meadow", "village_green", "greenfield", "farmland", "orchard"):
        return "grass", None
    if lu == "forest":
        return "forest", None
    if lu == "flowerbed":
        return "flowerbed", None
    if lu == "cemetery":
        return "cemetery", None
    if lu in ("construction", "brownfield", "landfill"):
        return "construction", None
    if lu in ("industrial", "garages", "depot", "port", "quarry"):
        return "industrial", None
    if lu == "railway":
        return "railway", None
    if lu == "allotments":
        return "garden", None
    if lu == "recreation_ground":
        return "park", None
    nat = tags.get("natural")
    if nat == "wood":
        return "forest", None
    if nat in ("scrub", "shrubbery"):
        return "scrub", None
    if nat in ("grassland", "heath", "wetland", "grass", "fell"):
        return "grass", None
    if nat in ("sand", "beach", "shingle", "bare_rock"):
        return "sand", None
    le = tags.get("leisure")
    if le == "park":
        return "park", None
    if le == "garden":
        return "garden", None
    if le in ("pitch", "track"):
        s = (tags.get("surface") or "").split(";")[0]
        return "pitch", (s if s in ("grass", "sand", "artificial_turf", "tartan", "asphalt", "clay", "concrete",
                                     "ground", "gravel", "paving_stones", "rubber", "wood", "ice") else None)
    if le in ("playground", "fitness_station"):
        return "playground", None
    if le in ("common", "golf_course", "dog_park"):
        return "grass", None
    if le == "recreation_ground":
        return "park", None
    am = tags.get("amenity")
    if am == "parking":
        if tags.get("parking") in ("underground", "multi-storey", "rooftop", "garage_boxes", "carports", "sheds"):
            return None
        return "parking", resolve_surface(tags, "parking")
    if am == "grave_yard":
        return "cemetery", None
    if tags.get("man_made") == "planter":
        return "flowerbed", None
    if tags.get("railway") == "platform" or tags.get("public_transport") == "platform":
        return "platform", None
    return None


def _portions(seg: Seg, cuts: list[tuple[float, float]]) -> list[list[tuple[float, float]]]:
    """The stretches of a way that are NOT inside the given (bridge) intervals."""
    if not cuts:
        return [seg.pts]
    cuts = sorted(cuts)
    out = []
    s = 0.0
    for a, b in cuts:
        if a - s > 0.05:
            sub = line_substring(seg.pts, s, a)
            if len(sub) >= 2:
                out.append(sub)
        s = max(s, b)
    if seg.length - s > 0.05:
        sub = line_substring(seg.pts, s, seg.length)
        if len(sub) >= 2:
            out.append(sub)
    return out


def bridge_intervals(bridges: list[dict]) -> dict[int, list[tuple[float, float, int]]]:
    """way id -> [(s0, s1, bridge id)] from the bridges cache layer."""
    out: dict[int, list[tuple[float, float, int]]] = defaultdict(list)
    for b in bridges:
        for wid, s0, s1 in b["members"]:
            out[wid].append((s0, s1, b["id"]))
    return out


def twin_fill(net: list[Seg], cuts: dict) -> list:
    """Roadway between the two one-way carriageways of a street whose guessed widths were fitted to the pavement.

    `widths.fit_widths` moves both kerbs of a way in, but the pavement it follows lies on the right-hand side only; on
    the left the way faces its twin, and nothing is known there. Where the guessed widths left a gap that
    MEDIAN_CLOSE would have closed, the street has no median (Sadovaya, Kamennoostrovsky): the ground between the two
    centre lines stays roadway, so that narrower carriageways do not open a strip of kerbed land in its middle.
    `cuts`: `bridge_intervals`, the stretches that lie on a deck. Returns one polygon per stretch."""
    one = [s for s in net if s.fam == "road" and s.r["ow"] and s.r.get("n") and not s.tunnel and not s.passage
           and not s.bridge and s.length > 1.0]
    todo = [k for k, s in enumerate(one) if "w0" in s.r]
    if not todo:
        return []
    lines = [LineString(s.pts) for s in one]
    tree = shapely.STRtree(lines)
    w0 = [s.r.get("w0", s.r["w"]) for s in one]
    reach = max(w0) + 2.0 * MEDIAN_CLOSE
    out = []
    for k in todo:
        s, line = one[k], lines[k]
        sign = 1.0 if s.r["ow"] > 0 else -1.0
        n = max(2, int(math.ceil(s.length / TWIN_STEP)) + 1)
        at = np.linspace(0.0, s.length, n)
        p = shapely.get_coordinates(shapely.line_interpolate_point(line, at))
        d = (shapely.get_coordinates(shapely.line_interpolate_point(line, np.minimum(at + 0.5, s.length)))
             - shapely.get_coordinates(shapely.line_interpolate_point(line, np.maximum(at - 0.5, 0.0))))
        ln = np.hypot(d[:, 0], d[:, 1])
        ok = ln > 1e-6
        for a, b, _ in cuts.get(s.id, ()):
            ok &= (at < a - 0.05) | (at > b + 0.05)
        u = d / np.maximum(ln, 1e-6)[:, None] * sign
        rays = shapely.linestrings(np.stack([p, p + np.stack([-u[:, 1], u[:, 0]], axis=1) * reach], axis=1))
        far: list = [None] * n                              # the foot of the ray on the twin
        best = [math.inf] * n
        for q, t in zip(*tree.query(rays, predicate="intersects")):
            o = one[t]
            if t == k or not ok[q] or o.r["n"] != s.r["n"]:
                continue
            x = shapely.intersection(rays[q], lines[t])
            x = x if x.geom_type == "Point" else x.representative_point()
            gap = math.hypot(x.x - p[q, 0], x.y - p[q, 1])
            if gap >= best[q] or gap < 0.5 or gap - (w0[k] + w0[t]) / 2.0 >= 2.0 * MEDIAN_CLOSE:
                continue
            a = lines[t].project(x)
            f, g = lines[t].interpolate(max(0.0, a - 0.5)), lines[t].interpolate(min(o.length, a + 0.5))
            m = math.hypot(g.x - f.x, g.y - f.y) * (1.0 if o.r["ow"] > 0 else -1.0)
            if m == 0.0 or ((g.x - f.x) * u[q, 0] + (g.y - f.y) * u[q, 1]) / m > -0.9:
                continue                                    # not the opposite direction
            far[q], best[q] = (x.x, x.y), gap
        run = 0
        for q in range(n + 1):
            if q < n and far[q] is not None:
                continue
            if q - run >= 2:
                poly = Polygon([tuple(p[v]) for v in range(run, q)] + [far[v] for v in range(q - 1, run - 1, -1)])
                poly = polygonal(poly if poly.is_valid else shapely.make_valid(poly))
                if not poly.is_empty:
                    out.append(poly)
            run = q + 1
    return out


def gap_fill(closed, net: list[Seg]) -> list:
    """The islands of land that the narrowed widths opened in the roadway: holes of `closed` (the asphalt) that the
    guessed widths and MEDIAN_CLOSE would have covered. `twin_fill` knows the two halves of one street; this finds
    the rest: a slip road beside its avenue, carriageways of two names, a yard road along a street."""
    todo = [s for s in net if s.fam == "road" and "w0" in s.r and not s.tunnel and not s.passage and s.length > 0.1]
    if not todo:
        return []
    old = np.array([LineString(s.pts).buffer(s.r["w0"] / 2.0, quad_segs=4) for s in todo], dtype=object)
    tree = shapely.STRtree(old)
    out = []
    reach = 4.0 * MEDIAN_CLOSE
    for poly in polygons(closed):
        for ring in poly.interiors:
            hole = Polygon(ring)
            hit = tree.query(hole, predicate="dwithin", distance=2.0 * MEDIAN_CLOSE)
            if not len(hit):
                continue
            box = shapely.box(*hole.bounds).buffer(reach, join_style="mitre")
            was = shapely.union_all([*(shapely.intersection(g, box) for g in old[hit]), shapely.intersection(poly, box)])
            was = closing(was, MEDIAN_CLOSE, quad_segs=3)
            if shapely.difference(hole, was).area < 0.02 * hole.area + 0.1:
                out.append(hole)
    return out


def end_carpets(net_road: list[tuple[Seg, object, list]], surf: list[str], polys) -> int:
    """The paving of a yard entrance ends at the kerb line of the street it opens into (in place, in `polys`).

    A way is mapped to the axis of the street it joins and is buffered with a round end: the cobbles of a driveway lay
    like a round carpet in the middle of the main street's asphalt. A piece of a special surface (anything but asphalt)
    gives way to the carriageways of another surface that are more important, or that run through the junction where it
    ends; and where it goes on as a way of another surface the seam is a straight line. Returns how many were cut."""
    special = [k for k, s in enumerate(surf) if s != "asphalt"]
    if not special:
        return 0
    at_node: dict = defaultdict(list)
    for k, (seg, _, _) in enumerate(net_road):
        last = len(seg.nd) - 1
        for q, nd in enumerate(seg.nd):
            at_node[nd].append((k, q in (0, last)))
    tree = shapely.STRtree(polys)
    before = polys.copy()
    n = 0
    for k in special:
        seg, _, pts = net_road[k]
        g = before[k]
        if g.is_empty:
            continue
        over = [o for o in tree.query(g, predicate="intersects") if surf[o] != surf[k] and net_road[o][0].rank > seg.rank]
        hw = seg.hw
        for nd, p, q in ((seg.nd[0], pts[0], pts[1]), (seg.nd[-1], pts[-1], pts[-2])):
            meet = [(o, end) for o, end in at_node[nd] if net_road[o][0] is not seg]
            if not meet or any(surf[o] == surf[k] and end for o, end in meet):
                continue
            through = [o for o, end in meet if surf[o] != surf[k] and net_road[o][0].rank >= seg.rank]
            if len({net_road[o][0].id for o in through}) >= 2 or any(not end for o, end in meet if o in through):
                over.extend(through)
            dx, dy = p[0] - q[0], p[1] - q[1]
            ln = math.hypot(dx, dy)
            if ln < 1e-6:
                continue
            ux, uy = dx / ln, dy / ln
            a, b = hw + 0.2, hw + 0.2
            g = shapely.difference(g, Polygon([(p[0] - uy * a, p[1] + ux * a), (p[0] + uy * a, p[1] - ux * a),
                                               (p[0] + uy * a + ux * b, p[1] - ux * a + uy * b),
                                               (p[0] - uy * a + ux * b, p[1] + ux * a + uy * b)]))
        if over:
            g = shapely.difference(g, shapely.union_all(before[sorted(set(over))]))
        if g.area < before[k].area - 0.01:
            n += 1
        polys[k] = polygonal(g)
    return n


def driveway_corners(closed, total, yards, streets):
    """The roadway without the rounded corners that closing its gaps gave to the mouths of yard entrances: the kerb of
    the street runs straight up to the driveway there. `yards`, `streets`: polygons of the ways of either sort."""
    if not len(yards) or not len(streets):
        return closed, 0
    bits = [p for p in polygons(shapely.difference(closed, total)) if 0.01 < p.area < 2.6]
    if not bits:
        return closed, 0
    arr = np.array(bits, dtype=object)
    hit = [np.zeros(len(arr), dtype=bool) for _ in range(2)]
    for h, side in zip(hit, (yards, streets)):
        h[np.unique(shapely.STRtree(side).query(arr, predicate="dwithin", distance=0.02)[0])] = True
    cut = arr[hit[0] & hit[1]]
    if not len(cut):
        return closed, 0
    return shapely.difference(closed, shapely.union_all(shapely.buffer(cut, 0.005, join_style="mitre"))).buffer(0), len(cut)


def build_roadway(net: list[Seg], cuts: dict, areas: list[dict], water_union, log=print):
    """City-wide roadway polygons per surface (may overlap: tiles resolve that) and the culvert patches."""
    lines, widths, surf, minor, own = [], [], [], [], []
    wet_patches = []
    for seg in net:
        if seg.tunnel or seg.tags.get("highway") in ("construction", "proposed"):
            continue
        hw = seg.hw
        for pts in _portions(seg, [(a, b) for a, b, _ in cuts.get(seg.id, ())]):
            ln = LineString(pts)
            if seg.fam == "road":
                lines.append(ln)
                widths.append(hw)
                surf.append(seg.r["s"])
                own.append((seg, ln, pts))
                minor.append(seg.r["k"] in ("living_street", "service", "track") and not seg.passage)
            lines_w = ln
            # a way that runs over water without a bridge tag: an unmapped culvert, the way wins
            if not water_union.is_empty and lines_w.intersects(water_union):
                wet = shapely.intersection(lines_w, water_union)
                if wet.length > 1.0:
                    wet_patches.append(shapely.buffer(wet, hw + (0.5 if seg.fam == "road" else 0.3), cap_style="round", quad_segs=3))
    polys = shapely.buffer(np.array(lines, dtype=object), np.array(widths), quad_segs=4, cap_style="round", join_style="round")
    n_carpet = end_carpets(own, surf, polys)
    # A pedestrian square stays one surface: access lanes mapped across it (living streets, service ways) do not
    # cut kerbed asphalt strips through it. The ways themselves stay in `ways` for navigation.
    squares = [a["g"] for a in areas
               if (a["tags"].get("highway") == "pedestrian" or a["tags"].get("area:highway") == "pedestrian")
               and "building" not in a["tags"] and a["g"].area >= 150.0]
    n_square = 0
    if squares:
        sq = unary_union(squares)
        shapely.prepare(sq)
        for idx in np.nonzero(np.array(minor, dtype=bool))[0]:
            if sq.intersects(polys[idx]):
                polys[idx] = shapely.difference(polys[idx], sq)
                n_square += 1
    by_s: dict[str, list] = defaultdict(list)
    for p, s in zip(polys, surf):
        if not p.is_empty:
            by_s[s].append(p)
    # mapped carriageway areas
    drivable = {"service", "residential", "unclassified", "tertiary", "secondary", "primary", "trunk", "living_street"}
    n_area = 0
    for a in areas:
        t = a["tags"]
        if "building" in t:
            continue
        hw_k = t.get("area:highway") or (t.get("highway") if t.get("area") == "yes" or a["id"] < 0 else None)
        if hw_k in drivable and (t.get("layer") or "0")[:1] != "-" and t.get("tunnel") in (None, "no"):
            by_s[resolve_surface(t, hw_k)].append(a["g"])
            n_area += 1
    fill = twin_fill(net, cuts)
    by_s["asphalt"].extend(fill)
    # Asphalt is the base: the union of every surface, with gaps narrower than 2 x MEDIAN_CLOSE closed (carriageways
    # mapped as two one-way lines leave fake medians; junction corners get a kerb radius). The other surfaces are
    # kept as they are; a tile cuts them out of the asphalt (see ROAD_SURFACE_ORDER and bake_tile).
    total = shapely.union_all(np.array([p for v in by_s.values() for p in v], dtype=object))
    closed = closing(total, MEDIAN_CLOSE, quad_segs=3)
    yard = np.array([seg.rank <= RANK["service"] for seg, _, _ in own], dtype=bool)
    solid = np.array([not p.is_empty for p in polys], dtype=bool)
    closed, n_corner = driveway_corners(closed, total, polys[yard & solid], polys[~yard & solid])
    gaps = gap_fill(closed, net)
    if gaps:
        closed = shapely.union_all([closed, *(g.buffer(0.02) for g in gaps)])
    out = {}
    for s in ROAD_SURFACE_ORDER:
        if s == "asphalt":
            g = closed
        elif s in by_s:
            g = shapely.union_all(np.array(by_s[s], dtype=object))
        else:
            continue
        g = shapely.simplify(g, ROAD_SIMPLIFY, preserve_topology=False)   # Douglas-Peucker; the topology-preserving
        if not g.is_valid:                                                # variant needs minutes on a city-sized polygon
            g = shapely.make_valid(g)
        g = clean(g, MIN_AREA)
        if not g.is_empty:
            out[s] = g
    culverts = unary_union(wet_patches) if wet_patches else Polygon()
    log(f"  driveways: {n_carpet} pieces of cobbles and slabs end at the kerb line, {n_corner} rounded corners taken off "
        "the mouths")
    log(f"  roadway: {len(lines)} way stretches ({n_square} access lanes cut out of pedestrian squares) "
        f"+ {n_area} mapped carriageway areas + {len(fill)} stretches between narrowed twin carriageways "
        f"+ {len(gaps)} islands opened by narrower widths ({sum(g.area for g in gaps):.0f} m2), "
        f"{out['asphalt'].area / 1e6 if 'asphalt' in out else 0:.2f} km2, {len(wet_patches)} culvert patches")
    return out, culverts


#: largest island in the roadway that is paved as one, m²
ISLAND_MAX = 2500.0
ISLAND_MIN = 2.0


def street_islands(roadway: dict, net: list[Seg], feats: list, walls: list) -> list:
    """The traffic islands: ground closed in by the carriageways of streets that no mapped surface describes. They are
    paved with slabs (kind `pedestrian`), so that a refuge is told from the asphalt round it (Vosstaniya square).

    A block of houses is no island (walls stand on it), nor is the middle of a yard (closed in by driveways)."""
    road = shapely.union_all(np.array(list(roadway.values()), dtype=object))
    holes = [Polygon(r) for p in polygons(road) for r in p.interiors]
    holes = [h for h in holes if ISLAND_MIN < h.area < ISLAND_MAX]
    lines = [(LineString(s.pts), s.hw) for s in net if s.fam == "road" and not s.tunnel and not s.passage
             and s.rank > RANK["service"] and s.length > 0.1]
    if not holes or not lines:
        return []
    main = shapely.buffer(np.array([g for g, _ in lines], dtype=object), np.array([w for _, w in lines]) + 2.5, quad_segs=2)
    mt = shapely.STRtree(main)
    beds = [LineString(s.pts).buffer(BED + 0.3, quad_segs=2) for s in net if s.fam == "tram" and not s.tunnel and s.length > 0.5]
    bt = shapely.STRtree(beds)
    ft = shapely.STRtree([g for _, _, g in feats]) if feats else None
    wt = shapely.STRtree(walls) if walls else None
    out = []
    for h in holes:
        near = [main[k] for k in mt.query(h, predicate="intersects")]
        if not near:
            continue
        edge = h.exterior
        # (the flush bed of a tram that cuts an island in two closes its parts as a street does)
        near += [beds[k] for k in bt.query(h, predicate="intersects")]
        if edge.intersection(shapely.union_all(np.array(near, dtype=object))).length < 0.8 * edge.length:
            continue
        if wt is not None and sum(h.intersection(walls[k]).area for k in wt.query(h, predicate="intersects")) > 0.2 * h.area:
            continue
        got = [feats[k][2] for k in ft.query(h, predicate="intersects")] if ft is not None else []
        rest = shapely.difference(h, shapely.union_all(np.array(got, dtype=object))) if got else h
        if rest.area < 0.5 * h.area:
            continue
        rest = polygonal(shapely.buffer(rest, 0.0))
        if not rest.is_empty:
            out.append(("pedestrian", "paving_stones", rest))
    return out


def collect_areas(net: list[Seg], cuts: dict, areas: list[dict], piers: list[dict], window) -> list[tuple[str, str | None, object]]:
    """All overlay source geometries: (kind, surface, polygon)."""
    feats: list[tuple[str, str | None, object]] = []
    for a in areas:
        ks = area_kind(a["tags"])
        if ks is None:
            continue
        g = a["g"]
        if g.area < AREA_MIN:
            continue
        feats.append((ks[0], ks[1], shapely.simplify(g, AREA_SIMPLIFY)))
    for p in piers:
        feats.append(("pier", None, p["g"]))
    lines, widths, meta = [], [], []
    for seg in net:
        if seg.tunnel or seg.tags.get("highway") in ("construction", "proposed"):
            continue
        if seg.fam == "foot":
            if seg.tags.get("footway") == "crossing":
                continue
            k = seg.r["k"]
            kind = "steps" if k == "steps" else ("pedestrian" if k == "pedestrian" else "footway")
            s = seg.r["s"]
            hw = seg.hw
        elif seg.fam == "rail":
            if seg.tags.get("embedded_rails") == "yes":
                continue
            kind, s, hw = "railway", None, 1.9
        else:
            continue
        for pts in _portions(seg, [(a, b) for a, b, _ in cuts.get(seg.id, ())]):
            lines.append(LineString(pts))
            widths.append(hw)
            meta.append((kind, s))
    if lines:
        polys = shapely.buffer(np.array(lines, dtype=object), np.array(widths), quad_segs=2, cap_style="round", join_style="round")
        for p, (kind, s) in zip(polys, meta):
            if not p.is_empty:
                feats.append((kind, s, p))
    return feats


# ----------------------------------------------------------------------------- per tile

def bake_tile(task: dict) -> tuple[tuple[int, int], dict]:
    """Bake the ground of one tile. `task` holds WKB inputs already clipped to the tile."""
    i, j = task["ij"]
    ox, oy = i * TILE_SIZE, j * TILE_SIZE
    tbox = box(ox, oy, ox + TILE_SIZE, oy + TILE_SIZE)
    out: dict[str, list] = {}

    def snap(g):
        return polygonal(shapely.set_precision(g, GRID))

    def keep(g, min_area=MIN_AREA):
        """Drop slivers BEFORE a class claims its ground, so that whatever is dropped falls to the land."""
        ps = [p for p in polygons(g) if p.area >= min_area]
        if not ps:
            return Polygon()
        return ps[0] if len(ps) == 1 else shapely.MultiPolygon(ps)

    def enc(g, min_area=MIN_AREA):
        res = []
        for p in polygons(g):
            if p.area < min_area:
                continue
            e = encode_polygon(p, ox, oy)
            if e is not None:
                res.append(e)
        return res

    # water: features stay separate (kind / name), made disjoint on the grid
    wu = None
    water_out = []
    for k, n, wkb in task["water"]:
        g = snap(shapely.from_wkb(wkb))
        if wu is not None and not g.is_empty:
            g = polygonal(shapely.difference(g, wu, grid_size=GRID))
        g = keep(g)
        if g.is_empty:
            continue
        wu = g if wu is None else polygonal(shapely.union(wu, g, grid_size=GRID))
        for e in enc(g):
            w = {"k": k, "p": e}
            if n:
                w["n"] = n
            water_out.append(w)
    # roads per surface
    ru = None
    roads_out = []
    for s, wkb in task["roads"]:
        g = snap(shapely.from_wkb(wkb))
        if wu is not None and not g.is_empty:
            g = polygonal(shapely.difference(g, wu, grid_size=GRID))
        if ru is not None and not g.is_empty:
            g = polygonal(shapely.difference(g, ru, grid_size=GRID))
        g = keep(g)
        if g.is_empty:
            continue
        ru = g if ru is None else polygonal(shapely.union(ru, g, grid_size=GRID))
        for e in enc(g):
            roads_out.append({"s": s, "p": e})
    # land = tile - water - roadway
    hard = None
    for g in (wu, ru):
        if g is not None:
            hard = g if hard is None else polygonal(shapely.union(hard, g, grid_size=GRID))
    land = tbox if hard is None else polygonal(shapely.difference(tbox, hard, grid_size=GRID))
    land_out = enc(land, 0.0)       # even slivers belong to the partition
    # areas, top kind first
    groups: dict[tuple[str, str | None], list] = defaultdict(list)
    for kind, s, wkb in task["areas"]:
        groups[(kind, s)].append(shapely.from_wkb(wkb))
    if "walls" in task:
        # the pavement runs from the kerb to the wall: see `paving`
        wide = tbox.buffer(MARGIN, join_style="mitre")
        near = [(rec, shapely.from_wkb(w)) for rec, w in task["edge"]]
        feats = [(k, s, g) for (k, s), gs in groups.items() for g in gs] + [(*rec[1:], g) for rec, g in near if rec[0] == "a"]
        roads = [shapely.from_wkb(w) for _, w in task["roads"]] + [g for rec, g in near if rec[0] == "r"]
        wet = [shapely.from_wkb(w) for _, _, w in task["water"]] + [g for rec, g in near if rec[0] == "w"]
        try:
            strips = strip_fill(wide, feats, roads, wet, [shapely.from_wkb(w) for w in task["walls"]])
        except shapely.errors.GEOSException as e:
            # the strips are a refinement: one tile without them must not stop the bake of a city (`run` reports it)
            strips, out["_fault"] = [], str(e)
        for kind, s, g in strips:
            g = polygonal(shapely.intersection(g, tbox))
            if not g.is_empty:
                groups[(kind, s)].append(g)
    covered = hard
    areas_out = []
    order = {k: n for n, k in enumerate(AREA_ORDER)}
    for (kind, s) in sorted(groups, key=lambda ks: (order.get(ks[0], 99), ks[1] or "")):
        g = snap(unary_union(groups[(kind, s)]))
        if covered is not None and not g.is_empty:
            g = polygonal(shapely.difference(g, covered, grid_size=GRID))
        if g.is_empty:
            continue
        kept = [p for p in polygons(g) if p.area >= AREA_MIN and not thinner_than(p, 0.24)]
        if not kept:
            continue
        g = polygonal(unary_union(kept)) if len(kept) > 1 else kept[0]
        covered = g if covered is None else polygonal(shapely.union(covered, g, grid_size=GRID))
        for e in enc(g, AREA_MIN):
            a = {"k": kind, "p": e}
            if s:
                a["s"] = s
            areas_out.append(a)
    # bridge deck pieces
    bridges_out = []
    for params, wkb in task["bridges"]:
        g = snap(shapely.from_wkb(wkb))
        for e in enc(g):
            b = dict(params)
            b["p"] = e
            bridges_out.append(b)
    if land_out:
        out["land"] = land_out
    if roads_out:
        out["roads"] = roads_out
    if water_out:
        out["water"] = water_out
    if areas_out:
        out["areas"] = areas_out
    if bridges_out:
        out["bridges"] = bridges_out
    return (i, j), out


def run(city: City, cache: Cache, log=print, workers: int | None = None) -> None:
    t0 = time.time()
    ways = cache.load("ways")
    areas = cache.load("areas")
    water = cache.load("water")
    piers = cache.load("piers")
    bridges = cache.load("bridges")
    rng = city.tile_range
    window = box(*city.window.as_tuple())
    net = load_network(ways, cache.load_json("streets"))
    cuts = bridge_intervals(bridges)
    water_union = unary_union([w["g"] for w in water]) if water else Polygon()
    shapely.prepare(water_union)

    roadway, water_cut = build_roadway(net, cuts, areas, water_union, log)
    feats = collect_areas(net, cuts, areas, piers, window)
    beds, strips, n = tram_ground(roadway, net, feats, ISLAND_MAX)
    if beds:
        roadway["asphalt"] = clean(shapely.union_all([roadway["asphalt"], *beds]), MIN_AREA)
    feats.extend(strips)
    log(f"  trams: {n['filled']} gaps between carriageways filled with roadway, {n['beds']} islands crossed by a flush bed "
        f"({n['m2']:.0f} m2), {n['own']} strips of the tram's own")
    if city.cfg.get("treeMedians"):
        rows = tree_strips([(o["e"], o["n"]) for o in cache.load("nodes") if o["tags"].get("natural") == "tree"],
                           list(roadway.values()), net)
        if rows:
            cut = shapely.union_all(np.array(rows, dtype=object))
            roadway = {s: clean(shapely.difference(g, cut), MIN_AREA) for s, g in roadway.items()}
            feats.extend(("grass", None, g) for g in rows)
        log(f"  medians: {len(rows)} strips of lawn under rows of trees in the roadway ({sum(g.area for g in rows):.0f} m2)")
    if not water_cut.is_empty:
        water_final = []
        for w in water:
            g = clean(shapely.difference(w["g"], water_cut), 3.0)
            if not g.is_empty:
                water_final.append({**w, "g": g})
    else:
        water_final = water
    cache.save("roadway", [{"s": s, "g": g} for s, g in roadway.items()])
    cache.save("water_final", water_final)
    log(f"  roadway + water ready ({time.time() - t0:.1f}s)")

    walls = [b["g"] for b in cache.load("buildings") if b["tags"].get("building") not in ("roof", "carport", "canopy")
             and (b["tags"].get("layer") or "0")[:1] != "-"]
    islands = street_islands(roadway, net, feats, walls)
    feats.extend(islands)
    log(f"  {len(feats)} area overlay sources, {len(islands)} of them traffic islands "
        f"({sum(g.area for _, _, g in islands):.0f} m2) ({time.time() - t0:.1f}s)")

    # ---- split everything by tile
    tasks: dict[tuple[int, int], dict] = {ij: {"ij": ij, "water": [], "roads": [], "areas": [], "bridges": []}
                                          for ij in city.tiles()}
    pieces: dict[tuple[int, int], list] = {ij: [] for ij in tasks}
    for w in water_final:
        for ij, g in split_by_tiles(w["g"], TILE_SIZE, rng).items():
            tasks[ij]["water"].append((w["k"], w.get("n"), shapely.to_wkb(g)))
            pieces[ij].append((("w",), g))
    for s in ROAD_SURFACE_ORDER:
        if s in roadway:
            for ij, g in split_by_tiles(roadway[s], TILE_SIZE, rng).items():
                tasks[ij]["roads"].append((s, shapely.to_wkb(g)))
                pieces[ij].append((("r",), g))
    log(f"  split water and roadway ({time.time() - t0:.1f}s)")
    for kind, s, geom in feats:
        for ij, g in split_by_tiles(geom, TILE_SIZE, rng).items():
            tasks[ij]["areas"].append((kind, s, shapely.to_wkb(g)))
            pieces[ij].append((("a", kind, s), g))
    # what the pavements of a tile need to know of the ground round it, and the walls they run up to
    for ij, items in neighbours(pieces, TILE_SIZE, MARGIN).items():
        tasks[ij]["edge"] = [(rec, shapely.to_wkb(g)) for rec, g in items]
    del pieces
    for ij in tasks:
        tasks[ij]["walls"] = []
    if walls:
        tree = shapely.STRtree(walls)
        keys = list(tasks)
        boxes = shapely.box(*np.array([(i * TILE_SIZE - MARGIN, j * TILE_SIZE - MARGIN, (i + 1) * TILE_SIZE + MARGIN,
                                        (j + 1) * TILE_SIZE + MARGIN) for i, j in keys]).T)
        hits: dict = defaultdict(list)
        for q, t in zip(*tree.query(boxes, predicate="intersects")):
            hits[q].append(t)
        for q, ts in hits.items():
            tasks[keys[q]]["walls"] = list(shapely.to_wkb(np.array([walls[t] for t in sorted(ts)], dtype=object)))
    for b in bridges:
        params = {"id": b["id"], "k": b["k"], "ax": b["ax"], "L": b["L"], "rise": b["rise"], "ramp": b["ramp"],
                  "th": b["th"], "wt": b["wt"]}
        if b.get("n"):
            params = {"id": b["id"], "n": b["n"], **{k: v for k, v in params.items() if k != "id"}}
        if b.get("ramp_of"):
            params["of"] = b["ramp_of"]         # a side ramp leading onto bridge `of` (docs/data-format.md)
        for ij, g in split_by_tiles(b["g"], TILE_SIZE, rng).items():
            tasks[ij]["bridges"].append((params, shapely.to_wkb(g)))
    log(f"  split areas and bridges ({time.time() - t0:.1f}s)")

    layer = TileLayer("ground")
    faults = []

    def take(i, j, out):
        if "_fault" in out:
            faults.append(((i, j), out.pop("_fault")))
        for f, v in out.items():
            layer.extend(i, j, f, v)

    task_list = [tasks[ij] for ij in sorted(tasks)]
    n_workers = workers or min(8, os.cpu_count() or 1)
    if n_workers > 1 and len(task_list) > 8:
        with ProcessPoolExecutor(max_workers=n_workers) as ex:
            results = ex.map(bake_tile, task_list, chunksize=8)
            for (i, j), out in results:
                take(i, j, out)
    else:
        for task in task_list:
            (i, j), out = bake_tile(task)
            take(i, j, out)
    layer.save(cache)
    for (i, j), why in faults:
        log(f"  WARNING tile {i}_{j}: no paving strips along the walls ({why[:140]})")
    log(f"  ground: {len(layer.tiles)} tiles; land {layer.count('land')}, roads {layer.count('roads')}, "
        f"water {layer.count('water')}, areas {layer.count('areas')}, bridge pieces {layer.count('bridges')} "
        f"polygons ({time.time() - t0:.1f}s)")
