"""Parsing of OSM tag values (lengths, level counts, years)."""
from __future__ import annotations

import math
import re

_NUM = re.compile(r"[-+]?\d+(?:[.,]\d+)?")
_FEET_INCH = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*\"?)?\s*$")


def parse_float(v) -> float | None:
    """First number in the string (decimal comma accepted)."""
    if v is None:
        return None
    m = _NUM.search(str(v))
    if not m:
        return None
    try:
        x = float(m.group(0).replace(",", "."))
    except ValueError:
        return None
    return x if math.isfinite(x) else None


def parse_length(v) -> float | None:
    """A length in metres: "12", "12.5 m", "12,5", "40 ft", "5'6\\"", "3 км"."""
    if v is None:
        return None
    s = str(v).strip().lower()
    m = _FEET_INCH.match(s)
    if m:
        return float(m.group(1)) * 0.3048 + (float(m.group(2)) * 0.0254 if m.group(2) else 0.0)
    x = parse_float(s)
    if x is None:
        return None
    rest = s[_NUM.search(s).end():].strip()
    if rest.startswith(("ft", "feet", "foot")):
        return x * 0.3048
    if rest.startswith(("km", "км")):
        return x * 1000.0
    if rest.startswith(("cm", "см")):
        return x / 100.0
    if rest.startswith(("mm", "мм")):
        return x / 1000.0
    return x


def parse_levels(v) -> float | None:
    """A level count; lists like "7;4;4" or "5/6" give their maximum. Decimal commas are accepted ("2,5")."""
    if v is None:
        return None
    vals = [x for x in (parse_float(part) for part in re.split(r"[;/]", str(v))) if x is not None]
    if not vals:
        return None
    x = max(vals)
    return x if 0 <= x < 200 else None


def parse_year(v) -> int | None:
    """A year from start_date-like values: "1914", "2021-07-30", "~1730", "C18", "1830s", "before 1917"."""
    if v is None:
        return None
    s = str(v).strip()
    m = re.search(r"\bC(\d{1,2})\b", s, re.I)
    if m:
        c = int(m.group(1))
        if 10 <= c <= 21:
            return (c - 1) * 100 + 50
    m = re.search(r"(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)", s)
    if m:
        y = int(m.group(1))
        return y if 1000 <= y <= 2100 else None
    return None


_APPROX_YEAR = re.compile(r"~|\bC\d{1,2}\b|\d0s\b|\b(before|after|circa|ca\.?|early|mid|late)\b|\?", re.I)


def year_is_approximate(v) -> bool:
    """True for start_date-like values that give no exact year: "~1730", "C18", "1830s", "before 1917", "1820..1840"
    (a range of more than 8 years). Such a tag year gets the `ys` code 7 (`osm~`) in the baked record."""
    if v is None:
        return False
    s = str(v).strip()
    if _APPROX_YEAR.search(s):
        return True
    years = [int(y) for y in re.findall(r"(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)", s)]
    return len(years) >= 2 and max(years) - min(years) > 8


def parse_direction(v) -> float | None:
    """Compass degrees from a number or a cardinal abbreviation (N, NE, ...)."""
    if v is None:
        return None
    s = str(v).strip().upper()
    card = {"N": 0, "NNE": 22.5, "NE": 45, "ENE": 67.5, "E": 90, "ESE": 112.5, "SE": 135, "SSE": 157.5, "S": 180,
            "SSW": 202.5, "SW": 225, "WSW": 247.5, "W": 270, "WNW": 292.5, "NW": 315, "NNW": 337.5}
    if s in card:
        return float(card[s])
    x = parse_float(s)
    return None if x is None else x % 360.0


def is_yes(v) -> bool:
    return v in ("yes", "true", "1")
