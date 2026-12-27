"""Corrections of the map before anything is built from it: `cities/<id>/map.json` (used by stage `extract`).

The OSM extract is what people drew; some of it is wrong for a picture of the city (a stone square tagged
`surface=dirt`), and some of what a city looks like is not in it at all (no car stands on Red Square). The file
changes the *tags* of the extract, so every later stage (carriageways, parking rows, navigation, ground) follows
without knowing of it:

    { "tags": { "r1577674": { "surface": "sett" }, "w123": { "note": null } },   // set a tag; null removes it
      "drop": ["w1088017804"],                                                   // objects that are not there
      "carFree": [
        { "name": "Красная площадь", "areas": ["r1577673"], "roads": "pedestrian" },   // ground of mapped areas,
        { "name": "Кремль", "poly": [[55.7549, 37.6170], ...] },                       // a polygon (lat, lon),
        { "name": "squares", "where": { "place": "square" }, "roads": "noParking" },   // every area with these tags,
        { "name": "lanes", "streets": ["Никольская улица"] } ] }                       // or streets by name

Ids are `n` / `w` / `r` and the OSM number. A street belongs to a zone with at least half of its length on its ground
(widened by `margin`, 2 m) and, when `streets` is given, by its name; the first zone that holds it decides. It loses its
parked cars (`noParking`), is closed to ordinary traffic as well (`closed`, the default: this empties the yard drives
too), or becomes paving without a carriageway (`pedestrian`, `highway=pedestrian`).
See docs/data-format.md, "Map corrections".
"""
from __future__ import annotations

import hashlib
import json

import shapely
from shapely.geometry import LineString, Polygon

from .config import City

FILE = "map.json"
#: classes a car drives on; the others are left as they are
DRIVEN = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street",
          "service", "road", "track", "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link"}
#: tags that would let some traffic back in, or say where cars stand
_LIFTED = ("access", "vehicle", "psv", "bus", "taxi")
_ROWS = ("parking:", "busway", "lanes:bus", "lanes:psv")
#: share of a street's length inside a car-free polygon from which the whole street belongs to it
INSIDE = 0.5


def signature(city: City) -> str | None:
    """What the extract cache was corrected with: a hash of the file, None without one."""
    path = city.dir / FILE
    return hashlib.sha256(path.read_bytes()).hexdigest()[:16] if path.exists() else None


def load(city: City) -> dict:
    path = city.dir / FILE
    if not path.exists():
        return {}
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, dict):
        raise ValueError(f"{path} is not an object")
    return data


def _key(kind: str, oid: int) -> str:
    """Extract id -> key of the file. Areas and buildings carry a relation as a negative id."""
    if kind == "n":
        return f"n{oid}"
    return f"r{-oid}" if oid < 0 else f"{'r' if kind == 'r' else 'w'}{oid}"


def _zone_shape(zone: dict, areas: list[dict], to_en):
    """The ground of a `carFree` zone: its polygon, mapped areas by id, mapped areas by tag; None for a zone by name only."""
    shapes = []
    if zone.get("poly"):
        shapes.append(Polygon([to_en(float(lon), float(lat)) for lat, lon in zone["poly"]]).buffer(0))
    ids, where = set(zone.get("areas") or ()), zone.get("where") or {}
    if ids or where:
        shapes += [a["g"] for a in areas if _key("a", a["id"]) in ids
                   or (where and all(a["tags"].get(k) == v for k, v in where.items()))]
    if not shapes:
        return None
    return shapely.union_all(shapes).buffer(float(zone.get("margin", 2.0)), quad_segs=2)


def close_ways(ways: list[dict], zones: list[dict], areas: list[dict], to_en) -> dict[str, int]:
    """Take the cars out of the streets of the `carFree` zones (the first zone that holds a street decides).
    Returns {name of the zone: streets changed}."""
    shaped = []
    for z in zones:
        g = _zone_shape(z, areas, to_en)
        if g is not None:
            shapely.prepare(g)
        shaped.append((z, g, set(z.get("streets") or ())))
    done = {z.get("name", "?"): 0 for z in zones}
    for w in ways:
        hw = w["tags"].get("highway")
        if hw not in DRIVEN and hw != "pedestrian":
            continue
        xy = w["xy"]
        line = LineString(list(zip(xy[0::2], xy[1::2])))
        if line.length <= 0:
            continue
        for z, g, names in shaped:
            if names and w["tags"].get("name") not in names:
                continue
            if g is not None and (not g.intersects(line) or g.intersection(line).length < INSIDE * line.length):
                continue
            t = w["tags"] = {k: v for k, v in w["tags"].items() if not k.startswith(_ROWS)}
            t["parking:both"] = "no"
            roads = z.get("roads", "closed")
            if roads != "noParking" and hw != "pedestrian":
                for k in _LIFTED:
                    t.pop(k, None)
                t["motor_vehicle"] = "no"
                if roads == "pedestrian" and hw != "service":
                    t["highway"] = "pedestrian"
            done[z.get("name", "?")] += 1
            break
    return done


def apply(city: City, *, nodes: list, ways: list, buildings: list, parts: list, areas: list, relations: list, log=print) -> None:
    """Correct the records of the extract in place. A key that matches nothing is reported."""
    data = load(city)
    if not data:
        return
    tags, drop = data.get("tags") or {}, set(data.get("drop") or ())
    seen: set[str] = set()
    for kind, records in (("n", nodes), ("w", ways), ("a", buildings), ("a", parts), ("a", areas), ("r", relations)):
        kept = []
        for rec in records:
            key = _key(kind, rec["id"])
            if key in drop:
                seen.add(key)
                continue
            new = tags.get(key)
            if new:
                seen.add(key)
                t = dict(rec["tags"])
                for k, v in new.items():
                    if v is None:
                        t.pop(k, None)
                    else:
                        t[k] = str(v)
                rec["tags"] = t
            kept.append(rec)
        if len(kept) != len(records):
            records[:] = kept
    for key in sorted((set(tags) | drop) - seen):
        log(f"  warning: {FILE}: no object {key} in this extract")
    zones = data.get("carFree") or []
    done = close_ways(ways, zones, areas, city.proj.to_en)
    log(f"  {FILE}: {len(seen & set(tags))} objects with corrected tags, {len(seen & drop)} left out, "
        f"{sum(done.values())} streets without cars ({', '.join(f'{k} {v}' for k, v in done.items())})")
