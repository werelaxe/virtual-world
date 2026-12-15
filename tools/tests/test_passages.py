"""Carving of building passages: height rule, corridors, the split into lower and upper halves, flags, mouths."""
from collections import defaultdict

import numpy as np
import pytest
from shapely.geometry import LineString, box

from vw import passages
from vw.roads import load_network


def test_passage_height_rules():
    ph = passages.passage_height
    assert ph(20.0, 5) == 4.0                    # one storey of a five-storey house
    assert ph(27.0, 6) == 4.5                    # tall storeys: capped
    assert ph(12.0, 5) == 3.0                    # low storeys: at least 3 m
    assert ph(9.0, 1) == 4.0                     # a hall without storeys: the default
    assert ph(4.5, 1) == pytest.approx(3.7)      # never closer than 0.8 m to the top of the walls
    assert ph(3.0, 1) is None                    # too low to carve
    assert ph(20.0, 5, tagged=2.5) == 2.8        # maxheight + 0.3
    assert ph(20.0, 5, tagged=1.0) == 4.0        # an implausible tag is ignored
    assert ph(20.0, 5, tagged=7.5) == 6.0


def _net(*ways):
    out = []
    for k, (tags, pts) in enumerate(ways):
        out.append({"id": 100 + k, "tags": tags, "nd": [1000 * (k + 1) + q for q in range(len(pts))],
                    "xy": [v for p in pts for v in p]})
    return load_network(out)


def _building(g, **vol):
    v = {"h": 16.0, "mh": 0.0, "lv": 4, "rs": "flat", "rh": 0.0, **vol}
    return {"id": 1, "tags": {"building": "yes"}, "k": "yes", "tag": "yes", "era": "historic", "common": {}, "g": g,
            "vol": v, "solid": False}


def _carve(building, net):
    B, P, children = [building], [], {}
    st = passages.carve(B, P, children, net, lambda poly, vol: False, lambda *_: None)
    return B[0], P, children, st


PASSAGE = {"highway": "service", "tunnel": "building_passage"}


def test_corridor_width_and_reach():
    net = _net((PASSAGE, [(20, 1), (20, 9)]),                        # stops 1 m short of both walls
               ({"highway": "footway", "tunnel": "building_passage"}, [(40, -5), (40, 15)]))
    B = [_building(box(0, 0, 60, 10))]
    cors, st = passages.find_corridors(net, B)
    assert st["passage ways"] == 2 and len(cors[0]) == 2
    road = next(c for c, _ in cors[0] if c.contains(LineString([(20, 2), (20, 8)])))
    foot = next(c for c, _ in cors[0] if c is not road)
    minx, miny, maxx, maxy = road.bounds
    assert (minx, maxx) == pytest.approx((17.8, 22.2))               # 4 m service way + 0.2 m each side
    assert miny < 0 and maxy > 10                                    # prolonged through both walls
    minx, _, maxx, _ = foot.bounds
    assert (minx, maxx) == pytest.approx((38.6, 41.4))               # 2.6 m footway + 0.1 m each side


def test_a_way_that_only_touches_a_building_is_no_passage():
    net = _net((PASSAGE, [(-10, 0.5), (0.8, 0.5)]))                  # 0.8 m of it inside
    cors, st = passages.find_corridors(net, [_building(box(0, 0, 60, 10))])
    assert not cors and st["ways without a building"] == 1


def test_plain_building_is_split_into_halves():
    b, P, children, st = _carve(_building(box(0, 0, 60, 10)), _net((PASSAGE, [(20, -2), (20, 12)])))
    assert st["carved buildings"] == 1 and b["hp"] == 1
    lower = [p for p in P if p["tn"] == 1]
    upper = [p for p in P if p["tn"] == 2]
    assert len(lower) == 2 and len(upper) == 1 and children[0] == [0, 1, 2]
    assert sorted(round(p["g"].area, 1) for p in lower) == [178.0, 378.0]
    assert all(p["vol"] == {"h": 4.0, "mh": 0.0, "lv": 1, "rs": "flat", "rh": 0.0} and p["id"] == 1 for p in lower)
    assert upper[0]["g"].equals(b["g"]) and upper[0]["vol"]["mh"] == 4.0 and upper[0]["vol"]["lv"] == 3
    assert upper[0]["mh0"] == 0.0
    C, ph, zones = b["carve"]
    assert zones == []                                       # no parts: every mouth has the building's height
    assert ph == 4.0 and C.intersection(b["g"]).area == pytest.approx(44.0)


