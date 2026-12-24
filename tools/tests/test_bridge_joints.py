"""Way ends on a raised deck meet the next surface without a step: side ramps, ways between deck nodes.

A tiny town: a river, a long street bridge over it and a staircase that leaves the bridge sideways where the deck
is already well above kerb level. Only the stages `water` and `bridges` run.
"""
import json

import pytest
import shapely
from shapely.geometry import Point, box

from vw import bridges as B
from vw.config import load_city
from vw.geo import Projection
from vw.roads import load_network
from vw.stages import STAGES
from vw.store import Cache

LAT0, LON0 = 59.94, 30.31


def _town(root, ways):
    city_dir, cache_dir = root / "cities" / "town", root / "cache"
    city_dir.mkdir(parents=True)
    max_lon, max_lat = Projection(LAT0, LON0).to_lonlat(499.0, 499.0)
    cfg = {"id": "town", "name": {"ru": "Городок", "en": "Town"},
           "source": {"pbfUrl": "https://example.invalid/town.osm.pbf", "pbfCache": ".cache/osm/town.osm.pbf"},
           "origin": {"lat": LAT0, "lon": LON0},
           "bbox": {"minLat": LAT0, "minLon": LON0, "maxLat": max_lat, "maxLon": max_lon},
           "spawn": {"lat": LAT0, "lon": LON0, "yaw": 0}, "timezoneOffsetHours": 3, "waterLevel": -2.6,
           "curbHeight": 0.15, "style": {}, "landmarks": [], "sim": {}}
    (city_dir / "city.json").write_text(json.dumps(cfg), encoding="utf-8")
    city = load_city(city_dir, out_dir=root / "out")
    city.cache_dir = cache_dir
    cache_dir.mkdir()
    cache = Cache(cache_dir)
    cache.save("nodes", [])
    cache.save("ways", ways)
    cache.save_json("streets", {})
    cache.save("buildings", [])
    cache.save("parts", [])
    cache.save("areas", [{"id": 3001, "tags": {"natural": "water", "water": "river"}, "g": box(-400, 200, 900, 240)}])
    cache.save("relations", [])
    cache.save("broken", [])
    for name, _, fn in STAGES:
        if name in ("water", "bridges"):
            fn(city, cache, lambda *a: None)
    return cache


@pytest.fixture(scope="module")
def town(tmp_path_factory):
    street = {"highway": "residential", "name": "Мостовая"}
    ways = [
        {"id": 1, "tags": street, "nd": [10, 11], "xy": [250, -50, 250, 140]},
        # the bridge: node 13 stands on the deck, 25 m before the river bank, where the deck is already raised
        {"id": 2, "tags": {**street, "bridge": "yes", "layer": "1"}, "nd": [11, 13, 14, 15],
         "xy": [250, 140, 250, 175, 250, 265, 250, 300]},
        {"id": 3, "tags": street, "nd": [15, 16], "xy": [250, 300, 250, 550]},
        # stairs down from the deck to the embankment, at right angles to the bridge
        {"id": 4, "tags": {"highway": "steps"}, "nd": [13, 20, 21], "xy": [250, 175, 262, 175, 300, 175]},
    ]
    cache = _town(tmp_path_factory.mktemp("joints"), ways)
    return {"cache": cache, "bridges": cache.load("bridges"), "net": {s.id: s for s in load_network(ways)}}


def _h(b, e, n):
    ax = [(b["ax"][k], b["ax"][k + 1]) for k in range(0, len(b["ax"]), 2)]
    return B.deck_height(ax, b["L"], b["rise"], b["ramp"], e, n)


