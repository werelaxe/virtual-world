"""Resolution of building volumes: era class, levels, height, roof shape and roof height.

Tags come first (height, building:levels, roof:shape, roof:height, roof:levels, min_height, building:min_level);
what they leave open is filled by heuristics driven by `city.json` style hints and the building type.
Everything here is deterministic: variation comes from `stable_hash(id)`.
"""
from __future__ import annotations

import math

from .geo import stable_hash, unit_hash
from .tags import parse_direction, parse_length, parse_levels, parse_year, year_is_approximate

ROOF_SHAPES = ("flat", "gabled", "hipped", "half-hipped", "pyramidal", "dome", "onion", "cone", "round", "skillion",
               "mansard", "gambrel", "saltbox")
_ROOF_ALIASES = {
    "side_hipped": "hipped", "side-hipped": "hipped", "hip": "hipped", "many": "hipped", "double_saltbox": "saltbox",
    "quadruple_saltbox": "saltbox", "round_gabled": "round", "gambled": "gambrel", "cross_gabled": "gabled",
    "crosspitched": "gabled", "half-dome": "dome", "half_hipped": "half-hipped", "pitched": "gabled",
    "lean_to": "skillion", "sawtooth": "skillion", "conical": "cone", "spherical": "dome", "barrel": "round",
    "tented": "pyramidal", "tent": "pyramidal", "spire": "cone", "butterfly": "flat", "inverted": "flat",
    "shed": "skillion",
}
#: roofs that may be the whole volume (spires, domes standing on another part)
POINTED = {"pyramidal", "dome", "onion", "cone"}

#: The style vocabulary of docs/style/architecture.md (what `ar` holds after enrichment) and what it implies here:
#: era class, floor-to-floor height (None = the city.json value of the era), plinth height.
STYLES = {
    "petrine_baroque": ("historic", None, 1.2),
    "baroque": ("historic", 4.3, 0.8),
    "classicism": ("historic", None, 0.8),
    "eclectic": ("historic", None, 0.8),
    "brick_style": ("historic", None, 0.8),
    "art_nouveau": ("historic", None, 1.0),
    "neoclassical_revival": ("historic", None, 1.0),
    "constructivism": ("soviet", 3.25, 0.5),
    "stalinist": ("soviet", 3.5, 0.8),
    "khrushchev": ("soviet", 2.75, 0.9),
    "soviet_modernism": ("soviet", 2.8, 0.9),
    "contemporary": ("modern", None, 0.6),
    "industrial": (None, 5.0, 0.5),
    "utility": (None, 3.0, 0.2),
}
#: raw OSM building:architecture values -> style vocabulary (docs/style/architecture.md, section 9.3, simplified)
_ARCH_ALIASES = {
    "rococo": "baroque", "neoclassicism": "classicism", "empire": "classicism", "retrospectivism": "neoclassical_revival",
    "historicism": "eclectic", "neo-baroque": "eclectic", "neobarocco": "eclectic", "neo-renaissance": "eclectic",
    "neo-gothic": "eclectic", "pseudo-russian": "eclectic", "neorussian": "eclectic", "neo-byzantine": "eclectic",
    "moorish_revival": "eclectic", "egyptian_revival": "eclectic", "russian_revival": "eclectic", "gothic": "eclectic",
    "brick": "brick_style", "nothern_modern": "art_nouveau", "northern_modern": "art_nouveau",
    "functionalism": "constructivism", "new_objectivity": "constructivism",
    "stalinist_neoclassicism": "stalinist", "art_deco": "stalinist", "postconstructivism": "stalinist",
    "stalinist_empire": "stalinist", "brutalist": "soviet_modernism", "brutalism": "soviet_modernism",
    "international_style": "soviet_modernism", "postmodern": "contemporary", "high-tech": "contemporary",
    "hightech": "contemporary", "neoconstructivism": "contemporary", "deconstructivism": "contemporary",
    "neo-futurism": "contemporary", "modernism": "soviet_modernism",
}
#: `ys` codes of the baked building record: where the year `yr` comes from (docs/data-format.md, Building).
#: Keys are the `yrSrc` labels of enrich.json (docs/style/sources.md, section 5). 1..4 are sourced years; 5 (the
#: housing register) and the approximate datings 6..8 are shown as approximate by the runtime.
YEAR_SOURCES = {"landmark": 1, "heritage": 2, "osm": 3, "wikidata": 4, "gkh": 5, "heritage~": 6, "osm~": 7,
                "wikidata~": 8}
