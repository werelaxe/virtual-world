# Architecture of ordinary buildings — Moscow

For the builder of the facade generator (`src/world/facade`), of the roofs (`src/world/geom/roofscape.js`) and of the
class choice (`tools/enrich`). It is written as a **difference from `docs/style/architecture.md`** (the Saint
Petersburg bible, "SPb" below): where nothing is said, the SPb rule holds. Landmarks are in the `landmarks-*.md`
files, plates, signs, lamps and ground in `street.md`.

## 0. How to read this document

**Marks.** `[S:key]` sourced, links in §15 · `[S~]` seen only in a search result, the page itself was not opened ·
`[D]` counted by me in data · `[C]` computed from S or D · `[V:key]` measured or seen on a photograph I opened ·
`[N]` recalled common knowledge of the trade, no source opened · `[E]` estimate, may be tuned until the picture is
right. **Every hex value is [E]** unless marked V. S and D numbers may not be tuned.

**Rings.** `S` inside the Garden Ring (18.8 km²) · `T` Garden Ring to TTK (65 km²) · `M` TTK to MKAD (788 km²).
The owner wants S as detailed as possible, T like an ordinary Petersburg street, M with the right house types.

**Data behind [D].** OSM extract of 23 December 2026 (`city2/osm-moscow/moscow.osm.pbf`) and the housing register of
GIS ZhKH, version 2026-09-17, already in `.cache/enrich/tochno_gisgkh/`. 129 667 buildings inside the MKAD, multipolygon
relations included (without them ≈ 121 000): **S 8 911 · T 16 726 · M 104 030.**

**Class ids** are the `ar` values of the data contract. `sr` (series), `sv` (sub-kind), `c2` (second colour) are new
fields proposed in §12.

## 1. What makes Moscow look like itself

1. **The street front is a sawtooth, not a cornice line.** In Petersburg the wall is closed and nearly level; in Moscow
   a one-storey mansion with a white portico stands beside a six-storey tenement and a ten-storey Stalin house. In S,
   47 % of the buildings touch no neighbour, 30 % one, 18 % two, 5 % three or more; in the Petersburg centre the same
   count gives 32 / 28 / 26 / 15 % [D: building ways sharing two or more nodes; 6 277 and 4 447 houses, without sheds].
   Never level the heights of neighbours in Moscow.
2. **The old centre is low.** Of the S buildings that are not housing (`yes`, office, commercial, public) most have two storeys (1 361),
   three (802) or one (725); four: 466, five: 245; 1 193 have no count [D].
3. **It is warm and light: yellow and beige.** Of 3 093 colour tags in S: yellow 18 %, beige 18 %, white 7 %, light
   yellow 4 %, light grey 4 %, red 4 %, pink 3 % [D]. Petersburg's greys, browns and dark terrazzite are rare.
4. **White relief on coloured plaster**, white columns, white plinth: the Empire mansion [V:HRA].
5. **Hipped metal roofs that one sees from the street**, because the houses are low: light grey 42 %, grey 36 %, green 5, brown 3,
   red 3 of 2 878 colour tags in S [D].
6. **Art Nouveau with colour**: glazed brick (white, sand, green, blue), majolica panels, irises and female masks, not the
   granite and trolls of Petersburg's Northern Modern [N]. Neo-Russian fronts: tent roofs, kokoshniks, tiles [N].
7. **Tenements stand singly.** Moscow's height limits were softer and tenements were built house by house, not quarter
   by quarter; many replaced mansions along the Garden Ring [S:MM2]. So they show **bare side walls** above low neighbours.
8. **The Stalin avenue**: 7–10 storeys, 60–80 m long, stone or rusticated base with shops, tower corners, arches two
   storeys high into the yard; light brick or ceramic tile after the war [N; sizes D].
9. **Constructivist settlements** in blocks of parallel or angled five-storey bars (T: 384 buildings dated 1918–32 [D]).
10. **The outer city is made of named products.** 78 % of the apartment houses of M carry a known series [D]. A Muscovite
    knows П-44 from П-3 at a glance: section length, loggias, colours and the roof box must be right.
11. **Tile, not paint**: from the late 1960s panels are faced with small ceramic tile, blue-white or brown-white, set at
    the factory [S:W-II49][S:W-KOPE][S:W-P30]; Petersburg's grey aggregate is not the norm.
12. **Two or three colours on one house** (white and blue, white and brown, orange, white and grey) [D].
13. **Yellow gas pipe** running over the fronts of the five-storey houses, white grilles in the ground-floor windows,
    oxblood plinth [V:II-49b][V:1-515a][V:1-510a].
14. **Yards are open, green and full of cars**; no wells. Lawns, tall limes and poplars reach the fourth storey [V:1-510a].
15. **Everything is freshly painted.** Capital repair repaints whole streets and towers; decay of the Petersburg kind is
    rare on street fronts [S:MOS1][S:MOS2].

## 2. The classes Moscow needs

### 2.1 Decision

Fourteen `ar` classes are consumed by name in 15 runtime files (in `facade/`: `colors.js`, `plan.js`, `styles.js`, `types.js`,
`today.js`, `modern/{index,khrushchev,soviet_modernism,stalinist}.js`; `geom/roofscape.js`, `world/palette.js`, `lamps/place.js`,
`signage/place.js`, `vegetation/classify.js`, `yards/place.js`) and in `tools/enrich`. So: **add only four classes, each with a `base`** that
every consumer without its own row uses, and express everything else by a per-city override of the style row plus the
series.

| class | in Moscow | what changes |
|---|---|---|
| `petrine_baroque` | carries over, rename in cards "нарышкинское и петровское" | 17th c. chambers (палаты): 2 storeys, small windows in fat white surrounds, red or white walls [N]. 66 buildings dated up to 1739 inside the MKAD [D], churches among them: place through `enrich.json` |
| `baroque` | carries over | rare; 19 tags in S, 7 buildings dated 1740–62 [D] |
| `classicism` | carries over, **lower** | 1760s–1811 town estates of 2–3 storeys, main house plus wings |
| **`empire`** NEW, base `classicism` | 1812–1840 | the mansion of 1 storey + mezzanine + portico, and the 2-storey dry Empire house. §3.2 |
| **`wooden`** NEW, base `utility` for shops and lamps, own fronts | any year | log or board house, and the half-stone house (brick below, wood above). §3.3 |
| `eclectic` | carries over, **lower and shorter** | 2–4 storeys, 7–11 axes. §3.4 |
| `brick_style` | carries over | red brick with white detail; mills, hospitals, trade rows |
| **`neo_russian`** NEW, base `brick_style` | 1875–1914 | §3.5 |
| `art_nouveau` | same id, **other kit** | glazed brick, majolica. §3.6 |
| `neoclassical_revival` | carries over | 1909–1917, 5–8 storeys, light, more columns |
| `constructivism` | carries over, more of it | 5–6 storeys, settlements. §3.8 |
| `stalinist` | same id, **four sub-kinds `sv`** | `pre`, `post`, `low`, `late`. §3.9 |
| `khrushchev` | same id, series rows | §4 |
| `soviet_modernism` | same id, series rows; plus brick towers and offices | §4 |
| **`luzhkov`** NEW, base `contemporary` | 1992–2010 | "Moscow style": towers, bays, cornices, tinted glass (centre); П-44Т, П-3М, КОПЭ-2000, И-155 (outside). §3.10 |
| `contemporary` | carries over | 2011–, renovation blocks, housing estates, ventilated fronts. §3.11 |
| `industrial`, `utility` | carry over | §5 |

### 2.2 Share by ring

Share of buildings, and in brackets share of built volume (footprint × storeys) [D for the year or series; classes by
the rule of §10]. "No year" is what the pipeline still has to decide.

| class | S | T | M |
|---|---|---|---|
| up to 1811 | 0.4 % (1) | 0.1 (0) | 0.0 |
| `empire` 1812–40 | 0.6 (0) | 0.1 | 0.0 |
| `eclectic` 1841–97 | 3.1 (4) | 0.3 | 0.0 |
| 1898–1917 (`art_nouveau`, `neoclassical_revival`, `eclectic`, `neo_russian`, `brick_style`) | 6.9 (12) | 1.7 (2) | 0.0 |
| `constructivism` 1918–32 | 1.9 (4) | 2.3 (3) | 0.1 |
| `stalinist` pre / post / low / late | 1.1 / 0.8 / 0.2 / 0.7 (3 / 2 / 0 / 1) | 1.1 / 1.2 / 0.1 / 1.8 (3 / 4 / 0 / 3) | 0.2 / 0.9 / 0.3 / 2.1 (0 / 2 / 0 / 3) |
| `khrushchev` | 1.6 (7) | 5.0 (10) | 9.1 (15) |
| `soviet_modernism` | 0.8 (3) | 2.7 (9) | 6.3 (23) |
| `luzhkov` 1992–2010, individual + series | 2.5 (8) | 1.5 + 0.3 (8) | 2.0 + 1.2 (15) |
| `contemporary` 2011– | 0.7 (2) | 1.4 (11) | 1.6 (9) |
| `wooden` (tagged) | 0.2 | 0.2 | 0.1 |
| `industrial` | 0.5 | 4.2 (3) | 6.3 (4) |
| `utility` | 18.9 (1) | 22.2 (1) | 24.7 (2) |
| churches | 1.7 (1) | 0.7 | 0.3 |
| **no year yet** | **57 (50)** | **53 (44)** | **45 (26)** |

