"""Per-tile output layers.

Every baking stage writes one *layer*: `{"<i>_<j>": {"<Tile field>": [objects...]}}`, already in the baked
format (tile-relative centimetres). Layers live in the build cache as `layer_<name>.json.gz`; the `chunks`
stage merges all of them into chunk files, concatenating the arrays of the same field.
"""
from __future__ import annotations

from collections import defaultdict

from .store import Cache

#: Tile fields in the order they are written (docs/data-format.md, "Chunk file").
TILE_FIELDS = ("buildings", "parts", "land", "roads", "water", "areas", "ways", "rails", "bridges", "barriers",
               "props", "pois")


class TileLayer:
    """Output of one stage: tile -> field -> list."""

    def __init__(self, name: str):
        self.name = name
        self.tiles: dict[tuple[int, int], dict[str, list]] = defaultdict(lambda: defaultdict(list))

    def add(self, i: int, j: int, field: str, obj) -> None:
        self.tiles[(i, j)][field].append(obj)

    def extend(self, i: int, j: int, field: str, objs) -> None:
        if objs:
            self.tiles[(i, j)][field].extend(objs)

    def count(self, field: str) -> int:
        return sum(len(t.get(field, ())) for t in self.tiles.values())

    def save(self, cache: Cache) -> None:
        data = {f"{i}_{j}": {f: v for f, v in fields.items() if v}
                for (i, j), fields in sorted(self.tiles.items())}
        cache.save_json(f"layer_{self.name}", {k: v for k, v in data.items() if v})

    @classmethod
    def load(cls, cache: Cache, name: str) -> "TileLayer":
        layer = cls(name)
        for key, fields in cache.load_json(f"layer_{name}").items():
            a, b = key.split("_")
            t = layer.tiles[(int(a), int(b))]
            for f, v in fields.items():
                t[f] = v
        return layer


def layer_names(cache: Cache) -> list[str]:
    """Names of all layers present in the cache."""
    return sorted(p.name[len("layer_"):-len(".json.gz")] for p in cache.dir.glob("layer_*.json.gz"))
