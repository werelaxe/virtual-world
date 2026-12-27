"""Stage `buildings`: footprints, resolved volumes, Simple 3D Buildings, carved building passages, wall flags,
entrances.

Cache layers written:
  layer_buildings      tile layer with `buildings` and `parts` (baked format)
  buildings_resolved   every baked Building / Part with absolute geometry, for later stages (far LOD, nav, synth):
                       {"id", "part": 0|1, "tile": [i, j], "a": {baked attributes without "p"/"wf"}, "g": Polygon,
                        "mh0"?: min height of the volume an upper passage part (`tn: 2`) was cut from}
  passages_info        (JSON) what the passage carving did: counts per outcome
  buildings_info       (JSON) {"maxOverhang": metres a baked footprint reaches beyond its tile at most, ...counts}

Rules that are easy to get wrong (each one was a defect once):
  * the uncovered remainder of a building with parts is a child like any mapped part: passages are carved
    through it, wall flags see it;
  * a part that only crowns the body (starts at the body's cornice or above) does not make a hole in the body;
  * an object tagged both `building` and `building:part` is a part when it lies inside a larger building;
  * levels of a part are counted in the storeys of its building (`heights.storey_height`);
  * a dome never covers a whole church or house: buildings without mapped parts get a body, a drum and a dome by the
    rules of `domes.py`.
"""
from __future__ import annotations

import json
import math
import time
from collections import Counter, defaultdict

import numpy as np
import shapely
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import unary_union

from .colors import CityPaint, normalize_color
from .config import TILE_SIZE, City
from .geom import GRID, MIN_AREA, decode_ring, encode_polygon, inset, pairs, polygonal, polygons, thinner_than
from .heights import (POINTED, RELIGIOUS, STYLE_SOURCES, YEAR_SOURCES, canonical_style, era_from, guess_era,
                      normalize_roof_shape, read_tags, resolve_volume, storey_height)
from . import domes, passages
from .roads import STREET as STREET_CLASSES
from .roads import load_network
from .store import Cache
from .tiles import TileLayer
from .wallflags import PARTY, compute_wall_flags

#: man_made areas that are volumes even without a building tag
MAN_MADE_VOLUMES = {"chimney", "tower", "water_tower", "storage_tank", "gasometer", "silo", "communications_tower",
                    "cooling_tower", "lighthouse"}
ENTRANCE_TYPES = {"main", "staircase", "service", "shop", "home", "garage", "emergency", "exit", "secondary",
                  "basement", "parking", "office"}
#: enrich.json keys the bake reads (yrSrc and arSrc become the `ys` and `as` codes of the record)
ENRICH_KEYS = ("yr", "yrSrc", "ar", "arSrc", "n", "c", "rc", "lv", "h", "architect")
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
#: amenities whose untyped building (`building=yes`) is sized like that building kind: a public toilet is a
#: one-storey pavilion, not the 3..5 storeys of an untyped town house (way 684995898 on Senate Square, 188 m2,
#: rose to an 18.5 m black box). Only the volume follows; the stored `k` stays the building tag.
AMENITY_VOLUME_KINDS = {"toilets": "toilets"}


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


def _volume_kind(b: dict) -> str:
    """The kind whose defaults size the volume of building `b`: its building tag, or for an untyped building
    with an amenity of `AMENITY_VOLUME_KINDS` that amenity's kind."""
    if b["k"] == "yes":
        return AMENITY_VOLUME_KINDS.get(b["tags"].get("amenity"), "yes")
    return b["k"]


#: a footprint smaller than this is a cabinet, a vent or a pillar, whatever storeys the map counts on it, m²
CABINET_AREA = 4.0
#: how high such a thing stands when no height is tagged, metres
CABINET_HEIGHT = 2.4
_CABINET_KINDS = {"yes", "service", "kiosk", "guardhouse", "security_booth", "garbage_shed", "industrial", "shed", "hut",
                  "commercial", "retail", "house", "garage"}


def is_cabinet(tags: dict, area: float) -> bool:
    """Too small to hold a storey, and nobody measured it: `building:levels` on it says nothing (three coloured
    blocks one above the other, 8 m high, on a square of 1.4 m at Tekhnologichesky institut)."""
    return (area < CABINET_AREA and "height" not in tags and "building:height" not in tags and "man_made" not in tags
            and "historic" not in tags and tags.get("building", "yes") in _CABINET_KINDS)


def _cabinet_tags(tg: dict) -> dict:
    """The volume attributes of a cabinet: one low box."""
    tg = {k: v for k, v in tg.items() if k not in ("lv_raw", "min_level", "roof_levels", "rh")}
    return {**tg, "h": CABINET_HEIGHT, "lv_raw": 1.0, "rs": "flat"}


#: a house of the old city with this many storeys stands in a row, eaves to the street
ROW_HOUSE_LEVELS = 3


