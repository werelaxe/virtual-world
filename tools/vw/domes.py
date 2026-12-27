"""Domes, drums and bell towers where the map gives only an outline (used by stage `buildings`).

`roof:shape=dome` or `onion` on a whole church, and our own default for a church without a roof tag, used to stretch
one dome over the entire footprint, like an egg. What stands in the city is a body with a low roof, a drum and a
dome over the crossing, and often a bell tower at the west end. The rules, applied to a building WITHOUT mapped parts
and without an entry in volumes.json (whose entries win; the key `church` of an entry steers the first rule):

  church      an Orthodox (or Armenian) church or chapel: a body with a hipped roof, a drum and a dome over the
              crossing, four more drums on a big free-standing church in the Russian taste, a bell tower at the west
              end of a long free-standing one that has no bell tower of its own next to it; the wall height follows the width when nobody measured it
  nave        a church of another confession: a gabled nave, no dome; a synagogue: a hipped roof
  belfry      a bell tower of its own: a square body, two smaller tiers, a small dome and a spire
  dome        any other building tagged dome / onion on an outline that is not round: a hipped body with one dome
              over its middle
  round hall  the same tag on a round hall with a stair or a porch beside it: the dome covers the round part, the
              annexe gets a flat roof
  wide dome   a round hall wider than 12 m whose dome height nobody measured: the dome is shallow, not a hemisphere
  long hip    `pyramidal` on a long or bent block: a hipped roof (a pyramid has one tip over the whole block)

Everything is sized by the footprint and marked [E] in docs/data-format.md: heights and counts are typical ones, not
facts about the building. A building that a landmark model of `src/cities/<id>/landmarks/` draws is left alone.
"""
from __future__ import annotations

import json
import math
import re

import shapely
from shapely.geometry import LineString, Point, Polygon

from .config import ROOT, City
from .geo import unit_hash
from .geom import GRID, MIN_AREA, polygonal, polygons
from .heights import POINTED, RELIGIOUS, default_roof_height

GILT = "#c9a648"
#: roof paint of a dome nobody tagged: zinc grey, dark, patina green, blue, gilt, with their shares [E]
DOME_PAINTS = (("#7f8a90", 0.34), ("#4c565c", 0.2), ("#5f8577", 0.24), ("#46648a", 0.06), (GILT, 0.16))
#: a round hall wider than this has a shallow dome, metres
WIDE_DOME = 12.0
#: the facade generator gives a church volume its windows only from this wall height on (src/world/facade/plan.js), metres
WINDOW_WALL = 6.6
#: a church whose bell tower is a building of its own this near gets no second one, metres between the outlines
OWN_TOWER = 60.0
#: outlines at least this compact (4 pi A / P^2; a circle has 1, a square 0.785) may carry one dome over all of it
ROUND = 0.85
#: an outline that follows its inscribed circle over this share of the circumference is a round hall with an annexe
ROUND_ARC = 0.9
#: kinds whose dome or barrel really is the whole volume
WHOLE_DOME_KINDS = {"storage_tank", "gasometer", "silo", "tent", "greenhouse", "hangar", "roof", "stadium"}
#: roof tags that describe the body of a church (its domes are not in the map then)
BODY_SHAPES = {"hipped", "gabled", "half-hipped", "flat"}

_SACRED_NAME = re.compile(r"церк|церков|собор|храм|часовн|колокольн|звонниц|кирх|кост[её]л|монастыр|подвор|скит|синагог|"
                          r"мечет|молитв|обител|church|cathedral|chapel|synagogue", re.I)
_BELFRY_NAME = re.compile(r"колокольн|звонниц|bell tower", re.I)
_NAVE_NAME = re.compile(r"лютеран|католич|кост[её]л|кирх|реформат|евангел|баптист|англикан|lutheran|catholic", re.I)
_DOMED_DENOMINATIONS = ("orthodox", "old_believers", "armenian", "apostolic", "coptic")


# ------------------------------------------------------------------------------------------------ what a building is
def _name(b: dict) -> str:
    return str(b.get("common", {}).get("n") or b["tags"].get("name") or "")


