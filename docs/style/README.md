# Style bible of Saint Petersburg — start here

The index and the rulebook for everyone who builds a piece of the city. Read this page first, then only the
sections listed for your builder in §2. It restates nothing at length: every rule and number points at the
section that owns it.

The owner's requirement behind all of it: the player must not walk among rectangles. Style, colour, plates and
signs have to be right for this city. §3 lists the rules that decide that, most important first.

## 1. The documents and how to read them

| file | what it specifies | size |
|---|---|---|
| `architecture.md` | ordinary buildings: street fronts, courtyards, roofs, colours, 14 style classes | 1 400 lines |
| `street.md` | everything between the facades: plates, signs, plaques, lamps, wires, embankments, bridges, ground, furniture, trees | 1 370 lines |
| `landmarks.md` | one modelling dossier per famous building, monument, bridge and ship; the skyline | 1 840 lines |
| `life.md` | everything that moves or changes: clock, vehicles, transport, carriages, people, animals, boats, sky, weather, night, sound | 1 600 lines |
| `sources.md` | what `cities/spb/enrich.json` holds (year, style, architect per building), how sure it is, known errors | 490 lines |
| `cities/spb/landmarks-info.json` | texts of the in-game information cards, keyed by the landmark ids of `landmarks.md` | 103 entries |

Data contract (field names used below): `docs/data-format.md`. City constants: `cities/spb/city.json`.

**One scale of trust.** The five documents use different marks. This page uses these:

| here | means | architecture | street | landmarks | life | sources | trust |
|---|---|---|---|---|---|---|---|
| **S** | read in a publication or regulation | [S] | [S:key] | [S:x] | [S:key] | sourced | fact |
| **D** | counted from the project's own data | [D] | — | [M] | — | measured | fact about the data |
| **V** | measured on a photograph | — | [V:key] | — | — | — | shape exact, size ±15 % |
| **C** | computed (sun position) | — | — | — | [C] | — | ±1 min, ±0.1° |
| **N** | a standard or reference figure recalled from memory | — | [N:std] | [K] | [N] | — | very likely right |
| **E** | the author's estimate | [E] | [E] | [E] | [E] | own estimate | default, ±15–25 % |
| **E−** | an estimate the author doubts | — | [E−] | — | [E−] | — | fallback only |

**Every hex colour in the bible is E** (§6, item 1). Numbers marked E may be tuned until the picture looks right;
numbers marked S, D, C may not.

**Frame.** Metres. +X east, +Y up, +Z south. Heights on this page are above the **pavement** unless a cell says
"above the roadway" or "above the water" (§4.1).

**Who wins when two documents overlap** (the rule used in §5, use it for new conflicts too):

1. Data beats prose: `ar`, `yr`, `c`, `rc`, `h`, `lv`, wall flags and mapped props are used as given.
2. The document that builds the thing owns its numbers: `architecture.md` the house and its yard, `street.md`
   what stands on or hangs over the ground, `landmarks.md` a named object's own shape and colours, `life.md` the
   clock, the calendar and every schedule.
3. Inside one topic a stronger mark beats a weaker one (S, D, C > V > N > E > E−).
4. Shared materials have one value, in §4.7.

---

## 2. Who reads what

Sections are listed in reading order. "Own style" = the one `§3.x` of `architecture.md` for the building's `ar`.

| builder | read first | then | inputs to use as given |
|---|---|---|---|
| **Facade generator** (street fronts) | `architecture.md` §0, §1, §2.1–2.4, §2.6–2.8 (2.8: wear), §3.0, §3.1, own style §3.2–3.15, §5.2, §5.3, §5.5, §5.6, §10, §13 | `architecture.md` §4 (Soviet series), §7 (present-day layer), §8 (street class modifiers); `sources.md` §1, §5.4, §10; `street.md` §3.5 and §4.1 (zones to leave free); `life.md` §10.5 (lit windows). `architecture.md` §9 and §12 only for a building without `ar` | `ar`, `yr`, `lv`, `h`, `rh`, `c`, `wf`, `en`, `ao`, `nw` |
| **Courtyards and firewalls** | `architecture.md` §6.1–6.4, §2.8 (wear), §5.6 (row "street front vs the rest") | `street.md` §9.9, §5.4; `life.md` §7.3, §10.5 (stair windows), §11.4 | edges without `wf` flags; flag `1` PARTY; flag `4` PASSAGE |
| **Roofs** | `architecture.md` §2.5, §5.4, §3.0 (column "roof"), own style | `architecture.md` §6.4, §7 (mansards), §10 (row "roof"); `landmarks.md` §2 (what may rise above the roofline); `life.md` §9.9 (snow) | `rs`, `rh`, `rc`, `rm` |
| **Ground and roads** | `street.md` §0, §2.1, §9.1–9.10, §12 | `street.md` §9.6 (Palace Square), §13; `architecture.md` §6.3 (yard ground); `life.md` §9.8, §9.9 (wet, snow) | `Way` (`k`, `ln`, `w`, `s`), `Rail`, `crossing` props |
| **Embankments and bridges** | `street.md` §7.1–7.4, §8.1–8.3 | `landmarks.md` §3.13, §3.23, §4.2 ("The big bridges"), §4.5; `life.md` §10.4 (opening times and choreography), §8.4 (clearance under a span), §8.6 (ice) | water polygons (`k`, `n`), `BridgePiece` (`n`, `k`, `L`, `rise`, `th`, `ax`), `Barrier` |
| **Street furniture** (lamps, wires, benches, bins, stops, signals, rails) | `street.md` §2.1, §2.2, §6.1–6.6, §10.1–10.15 | `street.md` §13 (what to instance), §14; `life.md` §10.1 (when lamps switch), §4.5–4.6 (stops, overhead in use) | `Prop` (mapped position always wins), `Way.lit`, routes in `nav.vwz` |
| **Signage** (address plates, shop signs, plaques, road signs, adverts) | `street.md` §0 ("Names"), §3.1–3.6, §4.1–4.6, §5.1–5.4 | `street.md` §10.7, §10.9, §2.2; `architecture.md` §2.4 ("Reserved zones", "Shopfronts"); `sources.md` §1 (`architect`, `n` for plaque texts), §5.4 item 9 | `ad`, `n`, `Poi` (`k`, `n`), `memorial` props, `ar` |
| **Vegetation** | `street.md` §11.1–11.6 | `street.md` §10.11, §6.3 (hanging baskets), §9.10; `landmarks.md` §3.16, §3.17; `life.md` §2.1, §9.6 | `tree` props, area polygons |
| **Landmarks** (hand-built models) | `landmarks.md` §0, §1.1–1.4, §2, own dossier in §3.1–3.27 or own row in §4.1–4.6, §5 | `street.md` §8.3 (named bridges), §9.6, §11.4, §6.2 (`L3`, `L14`); `life.md` §10.2 (floodlighting), §8.5 (moored ships), §11.5 (bells, chimes, gun); `sources.md` §8 | `manifest.landmarks`, OSM id of the dossier (suppress the generic building under the model) |
| **Vehicles** (cars, vans, service) | `life.md` §0, §2.2–2.4, §3.1–3.4, §13 | `street.md` §2.2 (row "parked cars"), §9.2, §9.4, §10.8 | `Way` (`k`, `ln`, `ow`), `signal` props, `nav.vwz` |
| **Public transport** | `life.md` §4.1–4.7 | `street.md` §6.5, §9.8, §10.4, §10.5 | `Rail` (`k: tram`), routes in `nav.vwz`, `stop` and `subway` props |
| **Carriages** | `life.md` §5.1–5.4 | `life.md` §11.3 (hooves); `landmarks.md` §3.1 ("Around") | `manifest.sim.carriages.stops` |
| **People** | `life.md` §6.1–6.5, §2.1–2.4, §13 | `life.md` §4.7 (metro as a source), §12 (calendar), §10.4 (bridge watchers); `street.md` §10.13 | tiers of `street.md` §2.1, `subway`, `stop`, `bench` props, `Poi` |
| **Animals** | `life.md` §7.1–7.3 | `life.md` §11.3 (their voices), §11.5 (noon gun rule), §13 | water polygons, gardens, yards |
| **Boats** | `life.md` §8.1–8.6 | `life.md` §10.4, §9.10; `street.md` §7.4 (landings); `landmarks.md` §3.22 | water polygons, `BridgePiece.rise`, `th` |
| **Sky and weather** | `life.md` §9.1–9.10, §2.1, §2.4 | `street.md` §9.10, §11.6, §12 (wet and night variants) | `ctx.env.time`, `ctx.env.dayOfYear` |
| **Night lighting** | `life.md` §10.1–10.6, §9.2 (note at the end) | `street.md` §6.2–6.4, §3.3, §4.2 (row "night") | `ctx.env.night`, sun altitude |
| **Audio** | `life.md` §11.1–11.5 | `life.md` §5.4, §7.1, §8.1, §13 (row "sound emitters"); `landmarks.md` §4.1 (noon gun) | — |
| **UI information cards** | `cities/spb/landmarks-info.json`; `landmarks.md` §0, §5 | `sources.md` §1, §5.3, §5.4, §10 (what not to state as fact); `street.md` §4.3, §9.3 (local words); `life.md` §10.4 | `n`, `yr`, `ar`, `ad`, `wd` |