def test_gate_house_keeps_only_its_upper_half():
    # the building is the gate itself: the corridor covers it all
    b, P, _, st = _carve(_building(box(18, 0, 22, 10)), _net((PASSAGE, [(20, -2), (20, 12)])))
    assert st["carved buildings"] == 1 and [p["tn"] for p in P] == [2] and b["hp"] == 1
    assert P[0]["vol"]["mh"] == 4.0


@pytest.mark.parametrize("building, reason", [
    (dict(h=3.0, lv=1), "skipped: building too low"),
    (dict(mh=5.0), "skipped: the building already starts above the passage"),
])
def test_buildings_that_are_not_carved(building, reason):
    b, P, _, st = _carve(_building(box(0, 0, 60, 10), **building), _net((PASSAGE, [(20, -2), (20, 12)])))
    assert st[reason] == 1 and not P and "hp" not in b and "carve" not in b


def test_canopies_are_not_carved():
    b = _building(box(0, 0, 60, 10))
    b["k"] = "roof"
    _, P, _, st = _carve(b, _net((PASSAGE, [(20, -2), (20, 12)])))
    assert st["skipped: canopy or roof"] == 1 and not P


def test_building_with_parts_only_the_crossed_part_is_cut():
    b = _building(box(0, 0, 60, 10))
    part = lambda pid, g, **vol: {"id": pid, "tags": {"building:part": "yes"}, "parent": 0, "k": "yes", "tag": "yes",  # noqa: E731
                                  "era": "historic", "common": {}, "g": g,
                                  "vol": {"h": 16.0, "mh": 0.0, "lv": 4, "rs": "flat", "rh": 0.0, **vol}}
    P = [part(11, box(0, 0, 30, 10)), part(12, box(30, 0, 60, 10), h=30.0, lv=8), part(13, box(15, 0, 25, 10), mh=6.0)]
    children = {0: [0, 1, 2]}
    st = passages.carve([b], P, children, _net((PASSAGE, [(20, -2), (20, 12)])), lambda poly, vol: False, lambda *_: None)
    assert st["carved buildings that had parts"] == 1
    assert P[0].get("drop") and not P[1].get("drop") and not P[2].get("drop")    # 13 starts above the passage
    new = [P[k] for k in children[0] if P[k].get("tn")]
    assert sorted(p["tn"] for p in new) == [1, 1, 2] and all(p["id"] == 11 for p in new)
    assert [p for p in new if p["tn"] == 2][0]["g"].equals(box(0, 0, 30, 10))


def test_passage_through_the_remainder_of_a_building_with_parts():
    # the review found 410 passages blocked by the uncovered remainder: it must be carved like any part
    b = _building(box(0, 0, 60, 10))
    tower = {"id": 21, "tags": {"building:part": "yes"}, "parent": 0, "k": "yes", "tag": {}, "era": "historic",
             "common": {}, "g": box(50, 0, 60, 10), "vol": {"h": 30.0, "mh": 0.0, "lv": 8, "rs": "flat", "rh": 0.0}}
    rest = {"id": 1, "tags": {}, "parent": 0, "k": "yes", "tag": {}, "era": "historic", "common": {},
            "g": box(0, 0, 50, 10), "vol": {"h": 16.0, "mh": 0.0, "lv": 4, "rs": "flat", "rh": 0.0}, "remainder": True}
    P = [tower, rest]
    children = {0: [0, 1]}
    st = passages.carve([b], P, children, _net((PASSAGE, [(20, -2), (20, 12)])), lambda poly, vol: False, lambda *_: None)
    assert st["carved buildings"] == 1 and rest.get("drop") and not tower.get("drop")
    new = [P[k] for k in children[0] if P[k].get("tn")]
    assert sorted(p["tn"] for p in new) == [1, 1, 2] and all(p["id"] == 1 and p.get("remainder") for p in new)
    C, ph, zones = b["carve"]
    assert len(zones) == 1 and zones[0][1] == 4.0


