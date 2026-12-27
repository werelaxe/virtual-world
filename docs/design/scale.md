# Moscow at full size: how the game carries it

Design for the builders of the next waves. Written 2026-12-26 by "scale" (wave w27). Nothing here is in the repository yet; the
patches of section 6 and 8 are ready to apply. Marks: **D** counted or measured here, **C** computed from D, **N** recalled standard,
**E** estimate. Sizes in decimal MB, gzip unless "raw" is said. Scratch and scripts: `city2/work-scale/`.

Contents: 1 numbers · 2 decisions · 3 audit of Petersburg in the code · 4 the city module · 5 loading by area · 6 the choice of city ·
7 the pipeline · 8 faults and patches · 9 repository, build, hosting · 10 order of work and tests · 11 open.

## 1. Numbers

### 1.1 The two cities

| | Petersburg today (D) | Moscow inside the MKAD | |
|---|---|---|---|
| area | 104 km² (1 665 tiles of 250 m) | **872.0 km²** inside the outer carriageway; 14 230 tiles touch it, 14 766 with 300 m margin | D |
| planar extent | E −5 000..6 250, N −4 500..4 750 | E −15 786..13 966, N −20 285..17 522 (origin 55.7539, 37.6208) | D |
| buildings | 26 332 + 23 024 parts | **132 308** (the 121 000 of the brief are ways only), about 157 000 volumes with parts | D, C |
| by distance from the origin | | 0–2.5 km 10 075 · –5.2 km 17 833 · –9 km 30 022 · –13 km 37 308 · beyond 37 070 | D |
| ways for traffic and walking | 4 665 km | **29 854 km** (64.7 km/km² in the centre, 30 at the edge) | D |
| addresses, streets | 18 162, 1 218 | 91 403 houses with a number, 2 922 names | D |
| line relations | 248 routes | bus 2 007, tram 69, trolleybus 7, ferry 13 (metro 34 and trains 978 run apart) | D |

### 1.2 What the first picture of Petersburg costs (D)

Built site on a local server, headless, as a player. The bar for Moscow is **27.3 MB raw / 22.5 MB if the host gzips code**, 290 requests.

| until `__vw.ready` | files | MB |
|---|---|---|
| code | 225 | 7.29 (2.73 gz); the entry alone 0.67 (0.17 gz) |
| chunks | 55 | **10.16** |
| overview.png | 1 | 2.92 |
| start table of the landmarks | 1 | 2.82 |
| nav.vwz | 1 | 2.33 |
| far.vwz | 1 | 1.51 |
| the rest | 6 | 0.21 |

After that 0.3–0.7 MB more (landmark models) without a step of the player. The preset does not matter (low: 27.4 MB). Heap 521 MB (high), 386 MB (low).

**Of the 55 chunks only 20 (5.6 MB) lie within the 2 000 m that the tiles draw.** The other 35 are fetched by the boats:
`src/sim/boats.js:211-217` hands every chunk along every waterway to `boats.fairway`. In Moscow the Moskva river alone touches
108 chunks of 1 km², the Yauza 34 more (D). It has to go into the bake (5.7).

### 1.3 Whole-city files: today, and at today's design for the MKAD

| file | who holds it | Petersburg: gz / JSON / memory (D) | MKAD at the same rates (C) |
|---|---|---|---|
| `far.vwz` | **every** worker keeps it parsed (`workers/tasks/far.js`), the map again on the main thread (`ui/mapData.js`) | 1.51 / 5.5 / 10.4 MB per copy | 7.5 / 27 / 50 MB per copy; 350 MB with 7 workers |
| `nav.vwz` | one worker parses, main keeps typed arrays (`sim/nav.js`) | 2.33 / 11.2 / 28 parsed, 40 typed; `buildNav` 15 s on the loaded machine | 15.4 / 74 / 185 parsed, 256 typed; 100 s |
| `overview.png` | far ground (every worker, half resolution), map, shore field, water | 2.92; 4 095 x 3 367 px, 55 MB decoded; shore field 27.6 MB | 24 MB at 2.75 m/px: 12 000 x 13 700 px, 660 MB decoded, field 330 MB: impossible. One picture of 4 096 px: 9.6 m/px, too coarse for shores |
| `manifest.json` | main | 9 kB, 120 chunk names | 982 names + 200 places: 40 kB, fine |
| `addresses.vwz` | when the search opens | 0.11 (6.1 B an address) | 0.56, fine as one file |
| `landmarks-info.json` | `ui/worldInfo.js:316`, `audio/audio.js:254`, `sim/boats.js:332` | 0.12 raw, 170 places | about 0.3 raw for 400 places, fine |
| start table `start-<city>.vws` | one worker, main | 2.82 | grows with every model: see 5.6 |
| boats survey | one worker, once | 10.16 of chunks | 108–142 chunks, 20 MB or more: see 5.7 |
| voices | after `tiles:ready`, one by one | 3.5, 297 files | same kind, own folder |
| chunks | tiles, by distance | 19.4, 186 kB/km² | about **100** (85–130): 355 kB/km² in the centre, 76–140 outside; largest 1 km² file in Moscow 430 kB, in Petersburg 396 |

Rates of eight baked windows are in 7.3.

## 2. Decisions proposed

1. **One grid of 2 km cells** (8 x 8 tiles, `cell = floor(tile / 8)`) for everything that is whole-city today: `far/`, `nav/`, `ground/`.
   It is exactly the group the far system already builds, so a far task reads one file and keeps nothing.
2. **A coarse layer of the whole city** beside it: `far-lo.vwz` (every building as a box, 6.4–8 B each, **about 1.1 MB for all of
   Moscow**) and `ground-lo.png` (16 m/px, fixed palette, at most 1.0 MB). The skyline of the whole city stands at once.
