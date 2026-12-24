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
    return {s.id: s.r["w"] for s in load_network(_ways(*ways)) if "w" in s.r}


HOME = {"highway": "residential", "name": "улица Жукова"}
TRAM = {"railway": "tram"}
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


def test_a_long_piece_with_more_room_keeps_it():
    # the street is known for 300 m at 6.2 m; its last 100 m have their pavement 5.2 m out: room for all of the 8.4 m guess
    long_, wide = _along(0, 0, 300), _along(0, 300, 400)
    w = _width((HOME, long_), (HOME, wide), (SIDEWALK, _along(4.0, 0, 300)), (SIDEWALK, _along(5.2, 300, 400)))
    assert w[100] == 6.2 and w[101] == 8.4
    # a short piece follows the street: the kerb does not jump out and back
    w = _width((HOME, long_), (HOME, _along(0, 300, 340)), (SIDEWALK, _along(4.0, 0, 300)), (SIDEWALK, _along(5.2, 300, 340)))
    assert w[101] == 6.2


def test_narrowed_twins_leave_no_strip_of_land_between_them():
    from vw.ground import MEDIAN_CLOSE, twin_fill
    east = {"highway": "secondary", "oneway": "yes", "lanes": "2", "name": "Садовая улица"}
    # guessed 8 m wide each and 11 m apart: the 3 m between them used to be closed; the pavement narrows both to 6.2 m
    ways = [(east, _along(0)), (east, _along(11, 200, 0)), (SIDEWALK, _along(-4.0)), (SIDEWALK, _along(15.0))]
    net = load_network(_ways(*ways))
    assert [s.r["w"] for s in net[:2]] == [6.2, 6.2] and net[0].r["w0"] == 8.0
    assert 11 - 6.2 > 2 * MEDIAN_CLOSE                             # wider than the closing reaches now
    fill = twin_fill(net, {})
    assert len(fill) == 2 and all(abs(p.area - 200 * 11) < 1 and p.bounds == (0, 0, 200, 11) for p in fill)
    # not on the stretch that lies on a bridge deck
    fill = twin_fill(net, {100: [(0.0, 100.0, 1)], 101: [(100.0, 200.0, 1)]})
    assert len(fill) == 2 and all(p.bounds[0] >= 100 for p in fill)
    # a real median stays: 20 m apart; so does the ground to the left of a street without a twin
    far = [(east, _along(0)), (east, _along(20, 200, 0)), (SIDEWALK, _along(-4.0)), (SIDEWALK, _along(24.0))]
    assert twin_fill(load_network(_ways(*far)), {}) == []
    assert twin_fill(load_network(_ways(ways[0], ways[2])), {}) == []
    # a street of another name, or one in the same direction, is no twin
    other = [ways[0], ({**east, "name": "Гороховая улица"}, _along(11, 200, 0)), ways[2]]
    assert twin_fill(load_network(_ways(*other)), {}) == []
    assert twin_fill(load_network(_ways(ways[0], (east, _along(11)), ways[2])), {}) == []


def test_tram_tracks_stay_in_the_roadway():
    # tracks 1.9 m either side of the axis of a street guessed 8.4 m wide; the pavement would narrow it to 6.2 m
    rails = [(TRAM, _along(1.9)), (TRAM, _along(-1.9))]
    w = _width((HOME, _along(0)), (SIDEWALK, _along(4.0)), *rails)
    assert w[100] == 6.5
    # tracks that lie outside of the guess already, or cross the street, do not count
    w = _width((HOME, _along(0)), (SIDEWALK, _along(4.0)), (TRAM, _along(6.0)),
               (TRAM, [(100.0, -50.0), (100.0, 50.0)]))
    assert w[100] == 6.2


def test_islands_opened_by_narrower_widths_are_filled():
    from shapely.geometry import LineString, Polygon
    from vw.ground import MEDIAN_CLOSE, gap_fill
    one = {"highway": "secondary", "oneway": "yes", "lanes": "2"}
    # two streets of different names, 11 m apart, joined at both ends: what `twin_fill` leaves alone
    ways = [({**one, "name": "Введенская улица"}, _along(0)), ({**one, "name": "улица Воскова"}, _along(11, 200, 0)),
            (SIDEWALK, _along(-4.0)), (SIDEWALK, _along(15.0))]

    def asphalt(net):
        ends = [LineString([(x, 0), (x, 11)]).buffer(3.0) for x in (0, 200)]
        g = LineString(net[0].pts).buffer(net[0].hw).union(LineString(net[1].pts).buffer(net[1].hw)).union(ends[0]).union(ends[1])
        return g.buffer(MEDIAN_CLOSE).buffer(-MEDIAN_CLOSE)
    net = load_network(_ways(*ways))
    road = asphalt(net)
    assert len(road.interiors) == 1
    gaps = gap_fill(road, net)
    assert len(gaps) == 1 and abs(gaps[0].area - Polygon(road.interiors[0]).area) < 1e-6
    # an island that the guessed widths left as well stays land
    wide = [ways[0], (ways[1][0], _along(20, 200, 0)), ways[2], (SIDEWALK, _along(24.0))]
    net = load_network(_ways(*wide))
    road = LineString(net[0].pts).buffer(net[0].hw).union(LineString(net[1].pts).buffer(net[1].hw))
    for x in (0, 200):
        road = road.union(LineString([(x, 0), (x, 20)]).buffer(3.0))
    assert len(road.interiors) == 1 and gap_fill(road, net) == []
