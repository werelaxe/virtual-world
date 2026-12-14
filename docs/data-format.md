# Baked city data format (format version 1)

The Python pipeline (`tools/`) turns an OpenStreetMap extract plus `cities/<id>/city.json` into the files below.
The runtime only ever reads these files. Geometry-affecting decisions (heights, roof shapes, widths, what is
water, what is roadway) are **resolved in the pipeline**, so collision, near LOD and far LOD always agree.
Pure look (palette choice when OSM gives no colour, facade style details) is decided at runtime from seeds.

```
public/data/cities.json            [{ "id": "spb", "name": {"ru": "...", "en": "..."} }, ...]
public/data/<id>/manifest.json
public/data/<id>/chunks/<ci>_<cj>.vwz   gzip(JSON): a chunk of chunkTiles x chunkTiles tiles
public/data/<id>/far.vwz                gzip(JSON): whole-city far LOD buildings
public/data/<id>/nav.vwz                gzip(JSON): whole-city navigation graph, transit routes, waterways
public/data/<id>/overview.png           whole-city ground overview (RGBA; water has alpha 0)
```

`.vwz` is a plain gzip stream. Readers must check the gzip magic bytes (1f 8b) and fall back to parsing the
bytes as JSON directly, because some static hosts transparently decompress.

## Coordinates

- Planar coordinates are metres east (`e`) and north (`n`) of `manifest.origin`, using the local projection
  `e = R·cos(lat0)·(lon − lon0)·π/180`, `n = R·(lat − lat0)·π/180`, `R = 6378137`.
  World space is `(x, y, z) = (e, up, −n)`.
- Tile `(i, j)` covers `e ∈ [i·T, (i+1)·T)`, `n ∈ [j·T, (j+1)·T)`, `T = manifest.tileSize` (250). `i`, `j` may be
  negative. Chunk `(ci, cj) = (floor(i / C), floor(j / C))`, `C = manifest.chunkTiles` (4).
- Inside a tile all coordinates are **integer centimetres relative to the tile's south-west corner**:
  `qx = round((e − i·T)·100)`, `qy = round((n − j·T)·100)`. Features that are not clipped may leave `[0, T·100]`.
- **Ring**: flat array `[x0, y0, x1, y1, ...]`, not closed (first vertex is not repeated), at least 3 vertices,
  no consecutive duplicates. **Polygon**: array of rings, first is the outer ring (counter-clockwise in e/n),
  the rest are holes (clockwise). A multipolygon is written as several polygons / several objects.
- **Polyline**: flat array `[x0, y0, x1, y1, ...]`.
- Polygons are valid and simple (pipeline runs `make_valid`, drops slivers under 0.5 m²).

## manifest.json

```jsonc
{
  "format": 1,
  "id": "spb",
  "name": { "ru": "Санкт-Петербург", "en": "Saint Petersburg" },
  "origin": { "lat": 59.93903, "lon": 30.31577 },
  "bbox": { "minLat": 0, "minLon": 0, "maxLat": 0, "maxLon": 0 },
  "bounds": { "minE": 0, "minN": 0, "maxE": 0, "maxN": 0 },     // metres, the bbox in planar coordinates
  "tileSize": 250,
  "chunkTiles": 4,
  "tileRange": { "iMin": 0, "iMax": 0, "jMin": 0, "jMax": 0 },  // inclusive
  "chunks": ["-5_-4", "..."],                                    // keys "ci_cj" of chunk files that exist
  "waterLevel": -2.6,
  "curbHeight": 0.15,
  "overview": { "file": "overview.png", "minE": 0, "minN": 0, "maxE": 0, "maxN": 0, "width": 4096, "height": 3340 },
  "spawn": { "lat": 0, "lon": 0, "yaw": 0 },
  "timezoneOffsetHours": 3,
  "style": {},        // copied verbatim from city.json
  "landmarks": [],    // copied verbatim from city.json, each with added "e" and "n"
  "sim": {},          // copied verbatim from city.json, lat/lon points get added "e" and "n"
  "stats": {},        // counts per feature kind, for information
  "generated": "2026-12-14T00:00:00Z",
  "attribution": "© OpenStreetMap contributors, ODbL"
}
```

## Chunk file

```jsonc
{ "format": 1, "ci": -1, "cj": 0, "tiles": { "<i>_<j>": Tile, ... } }
```

Tiles with no content are omitted. Any array below may be omitted when empty.

