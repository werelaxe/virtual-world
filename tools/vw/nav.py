"""Stage `nav`: nav.vwz, the whole-city navigation data (docs/data-format.md, "nav.vwz").

  streets   one graph of drivable ways and foot ways with a shared node set: cars, pedestrians, carriages
  tram      the tram track graph
  rail      railway tracks (with the stations)
  water     centre lines of rivers and canals with their width, for boats
  routes    bus, trolleybus and tram routes as ordered lists of graph edges with their stops
  squares   pedestrian areas where people may walk anywhere

Everything is clipped to the baked tile rectangle; a node where a way leaves it carries the BORDER flag.
Coordinates are integer decimetres. Edge attributes are columnar arrays; edge polylines are delta-encoded.

Cache layer written: `nav_info` (JSON statistics).
"""
from __future__ import annotations

import math
import time
from collections import Counter, defaultdict

import numpy as np
import shapely
from shapely.geometry import LineString
from shapely.ops import unary_union

from . import FORMAT
from .chunks import write_vwz
from .colors import normalize_color
from .config import City
from .geom import encode_ring, line_substring, polygons
from .ground import bridge_intervals
from .roads import DRIVABLE, Seg, load_network
from .store import Cache
from .tags import is_yes, parse_float

SCALE = 10                      # coordinates are in 1 / SCALE metres

# node flags
N_SIGNAL, N_FWD, N_BWD, N_CROSSING, N_CROSSING_SIGNALS, N_BORDER, N_GIVE_WAY, N_STOP = 1, 2, 4, 8, 16, 32, 64, 128
# street edge flags
E_PASSAGE, E_TUNNEL, E_LIT, E_ROUNDABOUT, E_PRIVATE, E_GATED, E_CROSSING, E_SIDEWALK, E_WALK, E_PSV = \
    1, 2, 4, 8, 16, 32, 64, 128, 256, 512

# tram and rail edge flags
T_ONEWAY, T_SERVICE = 1, 2
SERVICE_TRACKS = {"yard", "siding", "spur", "crossover"}

STREET_CLASSES = ["motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary",
                  "secondary_link", "tertiary", "tertiary_link", "unclassified", "residential", "living_street",
                  "service", "track", "road", "pedestrian", "footway", "path", "steps", "cycleway"]
WATER_CLASSES = ["river", "canal"]
#: km/h when OSM has no usable maxspeed
DEFAULT_SPEED = {"motorway": 90, "motorway_link": 50, "trunk": 70, "trunk_link": 50, "primary": 60, "primary_link": 40,
                 "secondary": 60, "secondary_link": 40, "tertiary": 50, "tertiary_link": 40, "unclassified": 40,
                 "residential": 40, "living_street": 20, "service": 15, "track": 10, "road": 40}
ZONE_SPEED = {"ru:urban": 60, "ru:rural": 90, "ru:living_street": 20, "ru:motorway": 110, "walk": 5}
NO_ACCESS = {"private", "no", "customers", "delivery", "permit", "agricultural", "forestry", "military"}
GATE_BARRIERS = {"gate", "lift_gate", "swing_gate", "sliding_gate", "bollard", "block", "chain", "jersey_barrier",
                 "barrier_board", "bump_gate", "rising_bollard", "sump_buster", "spikes", "log", "debris"}
#: classes whose sides can carry pedestrians on a pavement (the others are walked on directly or not at all)
SIDEWALK_CLASSES = {"trunk", "trunk_link", "primary", "primary_link", "secondary", "secondary_link", "tertiary",
                    "tertiary_link", "unclassified", "residential", "road"}
WALK_ON = {"living_street", "service", "track", "pedestrian"}

SIMPLIFY = {"streets": 0.15, "tram": 0.1, "rail": 0.15, "water": 0.5}
SHORT_EDGE = 0.5                # m: a stretch shorter than this is no edge, its two end nodes become one
BORDER_SNAP = 0.3               # m: a way that ends this close to the border was clipped there
SIDE_PROBES = (0.4, 0.8, 1.2, 1.6, 2.0, 2.5, 3.0, 4.0, 5.0, 6.5, 8.0)   # m beyond the kerb
SIDE_MIN_FREE = 0.8             # m of pavement needed to walk there
SIDE_SAMPLE = 12.0              # m between samples along an edge
MEDIAN_COS = -0.8               # an opposite carriageway runs within this cosine of the opposite heading
MEDIAN_ALONG = 2.0              # m: ... and beside the point looked at, not beyond its own end
MEDIAN_CELL = 32.0              # m: grid cell of the search


# ----------------------------------------------------------------------------- graph building

class _Find:
    """Union-find over node keys."""

    def __init__(self):
        self.p: dict = {}

    def find(self, k):
        p = self.p
        root = k
        while p.get(root, root) != root:
            root = p[root]
        while p.get(k, k) != root:
            p[k], k = root, p[k]
        return root

    def union(self, keep, drop, force: bool = False):
        a, b = self.find(keep), self.find(drop)
        if a != b:
            # an OSM node key survives a synthetic one, unless the caller insists (a border node keeps its place)
            if not force and b[0] == "n" and a[0] != "n":
                a, b = b, a
            self.p[b] = a


def _inside_intervals(pts, cum, b) -> list[tuple[float, float]]:
    """Stretches (distance from the start) of a polyline that lie inside the rectangle b = (x0, y0, x1, y1)."""
    x0, y0, x1, y1 = b
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    if min(xs) >= x0 and max(xs) <= x1 and min(ys) >= y0 and max(ys) <= y1:
        return [(0.0, cum[-1])]
    if max(xs) < x0 or min(xs) > x1 or max(ys) < y0 or min(ys) > y1:
        return []
    out: list[list[float]] = []
    for k in range(len(pts) - 1):
        (ax, ay), (bx, by) = pts[k], pts[k + 1]
        dx, dy = bx - ax, by - ay
        seg = cum[k + 1] - cum[k]
        if seg <= 0:
            continue
        t0, t1 = 0.0, 1.0
        ok = True
        for p, q in ((-dx, ax - x0), (dx, x1 - ax), (-dy, ay - y0), (dy, y1 - ay)):      # Liang-Barsky
            if p == 0:
                if q < 0:
                    ok = False
                    break
            else:
                t = q / p
                if p < 0:
                    t0 = max(t0, t)
                else:
                    t1 = min(t1, t)
        if not ok or t0 >= t1:
            continue
        a, c = cum[k] + seg * t0, cum[k] + seg * t1
        if out and a - out[-1][1] < 1e-6:
            out[-1][1] = c
        else:
            out.append([a, c])
    return [(a, c) for a, c in out if c - a > 0.05]


