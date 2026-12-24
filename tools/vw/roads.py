"""Street ways: classes, resolved lanes / width / surface, and which ways exist on the ground."""
from __future__ import annotations

from .tags import is_yes, parse_float, parse_length
from .widths import fit_widths

DRIVABLE = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street",
            "service", "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link", "road",
            "track"}
FOOT = {"footway", "path", "pedestrian", "steps", "cycleway", "bridleway"}
#: classes that make a "street" for wall flags and lamps (service roads and footways are courtyard / park ways)
STREET = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street",
          "pedestrian", "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link", "road"}
#: importance, higher wins (bridge axis, junction ownership)
RANK = {"motorway": 10, "trunk": 9, "primary": 8, "secondary": 7, "tertiary": 6, "unclassified": 5, "residential": 5,
        "motorway_link": 4.5, "trunk_link": 4.4, "primary_link": 4.3, "secondary_link": 4.2, "tertiary_link": 4.1,
        "living_street": 4, "road": 4, "pedestrian": 3.5, "service": 3, "track": 2.5, "cycleway": 2, "footway": 1.5,
        "bridleway": 1.2, "path": 1, "steps": 0.8}

SURFACES = ("asphalt", "sett", "paving_stones", "concrete", "gravel", "ground", "wood", "metal")
_SURFACE_MAP = {
    "asphalt": "asphalt", "chipseal": "asphalt", "paved": "asphalt", "hard": "asphalt", "tartan": "asphalt",
    "rubber": "asphalt", "rubber_crumb": "asphalt", "rubbercrumb": "asphalt", "acrylic": "asphalt", "plastic": "asphalt",
    "artificial_turf": "ground",
    "sett": "sett", "cobblestone": "sett", "unhewn_cobblestone": "sett", "cobblestone:flattened": "sett",
    "stone": "sett", "rock": "sett",
    "paving_stones": "paving_stones", "bricks": "paving_stones", "brick": "paving_stones", "pav": "paving_stones",
    "grass_paver": "paving_stones",
    "concrete": "concrete", "concrete:plates": "concrete", "concrete:lanes": "concrete", "concrete:lines": "concrete",
    "compacted": "gravel", "fine_gravel": "gravel", "gravel": "gravel", "pebblestone": "gravel", "clay": "gravel",
    "ground": "ground", "dirt": "ground", "earth": "ground", "unpaved": "ground", "grass": "ground", "garss": "ground",
    "sand": "ground", "mud": "ground",
    "wood": "wood",
    "metal": "metal", "metal_grid": "metal",
}
_DEFAULT_SURFACE = {"footway": "paving_stones", "pedestrian": "paving_stones", "steps": "paving_stones",
                    "path": "ground", "bridleway": "ground", "track": "ground", "cycleway": "asphalt"}

# default total lane count: (two-way, one-way)
_DEFAULT_LANES = {"motorway": (6, 3), "trunk": (4, 2), "primary": (4, 2), "secondary": (2, 2), "tertiary": (2, 1),
                  "unclassified": (2, 1), "residential": (2, 1), "living_street": (1, 1), "service": (1, 1),
                  "road": (2, 1), "track": (1, 1)}
_LANE_WIDTH = {"motorway": 3.75, "trunk": 3.5, "primary": 3.5, "secondary": 3.4, "tertiary": 3.25,
               "unclassified": 3.1, "residential": 3.1, "living_street": 3.5, "road": 3.1}
#: kerb-side space (parked cars, gutters) added to lanes x lane width, both sides together
_SIDE_SPACE = {"motorway": 2.0, "trunk": 1.5, "primary": 1.0, "secondary": 1.2, "tertiary": 1.5,
               "unclassified": 1.8, "residential": 2.2, "living_street": 1.0, "road": 1.5}
_FOOT_WIDTH = {"footway": 2.6, "path": 1.5, "pedestrian": 8.0, "steps": 2.4, "cycleway": 2.2, "bridleway": 2.0}
_SERVICE_WIDTH = {"driveway": 3.6, "parking_aisle": 5.5, "alley": 3.6, "emergency_access": 3.5, "drive-through": 3.0}


def base_class(k: str) -> str:
    return k[:-5] if k.endswith("_link") else k


def resolve_surface(tags: dict, k: str) -> str:
    s = _SURFACE_MAP.get((tags.get("surface") or "").split(";")[0].strip().lower())
    if s:
        return s
    if k == "footway" and tags.get("footway") == "sidewalk":
        return "asphalt"                # 70 % of the city's pavements (docs/style/street.md 9.5)
    return _DEFAULT_SURFACE.get(k, "asphalt")


