"""Domes, drums and bell towers on buildings mapped as one outline (vw/domes.py)."""
import json
import math

import pytest
import shapely
from shapely.affinity import rotate
from shapely.geometry import Point, Polygon, box

from vw import domes
from vw.heights import read_tags

HALL = {"h": 20.0, "mh": 0.0, "rs": "dome", "rh": 9.0, "lv": 2}
CHURCH = {"building": "church", "amenity": "place_of_worship", "religion": "christian", "denomination": "russian_orthodox"}


def building(g, tags, vol=HALL, oid=1, name=None, ar="eclectic", yr=1900, era="historic", depth=20.0):
    b = {"id": oid, "tags": tags, "g": g, "vol": dict(vol), "era": era, "metrics": {"depth": depth},
         "common": {"n": name} if name else {}, "tag": {**read_tags(tags), "ar": ar, "yr": yr}}
    k = tags.get("building", "yes")
    b["k"] = k
    b["k"] = domes.sacred_kind(b)
    return b


def cross(w=12.0, arm=30.0):
    return box(-arm / 2, -w / 2, arm / 2, w / 2).union(box(-w / 2, -arm / 2, w / 2, arm / 2))


def spread(parts):
    """The largest width of the parts with a dome or an onion."""
    return max(p["g"].bounds[2] - p["g"].bounds[0] for p in parts if p["rs"] in ("dome", "onion"))


# ------------------------------------------------------------------------------------------------ what a building is
def test_an_untyped_place_of_worship_gets_the_kind_of_its_name():
    w = {"building": "yes", "amenity": "place_of_worship", "religion": "christian"}
    kind = lambda name, tags=w: domes.sacred_kind({"k": "yes", "tags": tags, "common": {"n": name}, "g": box(0, 0, 9, 9)})
    assert kind("Фёдоровский собор") == "cathedral"
    assert kind("Часовня Ксении") == "chapel"
    assert kind("Пантелеимоновская церковь") == "church"
    assert kind("Колокольня Владимирского собора") == "bell_tower"
    assert kind("", {**w, "religion": "jewish"}) == "synagogue"
    assert kind("Гимназия", {"building": "yes", "amenity": "school", "religion": "christian"}) == "yes"
    assert kind("Дом Мертенса", {"building": "yes"}) == "yes"


def test_a_school_or_a_house_tagged_as_a_church_is_a_house():
    b = {"k": "church", "tags": {"building": "church", "building:levels": "5"}, "g": box(0, 0, 50, 90),
         "common": {"n": "Здание Коммерческого училища"}}
    assert domes.sacred_kind(b) == "yes"
    assert domes.sacred_kind({**b, "common": {"n": "Церковь Покрова"}}) == "church"
    assert domes.sacred_kind({**b, "common": {}}) == "church"
    assert domes.sacred_kind({**b, "k": "chapel", "common": {}}) == "yes"               # 4500 m2, five storeys
    assert domes.sacred_kind({**b, "tags": {**CHURCH, "building:levels": "5"}}) == "church"


# ------------------------------------------------------------------------------------------------------- churches
def test_a_dome_stands_on_the_crossing_and_not_on_the_whole_church():
    g = cross()
    rule, body, parts = domes.apply_rule(building(g, CHURCH), attached=True)
    assert rule == "church" and body["rs"] == "hipped" and body["rh"] < 5
    walls = body["h"] - body["rh"]
    assert 7 < walls < 13                                              # from the width of the nave, not a tenement's
    assert spread(parts) < 0.6 * 12                                    # narrower than the nave
    main = parts[0]
    assert main["mh"] == pytest.approx(walls) and main["h"] - main["rh"] > body["h"]          # the drum clears the roof
    assert main["g"].centroid.distance(Point(0, 0)) < 0.1
    assert all(p["g"].within(g.buffer(0.02)) for p in parts)
    assert parts[-1]["rc"] == domes.GILT and parts[-1]["h"] == max(p["h"] for p in parts)


def test_the_crossing_is_the_widest_place_not_the_centroid():
    # a wide nave at the east end of a narrow refectory
    g = box(0, -10, 20, 10).union(box(-40, -4, 0, 4))
    e, n, r = domes.crossing(g)
    assert e > 7 and abs(n) < 1 and r == pytest.approx(10, abs=0.3)


