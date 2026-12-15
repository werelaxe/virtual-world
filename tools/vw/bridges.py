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
from .geom import clean, line_substring, pairs, polygonal, smoothstep
from .roads import Seg, load_network
from .store import Cache

ROAD_CLEAR = 5.3        # deck surface above a road it crosses (clearance + structure)
RAIL_CLEAR = 6.2
FOOT_CLEAR = 3.0
LAYER_STEP = 5.5        # extra height per layer above 1
MAX_SLOPE = {"road": 0.07, "rail": 0.04, "tram": 0.06, "foot": 0.35}
HARD_SLOPE = {"road": 0.12, "rail": 0.07, "tram": 0.09, "foot": 0.7}   # never steeper; the rise gives way instead
MAX_EXTENSION = {"road": 140.0, "rail": 220.0, "tram": 120.0, "foot": 0.0}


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
    net = [s for s in load_network(ways) if not s.tunnel and s.length > 0.2
           and s.tags.get("highway") not in ("construction", "proposed")]
    water_union = unary_union([w["g"] for w in water]) if water else shapely.Polygon()
    shapely.prepare(water_union)

    bidx = [k for k, s in enumerate(net) if s.bridge]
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
        for oi in oi_set:
            parts.append(outlines[oi]["g"])
        deck = unary_union(parts)
        deck = shapely.buffer(shapely.buffer(deck, 1.6, join_style="mitre", mitre_limit=2.0), -1.6,
                              join_style="mitre", mitre_limit=2.0)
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
               "members": [[net[k].id, round(s0, 2), round(s1, 2)] for k, s0, s1 in intervals]}
        if name:
            rec["n"] = name
        bridges.append(rec)

    cache.save("bridges", bridges)
    n_wt = sum(b["wt"] for b in bridges)
    kinds: dict[str, int] = {}
    for b in bridges:
        kinds[b["k"]] = kinds.get(b["k"], 0) + 1
    log(f"  bridges: {len(bridges)} ({n_wt} over water, {len(bridges) - n_wt} dry; {kinds}); "
        f"{len(gap_ways)} gap ways joined into viaducts, {n_ext} approach extensions, "
        f"{n_low} flyovers too short to reach clearance at a plausible gradient (kept low)")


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
            stop_at_bridge: bool = False):
    """Walk outwards from a chain end along the straightest continuation for `need` metres.

    Stops at a dead end, at a sharp turn, at another bridge way or (roads) at a junction with another street.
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
            if cos > math.cos(math.radians(50)) and (best is None or cos > best[0]):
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
