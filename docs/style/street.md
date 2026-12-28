# The street environment and signage — Saint Petersburg

Generator specification for everything between the facades: plates and signs on the walls, lamps and wires, the
ground, embankments and bridges, street furniture and greenery. Written for the prop, road, embankment, bridge and
facade-detail generators. Companion to `docs/style/architecture.md` (the houses themselves); where the two touch
(shop fronts, drainpipes, courtyards) this document gives only what happens at pavement level and points there.

**Contents.** §0 how to read · §1 what makes the street look like Petersburg · §2 street tiers and the density
table · §3 address plates · §4 shop signs, awnings, basement shops · §5 plaques and small things on walls ·
§6 lighting and overhead wires · §7 embankments · §8 bridges · §9 the ground · §10 street furniture ·
§11 greenery and seasons · §12 palette · §13 geometry or texture · §14 common mistakes · §15 sources.

## 0. How to read this document

**Provenance marks.** Every number carries one of these. A table header with a mark applies to the whole table
unless a cell says otherwise.

| mark | meaning | trust |
|---|---|---|
| **[S:key]** | read on 2026-12-14 in a publication; key → §15 | fact |
| **[V:key]** | seen and measured by me on 2026-12-14 on a photograph listed in §15. Shapes, counts and proportions are real; absolute sizes come from a scale object in the same photo (a person, a storey, a brick) | shape exact, size ±15 % |
| **[N:std]** | a figure from a Russian national standard (GOST / SP) quoted from memory; the standard was not re-read for this document | very likely right; treat as an estimate |
| **[E]** | my own estimate from general knowledge of the city, not checked against a drawing or a photo today | sensible default, ±20 % |
| **[E−]** | an estimate I am unsure of. Fine as a fallback; a hand-built landmark should check a photograph first | low |

**Units and frame.** Metres. Heights are above the **pavement** (land, world y = `curbHeight` = 0.15) unless the
text says "above the roadway" (y = 0) or "above the water" (y = `waterLevel` = −2.6). Colours are sRGB hex for the
dry, overcast, daylight state; §12 gives wet and night variants.

**Inputs the generators have** (`docs/data-format.md`): `Way` (`k` highway class, `n` name, `ln` lanes, `w` width,
`s` surface, `ow`, `lit`, `br`, `tn`), `Rail`, `BridgePiece` (`n`, `k`, `L`, `rise`, `ax`), `Barrier`, `Prop`
(`tree`, `lamp`, `signal`, `crossing`, `bench`, `bin`, `bollard`, `postbox`, `flagpole`, `adcolumn`, `clock`,
`stop`, `subway`, `fountain`, `memorial`, `artwork`), `Poi` (`k`, `n`), water polygons (`k`, `n`), buildings with
wall flags (`2` STREET, `1` PARTY, `4` PASSAGE) and a style class. Rules below are written against those fields.
Where OSM maps an object (a lamp, a tree, a bench, a plaque), **use the mapped position** and take only the *look*
from this document; the placement rules are for filling what OSM does not map (`g: 1` synthesised props).

**Randomness.** Sample every probability with `core/rng.js` seeded from a stable id (building id, way id, tile
key). "p = 0.3" means 30 % of candidates. Ranges are uniform unless stated.

**Names.** Russian strings in `code font` are literal text to render. Latin transliteration on plates follows the
city practice seen on real plates: `БОРОВАЯ УЛИЦА` → `BOROVAYA ULITSA`, `ИТАЛЬЯНСКАЯ УЛИЦА` → `ITALYANSKAYA
ULITSA` [V:P5][V:P6] (ая → aya, ий → y, ь dropped, я → ya, ц → ts, х → kh, ж → zh, ч → ch, ш → sh, щ → shch,
ю → yu, ё → yo, э → e, ы → y).

---

## 1. What makes the street look like Petersburg

Sixteen invariants. The first nine are the ones a visitor would name.

1. **Granite everywhere at ground level.** Kerbs, embankment walls, parapets, bridge abutments, steps to the
   water, pedestals, bollards and the plinths of houses are pink-grey rapakivi granite. Concrete kerbs exist only
   in Soviet districts. [V:P1][V:P2][V:P3][V:P13]
2. **Water is fenced by iron between granite posts, and every waterway has its own pattern.** The Neva has no
   iron at all: a solid granite parapet. The Fontanka, the Moika and the Griboyedov Canal each have a different
   railing (§7.3). Getting these three right is worth more than any other single prop. [V:P1][V:P2][V:P3]
3. **Black address plates with an arched top**, in pairs (street above, number below), at first-floor sill height
   near the corner of every house; and here and there the older lit "house lantern" with the number on a glass
   prism (§3). [V:P5][V:P7][V:P10]
4. **A sky full of wires.** Paired trolleybus wires, tram wires, their span wires fixed to the house walls,
   lamps hanging on cables across narrow streets, and dozens of thin data cables slung from roof to roof.
   [V:P2][V:P10][V:P13][V:P14]
5. **Lamps on wires and walls, not on posts**, in the narrow streets; and on the parade streets tall black posts
   with white opal globes hanging from scrolled arms. [V:P9][V:P10][V:P14]
6. **Signs are separate letters on the wall**, in a band between the ground-floor windows and the first-floor
   sills, never a billboard, never on the roof. Maximum height 0.62 m, letters 0.55 m. [S:R40][V:P10][V:P14]
7. **Almost no street trees inside the old core.** Stone streets, then suddenly a dense garden behind a railing.
   Trees stand on boulevards, canal banks and squares, not along ordinary streets (§11.1).
8. **The street is flat.** The only slopes in the city are the humps of the bridges. Pavements are 0.15 m above
   the roadway everywhere.
9. **Bridges are low and each one is a character**: lions, griffins, sphinxes, horse tamers, towers with chains,
   obelisks with gilded balls (§8).
10. **Drainpipes empty onto the pavement** every 12–20 m; in winter each one grows an ice cone.
11. **Wheel-guard bollards** (cast iron or granite, 0.91 m tall) flank every carriage arch. [S:TJ]
12. **Asphalt pavements with granite kerbs** on ordinary streets; granite slabs only on the parade streets;
    big worn stone flags along the canal railings. [V:P2][V:P4][V:P14]
13. **Cars parked nose to tail along both kerbs** of every side street. [V:P2][V:P10]
14. **Steps down from the pavement** into semi-basement shops and bars (§4.6).
15. **Hanging baskets of petunias on the lamp posts** and beds of marigolds in the squares from late May to
    September. [V:P9][V:P14]
16. **Low light.** Overcast two days in three, white nights in June, dark by 16:00 in December, wet asphalt
    that mirrors the lamps half the year. The palette in §12 is deliberately greyed.

---

## 2. Street tiers and the density master table

### 2.1 Tier of a street

Every rule below refers to a tier. Compute it once per `Way` (pipeline or runtime), in this order:

| tier | name | test | what it looks like |
|---|---|---|---|
| **A** | parade | `n` in the list below | granite slab pavements, historic lamp posts, flower baskets, strict small signage, guard rails rare, tourists |
| **B** | main | not A and `k` ∈ {`primary`, `secondary`, `trunk`} or `ln` ≥ 4 or the way carries a tram/trolleybus route | asphalt, 4–6 lanes, modern masts doubling as wire poles, stops, traffic lights, full signage |
| **C** | ordinary | not A/B and `k` ∈ {`tertiary`, `residential`, `unclassified`} | 1–2 lanes between two rows of parked cars, asphalt pavements 1.5–3 m, lamps on cables or wall brackets |
| **D** | lane / yard | `k` ∈ {`service`, `living_street`} or `tn` = 1 | no kerb or a low one, patched asphalt, bins, no markings |
| **P** | pedestrian | `k` ∈ {`pedestrian`, `footway`, `path`} | slabs or gravel, benches, park lamps |
| **E** | Soviet district | tier B/C and more than half of the buildings within 40 m have style `khrushchev`, `soviet_modernism`, `stalinist` (free-standing) or `contemporary` | wide road, grass verge with trees between kerb and footway, concrete or steel masts, concrete kerbs |

Tier A names [E] (match on `n`, any spelling variant): `Невский проспект` (from Дворцовая площадь to площадь
Восстания; east of it Nevsky is tier B), `Дворцовая площадь`, `Дворцовый проезд`, `Дворцовая набережная`,
`Адмиралтейская набережная`, `Английская набережная`, `Университетская набережная`, `Адмиралтейский проспект`,
`Большая Морская улица` (Nevsky to Исаакиевская площадь), `Малая Морская улица`, `Большая Конюшенная улица`,
`Малая Конюшенная улица`, `Малая Садовая улица`, `Михайловская улица`, `Итальянская улица` (at площадь Искусств),
`площадь Искусств`, `Инженерная улица`, `Исаакиевская площадь`, `Сенатская площадь`, `площадь Островского`,
`улица Зодчего Росси`, `Казанская площадь`, `Миллионная улица`, `Биржевая площадь`, `Соляной переулок`,
`набережная канала Грибоедова` (Nevsky to the Church of the Saviour), `Конногвардейский бульвар`.

### 2.2 How much of everything — per 100 m of one side of a street

All [E] unless marked. "—" = do not place. Counts are means; sample Poisson or jittered regular spacing.

| item | A | B | C | D | E | notes |
|---|---|---|---|---|---|---|
| address plate sets | 1 per building + 1 per corner | same | same | 0.3 per building | same | §3; a building front is 18–35 m wide, so 3–5 sets per 100 m |
| shop / cafe signs | 9–12 | 6–9 | 2–5 | 0–1 | 1–3 | one per ground-floor tenant; use `Poi` first |
| bracket (console) signs | 3 | 2 | 1 | — | 0.3 | pharmacies crosses are 1 in 5 of them |
| awnings | 3 | 1.5 | 0.5 | — | 0.2 | |
| basement-shop stairs | 0.3 | 0.8 | 1.0 | 0.3 | — | pre-1917 fabric only |
| memorial plaques | 0.8 | 0.4 | 0.3 | — | 0.05 | plus all mapped `memorial` props with `t: plaque` |
| heritage-protection plaques | 1.2 | 0.5 | 0.3 | — | — | |
| carriage-arch bollard pairs | per arch | per arch (p 0.6) | per arch (p 0.5) | per arch (p 0.5) | — | §10.3 |
| drainpipe outlets | 5–8 | 5–8 | 5–8 | 6–10 | 0–2 | [S: architecture.md §1 item 9: every 12–20 m] |
| street lamps | 3.5 (posts) | 2.5–3.3 (masts) | 3–4 (cable or wall) | 1–2 (wall) | 2.5–3 | §6.3 |
| overhead span wires | 3–4 | 3–4 | 1 (lamp cables) | — | 3 | only where a trolleybus or tram route runs, except lamp cables |
| roof-to-roof data cables crossing | 1 | 2 | 4–6 | 2 | — | §6.6 |
| litter bins | 4 | 2.5 | 1.5 | 0.5 | 1 | one at every entrance of a public building [S:R961 2.3.5.7.6.1] |
| benches | 0.3 (squares only) | 0.1 | 0 | 0.2 (yards) | 0.5 | benches live in gardens and squares, not on streets |
| street trees | 0 (1.5 on boulevards) | 0.3 | 0.1 | 0.5 (yards) | 12–16 | §11.1; mapped `tree` props override |
| road signs | 4 | 5 | 3 | 0.5 | 3 | §10.9 |
| traffic signal heads | per crossing §10.8 | same | 0 | — | same | from `signal` props |
| manhole covers | 6 | 6 | 5 | 4 | 4 | §9.7; includes roadway and pavement |
| storm gratings at the kerb | 2 | 2 | 2 | 1 | 2 | |
| pedestrian guard rail, metres | 0–5 | 15–25 | 0 | — | 10 | at crossings and stops |
| city-format ad panels | 0.6 | 0.8 | — | — | 0.5 | §10.7 |
| planters / flower stands | 2 | 0.3 | 0.1 | — | — | May–September |
| hanging baskets on lamp posts | 1 per post | 0.2 per post | — | — | — | May–September [V:P9][V:P14] |
| summer cafe terraces | 1.5 | 0.5 | 0.4 | — | — | May–September, only where pavement ≥ 3.5 m |
| scooter / bike parking spots | 0.6 | 0.5 | 0.2 | — | 0.2 | May–October |
| flag brackets on facades | 2 per building | 2 per building | 1 per building | — | 1 per building | flags hung on holidays |
| parked cars (kerb occupancy) | 0–20 % | 30–50 % | 85–95 % | 40–60 % | 50–70 % | parallel parking [V:P2][V:P10] |

The embankments of the canals and small rivers (Griboedov, Moika, Fontanka, Kryukov, Pryazhka, the Swan and Winter canals) are tier A by their fronts and lamps, but their kerbs are parked like tier C: **both kerbs bumper to bumper, 92 % [E]** (the October photograph of the review of wave p1, taken on the Griboedov embankment by the Kazansky bridge; [V:P2]). The baked map gives such a narrow one-way embankment one row at most, so the second kerb gets its row at run time (`parking.lined` of the city module, read by `kerbOccupancy` and `parkingRows`): where the roadway has no room beside the lane the cars of that row stand half on the pavement, as they do there. They keep off the footway by the railing: no car of an added row stands within 2.2 m of the water (its middle; the shore field of the water answers). Where the map draws the roadway of an embankment narrower than the real 7 m and the footway by the railing is 1.3 m wide (the east bank of the Griboedov canal between the Italian bridge and the church), that kerb therefore stays free and only the kerb at the houses is lined: to line both there the roadway has to be re-baked at its real width.

---

## 3. House-number and street-name plates

The city treats these as a unified, obligatory element of every facade: "знаки адресации … размещение и внешний
вид должны быть унифицированными"; the kinds are number plates, street-name plates, street-name plates that also
give the house numbers of the block, and plates for stair and flat numbers [S:R961 2.3.5.8.12]. No other sign may
cover them [S:R961 2.3.5.8.9]. The rules give no dimensions; the sizes below are measured from photographs.

### 3.1 Catalogue

| id | type | era | share of buildings, historic core | share, tier E | source |
|---|---|---|---|---|---|
| `A` | **city standard**: dark navy plate with an arched top, white text, bilingual; separate number plate under it | c. 2000 → now | 0.68 | 0.25 | [V:P5][V:P10][V:P2]; shares [E] |
| `B` | **Leningrad house lantern**: black shield with a lit glass prism | 1930s–1950s design, still made and maintained | 0.07 (0.15 on tier A) | 0.01 | [V:P7] |
| `C` | **Soviet enamel plate**, black and white | 1950s–1980s | 0.06 (0.15 on the Petrograd Side) | 0.05 | [S:TJ] "many black-and-white Soviet plates remain on the Petrogradskaya side" |
| `D` | **district plate**: white with blue border and text | 1970s → now, housing estates | 0.01 | 0.55 | [V:P8] |
| `F` | **owner's own plate**: blue with white frame, coat of arms, business name | 1995 → now | 0.06 | 0.04 | [V:P6] |
| `E` | **pre-revolutionary** survivors and numbers worked into the architecture | before 1917 | 0.003 + see §3.6 | — | [S:SK] about a dozen historic plates survive |
| — | nothing (lost, hidden by scaffolding) | | 0.12 | 0.10 | [E] |

### 3.2 Type A — the city standard [V:P5]

Two enamelled steel plates, 2 mm thick with a rolled edge (model as a 0.012 m slab standing 0.02 m off the wall on
four screws), hung one under the other with a 0.02–0.04 m gap, centred on a common vertical axis.

**Name plate.**

| property | value |
|---|---|
| body | rectangle 0.75 wide × 0.365 high (aspect 2.05 : 1 measured; absolute size [E]: wider for long names, 0.75 / 0.95 / 1.20) |
| outline | the four corners are cut by concave quarter-circles, radius 0.03; the top edge rises in the middle into a low arch ("кокошник") 0.30 wide and 0.06 high, with a small concave shoulder each side |
| colour | very dark navy `#232B52` (range `#1B2140`–`#34407A`; old ones fade to `#3A4A85` and look black at dusk) |
| keyline | white line 0.006 wide following the outline, inset 0.015 |
| emblem | small white city emblem (the Admiralty ship) 0.05 wide in the arch [E−: I saw a white emblem there, not which] |
| line 1 | the proper name, `БОРОВАЯ`, white, bold upright grotesque capitals (Helvetica/Pragmatica Bold character, tight spacing), cap height 0.085, centred |
| line 2 | the type word, `УЛИЦА`, same face regular weight, cap height 0.038, centred, 0.02 under line 1 |
| line 3 | Latin transliteration of both, `BOROVAYA ULITSA`, light weight, cap height 0.02, centred, 0.015 under line 2 |
| text colour | `#F4F4F0` |

Which word goes large: the proper name. `ГРИВЦОВА` / `ПЕРЕУЛОК`, `НЕВСКИЙ` / `ПРОСПЕКТ`, `РЕКИ ФОНТАНКИ` /
`НАБЕРЕЖНАЯ`, `КАНАЛА ГРИБОЕДОВА` / `НАБЕРЕЖНАЯ`, `ИСКУССТВ` / `ПЛОЩАДЬ`, `7-я ЛИНИЯ` / `В.О.` [V:P5][V:P10 for
the first; the rest by analogy, E]. If line 1 is longer than 13 characters use the 0.95 or 1.20 body; never
shrink the letters below 0.065.

**Number plate**, two variants:

| variant | when | geometry | content |
|---|---|---|---|
| `A-sq` | p = 0.6 | square 0.36 × 0.36, same navy, same keyline, small round rosette-headed fixings at the four corners | number in bold capitals height 0.15, centred in the upper two thirds; under it `ЛИТ. А` (cap height 0.04) on 70 % of plates [V:P5] |
| `A-strip` | p = 0.4 | rectangle 0.62 × 0.20 | number, height 0.11, in the centre; at the left end a small arrow `◄` with the previous number on this side of the street, at the right end the next number with `►` (height 0.04) [V:P2, low resolution] |

Numbers: houses are odd on one side and even on the other (even on the left, odd on the right when walking in
the direction of increasing numbers, the rule since 1858 [S:TJ]). Corner houses carry both addresses as a
fraction on the number plate, main street first: `25/14`. Use the real `addr:housenumber` when the building has
one; otherwise interpolate along the way.

### 3.3 Type B — the Leningrad house lantern [V:P7]

The object that says "Leningrad" more than any other. One body, lit from inside after dark.

| part | geometry |
|---|---|
| body | black stamped-steel shield 0.46 wide × 0.52 high × 0.09 deep: flat top with chamfered upper corners, straight sides for the upper 45 %, then a full semicircle at the bottom (a "U" shield). A raised rim 0.03 wide runs round the whole outline. Colour `#1C1C1E`, satin |
| prism | in the upper 40 % a triangular lantern projects 0.14 from the body: two vertical glass faces 0.17 wide × 0.11 high meeting at about 100°, so that one face looks up the street and one down it. Each face: black ground, white house number, cap height 0.075. A small pitched metal cap covers the prism |
| lower panel | under the prism a glass panel shaped like a "D" lying on its back (flat edge up, 0.36 wide, semicircle below, 0.22 deep), black ground, white lettering |
| lower panel text | along the flat top edge the type word `УЛИЦА` in spaced capitals, cap height 0.028; in the centre the house number again, height 0.07; along the curved bottom edge the street name `БОЛЬШАЯ МОРСКАЯ` set on the arc, reading left to right along the outside of the curve, cap height 0.03 |
| typeface | a Soviet roman with bracketed serifs and strong contrast (the "Академическая / Обыкновенная" family character); numerals lining, with ball terminals |
| power | a grey corrugated conduit, 0.02 diameter, runs along the wall to the top of the body; draw it for 1.5–3 m to the nearest downpipe or window reveal |
| night | prism faces and lower panel glow warm white `#FFE9C0`, emissive about 1.5× a lit window; the black ground stays dark so only letters and numbers shine |

Hangs at the same height and position as type A. On type B buildings do not also hang type A.

### 3.4 Types C, D, F and the rest