def ridge_along_street(x: dict) -> bool:
    """A gabled roof on a house between neighbours: `gabled` in the map says that the roof has two slopes. In the old
    city the ridge follows the street and the gables are the firewalls. A roof builder that puts gables on the short
    sides of the outline turns one to the street instead, or to the court of every wing; the hipped plan with firewalls
    on the party walls is the very roof that is meant, so that is what is written. True when the shape was changed."""
    v = x["vol"]
    if v["rs"] != "gabled" or x["era"] != "historic" or v["lv"] < ROW_HOUSE_LEVELS or v["mh"] > 0:
        return False
    if x["k"] in RELIGIOUS or "rd" in x["tag"] or not any(f & PARTY for r in x["wf"] for f in r):
        return False
    v["rs"] = "hipped"
    return True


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


def _common(tags: dict, part: bool = False, stats: dict | None = None, paint: CityPaint = CityPaint(),
            repaint: dict | None = None) -> dict:
    """Optional descriptive attributes shared by buildings and parts.

    The wall colour of the tags becomes a facade paint (`colors.wall_paint`: a CSS keyword is the palette paint of
    its hue, a hex value is clamped to the plaster range; `paint` holds the city's own table); on a part a gilded
    colour is kept. `repaint` ({colour of the map: colour}, volumes.json) goes before both. `stats` counts the
    walls whose colour that changed."""
    again = {normalize_color(k): normalize_color(v) for k, v in (repaint or {}).items()}
    a: dict = {}
    raw = tags.get("building:colour") or tags.get("building:color") or tags.get("colour")
    c = again.get(normalize_color(raw)) or paint.wall(raw, gilt_ok=part, brick="brick" in str(tags.get("building:material", "")))
    if c:
        a["c"] = c
        if stats is not None:
            stats["tagged"] += 1
            if c != normalize_color(raw):
                stats["changed"] += 1
    raw = tags.get("roof:colour") or tags.get("roof:color")
    rc = again.get(normalize_color(raw)) or paint.roof(raw)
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
    arc = tags.get("architect")
    if arc and not part:
        a["arc"] = " ".join(str(arc).split())[:120]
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


def _apply_facts(b: dict, en: dict, unknown_src: dict, has_enrich: bool) -> None:
    """Apply the facts of an enrich.json entry (or of a `split` piece of volumes.json, same keys) to a building:
    `yr` with `yrSrc`, `ar` with `arSrc`, `n`, `c`, `rc`, `lv`, `h`, `architect`."""
    tg = b["tag"]
    if "yr" in en:
        try:
            yr = int(en["yr"])
        except (TypeError, ValueError):
            yr = None
        if yr is not None:
            ys = YEAR_SOURCES.get(en.get("yrSrc")) if isinstance(en.get("yrSrc"), str) else None
            if ys:
                tg["ys"] = ys
            elif tg.get("yr") != yr:     # an unlabelled year that is not the tag's: source unknown
                tg.pop("ys", None)
            if "yrSrc" in en and not ys:
                unknown_src[f"yrSrc={en['yrSrc']}"] += 1
            tg["yr"] = yr
    if "ar" in en:
        ar = canonical_style(en["ar"], tg.get("yr"))
        if ar:
            st = STYLE_SOURCES.get(en.get("arSrc")) if isinstance(en.get("arSrc"), str) else None
            if st:
                tg["as"] = st
            elif tg.get("ar") != ar:
                tg.pop("as", None)
            if "arSrc" in en and not st:
                unknown_src[f"arSrc={en['arSrc']}"] += 1
            tg["ar"] = ar
    if "n" in en:
        b["common"]["n"] = str(en["n"])
    for key in ("c", "rc"):
        col = normalize_color(en.get(key))
        if col:
            b["common"][key] = col
    if has_enrich:
        # enrich.json decides about the architect: its names are cleaned (no sculptors, one format), and an
        # empty value means that nobody is known for the present front (docs/style/sources.md 1, 5.4)
        arc = " ".join(str(en.get("architect") or "").split())
        if arc:
            b["common"]["arc"] = arc
        else:
            b["common"].pop("arc", None)
    if "lv" in en:
        try:
            tg["lv_raw"] = float(en["lv"])
            tg.pop("min_level", None)
        except (TypeError, ValueError):
            pass
    if "h" in en:
        try:
            tg["h"] = float(en["h"])
        except (TypeError, ValueError):
            pass


def _split_by_overrides(city: City, B: list[dict], log=print) -> int:
    """Cut buildings by the `split` pieces of volumes.json: one OSM outline that holds two buildings (the Smolny
    convent ring and the Smolny Institute are one relation). The part of the outline inside a piece's polygon
    becomes a building of its own, with the same id, its own facts (`n`, `yr`/`yrSrc`, `ar`/`arSrc`, `architect`,
    `c`, `rc`) and its own volume keys; the rest keeps the outline's tags. Returns pieces made."""
    ovs = load_volume_overrides(city, log=lambda *_: None)
    made = 0
    for oid, ov in ovs.items():
        specs = ov.get("split") or ()
        if not specs:
            continue
        for spec in specs:
            try:
                pts = [city.proj.to_en(float(lon), float(lat)) for lat, lon in spec["poly"]]
                cut = shapely.set_precision(Polygon(pts).buffer(0), GRID)
            except (KeyError, TypeError, ValueError):
                log(f"  warning: volumes.json {oid}: a split piece without a valid poly; ignored")
                continue
            out, hit = [], 0
            for b in B:
                if b["id"] != oid or b.get("split"):
                    out.append(b)
                    continue
                inside = [q for q in polygons(polygonal(shapely.intersection(b["g"], cut, grid_size=GRID)))
                          if q.area >= MIN_AREA and not thinner_than(q, 0.8)]
                rest = [q for q in polygons(polygonal(shapely.difference(b["g"], cut, grid_size=GRID)))
                        if q.area >= MIN_AREA and not thinner_than(q, 0.8)]
                if not inside:
                    out.append(b)
                    continue
                tags = {k: v for k, v in b["tags"].items() if not k.startswith(("addr:", "name", "wikipedia",
                                                                                  "wikidata"))}
                if spec.get("k"):
                    tags["building"] = str(spec["k"])
                for q in rest:
                    out.append({**b, "g": q})
                for q in inside:
                    out.append({"id": oid, "tags": tags, "g": q, "split": spec})
                    hit += 1
            B[:] = out
            made += hit
            if not hit:
                log(f"  warning: volumes.json {oid}: the split piece cuts nothing")
    return made