3. **nav in a sliding window of 3 x 3 cells** (36 km², in the centre 2 330 km of ways: half of Petersburg's graph), with fixed slots so
   that the numbers of edges on kept cells never change.
4. **Chunks of 2 x 2 tiles** (500 m) for Moscow: `chunkTiles: 2`. Costs +0.3 % to +2 % of bytes (D) and cuts the first download by a
   fifth (64 files = 16 km² in place of 20 files = 20 km² for a radius of 2 000 m, C).
5. **`clip`**: the bake covers the ring road plus 300 m, not the rectangle: 14 766 tiles in place of 18 910.
6. **Petersburg's files stay as they are.** The reader takes both forms, told apart by the manifest (`grid`), never by trying files.
   (A new bake of Petersburg with the repaired tools does change its paving strips: 8.1.)
7. **City module** `src/cities/<id>/index.js` (section 4): shared code never names a city.
8. **Choice of city** before anything is loaded, always shown on a plain address, skipped by direct links (section 6, patch ready).
9. **Pipeline**: one extract of the whole city, then the stages by windows in a process pool (section 7).
10. **Heights of interchanges** need a new deck profile (8.3): the only fault found that no small patch repairs.

First picture of Moscow with this (spawn in the centre, C):

| | MB | basis |
|---|---|---|
| code | 7.3 raw | as today; landmark code stays lazy |
| chunks within 2 000 m | 5.7 | 16 km² x 355 kB (centre, D) |
| start table | 2.8 | capped, 5.6 |
| far-lo | 1.1 | 157 000 x 7.3 B |
| far, 9 cells | 1.3 | 36 km² x 37 kB |
| ground-lo + 4 sheets of 2 km | 1.0 + 0.5 | 872 km² x 0.6–1.2 kB; 16 km² x 29 kB |
| nav, 9 cells + transit index | 1.4 + 0.2 | 36 km² x 38 kB; E |
| boats plan, rest | 0.3 | E |
| **sum** | **21.6** | below the 27.3 of Petersburg |


## 3. Audit: where the code is tied to Petersburg

"Change": S under 30 lines, M 30–150, L more. "Moves" means the table goes to `src/cities/spb/` word for word and the shared file
takes it from the city module (section 4); its look does not change. The Moscow content is in `docs/style-msk/street.md`, `docs/style-msk/life.md` and the
other papers of this wave.

### 3.1 Real couplings that break or falsify Moscow

| where | what it does | Moscow needs | change |
|---|---|---|---|
| `world/roads/cityGround.js:5,7,14` | static import of `cities/spb/ground.js`, table `CITIES` | found by the module | S |
| `world/vegetation/gardens.js:13,53,170` | static import of the Summer Garden plan; `CITY_GARDENS` | module `gardens`; Alexander Garden, Tsaritsyno, VDNKh | S + content M |
| `sim/nav.js:45,65,71,79` | `CLOSED_WAYS` import, `BUS_LANES`, `DRIVE_MOVES` by OSM id | module `nav`; the Kremlin and Red Square closed to cars, bus lanes | S + content M |
| `sim/scooter/rules.js:12,14` | import of the no-ride zones | module `scooterZones` (or none) | S |
| `sim/boats/places.js:51` (340 lines), `schedule.js:8-122`, `lanes.js`, `fairway.js`, `types.js` | routes, landings, moored ships, Navy Day, season, boats per km by river name | module `boats`; Moskva river routes, season, no parade | M + content M |
| `sim/transit/catalog.js:45,475-486`, `schedule.js:16-22` | models, liveries, headways: Vityaz-M, Bogatyr-M, LVS-86, blue buses, trolleybuses | module `transit`: blue-white electric buses, Vityaz-Moscow, «Львёнок», headways; ordinary trolleybuses are gone (`docs/style-msk/street.md`), drop the 7 relations of the map | L (new models) |
| `sim/vehicles/batch.js:143` | number plate regions 78, 98, 178, 198, 47 | module `plates: ['77','97','99','177','197','199','777','797','799']`, some 50, 150, 750 (N) | S |
| `sim/traffic/clock.js:14-49,76,105,107,150,152` | tier A names, Neva embankments, Nevsky west and east of Vosstaniya by x | module `streets.tierOf(name, class, e, n)`, `streets.flow` | M |
| `world/facade/streets.js:10-67`, `world/lamps/place.js:67-138` | the same tier A list twice more, floodlit fronts, crook posts, posts by planar place, lights over squares | the same `streets` (one list, not four), `lamps.posts`, `lamps.squares` | M |
| `sim/people/demand.js:368-417`, `crowd.js:527` | tiers a fourth time, night streets, `SPB_STRETCHES`, zones | `streets` + `people.stretches`, `people.night` | M |
| `sim/traffic/sim.js:1406,1638` | «Невский проспект» by name: lights, turns | `streets.isMain(name)` | S |
| `sim/traffic/parked.js:338-380` | coach streets, stations named «Санкт-Петербург-», kerbs without parking | module `parking` | S |
| `sim/traffic/census.js:25-55` | check points of the counts (a tool) | module `census`, optional | S |
| `sim/carriages/routes.js:11-32` | stands and the grand route | module `carriages`; Moscow: none, the system stays off | S |
| `sim/people/sites.js:16,163`, `sim/animals/places.js:12`, `sim/birds/species.js:16-50` | places of crowds, cats, gun and feeding of birds, mandarin ducks | modules `sites`, `animals`, `birds` | S each + content |
| `world/signage/place.js` `CHAINS` ~128-141, `:813`, `OLD_TRADES` | shop chains: «Буше», «Петербургские аптеки», «Буквоед», «Семишагофф» | module `signage.chains`, old trades only where the style is old | S + content |
| `world/signage/build.js:13-29,69-198`, `text.js:166-217` | street and house plates of street.md 3.2: navy enamel, lantern plates | module `signage.plates` (kind `spb` or `msk`); new Moscow plates | L |
| `world/lamps/catalog.js` (207 lines) | posts L1–L13 | module `lamps.types`; Moscow posts | L |
| `world/bridges/types.js:38-123,162-248`, `build.js:366,409` | looks and dimensions by bridge name | module `bridges.named` | M |
| `world/bridges/schedule.js:17-96`, `draw.js:49-73`, `leaf.js:48,78` | night openings of drawbridges | module `bridges.draw`; Moscow null: no drawbridge logic runs | S |
| `world/embankments/rules.js:93-152`, `build.js:51` | kinds of bank by river name and boxes, granite colour | module `banks.classify(name, e, n)`; Moskva river, Yauza, ponds | M |
| `world/water/ice.js:21` | ice by day of the year | module `ice` | S |
| `render/weather/calendar.js:48-78,726`, `weather.js:381` | weather shares, rain days, temperatures of Petersburg | module `climate`: the same four tables | S + content |
| `world/far/outer.js` (717 lines) | gulf, coast, Lakhta tower, forests round the data | module `outer(ctx)`; Moscow: a plain ring of the green belt and suburbs beyond the MKAD | L |
| `world/festive/plan.js:651`, `figures.js:135` | garland spans of Nevsky | already half in `cities/spb/festive.js`: move the rest | S |
| `audio/places.js:7`, `audio/place.js:17,27`, `audio/schedule.js`, `ambience.js:68-91` | noon gun, chimes, bell towers, touts, white nights | module `sounds`; Kremlin chimes at every quarter, no gun | S + content |
| `audio/voices.js:673,873`, `scripts/pack-voices.py:22-1022`, `scripts/voices/*-spb*` | spoken lines and stop names | `public/data/msk/voices/`, `--city` for the script | M |
| `ui/start.js:12` `MOODS`, `ui/panels/time.js:217-226`, setting texts `far.js:84`, `fireworks.js:39` | «Белые ночи», «ёлка на Дворцовой», «залив и Лахта» | module `days` (quick dates with texts), `manifest.tagline`, `outer.label` | S |
| `ui/walks.js:22` | progress of the walks under one key for all cities: opening Moscow would wipe that of Petersburg | key per city | in the patch |
| `ui/text.js:251-511`, `ui/addressSearch.js:17-152` | street kinds, «линия В.О.», bridge group | add «Кольцо», «просека», «аллея», numbers with «к», «стр», «с» («12 с1» is known already) | S |

Same names, wrong place: «Инженерная улица», «Миллионная улица», «Дворцовый проезд», «Дворцовая площадь» exist in Moscow too (D), as
do a «Троицкий мост» (Kremlin) and «Театральная площадь». Today they would get the parade tier, the night openings of a Neva bridge and
a point of the carriage route of Petersburg. So the tables must be chosen by city, not left in because "the names will not occur".

### 3.2 Harmless, may stay

`core/city.js:309,355` (stand-in origin, last fallback `spb`), `core/env.js:21-28` (overwritten by the city), `world/landmark/ext/*` and
`landmark/glazing.js:87-161`, `mats.js:112` (keyed on model ids), `world/water.js`, comments, about 80 tests that use `spb` as fixture.
Found by city id already, nothing to do: `ui/walks.js:21`, `world/fireworks.js:32`, `opening.js:28`, `festive.js:38`, `guide.js:35`,
`landmark/registry.js:10`.

### 3.3 Scripts, tools, page

| where | what | change |
|---|---|---|
| `index.html` meta `claude:search` | names Petersburg only | S, text in 6.4 |
| `scripts/bundle.mjs:21` and its README text | `virtual-world-spb` | name `virtual-world`, option `--city=` to ship one city; S |
| `scripts/addresses.mjs:157`, `lm.mjs:43`, `robot.mjs:134`, `robot/world.mjs:43`, `check.mjs:22,70`, `shot.mjs:20` | default city or its poses | `--city=`; poses of the check in `cities/<id>/check.json`; S |
| `tools/vw/heights.py:66,138` | `HISTORIC_CORNICE_MAX = 23.5` | from `city.json style.corniceMax`; Moscow null; S |
| `tools/vw/colors.py:60-124` | hues of tags mapped to Petersburg's paints | palette from `city.json`; M |
| `tools/enrich/*.py`, `join.py:61-63`, `enrich/cities/*.json` | sources of years and styles | new entries; content M |
| `world/palette.js`, `facade/styles.js` | 14 style classes of Petersburg | not a coupling but a gap: Moscow's classes are the work of the architecture paper; L |

## 4. The city module

`src/cities/<id>/index.js`, default export, **plain data and pure functions**, no import of three.js or of a system, so that workers and
tests can load it. Everything is optional; `null` or absent means the neutral rule given here. Big content (landmarks, walks, festive,
salute, opening, underpasses) keeps its own file and its present glob: it stays lazy.

```js
export default {
  id: 'msk',
  streets: {                       // one table for the facades, the signs, the lamps, the traffic and the people
    tierOf(name, cls, e, n) {},    // 'W'|'R'|'A'|'V'|'P'|'B'|'C'|'D'|'E', or undefined: the class of the way decides
    complete: false,               // true: every carriageway gets a tier, the shared code does not guess E from the houses
    isMain(name) {},               // the show street of the city; neutral: false
    flood(name, cls, e, n) {},     // fronts under floodlight: 0 not, 1 until about 01:00, 2 to sunrise
    flows: [{ peak, mid, night, perHour }],   // cars per 100 m of lane at the peak, 13:00, 03:00; cars an hour a lane carries
    flowOf(name, cls, e, n) {},    // the row of `flows`, -1: by class
  },                               // builders that know A B C D P E only ask `ownTier` (src/world/facade/streets.js): W, R, V are B there
  plates: { regions: [] },                       // number plates of cars, each code as often as it stands in the list; neutral: ['77']
  signage: {                       // src/world/signage/place.js; the plates are drawn by src/world/signage/build.js
    plate(r, h) {}, cornerPlate(r, h) {}, sidePlate(type) {},   // 'A'..'F' (Petersburg), 'MA', 'MB' (Moscow) or null; h: { tier, soviet, historic, yr, ar, e, n }
    plateY: 0,                     // bottom of the set above the pavement, metres; 0: the height of the zones
    parts(number) {},              // sets the parts of a house number apart («12с1» → «12 с1»); null: as in Petersburg
    words: {}, chains: {}, oldTrades: null, lit: {}, litElse: 0.65,   // by Poi kind; RegExp of the trades with gilt boards; share of lit signs by tier
    inscription: [], stair: 'Подъезд', metro: 'box'|'letter',
  },
  lamps: {                         // null or absent: plain modern masts, low path lamps, a flood on a wall
    pick(tier, { name, w, wire, median, r }) {},   // { type, wall: a bracket first, narrow: a cable or a bracket first below this width }
    foot: null, park(garden, r) {}, wall: { type, height: [min, max] },   // types of src/world/lamps/catalog.js
    colour(type, tier, r, e, n) {},                // LIGHT.*; null: the mix of Petersburg
    posts: [], squares: [], roofCables: { C: 5 },  // places with a post of their own, light over squares, data cables on 100 m by tier
  },
  bridges: { named: {}, whole: {}, river(water) {}, rule(piece, water, wet, width) {},   // dress by name, else by rule (src/world/bridges/types.js)
    draw: null },                  // { water, times, raised, spans, decks, season, holidayNights }: null = no drawbridges
  banks: { classify(name, kind, e, n, walled) {}, beach(name, kind, e, n) {}, ownCorners: new Set(), stone: { canal: 0, river: 0, bridge: 0 } },
  climate: { monthly: {}, precipDays: [], tempMean: [], tempSwing: [], wind: 1 },   // src/cities/<id>/climate.js; wind: against Petersburg's 2.75 m/s; `year` (optional): which of the possible years is played, chosen so that the walk starts in the sun. Neutral: src/cities/climate.js, N55 averages
  whiteNights: null,                             // days [first, last]; the line in the time panel and more people at night
  address: { long: false, self: null },          // «13 к2 с1» as «13, корп. 2, стр. 1»; RegExp for the city's own name before an address
  ice: { first: 335, full: 355, breakUp: 74, gone: 90, most: 0.3 },   // days of the year; most: the largest cover. null: no ice
  nav: { closed: [], busLanes: [], moves: [] },  // by OSM id
  parking: { terminus: /вокзал/i, coach(name) {}, police: [], never(name) {}, share: {} },   // share of the kerb by tier where it differs
  transit: { modes: ['bus', 'tram'], share(model, ref, busy) {}, livery(model, u) {}, routeLamps: false, whiteBoards: 0, electricWhine: false,   // modes null: all of the map
    plate: [7, 9, 7], slogan: '', service: [], isNight(route) {}, nightService: [], headway(route) {}, cap: { road: 60, tram: 14 } },
  boats: null, carriages: null,                  // boats: () => import('./boats.js'), carriages: { stands, grand, banned }; null: the system stays off
  scooter: { season: [91, 334], limit: 25, zones: null, texts: { season: '', place: '', slow: '' } },   // zones: () => import(...); texts of the menu
  people: {
    zoneOf(name, cls, x, z) {},    // a key of ZONE (src/sim/people/demand.js), '' by class; world z = -north
    table: { N1: [] }, months: { tourists: [], residents: [] }, weeknight: 0.35, sunny: null,   // rows of people per hour that differ
    squares: {}, squareLandmarks: {}, sites: {},   // people per 1 000 m²; where the scenes stand (src/cities/spb/sites.js)
    walkBikesOver(name) {}, cycleStreet(name) {}, cadets: false,
  },
  gardens: { gardens: [], boulevards: [], clippedRows: [], denseConifers: false }, ground: { ground: null, plazaGlsl: '' },
  animals: { hermitage: {}, bronze: [] },         // cats with a place of their own; null: none
  birds: { gun: null, feeding: [], roosts: [], mandarin: null, gulls: { share: 1, days: null, roofs: false }, crows: 1, swifts: [138, 222] },   // also for the ear (audio/ambience.js)
  sounds: { voices: false, gun: null, touts: [], chimes: null, towers: [], easterDay: 102,   // chimes: { lat, lon, y, landmark, tune?, gain?, reach? }; tune: { bells, runs, note, rest, hour, stroke }
    river: null, horns: null, guitar: null, main: null },    // RegExp of the big river; days of ship horns, of guitars at night; { name: RegExp, level: dB(A) } of the loudest streets
  days: [{ label: '', text: '', month: 6, day: 21, hour: 13 }],   // quick dates of the time panel; month 1..12, hour optional
  roofs: { gildSky: 1 },   // share of the sky's own colour in the mirror of gilded domes (world/roofMaterial.js); below 1 they stay gold under a blue sky
  outer: { label: 'земля', sea: null, lands: [], rivers: [], districts: [], rise: null, needle: null },   // the world beyond the data (header of world/far/outer.js)
};
```

How it is reached:

- `src/cities/index.js` (new, 25 lines): `const modules = import.meta.glob('./*/index.js')`, `export async function cityModule(id)`:
  the module merged over `NEUTRAL` (one frozen object in the same file). A missing module gives `NEUTRAL`, so a freshly baked city runs.
- `core/engine.js` gets it before the systems start: `ctx.city.mod` (set in `main.js` after `loadCity`). Systems read `ctx.city.mod.x`
  in `init`; nothing reads it per frame.
- Pure functions, on the main thread and in the workers alike, ask `theCity().x` when they are called, never while a module loads.
  `main.js` sets it once with `useCity(id)` and broadcasts `city.use` (src/workers/tasks/city.js) before the first task: functions do
  not survive `postMessage`, so every worker loads the module itself. (Built so in wave 1; the first plan gave `cityId` to every setup
  task.) The unit tests start in Petersburg (tests/setup.js); a test of another city calls `await useCity('msk')`.
- `src/cities/spb/index.js` re-exports the moved tables. **Proof that Petersburg stays: the pictures of `npm run check` and the unit
  tests before and after are the same**; move one table per commit.
- A test `tests/city-modules.test.js`: every module has only known keys; no file under `src/` outside `src/cities/` matches
  `/cities\/(spb|msk)\//` in an import, nor contains the names of the tier A list.

## 5. Loading by area

### 5.1 Manifest

New optional keys; without `grid` everything is read as today.

```jsonc
"chunkTiles": 2,                       // exists already; Petersburg 4
"clip": [[e0, n0, e1, n1, ...]],       // planar metres: tiles outside have no data (ring + 300 m, about 60 points)
"grid": {
  "tiles": 8,                          // a cell is 8 x 8 tiles = 2 km; cell of tile i: floor(i / 8)
  "far":    { "lo": "far-lo.vwz",    "cells": "<ranges>" },        // far/<ci>_<cj>.vwz
  "nav":    { "transit": "transit.vwz", "cells": "<ranges>", "maxNodes": 9000, "maxEdges": 12000 },    // written by the bake; largest cell seen: 8 426 and 11 045 (D)
  "ground": { "lo": {"file": "ground-lo.png", "minE":…, "width":…}, "cells": "<ranges>", "px": 728 }  // ground/<ci>_<cj>.png
}
```

`<ranges>`: one string for a sorted set of keys, `"-9:-4..3,5;-8:-6..6;…"` (column: rows); `chunks` may be such a string too (3 750 files
of 500 m would be 26 kB as a list, 2 kB as ranges, C). Reader `keySet(v)` in `core/city.js`: array or string → `Set`. `City` gets
`cellKeyOf(i, j)`, `cellUrl(layer, key)`, `hasCell(layer, key)`; `plainData` works through `dataUrl` as before.

### 5.2 Far

- `far/<ci>_<cj>.vwz`: today's `far.vwz` with the tiles of one cell. In the centre 150 kB, outside 20–60 kB (D per km² x 4).
- `workers/tasks/far.js group`: argument `url` is the cell's file. No cache of parsed files when `grid` is set (a group is a cell; the
  HTTP cache keeps the bytes). Worker memory for far falls from 10 MB each (Petersburg) to 0.
