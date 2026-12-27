"""Stage `extract`: read the PBF once and cache every feature the later stages need.

Cache layers (see `vw.store.Cache`), all in planar metres:

  meta            {"window": [minE, minN, maxE, maxN], "pbf": {...}, "counts": {...}}
  nodes           tagged nodes inside the window:   {"id", "e", "n", "tags"}
  ways            linear ways touching the window:  {"id", "tags", "nd": [node ids], "xy": [e0, n0, e1, n1, ...]}
                  (highway, railway, waterway, barrier, natural=tree_row|cliff|coastline, man_made lines, power lines)
  buildings       building=* areas:                 {"id", "tags", "g": MultiPolygon/Polygon}  (not clipped)
  parts           building:part=* areas             (same shape as buildings)
  areas           every other tagged area (water, landuse, leisure, natural, amenity, man_made, highway areas, ...),
                  clipped to the window:            {"id", "tags", "g"}
  relations       route / route_master / bridge / tunnel / building / restriction / public_transport / site / street /
                  associatedStreet / waterway relations with a member in the window:
                                                    {"id", "tags", "m": [["n"|"w"|"r", ref, role], ...]}
  broken          multipolygon relations that osmium could not assemble because the extract lacks some of their
                  member ways (the Neva is one: its relation runs far beyond the city extract):
                                                    {"id", "tags", "lines": [[e0, n0, e1, n1, ...], ...]}
                  `vw.water` rebuilds the water ones inside the window.

Ids: OSM way / node id; areas assembled from a relation carry the NEGATED relation id.
"""
from __future__ import annotations

import os
import time

import numpy as np
import osmium
import shapely

from . import corrections
from .config import City
from .store import Cache

EXTRACT_VERSION = 4

#: keys that make a way a linear feature
LINE_KEYS = ("highway", "railway", "waterway", "barrier", "natural", "man_made", "power", "aerialway", "route",
             "leisure", "attraction", "embankment", "cutting")
#: keys that make a closed way / multipolygon an area feature
AREA_KEYS = ("building", "building:part", "natural", "landuse", "leisure", "amenity", "man_made", "waterway", "water",
             "highway", "area:highway", "place", "tourism", "historic", "shop", "office", "power", "railway",
             "public_transport", "military", "craft", "healthcare", "emergency", "attraction", "playground",
             "bridge:support", "club", "aeroway", "golf", "cemetery", "barrier", "indoor", "advertising")
NATURAL_LINES = {"tree_row", "cliff", "coastline", "ridge", "valley", "earth_bank"}
WATERWAY_AREAS = {"riverbank", "dock", "boatyard", "dam", "weir", "fuel"}
MAN_MADE_LINES = {"embankment", "pipeline", "pier", "breakwater", "groyne", "cutline", "dyke", "quay"}
RELATION_TYPES = {"route", "route_master", "bridge", "tunnel", "building", "restriction", "public_transport", "site",
                  "street", "associatedStreet", "waterway"}
NOISE_KEYS = {"created_by", "source", "note", "fixme", "FIXME", "source:date", "ref:UrbIS"}
FAR_SKIP_DEG = 0.06   # closed ways starting further than this from the window are skipped without building geometry


def _is_linear(tags: dict) -> bool:
    if "highway" in tags and tags.get("area") != "yes":
        return True
    if "railway" in tags or "barrier" in tags or "power" in tags or "aerialway" in tags:
        return True
    if "waterway" in tags and tags["waterway"] not in WATERWAY_AREAS:
        return True
    if tags.get("natural") in NATURAL_LINES:
        return True
    if tags.get("man_made") in MAN_MADE_LINES:
        return True
    if tags.get("leisure") == "track" or tags.get("route") == "ferry" or "attraction" in tags:
        return True
    return "embankment" in tags or "cutting" in tags


def _is_area(tags: dict, from_way: bool) -> bool:
    for k in AREA_KEYS:
        if k not in tags:
            continue
        v = tags[k]
        if k == "highway" or k == "railway" or k == "barrier":
            # closed linear ways are loops, not areas, unless area=yes or they come from a multipolygon
            if from_way and tags.get("area") != "yes" and not (k == "railway" and v in ("platform", "turntable", "station")):
                continue
        if k == "natural" and v in NATURAL_LINES:
            continue
        if k == "waterway" and v not in WATERWAY_AREAS:
            continue
        if k == "man_made" and v in ("pipeline", "embankment", "cutline"):
            continue
        if k == "leisure" and v == "track" and from_way and tags.get("area") != "yes":
            continue
        if tags.get("area") == "no":
            continue
        return True
    return False


def needs_extract(city: City, pbf_path) -> bool:
    cache = Cache(city.cache_dir)
    if not cache.has("meta"):
        return True
    meta = cache.load_json("meta")
    st = os.stat(pbf_path)
    win = city.window
    return (meta.get("version") != EXTRACT_VERSION
            or meta.get("pbf", {}).get("size") != st.st_size
            or meta.get("pbf", {}).get("mtime") != int(st.st_mtime)
            or meta.get("corrections") != corrections.signature(city)
            or any(abs(a - b) > 1e-6 for a, b in zip(meta.get("window", [0, 0, 0, 0]), win.as_tuple())))