| id | geometry | colours | text |
|---|---|---|---|
| `C` | name plate 0.60–0.90 × 0.22, number plate 0.26 × 0.22 or a circle 0.25 in diameter; flat enamel, slightly domed, chipped at the screw holes (draw 2–4 rust spots `#7A4A2A`) [E] | white `#EDEDE6` with black `#1A1A1A` text and a 0.008 black border (p = 0.6), or the reverse (p = 0.4) [S:TJ for "black-and-white"] | name in narrow sans capitals with the abbreviated type word: `УЛ. РУБИНШТЕЙНА`, `ПР. ДОБРОЛЮБОВА`, `ПЕР. ГРИВЦОВА`; no Latin |
| `D` | number plate 0.30 × 0.30, above the name plate 0.80 × 0.30, both with rounded corners r = 0.015 and a 0.008 blue border inset 0.01; the number plate sits *above* the name plate [V:P8] | white `#F2F2F2`, blue `#1F4FB0` | number bold, height 0.13, with `корп. 6` (0.04) under it; name plate: `улица` small in lower case top left (0.04), then the name in condensed capitals (0.075) |
| `F` | one plate 0.60 × 0.42 (aspect 1.4 : 1): white frame line, upper two thirds a blue field with the number (0.08) between the city coat of arms (red shield with crossed anchors, left) and the national tricolour (right), then the street in capitals (0.055) and its transliteration (0.03); lower third a white field with the business name in blue [V:P6] | blue `#3B4C9B`, white, red `#C8372D` | `ИТАЛЬЯНСКАЯ УЛИЦА` / `ITALYANSKAYA ULITSA` / `Бизнес-центр «…»` |
| panel number | on `khrushchev` and `soviet_modernism` blocks: the house number painted straight on the end wall or on the corner at 5–7 m, digits 1.0–1.5 high, black or dark blue on the panel colour, p = 0.35 [E] | | `16 к.6` |
| stair plate | over every stair door in a yard or on tier E fronts: 0.30 × 0.20, blue on white or white on blue, p = 0.7 [E] | | `ПАРАДНАЯ № 3` / `кв. 25–48` (the Petersburg word is парадная, never подъезд) |
| `E` | oval or round tin plate 0.30–0.35; or the number modelled in the stucco over the arch, set in mosaic, or cast into the iron gate leaf [S:TJ][S:SK] | repainted in the wall colour as often as not [S:TJ] | `№ 26`; before 1918 with the owner's name: `ДОМЪ ШРЕТЕРА` |

### 3.5 Where the plates hang

| rule | value | source |
|---|---|---|
| wall | a STREET edge only; never on a PARTY wall | |
| height | bottom edge of the lower plate 3.0–4.2 above the pavement; in practice the pair sits on the pier beside a first-floor window, its bottom resting on the belt course between ground and first floor (belt A of architecture.md §2.1) | [V:P2][V:P5][V:P10] |
| corner buildings | one set on each street front, 0.8–2.5 m from the corner, both at the same height | [V:P5][V:P10] |
| mid-block buildings | one set at the end of the front nearer to the lower house numbers, 0.6–1.5 m from the party line; if a carriage arch is within 4 m of that end, on the pier beside the arch instead (p = 0.4) | [E] |
| fronts longer than 60 m | a set at both ends | [E] |
| clearances | not on a window surround, pilaster or rusticated quoin if a plain pier exists within 2 m; never closer than 0.3 m to a drainpipe; signs and plaques keep clear of it | [S:R961] for "must not be covered"; rest [E] |
| lighting | type B is self-lit; type A is not lit and relies on the street lamps | [V:P10] |
| wear | 10 % hang 2–5° out of level; 15 % of type A are faded | [E] |

### 3.6 Other address-like things on walls (rare, cheap, convincing)

| item | description | how many | source |
|---|---|---|---|
| flood marks | small marble or metal plate, 0.25 × 0.15, fixed **at the level the water reached**: the 1824 flood was 4.21 m above datum and the 1924 flood 3.80 m, so the top edge of the plate sits at `waterLevel` + 4.21 = 1.61 above the roadway (1824) and at 1.20 (1924). Text `ВЫСОТА ВОДЫ / 7 НОЯБРЯ 1824 ГОДА` and `УРОВЕНЬ ВОДЫ / 23 СЕНТЯБРЯ 1924 г.`; on Vasilyevsky Island some are in German | about 50 in the whole city, most in the Admiralteysky district | [S:TJ] for heights, count and districts; wording [E] |
| levelling marks | cast-iron disc 0.09–0.12 in diameter on the plinth at 0.5–1.2, raised letters and a number | 1 building in 25 [E] | [S:SK] "round, palm-sized", 1872 and 1911 issues |
| insurance plaques | embossed tin oval or shield 0.25 × 0.20 at 4–5 m, `ЗАСТРАХОВАНО … ОБЩЕСТВО`, repainted in historical colours where restored | a few dozen; 1 building in 150 [E] | [S:F25i] volunteers returned two address plates and two insurance boards to four facades in 2025 |
| verst posts | not in the centre (they stand on the old roads south of it); do not place | — | [S:TJ] |

---

## 4. Shop and cafe signage

### 4.1 The rules of the city

| rule | value | source |
|---|---|---|
| zone | on the part of the facade belonging to the tenant or over its door, **between the windows of the ground and first floors**; where there is a semi-basement, also over the basement windows; all signs on one facade share **one horizontal axis** | [S:R961 2.3.5.8.6] |
| count | one sign per tenant per facade | [S:R961 2.3.5.8.7] |
| height of a wall sign | at most 0.62 m | [S:R40] |
| height of a sign made of separate letters | at most 0.55 m (central districts: Central, Admiralteysky, Vasileostrovsky, Petrogradsky; a later draft allowed 0.75 m in outer districts) | [S:R40]; the two limits 0.55 and 0.62 m were fact-checked against two reprints of the resolution text. Not settled: one summary extends the list of strict districts (Moskovsky, Pushkinsky, Petrodvortsovy, Kronshtadtsky) and one trade site reports a later amendment raising the 0.62 m limit to 0.8 m. For the historic centre keep 0.55 and 0.62 |
| what it may cover | nothing: no destroying or hiding facade detail; never over an address plate; at least 2 m from a memorial plaque or a road sign | [S:R961 2.3.5.8.2, .9] |
| roof signs | only where the whole building belongs to the sign's owner; in practice none in the old core except a few Soviet neon survivors | [S:R40] |
| pavement boards and flags | sandwich boards (штендеры) and flag poles in front of shops are banned; off the first-class streets a few stand all the same while the shop trades (§4.5.1) | [S:R40] |
| language | from 1 March 2026 the text must be in Russian (a registered foreign trademark may stand beside an equal Russian text) | [S:SMW] |
| typeface | the planning committee publishes a list of permitted faces; most businesses ignore it | [S:R40] |
| shared entrances | a common directory plate (указатель) beside the door for buildings with many tenants or tenants in the yard | [S:R961 2.3.5.8.8] |

### 4.2 What a generated sign is

Default, p = 0.75: **separate volumetric letters without a backing panel** [V:P10][V:P14].

| property | value [E unless marked] |
|---|---|
| cap height | 0.25–0.45 on tiers A and C, 0.35–0.55 on tier B; never above 0.55 [S:R40] |
| letter depth | 0.04–0.08 (channel letters); stand 0.03 off the wall on two thin horizontal rails 0.02 × 0.02 painted in the wall colour, or pinned directly |
| length | 40–75 % of the tenant's frontage, centred on the door or on the window group; clamp so it ends 0.3 m before any pilaster, drainpipe or plate |
| vertical position | centre line on the common axis of the building: midway between the top of the ground-floor openings and belt A; if that band is lower than cap height + 0.15, shrink the letters first, then move the sign into the top of the window opening (a transom sign) |
| case | capitals 70 %, lower case with an initial capital 20 %, script logotype 10 % |
| face colour by day | weights: white `#F2F0EA` 0.25, gold / brass `#B8923A` 0.20, black `#1D1D1D` 0.15, dark red `#8C1F24` 0.10, yellow `#F2C230` 0.08 [V:P2], blue `#2B5DAA` 0.07, green `#1F6B3A` 0.07, dark bronze `#5A4A36` 0.08. On a light wall drop white; on a dark wall drop black |
| night | 65 % are lit (85 % on tier A, 70 % on tier B, banks always): face-lit (the letter face glows its own colour, `emissive` = face colour × 2) or halo-lit (a soft glow on the wall behind dark letters, radius 0.15). Blue-white neon and warm white dominate [V:P10] |
| logo | 30 % have a round or square logo 1.0–1.2 × cap height before the first letter [V:P10] |

Other kinds:

| kind | p | geometry [E] |
|---|---|---|
| thin backing panel | 0.12 | a board the length of the sign, at most 0.62 high [S:R40], 0.03 thick, dark (`#1E1E1E`, `#2A2F3A`, `#3A2A22`, bottle green `#1F3A2C`) with gold or white letters; this is also the "old Petersburg" look used by bakeries, bookshops and antique dealers |
| lettering on the glass | 0.08 | gold-leaf or white vinyl capitals 0.10–0.18 high across the shop window at eye level or in the transom; cafes and barbers |
| painted fascia in the stucco | 0.03 | letters painted or raised in a recessed panel of the facade over the door; pre-1917 survivals and their imitations: `БУЛОЧНАЯ`, `АПТЕКА`, `КНИГИ` |
| Soviet neon survivor | 0.02 on tiers A/B | open glass-tube script on a steel frame, 0.6–0.9 high (older than the rule), cursive: `Булочная`, `Гастроном`, `Оптика`, `Аптека`, `Парикмахерская`; colours green `#39D98A`, red `#FF4A3D`, blue `#5AA9FF` |

**Bracket (console) signs** [E]: a flat double-sided panel or shaped emblem 0.50–0.70 × 0.50–0.70, 0.08–0.12
thick, hung from a wrought bracket so that its outer edge is at most 1.0 m from the wall and its bottom edge at
least 2.6 m above the pavement; on the same horizontal axis as the wall signs. Shapes: disc, square, shield,
pretzel (bakeries), boot, key, spectacles, and the **pharmacy cross**: a Greek cross 0.60 × 0.60, arms 0.20 wide,
green `#18A558` LED (red-orange on some chains [V:P10]), blinking pattern optional. One bracket sign per tenant
at most; p = 0.25 on tier A, 0.20 on B, 0.12 on C.

### 4.3 What the signs say

Use `Poi.n` whenever a POI lies within 6 m of the shop front; choose the generic word from `Poi.k` otherwise.
Chains and one-off names that exist in the city today (use as fallbacks, weights equal within a row) [E]:

| trade (`Poi.k`) | generic word (capitals) | real names seen in Petersburg |
|---|---|---|
| `shop:bakery`, `amenity:cafe` (bakery-cafes) | `БУЛОЧНАЯ`, `ПЕКАРНЯ`, `КОНДИТЕРСКАЯ` | Буше, Булочные Ф. Вольчека, Британские пекарни, Цех85, Север-Метрополь, Люди Любят |
| `amenity:cafe` | `КАФЕ`, `КОФЕЙНЯ`, `ПЫШЕЧНАЯ`, `ЧАЙНАЯ` | Шоколадница, Кофе Хауз, Больше Кофе!, Эрарта-кафе, Пышки |
| `amenity:fast_food` | `ШАВЕРМА`, `БЛИННАЯ`, `ПИРОГИ`, `СТОЛОВАЯ`, `ПЕЛЬМЕННАЯ`, `ЧЕБУРЕЧНАЯ`, `КУРА ГРИЛЬ` | Теремок, Штолле, Линдфорс, Марчеллис, Столовая № 1 |
| `amenity:restaurant` | `РЕСТОРАН`, `ТРАКТИР`, `ГРУЗИНСКАЯ КУХНЯ`, `СУШИ` | Палкинъ, Литературное кафе, Токио-Сити, Евразия, Мама Рома, Хачапури и вино |
| `amenity:bar`, `amenity:pub` | `БАР`, `ПАБ`, `РЮМОЧНАЯ`, `ПИВО`, `ВИННЫЙ БАР` | (one-word names, often Latin logotypes beside Russian text) |
| `shop:supermarket`, `shop:convenience` | `ПРОДУКТЫ`, `ПРОДУКТЫ 24`, `ГАСТРОНОМ`, `МИНИМАРКЕТ` | Дикси, Пятёрочка, Магнит, Перекрёсток, ВкусВилл, Лэнд, РеалЪ, Семишагофф |
| `shop:alcohol` | `ВИНО`, `АЛКОМАРКЕТ` | Красное & Белое, РосАл, Ароматный мир, Градусы |
| `amenity:pharmacy` | `АПТЕКА` | Озерки, Невис, Петербургские аптеки, Фиалка, Удачная аптека [V:P10] |
| `shop:books` | `КНИГИ`, `БУКИНИСТ` | Буквоед, Дом книги, Подписные издания |
| `shop:florist` | `ЦВЕТЫ`, `ЦВЕТЫ 24` [V:P2] | Оранж, Цветоптторг |
| `shop:jewelry` | `ЮВЕЛИРНЫЙ`, `ЗОЛОТО`, `СЕРЕБРО` [V:P10], `ЯНТАРЬ` | 585, Русские самоцветы |
| `shop:clothes`, `shop:shoes` | `ОДЕЖДА`, `ОБУВЬ`, `МЕХА`, `СЕКОНД-ХЕНД` | — |
| `amenity:bank`, `amenity:atm` | `БАНК`, `БАНКОМАТ 24` | Сбер, ВТБ, Банк Санкт-Петербург, Альфа-Банк |
| `shop:mobile_phone` | `СВЯЗЬ` | МТС, Билайн, МегаФон, Т2 |
| services | `ПАРИКМАХЕРСКАЯ`, `САЛОН КРАСОТЫ`, `РЕМОНТ ОБУВИ`, `РЕМОНТ ЧАСОВ`, `АТЕЛЬЕ`, `ХИМЧИСТКА`, `ОПТИКА`, `ФОТО`, `КОПИЦЕНТР`, `ЛОМБАРД`, `НОТАРИУС`, `СТОМАТОЛОГИЯ`, `ЗООМАГАЗИН`, `ХОЗТОВАРЫ`, `КАНЦТОВАРЫ`, `ТАБАК` | — |
| tourism (tiers A/B near Nevsky) | `СУВЕНИРЫ`, `АНТИКВАРИАТ`, `ОБМЕН ВАЛЮТЫ`, `ЭКСКУРСИИ`, `ТЕАТРАЛЬНАЯ КАССА`, `ХОСТЕЛ`, `МИНИ-ОТЕЛЬ`, `ОТЕЛЬ` | — |
| `amenity:post_office` | `ПОЧТА РОССИИ` (white on blue `#0055A6` board) | — |

Local vocabulary matters: шаверма (not шаурма), булочная, парадная, пышки, кура. A sign saying `ШАУРМА` or
`ПОДЪЕЗД` marks the scene as Moscow.

Empty-front fallback when no `Poi` exists (share of ground-floor bays that are commercial): tier A 0.85, B 0.60,
C 0.25, D 0.03, E 0.10 [E]; the rest are flats with curtained windows or offices with blinds. Trade weights for
invented tenants [E]: food shops 0.14, cafes and bakeries 0.16, restaurants and bars 0.14, pharmacies 0.06,
clothes and shoes 0.10, services 0.16, banks and telecoms 0.06, flowers 0.04, books and souvenirs 0.06 (0.15 on
tier A), hostels and mini-hotels 0.05, vacant with `АРЕНДА` in the window 0.03.

### 4.4 Awnings (маркизы)

Listed among the technical equipment of facades by the city rules, next to drainpipes and window grilles
[S:R961 element list 2.4]; dimensions [E].

| property | value |
|---|---|
| who | cafes and restaurants p = 0.35, bakeries 0.25, shops 0.08; never above the ground floor |
| form | straight-drop fabric awning on two folding arms: width = opening + 0.2, projection 0.9–1.3, slope 20–30°, front valance 0.20 with a straight or scalloped edge; or a fixed "basket" (quarter-round) awning over a single door, 1.2 wide × 0.8 deep × 0.9 high |
| clearance | lowest edge at least 2.3 above the pavement |
| colour | one plain colour per tenant, repeated on every window of that tenant: bordeaux `#7A1F2B` 0.22, dark green `#1F4D3A` 0.20, sand `#D8C9A8` 0.18, terracotta `#A8553A` 0.12 [V:P14], navy `#1E2B4A` 0.10, black `#1E1E1E` 0.10, white `#ECE9E0` 0.08 |
| text | the tenant's name on the valance in white or gold capitals 0.10–0.12 high, p = 0.5 |
| season | open May–September by day; rolled up (a 0.12 m roll under a box) in winter and at night |

### 4.5 Display windows

Geometry of the opening is in architecture.md §2.4. At street level add [E]:

| item | value |
|---|---|
| sill | 0.45–0.90 above the pavement (the plinth); the glass never reaches the ground on a pre-1917 front |
| interior | a parallax box 1.2–2.0 deep: back wall in a light neutral, floor, two or three display props or shelves; cafes: tables with lamps at the window |
| goods behind the glass | by the trade of the tenant (`src/world/facade/trades.js`, 15 trades). Two were added on 2026-12-27 because the map is full of them and they showed bottles: **souvenirs** (`shop=gift, souvenir, toys, craft…`: nesting dolls in three sizes, lacquer boxes, blue-and-white china on glass shelves) and **phones and electronics** (`shop=mobile_phone, electronics, computer…`, `craft=electronics_repair`: dark slabs with lit screens on white tables, screens along the back wall, cold white light). A parcel counter (`shop=outpost`, 1 181 in the extract), a cobbler, a key cutter and a watchmaker are service counters, not shelves of bottles |
| night | 55 % of shop windows stay lit until 23:00, 20 % all night; on a first-class street nine of ten until 21:00 and a third all night; by trade in `src/world/facade/hours.js` (cafes and bars until 22:30–03:00, clothes and shoes with the display on after closing, banks dark from 18:00–20:00 under their lit sign, a pharmacy or a flower shop in three round the clock). Every shop opens and closes on a half hour, and the lamps, the plate on the door and the card `ОТКРЫТО` follow the same two numbers |
| roller shutter | grey, white, brown or anthracite slats 8 cm high in the opening, down from closing to opening: 30 % of the shops that go dark at closing (food, household goods, books, pharmacy, beauty, shoes, souvenirs, phones), 12 % on a first-class street; never a cafe, a bank or a shop round the clock. Open-lattice grilles are not built |
| stickers | payment-card and delivery-service stickers at 1.2 m; the door of 1 shop in 4 has an A4 paper notice taped inside |
| door | 0.9–1.0 × 2.1–2.4 with a transom, two leaves from 1.25 m; its make by the tenant: stained oak, half glazed over a pressed panel, with a brass pull (55 % on a first-class street, 34 % elsewhere), white aluminium or plastic with a steel pull and a kick plate (none on a first-class street, 30 % elsewhere), the rest dark aluminium, glazed to 0.24 above the floor; one granite step 0.15 high in front of 60 % of doors |

### 4.5.1 At the door

What makes a shop front read as a shop at 2–4 m. Looked at on 2026-12-27: [V:P2], [V:P14], eight PastVu
photographs of Nevsky and the Griboyedov canal (nos. 1182780, 1183589, 1579800, 1579801, 1880208, 2293660,
2449227, 2449228) and street-level frames of Nevsky, the Griboyedov embankment and two side streets. Close
photographs of doors were few, so every share and size below is an estimate [E]. Built by
`src/world/signage/shopfront.js`, placed by `place.js` (`shopfront`), nothing of it on the low preset; the small
things are drawn only close (the close range of the signs).

