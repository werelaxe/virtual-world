"""The whole bake on a tiny synthetic town (no PBF: the test writes the extract cache layers itself).

    river (W-E) crossed by a street on a bridge, an embankment street with a tram line, two terraced houses (one
    with building parts), a third house with a carriage passage into its yard, a park with a path, street
    furniture, a shop, a bus line over the bridge and a tram line along the embankment.
"""
import json

import pytest
from shapely.geometry import box

import validate
from vw.chunks import read_vwz
from vw.config import load_city
from vw.geo import Projection
from vw.stages import STAGE_NAMES, STAGES
from vw.store import Cache

LAT0, LON0 = 59.94, 30.31


def way(wid, tags, pts, first_node):
    return {"id": wid, "tags": tags, "nd": [first_node + k for k in range(len(pts))],
            "xy": [v for p in pts for v in p]}


@pytest.fixture(scope="module")
def baked(tmp_path_factory):
    root = tmp_path_factory.mktemp("town")
    city_dir, out_dir, cache_dir = root / "cities" / "town", root / "out", root / "cache"
    city_dir.mkdir(parents=True)
    proj = Projection(LAT0, LON0)
    max_lon, max_lat = proj.to_lonlat(499.0, 499.0)
    cfg = {"id": "town", "name": {"ru": "Городок", "en": "Town"},
           "source": {"pbfUrl": "https://example.invalid/town.osm.pbf", "pbfCache": ".cache/osm/town.osm.pbf"},
           "origin": {"lat": LAT0, "lon": LON0},
           "bbox": {"minLat": LAT0, "minLon": LON0, "maxLat": max_lat, "maxLon": max_lon},
           "spawn": {"lat": LAT0, "lon": LON0, "yaw": 0}, "timezoneOffsetHours": 3, "waterLevel": -2.6, "curbHeight": 0.15,
           "style": {"levelHeight": {"historic": 3.9, "modern": 2.9, "default": 3.3}, "defaultLevels": {"yes": 4},
                     "defaultRoof": {"historic": "hipped", "modern": "flat"}, "historicMaxLevels": 7},
           "landmarks": [{"id": "bridge", "name": "Мост", "lat": LAT0 + 0.002, "lon": LON0 + 0.004}],
           "sim": {"carriages": {"stops": [{"name": "Площадь", "lat": LAT0 + 0.001, "lon": LON0 + 0.001}]}}}
    (city_dir / "city.json").write_text(json.dumps(cfg, ensure_ascii=False), encoding="utf-8")
    (city_dir / "enrich.json").write_text(json.dumps(
        {"1001": {"yr": 1905, "yrSrc": "heritage~", "ar": "art_nouveau", "arSrc": "source", "c": "#AABBCC",
                  "n": "Дом А", "architect": "А. Б.  Зодчий"},
         "1002": {"yr": 1890, "yrSrc": "gkh", "ar": "eclectic", "arSrc": "year"},
         "1003": {"yr": 1975, "yrSrc": "guess"}},
        ensure_ascii=False), encoding="utf-8")
    # one outline that holds two buildings: the east half is split off with its own facts (volumes.json `split`)
    split_poly = [list(reversed(proj.to_lonlat(e, n))) for e, n in ((50, 30), (100, 30), (100, 80), (50, 80))]
    (city_dir / "volumes.json").write_text(json.dumps({"volumes": {"1005": {"_": "test", "split": [
        {"poly": split_poly, "n": "Корпус Б", "k": "university", "yr": 1769, "yrSrc": "landmark", "ar": "baroque",
         "arSrc": "source", "architect": "В. Г. Строитель", "c": "#86b6dc", "h": 15, "lv": 2}]},
        # a tenement in the map that is a theatre, and two churches: one by the rule, one with numbers of its own
        "1007": {"_": "test", "k": "theatre"}, "1008": {"_": "test", "church": {"walls": 8, "rh": 2, "d": 4, "belfry": False}}}},
        ensure_ascii=False), encoding="utf-8")
    city = load_city(city_dir, out_dir=out_dir)
    city.cache_dir = cache_dir
    cache_dir.mkdir()
    assert city.tile_range == (0, 1, 0, 1)

    street = {"highway": "residential", "name": "Мостовая улица"}
    ways = [
        # the street: nodes 10.. ; node 12 is the junction with the embankment, 13 / 14 the bridge ends
        way(1, street, [(250, -100), (250, 120), (250, 150), (250, 190)], 10),
        {"id": 2, "tags": {**street, "bridge": "yes", "layer": "1", "name": "Тестовый мост"}, "nd": [13, 14],
         "xy": [250, 190, 250, 250]},
        {"id": 3, "tags": street, "nd": [14, 15], "xy": [250, 250, 250, 600]},
        {"id": 4, "tags": {"highway": "secondary", "name": "Набережная", "lanes": "2", "surface": "sett", "lit": "yes"},
         "nd": [20, 70, 12, 21], "xy": [-100, 150, 180, 150, 250, 150, 600, 150]},
        way(5, {"railway": "tram", "oneway": "yes"}, [(-100, 152), (600, 152)], 30),
        # the yard drive of house 1004: from the embankment (node 70) through the house into the yard
        {"id": 9, "tags": {"highway": "service"}, "nd": [70, 71], "xy": [180, 150, 180, 140]},
        {"id": 10, "tags": {"highway": "service", "tunnel": "building_passage"}, "nd": [71, 72], "xy": [180, 140, 180, 110]},
        {"id": 11, "tags": {"highway": "service", "access": "private"}, "nd": [72, 73, 74], "xy": [180, 110, 180, 80, 120, 80]},
        way(6, {"highway": "footway", "surface": "gravel"}, [(300, 300), (450, 450)], 40),
        way(7, {"barrier": "fence", "height": "1.8"}, [(300, 300), (450, 300)], 50),
        way(8, {"waterway": "river", "name": "Тестовая река"}, [(-400, 220), (900, 220)], 60),
    ]
    nodes = [
        {"id": 12, "e": 250.0, "n": 150.0, "tags": {"highway": "traffic_signals"}},
        {"id": 11, "e": 250.0, "n": 120.0, "tags": {"highway": "crossing", "crossing": "traffic_signals"}},
        {"id": 100, "e": 350.0, "n": 400.0, "tags": {"natural": "tree", "height": "14", "leaf_type": "needleleaved"}},
        {"id": 101, "e": 243.0, "n": 100.0, "tags": {"highway": "street_lamp"}},
        {"id": 102, "e": 362.0, "n": 358.0, "tags": {"amenity": "bench"}},
        {"id": 103, "e": 363.0, "n": 357.0, "tags": {"amenity": "waste_basket"}},
        {"id": 104, "e": 80.0, "n": 141.0, "tags": {"shop": "bakery", "name": "Булочная"}},
        {"id": 105, "e": 80.0, "n": 140.0, "tags": {"entrance": "main"}},
        {"id": 106, "e": 245.0, "n": 400.0, "tags": {"highway": "bus_stop", "name": "Парк", "shelter": "yes"}},
        {"id": 107, "e": 400.0, "n": 320.0, "tags": {"historic": "memorial", "memorial": "bust", "name": "Бюст"}},
        {"id": 108, "e": 250.0, "n": 400.0, "tags": {"public_transport": "stop_position", "bus": "yes", "name": "Парк"}},
        {"id": 109, "e": 400.0, "n": 156.0, "tags": {"highway": "bus_stop", "railway": "tram_stop", "name": "Набережная"}},
        # second stops: a route with fewer than 2 stops in the baked area is dropped
        {"id": 110, "e": 245.0, "n": 50.0, "tags": {"highway": "bus_stop", "name": "Юг"}},
        {"id": 111, "e": 250.0, "n": 50.0, "tags": {"public_transport": "stop_position", "bus": "yes", "name": "Юг"}},
        {"id": 112, "e": 100.0, "n": 156.0, "tags": {"railway": "tram_stop", "name": "Школа"}},
        {"id": 73, "e": 180.0, "n": 80.0, "tags": {"barrier": "lift_gate"}},
    ]
    relations = [
        {"id": 9001, "tags": {"type": "route", "route": "bus", "ref": "7", "name": "Автобус 7: Юг => Север",
                              "from": "Юг", "to": "Север", "colour": "green"},
         "m": [["n", 111, "stop"], ["n", 110, "platform"], ["n", 108, "stop"], ["n", 106, "platform"],
               ["w", 1, ""], ["w", 2, ""], ["w", 3, ""]]},
        {"id": 9002, "tags": {"type": "route", "route": "tram", "ref": "3", "name": "Трамвай 3"},
         "m": [["n", 112, "platform"], ["n", 109, "platform"], ["w", 5, ""]]},
        {"id": 9004, "tags": {"type": "route", "route": "tram", "ref": "1", "name": "Одна остановка"},
         "m": [["n", 109, "platform"], ["w", 5, ""]]},
        {"id": 9003, "tags": {"type": "route", "route": "bus", "ref": "99", "name": "Не здесь"}, "m": [["w", 777, ""]]},
        {"id": 9100, "tags": {"type": "route_master", "route_master": "bus", "ref": "7"}, "m": [["r", 9001, ""]]},
    ]
    buildings = [
        {"id": 1001, "tags": {"building": "apartments", "building:levels": "5", "addr:street": "Набережная",
                              "addr:housenumber": "1"}, "g": box(60, 110, 100, 140)},
        {"id": 1002, "tags": {"building": "yes", "height": "12", "building:colour": "red"}, "g": box(100, 110, 150, 140)},
        {"id": 1003, "tags": {"building": "garage"}, "g": box(470, 470, 510, 510)},      # sticks out of tile 1_1
        {"id": 1004, "tags": {"building": "apartments", "building:levels": "4", "height": "16", "roof:shape": "flat"},
         "g": box(160, 110, 200, 140)},                                                   # way 10 passes through it
        {"id": 1005, "tags": {"building": "government", "name": "Институт", "architect": "Д. Е. Тагов",
                              "addr:street": "Мостовая улица", "addr:housenumber": "3"}, "g": box(20, 40, 80, 70)},
        {"id": 1006, "tags": {"building": "church", "amenity": "place_of_worship", "religion": "christian",
                              "denomination": "orthodox", "roof:shape": "dome"}, "g": box(320, 30, 344, 48)},
        {"id": 1007, "tags": {"building": "apartments", "building:levels": "3"}, "g": box(370, 30, 390, 60)},
        {"id": 1008, "tags": {"building": "church"}, "g": box(420, 30, 440, 44)},
    ]
    parts = [
        {"id": 2001, "tags": {"building:part": "yes", "height": "12", "start_date": "1910s"},
         "g": box(100, 110, 150, 125)},
        {"id": 2002, "tags": {"building:part": "yes", "height": "30", "roof:shape": "pyramidal", "roof:height": "8"},
         "g": box(110, 125, 140, 140)},
    ]
    areas = [
        {"id": 3001, "tags": {"natural": "water", "water": "river"}, "g": box(-400, 200, 900, 240)},
        {"id": 3002, "tags": {"leisure": "park", "name": "Сад"}, "g": box(300, 300, 450, 450)},
        {"id": 3003, "tags": {"amenity": "fountain"}, "g": box(395, 395, 405, 405)},
    ]
    cache = Cache(cache_dir)
    cache.save("nodes", nodes)
    cache.save("ways", ways)
    cache.save("buildings", buildings)
    cache.save("parts", parts)
    cache.save("areas", areas)
    cache.save("relations", relations)
    cache.save("broken", [])
    log: list[str] = []
    for name, _, fn in STAGES:
        fn(city, cache, log.append)
    tiles = {}
    for path in sorted((out_dir / "chunks").glob("*.vwz")):
        tiles.update(read_vwz(path)["tiles"])
    manifest = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
    return {"city_dir": city_dir, "out": out_dir, "tiles": tiles, "manifest": manifest, "cache": cache, "log": log}


