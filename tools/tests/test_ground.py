"""The per-tile ground bake on a small synthetic tile: the partition invariant of docs/data-format.md."""
import pytest
import shapely
from shapely.geometry import LineString, box

from vw.geom import decode_polygon, ring_area2
from vw.ground import area_kind, bake_tile, bridge_intervals

T = 250.0


def wkb(g):
    return shapely.to_wkb(g)


def synthetic_task(i=0, j=0):
    ox, oy = i * T, j * T
    tile = box(ox, oy, ox + T, oy + T)
    river = box(ox - 50, oy + 100.003, ox + 300, oy + 140.007)                       # crosses the whole tile
    pond = shapely.Point(ox + 60.123, oy + 200.456).buffer(15.3)
    road = LineString([(ox + 125.0, oy - 20), (ox + 125.0, oy + 99.0)]).buffer(5.0, cap_style="flat")
    quay = LineString([(ox - 20, oy + 95.0), (ox + 270, oy + 95.0)]).buffer(4.0)      # sett, overlaps the asphalt
    park = box(ox + 150, oy + 150, ox + 240, oy + 240)
    path = LineString([(ox + 140, oy + 145), (ox + 245, oy + 245)]).buffer(1.3)
    lawn_over_road = box(ox + 100, oy + 10, ox + 160, oy + 60)                        # must lose the roadway
    deck = box(ox + 120, oy + 99, ox + 130, oy + 141)
    clip = lambda g: shapely.intersection(g, tile)                                    # noqa: E731
    return {
        "ij": (i, j),
        "water": [("river", "Нева", wkb(clip(river))), ("pond", None, wkb(clip(pond)))],
        "roads": [("sett", wkb(clip(quay))), ("asphalt", wkb(clip(shapely.union(road, quay))))],
        "areas": [("park", None, wkb(clip(park))), ("footway", "paving_stones", wkb(clip(path))),
                  ("grass", None, wkb(clip(lawn_over_road)))],
        "bridges": [({"id": 7, "k": "road", "ax": [ox + 125, oy + 99, ox + 125, oy + 141], "L": 42.0, "rise": 0.9,
                      "ramp": 0.5, "th": 0.7, "wt": 1}, wkb(clip(deck)))],
    }


@pytest.mark.parametrize("ij", [(0, 0), (-3, 2), (5, -7)])
def test_land_roads_water_tile_the_tile_exactly(ij):
    (i, j), out = bake_tile(synthetic_task(*ij))
    assert (i, j) == ij
    land = [decode_polygon(p) for p in out["land"]]
    roads = [decode_polygon(r["p"]) for r in out["roads"]]
    water = [decode_polygon(w["p"]) for w in out["water"]]
    every = land + roads + water
    assert all(p.is_valid for p in every)
    total = sum(p.area for p in every)
    union = shapely.union_all(every).area
    assert total == pytest.approx(T * T, abs=0.5)            # no gaps ...
    assert union == pytest.approx(total, abs=0.5)            # ... and no overlaps (beyond 1 cm rounding slivers)
    for p in every:                                          # everything is clipped to the tile
        minx, miny, maxx, maxy = p.bounds
        assert minx >= -1e-9 and miny >= -1e-9 and maxx <= T + 1e-9 and maxy <= T + 1e-9


def test_rings_are_integer_centimetres_with_the_right_winding():
    _, out = bake_tile(synthetic_task())
    polys = out["land"] + [r["p"] for r in out["roads"]] + [w["p"] for w in out["water"]] + [a["p"] for a in out["areas"]]
    for rings in polys:
        assert ring_area2(rings[0]) > 0
        for ring in rings:
            assert all(type(v) is int for v in ring) and len(ring) >= 6
            assert 0 <= min(ring) and max(ring) <= 25000
        for hole in rings[1:]:
            assert ring_area2(hole) < 0


def test_surfaces_kinds_and_names_survive():
    _, out = bake_tile(synthetic_task())
    assert {r["s"] for r in out["roads"]} == {"sett", "asphalt"}
    sett = sum(decode_polygon(r["p"]).area for r in out["roads"] if r["s"] == "sett")
    assert sett == pytest.approx(250 * 8, rel=0.02)          # the special surface is cut out of the asphalt
    assert {(w["k"], w.get("n")) for w in out["water"]} == {("river", "Нева"), ("pond", None)}
    assert out["bridges"][0]["id"] == 7 and out["bridges"][0]["rise"] == 0.9
    assert decode_polygon(out["bridges"][0]["p"]).area == pytest.approx(10 * 42, abs=0.5)


def test_areas_are_disjoint_and_never_on_roadway_or_water():
    _, out = bake_tile(synthetic_task())
    areas = [(a["k"], decode_polygon(a["p"])) for a in out["areas"]]
    assert {k for k, _ in areas} == {"park", "footway", "grass"}
    hard = shapely.union_all([decode_polygon(r["p"]) for r in out["roads"]] + [decode_polygon(w["p"]) for w in out["water"]])
    for k, p in areas:
        assert p.is_valid
        assert shapely.intersection(p, hard).area < 0.05, k
    # Disjoint up to the coordinate rounding: where an edge of one polygon ends on a slanted edge of another,
    # the end point is rounded to the 1 cm grid, which can leave a sliver thinner than 1 cm between them.
    total = sum(p.area for _, p in areas)
    assert shapely.union_all([p for _, p in areas]).area == pytest.approx(total, abs=0.5)
    for a in range(len(areas)):
        for b in range(a + 1, len(areas)):
            overlap = shapely.intersection(areas[a][1], areas[b][1])
            assert shapely.buffer(overlap, -0.01).is_empty          # nothing wider than 2 cm
    footway = [a for a in out["areas"] if a["k"] == "footway"]
    assert footway and all(a.get("s") == "paving_stones" for a in footway)
    grass = sum(p.area for k, p in areas if k == "grass")
    assert grass == pytest.approx(60 * 50 - 10 * 50, rel=0.02)            # the lawn lost the roadway strip


def test_empty_tile_is_all_land():
    _, out = bake_tile({"ij": (2, 2), "water": [], "roads": [], "areas": [], "bridges": []})
    assert list(out) == ["land"]
    (ring,), = out["land"]
    assert set(zip(ring[0::2], ring[1::2])) == {(0, 0), (25000, 0), (25000, 25000), (0, 25000)}
    assert ring_area2(ring) == 2 * 25000 * 25000              # counter-clockwise, the whole tile


def test_area_kinds_from_tags():
    assert area_kind({"leisure": "park"}) == ("park", None)
    assert area_kind({"landuse": "grass"}) == ("grass", None)
    assert area_kind({"highway": "pedestrian", "area": "yes", "surface": "sett"}) == ("pedestrian", "sett")
    assert area_kind({"amenity": "parking", "parking": "underground"}) is None
    assert area_kind({"leisure": "park", "building": "yes"}) is None
    assert area_kind({"landuse": "grass", "layer": "-1"}) is None
    assert area_kind({"shop": "bakery"}) is None


def test_bridge_intervals_index_by_way():
    cuts = bridge_intervals([{"id": 3, "members": [[10, 0.0, 25.0], [11, 5.0, 9.0]]}, {"id": 4, "members": [[10, 40.0, 60.0]]}])
    assert cuts[10] == [(0.0, 25.0, 3), (40.0, 60.0, 4)]
    assert cuts[11] == [(5.0, 9.0, 3)]
