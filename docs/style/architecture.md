# Architecture of ordinary buildings — Saint Petersburg

Generator specification for street fronts, courtyards, roofs and colours of the great majority of buildings: the
ones that are not landmarks. Written for the facade generator (`src/world/…`) and for the style classifier in the
pipeline.
Area: 59.90–59.98 N, 30.23–30.425 E (the `spb` bbox, about 10.9 × 8.9 km).

**Contents.** §1 what makes the city look like itself · §2 the Petersburg house (stack, axes, element
catalogue, arches, doors, shops, roofs, materials) · §3 the fourteen styles · §4 Soviet housing series · §5 colour ·
§6 the courtyard side and firewalls · §7 the present-day layer · §8 street hierarchy · §9 choosing a style when the
year is unknown · §10 what varies between neighbours · §11 sources · §12 per-cell data · §13 the most common mistakes.

## 0. How to read this document

**Provenance marks.** Every number carries one of these:

| mark | meaning |
|---|---|
| **[S]** | sourced from a publication read for this document (list in §11; the key after the mark names it, e.g. [S:WD]) |
| **[D]** | computed on 2026-12-14 from the project's own caches: `.cache/enrich/spb/gisgkh.json` (7 723 apartment houses with a construction year inside the bbox, housing-registry data) and `.cache/enrich/spb/osm_buildings.json` (25 192 OSM buildings). Scripts were throw-away; numbers are reproducible from those files |
| **[E]** | my own estimate from general knowledge of the city; not verified against a measured drawing. Treat as a sensible default with ±15 % freedom |

A table header marked [E] applies to the whole table unless a cell says otherwise.

**Units.** Metres. Old Russian units appear in regulations: 1 sazhen = 2.1336 m, 1 arshin = 0.7112 m.

**Inputs the generator has** (`docs/data-format.md`): footprint `p`, height `h` (top of roof), roof height `rh`
(walls end at `h − rh`), levels `lv` (= number of window rows), roof shape `rs`, optional colour `c`, roof colour
`rc`, material `m`, year `yr`, `ar`, `era`, building type `k`, and per-edge wall flags `wf`:
`2` STREET (decorated front), `1` PARTY (blind firewall, visible only above the neighbour), `4` PASSAGE,
unflagged = courtyard. Plus the style class from this vocabulary:

`petrine_baroque`, `baroque`, `classicism`, `eclectic`, `brick_style`, `art_nouveau`, `neoclassical_revival`,
`constructivism`, `stalinist`, `khrushchev`, `soviet_modernism`, `contemporary`, `industrial`, `utility`.

**Randomness.** Every probability below is to be sampled with `core/rng.js` seeded from the building id.
"p = 0.6" means 60 % of buildings of that class. Ranges are uniform unless stated.

**How common each style is** (apartment houses with a known year in the bbox, n = 7 569 after dropping
street-level geocodes) [D]:

| period (year built) | share | style classes living in that period |
|---|---|---|
| ≤ 1765 | 0.4 % | `petrine_baroque`, `baroque` (almost all later refaced) |
| 1766–1835 | 7.6 % | `classicism` |
| 1836–1897 | 32.7 % | `eclectic` (≈ 90 %), `brick_style` |
| 1898–1917 | 34.1 % | `art_nouveau`, late `eclectic`, `neoclassical_revival`, `brick_style` |
| 1918–1932 | 1.2 % | `constructivism` |
| 1933–1956 | 5.7 % | `stalinist` |
| 1957–1970 | 9.5 % | `khrushchev` |
| 1971–1991 | 2.0 % | `soviet_modernism` |
| 1992– | 6.8 % | `contemporary` |

Three quarters of the housing stock is pre-1918, and two thirds was built in the eighty years 1836–1917. If the
generator does `eclectic` and `art_nouveau` well, the city is mostly done. (The 8 % of records dated exactly
"1917" are a registry placeholder for "pre-revolutionary"; they were redistributed over the three pre-1918 rows.)

---

## 1. What makes this city look like itself

Fourteen invariants. A generated street that breaks any of the first eight will not read as Petersburg.

1. **A continuous wall of houses.** Buildings stand on the property line ("red line") and touch their neighbours
   on both sides through blind party walls (брандмауэры). No gaps, no front gardens, no setbacks. [S:WD][S:DP21]
   The street is a corridor; the block is a solid with holes (courtyards) in it.
2. **One cornice height, many houses.** From 1844 civil buildings could not exceed the cornice of the Winter
   Palace: 11 sazhens = 23.47 m [S:DP21][S:FH]. (Fact-checked against two further accounts of the rules of
   6/18 November 1844: the figure and the link to the palace cornice hold; the same rules also said that a new
   house may not be taller than the street or lane it stands on is wide, and not lower than 5.5 arshins ≈ 4 m.
   The end date stays disputed: 1905 or the revolution.) Result: cornices sit between 14 and 23.5 m, almost never higher,
   and the skyline is a flat line broken only by church domes, spires and (after 1900) corner turrets.
   Houses are 3–6 storeys: 4 is the mode before 1898, 5 after [D §9.4].
3. **Flat, painted plaster — not stone, not bare brick.** Walls are brick, rendered with lime plaster and painted
   in matte mineral colours [S:WD][S:DP26]. Relief is shallow (3–25 cm). Stone is confined to the plinth, portals
   and a minority of 1900s facades; unrendered brick to the "brick style", factories and courtyards' firewalls.
4. **Two-colour facades.** A coloured wall plane with lighter (usually white or cream) relief: surrounds, cornices,
   belts, pilasters. The colour is pastel and greyed: ochres and yellows first, then pinks, grey-greens, greys,
   pale blues [S:DP20][S:1817]. Saturated primaries do not exist.
5. **Horizontal layering.** Granite/limestone plinth → rusticated ground floor → belt course → main floors with a
   richer second floor (бельэтаж) → frieze and projecting cornice. Every floor is marked by a belt or sill line.
6. **Vertical window rhythm.** Tall windows (about 1 : 1.8), piers about as wide as the windows, equal axis
   spacing along the whole front, windows aligned in strict vertical axes.
7. **Low, invisible metal roofs.** Standing-seam steel at 15–30°, galvanised grey or painted red-brown; from a
   narrow street you do not see them at all, from above they are a grey-and-rust patchwork with hundreds of
   chimneys and the stepped lines of firewalls. [D: `roof:colour` in OSM is "silver" 72 times, next is black 11]
8. **A carriage arch into the courtyard** in most fronts, and behind it a completely different world: plain
   yellow walls without decoration, irregular windows, back stairs, drainpipes, asphalt (§6). [S:WD]
9. **Drainpipes on the street facade.** External galvanised downpipes at every party line and every 12–20 m,
   kinked around each cornice and belt course, discharging onto the pavement.
10. **Chamfered or rounded corners** at crossroads, often crowned after 1880 with a dome, tent or turret.
11. **Bay windows and balconies but no loggias, no glazed balconies** on historic fronts (bay windows only from
    the 1870s; they start at the second floor) [S:DP21].
12. **Semi-basements.** The ground floor sits 0.5–1.2 m above the pavement on a stone plinth with small basement
    windows in it; shops and bars are often entered by steps *down* from the pavement.
13. **Neighbours never match.** Each plot was built by a different owner in a different decade: floor lines,
    cornice heights, colours and decoration change at every party line (§10).
14. **Soviet districts are the opposite**: free-standing slabs in greenery, no continuous front, flat or simple
    hipped roofs, no courtyards-wells. They ring the centre (Okhta, Gavan, Polyustrovo) [D §9].

---

## 2. The Petersburg house: rules shared by all pre-1917 street fronts

Applies to `petrine_baroque`, `baroque`, `classicism`, `eclectic`, `brick_style`, `art_nouveau`,
`neoclassical_revival`; `stalinist` reuses most of it. Style sections (§3) override individual numbers.

### 2.1 Vertical stack

Bottom to top on a STREET edge. Heights are for one building; "proj." is projection in front of the wall plane.

| # | zone | height | proj. | notes |
|---|---|---|---|---|
| 1 | plinth (цоколь) | 0.5–1.2 (0.8 typical) [E] | 0.05–0.10 | stone slabs or dark-painted render; basement windows 0.8–1.0 w × 0.4–0.6 h in 60 % of axes, sometimes with a light-well and iron grille |
| 2 | ground floor | 3.6–4.6 floor-to-floor [E] | rustication relief 0.02–0.04 | door, carriage arch, shop windows; ends with belt A |
| 3 | belt A (тяга, пояс) | 0.20–0.35 | 0.08–0.15 | separates ground floor from main floors; shop sign band sits just below it |
| 4 | second floor = бельэтаж | 3.8–4.8 | — | tallest windows, richest surrounds, the balconies. Most prestigious floor through most of the 19th c. [S:WD] |
| 5 | middle floors | 3.4–4.2 each | — | surrounds simplify upward; optional sill belt (0.10–0.15 high, proj. 0.06–0.10) at each floor |
| 6 | top floor | 0.85–0.95 × middle | — | simplest surrounds, often arched or paired windows; in classicism a low mezzanine floor with square windows |
| 7 | frieze | 0.4–0.9 | 0–0.03 | plain, panelled, or with brackets / garlands / small attic windows |
| 8 | crown cornice (венчающий карниз) | 0.35–0.7 | 0.45–1.0 | the single most important shadow line; sheet-metal flashing on top |
| 9 | parapet / attic | 0–2.5 | — | usually only a roof-edge rail 0.6 high (thin steel, §2.5); attic wall or pediment over risalits |
| 10 | roof | `rh` | eaves 0.1–0.3 beyond cornice | §2.5 |

**Storey heights** [S:WD]: the typical apartment was 6 arshins (≈ 4.2 m) clear; the hygienic norm was 3.54 m
(5 arshins); cheap early-20th-century flats dropped to 2.8 m; luxury flats reached 5.3 m; basements 2.85 m.
Add 0.35–0.45 m of floor structure [E] to get floor-to-floor: **3.2 m (cheap) … 3.9–4.3 m (typical) … 4.7 m
(grand)**. `city.json` uses 3.9 for `historic`, which is right.

**Height solver.** Given `H = h − rh` (wall height), `lv`, and the style's ratios `g` (ground), `b` (бельэтаж),
`t` (top) relative to a middle floor `f`:

```
plinth  = clamp(style.plinth, 0.4, 1.2)
crown   = style.frieze + style.cornice          // sits ABOVE the top-floor ceiling only partly:
overrun = 0.3 * crown                           // 30 % of the crown rises above the top ceiling [E]
f       = (H - plinth - overrun) / (g + b + t + (lv - 3))      // lv >= 3
          lv == 1: f = H - plinth - overrun;   lv == 2: divide by (g + b)
floors  = [g*f, b*f, f, …, f, t*f]
if f > style.fMax:  insert a blind attic band (height = excess) above the cornice, or thicken plinth to 1.2
if f < 2.8:         keep lv (the pipeline resolved it) but drop pediments/sandriks; use flat bands only
```

Expected wall heights (plinth + floors, to top of cornice) [E, consistent with S:WD storey heights]:

| lv | classicism | eclectic | art nouveau / neoclassical | stalinist | khrushchev |
|---|---|---|---|---|---|
| 2 | 8.5–10.5 | 9–10.5 | — | 7.5–8.5 | 6.0–6.5 |
| 3 | 12–14.5 | 12.5–15 | 12.5–14.5 | 11–12.5 | 8.5–9.5 |
| 4 | 15.5–18.5 | 16–19.5 | 16–19 | 14.5–16.5 | 11.5–12.5 |
| 5 | 19–22 | 19.5–23 | 19.5–23 | 17.5–20.5 | 14.3–15.5 |
| 6 | (raised later) 22–23.5 | 22.5–23.5 | 22.5–23.5 (+ mansard) | 21–24 | — |
| 7 | — | — | 23.5 + mansard/attic floor | 24–28 | — |

Hard rule for pre-1917 classes: **cornice top ≤ 23.5 m** [S:DP21]. A 7th level is a mansard or attic storey
behind/above the cornice, not a taller wall. (Sources disagree on when the cap ended — 1905 [S:FH] or 1917
[S:DP21]; in the built city it holds until 1917.) Owners got round it with mansards, corner turrets and bay
windows [S:DP21].

### 2.2 Horizontal layout (axis solver)

```
L      = length of the STREET edge (merge collinear edges, break at corners > 20°)
a      = style.axisPitch (m), jittered per building ±8 %
N      = max(1, round((L - 2*endMargin) / a));   endMargin = 0.6–1.0 (half a pier)
a'     = (L - 2*endMargin) / N                   // actual pitch
window = style.windowW (clamped so that pier = a' - windowW >= 0.9)
```

| rule | value |
|---|---|
| axis pitch, all historic styles | 2.4–3.4 m; narrower in cheap/late houses (2.4–2.7), wider in classicism (2.9–3.4) [E] |
| window width / axis pitch | 0.40–0.48 [E]; pier ≥ 0.9 m always; pier ≈ window in classicism |
| typical front length | 15–45 m = 6–15 axes; plots are usually rectangular [S:WK]. Median OSM footprint of a pre-1918 house 630–970 m² [D] |
| symmetry | classicism: always symmetric, N odd preferred (if N even, pair the two central axes). eclectic: symmetric p = 0.75. art nouveau: symmetric p = 0.35 |
| risalit (shallow projecting bay, 0.15–0.40 m) | N ≥ 7: central risalit of 3 axes p = 0.5 (classicism 0.6); N ≥ 11: add two end risalits of 1–2 axes p = 0.5; N ≥ 15: centre 5 axes |
| long fronts (> 60 m) | split into sub-compositions of 7–13 axes, each with its own centre; never one uniform grid |
| the arch axis | one axis is replaced by the carriage arch (§2.4): at the centre in classicism (p = 0.6), off-centre in eclectic/art nouveau (p = 0.65, usually the 2nd or 3rd axis from one end) |
| the door axis | front door (парадная) takes one axis, in or beside the central risalit; a front longer than 30 m has 2 doors |
| corners | a chamfer or rounded corner of one axis (3–5 m) where two STREET edges meet at 70–110°; decorate it as the building's centre (balconies, tower) |

### 2.3 Element catalogue

IDs are for the generator; §3 gives per-style probabilities. All dimensions [E].

**Window opening**

| item | value |
|---|---|
| clear opening | 1.1–1.4 w × 2.0–2.4 h on main floors (ratio 1 : 1.7–1.9); top floor 1.1–1.3 × 1.6–1.9 |
| sill above floor | 0.75–0.90 |
| reveal depth (frame set back from wall plane) | 0.12–0.20 — walls are 0.65–0.9 m thick. **Real geometry**, it is what kills the "box" look |
| frame pattern `glz.T` | two tall casements + fixed/hinged transom at 1/4–1/3 from the top; mullion and transom bars 0.07–0.09 wide. The default for 1840–1917 |
| frame pattern `glz.grid` | 2 × 3 or 2 × 4 panes; petrine/baroque/classicism (restored buildings) |
| frame pattern `glz.fine_top` | large lower panes, upper third divided into 8–16 small panes; art nouveau |
| frame colour | historic: dark brown / oak / off-white; today ≈ 55 % white plastic, 30 % brown, 15 % other [E]. Mix per building, not per window (p = 0.2 that 10–20 % of windows differ — replaced by individual flat owners) |
| glass | dark, slightly reflective; 30 % of windows show light curtains, 5–10 % a lit interior at dusk |

**Window surrounds** (white/cream relief on the wall)

| id | description | dimensions |
|---|---|---|
| `sur.none` | bare opening with reveal only | — |
| `sur.band` | flat band frame | 0.12–0.18 wide, proj. 0.03–0.05 |
| `sur.arch` | profiled architrave (2–3 steps) | 0.15–0.22 wide, proj. 0.05–0.08 |
| `sur.eared` | architrave with "ears" at the top corners (and sometimes "earrings" below) | ears 0.08–0.12 beyond the frame [S:WP] |
| `top.sandrik` | straight cornice shelf above the window (сандрик) | width = window + 2 × 0.15–0.25; 0.15–0.25 high; proj. 0.15–0.25; sits 0.15–0.30 above the opening over a plain frieze strip; on two consoles (0.12 w × 0.30–0.45 h) p = 0.5 |
| `top.tri` | triangular pediment | base as sandrik; rise = 0.22–0.28 × base |
| `top.seg` | segmental pediment (лучковый) | rise = 0.15–0.20 × base |
| `top.broken` | broken/curved baroque pediment with cartouche | rise 0.3–0.4 × base |
| `head.round` | semicircular window head with archivolt band 0.15–0.20 | impost blocks at springing |
| `head.seg` | segmental (flat-arched) head, rise = 0.10–0.15 × width | brick style, early eclectic, courtyards |
| `key` | keystone | 0.18–0.25 bottom, 0.25–0.35 top, 0.30–0.45 high, proj. 0.05–0.10; as a mask (маскарон) p per style |
| `sill.shelf` | projecting sill | 0.08–0.12 high, proj. 0.08–0.12; two small brackets p = 0.4 |
| `apron.panel` | recessed panel under the window (филёнка) | full window width, 0.5–0.8 high, recess 0.03–0.05 |
| `apron.balusters` | blind balustrade under бельэтаж windows | 0.6–0.8 high, balusters at 0.18–0.22 spacing |

**Rustication** (ground floor, sometimes second floor, corners)

| id | description | dimensions |
|---|---|---|
| `rust.banded` | horizontal grooves only ("French", дощатый руст) | course 0.30–0.45; groove 0.03–0.05 wide, 0.02–0.03 deep |
| `rust.block` | staggered blocks (квадровый руст) | course 0.30–0.45, block 0.6–0.9 long |
| `rust.fan` | voussoirs fanning over windows and the arch, with keystone | on top of banded/block |
| `rust.rock` | rough rock-faced stone or thrown-on plaster ("шуба") | relief 0.03–0.08; granite or grey render |
| `rust.diamond` | faceted blocks | rare |
| `rust.quoins` | corner blocks alternating 0.6 / 0.35 long, 0.30–0.40 high, proj. 0.03–0.05 | at building corners and risalit edges |