Reading: the volume of M is known; the centre is not. **Half of S must be classed by lists and neighbours** (§10, §12).

## 3. Style specifications before the panel

### 3.0 Master parameter table

Fields as in `STYLES` of `styles.js`. `f` floor to floor; `g/b/t` ground, second and top floor relative to the middle one.
All [E] or [N] except where marked; the SPb row is the starting point. Storeys and front × depth are [D] in the rows `empire` A, `wooden`, `eclectic`, `art_nouveau`
tenement (all housing of 1898–1917), `constructivism`, `stalinist` pre and post, `luzhkov`, `contemporary`, and [E] in the others.

| row | years | storeys today | front × depth, median | f | g / b / t | plinth | axis pitch | window w × h | cornice h × p | roof |
|---|---|---|---|---|---|---|---|---|---|---|
| `classicism` | 1760–1811 | 2–3 | 30–45 × 13–16 | 3.6–4.4 | .9 / 1.15 / .7 | .5–1.0 | 2.6–3.2 | 1.1–1.3 × 2.0–2.4 | .6 × .7 + frieze .5 | hipped 18–25° |
| `empire` A mansion | 1812–40 | 1 + mezzanine | 17–26 × 14–24 | 4.6–5.4 | — | **1.0–2.5** [V] | **2.35–2.6** [C] | 1.05 × 2.3 [V] | .5 × .6 | hipped 18–22° |
| `empire` B town house | 1812–45 | 2–3 | 20–35 × 12–14 | 3.4–4.0 | .95 / 1.1 / .7 | .3–.7 | 2.5–3.0 | 1.0–1.15 × 1.9–2.2, ground 1.0 × 1.6 | .5 × .6 | hipped or gabled to street 20–25° |
| `wooden` | any | S 2 (11 of 21) and 1; T, M 1 (60–66 %) | 16–21 × 10–13 | 3.0–3.6 | 1 / 1 / .85 | .3–.6 brick | 2.0–2.6 | .85–1.0 × 1.5–1.8 | boards .3 × .5 | hipped 25–30°, gabled 30–35° |
| `eclectic` | 1841–97 | 4: 36 %, 3: 32, 5: 19 (housing); 2–3 (other) | 37 × 18 | 3.6–4.1 | 1.05 / 1.1 / .95 | .4–.8 | 2.3–2.8 | 1.05–1.25 × 1.9–2.3 | .8 × .6 | hipped 42 %, gabled 23, flat 8 |
| `brick_style` | 1870–1914 | 2–4 | 30–60 × 14–18 | 3.6–4.6 | 1 / 1 / 1 | .5–.9 | 2.6–3.2 | 1.1–1.3 × 2.0–2.4, segment head | brick .7 × .3 | 20–28° |
| `neo_russian` | 1875–1914 | 2–4 | 20–45 × 14–20 | 3.6–4.4 | 1.05 / 1.1 / 1 | .5–.9 | 2.4–3.2 | .9–1.2 × 1.7–2.1, arched or keel head | brick/tile .8 × .4 | 35–60°, tents, barrels |
| `art_nouveau` tenement | 1898–1914 | 6: 26 %, 5: 26, 4: 24, 7: 9 | 35.5 × 19.5 | 3.5–4.0 | 1.15 / 1.0 / .95 | .6–1.2 | 2.6–3.4 irregular | 1.3–2.6 × 2.0–2.4, tripartite | eaves .2 × .9 or wavy parapet | 20–30° + attic gables |
| `art_nouveau` mansion | 1898–1912 | 2 | 20–28 × 16–22 | 3.8–4.6 | 1 / 1.1 / — | .6–1.0 | free | 1.2–3.0 × 2.0–3.0 | eaves 1.0–1.4 on brackets | 15–25° |
| `neoclassical_revival` | 1909–17 | 5–8 | 30–45 × 18–22 | 3.4–3.9 | 1.2 / 1.0 / .9 | .8–1.2 | 2.6–3.2 | 1.3–1.6 × 2.0–2.3 | .8 × .9 | 20° behind parapet |
| `constructivism` | 1925–32 | S 5: 38, 6: 24, 4: 14, 7: 12; T 5: 54, 6: 22 | S 44 × 21.5; T 60 × 25 with wings; bar depth 11–13 [N] | 3.1–3.4 | 1 / 1 / 1 | .3–.7 | 2.8–3.4 | 1.4–2.2 × 1.5–1.7 | slab .12 × .25 | **T: 172 hipped, 47 flat, 6 gabled** |
| `stalinist` pre | 1933–41 | 5–10: 7 (24), 8 (17) S; 5–8 T | S 64 × 22, T 79 × 22 | 3.4–3.7 | 1.3 / 1.0 / 1.0 | .7–1.2 | 3.0–3.6 | 1.4–1.7 × 1.9–2.2 | 1.0 × 1.1 | hipped 20–25° |
| `stalinist` post | 1945–57 | 7–10 on avenues, 5 behind | T 56 × 19, M 53 × 18 | 3.3–3.6 | 1.35 / 1.0 / 1.0 | .8–1.2 | 3.0–3.5 | 1.4–1.6 × 1.8–2.1 | .9 × 1.0 + parapet balustrade | hipped 20–25° |
| `stalinist` low | 1945–57 | 2–3 | 25–40 × 12–14 [E] | 3.2–3.4 | 1 / — / 1 | .4–.6 | 2.8–3.4 | 1.2–1.4 × 1.6–1.8 | .4 × .5 | **hipped 30–35°**, dormers |
| `stalinist` late | 1955–62 | 5 (4, 8, 9) | by series, §4 | 3.0–3.3 | 1.1 / 1 / 1 | .6–.9 | 2.8–3.4 | 1.4–1.8 × 1.6–1.7 | slab or brick .3 × .5 | hipped 20–25° |
| `luzhkov` centre | 1992–2010 | 6, 7, 5, 8, 4 | 43 × 25 | 3.3–3.6 | 1.3 / 1.0 / 1.0 | .5–1.0 | 3.0–4.0 | 1.4–2.2 × 1.8–2.1 | .4–.7 | flat + mansard 60–70°, turrets |
| `contemporary` | 2011– | S 6–9; T/M 14–25 | 50 × 22 | 3.0–3.3 | 1.4 / 1 / 1 | .2–.6 | 3.0–4.0 | 1.2–2.2 × 1.8–2.4 | parapet .9–1.2 | flat |

Roof share for all houses that have the tag [D]: S hipped 40 %, flat 31, gabled 21, single slope 3 · T flat 50, hipped 29,
gabled 15 · M flat 60, hipped 17, gabled 14, single slope 5.

### 3.1 Decoration programme

Reuse SPb §3.1. Moscow weights: columned portico `empire` .35 (A) and .08 (B); pilaster portico .20; pediment .45 / .15;
relief wreath or garland panel above windows `empire` .55; board or plaster rustication of the main floor .7; keystone fan
of white radiating blocks above windows .6 [V:HRA fig. 77–80]. Eclectic: architrave .5, sandrik .3, band .2; pilasters .12;
rusticated ground .55; balconies .15 (Petersburg .3): Moscow old houses have fewer balconies [E]. Bays: `art_nouveau`
.45, `neoclassical_revival` .35, one or two per front, from the second floor to the last but one.

### 3.2 `empire` — the Moscow mansion

The one house type that Petersburg does not have, and the strongest sign of the old lanes (Пречистенка, Остоженка, Арбат,
Поварская). Built after the fire of 1812 to approved model fronts; Osip Bove led the facade department [S:MM1].
Fewer than twenty **wooden** ones remain [S:MM1]; more are stone, and many later houses keep the pattern.

**Kind A, the mansion.** Measured on Lopukhin's (Пречистенка 11, 1817–22), Khrushchev-Seleznyov's (Пречистенка 12, 1815) and
Steingel's (Гагаринский 15/7, 1813–17) [V:HRA fig. 77–80; dates S:HRA]:

- Near-cubic: OSM boxes 24.4 × 23.5 (Пречистенка 11), 22.1 × 15.8 (Гагаринский 15/7) and 23.9 × 22.2 m (Остоженка 37) [D]. [S:MM1] says that a street
  front was usually no longer than 12 m; the houses that survive are twice that. Use 12–18 m for the small ones, 20–26 for the mansions.
- Lopukhin: 10 axes on 23.5 m → **pitch 2.35** [C]; windows ≈ 1.05 × 2.3; plinth 1.1; eaves ≈ 6.7 m [V ± 0.4 m].
- **Portico**: six Ionic columns over five axes, height ≈ 5.3–5.6, ⌀ ≈ 0.65, standing on a 0.6–0.9 m deep terrace on the plinth,
  entablature ≈ 1.1 with relief frieze, pediment 20–22°. It steps slightly in front of the building line [S:HRA]. Kinds: 6 columns
  .4, 4 columns .25, 8 columns .1, four columns joined by three small arches (Steingel) .1, pilasters .15 [E].
- **Mezzanine** p .5: three or five small windows (0.75 × 1.1) over the portico, own pediment, balcony with a thin
  iron railing. Height 2.6–3.0 [V].
- Plinth 1.0–1.5, on sloping streets or basements 2.3–2.5 with small barred windows 0.9 × 0.5 [V]. Painted white or grey.
- **The door is never in the middle of the street front**: it is on the side, in a porch reached through the gate [S:HRA][S:MM1]. The
  builder must not put `planEntrances` on the portico.
