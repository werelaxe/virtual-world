"""Carving of building passages (`tunnel=building_passage`), called by stage `buildings`.

docs/data-format.md: a building with a passage is split into a lower part with the passage corridor removed
(from the ground to the passage height) and an upper part above it, and the outline gets `hp`. A building that
already has Simple 3D Buildings parts keeps them: every part the corridor runs through at ground level is split
the same way. Carved parts carry `tn` (1 lower, 2 upper), the walls of the corridor get the PASSAGE wall flag,
and the outline lists the mouths of its passages in `ao`.

The corridor is the passage way buffered by half of its width plus a small clearance, with flat ends pushed
just beyond the wall so that it cuts cleanly through it.
"""
from __future__ import annotations

import math
from collections import Counter, defaultdict

import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from .geom import GRID, polygonal, polygons, thinner_than
from .roads import Seg
from .wallflags import PASSAGE

DEFAULT_HEIGHT = 4.0     # m, passage height when the storey height gives no better value
MIN_HEIGHT = 2.4         # a passage lower than this is not carved
MIN_ABOVE = 0.8          # m of building that must remain above the passage
MIN_LOWER = 1.0                 # m: a lower half thinner than this (volume starting above the ground) is not cut
CLEARANCE = {"road": 0.2, "foot": 0.1}      # added to half of the way width on each side
MIN_HALF = {"road": 1.25, "foot": 1.0}
MAX_HALF = 5.0
END_PUSH = 0.6           # the corridor ends this far beyond the passage way's ends
REACH = 4.0              # an end inside the building is prolonged up to this far to reach the outline
MIN_INSIDE = 1.5         # m of passage way inside a footprint for it to count
MIN_CUT = 2.0            # m² the corridor must remove
MIN_LEFT = 0.12          # share of the footprint that must remain at ground level
MOUTH_DEPTH = 0.6        # m: depth of the strip behind a mouth that must be at least half open
#: volumes that are open underneath anyway
CANOPIES = {"roof", "carport", "canopy", "porch", "balcony", "bridge", "tent"}


def passage_height(top: float, levels: int, tagged: float | None = None) -> float | None:
    """Height of the passage ceiling for a volume whose walls end at `top` and that has `levels` storeys.

    One storey of the building when that is a plausible arch height (3.0 to 4.5 m), else about 4 m; a tagged
    `maxheight` wins. Never closer than MIN_ABOVE to the top of the walls. None: too low to carve.
    """
    if tagged is not None and 1.8 <= tagged <= 8.0:
        ph = min(6.0, max(2.6, tagged + 0.3))
    elif levels >= 2:
        ph = min(4.5, max(3.0, top / levels))
    else:
        ph = DEFAULT_HEIGHT
    ph = min(ph, top - MIN_ABOVE)
    return round(ph, 2) if ph >= MIN_HEIGHT else None


def _extended(line: LineString, footprint: Polygon) -> LineString:
    """The passage centre line pushed END_PUSH beyond both ends; an end that stops inside the footprint within
    REACH of the outline is prolonged through the wall first."""
    pts = [(float(x), float(y)) for x, y in line.coords]
    for end in (0, -1):
        a = pts[0] if end == 0 else pts[-1]
        b = pts[1] if end == 0 else pts[-2]
        d = math.hypot(a[0] - b[0], a[1] - b[1])
        if d < 1e-6:
            continue
        ux, uy = (a[0] - b[0]) / d, (a[1] - b[1]) / d
        push = END_PUSH
        if footprint.contains(Point(a)):
            ray = LineString([a, (a[0] + ux * REACH, a[1] + uy * REACH)])
            out = shapely.difference(ray, footprint)
            if not out.is_empty:
                push = Point(a).distance(out) + END_PUSH
        p = (a[0] + ux * push, a[1] + uy * push)
        if end == 0:
            pts.insert(0, p)
        else:
            pts.append(p)
    return LineString(pts)


