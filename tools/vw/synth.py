"""Stage `synth`: props that OpenStreetMap does not map, marked `g: 1` (docs/data-format.md, "Prop").

  * trees in parks, gardens, woods and cemeteries that have no (or few) mapped trees;
  * street lamps along lit streets and park lamps along park paths, where no mapped lamp stands nearby;
  * crossings: stage `features` already bakes every `highway=crossing` node of a carriageway; this stage only
    counts the nodes without a prop (tram-track and foot-only crossings) and adds nothing.

Everything is deterministic: positions come from a global lattice jittered by hashes of the OSM id of the area
or way, never from a random generator. Nothing is placed inside a building, on the roadway, in water, on a
bridge deck or next to a mapped object of the same kind.

Cache layer written: `layer_synth` (tile layer with `props`), `synth_info` (JSON counts).
"""
from __future__ import annotations

import math
import time
from collections import Counter, defaultdict

import numpy as np
import shapely
from shapely.geometry import LineString, box
from shapely.ops import unary_union

from .config import TILE_SIZE, City
from .geo import bearing_deg, point_in_tile, unit_hash, wrap_bearing
from .geom import line_substring, polygons
from .ground import area_kind, bridge_intervals
from .roads import Seg, load_network
from .store import Cache
from .tags import is_yes
from .tiles import TileLayer

# ----------------------------------------------------------------------------- trees

#: planting classes in priority order (a class never plants inside an area of an earlier class).
#: spacing: lattice step, m.  keep: share of lattice points that get a tree (the rest are clearings).
#: clump: wavelength of the clearing pattern, m.  h: height range.  needle: base share of conifers, where the map
#: gives no `leaf_type` (see `needle_share`): none in parks and gardens, which are limes, oaks, maples and elms
#: (docs/style/street.md 11.2); a few in the woods outside them and in the cemeteries [E].
TREE_CLASSES = {
    "forest":   {"spacing": 7.5, "keep": 0.88, "clump": 70.0, "h": (13.0, 25.0), "crown": (0.17, 0.25), "needle": 0.08},
    "cemetery": {"spacing": 8.5, "keep": 0.70, "clump": 55.0, "h": (11.0, 22.0), "crown": (0.20, 0.30), "needle": 0.06},
    "garden":   {"spacing": 8.0, "keep": 0.60, "clump": 28.0, "h": (7.0, 17.0), "crown": (0.22, 0.32), "needle": 0.0},
    "park":     {"spacing": 9.5, "keep": 0.55, "clump": 42.0, "h": (11.0, 23.0), "crown": (0.21, 0.31), "needle": 0.0},
}
#: share of conifers where the map says what grows: `leaf_type` of the area, or of the park around it
NEEDLE_TAG = {"broadleaved": 0.0, "mixed": 0.3, "needleleaved": 0.95}
#: a park or garden of which this share is mapped as wood: the mapper drew where the trees stand, so that what is left
#: of it is open lawn and gets none (the great lawn of the Mikhailovsky Garden, the round lawns of the Alexander Garden)
WOODS_DRAWN = 0.2
#: m2: a wood smaller than this outside of a park is a grove of a square or a courtyard: broad-leaved like the parks
TOWN_GROVE = 20_000.0
TREE_ORDER = ("forest", "cemetery", "garden", "park")
#: overlay kinds where no tree is planted even inside a park: mapped lawns stay open (the Field of Mars is a
#: park and a lawn), and so do sports grounds, playgrounds, flower beds, squares and car parks
OPEN_KINDS = {"grass", "pitch", "playground", "flowerbed", "parking", "platform", "sand", "pedestrian", "steps",
              "railway", "construction", "industrial", "pier"}
#: of these, ground that people use: a trunk keeps off its edge too
HARD_KINDS = {"pitch", "playground", "parking", "platform", "pedestrian", "steps", "pier"}
TREE_FROM_HARD = 0.8         # m from the edge of such ground
TREE_FROM_BUILDING = 3.0     # m from a wall to the trunk
TREE_FROM_ROADWAY = 1.5
TREE_FROM_WATER = 2.0
TREE_FROM_TREE = 5.0         # m from a mapped tree (or a tree of a mapped tree row)
TREE_FROM_PATH = 1.0         # m from the edge of a path
TREE_FROM_PROP = 3.0         # fountains, memorials, artworks, benches' neighbourhood is left alone
MAPPED_ENOUGH = 0.4          # an area with this share of the expected trees already mapped is left as mapped
AREA_MIN = 150.0             # m², smaller planting areas are ignored

# ----------------------------------------------------------------------------- lamps

LAMP_KERB = 0.6              # m from the kerb face (docs/style/street.md 6.3)
#: A spot at `hw + LAMP_KERB` that lies on the baked roadway (a mapped carriageway area, a way drawn off the middle
#: of its carriageway, a side lane merged into it) walks out along its normal in steps of KERB_STEP until it leaves
#: the roadway, at most KERB_SEARCH, and then stands LAMP_KERB behind that edge. Without this the north kerb of
#: Nevsky between the Moika and the Griboyedov canal had no lamp at all: its carriageway area is 0.4 to 1.1 m wider
#: than the 4 lanes of the way.
KERB_SEARCH = 4.0
KERB_STEP = 0.25
#: ... but only where at least this many spots in a row find that edge: a lone spot in the kerb radius of a
#: junction corner stays where it was (rejected), so that corners keep the rhythm of the street.
KERB_RUN = 3
#: A side of a street mapped as two one-way carriageways that faces the other carriageway (a parallel way of the
#: same name within this many metres beyond its kerb) is the median, not a kerb: its lamps form a row of their own.
MEDIAN_PROBE = 30.0
LAMP_STEP = 2.5              # m between candidate positions along a street
LAMP_FROM_ARCH = 3.0         # never in front of a carriage arch
WALL_SNAP = 2.0              # a lamp whose spot is in or at a building moves at most this far onto the wall
WATER_PROBE = 8.0            # a kerb with water within this distance behind it is the water side of an embankment
MAIN = {"motorway", "trunk", "primary", "secondary", "motorway_link", "trunk_link", "primary_link", "secondary_link"}
ORDINARY = {"tertiary", "tertiary_link", "unclassified", "residential", "road"}
#: streets of these classes are lit in a city even when OSM has no `lit` tag (`lit=no` is respected)
LIT_BY_DEFAULT = MAIN | ORDINARY | {"living_street", "pedestrian"}


