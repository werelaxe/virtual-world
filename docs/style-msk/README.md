# Style bible of Moscow — start here

The index and the rulebook for everyone who builds a piece of Moscow (city id **`msk`**). Read this page first, then only the sections listed for
your job in §2. It repeats little: every rule points at the section that owns it. Written December 2026 beside the Petersburg bible
(`docs/style/README.md`, "SPb"); `street.md`, `life.md` and `architecture.md` are **deltas**: what they do not mention stays as in Petersburg.

What the owner asked for: inside the Garden Ring everything as detailed as possible; to the Third Ring like an ordinary street of our Petersburg; to the
MKAD only what is important and known. **The most essential: every famous place is drawn well, also far from the centre.** And, as in Petersburg, the
player never walks among plain boxes.

## 1. The documents and how to read them

| file | what it holds | lines |
|---|---|---|
| `architecture.md` | ordinary buildings: 18 classes, series houses, colours, yards, data | 630 |
| `street.md` | between the fronts: plates, signs, lamps, embankments, ground, furniture, metro entrances, trees | 310 |
| `life.md` | what moves or changes: traffic, transport, people, river, sky, night, New Year, sound, calendar | 320 |
| `landmarks-kremlin.md` (**K**) | Kremlin, Red Square, Alexander Garden, Zaryadye, Varvarka | 620 |
| `landmarks-centre.md` (**C**) | the rest of the Garden Ring, Stalin high-rises, 98 churches, boulevards, statues, bridges | 1 370 |
| `landmarks-north-east.md` (**NE**) | Ostankino, VDNKh, three stations, Izmailovo, Kuskovo, north-west | 1 320 |
| `landmarks-south-west.md` (**SW**) | Tsaritsyno, Kolomenskoye, university, Luzhniki, monasteries, City, Poklonnaya, Fili | 960 |
| `landmarks-index.md` | **all 806 famous places in one table**, by fame: tier, ring, OSM id, dossier, state of the OSM parts | 840 |
| `../design/relief.md` | the hills: file, shader, workers, tests | 290 |
| `../design/scale.md` | the size: files by area, choice of city, city module, pipeline, faults and patches | 580 |
| `../design/plan.md` | who builds what, in which wave, and how Petersburg is guarded | |

**Marks** (the same in all files): **S** read in a source that is named · **D** counted in the data · **V** seen or measured on a photograph (size ±15 %) ·
**C** computed · **N** recalled standard, not checked · **E** estimate, may be tuned until the picture is right · **E−** doubtful, check first. In the NE file also
**O** = the OSM tag. S, D and C are not to be changed. **Every hex colour is E or V.**

**Rings:** **S** inside the Garden Ring (19.5 km²) · **T** from there to the Third Ring · **M** from there to the MKAD (872 km² in all).
**Tiers:** A by hand or by a kit with its own row · B one short model from kits · C generic body with the right height, colour and roof.

**Frame.** Metres; origin 55.7539, 37.6208 (Red Square); world x = (lon − 37.6208) · 62 650, z = −(lat − 55.7539) · 111 320; north is −Z. Heights of
houses are over their own ground; "above sea" is written out.

**Who wins when two documents disagree**

1. `../design/relief.md` wins every question of level: ground, water, foot of a house, deck of a bridge. A sentence that calls Moscow flat is an old one.
2. `../design/plan.md` wins on who builds what and when.
3. A landmark's owner section (`landmarks-index.md`, column "Dossier", bold) wins over other mentions and over `architecture.md` and `street.md`.
4. The document that builds a thing owns its numbers: `architecture.md` the house and its yard, `street.md` what stands on or hangs over the ground,
   `life.md` clock, calendar, vehicles, people. The street tiers of `street.md` §2 are the only ones; `scale.md` takes them as they are.
5. Mapped beats generated (lamp, tree, plaque, colour tag), **except** where a correction table says the map is wrong: K §13, C §17, NE §16, SW §15.
6. Inside one topic S, D, C beat V, V beats N, N beats E.

## 2. Who reads what

`SPb` = the Petersburg section to know first. Everybody reads §3 to §5 of this page.

