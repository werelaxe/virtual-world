"""far.vwz footprints and the overview picture's palette."""
import pytest
from shapely.geometry import Point, Polygon, box

from vw import far, overview


def test_simplify_closes_small_courtyards_and_keeps_large_ones():
    house = Polygon(box(0, 0, 60, 40).exterior, [box(5, 5, 15, 15).exterior, box(25, 10, 50, 30).exterior])
    s = far.simplify_footprint(house)
    assert len(s.interiors) == 1                         # the 100 m2 yard is closed, the 500 m2 one stays
    assert s.area == pytest.approx(60 * 40 - 25 * 20)


def test_simplify_drops_detail_but_not_small_volumes():
    # a wall with a 1 m jog every few metres: the jogs go
    pts = [(0, 0), (20, 0), (20, 0.6), (40, 0.6), (40, 0), (60, 0), (60, 30), (0, 30)]
    s = far.simplify_footprint(Polygon(pts))
    assert len(s.exterior.coords) - 1 == 4
    # a spire 2 m across keeps its shape (the tolerance shrinks with the footprint)
    spire = Point(0, 0).buffer(1.0, quad_segs=4)
    s = far.simplify_footprint(spire)
    assert s is not None and s.area > 0.8 * spire.area and len(s.exterior.coords) - 1 >= 6
    assert far.simplify_footprint(Polygon()) is None


def test_far_object_fields():
    a = {"id": 5, "h": 20.0, "mh": 0, "lv": 5, "rs": "hipped", "rh": 3.0, "era": "historic", "c": "#aabbcc",
         "n": "Дом", "wf": [[1]], "ar": "eclectic", "yr": 1890}
    o = far.far_object(a, box(260, 10, 300, 40), (1, 0))
    assert o == {"id": 5, "h": 20.0, "lv": 5, "rs": "hipped", "rh": 3.0, "c": "#aabbcc", "ar": "eclectic",
                 "era": "historic", "p": [[5000, 1000, 5000, 4000, 1000, 4000, 1000, 1000]]}
    assert far.far_object(a, box(260, 10, 300, 40), (1, 0), mh=4.0)["mh"] == 4.0


def test_build_folds_carved_halves_and_drops_minor_parts():
    def rec(rid, g, part=0, **a):
        return {"id": rid, "part": part, "tile": [0, 0], "g": g,
                "a": {"id": rid, "h": 12.0, "lv": 3, "rs": "flat", "rh": 0.0, "era": "modern", **a}}
    resolved = [
        rec(1, box(0, 0, 30, 10), hp=1),                                          # carved, no real parts
        rec(1, box(0, 0, 12, 10), part=1, b=1, tn=1, h=4.0),
        rec(1, box(16, 0, 30, 10), part=1, b=1, tn=1, h=4.0),
        {**rec(1, box(0, 0, 30, 10), part=1, b=1, tn=2, mh=4.0), "mh0": 0.0},
        rec(2, box(50, 0, 90, 30), hp=1, h=40.0),                                 # a church with real parts
        rec(21, box(50, 0, 90, 30), part=1, b=2, h=15.0),
        rec(22, box(65, 10, 75, 20), part=1, b=2, h=40.0, mh=15.0, rs="dome", rh=6.0),
        rec(23, box(51, 1, 53, 3), part=1, b=2, h=17.0, mh=15.0),                 # a 4 m2 turret 2 m tall: dropped
        rec(24, box(86, 26, 88, 28), part=1, b=2, h=30.0, mh=15.0),               # a 4 m2 pinnacle 15 m tall: kept
        rec(3, box(100, 0, 110, 10)),                                             # a plain building
    ]
    doc, stats = far.build(resolved)
    ids = sorted(o["id"] for o in doc["tiles"]["0_0"])
    assert ids == [1, 3, 21, 22, 24]
    one = next(o for o in doc["tiles"]["0_0"] if o["id"] == 1)
    assert one["h"] == 12.0 and "mh" not in one and one["p"] == [[3000, 0, 3000, 1000, 0, 1000, 0, 0]]
    dome = next(o for o in doc["tiles"]["0_0"] if o["id"] == 22)
    assert dome["mh"] == 15.0 and dome["rs"] == "dome"


def test_palette_keeps_opaque_pixels_opaque():
    from PIL import Image
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    px = img.load()
    for y in range(64):
        for x in range(64):
            if x < 20:
                px[x, y] = (10, 20, 30, 0)               # water, whatever colour it has
            elif x == 20:
                px[x, y] = (170, 166, 158, 70 if y < 32 else 150)    # shore pixels
            elif x < 40:
                px[x, y] = (170, 166, 158, 255)
            else:
                px[x, y] = (100 + x, 150, 90, 255)
    pal, trns = overview.to_palette(img)
    assert pal.mode == "P" and len(trns) == overview.N_OPAQUE + overview.N_SHORE * len(overview.SHORE_ALPHA) + 1
    pal.info["transparency"] = trns
    import io
    buf = io.BytesIO()
    pal.save(buf, format="PNG", transparency=trns)
    back = Image.open(io.BytesIO(buf.getvalue())).convert("RGBA")
    assert back.getpixel((5, 5)) == overview.WATER_RGB + (0,)
    assert back.getpixel((20, 5))[3] == 64 and back.getpixel((20, 40))[3] == 128     # the nearest shore level
    assert back.getpixel((30, 5))[3] == 255 and back.getpixel((50, 5))[3] == 255
    r, g, b, _ = back.getpixel((30, 5))
    assert abs(r - 170) <= 6 and abs(g - 166) <= 6 and abs(b - 158) <= 6


def test_overview_pixel_grid():
    assert overview._pixels_per_tile(45, 37) == 91       # Saint Petersburg: 4095 x 3367 px
    assert overview._pixels_per_tile(2, 2) == 500        # a test bake is not drawn finer than 0.5 m per pixel
    assert overview._pixels_per_tile(5000, 10) == 1