class Graph:
    """Collects the edges of one graph; `finish` assigns node indices and encodes the polylines."""

    def __init__(self, name: str, bounds: tuple[float, float, float, float], cuts: dict, split_nodes: set,
                 node_flags: dict | None = None):
        self.name = name
        self.bounds = bounds
        self.cuts = cuts
        self.split_nodes = split_nodes
        self.node_flags = node_flags or {}
        self.uf = _Find()
        self.pos: dict = {}                 # node key -> (e, n)
        self.flags: dict = defaultdict(int)
        self.edges: list[dict] = []
        self.way_edges: dict[int, list[tuple[int, float, float]]] = defaultdict(list)   # way id -> [(edge, sa, sb)]
        self.tol = SIMPLIFY[name]

    def add_way(self, seg_id: int, pts: list, nd: list, cum: list, attrs: dict) -> None:
        L = cum[-1]
        if L < 0.05:
            return
        # split positions along the way: (distance, key)
        marks: dict[float, tuple] = {}
        n = len(nd)
        seen_here: set = set()
        for k in range(n):
            nid = nd[k]
            if k in (0, n - 1) or nid in self.split_nodes or nid in seen_here:
                marks[cum[k]] = ("n", nid)
            seen_here.add(nid)
        node_s = sorted(marks)
        bridge = sorted(self.cuts.get(seg_id, ()))
        for s0, s1, _ in bridge:
            for s in (s0, s1):
                if s <= 0.3 or s >= L - 0.3:
                    continue
                near = min(node_s, key=lambda v: abs(v - s))
                if abs(near - s) > 0.3:
                    marks[s] = ("s", seg_id, int(round(s * 10)))
        for a, c in _inside_intervals(pts, cum, self.bounds):
            cutpts = [(a, None), (c, None)] + [(s, key) for s, key in marks.items() if a + 0.02 < s < c - 0.02]
            for s, key in marks.items():        # an interval end that is a mark keeps the mark's key
                if abs(s - a) <= 0.02:
                    cutpts[0] = (a, key)
                if abs(s - c) <= 0.02:
                    cutpts[1] = (c, key)
            cutpts.sort(key=lambda t: t[0])
            keyed = []
            for s, key in cutpts:
                if key is None:
                    key = ("c", seg_id, int(round(s * 10)))
                    self.flags[key] |= N_BORDER
                keyed.append((s, key))
            # the way leaves the rectangle exactly at one of its own nodes, or was clipped at the border before
            # it got here: that end is a border node too
            if a > 0.02 or self._on_border(pts[0]):
                self.flags[keyed[0][1]] |= N_BORDER
            if c < L - 0.02 or self._on_border(pts[-1]):
                self.flags[keyed[-1][1]] |= N_BORDER
            for (sa, ka), (sb, kb) in zip(keyed[:-1], keyed[1:]):
                self._add_stretch(seg_id, pts, cum, sa, sb, ka, kb, bridge, attrs)

    def _on_border(self, p) -> bool:
        x0, y0, x1, y1 = self.bounds
        return min(abs(p[0] - x0), abs(p[0] - x1), abs(p[1] - y0), abs(p[1] - y1)) <= BORDER_SNAP

    def _add_stretch(self, seg_id, pts, cum, sa, sb, ka, kb, bridge, attrs) -> None:
        sub = line_substring(pts, sa, sb)
        if len(sub) < 2:
            return
        for key, p in ((ka, sub[0]), (kb, sub[-1])):
            self.pos.setdefault(key, p)
            if key[0] == "n" and key[1] in self.node_flags:
                self.flags[key] |= self.node_flags[key[1]]
        if sb - sa < SHORT_EDGE and ka != kb:
            # too short to be an edge: the two nodes become one; a border node keeps its place on the border
            if self.flags.get(kb, 0) & N_BORDER and not self.flags.get(ka, 0) & N_BORDER:
                self.uf.union(kb, ka, force=True)
            else:
                self.uf.union(ka, kb, force=bool(self.flags.get(ka, 0) & N_BORDER))
            return
        if ka == kb:
            if len(sub) < 3:
                return
            # a loop: cut it in the middle so that no edge starts and ends at the same node
            m = len(sub) // 2
            km = ("m", seg_id, int(round(sa * 10)))
            self.pos.setdefault(km, sub[m])
            mid_s = sa + sum(math.hypot(sub[k + 1][0] - sub[k][0], sub[k + 1][1] - sub[k][1]) for k in range(m))
            self._emit(seg_id, sub[:m + 1], sa, mid_s, ka, km, bridge, attrs)
            self._emit(seg_id, sub[m:], mid_s, sb, km, kb, bridge, attrs)
            return
        self._emit(seg_id, sub, sa, sb, ka, kb, bridge, attrs)

    def _emit(self, seg_id, sub, sa, sb, ka, kb, bridge, attrs) -> None:
        br = 0
        mid = (sa + sb) / 2
        for s0, s1, bid in bridge:
            if s0 - 0.05 <= mid <= s1 + 0.05:
                br = bid
                break
        if len(sub) > 2:
            sub = list(LineString(sub).simplify(self.tol, preserve_topology=False).coords)
        e = dict(attrs)
        e.update({"ka": ka, "kb": kb, "pts": sub, "br": br, "way": seg_id, "sa": sa, "sb": sb})
        self.way_edges[seg_id].append((len(self.edges), sa, sb))
        self.edges.append(e)

    def finish(self) -> None:
        """Assign node indices (after merging), quantise everything to decimetres."""
        find = self.uf.find
        index: dict = {}
        self.nx, self.ny, self.nf = [], [], []
        flags = defaultdict(int)
        for key, f in self.flags.items():
            flags[find(key)] |= f

        def node(key):
            r = find(key)
            k = index.get(r)
            if k is None:
                k = index[r] = len(self.nx)
                x, y = self.pos[r]
                self.nx.append(int(round(x * SCALE)))
                self.ny.append(int(round(y * SCALE)))
                self.nf.append(flags.get(r, 0))
            return k

        kept = []
        remap = {}
        for old, e in enumerate(self.edges):
            a, b = node(e["ka"]), node(e["kb"])
            q = [(self.nx[a], self.ny[a])]
            for x, y in e["pts"][1:-1]:
                p = (int(round(x * SCALE)), int(round(y * SCALE)))
                if p != q[-1]:
                    q.append(p)
            last = (self.nx[b], self.ny[b])
            while len(q) > 1 and q[-1] == last:
                q.pop()
            q.append(last)
            if a == b and len(q) < 4:
                continue                    # a merged loop without extent
            if len(q) == 2 and q[0] == q[1]:
                continue
            e["a"], e["b"], e["q"] = a, b, q
            remap[old] = len(kept)
            kept.append(e)
        self.edges = kept
        for wid, lst in self.way_edges.items():
            self.way_edges[wid] = sorted(((remap[k], sa, sb) for k, sa, sb in lst if k in remap), key=lambda t: t[1])

    def encode(self, columns: list[tuple[str, str]], classes: list[str] | None = None) -> dict:
        """columns: [(output name, edge attribute)] -> the Graph object of the format."""
        edges = {"a": [e["a"] for e in self.edges], "b": [e["b"] for e in self.edges]}
        for out, attr in columns:
            edges[out] = [e[attr] for e in self.edges]
        pn, pl = [], []
        for e in self.edges:
            q = e["q"]
            pn.append(len(q) - 2)
            for k in range(1, len(q) - 1):
                pl.append(q[k][0] - q[k - 1][0])
                pl.append(q[k][1] - q[k - 1][1])
        edges["pn"] = pn
        g = {"nodes": {"x": self.nx, "y": self.ny, "f": self.nf}, "edges": edges, "pl": pl}
        if classes is not None:
            g = {"classes": classes, **g}
        return g

    def length_km(self) -> float:
        return sum(e["sb"] - e["sa"] for e in self.edges) / 1000.0


