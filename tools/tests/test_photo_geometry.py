"""The geometry of the photo packer (scripts/photos/geometry.py; docs/photos.md): pure functions, no files, no pictures."""
import importlib.util
import json
import math
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location('photo_geometry', ROOT / 'scripts' / 'photos' / 'geometry.py')
G = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(G)


def test_homography_takes_the_four_points_and_keeps_lines():
    src = [[0, 0], [1, 0], [1, 1], [0, 1]]
    dst = [[100, 50], [900, 80], [940, 700], [60, 640]]
    h = G.homography(src, dst)
    assert np.allclose(G.apply_h(h, np.array(src, dtype=float)), dst, atol=1e-6)
    # a straight line of the panel stays straight in the photograph
    a, b, c = G.apply_h(h, np.array([[0.1, 0.2], [0.5, 0.4], [0.9, 0.6]]))
    assert abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6
    # and back again
    inv = G.homography(dst, src)
    assert np.allclose(G.apply_h(inv, G.apply_h(h, np.array([[0.3, 0.7]]))), [[0.3, 0.7]], atol=1e-9)


def test_homography_of_a_rectangle_is_a_scale_and_a_shift():
    h = G.panel_to_photo([[10, 20], [110, 20], [110, 220], [10, 220]])
    assert np.allclose(h, [[100, 0, 10], [0, 200, 20], [0, 0, 1]], atol=1e-9)
    # t runs DOWN the photograph: the top of the panel is its first row
    assert np.allclose(G.apply_h(h, np.array([[0.5, 0.0]])), [[60, 20]])


def test_a_perspective_view_is_undone():
    # a square wall seen from the left: its far edge is shorter. The middle of the wall is where the diagonals cross.
    corners = [[0, 0], [600, 100], [600, 500], [0, 600]]
    mid = G.apply_h(G.panel_to_photo(corners), np.array([[0.5, 0.5]]))[0]
    # the diagonals (0,0)-(600,500) and (600,100)-(0,600) cross at x = 360, y = 300
    assert mid == pytest.approx([360, 300], abs=1e-6)
    assert mid[0] > 300  # not the middle of the picture: nearer to the far, shorter edge


def test_degenerate_corners_are_refused():
    with pytest.raises(Exception):
        G.homography([[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 0], [1, 1], [2, 2], [3, 3]])
    assert G.is_convex_quad([[0, 0], [10, 0], [10, 10], [0, 10]])
    assert not G.is_convex_quad([[0, 0], [10, 10], [10, 0], [0, 10]])  # a bow tie
    assert not G.is_convex_quad([[0, 0], [10, 0], [2, 2], [0, 10]])  # a dent
    assert not G.is_convex_quad([[0, 0], [5, 0], [10, 0], [0, 10]])  # three in a line


def test_output_size_keeps_the_real_proportions_and_never_invents_pixels():
    corners = [[0, 0], [2000, 0], [2000, 1000], [0, 1000]]
    assert G.source_size(corners) == (2000, 1000)
    assert G.output_size(corners, (4.0, 2.0)) == (1024, 512)
    assert G.output_size(corners, (2.0, 4.0), 1024) == (500, 1000)  # the photograph has only 1000 px for 4 m
    assert G.output_size(corners, (4.0, 2.0), 256) == (256, 128)
    small = [[0, 0], [200, 0], [200, 100], [0, 100]]
    assert G.output_size(small, (4.0, 2.0)) == (200, 100)
    w, h = G.output_size(small, (4.0, 2.0), 1024, upscale=2.0)
    assert (w, h) == (400, 200)


@pytest.mark.parametrize('shape', ['rect', 'arch', 'horseshoe', 'gable', 'keel', 'round', {'type': 'gable', 'shoulder': 0.32, 'cut': 0.168},
                                   {'type': 'horseshoe', 'jamb': 0.95}, {'type': 'arch', 'rise': 0.2}])
