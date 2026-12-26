import pytest

from vw.colors import normalize_color
from vw.heights import (CORNICE_STEPS, HISTORIC_CORNICE_MAX, ROOF_SHAPES, STOREY_RANGE, STYLE_SOURCES, YEAR_SOURCES,
                        canonical_style, cornice_step, default_roof_height, era_from, normalize_roof_shape, read_tags,
                        resolve_volume)
from vw.tags import is_yes, parse_direction, parse_float, parse_length, parse_levels, parse_year, year_is_approximate

STYLE = {"levelHeight": {"historic": 3.9, "modern": 2.9, "default": 3.3},
         "defaultLevels": {"yes": 4, "apartments": 5, "garage": 1, "church": 4},
         "defaultRoof": {"historic": "hipped", "modern": "flat"}, "historicMaxLevels": 7}


def volume(tags, k="yes", era="historic", **kw):
    args = dict(depth=14.0, area=600.0, compact=False, oid=1, is_part=False)
    args.update(kw)
    return resolve_volume(read_tags(tags), k, era, STYLE, **args)


# ----------------------------------------------------------------------------- tag parsing

def test_parse_numbers_and_lengths():
    assert parse_float("12,5") == 12.5
    assert parse_float("about 7") == 7
    assert parse_float("n/a") is None
    assert parse_length("12.5 m") == 12.5
    assert parse_length("40 ft") == pytest.approx(12.192)
    assert parse_length("5'6\"") == pytest.approx(1.6764)
    assert parse_length("150 cm") == 1.5
    assert parse_length(None) is None


def test_parse_levels_years_directions():
    assert parse_levels("5") == 5
    assert parse_levels("7;4;4") == 7
    assert parse_levels("2,5") == 2.5
    assert parse_levels("many") is None
    assert parse_year("1834") == 1834
    assert parse_year("2021-07-30") == 2021
    assert parse_year("~1730") == 1730
    assert parse_year("C18") == 1750
    assert parse_year("before 1917") == 1917
    assert parse_year("unknown") is None
    assert parse_direction("NE") == 45
    assert parse_direction("370") == 10
    assert is_yes("yes") and not is_yes("no")


def test_approximate_years_are_told_from_exact_ones():
    for v in ("1834", "2021-07-30", "1820-1825", "1902..1904", 1914):
        assert not year_is_approximate(v), v
    for v in ("~1730", "C18", "1830s", "before 1917", "after 1945", "ca. 1850", "1880?", "1820..1840", "1870;1910",
              "early 1900s", "mid 1950s"):
        assert year_is_approximate(v), v
    assert not year_is_approximate(None)


def test_tag_facts_carry_their_source_codes():
    # docs/data-format.md "Fact sources": the codes are a closed, documented set
    assert YEAR_SOURCES == {"landmark": 1, "heritage": 2, "osm": 3, "wikidata": 4, "gkh": 5, "heritage~": 6,
                            "osm~": 7, "wikidata~": 8}
    assert STYLE_SOURCES == {"tag": 1, "source": 2, "year": 3, "estimate": 4}
    a = read_tags({"building": "yes", "start_date": "1834", "building:architecture": "empire"})
    assert (a["yr"], a["ys"], a["ar"], a["as"]) == (1834, 3, "classicism", 1)
    a = read_tags({"building": "yes", "start_date": "~1730"})
    assert (a["yr"], a["ys"]) == (1730, 7) and "ar" not in a and "as" not in a
    a = read_tags({"building": "yes", "building:levels": "5"})
    assert not {"yr", "ys", "ar", "as"} & set(a)


def test_colours_are_normalised_to_rrggbb():
    assert normalize_color("#ABC") == "#aabbcc"
    assert normalize_color("#E8D9A0") == "#e8d9a0"
    assert normalize_color("red") == "#ff0000"
    assert normalize_color("light yellow") in (None, "#ffffe0")
    assert normalize_color("no such colour") is None
    assert normalize_color(None) is None


# ----------------------------------------------------------------------------- volumes

def test_tagged_height_wins_and_levels_follow_from_it():
    v = volume({"building": "yes", "height": "21", "roof:shape": "flat"})
    assert v["h"] == 21.0 and v["rs"] == "flat" and v["rh"] == 0.0 and v["mh"] == 0.0
    assert v["lv"] == 5                                   # (21 - plinth) / 3.9