- Beside the house: a gate with two white pylons 3–3.5 m high and a one-storey wing on the building line, same colour.
- Wall: board or plaster imitation of ashlar, joints horizontal 0.33–0.40 m [V].

**Kind B, the ordinary Empire town house**: two storeys, ≈ 8 m to the eaves, 5–9 axes, smooth wall, thin band between floors, four pilasters
or none under a flat pediment, shop doors cut into the ground floor later, metal hipped roof seen from the street
[V:PV3343, Покровка 1991: 7 axes, cream, pediment on four pilasters, next to a 2-storey eclectic house with the gate arch in
its end axis].

**Colour**: Alexander I limited the palette to pale colours after seeing deep red and dark green houses [S~:WB]. Today's
tags for the `neoclassicism` group in S: yellow 173, beige 51, pink 23, light green 21, light grey 21, light blue 17, light yellow
17, orange 17 [D]. Weights: `MY1` .30, `MY2` .20, `W3` .13, `MY3` .08, `R1` .08, `G1` .07, `N1` .07, `B1` .05, `MO1` .02. Relief always white `D1`.

**A neighbour shows**: one of {column count, mezzanine, pediment, relief} differs; colours never repeat next door; every third
house is kind B.

### 3.3 `wooden` and half-stone houses

Tagged: 21 in S, 52 in T, 173 in M (24 of them churches, 29 kiosks and shops) [D]: a rarity, so each one is a small
event. Boxes 16–21 × 10–13 m; tags brown 78, yellow and light yellow 16, then green, light grey, blue [D].

- **Log or board house**: horizontal boards 0.14–0.18, corner boards, carved white surrounds (наличники) with a shaped top,
  shutters rarely, brick base 0.4, roof boarding overhang 0.5.
- **Empire wooden mansion**: kind A of §3.2 with bare boards imitating rustication (Поливанов, Денежный 9/6, 1822–29,
  six Doric columns, five-window mezzanine [S:HRA]); OSM has its material `wood`.
- **Half-stone house** (полукаменный): ground floor brick painted white or ochre, arched or straight windows; upper floor boards.
  Two storeys, 5–7 axes. [N]. Not separately tagged; use it for `wooden` + 2 storeys, p .4.
- Colours: brown `#7b5a3f` .4, ochre-yellow `MY2` .2, green `#6f8c74` .15, blue-grey `#8fa3ad` .15, white trims `D1` always.

### 3.4 `eclectic` — the trading street of 2–4 storeys

SPb §3.5 with these changes: **shorter** (median 37 m for housing, 25.6 m for all low S houses; quartiles 18 / 26 / 37 m,
depth 9 / 14 / 20 m [D, 3 646 houses of 1–3 storeys]), lower, more even ornament, plain plaster instead of terrazzite. The ground floor
is a row of shops with windows cut down to the pavement (Покровка, Маросейка, Пятницкая, Сретенка, Мясницкая). Gate arch
2.8–3.2 wide at one **end** axis, not in the middle [V:PV3343, PV88136]. A flat metal canopy or old iron canopy on brackets over the
gate. Drainpipes between houses, same colour as the wall or galvanised. Attic wall or small curved gable in the centre p .25.
Colours: `MY2` .16, `W3` .16, `MY1` .12, `MO1` .06, `R1` .07, `R2` .05, `G1` .06, `N1` .08, `B1` .05, `W2` .07, `R3` .05, `MR1` .03, `N3` .04.

### 3.5 `neo_russian`

Red brick or red-white brick, white stone detail, dense small ornament: kokoshnik arches, paired arched windows with a hanging
pendant (гирька), flask-shaped half-columns, tiles (изразцы) in square recesses (ширинки), tent and barrel roofs,
patterned metal crest [N]. The Savvinskoe podvorye (Тверская 6 с6, 1907) in the yard is the great tenement example [S:MM2]. Mostly
known addresses: museum, trading rows, small mansions; expect 60–150 generated houses. Colours: brick `#9b4a38`, white `D1`, glazed inserts
green `#4f7f5d`, blue `#3f6b93`, yellow `#d9a441`. Roof scales green `#54705c` or grey.

### 3.6 `art_nouveau` — Moscow kit

Do not use the Northern Modern kit (granite plinth, rough plaster, owls). Moscow kit [N], sizes from D:

- **Glazed brick** (кабанчик, 0.12 × 0.065 or 0.25 × 0.065) over whole fronts or between the bays: cream `#e6dcc0` .35, white `#ece9df` .2, sand
  `#d3bd92` .2, pale green `#b8c7a4` .15, grey-blue `#a9b6bd` .1. New material needed: `MAT_GLAZED` (tile of `MAT_TILE`, roughness .25).
- **Majolica panel** below the eaves or over the top windows, 0.8–1.4 high, irises, sea, night sky: `#5d7fa3`, `#7f9c74`, `#c98f5a`.
- Windows of three widths in one front, lower panes large, upper part finely divided; horseshoe or basket-arch opening on the entrance.
- Bays with rounded corners; corner towers with a flat dome or spire at crossings; wavy parapet; metal eaves on long brackets.
- Balcony railings: whiplash iron. Doors: brown wood with curved glass.
- Yard side: plain white or beige glazed or painted brick, large stair windows.
- Mansions: 2 storeys, asymmetrical, one tall stair window, deep eaves, garden and iron fence with stone posts.

Rich tenements from 1898; the peak was 1911–15, with 195 houses [S~: from a search answer, page not identified]. Addresses with years in [S:MM2].

### 3.7 `neoclassical_revival`