Rules that hold for every builder:

- **Mapped beats generated.** Where OSM maps a lamp, tree, bench, plaque or entrance, keep its position and take
  only the look from the bible (`street.md` §0).
- **Seeded, not random.** Every probability is drawn with `core/rng.js` from a stable id (building, way, tile);
  anything that changes by day adds `dayOfYear` (`architecture.md` §0, `life.md` §0).
- **Build once.** Things two documents mention have one owner: drainpipes `architecture.md` §2.5, the yard gas
  pipe §6.2, scaffolding §7; wheel guards `street.md` §10.3. Do not generate them from both.

---

## 3. What makes it Petersburg

Thirty-two rules, the most important first. Break one of the first twelve and the street stops reading as this
city. "Where" names the owning section.

| # | rule | numbers | mark | where |
|---|---|---|---|---|
| 1 | **A continuous wall of houses.** Buildings stand on the street line and touch through blind party walls. No gaps, setbacks, front gardens | STREET edges decorated, PARTY edges blind, the rest is courtyard | S | `architecture.md` §1 item 1, §13 item 1 |
| 2 | **One low cornice line that steps at every house** | cornices at 14–23.5 m; hard cap 23.47 m for pre-1917 classes (S); 3–6 storeys, mode 4 before 1898 and 5 after (D); neighbours' cornices coincide (±0.3) with p = 0.15, otherwise a step of 0.5–4.5 m (E) | S, D, E | `architecture.md` §1 item 2, §2.1, §10 |
| 3 | **A facade is relief, not a painted box** | window reveal 0.12–0.20 as real geometry; crown cornice 0.35–0.7 high, projecting 0.45–1.0; plinth 0.5–1.2; belt A 0.20–0.35 high, projecting 0.08–0.15; ground floor treated differently from the floors above | E | `architecture.md` §2.1, §2.7, §13 item 3 |
| 4 | **Tall storeys** | floor to floor 3.9–4.3 typical, 3.2 cheap, 4.7 grand (S); the second floor is the tallest and richest | S | `architecture.md` §2.1, §3.0 |
| 5 | **Vertical windows in strict axes** | opening 1.1–1.4 × 2.0–2.4 (1 : 1.7–1.9); axis pitch 2.4–3.4; window ÷ pitch 0.40–0.48; pier ≥ 0.9; a front has 6–15 axes | E | `architecture.md` §2.2, §2.3 |
| 6 | **Painted plaster in two colours** | greyed pastel wall + lighter relief; HSV saturation ≤ 0.55, value ≤ 0.92; the wall plane is never white, rustication is never white; families over a street: yellows 30 %, greys and beiges 30 %, pinks 16 %, greens 14 %, browns 5 %, blues 4 % | E (principle S) | `architecture.md` §5.1–5.3, §5.6 |
| 7 | **Neighbours never match** | never the same palette id as a neighbour; another hue family with p = 0.8; floor lines never continue across a party line; condition fresh .25, normal .50, tired .25; keep 6–10 variants of each ornament per style | E | `architecture.md` §10, §5.6 |
| 8 | **The style comes from the data, and most of it is 1836–1917** | `ar` is on all 25 192 buildings: eclectic 32.2 %, art nouveau 8.6 %, classicism 6.9 %, brick style 6.7 % (D). Three quarters of dated housing is pre-1918. If eclectic and art nouveau look right, the city is mostly done | D | `sources.md` §9; `architecture.md` §0, §3.5, §3.7 |
| 9 | **One carriage arch per front, and a different world behind it** | arch 2.8–3.6 wide × 3.3–4.5 high, exactly one axis; added closed with p = 0.7 on pre-1917 fronts ≥ 16 m; two wheel guards 0.91 high at the jambs | E; guards S | `architecture.md` §2.4; `street.md` §10.3 |
| 10 | **Bare yellow courtyards** | no decoration; ochre `#d9b45f` (.45) or dirty yellow `#cfae6b` (.20); back-stair windows offset half a storey; wells 8–15 × 10–20 m, height ÷ width 1.5–2.5; minimum yard 135 m² (S) | E, S | `architecture.md` §6.1–6.4 |
| 11 | **Low metal roofs with a busy top** | standing seam every 0.55–0.70, pitch 15–30°; grey steel 55 %, oxide red 18 %; one chimney stack per 4–6 m, one dormer per 6–10 m of eave; firewall crest 0.3–0.6 above the roof; edge rail 0.6; never hip a roof at a PARTY edge | E (colours D in part) | `architecture.md` §2.5, §5.4 |
| 12 | **Drainpipes on the street front** | Ø 0.20; one at each end of every front 0.3–0.6 from the party line, then every 12–20 m; outlet 0.2–0.4 above the pavement; bare galvanised 55 % | E | `architecture.md` §2.5; `street.md` §10.15 |
| 13 | **Black arched address plates in pairs** | type A: navy `#232B52`, name plate 0.75 × 0.365 with an arched top, number plate under it; bottom edge at 3.0–4.2 m near the corner; types: A .68, lit lantern B .07 (.15 on tier A), none .12 | V; shares E | `street.md` §3.1–3.5 |
| 14 | **Signs are separate letters in one band** | letters ≤ 0.55 m (cap height 0.25–0.45), any wall sign ≤ 0.62 m (S); between the ground-floor window heads and belt A, one horizontal axis per facade; no billboards, no light boxes, no roof signs; 65 % lit at night; write шаверма, булочная, парадная | S, E | `street.md` §4.1–4.3, §14 item 6 |
| 15 | **Granite at ground level, and a flat city** | granite kerb showing 0.15; pavement 0.15 above the roadway everywhere; the only slopes are bridge humps; concrete kerbs only in Soviet districts | N, V | `street.md` §1 items 1 and 8, §9.3 |
| 16 | **Every waterway has its own railing** | Neva: solid granite parapet 1.0 × 0.45, no iron. Fontanka `R-FON`: pedestals 0.98, bays 2.5, ten balusters. Moika `R-MOI`: pedestals 0.95, bays 3.15, 31 rings over five cells. Griboyedov `R-GRI`: posts 1.05 every 2.0–2.1, 22 bars | V (Neva E) | `street.md` §7.2, §7.3 |
| 17 | **A sky full of wires** | trolleybus wires in pairs 0.52 apart, 5.8 above the roadway; span wires every 25–35 m; 4–6 roof-to-roof data cables per 100 m of an ordinary street | N, V, E | `street.md` §6.5, §6.6, §2.2 |
| 18 | **Lamps on cables and walls in narrow streets, black posts with white globes on parade streets** | ordinary street ≤ 18 m between facades: cable lamp `L10` (65 %) or wall bracket `L9` (35 %) at 8–9.5 m every 25–35 m; Nevsky: twin globes at 8.5 m every 28–32 m; posts black `#18191B`, never gilded | V, E | `street.md` §6.2, §6.3 |
| 19 | **Almost no street trees in the old core** | per 100 m of one side: 0 on parade streets, 0.1 on ordinary streets, 1.5 on boulevards, 12–16 in Soviet districts; then a dense garden behind a railing | E | `street.md` §2.2, §11.1 |
| 20 | **Cars parked nose to tail** | kerb occupancy 85–95 % on ordinary streets (V); 71 % of cars grey, white or black (S) | V, S | `street.md` §2.2; `life.md` §3.2 |
| 21 | **A flat skyline punctured by gold** | at true height in the far LOD: Peter and Paul 122.5, St Isaac's 101.5, Smolny 93.7, Saviour 81, Trinity 80, Admiralty 72, Kazan 71.5; gilding is metal that reflects the sky | S | `landmarks.md` §2, §1.3 |
| 22 | **Low light from the side** | the sun never above 53.5°; 6.6° at the December noon; shadows 0.74–8.6 × the height (C); dry overcast 58 % of the time in winter and 28 % in summer, precipitation 15 % of the year (E, built on S totals) | C, E | `life.md` §1, §9.1, §9.4 |
| 23 | **White Nights** | 25–26 May to 16–17 July; the sun 6.6° down at 01:00 on 21 June. Drive the sky from `skyDark = smoothstep(−5°, −14°, altitude)`, never from `env.night` | S, C | `life.md` §9.2 |
| 24 | **The bridges open** | 10 April–30 November; Palace Bridge 01:10–02:50 and 03:10–04:55; leaves stand at about 70°; 150–300 watchers per 100 m of parapet in the White Nights | S; angle and crowd E | `life.md` §10.4, §6.5 |
| 25 | **Crowds are lumpy** | people per 100 m of one pavement at 17–20 h: Nevsky core 110, main street 18, ordinary street 7, a yard 0.6; density must fall 20 times within one block; walking speed 1.34 ± 0.26 m/s (N) | E, N | `life.md` §6.2, §6.3 |
| 26 | **Boats with loudspeakers** | a boat on the Moika every minute or two at 6–8 km/h; canals empty after 23:00; a boat must clear each span by ≥ 0.3 m | S, E | `life.md` §8.2–8.4 |
| 27 | **Three transport colours** | trolleybus blue `#1C6DB5`, tram white with red `#C8102E`, bus turquoise `#1F9AA6`; Nevsky has trolleybuses (routes 1, 5, 7, 10, 11, 22) and no tram | names S; hex and route set E | `life.md` §4.1, §4.4 |
| 28 | **The noon gun and the birds** | 12:00:00 from the Naryshkin Bastion; every flock within 1 500 m lifts off after distance ÷ 340 s and circles 30–60 s; gulls over every canal | S; rule E | `life.md` §7.1, §11.5 |
| 29 | **The courtyard hush** | through an arch the street drops 20–25 dB and loses its treble (`lp(400)`); a yard well rings for 1.5–2.2 s | E | `life.md` §11.4 |
| 30 | **Windows that live** | lit share of residential windows: 70 % at 21:00, 4 % at 02–05; warm `#FFD9A0` 55 %; 8–12 % never light; stair columns lit all night; street lamps switch when the sun passes −2° | E, C | `life.md` §10.1, §10.5 |
| 31 | **The present day is on the walls** | 55 % white plastic windows, air conditioners on 3–8 % of windows, scaffolding on 1.5 % of fronts, cable bundles on 40 %, metal mansards on 15 % of old houses. Without them it is a museum model | E | `architecture.md` §7 |
| 32 | **Wet more often than raining** | wet stone and asphalt: albedo × 0.6–0.7, roughness 0.2–0.35; pink granite `#B5958A` → `#7A5E55`; snow on the roadway is brown slush within a day | E | `street.md` §12, §9.10; `life.md` §9.8, §9.9 |

