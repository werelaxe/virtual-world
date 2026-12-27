"""Colour normalisation: OSM colour tags (CSS names, hex) -> "#rrggbb"."""
from __future__ import annotations

import colorsys
import re

from PIL import ImageColor

from .geo import unit_hash

_HEX3 = re.compile(r"^#?([0-9a-f])([0-9a-f])([0-9a-f])$")
_HEX6 = re.compile(r"^#?([0-9a-f]{6})$")
_RGB = re.compile(r"^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$")

# CSS colour names (PIL carries the CSS3 table) plus a few spellings met in OSM
_NAMES = {k.lower(): v for k, v in ImageColor.colormap.items()}
_EXTRA = {"light_grey": "#d3d3d3", "light_gray": "#d3d3d3", "dark_grey": "#a9a9a9", "dark_gray": "#a9a9a9",
          "light_brown": "#b5651d", "dark_brown": "#5c4033", "light_blue": "#add8e6", "dark_blue": "#00008b",
          "light_green": "#90ee90", "dark_green": "#006400", "light_yellow": "#ffffe0", "dark_red": "#8b0000",
          "cream": "#fffdd0", "sand": "#c2b280", "ochre": "#cc7722", "terracotta": "#e2725b", "brick": "#9b4a3c"}


def normalize_color(v) -> str | None:
    """Return "#rrggbb" (lower case) or None when the value is not a recognisable colour."""
    if v is None:
        return None
    s = str(v).strip().lower()
    if not s:
        return None
    s = s.split(";")[0].strip()
    m = _HEX6.match(s)
    if m:
        return "#" + m.group(1)
    m = _HEX3.match(s)
    if m and (s.startswith("#") or not s.isalpha()):
        return "#" + "".join(c * 2 for c in m.groups())
    key = s.replace(" ", "").replace("-", "")
    c = _NAMES.get(key)
    if c is None:
        c = _EXTRA.get(s.replace(" ", "_").replace("-", "_"))
    if c is not None:
        if isinstance(c, tuple):
            return "#%02x%02x%02x" % c[:3]
        c = c.lower()
        m = _HEX6.match(c)
        if m:
            return "#" + m.group(1)
        m = _HEX3.match(c)
        if m:
            return "#" + "".join(ch * 2 for ch in m.groups())
    m = _RGB.match(s)
    if m:
        r, g, b = (min(255, int(x)) for x in m.groups())
        return "#%02x%02x%02x" % (r, g, b)
    return None


# --------------------------------------------------------------------------------------------- wall paints
#
# OpenStreetMap wall colours are mostly CSS keywords (`red` #ff0000, `aqua` #00ffff, `yellow` #ffff00) or hex
# values picked on a screen. Baked as they are, they draw neon blocks. A keyword names a hue, not a paint: it
# becomes the paint of docs/style/architecture.md 5.2 that a Petersburg house of that hue wears. A hex value
# keeps its hue but is clamped to the plaster range (5.6: HSV saturation at most 0.55, value at most 0.92; and
# not darker than the graphite plaster N6, value 0.40, less a margin for dark granite and glass).

PAINTS = {
    "Y1": "#e8d9b0", "Y2": "#e6d08c", "Y3": "#e0bf72", "Y4": "#d6a852", "Y5": "#c9973f", "Y7": "#cdbf98",
    "Y8": "#d8c39a", "R1": "#e6c3b2", "R2": "#d9a48a", "R3": "#c27e62", "R4": "#a9503f", "R5": "#8e4338",
    "R6": "#c9a09a", "G1": "#bcd0bc", "G2": "#a3b79c", "G3": "#9aa693", "G4": "#8fbfae", "G5": "#8f9370",
    "G6": "#c3cca0", "B1": "#b9ccd9", "B2": "#9db0bf", "B3": "#8db7d6", "N1": "#d3d1c9", "N2": "#a7abac",
    "N3": "#b5ac9e", "N4": "#9b978d", "N5": "#7a7873", "N6": "#66655f", "W1": "#efece2", "W2": "#eadfc4",
    "W3": "#d9c8a6", "M1": "#a88668", "M2": "#8d6f5a", "M4": "#9c8257", "L1": "#b7adb5",
    "brick": "#9b4b3a",    # facing brick, red (5.5)
}