| thing | look | who |
|---|---|---|
| hours on the door | white vinyl letters on the glass at 1.42 m: `РЕЖИМ РАБОТЫ`, the days, two times one over the other, a note; or `КРУГЛОСУТОЧНО` | half the doors |
| hours plate | beside the door on the pier, bottom edge 1.3 m, 0.21 × 0.30 or 0.30 × 0.40: brushed steel with black letters, black glass with white, white plastic with blue, brown with gold; the name of the tenant, `Режим работы`, the days, the hours, a note | 3 in 4 of the doors without letters on the glass, where the pier has 0.5 m free |
| the hours themselves | the map extract gives `opening_hours` for 17 457 of 43 945 places, but the baked data does not carry them yet: the plate shows the hours of the trade (`hours.js`), the same that switch the lamps. A bank, a post office and an office: `пн–пт`, `сб, вс – выходной`; the others `ежедневно`, `без выходных` |
| card on the glass | 0.26 × 0.14 card hung on a cord inside the door at 1.5–1.7 m: green `ОТКРЫТО` while the shop trades, red `ЗАКРЫТО` when it does not (or white with a coloured word) | 45 % of shops and cafes; not a bank, an office or a hotel |
| light sign | `ОТКРЫТО` in a ring of light 0.54 × 0.21 in a window at about 2 m, two colours of red, blue, green or yellow; dark when the shop is closed | 16 % of shops off the first-class streets |
| `24 часа` | a light box 0.48 × 0.34 on an arm at right angles to the wall at 3 m, its figures lit day and night, its face glowing deeper after dark; green at a pharmacy | every shop that trades round the clock |
| menu | a glazed case 0.34 × 0.48 on the pier beside the door at 1.2–1.7 m, a printed page inside, lit from within while the cafe is open (6 in 10) | half the cafes |
| words on the glass | one or two lines of white (7 in 10) or gold capitals 6–8.5 cm high under the head of the first two windows, never above 2.3 m: what the shop sells (`КОФЕ С СОБОЙ`, `ВЫПЕЧКА`, `РЕМОНТ ТЕЛЕФОНОВ`…), never a name | 40 % of tenants of the trades that have such words |
| poster | `СКИДКИ 30 % на всё`, 0.5 × 0.7, red or black, behind the glass | 20 % of clothes and shoe shops |
| mat | a ribbed rubber or coir mat 0.5 deep before the door, black, grey, green, brown or wine | half the doors with 1.2 m of pavement |
| tubs | a pair of tubs 0.36–0.46 beside the door, square (timber, anthracite, terracotta, white) or round: a thuja 0.85–1.25 high, a clipped ball of box, or flowers; flowers only from May to September, the evergreens all year | cafes and hotels 40 %, flower shops 50 %, bakeries and salons 20 %, clothes 12 %, others 4 %; only with 2.4 m of pavement |
| lanterns | a pair of black four-sided lanterns on arms at 2.4 m, one each side of the door, lit at night | 30 % of cafes and hotel doors on first and second class streets |
| board on the pavement | an A-board 0.6 × 0.95, chalk on black (6 in 10) or print on white, two short lines (`БИЗНЕС-ЛАНЧ 12–16`, `КОФЕ С СОБОЙ`); it stands only while the shop trades | none on a first-class street, 5 % on a second-class, 14 % on a third-class, 8 % elsewhere; only with 3 m of pavement |

Everything by the door keeps clear of the openings, the plates, the drainpipes and the arches through
`src/world/facade/zones.js`; what stands on the pavement keeps clear of other doors and of arches.

### 4.6 Steps down into semi-basement shops

A Petersburg signature (architecture.md §1 item 12). The floor of the semi-basement is 0.6–1.3 below the
pavement; the entrance is a pit (приямок) cut into the pavement against the wall. All [E].

| part | value |
|---|---|
| pit plan | 2.2–3.5 along the wall × 1.0–1.4 out from the wall; never leave less than 1.2 m of clear pavement — if the pavement is narrower than 2.4 m, do not generate the pit |
| stair | one straight flight parallel to the wall, 4–8 risers of 0.15–0.17, treads 0.28–0.30, width 0.9–1.1; granite or concrete with a steel nosing; lands on a small landing 1.0 × 1.0 in front of the door |
| walls of the pit | rendered and painted in the plinth colour, or lined with granite slab |
| guard | iron railing 0.90 high on the two exposed sides: plain square bars at 0.12 centres, flat top rail, black; or a low rendered parapet 0.45 high with a rail on top |
| canopy | 60 % have a small canopy over the pit: a glass or polycarbonate lean-to on steel brackets, or a fabric basket awning, top edge at 2.4–2.8 |
| door | 0.85 × 1.95, half glazed, top of the door about 0.9 above the pavement; a lamp over it |
| sign | on the wall above the pit, on the building's common axis, or (very common) on the canopy edge; plus a bracket sign so that it can be seen along the street |
| tenants | weights: `ПРОДУКТЫ 24` 0.20, bar / `РЮМОЧНАЯ` / pub 0.25, `РЕМОНТ ОБУВИ` and other repairs 0.15, `СЕКОНД-ХЕНД` 0.08, `ШАВЕРМА` 0.07, cafes 0.10, `ЦВЕТЫ` 0.05, tattoo, vape and hobby shops 0.10 |
| where | buildings of the pre-1917 styles with a plinth ≥ 0.8; density from §2.2 |

Basement **windows** that are not shops sit in the plinth at pavement level, 0.8–1.0 × 0.4–0.6, behind a
light-well covered with an iron grating flush with the pavement (0.9 × 0.5, bars at 0.03 centres) in 30 % of
cases.

Not built yet (2026-12-27). The map extract marks 810 places with a level below the ground (776 `level=-1`,
34 `level=-0.5`), which is where to start, but the baked `Poi` carries no level, and a pit needs a hole in the
pavement and in the collision of the ground, which belong to the ground builders. The next bake should carry
`lv` (level), `oh` (opening hours) and `os` (outdoor seating) on a `Poi`.

---

## 5. Plaques and other small things on the walls

### 5.1 Memorial plaques (мемориальные доски)

Use every mapped `memorial` prop with `t: plaque` (snap it to the nearest STREET wall); add synthesised ones at
the densities of §2.2 on buildings of the pre-1917 and `stalinist` styles. All dimensions [E].

| property | value |
|---|---|
| slab | 0.60–0.90 wide × 0.45–0.70 high (portrait 40 %, landscape 60 %), 0.04–0.06 thick, stood 0.01 off the wall on four bronze rosette bolts |
| material | grey granite `#8E8C88` polished 0.35, red-brown granite `#7C4A40` 0.20, white marble `#E6E2D8` (weathered, streaked grey under the lower edge) 0.25, black gabbro `#2A2B2D` 0.10, cast bronze `#5C4A32` with green in the hollows 0.10 |
| text | incised capitals 0.03–0.045 high, gilded `#C9A24A` (on stone) or raised and polished (on bronze); 4–7 centred lines |
| formula | `В ЭТОМ ДОМЕ / С 1898 ПО 1912 ГОД / ЖИЛ И РАБОТАЛ / [звание] / [ИМЯ ОТЧЕСТВО ФАМИЛИЯ]`; variants `ЗДЕСЬ ЖИЛ…`, `В ЭТОМ ЗДАНИИ В 1917 ГОДУ…`, `ЗДЕСЬ В ГОДЫ БЛОКАДЫ НАХОДИЛСЯ…` |
| relief | 35 % carry a bronze or stone low-relief profile portrait, a disc 0.30 across or a panel one third of the slab, placed on the left or on top |
| flower shelf | 30 % have a small bronze bracket or vase under the slab; on it two red carnations (always an even number) on 20 % of days |
| position | on a plain pier of the ground floor between two windows, centre at 2.4–3.2 above the pavement; never on the rustication joints of an arch, never within 2 m of a shop sign [S:R961 2.3.5.8.9] |

The **"Last Address"** plates are a separate small kind: a stainless-steel plate 0.11 × 0.19 with a square hole
in place of a portrait and four or five stamped lines, at 1.6–2.0 m beside the door; a few hundred in the city,
p = 0.01 per pre-1917 building [E].

### 5.2 Heritage-protection plaques

| kind | geometry | text | p per listed building | source |
|---|---|---|---|---|
| Soviet marble board | white marble 0.60 × 0.40 × 0.03, grey veining, four corner bolts; letters incised and blackened, cap height 0.03 | `ПАМЯТНИК АРХИТЕКТУРЫ / XVIII ВЕКА / ДОМ … / АРХИТЕКТОР … / ОХРАНЯЕТСЯ ГОСУДАРСТВОМ` | 0.25 | [E] |
| cast-iron board | black cast iron 0.55 × 0.40 with a raised rim and raised white-painted capitals | same wording | 0.10 | [E] |
| current information plate | dark bronze-coloured or graphite `#3A3632` aluminium 0.60 × 0.40, the state coat of arms at the top centre, white text, a QR code square 0.08 in the lower right corner | `ОБЪЕКТ КУЛЬТУРНОГО НАСЛЕДИЯ / ФЕДЕРАЛЬНОГО ЗНАЧЕНИЯ / «ДОМ …» / 1834–1836 гг., арх. … / ПОДЛЕЖИТ ГОСУДАРСТВЕННОЙ ОХРАНЕ` | 0.35 | [E] |

Which buildings are "listed": landmarks, plus any building whose style class is `petrine_baroque`, `baroque`,
`classicism` (p = 0.7), `art_nouveau` (0.35), `eclectic` (0.2), `neoclassical_revival` (0.3), `constructivism`
(0.4), `stalinist` (0.05) [E]. Position: at 2.2–2.8 m on the pier next to the main door, on the side away from
the address plate.

### 5.3 The wartime inscription on Nevsky 14 and its sisters

| property | value | source |
|---|---|---|
| text | `ГРАЖДАНЕ! ПРИ АРТОБСТРЕЛЕ ЭТА СТОРОНА УЛИЦЫ НАИБОЛЕЕ ОПАСНА` | [S:WPB] |
| look | white stencilled capitals on a blue rectangle painted directly on the wall (stencil bridges visible in the closed letters О, А, Р, Д, Б) | [S:WPB]; a newspaper calls the ground "голубая" (light blue) [S:RG] |
| layout | four lines, flush left with a ragged right: `Граждане!` (script-like upright italics, capital G) / `ПРИ АРТОБСТРЕЛЕ` / `ЭТА СТОРОНА УЛИЦЫ` / `НАИБОЛЕЕ ОПАСНА`; cap height 0.11, line pitch 0.19; rectangle 1.75 wide × 0.95 high; lower edge 1.6 above the pavement | [E] |
| colours | ground `#2D62B0`, letters `#F2F2EE`, both matt, the paint slightly uneven over the plaster texture | [E] |
| the marble plaque | under the inscription, a white marble slab 0.80 × 0.45 with gilded incised text: `В ПАМЯТЬ О ГЕРОИЗМЕ И МУЖЕСТВЕ ЛЕНИНГРАДЦЕВ В ДНИ 900-ДНЕВНОЙ БЛОКАДЫ ГОРОДА СОХРАНЕНА ЭТА НАДПИСЬ` (1962, architect V. D. Popov); a narrow stone shelf under it always carries flowers | text and date [S:WPB]; sizes [E] |
| where | Nevsky Prospekt 14 (school No. 210), recreated in 1962; 22-я линия В.О., 7 (1969); outside the bbox: Lesnoy pr. 61 (1968) and two in Kronstadt | [S:WPB] |
| which side | the north and north-east sides of streets were the dangerous ones, because the guns stood to the south and south-west. Nevsky 14 is on the north (even-numbered, "sunny") side | [S:WPB] |
| history | originals were stencilled by civil-defence volunteers in 1943; one witness remembers the wartime paint as red-brown | [S:WPB] |

Place exactly two in the `spb` bbox, at the listed addresses, as hand-placed landmark details. Do not scatter
copies.

### 5.4 Everything else that clings to a ground floor

All [E] except where marked. These are cheap decals and boxes; together they are what makes a wall look used.

| item | geometry | where and how often |
|---|---|---|
| flag brackets | a steel tube socket on a wall plate, tilted 45°, at 3.0–3.5 m, two per building flanking the main door or the arch; on holidays (1–9 May, 12 June, 4 November, 27 May city day) a tricolour 0.9 × 1.35 on a 2 m staff in each [V:P2 a flag on a facade] | §2.2 |
| intercom panel and key reader | steel plate 0.12 × 0.25 at 1.4 m beside every stair door and every gate wicket | every residential door |
| notice board of the housing office | glazed or plain steel frame 0.6 × 0.8 at 1.6 m inside the arch or beside the stair door | 1 per building, in the arch |
| paper flyers | A5 sheets and tear-off strips glued on drainpipes, arch jambs and doors between 1.0 and 2.0 m; stencilled adverts on the asphalt | 0.5 per drainpipe on tier C/D, 0.1 on A |
| gas pipe | yellow `#D9B300` steel pipe 0.05–0.08 in diameter running horizontally with drops to each stair | 3 % of street fronts, at first-floor sill level. Yard walls: built with the courtyard wall, architecture.md §6.2 (p = 0.6, at 2.5–3.5 m, risers between windows); do not add a second one here |
| cable trunking and junction boxes | grey boxes 0.2–0.4 with bundles of black cable climbing to the roof | 1 per building front, 3 per yard wall |
| boot scraper (декроттуар) | a low iron blade between two small uprights, 0.25 wide × 0.15 high, set in the step beside old front doors [S:SK] | 3 % of pre-1917 doors |
| bell bowl | round recess 0.12 with a pull knob at 1.5 m [S:SK] | 1 % of pre-1917 doors |
| cellar hatch | iron double flap 0.9 × 0.7 flush with the pavement against the plinth | 1 per 3 buildings on tier C |
| protective canopy | steel mesh or plank deck on brackets over the pavement at first-floor level, 1.5–2.0 deep, catching falling plaster and ice [V:P10] | 4 % of fronts; 10 % from November to April |
| ice warning | red-white tape strung between cones 1.5 m off the wall and an A4 sign `ОСТОРОЖНО! СОСУЛИ` (the Petersburg word) | December–March, 8 % of fronts |
| scaffolding with green mesh | see architecture.md §7 | — |

---

## 6. Street lighting and the overhead wires

### 6.1 What is known

- The city runs about 400 000 luminaires and floodlights; about 11 000 lamps are in historic style on cast-iron
  supports. [S:FO]
- Sodium lamps are being replaced by LEDs: 25 000 in 2023 and 75 000 more planned over the next three years. By
  the simulated present the centre is mixed. [S:FO]
- In the 1950s cast-iron posts carrying two to six globes were installed; the posts of Nevsky were replaced by
  exact copies of those that had stood there since the beginning of the century, and their spherical shades
  stayed milk-white. [S:FO]
- Electric arc lamps first lit Nevsky in 1884 (hexagonal lanterns that could be lowered for service). [S:FO]
- 16 lantern-torchères on the Field of Mars were designed in 1849 for the Blagoveshchensky Bridge and moved in
  1934: a Corinthian column on a hollow octagonal cast-iron pedestal, crowned by an octagonal glazed lantern;
  restored 2020–2021. [S:DPM]
- Trinity Bridge carries 16 large candelabra with three shades each and 24 small ones with one. [S:WP-TR]
- Palace Bridge has 16 lighting and wire supports with architectural decoration, plus 4 plain wire supports on
  the draw span. [S:WP-PA]
- Four lanterns at the corners of the Alexander Column were recreated in their original form in 1977. [S:WP-PS]

### 6.2 Lamp catalogue

Heights are to the light source. "Globe" = opal white sphere `#F2EEDF`, 0.45–0.50 in diameter, under a small
dark conical cap, hanging (pendant) unless stated.

| id | name | post | head | height | source |
|---|---|---|---|---|---|
| `L1` | Nevsky twin | black post: cast base 1.6 high (octagonal plinth 0.55 wide, then a fluted bell tapering to 0.22), plain tapering shaft to 0.14, a collar at 3.0 m; at the top a short crossbar with two S-scrolled arms spreading 1.1 m each side and a spike finial between them | two pendant globes, one over the roadway side and one over the pavement side | globes at 8.5, finial at 9.6 | [V:P14]; heights from the storeys behind |
| `L2` | crook post | same base and shaft; the top bends over in a single swan-neck (radius 0.7) ending in a small inward scroll | one pendant globe hanging 0.5 below the end of the crook, 1.2 m out from the post axis | globe at 8.0–8.5, top of crook 9.3 | [V:P9] |
| `L3` | Mars torchère | hollow octagonal cast-iron pedestal 1.1 high, Corinthian column on it | one octagonal glazed lantern with a pyramidal roof, 0.55 across × 0.8 high, standing on the capital | lantern centre at 4.5 [E] | [S:DPM]; size [E] |
| `L4` | Trinity candelabrum, large | Art Nouveau cast-iron standard growing out of the bridge railing line, with whiplash brackets | three upright globes: one on top, two lower on side arms 0.6 out | 6.5 / 5.5 [E] | count and three shades [S:WP-TR]; designer Patouillard [S:TJ]; sizes [E] |
| `L5` | Trinity candelabrum, small | lower standard of the same family | one upright globe | 4.5 [E] | [S:WP-TR] |
| `L6` | obelisk lantern | granite obelisk on a pedestal (square, or round on the Fontanka bridges), 4.5–5.5 high, with a gilded ball or a plain cap | two or four lanterns on iron brackets 0.6 out from the shaft at two thirds of its height: four-sided (Moika) or hexagonal faceted (Fontanka, Egyptian) glass lanterns 0.35 × 0.55, brackets on the Fontanka in the form of gilded sea-horses | lanterns at 3.2–3.8 | [S:WP-RE][S:WP-LO][S:WP-KI][S:WP-EG][V:P3] |
| `L7` | park hexagon | slender fluted cast-iron post 0.12–0.18 in diameter on a bell base 0.8 high, a short ladder bar under the head | one upright hexagonal lantern tapering downward, 0.40 across × 0.65 high, clear glass, small crown and finial; black | 3.6–4.2 | [E] |
| `L8` | 1950s globe post | fluted cast-iron column 0.20 on a square moulded base | one upright globe on top (gardens), or a ring of 3–5 upright globes on curved arms round a central one (squares) | 4.5 (single), 6.5–8 (cluster) | [S:FO] for 2–6 globes; sizes [E] |
| `L9` | wall bracket | none: a scrolled iron bracket 1.2–1.8 long fixed to the facade between first and second floor | one pendant globe, or a modern LED lantern of similar outline | 6.5–8 | Commons keeps a category "Wall mounted street lights in Saint Petersburg" [S:CC]; form [E] |
| `L10` | cable pendant | none: a steel cable 0.008 across the street between two facades (anchor plates at 9–11 m), sag 3–4 % | one or two luminaires hung on the cable over the roadway centre: a dark shallow dome 0.45 across with the lamp under it | 8–9.5 | [V:P10] |
| `L11` | modern mast | galvanised or grey-painted `#6E7276` tapered steel pole, 0.20 at the base, hinged-door base section | one or two arms 1.5–2.5 long rising 10–15°, flat LED head 0.7 × 0.3 × 0.1, or the older rounded sodium head | 9–12 | [E] |
| `L12` | wire pole with lamp | trolleybus / tram pole (§6.5) | arm as `L11`; on tier A a decorative collar and crook as `L2` | 9–10 | [E] |
| `L13` | Soviet concrete mast | precast concrete, slightly tapered, 0.28 at the base, grey `#9A9A96`, with a steel bracket | one sodium head | 8.5–9 | [E] |
| `L14` | Palace Square candelabrum | dark bronze-coloured cast standard on a granite pedestal, richly modelled | a cluster of lanterns: one central above and several lower on arms | 5–6 overall | existence and "recreated 1977" [S:WP-PS]; form [E−] — check a photograph before modelling |

All historic types (`L1`–`L9`, `L14`) are painted black `#18191B` with a slight green or graphite cast; the scroll
ends, finials and collars are **not** gilded on street lamps (gilding is for bridge details and garden railings).

### 6.3 Which lamp where

Mapped `lamp` props keep their position and take a type from this table; unmapped streets with `lit` ≠ 0 get
synthesised lamps at the stated spacing (jitter ±10 %, never in front of an arch or a door, 0.6 m from the kerb
face unless stated).

