"""City configuration, project paths and the bake window."""
from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from pathlib import Path

from .geo import Projection

#: Repository root (the directory that holds tools/, cities/, public/).
ROOT = Path(__file__).resolve().parents[2]

TILE_SIZE = 250       # metres, manifest.tileSize
CHUNK_TILES = 4       # tiles per chunk side unless city.json says otherwise (`chunkTiles`), manifest.chunkTiles
#: Features are extracted this far beyond the baked tiles, so that wall flags, bridges and
#: buffers near the edge see their neighbours.
EXTRACT_MARGIN = 400.0


@dataclass
class Bounds:
    """Axis-aligned rectangle in planar metres."""
    min_e: float
    min_n: float
    max_e: float
    max_n: float

    def expanded(self, d: float) -> "Bounds":
        return Bounds(self.min_e - d, self.min_n - d, self.max_e + d, self.max_n + d)

    def contains(self, other: "Bounds") -> bool:
        return (self.min_e <= other.min_e + 1e-6 and self.min_n <= other.min_n + 1e-6
                and self.max_e >= other.max_e - 1e-6 and self.max_n >= other.max_n - 1e-6)

    def as_tuple(self) -> tuple[float, float, float, float]:
        return (self.min_e, self.min_n, self.max_e, self.max_n)

    def as_dict(self) -> dict:
        return {"minE": round(self.min_e, 2), "minN": round(self.min_n, 2),
                "maxE": round(self.max_e, 2), "maxN": round(self.max_n, 2)}


@dataclass
class City:
    """A city directory (`cities/<id>`) plus everything derived from its city.json."""
    dir: Path
    cfg: dict
    id: str
    proj: Projection
    bbox: dict                       # minLat, minLon, maxLat, maxLon actually baked
    bounds: Bounds                   # bbox in planar metres
    tile_range: tuple[int, int, int, int]   # iMin, iMax, jMin, jMax (inclusive)
    bbox_overridden: bool = False
    out_dir: Path = field(default_factory=Path)
    cache_dir: Path = field(default_factory=Path)

    @property
    def style(self) -> dict:
        return self.cfg.get("style", {})

    @property
    def chunk_tiles(self) -> int:
        """Tiles per chunk side: `chunkTiles` of city.json (Moscow 2: 500 m files), else CHUNK_TILES."""
        return int(self.cfg.get("chunkTiles", CHUNK_TILES))

    @property
    def paint(self):
        """The colours that the words of the map stand for in this city (`paint` of city.json, colors.CityPaint)."""
        from .colors import CityPaint
        return CityPaint(self.cfg.get("paint"))

    @property
    def tile_bounds(self) -> Bounds:
        """The rectangle covered by the baked tiles (tile aligned, contains `bounds`)."""
        i0, i1, j0, j1 = self.tile_range
        return Bounds(i0 * TILE_SIZE, j0 * TILE_SIZE, (i1 + 1) * TILE_SIZE, (j1 + 1) * TILE_SIZE)

    @property
    def window(self) -> Bounds:
        """Extraction window: baked tiles plus EXTRACT_MARGIN."""
        return self.tile_bounds.expanded(EXTRACT_MARGIN)

    def tiles(self):
        i0, i1, j0, j1 = self.tile_range
        for j in range(j0, j1 + 1):
            for i in range(i0, i1 + 1):
                yield (i, j)

    @property
    def pbf_path(self) -> Path:
        return ROOT / self.cfg["source"]["pbfCache"]


def load_city(city_dir: str | Path, bbox: tuple[float, float, float, float] | None = None,
              out_dir: str | Path | None = None) -> City:
    """Load `cities/<id>/city.json`.

    `bbox` = (minLon, minLat, maxLon, maxLat) overrides the configured bbox (test bakes). An overridden
    bake writes to `.cache/bake/<id>/` unless `out_dir` is given, so it can never clobber the committed data.
    """
    city_dir = Path(city_dir).resolve()
    with open(city_dir / "city.json", encoding="utf-8") as f:
        cfg = json.load(f)
    cid = cfg["id"]
    proj = Projection(cfg["origin"]["lat"], cfg["origin"]["lon"])
    b = dict(cfg["bbox"])
    overridden = bbox is not None
    if overridden:
        b = {"minLon": bbox[0], "minLat": bbox[1], "maxLon": bbox[2], "maxLat": bbox[3]}
    if not (b["minLon"] < b["maxLon"] and b["minLat"] < b["maxLat"]):
        raise ValueError(f"empty bbox {b}")
    e0, n0 = proj.to_en(b["minLon"], b["minLat"])
    e1, n1 = proj.to_en(b["maxLon"], b["maxLat"])
    bounds = Bounds(e0, n0, e1, n1)
    eps = 1e-6
    tile_range = (math.floor(e0 / TILE_SIZE), math.floor((e1 - eps) / TILE_SIZE),
                  math.floor(n0 / TILE_SIZE), math.floor((n1 - eps) / TILE_SIZE))
    if out_dir is not None:
        out = Path(out_dir).resolve()
    elif overridden:
        out = ROOT / ".cache" / "bake" / cid
    else:
        out = ROOT / "public" / "data" / cid
    cache = ROOT / ".cache" / "build" / (cid + ("-bbox" if overridden else ""))
    return City(dir=city_dir, cfg=cfg, id=cid, proj=proj,
                bbox={"minLat": b["minLat"], "minLon": b["minLon"], "maxLat": b["maxLat"], "maxLon": b["maxLon"]},
                bounds=bounds, tile_range=tile_range, bbox_overridden=overridden, out_dir=out, cache_dir=cache)