# keyword (lower case, without spaces, "_" and "-") -> paint id of PAINTS
_WALL_NAMES = {
    # whites and creams: the wall plane is never pure white (5.6); lime white, cream, beige
    "white": "W1", "snow": "W1", "whitesmoke": "W1", "ghostwhite": "W1", "floralwhite": "W1", "ivory": "W1",
    "seashell": "W1", "mintcream": "W1", "honeydew": "W1", "linen": "W2", "oldlace": "W2", "cornsilk": "W2",
    "cream": "W2", "antiquewhite": "W2", "bisque": "W2", "blanchedalmond": "W2", "papayawhip": "W2",
    "beige": "W3",
    # yellows: the ochre family; "yellow" is the light ochre, the Petersburg yellow
    "yellow": "Y3", "lightyellow": "Y2", "lemonchiffon": "Y1", "lightgoldenrodyellow": "Y1", "palegoldenrod": "Y2",
    "khaki": "Y2", "darkkhaki": "Y7", "gold": "Y4", "goldenrod": "Y4", "darkgoldenrod": "Y5", "ochre": "Y4",
    "orange": "Y4", "darkorange": "Y5", "wheat": "Y1", "moccasin": "Y1", "navajowhite": "Y1", "burlywood": "Y8",
    "tan": "Y8", "sand": "Y8",
    # reds and pinks: brick, Pompeian red, terracotta, salmon, pale pink
    "red": "R4", "crimson": "R4", "darkred": "R5", "maroon": "R5", "firebrick": "brick", "brick": "brick",
    "indianred": "R3", "terracotta": "R3", "tomato": "R3", "orangered": "R3", "sienna": "R3", "chocolate": "R3",
    "salmon": "R2", "darksalmon": "R2", "lightsalmon": "R2", "coral": "R2", "sandybrown": "R2",
    "lightcoral": "R6", "rosybrown": "R6", "rose": "R6", "hotpink": "R6", "deeppink": "R6", "palevioletred": "R6",
    "mediumvioletred": "R5", "pink": "R1", "lightpink": "R1", "mistyrose": "R1", "lavenderblush": "R1",
    "peachpuff": "R1",
    # browns
    "brown": "M2", "saddlebrown": "M2", "darkbrown": "M2", "lightbrown": "M1", "peru": "M4",
    # greens: sage, sibirka, grey-green, olive, the sea green of the Winter Palace family
    "green": "G2", "limegreen": "G2", "darkseagreen": "G2", "darkgreen": "G3", "forestgreen": "G3",
    "lime": "G1", "lightgreen": "G1", "palegreen": "G1", "olive": "G5", "olivedrab": "G5", "darkolivegreen": "G5",
    "yellowgreen": "G6", "greenyellow": "G6", "lawngreen": "G6", "chartreuse": "G6", "seagreen": "G4",
    "mediumseagreen": "G4", "springgreen": "G4", "mediumspringgreen": "G4", "aquamarine": "G4",
    "mediumaquamarine": "G4", "teal": "G4", "darkcyan": "G4", "turquoise": "G4", "mediumturquoise": "G4",
    "lightseagreen": "G4",
    # blues: "blue" is the pale blue plaster; cyan and sky blues the baroque azure
    "blue": "B1", "lightblue": "B1", "powderblue": "B1", "lightsteelblue": "B1", "aliceblue": "B1",
    "lightcyan": "B1", "paleturquoise": "B1", "azure": "B3", "skyblue": "B3", "lightskyblue": "B3",
    "deepskyblue": "B3", "cyan": "B3", "aqua": "B3", "darkturquoise": "B3", "cornflowerblue": "B3",
    "dodgerblue": "B3", "royalblue": "B2", "steelblue": "B2", "cadetblue": "B2", "mediumblue": "B2",
    "darkblue": "B2", "navy": "B2", "midnightblue": "B2", "slategray": "B2", "slategrey": "B2",
    "lightslategray": "B2", "lightslategrey": "B2",
    # violets: lilac-grey
    "purple": "L1", "violet": "L1", "magenta": "L1", "fuchsia": "L1", "orchid": "L1", "plum": "L1",
    "thistle": "L1", "lavender": "L1", "mediumpurple": "L1", "mediumorchid": "L1", "darkviolet": "L1",
    "darkorchid": "L1", "darkmagenta": "L1", "blueviolet": "L1", "indigo": "L1", "rebeccapurple": "L1",
    "slateblue": "L1", "mediumslateblue": "L1", "darkslateblue": "L1",
    # greys
    "grey": "N2", "gray": "N2", "lightgrey": "N1", "lightgray": "N1", "silver": "N1", "gainsboro": "N1",
    "darkgrey": "N5", "darkgray": "N5", "dimgrey": "N5", "dimgray": "N5", "darkslategrey": "N6",
    "darkslategray": "N6", "black": "N6",
}

