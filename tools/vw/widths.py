"""Carriageway widths that agree with the pavements mapped beside them.

Most streets of the extract have no `width`; `roads.resolve_way` guesses it from the number of lanes and a kerb-side
allowance per class. On the narrow streets of the islands and of the new districts the guess is a metre or two too
wide, and the pavements mapped at their true place come to lie inside the carriageway, where cars are parked. The
mapped pavement is the better witness: the guessed kerb is moved in to the edge of the footway that runs along it.
"""
from __future__ import annotations

import math

#: ways that run beside a carriageway behind its kerb
_BESIDE = {"footway", "path", "cycleway", "pedestrian"}
#: classes whose guessed width is fitted
_FIT = {"trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "road"}
#: a fitted carriageway keeps at least this much for every lane, metres (buses run on the first three)...
LANE_MIN = {"trunk": 3.2, "primary": 3.0, "secondary": 2.9, "tertiary": 2.75}
LANE_MIN_REST = 2.6
#: ... and this much as a whole: the way a fire engine needs
WIDTH_MIN = 3.5
#: half of what a pavement of unknown width takes at the kerb, metres (a narrow one: the guess is not to be shrunk
#: by the width drawn for the footway, only by the way people were seen to walk)
FOOT_HALF = 0.9
#: sampling step along a street, metres
STEP = 6.0
#: the pavement counts where it runs along at least this share of the street (and this many samples)
COVER = 0.3
COVER_N = 3
#: "along": the cosine of the angle between the two
ALONG = 0.96
#: the share of samples that may still lie nearer than the fitted kerb (a footway that cuts a corner)
CUT = 0.2
#: a piece of a street this much narrower than the street as a whole keeps the width of the street, metres
EVEN = 0.4
_CELL = 16.0


def _foot_grid(segs) -> dict:
    grid: dict = {}
    for s in segs:
        if s.fam != "foot" or s.tunnel or s.passage or s.r["k"] not in _BESIDE or s.tags.get("footway") == "crossing":
            continue
        half = min(FOOT_HALF, s.hw)
        for (x0, y0), (x1, y1) in zip(s.pts, s.pts[1:]):
            dx, dy = x1 - x0, y1 - y0
            ln = math.hypot(dx, dy)
            if ln < 0.5:
                continue
            rec = (x0, y0, dx / ln, dy / ln, ln, half, s.layer, s.bridge)
            n = int(ln // _CELL) + 1
            seen = set()
            for k in range(n + 1):
                t = ln * k / n
                c = (int((x0 + dx / ln * t) // _CELL), int((y0 + dy / ln * t) // _CELL))
                if c not in seen:
                    seen.add(c)
                    grid.setdefault(c, []).append(rec)
    return grid


def kerb_room(seg, grid: dict) -> list[float | None]:
    """[left, right]: metres from the axis of `seg` to the kerb the pavements mapped along it leave, None: no pavement."""
    near: list[list[float]] = [[], []]
    total = 0
    reach = seg.hw + FOOT_HALF
    for k in range(len(seg.pts) - 1):
        (x0, y0), (x1, y1) = seg.pts[k], seg.pts[k + 1]
        dx, dy = x1 - x0, y1 - y0
        ln = math.hypot(dx, dy)
        if ln < 0.5:
            continue
        dx, dy = dx / ln, dy / ln
        n = max(1, int(round(ln / STEP)))
        for i in range(n):
            t = ln * (i + 0.5) / n
            px, py = x0 + dx * t, y0 + dy * t
            total += 1
            best = [None, None]
            cx, cy = int(px // _CELL), int(py // _CELL)
            for ax in (cx - 1, cx, cx + 1):
                for ay in (cy - 1, cy, cy + 1):
                    for fx, fy, ux, uy, fl, half, layer, bridge in grid.get((ax, ay), ()):
                        if abs(ux * dx + uy * dy) < ALONG or layer != seg.layer or bridge != seg.bridge:
                            continue
                        # where the normal of the street meets the footway
                        q = (px - fx) * ux + (py - fy) * uy
                        if q < -0.5 or q > fl + 0.5:
                            continue
                        d = (fx + ux * q - px) * -dy + (fy + uy * q - py) * dx  # to the left of the street
                        side = 0 if d > 0 else 1
                        d = abs(d)
                        if d > reach + 2.0:
                            continue
                        room = d - half
                        if best[side] is None or room < best[side]:
                            best[side] = room
            for side in (0, 1):
                if best[side] is not None:
                    near[side].append(best[side])
    out: list[float | None] = []
    for side in (0, 1):
        v = sorted(near[side])
        out.append(v[min(len(v) - 1, int(len(v) * CUT))] if len(v) >= COVER_N and len(v) >= COVER * total else None)
    return out


def least_width(seg) -> float:
    """The narrowest carriageway a street of this class with its lanes is given, metres."""
    return max(WIDTH_MIN, LANE_MIN.get(seg.r["k"], LANE_MIN_REST) * max(1, seg.r["ln"]))


def fit_widths(segs: list) -> int:
    """Narrow the guessed carriageways of `segs` (`roads.load_network`) in place. Returns how many were narrowed.

    Only a width that was guessed is touched (`Seg.r["guess"]`), and not on a bridge, whose deck is built around its
    ways; it only gets smaller, and never less than `least_width`. Pieces of one street (name, class, lanes) get one
    width where their pavements allow it, and the pieces with no pavement mapped follow the others when those are half
    of the street or more: the kerb does not jump from way to way.
    """
    todo = [s for s in segs if s.fam == "road" and s.r.get("guess") and s.r["k"] in _FIT
            and not s.tunnel and not s.passage and not s.bridge]
    if not todo:
        return 0
    grid = _foot_grid(segs)
    if not grid:
        return 0
    streets: dict = {}
    for s in todo:
        room = [v for v in kerb_room(s, grid) if v is not None]
        w = min(s.r["w"], max(2.0 * min(room), least_width(s))) if room else None
        key = (s.r.get("n") or s.id, s.r["k"], s.r["ln"], s.r["ow"] != 0)
        streets.setdefault(key, []).append((s, w))
    n = 0
    for pieces in streets.values():
        seen = sorted((w, s.length) for s, w in pieces if w is not None)
        known = sum(ln for _, ln in seen)
        if known <= 0:
            continue
        run = 0.0
        common = seen[-1][0]
        for w, ln in seen:
            run += ln
            if run >= 0.5 * known:
                common = w
                break
        most = known >= 0.5 * sum(s.length for s, _ in pieces)
        for s, w in pieces:
            if w is None:
                if not most:
                    continue
                w = common
            elif w >= common - EVEN:
                w = common
            if w >= s.r["w"] - 0.1:
                continue
            s.r["w"] = round(w, 1)
            s.hw = s.r["w"] / 2.0
            n += 1
    return n
