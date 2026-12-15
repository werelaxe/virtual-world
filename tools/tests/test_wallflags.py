import numpy as np
from shapely.geometry import LineString, box

from vw.wallflags import PARTY, STREET, compute_wall_flags, edge_samples, oriented_rings


def item(poly, h, grp, mh=0.0, rh=0.0):
    return {"rings": oriented_rings(poly), "g": poly, "h": h, "mh": mh, "top": h - rh, "grp": grp}


def flags_by_side(poly, flags):
    """{"S"|"E"|"N"|"W": flag} for an axis-aligned box, using the ring's own vertex order."""
    ring = oriented_rings(poly)[0]
    out = {}
    for k in range(len(ring)):
        (x0, y0), (x1, y1) = ring[k], ring[(k + 1) % len(ring)]
        side = ("S" if y0 == poly.bounds[1] else "N") if y0 == y1 else ("W" if x0 == poly.bounds[0] else "E")
        out[side] = flags[0][k]
    return out


def run(polys_h, streets=(), opens=()):
    items = [item(p, h, k) for k, (p, h) in enumerate(polys_h)]
    flags, neigh = compute_wall_flags(items, items, list(streets), list(opens), list(range(len(items))), log=lambda *a: None)
    return flags, neigh


def test_rings_are_oriented_and_normals_point_outwards():
    poly = box(0, 0, 10, 20)
    rings = oriented_rings(poly)
    pts, nrm, owner, counts = edge_samples(rings)
    assert counts == [4]
    for p, n in zip(pts, nrm):
        assert not poly.contains(__import__("shapely").Point(p[0] + n[0] * 0.1, p[1] + n[1] * 0.1))


def test_row_of_houses_on_a_street():
    a, b = box(0, 0, 20, 12), box(20, 0, 40, 12)            # share the wall x = 20
    street = LineString([(-50, -10), (90, -10)])           # runs south of the row
    flags, neigh = run([(a, 20.0), (b, 20.0)], [street])
    fa, fb = flags_by_side(a, flags[0]), flags_by_side(b, flags[1])
    assert fa == {"S": STREET, "E": PARTY, "N": 0, "W": 0}
    assert fb == {"S": STREET, "W": PARTY, "N": 0, "E": 0}
    assert neigh[0] == {1} and neigh[1] == {0}


def test_flags_follow_the_given_vertex_order():
    a, b = box(0, 0, 20, 12), box(20, 0, 40, 12)
    ring = oriented_rings(a)[0]
    rolled = np.roll(ring, 2, axis=0)                       # same polygon, different start vertex
    it = [{"rings": [rolled], "g": a, "h": 20.0, "mh": 0.0, "top": 20.0, "grp": 0}, item(b, 20.0, 1)]
    flags, _ = compute_wall_flags(it, it, [LineString([(-50, -10), (90, -10)])], [], [0, 1], log=lambda *x: None)
    for k in range(4):
        (x0, y0), (x1, y1) = rolled[k], rolled[(k + 1) % 4]
        want = STREET if (y0 == 0 and y1 == 0) else (PARTY if (x0 == 20 and x1 == 20) else 0)
        assert flags[0][0][k] == want


def test_a_low_shed_does_not_blind_a_tall_wall():
    house, shed = box(0, 0, 20, 12), box(20, 0, 26, 12)
    flags, _ = run([(house, 20.0), (shed, 3.0)])
    assert flags_by_side(house, flags[0])["E"] == 0         # 3 m of 20 m covered: still a visible wall
    assert flags_by_side(shed, flags[1])["W"] == PARTY      # the shed's own wall is fully hidden


def test_a_building_in_front_hides_the_street():
    front, back = box(0, 0, 30, 10), box(5, 20, 25, 30)
    street = LineString([(-50, -8), (80, -8)])
    flags, _ = run([(front, 18.0), (back, 18.0)], [street])
    assert flags_by_side(front, flags[0])["S"] == STREET
    assert flags_by_side(back, flags[1])["S"] == 0          # the front house is in the way
    low_front = box(0, 0, 30, 10)
    flags, _ = run([(low_front, 3.0), (back, 18.0)], [street])
    assert flags_by_side(back, flags[1])["S"] == STREET     # a kiosk does not hide a five-storey facade


def test_water_and_squares_count_as_street_space():
    house = box(0, 0, 20, 12)
    river = box(-100, 30, 100, 80)                          # north of the house, within reach
    flags, _ = run([(house, 15.0)], opens=[river])
    assert flags_by_side(house, flags[0]) == {"S": 0, "E": 0, "N": STREET, "W": 0}


def test_streets_out_of_reach_do_not_count():
    house = box(0, 0, 20, 12)
    far = LineString([(-50, -100), (90, -100)])             # 100 m away: beyond RAY_LENGTH
    flags, _ = run([(house, 15.0)], [far])
    assert flags_by_side(house, flags[0])["S"] == 0


def test_courtyard_ring_gets_its_own_flag_list():
    from shapely.geometry import Polygon
    block = Polygon(box(0, 0, 40, 40).exterior.coords, [box(10, 10, 30, 30).exterior.coords])
    street = LineString([(-50, -10), (90, -10)])
    flags, _ = run([(block, 20.0)], [street])
    assert len(flags[0]) == 2 and len(flags[0][0]) == 4 and len(flags[0][1]) == 4
    assert flags[0][1] == [0, 0, 0, 0]                      # courtyard walls see no street
    assert flags[0][0].count(STREET) == 1
