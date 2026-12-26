# Moscow — landmarks outside the Garden Ring: south and west

Dossiers for builders of hand-made models and for the bake. Area: from the Garden Ring to the MKAD, azimuth from the
world origin (55.7539, 37.6208) 130° → 180° → 300°. The centre, the north-east and the north-west have their own files.
Form follows `docs/style/landmarks.md` of Petersburg, shorter. State of the city: **December 2026** (§14).

## 0. How to read

**Tiers.** **A** = hand-built, every visitor comes here or it stands on the skyline. **B** = hand-built, simpler (one to
three materials, little sculpture). **C** = generic building with right height, colour, roof (one line).

**Trust marks.** `[S:key]` sourced (list in §17) · `[D]` counted in the OSM extract (sizes are the bounding box *turned to
the building*, height only where OSM gives one) · `[V]` measured by me on a photograph, ±10 % · `[C]` computed ·
`[N]` recalled general knowledge, not opened in a source · `[E]` estimate. **Every hex colour is E** (picked by eye from
photographs where a V stands beside it). **A sentence about looks without any mark is N**: compare
it with a photograph before modelling. Azimuths: 0 = north, 90 = east. Relations have a minus.

**The ground is not flat.** `../design/relief.md` decides it: terrain is built in the foundation wave as a vertex shear, and a landmark
stands on it through `meta.base` / `meta.pad` / `relief: 'follow'`. All heights here stay heights over the building's own ground. Four places here live from relief: the Sparrow Hills (up to 80 m above the river
[S:w-vorobyovy]), Kolomenskoye, Tsaritsyno (ravines and ponds), the Krylatskoye hills. Every dossier below gives heights
from the building's own ground. Where a place is lost without relief this is said under *Must get right*: read it now as
a demand on the terrain (known gap of the grid: the Dyakovo knoll is about 10 m too low, raise it by `meta.pad`).

**Shared materials** (as in Petersburg unless noted): gilding `#E0B24E`; white stone trim `#ECE6D8`; Moscow red brick
`#9A4B3C`; Tsaritsyno brick `#A9553F` (V); white lime-washed wall `#EDEAE0`; bronze `#3B3A33`; oxidised copper roof
`#A8C2B2` (V, Tsaritsyno — pale, never lawn green); dark sheet roof `#5A4A42` (V, Kolomenskoye); grey sheet roof
`#6E7478`; Stalin-era ceramic tile `#CFC2A6`; its granite plinth `#6B4C45`; City glass blue-grey `#7F93A6`, dark
`#2F4358`.

### 0.1 Master table

Coordinates are centres. `h` in metres to the very top.

| # | slug | Name on the plate | Tier | OSM id | lat, lon | h |
|---|---|---|---|---|---|---|
| 1 | tsaritsyno-palace | Большой Царицынский дворец | A | -6455367 | 55.61548, 37.68214 | ~32 V |
| 2 | khlebny-dom | Хлебный дом | A | -6525824 | 55.61602, 37.68447 | ~17 V |
| 3 | tsaritsyno-small | Малый дворец, Оперный дом, корпуса, ворота, галерея | A/B | §1.3 | | |
| 4 | tsaritsyno-bridges | Фигурный мост, Большой мост через овраг | A | 538142211, -7774547 | 55.61648, 37.68076 | |
| 5 | tsaritsyno-fountain | Светодинамический фонтан | A | -7707309 | 55.61748, 37.67686 | 15 S |
| 6 | kolomenskoye-ascension | Церковь Вознесения Господня | A | -21844010 | 55.66728, 37.6707 | 62 S |
| 7 | kolomenskoye-estate | Георгий, башня, ворота, Казанская | A/B | §2.2 | | |
| 8 | dyakovo | Церковь Усекновения главы Иоанна Предтечи | A | -7253310 | 55.66398, 37.6689 | ~34 N |
| 9 | alexei-palace | Дворец царя Алексея Михайловича | A | -14065287 | 55.65588, 37.65691 | ~30 S |
| 10 | msu | Главное здание МГУ | A | -3433571, -1822658 | 55.70291, 37.53082 | 239 S |
| 11 | sparrow-hills | Смотровая площадка, трамплин, канатная дорога | A | §3.2 | 55.7100, 37.5415 | |
| 12 | luzhniki | Большая спортивная арена | A | -162802 | 55.71573, 37.55377 | 57 S |
| 13 | luzhniki-halls | Дворцы спорта Лужников | B | §4.2 | | |
| 14 | luzhniki-metro-bridge | Лужнецкий метромост | A | 154377057 | 55.71199, 37.56151 | |
| 15 | novodevichy | Новодевичий монастырь | A | -1543094 | 55.72604, 37.55588 | 72 S |
| 16 | donskoy | Донской монастырь | A | 25056967 | 55.71452, 37.60207 | ~45 E |
| 17 | danilov | Данилов монастырь | B | 355669596 | 55.71083, 37.62969 | 45 D |
| 18 | simonov | Симонов монастырь | B | §6.3 | 55.71344, 37.6549 | ~40 E |
| 19 | novospassky | Новоспасский монастырь | A | -7295268 | 55.73175, 37.65661 | 78 S |
| 20 | krutitsy | Крутицкое подворье | B | -19809008 | 55.72798, 37.65867 | |
| 21 | moscow-city | Москва-Сити, 19 towers | A | §7 | 55.7490, 37.5380 | 374 S |
| 22 | bagration | Мост Багратион | A | 135629310 | 55.74732, 37.54505 | |
| 23 | ukraina | Гостиница «Украина» | A | -3889572 | 55.75148, 37.56559 | 206 S |
| 24 | white-house | Дом Правительства | A | -153792 | 55.75503, 37.57328 | 119 S |
| 25 | sev | Здание Правительства Москвы (СЭВ) | A | -5818982 | 55.75377, 37.57727 | 105 D |
| 26 | kievsky | Киевский вокзал | A | -2261797 | 55.74312, 37.56547 | 51 S |
| 27 | khmelnitsky-bridge | Мост Богдана Хмельницкого | A | -6879112 | 55.74138, 37.57093 | |
| 28 | victory-park | Парк Победы: обелиск, музей, храм, фонтаны | A | §9.1 | 55.7317, 37.50701 | 141.8 S |
| 29 | triumphal-arch | Триумфальная арка | A | -9382100 | 55.73678, 37.51999 | 28 S |
| 30 | borodino-panorama | Бородинская панорама | B | -8310817 | 55.73876, 37.5232 | 23 S |
| 31 | shukhov-tower | Шуховская башня | A | -1453198 | 55.71732, 37.61159 | 160 S |
| 32 | gorky-park-gate | Главный вход Парка Горького | A | -6913335 | 55.73144, 37.60342 | 21.6 D |
| 33 | muzeon | Музеон, Новая Третьяковка, «Гараж» | B | -3224482, 48503927 | 55.73561, 37.60676 | |
| 34 | ras | Президиум Академии наук | A | -7394180, 37786992 | 55.71075, 37.57735 | ~105 V |
| 35 | gagarin | Памятник Ю. А. Гагарину | A | -2427997 | 55.70822, 37.58252 | 42.5 S |
| 36 | paveletsky | Павелецкий вокзал | A | -7253185 | 55.72975, 37.63937 | ~30 E |
| 37 | red-hills | Дом музыки и «Свиссотель» | A | 35983847, 35983848 | 55.73319, 37.64662 | 46 / 165 S |
| 38 | dream-island | Остров Мечты | B | 589096510 | 55.69445, 37.67651 | 35 S (75?) |
| 39 | south-river-station | Южный речной вокзал | B | 66587749 | 55.68965, 37.67563 | |
| 40 | fili-church | Храм Покрова в Филях | A | 1321433340 | 55.75072, 37.51014 | ~34 V |
| 41 | zhivopisny-bridge | Живописный мост | A | 157471733, -7712053 | 55.77628, 37.44333 | 105 S |
| 42 | velodrome | Велотрек «Крылатское» | B | -7621048 | 55.76304, 37.43313 | |
| 43 | space-centre | Национальный космический центр | A | 1268692697 | 55.76225, 37.49351 | 288 S |
| 44 | khamovniki-church | Храм Николая Чудотворца в Хамовниках | A | 45463107 | 55.73207, 37.59151 | |
| 45 | catholic-cathedral | Собор Непорочного Зачатия | A | 41220145 | 55.76719, 37.57132 | |
| 46 | planetarium | Московский планетарий | B | -18135199 | 55.76129, 37.58418 | 28.7 D |
| 47 | kudrinskaya, mid | Высотки на Кудринской и МИД | A | -3556055, -3881262 | §8.4 | 156 / 172 |
| 48 | vorontsovo, cheryomushki, uzkoye, lyublino | усадьбы | B | §12 | | |
| 49 | crimean-bridge | Крымский мост | A | -1777043 | 55.73398, 37.59905 | |
| 50 | pioneers, circus, sats, paleo and others | post-war buildings | B/C | §13 | | |

---

## 1. Царицыно

The owner named this place himself. Everything here is one language: **red brick with a thick lace of white stone**,
pointed arches, no plaster. Bazhenov 1775–85, then Kazakov 1786–96; ruin for 200 years; rebuilt 2005–07 [S:w-tsar].
OSM tags the whole ensemble `building:colour #FFA858` (pale orange) and the palace roof `#77BC5C` (lawn green): both wrong.

### 1.1 `tsaritsyno-palace` — Большой Царицынский дворец (A)
**Facts.** Matvey Kazakov 1786–96; roof, towers' tops and interiors are of 2005–07 [S:w-palace].
**Position.** -6455367, 156 × 53 m, long axis east–west; the parade front faces **north** (0°) to the meadow, the south
front the park. OSM already splits it in 11 parts (centre -6455375 75×25; side blocks -6455374, -6455417 44×40; eight
towers -6525825 … -6525832, 13–14 m wide), but only the centre has a height (25).

| Part | m | |
|---|---|---|
| plinth of white stone / basement | 0–2 | V |
| centre block, wall to cornice | 17–18 | V |
| centre block, roof ridge | 25 | D, V agrees |
| side blocks, wall to cornice | 12–13 | V |
| side blocks, roof ridge | ~21 | V |
| towers, brick shaft to the white crown | 18–19 | V |
| towers, crown with openwork gables | 19–26 | V |
| towers, corner pinnacles with gold tips | to 29–32 | V |

**Parts, bottom to top.** *Centre*: 11 bays; ground floor with pointed windows in white frames; a **white portico of
paired columns, three bays, only one storey and a half high**, carrying a balcony; a dark iron balcony line across the
whole front; the upper row is tall pointed windows under white hood-moulds that link into a continuous zigzag; white
arcaded frieze. Roof: long hipped, in **two steps** with a flat ridge strip. *Side blocks*: five-bay open arcade
(loggia, dark inside) in the middle of the upper floor, white pilasters below; hipped roof with a flat square top and two
small white openwork attics. *Towers* (8, chamfered square ≈ octagon): slender white engaged columns on the corners the
full height; two rows of narrow pointed windows; crown = four openwork white gables, a steep concave copper roof between
them, eight white pinnacles with gilded points; the inner **east** tower carries a dark weather vane
(the photograph looks south, so east is on its left).
**Materials.** Brick `#A9553F` (V), white stone `#E9E1D2`, roof `#A8C2B2` with darker seams `#8AA596`, tips `#E0B24E`,
iron `#1C1E1F`.
**Around.** Wide lawn with an oval path, pink-grey granite paving `#C9B6A8`, foundations of the lost Bazhenov palace laid
open (140498379 etc.), low black lamps with 3–5 globes, no cars, no asphalt. Bronze pair Bazhenov and Kazakov (node
3076593227).
**Night.** Warm floodlight from the ground; towers brighter than the walls; windows dark.
**Known by:** (1) the north front from the meadow by the Bread House; (2) from the air over the pond with the white church
in front; (3) the south front through trees.
**Must get right.** 1 the eight *spiky* towers — a box with a green hip is the mistake we would make now; 2 pale
verdigris, not grass; 3 white lace must be relief, not a painted band; 4 the portico is small and white; 5 no doors to
shops, no plates, no drainpipes on the front.