def every(baked, field):
    return [o for t in baked["tiles"].values() for o in t.get(field, ())]


def test_stage_list():
    assert STAGE_NAMES == ["extract", "water", "streets", "bridges", "ground", "buildings", "features", "synth", "far", "nav",
                           "overview", "chunks", "manifest"]


def test_validator_accepts_the_bake(baked, capsys):
    rc = validate.main([str(baked["city_dir"]), "--data", str(baked["out"]), "--workers", "1"])
    out = capsys.readouterr().out
    assert rc == 0, out
    assert "OK: every invariant holds" in out


def test_validator_catches_a_broken_chunk(baked, tmp_path):
    import shutil
    from vw.chunks import write_vwz
    bad = tmp_path / "bad"
    shutil.copytree(baked["out"], bad)
    path = bad / "chunks" / "0_0.vwz"
    chunk = read_vwz(path)
    tile = chunk["tiles"]["0_0"]
    tile["land"][0][0].reverse()                         # coordinates swapped and winding broken
    tile["buildings"][0]["h"] = -1
    del tile["roads"][0]
    write_vwz(path, chunk)
    (bad / "chunks" / "9_9.vwz").write_bytes(b"{}")      # a chunk the manifest does not list
    assert validate.main([str(baked["city_dir"]), "--data", str(bad), "--workers", "1"]) == 1