def _split_double_tagged(raw_b: list[dict], raw_p: list[dict]) -> tuple[list[dict], list[dict], int]:
    """Decide what an object tagged both `building=*` and `building:part=*` is.

    It is a part when at least 90 % of it lies inside another building that is clearly larger (1.2 times):
    a shop gallery or a roof mapped inside its building. Otherwise it is a building (a lone house that somebody
    also tagged as its own part). Returns (buildings, parts, number of double-tagged objects kept as parts).
    """
    both = {r["id"] for r in raw_b} & {r["id"] for r in raw_p}
    if not both:
        return raw_b, raw_p, 0
    geoms = [r["g"] for r in raw_b]
    tree = shapely.STRtree(geoms)
    as_part = set()
    for k, r in enumerate(raw_b):
        if r["id"] not in both or r["g"].is_empty:
            continue
        g = r["g"] if r["g"].is_valid else shapely.make_valid(r["g"])
        for o in tree.query(g, predicate="intersects"):
            other = raw_b[int(o)]
            if int(o) == k or other["id"] in both or other["g"].area < 1.2 * g.area:
                continue
            og = other["g"] if other["g"].is_valid else shapely.make_valid(other["g"])
            if g.intersection(og).area >= 0.9 * g.area:
                as_part.add(r["id"])
                break
    return ([r for r in raw_b if r["id"] not in as_part],
            [r for r in raw_p if r["id"] not in both or r["id"] in as_part], len(as_part))


def _drop_containers(B: list[dict]) -> tuple[list[dict], int]:
    """Drop a footprint that is tiled (90 % of its area) by two or more other buildings lying inside it: an
    outline drawn around houses that are mapped as buildings themselves. Drawing both would put every wall
    twice. The houses inherit the address of the outline when they have none."""
    if len(B) < 3:
        return B, 0
    tree = shapely.STRtree([b["g"] for b in B])
    drop = set()
    for k, b in enumerate(B):
        g = b["g"]
        if g.area < 30.0:
            continue
        inside = []
        for o in tree.query(g, predicate="intersects"):
            o = int(o)
            if o == k or o in drop:
                continue
            og = B[o]["g"]
            if og.area < 0.98 * g.area and g.intersection(og).area >= 0.9 * og.area:
                inside.append(o)
        if len(inside) < 2:
            continue
        if g.intersection(unary_union([B[o]["g"] for o in inside])).area >= 0.9 * g.area:
            drop.add(k)
            for o in inside:
                for key in ("addr:housenumber", "addr:street", "addr:place"):
                    if key in b["tags"] and "addr:housenumber" not in B[o]["tags"]:
                        B[o]["tags"] = {**B[o]["tags"], key: b["tags"][key]}
    return [b for k, b in enumerate(B) if k not in drop], len(drop)


def _is_crown(p: dict, body_top: float) -> bool:
    """A part that stands on the body of its building: it starts at the body's cornice or above."""
    return p["vol"]["mh"] > 0.0 and p["vol"]["mh"] >= body_top - 0.3