### 1.2 `khlebny-dom` — Хлебный дом (Кухонный корпус) (A)
**Facts.** Bazhenov 1784–85; glass roof over the court 2005–06 [S:w-khleb]. -6525824, 55 × 54 m, square with **strongly
rounded corners**, 2 storeys; joined to the palace by the gallery (1.4).

| Part | m | |
|---|---|---|
| bare brick basement | 0–2.5 | V |
| lower row: tall pointed windows in white | 3–7 | V |
| row of **round** windows (white rings) | 7–8 | V |
| white cornice with drops | 8.5–9 | V |
| upper row: two-light arched windows with a dot above | 9.5–12.5 | V |
| parapet: white open balusters + brick piers + white points | 13–15 | V |
| grey-blue glass dome of the court, flat, 8–12 folds | to ~17–18 | V |

White stone chains (rusticated strips) between every window; green drainpipes `#7FA79A` on the front (V: they are really
there). Two high reliefs of a **round loaf with a salt cellar**, on the fronts turned to the palace side [S:w-khleb]. Over the loaf a white
shell-like crest. Roof between parapet and glass: `#8FA97E`.
**Must get right.** Rounded corners; the row of round windows; the glass dome (OSM height 12 is the wall only).

### 1.3 Small palaces and service houses
| Object | Tier | OSM | Size, height | What makes it |
|---|---|---|---|---|
| Малый (Полуциркульный) дворец | A | -6455368 | 20×14, h ~8 E | half-round front, white monogram relief, 1 floor, flat roof with parapet |
| Средний дворец (Оперный дом) | A | -7677747 | 41×21, h 17, lantern 19 D | parapet of white rings and gables, **two white double-headed eagles** on the short ends; paler white-stone share |
| 1-й Кавалерский корпус | B | 93038203 | h 12–15 D | brick, white frames |
| 2-й Кавалерский корпус (Восьмигранник) | B | 38446449 | | octagonal plan, brick, 1 floor [S:w-tsar plan] |
| 3-й Кавалерский корпус | B | 93038201 | | half-round pavilion on the corner, small belvedere on top [S:w-tsar] |
| Входной павильон | C | 93038202 | glass | modern, low, underground lobby |
| Оранжереи | B | 176631992 … 995 | 1 fl. | glass south fronts, white frames |

### 1.4 Gates, gallery, bridges
**Галерея-ограда** -6455372 with the **Солнечные ворота** -7677745 (1784–85 D; between palace and Bread House): an open
arcade of paired white columns ~4 m high under a brick entablature with white triangles (V), in the middle a passage
between two square piers with white pinnacles, over it a **half-circle of white "sun rays"** cut as open lace against the
sky, top ~11 m V. A.
**Фигурные (Виноградные) ворота** 105134127, 15 × 5 m: two round towers with white points, pointed arch, from the key a
hanging white **bunch of grapes** [S:w-tsar]. B, very photographed.
**Фигурный мост** 538142211, 44 m, 1776–78: road passes *under* a wide pointed arch; on top a brick parapet with
Maltese crosses and **two pairs of round towers with white crowns**; white zigzag along the vault. A. OSM knows only a
3 m footpath: build model with its own outline ~44 × 12 E.
**Большой мост через овраг** -7774547, 83 × 7.5 m, 1778–84: three high pointed arches of brick, white five-petal rosettes
and stars in the spandrels, stone parapets. In reality ~14 m deep ravine E: needs a dug ravine or it becomes a wall.
**Оранжерейный мост** -9243365 B; **arched foot bridges to the fountain island** -7707308, -7707307 B (steel, light).

### 1.5 `tsaritsyno-fountain`, ponds, park pavilions
**Fountain** -7707309 on the horseshoe island of the Средний пруд (-70713): round basin ⌀ ~51 m [D] (55 m [S:w-tsar]),
915 jets up to 15 m, 82 pumps, light and music [S:w-tsar]. White granite kerb, low bars; ring of outer jets leaning in,
centre high. Use the basin/flood hooks of the model contract; season May–September N. A.
**Верхний пруд** -70714. Quay path with benches, swans N.
| Pavilion | OSM | Size | Look |
|---|---|---|---|
| Миловида | -6002825 | 16×10 h7 D | pale yellow `#E3CC98`, open arch through the middle, white statues in niches |
| Нерастанкино | 104820749 | 13×5 h8 D | cross plan, white Ionic columns, small dome |
| Храм Цереры «Золотой сноп» | 104820755 | ⌀6.5 h9 D | eight white columns, dome, **gold sheaf** on top; OSM parts are usable as they are |
| Арка-руина | -12966503 | 11×2.3 h5 D | broken brick arch on an islet |
| Гротесковые мосты | 533077581, 538142158 | | rough boulders |
| Плотинные ворота | -13734735 | | brick piers |
**Церковь «Живоносный источник»** -11168236, 38 × 17, bell tower 25–27 D: V: **pale blue-white walls `#CBDDDD`, black-grey
sheet dome on a white drum, small gold cupolas**, three-tier bell tower with a gold tip. Elizabethan baroque: octagon on a cube, faceted dome, paired pilasters and volutes
picked out in white [S:w-tsar]. A (it stands in every photo).

---

## 2. Коломенское

White churches on the high bank in a meadow; between them only grass, old oaks and gravel. OSM: **no heights, no colours
and no part heights for any of them**.

### 2.1 `kolomenskoye-ascension` — Церковь Вознесения Господня (A, UNESCO)
**Facts.** 1532, for Vasily III, first stone tent church; 62 m [S:whc, S:sobory-voz]. -21844010, 43.5 × 43 m with the
gallery; altar side to the river (east). Four OSM parts = core 31 × 29 and three stairs.

| Part, bottom to top (V on the total of 62) | from–to m |
|---|---|
| gallery (гульбище) on round and pointed arches, open vaults below | 0–7 |
| gallery parapet, posts, lean-to sheet roofs over the porches | 7–13 |
| cross-shaped body: flat corner pilasters with Renaissance capitals, long **pointed gables ("arrows")** on each face, few narrow windows | 7–23 |
| three rows of keel-shaped **kokoshniks**, the middle ones big | 23–30 |
| octagon, 14 m wide, one window a side, double corner pilasters | 30–37 |
| small crown of kokoshniks | 36–38 |
| tent, eight sides, laid with a **net of white faceted stones (diamonds)** | 38–54 |
| small octagonal neck + flat cap | 54–57.5 |
| gold ball and cross | to 62 |

The tent alone is given as 28 m in one source and 20 m in another; from the photograph about 17–20 m. Use the table.
**Plan.** Core about 20 × 20 with short arms; three long **covered stairs**, two turning at right angles, on arches.
**Materials.** White wash `#EDE8DB`, tent slightly warmer `#D9D2C0`, all small roofs `#5A4A42`, cross `#E0B24E`.
**Around.** Mown meadow, red gravel path `#B0685A`, stone "tsar's seat" on the river side of the gallery N; nothing else.
**Night.** Soft white from below N.
**Must get right.** 1 no onion dome; 2 the width shrinks in clear steps, the tent is one third of the height; 3 the
diamond net; 4 stairs with roofs on arches, not a solid podium; 5 the drop to the river behind.

### 2.2 The rest of the estate
| Object | Tier | OSM | Size | Look (V where marked) |
|---|---|---|---|---|
| Колокольня церкви Георгия | A | 127192082 | ⌀9.5, h ~32 V | white round tower: smooth base 10 m, tall open arches with one bell each, ring of round kokoshniks, dark dome `#4A3B35`, white lantern, small cap |
| Церковь Георгия Победоносца | B | 74203146 | 13×13 | low white cube beside it |
| Водовзводная башня | A | 74203199 | 12×10, h ~18 V | white gate block with an arch, above it a narrow square tower under a **wooden "barrel" roof** of brown shingle, ridge as a keel |
| Передние ворота | A | -7253306 | 71×17 | three parts; white, two unequal arches with a hanging weight, over them a **clock tower with bell stage and tent roof**, ~25 E; Приказные and Полковничьи палаты on both sides |
| Спасские (Задние) ворота | B | -7253305 | 46×12 | white, two arches, low |
| Казанская церковь | A | 37801055 | 31×24 | white, **five deep-blue domes with gold stars**, tent bell tower at the west with a covered passage; h ~38 E |
| Сытный двор | C | -7253307 | 37×30, 2 fl. | white, brown shingle |
| Дворцовый павильон 1825 | B | 74203185 | 22×12 | yellow `#E2C98F`, six white columns, lions N |
| Домик Петра I | B | 434720581 | | dark logs, Arkhangelsk |
| Моховая башня Сумского острога, башня Братского острога | B | 339190979, 339190983, 339190992 | | grey-brown log towers with tent roof |
| Георгиевская церковь (деревянная) | B | 339190991 | 25×13 | log, shingle domes |
| Водяная мельница | C | 74203176 | 10×4 | |

### 2.3 `dyakovo` — Церковь Усекновения главы Иоанна Предтечи (A)
XVI century; the only many-pillar church besides St Basil's that survives [S:hse-dyak]. -7253310, 24 × 24 m. Five
octagonal towers: a central one about twice the others [S:hse-dyak] and four low corner ones, tied by galleries; the
middle one rises in steps: octagon with flat panels and stripes, **three rows of sharp triangular gables**, half-round
niches, then a very wide drum made of a **ring of thick half-columns** under a heavy round cornice and an almost **flat
saucer dome** with a cross (V, PastVu 67197, 1986); h ~34 N. The four small ones repeat it: octagon, triangular gables, low
cap, ~17 E. On the west a two-arched belfry wall. White `#EDE8DB`, domes dark grey `#54575A`. Stands across a ravine 380 m south of the Ascension, in trees, with an old graveyard.
**Must get right.** Squat and heavy; flat lids on wide drums, no onions, no helmets.

### 2.4 `alexei-palace` — Дворец царя Алексея Михайловича (A)
**Facts.** 1667–72, taken down in 1767; rebuilt 2010 on another spot, 1.6 km south-west of the old one, concrete frame in
log cladding [S:cyclo-pal, S:mos-pal]. -14065287, 131 × 80 m, **no parts, no height**; up to ~30 m [S:w-kolpal].
**Plan.** Not one house: a loose chain of 6–7 log towers of different height, joined by passages, round an open yard.
**Shapes seen (V, from the square in front; check left/right against the OSM outline before building).** Left: the **Dining hall** — white stone-painted ground floor with small windows,
above it red-brown logs and a huge **onion-like four-sided "cube" roof in green scales** with a gold tip, wall 8 m, roof
to ~20. Behind it a small tower with a green onion. Centre-left: two or three slim green tents and an open porch with a
painted barrel. Centre: the Tsar's hall, two storeys, white-framed windows in rows, long green scale gable, at its right
end the tallest tower, square with a steep **green tent, three rows of dormers and a gold double-headed eagle**, ~30 m.
Right: the Tsarina's rooms — plain red-brown logs, **brown shingle tents**, no paint.
**Materials.** Logs `#9C4B2B`; green scales `#2F5E48`; brown shingle `#4A352C`; window frames white with colour
`#E8E0CC`, ornaments red/green/gold; white base `#E6E0D2`.
**Around.** Brick-paved square, benches with granite blocks, lawn, thin young trees; in reality also tall lamp masts.
**Must get right.** Many roofs of different kind (cube, barrel, tent, onion) in two colours; round logs with corner
notches; it stands outside the old estate — do not put it beside the churches.

---

## 3. Воробьёвы горы