def vhash(*cols, seed: int = 0) -> np.ndarray:
    """Deterministic 32-bit hash of integer arrays (broadcast together), as uint64 values below 2**32."""
    M = np.uint64(0xFFFFFFFF)
    arrs = np.broadcast_arrays(*[np.asarray(c, dtype=np.int64) for c in cols])
    h = np.full(arrs[0].shape, (int(seed) * 0x9E3779B1 + 0x7F4A7C15) & 0xFFFFFFFF, dtype=np.uint64)
    for a in arrs:
        v = a.astype(np.uint64)
        v = (v ^ (v >> np.uint64(32))) & M
        h = (h ^ v) & M
        h = (h * np.uint64(0x85EBCA6B)) & M
        h ^= h >> np.uint64(13)
        h = (h * np.uint64(0xC2B2AE35)) & M
        h ^= h >> np.uint64(16)
    return h


def vunit(*cols, seed: int = 0) -> np.ndarray:
    """Deterministic values in [0, 1)."""
    return vhash(*cols, seed=seed).astype(np.float64) / 4294967296.0


def value_noise(x: np.ndarray, y: np.ndarray, wavelength: float, seed: int) -> np.ndarray:
    """Smooth noise in [0, 1) with the given wavelength (bilinear value noise with a smoothstep kernel)."""
    gx, gy = x / wavelength, y / wavelength
    ix, iy = np.floor(gx).astype(np.int64), np.floor(gy).astype(np.int64)
    fx, fy = gx - ix, gy - iy
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    v00, v10 = vunit(ix, iy, seed=seed), vunit(ix + 1, iy, seed=seed)
    v01, v11 = vunit(ix, iy + 1, seed=seed), vunit(ix + 1, iy + 1, seed=seed)
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy


def _near(tree, x, y, dist: float) -> np.ndarray:
    """Mask of the points within `dist` of any geometry of the STRtree (0 = inside or touching)."""
    out = np.zeros(len(x), dtype=bool)
    if tree is None or not len(x):
        return out
    pts = shapely.points(x, y)
    if dist <= 0:
        qi, _ = tree.query(pts, predicate="intersects")
    else:
        qi, _ = tree.query(pts, predicate="dwithin", distance=dist)
    out[qi] = True
    return out


def _in_poly(prepared, x, y, clearance: float = 0.0) -> np.ndarray:
    """Mask of the points inside a (prepared) polygon, or within `clearance` of it (tested on a ring of 8 points)."""
    if prepared is None or not len(x):
        return np.zeros(len(x), dtype=bool)
    out = shapely.contains_xy(prepared, x, y)
    if clearance > 0:
        for k in range(8):
            a = math.pi / 4 * k
            out |= shapely.contains_xy(prepared, x + clearance * math.cos(a), y + clearance * math.sin(a))
    return out


class Grid:
    """Spatial hash of points for "is anything within r" queries during greedy placement."""

    def __init__(self, cell: float):
        self.cell = cell
        self.cells: dict[tuple[int, int], list] = defaultdict(list)

    def add(self, x: float, y: float, tag=None) -> None:
        self.cells[(math.floor(x / self.cell), math.floor(y / self.cell))].append((x, y, tag))

    def any_within(self, x: float, y: float, r: float, tag=None, r_tag: float = 0.0) -> bool:
        """True when a point lies within `r`, or a point with the same `tag` within `r_tag`."""
        rr = max(r, r_tag)
        c = self.cell
        i0, i1 = math.floor((x - rr) / c), math.floor((x + rr) / c)
        j0, j1 = math.floor((y - rr) / c), math.floor((y + rr) / c)
        r2, rt2 = r * r, r_tag * r_tag
        for i in range(i0, i1 + 1):
            for j in range(j0, j1 + 1):
                for px, py, pt in self.cells.get((i, j), ()):
                    d2 = (px - x) ** 2 + (py - y) ** 2
                    if d2 < r2 or (tag is not None and pt == tag and d2 < rt2):
                        return True
        return False