def _shared_nodes(segs: list[Seg]) -> set:
    """Node ids used by more than one way (or twice by one way)."""
    seen: set = set()
    shared: set = set()
    for s in segs:
        for nid in s.nd:
            if nid in seen:
                shared.add(nid)
            else:
                seen.add(nid)
    return shared


# ----------------------------------------------------------------------------- street attributes

def speed_kmh(tags: dict, k: str) -> int:
    v = tags.get("maxspeed")
    if v:
        z = ZONE_SPEED.get(v.strip().lower())
        if z:
            return z
        x = parse_float(v)
        if x is not None and 3 <= x <= 130:
            return int(round(x * 1.609 if "mph" in v else x))
    return DEFAULT_SPEED.get(k, 0)


def lanes_fb(seg: Seg) -> tuple[int, int]:
    """Lanes in the direction of the way and against it; (0, 0) for foot ways. A two-way street of one lane is
    (1, 1): the lane is shared, which its width `w` shows."""
    r, t = seg.r, seg.tags
    if seg.fam != "road":
        return 0, 0
    ln = max(1, int(r["ln"]))
    if r["ow"] == 1:
        return ln, 0
    if r["ow"] == -1:
        return 0, ln
    lf, lb = parse_float(t.get("lanes:forward")), parse_float(t.get("lanes:backward"))
    if lf is not None and lb is not None and 1 <= lf <= 8 and 1 <= lb <= 8:
        return int(lf), int(lb)
    if ln <= 1:
        return 1, 1
    return (ln + 1) // 2, ln // 2


def closed_to_cars(tags: dict) -> bool:
    """True when ordinary traffic may not drive through (private yards, bus-only lanes, pedestrianised streets)."""
    mv = tags.get("motor_vehicle") or tags.get("vehicle")
    if mv is not None:
        return mv in NO_ACCESS
    return tags.get("access") in NO_ACCESS


def street_attrs(seg: Seg, names: "Names", served=frozenset()) -> dict:
    """`served`: ids of the ways that bus routes use."""
    r, t = seg.r, seg.tags
    k = r["k"]
    pk = r.get("pk", 0)
    lf, lb = lanes_fb(seg)
    f = 0
    if seg.passage:
        f |= E_PASSAGE
    if seg.tunnel:
        f |= E_TUNNEL
    if r.get("lit"):
        f |= E_LIT
    if t.get("junction") in ("roundabout", "circular"):
        f |= E_ROUNDABOUT
    closed = seg.fam == "road" and closed_to_cars(t)
    if closed:
        f |= E_PRIVATE
        if {t.get("psv"), t.get("bus")} & {"yes", "designated", "official"}:
            f |= E_PSV
        if t.get("motor_vehicle") == "no" and t.get("parking:both") == "no" and not f & E_PSV and seg.id not in served:
            # a street of a `carFree` zone (map.json): nothing drives, waits or stands on it
            k, lf, lb, pk = "pedestrian", 0, 0, 0
    if seg.fam == "foot":
        if t.get("footway") == "crossing":
            f |= E_CROSSING
        elif t.get("footway") == "sidewalk":
            f |= E_SIDEWALK
    no_vehicles = closed and not f & E_PSV and (t.get("motor_vehicle") or t.get("vehicle") or t.get("access")) == "no"
    if t.get("foot") not in ("no", "private") and not seg.tunnel and (seg.fam == "foot" or k in WALK_ON or no_vehicles):
        f |= E_WALK
    return {"k": STREET_CLASSES.index(k), "n": names.index(r.get("n")), "lf": lf, "lb": lb,
            "w": int(round(r["w"] * SCALE)), "sp": speed_kmh(t, k) if (lf or lb) else 0, "f": f, "sl": 0, "sr": 0,
            "pk": pk, "seg": seg}


class Names:
    """String table: index 0 is "no name"."""

    def __init__(self):
        self.list = [""]
        self.map = {"": 0}

    def index(self, s) -> int:
        if not s:
            return 0
        k = self.map.get(s)
        if k is None:
            k = self.map[s] = len(self.list)
            self.list.append(s)
        return k


# ----------------------------------------------------------------------------- pavements beside streets

