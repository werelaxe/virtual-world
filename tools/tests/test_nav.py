"""The navigation graph builder: clipping, splitting, loops, attributes, encoding."""
import math

import pytest

from vw import nav
from vw.roads import load_network


def _ways(*ways):
    out = []
    for k, (tags, nd, pts) in enumerate(ways):
        out.append({"id": 100 + k, "tags": tags, "nd": list(nd), "xy": [v for p in pts for v in p]})
    return out


def _graph(ways, bounds=(0, 0, 1000, 1000), cuts=None, flags=None, name="streets"):
    net = load_network(ways)
    names = nav.Names()
    g = nav.Graph(name, bounds, cuts or {}, nav._shared_nodes(net) | set(flags or ()), flags)
    for s in net:
        g.add_way(s.id, s.pts, s.nd, s.cum, nav.street_attrs(s, names))
    g.finish()
    return g, names


RES = {"highway": "residential"}


def test_inside_intervals():
    pts = [(-50, 10), (150, 10)]
    assert nav._inside_intervals(pts, [0, 200], (0, 0, 100, 100)) == [(50.0, 150.0)]
    assert nav._inside_intervals([(10, 10), (90, 90)], [0, 113.1], (0, 0, 100, 100)) == [(0.0, 113.1)]
    assert nav._inside_intervals([(-10, -10), (-90, -90)], [0, 113.1], (0, 0, 100, 100)) == []
    # leaves and comes back: two stretches
    pts = [(10, 50), (10, 150), (60, 150), (60, 50)]
    got = nav._inside_intervals(pts, [0, 100, 150, 250], (0, 0, 100, 100))
    assert got == [(0.0, 50.0), (200.0, 250.0)]


def test_ways_are_split_at_shared_nodes_and_clipped():
    g, _ = _graph(_ways((RES, [1, 2, 3], [(-100, 500), (500, 500), (900, 500)]),
                        (RES, [4, 2, 5], [(500, 100), (500, 500), (500, 900)])))
    assert len(g.edges) == 4
    nodes = {(x, y): f for x, y, f in zip(g.nx, g.ny, g.nf)}
    assert nodes[(0, 5000)] == nav.N_BORDER              # where way 100 enters the baked area
    assert nodes[(5000, 5000)] == 0 and len(nodes) == 5
    ends = sorted((e["q"][0], e["q"][-1]) for e in g.edges)
    assert ((0, 5000), (5000, 5000)) in ends and ((5000, 5000), (9000, 5000)) in ends
    assert g.length_km() == pytest.approx(1.7)


def test_signal_and_crossing_nodes_split_and_flag():
    flags = {2: nav.N_SIGNAL | nav.N_FWD, 3: nav.N_CROSSING}
    g, _ = _graph(_ways((RES, [1, 2, 3, 4], [(100, 100), (200, 100), (300, 100), (400, 100)])), flags=flags)
    assert len(g.edges) == 3
    nodes = {(x, y): f for x, y, f in zip(g.nx, g.ny, g.nf)}
    assert nodes[(2000, 1000)] == 3 and nodes[(3000, 1000)] == 8 and nodes[(1000, 1000)] == 0


def test_bridge_boundaries_split_and_mark_edges():
    g, _ = _graph(_ways((RES, [1, 2], [(100, 100), (400, 100)])), cuts={100: [(100.0, 200.0, 7)]})
    assert [(e["q"][0][0], e["q"][-1][0], e["br"]) for e in g.edges] == [(1000, 2000, 0), (2000, 3000, 7), (3000, 4000, 0)]


def test_closed_loop_becomes_two_edges():
    ring = [(100, 100), (200, 100), (200, 200), (100, 200), (100, 100)]
    g, _ = _graph(_ways(({"highway": "residential", "junction": "roundabout"}, [1, 2, 3, 4, 1], ring)))
    assert len(g.edges) == 2 and all(e["a"] != e["b"] for e in g.edges)
    assert all(e["f"] & nav.E_ROUNDABOUT for e in g.edges)
    assert sum(e["sb"] - e["sa"] for e in g.edges) == pytest.approx(400.0)


def test_stubs_shorter_than_a_quarter_metre_are_merged():
    g, _ = _graph(_ways((RES, [1, 2, 3], [(100, 100), (100.1, 100), (300, 100)]),
                        (RES, [2, 5], [(100.1, 100), (100.1, 300)])))
    assert len(g.edges) == 2 and len(g.nx) == 3          # the 0.1 m stub is gone, its ends are one node