class World:
    """Everything the placement rules test against, loaded once."""

    def __init__(self, city: City, cache: Cache):
        T = TILE_SIZE
        tb = city.tile_bounds
        self.bounds = tb
        self.box = box(*tb.as_tuple())
        roadway = [r["g"] for r in cache.load("roadway") if not r["g"].is_empty]     # one record per surface
        self.roadway = shapely.union_all(roadway) if roadway else None
        if self.roadway is not None:
            shapely.prepare(self.roadway)
        water = [w["g"] for w in cache.load("water_final")]
        self.water = unary_union(water) if water else None
        if self.water is not None:
            shapely.prepare(self.water)
        resolved = cache.load("buildings_resolved")
        self.buildings = [r["g"] for r in resolved if not r["part"] or r["a"].get("b") is None]
        self.btree = shapely.STRtree(self.buildings) if self.buildings else None
        bridges = cache.load("bridges")
        self.cuts = bridge_intervals(bridges)
        decks = [b["g"] for b in bridges]
        self.decks = shapely.STRtree(decks) if decks else None
        self.net = load_network(cache.load("ways"), cache.load_json("streets"))
        self.areas = cache.load("areas")
        self.nodes = cache.load("nodes")
        self.ways_raw = None
        # mapped props of stage `features`
        self.mapped: dict[str, list[tuple[float, float]]] = defaultdict(list)
        self.basins: list[tuple[float, float, float]] = []      # fountains: e, n, radius
        if cache.has("layer_features"):
            for key, fields in cache.load_json("layer_features").items():
                i, j = (int(v) for v in key.split("_"))
                for p in fields.get("props", ()):
                    self.mapped[p["k"]].append((i * T + p["x"] / 100.0, j * T + p["y"] / 100.0))
                    if p["k"] == "fountain":
                        self.basins.append((*self.mapped["fountain"][-1], p.get("r", 0.0)))
        #: OSM ids of parks whose own ground gets no trees (city.json `planting.open`)
        self.open_parks = {int(v) for v in city.cfg.get("planting", {}).get("open", {})}
        #: rows of trees along ways of the map that has no trees there (city.json `planting.rows`)
        self.rows = city.cfg.get("planting", {}).get("rows", [])

    def inside_bounds(self, x, y) -> np.ndarray:
        b = self.bounds
        return (x >= b.min_e + 0.01) & (x <= b.max_e - 0.01) & (y >= b.min_n + 0.01) & (y <= b.max_n - 0.01)


# ----------------------------------------------------------------------------- trees

def needle_share(cfg: dict, aid: int, leaf: str | None, garden: bool) -> float:
    """Share of conifers among the trees planted in an area. `leaf`: the `leaf_type` the map gives it (or, when it
    gives none, the park round it); `garden`: the area is a park or a garden, lies in one, or is a TOWN_GROVE."""
    if leaf in NEEDLE_TAG:
        return NEEDLE_TAG[leaf]
    if garden:
        return 0.0
    return min(0.9, cfg["needle"] * (0.3 + 1.4 * unit_hash("needle", aid)))


def _along(seg: Seg, at: float) -> tuple[float, float]:
    """The point `at` metres along a way."""
    at = min(max(at, 0.0), seg.length)
    k = 0
    while k < len(seg.cum) - 2 and seg.cum[k + 1] < at:
        k += 1
    t = (at - seg.cum[k]) / ((seg.cum[k + 1] - seg.cum[k]) or 1.0)
    (x0, y0), (x1, y1) = seg.pts[k], seg.pts[k + 1]
    return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t


