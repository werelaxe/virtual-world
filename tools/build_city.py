#!/usr/bin/env python3
"""Bake a city: OpenStreetMap extract + cities/<id>/city.json -> public/data/<id>/ (docs/data-format.md).

    .venv/bin/python -I tools/build_city.py cities/spb
    .venv/bin/python -I tools/build_city.py cities/spb --stages ground..            # re-run from a stage on
    .venv/bin/python -I tools/build_city.py cities/spb --bbox 30.30,59.935,30.33,59.945   # quick test bake

The PBF is read exactly once (stage `extract`); everything later works from `.cache/build/<id>/`.
Always run with `-I`: the extract is untrusted input.
"""
from __future__ import annotations

import argparse
import os
import shutil
import sys
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from vw import osm_extract                      # noqa: E402
from vw.config import ROOT, load_city           # noqa: E402
from vw.stages import STAGE_NAMES, STAGES       # noqa: E402
from vw.store import Cache                      # noqa: E402


def parse_stages(spec: str | None) -> list[str]:
    """`a,b,c`, `a..c`, `a..`, `..c` or `all`. Returns stage names in pipeline order."""
    if not spec or spec == "all":
        return list(STAGE_NAMES)
    chosen: set[str] = set()
    for item in spec.split(","):
        item = item.strip()
        if not item:
            continue
        if ".." in item:
            a, b = item.split("..", 1)
            ia = STAGE_NAMES.index(_known(a)) if a else 0
            ib = STAGE_NAMES.index(_known(b)) if b else len(STAGE_NAMES) - 1
            chosen.update(STAGE_NAMES[ia:ib + 1])
        else:
            chosen.add(_known(item))
    return [s for s in STAGE_NAMES if s in chosen]


def _known(name: str) -> str:
    if name not in STAGE_NAMES:
        raise SystemExit(f"unknown stage {name!r}; stages are: {', '.join(STAGE_NAMES)}")
    return name


def download(url: str, dest: Path, log=print) -> None:
    """Download `url` to `dest` (atomic: a partial download never looks like a finished one)."""
    if not url.startswith("https://"):
        raise SystemExit(f"refusing to download from a non-https URL: {url}")
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(dest.name + ".part")
    log(f"downloading {url}\n         -> {dest}")
    req = urllib.request.Request(url, headers={"User-Agent": "city-bake/1.0"})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=120) as resp, open(tmp, "wb") as out:
        total = int(resp.headers.get("Content-Length") or 0)
        done = 0
        last = t0
        while True:
            block = resp.read(1 << 20)
            if not block:
                break
            out.write(block)
            done += len(block)
            if time.time() - last > 5:
                last = time.time()
                log(f"  {done / 1e6:.0f} MB" + (f" of {total / 1e6:.0f} MB" if total else ""))
        if total and done != total:
            raise SystemExit(f"download was cut off: got {done} of {total} bytes (partial file kept at {tmp})")
    os.replace(tmp, dest)
    log(f"  done: {done / 1e6:.1f} MB in {time.time() - t0:.0f}s")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("city", help="city directory, e.g. cities/spb")
    ap.add_argument("--pbf", help="OSM extract to read (default: city.json source.pbfCache; downloaded from "
                                  "source.pbfUrl when missing)")
    ap.add_argument("--bbox", help="minLon,minLat,maxLon,maxLat: bake only this window (test bake; output goes to "
                                   ".cache/bake/<id>/ unless --out is given)")
    ap.add_argument("--stages", help="stages to run: comma list and/or ranges like ground.. (default: all). "
                                     f"Stages: {', '.join(STAGE_NAMES)}")
    ap.add_argument("--out", help="output directory (default: public/data/<id>)")
    ap.add_argument("--force", action="store_true", help="re-read the PBF even when the extract cache is current")
    ap.add_argument("--clean", action="store_true", help="delete this city's build cache first")
    args = ap.parse_args(argv)

    bbox = None
    if args.bbox:
        try:
            bbox = tuple(float(v) for v in args.bbox.split(","))
            assert len(bbox) == 4
        except (ValueError, AssertionError):
            raise SystemExit("--bbox needs four numbers: minLon,minLat,maxLon,maxLat")
    city = load_city(args.city, bbox=bbox, out_dir=args.out)
    stages = parse_stages(args.stages)
    cache = Cache(city.cache_dir)
    if args.clean and city.cache_dir.exists():
        shutil.rmtree(city.cache_dir)
    city.cache_dir.mkdir(parents=True, exist_ok=True)

    i0, i1, j0, j1 = city.tile_range
    print(f"city {city.id}: tiles i {i0}..{i1}, j {j0}..{j1} ({(i1 - i0 + 1) * (j1 - j0 + 1)} tiles)"
          + (" [bbox override]" if city.bbox_overridden else ""))
    print(f"  cache {_rel(city.cache_dir)}  output {_rel(city.out_dir)}")
    t_all = time.time()
    times: list[tuple[str, float]] = []

    if "extract" in stages:
        pbf = Path(args.pbf).resolve() if args.pbf else city.pbf_path
        if not pbf.exists():
            if args.pbf:
                raise SystemExit(f"{pbf} does not exist")
            download(city.cfg["source"]["pbfUrl"], pbf)
        t0 = time.time()
        if args.force or osm_extract.needs_extract(city, pbf):
            print(f"[extract] reading {_rel(pbf)}")
            osm_extract.run(city, pbf, log=print)
        else:
            print("[extract] cache is current (use --force to re-read the PBF)")
        times.append(("extract", time.time() - t0))
    elif not cache.has("meta"):
        raise SystemExit("the build cache has no extract yet: include the `extract` stage")

    for name, desc, fn in STAGES:
        if name not in stages:
            continue
        print(f"[{name}] {desc}")
        t0 = time.time()
        fn(city, cache, print)
        times.append((name, time.time() - t0))

    print("timing: " + ", ".join(f"{n} {t:.1f}s" for n, t in times) + f"; total {time.time() - t_all:.1f}s")
    if "chunks" in stages and city.out_dir.resolve() == (ROOT / "public" / "data" / city.id).resolve():
        print(f"next: node scripts/addresses.mjs --city={city.id}   (addresses.vwz, the search on the map, follows the chunks)")
    return 0


def _rel(p: Path) -> str:
    try:
        return str(Path(p).resolve().relative_to(ROOT))
    except ValueError:
        return str(p)


if __name__ == "__main__":
    sys.exit(main())
