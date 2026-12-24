"""Stage `streets`: how wide the carriageways really are and where cars stand at their kerbs.

`roads.resolve_way` guesses a width from the lanes, `widths.fit_widths` takes it back where a mapped pavement lies in
it. This stage looks at the other side of the same question: where the pavements are mapped well outside of the guess,
the strip between the two is the part of the carriageway nobody counted as a lane, the one with the parked cars
(Rubinshteyna, Zhukovskogo: one lane on the map, 9 m of asphalt in the street). The guess grows out to the pavements,
as far as lanes and two rows of cars need, and never over a lawn, a square, a car park, water or a wall.

With the width settled the stage decides the parking rows of every street once, for the drawn markings, the lanes of
the navigation graph and the parked cars alike (`pk` of a Way and of a nav edge, docs/data-format.md).

Cache layer written: `streets` {"<way id>": [w, w0 | None, pk]} for the ways whose width was changed or decided on;
`roads.load_network(ways, streets)` applies it.
"""
from __future__ import annotations

import math
import re
import time
from collections import Counter

import numpy as np
import shapely
from shapely.geometry import LineString

from .config import City
from .roads import Seg, load_network
from .store import Cache

# ---- widths
#: sampling step along a street and the reach of the look to either side of the axis, metres
STEP = 7.0
REACH = 11.0
#: classes whose guessed width may grow
WIDEN = {"primary", "secondary", "tertiary", "unclassified", "residential"}
#: half of the pavement of a mapped footway, metres: the kerb stays this far off its line
FOOT_HALF = 1.5
#: the share of samples that may lie nearer than the kerb that is set (a footway that cuts a corner, a porch)
CUT = 0.25
#: something has to stand beside the street along this share of it, on both sides, for its room to be known
KNOWN = 0.55
#: least gain, metres: anything less is the slack of the drawing
GAIN = 1.2
#: most a street gets: this for every lane, two rows of cars and the slack between them
LANE_MOST = 3.5
ROWS_MOST = 2 * 2.1 + 1.6
#: ground kinds the carriageway does not grow into
_KEEP = {"grass", "flowerbed", "garden", "park", "scrub", "forest", "cemetery", "playground", "pitch", "sand",
         "parking", "pedestrian", "platform", "railway", "steps"}

# ---- parking (the numbers of src/sim/nav: PARKING_STRIP, MIN_CHANNEL, MIN_LANE)
STRIP = 2.0
#: width every moving lane keeps beside a row of cars on the main streets, metres (the bus is 2.55 wide)
LANE_KEEP = 2.85
#: a one-way main street of three lanes and more gives one of them to the row (the lane at the kerb is where the cars
#: stand: Bolshaya Pushkarskaya) when the others get this much
LANE_WIDE = 3.0
#: the side streets: this much for each direction is enough to pass (cars squeeze by)
CHANNEL = 2.6
#: bits of `pk`
PK_RIGHT, PK_LEFT, PK_HALF_RIGHT, PK_HALF_LEFT, PK_DECIDED = 1, 2, 4, 8, 16
PARK_MAIN = {"primary", "secondary"}
PARK_SIDE = {"tertiary", "unclassified", "residential"}
_NO = {"no", "no_parking", "no_stopping", "no_standing", "fire_lane", "none"}
_LANE = {"lane", "parallel", "diagonal", "perpendicular", "marked", "yes", "street_side", "shoulder"}
_KERB = {"on_kerb", "half_on_kerb"}
_WASH = re.compile(r"[A-Z][a-z] 00:00-0[1-9]:00")


def _footways(net: list[Seg]) -> list:
    out = []
    for s in net:
        if s.fam != "foot" or s.tunnel or s.passage or s.bridge or s.r["k"] not in ("footway", "path", "cycleway"):
            continue
        if s.tags.get("footway") == "crossing" or s.length < 1.0:
            continue
        out.append(LineString(s.pts))
    return out