def plant_trees(w: World, log=print) -> tuple[list[dict], dict]:
    t0 = time.time()
    by_class: dict[str, list[tuple[int, object]]] = defaultdict(list)
    open_polys, hard_polys = [], []
    leaf: dict[int, str] = {}                                   # area id -> its `leaf_type`
    woods = []
    parks: list[tuple[int, object]] = []                        # whole parks and gardens (a cemetery is none)
    for a in w.areas:
        if a["tags"].get("leaf_type"):
            leaf[a["id"]] = a["tags"]["leaf_type"]
        ks = area_kind(a["tags"])
        if a["tags"].get("leisure") in ("park", "garden"):
            parks.append((a["id"], a["g"]))
        if ks is None:
            continue
        kind = ks[0]
        if kind == "forest":
            woods.append(a["g"])
        if kind in HARD_KINDS:
            hard_polys.extend(polygons(a["g"]))
        if kind in TREE_CLASSES:
            g = shapely.intersection(a["g"], w.box)
            for p in polygons(g):
                if p.area >= AREA_MIN:
                    by_class[kind].append((a["id"], p))
        elif kind in OPEN_KINDS:
            open_polys.extend(polygons(a["g"]))
    open_tree = shapely.STRtree(open_polys) if open_polys else None
    hard_tree = shapely.STRtree(hard_polys) if hard_polys else None
    # parks whose groves are drawn: the rest of them is lawn
    park_tree = shapely.STRtree([g for _, g in parks]) if parks else None
    drawn = set(w.open_parks)
    if woods and parks:
        wood_tree = shapely.STRtree(woods)
        for pid, g in parks:
            hit = wood_tree.query(g, predicate="intersects")
            if len(hit):
                land = g if w.water is None else shapely.difference(g, w.water)
                grove = shapely.intersection(shapely.union_all([woods[k] for k in hit]), land)
                if grove.area >= WOODS_DRAWN * max(land.area, 1.0):
                    drawn.add(pid)

    def park_of(poly):
        """Index in `parks` of the park or garden that holds most of `poly`, None: it lies in none."""
        best, area = None, 0.5 * poly.area
        for k in (park_tree.query(poly, predicate="intersects") if park_tree is not None else ()):
            a = shapely.intersection(parks[k][1], poly).area
            if a > area:
                best, area = int(k), a
        return best
    # paths, rails: (line, clearance from the centre line)
    lines, clear = [], []
    for s in w.net:
        if s.tunnel:
            continue
        if s.fam == "foot":
            lines.append(LineString(s.pts))
            clear.append(s.hw + TREE_FROM_PATH)
        elif s.fam in ("rail", "tram"):
            lines.append(LineString(s.pts))
            clear.append(3.2)
    line_arr = np.array(lines, dtype=object)
    clear_arr = np.array(clear)
    line_tree = shapely.STRtree(line_arr) if len(lines) else None
    max_clear = float(clear_arr.max()) if len(clear) else 0.0
    mapped_trees = w.mapped.get("tree", [])
    mt_tree = shapely.STRtree(shapely.points(mapped_trees)) if mapped_trees else None
    keep_off = [p for k in ("fountain", "memorial", "artwork", "lamp", "stop", "subway", "bench") for p in w.mapped.get(k, ())]
    ko_tree = shapely.STRtree(shapely.points(keep_off)) if keep_off else None
    basins = [shapely.points(e, n).buffer(r) for e, n, r in w.basins if r > 0]
    basin_tree = shapely.STRtree(basins) if basins else None

    placed = Grid(8.0)
    out: list[dict] = []
    stats = {"areas": Counter(), "trees": Counter(), "left as mapped": Counter(),
             "lawns of parks with their groves drawn": Counter(), "conifers": Counter()}
    higher: list = []                       # polygons of the classes already planted
    for kind in TREE_ORDER:
        cfg = TREE_CLASSES[kind]
        S = cfg["spacing"]
        higher_tree = shapely.STRtree(higher) if higher else None
        for aid, poly in sorted(by_class.get(kind, ()), key=lambda t: (t[0], -t[1].area)):
            stats["areas"][kind] += 1
            if kind != TREE_ORDER[-1]:
                higher.append(poly)             # later classes keep out, whatever happens to this area
            if aid in drawn and kind != "forest":
                stats["lawns of parks with their groves drawn"][kind] += 1
                continue
            minx, miny, maxx, maxy = poly.bounds
            ix = np.arange(math.floor(minx / S), math.floor(maxx / S) + 1)
            iy = np.arange(math.floor(miny / S), math.floor(maxy / S) + 1)
            if len(ix) * len(iy) > 4_000_000:
                continue
            gx, gy = np.meshgrid(ix, iy)
            gx, gy = gx.ravel(), gy.ravel()
            x = (gx + 0.5 + 0.7 * (vunit(gx, gy, seed=aid) - 0.5)) * S
            y = (gy + 0.5 + 0.7 * (vunit(gy, gx, 1, seed=aid) - 0.5)) * S
            shapely.prepare(poly)
            m = shapely.contains_xy(poly, x, y) & w.inside_bounds(x, y)
            gx, gy, x, y = gx[m], gy[m], x[m], y[m]
            if not len(x):
                continue
            n_lattice = len(x)
            # an area whose trees are mapped is left as mapped
            n_mapped = 0
            if mt_tree is not None:
                n_mapped = len(mt_tree.query(poly, predicate="intersects"))
            if n_mapped >= MAPPED_ENOUGH * cfg["keep"] * n_lattice and n_mapped >= 3:
                stats["left as mapped"][kind] += 1
                continue
            bad = _near(higher_tree, x, y, 0.0)
            bad |= _near(open_tree, x, y, 0.0)
            bad |= _near(hard_tree, x, y, TREE_FROM_HARD)
            bad |= _near(basin_tree, x, y, TREE_FROM_PROP)
            bad |= _near(w.btree, x, y, TREE_FROM_BUILDING)
            bad |= _in_poly(w.roadway, x, y, TREE_FROM_ROADWAY)
            bad |= _in_poly(w.water, x, y, TREE_FROM_WATER)
            bad |= _near(w.decks, x, y, 1.0)
            bad |= _near(mt_tree, x, y, TREE_FROM_TREE)
            bad |= _near(ko_tree, x, y, TREE_FROM_PROP)
            if line_tree is not None:
                pts = shapely.points(x, y)
                qi, li = line_tree.query(pts, predicate="dwithin", distance=max_clear)
                if len(qi):
                    d = shapely.distance(pts[qi], line_arr[li])
                    bad[qi[d < clear_arr[li]]] = True
            # clearings: keep the share `keep` of the lattice with the highest noise, so that trees stand in
            # groups; a little salt so that the edge of a group is ragged
            noise = value_noise(x, y, cfg["clump"], seed=aid) + 0.18 * (vunit(gx, gy, 2, seed=aid) - 0.5)
            if n_lattice >= 12:
                thr = np.quantile(noise, 1.0 - cfg["keep"])
                bad |= noise < thr
            else:
                bad |= vunit(gx, gy, 3, seed=aid) > cfg["keep"]
            ok = ~bad
            gx, gy, x, y = gx[ok], gy[ok], x[ok], y[ok]
            if not len(x):
                continue
            # size: groups of similar height, individuals vary; conifers by area
            h0, h1 = cfg["h"]
            grp = value_noise(x, y, 35.0, seed=aid + 7)
            u = vunit(gx, gy, 4, seed=aid)
            h = h0 + (h1 - h0) * np.clip(0.65 * grp + 0.35 * u + 0.1 * (u - 0.5), 0.0, 1.0)
            c0, c1 = cfg["crown"]
            cr = np.clip(h * (c0 + (c1 - c0) * vunit(gx, gy, 5, seed=aid)), 1.2, 7.0)
            pk = park_of(poly)
            needle = vunit(gx, gy, 6, seed=aid) < needle_share(
                cfg, aid, leaf.get(aid) or (leaf.get(parks[pk][0]) if pk is not None else None),
                pk is not None or (kind == "forest" and poly.area < TOWN_GROVE))
            for k in range(len(x)):
                px, py = float(x[k]), float(y[k])
                if placed.any_within(px, py, 0.55 * S):
                    continue                    # overlapping areas of one class
                placed.add(px, py)
                nd = bool(needle[k])
                out.append({"k": "tree", "e": px, "n": py, "h": round(float(h[k]), 1),
                            "cr": round(float(cr[k]) * (0.62 if nd else 1.0), 1), "lt": "n" if nd else "b"})
                stats["trees"][kind] += 1
                stats["conifers"][kind] += nd
    # rows along the paths of boulevards (docs/style/street.md 11.1), `off` metres to either side of the path
    by_id = {sg.id: sg for sg in w.net} if w.rows else {}
    for row in w.rows:
        h0, h1 = row["h"]
        for wid in row["ways"]:
            sg = by_id.get(wid)
            if sg is None or sg.length < row["step"]:
                continue
            n = int((sg.length - 2.0) // row["step"])
            for q in range(n + 1):
                at = (sg.length - n * row["step"]) / 2.0 + q * row["step"]
                a, b = _along(sg, at - 0.5), _along(sg, at + 0.5)
                ln = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
                for side in (-1, 1):
                    u = unit_hash("row", wid, q, side)
                    px = (a[0] + b[0]) / 2.0 - (b[1] - a[1]) / ln * row["off"] * side
                    py = (a[1] + b[1]) / 2.0 + (b[0] - a[0]) / ln * row["off"] * side
                    x, y = np.array([px]), np.array([py])
                    if (_near(hard_tree, x, y, 0.3)[0] or _near(w.btree, x, y, TREE_FROM_BUILDING)[0]
                            or _in_poly(w.roadway, x, y, 0.8)[0] or _near(mt_tree, x, y, 4.0)[0]
                            or _near(ko_tree, x, y, 1.0)[0] or placed.any_within(px, py, 3.0)):
                        continue
                    placed.add(px, py)
                    h = h0 + (h1 - h0) * u
                    out.append({"k": "tree", "e": px, "n": py, "h": round(h, 1), "cr": round(h * 0.23, 1), "lt": "b"})
                    stats["trees"]["row"] += 1
    log(f"  trees: {sum(stats['trees'].values())} planted {dict(stats['trees'])} in areas {dict(stats['areas'])}; "
        f"left as mapped: {dict(stats['left as mapped'])}; open lawns of parks whose groves are drawn: "
        f"{dict(stats['lawns of parks with their groves drawn'])}; conifers {dict(stats['conifers'])}; "
        f"{len(mapped_trees)} mapped trees respected "
        f"({time.time() - t0:.1f}s)")
    return out, {"trees": dict(stats["trees"]), "treeAreas": dict(stats["areas"]),
                 "treeAreasLeftAsMapped": dict(stats["left as mapped"]),
                 "openLawns": dict(stats["lawns of parks with their groves drawn"]),
                 "conifers": dict(stats["conifers"])}


# ----------------------------------------------------------------------------- lamps

def _ground_stretches(seg: Seg, cuts: dict) -> list[list[tuple[float, float]]]:
    """The parts of a way that are not on a bridge."""
    iv = sorted((a, b) for a, b, _ in cuts.get(seg.id, ()))
    if not iv:
        return [seg.pts]
    out = []
    s = 0.0
    for a, b in iv:
        if a - s > 1.0:
            sub = line_substring(seg.pts, s, a)
            if len(sub) >= 2:
                out.append(sub)
        s = max(s, b)
    if seg.length - s > 1.0:
        sub = line_substring(seg.pts, s, seg.length)
        if len(sub) >= 2:
            out.append(sub)
    return out


def _sample(pts: list[tuple[float, float]], step: float, start: float):
    """Points and unit directions every `step` metres along a polyline, starting at `start`."""
    p = np.asarray(pts, dtype=float)
    d = np.diff(p, axis=0)
    seg = np.hypot(d[:, 0], d[:, 1])
    keep = seg > 1e-9
    if not keep.any():
        return np.zeros(0), np.zeros(0), np.zeros(0), np.zeros(0), np.zeros(0)
    cum = np.concatenate([[0.0], np.cumsum(seg)])
    L = cum[-1]
    s = np.arange(start, L, step)
    if not len(s):
        s = np.array([L / 2])
    k = np.clip(np.searchsorted(cum, s, side="right") - 1, 0, len(seg) - 1)
    while (seg[k] <= 1e-9).any():                   # zero-length segments: step to the next real one
        z = seg[k] <= 1e-9
        k[z] = np.minimum(k[z] + 1, len(seg) - 1)
        if (seg[k[z]] <= 1e-9).all() and (k[z] == len(seg) - 1).all():
            break
    t = np.clip((s - cum[k]) / np.maximum(seg[k], 1e-9), 0.0, 1.0)
    x = p[k, 0] + d[k, 0] * t
    y = p[k, 1] + d[k, 1] * t
    ux = d[k, 0] / np.maximum(seg[k], 1e-9)
    uy = d[k, 1] / np.maximum(seg[k], 1e-9)
    return s, x, y, ux, uy


def street_is_lit(seg: Seg) -> bool:
    """`lit=yes`, or an untagged street of a class that a city lights. Service ways only when tagged."""
    lit = seg.tags.get("lit")
    if lit in ("no", "disused"):
        return False
    if is_yes(lit) or lit in ("24/7", "automatic", "limited", "sunset-sunrise", "interval"):
        return True
    return lit is None and seg.r["k"] in LIT_BY_DEFAULT


def lamp_rule(seg: Seg) -> tuple[str, float, float]:
    """(sides: "both" | "one", exclusion radius to any lamp, spacing within one row) for a lit way.

    Two rows are staggered: a lamp keeps `row` from the lamps of its own row and far enough from every other
    lamp that the first free spot on the opposite kerb is half a spacing further along the street.
    """
    k = seg.r["k"]
    across = 2.0 * (seg.hw + LAMP_KERB)
    if k == "pedestrian":
        return "both", 0.98 * math.hypot(across, 8.5), 17.0
    if k in MAIN or seg.r["w"] >= 11.0:
        return "both", 0.98 * math.hypot(across, 16.0), 32.0
    if k == "living_street":
        return "one", 22.0, 22.0
    return "one", 28.0, 28.0


def median_sides(net: list[Seg], segs: list[Seg]) -> list[set[int]]:
    """For each way of `segs`, the sides (+1 left, -1 right of its direction) that face another carriageway of the
    same street: a parallel road way of the same name within MEDIAN_PROBE metres beyond the kerb, at two of three
    probes along the way. Those sides are the median of a dual carriageway, not a kerb of the street."""
    out: list[set[int]] = [set() for _ in segs]
    named = [s for s in net if s.fam == "road" and not s.tunnel and s.r.get("n") and len(s.pts) >= 2]
    if not named or not segs:
        return out
    lines = [LineString(s.pts) for s in named]
    tree = shapely.STRtree(lines)
    rays, owner = [], []
    for n, seg in enumerate(segs):
        if not seg.r.get("n") or len(seg.pts) < 2:
            continue
        line = LineString(seg.pts)
        for f in (0.25, 0.5, 0.75):
            p = line.interpolate(f, normalized=True)
            a = line.interpolate(max(0.0, f * line.length - 1.0))
            b = line.interpolate(min(line.length, f * line.length + 1.0))
            dx, dy = b.x - a.x, b.y - a.y
            d = math.hypot(dx, dy)
            if d < 1e-6:
                continue
            ux, uy = dx / d, dy / d
            for side in (1, -1):
                nx, ny = -uy * side, ux * side
                r0, r1 = seg.hw, seg.hw + LAMP_KERB + MEDIAN_PROBE
                rays.append(LineString([(p.x + nx * r0, p.y + ny * r0), (p.x + nx * r1, p.y + ny * r1)]))
                owner.append((n, side, ux, uy))
    if not rays:
        return out
    qi, ti = tree.query(rays, predicate="intersects")
    hits: dict[tuple[int, int], set[int]] = defaultdict(set)
    for q, t in zip(qi, ti):
        n, side, ux, uy = owner[q]
        seg, other = segs[n], named[t]
        if other.id == seg.id or other.r.get("n") != seg.r.get("n"):
            continue
        # parallel at the crossing point: a connector of the same name across the median does not count
        x = rays[q].intersection(lines[t])
        if x.is_empty:
            continue
        x = x if x.geom_type == "Point" else x.representative_point()
        s = lines[t].project(x)
        a, b = lines[t].interpolate(max(0.0, s - 1.0)), lines[t].interpolate(min(lines[t].length, s + 1.0))
        d = math.hypot(b.x - a.x, b.y - a.y)
        if d > 1e-6 and abs((b.x - a.x) * ux + (b.y - a.y) * uy) / d >= 0.7:
            hits[(n, side)].add(q)
    for (n, side), probes in hits.items():
        if len(probes) >= 2:
            out[n].add(side)
    return out


def place_lamps(w: World, log=print) -> tuple[list[dict], dict]:
    t0 = time.time()
    mapped = w.mapped.get("lamp", [])
    grid = Grid(16.0)
    for x, y in mapped:
        grid.add(x, y)
    passages = [LineString(s.pts) for s in w.net if s.passage and len(s.pts) >= 2]
    arch_tree = shapely.STRtree(passages) if passages else None
    b_arr = np.array(w.buildings, dtype=object)
    b_edge = shapely.boundary(b_arr) if len(b_arr) else b_arr

    # ---- parks: paths inside parks and gardens
    park_polys = []
    for a in w.areas:
        ks = area_kind(a["tags"])
        if ks and ks[0] in ("park", "garden") and a["g"].area >= 400.0:
            park_polys.extend(polygons(a["g"]))
    park_union = unary_union(park_polys) if park_polys else None
    if park_union is not None:
        shapely.prepare(park_union)

    jobs = []           # (order key, seg, sides, radius, row spacing, lamp type, offset)
    for seg in w.net:
        if seg.tunnel or seg.passage or seg.length < 4.0:
            continue
        if seg.fam == "road" or (seg.fam == "foot" and seg.r["k"] == "pedestrian"):
            if not street_is_lit(seg):
                continue
            sides, radius, row = lamp_rule(seg)
            jobs.append(((0, -seg.rank, seg.r.get("n", ""), seg.id), seg, sides, radius, row, "street", seg.hw + LAMP_KERB))
        elif seg.fam == "foot" and park_union is not None and seg.r["k"] in ("footway", "path", "cycleway"):
            lit = seg.tags.get("lit")
            if lit in ("no", "disused") or seg.tags.get("footway") in ("sidewalk", "crossing"):
                continue
            if seg.r["k"] == "path" and not is_yes(lit):
                continue
            # most of the path lies in the park: two of three points along it (not its ends, which often sit
            # exactly on the park's edge)
            probes = shapely.line_interpolate_point(LineString(seg.pts), [0.2, 0.5, 0.8], normalized=True)
            if shapely.contains(park_union, probes).sum() < 2:
                continue
            radius = 22.0 if is_yes(lit) else 30.0
            jobs.append(((1, 0, seg.r.get("n", ""), seg.id), seg, "alt", radius, radius, "park", seg.hw + 0.5))
    jobs.sort(key=lambda j: j[0])

    # ---- candidates, vectorised validity
    # A row of lamps is named by the street and by the geographic side of it (not by left / right of the way,
    # which flips wherever mappers reversed a way), so that the rhythm continues across OSM way splits.
    # The two inner sides of a street mapped as two one-way carriageways are its median: one row of their own, so
    # that the median row of one carriageway does not take the place of the far kerb's row (same geographic side).
    both = [jn for jn, j in enumerate(jobs) if j[2] == "both" and j[5] == "street"]
    med = dict(zip(both, median_sides(w.net, [jobs[jn][1] for jn in both])))
    cx, cy, cd, cjob, cside, cs, cseq, wx, wy, cnx, cny, cmed = [], [], [], [], [], [], [], [], [], [], [], []
    geo = []            # per job: {side: geographic side label}
    prefer_side = []    # per job: the side of a single row
    seq = 0
    for jn, (_, seg, sides, radius, row, typ, off) in enumerate(jobs):
        name = seg.r.get("n") or seg.id
        theta = 2 * math.pi * unit_hash("lampside", name)
        tx, ty = math.cos(theta), math.sin(theta)
        ex, ey = seg.pts[-1][0] - seg.pts[0][0], seg.pts[-1][1] - seg.pts[0][1]
        prefer = 1 if (-ey * tx + ex * ty) >= 0 else -1            # +1: left of the way direction
        labels = {prefer: (name, 1), -prefer: (name, -1)}
        for side in med.get(jn, ()):
            labels[side] = (name, "median")
        geo.append(labels)
        prefer_side.append(prefer)
        phase = LAMP_STEP * unit_hash("lampphase", seg.id)
        for pts in _ground_stretches(seg, w.cuts):
            s, x, y, ux, uy = _sample(pts, LAMP_STEP, phase)
            if not len(s):
                continue
            seq += 1
            for side in (1, -1):
                nx, ny = -uy * side, ux * side                     # towards that side
                cx.append(x + nx * off)
                cy.append(y + ny * off)
                cnx.append(nx)
                cny.append(ny)
                cmed.append(np.full(len(s), side in med.get(jn, ()) or typ != "street"))
                wx.append(x + nx * (off + WATER_PROBE))
                wy.append(y + ny * (off + WATER_PROBE))
                cd.append((np.degrees(np.arctan2(-nx, -ny)) + 360.0) % 360.0)   # bearing back towards the way
                cjob.append(np.full(len(s), jn))
                cside.append(np.full(len(s), side))
                cs.append(s)
                cseq.append(np.full(len(s), seq))
    if not cx:
        return [], {"lamps": {}}
    cx, cy, cd = np.concatenate(cx), np.concatenate(cy), np.concatenate(cd)
    cnx, cny, still = np.concatenate(cnx), np.concatenate(cny), np.concatenate(cmed)
    cjob, cside, cs, cseq = np.concatenate(cjob), np.concatenate(cside), np.concatenate(cs), np.concatenate(cseq)
    n_cand = len(cx)
    # A kerb spot on the roadway walks out to the kerb (a median spot and a park lamp do not: a median lamp stands
    # only where there is a real median, and a park path has no kerb).
    walked = np.zeros(n_cand, dtype=bool)
    if w.roadway is not None:
        idx = np.nonzero(~still & shapely.contains_xy(w.roadway, cx, cy))[0]
        found = np.full(len(idx), -1.0)
        for k in range(1, int(round(KERB_SEARCH / KERB_STEP)) + 1):
            todo = np.nonzero(found < 0)[0]
            if not len(todo):
                break
            g, t = idx[todo], k * KERB_STEP
            off_road = ~shapely.contains_xy(w.roadway, cx[g] + cnx[g] * t, cy[g] + cny[g] * t)
            found[todo[off_road]] = t
        hit = found > 0
        fnd = np.zeros(n_cand, dtype=bool)
        fnd[idx[hit]] = True
        dist = np.zeros(n_cand)
        dist[idx[hit]] = found[hit]
        # runs of spots that found the edge, along one side of one stretch (those spots are consecutive here)
        same = np.zeros(n_cand, dtype=bool)
        same[1:] = fnd[1:] & fnd[:-1] & (cseq[1:] == cseq[:-1]) & (cside[1:] == cside[:-1])
        rid = np.cumsum(fnd & ~same)
        run = np.bincount(rid[fnd], minlength=int(rid[-1]) + 1)
        g = np.nonzero(fnd & (run[rid] >= KERB_RUN))[0]
        shift = dist[g] - KERB_STEP / 2 + LAMP_KERB         # the edge lies between the last two probes
        cx[g] += cnx[g] * shift
        cy[g] += cny[g] * shift
        walked[g] = True
    del cnx, cny, still
    # a single row stands on the water side of an embankment (docs/style/street.md 6.3), else on the side that
    # the hash of the street name picks
    n_water = 0
    if w.water is not None:
        wet = shapely.contains_xy(w.water, np.concatenate(wx), np.concatenate(wy)).astype(float)
        nj = len(jobs)
        tot = np.bincount(cjob, minlength=nj).astype(float) / 2.0
        left = np.bincount(cjob[cside == 1], weights=wet[cside == 1], minlength=nj) / np.maximum(tot, 1.0)
        right = np.bincount(cjob[cside == -1], weights=wet[cside == -1], minlength=nj) / np.maximum(tot, 1.0)
        for jn in range(nj):
            if jobs[jn][2] != "one":
                continue
            side = 1 if left[jn] >= 0.5 > right[jn] else (-1 if right[jn] >= 0.5 > left[jn] else 0)
            if side:
                name = jobs[jn][1].r.get("n") or jobs[jn][1].id
                prefer_side[jn] = side
                geo[jn] = {side: (name, "water"), -side: (name, "land")}
                n_water += 1
    del wx, wy
    ok = w.inside_bounds(cx, cy)
    ok &= ~_in_poly(w.roadway, cx, cy)
    ok &= ~_in_poly(w.water, cx, cy, 0.3)
    ok &= ~_near(arch_tree, cx, cy, LAMP_FROM_ARCH)
    ok &= ~_near(w.decks, cx, cy, 0.0)
    wall = np.zeros(n_cand, dtype=bool)
    if w.btree is not None:
        idx = np.nonzero(ok)[0]
        pts = shapely.points(cx[idx], cy[idx])
        qi, bi = w.btree.query(pts, predicate="dwithin", distance=0.5)
        if len(qi):
            # the nearest wall of the nearest building; the lamp becomes a wall lamp there
            d = shapely.distance(pts[qi], b_edge[bi])
            order = np.lexsort((d, qi))
            qi, bi, d = qi[order], bi[order], d[order]
            first = np.concatenate([[True], qi[1:] != qi[:-1]])
            qi, bi, d = qi[first], bi[first], d[first]
            near = shapely.get_coordinates(shapely.shortest_line(b_edge[bi], pts[qi]))[0::2]
            g = idx[qi]
            far = d > WALL_SNAP
            ok[g[far]] = False
            g, near = g[~far], near[~far]
            cx[g], cy[g] = near[:, 0], near[:, 1]
            wall[g] = True
            # the wall may be over the roadway (it brushes walls) but not over water, and the bracket must not
            # end up inside a neighbouring building that overlaps this one
            ok[g] &= ~_in_poly(w.water, cx[g], cy[g])
            if len(g):
                sp = shapely.points(cx[g], cy[g])
                q2, b2 = w.btree.query(sp, predicate="within")
                if len(q2):
                    deep = shapely.distance(sp[q2], b_edge[b2]) > 0.3
                    ok[g[q2[deep]]] = False

    # ---- greedy placement in street order, along each street
    out: list[dict] = []
    counts: Counter = Counter()
    alt = {}
    order = np.lexsort((-cside, cs, cseq))                  # street by street, along it, the two kerbs in turn
    for k in order[ok[order]]:
        jn = int(cjob[k])
        _, seg, sides, radius, row, typ, off = jobs[jn]
        side = int(cside[k])
        if sides == "one" and side != prefer_side[jn]:
            continue
        if sides == "alt":                                  # park paths: alternate the side lamp by lamp
            want = alt.get(jn, 1 if unit_hash("parkside", seg.id) < 0.5 else -1)
            if side != want:
                continue
        x, y = float(cx[k]), float(cy[k])
        tag = geo[jn][side]
        if grid.any_within(x, y, radius, tag, row):
            continue
        grid.add(x, y, tag)
        if sides == "alt":
            alt[jn] = -side
        p = {"k": "lamp", "e": x, "n": y, "d": round(float(cd[k]) % 360.0, 1), "t": typ}
        if wall[k]:
            p["m"] = "wall"
            counts["wall"] += 1
        if walked[k]:
            counts["kerb"] += 1
        if tag[1] == "median":
            counts["median"] += 1
        out.append(p)
        counts[typ] += 1
    n_med = sum(1 for v in med.values() if v)
    log(f"  lamps: {len(out)} placed ({counts['street']} street, {counts['park']} park; {counts['wall']} of them on "
        f"walls) along {len(jobs)} lit ways ({n_water} embankment ways lit from the water side) from {n_cand} "
        f"candidate spots; {counts['kerb']} stand behind a kerb found beyond the way's own width, {counts['median']} "
        f"on the medians of {n_med} dual-carriageway ways; {len(mapped)} mapped lamps respected "
        f"({time.time() - t0:.1f}s)")
    return out, {"lamps": {"street": counts["street"], "park": counts["park"], "wall": counts["wall"],
                           "kerb": counts["kerb"], "median": counts["median"], "medianWays": n_med}}


# ----------------------------------------------------------------------------- crossings

def check_crossings(w: World, log=print) -> tuple[list[dict], dict]:
    """Report which `highway=crossing` nodes have no crossing prop. Nothing is added.

    Stage `features` bakes a crossing prop for every crossing node that lies on a carriageway. The nodes it
    leaves out are not carriageway crossings: a footway crossing a tram track (the crossings of the road beside
    the track are nodes of their own and are baked), a road under construction, a footway crossing a footway.
    A zebra for them would be a duplicate or would lie on no road, so they stay without a prop.
    """
    have = Grid(4.0)
    for x, y in w.mapped.get("crossing", ()):
        have.add(x, y)
    b = w.bounds
    missing = {}
    st: Counter = Counter()
    for nd in w.nodes:
        if nd["tags"].get("highway") != "crossing":
            continue
        e, n = nd["e"], nd["n"]
        if not (b.min_e <= e < b.max_e and b.min_n <= n < b.max_n):
            continue
        st["nodes"] += 1
        if have.any_within(e, n, 0.5):
            st["baked"] += 1
        else:
            missing[nd["id"]] = set()
    for s in w.net:
        for nid in s.nd:
            if nid in missing:
                missing[nid].add("tram track" if s.fam == "tram" else ("rail" if s.fam == "rail" else
                                 ("carriageway" if s.fam == "road" else "foot way")))
    for kinds in missing.values():
        st["not baked: " + ("tram track" if "tram track" in kinds else "rail" if "rail" in kinds else
                            "carriageway (tunnel)" if "carriageway" in kinds else "foot ways only or a road under construction")] += 1
    log(f"  crossings: {st['nodes']} highway=crossing nodes in the baked area, {st['baked']} have a prop from stage "
        f"features; none added; without a prop: { {k[11:]: v for k, v in sorted(st.items()) if k.startswith('not baked')} }")
    return [], {"crossings": dict(st)}


# ----------------------------------------------------------------------------- stage

def run(city: City, cache: Cache, log=print) -> dict:
    w = World(city, cache)
    layer = TileLayer("synth")
    i0, i1, j0, j1 = city.tile_range
    T = TILE_SIZE
    info: dict = {}
    n = 0
    for fn in (plant_trees, place_lamps, check_crossings):
        props, st = fn(w, log)
        info.update(st)
        for p in props:
            e, nn = p.pop("e"), p.pop("n")
            (i, j), x, y = point_in_tile(e, nn, T)
            if not (i0 <= i <= i1 and j0 <= j <= j1):
                continue
            o = {"k": p.pop("k"), "x": x, "y": y}
            if "d" in p:
                p["d"] = wrap_bearing(p["d"])
            o.update(p)
            o["g"] = 1
            layer.add(i, j, "props", o)
            n += 1
    layer.save(cache)
    info["props"] = n
    cache.save_json("synth_info", info)
    log(f"  synth: {n} props in {len(layer.tiles)} tiles")
    return info