def test_the_stairs_get_a_side_ramp_that_starts_at_the_deck_edge_and_ends_at_kerb_level(town):
    main = next(b for b in town["bridges"] if not b.get("ramp_of"))
    ramps = [b for b in town["bridges"] if b.get("ramp_of")]
    assert len(ramps) == 1
    ramp = ramps[0]
    assert ramp["ramp_of"] == main["id"] and ramp["k"] == "foot" and ramp["wt"] == 0 and ramp["ramp"] == 0.5
    # the stairs leave the bridge way at node 13 and cross the sidewalk first: the ramp starts at the deck's edge E
    E = (ramp["ax"][2], ramp["ax"][3])
    assert E[1] == pytest.approx(175.0) and 250.0 < E[0] < 262.0
    assert main["g"].exterior.distance(Point(E)) < 0.05
    H = _h(main, *E)
    assert H > 0.15 + B.END_STEP                                   # the deck is raised where the stairs leave it
    assert _h(ramp, *E) == pytest.approx(H, abs=0.02)              # no step at the top of the stairs
    # the ramp reaches kerb level along the stairs and stays there
    end = (ramp["ax"][-2], ramp["ax"][-1])
    assert _h(ramp, *end) == pytest.approx(0.15, abs=1e-6)
    assert end[1] == pytest.approx(175.0) and E[0] < end[0] <= 300.0
    assert 1.5 * ramp["rise"] / (ramp["ramp"] * ramp["L"]) <= B.RAMP_SLOPE["steps"] + 1e-6
    # the ramp's deck is the stairs, not the main deck
    assert not ramp["g"].contains(main["g"].representative_point())
    assert ramp["g"].distance(main["g"]) < 0.05
    assert shapely.intersection(ramp["g"], main["g"]).area < 0.01
    # the stairs from the node on the bridge way to the deck's edge lie on the main deck; the ramp carries the rest
    sE = E[0] - 250.0
    assert [4, 0.0, pytest.approx(sE, abs=0.01)] in main["members"]
    assert [m[0] for m in ramp["members"]] == [4] and ramp["members"][0][1] == pytest.approx(sE, abs=0.01)
    # where the main deck's stretch of the stairs ends, the ramp starts at the same height
    assert _h(main, *E) == pytest.approx(_h(ramp, *E), abs=0.02)


def test_the_axis_of_a_side_ramp_mirrors_through_the_deck_edge(town):
    ramp = next(b for b in town["bridges"] if b.get("ramp_of"))
    ax = [(ramp["ax"][k], ramp["ax"][k + 1]) for k in range(0, len(ramp["ax"]), 2)]
    M, E, G = ax[0], ax[1], ax[-1]
    assert abs(M[0] - E[0]) == pytest.approx(abs(G[0] - E[0]), abs=0.05)     # |ME| == |EG|: the profile peaks at E
    assert M[0] < E[0] < G[0]
    assert ramp["L"] == pytest.approx(2 * (G[0] - E[0]), abs=0.05)


def test_merge_intervals_unites_overlapping_stretches_per_way():
    got = B._merge_intervals([(3, 0.0, 5.0), (1, 2.0, 4.0), (3, 4.0, 9.0), (3, 12.0, 13.0), (1, 4.005, 6.0)])
    assert sorted(got) == [(1, 2.0, 6.0), (3, 0.0, 9.0), (3, 12.0, 13.0)]


def test_free_ends_skip_ends_that_another_stretch_continues():
    ways = [{"id": 1, "tags": {"highway": "residential"}, "nd": [1, 2], "xy": [0, 0, 100, 0]},
            {"id": 2, "tags": {"highway": "residential"}, "nd": [2, 3], "xy": [100, 0, 200, 0]}]
    net = load_network(ways)
    k1 = next(k for k, s in enumerate(net) if s.id == 1)
    k2 = next(k for k, s in enumerate(net) if s.id == 2)
    # way 1 from 30 m to its end, way 2 from its start to 40 m: free ends at 30 m on way 1 and 40 m on way 2
    ends = B._free_ends(net, [(k1, 30.0, 100.0), (k2, 0.0, 40.0)])
    assert sorted(ends) == sorted([(k1, 30.0, -1), (k2, 40.0, 1)])


def test_bridge_tagged_stairs_that_leave_the_deck_sideways_are_not_part_of_it():
    br = {"bridge": "yes", "layer": "1"}
    ways = [{"id": 1, "tags": {**br, "highway": "footway"}, "nd": [1, 2], "xy": [0, 0, 100, 0]},
            # stairs down from the deck at right angles: a side ramp of their own
            {"id": 2, "tags": {**br, "highway": "steps"}, "nd": [3, 4], "xy": [50, 0, 50, -12]},
            # stairs that continue the deck at its end: part of it
            {"id": 3, "tags": {**br, "highway": "steps"}, "nd": [2, 5], "xy": [100, 0, 112, 1]}]
    net = load_network(ways)
    got = B._side_stairs(net, [k for k, s in enumerate(net) if s.bridge])
    assert sorted(net[k].id for k in got) == [2]


def test_inside_length_measures_from_the_start_to_where_the_line_leaves_the_area():
    from shapely.geometry import LineString
    area = box(0, -5, 10, 5)
    assert B._inside_length(LineString([(2, 0), (20, 0)]), area) == pytest.approx(8.0)
    assert B._inside_length(LineString([(-2, 0), (20, 0)]), area) == 0.0
    assert B._inside_length(LineString([(2, 0), (8, 0)]), area) == pytest.approx(6.0)