def test_russian_churches_have_onions_and_classical_ones_round_domes():
    g = box(0, 0, 24, 20)
    new = domes.apply_rule(building(g, CHURCH, yr=1895), attached=False)[2]
    old = domes.apply_rule(building(g, CHURCH, ar="classicism", yr=1820), attached=False)[2]
    assert new[0]["rs"] == "onion" or new[0]["g"].bounds[2] - new[0]["g"].bounds[0] > 8
    assert old[0]["rs"] == "dome"
    drums = lambda ps: sum(1 for p in ps if p["mh"] == ps[0]["mh"] and p["rs"] in ("dome", "onion"))
    assert drums(new) == 5 and drums(old) == 1                         # 480 m2, free standing


def test_a_long_free_standing_church_gets_a_bell_tower_at_the_west_end():
    g = rotate(box(0, 0, 50, 16), 10, origin="centroid")
    parts = domes.apply_rule(building(g, CHURCH), attached=False)[2]
    shaft = next(p for p in parts if p["mh"] == 0)
    top = max(parts, key=lambda p: p["h"])
    assert shaft["g"].centroid.x < g.bounds[0] + 8
    assert top["g"].centroid.distance(shaft["g"].centroid) < 1
    assert not any(p["mh"] == 0 for p in domes.apply_rule(building(g, CHURCH), attached=True)[2])
    south = rotate(box(0, 0, 50, 16), 90, origin="centroid")           # a church does not lie north to south
    assert not any(p["mh"] == 0 for p in domes.apply_rule(building(south, CHURCH), attached=False)[2])


def test_other_confessions_have_a_nave_and_no_dome():
    g = box(0, 0, 40, 18)
    lutheran = building(g, {**CHURCH, "denomination": "lutheran"})
    rule, body, parts = domes.apply_rule(lutheran, attached=False)
    assert (rule, body["rs"], parts) == ("nave", "gabled", [])
    named = building(g, {"building": "church"}, name="Лютеранская церковь Святой Анны")
    assert domes.apply_rule(named, attached=False)[0] == "nave"
    synagogue = building(g, {"building": "synagogue"})
    assert domes.apply_rule(synagogue, attached=False)[1]["rs"] == "hipped"


def test_a_roof_the_map_describes_stays():
    tent = building(box(0, 0, 10, 10), {**CHURCH, "roof:shape": "pyramidal"}, vol={**HALL, "rs": "pyramidal"})
    assert domes.apply_rule(tent, attached=False) is None
    big = building(cross(), {**CHURCH, "roof:shape": "pyramidal"}, vol={**HALL, "rs": "pyramidal"})
    rule, body, parts = domes.apply_rule(big, attached=False)
    assert (rule, body["rs"], parts[0]["rs"]) == ("church", "hipped", "pyramidal")     # the tent is over the crossing
    gabled = building(box(0, 0, 24, 14), {**CHURCH, "roof:shape": "gabled"})
    assert domes.apply_rule(gabled, attached=False)[1]["rs"] == "gabled"          # the body; the dome is added


def test_wall_height():
    assert domes.wall_height(4, None, None) == pytest.approx(4.4)
    assert domes.wall_height(60, None, None) == 17
    assert domes.wall_height(22, 1, None) == pytest.approx(10.1)       # one tall level
    assert domes.wall_height(10, 3, None) == pytest.approx(12.2)       # a church over two floors of rooms
    assert domes.wall_height(10, 5, None) == 17
    assert domes.wall_height(5, None, None) == domes.WINDOW_WALL       # a chapel with windows, not a blind box
    assert domes.wall_height(22, None, 20) == 10                       # 20 m is the cross


def test_the_numbers_of_an_entry_win():
    spec = {"walls": 9, "rh": 2, "d": 4, "drum": 5, "dome": "dome", "cap": 2, "domes": 1,
            "belfry": {"at": [0.0, -12.0], "w": 6, "shaft": 14, "tent": False, "spire": 9}}
    b = building(box(-16, -8, 16, 8), CHURCH)
    rule, body, parts = domes.apply_rule(b, True, spec, to_en=lambda lon, lat: (lon, lat))
    assert (body["h"], body["rh"]) == (11, 2)
    assert parts[0]["h"] == 9 + 5 + 2
    shaft = next(p for p in parts if p["mh"] == 0)
    assert shaft["h"] == 14 and shaft["g"].centroid.x == pytest.approx(-12, abs=0.05)


