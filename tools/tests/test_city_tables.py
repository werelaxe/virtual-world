"""What a city says about itself in its config: chunk size, cornice cap, paints (city.json) and map corrections (map.json)."""
import json
from dataclasses import replace

import pytest
import shapely

from vw import corrections, medians, nav, overview
from vw.colors import CityPaint, _hsv
from vw.config import ROOT, load_city
from vw.heights import resolve_volume
from vw.roads import Seg

MSK = ROOT / "cities" / "msk"


def test_a_city_without_tables_keeps_the_old_values():
    spb = load_city(ROOT / "cities" / "spb")
    assert spb.chunk_tiles == 4
    p = spb.paint
    assert not p.walls and not p.roofs and p.wall_sat_max is None and p.roof_green is None
    assert p.roof("green") == "#008000"            # as tagged
    assert corrections.signature(spb) is None


def test_moscow_has_small_chunks_and_no_cornice_line():
    msk = load_city(MSK)
    assert msk.chunk_tiles == 2
    kw = dict(depth=14.0, area=600.0, compact=False, oid=12345, is_part=False)
    capped = resolve_volume({"lv_raw": 8, "ar": "eclectic"}, "apartments", "historic", {}, **kw)
    free = resolve_volume({"lv_raw": 8, "ar": "eclectic"}, "apartments", "historic", msk.cfg["style"], **kw)
    assert capped["h"] - capped["rh"] <= 24.6 < free["h"] - free["rh"]


def test_words_of_the_map_become_the_paints_of_the_city():
    p = CityPaint({"walls": {"yellow": "#e6c479", "#EC8859": "#a85c49", "red": "#b5564a"}, "wallsBrick": {"red": "#9b4a38"},
                   "wallSatMax": 0.4, "roofs": {"green": "#5e7f6b"}, "roofGreen": [0.26, 0.56]})
    assert p.wall("Yellow") == "#e6c479"
    assert p.wall("#ec8859") == "#a85c49"
    assert p.wall("red") == "#b5564a" and p.wall("red", brick=True) == "#9b4a38"
    assert _hsv(p.wall("#ffee00"))[1] <= 0.41      # a value no table knows is only calmed
    assert p.wall(None) is None
    assert p.roof("green") == "#5e7f6b"
    for lawn in ("#00ff00", "#7cfc00", "#3cb371", "#228b22", "#2ecc40"):
        h, s, v = _hsv(p.roof(lawn))
        assert s <= 0.27 and v <= 0.57, lawn        # no roof has the green of a lawn
    assert p.roof("#7e4a3b") == "#7e4a3b"


def test_a_wrong_colour_in_the_tables_is_refused():
    with pytest.raises(ValueError):
        CityPaint({"walls": {"yellow": "sunny"}})


def test_no_roof_word_of_moscow_is_lawn_green():
    p = load_city(MSK).paint
    for word in ("green", "darkgreen", "lightgreen", "lime", "limegreen", "seagreen", "mediumseagreen", "forestgreen", "springgreen",
                 "lawngreen", "greenyellow", "yellowgreen", "olivedrab", "turquoise"):
        h, s, v = _hsv(p.roof(word))
        assert s < 0.42 and not (0.17 < h < 0.40 and s > 0.27), (word, p.roof(word))


def way(oid, xy, **tags):
    return {"id": oid, "tags": tags, "xy": [float(v) for p in xy for v in p]}


def test_car_free_zones_close_streets_by_ground_and_by_name():
    square = {"id": -1, "tags": {"place": "square"}, "g": shapely.box(0, 0, 100, 100)}
    ways = [way(1, [(10, 10), (90, 90)], highway="service", bus="yes", **{"parking:lane:both": "parallel"}),
            way(2, [(-300, 50), (20, 50)], highway="primary"),                       # mostly outside
            way(3, [(500, 0), (600, 0)], highway="residential", name="Lane"),
            way(4, [(500, 9), (600, 9)], highway="secondary", name="Avenue"),
            way(5, [(5, 20), (95, 20)], highway="unclassified"),
            way(6, [(5, 30), (95, 30)], highway="footway")]
    zones = [{"name": "sq", "areas": ["r1"], "roads": "pedestrian"}, {"name": "lane", "streets": ["Lane"]},
             {"name": "avenue", "streets": ["Avenue"], "roads": "noParking"}]
    done = corrections.close_ways(ways, zones, [square], lambda lon, lat: (lon, lat))
    t = {w["id"]: w["tags"] for w in ways}
    assert done == {"sq": 2, "lane": 1, "avenue": 1}
    assert t[1] == {"highway": "service", "motor_vehicle": "no", "parking:both": "no"}
    assert t[2] == {"highway": "primary"} and t[6] == {"highway": "footway"}
    assert t[3]["motor_vehicle"] == "no" and t[3]["highway"] == "residential"
    assert t[4]["parking:both"] == "no" and "motor_vehicle" not in t[4]
    assert t[5]["highway"] == "pedestrian"


