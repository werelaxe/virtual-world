"""Stage `buildings`: footprints, resolved volumes, Simple 3D Buildings, carved building passages, wall flags,
entrances.

Cache layers written:
  layer_buildings      tile layer with `buildings` and `parts` (baked format)
  buildings_resolved   every baked Building / Part with absolute geometry, for later stages (far LOD, nav, synth):
                       {"id", "part": 0|1, "tile": [i, j], "a": {baked attributes without "p"/"wf"}, "g": Polygon,
                        "mh0"?: min height of the volume an upper passage part (`tn: 2`) was cut from}
  passages_info        (JSON) what the passage carving did: counts per outcome
"""
from __future__ import annotations

import json
import math
import time
from collections import defaultdict

import numpy as np
import shapely
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import unary_union

from .colors import normalize_color
from .config import TILE_SIZE, City
from .geom import GRID, MIN_AREA, decode_ring, encode_polygon, pairs, polygonal, polygons
from .heights import canonical_style, era_from, guess_era, read_tags, resolve_volume
from . import passages
from .roads import STREET as STREET_CLASSES
from .roads import load_network
from .store import Cache
from .tiles import TileLayer
from .wallflags import compute_wall_flags

#: man_made areas that are volumes even without a building tag
MAN_MADE_VOLUMES = {"chimney", "tower", "water_tower", "storage_tank", "gasometer", "silo", "communications_tower",
                    "cooling_tower", "lighthouse"}
ENTRANCE_TYPES = {"main", "staircase", "service", "shop", "home", "garage", "emergency", "exit", "secondary",
                  "basement", "parking", "office"}
ENRICH_KEYS = ("yr", "ar", "n", "c", "rc", "lv", "h")
#: volumes that are solid: the runtime must not put windows, doors or shop fronts on them (`nw: 1`)
SOLID_BUILDINGS = {"roof", "carport", "column", "monument", "ruins", "silo", "storage_tank", "gasometer", "chimney",
                   "bridge", "triumphal_arch", "city_gate", "wall", "bunker", "tank", "water_tower", "cooling_tower",
                   "tent", "canopy", "ship", "container", "obelisk", "memorial", "sculpture", "fence", "gate"}
SOLID_PARTS = SOLID_BUILDINGS | {"steps", "arch", "spire", "dome", "porch", "balcony", "base", "pedestal", "statue",
                                 "cross", "colonnade", "pillar", "stairs", "ramp", "fountain", "corbel", "cornice"}
SOLID_MAN_MADE = {"chimney", "obelisk", "column", "flagpole", "mast", "monument", "storage_tank", "silo", "gasometer",
                  "cooling_tower", "water_tower", "cross", "crane"}
SOLID_HISTORIC = {"monument", "memorial", "column", "obelisk", "city_gate", "triumphal_arch", "ruins", "ship", "tomb",
                  "wayside_cross", "wayside_shrine", "cannon"}
FOOTPRINT_SIMPLIFY = 0.03


def _footprints(geom) -> list[Polygon]:
    """Clean polygons of a footprint on the 1 cm grid."""
    g = shapely.simplify(geom, FOOTPRINT_SIMPLIFY)
    if not g.is_valid:
        g = shapely.make_valid(g)
    g = shapely.set_precision(g, GRID)
    return [p for p in polygons(g) if p.area >= MIN_AREA]


def _shape_metrics(poly: Polygon) -> dict:
    """Area, wing depth, compactness and "slab" test of a footprint."""
    area = poly.area
    per = poly.length
    mrr = poly.minimum_rotated_rectangle
    w = h = math.sqrt(max(area, 1e-6))
    if mrr.geom_type == "Polygon":
        c = list(mrr.exterior.coords)
        a = math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1])
        b = math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1])
        w, h = min(a, b), max(a, b)
    fill = area / max(w * h, 1e-6)
    depth = w if fill > 0.7 else min(w, 2.3 * area / max(per, 1e-6))
    return {"area": area, "depth": depth, "compact": (h / max(w, 1e-6)) < 1.6 and fill > 0.6,
            "slab": fill > 0.85 and h / max(w, 1e-6) >= 2.5 and not poly.interiors, "courtyard": bool(poly.interiors)}