def _cut_sibling_overlaps(P: list[dict], children: dict[int, list[int]]) -> int:
    """Resolve parts of one building that occupy the same space (mapped twice, or a tower drawn across a wing).

    For two siblings that overlap by more than 2 m² in plan and 0.3 m in height, with A the larger footprint:
      * B lies within A's walls in height (it starts at or above A's base and ends below A's cornice): the piece
        of B inside A is hidden, so B keeps only what lies outside A (dropped when nothing is left);
      * B starts at A's base or lower and rises above A's cornice (a tower through a wing): A loses B's footprint;
      * otherwise B stands on A (a drum, a dome, a turret): both stay, as Simple 3D Buildings intends.
    Parts are marked "drop" when nothing worth a wall remains. Returns the number of parts changed.
    """
    changed = 0
    for bi, kids in children.items():
        kids = [pi for pi in kids if not P[pi].get("drop")]
        if len(kids) < 2:
            continue
        kids.sort(key=lambda pi: -P[pi]["g"].area)
        for x in range(len(kids)):
            a = P[kids[x]]
            if a.get("drop"):
                continue
            for y in range(x + 1, len(kids)):
                b = P[kids[y]]
                if b.get("drop") or a.get("drop"):
                    continue
                va, vb = a["vol"], b["vol"]
                if min(va["h"], vb["h"]) - max(va["mh"], vb["mh"]) < 0.3 or not a["g"].intersects(b["g"]):
                    continue
                inter = shapely.intersection(a["g"], b["g"], grid_size=GRID)
                if inter.area < 2.0 or thinner_than(inter, 0.4):
                    continue
                a_top = va["h"] - va["rh"]
                if vb["mh"] >= va["mh"] - 0.3 and vb["h"] <= a_top + 0.3:
                    rest = [q for q in polygons(shapely.difference(b["g"], a["g"], grid_size=GRID))
                            if q.area >= 1.0 and not thinner_than(q, 0.5)]
                    if not rest:
                        b["drop"] = True
                    else:
                        b["g"] = max(rest, key=lambda q: q.area)
                    changed += 1
                elif vb["mh"] <= va["mh"] + 0.3 and vb["h"] > a_top + 0.3:
                    rest = [q for q in polygons(shapely.difference(a["g"], b["g"], grid_size=GRID))
                            if q.area >= 1.0 and not thinner_than(q, 0.5)]
                    if not rest:
                        a["drop"] = True
                    else:
                        a["g"] = rest[0] if len(rest) == 1 else MultiPolygon(rest)
                        if len(rest) > 1:
                            a["split"] = rest
                    changed += 1
    # a part that was cut in two becomes two parts
    for pi in range(len(P)):
        p = P[pi]
        if p.get("split") and not p.get("drop"):
            pieces = p.pop("split")
            p["g"] = pieces[0]
            for q in pieces[1:]:
                children[p["parent"]].append(len(P))
                P.append({**p, "g": q})
    return changed


def load_volume_overrides(city: City, log=print) -> dict:
    """cities/<id>/volumes.json: hand-set volumes for buildings and parts whose tags do not describe them (the
    skyline landmarks of docs/style/landmarks.md §2). See docs/data-format.md, "Volume overrides"."""
    path = city.dir / "volumes.json"
    if not path.exists():
        return {}
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError) as e:
        log(f"  warning: could not read {path}: {e}")
        return {}
    out = {}
    for key, val in (data.get("volumes") or {}).items():
        try:
            out[int(key)] = val
        except ValueError:
            log(f"  warning: {path}: key {key!r} is not an OSM id; ignored")
    return out


_VOLUME_KEYS = ("h", "mh", "rs", "rh", "lv")
#: an entry of volumes.json with one of these says what stands on the outline: the rules of domes.py keep off
_RULE_KEYS = _VOLUME_KEYS + ("add", "drop")
#: keys of an entry for a building that leave its resolved volume alone
_LOOK_KEYS = ("split", "k", "church", "c", "rc", "repaint", "domeRc", "parts")


def _override_volume(vol: dict, ov: dict) -> dict:
    """Apply the volume keys of an override entry to a resolved volume and keep it consistent."""
    v = dict(vol)
    for key in _VOLUME_KEYS:
        if key in ov:
            v[key] = ov[key]
    v["rs"] = normalize_roof_shape(v["rs"]) or "flat"
    v["h"] = round(float(v["h"]), 2)
    v["mh"] = round(min(float(v["mh"]), v["h"] - 0.2), 2)
    if v["rs"] == "flat":
        v["rh"] = 0.0
    v["rh"] = round(max(0.0, min(float(v["rh"]), v["h"] - v["mh"])), 2)
    if v["rs"] != "flat" and v["rh"] < 0.05:
        v["rs"], v["rh"] = "flat", 0.0
    v["lv"] = max(1, int(v["lv"]))
    return v