def test_tags_are_corrected_and_objects_left_out(tmp_path):
    (tmp_path / "map.json").write_text(json.dumps({"tags": {"r7": {"surface": "sett", "note": None}, "w9": {"height": 12}},
                                                   "drop": ["w8", "n1"]}))
    city = replace(load_city(MSK), dir=tmp_path)
    areas = [{"id": -7, "tags": {"surface": "dirt", "note": "x"}, "g": shapely.box(0, 0, 1, 1)}]
    b = [{"id": 8, "tags": {}}, {"id": 9, "tags": {}}]
    lines = []
    corrections.apply(city, nodes=[], ways=[], buildings=b, parts=[], areas=areas, relations=[], log=lines.append)
    assert areas[0]["tags"] == {"surface": "sett"}
    assert [(x["id"], x["tags"]) for x in b] == [(9, {"height": "12"})]
    assert any("n1" in ln for ln in lines)          # what matches nothing is said
    assert corrections.signature(city)


def test_the_files_of_moscow_agree_with_each_other():
    cfg = json.loads((MSK / "city.json").read_text(encoding="utf-8"))
    cards = json.loads((MSK / "landmarks-info.json").read_text(encoding="utf-8"))
    ids = [x["id"] for x in cfg["landmarks"]]
    assert len(ids) == len(set(ids)) and set(ids) <= set(cards)
    box = cfg["bbox"]
    for i, c in cards.items():
        at = c if "lat" in c else next(x for x in cfg["landmarks"] if x["id"] == i)
        assert box["minLat"] < at["lat"] < box["maxLat"] and box["minLon"] < at["lon"] < box["maxLon"], i
        assert c["name"] and c["style"] and 120 <= len(c["text"]) <= 460, i


def street(oid, y, hw):
    s = Seg.__new__(Seg)
    s.id, s.fam, s.tags, s.pts, s.tunnel, s.passage, s.hw, s.length = oid, "road", {}, [(0.0, y), (200.0, y)], False, False, hw, 200.0
    return s


def test_a_row_of_trees_between_two_carriageways_gets_its_strip():
    net = [street(1, 0.0, 9.0), street(2, 18.0, 9.0)]
    road = shapely.box(0, -9, 200, 27)
    trees = [(float(x), 9.0) for x in range(20, 181, 10)]
    rows = medians.tree_strips(trees + [(100.0, 26.0)], [road], net)
    assert len(rows) == 1
    g = rows[0]
    assert all(shapely.contains_xy(g, *t) for t in trees[1:-1])
    lo, hi = g.bounds[1], g.bounds[3]
    assert 2.0 <= hi - lo <= 3.3 and lo >= 7.3 and hi <= 10.7       # the lanes keep their width
    assert medians.tree_strips(trees, [shapely.box(0, 100, 200, 120)], net) == []


def test_the_overview_can_be_smaller():
    assert overview._pixels_per_tile(22, 23) == 178
    assert overview._pixels_per_tile(22, 23, 3300) == 143


def test_roofs_without_a_colour_follow_the_shares_of_the_city():
    p = load_city(MSK).paint
    got = [p.guess_roof(i, False) for i in range(1, 4001)]
    assert got[:50] == [p.guess_roof(i, False) for i in range(1, 51)]
    grey = sum(_hsv(c)[1] < 0.08 for c in got) / len(got)
    assert 0.84 < grey < 0.94                      # sheet iron; the rest green and brown
    assert load_city(ROOT / "cities" / "spb").paint.guess_roof(1, False) is None


def test_nothing_drives_or_stands_on_a_street_of_a_car_free_zone():
    def attrs(**tags):
        way = {"id": 1, "tags": {"highway": "service", **tags}, "nd": [1, 2], "xy": [0, 0, 50, 0]}
        return nav.street_attrs(Seg(way, "road", {"k": "service", "ln": 1, "ow": 0, "w": 4.0}, False, False, False, 0, 2.0, 1), nav.Names())
    yard, closed = attrs(motor_vehicle="no"), attrs(motor_vehicle="no", **{"parking:both": "no"})
    assert (yard["lf"], yard["lb"]) == (1, 1) and nav.STREET_CLASSES[yard["k"]] == "service"
    assert (closed["lf"], closed["lb"], closed["sp"]) == (0, 0, 0) and nav.STREET_CLASSES[closed["k"]] == "pedestrian"
    assert closed["f"] & nav.E_WALK