@pytest.mark.parametrize('aspect', [0.5, 0.878, 1.0, 1.6])
def test_outlines_are_closed_counter_clockwise_and_inside_the_square(shape, aspect):
    pts = G.outline(shape, aspect, 12)
    assert len(pts) >= 3
    assert G.polygon_area(pts) > 0.2
    for u, v in pts:
        assert 0 <= u <= 1 and 0 <= v <= 1
    assert all(math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6 for a, b in zip(pts, pts[1:] + pts[:1]))
    # they touch all four sides of their square, or the panel would be measured wrongly
    assert min(p[0] for p in pts) == pytest.approx(0, abs=0.03) and max(p[0] for p in pts) == pytest.approx(1, abs=0.03)
    assert min(p[1] for p in pts) == pytest.approx(0, abs=1e-9) and max(p[1] for p in pts) == pytest.approx(1, abs=1e-6)
    # and are symmetric about the upright axis
    mirror = sorted((round(1 - u, 4), round(v, 4)) for u, v in pts)
    assert mirror == sorted((round(u, 4), round(v, 4)) for u, v in pts)


def test_shapes_have_their_areas():
    assert G.polygon_area(G.outline('rect')) == pytest.approx(1)
    assert G.polygon_area(G.outline('round', 1.0, 32)) == pytest.approx(math.pi / 4, rel=0.01)
    # a round arch on a square panel: a half disc on a rectangle half as high
    assert G.polygon_area(G.outline('arch', 1.0, 32)) == pytest.approx(0.5 + math.pi / 8, rel=0.01)
    # a gable without shoulders is a triangle; the cut takes a segment of a circle away
    assert G.polygon_area(G.outline({'type': 'gable', 'shoulder': 0})) == pytest.approx(0.5)
    whole = G.polygon_area(G.outline({'type': 'gable', 'shoulder': 0.3}))
    assert whole == pytest.approx(0.3 + 0.35)
    cut = G.polygon_area(G.outline({'type': 'gable', 'shoulder': 0.3, 'cut': 0.168}, 1.0, 48))
    assert 0.09 < whole - cut < 0.125  # about two thirds of 1 x 0.168
    with pytest.raises(ValueError):
        G.outline('star')
    with pytest.raises(ValueError):
        G.outline({'type': 'poly', 'pts': [[0, 0], [1, 1]]})
    # a polygon given clockwise is turned round
    assert G.polygon_area(G.outline({'type': 'poly', 'pts': [[0, 0], [0, 1], [1, 1], [1, 0]]})) == pytest.approx(1)


def test_grid_dims_follow_the_proportions():
    assert G.grid_dims(1.0) == (5, 5)
    cols, rows = G.grid_dims(3.6 / 4.1)
    assert (cols, rows) == (5, 6)
    assert G.grid_dims(20.0) == (8, 1)
    assert G.grid_dims(0.01) == (1, 8)


def test_shelf_pack_keeps_gutters_and_fits():
    sizes = [(899, 1024), (768, 704), (768, 704), (300, 200), (64, 900)]
    w, h, at = G.shelf_pack(sizes, gutter=8, limit=2048)
    assert w <= 2048 and h <= 2048
    boxes = [(x - 8, y - 8, x + sw + 8, y + sh + 8) for (x, y), (sw, sh) in zip(at, sizes)]
    for b in boxes:
        assert b[0] >= 0 and b[1] >= 0 and b[2] <= w and b[3] <= h
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]:
            assert a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1], 'two panels overlap'
    assert G.shelf_pack([]) == (0, 0, [])
    with pytest.raises(ValueError):
        G.shelf_pack([(3000, 10)])
    with pytest.raises(ValueError):
        G.shelf_pack([(2000, 2000), (2000, 2000)])
    # the same panels, the same atlas
    assert G.shelf_pack(sizes) == G.shelf_pack(list(sizes))