def test_lanes_speed_and_access():
    net = {s.id: s for s in load_network(_ways(
        ({"highway": "primary", "lanes": "4"}, [1, 2], [(0, 0), (100, 0)]),
        ({"highway": "primary", "lanes": "3", "oneway": "yes", "maxspeed": "RU:urban"}, [3, 4], [(0, 10), (100, 10)]),
        ({"highway": "secondary", "lanes": "3", "lanes:forward": "1", "lanes:backward": "2", "maxspeed": "40"}, [5, 6], [(0, 20), (100, 20)]),
        ({"highway": "service", "access": "private"}, [7, 8], [(0, 30), (100, 30)]),
        ({"highway": "residential", "oneway": "yes", "access": "no", "psv": "designated"}, [9, 10], [(0, 40), (100, 40)]),
        ({"highway": "residential", "motor_vehicle": "no"}, [11, 12], [(0, 50), (100, 50)]),
        ({"highway": "footway", "footway": "crossing"}, [13, 14], [(0, 60), (100, 60)]),
        ({"highway": "steps"}, [15, 16], [(0, 70), (100, 70)]),
        ({"highway": "residential", "oneway": "-1"}, [17, 18], [(0, 80), (100, 80)]),
    ))}
    names = nav.Names()
    a = {k: nav.street_attrs(s, names) for k, s in net.items()}
    assert (a[100]["lf"], a[100]["lb"], a[100]["sp"]) == (2, 2, 60)
    assert (a[101]["lf"], a[101]["lb"], a[101]["sp"]) == (3, 0, 60)
    assert (a[102]["lf"], a[102]["lb"], a[102]["sp"]) == (1, 2, 40)
    assert a[103]["f"] & nav.E_PRIVATE and a[103]["f"] & nav.E_WALK and (a[103]["lf"], a[103]["lb"]) == (1, 1)
    assert a[104]["f"] & nav.E_PRIVATE and a[104]["f"] & nav.E_PSV and not a[104]["f"] & nav.E_WALK
    assert a[105]["f"] & nav.E_PRIVATE and a[105]["f"] & nav.E_WALK and not a[105]["f"] & nav.E_PSV   # pedestrianised
    assert a[106]["f"] == nav.E_CROSSING | nav.E_WALK and (a[106]["lf"], a[106]["lb"], a[106]["sp"]) == (0, 0, 0)
    assert nav.STREET_CLASSES[a[107]["k"]] == "steps"
    assert (a[108]["lf"], a[108]["lb"]) == (0, 1)        # one-way against the direction of the way
    assert nav.speed_kmh({"maxspeed": "30 mph"}, "residential") == 48
    assert nav.speed_kmh({"maxspeed": "walk"}, "service") == 5
    assert nav.speed_kmh({"maxspeed": "none"}, "primary") == 60


def test_encode_and_decode_round_trip():
    g, names = _graph(_ways(
        ({"highway": "residential", "name": "Кривая улица"}, [1, 2, 3, 4], [(100, 100), (150, 180), (220, 160), (300, 300)]),
        (RES, [4, 5], [(300, 300), (500, 300)])))
    doc = g.encode([("k", "k"), ("n", "n"), ("lf", "lf")], nav.STREET_CLASSES)
    assert doc["edges"]["pn"] == [2, 0] and len(doc["pl"]) == 4
    assert doc["pl"] == [500, 800, 700, -200]            # differences in decimetres
    pts = nav.edge_points(doc)
    assert pts[0] == [(100.0, 100.0), (150.0, 180.0), (220.0, 160.0), (300.0, 300.0)]
    assert pts[1] == [(300.0, 300.0), (500.0, 300.0)]
    assert names.list == ["", "Кривая улица"] and doc["edges"]["n"] == [1, 0]
    assert math.isclose(g.length_km(), (math.hypot(50, 80) + math.hypot(70, 20) + math.hypot(80, 140) + 200) / 1000)


def test_side_offsets_walls_water_and_mapped_sidewalks():
    from shapely.geometry import LineString, box
    ways = _ways(({"highway": "residential", "width": "6"}, [1, 2], [(100, 100), (300, 100)]),       # wall on the left
                 ({"highway": "residential", "width": "6"}, [3, 4], [(100, 300), (300, 300)]),       # sidewalk way on the right
                 ({"highway": "residential", "width": "6", "sidewalk": "no"}, [5, 6], [(100, 500), (300, 500)]),
                 ({"highway": "service"}, [7, 8], [(100, 700), (300, 700)]))
    g, _ = _graph(ways)
    wall = box(100, 103.2, 300, 120)                     # 0.2 m behind the left kerb
    sidewalk = LineString([(100, 295), (300, 295)])      # 2 m beyond the right kerb
    st = nav.side_offsets(g, [wall], None, None, [sidewalk], set())
    e = {x["way"]: x for x in g.edges}
    assert e[100]["sl"] == 0 and e[100]["sr"] == 60      # no room at the wall; 3 m of free pavement on the right
    assert e[101]["sl"] == 60 and e[101]["sr"] == 0      # the right pavement is its own footway edge
    assert e[102]["sl"] == 0 and e[102]["sr"] == 0       # sidewalk=no
    assert e[103]["sl"] == 0 and e[103]["sr"] == 0       # service ways are walked on directly
    assert st["sides without room"] == 1 and st["sides with a mapped sidewalk way"] == 1