#: `as` codes: where the style `ar` comes from. Keys are the `arSrc` labels of enrich.json.
STYLE_SOURCES = {"tag": 1, "source": 2, "year": 3, "estimate": 4}
HISTORIC_CORNICE_MAX = 23.5      # m: Petersburg's pre-1917 building code capped the cornice; a 7th level is a mansard.
                                 # city.json `style.corniceMax` sets another cap, null none (Moscow had no such code)
#: middle floor-to-floor height of each style class, min .. max (docs/style/architecture.md section 3.0, [E]); the
#: era values are for a building without a style class. Bounds the cornice step of `cornice_step`.
STOREY_RANGE = {
    "petrine_baroque": (3.6, 4.2), "baroque": (4.0, 4.8), "classicism": (3.6, 4.2), "eclectic": (3.7, 4.2),
    "brick_style": (3.5, 4.0), "art_nouveau": (3.5, 4.0), "neoclassical_revival": (3.6, 4.1),
    "constructivism": (3.1, 3.4), "stalinist": (3.3, 3.6), "khrushchev": (2.7, 2.8), "soviet_modernism": (2.8, 2.8),
    "contemporary": (3.0, 3.3), "industrial": (4.5, 6.0), "utility": (2.4, 3.5),
    "historic": (3.6, 4.2), "soviet": (2.7, 3.6), "modern": (3.0, 3.3),
}
#: the cornice step of a wall whose height is counted from its storeys: one of these, by the OSM id. Spaced 0.5 m
#: apart, so that two neighbours with the same storeys either coincide (the same step, p = 1/3) or differ by a
#: step of at least 0.5 m (docs/style/README.md section 3, rule 2: coincide with p = 0.15, else 0.5 .. 4.5 m).
CORNICE_STEPS = (-0.5, 0.0, 0.5)


def canonical_style(ar, yr: int | None = None) -> str | None:
    """Map a building:architecture value onto the style vocabulary; unknown values pass through normalised."""
    if not ar:
        return None
    a = str(ar).strip().lower().replace(" ", "_")
    if a in STYLES:
        return a
    if a == "modern":                      # Russian "модерн" is Art Nouveau
        return "art_nouveau" if (yr is None or yr < 1918) else "soviet_modernism"
    return _ARCH_ALIASES.get(a, a)


RELIGIOUS = {"church", "cathedral", "chapel", "mosque", "synagogue", "temple", "monastery", "shrine", "religious"}
#: small utility structures: one low storey, flat roof, never "historic" style
UTILITY = {"garage", "garages", "shed", "hut", "garbage_shed", "carport", "kiosk", "service", "roof", "toilets",
           "guardhouse", "security_booth", "shelter", "container", "transformer_tower", "parking_entrance",
           "bunker", "storage_tank", "greenhouse", "pavilion", "bridge", "gatehouse", "booth", "cabin"}
INDUSTRIAL = {"industrial", "warehouse", "hangar", "manufacture", "factory", "depot", "works", "parking"}
#: level height by type when no height tag exists (overrides the era value)
_TYPE_LEVEL_HEIGHT = {
    "garage": 2.7, "garages": 2.7, "shed": 2.5, "hut": 2.5, "garbage_shed": 2.4, "carport": 2.6, "kiosk": 2.9,
    "service": 3.3, "toilets": 2.8, "guardhouse": 2.8, "security_booth": 2.6, "shelter": 2.6, "container": 2.6,
    "transformer_tower": 4.0, "greenhouse": 3.0, "pavilion": 3.4, "bunker": 2.5,
    "industrial": 4.6, "warehouse": 5.5, "hangar": 7.0, "manufacture": 4.6, "factory": 4.6, "depot": 6.0,
    "retail": 4.2, "commercial": 3.8, "supermarket": 4.8, "mall": 4.8, "parking": 3.0,
    "church": 5.2, "cathedral": 5.4, "chapel": 4.5, "mosque": 5.2, "synagogue": 5.0, "temple": 5.0,
    "train_station": 5.5, "sports_centre": 5.0, "sports_hall": 6.0, "stadium": 6.0, "theatre": 4.8,
}
_MAN_MADE_HEIGHT = {"chimney": 45.0, "tower": 25.0, "water_tower": 28.0, "storage_tank": 12.0, "gasometer": 20.0,
                    "silo": 16.0, "communications_tower": 60.0, "lighthouse": 20.0, "cooling_tower": 40.0}