def test_validator_checks_the_fact_source_codes(baked, tmp_path, capsys):
    import shutil
    from vw.chunks import write_vwz
    bad = tmp_path / "bad"
    shutil.copytree(baked["out"], bad)
    path = bad / "chunks" / "0_0.vwz"
    chunk = read_vwz(path)
    houses = chunk["tiles"]["0_0"]["buildings"]
    houses[0]["ys"] = 42                                  # not a code
    houses[1].pop("ar", None)
    houses[1]["as"] = 1                                   # a source without its fact
    write_vwz(path, chunk)
    assert validate.main([str(baked["city_dir"]), "--data", str(bad), "--workers", "1"]) == 1
    out = capsys.readouterr().out
    assert "volume: ys is not a known source code" in out and "volume: as without ar" in out


def test_manifest(baked):
    m = baked["manifest"]
    assert m["format"] == 1 and m["id"] == "town"
    assert m["tileSize"] == 250 and m["chunkTiles"] == 4
    assert m["tileRange"] == {"iMin": 0, "iMax": 1, "jMin": 0, "jMax": 1}
    assert m["chunks"] == ["0_0"]
    assert m["bounds"]["minE"] == 0 and m["bounds"]["maxE"] == pytest.approx(499.0, abs=0.01)
    assert m["landmarks"][0]["e"] == pytest.approx(Projection(LAT0, LON0).to_en(LON0 + 0.004, LAT0 + 0.002)[0], abs=0.01)
    assert "e" in m["sim"]["carriages"]["stops"][0]
    assert m["overview"] == {"file": "overview.png", "minE": 0, "minN": 0, "maxE": 500, "maxN": 500,
                             "width": 1000, "height": 1000}
    st = m["stats"]
    assert st["totalBytes"] == st["chunkBytes"] + st["farBytes"] + st["navBytes"] + st["overviewBytes"]
    assert st["farBytes"] == (baked["out"] / "far.vwz").stat().st_size
    assert m["attribution"].startswith("©")
    assert set(baked["tiles"]) == {"0_0", "1_0", "0_1", "1_1"}


def test_bridge_is_one_deck_over_the_river(baked):
    pieces = every(baked, "bridges")
    assert {p["id"] for p in pieces} == {1}
    b = pieces[0]
    assert b["k"] == "road" and b["wt"] == 1 and b["n"] == "Тестовый мост"
    assert b["L"] == pytest.approx(60.0) and b["ax"] == [250.0, 190.0, 250.0, 250.0]
    assert 0.5 < b["rise"] < 2.5 and b["ramp"] == 0.5
    on_bridge = [w for w in every(baked, "ways") if w.get("br") == 1]
    assert {w["id"] for w in on_bridge} == {2}
    assert sum(1 for w in every(baked, "ways") if w["id"] in (1, 3) and "br" in w) == 0


def test_ways_are_clipped_and_keep_their_distance(baked):
    pieces = sorted((w for w in every(baked, "ways") if w["id"] == 3), key=lambda w: w["s0"])
    assert [w["s0"] for w in pieces] == [0.0]            # x = 250 is the first column of tile 1_1; n >= 500 is not baked
    emb = sorted((w for w in every(baked, "ways") if w["id"] == 4), key=lambda w: w["s0"])
    assert [w["s0"] for w in emb] == [100.0, 350.0]      # the part west of the baked tiles is dropped
    assert all(w["k"] == "secondary" and w["s"] == "sett" and w["ln"] == 2 and w["lit"] == 1 and w["n"] == "Набережная"
               for w in emb)
    foot = [w for w in every(baked, "ways") if w["id"] == 6]
    assert foot and all(w["k"] == "footway" and w["s"] == "gravel" and "ln" not in w for w in foot)
    assert {r["k"] for r in every(baked, "rails")} == {"tram"}


def test_ground_layers(baked):
    assert {w["k"] for w in every(baked, "water")} == {"river"}
    assert {w.get("n") for w in every(baked, "water")} == {"Тестовая река"}
    assert {r["s"] for r in every(baked, "roads")} == {"sett", "asphalt"}
    kinds = {a["k"] for a in every(baked, "areas")}
    assert {"park", "footway"} <= kinds
    assert "railway" not in kinds                        # the tram runs in the carriageway: no ballast strip