**Wall articulation**

| id | description | dimensions |
|---|---|---|
| `pil.strip` | flat pilaster strip without capital (лопатка) | 0.5–0.8 wide, proj. 0.05–0.13 |
| `pil.order` | pilaster with base and capital, 1 or 2–3 storeys tall (giant order) | width = height / 9–10 (0.55–0.9); proj. 0.08–0.20 |
| `col.half` | engaged half/three-quarter columns | diameter = height / 9–10 |
| `portico` | 4–8 free columns carrying a pediment, on the rusticated ground floor | mansions and public buildings only (§3) |
| `panel.relief` | stucco relief panel between floors (garland, wreath, medallion, meander) | 0.5–0.9 high |
| `attic.wall` | solid wall above the cornice over a risalit | 1.0–2.5 high, with date/monogram/sculpture p = 0.2 |
| `attic.ped` | triangular pediment over a risalit | rise 0.20–0.25 × width; tympanum with relief or lunette window |
| `attic.gable` | curved or stepped gable (щипец) | art nouveau / neo-baroque |
| `para.balustrade` | stone balustrade on the cornice | 0.8–1.0 high, with pedestals every 2.5–3.5 m and vases p = 0.3 |
| `para.posts` | plastered posts 0.4 × 0.4 × 0.8–1.0 with iron grilles between | the commonest roof edge after 1870 |

**Crown cornice profiles**

| id | description | height × projection |
|---|---|---|
| `cor.simple` | 3–4 stepped mouldings | 0.30–0.45 × 0.30–0.50 |
| `cor.dentil` | mouldings + dentil row (зубчики, 0.08 w at 0.14 spacing) | 0.45–0.60 × 0.45–0.70 |
| `cor.modillion` | shelf on modillions (0.15 w × 0.25 deep at 0.45–0.60 spacing) + dentils | 0.55–0.80 × 0.70–1.00 |
| `cor.bracket` | shelf on tall scroll brackets (0.2 w × 0.5–0.8 h) paired over piers, frieze panels between | 0.9–1.4 incl. frieze × 0.6–0.9 |
| `cor.eaves` | wide flat roof overhang on wooden/iron brackets | 0.15–0.25 × 0.8–1.3 |
| `cor.brick` | corbelled brick courses (dentils, saw-tooth "поребрик", arcaded corbel table) | 0.5–0.9 × 0.25–0.40 |
| `cor.slab` | thin concrete slab or sheet-metal drip | 0.08–0.20 × 0.15–0.50 |

**Balconies, bay windows, corners**

| id | description | dimensions |
|---|---|---|
| `balc.iron` | stone/iron slab on 2–4 cast-iron or stucco consoles, cast- or wrought-iron railing | 0.9–1.2 deep × 1.8–3.5 wide (1 axis; long ones span 3 axes); railing 0.95–1.05 high; slab 0.12–0.18 |
| `balc.stone` | slab on heavy stone consoles with stone balusters | 1.0–1.3 deep; stalinist, neoclassical |
| `balc.juliet` | iron rail across a French window, no slab | proj. 0.15–0.3 |
| `bay.rect` / `bay.trap` / `bay.round` / `bay.tri` | bay window (эркер), rectangular / trapezoid / half-round / triangular plan | proj. 0.6–1.2; width 2.2–3.5 (one axis) or two axes; starts at 2nd or 3rd floor on consoles; 2–4 storeys tall; ends in a balcony (p = 0.4), small dome/tent (0.3) or runs into a gable (0.3) |
| `corner.chamfer` | 45° cut, one axis wide | 3–5 m |
| `corner.round` | quarter-cylinder, radius 2.5–5 | 1–3 axes on the curve |
| `corner.tower` | drum/turret rising 3–8 m above the cornice with `dome`, `tent` (4–8-sided, 60–70° pitch) or `spire` | drum diameter 3.5–6; covered in scale-pattern zinc or painted steel; finial/weathervane on top |

### 2.4 Openings at street level

**Carriage archway (проездная арка, подворотня).** The signature element. [S:WD] requires every courtyard to
connect to the street or another courtyard through a passage at least 3 m wide (1857 rule).

| parameter | value |
|---|---|
| presence | PASSAGE-flagged edges: always. Otherwise add a *closed* arch (gates shut, dark behind) on pre-1917 STREET fronts ≥ 16 m long when the building has courtyard edges: p = 0.7 [E]. Never walkable unless the pipeline carved it |
| clear width × height | 2.8–3.6 × 3.3–4.5 [E]; grand examples reach 7 m in height [S:DP25]. Occupies exactly one axis; its crown stays below belt A |
| head shape | semicircular 35 %, segmental 40 %, basket/elliptical 10 %, flat lintel 15 % (flat mostly after 1900 and in stalinist) [E] |
| surround | rusticated voussoirs with keystone (classicism, eclectic); stone portal (art nouveau, neoclassical); plain (cheap houses) |
| gates | two-leaf iron gates, 2.8–3.5 high, with or without a wicket door; forged/cast grille above a solid lower panel 0.9–1.1 high. Colour black (80 %), dark green, brown. Open (folded against the passage walls) 50 %, shut 30 %, removed 20 % [E]. Gates may carry the house number, a date or a monogram [S:SB] |
| wheel guards (колесоотбойные тумбы) | pair of granite or cast-iron stumps at the jambs, 0.91 high (three feet), 0.30 across at the foot and 0.20 at the top: type `K1` of street.md §10.3, which is the authority; presence by street tier in street.md §2.2 (A 1.0, B 0.6, C and D 0.5) |
| passage inside | plastered segmental vault or flat ceiling on steel rails; walls painted like the courtyard (yellow), often darker and stained; depth = building depth (12–16 m); asphalt floor with a central drain; a lamp; doors to stairs p = 0.3; bell-pull recess for the janitor beside the arch [S:SB] |
| above the arch | the reserved place for the house-number plate; bay window or balcony over the arch p = 0.3 |

**Front door (парадная).**

| parameter | value |
|---|---|
| opening | 1.4–1.8 w × 2.8–3.6 h including a glazed transom (фрамуга) of 0.6–0.9; transoms sometimes keep stained glass or carving [S:SB] |
| leaf | double wooden doors, panelled, upper panels glazed with iron grilles; colours dark brown, dark green, oxblood, black. Today: p = 0.55 replaced by a grey/brown steel door with intercom panel; original leaves survive by chance [S:SB] |
| portal | classicism: plain with sandrik or small pediment on consoles. eclectic: pilasters/herms + pediment. art nouveau: carved granite or sandstone portal, asymmetric. p of atlantes/caryatids at the door: eclectic 0.04, art nouveau 0.03 |
| canopy ("зонтик") | iron-and-glass canopy on scroll brackets, 1.8–3.0 wide, proj. 1.0–1.6: eclectic p = 0.15, art nouveau 0.25, others 0.05. Often only the side brackets survive [S:SB] |
| steps | 1–3 granite steps (0.15 rise) up from the pavement, inside the door recess; boot scraper beside the door p = 0.05 [S:SB] |

**Shopfronts.** Ground floors were let to shops, restaurants and workshops from the start [S:WD].

| parameter | value |
|---|---|
| presence | on avenues and trading streets 80–100 % of ground-floor axes; ordinary streets 30–50 %; quiet residential streets and embankments 0–20 % [E]. Drive it from POIs near the edge when available |
| display window | the ordinary axis window widened to 1.8–2.6 and deepened to a 0.4–0.7 sill, height 2.4–3.0; after 1880 two axes may merge into one plate-glass opening 3.5–5 m wide on cast-iron posts |
| shop door | glazed, 0.9–1.2 w, inside one axis, 1–3 steps up — **or 3–6 steps down** to a semi-basement shop with a railed light-well (приямок) 1.0–1.5 deep × 2–3 long in the pavement: p = 0.2 of shop units [E] |
| sign band | 0.5–0.8 high strip between the display-window head and belt A; individual letters or a narrow board. No signs above belt A except brackets |
| roll shutters | pre-1917 roll shutters existed [S:SB]; today plain steel roller boxes above 20 % of shop windows |
| awnings | fabric awnings over 10 % of cafés in summer |

**Reserved zones** (leave undecorated; other documents fill them): house-number plate — on the corner pier and/or
beside the arch, bottom edge at 3.0–4.2 m (street.md §3.5; it rests on belt A when belt A lies in that range);
street-name plate — on corner buildings at the same height; sign band as above; memorial plaques — on piers of
the ground floor, centre at 2.4–3.2 m (street.md §5.1); flag holders — pairs at 3–3.5 m beside doors and arches.

### 2.5 Roofscape

The pipeline resolves `rs` and `rh`; this is what goes on top of them. All [E] unless marked.

| item | rule |
|---|---|
| covering | standing-seam sheet steel (фальцевая кровля). Seams run down the slope every 0.55–0.70 m (draw as a normal-map/stripe texture, relief 0.025); horizontal lap joints every 1.4–2.0 m, staggered. Tar felt only on flat Soviet roofs [D: OSM `roof:material` metal 234, tar_paper 79] |
| pitch | 15–30° on ordinary houses. Suggested `rh` when unknown: `0.5 × bodyDepth × tan(22°)`, clamp 1.5–4.5 m (body depth 12–16 m on the street, 6–9 m for courtyard wings) |
| shape | [D] of tagged pre-1918 houses 94 % pitched (gabled 63 %, hipped 23 %, side-hipped 7 %); a row house between two firewalls is simply a two-slope roof running parallel to the street, **its gable ends are the firewalls** — do not hip the roof at a PARTY edge |
| colour | §5.4: galvanised grey dominates; painted red-brown and green are the traditional alternatives |
| eaves | the roof sheet ends in a small built-in gutter (настенный жёлоб) 0.2–0.4 behind the cornice edge that leads diagonally to the downpipe funnels — visible from above as slanted ridges on the lowest metre of the slope |
| roof-edge rail | thin steel rail 0.6 high on posts every 1.2–1.5 m along every STREET eave; always present on roofs steeper than 12° (snow clearing) |
| dormers (слуховые окна) | small: 0.8–1.2 wide, 0.7–1.0 high, front triangular (60 %) or semicircular (40 %), set 1/4–1/3 up the slope, one per 6–10 m of eave on both slopes; louvred or glazed |
| chimneys | stove heating means many: one stack per 4–6 m of building length, along the ridge and against the firewalls. Stack 0.5–0.8 × 0.9–2.5 in plan, 0.8–2.0 above the roof surface, plastered brick (grey/ochre/bare red), flat cap or row of clay/metal pots. Luxury flats had tiled stoves in every room [S:WD] |
| ventilation shafts | post-1930s: plastered boxes 0.6 × 0.9 × 1.0 with sheet-metal hoods |
| firewall crest | every PARTY wall rises 0.3–0.6 above the roof plane as a 0.4–0.6 thick parapet following the slope, capped with sheet metal. Between two houses of different height the taller one's blind wall is exposed (§6.4) |
| mansards | 1900–1917 originals: steep lower slope (60–70°) clad in metal scales or sheet, with stuccoed dormer windows aligned to the axes below. 2000s additions: grey sheet metal with plastic roof windows — common on 15 % of central houses, ugly but real |
| turrets and domes | §2.3 `corner.tower`; zinc-grey, dark grey or green-patina |
| antennas, cables | 1–3 mast aerials per roof, sagging cables between chimneys, small satellite dishes on courtyard slopes |
| access | a steel ladder and a walkway board along the ridge on 30 % of roofs |

**Drainpipes** (водосточные трубы) on STREET and courtyard walls:

| parameter | value |
|---|---|
| diameter | 0.14–0.22 (use 0.16 on courtyard walls, 0.20 on street fronts) |
| position | at both ends of every front, 0.3–0.6 from the party line (so pipes mark the plot boundaries); then every 12–20 m; on both sides of a chamfered corner; never across a window or the centre of a risalit |
| top | conical funnel (воронка) 0.35–0.45 wide, 0.4 high, just under the cornice, fed by a short sloping branch through the cornice |
| route | vertical, 0.10–0.15 off the wall on clamps every 1.5–2 m; a double elbow (S-bend) around the crown cornice and around every belt course that projects more than 0.08 |
| bottom | angled outlet (отмёт) 0.2–0.4 above the pavement, pointing to the street; stains and in winter an ice cone below it |
| colour | bare galvanised grey 55 %, painted the wall colour 30 %, brown/dark 15 % |

### 2.6 Materials and how they look

| material | where | look for the shader |
|---|---|---|
| lime-plaster, painted | 85–90 % of pre-1917 street fronts; all courtyards | matte, roughness 0.9; low-frequency blotchy value noise ±6 % from uneven repainting; darker dirt band under every cornice/sill (rain shadow) and lighter rain-wash streaks below sills; damp, darker and flaking zone 0–1.5 m above the plinth and beside drainpipes; hairline cracks; on 10–15 % of houses patches of missing render exposing red brick |
| terrazzite / "stone" plaster | 1905–1917 and 1930s–50s facades | grey-beige, unpainted, sparkling stone chips, no blotches, sharper arrises; textures "под шубу" (thrown-on, relief 3–8 mm) and combed [S:DP26] |
| natural stone | plinths, portals, some whole facades 1898–1915 | see below |
| facing brick | `brick_style`, factories, some `art_nouveau` | uniform small bricks 0.25 × 0.065 with 10 mm joints; running/cross bond; darker headers in patterns |
| glazed brick tile ("кабанчик") | art nouveau and late eclectic wall planes, bands, courtyard walls of rich houses | 0.12 × 0.06 glossy tiles, cream / green / brown / blue; reflective (roughness 0.25) |
| majolica, mosaic | friezes and gable panels of a few art nouveau houses | saturated turquoise/blue/gold accents [S:AN] |
| sheet zinc / painted steel | cornice flashings, window-sill aprons (every sill has a metal drip 0.03 thick projecting 0.05), bay-window roofs, turrets | |
| cast and wrought iron | balcony railings, gates, canopies, grilles | black or very dark green, semi-matte |
| wood | doors, window frames | painted, weathered |

Stone used in the city (colours are [E] hex for albedo):

| stone | colour | use and period |
|---|---|---|
| Putilov limestone slab (путиловская плита) | grey with a yellow-green cast `#8f8d82`, bedded, pitted | plinths and steps from the early 18th c. [S:ENC]; the default plinth before c. 1850 |
| pink rapakivi granite (Vyborg) | pink-brown with grey ovoids `#a8938b` | embankments, plinths, columns from the 1760s [S:ENC]; plinths of richer houses all century |
| grey Serdobol granite | cool dark grey `#7b7c7f` | plinths, portals, atlantes; 1840s–1910s |
| red Gangut (Hanko) granite | red-brown `#8e5a4f` | art nouveau facing and portals [S:AN] |
| rough-hewn grey/pink Finnish granite | `#8d8884`, rock-faced | Northern Modern plinths and ground floors [S:WN] |
| soapstone (горшечный камень) | soft grey-green `#8a9088`, carved | Northern Modern portals, reliefs, bay-window trims |
| Radom / Estonian sandstone, dolomite | warm grey-beige `#b9ae9a` | whole facades of banks and a few rich houses 1880–1915 |

### 2.7 What must be geometry, what can be texture

Street-level budget is about 4 M triangles and 600 draw calls for everything, so spend in this order.

| priority | element | representation |
|---|---|---|
| 1 | crown cornice projection (≥ 0.45) and its shadow | extruded profile, 4–8 quads per metre of run |
| 2 | window reveals (0.12–0.20 deep) with frame and dark glass | inset quad per window; frame bars in texture |
| 3 | plinth step, belt A, sill belts | extruded strips (2–4 quads per run) |
| 4 | balconies, bay windows, corner towers, risalits, attic walls, chimneys, firewall crests, dormers | real geometry (instanced where possible) |
| 5 | arch opening and door recess (0.3–0.6 deep) | real geometry |
| 6 | pediments/sandriks over windows, pilasters, consoles | low boxes/prisms at near LOD; baked into normal + albedo at mid LOD |
| 7 | rustication grooves, surround mouldings, brick, stucco ornament, seams of the roof | texture / normal map only |
| 8 | drainpipes | instanced 8-sided tubes at near LOD, a dark line in texture beyond 80 m |

At far LOD keep three things: wall colour, the white horizontal stripes of cornice and belts, the roof colour.

### 2.8 Wear: what a century leaves on an ordinary front

