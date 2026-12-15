import math

import pytest

from vw.geo import (EARTH_R, Projection, bearing_deg, chunk_of, parse_key, point_in_tile, quantize, stable_hash,
                    tile_key, tile_of, unit_hash, wrap_bearing)


def test_projection_origin_and_scale():
    p = Projection(59.93903, 30.31577)
    assert p.to_en(30.31577, 59.93903) == pytest.approx((0.0, 0.0), abs=1e-9)
    e, n = p.to_en(30.31577, 60.93903)
    assert e == pytest.approx(0.0, abs=1e-9)
    assert n == pytest.approx(EARTH_R * math.pi / 180.0)
    e, n = p.to_en(31.31577, 59.93903)
    assert e == pytest.approx(EARTH_R * math.cos(math.radians(59.93903)) * math.pi / 180.0)
    assert n == pytest.approx(0.0, abs=1e-9)


def test_projection_round_trip():
    p = Projection(59.93903, 30.31577)
    lon, lat = p.to_lonlat(*p.to_en(30.2307, 59.9712))
    assert (lon, lat) == pytest.approx((30.2307, 59.9712), abs=1e-12)


def test_tiles_and_chunks_floor_for_negative_coordinates():
    assert tile_of(0.0, 0.0, 250) == (0, 0)
    assert tile_of(249.999, 250.0, 250) == (0, 1)
    assert tile_of(-0.01, -250.0, 250) == (-1, -1)
    assert tile_of(-250.01, 0, 250) == (-2, 0)
    assert chunk_of(-1, 3, 4) == (-1, 0)
    assert chunk_of(-4, 4, 4) == (-1, 1)
    assert chunk_of(-5, -8, 4) == (-2, -2)


def test_tile_keys():
    assert tile_key(-3, 12) == "-3_12"
    assert parse_key("-3_12") == (-3, 12)
    assert parse_key(tile_key(-20, -18)) == (-20, -18)


def test_quantize_is_centimetres_from_the_tile_corner():
    assert quantize(250.0, 250.0) == 0
    assert quantize(251.234, 250.0) == 123
    assert quantize(-249.996, -250.0) == 0
    assert quantize(-0.004, -250.0) == 25000


def test_bearing_is_compass_degrees():
    assert bearing_deg(0, 1) == pytest.approx(0)
    assert bearing_deg(1, 0) == pytest.approx(90)
    assert bearing_deg(0, -1) == pytest.approx(180)
    assert bearing_deg(-1, 0) == pytest.approx(270)


def test_hashes_are_stable_and_spread():
    assert stable_hash("tree", 42) == stable_hash("tree", 42)
    assert stable_hash("tree", 42) != stable_hash("tree", 43)
    vals = [unit_hash("x", k) for k in range(2000)]
    assert all(0.0 <= v < 1.0 for v in vals)
    assert 0.45 < sum(vals) / len(vals) < 0.55


def test_point_in_tile_is_half_open():
    assert point_in_tile(10.0, 20.0, 250) == ((0, 0), 1000, 2000)
    assert point_in_tile(249.996, 3.0, 250) == ((1, 0), 0, 300)          # rounds onto the east border: next tile
    assert point_in_tile(3.0, 499.999, 250) == ((0, 2), 300, 0)
    assert point_in_tile(-0.004, -250.0, 250) == ((0, -1), 0, 0)
    for e, n in ((0.0, 0.0), (249.99, 249.99), (-123.456, 987.654), (-0.001, -0.001)):
        (i, j), x, y = point_in_tile(e, n, 250)
        assert 0 <= x < 25000 and 0 <= y < 25000
        assert abs(i * 250 + x / 100 - e) <= 0.006 and abs(j * 250 + y / 100 - n) <= 0.006


def test_wrap_bearing_is_half_open():
    assert wrap_bearing(360.0) == 0.0
    assert wrap_bearing(359.97) == 0.0                 # rounds up to 360
    assert wrap_bearing(-90.0) == 270.0
    assert wrap_bearing(725.25) == pytest.approx(5.2, abs=0.051)
    assert wrap_bearing(180.0, 180.0) == 0.0
    assert wrap_bearing(270.0, 180.0) == 90.0
    assert all(0 <= wrap_bearing(d, p) < p for d in range(-720, 721, 7) for p in (180.0, 360.0))