def test_buildings_parts_and_enrichment(baked):
    b = {x["id"]: x for x in every(baked, "buildings") if x["id"] < 1005}
    assert set(b) == {1001, 1002, 1003, 1004}
    a = b[1001]
    assert a["k"] == "apartments" and a["lv"] == 5 and a["era"] == "historic"
    assert a["yr"] == 1905 and a["ar"] == "art_nouveau" and a["c"] == "#aabbcc" and a["n"] == "Дом А"
    assert a["ad"] == "Набережная, 1"
    assert "architect" not in a and a["arc"] == "А. Б. Зодчий"      # enrich.json decides, whitespace collapsed
    assert a["en"] == [[8000, 14000, "main"]]
    assert "hp" not in a
    assert b[1002]["hp"] == 1 and b[1002]["h"] == 30.0 and b[1002]["c"] == "#a9503f"   # OSM `red` baked as the Pompeian red paint R4
    # fact sources (docs/data-format.md "Fact sources"): codes from enrich.json yrSrc / arSrc
    assert (a["ys"], a["as"]) == (6, 2)                  # heritage~, source
    assert (b[1002]["yr"], b[1002]["ys"], b[1002]["ar"], b[1002]["as"]) == (1890, 5, "eclectic", 3)
    assert b[1003]["yr"] == 1975 and "ys" not in b[1003]  # an unknown label is left unknown, and said so
    assert any("yrSrc=guess" in line for line in baked["log"])
    assert all(("ys" in x) <= ("yr" in x) and ("as" in x) <= ("ar" in x) for x in b.values())
    parts = [p for p in every(baked, "parts") if p["b"] < 1004]       # 1004 is carved: see the passage tests
    assert all(p["b"] == 1002 for p in parts)
    by_id = {}
    for p in parts:
        by_id.setdefault(p["id"], []).append(p)
    assert set(by_id) == {2001, 2002, 1002}              # two mapped parts + the uncovered remainder
    assert len(by_id[1002]) == 2 and all(p["h"] == 12.0 for p in by_id[1002])
    tower = by_id[2002][0]
    assert tower["h"] == 30.0 and tower["rs"] == "pyramidal" and tower["rh"] == 8.0 and tower["c"] == "#a9503f"
    # a part inherits a fact together with its source; its own tag brings its own source
    assert (tower["yr"], tower["ys"], tower["ar"], tower["as"]) == (1890, 5, "eclectic", 3)
    assert all((r["yr"], r["ys"]) == (1890, 5) for r in by_id[1002])
    low = by_id[2001][0]
    assert (low["yr"], low["ys"], low["ar"], low["as"]) == (1910, 7, "eclectic", 3)     # "1910s": osm~
    # a building is stored whole in the tile of its bbox centre, even when it straddles tiles
    garage = next(x for x in baked["tiles"]["1_1"]["buildings"] if x["id"] == 1003)
    assert max(garage["p"][0]) == 26000 and min(garage["p"][0]) == 22000        # not clipped: it leaves the tile


def test_a_split_outline_is_two_buildings(baked):
    """volumes.json `split` (docs/data-format.md "Volume overrides"): the piece inside the polygon is a building of
    its own, same id, its own facts; the rest keeps the outline's tags (here the OSM architect tag)."""
    pieces = [x for x in every(baked, "buildings") if x["id"] == 1005]
    assert len(pieces) == 2
    piece = next(x for x in pieces if x.get("n") == "Корпус Б")
    rest = next(x for x in pieces if x is not piece)
    assert (piece["k"], piece["yr"], piece["ys"], piece["ar"], piece["as"]) == ("university", 1769, 1, "baroque", 2)
    assert (piece["c"], piece["h"], piece["lv"], piece["arc"]) == ("#86b6dc", 15.0, 2, "В. Г. Строитель")
    assert "ad" not in piece                                   # the address stays with the rest
    assert (rest["n"], rest["k"], rest["arc"], rest["ad"]) == ("Институт", "government", "Д. Е. Тагов", "Мостовая улица, 3")
    xs = lambda x: (min(x["p"][0][0::2]), max(x["p"][0][0::2]))
    assert xs(piece)[0] == xs(rest)[1] == 5000                 # they meet at e = 50 m
    assert not any("arc" in p for p in every(baked, "parts"))  # buildings only


def test_a_church_is_a_body_with_a_dome_and_not_an_egg(baked):
    """domes.py: `roof:shape=dome` on the outline of a church is the dome over its crossing."""
    b = next(x for x in every(baked, "buildings") if x["id"] == 1006)
    parts = [p for p in every(baked, "parts") if p.get("b") == 1006]
    body = next(p for p in parts if p["rs"] == "hipped")
    assert b["hp"] == 1 and b["h"] == max(p["h"] for p in parts) and body["p"] == b["p"]
    drum = max((p for p in parts if p["rs"] in ("dome", "onion")), key=lambda p: max(p["p"][0][0::2]) - min(p["p"][0][0::2]))
    assert max(drum["p"][0][0::2]) - min(drum["p"][0][0::2]) < 1000                     # under 10 m of the 24
    assert drum["mh"] == pytest.approx(body["h"] - body["rh"], abs=0.02)


def test_volumes_json_can_name_the_kind_and_the_numbers_of_a_church(baked):
    b = next(x for x in every(baked, "buildings") if x["id"] == 1007)
    assert (b["k"], b["lv"]) == ("theatre", 3) and "hp" not in b                      # the volume stays as resolved
    body = next(p for p in every(baked, "parts") if p.get("b") == 1008 and p["rs"] == "hipped")
    assert (body["h"], body["rh"]) == (10.0, 2.0)


def test_wall_flags_party_and_street(baked):
    a = next(x for x in every(baked, "buildings") if x["id"] == 1001)
    ring, wf = a["p"][0], a["wf"][0]
    flags = {}
    n = len(ring) // 2
    for k in range(n):
        x0, y0, x1, y1 = ring[2 * k], ring[2 * k + 1], ring[(2 * k + 2) % (2 * n)], ring[(2 * k + 3) % (2 * n)]
        side = ("N" if y0 == 14000 else "S") if y0 == y1 else ("E" if x0 == 10000 else "W")
        flags[side] = wf[k]
    assert flags["E"] == 1                               # blind wall against the neighbour
    assert flags["N"] == 2                               # faces the embankment street
    assert flags["W"] == 0


def test_props_and_pois(baked):
    props = every(baked, "props")
    kinds = {p["k"] for p in props}
    assert {"tree", "lamp", "bench", "bin", "signal", "crossing", "stop", "memorial", "fountain"} <= kinds
    tree = next(p for p in props if p["k"] == "tree" and not p.get("g"))
    assert tree["h"] == 14 and tree["lt"] == "n" and (tree["x"], tree["y"]) == (10000, 15000)
    lamp = next(p for p in props if p["k"] == "lamp" and not p.get("g"))
    assert lamp["t"] == "street" and lamp["d"] == pytest.approx(90.0)          # the road is to the east
    crossing = next(p for p in props if p["k"] == "crossing")
    assert crossing["sg"] == 1 and crossing["d"] == pytest.approx(0.0) and crossing["w"] > 4
    stop = next(p for p in props if p["k"] == "stop" and p.get("n") == "Парк")
    assert stop["sh"] == 1
    assert sum(1 for p in props if p["k"] == "signal") >= 3 and all(p.get("g") == 1 for p in props if p["k"] == "signal")
    assert sum(1 for p in props if p["k"] == "tree" and not p.get("g")) == 1   # the one mapped tree stays as mapped
    assert sum(1 for p in props if p["k"] == "lamp" and not p.get("g")) == 1
    assert next(p for p in props if p["k"] == "memorial")["t"] == "bust"
    assert {(p["k"], p.get("n")) for p in every(baked, "pois")} == {("shop:bakery", "Булочная"), ("leisure:park", "Сад")}
    assert [b for b in every(baked, "barriers")][0]["k"] == "fence"
    assert all(b["h"] == 1.8 for b in every(baked, "barriers"))