| context (first match wins) | type | arrangement | spacing along the street |
|---|---|---|---|
| `lamp.t` = `park` inside Марсово поле | `L3` | along the paths around the memorial, 16 in all [S:DPM] | mapped |
| `lamp.t` = `park`, Летний / Михайловский / Александровский / Екатерининский сад, площадь Искусств, any garden in the old core | `L7` (70 %), `L8` single globe (30 %) — one type per garden | both sides of main alleys | 20–25 [E] |
| on a named bridge | per §8.3; default `L6` at the four corners of small bridges | | |
| tier A, way name `Невский проспект` | `L1` | opposite pairs on both kerbs; the same posts carry the trolleybus span wires | 28–32 [E] |
| forecourt of the Mariinsky Palace [S: photographs 2012–2024] | `L1` (its lamps are flat bells there) | one row, the arms along the front | mapped |
| `Петроградская набережная` before the Nakhimov School and the «Аврора» [S:KartaView 2016–2018] | `L2` | both kerbs | mapped and synthesised |
| tier A squares, embankments of the Neva, `Адмиралтейский проспект`, `Дворцовый проезд` | `L2` | both kerbs, crook pointing at the roadway | 28–35 [E] |
| `Дворцовая площадь` | `L14` ×4 at the column; `L2`-like posts along the General Staff arc [V:P11 posts visible along the facades] | | 30 |
| tier A, other streets | `L9` on the facades (way width < 14 m) else `L2` | staggered | 25–30 |
| tier B with a trolleybus or tram route | `L12` | both sides, opposite | 30–35 (max 40) [N:SP98] |
| tier B without wires | `L11`, two arms if the roadway ≥ 16 m | both sides staggered, or a single row on a central reserve | 30–40 [E] |
| tier C, distance between facades ≤ 18 m | `L10` (65 %) or `L9` (35 %), one choice per street | cable every span; wall lamps alternate sides | 25–35 [E][V:P10] |
| tier C wider, canal embankments | `L11` on the water side of the roadway (or mounted on the tree line), `L10` where the canal bends | one row | 30–35 [E] |
| tier D yards | one bare LED flood on the wall over each stair door and one in the arch vault | | per door |
| tier E | `L11` (60 %), `L13` (40 %) | one side on roads ≤ 12 m, both sides beyond | 35–40 [E] |
| pedestrian streets (Малая Садовая, Малая Конюшенная) | `L7` | two rows | 15–18 [E] |

**Hanging baskets**: on `L1`, `L2` and tier-A `L12` posts a ring bracket at 3.0–3.3 m carries one or two round
baskets 0.6 across overflowing with petunias (magenta, purple, white) from late May to September [V:P9][V:P14].

**Festive light**: from 1 December to 15 January tier A streets get garlands across the street on the span wires every
30 m [E]; Nevsky, Liteyny, Vladimirsky, the squares and the fair have figures of their own (life.md §10.6); on 9 May and 27 May flags in the brackets on the
posts.

### 6.4 Light

| source | colour | hex of the lit shade | where in the simulated present [E] |
|---|---|---|---|
| high-pressure sodium | 2000–2100 K | `#FFB25A` | 40 % of tier B/C/E luminaires, most of tier D floods are instead cold LED |
| warm LED | 2700–3000 K | `#FFD9A0` | all tier A lamps, opal globes, 40 % of the rest |
| neutral LED | 4000 K | `#FFF1DC` | 20 % (new masts on wide roads, tier E, yards) |
| architectural floodlight | 3000 K | `#FFE2B8` | facades of landmarks; all Nevsky facades have unified lighting since 2005 [S:FO] |

Mix sodium and LED street by street, not lamp by lamp. Switch on and off when the sun passes −2°
(`ctx.env.night` ≈ 0.39; clock times in life.md §9.1 and §10.1, which is the authority). In the white nights
(25 May–16 July) the lamps are on only for the darkest hours, about 4 h 40 min at the solstice (22:43–03:19,
life.md §9.2); bridges and landmarks stay floodlit [E]. Of every 40 lamps one is dead and one flickers [E].
A road luminaire throws most of its light 40–55° off the vertical, along the street: the ground half way between two
posts gets about a fifth to a third of what the pool under a post gets, and reads about half as light (life.md §10.3)
[E, photographs]. The hex of the sodium light above is the colour of the lamp and of its glow. On asphalt, stone and
plaster the same light measures about R : G : B = 5.5 : 2.9 : 1 in photographs: a dull orange-brown road, not an orange
sheet (`LIGHT_SURFACE_RGB` in `src/world/lamps/catalog.js`) [E, photographs].

### 6.5 Trolleybus and tram overhead

Generate along ways that carry a trolleybus route and along every `Rail` with `k: tram` (routes are in `nav.vwz`).

| element | value | source |
|---|---|---|
| contact wire | copper, 0.012 in diameter, dark brown-black `#2B2622`; trolleybus: a pair 0.52 apart per direction, each pair over the centre of its lane; tram: one wire over each track axis | [N:SP98]; pair spacing [E] |
| height | 5.8 above the roadway (allowed 5.5–6.3); wires follow the bridge deck profile | [N:SP98] |
| span wires | steel cable across the street every 25–35 m on straights (≤ 40), every 8–15 m on curves; the contact wires hang 0.3–0.5 below the span wire on short droppers; a second, lower "pull-off" wire at curves | [N:SP98][V:P14] |
| fixing to poles | steel poles on both kerbs, 9–11 high, 0.22–0.30 in diameter, stepped in three sections, grey `#5E6266` or black on tier A; 0.5–0.8 behind the kerb face; they also carry the street lamp (`L12`), road signs and traffic lights | [E][V:P14] |
| fixing to walls | where the pavement is narrower than 3 m: anchor plates ("розетки") on the facades at 7.5–9 m, a round or four-lobed cast plate 0.25 across with an eye bolt; span wire runs wall to wall with a porcelain insulator 1.5 m from each end | [E] |
| at junctions | the frogs and crossings of two trolleybus lines make a visible web: 8–16 extra short wires within 20 m of the centre of the crossing | [E] |
| tram on bridges | poles on the central reserve (21 on Trinity Bridge [S:WP-TR]) or decorated side supports (Palace Bridge, now trolleybus only: its tram tracks went in 1997 [S:WP-PA]) | |
| over a drawbridge | a wire does not run on over a joint that opens: it is anchored at a portal (a pole at each edge of the deck and a span wire) on both sides of the joint, about 1.2 from it at the pit and at the free end, 7 from the axis on the leaf; one short bridging piece spans the joint while the leaf is down and is gone while it is up (`src/world/wires/joints.js`) | [E] |

Which streets: trust the route data. As a sanity list, trolleybuses run the whole length of Nevsky, and across
Palace Bridge; trams run on Sadovaya, Liteyny (north), Sredny prospekt V.O., Kronverksky and across
Trinity Bridge (returned in 2016 [S:WP-TR]); there are **no tram rails on Nevsky** (removed in the 1950s), none
on Palace Bridge and none on Kissing Bridge (removed 2010 [S:WP-KI]) [E for the list].

### 6.6 The other wires

| item | value [E] |
|---|---|
| roof-to-roof data cables | black, 0.006–0.012 thick, single or in loose bundles of 3–8, slung from roof edge to roof edge straight across the street and diagonally at junctions; sag 2–5 %; densities in §2.2. They are the first thing to cut at low detail and the last thing a Petersburger would miss, so keep them at the "high" preset [V:P10][V:P2] |
| span wires for road signs and signals | 0.008 steel, wall to wall or pole to pole at 6.5–7.5 m, carrying lane signs and signal heads over the roadway on tier A/B (§10.8–10.9) [V:P14] |
| feeder cables | fat black cables (0.04) coming down a pole into a grey steel cabinet 0.8 × 1.4 × 0.4 on the pavement, one per 300–500 m of wired street |

Render all wires as camera-facing ribbons or thin tubes with a minimum apparent width of one pixel and distance
fade; give them their own draw-distance setting.

---

## 7. Embankments

About the waterways in the bbox: Fontanka 7.6 km long by Wikipedia (older reference books give 6.7 km; the
geometry comes from OSM in any case, so never print this number), 35–70 m wide, granite embankments built
1780–1789 to a design by A. Kvasov [S:WP-FO]; Griboyedov Canal 5.1 km, 32 m wide, embankments 1764–1790, the stretch from the
Moika to Italyanskaya faced in granite only in 1954–1956 [S:WP-GR]; Moika 4.67 km, up to 40 m wide, granite
embankments 1798–1811, with low granite "banquettes" by the Mikhailovsky Garden added in 1960 [S:WP-MO]. The
left bank of the Neva was faced in granite from the 1760s to about 1788 [S:FG]; the Palace Embankment is 1.3 km
long [S:WP-DN]. Embankment railings are protected monuments and are restored link by link after every car crash
[S:MT].

### 7.1 Anatomy of a canal embankment (Fontanka, Moika, Griboyedov, Kryukov)

From the water up [V:P2][V:P3][V:P4] for shapes and counts, absolute sizes ±15 %:

| part | value |
|---|---|
| wall height | from the water to the pavement: `curbHeight − waterLevel` = 2.75 m, which is right: the photographs show nine courses of blocks 0.28–0.33 high |
| batter | the face leans back about 1 : 12 (5°); it is not vertical |
| blocks | coursed ashlar, each block 0.6–1.2 long, running bond, fine joints 0.01; faces picked, not polished |
| colour of blocks | a patchwork: grey-pink `#A89C92` 60 %, pink `#C2A294` 30 %, grey `#9C9A94` 10 %, varied block by block; all rapakivi granite with visible pale ovoid crystals 0.02–0.04 across |
| waterline | the lowest 0.35 above the water is dark and green: multiply by `#5A6048`, with an uneven upper edge; above it the stone that high water wets is a quarter darker up to 0.9 above the water, where a paler line of salts marks the high water [E for the wet zone and the mark]; moss sits in the joints of the lowest courses and of damp patches higher up [E] |
| crown | the top course is a rounded moulding (a half-round "вал") 0.30 high projecting 0.06 beyond the wall face; drawn in five flats |
| plinth of the railing | on the crown a flat granite kerb course 0.45–0.60 wide × 0.15–0.25 high; pedestals and iron stand on it |
| railing | iron sections between granite pedestals, §7.3 |
| footway | 2–3.5 wide, paved with big worn stone flags (§9.5), sometimes a row of old poplars between it and the roadway [V:P4] |
| mooring rings | an iron ring 0.25–0.30 across hanging in an oval recess 0.30 wide × 0.45 high cut in the wall, 1.0–1.4 below the crown; one every 12–20 m [V:P2]. Drawn every 16 m (a fixed pitch, so that the wall shader can draw the rust that runs down the face below each ring for up to 1.9 m [E]) |
| drain outlets | a round or arched hole 0.3–0.5 across in the wall just above the water every 40–80 m, with a rust-brown stain fanning below it [E]. Drawn in three of four stretches of 48 m, half way between two rings, 0.6–0.9 above the water, in an iron rim |
| the water | opaque, a dull olive brown, darker than the granite in shade (body colour linear 0.083, 0.096, 0.056 [E], `WATER_LOOK.bodyCanal`); nothing shows through it. From late September to the cleaning of November leaves lie on it: thick along the walls, in drifts where the wind gathers them, a scatter in the middle [E]; the calendar is the one of the lawns (`leafLitter`) |

Build the wall along every land/water edge of water named Фонтанка, Мойка, канал Грибоедова, Крюков канал,
Зимняя канавка, Адмиралтейский канал, Ново-Адмиралтейский канал; skip artificial tile-cut edges
(`docs/data-format.md`).

### 7.2 The Neva: parapet instead of railing

Iron railings were planned and then replaced by stone "for strength": the left bank is closed by a solid
granite parapet, and its stair-piers, first drawn straight, were built oval and projecting [S:FG][S:WP-DN].

| part | value [E] |
|---|---|
| applies to | water named Нева, Большая Нева, Малая Нева, Большая Невка within the bbox: Дворцовая, Адмиралтейская, Английская, Кутузова, Университетская, Петровская, Петроградская, Мытнинская набережные, набережная Макарова, Стрелка |
| parapet | solid granite 0.95–1.05 high above the pavement, 0.45–0.50 thick, in blocks 1.5–2.5 long; the top is a single stone with a slight fall to both sides and rounded arrises, polished by a hundred years of elbows (roughness 0.35, the rest 0.8); a plain plinth course 0.25 high projects 0.04 on the pavement side |
| piers | every 20–30 m and at every break a slightly wider pedestal block (0.60 thick, 1.10 high, 1.2 long) |
| wall | as §7.1 but higher in reality (3–3.5 m); in this project the same 2.75 m. Larger blocks (0.4–0.5 courses), six or seven courses, the crown a heavy roll moulding |
| colour | pink rapakivi `#B5958A`, weathered `#A8938B`, darker and greener below the splash line |
| rings | on the Admiralty and Palace embankments bronze lion masks hold the mooring rings (mask 0.45 across, ring 0.35), one every 15–20 m [E−] |
| footway | granite slabs; people lean on the parapet, fishermen stand at it |

Fallback for other large rivers and Soviet stretches (Большая Невка north of the bbox centre, Свердловская,
Пироговская, Выборгская набережные): a wall as above carrying a **cast-iron railing on concrete or granite posts
with an oval pattern** (§7.3 `R-SOV`) [S:FG describes exactly this on Oktyabrskaya embankment].

### 7.3 Railing catalogue

Every railing is: granite pedestals at a fixed pitch, standing on the plinth course; between them one iron
section. Iron is black `#1C1E1F` (satin, roughness 0.5) unless stated; thick paint softens every edge — bevel or
round the profiles, never render knife-edged bars.

| id | waterway | pedestal | section (between pedestals) | pattern | source |
|---|---|---|---|---|---|
| `R-FON` | Фонтанка; also Lomonosov and Staro-Kalinkin bridges | rectangular granite block 0.55 long × 0.45 deep × 0.98 high: plain plinth 0.12 high projecting 0.03, flat top with a small chamfer | clear length 2.5, iron height 0.85, standing 0.06 above the stone | **a row of ten flat "balusters"**: each is two bars (0.02 square) 0.12 apart, joined at the top by a semicircle that touches the top rail; 0.14 above the bottom rail the two bars swing inward to a waist 0.04 wide and end in a small rectangular foot 0.09 × 0.03 on the bottom rail. Pitch of the units 0.25 (gap between units 0.13). Top rail 0.05 × 0.03 flat, bottom rail 0.04 × 0.02 | [V:P3]; "same pattern as the embankment" [S:MT][S:WP-LO] |
| `R-MOI` | Мойка; also Red, Green and Kissing bridges | pink granite block 0.60 long × 0.45 deep × 0.95 high, slightly tapering upward, plinth 0.10; stands on a ledge course 0.25 thick | clear length 3.15, iron height 0.80, standing 0.07 above the stone | **a frieze of rings over five square cells.** Frieze: between the top rail and a second rail 0.10 below it, 31 touching rings 0.085 across. Field: divided by vertical bars with a small knop at mid-height into five cells 0.62 × 0.62. In each cell four circular arcs spring from the corners and bow toward the centre (a square with concave sides), and where they come nearest the centre they hold a **quatrefoil**: four fused rings making a clover 0.20 across. A rosette bolt under each vertical on the bottom rail | [V:P1] |
| `R-GRI` | канал Грибоедова | granite pedestal: square shaft 0.50 × 0.50 on a plinth 0.62 × 0.62 × 0.16, a cap slab 0.64 × 0.64 × 0.15 with a rounded edge standing out over the shaft, its top 1.15 above the stone, and on the cap a smaller rough-hewn block 0.46 × 0.46 × 0.21 (top at 1.36); pitch 2.9 | clear length 2.4, iron height 0.92, standing 0.05 above the stone | **a row of fourteen cast-iron balusters** between a foot rail (0.05 high) and a handrail (0.06 × 0.09): each baluster has a foot, a long belly that is widest (0.11) a quarter of the way up and thins to a neck (0.035) at four fifths, and a head (0.10) under the handrail that all but touches the next one; the gaps between them are keyholes, widest at the necks. Colour brown-black `#2A2420` (old paint over rust) | counts, proportions and the form of the pedestal from photographs: PastVu 2596335 (1988), 2293657 (2000), 2142619, and the October photograph of the review of wave p1 (looked at, not shipped); widths of the baluster and all sizes [E]. Until 28 Dec 2026 this row described 22 thin bars with tiny arches in bays of 1.7 m after [V:P2]: the photographs of both ends of the route (the Kazansky and the Novo-Konyushenny bridges) show balusters |
| `R-NEV` | the Neva | — | — | solid granite parapet, §7.2 | [S:FG] |
| `R-KRY` | Крюков канал, Зимняя канавка, Адмиралтейский канал | as `R-GRI` | as `R-GRI` | as `R-GRI` | [E−] — I did not check a photograph; these canals were faced in the same decades |
| `R-BAN` | Мойка by the Mikhailovsky Garden and the Field of Mars, Лебяжья канавка | none | none | a low granite banquette: a single course 0.45 high × 0.5 wide at the edge of a grass slope 1 : 2 down to the water, no iron | banquettes 1960 [S:WP-MO]; form [E] |
| `R-SOV` | Карповка, Смоленка, Пряжка, Ждановка, Обводный канал (where walled), outer Neva embankments | cast-iron or concrete post 0.25 × 0.25 × 1.05 with a pyramidal cap, pitch 3.0 | clear length 2.75, height 0.95 | upright ovals 0.16 wide × 0.60 high standing side by side between two rails, a small ring 0.06 in each gap at mid-height; or plain verticals at 0.12 with a ring frieze | oval pattern on concrete posts [S:FG]; sizes [E] |
| `R-OBV` | Обводный канал where unwalled, Кронверкский пролив, the Okhta, Екатерингофка | none | none | grass or scrub slope 1 : 1.5, 4–6 m wide, sometimes a low concrete wall at the water; at the top a steel pedestrian guard rail (§10.10) or nothing | [E] |

Rules for laying out a railing along an embankment edge:

1. Simplify the land/water edge to runs between corners (angle > 12°) and breaks (bridges, descents).
2. Put a pedestal at every corner and at both ends of a run. Divide the run into `n = round(length / pitch)`
   equal bays; real builders did the same, so sections vary ±5 % in length. Stretch the pattern by changing the
   spacing, never the count of elements per section.
3. On curves (the Griboyedov Canal bends constantly) the bays of `R-GRI` (2.9 m) follow the curve as a polygon;
   for `R-MOI` and `R-FON` allow chords up to 3.2 m.
4. At a bridge the embankment railing turns onto the bridge without a break when the bridge has the same type
   (§8.3); otherwise it stops at a larger corner pedestal (0.8 × 0.8 × 1.2).
5. Damage [E]: 1 section in 150 is a plain welded temporary panel of vertical rods painted black; 1 pedestal in
   60 is a noticeably newer, pinker stone.

### 7.4 Descents to the water (спуски)

| id | where | plan | details | source |
|---|---|---|---|---|
| `D-OVAL` | Neva, left bank and Vasilyevsky Island | a half-oval bastion 22–26 long projecting 6–8 into the river. The parapet follows the oval. Two mirror-image flights 2.6 wide start at the two ends of the oval, run down along the inside of its curved wall toward each other and meet on a landing 6 × 3 at the nose, 0.4 above the water | granite steps 0.14 × 0.36; a granite bench is worked into the parapet on the street side; iron mooring rings on the landing | oval and projecting [S:WP-DN][S:FG]; sizes [E] |
| `D-CANAL` | Fontanka, Moika, Griboyedov, Kryukov | a recess: over 9–14 m the wall steps back 2.2–3.0. One flight (60 %) or two mirrored flights (40 %) of 14–16 steps, 1.6–2.2 wide, run parallel to the embankment down to a landing 3–5 long, 0.35 above the water | the railing is interrupted by two pedestals 1.6 apart closed by a chain or a small iron gate; the recess walls are the same ashlar; a ring at the landing | [E]; a former sloping descent by the Anichkov Palace was later rebuilt as wall [S:MT] |
| `D-PIER` | Admiralty embankment by the Palace Bridge (Дворцовая пристань) | a straight monumental stair the whole width of the opening between the lions, **28.9 wide** [M: the mapped pier]: two flights of seven steps with a landing 2.7 deep between them, then the pier, 2.1 under the street, which stands 3.4 out into the Neva and ends in three more steps [E] | two bronze lions, each with a paw on a ball, on granite pedestals 2 m high flanking the top; two porphyry vases below on the pier; by Rossi, 1820s | [S:FG]; sizes [E] |
| `D-SPHINX` | Университетская набережная before the Academy of Arts | straight stair 12 wide | two Egyptian granite sphinxes on tall pedestals facing each other across the stair; bronze griffins and lamp standards below | griffins restored 1934 [S:FG]; form [E] |
| `D-STRELKA` | the Spit of Vasilyevsky Island | a semicircular esplanade with two curved ramps descending to the water, a granite ball 2 m across at the foot of each; lion-mask wall fountains | landmark, hand-built | [S:FG] two semicircular descents; rest [E] |

