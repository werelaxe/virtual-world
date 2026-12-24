"""Synthesised street lamps where the baked carriageway is not where the way's width says (stage `synth`).

A small town baked up to stage `synth` (no PBF: the test writes the extract cache layers itself):

    "Длинная улица" (secondary, 8 m) along n = 100, with a mapped carriageway area (`area:highway`) that is 1 m
    wider than the way on its north side: Nevsky between the Moika and the Griboyedov canal in miniature;
    "Широкий проспект", two one-way carriageways (7 m each) along n = 300 and n = 318 with an 11 m land median:
    Bolshaya Konyushennaya and Admiralteysky prospekt in miniature.
"""
import json

import pytest
from shapely.geometry import box

from vw.config import load_city
from vw.geo import Projection
from vw.stages import STAGES
from vw.store import Cache

LAT0, LON0 = 59.94, 30.31


def way(wid, tags, pts, first_node):
    return {"id": wid, "tags": tags, "nd": [first_node + k for k in range(len(pts))],
            "xy": [v for p in pts for v in p]}


@pytest.fixture(scope="module")
def town(tmp_path_factory):
    root = tmp_path_factory.mktemp("lamps")
    city_dir, out_dir, cache_dir = root / "cities" / "lamps", root / "out", root / "cache"
    city_dir.mkdir(parents=True)
    proj = Projection(LAT0, LON0)
    max_lon, max_lat = proj.to_lonlat(499.0, 499.0)
    cfg = {"id": "lamps", "name": {"ru": "Фонари", "en": "Lamps"},
           "source": {"pbfUrl": "https://example.invalid/lamps.osm.pbf", "pbfCache": ".cache/osm/lamps.osm.pbf"},
           "origin": {"lat": LAT0, "lon": LON0},
           "bbox": {"minLat": LAT0, "minLon": LON0, "maxLat": max_lat, "maxLon": max_lon},
           "spawn": {"lat": LAT0, "lon": LON0, "yaw": 0}, "timezoneOffsetHours": 3, "waterLevel": -2.6,
           "curbHeight": 0.15,
           "style": {"levelHeight": {"historic": 3.9, "modern": 2.9, "default": 3.3}, "defaultLevels": {"yes": 4},
                     "defaultRoof": {"historic": "hipped", "modern": "flat"}, "historicMaxLevels": 7}}
    (city_dir / "city.json").write_text(json.dumps(cfg, ensure_ascii=False), encoding="utf-8")
    city = load_city(city_dir, out_dir=out_dir)
    city.cache_dir = cache_dir
    cache_dir.mkdir()
    long_street = {"highway": "secondary", "name": "Длинная улица", "width": "8"}
    avenue = {"highway": "primary", "name": "Широкий проспект", "width": "7", "oneway": "yes"}
    ways = [
        way(1, long_street, [(-50, 100), (250, 100), (550, 100)], 10),
        way(2, avenue, [(-50, 300), (250, 300), (550, 300)], 20),
        way(3, avenue, [(550, 318), (250, 318), (-50, 318)], 30),
    ]
    buildings = [{"id": 1001, "tags": {"building": "yes", "building:levels": "4"}, "g": box(400, 400, 430, 430)}]
    areas = [
        # the carriageway as mapped: 1 m wider than the way on the north side (kerb at n = 105, not 104)
        {"id": 3001, "tags": {"area:highway": "secondary"}, "g": box(-50, 96, 550, 105)},
    ]
    cache = Cache(cache_dir)
    cache.save("nodes", [])
    cache.save("ways", ways)
    cache.save("buildings", buildings)
    cache.save("parts", [])
    cache.save("areas", areas)
    cache.save("relations", [])
    cache.save("broken", [])
    log: list[str] = []
    for name, _, fn in STAGES:
        fn(city, cache, log.append)
        if name == "synth":
            break
    T = 250
    lamps = [(int(k.split("_")[0]) * T + p["x"] / 100, int(k.split("_")[1]) * T + p["y"] / 100, p)
             for k, f in cache.load_json("layer_synth").items() for p in f.get("props", ()) if p["k"] == "lamp"]
    return {"lamps": lamps, "info": cache.load_json("synth_info"), "log": log}


def _row(lamps, lo, hi):
    return sorted(x for x, y, _ in lamps if lo < y < hi)


def _even(xs, lo=30.0, hi=40.0):
    return all(lo <= b - a <= hi for a, b in zip(xs, xs[1:]))


def test_a_kerb_beyond_the_way_width_gets_its_lamps(town):
    lamps = town["lamps"]
    south, north = _row(lamps, 90, 100), _row(lamps, 100, 110)
    # both kerbs lit over the whole street (500 m, a lamp every 32 m on each)
    assert len(south) >= 13 and len(north) >= 13
    assert _even(south) and _even(north)
    # south: 0.6 m behind the kerb of the way's own width; north: 0.6 m behind the mapped kerb (n = 105), found
    # in steps of 0.25 m, so 0.475 .. 0.725 m behind it
    assert {round(y, 2) for x, y, _ in lamps if 90 < y < 100} == {95.4}
    assert all(105.47 <= y <= 105.73 for x, y, _ in lamps if 100 < y < 110)
    assert all(p["d"] == 180.0 for x, y, p in lamps if 100 < y < 110)        # facing the road (south)
    # the two rows stay staggered
    assert all(min(abs(x - s) for s in south) >= 12 for x in north)
    assert town["info"]["lamps"]["kerb"] >= len(north)


def test_a_dual_carriageway_lights_both_outer_kerbs_and_one_median_row(town):
    lamps = town["lamps"]
    outer_s, outer_n = _row(lamps, 290, 300), _row(lamps, 318, 330)
    median = _row(lamps, 303.5, 314.5)
    assert {round(y, 2) for x, y, _ in lamps if 290 < y < 300} == {295.9}
    assert {round(y, 2) for x, y, _ in lamps if 318 < y < 330} == {322.1}
    # each outer kerb is a full row of its own (before: the median side of the other carriageway took its place)
    assert len(outer_s) >= 13 and len(outer_n) >= 13
    assert _even(outer_s) and _even(outer_n)
    # the two median sides share one row: lamps at least a row spacing apart, on either side of the median
    assert median and all(b - a >= 30.0 for a, b in zip(median, median[1:]))
    assert {round(y, 2) for x, y, _ in lamps if 303.5 < y < 314.5} <= {304.1, 313.9}
    info = town["info"]["lamps"]
    assert info["medianWays"] == 2 and info["median"] == len(median)


def test_fence_along_the_kerb_is_moved_off_the_roadway():
    from shapely.geometry import LineString, box
    from vw.features import FENCE_CLEAR, Kerb, off_roadway
    kerb = Kerb([{"s": "asphalt", "g": box(0, 0, 200, 12)}])
    # 1 m inside the baked kerb over 60 m, then behind it
    pts, moved = off_roadway(kerb, [(20, 1.0), (80, 1.0), (90, -2.0)])
    assert 55 < moved < 70
    ln = LineString(pts)
    assert ln.intersection(box(0, 0, 200, 12)).length < 0.01 and ln.distance(box(0, 0, 200, 12)) > 0.5 * FENCE_CLEAR
    assert pts[-1] == (90, -2.0)
    # in the middle of the roadway (between two directions), across it, or clear of it: as mapped
    for keep in ([(20, 6.0), (80, 6.0)], [(50, -5.0), (50, 17.0)], [(20, -1.0), (80, -1.0)]):
        assert off_roadway(kerb, keep) == (keep, 0.0)
