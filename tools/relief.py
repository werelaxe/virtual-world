#!/usr/bin/env python3
"""The ground heights of Moscow: open sources in, `relief.vwz` out (docs/design/relief.md §3, docs/data-format.md).

Run once by hand; the bake does not call it. The result is committed as `public/data/msk/relief.vwz`.

    python -m venv .cache/relief/venv && .cache/relief/venv/bin/pip install rasterio scipy shapely numpy osmium
    .cache/relief/venv/bin/python -I tools/relief.py cities/msk --extract .cache/osm/moscow.osm.pbf all
    ... tools/relief.py cities/msk --work DIR --out relief.vwz water compose pack     # only the stages named
    ... tools/relief.py cities/msk check                                             # accuracy on held-back laser points

Stages, in order (`all` runs them; a stage whose output lies in the work folder is not run again without `--force`):

    fetch    the raw data: Copernicus GLO-30 (surface, water mask), GEDTM30 v1.2 (first guess of the ground), the EGM2008
             geoid, ICESat-2 ATL08 ground returns
    osm      one pass over the OSM extract: buildings, water, woods, open ground, roads, rails, walls -> osm-*.json.gz
    base     the rasters on the 10 m lattice of the work -> base.npz
    masks    how much of every 10 m cell is house, wood, water, road, bridge -> masks.npz
    ground   roofs, trees and cars taken off the surface model, fitted to the laser points and surveyed heights -> ground.npy
    water    the level of every pool, pond and stream -> water.npz
    compose  land and water together: walled and natural banks, ponds under their shore -> final.npz
    pack     the 25 m lattice in units of 2 cm, written as `relief.vwz`

Every stage is a process of its own, at most some 3 GB of memory. The same input gives the same file. The river pools, the lock steps of the canal and the
surveyed heights below are those of Moscow: another city needs its own tables. Sources, licences and accuracy: docs/design/relief.md §1, §3.
Everything read here is untrusted data and only ever parsed: run with `-I`.
"""
from __future__ import annotations

import argparse
import base64
import collections
import datetime
import gzip
import json
import math
import os
import resource
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import numpy as np

R = 6378137.0
# The lattice of the work, planar metres from the city origin: 10 m posts. The game gets every 25 m.
E0, E1, N0, N1 = -19000, 17000, -23500, 20800
CELL, STEP, UNIT = 10, 25, 0.02
MAX_RAW = 200 << 20                         # no raw file is bigger

COP = "https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N55_00_E037_00_DEM/"
SOURCES = {
    "dem.tif": COP + "Copernicus_DSM_COG_10_N55_00_E037_00_DEM.tif",
    "wbm.tif": COP + "AUXFILES/Copernicus_DSM_COG_10_N55_00_E037_00_WBM.tif",
}
# Read by window (cloud-optimised files of the whole world): box in degrees west, south, east, north.
WINDOWS = {
    "gedtm.tif": ("https://s3.opengeohub.org/global/dtm/v1.2/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v1.2.tif", (37.25, 55.48, 37.99, 55.99)),
    "geoid.tif": ("https://cdn.proj.org/us_nga_egm08_25.tif", (37.0, 55.3, 38.2, 56.2)),
}
ATL08 = "https://openaltimetry.earthdatacloud.nasa.gov/data/api/icesat2/atl08"
ATL08_BOX = "minx=37.36&miny=55.57&maxx=37.85&maxy=55.92"
# Passes with ground returns over the city: day, reference track.
ATL08_PASSES = [
    ("2019-04-04", "83"), ("2018-10-14", "243"), ("2019-01-13", "243"), ("2020-01-12", "243"), ("2020-04-12", "243"), ("2020-07-12", "243"),
    ("2018-11-06", "586"), ("2019-05-07", "586"), ("2018-11-12", "685"), ("2019-05-13", "685"), ("2019-08-12", "685"), ("2020-02-10", "685"),
] + [(str(datetime.date(2019, 3, 5) + datetime.timedelta(91 * c)), "1028") for c in range(-1, 8)]

# Heights surveyed or published (e, n, metres above sea level): benchmarks and survey points of OSM, the Kremlin hill.
SPOTS = [
    (-168, -386, 145), (-152, 6148, 161.146), (14554, 5834, 172), (-2392, -13938, 182.235), (-3694, -12890, 195.314), (-3571, -13196, 197.713),
    (-3914, -14013, 199.629), (-5031, -5295, 200), (-3616, -13949, 201.62), (-4014, -13957, 204.074), (-3848, -13866, 205.342), (-3415, -17479, 218.2),
    (-4779, -20942, 228), (-3396, -15619, 230.2), (-5685, -20447, 239), (-5722, -12018, 245), (-7323, -15179, 254.6),
]
# The Moskva is a staircase of pools: the dams along it (e, n) and the level above, between and below them.
RIVER, RIVER_SOURCE = "Москва", (-26726, -2312)
DAMS = [(-18797, 1796), (-9729, 984), (5947, -9062), (12641, -15267)]
POOLS = [126.5, 124.8, 120.0, 113.0, 111.5]
YAUZA = 120.0                               # the Yauza below its lock stands at the river's level