STANDARD_FLOOR = 3.0     # roof:levels and S3DB level arithmetic when nothing better is known


def normalize_roof_shape(v) -> str | None:
    if not v:
        return None
    s = str(v).strip().lower()
    s = _ROOF_ALIASES.get(s, s)
    return s if s in ROOF_SHAPES else None


def era_from(yr: int | None, ar: str | None) -> str | None:
    """Era class from the construction year or the style; None when neither tells."""
    if yr is not None:
        if yr < 1918:
            return "historic"
        return "soviet" if yr <= 1991 else "modern"
    if ar in STYLES:
        return STYLES[ar][0]
    return None


def guess_era(k: str, lv: int | None, style: dict, *, attached: bool, courtyard: bool, slab: bool, area: float,
              ar: str | None = None) -> str:
    """Era class of a building without a year or architecture tag.

    Historic Saint Petersburg houses stand shoulder to shoulder around courtyards; Soviet and later ones are
    free-standing slabs and towers. `attached`: shares a party wall; `courtyard`: the footprint has a hole;
    `slab`: a free-standing elongated rectangle.
    """
    max_hist = int(style.get("historicMaxLevels", 7))
    if ar == "utility":
        return "modern"
    if ar == "industrial":
        return "soviet"
    if k in UTILITY or k in INDUSTRIAL:
        return "soviet" if k in INDUSTRIAL else "modern"
    if k == "construction":
        return "modern"
    if lv is not None:
        if lv > max(12, max_hist + 5):
            return "modern"
        if lv > max_hist:
            return "soviet"
    if k in RELIGIOUS:
        return "historic"
    if attached or courtyard:
        return "historic"
    if k in ("school", "kindergarten", "dormitory", "hospital", "college", "university") and area > 300:
        return "soviet" if not attached else "historic"
    if slab and lv is not None and lv >= 4:
        return "soviet"
    return "historic"


def level_height(era: str, k: str, style: dict, ar: str | None = None) -> float:
    """Floor-to-floor height: by building type, then by style, then the city.json value of the era."""
    if k in _TYPE_LEVEL_HEIGHT:
        return _TYPE_LEVEL_HEIGHT[k]
    if ar in STYLES and STYLES[ar][1] is not None:
        return STYLES[ar][1]
    lh = style.get("levelHeight", {})
    if era == "historic":
        return float(lh.get("historic", 3.9))
    if era == "modern":
        return float(lh.get("modern", 2.9))
    return float(lh.get("default", 3.3))


def plinth(era: str, k: str, ar: str | None = None) -> float:
    """Height of the base course below the first row of windows."""
    if k in UTILITY or k in INDUSTRIAL:
        return 0.2
    if ar in STYLES:
        return STYLES[ar][2]
    return 0.8 if era == "historic" else 0.5


