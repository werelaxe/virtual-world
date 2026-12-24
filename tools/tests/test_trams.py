"""Tram tracks between two carriageways lie in roadway, not on a paved traffic island."""
import shapely
from shapely.geometry import LineString, Point, box

from vw.ground import ISLAND_MAX, MIN_AREA, clean, street_islands
from vw.roads import load_network
from vw.trams import tram_ground

TRAM = {"railway": "tram"}


def _street(name):
    return {"highway": "secondary", "oneway": "yes", "name": name}


def _net(*ways):
    nodes = {}
    out = []
    for k, (tags, pts) in enumerate(ways):
        nd = [nodes.setdefault(p, len(nodes)) for p in pts]
        out.append({"id": 100 + k, "tags": tags, "nd": nd, "xy": [v for p in pts for v in p]})
    return load_network(out, {})


def _twin(gap, length=300.0, name="Литейный проспект"):
    """Two carriageways of 7 m with `gap` metres between them and two tracks in the gap; closed at both ends."""
    hole = box(0, -gap / 2, length, gap / 2)
    road = {"asphalt": shapely.difference(box(-20, -gap / 2 - 7, length + 20, gap / 2 + 7), hole)}
    ways = [(_street(name), [(-20.0, s * (gap / 2 + 3.5)), (length + 20.0, s * (gap / 2 + 3.5))]) for s in (-1, 1)]
    ways += [(TRAM, [(-20.0, y), (length + 20.0, y)]) for y in (-1.6, 1.6)]
    return road, _net(*ways), hole


def _on_islands(road, net, feats=()):
    """Metres of track on the paved islands that the ground stage makes of what is left."""
    lines = shapely.union_all([LineString(s.pts) for s in net if s.fam == "tram"])
    return sum(g.intersection(lines).length for _, _, g in street_islands(road, net, list(feats), []))


def test_the_gap_between_carriageways_is_roadway():
    road, net, hole = _twin(6.0)
    assert _on_islands(road, net) > 500                  # the fault: slabs with the tracks on them
    add, strips, n = tram_ground(road, net, [], ISLAND_MAX)
    assert strips == [] and n["filled"] == 1 and abs(n["m2"] - hole.area) < 1
    road["asphalt"] = clean(shapely.union_all([road["asphalt"], *add]), MIN_AREA)
    assert road["asphalt"].contains(hole.buffer(-0.05)) and _on_islands(road, net) == 0


def test_a_wide_strip_stays_the_trams_own():
    road, net, hole = _twin(9.0, name="Новочеркасский проспект")
    add, strips, n = tram_ground(road, net, [], ISLAND_MAX)
    assert add == [] and n["own"] == 1
    assert strips[0][0] == "railway" and strips[0][2].equals(hole)
    assert _on_islands(road, net, strips) == 0           # mapped ground is no island
    # as wide, but only for a moment: a square, the tracks flush with it
    road, net, _ = _twin(9.0, length=60.0)
    assert tram_ground(road, net, [], ISLAND_MAX)[2]["filled"] == 1


def test_an_island_that_a_track_crosses_keeps_its_paving_beside_the_bed():
    hole = box(0, 0, 30, 40)
    road = {"asphalt": shapely.difference(box(-10, -10, 40, 50), hole)}
    net = _net((_street("площадь"), [(-5.0, -5.0), (35.0, -5.0), (35.0, 45.0), (-5.0, 45.0), (-5.0, -5.0)]),
               (TRAM, [(-10.0, 20.0), (40.0, 20.0)]))
    add, strips, n = tram_ground(road, net, [], ISLAND_MAX)
    assert strips == [] and n["beds"] == 1
    bed = shapely.union_all(add)
    assert bed.contains(Point(15, 21.4)) and not bed.contains(Point(15, 22.2)) and not bed.contains(Point(15, 5))
    road["asphalt"] = clean(shapely.union_all([road["asphalt"], bed]), MIN_AREA)
    assert _on_islands(road, net) == 0
    left = sum(g.area for _, _, g in street_islands(road, net, [], []))
    assert abs(left - 30 * (40 - 3.2)) < 10


def test_the_platform_of_a_stop_is_kept():
    road, net, _ = _twin(12.0, length=80.0)
    stop = box(20, 3.4, 60, 5.6)
    add, _, n = tram_ground(road, net, [("platform", "asphalt", stop)], ISLAND_MAX)
    bed = shapely.union_all(add)
    assert n["beds"] == 1 and bed.intersection(stop).area < 0.5 * 0.1 * stop.length and bed.contains(Point(40, 0))


def test_ground_without_tracks_is_left_alone():
    road, net, _ = _twin(6.0)
    net = [s for s in net if s.fam != "tram"]
    assert tram_ground(road, net, [], ISLAND_MAX)[0] == []