# ----------------------------------------------------------------------------- carved passages

def test_passage_is_carved(baked):
    b = next(x for x in every(baked, "buildings") if x["id"] == 1004)
    assert b["hp"] == 1 and b["h"] == 16.0
    assert b["p"] == [[20000, 11000, 20000, 14000, 16000, 14000, 16000, 11000]]     # the outline stays whole
    # the corridor of a 4 m service way: 2.0 + 0.2 m each side of x = 180, one storey high
    assert b["ao"] == [[0, 1, 1780, 2220, 400], [0, 3, 1780, 2220, 400]]
    parts = [p for p in every(baked, "parts") if p["b"] == 1004]
    assert all(p["id"] == 1004 for p in parts)
    lower = sorted((p for p in parts if p["tn"] == 1), key=lambda p: min(p["p"][0][0::2]))
    upper = [p for p in parts if p["tn"] == 2]
    assert len(lower) == 2 and len(upper) == 1
    assert [(min(p["p"][0][0::2]), max(p["p"][0][0::2])) for p in lower] == [(16000, 17780), (18220, 20000)]
    assert all(p["h"] == 4.0 and p.get("mh", 0) == 0 and p["rs"] == "flat" and p["lv"] == 1 for p in lower)
    assert upper[0]["mh"] == 4.0 and upper[0]["h"] == 16.0 and upper[0]["lv"] == 3 and upper[0]["p"] == b["p"]
    # exactly one wall of each lower half is a wall of the passage, and it is the one that faces the corridor
    for p in lower:
        ring, wf = p["p"][0], p["wf"][0]
        n = len(ring) // 2
        flagged = [k for k in range(n) if wf[k] & 4]
        assert len(flagged) == 1 and wf[flagged[0]] == 4
        k = flagged[0]
        assert {ring[2 * k], ring[(2 * k + 2) % (2 * n)]} <= {17780, 18220}
    assert not any(v & 4 for p in upper for f in p.get("wf", ()) for v in f)
    assert not any(v & 4 for f in b.get("wf", ()) for v in f)
    # the roadway runs through: a point in the passage is on a road polygon of the tile
    from shapely.geometry import Point, Polygon
    roads = [Polygon([(r["p"][0][k], r["p"][0][k + 1]) for k in range(0, len(r["p"][0]), 2)]) for r in baked["tiles"]["0_0"]["roads"]]
    assert any(poly.contains(Point(18000, 12500)) for poly in roads)
    info = baked["cache"].load_json("passages_info")
    assert info["carved buildings"] == 1 and info["lower parts"] == 2 and info["upper parts"] == 1


# ----------------------------------------------------------------------------- synthesised props

def _absolute(baked, kind, synthesised=True):
    T = baked["manifest"]["tileSize"]
    return [(t["i"] * T + p["x"] / 100, t["j"] * T + p["y"] / 100, p) for t in baked["tiles"].values()
            for p in t.get("props", ()) if p["k"] == kind and bool(p.get("g")) == synthesised]


def test_synthesised_trees_fill_the_park(baked):
    import math
    trees = _absolute(baked, "tree")
    assert 60 <= len(trees) <= 200                       # a 150 x 150 m park at 9.5 m, about half of it planted
    assert all(300 <= x <= 450 and 300 <= y <= 450 for x, y, _ in trees)
    assert all(p["g"] == 1 and p["lt"] in ("b", "n") and 11 <= p["h"] <= 23 and 1.2 <= p["cr"] <= 7 for _, _, p in trees)
    assert len({p["h"] for _, _, p in trees}) > 10       # sizes vary
    assert all(math.hypot(x - 350, y - 400) >= 5.0 for x, y, _ in trees)         # the mapped tree keeps its place
    assert all(math.hypot(x - 400, y - 400) >= 3.0 for x, y, _ in trees)         # the fountain
    # the gravel path (footway, 2.6 m wide) from (300, 300) to (450, 450) stays clear: 1.3 + 1 m from its centre
    assert all(abs(x - y) / math.sqrt(2) >= 2.29 for x, y, _ in trees)
    # no two trees closer than half the lattice step
    pts = [(x, y) for x, y, _ in trees]
    assert min(math.hypot(a[0] - b[0], a[1] - b[1]) for k, a in enumerate(pts) for b in pts[:k]) > 3.0


def test_synthesised_lamps_follow_the_streets(baked):
    import math
    lamps = _absolute(baked, "lamp")
    emb = sorted((x, y, p) for x, y, p in lamps if 140 < y < 160)
    assert len(emb) >= 20
    # the embankment (secondary, lit=yes, 8 m wide): both kerbs, 0.6 m behind the kerb, facing the road
    assert {round(y, 1) for _, y, _ in emb} == {145.4, 154.6}
    assert all(p["t"] == "street" and p["d"] == (0.0 if y < 150 else 180.0) for _, y, p in emb)
    north = [x for x, y, _ in emb if y > 150]
    south = [x for x, y, _ in emb if y < 150]
    # one row: 30 to 40 m apart (wider only across the junction at x = 250); the two rows are staggered
    assert all(30 <= b - a <= 40 or a < 250 < b for a, b in zip(north, north[1:]))
    assert all(min(abs(x - s) for s in south) >= 12 for x in north)
    # the side street (residential, untagged): one row only; the mapped lamp at (243, 100) is not doubled
    side = [(x, y) for x, y, _ in lamps if abs(x - 250) < 8 and not 140 < y < 160]
    assert side and len({round(x, 1) for x, _ in side}) == 1
    assert all(math.hypot(x - 243, y - 100) >= 28 for x, y in side)
    assert not any(190 < y < 250 for _, y in side)                               # none on the bridge
    # park lamps along the path through the park, alternating sides
    park = sorted((x, y, p) for x, y, p in lamps if p["t"] == "park")
    assert len(park) >= 5 and all(abs(abs(x - y) / math.sqrt(2) - 1.8) < 0.05 for x, y, _ in park)
    sides = [x > y for x, y, _ in park]
    assert all(a != b for a, b in zip(sides, sides[1:]))
    assert {p["t"] for _, _, p in lamps} == {"street", "park"} and all(p["g"] == 1 for _, _, p in lamps)
    # nothing stands on the roadway, in the river or in a house
    assert not any(200 <= y <= 240 for _, y, _ in lamps)
    assert not any(60 <= x <= 200 and 110 <= y <= 140 for x, y, _ in lamps)