_GILT_NAMES = {"gold", "goldenrod", "darkgoldenrod"}   # on a part: gilding, kept as it is

WALL_SAT_MAX = 0.55    # architecture.md 5.6
WALL_VAL_MAX = 0.92    # architecture.md 5.6
WALL_VAL_MIN = 0.35    # N6 graphite plaster is 0.40; a little lower for dark granite and dark glass

#: tighter where the palette of 5.2 is: (hue from, to, degrees; saturation, value at most). Its greens end at the
#: pistachio G6 and the sea green G4, its blues at the azure B3: a mapper's #d8faaf (Nevsky 4) is a lime otherwise.
PALE_HUES = ((65.0, 150.0, 0.25, 0.82), (175.0, 260.0, 0.42, 0.88))


def _hsv(c: str) -> tuple[float, float, float]:
    r, g, b = (int(c[k:k + 2], 16) / 255.0 for k in (1, 3, 5))
    return colorsys.rgb_to_hsv(r, g, b)


def _hex(h: float, s: float, v: float) -> str:
    return "#%02x%02x%02x" % tuple(int(round(x * 255)) for x in colorsys.hsv_to_rgb(h, s, v))


def _family_paint(hue: float, val: float) -> str:
    """Paint id for a pure colour of this hue (degrees) and HSV value."""
    dark = val < 0.55
    if hue < 12 or hue >= 345:
        return "R5" if dark else "R4"
    if hue < 35:
        return "M2" if dark else "R3"
    if hue < 50:
        return "M4" if dark else "Y4"
    if hue < 70:
        return "G5" if dark else "Y3"
    if hue < 150:
        return "G3" if dark else "G2"
    if hue < 175:
        return "G4"
    if hue < 200:
        return "B2" if dark else "B3"
    if hue < 255:
        return "B2" if dark else "B1"
    return "L1"


def is_gilt(c: str) -> bool:
    """True for a colour the runtime reads as gilding (hue 36-62 degrees, saturated, bright; geom/roofscape.js)."""
    h, s, v = _hsv(c)
    return 36.0 <= h * 360.0 <= 62.0 and s > 0.55 and v > 0.7


def _word(v) -> str:
    """A colour value as the tables spell it: lower case, the first of a list, no spaces, "_" or "-"."""
    return str(v).strip().lower().split(";")[0].strip().replace(" ", "").replace("_", "").replace("-", "")