def find_corridors(net: list[Seg], B: list[dict], log=print) -> tuple[dict[int, list], Counter]:
    """building index -> [(corridor polygon, tagged max height or None)] for every passage way."""
    from .tags import parse_length
    st: Counter = Counter()
    tree = shapely.STRtree([b["g"] for b in B]) if B else None
    out: dict[int, list] = defaultdict(list)
    for seg in net:
        if not seg.passage or seg.fam not in ("road", "foot") or len(seg.pts) < 2:
            continue
        st["passage ways"] += 1
        line = LineString(seg.pts)
        if tree is None or line.length < 0.5:
            st["ways without a building"] += 1
            continue
        hw = min(MAX_HALF, max(MIN_HALF[seg.fam], seg.hw + CLEARANCE[seg.fam]))
        tagged = parse_length(seg.tags.get("maxheight"))
        hit = False
        for bi in tree.query(line, predicate="intersects"):
            g = B[int(bi)]["g"]
            if shapely.intersection(line, g).length < min(MIN_INSIDE, 0.6 * line.length):
                continue
            ext = _extended(line, g)
            cor = shapely.buffer(ext, hw, cap_style="flat", join_style="mitre", mitre_limit=2.0)
            if cor.is_empty:
                continue
            out[int(bi)].append((cor, tagged))
            hit = True
        if not hit:
            st["ways without a building"] += 1
    return out, st


def _pieces(geom) -> list[Polygon]:
    """Polygons worth keeping as a wall-bearing volume: at least 1 m² and thicker than 0.5 m somewhere."""
    return [p for p in polygons(geom) if p.area >= 1.0 and not thinner_than(p, 0.5)]


