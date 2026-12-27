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
public/data/<id>/addresses.vwz          gzip(JSON): streets and house numbers for the search on the map
public/data/<id>/overview.png           whole-city ground overview (RGBA; water has alpha 0)
public/data/<id>/relief.vwz             gzip(JSON): ground heights; only a city with hills has it
public/data/<id>/photos/index.json      photo surfaces of landmarks: panels, colours, credits (scripts/pack-photos.py)
public/data/<id>/photos/<landmark>.webp one atlas of photographs a landmark; fetched only near it
```

`.vwz` is a plain gzip stream. Readers must check the gzip magic bytes (1f 8b) and fall back to parsing the
bytes as JSON directly, because some static hosts transparently decompress.

Not part of the city data: `.vws`, the levels of a sculpted statue, lie beside their landmark model in `src/` and are
served from `assets/`. Their binary format is documented in `src/world/landmark/sculptFormat.js`.

## Coordinates

- Planar coordinates are metres east (`e`) and north (`n`) of `manifest.origin`, using the local projection
  `e = R·cos(lat0)·(lon − lon0)·π/180`, `n = R·(lat − lat0)·π/180`, `R = 6378137`.
  World space is `(x, y, z) = (e, up, −n)`.
- Tile `(i, j)` covers `e ∈ [i·T, (i+1)·T)`, `n ∈ [j·T, (j+1)·T)`, `T = manifest.tileSize` (250). `i`, `j` may be
  negative. Chunk `(ci, cj) = (floor(i / C), floor(j / C))`, `C = manifest.chunkTiles` (4).
- Inside a tile all coordinates are **integer centimetres relative to the tile's south-west corner**:
  `qx = round((e − i·T)·100)`, `qy = round((n − j·T)·100)`. Features that are not clipped (building footprints)
  may leave `[0, T·100]`. Point features (`Prop`, `Poi`) always lie in the half-open `[0, T·100)`: a point that
  rounds onto the east or north border belongs to the next tile, so every point has exactly one tile.
- Compass bearings (`d` of props, `rd`) are degrees clockwise from north in the half-open `[0, 360)`; bearings
  of a road axis (props whose orientation has no front) in `[0, 180)`.
- **Ring**: flat array `[x0, y0, x1, y1, ...]`, not closed (first vertex is not repeated), at least 3 vertices,
  no consecutive duplicates. **Polygon**: array of rings, first is the outer ring (counter-clockwise in e/n),
  the rest are holes (clockwise). A multipolygon is written as several polygons / several objects.
- **Polyline**: flat array `[x0, y0, x1, y1, ...]`, at least 2 points, no consecutive duplicates.
- Polygons are valid and simple (pipeline runs `make_valid`, drops slivers under 0.5 m²; `land` keeps its slivers
  so that the ground partition stays complete). Exactly collinear vertices are removed. Validity holds for the
  stored integer coordinates: a hole may touch the outer ring (or another hole) in a single vertex, so test or
  triangulate in integer centimetres, or tolerate such touching after scaling to metres.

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
  "relief": { "file": "relief.vwz", "step": 25, "on": true },    // only a city with hills, see relief.vwz
  "style": {},        // copied verbatim from city.json
  "landmarks": [],    // copied verbatim from city.json, each with added "e" and "n"
  "sim": {},          // copied verbatim from city.json, lat/lon points get added "e" and "n"
  "stats": {},        // counts per feature kind, for information
  "generated": "2026-12-14T00:00:00Z",
  "attribution": "© OpenStreetMap contributors, ODbL"
}
```

`overview` is present only when `overview.png` exists next to the manifest (the `overview` stage runs before
`manifest`; an existing `overview` block keeps its bounds, which are the tile rectangle of `tileRange`). `stats`
holds the number of objects per tile field (`buildings`, `parts`, `land`, ... as in the chunk files), `chunkBytes`
(total size of the chunk files), `farBytes`, `navBytes`, `overviewBytes` (sizes of those files when they exist),
`totalBytes` (their sum with `chunkBytes`) and `tiles` (number of tiles in `tileRange`). Every tile of `tileRange`
exists in some chunk: each has at least ground.

`public/data/cities.json` lists the cities this host offers: with two or more the page lets the visitor choose, with one it
opens that one (`src/ui/choose.js`). It is all the page reads before the choice. The `manifest` stage rewrites it after every
bake into `public/data/<id>`: one entry per sub-directory of `public/data` that holds a `manifest.json` with that id:

```jsonc
{ "id": "msk", "name": { "ru", "en" },
  "line": { "ru", "en" },      // under the name on the card: `card` of city.json; without one in the manifest the old line stays
  "bbox": { … },               // of the manifest: finds the city of a link with `pos=` and no `city=`
  "places": ["kremlin", …],    // ids of the manifest's landmarks: the same for `#kremlin`, `at=kremlin`
  "first": 27300000 }          // bytes until the first picture of the city, measured by scripts/first-load.mjs --write; kept by a bake
```
The picture of the card is `public/cards/<id>.webp` (4:3, our own shot).
Directories whose name starts with `_` or `.` (test data) are left out; cities already listed keep their position,
new ones are appended. A test bake (`--bbox`, `--out`) does not touch it.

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
  "areas":     [{ "k": "grass", "s": "gravel", "p": Polygon }], // overlays lying on land, clipped, water and roadway removed; "s" optional
  "ways":      [Way],           // street centre lines, clipped to the tile
  "rails":     [Rail],
  "bridges":   [BridgePiece],
  "barriers":  [Barrier],
  "props":     [Prop],
  "pois":      [Poi]
}
```

`land`, `roads`, `water` together tile the whole tile rectangle exactly (no gaps, no overlaps), except under
bridges where a bridge deck additionally covers water. "Exactly" means up to the coordinate rounding: where an
edge of one polygon ends on a slanted edge of another, the end point is rounded to the centimetre grid, which
can leave a gap or overlap thinner than 1 cm (`tools/validate.py` accepts 0.5 % of the tile area; the bake of
Saint Petersburg is within 0.004 %). The same holds between `areas`. Such hairline gaps exist along many
polygon edges, so **a runtime should draw a ground base plane under every tile** (at `y = 0` or a few
centimetres below, in the colour of the roadway or of dark soil): a gap then shows the plane, never the sky.

Edges of clipped polygons that lie on the tile border are artificial cuts: runtime must not build kerbs,
embankment walls or railings along them (both endpoints on the same border line `x = 0`, `x = T·100`, `y = 0` or
`y = T·100`). A real kerb that happens to run exactly along a border line is indistinguishable from a cut and
gets no kerb either: Saint Petersburg has 147.8 m of such kerbs in the whole city, tolerated.
A runtime that wants them can test the neighbouring tile: the edge is a real kerb when the neighbour's polygon
across the line is of another class (`land` against `roads`, `roads` against `water`).

### Ground: roads, water, areas

- **`roads`** surfaces `s` are the Way surfaces (`asphalt | sett | paving_stones | concrete | gravel | ground | wood |
  metal`); a tile has several objects per surface (one per polygon). The roadway is the union of the buffered
  drivable ways (width `w`, round joins) and of mapped carriageway areas (`area:highway=*`, `highway=* area=yes`),
  with gaps narrower than 4 m closed (dual carriageways mapped as two lines leave no fake median). Not part of the
  roadway: stretches on bridges (the deck carries them), underground tunnels, ways under construction, and access
  lanes (`living_street`, `service`, `track`) where they cross a mapped pedestrian square, which stays one surface.
  A yard entrance, or a side street of another surface, ends at the kerb line of the more important street it joins: its
  paving never lies on that carriageway, and its mouth has straight sides (the rounding that closes gaps is taken out).
  The roadway is NOT cut by buildings: it runs through building passages, under canopies (`k: "roof"`) and may
  brush a wall by a metre or so, so walls must reach down to `y = 0`, not only to `curbHeight`.
- **`water`** kinds `k`: `river | canal | pond | lake | sea | water` (`water` = unclassified). `n` is optional. Objects
  are mutually disjoint. Piers and jetties are cut out of the water (they are land with an area of kind `pier`).
  Water continues under bridges.
- **`areas`** kinds `k`, in priority order (a kind is cut out of every kind after it, so areas of one tile are
  mutually disjoint): `steps`, `footway`, `platform`, `pier`, `flowerbed`, `playground`, `pitch`, `sand`, `scrub`,
  `grass`, `parking`, `pedestrian`, `forest`, `garden`, `cemetery`, `railway`, `construction`, `industrial`, `park`.
  `footway` and `steps` are the buffered foot ways (see Way), `pedestrian` is pedestrian streets and squares,
  The strip that a drawn footway leaves between itself and the kerb or the wall (up to 3.6 m, never lawn, car park or
  open ground) belongs to the footway and has its surface; islands of up to 2500 m² in the middle of the traffic are
  `pedestrian` with `paving_stones`. Tram tracks never lie on such an island: the gap between two carriageways that the
  tracks run along is roadway (`roads`, road level), and so is a bed 1.6 m to either side of a track that crosses an
  island; where a street keeps its tram on a strip of its own (over 7 m wide on average and over 150 m long) the gap is
  land of kind `railway`.
  `railway` is the ballast strip of rail tracks and of tram tracks outside the carriageway plus `landuse=railway`.
  The optional surface `s` is given for `footway`, `pedestrian`, `steps`, `parking` (Way surfaces) and `pitch`
  (`grass | sand | artificial_turf | tartan | asphalt | clay | concrete | ground | gravel | paving_stones | rubber |
  wood | ice`). Pieces under 1 m² are dropped. Areas are not cut by buildings.

### Building and Part

A building is assigned to the tile that contains the centre of its bounding box and is **not clipped**. A part
is stored in the tile of its parent building (a part without a parent: by its own bounding box), so the parts of
one building are always found next to it. A multipolygon building with several outer rings is written as several
Building objects with the same `id`, each assigned by its own bounding box. Since footprints are not clipped, a
building reaches beyond its tile by up to `manifest.stats.maxOverhang` metres (`stats.maxOverhangId` names the
building; Saint Petersburg: 292 m, an industrial multipolygon): a tile-local query for
buildings (collision, shadows, wall flags of a neighbour) must look into the neighbouring tiles that far.