def is_worship(tags: dict) -> bool:
    """A place of worship; a school or a shop that names its religion is not one."""
    return tags.get("amenity") == "place_of_worship" or ("religion" in tags and "amenity" not in tags
                                                         and "shop" not in tags and "office" not in tags)


def sacred_kind(b: dict) -> str:
    """The kind of building `b` (`k`, `tags`, `common`): its building tag, except that
      * an untyped building (`yes`) that is a place of worship gets the kind of its religion and name, so that it is
        not dressed as a tenement; a `tower` that carries bells is a bell tower;
      * a building tagged as a church that is a school, an office block or a house with a chapel (no place of worship,
        three storeys or more, and a name without a word for a church, or a nameless "chapel" as big as a house) is an
        untyped house."""
    k, t = b["k"], b["tags"]
    name = _name(b)
    if k == "tower" and (t.get("tower:type") == "bell_tower" or _BELFRY_NAME.search(name)):
        return "bell_tower"
    if k == "yes" and is_worship(t):
        if t.get("tower:type") == "bell_tower" or _BELFRY_NAME.search(name):
            return "bell_tower"
        rel = t.get("religion")
        if rel == "jewish":
            return "synagogue"
        if rel == "muslim":
            return "mosque"
        if rel not in (None, "christian"):
            return "temple"
        low = name.lower()
        return "cathedral" if "собор" in low else "chapel" if "часовн" in low else "church"
    if k in RELIGIOUS and not is_worship(t) \
            and (not _SACRED_NAME.search(name) if name else k == "chapel" and b["g"].area > 300.0):
        try:
            storeys = float(str(t.get("building:levels", "0")).replace(",", "."))
        except ValueError:
            storeys = 0.0
        if storeys >= 3:
            return "yes"
    return k


def is_domed(b: dict) -> bool:
    """Whether a church of this confession has a dome: Orthodox, Old Believers, Armenian, and a church of which the
    map says nothing (in the cities baked so far that is an Orthodox one)."""
    t = b["tags"]
    if t.get("religion") not in (None, "christian") or b["k"] in ("synagogue", "mosque", "shrine"):
        return False
    d = str(t.get("denomination") or "").lower()
    if d:
        return any(x in d for x in _DOMED_DENOMINATIONS)
    return not _NAVE_NAME.search(_name(b))


