# Landmarks of Saint Petersburg — modelling dossiers

One dossier per famous building, monument, bridge and ship, written for the person who will build each one as a
procedural model in `src/cities/spb/` without ever having seen it. Companion file: `cities/spb/landmarks-info.json`
(texts for the in-game information cards, keyed by the same ids).

**Contents.** §0 how to read · §1 shared conventions: orientation, the orders, materials and colours, how to build
statues from primitives · §2 the skyline (what must exist in the far LOD) · §3 the 27 landmarks of `city.json` ·
§4 landmarks to add (Neva panorama, Nevsky Prospekt, squares, small bridges, monuments, the rest) · §5 what is
*not* verified · §6 sources.

## 0. How to read this document

**Provenance marks.** Every number carries one of these. Hex colours are a special case, see below.

| mark | meaning |
|---|---|
| **[S:x]** | sourced, read on 2026-12-14. `W` = the Russian Wikipedia article on the object; `B` = the bridge passport on mostotrest-spb.ru (the city bridge operator); `O` = a tag on the OpenStreetMap object; `Q` = a snippet returned by web search, site named in §6 |
| **[M]** | measured by me on 2026-12-14 from the OSM outline in the project's own cache (`.cache/enrich/spb/osm_buildings.json`, bridges and monuments from the `.pbf`): minimum-area oriented bounding box, ±1 m. It includes whatever the mapper drew (steps, podium, annexes), so it is the size of the *plot*, not always of the wall |
| **[K]** | a figure that is widely published and that I am recalling from memory without having re-read it today. Usually right to a few per cent; replace if you find the source |
| **[E]** | my own estimate from proportions. ±15–20 %. Free to adjust until it looks right |

A row or table header marked with one mark applies it to the whole row or table unless a cell says otherwise.

**Colours.** No photograph could be sampled from this machine. **Every hex value in this file is [E]**: my estimate
of the present paint or material in overcast daylight, chosen to be consistent with each other and, where it has one,
with the wall colour already in `tools/enrich/cities/spb_landmarks.json`. Where the *name* of a colour is sourced
(e.g. "repainted yellow-sand in 2003") the text says so. Treat hex values as albedo before lighting.

**Position.** `lat, lon` are WGS84. "centre [M]" is the centre of the OSM outline's bounding box and is the better
anchor for a model than the point in `city.json`, which is often a label position. `osm` is the id used as key in
`cities/spb/enrich.json` (way id, or negative relation id): use it to suppress the generic building under a
hand-made model.

**Heights** are metres above the pavement next to the object unless stated otherwise.

## 1. Shared conventions

### 1.1 Orientation: the city is not aligned to the compass

Azimuths are degrees clockwise from north: 0 = N, 90 = E. A facade "faces az 144°" when its outward normal points
that way; in world space that normal is `(sin az, 0, −cos az)`.

The whole centre south of the Neva is turned about 54° off the compass, and guidebooks hide it by calling the Neva
side "north". In this document compass words in quotes ("north" facade) are the guidebook names; the azimuth is the
truth.

| axis | azimuth [M] | defined by |
|---|---|---|
| left bank of the Neva at the Winter Palace | runs 54° ↔ 234° | long axis of the Winter Palace, Admiralty, St Isaac's, Old Hermitage |
| "north" (towards the Neva) on that grid | 324° | |
| "south" (Palace Square, St Isaac's Square) | 144° | |
| Nevsky Prospekt, Admiralty → Vosstaniya Square | 104° | Kazan Cathedral 107°, Stroganov Palace 103°, Russian Museum 103° |
| cross streets of Nevsky (Sadovaya, canal banks) | 13–17° | Singer House 11°, Alexandrinsky Theatre 13°, Eliseev 14° |
| University Embankment (Vasilievsky Island) | runs 60° ↔ 240°, facades face 150° | Academy of Arts, Menshikov Palace 60° |
| Peter and Paul Cathedral | long axis 64°, altar towards 64° | |
| Smolny, Tauride Palace, Trinity (Izmailovsky) | 90° ± 2° | true east–west |

Orthodox churches have the altar at the liturgical east end and the main door at the west; in the centre "east"
follows the street grid, so the altar azimuth is given in each dossier.

### 1.2 The classical orders, enough to build a column

Most landmarks are classical. Build one parametric column and reuse it. `D` = lower diameter of the shaft,
`H` = full column height (base + shaft + capital). Proportions are the textbook ones [K]; the upper diameter is
`0.85 D`, with the taper concentrated in the upper two thirds (entasis).

| order | H / D | base | capital | flutes | entablature height | where |
|---|---|---|---|---|---|---|
| Greek Doric | 5.5–6 | none, stands on the stylobate | plain cushion (echinus) + square slab, 0.5 D high | 20, sharp | 0.33 H, with triglyphs | Exchange |
| Roman Doric / Tuscan | 7–8 | simple torus on a plinth, 0.5 D | ring + echinus + slab, 0.5 D | none (Tuscan) or 20 | 0.25 H | Admiralty porticos, rostral columns, Alexander Column, New Holland arch, Manege |
| Ionic | 9 | two tori, 0.5 D | scroll volutes, 0.5 D high, 1.4 D wide | 24 | 0.22 H | Admiralty tower, Winter Palace lower tier, Smolny Institute |
| Corinthian / Composite | 10 | two tori, 0.5 D | bell with two rows of acanthus leaves, 1.15 D high, widening to 1.5 D | 24 or smooth | 0.22–0.25 H | Kazan colonnade, St Isaac's, General Staff, Winter Palace upper tier, most of Rossi |

Other constants [E]: clear gap between columns 1.5–2.5 D (axis spacing 2.5–3.5 D); pediment pitch 13–15°
(pediment height ≈ span × 0.125); balustrade 1.0–1.1 m high with turned balusters at 0.30 m centres and a pedestal
over every column axis; attic (the plain wall band above the main cornice) 0.15–0.25 of the order height;
rustication = horizontal grooves 0.03 m deep at 0.45–0.6 m spacing on the ground floor.

A capital at walking distance needs real geometry: for Corinthian a flared bell with 8 + 8 leaf blades and four
corner scrolls is enough; a textured cylinder reads as a box.

### 1.3 Materials and their colours [E]

| material | hex | roughness / metalness hint | used on |
|---|---|---|---|
| gilding (gold leaf on copper) | `#D4AF37`; in the landmark material `#E0B24E` (with `#D4AF37` the blue sky turned the domes olive; measured on the domes of the Vladimir Cathedral, overcast, 2024: linear 1 : 0.56 : 0.2), highlight `#F3D775`, shade `#9A7422` | metal 1.0, rough 0.25–0.35. It must reflect the sky: this is the one material that sells the skyline | St Isaac's dome, Admiralty and Peter-Paul spires, domes of Savior, Nikolsky, crosses everywhere |
| polished red rapakivi granite | `#8E4A45`, flecks `#B77A6F` and `#3C2A2A` | rough 0.2, visible reflections | St Isaac's columns, Alexander Column |
| pink embankment granite, hammered | `#A8938B`, joints `#6E625E` | rough 0.8 | Neva embankments, bridge piers, pedestals, fortress walls on the river |
| grey Serdobol granite | `#5C6064` | rough 0.4 | atlantes, plinths, Nicholas I pedestal |
| Pudost stone (porous lime tufa, like travertine) | `#A69C88`, pores `#7F7768`; yellower when dry `#B9AF98` | rough 0.9, pitted | Kazan Cathedral, statues at the rostral columns, Admiralty sculpture |
| grey Ruskeala marble, weathered | `#9A9C98`, streaks `#7E827F` | rough 0.6 | St Isaac's walls |
| bronze, dark patina | `#3B3A33` | metal 0.8, rough 0.5 | most statues, doors, reliefs |
| bronze, green patina | `#4F6F62` | metal 0.6, rough 0.6 | Bronze Horseman (greener in the folds), rostra, Narva Gate copper |
| cast iron, painted black | `#1C1E1F` | rough 0.5 | railings, lamp posts, fences |
| white trim (lime-white plaster) | `#F1EDE2` | rough 0.9 | columns and ornaments of painted buildings |
| Petersburg yellow (classicism) | `#E8CC78` (range `#E6C25E`–`#ECD890`) | rough 0.9 | Admiralty, General Staff, Rossi, Russian Museum |
| unplastered red brick | `#9C4F3D`, mortar `#B9A999` | rough 0.9 | New Holland, Savior on Blood (`#9B4A35`) |
| sheet-metal roof, grey paint | `#6E7478` | rough 0.6 | default palace roof |
| sheet-metal roof, green paint | `#6B8076` | rough 0.6 | Winter Palace, Exchange, Kazan dome |
| sheet-metal roof, red oxide | `#7A4034` | rough 0.7 | older scheme, still common nearby |

### 1.4 Statues from primitives

Nobody expects anatomy; the silhouette is what is recognised. `h` = figure height.

| form | recipe |
|---|---|
| standing draped figure (roof statue, saint, muse) | drapery = cone frustum 0.62 h tall, radius 0.17 h at the feet → 0.11 h at the waist; torso = ellipsoid 0.26 h tall, 0.14 h half-width, 0.09 h half-depth; head = sphere r 0.065 h on a short neck; arms = two capsules r 0.035 h, each 0.4 h long, one bent at the elbow; attribute (staff, wreath, book) as a thin box or torus. 10–14 primitives |
| roof vase | lathe: foot r 0.15 → neck 0.10 → belly 0.30 → rim 0.22, height 1 unit; two handles optional |
| seated figure | as standing, but thighs = box 0.25 h forward, shins vertical, total height 0.75 of the standing height |
| horse | barrel = ellipsoid 0.75 w long, 0.26 w deep, 0.22 w wide, where `w` = height at the withers (1.0 for a statue horse of 3 m → w ≈ 2.2 m at 1.4× life size); neck = tapered capsule 0.45 w rising at 50–60°; head = box-ish frustum 0.32 w long pointing 40° down; four legs = two-segment capsules r 0.045 w; tail = curved cone 0.5 w; rider's legs hug the barrel. A rearing horse = same parts, barrel pitched 35–45°, forelegs folded |
| winged figure | add two flat swept triangles (thickness 0.02 h) from the shoulder blades, span 1.2 h |
| eagle, double-headed | flat silhouette extruded 0.05 m is acceptable above 3 m from the eye |
| bas-relief | normal-mapped or 2–5 cm extruded silhouettes on a plane; give it the bronze or stone colour of the monument, never a photo |

Keep sculpture darker than the wall behind it (bronze) or lighter (white stone statues on yellow buildings); that
contrast is visible from 300 m, the modelling is not.

## 2. The skyline: what must exist in the far LOD

The centre was limited by law to the height of the Winter Palace cornice (11 sazhens = 23.47 m [S:W]); only
churches, spires and a few towers rise above the flat roofline. That flat line punctured by gold is the city's
signature from the air and from the Neva. These verticals must be present, at their true heights, in the far LOD.

| object | top, m | what is seen from afar | mark |
|---|---|---|---|
| Lakhta Center (outside the bbox, 59.9871 N 30.1777 E, 9 km WNW of Palace Bridge) | 462 | a twisted glass needle on the horizon down the Bolshaya Neva; a billboard or far mesh is enough | [K] |
| TV tower (59.97654, 30.32094) | 326 (316 when built in 1962) | open steel lattice, tapering, red-and-white top third | [K], position [M] |
| Peter and Paul Cathedral | 122.5 | thin gold spire, the tallest thing in the old city | [S:W] |
| St Isaac's Cathedral | 101.5 | large gold dome on a colonnaded drum | [S:W] |
| Smolny Cathedral | 93.7 | blue-and-white cluster of five grey domes | [S:W] |
| Savior on Blood | 81 | multicoloured onion domes | [S:W] |
| Trinity (Izmailovsky) Cathedral | 80 | big dark-blue dome with stars, four smaller | [S:W] |
| Admiralty | 72 | gold spire with a ship | [S:W] |
| Kazan Cathedral | 71.5 | slender grey-green dome | [S:Q] |
| St Michael's Castle | 64 | thin gold spire over an orange block | [S:W] |
| Prince Vladimir Cathedral bell tower | 57 | yellow tower, dark domes, seen from the Neva towards the Petrograd Side | [K] |
| Nikolsky bell tower / cathedral | 54 / 52 | gold spire and five gold domes on light blue | see §3.20 |
| Mosque minarets / dome | 48 / 39 | two grey minarets with blue tops, blue ribbed dome | [S:W] |
| Alexander Column | 47.5 | red granite shaft with a dark angel | [S:W] |
| City Duma tower | 47 | red tower with a clock on Nevsky | [K] |
| Singer House globe | 40.5 | glass tower on Nevsky (47 until 2026-12-28: measured against the globe of 2.8 m, §3.9) | [E] |
| Bolsheokhtinsky Bridge towers | 36 above the water | two granite towers between steel arches | [S:B] |
| Obelisk on Vosstaniya Square | 36 | granite needle with a gold star | [S:O] |
| Rostral Columns | 32 | two red columns | [S:W] |
| Narva Gate | 30 | green triumphal arch with a six-horse chariot | [S:O] |

---

## 3. The 27 landmarks of `city.json`

Each dossier has the same sections: facts · position · dimensions · parts from the ground up · materials ·
sculpture and inscriptions · surroundings · **must get right** · shortcuts.

### 3.1 `winter-palace` — Зимний дворец

**Facts.** 1754–1762, Bartolomeo Francesco Rastrelli, Elizabethan Baroque. The imperial residence, since 1917 the
main building of the Hermitage museum.

**Position.** centre [M] 59.94044, 30.31388 · osm `-69424` · long axis 54°. Fills the block between the Neva
(Palace Embankment) and Palace Square.

| dimension | value | mark |
|---|---|---|
| "north" (Neva) facade length | 210 m | [S:W] |
| "west" (Admiralty-side) facade length | 175 m | [S:W] |
| outline bounding box | 225 × 182 m | [M] |
| height | 23.5 m (top of the balustrade) | [S:W] |
| storeys | 3 + semi-basement | [S:W] |
| rooms / windows / staircases | 1084 / 1476 / 117 | [S:W] |
| statues and vases on the roof | 176 | [S:Q] |
| inner (Great) courtyard | ≈ 100 × 70 m | [E] |
| window-axis spacing | ≈ 4.2 m → about 50 axes on the Neva side, 41 on the short sides | [E] |

**Plan.** A closed rectangle around one large courtyard, with a square risalit (projecting block) at each of the
four corners.

| facade | faces | composition |
|---|---|---|
| "north" (Neva) | 324° | the calmest: three shallow risalits, the two at the ends ≈ 37 m wide, the centre ≈ 60 m wide; the centre has the three-arch Jordan entrance with a sloped carriage ramp |
| "south" (Palace Square) | 144° | the showpiece: centre risalit ≈ 45 m wide pierced by **three gate arches** (each ≈ 4.5 m wide, 7 m high [E]) into the courtyard; end risalits project ≈ 10 m |
| "west" (Admiralty) | 234° | a U: two wings project ≈ 30 m and enclose a small garden (≈ 70 × 30 m [E]) with a round fountain; the garden fence is gone, only a low granite kerb remains |
| "east" | 54° | mostly hidden: joined to the Small Hermitage by a covered bridge at first-floor level |

**Parts from the ground up** (levels [E], total [S:W]).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | plinth | 0–1.2 | grey stone |
| 2 | ground floor | 1.2–7.6 | walls banded with horizontal rustication; windows 1.6 × 3.0 m with segmental tops and a lion mask or head on the keystone |
| 3 | lower order | 1.2–9.2 | white **Ionic** columns, D 0.7 m, H ≈ 6.4 m, on pedestals; own entablature 7.6–9.2 |
| 4 | first floor (state rooms) | 9.2–15.8 | tall round-headed windows 1.7 × 4.6 m, heavy white surrounds with cartouches and cherub heads |
| 5 | second floor | 15.8–19.6 | smaller windows 1.6 × 2.6 m with curved heads |
| 6 | upper order | 9.2–19.6 | white **Composite** columns, D 1.0 m, H ≈ 10.4 m, uniting floors 4 and 5 |
| 7 | main entablature | 19.6–22.3 | white, projecting 1.0 m, broken forward in steps over every column or cluster |
| 8 | balustrade | 22.3–23.5 | white; a pedestal over every column axis |
| 9 | roof sculpture | 23.5–27 | statues ≈ 3.3 m and vases ≈ 2.5 m alternating on the pedestals, more statues on the risalits |
| 10 | roof | behind the balustrade | low-pitched sheet metal, dozens of white rendered chimney stacks 2 m high |
| 11 | church dome | top ≈ 38 m [E] | a small **gilded onion dome** on an octagonal drum (diameter ≈ 8 m) over the Great Church, at the "south-east" part, the only thing that breaks the roofline; a tiny gilded belfry cupola stands near it |

**The roof line, from photographs** (`winter-palace/plan.js`, `gables.js`, scripts/monuments/roof/winter.js). It is not one line of balustrade:
- **Pediments** cut into it, a cartouche in each: wide low **arched** ones with two reclining women on the corner blocks and in the middle of the
  long sides of the court; small ones where the cornice itself rises in an arch over one window (beside the gates), a trophy of arms on either side; triangular
  ones over the entrances of the Neva side, the widest in its middle filled with gilded arms. Over the three gate arches a triangle **with the clock** on
  a low attic, on its ridge a green pedestal with a crown, behind it the mast with the flag.
- On the pedestals **urns with two faces under the handles** and a flame or flowers on top, seated and standing figures in turn, never the same neighbours.
- A small octagonal **telegraph tower** with a gilded eagle stands on the roof of the Admiralty side.
- Chimney stacks behind the balustrade, wide and narrow in uneven groups: **green walls**, white corners and a white cornice, a lid of green iron on legs.

**The windows by day, from photographs** (`src/world/landmark/glazing.js`, use `palace`). Never black: the upper glass mirrors the sky,
a dull blue-grey at about a fifth of its light. Behind most of the tall first-floor windows hang **white festoon blinds**, gathered on
cords, let down to the sill or to half, whole rows alike, about half as bright as the white trim beside them; on the ground floor many are lowered
to the lower panes, with a scalloped edge over a dark room; the second floor is mostly bare glass. Frames cream white, each window
**two leaves under one transom** at about 0.7 of its height, great panes without small bars.

Column rule: a column between every pair of windows on the risalits, a pilaster or column on every second pier on
the recessed walls, and **clusters of two or three columns at every corner** (the palace has 29 corners counting
the risalits [S:W]). Upper and lower columns stand exactly above each other.

**Materials.**

| surface | hex | note |
|---|---|---|
| wall | `#9CC4B4` | pale sea-green; the present scheme dates from after the war [S:Q] |
| columns, cornices, window surrounds, balustrade | `#F4F1E8` | white |
| capitals, masks, cartouches, shells | `#C2A15A` | painted "golden ochre" [S:Q], not gilded |
| roof statues and vases | `#35342F` | hammered copper, near black |
| roof statues and vases, photographs of 2019–2024 | `#66756A` … `#8E998B` | the copper was cleaned to its patina in 1976 [S:W]; neighbours differ in tone, pale grey-green beside dark blue-green with black streaks; built so |
| roof | `#6B8076` | green-grey today; red oxide `#7A4034` for most of its history [S:Q]. Barely visible from the ground |
| gates | `#1C1E1F` + gilding | wrought iron of the 1880s, double-headed eagles and monograms picked out in gold |

**Surroundings.** Palace Square to the "south": about 5.4 ha [K], paved with dark grey setts crossed by a grid of
paler granite bands [E], no kerbs, no trees, the Alexander Column at its centre. Palace Embankment on the Neva side:
granite parapet 1.0 m, road, pavement. Carriages wait on the square. Lamps on the square: tall cast-iron posts with
clusters of lanterns.

**Must get right.**
1. The three-colour scheme: green wall, white order, ochre ornament.
2. Two tiers of white columns marching along a very long, low block (ratio 9 : 1), bunching at the corners.
3. The roofline bristling with about 176 dark statues and vases against the sky.
4. The three iron gates in the centre of the square side.

**Shortcuts.** One facade bay (4.2 m) modelled well and instanced ~190 times is the whole building. Statues can be
three or four variants instanced. Do not flatten the columns into a texture: they are fully round and cast shadows.

---

### 3.2 `alexander-column` — Александровская колонна

**Facts.** 1830–1834, Auguste Montferrand; angel by Boris Orlovsky. Monument to the victory over Napoleon, named for
Alexander I. The shaft is one piece of granite and stands by its own weight, with no fixing [K].

**Position.** 59.93903, 30.31577 (the city origin), centre of Palace Square. Pedestal faces are parallel to the
Winter Palace: they face 324° (palace), 144° (arch), 54°, 234°.

| part, bottom to top | size | mark |
|---|---|---|
| total height | 47.5 m | [S:W] |
| stepped granite base (3 steps) | ≈ 1.6 m high, lowest step ≈ 10 × 10 m | [E] |
| granite block, two courses | 1.6–3.1 m | [E], measured on a photograph against the reliefs |
| bronze pedestal | 6.3 × 6.3 m in plan [S:W]; plain block 3.1–4.0 m, base moulding to 4.4, die with the reliefs to 7.5, cornice to 8.1, attic to 9.4 | [E], measured on a photograph against the reliefs |
| bronze reliefs on the pedestal | four panels, each 5.24 × 3.1 m | [S:W] |
| bronze base ring (torus wrapped in a laurel wreath) | ≈ 1.4 m high | [E] |
| everything below the shaft | ≈ 10 m | [S:W] |
| **shaft** (monolith, smooth, no flutes) | 25.6 m high, diameter 3.66 m at the foot → 3.15–3.19 m at the top; 612 t | [S:W] |
| bronze Doric capital + square abacus | ≈ 2.6 m, abacus ≈ 5.2 m wide | [E] |
| bronze cylinder with hemispherical top | ≈ 3 m high, diameter ≈ 2.5 m | [E] |
| angel | 4.26 m | [S:W] |
| cross | 6.4 m, taller than the angel | [S:W] |
| everything above the shaft | ≈ 12 m | [S:W] |

**The angel.** Stands on the hemisphere, body upright, head bowed. Left hand holds a tall four-pointed Latin cross
planted like a staff; right arm raised with the index finger to the sky; a serpent is crushed under the cross.
Two folded wings behind. The face is said to be Alexander I's. Faces the Winter Palace (324°) [K, not verified].

**The pedestal.** Only the steps and the low block on them are red granite. Everything from there to the foot of the shaft is
clad in the same brown bronze as the reliefs (four photographs, three sides): a plain block, a base moulding of
standing leaves between rows of beads, the die, a cornice of leaves and eggs, the attic, the ring. The reliefs fill their
fields from edge to edge in high relief, with hardly any ground to be seen. The palace side (324°) has two winged women holding a tablet
with the inscription

> АЛЕКСАНДРУ I-му БЛАГОДАРНАЯ РОССIЯ [S:W]

above old Russian armour and two reclining river gods (Vistula and Neman). The other three sides carry pairs of
allegories (Wisdom and Abundance, Justice and Mercy, Peace and Victory, the last with the years 1812 1813 1814 on a
shield) [S:W]. On the attic of the arch side the All-Seeing Eye in a wreath of oak. Bronze double-headed eagles sit on the four upper corners holding oak garlands that swag along the
cornice.

**Fence.** 16.5 × 16.5 m, 1.5 m high [S:W], recreated in 2004. Spear-shaped pickets with flag-staffs between,
136 small double-headed eagles on top, and 12 captured cannon barrels standing upright as posts: one at each
corner and two flanking a double gate in the middle of each side, each cannon topped by a three-headed eagle
[S:W]. Black with gilded eagles. Outside the four corners: four cast-iron candelabra with lanterns (1876) [S:W].

**Materials.** Shaft `#8E4A45` polished (visible reflection of the sky), steps and block the same granite unpolished
`#A0685E`; the bronze of the pedestal, its reliefs, eagles and garlands `#7A7166`–`#8A7F70`, waxed brown and dark in the folds without
verdigris (three photographs under a white sky measure 75–90 of 255 on the reliefs) [E]; the bronze above the shaft `#3B3A33`.

**Must get right.** (1) Smooth tapering dark-red shaft, not fluted, not grey. (2) The angel with a cross taller
than itself. (3) It stands exactly on the axis palace gate – column – arch. (4) The square bronze-clad pedestal
with eagles at the corners.

---

### 3.3 `general-staff` — Здание Главного штаба и арка

**Facts.** 1819–1829, Carlo Rossi, Empire (late classicism). Two office blocks for the General Staff ("west" wing)
and the ministries of foreign affairs and finance ("east" wing, now part of the Hermitage), joined by a triumphal
arch for the war of 1812. Chariot by Stepan Pimenov and Vasily Demut-Malinovsky.

**Position.** Arch: 59.93807, 30.31729 [M]. Wings: osm `-1453436` (west, outline 138 × 114 m) and `309796655`
(east, 253 × 111 m) [M]. Take the plan from these outlines; the rule below is only for understanding it.

| dimension | value | mark |
|---|---|---|
| total length of the facade on the square | 580 m | [K] |
| shape | concave arc ≈ 290 m long, radius ≈ 150 m centred near the Alexander Column, continued by straight ends | [E] |
| arch: height without sculpture / total width / clear span | 28 / 28 / 17 m | [S:W] |
| top of the chariot | 36 m | [S:W] |
| chariot group | ≈ 10 m high, ≈ 15 m wide | [K] |
| storeys | 4 | [S:O] |
| main cornice | ≈ 21 m | [E] |

**Wall, from the ground up** [E for levels].

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | granite plinth | 0–0.8 | |
| 2 | two lower floors | 0.8–9.0 | one rusticated base: rectangular windows 1.5 × 2.6 m, then 1.5 × 2.0 m; no ornament |
| 3 | third floor (main) | 9.0–15.0 | windows 1.5 × 3.2 m under flat cornices on brackets |
| 4 | fourth floor | 15.0–18.5 | nearly square windows 1.5 × 1.7 m |
| 5 | Corinthian order | 9.0–18.5 | only on the porticos and at the arch: columns D 0.95 m, H 9.5 m, white, standing on the rusticated base |
| 6 | entablature + parapet | 18.5–22 | white frieze with wreaths; plain parapet |

Two porticos of 12 three-quarter Corinthian columns [E for the count], one in the middle of each half of the arc.
Everything else is flat yellow wall with white window trim: the building is deliberately a backdrop.

**The windows by day, from photographs** (`glazing.js`, use `state`, also of the Admiralty): two thirds stand behind plain pale grey-green **roller
blinds**, most of them right down, whole rows alike, in shade nearly as bright as the yellow wall; some half up, the rest dark rooms that mirror the square.

**The arch.** Really two arches in line with an open court between: the first on the square (axis 144°), the
second about 30 m behind it and turned ≈ 25° to follow Bolshaya Morskaya Street as it bends towards Nevsky [E for
the numbers; the turn itself is the famous trick]. Looking from Bolshaya Morskaya through both arches you see the
Alexander Column framed with the palace behind.

- Levels [E, measured on a frontal photograph with a calibrated camera, ±0.3 m]: granite to 2.85 m (left brown, right grey), a
  white course, smooth yellow wall, a white socle with a Greek key to 10.05 m, columns 10.4 m high on it, entablature
  20.45–23.5 m straight across on them with white arms in the frieze, attic to 27 m, the block of the chariot to 28.6 m.
- Piers [S: photos]. Before each pier a **great trophy of arms in copper** on a pedestal of red granite and copper; over
  the key a pair of white Corinthian columns and between them, on a pedestal, a copper **warrior** 4 m high: a young one with
  his hand on the rim of the shield on the left, an old bearded one with a wreath on the right; under the capitals a
  hanging trophy.
- Spandrels: two flying winged Glories holding wreaths, a globe at their feet. Attic: a copper frieze of eleven laurel wreaths
  between fluted uprights [S: photos].
- Vault: ≈ 17 m wide, ≈ 19 m to the crown [E, same photograph]; three rows of nineteen white coffers with ochre sides and a copper rosette in each,
  and along both edges a continuous band of arms in copper with a double eagle at the crown. In each wall of the
  passage a trophy stands in a square niche [S: photos].
- The court and the second arch [E, same photographs; plan M]: both arches carry a white entablature over the court, its ochre frieze
  with white shields on crossed spears every 4.3 m; in the corners over each arch a **leaning trophy** in copper (draped
  cuirass, open helmet, shields, eagle standard, oak twigs) 4.3 m high. The second arch: crown 17.4 m, two bands of copper arms
  with a row of ochre coffers between over the court, one band over the street, whose face is turned by 37°; between them a plain
  ochre vault that bends with the street and walls without upper windows. A black two-faced **street clock** on an iron console
  hangs on the left jamb of the street face, its dial ≈ 1.8 m across, at the height of the key.
- **Chariot of Glory** on top: six horses abreast fanning outwards, the outer two led by foot soldiers in Roman
  armour with spears; in the chariot a winged Victory standing upright, a laurel wreath held out in the right hand,
  a standard with the double-headed eagle in the left, her wings folded down behind her to the rim of a drum-shaped
  car. Horses heavy, manes cropped, one foreleg lifted; the heads of the inner pair turn from the pole [S: photos]. Hammered copper sheet on an iron frame with a dark
  green-brown patina `#838462` [E, by the shade of the photographs against the yellow wall] (dull patina: as near-black metal, and
  still at `#555843`, it read as a black cut-out, for the front looks north).
  It faces the Winter Palace (324°).

**Materials.** Wall `#E8D08C`, columns and trim `#F1EDE2`, plinth granite `#A8938B`, roof `#6E7478`; the east wing's
courtyards are roofed in glass (visible from the air).

**Must get right.** (1) The curve: the wall bends around the square. (2) The huge arch with the dark six-horse
chariot against the sky. (3) The view through the arch to the column. (4) Yellow and white, in contrast to the green
palace opposite.

---

### 3.4 `isaac` — Исаакиевский собор

**Facts.** 1818–1858, Auguste Montferrand, late classicism. The largest church in the city, now a museum; the
colonnade around the drum is a public viewing platform at 43 m [S:W].

**Position.** centre [M] 59.93409, 30.30614 · osm `-3229838` · the altar end points to 54°, the west door to 234°.
The two big porticos face 324° ("north", towards the Bronze Horseman and the Neva) and 144° ("south", St Isaac's
Square).

| dimension | value | mark |
|---|---|---|
| height to the top of the cross | 101.5 m | [S:W] |
| length with porticos ("north"–"south") | 111.3 m | [S:W] |
| width ("east"–"west") | 97.6 m | [S:W] |
| walls only (OSM outline) | 94 × 81 m | [M] |
| outer / inner diameter of the dome | 25.8 / 21.8 m | [S:W] |
| columns, all monoliths | 112 in total | [S:W] |
| portico columns | 48; 17 m high, D 1.8–1.85 m, 114 t each | [S:W] |
| drum columns | 24; 14 m high, up to 67 t; the colonnade floor is at 43 m | [S:W] |
| other columns | 32 on the four bell towers (8 each) and 8 on the lantern | [K] |
| marble cladding thickness | 0.4–0.5 m outside | [S:W] |

**Plan.** A rectangle 94 × 81 m with a square block at each corner. On the two long sides a deep portico modelled on
the Pantheon projects ≈ 15 m: **16 columns in three rows (8 in front, 4 + 4 behind)**. On the two short sides a
shallow portico of **8 columns in one row** [S:W for rows and totals]. Column axis spacing ≈ 4.6 m [E], so a portico
front is ≈ 34 m wide.

**Parts from the ground up** (levels [E] except where marked).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | granite stylobate | 0–2.2 | steps of red granite the full width of each portico |
| 2 | portico columns | 2.2–19.2 | **polished dark-red granite**, smooth, bronze Attic bases and bronze Corinthian capitals |
| 3 | entablature | 19.2–23.4 | grey marble; the frieze carries the inscription in gilded bronze letters ≈ 0.6 m high |
| 4 | pediments | 23.4–28.5 | bronze high reliefs fill the triangle; a statue on the apex and one on each lower corner |
| 5 | walls | 2.2–23.4 | grey marble slabs; one row of huge round-headed windows ≈ 4 × 9 m with pediments on brackets; three bronze doors ≈ 5 × 9 m with relief panels (in the "north", "south" and west porticos) |
| 6 | attic of the main block | 23.4–28 | plain; on each of the four corners a group of **kneeling angels holding a torch** (bronze, ≈ 6 m), and under it on the main cornice, before the attic, **two standing angels** (photographs; eight in all) |
| 7 | four bell towers | 28–52 | one over each corner block: a square pavilion ≈ 10 m, open round arch on each face flanked by granite columns under a pediment, small **gilded dome** ≈ 8 m in diameter with a cross |
| 8 | drum base | 31–43 | plain cylinder, grey marble |
| 9 | drum colonnade | 43–57 [S:W for 43 and 14 m] | ring of 24 red granite Corinthian columns, ring diameter ≈ 31 m; behind them the drum wall with 12 tall windows |
| 10 | entablature and balustrade | 57–61 | **24 bronze angels** ≈ 3.5 m tall stand on the balustrade, one over each column |
| 11 | upper drum | 61–68 | pilasters, small windows |
| 12 | **dome** | 68–86 | slightly pointed hemisphere, diameter 25.8 m, sheathed in gilded copper with visible vertical ribs |
| 13 | lantern | 86–96 | octagonal, 8 small columns, own gilded cupola |
| 14 | cross | 96–101.5 | gilded |

**Sculpture and inscriptions** (all bronze, dark, never gilded).

| side | faces | pediment relief | statues (apex / corners) | frieze inscription |
|---|---|---|---|---|
| "north" | 324° | Resurrection of Christ (Lemaire) | John / Peter, Paul | «Господи, силою Твоею возвеселится царь» |
| "south" | 144° | Adoration of the Magi (Vitali) | Matthew / Andrew, Philip | «Храмъ мой храмъ молитвы наречется» |
| west | 234° | St Isaac blesses Emperor Theodosius (Vitali); Montferrand himself reclines in the left corner holding a model of the cathedral | Mark / Thomas, Bartholomew | «Царю царствующихъ» |
| east | 54° | St Isaac stops Emperor Valens (Lemaire) | Luke / James, Simon | «На Тя, Господи, уповахомъ, да не постыдимся во вѣки» |

The four texts and the statue programme are [K]: I did not re-read them today. Check before engraving them on a
frieze the player can read.

**The bronze, from photographs** (scripts/monuments/roof/isaac.js, pediments.js, door.js).

- The pediments rise ≈ 3 in 10: **6 m** between the tips of the cornice, not 4.6 as the level above suggests [E, frontal photograph]. On the ridge a
  tall marble block carries the evangelist, ≈ 4 m with him seated.
- Statues in the open are **dark brown-black bronze**; mint green comes in runs and on what faces the sky, about a third to a half of the surface, never an
  even coat. The reliefs under the cornice stay **dark brown-grey**, green only on what the rain reaches. The capitals and bases are a **dark green-grey**
  in which the leaves can still be read, not black.
- Wings: rows of long feathers one over another, the tips free at the edge; those of the kneeling angels raised in an arch, those of the standing ones closed.
- The eight angels under the lamps stand with their wings closed; one holds the crown of thorns and a palm, the other an open book.
- The frieze of the whole building between the bronze letters is **red granite**, a dark band under the grey cornice.
- Matthew: old, bald, the stylus at his chin, an open tablet on his knee; a tall angel behind his right shoulder points up. John: young, right arm
  thrown up, the eagle on a block at his right hand looks up at him, a scroll on his knee.
- South relief, left to right: a bare youth lies in the corner, a kneeling servant with a jar, a page, a crowned king who bows with a covered vessel, a
  second king on his knees in a long mantle, the Virgin on a high seat with the Child, bald Joseph leaning on a block, the third king on his face, a
  woman with folded hands, a shepherd with his boy, a bowed man.
- The lamps: two angels kneel to each side of a fluted torch on a plinth cut to the corner of the attic, wings raised behind them.

**Materials.** Wall marble `#9A9C98` (it has darkened; it is *not* white), columns `#8E4A45` polished, bronze
`#3B3A33`, dome and small domes gilded, main roofs `#6B7570`.

**Surroundings.** St Isaac's Square to the "south" (Nicholas I monument on the axis, Mariinsky Palace closing the
view, Astoria hotel on the east side); Alexander Garden and Senate Square to the "north"; the Manege to the west.
The cathedral stands free on a paved island ringed by a low granite kerb and tall cast-iron lamp posts with four
lanterns each.

