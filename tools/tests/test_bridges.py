import pytest

from vw.bridges import HARD_SLOPE, deck_height, deck_thickness, water_profile

AXIS = [(0.0, 0.0), (100.0, 0.0)]


def test_deck_meets_the_ground_at_both_ends_and_peaks_in_the_middle():
    assert deck_height(AXIS, 100, 4.0, 0.5, 0, 0) == pytest.approx(0.15)
    assert deck_height(AXIS, 100, 4.0, 0.5, 100, 0) == pytest.approx(0.15)
    assert deck_height(AXIS, 100, 4.0, 0.5, 50, 0) == pytest.approx(4.15)
    assert deck_height(AXIS, 100, 4.0, 0.5, 25, 0) == pytest.approx(0.15 + 2.0)      # smoothstep(0.5) = 0.5


def test_deck_profile_is_symmetric_and_monotone_on_the_ramp():
    hs = [deck_height(AXIS, 100, 3.0, 0.5, x, 0) for x in range(0, 101, 5)]
    assert hs == pytest.approx(list(reversed(hs)))
    assert all(b >= a for a, b in zip(hs[:11], hs[1:11]))


def test_short_ramp_leaves_a_level_middle():
    for x in (20, 35, 50, 65, 80):
        assert deck_height(AXIS, 100, 5.3, 0.2, x, 0) == pytest.approx(5.45)
    assert 0.15 < deck_height(AXIS, 100, 5.3, 0.2, 10, 0) < 5.45


def test_points_beside_and_beyond_the_axis_project_onto_it():
    assert deck_height(AXIS, 100, 4.0, 0.5, 50, 12.0) == pytest.approx(4.15)         # the width of the deck is level
    assert deck_height(AXIS, 100, 4.0, 0.5, -30, 0) == pytest.approx(0.15)           # clamped before the start
    assert deck_height(AXIS, 100, 4.0, 0.5, 400, 5) == pytest.approx(0.15)


def test_deck_height_follows_a_bent_axis_and_the_curb_height():
    ax = [(0.0, 0.0), (50.0, 0.0), (50.0, 50.0)]
    assert deck_height(ax, 100, 2.0, 0.5, 50, 0, curb=0.2) == pytest.approx(2.2)     # half way along the axis
    assert deck_height(ax, 100, 2.0, 0.5, 50, 50, curb=0.2) == pytest.approx(0.2)
    assert deck_height(ax, 0, 2.0, 0.5, 1, 1) == pytest.approx(0.15)                 # degenerate axis


def _steepest(L, rise, ramp):
    return 1.5 * rise / (ramp * L)          # maximum gradient of rise * smoothstep over ramp * L metres


@pytest.mark.parametrize("L", [8, 15, 25, 40, 60, 90, 150, 254, 400, 800])
def test_water_bridges_arch_gently(L):
    rise, ramp = water_profile(L, "road")
    assert 0 < ramp <= 0.5
    assert 0 < rise <= 6.5
    assert _steepest(L, rise, ramp) <= 0.081 + 0.01          # canal bridges may hump up to 8 %
    if L >= 90:
        assert _steepest(L, rise, ramp) <= 0.056


def test_canal_bridges_are_slightly_humped_and_river_bridges_higher():
    canal, _ = water_profile(25, "road")
    river, ramp = water_profile(254, "road")                # Palace Bridge
    assert 0.4 <= canal <= 1.0
    assert 4.0 <= river <= 6.5
    assert ramp == 0.5
    long_rise, long_ramp = water_profile(600, "road")
    assert long_rise == 6.5 and long_ramp < 0.5              # very long bridges get a level middle


def test_footbridges_and_humpbacks():
    road, _ = water_profile(20, "road")
    hump, _ = water_profile(20, "road", humpback=True)
    foot, _ = water_profile(20, "foot")
    assert hump > road
    assert hump <= 0.2 * 20
    assert foot <= 3.0
    rail, _ = water_profile(300, "rail")
    assert _steepest(300, rail, 0.5) <= 0.031


def test_tiny_bridges_stay_almost_flat():
    rise, ramp = water_profile(3.0, "foot")
    assert rise <= 0.15 and ramp == 0.5


def test_deck_thickness_and_limits():
    assert 0.3 <= deck_thickness(10, "foot", True) <= 0.9
    assert 0.6 <= deck_thickness(250, "road", True) <= 2.2
    assert deck_thickness(1000, "road", True) == 2.2
    assert HARD_SLOPE["rail"] < HARD_SLOPE["road"] < HARD_SLOPE["foot"]