def modelled_ids(city: City) -> set[int]:
    """OSM ids drawn by hand-built landmark models: the `volumes` of `src/cities/<id>/landmarks/*.osm.json`."""
    out: set[int] = set()
    folder = ROOT / "src" / "cities" / city.id / "landmarks"
    if not folder.is_dir():
        return out
    for path in sorted(folder.glob("*.osm.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        for v in data.get("volumes", ()):
            if isinstance(v.get("id"), int):
                out.add(v["id"])
    return out


# --------------------------------------------------------------------------------------------------------- geometry
def roundness(poly: Polygon) -> float:
    return 4.0 * math.pi * poly.area / max(poly.length ** 2, 1e-9)


def crossing(poly: Polygon) -> tuple[float, float, float]:
    """(e, n, r): where the dome stands and the radius of the free circle there. The centre of the widest place of
    the outline (the crossing of a cruciform plan, the nave in front of a narrower refectory); the centroid when
    it is nearly as wide there, so that a plain rectangle gets its dome in the middle."""
    line = shapely.maximum_inscribed_circle(poly, tolerance=0.05)
    (x, y), r = line.coords[0], line.length
    c = poly.centroid
    if poly.contains(c):
        rc = c.distance(poly.boundary)
        if rc >= 0.86 * r:
            return c.x, c.y, rc
    return x, y, r


def arc_share(poly, e: float, n: float, r: float) -> float:
    """The share of the circle (e, n, r) that runs along the outline (within a tenth of the radius)."""
    ring = poly.boundary
    return sum(ring.distance(Point(e + r * math.cos(t), n + r * math.sin(t))) <= 0.1 * r
               for t in (math.pi * k / 90.0 for k in range(180))) / 180.0


def axis(poly: Polygon) -> tuple[float, float, float]:
    """(azimuth 0..180 of the long axis in degrees, short side, long side) of the outline's box; for a nearly square
    one the axis closest to east-west, the way a church lies."""
    c = list(poly.minimum_rotated_rectangle.exterior.coords)
    a = (c[1][0] - c[0][0], c[1][1] - c[0][1])
    b = (c[2][0] - c[1][0], c[2][1] - c[1][1])
    la, lb = math.hypot(*a), math.hypot(*b)
    az = [math.degrees(math.atan2(v[0], v[1])) % 180.0 for v in (a, b)]
    if max(la, lb) < 1.15 * min(la, lb):
        k = 0 if abs(az[0] - 90.0) <= abs(az[1] - 90.0) else 1
    else:
        k = 0 if la >= lb else 1
    return az[k], min(la, lb), max(la, lb)


def disc(e: float, n: float, d: float, sides: int = 16, az: float = 0.0) -> Polygon:
    """A regular polygon `d` across its flats; a side faces azimuth `az`."""
    r = d / 2.0 / math.cos(math.pi / sides)
    t0 = math.radians(90.0 - az) + math.pi / sides
    p = Polygon([(e + r * math.cos(t0 + 2 * math.pi * k / sides), n + r * math.sin(t0 + 2 * math.pi * k / sides))
                 for k in range(sides)])
    return shapely.set_precision(p, GRID)


def box(e: float, n: float, w: float, az: float) -> Polygon:
    """A square `w` wide with a side facing azimuth `az`."""
    return disc(e, n, w, 4, az)


# ----------------------------------------------------------------------------------------------------- the assemblies
def dome_on_drum(e: float, n: float, d: float, base: float, drum: float, dome: str, rc: str, *, az: float = 0.0,
                 cap: float | None = None, lantern: bool = True, cross: bool = True) -> list[dict]:
    """A drum `d` across from height `base`, `drum` high, with its dome (`onion` or `dome`, `cap` high), a lantern on
    a wide round dome, and a gilded finial. Parts: {g, mh, h, rs, rh, rc?, nw}. A drum from 7 m wide has windows, and
    faces wide enough for them."""
    big = dome == "dome" and d >= 5.0 and lantern
    if cap is None:
        cap = d * (1.05 if dome == "onion" else 0.5)
    sides = 8 if d < 4.0 else 12 if d < 9.8 else 16
    top = base + drum
    out = [{"g": disc(e, n, d, sides, az), "mh": base, "h": top + cap, "rs": dome, "rh": cap, "rc": rc, "nw": d < 7.0}]
    top += cap
    if big:
        ld = max(1.2, 0.2 * d)
        lh = 0.24 * d
        out.append({"g": disc(e, n, ld, 8, az), "mh": top - 0.12 * d, "h": top + lh, "rs": "onion", "rh": 0.6 * lh,
                    "rc": rc, "nw": True})
        top += lh
    if cross:
        fh = min(3.6, 0.7 + 0.32 * d)
        out.append({"g": disc(e, n, 0.96, 6, az), "mh": top - 0.35, "h": top + fh, "rs": "cone", "rh": fh + 0.15,
                    "rc": GILT, "nw": True})
    return out


def bell_tower(e: float, n: float, w: float, az: float, shaft: float, tent: bool, rc: str, *, base: float = 0.0,
               spire: float | None = None) -> list[dict]:
    """A bell tower `w` wide: a square shaft from `base` to `shaft`, a second square tier, an octagon, and on it a
    small dome with a spire, or a tent roof with a little onion (`tent`: the Russian taste)."""
    z = shaft
    out = []
    if shaft - base > 0.5:
        out.append({"g": box(e, n, w, az), "mh": base, "h": z, "rs": "flat", "rh": 0.0, "nw": False})
    tier = max(0.95 * w, WINDOW_WALL if w >= 3.6 else 0.0)            # the openings of the bells
    if tent:
        z1 = z + tier
        cap = 1.3 * w
        out.append({"g": disc(e, n, 0.94 * w, 8, az), "mh": z, "h": z1 + cap, "rs": "pyramidal", "rh": cap, "rc": rc,
                    "nw": False})
        z = z1 + cap
        d = max(1.1, 0.24 * w)
        out.append({"g": disc(e, n, d, 8, az), "mh": z - 0.7, "h": z + 1.3 * d, "rs": "onion", "rh": 1.1 * d,
                    "rc": GILT, "nw": True})
        return out
    z1 = z + tier
    out.append({"g": box(e, n, 0.82 * w, az), "mh": z, "h": z1, "rs": "flat", "rh": 0.0, "nw": False})
    z2 = z1 + 0.72 * w
    cap = 0.36 * w
    out.append({"g": disc(e, n, 0.72 * w, 8, az), "mh": z1, "h": z2 + cap, "rs": "dome", "rh": cap, "rc": rc,
                "nw": w < 6.6})                                       # faces of 2 m and more take a window
    z = z2 + cap
    sp = 1.15 * w if spire is None else spire
    out.append({"g": disc(e, n, max(1.1, 0.17 * w), 8, az), "mh": z - 0.3, "h": z + sp, "rs": "cone", "rh": sp + 0.2,
                "rc": GILT, "nw": True})
    return out


def dome_paint(oid: int) -> str:
    u, acc = unit_hash("dome", oid), 0.0
    for col, share in DOME_PAINTS:
        acc += share
        if u < acc:
            return col
    return DOME_PAINTS[0][0]


def wall_height(width: float, lv: float | None, h: float | None) -> float:
    """Height of a church's walls from the free width of its nave: 4.4 m on a chapel 4 m wide, 11 m on a nave of 17,
    never above 17, and high enough for windows when it is wider than 4.2 m. Tagged levels bound it: at most 4.5 m and 5.6 a level (one level of a church is a tall one), and
    from three levels up (rooms below the church) at least 3.9 a level; a tagged height is the top of the cross, so
    the walls end below its half."""
    w = min(17.0, 2.4 + 0.5 * width)
    if lv is not None and lv >= 1:
        lo = min(17.0, lv * 3.9 + 0.5) if lv >= 3 else 0.0
        w = max(lo, min(w, lv * 5.6 + 4.5))
    if h is not None:
        w = min(w, 0.5 * h)
    if width >= 4.2 and (h is None or h >= 2.0 * WINDOW_WALL):
        w = max(w, WINDOW_WALL)
    return round(w, 2)


def russian_taste(tag: dict) -> bool:
    """Onion domes: everything after 1835 except the classicists; before that, round domes with a lantern."""
    ar, yr = tag.get("ar"), tag.get("yr")
    if ar in ("classicism", "neoclassical_revival", "baroque", "petrine_baroque"):
        return False
    return yr is None or yr >= 1835


# ------------------------------------------------------------------------------------------------------- the rules
def church_plan(b: dict, attached: bool, spec: dict | None = None, to_en=None, own_tower: bool = False) -> dict:
    """The numbers of the `church` rule for building `b`; `spec` (volumes.json `church`) overrides any of them:
    `walls`, `rs`, `rh` of the body; `at` [lat, lon] and `az` of the crossing; `d`, `drum`, `cap`, `dome` (onion | dome)
    and `rc` of the main dome; `domes` 1 or 5, with `off` (metres from the middle to each small drum along both axes),
    `small` (their width), `smallDrum`, `smallRc` (their colour, else `rc`), `smallDome` (onion | dome; without it like
    the main one, onions on a church in the Russian taste); `belfry`: false, or {`at`, `w`, `shaft`, `tent`, `spire`, `rc`} (without `at` at the west end)."""
    g, tag = b["g"], b["tag"]
    e, n, r = crossing(g)
    az, short, long_ = axis(g)
    width = 2.0 * r
    russian = russian_taste(tag)
    walls = wall_height(width, tag.get("lv_raw"), tag.get("h"))
    share = 0.3 if attached else 0.42
    d = min(12.0, max(1.4, share * width))
    dome = "onion" if russian and d <= 8.0 else "dome"
    p = {"walls": walls, "rs": tag["rs"] if tag.get("rs") in BODY_SHAPES else "hipped",
         "rh": round(min(4.5, max(0.8, 0.2 * width)), 1), "e": e, "n": n, "az": az, "d": round(d, 1),
         "drum": None, "cap": None, "dome": dome, "rc": b["common"].get("rc") or dome_paint(b["id"]),
         "domes": 5 if russian and not attached and g.area >= 330.0 and width >= 13.0 else 1,
         "off": None, "small": None, "smallDrum": None, "smallDome": None, "smallRc": None,
         "belfry": None}
    if not attached and not own_tower and g.area >= 250.0 and long_ >= 1.5 * short and abs(az - 90.0) <= 40.0:
        p["belfry"] = {}
    if spec:
        if "at" in spec and to_en:
            p["e"], p["n"] = to_en(float(spec["at"][1]), float(spec["at"][0]))
        p.update({k: v for k, v in spec.items() if k in p and k not in ("e", "n")})
    if p["rs"] == "flat":
        p["rh"] = 0.0
    if p["drum"] is None:
        p["drum"] = p["rh"] + (0.5 if p["dome"] == "onion" else 0.42) * p["d"]
    if p["cap"] is None and russian and p["dome"] == "dome":
        p["cap"] = 0.7 * p["d"]                                       # a helmet, not a bowl
    if p["small"] is None:
        p["small"] = round(max(1.2, 0.42 * p["d"]), 1)
    if p["off"] is None:
        p["off"] = 0.66 * r
    if p["smallDrum"] is None:
        p["smallDrum"] = p["rh"] * 0.6 + 0.7 * p["small"]
    if p["smallDome"] is None:
        p["smallDome"] = "onion" if russian else p["dome"]
    p["russian"] = russian
    return p


def west_end(g: Polygon, e: float, n: float, az: float, w: float) -> tuple[float, float, float, float]:
    """Where a bell tower `w` wide stands at the west end of `g` on the axis through (e, n): (e, n, w, distance from
    (e, n)). A porch about as wide as the tower becomes its foot: the tower takes the width of the porch, so that no
    strip of the porch is left round it."""
    ux, uy = math.sin(math.radians(az)), math.cos(math.radians(az))
    if ux > 0:
        ux, uy = -ux, -uy

    def across(t: float) -> tuple[float, float]:
        """(offset of the middle from the axis, width) of the outline across the axis, `t` from (e, n)."""
        x, y = e + ux * t, n + uy * t
        cut = shapely.intersection(LineString([(x - uy * 200, y + ux * 200), (x + uy * 200, y - ux * 200)]), g)
        for q in getattr(cut, "geoms", [cut]):
            if q.geom_type == "LineString" and q.distance(Point(x, y)) < 0.1:
                m = q.interpolate(0.5, normalized=True)
                return (m.x - x) * uy - (m.y - y) * ux, q.length
        return 0.0, 0.0

    hit = shapely.intersection(LineString([(e, n), (e + ux * 300.0, n + uy * 300.0)]), g)
    reach = max((math.hypot(q[0] - e, q[1] - n) for q in shapely.get_coordinates(hit)), default=0.0)
    porch = [across(reach - 1.0), across(reach - w / 2.0)]
    off = 0.0
    if 0.6 * w <= max(q[1] for q in porch) <= 1.3 * w:
        off, w = max(porch, key=lambda q: q[1])
        w += 0.2
    t = reach - w / 2.0 + 0.05
    return e + ux * t + uy * off, n + uy * t - ux * off, w, t


def church_parts(b: dict, p: dict, to_en=None) -> list[dict]:
    """The parts of a church from its plan. The small drums stand only where they fit inside the outline, all four or
    none."""
    g = b["g"]
    e, n, base = p["e"], p["n"], p["walls"]
    out = dome_on_drum(e, n, p["d"], base, p["drum"], p["dome"], p["rc"], az=p["az"], cap=p["cap"],
                       lantern=p["dome"] == "dome")
    ux, uy = math.sin(math.radians(p["az"])), math.cos(math.radians(p["az"]))
    if p["domes"] == 5:
        inner = g.buffer(-0.2)
        spots = [(e + p["off"] * (sx * ux + sy * uy), n + p["off"] * (sx * uy - sy * ux))
                 for sx, sy in ((1, 1), (1, -1), (-1, -1), (-1, 1))]
        if all(inner.contains(disc(x, y, p["small"], 8)) for x, y in spots) \
                and p["off"] * math.sqrt(2.0) > (p["d"] + p["small"]) / 2.0 + 0.3:
            for x, y in spots:
                out += dome_on_drum(x, y, p["small"], base, p["smallDrum"], p["smallDome"], p["smallRc"] or p["rc"],
                                    az=p["az"], lantern=False)
    bf = p["belfry"]
    if isinstance(bf, dict):
        w = float(bf.get("w") or min(8.0, max(4.0, 0.36 * 2.0 * crossing(g)[2])))
        if "at" in bf and to_en:
            x, y = to_en(float(bf["at"][1]), float(bf["at"][0]))
        else:
            x, y, w, t = west_end(g, e, n, p["az"], w)
            if t < p["d"] / 2.0 + w / 2.0 + 1.5:
                return out
        tower = box(x, y, w, p["az"])
        if shapely.intersection(tower, g).area >= 0.8 * tower.area:
            tent = bool(bf.get("tent", p["russian"]))
            out += bell_tower(x, y, w, p["az"], float(bf.get("shaft") or base + 0.5 * w), tent,
                              bf.get("rc") or p["rc"], spire=bf.get("spire"))
    return out


def _clip(parts: list[dict], outline: Polygon) -> list[dict]:
    """Parts cut to the outline of the building (an added part never reaches beyond it); slivers are dropped."""
    out = []
    for p in parts:
        pieces = [q for q in polygons(polygonal(shapely.intersection(p["g"], outline, grid_size=GRID)))
                  if q.area >= MIN_AREA]
        if pieces:
            out.append({**p, "g": max(pieces, key=lambda q: q.area)})
    return out


def _body(vol: dict, walls: float, rs: str, rh: float, lv: int | None = None) -> dict:
    rh = 0.0 if rs == "flat" else round(rh, 2)
    return {"h": round(walls + rh, 2), "mh": 0.0, "rs": rs, "rh": rh, "lv": lv if lv else vol["lv"]}


def apply_rule(b: dict, attached: bool, spec: dict | None = None, to_en=None,
               own_tower: bool = False) -> tuple[str, dict, list[dict]] | None:
    """The rule that fits building `b` (no parts of its own): (name of the rule, its new body volume, added parts),
    or None when the building stays as resolved. `b`: `id`, `k`, `tags`, `tag` (read_tags), `common`, `era`, `g`,
    `vol`, `metrics`. `spec`: the `church` entry of volumes.json. `own_tower`: its bell tower is another building."""
    g, k, tag, vol = b["g"], b["k"], b["tag"], b["vol"]
    area = g.area
    shape = tag.get("rs")
    if vol["mh"] > 0 or area < 8.0:
        return None
    if spec is None and k == "bell_tower":
        if shape not in (None, "dome", "onion") or area < 16.0:
            return None
        e, n, r = crossing(g)
        az, _, _ = axis(g)
        w = 2.0 * r
        shaft = 0.42 * tag["h"] if tag.get("h") else max(9.0, min(16.0, 0.8 * w))
        body = _body(vol, shaft, "hipped", 0.08 * w, 1)
        return "belfry", body, _clip(bell_tower(e, n, 0.72 * w, az, shaft, False, b["common"].get("rc")
                                                or dome_paint(b["id"]), base=shaft), g)
    if spec is not None or k in RELIGIOUS:
        tent = shape in ("pyramidal", "cone") and area >= 150.0 and "rh" not in tag
        if spec is None and shape is not None and shape not in ("dome", "onion") and shape not in BODY_SHAPES and not tent:
            return None                                     # a small tent: the mapper describes that very roof
        if spec is None and not is_domed(b):
            if k == "mosque" or shape in BODY_SHAPES:
                return None
            r = crossing(g)[2]
            walls = wall_height(2.0 * r, tag.get("lv_raw"), tag.get("h"))
            lv = max(1, min(3, round(walls / 9.0)))
            if k == "synagogue":
                return "nave", _body(vol, walls, "hipped", min(4.5, max(1.0, 0.22 * 2.0 * r)), lv), []
            return "nave", _body(vol, walls, "gabled", min(8.0, max(1.2, 0.31 * 2.0 * r)), lv), []
        p = church_plan(b, attached, spec, to_en, own_tower)
        if tent and "dome" not in (spec or {}):             # a tent over the crossing, not over the whole church
            p.update(dome="pyramidal", cap=1.4 * p["d"], domes=1)
        lv = max(1, min(3, round(p["walls"] / 9.0)))
        return "church", _body(vol, p["walls"], p["rs"], p["rh"], lv), _clip(church_parts(b, p, to_en), g)
    if k in WHOLE_DOME_KINDS:
        return None
    if vol["rs"] in ("dome", "onion") and area >= 100.0:
        r = crossing(g)[2]
        if roundness(g) >= ROUND:
            d = 2.0 * r
            if d <= WIDE_DOME or "rh" in tag:
                return None
            rh = min(vol["rh"], 0.18 * d)
            walls = vol["h"] - vol["rh"]
            if tag.get("h") is not None:
                rh = min(rh, 0.4 * tag["h"])
                walls = tag["h"] - rh
            return "wide dome", _body(vol, walls, "dome", rh), []
        if area < 150.0 or "rh" in tag:
            return None
        walls = vol["h"] - vol["rh"]
        line = shapely.maximum_inscribed_circle(g, tolerance=0.05)
        (e, n), r_in = line.coords[0], line.length
        if arc_share(g, e, n, r_in) >= ROUND_ARC:           # a round hall with a stair beside it: a gasholder
            rh = round(min(vol["rh"], 0.18 * 2.0 * r_in), 2)
            hall = shapely.intersection(Point(e, n).buffer(1.03 * r_in, quad_segs=8), g)
            part = {"g": hall, "mh": 0.0, "h": round(walls + rh, 2), "rs": "dome", "rh": rh, "lv": vol["lv"],
                    "nw": bool(b.get("solid"))}
            return "round hall", _body(vol, walls, "flat", 0.0), _clip([part], g)
        rh = default_roof_height("hipped", b["metrics"]["depth"], b["era"], "yes")
        sacred = bool(_SACRED_NAME.search(_name(b)))
        d = min(16.0, max(4.0, 1.1 * r)) if sacred else min(10.0, max(4.0, 0.7 * r))
        e, n, _ = crossing(g)
        az, _, _ = axis(g)
        rc = b["common"].get("rc") or (dome_paint(b["id"]) if b["era"] == "historic" else DOME_PAINTS[0][0])
        parts = dome_on_drum(e, n, round(d, 1), walls, rh + 0.2 * d if sacred else 0.75 * rh + 0.1 * d, "dome", rc,
                             az=az, cap=0.42 * d, lantern=sacred, cross=sacred)
        return "dome", _body(vol, walls, "hipped", rh), _clip(parts, g)
    if vol["rs"] == "pyramidal" and area >= 150.0 and "rh" not in tag and "h" not in tag:
        _, short, long_ = axis(g)
        if long_ > 1.3 * short or area < 0.75 * short * long_:
            walls = vol["h"] - vol["rh"]
            return "long hip", _body(vol, walls, "hipped", default_roof_height("hipped", b["metrics"]["depth"], b["era"],
                                                                               k)), []
    return None


__all__ = ["apply_rule", "church_plan", "church_parts", "crossing", "axis", "bell_tower", "dome_on_drum", "modelled_ids",
           "sacred_kind", "is_domed", "wall_height", "roundness", "POINTED"]