def carve(B: list[dict], P: list[dict], children: dict[int, list[int]], net: list[Seg], thin, log=print) -> Counter:
    """Split volumes along passage corridors. Mutates B (hp, `carve`), P (appends parts, marks replaced ones
    with "drop") and `children`. `thin(poly, vol)` says whether a volume is too small for windows.

    Every new part carries "tn" (1 lower, 2 upper) and "cor" (the corridor polygon; used for the wall flags);
    an upper part also "mh0", the min height of the volume it was cut from.
    """
    corridors, st = find_corridors(net, B, log)
    for bi in sorted(corridors):
        b = B[bi]
        st["buildings with a passage"] += 1
        if b["k"] in CANOPIES or b["tags"].get("building") in CANOPIES:
            st["skipped: canopy or roof"] += 1
            continue
        cors = corridors[bi]
        C = unary_union([c for c, _ in cors])
        tagged = [t for _, t in cors if t is not None]
        bv = b["vol"]
        ph = passage_height(bv["h"] - bv["rh"], bv["lv"], min(tagged) if tagged else None)
        if ph is None:
            st["skipped: building too low"] += 1
            continue
        kids = children.get(bi)
        new: list[dict] = []
        zones: list[tuple] = []          # (footprint of a carved volume, its passage height): the mouth heights
        if not kids:
            if bv["mh"] >= MIN_HEIGHT:
                st["skipped: the building already starts above the passage"] += 1
                continue
            if ph - bv["mh"] < MIN_LOWER:
                st["skipped: building too low"] += 1
                continue
            lower = _pieces(shapely.difference(b["g"], C, grid_size=GRID))
            left = sum(p.area for p in lower)
            if b["g"].area - left < MIN_CUT:
                st["skipped: corridor barely touches"] += 1
                continue
            if left < MIN_LEFT * b["g"].area:
                # the whole building stands over the passage (a gate house, a gallery between two houses):
                # nothing reaches the ground, only the upper volume remains
                lower = []
                st["carved buildings standing wholly over a passage (upper part only)"] += 1
            base = {"id": b["id"], "tags": b["tags"], "parent": bi, "k": b["k"], "tag": b["tag"], "era": b["era"],
                    "common": {k: v for k, v in b["common"].items() if k in ("c", "rc", "m", "rm")}}
            mh0 = bv["mh"]
            for piece in lower:
                vol = {"h": ph, "mh": mh0, "lv": 1, "rs": "flat", "rh": 0.0}
                new.append({**base, "g": piece, "vol": vol, "tn": 1, "cor": C, "nw": b["solid"] or thin(piece, vol)})
            vol = {"h": bv["h"], "mh": ph, "lv": max(1, bv["lv"] - 1), "rs": bv["rs"], "rh": bv["rh"]}
            new.append({**base, "g": b["g"], "vol": vol, "tn": 2, "mh0": mh0, "nw": b["solid"] or thin(b["g"], vol)})
            b["hp"] = 1
            children[bi] = list(range(len(P), len(P) + len(new)))
            P.extend(new)
            st["carved buildings"] += 1
        else:
            done = 0
            for pi in list(kids):
                v = P[pi]
                vv = v["vol"]
                top = vv["h"] - vv["rh"]
                if shapely.intersection(v["g"], C).area < 1.0:
                    continue
                if vv["mh"] >= min(ph - 0.05, MIN_HEIGHT):
                    continue                    # the part starts above the passage: nothing to cut
                if v["k"] in CANOPIES or v["tags"].get("building:part") in CANOPIES:
                    st["parts left alone: canopy or roof"] += 1
                    continue
                pv = min(ph, top - MIN_ABOVE)
                if pv < MIN_HEIGHT or pv - vv["mh"] < MIN_LOWER:
                    st["parts left alone: too low"] += 1
                    continue
                pv = round(pv, 2)
                lower = _pieces(shapely.difference(v["g"], C, grid_size=GRID))
                if v["g"].area - sum(p.area for p in lower) < 1.0:
                    continue
                base = {key: v[key] for key in ("id", "tags", "parent", "k", "tag", "era", "common")}
                if v.get("remainder"):
                    base["remainder"] = True
                solid = bool(v.get("nw")) and not thin(v["g"], vv)      # solid by its tags, not by its size
                for piece in lower:
                    vol = {"h": pv, "mh": vv["mh"], "lv": 1, "rs": "flat", "rh": 0.0}
                    new.append({**base, "g": piece, "vol": vol, "tn": 1, "cor": C, "nw": solid or thin(piece, vol)})
                vol = {"h": vv["h"], "mh": pv, "lv": max(1, vv["lv"] - 1), "rs": vv["rs"], "rh": vv["rh"]}
                new.append({**base, "g": v["g"], "vol": vol, "tn": 2, "mh0": vv["mh"], "nw": solid or thin(v["g"], vol)})
                zones.append((v["g"], pv))
                v["drop"] = True
                done += 1
            if not done:
                st["skipped: no part to cut"] += 1
                continue
            # parts that still stand on the ground where the corridor runs (too low to carve, canopies excepted):
            # a mouth in front of them opens into a wall
            solid = [P[pi]["g"] for pi in kids if not P[pi].get("drop") and P[pi]["vol"]["mh"] < MIN_HEIGHT
                     and P[pi]["k"] not in CANOPIES and P[pi]["tags"].get("building:part") not in CANOPIES
                     and P[pi]["g"].intersects(C)]
            children[bi] = [pi for pi in kids if not P[pi].get("drop")] + list(range(len(P), len(P) + len(new)))
            P.extend(new)
            st["carved buildings"] += 1
            st["carved buildings that had parts"] += 1
            if solid:
                b["carve"] = (C, ph, zones, unary_union(solid))
                st["lower parts"] += sum(1 for x in new if x["tn"] == 1)
                st["upper parts"] += sum(1 for x in new if x["tn"] == 2)
                continue
        b["carve"] = (C, ph, zones)
        st["lower parts"] += sum(1 for x in new if x["tn"] == 1)
        st["upper parts"] += sum(1 for x in new if x["tn"] == 2)
    return st