# ----------------------------------------------------------------------------------------------------- bell towers
def test_the_small_domes_follow_the_main_one_unless_the_entry_says_otherwise():
    b = building(cross(), CHURCH, ar="baroque", yr=1769)
    spec = {"domes": 5, "off": 5.0, "small": 2.5, "belfry": False}
    small = lambda **kw: domes.church_plan(b, False, {**spec, **kw})["smallDome"]
    assert small(dome="onion") == "onion"
    assert small(dome="dome") == "dome"
    assert small(dome="dome", smallDome="onion") == "onion"


def test_a_bell_tower_is_a_square_shaft_with_a_spire():
    g = domes.disc(0, 0, 16, 8)
    b = building(g, {"building": "yes", "amenity": "place_of_worship", "religion": "christian",
                     "tower:type": "bell_tower", "roof:shape": "onion", "building:levels": "4"},
                 vol={"h": 30.4, "mh": 0.0, "rs": "onion", "rh": 14.0, "lv": 4}, ar="classicism")
    rule, body, parts = domes.apply_rule(b, attached=False)
    assert rule == "belfry" and body["rh"] < 2
    assert [p["rs"] for p in parts] == ["flat", "dome", "cone"]
    widths = [p["g"].bounds[2] - p["g"].bounds[0] for p in parts]
    assert widths == sorted(widths, reverse=True) and widths[0] < 16
    assert 35 < parts[-1]["h"] < 60


def test_a_church_beside_its_own_bell_tower_gets_no_second_one():
    g = box(0, 0, 50, 16)
    shafts = lambda own: sum(p["mh"] == 0 for p in domes.apply_rule(building(g, CHURCH), False, own_tower=own)[2])
    assert shafts(False) == 1 and shafts(True) == 0
    spec = {"belfry": {"w": 6}}                                        # an entry of volumes.json decides for itself
    assert any(p["mh"] == 0 for p in domes.apply_rule(building(g, CHURCH), False, spec, own_tower=True)[2])


def test_a_tower_that_carries_bells_is_a_bell_tower():
    kind = lambda tags, name=None: domes.sacred_kind({"k": "tower", "tags": tags, "common": {"n": name}, "g": box(0, 0, 5, 5)})
    assert kind({"building": "tower", "tower:type": "bell_tower"}) == "bell_tower"
    assert kind({"building": "tower"}, "Колокольня") == "bell_tower"
    assert kind({"building": "tower", "tower:type": "communication"}) == "tower"


# ------------------------------------------------------------------------------------------------- the other roofs
def test_a_domed_house_has_one_dome_over_its_middle():
    g = box(0, 0, 30, 30).difference(box(10, 0, 20, 6))
    b = building(g, {"building": "house", "roof:shape": "onion"}, vol={**HALL, "rs": "onion", "rh": 14.0})
    rule, body, parts = domes.apply_rule(b, attached=False)
    assert rule == "dome" and body["rs"] == "hipped" and body["h"] < HALL["h"]
    assert parts[0]["rs"] == "dome" and spread(parts) <= 10


def test_a_round_hall_keeps_its_dome_but_not_a_hemisphere():
    hall = Point(0, 0).buffer(23)
    b = building(hall, {"building": "train_station", "roof:shape": "dome"}, vol={**HALL, "h": 27.2, "rh": 20.9})
    rule, body, parts = domes.apply_rule(b, attached=False)
    assert (rule, body["rs"], parts) == ("wide dome", "dome", [])
    assert body["rh"] == pytest.approx(0.18 * 46, abs=0.1) and body["h"] - body["rh"] == pytest.approx(6.3)
    measured = building(hall, {"building": "train_station", "roof:shape": "dome", "roof:height": "20"})
    assert domes.apply_rule(measured, attached=False) is None          # somebody measured it
    small = building(Point(0, 0).buffer(5.7), {"building": "yes", "roof:shape": "dome"})
    assert domes.apply_rule(small, attached=False) is None
    tank = building(hall, {"building": "storage_tank", "roof:shape": "dome"})
    assert domes.apply_rule(tank, attached=False) is None