```jsonc
Tile = {
  "i": 3, "j": -2,
  "buildings": [Building],
  "parts":     [Part],          // building:part volumes (Simple 3D Buildings)
  "land":      [Polygon],       // raised land, y = curbHeight. Equals tile − water − roadway.
  "roads":     [{ "s": "asphalt", "p": Polygon }],            // roadway surface, y = 0, clipped to the tile
  "water":     [{ "k": "river", "n": "Нева", "p": Polygon }], // water surface, y = waterLevel, clipped
  "areas":     [{ "k": "grass", "p": Polygon }],              // overlays lying on land, clipped, water and roadway removed
  "ways":      [Way],           // street centre lines, clipped to the tile
  "rails":     [Rail],
  "bridges":   [BridgePiece],
  "barriers":  [Barrier],
  "props":     [Prop],
  "pois":      [Poi]
}
```

`land`, `roads`, `water` together tile the whole tile rectangle exactly (no gaps, no overlaps), except under
bridges where a bridge deck additionally covers water.

Edges of clipped polygons that lie on the tile border are artificial cuts: runtime must not build kerbs,
embankment walls or railings along them (both endpoints on the same border line `x = 0`, `x = T·100`, `y = 0` or
`y = T·100`).

### Building and Part

A building is assigned to the tile that contains the centre of its bounding box and is **not clipped**.

```jsonc
Building = {
  "id": 123456,        // OSM way id; multipolygon relations use the negated relation id
  "k": "apartments",   // value of building=* ("yes" when untyped)
  "h": 21.5,           // height of the top of the roof above the ground, metres (resolved, always present)
  "mh": 0,             // min height: the volume starts here (default 0; a bottom face is needed when > 0)
  "lv": 5,             // levels above ground (resolved, >= 1): number of window rows
  "rs": "hipped",      // resolved roof shape: flat | gabled | hipped | half-hipped | pyramidal | dome | onion |
                       // cone | round | skillion | mansard | gambrel | saltbox
  "rh": 2.5,           // roof height in metres, included in h (0 for flat). Walls end at h − rh.
  "rd": 135,           // optional roof:direction, compass degrees
  "ro": "along",       // optional roof:orientation: along | across
  "c": "#e8d9a0",      // optional wall colour from tags, normalised to #rrggbb
  "rc": "#555555",     // optional roof colour from tags
  "m": "plaster",      // optional building:material
  "rm": "metal",       // optional roof:material
  "yr": 1834,          // optional year built (from start_date or an external source)
  "ar": "neoclassicism", // optional building:architecture
  "era": "historic",   // resolved era class used for style defaults: historic | soviet | modern
  "n": "Зимний дворец", // optional name
  "wd": "Q182147",     // optional wikidata id
  "ad": "Невский проспект, 28", // optional address: "street, housenumber"
  "hp": 1,             // optional. Present when building:part volumes replace this outline:
                       // do not draw the outline at near/mid LOD (draw the parts); keep it for collision.
  "p": Polygon,        // footprint
  "wf": [[0, 2, 1, 0], ...]  // optional per-edge wall flags: one array per ring, entry k describes the edge
                             // from vertex k to vertex k+1 (wrapping)
}

Part = Building + { "b": 123456 }   // optional id of the parent building. Parts never have "hp".
```

Wall flag bits: `1` PARTY (the edge touches a neighbouring building: a blind wall, hidden up to the neighbour's
height), `2` STREET (the edge faces a street, square or embankment: the decorated front), `4` PASSAGE (the edge
belongs to a carved building passage). Unflagged edges face courtyards.

When a building has parts that do not cover the whole footprint, the pipeline adds the remainder as an extra
part carrying the building's own attributes, so that drawing all parts reproduces the whole building.

Building passages (`tunnel=building_passage`) are carved: the pipeline splits such a building into a lower part
with the passage corridor removed (`mh` 0, top at passage height) and an upper part (`mh` = passage height), and
sets `hp`.

### Way

Street centre lines for markings, names, lamps and signs. Clipped to the tile (split where they cross the border).

```jsonc
Way = {
  "id": 4567,          // OSM way id
  "k": "primary",      // highway=* value
  "n": "Невский проспект",   // optional name
  "ln": 4,             // lanes, total both directions (resolved)
  "ow": 1,             // optional: 1 one-way along the line, -1 one-way against it
  "w": 14.0,           // carriageway / path width in metres (resolved)
  "s": "asphalt",      // surface (resolved): asphalt | sett | paving_stones | concrete | gravel | ground | wood | metal
  "br": 12,            // optional bridge id (see BridgePiece) when this piece runs on a bridge
  "tn": 1,             // optional: 1 building passage
  "lit": 1,            // optional
  "s0": 137.2,         // metres from the start of the OSM way to the first vertex of this piece
  "pl": Polyline
}
```