def log(*a):
    print(*a, flush=True)


class Frame:
    """Planar metres of the city: the projection of docs/data-format.md."""

    def __init__(self, city):
        self.lat, self.lon = city["origin"]["lat"], city["origin"]["lon"]
        self.ky = R * math.pi / 180
        self.kx = self.ky * math.cos(math.radians(self.lat))

    def e(self, lon):
        return (lon - self.lon) * self.kx

    def n(self, lat):
        return (lat - self.lat) * self.ky


def tri(g, e, n, G=CELL):
    """A lattice at points: linear in triangles, the diagonal from (i, j) to (i+1, j+1), as the shader has it."""
    x = (np.asarray(e, float) - E0) / G
    y = (np.asarray(n, float) - N0) / G
    i = np.clip(np.floor(x).astype(int), 0, g.shape[1] - 2)
    j = np.clip(np.floor(y).astype(int), 0, g.shape[0] - 2)
    u, v = x - i, y - j
    a, b, c, d = g[j, i], g[j, i + 1], g[j + 1, i], g[j + 1, i + 1]
    return np.where(u >= v, a + (b - a) * u + (d - b) * v, a + (c - a) * v + (d - c) * u)


# ------------------------------------------------------------------------------------------------------------ fetch

def stage_fetch(w, f, args):
    import rasterio
    from rasterio.windows import from_bounds
    if os.path.exists("/root/.ccr/ca-bundle.crt"):
        os.environ.setdefault("CURL_CA_BUNDLE", "/root/.ccr/ca-bundle.crt")
    os.environ["GDAL_DISABLE_READDIR_ON_OPEN"] = "EMPTY_DIR"
    for name, url in SOURCES.items():
        if (w / name).exists():
            continue
        with urllib.request.urlopen(url, timeout=120) as r:
            data = r.read(MAX_RAW + 1)
        if len(data) > MAX_RAW:
            raise SystemExit(f"{name}: bigger than expected")
        (w / name).write_bytes(data)
        log("fetched", name, len(data))
    for name, (url, box) in WINDOWS.items():
        if (w / name).exists():
            continue
        with rasterio.open("/vsicurl/" + url) as d:
            win = from_bounds(*box, d.transform).round_offsets().round_lengths()
            a = d.read(1, window=win)
            with rasterio.open(w / name, "w", driver="GTiff", width=a.shape[1], height=a.shape[0], count=1, dtype=a.dtype, crs=d.crs,
                               transform=d.window_transform(win), compress="deflate") as o:
                o.write(a, 1)
        log("fetched", name, a.shape)
    if not (w / "atl08.json").exists():
        out = []
        for day, track in ATL08_PASSES:
            url = f"{ATL08}?date={day}&{ATL08_BOX}&trackId={track}&client=portal&outputFormat=json"
            got = None
            for _ in range(3):
                try:
                    got = json.load(urllib.request.urlopen(url, timeout=60))
                    break
                except Exception as err:                        # the service drops requests now and then
                    log("retry", day, track, err)
                    time.sleep(3)
            for s in (got or {}).get("series", []):
                out += [[day, track, s["beam"], *map(float, p[:4])] for p in s.get("lat_lon_elev_canopy", [])]
            time.sleep(0.5)
        (w / "atl08.json").write_text(json.dumps(out))
        log("laser points", len(out))


# -------------------------------------------------------------------------------------------------------------- osm

