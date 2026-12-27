# Moscow — landmarks of the Kremlin, Red Square, Alexander Garden, Zaryadye

Dossiers for the builders of hand-made models and for the bake. Form follows `docs/style/landmarks.md` of Petersburg,
shorter. State of the city: **December 2026**. Sister files: `landmarks-south-west.md` and the other `landmarks-*.md`.

**Contents.** §0 how to read, palette, levels · §1 master table · §2 walls and towers · §3 Cathedral Square · §4 palaces and
Kremlin offices · §5 Tsar Cannon, Tsar Bell, squares and gardens inside · §6 St Basil's · §7 Red Square and what stands on it ·
§8 GUM, Historical Museum, Kazan Cathedral, Resurrection Gate · §9 Alexander Garden and Manezhnaya · §10 Zaryadye and Varvarka ·
§11 night · §12 the views that must work · §13 OSM corrections for the bake · §14 order of work · §15 not verified · §16 sources.

## 0. How to read

**Tiers.** **A** = hand-built, every visitor sees it or it stands on the skyline. **B** = hand-built, simpler (one to three
materials, little sculpture). **C** = the generic building with the right height, colour and roof is enough (one line).

**Trust marks.** `[S]` sourced: the Russian Wikipedia article of the object unless another key is given (list in §16) ·
`[D]` read in the OSM extract (sizes = bounding box turned to the building, heights = the `building:part` data) ·
`[V]` seen or measured on a photograph, ±10 % · `[C]` computed · `[N]` recalled, not opened in a source · `[E]` estimate.
**Every hex colour is E** (picked by eye, checked on a photograph where a V stands beside it): albedo before lighting.

**Position.** Centres in WGS84; "(e, n)" are planar metres from the world origin 55.7539, 37.6208 (world = e, y, −n).
`az` = azimuth of the long axis, or of the outward normal of a front ("faces az"), clockwise from north. OSM ids: `r` relation, `w` way, `n` node.

**Heights** are metres above the ground at the foot of the object.

**What OSM already holds.** The Kremlin and Red Square are mapped by hand to a very high standard: stacked `building:part`
slices give usable silhouettes, steps and dome positions to about 0.5 m. Use them as the skeleton of every model here
(read them, do not re-measure). What OSM lacks: colour of domes and roofs, all ornament, windows, and a few true heights (§13).

### 0.1 Palette

| surface | hex | note |
|---|---|---|
| Kremlin brick, walls and river towers | `#B66A56` | V: pinkish, dusty; sunlit photographs read `#BE6C57`–`#C27A62` (the first estimate `#A85C49` came out too dark in the game at noon). OSM's `#ec8859` is far too orange |
| Kremlin brick, freshly restored (Спасская, Троицкая, Кутафья) | `#BE5838`, `#B85238`, `#B44C36` | V: redder and cleaner (first estimate `#A8452F`, too dark in the shade) |
| white stone trim of towers | `#EDE6D6` | V |
| glazed tent tile, dark (most towers) | `#2F5A48`, ribs `#1F3D33` | V: bottle green with lighter studs on the ribs |
| glazed tent tile, light (Сенатская, Водовзводная, Троицкая) | `#7FB58A` | V: pale fresh green; sunlit `#9CD89A` |
| Никольская tent (painted metal) | `#5FA287` | V: bluish copper green, smooth |
| gilding | `#E0B24E` | as in Petersburg |
| ruby star | `#A3121C`, emissive `#FF2A22` | gilt edges |
| Kremlin white (cathedrals, Ivan) | `#EDEBE4` | V |
| Dormition Cathedral stone | `#CFC7B4` | V: warm limestone, never paint-white |
| silver-grey domes (Archangel, Twelve Apostles) | `#C9CED0` | V, low gloss |
| cathedral roofs | `#3C3F42` | black sheet, V |
| Grand Palace, Senate, Arsenal walls | `#EBCF8C`, `#DDB45C`, `#C08A35` | V: three different yellows, palest to deepest |
| oxidised copper / painted palace roofs | `#8DBDA6` | V: pale sea green. **Never lawn green** |
| Senate dome | `#6F7E72` | V: grey-green |
| Red Square setts | `#55565A` dry, `#2B2D33` wet | V; blue-black sheen; yellow line `#D8A531` |
| necropolis stands, sunlit | `#C9C8C2` | V: clearly lighter than the setts |
| St Basil's brick / white / valley green | `#B24A33` / `#EDE6D8` / `#3E9477` | V |
| Mausoleum red granite / black labradorite / grey stands | `#8C3B33` / `#2A2B2E` / `#B5B1A6` | V |
| Historical Museum brick / silver roof | `#94372F` / `#C2C2BC` | V: sunlit red, dusk `#5E2327` |
| GUM stone / Middle Rows | `#CDB98F` / `#CFB67E` | V: warm sand, sunlit `#D8C49A` |

### 0.2 Ground levels (decided: relief is built, see `../design/relief.md`)

**Critic's note.** The terrain grid of the relief design replaces the table below: Red Square 144.9, Ivan the Great 145.7, Kremlin embankment 129.4
(the grid is about 3 m too high there), Sofiyskaya embankment 126, river 120.0. The palaces and cathedrals therefore stand on the hill by `meta.base`;
the south wall follows the ground (`relief: 'follow'`). No local plateau and no "accept the loss" is needed any more.

The place lives from relief. Raw elevation samples [D, terrain tiles of about 30 m that still contain roofs and trees, so ±5 m]
and one OSM point:

| place | level, m | | place | level, m |
|---|---|---|---|---|
| Moskva river surface | ~120–124 | | Manezhnaya Square | ~136 |
| Kremlin embankment, foot of the south wall | ~123–130 | | Alexander Garden, middle | ~132 |
| foot of Vasilyevsky Spusk | ~122 | | Lobnoye Mesto, St Basil's | ~146–148 |
| Vasilyevsky Spusk, middle | ~134 | | Red Square, north half | ~150 |
| Tainitsky garden | ~136 | | Borovitsky hill (Cathedral Square) | 145 [D, n2331491441] |

So the palaces and cathedrals stand **20–30 m above the embankment** (the city portal gives the hill ~30 m [S: um.mos.ru]), and Red
Square about 20–25 m above the foot of Vasilyevsky Spusk. On flat ground the south wall (10 m) will hide the lower third of the Grand Palace and the garden slope,
and the river towers will look as tall as the cathedrals. The minimum that saves the famous view: one local plateau (+18…20 m)
inside the south wall with a tree-covered slope down to the wall, and a ramp for Vasilyevsky Spusk. (Written before the relief design; the design wins.)

## 1. Master table

`h` = metres to the very top. "slug" is the proposed model id.

| slug | name on the plate | tier | OSM | centre | h |
|---|---|---|---|---|---|
| kremlin-walls | Кремлёвская стена | A | §2.1 | — | 5–19 S + merlons |
| spasskaya | Спасская башня | A | r1360656 | 55.75254, 37.62140 | 71 S |
| kremlin-towers | the other 19 towers | A/B | §2.3 | — | 13.5–80.1 S |
| dormition | Успенский собор | A | r3028585 | 55.75093, 37.61705 | ~45 N |
| archangel | Архангельский собор | A | r1359243 | 55.75017, 37.61781 | 41 D |
| annunciation | Благовещенский собор | A | r1359251 | 55.75001, 37.61690 | ~30 E |
| ivan-great | Колокольня Ивана Великого, Успенская звонница | A | r1359281, r1359278 | 55.75072, 37.61821 | 81 S |
| facets | Грановитая палата, Ризоположения, Терем | A | parts of r225033 | 55.7506, 37.6163 | ~31 D |
| grand-palace | Большой Кремлёвский дворец | A | r225033 | 55.75030, 37.61566 | 47 D |
| armoury | Оружейная палата | B | r1359335 | 55.74958, 37.61344 | 30 D |
| patriarch | Патриаршие палаты, церковь Двенадцати апостолов | B | r1359248, r1359249 | 55.75124, 37.61671 | 32 D |
| senate | Сенатский дворец | A | r1359233 | 55.75320, 37.61823 | 50 D |
| arsenal | Арсенал | B | r51497 | 55.75363, 37.61633 | 25 D |
| state-palace | Государственный Кремлёвский дворец | B | r3031379 | 55.75145, 37.61552 | 32 D |
| poteshny | Потешный дворец | B | r1359337 | 55.75123, 37.61441 | 27 D |
| tsar-cannon, tsar-bell | Царь-пушка, Царь-колокол | A | n311999396, n311999397 | §5 | |
| st-basil | Собор Василия Блаженного | A | r3030568 | 55.75252, 37.62308 | 65 S |
| lobnoye | Лобное место | A | r3226496 | 55.75322, 37.62251 | ~3 D |
| minin-pozharsky | Памятник Минину и Пожарскому | A | n995935368 | 55.75280, 37.62262 | 8.3–8.8 S/D |
| mausoleum | Мавзолей В. И. Ленина | A | r3272726 | 55.75373, 37.61991 | 12 S |
| gum | ГУМ | A | r3330565 | 55.75467, 37.62143 | 38 D |
| historical-museum | Исторический музей | A | r5963922 | 55.75533, 37.61773 | 57 D |
| kazan-moscow | Казанский собор | A | r7624254 | 55.75548, 37.61920 | ~24 V |
| resurrection-gate | Воскресенские ворота, Иверская часовня | A | r1932724, r21104374 | 55.75567, 37.61805 | 34 D |
| zhukov | Памятник Г. К. Жукову | A | n660203683 | 55.75580, 37.61688 | 6 S |
| km-zero | Нулевой километр | A | n583204619 | 55.75585, 37.61770 | flat |
| unknown-soldier | Могила Неизвестного Солдата | A | r16492515 | 55.75483, 37.61597 | low |
| alexander-garden | грот «Руины», Романовский обелиск, Гермоген, Александр I | B | §9 | | 15 S max |
| manezhnaya | «Часы мира», «Времена года», Охотный ряд | A/B | r1362329, r6233742 | 55.75585, 37.61464 | 5 D |
| manege | Манеж (owner: centre file) | A | r3062892 | 55.75346, 37.61233 | 24 D |
| zaryadye | парк «Зарядье», Парящий мост, концертный зал | A | r7840854, r7555555 | 55.7511, 37.6285 | |
| varvarka | churches and chambers of Varvarka | B | §10.3 | 55.7525, 37.6285 | |

