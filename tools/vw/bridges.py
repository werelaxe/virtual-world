"""Stage `bridges`: merge the bridge ways of each physical bridge into one deck with one axis.

A *bridge* is a group of bridge-tagged ways (carriageways, tram tracks, sidewalks, rails) that belong to the
same structure: they lie in the same man_made=bridge outline, continue each other end to end, or run side by
side. Each group gets a deck polygon, an axis polyline and the profile parameters of docs/data-format.md.

Flyovers (bridges over roads / rails rather than water) have to climb to their clearance height. Their
bridge-tagged ways are usually too short for that, so the bridge is extended along the approach ways until the
gradient is plausible; the approach stretches become part of the deck (and stop being ground roadway).

Cache layer written:
  bridges  [{"id", "n"?, "k": road|rail|foot, "g": deck polygon, "ax": [e0, n0, ...], "L", "rise", "ramp", "th", "wt",
             "members": [[way id, s0, s1], ...]}]      members: stretch of each way (metres from its start) on the bridge
"""
from __future__ import annotations

import math
from collections import defaultdict

import numpy as np
import shapely
from shapely.geometry import LineString, MultiLineString, Point, box
from shapely.ops import linemerge, unary_union

from .config import City
from .geom import clean, closing, line_substring, pairs, point_at, polygonal, smoothstep
from .roads import Seg, load_network
from .store import Cache

ROAD_CLEAR = 5.3        # deck surface above a road it crosses (clearance + structure)
RAIL_CLEAR = 6.2
FOOT_CLEAR = 3.0
LAYER_STEP = 5.5        # extra height per layer above 1
MAX_SLOPE = {"road": 0.07, "rail": 0.04, "tram": 0.06, "foot": 0.35}
HARD_SLOPE = {"road": 0.12, "rail": 0.07, "tram": 0.09, "foot": 0.7}   # never steeper; the rise gives way instead
MAX_EXTENSION = {"road": 140.0, "rail": 220.0, "tram": 120.0, "foot": 0.0}
END_STEP = 0.3          # m: a way may leave a deck at most this far above (or below) kerb level


def deck_height(ax: list[tuple[float, float]], L: float, rise: float, ramp: float, e: float, n: float,
                curb: float = 0.15) -> float:
    """Deck surface height at a planar point (the formula of docs/data-format.md)."""
    if L <= 0:
        return curb
    best_d2 = float("inf")
    best_s = 0.0
    s = 0.0
    for k in range(len(ax) - 1):
        (x0, y0), (x1, y1) = ax[k], ax[k + 1]
        dx, dy = x1 - x0, y1 - y0
        seg2 = dx * dx + dy * dy
        if seg2 == 0:
            continue
        t = min(1.0, max(0.0, ((e - x0) * dx + (n - y0) * dy) / seg2))
        px, py = x0 + dx * t, y0 + dy * t
        d2 = (e - px) ** 2 + (n - py) ** 2
        seg = math.sqrt(seg2)
        if d2 < best_d2:
            best_d2 = d2
            best_s = s + seg * t
        s += seg
    t = min(1.0, max(0.0, best_s / L))
    return curb + rise * smoothstep(0.0, ramp, min(t, 1.0 - t))


def water_profile(L: float, kind: str, humpback: bool = False) -> tuple[float, float]:
    """(rise, ramp) of a bridge over water: big river bridges arch gently, canal bridges are slightly humped."""
    if kind == "foot":
        slope, cap = 0.10, 3.0
    elif kind == "rail":
        slope, cap = 0.03, 4.0
    else:
        # short canal bridges are visibly humped, long river bridges climb gently
        slope = 0.055 + 0.025 * min(1.0, max(0.0, (90.0 - L) / 60.0))
        cap = 6.5
    rise = min(cap, slope * 0.5 * L / 1.5)          # steepest point of a full arch stays under `slope`
    if humpback:
        rise = min(max(rise * 1.6, 1.2), 0.2 * L)
    ramp = 0.5
    if L > 200:
        ramp = min(0.5, max(0.2, 1.5 * rise / (slope * L)))
    return round(rise, 2), round(ramp, 3)


def deck_thickness(L: float, kind: str, wt: bool) -> float:
    if kind == "foot":
        return round(min(0.9, max(0.3, 0.25 + L / 150.0)), 2)
    return round(min(2.2, max(0.6, 0.5 + L / 180.0)), 2)