**Must get right.**
1. The gold dome on a ring of 24 red columns, with four small gold domes around it.
2. Red polished granite columns against grey marble: two colours, not one.
3. Four porticos with dark bronze pediments; the long sides have the deep ones.
4. Bulk: it is a mountain, three times the height of every house around it.

**Shortcuts.** Columns: one mesh, 104 instances at three sizes. Angels on the drum: one mesh × 24. The dome needs
an environment reflection or it will look like yellow plastic.

---

### 3.5 `admiralty` — Адмиралтейство

**Facts.** 1806–1823, Andreyan Zakharov, Empire; rebuilt from the shipyard founded by Peter I in 1704. Naval
headquarters. Three avenues (Nevsky, Gorokhovaya, Voznesensky) are aimed at its spire: the "trident" on which the
whole centre is planned.

**Position.** tower: 59.9375, 30.3086 · centre of the outline [M] 59.93800, 30.30781 · osm `-2612859` · long axis
53°. The main facade faces 143° (Alexander Garden); the open side of the U faces the Neva (323°).

| dimension | value | mark |
|---|---|---|
| main facade length | 407 m | [S:W] |
| side facades | 163 m [K]; the Wikipedia article says 140 m [S:W]; outline 415 × 176 m [M] | |
| tower height | 72 m, of which the spire is 23 m | [S:W] |
| weathervane ship (the 1886 one, now in a museum) | 1.92 m long, 1.58 m high, 65 kg | [S:W] |
| height of the wings to the cornice | ≈ 17 m, 3 storeys | [E] |
| tower base (the cube with the arch) | 30.2 × 23.7 m | [M] |

**Plan.** A U of two parallel ranges: the outer range is the famous one; the inner space towards the Neva was
filled in the 1870s–1880s with ordinary apartment houses and a theatre, so from the river only the two end
pavilions of the Admiralty are seen.

**Main facade, symmetrical about the tower.** Each half has three porticos of white **Doric** columns two storeys
high (H ≈ 10.5 m, D ≈ 1.3 m [E]) with pediments: six columns – twelve columns – six columns. Each side facade (to
Palace Square, 53°, and to Senate Square, 233°) has the same three. Between porticos: flat yellow wall, ground
floor rusticated, windows with white flat cornices and keystone masks of Neptune, tritons and nymphs [S:W], a white
frieze under the cornice.

**The tower, from the ground up** (total [S:W]; levels measured on one photograph of the whole front taken on the axis from the fountain, the
camera 128 m away, its scale the 30.2 m of the cube in the outline, heights drawn to the known 72 m; ± 3 %; `admiralty/tower.js`).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | cube with the arch, 30.2 × 23.7 m | 0–16.8 | yellow; smooth above the string course at 5.0 m, blocks with white joints below it; passage ≈ 6 m wide, 8 m high, in a niche under a ring of wedge stones 12.7 m across (see "The gate"). On granite pedestals 5.0 m tall beside the arch: two groups of **three sea nymphs carrying a huge sphere** (earth, sky). Above the arch: two flying Glories with crossed banners between them. A Doric frieze, white on yellow |
| 2 | attic, almost as wide as the cube | 16.8–20.7 | a framed white panel of high relief ≈ 23 m wide (three quarters of the front), "Establishment of the fleet in Russia" (Neptune hands Peter the trident) [S:W]. On the four corners **of the attic** (not of the colonnade): seated warriors Achilles, Ajax, Pyrrhus, Alexander the Great [S:W], on slabs of lead |
| 3 | plain yellow block, 14.8 m square | 20.7–23.9 | carries the colonnade |
| 4 | colonnade | 23.9–31.7 | square ring of **28 white Ionic columns** (8 per side counting corners) [S:W], columns 6.1 m, entablature 1.7 m, 13.4 m between the axes of the corner columns, around a yellow core |
| 5 | statues | 32.9–35.3 | **28 statues**, one over each column on blocks of a parapet: four seasons, four winds, four elements, Isis, Urania, each repeated twice [S:W]. White, ≈ 2.35 m |
| 6 | drum | to 36.8 | a square with its corners cut off: four wide faces, four narrow; yellow, with a white cornice. Not a clock storey |
| 7 | **dome** | 36.8–40.3 | gilded, eight-sided like the drum, low and swelling; **the clocks are round dormers in its four wide faces** |
| 8 | lantern | 40.3–44.7 | a balcony with an iron railing on a gilded cornice, on it a round grey lantern with eight tall windows |
| 9 | **spire** | 44.7–72 | smooth gilded needle that flares at its foot; near the top a ball and a crown, then the **ship**: a three-masted vessel in full sail, a flat gilded weathervane ≈ 1.9 m long |

**The sculpture of the tower, from photographs** (scripts/monuments/roof/admiralty.js). A hero: young, seated on a rock, an Attic helmet with a crest
like a fan, the cloak pinned on the right shoulder and falling behind to the rock, one hand on a tall curved shield, a sword across the lap. A Glory
over the arch: she flies with her breast to the viewer, blows a long straight trumpet to the middle, lifts a wreath in the other hand, the mantle in a
thick roll round her hips, bare legs crossed at the shin; wings raised in an arch with rows of long feathers. Between the two **a pair of banners on crossed
staffs** hangs over the keystone, their cloth in deep folds down to the ring. Of the 28: a girl with an urn under a cloth, Bacchus drinking from a cup, a woman with a
torch held high, a hooded old man hugging himself (winter), a veiled woman with a jar on her shoulder; stout figures, bright white.

**The gate, from photographs** (`admiralty/gate.js`; measured on the same view of the whole front from the fountain as the levels above; ± 3 %. An earlier reading, scaled by the
nymphs, had everything here a tenth smaller and the string course at 7.2 m: wrong). The arch is a wide shallow niche: outside a ring of yellow wedge stones between white joints (radii 4.6 and 6.3 m), a lip of brown
sheet metal over it, a white keystone in three faces; in the back wall of the niche, 0.75 m behind, the passage (radius 3.0 m) with a vault of octagonal
coffers, a rosette in each, and tall gates of iron bars folded back against its walls (their place in the passage [E]). Between passage and ring a band of **white trophies**: in the middle the two-headed eagle with three crowns, sceptre, orb and the crosses of
St Andrew, flags with deep folds on both sides, guns, helmets, drums, a scaly fish tail rolled up like a horn on the left half, at the foot an oval
shield with a face in rays on the left and an octagonal one on the right. On the piers below the string course (5.0 m) stand **fasces with an axe** between
two laurel boughs under crossed ribbons. High over each group a sunk panel: three wreaths, two torches. Frieze: triglyphs, metopes with helmets,
shields, anchors and crossed swords; a big flat block under the cornice over every triglyph.
The groups are ≈ 5.3 m tall (women 3.7 m, sphere ≈ 2.15 m across), 9.35 m from the axis, both turned alike: the first woman steps to the garden, both arms up,
a mantle falling from her right shoulder to the slab; the second, on her right, leans back against the sphere, her skirt tight round the hips; the third
bows her head under it. The sphere has a double ring across and square mending plates; **the women of the two groups are alike, only the sphere is turned**: seen from the front the
ring falls to the right on the left group and rises to the right on the right one. Pale slab, then grey-pink granite: a plain block course, a
cornice on a hollow, a die of large blocks, a low plinth; the back stands in the wall.

**Neva side.** Two identical pavilions on the embankment, each a cube with a large arch (the canals to the old
shipyard passed under them), a relief of flying Glories, and a flagpole on the roof with sculpted dolphins at its
foot [S:W].

**Materials.** Wall `#E6C25E`, columns and all sculpture `#F1EDE2` (the statues are Pudost stone and plaster kept
white), spire and dome gilded, roof `#6B7570`.

**Surroundings.** Alexander Garden along the whole main facade: old lindens and oaks, a round fountain ≈ 30 m
across on the tower axis, busts of Gogol, Lermontov, Glinka, Zhukovsky around it, cast-iron fence on a granite
plinth. Two porphyry vases stand on the embankment by the "east" pavilion (59.93758, 30.30351 and 59.93744,
30.30312 [M]).

**Must get right.** (1) The gold needle with the little ship, visible from the far end of Nevsky. (2) The stepped
tower: yellow cube with arch, white colonnade with statues, dome, spire. (3) A facade so long it cannot be seen at
once, yellow with white Doric porticos. (4) The nymphs with spheres at the gate.

---

### 3.6 `bronze-horseman` — Медный всадник

**Facts.** 1768–1782, Étienne Maurice Falconet; head by Marie-Anne Collot, serpent by Fyodor Gordeev. Monument to
Peter I ordered by Catherine II; the name comes from Pushkin's poem.

**Position.** 59.93641, 30.30218 [M] · centre of Senate Square, on a round lawn. The horse faces the Neva: 324°.

| dimension | value | mark |
|---|---|---|
| total height | 10.4 m | [S:W], [S:O] |
| statue | 5.35 m | [K] |
| pedestal (the "Thunder Stone") | 5.1 m high at the front, ≈ 14 m long, ≈ 6 m wide at the base | [K] |
| the stone before cutting | about 1,500–1,600 t, moved 7,855 m overland then by barge | [S:W], [S:Q] |

**Pedestal.** One grey-pink granite boulder (with pieces added front and back), shaped as a **breaking wave or
cliff**: a ramp that starts ≈ 1.5 m high at the back (144° end), rises in a steady slope of about 20° and ends in a
crest ≈ 5 m high that overhangs slightly at the front. Sides near-vertical, roughly dressed, with a smooth band for
the inscriptions. Build it as a wedge with a rounded, slightly undercut nose, then roughen.

Inscriptions, bronze letters, one line of large capitals with the smaller words below:

| side | faces | text |
|---|---|---|
| towards the Senate | 234° | PETRO primo CATHARINA secunda MDCCLXXXII |
| towards the Admiralty | 54° | ПЕТРУ перьвому ЕКАТЕРИНА вторая лѣта 1782 |

Texts [S:W], sides [S: Commons photographs: the Latin text on the horse's left, the Russian one on its right with the
Senate behind it]. The letters stand on the granite itself, no slab: PETRO 0.92 m wide and 0.23 m tall, the small
words two thirds of that [measured on a side photograph].

**What the photographs show (wave 4).** The stone is a wave with a **square nose**: a flat face 1.7 m wide and 1.3 m high
over one deep smooth hollow, calm planes that meet in long sharp ridges, upright flutes only at the foot. On the
Senate side a smooth triangle leans under the letters; on the Admiralty side the plane of the letters breaks off along
one long diagonal over a hollow. The block in front and the slab behind are separate stones with thin dark joints. The
group: trunk pitched ≈ 28°, not 40°; the horse stands on both folded hind legs, the off one on the serpent, whose head
comes out on the Admiralty side; the tail ends on the serpent's back. Peter wears a long-sleeved shirt, a tunic with
an embroidered hem, a mantle over the left shoulder whose end lies folded down his back; sandals, a short sword, a
bearskin with paws for a saddle, a bridle and one pair of reins.

**The statue, from primitives.**
- Horse rearing at the top of the ramp: barrel pitched up ≈ 40°, both hind legs bent and planted, forelegs raised
  and folded, neck arched, head turned a little to its left. The long tail sweeps down and touches the rock: it and
  the hind hooves are the three supports.
- A **serpent** ≈ 3 m long lies writhing under the right hind hoof and the tail.
- Rider: sits upright (not leaning with the horse), bareheaded with a laurel wreath, in a loose tunic and a cloak
  falling in folds over the horse's back. **Right arm stretched out forward and a little to the right, hand open,
  palm down.** Left hand holds the reins at the waist. A short sword on the left hip. He sits on a bearskin, no
  saddle, no stirrups.
- Scale: horse ≈ 1.6× life size (withers ≈ 2.6 m).

**Materials.** Bronze `#3F4A40` with greener streaks `#4F6F62`; stone `#8E8782`.

**Surroundings.** Lawn with a low flower border, a granite kerb, no fence (removed in 1903). To the west the
Senate and Synod (yellow, with an arch), to the east the Admiralty, behind (144°) Alexander Garden with St Isaac's
dome above the trees, in front the embankment and the Neva. Newly-weds come here; carriages stop here.

**Must get right.** (1) The wave-shaped rock: without it the statue is any equestrian statue. (2) The rearing horse
on two legs and a tail. (3) The outstretched right arm. (4) It faces the river, with its back to St Isaac's.

---

### 3.7 `kazan` — Казанский собор

**Facts.** 1801–1811, Andrey Voronikhin, classicism (Empire). Cathedral of the city and memorial of the war of
1812: Kutuzov is buried inside. Paul I wanted it to recall St Peter's in Rome, hence the colonnade.

**Position.** centre [M] 59.93440, 30.32468 · osm `-11763697` · nave axis 107° (altar towards 107°, west door
towards 287°). **The colonnade is on the side, not the front**: it is attached to the north transept and faces
Nevsky Prospekt (17°).

| dimension | value | mark |
|---|---|---|
| height to the top of the cross | 71.5 m | [S:Q] |
| length (west door to apse) / width across the transepts | 72.5 / 56.7 m | [S:Q] |
| whole outline including the colonnade | 121 m along Nevsky × 115 m deep | [M] |
| colonnade | **96 Corinthian columns in 4 rows**, with a 6-column portico in the middle | [S:W] |
| colonnade column | ≈ 13 m high [K], D ≈ 1.45 m [E; 1.3 m before wave p2: on photographs the columns of the garden row stand 2.3 to 2.8 diameters apart], fluted, Pudost stone, on a dark cast-iron base | |
| dome diameter | 17.7 m | [S:W] |
| main cornice of the body | 22 m | [S:O] |

**Plan.** A Latin cross: long nave on the 107° axis, short transepts, a dome on a tall drum over the crossing.
From the end of the north transept the colonnade swings forward in two wings like open arms and ends in two square
gate pavilions on the Nevsky pavement line.

Colonnade geometry [E, fitted to the outline of OSM and, in wave p2, to photographs]: the four rows are concentric
round a centre 72.5 m in front of the dome axis, their axes at 44.0, 47.1, 50.2 and 53.3 m (3.1 m apart: about 2.1
diameters, as the views along the colonnade show; 3.6 m before wave p2), radial lines of columns every 5° from 24°
off the axis. The **wings do not end in separate pavilions**: the garden face of the arc runs on to 90° and then
straight to the square, and from about 67° the roof widens into a straight end piece 14.2 m wide and 28 m long
(the rectangle that the outline of OSM shows there). Its face on the square has two square piers with paired
fluted pilasters and a carved square between their capitals, a **tall square-headed opening** 6.4 m wide between
them (the full height of the order, not an arch) and a plain attic, narrower than the entablature, with a long
relief in a sunk frame (11.7 × 1.5 m, measured against the pilasters). The road passes at ground level through
that piece, beside the last columns of the arc; towards the canal (and towards Kazanskaya street on the west
wing) a straight row of columns stands between two piers. Sources: Shakko's photograph of the east attic, a view
from the canal (both Commons), views along the colonnade (PastVu). **Where each column of the last 25° stands is
an estimate**: no plan was found, and the model has 52 columns a wing and 24 in the portico, not the 96 of the
books (which may count the wings alone: 12 lines × 4 rows × 2). The reliefs: **"Moses brings water out of the
rock" (I. Martos) is on the east passage** [S: Shakko's photograph of it on Commons is titled so and shows the
balustrade of the colonnade to its right, i.e. the view from Nevsky at the east end], "The Brazen Serpent"
(I. Prokofiev) on the west one. The east one is a photo panel (docs/photos.md); no free photograph of the west one
was found: figures by code stand in.
A **south colonnade was planned and never
built**: the south side is plain.

**Parts from the ground up** (levels [E]).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | granite plinth and steps | 0–1.5 | grey granite (`#8F9195`): eight steps to the garden all along the arc, the floors of the colonnade and the porticos |
| 2 | colonnade | 1.5–14.5 | columns as above; flat coffered ceiling between the rows |
| 3 | colonnade entablature + balustrade | 14.5–18.5 | balustrade of stone balusters all along the top |
| 4 | body walls | 1.5–22 | faced with the same stone; pilasters matching the columns; two rows of windows; a relief frieze |
| 5 | three porticos | 1.5–22 | north (inside the colonnade), west (the real entrance) and south: six Corinthian columns and a pediment each. Pediments carry only a radiant "eye of Providence" in a triangle (gilded) |
| 6 | drum | 30.5–50.2 | on a plain round foot (30.5–38) the wall ≈ 19.4 m across with 16 tall square-headed windows with light bars between Corinthian pilasters (38–47), a full entablature (47–49), a blocking course |
| 7 | dome | 50.2–61 | at its foot an upright band of the dome's copper with **16 round windows in stone frames with little pediments** (50.2–53.8); above it the ribbed dome, diameter 17.7 m [S:W], a little lower than a hemisphere |
| 8 | lantern, ball and cross | 61–71.5 | a slim round lantern of the same green copper with a concave skirt and a cap (61–66), a large gilded ball (r ≈ 0.8 m), a tall gilded cross [S:Q for 71.5] |

Levels of rows 6 to 8 [E, wave p2]: read off a telephoto view from the square (Perituss, Commons, CC0, 2013) and
scaled by the dome's 17.7 m and the cross at 71.5 m. Before, the model had a 17 m drum straight from the roofs, a
plain ring under a smaller dome and a stone lantern with a gilded onion.

**North portico** (the one people photograph): bronze doors, a copy of Ghiberti's "Gates of Paradise" in Florence,
cast from the plaster moulds of the original and therefore of its size (leaves 5.06 × 2.87 m; with the bronze frame
≈ 2.9 × 5.5 m [E]), in a carved stone portal with a cornice (≈ 3.4 × 7.1 m); on the cornice two bronze angels hold
a vase, over them a dark window and a carved tablet [S: Shakko, Commons]. In four niches bronze statues ≈ 4 m tall
of St Vladimir, St Alexander Nevsky, John the Baptist and St Andrew [S:W]; over the niches square reliefs by
F. Gordeev: the Annunciation, the Adoration of the Shepherds, the Adoration of the Magi, the Flight into Egypt
(which hangs where, and their size, 2.4 m [E], are not verified). The pediment carries a **wide gilded glory**: the
eye in a triangle with rays over about two fifths of the tympanum; the south and west pediments have the same in
stone. The doors with their portal and three of the reliefs are photo panels (docs/photos.md).

**Materials.**

| surface | hex | note |
|---|---|---|
| columns, pilasters, entablatures, balustrades, reliefs | `#A8A091` (columns `#ADA596`) | Pudost stone [S:W]: porous, matt, a pale warm grey, sooty in the hollows of friezes, capitals and coffers. **Not painted, not yellow, not white.** [E, wave p2: `#A69C88` before; columns measure `#BEB6AB` under an overcast sky on a photograph of 2020] |
| walls between the pilasters, drum wall | `#A08A6C` | ochre plaster painted to go with the stone: on photographs 0.92 / 0.83 / 0.71 of the columns beside it [E] |
| bases of columns and pilasters | `#4B5158` | cast iron, dark grey-blue [S: photographs of the north doors] |
| plinth, steps, floors | `#84868A`–`#8F9195` | grey granite [E from the same photographs; pinkish before] |
| dome and roofs | `#5F8F7A` | green-grey painted metal (`#43b391` in OSM [S:O] is too vivid) |
| statues, doors | `#3B3A33` | bronze |
| cross, ball, pediment rays | gilding | |

**In front.** A semicircular garden inside the arms of the colonnade: lawn, lilac bushes, a round granite fountain
in the middle, benches. At the ends of the wings, on the Nevsky side, two bronze generals by Boris Orlovsky (1837)
on tall red granite pedestals, total ≈ 8.5 m [E]:
- **Kutuzov**, east end (59.93498, 30.32596 [M]): standing, cloak over the shoulders, sword lowered in the right
  hand, left arm stretched forward with a marshal's baton, French standards under his feet.
- **Barclay de Tolly**, west end (59.93525, 30.32426 [M]): standing still, cloak, baton held low in the right
  hand.

Behind the cathedral, on the west side: a small square closed by Voronikhin's semicircular **cast-iron fence**
(1811–1812), black, with a granite fountain in its centre [S:W].

**Must get right.** (1) The semicircular forest of columns opening to Nevsky. (2) Raw grey-ochre stone. (3) A
slender dome on a tall drum, small for the size of the colonnade. (4) The two generals at the ends.

---

### 3.8 `savior-on-blood` — Спас на Крови (собор Воскресения Христова)

**Facts.** 1883–1907, Alfred Parland with Archimandrite Ignatius (Malyshev), "Russian style" imitating 17th-century
Moscow and Yaroslavl. Built on the spot where Alexander II was mortally wounded in 1881. The only building in the
centre that looks like this: its alienness among the classical streets is the point.

**Position.** centre [M] 59.94005, 30.32886 · osm `28966446` · long axis 102° (altar towards 102°, bell tower at
the 282° end). It closes the view north along the Griboedov Canal; the bell tower stands **in** the canal: the
embankment was pushed ≈ 8 m into the water to carry it.

| dimension | value | mark |
|---|---|---|
| height of the central tent | 81 m | [S:W] |
| height of the bell tower | 62.5 m | [K], supported by [S:Q] "63 m" |
| outline | 57.8 × 39.5 m | [M] |
| domes | 9: five enamelled, four gilded | [S:W] |
| mosaic coats of arms on the bell tower | 134 | [S:Q] |
| granite memorial tablets on the plinth | 20 | [K] |
| mosaic | 7,065 m² [S:W]. The article gives this figure for the **interior**; the facade mosaics are additional and no total "inside and out" was found | [S:W], fact-checked |

**Parts, west to east.**

| # | part | size [E] | detail |
|---|---|---|---|
| 1 | bell tower | base 14 × 14 m, to 62.5 m | square shaft; lower part covered with rows of small mosaic coats of arms of the provinces; an octagonal belfry with 8 arched openings divided by columns [S:W]; a large **gilded onion dome** ≈ 9 m across. On its west face, over the canal, a big marble-and-mosaic Crucifixion under a gilded canopy |
| 2 | two porches | 8 × 8 m each, eagle to ≈ 23.5 m (see "Measured on photographs") | on the north and south sides of the bell tower; each a double staircase under a steep **tent roof of glazed coloured tiles** (green, yellow, blue, white in a diamond pattern) with a double-headed eagle on the point |
| 3 | main cube | 32 × 32 m, cornice ≈ 24 m | three tiers of windows in carved surrounds, rows of kokoshniks (keel-shaped gables) at the top; in the big central kokoshnik of the south and north facades a **mosaic panel** on gold ground (south: Christ in Glory, north: Resurrection) |
| 4 | central tent | 81 m [S:W] | octagonal, brick, eight tall windows at its base in kokoshnik frames [S:W], narrowing to a lantern with a small onion dome ≈ 4 m across and a cross |
| 5 | four corner domes | onions ≈ 8.3 m across on drums ≈ 5.5 m, tip ≈ 46 m, cross to ≈ 52.8 m (before: 5.5 m across; measured, see below) | on tall cylindrical drums around the tent |
| 6 | three apses | semicircular, to 22 m | at the east end, each roofed by a small **gilded** onion dome [S:W] |

**Mosaics of the west end, from photographs** (Wikimedia Commons, А. Байдуков, 2020, CC BY-SA 4.0; `docs/photos.md`;
all sizes [E], read off the photographs against the railing and the arches). (1) The Crucifixion of the west face: a
panel about 3.6 × 4.1 m with a round head, its foot on the granite plinth, gold ground, a carved stone cross with
the figure in mosaic, four small icons beside it; under a **gilded keel-shaped hood** about 5.8 m wide on iron
brackets (not a canopy on columns), two square mosaic tiles beside it. (2) Each porch ends towards the west and
towards its outer side in a **steep gable** (not a kokoshnik) with gilded verges; in each gable a pointed mosaic
panel about 3.05 × 2.8 m over the arch (before: 3.6 × 3.3; the porch as a whole was drawn too tall below and too low
above): north porch, west face: the Crucifixion; south porch, west face: the Removal from the Cross; north porch,
north face: the Carrying of the Cross; south porch, south face: the Descent into Hell (both settled by free
photographs, `docs/photos.md`). The tents of the porches rise from a square tower behind the gables, from about 15.5
to 22 m, the eagle to about 23.5 m [E].

**The domes** [S:W].

| dome | finish |
|---|---|
| central (on the tent) | enamel, three stripes twisting like a rope: white, green, blue |
| north-west | enamel, vertical stripes blue and green [S:W]; seen only in a black-and-white photograph of 1974 (stripes parted by a row of points): colours not verified |
| north-east | enamel points white and green, with flat equal-armed crosses gold and blue in staggered rows (PastVu 1721746; [S:W] says "blue with gold crosses") |
| south-west | enamel, four-sided points blue, white, pale blue and green running diagonally, blue dominant (Je-str 2016) |
| south-east | enamel, gilded points on every other square, between them white, blue and green |
| bell tower | gilded |
| three apse domes | gilded |

Enamel colours, measured as medians of one hue inside a region of a photograph (2026-12-27; before: blue `#2F5FA8`,
green `#3E8E63`, white `#F0EEE6`, yellow `#E2B33C`): blue `#2F6F8E` (`#347590` and `#2C6984`, Je-str 2016 and
PastVu 2396810 of 1998), green `#4B742F` (`#557139`, `#4B722B`, `#44762D`), white `#E4EDE6` (`#BFDBD4` in shade), gold
of the domes `#D9B64B`. Every dome carries a gilded openwork cross with chains.

**Measured on photographs (2026-12-27)** against the 81 m of the tent and the 62.5 m of the bell tower, on PastVu
2396810 (1998, from across the canal; looked at only) and Wikimedia Commons "Auferstehungskirche (Sankt
Petersburg).JPG" (Je-str, 2016, CC BY-SA 3.0), solved as cameras on the mapped outline; ± 0.5 m [E]. **The axis of the
tent lies about 3 m west of its mapped part** (the mapped parts of the tall elements are shifted east by the lean of
the aerial picture); the corner domes stand 9 m from it. Cornice of the cube 24.5; keel pediments of the north and
south fronts 15.4 m wide, apex 32.7, their mosaic a lunette of 9.8 × 4.0 m. Octagon 14.2 m across up to 50.2 with
windows from 39.2 to 46.6; tent 51.6 to 63 (12.6 to 4.6 m across) in dark blue tiles (`#243B5B`) with two tiers of
dormers; lantern to 68; the rope dome 6 m across, 68 to 73. **Bell tower:** shaft to 27, eight-sided foot to 32.8,
belfry 32.8 to 42.3 (12.5 m across), drum 9 m across to 47.7, dome 9.8 m across (only 1.08 of its drum), tip 56.5.
Central apse: wall to 19.6, dome 4.9 m across at 33, cross 40.5; side apses: wall to 14, domes at 23, crosses 27.
**Tiers of a side front:** granite to 1.5 to 1.8; a pale zone of blind arches holding the dark red tablets to 5.4;
tile band 7.3; lower windows 8.6 to 12.2 with keel heads to 15.8; band 16.4; upper windows 17.8 to 20.3; arcade
frieze 23; piers 2.9 m wide with two columns of sunk squares, each with a turquoise or blue majolica tile in a red
frame. **Porches:** cornice 7.3, arch crown 5.9 (opening 3.3 m), gable apex ≈ 12.3, kokoshniks with icons on blue 13
to 15.5; the gable roofs in diamonds of yellow, blue, green and white tiles with a gilded crest, green verges with
gilded lace; massive pot-bellied columns of grey granite. **North face of the bell tower:** a gold-ground Deesis
of about 4.6 × 3.5 m among the coats of arms, from 16 m up (Commons, А. Байдуков 2020); the panel that answers it on
the south face was not verified.

**Walls.** Red-brown facing brick with tight joints, `#935640` (measured 2026-12-27: `#976648` in sun, Je-str 2016;
`#8B4E3B` under cloud, Commons "Храм Спаса на Крови - геральдика.jpg", Rave 2009; before `#9B4A35`); all frames,
columns, cornices and kokoshnik edges in pale stone and marble `#D2C4AB` (`#BBA991` in the shade of the relief; before
`#E3DCCB`); bands of glazed tiles and ceramic insets: blue `#35548A` and `#22365A`, yellow `#D2A640`, green `#5E8A62`,
verges of the porch roofs `#7FA690` (same photographs); granite plinth 1.5 m, warm grey `#7A6C67` (`#817668` in sun,
`#714D54` at the foot of the tower; before `#5C6064`) carrying the 20 dark red granite tablets with gilded text. The amount of
ornament is extreme: no plain surface larger than about 2 m². If the budget forces a choice, spend it on the
silhouette and the dome patterns, then on the kokoshniks.

**Surroundings.** The Griboedov Canal embankment with its cast-iron railing runs up to the bell tower; a wide
bridge-square (Novo-Konyushenny Bridge) lies in front of the west end, full of souvenir stalls, street musicians
and carriages. On the east side the church is wrapped by the semicircular **fence of the Mikhailovsky Garden**
(Parland, 1903–1907): wrought iron with big Art Nouveau flowers and leaves, between brick-and-tile pillars. Sett
paving. From photographs of 1977–1994 (PastVu 1561469, 2466617, 2143046) [E]: round posts ≈ 0.8 m across and ≈ 3.6 m
high, faced with pale glazed brick `#C9AA7C`, with a moulded stone cap, on a plinth of dark red granite ≈ 0.9 m;
panels of scrolls and flowers ≈ 2 m high without upright bars, spans ≈ 4 m; the gate on the axis of the church between
two square panelled pylons with a lantern each. Drawn by two landmark entries of its own, one south of the gate and
one with the gate and north of it (`mikhailovsky-garden-railing.js`, `-north.js`; geometry in
`savior-on-blood/fence.js`), along the mapped line from the canal side in the south to the tile boundary in the north:
a railing keeps its full detail to 120 m, its coarse level to 260 m and is not drawn beyond 450 m (`meta.farTo`),
whether the church is in view or not. The pattern of the panels is a likeness, not the true drawing.

**Must get right.** (1) The asymmetric cluster of nine onion domes, each different. (2) Red brick with white trim
and gold-ground mosaics. (3) The bell tower stepping out into the canal. (4) Seen at the end of the canal from
Nevsky, 500 m away: that view must work.

---

### 3.8a `savior-sacristy` — Часовня-ризница Иверской иконы при Спасе на Крови

**Facts.** 1906–1908 [S:W sobory.ru], Alfred Parland; the church's small sister in the same brick, stone and moulded
brick, built for the gifts brought in memory of Alexander II [K]. Exhibitions inside at times [K].

**Position.** centre [M] 59.94089, 30.32921 · osm `-15746145` · Griboedov Canal 2a, a square of 16.4 m, the porch faces
282° (the canal). It stands at the railing of the Mikhailovsky Garden, in the frame of the best-known view of the church.

Heights and axes [M]: two street photographs (PastVu 1172382, 1341213) with one joint camera fit (rms 7 px).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | front | 0–3.4 | low brick arcade: **three round arches of white stone on each side of the porch**, on free columns ⌀ 0.25 with scalloped capitals; behind them a window next to the porch and two filled ones; chequered band of yellow and dark brick, dentils, metal eave |
| 2 | porch | to 5.45 | pairs of columns, a white arch, an **ogee gable** with a white moulding, icon of the Saviour (mandylion) between two white crosses |
| 3 | corner pillars | to 4.8 | granite foot, courses of brick and stone, a panel of coloured mosaic, stone scallops, a stepped stone top |
| 4 | roofs | 3.4–4.9 | a low metal hip with four small lights on the diagonals |
| 5 | octagon | 4.9–9.5 | 7.4 m across the flats, light brick; brick columns in the corners; a tall window with a fan of dark bricks and a **big white arch** on every side |
| 6 | crown | 9.5–14.4 | two steep gables one behind the other over every arch, two small round ones at every corner; **folded metal roof** with the seams along the gables; a gilded cross in a ring, 16.2 m |

**Materials.** Brick `#BE977E` (octagon: a pinkish buff, hue 18–23 in the photographs), `#916B51` (below), stone `#D6CABA`,
sooty stone `#B5A491`, metal `#7C7F79` and `#858580` (a dull grey, hardly green), all sampled from photographs and rounded.

