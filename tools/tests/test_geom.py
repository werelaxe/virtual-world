import math

import pytest
import shapely
from shapely.geometry import Polygon, box

from vw.geom import (clip_line_to_tiles, decode_polygon, decode_ring, encode_line, encode_polygon, encode_polygons,
                     encode_ring, line_length, line_substring, pairs, point_at, ring_area2, smoothstep, split_by_tiles)


# ----------------------------------------------------------------------------- quantisation and ring orientation

def test_encode_ring_quantises_relative_to_the_tile_corner():
    ring = [(250.004, 500.0), (260.0, 500.0), (260.0, 512.345), (250.004, 512.345), (250.004, 500.0)]
    assert encode_ring(ring, 250.0, 500.0, True) == [0, 0, 1000, 0, 1000, 1235, 0, 1235]


def test_encode_ring_output_is_integers_and_not_closed():
    flat = encode_ring([(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)], 0, 0, True)
    assert all(type(v) is int for v in flat)
    assert len(flat) == 8
    assert flat[:2] != flat[-2:]


def test_encode_ring_enforces_winding_both_ways():
    cw = [(0, 0), (0, 10), (10, 10), (10, 0)]
    ccw = list(reversed(cw))
    for src in (cw, ccw):
        assert ring_area2(encode_ring(src, 0, 0, True)) > 0       # outer rings counter-clockwise
        assert ring_area2(encode_ring(src, 0, 0, False)) < 0      # holes clockwise


def test_encode_ring_drops_duplicates_and_collinear_vertices():
    ring = [(0, 0), (5, 0), (5.001, 0), (10, 0), (10, 10), (10, 10), (0, 10)]
    assert encode_ring(ring, 0, 0, True) == [0, 0, 1000, 0, 1000, 1000, 0, 1000]


def test_encode_ring_drops_zero_width_spikes():
    ring = [(0, 0), (10, 0), (10, 5), (20, 5), (10, 5), (10, 10), (0, 10)]
    assert encode_ring(ring, 0, 0, True) == [0, 0, 1000, 0, 1000, 1000, 0, 1000]


def test_encode_ring_rejects_degenerate_rings():
    assert encode_ring([(0, 0), (1, 0), (2, 0)], 0, 0, True) is None            # a line
    assert encode_ring([(0, 0), (0.001, 0), (0, 0.001)], 0, 0, True) is None    # collapses on the 1 cm grid
    assert encode_ring([(0, 0), (1, 1)], 0, 0, True) is None


def test_ring_area2_sign():
    assert ring_area2([0, 0, 10, 0, 10, 10, 0, 10]) == 200
    assert ring_area2([0, 0, 0, 10, 10, 10, 10, 0]) == -200


def test_encode_polygon_outer_ccw_holes_cw_and_round_trip():
    poly = Polygon([(0, 0), (0, 20), (20, 20), (20, 0)], [[(5, 5), (15, 5), (15, 15), (5, 15)]])   # both "wrong"
    enc = encode_polygon(poly, 0, 0)
    assert len(enc) == 2
    assert ring_area2(enc[0]) > 0 and ring_area2(enc[1]) < 0
    back = decode_polygon(enc)
    assert back.is_valid
    assert back.area == pytest.approx(300.0)
    assert decode_ring([100, 250], 250.0, -250.0) == [(251.0, -247.5)]


def test_encode_polygons_drops_slivers_and_stays_valid():
    g = shapely.union_all([box(0, 0, 10, 10), box(20, 0, 20.3, 0.3)])
    out = encode_polygons(g, 0, 0)
    assert len(out) == 1
    assert decode_polygon(out[0]).area == pytest.approx(100.0)


def test_encode_line():
    assert encode_line([(0, 0), (0.001, 0), (1, 0), (1, 2.5)], 0, 0) == [0, 0, 100, 0, 100, 250]
    assert encode_line([(0, 0), (0.001, 0.001)], 0, 0) is None
    assert pairs([0, 1, 2, 3]) == [(0, 1), (2, 3)]


# ----------------------------------------------------------------------------- clipping

def test_split_by_tiles_partitions_a_polygon():
    g = box(-100, -30, 300, 260)                         # spans tiles i -1..1, j -1..1
    parts = split_by_tiles(g, 250, (-5, 5, -5, 5))
    assert set(parts) == {(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)}
    assert sum(p.area for p in parts.values()) == pytest.approx(g.area)
    for (i, j), p in parts.items():
        minx, miny, maxx, maxy = p.bounds
        assert minx >= i * 250 - 1e-9 and maxx <= (i + 1) * 250 + 1e-9
        assert miny >= j * 250 - 1e-9 and maxy <= (j + 1) * 250 + 1e-9