def default_levels(k: str, style: dict, area: float, oid: int, era_hint: str | None,
                   neighbour_levels: list[int], ar: str | None = None) -> int:
    """Level count for a building without building:levels / height."""
    table = style.get("defaultLevels", {})
    if area < 25 or ar == "utility":
        return 1
    if k in UTILITY:
        return int(table.get(k, 1))
    base = int(table.get(k, table.get("yes", 4)))
    if k == "yes" and area < 70:
        return 1
    if k == "yes" and area < 160:
        return min(base, 2)
    if neighbour_levels and k not in RELIGIOUS and k not in INDUSTRIAL:
        s = sorted(neighbour_levels)
        return max(1, s[len(s) // 2])
    if k in ("yes", "apartments", "residential") and area >= 160 and era_hint != "modern":
        base += (stable_hash("lv", oid) % 3) - 1          # 3..5 / 4..6: no uniform cornice line where data is silent
    return max(1, base)


def default_roof_shape(k: str, era: str, ar: str | None, lv: int, area: float, compact: bool, style: dict,
                       is_part: bool, oid: int = 0) -> str:
    if is_part:
        return "flat"                      # Simple 3D Buildings: an untagged part has a flat roof
    if k in ("storage_tank", "gasometer", "silo"):
        return "dome"
    if k in ("chimney", "tower", "water_tower", "communications_tower", "cooling_tower", "lighthouse"):
        return "flat"
    if k in UTILITY or area < 40 or ar == "utility":
        return "flat"
    if k in RELIGIOUS:
        return "dome" if compact else "gabled"
    if k in ("hangar",):
        return "round"
    if k in INDUSTRIAL or ar == "industrial":
        return "flat" if area > 1500 or era == "modern" else "gabled"
    u = unit_hash("roof", oid)
    # shares of pitched / flat roofs per style: docs/style/architecture.md, section 3.0 (from tagged roofs)
    if ar == "khrushchev":
        return "flat" if u < 0.43 or lv > 5 else "gabled"
    if ar == "constructivism":
        return "flat" if u < 0.21 else "hipped"
    if ar == "stalinist":
        return "hipped"
    if ar in ("soviet_modernism", "contemporary"):
        return "flat"
    if era == "historic":
        return style.get("defaultRoof", {}).get("historic", "hipped")
    if era == "soviet":
        return "gabled" if lv <= 5 and k in ("apartments", "residential", "yes", "dormitory", "school", "kindergarten") else "flat"
    return style.get("defaultRoof", {}).get("modern", "flat")


def default_roof_height(rs: str, depth: float, era: str, k: str) -> float:
    """Roof height in metres for a roof without roof:height. `depth` is the width of the building's wings."""
    d = max(2.0, depth)
    if rs == "flat":
        return 0.0
    if rs in ("gabled", "hipped", "half-hipped", "saltbox"):
        # docs/style/architecture.md 2.5: 0.5 x body depth x tan(22 deg), clamped to 1.5 .. 4.5 m
        pitch = 22.0 if era == "historic" else (20.0 if era == "soviet" else 18.0)
        if k in RELIGIOUS:
            pitch = 32.0
        return round(min(4.5, max(1.5 if d >= 6 else 1.0, d / 2 * math.tan(math.radians(pitch)))), 1)
    if rs in ("mansard", "gambrel"):
        return round(min(4.8, max(2.6, d * 0.28)), 1)
    if rs == "skillion":
        return round(min(3.0, max(0.5, d * math.tan(math.radians(8.0)))), 1)
    if rs == "pyramidal":
        return round(min(12.0, max(1.0, d / 2 * math.tan(math.radians(35.0)))), 1)
    if rs == "dome":
        return round(min(30.0, max(1.0, d * (0.15 if k in ("storage_tank", "gasometer", "silo") else 0.45))), 1)
    if rs == "onion":
        return round(min(14.0, max(1.5, d * 1.0)), 1)
    if rs == "cone":
        return round(min(25.0, max(1.0, d * 0.8)), 1)
    if rs == "round":
        return round(min(8.0, max(0.8, d * 0.3)), 1)
    return 0.0


def read_tags(tags: dict) -> dict:
    """Tag-derived volume attributes (all optional): h, mh, lv_raw, min_level, rs, rh, roof_levels, rd, ro, yr, ar,
    and the source codes of the last two, ys and as (YEAR_SOURCES, STYLE_SOURCES)."""
    a: dict = {}
    h = parse_length(tags.get("height") or tags.get("building:height"))
    if h is not None and 0.3 <= h <= 600:
        a["h"] = h
    mh = parse_length(tags.get("min_height") or tags.get("building:min_height"))
    if mh is not None and 0 <= mh < 600:
        a["mh"] = mh
    lv = parse_levels(tags.get("building:levels") or tags.get("levels"))
    if lv is not None:
        a["lv_raw"] = lv
    ml = parse_levels(tags.get("building:min_level"))
    if ml is not None and ml > 0:
        a["min_level"] = ml
    rs = normalize_roof_shape(tags.get("roof:shape") or tags.get("building:roof:shape"))
    if rs:
        a["rs"] = rs
    rh = parse_length(tags.get("roof:height"))
    if rh is not None and 0 <= rh <= 200:
        a["rh"] = rh
    rl = parse_levels(tags.get("roof:levels"))
    if rl is not None and rl > 0:
        a["roof_levels"] = rl
    rd = parse_direction(tags.get("roof:direction"))
    if rd is not None:
        a["rd"] = rd
    ro = tags.get("roof:orientation")
    if ro in ("along", "across"):
        a["ro"] = ro
    raw_yr = (tags.get("start_date") or tags.get("year_of_construction") or tags.get("construction_date")
              or tags.get("building:year") or tags.get("year"))
    yr = parse_year(raw_yr)
    if yr is not None:
        a["yr"] = yr
        a["ys"] = YEAR_SOURCES["osm~" if year_is_approximate(raw_yr) else "osm"]
    ar = canonical_style(tags.get("building:architecture"), yr)
    if ar:
        a["ar"] = ar
        a["as"] = STYLE_SOURCES["tag"]
    return a


def cornice_step(oid: int, lv: float, lh: float, ar: str | None, era: str, capped: bool) -> float:
    """Metres added to a wall height counted from its storeys (`lv` x `lh` + plinth), so that neighbours with the
    same storey count do not share one cornice line. Deterministic from the OSM id; never changes the storey count
    (at most 1 m on storeys of at least 2.4 m). The mean storey stays within the style's range (`STOREY_RANGE`):
    a step that would leave it is shortened to the edge of the range, and a style whose range does not hold `lh`
    gets none. A wall at the pre-1917 cap (`capped`) only steps down: 0, 0.5 or 1 m below it."""
    s = CORNICE_STEPS[stable_hash("cornice", oid) % len(CORNICE_STEPS)]
    if capped:
        return s - max(CORNICE_STEPS)
    lo_f, hi_f = STOREY_RANGE.get(ar) or STOREY_RANGE.get(era) or (lh, lh)
    if lv < 1 or not (lo_f - 1e-9 <= lh <= hi_f + 1e-9):
        return 0.0
    lo, hi = lv * (lo_f - lh), lv * (hi_f - lh)
    return round(min(hi, max(lo, s)), 2)


def storey_height(vol: dict, religious: bool = False) -> float | None:
    """Floor-to-floor height of a resolved volume (wall height / levels), None when that is not a storey:
    churches count window tiers, and anything outside 2.4 .. 6.5 m is a hall, a shed or a tagging slip."""
    if religious or vol["lv"] < 1:
        return None
    st = (vol["h"] - vol["rh"] - vol["mh"]) / vol["lv"]
    return st if 2.4 <= st <= 6.5 else None


def resolve_volume(a: dict, k: str, era: str, style: dict, *, depth: float, area: float, compact: bool, oid: int,
                   is_part: bool, neighbour_levels: list[int] | None = None, inherit_h: float | None = None,
                   storey: float | None = None, religious: bool | None = None, row: int | None = None) -> dict:
    """Resolve h, mh, lv, rs, rh from tag attributes `a` (see `read_tags`).

    Returns {"h", "mh", "lv", "rs", "rh"}; `h` includes the roof, walls end at h - rh, the volume starts at mh.
    `inherit_h`: height of the parent building for a part that has neither height nor levels.
    `storey`: floor-to-floor height of the parent building (see `storey_height`), for a part: its levels and
    its `building:min_level` are counted in the parent's storeys, so that a bay window that starts on level 2
    starts where the parent's second floor does.
    `religious`: a church or another place of worship, or a part of one (default: by `k`): its `lv` counts tall
    window tiers (1..3), not storeys, even where levels are tagged.
    `row`: the id that houses of one design standing wall to wall share (`buildings.one_design`): they take one
    cornice step between them. Default: `oid`, each house its own.
    """
    ar = a.get("ar")
    if religious is None:
        religious = k in RELIGIOUS
    lh = level_height(era, k, style, ar)
    pl = plinth(era, k, ar) if not is_part else 0.0
    part_lh = storey if (is_part and storey) else lh        # what one level of this volume measures
    min_level = a.get("min_level", 0)
    mh = a.get("mh")
    if mh is None:
        mh = min_level * part_lh if min_level else 0.0
    lv_raw = a.get("lv_raw")
    h = a.get("h")
    man_made_h = _MAN_MADE_HEIGHT.get(k)

    # --- provisional level count (needed for the roof defaults)
    if lv_raw is not None:
        lv_total = max(0.0, lv_raw)
    elif h is not None:
        lv_total = None
    elif is_part or man_made_h is not None:
        lv_total = None
    else:
        lv_total = float(default_levels(k, style, area, oid, era, neighbour_levels or [], ar))

    lv_guess = int(round(lv_total)) if lv_total is not None else (max(1, int(round((h - mh) / part_lh))) if h else 1)
    rs = a.get("rs") or default_roof_shape(k, era, ar, lv_guess, area, compact, style, is_part, oid)
    if k == "roof" and not a.get("rs"):
        rs = "flat"
    cap = style.get("corniceMax", HISTORIC_CORNICE_MAX)
    cap = math.inf if cap is None else float(cap)
    ordinary = k not in RELIGIOUS and k not in INDUSTRIAL and k not in UTILITY and ar not in ("industrial", "utility")
    capped = (h is None and lv_total is not None and era == "historic" and ordinary and not is_part
              and lv_total * lh + pl > cap)
    if capped and lv_total >= 7 and not a.get("rs"):
        rs = "mansard"                     # the 7th level of a pre-1917 house sits in the roof

    # --- roof height
    rh = a.get("rh")
    if rh is None and a.get("roof_levels") and rs != "flat":
        rh = a["roof_levels"] * STANDARD_FLOOR
    if rh is None:
        rh = default_roof_height(rs, depth, era, k)
        if capped and rs == "mansard":
            rh = max(rh, 3.6)
    if rs == "flat":
        rh = 0.0                               # format: rh is 0 for flat; a tagged parapet height stays in h

    # --- total height
    step = 0.0                                 # the cornice step: it moves the cornice, never the window rows
    if h is None:
        if lv_total is not None:
            walls = lv_total * part_lh + (pl if lv_total > 0 else 0.0)
            if capped:
                walls = cap
            if lv_total >= 1 and ordinary and not is_part and not religious and k != "roof":
                # counted, not measured: give each house its own cornice (README section 3, rule 2)
                step = cornice_step(oid if row is None else row, lv_total, part_lh, ar, era, capped)
                walls += step
            if lv_total == 0:
                walls = 0.0 if rh > 0 else 2.5
            h = walls + rh
            if k == "roof":
                h = max(3.5, lv_total * 3.5)
        elif man_made_h is not None:
            h = man_made_h
        elif inherit_h is not None:
            h = inherit_h
        else:
            h = lh + pl + rh
    h = float(h)
    if k == "roof" and mh == 0:
        mh = max(0.0, h - 0.4)                 # a roof without walls: a thin slab on (runtime-drawn) posts
        rh = 0.0 if rs == "flat" else min(rh, 0.4)
    if min_level and a.get("mh") is None and lv_raw is not None and lv_raw > min_level and h - rh - 1.0 < mh and rh <= h:
        # the level arithmetic left no wall (a tagged height that disagrees with the storey height used for
        # min_level): share the tagged height between the levels instead
        mh = (h - rh) * min_level / lv_raw
    if mh >= h - 0.2:
        mh = max(0.0, h - 0.2) if a.get("mh") is not None and is_part else 0.0
        if mh >= h - 0.05:
            mh = 0.0
    limit = (h - mh) if rs in POINTED else (h - mh) * (0.75 if is_part else 0.6)
    if rh > limit:
        rh = max(0.0, limit)
    if rs != "flat" and rh < 0.05:
        rs, rh = "flat", 0.0                   # roof:height=0 on a pitched shape, or no room left for a roof
    # --- levels (window rows) of this volume
    if lv_raw is not None:
        lv = int(math.floor(lv_raw - min_level + 0.5))
    else:
        lv = int(round((h - step - rh - mh - pl) / part_lh))
    if religious:
        # tall window tiers, not storeys, also where building:levels is tagged (mappers count galleries, bell
        # tiers or the storeys of a neighbour): 1..3
        lv = min(lv, max(1, min(3, int(round((h - rh - mh) / 9.0)))))
    lv = max(1, lv)
    return {"h": round(h, 2), "mh": round(mh, 2), "lv": lv, "rs": rs, "rh": round(rh, 2)}
