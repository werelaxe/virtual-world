"""Pavements from the kerb to the wall, driveways that end at the kerb line, traffic islands."""
import numpy as np
import shapely
from shapely.geometry import LineString, Point, box

from vw.ground import bridge_intervals, build_roadway, street_islands
from vw.paving import neighbours, strip_fill
from vw.roads import load_network
from vw.streets import _footways  # noqa: F401  (the module loads on its own)

TILE = box(-10, -10, 110, 60)
ROAD = box(-10, -10, 110, 5)
WALL = box(-10, 12, 110, 40)


def _fill(feats, roads=(ROAD,), walls=(WALL,)):
    out = strip_fill(TILE, list(feats), list(roads), [], list(walls))
    return {(k, s): g for k, s, g in out}


def test_paving_runs_from_the_kerb_to_the_plinth():
    # 7 m between kerb and wall; the ribbon of 3 m leaves 2 m at the kerb and 2 m at the wall
    ribbon = box(-10, 7, 110, 10)
    got = _fill([("footway", "paving_stones", ribbon)])
    g = got[("footway", "paving_stones")]
    for y in (5.05, 6.0, 6.95, 10.05, 11.0, 11.95, 12.2):
        assert g.contains(Point(50, y)), y
    assert not g.contains(Point(50, 12.5)) and g.intersection(ROAD).area < 1e-6 and g.intersection(ribbon).area < 1e-6


def test_asphalt_pavements_and_mapped_ground_are_left_alone():
    assert _fill([("footway", "asphalt", box(-10, 7, 110, 10))]) == {}
    lawn = box(-10, 5, 110, 7)
    g = _fill([("footway", "paving_stones", box(-10, 7, 110, 10)), ("grass", None, lawn)])[("footway", "paving_stones")]
    assert g.intersection(lawn).area < 1e-6 and g.contains(Point(50, 11))
    # open ground beside a path is not a strip: it stays what it is
    got = _fill([("footway", "paving_stones", box(-10, 20, 110, 23))], walls=())
    assert sum(p.area for p in got.values()) < 1.0


def test_small_islands_in_the_paving_are_closed():
    # a corner: two ribbons and a pocket of 4 x 4 m between them, the kerb and the wall
    feats = [("footway", "sett", box(-10, 9, 50, 12)), ("footway", "sett", box(47, 5, 50, 12)), ("footway", "sett", box(40, 5, 43, 12))]
    g = _fill(feats)[("footway", "sett")]
    assert g.contains(Point(45, 7))


def test_neighbours_bring_what_lies_beyond_the_border():
    pieces = {(0, 0): [(("r",), box(0, 0, 250, 4))], (1, 0): [(("a", "footway", "sett"), box(250, 4, 500, 7))]}
    got = neighbours(pieces, 250.0, 7.0)
    assert [r for r, _ in got[(0, 0)]] == [("a", "footway", "sett")]
    assert got[(0, 0)][0][1].bounds == (250, 4, 257, 7) and got[(1, 0)][0][1].bounds == (243, 0, 250, 4)


def _net(*ways):
    nodes = {}
    out = []
    for k, (tags, pts) in enumerate(ways):
        nd = [nodes.setdefault(p, len(nodes)) for p in pts]
        out.append({"id": 100 + k, "tags": tags, "nd": nd, "xy": [v for p in pts for v in p]})
    return load_network(out, {})


STREET = {"highway": "secondary", "name": "улица Рубинштейна"}
YARD = {"highway": "service", "service": "driveway", "surface": "sett"}


def test_a_driveway_ends_at_the_kerb_line():
    net = _net((STREET, [(-60.0, 0.0), (0.0, 0.0), (60.0, 0.0)]), (YARD, [(0.0, 0.0), (0.0, 30.0)]))
    road, _ = build_roadway(net, bridge_intervals([]), [], shapely.Point(1e6, 1e6).buffer(1), log=lambda *a: None)
    hw = net[0].hw
    assert road["sett"].bounds[1] >= hw - 0.07                      # nothing of it on the street
    # the kerb of the street runs straight up to the driveway: no asphalt in the corners beside it
    corner = Point(net[1].hw + 0.25, hw + 0.25)
    assert not road["asphalt"].buffer(-0.02).contains(corner)
    assert road["asphalt"].contains(Point(0, 0)) and road["asphalt"].contains(Point(30, 0))


def test_cobbles_that_go_on_as_asphalt_end_in_a_straight_seam():
    a = {"highway": "residential", "name": "улица", "surface": "sett"}
    b = {"highway": "residential", "name": "улица"}
    net = _net((a, [(-60.0, 0.0), (0.0, 0.0)]), (b, [(0.0, 0.0), (60.0, 0.0)]))
    road, _ = build_roadway(net, bridge_intervals([]), [], shapely.Point(1e6, 1e6).buffer(1), log=lambda *a: None)
    assert abs(road["sett"].bounds[2]) < 0.02 and road["sett"].area > 55 * 2 * net[0].hw


def test_traffic_islands_are_paved_and_blocks_are_not():
    ring = LineString([(0, 0), (30, 0), (30, 30), (0, 30), (0, 0)]).buffer(4.0)
    net = _net((STREET, [(0.0, 0.0), (30.0, 0.0), (30.0, 30.0), (0.0, 30.0), (0.0, 0.0)]))
    got = street_islands({"asphalt": ring}, net, [], [])
    assert len(got) == 1 and got[0][:2] == ("pedestrian", "paving_stones") and abs(got[0][2].area - 22 * 22) < 1
    assert street_islands({"asphalt": ring}, net, [], [box(8, 8, 22, 22)]) == []            # a house stands on it
    assert street_islands({"asphalt": ring}, net, [("grass", None, box(0, 0, 30, 30))], []) == []
    yard = _net((YARD, [(0.0, 0.0), (30.0, 0.0), (30.0, 30.0), (0.0, 30.0), (0.0, 0.0)]))
    assert street_islands({"asphalt": ring}, yard, [], []) == []
    assert np.isfinite(got[0][2].area)
