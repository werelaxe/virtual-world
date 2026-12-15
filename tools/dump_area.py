#!/usr/bin/env python3
"""Print (and save as JSON) everything that is baked around a point: for modelling a landmark by hand.

    .venv/bin/python -I tools/dump_area.py cities/spb --landmark isaac --radius 120
    .venv/bin/python -I tools/dump_area.py cities/spb --center 59.9398,30.3146 --radius 200 --json .shots/area.json
    .venv/bin/python -I tools/dump_area.py cities/spb --en -420,160 --radius 80 --raw

Reads the baked chunks (`public/data/<id>` or `--data DIR`): buildings with their parts and every attribute
that survived the bake, props, POIs, barriers, bridges, ways, rails, water and ground overlays within the radius.
`--raw` adds the original OSM tags of the buildings and parts from the build cache (`.cache/build/<id>`), when
that cache is there.

Coordinates in the output are metres relative to the centre: `x` east, `y` north (so the centre is 0, 0); the
centre itself is given as lat/lon and as planar e/n. Add `center.e`, `center.n` to get planar coordinates.
Rings are `[[x, y], ...]`, not closed; the first ring of a polygon is the outline, the rest are holes. Heights
are metres above the ground. The field names are those of docs/data-format.md.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from vw.chunks import read_vwz                  # noqa: E402
from vw.config import load_city                 # noqa: E402

POINT_FIELDS = ("props", "pois")
LINE_FIELDS = ("ways", "rails", "barriers")
POLY_FIELDS = ("water", "areas", "roads", "bridges")


def _ring(flat, ox, oy):
    return [(ox + flat[k] * 0.01, oy + flat[k + 1] * 0.01) for k in range(0, len(flat), 2)]


def _seg_dist(px, py, ax, ay, bx, by) -> float:
    dx, dy = bx - ax, by - ay
    d2 = dx * dx + dy * dy
    t = 0.0 if d2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / d2))
    return math.hypot(px - ax - dx * t, py - ay - dy * t)


def _inside(px, py, ring) -> bool:
    c = False
    n = len(ring)
    for k in range(n):
        (ax, ay), (bx, by) = ring[k], ring[(k + 1) % n]
        if (ay > py) != (by > py) and px < ax + (bx - ax) * (py - ay) / (by - ay):
            c = not c
    return c


def polygon_distance(px, py, rings) -> float:
    """Distance from a point to a polygon (0 inside it). rings: [[(e, n), ...], holes...]."""
    if _inside(px, py, rings[0]) and not any(_inside(px, py, h) for h in rings[1:]):
        return 0.0
    return min(_seg_dist(px, py, *r[k], *r[(k + 1) % len(r)]) for r in rings for k in range(len(r)))


def line_distance(px, py, pts) -> float:
    return min(_seg_dist(px, py, *pts[k], *pts[k + 1]) for k in range(len(pts) - 1))


def ring_area(ring) -> float:
    return abs(sum(ring[k][0] * ring[(k + 1) % len(ring)][1] - ring[(k + 1) % len(ring)][0] * ring[k][1]
                   for k in range(len(ring)))) / 2


def collect(data_dir: Path, ce: float, cn: float, radius: float) -> dict:
    """Everything baked within `radius` metres of (ce, cn), in local metres."""
    with open(data_dir / "manifest.json", encoding="utf-8") as f:
        manifest = json.load(f)
    T, C = manifest["tileSize"], manifest["chunkTiles"]
    tr = manifest["tileRange"]
    # buildings are stored by the centre of their bounding box and are not clipped: look one tile further
    reach = radius + T
    i0, i1 = math.floor((ce - reach) / T), math.floor((ce + reach) / T)
    j0, j1 = math.floor((cn - reach) / T), math.floor((cn + reach) / T)
    chunks = {}
    out = {"buildings": [], "parts": [], **{f: [] for f in POINT_FIELDS + LINE_FIELDS + POLY_FIELDS}}

    def local(pts):
        return [[round(e - ce, 2), round(n - cn, 2)] for e, n in pts]

    for j in range(max(j0, tr["jMin"]), min(j1, tr["jMax"]) + 1):
        for i in range(max(i0, tr["iMin"]), min(i1, tr["iMax"]) + 1):
            key = f"{math.floor(i / C)}_{math.floor(j / C)}"
            if key not in manifest["chunks"]:
                continue
            if key not in chunks:
                chunks[key] = read_vwz(data_dir / "chunks" / f"{key}.vwz")
            tile = chunks[key]["tiles"].get(f"{i}_{j}")
            if not tile:
                continue
            ox, oy = i * T, j * T
            for field in ("buildings", "parts"):
                for b in tile.get(field, ()):
                    rings = [_ring(r, ox, oy) for r in b["p"]]
                    d = polygon_distance(ce, cn, rings)
                    if d > radius:
                        continue
                    o = {k: v for k, v in b.items() if k not in ("p", "en", "ao")}
                    o["tile"] = [i, j]
                    o["dist"] = round(d, 1)
                    o["area"] = round(ring_area(rings[0]) - sum(ring_area(h) for h in rings[1:]), 1)
                    xs = [p[0] for p in rings[0]]
                    ys = [p[1] for p in rings[0]]
                    o["bbox"] = [round(min(xs) - ce, 2), round(min(ys) - cn, 2), round(max(xs) - ce, 2), round(max(ys) - cn, 2)]
                    o["p"] = [local(r) for r in rings]
                    if "en" in b:
                        o["en"] = [[round(ox + q[0] * 0.01 - ce, 2), round(oy + q[1] * 0.01 - cn, 2), q[2]] for q in b["en"]]
                    if "ao" in b:       # passage mouths: ring, edge, metres from the first vertex of the edge, height
                        o["ao"] = [[q[0], q[1], q[2] / 100, q[3] / 100, q[4] / 100] for q in b["ao"]]
                    out[field].append(o)
            for field in POINT_FIELDS:
                for p in tile.get(field, ()):
                    e, n = ox + p["x"] * 0.01, oy + p["y"] * 0.01
                    d = math.hypot(e - ce, n - cn)
                    if d <= radius:
                        o = {k: v for k, v in p.items() if k not in ("x", "y")}
                        o.update({"x": round(e - ce, 2), "y": round(n - cn, 2), "dist": round(d, 1)})
                        out[field].append(o)
            for field in LINE_FIELDS:
                for w in tile.get(field, ()):
                    pts = _ring(w["pl"], ox, oy)
                    if line_distance(ce, cn, pts) <= radius:
                        o = {k: v for k, v in w.items() if k != "pl"}
                        o["pl"] = local(pts)
                        out[field].append(o)
            for field in POLY_FIELDS:
                for a in tile.get(field, ()):
                    rings = [_ring(r, ox, oy) for r in a["p"]]
                    if polygon_distance(ce, cn, rings) <= radius:
                        o = {k: v for k, v in a.items() if k not in ("p", "ax")}
                        o["tile"] = [i, j]
                        o["p"] = [local(r) for r in rings]
                        if "ax" in a:   # bridge axis: absolute planar metres in the bake
                            o["ax"] = local([(a["ax"][k], a["ax"][k + 1]) for k in range(0, len(a["ax"]), 2)])
                        out[field].append(o)
    # parts under their buildings
    by_id: dict[int, list] = {}
    for p in out["parts"]:
        by_id.setdefault(p.get("b"), []).append(p)
    ids = {b["id"] for b in out["buildings"]}
    for b in out["buildings"]:
        if b.get("hp"):
            b["parts"] = sorted(by_id.get(b["id"], []), key=lambda p: (p.get("mh", 0), -p["h"]))
    out["orphanParts"] = [p for p in out["parts"] if p.get("b") not in ids]
    del out["parts"]
    out["buildings"].sort(key=lambda b: b["dist"])
    for f in POINT_FIELDS:
        out[f].sort(key=lambda p: p["dist"])
    return {"manifest": manifest, **out}


def add_raw_tags(result: dict, city) -> bool:
    """Attach the original OSM tags from the build cache. Returns False when the cache is not there."""
    from vw.store import Cache
    cache = Cache(city.cache_dir)
    if not (cache.has("buildings") and cache.has("parts")):
        return False
    tags_b = {r["id"]: r["tags"] for r in cache.load("buildings")}
    tags_p = {r["id"]: r["tags"] for r in cache.load("parts")}
    for b in result["buildings"]:
        if b["id"] in tags_b:
            b["tags"] = tags_b[b["id"]]
        for p in b.get("parts", ()):
            if p["id"] in tags_p:
                p["tags"] = tags_p[p["id"]]
    for p in result["orphanParts"]:
        if p["id"] in tags_p:
            p["tags"] = tags_p[p["id"]]
    return True


def _attrs(o: dict, keys) -> str:
    return " ".join(f"{k}={o[k]}" for k in keys if k in o and o[k] not in (None, ""))


def summary(result: dict, center: dict, radius: float) -> str:
    L = [f"centre lat {center['lat']:.6f} lon {center['lon']:.6f} (e {center['e']:.1f}, n {center['n']:.1f}), "
         f"radius {radius:g} m; coordinates below are metres from the centre (x east, y north)", ""]
    L.append(f"buildings: {len(result['buildings'])}")
    volume = ("k", "h", "mh", "lv", "rs", "rh", "rd", "ro", "c", "rc", "m", "rm", "yr", "ar", "era", "nw", "tn")
    for b in result["buildings"]:
        bb = b["bbox"]
        L.append(f"  {b['id']}  {b.get('n', '')!s:.48}  dist {b['dist']:g} m, {b['area']:g} m2, "
                 f"bbox x {bb[0]:g}..{bb[2]:g} y {bb[1]:g}..{bb[3]:g}")
        L.append("      " + _attrs(b, volume + ("wd", "ad")) + (f"  entrances {len(b['en'])}" if b.get("en") else "")
                 + (f"  passage mouths {len(b['ao'])}" if b.get("ao") else ""))
        if "tags" in b:
            L.append("      tags: " + ", ".join(f"{k}={v}" for k, v in sorted(b["tags"].items())))
        for p in b.get("parts", ()):
            pb = p["bbox"]
            L.append(f"      part {p['id']}: " + _attrs(p, volume) + f"  {p['area']:g} m2, x {pb[0]:g}..{pb[2]:g} y {pb[1]:g}..{pb[3]:g}")
            if "tags" in p:
                L.append("          tags: " + ", ".join(f"{k}={v}" for k, v in sorted(p["tags"].items())))
    if result["orphanParts"]:
        L.append(f"parts without a building: {len(result['orphanParts'])}")
        for p in result["orphanParts"]:
            L.append(f"  part {p['id']}: " + _attrs(p, volume) + f"  {p['area']:g} m2")
    for field, keys in (("props", ("k", "t", "n", "h", "d", "g")), ("pois", ("k", "n"))):
        items = result[field]
        kinds: dict[str, int] = {}
        for p in items:
            kinds[p["k"]] = kinds.get(p["k"], 0) + 1
        L.append(f"{field}: {len(items)}" + (" (" + ", ".join(f"{k} {v}" for k, v in sorted(kinds.items(), key=lambda kv: -kv[1])[:14]) + ")" if items else ""))
        named = [p for p in items if p.get("n")][:40]
        for p in named:
            L.append(f"  {p['k']}  {p['n']!s:.60}  x {p['x']:g} y {p['y']:g}")
    for b in result["bridges"]:
        L.append(f"bridge {b['id']} {b.get('n', '')}: k={b['k']} L={b['L']} rise={b['rise']} ramp={b['ramp']}")
    names = sorted({w["n"] for w in result["ways"] if w.get("n")})
    L.append(f"ways: {len(result['ways'])}" + (" (" + ", ".join(names[:30]) + ")" if names else ""))
    L.append(f"rails: {len(result['rails'])}, barriers: {len(result['barriers'])}")
    water = sorted({(w.get("k"), w.get("n", "")) for w in result["water"]})
    L.append("water: " + (", ".join(f"{k} {n}".strip() for k, n in water) or "none"))
    kinds = {}
    for a in result["areas"]:
        kinds[a["k"]] = kinds.get(a["k"], 0) + 1
    L.append("areas: " + (", ".join(f"{k} {v}" for k, v in sorted(kinds.items())) or "none"))
    return "\n".join(L)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("city", help="city directory, e.g. cities/spb")
    ap.add_argument("--data", help="baked data directory (default: public/data/<id>)")
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--center", help="lat,lon of the centre")
    g.add_argument("--en", help="e,n (planar metres) of the centre")
    g.add_argument("--landmark", help="id of a landmark from city.json")
    ap.add_argument("--radius", type=float, default=150.0, help="metres (default 150)")
    ap.add_argument("--raw", action="store_true", help="add the original OSM tags of buildings and parts (needs the build cache)")
    ap.add_argument("--json", metavar="OUT", help="save the complete result as JSON")
    ap.add_argument("--quiet", action="store_true", help="do not print the summary")
    args = ap.parse_args(argv)

    city = load_city(args.city, out_dir=args.data)
    data_dir = city.out_dir
    with open(data_dir / "manifest.json", encoding="utf-8") as f:
        manifest = json.load(f)
    if args.landmark:
        lm = {l["id"]: l for l in manifest.get("landmarks", [])}
        if args.landmark not in lm:
            raise SystemExit(f"unknown landmark; known: {', '.join(sorted(lm))}")
        ce, cn = lm[args.landmark]["e"], lm[args.landmark]["n"]
    elif args.en:
        ce, cn = (float(v) for v in args.en.split(","))
    else:
        lat, lon = (float(v) for v in args.center.split(","))
        ce, cn = city.proj.to_en(lon, lat)
    lon, lat = city.proj.to_lonlat(ce, cn)
    center = {"lat": round(lat, 7), "lon": round(lon, 7), "e": round(ce, 2), "n": round(cn, 2)}
    result = collect(data_dir, ce, cn, args.radius)
    result.pop("manifest")
    if args.raw and not add_raw_tags(result, city):
        print("note: no build cache for this city, --raw has nothing to add", file=sys.stderr)
    if not args.quiet:
        print(summary(result, center, args.radius))
    if args.json:
        doc = {"city": city.id, "center": center, "radius": args.radius,
               "coordinates": "metres from the centre: x east, y north; add center.e / center.n for planar e / n",
               **result}
        out = Path(args.json)
        out.parent.mkdir(parents=True, exist_ok=True)
        with open(out, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
            f.write("\n")
        print(f"saved {out} ({out.stat().st_size / 1e3:.0f} kB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