def stage_osm(w, f, args):
    import osmium
    if not args.extract:
        raise SystemExit("the stage osm needs --extract FILE.osm.pbf")
    box = (55.52, 37.28, 55.96, 37.93)
    out = {k: [] for k in ("buildings", "water", "waterway", "roads", "rails", "wood", "open", "walls", "bridges")}

    def inside(lat, lon):
        return box[0] <= lat <= box[2] and box[1] <= lon <= box[3]

    def line(way):
        p, ok = [], False
        for q in way.nodes:
            if not q.location.valid():
                continue
            ok = ok or inside(q.location.lat, q.location.lon)
            p.append((f.e(q.location.lon), f.n(q.location.lat)))
        return p if ok and len(p) > 1 else None

    def num(x):
        try:
            return float(str(x).replace(",", ".").split()[0].rstrip("m"))
        except (ValueError, IndexError):
            return None

    class Pass(osmium.SimpleHandler):
        def way(self, way):
            t = way.tags
            if not len(t):
                return
            hw, rw, ww, ba, nt, mm = (t.get(k) for k in ("highway", "railway", "waterway", "barrier", "natural", "man_made"))

            def put(kind, sub, *keys):
                p = line(way)
                if p:
                    out[kind].append((way.id, sub, p, {k: t[k] for k in keys if k in t}))
            if hw and t.get("area") != "yes":
                put("roads", hw, "bridge", "tunnel")
            elif rw in ("rail", "light_rail", "subway", "tram", "monorail"):
                put("rails", rw, "bridge", "tunnel")
            if ww in ("river", "stream", "canal", "drain", "ditch", "weir", "dam", "lock_gate"):
                put("waterway", ww, "name", "tunnel")
            if ba in ("retaining_wall", "city_wall") or nt in ("cliff", "earth_bank") or mm in ("embankment", "dyke", "cutting", "pier", "quay") or ww == "dam":
                put("walls", ba or nt or mm or ww, "height")

        def area(self, a):
            t = a.tags
            b, nt, lu, le, ww = (t.get(k) for k in ("building", "natural", "landuse", "leisure", "waterway"))
            if b and b != "no":
                kind, m = "buildings", (b, num(t.get("height")), num(t.get("building:levels")))
            elif nt == "water" or ww == "riverbank" or lu in ("reservoir", "basin"):
                kind, m = "water", (t.get("water") or ww or lu, t.get("name", ""), t.get("intermittent"))
            elif nt == "wood" or lu == "forest":
                kind, m = "wood", ()
            elif t.get("man_made") == "bridge":
                kind, m = "bridges", ()
            elif (lu in ("grass", "meadow", "farmland", "cemetery") or le in ("pitch", "stadium", "track", "park", "garden", "golf_course")
                  or nt in ("grassland", "heath", "beach", "sand", "wetland", "scrub") or t.get("amenity") == "parking"
                  or t.get("highway") == "pedestrian" or t.get("place") == "square" or t.get("aeroway")):
                kind, m = "open", (lu or le or nt or t.get("amenity") or t.get("highway") or t.get("place") or "aeroway",)
            else:
                return
            polys = []
            try:
                for o in a.outer_rings():
                    polys.append(([(f.e(q.lon), f.n(q.lat)) for q in o], [[(f.e(q.lon), f.n(q.lat)) for q in i] for i in a.inner_rings(o)]))
            except (osmium.InvalidLocationError, RuntimeError):
                return
            if not polys or not polys[0][0]:
                return
            e, n = polys[0][0][0]
            if f.e(box[1]) - 2000 < e < f.e(box[3]) + 2000 and f.n(box[0]) - 2000 < n < f.n(box[2]) + 2000:
                out[kind].append((a.orig_id() * (1 if a.from_way() else -1), polys, m))

    Pass().apply_file(str(args.extract), locations=True, idx="flex_mem")
    for k, v in out.items():
        with gzip.open(w / f"osm-{k}.json.gz", "wt", compresslevel=1) as o:
            json.dump(v, o, ensure_ascii=False, separators=(",", ":"))
    log("osm", {k: len(v) for k, v in out.items()})


def osm(w, kind):
    with gzip.open(w / f"osm-{kind}.json.gz", "rt") as o:
        return json.load(o)


# ------------------------------------------------------------------------------------------------------------- base

def stage_base(w, f, args):
    import rasterio
    from scipy.ndimage import map_coordinates
    lon = f.lon + np.arange(E0, E1 + 1, CELL) / f.kx
    lat = f.lat + np.arange(N0, N1 + 1, CELL) / f.ky

    def sample(name, order):
        with rasterio.open(w / name) as d:
            t, a = d.transform, d.read(1).astype(np.float64)
        C, Q = np.meshgrid((lon - t.c) / t.a - 0.5, (lat - t.f) / t.e - 0.5)
        return map_coordinates(a, [Q, C], order=order, mode="nearest").astype(np.float32)
    cop, ged = sample("dem.tif", 3), sample("gedtm.tif", 3)
    np.savez(w / "base.npz", cop=cop, ged=ged, wbm=sample("wbm.tif", 0).astype(np.uint8))
    log("base", cop.shape, "surface %.1f..%.1f, ground guess %.1f..%.1f" % (cop.min(), cop.max(), ged.min(), ged.max()))


def laser(w, f):
    """Ground returns of the laser altimeter: e, n, height above sea level, day."""
    import rasterio
    from scipy.ndimage import map_coordinates
    d = json.loads((w / "atl08.json").read_text())
    la, lo, h = (np.array([r[k] for r in d]) for k in (3, 4, 5))
    with rasterio.open(w / "geoid.tif") as g:
        t, a = g.transform, g.read(1).astype(float)
    und = map_coordinates(a, [(la - t.f) / t.e - 0.5, (lo - t.c) / t.a - 0.5], order=1)
    return {"e": f.e(lo), "n": f.n(la), "h": h - und, "day": np.array([r[0] for r in d])}


# ------------------------------------------------------------------------------------------------------------ masks

