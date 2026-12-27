"""The packing and the surface of tools/relief.py: what src/world/relief/field.js reads back (tests/relief.field.test.js)."""
import base64
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import relief  # noqa: E402


def unpacked(text, h, w):
    b = np.frombuffer(base64.b64decode(text), np.uint8)
    z = b[: w * h].astype(np.int64) | (b[w * h:].astype(np.int64) << 8)
    return np.cumsum(np.cumsum(np.where(z & 1, -(z + 1) // 2, z // 2).reshape(h, w), 0), 1)


def test_packing_gives_every_value_back():
    r = np.random.default_rng(1)
    q = (7000 + 1500 * np.sin(np.arange(37) / 5)[None, :] + r.integers(0, 300, (23, 37))).astype(np.int64)
    q[4:9, 5:12] = 0
    assert np.array_equal(unpacked(relief.packed(q), 23, 37), q)


def test_surface_is_cut_from_south_west_to_north_east():
    g = np.zeros((3, 3))
    g[1, 1] = 8.0                                                     # one raised post
    at = lambda u, v: float(relief.tri(g, relief.E0 + 10 * u, relief.N0 + 10 * v))
    assert at(1, 1) == 8.0
    assert at(0.5, 0.5) == 4.0                                        # on the diagonal to it
    assert at(1.5, 0.5) == 0.0 and at(0.5, 1.5) == 0.0                # the other corners lie across a diagonal
    assert abs(at(0.75, 0.25) - 2.0) < 1e-12 and abs(at(0.25, 0.75) - 2.0) < 1e-12


def test_projection_is_that_of_the_data_format():
    f = relief.Frame({"origin": {"lat": 55.7539, "lon": 37.6208}})
    assert abs(f.n(56.7539) - 111319.49) < 0.01
    assert abs(f.e(38.6208) - 111319.49 * np.cos(np.radians(55.7539))) < 0.01