def test_synth_is_deterministic(baked, tmp_path):
    from vw import synth
    city = load_city(baked["city_dir"], out_dir=tmp_path)
    city.cache_dir = baked["cache"].dir
    before = baked["cache"].load_json("layer_synth")
    synth.run(city, baked["cache"], lambda *_: None)
    assert baked["cache"].load_json("layer_synth") == before


# ----------------------------------------------------------------------------- far.vwz

def test_far_has_every_building_once(baked):
    far = read_vwz(baked["out"] / "far.vwz")
    assert far["format"] == 1 and set(far["tiles"]) == {"0_0", "1_0", "1_1"}
    objs = [o for t in far["tiles"].values() for o in t]
    ids = [o["id"] for o in objs]
    # 1001 as its outline; 1002 through its parts (two mapped ones and the two pieces of the remainder);
    # 1004 as its outline again: the carved passage does not exist in the far LOD; 1005 as its two split pieces
    assert sorted(x for x in ids if x not in (1006, 1008)) == [1001, 1002, 1002, 1003, 1004, 1005, 1005, 1007, 2001, 2002]
    assert {o["rs"] for o in objs if o["id"] == 1006} >= {"hipped"} and ids.count(1006) > 2      # a church by its parts
    f4 = next(o for o in objs if o["id"] == 1004)
    assert f4["h"] == 16.0 and "mh" not in f4 and f4["lv"] == 4 and "tn" not in f4
    assert sorted(zip(f4["p"][0][0::2], f4["p"][0][1::2])) == [(16000, 11000), (16000, 14000), (20000, 11000), (20000, 14000)]
    tower = next(o for o in objs if o["id"] == 2002)
    assert tower["rs"] == "pyramidal" and tower["rh"] == 8.0 and tower["h"] == 30.0 and tower["c"] == "#a9503f"
    f1 = next(o for o in objs if o["id"] == 1001)
    assert f1["ar"] == "art_nouveau" and f1["era"] == "historic" and "n" not in f1 and "wf" not in f1
    garage = far["tiles"]["1_1"][0]
    assert garage["id"] == 1003 and max(garage["p"][0]) == 26000                 # stored whole, like in the chunks


# ----------------------------------------------------------------------------- nav.vwz

@pytest.fixture(scope="module")
def nav(baked):
    return read_vwz(baked["out"] / "nav.vwz")


def _edges(g):
    """[(a point, b point, {column: value})] with points in decimetres."""
    from vw.nav import edge_points
    pts = edge_points(g, scale=1)
    E = g["edges"]
    return [(pts[k][0], pts[k][-1], {c: E[c][k] for c in E}, pts[k]) for k in range(len(E["a"]))]


def test_nav_header(nav):
    assert nav["format"] == 1 and nav["scale"] == 10 and nav["bounds"] == [0, 0, 500, 500]
    assert nav["names"][0] == "" and {"Мостовая улица", "Тестовый мост", "Набережная", "Тестовая река", "Парк"} <= set(nav["names"])
    assert nav["squares"] == [] and nav["rail"]["stations"] == [] and nav["rail"]["edges"]["a"] == []


def test_nav_streets(nav):
    S = nav["streets"]
    cls = S["classes"]
    edges = _edges(S)
    names = nav["names"]
    nodes = {(x, y): f for x, y, f in zip(S["nodes"]["x"], S["nodes"]["y"], S["nodes"]["f"])}
    # node flags: the street is cut at the border of the baked area, at the crossing and at the signals
    assert nodes[(2500, 0)] == 32 and nodes[(2500, 5000)] == 32 and nodes[(0, 1500)] == 32 and nodes[(5000, 1500)] == 32
    assert nodes[(2500, 1200)] == 8 | 16                 # signalised crossing
    assert nodes[(2500, 1500)] == 1                      # traffic lights at the junction
    assert nodes[(2500, 1900)] == 0 and nodes[(2500, 2500)] == 0     # the bridge ends are plain nodes
    by_ends = {(a, b): c for a, b, c, _ in edges}
    street = [by_ends[k] for k in (((2500, 0), (2500, 1200)), ((2500, 1200), (2500, 1500)), ((2500, 1500), (2500, 1900)),
                                   ((2500, 2500), (2500, 5000)))]
    assert all(cls[c["k"]] == "residential" and names[c["n"]] == "Мостовая улица" and (c["lf"], c["lb"]) == (1, 1)
               and c["sp"] == 40 and c["br"] == 0 and c["w"] == 84 for c in street)
    bridge = by_ends[((2500, 1900), (2500, 2500))]
    assert bridge["br"] == 1 and names[bridge["n"]] == "Тестовый мост"
    assert bridge["sl"] == bridge["sr"] == 52            # the deck carries a footway each side: w / 2 + 1 m
    emb = [c for a, b, c, _ in edges if cls[c["k"]] == "secondary"]
    assert len(emb) == 3 and all(c["f"] == 4 and c["sp"] == 60 and (c["lf"], c["lb"]) == (1, 1) and c["w"] == 80 for c in emb)
    # walking along the embankment: free pavement on the river side, 6 m to the houses on the other side
    west = by_ends[((0, 1500), (1800, 1500))]
    assert west["sl"] == 70 and west["sr"] == 65
    # the yard drive: service, walkable, through the passage, then private behind a lift gate
    drive = by_ends[((1800, 1500), (1800, 1400))]
    passage = by_ends[((1800, 1400), (1800, 1100))]
    yard = by_ends[((1800, 1100), (1200, 800))]
    assert cls[drive["k"]] == "service" and drive["f"] == 256 and drive["sp"] == 15 and drive["sl"] == drive["sr"] == 0
    assert passage["f"] == 256 | 1
    assert yard["f"] == 256 | 32 | 16 and yard["pn"] == 1
    assert [p for a, b, c, p in edges if c is yard][0] == [(1800, 1100), (1800, 800), (1200, 800)]
    # the park path: a foot edge, no lanes, no speed
    path = next(c for a, b, c, _ in edges if cls[c["k"]] == "footway")
    assert (path["lf"], path["lb"], path["sp"], path["f"], path["w"]) == (0, 0, 0, 256, 26)
    assert len(S["pl"]) == 2 * sum(S["edges"]["pn"])


