"""Per-edge wall flags: PARTY (blind wall against a neighbour) and STREET (decorated front).

`compute_wall_flags` works on a list of *items* (volumes whose edges get flags) against a list of *obstacles*
(volumes that can adjoin or hide a wall) and the street space (street centre lines, water, squares, parks).

PARTY  - sample points pushed 0.3 m out of the edge fall inside another volume that covers a good part of the
         wall's height.
STREET - a ray cast from the edge reaches street space before it hits a volume tall enough to hide the wall.
Unflagged edges face courtyards.
"""
from __future__ import annotations

import math

import numpy as np
import shapely
from shapely.geometry import Polygon

PARTY = 1
STREET = 2
PASSAGE = 4

PARTY_OFFSET = 0.3      # m, how far outside the edge the party test looks
RAY_START = 0.25
RAY_LENGTH = 60.0       # m, how far a facade "sees" a street
SAMPLE_STEP = 5.0       # m between samples along an edge
MAX_SAMPLES = 6


def oriented_rings(poly: Polygon) -> list[np.ndarray]:
    """Rings as (N, 2) arrays without the closing vertex: outer counter-clockwise, holes clockwise."""
    p = shapely.geometry.polygon.orient(poly, 1.0)
    return [np.asarray(r.coords)[:-1, :2] for r in [p.exterior, *p.interiors]]


def edge_samples(rings: list[np.ndarray]):
    """Sample points and outward normals for every edge.

    Returns (edge_ring, edge_index, points (M, 2), normals (M, 2), edge_of_sample (M,), n_edges_per_ring).
    With outer rings counter-clockwise and holes clockwise the outward normal is always to the right.
    """
    pts, nrm, owner = [], [], []
    counts = []
    e = 0
    for ring in rings:
        n = len(ring)
        counts.append(n)
        nxt = np.roll(ring, -1, axis=0)
        d = nxt - ring
        ln = np.hypot(d[:, 0], d[:, 1])
        for k in range(n):
            L = ln[k]
            if L < 1e-6:
                e += 1
                continue
            nx, ny = d[k, 1] / L, -d[k, 0] / L
            m = int(min(MAX_SAMPLES, max(1, math.ceil(L / SAMPLE_STEP))))
            for q in range(m):
                t = (q + 0.5) / m
                pts.append((ring[k, 0] + d[k, 0] * t, ring[k, 1] + d[k, 1] * t))
                nrm.append((nx, ny))
                owner.append(e)
            e += 1
    return np.array(pts).reshape(-1, 2), np.array(nrm).reshape(-1, 2), np.array(owner, dtype=np.int64), counts