**Must get right.** (1) The octagon under a folded roof, not an onion on a drum (the map's volume is a third too big).
(2) The white arches over both storeys. (3) The ogee porch.

---

### 3.9 `singer` — Дом компании «Зингер» (Дом книги)

**Facts.** 1902–1904, Pavel Suzor, Art Nouveau. Russian head office of the Singer sewing-machine company, a
bookshop ("Дом книги") since 1938 [S:W]. One of the first steel-frame buildings in Russia; the company wanted a
skyscraper and was held to the height limit, so it put a glass tower on the corner instead [S:W].

**Position.** centre [M] 59.93586, 30.32588 · osm `102305449` · corner of Nevsky Prospekt (short side, 30.6 m,
faces 197°, i.e. it stands on the north side of Nevsky) and the Griboedov Canal embankment (long side, 54.5 m,
faces 101°: the building is on the west bank and the canal is to its east) [M]. Directly across Nevsky from the
east wing of the Kazan colonnade. The tower is on the south-east corner, facing ≈ 149°, towards Kazansky Bridge.

| dimension | value | mark |
|---|---|---|
| storeys | 6 + mansard | [S:W] |
| cornice | 23.5 m (the legal limit) | [S:W] |
| top of the mansard | ≈ 28.2 m | [E] |
| foot of the glass dome | ≈ 27.4 m | [E] |
| glass dome | ⌀ ≈ 6.6 m at the widest, ≈ 5.8 m of glass, a copper cap of ≈ 2.5 m | [E] |
| top of the globe | ≈ 40.5 m (47 until 2026-12-28) | [E] |
| diameter of the glass globe | 2.8 m | [S:Q] |

**Measured on photographs, 2026-12-28** (wave p2; the globe of 2.8 m and the cornice of 23.5 m are the two scales).
Against the globe the dome is 2.2 to 2.5 globes wide on a view from the bridge and from the garden of the cathedral
(6.2 to 7.1 m, taken as 6.6) and the whole tower from the foot of the glass to the top of the globe is 4.6 to 4.8
globes high (≈ 13 m): the old 18 m (29 to 47) made the tower a thin tall bulb, which is the first thing the eye
caught. The balcony over the shop floors stands at ≈ 7.5 m, not 8.5 (floors of 4 m above it: 7.5, 11.5, 15.5, 19.5,
23.5).

**Parts from the ground up** (levels [E]).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | floors 1–2 | 0–7.5 | **red-brown granite**, rough-faced blocks with open joints over a polished plinth of 0.6 m; one great **round arch** to a bay through both floors (≈ 4.5 m wide, crown at 6.4 m), archivolt of radial blocks, toothed jamb blocks, a bronze mask in a wreath on every keystone. In the arch: a shop window, a dark bronze band at the floor between (3.5–4.1 m) with the word of the shop in gold, the lunette of the first floor above. Oak frames (`#9C723B` on a photograph). On every pier a dark polished panel with a gilded bracket of two volutes and a white globe lamp |
| 2 | balcony | 7.5 | a stone shelf on brackets along both fronts with a grille of bronze, bowed at the corner and at the two risalits; on the parapets of those three, a gold mosaic band with red letters **«КОМПАНІЯ ЗИНГЕРЪ»** (restored; photo panels `band-1..3`) |
| 3 | floors 3–5 | 7.5–19.5 | **grey granite** in level bands (rustication of ≈ 0.42 m); in every bay one tall opening ≈ 3.4 m wide through the three floors with a **round head at the fifth**, three windows in it one over the other with thin bronze bars; under the upper two a gold mosaic band and a bronze grille |
| 4 | floor 6 | 19.5–23.5 | three small upright windows to a bay over a sill course; a cornice with a stone parapet pierced by slots |
| 5 | risalits | 0–26 | one on Nevsky and one on the canal, each the third bay from the corner: they stand 0.45 m proud, with windows of floors 3 and 4, a small bowed balcony on a corbel at the fifth floor, and from it a **great arch** of glass and green bronze through floors 5 and 6 that **breaks through the cornice** (glass to ≈ 24.1 m, the round gable over it to ≈ 26 m). On each side of the arch, at 17.4–23 m, a **green bronze Valkyrie on a ship's prow** (sculptor Amandus Adamson): a helmeted woman holding a spindle, a sewing machine at her feet [S:W] |
| 6 | corner | 0–26 | not cut at 45° but **bowed** (radius ≈ 3.6 m [E]): two piers and three windows; the same great arch as the risalits, the same pair of figures on prows. Below, the entrance: a door of oak and glass in the arch, over it a dark bronze cartouche with **«ДОМ КНИГИ»** in gold capitals and a gilded mask |
| 7 | mansard | 23.5–28.2 | steep, dark grey (today composite shingles on bitumen with standing-seam copper parts [S: dp.ru, 2026-04-01]), dormers with round heads, skylights on the flat top; the **two inner courts are roofed with glass** (the atrium of the bookshop and the court behind) |
| 8 | tower | 27.4–35.7 | a stone ring, then an elongated dome of glass in a frame of sixteen ribs (broad pale green ones `#CBE3C8` alternate with thin ones), a cornice, a ribbed copper cap that narrows to a neck. At its foot, facing the corner, the **eagle with spread wings** over a wreath: lost after 1917, put back with the dome in the restoration of the 2000s (sculptor A. Arkhipov), so it **stands there today**; its wing tips reach a little over half the height of the glass |
| 9 | globe | 35.7–40.5 | on a gadrooned cushion **three seated draped women** (not standing: they sit back to back and hold the frame up with raised arms) carry a **glass sphere of 2.8 m** in a frame of meridians and parallels, girdled by a broad **plain cream band** `#E7EBD5` — the photographs of 2011 and 2015 show no letters on it (the «ЗИНГЕРЪ» of the old description is not there today); lit from inside at night |

**Today** (2026). «Дом книги» on the ground and first floors, a café on the first floor over Nevsky (the map calls
it «René»), both open 09:00–23:00 [S: t-j.ru guide]; offices above (the map names «ВКонтакте») [M]. Lettering: the historical mosaic
bands, «ДОМ КНИГИ» over the corner door, the words of the shop in gold on the dark bands of the arches: a press
photograph from the bridge shows the name of the café on the first arch of the canal front, the other bands could not
be read [E]. The game writes only «ДОМ КНИГИ», «КНИГИ» and «КАФЕ» there, in neutral capitals; the map's shop
«VK Store» (west end bay on Nevsky) is not written, because the goods behind the glass are one trade a model (books).

**Materials, measured on photographs** (overcast and sunlit; the model's albedos in brackets). Upper granite
`#888889`–`#C9C9C6` overcast, `#A7A898`–`#D6D6C4` in the sun (`#A9A7A0`); lower granite wet `#44423F`, dry and sunlit
a dull red-brown (`#5F4E4A`, polished plinth `#56423E`): **far less red than the old `#7B4A45`**; patina of the
figures and the cap `#7D8E73`–`#8E9D92` (`#6F8873`, cap `#5E8C6C`): **paler and greener than the old `#4F6F62`**;
gold bands `#B5A36A`–`#BB926D`; red letters `#AE544E`; dark panels and bands `#313124`; glass of the dome `#88A2AC`;
mansard in shade `#3A3C41` (was `#4D5A55`).

**Must get right.** (1) The glass tower and globe on the corner. (2) Two-tone polished granite with huge windows:
it is darker and glossier than every plastered neighbour. (3) Green bronze figures on the corner. (4) The pairing
with the Kazan colonnade across the street.

---

### 3.10 `peter-paul` — Петропавловский собор

**Facts.** 1712–1733, Domenico Trezzini, Petrine Baroque. The burial church of the Romanovs, inside the Peter and
Paul Fortress (the fortress itself: §4.1). For 229 years, to 1962, the tallest structure in the city [S:W]. A
Dutch-looking hall church with a spire instead of Russian domes: that was the manifesto.

**Position.** centre [M] 59.95019, 30.31647 · osm `-2594681` · long axis 64°: bell tower at the west end (door
faces 244°), altar at the 64° end.

| dimension | value | mark |
|---|---|---|
| total height | 122.5 m | [S:W] |
| plan | 61 × 27.5 m [S:W]; outline 67 × 34 m with porch [M] | |
| spire alone | 40 m | [S:W] |
| angel | 3.2 m tall, wingspan 3.8 m, ≈ 250 kg | [S:W] |
| cross | ≈ 6.5 m | [S:W] |
| bells | 103 in the tower in all [S:W]; of these the modern concert carillon has 51 (fact-checked: "103" is the count of all the bells, not of the carillon); clock since the 1760s–1770s | [S:W] |

**Parts.** The body is a plain rectangular hall; everything memorable is the tower (levels [E], totals [S:W]).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | hall | 0–16 | one tall storey: flat white pilasters, big round-headed windows 2 × 7 m with a cherub head on each keystone [S:W]; hipped roof to ≈ 21 m |
| 2 | east end | 0–22 | a scrolled gable with a painted panel (Christ with apostles Peter and Paul [S:W]); behind it, over the altar, an **octagonal drum with a small dome** and lantern, top ≈ 40 m: modest next to the tower [S:W] |
| 3 | tower, tier 1 | 0–17 | as wide as the hall (27.5 m); six pilasters each side of the door [S:W]; a later four-column porch |
| 4 | tower, tier 2 | 17–31 | square ≈ 14 m, joined to tier 1 by a pair of big **volutes** (S-shaped scrolls) [S:W] |
| 5 | tower, tier 3 | 31–44 | square ≈ 11 m, second pair of volutes [S:W] |
| 6 | gilded roof | 44–52 | eight-sided, steep, **gilded**, with **four round windows in heavy white frames** [S:W]: the clock faces are here |
| 7 | drum | 52–62 | octagonal, narrow vertical openings [S:W], gilded |
| 8 | crown | 62–70 | octagonal gilded cap shaped like a crown, then a thin gilded turret [S:W] |
| 9 | **spire** | 70–110 | 40 m [S:W], octagonal needle of gilded copper sheets, ≈ 3 m across at the foot |
| 10 | finial | 110–122.5 | a ball ≈ 1.6 m, the cross ≈ 6.5 m, and on the cross **a flying angel** 3.2 m: horizontal, one arm pointing forward, the other holding the cross; it turns with the wind |

**Materials.** Walls `#ECD98F` (pale yellow; `lemonchiffon` in OSM [S:O]), pilasters and frames `#F1EDE2`, hall
roof `#9FA8B4` (light blue-grey; OSM calls the fortress roofs "lavender" [S:O]), everything from part 6 upward
gilded.

**Attached and around.** The **Grand Ducal Burial Vault** (1896–1908) joins the north-east corner by a gallery:
a square neo-Baroque pavilion in the same yellow and white with a dark ribbed dome and a gilded lantern, top
≈ 48 m [E]. Cathedral Square is cobbled. Around it [M, S:O for colours]: the Commandant's House (70 × 34 m, one
storey, pink-red), the Engineers' House (74 × 53 m, pale orange), the Mint (166 × 95 m, yellow classical, three
storeys), the little Boat House (17 × 15 m, a Baroque pavilion with a statue of a nymph with an oar on its roof),
and Mikhail Shemyakin's bronze of Peter I (1991, 59.95014, 30.31784 [M]): a seated figure with a deliberately tiny
bald head and long fingers, on a low granite plinth; people sit on its knees.

**Must get right.** (1) The needle: thin, gold, three times the height of anything near it. (2) The angel on the
cross. (3) The stepped tower with volutes. (4) A low, plain yellow hall underneath: the contrast is the design.

---

### 3.11 `rostral-columns` — Стрелка Васильевского острова: Биржа и Ростральные колонны

**Facts.** 1805–1810 (opened 1816), Jean-François Thomas de Thomon, Empire. The Exchange is a Greek temple; the two
columns were lighthouses marking the fork of the river into the Bolshaya and Malaya Neva. Together with the granite
quay they are the centre of the Neva panorama: seen from the Palace Embankment, the Palace Bridge and the fortress.

**Position.** Exchange: centre [M] 59.94349, 30.30460, osm `-3084726`, long axis 59°, main front faces 59° towards
the tip of the island. Columns [S:W, to 1″]: south 59.94306, 30.30694; north 59.94472, 30.30500: about 200 m apart,
symmetric about the Exchange axis, ≈ 110 m in front of its steps.

| dimension | value | mark |
|---|---|---|
| **column height** | 31.71 m (usually quoted as 32 m) | [S:W] |
| rostra per column | 8, in four tiers | [S:W] |
| shaft diameter | ≈ 3.6 m | [E] |
| Exchange: columns | 44 Greek Doric: 10 on each front, 14 on each side (corners counted twice) | [S:W] |
| Exchange: column height | 11.35 m (D ≈ 2.0 m) | [S:W], D [E] |
| Exchange: podium outline | 109 × 85 m | [M] |
| Exchange: height | 31.9 m | [S:O] |

**A rostral column, from the ground up** (levels [E]).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | granite base | 0–2.5 | stepped, ≈ 12 × 12 m |
| 2 | two seated statues | 2.2–8 | ≈ 5 m colossi of Pudost stone at the foot, back to the pedestal, **not towards the river and the Exchange but along the line of the columns** (see below). By tradition they are rivers: at the north column **Volga** (woman) and **Dnieper** (man), at the south column **Neva** (woman) and **Volkhov** (man) [S:W]. Each sits on a block with a rudder or oar |
| 3 | pedestal | 2.2–7 | **grey granite, not red** (below); a spiral stair runs up inside [S:W], its doorway is in the base |
| 4 | shaft | 7–27 | Doric, smooth, slight taper |
| 5 | **rostra** | at ≈ 5, 12.5, 18, 23.5 | four tiers, **the lowest out of the pedestal**; in each tier two ship's prows stick out ≈ 3 m on opposite sides, and successive tiers are turned 90°. Each prow is a curved beak with a figurehead (naiad, seahorse, crocodile). Iron anchors hang on the shaft between them |
| 6 | capital and platform | 26–28.5 | three rings and a wide round cushion of green copper, on it a thin square slab ≈ 5 m with an iron railing |
| 7 | lamp | 28.5–31.7 | a hemispherical bowl ≈ 3 m across on a tripod. On city holidays a gas torch ≈ 7 m high burns in each bowl [K]; lit only on special occasions [S:W] |