def stage_masks(w, f, args):
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    from shapely.geometry import LineString
    fine, W, H = 2.5, (E1 - E0) // CELL + 1, (N1 - N0) // CELL + 1
    T = from_origin(E0 - CELL / 2, N1 + CELL / 2, fine, fine)          # north up; turned over afterwards

    def polys(items):
        for _, ps, m in osm(w, items):
            for r, hs in ps:
                if len(r) >= 4:
                    yield {"type": "Polygon", "coordinates": [r] + [h for h in hs if len(h) >= 4]}, m

    def burn(shapes):
        return rasterize(shapes, (H * 4, W * 4), transform=T, fill=0, dtype="uint8")

    def mean(a):
        return a[::-1].reshape(H, 4, W, 4).mean((1, 3), dtype=np.float32)
    flat = ("pitch", "track", "parking", "square", "pedestrian", "farmland", "meadow", "grass", "aeroway", "grassland", "beach", "sand")
    width = {"motorway": 18, "trunk": 16, "primary": 16, "secondary": 13, "tertiary": 10, "residential": 7, "unclassified": 7, "living_street": 6,
             "service": 4, "motorway_link": 8, "trunk_link": 8, "primary_link": 8, "secondary_link": 7, "tertiary_link": 7, "pedestrian": 8}

    def lines(kind, bridge):
        for _, sub, p, m in osm(w, kind):
            is_bridge = m.get("bridge", "no") != "no"
            if kind == "rails":
                if "bridge" in m:
                    yield LineString(p).buffer(5, cap_style=2).__geo_interface__, 1
            elif m.get("tunnel", "no") == "no" and sub in width and is_bridge == bridge:
                yield LineString(p).buffer((width[sub] + (6 if bridge else 0)) / 2, cap_style=2).__geo_interface__, 1
    out = {
        "bf": mean(burn((g, 1) for g, m in polys("buildings"))),
        "wf": mean(burn((g, 1) for g, m in polys("wood"))),
        "water": mean(burn((g, 1) for g, m in polys("water") if not (m[0] in ("wastewater", "fountain", "reflecting_pool") or m[2] == "yes"))),
        "open": mean(burn((g, 1) for g, m in polys("open") if m[0] in flat)),
        "road": mean(burn(lines("roads", False))),
    }
    deck = burn(list(lines("roads", True)) + [(g, 1) for g, m in polys("bridges")])
    out["bridge"] = mean(np.maximum(deck, burn(list(lines("rails", True)))))
    np.savez(w / "masks.npz", **out)
    log("masks", {k: round(float(v.mean()), 4) for k, v in out.items()})


# ----------------------------------------------------------------------------------------------------------- ground