def test_mouth_height_follows_the_carved_part():
    outline = [np.array([(0.0, 0.0), (60.0, 0.0), (60.0, 10.0), (0.0, 10.0)])]
    cor = box(17.8, -1, 22.2, 11)
    # the wing the passage runs through holds it at 3.2 m, lower than the building's storey (4 m)
    zones = [(box(0, 0, 30, 10), 3.2)]
    assert passages.arch_openings(outline, cor, 4.0, zones) == [[0, 0, 1780, 2220, 320], [0, 2, 3780, 4220, 320]]


def test_passage_walls_and_mouths():
    cor = box(17.8, -1, 22.2, 11)
    ring = [(0.0, 0.0), (17.8, 0.0), (17.8, 10.0), (0.0, 10.0)]                  # counter-clockwise lower half
    part = {"rings": [ring], "wf": [[2, 1, 0, 0]], "cor": cor}
    assert passages.mark_passage_walls(part) == 1
    assert part["wf"] == [[2, 4, 0, 0]]                                          # the wall along the corridor, PASSAGE only
    outline = [np.array([(0.0, 0.0), (60.0, 0.0), (60.0, 10.0), (0.0, 10.0)])]
    assert passages.arch_openings(outline, cor, 4.0) == [[0, 0, 1780, 2220, 400], [0, 2, 3780, 4220, 400]]
    # a corridor that only clips a corner by half a metre makes no mouth
    assert passages.arch_openings(outline, box(-1, -1, 0.5, 0.5), 4.0) == []


def test_mouth_with_a_wall_behind_it_is_left_out():
    # the review found mouths that open into a solid: the corridor's square end only grazes a wall at a corner
    outline = [np.array([(0.0, 0.0), (60.0, 0.0), (60.0, 10.0), (0.0, 10.0)])]
    # the corridor ends 0.2 m inside the south wall: 1.5 m of the wall lies in it, but there is no opening
    graze = box(10.0, -3.0, 11.5, 0.2)
    assert passages.arch_openings(outline, graze, 4.0) == []
    # a passage that crosses the building is kept, also when it crosses obliquely
    oblique = LineString([(15.0, -2.0), (25.0, 12.0)]).buffer(1.25, cap_style="flat")
    mouths = passages.arch_openings(outline, oblique, 4.0)
    assert [(m[0], m[1]) for m in mouths] == [(0, 0), (0, 2)]


def test_mouth_in_front_of_a_part_too_low_to_carve_is_left_out():
    b = _building(box(0, 0, 60, 10))
    part = lambda pid, g, **vol: {"id": pid, "tags": {"building:part": "yes"}, "parent": 0, "k": "yes", "tag": "yes",  # noqa: E731
                                  "era": "historic", "common": {}, "g": g,
                                  "vol": {"h": 16.0, "mh": 0.0, "lv": 4, "rs": "flat", "rh": 0.0, **vol}}
    # the passage runs from the north wall through the tall wing (carved) and on through a 3 m shed (too low)
    P = [part(11, box(0, 4, 60, 10)), part(12, box(0, 0, 60, 4), h=3.0, lv=1)]
    children = {0: [0, 1]}
    st = passages.carve([b], P, children, _net((PASSAGE, [(20, -2), (20, 12)])), lambda poly, vol: False, lambda *_: None)
    assert st["parts left alone: too low"] == 1 and P[0].get("drop") and not P[1].get("drop")
    C, ph, zones, solid = b["carve"]
    assert solid.equals(box(0, 0, 60, 4))
    outline = [np.array([(0.0, 0.0), (60.0, 0.0), (60.0, 10.0), (0.0, 10.0)])]
    mouths = passages.arch_openings(outline, C, ph, zones, solid)
    assert [(m[0], m[1]) for m in mouths] == [(0, 2)]          # the north mouth only: the shed walls the south one