def test_nav_tram_water(nav):
    tram = _edges(nav["tram"])
    assert [(a, b) for a, b, _, _ in tram] == [((0, 1520), (5000, 1520))]
    assert tram[0][2]["f"] == 1 and tram[0][2]["br"] == 0                         # oneway=yes
    assert nav["tram"]["nodes"]["f"] == [32, 32]
    water = _edges(nav["water"])
    assert [(a, b) for a, b, _, _ in water] == [((0, 2200), (5000, 2200))]
    c = water[0][2]
    assert nav["water"]["classes"][c["k"]] == "river" and nav["names"][c["n"]] == "Тестовая река"
    assert c["w"] == 400 and c["wn"] == 400              # the river is 40 m wide


def test_nav_routes(nav):
    routes = {r["ref"]: r for r in nav["routes"]}
    # route 99 has no way in the baked area, route 1 only one stop
    assert set(routes) == {"7", "3"}
    bus = routes["7"]
    assert bus["t"] == "bus" and bus["id"] == 9001 and bus["m"] == 9100 and bus["c"] == "#008000"
    assert bus["from"] == "Юг" and bus["to"] == "Север"
    S = nav["streets"]
    edges = _edges(S)
    assert len(bus["runs"]) == 1
    run = bus["runs"][0]
    assert all(r > 0 for r in run)                       # the relation follows the ways in their own direction
    path = [edges[r - 1] for r in run]
    assert path[0][0] == (2500, 0) and path[-1][1] == (2500, 5000)
    assert all(a[1] == b[0] for a, b in zip(path, path[1:]))                     # connected
    assert [e[2]["br"] for e in path] == [0, 0, 0, 1, 0]
    # the stops: 50 m along the first edge and 150 m along the last, passengers wait at the bus stop poles
    assert bus["stops"] == [[0, 0, 500, nav["names"].index("Юг"), 2450, 500],
                            [0, 4, 1500, nav["names"].index("Парк"), 2450, 4000]]
    tram = routes["3"]
    assert tram["t"] == "tram" and tram["runs"] == [[1]] and "m" not in tram and "c" not in tram
    assert tram["stops"] == [[0, 0, 1000, nav["names"].index("Школа"), 1000, 1560],
                             [0, 0, 4000, nav["names"].index("Набережная"), 4000, 1560]]


def test_nav_reversed_route_uses_negative_references(baked):
    """A route that travels a way against its direction refers to its edges with negative numbers."""
    from vw import nav as navmod
    from vw.roads import load_network
    net = load_network(baked["cache"].load("ways"))
    seg = {s.id: s for s in net}
    g = navmod.Graph("streets", (0, 0, 500, 500), {}, navmod._shared_nodes([s for s in net if s.fam == "road"]))
    names = navmod.Names()
    for s in net:
        if s.fam == "road":
            g.add_way(s.id, s.pts, s.nd, s.cum, navmod.street_attrs(s, names))
    g.finish()
    north = navmod._route_edges([1, 2, 3], seg, g)
    south = navmod._route_edges([3, 2, 1], seg, g)
    assert len(north) == 1 and len(south) == 1
    assert south[0] == [-r for r in reversed(north[0])]
    # joining the embankment in the middle of way 4 and leaving it eastwards: only its eastern part
    turn = navmod._route_edges([1, 4], seg, g)
    ends = [(g.edges[abs(r) - 1]["q"][0], g.edges[abs(r) - 1]["q"][-1]) for r in turn[-1]]
    assert turn[-1][-1] > 0 and ends[-1][1] == (5000, 1500)


# ----------------------------------------------------------------------------- overview.png

def test_overview(baked):
    from PIL import Image
    im = Image.open(baked["out"] / "overview.png")
    assert im.size == (1000, 1000) and im.mode == "P" and "transparency" in im.info
    rgba = im.convert("RGBA")

    def px(e, n):
        return rgba.getpixel((int(e * 2), int((500 - n) * 2)))

    from vw import overview
    assert px(100, 220) == overview.WATER_RGB + (0,)     # the river is transparent, with the water colour below
    assert px(250, 220)[3] == 255                        # the bridge deck covers it
    assert px(125, 125) == px(30, 30)                    # a house is not drawn: plain land
    assert px(250, 60)[3] == 255 and px(250, 60) != px(30, 30)                   # roadway
    green = px(430, 330)
    assert green[1] > green[0] and green[1] > green[2]   # the park
    alpha = rgba.getchannel("A").histogram()
    assert alpha[255] > 800_000 and alpha[0] > 50_000
    assert set(k for k, v in enumerate(alpha) if v) <= {0, 64, 128, 192, 255}
    assert baked["cache"].load_json("overview_info")["metresPerPixel"] == 0.5


# ----------------------------------------------------------------------------- tools around the bake