def run(city: City, pbf_path, log=print) -> dict:
    """Read the PBF and write the cache layers. Returns the meta dict."""
    t0 = time.time()
    proj = city.proj
    win = city.window
    w_lon0, w_lat0 = proj.to_lonlat(win.min_e, win.min_n)
    w_lon1, w_lat1 = proj.to_lonlat(win.max_e, win.max_n)
    far_lon0, far_lon1 = w_lon0 - 2 * FAR_SKIP_DEG, w_lon1 + 2 * FAR_SKIP_DEG
    far_lat0, far_lat1 = w_lat0 - FAR_SKIP_DEG, w_lat1 + FAR_SKIP_DEG
    kx, ky, lon0, lat0 = proj.kx, proj.ky, proj.lon0, proj.lat0

    nodes: list[dict] = []
    ways: list[dict] = []
    relations: list[dict] = []
    area_meta: list[tuple[int, dict]] = []
    area_wkb: list[str] = []
    seen_ways: set[int] = set()
    seen_nodes: set[int] = set()
    n_bad_area = 0
    fab = osmium.geom.WKBFactory()

    # Pre-pass over relations: remember tagged multipolygons and their member ways, to detect the ones that
    # cannot be assembled (members missing from the extract) and still recover their geometry.
    mp_rel: dict[int, tuple[dict, list[int]]] = {}
    mp_member_ways: set[int] = set()
    for o in osmium.FileProcessor(str(pbf_path), osmium.osm.RELATION):
        if o.tags.get("type") in ("multipolygon", "boundary"):
            tags = {t.k: t.v for t in o.tags if t.k not in NOISE_KEYS}
            if _is_area(tags, False) and tags.get("type") == "multipolygon":
                refs = [m.ref for m in o.members if m.type == "w"]
                mp_rel[o.id] = (tags, refs)
                mp_member_ways.update(refs)
    member_xy: dict[int, list[float]] = {}
    assembled_rel: set[int] = set()

    fp = (osmium.FileProcessor(str(pbf_path))
          .with_locations()
          .with_areas()
          .with_filter(osmium.filter.EmptyTagFilter().enable_for(osmium.osm.NODE)))
    for o in fp:
        if o.is_node():
            loc = o.location
            lon, lat = loc.lon, loc.lat
            if w_lon0 <= lon <= w_lon1 and w_lat0 <= lat <= w_lat1:
                tags = {t.k: t.v for t in o.tags if t.k not in NOISE_KEYS}
                if tags:
                    seen_nodes.add(o.id)
                    nodes.append({"id": o.id, "e": round((lon - lon0) * kx, 3), "n": round((lat - lat0) * ky, 3),
                                  "tags": tags})
        elif o.is_way():
            inside = False
            xy = []
            nd = []
            try:
                for n in o.nodes:
                    lon, lat = n.lon, n.lat
                    if not inside and w_lon0 <= lon <= w_lon1 and w_lat0 <= lat <= w_lat1:
                        inside = True
                    xy.append(round((lon - lon0) * kx, 3))
                    xy.append(round((lat - lat0) * ky, 3))
                    nd.append(n.ref)
            except osmium.InvalidLocationError:
                continue
            if not inside:
                continue
            seen_ways.add(o.id)
            if o.id in mp_member_ways:
                member_xy[o.id] = xy
            tags = {t.k: t.v for t in o.tags if t.k not in NOISE_KEYS}
            if tags and len(nd) >= 2 and _is_linear(tags):
                ways.append({"id": o.id, "tags": tags, "nd": nd, "xy": xy})
        elif o.is_area():
            from_way = o.from_way()
            if not from_way:
                assembled_rel.add(o.orig_id())
            tags = {t.k: t.v for t in o.tags if t.k not in NOISE_KEYS}
            if not _is_area(tags, from_way):
                continue
            if from_way:
                # cheap rejection of the many closed ways far away from the window
                first = None
                for ring in o.outer_rings():
                    for n in ring:
                        first = n
                        break
                    break
                try:
                    if first is None or not (far_lon0 <= first.lon <= far_lon1 and far_lat0 <= first.lat <= far_lat1):
                        continue
                except osmium.InvalidLocationError:
                    continue
            try:
                wkb = fab.create_multipolygon(o)
            except Exception:  # invalid area (osmium could not assemble it)
                n_bad_area += 1
                continue
            area_meta.append((o.orig_id() if from_way else -o.orig_id(), tags))
            area_wkb.append(wkb)
        elif o.is_relation():
            typ = o.tags.get("type")
            if typ in RELATION_TYPES:
                members = [[m.type, m.ref, m.role] for m in o.members]
                if typ == "route_master" or any((m[0] == "w" and m[1] in seen_ways) or (m[0] == "n" and m[1] in seen_nodes)
                                                for m in members):
                    relations.append({"id": o.id, "tags": {t.k: t.v for t in o.tags if t.k not in NOISE_KEYS},
                                      "m": members})
    log(f"  read pbf: {len(nodes)} nodes, {len(ways)} ways, {len(area_wkb)} candidate areas, "
        f"{len(relations)} relations, {n_bad_area} unassemblable areas ({time.time() - t0:.1f}s)")

    # multipolygons osmium did not assemble although some of their ways are in the window
    broken = []
    for rid, (tags, refs) in mp_rel.items():
        if rid in assembled_rel:
            continue
        lines = [member_xy[r] for r in refs if r in member_xy]
        if lines:
            broken.append({"id": -rid, "tags": tags, "lines": lines, "missing": sum(1 for r in refs if r not in seen_ways)})
    del member_xy

    # route_masters: keep only those that reference a kept route
    kept_rel = {r["id"] for r in relations if r["tags"].get("type") != "route_master"}
    relations = [r for r in relations
                 if r["tags"].get("type") != "route_master" or any(m[0] == "r" and m[1] in kept_rel for m in r["m"])]

    # ---- areas: geometry, projection, window test, clipping
    geoms = shapely.from_wkb(area_wkb) if area_wkb else np.array([], dtype=object)
    del area_wkb
    geoms = shapely.transform(geoms, proj.transform_coords)
    bounds = shapely.bounds(geoms)
    wb = win.as_tuple()
    hit = (bounds[:, 2] >= wb[0]) & (bounds[:, 0] <= wb[2]) & (bounds[:, 3] >= wb[1]) & (bounds[:, 1] <= wb[3])
    box = shapely.box(*wb)
    buildings, parts, areas = [], [], []
    n_fixed = 0
    for k in np.nonzero(hit)[0]:
        oid, tags = area_meta[k]
        g = geoms[k]
        if not g.is_valid:
            g = shapely.make_valid(g)
            n_fixed += 1
        g = _polygonal(g)
        if g is None:
            continue
        is_building = "building" in tags and tags["building"] != "no"
        is_part = "building:part" in tags and tags["building:part"] != "no"
        if not (is_building or is_part):
            b = bounds[k]
            if b[0] < wb[0] or b[1] < wb[1] or b[2] > wb[2] or b[3] > wb[3]:
                g = _polygonal(shapely.intersection(g, box))
                if g is None:
                    continue
        rec = {"id": int(oid), "tags": tags, "g": g}
        if is_building:
            buildings.append(rec)
        if is_part:
            parts.append(rec)
        if not (is_building or is_part) or any(key in tags for key in ("amenity", "shop", "tourism", "office", "craft",
                                                                         "historic", "leisure", "healthcare", "man_made")):
            # buildings that are also something else (a museum, a shop, a fountain) stay visible to the POI / area logic
            areas.append(rec)

    corrections.apply(city, nodes=nodes, ways=ways, buildings=buildings, parts=parts, areas=areas, relations=relations, log=log)
    cache = Cache(city.cache_dir)
    cache.save("nodes", nodes)
    cache.save("ways", ways)
    cache.save("buildings", buildings)
    cache.save("parts", parts)
    cache.save("areas", areas)
    cache.save("relations", relations)
    cache.save("broken", broken)
    st = os.stat(pbf_path)
    meta = {
        "version": EXTRACT_VERSION,
        "window": list(win.as_tuple()),
        "origin": {"lat": proj.lat0, "lon": proj.lon0},
        "pbf": {"path": str(pbf_path), "size": st.st_size, "mtime": int(st.st_mtime)},
        "corrections": corrections.signature(city),
        "counts": {"nodes": len(nodes), "ways": len(ways), "buildings": len(buildings), "parts": len(parts),
                   "areas": len(areas), "relations": len(relations), "brokenMultipolygons": len(broken), "invalidAreasFixed": n_fixed,
                   "unassemblableAreas": n_bad_area},
    }
    cache.save_json("meta", meta)
    for b in broken:
        log(f"  note: multipolygon relation {-b['id']} ({b['tags'].get('name', '?')}, "
            f"{b['tags'].get('natural') or b['tags'].get('landuse') or b['tags'].get('leisure') or '?'}) is incomplete in "
            f"the extract ({b['missing']} member ways outside the window or missing); kept {len(b['lines'])} boundary lines")
    log(f"  cached {len(buildings)} buildings, {len(parts)} parts, {len(areas)} areas, {len(ways)} ways, "
        f"{len(nodes)} nodes, {len(relations)} relations -> {city.cache_dir} ({time.time() - t0:.1f}s)")
    return meta


def _polygonal(g):
    """Keep only the polygonal part of a geometry; None when nothing is left."""
    if g is None or g.is_empty:
        return None
    t = g.geom_type
    if t in ("Polygon", "MultiPolygon"):
        return g
    if t == "GeometryCollection":
        polys = [p for p in g.geoms if p.geom_type in ("Polygon", "MultiPolygon") and not p.is_empty]
        if not polys:
            return None
        u = shapely.union_all(polys)
        return u if u.geom_type in ("Polygon", "MultiPolygon") and not u.is_empty else None
    return None