Spacing where OSM gives no steps [E]: one `D-CANAL` per 220–300 m on each bank, placed away from bridges; one
`D-OVAL` per 250–400 m. Today most canal descents carry a **boat-tour landing**: a pontoon 10 × 3 with a green
or blue tent and a ticket desk, and a sandwich board with prices [V:P13].

---

## 8. Bridges

### 8.1 Generic types

Choose by the `BridgePiece` fields when the name is not in §8.3. `rise` comes from the pipeline; the "expected
rise" column is a sanity check for it [E].

| id | test | structure and look | railing | lamps | expected rise |
|---|---|---|---|---|---|
| `B-NEVA` | `wt` = 1, `L` ≥ 180, over the Neva or a Nevka | steel arches or trusses on five to ten granite piers with pointed ice-breakers upstream; one draw span; deck 24–32 wide with tram or trolleybus wires; steelwork painted grey-green `#7F8F86` or grey `#8A8F92`; granite abutments with stairs down to the embankment | cast-iron sections 1.05 high between cast-iron posts, individual to each bridge | decorated lamp-and-wire supports on both sides every 25–35 m | 4–6 |
| `B-ARCH` | `k` = `road`, `L` 15–60, over a canal or small river | single- or three-span arch (granite-faced brick, cast iron or steel hidden behind decorated facade sheets); granite abutments flush with the embankment wall; a visible hump | the embankment's own type (§7.3), ending on the abutments in solid granite parapets 2–4 m long | four `L6` obelisks or torchères at the corners | 0.7–1.5 |
| `B-TOWER` | Lomonosov and Staro-Kalinkin bridges only | three spans; four granite tower-pavilions on the two river piers (§8.3) | `R-FON` | four round granite obelisks with bracket lanterns | 1.0–1.4 |
| `B-CHAIN` | `k` = `foot`, `L` 18–30, width ≤ 3.5, named below | cast-iron sculptures on pedestals at the four corners holding decorative chains; timber plank deck with a slight camber | low cast-iron panels 0.85–0.95 | on the sculptures or at mid-span | 0.5–0.8 |
| `B-FOOT` | `k` = `foot`, others | steel beam 2.5–4 wide with decorated cast facade panels, timber or asphalt deck | cast-iron sections with a simple classical pattern | two or four torchères on granite pillars at the ends | 0.6–1.0 |
| `B-WIDE` | width > 60 (Blue, Kazansky) | so wide that it reads as a piece of the square; no perceptible hump; the river simply disappears under the street | granite parapet or railing at the two edges only | as the square around it | 0.2–0.5 |
| `B-SOVIET` | built after 1930 outside the old core, or `wt` = 0 | steel or concrete beams, plain | steel sections with vertical bars, 1.1 high | `L11` masts | per data |

Common to all: roadway asphalt; granite kerbs higher than on streets (0.20–0.50; 0.50 on Trinity Bridge
[S:WP-TR]); footways 2.3–3 m (2.85 on Palace Bridge [S:WP-PA], 2.3 on Trinity [S:WP-TR]); wooden or granite
bench never; in summer every railing over a canal has people leaning on it and a few padlocks.

**Draw spans**: during navigation (10 April–30 November in 2026) the Neva bridges open at night, each to its own
timetable between 01:10 and 05:10, with a short closing in the middle for some: the table is in life.md §10.4
(Palace Bridge 01:10–02:50 and 03:10–04:55). The leaves of Palace Bridge stand at about 70° [E] and are
floodlit. Trinity Bridge's single leaf opens to at most 72° [S:WP-TR]. A raised leaf must block the way graph.

### 8.2 Shared parts

| part | geometry | source |
|---|---|---|
| granite obelisk, square | pedestal 0.9 × 0.9 × 1.2 with a cornice; tapering square shaft 0.55 → 0.35, 3.0 high; a ball 0.35 across on a short neck, gilded `#D4AF37` on the Moika bridges; two iron brackets with scrolls at two thirds of the shaft height, each carrying a four-sided glass lantern 0.32 × 0.32 × 0.50 with a small pyramidal roof | [S:WP-RE][S:WP-KI]; sizes [E] |
| granite obelisk, round | pedestal as above; round tapering shaft 0.50 → 0.38, 3.2 high, plain cap with a small finial; two brackets with gilded sea-horse figures carrying hexagonal faceted lanterns | [S:WP-LO][V:P3]; sizes [E] |
| torchère on a pillar | granite pillar 0.7 × 0.7 × 1.3; on it an iron candelabrum 2.6 high built of four flat strips bowed outward and bound with rings, carrying one hexagonal lantern (Green Bridge) | [S:WP-GN]; sizes [E] |
| tower-pavilion | square in plan 2.9 × 2.9, 5.8 high to the top of the dome: four corner piers of lightly rusticated granite (rhombic section) carrying a Doric entablature, open on all four sides, roofed by a low spherical granite dome with a gilded urn; heavy iron chains sag between each pair of towers across the middle span | description [S:WP-LO]; sizes [V:P3] |
| abutment parapet | solid granite 0.95 high × 0.45 thick, where the iron railing ends | [S:WP-RE][S:WP-KI] |
| facade sheets | on rebuilt steel bridges the beams are hidden by cast panels with classical reliefs (wreaths, rosettes, a keystone mask), painted the bridge's colour | [S:WP-RE][S:WP-IT] |

### 8.3 Named bridges

Sizes are length × width in metres. "Emb." = the embankment railing type of §7.3.