def blur(a, s):
    """Gaussian, sigma in cells; a big one on a decimated grid."""
    from scipy.ndimage import gaussian_filter, map_coordinates
    if s <= 6:
        return gaussian_filter(a, s, mode="nearest", truncate=3)
    k = max(2, int(s // 3))
    H, W = a.shape
    h, w = -(-H // k) * k, -(-W // k) * k
    b = np.pad(a, ((0, h - H), (0, w - W)), mode="edge").reshape(h // k, k, w // k, k).mean((1, 3))
    b = gaussian_filter(b, s / k, mode="nearest", truncate=3)
    Y, X = np.meshgrid(np.clip((np.arange(H) + 0.5) / k - 0.5, 0, b.shape[0] - 1), np.clip((np.arange(W) + 0.5) / k - 0.5, 0, b.shape[1] - 1), indexing="ij")
    return map_coordinates(b, [Y, X], order=1).astype(np.float32)


# Tuned on the laser points (docs/design/relief.md §3).
SCALES = (60, 30, 15, 8, 4.5, 2.6)
DAMP = {8: 0.03, 4.5: 0.1, 2.6: 0.4}


def build_ground(w, p, use, spots):
    """Bare ground from the surface model, the cover of the map and the laser points `use`."""
    z, M = np.load(w / "base.npz"), np.load(w / "masks.npz")
    M = {k: M[k] for k in M.files}
    cop, ged = z["cop"], z["ged"]
    e, n, h = p["e"], p["n"], p["h"]
    dg = blur(cop - ged, 1.5)
    # woods the map does not have: both models disagree by a canopy over a wide patch
    M["wf"] = np.maximum(M["wf"], np.clip((blur(cop - ged, 4) - 4.5) / 4, 0, 1) * (blur(M["bf"], 4) < 0.06))
    bf, wf, wfL, wa, br = blur(M["bf"], 1.5), blur(M["wf"], 1.5), blur(M["wf"], 15), blur(M["water"], 1.8), blur(M["bridge"], 1.8)
    use = use[tri(blur(M["bf"], 3), e, n)[use] < 0.3]                 # in dense blocks the returns are often roofs
    # canopy left in the surface model, fitted on the laser points used
    k = use[(tri(bf, e, n)[use] < 0.05) & (tri(wa, e, n)[use] < 0.02)]
    a, b = tri(wf, e, n)[k], tri(wfL, e, n)[k]
    d = tri(cop, e, n)[k] - h[k]
    A = np.c_[a, a * b, a * np.clip(tri(dg, e, n)[k], 0, 25)]
    ww = np.ones(len(k))
    for _ in range(8):
        c = np.linalg.lstsq(A * ww[:, None], (d - 0.3) * ww, rcond=None)[0]
        ww = 1 / np.sqrt(1 + ((d - 0.3 - A @ c) / 4) ** 2)
    c = np.maximum(c, 0)
    z0 = cop - 0.93 * (c[0] * wf + c[1] * wf * wfL + c[2] * wf * np.clip(dg, 0, 25))
    s = 0.7 + 12 * bf + 6 * wf * (1 - wf) * 2 + 1.5 * wf
    weight = 1 / s ** 2
    weight *= np.exp(-wa * 40) * np.exp(-br * 30)
    weight[M["water"] > 0.02] = 0
    # clean cells (street, square, field without houses or trees) and woods (canopy already off) are trusted on both sides
    clean = np.exp(-blur(M["bf"], 5) * 45) * (1 - np.clip(wf * 3, 0, 1))
    z0 = z0 - clean * np.clip(z0 - (ged + 1.2), 0, None)
    up, down = 0.5 + 5.0 * clean + 1.5 * np.clip(wf * 1.5, 0, 1), 3.0
    # laser returns and surveyed heights as heavy observations
    zi, wi = np.zeros_like(cop), np.zeros_like(cop)
    i, j = np.rint((e[use] - E0) / CELL).astype(int), np.rint((n[use] - N0) / CELL).astype(int)
    np.add.at(zi, (j, i), h[use] * 6.0)
    np.add.at(wi, (j, i), 6.0)
    for e1, n1, h1 in spots:
        j1, i1 = int(round((n1 - N0) / CELL)), int(round((e1 - E0) / CELL))
        zi[j1, i1] += h1 * 40
        wi[j1, i1] += 40
    Z, trust = None, np.ones_like(weight)
    for _ in range(5):
        W, X = weight * trust, None
        for S in SCALES:
            if X is None:
                X = blur(W * z0 + zi, S) / np.maximum(blur(W + wi, S), 1e-9)
            else:
                num, den = blur(W * (z0 - X) + (zi - wi * X), S), blur(W + wi, S)
                X = X + num / (den + DAMP.get(S, 0.02))
        r = z0 - X
        trust = np.where(r > 0, 1 / (1 + (r / up) ** 2), 1 / (1 + (r / down) ** 2)).astype(np.float32)
        Z = X
    # what is left of roofs, trees and cars, fitted on the laser points used
    bL, wL = blur(M["bf"], 3), blur(M["wf"], 2)
    F = [np.ones_like(Z), np.clip((bL - 0.03) / 0.1, 0, 1), wL]
    X = np.c_[[tri(g, e, n)[use] for g in F]].T
    y = tri(Z, e, n)[use] - h[use]
    q = (tri(wa, e, n)[use] < 0.05) & (tri(br, e, n)[use] < 0.02) & (tri(bL, e, n)[use] < 0.4)
    X, y, ww = X[q], y[q], np.ones(int(q.sum()))
    for _ in range(15):
        c = np.linalg.lstsq(X * ww[:, None], y * ww, rcond=None)[0]
        ww = 1 / np.sqrt(1 + ((y - X @ c) / 1.5) ** 2)
    log("ground: left over open/built/wood", np.round(c, 2))
    return (Z - sum(a * g for a, g in zip(c, F))).astype(np.float32)


def stage_ground(w, f, args):
    p = laser(w, f)
    np.save(w / "ground.npy", build_ground(w, p, np.arange(len(p["e"])), SPOTS))


def stage_check(w, f, args):
    """Build from half of the laser points (a chessboard of 1 km) and measure against the other half."""
    p = laser(w, f)
    black = (np.floor(p["n"] / 1000) + np.floor(p["e"] / 1000)) % 2 == 0
    Z, M = build_ground(w, p, np.where(black)[0], []), np.load(w / "masks.npz")
    q = np.where(~black)[0]
    e, n = p["e"][q], p["n"][q]
    d = tri(Z, e, n) - p["h"][q]
    bf, wf = tri(blur(M["bf"], 3), e, n), tri(blur(M["wf"], 3), e, n)
    ok = (tri(blur(M["water"], 2), e, n) < 0.05) & (tri(blur(M["bridge"], 2), e, n) < 0.02)
    for name, k in (("all land", ok), ("open", ok & (bf < 0.03) & (wf < 0.02)), ("built 5-20 %", ok & (bf > 0.05) & (bf < 0.2) & (wf < 0.02)),
                    ("built 20-40 %", ok & (bf > 0.2) & (bf < 0.4) & (wf < 0.02)), ("wood", ok & (wf > 0.5))):
        if k.sum() > 5:
            med = np.median(d[k])
            log("  %-14s n=%4d  median %+.2f  spread %.2f  p5..p95 %s" % (name, k.sum(), med, 1.4826 * np.median(abs(d[k] - med)), np.round(np.percentile(d[k], [5, 25, 75, 95]), 2)))


# ------------------------------------------------------------------------------------------------------------ water

def canal(n):
    """The Moscow Canal by its lock gates; chambers half-way."""
    return np.select([n > 9022, n > 8708, n > 8398, n > 7199, n > 6883, n > 6573], [162, 157, 147, 142, 136.5, 129.0], 124.8)


def stage_water(w, f, args):
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    from scipy.ndimage import distance_transform_edt, minimum_filter
    from scipy.spatial import cKDTree
    from shapely.geometry import Polygon
    z = np.load(w / "base.npz")
    cop, wbm = z["cop"], z["wbm"]
    low, shape = minimum_filter(cop, 3), cop.shape
    W, C = np.full(shape, np.nan, np.float32), np.zeros(shape, np.uint8)

    def raster(g, touched=True):
        """Cells of a polygon, in a window: ((i0, i1, j0, j1), mask south first)."""
        x0, y0, x1, y1 = g.bounds
        a, b = max(0, int((x0 - E0) / CELL) - 3), min(shape[1], int((x1 - E0) / CELL) + 5)
        c, e = max(0, int((y0 - N0) / CELL) - 3), min(shape[0], int((y1 - N0) / CELL) + 5)
        if b <= a or e <= c:
            return None
        t = from_origin(E0 + a * CELL - 5, N0 + (e - 1) * CELL + 5, CELL, CELL)
        return (a, b, c, e), rasterize([(g, 1)], (e - c, b - a), transform=t, dtype="uint8", all_touched=touched)[::-1].astype(bool)

    # 1. streams: the level along the lines, made to fall downstream
    level, links, ways = {}, [], osm(w, "waterway")
    for _, kind, p, m in ways:
        if kind not in ("river", "stream", "canal", "drain", "ditch"):
            continue
        P = np.array(p)
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        q = np.unique(np.r_[np.arange(0, s[-1], 20), s[-1]])
        ks = [(round(a, 1), round(b, 1)) for a, b in zip(np.interp(q, s, P[:, 0]), np.interp(q, s, P[:, 1]))]
        links += zip(ks, ks[1:])
        for a in ks:
            if E0 < a[0] < E1 and N0 < a[1] < N1:
                level.setdefault(a, np.nan if "tunnel" in m else float(low[int(round((a[1] - N0) / CELL)), int(round((a[0] - E0) / CELL))]))
    down, upp = collections.defaultdict(list), collections.defaultdict(list)
    for a, b in links:
        down[a].append(b)
        upp[b].append(a)
    nodes = set(down) | set(upp)
    deg = {k: len(upp[k]) for k in nodes}
    order = [k for k in nodes if deg[k] == 0]
    for k in order:                                                   # grows while it is read: a walk downstream
        for b in down[k]:
            deg[b] -= 1
            if deg[b] == 0:
                order.append(b)
    have = lambda k: level.get(k, np.nan)
    fwd, bwd = {}, {}
    for k in order:
        v = [fwd[a] for a in upp[k] if not np.isnan(fwd.get(a, np.nan))]
        c = ([have(k)] if not np.isnan(have(k)) else []) + ([max(v)] if v else [])       # the main branch rules
        fwd[k] = min(c) if c else np.nan
    for k in reversed(order):
        v = [bwd[b] for b in down[k] if not np.isnan(bwd.get(b, np.nan))]
        c = ([have(k)] if not np.isnan(have(k)) else []) + v
        bwd[k] = max(c) if c else np.nan
    mix = lambda a, b: b if np.isnan(a) else a if np.isnan(b) else 0.75 * a + 0.25 * b
    lev = {k: mix(fwd[k], bwd[k]) for k in order if not (np.isnan(fwd[k]) and np.isnan(bwd[k]))}
    yauza = cKDTree(np.concatenate([np.array(x[2]) for x in ways if x[3].get("name") == "Яуза"]))
    for k in lev:
        if k[1] < 285 and 1000 < k[0] < 3300 and yauza.query(k)[0] < 30:
            lev[k] = YAUZA
    streams, stream_level = cKDTree(np.array(list(lev))), np.array(list(lev.values()))

    # 2. the pools of the river: the distance along its axis says between which dams a cell lies
    parts = [x for x in ways if x[3].get("name") == RIVER and x[1] == "river"]
    starts = {tuple(np.round(x[2][0], 1)): x for x in parts}
    x = min(parts, key=lambda x: np.hypot(x[2][0][0] - RIVER_SOURCE[0], x[2][0][1] - RIVER_SOURCE[1]))
    axis, seen = [], set()
    while x is not None and x[0] not in seen:
        seen.add(x[0])
        axis += x[2]
        x = starts.get(tuple(np.round(x[2][-1], 1)))
    axis = np.array(axis)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(axis, axis=0).T))]
    along = np.arange(0, s[-1], 20)
    axis = cKDTree(np.c_[np.interp(along, s, axis[:, 0]), np.interp(along, s, axis[:, 1])])
    dams = [along[axis.query(p)[1]] for p in DAMS]
    pools = np.array(POOLS)

    # 3. every water body
    for _, ps, (kind, name, intermittent) in osm(w, "water"):
        if kind in ("fountain", "wastewater", "reflecting_pool") or intermittent == "yes":
            continue
        for ring, holes in ps:
            if len(ring) < 4:
                continue
            p = Polygon(ring, [h for h in holes if len(h) > 3]).buffer(0)
            if p.is_empty or p.area < 30:
                continue
            got = raster(p)
            if got is None or not got[1].any():
                continue
            jj, ii = np.nonzero(got[1])
            jj, ii = jj + got[0][2], ii + got[0][0]
            ee, nn = E0 + ii * 10.0, N0 + jj * 10.0
            here = cop[jj, ii]
            core = p.buffer(-14)
            core = raster(core, False) if not core.is_empty else None
            inner = cop[core[0][2]:core[0][3], core[0][0]:core[0][1]][core[1]] if core is not None else None
            wet = (wbm[jj, ii] > 0).mean()
            off, q = axis.query(np.c_[ee, nn])
            pool = pools[np.searchsorted(dams, along[q])]
            med = np.median(here)
            if kind != "pond" and p.area > 8000 and wet > 0.4 and np.percentile(off, 20) < (130 if kind == "river" else 900) \
                    and abs(med - np.median(pool)) < (4 if kind == "river" else 1.6):
                v, cl = pool, 1
            elif kind in ("canal", "lock") and name and ("Канал" in name or "Шлюз" in name or "шлюз" in name) and "Гребной" not in name and "дерив" not in name:
                v, cl = np.where((nn < 3500) & (ee > -9235), 120.0, canal(nn)), 1
            elif (name and "Химкинское" in name) or (abs(med - 159.5) < 1.6 and p.area > 15000 and -13000 < ee.mean() < -8000 and 7000 < nn.mean() < 18500):
                v, cl = np.full(len(jj), 162.0), 1
            elif kind in ("river", "stream", "drain", "rapids") or (p.area / max(p.length, 1) ** 2 < 0.012 and kind in (None, "canal")
                                                                      and not (wet > 0.5 and np.subtract(*np.percentile(here, [75, 25])) < 1.5)):
                off, q = streams.query(np.c_[ee, nn])
                v, cl = np.where(off < 150, stream_level[q], np.nan), 3
                if np.isnan(v).any():
                    v = np.where(np.isnan(v), np.percentile(here, 10), v)
            else:
                v, cl = np.full(len(jj), np.median(inner if inner is not None and len(inner) >= 6 else low[jj, ii])), 2
            k = np.isnan(W[jj, ii]) | (cl < C[jj, ii])
            W[jj[k], ii[k]] = v[k]
            C[jj[k], ii[k]] = cl
    dist, ix = distance_transform_edt(C == 0, return_indices=True)
    np.savez(w / "water.npz", C=C, Wn=W[ix[0], ix[1]].astype(np.float32), dist=(dist * 10).astype(np.float32), cls=C[ix[0], ix[1]])
    log("water: cells of pools, ponds, streams", [int((C == k).sum()) for k in (1, 2, 3)])


# ---------------------------------------------------------------------------------------------------------- compose

def stage_compose(w, f, args):
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    from scipy.ndimage import binary_dilation as grow, distance_transform_edt as edt, find_objects, gaussian_filter as gf, label, minimum_filter
    from shapely.geometry import LineString
    Z, M, q = np.load(w / "ground.npy"), np.load(w / "masks.npz"), np.load(w / "water.npz")
    C, W, wd, cls = q["C"], q["Wn"].copy(), q["dist"], q["cls"]
    walls = rasterize(((LineString(x[2]).__geo_interface__, 1) for x in osm(w, "walls") if x[1] in ("retaining_wall", "embankment", "quay", "pier")),
                      Z.shape, transform=from_origin(E0 - 5, N1 + 5, CELL, CELL), dtype="uint8", all_touched=True)[::-1].astype(bool)
    wet = C > 0
    # a walled bank has a wall line or a carriageway within some 20 m of the shore cell
    walled = (edt(~walls) * 10 <= 15) | (edt(~(M["road"] > 0.15)) * 10 <= 20)
    shore = grow(wet, iterations=1) & ~wet
    # ponds: the surface model reads the trees round a small pond; its water cannot stand above the bare ground of the shore
    names, _ = label(C == 2, structure=np.ones((3, 3)))
    pond = np.where(wet, W, np.nan).astype(np.float32)
    for k, sl in enumerate(find_objects(names)):
        a, b = (slice(max(0, t.start - 3), t.stop + 3) for t in sl)
        body = names[a, b] == k + 1
        ring = grow(body, iterations=2) & ~grow(body, iterations=1) & ~wet[a, b]
        if ring.sum() >= 4:
            pond[a, b][body] = min(float(np.median(W[a, b][body])), float(np.percentile(Z[a, b][ring], 15)) - 0.5)
    _, ix = edt(~wet, return_indices=True)
    W = np.where(cls == 2, pond[ix[0], ix[1]], W).astype(np.float32)
    # streams are cut into the ground
    W = np.where((cls == 3) & (wd <= 80), np.minimum(W, gf(minimum_filter(Z, 5), 2) - 0.5), W)
    # a natural shore comes down to the water, and everywhere the land stands above it
    low, H, natural = W + 0.45, Z.copy(), shore & ~walled
    b = gf(natural.astype(H.dtype), 1.0)
    c = gf(np.where(natural, low - H, 0).astype(np.float32), 1.0)
    H = np.where((b > 0.02) & ~wet, H + c / np.maximum(b, 0.25), H)
    H = np.where((wd <= 40) & ~wet, np.maximum(H, low), H)
    H = np.where((wd <= 70) & ~wet & ~walled, np.minimum(H, low + 0.8 * np.maximum(wd - 10, 0)), H).astype(np.float32)
    for _ in range(6):                                                # no slope over 60 % but at a wall
        steep = np.hypot(np.gradient(H, axis=0), np.gradient(H, axis=1)) / CELL > 0.6
        H = np.where(grow(steep & ~wet, iterations=1) & ~(walled & (wd <= 30)), gf(H, 1.0), H)
    # the land goes on across the water, so that a quay reads the height of its bank
    land, X = np.where(wet, 0, 1).astype(np.float32), None
    for s in (1.0, 2.0, 4.0, 9.0, 20.0):
        d = gf(land, s, truncate=3)
        v = gf(H * land, s, truncate=3) / np.maximum(d, 1e-6)
        X = v if X is None else np.where(got, X, v)
        got = d > 0.08 if s == 1.0 else got | (d > 0.08)
    H = np.where(wet, np.maximum(np.where(got, X, W + 3), W + 0.3), np.where(wd <= 20, np.maximum(H, W + 0.3), H)).astype(np.float32)
    np.savez(w / "final.npz", H=H, W=W.astype(np.float32), wd=wd)
    log("compose: river bank over water p5..p95", np.round(np.percentile((H - W)[shore & (cls == 1)], [5, 25, 50, 75, 95]), 2))


# ------------------------------------------------------------------------------------------------------------- pack

def packed(q):
    """Planar predictor, zigzag, low bytes then high bytes: decoded by src/world/relief/field.js decodeRelief."""
    r = q.astype(np.int64).copy()
    r[1:, 1:] = q[1:, 1:] - q[1:, :-1] - q[:-1, 1:] + q[:-1, :-1]
    r[0, 1:] = q[0, 1:] - q[0, :-1]
    r[1:, 0] = q[1:, 0] - q[:-1, 0]
    z = np.where(r >= 0, 2 * r, -2 * r - 1).astype(np.uint32).ravel()
    return base64.b64encode((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()).decode()


def stage_pack(w, f, args):
    from scipy.ndimage import gaussian_filter as gf
    q = np.load(w / "final.npz")
    H, W, wd = q["H"], q["W"], q["wd"]

    def sample(A, s):
        B = gf(A, s) if s else A
        e, n = np.arange(E0, E1 + 1, STEP), np.arange(N0, N1 + 1, STEP)
        return tri(B, np.minimum(e[None, :], E1 - 0.01) * np.ones((len(n), 1)), np.minimum(n[:, None], N1 - 0.01) * np.ones((1, len(e))))
    land = np.rint(sample(H, 0.6) / UNIT).astype(np.uint16).astype(np.int64)
    near = sample(np.where(wd <= 60, 1.0, 0), 0) > 0.99                # further from the shore the water level is no news: drop 0
    water = np.rint(sample(np.where(wd <= 60, W, 0), 0) / UNIT).astype(np.int64)
    drop = np.where(near, np.maximum(land - water, 0), 0)
    out = {"v": 1, "e0": E0, "n0": N0, "step": STEP, "w": land.shape[1], "h": land.shape[0], "unit": UNIT, "land": packed(land), "drop": packed(drop)}
    data = gzip.compress(json.dumps(out, separators=(",", ":")).encode(), 9, mtime=0)
    args.out.write_bytes(data)
    log("%s: %.2f MB, %d x %d posts, %.1f..%.1f m, water at most %.1f m under its bank"
        % (args.out, len(data) / 1e6, out["w"], out["h"], land.min() * UNIT, land.max() * UNIT, drop.max() * UNIT))


STAGES = {
    "fetch": (stage_fetch, "atl08.json"), "osm": (stage_osm, "osm-buildings.json.gz"), "base": (stage_base, "base.npz"), "masks": (stage_masks, "masks.npz"),
    "ground": (stage_ground, "ground.npy"), "water": (stage_water, "water.npz"), "compose": (stage_compose, "final.npz"), "pack": (stage_pack, None),
}


def main():
    root = Path(__file__).resolve().parents[1]
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("city", type=Path, help="folder with city.json")
    ap.add_argument("stages", nargs="+", help="all, check, or " + ", ".join(STAGES))
    ap.add_argument("--extract", type=Path, help="OSM extract (.osm.pbf), for the stage osm")
    ap.add_argument("--work", type=Path, default=root / ".cache/relief", help="folder of the raw data and the steps between")
    ap.add_argument("--out", type=Path, default=None, help="default: relief.vwz in the work folder; copy it into public/data/<city>/ yourself")
    ap.add_argument("--force", action="store_true", help="run stages again whose output is there")
    args = ap.parse_args()
    args.work.mkdir(parents=True, exist_ok=True)
    args.out = args.out or args.work / "relief.vwz"
    f = Frame(json.loads((args.city / "city.json").read_text()))
    todo = []
    for name in STAGES if "all" in args.stages else args.stages:
        if name not in STAGES and name != "check":
            raise SystemExit(f"unknown stage {name}")
        made = STAGES[name][1] if name in STAGES else None
        if "all" in args.stages and not args.force and made and (args.work / made).exists():
            log(name, "is there")
        else:
            todo.append(name)
    if len(todo) > 1:                                                 # one process each: the memory of a stage goes back with it
        for name in todo:
            more = ["--extract", str(args.extract)] if args.extract else []
            subprocess.run([sys.executable, "-I", __file__, str(args.city), name, "--work", str(args.work), "--out", str(args.out), *more], check=True)
        return
    for name in todo:
        t = time.time()
        (stage_check if name == "check" else STAGES[name][0])(args.work, f, args)
        log(name, "done in %.0f s, at most %.1f GB" % (time.time() - t, resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6))


if __name__ == "__main__":
    sys.exit(main())
