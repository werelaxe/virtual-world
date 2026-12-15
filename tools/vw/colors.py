"""Colour normalisation: OSM colour tags (CSS names, hex) -> "#rrggbb"."""
from __future__ import annotations

import re

from PIL import ImageColor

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