### 3.1 `msu` — Главное здание МГУ (A)
**Facts.** 1949–53, L. Rudnev, S. Chernyshyov, P. Abrosimov, A. Khryakov, V. Nasonov; the tallest building of Europe until
1990 N; **239 m** with spire, 182–183 m without [S: skyscraper lists and the English Wikipedia; the Russian one says 235, culture.ru "about 240"]. The spire has been under restoration since July 2025; the high works stopped for the winter and go on in spring 2027 [S: msk1.ru, search text]; whether scaffolding stands now was not found: draw it whole.
**Position.** Whole outline -3433571, 445 × 237 m, tower part (корпус А) -1822658. Long axis 135°; **the front looks
north-east (45°)** straight down the alley to the deck (1.0 km) and the stadium (2.0 km) [C].

| Part | from–to m | |
|---|---|---|
| dark red granite plinth, stairs, portico of the club side | 0–8 | N |
| central body 66 × 55 | to 110 | D |
| upper body 36 × 36 | 110–135 | D |
| crown with corner obelisks and wheat, 15 m wide neck | 135–183 | D, S |
| spire, five-sided, yellow glass | 183–239 | S (the OSM part ends at 240: good, keep) |
| star with ears of wheat on top, ~9 m across | top | N |
| four corner towers of the body, ~14 m wide | to 90 | D |
| side wings, 18–19 storeys | ~65 E | S storeys |
| end blocks, 12 storeys | ~45 E | S storeys |
| corner towers with clock (west) and barometer/thermometer (east) | ~75–80 E | |

Clock dials 8.74 m across [S:w-msu] — a fact for the eye: they are readable from the deck.
**Look.** Vertical ribs from ground to cornice in warm ceramic `#D3C6AC`, spandrels a little darker, window metal dark;
each setback ends in a parapet with obelisks, vases, wheat. Statues at the portico (a boy and a girl reading), Lomonosov
bronze in the alley N, busts on both sides, long basins with round lotus-like fountains toward the river [S:w-msu].
**Night.** Spire and crown white-gold, body with warm floods in the setbacks, red aircraft lights.
**Known by:** from the deck; from Luzhniki across the river; from Moscow City.
**Must get right.** 1 symmetry with five peaks, not one tower; 2 the wings make a deep court of honour; 3 spire yellowish
and slim (5 m at the foot); 4 the park is axial: alley, basins, spruces, no cars.
**Other campus** (C): Фундаментальная библиотека -3415564 (glass, columns), ГАИШ observatory -4227357 (three silver
domes), 1-й/2-й учебные корпуса 27123383, -4281449, Ботанический сад 24971384.

### 3.2 `sparrow-hills` — смотровая площадка, трамплин, канатная дорога (A)
* **Смотровая площадка** (no polygon in OSM; 55.7096, 37.5420, 1008 m from the tower at 41° [C]). 1948 [S:w-vorobyovy].
  A semi-round terrace beside улица Косыгина with a **polished red-granite balustrade** `#7A4640` ~1.1 m, granite
  paving, lamps with globes, souvenir tents, view to Luzhniki, the City and seven spires. Up to 80 m over the river.
* **Канатная дорога.** Opened 26 Nov 2018, 720 m, two sections, 8-seat closed cabins [S:w-rope, D]. Line 272262247 from
  lower-south station Воробьёвы горы (55.70812, 37.54525) → Новая Лига (55.7109, 37.54676) → over the river → Лужники
  553875460 (55.71302, 37.55099); seven pylons (nodes 5563219353/354, 7687043590/591, 8382586462/463, 14101004519).
  Cabins grey-white with dark glass `#C9CDD0`. The extract also has an upper station 874664001 by the deck, a zip-line
  944717096 across the river and a separate chair lift 1219756578.
* **Трамплин.** The old K-72 of 1953 was replaced: **new K-75, opened 25 Dec 2025**, with judges' tower, three-storey
  building and gabions [S:m24-jump, S:msk1-jump]. OSM: tower 1290851627 (107 × 14 m, tagged as a *building* 107 m long),
  runs 1290851625/626, stadium 1290851628. Build as a slim inclined deck on a steel frame, take-off ~h 25–30 E over the
  slope, white-grey steel. No plate "28 с39".
* **Храм Троицы на Воробьёвых горах** 62367887: 1811–13, empire, one dome, two-tier bell tower [S:w-troitsa]; pale green
  walls `#BFD3B8` N, white columns, grey-green dome. B.