def _solid_by_tags(tags: dict, k: str, is_part: bool) -> bool:
    """A monument, column, chimney, roof on posts ...: a volume without storeys."""
    if k in (SOLID_PARTS if is_part else SOLID_BUILDINGS):
        return True
    if tags.get("man_made") in SOLID_MAN_MADE:
        return True
    if tags.get("historic") in SOLID_HISTORIC and "building:levels" not in tags and k in ("yes", "monument", "memorial"):
        return True
    return tags.get("wall") == "no" or tags.get("building:colonnade") == "yes"


def _too_thin_for_windows(poly: Polygon, vol: dict) -> bool:
    """Shafts, columns, finials and roof-only volumes: nothing a window row would fit on.

    Only volumes that are small in BOTH directions count: a bay window or a risalit is shallow but wide, and
    does carry windows.
    """
    if vol["h"] - vol["rh"] - vol["mh"] < 1.6:
        return True
    mrr = poly.minimum_rotated_rectangle
    if mrr.geom_type != "Polygon":
        return True
    c = list(mrr.exterior.coords)
    return max(math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1])) < 2.4


def _common(tags: dict) -> dict:
    """Optional descriptive attributes shared by buildings and parts."""
    a: dict = {}
    c = normalize_color(tags.get("building:colour") or tags.get("building:color") or tags.get("colour"))
    if c:
        a["c"] = c
    rc = normalize_color(tags.get("roof:colour") or tags.get("roof:color"))
    if rc:
        a["rc"] = rc
    m = tags.get("building:material") or tags.get("building:cladding")
    if m:
        a["m"] = m.strip().lower()
    rm = tags.get("roof:material")
    if rm:
        a["rm"] = rm.strip().lower()
    n = tags.get("name") or tags.get("name:ru")
    if n:
        a["n"] = n
    wd = tags.get("wikidata")
    if wd and wd.startswith("Q"):
        a["wd"] = wd
    hn = tags.get("addr:housenumber")
    if hn:
        st = tags.get("addr:street") or tags.get("addr:place")
        a["ad"] = f"{st}, {hn}" if st else hn
    return a


def load_enrich(city: City, log=print) -> dict:
    path = city.dir / "enrich.json"
    if not path.exists():
        return {}
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError) as e:
        log(f"  warning: could not read {path}: {e}")
        return {}
    if not isinstance(data, dict):
        log(f"  warning: {path} is not an object; ignored")
        return {}
    out = {}
    for key, val in data.items():
        if isinstance(val, dict):
            out[str(key)] = {k: val[k] for k in ENRICH_KEYS if val.get(k) is not None}
    log(f"  enrich.json: {len(out)} buildings")
    return out