def test_split_by_tiles_discards_what_is_outside_the_range():
    parts = split_by_tiles(box(-100, 10, 300, 20), 250, (0, 0, 0, 0))
    assert set(parts) == {(0, 0)}
    assert parts[(0, 0)].area == pytest.approx(2500.0)


def test_split_by_tiles_keeps_holes():
    ring = Polygon(box(10, 10, 490, 240).exterior.coords, [box(200, 100, 300, 150).exterior.coords])
    parts = split_by_tiles(ring, 250, (0, 1, 0, 0))
    assert sum(p.area for p in parts.values()) == pytest.approx(ring.area)
    assert parts[(0, 0)].area == pytest.approx(240 * 230 - 50 * 50)


def test_clip_line_to_tiles_splits_at_borders_and_keeps_distance():
    line = [(-50.0, 100.0), (300.0, 100.0), (300.0, 600.0)]
    pieces = clip_line_to_tiles(line, 250.0, s_start=7.0)
    assert [p[0] for p in pieces] == [(-1, 0), (0, 0), (1, 0), (1, 1), (1, 2)]
    assert pieces[0][1] == [(-50.0, 100.0), (0.0, 100.0)]
    assert pieces[1][1] == [(0.0, 100.0), (250.0, 100.0)]
    assert pieces[2][1] == [(250.0, 100.0), (300.0, 100.0), (300.0, 250.0)]
    assert [p[2] for p in pieces] == pytest.approx([7.0, 57.0, 307.0, 507.0, 757.0])
    assert sum(line_length(p[1]) for p in pieces) == pytest.approx(line_length(line))
    for a, b in zip(pieces, pieces[1:]):                 # consecutive pieces share their cut point
        assert a[1][-1] == b[1][0]


def test_clip_line_to_tiles_diagonal_through_a_corner():
    pieces = clip_line_to_tiles([(-10.0, -10.0), (10.0, 10.0)], 250.0)
    assert [p[0] for p in pieces] == [(-1, -1), (0, 0)]
    assert pieces[1][2] == pytest.approx(math.hypot(10, 10))


def test_clip_line_inside_one_tile_is_untouched():
    line = [(10.0, 10.0), (20.0, 30.0), (40.0, 35.0)]
    assert clip_line_to_tiles(line, 250.0) == [((0, 0), line, 0.0)]


def test_line_substring_and_point_at():
    line = [(0, 0), (10, 0), (10, 10)]
    assert line_substring(line, 5, 15) == [(5.0, 0.0), (10.0, 0.0), (10.0, 5.0)]
    assert line_substring(line, 0, 100) == [(0.0, 0.0), (10.0, 0.0), (10.0, 10.0)]
    assert line_length(line_substring(line, 2.5, 4.0)) == pytest.approx(1.5)
    pt, d = point_at(line, 12.0)
    assert pt == pytest.approx((10.0, 2.0)) and d == pytest.approx((0.0, 1.0))
    pt, _ = point_at(line, 1e9)
    assert pt == (10.0, 10.0)


def test_smoothstep():
    assert smoothstep(0, 1, -1) == 0 and smoothstep(0, 1, 2) == 1
    assert smoothstep(0, 1, 0.5) == pytest.approx(0.5)
    assert smoothstep(0, 0.5, 0.125) == pytest.approx(0.15625)
    assert smoothstep(0, 0, 0.0) == 1.0          # a zero-length ramp is a step


def test_closing_is_always_valid():
    """Two slivers of ground of southern Moscow whose mitred closing crosses itself: an overlay of it raised a
    TopologyException and stopped the bake."""
    import shapely
    from vw.geom import closing
    g = shapely.union_all([shapely.from_wkt(w) for w in (
        "POLYGON ((-1322.5088972332153 -14526.870721998843, -1335.6142091672505 -14529.742764861652, "
        "-1355.7796007140748 -14535.130628215731, -1319.58981802884 -14523.142985098697, "
        "-1322.5088972332153 -14526.870721998843))",
        "POLYGON ((-1331.5485555128876 -14535.208551859407, -1344.8131205288796 -14550.8049826344, "
        "-1340.1496995306777 -14532.948766195997, -1331.5485555128876 -14535.208551859407))")])
    kw = dict(quad_segs=2, join_style="mitre", mitre_limit=2.0)
    assert not shapely.buffer(shapely.buffer(g, 1.7, **kw), -1.7, **kw).is_valid      # the fault of GEOS itself
    c = closing(g, 1.7, **kw)
    assert c.is_valid and shapely.difference(g, c).area < 0.1                          # it used to lose 82 of 126 m2
    free = shapely.difference(shapely.box(*shapely.bounds(g)).buffer(3.0), g)
    assert shapely.intersection(c, free).area > 0.0