def test_validator_catches_broken_far_nav_and_passages(baked, tmp_path):
    import shutil
    from vw.chunks import write_vwz

    def broken(name, change):
        d = tmp_path / name
        shutil.copytree(baked["out"], d)
        change(d)
        return validate.main([str(baked["city_dir"]), "--data", str(d), "--workers", "1"])

    def far_without_a_building(d):
        far = read_vwz(d / "far.vwz")
        far["tiles"]["1_1"] = []
        write_vwz(d / "far.vwz", far)

    def nav_with_a_dangling_edge(d):
        nav = read_vwz(d / "nav.vwz")
        nav["streets"]["edges"]["b"][0] = 9999
        write_vwz(d / "nav.vwz", nav)

    def nav_with_a_broken_route(d):
        nav = read_vwz(d / "nav.vwz")
        nav["routes"][0]["runs"][0][1] = 6                # edge 5 does not follow edge 0
        write_vwz(d / "nav.vwz", nav)

    def nav_with_short_pl(d):
        nav = read_vwz(d / "nav.vwz")
        nav["streets"]["pl"] = []
        write_vwz(d / "nav.vwz", nav)

    def passage_without_its_upper_half(d):
        chunk = read_vwz(d / "chunks" / "0_0.vwz")
        tile = chunk["tiles"]["0_0"]
        tile["parts"] = [p for p in tile["parts"] if p.get("tn") != 2]
        write_vwz(d / "chunks" / "0_0.vwz", chunk)

    def lamp_in_the_river(d):
        chunk = read_vwz(d / "chunks" / "0_0.vwz")
        chunk["tiles"]["0_0"]["props"].append({"k": "lamp", "x": 10000, "y": 22000, "d": 0, "t": "street", "g": 1})
        write_vwz(d / "chunks" / "0_0.vwz", chunk)

    def tree_in_a_house(d):
        chunk = read_vwz(d / "chunks" / "0_0.vwz")
        chunk["tiles"]["0_0"]["props"].append({"k": "tree", "x": 8000, "y": 12500, "h": 10, "cr": 3, "lt": "b", "g": 1})
        write_vwz(d / "chunks" / "0_0.vwz", chunk)

    def no_overview(d):
        (d / "overview.png").unlink()

    for name, change in (("far", far_without_a_building), ("edge", nav_with_a_dangling_edge),
                         ("route", nav_with_a_broken_route), ("pl", nav_with_short_pl),
                         ("passage", passage_without_its_upper_half), ("lamp", lamp_in_the_river),
                         ("tree", tree_in_a_house), ("overview", no_overview)):
        assert broken(name, change) == 1, name
    assert broken("untouched", lambda d: None) == 0


def test_dump_area(baked, tmp_path, capsys):
    import dump_area
    out = tmp_path / "area.json"
    rc = dump_area.main([str(baked["city_dir"]), "--data", str(baked["out"]), "--en", "180,125", "--radius", "45",
                         "--json", str(out)])
    text = capsys.readouterr().out
    assert rc == 0 and "buildings: 2" in text and "passage mouths 2" in text
    doc = json.loads(out.read_text(encoding="utf-8"))
    assert doc["city"] == "town" and doc["radius"] == 45 and doc["center"]["e"] == 180 and doc["center"]["n"] == 125
    b = {x["id"]: x for x in doc["buildings"]}
    assert set(b) == {1004, 1002}                        # 1001 ends 80 m away
    house = b[1004]
    assert house["dist"] == 0 and house["area"] == 1200 and house["bbox"] == [-20, -15, 20, 15]
    assert sorted(map(tuple, house["p"][0])) == [(-20, -15), (-20, 15), (20, -15), (20, 15)]
    assert [p["tn"] for p in house["parts"]] == [1, 1, 2] and house["parts"][2]["mh"] == 4.0
    assert house["ao"] == [[0, 1, 17.8, 22.2, 4.0], [0, 3, 17.8, 22.2, 4.0]]
    assert b[1002]["dist"] == 30 and {p["id"] for p in b[1002]["parts"]} == {1002, 2001, 2002}
    assert {w["id"] for w in doc["ways"]} >= {4, 9, 10, 11}
    assert any(p["k"] == "lamp" and p.get("g") == 1 for p in doc["props"])
    assert doc["orphanParts"] == [] and doc["water"] == []
    # by landmark, with the river in reach
    rc = dump_area.main([str(baked["city_dir"]), "--data", str(baked["out"]), "--landmark", "bridge", "--radius", "30", "--quiet"])
    assert rc == 0
    lm = baked["manifest"]["landmarks"][0]
    near = dump_area.collect(baked["out"], lm["e"], lm["n"], 60.0)
    assert {w["n"] for w in near["water"]} == {"Тестовая река"} and near["bridges"][0]["n"] == "Тестовый мост"


def test_dump_area_raw_tags(baked, tmp_path):
    import dump_area
    res = dump_area.collect(baked["out"], 80.0, 125.0, 10.0)
    res.pop("manifest")
    city = load_city(baked["city_dir"], out_dir=baked["out"])
    city.cache_dir = baked["cache"].dir
    assert dump_area.add_raw_tags(res, city)
    assert res["buildings"][0]["id"] == 1001 and res["buildings"][0]["tags"]["building:levels"] == "5"


def test_preview_draws_the_navigation_graph(baked, tmp_path):
    import preview
    out = tmp_path / "nav.png"
    rc = preview.main([str(baked["city_dir"]), "--data", str(baked["out"]), "--en", "250,250", "--size", "500",
                       "--scale", "1", "--nav", "--route", "7", "-o", str(out)])
    assert rc == 0
    from PIL import Image
    im = Image.open(out).convert("RGB")
    assert im.size == (500, 500)
    # the bus route is drawn in magenta along the street x = 250
    r, g, b = im.getpixel((250, 400))
    assert r > 180 and b > 120 and g < 120


def test_cities_json(tmp_path):
    from vw.manifest import write_city_list
    data = tmp_path / "data"
    for cid, name in (("spb", {"ru": "Санкт-Петербург", "en": "Saint Petersburg"}), ("msk", {"ru": "Москва"}),
                      ("_test", {"ru": "Тест", "en": "Test"}), ("broken", None)):
        (data / cid).mkdir(parents=True)
        if name is not None:
            (data / cid / "manifest.json").write_text(json.dumps({"id": cid, "name": name}, ensure_ascii=False), encoding="utf-8")
    (data / "liar").mkdir()
    (data / "liar" / "manifest.json").write_text(json.dumps({"id": "other", "name": {}}), encoding="utf-8")
    first = write_city_list(data)
    assert [c["id"] for c in first] == ["msk", "spb"]    # no test data, no directory without a (matching) manifest
    assert first[0]["name"] == {"ru": "Москва", "en": "Москва"}
    # an existing order is kept (the runtime opens the first city), new cities are appended
    (data / "cities.json").write_text(json.dumps([{"id": "spb"}, {"id": "gone"}]), encoding="utf-8")
    (data / "abc").mkdir()
    (data / "abc" / "manifest.json").write_text(json.dumps({"id": "abc", "name": {"en": "Abc"}}), encoding="utf-8")
    again = write_city_list(data)
    assert [c["id"] for c in again] == ["spb", "abc", "msk"]
    assert json.loads((data / "cities.json").read_text(encoding="utf-8")) == again


def test_a_test_bake_does_not_write_cities_json(baked):
    assert not (baked["out"].parent / "cities.json").exists()