def _added_footprint(city: City, spec: dict) -> Polygon | None:
    """Footprint of a part added by volumes.json: a circle ({lat, lon, d}) or a rectangle ({lat, lon, w, l, az})."""
    try:
        e, n = city.proj.to_en(float(spec["lon"]), float(spec["lat"]))
    except (KeyError, TypeError, ValueError):
        return None
    if "d" in spec:
        sides = int(spec.get("sides", 24))
        r = float(spec["d"]) / 2.0
        pts = [(e + r * math.cos(2 * math.pi * k / sides), n + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
    elif "w" in spec and "l" in spec:
        az = math.radians(float(spec.get("az", 0.0)))
        ux, uy = math.sin(az), math.cos(az)           # along the length
        vx, vy = uy, -ux                              # across
        hl, hw = float(spec["l"]) / 2.0, float(spec["w"]) / 2.0
        pts = [(e + sx * hl * ux + sy * hw * vx, n + sx * hl * uy + sy * hw * vy)
               for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    else:
        return None
    poly = shapely.set_precision(shapely.geometry.polygon.orient(Polygon(pts), 1.0), GRID)
    return poly if poly.area >= MIN_AREA else None


def _apply_dome_rules(city: City, B: list[dict], P: list[dict], children: dict[int, list[int]], neigh,
                      modelled: set[int], log=print) -> dict[str, list[int]]:
    """Give the buildings without mapped parts the body, drums, domes and bell towers of `domes.py`. A building with an
    entry in volumes.json is left to that entry, unless the entry asks for it with `church`; a building drawn by a
    landmark model (`modelled`) is left as it is. Returns {rule: ids}."""
    ovs = load_volume_overrides(city, lambda *_: None)
    done: dict[str, list[int]] = defaultdict(list)
    towers = [b["g"] for b in B if b["k"] in ("bell_tower", "campanile")]
    for bi, b in enumerate(B):
        ov = ovs.get(b["id"]) or {}
        spec = ov.get("church")
        if b.get("split") or b["id"] in modelled or (spec is None and any(k in ov for k in _RULE_KEYS)):
            continue
        if spec is None and any(not P[pi].get("drop") for pi in children.get(bi, ())):
            continue
        own_tower = any(0.0 < t.distance(b["g"]) <= domes.OWN_TOWER for t in towers)
        res = domes.apply_rule(b, bool(neigh[bi]), spec if isinstance(spec, dict) else None, city.proj.to_en, own_tower)
        if res is None:
            continue
        rule, vol, parts = res
        b["vol"] = _override_volume(b["vol"], vol)
        b["vol_override"] = True
        b["nw"] = b["solid"]
        done[rule].append(b["id"])
        tag = {k: b["tag"][k] for k in ("yr", "ys", "ar", "as") if k in b["tag"]}
        for p in parts:
            common = {k: v for k, v in b["common"].items() if k in ("c", "rc", "m", "rm")}
            if p.get("rc"):
                common["rc"] = p["rc"]
            children[bi].append(len(P))
            P.append({"id": b["id"], "tags": {}, "g": p["g"], "parent": bi, "k": b["k"], "tag": tag, "added": True,
                      "common": common, "era": b["era"], "nw": bool(p["nw"]),
                      "vol": _override_volume({"h": 0.0, "mh": 0.0, "rs": "flat", "rh": 0.0, "lv": 1},
                                              {k: v for k, v in p.items() if k in _VOLUME_KEYS})})
    log(f"  roofs by rule (domes.py): " + (", ".join(f"{k} {len(v)}" for k, v in sorted(done.items())) or "none"))
    return dict(done)


def _apply_volume_overrides(city: City, B: list[dict], P: list[dict], children: dict[int, list[int]], log=print) -> int:
    """Apply cities/<id>/volumes.json to the resolved volumes: per-id `h`, `mh`, `rs`, `rh`, `lv`, `nw` on buildings
    (their own volume: the remainder of a building with parts) and on mapped parts, `c` and `rc` on parts; `drop`
    removes a mapped part; `add` gives a building extra parts (drums, domes, spires the map does not have), clipped
    to its outline. Returns entries applied."""
    ovs = load_volume_overrides(city, log)
    if not ovs:
        return 0
    n = 0
    seen = set()
    for bi, b in enumerate(B):
        ov = b["split"] if b.get("split") else ovs.get(b["id"])
        if not ov:
            continue
        seen.add(b["id"])
        if not b.get("split") and all(k in _LOOK_KEYS or k.startswith("_") for k in ov):
            continue                       # an entry that only splits the outline, names its kind or paints it keeps the volume
        b["vol"] = _override_volume(b["vol"], ov)
        b["vol_override"] = True
        if "nw" in ov:
            b["nw"] = bool(ov["nw"])
        n += 1
        for spec in ov.get("add", ()) if not b.get("split") else ():
            g = _added_footprint(city, spec)
            if g is not None:
                # an added part never reaches beyond the outline of its building
                pieces = [q for q in polygons(polygonal(shapely.intersection(g, b["g"], grid_size=GRID)))
                          if q.area >= MIN_AREA]
                g = max(pieces, key=lambda q: q.area) if pieces else None
            if g is None:
                log(f"  warning: volumes.json {b['id']}: an added part lies off the building; ignored")
                continue
            vol = _override_volume({"h": b["vol"]["h"], "mh": 0.0, "rs": "flat", "rh": 0.0, "lv": 1}, spec)
            common = {k: v for k, v in b["common"].items() if k in ("c", "rc", "m", "rm")}
            for key in ("c", "rc"):
                col = normalize_color(spec.get(key))
                if col:
                    common[key] = col
            children[bi].append(len(P))
            tag = {k: b["tag"][k] for k in ("yr", "ys", "ar", "as") if k in b["tag"]}
            P.append({"id": b["id"], "tags": {}, "g": g, "parent": bi, "k": b["k"], "tag": tag, "added": True,
                      "common": common, "era": b["era"], "vol": vol, "nw": bool(spec.get("nw", True))})
            n += 1
    for p in P:
        if p.get("added"):
            continue
        ov = ovs.get(p["id"])
        if not ov:
            continue
        seen.add(p["id"])
        if ov.get("drop"):
            p["drop"] = True
        else:
            p["vol"] = _override_volume(p["vol"], ov)
            if "nw" in ov:
                p["nw"] = bool(ov["nw"])
            for key in ("c", "rc"):
                col = normalize_color(ov.get(key))
                if col:
                    p["common"] = {**p["common"], key: col}
        n += 1
    for key in sorted(set(ovs) - seen):
        log(f"  warning: volumes.json: no building or part {key} in this bake")
    return n


def _nearest_on_rings(rings: list[np.ndarray], e: float, n: float) -> tuple[float, float]:
    """The point of the rings (metres, vertices without repetition) nearest to (e, n)."""
    best, bx, by = float("inf"), e, n
    for ring in rings:
        a = np.asarray(ring, dtype=float)
        b = np.roll(a, -1, axis=0)
        d = b - a
        l2 = (d ** 2).sum(axis=1)
        t = np.clip(((e - a[:, 0]) * d[:, 0] + (n - a[:, 1]) * d[:, 1]) / np.where(l2 > 0, l2, 1.0), 0.0, 1.0)
        px, py = a[:, 0] + t * d[:, 0], a[:, 1] + t * d[:, 1]
        dist = (px - e) ** 2 + (py - n) ** 2
        k = int(np.argmin(dist))
        if dist[k] < best:
            best, bx, by = float(dist[k]), float(px[k]), float(py[k])
    return bx, by


#: styles of the years when whole blocks went up to one design: neighbours of one year, style and storey count are one
ONE_DESIGN_STYLES = {"constructivism", "stalinist", "khrushchev", "soviet_modernism", "contemporary"}


def one_design(B: list[dict], neigh) -> list[int]:
    """For every footprint the smallest id among the houses of one design it stands wall to wall with (its own id when
    it stands alone): docs/style/architecture.md, "Exceptions - ensembles". They share one cornice line:
    `resolve_volume` takes their cornice step from this id.

    Two neighbours are of one design when they have the same year and no storey counts that contradict each other, and
      * the same name in the registers (barracks, arcades, the wings of one house), or
      * both have the same tagged storeys, a known year and the same architect, or
      * both have the same tagged storeys, a known year and the same style of the Soviet years or of today (Stalinist
        avenue fronts, new blocks)."""
    root = list(range(len(B)))

    def find(k):
        while root[k] != k:
            root[k] = root[root[k]]
            k = root[k]
        return k

    def same(a, b):
        ta, tb, ca, cb = a["tag"], b["tag"], a["common"], b["common"]
        la, lb = ta.get("lv_raw"), tb.get("lv_raw")
        if ta.get("yr") != tb.get("yr") or (la is not None and lb is not None and la != lb):
            return False
        if ca.get("n") and ca.get("n") == cb.get("n"):
            return True
        if la is None or lb is None or ta.get("yr") is None:
            return False
        return bool((ca.get("arc") and ca.get("arc") == cb.get("arc"))
                    or (ta.get("ar") in ONE_DESIGN_STYLES and ta.get("ar") == tb.get("ar")))

    for k, b in enumerate(B):
        for o in neigh[k]:
            if o > k and same(b, B[o]):
                root[find(k)] = find(o)
    low: dict[int, int] = {}
    for k, b in enumerate(B):
        r = find(k)
        low[r] = min(low.get(r, b["id"]), b["id"])
    return [low[find(k)] for k in range(len(B))]


def _overhang(x: dict) -> float:
    """How far (metres) a baked footprint reaches beyond the tile it is stored in."""
    i, j = x["tile"]
    minx, miny, maxx, maxy = x["g"].bounds
    return max(0.0, i * TILE_SIZE - minx, j * TILE_SIZE - miny, maxx - (i + 1) * TILE_SIZE, maxy - (j + 1) * TILE_SIZE)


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
    p_ids = {r["id"] for r in raw_p}    # a minaret mapped as building:part + man_made=tower stays a part
    for a in areas:
        mm = a["tags"].get("man_made")
        if mm in MAN_MADE_VOLUMES and "building" not in a["tags"] and a["id"] not in b_ids | p_ids:
            raw_b.append({"id": a["id"], "tags": {**a["tags"], "building": mm}, "g": a["g"]})
            b_ids.add(a["id"])
    raw_b, raw_p, n_both = _split_double_tagged(raw_b, raw_p)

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
    B, n_cont = _drop_containers(B)
    n_split = _split_by_overrides(city, B, log)
    P: list[dict] = []
    for r in raw_p:
        for poly in _footprints(r["g"]):
            P.append({"id": r["id"], "tags": r["tags"], "g": poly})
    log(f"  {len(B)} building footprints ({len(dup)} duplicates and {n_cont} containers dropped, {n_split} split "
        f"off by volumes.json), {len(P)} part "
        f"footprints ({n_both} of them also tagged as buildings) ({time.time() - t0:.1f}s)")

    # ------------------------------------------------------------------ 2. tag attributes (+ enrich)
    paint_b: dict[str, int] = defaultdict(int)     # tagged wall colours, and those wall_paint changed
    paint_p: dict[str, int] = defaultdict(int)
    n_enriched = 0
    unknown_src: dict[str, int] = defaultdict(int)
    overrides = load_volume_overrides(city, lambda *_: None)
    kinds = {i: str(ov["k"]) for i, ov in overrides.items() if ov.get("k")}
    paint = city.paint
    n_kind = 0
    modelled = domes.modelled_ids(city)
    for b in B:
        t = b["tags"]
        k = t.get("building", "yes")
        b["k"] = "yes" if k in ("yes", "true", "1", "") else k
        b["tag"] = read_tags(t)
        if is_cabinet(t, b["g"].area):
            b["tag"] = _cabinet_tags(b["tag"])
            b["cabinet"] = True
        ov = {} if b.get("split") else overrides.get(b["id"]) or {}
        b["common"] = _common(t, stats=paint_b, paint=paint, repaint=ov.get("repaint"))
        en = enrich.get(str(b["id"]))
        if en and not b.get("split"):
            n_enriched += 1
            _apply_facts(b, en, unknown_src, bool(enrich))
        elif b.get("split"):
            # the piece's facts; its `lv` and `h` are volume keys, applied after the volumes are resolved, so that
            # they do not count as tagged storeys for the default storeys of its neighbours
            _apply_facts(b, {k: v for k, v in b["split"].items() if k not in ("lv", "h")}, unknown_src, True)
        for key in ("c", "rc"):                     # a colour set by hand goes before every other source
            col = normalize_color(ov.get(key))
            if col:
                b["common"][key] = col
        if not b.get("split") and b["id"] not in modelled:
            # what the building is: volumes.json `k`, else its tag, corrected for churches (domes.sacred_kind)
            k = kinds.get(b["id"]) or domes.sacred_kind(b)
            n_kind += k != b["k"]
            b["k"] = k
        b["metrics"] = _shape_metrics(b["g"])
    if enrich:
        log(f"  enrich.json applied to {n_enriched} footprints")
    log(f"  {n_kind} buildings get another kind than their tag (volumes.json `k`, places of worship)")
    log(f"  wall colours of the tags: {paint_b['tagged']} building footprints, {paint_b['changed']} of them mapped to "
        f"a facade paint (colors.wall_paint)")
    if unknown_src:
        log(f"  warning: enrich.json source labels without a code (left unknown): {dict(unknown_src)}")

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

    row = one_design(B, neigh)
    log(f"  {sum(1 for k, b in enumerate(B) if row[k] != b['id'])} houses share the cornice line of a neighbour of "
        f"the same design")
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
        b["vol"] = resolve_volume(tg, _volume_kind(b), era, style, depth=m["depth"], area=m["area"],
                                  compact=m["compact"], oid=b["id"], row=row[k], is_part=False, neighbour_levels=nb_lv,
                                  religious=b["k"] in RELIGIOUS or b["tags"].get("amenity") == "place_of_worship")
        b["solid"] = _solid_by_tags(b["tags"], b["k"], False)
        b["nw"] = b["solid"] or _too_thin_for_windows(b["g"], b["vol"])
        if "rc" not in b["common"] and b["k"] not in RELIGIOUS and not b["solid"]:
            rc = paint.guess_roof(b["id"], b["vol"]["rs"] == "flat")
            if rc:
                b["common"]["rc"] = rc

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
    def religious(x):
        return x["k"] in RELIGIOUS or x["tags"].get("amenity") == "place_of_worship"

    for p in P:
        t = p["tags"]
        par = B[p["parent"]] if p["parent"] >= 0 else None
        k = t.get("building:part", "yes")
        p["k"] = (par["k"] if par else "yes") if k in ("yes", "true", "1", "") else k
        tg = read_tags(t)
        if par and par.get("cabinet") and "height" not in t:
            p["drop"] = True                # storeys counted on a cabinet
        pov = overrides.get(par["id"]) or {} if par and not par.get("split") else {}
        common = _common(t, part=True, stats=paint_p, paint=paint, repaint=pov.get("repaint"))
        common.pop("ad", None)
        if pov.get("parts") is False or (pov.get("parts") == "measured" and "height" not in t):
            p["drop"] = True                # the mapped parts do not describe the building (volumes.json `parts`)
        if par:
            if pov.get("domeRc") and "rc" not in common and normalize_roof_shape(tg.get("rs")) in POINTED:
                common["rc"] = normalize_color(pov["domeRc"])
            for key in ("c", "rc", "m", "rm"):
                if key not in common and key in par["common"]:
                    common[key] = par["common"][key]
            for key, src in (("yr", "ys"), ("ar", "as")):   # a fact travels with its source code
                if key not in tg and key in par["tag"]:
                    tg[key] = par["tag"][key]
                    tg.pop(src, None)
                    if src in par["tag"]:
                        tg[src] = par["tag"][src]
        p["tag"], p["common"] = tg, common
        p["era"] = era_from(tg.get("yr"), tg.get("ar")) or (par["era"] if par else "historic")
        m = _shape_metrics(p["g"])
        rel = religious(p) or bool(par and religious(par))
        p["vol"] = resolve_volume(tg, p["k"], p["era"], style, depth=m["depth"], area=m["area"], compact=m["compact"],
                                  oid=p["id"], is_part=True, inherit_h=par["vol"]["h"] if par else None,
                                  storey=storey_height(par["vol"], religious(par)) if par else None, religious=rel)
        p["nw"] = (_solid_by_tags(t, t.get("building:part", "yes"), True) or bool(par and par["solid"])
                   or _too_thin_for_windows(p["g"], p["vol"]))
    dome_rules = _apply_dome_rules(city, B, P, children, neigh, modelled, log)
    n_over = _apply_volume_overrides(city, B, P, children, log)
    n_cut = _cut_sibling_overlaps(P, children)
    n_rem = n_crown = 0
    for bi, kids in children.items():
        b = B[bi]
        kids = [pi for pi in kids if not P[pi].get("drop")]
        children[bi] = kids
        if not kids:
            continue
        b["hp"] = 1
        own = dict(b["vol"])               # the building's own volume, before `h` becomes the top of its parts
        b["vol"]["h"] = round(max(b["vol"]["h"], max(P[pi]["vol"]["h"] for pi in kids)), 2)
        if own["rs"] in POINTED and "rs" not in b["tag"] and not b.get("vol_override"):
            # a dome or a spire nobody tagged, on a building whose domes and spires are mapped as parts
            own["rs"], own["rh"] = "flat", 0.0
        body_top = own["h"] - own["rh"]
        # a part that only crowns the body (a drum, a dome, a turret from the cornice up) does not leave a hole
        # in the body below it; everything else is the mapper's statement about what stands on that ground
        crowns = [pi for pi in kids if _is_crown(P[pi], body_top)]
        n_crown += len(crowns)
        ground = [P[pi]["g"] for pi in kids if pi not in set(crowns)]
        rest = polygonal(shapely.difference(b["g"], unary_union(ground), grid_size=GRID)) if ground else b["g"]
        for piece in polygons(rest):
            if piece.area < 3.0 or thinner_than(piece, 0.8):
                continue
            n_rem += 1
            # the uncovered remainder is the building itself: same id, same attributes
            vol = dict(own)
            children[bi].append(len(P))
            P.append({"id": b["id"], "tags": b["tags"], "g": piece, "parent": bi, "k": b["k"], "tag": b["tag"],
                      "common": {k: v for k, v in b["common"].items() if k in ("c", "rc", "m", "rm")},
                      "era": b["era"], "vol": vol, "remainder": True,
                      "nw": b["solid"] or _too_thin_for_windows(piece, vol)})
    P_alive = sum(1 for p in P if not p.get("drop"))
    log(f"  wall colours of the tags on parts: {paint_p['tagged']} part footprints, {paint_p['changed']} of them mapped "
        f"to a facade paint")
    log(f"  volumes resolved; {sum(1 for k in children.values() if k)} buildings have parts, {n_rem} remainder parts "
        f"({n_crown} crowning parts stand on them), {n_cut} overlapping siblings cut, {n_over} volume overrides, "
        f"{sum(1 for p in P if p['parent'] < 0)} parts without a building, {P_alive} parts in all "
        f"({time.time() - t0:.1f}s)")

    # ------------------------------------------------------------------ 5b. building passages
    ways = cache.load("ways")
    net = load_network(ways, cache.load_json("streets"))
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
    n_ridge = sum(ridge_along_street(x) for x in [B[k] for k in okB] + [P[k] for k in okP])
    log(f"  {n_ridge} gabled roofs of houses in a row turned with the ridge along the street; "
        f"{sum(1 for k in okB if B[k].get('cabinet'))} footprints under {CABINET_AREA:g} m2 stand as cabinets")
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
            # on the stored outline: the node is mapped on the wall, but often a few centimetres off it
            qx, qy = _nearest_on_rings(b["rings"], ent[q]["e"], ent[q]["n"])
            b.setdefault("en", []).append([int(round((qx - ox) * 100)), int(round((qy - oy) * 100)),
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
            if "ys" in tg:
                o["ys"] = tg["ys"]
        if "ar" in tg:
            o["ar"] = tg["ar"]
            if "as" in tg:
                o["as"] = tg["as"]
        o["era"] = x["era"]
        if x.get("nw"):
            o["nw"] = 1
        for key in ("n", "wd", "ad"):
            if key in c:
                o[key] = c[key]
        if "arc" in c and not is_part:
            o["arc"] = c["arc"]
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
    worst = max(((_overhang(x), x["id"]) for x in B + P if x.get("ok") and not x.get("drop")), default=(0.0, None))
    cache.save_json("buildings_info", {"maxOverhang": round(worst[0], 1), "maxOverhangId": worst[1],
                                       "buildings": n_b, "parts": n_p, "overrides": n_over,
                                       "siblingCuts": n_cut, "remainders": n_rem, "crowns": n_crown,
                                       "domeRules": {k: sorted(v) for k, v in sorted(dome_rules.items())}})
    eras: dict[str, int] = defaultdict(int)
    for r in resolved:
        if not r["part"]:
            eras[r["a"]["era"]] += 1
    n_nw = sum(1 for r in resolved if r["a"].get("nw"))
    srcs = {key: dict(sorted(Counter(r["a"].get(key, 0) for r in resolved if not r["part"]).items()))
            for key in ("ys", "as")}
    log(f"  fact sources of buildings (0 = none): year {srcs['ys']}, style {srcs['as']}")
    log(f"  buildings: {n_b} buildings ({dict(eras)}), {n_p} parts, {n_nw} windowless volumes, {n_ent} entrances, "
        f"{n_ao} passage mouths ({time.time() - t0:.1f}s)")