SPb §3.8, but lighter: cream, beige, pale grey plaster, giant half-columns over three middle floors, oval medallions, semicircular bays,
7–8 storeys (Nirnzee's 10-storey house, Большой Гнездниковский 10, 1913 [S:MM2]). Colours: `W3` .25, `N1` .18, `W2` .17, `MY1` .12, `N3` .1, `MY2` .1, `G1` .05, `R1` .03.

### 3.8 `constructivism`

40 workers' settlements of the 1920s–30s survive [S~:MOS5]: Дангауэровка 1928–32, Хавско-Шаболовский 1927–30, Усачёвка,
Дубровка, Погодинская. Two families:

- **Settlement bar**: 5 storeys (54 % in T), 11–13 m deep, 40–70 m long, stair windows in a vertical strip or small paired panes,
  corner balconies with solid parapets, plaster or bare red/silicate brick; hipped metal roof (T: 172 hipped against 47 flat [D]: the flat roof of the
  picture books is the exception). Bars at 45° or 90° around a common garden; no street wall. Ends with corner windows .35.
- **Big house, club, factory kitchen, office**: ribbon windows, glazed stairs, round windows, flat roof with a pavilion: a landmark or `housePlan:'office'`.

Colours after restoration: two-tone plaster. Tags T: yellow 12, beige 12, light grey 7, light yellow 5, white 5 [D]; the restored ones are ochre
with white or grey with red accents. Weights: `MY1` .22, `W3` .22, `N1` .16, `W1` .1, `MY2` .1, brick `#9d5a45` .1, `N3` .07, `R2` .03.

### 3.9 `stalinist`: four kinds

| `sv` | when chosen | front |
|---|---|---|
| `pre` | 1933–41, ≥ 4 storeys | severe, big-order: giant pilasters over 3–5 floors or flat vertical ribs, square windows in the top floor, sgraffito or relief panels, tall cornice with coffers. Ground floor plaster rustication or dark stone, shops 4.5–5.5 m high. Large-block houses of the late 1930s: block joints 0.5–0.6 m as a rustication grid [N]. |
| `post` | 1942–57, ≥ 4 storeys | the ensemble avenue (Кутузовский, Ленинский, Проспект Мира, Ленинградское ш.). Base of granite or artificial stone 1–2 floors; body in **light ceramic tile or yellowish brick** or plaster; corner towers with spires or belvederes, balustrade with obelisks and vases on the parapet, bays over 3–6 floors, cast stone balconies, two-storey arches. |
| `low` | 2–3 storeys, 1940s–50s | quarter of small houses built partly by prisoners of war ("немецкие") [N]: hipped roof 30–35°, dormers, plaster yellow or pink with white bands, porch with two pilasters, wooden canopy, gardens. 261 in M [D]. |
| `late` | series II-01..08, II-14, 1-410 (САКБ), СМ-6, МГ-1/2, 1956–62; any "stalinist" after 1956 | the stripped house: bare brick or block, no stucco, only a brick cornice, string courses and simple surrounds; hipped metal roof; French balconies or small slab balconies. The commonest of all four (2 574 in the MKAD [D]). |

Sourced frame [S:WST]: ceilings ≥ 3.0, walls 2.5 bricks (0.65), ground floor often taller for shops, lift above 5 storeys, loggias
rare, hipped or multi-slope roof of slate or sheet iron, late ones without stucco and often unplastered.

Windows: `glz` three-leaf 1.5–1.7 wide in living rooms, two-leaf 1.1–1.3 in kitchens. Balconies .25 of the fronts' axes in vertical groups, tile or stucco under
the slab. Arches: §7.3. Roof: grey sheet, hatch dormers, parapet with iron rail.

Colours. Tags T: beige 29, yellow 20, light yellow 10, orange 4; M: beige 25, beige + brown 25, yellow 14, beige + white 12 [D].
The city's names for the Kutuzovsky repaint: "пастельный песок", "серое льняное волокно" [S~:MOS4]; 73 houses in beige, cream and vanilla
tones were repainted since 2015 [S~:MOS]. Weights: `W3` .30, `MY1` .16, `Y8` .13, `MY2` .10, `W2` .10, `N3` .07, `R1` .05, `MO1` .04, `N1` .05; tile body `#d8c7a3` for `post`
with p .4; base `#a89f90`, `#8d8a84`, `#7a5b50` (red granite). Low: `MY2` .35, `R1` .15, `MY1` .2, `G1` .1, `MO1` .1, `W3` .1.

### 3.10 `luzhkov` (1992–2010)

Second half of the 1990s to the 2000s: new buildings with little towers, balusters, imitation materials, quotes from Art Nouveau,
Stalin Empire and high-tech; Наутилус on Lubyanka, Новинский пассаж, "Патриарх", the Egg House on Машкова [S:WLU].

- **Centre** (219 dated in S [D]; 6–8 storeys, 43 × 25 m): beige or yellow plaster, or light brick; corner turret under a cone,
  tent or glass lantern p .45; round or trapezoid bays p .5; blue-green or bronze tinted glass strips; thin applied cornices of foam; arched top
  windows; mansard storey in brown or green metal; granite tile base; plastic windows without proper surrounds. Colour tags: beige, yellow first [D].
  Weights: `W3` .3, `MY1` .2, `MO1` .1, `N1` .1, brick `#c69a74` .1, `R1` .1, `G1` .05, `W1` .05. Glass `#5f8f95`, `#7b6a52`.
- **Outer individual blocks**: red or yellow brick monolith towers of 17–25 storeys with stepped tops, glazed bays, green or blue cone roofs [N]. All housing of M of these years: 17 storeys 28 %, 14: 16, 22: 10; median box 61 × 26 m [D].
- **Panel products of the period**: §4.

### 3.11 `contemporary`

- **Centre**: 6–9 storeys, limestone or clinker front, tall narrow windows 1.0–1.4 × 2.4–2.7, dark frames, no visible AC, French
  balconies with glass, ground floor 4.2–4.8 with shops.
- **Estate towers of T and M** (17–25 storeys, up to 33 [D]): monolith; ventilated cassette, porcelain stone or concrete brick tile; ground floor 3.6–4.5 all
  glass and flush with the pavement; windows in a shifted chequer; AC baskets in one column per flat; colour split by vertical "houses" within one
  block: white, graphite, brick red, ochre, sand.
- **PIK panels** (2015–; 9–33 storeys [S:W-PIK][D]): ground floor 3.1–4.2 m glazed retail, no balconies [S:W-PIK]; flat tile panels, window groups in colour fields.
- **Renovation blocks** (2018–): monolithic or modern panel, individual designs, ventilated fronts, glazed balconies and
  loggias, entrances at ground level without steps [S:MOS3]. 9–20 storeys, two to four sections 25–30 m long in a U round a yard [E]; ground
  floor 3.6 glazed; two or three tones per block (light grey + terracotta; white + graphite; sand + brown); dark ground floor.

## 4. Series houses (1955–today)

19 192 of the 24 616 apartment houses of M, 1 260 of 3 149 in T and 145 of 1 675 in S have a known series [D]. This is the great
advantage over Petersburg: **do not guess with `seriesOf(footprint)`; bake the family** (§12).

### 4.1 How a series front is built

1. `n = max(1, round(L / S))` sections, S from the table; actual section L/n. Entrances: one per section on the entrance side
   (the extract holds 69 451 `entrance=staircase` nodes: use them first [D]).
2. Each section is a fixed list of wall steps. The panel is one step wide and one storey high: **joints on every step line and every floor line**.
   Known steps: 1-510, 1-511, 1-515: 2.60 and 3.20 [S:W-1510]; II-49: 2.7, 3.3 and 6 [S:W-II49]; 1605: 2.65 and 3.4 [S:W-1605]; II-18/12 and И-209А: 6 [S:W-II18][S:W-I209];
   К-7: 3.20, storey 2.85 [S:W-K7]; П-46: six steps per section [S:VK46]. Fits [C]: 1-515/5: 4 × 3.2 + 2 × 2.6 = 18.0; II-49: 2 × 3.3 + 5 × 2.7 = 20.1; 1605: 6 × 3.4 + 2.65 = 23.05;
   П-46: 4 × 3.6 + 2 × 3.0 = 20.4; П-44: 5 × 3.6 + 2 × 3.0 = 24.0 (7 steps [S:W-P44K]). The order of steps inside a section is [E]: mirror it about the stair.
3. Storey height = ceiling + 0.16–0.22: 2.70 for 1-510/511/515/II-18 (2.48–2.50), 2.75 for II-49 (2.50–2.64), **2.80** for the 2.64 ceilings (П-44, П-3, П-30, П-46, 1605), 2.90 for П-44Т (2.70–2.75), 3.0 for И-155 (2.8) [C].
   Check: height tags give 2.8 per storey for II-49 and 3.0–3.06 for П-44 with attic and plinth [D].
4. The stair column: small windows at half-storey level (0.9 × 0.6 to 1.2 × 0.6), one per floor (1-515/9) or two (1-515/5) [V]. The lift and stair have no
   window in П-44 [N]; the entrance side shows a blank strip.
5. Windows [N, catalogue sizes]: height 1.46; width 0.87 / 1.17 / 1.32 (kitchen, bedroom), 1.47 / 1.77 / 2.07 (living). Sill 0.85–0.9 above floor; with balcony door 0.7 wider.
6. Ends: blank, except 1-510 (two balconies per floor on the end [S:W-1510][V]), 1-515/5 (two window columns [V]), II-18/12 (balcony column [V]), 1605/12 (two full loggia columns [V]), П-30 (loggias [S:W-P30]).
7. Roof: parapet 0.6–0.9, technical attic floor 1.8–2.2 with a row of slits every 3 m [V:1-515-9], lift boxes 4 × 6 × 3 m above every stair, silver ventilation caps ⌀ 0.8 [V], cables between roofs [V].
8. Balconies are glazed by owners: 50–70 % on 1960s–70s houses, every glazing different; developer glazing uniform on П-44Т, П-46М, П-55М, КОПЭ-М, И-155.

### 4.2 Table of families

n inside the MKAD [S, T, M]; years = 10th–90th percentile; L in m for the usual section counts; S = section length; D = depth of **straight** houses. n, years, storeys, L, D are [D]; S is [C]
(E for `sm6`, `ii68`, `p55`, `kope`, `i155`, `i700`, `111m`, `pik`); `f` [C]. From 1975 on many houses are bent or stepped, so the bounding box is much deeper than D (median box of П-44 20.5 m, КОПЭ 29.5): cut the footprint into
arms by its own edges, never use the box.

| family (`sr`) | n [S,T,M] | years | storeys | L by sections | S | D | f | class | roof [D] |
|---|---|---|---|---|---|---|---|---|---|
| `mg1` МГ-1/2 | 99 | 1955–58 | 4–5 | 19 cube | 19 | 18.3 | 3.0 | stalinist late | pyramid |
| `ii01` II-01..08 | 388 [30,60,298] | 1956–61 | 5 (8, 9) | 51 | 17 | 13.7 | 3.2 | stalinist late | hipped |
| `1-410` САКБ | 826 [10,70,746] | 1956–59 | 5 | 49–66, T and П plans 43 | 16–22 | 17–18 | 3.2 | stalinist late | hipped |
| `ii14` | 779 [8,75,696] | 1958–61 | 5 (4, 6) | 36 / 54 / 70.5 | 18 | 13.1 | 3.0 | stalinist late | hipped |
| `sm6` СМ-6 | 343 [11,70,262] | 1957–61 | 8 (9) | 85–90 / 112 | 28 | 14.3 | 3.1 | stalinist late | hipped |
| `1-511` | 1 967 [7,126,1834] | 1960–66 | 5 | 34.5 / 53.3 / 72.3 | 18 | 13.1 | 2.70 | khrushchev, brick | hipped 351, gabled 258, flat 79 |
| `1-510` | 974 [0,42,932] | 1959–65 | 5 | 53 / 72 | 18 | 13.0 | 2.70 | khrushchev, block | gabled 228, hipped 68 |
| `1-515-5` | 1 294 [5,27,1262] | 1961–67 | 5 | 53 / 72.5 / 90.4 | 18.1 | 13.0 | 2.70 | khrushchev, panel | gabled 383, flat 28 |
| `ii28`, `1-447` | 188 + 325 | 1958–63 | 5 | 34 / 53 / 72; 66 | 18 | 13 | 2.70 | khrushchev, brick | hipped |
| `ii18` | 2 586 [29,205,2352] | 1962–70 | 12 (61 %), 9 (35 %) | tower 28.8 (12), 27.4 (9); angled 36 × 28, 44 × 29, 52 × 36 | 28.8 | 14.6 | 2.70 | khrushchev, block | flat |
| `ii29` | 922 [14,192,716] | 1961–72 | 9 (77 %), 8 | 55 / 74.7 / 94 / 112; tower 31.3 × 16.3 | 18.7 | 13.0 | 2.70 | khrushchev, brick | flat |
| `ii49` | 1 315 [2,12,1301] | 1967–77 | 9 | 82 / 122 / 162 / 203 / 242 / 281 | **20.0** | 12.6 | 2.75 | soviet_modernism | flat |
| `1-515-9` | 733 [0,18,715] | 1969–78 | 9 | 86 / 129 / 172 | **21.5** | 12.8 | 2.75 | soviet_modernism | flat |
| `ii57` | 339 | 1967–74 | 12, 9 (nearly equal) | 67 / 112 / 158 | 22.5 | 12.3 | 2.75 | soviet_modernism | flat |
| `1605` | 431 | 1968–81 | 12 (72 %), 9 | 46 / 92 / 187; 9 fl. 88, 208 | **23** | 11.9 | 2.80 | soviet_modernism | flat |
| `i209` И-209А | 770 [2,44,724] | 1970–75 | 14 | tower | 28.8 | 15.6 | 2.80 | soviet_modernism | flat |
| `ii67`, `vulykh` | 357 [6,43,308] | 1969–80 | 14 (64 %), 12 | tower | 34.5 | 18.2 | 2.85 | soviet_modernism, brick | flat |
| `ii68` | 1 079 [0,83,996] | 1974–89 | 16 (70 %), 12 | tower 34.5 × 15.5; 66 × 24.5; 84.5 × 14.1 | 28–34 | 15 | 2.75 | soviet_modernism | flat |
| `1mg601` | 150 | 1966–73 | 16 | 19 / 43 / 66 | 21.5 | 14 | 2.85 | soviet_modernism | flat |
| `p43` | 261 | 1976–82 | 16 | tower | 37.5 | 23.3 | 2.80 | soviet_modernism | flat |
| `i522` | 90 | 1978–89 | 16 | 47 / 85–91 | 47 | 17.4 | 2.85 | soviet_modernism | flat |
| `p47` | 191 | 1975–85 | 12 (14) | 79–84 / 162 | 20.4 | 12.8 | 2.80 | soviet_modernism | flat |
| `p30` П-30, 31 | 379 [0,12,367] | 1977–89 | 12, 14 | 52 / 78 / 156; П-31 104 | **26** | 12.7 | 2.80 | soviet_modernism | flat |
| `p46` | 297 | 1979–92 | 12, 14 | 41 / 60 / 122 | **20.4** | 12.9 | 2.80 | soviet_modernism | flat |
| `p3` | 493 [0,13,480] | 1976–91 | 16, 17 | 52 / 78 / 104 | **26** | 14.7 | 2.80 | soviet_modernism | flat |
| `p44` | 861 [0,3,858] | 1982–98 | 17 (74 %), 16, 14 | 48 / 72 / 96; corner 74 × 48 | **24** | 13.9 | 2.80 | soviet_modernism | flat |
| `p55` | 148 | 1983–99 | 14, 12 | 52–86 | 26 | 16–20 | 2.80 | soviet_modernism | flat |
| `kope` КОПЭ, КТЖС | 439 [0,6,433] | 1986–2009 | 22 (74 %), 18, 25 | block-sections 54 × 15–30 | 27 | 20 | 2.80 | soviet_modernism to 1991, then luzhkov | flat |
| `p44t` П-44Т, К | 577 [0,23,554] | 2000–12 | 17 (65 %), 14 | 48 / 72 / 94 | **23.5** | 14.0 | 2.90 | luzhkov | **four pitched caps** (`quadruple_saltbox` 72), flat 39 |
| `p46m` | 176 | 1997–2007 | 14, 12, 9, 7 | 41 / 61 | 20.4 | 13 | 2.80 | luzhkov | flat |
| `p3m` П-3М | 214 | 1999–2009 | 17, 14, 16, 23 | 52 / 78 | 26 | 15 | 2.80 | luzhkov | flat |
| `i155` И-155 | 197 | 2003–15 | 16–25 | 25–29 / 57 / 63–68 | 29 | 18–22 | 3.0 | luzhkov | flat |
| `111m`, `gms`, `pd4` | 60 + 49 + 37 | 1999–2011, 2003–13, median 1997 | 17 (14, 16, 18); ПД-4 16, 12 | 65 / 66 / 70 | 22 [E] | 16–18 | 2.85 | luzhkov | flat, gables on 111М |
| `i700` | 28 | 1983–89 | 22 | 45 / 67 | 34 | 21 | 2.85 | soviet_modernism | flat |
| `pik` new panels | 114 | 2018–24 | 25, 33 | 44 | 22 | 21.6 | 2.95 | contemporary | flat |

### 4.3 What each one looks like

"Ends", "roof box" and windows without a mark are [N]; look at the reference photographs listed in §14 before modelling the ones marked ◻ (no photograph was opened).

| `sr` | wall | windows and balconies | colours (tags [D]) | ground, entrance, roof |
|---|---|---|---|---|
| `1-511` ◻ | white silicate brick, some brick blocks [S:W-1511] | balconies floors 2–5 in every flat [S:W-1511], pairs of 3.2 m slabs; two-leaf windows 1.3, three-leaf 1.9 | light grey + brown 59, beige + red 48 (painted balcony panels or quoins) | flat canopy over door; four-sloped slate or iron roof [S:W-1511] |
| `1-510` | big blocks 0.40 thick; joints: two rows per storey, lintel row and pier row, thick darker lines [V] | balconies on the **end** walls, two columns [S][V], railings of brown boards or bars | beige + white + brown, white + brown; pale ochre `#d9c08e` (V, hex E: the photograph is in winter shade) | oxblood plinth 0.9 `#7b4540` [V]; low gable roof, dark sheet |
| `1-515-5` | panel, small tile early, white or painted; joints grey smears [V] | single balconies, later paired; stair with two small windows per floor [V] | white + brown 79, white, white + red, beige, yellow + brown | yellow gas pipe above first floor, dropped round the door [V]; gable roof |
| `ii18` | block 0.40; 9-storey one: lift shaft with **glass-block strip** on the rear [S:W-II18] | two balcony columns on the long side, one on the end; from the 3rd floor, iron ladders between balconies above the 4th [S][V] | white + brown 103, white + grey 64, white + red 40 | box with dark hipped cap [V]; one door |
| `ii29` ◻ | brick 0.51 [S], yellow-pink silicate and red mix | small slab balconies in pairs, coloured fronts | orange 36, beige + red, beige + light grey | shop floor on avenues |
| `ii49` | panel, tile or white cement; wide grid of 3 m, one storey high [V] | loggia/balcony columns 1 m deep with raw grey concrete fronts; unmatched owners' glazing [V] | beige + grey, beige, white + green, pale green `#b4dfc4` | technical attic; blank ends; grilles on ground windows [V] |
| `1-515-9` | plain panels, after repair stepped colour fields (peach `#e0b487`, grey-green `#9fb0a6`, white) [V] | entrance side almost without balconies, 1.3 and 1.8 windows, stair slots; garden side loggias | beige + grey, light grey + black, beige + black | row of slits, lift boxes, silver caps [V]; arches exist [S] |
| `ii57` ◻ | white tile panel | long loggia bands | white 37, white + grey, white + brown, white + red | |
| `1605` | grey fine tile; ends two columns of glazed loggias over the full height [V] | long side flat, windows only | grey 23, white + yellow, white + orange | 12-storey: boxes over each stair [V] |
| `i209` ◻ | block tower, step 6 m, **wide loggias take the whole front** [S:W-I209] | loggia fronts are horizontal bands 5.5 m long | grey + brown, grey, grey + white, light grey + white | one door; many now insulated and clad in cassettes [S:W-I209, unsourced there] |
| `ii67`, `vulykh` ◻ | brick, frame inside; loggias with white flat fronts; open common loggia at the stair [S:W-II67][S:W-VUL] | vertical loggia columns at the corners | orange 25, beige + light grey 16, beige | crown of dark metal or brick |
| `ii68` ◻ | early dark grey and brown, from the late 1970s light blue panels [S:W-II68] | **balconies in a stair pattern**, shifting every floor ("дома-лесенки") [S] | grey 35, light grey, grey + beige | black outside stair, technical 17th floor [S] |
| `1mg601` ◻ | small square grey-white tile [S:W-MG601] | shallow loggias | grey | on thin columns or low shop base |
| `p43` ◻ | tile | fire balconies at the ends [S:W-P43]; one door for 16 floors | **light green 71**, grey + green 17 | |
| `p30` ◻ | fine tile panels 0.34 | loggias sunk in the wall, also on the ends; one side windows only [S:W-P30] | white + blue, grey + blue, white + yellow | calm, even |
| `p46`, `p47` ◻ | tile | one side entrances, the other loggias in a complex zig-zag pattern [S:VK46][S:W-P46] | white + blue 13, white + yellow 9, grey + blue; П-47 white + yellow | |
| `p3` ◻ | tile, **vertical and horizontal stripes** red-white or blue-white [S:TJP3] | rectangular balconies 2 × 1 m and slanted corner loggias; bays [S] | white + grey, brown, red, orange, blue | glazed lobby [S] |
| `p44` ◻ | tile panel 0.30 | paired loggias, half-bays; balconies on fire stair | **white-blue to 1983, white-brown from 1983, white-beige from 1988**; wooden windows to 1996, plastic from 1997 [S:W-P44] | grey stone-like ground floor; blank stair strip; flat top with boxes |
| `kope` ◻ | 1980s smooth and plain, 1990s balconies, 2000s colour and thin joints; ends and balconies untiled [S:W-KOPE] | КОПЭ-М: big half-round "sail" loggias [S] | white + brown 53, white + beige 17, brown, yellow + white | towers and wings of different height joined |
| `p44t` ◻ | tile "like brick", orange, red, yellow [S:W-P44T] | glazed loggias from floor 2 or 3, triangular bays and half-bays | **orange + white + grey 57**, orange + white 34 | ground floor "stone"; four gable caps on the top floor; dark red metal |
| `p3m`, `p46m` ◻ | tile, pastel bands | rounded balconies, bays (П-3М); canopies over top loggias, uniform glazing (П-46М) [S:W-P3M][S:W-P46M] | white + beige, white + pink, white + orange | |
| `p55` ◻ | tile | glazed loggias and bays; stairs with windows [S:W-P55] | beige + brown 14, rosy brown | corner plans |
| `i155` ◻ | thick tile panels | round bays | yellow + blue + grey, white + beige + brown | shop floor |
| `ii14`, `ii01`, `1-410`, `sm6` ◻ | light brick or block, brick cornice, string course at floor 1; САКБ and СМ-6 with projecting wings | small balconies on alternate axes; French balconies; tall windows | beige; light grey + brown, + red; beige + red, orange | granite or plaster base; hipped iron roof with dormers |

### 4.4 Colour by year when there is no colour tag

6 563 of the 24 996 housing blocks of M have `building:colour`, **4 790 of them with two or more values** ("white;brown") [D]; T 1 248 (533), S 712 (113). First value = panel, second = accent
(loggias, bands), third = base. Without a tag: 1955–62 beige/cream brick; 1959–66 white, light grey, pale ochre with brown or red balcony fronts; 1967–75 white or beige tile with
grey, green or brown; 1975–83 white + blue, grey + blue, light green; 1983–91 white + brown, white + beige, brown; 1992–99 white + beige, pink, orange; 2000–12 orange + white + grey; 2013– white, graphite, terracotta.
**After capital repair** the city paints fields: pale green + grey + white fibre-cement on a 16-storey tower of 1977, green-watercolour niches on white in 1980 [S:MOS1]; Naples yellow + beige garlic + white on
12-storey houses of 1975 [S:MOS2]. Apply a repaired skin p .35 to 1960–85 houses: joints invisible, colour fields stepping over 2–4 bays, silver parapet, new windows in the stair, baskets for AC.

### 4.5 House without a series tag

A nearest-neighbour vote over known houses by (storeys, L, D, year) names the right family of 47 in **71 %** of cases when all houses within 600 m are hidden, 75 % when they are not [D, 3 000 test houses]; without the year 65 and 70 %. The main
confusions are harmless (1-510 / 1-511 / 1-515, П-44 / П-44Т by year, 1-515/9 / II-49). So: **ship the vote as a pipeline step** and only for houses with levels ≥ 4 and a year ≥ 1955. If the house stands within 150 m of three houses of one family
with the same storeys and depth, take that family first [E].

### 4.6 Brick towers and individual houses

23 % of outer and 60 % of T apartment houses have no series [D]. What they are [N]: brick towers 12–16 storeys of the 1960s–80s (orange-yellow, pink, light brick; loggias with white fronts), Central Committee houses of light yellow brick (9–14 storeys, tall windows 1.8 × 1.6, base of dark stone, S and T),
offices and institutes 1965–85 (tape windows, white marble or concrete ribs 1.5 m apart, dark glass). Brick `#d1a878` .35, `#c98f6c` .2, `#e0cfab` .25, `#b26a4d` .15, `#8f7f73` .05.

## 5. Schools, kindergartens, garages, small things

| kind | n S / T / M [D] | typical [D] | look |
|---|---|---|---|
| school | 82 / 175 / 1 588 | S 4 storeys 52 × 23; T 4–5, 56 × 24; **M 3–5, 66 × 44 (H plan)**; МЮ 1964 5 fl. 44 × 39; 65-426 3 fl. 68 × 48; V-76 | pre-war and Stalin: red or beige brick, 4–5 storeys, five central big windows; 1960s–80s: white panel with green, brown or yellow panels, ribbon windows 2.4 × 1.8 |
| kindergarten | 43 / 129 / 1 631 | M 2 storeys (3 with new wings), 58 × 27.5; VI-44 73 × 37 | two wings and a corridor; white + blue, beige, yellow; verandas in the yard, metal fence, painted canopies |
| polyclinic | VII-40 ≈ 30, VII-42 ≈ 25 | 4–8 storeys | white or beige panel; repaired in green-grey fibre-cement |
| hospital | 40 / 248 / 673 | S/T 2–5 storeys 36–49 × 18–21, plaster yellow, beige, pink | park with several bodies |
| **metal garages** | 78 / 204 / **5 644** | rows 54 × 10.9 in M; tags: green 431, grey 380, `#3a8538` 55; material metal 818 | blocks of boxes 3 × 6 m, 2.2–2.5 high, two backs together, single slope; doors in **mixed green, brown, grey, rust**; concrete panel ГСК blocks and 56 multi-storey ones |
| "ракушки" | — | not mapped one by one | shell covers were cleared by the city in 2009–13 [N]; none in the centre, very few in M |
| service | 727 / 1 632 / 8 939 | 8.5–10.7 × 5.7–7; white + blue 680, white 530 in M | transformer substation: white silicate or plaster with **blue doors and roof edge**; the Moscow sign of a yard |
| kiosks | 18 / 46 / 316 | 4 × 3 | few; standard dark grey glass |
| detached houses | 1 / 6 / 775 | 16 × 12, 2 storeys | village enclaves within the MKAD (Терехово gone; Сокол settlement 1920s, Серебряный Бор, Захарково) |

M still has 38 188 plain `yes` houses: 25 455 without storeys, 7 894 under 60 m² [D] — sheds, technical and small service buildings, and industrial zones. Use `utility` below 60 m²; between
60 and 600 m² in `landuse=industrial|railway` → `industrial`; else 1–2 storey service house; above, ask the neighbours.

## 6. Colour

### 6.1 Moscow additions to the SPb master palette [E]

| id | hex | name | from the data |
|---|---|---|---|
| `MY1` | `#ecd9a3` | pale Moscow yellow (Empire wall, sunlit) | yellow, lightyellow, `wheat` |
| `MY2` | `#e6c479` | Moscow ochre | yellow |
| `MY3` | `#dfb060` | strong ochre | yellow, gold |
| `MO1` | `#e2b48a` | apricot | orange, coral |
| `MR1` | `#b5564a` | brick red paint (English Club) | red, maroon |
| `MG1` | `#c9d8c2` | pistachio-white | lightgreen |
| `MT1` | `#f1efe8` | factory white tile | white |
| `MT2` | `#6d92b8` | tile blue | "white;blue" |
| `MT3` | `#8e6a52` | tile brown | "white;brown" |
| `MT4` | `#d8c4a0` | tile beige | "white;beige" |
| `MT5` | `#c86f3f` | П-44Т brick orange | "orange;white;grey" |
| `MT6` | `#a9cfae` | П-43 green | lightgreen |
| `MT7` | `#cfd3d3` | tile light grey | lightgrey |
| `MT8` | `#d99a93` | pink band | "white;pink" |

The tag colour stays the first authority. `wall_paint` in `tools/vw/colors.py` maps keywords to the Petersburg paints; Moscow needs its own map: yellow → `MY2` (S: `MY1` for `empire`), beige → `W3`, lightyellow → `MY1`,
orange → `MO1` (`MT5` when the family is `p44t`), white on panels → `MT1`, white on plaster → `W1`, red → `MR1` on plaster, brick `#9b4a38` when the material is brick.
Neighbour rule: two plaster houses side by side never share an id; in S two neighbours may both be yellow (p .25) — yellow is every fifth house.

### 6.2 Roofs, plinths, joinery

Roofs, S: light grey galvanised `#b3b8ba` .42, grey `#8f9599` .36, green `#4d7460` .05, brown `#6e4b3b` .03, red-brown `#8a4636` .03, silver and other sheet `#a7adb0` .08, dark `#5a5e61` .03 [first five shares D, hex E]. T and M flat: bitumen `#4b4d4f` .5, grey gravel or membrane `#9a9c9b` .5.
Never use lawn green.
Plinths: white or pale grey `#dcd9d0` .35 on Empire and low houses [V]; grey granite tile .2; painted dark grey .2; brown `#6b4a40` .15; oxblood `#7b4540` on 5-storey houses .5 [V], grey or beige after repair .5.
Windows: S white .5, brown .4 (old fronts keep brown wooden or brown plastic), graphite .1. Panel houses: white plastic .75, old brown wood .2, blue-grey .05.
Doors to stairs of outer houses: steel, brown or grey with intercom; canopies of poly-carbonate or painted sheet.

## 7. Yards, entrances, arches, side walls

### 7.1 Three kinds of yard

| ring | plan | walls | ground |
|---|---|---|---|
| **S, old plot** | front house on the line, wings along the side borders, an outbuilding at the back; 30–60 % of the plot open [E]; passable from street to lane | painted or bare brick, semi-basement windows 0.9 × 0.6, one ladder, a few pipes; dark glazed-tile dado 1.2–1.5 m in the gate and yard of some tenements [V:PV101587, PV1318745] | asphalt, cars, two or three old limes, bench, service hut |
| **T, Stalin quarter** | perimeter with gaps, garden in the middle 40–80 m wide [E], kindergarten inside | same material as the front but no stucco; stair windows; doors in the **yard**, shops on the street | paths, lawn, playground, transformer |
| **M, free plan** | slabs and towers 30–60 m apart, no enclosure; grass 50–60 % [E] | all four sides visible: the entrance side and the loggia side differ | drive along the entrance side 5.5 m, car row, lawn strip with shrubs 3 m between wall and path |

Never build the Petersburg well-yard (4–6 storeys round 8 × 12 m) in Moscow, except in a few tenements of 1900–14.

### 7.2 Entrances

- **Old houses S**: the front door is on the street in tenements, in the yard or side in mansions. Iron or modern glass canopy.
- **Stalin**: yard side, double wooden door in a stucco frame with a small pediment, 2 steps; street entrance only in the grand ones.
- **5-storey**: one per section, door between windows of the first and half-storey, concrete canopy 2.2 × 1.2 on two posts or cantilever; bench, bin, ramp rails.
- **П-44 and later**: lobby projecting 1.5–3 m, tiled, glazed, ramp, plate with entrance and flat numbers above the door.
- OSM extract: 69 451 `staircase` and 21 286 `yes` entrance nodes [D]; bake as `seg.entrances` (already supported).

### 7.3 Arches

Passages through houses: 1 596 in S, 1 260 in T, 2 442 in M (way segments with `building_passage`), median length 13.5 m [D]. S: arch at an end axis, 2.8–3.4 × 3.2–3.8, basket or half-round vault, plaster, cobble or asphalt [V:PV101587]. Stalin: 4–6 × 6–8 m, coffers, lantern. Panel: rectangular, 3.4 wide (one step), 1–2 storeys, bare concrete, metal gate rare.
Gates: iron with a call box on a third of the S arches; most outside are open.

### 7.4 Side walls (брандмауэры)

Because heights jump, exposed side walls are **more visible than in Petersburg and tidier**: plastered or painted in the house's own colour or light grey (.55), bare red brick (.25), silicate brick (.05), large mural or advertising net (.08), a few windows cut later (.2). No rust streak galleries. Party walls: 53 % of S houses have at least one [D].
Height step between neighbours in S: |Δ| of 0–1 storey .35, 2 .25, 3 .2, ≥ 4 .2 [E; replace with the baked count].

### 7.5 What the roofs show

Low S roofs: standing-seam sheet, chimneys capped and painted, dormers with little pediments, snow guards, few dishes; tall S roofs flat with plant. Stalin: hipped, dormers, corner tower. M: §4.1.7. Five-storey apartment houses of M with a roof tag: **hipped 1 574, gabled 916, flat 153** [D]. The flat five-storey house of Petersburg is the exception here.

## 8. The present-day layer

- AC boxes: S street fronts .04 of windows (removed or hidden in baskets), yards .15; Stalin .12; panel 1960–80 .20; 1990–2010 .25; after repair in uniform white baskets [E; baskets S:MOS2].
- Owners' balcony glazing: §4.1.8. Loggia glazing on ground floors barred.
- Grilles on ground-floor windows .7 in 1955–85 houses, white or rust-brown bars [V].
- Gas pipe: yellow `#d9a92f` ⌀ 0.05–0.08 at 2.8–3.2 m above ground on 5-storey houses of 1955–68 .85 and on II-49 .6 [V: 1-510a, 1-515a, II-49b; shares E]; none on houses of 12 storeys and more [N].
- Scaffold and green netting: 1 % of S fronts. Advertising banners: almost none on S fronts since 2013 [N].
- Night: many S houses and all Stalin avenues are floodlit in warm white (`street.md` §6).

## 9. Street hierarchy

`streets.js` tier A is a hard-coded list of Petersburg names: make it a list in `city.json`. Moscow tier A: Тверская, Кутузовский проспект, Новый Арбат, Арбат, Кузнецкий Мост, Петровка, Никольская, Большая Дмитровка, Мясницкая, Маросейка, Покровка, Пятницкая,
Большая Никитская, Поварская, Пречистенка, Остоженка, Садовые, Ленинский проспект, Проспект Мира, Ленинградский проспект, бульвары. Tiers and densities are those of `street.md` §2. Modifiers: tier A fronts: clean, no AC, restored joinery, floodlight; tier C lanes: more white-brown wood windows, more
patched plinths, still painted.

## 10. Choosing the class

Order: landmark table → list with sourced date (Wikidata, Wikivoyage) → register year and series → OSM year → OSM `design:ref` → OSM `building:architecture` **only if the year does not contradict it** → vote of neighbours → prior.

1. **OSM style tags are unreliable for Moscow.** `neoclassicism` (488 in S) is put on everything with columns from 1760 to 2022 [D]; two Empire mansions of 1817–22 and 1822–29 (Пречистенка 11, Денежный 9/6) carry `art_nouveau` [D against S:HRA]. Resolve: `neoclassicism` + ≤ 3 storeys and no year → `empire` .55, `classicism` .2,
   `eclectic` .25; 4–8 storeys → `neoclassical_revival` .5, `eclectic` .3, `luzhkov` .2; `stalinist_neoclassicism` → `stalinist` (median year 1953 in M, 1945 in T, 1940 in S [D]: credible).
2. **1917 in the register is a placeholder** for "before the revolution": 163 houses in S, 70 in T, 12 in M [D]. Treat as unknown within 1800–1917.
3. Rows marked for demolition or resettled (102 + 92 + 75 [D]): drop, or show empty and fenced.
4. Year → class:

| year | class |
|---|---|
| ≤ 1739 | `petrine_baroque`; ≥ 3 storeys: `classicism` |
| 1740–62 / 1763–1811 | `baroque` / `classicism` |
| 1812–40 | `empire` (3+ storeys: B) |
| 1841–74 | `eclectic` .95, `brick_style` .05 |
| 1875–97 | `eclectic` .78, `brick_style` .12, `neo_russian` .10 |
| 1898–1904 | `art_nouveau` .45, `eclectic` .38, `neo_russian` .08, `brick_style` .07, `neoclassical_revival` .02 |
| 1905–10 | `art_nouveau` .60, `neoclassical_revival` .15, `eclectic` .15, `neo_russian` .05, `brick_style` .05 |
| 1911–17 | `neoclassical_revival` .50, `art_nouveau` .35, `eclectic` .10, `brick_style` .05 |
| 1918–33 | `constructivism` |
| 1934–41 | `stalinist` `pre` (tag "postconstructivism" too) |
| 1942–57 | `post`, or `low` when ≤ 3 storeys; series of §4.2 → `late` |
| 1955–70 | by series: `late` or `khrushchev`; none: brick, ≤ 6 storeys and `hipped` before 1960 → `late`, else `khrushchev` |
| 1967–91 | `soviet_modernism` |
| 1992–2010 | `luzhkov` (offices with flat glass: `contemporary` .3) |
| 2011– | `contemporary` |

5. **No year, S, not a shed** (5 720 houses: 2 storeys 1 533, unknown 1 314, 1: 863, 3: 849, 4: 538, 5: 277 [D]). Prior from the dated non-housing houses of the same storeys in S [D, 628 houses]:

| storeys | ≤ 1811 | 1812–40 | 1841–97 | 1898–1917 | 1918–57 | 1958–91 | 1992– |
|---|---|---|---|---|---|---|---|
| 1 | 3 % | 12 | 24 | 24 | 21 | 6 | 9 |
| 2 | 14 | 18 | 27 | 25 | 8 | 4 | 4 |
| 3 | 8 | 5 | 36 | 28 | 9 | 3 | 12 |
| 4 | 1 | 2 | 27 | 40 | 8 | 4 | 17 |
| 5 | 3 | 2 | 18 | 41 | 15 | 3 | 18 |
| 6–7 | 0 | 0 | 15 | 38 | 15 | 12 | 20 |

   Raise the `empire` weight by 2 in the lanes between Пречистенка, Арбат and Поварская and in Замоскворечье [E], lower it on the ring; a flat roof tag moves 60 % to after 1958; a hipped roof excludes it.
   Dated houses are the well-known ones, so the real old small houses are plainer: use kind B and simple `eclectic` for the undated.
6. **No year, T**: same table with old weights × .5 and Soviet × 2 outside the old suburbs. **No year, M**: 45 % of all M buildings, but mostly small `yes`: §5.

## 11. What a neighbour shows

- **S**: never two houses of the same storeys, colour and axis pitch side by side; storey jump §7.4; a gap or gate between every second pair (47 % free on both sides). Front length varies 18–37 m. Every fifth house a church, a 1990s–2000s replica or a Soviet office.
- **T**: runs of 3–8 Stalin houses of one height with corner accents; between them single 5–9 storey brick houses of the 1960s, bars at right angles to the street.
- **M**: **the same product repeats**: 3–12 identical houses stand in a group, all with one colour scheme and one entrance side; vary per house only owner glazing, repair state, plinth and door. Do not randomise the colour inside a group: seed it from (family, year, street quarter).

## 12. Data and pipeline

### 12.1 Free sources

| data | licence | reached from here | coverage of Moscow |
|---|---|---|---|
| OSM extract | ODbL | on disk | storeys 83 / 75 / 62 % of buildings by ring; `design:ref` 21 143 buildings, 1 110 spellings; `building:colour` 3 093 / 4 476 / 17 821; `start_date` 734 / 1 961 / 22 103; roof shape 3 500 / 6 060 / 24 541 [D] |
| GIS ZhKH register by «Если быть точным» (tochno.st, v20260917) | CC BY 4.0 | yes; the national file is already cached | 34 947 Moscow rows, 29 144 within the MKAD; year 34 901, series text 34 147 (half "индивидуальный"), exact point 34 614, wall 32 603; joined to houses by address 97.2 %, by point 337, lost 466 [D]. Agrees with OSM `start_date` within 2 years for 98.5 % of 22 628 [D] |
| Wikidata, heritage objects (P1435) | CC0 | yes | centre box 5 152 objects, 3 346 with a date, 390 with style, 342 with architect; whole city 8 712 / 5 714 / 687 / 480 [D] |
| Russian Wikivoyage, cultural heritage lists of Moscow | CC BY-SA 4.0 (credit and share-alike for the table we derive) | yes, HTML pages | ≈ 70 pages; sample page 132 objects with address, date text of several phases, architect [D] |
| data.mos.ru, apidata.mos.ru, dom.mos.ru, dom.gosuslugi.ru, Overpass | open data / — | **no connection from here** | not tested; the owner could fetch the data.mos.ru house register by hand, not needed |
| reformagkh.ru | — | refuses (403) | skip |

Result with OSM + register: a year for 90 / 92 / 97 % of apartment houses and a family for 9 / 40 / 78 % [D]. For all buildings only 24 / 21 / 24 %.

### 12.2 Changes to the pipeline

1. `fetch_gisgkh.py`: region filter "Москва" (`regionName`); `vwe_address.py` joined unchanged [D].
2. `vwe_style._SERIES` knows only Petersburg series and sends every `^ii-` to `soviet_modernism`. Give each city its table: §4.2. A working normaliser of the 1 110 spellings (regular expressions; note that `^П3` must not catch П-30) is `city2/work-architecture/series.py`.
3. **New building fields** in `docs/data-format.md`: `sr` (family id, short string), `sv` (`pre|post|low|late`), `c2`, `c3` (second and third tag colours). Only 1 in 3 houses needs them: +0.3 MB before compression [E].
4. `ar` enumeration: add `empire`, `wooden`, `neo_russian`, `luzhkov` at the end (indices 14–17); export `AR_BASE` and use it in every consumer without its own row.
5. `styles.js`: `STYLES` becomes `stylesFor(cityId)`: the common table plus a patch from `src/cities/msk/styles.js` (the city id is `msk`). `types.js seriesOf()` returns the baked `sr` when present.
6. Colour map per city (§6.1). Multi-value colours today lose the second value.
7. Year table, tier-A streets, corner-shop and estate defaults: from `city.json`.
8. Lists: merge Wikidata by coordinate (≤ 15 m) and address; Wikivoyage by address: the "1790s, 1820s, 1890s" texts → use the **last** phase for the front, keep the first for the card.

### 12.3 Order of work by effect on the picture

1. bake `sr`, `sv`, `c2`, entrances → 2. section and joint grid for the top 12 families (П-44, П-44Т, П-3, II-18, II-49, 1-515/5, 1-510/511, II-68, И-209А, II-29, 1605, КОПЭ = 13 700 of 20 600 houses with a series [D]) → 3. `empire` mansion and 2-storey `eclectic` for S → 4. Stalin `post` and `late` → 5. Moscow Art Nouveau material → 6. `luzhkov` → 7. the rest.

## 13. The most common mistakes

1. A level cornice line and closed wall in the lanes of S.
2. Petersburg greys, terrazzite, granite plinths, dark fronts. Moscow is light yellow, beige and white with white plinths.
3. A door in the middle of a mansion's portico.
4. Lawn-green roofs (seen in the first trial picture of the Kremlin); real greens are dull `#4d7460` and rare (5 %).
5. One generic grey panel slab for the outer city; no two-colour tile; no joint grid.
6. Flat roofs on five-storey houses: only 6 % of the tagged ones are flat; 1-510 and 1-515 are gabled, 1-511 hipped more often than gabled [D].
7. Random colour on every slab of an estate (see §11).
8. Loggias on both sides of П-46 and П-44 ends: the entrance side is quiet.
9. Panels without a technical attic, lift boxes or parapet.
10. A flat roof on constructivist settlements (T: 172 hipped, 47 flat [D]).
11. Well-yards.
12. OSM `art_nouveau` / `neoclassicism` taken at face value.
13. 1917 taken as a year.
14. Northern Modern owls and granite on Moscow Art Nouveau.
15. Decay and rust everywhere: Moscow fronts are painted every few years.
16. All windows alike: the stair window at half-storey is what makes a section readable.
17. A brown or grey Stalin avenue: it is beige, sand and cream.

## 14. What I could not find or check

- **Photographs of 18 of the 24 rows** marked ◻ in §4.3: Wikimedia Commons refused after a few files (429). File names of the wanted pictures are in `city2/work-architecture/ref/want1.txt`; fetch one per minute in a quiet hour **before modelling П-44, П-44Т, П-3, КОПЭ, И-209А, II-68**. Window sizes and the order of steps in a section are N or E until then.
- No official colour regulation of Moscow for facades was found; no source for the names of colours except the mos.ru news. All hex are E.
- The decree on pale colours was seen only in a search result; date and list of colours not found.
- Moscow Art Nouveau, neo-Russian, half-stone houses, Stalin sub-kinds and yard entrances rest on N: no measured source opened. A photograph pass on PastVu (reachable) of Поварская, Сретенка, Ленинский and Кутузовский would settle proportions in an hour.
- Height limits for tenements (storeys against street width) were not found.
- Renovation blocks: storeys, sizes and colours are E; the city's page names only the construction and entrances.
- I did not test how many of the undated S houses the Wikivoyage lists would date; the sample suggests many (132 objects on one page for one part of Замоскворечье), at most ≈ 5 100 objects for 5 100 undated houses, not all of them buildings.
- `h` per storey from height tags exists for only 2 681 buildings.
- Metal garage doors, "ракушки", side-wall treatment, AC shares: E or N.

## 15. Sources

Keys used above. Wikipedia pages are `https://ru.wikipedia.org/wiki/<name>` (CC BY-SA 4.0, only facts taken):

- W-1510 `1-510` · W-1511 `1-511` · W-1605 `1605_(серия_домов)` · W-II18 `II-18/9`, `II-18/12` · W-II49 `II-49` · W-II67 `II-67_«Смирновская»`, `II-67_«Тишинская»` · W-VUL `Башня_Вулыха` · W-II68 `II-68` · W-I209 `И-209(А)` · W-K7 `К-7_(серия_домов)` · W-MG601 `МГ-601` · W-P3, W-P3M `П-3_(серия_домов)`, `П-3М`, `П-3м-7/23` · W-P30 `П-30_(серия_домов)` · W-P43 `П-43` · W-P44, W-P44T, W-P44K `П-44`, `П-44Т`, `П-44К` · W-P46, W-P46M `П-46`, `П-46М` · W-P55 `П-55` · W-KOPE `КОПЭ`, `КОПЭ-М «Парус»` · W-I155 `И-155` · W-PIK `ПИК-1`. Full list: `city2/work-architecture/ref/links.txt`.
- WST [Сталинка](https://ru.wikipedia.org/wiki/Сталинка) · WLU [Лужковский стиль](https://ru.wikipedia.org/wiki/Лужковский_стиль) · WB [Joseph Bové](https://en.wikipedia.org/wiki/Joseph_Bov%C3%A9) (search result only)
- TJ49 [t-j.ru, II-49](https://t-j.ru/ii-49-plan) · TJP3 [t-j.ru, П-3](https://t-j.ru/p-3-plan) · VK46 [П-46 и П-47](https://m.vk.ru/@soviet_housing-p46-i-p47)
- HRA [Архитектура Москвы, History of Russian Art vol. 14, pp. 80–135](https://hra.sias.ru/upload/hra/hra_t14_pp_80-135_architektura_moskvi.pdf), figures 77–82 (photographs looked at, not shipped)
- MM1 [Деревянный ампирный особняк](https://moskvichmag.ru/moskovskij-dom/moskovskij-dom-derevyannyj-ampirnyj-osobnyak/) · MM2 [Доходные дома Москвы](https://moskvichmag.ru/gorod/dohodnye-doma-moskvy/)
- MOS1 [mos.ru 147543073](https://www.mos.ru/news/item/147543073/) · MOS2 [mos.ru 163356073](https://mos.ru/news/item/163356073/) · MOS3 [mos.ru renovation](https://www.mos.ru/renovation/) · MOS4 [mos.ru 171502073](https://mos.ru/news/item/171502073/), MOS, MOS5 mos.ru news and RBC [6971f3039a7947cc4b7a10dc](https://realty.rbc.ru/news/6971f3039a7947cc4b7a10dc): search results only
- V photographs: Commons `1-510a`, `1-515a`, `1-515-9`, `1605`, `II-18-12`, `II-49b` (names in `ref/imgs.txt`); PastVu [3343](https://pastvu.com/p/3343) Покровка 1991, [88136](https://pastvu.com/p/88136) 1970, [101587](https://pastvu.com/p/101587) yard Чистопрудный 13, 1985, [1318745](https://pastvu.com/p/1318745) 1992
- Data: OpenStreetMap contributors (ODbL); [tochno.st GIS ZhKH](https://tochno.st/gisgkh) (CC BY 4.0); [Wikidata](https://query.wikidata.org) (CC0); [ru.wikivoyage](https://ru.wikivoyage.org/wiki/Культурное_наследие_России/Москва) (CC BY-SA 4.0)
- Counting scripts: `city2/work-architecture/*.py` (`st*.py`, `cls.py`, `party.py`, `pas.py`, `series.py`, `join.py`)