def test_levels_give_height_with_historic_floor_and_roof():
    v = volume({"building": "apartments", "building:levels": "4"}, k="apartments")
    assert v["lv"] == 4
    assert v["rs"] == "hipped" and 1.5 <= v["rh"] <= 4.5
    assert v["h"] - v["rh"] == pytest.approx(4 * 3.9, abs=1.5)      # four historic storeys plus a plinth


# ----------------------------------------------------------------------------- cornice steps (README §3 rule 2)

def walls(tags, oid, **kw):
    v = volume(tags, oid=oid, **kw)
    return round(v["h"] - v["rh"], 2), v


def test_counted_walls_step_by_the_osm_id_and_keep_their_storeys():
    """Five tagged storeys no longer give every house 20.3 m: one of three cornices 0.5 m apart, by the id."""
    seen = {}
    for oid in range(1, 301):
        top, v = walls({"building": "apartments", "building:levels": "5"}, oid, k="apartments")
        assert v["lv"] == 5
        seen.setdefault(top, 0)
        seen[top] += 1
        assert top == walls({"building": "apartments", "building:levels": "5"}, oid, k="apartments")[0]  # stable
    base = 5 * 3.9 + 0.8
    assert sorted(seen) == [round(base + s, 2) for s in CORNICE_STEPS]
    assert all(60 <= n <= 140 for n in seen.values()), seen          # each step for about a third of the houses


def test_untagged_levels_step_too_without_changing_the_level_count():
    for oid in range(1, 60):
        top, v = walls({"building": "yes"}, oid, area=900.0)
        assert top - 0.8 == pytest.approx(v["lv"] * 3.9, abs=0.51)


def test_the_step_never_changes_the_window_rows(monkeypatch):
    """Untagged houses count their rows from the height: the step must not tip that count (a capped sports
    centre of 23.5 m, its storeys taken from its neighbours, stepped down by 1 m once lost a row)."""
    import vw.heights as H
    kinds = ("yes", "apartments", "sports_centre", "office", "commercial", "school", "hotel")
    styles = (None, "eclectic", "classicism", "art_nouveau", "stalinist", "brick_style")
    def run():
        out = {}
        for k in kinds:
            for ar in styles:
                for nb in ([], [3], [5], [6], [7], [8]):
                    for oid in range(1, 13):
                        tags = {"building": k, **({"building:architecture": ar} if ar else {})}
                        out[(k, ar, tuple(nb), oid)] = volume(tags, oid=oid, k=k, area=900.0, neighbour_levels=nb)["lv"]
        return out
    rows = run()
    monkeypatch.setattr(H, "cornice_step", lambda *a, **kw: 0.0)
    assert run() == rows


def test_houses_of_one_design_share_their_cornice():
    """docs/style/architecture.md, "Exceptions - ensembles": a row built to one design keeps one cornice line."""
    from vw.buildings import one_design

    def house(oid, lv, yr=None, ar=None, n=None, arc=None):
        return {"id": oid, "tag": {k: v for k, v in (("lv_raw", lv), ("yr", yr), ("ar", ar)) if v is not None},
                "common": {k: v for k, v in (("n", n), ("arc", arc)) if v is not None}}
    barracks = "Измайловские казармы"
    B = [house(11, 4.0, 1838, "classicism", barracks), house(7, 4.0, 1838, "classicism", barracks),   # one name, a row
         house(5, None, 1838, "classicism", barracks),                       # (its storeys are not tagged)
         house(20, 4.0, 1838, "classicism"),                                 # same year and style: any two old houses
         house(30, 5.0, 1953, "stalinist"), house(29, 5.0, 1953, "stalinist"),             # a Stalinist avenue front
         house(40, 5.0, 1953, "stalinist"),                                  # ... another one, not touching it
         house(51, 3.0, 1828, "classicism", None, "К. И. Росси"), house(50, 3.0, 1828, "classicism", None, "К. И. Росси"),
         house(60, 5.0), house(61, 5.0),                                     # nothing known but the storeys
         house(70, 6.0, 1953, "stalinist")]                                  # a taller house of the front
    neigh = [[1], [0, 2], [1, 3], [2, 4], [3, 5, 11], [4], [], [8], [7, 9], [8, 10], [9], [4]]
    assert one_design(B, neigh) == [5, 5, 5, 20, 29, 29, 40, 50, 50, 60, 61, 70]
    tags = {"building": "apartments", "building:levels": "5"}
    assert len({walls(tags, oid, k="apartments")[0] for oid in range(1, 12)}) > 1
    assert len({walls(tags, oid, k="apartments", row=5)[0] for oid in range(1, 12)}) == 1


