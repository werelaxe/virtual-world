import pytest
from shapely.geometry import box

from vw.water import is_water_area, rebuild_partial_multipolygon, sea_from_coastline, water_kind

WINDOW = box(0, 0, 1000, 1000)


def test_river_whose_banks_leave_the_extract_is_rebuilt():
    # two bank lines of a river that crosses the window west to east; the rings close far outside
    north = [-500, 600, 1500, 620]
    south = [1500, 400, -500, 380]
    g = rebuild_partial_multipolygon([north, south], WINDOW, land_points=[(500, 900), (500, 100)])
    assert g.is_valid and not g.is_empty
    assert g.area == pytest.approx(1000 * 220, rel=0.02)
    assert g.contains(box(100, 450, 900, 550))
    assert not g.intersects(box(100, 700, 900, 900))


def test_island_stays_dry():
    north, south = [-500, 600, 1500, 600], [1500, 400, -500, 400]
    island = [450, 480, 550, 480, 550, 520, 450, 520, 450, 480]
    g = rebuild_partial_multipolygon([north, south, island], WINDOW, land_points=[(500, 900), (500, 100)])
    assert g.area == pytest.approx(1000 * 200 - 100 * 40, rel=0.02)
    assert not g.contains(box(480, 490, 520, 510))


def test_no_lines_no_water():
    assert rebuild_partial_multipolygon([], WINDOW, [(1, 1)]).is_empty


def test_sea_is_on_the_right_of_the_coastline():
    # a coastline running north along x = 300: land on its left (west), sea on its right (east)
    sea = sea_from_coastline([[300, -200, 300, 1200]], WINDOW)
    assert sea.area == pytest.approx(700 * 1000, rel=0.01)
    assert sea.contains(box(400, 100, 900, 900))
    # reversed direction: the sea is on the west
    sea = sea_from_coastline([[300, 1200, 300, -200]], WINDOW)
    assert sea.area == pytest.approx(300 * 1000, rel=0.01)
    assert sea_from_coastline([], WINDOW).is_empty


def test_water_tags():
    assert is_water_area({"natural": "water", "water": "river"})
    assert is_water_area({"waterway": "riverbank"})
    assert not is_water_area({"natural": "water", "tunnel": "culvert"})
    assert not is_water_area({"natural": "water", "water": "fountain"})
    assert water_kind({"waterway": "riverbank"}) == "river"
    assert water_kind({"natural": "water", "water": "canal"}) == "canal"
    assert water_kind({"natural": "water"}) == "water"