def test_water_widths():
    from shapely.geometry import box
    g = nav.Graph("water", (0, 0, 1000, 1000), {}, set())
    g.add_way(1, [(0, 50), (400, 50)], [1, 2], [0, 400], {"k": 0, "n": 0})
    g.add_way(2, [(0, 500), (400, 500)], [3, 4], [0, 400], {"k": 1, "n": 0})
    g.finish()
    nav.water_widths(g, [box(0, 30, 130, 70).union(box(130, 44, 400, 56))])
    e = {x["way"]: x for x in g.edges}
    assert e[1]["wn"] == 120 and e[1]["w"] == 120                    # 40 m wide for a third of the way, then 12 m
    assert e[2]["w"] == 0 and e[2]["wn"] == 0                        # a canal line with no baked water under it


def test_median_limits_of_carriageways_drawn_closer_than_their_widths():
    one = {"highway": "primary", "oneway": "yes", "width": "12"}
    narrow = {"highway": "primary", "oneway": "yes", "width": "6"}
    ways = _ways(
        # a pair 9 m apart, each 12 m wide (Ligovsky): east along n = 100, back west along n = 109
        (one, [1, 2], [(100, 100), (500, 100)]),
        (one, [3, 4], [(500, 109), (100, 109)]),
        # 12 m and 6 m wide, 7 m apart: the gap is shared in proportion to the widths
        (one, [5, 6], [(100, 300), (500, 300)]),
        (narrow, [7, 8], [(500, 307), (100, 307)]),
        # far enough apart (two half widths and more), the same heading side by side, a two-way street: no limit
        (one, [9, 10], [(100, 500), (500, 500)]),
        (one, [11, 12], [(500, 512), (100, 512)]),
        (one, [13, 14], [(100, 600), (500, 600)]),
        (one, [15, 16], [(100, 608), (500, 608)]),
        ({"highway": "primary", "width": "12"}, [17, 18], [(100, 700), (500, 700)]),
        (one, [19, 20], [(500, 708), (100, 708)]),
        # the opposite carriageway on the RIGHT (drawn the left-hand way round): nothing to keep left of
        (one, [21, 22], [(100, 809), (500, 809)]),
        (one, [23, 24], [(500, 800), (100, 800)]),
        # a bend: the pair runs together only along the last third of the first way
        (one, [25, 26, 27], [(600, 100), (600, 400), (900, 400)]),
        (one, [28, 29], [(900, 408), (700, 408)]))
    g, _ = _graph(ways)
    n = nav.median_limits(g)
    e = {x["way"]: x for x in g.edges}
    assert e[100]["ml"] == 45 and e[101]["ml"] == 45                 # 9 m shared half and half, in decimetres
    assert e[102]["ml"] == 46 and e[103]["ml"] == 23                 # 7 m: 4.67 m and 2.33 m, rounded down
    assert e[102]["ml"] + e[103]["ml"] <= 70                         # the two never overlap
    for way in (104, 105, 106, 107, 108, 110, 111):
        assert e[way]["ml"] == 0, way
    assert e[109]["ml"] == 0                                         # beside a two-way street: left alone
    assert e[112]["ml"] == 40 and e[113]["ml"] == 40                 # looked at three quarters along the bent way
    assert n == 6
    doc = g.encode([("w", "w"), ("ml", "ml")], nav.STREET_CLASSES)
    assert doc["edges"]["ml"] == [x["ml"] for x in g.edges] and max(doc["edges"]["ml"]) == 46


def test_median_limits_follow_the_direction_of_travel_not_of_the_drawing():
    # the same pair, the second way drawn west to east and tagged oneway=-1
    one = {"highway": "primary", "oneway": "yes", "width": "12"}
    rev = {"highway": "primary", "oneway": "-1", "width": "12"}
    g, _ = _graph(_ways((one, [1, 2], [(100, 100), (500, 100)]), (rev, [3, 4], [(100, 109), (500, 109)])))
    assert nav.median_limits(g) == 2
    e = {x["way"]: x for x in g.edges}
    assert e[100]["ml"] == 45 and e[101]["ml"] == 45
    assert e[101]["lf"] == 0 and e[101]["lb"] > 0