- `far-lo.vwz`, columns over all buildings, one box each, without their parts, sorted by cell, inside a cell by size (large first):

```jsonc
{ "format": 1, "cells": [[ci, cj, n, nBig], ...],     // nBig: how many are at least 27 m high, or 1 500 m2, or a dome of 20 m
  "x": [], "y": [],                                   // whole metres from the south-west corner of the cell, 0..2000
  "l": [], "w": [], "a": [],                          // sides in metres (w shrunk so that l*w is the area), bearing in 2 degree steps
  "h": [], "s": [], "r": [] }                         // height in m; era 0..2; roof 0 flat, 1 pitched
```

- Measured (D): 6.4 B a box in the centre, 7.8–8.1 outside; the big ones alone are 19 % of the volumes in the centre, 21–42 % outside.
- Drawn as one `InstancedMesh` per cell (unit box, 20 bytes an instance: 3.1 MB on the GPU for the city). `mesh.count = nBig` beyond
  8 km, `n` within. All big boxes at once: about 0.45 M triangles (C). Same colours and light as the coarse detail of `far/build.js`.
- `world/far.js`: groups within `FAR_DETAIL = 5000` m are built from their cell as today; beyond it, and until a group is ready, its
  boxes stand. A group and its boxes never both draw. `_evaluate` walks cells, not tiles (today 45 x 37 tiles; Moscow 123 x 155).
  Hand-built landmarks: their far level is drawn anyway; `far-lo` must leave out replaced ids, so the bake reads `meta.replaces` through
  `tools/vw/domes.py modelled_ids` (exists) and drops them.