Each document ends with its own list of mistakes; check a finished piece against it: `architecture.md` §13,
`street.md` §14, `life.md` §14.

---

## 4. Shared constants

Use these values, not a local copy. "Where" is the owning section; change a value there and here together.

### 4.1 World levels

| constant | value | mark | where |
|---|---|---|---|
| roadway | y = 0 | — | `CLAUDE.md` |
| pavement and all land (`curbHeight`) | y = 0.15 | N | `city.json`; `street.md` §9.3 |
| water (`waterLevel`) | y = −2.6 | — | `city.json` |
| embankment wall, water to pavement | 2.75 (nine courses of 0.28–0.33) | V | `street.md` §7.1 |
| city clock | UTC+3 all year; solar noon at 12:43–13:13 | C | `life.md` §0 |
| origin | Alexander Column, 59.93903 N, 30.31577 E | — | `city.json` |
| city grid south of the Neva | turned 54° off the compass; Nevsky runs at azimuth 104° | D | `landmarks.md` §1.1 |

### 4.2 Street classes

Two classifications exist and both are needed. They are computed independently from the same `Way` fields.

| `street.md` §2.1 tier (furniture, signs, lamps, people) | test, in this order | closest `architecture.md` §8 class (richness of fronts) |
|---|---|---|
| **A** parade | name in the tier-A list | avenue, Neva embankment or square |
| **B** main | `k` primary, secondary, trunk, or `ln` ≥ 4, or a tram or trolleybus route | avenue |
| **C** ordinary | `k` tertiary, residential, unclassified | ordinary street; "small rivers and canals" within 40 m of water |
| **D** lane, yard | `k` service, living_street, or `tn` = 1 | lane |
| **P** pedestrian | `k` pedestrian, footway, path | none: use the class of the fronts' nearest road |
| **E** Soviet district | B or C with more than half of the buildings within 40 m Soviet or contemporary | none: fronts are free-standing |

