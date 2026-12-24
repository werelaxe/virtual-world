"""Synthesised trees of parks and woods (stage `synth`, docs/data-format.md "Synthesised trees and lamps")."""
from collections import defaultdict
from types import SimpleNamespace

import numpy as np
from shapely.geometry import Point, box

from vw.synth import NEEDLE_TAG, TREE_CLASSES, TREE_FROM_HARD, needle_share, plant_trees


def _plant(areas, water=None, fountains=(), open_parks=(), rows=(), net=(), roadway=None):
    w = SimpleNamespace(areas=[{"id": k, "tags": t, "g": g} for k, t, g in areas], box=box(-2000, -2000, 2000, 2000),
                        inside_bounds=lambda x, y: np.ones(len(x), dtype=bool), roadway=roadway, water=water, btree=None,
                        decks=None, net=list(net), rows=list(rows), mapped=defaultdict(list), basins=list(fountains), open_parks=set(open_parks))
    trees, info = plant_trees(w, lambda *_: None)
    return trees, info


PARK = {"leisure": "park", "name": "Михайловский сад"}
WOOD = {"natural": "wood"}


def test_parks_and_their_groves_are_broad_leaved():
    trees, info = _plant([(1, PARK, box(0, 0, 300, 300)), (2, WOOD, box(0, 0, 300, 140))])
    assert len(trees) > 150 and all(t["lt"] == "b" for t in trees)
    # a wood outside of any park: a few conifers; where the map says what grows, that
    big = box(1000, 1000, 1600, 1600)
    trees, _ = _plant([(3, WOOD, big)])
    share = sum(t["lt"] == "n" for t in trees) / len(trees)
    assert 0 < share < 0.15
    trees, _ = _plant([(3, {**WOOD, "leaf_type": "needleleaved"}, big)])
    assert sum(t["lt"] == "n" for t in trees) / len(trees) > 0.9
    trees, _ = _plant([(3, {**WOOD, "leaf_type": "broadleaved"}, big)])
    assert all(t["lt"] == "b" for t in trees)
    # a grove in a courtyard or on a square is broad-leaved like the parks
    trees, _ = _plant([(3, WOOD, box(1000, 1000, 1140, 1140))])
    assert len(trees) > 100 and all(t["lt"] == "b" for t in trees)
    # ... the park too: a grove without a tag of its own takes the one of the park round it
    trees, _ = _plant([(1, {**PARK, "leaf_type": "mixed"}, box(0, 0, 300, 300)), (2, WOOD, box(0, 0, 300, 140))])
    share = sum(t["lt"] == "n" for t in trees) / len(trees)
    assert 0.2 < share < 0.4
    assert needle_share(TREE_CLASSES["forest"], 5, None, True) == 0.0
    assert needle_share(TREE_CLASSES["cemetery"], 5, "mixed", False) == NEEDLE_TAG["mixed"]


def test_the_lawns_of_a_park_with_its_groves_drawn_stay_open():
    grove = box(0, 0, 300, 100)                                        # a third of the park
    trees, info = _plant([(1, PARK, box(0, 0, 300, 300)), (2, WOOD, grove)])
    assert trees and all(t["n"] <= 100 for t in trees) and info["openLawns"] == {"park": 1}
    # one clump in a corner does not say where the rest stands: the park is planted as a whole
    trees, info = _plant([(1, PARK, box(0, 0, 300, 300)), (2, WOOD, box(0, 0, 60, 60))])
    assert any(t["n"] > 150 for t in trees) and info["openLawns"] == {}
    # the share is that of the land: a park that is mostly a pond
    pond = box(0, 120, 300, 300)
    trees, info = _plant([(1, PARK, box(0, 0, 300, 300)), (2, WOOD, box(0, 0, 300, 30))], water=pond)
    assert info["openLawns"] == {"park": 1} and all(t["n"] <= 30 for t in trees)
    # and a park that city.json keeps open
    trees, _ = _plant([(1, PARK, box(0, 0, 300, 300))], open_parks=[1])
    assert trees == []


def test_trunks_keep_off_the_edge_of_paved_ground_and_of_basins():
    square = Point(150, 150).buffer(40)
    basin = (60.0, 60.0, 12.0)
    trees, _ = _plant([(1, PARK, box(0, 0, 300, 300)), (2, {"highway": "pedestrian", "area": "yes"}, square)],
                      fountains=[basin])
    assert len(trees) > 100
    assert min(square.distance(Point(t["e"], t["n"])) for t in trees) >= TREE_FROM_HARD
    assert min(np.hypot(t["e"] - 60, t["n"] - 60) for t in trees) >= 12.0 + 2.8     # 3 m beyond the rim (a polygon)


def test_a_boulevard_without_mapped_trees_gets_its_two_rows():
    path = SimpleNamespace(id=7, pts=[(0.0, 0.0), (60.0, 0.0), (140.0, 0.0)], cum=[0.0, 60.0, 140.0], length=140.0,
                           hw=1.5, fam="foot", r={"w": 3.0}, bridge=False, tunnel=False)
    row = {"ways": [7], "off": 3.6, "step": 7.0, "h": [15, 20]}
    trees, info = _plant([], rows=[row], net=[path])
    assert info["trees"] == {"row": len(trees)} and len(trees) == 40
    assert {round(abs(t["n"]), 2) for t in trees} == {3.6}
    assert all(15 <= t["h"] <= 20 and t["lt"] == "b" for t in trees)
    # not on the roadway that crosses it
    trees, _ = _plant([], rows=[row], net=[path], roadway=box(60, -50, 70, 50))
    assert 30 < len(trees) < 40 and not any(59.2 < t["e"] < 70.8 for t in trees)