### 5.3 Ground picture, far ground, shores, map

- `ground/<ci>_<cj>.png`: today's overview for one cell, 728 x 728 px = 2.747 m/px as in Petersburg, so that `SHORE_SCALE` and every
  distance in pixels keep their meaning. `ground-lo.png`: the whole city at 16 m/px (1 870 x 2 390 px).
- **One fixed palette of 24 colours for all sheets and both cities**, written down in `docs/data-format.md` (land, park, yard, water =
  transparent, 6 road classes, rail, building by era…). Today every bake makes its own (`tools/vw/overview.py`), which would give seams.
  It also halves the bytes: 11–16 kB/km² in place of 21–29 (D); lo 0.6–1.2 kB/km² (D).
- Far ground (`workers/tasks/far.js ground`): the lo picture everywhere, one textured quad per cell within 6 km. Decoded and kept: 9–13
  sheets x 2.1 MB.
- **Shore field** (`world/water/field.js`): one field over the 3 x 3 sheets round the player (2 184 px square, 9.5 MB) for waves, banks,
  boats, birds; from lo a field of 16 m/px for the rest. `water.shoreDistanceAt` asks the fine one first. Recomputed in the worker when
  the player enters another cell; the old one stays until then. Edge pixels of a field are 1–2 km from the player.
