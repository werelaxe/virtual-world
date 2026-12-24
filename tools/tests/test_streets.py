"""Stage `streets`: carriageways between the pavements and the parking rows (vw/streets.py)."""
import numpy as np
import shapely
from shapely.geometry import LineString, box

from vw.roads import load_network
from vw.streets import (PK_DECIDED, PK_HALF_LEFT, PK_LEFT, PK_RIGHT, _footways, mapped_parking, parking, widen)
from vw.widths import _foot_grid


def _ways(*ways):
    return [{"id": 100 + k, "tags": tags, "nd": [10 * k + i for i in range(len(pts))], "xy": [v for p in pts for v in p]}
            for k, (tags, pts) in enumerate(ways)]


def _along(y, x0=0.0, x1=200.0):
    return [(x0, y), (x1, y)]


ONE = {"highway": "residential", "oneway": "yes", "lanes": "1", "name": "улица Рубинштейна"}
SIDEWALK = {"highway": "footway", "footway": "sidewalk"}


def _wide(net, extra=()):
    feet = _footways(net)
    blockers = list(shapely.buffer(np.array(feet, dtype=object), 1.5, cap_style="flat")) if feet else []
    return widen(net, blockers + list(extra), log=lambda *a: None)


def test_a_street_reaches_its_pavements():
    # one lane is guessed 5.3 m wide; the pavements lie 7 m from the axis on either side: their edges are at 5.5 m
    net = load_network(_ways((ONE, _along(0)), (SIDEWALK, _along(7.0)), (SIDEWALK, _along(-7.0))))
    assert net[0].r["w"] == 5.3
    assert _wide(net) == 1
    assert net[0].r["w"] == 9.2 and net[0].hw == 4.6 and net[0].r["w0"] == 5.3      # one lane and two rows at most
    net = load_network(_ways((ONE, _along(0)), (SIDEWALK, _along(7.0)), (SIDEWALK, _along(-5.4))))
    assert _wide(net) == 1 and net[0].r["w"] == 7.8


def test_it_does_not_grow_over_a_lawn_or_into_the_unknown():
    both = [(ONE, _along(0)), (SIDEWALK, _along(7.0)), (SIDEWALK, _along(-7.0))]
    net = load_network(_ways(*both))
    assert _wide(net, [box(0, 2.8, 200, 5.0)]) == 0                 # a tree strip behind the kerb
    net = load_network(_ways(*both[:2]))
    assert _wide(net) == 0                                          # nothing known of the other side
    net = load_network(_ways(({**ONE, "width": "6"}, _along(0)), *both[1:]))
    assert _wide(net) == 0                                          # measured
    net = load_network(_ways(both[0], ({**SIDEWALK}, _along(4.6)), (SIDEWALK, _along(-4.6))))
    assert _wide(net) == 0                                          # no more than the slack of the drawing


def _pk(tags, tram=0.0, pts=None):
    return parking(load_network(_ways((tags, pts or _along(0))))[0], tram)


def test_a_row_stands_where_the_lanes_keep_their_width():
    main = {"highway": "primary", "oneway": "yes", "lanes": "2", "name": "Литейный проспект"}
    assert _pk(main) == PK_DECIDED | PK_RIGHT                       # 8 m: a row at the right kerb, two lanes of 3 m
    assert _pk({**main, "width": "6.4"}) == PK_DECIDED
    assert _pk({**main, "oneway": "-1"}) == PK_DECIDED | PK_LEFT    # the right kerb of the traffic
    assert _pk({**main, "width": "10"}) == PK_DECIDED | PK_RIGHT | PK_LEFT
    # three lanes on 9.2 m: the kerb lane is the row
    assert _pk({**main, "lanes": "3", "width": "9.2"}) == PK_DECIDED | PK_RIGHT
    assert _pk({**main, "lanes": "3", "width": "7.6"}) == PK_DECIDED


def test_what_the_map_forbids_and_allows():
    main = {"highway": "secondary", "oneway": "yes", "lanes": "2", "name": "Садовая улица"}
    assert _pk({**main, "parking:both": "no"}) == PK_DECIDED
    assert _pk({**main, "parking:both:restriction": "no_stopping"}) == PK_DECIDED
    assert _pk({**main, "parking:lane:both": "no_stopping"}) == PK_DECIDED
    # forbidden for the one night a week when the street is washed (Furshtatskaya): cars by day
    wash = {"parking:lane:both": "no_stopping", "parking:condition:both:time_interval": "Th 00:00-07:00"}
    assert _pk({**main, **wash}) == _pk(main)
    assert _pk({**main, **wash, "parking:condition:both:time_interval": "Mo-Fr 08:00-20:00"}) == PK_DECIDED
    assert _pk({**main, "parking:right": "no"}) == PK_DECIDED | PK_LEFT
    assert _pk({**main, "busway:right": "lane"}) == PK_DECIDED | PK_LEFT
    assert _pk({**main, "parking:left": "half_on_kerb"}) == PK_DECIDED | PK_RIGHT | PK_HALF_LEFT
    assert mapped_parking({"parking:right": "lane", "parking:left": "no"}) == {"right": "lane", "left": "no"}


def test_no_row_on_the_rails_nor_on_a_bridge():
    main = {"highway": "primary", "oneway": "yes", "lanes": "2", "name": "Литейный проспект"}
    assert _pk(main, tram=2.6) == PK_DECIDED
    assert _pk(main, tram=1.9) == PK_DECIDED | PK_RIGHT
    assert _pk({**main, "bridge": "yes", "layer": "1"}) == PK_DECIDED
    assert _pk({"highway": "service"}) == 0


def test_one_row_of_a_two_way_street_keeps_its_side_from_way_to_way():
    side = {"highway": "tertiary", "lanes": "2", "name": "Казанская улица"}          # 8 m: one row, two ways to pass
    a, b = _pk(side), _pk(side, pts=[(400.0, 0.0), (200.0, 0.0)])
    assert {a, b} == {PK_DECIDED | PK_RIGHT, PK_DECIDED | PK_LEFT}                   # drawn the other way round


def test_the_network_takes_the_settled_numbers():
    ways = _ways((ONE, _along(0)), (SIDEWALK, _along(4.0)))
    assert load_network(ways)[0].r["w"] == 5.3
    s = load_network(ways, {"100": [7.6, 5.3, PK_DECIDED | PK_RIGHT]})[0]
    assert s.r["w"] == 7.6 and s.hw == 3.8 and s.r["w0"] == 5.3 and s.r["pk"] == 17
    assert "pk" not in load_network(ways, {})[0].r
    assert _foot_grid([s]) == {} and LineString(s.pts).length == 200