`life.md` adds three zones of Nevsky: **N1** Admiralty → Fontanka, **N2** Fontanka → площадь Восстания (both
tier A), **N3** east of it (tier B). The mapping in the right-hand column is derived here from the two tests (E).

### 4.3 Storey heights and the facade grid, by style

All from `architecture.md` §3.0, E unless marked. `f` = middle floor, floor to floor. Ground, second and top
floors are `g·f`, `b·f`, `t·f`. The solver that fits them to `h − rh` and `lv` is in §2.1.

| `ar` | `f`, m | g / b / t | plinth | axis pitch | window w × h | cornice h × projection | roof pitch |
|---|---|---|---|---|---|---|---|
| `petrine_baroque` | 3.6–4.2 | 1.0 / 1.1 / 1.0 | 0.9–1.8 | 2.6–3.0 | 1.0–1.2 × 1.7–2.0 | 0.3 × 0.35 | 45–55° lower slope |
| `baroque` | 4.0–4.8 | 1.0 / 1.2 / 0.9 | 0.6–1.0 | 2.8–3.4 | 1.2–1.4 × 2.3–2.8 | 0.7 × 0.8 | 25–35° |
| `classicism` | 3.6–4.2 | 1.0 / 1.2 / 0.75 | 0.6–0.9 | 2.9–3.4 | 1.15–1.35 × 2.2–2.5 | 0.6 × 0.8 + frieze 0.6 | 15–25° |
| `eclectic` | 3.7–4.2 | 1.05 / 1.1 / 0.95 | 0.6–1.0 | 2.5–3.0 | 1.1–1.35 × 2.0–2.4 | 1.1 × 0.7 | 20–30° |
| `brick_style` | 3.5–4.0 | 1.0 / 1.0 / 1.0 | 0.6–1.0 | 2.5–3.0 | 1.1–1.3 × 1.9–2.2 | 0.7 × 0.3 | 20–30° |
| `art_nouveau` | 3.5–4.0 | 1.15 / 1.0 / 0.95 | 0.8–1.5 | 2.4–3.2, irregular | 1.2–2.4 × 1.9–2.3 | eaves 0.2 × 1.0 | 25–35° |
| `neoclassical_revival` | 3.6–4.1 | 1.15 / 1.05 / 0.9 | 0.8–1.2 | 2.6–3.2 | 1.2–1.5 × 2.0–2.4 | 0.8 × 0.9 + frieze 0.8 | 20–30° |
| `constructivism` | 3.1–3.4 | 1.0 / 1.0 / 1.0 | 0.3–0.6 | 2.8–3.4 | 1.3–1.8 × 1.5–1.8 | slab 0.12 × 0.25 | flat or 20° |
| `stalinist` | 3.3–3.6 | 1.25 / 1.0 / 1.0 | 0.6–1.0 | 2.9–3.5 | 1.3–1.6 × 1.9–2.2 | 0.9 × 1.0 | 22–28° |
| `khrushchev` | 2.7–2.8 (S) | 1.0 / 1.0 / 1.0 | 0.6–1.2 | 2.6 and 3.2 (S) | 1.2–1.5 × 1.4–1.5 | slab 0.2 × 0.4 | flat 43 %, pitched 57 % (D) |
| `soviet_modernism` | 2.8 | 1.0–1.5 / 1.0 / 1.0 | 0.6–1.2 | 3.0–3.6 | 1.5–2.4 × 1.5 | parapet 0.4–0.8 | flat |
| `contemporary` | 3.0–3.3 | 1.4 / 1.0 / 1.0 | 0.3–0.9 | 3.0–4.5 | 1.2–2.0 × 1.7–2.4 | parapet 0.5–1.2 | flat |
| `industrial` | 4.5–6.0 | — | 0.4–0.8 | 4.0–6.0 | 1.8–2.6 × 2.5–3.6 | brick or slab | 20–30°, saw-tooth, flat |
| `utility` | 2.4–3.5 | — | 0–0.3 | — | — | slab | flat or 5–10° |

Constants around the table:

| constant | value | mark | where |
|---|---|---|---|
| pipeline storey height (`style.levelHeight`) | historic 3.9, modern 2.9, default 3.3 | S for 3.9 | `city.json`; `architecture.md` §2.1 |
| cornice cap, pre-1917 classes | top of cornice ≤ 23.5 m; a 7th level is a mansard, not a taller wall | S | `architecture.md` §2.1 |
| wall heights to expect, pre-1917 styles | `lv` 3: 12–15; 4: 15.5–19.5; 5: 19–23; 6: 22–23.5 | E | `architecture.md` §2.1 |
| share of the crown that rises above the top ceiling | 30 % | E | `architecture.md` §2.1 |
| window reveal | 0.12–0.20 | E | `architecture.md` §2.3 |
| front door opening | 1.4–1.8 × 2.8–3.6 with transom | E | `architecture.md` §2.4 |
| carriage arch, gates | 2.8–3.6 × 3.3–4.5; gates 2.8–3.5 high; open .5, shut .3, removed .2 | E | `architecture.md` §2.4 |
| drainpipe | Ø 0.20 street, 0.16 yard; funnel 0.35–0.45 wide | E | `architecture.md` §2.5 |

### 4.4 What hangs at what height

Bottom to top. This is the one table every wall-mounted object must agree with.