| builder | read first | then | take as given |
|---|---|---|---|
| **City choice, start page, menu** | `scale.md` §6 | `scale.md` §5.1, §9 | `cities.json` |
| **City module** (moving tables) | `scale.md` §3, §4 | the section of the subject in `street.md` / `life.md` | the tables that stand in the code today |
| **Relief** | `relief.md` whole | `street.md` §7–9; K §0.2; SW §1–3 (terrain wishes) | `relief.vwz` |
| **Pipeline and bake** | `scale.md` §7, §8; `architecture.md` §12 | correction tables K §13, C §17, NE §16, SW §15 | the extract of 23 Dec 2026, `work-scale/ring.json` |
| **Loading by area** (far, ground, nav) | `scale.md` §5 | `relief.md` §4.6, §5 | the formats of `scale.md` §5 |
| **Fronts of the old centre** | `architecture.md` §1, §2, §3.0–3.8, §6, §10, §11, §13 | SPb `architecture.md` §2, §3; `street.md` §3, §4 (zones to keep free) | `ar`, `yr`, `lv`, `h`, `c` |
| **Stalin, Luzhkov, new houses** | `architecture.md` §3.9–3.11, §6 | §8, §13 | the same, `sv` |
| **Series houses, schools, garages** | `architecture.md` §4, §5, §6, §7, §13 | `street.md` tier E | `sr`, `c`, `c2` |
| **Yards** | `architecture.md` §7 | `street.md` §9–11; `life.md` §7 | lift gates, playgrounds |
| **Plates, signs, plaques** | `street.md` §3–5 | SPb `street.md` §3.5, §4.1 | `ad`, `n`, `Poi` |
| **Lamps, wires** | `street.md` §2, §6 | `life.md` §10; landmark night lines (C §16, K §11) | `lamp` props |
| **Ground, roads, underpasses, metro entrances** | `street.md` §2, §9, §10.1, §10.2 | C §14 (pavilions); `scale.md` §8.3 (interchanges) | `Way`, `subway` |
| **Embankments, bridges, boats** | `street.md` §7, §8; `life.md` §8 | C §15, SW §4.3, §7.1, §8.6, §10.6, §13.2, NE §13; `relief.md` §4.9 | `drop`, `az` |
| **Greenery** | `street.md` §11 | C §11A (boulevards) | `tree`, tree rows |
| **Landmarks** | your dossier; its §0 "How to read"; your row in `landmarks-index.md` | `src/world/landmark/README.md`; correction table and "not verified" list of the file; night section; `relief.md` §4.6 g | OSM id, parts |
| **Traffic, transport, taxis** | `life.md` §3, §4 | `street.md` §2, §9 | routes, stops |
| **People, animals** | `life.md` §2, §6, §7 | `street.md` §2 | |
| **Sky, weather, night, New Year** | `life.md` §9, §10, §12 | K §7.2, §11 | |
| **Sound** | `life.md` §11 | K §2.2 (chimes) | |
| **Cards, search, walks** | `landmarks-index.md` | the dossiers; SW §14, NE §17 (state of things) | |

## 3. Ten rules that decide the look of Moscow

Most important first. Break one of the first six and the picture stops being Moscow.

| # | rule | numbers | where |
|---|---|---|---|
| 1 | **The city stands on hills above a low river.** Nothing is flat: Red Square 144.9 m above sea, Kremlin hill 145.7, embankments 126 to 129, river 120.0; the university 198 above Luzhniki 124 | water 5 to 8 m under the pavement of the embankment; houses on a slope get a plinth, never float or sink | `relief.md` §1, §4.6; K §0.2 |
| 2 | **Towers on the horizon from everywhere.** Seven Stalin towers, the City, Ostankino, Christ the Saviour, Ivan the Great and the red stars must stand at true height before anything near is loaded | Ostankino 540.1 · City to 374 · University 239 · Ukraina 206 · Kotelnicheskaya 176 · MFA 172 · Kudrinskaya 156 · Krasnye Vorota 138 · Leningradskaya 136 · Christ the Saviour 103.4 · Ivan the Great 81 · Spasskaya 71 · St Basil 65 | C §2, §10; NE §1; SW §3, §7 |
| 3 | **The street front is a saw, not a cornice line.** A one-storey mansion beside a six-storey tenement and a ten-storey Stalin house; bare side walls over low neighbours | in S 47 % of the houses touch no neighbour (Petersburg 32 %); most non-housing has two storeys | `architecture.md` §1, §11 |
| 4 | **Warm, light and freshly painted.** Yellow, beige, white relief, white plinth. No grey-brown, no granite trolls, no decay | S: yellow and beige 36 % of the tags; roofs light grey and grey 78 %, green 5 % and dull (`#4d7460`), **never lawn green** | `architecture.md` §1, §6 |
| 5 | **Domes everywhere.** A church in every quarter, gold or blue onions over red and white walls; 98 in the centre, most without a height in the map | table with class, height, colours | C §13 |
| 6 | **The Empire mansion in the lane, the Stalin avenue on the radial street, the named series outside.** Muscovites know П-44 from П-3 at a glance | portico of six columns over five axes, door on the side; avenue houses 7 to 10 storeys, 60 to 80 m long; 78 % of the housing of M has a series | `architecture.md` §3.2, §3.9, §4 |
| 7 | **Blue plates, red М.** White letters on a blue figured plate with a round number above; a red letter М on a tall leg with lit rings | plate 0.27 high (0.37 with the belly), disc over it, lit from inside; М `#D8232A` | `street.md` §3, §10.1 |
| 8 | **Clean sky, lamps on posts, wide stone pavements.** No trolleybus wires, no lamps on cables; black bell lamps in the lanes, grey masts on the avenues; trees in the kerb strip | Garden Ring 55 to 80 m between fronts, crossed by underpasses | `street.md` §1, §2, §6 |
| 9 | **Granite river and green rings.** Solid granite parapets, no iron, no drawbridges; the boulevard ring as a garden between two one-way roads; open green yards behind barriers instead of wells | boulevard garden 20 to 45 m wide; 1 408 lift gates inside S | `street.md` §7, §8, §11 |
| 10 | **Bright and busy, day and night.** Blue electric buses, white-blue trams outside the ring, yellow taxis and white ones with a yellow band; about 2 300 floodlit buildings; the chimes every quarter of an hour; New Year from 1 December; real nights in June | sun at most 57.7°, at least 10.8° | `life.md` §1, §3, §4, §9 to §11 |