- **Map**: lo below 1 px per 8 m, sheets above, at most 16 kept; footprints of the far cells in view only above 1 px per 2 m
  (`ui/mapData.js` asks a worker for `Path2D` strings of one cell in place of the whole city).

### 5.4 Nav

Format of `nav/<ci>_<cj>.vwz`: today's `nav.vwz` for one cell (`bounds` = the cell), plus

- `nodes.f` bit 256 `SEAM`: the node lies on a cell border where the way goes on. `nodes.g`: city-wide id of seam nodes, else 0. The two
  halves have the same `g`, the same position, the same `br`;
- `edges.w`: id of the uncut piece, so that a cut edge can be named across the seam (for signals and routes);
- turn restrictions and signals belong to the cell of their node; a node nearer than 15 m to a border is moved out of the cut (the cut
  goes at the middle of the edge), so no junction lies on a seam.

Window (`workers/tasks/nav.js window`, `sim/nav.js`):

1. 3 x 3 cells round the player. It moves when the player is more than 300 m inside another cell: the next unloaded street is at least
   1 700 m away; moving cars are drawn to 700 m at the most (`traffic.distance`). Whoever simulates further is clamped to 1 500 m.
2. Nine **slots**, each `maxNodes` and `maxEdges` long. A cell keeps its slot while it is loaded, so **edge and node numbers of kept
   cells never change**; the rest of a slot is dummy edges (class `none`, no lane, no length), skipped by the few loops over all edges
   (`nav/build.js`, `pavement.js`, `draw.js:215`, `parked.js:397`, `riders.js:330`, `boats/network.js:33`).