def mark_passage_walls(part: dict) -> int:
    """Set the PASSAGE flag (and only it) on the edges of a lower part that are walls of its corridor.

    `part` has "rings" (the baked rings in metres: outer counter-clockwise, holes clockwise), "wf" and "cor".
    An edge is a corridor wall when the point 0.2 m outside its middle lies in the corridor.
    """
    cor = part["cor"]
    n = 0
    for ring, flags in zip(part["rings"], part["wf"]):
        m = len(ring)
        for k in range(m):
            ax, ay = ring[k]
            bx, by = ring[(k + 1) % m]
            dx, dy = bx - ax, by - ay
            ln = math.hypot(dx, dy)
            if ln < 0.3:
                continue
            ox, oy = dy / ln, -dx / ln               # outward: to the right of the edge
            if cor.contains(Point((ax + bx) / 2 + ox * 0.2, (ay + by) / 2 + oy * 0.2)):
                flags[k] = PASSAGE
                n += 1
    return n


def arch_openings(rings: list[np.ndarray], cor, ph: float, zones: list | None = None, solid=None) -> list[list[int]]:
    """Where the corridor crosses the outline: [[ring, edge, c0, c1, h]], centimetres along the edge from its
    first vertex and the passage height in centimetres. Openings narrower than 0.8 m are left out, and so are
    openings with a wall behind them: less than half of the strip `MOUTH_DEPTH` deep inside the outline behind
    the opening is open corridor (the corridor only grazes the wall at a corner, or `solid`, the parts that
    still stand on the ground there, fills it).

    `zones`: [(footprint, passage height)] of the carved parts of a building that has parts; a mouth gets the
    lowest height of the carved parts it opens into (a low wing may hold the passage lower than `ph`), or of the
    nearest one within 5 m when the parts stop short of the outline."""
    out = []
    zones = zones or []
    fp = Polygon(rings[0], [r for r in rings[1:]]) if rings else None
    if fp is not None and not fp.is_valid:
        fp = shapely.make_valid(fp)
    opening = shapely.difference(cor, solid) if solid is not None else cor
    shapely.prepare(cor)
    shapely.prepare(opening)
    for ri, ring in enumerate(rings):
        m = len(ring)
        for k in range(m):
            ax, ay = float(ring[k][0]), float(ring[k][1])
            bx, by = float(ring[(k + 1) % m][0]), float(ring[(k + 1) % m][1])
            ln = math.hypot(bx - ax, by - ay)
            if ln < 0.8:
                continue
            seg = LineString([(ax, ay), (bx, by)])
            if not cor.intersects(seg):
                continue
            inter = shapely.intersection(seg, cor)
            lines = [inter] if inter.geom_type == "LineString" else [g for g in getattr(inter, "geoms", ()) if g.geom_type == "LineString"]
            for l in lines:
                if l.length < 0.8:
                    continue
                ts = sorted(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ln for x, y in (l.coords[0], l.coords[-1]))
                c0, c1 = int(round(max(0.0, ts[0]) * 100)), int(round(min(ln, ts[1]) * 100))
                if c1 - c0 >= 80 and fp is not None:
                    behind = shapely.intersection(l.buffer(MOUTH_DEPTH, cap_style="flat"), fp)
                    if behind.area > 1e-6 and shapely.intersection(behind, opening).area < 0.5 * behind.area:
                        continue
                if c1 - c0 >= 80:
                    h = ph
                    if zones:
                        mid = l.interpolate(0.5, normalized=True)
                        hs = [pv for g, pv in zones if g.distance(mid) < 0.5]
                        if not hs:
                            # parts drawn a little inside the outline: the nearest carved part within 5 m
                            d, pv = min((g.distance(mid), pv) for g, pv in zones)
                            hs = [pv] if d < 5.0 else []
                        if hs:
                            h = min(hs)
                    out.append([ri, k, c0, c1, int(round(h * 100))])
    return out