**What some thirty photographs of the foot say** (Commons; the clay is measured on them, scripts/monuments/river/*.js, siren.js, rostrum.js).
- *Who looks where*: on both columns the woman faces south (149°) and the man north (329°): behind the Volga and the Neva one sees the Exchange to the
  left, behind the men to the right. So the Volga looks at the other column and the Dnieper away from it; the Neva away and the Volkhov back at it.
- *Volga*: laurel wreath over four braids, a rudder upright in her right hand, in the left arm a horn full of fruit, a hooped barrel and squared blocks
  at her side. *Neva*: bare head with a band, right fist on the grip of a big rudder with volutes, left arm on the stern of a boat. *Dnieper*: wreath,
  legs thrown to the side, right arm on an urn that pours, left hand on the knob of a **green iron** oar, a mantle blown behind him. *Volkhov*: wreath,
  beard to the chest, right arm straight up with a long green iron oar, a towel of cloth over the shoulder and between the knees.
- *Base*: grey-pink granite in blocks with dark covers on every ledge; before each river a wide ledge with cut corners (top ≈ 1.4 m) and a step
  (≈ 1.85 m) on which the front foot stands. On the two other sides a low doorway under a heavy gable of wedge stones that cuts into the slab.
- *Pedestal*: five courses of grey granite, ≈ 6.1 m square, 3.45 m high; on it a round granite foot of two courses; the red begins above that.
- *Rostra*, two kinds and a third: out of the pedestal, over the doorways, a clinker built prow with a **winged siren** (bat's wings, straight arms back on
  the rail, two tails wound about each other); on the shaft over the rivers (tiers 2 and 4) a pot-bellied hull in square plates with a beast's head, a
  three-pointed ram, a sea horse and a dolphin in relief; on tier 3, towards the river and the Exchange, a slim hull with the **bearded head of a sea god**. All
  shaft prows end in a strap rolled back into a volute. Anchors wound with rope hang between them, twice three to a column.
- *Round it*: bollards of pink granite ≈ 1 m, chains of round links; the terrace follows the base in and out.

Colours: shaft `#B0523F` (brick red), rostra, anchors, oars and bowl `#56805A` in the material (dark green in the picture), statues `#CFC5B1` in the material
(sunlit they are cream), pedestal and base `#A7A099`, terrace and bollards `#A8938B`.

**The Exchange.**

| # | part | detail |
|---|---|---|
| 1 | podium | grey granite, ≈ 4 m high, 109 × 85 m [M]; a wide staircase on the east front, carriage ramps on both sides |
| 2 | peristyle | 44 Greek Doric columns without bases, 11.35 m [S:W], shafts **smooth, not fluted** [K], with a heavy entablature of triglyphs; the colonnade stands ≈ 4 m clear of the wall |
| 3 | cella, the wall under the colonnade | coursed grey-buff stone in **bays between flat white pilasters**, a pilaster behind each column (frontal photograph of the east side): in every bay a tall window under a fan of five white wedge stones, round it a blind arch with a keystone, above it a small square window; in the middle of the ends a brown oak door |
| 3a | cella, above | the wall rises above the colonnade and ends in a gable; each end gable is filled by one **huge semicircular window** framed by a broad arch of wedge-shaped stones |
| 4 | sculpture on the attic, over the colonnade | east: "Neptune with two rivers" (Neptune standing in a shell chariot drawn by seahorses, a reclining river each side); west: "Navigation with Mercury and two rivers" [K]. Pudost stone, ≈ 5 m |
| 5 | roof | gabled, green-painted metal |

**The east attic, from two frontal photographs** (scripts/monuments/roof/exchange.js). Neptune **sits** (the row above has him standing): crowned,
bearded, the right arm out over the water, the left hand high on a metal trident; two sea horses at each knee; at the viewer's left a river goddess with
a rudder that ends in a volute, at the right an old river god with a jar and a horn of plenty. The stone is dark with soot. The window behind: with r
the radius of the glass (≈ 6.4 m if the ridge is at 31.9 m) a plain band to 1.22 r, wedge stones to 1.45 and 1.56 r in turn, the ridge 1.9 r above the
springing; two plaster piers and a plain grid of bars, not a fan. The group is 1.8 r wide.
Measured on the same photographs, the group 16 m wide: Neptune is **half as large again as the rivers**, 5 m from his feet to the crown, his shoulders with the
mantle 2.9 m across; the outstretched arm lies low and level; the trident is long and thin, its small head 2.5 m over the crown; the fan of the shell
stands up behind his hips. The plinth is ≈ 1.8 m high in the middle.

Colours: walls `#D8D5CB` (grey-white), columns `#E4E1D8`, podium `#A8938B`, roof `#6B8076`.

**The quay.** In front of the Exchange a semicircular lawn (Birzhevaya Square), then a semicircular granite
embankment bulging into the river. Two curved ramps of setts descend from it to the water; each ends at a
**granite sphere** ≈ 2 m across on a cubic pedestal (59.94467, 30.30666 and 59.94383, 30.30767 [M]). Lion masks
with mooring rings are set in the embankment wall. Wedding parties, a brass band, and in summer the fountains in
the river off the point.

**Flanking buildings** (same architect's scheme, built 1826–1832): the South Warehouse (Zoological Museum,
200 × 101 m, 19.6 m high [M, S:O]) and the North Warehouse (127 × 47 m), both plain two-storey blocks with Doric
porticos; and the Customs House (Pushkin House, 93 × 37 m [M]) with an eight-column Ionic portico, statues of
Mercury, Neptune and Ceres on the pediment and a low dome on a drum. All pale yellow-grey `#DDD3B6` with white.

**Must get right.** (1) Two brick-red columns with green ship prows. (2) The white-grey temple between and behind
them. (3) The semicircular granite point with ramps and spheres. (4) The symmetry, as seen from across the river.

---

### 3.12 `kunstkamera` — Кунсткамера

**Facts.** 1718–1734, Georg Johann Mattarnovi, then Nikolaus Gerbel, Gaetano Chiaveri, Mikhail Zemtsov; Petrine
Baroque [S:W]. Russia's first museum (founded 1714), with the first observatory in the tower. The top of the tower
burned in 1747 and was rebuilt with the armillary sphere only in 1947–1949 [S:W].

**Position.** centre [M] 59.94166, 30.30426 · osm `-3296328` · on University Embankment, facade faces 135°, towards
the Admiralty across the river. The outline (96 × 64 m [M]) includes a plain wing of 1887 behind; the historic
front is ≈ 97 m long [K].

| dimension | value | mark |
|---|---|---|
| front length | ≈ 97 m | [K] |
| wings | 3 storeys, cornice ≈ 14.5 m, ridge ≈ 18 m | [E] |
| tower | ≈ 40 m to the top of the sphere, in 5 levels | [E]; five levels [S:Q] |

**Parts.** Two identical three-storey wings joined by a tower: strict mirror symmetry.

| # | part | detail |
|---|---|---|
| 1 | wings | each ≈ 38 m long, 9 window axes; white flat pilasters two storeys high above a banded ground floor; windows 1.3 × 2.4 m in white frames, small panes |
| 2 | end risalits | each wing ends in a slightly projecting bay crowned by a **curved Baroque gable**: a wavy outline with a small pediment, the height of the roof |
| 3 | centre | the wall between the wings curves inward (concave) at the foot of the tower and outward above: three-storey bay with the main door |
| 4 | tower, level 4 | square ≈ 12 m with chamfered corners, round-headed windows, pilasters; a balustrade around its foot |
| 5 | tower, level 5 | octagonal, narrower (≈ 9 m), large windows: the old observatory |
| 6 | cupola | small ribbed dome, lantern, and on top the **armillary sphere**: an open globe of metal rings ≈ 2.5 m across, dark with gilded bands |
| 7 | niches | 12 statues once stood in niches on the facades (installed 1735) [S:W]; today the niches are empty or hold plain figures |

**Materials.** Wall `#93C0B4` (turquoise green; the first colour was pink [S:W]), pilasters, frames, gables
`#F1EDE2`, roof `#5F6468`, sphere `#3B3A33` + gilding.

**Surroundings.** The granite Neva embankment with a boat landing in front; the Zoological Museum to the east, the
Academy of Sciences (an eight-column Ionic portico, yellow) to the west.

**Must get right.** (1) Turquoise and white. (2) The stepped tower with the ringed sphere. (3) Mirror wings with
curly gables. It is small: the tower is the height of a Soviet 12-storey block.

---

### 3.13 `palace-bridge` — Дворцовый мост

**Facts.** 1912–1916, engineer Andrey Pshenitsky, architect Robert Meltzer [S:B]. The drawbridge between the
Winter Palace and the Strelka. Its two raised leaves with the fortress spire between them are the picture of the
White Nights.

**Position.** centre [M] 59.94119, 30.30809 · runs 141° ↔ 321° [E] from Palace Embankment (between the Winter
Palace and the Admiralty) to Birzhevaya Square.

| dimension | value | mark |
|---|---|---|
| length | 250 m [S:W]; 255.05 m [S:W]; 267.5 m with abutments [S:B]; OSM way 254 m [M] | |
| width between railings | 27.73 m: roadway 22.0 m (6 lanes) + two pavements of 2.85 m | [S:W] |
| spans | 5; the middle one opens | [S:B] |
| span lengths | 38.63 + 47.12 + (9.20 + 58.60 + 9.20) + 47.12 + 38.63 m: the outer spans are the shortest; the bracket is the bascule span with its two pier chambers; clear opening 56.6 m | [S:W], fact-checked (the earlier estimate 45 + 54 + 56.6 + 54 + 45 was wrong); the same scheme as `street.md` §8.3 (39 + 47 + 59 + 47 + 39) |
| steel in the spans / counterweights | 4,868 t / 2,800 t | [S:B] |
| time to open or close | 5 minutes | [S:B] |
| railings | cast iron, 156 sections of 280 kg, 1939 | [S:B] |
| lamps | 28 lanterns on 16 posts | [S:B] |

**Structure.** Four fixed spans of riveted steel: under the deck, 2-hinged arch-shaped trusses with an open lattice
between the curved lower chord and the flat deck, eight ribs across the width. They rest on four river piers and
two abutments. Deck ≈ 9 m above the water at the centre, ≈ 6.5 m at the banks [E]: the bridge is nearly flat, a
long low line that does not block the view.

**Piers.** Massive, clad in pink-grey granite, rounded upstream and downstream ends; the two middle piers are much
wider (≈ 14 m against 6 m [E]) because they hold the machinery and counterweight pits. Granite parapets on piers
and abutments (1957) [S:B]. On each wide pier, at deck level, a small control cabin.

**How it opens.** A double-leaf bascule. Each leaf (≈ 28 m of deck, 27.7 m wide) rotates about a horizontal axis at
the edge of its wide pier; the tail behind the axis carries the counterweight and swings **down into the pier**
while the leaf rises to about 70° from horizontal [K]. The two leaves end up as two walls of steel leaning slightly
away from each other, road lamps and all, with ≈ 56 m of open channel between. Hydraulic since 2013 [S:B].
In the navigation season (roughly April to November) it opens at night, about 01:10–02:50 and 03:10–04:55 [K]:
drive the animation from the game clock and close the road to cars and pedestrians.

**Railings and lamps.** Railing 1.1 m high: panels with a vertical-bar field and Soviet emblems (five-pointed
stars, banners, sheaves) [S:B], between cast-iron posts; dark green-black `#1F2A24`. Lamp posts ≈ 9 m, cast iron,
each with one or two big lanterns on curved arms, standing on the kerb line every ≈ 30 m. Trusses painted
grey-green `#7B8582`; granite `#A8938B`; underside of the raised leaves dark.

**Must get right.** (1) It opens, in the middle, at night. (2) Flat and low, five spans, steel arches under the
deck. (3) The view through the gap between the raised leaves to the fortress spire: it works from the Admiralty
Embankment 300–500 m downstream of the bridge, looking ≈ 30° [E, from the coordinates]. (4) Wide granite piers.

---

### 3.14 `mikhailovsky-castle` — Михайловский (Инженерный) замок

**Facts.** 1797–1801, Vincenzo Brenna after ideas of Vasily Bazhenov and of Paul I himself; "romantic classicism"
[S:W]. Paul's moated castle; he was murdered in it 40 days after moving in. Later the Engineering School, hence the
second name. Now a branch of the Russian Museum.

**Position.** centre [M] 59.94038, 30.33760 · osm `-238571` · axes 71° / 161°. Between the Moika (north) and the
Fontanka (east), south of the Summer Garden.

| dimension | value | mark |
|---|---|---|
| outline with all projections | 128.5 × 116 m | [M] |
| basic body | a square ≈ 100 × 100 m with rounded corners, around an **octagonal** courtyard ≈ 45 m across | shape [S:W], sizes [E] |
| storeys / cornice | 3 / ≈ 23 m | [S:O] / [E] |
| church spire | 64 m | [S:W] |

**The four facades are all different** (that is the building's known peculiarity) [S:W for the content, E for
sizes].

| facade | faces | composition |
|---|---|---|
| "south", main | 161° | The centre is a stone frontispiece ≈ 30 m wide in dull pink-red marble and grey granite: at ground level a round-arched gate with wrought-iron doors flanked by **two obelisks** ≈ 13 m tall in grey marble, hung with trophies and Paul's monogram; above, a colonnade of paired Ionic columns in pink marble across two floors; a pediment with a relief ("History recording the glory of Russia"); an attic with two Glories holding the imperial arms. On the frieze, bronze letters: «ДОМУ ТВОЕМУ ПОДОБАЕТЪ СВЯТЫНЯ ГОСПОДНЯ ВЪ ДОЛГОТУ ДНЕЙ» [S:W]. Eight statues stood in niches |
| "north", garden | 341° | A wide granite staircase ≈ 25 m across leads up to a terrace carried by a colonnade of paired Tuscan columns in pink marble; on the stair pedestals bronze copies of the **Farnese Hercules** and **Farnese Flora**; a tall attic with statues above. Faces the Moika and the Summer Garden |
| "west", church | 251° | A semicircular apse projects ≈ 8 m; it is the most ornate side: figures of Faith and Hope, four round marble medallions of evangelists, statues of Peter and Paul on the attic. Over it a small dome carries the **thin gilded spire**, 64 m, ending in a cross |
| "east" | 71° | An oval hall projects towards the Fontanka as a rounded bay (mirroring the apse), capped by a low turret with a flagpole |

**Wall, from the ground up** [E]: granite plinth 0–1.2; ground floor 1.2–7.5 with heavy granite-grey rustication
and round-headed windows; first floor 7.5–15 with tall windows under pediments; second floor 15–20.5 with square
windows; frieze and cornice 20.5–23; hipped metal roof to ≈ 27.

**Materials.**

| surface | hex | note |
|---|---|---|
| wall | `#D98A62` | pinkish orange: restorers found this, not brick red, to be the original [S:W]. The legend says it is the colour of a glove dropped by the emperor's favourite |
| rusticated ground floor, window frames, cornices | `#BDB5A6` | grey stone colour |
| frontispiece marble | `#B7766A` and `#8E8782` | |
| roof | `#6E7478` | |
| spire, letters | gilding | |

**Surroundings.**
- **Monument to Peter I** in front of the south facade (59.93921, 30.33854 [M]): modelled by Bartolomeo Carlo
  Rastrelli in the 1740s, set up in 1800. A calm equestrian statue, the opposite of the Bronze Horseman: a heavy
  horse at a walk, right foreleg raised [S: photographs]; the rider upright in Roman armour and cloak, laurel wreath, a commander's
  baton in the outstretched right hand. Horse and rider ≈ 4.5 m; pedestal ≈ 5 m, a tall narrow block faced with
  striped pink, white and grey-green marble, with two bronze reliefs (battles of Poltava and Gangut) and the
  inscription «ПРАДѢДУ ПРАВНУКЪ 1800» ("to the great-grandfather from the great-grandson") [K].
- A stretch of the moat with a three-arched bridge was rebuilt in front of the south facade in 2003 [S:W].
- Further south along Klenovaya Street, two three-storey guard pavilions [S:W], same orange.
- On the Fontanka embankment by the 1st Engineer Bridge: Chizhik-Pyzhik (§4.5).

**Must get right.** (1) The orange colour, unique in the city. (2) The gilded spire on the west side. (3) Four
different facades; at least the south portal with obelisks and the north staircase. (4) Peter on a walking horse
in front.

---

### 3.15 `russian-museum` — Михайловский дворец (Русский музей)

**Facts.** 1819–1825, Carlo Rossi, high Empire. Palace of Grand Duke Michael; since 1898 the museum of Russian
art. Rossi also designed the square in front and the street leading to Nevsky, so the palace portico closes the
view from Nevsky.

**Position.** centre [M] 59.93875, 30.33233 · osm `-1502547` · long axis 103°; the main facade faces 193° (Arts
Square), the garden facade 13° (Mikhailovsky Garden).

| dimension | value | mark |
|---|---|---|
| main facade | 105 m | [S:W] |
| outline of the main block | 112 × 60 m | [M] |
| storeys | 2 on a high ground floor | [S:O] |
| frieze | 44 relief panels | [S:W] |
| top of the pediment | ≈ 24 m | [E] |

**Main facade, from the ground up** (levels [E]).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | ground floor | 0–6.5 | rusticated; in the centre an **arcade of seven arches** carrying the portico; a broad stair between two granite cheek walls and **two lions** (cast iron painted white, after the Medici lions, a paw on a ball; the plinth carries the mark «С. Петербургск. К. завода 1824 года») [S: photographs on Commons] |
| 2 | portico | 6.5–21 | **eight Corinthian columns** (H ≈ 11 m, D ≈ 1.1 m), white, standing on the arcade; triangular pediment with a relief of arms |
| 3 | side walls | 6.5–18 | on each side of the portico ten three-quarter Corinthian columns between tall round-headed windows; above the windows the frieze of reliefs |
| 4 | end pavilions | | the last three axes each side project slightly and have a wide three-part window under an arch |
| 5 | entablature, parapet | 18–21 | white |

Two lower service wings come forward at right angles and frame a forecourt ≈ 60 × 45 m [E], closed towards the
square by a **cast-iron fence** ≈ 4 m high: spears with gilded tips between square pillars topped with trophies of
armour, and three gates [S:W], the centre one with gilded ornaments. Garden side: a loggia of 12 Corinthian columns
on an arcade, with a wide stair down to the lawn [K for 12].

**Materials.** Wall `#E8CC78`, columns, reliefs, trim `#F1EDE2`, roof `#6E7478`, fence `#1C1E1F` with gilding.

**Arts Square (площадь Искусств).** An oval garden ≈ 110 × 90 m [E] with old lindens and gravel paths; in its
centre the **monument to Pushkin** (59.93726, 30.33162 [M]; Mikhail Anikushin, 1957): bronze figure 4.1 m on a
red granite pedestal, 7.9 m in all [K]. He stands in a frock coat, weight on the left leg, head thrown back,
**right arm flung out to the side, palm up**, as if reciting. Gilded inscription «Александру Сергеевичу Пушкину».
Around the square, all by or after Rossi and all the same height and yellow: the Mikhailovsky Theatre and the
Philharmonia on the west and south, the Ethnographic Museum (a 1911 twin of the palace) to the east.

**Must get right.** (1) White eight-column portico on an arcade, yellow walls. (2) The fence with trophies.
(3) Pushkin with the outflung arm on the axis. (4) The symmetry of the whole square.

---

### 3.15a `benois-wing` — Корпус Бенуа Русского музея

**Facts.** Leonty Benois and Sergei Ovsyannikov, designed 1910, built 1914–1919 as an exhibition palace; the Russian
Museum's since the 1930s and joined to the Mikhailovsky Palace by a passage [K]. **Late neoclassicism**: the style
class guessed from the year 1919 (constructivism) is wrong. Griboedov Canal embankment 2, corner of Inzhenernaya St.

**Position.** centre [M] 59.93867, 30.32895 · osm `-2614477` · the canal front 82.2 m long faces 281.7°; the block is
83 m deep. It runs away from the Saviour on the Blood along the canal and closes the best-known view of the church.

Heights and axes [M]: two photographs of the canal front with one joint camera fit (rms 1.5 px).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | plinth | 0–2.05 | pinkish-grey granite blocks, stepping out 1 m under the columns |
| 2 | canal front | 2.05–11.65 | **18 unfluted white Ionic columns** ⌀ 1.07: a pair at each end, a pair each side of the portal, five single ones on each side between them (step 4.29 m); tall windows 1.95 × 4.18 m, over them a white string and white panels |
| 3 | portal | centre | oak doors in a brown stone case, inscription «РУССКИЙ МУЗЕЙ» |
| 4 | entablature | 11.65–14.07 | white, plain, with dentils; floodlights stand on its cornice |
| 5 | attic, parapet | 14.07–18.95 | yellow wall with small windows and white panels, balustrades between piers; 20.3 m over the portal |
| 6 | roof | to 23.4 | a hipped **glass roof** along the canal range with a rust-red ridge; lower glazed roofs on the side ranges |

Side fronts (garden and Inzhenernaya St): a pavilion at each end with two pairs of the same columns and an arch;
between them seven flat windows alternating with six round-headed ones in white niches, white discs above, no columns.

**Materials.** Wall `#EBD49C` (pale yellow), columns and trim `#F1EEE6`, granite `#968A86`.

**Must get right.** (1) The long white colonnade on yellow in the view of the church. (2) The glass roof, not a
hill of tin. (3) The attic and balustrade above the cornice.

---

### 3.15b `ethnography-museum` — Российский этнографический музей

**Facts.** 1902–1913 [M] (1903–1915 with the interiors [K]), Vasily Svinyin; the ethnographic department of the Russian
Museum, built in place of the service and stable wing of the Mikhailovsky Palace; behind the front lies the Marble Hall [K].

**Position.** axis [M] 59.93771, 30.33426 · osm `235984453` · Inzhenernaya Street 4/1, the front faces 193°, 153 m long. The map
draws the central block 4.6 m too far west; the pavilions (115 m apart) give the true axis, and both wings have seven columns.

Heights and axes [M]: four photographs (PastVu 1695283, 2251894, 2251895, 1984027) with one joint camera fit; pavilions from
PastVu 127713 and 1161177; the group from 1486811; the colours of today from a street picture. No photograph by night was
found: that its floodlight stands on the ground and on the cornices, and so leaves shadows above them, is [E].

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | foot | 0–1.24 | dark granite, a grated window under every bay; steps over the whole porch, eight risers |
| 2 | the order | 1.24–10.12 | **Doric, not Ionic**: ⌀ 1.08, dark granite bases, the lower third (to 4.43) smooth, flutes above, a square abacus. Per half: porch 2.81, 4.6, 9.98; corner 19.0; wing 23.1 + 4.85·i (seven); pavilion four |
| 3 | entablature | 10.12–11.9 | plain; flat blocks with drops under the cornice, four to a bay; it breaks forward over the corner columns, the porch and the pavilions |
| 4 | wings | – | two rows of windows: the lower 1.46 × 3.0 with a hood on consoles and a small balustrade, the upper 1.34 × 2.2 on a belt; balustrade to 13.8 with a pedestal over every column |
| 5 | piers beside the porch | – | two flat pilasters, a deep window, over it a **relief of seven walking figures** (7.8–9.8) |
| 6 | porch | wall 3 m back | three blind arches with a crowned shield between banners; a frieze of rosettes; oak door, two windows between torches |
| 7 | attic | 11.9–15.5 | middle 21.5 m: carved panels with medallions parted by torches; sides: two crowned shields and an open book with writing |
| 8 | Minerva | 16.6–21 | bronze, a spear in her right hand; two winged women with tambourines at her feet |
| 9 | upper block | 10 m back, to 27.3 | 26 m wide, lower shoulders (21.1) on both sides; carved band, palmettes, a deep cornice, on top a **broken attic**: piers with wreaths, slopes, a raised middle with the double eagle and ribbons |
| 10 | pavilions | – | 19 m, 5 m forward; smooth corners, four free columns before a recess of three bays, windows with gables, a high attic with five medallions in garlands |

**Materials.** Walls `#EFE7D2`, order and mouldings `#F6F3EB`, carving `#F2EEE3`, granite `#87807B`, bases `#454B48`, bronze
`#93795F` (dark in photographs of the 1980s), roof `#7E837D`. In the 1970s and 80s the walls were ochre.

**Must get right.** (1) Fluted Doric columns with smooth feet, not Ionic ones. (2) The three steps of the middle: attic, block with
shoulders, broken gable. (3) The dark group on the pale front. Courts, back and the sides away from the street are assumed.

---

### 3.16 `summer-garden` — Летний сад

**Facts.** Laid out from 1704 for Peter I as a formal Dutch-French garden; the oldest garden in the city. Fully
restored 2009–2011 with its fountains and trellises [S:W].

**Position.** Label point 59.9449, 30.3357. An elongated quadrilateral ≈ 500 × 230 m [E] (11.7 ha [K]) bounded by
water on all sides: the Neva (north, behind the embankment road), the Fontanka (east), the Moika (south), the Swan
Canal (west). Main axis ≈ 160° from the Neva fence to the pond.

**The Neva fence** (1770–1784, Yuri Felten with Pyotr Yegorov [S:W]): the thing people come for.

| element | value | mark |
|---|---|---|
| length | 236 m | [M] |
| granite columns | 36 | [S:W] |
| wrought-iron sections | 32 | [S:W] |
| column height | 5 m to the cap; vases add ≈ 1.1 m | [S:O], [E] |
| column diameter | ≈ 0.8 m | [E] |
| gates | **three today**: a large central gate on the main alley and a smaller gate on each side alley, one per long alley. History: the central gate gave way to a chapel in 1866–1868 and the small gates were moved next to it; the chapel was pulled down in 1930 and a plain fence link put in its place, so for the whole 20th century there were only two gates; the 2009–2012 restoration rebuilt the central gate and put the side gates back. Widths ≈ 4.5 m (side) and ≈ 6 m (centre) [E] | fact-checked against the article on the fence, igardens.ru and press of 2012 (the earlier "two today" was the pre-2012 state); agrees with `street.md` §11.4 |

Build: a pink granite plinth 0.8 m high; on it smooth round columns of pink-grey granite `#A8938B` with a square
base and cap, at ≈ 6.5 m centres, topped **alternately by a tall vase and a squat urn**, both granite. Between the
columns a screen of square iron pickets ≈ 4 m tall at 0.14 m centres, each ending in a gilded spearhead; a
horizontal band two-thirds up; in the middle of every section a gilded rosette in a square frame, and under the top
rail a gilded running ornament. The gates are denser: gilded scrolls, garlands and rosettes. Black `#1C1E1F` and
gold, nothing else. It faces 340°.

**Inside.**

| element | detail | mark |
|---|---|---|
| alleys | three straight parallel alleys along the long axis, crossed by four transverse ones; ≈ 6–8 m wide, raked gravel `#C9B48E` | [E] |
| trees | old lindens in rows, some oaks and maples; 1,817 trees were counted in 2009, 12,000 young lindens planted as hedges | [S:W] |
| trellis walls | the bosquets are fenced by green-painted wooden lattice ≈ 2.5 m high with clipped linden behind | [E] |
| **statues** | 92 originals (38 statues, 5 groups, 48 busts, 1 herm), since 2012 replaced by white marble-dust copies on grey pedestals; they line the alleys every 15–20 m. Their positions are in OSM as `tourism=artwork` nodes: use them | [S:W], [M] |
| fountains | 8 rebuilt, round or octagonal basins 6–10 m, single jets 2–4 m | [S:W], sizes [E] |
| Krylov monument | 59.94621, 30.33502 [M]; Pyotr Klodt, 1855: the fabulist **seated** in a long coat with an open book, bronze, on a cubic dark-grey granite pedestal covered on all sides with a bronze high relief of animals from his fables; 6.5 m in all [S:O]; low fence | [S:W] |
| Summer Palace of Peter I | 59.94723, 30.33609; 25.7 × 16.2 m [M]; 1710–1714, Trezzini. A plain two-storey Dutch house, 7 × 4 window axes, tall hipped roof with dormers; between the floors 29 small terracotta reliefs; a gilded weathervane of St George. Wall `#E6C66A`, trim white, reliefs `#9C5A44`, roof `#6E7478`. It stands in the north-east corner, right on the Fontanka | [K], [M] |
| Coffee House | 21.4 × 14.3 m [M]; Rossi, 1826; one storey, yellow with white reliefs | [S:W] |
| Tea House | 16 × 13.2 m [M]; Ludwig Charlemagne, 1827; wooden, with a Doric portico | [S:W] |
| Carp Pond | oval ≈ 90 × 50 m at the south end, swans | [E] |
| porphyry vase | 59.94191, 30.33672 [M]; a gift of the Swedish king, 1839; pink-red, ≈ 4.85 m with its pedestal, by the southern entrance | [S:W], height [K] |
| south fence | on the Moika, Charlemagne, 1826: cast iron, lower and heavier, shields with a **Medusa head** on every post | [K] |

**The statues one by one** (added 2026-12-21). Every statue is a different, recognisable figure: never repeat one
model. The per-statue data is `src/cities/spb/landmarks/summer-garden/statues.js`, one record per `STATUES` entry
of the model, same order: plate name, Russian Museum number ЛС-N, sculptor, size, pedestal, pose (weight leg, each
arm, head, in words and rough angles), drapery, hair, attributes with the hand that holds them, group figures,
reference photos (local, `.shots/w3h-refs/summer-garden/`, never textures) and sources. Its `SETTING` export
holds the numbers below.

| item | detail | mark |
|---|---|---|
| what is mapped | 91 positions: 37 statues, 4 groups, 48 busts and 2 cast-iron vases (the unnamed pair at the Coffee House door, Rossi design cast in 1827: not statues) | [M], vases [S: virtualrm.spb.ru tour] |
| identification | 84 of the 89 sculptures matched to the museum number by name or by a garden photo; 5 by elimination: the order of the two Sabine groups, Democritus, Tiberius, the Roman woman in a turban | [S: museum, Commons], [E] |
| not in `STATUES` | Nereid (ЛС-44, local 46.9, −68.3, tagged as a fountain too) and Cupid and Psyche (ЛС-78, 121.1, −243.4); the Bacchus herm ЛС-92 stands indoors | [S:O] |
| plates vs museum | the garden plates often name a bust differently (museum «Агриппина» = plate «Аллегория скоротечности жизни», «Амазонка Ипполита» = «Сивилла Эритрейская», «Демокрит» = «Гераклит»): model the sculpture of the matched number | [S: Commons photos] |
| reference photo | the photo the owner sent for the level of detail is **Ceres** (ЛС-24), main alley at local 14.2, −96.6, next to the Гербовый fountain | [S] |
| sizes | statues 1.74–2.26 m with their own plinth (most 1.90–2.05); groups 1.14–2.10 m; busts 0.55–0.86 m high, 0.34–0.93 m wide | [S: museum] |
| sculptors | Venetian and Paduan workshops of the 1710s–1720s: Baratta, Bonazza, Tarsia, Cabianca, Groppelli, Zorzoni, Tagliapietra, Corradini, Meyring; most busts and many statues unattributed | [S: museum] |

Subjects: allegories (virtues, arts, times of day, seasons), gods (Apollo, Diana, Minerva, Bellona, Ceres, Flora,
Pomona, Vertumnus, Saturn, Bacchus), muses (Thalia, Terpsichore, Euterpe), sibyls; busts of Roman emperors and
matrons, philosophers, Jan Sobieski and Maria Kazimiera, Frederick I and Sophia Charlotte. Pose types seen in the
photos [S: museum photos]:

1. **Bare allegory** (about half the statues): a young woman, weight on one leg, the other knee forward; torso
   bare, a mantle wound round the hips and falling to the plinth on one side; one hand holds the attribute, the
   other gathers the drapery or rests on a support (stump, post, rusticated pier, rudder, obelisk, a seated lion);
   head turned 15–30° and slightly bowed.
2. **Robed goddess** (Ceres, Flora, Minerva, Delphic Sibyl, Nymph, Bellona): chiton to the feet, high girdle, a
   mantle across the body in deep folds, often one shoulder slipping bare; helmet with plumes for the warriors.
3. **Men** (Sunset, Fate, Saturn, Vertumnus, Noon, Bacchus, a youth, Antinous, Apollo): muscular bare torso, a
   mantle over one shoulder and round the hips; the old ones with long curly beards.
4. **Groups**: two Sabine groups ≈ 2 m (a man lifting a twisting woman), Satyr and nymph seated (1.14 m), Peace and
   Victory (seated Russia crowned by a winged Victory standing on a lion, on a rocky base of trophies), Cupid and
   Psyche on a carved couch.

The attribute is what reads from the alley, so carry it at its real size: sword, spear, reversed torch, sun disk,
open book, dividers, ship's rudder, fasces, sickle, tambourine, lute, owl, lion, dragon, crocodile, monkey. Many
plinths are lettered (IVSTITIA, SATVRNO, SINCERITAS, LA BELLEZZA, SIBILLA LIBICA).

| setting | detail | mark |
|---|---|---|
| main alley | in the statue section (local z −13 … −245) the mapped hedges stand 5.0 m apart; ≈ 16 m at the squares with the fountains; ≈ 15–16 m apart south of z −290. Statue axes 2.6–3.1 m from the alley axis, on the hedge line | [M] |
| side alleys | 4.0 m between hedges (Дворцовая, Шкиперская, Косая, Росси); Школьная 2.8–3.0 m; surface compacted sand-gravel | [M], [S:O] |
| hedges | clipped lime (13,020 hedge limes, 356 arch limes); ≈ 0.7 m near the Field of Mars, rising to 3 m towards the Neva as a background for the statues | [S: fontanka.ru 2012] |
| trellis | dark-green painted wooden lattice right behind the statues: square mesh, cells ≈ 0.3 m, posts every 2–2.5 m, top ≈ 2.2–2.5 m; arched galleries of diamond lattice round some bosquets; low diamond-lattice fences ≈ 1 m round lawns | shape [S: photos], sizes [E] |
| statue pedestals | granite pedestals were put back in their historical places. Four types: slim carved die with a small relief ≈ 0.9 m (main alley, see below); polished pink-grey or dark granite die ≈ 1.1–1.2 m; round drum ≈ 0.5–0.6 m (Diana, the Sabine groups) or a 1.5 m cylinder (Apollo); low granite block ≈ 0.5–0.6 m | [S:W], types [S: photos], heights [E] |
| bust pedestals | a white waisted socle ≈ 0.3 m (measured on the museum photographs of ЛС-7, ЛС-22, ЛС-33 against the height of the marble: 0.20–0.25 m high, plinth 0.22–0.26 m wide, neck half as wide; ЛС-17 has none), often lettered on the plinth (TRAIANO, AVGVSTO, CAMILLA, COPIA…), on a square polished granite block, pink-red or grey, ≈ 1.0 m; the six philosophers in the parterre west of the main alley (local x 87–104, z −79 … −97) on tall white pillars ≈ 1.6 m | shape [S: Commons photos], heights [E] |
| the copies | artificial marble from silicone moulds since 2011 (90 copies; 152 pedestals and bust stands restored); evenly white and matte, not the grey-green of old photos; two busts have grey-blue and pink-ochre marble drapery | [S:W], colour [E] |
| winter | each figure wrapped in cotton, then closed in its own wooden case; wooden cases since Demut-Malinovsky's proposal in the 1820s (canvas before). On from ≈ 20 October over 5–7 days; the garden closes for drying on 1 April, the cases come off in the second half of April, it reopens on 1 May | [S: fontanka.ru 2024, 2025; dp.ru 2024; igardens.ru 2022] |
| winter case look | a tall plain cabinet of upright pale grey boards, square, with a door on strap hinges and a thin dark lid that hangs over all round and falls to one side; it stands on the ground and takes in the pedestal, for busts too (about 0.9 × 2.1–2.7 m; statues 1.0–1.2 × 3–3.4 m) | [S: Commons photo of the Crown fountain in late autumn, five cases in view], sizes [E] |

The `female` flag of four `STATUES` entries is wrong: Закат (index 6), the Bacchus bust (9), the Apollo bust (13)
and Noon (24) are male.

Sources (read 2026-12-21): the Russian Museum catalogue of the Summer Garden sculpture,
`https://rusmuseumvrm.ru/data/collections/sculpture/18_20/ls-N/index.php` for N = 1…92 (titles, sizes,
attributions, descriptions, photos); Wikimedia Commons, `Category:Busts_in_Summer_Garden` and its subcategories
(garden photos of the copies); OSM `tourism=artwork` nodes; ru.wikipedia «Летний сад»; fontanka.ru 22.05.2012,
22.10.2024, 21.10.2025; dp.ru 23.04.2024; igardens.ru 19.10.2022; peterburg2.ru 22.10.2024;
virtualrm.spb.ru/rmtour/kofejnyj-domik.html (the vases).

**The carved pedestals of the main alley (wave 4, `baked-statues`).** The two fountain squares of the main alley and the
crossings between them have one type: a tall plain base block, stepped mouldings, a slim die with a small relief on the
front only, a projecting cap; the same pale stone as the statues. The model draws all 14 of them with one function (`carvedPedestal` in
`summer-garden/statuary.js`): 0.9 m high, 0.64 m wide at the base, die 0.48 m.

| what the photograph shows | rests on |
|---|---|
| Vertumnus and Pomona, Gerbovy fountain: slim carved pedestals with a swag of fruit; pedestal to statue 0.43, so 0.82–0.85 m | [S: Commons `Letniy_sad_2.JPG`] |
| Truth and Sincerity from behind (plain backs), Justice and Mercy with a small relief: the same slim type, ≈ 0.83 m | [S: Commons `Аллея у Гербового фонтана - panoramio.jpg`] |
| Ceres from the front: base, mouldings, festoon from two studs, cap; 0.93 m | [S: garden photo of 2019] |
| the statues by the Pyramid fountain: the same slim type with a relief, ≈ 0.89 m | [S: Commons, `Category:Pyramid fountain in Summer Garden`] |
| the height of 0.9 m for all of them; the stone `#DEDBD4`, drawn as marble: on every one of these photographs the pedestal has the hue of the statue on it (red to blue 1.07 against 1.09, 0.98 against 0.96, 1.17 against 1.24), not a warmer one | [E] between 0.82 and 0.93 m; colour measured |
| the relief of Justice and of Mercy (mirror images): a low wide spray two thirds of the die across, four round fruits heaped in the middle, leaves and thin twigs to both sides | [S: Commons `Аллея у Гербового фонтана - panoramio.jpg`] |
| the reliefs of Night, Noon, Truth and Sincerity: after the statue each is paired with | [E], no photograph found |

**Green architecture as built (wave 4, `garden-fit`).** What stands where besides trees, walls and statues is the
plan `src/cities/spb/landmarks/summer-garden/plan.js` (local frame of the model: +z to the Neva, +x to the Swan
Canal); the vegetation system builds it per tile (`src/world/vegetation/treillage.js`, drawn by `gardenworks.js`).

| thing | where (local x, z) | as built | mark |
|---|---|---|---|
| trellis walls | every mapped hedge of the garden | wall 0.9 m thick, linden to 2.65 m; a square lattice of thin green laths (mesh 0.18 m, laths 2.5 cm, posts every 2.16 m, a rail at 2.2 m) stands a few centimetres in front of the leaves, which push through it in clumps and hang over its upper third, light green on top; the walls stop the walker. Close by every leaf and lath is drawn on its own (`src/world/vegetation/leafwall.js`), from 20 m on their average tone | lines [M], look [S: photos of the Pyramid, Gerbovy and Tsaritsyn squares], sizes [E] |
| statues and the walls | all 91 | a wall never crosses the trapezoid in front of a pedestal (0.45 m clear either side, 0.25 m behind, opening 1.5 : 1 for 2.3 m): a wall through it goes round the back as a shallow splayed niche, a mapped box loses its side walls, the side wall of a corner statue stays | rule [E] |
| how the statues look | pairs at the mouth of an alley | out of their alley at the square or crossing, toed in 12°; pairs along a run face each other across it; busts in a mapped bay face its opening; the six philosophers face the Crown fountain | [S: photos of the Tsaritsyn and Gerbovy squares], the rest [E] |
| Tsaritsyn square | fountain 21.2, −42.7, r 4.1 | round basin of black stone with a broad rounded coping, a chequer of dark green and white marble under clear water, a mound of tufa, one foaming jet ≈ 3 m; the four square alcoves in the corners of the square (3 × 3 m, a bench in each) are green cabinets under airy domes of hoops and laths, hardly grown over, with a round-arched portal | place [M], look [S: photos], sizes [E] |
| Gerbovy square | fountain 25.5, −93.1, r 7.2 | basin of pale pinkish travertine with a broad rounded coping: four wide round bays on the axes set forward of the corners by square notches; pale greenish floor; the big jet ≈ 4.3 m on a tufa mound and eight small ones, each on its own rock; on the four diagonals lattice gates into the bosquets: panelled posts 3.1 m under turned pinnacles with a gilded collar and flame, two open leaves, wings under a rail that sweeps down in a hollow curve to a lower post | place [M], look [S: photos], number of the side jets and sizes [E] |
| Third square, Pyramid | 29.5, −139.1 (r 5.3 to the corners); 33.6, −185.1 (side 10.4) | an octagonal basin with one jet, a flat side to the alley; the Pyramid: a **square** basin of white marble with a low rounded kerb and a pale greenish tiled floor, in it a square marble platform (5.4 m, 0.6 m over the water) with a pool on it, down the middle of each side a cascade of three steps between sloping cheeks with little domed posts, on the pool 7 × 7 string jets rising to the middle (1.5, 2.2, 3.0, 4.3 m) | place and size [M], the octagon [S: the Commons category of the fountain], the Pyramid [S: Commons photo “5622.2. Fountain ‘Pyramid’ in Summer Garden”], heights off the photo [E] |
| portals of the School alley | the gaps of its double row of trellis at the four alleys that cross it, 5.3–8.3 m wide | dark-green timber: a round arch 2.4 m wide on square posts with a moulded band, either side a bay under a lintel at 2 m with a broken scroll pediment, in which the statue behind stands as in a frame, open lattice over the bays up to 3 m, on the crown of the arch a little openwork aedicule between volutes (to 4.7 m) | the pair at the alley of the Crown fountain: look [S: Commons photo “Crown fountain in Summer Garden”], place and width [M]; the other three crossings by analogy [E]; sizes off the photo [E] |
| Cross promenade (Крестовое гульбище) | round room at 46.7, −68.2 | four berceaux 2.4 m wide, walls 2.5 m (diamond lattice between posts, a moulded rail at the spring, a foot rail), a round vault of hoops and laths to 3.7 m, linden trained over it with gaps for the light; three end blind, the fourth leads to the north-east gate of the Gerbovy square through an arched portal between two panelled posts with pinnacles; in the room the Nereid fountain: a low white basin (r 1.3), a pedestal of split tufa under a round blue-grey cushion, on it the marble Nereid (ЛС-44, 1.95 m, sculpted: `scripts/garden-statues/statues/nereid.js`, drawn by `summer-garden-nereid.js`: a small shell held at the breast in the raised left hand, one thin scarf across the lap gathered in the right, falling behind her over a tree stump, NAREIDS cut in the slab) looking down the open gallery, four low jets | lines [M], look [S: photo of the promenade in spring; the museum's photos of the marble], sizes off the photo by the height of the marble [E], the jets [E] |
| Crown fountain, Aviary, Red garden | 95.4, −87.8 (r 6.0); 52.6, −111.0; −0.3, −296.6 | a wide low kerb of white marble (r 6.0) with a paved step outside; inside it a raised round marble basin (r 3.0, 0.75 m high, on a step) with a chequered floor; in its middle a column of rockwork 3.4 m high (foot, waist, belly, neck, flaring crown: lumps of dark grey-brown tufa the size of a fist, black between them, ochre masks and white shells set in by turns, pale rubble heaped round the foot); four long heaps of the same rock in the outer ring, between the alleys; a low jet on top and a ring of eight from the rim of the crown, falling into the raised basin; in winter the raised basin is decked and the column cased, the heaps lie open under the snow; dark round basin, one jet; plain grey basin, one jet | place and size [M], the Crown [S: photo], look of the last two [E] |
| size of the basins | the five above with a mapped outline | the mapped fountain node is the centre (those of the main alley lie on its axis); the mapped area round it is the outline of the basin, not a lawn: the basin is as wide as fits inside it (the three square outlines are rough sketches of round and octagonal basins), lobes and flat sides turn with the garden's axes, and what is left of the patch is rolled gravel like the square | [M] |
| season of the fountains | all eight | water and jets 1 May – 15 October (days 121–288); dry for a week either side; boarded over with pale grey planks (a tent of boards over the Pyramid, a case round the column of the Crown), 15 November – 21 April; the Nereid is cased with the other statues | that the Crown stands dry and open while the statues are already in their cases and half the leaves are down [S: the Commons photo of it]; the dates and the look of the boards [E] |
| trees | 1,217, half of them mapped | lindens (84 in a hundred), oaks, maples and elms; no conifers: the data fills the parts mapped as wood with one in five, the map itself gives none (`broadleaved`); old lindens 20–26 m (the table above and `street.md` §11.4): the heights in the data are fillers of 8–24 m, so nine in ten stand at 19.5–26.5 m instead (`minHeight`, `old` in `vegetation/gardens.js`), no branch below about 5 m, the alleys in broken shade; the same outside the walled bosquets, along the Fontanka, the Swan Canal and round the Karpiev pond, where the hedges are low and stand free | height [E] of the table above; the pond [S: photos] |
| grass | every lawn and the floor of every bosquet | mown, 5–8 cm (`street.md` §11.5), under the trees too: the map calls those parts wood or park, for which the city grows rough and wild grass (`mown` in `vegetation/gardens.js`) | [S: photos of the Cross promenade] |
| the walls in autumn | clipped linden behind the lattice, the berceaux | they turn weeks after the old trees over them: still green in mid-October under golden crowns, yellow-green at the end of the month when the statues go into their cases, bare from about 20 November (`wallLeaves` in `vegetation/leafwall.js`) | [S: two Commons photos of the garden in autumn, the walls of the Gerbovy and Tsaritsyn squares], the dates [E] |
| the walls in winter | clipped linden behind the lattice, the berceaux | bare: a tangle of grey-brown shoots several layers deep, daylight coming through here and there, lumps of snow caught in it, snow along the level laths and in a ragged lip on top; over the berceaux only long stems and tied-in shoots | [E]: no photo of the garden in snow at hand |
| benches and bins | the 258 mapped benches and 217 bins | where the map puts them, but in front of the lattice: a bench within 1.15 m of a wall turns its back squarely to it and stands clear of the leaves (median step 0.3 m), a 2 m bench where the longer one has no room; a bin just past the end of its bench (`vegetation/benches.js`, used by the props placer in the whole city). The benches before the green walls are not the white `BN1` of `street.md` §10.1 but sofas of timber painted a light grey-green, 2.4 m long: a back of twenty sawn splats (two bulbs each) in two panels between broad rails, a plank seat on turned legs, arms that roll over at the end (model `bench_bn6`) | places [OSM], the step [E], the sofa [S: Commons photos of the Gerbovy square], sizes [E] by the mesh of the lattice behind it |
| gravel | every path and square inside the fences, from trellis to trellis | reddish-brown granite screenings `#9B8077`, redder and a little darker than the ochre `#B0957C` of the city's other park paths (`GRAVEL` in plan.js, drawn by `vegetation/ground.js`). The map draws each path as a ribbon with lawn beside it; in the garden the screenings fill the four squares, the main alley and the walks between the bosquets up to the foot of the clipped walls, so that lawn is laid as gravel there (`GRAVEL_ZONES` in plan.js, `src/world/geom/gravel.js`), and so is the edge of the wood where a wall steps back round a statue (`gravelZones`, `wood`). Lawn stays inside the bosquets, round the Crown fountain, in the parterre beds and in the Red garden | colour [S: eight Commons photos of the fountains, the Dovecote and the Coffee House, measured], in place of the [E] of the table above; no grass along the alleys [S: photos of the four fountains and of the main alley], the edges of the zones [M] |
| bark | all furrowed trees (linden, oak, elm, poplar, willow, maple) | dark fissures that run up the trunk, part and meet round narrow plates 3–5 cm wide and some 0.5 m long, with finer cracks across the plates, 1.2 cm of relief in the light (`createBarkTexture` in `src/world/vegetation/textures.js`, `BARK_RELIEF` in material.js) | [E] |
| kerb of the Karpiev pond | the foot of the grass banks, 4 m inside the mapped outline | a course of dark granite 0.4 m wide, 0.16 m over the water, the grass flush with its back edge; it turns the corners with the foot of the bank | line from [M], look [S: Commons photos of the pond], sizes [E] |
| booths | at the gates of the Neva fence and four more | the mapped 2.3 m huts are dark-green plank booths under a pyramid roof | place [M], look [E] |
| low fences | the mapped fence lines round the Karpiev pond (276 m); the two sides of the yard of the Dovecote | at the pond a diamond lattice between posts under a square rail, green, 1 m high; at the yard a white fence of open frames, 1.12 m high, between wide posts, with green benches on turned legs before it (`frames` in plan.js) | lines [M], look [S: photos of the Karpiev pond and of the Dovecote], sizes [E] |
| Menagerie pond (Менажерийный, or Bird, pond) | `summer-garden-menagerie.js`, outline [M] an oval 23 × 32 m at 2.5, −68.8 | an oval pool of still brown-green water 0.55 m under the lawn in a kerb of brick (`src/world/vegetation/pond.js`: the sky and the trees in it, yellow leaves on it from mid-September, ice in winter), in the middle a round island of brick with an octagonal pink-and-cream pavilion under a bell roof with a gilded duck; round it a fence of pink posts and cream rails, yellow bird houses on posts, clay pots on the kerb; a walker is stopped at the fence | outline [M], look [S: Commons photos of the pond], heights off the photo [E], the ice [E] |
| gates of the Neva fence | the three gates | stand open, as they do while the garden is: each leaf swung 85° into the garden, the way between them free, the leaf itself stops whoever walks into it | [E] |
| Coffee House | `summer-garden-coffee-house.js`, outline [M] 21.3 × 12.2 m, the middle 10 m stepping out 1.05 m | pale cream yellow, white trim, red-brown joinery, brown downpipes, eaves so deep that they stand in their own shade; three round-headed glazed doors in the middle of each long front, an aediculed window in each end bay, a frieze of thick wreaths and garlands, small lamps by the doors, a low attic with a relief, a flat grey-green dome; the gravel comes up to its walls. From May to October white café tables and chairs, clipped cones 3.1 m high in white tubs, and by the doors two cast-iron vases on three legs, 1.5 m high on a low block of dark granite (`vaseOf` in summer-garden/statuary.js), planted with hanging greenery, pink flowers and a dracaena | look [S: photo], heights and the short ends [E] |
| Dovecote (Голубятня) of the Aviary bosquet | `summer-garden-dovecote.js`, outline [M] 25.8 × 4.15 m, the middle 5.2 m stepping out | a low house of yellow boards: four wide glazed bays to each wing in oak frames between slim pilasters over a panelled dado, an arched skirt of roof over an oak door with a fanlight, over it a gable of boards with volutes and gilded garlands, the octagonal turret of pigeon holes under a dark bell roof with a gilded dove; white lanterns, tubs of clipped trees before the front | look [S: two photos], heights [E] off the photo, the back front [E] |
| Bird house (Птичник) opposite the Dovecote | `summer-garden-aviary.js`, outline [M] 24.0 × 2.25 m with a half-round bay | in the joinery of the Dovecote (`summer-garden/birdyard.js`): four cages of wire mesh a side between pilasters over a panelled dado, open to a boarded back with nest boxes, perches and boughs, doves, pheasants and a peacock in them, plank doors of oak in the ends, a low hipped iron roof, the round bay a cage under a bell roof | **no photograph was reachable**: all of it [E] but the outline |
| Tea House | `summer-garden-tea-house.js`, outline [M] 16.0 × 13.2 m | one storey of timber under a hipped roof whose eaves hide it from the ground: a footing of limestone 0.55 m under a dark slab, cobbles round it, gravel up to them; level boards of 8.6 cm, ochre `#E0C998`, white corner strips, a white boarded frieze 3.9–4.54 m, eaves 0.75 m out with flat blocks 0.68 m apart, zinc downpipes. Garden front (−z, to the Fontanka): a loggia of 8.2 m in five bays with four smooth Doric columns before a glazed oak screen, balusters in the outer bays, on each blank wing the carved ornament 2.9 m long (a thyrsus with a cone on each end and a ribbon about it, a wreath with a rosette, vine shoots crossing in loops). Entrance front (+z, to the main alley): a loggia of 6.5 m with two columns, a pair of doors with side lights, a double door in each wing, a memorial plate by the right corner, a half-round dormer. Short ends: double doors of oak in white casings, a step. White curtains behind the panes | both fronts, one short end, their sizes by vanishing points and the mapped length [S: Commons photos “230.” and “231. St. Petersburg. Pavilion Tea house in the Summer Garden.jpg”]; the ornament, the boards and their hue [S: Commons photo “Tea house. Summer garden.jpg”]; which front looks where: the low autumn sun stands on the entrance front and the end together [S, by reasoning]; the other short end [E]; the lines of the plate that cannot be read are left out |

Not built yet: the Small Orangery and the service yard are still generic houses; Cupid and Psyche (ЛС-78) has no
model.

**Must get right.** (1) The Neva fence: black-and-gold lace between granite columns with vases. (2) White statues
in green shade along straight alleys. (3) It is a garden of straight lines, not a park. (4) The small yellow
Summer Palace at the corner by the water.

---

### 3.17 `field-of-mars` — Марсово поле

**Facts.** The former parade ground of the guards, since 1917 a memorial garden. Memorial to the Fighters of the
Revolution: Lev Rudnev, 1917–1919; garden: Ivan Fomin, 1920–1926; eternal flame: 1957 [S:W].

**Position.** Label point 59.9436, 30.3318. A rectangle ≈ 420 × 220 m, ≈ 9 ha [S:W for the area], long axis ≈ 70°.
Bounded by the Moika and the Mikhailovsky Garden (south), the Swan Canal and the Summer Garden (east), Millionnaya
Street and Suvorov Square (north), the Pavlovsky Barracks (west).

**The memorial** (59.94360, 30.33173 [M]).

| element | value | mark |
|---|---|---|
| plan | a square ring of wall, ≈ 53 m outside (perimeter 211 m), open in the middle of each side | [M], openings [K] |
| walls | stepped stacks of rectangular **pink and grey granite blocks**, ≈ 3 m high at the corners stepping down to ≈ 1.2 m at the openings, ≈ 3.5 m thick | [E]; material [S:W] |
| inscriptions | eight texts by Anatoly Lunacharsky carved on the end faces of the walls beside the openings | [S:W] |
| graves | 12 flat granite slabs with names inside the ring | [S:W] |
| **eternal flame** | 59.94357, 30.33186 [M]; in the centre, a low square granite frame ≈ 2 m with a gas flame ≈ 0.5 m high, burning always | [S:W], sizes [E] |

The granite came from a demolished warehouse (the design was called "Ready stones") [S:W], so the blocks are big,
plain and of several shades: `#A8938B`, `#8E8782`, `#9A7F78`.

**The garden.** Flat lawn cut by gravel paths: a cross through the memorial, the two diagonals, and a perimeter
walk. Low clipped shrubs, **lilac in masses** (it flowers in late May), few tall trees, so the sky is wide.
Sixteen tall four-lantern lamps taken from the old Nikolaevsky Bridge stand along the paths since 1934 [S:W].
In summer people lie on the grass.

**Around it.**
- West: the **Pavlovsky Barracks** (Vasily Stasov, 1817–1821; outline 158 × 116 m [M]): a three-storey yellow
  Empire facade the whole width of the field, with a 12-column Doric portico in the centre under a stepped attic
  with trophies, and a six-column portico at each end.
- North: **Suvorov Square** with the **monument to Suvorov** (59.94590, 30.32988 [M]; Mikhail Kozlovsky, 1801).
  Not a portrait but the god Mars: a young warrior in Roman armour and plumed helmet, sword raised in the right
  hand, a shield in the left covering a three-sided altar with a papal tiara and crowns. Bronze, 3.4 m, on a
  round pink granite pedestal with a bronze plaque held by two winged figures: «Князь Италійской Графъ Суворовъ
  Рымникской. 1801 г.» [S:O] (the same reading as §4.5 and as the Wikipedia article; an "-скій" spelling also
  circulates, so check a photograph before modelling the letters). 7.8 m in all [K]. Behind it Trinity Bridge begins.
- North-west corner: the Marble Palace (§4.2).

**Must get right.** (1) Emptiness: a huge flat lawn with a wide sky in the middle of a dense city. (2) The square
of granite blocks with a living flame. (3) Lilac and gravel. (4) The long yellow barracks wall along one side.

---

### 3.18 `smolny` — Смольный собор

**Facts.** 1748–1764, Bartolomeo Francesco Rastrelli, Elizabethan Baroque; interior finished by Vasily Stasov in
1832–1835 [S:W]. The church of a convent founded by Empress Elizabeth. Rastrelli's 140 m bell tower over the gate
was never built [S:W]. It stands at the eastern edge of the centre where the Neva bends, alone against the sky.

**Position.** centre [M] 59.94890, 30.39539 · osm `-2864743` · axis 92°: the west front faces 272° (Rastrelli
Square and Shpalernaya Street), the altar end faces the Neva.

| dimension | value | mark |
|---|---|---|
| height | 93.7 m | [S:W] |
| outline | 76 × 57 m | [M] |
| cross on the central dome | 6 m | [S:W] |
| domes | 5 | [S:W] |

**Parts from the ground up** (levels [E]).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | lower tier | 0–15 | a Greek-cross block with re-entrant corners; **bundles of white columns** (three at each corner, pairs between) on tall pedestals; windows with rich white surrounds, cherubs, broken pediments |
| 2 | upper tier | 15–28 | the same order repeated, smaller; curved broken pediments over each arm of the cross; gilded cartouches |
| 3 | central drum | 28–62 | very tall, in two stages, ≈ 18 m across, with long windows between paired columns and big volute buttresses at its foot |
| 4 | central dome | 62–80 | a steep helmet-shaped dome with oval dormers (lucarnes) and ribs |
| 5 | lantern, onion, cross | 80–93.7 | |
| 6 | **four turrets** | 28–70 | this is the trick: the four smaller domes are not on the roof corners but are **two-storey open bell towers pressed against the central drum on its diagonals**, each ending in its own onion dome. The five domes therefore read as one tight upward-rushing cluster |

**Materials.** Walls `#86B6DC` (soft sky blue [S:W for the name]), all columns, frames and ornament `#F4F1E8`,
domes `#8C9298` (grey [S:W]) with gilded garlands, gilded small onions on top and gilded crosses, roofs grey.

**The convent.** Around the cathedral, at ≈ 60 m distance, four two-storey ranges form a square broken into a
Greek-cross outline [S:W], in the same blue and white, with **a single-domed church at each of the four inner
corners** (each ≈ 45 m high [E]) repeating the cathedral in small. The cathedral is seen rising out of this ring.
In front (272°): a formal square with lawn, then Rastrelli Square. To the south: the Smolny Institute (§4.6).

**Must get right.** (1) Blue and white. (2) Five grey domes bunched together, the four small ones hugging the
drum. (3) Columns in clusters that make every corner ripple. (4) It is tall and narrow: height 1.2 × its width.

---

### 3.19 `mariinsky` — Мариинский театр

**Facts.** 1859–1860, Alberto Cavos, on the site of a burnt circus-theatre; enlarged and given its present front by
Viktor Schröter in 1883–1886 and 1894–1896 [S:W, S:Q]. The opera and ballet house.

**Position.** centre [M] 59.92549, 30.29608 · osm `-1690283` · the main front faces ≈ 73° onto Teatralnaya Square,
towards the Conservatory; the back and south side lie along the Kryukov Canal. Outline 147 × 83 m [M] (the long
dimension is along the canal and includes workshops added later; the front on the square is ≈ 85 m [E]).

**Parts** (all [E] unless marked).

| # | part | detail |
|---|---|---|
| 1 | front block | four storeys [S:O], ≈ 22 m to the cornice. Centre ≈ 40 m wide, projecting ≈ 5 m, with a ground-floor **arcade of five arches** as a carriage porch; above it two floors of tall round-headed windows between pilasters, then a low attic floor |
| 2 | side blocks | a little lower, recessed, the same round-headed windows in three tiers |
| 3 | auditorium drum | behind the front, the horseshoe auditorium rises as a broad low **polygonal drum ≈ 35 m across** with round windows, covered by a shallow ribbed dome, top ≈ 32 m |
| 4 | lantern | on the dome a small turret with a weathervane in the form of a **lyre** |
| 5 | stage house | a plain box behind the dome, ≈ 34 m high |

**Materials.** Wall `#A6C8AC` (pale green; `olive` in OSM [S:O]), pilasters, frames and cornices `#F4F1E8`, dome
and roofs `#6E7478`.

**Around.** Teatralnaya Square is all asphalt and tram tracks; the Conservatory (1896) faces the theatre, with
seated monuments to Rimsky-Korsakov and Glinka beside it. West across the Kryukov Canal, joined by an enclosed
footbridge at upper level: **Mariinsky-2** (2013, Jack Diamond; outline 154 × 82 m [M], 19 m to the main roof
[S:O], stage tower ≈ 37 m [E]): a flat-roofed box in beige limestone `#D8C9A8` with tall glass bay windows and a
glazed corner. Model it as modern and plain; locals dislike it and that is authentic.

**Must get right.** (1) Pale green with white. (2) The low dome over the hall with the lyre. (3) The arcade porch
on the square. It is a modest building; do not make it grander than it is.

---

### 3.20 `nikolsky` — Никольский морской собор

**Facts.** 1753–1762, Savva Chevakinsky, Elizabethan Baroque [S:W]. The sailors' cathedral, never closed in Soviet
times. With its detached bell tower reflected in the Kryukov Canal it is the most painted view in Kolomna.

**Position.** cathedral: centre [M] 59.92251, 30.30010, osm `-3290873`, axes 66° / 156° (altar towards 66°).
Bell tower: 59.92213, 30.29836, osm `-3290835`, 11.3 × 11.3 m [M], standing alone ≈ 105 m west of the cathedral on
the canal embankment.

| dimension | value | mark |
|---|---|---|
| plan | an equal-armed cross inscribed in 50 × 50 m | [M] |
| cathedral height | ≈ 52 m to the central cross [K]; the Wikipedia article says 64 m [S:W], OSM 46.5 m [S:O] | |
| bell tower height | 54 m (title of the restoration report cited in [S:W]); the article body says 74 m, which I take to be an error; OSM 60 m | |
| domes | 5, gilded | [S:W] |
| bell tower tiers | 4 + spire | [S:W] |

**Cathedral, from the ground up** (levels [E]).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | lower floor | 0–9 | (the lower church) plain, rusticated, low windows |
| 2 | upper floor | 9–21 | tall round-headed windows; white **Corinthian columns in bundles of three at the outer corners** of each arm and in pairs between the windows [S:W for "bundles"]; ornate white surrounds with cherub heads and garlands; a wide entablature [S:W] |
| 3 | balconies | at 9 | on three arms of the cross a balcony with a **patterned wrought-iron railing** [S:W] |
| 4 | five drums | 21–38 | the central one octagonal ≈ 12 m across, four smaller ones over the corners between the arms; long windows, pilasters |
| 5 | five domes | 38–52 | Baroque domes: a hemisphere, a waist, then a small onion; **all gilded**, with gilded crosses |

**Bell tower.** Four tiers diminishing upward: (1) square, rusticated, with a door, 0–12 m; (2) square with paired
columns at the chamfered corners, 12–24; (3) open belfry with columns, 24–34; (4) a small round drum with clock
faces, 34–40; then a small gilded dome and a thin **gilded spire** to 54 m. Same blue and white.

**Materials.** Wall `#86BFE0` (light blue; OSM has the more saturated `#6CCBEC` [S:O]), columns and ornament
`#F4F1E8`, domes and spire gilded, roofs `#6E7478`.

**Around.** A garden of old oaks and lindens inside a low iron fence; in it the Tsushima obelisk (59.92268,
30.29878 [M]; 1908 [S:W]): a grey granite needle ≈ 9 m with a bronze eagle on top. The Kryukov and Griboedov
canals meet here: from Pikalov Bridge, 150 m south-east, seven bridges are visible at once.

**Must get right.** (1) Blue walls, white columns, **gold domes**: three colours. (2) The separate slim bell tower
at the water. (3) Triple columns at the corners. (4) Trees all round: it is seen through branches.

---

### 3.21 `trinity` — Троице-Измайловский собор

**Facts.** 1828–1835, Vasily Stasov, Empire [S:W]. Regimental church of the Izmailovsky Guards. Its blue dome is
the mark of the south-west of the centre. The main dome burned in 2006 and was rebuilt by 2010 [S:W].

**Position.** centre [M] 59.91647, 30.30585 · osm `-16834195` · true east–west (axis 89°), altar to the east.

| dimension | value | mark |
|---|---|---|
| height | 80 m | [S:W], [S:O] |
| plan | equal-armed cross inscribed in 73.6 × 73.3 m | [M] |
| main dome diameter | ≈ 26 m | [K] |
| porticos | 4, each of 6 Corinthian columns | [S:W] |
| domes | 5 | [S:W] |

**Parts from the ground up** (levels [E]).

| # | part | from–to, m | detail |
|---|---|---|---|
| 1 | granite plinth and steps | 0–2 | |
| 2 | four arms | 2–24 | smooth white walls, one tier of large round-headed windows; under the cornice a sculpted **frieze of garlands and wreaths** |
| 3 | four porticos | 2–24 | one at the end of each arm: six Corinthian columns H ≈ 15 m, D ≈ 1.5 m, no pediment: a flat attic instead. In niches beside the doors bronze angels [S:W] |
| 4 | four small domes | 24–45 | **one over each arm of the cross**, on the axes, not on the diagonals: low drum, hemispherical dome ≈ 11 m across |
| 5 | central drum | 24–52 | ≈ 28 m across, ringed by 24 engaged Corinthian columns with windows between |
| 6 | central dome | 52–72 | plain hemisphere ≈ 26 m across |
| 7 | lantern and cross | 72–80 | gilded cross |

**Materials.** Walls and columns `#F0EDE4` (white), domes `#2F4F9E` (ultramarine) **sprinkled with gilded stars**
≈ 0.5 m across in a regular diagonal grid (colours by order of Nicholas I [S:W]), crosses and ribs gilded.

**Column of Glory** (59.91647, 30.30709 [M], 80 m east of the cathedral on Izmailovsky Prospekt): 1886 (D. Grimm),
taken down in 1929–1930, rebuilt 2001–2005 and reopened on 1 October 2005 [S:W]. A column faced with **captured
Turkish cannon barrels standing upright in five tiers** [S:W], each tier a ring of barrels, on a grey granite
pedestal, with a Corinthian capital and a winged Victory holding out a laurel wreath. **The number of barrels is
not settled**: 108 in the cathedral's Wikipedia article, 104 in the Encyclopedia of St Petersburg, 128 for the
replica and 140 for the original monument in other accounts (which probably count the guns that stood round the
base), and one source gives six tiers. Build five rings of about 21 barrels [E] and do not show a count to the
player. Height 28.76 m in all, of which the pedestal 5.33 m and the statue 4.6 m (fact-checked, several sources
agree). Dark green-bronze `#3F5A4C`.

**Must get right.** (1) White body, deep-blue domes with gold stars. (2) One huge dome and four small ones on the
arms of the cross. (3) Four identical six-column porticos. (4) The cannon column in front.

---

### 3.22 `aurora` — Крейсер «Аврора»

**Facts.** Protected cruiser of the Diana class, laid down 1897, launched 1900, in service 1903; fought at
Tsushima; her blank shot on 25 October 1917 signalled the storming of the Winter Palace. Museum ship since 1956
[S:W].

**Position.** centre [M] 59.95542, 30.33781 · osm `-3272566` · moored at the Petrogradskaya Embankment at the head
of the Bolshaya Nevka [S:W], hull axis 156° ↔ 336° [M], the quay along her west side. **The bow points to 156°**,
upstream towards the Neva, so the starboard side is to the quay [K, not verified: if a photograph shows otherwise,
turn her round]. On the quay behind the bow: the Nakhimov Naval School, a blue-and-white Petrine-revival building
with a tall spire-roofed tower.

| dimension | value | mark |
|---|---|---|
| length overall | 126.8 m | [S:W] |
| beam | 16.8 m | [S:W] |
| draught | 6.4 m | [S:W] |
| keel to upper deck amidships | 11.8 m → freeboard ≈ 5.4 m | [S:W] |
| displacement | 6,731 t | [S:W] |
| funnels | 3 | [S:W] |
| masts | 2 | [S:Q] |
| guns shown | 14 × 152 mm (the 1917 fit) | [K]; 14 from 1915 [S:Q] |

**Hull.** Long and narrow (7.5 : 1). A **ram bow**: the stem slopes *forward* below the waterline and is nearly
vertical above. A raised forecastle over the first quarter of the length (≈ 2.5 m higher than the main deck), then
a flush deck to a rounded cruiser stern. Two rows of round portholes. Slight tumblehome: the sides lean inward
towards the top.

**Deck, bow to stern** (positions as a fraction of the length from the bow; heights above water) [E].

| at | item |
|---|---|
| 0.00 | jackstaff with the jack; on the stem a big relief of the order badge |
| 0.07 | **the bow gun** on the forecastle: the 152 mm gun that fired in 1917, with a brass plate; anchors on the bow flare |
| 0.17 | conning tower and an open bridge on stilts, wings out to the ship's sides, top ≈ 13 m |
| 0.20 | **foremast**: a slender pole ≈ 40 m, one round platform (top) at 18 m, two yards, raked 3° aft |
| 0.28, 0.42, 0.56 | **three funnels**: tall, thin, slightly oval, ≈ 2.6 m across, tops ≈ 22 m, raked 3° aft, each with stays; between them big curved-cowl ventilators |
| 0.25–0.65 | ship's boats on davits along both sides, 5 per side, and two steam launches |
| 0.10–0.85 | **broadside guns**: 6 per side, each a 152 mm barrel ≈ 6.8 m long on a pedestal behind a curved shield, pointing outboard |
| 0.72 | **mainmast**, the same as the foremast |
| 0.80 | aft bridge with searchlight |
| 0.92 | stern gun |
| 1.00 | ensign staff with the St Andrew's flag: white with a blue diagonal cross |

**Colours** [K: from memory of the present museum scheme, not verified today].

| part | hex |
|---|---|
| hull above water, superstructure, guns | `#8E9496` (naval "ball" grey) |
| waterline band and what shows below it | `#1E1F20`, then `#7A2E26` |
| funnels, masts, ventilator cowls | `#D8B45A` (buff yellow) with `#1E1F20` tops on the funnels; cowl mouths red inside |
| decks | `#A98B62` (scrubbed planking) |
| boats | white with varnished wood |

Two gangways lead from the quay to the ship's side; a string of signal flags runs over the mastheads on holidays.

**Must get right.** (1) Three tall thin funnels and two masts. (2) The ram bow. (3) Guns along the sides and the
one famous gun on the forecastle. (4) Grey hull, buff funnels with black tops.

---

### 3.23 `anichkov-bridge` — Аничков мост

**Facts.** Present bridge 1841, engineers Ivan Buttats and Alexander Reder; sculptures by Pyotr Klodt, 1841–1850
[S:B]. Carries Nevsky Prospekt over the Fontanka. The four "Horse Tamers" are the best-loved sculptures in the
city.

**Position.** centre [M] 59.93325, 30.34337 · roadway axis 104° (Nevsky); the Fontanka flows under it roughly
north to south.

| dimension | value | mark |
|---|---|---|
| length | 54.6 m [S:W], [M]; 50 m between abutment backs [S:B] | |
| width | 38.2 m between railings [S:B]; 37.9 m [K] | |
| spans | 3 shallow brick vaults faced with **pink granite** | [S:B] |
| sculptures | 4 bronze groups on granite pedestals at the four corners | [S:B] |

**Structure.** Three low segmental arches (≈ 12.5 m each, rise ≈ 2 m [E]) on two river piers with rounded
cutwaters, everything faced with pink granite `#A8938B`. The deck is as wide as the avenue and almost level: from
the street you hardly notice you are on a bridge, except for the horses.

**Railing** (cast iron, painted **grey-green `#717B69`**, two frontal photographs of the panels, `street.md` §8.3, not
black and not the emerald it seems from afar; ≈ 1.05 m high): a copy of Schinkel's Palace
Bridge in Berlin [S:B]. A closed parapet, not an open grille: a plinth, a broad moulded handrail, and between flat
pilasters **pierced panels** ≈ 1.6 × 0.66 m in a border of **meander** with a rosette in each corner. Panels alternate:
a pair of **seahorses** (horse front, coiled scaled fish tail) holding a trident between them, and a pair of seated
**mermaids** holding up a **shell**, their scaled tails rolling away to both sides. About eight panels between a pedestal
and the nearest pier. On the river piers the railing is broken by a low post of pink granite, and beside the pedestals it
curves out round small granite balconies.

**The Horse Tamers.** Each group: one naked youth with a cloth, one horse ≈ 1.25 × life size; group ≈ 3.4 m high
on a pedestal of pink granite 3.05 × 1.9 m and 1.95 m high (measured on photographs, see the note below; the earlier
4.0 × 2.4 × 2.6 was too big). Dark bronze `#3B3A33`, in daylight a grey olive `#4E4A40`. Positions are OSM nodes [M], names from
[S:W]. The corner table below is consistent with both published readings of the story (fact-checked: the two
1841 groups with a standing youth are the western ones, the fallen and the kneeling youth are the eastern ones);
only the order of reading differs. The article on the bridge reads it **anticlockwise from the south-west
corner** ("the beginning of the taming") to the north-west one (the youth walking calmly beside the horse); the
order of making was north-west, south-west (both by 1841), then the two eastern groups (1850). The pose notes in
the table follow the order of making, so under the first reading the north-west group is the end of the story,
not its beginning: keep the poses, they describe the bronzes either way.

| corner | position | group | pose |
|---|---|---|---|
| north-west | 59.93348, 30.34305 | "Horse with a walking youth" | the horse rears, the youth strides beside it holding the bridle short with both hands; the contest is undecided |
| south-west | 59.93314, 30.34287 | "Youth taking the horse by the bridle" | the horse rears higher, head thrown back; the youth, feet braced wide, hauls on the rein with his whole weight |
| south-east | 59.93304, 30.34367 | "Youth thrown down by the horse" | the youth is on the ground on one hip, one arm propping him, the other still gripping the rein; the horse towers over him |
| north-east | 59.93338, 30.34388 | "Youth reining in the horse" | the youth kneels on one knee and holds the rein with both hands; the horse is nearly mastered |

**Horseshoes and facing** (settled on photographs of all four corners): the two **western** groups (1841) face
**west**, the two **eastern** ones **east**, always away from the middle of the bridge, the youth always on the side of
the roadway. The raised hooves of the **western** pair carry shoes, those of the **eastern** pair do not. The legend fits
that: the horses that look "towards the Admiralty" are shod, those on their way to the forges of Liteyny Prospekt are
not. (This dossier used to say the opposite of the shoes.) The
pedestal of the north-west group keeps the scars of a 1941 shell and a bronze plaque about them (1972) [S:W].

**Around.** South-west: the Anichkov Palace and its garden. South-east: the red Beloselsky-Belozersky Palace
(§4.3). Tour boats leave from the pier under the north-west corner (102 m long [M]).

**Must get right.** (1) Four rearing horses with youths, one at each corner, all different. (2) The mermaid and
seahorse railing. (3) Pink granite arches low over the water. (4) The red palace as a backdrop.

**What the photographs say** (wave 4; Commons photographs of every group from two to four sides; the sculpts of
`scripts/horse-tamers/` follow them).

| | NW, walking youth | SW, by the bridle | SE, thrown | NE, on one knee |
|---|---|---|---|---|
| horse | goes up lightly, head in, tail out behind | rears high, neck arched back, ribs showing | nearly upright, head drawn down and round to the youth, mane in tousled strands | forelegs folded, head wrenched round to the youth |
| on its back | a **lion's skin**, paws and tail hanging | bare | a thin flat girth, two long panels of cloth | a cloth tied by a rope |
| youth | strides, looks up at the horse, a hand at the bridle | both hands on the bridle, legs braced, a cloak streaming from the fist | on the ground, one leg under him, one arm propping him, the rein in the raised hand | down on one knee, a rope in both hands |
| hooves | shod | shod | bare | bare |

Pedestals: plain blocks of pink granite with sharp edges, **no mouldings**, 3.05 × 1.9 × 1.95 m; the bronze slab of the
group (1.4 × 2.44 × 0.22 m) stands on them. Group with slab ≈ 3.0 to 3.6 m. On the slab in relief «Лепил и отливал
барон Пётр Клодт в 1841 году» (west), «Лѣпилъ и отливалъ баронъ Клодтъ 1849 года» (north-east). The scars of the
shell are on the face of the north-west pedestal, up to 15 cm deep; the bronze plaque (V. A. Petrov, December 1972):
«Это следы одного из 148478 снарядов, выпущенных фашистами по Ленинграду в 1941—44 г.г.».

**The build of the horses and what they carry** (read off the same photographs, shares of the length of the head from poll to
muzzle, seen from the side): gaskin 0.55, hind cannon 0.40 with its tendons, forearm 0.35, fore cannon 0.24 (in the picture, taken from below,
where the legs are nearer the lens than the head; against the calf of the youth beside them: gaskin 1.0, hock 0.93, hind cannon 0.61); quarters wide enough for the thighs to touch, a
thick hock, the pastern never wider than the hoof. The **tail** is one full mass in an S, widest in the middle, cut by many
fine parallel grooves; the **mane** one sheet with pointed locks, a ragged fringe on the crest. The **lion's skin** lies close:
short curled wool of one grain, a torn edge flat on the flank, a hind paw as wide as a hand is long. The **cloths** are soft wool: on
the south-east it falls from the girth in deep folds and breaks on the slab, on the north-east it rolls over the back behind the
youth and crosses his left thigh. **By night** the bronze stays dark brown, nearly black, with warm lights from below only on what
faces the lamps, and the granite under it stays pink-grey, never the brightest thing on the bridge.

The panels of the railing, read off two frontal photographs: the **seahorses** have a crest of thorns for a mane, webbed
feet, one on the yoke of the trident and one on the sill, a scaled coil that rises over itself to a leafy fluke; the
trident is a flat square bar with barbs. The **mermaids** are heavy, seated, hair parted and rolled over the ears, one arm
propped behind, the other lifting the shell (two tiers of flutes, a hinge rolled up at both ends, fingers over it), two
tails with a fluke each. Rosettes of twelve petals about a button. They are sculpted by `scripts/horse-tamers/groups/rail-*.js`
and laid out by `src/world/embankments/anichkovRail.js`, one bay = one panel of each kind.

---

### 3.24 `moskovsky-station` — Московский вокзал

**Facts.** 1844–1851, Konstantin Thon, neo-Renaissance; terminus of the railway to Moscow, where the Leningradsky
station is its twin [S:W]. Thon borrowed the form of a West European town hall: the clock tower marks the entrance
[S:W].

**Position.** centre [M] 59.92961, 30.36231 · osm `-2404499` (outline 143 × 132 m includes later halls). The main
front faces ≈ 350° onto Vosstaniya Square and is ≈ 95 m long, slightly bent to follow the building line [M, S:Q];
the west side runs 109 m along Ligovsky Prospekt [M].

**Parts** (levels [E]).

| # | part | detail |
|---|---|---|
| 1 | ground floor, 0–8 m | smooth plaster; eleven bays on the straight front in groups 1 + 3 + 3 + 3 + 1, single engaged Corinthian columns between them and **coupled columns between the groups**; in every bay **a pair of round-headed windows under one wide arch**, a colonnette and a roundel in the tympanum: the Venetian palazzo motif; wooden doors in the middle three, an open passage in the last bay; a full entablature above [S:P] |
| 2 | first floor, 8–14 m | a pair of **rectangular** windows a bay under one small cornice, a panel below the sill, engaged Corinthian columns as below [S:P] |
| 3 | cornice and panelled attic, 14–17 m | 17 m [S:O]; on it, on an iron frame, the letters **«МОСКОВСКИЙ»** left of the tower and **«ВОКЗАЛ»** right of it, blue-grey, serifed, ≈ 1.8 m [S:P] |
| 4 | **clock tower**, to ≈ 33 m | on the centre axis: a railed foot, two square tiers [S:Q], the lower with one pedimented window a side, the **upper with the round clock** ≈ 2.5 m on each side, a parapet, a low dark roof and a flagpole [S:P] |
| 5 | bent ends | three plain rows (small round-headed windows, square ones, tall ones under little cornices), a pilaster at each bend, a low iron roof with a row of chimneys, a little lower than the front [S:P] |

[S:P] = street photographs of 2016–2026 (KartaView), looked at in December 2026; they correct an earlier version of this table,
which had the arches on the first floor, the clock on the lower tier and an open belvedere above it.

**Materials.** Wall `#E3C99C`, a pale cream-yellow: "yellow-sand" since 2003; before that it was light turquoise-green [S:W].
Columns, arches and trim `#ECE4D2`. Roof `#6E7478`.

**Vosstaniya Square.** A traffic circle. In the centre the obelisk «Городу-герою Ленинграду» (§4.3). On the
north-west corner the round **metro pavilion** "Площадь Восстания" (1955, `ploshchad-vosstaniya-metro`, §4.3): a yellow
rotunda with a colonnade, a small dome and a spire. On the north side the Oktyabrskaya Hotel with the rooftop letters **«ГОРОД-ГЕРОЙ
ЛЕНИНГРАД»**. Trolleybus wires everywhere; taxis; people with suitcases.

**Nevsky Centre.** North of the metro pavilion, Nevsky 114–116 and 140 m of ulitsa Vosstaniya, a shopping centre of 2010 behind
rebuilt tenement fronts (`nevsky-centre`): a brick-pink corner house with pale pilasters, a narrow yellow one, a long beige-grey
one with a balustrade and a pediment, over them a grey iron mansard with dormers and a storey of dark glass [S:P].

**Must get right.** (1) A row of wide arches below, rectangular windows above, a clock tower in the middle. (2) Paired
windows on both floors; the clock high up, the letters on the roof. (3) It
closes the long straight of Nevsky, 3.1 km from the Admiralty spire [M], together with the obelisk.

---

### 3.25 `nevsky-lavra` — Александро-Невская лавра

**Facts.** Monastery founded by Peter I in 1710; one of two lavras in Russia. Ensemble planned by Domenico
Trezzini, built 1717–1790: a Baroque quadrangle with a classical cathedral in the middle of its east side [S:W].
Nevsky Prospekt was cut to connect it with the Admiralty and ends at its gate.

**Position.** Trinity Cathedral: centre [M] 59.92111, 30.38865, osm `28808840`. Monastery quadrangle ≈ 250 × 200 m,
long axis 156°, on the left bank of the Neva behind the little Monastyrka River, which is crossed by two small
bridges.

| building | architect, date [S:W] | outline [M] | appearance |
|---|---|---|---|
| **Trinity Cathedral** | Ivan Starov, 1776–1790 | 76.8 × 44.4 m, axis 68°, west front faces 248° into the courtyard | early classicism: a **six-column Roman Doric portico** with a pediment; **two square two-tier bell towers** flanking the front, ≈ 42 m [E]; a large hemispherical dome on a tall drum with 16 windows over the crossing, top ≈ 60 m [E]; over the door a relief. Wall `#E9D9A3`, columns white, dome and roofs `#5F6468`, crosses and bell-tower finials gilded |
| Annunciation Church | D. Trezzini, T. Schwertfeger, 1717–1724 | north-east corner | the oldest part: Petrine Baroque, two storeys, pilasters, one dome on an octagon |
| Fyodorovskaya Church and range | P. Trezzini, 1742–1767 | 120 × 83 m | south-east corner, mirror of the Annunciation |
| Metropolitan's House | M. Rastorguev, 1756–1764 | 247 × 35 m, the west side | Baroque, the centre with a curved pediment |
| north and south ranges with corner towers | M. Rastorguev, 1756–1771 | 121 × 56 m, 130 × 24 m | two storeys; at the corners the square **Sacristy and Library towers** with Baroque domes |
| **Gate Church** | I. Starov, 1784–1786 | 24.9 × 9.8 m at 59.92319, 30.38647 | the entrance from the square: an arch through a small classical church with a dome and paired columns, yellow and white |

All the Baroque ranges are painted **dark red with white trim**: wall `#B8574B`, pilasters, window frames and
cornices `#F4F1E8`, roofs grey. The courtyard is a garden with old trees and a cemetery.

**Approach.** From Alexander Nevsky Square through the Gate Church, then 200 m along a walled lane between two
historic cemeteries (to the left the Lazarevskoye, 18th century; to the right the Tikhvinskoye, where Dostoevsky
and Tchaikovsky lie: yellow walls ≈ 3 m, monuments and trees visible above), over the bridge and into the
quadrangle.

**Alexander Nevsky Square.** Round, with the bronze **equestrian monument to Alexander Nevsky** (59.92360,
30.38536 [M]; 2002; V. Kozenyuk, A. Palmin and others, architects V. Popov and G. Peychev): the prince in mail, helmet
and cloak on a walking horse, right foreleg raised; the long spear with a pennant upright in his **left** hand, the open
right hand stretched out over the ground; 8.85 m in all, the group 5.11 m, the pedestal 3.74 m [S: ru.wikipedia, photos].
The pedestal: a battered die of pinkish-grey granite on a terrace of three steps, a stepped niche with a granite cross
front and back, bronze reliefs on the flanks (2005: the battle of the Neva, the carrying of the relics), a round court
with a lawn and a low iron railing between granite posts. Behind it the hotel "Moskva" (a long 1970s slab) and the approach to
Alexander Nevsky Bridge.

**Must get right.** (1) Red-and-white Baroque ranges around a green court. (2) The pale classical cathedral with
two towers and a dome in their midst. (3) The gate church as the end of Nevsky. (4) Quiet: trees, graves, crows.

---

### 3.26 `new-holland` — Новая Голландия

**Facts.** A man-made triangular island of 7.8 ha [S:W], created in 1719–1721 by two canals for the navy's timber
stores. Brick warehouses from 1765 by Savva Chevakinsky and Jean-Baptiste Vallin de la Mothe; closed naval land
for 250 years, opened as a public park in 2016 [S:W].

**Position.** Label point 59.9296, 30.2871. Bounded by the Moika (south-east), the Kryukov Canal (north-east) and
the Admiralty Canal (north-west). The buildings ring the edge; the middle is open.

| element | value | mark |
|---|---|---|
| **the Arch** | 59.92836, 30.29064 [M]; 23 m high, span a little over 8 m; 1779–1787, on Vallin de la Mothe's idea | [S:W], [S:O] |
| timber warehouses | two ranges along the Kryukov side and the Moika side, outlines 147 × 130 m (an L) and 149 × 46 m; 20 m high | [M], [S:O] |
| inner basin (the "Kovsh") | a rectangular pond ≈ 80 × 65 m joined to the Moika by a canal that passes under the Arch | [S:W], size [E] |
| "the Bottle" | 59.92939, 30.28783; a ring-shaped former naval prison, outer diameter 58 m, 3 floors, round court ≈ 26 m; Alexander Staubert, finished 1829 | [M], [S:W] |

**The warehouses.** Very long three-storey ranges of **bare red brick, never plastered** [S:W]: wall `#9C4F3D`,
plinth and string courses of grey granite, a plain white cornice. The facade is an arcade of tall round-headed
blind arches, one per bay (bay ≈ 6 m), each holding a door below and windows above. **The corners of the island
are rounded**: the range bends through a quarter circle of ≈ 15 m radius.

**The Arch.** A gateway for barges, not people: it spans the canal. A plain brick wall the height of the
warehouses with one tall round-headed opening rising from the water; on each side of the opening a **pair of
giant Tuscan columns of pink granite**, three-quarters round, ≈ 13 m tall, carrying a heavy granite entablature;
above, a second smaller arch (a lunette) and a plain brick attic. Brick, granite and water: no ornament at all.
It is the best piece of early classicism in the city and is seen from the Moika embankment at 20–40 m.

**Inside today.** Lawns, a herb garden, a wooden ship-shaped playground ("Frigate"), the low brick Forge and the
Commandant's House as cafés, the Bottle with shops around its court [S:W], an ice rink in winter. Modern slim lamp
posts; gravel and timber paths.

**Must get right.** (1) Red brick, unplastered, in a city of painted stucco. (2) The tall arch with granite columns
standing in the water. (3) Rounded corners. (4) The round "Bottle".

---

### 3.27 `mosque` — Соборная мечеть

**Facts.** 1909–1920, Nikolai Vasilyev with Stepan Krichinsky and Alexander von Hohen; northern Art Nouveau with
Central Asian forms, the ornament taken from Gur-Emir and Shah-i-Zinda in Samarkand [S:W]. When opened it was the
largest mosque in Europe outside Turkey.

**Position.** centre [M] 59.95519, 30.32390 · osm `28712430` · long axis 163°, which is the direction of Mecca from
here; the south end is on Kronverksky Prospekt, the east side on Konny Lane. Seen from Trinity Bridge together with
the fortress. OSM building parts give the layout [M]: the dome (⌀ 16.6 m, from 22 to 39 m) sits over the
**southern** half; the two minarets (22 to 48 m) stand 26 m apart, 25 m north of the dome's centre, so they flank
the **northern** end. From the avenue you therefore see the dome first and the minarets behind it, one at each
side.

| dimension | value | mark |
|---|---|---|
| plan | 45 × 32 m [S:W]; outline 47 × 36 m [M] | |
| dome height | 39 m | [S:W] |
| minarets | 2, each 48 m | [S:W] |
| capacity | 5,000 | [S:W] |
| wall cornice | 22 m | [S:O] |

**Parts.**

| # | part | detail |
|---|---|---|
| 1 | body | a three-storey block faced with **rough-hewn grey granite** in irregular courses: wall `#8F8D89`, joints `#5C6064`. Windows grouped in tall pointed-arch recesses; carved granite bands of geometric ornament and Arabic script |
| 2 | **dome** | over the southern half, on a cylindrical drum 16.6 m across [M] banded with blue tiles and white script; the dome is a tall bulb, slightly wider than the drum, with ≈ 60 round **vertical ribs**; clad in **turquoise ceramic** `#2C8FB0` with darker blue `#1F5F8F` in the grooves [S:W for ceramic cladding]; gilded crescent on top |
| 3 | **two minarets** | near the two northern corners, rising from the roof: slim round towers of grey granite ≈ 4 m across (5.5–5.9 m at the balcony [M]), a projecting balcony at ≈ 36 m on a stalactite corbel, then a blue-tiled lantern and a small ribbed blue cap with a crescent |
| 4 | **portal** | the main one is on the north front between the minarets, facing ≈ 343°, opposite the prayer wall [E: deduced from the plan, not read anywhere; see §5]; a second tiled doorway on the east side from Konny Lane [K, weak]. The main portal is a tall rectangular frame ≈ 16 m high and 11 m wide, covered with blue, turquoise and white tile mosaic, around a deep pointed-arch niche whose vault is a honeycomb of stalactites [S:W for the honeycomb vault] |

**Around.** A low granite-and-iron fence; Alexandrovsky Park across the avenue; the tram stops in front.

**Must get right.** (1) The ribbed turquoise dome. (2) Two grey minarets with blue tops. (3) Rough grey granite
walls: it is a northern fortress wearing a Samarkand hat. (4) The blue portal.

---

## 4. Landmarks to add

`city.json` lists 27 landmarks. A visitor standing on the Strelka or walking Nevsky would notice at once that the
following are missing. Each has an entry in `landmarks-info.json` under the id given here, with `lat`/`lon`.
Priority: **P1** = its absence breaks a famous view; **P2** = a known sight on a main route; **P3** = a small
thing people love and look for.

Wall colours in this section are the ones already in `tools/enrich/cities/spb_landmarks.json` where that table has
the building, otherwise [E].

### 4.1 `peter-paul-fortress` — Петропавловская крепость (P1)

**Why.** `peter-paul` is only the cathedral. The Neva panorama is the *fortress*: a long low granite wall with
the spire rising behind it. Without the wall the spire stands in a field.

**Facts.** Founded 16 (27) May 1703, the city's birthday [S:W]. Hare Island (Заячий остров), ≈ 28 ha, 0.9 × 0.5 km
[S:W]. Earth ramparts replaced with brick 1706–1740 [K]; the Neva side faced with granite 1779–1785 [S:W]. Never
fired a shot in anger; a political prison, now a museum.

**Position.** centre [M] 59.95011, 30.31646 · osm `-227969` · outline of the walls 561 × 440 m, long axis 74° [M].

**Plan.** A stretched hexagon: six arrowhead **bastions** joined by straight **curtain walls**, plus a triangular
outwork (**ravelin**) at each end. Bastions clockwise from the east point on the Neva [K]: Gosudarev (59.95014,
30.32034 [M]) · Naryshkin (59.94873, 30.31736 [M], the middle of the Neva front) · Trubetskoy (south-west) · Zotov
(north-west) · Golovkin (north) · Menshikov (north-east). East ravelin Ioannovsky, west ravelin Alekseevsky.

| element | value | mark |
|---|---|---|
| wall height | 12 m | [S:W] |
| wall thickness | ≈ 20 m: two brick walls with vaulted casemates between, a walkway and grass on top | [K] |
| Neva front | granite blocks in courses ≈ 0.6 m, slightly battered, a rounded string course at ≈ 9 m; at each bastion point a round granite **sentry turret** ⌀ 2 m corbelled out from the corner, with a small dome | facing [S:W], rest [K] |
| landward fronts | brick, limewashed dark red `#A4523F`, white string course, grass at the foot | [E] |
| Naryshkin Bastion | carries the **Flag Tower** (1731 [S:W]): a small two-tier stone turret with the fortress flag; beside it on the wall two howitzers fire a blank at **12:00 every day** [S:W] | |

**Rule for the game:** at 12:00 a single cannon report from the Naryshkin Bastion, audible across the centre, with a
puff of white smoke; pigeons take off.

**Gates.**

| gate | facts | appearance |
|---|---|---|
| **Ioannovsky** (59.95141, 30.32190 [M]) | 1740 [K]; first gate from the wooden Ioannovsky Bridge, through the east ravelin | arch between paired pilasters, a triangular pediment with the date 1740; red-brown and white |
| **Petrovsky** | D. Trezzini, 1717 [S:W]; the main gate in the east curtain | a Baroque triumphal arch 12 × 12 m [E]: rusticated wall, one arched passage, a tall attic with volutes and a segmental pediment. On the attic a carved wooden relief (the Apostle Peter casting down Simon Magus) [K]. Over the arch a **black lead double-headed eagle** ≈ 2.5 m across with gilt crowns [S:W for the eagle]. In two niches statues of Bellona and Minerva [S:W]. Wall `#B5665A`, trim white |
| **Nevsky** | N. Lvov, 1784–1787 [S:W]; the water gate on the Neva, under the Naryshkin Bastion | a granite portico ≈ 12 m high and 12 m wide [K]: two pairs of Tuscan columns banded with rough blocks, a pediment with an anchor and crossed palm branches. In front the **Commandant's Pier**: a granite platform on three arches with steps to the water. Under the arch, plaques mark the heights of the great floods |

**Inside** (the main alley runs west from the Petrovsky Gate to the cathedral square):

| building | outline [M] | appearance |
|---|---|---|
| cathedral and bell tower | §3.10 | |
| Boat House (1762–1766 [S:W]) | 16.8 × 15 m | a small yellow-and-white pavilion beside the cathedral; on the roof a statue of a woman with an oar |
| Mint (1798–1806 [S:W]) | 166 × 95 m | west of the cathedral; yellow and white, two storeys, pediment, round corner towers |
| Commandant's House | 70 × 34 m | two storeys, pinkish red (`indianred` [S:O]) |
| Engineers' House | 74 × 53 m | one storey, pale orange (`navajowhite` [S:O]) |
| **Peter I by Mikhail Shemyakin** (1991 [K]) at 59.95014, 30.31784 [M] | | bronze, seated stiffly in an armchair; a small bald head on a huge body, very long fingers on the armrests. Low granite plinth: people sit on his knees, which are polished bright |

**Around.** A **sand beach** 20–40 m wide under the Neva wall: people sunbathe standing against the warm granite
from March. Cobbled roads inside; black cannon by the gates. North of the island the narrow Kronverk Strait, and
beyond it the horseshoe of the red-brick Artillery Museum. The **Ioannovsky Bridge** (59.95235, 30.32249; 141 m
[M]): timber-decked, lamp posts with double-headed eagles [K]. Beside it, on a pile in the water, a small bronze
**hare** (59.95111, 30.32189 [M]) at which people throw coins.

**Must get right.** (1) The long granite wall with arrowhead bastions and corner turrets. (2) The Nevsky Gate and
its pier. (3) The beach. (4) The flag and the noon gun.

### 4.2 The Neva panorama

**Why.** The city's best-known view is the 360° panorama from Palace Bridge or the Strelka. Everything on the
water's edge is part of it. In order, turning clockwise from the Winter Palace as seen from the Strelka:

Winter Palace → Small Hermitage → Old Hermitage → arch over the Winter Canal → Hermitage Theatre → (row of palaces)
→ Marble Palace → Trinity Bridge → Summer Garden fence → Liteyny Bridge (far) → **fortress and spire** → mosque
(behind) → Exchange and Rostral Columns → Kunstkamera → Academy of Sciences → Twelve Collegia (end-on) →
Menshikov Palace → Academy of Arts → Blagoveshchensky Bridge → Senate and Synod → Bronze Horseman → St Isaac's
dome → Admiralty → Palace Bridge.

**Embankments** (the base of everything; built by the generator of `street.md` §7.2 and §7.4, whose numbers are
the authority): walls of pink granite `#A8938B`, 3–3.5 m above the water in reality and 2.75 m in this project
(`curbHeight − waterLevel`); a parapet of solid granite blocks 1.0 m high and 0.45 m thick with a rounded top, on
a plinth; granite pavement. Every 250–400 m a **descent to the water**: a projecting oval bay with two flights.
No trees on the Neva embankments of the centre.

#### The big bridges [S:B] unless marked

| id | centre [M] | length × width | spans | opening span | what it looks like |
|---|---|---|---|---|---|
| `trinity-bridge` Троицкий мост (P1) | 59.94812, 30.32797 | 582 × 23.5 m | 10: from the right bank a granite arcade of 3 arches (89.9 m), then five steel river spans 53.3 + 76.4 + **96.4** + 76.4 + 53.3 m, then the opening span | **single leaf, 43 m clear, at the left (Palace Embankment) bank** | 1897–1903, Batignolles company; Art Nouveau. The steel spans are arched cantilevers: the lower chord is a chain of flat arcs dipping to each pier, so the bridge seems to skip across the river. 16 big three-lamp candelabra and 24 small ones; at the left-bank end two **obelisks of red granite on pink pedestals, 13.3 m, with four bronze ship prows that carry crowned lanterns and a double-headed eagle in green bronze, not gilt, its wings raised** [E, photographs]. Swirling cast-iron railing. Trams. Steel `#5E6F66` [E] |
| `blagoveshchensky-bridge` Благовещенский мост (P2) | 59.93478, 30.28960 | 349.8 × 38.07 m | 8 low steel girder spans on granite piers | **double leaf, in the middle**; each leaf 597 t | first permanent Neva bridge (1843–1850, S. Kerbedz; rebuilt 1936–1938 and 2005–2007). Low and flat, so ships and the far bank dominate. Railing by A. Bryullov: **seahorses with tridents** and shells. Two small control pavilions on the middle piers |
| `liteyny-bridge` Литейный мост (P2) | 59.95242, 30.34962 | 394.3 × 34.6 m | 6: five steel arches and the opening span | **single leaf 55.4 m, 3,225 t, rises to 67° in 4 min, at the left bank**: the heaviest leaf in the city | 1875–1879, rebuilt 1966–1967. Railing: each panel shows two **mermaids holding the city arms** (crossed anchors and a sceptre); posts with sea creatures |
| `bolsheokhtinsky-bridge` Большеохтинский мост (P2) | 59.94261, 30.40289 | 336.1 × 26 m | 136 + 48 + 136 m | **double leaf 48 m, in the middle** | 1909–1911. Looks like a railway bridge: two big riveted steel **through-arches** (the roadway runs between the trusses, arch crown ≈ 22 m above the deck [E]) and between them two **granite towers 36 m** above the water like lighthouses, with lanterns. Steel `#8C9296` [E]. It frames the view of Smolny Cathedral |
| `palace-bridge` | §3.13 | | | | |

Rule for all Neva bridges [K]: leaves rotate about a horizontal axis at the pier and stand at 65–75° when open.
In the navigation season (10 April–30 November in 2026) each opens to its own timetable between 01:10 and 05:10
(the table is in `life.md` §10.4); the crowd on the embankment and the queue of cargo ships with a pilot boat are
part of the show. Open leaves show a red light at the tip.

#### Left bank east of the Winter Palace

All these facades face 324° and keep one cornice line (22–24 m), as a continuous wall above the granite.

| id / building | osm, outline [M] | facts | appearance |
|---|---|---|---|
| Small Hermitage | `-1067948`, 157 × 37 m running back from the river | Vallin de la Mothe and Felten, 1764–1775 [K] | river front ≈ 40 m: rusticated ground floor, a **six-column Corinthian portico** through the two upper floors, an attic with statues at the ends. Wall `#9CC4B4` like the Winter Palace, columns white |
| Old (Large) Hermitage | `-270634`, 108.5 × 27.8 m | Felten, 1771–1787 [K] | deliberately plain: three storeys, no columns, a long even row of windows. Wall `#E5D9B8` [E] |
| `winter-canal` Зимняя канавка (P2), 59.94262, 30.31695 | Hermitage Bridge 14.4 m [M] | canal ≈ 228 m long, 20 m wide [K]; arch-gallery by Felten, 1783 [K] | a narrow granite canal between two tall buildings. Over its mouth a **covered gallery on one flat arch** joins the Old Hermitage to the theatre: three windows, pale wall. From Millionnaya Street the view runs under three humped bridges and through the arch to the Neva and the spire: build it exactly |
| Hermitage Theatre | `-1084724`, 72.7 × 47 m | Quarenghi, 1783–1787 [K] | rusticated ground floor; above, a colonnade of Corinthian three-quarter columns between two slightly projecting ends with statues of Greek poets in niches. Wall `#B9D0B5` [E], columns white |
| `atlantes` Атланты Нового Эрмитажа (P1), 59.94118, 30.31758 | New Hermitage `-1202918`, 123 × 108.5 m; porch ≈ 20.2 × 5.45 m on a podium of red granite 1.35 m high, with ramps for carriages at both ends and stairs before it [M, photographs] | Leo von Klenze, 1842–1851; **10 atlantes** of grey Serdobol granite, each 5 m tall, by A. Terebenev, 1844–1849 (signed and dated 1849 on a slab) | the portico is on Millionnaya Street (faces 144°), not on the river. Ten young men on pedestals of 1.15 m with a slab of 0.2 m, at full height, bent back against the pier like a bow; elbows forward at the brow, hands back on both sides of the beam, the load on the nape; a wreath of short sheaves and rosettes on wild hair, round the hips a hide with the rolled edge of its fur; polished dark grey `#5C6064`. **They do not look at the street: in every one of the five openings of the porch two stand face to face with their backs to the stone** (photographs from all sides): three openings in front, one at each end. **Their big toes are polished bright**: rubbing them is a custom. The stone is **speckled**: crystals of some millimetres, light and black, read from 2 to 4 m through the polish. The ten heads are not held quite alike. Building wall `#D9C9A0` [E], ground floor in large blocks with fine joints; statues of artists (dark zinc, `#50575E`) in niches beside the porch and on brackets along the first floor, tall windows between pilasters and herms, ornament panels and palmettes of the same zinc; green panelled doors behind the porch |
| `marble-palace` Мраморный дворец (P2), 59.94516, 30.32677 | `-969622`, 88.5 × 76.7 m, axis 61° | Antonio Rinaldi, 1768–1785; three storeys, 22 m; the two upper floors 12.5 m [S:W] | the only palace here not painted: ground floor of rough pinkish-grey granite `#9A8F8C`; upper floors of bluish-grey stone `#B0A8A0` with **flat Corinthian pilasters of pink Tivdia marble** `#B58D86`, white marble capitals and garlands; vases along the parapet. The east side has an attic with a clock tower and two statues [S:W]. In the east court, since 1994, the **equestrian Alexander III** by Paolo Trubetskoy (59.94539, 30.32745 [M]): a heavy bearded rider sitting upright on a massive short-legged horse that stands square with its head down; a low battered block of dark brown-grey granite, 0.94 m [S: photographs, E] |
| Summer Garden fence | §3.16 | | |

#### Vasilievsky Island, University Embankment

Facades face ≈ 150°. Walking west from Palace Bridge:

| id / building | osm, outline [M] | facts | appearance |
|---|---|---|---|
| Zoological Museum (the Exchange's south warehouse) | `-19826133`, 200 × 101 m, 19.6 m [S:O] | G. Lucchini, 1826–1832 [K] | long, low, pale grey-white classical block with a rounded end towards the Strelka |
| Kunstkamera | §3.12 | | |
| Academy of Sciences | | Quarenghi, 1783–1789 [K] | severe yellow block; **eight-column Ionic portico** with a pediment on a granite stair with two side flights |
| `twelve-collegia` Здание Двенадцати коллегий (P2), 59.94166, 30.29925 | `-3170387`, **396 × 25.5 m**, axis 151° | D. Trezzini, 1722–1742, Petrine Baroque; twelve identical three-storey sections; main front faces east; a two-storey gallery added on the west side 1737–1741 [S:W] | stands **end-on to the Neva**: only the 25 m end shows on the embankment, the 396 m front runs inland facing 61°. Each section ≈ 33 m: a centre bay of 3 windows stepped forward under a curved Baroque gable, flat pilasters, and **its own hipped roof** (build 12 roofs in a row). Wall `#B5533C` (red-brown [S:W]), all trim white. The west gallery is the famous 400 m university corridor |
| `menshikov-palace` Меншиковский дворец (P2), 59.93890, 30.29584 | `216655164`, 65.9 × 43.7 m, axis 60° | 1710–1727, G. M. Fontana and G. Schädel; the first stone palace of the city [K] | three storeys, each with its own row of flat pilasters; a centre porch on four columns carrying a balcony; side bays with curved gables topped by **princely crowns**; a tall broken roof. Wall `#E3B85A`, trim white, roof `#7A4034` |
| `rumyantsev-obelisk` Румянцевский обелиск (P3), 59.93845, 30.29251 | | V. Brenna, 1799; here since 1818; ≈ 21 m [K] | in a small railed garden: a grey granite obelisk on a pedestal of pink and white stone, topped by a **bronze eagle on a ball**; inscription «РУМЯНЦОВА ПОБѢДАМЪ» [K] |
| `academy-of-arts` Академия художеств (P2), 59.93779, 30.28991 | `-165182`, 138 × 124 m, axis 60° | A. Kokorinov and J.-B. Vallin de la Mothe, 1764–1788; round inner court ⌀ 55 m [K] | four storeys, the lower two rusticated as a base, the upper two tied by Tuscan pilasters and columns. Centre: a **four-column portico with a pediment**, statues of Hercules and Flora between the columns, and above it a low dome carrying a seated **Minerva** [K]. Wall `#D4AD66`, trim `#EDE6D6` |
| `sphinxes` Сфинксы (P1), 59.93688, 30.29052 and 59.93708, 30.29118 | | two sphinxes of Amenhotep III, 14th century BC, pink Aswan granite, each **5.24 m long, 4.50 m high, 23 t**; brought 1832, set up 1834; pier by K. Thon, 42 m long, 14 steps to the water [S:W] | they lie on tall granite pedestals at the top of the stair, **facing each other** across it, 23 m apart [M]: lion bodies, human heads in the striped headcloth and tall double crown, a band of hieroglyphs round the base. Stone `#A9766C` [E]. Half-way down, two semicircular granite benches end in small bronze **griffins**; bronze lamp columns at the top. Pedestal inscription [S:W]: «СФИНКСЪ / ИЗЪ ДРЕВНИХЪ ѲИВЪ ВЪ ЕГИПТѢ. / ПЕРЕВЕЗЕНЪ ВЪ ГРАДЪ СВЯТАГО ПЕТРА / ВЪ 1832 ГОДУ» |
| `optina-church` Успенская церковь, подворье Оптиной пустыни (P2), 59.93351, 30.27562 | `-4164970`, the church with its two-storey wing and yard ranges, 67 × 73 m as mapped; Lieutenant Schmidt Embankment 27 at the 15th Line; the river front faces 150° [M] | V. A. Kosyakov with the engineer B. K. Pravdzik, 1895–1897, for the Kiev-Pechersk Lavra; closed 1935, later a covered ice rink; Optina Pustyn since 1991; the two northern small domes gilded 2012 and 2013 [S: sobory.ru] | **Russian style in shaped yellow brick.** Measured on four photographs (PastVu 128794, 128795, 138629, 245546, 1898–1905) solved together with the mapped outline, ± 0.3 m [E]; colours from PastVu 1235164 (1990) and 2466563 (1988). **The axis of the great dome lies 4 m west of the middle of the mapped outline:** a cube 24 m square, its cornice at 16.3, and apses 7.8 m deep to the east. **Great dome** on a drum of sixteen windows (23.2 to 27.6) between beaded colonnettes: bulb hardly wider than the drum (r 5.3 at 33.5), its lower half stamped dark grey ornament ending in sixteen keel points, green lobes above, ball 41.25, cross 45.9. **Four small domes** at (± 7.95, ± 8.4): octagonal drums with slits, lobed bulbs r 2.4 at 25.5, cross 33.05; the southern two green, the northern two gold. **Gables:** on each side one keel gable 12.2 m wide, tip 21.9: teeth, a band with a line of a psalm (river: «Возносите Господа Бога нашего и покланяйтеся подножию ногу Его, яко свято есть», read on PastVu 2132544; east: «Дому Твоему подобает святыня…», the usual line for a church, the words there not verified [E]), a mosaic of gold scrolls on dark green, in its foot a cusped niche of grey stone on two balusters. **River front:** three tall windows (6.9 to 11.8) under six archivolts, one window on each side, pilasters in tiers with square tiles, two sunk panels below. **Apses:** the middle one 14.2 at the eaves, cross 26, the two others 12.2 and 20.7, all on a plain low tier 5.4 with three round portals, of which the middle one is a door. **Wing** 12.9 at the cornice, keel windows, many chimneys; **the porch stands across the corner at 45°**, a double arch with a hanging stone, three lunettes of mosaic and a small onion (cross 14.9; the onion is on the photograph of about 1905 and was gone in 1996). The north and west sides of the church and the yard follow the photographed ones [E]. Brick `#C2B08B`, trim `#CFBF9C`, granite `#969086`, roofs `#5E7566`, domes `#4A7253` |
| `mining-institute` Горный институт (P2), 59.9292, 30.2697 | `-2902646`, 174 × 89 m with its wings and one yard; Lieutenant Schmidt Embankment 45; the portico faces the river at 126.5° [M] | A. N. Voronikhin, 1806–1811; groups of Pudost stone: Pluto and Proserpina (V. I. Demut-Malinovsky) before the left end, Hercules and Antaeus (S. S. Pimenov) before the right end | **Twelve fluted Doric columns without bases, after Paestum.** Measured on four photographs (PastVu 134059 of 1992, 2400730 of 1936, 139886 of 1903, 138198 of about 1900) solved together with the mapped outline, ± 0.2 m in height [E]. Columns 8.9 m high on a floor at 1.63, pitch 3.80, diameter 1.47 below and 1.2 above, abacus 1.7; one more column at each end stands against the wall 3.5 m behind. **Entablature** 10.5 to 13.9: a yellow architrave under a white band, 23 white triglyphs on a yellow frieze (one over each column and one between), mutules over the triglyphs, lions' masks on the gutter over the columns. **Gable** to 20.5 with a white relief in a yellow field: an oval shield in a wreath, banners and a ribbon as in 1992 [E for today]; until 1917 a black double-headed eagle. **Under the portico** ten bays with a round-headed window (6.5 to 9.8) over a square one with a straight cornice (2.3 to 5.1), white pilasters behind the columns, the door in the middle under a blind panel. **Eleven steps** 31.5 m wide run between two podiums of pale stone; each group is 3.7 m high on a two-stepped block of 0.7 m. **Beside the portico** two rusticated blocks with one window on each floor, a plaster frieze of figures (10.5 to 11.45), a deep cornice at 12.5 and an attic clad like the roof to 13.9. **Wings** 11.8 at the eaves, windows every 3.75 m, straight cornices over the lower ones. Only the first windows of the wings are photographed, the rest repeats them; the yards are plain [E]. The mapped front stands about half a metre behind the photographed one: the podiums reach 4.6 m before it. Walls `#E6CB86`, under the portico `#DDB765`, order `#E9E2D0`, shafts `#E4DCC8`, podiums `#B9AE93`, groups `#C6B594`, roofs `#6E4138` |

**The landing with the sphinxes as built (wave 4, `beasts`).** What the photographs of the quay show beyond the table:

| thing | as built | mark |
|---|---|---|
| the figures of the two half-round benches | not whole griffins but bronze **supports of the Empire kind** (monopods): a maned lion's head and breast on one clawed leg, two wings swept up behind; one at each end of a bench, face to face across it, about 5 m apart, 1.25 m high; blackish green bronze `#3C463C` | [S: photo of the quay from across the Neva]; sizes measured on it |
| the sphinxes | carved to measure: two photographs fitted together through the slab. Without the slab the statue is 3.9 m high and its head only 0.76 m wide: the eyes 1.87 m, the corners of the head-cloth 1.41 m, the back 1.05 m above the slab; the slab itself 5.24 × 1.58 × 0.58 m | [M: photographs, scale from the 5.24 m] |
| the stone of the sphinxes | coarse Aswan granite worn matt, grey-pink with crystals of a few centimetres that show from across the landing; no polish left on it, a dull sheen at most. The pedestals under them are coarse red granite with dark flecks | [S: the two photographs]; as built `KIND.stone` with `param: 2`, `#BAA69B` and `#A67F70` |
| the broken beard | the chin is broken off with it: from under the lower lip one straight narrow strut of coarse stone, about 0.14 m wide and square to the front, runs down the throat and out on the breast | [S: the two photographs]; width measured on them |
| the lion's hind quarters | the hip is a boss of its own at the very back, higher than the line of the back in front of it; the thigh stands upright under it; before the thigh the flank ends in a sharp edge that falls to the hind paw, with a deep hollow under it. The tail comes round the left corner of the slab and lies up over the thigh to the hip | [S: the two photographs]; no photograph of the back found |
| the hieroglyphs of the slab | one line of writing 0.22 m high in the upper half of the slab, between two ruled lines, right round it; signs cut in thin outline and set in groups, names in rings. Below it the granite is streaked black. The model uses real signs in a made-up order: it reads as writing, it is not the text | [S: photographs]; the text itself is not modelled |
| the pedestals | a plain granite block without a cornice, 5.8 × 2.5 m, on a course as high as the parapet; 2.7 m together. The inscription is on the side of the **street**, dark cut letters without gilding | [S: photographs; sizes M from them] |
| the parapet towards the street | single granite blocks 1 m high on the two lines OpenStreetMap maps as `retaining_wall`, from beside each pedestal to a pier; the way down is the opening of 20 m between the piers. The model draws them and takes the generic grey walls away | [S:O; photo of the quay from the street] |
| the bronze columns at the head of the stair | **papyrus columns**, unlit candelabra: a clawed foot, a leafy bulb, a bundle of stems tied with bands, an open flower with a flat top; 2.9 m on the granite pier at the end of each parapet | [S: the same photo; ru.wikipedia, article on the sphinxes] |
| the place of the benches | against the foot of the parapet, open to the river. In the city that is a landing 1.5 m down the descent; the generic embankment draws the pier as a flat deck without the stair | [E] |
| the floor of the landing | granite slabs in rows, about 1.45 × 0.93 m, laid by the model: OpenStreetMap has the landing as a `pier` without a surface, which the ground layers floor with boards (the footsteps there still sound of wood) | granite [S: the photographs]; the size of a slab [E] |

#### The rest of the ring

| id / building | position, outline [M] | facts | appearance |
|---|---|---|---|
| `senate-synod` Сенат и Синод (P2) | 59.93578, 30.30061 and 59.93506, 30.30180; `-1374229` 108.5 × 77.3 m, `-1604296` 85.8 × 68.6 m | Carlo Rossi [S:O], 1829–1834 [K] | the west wall of Senate Square, facing ≈ 55° towards the Bronze Horseman. Two blocks joined by a **triumphal arch over Galernaya Street** with a stepped attic and a sculpture group on top. Eight-column Corinthian loggias on each block; the corner to the Neva is **rounded, with a colonnade**. Wall `#ECD484`, columns and sculpture white |
| `prince-vladimir-cathedral` Князь-Владимирский собор (P3) | 59.95169, 30.29544; `109067002`, 59.6 × 28.2 m | A. Rinaldi and I. Starov, 1765–1789; five domes; bell tower 57 m [K] | seen across the Malaya Neva from the Strelka: yellow walls `#ECD484`, white pilasters, five dark grey domes with gilt crosses, a three-tier bell tower |
| `tv-tower` Телебашня (P2) | 59.97654, 30.32094; `49489011` | 1956–1962; 326 m with the present antenna [K] | an open steel lattice, six-sided, ≈ 60 m across at the base [E], tapering in straight lines; observation deck drum at ≈ 190 m [E]; antenna striped red and white. At night it is lit in changing colours. Visible from every embankment looking north |
| Lakhta Center (no id: outside the bbox) | 59.9871, 30.1777 | 2012–2018, 462 m, 87 floors [K] | a twisted five-sided glass spire, blue-grey, seen low over the water to the west-north-west down the Bolshaya Neva. A far billboard is enough |
| `nakhimov-school` Нахимовское училище (P2) | 59.95578, 30.33620 (middle of the long front); `28712204`, 103 × 43 m, front azimuth 65° | the City School House "in memory of Peter the Great", A. Dmitriev, 1909–1911; the Nakhimov Naval School since 1944 [K] | **Petrine revival, grey below, light blue above, white trim**, opposite the Aurora. Measured from six panoramas of the embankment (2018) with solved cameras, heights ± 0.25 m [M]. From the south: a wing 14.4 m wide (three windows, pairs of slits below; attic; a low curled gable with a round eye); a recessed link of 16.3 m with a small garden, the monument to Nakhimov, a gate arch at its right end and a red mansard with five arched dormers; then the long front of 70.1 m: a risalit of four narrow axes under a volute gable, three bays of three windows with oval windows in the attic, the north pavilion. Heights: granite plinth 1.55; string 5.3; belt between grey and blue 9.7; main cornice 18.9; attic cornice 22.6. Piers of white grooved stone, over the belt giant composite half-columns (risalit, pavilion) or pilasters (bays) at x = −34.25, −23.25, −13.45, −3.65, 6.15, 11.2, 23.05, 28.5 from the middle. **North pavilion**: a segment gable 12.9 m wide, top 27.1, full of trophies under a crown; a clock Ø 2.8 at 20.35 in a white cartouche; **the bronze bust of Peter the Great in a rocaille frame** at 10–14.7; two white portals with round pediments; two red-and-white sea mines on the pavement. Behind the gable a red mansard (top 29.6) and **the tower**: octagonal base, balcony, a blue lantern with eight arched windows, a small bell dome, a thin needle; triangulated axis 17 m right of the middle, 5.7 m deep, top **55 m**. Colours: blue `#98CBDC`, grey `#ADAEA9`, white `#E9EBE6`, roofs of brown copper `#85604F` (grey tin until about 2017), copper pipes. The lantern follows photographs of about 2016 (in scaffolding in the panoramas); south front: piers [M], the rest [E]; rear wings [E]. **Before the front**, on the river side of the road (`nakhimov-embankment`): rounded granite bollards 0.86 m high, 3.7 m apart, with a heavy chain between them, a row of young lindens behind (KartaView panorama of 2018, ± 0.3 m), black crook posts on both kerbs |
| `exchange` Биржа | 59.94349, 30.30460; `-3084726` | dossier in §3.11 | |
| `pavlovsky-barracks` Казармы Павловского полка (P2) | 59.94367, 30.32756; `-7033586`, the front of 150 m closes the west side of the Field of Mars, azimuth 69.2° | V. P. Stasov, 1817–1819 [K]; Lenenergo in the 20th century | **Empire.** Measured on PastVu photographs of 1880 (the middle, straight on, pitch 3.9 m as scale), 1937, 1964, 1996 and 1997, ± 0.3 m [E]. **Middle portico:** twelve smooth Doric columns 8.5 m (7.6–16.1) over an arcade of eleven arches (crown 5.9), 2 m before the wall; entablature 18.5; a stepped attic to 23.4 with armour and banners in the middle, two flying Victories, the inscription «Казармы лейбъ-гвардіи Павловскаго полка, 1818 года» (as on the photograph of 1880; whether it stands there today was not checked [E]), a flagpole 28.4. **Ends:** six columns under a pediment each. **Wings:** nine bays, arched ground floor, first floor with pediments, second plain, eave 17.9, chimneys. The three other sides and the courts repeat the wings [E]. Ochre `#E0BF78`, white order, red-brown roof |
| `sytny-market` Сытный рынок (P3) | 59.95693, 30.30944; `40016292`, 99 × 30 m, front azimuth 63.5° | on this place since 1711; hall by M. S. Lyalevich, 1912–1913 [K] | Measured on PastVu 155514 (1979, frontal): a low front of broad piers, in every bay five narrow lights high under the eaves (4.45–6.15), eave 7.4; a raised hall with a glazed band 9.4–12.5, ridge 14.2; right of the middle a gate tower 5.4 m wide, arched door up a flight of steps, a loft window, hipped roof 11.6; letters «СЫТНЫЙ РЫНОК» on the ridge. The colours (dusty pink `#D6B9A2`, brown piers `#A98370`, roof `#6E4742`) are those of 1979; no photograph of today was found [E]. Back and ends repeat the front [E] |

### 4.3 Nevsky Prospekt

**Why.** `city.json` has only Kazan Cathedral, the Singer House, Anichkov Bridge and the station. Nevsky is a
sequence, and the gaps would be filled by generic houses.

**The avenue itself.** Axis 104°; 2.8 km from Admiralteysky Prospekt to the obelisk on Vosstaniya Square [M],
then it bends and runs another 1.7 km to the Lavra [K]. Width between facades 25 m at the Admiralty end, ≈ 38 m
in the middle, 60 m at Gostiny Dvor [K]. Even numbers are on the **north (sunny) side**. No trees except in front
of Kazan Cathedral, Gostiny Dvor and the Catherine garden. Three waterways cross it: Moika (Green Bridge),
Griboedov Canal (Kazansky Bridge), Fontanka (Anichkov Bridge). The Admiralty spire closes the view west along
its whole straight length.

In order from the Admiralty:

| id / building | No., side | position, osm, outline [M] | facts | appearance |
|---|---|---|---|---|
| Wawelberg Bank | 7–9, S | 59.93647, 30.31423; `66233044`, 60 × 50 m | M. Peretyatkovich, 1911–1912 [K] | a dark grey granite Venetian palazzo (`#6B7778` [S:O]): two tiers of arcades, heavy rustication |
| `stroganov-palace` Строгановский дворец (P2) | 17, S, corner of the Moika | 59.93560, 30.32054; `-1028087`, 74.7 × 66.3 m, axis 103° | F. B. Rastrelli, 1753–1754; Baroque [K] | **pink** `#E3A6A0` with white trim, two storeys over a low ground floor. Centre of each street front: an arched gateway between paired columns, above them a broken pediment with the Stroganov arms held by two sables. Window frames with lion masks and cupids |
| `mertens-house` Дом Мертенса (P2) | 21, S | 59.93572, 30.32210; `-1268114`, front 30.75 m, 50 m deep with one courtyard, azimuth 13.35° [M] | M. Lyalevich, 1911–1912, the trading house of the furriers F. L. Mertens [K]; later the Leningrad House of Fashion [K], in 2018 one big clothes shop [S: KartaView] | a wall of glass in a frame of grey stone. Measured on two street panoramas of 2018 (KartaView 1057692026, 1057691750) solved as cameras against the front, ± 0.3 m; details from the plates of 1915 (PastVu 126185, 126186) and pictures of 1978 and 1987. **One module of 4.78 m**: two **composite half-columns** ⌀ 1.2 m at ± 1, two flat pilasters at ± 3 modules, three bays between them, each with 7.4 m of glass from pier to pier on three floors (4.0, 9.4, 13.0) between dark metal beams, five lights wide. Over a flat stone lintel (13.0–14.2) the lunette in a **round arch**, radius 4.25 m, crown 18.6, its soffit one hollow curve 0.7 m deep. Each column carries its own block and a far-standing cornice (13.4–14.3) on which the arches rest. At every crown a **scroll console** (18.4–20.7) with a figure hiding its face and a lion cub at the knees. Top storey 19.8–21.8: six plain windows, between them panels of acanthus in a string of pearls under garlands. Flat cornice 22.2–22.9, blind ashlar attic to **26.0** with paired strips and the inscription «ДОМЪ МЕРТЕНСЪ». At the foot dark oak portals with a wreath; the left half of the western bay is the open gateway to the yard. Stone `#9B9D9A`, columns darker `#868683`, metal `#434A49` [E, photographs] |
| Kazan Cathedral, Singer House | 25 S, 28 N | §3.7, §3.9 | | |
| `petrikirche` Петрикирхе (P3) | 22–24, N | 59.93685, 30.32390; `75374318`, 57.3 × 30.1 m | Lutheran church of St Peter, A. Bryullov, 1833–1838 [K] | set back 40 m in a court between two matching houses. Romanesque: a gabled front with an arcaded loggia between **two square towers** with pyramid spires ≈ 32 m [E]. Wall `#E6DDBE` [E] |
| `st-catherine-church` Костёл Св. Екатерины (P3) | 32–34, N | 59.93562, 30.32903; `-3195434`, 59.9 × 40 m | J.-B. Vallin de la Mothe and A. Rinaldi, 1763–1783 [K] | set back between two houses: the front is one **giant arched niche** on two free columns; on the parapet statues of the four evangelists and angels holding a cross; a dome behind. Wall `#E8D28A`. Street artists sell paintings on the railings |
| `duma-tower` Башня Городской думы (P1) | 33, S, corner of Dumskaya St | tower 59.93471, 30.32957; part `256711798`, 11.2 × 10.6 m; **47 m** [S:O] ("about 47.5 m" [S:Q]) | G. Ferrari, 1799–1804 [K]; five-sided, top tier and metal finial added in the 1830s for the optical telegraph to Warsaw [S:Q] | the vertical accent of mid-Nevsky. A **five-sided tower** (confirmed by the OSM outline: a near-regular pentagon with sides of 6.6–7.4 m) in four diminishing tiers (the press counts five, with the telegraph tier): plain base, a tier with arched openings, a tier with **round clock faces** ≈ 2 m, an open top tier with a mast. Wall `#B3564A`, cornices and pilasters white. At its foot on the Nevsky side an open granite double staircase |
| `rusca-portico` Портик Руска, the portico of the Perinnaya line (P2) | Dumskaya St 2, S, between the Duma tower and Gostiny Dvor | 59.93434, 30.32981; `53610231`, a rectangle of 15.38 × 12.63 m, front to azimuth 32° | L. Rusca, 1802–1806; it closed the Perinnaya line of shops, which was pulled down for the metro in the 1960s; rebuilt 1971–1972 by M. Tolstov [S, encspb] | an open Doric portico before a small house, white columns and pale yellow walls [E, no colour photograph found]. Measured from two frontal photographs of about 1900 and one of the rebuilt side of 1979 [M]: podium 0.93 m with **six steps** between low blocks; **six smooth columns** to the front, 7.8 m high, 1.0 m thick, on Attic bases, spaced by the triglyphs **2-3-3-3-2** (module 1.06 m); four to the side, 3-5-3, close to the wall; frieze of triglyphs with a mutule over each, cornice 0.7 m out, a plain low pediment, tip 12.9 m. House 12.6 m wide, its front 2.2 m behind the columns, rustic below a string at two thirds of the height, on the side one tall window under a fan of wedge stones and a small square one over it. The back is not documented. One walks between the columns |
| `gostiny-dvor` Большой Гостиный двор (P1) | 35, S | 59.93339, 30.33057; `-1147588` | J.-B. Vallin de la Mothe, 1761–1785; **230 m along Nevsky, perimeter over 1 km** [S:Q]. Four sides: Nevskaya, Sadovaya, Lomonosovskaya and Perinnaya "lines" [S:Q] | a two-storey trading block filling a whole quarter (an irregular quadrilateral). All four sides are the same: **two tiers of open arcades**, one arch per bay (bay ≈ 4.5 m, lower arch ≈ 5 m high [E]; the upper one 2.6 × 3.6 m, standing on the belt, unglazed, with a low iron railing, the shop windows 4 m behind it [E, photograph]), flat Tuscan pilasters between; the four corners **rounded**; a four-column portico with a pediment in the middle of the Nevsky side. Wall `#ECD890`, pilasters and arch frames white. Low: cornice ≈ 12 m [E]. A metro entrance is built into the corner |
| `apraksin-dvor` Апраксин двор, the Sadovaya front (P2) | 320, NW | 59.9306, 30.3276; `-5895956` | after the fire of 1862: A. Krakau (northern part), H. Corsini (southern part), 1860s [S:PastVu captions]; Sadovaya St 28–30 | three-storey ranges **270 m** along Sadovaya, then 11 and 71 m behind two lanes, 41 m on Lomonosov St; a **tall open walk behind the arches** all along (4.6 m deep [E], crown of the arches 4.3 m, OSM maps the footway inside), shops at its back. Measured from photographs of 1964, 1989, the 2010s and 2026 solved as cameras: belt 5.4 m, cornice 13.8 m. **Northern part**: 17 bays of 5.6 m, rough brown stones with pale joints round the arches and in strips between the bays, pairs of square windows in one pale frame, dormers on a red-brown roof, a canopy on two rough piers over the 4th of the middle seven bays; two pavilions 14 m wide: arch 7.5 m high between two Tuscan columns on pedestals, a curved pediment with a shield and leaves, an attic (square lights on the southern one, oval on the northern), a curved mansard with a round lucarne, top 21 m. **Southern part**: 30 bays of 4.82 m, smooth, plain arches on imposts, piers with a panel of rough stone, pairs of arched windows under one arch with a carved field, pale downpipes every second bay, steps up into the walk from the 5th arch on; the 4th arch is the way into the yard. Wall orange-ochre `#DBA468`, trim `#D3CBB8`, stones `#A3835F`. The short ranges and Lomonosov St repeat the same bays [E] |
| `circus` Большой Санкт-Петербургский государственный цирк, the Ciniselli Circus (P2) | 145.8, SE | 59.9383, 30.3416; `28691685` | V. Kenel, 1876–1877, for G. Ciniselli; the round wall refaced and ranges added behind it 1959–1962, the front put back since 2012 [K, no photograph of today's front found]; Fontanka Emb. 3, on Belinsky Square | **The front block** 25.2 m wide, read off photographs of 1887, 1903, 1930 and 1985 with that width as the measure [E, 0.2 m]: rusticated corner parts 4.7 m wide a step before the middle; three arched windows at 5.3 m (sill 7.4, crown 12.2 m) with mask keystones and sprays, a Muse 2.75 m high on a pedestal before each, a strip of balusters under it; panelled pilasters between; on the corners a coat of arms with two putti on a shelf over a hanging panel of trophies; entablature on 24 brackets with discs between them (13.35 to 14.97 m); attic with five theatre masks at each side of the inscription ЦИРКЪ ЧИНИЗЕЛЛИ, the years 1876 and 1877 at the corners; parapet to 18.35 m, curved corner pediments with a horse's head in an oval to 18.8 m, in the middle a lyre over a mask between two sitting Muses to 22.2 m. **Canopy** 4.4 m deep on iron posts at 2.7, 8.25 and 12.35 m from the middle, a Greek-key fringe, an arched porch with a globe at each end; five double doors. **The round wall** (circle of 27.5 m, fitted to the outline): three rows of windows in threes, string courses, cornice 16.5 m, parapet 17.5 m with chimneys and horses' heads on the piers, as in 1982. **Dome** 49.7 m wide [K], 6.3 m high, grey seamed sheet, a flat round lantern 12 m wide, top 26 m. Ranges behind: the same three storeys, on the Fontanka 19 windows, gates, a canopy with a striped board (street photographs of the 2010s). Wall pale yellow `#EAD09A`, trim `#EFE8D8`, canopy `#2B302E`, dome `#7F8A90` |
| `armenian-church` Армянская церковь (P3) | 40–42, N | 59.93538, 30.33228; `60203073`, 30.4 × 16.4 m | St Catherine, Y. Felten, 1771–1780 [K] | small, set back in a court: a four-column Ionic portico, one dome on a drum. **Sky blue** `#A8C8DE` and white |
| `passage` Пассаж (P2) | 48, N | 59.93538, 30.33450; `60203061`, 178 × 34 m | R. Zhelyazevich, 1846–1848; rebuilt by S. Kozlov, 1899–1901, who gave it its fourth storey and the porch [S:W] | a shopping street under a glass roof, 178 m long, through the block to Italyanskaya. **Nevsky front** (33.4 m [M]; the rest measured from street panoramas, ± 0.2 m): nine bays of 3.42 m, light grey-beige plaster `#CFC9B6` [E, photographs under an overcast sky]. A grooved ground floor with basket arches to 6.1 m and a belt at 7.95; four tall shop fronts to the west, four double doors under arched windows to the east; **composite pilasters** through two storeys, 8.0–17.9; windows arched below, straight under triangle and segment pediments by turns above; a frieze of running scrolls, cornice at 20.3; a parapet with pine cones and over the middle a segment pediment, 24.2, with «ПАССАЖЪ» under it. In the middle bay a **porch of two columns** with a pediment and the name in gold letters (not a tall arch). **Italyanskaya front** (heights [E]): cream `#E8D9AE` and white with fields of dark roughcast; a hall with five tall arched windows carried out over the pavement on six grooved S-brackets, globes between them, a bay window at each end. The side walls are blind party walls. The glass roof ≈ 9 m wide [E] |
| `eliseev` Елисеевский магазин (P1) | 56, N, corner of Malaya Sadovaya | 59.93441, 30.33807; `-16655507` (plot 64 × 45 m) | G. Baranovsky, 1902–1903, Art Nouveau [K] | the Nevsky front is one **enormous arched stained-glass window** three storeys high in a frame of grey-pink granite `#9A8F88`. At its sides, at second-floor level, four bronze figures ≈ 3 m: Industry, Trade, Art and Science [K]. Corner turrets with metal crowns. In the ground-floor window, mechanical puppets |
| `catherine-monument` Памятник Екатерине II (P1) | garden opposite No. 56, S | 59.93336, 30.33697; round base ⌀ ≈ 13.8 m (perimeter 43.3 m [M]) | 1873, M. Mikeshin, M. Chizhov, A. Opekushin; figure 4.35 m; four candelabra [S:W]; ≈ 15 m in all [K] | a bell-shaped pedestal of grey and red granite. On top the empress standing in an ermine mantle, sceptre in the right hand, wreath in the left, facing Nevsky (≈ 13°). **Round the pedestal nine bronze courtiers** ≈ 3 m, on a ledge at ≈ 4 m [K]: facing Nevsky Rumyantsev, Potemkin and Suvorov; then Derzhavin with Dashkova, Bezborodko with Betskoy, Chichagov with Orlov. Dark bronze. Chess players on the benches around |
| `alexandrinsky-theatre` Александринский театр (P1) | behind the monument | 59.93179, 30.33618; `28893849`, 76.9 × 56.2 m, axis 13° | Carlo Rossi, Empire, opened 1832 [S:W] | front faces 13° across the garden to Nevsky. Rusticated ground floor; above it a **deep loggia with six Corinthian columns**; on the attic the **chariot of Apollo with four horses** (S. Pimenov) [K]: rearing, flying manes, the inner pair close together, the outer two swung out, Apollo with a wreath in the raised right hand and the lyre on the left arm, on a car with Muses in relief [S: photos]; at each side of the loggia a niche with a white statue 3.9 m high [E]: a youth in a tunic on the left, a Muse with a lyre on the right; on the attic two Glories in relief fly to a wreath with a lyre; a frieze of garlands and masks; front 40 m wide, loggia 27.5 m, ground floor 5.95 m, foot of the group 25.5 m, the high block of the auditorium behind it to 34 m [E, measured on a photograph]; eight-column porticos on the side fronts [K]. Wall `#ECD27C`, columns and sculpture white |
| `public-library` Российская национальная библиотека (P1) | Ostrovsky Square 1–3, Nevsky 37, corner of Sadovaya, S | 59.93325, 30.33550; `-419489`, 180 × 70 m; the front on the square 180.4 m long faces 104° [M] | corner: Y. Sokolov, 1796–1801; middle of the square front: C. Rossi with A. Shchedrin, 1828–1834; southern end: Y. Vorotilov, 1896–1901 [K] | three buildings in one line, all with the ledge at ≈ 7.1 m, the cornice at ≈ 17.15 m and a solid parapet to ≈ 19 m [S: photos, ± 0.3 m]. **Rossi's part**, 110 m: pale grey `#C4C4BF` [S: photos of 2018–2021], columns and trim white; two wings of three windows, between them **18 unfluted Ionic columns** (interval 3.91 m [M]) standing on the rusticated ground floor before a recessed wall; behind them, in turn, **nine windows** with a lunette over each and **ten white statues** of antique writers under reliefs; below, arched windows over white panels with barred windows, a tall wooden door in the middle, marble plaques; over the cornice a low stepped **gable** 26 m wide with two Glories, a wreath and a book, and on its flat top the **seated Minerva** with a spear, ≈ 25 m. **Sokolov's part**: the rounded corner (radius 21.3 m [M]) with **six Ionic columns**, five arched windows, balusters between the columns and a higher attic with the name «РОССИЙСКАЯ НАЦИОНАЛЬНАЯ БИБЛИОТЕКА»; on both sides four bays with small triangular pediments. **Vorotilov's part**: unpainted grey-brown cement `#918C7E`, Tuscan pilasters, tall arched windows, a band of running scrolls, two risalits with a pair of half columns each, the entrance in the northern one. The ochre house next door (Sadovaya 18, `-1517594`) looks nothing like it: eclectic, four storeys |
| `rossi-street` Улица Зодчего Росси (P2) | behind the theatre | ≈ 59.9305, 30.3356 [E] | Rossi, 1828–1834: **220 m long, 22 m wide, 22 m high** [K] | two identical facades facing each other: an arcaded ground floor, then **paired white Doric half-columns** through two storeys, on yellow. The theatre's rear closes one end. Build both sides from one module (pair of columns + arched window = one bay ≈ 5 m) |
| `anichkov-palace` Аничков дворец (P3) | 39, S | 59.93296, 30.33981; `-3798383`, 91.6 × 45 m, axis 14° | 1741–1754, M. Zemtsov, G. Dmitriev, F. B. Rastrelli; rebuilt by I. Starov [K] | stands **side-on to Nevsky**: its front faced the Fontanka. Three storeys, plain, wall `#ECDCA8`. Along Nevsky its garden railing with two small Rossi pavilions (statues of warriors in niches) |
| Anichkov Bridge | | §3.23 | | |
| `beloselsky-palace` Дворец Белосельских-Белозерских (P1) | 41, S, corner of the Fontanka | 59.93270, 30.34457; `-1588865`, 89 × 52.8 m | A. Stakenschneider, 1847–1848, neo-Baroque [K] | the red backdrop of the horses. Read off four street panoramas of 2018 (KartaView), heights ± 1 m [E]. **Salmon red** `#D08A78` (the crimson `#B8504A` of the first version came from old pictures) with warm white trim `#DDD8CB`. A basement with small windows to 3.0 m and a ground storey of banded rustic to 6.9 m; one tall main storey under the entablature 16.5–18.0; above it attics with oval windows, segmental gables, a balustrade and urns. **Main storey:** Corinthian three-quarter columns, single and in pairs, on blocks carried by **sixteen bearded atlantes** (half-figures, arms over the head, growing out of a fluted tail) that stand before the ground storey; between them tall windows in rich stucco frames (lobed cartouches with scrolls and shells under broken and curved hoods), small ones over the smaller bays; iron balconies over the gates. **Fronts:** Nevsky 81 m, the cut corner 5.1 m, Fontanka 46.3 m |
| `sheremetev-palace` Фонтанный дом, Шереметевский дворец (P2) | Fontanka 34, E bank, back behind a court | front middle 59.93650, 30.34520, faces 274°; `-3801091` with the café `-16079432` | S. Chevakinsky, F. Argunov, 1750–1755; fence and gate I. Corsini, 1838 [K] | read off PastVu 599243 (1996, straight across the river, 115 pixels to the metre), 460191, 973938, 2126362, 599248, 306427, 721540; plan [M], heights ± 0.4 m [P]. A two-storey Baroque front of **nineteen axes, 2.5 m each: 3 + 4 + 5 + 4 + 3**; the sides and the middle stand 0.2 m forward under Composite pilasters (4, 6, 4). Belt at 4.9, eaves at 11.8, ridge 16.3. **Hoods over the main floor:** a segment with a garland under the sill in the side parts, a raised bow with ears and a hanging frame in the plain parts, a gable in the middle; a head in a shell under each. Triangular pediments over the sides (apex 13.9); over the middle an **attic storey of five windows** with hanging fruit, then a round pediment (top 16.9) where two lions hold the shield of the Sheremetevs. A balcony with pale turned balusters over the **glazed porch of brown wood**. Wings 13.4 m back on both sides, each with a round pediment, the southern one with a wide columned window. Windows: a transom at three fifths, one pane over two leaves, brown frames. Walls `#E7CB88`, trim `#F1ECE0`, grey metal roofs, some seventeen chimneys. **Court:** a low northern range with paired pilasters and the Baroque portal of the passage to Liteyny (a broken pediment, painted arms, top 7.3 m); at the southern end of the fence a yellow **lodge with a round end**, Doric columns and a frieze of triglyphs. **Fence:** granite foot 0.9 m, cast-iron piers every 5 m with gilded urns, panels of circles, bells and spears with a laurel wreath in the middle; the **gate** 3.6 m wide in a shallow bow, piers with shells, over the arch gilded lions, shield and crown (top 5.9 m); its right leaf stands open. The garden front, the wing of the Akhmatova Museum (three storeys) and the backs are drawn plainly, no photograph found [P] |
| `tolstoy-house` Толстовский дом (P2) | Fontanka 54 / Rubinshteina 15–17, two blocks south of Nevsky | 59.9293, 30.3418; `-1588827`, 9153 m², 230 m long with three courtyards; Fontanka front 47.1 m, azimuth 309.9° [M] | F. Lidval with D. Smirnov, 1910–1912, for Count M. Tolstoy [K]; three courtyards form an inner street with a bend, so that the archways open one after another [K] | **A street of courtyards.** Read off PastVu 2157597 (1979, parallel to the courtyard wall, 45 px to the metre), 139830, 685504, 126351 (1912), 685492 (postcard of Rubinshteina Street) and two photographs of Wikimedia Commons (the 2000s), ± 0.4 m. **Lower two floors** red brick piers `#A96853` (muted by eye after the courtyard photograph; the Fontanka photograph is oversaturated) [E] between smooth strips `#A89B82` with the windows (feet 1.75 and 5.55), a fluted band on every pier, panels with flower baskets, a string on teeth 8.2–8.9, plinth of limestone. **Above** rough grey-brown plaster `#958B7B` with trim `#C9B996`: windows 9.75, 13.6, 17.4, half-round fields over one row, panels with a bowl and swags, vases in niches, triangular hoods; the street fronts end at **20.7** under a metal mansard to 24.5, the courtyards have the sixth floor in the wall and end at **24.5** under a band of running waves. **Archways** (eight alike, both ends of four passages): layered limestone `#B6AC98`, 14.1 m wide; great arch 5.2 m, springing 8.9, crown 11.5, between two small ones 1.95 m wide (crown 6.9) in pilasters of 1.25 m with fluted scroll capitals; cartouche with a lion's mask; on the cornice obelisks to 11.8 and an oval window between each pair; over the arch a console, the year and a window between strips of ornament, a balcony above; inside a ribbed barrel vault between two aisles behind open arcades, iron lanterns. Fontanka front thirteen axes, the arch on the fifth. In the courtyards yellow bay windows, loggias with half columns `#CBAE74`, doorways with two lanterns; an open gallery with brick piers over the arch at the south end of the middle passage (seen from the Rubinshteina courtyard). The order of bays and loggias along the sides is composed [E]. Shops on the Rubinshteina side |
| `vosstaniya-obelisk` Обелиск «Городу-герою Ленинграду» (P2) | Vosstaniya Square | 59.93095, 30.36185; **36 m** [S:O]; base perimeter 49.9 m [M] | 1985 [K] | a five-sided grey granite needle that rises, splayed at the foot, straight from a low sloping base (no pedestal); a thick bronze wreath rings it at about a fifth of its height, bronze ovals in high relief hang under the wreath, one a face [photographs 1996, 2016–2026]; a **gold star** on top. It answers the Admiralty spire at the other end of the avenue |
| `ploshchad-vosstaniya-metro` Станция метро «Площадь Восстания» (P1) | NW corner of Vosstaniya Square, Nevsky and Ligovsky | axis 59.93160, 30.36049; `28962850` (with the drum `310869151`), 51.0 × 39.0 m, axis 104.2° [M]; **top 34.5 m**, drum cornice 20.3, lower parapet 9.55, columns 6.35 below and 5.5 above (read off a frontal photograph of 1996, PastVu 598088, with a camera fitted to the outline, rms 4 cm) | V. V. Gankevich, B. N. Zhuravlev, I. I. Fomin, engineer E. A. Erganov; opened in 1955 with the first line, on the site of the Znamenskaya church [S: petersburg24.ru, page of the station] | a **round hall of honey-yellow limestone**, ⌀ 38 m, with two short wings along Ligovsky. To the square and to the west five arched doors each, between **pairs of thick fluted columns without bases**; orange oak doors with round portholes and a grille, half-round fans with a scale lattice over them. On the frieze «МЕТРОПОЛИТЕН ПЛОЩАДЬ ВОССТАНИЯ» in dark letters. Above a low metal roof the drum: a pedestal with 12 lunettes, a gallery of **24 smooth columns** round a wall with blind niches and a frieze of star medallions, a dome in three shallow metal tiers with a railing, eight scrolls and a thin faceted spire. The star in a wreath (1955) and the letter that followed it are gone from the spire: today a ball and a spike; the blue letter М stands on the parapet over the middle door |
| Moskovsky station | 85, S | §3.24 | | |
| `imperial-stables` Конюшенное ведомство и церковь Спаса Нерукотворного Образа (P2) | Konyushennaya Square 1, near the Savior on Blood | 59.94158, 30.32642; `-7033683`, front azimuth 192.3° | V. P. Stasov, 1817–1823, over walls of 1720–1723; Pushkin's funeral, 1 February 1837 [K] | **Empire.** Measured on PastVu 603157 (1986, frontal; the block is 29.12 m wide on the map), checked with 603158, 439000, 1616584, ± 0.3 m [E]. **Church block:** smooth ground floor with the gate 3.5 m, over it a sunk wall with four Ionic columns (5.0–14.65), five bays; on either side a coffered niche 15.3 and a relief; cornice on blocks 18.3, attic 18.95; a low ribbed dome on a drum, 25.5, cross ≈ 30. **Ranges:** arched rusticated ground floor, square windows with hoods, eave 9.3, ridge 11.6, a taller block on the Moika. The river side, the round west end and the court repeat the photographed wings [E]. Pink-terracotta `#D8A58A`, white order, green roof |

### 4.4 St Isaac's Square and the Manege

**Why.** `isaac` and `mariinsky` (the theatre) are listed, but the square south of the cathedral is defined by a
monument and a palace that are not.

| id | position, osm, outline [M] | facts | appearance |
|---|---|---|---|
| `nicholas-monument` Памятник Николаю I (P1) | 59.93210, 30.30843 | A. Montferrand, P. Klodt, 1856–1859; statue 6 m; pedestal figures by R. Zaleman, reliefs by N. Ramazanov [S:W]; 16.3 m in all [K] | the horse stands **on its two hind legs only** [S:W]: no third support, unlike the Bronze Horseman. The rider sits upright in Horse Guards uniform with a helmet topped by an eagle, facing the cathedral (≈ 324°) [K]. **Elliptical pedestal** in three tiers [S:W]: grey Serdobol granite `#5C6064`, crimson Shoksha quartzite `#7A3B3F`, white marble `#E6E2D8`. At its four diagonals seated bronze women: Strength, Wisdom, Justice, Faith. Four reliefs: the square in December 1825, the cholera riot of 1831, the code of laws of 1832, the railway bridge of 1851 [S:W]. Railing rebuilt 1991 [S:W]; four lamp standards [K]. From the ground up, after photographs [E: heights measured on them]: a flat ring of pink granite inside the railing; **three steps of red granite**, 0.3 m each, on whose corners the lamps stand on square iron pedestals with panels of leaves; a plain step of dark granite ≈ 0.9 m; a socle of raised wedge-shaped panels, one on a pier and three on a wall; at the foot of the crimson tier a row of round-headed niches. The railing: square posts with pine cones ≈ 3 m apart, turned balusters 18 cm apart, a Greek key under the rail, a scroll of leaves through the balusters at half height. The words on the marble are gilded, the rest of the metal is dark |
| `mariinsky-palace` Мариинский дворец (P2) | 59.93060, 30.30970; `-2001070`, 123 × 116 m | A. Stakenschneider, 1839–1844 [K]; the city parliament | closes the square on the south, facing 335.4° [M]. **Measured from photographs** (a joint camera fit of four pictures on the mapped outline, rms 1.8 px; heights above the pavement) [S: photographs, E]: granite plinth 1.4 m; rusticated ground floor of eleven courses to 8.1 (windows 2.26–4.97); a **Corinthian order** on pedestals from 9.5 to 18.3 through the great windows (9.5–12.7, triangular pediments; round-headed to 13.3 in the centre and the pavilions) and small square ones (15.5–17.4); entablature with modillions to 20.6, balustrade to 22.2. Centre 20.6 m wide, 7 m forward: five bays of 3.9 m between two corner piers and four fluted three-quarter columns, five enamelled orders of the city over the arches, an attic to **27.0 m** with six scroll brackets, four panels of scrollwork and the painted arms of the city; two flags (Russia left, the city right) to 33.6 m. Seven bays of 3.84 m with six fluted pilasters on each side; pavilions of three arched bays with two round columns, a pediment to 22.9 m with a gilded medallion, a door under an iron canopy. Porch 20.9 × 5.5 m: five arches (crown 6.8 m), balcony at 8.45 m with **six urns**, seven steps between granite blocks with cast-iron lanterns, carriage ramps to the side arches. The same order along Antonenko lane (23 bays) and Voznesensky avenue (5 bays and a bent end). Colours: walls `#B1A399`, blocks of the ground floor `#AD9D8E`, order `#D9D2CC`, window frames of a yellower stone `#B8AA92`, porch pale grey `#C0C3BE`, sashes red-brown, roof green `#45855F` with a glass pyramid over the hall behind the attic (37 m; seen from the colonnade of St Isaac's, not in pictures before about 2020). Night: lamps on the ledge at 8.1 m graze the order from its foot, the porch is evenly bright, the ground floor dim, attic panels and gables lit, roofs dark |
| `blue-bridge` Синий мост (P3) | 59.93175, 30.30922 | over the Moika; **97.3 m wide**, the widest in the city, **29.4 m long** (bridge authority passport and Wikipedia agree; the earlier "≈ 35 m" was wrong) | so wide that it reads as part of the square: only the railings and the water at each side give it away. Railings and the underside of the span painted blue `#2F5D9B` (the value of `street.md` §8.3). Beside it a granite post with a trident marking flood heights [K] |
| `hotel-astoria` Гостиница «Астория» (P2) | 59.93307, 30.30896; `-3107676`, 61 m to the square (faces 270.5°), a cut corner of 13 m, 56 m to Bolshaya Morskaya [M] | F. Lidval, 1911–1912 [K] | six storeys and a mansard, measured from photographs of 1992–2018 with solved cameras [S: photographs, ± 0.3 m]. **Granite to 7.6 m**, warm grey-brown `#8B7D6F`: great arches and a low first floor over them; above it plaster, **reddish brown `#947059`** (not pale: every colour photograph agrees) with paler grey frames. **Fourteen axes to the square** (interval 4.25), three on the cut corner behind a bowed terrace, fourteen to Bolshaya Morskaya (3.93). Third floor: windows in turn under a shelf with a round relief or a panel with a festoon and a little head, false balconies on brackets; fluted pilasters between them; two putti over the great window above the entrance. Cornice 19.95 with an iron cresting, attic storey to 22.95 behind baskets of flowers, balustrade 23.8, **steep mansard with a dormer on every axis** to 26.65, a walk with a railing, ridge 29.7; white roof letters «АСТОРИЯ». **Red awnings over the arches to the square only**; a dark ribbed canopy and two lanterns at the entrance. The middle of the side front, the court and the back range are guesses [E] |
| `angleterre` Гостиница «Англетер» (P2) | 59.93355, 30.30940; `49861780`, 69.5 m to the square (faces 271°), 16.3 m to Voznesensky [M] | a house of the 1840s–1850s, a hotel since 1876; pulled down in 1987 and rebuilt after the old front by 1991; Sergei Yesenin died in it in December 1925 [K] | wall to wall with the Astoria and lower: **four storeys, 25 axes** (interval 2.48, two wider door bays), five to Voznesensky. Belts at 6.4, 9.95 and 12.8, a heavy cornice on brackets at 17.3, ridge 20.35 [S: photographs of 1990, 1996 and 2018, ± 0.3 m]. Brown rusticated ground floor `#8A6247` with eleven wide shop windows in stone-coloured cases, **terracotta walls `#9E6146`**, trim `#AE8C68`, quoined strips at the corners and beside the door bays, iron balconies with red flowers, straight cornices over the second storey, round heads on the fourth. The place of the Yesenin plaque and the wording on the roof are guesses [E] |
| `german-embassy` Бывшее посольство Германии (P2) | St Isaac's Square 11; 59.93240, 30.30632; `-1101399`, 48.6 m to the square (faces 52.4°), a cut of 11 m, 49 m along Bolshaya Morskaya [M] | Peter Behrens, 1911–1913; Ludwig Mies watched over the works [K]. The mob threw the Dioscuri of the attic down in August 1914: only the block is left | **rough Finnish granite, brown-red `#95827B`** from top to bottom. **Fourteen engaged columns** through all three storeys, r 0.58, interval 3.117, from the plinth (0.66) to 13.8, laid in courses of 0.48 m, five blocks round, with open joints (counted on the photograph of 1996), and a flat round slab for a capital; a corner pier at each end; a flat heavy entablature 13.8–16.3 and a low plain attic, 17.0. Between the columns three straight-headed windows, barred below; in the middle three doors behind steps, over them **three stone balconies** with slits. The side: pilasters for columns, three bays on the cut, sixteen along the street, the last a gate. **No dormers, no shops, no ornament, no letters.** Measured from a photograph of 1996 (rms 3 px on 8600), the side from one of 1912 [S: photographs]; the mapped bend lies 2.2 m further along than in the photograph. Yard, back walls and roof are guesses [E] |
| `main-post-office` Главный почтамт и галерея (P1) | Pochtamtskaya 9; 59.93241, 30.30078; `-1102506`, 71 × 108 m, front faces 150°; the gallery `148613748`, 18.4 × 5.2 m, 280 m from the square [M] | Nikolai Lvov, 1782–1789; portico and rusticated ground floor 1801–1803; the gallery to the house opposite by Albert Cavos, 1859 [K] | yellow `#DFBF8A` with cream trim `#EAE1D0`. **Ground floor of rough blocks** bent round arched windows (crown 4.4, belt 5.5), a dressed granite plinth; above it two rows of windows (6.7–9.6 and 11.0–12.3) between flat **Tuscan pilasters**, plain at the corners; modillions, eaves at 13.9. To Pochtamtskaya a shallow **portico of four white Tuscan columns**, the middle pair wide apart, on three arched portals, a balustrade, a pediment. **The gallery**: a basket arch 9.1 m wide and 4.75 m high over the roadway, a doorway for walkers on each side; above it **five arched windows** between coupled Corinthian pilasters, a window under a little pediment at each end, the **world clock** in the middle window on the side of the square (a small dial with hands, round it a ring with the names of cities), on the parapet the blue word **«ПОЧТАМТЪ»**. Seen from the square it closes the street. Measured on a photograph of the 1960s with a camera solved on 87 measurements against the mapped plan (median miss 9 px on 5000; heights ± 0.3 m) and checked on six more [S: photographs]. The lane, the back street, the roofs, the glass roof of the hall and the inscriptions of the ring are guesses [E] |
| `manege` Конногвардейский манеж (P2) | 59.93397, 30.30246; `-11284410`, 139 × 35 m, axis 59° | G. Quarenghi, 1804–1807 [K] | a long plain hall; the show is the east end (faces ≈ 59°): a deep **eight-column Doric portico** with a pediment, and in front of it on tall pedestals two marble groups of the **Dioscuri**, each a naked youth holding a rearing horse (P. Triscorni, 1810) [K]. Walls a pale warm grey `#DCD7D0`, columns and trim white `#F6F3EC` (photographs of 2008–2016; the yellow given here before has no source) |
| `baltic-station` Балтийский вокзал (P2; on the Obvodny Canal, not on this square) | 59.90741, 30.29877; `-2210356`, front azimuth 2.9° | A. I. Krakau, 1855–1857; the Peterhof Station until 1872 [K] | Measured on PastVu 1996116 (frontal; the mapped gallery gives the camera), checked with photographs of 1967, 1994 and 1996, ± 0.3 m [E]. **Gallery** of nine arches (30.4 m) on a terrace of steps, balustrade 8.4, over it the letters «БАЛТИЙСКИЙ ВОКЗАЛ». **Two pavilions** 12.5 m wide, open arcades below, three arched windows above, parapet 14.85. Behind the gallery a **gable** 17.5 with the great half-round window (radius 5.15) of the hall and a clock in it, two **square towers** 20.85 with battlements. A glazed hall behind; the long sides and the back are plain and guessed [E]. Walls `#D8C692`, white order |
| `warsaw-station` Варшавский вокзал (P2; on the Obvodny Canal, 118) | 59.90825, 30.30738; `31018309` (two mapped pieces with one id: the head and the train shed), front azimuth 0.8° | K. A. Skarzhinsky, 1851–1853; P. O. Salmonovich, 1857–1860; trains until 2001, a shopping centre since 2006, the food hall «Вокзал 1853» since 2022 [K] | **One long low screen, one turret in the middle, no towers at the sides.** Measured on PastVu 610570 (1987) and 987000 (1991) with the mapped corners, ± 0.2 m [E]. **Portal** 11.6 m wide, 4.2 m forward: a great arch (half width 3.17, springing 10.0, crown 13.2), corner piers with fluted shafts, a raking cornice (apex 18.3) over a table of small arches, a niche with a wreath, four corner blocks; the **clock turret** 2.9 m square, clock at 22.2 on all four sides, tip 25.75, a thin mast. **Wings** of four arches on short half columns (sill 2.95, crown 9.4), attic with panels, eaves 14.35; **corner pavilions** 6.3 m wide with one window, parapet 15.3. Rough grey stone base to 2.8. In the arch **coloured glass** since the 2000s (before: a niche with Lenin by N. Tomsky, 1949): a green fan over a picture that is yellow on the left, red and blue on the right (KartaView 2023; the subject cannot be made out [E]). Walls sand `#DDD3BE`, trim almost the same tone, dark metal windows (2019). Behind: ranges with arched windows (PastVu 134047, 134070, 2000), a glazed roof on trusses over the whole length (2022, from within); its height, the west side and the south end are guessed [E] |
| `resurrection-varshavsky` Церковь Воскресения Христова у Варшавского вокзала (P2; on the Obvodny Canal) | 59.90818, 30.30980; `28893613`, the north side to the canal, azimuth 0° | G. D. Grimm, G. G. von Goli, A. L. Gun, 1904–1908, for the workers' temperance society [K] | **Russian style, almost bare brick.** Measured on PastVu 1544024 (taken parallel to the front; 13.2 pixels to the metre), checked with 761258, 1616582, 1655451. The heights are 15–20 m more than in the building data and good to ± 3 m [E]. **Body** 23.7 with four corner piers, crosses laid in the brick, a bow gable 29.6 with a round kokoshnik, a great three-light window (11.2–19.6) in a rope of bosses; **drum** 17.4 m across, 38.8–50.6, sixteen arched windows, two rows of kokoshniks; dome 59.2 with eight shields, cross 63.3; four onion turrets. **Bell tower** over the west arm, 26 m from the dome (the data had it over the porch): square stage 24.3 with white tablets, arcade 29.6, two octagons 43.4, kokoshniks, tent 57.6, gilt onion, cross 65.2. Round side porches with half domes, an apse with a crown of kokoshniks and a low glazed gallery. The south repeats the north [E]. Yellow-brown brick `#A98A60`, white band over a granite plinth, grey-green metal |

**The Manege: what the photographs say** (wave 4; Commons, day 2016, dusk 2010, night 2012). The portico stands on a
terrace ≈ 1.17 m high, faced with thin courses of split limestone under a granite coping; nine steps between two blocks,
a ramp along each long wall (the plan is mapped in OSM as retaining walls). On each block a pedestal of **grey granite**
courses 2.62 m wide, 1.95 m high, a slab of white marble 2.16 m, and a group of Carrara marble ≈ 3.6 m high after the
horse tamers of the Quirinal: ordered 1806, set up 1817, removed in 1844, back since 1954 [S:W]. The two are **not
twins**. South (St Isaac's side): the hero strides with his left fist raised, his chlamys falls behind him to the ground.
North (boulevard side): he stands quietly in front of the horse, his right hand in its mane, his head in profile, the
chlamys wound round his lowered left forearm. Both horses rear towards the avenue over a moulded marble pillar and turn
their heads to the middle of the portico; an empty cuirass props the hero's leg; **no bridle and no reins**. On the roof
three white statues: helmeted women in long robes over the corners of the front and, with a spear, on the pediment. The
long walls: ashlar with tall plain windows, a string course, and over each window a lunette in a blind arch.
In the portico: a **frieze of horsemen** in high relief over the string course, a panel between each two pilasters, also over
the door; a white ceiling, in each bay a sunk square with a rosette; grey metopes between white triglyphs. Tones measured
against the sunlit columns: marble of the groups `#EEE6D5` (warmer than the columns), granite of their pedestals `#AEA9A0`,
limestone of the terrace `#CBC4B5`.

### 4.5 Small bridges and monuments

**Why.** These are the things visitors photograph on the canals. All four bridges are on the list of every
guidebook; without them the canals are anonymous.

| id | centre [M] | size [S:B] | facts [S:B] | appearance |
|---|---|---|---|---|
| `bank-bridge` Банковский мост (P1) | 59.93218, 30.32493, Griboedov Canal behind Kazan Cathedral | 28 × 3.1 m overall, between the backs of the abutments (bridge authority passport, fact-checked); `street.md` §8.3 quotes Wikipedia's 25.4 × 3.25 m with 1.83 m clear between the railings: the same bridge measured differently. Build from the outline: deck 1.85 m wide, span 20.6 m [M] | pedestrian chain bridge, 1826, W. von Traitteur, sculptor P. Sokolov; restored 2017–2019 | four **griffins** (winged lions) ≈ 2.4 m high by the bridge authority, 2.85 m by Wikipedia (probably to the wing tips), sit in pairs at each end; cast iron with a dark patina, **wings of gilded copper** raised high. The chains come out of their mouths: the lions hide the pylons, so each pair looks across the water at the other [K]. Over each head an arched bracket with a white globe lamp. Plank deck, railing of fans and palm leaves |
| `lion-bridge` Львиный мост (P2) | 59.92692, 30.30140, Griboedov Canal | 27.3 × 2.9 m overall (bridge authority passport, fact-checked); Wikipedia and `street.md` §8.3 give 22.4 × 2.2 m between abutments and railings; deck 2.2 m [M] | 1825–1826, the same authors | the same idea with four seated **lions** ≈ 2.2 m [K], painted white `#E8E6E0`; chains from the mouths. Railing: a net of diamonds with half-round rosettes; two eight-sided lanterns at mid-span |
| `lomonosov-bridge` Мост Ломоносова (P2) | 59.92844, 30.33582, Fontanka | 62.9 × 16.1 m overall (bridge authority passport, fact-checked); Wikipedia and `street.md` §8.3 give 57.1 × 14.7 m; 3 spans | 1785–1787 | the last of the Fontanka's towered bridges: on each river pier a pair of open **granite pavilions with small domes** (four in all), joined in pairs by heavy hanging chains that once lifted the middle span. Four granite obelisks with lamps at the ends |
| `egyptian-bridge` Египетский мост (P3) | 59.91691, 30.29726, Fontanka | 53.3 × 27.6 m, one span | bridge of 1954–1955; sculpture of 1826 by P. Sokolov | four black cast-iron **sphinxes** with gilded headdresses on granite pedestals at the corners, and iron obelisk lamp posts with six-sided lanterns |

**The sphinxes of the Egyptian Bridge as built (wave 4, `beasts`).** Measured on five photographs of Wikimedia Commons at once: the
sphinx before its obelisk at the bridge, and four of the pair on the Malaya Nevka, which was cast in the same mould (from both sides,
from the front and from behind). Five cameras and 17 points of the figure were fitted together (2.3 to 4.6 pixels off in pictures
960 wide); the iron plate, taken as 2.9 m long, gives the scale:

| thing | as built | mark |
|---|---|---|
| size | 2.75 m from the rump to the toes; over the plate: the tip of the crest 2.0 m, the crown of the hood 1.57 m, the lips 1.12 m, the back 0.65 m; the plate 2.9 × 1.1 × 0.06 m | [E], measured |
| body | dull grey-green iron, smooth as a cast; a deep level trunk, a round shoulder with the edge of the blade as a half-moon behind it, an egg-shaped thigh with a sharp edge before the flank, the foot drawn up under the belly, closed paws, the tail tucked under the rump | [E] |
| face | a calm full oval, the nose in one line with the forehead, heavy lids without pupils, no smile, large ears before the hood | [E] |
| hood | plain iron, one stiff cloth 0.68 m wide, half as wide again as the head; from a point on the back of the skull two flaps part over a tongue that runs out between the shoulder blades and ends in a cut edge; the flaps hang to the shoulders | [E] |
| diadem | an iron band with gilded half-round drops and two lotus buds over the brow; its gilded border is flat over the brow between two corners and falls to the ears; over it a row of shells grows into a plume 0.5 m high; its tip bends **back** at the bridge and **forward** on the Malaya Nevka | [E] |
| lappets | from beside the diadem down the front edge of the hood to the breast, 31 gilded bars with the iron showing between them, twice as wide at the breast as at the brow | [E] |
| pedestal | three blocks of coarse pink-grey granite with black flecks one behind the other, open joints, no plinth, no cornice | [E] |
| place | where the wings of the bridge meet the embankment, within 0.8 m of the four OSM nodes «Сфинкс»; each lies square to the bank with its back to the river (335° on the north bank, 155° on the south) | [M] nodes, [E] heading (camera fitted to the photograph) |
| obelisks | four, alike, at the notches of the bridge's OSM outline where the steel span meets the abutment, 10 to 17 m from the sphinx of their corner; 7.3 m of dark green iron: a moulded foot 1.1 m wide, a needle from 0.76 to 0.46 m wide over 6.3 m, a point of 0.6 m; every face framed by ribs into tall plain panels and four square ones, in each square a dull gilt rosette, 0.37 m across at the bottom, 0.25 m at the top; a scrolled bracket towards the roadway with a six-sided lantern 0.74 m high | [E], measured |
| wings | from the obelisk to the sphinx a curved parapet of plain granite blocks about 1.2 m over the footway, a cornice under it and a granite wall down into the water; the iron railing stands on the span only | [E] |

| id | position [M] | facts | pedestal and pose |
|---|---|---|---|
| `suvorov-monument` Памятник Суворову (P2) | 59.94590, 30.32988, Suvorov Square at Trinity Bridge | M. Kozlovsky, 1801 [K]; inscription [S:O]: «Князь Италійской Графъ Суворовъ Рымникской. 1801 г.» | a round pedestal of pink granite ≈ 4 m high, ⌀ 2 m [K]. On it the general as the god **Mars**, 3.4 m [K]: a young man in Roman armour and plumed helmet, striding; the right hand raises a short sword, the left holds a round shield over a small altar. Dark bronze. He faces the bridge (≈ 330°) |
| `chizhik-pyzhik` Чижик-Пыжик (P3) | 59.94170, 30.33802 | 1994, R. Gabriadze; **0.11 m** tall [S:O] | a bronze siskin on a stone ledge 0.3 m wide set in the Fontanka embankment wall ≈ 2 m below the parapet, by the 1st Engineer Bridge. Coins lie on the ledge: landing one brings luck |
| `shi-tsza` Ши-цза (P3) | 59.95255, 30.33122 and 59.95262, 30.33157, Petrovskaya Embankment | two Manchurian guardian lions of grey granite, set up 1907; ≈ 4.5 m with pedestals [K] | squat frog-like lions with curly manes and open jaws, one with a ball under the paw, one with a cub; they flank a wide granite stair down to the Neva |
| `peter-cabin` Домик Петра I (P3) | 59.95329, 30.33085; `28712275`, 23.2 × 17.8 m | the log house of 1703, ≈ 12 × 5.5 m [K], inside a brick case of 1844 [K] | what is seen is the case: a one-storey red-brick pavilion with large arched windows and an iron roof, in a railed garden with a bronze bust of Peter |

**The other famous lions and sphinxes (wave 4, `beasts`).** Pairs that stand before a house or on a pier, each a small model of its own
carved after photographs on Wikimedia Commons; the origin, the photographs and what the model leaves out are in the head of each file:

| id | position | facts | appearance |
|---|---|---|---|
| `lobanov-lions` | Admiralteysky Prospect 12, the two nodes «Лев» [M] | P. Triscorni, about 1810 [S:W] | white marble watch lions, 2.4 m long [E], on red granite over a man's head; the inner forepaw on a ball, the heads lowered and turned to each other |
| `lobanov-house` | the house itself, «дом со львами», `-3077276` [M] | A. Montferrand, 1817–1820 [K] | the triangular block behind the lions: yellow plaster, white trim, a plinth of brown-pink granite, a ground floor in bands with round-headed windows; **a portico of eight Corinthian columns on an arcade one can walk through** towards the Admiralty and another towards the cathedral, the arms held by two winged Glories over the cornice; balustrades under the windows, a frieze of wreaths, a steep skirt of green sheet iron; eaves 16.1 m [E, photographs] |
| `mikhailovsky-lions` | cheek walls of the front stair, §3.15 | cast iron, 1824, the mark of the foundry on the plinth [S: photo] | white; they stand **along** the front facing each other, the forepaw nearer the square on a ball; two models, not a mirrored pair: the western one parts its lips, the eastern one grins and has turned its head to the square; 1.37 m high [E] |
| `yelagin-lions` | western front of Yelagin Palace, terrace `173206736` [M] | casts of the same two models, 1822 [S: photo] | on low blocks at the foot of the stairs, the ball on the side of the stairs; terrace of grey limestone, white railing of crossed spears |
| `yelagin-spit-lions` | the two nodes «Лев» at the western tip of Yelagin Island [M] | brought from the Stroganov dacha in the 1920s [S:W] | naive cousins of the Medici lions in white-painted stone, 2.08 m long [E], on pink granite: a flat mane of wavy locks, round eyes, ribs cut into the flank |
| `malaya-nevka-sphinxes` | «Пристань со сфинксами», Kamenny Island [M] | trial casts for the Egyptian Bridge, 1820s, here since 1971 [S:W] | the sphinx of the bridge painted **fresh green**, plume, diadem and lappets dull gold; on blocks of pale grey granite at the head of a landing paved with granite slabs, iron mooring rings beside them, looking at the river |
| `stroganov-sphinxes` | court of the Stroganov Palace, the two nodes «Сфинкс» [M] | end of the 18th century, at the dacha pier until the 20th [S:W] | pink granite, 1.5 m long [E]: a low cap pleated to a fringe over the brow, two lappets like ladders, ears before the cloth, the tail round the outer haunch; on rough blocks of limestone |
| `bezborodko-pier` | Sverdlovskaya Embankment, the four nodes «Сфинкс» [M] | terrace of the 1780s, sphinxes cut anew by A. Rotach's design, 1959–1960 [S:W] | grey granite with black flecks; the cap smooth, its edge a roll over the brow; short furrowed ends of the cloth on the breast |
| `bezborodko-lions`, `bezborodko-lions-east` | Sverdlovskaya Embankment 40, the fence and its gates [M] | 29 lions, 1784 [S:W] | seated cast-iron lions 1.03 m high [E], 2.56 m apart, a chain of thick links from mouth to mouth, a plain iron fence behind; at both ends a gate between stone piers with vases |
| `laval-lions` | English Embankment 4, the entrance [M] | about 1810 [K], after the lions of Nectanebo in Rome [K] | red granite, 1.42 m long [E], smooth: no mane but two long lappets beside the face, the head square to the body so that the two look at each other over the steps |

Monuments already described elsewhere: Kutuzov and Barclay de Tolly (§3.7), Pushkin (§3.15), the Column of Glory
(§3.21), Alexander Nevsky (§3.25), Peter I at the castle (§3.14), Krylov (§3.16).

### 4.6 The rest

| id | position, osm, outline [M] | facts | appearance |
|---|---|---|---|
| `lidval-house` Дом Лидваль (P2) | middle of the court 59.95703, 30.32084; `-1273188` with a light yard and three passages; Kamennoostrovsky 1–3 / Malaya Posadskaya 5, the court opens at azimuth 244.3° [M] | F. Lidval, 1899–1904, for his mother Ida Lidval; first prize of the city for the best fronts, 1907 [K] | **The first large house of the northern modern style.** Low north wing (3 storeys, eaves 14.75 m), south wing (4, 19.4 m), back of the court (5, 24.2 m, middle gable to 29.7 m), read off PastVu 2296853, 244688, 244684, 187123 with the mapped 30.2 m of the back front and the men at the walls as measures, ± 0.4 m [P]; the house on Malaya Posadskaya 22 m and the axes there and on the long street front [E]. Colours after the repainting (Commons «Дом Лидваль, новое окрашивание» 02–18): rough plaster `#B3A58B`, smooth dressings `#CEC2A6`, dark fields `#6B5F55` (the whole back front), terracotta panels `#B2674D` with squirrels and flowers, dark brown sashes with small panes above, grey talc stone `#A9A599` over granite. **Portals:** with fish and curled posts in the north wing, with lions, roses and lanterns on chains in the south wing, an arch with an owl and the year 1902 at the back; ferns, toadstools and a lizard on the piers of the veranda. Two iron balconies with spiders at the back (PastVu 1428509). **Fence** on the street line: low granite wall, swinging bars, high posts, hexagonal lanterns with wide black roofs at the two carriage gates (PastVu 1110416, 2637629) |
| `house-with-towers` Дом с башнями, the Rosenstein house (P2) | 59.96578, 30.31266; `-2139268` with the towers `-4080817` and `-4080818`, 1663 m²; Leo Tolstoy Square, Kamennoostrovsky 35 / Bolshoy pr. of the Petrograd Side 75; front azimuth 250.7° [M] | K. Rosenstein and A. Belogrud, 1913–1917 [K]; since the 1990s the theatre «Русская антреприза имени Андрея Миронова» [K] | a castle in the middle of a tenement quarter: off-white plaster `#D9D5CB`, dressings of rough slate-grey stone `#848582` [E, KartaView 408730358 of 2019]. Read off PastVu 327644 (1958, long lens) with the 10.1 m of wall between the towers as the measure, ± 0.4 m; it agrees with the mapped 39 m of the towers, but the walls are higher than the mapped 24 m: cornice **28.2**, balustrade 30.5. **Towers:** hexagons of 3.9 m a side, a face parallel to the front, on three stepped corbels with teeth (4.4–7.6) over a narrower hexagonal foot with little arched doors; quoins at every corner; high up a **coupled pointed window** with crockets on a corbelled sill (23.8–28.3), on the outer faces a narrow one; two cornices on teeth and a gallery of balusters with balls on the posts (35.3–38.9). Windows below it: left tower at the first and second floor, right one at the first and third; only the left one has the ring of a **clock** (31.2 m, ⌀ 3 m). **Between them** a pointed portal 5.5 m wide, point 8.25 m, three windows to a floor (feet 10.5, 14.95, 19.5, 24.0), blocks round those of the first and third floors, a gabled hood and two small balconies on the axis, round heads at the top, a steep seamed roof to 33.8. **Flank on Leo Tolstoy Street** (39 m, eleven axes, PastVu 592674, 1561575): two pointed arches, the second is the gateway to the yard; two bay windows of two floors on scroll brackets at the fourth and eighth axes, an arch with arms between their floors, a balcony on top; strings on teeth at 10.4 and 19.4; round-headed windows with breasts under a long balustrade. **Flank on Bolshoy** (35.5 m, PastVu 1100317, 1217796, less well seen): a pointed arch under every axis, round lights between them, a hanging loggia on four corbels near No. 77; ten even axes [E] |
| `kshesinskaya-mansion` Особняк Кшесинской, the Museum of Political History (P2) | front middle 59.95435, 30.32444; `43679385` with the turret part `832372334`, 98.9 × 86.9 m as mapped; Kronverksky prospekt 1 / Kuibysheva 2–4, front azimuth 244.3°; the mosque stands beside it | A. von Gauguin (Gogen), 1904–1906, for the ballerina Matilda Kshesinskaya [K]; headquarters of the Bolsheviks in the spring of 1917, Lenin spoke from the balcony [K]; the mapped outline joins it with the former mansion of V. Brant by a museum hall of the 1950s | read off PastVu 598623 and 598620 (1996), 699812 (nearly straight), 1809338, 1984035, 117813, 1349597, 331613, 496779, 1505988, 1505989; plan [M], heights ± 0.4 m [P]. **Northern Art Nouveau, volumes of unequal height round a court.** The house: a foot of **rough red granite** to 1.6 m with small barred windows and one arched, **smooth grey granite** in long courses to 4.2, above it **light glazed brick** `#D9D0BC` with wide raked joints (pattern brick, course + 200); three windows and two on the ground floor, two pairs and a French window with a balcony on stone consoles over them, every group under an **iron beam** with studs; a frieze of blue-grey glazed tiles with six **iron garlands** between curved brackets under an eave that reaches 1.2 m out (soffit 11.2), a brick parapet to 13.1. At the southern corner an **eight-sided turret**, its first side flush with the front, slit windows, wreaths, a wide cap at 12.7, brick merlons with iron lyres, a **dark red dome** (15.7) and a mast (19). To the right the low block (eave 6.9) with two wide windows and the pavilion of the **winter garden**: a bay of iron and glass 7.5 m wide, two broad pale posts that go over the glass vault as arches between the flat middle with an oval wreath and the rounded ends; the parapet over it rises at both ends; on its garden side a stair with vases. To the left a **granite wicket with a horseshoe arch**, a carriage gate, posts with iron lantern cages. Behind the court a brick range with a rough archway and wreaths. Towards the garden the hall of the 1950s: grey marble, a wide flight of steps, brown cornice (15.4). On Kuibysheva Street the Brant mansion, light brick with a rail on the cornice, and the **pale stone gate tower** 16 m high with a moulded arch one can walk through, three windows and a relief of a man holding a horse. Backs, the court entrance and the short sides are drawn plainly [P] |
| `narva-gate` Нарвские триумфальные ворота (P2) | 59.90091, 30.27385; `73174258`, 22.2 × 10.3 m; 100 m inside the south edge of the bbox | V. Stasov, 1827–1834, for the Guards returning from Paris; **over 30 m high, 28 m wide; arch span over 8 m, 15 m high**; the core 8 m deep, column axes 10.7 m apart front to back [E, camera solved on an oblique photograph]; brick clad in copper sheet; Victory in a chariot of **six horses** (horses by P. Klodt) [S:W]. The Glories of the spandrels are by I. Leppe [K] | a single-arch triumphal gate entirely sheathed in green painted metal: a mid green `#6A9776` in the sun, dark only in its shadows [S: photos] (`#3E5A4E` came out nearly black in the city). Twelve Corinthian columns [K], in groups at the sides of the arch; between them niches with four **Old Russian warriors** in mail [S:W]; winged Glories in the spandrels [S:W]; on the cornice over the columns eight winged figures, four a side: the outer ones with a spear hung with two crowns and a palm, the inner ones with a wreath lifted to the middle and a horn [S: photos]; on top the six-horse chariot, light rearing horses fanned out, brush manes, broad pointed collars with a boss, one heavy chain from horse to horse, a pole that ends in a ram's head between the inner two, no reins, all on a low arched plinth in the front slope of the roof; Victory bends forward over the garlanded rim with her head bowed, a wreath held flat in the right hand, a palm along the lowered left arm, the wings thrown up in a V [S: photos]. Attic inscription in gilt letters [K]: «Побѣдоносной Россійской Императорской Гвардіи. Признательное Отечество въ 17 день августа 1834 года». Stands on a traffic island in Stachek Square |
| `smolny-institute` Смольный институт (P2) | ≈ 59.9463, 30.3966 [E]; within `-2133719` | G. Quarenghi, 1806–1808; front ≈ 220 m [K]; headquarters of the 1917 revolution, now the governor's office | faces 272°. Three storeys, yellow `#EAD07C`; in the centre an **eight-column Ionic portico** with a pediment, raised on a ground-floor arcade [K]. A straight avenue leads to it from two **propylaea** (1923–1924): a pair of five-column pavilions inscribed «ПЕРВЫЙ СОВЕТ ПРОЛЕТАРСКОЙ ДИКТАТУРЫ» and «ПРОЛЕТАРИИ ВСЕХ СТРАН, СОЕДИНЯЙТЕСЬ!» [K]. Before the portico a bronze **Lenin** (59.94626, 30.39580 [M]; 1927) with the right arm stretched forward. Fenced and guarded: the player stays outside |
| `tauride-palace` Таврический дворец (P2) | 59.94791, 30.37585; `-3801092`, 243 × 166 m, axis 92° | I. Starov, 1783–1789, for Potemkin; the State Duma sat here 1906–1917 [S:W] | faces ≈ 2° (Shpalernaya Street). Deliberately bare: a two-storey centre with a **six-column white portico** (Roman Doric, triglyph frieze) and a **flat green dome on a low drum**; one-storey galleries lead to two-storey wings that enclose a wide forecourt behind an iron fence [S:W]. Wall `#ECD484` |
| `transfiguration-cathedral` Спасо-Преображенский собор (P2) | 59.94303, 30.35248; `-5802451`, 46 × 36 m | V. Stasov, 1825–1829, Empire; 41.5 m; four-column Ionic portico 12 m high; main dome and four corner bell cupolas [S:W] | wall `#ECD98A`, columns white, domes dark grey with gilt crosses [E]. **The fence** (1832–1833) [S:W]: **102 captured Turkish bronze cannon barrels, set muzzle down in threes on 34 granite bases**, the middle barrel of each three taller and topped by a gilt crowned double-headed eagle; heavy chains swing between the groups. Barrels dark green-brown `#4A4A3A` |
| `vladimir-cathedral` Владимирский собор, with `vladimir-bell-tower` and `vladimir-chapels` (P2) | 59.92820, 30.34841; `38611014` (cathedral), `38611013` (bell tower, 211 m²), `48437544` and `48437542` (chapels); the axis of the cathedral 272.7° [M] | church 1761–1769 by an unknown master, ascribed to Pietro Trezzini or to the circle of Rastrelli, consecrated 1783; western porch A. Melnikov 1830–1831; bell tower G. Quarenghi 1791, raised by F. Rusca 1848, who also built the chapels [S:W]; closed 1932, a library store and a factory, services again from 1990 [K] | **Baroque**, not classicism. Heights read off photographs (KartaView 2023–2024, PastVu 687774, 2132336, 2553123), scaled by the mapped plans, ± 1.5 m [E]; no published figure was found. **Cathedral:** a rusticated ground floor to 5.2 m, giant Corinthian pilasters to 13.7, eaves 15.5; between them tall arched windows under hoods and an oculus over each; four corner towers at ± 7.9 m on drums to 27.2 with gilded onions; the central drum to 31.6, an eight-sided gilded dome with oculi to 37.4, a lantern with a small onion, the cross ≈ 47.8. The western porch is a temple front: four pairs of Corinthian columns, on the yellow frieze the gilded words «ВЛАДЫЧИЦА ПРИИМИ МОЛИТВЫ РАБОВ ТВОИХ» between the outer columns (KartaView 2630916747, 19 May 2026), a pediment with a cross in rays between two angels; red-brown sheet roofs. Walls pale apricot yellow `#E4B982` (measured against the white columns on the KartaView picture of 3 June 2024, overcast), details `#EFEAE0`, roofs `#85594C`. **Bell tower:** a square of 15.6 m with cut corners; ground tier to 11.0 m with banded rustic and deep white arches; second tier to 22.2 with Tuscan three-quarter columns, arched windows under pediments, blind niches on the narrow sides; an attic to 25.1; two round open tiers of eight pairs of columns, Ionic with its cornice at 34.8 (radius 7.0) and Corinthian at 46.7 (6.75); a gilded dome a little higher than half a ball to 55.4, the cross ≈ 64.3: taller than the cathedral (camera of PastVu 687774 solved on the plan, rms 0.9 px). **Chapels** in the corners on Vladimirsky Prospekt: eight-sided, 6 m across, on rough limestone, segmental pediments with rays on the four diagonal sides, a white attic, an eight-sided dark iron dome, 8 m in all |
| `dostoevsky-monument` Памятник Достоевскому (P3) | 59.927461, 30.347538 (a node), Bolshaya Moskovskaya Street by the Vladimirskaya metro; he looks along the street, azimuth 2° | L. Kholina with P. and P. Ignatiev, architect V. Petrov, opened 30 May 1997 [M] [K]; the bronze 3.5 m high [M] | a stooping seated man, the overcoat over his shoulders, the hands joined, on a rough square bronze seat 1.4 m high; under him a plain block of dark brownish granite 1.76 m square and 2.2 m high, on one low step of light granite slabs; along the kerb thick posts of light granite a metre high with two rails between them. Measured on KartaView pictures of 2017 and 2023, all from behind: face, hands and the letters on the front are [E] |
| `andrew-cathedral` Андреевский собор with the Church of the Three Saints (P2) | 59.93981, 30.28335; `84046074` (43.7 × 28.6 m with the tower) and `84046107` (31 × 16.5 m); the corner of the 6th Line and Bolshoy Prospekt of Vasilievsky Island, front azimuth 238.7° [M] | cathedral A. Whist, 1764–1780, on the site of a wooden church burnt by lightning in 1761; closed 1938, a museum store, services again from 1992 [K]; Three Saints G. Trezzini, 1740–1760 [K] | **Baroque.** Measured on six photographs of 1911–1989 (PastVu 2073536, 1503199, 134899, 474638, 134898, 1623833) solved together with the mapped outline, ± 0.3 m [E]. **Body:** one tall storey, giant Tuscan pilasters 6.7 m, eaves 8.75; three round-headed windows 1.95 × 4.85 m with iron grilles on each long side; a triangular pediment and an arched door on each side of the tower; round arms on the north, south and east, over the first two a Baroque gable with a round window. **Bell tower** before the west front: diagonal piers with paired pilasters, walls between them hollow in plan; three arched doorways, over the western one a gilt cartouche with two putti; belfry cornice 18.3, a bell-shaped metal roof with ribs, a small tier with volutes 28.6, an eight-sided needle, ball 40.2, cross 43.4. **Dome:** eight-sided drum, cornice 24.4, attic 25.9, faceted dome 32.2, lantern 37.3, onion, cross 49.5; round it four slender two-tier turrets, crosses 35.2. **Colours** (KartaView 2019, dusk): walls salmon-pink `#E4ABA0`, order cream-white `#F0EAE0`, domes, needle and roofs grey zinc `#B2BCC0` / `#8F9A9E`, balls and crosses gilt. **Three Saints** (PastVu 1230700, 138253, 1742190): two rows of windows, eaves 8.5, pedimented projections north and south, a gabled porch to the 6th Line, a lower eastern part with a three-sided apse, a blind eight-sided drum with a green helmet, cross 22.9; ochre-salmon walls and a red-brown roof as in the one colour photograph, of 1997 — today's colour was not found [E] |
| `stieglitz-museum` Музей Штиглица, the Stieglitz Academy (P2) | middle of the front 59.94300, 30.34124; `-1394028`, front 64 m, two inner yards; Solyanoy Lane 13–15, beside the Panteleimon Church; front azimuth 87.2° [M] | M. Messmacher, 1885–1896, for the school of technical drawing of Baron A. Stieglitz [K] | **Italian Renaissance in grey sandstone** `#A5A096` over a rough foot of brown granite, dressings of the ground floor windows in yellow stone. Measured on Commons «Art and Industry Academy SPB 02», ± 0.3 m [P]: belt 8.25–8.95, Corinthian order 10.2–15.7, cornice 18.0, balustrade 19.9, pediment 21.6 m. A middle of three deep arches between columns, shoulders with a small window under a bull's eye, wings of three pairs of arches, ends with a statue in a niche under a round pediment. Frieze of portraits on red and artists' names on blue (ЭЙЗЕНГОЙТЪ, ПИНТУРИККIО, ГИРШФОГЕЛЬ …; plates that could not be read stay blank). Bronze door, two candelabra with children, a winged genius on the pediment. Behind it a green copper dome on a rectangle (to 30.6 m) and the **glass vault of the exhibition hall** (33 × 23 m, top 30.7 m), sizes of both [E] after PastVu 1591732, 1588956 |
| `panteleimon-church` Пантелеимоновская церковь (P2) | 59.9425, 30.3412; `96827444` (44.3 × 25.5 m with the wing); the corner of Pestelya Street and Solyanoy Lane, closes the walk from the Summer Garden over the Panteleimon Bridge; the long side to the street, the apse to the lane, azimuth of the western wall 264.3° [M] | I. K. Korobov, 1735–1739, in memory of Gangut (1714) and Grengam (1720); marble tablets of the regiments on the walls 1914 [K]; the blind apse window was glazed in 1865 (PastVu 1716934) | **Anna Ioannovna's Baroque.** Measured on six photographs (PastVu 1716934 of 1865, 1510312 of 1975; four KartaView spheres of 2018) solved together with the mapped outline, ± 0.3 m [E]. **Body:** one storey of wide Tuscan pilasters (order 5.95, cornice 7.4 with a red frieze), a panelled white parapet 8.6; from the west along the street: arched door with an icon, two windows, a group window–relief–window under one white hood of three waves with a wide low thermal window over it, then the transept: tablet, two windows, tablet, window; its arm rises over the parapet as an attic storey with a segmental window between two oval niches under a pediment (12 m), the same on the lane side. **Apse** round, an empty niche between two windows, over it a tall gable with S-shaped flanks and two volutes 11.6. **Dome** on two octagons, sides on the axes 5.1 m, on the diagonals 3.1: low tier 13.95 with a gallery rail and a little gabled house at every diagonal, drum 20.6 with paired pilasters and pedimented windows, a tall faceted dome 27.3, lantern 30.6, one dark onion, cross 37.4. **Bell tower** over the western part (17.3 m west of the frame origin, not over the western wall): square tier with a blind arch and a round window 13.8, belfry 21.5, bell-shaped eight-sided dome, lantern 27.9, a dark onion drawn into a needle, cross 36.8. A two-storey wing with an arched passage and a tin-roofed porch on Solyanoy Lane. **Colours** (KartaView 2018): walls brick-red `#B7634C`, drum pinker `#C8746C`, order white `#EDEBE4`, domes very pale grey-green `#CBDBDC`, onions blackish green `#36423F`, roofs grey zinc, crosses gilt, drainpipes red |
| `simeon-anna-church` Церковь Симеона и Анны (P2) | 59.9386, 30.3458; `96148838` (44.6 × 30 m as mapped); the corner of Belinsky and Mokhovaya Streets behind a railing with a hedge; the bell tower to Mokhovaya, the long side with the porch to Belinsky Street, azimuth of the western front 264.7° [M]. The little domed chapel at the corner (`96148878`, 1808) is part of the model (`simeon-anna-church/chapel.js`; PastVu 1510310 and 705950 of 1977: round hall under a ribbed dome 9.4 m, a porch of four columns on the cut corner, a low wing along each street; its colours are those of the church [E]) | M. G. Zemtsov, 1731–1734; the low windows arched in the 19th century (PastVu 874579 of 1912), rectangular with pediments again by 1973 [K] | **Baroque between Peter's time and Anna's.** Measured on five photographs (PastVu 874579 of 1912, 2555871 of 1949, 1944208 of 1962, 2541394 of 1973, 1510310 of 1977) and a KartaView sphere of 2018 solved together with the mapped outline, ± 0.3 m [E]. **Block** 24 × 12.9 m, walls with quoins of 0.52 m courses, cornice 13.9 that lifts into an arch in the middle of each of the four sides (15.4); to the street a porch of four Corinthian columns in two pairs (order 4.7, balcony 6.4), an arched window 2.3 × 3.7 over it, a dark metal shield with a crown across the arch of the window. **Dome:** octagonal drum with Corinthian pilasters folded round the corners, eight arched windows with white panels over them, cornice 22.3; a dark tin attic; a faceted dome of diamond tiles 29; an octagonal lantern with scrolled consoles and the cornice broken out over them 32.7; a roof in two steps, a flat turnip, cross 39.5. **Refectory** one storey (pilasters 4.8, triglyph frieze, eave 6.5) of six bays 3.2 m, windows with pediments on consoles; mansard roof (break 9.95, ridge 12.7) with two round dormers a side; the same shape one bay long in the east (arched windows today) with a round apse. **Bell tower** on the axis: rusticated foot with an arched door, two square open tiers (pediments on four sides 13.5–15, cornice 20.95), two octagonal ones with cut corners (round clock openings in wreaths; panels) 28.3, a needle with a flared foot, ball 40.9, cross 43.4 [E]; the 47 m of the guidebooks do not fit the mapped width of the tower. The northern side is not on any photograph found and repeats the southern [E]. **Colours** (KartaView 2018, 2019, 2026): walls ochre `#E3BF84`, order white `#EFEADD`, domes, roofs and needle dark green tin `#4F6059`, shield nearly black |
| `vitebsky-station` Витебский вокзал (P3) | 59.91955, 30.32943; `-13933407`, 162 × 96 m | S. Brzozowski and S. Minash, 1901–1904, Art Nouveau; the site of Russia's first railway station (1837) [K] | asymmetrical: a **clock tower** at one corner, a big **segmental glazed gable** over the main hall, a metal dome; iron-and-glass train sheds behind. Wall `#D9CDB4` [E] |
| `finlyandsky-station` Финляндский вокзал (P3) | 59.95632, 30.35690; `-2123616` | building of 1960 [K] | a low modernist hall with a thin spire. On the square towards the Neva the **Lenin on an armoured car** (1926): a bronze figure, arm out, on a stylised turret of granite |
| `yusupov-palace` Юсуповский дворец (P3) | 59.92935, 30.29910; `123243367`, 133 × 87 m | on the Moika; 1770s, J.-B. Vallin de la Mothe, rebuilt 1830s [K]; Rasputin was killed here in 1916 | a long three-storey yellow front `#EAD27A` with a six-column portico on a rusticated base and a wooden-shuttered basement; white columns |
| `synagogue` Большая хоральная синагога (P3) | 59.92473, 30.29173; `80424628`, 55.3 × 45.5 m | 1880–1893, Moorish style; dome ≈ 47 m [K] | striped terracotta and buff walls, horseshoe arches, a ribbed dome on an eight-sided drum |

---

## 5. What is not verified

Read this before trusting a number. Nothing here was checked against a photograph or a measured drawing: the
machine this was written on could read text pages and the OSM extract, and nothing else.

**Whole classes of data that are estimates.**

| what | status |
|---|---|
| every hex colour | [E]. The names of colours are sourced in places (Moskovsky station "yellow-sand", Twelve Collegia "red-brown", New Holland "red unplastered brick", Marble Palace stones); the hex values never are. Sample photographs before the art pass |
| level tables (the height of each storey, cornice, drum, lantern) | [E] almost everywhere. They are built to add up to the sourced total and to the proportions I remember. Totals marked [S] are reliable; the split is not |
| numbers of window axes and bays | [E] unless a row says otherwise |
| sizes of statues, lamp posts, fences, pedestals without a mark | [E] |
| poses of statues | [K]: described from memory, good enough for a silhouette |
| pre-reform spellings of inscriptions | sourced where marked [S:W] or [S:O] (sphinxes, Suvorov); the others are [K] and may have a letter wrong |
| everything marked [K] | recalled, not re-read. Dates and architects marked [K] are standard reference facts and are very probably right; dimensions marked [K] deserve a second look |

**Specific doubts.**

| object | doubt |
|---|---|
| Alexander Column | which way the angel faces (written as the Winter Palace, [K]) |
| Bronze Horseman | pedestal dimensions. Heights also conflict between sources: the 10.4 m total used here is the Russian figure; English-language references give about 6 m for the statue, 7 m for the pedestal and 13 m in all |
| Kazan Cathedral, pavilion reliefs | which of the two reliefs is on the east and which on the west pavilion: not confirmed, see §3.7 |
| Anichkov Bridge | which way each group faces along the avenue: not confirmed, see §3.23. Corner positions and horseshoes were checked |
| Column of Glory | the number of cannon barrels: 104, 108, 128 and 140 are all in print, see §3.21 |
| St Isaac's | the texts of the four frieze inscriptions and which is on which portico; the programme of the roof statues; how the 112 columns divide between porticos, drum and bell turrets |
| Winter Palace | the present roof colour; the exact count of roof statues and vases per facade |
| General Staff | column counts of the porticos on the long wings |
| Admiralty | length of the side facades: sources give 163 m and 140 m; OSM gives 176 m to the river pavilions |
| Kazan Cathedral | the geometry of the colonnade rows (radius, number of rows per segment) and the column height |
| Kunstkamera, Singer House | total heights: not found in the sources read; [E] |
| Nikolsky Cathedral | heights conflict: cathedral 52 m in one source, 46.5 m on OSM; bell tower 54 m, 60 m and 74 m in different places. The dossier uses 52 and 54 |
| Aurora | the paint scheme is [K]; which way the bow points and which side is to the quay follow from the OSM outline and my memory, not from a source (the museum's page returned an error) |
| Moskovsky station | height of the clock tower [E]; number of bays [E] |
| Lavra, Trinity Cathedral | heights of dome and towers [E]; the search found only "large dome, Tuscan portico, two bell towers" |
| Mosque | where the main portal is. OSM parts show the dome over the south half and the minarets at the north end; from that I *deduced* a north portal. A search did not settle it |
| Bank Bridge, Lion Bridge | which way the animals face (deduced from the chains leaving their mouths) |
| Narva Gate | the count of columns (12) and of figures on the cornice (8), and the attic inscription, are [K]; the Wikipedia article gives only the dates inscription «Начаты 26 августа 1827 года. Открыты 17 августа 1834 года» |
| Nicholas I monument | total height 16.3 m [K] (the article gives only the 6 m statue), built above the three red steps, 17.3 m over the square; which way the rider faces |
| Duma tower | architect and dates [K]; one guide gives 1799–1802. Fact check: Ferrari, 1799–1804 and "about 47.5 m" are repeated by the press of 2026; the five-sided plan is confirmed by the OSM outline; the number of tiers is four or five depending on the source |
| Gostiny Dvor | only the Nevsky side (230 m) and the perimeter (over 1 km) were found; the other three sides must be taken from the OSM outline |
| Rossi Street | 220 × 22 × 22 m is the figure every guide repeats; fact-checked against two further references, which give the same three numbers |
| Trinity Bridge, Bolsheokhtinsky Bridge | steel paint colours [E] |
| TV tower, Lakhta Center | heights [K] |
| bridge opening times | [K]; fact-checked against press reports of the 2023 and 2025 seasons: Palace Bridge 01:10–02:50 and 03:10–04:55 holds, and `life.md` §10.4 has the full table. The timetable can change every season |

**Not covered at all.** Interiors. Night lighting schemes. The metro stations as buildings. Everything outside
the bbox (Peterhof, Tsarskoye Selo, Kronstadt, the Chesme Church, Moskovsky Prospekt, the Lakhta tower up close).

**Where to get more without photographs.** The OSM extract already in the project holds 4,776 named points of
interest and 3,848 `building:part` objects in the bbox. For any landmark: the parts give tower and dome positions,
`height` and `min_height`; nodes tagged `tourism=artwork` and `historic=memorial` give statue positions and often
`inscription`, `artist_name` and `start_date`. That is how the positions marked [M] here were found.

## 6. Sources

All read on 2026-12-14. Russian Wikipedia text is CC BY-SA; only facts and figures were taken, nothing copied.

**Bridge passports, СПб ГБУ «Мостотрест»** (dimensions, spans, opening mechanisms, railings): the index
`https://mostotrest-spb.ru/bridges` and the pages `/bridges/dvorczovyj`, `/bridges/troiczkij`,
`/bridges/blagoveshhenskij`, `/bridges/litejnyj`, `/bridges/bolsheohtinskij-most`, `/bridges/anichkov`,
`/bridges/bankovskij`, `/bridges/lvinyj`, `/bridges/lomonosova`, `/bridges/egipetskij`.

**Russian Wikipedia**, `https://ru.wikipedia.org/wiki/` + the title: Зимний дворец · Александровская колонна ·
Здание Главного штаба · Исаакиевский собор · Главное адмиралтейство · Медный всадник · Казанский собор
(Санкт-Петербург) · Спас на Крови · Петропавловский собор · Петропавловская крепость · Ростральные колонны
(Санкт-Петербург) · Здание Биржи (Санкт-Петербург) · Кунсткамера · Дворцовый мост · Дом компании «Зингер» ·
Михайловский замок · Михайловский дворец · Летний сад · Марсово поле (Санкт-Петербург) · Смольный собор ·
Мариинский театр · Николо-Богоявленский морской собор · Троице-Измайловский собор · Аврора (крейсер) · Аничков
мост · Московский вокзал (Санкт-Петербург) · Александро-Невская лавра · Новая Голландия · Санкт-Петербургская
соборная мечеть · Новый Эрмитаж · Нарвские триумфальные ворота · Памятник Николаю I (Санкт-Петербург) · Сфинксы на
Университетской набережной · Мраморный дворец (Санкт-Петербург) · Здание Двенадцати коллегий · Александринский
театр · Спасо-Преображенский собор (Санкт-Петербург) · Таврический дворец.

**English Wikipedia**: `https://en.wikipedia.org/wiki/Russian_cruiser_Aurora` (hull dimensions, armament).

**Web search snippets** [S:Q] (a figure seen in a search result, the page itself not opened): dp.ru (Duma tower
height, 2026 restoration tender), kudago.com (Duma tower shape and history), lonelyplanet.com and otello.ru (Gostiny
Dvor frontage and perimeter), putevka.com (names of the Gostiny Dvor lines), encspb.ru (Lavra cathedral, Gostiny
Dvor dates), and snippets from guide sites for Kazan Cathedral's height, the Savior's bell tower and the Moskovsky
station tower.

**OpenStreetMap** (© OpenStreetMap contributors, ODbL): the project's cached extract
`.cache/enrich/spb/osm_buildings.json` and the Geofabrik-style `.pbf` for outlines, building parts, bridges,
monuments and tags. All [M] and [S:O] values.

**Project files**: `cities/spb/city.json` (the list of 27), `tools/enrich/cities/spb_landmarks.json` (wall
colours, so that this document and the building enrichment agree), `docs/style/architecture.md` (the ordinary
buildings between the landmarks).

**Tried and failed**: `navalmuseum.ru` (Aurora's structure page, HTTP 503); the Wikipedia pages for Gostiny Dvor
and the Duma building under the titles tried (404).
