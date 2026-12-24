"""Wall colours of the tags as facade paints (vw.colors.wall_paint, docs/style/architecture.md 5.2 and 5.6)."""
import colorsys

from vw.colors import PAINTS, WALL_SAT_MAX, WALL_VAL_MAX, WALL_VAL_MIN, normalize_color, wall_paint


def hsv(c):
    return colorsys.rgb_to_hsv(*(int(c[k:k + 2], 16) / 255.0 for k in (1, 3, 5)))


def test_keywords_become_city_paints():
    # Дом причта (OSM 69103998) is tagged `aqua`: the baroque azure, not #00ffff
    assert wall_paint("aqua") == PAINTS["B3"] == "#8db7d6"
    assert wall_paint("cyan") == PAINTS["B3"]
    assert wall_paint("blue") == PAINTS["B1"]          # the pale blue plaster
    assert wall_paint("yellow") == PAINTS["Y3"]        # the light ochre, "Petersburg yellow"
    assert wall_paint("red") == PAINTS["R4"]
    assert wall_paint("firebrick") == PAINTS["brick"]
    assert wall_paint("green") == PAINTS["G2"]
    assert wall_paint("white") == PAINTS["W1"]         # never a pure white wall plane
    assert wall_paint("grey") == wall_paint("gray") == PAINTS["N2"]


def test_keyword_spellings():
    assert wall_paint("Light Grey") == wall_paint("light_grey") == wall_paint("lightgrey") == PAINTS["N1"]
    assert wall_paint("rose") == PAINTS["R6"]          # not a CSS name, used in OSM
    assert wall_paint("cream") == PAINTS["W2"]
    assert wall_paint("yellow;white") == PAINTS["Y3"]  # first of a list
    assert wall_paint("no such colour") is None
    assert wall_paint("") is None
    assert wall_paint(None) is None


def test_every_keyword_is_a_palette_paint_within_reason():
    from vw.colors import _WALL_NAMES
    for name, pid in _WALL_NAMES.items():
        assert pid in PAINTS, name
        h, s, v = hsv(PAINTS[pid])
        assert s <= 0.7 and 0.35 <= v <= 0.95, name


def test_hex_is_clamped_to_the_plaster_range():
    for raw in ("#ed6451", "#6ccbec", "#e7cb53", "#ffe0a0", "#32402f", "#000000", "#fafafa", "rgb(250, 180, 160)"):
        c = wall_paint(raw)
        h, s, v = hsv(c)
        assert s <= WALL_SAT_MAX + 0.01 and WALL_VAL_MIN - 0.01 <= v <= WALL_VAL_MAX + 0.01, (raw, c)
    # the hue of a hex value is kept
    h0 = hsv(normalize_color("#ed6451"))[0]
    assert abs(hsv(wall_paint("#ed6451"))[0] - h0) < 0.01


def test_plaster_colours_pass_unchanged():
    for raw in ("#ae9e82", "#8a7b5b", "#d9c8a6", "#b5ac9e", "#a3b79c"):
        assert wall_paint(raw) == normalize_color(raw)


def test_greens_and_blues_stay_in_the_palette():
    # Nevsky 4 is tagged #d8faaf, a lime no plaster has: a pale pistachio of the same hue, no brighter than G1 .. G6
    h, s, v = hsv(wall_paint("#d8faaf"))
    assert abs(h - hsv("#d8faaf")[0]) < 0.01 and s <= 0.26 and v <= 0.825
    h, s, v = hsv(wall_paint("#6ccbec"))
    assert abs(h - hsv("#6ccbec")[0]) < 0.01 and s <= 0.43 and v <= 0.885
    # what the palette itself holds passes
    for pid in ("G1", "G2", "G3", "G4", "G5", "G6", "B1", "B2", "B3"):
        assert wall_paint(PAINTS[pid]) == PAINTS[pid], pid
    assert wall_paint("#86b6dc") == "#86b6dc"             # the blue of Smolny


def test_pure_screen_colours_are_hues():
    assert wall_paint("#00ffff") == PAINTS["B3"]
    assert wall_paint("#ff0000") == PAINTS["R4"]
    assert wall_paint("#00ff00") == PAINTS["G2"]
    assert wall_paint("rgb(250, 10, 10)") == PAINTS["R4"]


def test_gilding_on_parts_is_kept():
    assert wall_paint("gold", gilt_ok=True) == "#ffd700"
    assert wall_paint("#e7cb53", gilt_ok=True) == "#e7cb53"
    assert wall_paint("gold") == PAINTS["Y4"]             # a whole building is not gilt
    assert wall_paint("yellow", gilt_ok=True) == PAINTS["Y3"]   # a named yellow is paint, not gold