def test_a_round_hall_with_a_stair_beside_it_has_its_dome_on_the_round_part():
    """A gasholder with an annexe once became a hipped block with a little cupola."""
    g = Point(0, 0).buffer(15).union(box(-3.5, -24, 3.5, 0))
    b = building(g, {"building": "industrial", "roof:shape": "dome", "building:levels": "4"}, vol={**HALL, "h": 25.8, "rh": 7.2})
    rule, body, parts = domes.apply_rule(b, attached=False)
    assert (rule, body["rs"], len(parts)) == ("round hall", "flat", 1)
    assert spread(parts) == pytest.approx(30, abs=1) and parts[0]["mh"] == 0
    assert parts[0]["h"] - parts[0]["rh"] == pytest.approx(body["h"]) and parts[0]["rh"] == pytest.approx(5.4, abs=0.1)


def test_a_long_block_has_no_pyramid():
    vol = {"h": 22.6, "mh": 0.0, "rs": "pyramidal", "rh": 7.4, "lv": 4}
    tags = {"building": "school", "roof:shape": "pyramidal"}
    rule, body, parts = domes.apply_rule(building(box(0, 0, 59, 21), tags, vol=vol), attached=False)
    assert (rule, body["rs"], parts) == ("long hip", "hipped", [])
    assert body["h"] - body["rh"] == pytest.approx(15.2) and body["rh"] < 7.4
    assert domes.apply_rule(building(box(0, 0, 19, 18), tags, vol=vol), attached=False) is None


def test_ordinary_houses_are_left_alone():
    for rs in ("hipped", "gabled", "flat", "mansard"):
        b = building(box(0, 0, 40, 15), {"building": "apartments"}, vol={**HALL, "rs": rs, "rh": 0.0 if rs == "flat" else 3.0})
        assert domes.apply_rule(b, attached=True) is None


# ------------------------------------------------------------------------------------------------------ the models
def test_modelled_ids_come_from_the_sidecars(tmp_path, monkeypatch):
    folder = tmp_path / "src" / "cities" / "town" / "landmarks"
    folder.mkdir(parents=True)
    (folder / "x.osm.json").write_text(json.dumps({"volumes": [{"id": -5, "h": 9}, {"id": 7}]}), encoding="utf-8")
    (folder / "broken.osm.json").write_text("{", encoding="utf-8")
    monkeypatch.setattr(domes, "ROOT", tmp_path)
    city = type("C", (), {"id": "town"})
    assert domes.modelled_ids(city) == {-5, 7}
    assert domes.modelled_ids(type("C", (), {"id": "nowhere"})) == set()


def test_parts_are_polygons_with_sane_heights():
    for w in (4, 9, 16, 25):
        for tags in (CHURCH, {**CHURCH, "building": "chapel"}):
            for attached in (True, False):
                res = domes.apply_rule(building(box(0, 0, 1.7 * w, w), tags, oid=int(w)), attached)
                for p in res[2]:
                    assert isinstance(p["g"], Polygon) and p["g"].is_valid and p["g"].area > 0.5
                    assert 0 <= p["mh"] < p["h"] and 0 <= p["rh"] <= p["h"] - p["mh"] + 1e-6
                    assert math.isfinite(shapely.area(p["g"]))


def test_a_porch_at_the_west_end_becomes_the_foot_of_the_bell_tower():
    g = box(0, -10, 30, 10).union(box(-7, -2.5, 0, 4.5))                # a porch 7 m wide, 1 m off the axis
    x, y, w, t = domes.west_end(g, 15, 0, 90, 6.5)
    assert w == pytest.approx(7.2) and y == pytest.approx(1.0) and x - w / 2 == pytest.approx(-7, abs=0.1)
    tower = domes.box(x, y, w, 90)
    assert g.difference(tower).area < g.area - 45                      # nothing of the porch is left round the tower
    x, y, w, t = domes.west_end(box(0, -10, 30, 10), 15, 0, 90, 6.5)   # a plain west front: in the middle, flush
    assert w == 6.5 and y == pytest.approx(0) and x - w / 2 == pytest.approx(0, abs=0.1)
