#!/usr/bin/env python3
"""Render a PNG map of any window of a baked city, straight from the chunk files.

    .venv/bin/python -I tools/preview.py cities/spb --landmark winter-palace --size 700 -o .shots/pipeline/palace.png
    .venv/bin/python -I tools/preview.py cities/spb --center 59.9342,30.3245 --size 600,400 --scale 3 --mode flags
    .venv/bin/python -I tools/preview.py cities/spb --en=-200,150 --size 500 --mode roofs --labels
    .venv/bin/python -I tools/preview.py cities/spb --all -o .shots/pipeline/city.png

Modes: `map` (buildings coloured by height), `flags` (wall flags: red PARTY, green STREET, blue PASSAGE, grey
courtyard; magenta = mouths `ao` of carved passages; the upper halves of carved buildings are not drawn), `roofs` (by roof shape), `era` (by era class), `style` (by `ar`), `colors` (tagged wall colours).
`--mark lamp` (or tree, crossing, ...) draws one kind of prop large: mapped blue, synthesised magenta.
`--nav` draws nav.vwz over the map: drivable edges dark (one-way with an arrow head, closed to cars dashed red),
foot edges green, lines to walk along the sides of streets orange, tram violet, rail black, water centre lines
blue; nodes: signals red, crossings yellow, border nodes white. `--route REF` adds the routes with that ref in
magenta with their stops (implies --nav).
North is up. Reads only baked data (`public/data/<id>` or `--data DIR`), never the build cache.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from PIL import Image, ImageDraw, ImageFont     # noqa: E402

from vw.chunks import read_vwz                  # noqa: E402
from vw.config import load_city                 # noqa: E402

LAND = (232, 228, 218)
WATER = (156, 192, 222)
WATER_KIND = {"river": (150, 188, 222), "canal": (140, 180, 214), "sea": (136, 176, 214), "pond": (160, 200, 226),
              "lake": (160, 200, 226)}
ROAD = {"asphalt": (120, 122, 128), "sett": (150, 134, 118), "paving_stones": (176, 170, 160),
        "concrete": (160, 160, 158), "gravel": (190, 176, 150), "ground": (170, 150, 120), "wood": (170, 130, 90),
        "metal": (130, 140, 150)}
AREA = {"grass": (190, 220, 160), "park": (200, 226, 176), "garden": (184, 218, 160), "forest": (150, 196, 140),
        "scrub": (176, 206, 150), "flowerbed": (232, 170, 200), "sand": (236, 220, 170), "pitch": (140, 200, 150),
        "playground": (240, 200, 150), "parking": (200, 200, 206), "pedestrian": (222, 212, 196),
        "footway": (240, 234, 222), "steps": (214, 190, 170), "platform": (196, 190, 186), "pier": (206, 196, 180),
        "railway": (188, 180, 172), "cemetery": (176, 204, 170), "construction": (214, 200, 170),
        "industrial": (220, 212, 214)}
BRIDGE = {"road": (238, 150, 60), "foot": (246, 190, 110), "rail": (190, 120, 90)}
PROP = {"tree": (40, 140, 50), "lamp": (250, 220, 40), "signal": (230, 40, 40), "crossing": (255, 255, 255),
        "bench": (130, 80, 40), "bin": (90, 90, 90), "bollard": (60, 60, 60), "stop": (30, 90, 220),
        "subway": (200, 30, 160), "fountain": (40, 160, 230), "memorial": (120, 60, 160), "artwork": (160, 90, 190),
        "gate": (20, 20, 20), "liftgate": (200, 80, 20)}
ROOF = {"flat": (200, 200, 200), "hipped": (214, 130, 90), "gabled": (224, 170, 90), "mansard": (160, 110, 170),
        "dome": (60, 150, 200), "onion": (240, 200, 40), "pyramidal": (130, 190, 120), "cone": (90, 170, 150),
        "round": (120, 160, 220), "skillion": (190, 190, 120), "half-hipped": (220, 150, 120),
        "gambrel": (180, 130, 150), "saltbox": (200, 160, 130)}
ERA = {"historic": (226, 190, 120), "soviet": (170, 180, 190), "modern": (130, 200, 220)}
STYLE = {"petrine_baroque": (220, 90, 90), "baroque": (120, 200, 210), "classicism": (240, 214, 120),
         "eclectic": (226, 170, 120), "brick_style": (180, 80, 60), "art_nouveau": (130, 190, 140),
         "neoclassical_revival": (200, 200, 150), "constructivism": (150, 150, 160), "stalinist": (200, 160, 110),
         "khrushchev": (200, 200, 190), "soviet_modernism": (170, 190, 210), "contemporary": (110, 180, 230),
         "industrial": (150, 110, 100), "utility": (160, 160, 160)}
FLAG = {0: (150, 150, 150), 1: (230, 30, 30), 2: (20, 170, 40), 3: (220, 160, 0), 4: (30, 60, 230)}


def height_colour(h: float) -> tuple[int, int, int]:
    """Pale yellow (low) -> orange -> dark red -> purple (60 m and more)."""
    stops = [(0, (252, 244, 200)), (8, (250, 216, 140)), (16, (240, 170, 100)), (24, (220, 112, 80)),
             (32, (176, 60, 80)), (45, (120, 40, 110)), (70, (60, 30, 110)), (140, (20, 20, 60))]
    for (h0, c0), (h1, c1) in zip(stops, stops[1:]):
        if h <= h1:
            t = max(0.0, (h - h0) / (h1 - h0))
            return tuple(int(round(a + (b - a) * t)) for a, b in zip(c0, c1))
    return stops[-1][1]


def hex_colour(s: str) -> tuple[int, int, int]:
    return (int(s[1:3], 16), int(s[3:5], 16), int(s[5:7], 16))


class Canvas:
    def __init__(self, min_e, min_n, max_e, max_n, scale, ss=2):
        self.min_e, self.max_n = min_e, max_n
        self.scale = scale * ss
        self.ss = ss
        self.w = max(1, int(round((max_e - min_e) * self.scale)))
        self.h = max(1, int(round((max_n - min_n) * self.scale)))
        self.img = Image.new("RGB", (self.w, self.h), (255, 255, 255))
        self.draw = ImageDraw.Draw(self.img)

    def pt(self, e, n):
        return ((e - self.min_e) * self.scale, (self.max_n - n) * self.scale)

    def ring(self, flat, ox, oy):
        s = self.scale
        return [((ox + flat[k] * 0.01 - self.min_e) * s, (self.max_n - oy - flat[k + 1] * 0.01) * s)
                for k in range(0, len(flat), 2)]

    def polygons(self, items):
        """items: [(rings, ox, oy, colour)], drawn large to small so nested polygons survive hole punching."""
        def bbox_area(it):
            r = it[0][0]
            return (max(r[0::2]) - min(r[0::2])) * (max(r[1::2]) - min(r[1::2]))
        for rings, ox, oy, col in sorted(items, key=bbox_area, reverse=True):
            if len(rings) == 1:
                self.draw.polygon(self.ring(rings[0], ox, oy), fill=col)
                continue
            pts = [self.ring(r, ox, oy) for r in rings]
            xs = [p[0] for p in pts[0]]
            ys = [p[1] for p in pts[0]]
            x0, y0 = int(math.floor(min(xs))), int(math.floor(min(ys)))
            x1, y1 = int(math.ceil(max(xs))) + 1, int(math.ceil(max(ys))) + 1
            x0c, y0c, x1c, y1c = max(0, x0), max(0, y0), min(self.w, x1), min(self.h, y1)
            if x1c <= x0c or y1c <= y0c:
                continue
            mask = Image.new("L", (x1c - x0c, y1c - y0c), 0)
            md = ImageDraw.Draw(mask)
            md.polygon([(x - x0c, y - y0c) for x, y in pts[0]], fill=255)
            for hole in pts[1:]:
                md.polygon([(x - x0c, y - y0c) for x, y in hole], fill=0)
            self.img.paste(col, (x0c, y0c), mask)

    def outline(self, rings, ox, oy, col, width=1):
        for r in rings:
            p = self.ring(r, ox, oy)
            self.draw.line(p + [p[0]], fill=col, width=max(1, int(width * self.ss)))

    def line(self, flat, ox, oy, col, width=1.0):
        p = self.ring(flat, ox, oy)
        self.draw.line(p, fill=col, width=max(1, int(round(width * self.ss))))

    def dot(self, e, n, r_px, col, outline=None):
        x, y = self.pt(e, n)
        r = r_px * self.ss
        self.draw.ellipse((x - r, y - r, x + r, y + r), fill=col, outline=outline)

    def finish(self) -> Image.Image:
        if self.ss == 1:
            return self.img
        return self.img.resize((self.w // self.ss, self.h // self.ss), Image.LANCZOS)


def load_tiles(data_dir: Path, manifest: dict, window) -> dict:
    T, C = manifest["tileSize"], manifest["chunkTiles"]
    min_e, min_n, max_e, max_n = window
    i0, i1 = math.floor(min_e / T), math.floor(max_e / T)
    j0, j1 = math.floor(min_n / T), math.floor(max_n / T)
    listed = set(manifest["chunks"])
    tiles = {}
    for ci in range(math.floor(i0 / C), math.floor(i1 / C) + 1):
        for cj in range(math.floor(j0 / C), math.floor(j1 / C) + 1):
            key = f"{ci}_{cj}"
            if key not in listed:
                continue
            chunk = read_vwz(data_dir / "chunks" / f"{key}.vwz")
            for t in chunk["tiles"].values():
                if i0 <= t["i"] <= i1 and j0 <= t["j"] <= j1:
                    tiles[(t["i"], t["j"])] = t
    return tiles


def render(data_dir: Path, window, scale: float, mode: str = "map", labels: bool = False, props: bool = True,
           ways: bool = False, grid: bool = False, pois: bool = False, mark: str | None = None,
           nav: bool = False, route: str | None = None) -> Image.Image:
    with open(data_dir / "manifest.json", encoding="utf-8") as f:
        manifest = json.load(f)
    T = manifest["tileSize"]
    tiles = load_tiles(data_dir, manifest, window)
    cv = Canvas(*window, scale)
    order = sorted(tiles)

    def each(field):
        for (i, j) in order:
            for o in tiles[(i, j)].get(field, ()):
                yield o, i * T, j * T

    cv.polygons([(p, ox, oy, LAND) for p, ox, oy in each("land")])
    cv.polygons([(a["p"], ox, oy, AREA.get(a["k"], (255, 0, 255))) for a, ox, oy in each("areas")])
    cv.polygons([(r["p"], ox, oy, ROAD.get(r["s"], (255, 0, 255))) for r, ox, oy in each("roads")])
    cv.polygons([(w["p"], ox, oy, WATER_KIND.get(w["k"], WATER)) for w, ox, oy in each("water")])
    cv.polygons([(b["p"], ox, oy, BRIDGE.get(b["k"], (255, 0, 255))) for b, ox, oy in each("bridges")])
    for b, ox, oy in each("bridges"):
        cv.outline(b["p"], ox, oy, (120, 60, 20), 0.5)
    for r, ox, oy in each("rails"):
        cv.line(r["pl"], ox, oy, (70, 50, 110) if r["k"] == "tram" else (40, 40, 40), 0.75)
    if ways:
        for w, ox, oy in each("ways"):
            col = (255, 255, 255) if w["k"] not in ("footway", "path", "steps", "cycleway", "pedestrian") else (200, 120, 60)
            cv.line(w["pl"], ox, oy, (30, 60, 200) if w.get("br") is not None else ((0, 0, 0) if w.get("tn") else col), 0.5)

    def building_colour(b):
        if mode == "roofs":
            return ROOF.get(b["rs"], (255, 0, 255))
        if mode == "era":
            return ERA.get(b["era"], (255, 0, 255))
        if mode == "style":
            return STYLE.get(b.get("ar"), (236, 236, 236))
        if mode == "colors":
            return hex_colour(b["c"]) if "c" in b else (236, 236, 236)
        if mode == "flags":
            return (244, 240, 232)
        return height_colour(b["h"])

    # buildings replaced by parts are drawn as a faint outline; the parts carry the look
    solid = [(b, ox, oy) for b, ox, oy in each("buildings") if not b.get("hp")]
    parts = sorted(each("parts"), key=lambda t: (t[0].get("mh", 0), t[0]["h"]))
    cv.polygons([(b["p"], ox, oy, building_colour(b)) for b, ox, oy in solid])
    for b, ox, oy in solid:
        cv.outline(b["p"], ox, oy, (90, 70, 60), 0.5)
    if mode == "flags":                                  # the upper halves of carved buildings would hide the passages
        parts = [t for t in parts if t[0].get("tn") != 2]
    for b, ox, oy in parts:                              # low parts first, towers on top
        cv.polygons([(b["p"], ox, oy, building_colour(b))])
        cv.outline(b["p"], ox, oy, (70, 50, 90), 0.5)
    for b, ox, oy in each("buildings"):
        if b.get("hp"):
            cv.outline(b["p"], ox, oy, (20, 20, 20), 0.5)
    if mode == "flags":
        for b, ox, oy in each("buildings"):              # mouths of carved passages on the outline: magenta
            for ri, k, c0, c1, _ in b.get("ao", ()):
                ring = b["p"][ri]
                n = len(ring) // 2
                ax, ay, bx, by = ring[2 * k], ring[2 * k + 1], ring[(2 * k + 2) % (2 * n)], ring[(2 * k + 3) % (2 * n)]
                ln = math.hypot(bx - ax, by - ay) or 1.0
                pa = cv.pt(ox + (ax + (bx - ax) * c0 / ln) * 0.01, oy + (ay + (by - ay) * c0 / ln) * 0.01)
                pb = cv.pt(ox + (ax + (bx - ax) * c1 / ln) * 0.01, oy + (ay + (by - ay) * c1 / ln) * 0.01)
                cv.draw.line([pa, pb], fill=(230, 0, 230), width=max(1, int(3 * cv.ss)))
        for field in ("buildings", "parts"):
            for b, ox, oy in each(field):
                if (field == "buildings" and b.get("hp")) or b.get("tn") == 2:
                    continue
                wf = b.get("wf")
                for ri, ring in enumerate(b["p"]):
                    pts = cv.ring(ring, ox, oy)
                    n = len(pts)
                    for k in range(n):
                        f = wf[ri][k] if wf else 0
                        col = FLAG[4] if f & 4 else FLAG.get(f & 3, FLAG[0])
                        cv.draw.line([pts[k], pts[(k + 1) % n]], fill=col, width=max(1, int((2 if f else 1) * cv.ss)))
    for b, ox, oy in each("barriers"):
        cv.line(b["pl"], ox, oy, (40, 120, 60) if b["k"] == "hedge" else ((0, 120, 160) if b.get("wt") else (110, 80, 60)), 0.5)
    if mark:
        # one kind of prop, large: mapped ones blue, synthesised ones (g: 1) magenta, with a tick along `d`
        for p, ox, oy in each("props"):
            if p["k"] != mark:
                continue
            e, n = ox + p["x"] * 0.01, oy + p["y"] * 0.01
            col = (220, 0, 200) if p.get("g") else (20, 80, 230)
            if "d" in p:
                a = math.radians(p["d"])
                x0, y0 = cv.pt(e, n)
                x1, y1 = cv.pt(e + 4.0 * math.sin(a), n + 4.0 * math.cos(a))
                cv.draw.line([(x0, y0), (x1, y1)], fill=col, width=max(1, cv.ss))
            cv.dot(e, n, 3.0, col, outline=(255, 255, 255) if p.get("m") != "wall" else (0, 0, 0))
    elif props:
        for p, ox, oy in each("props"):
            e, n = ox + p["x"] * 0.01, oy + p["y"] * 0.01
            k = p["k"]
            if k == "tree":
                r = max(1.0, p.get("cr", 2.5) * scale * 0.7)
                cv.dot(e, n, r, (70, 160, 80) if p.get("lt") != "n" else (30, 110, 70))
            elif k == "fountain":
                cv.dot(e, n, max(1.5, p.get("r", 2.5) * scale), PROP[k], outline=(255, 255, 255))
            elif k in PROP:
                cv.dot(e, n, 1.6 if k in ("lamp", "signal", "stop", "subway", "memorial", "artwork") else 1.0, PROP[k],
                       outline=(0, 0, 0) if k in ("lamp", "signal", "stop", "subway") else None)
            else:
                cv.dot(e, n, 0.9, (90, 90, 90))
        for b, ox, oy in each("buildings"):
            for en in b.get("en", ()):
                cv.dot(ox + en[0] * 0.01, oy + en[1] * 0.01, 0.9, (255, 255, 255), outline=(0, 0, 0))
    if pois:
        for p, ox, oy in each("pois"):
            cv.dot(ox + p["x"] * 0.01, oy + p["y"] * 0.01, 1.0, (230, 60, 160))
    if grid:
        min_e, min_n, max_e, max_n = window
        for i in range(math.floor(min_e / T), math.floor(max_e / T) + 2):
            cv.draw.line([cv.pt(i * T, min_n), cv.pt(i * T, max_n)], fill=(255, 0, 255), width=1)
        for j in range(math.floor(min_n / T), math.floor(max_n / T) + 2):
            cv.draw.line([cv.pt(min_e, j * T), cv.pt(max_e, j * T)], fill=(255, 0, 255), width=1)
    if nav or route:
        draw_nav(cv, read_vwz(data_dir / "nav.vwz"), window, route)
    img = cv.finish()
    if labels:
        d = ImageDraw.Draw(img)
        font = _font(11)

        def put(e, n, text, col=(0, 0, 0)):
            x, y = (e - window[0]) * scale, (window[3] - n) * scale
            if 0 <= x < img.width and 0 <= y < img.height:
                d.text((x, y), text, fill=col, font=font, anchor="mm", stroke_width=2, stroke_fill=(255, 255, 255))

        for field in ("buildings", "parts"):
            for b, ox, oy in each(field):
                if field == "buildings" and b.get("hp") and not b.get("n"):
                    continue
                r = b["p"][0]
                cx = ox + (min(r[0::2]) + max(r[0::2])) * 0.005
                cy = oy + (min(r[1::2]) + max(r[1::2])) * 0.005
                txt = f"{b['h']:g}" + (f"/{b['lv']}" if field == "buildings" else "")
                if b.get("n") and field == "buildings":
                    txt = b["n"][:28] + "\n" + txt
                if (max(r[0::2]) - min(r[0::2])) * 0.01 * scale > 26 or b.get("n"):
                    put(cx, cy, txt, (0, 0, 0) if field == "buildings" else (70, 0, 110))
        for b, ox, oy in each("bridges"):
            r = b["p"][0]
            put(ox + (min(r[0::2]) + max(r[0::2])) * 0.005, oy + (min(r[1::2]) + max(r[1::2])) * 0.005,
                f"{b.get('n', 'bridge')[:22]}\nrise {b['rise']:g}", (120, 40, 0))
    return img


def _graph_edges(g: dict, scale: float, window, pad: float = 50.0):
    """Yield (edge index, [(e, n)]) of the edges of a nav Graph that touch the window."""
    min_e, min_n, max_e, max_n = window
    nx, ny = g["nodes"]["x"], g["nodes"]["y"]
    ea, eb, pn, pl = g["edges"]["a"], g["edges"]["b"], g["edges"]["pn"], g["pl"]
    o = 0
    for k in range(len(ea)):
        x, y = nx[ea[k]], ny[ea[k]]
        pts = [(x / scale, y / scale)]
        for _ in range(pn[k]):
            x += pl[o]
            y += pl[o + 1]
            o += 2
            pts.append((x / scale, y / scale))
        pts.append((nx[eb[k]] / scale, ny[eb[k]] / scale))
        xs = [q[0] for q in pts]
        ys = [q[1] for q in pts]
        if max(xs) < min_e - pad or min(xs) > max_e + pad or max(ys) < min_n - pad or min(ys) > max_n + pad:
            continue
        yield k, pts


def _offset_line(pts, d):
    """The polyline shifted d metres to the left of its direction (simple per-vertex normals)."""
    out = []
    for k, (x, y) in enumerate(pts):
        ax, ay = pts[max(0, k - 1)]
        bx, by = pts[min(len(pts) - 1, k + 1)]
        ln = math.hypot(bx - ax, by - ay) or 1.0
        out.append((x - (by - ay) / ln * d, y + (bx - ax) / ln * d))
    return out


def draw_nav(cv: Canvas, nav: dict, window, route: str | None = None) -> None:
    sc = nav["scale"]
    ss = cv.ss

    def line(pts, col, width):
        cv.draw.line([cv.pt(x, y) for x, y in pts], fill=col, width=max(1, int(round(width * ss))))

    def dashed(pts, col, width, dash=3.0):
        for k in range(len(pts) - 1):
            (ax, ay), (bx, by) = pts[k], pts[k + 1]
            ln = math.hypot(bx - ax, by - ay)
            m = max(1, int(ln / dash))
            for q in range(0, m, 2):
                line([(ax + (bx - ax) * q / m, ay + (by - ay) * q / m),
                      (ax + (bx - ax) * (q + 1) / m, ay + (by - ay) * (q + 1) / m)], col, width)

    def arrow(pts, col):
        k = (len(pts) - 1) // 2
        (ax, ay), (bx, by) = pts[k], pts[k + 1]
        ln = math.hypot(bx - ax, by - ay)
        if ln * cv.scale / ss < 10:
            return
        ux, uy = (bx - ax) / ln, (by - ay) / ln
        mx, my = (ax + bx) / 2, (ay + by) / 2
        a = 5.0 / (cv.scale / ss)
        cv.draw.polygon([cv.pt(mx + ux * a, my + uy * a), cv.pt(mx - ux * a - uy * a * 0.7, my - uy * a + ux * a * 0.7),
                         cv.pt(mx - ux * a + uy * a * 0.7, my - uy * a - ux * a * 0.7)], fill=col)

    for k, pts in _graph_edges(nav["water"], sc, window):
        line(pts, (20, 80, 200), 1.5)
    S = nav["streets"]
    E = S["edges"]
    shown = {}
    for k, pts in _graph_edges(S, sc, window):
        shown[k] = pts
        f = E["f"][k]
        if E["lf"][k] or E["lb"][k]:
            col = (30, 30, 40) if not f & 16 else (190, 40, 40)
            if f & 16 and not f & 512:
                dashed(pts, col, 1.2)
            else:
                line(pts, (200, 120, 0) if f & 512 else col, 1.2)
            if bool(E["lf"][k]) != bool(E["lb"][k]):
                arrow(pts if E["lf"][k] else pts[::-1], col)
        else:
            line(pts, (0, 150, 60) if not f & 64 else (230, 200, 0), 1.0)
        for d in (E["sl"][k] / sc, -E["sr"][k] / sc):
            if d:
                line(_offset_line(pts, d), (255, 120, 0), 1.0)
    for k, pts in _graph_edges(nav["tram"], sc, window):
        line(pts, (150, 40, 200), 1.4)
        if nav["tram"]["edges"]["f"][k] & 1:
            arrow(pts, (150, 40, 200))
    for k, pts in _graph_edges(nav["rail"], sc, window):
        line(pts, (0, 0, 0), 1.6)
    nx, ny, nf = S["nodes"]["x"], S["nodes"]["y"], S["nodes"]["f"]
    min_e, min_n, max_e, max_n = window
    for k in range(len(nx)):
        f = nf[k]
        if not f:
            continue
        x, y = nx[k] / sc, ny[k] / sc
        if not (min_e <= x <= max_e and min_n <= y <= max_n):
            continue
        if f & 1:
            cv.dot(x, y, 3.0, (230, 20, 20), outline=(0, 0, 0))
        elif f & 8:
            cv.dot(x, y, 2.4, (255, 230, 0) if not f & 16 else (255, 140, 0), outline=(0, 0, 0))
        elif f & 32:
            cv.dot(x, y, 2.4, (255, 255, 255), outline=(0, 0, 0))
        elif f & (64 | 128):
            cv.dot(x, y, 2.0, (120, 200, 255), outline=(0, 0, 0))
    if route:
        for r in nav["routes"]:
            if r["ref"] != route:
                continue
            g = nav["tram"] if r["t"] == "tram" else S
            pts_of = dict(_graph_edges(g, sc, window))
            for run in r["runs"]:
                for ref in run:
                    pts = pts_of.get(abs(ref) - 1)
                    if pts:
                        line(pts, (240, 0, 200), 2.4)
                        arrow(pts if ref > 0 else pts[::-1], (120, 0, 100))
            for st in r["stops"]:
                x, y = st[4] / sc, st[5] / sc
                if min_e <= x <= max_e and min_n <= y <= max_n:
                    px, py = cv.pt(x, y)
                    q = 4 * ss
                    cv.draw.rectangle((px - q, py - q, px + q, py + q), fill=(255, 255, 255), outline=(240, 0, 200), width=ss)


def _font(size):
    for path in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("city", help="city directory, e.g. cities/spb")
    ap.add_argument("--data", help="baked data directory (default: public/data/<id>)")
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--center", help="lat,lon of the window centre")
    g.add_argument("--en", help="e,n (planar metres) of the window centre")
    g.add_argument("--landmark", help="id of a landmark from city.json")
    g.add_argument("--all", action="store_true", help="the whole baked area")
    ap.add_argument("--size", default="600", help="window size in metres: S or W,H (default 600)")
    ap.add_argument("--scale", type=float, help="pixels per metre (default: fit about 1600 px)")
    ap.add_argument("--mode", default="map", choices=["map", "flags", "roofs", "era", "style", "colors"])
    ap.add_argument("--labels", action="store_true", help="write height/levels, building and bridge names")
    ap.add_argument("--ways", action="store_true", help="draw way centre lines")
    ap.add_argument("--pois", action="store_true", help="draw POIs")
    ap.add_argument("--no-props", action="store_true")
    ap.add_argument("--mark", metavar="KIND", help="draw only props of this kind, large: mapped blue, synthesised "
                                                   "(g: 1) magenta, wall-mounted with a black rim, a tick along d")
    ap.add_argument("--nav", action="store_true", help="draw the navigation graphs of nav.vwz over the map")
    ap.add_argument("--route", metavar="REF", help="highlight the transit routes with this ref (implies --nav)")
    ap.add_argument("--grid", action="store_true", help="draw tile borders")
    ap.add_argument("-o", "--out", default="preview.png")
    args = ap.parse_args(argv)

    city = load_city(args.city, out_dir=args.data)
    data_dir = city.out_dir
    with open(data_dir / "manifest.json", encoding="utf-8") as f:
        manifest = json.load(f)
    T = manifest["tileSize"]
    if args.all:
        tr = manifest["tileRange"]
        window = (tr["iMin"] * T, tr["jMin"] * T, (tr["iMax"] + 1) * T, (tr["jMax"] + 1) * T)
    else:
        if args.landmark:
            lm = {l["id"]: l for l in manifest["landmarks"]}
            if args.landmark not in lm:
                raise SystemExit(f"unknown landmark; known: {', '.join(sorted(lm))}")
            ce, cn = lm[args.landmark]["e"], lm[args.landmark]["n"]
        elif args.en:
            ce, cn = (float(v) for v in args.en.split(","))
        elif args.center:
            lat, lon = (float(v) for v in args.center.split(","))
            ce, cn = city.proj.to_en(lon, lat)
        else:
            ce, cn = city.proj.to_en(manifest["spawn"]["lon"], manifest["spawn"]["lat"])
        size = [float(v) for v in args.size.split(",")]
        w, h = (size[0], size[0]) if len(size) == 1 else size
        window = (ce - w / 2, cn - h / 2, ce + w / 2, cn + h / 2)
    scale = args.scale or min(8.0, 1600.0 / max(window[2] - window[0], window[3] - window[1]))
    img = render(data_dir, window, scale, mode=args.mode, labels=args.labels, props=not args.no_props,
                 ways=args.ways, grid=args.grid, pois=args.pois, mark=args.mark, nav=args.nav, route=args.route)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out)
    print(f"{out}: {img.width}x{img.height} px, window e {window[0]:.0f}..{window[2]:.0f}, n {window[1]:.0f}..{window[3]:.0f}, "
          f"{scale:g} px/m, mode {args.mode}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