| height | object | mark | where |
|---|---|---|---|
| 0.2–0.4 | drainpipe outlet | E | `architecture.md` §2.5 |
| 0.5–1.2 | top of the plinth (0.8 typical) | E | `architecture.md` §2.1 |
| 0.91 | top of a wheel guard at an arch | S | `street.md` §10.3 |
| 1.20 and 1.61 above the roadway | top edge of the flood plates of 1924 and 1824 (`waterLevel` + 3.80 and + 4.21) | S | `street.md` §3.6 |
| 1.4 / 1.6 | intercom panel / notice board, lower edge of the Nevsky 14 inscription | E | `street.md` §5.3, §5.4 |
| 2.0–3.0 | lower edge of a traffic-signal head on a post (pedestrian head 2.0–2.5) | N | `street.md` §10.8 |
| 2.0–4.0 | lower edge of a roadside road sign | N | `street.md` §10.9 |
| 2.2–2.8 | heritage-protection plaque | E | `street.md` §5.2 |
| ≥ 2.3 | lowest edge of an awning; lower edge of a stop sign 2.3 | E, N | `street.md` §4.4, §10.4 |
| 2.4–3.2 | centre of a memorial plaque | E | `street.md` §5.1 |
| ≥ 2.6 | bottom of a bracket sign; its outer edge ≤ 1.0 from the wall | E | `street.md` §4.2 |
| 3.0–3.3 | ring of hanging flower baskets on a lamp post | V | `street.md` §6.3 |
| 3.0–3.5 | flag brackets, in pairs | E | `street.md` §5.4 |
| **3.0–4.2** | **bottom edge of the address-plate pair** | V | `street.md` §3.5 |
| under belt A | the sign band: a strip 0.5–0.8 high between the ground-floor window heads and belt A | S for the zone, E for the size | `street.md` §4.1; `architecture.md` §2.4 |
| plinth + ground floor ≈ 4.1–5.8 | belt A, 0.20–0.35 high | E | `architecture.md` §2.1 |
| 5.0–6.0 | signal heads and signs over the carriageway | N | `street.md` §10.8, §10.9 |
| 5.8 above the roadway (5.5–6.3) | tram and trolleybus contact wire | N | `street.md` §6.5 |
| 6.5–7.5 | span wires that carry signs and signals | V | `street.md` §6.6 |
| 7.5–9 | wall anchors of tram and trolleybus span wires | E | `street.md` §6.5 |
| 9–11 | wall anchors of lamp cables | V | `street.md` §6.2 |
| 14–23.5 | crown cornices | S | `architecture.md` §1 item 2 |

Address plates and belt A: the window 3.0–4.2 m wins. The pair rests on belt A only when belt A lies inside the
window; with the storey heights of §4.3 belt A is usually higher, and then the pair hangs on the pier under the
belt, still inside the window (decided here, E; see §6 item 8).

### 4.5 Kerbs, parapets, railings

| object | size | mark | where |
|---|---|---|---|
| kerb | granite 0.15 × 0.30 in section, 0.15 showing; dropped to 0.015–0.04 at crossings, 0.05 at arches | N, E | `street.md` §9.3 |
| kerb on a bridge | 0.20–0.50 (E); 0.50 on Trinity Bridge (S) | E, S | `street.md` §8.1 |
| Neva parapet | solid granite 1.0 high (0.95–1.05), 0.45 thick; a pier 0.60 thick × 1.10 high × 1.2 long every 20–30 m | E | `street.md` §7.2 |
| bridge abutment parapet | 0.95 high × 0.45 thick | S | `street.md` §8.2 |
| Fontanka railing `R-FON` | pedestal 0.98; iron 0.85 high over a 2.5 bay | V | `street.md` §7.3 |
| Moika railing `R-MOI` | pedestal 0.95; iron 0.80 high over a 3.15 bay | V | `street.md` §7.3 |
| Griboyedov railing `R-GRI` (also Kryukov, Winter Canal: E−) | post 1.05 at a pitch of 2.0–2.1; iron 0.92 high | V | `street.md` §7.3 |
| Soviet railing `R-SOV` | post 1.05 at a pitch of 3.0; iron 0.95 | E | `street.md` §7.3 |
| garden banquette `R-BAN` | one granite course 0.45 high, no iron | E | `street.md` §7.3 |
| pedestrian guard rail `G1` | 0.95 high, sections 2.0 | E | `street.md` §10.10 |
| lawn fence `G2` | 0.3–0.5 high | S | `street.md` §10.10 |
| roof-edge rail | 0.6 high, posts every 1.2–1.5 | E | `architecture.md` §2.5 |
| descents to the water | one per 220–300 m on a canal bank, one per 250–400 m on the Neva, where OSM maps none | E | `street.md` §7.4 |

### 4.6 Lamps

Height is to the light source. Full shapes: `street.md` §6.2; which lamp where: §6.3.

| id | lamp | height | spacing | mark |
|---|---|---|---|---|
| `L1` | Nevsky post, two hanging globes | 8.5 (finial 9.6) | 28–32, opposite pairs | V |
| `L2` | crook post, one globe: parade squares, Neva embankments | 8.0–8.5 | 28–35 | V |
| `L3` | Field of Mars torchère | 4.5 | mapped, 16 in all (S) | E |
| `L4` / `L5` | Trinity Bridge candelabra, large / small | 6.5 and 5.5 / 4.5 | on the bridge | E |
| `L6` | obelisk lantern at the corners of small bridges | 3.2–3.8 | four per bridge | E |
| `L7` | park hexagon lantern | 3.6–4.2 | 20–25; 15–18 on pedestrian streets | E |
| `L8` | 1950s globe post | 4.5 single, 6.5–8 cluster | gardens, squares | E |
| `L9` | wall bracket | 6.5–8 | 25–35, alternating sides | E |
| `L10` | pendant on a cable across the street | 8–9.5 | 25–35 | V |
| `L11` | modern mast | 9–12 | 30–40 | E |
| `L12` | tram or trolleybus pole with a lamp | 9–10 | 30–35, at most 40 (N) | E |
| `L13` | Soviet concrete mast | 8.5–9 | 35–40 | E |
| `L14` | Palace Square candelabrum | 5–6 | four at the column | E− |

Opal globe Ø 0.45–0.50. Lamps switch on and off when the sun passes −2° (`env.night` ≈ 0.39): `life.md` §9.1.

### 4.7 Materials shared by several builders

One value each. All E. Where a dossier or a section gives a per-object colour, that colour is for that object
only.

| name | hex | use | where |
|---|---|---|---|
| `granite.pink` | `#B5958A` | dressed pink rapakivi: Neva parapet, pedestals, railing posts | `street.md` §12 |
| `granite.pinkWeathered` | `#A8938B`, joints `#6E625E` | hammered or weathered faces: embankment walls, bridge piers, house plinths, podiums | `landmarks.md` §1.3; `street.md` §12; `architecture.md` §2.6 |
| `granite.pinkWet` | `#7A5E55` | the same stone, wet | `life.md` §9.8 |
| canal wall blocks | `#A89C92` .60, `#C2A294` .30, `#9C9A94` .10, block by block; × `#5A6048` for the lowest 0.35 | Fontanka, Moika, Griboyedov, Kryukov walls | `street.md` §7.1 |
| `granite.kerb` | `#9B948E` | kerbs | `street.md` §9.3 |
| grey Serdobol granite | hammered `#7b7c7f`; polished `#5C6064` | house plinths and portals; atlantes and monument pedestals | `architecture.md` §2.6; `landmarks.md` §1.3 |
| polished red granite | `#8E4A45` | Alexander Column, St Isaac's columns | `landmarks.md` §1.3 |
| Putilov limestone | `#8f8d82` | default plinth before about 1850, steps | `architecture.md` §2.6 |
| Pudost stone | `#A69C88` | Kazan Cathedral, sculpture | `landmarks.md` §1.3 |
| `iron.black` | `#1C1E1F` | railings, gates, fences, balconies, grilles | `landmarks.md` §1.3; `street.md` §12; `architecture.md` §5.5 |
| old iron | `#2A2420` | Griboyedov railing | `street.md` §7.3 |
| lamp-post black | `#18191B` | historic lamp posts | `street.md` §6.2 |
| `gilding` | `#D4AF37` (landmark material: `#E0B24E`, see `landmarks.md` §1.3), highlight `#F3D775`, shade `#9A7422`; metal 1.0, roughness 0.25–0.35 | spires, domes, balls on bridge obelisks, railing tips | `street.md` §12; `landmarks.md` §1.3 |
| bronze | dark `#3B3A33`; green patina `#4F6F62` | statues | `landmarks.md` §1.3 |
| `trim.white` (`D1`) | `#f1eee6` | relief on generated facades | `architecture.md` §5.2 |
| red brick | `#9b4b3a`, old `#7e3f33`, mortar `#b8b2a4` | brick style, factories, firewalls | `architecture.md` §5.5 |
| asphalt | roadway `#626365`, fresh `#46474A`, pavement `#5D5E5F` | | `street.md` §9.1, §12 |
| granite slab pavement / old flags | `#9A9792` / `#9A968C` | parade streets / canal footways | `street.md` §9.5, §12 |
| road markings | white `#E6E4DA`, yellow `#E9B000` | | `street.md` §9.2 |
| gas pipe yellow | `#D9B300` | yard walls | `street.md` §5.4 |