Rules of 2026-12-27, settled against photographs (`src/world/facade/wear.js`, `material.js`, `plan.js` `wearShares`).
**[P]** = read off a photograph looked at for this section and never shipped: street-level photographs of 2017–2023
from KartaView (a tram street by Kolomenskaya and Marata, a street of Kolomna by the Griboedov canal, the Griboedov
embankment) and press photographs of fontanka.ru (a tired art nouveau front at 8 m, 2021-07-02; four yards, "Петербург
в деталях", 2022-10-12). Fourteen photographs in all: enough to set the order of things, not a survey. Everything else
is [E]. Landmark models and the fronts of §4.1 of `landmarks.md` are outside these rules.

**What the photographs show that the generator did not** (biggest first): a front is never one tone at 25 m (soot in
zones, washed paths in it); every sill and ledge of a normal or tired front leaves a wash 1–1.5 m long [P]; yard walls
are greyer than their paint and streaked under every sill [P]; ground floors carry repairs in another tone, and
notices on the piers and at the pipes [P]; plaster falls to the brick at the foot and beside drainpipes [P].

**1. How well a front is kept** (replaces the shares of §5.6 and the condition column of §8). `cond` 0 fresh, 0.5
normal, 1 tired, drawn once per house from its id; the best street the house stands on decides:

| the house stands on | fresh | normal | tired | |
|---|---|---|---|---|
| a parade street (tier A of the city module: Nevsky, the palace embankments); a palace, museum, theatre or church anywhere | .60 | .40 | 0 | [E]: kept freshly painted |
| the embankment of a small river or canal | .35 | .50 | .15 | [E] |
| a busy street that is no parade street (`k` primary … tertiary, pedestrian) | .30 | .45 | .25 | [P]: on two photographs of the tram street about half of the fronts are visibly sooted and streaked |
| an ordinary street (residential, unclassified, living street) | .20 | .50 | .30 | [E] |
| a lane or no street at all | .12 | .46 | .42 | [E] |
| `khrushchev`, wherever it stands | .10 | .50 | .40 | as before |
| **the yard side of any house** (own draw, §6.2) | .10 | .40 | .50 | [E]; a yard is never better kept than its front: the fresh tenth takes half of the front's `cond`, the normal four tenths at least 0.5 |

How faded the *paint* is (saturation +5 % / 0 / −20 %, §5.6) is no longer tied to `cond`: it comes from the same number
with fixed shares .25 / .50 / .25 at every level of detail. The far level knows no streets, and a house must not
change colour when it comes near; dirt is the business of `cond` alone.

**2. Soot and rain on the whole front** (all levels but the far one). A field `s` 0..1 over the wall: zones about 6 m
wide and 10 m high the rain does not reach, mottling of 1.6 × 2.3 m, and in the dirty zones vertical runs 0.6 m wide
(0.17 m near by). The paint is multiplied by `1 − 2A(s − 0.30)` and loses up to half its saturation where `s` is high.
The mean of `s` is 0.30 (0.303 far, 0.296 near, counted on 400 000 points), so **the mean colour of a wall is its
paint at every distance**; most of a wall is a little lighter than the mean (median `s` 0.22) and a tenth of it much
darker. Strength `A` = 0.06 + 0.20 cond + 0.08 cond² (+0.08 in a yard; ×0.6 on floodlit parade fronts; ×0.7 on
terrazzite, concrete and rock-faced plaster; ×0.6 on facing brick): fresh 0.06, normal 0.18, tired 0.34. A tired front
then runs from 1.15 where washed to 0.73 under soot, a ratio of 1.5–1.6; on the photograph of the tram street the
washed and the sooted plaster of one front differ by about 1.5 : 1 [P].

**3. Washes under sills and ledges** (relief level; seen to 0.07–0.19 m per pixel, about 45–120 m on a screen 1280
wide; beyond that they are part of the soot).

| where | rule | |
|---|---|---|
| under every sill | a wash with a decay length of 0.45–1.3 m (to 1.9 m in a yard), its own for every window; two darker tongues from the ends of the sill; it carries on across the line of the floor onto the wall over the window below | length [P] 1–1.5 m in the yards and on the tram street |
| old zinc sills | 8 % + 14 % cond + 10 % in a yard of the washes are rust-brown, on normal and tired walls only | [E] |
| under the crown cornice, belt A and the blind attic band | a band of soot 0.05–0.8 m deep that the rain never reaches, and tongues where the ledge drips | [P] seen on every tired front; depth [E] |
| beside a window | a tongue from each end of the sill of the window beside it | [E] |
| strength | 0.30 + 0.75 cond + 0.20 in a yard, at most 0.85, towards 0.42 of the paint | [E], set by eye against the yard photographs |

**4. Repairs, losses, papers** (level of detail 2 only).

| thing | rule | seen to |
|---|---|---|
| a stretch of new render | cells of 6.3 × 4.9 m; one holds a repair with p = 0.42 w − 0.10, w = `cond` (in a yard at least 0.75): none on a fresh front, 11 % of cells on a normal one, 22–32 % on a tired one and in most yards. 1.0–4.0 m wide, 0.7–2.9 m high; left as bare cement .40, painted lighter .30, painted greyer .30; half cut square, half following the damage | 0.12–0.30 m per pixel |
| roller rectangles over old tags, to 2.6 m | per 3.3 m of wall p = 0.02 + 0.14 cond + 0.30 in a yard; never on a floodlit parade front (were in yards and on tired fronts only) | near |
| render fallen to the undercoat and the brick | on 45 % of tired street fronts (was 25 %) and on 15 % + 55 % cond of yard walls; low on the wall and in a few damp zones | 0.05–0.14 m per pixel; the single bricks to 0.05 |
| papers glued on the piers of a ground floor | a pier at least 0.45 m wide: on a street front off the parade streets p = 0.26 cond − 0.03 (normal 10 %, tired 23 %), in a yard 16 %. Two to four sheets A4 or A5 between 1.05 and 2.0 m, white .68, pink .14, yellow .18; 40 % are torn remains with the paler square of the glue; rows of grey for the print, tear-off strips at the foot of a third; no words | 0.012–0.035 m per pixel (8–22 m) |

All four [E] in their numbers; that they exist at these places is [P].

**5. The foot of the wall.** Damp darkening 10 % + 14 % cond fading out at 1.6 m (was 10 % + 10 % cond). In rain the
foot is wet in tongues to 0.5–1.8 m (30 % darker). Under snow the slush of the pavement dries on it grey-brown to
0.5–1.7 m and the salt blooms pale along the lowest 0.2–0.9 m. All [E].

**6. Yard paint.** The courtyard ochre and the painted firewalls keep 68 % of the saturation of their palette entry
(was 80 %): sunlit ochre yard walls on three photographs have HSV saturation 0.34–0.41 [P], `C1` has 0.56.

**7. Cost.** No geometry, no texture, no sampler: the marks are drawn by the wall shader from the wear cells
`emit.js` already wrote (new bits: 32 a street pier for notices; the pieces over a window carry the sill above them).
Setting «детализация фасадов» 0 draws none of it, 1 the soot, the washes and the foot, 2 everything. The wall is now
shaded once per pixel for all surface kinds (it was three copies of the same code, and with the wear added to each the
software renderer of the picture tools took 2.5 times longer per frame).

**Not done yet:** nets under crumbling balconies (§7, 3 %), drip stains under air conditioners, stickers on the
drainpipes of street fronts (the pipes belong to the roof system), more soot on the side that faces the traffic, a
printed false front on scaffolding. For a look at one grade on every house: `material.defines.FAC_COND_TEST = '1.0'`
on the building material (`'2.0'` also pastes notices on every pier).

---

## 3. Style specifications

### 3.0 Master parameter table

Floor heights are floor-to-floor. `g`, `b`, `t` are the solver ratios of §2.1 (ground, бельэтаж, top relative to
a middle floor). [E] throughout except where a cell is marked; level counts are [D] (share of apartment houses of
that period by number of levels, today — older houses have been raised by 1–2 floors since).

| style | years | levels today [D] | middle floor f (m) | g / b / t | plinth | axis pitch | window w × h (main floors) | cornice id, h × proj. | roof |
|---|---|---|---|---|---|---|---|---|---|
| `petrine_baroque` | 1703–1730s | 1–2 (+ high basement) | 3.6–4.2 | 1.0 / 1.1 / 1.0 | 0.9–1.8 | 2.6–3.0 | 1.0–1.2 × 1.7–2.0 | `cor.simple` 0.3 × 0.35 | hipped with break, 45–55° lower slope [S:WP] |
| `baroque` | 1740s–1760s | 2–4 | 4.0–4.8 | 1.0 / 1.2 / 0.9 | 0.6–1.0 | 2.8–3.4 | 1.2–1.4 × 2.3–2.8 | `cor.modillion`, broken over pilasters, 0.7 × 0.8 | hipped 25–35° |
| `classicism` | 1760s–1830s | 3: 24 %, 4: 41 %, 5: 20 % | 3.6–4.2 | 1.0 / 1.2 / 0.75 | 0.6–0.9 | 2.9–3.4 | 1.15–1.35 × 2.2–2.5 | `cor.dentil` / `cor.modillion` 0.6 × 0.8 + frieze 0.6 | 15–25° |
| `eclectic` | 1830s–1890s | 3: 15 %, 4: 45 %, 5: 29 % | 3.7–4.2 | 1.05 / 1.1 / 0.95 | 0.6–1.0 | 2.5–3.0 | 1.1–1.35 × 2.0–2.4 | `cor.bracket` 1.1 × 0.7 | 20–30° |
| `brick_style` | 1870s–1910s | 2–5 | 3.5–4.0 (civic 4.2–4.8) | 1.0 / 1.0 / 1.0 | 0.6–1.0 | 2.5–3.0 | 1.1–1.3 × 1.9–2.2, `head.seg` | `cor.brick` 0.7 × 0.3 | 20–30° |
| `art_nouveau` | 1898–1914 | 4: 21 %, 5: 39 %, 6: 23 %, 7: 5 % | 3.5–4.0 | 1.15 / 1.0 / 0.95 | 0.8–1.5 | 2.4–3.2, irregular | 1.2–2.4 × 1.9–2.3 | `cor.eaves` 0.2 × 1.0 or parapet | 25–35°; turrets/mansards 60–70° |
| `neoclassical_revival` | 1905–1917 | 5–7 | 3.6–4.1 | 1.15 / 1.05 / 0.9 | 0.8–1.2 | 2.6–3.2 | 1.2–1.5 × 2.0–2.4 | `cor.modillion` 0.8 × 0.9 + frieze 0.8 | 20–30° |
| `constructivism` | 1925–1934 | 4: 35 %, 5: 47 % | 3.1–3.4 | 1.0 / 1.0 / 1.0 | 0.3–0.6 | 2.8–3.4 | 1.3–1.8 × 1.5–1.8 | `cor.slab` 0.12 × 0.25 | flat behind parapet or hipped 20° [D: flat 21 %] |
| `stalinist` | 1933–1956 | 3: 15 %, 4: 12 %, 5: 52 %, 6: 12 % | 3.3–3.6 (ceilings ≥ 3.0 [S:WS]) | 1.25 / 1.0 / 1.0 | 0.6–1.0 | 2.9–3.5 | 1.3–1.6 × 1.9–2.2 | `cor.modillion` 0.9 × 1.0 | hipped 22–28° [D: 96 % pitched] |
| `khrushchev` | 1957–1970 | 5: 70 %, 9: 9 %, 12: 3 % | 2.7–2.8 (ceiling 2.5 [S:WH]) | 1.0 / 1.0 / 1.0 | 0.6–1.2 (raised ground floor [S:WH]) | 2.6 and 3.2 [S:WH] | 1.2–1.5 × 1.4–1.5; triple 1.9–2.1 × 1.4–1.5 | `cor.slab` 0.2 × 0.4 | flat 43 %, hipped/gabled 20–25° 57 % [D] |
| `soviet_modernism` | 1965–1991 | 5–16; 8–9: 23 %, 13+: 24 % | 2.8 (public 3.3–4.2) | 1.0–1.5 / 1.0 / 1.0 | 0.6–1.2 | 3.0–3.6 | 1.5–2.4 × 1.5 | parapet 0.4–0.8 | flat [D: 82 %] |
| `contemporary` | 1992– | 5–13, median 7 | 3.0–3.3 (office 3.6–4.2) | 1.4 / 1.0 / 1.0 | 0.3–0.9 | 3.0–4.5; curtain wall 1.2–1.5 | 1.2–2.0 × 1.7–2.4 | parapet 0.5–1.2 | flat [D: 81 %] |
| `industrial` | 1840s–1990s | 1–5 | 4.5–6.0 | — | 0.4–0.8 | 4.0–6.0 | 1.8–2.6 × 2.5–3.6 | `cor.brick` or `cor.slab` | gabled 20–30°, saw-tooth, flat |
| `utility` | any | 1 | 2.4–3.5 | — | 0–0.3 | — | — | `cor.slab` | flat / single slope 5–10° |

### 3.1 Decoration programme by floor

Probability of each window treatment on a STREET front. "2" is the бельэтаж; "mid" = floors 3 … lv−1;
"top" = floor lv (when lv ≥ 4). Rows sum to 1. [E]

| style | floor | `sur.none` | `sur.band` | `sur.arch` | + `top.sandrik` | + `top.tri` / `top.seg` | `head.round` | + `key` on any |
|---|---|---|---|---|---|---|---|---|
| `petrine_baroque` | all | 0 | 0.3 | 0.7 (`sur.eared`) | 0 | 0 | 0 | 0.4 |
| `baroque` | 2 | 0 | 0 | 0.2 (`sur.eared`) | 0.1 | 0.6 (`top.seg`/`top.broken`) | 0.1 | 0.7 |
| `baroque` | other | 0 | 0.2 | 0.6 (`sur.eared`) | 0.1 | 0.1 | 0 | 0.5 |
| `classicism` | 1 (ground) | 0.5 | 0.2 | 0 | 0 | 0 | 0.3 (arched recess) | 0.6 (`rust.fan`) |
| `classicism` | 2 | 0.15 | 0.1 | 0.15 | 0.35 | 0.25 (on the central 1–5 axes or alternating) | 0 | 0.1 |
| `classicism` | mid | 0.5 | 0.3 | 0.15 | 0.05 | 0 | 0 | 0.05 |
| `classicism` | top | 0.7 | 0.3 | 0 | 0 | 0 | 0 | 0 |
| `eclectic` | 1 (ground) | 0.2 | 0.3 | 0.2 | 0 | 0 | 0.3 | 0.7 |
| `eclectic` | 2 | 0 | 0 | 0.15 | 0.30 | 0.45 | 0.10 | 0.5 |
| `eclectic` | mid | 0 | 0.1 | 0.35 | 0.40 | 0.10 | 0.05 | 0.4 |
| `eclectic` | top | 0 | 0.3 | 0.4 | 0.1 | 0 | 0.2 | 0.3 |
| `art_nouveau` | 2 | 0.2 | 0.3 | 0.3 (curved, asymmetric) | 0.05 | 0 | 0.15 | 0.25 (masks) |
| `art_nouveau` | mid | 0.4 | 0.4 | 0.15 | 0 | 0 | 0.05 | 0.1 |
| `art_nouveau` | top | 0.3 | 0.3 | 0.1 | 0 | 0 | 0.3 (also three-centred, keyhole, paired) | 0.1 |
| `neoclassical_revival` | 2 | 0.1 | 0.1 | 0.3 | 0.3 | 0.2 | 0 | 0.3 |
| `neoclassical_revival` | mid/top | 0.5 | 0.3 | 0.15 | 0.05 | 0 | 0 (top: 0.2) | 0.1 |
| `brick_style` | all | 0 | 0.4 (brick, contrasting colour) | 0 | 0.2 (brick "brow") | 0 | 0.1 | 0.3 (stone/brick key) |
| `constructivism` | all | 1.0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `stalinist` | 2–3 | 0.2 | 0.3 | 0.3 | 0.15 | 0.05 | 0 | 0.15 |
| `stalinist` | mid/top | 0.5 | 0.4 | 0.1 | 0 | 0 | 0 (top: 0.15) | 0.05 |
| `khrushchev`, `soviet_modernism`, `contemporary`, `industrial`, `utility` | all | 1.0 | 0 | 0 | 0 | 0 | 0 | 0 |

One treatment is chosen **per floor per building** (not per window), then the central risalit / corner axes get
the next richer treatment. Under-window `apron.panel` p: classicism 0.3 (floor 2), eclectic 0.6 (floors 2–3,
`apron.balusters` 0.2 on floor 2), neoclassical 0.4, stalinist 0.3.

### 3.2 `petrine_baroque` (1703–1730s)

Where: almost nothing ordinary survives unaltered [D: 3 dated houses]. Real examples to imitate: Menshikov
Palace, Kikin Hall, the Twelve Collegia, Kunstkamera [S:WP]. Use for buildings dated ≤ 1740 on Universitetskaya
and Petrovskaya embankments and in the Peter and Paul Fortress.

| aspect | rule |
|---|---|
| volume | 1–2 storeys on a high basement, long and low, body 10–14 m deep; central risalit of 3 axes with a small curved or triangular gable p = 0.6 |
| wall | flat; two-colour scheme: red-terracotta (imitation brick) or ochre with white relief [S:WP]. Order rendered only as `pil.strip` and flat pilasters with simplified capitals every 1–3 axes; no columns [S:WP]; corners rusticated (`rust.quoins`) [S:WP] |
| windows | small, `glz.grid` with fine panes [S:WP] (pane ≈ 0.20–0.25); white `sur.eared` surrounds, sometimes with keystone [S:WP]; no pediments |
| roof | steep hipped roof "with a break" and lucarnes [S:WP]: lower slope 45–55°, upper 20–30°; today metal (originally tinned iron painted grey, or tile [S:WP]) — for this class generate `rh` = 0.45 × body depth if the pipeline gave less than 3 m |
| entrance | central door up a porch of 5–10 steps (high basement); plain portal with a small fronton |
| no | rustication of the whole ground floor, balconies, bay windows, sandriks, shops |

### 3.3 `baroque` (Elizabethan, 1740s–1760s)

Where: [D] 29 dated houses, all in the Admiralty core and eastern Vasilievsky; most were re-faced as classicist or
eclectic, so only use it when `yr`/`ar` says so.

| aspect | rule |
|---|---|
| volume | 2–3 storeys (4 today), strongly modelled: central and end risalits 0.4–0.8 m deep |
| wall | saturated-for-Petersburg colour (azure, turquoise-green, yellow, pink) with white relief; blue and green were the period's signature [S:SO] |
| order | pilasters or three-quarter columns bunched in pairs at risalits, 2 storeys tall, on a rusticated (`rust.banded`) ground floor; cornice breaks forward over each pilaster (раскреповка) |
| windows | tall, `head.seg` or `head.round` on the бельэтаж; heavy `sur.eared` surrounds with `top.seg` / `top.broken`, cartouches, shells, lion or cherub masks p = 0.5 on бельэтаж; every floor differs |
| crown | `cor.modillion` + `para.balustrade` with vases or a curved gable over the centre p = 0.5 |
| balconies | one `balc.iron` with a curved (bombé) railing over the door p = 0.5 |

### 3.4 `classicism` (1760s–1830s, including Empire)

Where [D]: 8 % of houses overall; 34–44 % in the Admiralty core between the Neva and the Fontanka, 35 % around
Sennaya and in Kolomna, 44 % on the Kutuzov embankment strip, 9–10 % on eastern Vasilievsky; ≈ 0 % north of the
Neva otherwise. Model facades approved by the state (1809–1812 albums) made these houses deliberately uniform
[S:MF].

| aspect | rule |
|---|---|
| volume | 3 storeys when built, 4–5 today; calm box; central risalit ≤ 0.3 m; strictly symmetric |
| ground floor | `rust.banded` p = 0.7 (else smooth); windows in arched recesses p = 0.3; `rust.fan` voussoirs over openings |
| бельэтаж | tallest windows; `top.sandrik` on all axes, or `top.tri` on the central 1, 3 or 5 axes with sandriks elsewhere, or alternating tri/seg (p = 0.15) |
| upper floors | plain openings or `sur.band`; the top floor is a low mezzanine with nearly square windows (1.15 × 1.2–1.4) p = 0.5 |
| belts | belt A always; one sill belt under the бельэтаж p = 0.6; no belts above |
| centre | N ≥ 7: p = 0.35 a pilaster portico — 4 or 6 `pil.order` (Ionic 40 %, Doric/Tuscan 35 %, Corinthian 25 %) through floors 2–3 standing on the rusticated ground floor, carrying `attic.ped`; p = 0.08 real half-columns; free-standing `portico` only on mansions/public buildings. Otherwise `attic.wall` with a relief panel p = 0.2 |
| ornament (Empire, 1800–1830s) | sparse and flat: wreaths, garlands, meander friezes, lion masks on keystones, `panel.relief` between floors 2 and 3 p = 0.3 |
| early classicism (1760s–1790s), p = 0.25 of the class | instead of rustication: flat `pil.strip` framing each axis, rectangular recessed panels (`apron.panel`) under and between windows, oval medallions and garlands; colours cooler (grey, pale pink, pale green) |
| crown | frieze 0.5–0.8 (plain) + `cor.dentil` (60 %) or `cor.modillion` (40 %) |
| balconies | one `balc.iron` on consoles over the door/arch, 1–3 axes wide, p = 0.4; no others |
| arch | centred p = 0.6; semicircular or segmental with `rust.fan` |
| colour | yellow/ochre with white relief p ≈ 0.6 (§5) |

### 3.5 `eclectic` (historicism, 1830s–1890s) — the default Petersburg house

Where [D]: a third of all houses; 40–64 % of most cells between the Neva and the Obvodny canal; 33–53 % on eastern
Vasilievsky; it also supplies a large part of 1898–1905 construction. When nothing is known about a pre-1917
building in the centre, this is the answer.

Principle: no blank wall. Every floor has its own window treatment, every floor line has a belt, every pier has
something on it.

| aspect | rule |
|---|---|
| flavour (pick one per building) | neo-Renaissance 0.45 (pediments, rusticated lower floors, arched top floor, `cor.bracket`); neo-Baroque / "second baroque" 0.25 (curved pediments, cartouches, broken cornice, masks, atlantes at the door p = 0.1); late-classical 0.12 (sandriks, calm); Russian style 0.06 (brick-coloured or polychrome, kokoshnik gables, squat columns, tent over the corner); Gothic/Moorish 0.02; plain "rental barracks" 0.10 (only `sur.arch` and belts — cheap houses of Peski, Ligovka, the Roty) |
| ground floor | `rust.block` 0.6, `rust.banded` 0.25, smooth 0.15; second floor also rusticated p = 0.3 |
| piers | floors 2–3: `pil.order` or `pil.strip` between windows p = 0.35; `rust.quoins` at ends and risalits p = 0.5 |
| ornament density | stucco in every spandrel on floors 2–3: garlands, masks, cartouches, brackets; `panel.relief` p = 0.5; herms/caryatids flanking бельэтаж windows p = 0.05 |
| belts | at every floor (belt A + sill belts), p = 0.85 |
| crown | `cor.bracket` 0.6, `cor.modillion` 0.3, `cor.dentil` 0.1; `attic.wall` over the centre p = 0.3; `para.posts` p = 0.5; `para.balustrade` p = 0.1 |
| balconies | p = 0.6 that the front has any: then 2–6 `balc.iron`, placed symmetrically on floors 2–4 over the door, the arch and on risalits; cast-iron railings with dense geometric/floral pattern |
| bay windows | none before 1875; p = 0.3 for 1876–1897: 1–2 `bay.rect`/`bay.trap` from the 2nd floor, 2–3 storeys |
| corner | `corner.chamfer` 0.6 / `corner.round` 0.25 / square 0.15; `corner.tower` with dome or tent p = 0.3 (after 1870) |
| arch | off-centre p = 0.65; segmental or semicircular |
| shops | plate-glass fronts on cast-iron posts on trading streets after 1870 |

### 3.6 `brick_style` (1870s–1910s)

Unplastered facing-brick fronts whose ornament is the brickwork itself, with glazed tile, terracotta and stone
inserts [S:WB]; valued as durable in the damp climate [S:WD]. Architects: Kitner, Schröter, Schmidt [S:WB].
Where [D]: hospitals, schools, barracks, markets, fire stations, churches and factory offices everywhere; as
housing mostly on Vasilievsky, the Vyborg side and along the Obvodny canal. Take ≈ 10 % of 1870–1910 buildings,
≈ 50 % of pre-1917 buildings typed `hospital`, `school`, `fire_station`, `barracks`, and all pre-1917 `industrial`.

| aspect | rule |
|---|---|
| wall | red facing brick 0.55; yellow/cream 0.25; two-colour (red ground with yellow bands and frames, or the reverse) 0.20. Plinth granite or limestone |
| articulation | `pil.strip` in brick every 1–2 axes; horizontal bands of contrasting or glazed brick every floor; recessed brick panels under windows; diaper/cross patterns in friezes |
| windows | `head.seg` (70 %) or flat with a brick "brow"; frames `glz.T`; sills of stone or brick-on-edge |
| crown | `cor.brick` with a corbelled arcade or dentils; brick parapet with small gables/pinnacles over risalits p = 0.4 |
| tile | glazed tile inserts (green, blue, brown, cream) in the frieze and under windows p = 0.3 |
| balconies / bays | balconies p = 0.25 (iron); bay windows p = 0.15 |
| civic variants | fire station: 3–5 arched vehicle doors 3 × 3.5 and a watch tower 20–30 m; market hall: big arched windows; hospital pavilions: 2–3 storeys, free-standing in a garden |

### 3.7 `art_nouveau` (модерн, 1898–1914, including Northern Modern)

Where [D]: construction of 1898–1917 is 66 % of Petrogradsky Island (69–75 % in its central cells), 58–63 % of
western-middle Vasilievsky, 38 % of the Liteyny–Peski–Ligovka belt, 40–58 % south of the Obvodny canal; and only
8–18 % of the old Admiralty core. Kamennoostrovsky prospekt is the showcase [S:WD]. Of that 1898–1917 stock assign
`art_nouveau` to ≈ 45 %, late `eclectic` 30 %, `neoclassical_revival` 17 %, `brick_style` 8 % (year-dependent,
§9.2) [E; OSM tags are biased to notable houses: 93 art nouveau vs 20 eclectic vs 21 neoclassical among dated
1898–1917 buildings — D].

Principle: the facade is composed as a free picture, not as a grid. Asymmetry, large calm planes of contrasting
texture, a few strong plastic accents (bay, tower, gable, portal), ornament concentrated in spots.

| aspect | rule |
|---|---|
| sub-type | **decorative modern** 0.35 (1898–1906: curved lines, floral stucco, female masks, wavy attics, big arched windows); **Northern Modern** 0.30 (1903–1910: rough granite ground floor, grey textured plaster, heavy bays, steep roofs and tent towers, owls/fish/pine motifs) [S:WN]; **rational modern** 0.35 (1906–1914: flat brick-and-plaster planes, glazed tile, gridded windows, restrained) |
| height | 5–6 full floors + mansard p = 0.35; the cap of 23.5 m is always reached on avenues |
| plinth and ground floor | rock-faced or smooth granite plinth 0.8–1.5 [S:WN]; ground floor faced in stone or `rust.rock` p = 0.5 (Northern 0.9); big shop windows with three-centred heads |
| wall above | combine two textures on one front (p = 0.8): smooth plaster + thrown-on "шуба"; plaster + facing brick; plaster + glazed tile fields [S:WN]. Boundaries between textures are curved or stepped lines, not floor lines |
| windows | shapes vary by floor and by axis: wide three-part (1.8–2.4), narrow paired, arched, keyhole/trapezoid tops (Northern); `glz.fine_top`; top-floor windows often smaller and grouped in threes under the eaves [S:AN: variety of window forms is the mark of the style] |
| bay windows | p = 0.75; 1–3 per front, `bay.trap` 0.35 / `bay.round` 0.25 / `bay.rect` 0.25 / `bay.tri` 0.15; from floor 2 or 3 up to the eaves, ending in a balcony, a tent/dome or `attic.gable`. Bays and balconies carry the composition [S:WN] |
| balconies | p = 0.85; wrought iron with whiplash curves, sunflowers, spider-web or plain verticals; also solid stuccoed parapets (Northern) |
| crown | `cor.eaves` on brackets 0.45; parapet with `para.posts` and curved iron 0.3; `attic.gable` (curved, trapezoid or stepped, 2.5–5 m above the eaves, 1–3 axes wide) over bays and the centre p = 0.6 |
| corner | `corner.tower` p = 0.6 at street corners: tent (Northern), helmet dome, or open belvedere; small turrets exceed the height cap legally [S:FH][S:DP21] |
| ornament | 1–3 concentrated zones only: around the portal, on the bay, in the gable/frieze. Motifs: irises, lilies, chestnut leaves, thistles, swans, owls, lizards, female heads with flowing hair, sun rays; majolica panel in the gable p = 0.08 [S:AN] |
| door | stone portal, carved oak doors with curved glazing bars; iron-and-glass canopy p = 0.25 |
| courtyard | richer houses have a front court (курдонёр) open to the street with a fence and garden, or glazed-tile courtyard walls p = 0.15 |
| colour | natural-material palette: greys, grey-green, beige, brown, olive, muted pink; relief the same colour as the wall or slightly lighter — rarely white (§5) |

### 3.8 `neoclassical_revival` (ретроспективизм, 1905–1917)

Where: same districts as art nouveau (Petrogradsky Island, Kamennoostrovsky, Vasilievsky, Peski, Liteyny); 12 of
64 tagged 1911–1917 buildings [D]. The same big apartment house, dressed in monumental classical or Renaissance
forms; architects Lidval, Shchuko, Fomin, Belogrud.

| aspect | rule |
|---|---|
| volume | 6–7 levels to the cap; symmetric p = 0.8; bay windows remain (p = 0.4) but polygonal/rectangular and treated as pilastered aedicules |
| base | 1–2 floors faced in grey stone or grey terrazzite with `rust.block` or `rust.diamond`; arcade of big round-headed shop openings p = 0.4 |
| order | giant `pil.order` or `col.half` through floors 3–5 (p = 0.6), Ionic/Corinthian/Composite; or loggias with columns on the top floors (p = 0.15) |
| ornament | garlands, medallions, bucrania, obelisks, vases, relief friezes, lion masks; reliefs in panels between floors p = 0.5 |
| crown | frieze 0.7–1.0 with small windows of the top floor + `cor.modillion`; `para.balustrade` p = 0.4; corner rotunda with dome p = 0.3 at corners |
| colour | grey "stone" plaster 0.5, ochre/yellow with white 0.25, natural stone 0.1, dark red/pompeian with white 0.15 |

### 3.9 `constructivism` (1925–1934)

Where [D]: 1.2 % of houses. Clusters: the Narvskaya zastava (Traktornaya ul., Stachek pl. — south-west edge of
the bbox; cell −3,−2 is 26 % of this period), the Vyborg side (Lesnoy pr. housing estates; cell 3,3: 34 %,
cells 1–2,4: 15–17 %), the Karpovka embankment and Maly pr. of Petrogradsky Island, western Vasilievsky (cell
−4,−1: 11 %), Tkachey ul. Building types: housing estates (жилмассивы), kitchen-factories, palaces of culture,
baths, schools, district-council houses, fire stations, the "Big House" on Liteyny [S:WA].

| aspect | rule |
|---|---|
| volume | 4–5 storeys [D]; composed of intersecting plain prisms: long slab + taller stair/corner block + a half-cylinder (p = 0.3) or rounded corner (p = 0.25). Housing estates are open rows and U-shapes with green courts, not perimeter blocks |
| wall | smooth cement plaster, originally unpainted grey [S:SO: the constructivists rejected colour]; today repainted grey, yellow-ochre, pink-beige. No relief at all except thin slab lines |
| windows | squarer than historic (1 : 1.0–1.3), often horizontal bands tied together by a recessed or darker-painted strip; corner windows p = 0.2; stair towers glazed in a continuous vertical strip 1.2–1.8 wide; round porthole windows p = 0.1 |
| balconies | p = 0.6: thin cantilevered slabs 1.0 × 2.5–3.5 with solid plastered parapets or tube railings, stacked in a vertical column or wrapping a rounded corner |
| crown | parapet 0.4–0.9 with a thin `cor.slab`; flat roof 0.2–0.3 or low hipped roof hidden behind it [D] |
| ground | no rustication; entrance under a thin concrete canopy slab 0.1 × 1.2 on one or two round columns; passages through the block as flat-topped openings 3.5 × 4, or half-arches spanning between buildings (Traktornaya ul.) |
| condition | usually the shabbiest plaster in the city: stains, patches |

### 3.10 `stalinist` (1933–1956)

Where [D]: 5.7 % overall; Bolshaya Okhta 57 % (cell 5,1), Malaya Okhta 31 % (5,−2), the Neva bank by the Lavra
47–54 % (4,−2; 4,−3), Smolny/Sverdlovskaya 22 % (4,0), western Vasilievsky (Gavan) 20–28 %, Vyborg side
8–18 %; ≤ 2 % in the old core (single infill houses and schools). Two generations:

| generation | look |
|---|---|
| pre-war 1933–1941 ("post-constructivism" → Stalinist classic) | 5–6 floors [D: 5: 56 %, 6: 17 %]; flat grey or ochre plaster planes with simplified pilasters, square piers, loggias, rustication only on the ground floor; big scale, few details |
| post-war 1945–1956 | 5 floors dominant [D: 5: 50 %, 3: 18 %]; full classical dress: rusticated 1–2 lower floors, pilasters or columns on the top floors, balustraded balconies, heavy cornice, corner towers with spires on ensembles; plus low **"German cottages"** (2–3 floors, 34 × 14 m [D], hipped roof, small pediment or bay over the door, stucco in yellow/pink) of 1945–1952 [S:OSM] |

| aspect | rule |
|---|---|
| layout | perimeter or U-shaped blocks along avenues with arched gateways (3.5–4.5 wide × 2 storeys high, flat or semicircular head) between and through buildings; courtyards large and green, not wells |
| base | ground floor 4.2–4.8 for shops with wide square windows 2.0–2.6 × 2.4–2.8; `rust.block` or `rust.banded` on floors 1–2 in grey render or granite facing; granite plinth 0.6–1.0 |
| wall | plaster in warm beige, ochre, grey-pink; or exposed light brick with plaster details (1950s); window `sur.band` in the same or lighter tone |
| order | `pil.order` or `col.half` on the upper two floors p = 0.4; loggias with columns on floors 4–5 p = 0.2; `panel.relief` with wreaths, stars, sheaves, banners p = 0.3 |
| balconies | p = 0.9: on 30–50 % of axes of floors 3+, `balc.stone` with concrete balusters (60 %) or iron bars with a star/wreath motif (40 %); French balconies on floor 2 |
| bay windows | rectangular or faceted, 3–4 storeys, p = 0.25 |
| crown | `cor.modillion` 0.9 × 1.0; `para.balustrade` or `attic.wall` over risalits p = 0.4; corner towers/belvederes with spires only on set-piece ensembles (p = 0.08) |
| roof | hipped metal 22–28° with many dormers and brick chimneys/vent stacks [D: 96 % pitched] |
| after 1955 | "stripped" stalinist: same volumes without the stucco (bare brick or plain plaster, cornice reduced to `cor.simple`) — use for `yr` 1955–1960 or series 1-405, 1-505 [S:OSM][S:WS] |

### 3.11 `khrushchev` (1957–1970)

Where [D]: 9.5 % of houses overall but 53–82 % of the right bank east of the Neva (Okhta, Polyustrovo: cells with
e ≥ 4 km, except Bolshaya Okhta's Stalinist core), 64 % in the Gavan (cell −5,0), 39–50 % on Dekabristov Island
and at the south-west edge; ≤ 1 % in the old core. Free-standing slabs in rows, parallel to each other, often at
an angle to the street, with open green yards — no gates, no fences, no continuous front [S:WH].

| aspect | rule |
|---|---|
| volume | plain rectangular slab, 4 entrances typical [S:WH]; 5 floors in 70 % of cases [D]; body 12.0–12.8 m deep and 52–75 m long (medians of the series in the bbox: 1-335 74 × 12.0; 1-528КП-10 71 × 12.6; 1ЛГ-507 52 × 12.0) [D] |
| storey | 2.7–2.8 floor-to-floor; ceilings 2.5 by the 1958 norm [S:WH]. Wall height for 5 floors 14.3–15.5; ground floor raised 0.9–1.2 with basement vent slots in the plinth [S:WH] |
| panel houses (1-335, 1ЛГ-507, ОД, ГИ) | room-sized panels each with one square-ish window in the middle; the grid of joints is the facade: vertical joints every 2.6 and 3.2 m [S:WH], horizontal every 2.7–2.8; joints 0.02–0.03 wide, dark, patched with lighter sealant. Finish: small ceramic tile 48 × 48 mm or painted pastel, end walls in a stronger colour [S:WH]. Flat roof with a 0.3–0.5 parapet or a slab eave projecting 0.3–0.5 |
| brick houses (1-528КП-10, 1-527, 1-405, 1-505) | unplastered brick: grey-white silicate 55 %, red 35 %, plastered 10 %; patterns of the two bricks at the cornice and on end walls p = 0.2 [S:WH]; hipped or gabled metal roof 20–25° p = 0.6, flat 0.4 [D: G-period roofs flat 43 %]; small brick `cor.brick` or slab eave |
| windows | two-leaf 1.2–1.3 × 1.4–1.5 and three-leaf 1.9–2.1 × 1.4–1.5, with a small vent pane (форточка); frames white; no surrounds; kitchen windows smaller. Stair windows identify the series: a vertical strip of small windows or glass blocks between floors above each entrance [S:WH] |
| balconies | on 35–50 % of flats from floor 2: slab 0.8–1.0 × 2.6–3.2, steel bar railing with flat asbestos-cement or corrugated sheet infill [S:WH] (pale blue, green, yellow, grey); **today 50–70 % are glazed by the owners with unmatched frames and cladding** [E] — reproduce the disorder. End walls: blank (ОД: no windows at all [S:OSM]) or one column of balconies (1ЛГ-507 [S:OSM]) |
| entrances | on the yard side only: a concrete slab canopy 1.5 × 2.5 on a side wall or steel posts, steel door, bench; the street side has no doors unless the ground floor is shops ("parade" variant along avenues with tiled end walls [S:OSM]) |
| higher variants | 9-floor brick point blocks 1-528КП-40 (22.8 × 16.3 m [D], grey and red brick [S:OSM]); 9-floor ГИ/Г towers; 12-floor brick towers Ш-5733 and Щ-5416 (31 × 19–24 m [D]; white brick with red or green inserts [S:OSM]) |

### 3.12 `soviet_modernism` (1965–1991)

Where [D]: 2 % of houses; 13–34 % in single cells at the north-east and west edges; scattered public buildings
everywhere (hotels on the embankments, institutes, telephone exchanges, cinemas, supermarkets, schools).

| aspect | rule |
|---|---|
| housing | long 9-floor panel slabs (1ЛГ-606: median 188 × 14 m [D], light grey panels [S:OSM]); 1ЛГ-504 with stacked loggias [S:OSM]; 1ЛГ-600 "ship" houses with continuous ribbon windows and white/yellow striped panels [S:OSM]; 14–16-floor brick towers 1-528КП-80Э (32.5 × 16.7 m [D], grey-pink brick [S:OSM]); series 137 (9–16 floors, asymmetric fronts [S:OSM]) |
| facade | horizontal: bands of windows and spandrels, stacked loggias with solid coloured parapets (white, pale blue, ochre, brick red), visible panel grid 3.2–3.6 × 2.8; exposed-aggregate or small-tile finish, grey and dirty |
| ground floor | often a recessed or glazed public floor 3.3–4.2 high with a projecting slab canopy; entrances with glass-block side lights; external lift/garbage-chute towers |
| public buildings | a glazed or ribbon-windowed box on a stylobate; facing in pale limestone/dolomite slabs or grey aggregate panels; aluminium fins; blank end walls, sometimes with a mosaic or metal relief (p = 0.05); flat roof with machine rooms |
| roofs | flat, bitumen, with lift housings 3 × 4 × 2.8 above each stair [D: 82 % flat] |

### 3.13 `contemporary` (1992–)

Where [D]: 6.8 % of houses; 55–80 % of Krestovsky Island and the north-west edge, 60 % around Smolny (cell 4,1),
30–57 % on redeveloped industrial land (south of the Obvodny canal, Petrovsky Island, the Neva bank by the Lavra);
1–5 % infill in the old core. Levels: median 7, 10 %–90 % range 3–13 [D]; roofs 81 % flat [D].

| type | share | look |
|---|---|---|
| contextual infill in the centre | 0.45 inside the old core, 0.15 elsewhere | 5–8 floors kept under 23.5–28 m; plaster or ventilated stone-look panels in ochre/beige/grey; a regular grid of windows that are too wide and too square (1.5–1.8 × 1.6–1.9) with thin stuck-on surrounds; glass bay windows and glazed corners; metal-clad mansard with roof windows; granite-tile ground floor with shop glazing and a garage gate. It should look slightly wrong next to its neighbours — that is accurate |
| business centre | 0.25 | 5–10 floors; curtain wall in blue-grey, green or bronze glass with 1.2–1.5 m module, or stone-clad piers with dark glass between; flat roof with plant screens; ground floor 4.5–5 |
| residential complex | 0.30 in the core's fringe, 0.6 on Krestovsky/Okhta/Vyborg embankments | 8–25 floors, "brick-monolith": concrete frame with brick or ventilated-panel infill in beige, terracotta, grey, white; continuous glazed loggias; stylobate with shops; fenced yard. The elite ones on Krestovsky imitate neoclassicism or art nouveau with columns, rustication and turrets at twice the historic size |

### 3.14 `industrial`

Where [D]: `industrial`/`warehouse`/`hangar` are 13–21 % of all building area on the Vyborg side and in the
Obvodny belt, and 34–67 % in single cells (Sverdlovskaya embankment, the Neva bank south of the Lavra, the port
edge). Median footprint 830 m², 10 % exceed 6 300 m²; 1–5 levels, median 2 [D].

| generation | rule |
|---|---|
| 1840s–1917 red-brick mills (the Petersburg factory) — use when `era` is historic or the cell prior is mostly pre-1918 | unplastered dark-red brick; bays 4–6 m between brick `pil.strip` piers (0.6–0.9 wide, proj. 0.13); large `head.seg` windows 1.8–2.6 × 2.5–3.6 with small-pane iron sashes (0.3 × 0.4 panes), many panes broken or bricked up; floors 4.5–6 m, 2–5 storeys; `cor.brick` with corbel table; gable ends with round windows or stepped parapets; iron tie-plates on the piers; rails and loading doors 3 × 3.5 at ground level |
| attachments | free-standing round brick chimney 25–50 m, base diameter 3–4.5 tapering to 1.5–2.2, iron bands, p = 0.15 per large factory; octagonal or round brick water tower 20–30 m p = 0.05; brick boundary wall 2.5–3.5 high with gate lodge |
| 1920s–1980s | concrete frame with horizontal strip glazing (glass blocks or steel sashes), grey render or silicate brick, flat roofs with monitor skylights; saw-tooth roofs on single-storey sheds |
| 1990s– | sandwich-panel sheds in grey/blue/white with a coloured fascia; many old mills converted to lofts/offices: cleaned brick, new dark-framed windows |

### 3.15 `utility`

Counts in the bbox [D]: `service` 1 624 (median 42 m², 1 level — these are overwhelmingly transformer
substations: 1 294 buildings carry a `power` tag), `garages` 575 (rows, median 136 m²), `garage` 437 (single,
median 22 m²), `roof` 407 (canopies, median 13 m²), `kiosk` 74 (12 m²), `guardhouse` 63 (14 m²), `shed` 30.

| kind | dimensions | look |
|---|---|---|
| transformer substation, Soviet standard (ТП) | 6 × 7–9 m, 3.5–4.5 high, flat roof with 0.3 slab overhang | silicate brick, or plaster in courtyard yellow / grey; 2–3 grey steel double doors 1.6 × 2.2 with a stencilled number and yellow warning triangles; louvred vents under the eave; graffiti |
| transformer substation, 1900s–1930s | 4–6 m square, 6–8 high (two levels), hipped metal roof | plastered, yellow with white bands, small arched or round upper windows; a tiny piece of real architecture |
| modern block substation | 2.5 × 5 × 2.8 | grey/beige concrete box with ribbed doors |
| garage row | boxes 3.2–3.6 wide × 6.0 deep × 2.6–3.0 high, flat felt roof falling to the back | brick or concrete block; steel double doors 2.4–2.6 × 2.0–2.2, **each door a different colour** (brown, green, grey, blue, rust); numbers painted by hand |
| single garage / metal shell | 3.5 × 6 × 2.5; shell 2.2 × 5 × 1.9 | painted steel, rusting |
| kiosk | 2 × 3 to 3 × 5, 2.6–3.0 high | glazed front above a 0.9 counter, flat roof with a sign fascia 0.4–0.6; graphite/grey frames (current city standard), or older white/blue/red sheet metal |
| guard booth | 1.5–2.5 square, 2.4 high | sheet metal or sandwich panel, window on three sides, beside a boom gate |
| shed, garbage shelter | 3–6 × 2–3, 2.2–2.6 high | sheet metal or brick; garbage shelters are three-sided with a mesh roof |
| canopy (`roof`) | free-standing roof on posts | filling stations, entrances, bicycle/bin shelters |
| boiler house in a courtyard | 6 × 10, 4–5 high + steel or brick chimney 15–25 m | plaster or brick |

---

## 4. Soviet and contemporary housing: series actually present

Series tagged in OSM inside the bbox (`design:ref`), with median footprint of the tagged buildings [D] and
description [S:OSM]. Use these when the tag exists; otherwise pick by year and level count.

| series | n in bbox | levels | footprint L × W (m) | material | class | recognisable by |
|---|---|---|---|---|---|---|
| 1-528КП-10 | 174 | 5 | 71 × 12.6 | brick | `khrushchev` | 4 flats per landing; balconies and/or shallow bays; flat or metal roof |
| 1-335 | 122 | 5 | 74 × 12.0 | panel | `khrushchev` | square panel grid, 3–10 entrances |
| 1-405 | 74 | 5 | 71 × 20.5 (with projections) | brick | `stalinist` (stripped) | ≈ 19 m high, hipped metal roof, 3–5 entrances |
| "German cottage" | 47 | 2–3 | 34 × 14 | plastered | `stalinist` | 1945–1952, low, hipped roof |
| 1-528КП-40 | 34 | 9 | 23 × 16 | grey/red brick | `khrushchev` | point block, 5 flats per landing |
| 1ЛГ-507 | 33 (+7 seven-floor) | 5 | 52 × 12.0 | panel | `khrushchev` | balconies on the end walls |
| 1ЛГ-606В | 27 | 9 | 188 × 14 | light-grey panel | `soviet_modernism` | very long slab, 4–7 entrances |
| 1-528КП-80Э | 27 | 14–15 | 32.5 × 16.7 | brick | `soviet_modernism` | 1970s tower |
| ША / ШБ (schools) | 43 | 4 | 54–58 × 21 | plastered brick | `stalinist` | H/T-shaped 1930s–50s school |
| 1-528КП "parade" | 22 | 5 | 91 × 12.8 | brick | `khrushchev` | shops on the ground floor, tiled end walls, on avenues |
| 1-505 | 20 | 5 | 77 × 14.3 | brick | `stalinist` (stripped) | like 1-405, bigger windows |
| 2ЛГ-02-2 (school) | 17 | 4 | 69 × 46 | panel/brick | `khrushchev` | 1960s school with gym wing |
| 137 | 16 | 9–16 | 101 × 29 | panel | `soviet_modernism` | stepped, asymmetric fronts |
| 1-506 | 15 | 5 | 73 × 13.8 | panel | `stalinist` (late) | the Leningrad panel "stalinka" [S:WS] |
| Щ-5416 / Ш-5733 | 22 | 12 | 31 × 19–24 | brick | `khrushchev` / `soviet_modernism` | point block, white brick with coloured inserts |
| 1-447С-54 | 11 | 9 | 66 × 25 | grey-pink brick | `soviet_modernism` | dormitory type |
| 1ЛГ-502В | 10 | 5 | 95 × 11.8 | panel | `khrushchev` | 3 flats per landing |
| 2С-04-3 (kindergarten) | 9 | 2 | 43 × 37 | brick | `khrushchev` | two-storey H-shape in a fenced plot |
| 1ЛГ-600А "ship" | 4 | 9 | 170 long | panel | `soviet_modernism` | ribbon windows; rare inside the bbox |

Other series named by [S:OSM] and [S:WH] that may appear untagged: ГИ (very narrow 5-floor panel, 2 flats per
landing, blank corner strips), ОД (5-floor panel, blank ends), 1-527 (brick-block), 1ЛГ-504Д and 1ЛГ-602 (9-floor
panel, 1966–1988), 600.11 and 121 (1980s–2000s, 5–17 floors, angled plans).

---

## 5. Colour

### 5.1 What the regulations say

| date | rule | mark |
|---|---|---|
| 1817 | Imperial decree, point 46: houses may be painted **only** white, straw (палевый), pale yellow, light grey, "wild" grey (дикий), pale pink, "sibirka" (a green, "with a larger admixture of white") and yellow-grey; painted sample boards were sent to the provinces; "motley" painting forbidden | [S:1817] |
| baroque period | the city had many blue and green buildings; Smolny Cathedral was light blue | [S:SO][S:DP20] |
| classicism | yellow and terracotta after Italian models; Rossi's early buildings were grey because yellow pigment was expensive | [S:SO][S:DP20] |
| 1930s–1966 | Leningrad restorers scraped paint layers on ≈ 300 buildings of all periods and distilled **40 standard colours** — "Колера для окраски фасадов зданий города Ленинграда", approved 1966; it covers baroque, classicism, eclecticism, modern, constructivism, Stalinist and 1960s buildings | [S:DP20] |
| 2020 | the Committee for City Planning and Architecture (КГА) extended the palette by 74 colours to 114, coded in NCS, chosen by saturation, lightness and tone to stay pastel; bright colours only for accent buildings | [S:DP20][S:AC] |
| today | no facade may be repainted without a colour form (колерный бланк) from КГА (КГИОП for listed buildings) fixing separately the colour of walls, plinth, relief details, window and door joinery, metalwork, roof and equipment | [S:SW][S:DP26] |
| practice | restorers find the original colour by stratigraphic scrapes; a house long thought grey-brown turned out green with a reddish tint | [S:DP26] |

I could not obtain the official NCS list (the КГА site was unreachable), so **all hex values below are [E]**:
tuned to the named historical colours, to the "pastel, greyed, low-luminosity sky" principle of [S:DP20], and to
the existing `style.facadePalette` in `city.json`. Replace them if the official table is obtained.

### 5.2 Master wall palette [E]

| id | hex | name (Russian) | 1817 list |
|---|---|---|---|
| `Y1` | `#e8d9b0` | straw (палевый) | yes |
| `Y2` | `#e6d08c` | pale yellow (бледно-жёлтый) | yes |
| `Y3` | `#e0bf72` | light ochre — the "Petersburg yellow" | |
| `Y4` | `#d6a852` | ochre | |
| `Y5` | `#c9973f` | golden ochre (strong; landmarks, barracks, a few houses) | |
| `Y7` | `#cdbf98` | yellow-grey (жёлто-серый) | yes |
| `Y8` | `#d8c39a` | sand | |
| `R1` | `#e6c3b2` | pale pink (бледно-розовый) | yes |
| `R2` | `#d9a48a` | salmon | |
| `R3` | `#c27e62` | terracotta | |
| `R4` | `#a9503f` | Pompeian red | |
| `R5` | `#8e4338` | dark red, oxblood | |
| `R6` | `#c9a09a` | dusty rose | |
| `G1` | `#bcd0bc` | pale "sibirka" green | yes |
| `G2` | `#a3b79c` | sage | |
| `G3` | `#9aa693` | grey-green | |
| `G4` | `#8fbfae` | sea green (Winter-Palace family; sparingly) | |
| `G5` | `#8f9370` | olive | |
| `G6` | `#c3cca0` | pistachio | |
| `B1` | `#b9ccd9` | pale blue (голубой) | |
| `B2` | `#9db0bf` | grey-blue | |
| `B3` | `#8db7d6` | azure (baroque) | |
| `N1` | `#d3d1c9` | light grey (светло-серый) | yes |
| `N2` | `#a7abac` | "wild" stone grey (дикий) | yes |
| `N3` | `#b5ac9e` | warm grey | |
| `N4` | `#9b978d` | stone grey (terrazzite) | |
| `N5` | `#7a7873` | dark grey | |
| `N6` | `#66655f` | graphite plaster | |
| `W1` | `#efece2` | lime white | yes |
| `W2` | `#eadfc4` | cream | |
| `W3` | `#d9c8a6` | beige | |
| `M1` | `#a88668` | cocoa | |
| `M2` | `#8d6f5a` | coffee | |
| `M4` | `#9c8257` | tobacco | |
| `L1` | `#b7adb5` | lilac-grey | |

Relief (detail) colour options: `D1` white `#f1eee6`; `D2` cream `#eae2cc`; `D3` the wall colour mixed 60 %
toward `D1`; `D4` same as wall (monochrome); `D5` light grey `#b9b6ad`; `D6` the wall colour darkened 20 %.

### 5.3 Wall colour weights per style [E]

Sample one wall colour per building from the row, then one detail option.

| style | wall colour weights | detail weights |
|---|---|---|
| `petrine_baroque` | R4 .30, R3 .20, Y4 .20, Y3 .15, W1 .10, Y2 .05 [S:WP: red or yellow ground, white relief] | D1 1.0 |
| `baroque` | B3 .25, G4 .15, Y3 .15, G1 .10, Y2 .10, B1 .10, R1 .10, R2 .05 | D1 .95, D2 .05 |
| `classicism` | Y3 .25, Y2 .17, Y4 .10, Y1 .08, N1 .08, R1 .07, N2 .05, Y7 .05, G1 .05, B1 .03, W1 .03, R3 .02, R2 .02 | D1 .85, D2 .10, D5 .05 |
| `eclectic` | Y3 .12, W3 .10, Y8 .09, Y2 .08, R1 .07, R2 .06, G2 .06, W2 .05, G3 .05, N3 .05, R3 .04, N1 .04, M1 .04, R6 .03, G6 .03, B1 .03, B2 .03, M4 .02, R4 .01 | D1 .45, D2 .20, D3 .20, D4 .10, D6 .05 |
| `art_nouveau` | N3 .12, N4 .12, G3 .10, W3 .10, N1 .06, G5 .06, Y8 .06, Y7 .06, N5 .05, G2 .05, M1 .05, R6 .05, M2 .03, R1 .03, B2 .03, L1 .02, Y3 .01 | D4 .40, D3 .35, D2 .15, D1 .10 |
| `neoclassical_revival` | N4 .25, N3 .15, Y3 .12, N5 .10, Y4 .08, Y7 .08, R4 .08, W3 .07, R3 .04, G3 .03 | D4 .50, D1 .30, D2 .20 |
| `constructivism` | N3 .25, N1 .15, N4 .15, Y7 .12, Y8 .10, Y3 .08, R6 .05, R2 .05, N6 .05 | none (D4) |
| `stalinist` | W3 .18, Y8 .15, N3 .12, Y3 .10, Y7 .10, N1 .08, R1 .08, R2 .05, W2 .05, R6 .04, G3 .03, exposed light brick .02 | D3 .45, D2 .25, D1 .20, D4 .10; rusticated base in N4/N3 p = 0.6 |
| `brick_style`, `khrushchev`, `soviet_modernism`, `contemporary`, `industrial`, `utility` | material colours, §5.5 | — |

Family totals for a sanity check of a generated street: across all plastered pre-1917 fronts yellows/ochres/sands
≈ 30 %, greys and beiges ≈ 30 %, pinks/terracottas ≈ 16 %, greens ≈ 14 %, browns ≈ 5 %, blues ≈ 4 %. (The city's
"yellow" reputation comes from the classicist ensembles and, above all, from the courtyards — §6.2.)

### 5.4 Roof colours

| id | hex | name | weight pre-1917 / stalinist | note |
|---|---|---|---|---|
| `roof.galv` | `#a7adb0` | new galvanised steel | .27 | bright, slightly specular (roughness 0.5); the commonest after capital repairs [D: OSM "silver" 72 of 188 tagged] |
| `roof.zinc` | `#8b9195` | weathered galvanised | .28 | add rust streaks `#8a5a3c` on 30 % |
| `roof.red` | `#8a4636` | red-brown oxide paint (сурик) | .18 | the traditional painted roof; fades to `#9a5f4c` |
| `roof.brown` | `#6e4b3b` | brown paint | .10 | |
| `roof.dark` | `#5a5e61` | dark grey paint | .10 | |
| `roof.green` | `#4f6b57` | green paint | .07 | |
| `roof.patina` | `#6fa28f` | copper patina | .00 (domes and turrets only, .15 of those) | |
| `roof.scales` | `#5b6166` | dark zinc scales | turrets, mansards | |
| `roof.bitumen` | `#3c3d3e` | felt/bitumen | flat Soviet and utility roofs 1.0; lighter grey gravel `#8d8c86` on contemporary | |

Neighbouring roofs differ: do not give two adjacent houses the same roof id more than 40 % of the time. One
house may have two colours (a re-roofed half) p = 0.15.

### 5.5 Plinth, joinery, metal, brick, panels [E]

| element | colours (weights) |
|---|---|
| plinth, pre-1850 styles | Putilov limestone `#8f8d82` .7; painted dark grey `#5f5f5c` .2; pink granite `#a8938b` .1 |
| plinth, eclectic / brick style | grey granite `#7b7c7f` .35; pink granite `#a8938b` .25; limestone .2; painted grey/brown `#6a5a4e` .2 |
| plinth, art nouveau / neoclassical | rock-faced grey granite `#8d8884` .4; red granite `#8e5a4f` .2; pink granite .2; smooth grey .2 |
| plinth, stalinist | grey granite .5; grey terrazzite `#8c8a84` .5 |
| plinth, courtyards | painted dark grey or brown band; bare cement |
| window frames | white `#f0eee8`; brown `#5a3a28`; dark oak `#4a3426`; (art nouveau also dark green `#2f4a3a`) |
| doors | dark brown `#4a3426`, dark green `#2f4a3a`, oxblood `#5c2a22`, black-brown; modern steel grey `#6f7275`, brown `#5b4a40` |
| iron (railings, gates, canopies, grilles) | black `#1c1e1f` .8; graphite `#33363a` .15; dark green `#26382e` .05 |
| sill flashings, cornice flashings | zinc `#9aa0a3` or the wall colour |
| facing brick, red | `#9b4b3a`, old/dark `#7e3f33`; mortar `#b8b2a4` |
| facing brick, yellow/cream | `#d9b979`, `#e2cfa3` |
| silicate brick (Soviet) | `#cfcdc5`, dirty `#b9b6ad` |
| Soviet red brick | `#9a5442` |
| glazed tile | cream `#e7dfc6`, bottle green `#3f6b56`, green `#5f8a6b`, blue `#5e86a8`, brown `#7a4b36`, oxblood `#7b2e28`, white `#eeede6` |
| concrete panel (khrushchev / modernism) | raw `#bebdb6`; painted beige `#cfc6b2`, pale yellow `#d8cf9e`, pale blue `#afc3cf`, pale green `#b4c8b5`, pinkish `#d6bfb3`; end-wall accents terracotta `#b5694c`, ochre `#c9973f`, blue-grey `#7f96a6`; joints `#6e6e6a` |
| balcony screens (Soviet) | `#9fb7c6`, `#a9c0a6`, `#d9cf9a`, `#c9c7bf`, `#b86f55` |
| contemporary | glass `#6e8fa0` / `#7c8a92` / bronze `#8a7a62` (roughness 0.1, metalness-like reflection); panels beige `#d8cdb8`, terracotta `#b5694c`, grey `#8e9196`, white `#e6e5e0`; stucco pastiche Y2/Y3/W3/N3 |

### 5.6 Rules of application

| rule | value |
|---|---|
| tag override | if OSM gives `c`, use it for the wall and pick the detail option by style; if it gives `rc`, use it for the roof |
| per-building jitter | hue ±2°, saturation ±8 %, value ±6 % around the palette entry; then weathering (§2.6) |
| condition | paint: each building gets fresh paint .25 (saturated +5 %), ordinary .50, faded .25 (saturation −20 %), the same at every level of detail. How dirty and how damaged it is (`cond`) depends on its street: shares and marks in §2.8 |
| neighbours | never the same palette id as either neighbour; a different hue family with p = 0.8 (§10) |
| corner buildings | one colour on both street fronts |
| ground floor | same as wall .6; a greyer/darker "stone" tone (N3/N4) .25; detail colour .15. Rustication is never white |
| what is white | cornices, belts, surrounds, pilasters, balustrades, consoles — never the wall plane (white walls are < 2 % and have cream or grey relief) |
| street front vs the rest | the wall colour ends at the building corner; the arch passage, the courtyard walls and the firewalls use the courtyard palette (§6.2) regardless of the front |
| saturation ceiling | no wall colour with HSV saturation above 0.55 or value above 0.92. If a generated street looks like a postcard of Burano, halve the saturation |

---

## 6. The courtyard side

Everything not flagged STREET. The contrast between the dressed street front and the bare yard is as much a part
of the city as the cornice line. Only the street front was designed; courtyard wings were plain and often
ochre-toned, and party walls were built blind so that houses could abut [S:WD].

### 6.1 How a plot is built up, and the rules behind it

| fact | value | mark |
|---|---|---|
| sequence | front house on the street first (the owner lived there); then wings (флигели) along the side boundaries; then cross wings dividing the plot into cells | [S:WK] |
| minimum courtyard | 30 square sazhens ≈ 135 m² (Building Statute, in force from 1857); at least one courtyard per plot | [S:WD][S:DP21] |
| distance between wings | ≥ 6.4 m (3 sazhens) if one of the facing walls is blank; ≥ 12.8 m (6 sazhens) if both have windows | [S:WD] |
| minimum gap between stone walls | ≈ 4.26 m (2 sazhens; the source's metric figure) — the origin of "slit" yards | [S:FD] |
| passages | every courtyard must connect to the street or to another courtyard by a drive-through at least 3 m wide | [S:WD] |
| light wells (световые дворики) | ≥ 5 m², usually in the corner where two wings meet, lighting kitchens, corridors and WCs | [S:WD] |
| height of the walls | the same 5–7 storeys as the street front | [S:FD] |
| typical well | 8–15 m × 10–20 m in plan with 15–23 m walls: height-to-width 1.5–2.5; sunlight reaches the ground only around midday in summer | [E] |
| chains | 2–4 courtyards in a row through successive arches, the inner arches lower (3 × 3.2 m), plainer and without gates; some chains cross the whole block (проходные дворы) | [S:WK], sizes [E] |
| share of fronts with a yard behind | 13–36 % of OSM footprints of pre-1918 houses contain a courtyard hole in the polygon itself; most other yards are formed between separate polygons | [D] |
| types named by local historians | wells, slits, courts of honour open to the street, enfilades | [S:FD2] |

### 6.2 Courtyard wall specification [E]

| element | rule |
|---|---|
| colour | `C1` courtyard ochre `#d9b45f` .45; `C2` dirty yellow `#cfae6b` .20; `C3` pale yellow `#e2cf96` .08; warm grey `N3` .08; unpainted cement render `#9e9a91` .10; pink `R1`/`R2` .05; sage `G2` .04. One colour per courtyard (all walls around one yard match with p = 0.7, since the plot had one owner) |
| relief | none: no rustication, no pilasters, no pediments. A thin band 0.10 × 0.03 at each floor p = 0.3; windows bare p = 0.8 or `sur.band` 0.10 wide in white or the wall colour p = 0.2 |
| plinth | a painted band 0.3–0.6 high in dark grey or brown, or bare cement; no stone |
| cornice | `cor.simple` 0.2–0.3 × 0.2–0.3, or only the roof eave with its gutter |
| windows | smaller and plainer than on the street: 0.9–1.2 × 1.6–2.0; `head.seg` p = 0.3 for pre-1880 wings; `glz.T` or plain two-leaf; white plastic today in 60 % |
| rhythm | each wing has its own axis pitch (2.2–3.0) and its own floor heights — **floors of different wings do not line up**; 10–20 % of grid cells have no window; 15 % of axes have an extra small window 0.4–0.6 × 0.6–0.9 (WC, pantry) beside the main one |
| back-stair axes (чёрная лестница) | one per 12–18 m of wall: a column of narrower windows (0.8–1.0 × 1.4–1.8) **offset by half a storey** from the flat windows, with a door at the bottom. Back stairs were dark, steep, plain [S:WD] |
| doors | steel door 0.9–1.0 × 2.0–2.2, grey or brown, 1–2 steps, a sheet-metal canopy 1.2 × 0.8 on rods, a lamp above; basement doors down 4–6 steps in a railed pit, one per ≈ 30 m of wall |
| external lift shafts | added 1960s–1980s against a stair axis: tower 1.8–2.2 × 1.8–2.4 in plan up to the eaves plus a 2.5 m machine room; glazed steel frame .4, plastered brick in the wall colour .4, sheet metal .2; p = 0.25 per stair axis of a 5–6-storey house |
| drainpipes | every 8–12 m and in every inner corner; bare zinc; funnels and elbows as §2.5 |
| pipes and wires | yellow gas main (Ø 0.05–0.08) running horizontally at 2.5–3.5 m with risers between windows p = 0.6; cable bundles; ventilation ducts of cafés (galvanised, 0.3–0.5 square) climbing to the roof p = 0.1 |
| equipment | air-conditioner boxes 0.8 × 0.3 × 0.55 under 5–10 % of windows; satellite dishes on 3 %; window-ledge boxes; rare old wooden food cupboards under windows, some carved [S:FD] |
| balconies | p = 0.05 per wall; plain iron bars |
| rich exceptions | glazed-tile ("кабанчик") courtyard walls in cream or white on 10–15 % of art nouveau houses; a few preserve mosaic or painted trade signs [S:FD] |
| condition | tired .5, normal .4, fresh .1, drawn for the yard side of each house apart from its front and never better than the front (§2.8): soot and a wash under every sill, peeling to brick at the base and under eaves, green algae streaks below leaking pipes, tags and posters up to 2.2 m (30 % of arch passages). The paint keeps 68 % of the palette's saturation (measured, §2.8 point 6) |

### 6.3 What is on the ground

Historically more than half of the yards were cobbled, asphalt arrived in the early 20th century, almost all were
lit; they held firewood sheds (some two-storey), carriage sheds, wells and pumps, stables and cowsheds at the
back; gates were locked at night [S:WD]. Today they hold garbage containers and parked cars and are poorly lit
[S:WK].

| item | rule [E] |
|---|---|
| surface | asphalt .85 (patched, sagging to a central drain grate, puddles when wet); concrete pavers .10; surviving granite setts or cobbles .05 (.10 inside arch passages) |
| covers | 2–5 cast-iron manhole covers per yard; pre-revolutionary and early Soviet covers survive mainly in courtyards [S:SB] |
| cars | fill 40–70 % of the free area, parked tight against walls |
| garbage | 2–5 wheeled containers (1.1 m³, green/blue/grey) or a three-sided mesh shelter: p = 0.7 for yards ≥ 150 m² |
| green | one or two trees (poplar, maple, lime) and a fenced flowerbed p = 0.4 for yards ≥ 250 m²; nothing grows in wells |
| furniture | bench p = 0.3; play equipment p = 0.4 for yards ≥ 500 m²; a wall lamp over each door |
| outbuildings | garages or sheds against a firewall p = 0.3; transformer substation p = 0.15; boiler house with chimney p = 0.05 (§3.15); former stable doors on a ground floor — wide plank doors 1.8 × 2.4 with vent holes [S:FD] p = 0.03 |
| light | very dark: ambient occlusion should be strong; walls light up only near the top |

### 6.4 Firewalls (exposed PARTY walls)

Where a neighbour is lower or missing, the party wall shows. Seen from any roof or open lot, these blind planes
with their pitched outlines are the city's second silhouette.

| aspect | rule [E] |
|---|---|
| extent | from the neighbour's roof (or the ground, if the neighbour is gone) up to this building's roof; thickness 0.5–0.65 |
| outline | follows the roof section exactly: for a two-slope roof parallel to the street the firewall is a house-shaped pentagon; add the crest (0.3–0.6 above the roof plane, sheet-metal cap) and 2–6 chimney stacks growing out of its top edge (stoves backed onto firewalls) |
| finish | courtyard-yellow plaster .40; unpainted grey cement render .25; bare dark-red brick with lighter repair patches .25; repainted in the street colour .07; mural or advertisement .03 |
| windows | none .80 [S:WD]; 1–4 small irregular openings (0.5–0.9 × 0.7–1.2) .17, some filled with Falconnier glass bricks — hollow bluish hexagonal blown-glass blocks used where ordinary windows were forbidden [S:FD]; a later full column of windows .03 |
| traces | the "ghost" of a demolished or lower neighbour (a lighter or darker patch with its roof line); rows of iron tie-plates at floor levels; vertical soot stains above flues; a sheet-metal flashing strip sealing the 0.1–0.5 m slit between two adjoining firewalls at the street line |

---

## 7. The present-day layer

Things the 20th and 21st centuries added to historic buildings. Without them the city looks like a museum model.
All [E].

| item | where | frequency |
|---|---|---|
| white plastic windows without glazing bars | street and yard | 55 % of windows; mixed with old brown frames on the same front |
| steel entrance doors with intercom panels | front and back doors | 55 % of doors |
| security grilles on ground-floor windows | non-shop ground floors, back streets | 30 % |
| air-conditioner boxes | street fronts (forbidden on listed fronts, present anyway) | 3–8 % of windows; yards 5–10 % |
| span-wire anchors | iron rosettes/hooks in the wall at 7.5–9 m (lamp cables: 9–11 m; street.md §6.5 and §6.2), every 25–35 m, on streets where lamps and tram/trolleybus wires hang from wires stretched between opposite facades | most central streets |
| cable bundles | along belt A and up drainpipes | 40 % of fronts |
| signs | in the sign band; small bracket signs with the bottom edge at least 2.6 m up; kinds, sizes and counts in street.md §4 | per shop |
| metal-clad mansards with roof windows | on top of pre-1917 houses | 15 % |
| scaffolding with green debris netting, timber pedestrian tunnel 2.2–2.5 high along the pavement, sometimes a printed banner of the facade | whole street front | 1.5 % of fronts at any time |
| protective netting or timber canopies under crumbling balconies and cornices | balconies | 3 % |
| graffiti tags and pasted notices up to 2 m; stickers on drainpipes | back-street ground floors, arch passages | 15 % of fronts, 30 % of passages |
| flag holders, alarm bells, CCTV domes, heritage plaques ("памятник архитектуры") | beside doors and arches | per building 0–3 |
| winter | icicles along eaves, snow on roofs, red-white tape fencing off the pavement under roofs being cleared | seasonal |

---

## 8. Street hierarchy modifiers

The same style looks different on Nevsky and in a lane. Classify each STREET edge from the nearest `Way`
(`k`, `w`, name) and from nearby water, then apply. All [E]. (The condition column is superseded by the shares of
§2.8 point 1, which were set against photographs.)

| street class | test | levels | richness | shops | condition | other |
|---|---|---|---|---|---|---|
| avenue | `k` primary/secondary, or `w` ≥ 14, or name contains "проспект" | pushes to the cap: 5–6 | +1 treatment step on every floor; balconies ×1.5; bay windows ×1.3; corner towers ×1.5 | 80–100 % of axes, plate glass | fresh .5 | banks, department stores, hotels with stone fronts appear (5 %) |
| Neva embankment | STREET edge within 80 m of the Neva / Bolshaya Neva | **lower**: 3–4 | palaces and mansions: porticos ×2, classicism/baroque prior ×2 | 0–10 % | fresh .6 | pinks, greens, blues more frequent (×2); long fronts |
| small rivers and canals (Fontanka, Moika, Griboyedov, Kryukov) | within 40 m of other water | 4–5 | baseline | 20–40 % | normal | the best-preserved eclectic and classicist mix |
| ordinary street | `k` tertiary/residential/unclassified, `w` 8–14 | baseline | baseline | 30–50 % | baseline | — |
| lane (переулок) | `w` < 8, `k` service/living_street, or name contains "переулок" | −1 | plain: the "rental barracks" flavour ×2; balconies ×0.5 | 10–20 % | tired .4 | arch passages more frequent; firewalls visible |
| square | edge faces an open area ≥ 60 m across | baseline | symmetric composition forced; centre accent | by context | fresh .5 | — |

Rule of proportion: on planned classical streets the cornice height roughly equals the street width (Rossi's
street is the textbook case, usually quoted as 22 m wide, 22 m high and 220 m long; the three figures are the
ones every reference repeats and `landmarks-info.json` shows them to the player); on ordinary 19th-century
streets the houses are 1.2–2 × taller than the street is wide, which is what makes the "corridor" [E]. That
ratio is an estimate from the look of the old lanes, and it contradicts the letter of the 1844 rules (height not
above the street width, see §1 point 2). How the rule was applied on narrow lanes was not checked, so keep the
ratio as an estimate and do not push it above 2.

---

## 9. Choosing a style when the year is unknown

Only 6 983 of the 25 192 OSM buildings in the bbox (28 %) can be dated from `start_date` or by joining the
housing registry [D]. The rest — mostly untyped `building=yes` (13 158, median 3 levels, 1 936 of them under
60 m²) — need the procedure below. Context: the city's heritage law treats every building built up to 1917 in the
central districts as historic [S:F25]; about 12.3 thousand buildings city-wide are registered as pre-1918
[S:DP24]; about 5 660 of the dated apartment houses inside the bbox are among them [D].

Order of evidence, strongest first: building type → year → series tag → `ar` tag → dated neighbours → grid prior
× likelihoods.

**For `spb` this choice is already made in the data.** `cities/spb/enrich.json` gives `ar` to all 25 192
buildings and a sourced year to 9 727 of them (`sources.md` §2, which supersedes the 28 % above). When a building
carries `ar`, use it and never re-derive a style from `yr`. The pipeline applied the year table of `sources.md`
§6.1, whose boundary years differ a little from §9.2 below; §9 stays as the fallback for a building without `ar`.

### 9.1 Type overrides (apply first)

| `k` (building=*) | style | note |
|---|---|---|
| `garage`, `garages`, `shed`, `kiosk`, `service`, `roof`, `guardhouse`, `toilets`, `garbage_shed`, `carport`, `hut`, `container` | `utility` | [D] 3 244 buildings |
| `yes` with area < 60 m² and `lv` ≤ 1 | `utility` | [D] ≈ 1 900 buildings |
| `industrial`, `warehouse`, `factory`, `manufacture`, `hangar`, `storage_tank`, `depot` | `industrial` | generation by era: historic → red-brick mill, soviet → concrete, modern → panel shed |
| `church`, `cathedral`, `chapel`, `mosque`, `synagogue`, `temple` | not covered here | landmark/sacral generator; fall back to the year table |
| `school` | by year; none: `stalinist` .45, `khrushchev` .30, `brick_style` .10, `soviet_modernism` .10, `contemporary` .05 | [D] 234 schools, median 4 levels, 1 190 m² |
| `kindergarten` | by year; none: `khrushchev` .55, `stalinist` .20, `soviet_modernism` .20, `contemporary` .05 | [D] 177, median 2 levels, 640 m² |
| `hospital`, `university`, `college`, `barracks`, `fire_station` | by year; pre-1917 → `brick_style` .5, else as year table | |
| `office`, `commercial`, `retail`, `hotel` | year table or §9.4, with `contemporary` ×2.5 and `soviet_modernism` ×2 when the roof is tagged flat | [D] offices: median 4 levels, 1 070 m² |

### 9.2 Year → style

Probabilities [E], checked against the OSM `building:architecture` tags of dated buildings [D] (e.g. 1933–1941:
29 Stalinist vs 13 constructivist tags; 1957–1970: 30 buildings still tagged Stalinist).

| `yr` | style probabilities |
|---|---|
| ≤ 1740 | `petrine_baroque` 1.0 — but if `lv` ≥ 4 the house was rebuilt: `classicism` .5, `eclectic` .5 |
| 1741–1765 | `baroque` .7, `classicism` .3 |
| 1766–1835 | `classicism` .85, `eclectic` .15 (refaced later); with `lv` ≥ 5: `classicism` .6, `eclectic` .4 |
| 1836–1850 | `eclectic` .65, `classicism` .35 (late, dry) |
| 1851–1869 | `eclectic` .95, `brick_style` .05 |
| 1870–1897 | `eclectic` .88, `brick_style` .12 |
| 1898–1904 | `eclectic` .48, `art_nouveau` .40, `brick_style` .10, `neoclassical_revival` .02 |
| 1905–1910 | `art_nouveau` .55, `eclectic` .22, `neoclassical_revival` .13, `brick_style` .10 |
| 1911–1916 | `neoclassical_revival` .40, `art_nouveau` .40, `eclectic` .13, `brick_style` .07 |
| 1917 exactly | registry placeholder for "pre-revolutionary" (633 of 7 723 records [D]): treat as unknown, §9.4 restricted to classes B, C, D |
| 1918–1924 | almost nothing was built: as 1911–1916 |
| 1925–1932 | `constructivism` .9, `stalinist` .1 |
| 1933–1936 | `stalinist` .55, `constructivism` .45 |
| 1937–1954 | `stalinist` 1.0 |
| 1955–1958 | `stalinist` .6 (stripped variant), `khrushchev` .4 |
| 1959–1962 | `khrushchev` .85, `stalinist` .15 (stripped, finished late) |
| 1963–1970 | `khrushchev` .95, `soviet_modernism` .05 (non-residential types: `soviet_modernism` .6) |
| 1971–1991 | `soviet_modernism` 1.0 (5-floor brick houses of 1971–1975: `khrushchev` .3) |
| ≥ 1992 | `contemporary` 1.0 |

### 9.3 Tags → style

`design:ref` (813 buildings in the bbox [D]): map by the table in §4.

`building:architecture` values actually present in the extract [D], including misspellings:

| value(s) | style |
|---|---|
| `baroque`, `rococo` | `petrine_baroque` if `yr` ≤ 1740, else `baroque` |
| `classicism`, `neoclassicism`, `empire` | `classicism`; but `neoclassical_revival` if `yr` ≥ 1898 or (no year and `lv` ≥ 6); `stalinist` if `yr` 1933–1960 |
| `retrospectivism` | `neoclassical_revival` |
| `eclectic`, `historicism`, `neo-baroque`, `neobarocco`, `neo-renaissance`, `neo-gothic`, `pseudo-russian`, `neorussian`, `neo-byzantine`, `moorish_revival`, `egyptian_revival` | `eclectic` |
| `brick style`, `brick_style`, `brick` | `brick_style` |
| `art_nouveau`, `nothern_modern`, `northern_modern`; `modern` when `yr` < 1918 | `art_nouveau` |
| `constructivism`, `functionalism`, `new_objectivity`; `postconstructivism` when `yr` ≤ 1933 | `constructivism` |
| `stalinist_neoclassicism`, `art_deco`, `postconstructivism` (later) | `stalinist` |
| `modern` (`yr` ≥ 1955 or none), `brutalist`, `international_style` | `khrushchev` if `lv` ≤ 5 and `yr` ≤ 1970, else `soviet_modernism` |
| `postmodern`, `contemporary`, `high-tech`, `neoconstructivism`, `deconstructivism`, `neo-futurism` | `contemporary` |

When `yr` and `ar` disagree by more than 15 years, trust `yr`: the `stalinist_neoclassicism` tag is over-used
(406 buildings; of the 238 that can be dated, 15 are from before 1918 and 34 from after 1956 [D]).

### 9.4 No year, no tag: location prior × likelihoods

Period classes used below:

| class | years | styles it splits into (§9.5) |
|---|---|---|
| B | ≤ 1835 | classicism (+ the few baroque) |
| C | 1836–1897 | eclectic, brick style |
| D | 1898–1917 | art nouveau, late eclectic, neoclassical revival, brick style |
| E | 1918–1932 | constructivism |
| F | 1933–1956 | stalinist |
| G | 1957–1970 | khrushchev |
| H | 1971–1991 | soviet modernism |
| I | 1992– | contemporary |

```
1. local  = dated buildings (yr known and != 1917, not utility/industrial) within 120 m;
            weight 1/(20 + distance_m); if >= 4 found, prior_local[class] = normalised weight sums
2. cell   = §12 row for (floor(e/1000), floor(n/1000))            // e, n in metres from the origin
3. prior  = 0.7*prior_local + 0.3*cell        (cell only, when fewer than 4 dated neighbours)
4. if `era` was resolved from real evidence: zero the classes outside it
            (historic -> B,C,D; soviet -> E,F,G,H; modern -> I)
5. post[class] = prior[class] * L_levels[class][lv] * L_roof * L_holes * L_area * L_storey * L_slab * L_party * L_material
            (skip any factor whose input is missing)
6. sample the class from post with the building-seeded RNG, then split into a style (§9.5)
```

A building with no STREET edge (a courtyard wing) takes the class of the nearest dated building on the same
block without sampling: wings were built with, or soon after, the front house.

**L_levels** — P(levels | class), % of apartment houses of that class [D] (n: B 385, C 1 520, D 1 641, E 58,
F 345, G 602, H 112, I 351). Use a floor of 0.3 % for empty cells.

| class | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8–9 | 10–12 | 13+ |
|---|---|---|---|---|---|---|---|---|---|---|
| B | 2.1 | 7.0 | 24.4 | 41.0 | 19.5 | 4.9 | 0.5 | 0 | 0 | 0 |
| C | 1.6 | 3.8 | 15.4 | 44.7 | 28.9 | 4.3 | 0.8 | 0.1 | 0 | 0 |
| D | 2.1 | 2.2 | 7.1 | 21.1 | 39.4 | 22.5 | 5.1 | 0.3 | 0.1 | 0 |
| E | 5.2 | 3.4 | 6.9 | 34.5 | 46.6 | 1.7 | 1.7 | 0 | 0 | 0 |
| F | 3.2 | 3.5 | 14.5 | 11.9 | 51.9 | 11.9 | 2.3 | 0.9 | 0 | 0 |
| G | 2.7 | 1.7 | 1.0 | 2.2 | 70.4 | 4.5 | 4.8 | 9.3 | 3.3 | 0.2 |
| H | 4.5 | 0 | 3.6 | 7.1 | 12.5 | 11.6 | 8.0 | 23.2 | 5.4 | 24.1 |
| I | 3.7 | 4.0 | 4.0 | 4.3 | 12.5 | 12.8 | 12.5 | 21.7 | 12.3 | 12.3 |

Reading it: 3–4 levels says "before 1898"; 6–7 says "1898–1917 or later"; exactly 5 is uninformative inside the
old core and says "khrushchev" outside it; 8 or more means after 1957 without exception.

**Other likelihood factors**

| factor | test | B | C | D | E | F | G | H | I | mark |
|---|---|---|---|---|---|---|---|---|---|---|
| L_roof | roof **tagged** flat (share of flat roofs per class, %) | 6 | 5 | 6 | 21 | 4 | 43 | 82 | 81 | [D] |
| | roof tagged pitched | 94 | 95 | 94 | 79 | 96 | 57 | 18 | 19 | [D] |
| L_holes | footprint polygon has an inner ring (courtyard) | 28 | 21 | 19 | 3 | 0.5 | 0.3 | 0.3 | 8 | [D] share with holes, % |
| | no inner ring | 72 | 79 | 81 | 97 | 99.5 | 99.7 | 99.7 | 92 | [D] |
| L_area | footprint ≥ 3 000 m² (share of the class, %) | 2 | 2 | 2 | 6 | 2 | 1 | 9 | 20 | [D]; below 3 000 m² area says almost nothing — skip |
| L_storey | `h` and `lv` both from tags and `h / lv` ≥ 3.7 | ×2 | ×2 | ×2 | ×0.7 | ×1 | ×0.1 | ×0.1 | ×0.4 | [E] |
| | `h` and `lv` both from tags and `h / lv` ≤ 3.0 | ×0.1 | ×0.1 | ×0.1 | ×1 | ×0.3 | ×3 | ×3 | ×2 | [E] |
| L_slab | no hole, area / min. bounding rectangle ≥ 0.97, width 11–15 m, length ≥ 3.5 × width | ×0.3 | ×0.3 | ×0.3 | ×1 | ×1 | ×4 | ×2 | ×0.7 | [E], from [D]: median rectangularity G 1.00, others 0.69–0.88 |
| L_party | at least one PARTY edge | ×2 | ×2 | ×2 | ×0.7 | ×1 | ×0.15 | ×0.2 | ×0.8 | [E] |
| | free-standing, no PARTY edge | ×0.6 | ×0.6 | ×0.6 | ×1.2 | ×1 | ×1.5 | ×1.5 | ×1.1 | [E] |
| L_material | `m`/cladding = panel | 0 | 0 | 0 | 0 | ×0.2 | ×3 | ×3 | ×0.5 | [E] |
| | glass / metal cladding | 0 | 0 | 0 | 0 | 0 | ×0.1 | ×1 | ×5 | [E] |

Apply L_roof only when the roof shape came from an OSM tag; the pipeline's own default (hipped for historic, flat
for modern) carries no information.

### 9.5 Class → style

| class | style split [E] |
|---|---|
| B | `classicism` .90, `eclectic` .05 (refaced), `baroque` .04, `petrine_baroque` .01; with `lv` ≥ 5: `classicism` .6, `eclectic` .4 |
| C | `eclectic` .88, `brick_style` .08, `classicism` .04 |
| D | `art_nouveau` .45, `eclectic` .30, `neoclassical_revival` .17, `brick_style` .08. With `lv` ≥ 6: .50 / .15 / .30 / .05. With `lv` ≤ 4: .40 / .45 / .05 / .10. On Petrogradsky Island multiply `art_nouveau` by 1.2 and renormalise |
| E | `constructivism` .9, `stalinist` .1 |
| F | `stalinist` 1.0 (`lv` ≤ 3 and footprint 350–600 m²: the "German cottage" variant) |
| G | `khrushchev` .93, `soviet_modernism` .07; with `lv` ≥ 9: .6 / .4 |
| H | `soviet_modernism` 1.0 |
| I | `contemporary` 1.0 |

### 9.6 District summary

Shares of period classes among dated apartment houses [D] (cells grouped by hand; the `d` column of §12 says which
cell belongs to which district). `ind` = industrial share of all building footprint area.

| district | n | B | C | D | E | F | G | H | I | ind | reads as |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `ADM` Admiralty core and Nevsky to the Fontanka | 558 | 34 | 48 | 15 | 1 | 1 | 0 | 0 | 1 | 0 | classicism + eclectic, 4 floors, palaces on the Neva |
| `KOL` Kolomna, Sennaya, Izmailovsky | 1 357 | 18 | 52 | 25 | 0 | 1 | 1 | 1 | 2 | 2 | eclectic with a classicist base; lower and shabbier in Kolomna |
| `LIT` Liteyny, Vladimirsky, Peski, Ligovka | 1 804 | 5 | 47 | 38 | 0 | 2 | 2 | 1 | 4 | 2 | dense eclectic and art nouveau rental houses, 5–6 floors, deep wells |
| `SMO` Smolny and the Neva bank down to the Lavra | 119 | 0 | 19 | 20 | 2 | 25 | 9 | 1 | 24 | 12 | mixed: Stalinist blocks, factories, new elite housing |
| `VOE` Vasilievsky Island east, Strelka to about the 16th Line | 730 | 10 | 39 | 42 | 1 | 2 | 2 | 2 | 4 | 1 | eclectic and art nouveau on a rigid grid of "lines"; classicism on the embankments |
| `VOW` Vasilievsky west, Gavan, Dekabristov Island | 407 | 0 | 2 | 28 | 3 | 14 | 34 | 8 | 11 | 4 | Soviet slabs with pockets of 1900s houses |
| `PET` Petrogradsky Island | 1 061 | 0 | 11 | 66 | 2 | 6 | 4 | 1 | 10 | 6 | the art nouveau city: 5–6 floors, bay windows, towers |
| `ISL` Krestovsky, Kamenny, Petrovsky islands, north Aptekarsky | 103 | 0 | 6 | 23 | 2 | 5 | 3 | 0 | 61 | 9 | parks, new elite complexes, a few villas |
| `VYB` Vyborg side: Finlyandsky station, Sampsonievsky, Lesnoy | 212 | 7 | 19 | 35 | 8 | 10 | 5 | 2 | 13 | 21 | factories, brick style, constructivist estates, scattered 1900s houses |
| `OKH` Polyustrovo and Okhta, the right bank | 692 | 0 | 1 | 4 | 0 | 22 | 59 | 8 | 7 | 14 | Khrushchev slabs and Stalinist avenues; no old city |
| `OBV` Obvodny canal belt and south, plus the shipyards | 526 | 1 | 29 | 39 | 4 | 5 | 8 | 2 | 12 | 13 | late rental houses between factories, rail yards and new housing |

---

## 10. What varies between neighbouring houses

A real street front is a row of unrelated decisions. Sample each of these independently per building, then apply
the anti-repetition rules.

| parameter | variation |
|---|---|
| level count | from data; when generated, by L_levels of the class. In the old core a typical run is 4, 5, 4, 3, 5, 5, 6, 4 — not 5, 5, 5, 5 |
| cornice height | follows `h`; adjacent cornices coincide (± 0.3 m) with p ≈ 0.15 only; steps of 0.5–4.5 m are the rule; each step exposes a strip of firewall |
| floor heights | middle floor `f` jittered ± 6 % and different `g`/`b` ratios per building → **belts, sills and window heads never line up across a party line** |
| plinth height | 0.5–1.2, independent |
| axis pitch and count | style range ± 8 %; window columns do not continue from house to house; 5–15 axes |
| composition | symmetric or not, risalits or not, position of the arch and the door |
| wall colour | never the same palette id as a neighbour; different hue family p = 0.8 |
| relief colour option | D1…D6 per style weights |
| flavour and per-floor treatments | adjacent buildings must not share the same tuple (style, flavour, cornice id, floor-2 treatment); retry the seed stream up to 3 times |
| rustication | type, course height, how many floors it covers (1 or 2) |
| cornice | profile id and projection 0.45–1.0 |
| balconies and bays | count, floors, width, railing pattern (keep 6–10 railing patterns per style and never use one on two adjacent houses) |
| roof | colour id, pitch ± 4°, number and size of chimneys and dormers, presence of a mansard |
| condition | fresh / normal / tired independently; but with p = 0.3 a run of 2–4 adjacent fronts is fresh together (repainted in one campaign) |
| window frames | white-plastic share per building 20–90 % |
| ground floor | shops or flats, sign style, grilles, steps up or down |
| the party line itself | a visible vertical joint 0.02–0.05 wide, a pair of drainpipes (one per house), a jump in plinth height, belt courses that stop dead |

What must **not** vary along a pre-1917 street: the building line, plastered masonry as the material, vertical
window proportions, the presence of a plinth and a crown cornice, the pastel palette, roof pitch class.

Exceptions — ensembles: rows built to one design (barracks, market arcades, Rossi's street, paired houses on a
square, Stalinist avenue fronts) repeat exactly. Detect them from identical `yr` + `ar` + levels on adjacent
footprints or a shared name, and reuse one seed.

---

## 11. Sources

Read for this document on 2026-12-14. "via search summary" means only the search engine's digest of the page was
seen, not the page itself — treat those as weaker.

| key | source | what it gave |
|---|---|---|
| WD | ru.wikipedia.org/wiki/Доходные_дома_в_Санкт-Петербурге | storey heights in arshins/metres; 1857 courtyard, wing-distance, passage and light-well rules; floor hierarchy; plot structure; courtyard contents and surfacing; plain ochre yard wings; blind firewalls; stoves; housing statistics |
| WK | ru.wikipedia.org/wiki/Двор-колодец | how plots were built up; arches; through-courtyards; present use |
| DP21 | dp.ru/a/2021/04/30/Paradnaja_stolica_stroite | height cap = Winter Palace cornice, 11 sazhens (23.4 m), "from 1841, to 1917"; 30 sq. sazhen courtyard; red-line and masonry rules; mansards, bay windows and turrets as ways round the cap |
| FH | fontanka.ru/longreads/68673115/ | 1844 decree of Nicholas I, in force "until 1905"; churches and small turrets as exceptions |
| DP20 | dp.ru/a/2020/03/29/JEtalonnie_koleri | Leningrad palette of 40 colours (1966) from 300 samples; КГА extension to > 100 colours in NCS; pastel principle; historical colours of Smolny, the Winter Palace, Rossi's buildings |
| AC | archi.capital/news/73 | 40 + 74 = 114 colours (2020) |
| 1817 | itpgrad.ru presentation "Колористический облик города" (E. Neverova), quoting point 46 of the 1817 decree; the same list in a search summary of vestnik.tsuab.ru | the eight permitted colours |
| SO | sobaka.ru/city/restorations/199824 | colour by period: blue/green baroque, yellow/terracotta classicism, colourless constructivism, restrained Stalinist palette |
| DP26 | dp.ru/a/2026/04/20/peterburgskij-fasad-iskusstvo | ≈ 14 000 historic buildings; colour forms from КГИОП/КГА; stratigraphic scrapes; terrazzite and "шуба" textures; lime and silicate paints |
| SW | smway.ru (a consultancy; via search summary) | what a колерный бланк fixes |
| SB | skillbox.ru/media/design/progulki-po-peterburgu-detali-starogo-goroda/ | doors and transoms, gates and their inscriptions, canopies, bell recesses, boot scrapers, roll shutters, number plates, manhole covers |
| FD | fontanka.ru/2022/10/12/71718491/ | well courtyards 5–7 storeys; ≈ 4.26 m minimum gap; Falconnier glass bricks; stable doors; under-window cupboards; painted signs and mosaics in yards |
| FD2 | fontanka.ru/longreads/68646925/ (via search summary) | courtyard typology |
| WP | ru.wikipedia.org/wiki/Петровское_барокко | two-colour red/white scheme, pilaster strips, eared surrounds, rusticated corners, steep broken hipped roofs, examples |
| WN | ru.wikipedia.org/wiki/Северный_модерн | granite plinths, textured plaster and brick, bays and balconies as the main plastic means, architects and addresses |
| WB | ru.wikipedia.org/wiki/Кирпичный_стиль | unplastered brick, glazed tile and terracotta, architects, building types |
| WA | ru.wikipedia.org/wiki/Авангард_в_архитектуре_Ленинграда | constructivist building types, addresses and dates |
| WS | ru.wikipedia.org/wiki/Сталинка | ceilings ≥ 3.0 m, storeys, brick walls 0.65 m, pitched roofs, balconies, Leningrad series |
| WH | ru.wikipedia.org/wiki/Хрущёвка (full text) | ceilings 2.5 m, 2.6/3.2 m wall pitch, panel look, tile sizes, painted ends, balcony screens, raised ground floor, open-row layout |
| OSM | wiki.openstreetmap.org/wiki/RU:Санкт-Петербург/Серии_домов and Key:building:architecture | Leningrad housing series with years, floors, materials; documented `building:architecture` values |
| ENC | encspb.ru (via search summary) | Putilov limestone from the early 18th c., granite from the 1760s |
| AN | pages of t-j.ru and kudago.com about individual art nouveau houses (via search summary only) | art nouveau examples: red Gangut granite with turquoise majolica, bay windows, variety of window shapes |
| MF | bigenc.ru article on V. P. Stasov (via search summary) | the 1809–1812 albums of approved model facades |
| DP25 | dp.ru/a/2025/05/30/vot-jeto-kino-peterburgskie (via search summary) | a 7 m high carriage arch |
| F25 | fontanka.ru/2025/01/16/74995772 | heritage law: buildings up to 1917 in the centre (1957 on the periphery) are historic |
| DP24 | a search summary crediting «Деловой Петербург»; the result list held dp.ru/a/2024/07/25/v-peterburge-prodajutsja-kvartiri, which is probably the article | 12.3 thousand buildings registered as built up to 1917 |

Not reachable from this environment (so not used): kgainfo.spb.ru (official КГА palette), gov.spb.ru (annex with
the protection-zone regimes of Law 820-7: height limits by zone, roof-pitch and material rules), citywalls.ru
(per-building style database), cyberleninka.ru and vestnik.tsuab.ru (papers on rental-house typology and on the
1817 decree), a scanned СПбГАСУ paper on the stages of residential development.

---

## 12. Data: period prior by 1 km cell

Computed from the construction years of 7 569 geocoded apartment houses [D]. Cell indices are `ce = floor(e /
1000)`, `cn = floor(n / 1000)` with `e`, `n` in metres east/north of the city origin (59.93903 N, 30.31577 E). `d`
= district code of §9.6; `n` = dated houses in the cell; `B…I` = percent per period class (§9.4), smoothed toward
the 3 × 3 neighbourhood with a weight of 8 virtual houses, so cells with small `n` mostly show their surroundings;
`ind` = percent of all OSM building footprint area in the cell that is industrial/warehouse/hangar. Houses dated
exactly 1917 were spread over B, C, D in proportion. Two cells with almost no buildings (−5,−3 and 6,0) are
omitted: use the nearest row. Five fringe cells (−5,2; −5,3; −5,4; −4,−3; 6,−3) carry the code of the adjacent
district but were not part of its row in §9.6.

```csv
ce,cn,d,n,B,C,D,E,F,G,H,I,ind
-5,4,ISL,0,2,7,21,0,1,7,0,62,0
-4,4,ISL,5,0,2,14,1,0,3,0,80,0
-3,4,ISL,0,0,6,27,1,4,7,0,55,0
-2,4,ISL,2,0,4,55,3,8,4,1,25,0
-1,4,ISL,7,0,3,32,9,33,3,1,19,16
0,4,ISL,6,1,4,33,3,7,3,1,48,7
1,4,VYB,13,2,7,15,17,18,18,1,22,7
2,4,VYB,2,2,6,17,15,9,21,13,17,10
3,4,VYB,12,0,1,2,3,2,25,13,54,1
4,4,OKH,46,0,0,2,1,3,68,13,13,0
5,4,OKH,23,0,0,0,0,1,61,26,12,0
6,4,OKH,4,0,1,1,0,0,71,20,7,0
-5,3,ISL,0,1,5,16,0,1,5,0,72,0
-4,3,ISL,12,0,3,25,1,0,9,0,62,1
-3,3,ISL,41,0,1,29,2,0,5,0,63,0
-2,3,PET,23,0,13,39,0,11,11,0,26,18
-1,3,PET,117,0,5,55,4,10,4,2,20,3
0,3,PET,10,0,9,56,1,15,2,1,16,9
1,3,VYB,25,4,14,51,7,5,7,0,12,9
2,3,VYB,2,3,20,38,9,8,7,2,13,11
3,3,VYB,25,0,2,12,34,17,28,2,5,36
4,3,OKH,93,0,1,1,2,5,82,6,3,2
5,3,OKH,45,0,0,0,0,1,77,11,11,5
6,3,OKH,3,0,1,1,0,6,66,21,5,0
-5,2,ISL,0,0,1,20,3,5,30,17,24,0
-4,2,ISL,8,0,3,12,1,2,10,4,68,21
-3,2,PET,42,0,13,37,2,3,15,0,30,20
-2,2,PET,198,0,5,73,0,3,5,1,13,6
-1,2,PET,298,0,9,75,2,7,3,0,4,1
0,2,PET,100,0,6,69,3,8,3,3,8,6
1,2,VYB,15,2,15,48,1,12,1,0,21,16
2,2,VYB,29,2,20,61,1,10,1,0,5,18
3,2,VYB,12,1,36,34,2,3,14,6,4,64
4,2,OKH,10,0,2,3,1,11,65,3,15,61
5,2,OKH,83,0,0,0,0,17,62,16,5,0
6,2,OKH,3,0,2,4,0,24,59,6,5,0
-5,1,VOW,58,0,0,6,0,8,44,32,10,0
-4,1,VOW,37,0,4,44,7,3,23,1,18,6
-3,1,ISL,22,0,29,37,0,4,1,0,29,17
-2,1,PET,98,0,24,62,1,5,3,0,5,2
-1,1,PET,134,0,18,69,0,4,3,1,5,2
0,1,PET,41,2,22,50,2,9,4,0,11,1
1,1,VYB,17,44,17,25,4,5,0,0,5,4
2,1,VYB,60,8,36,39,0,11,0,0,6,1
3,1,SMO,19,2,15,40,0,5,13,4,21,19
4,1,SMO,10,0,4,11,0,11,12,2,60,0
5,1,OKH,146,0,5,10,0,57,19,3,6,6
6,1,OKH,4,0,2,5,0,25,59,5,4,44
-5,0,VOW,58,0,0,3,0,3,64,15,15,0
-4,0,VOW,38,0,13,63,0,1,3,1,19,8
-3,0,VOE,305,0,33,58,0,1,2,1,5,1
-2,0,VOE,189,9,53,33,0,0,0,1,4,0
-1,0,ADM,0,19,38,35,1,2,1,1,3,0
0,0,ADM,53,35,42,16,3,2,0,0,2,0
1,0,ADM,192,27,54,17,0,1,0,0,1,0
2,0,LIT,268,9,49,37,0,2,0,0,3,0
3,0,LIT,113,0,17,58,0,7,10,1,7,0
4,0,SMO,34,0,18,36,5,22,10,0,9,4
5,0,OKH,45,0,1,13,0,20,53,4,9,11
-5,-1,VOW,107,0,2,30,1,20,39,4,4,0
-4,-1,VOW,68,0,5,25,11,21,26,2,10,1
-3,-1,VOE,141,8,33,38,3,5,5,5,3,0
-2,-1,VOE,95,44,40,13,1,1,0,0,1,2
-1,-1,ADM,88,37,52,11,0,0,0,0,0,0
0,-1,ADM,90,43,41,15,0,0,0,0,1,0
1,-1,ADM,135,33,45,16,2,1,0,0,3,0
2,-1,LIT,285,4,64,29,0,1,0,0,2,0
3,-1,LIT,294,0,39,49,0,3,2,2,5,5
4,-1,SMO,20,0,49,15,0,7,16,0,13,7
5,-1,OKH,46,0,5,5,0,11,53,8,18,5
6,-1,OKH,3,0,1,3,0,15,55,12,14,66
-5,-2,VOW,20,0,1,45,5,28,15,1,5,11
-4,-2,VOW,21,1,5,52,1,24,8,1,8,7
-3,-2,OBV,8,20,27,21,26,2,2,1,1,10
-2,-2,KOL,160,15,52,27,0,3,1,1,1,7
-1,-2,KOL,256,35,52,8,1,0,1,2,1,0
0,-2,KOL,151,35,44,18,0,0,1,0,2,0
1,-2,LIT,271,11,63,24,0,1,0,0,1,1
2,-2,LIT,132,6,57,30,0,1,0,1,5,1
3,-2,LIT,156,0,38,38,2,7,2,0,13,3
4,-2,SMO,16,0,18,10,0,54,11,0,7,0
5,-2,OKH,105,0,1,0,0,31,67,1,0,6
6,-2,OKH,12,0,1,1,0,8,82,6,2,0
-4,-3,OBV,0,2,22,41,5,11,12,3,4,0
-3,-3,KOL,65,5,46,44,0,3,2,0,0,8
-2,-3,KOL,290,14,54,27,0,1,1,1,2,1
-1,-3,KOL,194,12,59,24,0,1,1,2,1,1
0,-3,KOL,241,4,52,40,0,0,0,1,3,0
1,-3,LIT,167,5,41,45,1,1,4,1,2,2
2,-3,LIT,118,1,31,52,0,3,3,2,8,4
3,-3,SMO,7,1,20,34,0,4,1,0,40,13
4,-3,SMO,13,0,17,12,0,47,16,0,8,27
5,-3,OKH,21,0,2,3,0,12,82,0,1,3
6,-3,OKH,0,1,2,3,0,24,68,1,1,9
-5,-4,OBV,5,1,4,4,0,3,47,34,7,0
-4,-4,OBV,18,1,8,13,1,6,50,9,12,3
-3,-4,OBV,62,1,23,42,9,12,8,2,3,10
-2,-4,OBV,38,2,31,51,0,0,7,0,9,2
-1,-4,OBV,90,2,61,23,1,0,1,2,10,12
0,-4,OBV,110,0,40,36,4,3,4,1,12,8
1,-4,OBV,94,0,21,58,2,1,5,2,11,9
2,-4,OBV,33,0,25,57,0,1,8,0,9,16
3,-4,OBV,0,1,25,47,0,10,6,1,10,15
4,-4,OBV,0,1,9,12,0,23,41,0,14,19
5,-4,OBV,5,2,15,15,0,31,25,0,12,34
6,-4,OBV,1,3,18,18,0,10,46,0,5,7
-5,-5,OBV,0,1,6,6,0,5,52,18,12,0
-4,-5,OBV,0,0,15,42,6,9,18,5,5,1
-3,-5,OBV,21,0,11,71,5,5,5,1,2,0
-2,-5,OBV,9,0,17,24,8,8,31,1,11,1
-1,-5,OBV,8,0,21,16,1,1,3,1,57,4
0,-5,OBV,6,0,22,21,1,8,17,1,30,5
1,-5,OBV,1,0,24,41,2,4,5,1,23,22
2,-5,OBV,9,0,9,25,1,44,9,1,11,35
3,-5,OBV,2,1,15,34,0,24,19,0,7,3
4,-5,OBV,0,5,20,23,1,27,12,1,11,19
5,-5,OBV,0,4,32,27,0,19,3,1,14,67
6,-5,OBV,6,2,38,25,0,18,2,0,15,3
```

---

## 13. The most common mistakes

Check a generated street against this list before anything else.

1. **Gaps and free-standing boxes.** Historic houses with space between them, four decorated sides, front gardens,
   trees against the facade or porches on the pavement. They form one wall on the building line.
2. **One cornice line with aligned floors** along a whole street (it becomes a single slab) — or the opposite, a
   jagged skyline with 8–10-storey houses in the old core. Cornices sit at 14–23.5 m and step at every party line.
3. **The painted box.** Windows flush with the wall, no crown cornice, no plinth, a ground floor that repeats the
   upper floors. Reveals of 0.12–0.20, a cornice projecting ≥ 0.45 and a distinct base are the minimum geometry.
4. **Wrong roofs.** Steep tiled roofs, gables facing the street, a Parisian mansard on every house — or roofs
   like lids with no chimneys, firewall crests, dormers, edge rails or drainpipes. Roofs are low sheet metal, grey
   or oxide-red, eaves parallel to the street.
5. **Wrong colour.** Saturated or pure colours, white walls, a whole street in one yellow, everything freshly
   painted. Pastel, greyed, a different colour on every house, a quarter of the fronts tired.
6. **Bare brick or stone everywhere.** Painted plaster is the rule; brick belongs to the brick style, factories
   and firewalls, stone to plinths, portals and a few 1900s fronts.
7. **Decorated courtyards and windowed firewalls.** The yard is bare ochre plaster with irregular windows; party
   walls are blind.
8. **No carriage arches** — or an arcade on every axis. One arch per front, one axis wide.
9. **Wrong windows on pre-1917 fronts.** Square or horizontal openings, too much glass, shutters, flower boxes.
   Openings are about 1 : 1.8, in strict vertical axes, with piers about as wide as the windows.
10. **Over-dressing.** Balconies on every window, loggias, free-standing columns on ordinary houses, a tower on
    every corner, symmetry everywhere. A front has 0–6 small iron balconies; towers crown about a third of
    post-1880 corner houses; two thirds of art nouveau fronts are asymmetric.
11. **Soviet slabs treated like old houses**: forming a street wall, carrying cornices, or scattered through the
    old core. They stand free, in rows, in the outer districts.
12. **Moscow and provincial habits**: tent roofs and kokoshniks everywhere, onion domes or gilding on houses,
    wooden houses with carved frames, red-and-white "Naryshkin" brickwork.
13. **Copy-paste.** Neighbours sharing a colour, a floor line or a cornice; the same mask, railing and door on
    every house. Keep 6–10 variants of each ornament per style and never repeat one next door.
