"""Projection, tile arithmetic and coordinate quantisation (docs/data-format.md, "Coordinates")."""
from __future__ import annotations

import math

import numpy as np

EARTH_R = 6378137.0


class Projection:
    """Local planar projection: metres east / north of the city origin."""

    def __init__(self, lat0: float, lon0: float):
        self.lat0 = float(lat0)
        self.lon0 = float(lon0)
        self.kx = EARTH_R * math.cos(math.radians(self.lat0)) * math.pi / 180.0
        self.ky = EARTH_R * math.pi / 180.0

    def to_en(self, lon, lat):
        """(lon, lat) degrees -> (e, n) metres. Works on scalars and numpy arrays."""
        return (lon - self.lon0) * self.kx, (lat - self.lat0) * self.ky

    def to_lonlat(self, e, n):
        return e / self.kx + self.lon0, n / self.ky + self.lat0

    def transform_coords(self, coords: np.ndarray) -> np.ndarray:
        """For shapely.transform: an (N, 2) array of lon/lat -> e/n."""
        out = np.empty_like(coords, dtype=float)
        out[:, 0] = (coords[:, 0] - self.lon0) * self.kx
        out[:, 1] = (coords[:, 1] - self.lat0) * self.ky
        return out


def tile_of(e: float, n: float, tile: float) -> tuple[int, int]:
    """Tile (i, j) containing the planar point."""
    return math.floor(e / tile), math.floor(n / tile)


def chunk_of(i: int, j: int, chunk_tiles: int) -> tuple[int, int]:
    return i // chunk_tiles, j // chunk_tiles   # floor division, also for negatives


def tile_key(i: int, j: int) -> str:
    return f"{i}_{j}"


def parse_key(key: str) -> tuple[int, int]:
    a, b = key.split("_")
    return int(a), int(b)


def quantize(v: float, origin: float) -> int:
    """Metres -> integer centimetres relative to `origin` (the tile's south-west corner)."""
    return int(round((v - origin) * 100.0))


def point_in_tile(e: float, n: float, tile: float) -> tuple[tuple[int, int], int, int]:
    """Tile of a planar point and its integer centimetres in that tile, always in [0, tile·100).

    A point that rounds onto the far edge of its tile (x or y = tile·100) belongs to the next tile at 0."""
    i, j = math.floor(e / tile), math.floor(n / tile)
    x, y = int(round((e - i * tile) * 100.0)), int(round((n - j * tile) * 100.0))
    lim = int(round(tile * 100))
    if x >= lim:
        i, x = i + 1, x - lim
    if y >= lim:
        j, y = j + 1, y - lim
    return (i, j), x, y


def wrap_bearing(d: float, period: float = 360.0, ndigits: int = 1) -> float:
    """`d` rounded and wrapped into the half-open range [0, period) (period 180 for axes: roads, gates)."""
    r = round(d % period, ndigits)
    return 0.0 if r >= period else r


def bearing_deg(de: float, dn: float) -> float:
    """Compass bearing (0 = north, 90 = east) of the planar direction (de, dn)."""
    return (math.degrees(math.atan2(de, dn)) + 360.0) % 360.0


def stable_hash(*parts) -> int:
    """Deterministic 32-bit hash of integers / strings (FNV-1a). Used instead of random numbers."""
    h = 0x811C9DC5
    for p in parts:
        for b in str(p).encode("utf-8") + b"\x1f":
            h ^= b
            h = (h * 0x01000193) & 0xFFFFFFFF
    # final avalanche (murmur3 fmix32) so that consecutive ids decorrelate
    h ^= h >> 16
    h = (h * 0x85EBCA6B) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 0xC2B2AE35) & 0xFFFFFFFF
    h ^= h >> 16
    return h


def unit_hash(*parts) -> float:
    """Deterministic value in [0, 1)."""
    return stable_hash(*parts) / 4294967296.0