3. The worker reads the new cells, merges them into one input (seam pairs become one node: the lower slot's), runs `buildNav`, returns
   typed arrays. Cost in the centre 2 330 km: 8 s on this loaded machine, 23 MB typed (Petersburg today 15 s, 40 MB).
4. Main: `nav.swap(data)` replaces the arrays **inside** the same `NavGraph` objects between two frames, then
   `events.emit('nav:changed', { dropped: [[e0, e1], ...] })`. Users remove what stands on dropped edges (cars, walkers, buses fade out
   as at a BORDER today) and forget caches by edge (`tierCache` and the like: key them on `nav.version`).
5. Signals are keyed on `(cell, node)` and run on the clock, so a light shows the same phase after a swap.
6. No swap while the player flies faster than 60 m/s or above 400 m; one afterwards.

Petersburg: one input file, one slot of its exact size, never swapped. `edgeName`, `edgeBridge` stay Uint16 (2 922 street names).

### 5.5 Lines

`transit.vwz`: `{routes: [{id, mode, ref, name, stops: [[nameIdx, s, e, n]], length, headway}], names}` for the whole city (about 1 000
lines both ways, 0.2 MB E). Each nav cell carries `runs: [[route, s0, edges...]]`: the stretch of a line inside it, `s0` metres from its
start. A vehicle's place follows from the timetable alone (`s = f(clock)`), so it appears on the run where it belongs when the
cell arrives, and leaves at the end of the last run. A route with several runs exists already (`sim/nav/transit.js` jumps between them).

### 5.6 Landmarks

`src/world/landmarks.js` loads the far level of **all** models before the first frame. With 200–300 models in Moscow the start table
would be 5–8 MB (E from 2.82 MB for the 224 of Petersburg, which are small bridges for a good part). So:

- `scripts/landmark-start.mjs` writes `start-<city>.vws` (metas of all models, far levels of those with `meta.far: 'city'` or within
  3 km of the spawn) and `start-<city>-<ci>_<cj>.vws` for the others by cell. Limit for the first: 2.8 MB, checked by the plugin (warning).
- `meta.far: 'city'` for what is seen across the city: the Kremlin, the seven Stalin towers, Moscow City, Ostankino, Christ the
  Saviour, Luzhniki, the university, the Shukhov tower, bridges of the Moskva river near the centre.
- `replaced`, `zones`, `basins` come from the metas, so they are complete at once and the far-lo boxes never stand inside a model.
- Models outside `city` ask for their cell table at 6 km. Until then the far-lo box of the building they replace would be missing: the
  meta's own `radius` and `height` give one box.

### 5.7 Boats, guide, places

- Boats: stage `boats` in `scripts/` (Node, the same `fairwayInput` and `boats.fairway` code) writes `boats.vwz` = `res.plan`,
  `links`, `calls`; `sim/boats.js load` reads it when `manifest.stats.boatsBytes` is there, else surveys as today. **Do this for Petersburg
  first: it saves 4.5 MB (17 %) of its own first download.** Every bake of chunks must run it again (as `addresses.mjs`).
- Guide on foot (`world/guide.js`): routes only inside the nav window (about 3 km); further places get «Далеко пешком» and the button
  «Перенестись».
- `ui/walks.js`: a walk loads with its first stop; fine as it is.
- World places, cards, addresses: one file each, on demand. Moscow's `landmarks-info.json` about 0.3 MB raw (E).

### 5.8 Memory of a session in Moscow (C)

| | today, Petersburg | Moscow, this design | Moscow, today's design |
|---|---|---|---|
| far parsed, 7 workers | 73 MB | 0 | 350 |
| far-lo typed + GPU | – | 5 | – |
| nav typed | 40 | 23 (centre), 7 (edge), slots 25 | 256 |
| ground decoded, field | 28 + half-size maps 3.4 per worker | 27 + 9.5 + 4.5 | 660 + 330 |
| tiles near and mid | by radius | same radius; 1.3–1.5 x the bytes in the centre | same |

Bounded by the radius, not by the size of the city. World coordinates reach 25 km: a float32 step is 2 mm there, enough for geometry
stored tile by tile; shader patterns that take `sin` or `fract` of world metres lose digits: take them modulo 1 024 m in
`core/shader.js` (test: a picture of the same wall at Tsaritsyno and at the origin).

### 5.9 Files to touch

`core/city.js` (S: `keySet`, cells) · `world/chunks.js` (nothing: reads `chunkTiles`) · `workers/tasks/far.js`, `world/far.js`, new
`world/far/boxes.js` (L) · `world/water/field.js`, `water.js`, `workers/tasks/waterfront.js` (M) · `ui/mapData.js`,
`workers/tasks/uimap.js` (M) · `sim/nav.js`, `sim/nav/{build,graph,signals,transit,pavement}.js`, `workers/tasks/nav.js` (L), all users of
`ctx.world.nav` listed in CLAUDE.md for `nav:changed` (S each) · `world/landmarks.js`, `landmark/{bakeStart,startFormat}.js`,
`scripts/landmark-start.mjs` (M) · `sim/boats.js`, new `scripts/boats.mjs` (M).

## 6. The choice of city

Built in wave 1 (`src/ui/choose.js`, `src/main.js`, `src/core/overlay.js`; tests `tests/choose.test.js`), started through it with the whole game, in the dev
server and as a built site: `npm run check` (pose `choice`) goes the way of a visitor. The picture of the chosen card opens over the page (`createCurtain`) and
stays behind the words of the loading until the city can be seen; one bar runs from the click to the last tile (`BOOT_SHARE`).

### 6.1 What happens

| address | result |
|---|---|
| plain address | cards; nothing of a city requested. Until then: page + entry script (0.17 MB gz), `data/cities.json` (1–3 kB), one picture a card |
| `#city=msk` | Moscow at its spawn, no cards |
| `#pos=55.75,37.62` without a city | the city whose `bbox` holds the place or ends less than 55 km from it; none: the first (old links go on working) |
| `#kremlin`, `#at=isaac` | the city that has the landmark (`places` in `cities.json`); none: the first |
| `shot=1`, or one city only | the first city (scripts and one-city bundles as today) |
| after a choice | address becomes `#city=<id>` (`quality`, `time`, `set.*` kept): reload stays, browser "back" returns to the cards |
| last visit | not skipped, since the owner wants the choice at the opening: the card is marked «Вы здесь уже гуляли» and has the focus, Enter opens it (`localStorage vw.city`; storage refused: no mark) |
| menu, tab «Сменить город» (also on phones; only with 2+ cities) | the page starts anew at the cards |
| `hashchange` to another city, its landmark or a place in it; any change before the city runs | reload. A page holds one city: nothing is torn down in place |

Before: `main.js:77` loaded the first city at once; `ui/start.js:80-111` offered a switch inside the loaded city. That row goes.

### 6.2 Exact edits (all in the patch)

- `src/main.js`: `loadCityList` → `pickCity(params, list)` → `chooseCity(...)` → `loadCity({ id, baseUrl, list })`; `hashchange` reloads for
  another city. The entry script stays static, so `entryOf(import.meta.url)` of `watchRelease` still names it.
- `src/core/city.js:354`: takes `opts.list` when given. `src/core/release.js returnHash`: always writes `city`.
- `src/ui/start.js`: city row removed. `src/ui/menu.js renderTabs`: last tab. `src/ui/walks.js`: progress per city (`vw.walks` stays
  Petersburg's, `vw.walks.msk`).
- `tools/vw/manifest.py write_city_list`: adds `line` (from `card` of `city.json`), `bbox`, `places`, `first`.

`cities.json` afterwards:

```jsonc
[{ "id": "spb", "name": {"ru": "Санкт-Петербург", "en": "Saint Petersburg"}, "line": {"ru": "…"}, "bbox": {…}, "places": ["isaac", …], "first": 27300000 }, …]
```

### 6.3 Pictures, sizes, checks

- `public/cards/<id>.webp`: 4:3, 1 280 px wide, at most 150 kB, **our own shots** at a golden hour, cut from a larger frame. The subject
  stands in the middle third: a card is nearly square on a wide screen and 3:2 on a phone; the lower third lies under the words. Without a file the card is navy.
  Both are golden autumn from the water, so that the low sun lights the front. Taken at 1600x1200, `post.dof` off, people and traffic off:
  Petersburg `--pos=59.94674,30.30981,10 --look=36,5.5 --time=18.35 --day=265`, fov 40, `weather.mode=clear`, cut to 5–88 % x 17–100 %; Moscow
  `--pos=55.7469,37.61281,12 --look=32,5 --time=16.9 --day=285`, fov 42, cut to 2–92 % x 10–100 % (the Vodovzvodnaya tower and Ivan the Great; take it again
  when the cathedrals and the palace of wave 2 stand).
- The line under the name is `card` of `city.json`. Petersburg is not baked again, so its line stands in `cities.json` itself, and `write_city_list` keeps `line` and `first` of a
  city whose manifest has none.
- `first`: `node scripts/first-load.mjs --write` after `npm run build`: goes through the cards, counts the files until everything in range is on screen, writes `cities.json`; fails
  above 28.5 MB, at a request of the other city, or at one before the click; `--list` names the files. At a release, not at every build. Measured on 27 December 2026: Petersburg
  28.3 MB (27.1 until the first frame, then 1.2 of landmark models along the opening flight), Moscow 12.9.
- `scripts/check.mjs`: pose `choice` and two poses for every city of the list.
- Left out: warming up the shared code while the cards are shown (`requestIdleCallback(() => import('./systems.js'))`); the owner wants nothing loaded before the choice.

### 6.4 Texts

«Виртуальная прогулка · масштаб 1:1» · «Куда отправимся?» · «Санкт-Петербург — Гранит набережных, золото шпилей и дворы-колодцы» ·
«Москва — Кремль и бульвары, высотки и дворы: вся Москва внутри МКАД» (**only once the MKAD is baked**; before: «Кремль, бульвары и переулки
внутри Садового кольца») · «первая загрузка около 22 МБ» · «Вы здесь уже гуляли» · «Город загружается по частям, пока вы гуляете: сначала то,
что рядом.» · menu «Сменить город» · guide «Далеко пешком» / «Перенестись» · `claude:search`: «Виртуальные Петербург и Москва: трёхмерные
города в масштабе 1:1 по данным OpenStreetMap».

## 7. The pipeline

### 7.1 Measured (D; 4 cores, shared with other work, so times are upper bounds)

Seconds per km² of the baked rectangle; seven outer windows (36.6 km² together), the centre (11.4 km², 5 761 buildings), Petersburg (104 km²).

| stage | outer windows | centre | Petersburg | whole rectangle of the MKAD, 1 182 km² |
|---|---|---|---|---|
| extract (reads all 112 MB of the PBF) | 85 s CPU each time | 115 s | | **227 s, 3.2 GB peak** for everything; cache 148 MB |
| water | 0.05 | | 0.04 | **39 s** after patch 03 (over 30 min before), 1.6 GB |
| streets | 0.35 | | 0.34 | **153 s**, 3.2 GB |
| bridges | 0.13 | | 0.08 | **73 s**, 3.5 GB (4 632 bridges) |
| ground | 4.9 | 6.8 | 5.7 (341 of 593 s on one core) | not run to the end; C 1.9 h |
| buildings | 0.82 | 3.4 | 2.2 | C 25 min |
| features | 0.61 | 3.8 | | C 25 min |
| synth | 0.71 | 1.2 | | C 15 min |
| far, chunks | 0.14 | | | C 3 min |
| nav | 0.33 | 1.1 | | C 8 min |
| overview | 18 s a picture, whatever its area | 20 s | | 1 s a sheet of 728 px (C) |
| **all but extract and overview** | **8.1** | **17.6** | | C about 2 h 40 in one chain |

Peak memory of a window: 120–270 MB, the picture 560–630 MB. Ground grows in step with the area (4.9 to 5.7 s/km² from 5 to 104 km²), so
the estimates are straight lines. Only `ground` uses more than one core, and only for its second half.

### 7.2 What to change

1. **Extract once per OSM file** for the whole `clip`, never per window (`needs_extract` keyed on the file and the bbox: keep). 227 s.
2. **City-wide, one process**: extract, water, streets, bridges (so bridge ids are unique), relations → `transit.vwz`. About 8 min, 3.5 GB (227 + 39 + 153 + 73 s, D).
3. **By windows in a `ProcessPoolExecutor`** (new `tools/vw/windows.py`): ground, buildings, features, synth, far, nav, sheets, chunks. A
   window is 2 x 2 cells = 4 km square with a margin of 300 m (E; the widest reach found in the stages is the 220 m of
   `MAX_EXTENSION` in `bridges.py`), its cache cut from the city-wide one (`work-scale/cutwin.py` does it: 10 s a window after loading once, 2 GB).
   Only tiles inside the window are kept. Ground then runs its tiles in the window's own process.
   66 windows, about 17 000 CPU seconds with 1.3 x for the margins: **about 1 h 15 on 4 cores, 2 GB + 4 x 0.4 GB** (C).
4. **Resume**: a window writes `.done` with a hash of tools, city config and the extract; `--windows=3_-2,...` bakes only some. A fault in
   one window is reported at the end and does not stop the others.
5. **Seams**: ids in nav cells come from OSM ids (`g = hash32(way id, decimetre of the cut)`), so neighbours agree without a common count.
6. `far.py` writes cells and `far-lo`; `overview.py` a sheet per cell with the fixed palette, and lo from the sheets by averaging
   classes, not colours; `manifest.py` ranges, `clip`, `grid`.
7. `clip`: `config.py` reads the polygon from `city.json` (from `work-scale/ring.json`, 360 points; simplify to 5 m) and `tile_range`
   loops skip tiles outside. Ways and buildings that cross it are kept whole in the last tile.
8. `scripts/addresses.mjs` and `scripts/boats.mjs` after every bake of chunks.

**Test of the windows** (must pass before the city is baked): the centre of 4 x 4 km baked as one window and as four must give the same
bytes for every tile more than 0 m inside. And Petersburg in one window must give the same files as the repaired tools gave before
this change (not today's files: 8.1).

### 7.3 Baked windows (D, repaired tools)

| window | what | km² | buildings/km² | chunks kB/km² | far B/building | nav kB/km² |
|---|---|---|---|---|---|---|
| mskc | centre | 11.4 | 505 | 355 | 73 | 38 |
| vdnkh | VDNKh, Ostankino | 5.6 | 176 | 257 | 74 | 23 |
| mcity | Moscow City | 5.1 | 158 | 139 | 55 | 17 |
| luzhniki | Luzhniki, Moskva river | 5.6 | 84 | 136 | 58 | 12 |
| izmailovo | east, 8 km | 5.1 | 146 | 128 | 46 | 11 |
| strogino | north-west, 13 km | 5.1 | 112 | 101 | 51 | 11 |
| khovrino | north, 13 km | 5.1 | 145 | 89 | 51 | 10 |
| tsar | Tsaritsyno, 14 km | 10.6 | 116 | 85 | 44 | 10 |
| kapotnya | south-east, 16 km | 5.1 | 83 | 76 | 41 | 7 |

Chunks of the whole city (C): 20 km² x 355 + 65 x 230 (E) + 169 x 150 + 276 x 95 + 341 x 82 = **102 MB**. Plus far 7.0, far-lo 1.1, nav 13,
sheets 12, lo 1, transit, boats, addresses 1: **about 137 MB** of baked data.

## 8. Faults found and repaired

Patches, in this order, from the repository root: `patch -p1 < 01…`. They apply to the tools of today (checked); after them the tools tests
pass (233, 2 skipped).

| patch | what |
|---|---|
| `01-closing.patch` | the TopologyException, and the lost ground behind it: `geom.py`, `paving.py`, `ground.py`, `trams.py`, `bridges.py`, a test |
| `02-ground-tile-guard.patch` | a tile whose paving strips still fail is baked without them and named in the log (`WARNING tile …`): one tile of 14 000 must not stop a city |
| `03-water-once.patch` | stage water: over 30 min → 39 s for the whole ring |
| `04-limits.patch` | validator: height to 600 m, 200 levels (Ostankino is 540 m, 163 levels in the map), a junction that lies on the border by chance is no error; side ramps at most 75 % after rounding; `heights.py`: roof levels higher than the whole volume no longer push its lower edge below the ground (Luzhniki, a test) |
| `10-city-choice.patch` | section 6 |

### 8.1 The fault of stage `ground` (D)

- Where: window 37.585,55.610,37.635,55.636, tile −6_−59, `tools/vw/paving.py strip_fill`, the overlay `intersection(closed, free)`.
- Cause: `closed` is the ground grown by 1.7 m and shrunk back with mitred corners. **GEOS 3.14.1 gets the shrinking wrong** when the
  grown outline has corners that nearly coincide: the ring crosses itself (at −1339.6, −14530.8) and, worse, part of the ground is gone:
  in the reduced case of two slivers 82 of 126 m². The next overlay of the invalid ring raises the exception. `grid_size` does not help;
  `make_valid` and `buffer(0)` silence it but keep the hole.
- Repair: `geom.closing(g, d)`: if the result is invalid or lost a piece of its input of 1 m² or more, shrink again from the grown shape snapped
  to 1 mm, then 1 cm; as a last resort the union with the input. A right result is returned untouched. (The first form of the check took the sum of all
  losses: over a whole city the hairs at rounded corners add up, every closing ran twice and the serial half took 746 s; now 382 s against 341 s.)

**Petersburg does NOT stay as it is when it is baked again with this patch.** Whole city, old tools against new, same extract (D):

| layer | result |
|---|---|
| roadway, buildings, piers | equal byte for byte |
| water | equal shapes, two rings start at another corner |
| bridges | 611 = 611; the deck of Казанский мост gets back 2.8 m² |
| `areas` of the ground | **903 of 1 665 tiles differ**: paving strips along kerbs and walls, +9 838 m², −1 921 m² of 15.58 km² |

- The gain is the silent form of the same fault. In the tile −7_−5 the old closing lost pieces of up to 3.4 m² of its input and with them a strip of 163 m² beside
  the kerb; the new one loses none. In the tile −3_14, baked from a small window, the old code even raises the TopologyException.
- **The loss is not fully explained.** 179 pieces over 1 m², 35 of them wider than the 3.4 m that a closing may bridge. The largest (tile −3_14, 89 m²) leaves a bare
  strip between a footway and a street. There the rule of `strip_fill` hangs on a hair: a strip counts only if it touches the footway within 5 cm, an island only
  under 40 m² with 55 % of its edge paved. This one misses both, with the old closing as well when the tile is baked from a small window.
- So: Petersburg's committed data stay valid and need no new bake. **Before its next bake somebody has to look at the changed tiles** (list and pictures:
  `work-scale/why3.py`, `draw3.py`), above all at the 35 wide losses, and may loosen the touch rule (`core`, 0.05 m) in `paving.py`.

### 8.2 The further windows

The first window and seven more over the outer city (7.3), 47 km², baked with patches 01–04: no exception, no `WARNING tile`. (Only luzhniki was baked
again after the last edit, the roof rule in `heights.py`; Petersburg's buildings came out byte for byte the same with it.) The validator (D):

| window | verdict |
|---|---|
| strogino, kapotnya, khovrino, vdnkh | every invariant holds |
| tsar, izmailovo | bridge joints only (8.3): 3 of 32 and 2 of 58 step by more than 3 m |
| luzhniki | joints, 4 of 109; passages, 5 of 24 pieces of way through buildings run into a wall |
| mcity | joints, 6 of 155; passages, 15 of 60 |

- The blocked passages of Moscow City are covered galleries between towers (E); the player can walk around them. Not repaired.
- The canopy of the Luzhniki stadium is valid now, but its shape is wrong: a dome from the ground up to 28 m. The stadium needs its hand-built model.

### 8.3 Interchanges: the bridge model is too simple for Moscow

A bridge today is one deck that rises from the kerb and comes back to it (`rise`, `ramp`, smoothstep; `tools/vw/bridges.py`,
`docs/data-format.md` BridgePiece). A viaduct with branches in the air cannot be said that way. In the windows with interchanges 3.4–9.4 %
of the joints of ways step by more than 3 m (budget 1 %; Petersburg's data hold every invariant): cars jump. Of 1 339 main-road bridge ways inside the
rectangle 256 have layer 2 or more (D). It shows on the Third Ring, at Moscow City, Luzhniki and on every junction of the MKAD.

Proposal (size L, its own task, before the ring to the TTK is baked):

- solve one height per **node** of the raised network: 0.15 m where a way meets the ground, `0.15 + ROAD_CLEAR + LAYER_STEP * (layer − 1)` where it crosses
  another road, between them least change of slope with at most 6 % (12 % hard), rail 4 %. One pass of a sparse least-squares per connected raised part;
- `BridgePiece.az`: heights of the axis points in cm, optional. With `az` the deck is linear between them, without it today's formula, so Petersburg's data stay;
- readers: `tools/vw/bridges.py deck_height`, `validate.py`; `world/geom/terrain.js`, `sim/nav/heights.js`, `world/bridges.js`, `bridges/build.js`,
  `barriers/decks.js`, `lamps/place.js`, `roads/ramps.js`: one shared function `deckHeight(b, s)` in `core/geo.js`;
- check: no joint above 0.3 m outside 1 % of them, in the windows luzhniki, mcity, izmailovo, tsar.

## 9. Repository, build, hosting

- **Git** now: 462 MB in 11 156 loose objects, never packed (D). A packed copy is 349 MB: `git gc` would save a quarter. **71 % of the
  history is baked data** (D: chunks 188 MB in 13 commits, far, nav and overview 70 MB). Baked files are gzip, so git finds no differences between two
  versions: **every bake costs the full size of what changed** — a full Moscow bake about 137 MB each time; thirteen of them as with Petersburg would be 1.8 GB. A file that did not change costs
  nothing, because the bake is byte for byte repeatable (`mtime=0`). So: freeze the extract of 23 Dec 2026; commit Moscow only at milestones; bake and
  commit by rings (centre 7 MB, TTK +20, MKAD +110). GitHub refuses files over 100 MB and warns at 50 (N); ours stay under 2 MB.
- From the second full bake on, history grows faster than the game. Proposal: `public/data/msk/` lives in a **separate branch or release archive**
  fetched by `npm run data -- msk` (a script with a checksum file in the repository), and the main branch holds only what the tests need. Decision of the owner.
- **Build**: `vite build` copies `public/` (48 MB today, about 185 with Moscow); `dist` 110 → about 250 MB. The code of the landmarks is in `dist` twice (page and
  worker), 64 MB today for 224 models. Copying costs seconds; the start tables 100 more models. `npm run bundle -- --city=spb|msk|all`.
- **Host that takes no `.vwz`** (`scripts/host-build.mjs` writes plain JSON, 3.7 x): 137 MB → about 480 MB and nine batches of 56 MB. Write the gzip as a base64 string in a `.json`
  file (1.33 x: 182 MB), as is done for `.vws` already, and let `core/vwz.js decodeVwz` accept a JSON string. For Petersburg this cuts 71 MB of chunks to 26. If that host gzips, the
  download is about the same (E). 3 750 chunk files are 19 batches of 200 files: raise `MAX_FILES` to 256 (15 batches).

## 10. Order of work

| step | content | size | needs |
|---|---|---|---|
| 1 | patches 01–04; Petersburg is not baked again until the changed paving strips were looked at (8.1) | S | |
| 2 | city choice (patch 10), cards, check | S–M | |
| 3 | city module: move the tables, one per commit, pictures equal | L (3 people: streets/lamps/facade · signage/transit/bridges · sound/life) | |
| 4 | boats survey into the bake (helps Petersburg at once) | M | |
| 5 | reader of `grid`: far cells and boxes · ground sheets and field and map · nav window (3 separate tasks) | L each | formats of section 5 |
| 6 | pipeline by windows, `clip`, fixed palette, cells | L | 1 |
| 7 | deck heights (8.3) | L | 1 |
| 8 | Moscow inside the Garden Ring: today's one-window bake of 30 km² with `chunkTiles: 2` works **without steps 5 and 6** (7 MB of chunks) | S | 1, 3 |
| 9 | TTK (84 km², size of Petersburg): works without 5 and 6 too | M | 7, 8 |
| 10 | the MKAD | M | 5, 6, 7 |

So the centre can be shown early, and the hard part comes only with the MKAD.

Tests to add: `tests/city-grid.test.js` (ranges, cells, both manifest forms), `tests/far-boxes.test.js` (boxes against outlines, prefix by size), `tests/nav-window.test.js`
(two cells joined equal the uncut graph: same lengths, same routes; numbers of kept cells unchanged after a move; every dropped edge announced),
`tests/city-modules.test.js`, `tools/tests/test_windows.py` (four windows = one), `scripts/first-load.mjs` (budget 27.3 MB).

## 11. Open

- The bake of the whole ring in one piece was stopped after `bridges`; `ground` and all later stages at that size are extrapolated (7.1), the bake by windows is a design.
- The game was not started through the new choice screen (6), and the lost paving strips of Petersburg are not all explained (8.1).
- The game was not run with Moscow's data; sizes and memory of section 2 and 5.8 are computed.
- How the simulation behaves at a window change is a design, not a trial; the traffic system holds edge numbers in many places.
- Bytes per km² between the Garden Ring and the TTK (230) are an estimate: no window lay there except Moscow City and Luzhniki.
- Number plate regions, Moscow liveries, posts and plates: from the papers of the other agents; the regions here are recalled (N).
- Whether the host gzips `.json` decides what the base64 form is worth.
- When the photo textures (6.4 MB) load in a real session was not measured: not before the first picture.