def test_atlas_uv_counts_from_the_top_half_a_texel_in():
    assert G.atlas_uv(0, 0, 100, 50, 200, 100) == [0.0025, 0.005, 0.4975, 0.495]
    u0, v0, u1, v1 = G.atlas_uv(8, 8, 899, 1024, 1568, 1760)
    assert 0 < u0 < u1 < 1 and 0 < v0 < v1 < 1


def test_colours_go_there_and_back():
    c = np.linspace(0, 1, 33)
    assert np.allclose(G.linear_to_srgb(G.srgb_to_linear(c)), c, atol=1e-6)
    assert float(G.srgb_to_linear(np.array(0.5))) == pytest.approx(0.2140, abs=1e-3)
    assert G.hex_of(np.array([0.0, 1.0, 0.21586])) == '#00FF80'  # 128 of 255
    assert G.hex_of(np.array([-1.0, 2.0, 0.0])) == '#00FF00'


def test_fit_light_finds_a_slope_and_leaves_the_picture():
    yy, xx = np.mgrid[0:64, 0:96].astype(np.float64)
    slope = 0.5 * (xx / 95 - 0.5) + 0.2 * (yy / 63 - 0.5)
    rng = np.random.default_rng(7)
    detail = rng.normal(0, 0.05, slope.shape)  # the picture itself: no trend
    weight = np.ones(slope.shape, dtype=np.float32)
    got = G.fit_light(slope + detail + 1.7, weight, 1)
    assert abs(float(got.mean())) < 1e-6  # only the trend: the mean brightness is not its business
    assert np.abs(got - (slope - slope.mean())).max() < 0.02
    # a bowl needs the second order
    bowl = 0.4 * ((xx / 95 - 0.5) ** 2 + (yy / 63 - 0.5) ** 2)
    assert np.abs(G.fit_light(bowl, weight, 2) - (bowl - bowl.mean())).max() < 1e-3
    # what lies outside the mask does not count
    half = weight.copy()
    half[:, 48:] = 0
    wild = slope.copy()
    wild[:, 48:] = 99.0
    got = G.fit_light(wild, half, 1)
    assert np.abs((got[:, :48] - got[:, :48].mean()) - (slope[:, :48] - slope[:, :48].mean())).max() < 1e-3


def test_sources_are_whole_and_free():
    """scripts/photos/sources.json: every panel has what the packer and the credits need (the packer checks the files)."""
    spec = json.loads((ROOT / 'scripts' / 'photos' / 'sources.json').read_text(encoding='utf-8'))
    free = ('Public domain', 'CC0', 'CC BY 2.0', 'CC BY 2.5', 'CC BY 3.0', 'CC BY 4.0', 'CC BY-SA 2.0', 'CC BY-SA 2.5', 'CC BY-SA 3.0', 'CC BY-SA 4.0')
    for key, s in spec['sources'].items():
        for field in ('file', 'title', 'author', 'licence', 'licenceUrl', 'page', 'sha256'):
            assert s.get(field), f'{key}: no {field}'
        assert s['licence'].startswith(free), f'{key}: {s["licence"]} is not a free licence'
        assert len(s['sha256']) == 64
        assert s['page'].startswith('https://commons.wikimedia.org/wiki/File:')
    for city, landmarks in spec['cities'].items():
        for lm, entry in landmarks.items():
            for pid, p in entry['panels'].items():
                where = f'{city}/{lm}/{pid}'
                assert p['source'] in spec['sources'], where
                assert G.is_convex_quad(p['corners']), where
                assert len(p['metres']) == 2 and min(p['metres']) > 0, where
                assert p.get('shows'), where
                assert p.get('surface', 'mosaic') in ('mosaic', 'paint', 'relief', 'wood', 'metal', 'stone'), where
                aspect = p['metres'][0] / p['metres'][1]
                assert G.polygon_area(G.outline(p.get('shape', 'rect'), aspect)) > 0.2, where