def test_measured_heights_parts_and_churches_do_not_step():
    for oid in range(1, 40):
        assert walls({"building": "yes", "height": "21", "roof:shape": "flat"}, oid)[0] == 21.0
        assert walls({"building:part": "yes", "building:levels": "5", "roof:shape": "flat"}, oid, is_part=True)[0] \
            == pytest.approx(5 * 3.9)
        assert walls({"building": "church", "building:levels": "2", "roof:shape": "flat"}, oid, k="church")[0] \
            == walls({"building": "church", "building:levels": "2", "roof:shape": "flat"}, 1, k="church")[0]


def test_capped_walls_only_step_down():
    tops = set()
    for oid in range(1, 100):
        top, v = walls({"building": "apartments", "building:levels": "6"}, oid, k="apartments")
        assert HISTORIC_CORNICE_MAX - 1.0 - 1e-9 <= top <= HISTORIC_CORNICE_MAX
        assert v["lv"] == 6
        tops.add(top)
    assert tops == {23.5, 23.0, 22.5}


def test_the_step_keeps_the_mean_storey_inside_the_style():
    for ar, (lo, hi) in STOREY_RANGE.items():
        for lh in (2.75, 3.0, 3.25, 3.5, 3.9, 4.3, 5.0):
            for lv in (1, 2, 3, 5, 9):
                for oid in range(12):
                    s = cornice_step(oid, lv, lh, ar, "historic", False)
                    if not lo <= lh <= hi:
                        assert s == 0.0
                    else:
                        assert lo - 1e-6 <= lh + s / lv <= hi + 1e-6, (ar, lh, lv, s)
                        assert abs(s) <= max(abs(x) for x in CORNICE_STEPS)


def test_flat_roof_never_has_a_roof_height():
    v = volume({"building": "yes", "building:levels": "9", "roof:shape": "flat", "roof:height": "2"}, era="modern")
    assert v["rs"] == "flat" and v["rh"] == 0.0


def test_pre_1917_cornice_cap_turns_the_seventh_level_into_a_mansard():
    v = volume({"building": "apartments", "building:levels": "7"}, k="apartments")
    assert v["rs"] == "mansard"
    assert v["h"] - v["rh"] == pytest.approx(HISTORIC_CORNICE_MAX)
    assert v["lv"] == 7


def test_modern_default_is_flat_and_lower_floors():
    v = volume({"building": "apartments", "building:levels": "10"}, k="apartments", era="modern")
    assert v["rs"] == "flat" and v["rh"] == 0
    assert 27 <= v["h"] <= 33


def test_min_height_and_roof_height_stay_inside_the_volume():
    v = volume({"building:part": "yes", "height": "30", "min_height": "25", "roof:shape": "dome", "roof:height": "9"},
               is_part=True)
    assert v["mh"] == 25.0 and v["h"] == 30.0
    assert 0 <= v["rh"] <= v["h"] - v["mh"]
    assert v["lv"] >= 1


def test_roof_levels_above_the_height_never_push_a_volume_below_the_ground():
    # the canopy of the Luzhniki stadium: storeys 7..8 of the building, a "dome" of 15 roof levels (42.9 m) on it
    v = volume({"building:levels": "8", "building:min_level": "7", "roof:levels": "15", "roof:shape": "dome", "height": "28"},
               k="roof", is_part=True)
    assert v["h"] == 28 and 0 < v["mh"] < 28
    assert 0 < v["rh"] <= v["h"] - v["mh"] + 1e-9


def test_part_without_tags_inherits_the_parent_height():
    v = volume({"building:part": "yes"}, is_part=True, inherit_h=17.0)
    assert v["h"] == 17.0