Fact check, two measuring conventions. The sizes below are those of the Wikipedia articles: span between the
abutments and width between the railings. The bridge authority's passports, which `landmarks.md` §4.5 quotes,
measure overall, between the back faces of the abutments, and so give larger figures for the same bridges:
Bank 28 × 3.1 (griffins "about 2.4 m" against Wikipedia's 2.85), Lion 27.3 × 2.9, Lomonosov 62.9 × 16.1. Both
are correct; build the deck from the OSM way and use these numbers only to check it. The Blue Bridge (29.4 ×
97.3, flood years on the trident column) and the Palace Bridge span scheme agree in both sources.

| bridge (`n`) | type | size | structure | railing | lamps | what makes it itself | source |
|---|---|---|---|---|---|---|---|
| **Дворцовый** (Palace) | `B-NEVA` | 250–260 × 27.7 | five spans 39 + 47 + 59 + 47 + 39; steel; the central span is a two-leaf bascule, clear opening 56.6; clearance 6.3 closed; roadway 22 (six lanes), footways 2.85 | cast iron of 1939 with Soviet emblems (replaced wooden rails); pattern [E−]: square panels with a central wreathed medallion between upright bars | 16 decorated lamp-and-wire supports + 4 plain ones on the draw span | no towers, no sculpture: its character is the raised leaves framing the Peter and Paul spire at night. Trolleybus wires, no tram (tracks removed 1997). Opened 1916 | [S:WP-PA] |
| **Троицкий** (Trinity) | `B-NEVA` | 582 × 23.6 | ten spans, from the left bank 11.4, 43 (single-leaf draw, opens 72°), 53.3, 76.4, 96.4, 76.4, 53.3, 22, 20, 18; roadway 19, footways 2.3; two tram tracks and four lanes; granite kerb 0.5 high | cast iron, Art Nouveau, pattern mirrored about the bridge centre | 16 large candelabra with three globes + 24 small with one; 21 wire poles on the median | at the Field of Mars end two obelisks of red polished granite on pink pedestals, each with bronze ship prows carrying round lamps and a double-headed eagle on top. Built 1897–1903 | [S:WP-TR] |
| **Аничков** (Anichkov) | `B-ARCH` | 54.6 × 37.9 | three granite-faced brick arches of 12.5–12.6; eight lanes; carries Nevsky over the Fontanka | cast-iron panels alternating **mermaids with dolphins** and **sea-horses** (after Schinkel's Schlossbrücke, Berlin), painted grey-green `#717B69` (two frontal photographs of the panels, 2026-12; P13, taken from far, looked darker, `#3F5B4E`), between pink granite pedestals | none of its own; Nevsky's posts stop at the abutments | four bronze **Horse Tamers** by Klodt on pink granite pedestals at the four corners (pedestal 3.05 × 1.9 × 1.95 on photographs of all four corners, group with slab 3.0 to 3.6 high, `landmarks.md` §3.23); shell scars up to 0.15 deep on the north-west pedestal with a bronze plaque | [S:WP-AN] |
| **Синий** (Blue) | `B-WIDE` | 29.4 × 97.3, the widest in the city | cast-iron arch of 1818 widened in the 1840s, concrete arch below since 1930 | restored 2014 with the lamps | torchères recreated after those at the Baltic Station | part of St Isaac's Square; facades painted blue `#2F5D9B` [E]; beside it a granite column with Neptune's trident marking the floods of 1824, 1903, 1924, 1955, 1967 | [S:WP-BL] |
| **Красный** (Red) | `B-ARCH` | 22 × 16.8 | seven steel arches of 1954 behind decorated sheets; three lanes; Gorokhovaya over the Moika | `R-MOI`, ending in granite parapets; cast-iron posts between roadway and footway | four square granite obelisks with gilded balls and four-sided lanterns | the only "coloured" bridge that kept the 1808 look; painted red `#8E2B2B` [E] | [S:WP-RE] |
| **Зелёный** (Green) | `B-ARCH` | 29.3 × 38.7 | cast-iron arch of 1806 (24 rows of tubbings); carries Nevsky over the Moika | `R-MOI`, ending in granite parapets | torchères of four metal strips with hexagonal lanterns on granite pillars at the entrances; details gilded | painted green `#3C5E45` [E] | [S:WP-GN] |
| **Казанский** (Kazansky) | `B-WIDE` | 17.5 × 95 | single stone arch (1766, rebuilt 1806), parabolic, no keystone; eight lanes of Nevsky | solid granite parapets only | none of its own | you cross it without noticing; the canal vanishes under Nevsky by the Kazan Cathedral | [S:WP-KA] |
| **Ломоносова** (Lomonosov) | `B-TOWER` | 57.1 × 14.7 | three spans: stone arches at the sides, a steel beam span in the middle (once a draw span) | `R-FON`; granite parapets on the approaches | four round obelisks with sea-horse brackets and faceted lanterns | four granite tower-pavilions joined by chains; four triangular balconies on the piers. 1785–1787 | [S:WP-LO] |
| **Египетский** (Egyptian) | `B-ARCH` | 53.3 × 27.6 | single steel span of 1955 (41 clear); roadway 21 with two tram tracks and four lanes, footways 3 | cast iron with Egyptian motifs (lotus and papyrus stems [E]) | obelisks with hexagonal lanterns on granite pedestals at the entrances (concrete with cast-iron cladding) | four cast-iron **sphinxes** (model by P. Sokolov, from the chain bridge of 1826 that collapsed in 1905) on granite pedestals where the wings meet the embankment. Historic colours: brown "old bronze" ironwork, sphinxes yellowish bronze; later dark red. Use black cast-iron sphinxes `#1C1E1F` with gilded head-dresses, as landmarks.md §4.5 [E−] | [S:WP-EG] |
| **Банковский** (Bank) | `B-CHAIN` | 25.4 × 3.25 (1.83 between the railings) | timber double plank deck (boards 0.04) hung from chains that are decorative only | cast-iron half-round fan sections with palmettes, 0.9 high | on the griffins' heads: a truncated sphere of milk glass with a bronze cap, raised on a curved rod | four cast-iron **griffins** 2.85 m high with gilded wings `#D4AF37`, bodies dark bronze-green `#3A4238` [E]; the chains come out of their mouths. 1826 | [S:WP-BA] |
| **Львиный** (Lion) | `B-CHAIN` | 22.4 × 2.2 | timber plank deck, decorative chains | cast-iron lattice (diamond mesh) with bronzed rosettes at the crossings | two many-sided lanterns on richly moulded cast-iron posts at mid-span | four cast-iron **lions** painted matt white "like marble" `#E9E6DC`, sitting on cast-iron pedestals, chains in their mouths; about 2.2 high [E]. 1826 | [S:WP-LI] |
| **Итальянский** (Italian) | `B-FOOT` | 19.7 × 3 | steel beam of 1955 that also carries heating mains; facade sheets with classical reliefs | cast iron, classical | granite pillars with metal torchères at the four ends | the place every tourist photographs the Church of the Saviour from | [S:WP-IT] |
| **Поцелуев** (Kissing) | `B-ARCH` | 35.8 × 23.5 | ten riveted steel arches of 1908 (span 21.1, rise of the arch 1.69) | `R-MOI`, ending in granite parapets | four granite obelisks with balls and lanterns like the Red Bridge's (taken down in 2011, kept by the bridge authority: model them in place) | padlocks on the railing; view of St Isaac's along the Moika; tram tracks removed 2010 | [S:WP-KI] |
| Старо-Калинкин | `B-TOWER` | — | twin of Lomonosov; tablets on the towers with the dates 1786 and 1788; granite benches in the abutment parapets | `R-FON` | four round obelisks, two lanterns each | | [S:WP-SK][V:P3] |

Bridges not in the table take the generic type; for the Neva bridges Литейный, Благовещенский, Биржевой,
Тучков, Большеохтинский (two granite-clad towers 20 m high at the draw span, riveted arches [E]), Сампсониевский
and for small ones with sculpture (Почтамтский chain bridge with four obelisks; Малый Конюшенный / Театральный
"triple bridge"; 1-й Инженерный with Medusa shields [S:KG]) a hand-built pass should follow.

---

## 9. The ground

### 9.1 Roadway asphalt

| property | value [E] |
|---|---|
| colour (albedo) | fresh `#46474A`; normal `#626365`; old and polished in the wheel tracks `#777778`; repaired patches (rectangles 1–6 m², darker, with a tar-sealed edge) on 1 in 5 tiles of tier C/D |
| relief | two shallow wheel ruts per lane (0.01–0.02 deep, normal-map only) on tier B; standing water collects in them |
| lane width | 3.0–3.25 in the centre, 3.5 on tier E arterials; parallel parking lane 2.0–2.2 |
| crossfall | 2 % to both kerbs; a darker gutter strip 0.3 wide at the kerb with grit and leaves |
| how light it looks | dry asphalt is not black. Medians over 40 photographs of the city, ratios of linear light inside one frame: granite slabs are 1.7–2.5 times as light as the roadway beside them; the roadway has 0.13–0.30 of the light of a sunlit plaster front, 0.3–0.5 under an overcast sky, about 0.25 of the wall in open shade. The albedos here give those ratios; do not darken them to get "black asphalt" |
| wet look | wetness from `ctx.env`: lower roughness to 0.15–0.25 and darken to 55 %; this is the normal state for 150 days a year |

Other `Way.s` values:

| `s` | look |
|---|---|
| `sett` | squared diabase or granite setts, top face 0.10 × 0.20, laid in straight rows across the street, joints 0.01 sand; colour dark grey `#595A5D`, a shade bluer than asphalt (diabase) or grey-pink `#8E8580` (granite); slightly domed stones, polished and slippery when wet |
| `paving_stones` | concrete pavers 0.10 × 0.20 × 0.06 in herringbone or basket bond, grey `#8B8A86` with 10–20 % red `#8E5A4E` or yellow blocks forming bands; or, on tier A, sawn granite slabs (§9.5) |
| `concrete` | slabs 3 × 1.75 with tarred joints, light grey `#9B9A95`; tram track panels |
| `gravel` | park paths: fine granite screenings, pinkish ochre `#B0957C`, compacted, edged with granite [V:P9] |
| `ground` | bare trodden earth `#6B5E50` with puddles |
| `wood` | plank decks of the chain footbridges: boards 0.15 wide along the bridge, grey-brown `#7A6A58` [S:WP-BA] |

### 9.2 Road markings

Russian standard GOST R 51256-2018 [N:G51256]; numbers are the standard's own marking numbers. White is a
slightly yellowed thermoplastic `#E6E4DA`, worn: multiply opacity by 0.5–0.9 with noise, and by 0.3–0.6 in the
wheel tracks. Yellow is `#E9B000`. Markings are decals (polygon offset), never raised geometry.

| no. | what | geometry | where |
|---|---|---|---|
| 1.1 | solid line | width 0.10 | centre line on two-lane tier B/C streets; edges of parking bays; lane lines for 20–40 m before a stop line |
| 1.3 | double solid | two lines 0.10 with a 0.10 gap | centre of roads with four or more lanes (most of tier B) |
| 1.5 | broken lane line | width 0.10; dash 1–3 m, gap three times the dash (use 3 m dash / 9 m gap on tier B, 1 / 3 on tier C) | between lanes of the same direction |
| 1.6 | approach line | dash 3–6 m, gap one third of the dash (use 3 / 1) | the last 50 m of a 1.5 line before it becomes 1.1 |
| 1.7 | junction guide | dash 0.5, gap 0.5 | lane continuity through a junction |
| 1.12 | stop line | width 0.40 across the lanes | 1.0 before the crossing at signals |
| 1.13 | give-way | row of triangles, base 0.5, height 0.6–0.7, gap 0.25 | at unsignalled side-street exits |
| 1.14.1 | zebra | stripes 0.40 wide with 0.60 gaps, parallel to the traffic; length of stripe = width of the crossing: 4.0 on tier C, 6.0 on tier B, up to 8–10 on Nevsky | every `crossing` prop |
| 1.14.2 | yellow-white zebra | the same with the gaps filled yellow | 60 % of unsignalled crossings and all near schools [E] |
| 1.17 | stop zigzag | yellow line 0.10 wide zigzagging along the kerb, amplitude about 1.0, period about 2.0, over the 20–30 m of a bus or trolleybus stop [E for the amplitude and period] | every kerbside `stop` |
| 1.18 | lane arrows | 5.0 long | each lane 15–25 m before a signalled junction on tier B |
| 1.23.1 | letter `А` | 1.6 wide × 4 long, in the bus lane | bus lanes (Nevsky kerb lanes), repeated every 50–80 m; the bus lane is divided off by a 1.1 line [V:P14] |
| 1.23.3 | bicycle symbol | 1.0 × 1.6 | cycle lanes 1.5 wide; both Fontanka embankments have had them almost end to end since 2017 [S:WP-FE] |
| 1.24.x | sign painted on the road | 2 × 4 (stretched): speed limit `40`, pedestrian triangle, parking `P` | before schools and crossings on tier B, p = 0.2 |
| 1.25 | speed-hump chequers | white squares 0.4 on the ramp | humps in tier C/D near schools |
| 1.26 | yellow box | yellow diagonal grid, lines 0.10–0.15, cells about 1.5–2.5 | busy tier A/B junctions, p = 0.15 [E−] |
| 1.4 / 1.10 | yellow kerb line | solid (no stopping) or broken 1 / 1 (no parking) yellow line 0.10 on the road at the kerb or on the kerb top | tier A and B kerbs without parking, p = 0.3 |
| 1.1 | parking bays | bay 2.0 × 6.0 parallel to the kerb marked by "T" and "L" corner marks, sometimes with a white `P` | tier B/C in the paid-parking zone (the whole old core) |

Tram tracks get **no** markings of their own; where the tracks are reserved, a 1.1 or 1.3 line or a low kerb
separates them. Crossings are also marked by tactile paving on rebuilt pavements: a band 0.6 deep of ribbed
yellow or grey tiles across the dropped kerb [E].

### 9.3 Kerbs

| property | value |
|---|---|
| material | sawn granite, grey to grey-pink `#9B948E`, top face flamed, front face often split; Soviet districts (tier E) and yards: concrete `#A3A29D`, chipped |
| section | 0.15 wide × 0.30 high (GOST "ГП 1"), 0.15 showing above the roadway [N:G32961]; stones 0.7–2.0 long with 5 mm joints; garden and lawn edging 0.08 × 0.20 flush or 0.05 proud [N:G32961] |
| corners | curved stones on radii of 5–8 m at junctions (3 m in tier C) [E] |
| dropped kerbs | at crossings 0.015–0.04 high over the width of the zebra, ramped over 1.0 m each side; at carriage arches 0.05 with a sloped asphalt apron [E] |
| local word | поребрик (Moscow says бордюр) — use it in any UI text |
| wear | every tenth stone is tilted 1–3° or sunk 0.02; oil and tyre marks on the front face [E] |

### 9.4 Carriageway layouts by tier [E]

| tier | between the facades | typical cross-section, from one wall to the other |
|---|---|---|
| A, Nevsky | 34–38 (58 at Gostiny Dvor) | pavement 6–9 · kerb · bus lane 3.5 · 2 lanes · double line · 2 lanes · bus lane 3.5 · kerb · pavement 6–9 [V:P14] |
| B | 20–30 | pavement 3–4.5 · parking 2 · 2 lanes · (tram tracks 6.4) · 2 lanes · parking 2 · pavement 3–4.5 |
| C | 12–18 | pavement 1.8–3 · parking 2 · 1–2 lanes 3.0 (often one-way) · parking 2 · pavement 1.8–3 |
| canal embankment | 15–22 from wall to water | pavement 2–3 at the houses · parking 2 · 1–2 lanes one-way · (cycle lane 1.5) · kerb · stone-flag footway 2–3 · railing [S:WP-FE one-way on each bank] |
| D yard | — | no kerb; asphalt wall to wall |

### 9.5 Pavement surfaces

| id | look | where | source |
|---|---|---|---|
| granite slabs | sawn, flamed slabs 0.40–0.60 wide × 0.60–1.00 long × 0.08, laid in courses at right angles to the kerb with staggered joints 5 mm; grey `#9A9792` with 15 % pinkish `#A8968E` slabs at random; a darker band of small setts 0.6 wide against the kerb on some streets | all tier A pavements; squares; rebuilt stretches of tier B | [V:P14]; sizes [E] |
| asphalt | cast asphalt, finer and a little darker than the roadway `#5D5E5F`, many trenches patched in strips 0.6–1.0 wide along the facades, puddles in the hollows, a granite kerb | 70 % of tier B and C pavements, all of tier E | [V:P10] |
| concrete pavers | 0.10 × 0.20 grey with a red or dark-grey border course; or 0.30 × 0.30 chamfered slabs | 20 % of tier B/C (renewed since 2010), tier E paths | [E] |
| old stone flags | large flags of limestone ("Putilov slab") and granite, 0.6–1.0 × 0.8–1.6, irregular courses, joints 0.02–0.04 filled with earth and moss, surface worn hollow, grey-beige `#9A968C` with rust and lichen spots | the water-side footway along canal railings; inside carriage arches; a few old pavements | [V:P4] |
| setts and cobbles | small squared setts, or rounded field cobbles 0.10–0.20 `#77726C` with granite slab "wheel tracks" 0.6 wide through them | Peter and Paul Fortress, some yards and arch passages | [E] |
| gravel | granite screenings (see §9.1) | every garden path | [V:P9] |

Across the pavement under every drainpipe: a wet or icy fan 0.5–1.0 wide to the kerb; on 15 % a shallow
cast-iron or granite gutter channel 0.15 wide set flush in the pavement [E].

### 9.6 Palace Square

5.4 ha [S:WP-PS]. Asphalt was laid in 1932 and replaced in 1977 by diabase setts with a decorative pattern; the
stone is Karelian gabbro-diabase and Leningrad-region granite; it is re-laid in patches every spring because the
sand bed heaves and visitors carry stones away [S:WP-PS][S:F25p]. The pattern, read from an aerial photograph
[V:P11]:

| element | geometry |
|---|---|
| ground | the whole square in dark grey setts `#595A5D` with a cast of blue, top face about 0.10 × 0.20, in straight rows |
| central field | a figure like a **shield or a rounded trapezoid**: its long base (about 145–155 m) lies parallel to the Winter Palace about 45 m in front of it; its two sides converge toward the arch of the General Staff; all corners are rounded on a radius of about 12 m; the apex is a broad arc about 40 m wide. Outlined by one light line |
| grid | inside the outline a **square grid** of light granite strips `#B9A79C`, parallel and perpendicular to the Winter Palace: about 26–27 cells along the base and about 14 rows deep, so a cell is about 5.5 m (5–6) and a strip about 0.55 wide [cell size E from the photo]. The grid is cut off by the outline, so the cells along the slanting sides are triangles and trapezoids |
| column frame | around the Alexander Column a rectangular frame of a double light line, about seven cells wide and five deep, centred on the column; the grid continues inside it up to the column's own granite platform |
| parade band | between the field and the palace, parallel to the facade for almost its whole length (about 200 m): a band about 8 m wide made of five parallel light lines with short cross ticks |
| column | the pink granite platform and the fence recreated in 2004: about 1.5 m high, twelve cannon barrels as posts, between them alternating spears and banner staffs crowned with double-headed eagles [S:F04]; four candelabra at the corners (`L14`) |
| rest | along the General Staff arc a strip of patterned paving 8–10 m wide against the facade (diamond lattice of light lines, [V:P11]); no kerbs anywhere on the square; horse carriages, a stage and crowd barriers come and go |

### 9.7 Manhole covers and gratings

| item | geometry | notes |
|---|---|---|
| round cover | cast iron, lid 0.645 across in a frame 0.87 across [N:G3634], flush or 0.01–0.03 low; dark brown-black `#2E2A27`, the high points polished grey | surface pattern of concentric rings and radial bars or small studs; cast lettering round the rim. Letters in use [E]: `К` (sewer), `В` (water), `Д` (storm), `ГС` (gas), `ТС` (heat), `ГТС` / `ТЛФ` (telephone), newer ones `ВОДОКАНАЛ САНКТ-ПЕТЕРБУРГА`; old ones `КАНАЛИЗАЦИЯ ПЕТРОГРАДА`, `ЛЕНИНГРАД` [S:SK] |
| density | §2.2; scatter them without respect for lanes: in the wheel track, astride a lane line, three in a row over a chamber, two at different levels side by side | pre-revolutionary covers survive mainly in yards: more than ten types in the Peski and Liteyny quarters [S:SK] |
| storm grating | cast iron 0.40 × 0.80 in the gutter against the kerb, bars along the kerb line, clogged with leaves in October | every 40–60 m of kerb and at the low point before every crossing [E] |
| square hatches | steel chequer plate 0.6 × 0.6 or 0.9 × 0.6 in pavements (cable chambers) | 1 per 60 m on tier A/B [E] |
| heat | in frost, snow melts over heating mains: bare wet strips 1–2 m wide across yards and pavements, steam from some covers | winter only [E] |

### 9.8 Tram rails in the road

| property | value | source |
|---|---|---|
| gauge | 1.524 between the inner edges of the rail heads | [N:SP98] |
| two tracks | axes 3.2 apart; the pair occupies the middle 6.4–7.0 of the street | [N:SP98] |
| rail as seen from above | grooved rail: a polished steel head 0.056 wide `#B8B8B4`, a groove 0.035–0.04 wide and 0.04 deep (dark, holds water), a thinner guard lip 0.02; total 0.12–0.18 of steel | [E] |
| surface between the rails | flush with the roadway. Old lines: asphalt cracked along each rail, or setts; rebuilt lines: precast concrete slabs with a rubber strip along each rail | [E] |
| level | rails 0.00–0.01 above the surface; draw as a decal plus a normal-mapped groove, not as geometry, except within 15 m of the camera | |
| points and crossings | at junctions the grooves fan out; a cast steel frog and a point-lever box 0.3 × 0.5 between the rails | [E] |
| stops in the roadway | in the old core most tram stops have no platform: the sign hangs over the track and passengers walk out from the pavement across the car lane (cars must wait). On rebuilt streets a raised platform 0.25 high × 2.5 wide × 30 long beside the track, with a guard rail and a shelter | [E] |

### 9.9 Courtyards and arch passages

Surfaces and contents of yards are specified in architecture.md §6.3. For this document's generators: tier D
ground is patched asphalt wall to wall with no kerb; the passage under the arch keeps old stone flags or setts
in 25 % of houses [E]; yards contain no street furniture except bins, a bench by one stair door (p = 0.3), cars
parked against every wall, and in 15 % a tiny fenced lawn with one or two poplars or maples behind a lawn fence
0.3–0.5 high [S:R961 2.3.5.9.2 for the fence height].

### 9.10 Winter and wet layers [E]

| state | effect on the ground |
|---|---|
| rain / after rain | puddles in pavement hollows and along the kerb gutter; reflections of lamps and signs; drainpipes run |
| snow (December–March, unreliable) | roadway black and wet, its grain showing, between brown slush ridges and clots with a sharp ragged edge, dark and soaked at the rim, paler where they lie thick; pavements trodden grey-white with a sanded brown track down the middle; grey heaps 0.5–1.2 high along the kerb between the parked cars; clean white only in gardens and on roofs, parapets, railings and statues |
| ice | cones under drainpipes, icicles on cornices (taped-off pavements, §5.4), the canals frozen white with dark thaw holes under the bridges |
| leaf fall (late September–October) | yellow linden and maple leaves banked in the gutters and against railings in and near gardens |

---

## 10. Street furniture

Dimensions in this chapter are [E] unless a cell carries another mark. Mapped props (`bench`, `bin`, `bollard`,
`stop`, `subway`, `adcolumn`, `postbox`, `flagpole`, `clock`, `signal`) keep their OSM position.

### 10.1 Benches

| id | look | size | where |
|---|---|---|---|
| `BN1` garden sofa | long white bench with a back: 12–14 timber slats painted white `#ECEAE2` on three or four black cast legs; back gently raked, no arm rests or simple scrolled ends [V:P12] | 2.5–3.0 long, seat 0.45, back 0.85, depth 0.60 | the standard of the old gardens and squares: Kazan Cathedral lawn, Alexander, Summer and Mikhailovsky gardens, Field of Mars. Along paths every 15–25 m, backs to the hedge, often in facing pairs |
| `BN2` Soviet park bench | cast-iron ends with a scroll, slats stained dark brown `#4A3526` or painted green `#2F5A3C` | 2.0 × 0.45 × 0.80 | district gardens, boulevards, tier E yards |
| `BN3` modern | timber slats on a granite or concrete block, no back | 2.0–4.0 × 0.45 × 0.50 | rebuilt squares, pedestrian streets, tram platforms |
| `BN4` granite seat | a granite slab seat built into the parapet | 2.0–3.0 × 0.45 × 0.45 | oval Neva descents; abutment wings of Staro-Kalinkin and Lomonosov bridges [S:WP-SK] |
| `BN5` yard bench | two planks on steel tube legs, a third as a back, thick layers of green or brown paint | 1.5 × 0.40 × 0.75 | by stair doors in yards, p = 0.3 per yard |

Ordinary streets have **no benches**. A bench on a tier C pavement is a mistake.

### 10.2 Litter bins

| id | look | size | where |
|---|---|---|---|
| `U1` tipping bin | a steel bucket, slightly conical, pivoted between two square posts so it can be tipped out; black `#1E1E1E`, a galvanised liner showing at the rim; 30 % carry a small hood | bucket 0.36 across × 0.48 high, rim at 0.85 | the default everywhere |
| `U2` cast urn | vase-shaped fluted urn on a square foot, black, sometimes a gilt band | 0.45 across × 0.75 high | tier A, gardens, beside `BN1` benches |
| `U3` concrete urn | bell-shaped precast concrete, pebble-dashed or painted, chipped | 0.50 across × 0.60 high | tier E, yards |
| `U4` plastic sack ring | a steel ring on a post holding a blue or black sack | 0.45 across, rim at 0.9 | events, embankments in summer |

Rules: one at every entrance of a public building, shop or cafe [S:R961 2.3.5.7.6.1]; one at each end of a
crossing on tier A/B; one or two at every stop; in gardens one per bench pair. Stand them 0.3 from the wall or
0.5 from the kerb, never in the middle of the pavement. Cigarette ends and a drift of litter around 1 in 4.

### 10.3 Bollards, guard stones, chain posts

| id | look | size | where |
|---|---|---|---|
| `K1` wheel-guard (колесоотбойная тумба) | cast iron: a short stout cylinder or cone with a domed cap bearing a rosette; or granite: a truncated cone or four-sided prism with a rounded top. Black or bare stone. Originals lean a few degrees and may have a corner cut away to sit against the wall; 2000s replicas stand dead upright [S:TJ] | 0.91 high (three feet) [S:TJ]; 0.30 across at the foot, 0.20 at the top [E] | **two at every carriage arch on the street side and two on the yard side**, one against each jamb [S:TJ]; probabilities in §2.2 (many were removed in Soviet times [S:TJ]). Rare shapes: lions (Nevsky 19), cannon barrels (Sadovaya 26, Marata 35) [S:TJ] |
| `K2` street bollard | slim cast-iron post with a ball head and two collars, black | 0.85 high, shaft 0.10, ball 0.14 | edges of pedestrian streets and widened corners, at 1.5–2.0 centres; tier A/B |
| `K3` hemisphere | a concrete half-ball, grey, sometimes whitewashed or painted yellow, chipped | 0.50 across × 0.32 high | along pavement edges, yard mouths and lawns to stop parking, at 1.2–1.5 centres; tier C/D/E. Very common |
| `K4` chain post | granite or cast-iron post with a heavy chain swagged to the next (sag 0.15) | 0.75 high, 0.25 across, 2.5 apart | round monuments and lawns before palaces; the gaps of embankment descents |
| `K5` granite ball | polished granite sphere on a low square base | 0.6–0.8 across | forecourts of banks and theatres; the two big balls of the Strelka are `D-STRELKA` (§7.4) |

### 10.4 Bus, trolleybus and tram stops

| part | value |
|---|---|
| shelter (`stop.sh` = 1) | steel frame in graphite grey `#4A4D52`, 5.0 long × 1.7 deep × 2.6 high; flat or shallow-vaulted roof of tinted polycarbonate projecting 0.3; back wall of toughened glass with white dot manifestation and a network map; one end wall is a city-format light box (§10.7); a slatted bench 2.5 long inside; a bin beside it |
| name strip | along the roof edge a band 0.25 high, white capitals on dark blue `#1E3A6E`: the stop name (`stop.n`) |
| arrivals board | on 40 % of shelters in the centre: a black box 1.0 × 0.3 under the roof with amber LED text, two lines of route number and minutes |
| stop sign | sign 5.16 [N:G52290]: blue rectangle 0.70 × 0.70 (with a white square holding a black bus) on a 60 mm post, lower edge at 2.3; under it a white plate with the route numbers. Tram stops: sign 5.17 (the same with a tram), double-sided, **hung from the span wire over the track** where the stop is in the roadway (§9.8) |
| markings | yellow zigzag 1.17 along the kerb (§9.2) |
| without shelter | sign, bin, and on tier B a bench: pavements under 3.5 m get no shelter |
| position | shelter 0.8 behind the kerb face, back to the buildings, at the head of the stop (the front door of the bus) |

### 10.5 Metro

`subway` props mark entrances. [E−] throughout: check each station before hand-building.

| part | value |
|---|---|
| sign | the letter `М` in the city metro's own drawing (a wide "M" with a pointed middle), white on a blue `#0A5DA8` illuminated square 0.9 × 0.9, or blue letter on white; on a pole 5–6 m high at the kerb and again over the doors; older pavilions keep a red neon `М` on the roof |
| built-in vestibule (most of the old core) | the ground floor of an ordinary building: a row of three to six heavy doors (oak and glass or bronze-anodised aluminium) 0.9 × 2.4 under a common stone surround; over the doors `ВХОД` (green) and `ВЫХОД` / `НЕТ ВХОДА` (red) light boxes 0.6 × 0.15; the station name in bronze capitals 0.3 high on the frieze; a permanent crowd, flower sellers, a few people handing out flyers |
| pavilion | a free-standing classical building 20–30 m across, usually a rotunda or a portico with a low dome (Площадь Восстания: a round drum with a spire; Пушкинская and Чернышевская: porticoes; Нарвская: a domed hall; Горьковская: a 2009 "flying saucer" disc on a glazed base) — landmarks, build by hand |
| underpass stairs | a stair well 4–5 wide × 10–12 long in the pavement, granite-clad walls rising 1.0 above the pavement as a parapet with a steel handrail, a blue sign frame over the top step with `М` and the station name; steps 0.15 × 0.32, a heated strip down the middle |

### 10.6 Kiosks and small trade

| item | look | where |
|---|---|---|
| coffee / snack kiosk | box 2.5 × 2.0 × 2.7 with a flat projecting roof, a serving hatch and a menu board; graphite, dark green or timber-clad | at metro exits, tier B corners, garden gates; 1 per 400 m of tier B; none against tier A facades |
| theatre ticket kiosk | glazed kiosk 2.0 × 1.5 × 2.6, cream or green, `ТЕАТРАЛЬНАЯ КАССА` on the fascia, playbills taped inside all the glass | 1 per 600–800 m of tier A/B, at metro stations |
| ice-cream freezer | a white chest 1.2 × 0.7 × 0.9 under a parasol with a seller on a stool | summer only; garden gates, tier A squares, embankments |
| souvenir stalls | folding tables 2 × 1 under a tent 3 × 3: matryoshkas, fur hats, magnets | a fixed row by the Church of the Saviour on Spilled Blood; a few at Palace Square and the Strelka |
| excursion sellers | a person with a board 0.6 × 0.9 on a pole or a small lectern-kiosk 0.8 × 0.8 × 2.2 with boat and bus tour prices | Nevsky at Gostiny Dvor, Kazan Cathedral, Anichkov Bridge, every boat pier [V:P13] |
| toilet | a row of two to five blue plastic cabins 1.1 × 1.1 × 2.3; or a retired city bus fitted as a toilet, parked for good (a local curiosity) | garden gates, Palace Square edges, behind Kazan Cathedral |
| flower stall | glazed kiosk 2 × 3 glowing with lamps at night, `ЦВЕТЫ 24` | metro exits, hospitals, tier B corners |
| parking pay station | grey column 0.40 × 0.30 × 1.65 with a small solar panel on top and a blue `P` | 1 per 150–200 m of kerb in the paid zone (old core) |

### 10.7 Advertising

| item | look | where |
|---|---|---|
| city-format panel | double-sided light box, poster 1.2 × 1.8 portrait behind glass in a graphite frame 1.4 × 2.0 on a base 0.6 high (top at 2.7), 0.18 thick [V:P14] | at right angles to the kerb, 0.8 from it, on pavements ≥ 4 m; and as the end wall of stop shelters; densities §2.2 |
| pillar (`adcolumn`) | a three-sided prism, each face a poster 1.4 × 3.0 behind glass, dark frame, a small domed or pyramidal cap with a finial; total 3.9 high [V:P9] | squares, garden corners, wide tier A/B pavements; 1 per 300–500 m |
| playbill stand | flat board 1.25 × 1.85 per sheet in a timber or steel frame, rows of two to six, covered in theatre and concert posters; fixed to blind walls, hoardings and garden fences | 1 per 200 m of tier B/C; the posters are a good place for colour |
| billboard 3 × 6 | on a single mast 4.5 high | tier E arterials only, every 100–150 m; **none inside the old core** |
| banners across the street | forbidden in the centre; do not generate | |
| scaffolding wrap | printed mesh with an image of the facade behind it | architecture.md §7 |

### 10.8 Traffic lights

[N:G52282][N:G52289] for sizes and heights; arrangement [V:P14][E].

| part | value |
|---|---|
| vehicle head | three round lenses red / amber / green in a black housing with long black visors; lens 0.30 on tier A/B main heads (housing 0.42 × 1.20 × 0.25), 0.20 on repeaters (0.30 × 0.85) |
| mounting | on a grey post 0.10–0.14 across with the lower edge of the housing 2.0–3.0 above the pavement, 0.5–2.0 from the kerb; or on a lamp / wire pole; **over the road on span wires or cantilever arms with the lower edge at 5.0–6.0**. Tier B: a head hung over each second lane, typical of the city [V:P14] |
| per approach | near-right post head, far-right post head, on tier B one or two overhead; an extra section with a green arrow where turns are signalled |
| pedestrian head | two square sections (red standing figure above, green walking figure below), 0.30 × 0.60, lower edge 2.0–2.5; most have a digital countdown in the red section and chirp while green |
| tram signal | a T-shaped black head with four white-lunar lamps, on the pole beside the track at 2.5–3.0 |
| cycle | by default green 25–40 s, amber 3 s, red 30–60 s, red+amber 2 s before green; flashing green for the last 3 s [N:G52289] |
| controller | a grey steel cabinet 0.6 × 1.3 × 0.35 on the pavement near one corner of every signalled junction |

### 10.9 Road signs

Sizes [N:G52290]: the city mostly uses size II [S:DPS].

| shape | size II (default) | size I (narrow streets, pilot) |
|---|---|---|
| triangle (warning, give way) | side 0.90 | 0.70 |
| disc (prohibitory, mandatory) | diameter 0.70 | 0.60 |
| square (crossing 5.19, parking 6.4, one-way 5.5, lane signs 5.15) | 0.70 × 0.70 | 0.60 × 0.60 |
| octagon `STOP` | 0.70 across flats | 0.60 |
| plates under signs (8.x) | 0.35 × 0.70 | 0.30 × 0.60 |
| main road diamond 2.1 | 0.70 × 0.70 turned 45° | 0.60 |

A pilot about nine years before the 2026 article put 190 reduced signs on three streets (Zhukovskogo,
Mayakovskogo, and Nekrasova between Liteyny and Ligovsky); the city calls them point solutions, not a programme,
and size I remains permitted but not obligatory on local streets, pedestrian streets and squares [S:DPS]. Use
size I on those three streets and, optionally [E], on tier C streets narrower than 12 m.

| rule | value | source |
|---|---|---|
| height | lower edge 2.0–4.0 above the pavement at the roadside; 5.0–6.0 over the carriageway | [N:G52289] |
| lateral | nearest edge 0.5–2.0 from the kerb face | [N:G52289] |
| supports | galvanised tube 0.06–0.08 on its own, top at 3.2–4.0; far more often strapped to a lamp or wire pole, hung on a span wire, or on a bracket from a facade in narrow streets | [V:P14][E] |
| stacking | up to three signs on one support plus plates | [N:G52289] |
| backs | bare galvanised grey `#8E9296` with two horizontal fixing rails; stickers on 1 in 5 | [E] |
| colours | red `#C8201E`, blue `#0B4EA2`, yellow `#F5C400`, white `#F4F4F0`, black; the crossing sign has a fluorescent yellow-green frame `#C8E000` 0.10 wide round it | frame [V:P14]; hex values [E] |

What to place (weights of all signs on a tier B/C street) [E]: no stopping 3.27 with tow-away plate 0.18,
paid parking 6.4 with plates 0.14, pedestrian crossing 5.19 (a pair at every zebra, plus one overhead on tier B)
0.20, one-way 5.5 / 5.7 and no-entry 3.1 0.12, lane arrows 5.15 in a row on a span wire before signalled
junctions [V:P14] 0.10, main road 2.1 / give way 2.4 0.08, no turn 3.18 0.05, speed and bumps 0.04, bus lane 5.14
0.03, residential zone 5.21 at yard mouths 0.02, others 0.04. Also [E]: white finger plates with a street name and an
arrow, black capitals on white 0.25 × 0.9, strapped to lamp posts at junctions on tier A; brown tourist
signs with white bilingual text pointing to museums, p = 0.3 per tier A junction.

### 10.10 Pedestrian guard rails and lawn fences

The city's own rule: fences are not to be put on established pedestrian routes except where traffic law
requires; heights: lawn fence 0.3–0.5, decorative fence 0.6–1.2, fences of green areas 1–3 m
[S:R961 2.3.5.9.2, 2.3.5.9.4].

| id | look | size | where |
|---|---|---|---|
| `G1` city guard rail | welded steel sections between square posts: vertical bars at 0.11, a row of rings under the hand rail, sometimes a round medallion with the city arms in the middle; black | section 2.0 × 0.95 | 15–30 m each side of crossings on tier B near schools and metro exits; along tram platforms; on the kerb of bridges. Rare on tier A (§2.2) |
| `G2` lawn fence | low hoops or panels of round bar, black or dark green `#2F4A3A` | 0.3–0.5 high [S:R961], sections 1.5–2.0 | round every lawn in squares, boulevards and yards |
| `G3` garden railing | cast-iron spears on a granite plinth between cast or granite posts; black, tips gilded only on the great gardens | 1.2–2.0 high on a plinth 0.4–0.6 | all gardens of the old core; individual designs for the Summer and Mikhailovsky gardens (§11.4) |
| `G4` crowd barrier | galvanised portable barrier, linked in rows | 2.5 × 1.1 | Palace Square and Nevsky on event days; 10 % of days in summer |

### 10.11 Planters and flowers on the street

| item | look | where |
|---|---|---|
| round tub | granite-look or exposed-aggregate concrete bowl 0.9–1.2 across × 0.5 high, filled with petunias, begonias or pelargoniums | tier A pavements at 8–12 m, square corners, garden gates |
| hanging basket | §6.3 | lamp posts on tier A [V:P9][V:P14] |
| flower tower | a steel cone or column 2.0–2.5 high with tiers of pots, a mass of one colour | squares, wide junctions; 1 per 500 m of tier A |
| terrace box | timber trough 1.0 × 0.4 × 0.5 with thuja, boxwood or petunias | round cafe terraces (§10.13) |
| window box | iron cradle with geraniums under a ground-floor window | 2 % of ground-floor windows, cafes mostly |

All flowers exist from late May to the end of September; before and after that the tubs stand empty or
hold small spruce branches (December–February).

### 10.12 Bicycles and scooters

| item | look | where |
|---|---|---|
| rack | a row of three to six inverted-U steel hoops 0.8 high × 0.7 long at 0.8 centres, galvanised or black | by cafes, offices, metro; §2.2 |
| scooter zone | a rectangle 2 × 4 painted on the pavement with a scooter symbol; 3–10 rental kick-scooters standing or lying in and around it (deck 1.1 long, stem 1.2 high; fleets in yellow, purple and white-black) | tier A/B corners, May–October; a few abandoned scooters across pavements elsewhere |
| cycle lane | §9.2; both Fontanka embankments [S:WP-FE] | |
| where rental scooters ride | 20 km/h at most in the city; 15 on Nevsky, Садовая, Литейный, Гороховая, Рубинштейна, Малая Садовая, the Moika and Griboedov embankments, in the Alexander Garden, on the Strelka and in parks without cycle lanes; 10 on the Field of Mars; closed: Palace, St Isaac's and Senate squares, Большая Конюшенная, the Palace, Admiralty and English embankments, the Summer and Mikhailovsky gardens, the fortress. Switched off in the centre on days of mass events | lists of the city's agreement with the services as retold by spb-gid.ru (2024) and velodelo.org (May 2026), read through summaries; the first calls Nevsky closed, the later one slow. Outlines of the areas [E]; `src/cities/spb/scooterZones.js` |

### 10.13 Summer cafe terraces

| property | value |
|---|---|
| season | about 1 May to 1 October |
| who | 30 % of cafes, restaurants and bars whose pavement is ≥ 3.5 m wide, and on pedestrian streets nearly all |
| footprint | against the facade, the length of the tenant's front, 2.0–3.0 deep, always leaving ≥ 2.0 of clear pavement; or a deck in the parking lane, level with the pavement |
| deck | timber boards on a frame 0.10–0.15 high (or none), edged with planter boxes or a timber or rope fence 0.9 high |
| furniture | 3–8 square tables 0.7 with 2–4 chairs (rattan, folding timber or metal); a rug over every other chair back |
| cover | square parasols 3 × 3 at 2.4, or a retractable awning from the wall 3 deep; sand, burgundy, dark green, terracotta [V:P14]; strings of warm bulbs at night |
| extras | a menu stand at the entrance, a gas heater mushroom 2.2 high (p = 0.3) |

### 10.14 Flagpoles, clocks, post, phones, hydrant plates

| item | look | where |
|---|---|---|
| flagpole | white or galvanised tapered pole 8–12 high, in groups of three to five | `flagpole` props: hotels, consulates, government |
| street clock (`clock`) | a round double-sided clock 0.8–1.0 across in a black case on a wall bracket or on a post 4 high, white dial, black hands, showing the simulated time | mapped ones only |
| post box (`postbox`) | blue steel box `#0055A6`, 0.42 × 0.55 × 0.25 with a slanted lid and a white `ПОЧТА РОССИИ` mark, on a wall at 1.2 or on a short post | mapped ones; one beside every `amenity:post_office` |
| telephone box | gone from the streets. Do not generate | |
| hydrant plate | hydrants are underground. Their sign is a small plate on the nearest wall at 2.0–2.5: red or white 0.20 × 0.20 with `ПГ` and two numbers (metres ahead and sideways to the cover) | 1 per 100–150 m of street; `hydrant` props |
| cable and gas markers | yellow `Г` plates and small white enamel plates with numbers at 1.5–2.5 on walls | 1 per 60 m |

### 10.15 Drainpipes at pavement level

The pipes themselves are in architecture.md (§1 item 9, §2). What the street generator adds:

| property | value [E] |
|---|---|
| pipe | galvanised steel 0.14–0.18 across, in sleeved lengths of 1.0–1.25; new ones bright `#A6ABAE`, old ones dull zinc with rust at the joints, some painted in the wall colour |
| outlet | ends 0.25–0.40 above the pavement in an elbow turned 30–45° outward; the bottom length is dented and often newer than the rest |
| on the ground | a damp stain or green film in a fan to the kerb; in frost an ice cone 0.2–0.5 high and an ice tongue across the pavement, sanded brown; on tier A sometimes a heating cable hanging out of the mouth |
| on the pipe | flyers and stickers between 1.0 and 2.0 (§5.4) |

---

## 11. Greenery

### 11.1 Where trees are, and where they are not

The old core was built without street trees and mostly still has none: between the Neva and the Fontanka a
typical street is stone from wall to wall. Use mapped `tree` props wherever OSM has them; synthesise trees only
by these rules [E]:

| context | trees | rule |
|---|---|---|
| tier C streets in the pre-1917 fabric | none | do not plant |
| Nevsky Prospekt | none on the pavements, except a row of clipped lindens before Gostiny Dvor and the gardens that open onto it (Kazan Cathedral, Catherine Garden) | mapped only |
| boulevards (Конногвардейский, Большая Конюшенная, Фурштатская, Чернышевского, Большой проспект В.О., Адмиралтейский проспект) | two or four rows of old lindens | 6–8 m apart in the row |
| canal banks (lower Griboyedov Canal, Kryukov Canal, Moika by New Holland, Admiralty Canal) | a single row of very large old poplars between the roadway and the water-side footway, trunks 0.6–1.2 across, some leaning over the water [V:P4] | 8–12 m apart, with gaps |
| Fontanka, upper Moika, Neva embankments | none | |
| `Петроградская набережная` before the Nakhimov School and the «Аврора» | one row of young lindens on the river side [S:KartaView 2018] | mapped at the ship, `rows` of `src/world/vegetation/gardens.js` before the school, 7.6 m |
| rebuilt tier B avenues (Каменноостровский, Московский, Суворовский, Литейный in parts) | young lindens in grilles along the kerb | 8–10 m |
| squares and gardens | dense, old, tall | §11.4 |
| historic yards | one to three self-sown or planted poplars, maples or birches in 15 % of yards, taller than the houses | |
| tier E | everywhere: a verge 3–6 m wide with a row of trees between kerb and footway, groups between the blocks | 6–8 m in rows; §2.2 |

### 11.2 Species

What is known: in a survey of one central district (Petrogradsky) small-leaved linden was 32.5 % of all trees,
Norway maple 6.6 %, silver maple 6 % [S:SN]; the city's basic street species are linden, Norway maple, balsam
poplar, green ash and smooth elm [S:SN]; elms have died in large numbers from Dutch elm disease, poplars are
being phased out as they age, and the main species planted now are lindens (small- and large-leaved), maples,
rowans, birches, willows, horse chestnuts, larches [S:DPT].

Weights by context [E]:

| species | boulevard / street row | canal bank | old garden | historic yard | tier E |
|---|---|---|---|---|---|
| linden (липа) | 0.70 | 0.20 | 0.55 | 0.10 | 0.18 |
| poplar (тополь) | 0.02 | 0.55 | 0.02 | 0.35 | 0.25 |
| Norway maple (клён) | 0.10 | 0.10 | 0.12 | 0.15 | 0.12 |
| box elder (клён ясенелистный) | — | — | — | 0.20 | 0.05 |
| elm (вяз) | 0.05 | — | 0.06 | — | 0.03 |
| ash (ясень) | 0.05 | 0.05 | 0.05 | — | 0.05 |
| horse chestnut (каштан) | 0.05 | — | 0.04 | — | 0.03 |
| oak (дуб) | 0.03 | — | 0.12 | — | 0.02 |
| birch (берёза) | — | — | 0.02 | 0.10 | 0.18 |
| willow (ива) | — | 0.10 | 0.01 | — | 0.04 |
| larch (лиственница) | — | — | 0.03 | — | 0.02 |
| rowan (рябина), apple | — | — | 0.01 | 0.05 | 0.08 |
| lilac bush (сирень) | — | — | (hedges, §11.5) | 0.05 | (shrubs) |

Shapes [E]. Height `h` and crown radius `cr` come from the prop when mapped; otherwise sample here. "Crown" is
the envelope; "base" is the height of the bare trunk as a fraction of `h`.

| species | `h` street / garden | crown envelope | base | trunk | character |
|---|---|---|---|---|---|
| linden | 10–16 / 18–26 | dense egg, widest at 40 % of crown height, width 0.55–0.65 of `h` | 0.25–0.35 | 0.3–0.7, dark grey, shallow furrows, burrs and sprouts at the foot | the city's tree. Heart-shaped leaves; scented yellow-green flowers in early July. On boulevards the lower crown is lifted to 4 m over the road |
| poplar | 22–30 | tall narrow oval, width 0.35–0.45 of `h`, often lopsided | 0.30–0.40 | 0.6–1.2, grey-brown, deeply ridged; leans 3–8° | glossy dark leaves that flicker; white fluff drifting and banking along kerbs 10–30 June. 30 % in yards and tier E are topped: a thick trunk cut at 6–10 m with a broom of straight shoots |
| Norway maple | 12–20 | broad round dome, width 0.75–0.85 of `h` | 0.25 | 0.3–0.6, grey, fine net of ridges | lime-yellow flower clusters before the leaves (early May); the best autumn colour |
| box elder | 7–12 | irregular, several leaning stems | 0.2 | 0.2–0.4 | the weed tree of yards and fences |
| elm | 18–25 | vase or umbrella, width 0.7 of `h` | 0.4 | 0.5–0.9 | 1 in 4 has a dead top or is a bare skeleton [S:DPT] |
| ash | 15–22 | open, coarse, upswept twigs | 0.4 | 0.4–0.7 | leafs last, drops first |
| horse chestnut | 12–18 | dense low dome, width 0.8 of `h` | 0.2–0.25 | 0.4–0.7, scaly | white flower candles 0.2 high late May–early June; leaves brown at the edges from August |
| oak | 18–26 | wide, heavy, horizontal limbs, width 0.9 of `h` | 0.25 | 0.7–1.4 | leafs in late May; keeps rusty leaves into November |
| birch | 14–20 | light, drooping, width 0.4 of `h` | 0.35 | 0.25–0.4, white with black cracks | first to green (early May) and to yellow (mid-September) |
| willow | 10–15 | weeping or a silvery ball | 0.2 | 0.4–0.8, often split | by water |
| larch | 18–25 | open cone, width 0.35 of `h` | 0.3 | 0.4–0.6 | soft light green; gold in mid-October; bare in winter |
| rowan | 5–8 | small oval | 0.3 | 0.1–0.2 | orange-red berry clusters September–November |
| lilac | 2.5–4 | rounded shrub 3 across | 0 | many stems | mauve, purple and white panicles from about 20 May to mid-June [V:P12] |

### 11.3 At the foot of a street tree

| item | value [E] |
|---|---|
| tree grille | cast iron, square 1.5 × 1.5 (or round 1.5) in two halves with radial or concentric slots, hole 0.5; set flush in a granite frame; black, rusty in the slots. Tier A and rebuilt tier B |
| open pit | a square of bare earth 1.2–2.0 edged with granite kerb 0.08 wide, flush or 0.10 proud; trampled, with a few weeds and cigarette ends. Tier B/C |
| verge | continuous grass strip (tier E, boulevards) |
| trunk guard | a cage of four steel hoops 1.6 high on young trees, or a white lime-wash band to 1.2 on trees in yards and tier E (p = 0.3) |
| stake | young trees: two or three timber stakes 2 m with webbing |
| distance | row 0.8–1.2 from the kerb face; no tree closer than 5 m to a facade or 3 m to a lamp post |

### 11.4 The formal gardens

These are landmarks and deserve a hand-built layout on top of the OSM paths; the table gives the generator its
defaults for each.

| garden | what must be there | source |
|---|---|---|
| **Летний сад** (Summer Garden) | A rectangle between the Neva, the Fontanka, the Moika and the Swan Canal, about 11.7 ha [E]. Three main alleys run south from the three gates of the Neva railing [S:WP-SG] towards the pond; cross alleys cut them into bosquets [E]. Since the restoration of 2009–2011 [S:WP-SG] the bosquets of the northern half are walled by green **trellis hedges** about 3 m high (clipped linden on timber lattice, [E]) with arched openings; inside them fountains (eight, low single jets in round or shaped basins [E]) and pavilions. Along the alleys stand white marble statues and busts on grey pedestals (about 90; statue 1.6–2.0 on a pedestal 1.2, every 12–18 m [E]). Old lindens 20–26 m close overhead: the alleys are in deep shade. Paths of pinkish granite screenings. In the south the Karpiev pond with swans, the bronze Krylov monument, the Tea House (1827, timber) and Coffee House; in the north-east corner the small yellow Summer Palace. No lawns to walk on, no bicycles; closed at night and for the whole of April "for drying" [E] | [S:WP-SG] |
| its Neva railing | 36 columns of coarse-grained granite, 32 forged iron links, a large central gate and two smaller ones; built 1771–1784, Felten's model, ironwork forged at Tula [S:WP-SG]. Geometry [E−]: bay 6.3; plinth wall 0.9 high; column with base and capital 4.6 high, shaft 0.85 across, crowned alternately by a vase and an urn 1.1 high; link 3.2 high above the plinth: slender square lances at 0.19 centres with gilded tips, tied by horizontal bands near the top and bottom; in the middle of each link a square frame with a gilded rosette; a border of gilded ornaments along the top band. Black iron, gold `#D4AF37`, pink granite `#B5958A` | counts [S:WP-SG] |
| its other sides | south (Moika): a lower cast-iron railing to a design by L. Charlemagne [S:WP-SG] (1820s, [E]), with round shields bearing a Medusa head between bundles of spears [E−]; east: the Fontanka's own `R-FON`; west: no fence, a grass bank down to the Swan Canal (`R-BAN`) | |
| **Михайловский сад** | About 9–10 ha [E−] behind the Russian Museum. A landscape garden: one great oval lawn about 150 × 100 m before the garden front of the palace, winding gravel paths, two ponds, clumps of very old oaks and lindens. On the Moika a granite pavilion-pier by Rossi. Along the side facing the Church of the Saviour a tall **Art Nouveau railing** (A. Parland, 1903–1907): forged links filled with large plant ornament (giant leaves and flowers in scrolls) [S:SN2], about 3.5 high, between round pillars faced in glazed brick [E−]. `BN1` benches, `L7` lamps | |
| **Александровский сад** | About 9 ha [E] wrapped round the south and west of the Admiralty. A large round fountain on the axis of the Admiralty tower (basin about 25 m across, a tall central jet with a ring of lower ones [E−]; use the `fountain` prop radius); around it bronze busts on tall pedestals (Gogol, Lermontov, Glinka, Zhukovsky) and the Przhevalsky monument with a bronze camel [E]. Old oaks and lindens, lawns with `G2` fences, rose beds, a `G3` railing with spear tops along Admiralteysky prospekt. Crowded | |
| **Марсово поле** | A flat square parterre of lawn panels divided by straight gravel paths and edged with lilac hedges; in the centre the memorial: a square enclosure of low stepped granite walls about 2 m high with inscriptions and an eternal flame; the 16 `L3` torchères around it [S:DPM]. No tall trees in the middle; wind | |
| **Казанская площадь** | A lawn in the hemicycle of the cathedral colonnade with a low granite fountain on the axis, banks of lilac at the sides, flower borders along the paths and white `BN1` benches round the lawn [V:P12] | |
| **Екатерининский сад** (площадь Островского) | The bronze monument to Catherine II in the middle of a railed square garden; lawns, big lindens, benches where people play chess | [E] |
| **площадь Искусств** | An oval railed garden with the Pushkin statue (1957) in the centre, radial paths, lindens and `L7` lamps | [E] |
| **Таврический сад**, **Юсуповский сад**, **Александровский парк**, **Никольский сад** | landscape parks with ponds (Tauride, Yusupov), big trees, `BN2` benches, `L8` lamps | [E] |

### 11.5 Lawns, hedges, flowerbeds

| item | value | source |
|---|---|---|
| lawn | mown 0.05–0.08, `#6A8446` in June (the colour of the material; in photographs a sunlit lawn reads about 1.5 times as light as the asphalt beside it and dull rather than green, R : G : B about 0.7 : 1 : 0.35 of the light), yellowing `#7F8A45` in a dry August, brown-green `#6B6A45` November–April; edged with granite 0.08 or with a `G2` fence 0.3–0.5 [S:R961]; walking on it is not done in the old gardens (signs `ПО ГАЗОНАМ НЕ ХОДИТЬ`) | [E][V:P12] |
| hedge | clipped cotoneaster, hawthorn or privet, a box section 0.5–1.2 high × 0.6–0.9 wide, bright green `#5E8F3A`; in parade beds a low hedge 0.4–0.5 clipped in scallops or key patterns around the flowers [V:P9] | |
| lilac hedge | unclipped, 2.5–3.5 high (Field of Mars, Kazan Cathedral) [V:P12] | |
| trellis | green wall 3 m (Summer Garden) | [E] |
| flowerbed | raised 0.10–0.15 in a granite edging, planted in solid bands and blocks of one colour (carpet bedding): marigolds orange `#F06A1C` and yellow `#F2B705` [V:P9], begonias red `#C4202A`, petunias magenta `#B81E7A`, purple `#5E2A84`, white; silver cineraria as edging. Tulips (red, yellow) in the same beds in May | scale: 5.5 million flowers, 275 000 tulip bulbs and 19 600 other bulbs in one year [S:DPT] |

### 11.6 The year at 60° north [E]

| period | trees | ground and beds | light |
|---|---|---|---|
| December–February | bare; snow on branches after a fall | snow or slush (§9.10); empty tubs | day 6–7 h; lamps on by 16:00 |
| March | bare | dirty melting snow, sand on pavements | |
| April | bare until about the 25th; a green haze of buds at the end | brown lawns turning green; gardens closed to dry | |
| 1–20 May | leaf-out: birch ~5 May, maple flowers ~5 May, linden and poplar ~15 May, oak ~25 May. Colour fresh yellow-green `#8DB24A` | tulips; lawns bright | |
| 20 May–15 June | full young green `#5F8F3A`; lilac and chestnut in bloom | annuals planted; baskets hung | white nights begin 25 May |
| 15 June–31 July | deep green `#4A7434`; poplar fluff to end of June; lindens flower 1–15 July | full flower | white nights to 16 July; lamps barely needed |
| August | tired green `#55703A`; chestnuts browning | full flower | |
| 10–25 September | first yellow in birch and linden | | |
| 25 September–15 October | peak colour: linden clear yellow `#D9B63A`, maple orange `#E0A030` to red `#C9552A`, oak brown `#8A5A2C`, poplar dull yellow-green | leaves on the ground; beds cleared after the first frost | |
| 15–31 October | leaf fall; bare by the end (oaks and some willows hold on) | | |
| November | bare, wet, black trunks | first snow that does not stay | lamps on by 17:00 |

---

## 12. Palette

Dry, overcast daylight. Wet: multiply albedo by 0.6–0.7 and drop roughness to 0.2–0.35 on stone and asphalt.
Night: nothing is self-lit except lamps, lit signs, windows, type B plates and signal heads.

| thing | hex | thing | hex |
|---|---|---|---|
| pink rapakivi granite | `#B5958A` | weathered granite | `#A8938B` |
| grey granite | `#9C9A94` | granite below the splash line | × `#5A6048` |
| kerb granite | `#9B948E` | old stone flags | `#9A968C` |
| asphalt, normal | `#626365` | asphalt, fresh | `#46474A` |
| pavement asphalt | `#5D5E5F` | granite slab pavement | `#9A9792` |
| diabase setts | `#595A5D` | light strips, Palace Square | `#B9A79C` |
| garden path screenings | `#B0957C` | road-marking white / yellow | `#E6E4DA` / `#E9B000` |
| iron, black paint | `#1C1E1F` | old iron, brown-black | `#2A2420` |
| Anichkov railing green | `#717B69` | gilding | `#D4AF37` |
| lamp post black | `#18191B` | opal globe, unlit | `#F2EEDF` |
| globe lit, warm LED | `#FFD9A0` | sodium light | `#FFB25A` |
| address plate navy | `#232B52` | plate lettering | `#F4F4F0` |
| lantern-sign black | `#1C1C1E` | lantern glass lit | `#FFE9C0` |
| district plate blue | `#1F4FB0` | blockade inscription blue | `#2D62B0` |
| metro blue | `#0A5DA8` | post blue | `#0055A6` |
| sign red / blue / yellow | `#C8201E` / `#0B4EA2` / `#F5C400` | crossing-sign frame | `#C8E000` |
| galvanised steel | `#8E9296` | graphite street furniture | `#4A4D52` |
| bench white | `#ECEAE2` | bin black | `#1E1E1E` |
| lawn, June | `#6A8446` | clipped hedge | `#5E8F3A` |
| marigold | `#F06A1C` | petunia magenta | `#B81E7A` |

---

## 13. Geometry or texture, and what to instance

Budget reminder (CLAUDE.md): everything here is instanced, one draw call per kind, with a draw-distance and a
density setting per system. Recommendations [E]:

| item | near (≤ 25 m) | mid (25–120 m) | far |
|---|---|---|---|
| embankment railing section | real bars for `R-FON` (boxes, ≤ 300 triangles a section), cast balusters of square section for `R-GRI` (48 triangles each, 690 a section of 2.9 m: no more a metre than the bars it replaced); `R-MOI` as a double-sided alpha-tested panel 0.03 thick with a generated texture (its curves are too fine for geometry), plus real rails and verticals | one alpha-tested quad per section | a dark translucent strip 0.9 high |
| granite pedestals, parapets, walls | geometry with bevelled edges, block joints in the normal map | boxes | part of the wall mesh |
| lamp posts | lathe geometry, 300–600 triangles; globe a sphere; emissive at night with a small bloom-friendly halo sprite | 60–120 triangles | a billboard light point at night only |
| wires | camera-facing ribbons with catenary sag, ≥ 1 px wide | ribbons | off |
| address plates | a slab with a canvas texture atlas (name and number rendered per plate); the type B prism is geometry | same | off beyond 150 m |
| shop signs | text on canvas atlas extruded as a thin slab per sign (not per letter) with an alpha edge; real per-letter depth only within 10 m | flat quad | merged into the facade far texture as coloured streaks |
| plaques, small wall items | decals with a 0.02 offset slab | off beyond 60 m | off |
| manholes, markings, rails | ground decals | decals | baked into the overview |
| trees | 3–5 crossed alpha cards per crown plus a trunk, wind sway in the vertex shader, species-specific card set and seasonal tint | 2 cards | one impostor |
| benches, bins, bollards, signs, signals | low geometry 50–250 triangles | same | off beyond their draw distance |

Text must be legible: a street-name plate should be readable from the opposite pavement (15–20 m) at 1080p, so
give each name plate at least 256 × 128 texels in the atlas.

---

## 14. The most common mistakes

1. Iron railings on the Neva. The Neva has a granite parapet.
2. One railing pattern for all canals. There are three, and locals know them apart.
3. Blue-and-white Moscow-style plates, or one plate carrying both name and number. Here: dark navy, arched top,
   two plates; or the black lantern.
4. Lamp posts down both sides of a narrow street. Narrow streets are lit from cables and wall brackets.
5. Street trees on every street. The old core is stone; trees are in gardens, on boulevards and canal banks.
6. Sign boards, light boxes and roof signs. Separate letters ≤ 0.55 m in the band under the first-floor sills.
7. Concrete kerbs and concrete-block pavements in the centre. Granite kerb, asphalt or granite slab.
8. Tram rails on Nevsky, or no wires on it. Nevsky has trolleybus wires and no rails.
9. Benches and bins lined up along ordinary pavements. Bins at doors; benches only in gardens and squares.
10. Clean, level, new everything. Tilt 1 kerb stone in 10, patch the asphalt, dent the drainpipes, fade the
    plates, paste flyers on the pipes, park cars solid along both kerbs.
11. Saturated colours. The street is grey-pink granite, black iron, dark asphalt and pale ochre walls; the only
    strong colours are signs, flowers, traffic signs and the blue inscription on Nevsky 14.
12. Moscow words: бордюр, подъезд, шаурма. Here поребрик, парадная, шаверма.
13. A level bridge. Every canal bridge is a small hump with obelisks or lamps at its four corners.
14. Fountains, statues and benches scattered as "city decoration". Each has an address; use the mapped ones.

---

## 15. Sources

### 15.1 Publications read on 2026-12-14 — [S:key]

| key | source | what it gave |
|---|---|---|
| R961 | Rules of landscaping of Saint Petersburg, Government resolution No. 961 of 09.11.2016, text as published in 2017 (PDF, `digest.wizardsoft.ru/wp-content/uploads/media/doc/2017/post-961.pdf`); section numbers are those of its appendix on design of landscaping elements | address signs as obligatory unified elements and their kinds; sign zone between ground- and first-floor windows, one axis, one sign per tenant; 2 m clearance from plaques and road signs; bins at entrances; fence heights; awnings and drainpipes as facade equipment. **No dimensions for plates or signs** |
| R40 | Resolution No. 40 of 31.01.2017 (aesthetic regulations), as reported by Fontanka, 10.12.2018 (`fontanka.ru/2018/12/10/68693467/`) and Delovoy Peterburg, 15.08.2017 (`dp.ru/a/2017/08/15/Viveski_izmelchajut`) and 01.07.2018 | wall sign ≤ 0.62 m, letter sign ≤ 0.55 m, central districts list, 0.75 m draft for outer districts, roof-sign rule, ban on pavement boards and flag poles, permitted-typeface list. The resolution itself was not read |
| SMW | sign-permit guide, `smway.ru/soglasovanie-fasadnoy-vyveski-v-spb/` | Russian-language requirement from 1 March 2026; restates R961 placement rules |
| FO | Fontanka long read "Огни Петербурга" (`fontanka.ru/longreads/72983948`) | 400 000 luminaires, 11 000 historic-style lamps, LED programme, 1950s posts with 2–6 globes, Nevsky posts as copies with milk-white globes, 1884 arc lamps, 2005 facade lighting of Nevsky |
| DPM | Delovoy Peterburg, 22.12.2021, Field of Mars lanterns (`dp.ru/a/2021/12/22/Na_Marsovo_pole_vernulis`) | 16 torchères, 1849 design for Blagoveshchensky Bridge, form of column, pedestal and lantern |
| FG | Fontanka long read "Гранитное ожерелье Невы" (`fontanka.ru/longreads/68985331/`) | parapet instead of the planned railings; semicircular projecting descents; dates of facing; oval-pattern railing on concrete posts on Oktyabrskaya embankment; Strelka descents; Academy pier griffins. The Rossi attribution of the Admiralty pier is from a search-result summary |
| WP-PA, -TR, -AN, -BL, -RE, -GN, -KA, -LO, -EG, -BA, -LI, -IT, -KI, -SK | Russian Wikipedia articles on Дворцовый, Троицкий, Аничков, Синий, Красный, Зелёный, Казанский мост, мост Ломоносова, Египетский, Банковский, Львиный, Итальянский, Поцелуев, Старо-Калинкин мост | every size, date, span, count and railing/lamp statement in §8.3 marked with these keys |
| WP-FO, -GR, -MO, -DN, -FE | Russian Wikipedia: Фонтанка, Канал Грибоедова, Мойка (река), Дворцовая набережная, Набережная реки Фонтанки; English Wikipedia: Fontanka Embankment | lengths, widths, dates of the embankments; oval descents; one-way traffic and cycle lanes on the Fontanka |
| WP-PS | Russian Wikipedia, Дворцовая площадь | 5.4 ha; asphalt 1932, diabase setts and decorative paving 1977; four lanterns recreated |
| F25p | Fontanka, 26.05.2025 (`fontanka.ru/2025/05/26/75502943/`) | Palace Square stone types and spring re-laying |
| F04 | Fontanka, 24.01.2004 (`fontanka.ru/2004/01/24/68769373/`) | Alexander Column fence: 1.5 m, 12 cannons, spears and eagle-topped staffs |
| WP-SG | Russian Wikipedia, Ограда Летнего сада | 36 columns, 32 links, three gates, dates and makers; Charlemagne's Moika railing; Tea House 1827; 2009–2011 restoration |
| WPB | English Wikipedia, "Citizens! During shelling this side of the street is the most dangerous" | text, colours, addresses and dates of the inscriptions, plaque text and architect |
| RG | Rossiyskaya Gazeta, 19.11.2018, via search summary | "голубая табличка" |
| TJ | T—J, "детали Петербурга" (`t-j.ru/list/details-spb/`) | wheel-guard bollards 3 ft, two per arch side, materials, rare shapes; flood plates (count, 421 cm, 380 cm, districts); Soviet black-and-white plates; 1858 numbering rule; Trinity Bridge lamp designer |
| SK | Skillbox Media, "Прогулки по Петербургу: детали старого города" | about a dozen surviving historic number plates; boot scrapers, bell bowls, levelling marks, manhole inscriptions, canopies |
| F25i | Fontanka, 15.05.2025, via search summary | restored pre-revolutionary plates and insurance boards on four houses |
| DPS | Delovoy Peterburg, 08.07.2026 (`dp.ru/a/2026/07/08/tolko-prigljadites-mini`) | size II signs predominate; 190 reduced signs on three streets; size I optional |
| DPT | Delovoy Peterburg, 24.06.2025 (`dp.ru/a/2025/06/24/v-peterburge-ezhegodno-sazhajut`) | species planted, elm disease, poplar policy, flower and bulb numbers |
| MT | Mostotrest news items, via search summaries (`mostotrest-spb.ru`) | embankment railings are heritage objects restored after crashes; Staro-Kalinkin railings match the Fontanka's; former sloping descent at the Anichkov Palace |
| KG | KudaGo, "Царство чугунного кружева" | Malo-Konyushenny Bridge railing with a Gorgon mask; Summer Garden and other gates |
| SN | search-result summaries of a Petrogradsky-district tree survey and a university lecture on urban ecology; the documents themselves were not opened | species shares and the list of basic species |
| SN2 | search-result summary on the Mikhailovsky Garden railing | Parland, 1903–1907, forged links with large plant ornament |
| CC | Wikimedia Commons category tree "Street lights in Saint Petersburg" | existence of wall-mounted street lights as a category |

### 15.2 Photographs examined on 2026-12-14 — [V:key]

All from Wikimedia Commons; I opened each, and enlarged crops where needed.

| key | file | what I took from it |
|---|---|---|
| P1 | `Moika_River_embankment._Fence.jpg` | the Moika railing pattern, counts of rings and cells, pedestal form |
| P2 | `Griboedov_Channel_1.jpg` (2013) | Griboyedov railing and posts, wall courses, batter, block colours, mooring-ring niches, plates and signs on the houses, parked cars, flag |
| P3 | `Staro-Kalinkin_Bridge_1.jpg` (2013) | Fontanka-type railing units, towers, obelisk with two lanterns, crown moulding |
| P4 | `Griboedov_Canal_Embankment_next_to_Harlamov_Bridge.jpg` | stone-flag footway, old poplars on the bank, post shapes |
| P5 | `House of the St. Petersburg Diocesan Brotherhood…, street sign Borovaya 52…, November 2022.jpg` | the current address plates: outline, colour, three text lines, number plate with `ЛИТ. А` |
| P6 | `Italianskaia_ulitsa_2010_3109.jpg` | owner's plate with arms, flag and transliteration |
| P7 | `Address_table_on_Manor_of_Lomonosov.JPG` (Bolshaya Morskaya 61) | the lantern-type house sign in full |
| P8 | `Dom-s-trojnoj-numeraciej.jpg` | white-and-blue district plates |
| P9 | `Saint_Petersburg_Admiralty_Embankment_IMG_5788_1280.jpg` | crook lamp posts with pendant globes, flower baskets, advertising pillar, marigold bed with clipped hedge, gravel path and granite edging |
| P10 | `Grivtsova_Lane_at_Winter-2.jpg` | lamps on cables, lit letter signs, pharmacy cross, protective canopy, address plate, parked cars, snow |
| P11 | `RUS-2016-Aerial-SPB-Winter_Palace.jpg` | the paving pattern of Palace Square |
| P12 | `Spb_06-2012_Nevsky_various_02.jpg` (Kazan Cathedral) | lawn, fountain, lilacs, white benches |
| P13 | `Anichkov_Bridge_SPB.jpg` | bridge form, green railings, sculptures and pedestals, boat pier, wires |
| P14 | `Невский_проспект_(5).jpg` (Nevsky at the Singer House) | Nevsky twin-globe posts with baskets, trolleybus wires, signs and signals over the road, crossing signs with yellow-green frames, city-format panel, terrace, letter signs, bus lane |

### 15.3 Standards quoted from memory — [N:key]

| key | standard | used for |
|---|---|---|
| G51256 | GOST R 51256-2018, road markings | §9.2 |
| G52289 | GOST R 52289-2019, rules for applying signs, markings, signals and barriers | sign and signal heights and offsets, signal cycle |
| G52290 | GOST R 52290-2004, road signs | sign sizes |
| G52282 | GOST R 52282-2004, traffic signals | lens sizes |
| G32961 | GOST 32961-2014, natural-stone kerbs | kerb sections |
| G3634 | GOST 3634, manhole covers | cover and frame diameters |
| SP98 | SP 98.13330, tram and trolleybus lines | wire heights, gauge, track spacing, span spacing |

### 15.4 What I could not find or verify

- The city's drawing for address plates (exact millimetres, the emblem in the arch, the official typeface). Sizes
  in §3 are scaled from two photographs.
- The text of Resolution No. 40 itself: console-sign limits, colour rules and the typeface list are estimates.
- A close photograph of the Fontanka railing on the embankment itself (I measured its twin on Staro-Kalinkin
  Bridge), and any photograph of the Kryukov Canal, Winter Canal and Karpovka railings.
- Dimensions of the Summer Garden railing, the Mikhailovsky Garden railing, the Palace Square candelabra and
  the Palace Bridge railing pattern; counts of fountains and statues in the Summer Garden.
- The number and spacing of descents on each waterway.
- Heights and spacing of every lamp type; real stop-shelter and metro-sign drawings.
- Street-tree statistics for the old core (only one district survey, via a search summary).
- All GOST figures were written from memory.