def side_room(lines: list, blockers: list, roads: list | None = None) -> np.ndarray:
    """(n, 2) room in metres from the axis of each line to what stands to its left and right, NaN where too little is
    known. `blockers`: polygons already grown by what they keep to themselves; `roads`: (index, polygon) of the other
    carriageways."""
    rays, own, side = [], [], []
    for k, ln in enumerate(lines):
        L = ln.length
        n = max(3, int(round(L / STEP)))
        at = (np.arange(n) + 0.5) * L / n
        p = shapely.get_coordinates(shapely.line_interpolate_point(ln, at))
        q = shapely.get_coordinates(shapely.line_interpolate_point(ln, np.minimum(at + 0.5, L)))
        o = shapely.get_coordinates(shapely.line_interpolate_point(ln, np.maximum(at - 0.5, 0.0)))
        d = q - o
        ln2 = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9)
        nx, ny = -d[:, 1] / ln2, d[:, 0] / ln2
        for sg in (1, -1):
            e = np.stack([p[:, 0] + nx * sg * REACH, p[:, 1] + ny * sg * REACH], axis=1)
            rays.append(np.stack([p, e], axis=1))
            own.append(np.full(n, k))
            side.append(np.full(n, 0 if sg > 0 else 1))
    out = np.full((len(lines), 2), np.nan)
    if not rays:
        return out
    pts = np.concatenate(rays)
    own_a, side_a = np.concatenate(own), np.concatenate(side)
    geo = shapely.linestrings(pts)
    foot = shapely.points(pts[:, 0, :])
    best = np.full(len(geo), np.inf)
    sets = [(blockers, None)]
    if roads:
        sets.append(([p for _, p in roads], [i for i, _ in roads]))
    for polys, skip_self in sets:
        if not len(polys):
            continue
        arr = np.array(polys, dtype=object)
        tree = shapely.STRtree(arr)
        qi, pi = tree.query(geo, predicate="intersects")
        if skip_self is not None:
            ok = np.array(skip_self)[pi] != own_a[qi]
            qi, pi = qi[ok], pi[ok]
        hit = shapely.intersection(geo[qi], arr[pi])
        dist = shapely.distance(foot[qi], hit)
        np.minimum.at(best, qi, dist)
    order = np.lexsort((best, side_a, own_a))
    key = own_a[order] * 2 + side_a[order]
    starts = np.concatenate([[0], np.nonzero(np.diff(key))[0] + 1, [len(key)]])
    for a, b in zip(starts[:-1], starts[1:]):
        v = best[order[a:b]]
        if np.isfinite(v).mean() >= KNOWN:
            out[key[a] // 2, key[a] % 2] = v[min(len(v) - 1, int(len(v) * CUT))]
    return out


def widen(net: list[Seg], blockers: list, log=print) -> int:
    """Grow the guessed carriageways of `net` in place, out to the pavements mapped beside them. Returns how many."""
    todo = [s for s in net if s.fam == "road" and s.r.get("guess") and s.r["k"] in WIDEN and s.length > 2.0
            and not s.tunnel and not s.passage and not s.bridge]
    if not todo:
        return 0
    # the other carriageways are in the way as well (a twin, a slip road beside the avenue), a street that is met not:
    # it stands in the way of a few samples only
    others = [s for s in net if s.fam == "road" and not s.tunnel and not s.bridge and s.length > 0.1]
    index = {id(s): k for k, s in enumerate(todo)}
    polys = shapely.buffer(np.array([LineString(s.pts) for s in others], dtype=object),
                           np.array([s.hw for s in others]), quad_segs=2)
    roads = [(index.get(id(s), -1), p) for s, p in zip(others, polys)]
    room = side_room([LineString(s.pts) for s in todo], blockers, roads)
    streets: dict = {}
    for k, s in enumerate(todo):
        r = room[k]
        most = s.r["ln"] * LANE_MOST + ROWS_MOST
        w = None if np.isnan(r).any() else min(most, 2.0 * float(r.min()))
        streets.setdefault((s.r.get("n") or s.id, s.r["k"], s.r["ln"], s.r["ow"] != 0), []).append((s, w))
    n = 0
    for pieces in streets.values():
        known = sum(s.length for s, w in pieces if w is not None)
        if known <= 0:
            continue
        # one width for the street: what 70 % of its known length has room for
        run, common = 0.0, None
        for w, ln in sorted(((w, s.length) for s, w in pieces if w is not None), key=lambda t: -t[0]):
            run += ln
            common = w
            if run >= 0.7 * known:
                break
        most = known >= 0.6 * sum(s.length for s, _ in pieces)
        for s, w in pieces:
            if w is None:
                if not most or s.length > 60.0:
                    continue
                w = common
            w = min(w, common + 0.4)
            if w < s.r["w"] + GAIN:
                continue
            s.r["w0"] = max(s.r["w"], s.r.get("w0", 0.0))
            s.r["w"] = round(math.floor(w * 5.0) / 5.0, 1)
            s.hw = s.r["w"] / 2.0
            n += 1
    return n


# ----------------------------------------------------------------------------- parking

def mapped_parking(tags: dict) -> dict:
    """What the map says of the kerbs: {"right": v, "left": v}, v "no" | "lane" | "kerb" | None (nothing said)."""
    out = {}
    for side in ("right", "left"):
        v = None
        for key in (f"parking:{side}", "parking:both", f"parking:lane:{side}", "parking:lane:both", "parking:lane"):
            t = tags.get(key)
            if t:
                v = "no" if t in _NO or t == "separate" else "kerb" if t in _KERB else "lane" if t in _LANE else None
                # (old tagging: forbidden for the one night a week when the street is washed; free by day)
                when = tags.get(f"parking:condition:{side}:time_interval", tags.get("parking:condition:both:time_interval"))
                if v == "no" and when and _WASH.fullmatch(when.strip()):
                    v = None
                break
        for key in (f"parking:{side}:restriction", "parking:both:restriction", f"parking:condition:{side}",
                    "parking:condition:both"):
            if tags.get(key) in ("no_parking", "no_stopping", "no_standing"):
                v = "no"
        out[side] = v
    return out


def _name_side(seg: Seg) -> bool:
    """One row for a two-way street: the same compass side along all of it, from its name. True: right of the way."""
    (x0, y0), (x1, y1) = seg.pts[0], seg.pts[-1]
    dx, dy = x1 - x0, y1 - y0
    flip = dx < 0 if abs(dx) >= abs(dy) else dy < 0
    h = 5381
    for ch in seg.r.get("n") or str(seg.id):
        h = (h * 33 + ord(ch)) & 0xFFFFFFFF
    return bool(h & 1) != flip


def parking(seg: Seg, tram_edge: float = 0.0) -> int:
    """`pk` of a street: which kerbs carry a row of parked cars, 0 = left to the runtime (not a class with rows).

    `tram_edge`: how far a tram reaches from the axis (`widths.tram_width` / 2), 0 without tracks in the roadway.
    A row stands on the carriageway where the lanes that the map counts keep their width beside it; the lanes come
    first. Where the map forbids stopping there is none."""
    r = seg.r
    k = r["k"]
    if seg.fam != "road" or k not in PARK_MAIN | PARK_SIDE:
        return 0
    if seg.bridge or seg.tunnel or seg.passage or seg.tags.get("junction") in ("roundabout", "circular"):
        return PK_DECIDED
    said = mapped_parking(seg.tags)
    main = k in PARK_MAIN
    w, n = r["w"], max(1, r["ln"])
    if main:
        need = n * LANE_KEEP
        if r["ow"] and n >= 3 and w - STRIP < need:
            need = (n - 1) * LANE_WIDE
    else:
        need = CHANNEL * (1 if r["ow"] else 2)
    # the kerb a car of a one-way street pulls up at first is the one on the right of its travel
    first = "right" if r["ow"] > 0 else "left" if r["ow"] < 0 else ("right" if _name_side(seg) else "left")
    second = "left" if first == "right" else "right"
    if r["ow"] and main and any(
            seg.tags.get(key) in ("lane", "yes", "designated") for key in (f"busway:{first}", "busway")):
        said[first] = said[first] or "no"          # the kerb lane is the buses': the cars stand across the street
    if said[first] == "no" or (said[second] == "lane" and said[first] != "lane"):
        first, second = second, first
    bits = PK_DECIDED
    bit = {"right": PK_RIGHT, "left": PK_LEFT}
    half = {"right": PK_HALF_RIGHT, "left": PK_HALF_LEFT}
    rows = 0
    for side in (first, second):
        if said[side] == "no":
            continue
        if said[side] == "kerb":
            bits |= half[side]
            continue
        if tram_edge and tram_edge > w / 2.0 - STRIP:
            continue
        if w - (rows + 1) * STRIP < need - 1e-6:
            continue
        rows += 1
        bits |= bit[side]
    return bits


# ----------------------------------------------------------------------------- stage

def run(city: City, cache: Cache, log=print) -> dict:
    from .ground import area_kind
    from .widths import _foot_grid, tram_width
    t0 = time.time()
    ways = cache.load("ways")
    net = load_network(ways)
    was = {id(s): s.r["w"] for s in net if s.fam == "road"}
    blockers = list(shapely.buffer(np.array(_footways(net), dtype=object), FOOT_HALF, quad_segs=2, cap_style="flat"))
    for a in cache.load("areas"):
        ks = area_kind(a["tags"])
        if ks and ks[0] in _KEEP:
            blockers.append(a["g"])
    blockers.extend(b["g"].buffer(FOOT_HALF, quad_segs=1, join_style="mitre") for b in cache.load("buildings")
                    if b["tags"].get("building") not in ("roof", "carport", "canopy"))
    blockers.extend(w["g"].buffer(2.0, quad_segs=1) for w in cache.load("water"))
    n = widen(net, blockers, log)
    rails = _foot_grid(net, trams=True)
    out: dict = {}
    st: Counter = Counter()
    km: Counter = Counter()
    for s in net:
        if s.fam != "road":
            continue
        pk = parking(s, tram_width(s, rails) / 2.0 if rails and s.r["k"] in PARK_MAIN | PARK_SIDE else 0.0)
        if pk:
            rows = (pk & 1) + (pk >> 1 & 1)
            km[(s.r["k"], rows)] += s.length / 1000.0
        if pk or "w0" in s.r:
            out[str(s.id)] = [s.r["w"], s.r.get("w0"), pk]
        if s.r["w"] > was[id(s)] + 0.05:
            st[s.r["k"]] += s.length / 1000.0
    cache.save_json("streets", out)
    log(f"  streets: {n} carriageways wider than guessed ({', '.join(f'{k} {v:.0f} km' for k, v in st.most_common())}) "
        f"({time.time() - t0:.1f}s)")
    for k in ("primary", "secondary", "tertiary", "unclassified", "residential"):
        log(f"    {k}: km without / with one / with two rows of parked cars "
            + " / ".join(f"{km[(k, r)]:.0f}" for r in (0, 1, 2)))
    return out