def compute_wall_flags(items: list[dict], obstacles: list[dict], street_lines: list, open_polys: list,
                       item_obstacle: list[int] | None = None, log=print) -> tuple[list[list[list[int]]], list[set[int]]]:
    """Wall flags for every item.

    items: dicts with "rings" (list of (N, 2) arrays in the exact vertex order of the baked rings: outer
    counter-clockwise, holes clockwise, not closed), "h", "mh", "top" (top of the walls = h - rh) and "grp"
    (volumes of one building share a group: they hide each other's walls only when nearly as tall).
    obstacles: dicts with "g" (Polygon), "h", "mh", "grp".
    item_obstacle[i]: index of item i in `obstacles` (or -1), so a volume never blocks itself.
    street_lines: LineStrings of street centre lines; open_polys: water, squares, parks (Polygons).
    Returns (flags, neighbours): flags[i] = one list per ring, one int per edge; neighbours[i] = obstacle indices
    the item shares a party wall with.
    """
    n_items = len(items)
    if item_obstacle is None:
        item_obstacle = [-1] * n_items
    rings_all = [it["rings"] for it in items]
    P, N, E, I = [], [], [], []           # sample points, normals, edge id (global), item id
    edge_base = []
    edge_count = 0
    ring_counts = []
    for i, rings in enumerate(rings_all):
        pts, nrm, owner, counts = edge_samples(rings)
        edge_base.append(edge_count)
        ring_counts.append(counts)
        if len(pts):
            P.append(pts)
            N.append(nrm)
            E.append(owner + edge_count)
            I.append(np.full(len(pts), i, dtype=np.int64))
        edge_count += sum(counts)
    flags = np.zeros(edge_count, dtype=np.int8)
    neighbours: list[set[int]] = [set() for _ in range(n_items)]
    if not P:
        return _split(flags, edge_base, ring_counts), neighbours
    P = np.vstack(P)
    N = np.vstack(N)
    E = np.concatenate(E)
    I = np.concatenate(I)
    n_samples = np.bincount(E, minlength=edge_count).astype(float)

    o_geoms = np.array([o["g"] for o in obstacles], dtype=object)
    o_h = np.array([o["h"] for o in obstacles], dtype=float)
    o_mh = np.array([o["mh"] for o in obstacles], dtype=float)
    o_grp = np.array([o["grp"] for o in obstacles], dtype=np.int64)
    i_mh = np.array([it["mh"] for it in items], dtype=float)
    i_top = np.array([max(it["top"], it["mh"] + 0.5) for it in items], dtype=float)
    i_grp = np.array([it["grp"] for it in items], dtype=np.int64)
    i_self = np.array(item_obstacle, dtype=np.int64)
    tree = shapely.STRtree(o_geoms) if len(o_geoms) else None

    # ---------------------------------------------------------------- PARTY
    if tree is not None:
        probe = shapely.points(P + N * PARTY_OFFSET)
        si, oi = tree.query(probe, predicate="intersects")
        it = I[si]
        keep = oi != i_self[it]
        wall = i_top[it] - i_mh[it]
        cover = o_h[oi] - i_mh[it]                           # how much of the wall the neighbour hides
        same = o_grp[oi] == i_grp[it]
        need = np.where(same, 0.7, 0.35) * wall
        keep &= (cover >= need) & (o_mh[oi] < i_top[it] - 0.3)
        si, oi = si[keep], oi[keep]
        hit = np.zeros(len(P), dtype=bool)
        hit[si] = True
        party_hits = np.bincount(E[hit], minlength=edge_count)
        is_party = party_hits >= 0.5 * np.maximum(n_samples, 1)
        is_party &= n_samples > 0
        flags[is_party] |= PARTY
        for s, o in zip(si, oi):
            if is_party[E[s]]:
                neighbours[I[s]].add(int(o))
    else:
        is_party = np.zeros(edge_count, dtype=bool)

    # ---------------------------------------------------------------- STREET
    free = ~is_party[E]
    idx = np.nonzero(free)[0]
    if len(idx) and (street_lines or open_polys):
        start = P[idx] + N[idx] * RAY_START
        end = P[idx] + N[idx] * RAY_LENGTH
        rays = shapely.linestrings(np.stack([start, end], axis=1))
        start_pts = shapely.points(start)
        inf = np.full(len(idx), np.inf)
        d_block = inf.copy()
        if tree is not None:
            ri, oi = tree.query(rays, predicate="intersects")
            it = I[idx[ri]]
            wall = i_top[it] - i_mh[it]
            keep = (oi != i_self[it]) | True                  # a concave building does hide its own inner walls
            keep &= (o_h[oi] - i_mh[it] >= 0.5 * wall) & (o_mh[oi] < i_top[it] - 0.3)
            ri, oi = ri[keep], oi[keep]
            for a in range(0, len(ri), 400000):
                r, o = ri[a:a + 400000], oi[a:a + 400000]
                inter = shapely.intersection(rays[r], o_geoms[o])
                d = shapely.distance(start_pts[r], inter)
                d = np.where(np.isnan(d), np.inf, d)
                np.minimum.at(d_block, r, d)
        d_street = inf.copy()
        if street_lines:
            ltree = shapely.STRtree(street_lines)
            larr = np.array(street_lines, dtype=object)
            ri, li = ltree.query(rays, predicate="intersects")
            for a in range(0, len(ri), 400000):
                r, l = ri[a:a + 400000], li[a:a + 400000]
                inter = shapely.intersection(rays[r], larr[l])
                d = shapely.distance(start_pts[r], inter)
                d = np.where(np.isnan(d), np.inf, d)
                np.minimum.at(d_street, r, d)
        if open_polys:
            ptree = shapely.STRtree(open_polys)
            parr = np.array(open_polys, dtype=object)
            ri, pi = ptree.query(rays, predicate="intersects")
            for a in range(0, len(ri), 400000):
                r, p = ri[a:a + 400000], pi[a:a + 400000]
                inter = shapely.intersection(rays[r], parr[p])
                d = shapely.distance(start_pts[r], inter)
                d = np.where(np.isnan(d), np.inf, d)
                np.minimum.at(d_street, r, d)
        sees = d_street < d_block
        street_hits = np.bincount(E[idx[sees]], minlength=edge_count)
        is_street = (street_hits >= 0.5 * np.maximum(n_samples, 1)) & (n_samples > 0) & ~is_party
        flags[is_street] |= STREET
    return _split(flags, edge_base, ring_counts), neighbours


def _split(flags: np.ndarray, edge_base: list[int], ring_counts: list[list[int]]) -> list[list[list[int]]]:
    out = []
    for base, counts in zip(edge_base, ring_counts):
        rings = []
        k = base
        for c in counts:
            rings.append([int(v) for v in flags[k:k + c]])
            k += c
        out.append(rings)
    return out