* **Дворец пионеров** §13.
**Must get right.** Without a height difference there is no deck and no ski jump. Minimum: raise a terrace strip along
улица Косыгина by ~20 m with a wooded slope to the embankment (planner's decision, touches ground heights).

---

## 4. Лужники

### 4.1 `luzhniki` — Большая спортивная арена (A)
**Facts.** 1956; rebuilt 2013–17 for the World Cup **behind the kept outer wall**; 81 000 seats [S:mos-luzh, S:w-luzh].
Height **57 m**: a visitors' walk almost 1 km long runs round the roof at that level [S:luzh-57]; OSM gives only 8 storeys
(~26 m): **wrong, twice too low**.
**Position.** -162802, 317 × 251 m, long axis 137°; main entrance on the north-east (46°) with **Lenin** at 189 m (node
986991644), then the alley to the metro. Olympic cauldron 1423385313.

| Part | from–to m | |
|---|---|---|
| granite steps and plinth | 0–2 | E |
| ring of tall **square pillars** (about 70–80 bays), wall and windows set back behind | 2–22 | E |
| entablature with inscriptions, thin cornice | 22–25 | E |
| recessed glazed ring | 25–28 | E |
| roof: flat dome with an oval hole, edge overhanging, walk with a rail on it | 28–57 | S top |

Roof skin of translucent polycarbonate `#C9CDD0`, canopy lengthened inwards (11.5 m in
one source, 14 m in the city's own page); the whole roof is a **media screen**, ~30 000 m² [S:mos-luzh]. Walls light sand `#DCCDAE`.
**Around.** Wide asphalt-and-granite ring with lawn, spruces, benches; steel fence; no cars.
**Night.** Roof glows in moving colour, wall in warm light between the pillars.
**Must get right.** 1 the temple-like colonnade of 1956, not a modern bowl; 2 the roof is higher than the wall; 3 open
oval in the middle with green field below, seats wine-red and gold.

### 4.2 Halls and the rest
| Object | Tier | OSM | Size | Look |
|---|---|---|---|---|
| Дворец водных видов спорта | B | 127909765 | 164×85 | rebuilt; old pillared fronts at the ends, long glass sides, sand and white |
| Малая спортивная арена | B | 127908276 | 145×85 | pillared front as the big one, flat vault |
| УСЗ «Дружба» | B | 52708461 | 95×94 | "starfish": folded white concrete shell on 28 legs N, central flat dome |
| Дворец гимнастики Ирины Винер | A | 584904933 | 138×91, h 40 D | 2019; roof as a **falling golden ribbon**: waves of `#C9A15A` to silver, glass front 25–26 m [S:w-viner] |
| Ледовый дворец «Кристалл» | C | 579739389 | | |
| Лужники, северное и южное ядро, набережная | C | | | rows of limes, quay of granite |

### 4.3 `luzhniki-metro-bridge` — Лужнецкий метромост (A)
154377057, 1017 × 33 m, axis 37° D. 1958, rebuilt 2000–02. Two decks: road above (25.8 m wide), metro below; river arches
45 + 108 + 45 m; the station **Воробьёвы горы** (272 m) hangs over the water inside the lower deck, walls all glass
[S:w-metrobridge]. V: from the water the lower deck is one long **turquoise-framed glass band** `#3FA5A6` with a blue
line under it, on two pairs of white piers with slanted struts; a **grey concrete arch** rises in the middle through the
gap between the decks; the road deck stands on rows of thin posts and climbs toward the hills; lamp masts on top. Concrete `#CFCFC9`; glazed escalator gallery and entrance pavilion on the
hill side (-17243414). Trains must be seen through the glass, lit at night.
**Must get right.** Two levels with air between them; the glass band; the arch seen only above the lower deck.

---

## 5. `novodevichy` — Новодевичий монастырь (A, UNESCO)

**Facts.** Founded 1524; the red-and-white dress is of the 1680s [S:w-novodev]. -1543094, 304 × 227 m.
**Whole.** White brick wall ~900 m long, up to 13 m, 3 m thick [S:w-novodev], with swallow slits and a walk; **12
towers**: four round at the corners, eight square; white bodies, on top of each a **red open crown with white points and
arches** (ids -1834618 … -1834632; OSM h 10 or none; real ~18–20 E).

| Building | OSM | What OSM has | Should be |
|---|---|---|---|
| Смоленский собор | -9328168 | domes at 21–24 m | total ~42 N: body to 20, white, no red; four **grey-silver** helmets, the middle dome **gold**; tall narrow drums; round it a one-storey **white arcade gallery on fat short columns** with a gabled porch, grey sheet roof (V, PastVu 497624). Source for the height not found |
| Колокольня | -20597062 | 72 m, 7 parts, good | 72 m [S:w-novodev]; octagonal tiers alternating closed / open arches, red with white columns, gold onion. Keep parts, add columns, arches, balustrades |
| Преображенская надвратная | -3134995 | 18 m, 2 parts | ~32 E; red tower with three rows of white-framed windows and white corner columns, on top white **scallop-shell gables** and five gold domes on red-white drums close together (V); north gate = main entrance |
| Покровская надвратная | -3134994 | 21 m, 8 parts | ~30 E; three towers with domes in a row, south gate |
| Успенская церковь с трапезной | -9328170, 128945765 | 9–15 m | red long hall, one gold dome, green roof |
| палаты (Лопухинские, Мариинские, Певческие …) | area list | | red with white frames, 2–3 fl. C |

**Materials.** Red `#A8473C`, white `#EFEBE1`, roofs green `#4F7F66`, gold.
**Pond.** Большой Новодевичий пруд 127881292, 492 × 126 m: *the* view is from its north-west bank, wall and bell tower
mirrored. Bronze **duck with eight ducklings** (node 2315226688), park -1543095 with willows, benches, a path.
**Night.** Strong warm floods on the bell tower and domes, wall softer; the mirror works.
**Must get right.** 1 heights (cathedral is almost twice OSM); 2 red crowns on white towers — the signature; 3 the
cathedral itself is white; 4 no parked cars on the pond side. The cemetery behind the south wall: C, trees and paths, no
names of the buried.

---

## 6. Other monasteries

### 6.1 `donskoy` — Донской монастырь (A)
25056967, 264 × 264 m, a true square turned to the compass; founded 1591 [S:w-donskoy].
* **Walls and 12 towers** 1686–1711 [S:w-donskoy]: red brick, white stripes; towers square and round, each with a **red
  crown like Novodevichy's but the bodies are red too**. OSM: 94458856, 94458833, 94458845 at 15 m, 94458828 at 17 m,
  small ones 6 m (too low, make them ~12 E).
* **Большой собор** 127171008, 54 × 50 m, 1684–98 [S:moskv-don, S:booksite]. OSM: **no height, no parts, no colour.**
  Four-petal plan with a gallery around. Red brick `#9A4B3C`, white columns, window frames and a white shell-less
  cornice. **Five gilded domes: the big one in the centre and four standing on the axes (N, E, S, W), not in the
  corners** [S:w-donskoy] — unique, and the bake's "five domes in corners" rule must not touch it. Heights E: gallery 6,
  walls 20, drums 31, crosses ~45.
* **Малый собор** -15764149, 1591–93, h 25 D: small, one dome, rows of kokoshniks; painted in the found old colour after
  2014–16 [S:w-donskoy], warm red `#B4604C` with white E; low refectory, tent-like small bell tower.
* **Надвратная колокольня** over the west gate 94458838, 1730–53 N, three tiers, plaster red with white, ~45 E.
* **Тихвинская надвратная** 233513253: north gate, red with moulded brick ornament, one dome, ~28 E.
* **High reliefs of the first Christ the Saviour cathedral** built into the east wall (node 2418895983): grey-white
  stone figures behind an arcade; do as 6–8 bas-relief slabs.
* Old cemetery: classical tombs, birches, no cars. Донской крематорий and new cemetery to the south: C.

### 6.2 `danilov` — Данилов монастырь (B)
355669596; founded 1282 [S:w-danilov]. The best-mapped monastery of the sector: **Троицкий собор** -20162939 h 35 with 169
coloured parts (cream `#F7CB79`, six-column portico, one dome) and the **pink gate church and bell tower** -20255924 h 45,
11 parts, `#E9A39A`, tiers with white columns. Use OSM parts, add columns and roofs of the towers. Собор Святых Отцов
75512625 white with green roofs, B. White wall with low square and round towers under grey tents. Residence of the
Patriarch 75517203 (1980s, white, mosaic), hotel «Даниловская» 75520056, C.

### 6.3 `simonov` — Симонов монастырь (B)
Only the south wall with three towers, the refectory and the Tikhvin church survive; the rest was blown up in 1930
[S:w-simonov]. **Дуло** 305865180 (⌀ ~19 m, 55.71344, 37.6549): many-sided
**brick** shaft tapering upward with flat vertical ribs, loops in rows, a jutting belt set with small white-blue tiles, an
open ring of arches above it, then a **brick cone tent (not a sheet or wooden one)** with little dormers, and on it a
**two-storey brick lookout with arches and a small cap** (V, PastVu 25285, 1980). Heights E: shaft to 17, belt and arches to
21, tent to 31, lookout to ~38. All `#A8573A`. **Солевая**
305865189 (eight-sided), **Кузнечная** 305865184 (five-sided, small lookout with a dome [S:moskv-sim]); OSM says 6 storeys
and a dome for a tent. Walls 305865196, 305865198, 305865192, ~7 m high [S:moskv-sim], red brick, wooden roof over the
walk. Beside: Старая трапезная 216243246, Сушило 216243245, Тихвинская 305865191 (red with painted "diamond" pattern N).
**Must get right.** The towers' tents are half of their height.

### 6.4 `novospassky` — Новоспасский монастырь (A: river view, bell tower)
-7295268. **Bell tower** 53819488 over the east gate, 1759–85, **78 m [S:w-novospas] — OSM 57: wrong.** Four tiers
diminishing, white and pale yellow `#F0DDA6` with paired columns, **no pointed spire: a flat dark dome**, thin cross (V:
OSM parts give 23 / 17 / 15 / 12 m widths, stretch the heights ×1.35).
**Спасо-Преображенский собор** -9354546: white cube on a gallery, four **blue** domes with stars and one **gold** (D
colours right), D heights 21–24 too low: ~38 E. Покровская 53819491, Никольская -3661884, Знаменская 53819489
(classicism, columns). White walls with six towers, brown shingle roofs `#5A4335`.
**Новоспасский пруд** 23359303 (277 × 50) under the south-west wall: second mirror view of the city after Novodevichy.

### 6.5 `krutitsy` — Крутицкое подворье (B)
-19809008. A quiet cobbled village behind houses: **Теремок** over the double gate — the front **entirely covered with
green-yellow-brown glazed tiles**, three windows with twisted columns, steep roof (1693–94 N); long brick covered passage
(645359440, 36 m) from it to the red brick **Успенский собор** 242682006 with five brown scale domes, bell tower with tent;
Воскресенская church 645359435; wooden houses of 1812 veterans [S:w-krut]. Cobbles, thick limes. The tile front is the
one thing to model by hand (25 × 9 m E), all else B.

### 6.6 Others
* **Андреевский монастырь** 1433216419, -1111327 (55.7119, 37.5751): white gate church with coloured tiles under the RAS
  hill, B; Воскресенская 404376424, Иоанна Богослова 239160154 — OSM has 6 levels for churches: use h ~28 and ~38 E.
* **Николо-Перервинский** 39577159 (55.66925, 37.71915): **Иверский собор** 41758525, 37 × 37, 1908, neo-Byzantine cream
  body with one huge grey dome (h ~50 E), seen across the river from Kolomenskoye [S:w-pererva]; Никольский собор 41758157
  with a five-tier bell tower. B.

---

## 7. `moscow-city` — Москва-Сити (A as an ensemble)

The main skyline of today's Moscow. Rule: **each tower its own shape and its own glass**; seen from 5–8 km as a bundle, so
the outlines matter more than the storeys. Heights D unless marked; forms N/V.

| Tower | OSM | lat, lon | h, floors, year | Shape and skin |
|---|---|---|---|---|
| **Федерация «Восток»** | -20250737 (complex -14060559) | 55.7497, 37.5374 | 374 S, 95, 2017 | triangle with bulging sides, whole height **curves back like a sail** to a sharp edge; dark blue glass `#2F4358`, horizontal hair lines; two dark belts of machine floors |
| Федерация «Запад» | -20250734 | same | 242.4 S, 63, 2008 | the same sail, shorter, turned toward the first; common podium |
| **ОКО Южная** | 336763322 | 55.74937, 37.53407 | 354, 85, 2016 | faceted crystal, cut top, light blue `#8FA6B8` with white edges |
| ОКО Северная | 334490265 | 55.75002, 37.53456 | 245, 49, 2016 | the smaller crystal |
| Neva Towers 2 / 1 | -15867254 / -15867259 | 55.7519, 37.5345 / 55.7511, 37.5337 | 345, 79, 2019 / 302, 69, 2020 | slim New York boxes with setbacks, white vertical fins `#D9DCDC` |
| **Меркурий** | 52929368 | 55.7505, 37.53936 | 338.8 S, 75, 2013 | stepped shaft of four shoulders with slanted tops (338/296/192/79 D); **copper-orange glass** `#B9683C`; LED front near the top |
| Евразия | -20250745 | 55.74897, 37.53484 | 309, 71, 2014 | grey-blue shaft with convex ends, crown recessed; dark podium |
| **Город Столиц** | 449533855 / 37448944 | 55.74737, 37.53906 | 302, 76 / 257, 69, 2011 | two stacks of blocks **shifted against each other** every ~15 floors; beige stone and dark glass in bar-code stripes `#B9B3A5`/`#41505C`; office 37448943 h 76 with a round corner |
| Башня на Набережной C / B / A | -13560918 / -13560919 / -13560920 | 55.74675, 37.5368 | 268, 59 / 127 / 85, 2004–07 | three steps, C with a rounded long side, blue |
| Империя | 52929377 | 55.74816, 37.54022 | 238, 59, 2011 | oval plan, wave at the top, blue-green `#41616E` D |
| **Эволюция** | -7883120 | 55.74836, 37.54212 | 246 S (Wikidata's 255 is wrong), 55, 2015 | **twist**: square ~30 m with cut corners, each floor +3°, over 156° in all; two unequal arches on the roof spanning 41 m [S:w-evol]; mirror glass `#6F889E`, edges as white ribbons (V). OSM's 14.5 m slices give the angle: use them only for that |
| Moscow Towers | 894780272 | 55.75093, 37.54081 | 283, 62, 2024 | two joined slabs, dark blue, thin fins |
| IQ-квартал | 550161227 | 55.74755, 37.53498 | 169 / 135 / 85, 2017 | three grey slabs with a shifted grid |
| Северная башня | 35543227 | 55.75184, 37.53266 | 108, 27, 2008 | long curved slab, light stone `#C9C3B4` stripes, glass atrium |
| Башня 2000 | 52520573 | 55.7463, 37.54617 | 104, 34, 2001 | **on the other bank**, blue glass, cylinder and slab, foot of Bagration bridge |
| Capital Towers: Park / Central / River | -17732027 / -17732028 / -17732029 | 55.7514, 37.5486 | 295 × 3, 2023 | three equal thin shafts by the river east of the City, glass `#7F93A6`, rounded corners |
| iCITY: Space Tower / Time Tower (by address and year [C]) | 1373386505, 1373386506 | 55.7552, 37.5301 | 256 S, 61, 2025 / 161 S (OSM guessed 141 from a satellite picture) | glass; low podium |
| Афимолл Сити | -10132480 | 55.74915, 37.53961 | ~40 E | mall in the middle, **flat glass dome**, terraces; roof as a square |
| Экспоцентр, Национальный центр «Россия» | -7090387 | 55.7499, 37.5445 | 1–4 fl. | white low halls between the City and the park, C |
| Под строительством | -19933643 (299), 1485970697, 1485970698 | 55.7533, 37.5296 | | cranes and concrete cores with green nets; see §14 |

**City floor.** Not a street but decks: grey granite, glass canopies, steps, few trees, metro pavilions; the ring road TTK
passes in a trench on the west (Киевская ж.д. ТТК 389261007). Embankment Пресненская with granite steps.
**Night.** This is where it matters: Federation with white vertical lines, Mercury amber, Evolution white spiral, City of
Capitals coloured edges, OKO white crown, media screen on Mercury and on the Federation podium; red obstruction lights
at tops and thirds. Windows lit at random up to midnight 40 %, later 10 % E.
**Known by:** (1) from Taras Shevchenko embankment beside the Ukraina; (2) from the Sparrow Hills deck; (3) Кутузовский /
Новый Арбат axis, where the towers stand behind the bridge (photo city26); (4) from Филёвский парк over the water.
**Must get right.** 1 twist of Evolution; 2 copper Mercury; 3 shifted blocks of the City of Capitals; 4 sail of the
Federation; 5 no Petersburg windows, plates, drainpipes; 6 reflections of sky, not flat grey.

### 7.1 `bagration` — Мост Багратион (A)
135629310, 218 × 16 m, axis 147°. 1997; 214 m long, main span 147 m, 14 m over the water; two levels: **glazed gallery**
with moving walks below, open deck with a **glass-roofed crown of steel hoops** above; truss 12 m high [S:w-bagr].
Glass `#8FA9B5`, frame white-grey. **Closed since 12 May 2025 for a rebuild that may last until 2030; the north vestibule
is being taken down** [S:iz-bagr, S:msk1-bagr]. Proposal: draw it whole as before 2025 with the north entrance fenced.
OSM: `beam`, one deck: no glass, no truss.

---

## 8. Пресня, Дорогомилово, Хамовники

### 8.1 `ukraina` — Гостиница «Украина» (Рэдиссон) (A)
1957, A. Mordvinov, V. Oltarzhevsky; 206 m with a 73 m spire, 34 floors [S:tripster-ukr, S:enw-ukr]. -3889572, 139 × 87 m;
**front to the river and the White House, north-east (≈ 63°)**. The 31 OSM parts are right in size: wings 28 and 42 m,
corner turrets 42–60, tower 53×30 to 68, 34×25 to 100, 20×20 to 120, neck to 132, spire 132–206. No colours in OSM.
**Look.** Plinth of granite `#6B4C45`, ceramic `#D2C5A8`, vertical ribs; turrets with obelisks and wheat vases on every
corner; spire steel-gold with star in wreath; clock on the tower N. In front the park with Shevchenko's statue and the
granite embankment with the pier of the "Radisson" river ships (big white all-glass yachts — a landmark of their own, B).
**Must get right.** Pyramid of four steps with a forest of small obelisks; the spire is thin.

### 8.2 `white-house` — Дом Правительства Российской Федерации (A)
D. Chechulin, 1972–81; 102 m, 119 with the flagpole [S:w-whitehouse]. -153792, 171 × 151; front to the river (≈ 207°).
| Part | OSM | Must be |
|---|---|---|
| broad base with rounded ends, 7 floors | 22 | 22 |
| slab 106 × 21 with **rounded short sides**, 20 floors | 67–69 | ~85 E |
| flat centre tower with the **clock and gold two-headed eagle** | 79 | 102 S |
| flag of Russia on a pole | 84 | 119 S |

White marble `#EFEDE6` and grey granite base, long ribbons of dark windows; wide granite stair to the river, high steel
fence all round (closed: collide at the fence), lawns, blue spruces. Night: even white floodlight.
**Must get right.** A white liner, no black burnt floors, the gold eagle, the flag that moves.

### 8.3 `sev` — «Книжка», Правительство Москвы (A)
M. Posokhin, 1963–70 [S:w-sev]. -5818982, Новый Арбат 36. **Open book**: two curved slabs 100–105 m meeting in a narrow
glass spine with lifts, spread to the river; 31 floors; low conference drum h 18, the 13-floor hotel «Мир» and a
common stylobate [S:w-sev]. Glass blue-grey, white aluminium
sills in 31 lines. OSM slabs are straight boxes 47 × 21 and 20 × 9: re-draw as two arcs. The end point of Новый Арбат.

### 8.4 МИД and Кудринская (A; shared with the centre file)
**МИД** -3881262, Смоленская-Сенная 32: 172 m D, 1953; 195 OSM parts, use them; grey-brown ceramic `#B9A98F`, dark ribs,
many dagger-like pinnacles, **big coat of arms of the USSR on the front**, blunt spire in the same colour. **Кудринская**
-3556055: 156 m, 1948–54, M. Posokhin, A. Mndoyants [S:w-kudr]; three bodies, middle 24 floors, turrets, spire with star,
beige. Whoever builds the ring owns them.

### 8.5 `kievsky` — Киевский вокзал и площадь Евразии (A)
* **Station** 1914–18, I. Rerberg; train shed by V. Shukhov: **glass parabola 321 × 47.9 × 28 m** [S:w-kiev]. -2261797,
  302 × 115 m, axis 64°, head house on the river side. **Clock tower 51 m** at a corner, with eagles [S:kudago-kiev].
  Front: plaster cream `#E4D6B4` with white stone, three huge arched windows, Ionic colonnade, two domed end pavilions with
  green-grey caps, statues. OSM: one block h 20: everything to be built. Trains stand under the glass: open the west end.
* **Площадь Евразии** (until 2024 «площадь Европы») [S:w-evraz]: fountain **«Похищение Европы»** 35550689, four-step bowl
  ⌀ 50 m, tangled red-orange steel ribbons 11 m high `#B5452E`; 48 flag poles around with flags of Eurasian countries.
* **Европейский** mall 35550690, 223 × 176, h 42: curved stone and glass, C with sign.
* Pier Киевский on Бережковская набережная, electric river trams 22 m long [S:w-kiev].

### 8.6 `khmelnitsky-bridge` — Мост Богдана Хмельницкого (A)
-6879112, 273 × 21 m, axis 138°. 2 Sep 2001, footbridge of 235 m, arch span 135 m, all under glass [S:w-khmel]. Its
arch is that of the Krasnoluzhsky rail bridge of 1907, floated here in 2000 and **hidden under a blue glass hood**
[S:w-khmel]: from outside a long blue glass vault `#6E9CB8` with rounded end pavilions in "Vienna modern" style; night:
blue-violet light N. The Berezhkovskaya side opens to 8.5.

### 8.7 Presnya and Khamovniki, single buildings
| slug | Name | Tier | OSM | What makes it |
|---|---|---|---|---|
| catholic-cathedral | Собор Непорочного Зачатия, М. Грузинская 27 | A | 41220145, 64×38 | 1901–11, F. Bogdanovich-Dvorzhetsky [S:w-cath]. Dark red brick neo-Gothic: three-tower west front with thin spires ~40 E, rose window, octagonal lantern with a spire over the crossing, buttresses; no plaster. Night: red-warm |
| planetarium | Московский планетарий | B | -18135199 | 1929, raised 6 m in the rebuild; dome 25–27 m [S:w-planet]: **silver egg-shaped dome** on white rounded base, two small observatory domes. 26 OSM parts good; colour white + `#C8CDD0` |
| zoo | Зоопарк, главный вход | B | 37645194, -1785922 | **state Dec 2026: the gate is being rebuilt** — since 1 December its fake-rock skin is taken off; frame and arch silhouette stay, later glass pavilions, media screens and golden light [S: mos.ru 180648073, msk1.ru 3 and 22 Dec 2026]. Draw the familiar arch with two towers behind a site fence, or wait for the new front; pond with swans |
| narkomfin | Дом Наркомфина | B | 37645151 | 82.5 × 17 m high, on round posts 2.5 m off the ground [S:w-nkf]; cream `#EFE6CF`, black ribbon windows, communal cube with glass wall |
| khamovniki-church | Храм Николая в Хамовниках | A | 45463107, 42×23 | 1679–82 N. **White with orange-red and green tiles and painted frames, five gold domes, tent bell tower with rows of dormers**: the most colourful small church of the city. h ~30, bell tower ~28 E. Tolstoy's house -7964002 (dark red-brown wooden, B) 300 m away |
| provision-stores | Провиантские склады (Музей Москвы) | B | -6011325/326/327 | 1829–31, V. Stasov N; three white **sloping-walled** blocks 85 × 34, no windows but arched doors. Outer side of the ring |
| golitsyn-hospital | 1-я Градская: Центральное здание | B | -9354453 | M. Bové N, yellow with white eight-column portico; Голицынская больница (Kazakov) next to it, Leninsky 8–10 |
| trubetskoy | Усадьба Трубецких, Дворец молодёжи, Клуб «Каучук», Погодинская изба 74200772 | C | | izba: carved **blue** log house, 11 × 8 — cheap and charming, B |

---

## 9. Поклонная гора и Кутузовский

### 9.1 `victory-park` — Парк Победы (A)
1985–95, opened 9 May 1995 [S:w-pobeda]. Axis: metro → **central alley of five terraces** with fountains → round square
with the obelisk → museum.
* **Монумент Победы** node 420424302: **141.8 m**, steel core, three-sided bayonet, bronze with battle reliefs, at the top
  **Nike with a wreath and two trumpeting cupids** (25 t) [S:mos-pob]. Z. Tsereteli. Width ~10 m at the foot, ~3 at the top E.
  Bronze-green-black `#4A4B40`. At the foot on a granite block **St George killing the dragon** cut in slices (node
  1779852914). Podium -2219998.
* **Музей Победы** -2219994, 259 × 200 m, 240° from the obelisk at 154 m [C]: a **quarter-ring of white-grey square columns**
  open to the square, in the middle a low hall with a flat dome and bronze spire-like cap; h ~24 E, dome ~50 E. OSM no height.
* **Fountains «Годы войны»** 38583830, 38583831, 453497685, 52304274, 165306793: 225 jets, one for each week of the war
  [S:w-pobeda]; two rows of low basins, **dark red light at night** N. Fifteen bronze columns of the fronts on the right N.
* **Храм Георгия Победоносца** 66703586, 23 × 14: white, very vertical, one gold helmet dome, glass strips, bronze reliefs. B.
* **Мемориальная мечеть** 27794368 (brick, one minaret), **Мемориальная синагога** (white, plain), **«Трагедия народов»**
  233384549 (row of grey figures falling into stones), Вечный огонь 1768648513, monuments 1768648913, 2417793888. B/C.
* Open-air park of tanks, guns and trains behind the museum: C, a few hulls.
**Around.** Granite grey-pink slabs, flower clock on the slope toward Кутузовский, wide empty space, skaters, no cars.
**Must get right.** Scale: the obelisk is as tall as a 45-storey house, the museum is wide and low; the alley steps *down*
to the metro. The terrace steps of the basins belong to the model, the slope to the terrain.

### 9.2 `triumphal-arch` — Триумфальная арка (A)
O. Bové with sculptors Vitali and Timofeev, 1829–34 at Tverskaya Zastava; taken down 1936; **rebuilt here 1966–68** by
V. Libson; stone-clad, 12 columns and over 150 sculptures cast anew in iron [S:w-arch]. Height **28 m [S:arch28]; OSM 16:
wrong**, and `plaster` is wrong. -9382100, 22 × 10, passage along Кутузовский (≈ 70°/250°).
| Part | m |
|---|---|
| granite steps, pedestals of columns | 0–4 E |
| **twelve black cast-iron Corinthian columns**, in pairs, 12 m | 4–16 S/E |
| warriors in armour between the pairs, reliefs above | 5–12 E |
| entablature broken forward over the pairs, women-statues on it | 16–19 |
| attic with inscription and reliefs | 19–23 |
| **chariot of Glory, six horses**, looking away from the centre | 23–28 |

White-grey limestone `#DAD5C8`; **all iron black** `#23262A`. Stands on an island in the avenue between car flows,
reached by an underpass; lawn, flowers, granite. Night: white stone lit, iron dark.
**Must get right.** Black on white; the sculpture band; six horses.

### 9.3 `borodino-panorama` — Бородинская панорама (B)
-8310817; 1961–62. Glass-clad cylinder ⌀ ~41 m D, 23 m high [S:w-boro] with a small skylight drum; two one-storey wings, on
their ends **mosaic scenes of 1812**; equestrian Kutuzov on a granite plinth in front (node 1325967025), Кутузовская изба
135548362 (log), chapel of Михаил Архангел -8769858. OSM: 3 levels.

### 9.4 Кутузовский проспект (street setting, C)
Stalin-era walls 8–10 floors, ochre and pink-beige ceramic, giant arches, ground floor of brown granite with shops, no
advertising; 8–10 lanes with a central reserve lane; limes; obelisk **«Москва — город-герой»** (node 1325967009, 55.74676,
37.5554, 40 m: grey granite tetrahedral needle with a gold star, statues at the foot) — B, at the fork with Большая
Дорогомиловская. Kutuzovsky 26: memorial plates. Бадаевский завод 1460247249, 1541099160: red-brick brewery with turrets
under rebuild by Herzog & de Meuron, new blocks **lifted on thin 30 m legs** (Западный корпус 1410005777 h 75 D). B.

---

## 10. Шуховская башня, Парк Горького, Ленинский

### 10.1 `shukhov-tower` — Шуховская башня (A)
**Facts.** V. Shukhov, 1919–22; 148.5 m, 160 with the antenna, 240 t [S:w-shukh]. -1453198, ⌀ ~44.7 m at the foot D.
**On 23 October 2026 it still stood; site works began on 26 October, the top section is to come down in 2027, the rest
from mid-2027** [S:msk1-shukh]. Proposal: draw it whole (see §14).

| Ring | from–to m | ⌀ foot → top (D) |
|---|---|---|
| 1 | 0–25 | 44.7 → 35 |
| 2 | 25–50 | 35 → 27 |
| 3 | 50–75 | 27 → 18.5 |
| 4 | 75–100 | 18.5 → 12 |
| 5 | 100–125 | 12 → 6.8 |
| 6 | 125–148 | 6.8 → ~4 |
| mast | to 160 | 1 |

**Build.** Each ring = a **hyperboloid of straight bars**: two families leaning left and right, 48 bars in the lower rings,
24 in the upper N, tied by thin horizontal hoops inside; a strong double hoop between rings. Steel grey-brown `#6A655E`.
Bars as thin boxes (0.14 m, thicken with distance so the net does not flicker), transparent card for the far level.
Concrete ring foundation 3 m. Low sheds, fence, poplars, five-storey constructivist houses of the Shabolovka quarter.
**Night.** Cold white floodlight inside E.
**Must get right.** Open net, sky through it; waist of each ring slightly drawn in; OSM's six solid drums must go.

### 10.2 `gorky-park-gate` — Главный вход ЦПКиО им. Горького (A)
1955, Yu. Shchuko, A. Spasov N. -6913335, 62 × 16 m, 21.6 m; on Крымский Вал. **97 OSM parts are correct in size: use
them.** White-cream `#EDE6D6`: 24 square pillars in rows, wide attic with orders and flags relief, stepped pylons at the
ends; "Центральный парк культуры и отдыха им. М. Горького" N in letters; side colonnades -3106812, -3106811. Behind:
axis with flower beds and **the big fountain** (light music), lamps with white globes, pavilions, rink in winter over all
alleys. Народная обсерватория 244258132 (small silver dome). River granite quay with café boats, Buran shell is gone N.
**«Гараж»** 48503927: 98 × 26, two-storey box in **milky double polycarbonate** `#C6CFD3` lifted 2.2 m from the ground,
one big panel raised (R. Koolhaas, 2015). B.
**Нескучный сад** -2791364: wooded slope with paths, Охотничий домик 119214489 (yellow, 20 × 20, C), white round Голицынская
беседка -11488165 (h 9.3 D), stone bridges, Зелёный театр.

### 10.3 `muzeon` — Музеон, Новая Третьяковка (B)
-3224482, 800 × 346 m: lawn park with fallen monuments: **Dzerzhinsky** (dark bronze on a round post), Lenins, Stalin
without a nose behind a grid of stone heads, Gorky; boardwalk and wave benches on Крымская набережная with a **dry
fountain**. **Новая Третьяковка / ЦДХ** (node 3848611737): 1965–79, very long low white marble-and-glass box on thin
posts, 260 × 80 × 20 m E, wide steps. Дом художников' vernissage stalls. The Peter I monument on the river spit belongs to
the centre file.

### 10.4 `ras` — Президиум Российской академии наук (A, "золотые мозги")
1974–97, Yu. Platonov and others [S:w-ras]. Tower pair 37786992, 59 × 26 m, OSM 22 floors and no height; podium
-7394180, 162 × 161, 3 floors.

| Part (V) | from–to m |
|---|---|
| open ground hall: white square piers, golden glass portal in the middle, black door frame | 0–10 |
| twin shafts, white-grey marble, square **orange-bronze windows** 13 per front, dark gold glass slot with lifts between | 10–82 |
| **crown: a cube of gilded pipes, frames and panels in nested squares**, slightly wider than the shaft | 82–102 |
| small antennas | to ~105 |

Left (from the front) a second lower tower with a **cross-shaped golden crown and a round clock**, top ~60 V. Podium: white
stone boxes on posts, two long hanging bays of golden mirror glass, small bronze oriels; court with 8 bronze figures.
Marble `#D5D6D2`, windows `#B9764B`, gold metal `#A6762E` / highlight `#D7A24A`, gold glass `#A8641F`. Red-and-grey granite
floor in rays, faceted glass lamps on brown posts. Planned height was 120 [S:w-ras].
**Night.** Crown lit gold from inside.
**Must get right.** The crown is **open metalwork**, not a yellow block; the OSM part colour `#ee510d` is wrong.

### 10.5 `gagarin` — Памятник Ю. А. Гагарину (A)
-2427997. 4 July 1980, P. Bondarenko; titanium; 42.5 m in all, figure 14 m, 12 t [S:enw-gag, S:mos-gag]. Fluted column flaring at
the top like a flame, figure with arms slightly out and down, head up; steel-silver `#B4B8BA`; at the foot a sphere (copy of
the "Vostok" capsule) with "108 minutes" N. Round paved island at площадь Гагарина between two **quarter-round Stalin houses
with towers** (55.7096, 37.5796 and south) — these two gate houses: B, 8–9 floors, beige. Day view against sky; night: white
floodlight.

### 10.6 `crimean-bridge` — Крымский мост (A)
-1777043, 253 × 40 m, axis 120°. 1 May 1938, architect A. Vlasov, engineer Konstantinov: the only suspension bridge of
the city; spans 47.25 + **168** + 47.25, width 38.4 m, total with ramps 668 m [S:enw-krym]. Four separate **slim steel pylons**
(no cross beams), ~29 m over the deck N, chains of flat plates in two lines, hangers every few metres, all light grey
`#B9BFC2`; deck nearly level; stairs of granite. Night: chains and pylons white-blue. OSM: a flat deck without pylons.

---

## 11. Павелецкая, ЗИЛ, Нагатино

| slug | Name | Tier | OSM | Dossier in short |
|---|---|---|---|---|
| paveletsky | Павелецкий вокзал | A | -7253185, 268×56 | 1900, rebuilt 1987; symmetric front to the ring 84 m long originally [S:w-pavel]; pale yellow-white brick, tall arched centre window, corner pavilions with **green steep roofs** and ridge crests, blue sign letters; h ~20, towers ~30 E. In front the new park-mall "Павелецкая плаза": lawn roof with glass. OSM 4 floors, no height |
| red-hills | Московский международный Дом музыки | A | 35983847 | 2002, Yu. Gnedovsky and others; **46 m [S:w-dommuz], OSM h 5: wrong**. Glass drum of stacked rings on a white 3-floor base, flat glass dome, on top a **9.5 m golden treble clef** (6 t, Z. Tsereteli). Night: warm glass lantern |
| | Свиссотель Красные Холмы | A | 35983848, ⌀24.6 | 34 floors [S:w-swiss]; round shaft, white bands and blue glass; at 140 m the bar with a **round glass cap wider than the shaft and a cone roof**, needle; total **165 S** (English Wikipedia 165, CTBUH 166.5, structurae 162). OSM 142 is only the shaft |
| | Башня «Риверсайд», Красные Холмы | C | | brown and glass blocks |
| zil-club | ДК ЗИЛ | B | 93943569, 151×108 | A., V. and L. Vesnin, 1930–37 N; light grey `#D9D7D0`, long ribbon windows, half-round glazed winter garden to the river side, small observatory dome on the flat roof [S:w-dkzil] |
| cska | ЦСКА Арена | C+ | 327413317, 221×114 | 2015; dark blue-grey boxes with slanted red-and-blue slits, alley of hockey stars |
| zilart | Зиларт, парк «Тюфелева роща» -13806070, набережная Марка Шагала | C | | brick-and-stone quarters 6–14 floors, each front another architect; park with pergola of rusty steel, pond; museum centre; Third ring behind |
| streltsov | Стадион им. Стрельцова | C | -2788846 | under rebuild N |
| danilovsky | Даниловский рынок | B | -7025807 | 1963–86; **dome ⌀ 72 m of 14 concrete petals touching the ground**, glass lantern ⌀ 15 [S:w-danmarket], blue ribs; h 20 D |
| ship-house | Дом-корабль, Б. Тульская 2 | B | 29279101, 383×17 | 1972–86; 400 × 15 × 50 m, white slab with balconies as decks, slanted ends [S:w-ship]. OSM levels 18, material "vinyl": set h 50 |
| dream-island | Остров Мечты | B | 589096510, 636×344 | 2020; **seven glass domes** [S:rbc-dream], the largest 35 m high [S:mos-dream]; front as a toy castle with towers and coloured roofs; "height of the covered zone 75 m" [S:rbc-dream] looks like the tower or a slip, check on a photo; pastel plaster, behind it bare grey halls; park on the river side |
| south-river | Южный речной вокзал | B | 66587749, 112×29 | glass and white concrete, 1985 N, octagon with a dome and a **spire with a sailing ship** [S:w-yrv]; renewed 2023, statues of five seas; quay with river ships |
| nagatino-metro-bridge | Нагатинский метромост | C | | 1969, span 114 m, metro in the middle between lanes [S:w-nagat] |

---

## 12. Estates of the south and west (B unless noted)

| slug | Name | OSM | What makes it |
|---|---|---|---|
| fili-church (A) | Храм Покрова в Филях | 1321433340 | below |
| lyublino | Усадьба Н. А. Дурасова, Люблино | -7486944, ⌀39 | 1801, I. Yegotov; **cross in a ring of white columns** (villa Rotonda), round belvedere with a statue of Apollo N [S:w-lubl]; pale yellow. OSM 10 parts, all without height: hall ~8, ring columns 6, belvedere 14 E |
| vorontsovo | Воронцово | -7507978, gate 40008968, 102×42 | **red pseudo-gothic gate towers** in pairs with white teeth and round guard houses; church 40008995 (white-red); big pond -1324744 |
| cheryomushki | Черёмушки-Знаменское | -20601290, house -19322170, 36×22 | dome, white columns, two arched wings; institute grounds, closed [S:w-cherem]; Chinese-roof towers of the horse yard; church 1396090306 blue-white; pond 30746621 |
| uzkoye | Узкое | -14345299, house 48343516, church 577302747 | white church with **five even towers** (four round corner drums), gold centre and silver corners in OSM, h 27 good; manor with wooden portico, larch alley, ponds |
| troitse-lykovo | Церковь Троицы в Троице-Лыкове | 48764342, 33×21 | 1690s, Naryshkin baroque, white-red tiered, three gold domes on the high bank; OSM no height → ~38 E [S:w-lyk] |
| kuntsevo | Усадьба Нарышкиных, Кунцево | -8442848 | rebuilt house with belvedere on the bluff |
| zyuzino, yasenevo | Борис и Глеб в Зюзине; усадьба Ясенево 226835937 | | red-white tiered church, gold domes; yellow manor |

### 12.1 `fili-church` — Храм Покрова Пресвятой Богородицы в Филях (A)
1690–94, Lev Naryshkin; the purest Naryshkin baroque [S:w-fili]. OSM only an outline of 47.6 × 47.6 with the stairs,
**no parts, no height, no colour**; stands on lawn beside Новозаводская ул.

| Part (V; whole ~34 m ±3 to the cross) | from–to m |
|---|---|
| open arcade on white columns carrying a terrace, ~30 m wide, brick parapet with white panels | 0–6 |
| three broad stairs, turning, with stone vases | 0–6 |
| four half-round apses round a square core, tall windows in white frames, parapet of white "cock's combs" | 6–12 |
| four side drums with **gold onions**, on the axes | 12–18 |
| lower octagon with round windows | 12–15 |
| large octagon, twin white columns on corners, broken pediments | 15–21 |
| open bell octagon | 22–27 |
| neck, gold onion ⌀ ~3.5, cross | 27–34 |

Pink-red brick `#B5705C`, stone lace `#ECE7DC`, gold `#D8A437`. **Must get right.** Steps like a fountain; white combs on
every edge; domes over the apses, not in the corners; terrace is open below.

---

## 13. Крылатское, Фили and post-war / new buildings

| slug | Name | Tier | OSM | Dossier in short |
|---|---|---|---|---|
| space-centre | Национальный космический центр | A | 1268692697, 77×37 | opened 13 Sep 2025; **three-sided tower 288 m** with a lit spire of 40 m, 47 floors, slanting edges like a rocket; low blocks round a plaza with the logo as roof plan [S:w-nkc, S:3dnews]. Glass light blue-grey with white ribs. New west dominant: 3.1 km from Federation [C] |
| velodrome | Велотрек «Крылатское» | B | -7621048, 162×135 | 1979; ellipse 168 × 138; two pairs of tilted arches with a steel membrane: **a butterfly** [S:w-velo]; white roof, 1 storey in OSM → 26+ m |
| ice-palace | Ледовый дворец «Крылатское» | C | id not found | 2004, large low vault with mast-hung roof [S:w-ice] |
| rowing | Гребной канал | C | -71894, 2383 m long | water, finish tower, stands |
| krylatsky-hills | Крылатские холмы | C | | green bare hills with cycle road; relief needed; church of the Nativity, white |
| pioneers | Дворец пионеров | B | -5716612, 192×36 | 1958–62: long glass-and-white low house with **a mosaic mural across the end wall**, 60 m flag mast N, statue Мальчиш-Кибальчиш 428606929 |
| circus | Большой Московский цирк | B | 155217637, ⌀98 | 1971 N; 31 m high [S:w-circus]; glass ring with **folded "tent" roof of gold-white diamonds**, columns |
| sats | Театр им. Н. Сац | C+ | 37786997 | 1979 N, brown stone cubes, **blue bird on a golden ball** over the roof N |
| paleo | Палеонтологический музей | B | node 12811381906 | red-brick castle-like block round a court with round towers, mammoth bronze |
| darwin | Дарвиновский музей | C | node 288506766 | |
| cemi | ЦЭМИ | B | 41183746 | 22 floors, thin white grid slab with the **orange-yellow Möbius strip relief** ("Ухо") in the middle |
| gazprom | Газпром, Намёткина 16 | B | 46178375 | **151 m, 35 floors, 1994 [S:ctbuh]; OSM 108**; stepped blue-glass tower with rounded front and a lattice crown; tall fence, blue flame logo |
| mosfilmovskaya | Дом на Мосфильмовской | B | 37446040 + low block | 213 m; S. Skuratov, 2011; **light shaft that turns and leans**, square loophole windows; second plate block beside, OSM without height (~131 N) |
| vorobyovy-gory | Воробьёвы горы (Мосфильмовская 70) | C+ | 160671055, 160671059, 160671052 | three beige towers 172–192 m with crown caps |
| edelweiss, alye-parusa, astrus | Эдельвейс 27569173 (176); Алые Паруса -7707299 (179), 38027550/557; Аструс 29266365 (138, 1979) | C | | Stalin-style top; red-white-blue with sail curves; brown-beige slab on a hill |
| badaevsky, soul, famous | §9.4; Badaevsky; -17866079 (165 m, Paveletskaya); 83407003 (198) | C | | |
| dominion | Dominion Tower | B | 52462299 | Z. Hadid 2015; 7 floors, white trays **shifted by up to 8 m** with curved black joints |
| wtc | Центр международной торговли, Crowne Plaza | C | 55.7545, 37.5560 | 1980: brown-glass Hammer centre, tower 437649029 h 128; clock |
| filion, gorbushka | ДК Горбунова 44423175; ТК «Горбушка» | C | | constructivist club |
| mosfilm | Мосфильм | C | 37082781 | entrance with big letters |
| ivanovsky chimneys | ТЭЦ-12 | C | 284645522, 284645525 | two 180 m red-white chimneys near Kievskaya: on every postcard from the hills |
| onco | Онкоцентр им. Блохина | C | 425381597 | white 24-floor three-ray slab on the Kashirskoe hill, seen from Kolomenskoye |
| rudn, mgimo, olympic village | РУДН 48719054, Олимпийская деревня 98370942 | C | | |
| presidium neighbours | Президент-Отель 42766205 | C | | brown brick, 15 floors |

"Moskvarium" is at VDNKh (north-east file). Attractions of its kind in this sector: Остров Мечты, the circus, the zoo, the
planetarium, the palaeontological museum.

### 13.1 Skyline list (≥ 150 m not named above; all tier C)
Set height and glass/brick tone, nothing more: 1390652091 (271, building), 1450664309 and 1450664311 (220, building), 1184992335 / 333 / 334
Inspiration, Energy, Creativity (210 / 196 / 196), -10017970, -10017968, -10017969 (199 / 183 / 166, Хорошёво), -13161365
(193 + 168, Кутузовский 32 к2, Sber), 1106042014 (186), -17772294 (179), 1431914150, 1431914151, 1483530561 (178),
-16907376 (176), -15903875, 1155206369, -15903606 (175, beyond the City), 1087298186, -1392918 (170), 51706717 (162),
-11077941 (160), 219982915, -18971837 (160), -15863437 (157), 1596753185 (157), -17736029 (155), 1293641668 (153),
994026855–857 (152 × 3).
**Count [D]:** 148 objects of the sector carry a height ≥ 100 m. **93 more have ≥ 33 floors and no height at all** (about
half of them are under construction): the bake must use floors × 3.3 + 4, not a default, or holes appear in the skyline.

### 13.2 Bridges

| Bridge | Tier | OSM | Numbers | Look |
|---|---|---|---|---|
| **Живописный** `zhivopisny-bridge` | A | 157471733; pylon -7712053 | 27 Dec 2007; 1460 m long, 37 wide, main span 409.5 m, deck ~30 m over water, 72 stays; one **arch 182 m wide** across the river, **top 105 m over the water** [S: Wikidata, English Wikipedia] (the 90 m of the first source stands against both); ellipsoid glass capsule 33 × 24 × 13 m hung under its top, never opened [S:w-zhiv] | steel all **signal red** `#C6322B` [S colour], stays white-red in two fans crossing to the deck; the road runs *along* the river bend; the "flying saucer" silver glass. OSM draws a flat deck and a tiny pylon outline: hand-built. Night: arch lit red-white |
| Лужнецкий метромост, Крымский, Багратион, Хмельницкого | A | §4.3, §10.6, §7.1, §8.6 | | |
| **Большой Краснохолмский** | B | -5365101 | 1938; steel arch **168 m**, seven sickle arches, rise 10.7 m, 725 m long, 40 wide [S:w-krasn] | very flat grey-blue arch under the deck, granite abutments with stairs |
| **Новоарбатский** | B | -2135508 | 1957; 502 m, span 108, width 43 [S:w-noarb] | long low steel beam, granite piers, stairs with statues-free pylons; ends at the "Книжка" and the Ukraina |
| **Бородинский** | A− | -1781381 | 1912, rebuilt 1953, 2001; 43 + 51.7 + 45.6 m, 352 long, 42.6 wide [S:w-borod] | grey granite **obelisks with names of 1812 on one bank, half-round Doric colonnades with trophies on the other**: model these four things by hand |
| **Пушкинский (Андреевский) пешеходный** | B | -7613320 | 1999; arch span 135 m from the rail bridge of 1907 [S:w-push] | old riveted arch above the deck, glass gallery, café, white-green; Нескучный — Фрунзенская |
| Андреевские автодорожный / железнодорожный | C+ | -6090271 / -1782155 | arch 135 m rail E | low arch beside the RAS towers |
| Смоленский метромост | B | -8872094 | 287 × 12 | arch above the deck with **trains in the open** between Киевская and Смоленская: moving metro |
| Белорусские (Филёвские) ж/д | C+ | 147239673, 819012178 | arch | twin steel arches seen from the City |
| Дорогомиловские, Бережковский, Лужнецкий ж/д (-1777562), Новоспасский 533065240, Автозаводский 156293381, Даниловский ж/д -18148137, Нагатинский, Шелепихинский -7709346, Карамышевские 723098930 / -6007966, Гагаринский 1375985060, им. Королёва 1332815716 (arch), Хорошёвский 157471736 (arch), Крылатские 180711234 / 606335998, Строгинский 400154529, Братеевский -21842588, Сабуровские ж/д 1084583386/387 (truss) | C | | lengths in OSM | generic by `bridge:structure`; grey steel or concrete, plain railings |

---

## 13A. Famous places missing in the first pass

*Added by the critic after comparing all four files with the Wikidata-tagged objects of the extract inside the MKAD (3 742 of them),
with Wikipedia's lists of Moscow monasteries and of its buildings over 100 m, and with the unnamed large outlines. Positions D. A look
without a mark is N: compare it with a photograph before modelling.*

| Object | T | OSM | lat, lon | One line |
|---|---|---|---|---|
| Новодевичье кладбище | B | r1543093 | 55.72461, 37.55427 | south wall of the convent; its own walls, main gate and offices of 1950–56 [S: encyclopaedia]; new part of 1949 with straight alleys. ~333 × 332 m D. Trees over rows of granite slabs and busts (instanced, 12 kinds, **no readable names but the famous few**); by hand: Yeltsin's **flag of white marble, blue mosaic and red porphyry**, Khrushchev's black-and-white blocks, Chekhov's white slab with three spikes. Quiet: no music, no jokes |
| Ваганьковское кладбище | B | r5394306 | 55.76823, 37.54879 | ~50 ha of old trees, narrow alleys, iron fences round graves; brick wall with an arched gate; Empire church of the Resurrection (1819–23 [S], yellow with white, low rotunda dome). Graves of Vysotsky (gilt bronze with guitars) and Yesenin (white half-figure) by hand, the rest instanced |
| Посольство США | B | w37645148 | 55.75602, 37.57943 | behind the White House; red-brown brick quarter of low houses round a lawn, in the middle the ten-storey chancery with a light top added in the 1990s N; high wall, cameras, no entrance. Address plate «пл. Донецкой Народной Республики, 1» since June 2022 [S: meduza.io]; the old mansion on Новинский бульвар is yellow Stalin. Neutral: walls and flag only |
| Усадьба Шаляпина | B | r9938302 | 55.75675, 37.58294 | Новинский бульвар 25: small yellow Empire house with a white portico and mezzanine; bronze Chaliapin by the gate |
| Горбатый мост | B | w475557763 | 55.75553, 37.57600 | cobbled hump bridge without water beside the White House, stone parapets, iron lamps; bronze group of 1905 fighters nearby. 68 m D |
| Центр «Зотов» (хлебозавод № 5) | B | n10262107044, tower r15456330 | 55.77032, 37.56479 | constructivist **round bread factory** of 1931 with ribbon windows, restored 2022, light grey plaster, red letters; a new 44-storey residential tower beside it D |
| Московский дворец молодёжи (МДМ) | B | r1834559 | 55.72706, 37.57971 | 1988, Ya. Belopolsky, M. Posokhin and others; stone fronts with a decorative frieze [S: rbc.ru]; long porch of tall white square columns over a wide stair, posters of a musical; h 17 D |
| Круглые дома: Нежинская 13 and Довженко 6 | C+ | n4511608906 (Довженко 6); Нежинская 13 unnamed | 55.72198, 37.51272 · 55.70781, 37.47013 | two rings of nine-storey panels, **Ø 155 m, 26 entrances** [S], Ye. Stamo, 1970s: the generic builder must close the ring (no flat gable ends); famous from the air |
| Храм Троицы в Орехове-Борисове | B | w1363656147 | 55.62743, 37.71189 | 2001–04, for a thousand years of Baptism; white neo-Byzantine cube with a wide gold helmet dome and four half-domes, ~70 m N, at the end of a pond by Каширское шоссе; bell gate, glass-covered court. Landmark of the south; the extract has no height |
| Московский нефтеперерабатывающий завод | C+ | r7371868 | 55.64932, 37.80972 | 2.6 × 1.8 km D of silver columns, pipes, white tanks, **gas flare with a flame**: skyline of the south-east at dusk; generic industrial kit + one flare particle |
| РУДН; НИЦЭВТ («лежачий небоскрёб») | C+ | r2798648 | 55.67904, 37.54886 · 55.6246, 37.6183 | RUDN: cross-shaped white block with a globe fountain; NICEVT: a glass-and-panel slab some 700 m long N at Варшавское шоссе 125: check outline and height |
| Ближняя дача Сталина | C | n12049378269 | 55.72439, 37.48563 | closed forest behind a double fence between Aminyevskoye and the Victory Park: draw forest and green fence, not the house |
| П. И. Багратиону; Хо Ши Мину; Холмсу и Ватсону; «Офицеры» | C+ | n253221694, n417283706, n2333306452, n4658944521 | 55.74525, 37.54764 · 55.68796, 37.57485 · 55.75048, 37.57632 · 55.72787, 37.59149 | rider 10 m D before the City's tower 2000; round bronze disc with the sun and a sitting peasant («the scarab»); two seated bronzes by the British embassy; three figures at the Defence Ministry |
| Большая глина № 4 | C+ | — | ~55.673, 37.523 | since September 2025 at metro «Новаторская» [S: news.ru, msk1.ru]: 12 m of grey aluminium lumps; position by the station, not in the extract |
| Музей Ферсмана; Музей Московской железной дороги | C+ | n2161495261, w132469316 | 55.71874, 37.59278 · 55.72832, 37.64218 | yellow former riding hall with white columns at the Нескучный сад; low glass pavilion with **Lenin's funeral engine** |
| Битца, конно-спортивный комплекс | C | r4229877 | 55.6395, 37.5827 | 1980 stands and arenas in the forest edge |

---

## 14. State of things, December 2026 (decide once, write into the city config)

| Object | Real state | Proposal |
|---|---|---|
| Шуховская башня | standing; site works from 26 Oct 2026, the top (sixth) section is to be taken off in spring 2027, the other five from mid-2027 for about a year [S:msk1-shukh] | draw whole, card text says so |
| Мост Багратион | closed since 12 May 2025, rebuild to 2030, north vestibule going [S:iz-bagr] | draw whole, closed doors at the north end |
| Tower beside it («Багратион», Wildberries), ~398–440 m | preparation [S:msk1-450, S:iz-bagr] | not drawn |
| «Tallest in Europe», 450 m, 95 floors, ул. Антонова-Овсеенко | permit Oct 2026, site works [S:msk1-450] | not drawn |
| Towers 1485970697, 1485970698, -19933643 and ~45 others `building=construction` | growing | cranes + bare core to a third of the height for the City ones, others as fenced plots |
| Большой Царицынский дворец | eight towers are being strengthened in 2026, white decor taken down piece by piece and put back, tower roofs 2027–28 [S: mos.ru 178574073] | draw whole |
| Главный вход зоопарка | rebuilt since 1 Dec 2026 [S: mos.ru 180648073] | arch behind a fence |
| Новая Третьяковка | closes for repair in March 2027 [S: snob.ru, bfm.ru] | open |
| МГУ, spire | restoration to 2027 | draw without scaffolding |
| Трамплин K-75 | open since 25 Dec 2025 [S:m24-jump] | draw new one, not the 1953 one |
| Нац. космический центр | open since 13 Sep 2025 | draw |
| Площадь Европы | renamed площадь Евразии on 24 July 2024, European flags taken off in 2023 [S:w-evraz] | plate «площадь Евразии» |
| Capsule on Живописный мост | closed, never used | dark inside |

---

## 15. Known OSM mistakes the bake must correct

Give these as an override table (id → tags) in the city config; the hand-built ones are overridden by `meta.replaces`.

| id | Object | OSM says | Should be |
|---|---|---|---|
| -9382100 (parts -9382096…-9382099) | Триумфальная арка | h 16, plaster | **28 S**, white stone, black iron |
| -162802 (-3644276, -3646204, -3646205) | БСА Лужники | 8 floors ≈ 26 m, glass dome | wall ~25 E, roof to **57 S**, polycarbonate, oval hole |
| -9328168 and its parts | Смоленский собор | top 24 | ~42 N |
| -3134995, -3134994 | gate churches of Новодевичий | 18 / 21 (tag 6) | ~32 / ~30 E |
| -1834618 … -1834632 | towers of Новодевичий | 10 or none | ~18–20 E with red crowns |
| 127171008 | Большой собор Донского | nothing | ~45 E, brick, 5 gold domes on the axes |
| 94458838 | bell tower of Донской | no height | ~45 E |
| 53819488 (5 parts) | колокольня Новоспасского | 57 | **78 S** |
| -9354546 | собор Новоспасского | 24 | ~38 E |
| -1822658 spire part | МГУ | top 240 | right (239 S), keep |
| -153792 | Белый дом | parts end at 79 / 84 | **102, flag 119 S**; slab with round ends |
| -5818984, -4235600, -4235601 | СЭВ | straight boxes | two arcs |
| -1453198 (6 parts) | Шуховская башня | solid drums, 148 | open net, 160 S |
| -21844010, 74203146, 127192082, 74203199, -7253306, 37801055, -7253310 | Коломенское | no heights, no colours | §2 |
| -14065287 | дворец Алексея Михайловича | flat outline | §2.4, ~30 S |
| -6455367, -6455374, -6455417, -6525825…-6525832 | Царицынский дворец | towers without height; walls `#FFA858`; roof `#77BC5C` | 29–32 V; `#A9553F` + white; `#A8C2B2` |
| all ways in Царицыно with `#FFA858` | | pale orange | `#A9553F` |
| -6525824 | Хлебный дом | 12, no glass | 15 parapet, glass dome ~17–18 V |
| 1321433340 | Храм в Филях | outline with stairs as one block | §12.1, ~34 V |
| 37786992, -9442449 | башни РАН | no height; `#ee510d` | shafts 82, crown to 102 V; gold metal |
| 35983847 | Дом музыки | h 5 | **46 S** + clef 9.5 |
| 35983848 | Свиссотель | one shaft 142 | + cap and cone, 165 S |
| -8310817 | Бородинская панорама | 3 floors | **23 S** |
| 46178375 | Газпром | 108 | **151 S** |
| 894780272 (part 86×68) | Moscow Towers | part without height | 283 D |
| -15867258 | Neva Towers 2 | outline without height, part -15867254 has 345 | 345 |
| 37446040 neighbour | Мосфильмовская, 2nd block | no height | ~131 N |
| 29279101 | Дом-корабль | 18 floors, "vinyl" | 50 m S, white panels |
| 155217637 | Цирк | no height | 31 S |
| -7621048 | Велотрек | 1 floor | ≥ 26 (stand height S), butterfly roof |
| -2219994, -7253185, -2261797 (h 20 for everything), -7486944, 48764342, 41758525 | Музей Победы, Павелецкий, Киевский, Люблино, Троице-Лыково, Иверский собор | no or wrong height | dossiers above |
| 404376424, 239160154 | churches of Андреевский | 6 floors | 28 / 38 E |
| 1290851627 | ski jump | a "building" 107 m long | inclined deck |
| 135629310, 157471733, -1777043, -6879112, 154377057 | bridges | beam or nothing | hand-built |
| 1460247249, 1541099160 | Бадаевский | building / construction | §9.4 |
| 93 objects with ≥ 33 floors | | no height | floors × 3.3 + 4 |

**Not mistakes, use as they are:** Гостиница «Украина» (31 parts), МИД (195), Главный вход Парка Горького (97), Данилов
(Троицкий собор 169, bell tower 11), Новодевичья bell tower, Казанская церковь in Узкое (12), Планетарий (26), Храм Цереры.

---

## 16. Not found, doubtful

* No opened source gives heights of: Смоленский собор, Донской Большой собор and bell tower, Дьяково, Казанская and gate
  church in Коломенское, towers of Симонов and Новодевичий, храм в Филях (own V: 34 ± 3), front of Павелецкий, Музей
  Победы. Values marked E/N there are proportions, tune on a photograph.
* Ascension church: the tent is 28 m in one source and 20 m in another; V says 17–20. Total 62 m is agreed.
* Остров Мечты: 75 m is given for "the covered zone" by RBC and for the castle tower in a search summary; OSM and the city's
  page speak of 35 m. Unclear; not measured.
* No polygon in OSM for the observation deck, the Europe/Eurasia square columns, the ice palace in Крылатское, the
  Vorontsovo gate towers as separate parts. Their positions must be placed by hand.
* Wikimedia Commons refused most requests (429); nine of its pictures were seen (skyline, Tsaritsyno
  palace, Bread House, Ascension, Fili, Alexei's palace, RAS ×2, metro bridge) and twelve from PastVu (Novodevichy ×5, Donskoy ×4 without an
  outside view, Dyakovo, Dulo tower, a 1958 panorama with the MID). Everything else about looks is N: **each builder should look at
  two or three photographs first**.
* Names of architects marked N were not checked. No interior is described.
* Owners are settled in `landmarks-index.md`: МИД, Кудринская, Наркомфин → centre file; Провиантские склады, Крымский мост, Планетарий, Живописный мост → this file; Новоспасский, Крутицы → north-east file.

## 17. Sources (opened or read through the search service in Dec 2026)

`w-*` = Russian Wikipedia article (text CC BY-SA 4.0; facts only, nothing copied), `https://ru.wikipedia.org/wiki/<title>`:
w-tsar Царицыно (дворцово-парковый ансамбль) · w-palace Большой Царицынский дворец · w-khleb Хлебный дом (Царицыно) ·
w-kolpal Коломенский дворец · w-msu Главное здание МГУ · w-vorobyovy Воробьёвы горы · w-rope Московская канатная дорога ·
w-troitsa Храм Живоначальной Троицы на Воробьёвых горах · w-luzh Лужники (стадион) · w-viner Дворец гимнастики Ирины Винер ·
w-metrobridge Лужнецкий метромост · w-novodev Новодевичий монастырь · w-donskoy Донской монастырь · w-danilov Данилов
монастырь · w-simonov Симонов монастырь · w-novospas Новоспасский монастырь · w-krut Крутицкое подворье · w-pererva
Перервинский монастырь · w-evol Эволюция (башня) · w-bagr Багратион (мост) · w-whitehouse Дом правительства Российской
Федерации · w-sev Здание СЭВ · w-kudr Жилой дом на Кудринской площади · w-kiev Киевский вокзал · w-evraz Площадь Евразии ·
w-khmel Мост Богдана Хмельницкого · w-cath Собор Непорочного зачатия (Москва) · w-planet Московский планетарий · w-nkf Дом
Наркомфина · w-pobeda Парк Победы (Москва) · w-arch Триумфальные ворота (Москва) · w-boro Бородинская панорама · w-shukh
Шуховская башня · w-ras Здание Президиума РАН · w-pavel Павелецкий вокзал · w-dommuz Дом музыки (Москва) · w-swiss
Свиссотель Красные Холмы · w-dkzil Дворец культуры ЗИЛа · w-danmarket Даниловский рынок · w-ship Дом-корабль (Москва) ·
w-yrv Южный речной вокзал · w-nagat Нагатинский метромост · w-lubl Люблино (усадьба) · w-cherem Черёмушки-Знаменское ·
w-lyk Храм Троицы Живоначальной в Троице-Лыкове · w-fili Храм Покрова Пресвятой Богородицы в Филях · w-nkc Национальный
космический центр · w-velo Крылатское (велотрек) · w-ice Крылатское (ледовый дворец) · w-circus Большой Московский
государственный цирк · w-zhiv Живописный мост · w-krasn Большой Краснохолмский мост · w-noarb Новоарбатский мост · w-borod
Бородинский мост · w-push Пушкинский мост (Москва). Tower heights marked S: articles Федерация, Башня Меркурий.

Read through search summaries (second hand, link kept for checking; opened by me: msk1-450, mos-luzh,
rbc-dream, moskvichmag on Luzhniki's roof = 57 m; sputnik8 refused, so the arch's 28 m stands on the summary of several sites):
arch28 https://www.sputnik8.com/ru/moscow/sights/triumfalnaja-arka/info ·
whc https://whc.unesco.org/ru/list/634 · sobory-voz https://sobory.ru (object 03324) ·
hse-dyak https://publications.hse.ru/pubs/share/direct/804738602.pdf ·
cyclo-pal https://cyclowiki.org/wiki/Коломенский_дворец · mos-pal https://www.mos.ru/news/item/150127073/ ·
m24-jump https://www.m24.ru/news/25122025/859466 · msk1-jump https://msk1.ru (13 Sep 2024) ·
mos-luzh https://www.mos.ru/city/projects/luzhniki/ · luzh-57 https://vm.ru/moscow/1346297-70-v-polzu-luzhnikov/amp (the "52 m" met in searches is the Spartak stadium) ·
iz-bagr https://iz.ru/1890167 · msk1-bagr https://msk1.ru · msk1-450 https://msk1.ru/text/gorod/2026/10/14/76701171/ ·
tripster-ukr https://experience.tripster.ru/sights/126086-gostinica-ukraina/ · enw-ukr https://en.wikipedia.org/wiki/Hotel_Ukraina,_Moscow ·
kudago-kiev https://kudago.com/msk/place/kievskij-vokzal/ · mos-pob https://www.mos.ru/news/item/70696073/ ·
msk1-shukh https://msk1.ru/text/gorod/2026/10/23/76718431/ ·
enw-gag https://en.wikipedia.org/wiki/Monument_to_Yuri_Gagarin · mos-gag https://www.mos.ru/news/item/89100073/ ·
enw-krym https://en.wikipedia.org/wiki/Krymsky_Bridge · ctbuh https://www.skyscrapercenter.com/building/gazprom/3943 ·
moskv-don https://moskvichmag.ru/gorod/dom-nedeli-bolshoj-sobor-donskogo-monastyrya/ · booksite https://booksite.ru/fulltext/1/001/008/032/204.htm ·
moskv-sim https://moskvichmag.ru/?p=233544 · mos-dream https://www.mos.ru/news/item/83040073/ ·
rbc-dream https://realty.rbc.ru/news/5e5a59cc9a7947363dad4d03 · 3dnews https://3dnews.ru/1129224

Geometry, ids and D numbers: OpenStreetMap extract, © OpenStreetMap contributors, ODbL. Reference photographs (Wikimedia
Commons, various CC licences) were only looked at; none may be shipped.
