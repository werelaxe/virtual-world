"""Stage `manifest`: write manifest.json (docs/data-format.md, "manifest.json") and public/data/cities.json, and copy
the hand-written card texts `cities/<id>/landmarks-info.json` beside them."""
from __future__ import annotations

import copy
import datetime
import json
import os

from . import FORMAT
from pathlib import Path

from .config import ROOT, TILE_SIZE, City
from .store import Cache


def _add_en(obj, proj):
    """Recursively add "e" / "n" to every dict that carries "lat" and "lon"."""
    if isinstance(obj, dict):
        if isinstance(obj.get("lat"), (int, float)) and isinstance(obj.get("lon"), (int, float)):
            e, n = proj.to_en(obj["lon"], obj["lat"])
            obj["e"] = round(e, 2)
            obj["n"] = round(n, 2)
        for v in obj.values():
            _add_en(v, proj)
    elif isinstance(obj, list):
        for v in obj:
            _add_en(v, proj)


def build(city: City, cache: Cache) -> dict:
    cfg = city.cfg
    info = cache.load_json("chunks_info")
    i0, i1, j0, j1 = city.tile_range
    landmarks = copy.deepcopy(cfg.get("landmarks", []))
    _add_en(landmarks, city.proj)
    sim = copy.deepcopy(cfg.get("sim", {}))
    _add_en(sim, city.proj)
    stats = dict(info.get("counts", {}))
    stats["chunkBytes"] = info.get("bytes", 0)
    stats["tiles"] = (i1 - i0 + 1) * (j1 - j0 + 1)
    if cache.has("buildings_info"):
        # how far (metres) a stored footprint reaches beyond its tile: the margin a tile-local query must allow
        b_info = cache.load_json("buildings_info")
        stats["maxOverhang"] = b_info.get("maxOverhang", 0.0)
        stats["maxOverhangId"] = b_info.get("maxOverhangId")
    m = {
        "format": FORMAT,
        "id": city.id,
        "name": cfg.get("name", {}),
        "origin": {"lat": cfg["origin"]["lat"], "lon": cfg["origin"]["lon"]},
        "bbox": dict(city.bbox),
        "bounds": city.bounds.as_dict(),
        "tileSize": TILE_SIZE,
        "chunkTiles": city.chunk_tiles,
        "tileRange": {"iMin": i0, "iMax": i1, "jMin": j0, "jMax": j1},
        "chunks": info["chunks"],
        "waterLevel": cfg.get("waterLevel", -2.6),
        "curbHeight": cfg.get("curbHeight", 0.15),
    }
    # the overview image is produced by a later stage; the key is present only once the file exists
    ov = city.out_dir / "overview.png"
    if ov.exists():
        from PIL import Image
        with Image.open(ov) as im:
            w, h = im.size
        tb = city.tile_bounds
        old = {}
        try:
            with open(city.out_dir / "manifest.json", encoding="utf-8") as f:
                old = json.load(f).get("overview") or {}
        except (OSError, ValueError):
            pass
        m["overview"] = {"file": "overview.png",
                         "minE": old.get("minE", tb.min_e), "minN": old.get("minN", tb.min_n),
                         "maxE": old.get("maxE", tb.max_e), "maxN": old.get("maxN", tb.max_n),
                         "width": w, "height": h}
    # sizes of the whole-city files written by the earlier stages (bytes on disk)
    total = stats["chunkBytes"]
    for key, name in (("farBytes", "far.vwz"), ("navBytes", "nav.vwz"), ("overviewBytes", "overview.png")):
        f = city.out_dir / name
        if f.exists():
            stats[key] = f.stat().st_size
            total += stats[key]
    stats["totalBytes"] = total
    sp = cfg.get("spawn", {})
    m["spawn"] = {"lat": sp.get("lat", cfg["origin"]["lat"]), "lon": sp.get("lon", cfg["origin"]["lon"]),
                  "yaw": sp.get("yaw", 0)}
    m["timezoneOffsetHours"] = cfg.get("timezoneOffsetHours", 0)
    m["style"] = cfg.get("style", {})
    if cfg.get("card"):
        m["card"] = cfg["card"]
    if cfg.get("tagline"):
        m["tagline"] = cfg["tagline"]
    # the heights of a city with hills (tools/relief.py, made by hand); city.json `"relief": {"on": true}` switches them on
    if (city.out_dir / "relief.vwz").exists():
        m["relief"] = {"file": "relief.vwz", "step": 25, **cfg.get("relief", {})}
    m["landmarks"] = landmarks
    m["sim"] = sim
    m["stats"] = stats
    m["generated"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    m["attribution"] = "© OpenStreetMap contributors, ODbL"
    return m


def write_city_list(data_dir: Path) -> list[dict]:
    """(Re)write `<data_dir>/cities.json`: one entry per sub-directory that holds a manifest.json.

    Directories whose name starts with `_` or `.` are test data and are left out. Cities already listed keep
    their position (the runtime opens the first one by default); new ones are appended in alphabetical order.
    """
    data_dir = Path(data_dir)
    found: dict[str, dict] = {}
    for d in sorted(data_dir.iterdir()):
        if not d.is_dir() or d.name.startswith(("_", ".")):
            continue
        try:
            with open(d / "manifest.json", encoding="utf-8") as f:
                m = json.load(f)
        except (OSError, ValueError):
            continue
        if m.get("id") != d.name:
            continue
        name = m.get("name") or {}
        found[d.name] = {"id": d.name, "name": {"ru": name.get("ru") or name.get("en") or d.name,
                                                 "en": name.get("en") or name.get("ru") or d.name}}
        # what the choice of the city shows, and what finds the city of a link that names only a place
        if m.get("card"):
            found[d.name]["line"] = m["card"]
        if m.get("bbox"):
            found[d.name]["bbox"] = m["bbox"]
        if m.get("landmarks"):
            found[d.name]["places"] = sorted(x["id"] for x in m["landmarks"] if x.get("id"))
        if (m.get("stats") or {}).get("firstBytes"):
            found[d.name]["first"] = m["stats"]["firstBytes"]
    order: list[str] = []
    try:
        with open(data_dir / "cities.json", encoding="utf-8") as f:
            old = [c for c in json.load(f) if isinstance(c, dict)]
        order = [c.get("id") for c in old]
        # what no manifest says stays: the line of a city baked before the cards, the size that scripts/first-load.mjs measured
        for c in old:
            for key in ("line", "first"):
                if c.get("id") in found and c.get(key):
                    found[c["id"]].setdefault(key, c[key])
    except (OSError, ValueError, AttributeError):
        pass
    ids = [i for i in order if i in found] + [i for i in found if i not in order]
    out = [found[i] for i in ids]
    tmp = data_dir / "cities.json.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, data_dir / "cities.json")
    return out


CARDS = "landmarks-info.json"


def copy_cards(city: City, log=print) -> None:
    """The texts of the information cards go to the data directory byte for byte (a file that is no JSON is refused)."""
    src = city.dir / CARDS
    if not src.exists():
        return
    raw = src.read_bytes()
    n = len(json.loads(raw))
    dst = city.out_dir / CARDS
    if not dst.exists() or dst.read_bytes() != raw:
        tmp = dst.with_name(CARDS + ".tmp")
        tmp.write_bytes(raw)
        os.replace(tmp, dst)
    log(f"  {CARDS}: {n} cards copied from {src}")


def run(city: City, cache: Cache, log=print) -> dict:
    m = build(city, cache)
    city.out_dir.mkdir(parents=True, exist_ok=True)
    copy_cards(city, log)
    path = city.out_dir / "manifest.json"
    tmp = path.with_name("manifest.json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, path)
    log(f"  manifest: {len(m['chunks'])} chunks, tiles i {m['tileRange']['iMin']}..{m['tileRange']['iMax']}, "
        f"j {m['tileRange']['jMin']}..{m['tileRange']['jMax']} -> {path}")
    # the list of cities the runtime offers: only for a bake into public/data/<id> (test bakes go elsewhere)
    if city.out_dir.resolve() == (ROOT / "public" / "data" / city.id).resolve():
        cities = write_city_list(city.out_dir.parent)
        log(f"  cities.json: {', '.join(c['id'] for c in cities)}")
    return m