def test_defaults_for_chimneys_and_churches():
    chimney = volume({"man_made": "chimney"}, k="chimney", depth=3.0, area=9.0, compact=True)
    assert chimney["h"] >= 30
    church = volume({"building": "church"}, k="church", depth=18.0, area=500.0, compact=True)
    assert church["h"] >= 14 and church["rs"] in ROOF_SHAPES
    assert church["lv"] <= 4


def test_every_result_is_well_formed():
    cases = [({"building": "garage"}, "garage", "modern"), ({"building": "yes", "building:levels": "0"}, "yes", "historic"),
             ({"building": "roof"}, "roof", "modern"), ({"building": "yes", "height": "0.5"}, "yes", "soviet"),
             ({"building": "yes", "building:levels": "3", "roof:levels": "1", "roof:shape": "gabled"}, "yes", "historic"),
             ({"building": "yes", "height": "10", "min_height": "12"}, "yes", "modern")]
    for tags, k, era in cases:
        v = volume(tags, k=k, era=era)
        assert v["h"] > 0 and 0 <= v["mh"] < v["h"], (tags, v)
        assert 0 <= v["rh"] <= v["h"] - v["mh"] + 1e-9, (tags, v)
        assert isinstance(v["lv"], int) and v["lv"] >= 1
        assert v["rs"] in ROOF_SHAPES
        assert v["rs"] != "flat" or v["rh"] == 0


def test_roof_height_rule_and_shape_names():
    assert default_roof_height("hipped", 14.0, "historic", "yes") == pytest.approx(2.8)   # 0.5 x 14 x tan(22 deg)
    assert default_roof_height("hipped", 8.0, "historic", "yes") == pytest.approx(1.6)
    assert default_roof_height("hipped", 3.0, "historic", "yes") == 1.0        # sheds get a low roof
    assert default_roof_height("hipped", 40.0, "historic", "yes") == 4.5       # clamped for deep bodies
    assert default_roof_height("flat", 14.0, "modern", "yes") == 0
    assert normalize_roof_shape("Hipped") == "hipped"
    assert normalize_roof_shape("half_hipped") == "half-hipped"
    assert normalize_roof_shape("nonsense") is None


def test_styles_and_eras():
    assert canonical_style("stalinist") == "stalinist"
    assert canonical_style("no such style") is None or isinstance(canonical_style("no such style"), str)
    assert era_from(1890, None) == "historic"
    assert era_from(1962, None) == "soviet"
    assert era_from(2015, None) == "modern"
    assert era_from(None, "khrushchev") == "soviet"
    assert era_from(None, None) is None


# ----------------------------------------------------------------------------- parts: levels of the parent

def test_part_min_level_uses_the_storey_height_of_its_parent():
    """The upper floors of a 15-storey block with 2.8 m storeys start at 14 x 2.8 m, not at 14 x 3 m."""
    v = volume({"building:part": "yes", "building:levels": "15", "building:min_level": "14", "roof:shape": "flat"},
               k="apartments", era="soviet", is_part=True, storey=2.8)
    assert v["mh"] == pytest.approx(39.2)
    assert v["h"] == pytest.approx(42.0)
    assert v["lv"] == 1


def test_tagged_height_that_disagrees_with_the_storeys_is_shared_between_the_levels():
    """A part tagged levels 15, min_level 14 and a height lower than 14 assumed storeys never starts on the ground."""
    v = volume({"building:part": "yes", "building:levels": "15", "building:min_level": "14", "height": "44",
                "roof:shape": "flat"}, is_part=True)
    assert v["h"] == pytest.approx(44.0)
    assert v["mh"] == pytest.approx(44.0 * 14 / 15, abs=0.01)


def test_church_parts_count_window_tiers():
    v = volume({"building:part": "yes", "height": "40", "min_height": "10"}, k="church", is_part=True, religious=True)
    assert 1 <= v["lv"] <= 3


def test_church_window_tiers_are_capped_even_where_levels_are_tagged():
    v = volume({"building": "yes", "building:levels": "5", "height": "25"}, k="yes", religious=True)
    assert v["lv"] <= 3 and v["h"] == 25.0
    v = volume({"building:part": "yes", "building:levels": "5", "height": "26"}, k="church", is_part=True,
               religious=True)
    assert v["lv"] <= 3
