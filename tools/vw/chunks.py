"""Stage `chunks`: merge every tile layer of the build cache into the baked chunk files."""
from __future__ import annotations

import gzip
import io
import json
import os
from collections import defaultdict
from pathlib import Path

from . import FORMAT
from .config import CHUNK_TILES, City
from .geo import chunk_of
from .store import Cache
from .tiles import TILE_FIELDS, TileLayer, layer_names

#: layers are merged in this order; layers not listed (added by later stages) follow alphabetically
LAYER_ORDER = ("ground", "buildings", "features")


def write_vwz(path: Path, obj) -> int:
    """Write gzip(JSON) deterministically (no timestamp, no file name in the header). Returns the size."""
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    buf = io.BytesIO()
    with gzip.GzipFile(filename="", mode="wb", fileobj=buf, compresslevel=9, mtime=0) as gz:
        gz.write(raw)
    data = buf.getvalue()
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)
    return len(data)


def read_vwz(path: Path):
    """Read a .vwz file: gzip(JSON), or plain JSON when a host already decompressed it."""
    data = Path(path).read_bytes()
    if data[:2] == b"\x1f\x8b":
        data = gzip.decompress(data)
    return json.loads(data.decode("utf-8"))


def run(city: City, cache: Cache, log=print) -> dict:
    names = layer_names(cache)
    ordered = [n for n in LAYER_ORDER if n in names] + [n for n in names if n not in LAYER_ORDER]
    tiles: dict[tuple[int, int], dict] = {}
    i0, i1, j0, j1 = city.tile_range
    for name in ordered:
        layer = TileLayer.load(cache, name)
        for (i, j), fields in layer.tiles.items():
            if not (i0 <= i <= i1 and j0 <= j <= j1):
                continue
            t = tiles.setdefault((i, j), {})
            for f, v in fields.items():
                if v:
                    t.setdefault(f, []).extend(v)
    chunks: dict[tuple[int, int], dict] = defaultdict(dict)
    counts: dict[str, int] = defaultdict(int)
    for (i, j) in sorted(tiles):
        fields = tiles[(i, j)]
        tile = {"i": i, "j": j}
        for f in list(TILE_FIELDS) + sorted(k for k in fields if k not in TILE_FIELDS):
            if fields.get(f):
                tile[f] = fields[f]
                counts[f] += len(fields[f])
        if len(tile) > 2:
            chunks[chunk_of(i, j, CHUNK_TILES)][f"{i}_{j}"] = tile
    out = city.out_dir / "chunks"
    out.mkdir(parents=True, exist_ok=True)
    keys = []
    total = 0
    largest = (0, "")
    for (ci, cj) in sorted(chunks):
        key = f"{ci}_{cj}"
        size = write_vwz(out / f"{key}.vwz", {"format": FORMAT, "ci": ci, "cj": cj, "tiles": chunks[(ci, cj)]})
        keys.append(key)
        total += size
        if size > largest[0]:
            largest = (size, key)
    stale = [p for p in out.glob("*.vwz") if p.stem not in set(keys)]
    for p in stale:
        p.unlink()
    info = {"chunks": keys, "counts": dict(counts), "bytes": total, "largest": {"key": largest[1], "bytes": largest[0]},
            "layers": ordered}
    cache.save_json("chunks_info", info)
    log(f"  chunks: {len(keys)} files, {total / 1e6:.2f} MB, largest {largest[1]} = {largest[0] / 1e3:.0f} kB"
        + (f"; removed {len(stale)} stale" if stale else "") + f" (layers: {', '.join(ordered)}) -> {out}")
    return info