## 2. Walls and towers of the Kremlin

### 2.1 Кремлёвская стена — tier A

1485–1516, Italian engineers. Length **2235 m** round the Kremlin, thickness 3.5–6.5 m, height **5–19 m** without merlons
following the ground, **1044 merlons** 2–2.5 m high, 0.65–0.72 m thick, up to 2 m wide [all S]. Known stretches: First
Nameless–Tainitskaya 87.5 m, First–Second Nameless 51.2 m [S].

- **Order, bottom to top.** Slightly battered foot with a rough white-stone course (visible in places only) → plain brick field
  with a shallow blind arcade on the inner side only → string course → parapet with **swallow-tail merlons** ("ласточкин хвост",
  the М shape): two rounded horns, a V notch, a white stone cap along both slopes; every second or third one has a narrow loophole.
  The gaps between merlons are closed by a low brick parapet [V].
- **Where it is high.** Along Red Square and the river about 9–10 m plus merlons [D 8.5–9 + 2.5]; along the Arsenal
  (r2470049) it steps down 20 → 18 → 16 → 14 → 12 m towards the Troitskaya [D] because the outside ground falls; by the
  Borovitskaya 14–17.5 m [D].
- **OSM.** `building=wall`: r2470049 (Arsenal side, 157 m), r2470043 (137 m, h 14), r1360629 (by Borovitskaya, 54 m),
  r3233168 (south-east, 48 parts), r3271620 (Troitsky bridge side), plus lines `barrier=wall/city_wall` w93803735, w185298684,
  w228118828. Merlons exist as `building:part=merlon` (66 of 8.5–11 m, 24 on the Vodovzvodnaya) **only on the river side**.
  Generate all merlons along one centre line: spacing ≈ 2235 / 1044 = **2.14 m** [C], merlon 1.45 m wide, gap 0.7 m [E].
- **Behind the merlons** a walkway 2–4.5 m wide [S], invisible from outside. From the air it must be there: brick paving, inner parapet.
  Between the Спасская and the Никольская a low dark sheet canopy with a rail stands over it just behind the merlons, seen from the square
  [V: photographs of the Сенатская of 2026]; elsewhere the walk is open.
- **Not whitewashed.** The walls were white until the 1880s [S]; now bare brick.
- Along Red Square the wall is seen above blue spruces with the necropolis plates in its foot (§7.4). Along the river: lawn, clipped lindens, then the pavement of the embankment.

**Must get right.** The merlon shape reads from 300 m: a row of plain rectangles is wrong at once. No windows in walls, no pitched roof
on walls (only the canopy along the square), no drainpipes, no plates, no parked cars at the foot.

### 2.2 Спасская башня — tier A

r1360656, 55.75254, 37.62140, base 25.5 × 18.1 m with the outwork, az 42. Pietro Antonio Solari 1491; the top 1624–25 by
Christopher Galloway with Bazhen Ogurtsov [S]. **71 m with the star, 67.3 without** [S]. The outwork gate faces Red Square, az ≈ 42.

| # | part | from–to, m [D] | detail |
|---|---|---|---|
| 1 | outwork (отводная стрельница) | 0–14, parapet 16.5 | 11 × 9.4 m, no roof, round-headed gate, panel with the icon of the Saviour over the arch (restored 2010 [N]), corner bartizans, merlons joined by a straight cornice |
| 2 | main cube | 0–28.5 | plain brick, four corner lesenes, small windows with white round-headed frames, **7 per side** in the upper belt [V] |
| 3 | white arcaded belt | 28.5–30 | white-stone lace: row of keel arches with small niches and pinnacles |
| 4 | corner pyramids | 28.6–36.2 | white fluted obelisks with gilt vanes; between them seated lions and bears holding flagpoles (E count: two per side) |
| 5 | clock tier | 28.5–41 | square body set back, **a dial on each face**, white columns at corners, an ogee gable over each dial to 43.5 |
| 6 | belfry | 41–51.9 | octagon, eight open arches with bells, white shafts and small gables |
| 7 | tent | 50–67 | octagonal, green tile with **light studs in a lattice**, gilt lucarnes at its foot |
| 8 | star | 65–71 | 3.75 m span [S] |

- **Clock.** Four dials, **6.12 m** across, black field, gilt rim, gilt Roman numerals **0.72 m**, hour hand 2.97 m, minute hand
  3.27 m [S]. Hang centres at ≈ 36–38 m [D/E]. The Petersburg clock kit runs real time; chimes every quarter, hours struck,
  anthem or "Славься" at 0/6/12/18 h [N; the present programme was not checked].
- **Must get right.** The tower is a stack of three contrasts: plain red cube, white lace belt, slim top. The lace belt and the
  corner pyramids make it; without them it becomes a chimney with a clock. The star is slightly wider than the tent's upper third.

### 2.3 The other towers