class _UF:
    def __init__(self, n: int):
        self.p = list(range(n))

    def find(self, a: int) -> int:
        while self.p[a] != a:
            self.p[a] = self.p[self.p[a]]
            a = self.p[a]
        return a

    def union(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.p[max(ra, rb)] = min(ra, rb)


def _dir_at(seg: Seg, at_end: bool) -> tuple[float, float]:
    """Unit direction pointing OUT of the way at its start (at_end=False) or end."""
    pts = seg.pts
    if at_end:
        (x0, y0), (x1, y1) = pts[-2], pts[-1]
    else:
        (x0, y0), (x1, y1) = pts[1], pts[0]
    d = math.hypot(x1 - x0, y1 - y0) or 1.0
    return ((x1 - x0) / d, (y1 - y0) / d)


def _fam_group(fam: str) -> str:
    return "rail" if fam in ("rail", "tram") else fam


def run(city: City, cache: Cache, log=print) -> None:
    ways = cache.load("ways")
    areas = cache.load("areas")
    relations = cache.load("relations")
    water = cache.load("water")
    net = [s for s in load_network(ways, cache.load_json("streets")) if not s.tunnel and s.length > 0.2
           and s.tags.get("highway") not in ("construction", "proposed")]
    water_union = unary_union([w["g"] for w in water]) if water else shapely.Polygon()
    shapely.prepare(water_union)

    bidx = [k for k, s in enumerate(net) if s.bridge]
    side_stairs = _side_stairs(net, bidx)
    for k in side_stairs:
        net[k].bridge = False         # stairs down from a deck: a side ramp of their own (_side_ramps), not the deck
    bidx = [k for k in bidx if k not in side_stairs]
    stair_lines = {k: LineString(net[k].pts) for k in side_stairs}
    lines = {k: LineString(net[k].pts) for k in bidx}
    outlines = [a for a in areas if a["tags"].get("man_made") == "bridge" and a["g"].area > 4.0]
    log(f"  {len(bidx)} bridge ways, {len(outlines)} man_made=bridge outlines")

    # ---------------------------------------------------------------- grouping
    uf = _UF(len(net))
    pos = {k: n for n, k in enumerate(bidx)}
    # (1) same outline
    way_outline: dict[int, int] = {}
    if outlines and bidx:
        otree = shapely.STRtree([o["g"] for o in outlines])
        for k in bidx:
            ln = lines[k]
            best, best_len = None, 0.0
            for oi in otree.query(ln, predicate="intersects"):
                l_in = shapely.intersection(ln, shapely.buffer(outlines[oi]["g"], 1.0)).length
                if l_in > best_len:
                    best, best_len = int(oi), l_in
            if best is not None and best_len >= 0.5 * ln.length:
                way_outline[k] = best
        first: dict[int, int] = {}
        for k, oi in way_outline.items():
            if oi in first:
                uf.union(first[oi], k)
            else:
                first[oi] = k
    # (2) end-to-end continuation
    ends: dict[int, list[tuple[int, bool]]] = defaultdict(list)
    for k in bidx:
        ends[net[k].nd[0]].append((k, False))
        ends[net[k].nd[-1]].append((k, True))
    for node, lst in ends.items():
        if len(lst) < 2:
            continue
        cand = []
        for a in range(len(lst)):
            for b in range(a + 1, len(lst)):
                (ka, ea), (kb, eb) = lst[a], lst[b]
                sa, sb = net[ka], net[kb]
                if _fam_group(sa.fam) != _fam_group(sb.fam) or sa.layer != sb.layer:
                    continue
                da, db = _dir_at(sa, ea), _dir_at(sb, eb)
                cos = -(da[0] * db[0] + da[1] * db[1])      # 1 = straight on
                if cos > math.cos(math.radians(40)):
                    cand.append((cos, ka, kb))
        used = set()
        for cos, ka, kb in sorted(cand, reverse=True):
            if ka in used or kb in used:
                continue
            used.add(ka)
            used.add(kb)
            uf.union(ka, kb)
    # (3) side by side
    if bidx:
        geoms = [lines[k] for k in bidx]
        tree = shapely.STRtree(geoms)
        for k in bidx:
            sa = net[k]
            la = lines[k]
            reach = sa.hw + 9.0
            for j in tree.query(la, predicate="dwithin", distance=reach):
                kb = bidx[int(j)]
                if kb <= k:
                    continue
                sb = net[kb]
                if sa.layer != sb.layer:
                    continue
                lb = lines[kb]
                short, long_ = (la, lb) if la.length <= lb.length else (lb, la)
                near = shapely.intersection(short, shapely.buffer(long_, sa.hw + sb.hw + 4.0, cap_style="flat"))
                if near.length < 0.6 * short.length:
                    continue
                # parallel at the middle of the shorter way
                m = short.interpolate(0.5, normalized=True)
                s_long = long_.project(m)
                p0, p1 = long_.interpolate(max(0.0, s_long - 1.0)), long_.interpolate(min(long_.length, s_long + 1.0))
                q0, q1 = short.interpolate(0.45, normalized=True), short.interpolate(0.55, normalized=True)
                a1 = math.atan2(p1.y - p0.y, p1.x - p0.x)
                a2 = math.atan2(q1.y - q0.y, q1.x - q0.x)
                dang = abs((a1 - a2 + math.pi / 2) % math.pi - math.pi / 2)
                if dang < math.radians(25):
                    uf.union(k, kb)

    # ---------------------------------------------------------------- crossing analysis helpers
    ground = [k for k, s in enumerate(net) if not s.bridge]
    ground_lines = [LineString(net[k].pts) for k in ground]
    gtree = shapely.STRtree(ground_lines) if ground_lines else None
    node_ends: dict[int, list[tuple[int, bool]]] = defaultdict(list)
    for k, s in enumerate(net):
        node_ends[s.nd[0]].append((k, False))
        node_ends[s.nd[-1]].append((k, True))

    def clearance_need(members: list[int], kind: str, layer: float, skip: set[int]) -> float:
        """Deck height needed to clear the ground ways passing under the given bridge ways (indices into net)."""
        need = 0.0
        if gtree is None:
            return need
        long_enough = sum(lines[k].length for k in members) >= 15.0
        for km in members:
            ln = lines[km]
            for j in gtree.query(ln, predicate="crosses"):
                k = ground[int(j)]
                s = net[k]
                if k in skip or s.layer < 0 or (s.layer >= layer and layer > 0):
                    continue            # sunken ways pass below ground level; same-layer ways are not under us
                if _only_meets_at_nodes(ln, ground_lines[int(j)], net[km], s):
                    continue            # joined at grade (a slip road, a crossing): not under the deck
                if s.fam == "road":
                    c = ROAD_CLEAR if s.r["k"] not in ("service", "track") else 4.3
                elif s.fam == "rail":
                    c = RAIL_CLEAR
                elif s.fam == "tram":
                    c = ROAD_CLEAR
                elif kind == "foot" and not long_enough:
                    continue            # a few metres of footbridge over a path: a kerb ramp, not a flyover
                else:
                    c = FOOT_CLEAR
                need = max(need, c)
        return need

    def over_water(ks: list[int]) -> bool:
        tot = sum(lines[k].length for k in ks)
        wet = sum(shapely.intersection(lines[k], water_union).length for k in ks)
        return wet >= 0.2 * tot or (wet >= 4.0 and tot < 60)

    def main_kind(ks: list[int]) -> str:
        fams = {net[k].fam for k in ks}
        return "road" if "road" in fams else ("rail" if ("rail" in fams or "tram" in fams) else "foot")

    # ---------------------------------------------------------------- viaducts: join dry bridges across short gaps
    groups: dict[int, list[int]] = defaultdict(list)
    for k in bidx:
        groups[uf.find(k)].append(k)
    dry_need: dict[int, float] = {}
    for root, g in groups.items():
        if over_water(g):
            continue
        kind = main_kind(g)
        need = clearance_need(g, kind, max(net[k].layer for k in g) or 1.0, set())
        if need > 0 and kind != "foot":
            dry_need[root] = need
    gap_ways: list[tuple[int, int]] = []         # (bridge way index it hangs on, gap way index)
    for root, g in list(groups.items()):
        if root not in dry_need:
            continue
        kind = main_kind(g)
        fam_main = "tram" if (kind == "rail" and not any(net[k].fam == "rail" for k in g)) else kind
        reach = 2.0 * 1.5 * dry_need[root] / MAX_SLOPE[fam_main]
        for chain in _chains([k for k in g if _fam_group(net[k].fam) == kind], net):
            for k_end, at_end in chain:
                got, pieces, pts, hit = _extend(net, node_ends, k_end, at_end, reach, kind, stop_at_bridge=True)
                if hit is None or uf.find(hit) not in dry_need or uf.find(hit) == uf.find(k_end):
                    continue
                uf.union(hit, k_end)
                gap_ways.extend((k_end, p[0]) for p in pieces)
    groups = defaultdict(list)
    for k in bidx:
        groups[uf.find(k)].append(k)
    gaps: dict[int, list[int]] = defaultdict(list)
    for k_anchor, k_gap in gap_ways:
        root = uf.find(k_anchor)
        if k_gap not in gaps[root]:
            gaps[root].append(k_gap)
    for root, lst in gaps.items():
        for k in lst:
            lines[k] = LineString(net[k].pts)

    # ---------------------------------------------------------------- build bridges
    name_by_way: dict[int, str] = {}
    for r in relations:
        if r["tags"].get("type") == "bridge" and r["tags"].get("name"):
            for m in r["m"]:
                if m[0] == "w":
                    name_by_way[m[1]] = r["tags"]["name"]

    win = box(*city.window.as_tuple())
    bridges = []
    order = sorted(groups.items(), key=lambda kv: min(net[k].id for k in kv[1]))
    n_ext = 0
    n_low = 0
    n_free = 0
    for root, g in order:
        gap = gaps.get(root, [])
        all_ways = g + gap
        segs = [net[k] for k in g]
        fams = {s.fam for s in segs}
        kind = main_kind(g)
        layer = max(s.layer for s in segs) or 1.0
        top_rank = max(s.rank for s in segs if _fam_group(s.fam) == kind)
        axis_ways = [k for k in all_ways if _fam_group(net[k].fam) == kind and net[k].rank >= top_rank - 1.0]
        merged = linemerge(MultiLineString([lines[k] for k in axis_ways])) if len(axis_ways) > 1 else lines[axis_ways[0]]
        cands = list(merged.geoms) if merged.geom_type == "MultiLineString" else [merged]
        axis = max(cands, key=lambda l: l.length)
        if axis.length < 1.0:
            continue
        l_water = shapely.intersection(axis, water_union).length
        wt = l_water >= 0.2 * axis.length or (l_water >= 4.0 and axis.length < 60)
        humpback = any(s.tags.get("bridge:structure") == "humpback" for s in segs)
        boardwalk = all(s.tags.get("bridge") == "boardwalk" for s in segs)
        intervals: list[tuple[int, float, float]] = [(k, 0.0, net[k].length) for k in all_ways]
        ext_lines: list[tuple[LineString, float]] = []
        need = 0.0
        if not boardwalk:
            # what really passes under the deck decides; a layer tag alone lifts nothing over water
            # (Kazansky and Pevchesky bridges carry layer=2 and are flat)
            need = clearance_need(g, kind, layer, set(gap))
            if layer >= 2 and not wt:
                need = max(need, ROAD_CLEAR) + LAYER_STEP * (layer - 1)
        if boardwalk:
            rise, ramp = 0.0, 0.5
        elif wt and need <= 0:
            rise, ramp = water_profile(axis.length, kind, humpback)
        else:
            rise = need
            ramp = 0.5
            if rise > 0:
                fam_main = "tram" if (kind == "rail" and "rail" not in fams) else kind
                want = 1.5 * rise / MAX_SLOPE[fam_main]         # ramp length for the target gradient
                # room for the ramps inside the bridge: before the first / after the last way passing under it
                member_nodes = {n: pt for k in all_ways for n, pt in zip(net[k].nd, net[k].pts)}
                first_s, last_s = _crossing_span(axis, net, ground, ground_lines, gtree, layer, set(gap), member_nodes)
                room = [max(0.0, first_s - 4.0), max(0.0, axis.length - last_s - 4.0)]
                max_ext = MAX_EXTENSION[fam_main]
                if max_ext > 0 and min(room) < want:
                    axis0, axis1 = Point(axis.coords[0]), Point(axis.coords[-1])
                    for chain in _chains([k for k in all_ways if _fam_group(net[k].fam) == kind], net):
                        for k_end, at_end in chain:
                            end_pt = Point(net[k_end].pts[-1] if at_end else net[k_end].pts[0])
                            which = 0 if end_pt.distance(axis0) <= end_pt.distance(axis1) else 1
                            lack = want - room[which]
                            if lack <= 1.0:
                                continue
                            got, pieces, pts, _ = _extend(net, node_ends, k_end, at_end, min(lack, max_ext), kind)
                            if got <= 1.0:
                                continue
                            n_ext += 1
                            intervals.extend(pieces)
                            ext_lines.append((LineString(pts), max(net[p[0]].hw for p in pieces)))
                            if end_pt.distance(axis0 if which == 0 else axis1) < 0.5:   # this chain carries the axis
                                room[which] += got
                                if which == 0:
                                    axis = LineString(list(reversed(pts)) + list(axis.coords)[1:])
                                    axis0 = Point(axis.coords[0])
                                else:
                                    axis = LineString(list(axis.coords) + pts[1:])
                                    axis1 = Point(axis.coords[-1])
                ramp_len = max(2.0, min(want, room[0], room[1], axis.length / 2))
                # never steeper than the hard limit: a bridge too short to climb stays low (reported)
                hard = HARD_SLOPE[fam_main]
                if 1.5 * rise / ramp_len > hard:
                    ramp_len = min(axis.length / 2, max(ramp_len, 1.5 * rise / hard))
                    if 1.5 * rise / ramp_len > hard:
                        rise = hard * ramp_len / 1.5
                    n_low += 1
                ramp = round(min(0.5, max(0.01, ramp_len / axis.length)), 3)
            rise = round(rise, 2)
        # ------------------------------------------------------------ every way leaves the deck at kerb level
        if rise > END_STEP:
            got_ext = _extend_free_ends(net, node_ends, intervals, axis, rise, ramp)
            for ln, hw in got_ext:
                ext_lines.append((ln, hw))
            n_free += len(got_ext)
        intervals = _merge_intervals(intervals)
        # ------------------------------------------------------------ deck polygon
        has_sidewalk_ways = any(s.fam == "foot" for s in segs) and kind != "foot"
        oi_set = {way_outline[k] for k in g if k in way_outline}
        parts = []
        for k in all_ways:
            s = net[k]
            extra = 0.3
            if s.fam == "road" and not has_sidewalk_ways and not oi_set:
                extra = 2.0 if s.r["k"] not in ("service", "track") else 0.6
            elif s.fam == "rail":
                extra = 0.4
            parts.append(shapely.buffer(lines[k], s.hw + extra, cap_style="flat", join_style="round", quad_segs=3))
        # round fillers where two member ways meet end to end
        seen_nodes: dict[int, float] = {}
        for k in all_ways:
            s = net[k]
            for node, pt in ((s.nd[0], s.pts[0]), (s.nd[-1], s.pts[-1])):
                if node in seen_nodes:
                    parts.append(Point(pt).buffer(min(seen_nodes[node], s.hw) + 0.3, quad_segs=4))
                else:
                    seen_nodes[node] = s.hw
        for ln, hw in ext_lines:
            parts.append(shapely.buffer(ln, hw + 0.6, cap_style="round", join_style="round", quad_segs=3))
        ways_only = unary_union(parts)
        for oi in oi_set:
            parts.append(outlines[oi]["g"])
        deck = unary_union(parts)
        deck = closing(deck, 1.6, join_style="mitre", mitre_limit=2.0)
        # the outline also covers the stairs that lead down from the deck: they are side ramps, cut them out
        cut = [shapely.buffer(stair_lines[k], net[k].hw + 0.3, cap_style="flat") for k in side_stairs
               if any(stair_lines[k].intersects(outlines[oi]["g"]) for oi in oi_set)]
        if cut:
            deck = unary_union([shapely.difference(deck, unary_union(cut)), ways_only])
        deck = clean(shapely.simplify(deck, 0.05), 1.0)
        if deck.is_empty or not deck.intersects(win):
            continue
        if deck.geom_type == "MultiPolygon":
            # a deck is one outline: keep the piece under the axis, drop strays
            deck = max(deck.geoms, key=lambda p: shapely.intersection(axis, p).length + 1e-6 * p.area)
        L = axis.length
        name = None
        for oi in oi_set:
            name = name or outlines[oi]["tags"].get("name")
        if not name:
            for s in segs:
                name = name or name_by_way.get(s.id) or s.tags.get("bridge:name")
        if not name:
            for s in sorted(segs, key=lambda s: -s.rank):
                nm = s.tags.get("name", "")
                if any(x in nm.lower() for x in ("мост", "путепровод", "виадук", "эстакада")):
                    name = nm
                    break
        th = deck_thickness(L, kind, wt)
        if not wt:
            th = min(th, 1.4)
        if rise > 0:
            th = round(min(th, max(0.3, rise * 0.6)), 2)
        rec = {"id": len(bridges) + 1, "k": kind, "g": deck,
               "ax": [round(v, 2) for pt in axis.coords for v in pt[:2]],
               "L": round(L, 2), "rise": float(rise), "ramp": float(ramp), "th": th, "wt": 1 if wt else 0,
               "need": round(need, 2),
               "members": [[net[k].id, round(s0, 2), round(s1, 2)] for k, s0, s1 in intervals],
               "_iv": intervals}
        if name:
            rec["n"] = name
        bridges.append(rec)

    n_ramps = _side_ramps(net, node_ends, bridges, log)
    for b in bridges:
        b.pop("_iv", None)
    cache.save("bridges", bridges)
    n_wt = sum(b["wt"] for b in bridges)
    kinds: dict[str, int] = {}
    for b in bridges:
        kinds[b["k"]] = kinds.get(b["k"], 0) + 1
    log(f"  bridges: {len(bridges)} ({n_wt} over water, {len(bridges) - n_wt} dry; {kinds}); "
        f"{len(gap_ways)} gap ways joined into viaducts, {n_ext} approach extensions, {n_free} ways carried on "
        f"along the ramps to kerb level, {n_ramps} side ramps and stairs, {n_low} flyovers too short to reach "
        f"clearance at a plausible gradient (kept low); {len(side_stairs)} bridge-tagged stairs that leave a deck "
        f"sideways left out of it")


def _side_stairs(net: list[Seg], bidx: list[int], reach: float = 12.0, angle: float = 45.0) -> set[int]:
    """Bridge-tagged stairs that lead down from a deck sideways (indices into net).

    Stairs from a bridge down to the embankment or to a street passing under it are often tagged bridge=yes and
    lie inside the bridge's outline. As part of the deck they would follow its axis profile: their foot would hang
    at the deck's height. A `highway=steps` way whose direction differs by more than `angle` degrees from the
    longest other bridge way within `reach` metres (not stairs: the deck's carriageway or sidewalk rather than a
    landing between two flights) is left out of the deck: it gets a side ramp."""
    stairs = [k for k in bidx if net[k].tags.get("highway") == "steps"]
    others = [k for k in bidx if net[k].tags.get("highway") != "steps"]
    if not stairs or not others:
        return set()
    olines = [LineString(net[k].pts) for k in others]
    tree = shapely.STRtree(olines)
    out = set()
    for k in stairs:
        s = net[k]
        (x0, y0), (x1, y1) = s.pts[0], s.pts[-1]
        d = math.hypot(x1 - x0, y1 - y0)
        if d < 1.0:
            continue
        ln = LineString(s.pts)
        near = tree.query(ln, predicate="dwithin", distance=reach)
        if not len(near):
            continue
        j = max((int(q) for q in near), key=lambda q: olines[q].length)
        o = olines[j]
        m = o.interpolate(o.project(ln.interpolate(0.5, normalized=True)))
        so = o.project(m)
        p0, p1 = o.interpolate(max(0.0, so - 2.0)), o.interpolate(min(o.length, so + 2.0))
        a1 = math.atan2(p1.y - p0.y, p1.x - p0.x)
        a2 = math.atan2(y1 - y0, x1 - x0)
        dang = abs((a1 - a2 + math.pi / 2) % math.pi - math.pi / 2)
        if dang > math.radians(angle):
            out.add(k)
    return out


def _only_meets_at_nodes(a: LineString, b: LineString, sa: Seg, sb: Seg) -> bool:
    """True when every intersection point of two ways is a node they share (an at-grade connection)."""
    shared = set(sa.nd) & set(sb.nd)
    if not shared:
        return False
    pos = [sa.pts[i] for i, n in enumerate(sa.nd) if n in shared]
    hit = shapely.intersection(a, b)
    pts = [hit] if hit.geom_type == "Point" else [p for p in getattr(hit, "geoms", []) if p.geom_type == "Point"]
    if not pts:
        return False
    return all(min(math.hypot(p.x - x, p.y - y) for x, y in pos) < 0.3 for p in pts)


def _crossing_span(axis: LineString, net: list[Seg], ground: list[int], ground_lines: list, gtree, layer: float,
                   skip: set[int], member_nodes: dict[int, tuple[float, float]]) -> tuple[float, float]:
    """Distances along the axis of the first and last ground way passing under the bridge."""
    if gtree is None:
        return axis.length / 2, axis.length / 2
    ss = []
    for j in gtree.query(axis, predicate="crosses"):
        k = ground[int(j)]
        s = net[k]
        if k in skip or s.layer < 0 or (s.layer >= layer and layer > 0):
            continue
        hit = shapely.intersection(axis, ground_lines[int(j)])
        pts = [hit] if hit.geom_type == "Point" else [p for p in getattr(hit, "geoms", []) if p.geom_type == "Point"]
        shared = [member_nodes[n] for n in s.nd if n in member_nodes]
        for p in pts:
            if any(math.hypot(p.x - x, p.y - y) < 0.3 for x, y in shared):
                continue                # joined at grade
            ss.append((axis.project(p), s.hw))
    if not ss:
        return axis.length / 2, axis.length / 2
    return min(s - hw for s, hw in ss), max(s + hw for s, hw in ss)


def _chains(ks: list[int], net: list[Seg]) -> list[tuple[tuple[int, bool], tuple[int, bool]]]:
    """Group ways into end-to-end chains; return the two free ends ((way index, at_end), ...) of each chain."""
    ends: dict[int, list[tuple[int, bool]]] = defaultdict(list)
    for k in ks:
        ends[net[k].nd[0]].append((k, False))
        ends[net[k].nd[-1]].append((k, True))
    free = [(k, e) for node, lst in ends.items() if len(lst) == 1 for (k, e) in lst]
    nxt: dict[tuple[int, bool], tuple[int, bool]] = {}
    for node, lst in ends.items():
        if len(lst) == 2:
            nxt[lst[0]] = lst[1]
            nxt[lst[1]] = lst[0]
    out = []
    done = set()
    for start in free:
        if start in done:
            continue
        cur = start
        guard = 0
        while guard < 10000:
            guard += 1
            other = (cur[0], not cur[1])          # the far end of the same way
            if other in nxt:
                cur = nxt[other]                  # step into the next way through the shared node
            else:
                done.add(start)
                done.add(other)
                out.append((start, other))
                break
    return out


def _extend(net: list[Seg], node_ends: dict, k_end: int, at_end: bool, need: float, kind: str,
            stop_at_bridge: bool = False, max_turn: float = 50.0):
    """Walk outwards from a chain end along the straightest continuation for `need` metres.

    Stops at a dead end, at a turn sharper than `max_turn` degrees, at another bridge way or (roads) at a
    junction with another street.
    Returns (length gained, [(way index, s0, s1)], polyline points starting at the chain end, hit) where `hit`
    is the index of the bridge way that ended the walk (only reported with `stop_at_bridge`, and then the
    pieces are whole ways: the gap between two bridges).
    """
    pieces: list[tuple[int, float, float]] = []
    seg = net[k_end]
    node = seg.nd[-1] if at_end else seg.nd[0]
    pts: list[tuple[float, float]] = [seg.pts[-1] if at_end else seg.pts[0]]
    out_dir = _dir_at(seg, at_end)
    got = 0.0
    prev = k_end
    visited = {k_end}
    while got < need:
        best = None
        n_streets = 0
        for (k, e) in node_ends.get(node, ()):
            s = net[k]
            if k == prev:
                continue
            if s.fam == "road" and s.r["k"] not in ("service", "track"):
                n_streets += 1
            if k in visited or _fam_group(s.fam) != kind or s.tunnel:
                continue
            d = _dir_at(s, e)                    # direction pointing out of s at this node, i.e. back at us
            cos = -(d[0] * out_dir[0] + d[1] * out_dir[1])
            if cos > math.cos(math.radians(max_turn)) and (best is None or cos > best[0]):
                best = (cos, k, e)
        if best is None:
            break
        _, k, e = best
        s = net[k]
        if s.bridge:
            return got, pieces, pts, (k if stop_at_bridge else None)
        if kind == "road" and n_streets >= 2 and got > 0:
            break                                # a real junction: the ramp must be down by here
        take = s.length if stop_at_bridge else min(s.length, need - got)
        if e:        # we enter at the END of s and walk towards its start
            s0, s1 = s.length - take, s.length
            sub = line_substring(s.pts, s0, s1)
            sub.reverse()
        else:
            s0, s1 = 0.0, take
            sub = line_substring(s.pts, s0, s1)
        if len(sub) < 2:
            break
        pieces.append((k, s0, s1))
        pts.extend(sub[1:])
        got += take
        visited.add(k)
        if take < s.length - 1e-6:
            break
        prev = k
        node = s.nd[0] if e else s.nd[-1]
        out_dir = _dir_at(s, not e)
    return got, pieces, pts, None


def _merge_intervals(intervals: list[tuple[int, float, float]]) -> list[tuple[int, float, float]]:
    """Union of the stretches of each way (several walks may claim the same approach way), in first-seen order."""
    by: dict[int, list[list[float]]] = {}
    for k, s0, s1 in intervals:
        by.setdefault(k, []).append([s0, s1])
    out = []
    for k, lst in by.items():
        lst.sort()
        cur = list(lst[0])
        for a, b in lst[1:]:
            if a <= cur[1] + 0.01:
                cur[1] = max(cur[1], b)
            else:
                out.append((k, cur[0], cur[1]))
                cur = [a, b]
        out.append((k, cur[0], cur[1]))
    return out


def _free_ends(net: list[Seg], intervals: list[tuple[int, float, float]]) -> list[tuple[int, float, int]]:
    """Ends of the bridge's way stretches that no other stretch of the bridge continues.

    Returns [(way index, s, sign)]: `s` metres along the way, `sign` +1 when leaving the stretch means moving
    forward along the way, -1 backward."""
    by_way: dict[int, list[tuple[float, float]]] = defaultdict(list)
    at_node: dict[int, int] = defaultdict(int)
    for k, s0, s1 in intervals:
        seg = net[k]
        by_way[k].append((s0, s1))
        if s0 <= 0.05:
            at_node[seg.nd[0]] += 1
        if s1 >= seg.length - 0.05:
            at_node[seg.nd[-1]] += 1
    out = []
    for k, s0, s1 in intervals:
        seg = net[k]
        for s, sign in ((s0, -1), (s1, 1)):
            on_node = s <= 0.05 if sign < 0 else s >= seg.length - 0.05
            if on_node:
                if at_node[seg.nd[0] if sign < 0 else seg.nd[-1]] >= 2:
                    continue
            elif any((a, b) != (s0, s1) and a - 0.05 <= s <= b + 0.05 for a, b in by_way[k]):
                continue
            out.append((k, s, sign))
    return out


def _axis_out(axis: LineString, at_start: bool) -> tuple[float, float]:
    """Unit direction pointing out of the axis at its start or end."""
    L = axis.length
    a = axis.interpolate(0.0 if at_start else L)
    b = axis.interpolate(min(5.0, L / 2) if at_start else max(0.0, L - 5.0))
    d = math.hypot(a.x - b.x, a.y - b.y) or 1.0
    return (a.x - b.x) / d, (a.y - b.y) / d


def _extend_free_ends(net: list[Seg], node_ends: dict, intervals: list[tuple[int, float, float]], axis: LineString,
                      rise: float, ramp: float, curb: float = 0.15) -> list[tuple[LineString, float]]:
    """Carry every way that ends on the deck above kerb level on along its continuation to the end of the axis.

    The profile of a deck is a function of the position along its axis. When the axis was extended along one
    carriageway, the parallel carriageway, the tram tracks and the sidewalks of the same bridge used to stop
    where their bridge tag stops, high up on the ramp, and their ground continuation started at kerb level: a
    vertical step of up to 6 m. Each such free end is walked on (the rest of its way, then the straightest
    continuation of the same family) until its projection reaches the end of the axis. Ends that leave the deck
    sideways (stairs, slip roads) are left alone: the axis profile cannot describe them.

    Appends the walked stretches to `intervals`; returns [(line, half width)] for the deck polygon.
    """
    L = axis.length
    ax = [(float(x), float(y)) for x, y, *_ in axis.coords]
    outs = (_axis_out(axis, True), _axis_out(axis, False))
    found = []
    for k, s, sign in _free_ends(net, intervals):
        seg = net[k]
        (x, y), d = point_at(seg.pts, s)
        if deck_height(ax, L, rise, ramp, x, y, curb) - curb <= END_STEP:
            continue
        s_ax = axis.project(Point(x, y))
        start_side = s_ax < L / 2
        need = 1.3 * (s_ax if start_side else L - s_ax) + 2.0       # ways curve: walk a little further
        ox, oy = outs[0] if start_side else outs[1]
        if d[0] * sign * ox + d[1] * sign * oy < 0.4:
            continue
        pieces: list[tuple[int, float, float]] = []
        pts = [(x, y)]
        got = 0.0
        if sign > 0:
            s1 = min(seg.length, s + need)
            if s1 - s > 0.05:
                pieces.append((k, s, s1))
                pts += line_substring(seg.pts, s, s1)[1:]
                got = s1 - s
            reached = s1 >= seg.length - 1e-6
        else:
            s0 = max(0.0, s - need)
            if s - s0 > 0.05:
                pieces.append((k, s0, s))
                sub = line_substring(seg.pts, s0, s)
                sub.reverse()
                pts += sub[1:]
                got = s - s0
            reached = s0 <= 1e-6
        if got < need and reached:
            g2, p2, pts2, _ = _extend(net, node_ends, k, sign > 0, need - got, _fam_group(seg.fam))
            pieces += p2
            pts += pts2[1:]
        if not pieces or len(pts) < 2:
            continue
        intervals.extend(pieces)
        found.append((LineString(pts), max(net[p[0]].hw for p in pieces)))
    return found


#: steepest mean gradient of a side ramp by what it carries (stairs are steep; the smoothstep profile is 1.5 times
#: steeper at its middle than on average)
RAMP_SLOPE = {"steps": 0.45, "foot": 0.10, "road": 0.08, "tram": 0.05, "rail": 0.03}
RAMP_MAX = 260.0


def ax_of(b: dict) -> list[tuple[float, float]]:
    """The axis of a bridge record as a list of (e, n) points."""
    return [(b["ax"][q], b["ax"][q + 1]) for q in range(0, len(b["ax"]), 2)]


def _inside_length(line: LineString, area) -> float:
    """Distance along `line` from its start to the point where it first leaves `area` (0 when it starts
    outside, the line's length when it never leaves)."""
    if not area.contains(Point(line.coords[0])):
        return 0.0
    outside = shapely.difference(line, area)
    if outside.is_empty:
        return line.length
    parts = getattr(outside, "geoms", [outside])
    return min(line.project(Point(p.coords[0])) for p in parts if not p.is_empty)


def _ramp_family(seg: Seg) -> str:
    if seg.fam == "foot":
        return "steps" if seg.tags.get("highway") == "steps" else "foot"
    return seg.fam if seg.fam in ("road", "tram", "rail") else "foot"


def _side_ramps(net: list[Seg], node_ends: dict, bridges: list[dict], log=print) -> int:
    """Give every way that leaves a raised deck sideways a ramp down to kerb level: a bridge of its own.

    A slip road, a staircase or a diverging track that meets a deck where the deck stands more than END_STEP
    above kerb level (a node of the deck's ways) cannot follow the deck's axis profile. It gets its own
    BridgePiece whose deck is the way buffered by its width, from the point E where the way leaves the main deck
    (the meeting node J itself usually lies on the deck's axis) down along the way (and its straightest
    continuation) to the point G where a ramp of the family's gradient reaches kerb level. The profile function
    of docs/data-format.md is symmetric, so the ramp's axis runs from a point M beyond E (as far from E as G is,
    straight on over the main deck) through E to G, with `ramp` 0.5: the profile peaks at E at the height of the
    main deck there and falls to kerb level at G. The ramp's members start at J, its deck polygon at E.
    Appends to `bridges`; returns the number of ramps.
    """
    node_ways: dict[int, list[tuple[int, int]]] = defaultdict(list)
    for k, s in enumerate(net):
        for idx, nid in enumerate(s.nd):
            node_ways[nid].append((k, idx))
    claimed: dict[int, list[tuple[float, float]]] = defaultdict(list)
    for b in bridges:
        for k, s0, s1 in b["_iv"]:
            claimed[k].append((s0, s1))

    def on_a_deck(k: int, s: float, sign: int) -> bool:
        """Is the way already on a deck just beyond position s in direction sign?"""
        probe = s + sign * 0.3
        return any(a - 0.01 <= probe <= b + 0.01 for a, b in claimed.get(k, ()))

    n = 0
    n_on_deck = 0
    n_edge = 0
    # two rounds: a way put on a deck in the first round may itself lead off the deck sideways
    for _round in range(2):
        # the raised nodes of every deck: a way that runs from one of them to another lies on the deck
        deck_nodes: dict[int, int] = {}
        starts = []           # (bridge, way index, s, sign, (jx, jy), H above kerb level)
        for bi, b in enumerate(bridges):
            if b["rise"] <= END_STEP:
                continue
            ax = [(b["ax"][q], b["ax"][q + 1]) for q in range(0, len(b["ax"]), 2)]
            for k, s0, s1 in b["_iv"]:
                seg = net[k]
                for idx, nid in enumerate(seg.nd):
                    if nid in deck_nodes or not (s0 - 0.05 <= seg.cum[idx] <= s1 + 0.05):
                        continue
                    jx, jy = seg.pts[idx]
                    H = deck_height(ax, b["L"], b["rise"], b["ramp"], jx, jy) - 0.15
                    if H <= END_STEP:
                        continue
                    deck_nodes[nid] = bi
                    for kw, iw in node_ways.get(nid, ()):
                        for sign in (1, -1):
                            if not ((sign > 0 and iw == len(net[kw].nd) - 1) or (sign < 0 and iw == 0)):
                                starts.append((bi, kw, net[kw].cum[iw], sign, (jx, jy), H, iw))
            # stretches that end on the deck between nodes (an extension stopped there): carry them on as ramps
            for k, s, sign in _free_ends(net, b["_iv"]):
                (jx, jy), _ = point_at(net[k].pts, s)
                H = deck_height(ax, b["L"], b["rise"], b["ramp"], jx, jy) - 0.15
                if H > END_STEP:
                    starts.append((bi, k, s, sign, (jx, jy), H, None))
        for bi, kw, sJ, sign, (jx, jy), H, iw in starts:
            b = bridges[bi]
            deck = b["g"]
            w = net[kw]
            if w.tunnel or w.tags.get("highway") in ("construction", "proposed"):
                continue
            if on_a_deck(kw, sJ, sign):
                continue
            stairs = w.tags.get("highway") == "steps"     # stairs never lie flat on a deck: they get a ramp
            if iw is not None and not stairs:
                # the way reaches another raised node of a deck before it ends: it lies on the deck
                q = iw + sign
                hit = None
                while 0 <= q < len(w.nd):
                    if w.nd[q] in deck_nodes:
                        hit = q
                        break
                    q += sign
                if hit is not None:
                    a, c = sorted((sJ, w.cum[hit]))
                    b["_iv"].append((kw, a, c))
                    b["members"].append([w.id, round(a, 2), round(c, 2)])
                    claimed[kw].append((a, c))
                    sub = LineString(line_substring(w.pts, a, c))
                    b["g"] = polygonal(unary_union([b["g"], shapely.buffer(sub, w.hw + 0.3, cap_style="flat")]))
                    if b["g"].geom_type == "MultiPolygon":
                        b["g"] = max(b["g"].geoms, key=lambda p: p.area)
                    n_on_deck += 1
                    continue
            a, c = (sJ, w.length) if sign > 0 else (0.0, sJ)
            if c - a <= 0.05:
                continue
            rest = line_substring(w.pts, a, c)
            if sign < 0:
                rest.reverse()                    # from J outwards
            rest = LineString(rest)
            if not stairs and shapely.buffer(deck, 0.5).contains(rest):
                # a crossing or a sidewalk on the deck itself that is not tagged as a bridge: it lies
                # on the deck, so it is carried by it
                b["_iv"].append((kw, a, c))
                b["members"].append([w.id, round(a, 2), round(c, 2)])
                claimed[kw].append((a, c))
                n_on_deck += 1
                continue
            # the way first crosses the main deck from the node J to the deck's edge E (half the carriageway, a
            # sidewalk): that stretch lies on the main deck, and the ramp starts at E at the main deck's height there
            d_in = _inside_length(rest, shapely.buffer(deck, 0.01))
            sE = sJ + sign * d_in
            if d_in > 0.01:
                lo, hi = (sJ, sE) if sign > 0 else (sE, sJ)
                b["_iv"].append((kw, lo, hi))
                b["members"].append([w.id, round(lo, 2), round(hi, 2)])
                claimed[kw].append((lo, hi))
                n_edge += 1
                if c - a - d_in < 1.0:
                    continue
                ex, ey = rest.interpolate(d_in).coords[0]
                H = deck_height(ax_of(b), b["L"], b["rise"], b["ramp"], ex, ey) - 0.15
                if H <= END_STEP:
                    continue      # the deck is low enough where the way leaves it
            fam = _ramp_family(w)
            want = min(RAMP_MAX, 1.5 * H / RAMP_SLOPE[fam])
            # stairs and paths turn at landings and at their foot: their ramp may follow them round corners
            pieces, pts = _walk_from(net, node_ends, kw, sE, sign, want,
                                     max_turn=110.0 if fam in ("steps", "foot") else 50.0)
            # the walk stops where another deck or ramp already carries the way (two ramps walking one path
            # towards each other from both ends)
            for q, (kk, a2, c2) in enumerate(pieces):
                if any(min(c2, y) - max(a2, x) > 0.05 for x, y in claimed.get(kk, ())):
                    keep = sum(c3 - a3 for _, a3, c3 in pieces[:q])
                    pieces = pieces[:q]
                    pts = line_substring(pts, 0.0, keep) if keep > 0.05 else pts[:1]
                    break
            if not pieces:
                continue
            line = LineString(pts)
            Lw = line.length
            if Lw < 1.0:
                continue
            # a way mapped too short for the height: as steep as a deck may be (75 % at the steepest point, 120 %
            # for stairs: 80 % on average, about 39 degrees); the rest stays a step at E
            limit = (0.4 if fam == "steps" else 0.25) * round(2.0 * Lw, 2)
            H = min(H, limit)
            if H <= END_STEP:
                continue
            (x0, y0), (x1, y1) = pts[0], pts[1]
            d = math.hypot(x1 - x0, y1 - y0) or 1.0
            mx, my = x0 - (x1 - x0) / d * Lw, y0 - (y1 - y0) / d * Lw
            axis = LineString([(mx, my)] + pts)
            hw = max(net[p[0]].hw for p in pieces)
            extra = 0.6 if fam == "road" else 0.3
            poly = shapely.buffer(line, hw + extra, cap_style="flat", join_style="round", quad_segs=3)
            poly = clean(shapely.difference(poly, shapely.buffer(deck, 0.01)), 1.0)
            if poly.is_empty:
                continue
            if poly.geom_type == "MultiPolygon":
                poly = max(poly.geoms, key=lambda p: shapely.intersection(line, p).length + 1e-6 * p.area)
            for kk, a, c in pieces:
                claimed[kk].append((a, c))
            kind = "road" if fam == "road" else ("rail" if fam in ("rail", "tram") else "foot")
            rec = {"id": len(bridges) + 1, "k": kind, "g": poly,
                   "ax": [round(v, 2) for pt in axis.coords for v in pt[:2]],
                   # (rounded up, a ramp at the limit would be steeper than allowed)
                   "L": round(axis.length, 2), "rise": round(H, 2) if round(H, 2) <= limit else math.floor(limit * 100) / 100,
                   "ramp": 0.5,
                   "th": round(min(0.8, max(0.3, H * 0.15)), 2), "wt": 0, "need": 0.0, "ramp_of": b.get("ramp_of", b["id"]),
                   "members": [[net[kk].id, round(a, 2), round(c, 2)] for kk, a, c in pieces],
                   # a way may branch off the ramp itself (a slip road's own junction): the next round sees it
                   "_iv": list(pieces)}
            if b.get("n"):
                rec["n"] = b["n"]
            bridges.append(rec)
            n += 1
    log(f"  {n_on_deck} unbridged way stretches between raised deck nodes put on their deck, {n_edge} stretches "
        f"from a deck node to the deck's edge")
    return n


def _walk_from(net: list[Seg], node_ends: dict, k: int, s: float, sign: int, need: float,
               max_turn: float = 50.0):
    """Walk `need` metres from position `s` of way `k` in direction `sign` (+1 forward), then on along the
    straightest continuation of the same family. Returns ([(way index, s0, s1)], polyline points)."""
    seg = net[k]
    (x, y), _ = point_at(seg.pts, s)
    pts = [(x, y)]
    pieces: list[tuple[int, float, float]] = []
    if sign > 0:
        s1 = min(seg.length, s + need)
        if s1 - s > 0.05:
            pieces.append((k, s, s1))
            pts += line_substring(seg.pts, s, s1)[1:]
        got, reached = s1 - s, s1 >= seg.length - 1e-6
    else:
        s0 = max(0.0, s - need)
        if s - s0 > 0.05:
            pieces.append((k, s0, s))
            sub = line_substring(seg.pts, s0, s)
            sub.reverse()
            pts += sub[1:]
        got, reached = s - s0, s0 <= 1e-6
    if got < need and reached and pieces:
        g2, p2, pts2, _ = _extend(net, node_ends, k, sign > 0, need - got, _fam_group(seg.fam),
                                  max_turn=max_turn)
        pieces += p2
        pts += pts2[1:]
    return pieces, pts