class CityPaint:
    """The paint tables of a city: `paint` of city.json (docs/data-format.md, "City paints"). All keys are optional:

        "paint": { "walls": {"yellow": "#e6c479", "#ec8859": "#a85c49"},   // word or hex of the map -> colour
                   "wallsBrick": {"red": "#9b4a38"},                       // the same on a building of brick
                   "roofs": {"green": "#5e7f6b"},
                   "wallSatMax": 0.35,         // walls whose colour is not in the table: HSV saturation at most
                   "roofGreen": [0.26, 0.5],   // green roofs not in the table: saturation and value at most
                   "roofShares": {"pitched": {"#b3b8ba": 0.42, ...}, "flat": {...}} }   // roofs without a colour

    A city without the key gets the paints of Petersburg (`PAINTS`) and its roofs as they are tagged."""

    def __init__(self, cfg: dict | None = None):
        cfg = cfg or {}
        self.walls, self.brick, self.roofs = (
            {_word(k): normalize_color(v) for k, v in (cfg.get(t) or {}).items()} for t in ("walls", "wallsBrick", "roofs"))
        self.wall_sat_max = float(cfg["wallSatMax"]) if cfg.get("wallSatMax") is not None else None
        self.roof_shares = {k: [(normalize_color(c), float(w)) for c, w in t.items()]
                            for k, t in (cfg.get("roofShares") or {}).items()}
        green = cfg.get("roofGreen")
        self.roof_green = (float(green[0]), float(green[1])) if green else None
        bad = [k for t in (self.walls, self.brick, self.roofs) for k, v in t.items() if v is None]
        bad += [k for k, t in self.roof_shares.items() for c, _ in t if c is None]
        if bad:
            raise ValueError(f"city.json paint: not a colour: {', '.join(bad)}")

    def wall(self, v, gilt_ok: bool = False, brick: bool = False) -> str | None:
        if v is None:
            return None
        c = (self.brick.get(_word(v)) if brick else None) or self.walls.get(_word(v))
        if c:
            return c                            # `gold` in a city's table is a paint, on parts too: gilding is a roof colour
        c = wall_paint(v, gilt_ok)
        if c is None or self.wall_sat_max is None or (gilt_ok and is_gilt(c)) or _word(v) in _WALL_NAMES:
            return c
        h, s, val = _hsv(c)
        return c if s <= self.wall_sat_max else _hex(h, self.wall_sat_max, val)

    def guess_roof(self, oid: int, flat: bool) -> str | None:
        """The roof of a building whose map entry has no colour, by the shares of the city: always the same for one id."""
        table = self.roof_shares.get("flat" if flat else "pitched")
        if not table:
            return None
        u = unit_hash("roof", oid) * sum(w for _, w in table)
        for c, w in table:
            u -= w
            if u < 0:
                break
        h, s, val = _hsv(c)
        return _hex(h, s, min(1.0, val * (0.94 + 0.12 * unit_hash("roofv", oid))))      # no two sheets weather alike

    def roof(self, v) -> str | None:
        if v is None:
            return None
        c = self.roofs.get(_word(v)) or normalize_color(v)
        if c is None or self.roof_green is None or c in self.roofs.values():
            return c
        h, s, val = _hsv(c)
        s_max, v_max = self.roof_green
        if 70.0 <= h * 360.0 <= 170.0 and (s > s_max or (val > v_max and s > 0.12)):
            return _hex(max(h, 140.0 / 360.0), min(s, s_max), min(val, v_max))      # towards the sheet green, off the lawn
        return c


def wall_paint(v, gilt_ok: bool = False) -> str | None:
    """An OSM wall colour as a facade paint: "#rrggbb", or None when the value is not a colour.

    A CSS keyword (or one of the OSM spellings `light_grey`, `cream`, `brick`...) becomes the paint of its hue in
    the master palette (`PAINTS`); a hex or rgb() value keeps its hue and is clamped to the plaster range (greens and blues to the palette's, `PALE_HUES`). With
    `gilt_ok` (building parts: drums and domes) a gilded colour is kept as it is.
    """
    if v is None:
        return None
    key = _word(v)
    pid = _WALL_NAMES.get(key)
    c = normalize_color(v)
    if gilt_ok and c is not None and (key in _GILT_NAMES or (pid is None and is_gilt(c))):
        return c
    if pid is not None:
        return PAINTS[pid]
    if c is None:
        return None
    h, s, val = _hsv(c)
    if s >= 0.85 and val >= 0.3:
        # a pure screen colour (#ff0000, #00ffff) names a hue like a keyword does
        return PAINTS[_family_paint(h * 360.0, val)]
    s_max, v_max = next(((a, b) for h0, h1, a, b in PALE_HUES if h0 <= h * 360.0 < h1), (WALL_SAT_MAX, WALL_VAL_MAX))
    s2 = min(s, s_max)
    v2 = max(WALL_VAL_MIN, min(val, v_max))
    if s2 == s and v2 == val:
        return c
    return _hex(h, s2, v2)