**`id` is not a unique key.** It is the OSM id, and the same id appears on several objects: the outer rings of a
multipolygon building; every part of a building that the pipeline made (the remainder, the parts added by
`volumes.json`, the `tn` halves of a carved passage all carry the building's id, `id == b`); the pieces of a part
whose footprint was split. Within one bake, an object is identified by its tile key and its index in the tile's
array; across bakes only the OSM id is stable.

```jsonc
Building = {
  "id": 123456,        // OSM way id; multipolygon relations use the negated relation id
  "k": "apartments",   // value of building=* ("yes" when untyped); for man_made volumes without a building tag
                       // the man_made value: chimney | tower | water_tower | storage_tank | gasometer | silo |
                       // communications_tower | cooling_tower | lighthouse
  "h": 21.5,           // height of the top of the roof above the ground, metres (resolved, always present; a
                       // height counted from storeys carries a cornice step, see "Heights counted from storeys")
  "mh": 0,             // min height: the volume starts here (default 0; a bottom face is needed when > 0)
  "lv": 5,             // levels above ground (resolved, >= 1): number of window rows. For a volume that starts at
                       // mh > 0 it counts the rows of that volume only. Churches and other places of worship
                       // (also building=yes + amenity=place_of_worship) and their parts get 1..3 (tall window
                       // tiers), even where building:levels is tagged.
  "rs": "hipped",      // resolved roof shape: flat | gabled | hipped | half-hipped | pyramidal | dome | onion |
                       // cone | round | skillion | mansard | gambrel | saltbox
  "rh": 2.5,           // roof height in metres, included in h (0 for flat). Walls end at h − rh.
  "rd": 135,           // optional roof:direction, compass degrees
  "ro": "along",       // optional roof:orientation: along | across
  "c": "#e8d9a0",      // optional wall colour, #rrggbb. A hand-set colour (enrich.json `c`, volumes.json) as given;
                       // else building:colour mapped onto the facade palette (tools/vw/colors.py `wall_paint`:
                       // keywords to the palette paint of their family, pure screen colours to the paint of
                       // their hue, other hex clamped to saturation <= 0.55, value 0.35..0.92
                       // (greens and blues to those of the palette: vw/colors.py PALE_HUES); gilding kept
                       // on parts only). docs/style/sources.md section 8, "Tag colours"
  "rc": "#555555",     // optional roof colour from tags, normalised to #rrggbb (not mapped)
  "m": "plaster",      // optional building:material
  "rm": "metal",       // optional roof:material
  "yr": 1834,          // optional year built (from start_date or an external source)
  "ys": 2,             // optional, only with yr: where yr comes from, see "Fact sources" below (missing = unknown)
  "ar": "classicism",  // optional style class, one of the 14 classes of docs/style/architecture.md:
                       // petrine_baroque | baroque | classicism | eclectic | brick_style | art_nouveau |
                       // neoclassical_revival | constructivism | stalinist | khrushchev | soviet_modernism |
                       // contemporary | industrial | utility (building:architecture values are mapped onto these;
                       // values that fit no class are dropped)
  "as": 3,             // optional, only with ar: where ar comes from, see "Fact sources" below (missing = unknown)
  "era": "historic",   // resolved era class used for style defaults: historic | soviet | modern
  "nw": 1,             // optional: a solid volume without storeys (column, monument, chimney, spire, canopy,
                       // roof-only volume, anything under 2.4 m across): no windows, doors or shop fronts
  "en": [[1250, 300, "main"]], // optional, buildings only: mapped entrances on the outline, [qx, qy, type] in tile
                       // centimetres, moved onto the nearest point of the stored (quantised) outline, so each lies
                       // within 0.3 m of it; type: main | staircase | service | shop | home | garage | emergency |
                       // exit | secondary | basement | parking | office | yes
  "n": "Зимний дворец", // optional name
  "wd": "Q182147",     // optional wikidata id
  "arc": "Г. М. Барч; А. И. Лидериц", // optional, buildings only: the architects of the present building, «И. О.
                       // Фамилия» separated by "; ", first named first (see "Fact sources"), at most 200 characters
  "ad": "Невский проспект, 28", // optional address: "street, housenumber"
  "hp": 1,             // optional. Present when building:part volumes replace this outline:
                       // do not draw the outline at near/mid LOD (draw the parts). Its h is the top of the
                       // tallest part, NOT the height of a volume (see below): collide with the parts.
  "ao": [[0, 3, 120, 560, 410]], // optional, buildings only: mouths of carved passages on the outline (see
                       // "Building passages"): [ring, edge, c0, c1, h], centimetres
  "p": Polygon,        // footprint
  "wf": [[0, 2, 1, 0], ...]  // optional per-edge wall flags: one array per ring, entry k describes the edge
                             // from vertex k to vertex k+1 (wrapping)
}

Part = Building + { "b": 123456,    // optional id of the parent building. Parts never have "hp".
                    "tn": 1 }       // optional, see "Building passages": 1 = lower half of a carved building
                                    // (the passage corridor is cut out of its footprint), 2 = upper half
```

Wall flag bits: `1` PARTY (the edge touches a neighbouring building: a blind wall, hidden up to the neighbour's
height), `2` STREET (the edge faces a street, square or embankment: the decorated front), `4` PASSAGE (the edge
belongs to a carved building passage). Unflagged edges face courtyards. `wf` is omitted when every flag is 0.

How the flags are decided (so that the runtime can rely on them): an edge is PARTY when at least half of its
sample points, pushed 0.3 m outwards, fall inside another volume that covers at least 35 % of the wall's height
(70 % between volumes of the same building, so a tower keeps its walls above a lower wing). An edge that is not
PARTY is STREET when from at least half of its sample points a 60 m ray along the outward normal reaches a
street centre line (`residential` and above, `living_street`, `pedestrian`; not `service` or foot ways), water, a
pedestrian square, a park or a garden before it hits a volume at least half as tall as the wall. A building's
flags are computed against all buildings; a part's flags against the buildings that have no parts and all parts.
Flags are computed on the stored (quantised) rings, so entry `k` always belongs to the stored edge `k`.

When a building has parts that do not cover the whole footprint, the pipeline adds the remainder as an extra
part carrying the building's own attributes, so that drawing all parts reproduces the whole building. Such a
remainder part has the same `id` as its building (`id == b`; so do added and carved parts, see above). Its volume
is the building's own (tagged or resolved) volume; a dome, onion, cone or pyramid that nobody tagged on a building
whose domes are mapped as parts becomes a flat roof. A part that only crowns the body (it starts at or above the
top of the building's walls, within 0.3 m: a drum, a dome, a turret on the roof) stands on the remainder and does
not cut it; every other part is the mapper's statement about what stands on its ground and is cut out of the
remainder from the ground up (Simple 3D Buildings).

The `h` of a building with `hp` is the top of its tallest part: a flag for the skyline, not a volume. Extruding
the outline to `h` would turn Peter and Paul's cathedral into a 122.5 m block. Collision, shadows and the far LOD
use the parts; the outline is the ground footprint (and a cheap collision box only up to the lowest wall top of
its parts).

Parts of one building do not overlap in 3D: where two sibling parts share more than 2 m² of footprint and more
than 0.3 m of height, the smaller one is cut by the larger when it lies within the larger one's height range
(it is dropped when nothing remains), and the larger one is cut by the smaller when the smaller one starts at
the same height and rises above it (a tower through a wing). Other overlaps (a part straddling a sibling's roof)
are kept. Parts of different buildings may overlap where the map draws them so (Gostiny Dvor and its neighbours).

Parts whose footprint lies less than 30 % inside any building have no `b`: they are drawn like any part and have
no collision outline of their own. A part inherits `c`, `rc`, `m`, `rm`, `yr`, `ar` from its parent when it has
none (`yr` together with its `ys`, `ar` with its `as`; a part's own year or style comes with its own source), and
`k` when its `building:part` is just `yes`. A `building:part` that is also `man_made=tower` (a
minaret) stays a part of its building.

#### Fact sources (`ys`, `as`)

`ys` and `as` say how far the runtime may trust `yr` and `ar` when it shows them as facts (the info card, the
label under the cursor). They are small integer codes, not the labels of `cities/<id>/enrich.json`, because they
sit on every one of ~26 000 buildings and their parts in the tiles: one or two bytes against five to eleven, and
the set is closed (a label without a code is left unknown and named in the bake log). Each is written only next
to its fact (`ys` only with `yr`, `as` only with `ar`). **A missing code means "unknown"**: tiles baked before the
codes existed, and facts whose source the bake did not learn, read exactly as before.

| `ys` | enrich.json `yrSrc` | the year comes from |
|---|---|---|
| 1 | `landmark` | the hand-made landmark table (`tools/enrich/cities/<id>_landmarks.json`) |
| 2 | `heritage` | the heritage list, a dating of at most 8 years and one construction phase |
| 3 | `osm` | an OSM tag (`start_date`, `year_of_construction`, ...): an exact year or a range of at most 8 years |
| 4 | `wikidata` | Wikidata inception with year precision |
| 5 | `gkh` | the housing register's year of construction (agrees with the heritage list within 25 years in 74 % of the houses, to the year in 26 %: docs/style/sources.md, section 5) |
| 6 | `heritage~` | the heritage list, a dating of up to 25 years or one of several phases |
| 7 | `osm~` | an OSM tag without an exact year (`~1730`, `C18`, `1830s`, `before 1917`, a range of more than 8 years) |
| 8 | `wikidata~` | Wikidata inception with decade precision |

Codes 1 to 4 are a sourced year: the runtime shows it plain. Codes 5 and above are shown as approximate («≈ 1830»,
«около 1830»): 6 to 8 are approximate by their source, 5 is a register year that is often the year of a rebuild.

| `as` | enrich.json `arSrc` | the style comes from |
|---|---|---|
| 1 | `tag` | an OSM tag: `building:architecture`, or a standard series in `design:ref` |
| 2 | `source` | a source that names the style: the landmark table, the heritage list, Wikidata, or a standard series of the housing register |
| 3 | `year` | derived from the year (`yr`) by the period table of docs/style/sources.md, section 6.1 |
| 4 | `estimate` | an estimate without a year (sources.md, section 7) |

Codes 1 and 2 are sourced. Code 4 is an estimate and is shown as one («вероятно, эклектика»). Code 3 is only as
good as its year and its period: the runtime shows it as an estimate when it shows the year as approximate or the
year falls in 1898..1917, where the style is a draw between modern, neoclassicism and late eclectic (sources.md,
section 6.1).

The pipeline takes the codes from `yrSrc` / `arSrc` of enrich.json when enrich.json supplies the fact; a year or a
style read from the building's own OSM tags gets 3 / 7 and 1. An enrich.json fact without a source label keeps
the tag's code when it equals the tag's value and is unknown otherwise.

Saint Petersburg (last bake of 2026-12-15): 9 835 of 26 330 buildings have a year: `ys` 1: 90, 2: 2 946, 3: 564,
4: 330, 5: 4 789, 6: 1 083, 7: 3, 8: 30. 25 385 have a style: `as` 1: 844, 2: 1 038, 3: 8 217, 4: 15 286. The codes
on buildings and parts add 43 kB (0.22 %) to the chunks.

**Architect (`arc`).** enrich.json `architect` when enrich.json has an entry for the building (its names are
cleaned: architects only, no sculptors or engineers, one format; an empty value there means nobody is known for
the present building and drops the tag); otherwise the OSM `architect` tag, whitespace collapsed, at most 120
characters. It has no source code: enrich.json takes it from the same heritage register as `ys` 2 / 6. Buildings
only: parts and the far LOD do not carry it. Saint Petersburg (bake of 2026-12-21): 3 920 building records (3 912
buildings), chunks +86 kB (0.44 %) together with the cornice steps.

#### Heights counted from storeys

When neither a height nor a hand-set volume gives `h`, the pipeline counts it from the storeys (tagged
`building:levels`, else a default from the kind, the size and the attached neighbours): `lv` × the storey height
of the style + plinth + roof, a pre-1917 house capped at the 23.5 m cornice (docs/style/architecture.md §3.0). Such
a wall top then moves by a cornice step chosen by the OSM id, −0.5, 0 or +0.5 m (a capped wall only steps down:
−1, −0.5 or 0 m), clamped so that its mean storey stays inside the style's storey range of architecture.md §3.0.
Neighbours with the same storeys coincide for one pair in three and otherwise differ by 0.5 or 1 m
(docs/style/README.md §3 rule 2). The step never changes `lv`: rows counted from the height are counted before the
step. Houses of one design standing wall to wall (same year and storeys, and the same name, architect or a style
of the Soviet years or later: `buildings.one_design`) take one step between them, seeded with the smallest id
of the row. Measured heights, parts, churches, industrial and utility volumes and roof-only volumes do not step. Saint
Petersburg (bake of 2026-12-21): the step moved the top of 10 834 of 26 152 buildings (by id) and changed no `lv`;
of 7 523 pairs of touching historic neighbours, 14.4 % share a cornice within 0.3 m (was 37.7 %), 37 % of those
with the same storeys (was 97 %).

The part `min_height` given in levels (`building:min_level`) is converted with the storey height of the part's
parent (its wall height over its levels, when that is 2.4 … 6.5 m), not with a fixed 3 m: the upper floors of a
15-storey block with storeys of 2.8 m start at 39.2 m, not 42 m. Church volumes get at most 3 levels (tall window
tiers), parts of churches as well, whatever `building:levels` says; a `building=yes` with
`amenity=place_of_worship` counts as a church.

#### Domes, drums and bell towers of one-outline buildings

A church without mapped parts is one outline, often with `roof:shape=dome` or `onion`; drawn literally, the dome covers
the whole footprint like an egg. `tools/vw/domes.py` writes a body and added parts instead (same `id`, `hp`, like the
`add` parts below). It applies to buildings without parts, without volume fields in `volumes.json`, and not drawn by a
landmark model (`src/cities/<id>/landmarks/*.osm.json`). The rules (all sizes are estimates [E] from the footprint;
the test is `tools/tests/test_domes.py`):

| rule | which buildings | what is written |
|---|---|---|
| `church` | an Orthodox, Old Believer or Armenian church or chapel, or one of no known confession | hipped body (a tagged hipped, gabled or flat roof stays); walls 2.4 m + half the free width of the nave, 6.6 to 17 m (lower only on a chapel under 4.2 m wide: the facades need 6.5 m for windows), bounded by tagged levels, at most half of a tagged height; over the crossing a drum 0.42 of that width (0.3 when it stands in a row; 1.4 to 12 m) with an onion (after 1835, up to 8 m wide) or a round dome with a lantern (classicism, baroque, wide drums), or a tent when the outline is tagged `pyramidal` and has 150 m² or more, gilded finial; four small drums on free-standing Russian churches from 330 m²; a bell tower at the west end of free-standing ones from 250 m², 1.5 times longer than wide and lying within 40° of east-west (a porch about as wide as the tower becomes its foot), unless a bell tower of its own stands within 60 m |
| `nave` | a church of another confession, a synagogue | gabled nave (hipped synagogue), no dome |
| `belfry` | a bell tower of its own (`building=yes` or `tower` with `tower:type=bell_tower` or a name that says so) | shaft, a square tier, an octagon with a small dome, a spire |
| `dome` | any other building of 150 m² or more tagged dome or onion, outline not round (4πA/P² < 0.85) | hipped body, one dome of 4 to 10 m (16 m when the name is a church's) over the middle |
| `round hall` | the same tag on an outline that follows its largest inscribed circle over 9/10 of the circumference (a gasholder with a stair beside it) | the round part keeps its dome, 0.18 of the width high; the annexe gets a flat roof |
| `wide dome` | a round hall wider than 12 m, dome height not measured (tanks, gasholders, tents excepted) | the dome is 0.18 of the width high |
| `long hip` | `pyramidal` from 150 m², 1.3 times longer than wide or filling less than 3/4 of its box, heights not measured | a hipped roof |

The drum of a dome from 7 m wide and the tiers of a bell tower come without `nw`: on a place of worship the facades
open an arched window in every face of them (other domes stay blind). The crossing is the centroid of the outline, or the centre of its largest inscribed circle when the outline is clearly
wider there. `k` is corrected first: an untyped (`yes`) place of worship becomes `church`, `cathedral`, `chapel`,
`bell_tower`, `synagogue`, `mosque` or `temple`; a school or an office block tagged `church` becomes `yes`. Gabled
roofs with their gable on a wide front were looked at and left as tagged. Saint Petersburg (bake of 2026-12-24):
the rules changed 101 baked buildings (`church` 81, `nave` 8, `dome` 2, `round hall` 1, `wide dome` 3, `long hip` 4,
`belfry` 2) and 8 more only got the kind of a place of worship; the records of 26 002 of the 26 152 building ids of the
bake before
are the same in every field but `wf`.

#### Volume overrides (`cities/<id>/volumes.json`)

Some landmarks are not described by their tags: Smolny Cathedral is one 3 530 m² outline without parts, the
spire of Peter and Paul is mapped as a 2 m pyramid on a 27 m stub. `volumes.json` sets their volumes by hand from
the dossiers of `docs/style/landmarks.md` (§2 heights are sourced; positions and diameters of added parts are
estimates):

```jsonc
{ "volumes": {
  "<osm id>": {                  // a building (its own volume: the remainder when it has parts) or a mapped part
    "h": 30, "mh": 0, "rs": "hipped", "rh": 2, "lv": 2,   // any of the volume fields; the rest stay as resolved
    "nw": true,                  // optional
    "k": "theatre",              // a building only: what it is, in place of its building tag (decides shops, church
                                 // windows, blind walls; the volume defaults of the kind apply too)
    "church": {                  // a building only: the numbers of the `church` rule above that differ (any of them;
      "at": [59.9286, 30.3473], "az": 90,        //  {} = as the rule would): the crossing (lat, lon) and the axis
      "walls": 15, "rs": "hipped", "rh": 3,      // the body
      "d": 8.6, "drum": 8.5, "dome": "onion", "cap": 8.6, "rc": "#4c565c",     // drum width and height, dome height
      "domes": 5, "off": 8, "small": 4.2, "smallDrum": 6.5, "smallDome": "onion",   // 1 or 5; the small ones stand
      "smallRc": "#34508e",                                                      // (another colour than `rc`)
                                                                                 // `off` m along both axes
      "belfry": { "at": [59.93, 30.34], "w": 7, "shaft": 20, "tent": false, "spire": 13, "rc": "#4c565c" }  // or false
    },
    "c": "#rrggbb", "rc": "#rrggbb",   // optional: wall and roof. On a building also for its parts that have no colour
    "repaint": { "gold": "#ebcf8c" },  // a building only: colours of the map (word or hex) to replace, on it and its parts
    "domeRc": "#e0b24e",         // a building only: roof of its pointed and round parts that have no roof colour
    "parts": false,              // a building only: false = without its mapped parts, "measured" = without those that
                                 // give no height (mapped roofs and courts that would stand as boxes)
    "drop": true,                // a mapped part only: remove it (a stub replaced by added parts)
    "split": [                   // a building only: pieces of one OSM outline that are two buildings
      { "poly": [[59.9474, 30.4042], [59.9477, 30.3892], [59.9515, 30.3894], [59.9512, 30.4045]],  // lat, lon
        "n": "Корпуса Смольного монастыря", "k": "university",     // the piece's own name and kind
        "yr": 1769, "yrSrc": "landmark", "ar": "baroque", "arSrc": "source", "architect": "Ф.-Б. Растрелли",
        "c": "#86b6dc", "h": 15, "rs": "hipped", "rh": 1.6, "lv": 2 }   // and its own volume fields
    ],
    "add": [                     // a building only: extra parts (drums, domes, spires the map does not have)
      { "lat": 59.94889, "lon": 30.39551, "d": 18, "sides": 24,          // a regular polygon of diameter d m
        "mh": 28, "h": 80, "rs": "dome", "rh": 18, "rc": "#c9a648" },
      { "lat": 59.95011, "lon": 30.31600, "w": 14, "l": 13, "az": 64,    // or a rectangle w × l m, its length
        "mh": 17, "h": 31, "rs": "flat" }                                // along bearing az
    ],
    "_": "free text"             // keys starting with _ are comments
} } }
```

Values are made consistent (`mh` below `h`, `rh` within `h − mh`, a flat roof has `rh` 0, a pointed roof lower
than 5 cm becomes flat). Added parts are clipped to the building's outline, carry the building's `id`, `k`,
`era`, colours and materials, and have `nw` unless the entry says otherwise. An added part that starts at the
top of the walls crowns the remainder; one that starts on the ground is cut out of it like any part (so never let
one start between the two: the body gets a hole under it, `tools/tests/test_volumes_json.py`). The bake
warns about ids it did not find.

An entry with nothing but `split`, `k`, `church`, `c`, `rc`, `repaint`, `domeRc`, `parts` leaves the resolved volume alone.

#### Map corrections (`cities/<id>/map.json`)

Read by stage `extract` before anything is built (`tools/vw/corrections.py`; the file's hash is part of the cache key, so
a change re-reads the extract). It corrects the tags of the extract and says where no car stands or drives:

```jsonc
{ "tags": { "r1577674": { "surface": "sett" }, "w123": { "note": null } },    // set a tag; null removes it
  "drop": ["w1088017804"],                                                    // objects that are not there
  "carFree": [
    { "name": "Красная площадь", "areas": ["r1577673"], "margin": 4, "roads": "pedestrian" },
    { "name": "площади", "where": { "place": "square" }, "roads": "noParking" },
    { "name": "lanes", "streets": ["Никольская улица"], "poly": [[55.7549, 37.6170], [55.7560, 37.6230], [55.7550, 37.6240]] } ] }
```

Ids are `n` / `w` / `r` and the OSM number. A zone is the ground of mapped areas (`areas` by id, `where` by tag), a polygon
(`poly`, lat and lon) and / or streets by name (`streets`; with a ground both must hold). A street belongs to the first zone
that holds half of its length. `roads`: `closed` (default: `motor_vehicle=no`, no parking, a `pedestrian` edge in `nav.vwz`), `noParking` (traffic stays),
`pedestrian` (closed and `highway=pedestrian`: paving without a carriageway).

#### City tables (`cities/<id>/city.json`)

All optional; a city without them is baked as Saint Petersburg always was.

- `chunkTiles` (4): tiles along the side of a chunk file. `overviewSide` (4096): the longest side of `overview.png`, px.
- `style.corniceMax` (23.5): cornice cap of the houses before 1917 that have no height, m; `null` = none.
- `paint`: what the colour words of the map stand for: `walls`, `wallsBrick` (walls tagged as brick), `roofs`
  (`{word or hex: hex}`), `wallSatMax` (HSV saturation of any other wall colour at most), `roofGreen`
  (`[saturation, value]` of any other green roof at most: a roof is never the green of a lawn), `roofShares`
  (`{pitched, flat: {hex: share}}`: the `rc` of buildings without a roof colour, drawn by the id). `tools/vw/colors.py`.
- `treeMedians` (false): rows of mapped trees that stand in the closed roadway between two carriageways get a strip of
  lawn with a kerb (`tools/vw/medians.py`; the Garden Ring).
- `card`, `tagline` (`{ru, en}`): the line of the city in `cities.json` and on the start page.

A `split` piece cuts the outline: what lies inside `poly` becomes a building of its own with the same `id` (the
id is not a key, see above), the OSM tags of the outline minus its name, address and wiki links, and the facts of
the piece (the enrich.json keys `n`, `yr`/`yrSrc`, `ar`/`arSrc`, `architect`, `c`, `rc`; enrich.json's own entry
for the id applies to the rest only) and its volume fields, applied like an override after the volumes are resolved
(so its `lv` does not count as tagged storeys for the default storeys of its neighbours). The rest of the outline
keeps everything else; an entry with nothing but `split`, `k` or `church` leaves its resolved volume alone. Saint Petersburg has
two: the train shed of the Warsaw Station (way 31018309), and relation 2133719, the Smolny Institute (13 058 m²) and the convent cells round
Smolny Cathedral (17 561 m²), cut where `src/cities/spb/landmarks/smolny-institute.js` cuts its model. The
landmark models replace both pieces by id; the pieces matter where the models are not drawn, and for the cards.

#### Building passages

Building passages (`tunnel=building_passage`) are carved: the pipeline splits such a building into a lower part
with the passage corridor removed (`mh` 0, top at passage height) and an upper part (`mh` = passage height), and
sets `hp`. In detail:

- **Corridor**: the passage way buffered by `max(w / 2 + 0.2, 1.25)` m for a drivable way and
  `max(w / 2 + 0.1, 1.0)` m for a foot way, at most 5 m each side, with square ends. Its ends are pushed 0.6 m
  beyond the way (prolonged by up to 4 m when the way stops short of the wall), so the corridor always breaks
  through the outline. Several passages of one building are cut together.
- **Height** `ph` of the passage ceiling: a tagged `maxheight` + 0.3 m (kept within 2.6 … 6 m); otherwise one
  storey of the building (wall height / `lv`, kept within 3.0 … 4.5 m); 4 m for a single-storey building. Always
  at least 0.8 m below the top of the walls, so a low building gets a lower passage, but **never below 2.4 m**: a
  passage that would be lower is not carved (the range of `ph` is therefore 2.4 … 6 m). In a building with parts
  each carved part gets its own height, `min(ph, its wall top − 0.8)`. The lower half has `h = ph`, `rs: "flat"`,
  `rh: 0`, `lv: 1`; the upper half has `mh = ph`, the roof of the building and `lv` reduced by one (at least 1).
- **A building without parts** becomes: one part with `tn: 1` per piece of `footprint − corridor`, and one part
  with `tn: 2` whose footprint is the whole outline. All of them have `id == b` = the building's id. When the
  corridor covers the whole footprint (a gate house, a gallery joining two houses; less than 12 % would remain),
  there is no lower half: the building has a single `tn: 2` part hanging over the passage.
- **A building that already has parts**: each part that the corridor crosses and that starts below 2.4 m is
  replaced by its own lower pieces (`tn: 1`, same `id`, `mh` of the original part) and upper half (`tn: 2`); the
  other parts are untouched. A part that already starts at 2.4 m or higher is left alone: its `min_height` is
  the passage.
- **Wall flags**: on `tn: 1` parts the edges that run along the corridor carry exactly `4` (PASSAGE); these are
  the side walls of the passage. PASSAGE appears nowhere else. The flags of the other edges are computed as usual.
- **Mouths** `ao` on the Building: where the passage breaks through the outline. `[ring, edge, c0, c1, h]`: ring
  and edge index into `p` (edge `k` runs from vertex `k` to vertex `k + 1`), `c0 < c1` are centimetres along that
  edge from its first vertex, `h` is the passage height in centimetres: `ph`, or in a building with parts the
  height of the carved part the mouth opens into (the lowest one within 0.5 m, else the nearest within 5 m), so
  the arch drawn in the outline matches the corridor behind it (240 … 600). Openings narrower than 0.8 m are not listed,
  nor are openings with a wall behind them: less than half of the 0.6 m deep strip inside the outline behind the
  opening is open corridor (the corridor only grazes the wall at a corner, or a part too low to carve stands there). A facade
  generator can thus either draw the `tn` parts as they are, or draw the whole outline and cut an arch into every
  mouth. Anything that uses the outline for collision must let the player through the mouths (below `h`), or
  collide with the `tn` parts instead of the outline.
- **Not carved** (the building stays solid; the roadway still runs through it): canopies and roofs (`k` of
  `roof | carport | canopy | porch | balcony | bridge | tent`, they have no walls to cut), buildings whose walls
  are lower than 3.2 m, buildings that already start at 2.4 m or higher, corridors that only graze the footprint
  (less than 2 m² cut), and buildings with parts none of which the corridor crosses at ground level. A passage
  way with less than 1.5 m (or 60 % of its length) inside a building does not count as passing through it.
- Saint Petersburg: 8213 passage ways through 5642 buildings; 5566 of them carved (827 with parts) into
  11 356 lower and 5 911 upper parts, 18 550 passage mouths.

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
  "pk": 17,            // optional: where cars stand at the kerbs, a bit mask (see below)
  "s": "asphalt",      // surface (resolved): asphalt | sett | paving_stones | concrete | gravel | ground | wood | metal
  "br": 12,            // optional bridge id (see BridgePiece) when this piece runs on a bridge
  "tn": 1,             // optional: 1 building passage
  "lit": 1,            // optional
  "s0": 137.2,         // metres from the start of the OSM way to the first vertex of this piece
  "pl": Polyline
}
```

Drivable classes (`motorway` … `service`, `living_street`) form the roadway polygons (`Tile.roads`). Foot classes
(`footway`, `path`, `pedestrian`, `steps`, `cycleway`) form `areas` of kind `footway` / `pedestrian` / `steps` instead.

- `k` as baked: `motorway | trunk | primary | secondary | tertiary | unclassified | residential | living_street |
  service | track | road` and their `_link` classes (drivable); `footway | path | pedestrian | steps | cycleway`
  (foot; `bridleway` is written as `path`). `ln` is present on drivable ways only.
- Not baked: underground and indoor ways (`tunnel` other than `building_passage`, `indoor`, `level` ≠ 0,
  `location=underground`), ways under construction or proposed. They stay in the build cache for the
  navigation graph. `footway=crossing` ways are baked as ways but form no `footway` area.
- A way is cut exactly where a bridge deck begins and ends, so a piece is either wholly on one bridge (`br`) or
  wholly on the ground. `s0` always measures along the whole OSM way.
- Default widths when OSM has no `width`: lanes × lane width (3.1 … 3.75 m by class) plus kerb-side space;
  `service` 4 m (driveway and alley 3.6, parking aisle 5.5); `footway` 2.6, `path` 1.5, `steps` 2.4,
  `cycleway` 2.2, `pedestrian` 8. A default width of a carriageway (not on a bridge, not `service`) is a guess and
  yields to the pavements mapped along the street: the kerbs come in to 0.9 m from the nearer footway, down to
  2.6 … 3.2 m a lane by class and 3.5 m in all (`tools/vw/widths.py`). Pieces of one street get one width, except
  pieces of 60 m and more whose own pavements leave over 0.8 m more. In Saint Petersburg 219 of the 926 km of streets
  in the baked tiles are narrower than the guess, by 1.4 m on average. The drawn roadway, the props and the
  navigation graph all take the same number.
- The other way round, a guessed carriageway grows out to the pavements mapped well outside of it: the strip nobody
  counted as a lane is the one with the parked cars (`tools/vw/streets.py`, stage `streets`). It needs pavements or walls
  on both sides along 55 % of the street, takes at most 3.5 m a lane and two rows of cars, and never lawns, squares, car
  parks, water or other streets. In Saint Petersburg 485 carriageways, 105 km.
- **`pk`: rows of parked cars.** Bits: 1 a row 2 m wide inside `w` at the RIGHT kerb of the line, 2 the same at the LEFT
  kerb, 4 a row half on the pavement at the right kerb (`w` keeps all its lanes), 8 the same at the left, 16 decided. With
  16 set nobody parks where no bit is set; without 16 (or without `pk`: yards, bridges, an older bake) a reader falls back
  to its own rule. Sides count along the line, whatever `ow` says. The lanes `ln` lie in what the rows leave of `w`,
  centred, at least 2.7 m each, else there are fewer of them (`src/world/roads/lanes.js` is the one rule for the painted
  lines, the navigation graph and the cars). A row follows `parking:*` where it is mapped (a ban for the one
  night a week when the street is washed does not count); else the room decides: the lanes
  keep 2.85 m each beside a row on `primary` and `secondary`, a direction 2.6 m on `tertiary`, `unclassified` and
  `residential`; a one-way main street of three lanes and more gives the lane at the kerb to the cars; no row on the side
  of a bus lane or where the trams run in it.
- The two one-way carriageways of a street give way on their pavement sides only: where the guessed widths left no
  real median between them (a gap under 4 m), the ground between the two centre lines stays roadway
  (`ground.twin_fill`), although `w` of both is narrower. Any other patch that only the narrower widths would open in
  the middle of the asphalt (a slip road or a yard entry beside the street: a hole of the roadway that the guessed
  widths would have covered) stays roadway too (`ground.gap_fill`; 9 of them in Saint Petersburg, 656 m²).
- Tram tracks that lie wholly in the roadway of the guessed width stay in it: no way gets narrower than the tracks
  along it and 1.35 m beyond their axis.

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
  "wt": 1,                   // 1 when the bridge is mainly over water, 0 for flyovers
  "of": 7                    // optional: this piece is a side ramp leading onto bridge 7 (see below)
}
```

Deck surface height at a planar point: project the point onto the axis, `t = s / L` clamped to `[0, 1]`,
`y = curbHeight + rise · smoothstep(0, ramp, min(t, 1 − t))`. Everything that stands or moves on a bridge
(markings, lamps, vehicles, the player) uses this one function.

- "Project onto the axis" means the nearest point of the axis polyline; `s` is the distance along the axis to it.
  The steepest gradient of the profile is `1.5 · rise / (ramp · L)`: at most 0.75, except a side ramp of
  `k: "foot"` (stairs leading off a deck), at most 1.2.
- `rise` may be 0 (boardwalks, decks lying on the ground). `0 < ramp ≤ 0.5`; with `ramp < 0.5` the middle
  `1 − 2·ramp` of the bridge is level at `curbHeight + rise`.
- Bridges over water get their profile from their length: a steepest gradient of 5.5 % for river bridges (rise
  capped at 6.5 m, which makes the middle of bridges longer than about 350 m level), rising to 8 % for canal
  bridges of 30 m and less, 10 % for footbridges (rise capped at 3 m), 3 % for railway bridges (capped at 4 m).
  `bridge:structure=humpback` gets 1.6 times the rise. A `layer` tag alone lifts nothing. A bridge with ways really passing under
  it (flyovers, and river bridges whose approach spans cross an embankment road) rises to clear them: 5.3 m
  over a road or tram, 4.3 m over a service road, 6.2 m over a railway, 3 m over a footpath, plus 5.5 m per
  layer above 1 for dry bridges, with ramps at 7 % (road), 6 % (tram), 4 % (rail). Where the bridge itself is
  too short for that, the deck and the axis are extended along the approach ways (up to 140 m road, 220 m rail);
  the gradient never exceeds 12 % (road), 9 % (tram), 7 % (rail): a bridge that still cannot reach its clearance
  stays lower. Footbridges over a road may be as steep as stairs (up to 70 %).
- Dry bridges that follow each other along one road within ramp distance are joined into one viaduct.
- **No steps where a way leaves a deck.** Every way end on a deck meets the next surface at the same height
  (within 0.3 m), so the player, cars and trams never meet a vertical step:
  - A way whose bridge tag stops on the raised part of a deck (the parallel carriageway, the tram tracks or the
    sidewalks of a bridge whose axis was extended along one carriageway) is carried on along its continuation
    until its projection reaches the end of the axis; that stretch joins the bridge (its ways and its deck).
  - A way that runs from one raised node of a deck to another lies on that deck and joins it.
  - A way that leaves a raised deck sideways (a slip road, a staircase, a branching track) gets a **side ramp**:
    a bridge of its own (with `of` = the main bridge's id, `n` its name, `wt: 0`) whose deck is the way buffered
    by its width, minus the main deck, from the point E where the way leaves the main deck (it usually meets the
    deck's ways at a node J on the axis and first crosses the carriageway or the sidewalk) down to the point G
    where a ramp of the way's family reaches kerb level (gradient 8 % road, 5 % tram, 3 % rail, 10 % foot, 45 %
    steps; at most 260 m). The profile function is symmetric, so the ramp's axis starts at a phantom point M
    beyond E (on the far side, over the main deck, as far from E as G is) and runs M → E → G with `ramp: 0.5`,
    `L = 2·|EG|` and `rise` = the main deck's height above kerb level at E: the profile peaks at E and reaches
    kerb level at G. Only the part from E to G has a deck polygon. A runtime draws a side ramp like any deck but
    should not repeat the main bridge's piers, arches or name plates on it. The stretch of the way from J to E
    lies on the main deck and belongs to it. A way mapped too short for the height gets a ramp as steep as
    allowed (the steepest point of a deck at most 75 %; of a foot side ramp, i.e. stairs, at most 120 %, about
    39° on average) and keeps the rest as a step at E. The ramp's walk follows the way round turns of up to
    110° (foot) or 50° (roads, rails) and stops where another deck or ramp already carries the way. A way that
    branches off a side ramp gets a side ramp of its own; its `of` is still the main bridge.
  - Stairs (`highway=steps`) never lie flat on a deck: they always get a side ramp. Bridge-tagged stairs that
    run more than 45° off the longest bridge way within 12 m (stairs from a bridge down to an embankment or to a
    street passing under it, often drawn inside the `man_made=bridge` outline) are not part of the deck either:
    they are side ramps, and their footprint is cut out of the outline.
  - Saint Petersburg: of 1 685 joints between a deck and another deck or the ground, 24 still step more than
    0.3 m (7 more than 3 m): the rail yards at the American bridges and the Tsarskoselsky railway viaduct, where
    tracks fan out in ways the profile model cannot follow; the covered stair hall under the Betancourt bridge;
    slip roads whose ramps merge (prospekt KIMa, the Bolsheokhtinsky bridge); stairs and paths mapped too short
    for the deck's height. `tools/validate.py` tolerates up to 2 % of the joints (and 1 % above 3 m).
- `k: "rail"` covers railway and tram-only bridges. The deck `p` includes sidewalks: mapped `man_made=bridge`
  outlines where they exist, otherwise the member ways buffered by their width (plus 2 m each side for a road
  bridge that has no separately mapped sidewalks).
- The ground under a deck is baked as if the bridge were not there (water, land, the roads passing under); the
  roadway and the foot areas of the ways ON the bridge are not baked: the deck is their surface.
- Bridge ids are assigned per bake (stable for the same input, not across OSM updates). The pieces of one bridge
  all carry the same `id`, `n`, `k`, `ax`, `L`, `rise`, `ramp`, `th`, `wt`, `of`.

### Barrier

```jsonc
Barrier = { "k": "fence", "h": 1.6, "mh": 12.0, "t": "bars", "wt": 1, "pl": Polyline }
// k: fence | wall | hedge | retaining_wall | guard_rail | handrail | chain | city_wall
```

Clipped to the tile. `h` is the height of the barrier itself: the tagged `height` (minus a tagged `min_height`)
or a default per kind (fence 1.6, wall 2.2, hedge 1.2, retaining_wall 1.0, guard_rail 0.75, handrail 1.0,
chain 0.6, city_wall 6.0). Optional `mh`: the barrier stands this many metres above the ground (a railing on a
roof terrace or a gallery, from `min_height`): it spans `mh … mh + h`. Optional `t`: the tagged
`fence_type` / `wall` / `material` value (free text, e.g. `bars`, `railing`, `metal`, `brick`, `concrete`).
Optional `wt: 1`: at least 60 % of the barrier runs within 2.5 m of a water edge, i.e. it is a mapped embankment
parapet or railing: a runtime that builds its own embankment railings should skip one of the two.

### Prop

Point objects. `g: 1` marks props synthesised by the pipeline (not mapped in OSM).

```jsonc
Prop = { "k": "tree", "x": 0, "y": 0, ... }
```

| k | extra fields |
|---|---|
| `tree` | `h` height m, `cr` crown radius m, `lt` leaf type `b` (broadleaved) or `n` (needleleaved); `row: 1` when the tree stands in a mapped `natural=tree_row` (the row is mapped, the pipeline spaces the trees 6 to 8.5 m apart; these carry no `g`) |
| `lamp` | `d` bearing towards the road, `t` type (`street`, `park`); optional `m: "wall"` for a wall-mounted lamp |
| `signal` | `d` bearing in which the traffic it controls is travelling (the lights face `d + 180`) |
| `crossing` | `d` bearing of the road (0 ≤ d < 180), `w` road width m, `sg` 1 when signalised |
| `bench` | `d` bearing it faces |
| `bin`, `bollard`, `hydrant`, `postbox`, `flagpole`, `adcolumn`, `clock` | — (`clock` may have `t: "wall"`) |
| `stop` | `n` name, `d` bearing of the road in the direction of the traffic that passes the stop on its right, `sh` 1 when it has a shelter, `t` `bus`, `tram` or `trolleybus` |
| `subway` | `n` station name |
| `fountain` | `r` radius m, optional `n` name |
| `memorial` | `n` name, `t` type (`statue`, `bust`, `plaque`, `obelisk`, `stone`, `stele`, ...), `wd` wikidata |
| `artwork` | `n` name, `t` type |
| `shrub`, `block`, `cannon`, `planter`, `bikeparking`, `manhole` | — (kinds beyond the original table; a runtime may ignore kinds it does not draw) |
| `gate`, `liftgate` | `d` bearing of the way it closes (0 ≤ d < 180), `w` width of that way m |
| `bump` | speed bump: `d` bearing of the road (0 ≤ d < 180), `w` road width m |
| `billboard` | optional `d` bearing towards the road |
| `chimney` | free-standing chimney mapped as a point: `h` height m |
| `mast` | mast or tower mapped as a point: `h` height m, `t` type |

Optional fields are omitted when unknown (`n`, `wd`, `sh`, `sg`, a `d` nothing could be derived for). Props are
placed at their mapped position, except signals: a `signal` mapped on a way is moved from the centre line to the
right-hand kerb of the traffic it controls. Synthesised by the pipeline (`g: 1`): `signal` props at a signalised
junction mapped as one node (one per approach, at the right-hand kerb, set back from the junction), and `bollard`
props spaced 1.5 m along a mapped row of bollards, and the trees and lamps described below.
Props on a bridge stand on its deck: their height comes from the BridgePiece function.

**Kerb rules.** No `signal` stands on the carriageway: where its kerb spot falls inside the roadway (a wide
junction, a slip lane, a mapped carriageway area), it walks on along the right-hand normal of its approach until
it is 0.4 m past the roadway edge, or failing that goes to the nearest point 0.4 m off the roadway. Mapped
street furniture that lies just inside the roadway (a node drawn on the kerb line of a buffered way) is moved to
the nearest spot beside it: lamps and trees up to 1.5 m deep (they end 0.4 / 0.8 m past the edge), stops up to
8 m (0.6 m past the edge, the stop pole stands on the pavement). Deeper ones stay where they are mapped: a lamp
on a traffic island or a tree in a median that the map draws as roadway. Fences, guard rails, handrails, chains and hedges
drawn along a street up to 2.5 m inside its edge (the kerb of the map is a guess, the fence is not on the asphalt) are
moved to 0.25 m behind the kerb, stretch by stretch of at least 6 m; those that cross a way, walls and what stands
along water stay where they are mapped (`features.off_roadway`; 20.7 km in Saint Petersburg). Crossings, gates, lift gates and speed
bumps stand on the way by design. Saint Petersburg: see the validator's "tolerated" lines for what remains.

#### Synthesised trees and lamps (`g: 1`)

OpenStreetMap maps only some trees and few lamps, so stage `synth` adds the rest. Positions depend only on
stable ids (the area's or the way's OSM id) and on a fixed lattice, so a re-bake of the same extract gives the
same props. A synthesised prop never stands on the roadway (any surface), in water, on a bridge deck or inside a
building, and never where a mapped prop of its kind already stands.

- **Trees** fill `natural=wood` / `landuse=forest` (area kind `forest`), cemeteries, gardens and parks, in that
  priority. Lattice step 7.5 / 8.5 / 8.0 / 9.5 m with every point jittered; 88 / 70 /
  60 / 55 % of the points get a tree and the rest form clearings that follow a smooth noise (wavelength 70 / 55 /
  28 / 42 m), so trees stand in groups. Height varies smoothly across an area plus per tree (forest 13 … 25 m,
  cemetery 11 … 22, garden 7 … 17, park 11 … 23), crown radius is 17 … 32 % of the height, conifers (`lt: "n"`,
  narrower crown) grow where the map says so: `leaf_type` of the area, or of the park round it (`needleleaved` 95 %,
  `mixed` 30 %, `broadleaved` none). Elsewhere parks, gardens, the woods inside them and groves under 2 ha are
  broad-leaved only (street.md §11.2), larger woods and cemeteries have about 8 and 6 %, a share that differs from
  area to area.
  A park or garden of which at least 20 % of the land is mapped as wood gets no trees on the rest: the mapper drew
  where they stand, what is left is open lawn. The parks listed in `planting.open` of `city.json` (the Field of Mars)
  get none of their own at all; woods and trees mapped in them stay.
  The ways listed in `planting.rows` (the path of Furshtatskaya's boulevard, whose old lindens the map does not have)
  get a row of trees on either side, `off` metres from the path, `step` metres apart, `h` their range of heights; the
  rules of the next paragraph hold for them too.
  No tree is planted: on a mapped lawn, pitch, playground, flower bed, car park, square, platform, sand, steps
  or pier inside the park, nor within 0.8 m of the paved ones; within 3 m of a building, 1.5 m of the roadway,
  2 m of water, 1 m of the edge of a path, 3.2 m of a rail; within 5 m of a mapped tree or 3 m of the rim of a
  fountain, a memorial, artwork, bench, lamp or stop. An area where mappers have already drawn at least 40 % of the trees it
  would get is left exactly as mapped. Trees of a `natural=tree_row` are not synthesised here: stage `features`
  bakes them with `row: 1`.
- **Street lamps** (`t: "street"`) follow the ways that are lit: `lit=yes` (or `24/7`, `automatic`, ...), and
  untagged streets from `residential` and `living_street` up plus pedestrian streets; `service` ways only when
  tagged; `lit=no` is respected. They stand 0.6 m behind the kerb (`w / 2 + 0.6` from the centre line), `d` points
  at the road. Streets of class `secondary` and above, or at least 11 m wide: both kerbs, 32 m apart along each
  kerb, the two rows staggered by half a step. Pedestrian streets: both sides, 17 m, staggered. Other streets:
  one row, 28 m (`living_street` 22 m), on the water side when the street is an embankment (water within 8 m
  behind one kerb), otherwise on a side chosen from the street's name. A row keeps its rhythm across the pieces
  a street is split into. Where the mapped carriageway (`area:highway`, a way drawn off the middle of its
  carriageway, a lane merged into it) is wider than `w`, a spot that falls on the roadway walks out along the
  normal in steps of 0.25 m, at most 4 m, and stands 0.6 m (0.475 … 0.725 m) behind the edge it finds; only runs
  of at least 3 such spots in a row walk, so a lone spot in the kerb radius of a junction corner stays rejected.
  This lights the north kerb of Nevsky between the Moika and the Griboyedov canal, where the carriageway area is
  0.4 … 1.1 m wider than the way. A street mapped as two one-way carriageways of the same name (a parallel way
  within 30 m beyond the kerb, at two of three probes along the way) has its two inner sides as a median: they
  form one row of their own, so each outer kerb keeps a full row; median spots never walk. The spacings are
  minimum distances: spots are tried every 2.5 m along the way, so
  the actual step is the spacing rounded up to that grid (32.5, 17.5, 30 and 22.5 m), more where a spot is
  blocked. No lamp on bridges, in tunnels and passages, within 3 m of a passage way, or within the
  spacing of a mapped lamp. Where the spot falls on or within 0.5 m of a building (narrow pavements), the lamp
  moves up to 2 m onto that wall and becomes a wall lamp: `m: "wall"`, mounted on the facade (it may then hang
  over a roadway that brushes the wall).
- **Park lamps** (`t: "park"`) follow the footways and paths inside parks and gardens, 0.5 m beside the path,
  alternating sides, 22 m apart on paths tagged `lit=yes` and 30 m on untagged ones (`lit=no`: none).
- **Crossings**: every `highway=crossing` node on a carriageway already has a `crossing` prop from stage
  `features`; nothing is synthesised. The crossing nodes without a prop are footways crossing a tram track and
  crossings of foot-only ways, which have no zebra.
- Saint Petersburg: 63 465 synthesised trees (991 of them conifers, 136 in the rows of `planting.rows`) next to 14 162 mapped ones (10 001 single
  trees, 4 161 in rows),
  26 869 synthesised lamps (22 152 street, 4 717 park, 173 of them on walls; 471 behind a kerb found beyond the
  way's width, 920 on the medians of 2 566 dual-carriageway ways) next to 3 254 mapped ones. `synth_info.lamps`
  in the build cache holds these counts (`street`, `park`, `wall`, `kerb`, `median`, `medianWays`).

### Poi

```jsonc
Poi = { "k": "shop:bakery", "n": "Буше", "x": 0, "y": 0 }   // k is "<osm key>:<value>"
```

Keys: `shop`, `amenity`, `tourism`, `office`, `craft`, `leisure`, `healthcare`, `historic`, `club`, and
`railway:station`. `n` is optional (name, else brand). Street furniture that is a prop (benches, bins, post boxes,
fountains, memorials, artworks ...) is not repeated as a POI. A POI mapped as an area (a shop that is a whole
building, a park) is placed at a point inside it.

## far.vwz

Simplified volumes of every building for the skyline, grouped by tile.

```jsonc
{ "format": 1, "tiles": { "<i>_<j>": [FarBuilding, ...] } }
FarBuilding = { "id": 123456, "h": 21.5, "mh": 0, "lv": 5, "rs": "hipped", "rh": 2.5, "rd": 135, "ro": "along",
                "c": "#...", "rc": "#...", "ar": "classicism", "nw": 1, "era": "historic", "p": Polygon }
```

- `id`, `h`, `lv`, `rs`, `rh`, `era`, `p` are always present and mean what they mean on a Building; `mh` is given
  when above 0; `rd`, `ro`, `c`, `rc`, `ar`, `nw` are copied when the volume has them. `id` is the id of the
  building, or of the part for a volume that is a part. No wall flags, names or entrances.
- A volume is stored in the tile of its building (the same tile as in the chunks), coordinates are tile relative
  centimetres as in chunks, footprints are not clipped.
- Footprints are simplified with a tolerance of 1.5 m (less for small footprints: `0.12 · √area`, so that a
  spire 2 m across stays a polygon), holes smaller than 150 m² are dropped. Polygons are valid, outer ring
  counter-clockwise.
- A building without parts is written as its outline. A building with `hp` is replaced by its parts, so that
  domes, drums and spires survive; of these, parts smaller than 12 m² are dropped unless they have at least 5 m of
  own height or are the tallest part of the building. Carved passages do not exist here: a building that has
  parts only because a passage was carved is written as its outline, and the two halves of a carved part are
  written as the one part they were cut from.
- Every building of the chunks is present, either itself or through at least one of its parts
  (`tools/validate.py` checks this). Saint Petersburg: 30 517 volumes, 220 000 vertices, 1.5 MB.

## addresses.vwz

What the search on the map finds: every named street and every address of the chunks. It is not a stage of the bake:
`node scripts/addresses.mjs` derives it from the finished chunk files, so **run it after every bake that writes chunks**
(`npm run bundle` does it by itself, and `tests/address-search.test.js` fails while the file and the chunks differ). The
page fetches it when the search box is first used.

```jsonc
{ "format": 1, "addresses": 18162, "streets": [Street, ...] }          // streets sorted by name
Street = ["Невский проспект", 1792, -713,                               // name; a point of the street near its middle: e, n
          "1/4|2|3 литА|...", [e0, n0, de1, dn1, ...]]                  // optional: house numbers by number, and a point of each
```

All coordinates are planar metres, whole. The points of the houses are differences, each to the one before it. The point of
a house lies on its outline, in the middle of the side nearest to the street of its address (where no such street runs
within 120 m: on a wall flagged STREET). Spellings of one street (`Канала` / `канала`, `е` / `ё`, `линии В.О.` / `линия
В.О.`) are one entry under the name the map draws; an address on several buildings is the largest of them; the few
addresses without a street are left out. Numbers are kept as in `ad`: `16/21`, `4 к2`, `9 литБ`, `12 с1`.

## relief.vwz

Heights of the ground above sea level, for a city with hills. Made once by hand with `tools/relief.py` (sources, accuracy and the
whole design: `docs/design/relief.md`), committed beside the baked files; the bake only names it in the manifest. Without
`manifest.relief` a city is flat and nothing below is read. `on` missing or false: the file is there, the city stays flat unless the
address says `?relief=1`; `?relief=0` flattens any city.

```jsonc
{ "v": 1, "e0": -19000, "n0": -23500, "step": 25, "w": 1441, "h": 1773, "unit": 0.02,   // south-west post, posts per row, rows (south first)
  "land": "<base64>",     // ground, metres above sea level = value * unit
  "drop": "<base64>" }    // how far the water of that place lies under that ground, 0 away from water
```

Each field is `w * h` values 0..65535 as residuals of the planar predictor `west + south - southwest` (first row: `west`, first
column: `south`), zigzag coded, all low bytes, then all high bytes. Between the posts the height is linear in two triangles per
cell, cut by the diagonal from south-west to north-east: **page, workers and shaders all use exactly this surface**
(`src/world/relief/field.js`, `src/world/relief/shader.js`).

**All other files stay flat.** Heights in them are metres above the ground of that place, as in a city without hills, and so are
all heights on the page; only the vertex stage adds the hill. A tile that reaches a worker has one field more, put there by
`tiles.loadChunk` and never baked: `"h": { "o": -12, "w": 35, "b": "<base64>" }`, the posts of the tile and 300 m around it, 16-bit
land and drop interleaved; read it with `fieldOf(tile)`.

## nav.vwz

Everything that moves through the city reads this one file: cars and carriages, trams, pedestrians, buses, boats
and trains. It is a gzip(JSON) object like the other `.vwz` files.

```jsonc
{
  "format": 1,
  "scale": 10,                       // coordinates are integers in 1/scale metres: decimetres
  "bounds": [minE, minN, maxE, maxN], // metres: the tile rectangle of manifest.tileRange; nothing lies outside
  "names": ["", "Невский проспект"], // string table; index 0 is "no name"
  "streets": Graph,                  // drivable ways and foot ways, one graph with shared nodes
  "tram":    Graph,                  // tram tracks
  "rail":    Graph + { "stations": [{ "n": nameIndex, "x": 0, "y": 0 }] },   // railway tracks, railway stations
  "water":   Graph,                  // centre lines of rivers and canals
  "squares": [{ "n": nameIndex, "p": Polygon }],   // pedestrian squares: walk anywhere inside
  "routes":  [Route]                 // bus, trolleybus and tram routes
}
```

Coordinates in this file are **absolute** planar coordinates (east, north of `manifest.origin`) in integer
decimetres: `e = x / scale`, `n = y / scale`. Polygons of `squares` use the same unit, with rings as in chunks
(flat arrays, outer counter-clockwise, holes clockwise). Squares are mapped pedestrian areas of at least 150 m².

### Graph

```jsonc
Graph = {
  "classes": ["motorway", ...],          // only in graphs whose edges have a class column "k"
  "nodes": { "x": [...], "y": [...], "f": [...] },      // one entry per node
  "edges": { "a": [...], "b": [...], "pn": [...], ...}, // one entry per edge: columns, all of the same length
  "pl": [dx, dy, dx, dy, ...]            // interior points of all edges, see below
}
```

All columns are arrays of integers. Edge `k` runs from node `a[k]` to node `b[k]`; this direction is the direction
of the OSM way and is what "forward" means below. `a[k] != b[k]` except for closed loops, which always have at
least two interior points. Several edges may join the same two nodes.

**Polyline of an edge.** `pn[k]` is the number of interior points of edge `k`. Their coordinates are stored in
`pl` as differences, edge after edge: the first interior point is `(x[a] + dx, y[a] + dy)`, each following one
adds its `(dx, dy)` to the previous point. The polyline of the edge is node `a`, the interior points, node `b`.
`pl` holds `2 · sum(pn)` numbers, so one running offset decodes every edge in order:

```js
let o = 0;
for (let k = 0; k < a.length; k++) {
  let x = nx[a[k]], y = ny[a[k]];
  const pts = [x, y];
  for (let q = 0; q < pn[k]; q++) { x += pl[o++]; y += pl[o++]; pts.push(x, y); }
  pts.push(nx[b[k]], ny[b[k]]);          // decimetres; the length of an edge is the length of this polyline
}
```

Ways are split into edges at every node shared with another way of the same graph, at signals, crossings, give
way and stop signs, where a bridge deck begins and ends, and where they cross `bounds` (they are clipped
there). A stretch shorter than 0.5 m between two such points is no edge: its two nodes become one (a border node
keeps its place on the border). Polylines are simplified with a tolerance of 0.15 m (trams 0.1 m, water 0.5 m).
Every node that lies on the border (within 0.3 m) carries BORDER, also where a way leaves `bounds` exactly at
one of its own nodes or was already clipped there by the extract.

**Node flags** `f` (bit mask; only `BORDER` is used outside `streets`):

| bit | name | meaning |
|---|---|---|
| 1 | SIGNAL | traffic lights (`highway=traffic_signals`) |
| 2 | FORWARD | the signal, give-way or stop sign applies only to traffic moving forward along the way |
| 4 | BACKWARD | … only to traffic moving backward |
| 8 | CROSSING | pedestrian crossing (`highway=crossing`): where a foot edge meets a carriageway |
| 16 | CROSSING_SIGNALS | the crossing has its own lights |
| 32 | BORDER | the way continues beyond `bounds`: traffic appears and disappears here. The node lies on the border (within 0.3 m) |
| 64 | GIVE_WAY | `highway=give_way` |
| 128 | STOP | `highway=stop` |

Without FORWARD / BACKWARD a signal applies to every approach of its node.

### streets

One graph for everything that drives or walks at ground level: drivable ways and foot ways share their nodes,
so a pedestrian route can use both. Underground foot tunnels and indoor ways are left out; road tunnels are
kept (flag TUNNEL). Edge columns besides `a`, `b`, `pn`:

| column | meaning |
|---|---|
| `k` | index into `classes`: `motorway`, `motorway_link`, `trunk`, `trunk_link`, `primary`, `primary_link`, `secondary`, `secondary_link`, `tertiary`, `tertiary_link`, `unclassified`, `residential`, `living_street`, `service`, `track`, `road`, `pedestrian`, `footway`, `path`, `steps`, `cycleway` |
| `n` | index into `names` (0 = unnamed) |
| `lf`, `lb` | lanes for traffic moving forward (a → b) and backward. A one-way street has 0 on one side. Foot classes (`pedestrian` … `cycleway`) have 0 and 0: an edge is drivable exactly when `lf + lb > 0`. A two-way street of a single lane is `1, 1`; its width shows that the lane is shared. From `lanes:forward` / `lanes:backward` when tagged, else `lanes` split in half, else a default per class |
| `w` | width in decimetres: the carriageway (or the path) as baked in the chunks |
| `sp` | speed limit in km/h for drivable edges (tagged `maxspeed`, else per class: 60 for `primary` and `secondary`, 50 `tertiary`, 40 `residential` and `unclassified`, 20 `living_street`, 15 `service`, 10 `track`); 0 on foot edges |
| `br` | id of the bridge that carries the edge (BridgePiece `id` in the chunks), 0 = on the ground. An edge is wholly on one bridge or wholly off |
| `f` | flags, see below |
| `sl`, `sr` | drivable edges only: where a pedestrian walks along the street, as a distance in decimetres from the centre line to the left / right of the edge direction (`w / 2` plus half of the free pavement, at most 3 m beyond the kerb). 0 = do not walk along this side: there is no room (a wall or water at the kerb), or the pavement is mapped as its own `footway` edge that runs along that side |
| `pk` | optional (0 = undecided). Where cars stand at the kerbs: the bits of `pk` of a Way, sides relative to a → b |
| `ml` | optional. One-way carriageways whose opposite carriageway is drawn closer than the two half widths (Ligovsky prospekt): how far the lanes may reach to the LEFT of the centre line in the direction of travel, in decimetres; the gap between the two centre lines is shared in proportion to the widths, so the lanes of the two never overlap. 0 = no limit (lanes are laid out over the whole `w`). A bake without the column: the runtime works the same number out (`medianLimits` in `src/sim/nav/build.js`) |

**Edge flags** `f`:

| bit | name | meaning |
|---|---|---|
| 1 | PASSAGE | runs through a building passage (the carved corridor in the chunks) |
| 2 | TUNNEL | road tunnel or underpass |
| 4 | LIT | `lit=yes` |
| 8 | ROUNDABOUT | part of a roundabout (traffic on it has priority) |
| 16 | PRIVATE | closed to through traffic: `access` / `motor_vehicle` / `vehicle` is `private`, `no`, `customers`, `delivery` … Cars only end or start a trip here |
| 32 | GATED | a gate, lift gate, bollard or block stands on the edge (the prop is in the chunks). Pedestrians and cyclists pass. Cars treat it like PRIVATE: a trip may start or end behind it (a resident's yard), but no through route uses it. Buses ignore it on their Route |
| 64 | CROSSING | foot edge that is a pedestrian crossing over a carriageway (`footway=crossing`) |
| 128 | SIDEWALK | foot edge that is the pavement of a street (`footway=sidewalk`) |
| 256 | WALK | pedestrians walk on the edge itself: every foot class, and the drivable classes people share with cars (`living_street`, `service`, `track`, streets closed to vehicles). Not set where `foot=no` |
| 512 | PSV | with PRIVATE: a bus lane or bus-only street (public transport runs here, cars do not) |

How each kind of traveller reads the graph:

- **Cars, carriages**: edges with `lf + lb > 0`, in the directions that have lanes; avoid PRIVATE and GATED for
  through trips; obey node flags. In Saint Petersburg 98 % of the drivable nodes form one strongly connected
  component. Turn restrictions are not stored.
- **Pedestrians**: edges with WALK, walked on the centre line; plus the sides `sl` / `sr` of ordinary streets,
  walked at that offset; plus anywhere inside `squares`. Cross carriageways at CROSSING edges / nodes. Stairs
  are class `steps`.
- **Buses and trolleybuses** follow their Route and may use PSV edges. The Route is the authority: it may run
  against the lanes of a one-way edge (`lf` or `lb` 0 in its direction) where a contraflow bus lane exists
  (`oneway:bus=no`, `busway=opposite_lane`) or where the map is simply inconsistent; a bus drives there anyway,
  in the lane nearest the centre line. Saint Petersburg: the `nav` stage log counts such references: 14, of
  which 5 run on a tagged contraflow lane and 9 where the map is inconsistent.

### tram, rail, water

- **`tram`**: edge columns `br` (bridge id) and `f`: bit 1 ONEWAY (trams run only forward on this track; nearly
  all tracks, since each direction has its own), bit 2 SERVICE (depot and yard tracks, sidings).
- **`rail`**: the same columns (ONEWAY is never set); `stations` are the railway stations and halts inside
  `bounds` (not metro stations) as points. Underground tracks are left out.
- **`water`**: centre lines of `waterway=river | canal` for boats. Columns: `k` (index into `classes`: `river`,
  `canal`), `n` (name index), `w` (typical width of the water along the edge, decimetres: the median over samples
  every 15 m of twice the distance from the centre line to the nearest bank) and `wn` (the narrowest such width:
  what a boat has to fit through). Both are 0 where the line does not run over baked water. Bridges over the
  water are in the chunks; a boat finds the clearance under them from the BridgePiece profile.

### Route

```jsonc
Route = {
  "id": 240946,                 // OSM relation id
  "t": "bus",                   // bus | trolleybus | tram
  "ref": "151",                 // the number on the sign ("" when untagged)
  "n": "Автобус № 151: …",      // name
  "from": "…", "to": "…",       // optional terminus names
  "c": "#10a855",               // optional colour tag, normalised to #rrggbb
  "m": 13130,                   // optional id of the route_master relation: both directions of a line share it
  "runs": [[114906, -114907, 114908], ...],   // the path, see below
  "stops": [[0, 2, 265, 1318, -45065, 18568], ...]
}
```

- A bus or trolleybus route refers to edges of `streets`, a tram route to edges of `tram`.
- `runs`: one or more runs; a run is a connected sequence of **signed edge references**: `+r` means edge `r − 1`
  travelled forward (a → b), `−r` means edge `r − 1` travelled backward. Consecutive references of a run always
  share a node. A route has several runs when it leaves `bounds` and comes back, or where the OSM relation has
  a gap; runs are in travel order and a vehicle jumps from the end of one to the start of the next. Runs shorter
  than 60 m are dropped; a route with nothing inside `bounds` is not written.
- `stops`, in travel order: `[run, index, d, nameIndex, px, py]`: the stop lies on reference `index` of run `run`,
  `d` decimetres along that edge in the direction of travel; `nameIndex` into `names`; `px, py` is the place
  where passengers wait (the platform or pole, decimetres, absolute). Only stops inside `bounds`. Every Route has
  at least 2 stops: one with fewer inside `bounds` carries nobody anywhere and is not written.
- One relation is one direction of a line; the opposite direction is another Route with the same `ref` and `m`.
- Saint Petersburg: 248 routes (169 bus, 44 trolleybus, 35 tram) with 4 052 stops; 212 routes are a single run;
  14 relations with fewer than 2 stops in the baked area and 47 with no edge in it are not written.

Size: 2.3 MB for Saint Petersburg (137 000 nodes and 185 000 edges in `streets`, 4 665 km).

## overview.png

Top-down picture of the ground for the far ground plane and the map: land, green areas, roads, rails; buildings
are **not** drawn (the 3D skyline stands on it); water pixels have alpha 0. North is up; pixel (0, 0) is the
north-west corner of `manifest.overview` bounds.

- Bounds are the tile rectangle of `manifest.tileRange`. Every tile is a whole number of pixels
  (`floor(4096 / max(tiles across, tiles down))`, at most 500: a small test bake is not drawn finer than 0.5 m
  per pixel), so the long side is at most 4096 px. Saint Petersburg:
  4095 × 3367 px, 91 px per tile, 2.75 m per pixel, 2.9 MB.
- Drawn, bottom to top, from the same data as the chunks: land, the area overlays (grass, parks, forest, footways,
  squares, railway ballast …), the roadway coloured by surface, tree canopies (mapped and synthesised), bridge
  decks, railway tracks (at least one pixel wide) and tram tracks. Colours are muted daylight colours of the
  materials (asphalt `#68696d`, land `#aba79e`, grass `#809960`, forest `#58794a`), not map colours.
- Antialiased: rendered at 4 × 4 samples per pixel. Shore pixels are partly transparent (alpha 64, 128 or 192).
  Fully transparent pixels carry the colour `#485c68` in RGB, so that texture filtering across the shore line
  blends towards a water colour rather than black.
- Stored as an 8-bit palette PNG with per-entry alpha, which every browser decodes to RGBA: opaque pixels are
  exactly alpha 255.

## photos/

Photo surfaces of the landmarks (rules and sources: `docs/photos.md`), written by `scripts/pack-photos.py` from
`scripts/photos/sources.json`, not by the pipeline of `tools/`. A city without photo surfaces has no such folder.
Nothing here is part of the first load: the index is fetched after the start of the city, an atlas when the player is
near its landmark.

- `photos/<landmark>.webp`: the atlas of one landmark, WebP with alpha, sRGB, at most 2048 px a side and about 400 kB.
  Each panel is straightened to its real proportions; alpha is the shape it was cut to (0 outside), and the colours
  run on under alpha 0, so that mip levels stay clean. Panels lie 16 px apart.
- `photos/index.json`:

```jsonc
{
  "version": 1,
  "landmarks": {
    "savior-on-blood": {                    // landmark id = the name of its atlas
      "file": "savior-on-blood.webp",
      "bytes": 402422, "size": [1568, 1760], "sha256": "c1fb...",
      "panels": {
        "west-crucifixion": {               // the id a model passes to g.photo()
          "m": [3.6, 4.1],                  // real width and height, metres
          "mean": "#92836B",                // mean colour inside the shape (sRGB of the linear mean)
          "grid": [5, 6, "92836B51..."],    // columns, rows, then (cols+1) x (rows+1) colours RRGGBB of the corners
                                            // of the cells, row by row from the top left: what the surface shows
                                            // until the atlas is there
          "outline": [[0.025, 0], ...],     // its shape in the unit square, u right, v UP, counter-clockwise
          "surface": "mosaic",              // mosaic | paint | relief | stone | wood | metal: how it is shaded
          "glint": 0.7,                     // 0..1, how strongly gold smalt flashes (mosaic)
          "source": "sob-west-crucifixion", // key of "sources"
          "shows": "...",                   // what it is, in words
          "uv": [0.0054, 0.0048, 0.578, 0.586],  // its rectangle in the atlas: u0, v0, u1, v1 with v DOWN
                                            // (v0 = top of the panel), half a texel in from its edge
          "px": [8, 8, 899, 1024]           // the same in pixels: x, y, width, height
        }
      }
    }
  },
  "sources": {                              // only the photographs in use
    "sob-west-crucifixion": { "title": "File:....jpg", "author": "...", "licence": "CC BY-SA 4.0",
                              "licenceUrl": "https://...", "page": "https://commons.wikimedia.org/wiki/File:..." }
  },
  "authors": ["..."],                       // each author once, for the credit in the help
  "note": "..."                             // the licence of the atlases (share alike)
}
```

A reader takes a panel it cannot read (a missing or malformed field) as absent and draws the model's stand-in;
`grid` may be missing or unreadable (then the mean colour stands in). `.venv/bin/python -I scripts/pack-photos.py --check`
says whether the atlases on disk are the ones of the index.

## landmarks-info.json

The texts of the information cards of the places, hand-written in `cities/<id>/landmarks-info.json` and copied
next to the manifest byte for byte by stage `manifest` (after a change of a text: `--stages manifest`, a second;
`tools/validate.py` fails when the two differ). Keyed by the landmark ids of the manifest and of docs/style/landmarks.md:

```jsonc
{
  "smolny-propylaea": {
    "name": "Пропилеи Смольного",          // the full name (the manifest's name stays the short map label)
    "year": "1923–1924",                   // free text, shown as given
    "architect": "Владимир Щуко, Владимир Гельфрейх",  // free text: architects, sculptors, engineers
    "style": "неоклассицизм",              // free text
    "text": "Два портика-павильона …",      // the card's text
    "group": "ensemble",                   // optional, the group of the «Места» list (src/ui/text.js PLACE_GROUPS)
    "lat": 59.94629, "lon": 30.39152,      // for a place that is not in the manifest: where it is
    "osm": [30121247, 30121249]            // optional: OSM ids of its buildings (see below)
  }
}
```

A building belongs to a place (its card opens when the player looks at it; src/ui/worldInfo.js `indexTileData`)
when, in this order: its `id` is in the place's `osm`; the point of the place lies inside its outline; its name is
the place's name or map label. `osm` names twins and wings that carry another name or no name, and settles names
that two places share. A place outside the city bounds (plus 500 m) is shown only when a hand-built model draws it
(`src/cities/<id>/landmarks/<id>.js`, Лахта-центр): the map pins it to the edge of the city with an arrow and its
distance, and it links no building.