### 4.8 Wall, relief, roof and courtyard palettes

Master wall palette, `architecture.md` §5.2 (E). Weights per style: §5.3. Rules of use: §5.6.

| id | hex | id | hex | id | hex | id | hex | id | hex |
|---|---|---|---|---|---|---|---|---|---|
| `Y1` straw | `#e8d9b0` | `R1` pale pink | `#e6c3b2` | `G1` pale green | `#bcd0bc` | `N1` light grey | `#d3d1c9` | `W1` lime white | `#efece2` |
| `Y2` pale yellow | `#e6d08c` | `R2` salmon | `#d9a48a` | `G2` sage | `#a3b79c` | `N2` stone grey | `#a7abac` | `W2` cream | `#eadfc4` |
| `Y3` light ochre | `#e0bf72` | `R3` terracotta | `#c27e62` | `G3` grey-green | `#9aa693` | `N3` warm grey | `#b5ac9e` | `W3` beige | `#d9c8a6` |
| `Y4` ochre | `#d6a852` | `R4` Pompeian red | `#a9503f` | `G4` sea green | `#8fbfae` | `N4` terrazzite grey | `#9b978d` | `M1` cocoa | `#a88668` |
| `Y5` golden ochre | `#c9973f` | `R5` oxblood | `#8e4338` | `G5` olive | `#8f9370` | `N5` dark grey | `#7a7873` | `M2` coffee | `#8d6f5a` |
| `Y7` yellow-grey | `#cdbf98` | `R6` dusty rose | `#c9a09a` | `G6` pistachio | `#c3cca0` | `N6` graphite | `#66655f` | `M4` tobacco | `#9c8257` |
| `Y8` sand | `#d8c39a` | `B1` pale blue | `#b9ccd9` | `B2` grey-blue | `#9db0bf` | `B3` azure | `#8db7d6` | `L1` lilac-grey | `#b7adb5` |

| palette | entries | where |
|---|---|---|
| relief on the wall | `D1` white `#f1eee6`; `D2` cream `#eae2cc`; `D3` wall mixed 60 % toward `D1`; `D4` same as the wall; `D5` light grey `#b9b6ad`; `D6` wall darkened 20 % | `architecture.md` §5.2 |
| per-building jitter | hue ±2°, saturation ±8 %, value ±6 % | `architecture.md` §5.6 |
| roofs (weight on pre-1917 and Stalinist houses) | `roof.galv` `#a7adb0` .27; `roof.zinc` `#8b9195` .28 (rust `#8a5a3c` on 30 %); `roof.red` `#8a4636` .18; `roof.brown` `#6e4b3b` .10; `roof.dark` `#5a5e61` .10; `roof.green` `#4f6b57` .07; turrets `roof.patina` `#6fa28f`, `roof.scales` `#5b6166`; flat roofs `roof.bitumen` `#3c3d3e` | `architecture.md` §5.4 |
| courtyard walls | `C1` `#d9b45f` .45; `C2` `#cfae6b` .20; `C3` `#e2cf96` .08; `N3` .08; bare cement `#9e9a91` .10; pink `R1`/`R2` .05; sage `G2` .04 | `architecture.md` §6.2 |
| joinery | window frames white `#f0eee8`, brown `#5a3a28`, dark oak `#4a3426`; 55 % of windows are white plastic today | `architecture.md` §5.5, §7 |
| landmark walls | per dossier, for example Winter Palace wall `#9CC4B4`, trim `#F4F1E8`; classicist yellow `#E8CC78` (range `#E6C25E`–`#ECD890`) | `landmarks.md` §1.3, §3 |

### 4.9 Plates, signs, light, liveries

| thing | value | mark | where |
|---|---|---|---|
| address plate, type A | ground `#232B52`, lettering `#F4F4F0`; name plate 0.75 × 0.365 (0.95 and 1.20 for long names); number plate 0.36 × 0.36 (p 0.6) or 0.62 × 0.20 | V | `street.md` §3.2 |
| address lantern, type B | 0.46 × 0.52 × 0.09, black `#1C1C1E`, lit glass `#FFE9C0` | V | `street.md` §3.3 |
| sign limits | wall sign ≤ 0.62 high; separate letters ≤ 0.55; cap height 0.25–0.45 (tiers A, C), 0.35–0.55 (tier B) | S; cap heights E | `street.md` §4.1, §4.2 |
| pharmacy cross | 0.60 × 0.60, green `#18A558` | E | `street.md` §4.2 |
| blockade inscription | blue `#2D62B0`, 1.75 × 0.95; exactly two in the bbox | S for text and places, E for size | `street.md` §5.3 |
| metro sign blue | `#0A5DA8` | E | `street.md` §10.5, §12 |
| street light | sodium `#FFB25A`; warm LED `#FFD9A0`; neutral LED `#FFF1DC`; architectural flood `#FFE2B8`; unlit globe `#F2EEDF` | E | `street.md` §6.4 |
| lit windows | warm `#FFD9A0` .55; neutral `#FFF1DC` .20; cold `#E8F0FF` .10; curtain tints .10; television flicker .05 | E | `life.md` §10.5 |
| liveries | bus `#1F9AA6`; trolleybus `#1C6DB5` with white `#F1F1EE`; tram white `#F2F2F0` with red `#C8102E`; retro tram green `#1E5E50` with beige `#E6DCC2` | names S, hex E− | `life.md` §4.1 |
| car colours | white 24 %, greys 29 %, black 21 %, blue 8 %, the rest 18 % | E, built on S fleet shares | `life.md` §3.2 |
| sky, water | too long to copy: sky palette `life.md` §9.3, water colour §9.10 | E | `life.md` |

### 4.10 Clock, calendar, thresholds