**One kit builds thirteen of them** (all unstarred towers except the Tsar's and Kutafya): battered brick base → string course →
square shaft with slit windows → machicolation (row of small brackets with arches) → parapet with rectangular openings →
**truncated four-sided tent** of dark glazed tile with one or two dormers per side → open look-out box with an arch on each
face → **small tent**, four- or eight-sided → gilt vane in the shape of a flag [V]. The tent ribs carry lighter studs. Steps from OSM.

| tower (plate) | OSM | centre | base, az | h, m [S] | steps [D] and what differs | tier |
|---|---|---|---|---|---|---|
| **Никольская** | r1359372 | 55.75452, 37.61782 | 27.3×15.2, 45 | 70.4 star, 67.1 without | square brick base with gate and outwork; above it **white Gothic**: four fial pinnacles, lancet windows, tracery, octagon with balustrade; smooth copper-green spire of eight faces; dark red brick with dense white lace, a big white ogee frame round the gate and icon [V]. L. Rusca 1805–06, iron tent by O. Bove after 1812. Icon of St Nicholas over the gate [N] | A |
| **Троицкая** | r1360627 | 55.75229, 37.61452 | 20.2×19.6, 106 | **80.1** star, the tallest | cube 0–33.5, belt to 38.5, tiers 41–48–55.5, tent 55.5–80. Sister of Spasskaya: white lace, corner obelisks with gilt flags; pale green studded tent; a small round clock or icon place over the gate; two low annexes. Alevise Fryazin 1495–99. Gate opens on the Troitsky bridge | A |
| **Боровицкая** | r1360630 | 55.74890, 37.61251 | 15.6×13.4, 150 | 54.05 star, 50.7 | **stepped pyramid**: base 16.68, three square tiers 4.16 / 3.47 / 4.16, octagon 4.16, tent 18.07 [S]; the gate is in the side outwork, not under the tower. Solari 1490. Star 3.2 m | A |
| **Водовзводная** | r1360648 | 55.74808, 37.61361 | round Ø11–12.6 | 61.25 star, 57.7 | plain drum to 22.5 with a white band at mid-height, blind arcade above it, machicolation 22.5–24.3, 24 swallow-tail merlons to 25.8, inner drum Ø10.2 to 28.8, four gabled aedicules to 38 and 42.5, **pale green tiered tent** 28.8–57. A. Gilardi 1488, rebuilt 1805 and 1817. Star 3.0 m | A |
| **Угловая Арсенальная** (Собакина) | r1360653 | 55.75514, 37.61653 | Ø17.1, 16 faces | 60.2 | battered base in rings with rope courses, machicolation, parapet 28.5, second drum to 33, **octagonal dark tent with two rows of dormers** to 53, thin octagonal lantern, small tent. Solari 1492 | A |
| **Беклемишевская** (Москворецкая) | r1360651 | 55.74973, 37.62320 | Ø10.1, shaft 8.0 | 46.2 | round slim shaft with a battered base and one belt; two octagonal tiers with windows; thin octagonal tent. M. Ruffo 1487–88. Seen from the Moskvoretsky bridge | A |
| **Кутафья** | r3061015 | 55.75253, 37.61277 | 22.9×15.7, 105 | 13.5 | see §2.4 | A |
| **Сенатская** | r1359374 | 55.75350, 37.61957 | 9.8×8.4, 133 | 34.3 | behind the Mausoleum; **pale green** truncated tent with two dormers per side, two-arch look-out, small tent [V]. Solari 1491 | A |
| **Царская** | r1360663 | 55.75224, 37.62155 | 4.8×4.0, 159 | 16.7 with vane | not a tower but a **tented porch on the wall**: four fat jug-shaped (кубышка) brick columns with white bands, white cornice with small pyramids, eight-sided green tent, gilt vane. 1680s | A |
| Набатная | r1360661 | 55.75181, 37.62185 | 9.1×9.1, 162 | 38 | standard kit; leans outward about 1 m [N] | B |
| Константино-Еленинская | r1360645 | 55.75117, 37.62233 | 15.4×14.9, 156 | 36.8 | wide base, outline of a bricked-up gate arch | B |
| Петровская (Угрешская) | r1360660 | 55.74969, 37.62200 | 11.0×8.7, 178 | 27.15 | **three stacked boxes** with cornices at 13.3, 16.5, 19.5, 21, small tent | B |
| Вторая Безымянная | r3229567 | 55.74960, 37.62032 | 9.3×8.4, 82 | 30.2 | octagonal upper tent 26.5–30.5 | B |
| Первая Безымянная | r1360642 | 55.74949, 37.61893 | 12.0×11.1, 165 | 34.15 | 10.5, 12, 16, 25.5, 34.5 | B |
| Тайницкая | r3229147 | 55.74934, 37.61786 | 19.1×15.4, 74 | 38.4 | widest on the river, bricked-up gate arch; 10, 11.5, 16.5, 24.4, 38.5. The oldest: 1485, rebuilt 1770s–80s | B |
| Благовещенская | r3229300 | 55.74869, 37.61519 | 10.7×9.2, 58 | 30.7, 32.45 with vane | 10, 11.5, 15, tent to 21, look-out, small tent to 30 | B |
| Оружейная (Конюшенная) | r1360631 | 55.74939, 37.61271 | 10.3×10.1, 15 | 30.9–32.65 (sources differ) | OSM parts reach 38.3: lower them | B |
| Комендантская (Колымажная) | r1360655 | 55.75061, 37.61359 | 10.1×7, 22 | 41.25 | standard kit, taller proportions | B |
| Средняя Арсенальная (Гранёная) | r1360654 | 55.75372, 37.61558 | 10.2×8.9, 20 | 38.9 | front divided by flat niches; the grotto (§9) lies at its foot | B |

**As built (wave 1), read off close photographs of 2025–2026** [V]: the crown of a tower is not a row of brackets but a **wall that leans outward**, on a
half-round string of brick, cut by narrow arched slits that go back to the plane of the shaft; white stones at the corners of the string; over it a parapet of
sunk panels under a thin white coping. The Сенатская and the Константино-Еленинская have a grey-white moulding between the cut tent and the look-out, their
openings are glazed. The tent of the Петровская is dark leaf-green with cream studs on eight ribs, a narrow green cornice parts its two upper boxes. The tent
of the Беклемишевская is laid of single tiles in teal, green, olive, ochre and pale blue: a speckle, not a pattern. Models `src/cities/msk/landmarks/`, kit
`src/world/landmark/ext/msk-1H/`; stars and flags are turned by `src/world/vanes.js`.

**Stars** (S "Кремлёвские звёзды"): only five towers — Спасская and Никольская 3.75 m span, Троицкая 3.5, Боровицкая 3.2,
Водовзводная 3.0; ruby glass since 2 November 1937, design F. Fedorovsky, about 1 t each, gilt frames, **turn with the wind**
(let them follow `env.wind` slowly), lit from inside day and night. Facets differ: Spasskaya rays run from the centre, Nikolskaya has 12 facets a ray.

**Gates and passages** [D nodes]: Боровицкие n241895605 (cars and staff), Троицкие n639130340 (visitors in, over the bridge),
Спасские n2203001685 (visitors out), Никольские n2203001643 (closed as a rule [N]). Константино-Еленинская and Тайницкая are bricked up.

### 2.4 Кутафья башня and Троицкий мост — tier A

Kutafya r3061015, h **13.5 m** [S], 1516, open crown 1685 [S]. Horseshoe plan with straight side to the bridge. **No roof.**
Bottom to top [V]: smooth **white** wall to ≈ 6.5 m → machicolation of white teeth on red brick to ≈ 8 → white band →
open arcade: paired white pilasters, red brick panels, tall openings each with **two small arches meeting on a hanging pendant** and a
white baluster rail → crest of small white semicircular shells and pinnacles. Portal to the west: white rusticated arch under a
green metal pent roof, grey lattice gates. Two glass security pavilions flank it (2012 [S]), black cast-iron lamps with lantern heads, chain posts.
Bridge r7707305, 87.6 × 12.3 m, az 105, nine brick arches in effect hidden by the garden trees; parapets with **swallow-tail merlons**; deck ≈ 9 m
at the garden side [D]. The garden passes under it.

**Must get right.** Half the visitors enter here. It is white below and red-white lace above, open to the sky; OSM holds a plain white 13.5 m box.

## 3. Cathedral Square (Соборная площадь, r1359293)

Paved with large grey-brown stone slabs [V `#6E675F`], no kerbs, no lawns, no cars. OSM says `surface=dirt`: wrong.

### 3.1 Успенский собор — tier A
r3028585, 43.1 × 28.7 m, az 74 (altar to az 74). Aristotele Fioravanti 1475–79 [S]. Walls to ~20 m, side drums and domes to 33.6, centre to 40.4 [D];
with crosses ~45 [N]. (culture.ru gives 55 m; it contradicts OSM and photographs, not used.)

- **Plan.** Plain rectangle: 4 equal bays on the long sides, 3 on the west, five low apses in the east, half hidden by corner buttress walls.
- **Order.** Low plinth → smooth ashlar with flat lesenes → **blind arcade of small columns at mid-height** with slit windows between → smooth field with narrow windows →
  a row of **equal semicircular gables (закомары)** cut directly by the roof line; no kokoshniks, no cornice.
- **Portal** on the south, facing the square: stepped arch with coloured frescoes above it to half the wall; west porch by the Faceted Chamber.
- **Five gold helmets-onions** on white drums with narrow windows, centre Ø 9.8, others Ø 8; positions (e, n) [D]: (−230.8, −329.9), (−241.6, −324.0), (−236.8, −340.5), (−220.4, −335.9), (−225.1, −319.3). The group sits **towards the east**, not in the middle.
- Stone `#CFC7B4`, roof black. **Must get right:** calm and big; equal gables; warm grey stone next to the pure white belfry.

### 3.2 Архангельский собор — tier A
r1359243, 34.5 × 30.2 m, az 83. Alevise Novi 1505–08 [N dates]. Walls 19.5; gold centre dome Ø 7.3 to 41 with cross, **four silver-grey domes** Ø 5.1 to 38 [D].
White; dressed like a Venetian palazzo: two storeys of pilasters with a full entablature between them, arcade below, and **scallop shells in every gable** over a heavy cornice.
West loggia-portal. Dark roof. South side buttresses. **Must get right:** one gold plus four silver; the shells; the two-storey order.

### 3.3 Благовещенский собор — tier A
r1359251, 26.8 × 23.1 m, az 166 (box). Pskov masters 1484–89 [S], chapels 1560s. **Nine gold domes** [S], positions in OSM parts; OSM tops 27 / 24.5 / 20.5 look low against
the photograph beside the palace: raise the centre to ≈ 30 with cross [E, V]. White walls, keel-shaped gables with gilt crestings, tiers of kokoshniks under the drums,
**gilt sheet roof** (златоверхий), arcaded frieze on apses. Galleries all round on a high base, stair porches with black iron lattice and a deep dark-blue-and-gold portal [V]. It almost touches the Grand Palace.
**Must get right:** a dense bunch of gold at three levels, small windows, no big wall.

### 3.4 Колокольня Ивана Великого — tier A
Pillar r1359281, 55.75072, 37.61821 (e −162.1, n −354.5), octagon 14.9 m. Bon Fryazin 1505–08, raised in 1600 to **81 m** [S]. OSM stops at 73: stretch.

| part | OSM from–to | use (scaled to 81) [C] | detail |
|---|---|---|---|
| 1st octagon | 0–25 | 0–27 | white, slit windows, arches with bells in the top third |
| 2nd octagon | 25–46, Ø 10.2 | 27–49 | same, narrower |
| 3rd octagon | 46–51.5, Ø 8.4 | 49–56 | bell arches, then **a ring of kokoshniks** as passage to the round |
| drum | 51.5–67, Ø 7.3 | 56–70 | narrow windows; at the top **three rows of gilt letters on dark blue** (Boris Godunov's inscription, 1600) |
| dome | 64.5–70.5, Ø 8.3 | 69–76 | gold onion |
| cross | –73 | –81 | gilt, with chains |

**Успенская звонница and Филаретова пристройка** r1359278, 45.1 × 28.4 m, az 162: four-storey white block with large bell arches on top (the Dormition Bell in the middle one),
walls 31–35, white drum 35.5–51, **gold dome** Ø 8 to 57.5 [D]; at the north end the annex with a green-tiled tent 32–42 and four white pinnacles to 38.5 [D];
double stair and porch to the west (K. Ton 1849–52 [S]). **Must get right:** the pillar tapers in clear steps, with a second lower gold dome beside it. Skyline item: must be in the far LOD.

### 3.5 Грановитая палата, церковь Ризоположения, Теремной дворец, Верхоспасский собор — tier A as one model
- **Грановитая палата**, part r7679578, 21 m [D]; M. Ruffo and P. A. Solari 1487–91 [S]. East front to the square, bottom to top [V]: smooth white base with small square windows and a brown wooden door → the whole main wall in **four-sided diamond stones** →
  **four large windows** in carved white frames with little columns, two smaller ones above them → plain white frieze, thin black roof edge; low dark hipped roof with one small fan-shaped dormer. White `#ECEAE4`, windows black. On its left the arch and stair of the **Красное крыльцо** (three flights, carved lions, rebuilt 1994 [S/N]), white with green-edged gable.
- **Ризоположения**, part r7688146, 17 m [D], Pskov masters 1484–85: small white church, one gold dome, keel gables, high base with stair.
- **Теремной дворец**, part r3049133, 32 × 11 m, top 31 [D]; 1635–37 [S]: five storeys stepping back with terraces, the last is the «Теремок». Red-orange walls `#C4573C`, white carved window frames painted in colours,
  steep roof in **checker of red, white, green and yellow** [N]. Hidden from the square; seen from the air and through gaps.
- **Верхоспасский собор**, part r7679714: **eleven small gold domes** on slim dark-tiled drums with gilt open-work crosses in one tight row, top 29 [D/V]; the only sign of the Terem at ground level.
- OSM: the Terem wall is `lightcoral`, domes uncoloured.

### 3.6 Патриаршие палаты, церковь Двенадцати апостолов — tier B
r1359248 (77.6 × 58.3 m, 25.5) and r1359249 (20 × 19.4 m): 1653–55. White, five **silver-grey** domes (centre top 32, others 29 [D]), two passage arches under the church, two rows of blind columned arcading, grey roof.

## 4. Palaces and offices

### 4.1 Большой Кремлёвский дворец — tier A
r225033, 260 parts, bounding box 176.5 × 146 m with courts; **river front ~122 m** [D], faces az ≈ 166. Konstantin Ton 1838–49 [S]. Three rows of windows but only two storeys (the upper hall floor has two rows).

| part | from–to [D] | detail |
|---|---|---|
| terrace storey | 0–7.5 | projecting arcade, white, its flat top is a terrace |
| main storeys | 7.5–22.5 | double windows under pendant arches with white «kokoshnik» frames; white pilasters; cream walls |
| attic of the centre | 22.5–27 | **five keel-shaped carved gables** with double-headed eagles and arms (restored in the 1990s [N]) |
| central roof | 27–31.5 | four-sided curved dome roof, a gilt-framed round clock dormer on each side |
| gilt lantern | 31.5–37 | gilt crown-like balustrade |
| flagpole | –47 | presidential or state flag [N which] |

Walls `#EBCF8C`, order `#F4F0E4`, roof `#8DBDA6`, gilt ridge. In the trial bake the roofs were lawn green. In front: a green slope with lindens, then the wall. **Must get right:** long, pale, white-and-cream with a pale sea-green roof and one gilt accent; 20+ equal window axes, never a plain wall.

### 4.2 Сенатский дворец — tier A (dome is on the skyline of Red Square)
r1359233, isosceles triangle 139 × 138 m; M. Kazakov 1776–87 [S], perimeter 450 m [S]. Walls to 20, roof 25, **dome Ø 24 on a drum**, 25–40, flat ring with railing and green mast base 42, flag to 50 [D].
Three storeys: rusticated ground floor, two storeys tied by Doric pilasters, **heavy white cornice on brackets**; blunted corners as triumphal arches. Yellow `#DDB45C`, white detail, base white-grey; dome `#6F7E72` ribbed sheet with two yellow-and-white rings below it and an external curved ladder [V]. President's standard on top [S].
From Red Square only the cornice and the dome show above the wall: that is the picture to check.

### 4.3 Арсенал — tier B
r51497, trapezoid 308.9 × 86 m with a court; 1701–36, rebuilt 1816–28 [S]. Two storeys, walls 20, roof 24 [D]. Deep **paired round-headed windows** in white frames set wide apart, white moulded cornice band with relief, deep ochre `#C08A35`, green `#7BA898` low roof with brick chimneys [V].
Along the south-east front: **captured cannon of 1812 in a row** on low plinths, about 875 barrels in all [S].

### 4.4 Государственный Кремлёвский дворец — tier B
r3031379, 131.8 × 72.2 m, az 13; M. Posokhin and others 1959–61 [S]. Walls 0–20, attic 20–23, set-back banquet floor 23–29, roof fins 32 [D]. All-glass box behind **narrow triangular white marble pylons** the full height (99 parts in OSM), gold-anodised frames, wide white frieze; gilt arms of Russia over the entrance [N], which faces the Troitskaya. White `#E8E6DF`, glass `#4A5A62`, anodised `#B08D4A`.
**Must get right:** vertical rhythm white/dark; no windows, no floors.

### 4.5 Оружейная палата — tier B
r1359335, 91.2 × 35 m, az 36, walls 22, roof 30 [D]; K. Ton 1844–51 [S]. Same dress as the Grand Palace: cream, white **carved columns** between the upper windows, sea-green mansard roof. The wing between them r3349392 (107 × 49 m, 26 m, OSM gold/green): same colours, tier C.

### 4.6 Tier C inside the walls
- Потешный дворец r1359337 (tier B if time allows): 1651, 28 × 21 m, 27 m; pinkish `#E9B695`, carved white windows, overhanging bay with a small church on top; roof `#5A7364` [D].
- r3427788 (68 × 40 m, `#DBC9A5`) and r3349391 (76 × 21 m, 11 m): yellow service wings along the west wall, roof grey-green.
- r1360650, r1360646: brick annexes of the Troitskaya; brick `#A85C49`, no windows to the garden.
- r3272132 (62 × 24 m, 10 m) by the Arsenal: low service building, roof `#7BA898`. r16454316 sports hall 74 × 18 m and w247986327 stable by the south wall: 5 m, dark green roofs, hidden by trees.

### 4.7 The empty place of the 14th block
The Presidium («14-й корпус», I. Rerberg 1932–34) was **demolished by 2016** [S]. Do not build it. There is a formal garden (opened May 2016): straight stone paths, lawns with low hedges, small fountain w93671626 (55.75289, 37.61723),
glazed pits over foundations of the Chudov and Ascension monasteries (Chudov outline w534095533). It gives an open view from Senate Square to the Spasskaya: keep it open.

## 5. Tsar Cannon, Tsar Bell, squares and gardens

- **Царь-пушка** (A) n311999396, 55.75147, 37.61792, in front of the Twelve Apostles. Andrey Chokhov 1586 [S]. Bronze barrel **5.34 m** long [N; article: over 5 m], outside Ø **1.20 m**, muzzle band **1.34 m**, calibre **0.89 m** [S]; relief of Tsar Fyodor on horseback on the right side, lifting rings, bands of ornament. Cast-iron carriage of **1835** with spoked wheels and a lion's head [S/N];
  **four iron balls of 1.97 t** in a pyramid before it [S]. Barrel `#3F4A3F`, carriage black-green. Low chain on posts. Which way the muzzle points: not in OSM, check on a photograph.
- **Царь-колокол** (A) n311999397, 55.75077, 37.61844, foot of Ivan the Great. Ivan and Mikhail Motorin 1735 [S]. **6.24 m** high with the crown, Ø **6.6 m**, 202 t [S]; broken piece of 11.5 t [N] leaning against the octagonal granite pedestal of 1836 (Montferrand [N]) with the **opening in the side** left by it; orb and cross on top; reliefs of Alexei Mikhailovich and Anna Ioannovna. Dark bronze `#4A4A3E`.
- **Ивановская площадь** r1360695 and **Сенатская площадь**: setts and asphalt with a white-marked walking route for visitors; black official cars pass, none park where visitors walk [N].
- **Тайницкий сад**: the slope and strip behind the south wall; old lindens, spruces, oak «Космос» planted by Gagarin 14 April 1961 [S], a helipad since 2013 [S]. Closed to visitors for the most part: trees only.
- Lawns are fenced by low kerbs; lamps are black cast-iron lanterns with several arms; **no shops, no advertising, no traffic, no parked cars, no house plates in the Kremlin.**

## 6. Собор Василия Блаженного — tier A, the first model to build

Plate name: «Покровский собор (Храм Василия Блаженного)». r3030568, 55.75252, 37.62308, 51.9 × 46.6 m, **65 m** to the cross [S: guides agree on 65; the OSM parts end at 67, Wikidata's 47.5 is the inner height of the central church] (tent top ~55; keep the OSM solids, make the top cross 2 m shorter). 1555–61, Barma and Postnik Yakovlev [S].
513 building parts: **the geometry in OSM is excellent, the colours are missing** — that is why the trial bake shows a bundle of beige columns. Altar axis az ≈ 62; the west side (stairs) looks at the Spasskaya and the setts.

### 6.1 Plan
One high podium (подклет, rooms 6.5 m high [S]) with a covered gallery all round; in the middle the tented church; round it **four big octagonal churches on the axes** (W, N, E, S) and **four small ones on the diagonals** (NW, NE, SE, SW);
later the low chapel of St Basil on the north-east and the tented bell tower on the south-east. Nine churches on the podium, ten onion heads and one tent with its small gilt cupola. No symmetry of colour: every head has its own.

### 6.2 The heads: position, size, pattern
(e, n) and heights [D]; pattern and colour [V, three views checked against the plan]. "Belly" = largest diameter of the onion.

| # | church | (e, n) | drum top → onion → cross | belly Ø | pattern | colours |
|---|---|---|---|---|---|---|
| 1 | **Покрова Богородицы** (centre) | 141.8, −157.5 | octagon 16.5–28.5 Ø 13.5; upper octagon 29.7–39.4 Ø 9; tent 40.2–54.6; cupola 56.5–59; cross 65 | 3.0 | tent of eight faces with ribs, small coloured tile studs and gilt spirals; smooth gilt cupola | brick `#C25A3C`, studs green, yellow, white; cupola gilt |
| 2 | **Входа Господня в Иерусалим** (W) | 128.8, −164.5 | 29 → 39.5 → 46 | 8.4 | **pyramidal studs in diagonal rows** | red `#A5332F` on green `#2E7A57` |
| 3 | **Николы Великорецкого** (S) | 148.3, −169.9 | 27.5 → 37 → 44 | 8.9 | **horizontal zigzag waves**, about 9 rows | crimson `#C23B4E` and white `#F0EDEA` |
| 4 | **Киприана и Иустины** (N) | 136.0, −145.4 | 27.5 → 37 → 44 | 8.9 | **vertical gadroons**, slightly twisted | blue `#2F6CB4` and white |
| 5 | **Троицы** (E) | 154.7, −151.0 | 27.5 → 37 → 44 | 8.9 | **broad twisted gadroons** | green `#3E8A55` and cream-white `#DDD9BE` |
| 6 | **Григория Армянского** (NW) | 130.9, −154.8 | 21 → 25.5 → 32.5 | 5.7 | pyramidal studs | yellow `#D9A93A` on green `#2E6B4C` |
| 7 | **Варлаама Хутынского** (SW) | 137.8, −168.0 | same | 5.7 | pyramidal studs | same yellow on green |
| 8 | **Александра Свирского** (SE) | 152.9, −160.2 | same | 5.7 | narrow twisted ribs | green `#3E8A55` and pale yellow |
| 9 | **Трёх Патриархов** (NE) | 146.1, −147.0 | same | 5.7 | diagonal lozenge scales | teal `#3C8E93` and pinkish beige `#D8B79C` |
| 10 | **Василия Блаженного** (low, NE) | 152.9, −143.3 | 14 → 19 → 25.5 | 5.1 | ribs with **small red pyramids** along them | green `#3C7F52` and cream, studs `#B5342C` |
| 11 | bell tower (SE) | 168.9, −160.8 | square 0–9, open octagon to 13.6, tent 13.6–32, 34.9 | 1.5 | tent with small dormers | dark brown-green tile `#4A4A38`, small gilt cupola |

Relief matters: studs stand out 0.25–0.4 m, gadroons 0.3 m [E]. Model them as geometry near, as normal + colour texture at mid range, as plain two-colour pattern far.
Under each onion a **gilt lace band** (подзор) on the drum. Copper sheet over all heads since 1967–69 [S], painted. Gilt crosses with chains to the onion.

### 6.3 Walls, bottom to top
1. White-stone and brick podium 0–6.5 with big round arches of the gallery, brick piers with recessed panels; painted to look like brick with white joints ("под кирпич" [S]).
2. Gallery 6.5–11 with small paired windows, white and red panel parapet painted with **flowers and boxes** in green, red and yellow (17th century [S]).
3. **Two great stairs on the west**, going out to north and south, each with a green tent porch below and above (4 tents, top 13.5 m [D]); white stepped parapets.
4. Small churches: square to 15 m, then tiers of kokoshniks with **green metal valleys**, round drum with narrow windows.
5. Big churches: octagon with tall narrow windows and white **triangular "arrow" gables** and square coffers, cornice of brackets, a ring of kokoshniks, then the octagonal drum.
6. Centre: octagon with round windows, three rows of kokoshniks, upper octagon, star-shaped cornice, tent.

### 6.4 Surroundings
Stands on a low mound with a stone kerb and a low iron fence; lawn, lindens and birches on the north and south sides [V]; setts right to the fence on the west. No cars at all.
**Must get right.** (1) Every head has its own pattern; two identical heads are allowed only for NW and SW. (2) The west head is red and green studs, **not** smooth red. (3) The tent is brick, not green. (4) Slim: the big churches are towers, 9 m wide and 37 high. (5) Brick with white: orange-red and very saturated. (6) The dark bell tower is not colourful.

**Views.** From the setts by the Mausoleum (looking az 135); from the Spasskaya gate, the full west front (az 90); from the Bolshoi Moskvoretsky bridge up Vasilyevsky Spusk (az 346) [C].

## 7. Красная площадь

r1577673, 330 × 75 m, 24 750 m² [S]; long axis az ≈ 132, Kremlin wall on the south-west, GUM on the north-east, Historical Museum on the north-west, St Basil's on the south-east.

### 7.1 Paving and lines
- **Setts of Crimean gabbro-diabase, 10 × 20 cm, 20 cm deep** [S size recorded for the 1930s paving], laid 1930, relaid on concrete 1974 [S]. Laid in **straight rows, tops worn round** [V], dark blue-grey, glossy when wet. No joint grid of big slabs, no asphalt, no kerbs across the square.
- Surface slightly humped: from the Resurrection Gate the ground rises and hides the feet of St Basil's [V]. The terrain grid carries the large slope; add a crown of 0.5–1 m only if the picture lacks it [E].
- **Painted lines** on the setts [V]: long **white dashed** lines and **one continuous yellow** line parallel to GUM, a fan of white dashes towards the Historical Museum, yellow ones also near the Middle Rows; 15–20 cm wide, worn. They are part of the look.
- Along the Mausoleum: a strip of large light granite slabs, chain posts, low hedge. Along GUM: a pavement of smooth granite slabs, 6–8 m, with a **row of small clipped lindens in big stone tubs** (green in summer; hung with red and gold balls in winter), wall lanterns and dark red awnings [V].
- **Lamps**: tall historical-looking standards with clusters of lanterns along GUM; floodlight masts are hidden on roofs [N]. Steel crowd barriers and metal-detector frames at the entries are normal [V].
- **No parked cars, no traffic, no road markings, no trees in the middle, no kiosks except the winter fair.** OSM has `parking:both=no` on the ways across it (w22911831, w309913450, w536581113).

### 7.2 What stands by season
| when | what |
|---|---|
| ~30 November – end of February | **ГУМ-каток**: open rink in the middle opposite the Mausoleum, white-and-red boards, timber pavilions, arches of lights; **ГУМ-ярмарка** [V, earlier winters]: rows of wooden stalls with snowy roofs and red-white striped awnings, a two-storey gilt carousel, a chain swing, a balloon wheel, strings of coloured pennants and bulbs from mast to mast, a big spruce by GUM. 2026/27: opened about 30 November, to 28 February or 1 March [S: t-j.ru, msk1.ru]. Size not found; take 80 × 30 m [E] |
| 24 Apr – 12 May | grey-blue seating stands along the wall and GUM, banners, no visitors on rehearsal days; parade on 9 May |
| early June | book festival «Красная площадь»: white tents [N] |
| late August – early September | «Спасская башня»: large stands before St Basil's [S poster seen in V] |
| else | empty; the honest summer picture is bare setts |

### 7.3 Мавзолей — tier A
r3272726, 38.1 × 30.3 m, front faces az ≈ 42 (GUM), 72 coloured parts [D]. A. Shchusev 1930. **12 m** [S].
Five stepped blocks: long base 0–2.5; three steps shrinking to the top; then a **portico of small square red pillars** under a flat slab. Red granite `#8C3B33`, each step in a slightly different red, with one **broad black band** at the height of the tribune and thinner ones [V]; over the bronze door
one black monolith with **«ЛЕНИН»** in dark red quartzite letters (about 0.6 m high [E]). Side stairs to the platform on top (tribune), used at parades. Wings: **grey granite stands** r16265033, r16265034, 82 × 14.5 m, 4 m high, stepped, both sides.
Blue spruces `#5F7A72` behind and beside, clipped hedges, white posts with a sagging chain round a floor of light slabs [V]. State in December 2026: closures for repairs in 2026, design of further restoration ordered; no source says that it is covered [S: msk1.ru 3 Nov 2026] → **build it whole**.
**Must get right:** stepped and wide, not a pyramid; matt-gloss polished red with black bands; letters centred.

### 7.4 Некрополь у Кремлёвской стены — tier B
Twelve graves with **grey-granite busts on posts** in a row right behind the Mausoleum, from Суслов (55.75344, 37.61991) to Черненко (55.75370, 37.61939), ~40 m, 1 bust per ~3.5 m [D nodes n2380290732–743, C]; common graves with low granite kerbs and lawns either side; in the wall face **115 urns behind small dark plaques** [S] about 0.6 × 0.45 m in rows at 1–2.5 m [E]; a line of blue spruces.

### 7.5 Лобное место — tier A
r3226496, 55.75322, 37.62251. Round platform **Ø 13 m**, 1 m high [S] with a parapet; white stone `#CFC8BA`, steps and an **iron lattice door** on the west side, a smaller round raised stone in the middle. OSM block of 3 m: use as the parapet top only (~2.2 [E]).

### 7.6 Памятник Минину и Пожарскому — tier A
n995935368, 55.75280, 37.62262, faces az 312 (north-west), in front of St Basil's inside its fence. I. Martos 1818. **8.3–8.8 m** in all [S/D]; granite 3.8, bronze 4.9 [E, V]. Minin stands with his **right arm raised high** pointing to the Kremlin, left hand giving the sword;
Pozharsky sits, takes the sword, leans on a **round shield with the face of the Saviour**. Bronze with green-blue patina `#5E8076` over dark `#2F3A36` [V]. Pedestal of pink-red polished granite `#A8695A` with a dark base slab, two bronze reliefs, gilt inscription
«ГРАЖДАНИНУ МИНИНУ И КНЯЗЮ ПОЖАРСКОМУ БЛАГОДАРНАЯ РОССІЯ. ЛѢТА 1818». Restored, open since October 2022 [S]. Too important for primitives: candidate for a sculpted `.vws`.

## 8. North and east sides of the square

### 8.1 ГУМ — tier A
r3330565, 267 × 99 m, az 132, front on the square **242 m** [S: um.mos.ru]. A. Pomerantsev 1890–93, glass roofs V. Shukhov [S]. Walls 16–21, central block 21–28, **two towers with tent roofs** 32–36, flagpoles 38 [D].
- **Front** [V]: dark pinkish granite foot → ground floor of rusticated stone with **round-headed shop arches** → first floor of paired round-headed windows under one carved arch, bundled half-columns between → second floor of narrow paired windows with **double keel-shaped gables** over them → deep carved cornice, pierced parapet. Everything carved: no smooth wall wider than 0.5 m.
  Middle: taller block with a deep high arch over the main door, a steep dark roof with iron cresting and the **letters ГУМ**, and two square towers with **sharp tents**. Ends: corner pavilions one storey higher with **steep hipped roofs** and cresting. Long wings low between them.
- Materials: Finnish granite, Tarusa marble, sandstone [S]: warm sand `#CDB98F`, in shade `#A2947F`; steep roofs dark grey-green `#4F5A55`, low roofs grey metal.
- **Three long barrel vaults of glass** along the building, 5 m rise at 16–21, spans up to 16 m, and a **glass dome** over the central fountain, Ø 18, top 25 [D]: from the air this is GUM. Blue-grey glass, warm glow at night.
- Shop level: small red awnings, few signs; summer café terraces with white umbrellas along the side street (Никольская) [V].
- Night: **every arch, cornice and tent rib is drawn with rows of small warm bulbs** and the stone glows gold [V]. This is the night picture of Red Square: do it as an emissive dot texture along the profile lines.

### 8.2 Исторический музей — tier A
r5963922, 120.6 × 53.8 m, az 135. V. Sherwood and A. Semyonov 1875–81 [S]. Walls 16–24, main towers to **57** [D].
- **Red Square front** [V]: symmetrical pyramid. Two main towers rise in shrinking red octagons to **white-silver spires with gilt eagles**; between them a silver mansard roof with a big triangular gable of stepped kokoshniks; lower corner towers with dark and silver tents; small silver tent roofs over porch and annexes; white stone foot.
- **Manezhnaya front** [V]: two octagonal corner towers with **white tents, gilt necks and eagles**; between them a long steep silver roof with **four red keel gables**, iron cresting and big **gilt letters «ИСТОРИЧЕСКИЙ МУЗЕЙ»** in old lettering on the ridge; porch with a small tent; Zhukov before it.
- Dark-red painted brick `#94372F`: **15 kinds of kokoshniks, 10 of square coffers** [S], arcaded belts, pendants, round-headed windows two and three together in deep frames. White only on thin edges and the foot.
- On lower tents gilt **lions and unicorns** holding a crown on scrolled vane frames; wing span of the eagles 3 m [V/S].
- OSM: `firebrick` for walls is too saturated; roofs uncoloured. **Must get right:** density of small relief; at 100 m the wall must look embroidered, not flat.

### 8.3 Казанский собор — tier A
r7624254, 25.7 × 24.2 m, az 136; 1630s, rebuilt 1990–93 by O. Zhurin [S]. Small and very bright. From below [V]: covered gallery on three sides with fat white-and-red piers, round-headed windows with green frames and a **pale green metal roof** → cube with red panels between white lesenes → **pyramid of kokoshniks in five tiers** [S], white with red-pink fields and **mint-green tops** →
white drum with a blind arcade and red edges → **one large gold onion**. North-west corner: octagonal bell tower with open arches, **dark green tiled tent** with little dormers, small gold onion. South-east: chapel with a small green onion.
Red `#C0503F`, white `#F1ECE2`, mint `#7DB7A3`, tent `#3F5A34`. OSM parts end at 18 m: drum and dome are squeezed; true height ~24 [V].

### 8.4 Воскресенские ворота, Иверская часовня — tier A
r1932724, 35.1 × 12.4 m, az 50, tents to 34 m [D]. 1680, demolished 1931, rebuilt 1995 by O. Zhurin [S]. Two equal arches with iron gates; above them **two rows of small paired windows in white carved frames** over the whole width, white belts between; on top two separate square towers of two diminishing storeys, each with corner pinnacles, a ring of small white gables and a tall **grey-green tiled tent** with a gilt two-headed eagle [V]. Brick `#7C2B2A`, white `#EFE8DC`, icons over the arches [S].
**Иверская часовня** r21104374, 5.6 × 5.4 m, 6.75 m, on the **outer (north-west) side between the arches**: turquoise-green walls with gilt pilasters and garlands, **deep blue dome with gilt stars** `#2A5C9E` and a gilt archangel with a cross [S/V].
**Нулевой километр** n583204619, 55.75585, 37.61770, before the chapel: bronze square with a circle, set in the paving with four corner plates showing beasts of the world's sides; people throw coins [N].

### 8.5 Rest of the block
- **Средние торговые ряды** r452031, 204 × 109 m (tier C+): R. Klein 1889–93 [S]; three storeys, ground-floor arches with paired windows above, **taller to the south** where the ground falls; sand yellow `#CFB67E`, **steep black-green hipped roofs with cresting** over the middle and corner blocks, high arched gate in the middle [V]. Being made a museum; courtyard under construction (r19201345).
- **Монетный двор** r4137487 (19–20 m, `darksalmon`) and r4137488 (`DarkOrange`): tier C; brick `#B5614A`, white details. **Красный монетный двор** r4137492: tier C.
- **Памятник Г. К. Жукову** n660203683 (A): V. Klykov, 8 May 1995; bronze 4 m on 2 m of granite [S], faces az 315, before the north porch of the museum. Horse at a stiff parade step over a fallen Nazi standard, the marshal standing in the stirrups with his right hand held out [N]. Dark bronze `#3B3A33`, granite dark red-brown.

## 9. Александровский сад и Манежная площадь

### 9.1 The garden — tier B as a place
O. Bove 1820–23 [S]. Three parts along the wall from Manezhnaya to the Borovitskaya; the upper one 350 m to the Troitsky bridge [S]. Cast-iron gates and fence from the Manezhnaya side by E. Pascal [S]: black, with gilt spear tips, eagles and rosettes [N].
Straight wide alley of grey-pink granite setts and slabs (repaved 2015 [S]) between lindens and spruces, a double row of black lamps with **warm lanterns**, low black railings round the lawns; north gate black iron on cast posts with eagles, west gates between heavy grey stone piers [V]. No cars.

- **Могила Неизвестного Солдата** (A) r16492515, 55.75483, 37.61597; opened 8 May 1967 [S]. A low platform of **polished red Shoksha quartzite**; niche of black-grey labradorite with a **bronze star and the living flame**, letters «ИМЯ ТВОЁ НЕИЗВЕСТНО, ПОДВИГ ТВОЙ БЕССМЕРТЕН»; tomb slab with a bronze banner, helmet and laurel branch;
  left a red wall «1941 ПАВШИМ ЗА РОДИНУ 1945» [S]. Right, along the wall: **alley of 12 porphyry blocks** with names of the hero cities and a gold-star medal each [S], nodes from n11299249698; then a red granite stele of the cities of military glory, under 1 m high, ~10 m long, 47 names [S].
  **Пост № 1**: two guards of the Presidential Regiment beside **clear glass booths with brass arched frames**, ~20 m apart left and right of the flame [V], changed **every hour** [S], 8 or 9 to 20 h [N]. Colours: quartzite `#7A2B28`, labradorite `#2C2F33`, bronze `#3E4A45`, floor pinkish granite `#C9A79C`. Behind it the wall is only ~8 m, dark red, with a white string line and full merlons; the ochre Arsenal with its white paired windows looks over it [V]. Wreaths and red carnations always lie here.
- **Грот «Руины»** (B) n1666070895, 55.75376, 37.61537, foot of the Middle Arsenal Tower: low wide arch of red brick and rough dark stone in a bank of rubble, three wide steps, **four short white Doric columns**, reliefs with sea-horses, two lions, cannon balls and carved fragments of houses burnt in 1812 [S].
- **Романовский обелиск** (B) r20352549, 55.75371, 37.61484: grey granite, base 8.1 m, plinths to 1.5 and 4.5 m, shaft 1.4 m wide to **15 m** [D]; S. Vlasyev 1914, restored to its first form 2013 [S]; names of the tsars on the shaft, griffin shield of the Romanovs on the base, **gilt two-headed eagle on the tip** [S].
- **Патриарх Гермоген** (B) n2390706732, S. Shcherbakov 2013, bronze on a tall pedestal. **Александр I** (B) n3198384989, 55.75044, 37.61277, 2014, bronze on a stone column-pedestal, ~8 m [D], with a relief wall n4813291699.
- **Кассы** w93803580: long low glass pavilion, green-tinted, flat roof: tier C with glass walls.

### 9.2 Манежная площадь — tier A for the fountains, B for the rest
Square r1362334 over the underground mall «Охотный ряд» r6233742 (no building above ground: **only domes and balustrades**, 0–5 m [D]). Z. Tsereteli 1996–97 [N].
- **«Часы мира»** r1362329, 55.75585, 37.61464: glass dome Ø 15.3, 5 m high, blue glass with the map of the northern hemisphere, bronze ring with light bulbs, in a round basin; on top bronze **St George** on horseback [S/D; ring N].
- **«Времена года» / «Гейзер»** w1219452672, 55.75438, 37.61356: **four galloping bronze horses** by Z. Tsereteli in a circle of jets [S]. From it a stepped channel w93803380 runs along the garden like the lost Neglinnaya, bed with mosaics, and bronze fairy-tale figures in the water (Царевна-лягушка, Иван Царевич and others [N]).
- **«Купола»** r6233740, r6233741, r1362324, and small glass domes r6233739, r6233738, r6233737: Ø 4.6–7.3, 2–3 m [D].
- Floor of light beige-pink granite slabs; **white balustrades with dark polished granite posts and balls**; big black candelabra lamps with five to seven lanterns; low glass domes with metal rings standing in rows; flower beds [V].
- In December: a giant decorated spruce under a tent of light strings, stalls all round, smaller lit trees [V].
- Winter: fountains are dry from October to end of April.

### 9.3 Манеж — tier A, owner: `landmarks-centre.md` §5.2 (its text and colours win)
r3062892, 176.1 × 53.4 m, az 16, 24 m to the ridge [D, 504 parts: columns and frieze complete]. A. Betancourt 1817, dress by O. Bove 1824–25, burnt 14 March 2004, rebuilt by P. Andreev [S]. Long temple: Tuscan half-columns between arched windows on the sides; ends with **seven arches between half-columns** and a plain pediment; triple wooden doors in the middle [S]. Pale straw-yellow walls `#E8DDBE` with white order [V, sunlit photograph measured by the critic], letters «ЦЕНТРАЛЬНЫЙ ВЫСТАВОЧНЫЙ ЗАЛ» on the end frieze; roof **grey-green metal** `#7F9488` with small dormers. OSM colours (`darkkhaki`, `green`, `darkgreen`) are to be replaced.

### 9.4 Tier C neighbours
Hotels «Four Seasons» r225030 and «Националь» r225031 belong to the centre document. Князь Владимир (17.5 m with pedestal [S]) stands on Borovitskaya Square: see the centre document.

## 10. Зарядье и Варварка

### 10.1 Парк «Зарядье»
2017, Diller Scofidio + Renfro. The hill falls about 18 m from Varvarka to the embankment [D, §0.2]; four landscapes (тундра, степь, лес, болото) go down in terraces; 752 trees [S]. Paving: **hexagonal light-grey stone tiles in several tones that dissolve into the grass** [V] — no kerbs, no straight paths; concrete parapets with rounded ends; rockeries, birches and grasses.
- **Парящий мост** (A) r7840854, 55.74986, 37.62946: plan of a **sharp V**, both ends in the park, the point over the river. **244 m** along the walk, **cantilever 70 m**, about **15 m above the water** at the tip, walkway 4.4 m wide, no pier in the river [S: news of mos.ru and rbc, read as search extracts only]. From OSM [D]: tip at (e 537, n −501), west arm to (513, −398) ~105 m, east arm to (590, −380) ~130 m, deck 6–7 m wide. Smooth concrete with a warm brown soffit, deepest over the embankment road, thinning to a rounded tip; **frameless clear glass parapet** [V]. Night: orange-gold light lines along the soffit, the whole beam glows [V]. OSM: outline only → build by hand, walkable.
- **Концертный зал «Зарядье»** (B) r7555555, 127 × 79.7 m, 2018: half sunk in the hill; full-height glass on the Kitaygorodsky side, grass roof, over it the **«стеклянная кора»**: a free-standing curved canopy of **triangular glass panes in a dark grey steel grid**, rounded prow, on inclined steel masts [S/V]; name in letters on a pale band over the doors. Open amphitheatre of 1600 seats, small one of 400 [S].
- **Медиацентр** r7567692 (tagged construction, finished long ago), **гастроцентр** w513659941, **«Ледяная пещера»**, **«Заповедное посольство»**: buried pavilions, glass fronts under grass roofs: tier C with "roof = lawn".
- **Китайгородская стена** w35552032 and r7842900 (277 m, 10 m) along the east side: orange-red brick `#B0603F` on a white-stone foot, a round tower with merlons, no trees at its foot. Tier B: the Kremlin wall kit works, **broad low swallow-tail merlons** with slits [V].
- **Церковь Зачатия Анны, что в Углу** (B) r8432727, 55.75016, 37.63088, 25 × 21 m, 241 parts: small white church of c. 1500, one round apse, three-lobed gables, **one dark grey shingled onion** (small second one on the chapel), glazed white gallery on arches, thin green roof edges [V]; restored by L. David in the 1950s [S].
- Little hill and lawn over the parking; **no parked cars anywhere in the park**.

### 10.2 The slope and Vasilyevsky Spusk
Васильевский Спуск r1577674: wide setts falling to the river, often an empty field with stage equipment; OSM says dirt. Bolshoi Moskvoretsky bridge w161280389 (arched, 1938 [N]) starts at its foot: centre document.

### 10.3 Варварка, south side, west → east
All stand with their backs to the park, one storey lower on that side. White and red small buildings in a tight row against the green: a classic view from the park's bridge r19086121.

| name | tier | OSM | centre | size | h [E] | look |
|---|---|---|---|---|---|---|
| Храм Варвары Великомученицы | B | r19079948 | 55.75231, 37.62593 | 22.5 × 17.3 | 20 | classicism 1796–1804, R. Kazakov; **salmon** `#E0A583` with cream-white; four-column Corinthian portico with pediment on the street, round drum with a **grey-blue sheet dome** and lantern, two-tier bell tower at the west with a small dark dome [V] |
| Старый Английский двор | B | r19075670 | 55.75233, 37.62686 | 24.3 × 22.9 | 13 | white-washed blocks with few tiny windows at different heights; **two steep hipped plank roofs, weathered grey-brown** `#8A8172` with a small brick chimney cap [V]; stands below street level |
| Церковь Максима Блаженного | B | r19083613 | 55.75249, 37.62730 | 33.2 × 18.7 | 22 | white cube 1698–99 with small gables, **green onion** `#5F9E80` and green roofs; two-tier bell tower 1827–29 [S] in pale yellow and white with a green cap and a gilt needle, slightly leaning [V/N] |
| Знаменский собор | A− | r19080710 | 55.75243, 37.62871 | 48.4 × 24 | 30 | 1679–84; **strong red `#C23B2B` with white frames since 2016** [S/V]; tall cube with three rows of windows and round gables; five domes on red drums: **gilt centre, four of dark green scaly tile** `#3F5636`; covered stair on arches, small gilt chapel dome |
| Братский корпус | C | r19086176 | 55.75267, 37.62864 | 30.8 × 13.2 | 9 | two storeys, white, dark grey hipped roof |
| Палаты бояр Романовых | B | r19077852 | 55.75274, 37.62911 | 24.2 × 12.8 | 15 | ground floor painted with **red-white-blue diamond stones**, white first floor with carved frames, **timber top storey** ochre-grey with a dark hipped roof, porch tower with a grey tent and a gilt griffin vane [V]; F. Richter's restoration [S] |
| Служебный корпус | C | r7841114 | 55.75250, 37.62947 | 21.7 × 7.4 | 5 | white, green-grey roof |
| Церковь Георгия на Псковской горке | B | r19084834 | 55.75260, 37.63063 | 32.7 × 18.6 | 25 | 1658; **red `#8E2C2E` with white frames, all of it, bell tower too** [V] (OSM `lightcyan` is wrong); **four blue onions with gold stars `#34508E`, centre gilt**; Gothic refectory and slim two-tier bell tower of 1818 [S/V] |
| Церковь Иоанна Предтечи у Варварских ворот | C+ | r19088121 | 55.75324, 37.63225 | 27.6 × 19 | 20 | pink with white classicism, grey roofs, one dome, bell tower |
| Гостиный двор | C+ | w52495096 | 55.75357, 37.62597 | 241.5 × 136 | 16 | G. Quarenghi [N]; white-grey, two storeys of round-headed windows between giant Corinthian half-columns, dark brown window frames [V], **glazed roof over the court** [N]; OSM wall `#e9ffff` (cold) → `#E4E2DC` |

## 11. Night

- Stars glow day and night; at night they are the only saturated red on the skyline. Emissive with small bloom.
- Walls and towers: **warm orange floodlight from below** (`#FFB066` is the look of the lit wall; the lamps themselves are paler, about `#FFE0A2` [V, worked out from a night photograph of the Беклемишевская]; the curtain wall gets a third of the light of its towers [V]), strongest on Spasskaya; tents stay darker than shafts; the Nikolskaya shows white tracery against dark [V dusk photograph].
- St Basil's: neutral-warm flood, full colour visible. Historical Museum: soft uplights, slightly pink-violet in winter shows. GUM: bulb outlines, gold [V]. Mausoleum: dim. Spasskaya: white parts almost glow, dials legible, star red [V].
- Kremlin inside: cathedrals lit warm white, gold domes catch light; Senate and Grand Palace cornices washed.
- Eternal flame and lamps of the garden; the soffit of the Zaryadye bridge glows gold-orange [V].
- Floodlights off late at night, stars and street lamps stay [N].

## 12. Views that must work (test poses)

| # | stand | look | must show |
|---|---|---|---|
| 1 | Red Square centre 55.75375, 37.62080 | az 135 | St Basil's with nine different heads, Spasskaya right, Minin, bare setts |
| 2 | same | az 312 | Historical Museum, Nikolskaya, wall with spruces, Mausoleum, GUM right |
| 3 | Sofiyskaya embankment ~55.7474, 37.6170 (also from the Bolshoi Kamenny bridge) | az 340–15 | Vodovzvodnaya, wall, Grand Palace, Ivan the Great and gold domes above trees |
| 4 | Bolshoi Moskvoretsky bridge 55.7487, 37.6247 | az 320–346 | St Basil's above Vasilyevsky Spusk, Beklemishevskaya, Spasskaya |
| 5 | Sapozhkovskaya Square 55.7527, 37.6118 | az 105 | Kutafya, bridge, Troitskaya, marble of the State Palace |
| 6 | Manezhnaya 55.7560, 37.6163 | az 135 | Zhukov, silver roofs of the museum, Resurrection Gate on the left, Corner Arsenal Tower on the right |
| 7 | Cathedral Square 55.7506, 37.6176 | turn round | five churches, Faceted Chamber, Ivan the Great |
| 8 | tip of the floating bridge 55.7494, 37.6294 | az 282 | Kremlin with all river towers, St Basil's |
| 9 | air, 150 m above Zaryadye | az 290 | stars, domes, glass vaults of GUM, triangle of the Senate |

## 13. OSM corrections for the bake

**Heights and shapes**
| id | object | wrong | right |
|---|---|---|---|
| r1359281 | Иван Великий | parts end at 73 | 81 m |
| r1360654 | Средняя Арсенальная | tag height 28.9, parts to 44 | 38.9 |
| r1360661 | Набатная | parts end at 32 | 38 |
| r1360631 | Оружейная | parts to 38.3 | 30.9–32.65 |
| r1360653 | Угловая Арсенальная | parts to 57 | 60.2 |
| r1360627 | Троицкая | star top 84 | 80.1 |
| r1360630 | Боровицкая | 52 | 54.05 |
| r1360656 | Спасская | right (71), clock faces and lace missing | hand-built |
| r1359374, r1360655 | Сенатская, Комендантская | stacked boxes, no tent | kit |
| r1360663 | Царская | bare box, no parts | hand-built |
| r3061015 | Кутафья | white 13.5 m box | hand-built |
| r7624254 | Казанский собор | ends at 18 | ~24 [V] |
| r1359251 | Благовещенский | centre 27, thin drums | ~30 [E] |
| r225033 | Большой дворец | 111 parts without a height (for example r16461394), taken as default storeys | treat as hidden court parts or drop |
| r19079948, r19075670, r19083613, r19080710, r19077852, r19084834, r19088121 | Варварка | no heights; roof parts given as 0–5 m above nothing | table §10.3 |
| r3233168, r2470049 | walls | no `height` on the outline | take from parts |
| r6233742 | Охотный ряд | outline 299 × 143 m, layer −1 | **never extrude**: only its 17 parts |
| r7567692 | Медиацентр | `construction` | finished, grass roof |

**Colours**
| id | wrong | right |
|---|---|---|
| all towers and walls, `#ec8859` | orange | `#A85C49` |
| tower tents `#1a5947` | right for most; too dark for Сенатская, Водовзводная, Троицкая, Никольская | §0.1 |
| r1359233 Senate `#FFD700` / `#2E8B57` | pure yellow, lawn green | `#DDB45C` / `#6F7E72` |
| r51497 Arsenal, r1359335 Armoury, r3349392 `gold` / `green` | same | §0.1 yellows, `#8DBDA6` |
| r225033 annexes `DarkGreen` | lawn green | `#8DBDA6` |
| r1932724 tents `#2E8B57` | saturated | `#4F7F6A` |
| r5963922 `firebrick` | too saturated | `#94372F`, roof `#C2C2BC` |
| r3062892 Manege roof `green` | saturated | `#7F9488` |
| r3030568 St Basil's | **no colours at all** | §6 |
| cathedral domes (r3028585, r1359243, r1359251, r1359281, r1359278, r1359249, r7679714) | none | gold / silver as in §3 |
| r3330565, r5963922, r7624254 roofs | none | §8 |
| r19080710 Знаменский собор walls | not given | `#C23B2B` with white |
| r19084834 Георгий на Псковской горке `lightcyan` | wrong since repainting | `#8E2C2E` with white |
| r19083613 Максим Блаженный roofs | none | dome and roofs green `#5F9E80` |
| r8432727 Зачатия Анны dome | none | dark grey `#3E4247` |
| r3062892 Манеж walls `darkkhaki` | too dark | `#DAD3BD` |
| r452031 Средние ряды | no wall colour | `#CFB67E`, roofs `#2F3A38` |

**Ground and traffic**
- r1359293 Соборная площадь and r1577674 Васильевский Спуск: `surface=dirt` → stone slabs and setts.
- Red Square, Kremlin, Alexander Garden, Manezhnaya, Zaryadye, Vasilyevsky Spusk, Nikolskaya and Ilyinka by GUM: **no parked cars, no kerb parking, no moving traffic** (one polygon in the config is simplest). In the trial Red Square was full of cars.
- The Kremlin inside the wall: no shop signs, no house plates, no advertising, no bus stops; pedestrians only between Троицкая, Senate Square, Cathedral Square and Спасская.
- `building=wall` must not get windows, roofs, doors or drainpipes.

## 14. Order of work (proposal)

1. Walls + tower kit (all 20 towers at once; 5 starred ones in detail) — it frames every view.
2. St Basil's. 3. Red Square floor, Mausoleum, necropolis, Lobnoye, Minin. 4. Ivan the Great and four cathedrals. 5. Historical Museum, Resurrection Gate, Kazan Cathedral. 6. GUM. 7. Grand Palace, Senate, Arsenal.
8. Alexander Garden, Manezhnaya. 9. Zaryadye with the bridge, Varvarka. 10. The rest of tier B.
Shared parts worth one kit: onion with pattern (gadroon, stud, zigzag, lozenge), kokoshnik row, tented roof with dormers, swallow-tail merlons, ruby star, gilt vane. Items 2, 5, 9 and churches all over Moscow need them.
Far LOD must contain: five stars with towers, Ivan the Great, St Basil's, gold domes, Senate dome, Historical Museum towers.

## 15. Not verified

- **No photograph opened of**: Tsar Cannon, Tsar Bell, Terem, Armoury, Poteshny Palace, State Kremlin Palace (only far off), Zhukov, Lobnoye Mesto close up, «Часы мира», «Времена года», Romanov obelisk, Hermogenes, Alexander I, the towers Набатная, Константино-Еленинская, Петровская, Оружейная, Комендантская, Средняя Арсенальная, Царская close up. Wikimedia Commons throttled the shared address. Put a photograph beside each before calling the model done.
- **Dormition Cathedral height**: ~45 (N) against 55 (culture.ru); Archangel, Annunciation, Kazan Cathedral and all of Varvarka: no sourced heights.
- **Оружейная башня**: 30.9 (after Bartenev) or 32.65 (OSM tag); older surveys give more.
- **Stars**: spans sourced; the exact facet pattern was not measured.
- **Spasskaya chime programme**, night switching hours, guard hours at Post No. 1, number of lions and bears: recalled.
- **Mausoleum**: closed for visitors 23 April – 17 May 2026; a repair contract runs to 19 March 2027 (main works to 27 August 2026) [S: expert.ru, fontanka.ru as search text]. No source speaks of scaffolding outside: model it whole.
- **ГУМ-каток**: size and place on the square not found. This year's look of the fair not found.
- **South wall**: it was wrapped for repairs in the photographs of September 2024 and clear in those of 2025–26 → build it clear.
- **Ground levels** of §0.2: coarse; the relief document rules.
- **Direction of the Tsar Cannon's muzzle**, details of its carriage, reliefs of the Tsar Bell.
- Tier C houses inside the Kremlin (kitchens, garages by the Borovitskaya) were not studied: the public never sees them from the ground.

## 16. Sources

**OSM** (© OpenStreetMap contributors, ODbL): extract of the project, box 55.7465–55.7595, 37.6075–37.6345, read December 2026. The only data set proposed for the game here.

**Russian Wikipedia** (facts only, no text copied), articles read 26 December 2026 at `https://ru.wikipedia.org/wiki/<title>`:
[Башни Московского Кремля](https://ru.wikipedia.org/wiki/Башни_Московского_Кремля) and the article of each tower ·
[Кремлёвская стена](https://ru.wikipedia.org/wiki/Кремлёвская_стена) · [Кремлёвские звёзды](https://ru.wikipedia.org/wiki/Кремлёвские_звёзды) ·
[Спасская башня](https://ru.wikipedia.org/wiki/Спасская_башня) · [Часы на Спасской башне](https://ru.wikipedia.org/wiki/Кремлёвские_куранты) ·
[Успенский собор](https://ru.wikipedia.org/wiki/Успенский_собор_(Московский_Кремль)) · [Благовещенский собор](https://ru.wikipedia.org/wiki/Благовещенский_собор_(Московский_Кремль)) ·
[Колокольня Ивана Великого](https://ru.wikipedia.org/wiki/Колокольня_Ивана_Великого) · [Грановитая палата](https://ru.wikipedia.org/wiki/Грановитая_палата) · [Теремной дворец](https://ru.wikipedia.org/wiki/Теремной_дворец) ·
[Патриаршие палаты](https://ru.wikipedia.org/wiki/Патриаршие_палаты_и_церковь_Двенадцати_апостолов) · [Большой Кремлёвский дворец](https://ru.wikipedia.org/wiki/Большой_Кремлёвский_дворец) ·
[Сенатский дворец](https://ru.wikipedia.org/wiki/Сенатский_дворец) · [Арсенал](https://ru.wikipedia.org/wiki/Арсенал_Московского_Кремля) · [Государственный Кремлёвский дворец](https://ru.wikipedia.org/wiki/Государственный_Кремлёвский_дворец) ·
[Оружейная палата](https://ru.wikipedia.org/wiki/Оружейная_палата) · [14-й корпус Кремля](https://ru.wikipedia.org/wiki/14-й_корпус_Кремля) · [Тайницкий сад](https://ru.wikipedia.org/wiki/Тайницкий_сад) ·
[Царь-пушка](https://ru.wikipedia.org/wiki/Царь-пушка) · [Царь-колокол](https://ru.wikipedia.org/wiki/Царь-колокол) · [Храм Василия Блаженного](https://ru.wikipedia.org/wiki/Храм_Василия_Блаженного) ·
[Красная площадь](https://ru.wikipedia.org/wiki/Красная_площадь) · [Лобное место](https://ru.wikipedia.org/wiki/Лобное_место) · [Памятник Минину и Пожарскому](https://ru.wikipedia.org/wiki/Памятник_Минину_и_Пожарскому) ·
[Мавзолей Ленина](https://ru.wikipedia.org/wiki/Мавзолей_Ленина) · [Некрополь у Кремлёвской стены](https://ru.wikipedia.org/wiki/Некрополь_у_Кремлёвской_стены) · [ГУМ](https://ru.wikipedia.org/wiki/ГУМ) ·
[Государственный исторический музей](https://ru.wikipedia.org/wiki/Государственный_исторический_музей) · [Казанский собор](https://ru.wikipedia.org/wiki/Казанский_собор_(Москва)) · [Воскресенские ворота](https://ru.wikipedia.org/wiki/Воскресенские_ворота) ·
[Иверская часовня](https://ru.wikipedia.org/wiki/Иверская_часовня) · [Средние торговые ряды](https://ru.wikipedia.org/wiki/Средние_торговые_ряды) · [Александровский сад](https://ru.wikipedia.org/wiki/Александровский_сад_(Москва)) ·
[Могила Неизвестного Солдата](https://ru.wikipedia.org/wiki/Могила_Неизвестного_Солдата_(Москва)) · [Пост № 1](https://ru.wikipedia.org/wiki/Пост_№_1) · [Манежная площадь](https://ru.wikipedia.org/wiki/Манежная_площадь_(Москва)) ·
[Манеж](https://ru.wikipedia.org/wiki/Манеж_(Москва)) · [Зарядье (парк)](https://ru.wikipedia.org/wiki/Зарядье_(парк)) · [Зарядье (концертный зал)](https://ru.wikipedia.org/wiki/Зарядье_(концертный_зал)) ·
[Знаменский собор](https://ru.wikipedia.org/wiki/Знаменский_собор_(Москва)) · [Палаты бояр Романовых](https://ru.wikipedia.org/wiki/Палаты_бояр_Романовых) · [Старый Английский двор](https://ru.wikipedia.org/wiki/Старый_Английский_двор) · churches of Варварка.

**News**: [msk1.ru, 3 Nov 2026](https://msk1.ru/text/gorod/2026/11/03/76743520/) (Mausoleum) · as search extracts only: [t-j.ru](https://t-j.ru/news/gum-katok-msk-2027/), [msk1.ru, rink](https://msk1.ru/text/gorod/2026/11/03/76742631/) ·
[mos.ru on the floating bridge](https://www.mos.ru/news/item/20834073/), [realty.rbc.ru](https://realty.rbc.ru/news/59b666f69a794732e10034b1) · [culture.ru](https://www.culture.ru/materials/153294/rekord-davno-minuvshikh-dnei-samye-samye-zdaniya-rossii).

**Elevation**: public terrain tiles (terrarium, zoom 14), sampled at 22 points for §0.2 only; not proposed for the game.

**Photographs on Wikimedia Commons**, looked at for proportion and colour, never to be shipped (kept in `work-kremlin/ref/`):
Details of Saint Basil's Cathedral, Moscow, May 2026 (8, 9); two views by numbers (19779444578) and with the Middle Trade Rows; General view of the Kremlin embankment 1 (2025); View of the Kremlin from Sofiyskaya Embankment (2025); The Kremlin in summer 1 (2026); Grand Kremlin Palace 2024 1; Vodovzvodnaya Tower and Grand Kremlin Palace; Moscow 2026-07-17 008 (Spasskaya); Nikolskaya Tower DSF5319; Kutafya and Troitskaya towers, view from Sapozhkovskaya Square; Troitskaya tower and Troitsky bridge (2012); The Corner Arsenal Tower, Alexander Garden (2025); Annunciation Cathedral in Moscow 2025-8; Dormition Cathedral, Assumption Belfry; Ivan the Great Bell Tower at sunset; Kremlin wall – Red Square; Вид на Исторический музей в сторону Красной площади; Исторический музей – panoramio (1); Памятник Минину и Пожарскому, Красная площадь, Москва 2026 01.

**Photographs on the city portal «Узнай Москву»** (um.mos.ru, robots.txt allows), looked at in the same way: [Верхние торговые ряды (ГУМ)](https://um.mos.ru/houses/verkhnie-torgovye-ryady-gum/) · [Исторический музей](https://um.mos.ru/houses/gosudarstvennyy-istoricheskiy-muzey/) · [Красная площадь](https://um.mos.ru/places/krasnaya-ploshchad/) ·
[Московский Кремль](https://um.mos.ru/houses/moskovskiy-kreml/) · [Музеи Кремля](https://um.mos.ru/museums/muzei_moskovskogo_kremlya/) · [Грановитая палата](https://um.mos.ru/houses/granovitaya-palata/) · [Благовещенский собор](https://um.mos.ru/museums/blagoveshchenskiy_sobor/) ·
[Могила Неизвестного Солдата](https://um.mos.ru/monuments/mogila-neizvestnogo-soldata/) · [Александровский сад](https://um.mos.ru/places/aleksandrovskiy-sad/) · [Манежная площадь](https://um.mos.ru/places/manezhnaya-ploshchad/) · [Средние торговые ряды](https://um.mos.ru/houses/srednie_torgovye_ryady/) ·
[Варвара](https://um.mos.ru/houses/tserkov-velikomuchenitsy-varvary-na-varvarke/) · [Максим](https://um.mos.ru/houses/tserkov_maksima_blazhennogo/) · [Знаменский монастырь](https://um.mos.ru/houses/staryy_gosudarev_dvor_znamenskiy_monastyr/) · [Палаты Романовых](https://um.mos.ru/museums/palaty_boyar_romanovykh/) · [Зачатия Анны](https://um.mos.ru/houses/tserkov-zachatiya-pravednoy-anny-chto-v-uglu/) ·
[Парк «Зарядье»](https://um.mos.ru/places/park_zaryade_/) · [Концертный зал](https://um.mos.ru/houses/kontsertnyy-zal-zaryade-amfiteatr/) · [Китайгородская стена](https://um.mos.ru/houses/kitaygorodskaya-stena/) · [маршрут по Зарядью](https://um.mos.ru/routes/zaryade-ot-pervykh-remeslennikov-do-bumazhnoy-arkhitektury/) · [маршрут по Китай-городу](https://um.mos.ru/routes/kitay-gorod-moskovskiy-siti/).