def side_offsets(g: Graph, buildings: list, roadway, water, sidewalk_lines: list, foot_bridges: set, log=print) -> Counter:
    """Fill `sl` / `sr` of street edges: the lateral offset (decimetres) of the line a pedestrian walks along on
    the left / right of the edge direction, 0 when that side has no usable pavement.

    A side is probed with rays from the kerb: the pavement ends at the first building, water or other carriageway.
    Sides whose pavement is mapped as a separate `footway=sidewalk` way get 0 (walk on that way instead).
    """
    st: Counter = Counter()
    btree = shapely.STRtree(buildings) if buildings else None
    stree = shapely.STRtree(sidewalk_lines) if sidewalk_lines else None
    rows = []                   # (edge index, side, x, y, nx, ny, hw)
    for ei, e in enumerate(g.edges):
        seg: Seg = e["seg"]
        k = seg.r["k"]
        if k not in SIDEWALK_CLASSES or seg.tunnel or e["lf"] + e["lb"] == 0:
            continue
        t = seg.tags
        sw = t.get("sidewalk") or t.get("sidewalk:both")
        allowed = {1: True, -1: True}
        # `foot=no` is not looked at: local mappers put it on every carriageway whose pavements are drawn as
        # separate ways; whether such a way really runs along a side is tested geometrically below
        if sw in ("no", "none", "separate"):
            allowed = {1: False, -1: False}
        elif sw == "left":
            allowed[-1] = False
        elif sw == "right":
            allowed[1] = False
        for side, key in ((1, "sidewalk:left"), (-1, "sidewalk:right")):
            if t.get(key) in ("no", "separate"):
                allowed[side] = False
        hw = seg.hw
        if e["br"]:
            # on a bridge the deck carries a footway on each side unless the bridge has foot ways of its own
            for side in (1, -1):
                if allowed[side] and e["br"] not in foot_bridges:
                    e["sl" if side == 1 else "sr"] = int(round((hw + 1.0) * SCALE))
                    st["sides on bridges"] += 1
            continue
        pts = np.asarray(e["pts"], dtype=float)
        d = np.diff(pts, axis=0)
        ln = np.hypot(d[:, 0], d[:, 1])
        L = float(ln.sum())
        if L < 1.0:
            continue
        cum = np.concatenate([[0.0], np.cumsum(ln)])
        m = int(min(12, max(1, round(L / SIDE_SAMPLE))))
        ss = (np.arange(m) + 0.5) * L / m
        idx = np.clip(np.searchsorted(cum, ss, side="right") - 1, 0, len(ln) - 1)
        good = ln[idx] > 1e-9
        if not good.any():
            continue
        idx, ss = idx[good], ss[good]
        tt = (ss - cum[idx]) / ln[idx]
        x = pts[idx, 0] + d[idx, 0] * tt
        y = pts[idx, 1] + d[idx, 1] * tt
        ux, uy = d[idx, 0] / ln[idx], d[idx, 1] / ln[idx]
        for side in (1, -1):
            if not allowed[side]:
                continue
            for q in range(len(x)):
                rows.append((ei, side, x[q], y[q], -uy[q] * side, ux[q] * side, hw))
    if not rows:
        return st
    R = np.array([(r[0], r[1], r[2], r[3], r[4], r[5], r[6]) for r in rows], dtype=float)
    n = len(R)
    probes = np.array(SIDE_PROBES)
    kx = R[:, 2] + R[:, 4] * R[:, 6]                     # kerb points
    ky = R[:, 3] + R[:, 5] * R[:, 6]
    px = (kx[:, None] + R[:, 4][:, None] * probes[None, :]).ravel()
    py = (ky[:, None] + R[:, 5][:, None] * probes[None, :]).ravel()
    blocked = np.zeros(len(px), dtype=bool)
    if roadway is not None:
        blocked |= shapely.contains_xy(roadway, px, py)
    if water is not None:
        blocked |= shapely.contains_xy(water, px, py)
    if btree is not None:
        qi, _ = btree.query(shapely.points(px, py), predicate="intersects")
        blocked[qi] = True
    blocked = blocked.reshape(n, len(probes))
    first = np.where(blocked.any(axis=1), blocked.argmax(axis=1), len(probes))
    reach = np.concatenate([[0.0], probes])              # free width when probe k is the first blocked one
    free = np.where(first == 0, 0.0, np.where(first >= len(probes), probes[-1] + 1.0, reach[np.minimum(first, len(probes) - 1)]))
    # a mapped sidewalk way running along that side
    mapped = np.zeros(n, dtype=bool)
    if stree is not None:
        for dist in (1.5, 3.5, 6.0):
            qi, _ = stree.query(shapely.points(kx + R[:, 4] * dist, ky + R[:, 5] * dist), predicate="dwithin", distance=1.8)
            mapped[qi] = True
    # per (edge, side): median free width, share of samples with a mapped sidewalk
    key = R[:, 0].astype(np.int64) * 2 + (R[:, 1] < 0)
    order = np.argsort(key, kind="stable")
    key_s, free_s, mapped_s, hw_s = key[order], free[order], mapped[order], R[order, 6]
    starts = np.concatenate([[0], np.nonzero(np.diff(key_s))[0] + 1, [n]])
    for a, b in zip(starts[:-1], starts[1:]):
        ei, right = int(key_s[a] // 2), bool(key_s[a] % 2)
        if mapped_s[a:b].mean() >= 0.5:
            st["sides with a mapped sidewalk way"] += 1
            continue
        fw = float(np.median(free_s[a:b]))
        if fw < SIDE_MIN_FREE:
            st["sides without room"] += 1
            continue
        off = hw_s[a] + min(3.0, max(0.5, fw / 2))
        g.edges[ei]["sr" if right else "sl"] = int(round(off * SCALE))
        st["sides to walk along"] += 1
    return st


# ----------------------------------------------------------------------------- water widths

def median_limits(g: Graph) -> int:
    """Edge attribute `ml` of the one-way carriageways whose opposite carriageway is drawn closer than the two
    half widths (Ligovsky prospekt: two ways 9 m apart, each baked 12.6 m wide): how far the lanes may reach to
    the LEFT of the centre line in the direction of travel, in 1 / SCALE m; 0 = no limit (the whole width).
    The gap between the two centre lines is shared in proportion to the widths, so the two carriageways meet
    and do not overlap. Looked at where the edge is a quarter, a half and three quarters along; the smallest
    counts. The same rule as `medianLimits` of src/sim/nav/build.js, which works it out for a bake without the
    column. Returns the number of edges limited. Call after `finish`."""
    def one_way(e):
        return (e["lf"] > 0) != (e["lb"] > 0) and e["w"] > 0

    cells: dict = defaultdict(list)
    w_max = 0.0
    pts_of = {}
    for k, e in enumerate(g.edges):
        e["ml"] = 0
        if not one_way(e):
            continue
        q = [(x / SCALE, y / SCALE) for x, y in e["q"]]
        pts_of[k] = q
        w_max = max(w_max, e["w"] / SCALE)
        for v in range(len(q) - 1):
            (x0, y0), (x1, y1) = q[v], q[v + 1]
            for j in range(int(math.floor(min(y0, y1) / MEDIAN_CELL)), int(math.floor(max(y0, y1) / MEDIAN_CELL)) + 1):
                for i in range(int(math.floor(min(x0, x1) / MEDIAN_CELL)), int(math.floor(max(x0, x1) / MEDIAN_CELL)) + 1):
                    cells[(i, j)].append((k, v))
    n = 0
    for k, q in pts_of.items():
        e = g.edges[k]
        sign = 1.0 if e["lf"] > 0 else -1.0             # travel along a -> b or against it
        wk = e["w"] / SCALE
        reach = (wk + w_max) / 2.0
        cum = [0.0]
        for v in range(len(q) - 1):
            cum.append(cum[-1] + math.hypot(q[v + 1][0] - q[v][0], q[v + 1][1] - q[v][1]))
        best = math.inf
        for part in (1, 2, 3):
            s = cum[-1] * part / 4.0
            v = 0
            while v < len(q) - 2 and cum[v + 1] < s:
                v += 1
            sx, sy = q[v + 1][0] - q[v][0], q[v + 1][1] - q[v][1]
            sl = math.hypot(sx, sy)
            if sl <= 0:
                continue
            t = min(1.0, max(0.0, (s - cum[v]) / sl))
            px, py = q[v][0] + sx * t, q[v][1] + sy * t
            hx, hy = sx / sl * sign, sy / sl * sign
            seen = set()
            for j in range(int(math.floor((py - reach) / MEDIAN_CELL)), int(math.floor((py + reach) / MEDIAN_CELL)) + 1):
                for i in range(int(math.floor((px - reach) / MEDIAN_CELL)), int(math.floor((px + reach) / MEDIAN_CELL)) + 1):
                    for o, u in cells.get((i, j), ()):
                        if o == k or (o, u) in seen:
                            continue
                        seen.add((o, u))
                        oq = pts_of[o]
                        ox, oy = oq[u + 1][0] - oq[u][0], oq[u + 1][1] - oq[u][1]
                        ol = math.hypot(ox, oy)
                        if ol <= 0:
                            continue
                        osign = 1.0 if g.edges[o]["lf"] > 0 else -1.0
                        if (ox * hx + oy * hy) / ol * osign > MEDIAN_COS:
                            continue                    # not the opposite direction
                        a = ((px - oq[u][0]) * ox + (py - oq[u][1]) * oy) / (ol * ol)
                        a = min(1.0, max(0.0, a))
                        rx, ry = oq[u][0] + ox * a - px, oq[u][1] + oy * a - py
                        if abs(rx * hx + ry * hy) > MEDIAN_ALONG:
                            continue
                        left = ry * hx - rx * hy        # left of the heading (east, north)
                        wo = g.edges[o]["w"] / SCALE
                        if left < 0.5 or left >= (wk + wo) / 2.0 - 0.05:
                            continue
                        best = min(best, left * wk / (wk + wo))
        if best < math.inf:
            # (rounded down: the lanes never reach over the shared line; at least one unit, 0 means no limit)
            e["ml"] = max(1, int(math.floor(best * SCALE + 1e-6)))
            n += 1
    return n


def water_widths(g: Graph, water_polys: list) -> None:
    """`w` (median) and `wn` (narrowest) width of the water along every edge, in decimetres: twice the distance
    from the centre line to the nearest bank, sampled every 15 m. 0 where the line is not on baked water."""
    tree = shapely.STRtree(water_polys) if water_polys else None
    bnd = [p.boundary for p in water_polys]
    for e in g.edges:
        e["w"] = e["wn"] = 0
        if tree is None:
            continue
        ln = LineString(e["pts"])
        if ln.length <= 0:
            continue
        m = int(min(60, max(2, round(ln.length / 15.0))))
        pts = shapely.line_interpolate_point(ln, (np.arange(m) + 0.5) / m, normalized=True)
        qi, pi = tree.query(pts, predicate="intersects")
        width = np.zeros(m)
        if len(qi):
            d = shapely.distance(pts[qi], np.array(bnd, dtype=object)[pi])
            np.maximum.at(width, qi, 2.0 * d)
        e["w"] = int(round(float(np.median(width)) * SCALE))
        e["wn"] = int(round(float(width.min()) * SCALE))


# ----------------------------------------------------------------------------- transit routes

def _route_edges(way_ids: list[int], seg_by_id: dict, g: Graph) -> list[list[int]]:
    """Signed 1-based edge references of a route, as runs of connected edges."""
    n = len(way_ids)
    ends = []
    for wid in way_ids:
        s = seg_by_id.get(wid)
        ends.append(None if s is None or wid not in g.way_edges else s)
    oriented: list[tuple[Seg, float, float]] = []       # (seg, s_from, s_to); s_from > s_to = against the way
    prev_end = None
    for k in range(n):
        s = ends[k]
        if s is None:
            prev_end = None
            oriented.append(None)
            continue
        nxt = ends[k + 1] if k + 1 < n else None
        nd = s.nd
        f, l = nd[0], nd[-1]
        closed = f == l and len(nd) > 2
        nxt_nodes = set()
        if nxt is not None:
            nxt_nodes = set(nxt.nd) if (nxt.nd[0] == nxt.nd[-1] or True) else {nxt.nd[0], nxt.nd[-1]}
        pos = {nid: i for i, nid in enumerate(nd)}
        if closed:
            # a roundabout: from where the route enters to where the next way leaves, in the way's direction
            i_in = pos.get(prev_end, 0)
            i_out = next((i for i in list(range(i_in + 1, len(nd))) + list(range(0, i_in + 1)) if nd[i] in nxt_nodes), None)
            if i_out is None:
                oriented.append((s, 0.0, s.length))
                prev_end = l
            elif i_out > i_in:
                oriented.append((s, s.cum[i_in], s.cum[i_out]))
                prev_end = nd[i_out]
            else:
                oriented.append((s, s.cum[i_in], s.length))
                oriented.append((s, 0.0, s.cum[i_out]))
                prev_end = nd[i_out]
            continue
        start_i = None
        if prev_end == f:
            fwd = True
        elif prev_end == l:
            fwd = False
        elif prev_end is not None and prev_end in pos:
            start_i = pos[prev_end]         # the route joins the way in its middle
            fwd = l in nxt_nodes or f not in nxt_nodes
        elif l in nxt_nodes and f not in nxt_nodes:
            fwd = True
        elif f in nxt_nodes and l not in nxt_nodes:
            fwd = False
        else:
            # neither end is shared with the next way as an end: look for any shared node
            shared = [pos[nid] for nid in nd if nid in nxt_nodes]
            fwd = (s.r.get("ow", 0) != -1) if not shared else True
        a = s.cum[start_i] if start_i is not None else (0.0 if fwd else s.length)
        b = s.length if fwd else 0.0
        # leave the way where the next one branches off, when that is not at its end
        if nxt is not None and (l if fwd else f) not in nxt_nodes:
            cand = [pos[nid] for nid in nd if nid in nxt_nodes]
            cand = [i for i in cand if (s.cum[i] > a + 0.01 if fwd else s.cum[i] < a - 0.01)]
            if cand:
                i_out = min(cand) if fwd else max(cand)
                b = s.cum[i_out]
                oriented.append((s, a, b))
                prev_end = nd[i_out]
                continue
        oriented.append((s, a, b))
        prev_end = l if fwd else f
    runs: list[list[int]] = []
    cur: list[int] = []
    last_node = None
    ea = [e["a"] for e in g.edges]
    eb = [e["b"] for e in g.edges]
    for o in oriented:
        if o is None:
            if cur:
                runs.append(cur)
            cur, last_node = [], None
            continue
        s, a, b = o
        lst = g.way_edges.get(s.id, ())
        if a <= b:
            seq = [(k, 1) for k, sa, sb in lst if sa >= a - 0.3 and sb <= b + 0.3]
        else:
            seq = [(k, -1) for k, sa, sb in reversed(lst) if sa >= b - 0.3 and sb <= a + 0.3]
        for k, sign in seq:
            start, end = (ea[k], eb[k]) if sign > 0 else (eb[k], ea[k])
            if cur and start != last_node:
                runs.append(cur)
                cur = []
            cur.append((k + 1) * sign)
            last_node = end
    if cur:
        runs.append(cur)
    return runs


def build_routes(relations: list[dict], nodes_by_id: dict, way_point: dict, streets: Graph, tram: Graph,
                 seg_by_id: dict, names: Names, bounds, log=print) -> tuple[list[dict], Counter]:
    st: Counter = Counter()
    masters = {}
    for r in relations:
        if r["tags"].get("type") == "route_master":
            for typ, ref, _ in r["m"]:
                if typ == "r":
                    masters[ref] = r["id"]
    x0, y0, x1, y1 = bounds
    out = []
    for r in sorted(relations, key=lambda r: r["id"]):
        t = r["tags"]
        kind = t.get("route")
        if t.get("type") != "route" or kind not in ("bus", "trolleybus", "tram"):
            continue
        st["relations"] += 1
        g = tram if kind == "tram" else streets
        way_ids = [ref for typ, ref, role in r["m"] if typ == "w" and not role.startswith(("platform", "stop"))]
        runs = _route_edges(way_ids, seg_by_id, g)
        runs = [run for run in runs if sum(g.edges[abs(k) - 1]["sb"] - g.edges[abs(k) - 1]["sa"] for k in run) >= 60.0]
        if not runs:
            st["dropped: no edges in the baked area"] += 1
            continue
        # stops: stop positions paired with their platforms, in relation order
        stops: list[dict] = []
        for typ, ref, role in r["m"]:
            is_stop, is_plat = role.startswith("stop"), role.startswith("platform")
            if not (is_stop or is_plat):
                continue
            if typ == "n":
                nd = nodes_by_id.get(ref)
                if nd is None:
                    continue
                p, name = (nd["e"], nd["n"]), nd["tags"].get("name")
            elif typ == "w" and ref in way_point:
                p, name = way_point[ref]
            else:
                continue
            last = stops[-1] if stops else None
            field, other = ("pos", "plat") if is_stop else ("plat", "pos")
            if last is not None and field not in last and other in last and math.hypot(last[other][0] - p[0], last[other][1] - p[1]) < 90.0:
                last[field] = p
                last["name"] = last.get("name") or name
            else:
                stops.append({field: p, "name": name})
        # project the stops onto the route
        flat = [(ri, ki, k) for ri, run in enumerate(runs) for ki, k in enumerate(run)]
        lines = np.array([LineString([(x / SCALE, y / SCALE) for x, y in g.edges[abs(k) - 1]["q"]]) for _, _, k in flat], dtype=object)
        stop_rows = []
        for s in stops:
            p = s.get("pos") or s.get("plat")
            plat = s.get("plat") or s.get("pos")
            if not (x0 <= plat[0] <= x1 and y0 <= plat[1] <= y1):
                continue
            pt = shapely.points(*p)
            d = shapely.distance(pt, lines)
            j = int(np.argmin(d))
            if d[j] > (45.0 if "pos" in s else 70.0):
                st["stops too far from the route"] += 1
                continue
            ri, ki, k = flat[j]
            along = float(lines[j].project(pt))
            if k < 0:
                along = lines[j].length - along
            stop_rows.append([ri, ki, int(round(along * SCALE)), names.index(s.get("name")),
                              int(round(plat[0] * SCALE)), int(round(plat[1] * SCALE))])
        stop_rows.sort(key=lambda row: (row[0], row[1], row[2]))
        if len(stop_rows) < 2:
            # a route that cannot carry anyone from one stop to another inside the baked area
            st["dropped: fewer than 2 stops in the baked area"] += 1
            continue
        o = {"id": r["id"], "t": kind, "ref": t.get("ref") or "", "n": t.get("name") or ""}
        for key, tag in (("from", "from"), ("to", "to")):
            if t.get(tag):
                o[key] = t[tag]
        c = normalize_color(t.get("colour") or t.get("color"))
        if c:
            o["c"] = c
        if r["id"] in masters:
            o["m"] = masters[r["id"]]
        o["runs"] = runs
        o["stops"] = stop_rows
        out.append(o)
        st[kind] += 1
        st["runs"] += len(runs)
        st["stops"] += len(stop_rows)
        if len(runs) == 1:
            st["routes in one run"] += 1
    return out, st


# ----------------------------------------------------------------------------- stage

def build(city: City, cache: Cache, log=print) -> tuple[dict, dict]:
    t0 = time.time()
    tb = city.tile_bounds
    bounds = tb.as_tuple()
    ways = cache.load("ways")
    nodes = cache.load("nodes")
    relations = cache.load("relations") if cache.has("relations") else []
    bridges = cache.load("bridges")
    cuts = bridge_intervals(bridges)
    net = load_network(ways, cache.load_json("streets"))
    names = Names()
    info: dict = {}

    # ---- node tags that matter
    street_flags: dict[int, int] = {}
    gate_nodes: set = set()
    for nd in nodes:
        t = nd["tags"]
        hw = t.get("highway")
        f = 0
        if hw == "traffic_signals":
            f = N_SIGNAL
        elif hw == "crossing":
            f = N_CROSSING
            if t.get("crossing") == "traffic_signals" or is_yes(t.get("crossing:signals")):
                f |= N_CROSSING_SIGNALS
        elif hw == "give_way":
            f = N_GIVE_WAY
        elif hw == "stop":
            f = N_STOP
        if f & (N_SIGNAL | N_GIVE_WAY | N_STOP):
            d = t.get("traffic_signals:direction") or t.get("direction")
            if d == "forward":
                f |= N_FWD
            elif d == "backward":
                f |= N_BWD
        if f:
            street_flags[nd["id"]] = f
        if t.get("barrier") in GATE_BARRIERS:
            gate_nodes.add(nd["id"])

    # ---- streets
    street_segs = [s for s in net if s.fam == "road" or (s.fam == "foot" and not s.tunnel)]
    split = _shared_nodes(street_segs) | set(street_flags)
    streets = Graph("streets", bounds, cuts, split, street_flags)
    served = {m[1] for r in relations if r["tags"].get("route") in ("bus", "trolleybus") for m in r["m"] if m[0] == "w"}
    for s in street_segs:
        a = street_attrs(s, names, served)
        streets.add_way(s.id, s.pts, s.nd, s.cum, a)
    streets.finish()
    # gates: an edge with a gate / bollard / block node on it (or at its end)
    gated_way_s: dict[int, list[float]] = defaultdict(list)
    for s in street_segs:
        for k, nid in enumerate(s.nd):
            if nid in gate_nodes:
                gated_way_s[s.id].append(s.cum[k])
    n_gated = 0
    for wid, ss in gated_way_s.items():
        for k, sa, sb in streets.way_edges.get(wid, ()):
            if any(sa - 0.05 <= v <= sb + 0.05 for v in ss):
                if not streets.edges[k]["f"] & E_GATED:
                    streets.edges[k]["f"] |= E_GATED
                    n_gated += 1
    log(f"  streets: {len(streets.nx)} nodes, {len(streets.edges)} edges, {streets.length_km():.0f} km, "
        f"{n_gated} gated edges ({time.time() - t0:.1f}s)")

    # ---- pavements beside the streets
    resolved = cache.load("buildings_resolved")
    buildings = [r["g"] for r in resolved if not r["part"]]
    roadway = [r["g"] for r in cache.load("roadway") if not r["g"].is_empty]         # one record per surface
    roadway = shapely.union_all(roadway) if roadway else None
    if roadway is not None:
        shapely.prepare(roadway)
    water_polys = [p for w in cache.load("water_final") for p in polygons(w["g"])]
    water_union = unary_union(water_polys) if water_polys else None
    if water_union is not None:
        shapely.prepare(water_union)
    sidewalks = [LineString(s.pts) for s in street_segs if s.fam == "foot" and s.tags.get("footway") == "sidewalk"]
    seg_by_id = {s.id: s for s in net}
    foot_bridges = {b["id"] for b in bridges
                    if any(seg_by_id.get(wid) is not None and seg_by_id[wid].fam == "foot" for wid, _, _ in b["members"])}
    side_st = side_offsets(streets, buildings, roadway, water_union, sidewalks, foot_bridges, log)
    n_median = median_limits(streets)
    log(f"  carriageways drawn closer than their widths (lanes kept right of the shared line): {n_median} edges")
    log(f"  pavements: {dict(side_st)} ({time.time() - t0:.1f}s)")

    # ---- tram, rail, water
    tram_segs = [s for s in net if s.fam == "tram" and not s.tunnel]
    tram = Graph("tram", bounds, cuts, _shared_nodes(tram_segs))
    for s in tram_segs:
        tram.add_way(s.id, s.pts, s.nd, s.cum, {"f": (T_ONEWAY if is_yes(s.tags.get("oneway")) else 0)
                                                | (T_SERVICE if s.tags.get("service") in SERVICE_TRACKS else 0)})
    tram.finish()
    rail_segs = [s for s in net if s.fam == "rail" and not s.tunnel]
    rail = Graph("rail", bounds, cuts, _shared_nodes(rail_segs))
    for s in rail_segs:
        rail.add_way(s.id, s.pts, s.nd, s.cum, {"f": T_SERVICE if s.tags.get("service") in SERVICE_TRACKS else 0})
    rail.finish()

    class _W:           # a waterway line shaped like a Seg, for the graph builder
        def __init__(self, w):
            self.id, self.nd = w["id"], w["nd"]
            xy = w["xy"]
            self.pts = [(xy[k], xy[k + 1]) for k in range(0, len(xy), 2)]
            cum = [0.0]
            for k in range(len(self.pts) - 1):
                cum.append(cum[-1] + math.hypot(self.pts[k + 1][0] - self.pts[k][0], self.pts[k + 1][1] - self.pts[k][1]))
            self.cum = cum
            self.tags = w["tags"]

    water_segs = [_W(w) for w in ways
                  if w["tags"].get("waterway") in WATER_CLASSES and len(w["nd"]) >= 2
                  and w["tags"].get("tunnel") in (None, "no") and w["tags"].get("location") != "underground"]
    water = Graph("water", bounds, {}, _shared_nodes(water_segs))
    for s in water_segs:
        water.add_way(s.id, s.pts, s.nd, s.cum, {"k": WATER_CLASSES.index(s.tags["waterway"]),
                                                 "n": names.index(s.tags.get("name"))})
    water.finish()
    # the dissolved water: the seams between the mapped sections of a river are not banks
    water_widths(water, polygons(water_union) if water_union is not None else [])
    log(f"  tram {len(tram.edges)} edges {tram.length_km():.0f} km, rail {len(rail.edges)} edges "
        f"{rail.length_km():.0f} km, water {len(water.edges)} edges {water.length_km():.0f} km ({time.time() - t0:.1f}s)")

    # ---- routes
    nodes_by_id = {nd["id"]: nd for nd in nodes}
    way_point: dict[int, tuple] = {}
    for w in ways:
        t = w["tags"]
        if t.get("public_transport") == "platform" or t.get("highway") == "platform" or t.get("railway") == "platform":
            xy = w["xy"]
            way_point[w["id"]] = ((sum(xy[0::2]) / (len(xy) // 2), sum(xy[1::2]) / (len(xy) // 2)), t.get("name"))
    for a in cache.load("areas"):
        t = a["tags"]
        if a["id"] > 0 and (t.get("public_transport") == "platform" or t.get("highway") == "platform" or t.get("railway") == "platform"):
            c = a["g"].representative_point()
            way_point.setdefault(a["id"], ((c.x, c.y), t.get("name")))
    routes, route_st = build_routes(relations, nodes_by_id, way_point, streets, tram, seg_by_id, names, bounds, log)
    n_psv = 0
    contra = Counter()
    for r in routes:                    # a closed stretch that a bus or trolleybus route uses is a bus lane
        if r["t"] == "tram":
            continue
        for run in r["runs"]:
            for k in run:
                e = streets.edges[abs(k) - 1]
                if e["f"] & E_PRIVATE and not e["f"] & E_PSV:
                    e["f"] |= E_PSV
                    n_psv += 1
                if (k > 0 and e["lf"] == 0) or (k < 0 and e["lb"] == 0):
                    # a contraflow bus lane: the route is the authority, buses may run against the car one-way
                    t = e["seg"].tags if e.get("seg") is not None else {}
                    tagged = "no" in (t.get("oneway:bus"), t.get("oneway:psv"), t.get("oneway:trolleybus"),
                                      t.get("busway"), t.get("busway:left"), t.get("busway:right")) or \
                        "opposite_lane" in (t.get("busway"), t.get("busway:left"), t.get("busway:right"))
                    contra["tagged" if tagged else "untagged"] += 1
    log(f"  routes: {dict(route_st)}, {n_psv} closed edges opened to public transport, route refs against a car "
        f"one-way: {dict(contra)} ({time.time() - t0:.1f}s)")

    # ---- squares, stations
    squares = []
    for a in cache.load("areas"):
        t = a["tags"]
        if "building" in t or not (t.get("highway") == "pedestrian" or t.get("area:highway") == "pedestrian"):
            continue
        g = shapely.intersection(a["g"], shapely.box(*bounds))
        for p in polygons(shapely.simplify(g, 0.3)):
            if p.area < 150.0:
                continue
            p = shapely.geometry.polygon.orient(p, 1.0)
            rings = [encode_ring([(x * SCALE / 100.0, y * SCALE / 100.0) for x, y in r.coords], 0.0, 0.0, k == 0)
                     for k, r in enumerate([p.exterior, *p.interiors])]
            if rings[0] is None:
                continue
            squares.append({"n": names.index(t.get("name")), "p": [r for r in rings if r is not None]})
    stations = []
    for nd in nodes:
        t = nd["tags"]
        if t.get("railway") not in ("station", "halt") or t.get("station") in ("subway", "light_rail", "monorail") or is_yes(t.get("subway")):
            continue
        if bounds[0] <= nd["e"] <= bounds[2] and bounds[1] <= nd["n"] <= bounds[3]:
            stations.append({"n": names.index(t.get("name")), "x": int(round(nd["e"] * SCALE)), "y": int(round(nd["n"] * SCALE))})

    out = {
        "format": FORMAT,
        "scale": SCALE,
        "bounds": [tb.min_e, tb.min_n, tb.max_e, tb.max_n],
        "names": names.list,
        "streets": streets.encode([("k", "k"), ("n", "n"), ("lf", "lf"), ("lb", "lb"), ("w", "w"), ("sp", "sp"),
                                   ("br", "br"), ("f", "f"), ("sl", "sl"), ("sr", "sr"), ("ml", "ml"), ("pk", "pk")],
                                  STREET_CLASSES),
        "tram": tram.encode([("br", "br"), ("f", "f")]),
        "rail": {**rail.encode([("br", "br"), ("f", "f")]), "stations": stations},
        "water": water.encode([("k", "k"), ("n", "n"), ("w", "w"), ("wn", "wn")], WATER_CLASSES),
        "squares": squares,
        "routes": routes,
    }
    car = sum(1 for e in streets.edges if e["lf"] or e["lb"])
    info = {"streets": {"nodes": len(streets.nx), "edges": len(streets.edges), "km": round(streets.length_km(), 1),
                        "drivableEdges": car, "walkOnEdges": sum(1 for e in streets.edges if e["f"] & E_WALK),
                        "sidesToWalkAlong": side_st.get("sides to walk along", 0) + side_st.get("sides on bridges", 0),
                        "signalNodes": sum(1 for f in streets.nf if f & N_SIGNAL),
                        "crossingNodes": sum(1 for f in streets.nf if f & N_CROSSING),
                        "borderNodes": sum(1 for f in streets.nf if f & N_BORDER), "gatedEdges": n_gated,
                        "medianLimitedEdges": n_median},
            "tram": {"nodes": len(tram.nx), "edges": len(tram.edges), "km": round(tram.length_km(), 1)},
            "rail": {"nodes": len(rail.nx), "edges": len(rail.edges), "km": round(rail.length_km(), 1), "stations": len(stations)},
            "water": {"nodes": len(water.nx), "edges": len(water.edges), "km": round(water.length_km(), 1)},
            "routes": dict(route_st), "squares": len(squares), "names": len(names.list)}
    return out, info


def run(city: City, cache: Cache, log=print) -> dict:
    t0 = time.time()
    out, info = build(city, cache, log)
    city.out_dir.mkdir(parents=True, exist_ok=True)
    size = write_vwz(city.out_dir / "nav.vwz", out)
    info["bytes"] = size
    cache.save_json("nav_info", info)
    log(f"  nav: {size / 1e6:.2f} MB -> {city.out_dir / 'nav.vwz'} ({time.time() - t0:.1f}s)")
    return info


# ----------------------------------------------------------------------------- reading (tools, tests, validator)

def edge_points(g: dict, scale: float = SCALE) -> list[list[tuple[float, float]]]:
    """Decode the polylines of a Graph object: one list of (e, n) metres per edge."""
    nx, ny = g["nodes"]["x"], g["nodes"]["y"]
    ea, eb, pn, pl = g["edges"]["a"], g["edges"]["b"], g["edges"]["pn"], g["pl"]
    out = []
    o = 0
    for k in range(len(ea)):
        x, y = nx[ea[k]], ny[ea[k]]
        pts = [(x / scale, y / scale)]
        for _ in range(pn[k]):
            x += pl[o]
            y += pl[o + 1]
            o += 2
            pts.append((x / scale, y / scale))
        pts.append((nx[eb[k]] / scale, ny[eb[k]] / scale))
        out.append(pts)
    return out