**Must never appear in Moscow:** black arched plates, blue М, drawbridges, noon gun, white nights, gulls as the main voice, turquoise buses, trolleybus wires
(museum line Т excepted), canal railings, sphinxes, horse carriages, парадная, поребрик, шаверма. Full lists: `street.md` §1, `life.md` §1 and §14.

## 4. Shared constants

| constant | value | mark | where |
|---|---|---|---|
| city id, origin | `msk`; 55.7539, 37.6208 | — | `scale.md` |
| roadway, pavement over the ground | 0 and 0.15 | — | as SPb |
| ground | `H(x, z)`, lattice of 25 m, metres above sea | C | `relief.md` §4.1 |
| water | `-drop(x, z)`; **no constant `waterLevel`** | C | `relief.md` §4.9 |
| river level at the Kremlin | 120.0 | D | `relief.md` |
| clock | UTC+3; noon 12:14 to 12:44 | C | `life.md` §9.1 |
| street tiers | W R A V P B C D E | D, E | `street.md` §2 |
| building classes | SPb's 14 plus `empire`, `wooden`, `neo_russian`, `luzhkov` (appended, indices 14 to 17) | — | `architecture.md` §2.1 |
| storey height without tags | `levels × 3.3 + 4` for towers over 33 floors; churches: ignore `building:levels` | E | SW §15, C §17 |
| height of the old cornice | **no cap** (SPb 23.5) | — | `scale.md` §3.3 |
| lane width | 3.25; with public transport 3.5 | S | `street.md` §2 |
| Kremlin brick | `#A85C49`, restored `#A8452F` | V | K §0.1 |
| gilding | `#E0B24E` | V | K §0.1 |
| painted sheet roofs called "green" in the map | `#5E7F6B` | E | C §17 |
| Moscow yellows | `#ecd9a3`, `#e6c479`, `#dfb060` | E | `architecture.md` §6.1 |

## 5. Conflicts settled

| question | decided |
|---|---|
| Flat or hilly | hilly (`relief.md`); the older sentences in the landmark files are corrected |
| Level of the river | from the terrain (120.0), not "4 m below the pavement" |
| Owner of a model that two files describe | list at the head of `landmarks-index.md` |
| Colour of the Manege | C §5.2 (yellowish `#E8DDBE`); K §9.3 only points there |
| University | tower 239 (S), the 235 of older lists is wrong |
| Leningradskaya | 136 (S), OSM's 139 wrong |
| Mosque | minarets 78, not 72 |
| Zhivopisny bridge | 105 to the top of the arch |
| "Evolution" | 246 m, 55 floors; Wikidata's 255 wrong |
| Christ the Saviour | 103.4; OSM parts end at 117: squeeze or rebuild |
| Shukhov tower, Bagration bridge | drawn whole although closed (SW §14) |
| Zoo gate | arch behind a fence, as it stands since December 2026 |
| Tsaritsyno | drawn whole, without scaffolding |
| Fischer's clay sculpture | not at Bolotnaya: moved to Новаторская in September 2025 |
| Crossing the Garden Ring | a straight tube one can walk through |
| Number of buildings (121 000, 129 667, 132 308) | 132 308: ways and relations inside the ring road; the others count ways only or named outlines |

## 6. Open

1. **Photographs still to be looked at before modelling**: K §15, C §18, NE §18, SW §16, and six series (`architecture.md` §14). One picture a minute: Commons answers 429.
2. Heights without a source: Dormition and Dyakovo, cathedrals of Donskoy, Smolensky and Izmailovo, bell tower of Rogozhskoye, roof of Luzhniki (57 has one source only).
3. The Kremlin embankment is about 3 m too high in the grid, the knoll of Dyakovo about 10 m too low: fix with pads and spot heights.
4. Half of the houses inside the Garden Ring have no year: lists first (`architecture.md` §12), then neighbours.
5. Questions only the owner can answer stand at the end of `../design/plan.md`.