def run(city: City, cache: Cache, log=print) -> None:
    t0 = time.time()
    style = city.style
    raw_b = cache.load("buildings")
    raw_p = cache.load("parts")
    areas = cache.load("areas")
    enrich = load_enrich(city, log)
    i0, i1, j0, j1 = city.tile_range

    # ------------------------------------------------------------------ 1. footprints
    b_ids = {r["id"] for r in raw_b}
    for a in areas:
        mm = a["tags"].get("man_made")
        if mm in MAN_MADE_VOLUMES and "building" not in a["tags"] and a["id"] not in b_ids:
            raw_b.append({"id": a["id"], "tags": {**a["tags"], "building": mm}, "g": a["g"]})
            b_ids.add(a["id"])
    raw_p = [r for r in raw_p if r["id"] not in b_ids]          # tagged both building and building:part: a building

    B: list[dict] = []          # one entry per footprint polygon
    for r in raw_b:
        for poly in _footprints(r["g"]):
            B.append({"id": r["id"], "tags": r["tags"], "g": poly})
    # drop exact duplicates (old-style multipolygons tag both the relation and its outer way)
    B.sort(key=lambda b: -b["g"].area)
    btree = shapely.STRtree([b["g"] for b in B])
    dup = set()
    reps = shapely.points([(b["g"].representative_point().x, b["g"].representative_point().y) for b in B])
    qi, ti = btree.query(reps, predicate="intersects")
    for q, t in zip(qi, ti):
        if q == t or q in dup or t in dup:
            continue
        a, b = B[q], B[t]
        if abs(a["g"].area - b["g"].area) < 0.02 * max(a["g"].area, b["g"].area):
            inter = a["g"].intersection(b["g"]).area
            if inter > 0.95 * min(a["g"].area, b["g"].area):
                # keep the one with more information
                worse = q if len(a["tags"]) < len(b["tags"]) or (len(a["tags"]) == len(b["tags"]) and q > t) else t
                dup.add(int(worse))
    if dup:
        B = [b for k, b in enumerate(B) if k not in dup]
    P: list[dict] = []
    for r in raw_p:
        for poly in _footprints(r["g"]):
            P.append({"id": r["id"], "tags": r["tags"], "g": poly})
    log(f"  {len(B)} building footprints ({len(dup)} duplicates dropped), {len(P)} part footprints ({time.time() - t0:.1f}s)")

    # ------------------------------------------------------------------ 2. tag attributes (+ enrich)
    n_enriched = 0
    for b in B:
        t = b["tags"]
        k = t.get("building", "yes")
        b["k"] = "yes" if k in ("yes", "true", "1", "") else k
        b["tag"] = read_tags(t)
        b["common"] = _common(t)
        en = enrich.get(str(b["id"]))
        if en:
            n_enriched += 1
            if "yr" in en:
                try:
                    b["tag"]["yr"] = int(en["yr"])
                except (TypeError, ValueError):
                    pass
            if "ar" in en:
                b["tag"]["ar"] = canonical_style(en["ar"], b["tag"].get("yr"))
            if "n" in en:
                b["common"]["n"] = str(en["n"])
            for key in ("c", "rc"):
                col = normalize_color(en.get(key))
                if col:
                    b["common"][key] = col
            if "lv" in en:
                try:
                    b["tag"]["lv_raw"] = float(en["lv"])
                    b["tag"].pop("min_level", None)
                except (TypeError, ValueError):
                    pass
            if "h" in en:
                try:
                    b["tag"]["h"] = float(en["h"])
                except (TypeError, ValueError):
                    pass
        b["metrics"] = _shape_metrics(b["g"])
    if enrich:
        log(f"  enrich.json applied to {n_enriched} footprints")

    # ------------------------------------------------------------------ 3. adjacency (height-blind party walls)
    def rings_of(poly):
        p = shapely.geometry.polygon.orient(poly, 1.0)
        return [np.asarray(r.coords)[:-1, :2] for r in [p.exterior, *p.interiors]]

    blind = [{"rings": rings_of(b["g"]), "g": b["g"], "h": 1e3, "mh": 0.0, "top": 1e3, "grp": k} for k, b in enumerate(B)]
    _, neigh = compute_wall_flags(blind, blind, [], [], list(range(len(B))))
    del blind
    log(f"  adjacency ({time.time() - t0:.1f}s)")

    # ------------------------------------------------------------------ 4. resolve building volumes
    def tagged_levels(b):
        lv = b["tag"].get("lv_raw")
        return int(round(lv)) if lv is not None and lv >= 1 else None

    for k, b in enumerate(B):
        tg, m = b["tag"], b["metrics"]
        nb_lv = [x for x in (tagged_levels(B[o]) for o in neigh[k]) if x is not None]
        era = era_from(tg.get("yr"), tg.get("ar"))
        if era is None:
            lv_hint = tagged_levels(b)
            if lv_hint is None and nb_lv:
                lv_hint = sorted(nb_lv)[len(nb_lv) // 2]
            era = guess_era(b["k"], lv_hint, style, attached=bool(neigh[k]), courtyard=m["courtyard"],
                            slab=m["slab"], area=m["area"], ar=tg.get("ar"))
        b["era"] = era
        b["vol"] = resolve_volume(tg, b["k"], era, style, depth=m["depth"], area=m["area"], compact=m["compact"],
                                  oid=b["id"], is_part=False, neighbour_levels=nb_lv)
        b["solid"] = _solid_by_tags(b["tags"], b["k"], False)
        b["nw"] = b["solid"] or _too_thin_for_windows(b["g"], b["vol"])

    # ------------------------------------------------------------------ 5. parts: parents, inheritance, remainder
    btree = shapely.STRtree([b["g"] for b in B])
    children: dict[int, list[int]] = defaultdict(list)
    for pi, p in enumerate(P):
        best, best_a = -1, 0.0
        for bi in btree.query(p["g"], predicate="intersects"):
            a = p["g"].intersection(B[bi]["g"]).area
            if a > best_a:
                best, best_a = int(bi), a
        p["parent"] = best if best >= 0 and best_a >= 0.3 * p["g"].area else -1
        if p["parent"] >= 0:
            children[p["parent"]].append(pi)
    for p in P:
        t = p["tags"]
        par = B[p["parent"]] if p["parent"] >= 0 else None
        k = t.get("building:part", "yes")
        p["k"] = (par["k"] if par else "yes") if k in ("yes", "true", "1", "") else k
        tg = read_tags(t)
        common = _common(t)
        common.pop("ad", None)
        if par:
            for key in ("c", "rc", "m", "rm"):
                if key not in common and key in par["common"]:
                    common[key] = par["common"][key]
            for key in ("yr", "ar"):
                if key not in tg and key in par["tag"]:
                    tg[key] = par["tag"][key]
        p["tag"], p["common"] = tg, common
        p["era"] = era_from(tg.get("yr"), tg.get("ar")) or (par["era"] if par else "historic")
        m = _shape_metrics(p["g"])
        p["vol"] = resolve_volume(tg, p["k"], p["era"], style, depth=m["depth"], area=m["area"], compact=m["compact"],
                                  oid=p["id"], is_part=True, inherit_h=par["vol"]["h"] if par else None)
        p["nw"] = (_solid_by_tags(t, t.get("building:part", "yes"), True) or bool(par and par["solid"])
                   or _too_thin_for_windows(p["g"], p["vol"]))
    n_rem = 0
    for bi, kids in children.items():
        b = B[bi]
        b["hp"] = 1
        b["vol"]["h"] = round(max(b["vol"]["h"], max(P[pi]["vol"]["h"] for pi in kids)), 2)
        cover = unary_union([P[pi]["g"] for pi in kids])
        rest = polygonal(shapely.difference(b["g"], cover, grid_size=GRID))
        for piece in polygons(rest):
            if piece.area < 3.0 or shapely.buffer(piece, -0.4).is_empty:
                continue
            n_rem += 1
            # the uncovered remainder is the building itself: same id, same attributes
            vol = dict(b["vol"])
            own = resolve_volume(b["tag"], b["k"], b["era"], style, depth=b["metrics"]["depth"], area=b["metrics"]["area"],
                                 compact=b["metrics"]["compact"], oid=b["id"], is_part=False,
                                 neighbour_levels=[x for x in (tagged_levels(B[o]) for o in neigh[bi]) if x is not None])
            vol.update(own)
            P.append({"id": b["id"], "tags": b["tags"], "g": piece, "parent": bi, "k": b["k"], "tag": b["tag"],
                      "common": {k: v for k, v in b["common"].items() if k in ("c", "rc", "m", "rm")},
                      "era": b["era"], "vol": vol, "remainder": True,
                      "nw": b["solid"] or _too_thin_for_windows(piece, vol)})
    log(f"  volumes resolved; {len(children)} buildings have parts, {n_rem} remainder parts, "
        f"{sum(1 for p in P if p['parent'] < 0)} parts without a building ({time.time() - t0:.1f}s)")

    # ------------------------------------------------------------------ 5b. building passages
    ways = cache.load("ways")
    net = load_network(ways)
    carve_stats = passages.carve(B, P, children, net, _too_thin_for_windows, log)
    P = [p for p in P if not p.get("drop")]
    cache.save_json("passages_info", dict(carve_stats))
    skipped = {k: v for k, v in sorted(carve_stats.items()) if k.startswith(("skipped", "parts left", "ways without"))}
    log(f"  passages: {carve_stats['passage ways']} passage ways, {carve_stats['buildings with a passage']} buildings; "
        f"carved {carve_stats['carved buildings']} ({carve_stats['carved buildings that had parts']} of them had parts) "
        f"into {carve_stats['lower parts']} lower + {carve_stats['upper parts']} upper parts; not carved: {skipped} "
        f"({time.time() - t0:.1f}s)")

    # ------------------------------------------------------------------ 6. tiles, quantised rings
    def tile_of_bbox(poly):
        minx, miny, maxx, maxy = poly.bounds
        return math.floor((minx + maxx) / 2 / TILE_SIZE), math.floor((miny + maxy) / 2 / TILE_SIZE)

    def quantise(x, ij):
        ox, oy = ij[0] * TILE_SIZE, ij[1] * TILE_SIZE
        enc = encode_polygon(x["g"], ox, oy)
        if enc is None:
            return False
        x["tile"], x["enc"] = ij, enc
        x["rings"] = [np.array(decode_ring(r, ox, oy)) for r in enc]
        return True

    for b in B:
        b["ok"] = quantise(b, tile_of_bbox(b["g"]))
    for p in P:
        ij = B[p["parent"]]["tile"] if p["parent"] >= 0 and B[p["parent"]].get("ok") else tile_of_bbox(p["g"])
        p["ok"] = quantise(p, ij)

    # ------------------------------------------------------------------ 7. wall flags
    street_lines = [LineString(s.pts) for s in net
                    if not s.tunnel and s.tags.get("highway") in STREET_CLASSES and s.length > 1.0]
    open_polys = []
    for w in cache.load("water_final"):
        open_polys.extend(polygons(w["g"]))
    for a in areas:
        t = a["tags"]
        if "building" in t:
            continue
        hw = t.get("highway") or t.get("area:highway")
        if hw == "pedestrian" or t.get("leisure") in ("park", "garden") or t.get("place") == "square":
            open_polys.extend(p for p in polygons(a["g"]) if p.area > 150.0)

    def vol_item(x, grp):
        v = x["vol"]
        return {"rings": x["rings"], "g": x["g"], "h": v["h"], "mh": v["mh"], "top": v["h"] - v["rh"], "grp": grp}

    okB = [k for k, b in enumerate(B) if b["ok"]]
    itemsA = [vol_item(B[k], k) for k in okB]
    flagsA, neighA = compute_wall_flags(itemsA, itemsA, street_lines, open_polys, list(range(len(itemsA))))
    for n, k in enumerate(okB):
        B[k]["wf"] = flagsA[n]
    log(f"  wall flags for buildings ({time.time() - t0:.1f}s)")
    okP = [k for k, p in enumerate(P) if p["ok"]]
    if okP:
        # parts see: buildings that are drawn as they are (no parts) and every part
        obst = [vol_item(B[k], k) for k in okB if not B[k].get("hp")]
        base = len(obst)
        obst += [vol_item(P[k], P[k]["parent"] if P[k]["parent"] >= 0 else -(k + 1)) for k in okP]
        itemsB = obst[base:]
        flagsB, _ = compute_wall_flags(itemsB, obst, street_lines, open_polys, [base + n for n in range(len(itemsB))])
        for n, k in enumerate(okP):
            P[k]["wf"] = flagsB[n]
        n_pw = sum(passages.mark_passage_walls(P[k]) for k in okP if P[k].get("tn") == 1)
        log(f"  wall flags for parts, {n_pw} passage walls ({time.time() - t0:.1f}s)")
    n_ao = 0
    for k in okB:
        if "carve" in B[k]:
            ao = passages.arch_openings(B[k]["rings"], *B[k]["carve"])
            if ao:
                B[k]["ao"] = ao
                n_ao += len(ao)

    # ------------------------------------------------------------------ 8. entrances
    nodes = cache.load("nodes")
    ent = [n for n in nodes if n["tags"].get("entrance") not in (None, "no")]
    n_ent = 0
    if ent and okB:
        bounds = [B[k]["g"].boundary for k in okB]
        ltree = shapely.STRtree(bounds)
        pts = shapely.points([(n["e"], n["n"]) for n in ent])
        qi, ti = ltree.query(pts, predicate="dwithin", distance=0.6)
        best: dict[int, tuple[float, int]] = {}
        d = shapely.distance(pts[qi], np.array(bounds, dtype=object)[ti])
        for q, t, dist in zip(qi, ti, d):
            if q not in best or dist < best[q][0]:
                best[int(q)] = (float(dist), int(t))
        for q, (_, t) in sorted(best.items()):
            b = B[okB[t]]
            ox, oy = b["tile"][0] * TILE_SIZE, b["tile"][1] * TILE_SIZE
            typ = ent[q]["tags"]["entrance"]
            b.setdefault("en", []).append([int(round((ent[q]["e"] - ox) * 100)), int(round((ent[q]["n"] - oy) * 100)),
                                           typ if typ in ENTRANCE_TYPES else "yes"])
            n_ent += 1

    # ------------------------------------------------------------------ 9. output
    def baked(x, is_part):
        v = x["vol"]
        o = {"id": x["id"], "k": x["k"], "h": v["h"]}
        if v["mh"] > 0:
            o["mh"] = v["mh"]
        o["lv"] = v["lv"]
        o["rs"] = v["rs"]
        o["rh"] = v["rh"]
        tg = x["tag"]
        if "rd" in tg:
            o["rd"] = round(tg["rd"], 1)
        if "ro" in tg:
            o["ro"] = tg["ro"]
        c = x["common"]
        for key in ("c", "rc", "m", "rm"):
            if key in c:
                o[key] = c[key]
        if "yr" in tg:
            o["yr"] = tg["yr"]
        if "ar" in tg:
            o["ar"] = tg["ar"]
        o["era"] = x["era"]
        if x.get("nw"):
            o["nw"] = 1
        for key in ("n", "wd", "ad"):
            if key in c:
                o[key] = c[key]
        if is_part:
            if x["parent"] >= 0:
                o["b"] = B[x["parent"]]["id"]
            if x.get("tn"):
                o["tn"] = x["tn"]
        else:
            if x.get("hp"):
                o["hp"] = 1
            if x.get("en"):
                o["en"] = x["en"]
            if x.get("ao"):
                o["ao"] = x["ao"]
        return o

    layer = TileLayer("buildings")
    resolved = []
    n_b = n_p = 0
    for b in B:
        if not b["ok"]:
            continue
        i, j = b["tile"]
        if not (i0 <= i <= i1 and j0 <= j <= j1):
            continue
        o = baked(b, False)
        resolved.append({"id": b["id"], "part": 0, "tile": [i, j], "a": dict(o), "g": b["g"]})
        o["p"] = b["enc"]
        if any(any(r) for r in b["wf"]):
            o["wf"] = b["wf"]
        layer.add(i, j, "buildings", o)
        n_b += 1
    for p in P:
        if not p["ok"]:
            continue
        i, j = p["tile"]
        if not (i0 <= i <= i1 and j0 <= j <= j1):
            continue
        o = baked(p, True)
        rec = {"id": p["id"], "part": 1, "tile": [i, j], "a": dict(o), "g": p["g"]}
        if p.get("tn") == 2:
            rec["mh0"] = p["mh0"]
        resolved.append(rec)
        o["p"] = p["enc"]
        if any(any(r) for r in p["wf"]):
            o["wf"] = p["wf"]
        layer.add(i, j, "parts", o)
        n_p += 1
    layer.save(cache)
    cache.save("buildings_resolved", resolved)
    eras: dict[str, int] = defaultdict(int)
    for r in resolved:
        if not r["part"]:
            eras[r["a"]["era"]] += 1
    n_nw = sum(1 for r in resolved if r["a"].get("nw"))
    log(f"  buildings: {n_b} buildings ({dict(eras)}), {n_p} parts, {n_nw} windowless volumes, {n_ent} entrances, "
        f"{n_ao} passage mouths ({time.time() - t0:.1f}s)")