| constant | value | mark | where |
|---|---|---|---|
| street lamps on and off | sun at −2°: 16:08 / 19:23 / 22:43 on, 09:46 / 06:52 / 03:19 off (December / equinox / June solstice) | C | `life.md` §9.1, §10.1 |
| sky darkness | `skyDark = smoothstep(−5°, −14°, sun altitude)`; `env.night` is only for switching lamps | C | `life.md` §9.2 |
| White Nights | 25–26 May to 16–17 July | S | `life.md` §9.2 |
| navigation | Neva 10 April–30 November, small rivers and canals 20 April–15 November (2026) | S | `life.md` §8.6 |
| Neva bridges open | per bridge, between 01:10 and 05:10; Palace Bridge 01:10–02:50 and 03:10–04:55 | S | `life.md` §10.4 |
| noon gun | 12:00:00, Naryshkin Bastion; heard after distance ÷ 340 s | S | `life.md` §11.5 |
| hanging baskets, planters, terraces | May to September | V, E | `street.md` §2.2, §6.3 |
| New Year lights | 1 December–15 January; great tree lit 20 December; fair 12 December–10 January | S | `life.md` §10.6 |
| populations: simulated within, default density setting, hard cap | pedestrians 250 m / 0.6 / 700; cars 500 m / 0.8 / 250; transit 1 000 m / 1.0 / 40; carriages 600 m / 1.0 / 8; perched birds 150 m / 0.7 / 600; boats 1 500 m / 1.0 / 60 | E | `life.md` §13 |
| density of everything on the street | per 100 m of one side, by tier | E | `street.md` §2.2 |

---

## 5. Where the documents disagreed, and what was chosen

Edits were kept to the single line that carried the number. "Edited" names the place that changed.

| # | topic | the two statements | chosen | why | edited |
|---|---|---|---|---|---|
| 1 | height of address plates | `architecture.md` §2.4: 2.5–3.5 m. `street.md` §3.5: bottom edge 3.0–4.2 m | 3.0–4.2 m | measured on photographs; street.md builds the plates | `architecture.md` §2.4 |
| 2 | memorial plaques | `architecture.md` §2.4: 2.5–4.5 m, ground or second floor. `street.md` §5.1: ground-floor pier, centre 2.4–3.2 m | `street.md` | it builds them | `architecture.md` §2.4 |
| 3 | wheel guards at arches | `architecture.md` §2.4: 0.4–0.6 high, p = 0.5 (E). `street.md` §10.3: 0.91 high (S), presence by tier | 0.91 high, 0.30 at the foot, 0.20 at the top; A 1.0, B 0.6, C and D 0.5 | sourced | `architecture.md` §2.4 |
| 4 | wall anchors of span wires | `architecture.md` §7: 6–9 m. `street.md` §6.5, §6.2: 7.5–9 m, lamp cables 9–11 m | `street.md` | a span wire must clear the 5.8 m contact wire and its 0.3–0.5 m droppers | `architecture.md` §7 |
| 5 | light boxes and bracket signs | `architecture.md` §7 listed light boxes and bracket signs at 2.5–3.5 m. `street.md` §4.2, §14 item 6: no light boxes; bracket bottom ≥ 2.6 m | `street.md` | it follows the city sign rules | `architecture.md` §7 |
| 6 | yellow gas pipe on yard walls | `architecture.md` §6.2: p = 0.6 at 2.5–3.5 m. `street.md` §5.4: 30 % of yard walls at first-floor sill level | `architecture.md` for yards; `street.md` keeps only the 3 % of street fronts | the yard wall is built by one generator; two would draw two pipes. Both figures are E | `street.md` §5.4 |
| 7 | when lamps switch | `street.md` §6.4: `env.night` > 0.25, and two to three hours in the White Nights. `life.md` §9.1, §9.2: sun at −2° (`env.night` ≈ 0.39), 4 h 40 min at the solstice | `life.md` | computed, and its clock tables depend on it | `street.md` §6.4 |
| 8 | bridge opening times and season | `street.md` §8.1: mid-April to mid-November, 01:10–04:55 (E). `landmarks.md` §4.2: April to November, 01:10–02:00, closed by 05:00 (N). `life.md` §10.4: the 2026 table, 10 April–30 November (S) | `life.md` | sourced timetable | `street.md` §8.1; `landmarks.md` §4.2 |
| 9 | Neva parapet | `street.md` §7.2: 0.95–1.05 × 0.45–0.50. `landmarks.md` §4.2: 0.9 × 0.45 (and 1.0 in its §3.1) | 1.0 × 0.45 | inside the range of the builder's document | `landmarks.md` §4.2 |
| 10 | height of the Neva wall | `landmarks.md` §4.2: 3–4 m above the water. `street.md` §7.2: 3–3.5 m in reality, 2.75 m in this world | 2.75 m | the world has one water level | `landmarks.md` §4.2 |
| 11 | spacing of descents | `landmarks.md` §4.2: every 150–300 m. `street.md` §7.4: 250–400 m on the Neva, 220–300 m on canals | `street.md` | it builds them. Both are E | `landmarks.md` §4.2 |
| 12 | Blue Bridge paint | `street.md` §8.3 `#2F5D9B`. `landmarks.md` §4.4 `#3D6FA8` | `#2F5D9B` | one family with the Red and Green bridges of the same table. Both are E | `landmarks.md` §4.4 |
| 13 | Egyptian Bridge sphinxes | `street.md` §8.3: dark bronze `#4A3A2A` (E−). `landmarks.md` §4.5: black cast iron, gilded headdresses | black `#1C1E1F`, gilded headdresses | street.md marked its own value as doubtful | `street.md` §8.3 |
| 14 | pink granite | `street.md` `#B5958A`, weathered `#A08D84`. `landmarks.md` `#A8938B`. `architecture.md` `#a98a7e` | two finishes: dressed `#B5958A`, hammered or weathered `#A8938B` | fewest changes; the three weathered values were within 13/255 of each other | `street.md` §7.2, §12; `architecture.md` §2.6, §5.5 |
| 15 | black iron | `street.md` `#1B1B1D`. `landmarks.md` `#1C1E1F`. `architecture.md` `#1e1e1e` | `#1C1E1F` | the same paint, within 3/255 | `street.md` §7.3, §12; `architecture.md` §5.5 |
| 16 | gilding | `street.md` `#D4AF37`. `landmarks.md` `#D9A93C` | `#D4AF37`, with the highlight, shade and metal values of `landmarks.md` | within 6/255; fewest changes | `landmarks.md` §1.3 |
| 17 | New Year garlands | `street.md` §6.3: mid-December to mid-January. `life.md` §10.3: 1 December–15 January | `life.md` | it owns the calendar. Both are E | `street.md` §6.3 |
| 18 | style of a building | `architecture.md` §9: 28 % of buildings datable; its own year → style table. `sources.md` §2, §6.1: `ar` on every building, a sourced year on 38.6 %; another table with other boundary years | use `ar` from the data; `architecture.md` §9 is the fallback for a building without `ar` | data beats prose; `sources.md` describes what was actually written | note added at the top of `architecture.md` §9 |

Looked like disagreements, are not, nothing edited:

| topic | reading |
|---|---|
| "Petersburg yellow": `Y3` `#e0bf72` and `landmarks.md` `#E8CC78` | `Y3` is a palette entry for ordinary houses; the second is the wall of named classicist landmarks. A landmark takes its dossier colour |
| white trim: `D1` `#f1eee6`, `landmarks.md` `#F1EDE2` and `#F4F1E8` | within 6/255; generated facades use `D1`, a dossier keeps its own |
| roof paints of `architecture.md` §5.4 and `landmarks.md` §1.3 | the first is the weighted palette for generated roofs, the second per-landmark roof colours |
| grey Serdobol granite `#7b7c7f` and `#5C6064` | hammered plinths and polished sculpture: two finishes, both kept (§4.7) |
| sizes of Bank, Lion and Lomonosov bridges | two measuring conventions, already explained in `landmarks.md` §4.5. Build from the OSM outline |
| Lion Bridge lions `#E9E6DC` / `#E8E6E0`; Aurora grey `#8E9496` / `#8B9299` | within 4/255; use the dossier value |
| open angle of bridge leaves: about 70°, 65–75°, 67°, at most 72° | one range; per-bridge values in `landmarks.md` §4.2 and `life.md` §10.4 |
| street classes of `architecture.md` §8 and tiers of `street.md` §2.1 | two classifications for two purposes; mapping in §4.2 |

---

## 6. Open questions and estimates to treat with care

| # | what | how to treat it | where |
|---|---|---|---|
| 1 | **Every hex colour is an estimate.** The official city palette (NCS list) could not be reached; no photograph was sampled for the landmarks | keep colours in one table per system so that they can be re-tuned against photographs in one pass | `architecture.md` §5.1; `landmarks.md` §0, §5; `street.md` §12 |
| 2 | **60.7 % of buildings have an estimated style** (43.7 % of footprint area). Where the truth is known the estimator finds the right class in 59.6 % of cases and the right era in 86.9 %; art nouveau is found 33 % of the time, the neoclassical revival 9 % | right for a street as a mix, not for one house. Never show an estimated style or year as fact in a card. Tile buildings carry the source codes `ys` / `as` (`docs/data-format.md`, "Fact sources"): `as` 4 is an estimate, `ys` 5-8 an approximate year | `sources.md` §2, §7, §10 |
| 3 | **19 of 76 named buildings checked were wrong** in year or style, from nine systematic faults (Nevsky 30, Nevsky 44, the Conservatory, the Vorontsov Palace ...). Fixed in `tools/enrich/` and baked (2026-12-16); a second check found 10 of about 120 other buildings wrong, fixed the same day. 3 buildings of nine floors or more still carry a pre-1917 style (was 11); the Petrischule's year is open | hand-built landmarks hide the famous cases; expect a few wrong houses, not a pattern | `sources.md` §5.4 |
| 4 | **Objects that are not houses carry `ar`**: three fortress curtain walls (ids −227969, −2594679, −2594690) and four museum ships | no windows, doors or shopfronts on them; check `nw` and these ids | `sources.md` §8, §10 item 14 |
| 5 | Storeys are missing in OSM for 41 % of buildings and are filled by pipeline defaults | a wrong `lv` gives wrong floor heights; the solver of `architecture.md` §2.1 keeps `lv` and drops ornament when `f` < 2.8 | `sources.md` §10 item 8 |
| 6 | Landmark level tables, axis counts and statue sizes are estimates fitted to a sourced total; 26 specific doubts are listed (which way the angel faces, the Bronze Horseman inscriptions, Nikolsky heights, the Aurora's heading, the mosque portal) | totals marked S are safe; check a photograph before modelling a doubted detail | `landmarks.md` §5 |
| 7 | Kazan, St Isaac's and Petrikirche in `tools/enrich/cities/spb_landmarks.json` now follow the dossiers (`#a69c88`, `#9a9c98`, Petrikirche `eclectic` `#e6ddbe`, since 2026-12-15); its Admiralty top is still 72.5 m against 72 m (S) in the dossier | the dossier wins for a hand-built model; the table is one person's memory and feeds `c` of the generic building | `sources.md` §5.4, §8; `landmarks.md` §2 |
| 8 | Address plates "rest on belt A" at 3.0–4.2 m in `street.md`, but the storey heights of `architecture.md` put belt A at about 4.1–5.8 m | the rule in §4.4 is a decision, not a measurement. One of the two documents is about a metre off; a photograph with a scale would settle it | `street.md` §3.5; `architecture.md` §2.1 |
| 9 | Houses 1.2–2 times taller than the street is wide: an estimate that contradicts the letter of the 1844 rule | do not push the ratio above 2 | `architecture.md` §8 |
| 10 | When the 23.47 m cap ended: 1905 or 1917 | the bible uses 1917 | `architecture.md` §2.1 |
| 11 | Sign limits: a later amendment may have raised 0.62 m to 0.8 m; the text of the resolution was not read, so bracket-sign limits and sign colours are estimates | keep 0.55 and 0.62 in the historic centre | `street.md` §4.1, §15.4 |
| 12 | Address-plate sizes are scaled from two photographs; the city's drawing was not found | ±15 % | `street.md` §15.4 |
| 13 | Railings: the Fontanka pattern was measured on its twin on a bridge; Kryukov and Winter Canal railings (`R-KRY`), the Palace Square candelabra (`L14`), the Neva lion-mask rings and the Summer Garden railing geometry are E− | check a photograph before a close-up model | `street.md` §7.3, §6.2, §15.4 |
| 14 | Lamp heights and spacings of every type, and the number of descents on each waterway, are estimates | mapped `lamp` props and mapped steps win | `street.md` §15.4 |
| 15 | The bridge timetable is the 2026 season's and changes every year; the rise time (about 4 min) and the open angle are E− | keep the table in data, not in code | `life.md` §10.4, §15.3 |
| 16 | Transport: livery layouts and hex values, vehicle sizes, the route set on each street, speeds and headways are estimates; `nav.vwz` was not specified when `life.md` was written | trust route data over the lists | `life.md` §4, §15.3 |
| 17 | Pedestrian densities rest on counts from 2012 with an unpublished method; carriage stands describe long practice, not a current rule | tune by eye; the shape of the day matters more than the level | `life.md` §6.2, §5.4, §15.3 |
| 18 | The canal speed limit, clearances of canal bridges, measured sound levels, the fortress chime melodies, bird numbers by species | estimates or absent | `life.md` §15.3 |
| 19 | Figures quoted from standards from memory (kerb section, 5.8 m contact wire, sign and signal sizes, manhole 0.645) | very likely right; not re-read | `street.md` §15.3 |
| 20 | `city.json` still holds `style.facadePalette` (18 colours) and `roofPalette` (7) from before the bible, and its granite-embankment list names Малая Невка and Средняя Невка, which `street.md` §7.2 does not | the weighted palettes of §4.8 are the richer source; aligning `city.json` is the coordinator's call | `city.json`; `architecture.md` §5.1 |
| 21 | Not covered by any document: interiors, metro stations as buildings, churches without a dossier (`architecture.md` §9.1 sends them to a "sacral generator" that is not specified), anything outside the bbox | fall back to the year table for an undocumented church and keep `nw` volumes plain | `landmarks.md` §5; `architecture.md` §9.1 |