Drivable classes (`motorway` … `service`, `living_street`) form the roadway polygons (`Tile.roads`). Foot classes
(`footway`, `path`, `pedestrian`, `steps`, `cycleway`) form `areas` of kind `footway` / `pedestrian` instead.

### Rail

```jsonc
Rail = { "id": 1, "k": "tram", "br": 12, "s0": 0, "pl": Polyline }   // k: tram | rail
```

### BridgePiece

All bridge ways that form one physical bridge are merged into one bridge with one deck polygon. The deck is
clipped per tile; every piece repeats the shared parameters.

```jsonc
BridgePiece = {
  "id": 12,                  // bridge id, unique in the city
  "n": "Дворцовый мост",     // optional
  "k": "road",               // road | rail | foot
  "p": Polygon,              // deck outline piece, clipped to the tile
  "ax": [e0, n0, e1, n1, ...], // bridge axis in ABSOLUTE planar metres (2 decimals), same in every piece
  "L": 250.0,                // axis length, metres
  "rise": 5.0,               // height of the deck at mid span above curbHeight, metres
  "ramp": 0.5,               // fraction of L used to climb at each end (0.5 = one smooth arch)
  "th": 1.2,                 // deck thickness, metres
  "wt": 1                    // 1 when the bridge is mainly over water, 0 for flyovers
}
```

Deck surface height at a planar point: project the point onto the axis, `t = s / L` clamped to `[0, 1]`,
`y = curbHeight + rise · smoothstep(0, ramp, min(t, 1 − t))`. Everything that stands or moves on a bridge
(markings, lamps, vehicles, the player) uses this one function.

### Barrier

```jsonc
Barrier = { "k": "fence", "h": 1.6, "pl": Polyline }  // k: fence | wall | hedge | retaining_wall | guard_rail | handrail | chain | city_wall
```

### Prop

Point objects. `g: 1` marks props synthesised by the pipeline (not mapped in OSM).

```jsonc
Prop = { "k": "tree", "x": 0, "y": 0, ... }
```

| k | extra fields |
|---|---|
| `tree` | `h` height m, `cr` crown radius m, `lt` leaf type `b` (broadleaved) or `n` (needleleaved) |
| `lamp` | `d` bearing towards the road, `t` type (`street`, `park`) |
| `signal` | `d` bearing of the traffic it faces |
| `crossing` | `d` bearing of the road, `w` road width m, `sg` 1 when signalised |
| `bench` | `d` bearing it faces |
| `bin`, `bollard`, `hydrant`, `postbox`, `flagpole`, `adcolumn`, `clock` | — |
| `stop` | `n` name, `d` bearing of the road, `sh` 1 when it has a shelter |
| `subway` | `n` station name |
| `fountain` | `r` radius m |
| `memorial` | `n` name, `t` type (`statue`, `bust`, `plaque`, `obelisk`, `stone`, `stele`, ...), `wd` wikidata |
| `artwork` | `n` name, `t` type |

### Poi

```jsonc
Poi = { "k": "shop:bakery", "n": "Буше", "x": 0, "y": 0 }   // k is "<osm key>:<value>"
```

## far.vwz

Simplified volumes of every building for the skyline, grouped by tile.

```jsonc
{ "format": 1, "tiles": { "<i>_<j>": [FarBuilding, ...] } }
FarBuilding = { "h": 21.5, "mh": 0, "rs": "hipped", "rh": 2.5, "c": "#...", "rc": "#...", "p": Polygon }
```

Footprints are simplified (about 1.5 m tolerance), holes smaller than 150 m² are dropped, coordinates are tile
relative centimetres as in chunks. Buildings with `hp` are replaced by their parts.

## nav.vwz

Whole-city graph for vehicles, trams, pedestrians and boats. Defined in detail by the pipeline in the section
below (kept next to the code that writes it).

## overview.png

Top-down picture of the ground for the far ground plane and the map: land, green areas, roads, rails; buildings
are **not** drawn (the 3D skyline stands on it); water pixels have alpha 0. North is up; pixel (0, 0) is the
north-west corner of `manifest.overview` bounds.
