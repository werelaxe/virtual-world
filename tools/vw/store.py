"""Build cache I/O.

Everything under `.cache/build/<id>/` is gzip-compressed JSON written by this pipeline (never pickle: the
cache derives from untrusted input and must stay inert data). Geometries are stored as hex WKB in planar
metres under the key "wkb" and come back as shapely objects under the key "g".
"""
from __future__ import annotations

import gzip
import io
import json
import os
from pathlib import Path

import numpy as np
import shapely


def write_json_gz(path: Path, obj, level: int = 1) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    with open(tmp, "wb") as raw:
        # mtime=0 and no file name in the header: identical input gives identical bytes
        with gzip.GzipFile(filename="", mode="wb", fileobj=raw, compresslevel=level, mtime=0) as gz:
            with io.TextIOWrapper(gz, encoding="utf-8") as tw:
                json.dump(obj, tw, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def read_json_gz(path: Path):
    with gzip.open(path, "rt", encoding="utf-8") as f:
        return json.load(f)


def save_features(path: Path, records: list[dict]) -> None:
    """Save feature records. A record's "g" (shapely geometry) is written as "wkb" (hex)."""
    geoms = [r.get("g") for r in records]
    has = [g is not None for g in geoms]
    hexes = shapely.to_wkb(np.array([g for g in geoms if g is not None], dtype=object), hex=True) if any(has) else []
    out = []
    k = 0
    for r, h in zip(records, has):
        d = {key: val for key, val in r.items() if key != "g"}
        if h:
            d["wkb"] = hexes[k]
            k += 1
        out.append(d)
    write_json_gz(path, out)


def load_features(path: Path) -> list[dict]:
    """Load feature records written by `save_features`; "wkb" becomes a shapely geometry under "g"."""
    records = read_json_gz(path)
    idx = [k for k, r in enumerate(records) if "wkb" in r]
    if idx:
        geoms = shapely.from_wkb([records[k].pop("wkb") for k in idx])
        for k, g in zip(idx, geoms):
            records[k]["g"] = g
    return records


class Cache:
    """The per-city build cache directory with named layers."""

    def __init__(self, directory: Path):
        self.dir = Path(directory)

    def path(self, name: str) -> Path:
        return self.dir / f"{name}.json.gz"

    def has(self, name: str) -> bool:
        return self.path(name).exists()

    def save(self, name: str, records: list[dict]) -> None:
        save_features(self.path(name), records)

    def load(self, name: str) -> list[dict]:
        p = self.path(name)
        if not p.exists():
            raise FileNotFoundError(f"cache layer '{name}' is missing ({p}); run the stage that produces it")
        return load_features(p)

    def save_json(self, name: str, obj) -> None:
        write_json_gz(self.path(name), obj)

    def load_json(self, name: str):
        p = self.path(name)
        if not p.exists():
            raise FileNotFoundError(f"cache file '{name}' is missing ({p}); run the stage that produces it")
        return read_json_gz(p)