def resolve_way(tags: dict) -> dict | None:
    """Resolved street attributes of a highway way, or None when the way is not a ground-level street.

    Returns {"k", "cls": "drive"|"foot", "ln", "ow", "w", "s", "n"?, "lit"?, "passage", "tunnel", "bridge", "layer"}.
    Underground tunnels and indoor ways return a dict with "tunnel": True; callers leave them out of the baked
    ground (they stay available for the navigation graph).
    """
    k = tags.get("highway")
    if k is None or tags.get("area") == "yes":
        return None
    if k not in DRIVABLE and k not in FOOT:
        return None
    if k == "bridleway":
        k_out = "path"
    else:
        k_out = k
    tun = tags.get("tunnel")
    passage = tun == "building_passage"
    bridge = tags.get("bridge") not in (None, "no")
    layer = parse_float(tags.get("layer")) or 0.0
    level = parse_float(tags.get("level"))
    indoor = tags.get("indoor") not in (None, "no")
    underground = (tun not in (None, "no", "building_passage", "covered", "avalanche_protector")
                   or indoor or (level is not None and level != 0 and not bridge)
                   or tags.get("location") == "underground")
    ow_tag = tags.get("oneway")
    if ow_tag in ("yes", "true", "1"):
        ow = 1
    elif ow_tag in ("-1", "reverse"):
        ow = -1
    elif tags.get("junction") in ("roundabout", "circular") and ow_tag != "no":
        ow = 1
    elif k == "motorway" and ow_tag != "no":
        ow = 1
    else:
        ow = 0
    base = base_class(k)
    if k in DRIVABLE:
        cls = "drive"
        lanes = parse_float(tags.get("lanes"))
        if lanes is None or lanes < 1 or lanes > 12:
            if k.endswith("_link"):
                lanes = 1
            else:
                lanes = _DEFAULT_LANES.get(base, (2, 1))[1 if ow else 0]
        lanes = int(round(lanes))
        w = parse_length(tags.get("width"))
        guess = w is None or not (2.0 <= w <= 60.0)
        if guess:
            if base == "service":
                w = _SERVICE_WIDTH.get(tags.get("service"), 4.0) if lanes <= 1 else lanes * 3.0
            elif base == "track":
                w = 3.0
            else:
                w = lanes * _LANE_WIDTH.get(base, 3.1) + _SIDE_SPACE.get(base, 1.5)
    else:
        cls = "foot"
        guess = False
        lanes = 0
        w = parse_length(tags.get("width"))
        if w is None or not (0.4 <= w <= 60.0):
            w = _FOOT_WIDTH.get(k_out, 2.0)
            if k == "footway" and tags.get("footway") == "sidewalk":
                w = 3.0
    out = {"k": k_out, "cls": cls, "ln": lanes, "ow": ow, "w": round(float(w), 2), "s": resolve_surface(tags, k_out),
           "passage": passage, "tunnel": bool(underground), "bridge": bridge, "layer": layer}
    name = tags.get("name")
    if name:
        out["n"] = name
    if is_yes(tags.get("lit")):
        out["lit"] = 1
    if guess:
        out["guess"] = 1  # the width is a guess: `widths.fit_widths` checks it against the pavements
    return out


# ----------------------------------------------------------------------------- network

RAIL_KINDS = {"rail": "rail", "tram": "tram", "light_rail": "rail", "narrow_gauge": "rail"}


class Seg:
    """One OSM way of the street / rail network with resolved attributes.

    fam: "road" (drivable), "foot", "rail" (heavy rail) or "tram".  r: `resolve_way` result for highways,
    {"k": "tram"|"rail"} for railways.  hw: half of the surface width in metres.
    """
    __slots__ = ("id", "tags", "nd", "pts", "fam", "r", "bridge", "tunnel", "passage", "layer", "hw", "rank",
                 "length", "cum")

    def __init__(self, way: dict, fam: str, r: dict, bridge: bool, tunnel: bool, passage: bool, layer: float,
                 hw: float, rank: float):
        self.id = way["id"]
        self.tags = way["tags"]
        self.nd = way["nd"]
        xy = way["xy"]
        self.pts = [(xy[k], xy[k + 1]) for k in range(0, len(xy), 2)]
        self.fam = fam
        self.r = r
        self.bridge = bridge
        self.tunnel = tunnel
        self.passage = passage
        self.layer = layer
        self.hw = hw
        self.rank = rank
        cum = [0.0]
        for k in range(len(self.pts) - 1):
            (x0, y0), (x1, y1) = self.pts[k], self.pts[k + 1]
            cum.append(cum[-1] + ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5)
        self.cum = cum
        self.length = cum[-1]


def load_network(ways: list[dict], streets: dict | None = None) -> list[Seg]:
    """Streets, paths and railways (trams included) as `Seg`s. Tunnels are included and flagged.

    `streets`: the cache layer of the stage of that name (`vw.streets`): carriageway widths settled between the
    pavements, and the parking rows (`r["pk"]`). Without it the guessed widths only yield to the pavements."""
    out: list[Seg] = []
    for w in ways:
        t = w["tags"]
        if len(w["nd"]) < 2:
            continue
        r = resolve_way(t) if "highway" in t else None
        if r is not None:
            fam = "road" if r["cls"] == "drive" else "foot"
            out.append(Seg(w, fam, r, r["bridge"], r["tunnel"], r["passage"], r["layer"], r["w"] / 2.0,
                           RANK.get(r["k"], 1.0)))
            continue
        rk = RAIL_KINDS.get(t.get("railway"))
        if rk is not None:
            tun = t.get("tunnel") not in (None, "no") or t.get("location") == "underground"
            bridge = t.get("bridge") not in (None, "no")
            layer = parse_float(t.get("layer")) or 0.0
            fam = "tram" if rk == "tram" else "rail"
            out.append(Seg(w, fam, {"k": rk}, bridge, tun, False, layer, 1.4 if fam == "tram" else 2.3,
                           3.2 if fam == "tram" else 6.5))
    if streets is None:
        fit_widths(out)
        return out
    for s in out:
        rec = streets.get(str(s.id)) if s.fam == "road" else None
        if rec is None:
            continue
        w, w0, pk = rec
        s.r["w"], s.hw = w, w / 2.0
        if w0 is not None:
            s.r["w0"] = w0
        if pk:
            s.r["pk"] = pk
    return out
