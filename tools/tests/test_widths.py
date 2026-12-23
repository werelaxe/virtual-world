"""Guessed carriageways give way to the pavements mapped along them (vw/widths.py)."""
from vw.roads import load_network
from vw.widths import WIDTH_MIN, least_width


def _ways(*ways):
    out = []
    for k, (tags, pts) in enumerate(ways):
        out.append({"id": 100 + k, "tags": tags, "nd": [10 * k + i for i in range(len(pts))],
                    "xy": [v for p in pts for v in p]})
    return out


def _width(*ways):
    return {s.id: s.r["w"] for s in load_network(_ways(*ways))}


HOME = {"highway": "residential", "name": "улица Жукова"}
SIDEWALK = {"highway": "footway", "footway": "sidewalk"}


def _along(y, x0=0.0, x1=200.0):
    return [(x0, y), (x1, y)]


def test_guess_yields_to_the_pavement():
    # two lanes are guessed 8.4 m wide; the pavement is mapped 4 m from the axis: its near edge is at 3.1 m
    assert _width((HOME, _along(0)))[100] == 8.4
    assert _width((HOME, _along(0)), (SIDEWALK, _along(4.0)))[100] == 6.2
    # on either side, the nearer one counts; the footway drawn the other way round is the same footway
    assert _width((HOME, _along(0)), (SIDEWALK, _along(4.5)), (SIDEWALK, _along(-3.8, 200, 0)))[100] == 5.8
    # a pavement behind the kerb changes nothing
    assert _width((HOME, _along(0)), (SIDEWALK, _along(6.0)))[100] == 8.4


def test_never_narrower_than_its_lanes_need():
    net = load_network(_ways((HOME, _along(0)), (SIDEWALK, _along(1.2))))
    assert net[0].r["w"] == least_width(net[0]) == 5.2 and net[0].hw == 2.6
    one = {"highway": "residential", "oneway": "yes"}
    assert _width((one, _along(0)), (SIDEWALK, _along(1.5)))[100] == WIDTH_MIN
    # buses run on the larger ones
    assert _width(({"highway": "primary", "lanes": "2"}, _along(0)), (SIDEWALK, _along(2.0)))[100] == 6.0


def test_measured_widths_and_other_ways_are_left_alone():
    assert _width(({**HOME, "width": "9"}, _along(0)), (SIDEWALK, _along(3.0)))[100] == 9.0
    # a yard driveway is walked on, a crossing and a path across the street are no pavements, a bridge passes above
    assert _width(({"highway": "service"}, _along(0)), (SIDEWALK, _along(1.0)))[100] == 4.0
    assert _width((HOME, _along(0)), ({"highway": "footway", "footway": "crossing"}, _along(3.0)))[100] == 8.4
    assert _width((HOME, _along(0)), ({"highway": "footway"}, [(100, -50), (100, 50)]))[100] == 8.4
    assert _width((HOME, _along(0)), ({**SIDEWALK, "bridge": "yes", "layer": "1"}, _along(3.0)))[100] == 8.4
    # the deck of a bridge is built round its ways: it keeps its width
    deck = {"bridge": "yes", "layer": "1"}
    assert _width(({**HOME, **deck}, _along(0)), ({**SIDEWALK, **deck}, _along(3.0)))[100] == 8.4
    # one that comes near for a few metres only (it cuts the corner of the junction)
    assert _width((HOME, _along(0)), (SIDEWALK, _along(3.0, 0, 20)))[100] == 8.4


def test_pieces_of_a_street_keep_one_width():
    # three pieces of one street: the pavement is mapped along the first two, a little unevenly; the third follows them
    w = _width((HOME, _along(0, 0, 100)), (HOME, _along(0, 100, 200)), (HOME, _along(0, 200, 300)),
               (SIDEWALK, _along(4.0, 0, 100)), (SIDEWALK, _along(4.15, 100, 200)))
    assert w[100] == w[101] == w[102] == 6.2
    # a piece that is really narrower stays so; a street known for less than its half does not decide for the rest
    w = _width((HOME, _along(0, 0, 100)), (HOME, _along(0, 100, 300)), (SIDEWALK, _along(3.6, 0, 100)))
    assert w[100] == 5.4 and w[101] == 8.4
    # another street of the same class is another street
    w = _width((HOME, _along(0)), ({**HOME, "name": "улица Комсомола"}, _along(80)), (SIDEWALK, _along(4.0)))
    assert w[101] == 8.4
