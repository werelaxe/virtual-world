# Moscow — landmarks inside the Garden Ring (without Kremlin, Red Square, Zaryadye)

Dossiers for builders of hand-made models and for the bake. Area: the Garden Ring, both its sides included (polygon of
18.8 km², 9 762 building objects, 468 of them with `building:part` data [D]). Not here: Kremlin, Red Square, Alexander
Garden, Manezhnaya, Zaryadye, Varvarka → `landmarks-kremlin.md`; Ukraina, SEV, Planetarium, Khmelnitsky bridge,
Muzeon, Dom Muzyki, Paveletsky → `landmarks-south-west.md`. Where both files touch one object the last column of §1
says who owns it. Form follows `docs/style/landmarks.md` of Petersburg, shorter. State of the city: **December 2026**.

## 0. How to read

**Tiers.** **A** = hand-built: every visitor comes here, or it stands on the skyline. **B** = hand-built, simpler: one to
three materials, little sculpture. **C** = the generic building with right height, colour, roof and a few tags; one line.

**Trust marks.** `[S:key]` sourced, list in §19 · `[D]` counted in the OSM extract of 23 Dec 2026 (sizes are the
bounding box *turned to the building*, heights only where OSM has them) · `[V]` measured or seen by me on a photograph,
±10 % · `[C]` computed from the outline · `[N]` recalled general knowledge, not opened in a source · `[E]` estimate.
**Every hex colour is E**, picked by eye; where the look is marked V it was compared with a photograph. **A sentence on looks
without a mark is N: compare it with a photograph before modelling.** Storeys → metres where nothing better exists:
pre-1917 grand storey 4.5 m, tenement 3.9, Stalin 3.6, modern 3.1 [E].

**Ids.** `w` = way, `r` = relation; in `replaces:[]` a relation is written with a minus. `az` = azimuth of the outward
normal of a front, 0 = N, 90 = E [C]. World origin 55.7539, 37.6208.

**The ground is not flat.** `../design/relief.md` decides it: terrain is built in the foundation wave as a vertex shear, and a landmark
stands on it through `meta.base` / `meta.pad` / `relief: 'follow'`. All heights here stay heights over the building's own ground. Places that live from relief here: Pashkov House (stands ~10 m over Mokhovaya),
Rozhdestvensky and Petrovsky boulevards (fall to Trubnaya), Kotelnicheskaya (Shvivaya Gorka behind it), the back of
Savvinskoye, Ivanovskaya Gorka.

### 0.1 Shared materials (hex E)

| Material | Hex | Where |
|---|---|---|
| Moscow yellow stucco (Empire) | `#E3BE6A`, paler `#EBD193` | Manege, Great Ascension, Opekunsky Sovet |
| white trim, white columns | `#F0EBDF` | all classical |
| cream stucco | `#E9DDC2` | Bolshoi, Maly upper floors |
| Moscow red (city hall, crimson churches) | `#8E2F2B`, Kliment `#A03A3F` | |
| Petrovsky brick, painted with lime | `#B9503C` | Vysoko-Petrovsky, Averky Kirillov |
| factory brick | `#9C4433`, washed `#B4553A` | Red October |
| yellow-grey pressed brick | `#CDBD98` | Metropol, TsUM (darker `#A99A80`) |
| Stalin ceramic block | `#D8CCB2`, dirty side `#B8A98A` | high-rises, Detsky Mir `#D9B777` |
| Stalin plinth granite | `#6B4540`, polished dark `#4A3A38` | high-rises, New Arbat portals |
| light limestone | `#D9D2C0` | Lenin Library, State Duma |
| black granite / labradorite | `#2B2C2E` | Lenin Library pillars |
| green sheet roof | `#5E7F6B` (dusty, never lawn green) | old houses, monasteries |
| red-brown sheet roof | `#7E4A3B` | mansions |
| grey sheet roof | `#7C8286` | most |
| copper, oxidised | `#8FB3A0` | spire feet, Bakhrushin museum `#6CC3AE` (fresh paint) |
| gilding | `#E0B24E` | domes, stars, finials |
| bronze monument, newer than ~1970 | `#3B3A33` | |
| bronze monument, old: **light verdigris** | `#6F9486`, folds `#4B5F57` | Pushkin, Dolgoruky, Gogol by Andreev (V) |
| Moscow embankment granite | `#A89F97` grey-pink, parapet 1.0 m | |

### 0.2 Rules that hold for the whole centre

1. **Church crosses in Moscow stand on golden balls with chains**; domes are onions, not Petersburg helmets.
2. **Pedestrian ground** (no cars, no parked cars, granite slabs grey `#8D8A86` with darker bands): Kuznetsky Most,
   Neglinnaya lower part, Rozhdestvenka, Stoleshnikov, Kamergersky, Nikolskaya, Arbat, Klimentovsky, Lavrushinsky, both
   Tolmachi lanes, Bolshaya Dmitrovka pavement strips, the front of the Bolshoi, Tretyakovsky proezd, the inside of
   every boulevard, Krymskaya embankment. The trial bake parks cars on such ground: forbid it by surface and by name.
3. **Plates**: Moscow house plates are dark blue rectangles with white text and a lit number; see `street.md`.
4. Every object below may have **memorial plaques**: bake from `memorial=plaque` nodes, never invent.
5. **Night**: the city lights nearly every front of this list. Warm white 3000 K from cornice level and brackets;
   details in §16.

---

## 1. Master table (tier A and B with a dossier)

Centres [D]. `h` to the very top. `front` = azimuth of the main front [C].

| # | slug | Name on the plate | T | OSM id | lat, lon | plan m | h | front | § |
|---|---|---|---|---|---|---|---|---|---|
| 1 | bolshoi | Большой театр | A | r3334755 | 55.76024, 37.61855 | 121×76 | 40.7 D | 163 | 3.1 |
| 2 | maly | Малый театр | A | r85762 | 55.75976, 37.62060 | 120×51 | 25 D | 252 | 3.2 |
| 3 | ramt | РАМТ | B | r365169 | 55.75916, 37.61751 | 107×58 | 30 D | 73 | 3.2 |
| 4 | bolshoi-new | Большой театр. Новая сцена | B | r6204093 | 55.75982, 37.61700 | | 28 D | 73 | 3.2 |
| 5 | tsum | ЦУМ | A | r2669485 | 55.76080, 37.61978 | 128×81 | ~42 E | 252, 162 | 3.3 |
| 6 | metropol | Метрополь | A | r85761 | 55.75850, 37.62161 | 128×98 | ~40 E | 342, 252 | 3.4 |
| 7 | moskva-hotel | Гостиница «Москва» (Four Seasons) | A | r225030 | 55.75731, 37.61736 | 215×98 | 66 D | 222 | 3.5 |
| 8 | duma | Государственная Дума (Дом СТО) | A | r5968416, r5968415 | 55.75788, 37.61572 | 159×32 | 65 D | 133 | 3.6 |
| 9 | national | Гостиница «Националь» | A | r225031 | 55.75678, 37.61368 | 88×86 | ~35 E | 130, 43 | 3.7 |
| 10 | dom-soyuzov | Дом Союзов | B | r6210565 | 55.75886, 37.61631 | 128×53 | ~19 E | 144 | 3.8 |
| 11 | lubyanka | Здание ФСБ на Лубянской площади | A | r530604 | 55.76086, 37.62799 | 125×100 | ~40 E | 220 | 4.1 |
| 12 | detsky-mir | Центральный детский магазин | A | r19569819 | 55.76016, 37.62489 | 143×99 | ~33 E | 118, 166 | 4.2 |
| 13 | polytech | Политехнический музей | A | r8888875 | 55.75775, 37.62955 | 207×60 | ~32 E | 234 | 4.3 |
| 14 | tretyakov-gate | Третьяковский проезд | A | r3146438, r9302993 | 55.75888, 37.62326 | 23×12 | ~18 E | 330 | 4.4 |
| 15 | mgu-mokhovaya | МГУ на Моховой | A | r3389046, r15344966, r15344965 | 55.75535, 37.61187 | §5.1 | ~25 E | 121, 106 | 5.1 |
| 16 | manege | Манеж | A | r3062892 | 55.75346, 37.61233 | 176×53 | 24 D | 16 | 5.2 |
| 17 | mokhovaya-13 | Дом на Моховой (Жолтовского) | B | w44642920 | 55.75625, 37.61318 | 61×29 | ~33 E | 121 | 5.3 |
| 18 | lenin-library | Российская государственная библиотека | A | r4168584 | 55.75157, 37.60870 | 194×102 | 40 D | 108 | 5.4 |
| 19 | pashkov | Дом Пашкова | A | r5969167 | 55.74995, 37.60840 | 86 long | 31 D | 112 | 5.5 |
| 20 | gmii | ГМИИ имени А. С. Пушкина | A | r2421978 | 55.74725, 37.60523 | 94×76 | 20 D | 122 | 5.6 |
| 21 | cathedral-saviour | Храм Христа Спасителя | A | r7314898 | 55.74449, 37.60554 | 212×211 | 103 S | 4 fronts | 6.1 |
| 22 | patriarch-bridge | Патриарший мост | A | r1790163 | 55.7432, 37.6085 | 203 long S | 12.5 S | | 6.2 |
| 23 | pertsova | Дом Перцовой | A | w52434899 | 55.74253, 37.60636 | 48×38 | ~28 E | 216 river, 100 | 6.3 |
| 24 | peter-monument | Памятник Петру I | A | w191679568 | 55.73862, 37.60831 | | 98 S | | 6.4 |
| 25 | red-october | «Красный Октябрь» | A | §6.5 | 55.7402, 37.6090 | | ~28 E | 300 river | 6.5 |
| 26 | ges-2 | Дом культуры «ГЭС-2» | A | r13573686 | 55.74270, 37.61294 | 103×52 | pipes 70 S | 126 | 6.6 |
| 27 | embankment-house | Дом на набережной, «Ударник» | A | w42766224, w42766192 | 55.74420, 37.61252 | 259×139 | ~50 S | 318 river | 6.7 |
| 28 | tretyakov | Третьяковская галерея | A | r1907261 | 55.74137, 37.62016 | 64×53 | ~22 E | 71 | 7.1 |
| 29 | mayors-house | Мэрия Москвы (Моссовет) | A | r85639 | 55.76124, 37.60867 | 87×60 | ~31 E | 58 | 8.1 |
| 30 | dolgoruky | Памятник Юрию Долгорукому | A | n253124200 | 55.76181, 37.61016 | | 14 N | 238 | 8.1 |
| 31 | telegraph | Центральный телеграф | A | r451292 | 55.75834, 37.61107 | 127×90 | ~40 E | corner 66 | 8.2 |
| 32 | savvinskoye | Саввинское подворье | A | r451293 | 55.76058, 37.61188 | 60×39 | ~40 E | 60 | 8.3 |
| 33 | tverskaya-fronts | Тверская, 4–25 | B | §8.4 | | | 28–38 E | | 8.4 |
| 34 | eliseevsky | Елисеевский магазин | A | r4042346 | 55.76429, 37.60708 | 60×46 | ~20 E | 233 | 8.5 |
| 35 | pushkin-square | Памятник Пушкину, «Известия», «Россия» | A | n416562790, r1428877, w46837169 | 55.76534, 37.60549 | §8.6 | | | 8.6 |
| 36 | mayakovsky-square | Триумфальная площадь | A/B | §8.7 | 55.7694, 37.5957 | | | | 8.7 |
| 37 | arbat | Старый Арбат | A as a street | §9.1–9.5 | 55.7505, 37.5925 | | | | 9 |
| 38 | vakhtangov | Театр Вахтангова | A | w224225490 | 55.74988, 37.59138 | 64×44 | ~22 E | 155 | 9.1 |
| 39 | tsoi-wall | Стена Цоя | A | w47291363 | 55.74890, 37.59043 | | 2 fl | 240 | 9.2 |
| 40 | melnikov | Дом Мельникова | A | w224146643 | 55.74803, 37.58947 | 15×10 | ~11 E | 180 | 9.3 |
| 41 | praga | Ресторан «Прага», «Художественный» | A | w160232266, w35814561 | 55.75242, 37.59950 | 68×54 | ~24 E | corner 100 | 9.4 |
| 42 | new-arbat | Новый Арбат | A | §9.6 | 55.7526, 37.5925 | | 100 D | | 9.6 |
| 43 | kotelnicheskaya | Высотка на Котельнической набережной | A | w136389429, w151077467, w151077468 | 55.74710, 37.64282 | | 176 S | 270 | 10.1 |
| 44 | kudrinskaya | Высотка на Кудринской площади | A | r3556055 | 55.75913, 37.58085 | 136×109 | 156 D | 108 | 10.2 |
| 45 | mfa | Министерство иностранных дел | A | r3881262 | 55.74604, 37.58452 | 163×130 | 172 S | 75 | 10.3 |
| 46 | krasnye-vorota | Высотка у Красных Ворот | A | w32545680 | 55.76977, 37.64945 | 115×94 | 138 D | 204 | 10.4 |
| 47 | leningradskaya | Гостиница «Ленинградская» | A | w130850433 | 55.77403, 37.65152 | 95×55 S | 136 S | 330 | 10.5 |
| 48 | a-morozov | Особняк Арсения Морозова | A | r5371125 | 55.75326, 37.60361 | 49×40 | ~15 E | 186 | 11.1 |
| 49 | z-morozova | Особняк Зинаиды Морозовой | A | w51049346 | 55.76126, 37.59117 | 53×53 | ~16 E | 222 | 11.2 |
| 50 | ryabushinsky | Особняк Рябушинского (музей Горького) | A | w46932330 | 55.75816, 37.59634 | 28×24 | ~12 E | 193 | 11.3 |
| 51 | mansions-b | Дерожинская, Тарасов, Игумнов… | B | §11.4 | | | | | 11.4 |
| 52 | rossiya-house | Дом страхового общества «Россия» | A | r454647, r87118 | 55.76584, 37.63345 | 114×71 | ~58 E | 102 | 11.5 |
| 53 | boulevards | Бульварное кольцо, памятники | A/B | §11A | | | | | 11A |
| 54 | menshikov | Меншикова башня | A | w1164348040, r9241418 | 55.76320, 37.63895 | 28×13 | ~52 V | 316 | 13.4 |
| 55 | monasteries | Шесть монастырей | A/B | §12 | | | | | 12 |
| 56 | churches | 100 parish churches | A/B/C | §13 | | | | | 13 |
| 57 | metro pavilions | Наземные вестибюли | A/B | §14 | | | | | 14 |
| 58 | bridges | Мосты | A/B | §15 | | | | | 15 |
| 59 | gorky-gate, crimean-bridge | | A | r6913335, r1777043 | | | | | owner: SW file |

## 2. Skyline (must exist in the far LOD, from any height)

Inside the ring, on it and just outside, by height: **Kotelnicheskaya 176, MFA 172, Swissotel ~165, Kudrinskaya 156, «Оружейный»
r2139294 148 [D], Krasnye Vorota 138, Leningradskaya 136, SEV 105, cathedral of Christ the Saviour 103, Peter 98, four
"books" of New Arbat 100, five towers of New Arbat 82 [D], «Имперский дом» r12416321 110 [D: 17 floors, so doubtful],
hotels «Azimut» 84 and «Золотое кольцо» 80 at Smolenskaya [D], Ivan the Great 81,
Lutheran cathedral 62 [D], new Sretensky church ~60 [S:um-sreten], Rossiya house ~58 E, Menshikov tower ~52 [V: not 80, see §13.4].** Between them the roofs lie at 15–35 m: the city is
low, and the seven Stalin towers are seen from everywhere. Far LOD needs their *stepped* outline with star, not a box.

---

## 3. Театральная площадь, Охотный Ряд

**The place.** Two squares divided by the six-lane Театральный проезд. North part: forecourt of the Bolshoi, all pedestrian:
grey granite slabs, two flower beds and low granite kerbs with **black granite balls at the ends** (V), fountain
w417580495 in the middle, apple trees. South part: **Vitali fountain** w84690504 (1835 [N]: round granite bowl, bronze
boys carrying a cup, 55.75791, 37.61992) and **Karl Marx** n784052411 (55.75837, 37.61958; 1961, L. Kerbel; block of
grey granite ~7 m, bust growing out of it, on the back slabs with quotes [N]). Lamps: black cast-iron with green tint.

### 3.1 `bolshoi` — Государственный академический Большой театр (A, first of this file)

**Facts.** 1825 O. Bove and A. Mikhailov; after the fire rebuilt 1853–56 by Alberto Cavos [S:w-bolshoi]; restored 2005–11 [N].
Quadriga of Apollo by P. Klodt [N].
**Position.** r3334755, portico to az 163. OSM already holds 128 parts of right size, no colours that can be used
(`#E0D040` is wrong), no orders, no sculpture: **use the parts as the measured skeleton**, draw the fronts by hand.

| Part | m | |
|---|---|---|
| steps, granite | 0–0.6 | V |
| 8 unfluted white columns, Ø ~1.6, on low bases, composite capitals | 0.6–14.8 | D (col. 0.2–14.8) |
| entablature with rich frieze and big modillions | 14.8–18.5 | V, D |
| lower pediment, 45 × 8 m, relief of two genii with a lyre | apex 24.5 | D |
| block under the quadriga 8 × 8 | 23–24.5 | D |
| quadriga, dark green-black bronze, four horses side by side, Apollo standing | 24.5–~31 | E |
| side parts of the front (53 m wide in all [D]): rusticated, a niche window with pediment, pilaster at the corner, relief panel in the attic | wall to 21.2, slope to 23.2 | D |
| upper storey set back: 5 groups of paired round-headed windows, frieze, | 21–31 | D, V |
| **second pediment** on the main roof, big round shield with **double-headed eagle** in the middle | 31–37.2 | D |
| ridge of the stage box behind | 40.7 | D |

Behind the columns: wall with 5 round-headed windows over 3 wide doors of light oak in the middle, two niches with
muses, square reliefs between capitals (V). Side fronts 80 m: ground floor rusticated with arched doors, long cast-iron
canopies [N], pilasters.
**Materials.** Wall warm cream `#E6D6B8` with fine rustication; columns and ornaments white `#F2EEE4`; roof grey sheet
`#7C8286`; doors `#A8763C`; two green-gold cast-iron lamps with 5 lanterns on the steps (V).
**Night.** Whole front lit evenly from below in warm gold `#FFD79A`, columns whiter than the wall, quadriga black
against the lit upper wall (V). The most important night view of the centre.
**Must get right.** (1) Two pediments, the quadriga between them. (2) Columns white, wall cream, **not yellow**.
(3) 8 columns in one row, 2 pilasters behind at each side of the porch. (4) No cars in front. (5) Bas-reliefs as normal
map are enough; the eagle and the lyre need relief geometry.
**Views.** From the fountain square on the axis (az 343); three-quarter from TsUM corner; at night from the Metropol.

### 3.2 Small neighbours of the square

| slug | Look, bottom to top | Marks |
|---|---|---|
| maly (A) | 1821–24, 1838–40 [S:w-maly years]. Long block with **corner at Teatralny proezd slightly higher, low parapet with black letters «МАЛЫЙ ТЕАТР»**. Ground floor yellow `#E8CC7E`, arched windows in white frames and black canopies; two upper floors paler cream `#EADDC4` with flat white pilasters, tall windows of the 2nd floor with pediments, small square ones above; grey hipped roof with chimneys. Wall ~17, ridge ~22 E; OSM parts to 36 m are the stage box behind. In front of az 252 wall the **seated Ostrovsky** n4639900102 (bronze, 1929 [N]) | V |
| ramt (B) | twin of the Maly on the west side, 78 good OSM parts (cornice 20–22, stage box 25–30 [D]); cream with white, portico of flat columns in the middle of az 73, letters «РАМТ» | N |
| bolshoi-new (B) | light green `#B9C7A9` with white columns, 28 m [D], behind the RAMT; opened 2002 [N] | N |
| r6210564 «Арарат Парк Хаятт» | glass and stone, 8 fl., 2002: the curved white-framed glass top shows over the Maly | V |

### 3.3 `tsum` — ЦУМ (A)

**Facts.** «Мюр и Мерилиз», 1906–08, Roman Klein, frame by V. Shukhov, 7 storeys, English Gothic
[S:um-tsum, S:w-tsum]. **Position.** r2669485: the old store is the *south-west* corner (Petrovka × Teatralnaya); the
north part is the wing of 1974 and glass infill [S:w-tsum]. OSM: one flat outline, no height.
**Bottom to top** (V): polished dark plinth with big shop windows 0–5; three floors of wide three-part windows between thin
vertical ribs, 5–20; tall floor with **large round arches** 20–26; machicolated cornice 27; steep glass-and-metal
hip roofs between **pointed gables and rows of small pinnacles** on both corners, tips ~36; on the Petrovka/Theatre side a
square **stair tower with a Gothic rose window over a tall lancet**, to ~42 E. On the roof the big orange-framed sign
**«ЦУМ / TSUM MOSCOW»** white letters on black (V).
**Materials.** Grey-beige artificial stone `#A99A80`, light brick in the tower `#D8CDAE`, dark bronze frames.
**Night.** Warm brackets, bright shop windows (V). **Must get right.** Pinnacles; thin ribs; the
sign; **it is darker and browner than all neighbours**.

### 3.4 `metropol` — Гостиница «Метрополь» (A)

**Facts.** 1899–1905, L. Kekushev, V. Walcot, P. Visnevsky and others; mosaics «Принцесса Грёза» after M. Vrubel, S. Chekhonin,
A. Golovin [S:um-metropol, artists N].
**Position.** r85761, 128×98, takes the whole block. Main front (Театральный проезд) az 342, second (Teatralnaya
square) az 252, east back in the Kitay wall lane is plain light-green plaster (V).

| Part (V) | m E |
|---|---|
| ground floor: polished red-grey granite, large round arches of the restaurant and shops | 0–6 |
| two floors pale limestone and plaster, square windows, glazed bays (three-part winter gardens) in the middle | 6–15 |
| **continuous wrought-iron balcony** round the house, dark green majolica belt beneath | 15–16 |
| white frieze of nude figures «Времена года» (N. Andreev [N]) between small windows | 16–20 |
| two floors yellow-grey brick, narrow windows in threes | 20–27 |
| **segment-headed gables with coloured majolica pictures**, the largest (~18 m wide) in the middle of az 342 | 27–33 |
| spired turrets in pairs, dark lantern tops | to ~40 |

**Materials.** Brick `#CDBD98`, stone `#DDD3BB`, majolica blues and greens `#5E7D78`, `#8FA08A`; iron `#23282A`.
**Night.** Row of up-lights at each pier, gables lit (V). **Must get right.** Gables with *pictures* (atlas panel, not
flat colour); turrets in pairs; the balcony line; corner towers of unequal height. OSM: no parts, no height.
**Views.** From the Bolshoi forecourt; from the Vitali fountain.

### 3.5 `moskva-hotel` — Гостиница «Москва» / Four Seasons (A)

**Facts.** 1932–35 L. Savelyev, O. Stapran, A. Shchusev; pulled down 2004, rebuilt as a copy, opened 2014
[S:um-moskva, S:w-moskva]. **Position.** r225030, 184 parts, all heights good: **OSM body can be kept, fronts by hand**.
Steps [D]: main tower 65×23 to 64 (parapet 66); corner blocks 48–57 with open belvederes; wings 44–50 to Okhotny Ryad and
Teatralnaya.
**Main front, to Manezhnaya (az ~222):** portico of 8 square pillars six floors high with a terrace on top; over it
the wall with **three rows of arcaded loggias in the middle** and balconies; top arcade with red-brown walls behind;
flat, strong cornice (V). **The two halves of the front are different** (left corner block has red-brown panels between
windows, right one plain) — the well-known oddity (V).
**Materials.** Warm cream stone and plaster `#DCC79C`, red-brown panels `#8A4B36`, black granite ground floor.
**Night.** Golden wall wash (V). **Around.** Manezhnaya in front (Kremlin file); glass domes of the mall.

### 3.6 `duma` — Государственная Дума (Дом Совета Труда и Обороны) (A)

**Facts.** 1932–35, Arkady Langman [S:w-sto]. r5968416, az 133 to Okhotny Ryad, 159×32; the second block r5968415
(82 m deep) behind it to Georgievsky lane is lower, plain yellow-grey, C.
**Steps [D].** Side parts 60 m, centre 48 × 27 to 65, porch 20.
**Look (V).** Severe: flat full-height **pilaster ribs, grouped, from the 2nd floor to the cornice**, dark square windows
between; centre pushed forward with taller attic and the **coat of arms of the USSR** in relief, ~6 m, sheaf rays; the Russian
flag on top; porch of dark polished stone with gilt letters «ГОСУДАРСТВЕННАЯ ДУМА» and the eagle.
**Materials.** Limestone `#D3CAB6`; ground floor dark red-grey labradorite `#4B4340`. **Night.** Cold-warm wash, ribs
in relief. **Must get right.** Ribs, not windows, make the front; 10+ storeys tower over the street.
Black official cars parked in front are the only allowed ones.

### 3.7 `national` — Гостиница «Националь» (A)

**Facts.** 1901–02, A. Ivanov, six floors [S:um-national]. r225031 (88×86, courtyard). OSM colour «red» is wrong.
**Fronts** az 130 (Mokhovaya) and 43 (Tverskaya), corner rounded with a bow.
**Bottom to top** (V): rusticated grey-beige stone ground floor with large windows and **dark red awnings** 0–6; three floors
of orange-pink brick between tall flat stone pilasters with garlands, window heads with masks 6–20; strong cornice;
upper two floors with small windows and wreath reliefs 20–28; on the corner a bow with iron balcony, stained panels
and the **curved attic with a coloured mosaic of Soviet industry** (cranes, locomotive, smoke) ~28–33.
**Materials.** Stone `#C6B79B`, brick `#C07A55`. **Night.** Each pier lit from below (V). Flags over the door.
Next to it Tverskaya 3 «The Carlton» w31482145 (11 fl., 2007, sand stone with a corner rotunda, C with tags).

### 3.8 `dom-soyuzov` — Дом Союзов (Колонный зал) (B)

r6210565, 1780s M. Kazakov [N; date D]. OSM h 12 is too low: three storeys ~17, attic ~19 E. Pale green-blue
`#B7C6BC` with white [N]; corner rounded; long portico of 6–8 attached Corinthian columns to Okhotny Ryad and a second
one to Bolshaya Dmitrovka; grey roof. Heads of the Hall are not visible from the street.

---

## 4. Лубянка and the edge of Kitay-gorod

**The square** (Лубянская площадь): an oval of green with the **Solovetsky stone** in the garden before the Polytechnic
(rough boulder on a low slab, 1990 [N]); no statue in the centre (the Dzerzhinsky monument stands in Muzeon [N]).

### 4.1 `lubyanka` — Здание органов госбезопасности (A)

**Facts.** Two houses of the insurance company «Россия» (1897–1902) joined and re-faced by A. Shchusev, 1944–47, right half
finished 1983 [S:w-lub, years N]. r530604, front az 220 to the square, 9 fl., no height, no parts.
**Look.** Flat palazzo, ~90 m wide: **ground floors grey granite** with small square windows 0–9; five floors beige-pink
plaster `#D7B98C` with **pilasters of pinkish Bolnisi tuff** [S:w-lub: granite, beige-pink plaster, tuff]; upper loggia
floor, heavy cornice ~34; low attic in the middle with a **clock** and the emblem, ~40 E. **Night.** Low
yellow wash. OSM colour goldenrod is too strong. **Must get right.** Symmetry: 3-part; the granite base is a third of
the wall.

### 4.2 `detsky-mir` — Центральный детский магазин на Лубянке (A)

**Facts.** 1953–57, A. Dushkin; rebuilt 2008–15 [S:um-detmir]. r19569819: short front to the square az 118 (54 m), long ones
az 166 (115 m, Театральный проезд) and az 8 (139 m, Пушечная). OSM: 8 fl., no height.
**Look (V).** One huge block with cut corners: dark granite plinth 0–2; **giant round arches five storeys high (sill 1,
crown ~19), glazed in aluminium, granite archivolts**: 3 to the square, 7–8 on the long sides; between arches one row of
small windows above another; over them a plain wall, then an attic row of small paired windows, bracket cornice ~32. On the roof
edge white letters **«ЦЕНТРАЛЬНЫЙ ДЕТСКИЙ МАГАЗИН»** and at the corner a dark openwork globe (V).
**Materials.** Yellow ceramic `#D9B777`, bronze frames; arches glow red-gold inside at night (V: red reveals at
Christmas). **Inside visible through the arches:** atrium of 7 floors under a glass dome, the great mechanical clock 6 × 7 m, pendulum
13 m [S:w-detmir]: a lit interior card is enough.
**Must get right.** Scale of the arches; no cornice windows as Petersburg would put them.

### 4.3 `polytech` — Политехнический музей (A)

**Facts.** Centre 1872–77 I. Monighetti, N. Shokhin; south wing 1883–96, north wing 1903–07; rebuilt 2013–22 [N, S:w-poly for the
white-and-ochre centre and its turrets]. r8888875, 207×60; main fronts az 234 (Новая площадь) and az 54 (Ильинские ворота side).
**Look.** Russian revival: centre of three parts white `#EFE6D2` and ochre `#D3A45C` with carved frames, three gables,
little turrets on the parapet, roof crest; south wing calmer, neo-Russian; north wing Art Nouveau, wide windows. Wall ~22,
attic ~28, turrets ~32 E. **After the rebuild a sunk street gallery 4 m deep with heated granite setts runs along the wall**
[S:w-poly]; flat engine: draw it as a railed slot, or leave the pavement. OSM: 13 parts without any height. **Around.** Museum Park.

### 4.4 `tretyakov-gate` — Третьяковский проезд (A, small)

1870s, A. Kaminsky [N]. Gate house over the pedestrian lane between r3146438 and r9302993, front az ~330 to Театральный проезд:
white stone fairy-tale gate, tall round arch with a small one beside it, **steep tent roof with crest**, narrow
loopholes, swallow-tail battlements of the Kitay wall to the left and right; the inner gate to Nikolskaya is lower. ~18 m to the
top E. Beyond it a lane of luxury shops: granite setts, chains of lights overhead, spherical bay trees. **Outside:** first
printer **Ivan Fyodorov** n916076835 (bronze, 1909 [N]) on the green bank. Birds tower r5967883 «Птичья башня» and a piece of
Kitay wall stand behind the Metropol: brick `#9A4B3C`, battlements, tent roof, B.

### 4.5 Kitay-gorod streets (not in the Kremlin file)

| Object | T | OSM | One line |
|---|---|---|---|
| Богоявленский собор | A | w51014903, 30 m D | 1693–96, Naryshkin baroque: salmon-pink `#D98C74`, white lace, octagon on cube, **one gold-green dome**, bell stage; Vetoshny side has the shop wing. Seen from Nikolskaya |
| Заиконоспасский собор | B | w84690464 | white-red octagon, gold dome, in the yard; the bell tower is over the gate on Nikolskaya |
| Синодальная типография | A | r9303001 | Nikolskaya 15, 1811–15 I. Mironovsky [N]: **white-and-blue Gothic lace front, lion and unicorn, sundials**, spire-like pinnacles, ~20 m; light blue `#A9C3CF` |
| Красный монетный двор | B | r4137492 h 19 | red with white frames, passage arch |
| Аптека Феррейна | B | w31560527 | Nikolskaya 21, 1899, A. Erichson: Neo-Renaissance, columns and female statues, grey-white |
| Старый и Новый Гостиный двор | B | w52495091 | 1789–1838, G. Quarenghi [N]: long white-yellow block of **attached Corinthian columns** round a block, glass roof over the court |
| Биржа | B | w50885565 | Ильинка 6, yellow-white, Ionic portico, 1873–75 [N] |
| Банковские дома Ильинки | C | r1265068, w84675555 | granite and stone, 5–6 fl.: grey `#BDB6A6` |
| Церковь Троицы в Никитниках | A | w52467191 | 1628–51: red brick, white kokoshniks, **five green domes**, tent bell tower; stands walled in by the 1970s offices |
| Круглая башня | B | r5968195 h 15 | red-brown rebuilt tower of the Kitay wall by the Teatralnaya metro |
| Китайгородская стена at Китайгородский проезд | B | w35552032, r7842900 (277 m, h 10) | brick, plain battlements, ~6 m high on the outside |
| Памятник героям Плевны | A | n3047362972 | 1887, V. Sherwood: **dark cast-iron eight-sided chapel like a bell**, small gold cross, ~14 m [N]; at Ильинские ворота, on the axis of the garden |
| Кирилл и Мефодий | B | n252934686 | 1992, V. Klykov [D]; two standing figures with a cross, dark bronze |
| Деловой двор | C | r1247655 | Славянская пл. 2, I. Kuznetsov 1912–13 [N]; white-beige 6 fl., corner rotunda |

---

## 5. Моховая, Воздвиженка, Волхонка

### 5.1 `mgu-mokhovaya` — Московский университет на Моховой (A)

Two groups either side of Bolshaya Nikitskaya; behind each a **cast-iron fence with stone posts and old limes** (V).

- **Mokhovaya 11** r3389046 («Aula», ИСАА), main front az 121, 115×75, three-sided court open to the street. 1782–93 M.
  Kazakov, after the fire 1817–19 D. Gilardi [S:um-mgu, years N]. Yellow `#E3BE6A`, white Ionic **8-column portico** in the
  middle on an arcaded ground floor, relief frieze; behind it a **low half-dome, green sheet** (part w321776896), wall
  behind of bare yellow plaster; wings 3–4 floors with pilasters at the street ends (V). Wall ~17, portico gable ~21,
  dome ~26 E. In the court **Herzen** n2585233691 and **Ogaryov** n2585233692 (1922, N. Andreev [N]), white-grey stone.
- **Mokhovaya 9** r15344966 (Journalism), front az 106, 81×56, 1833–36 E. Tyurin [N]: the same yellow and white, portico with attached
  columns, half-round corner wing with **Doric colonnade** = **church of St Tatiana** r15344965 (52×17, corner of B. Nikitskaya).
  In front **Lomonosov** n916076660, h 8.7 [D], seated bronze on red-brown granite, 1957 I. Kozlovsky [N].
- Night: soft yellow; dome lit. **Must get right.** The dome is a flat saucer, green, not gold; front gardens with trees
  hide half of the façade in summer.

### 5.2 `manege` — ЦВЗ «Манеж» (owner: here; Kremlin file gives a short form)

1817 A. Betancourt, 1824–25 decoration by O. Bove; burnt 2004, rebuilt 2005 [S:w-manezh]. r3062892, 504 parts complete with
heights: **bake them, only paint**. Columns 2–11.75, entablature to 14, gable to 24 [D].
Pale straw-yellow walls `#E8DDBE` with thin grey joints (V, measured on a sunlit photograph; `#E3C585` is how the wall looks under its evening lamps), **white smooth Tuscan half columns all round**, white bare pediment, tall round-headed
windows between; short front az 16: 8 columns, three brown arched doors, letters «ЦЕНТРАЛЬНЫЙ ВЫСТАВОЧНЫЙ ЗАЛ» (V);
roof green-grey sheet `#6E8A7A`. Red banners of exhibitions between columns. Night: even warm light, row of floor lamps.

### 5.3 `mokhovaya-13` — Дом Жолтовского (B)

w44642920, 61×29, 1934, I. Zholtovsky [S:um-zholt]; today Rostec/АФК. Front az 121: **eight colossal half columns with
composite capitals, five floors high** (Palladio's Loggia del Capitaniato), on a one-storey base; balconies with
balusters between; the cornice breaks forward over every column with big brackets, attic floor above (V). **Whole house in one warm
yellow** `#D9AE62`–`#E2BC77`, brown panels under the windows. ~33 E.

### 5.4 `lenin-library` — Российская государственная библиотека (A)

**Facts.** V. Shchuko, V. Gelfreikh, 1928–58 [S:w-rgb]. r4168584, 63 good parts.

| Part [D] | m |
|---|---|
| steps and stylobate (black granite) | 0–1.4 |
| **portico, front az 108 and return az 198**: 14 square, sharp-edged black pillars without capitals 14 m high (28–30 in all with the short sides) | 1.4–~16 |
| limestone attic with long inscription and reliefs, on the edge **22 statues** (S: 22 restored in 2023) | 16–18.5–22 |
| reading rooms: long front to Mokhovaya, white pilasters and portrait medallions (writers, scholars) | to 18–24 |
| **book store**, 105×28 block at the back, 19 floors, vertical slits, crowned with a frieze of statues | to 40 |

Light limestone `#D9D2C0`, pillars and plinth `#2B2C2E`, court paving granite. In front, on the broad stair, seated
**Dostoevsky** w448340875 (1997, A. Rukavishnikov; dark bronze, stooping, on a grey block). Night: golden wall, pillars black
silhouettes (V). **Must get right.** Pillars are square and black; statues against the sky; the flat steps where people
sit. Metro pavilion of Библиотека имени Ленина under the corner (w1221294041).

### 5.5 `pashkov` — Дом Пашкова (A)

**Facts.** 1784–86, attributed to V. Bazhenov [S:w-pashkov]. r5969167. In reality it stands on Vagankovo hill ~10 m
above Mokhovaya; the street side is a **grass slope with stairs and a retaining wall**. With the relief on, use `meta.base` on the hill; without it, put the house on a
model-owned terrace (0 → 7 m) and slope: the famous view needs it. Main front az 112 (to the Kremlin); entrance court with gate az 292.

| Part [D] | m over the terrace |
|---|---|
| rusticated ground floor with arches | 0–4 |
| centre block 33×31: two floors, 4-column Corinthian portico, no pediment, statues on it | 4–19; hip roof to 22 |
| **round belvedere on a square base** 14×14: ring of paired Ionic columns, balustrade | 19–27; flat dome 27–31, ball |
| one-storey galleries, 5 windows each side | to 9.5 |
| wings 37×11 with 4-column Ionic porticoes **and pediments** | 15–17 |

White on white `#F1EDE3`; **vases on every balustrade**; roofs green sheet `#5E8F7B` (OSM «turquoise» is too strong).
Night: brilliant white. **Views.** From Borovitskaya square with the monument of Vladimir; from B. Kamenny bridge.
**Vladimir** n4481478260 (55.7502, 37.6097; 2016, S. Shcherbakov [N]; 17.5 m with base [N]; bronze figure with tall cross and
sword on low hill of white steps).

### 5.6 `gmii` — ГМИИ имени А. С. Пушкина (A)

1898–1912 R. Klein [N]. r2421978, 94×76, front az 122 to Volkhonka, set back behind a garden with fountain, blue spruces and
granite stair. **Grey-white Ural marble** `#C9C8C2`: high stair, central 6-column Ionic portico (order of the Erechtheion) with
pediment, side colonnades of 6 columns each before **windowless walls with a long relief frieze (Olympic games)**; ends with
corner pavilions; glass gable roofs over the halls. Wall ~16, 20 D. OSM roof `green` is wrong: grey glass and steel.
Neighbours: r10048315 (Glazunov gallery), Galerie of Impressionists (Volkhonka 14, green-white `#B9C4AC`), pale. Museum
quarter rebuilt till 2026–27: some scaffolding is truthful, not needed.

### 5.7 Rest of the street front (B/C)

| Object | T | OSM | One line |
|---|---|---|---|
| Музей архитектуры (Талызины) | B | w32693733 | Воздвиженка 5, 1787, M. Kazakov's circle: long 3-storey palazzo, **bare grey `#B5AE9F`**, 6 Corinthian pilasters, gable with garland ornament, letters «Государственный музей русской архитектуры» (V) |
| Военторг | C | Воздвиженка 10 | 2008 replica in white stone with glass dome |
| Дом Генштаба, Знаменка 19 | B | w177804758 | 204×131, 1944–81: grey-white, colossal columns, gilt star, 9 fl. ~40 E |
| Наркомат обороны, Колымажный пер. 14 | B | w62044244, 115×25 | L. Rudnev, 1930s: ochre with **dark rusticated corners and a square tower with big plaster stars and tank reliefs** (V) |
| Апраксин-«Дом-комод» | B | r8062635 | Покровка 22: turquoise-blue Elizabethan baroque, curved walls, white trim, 1766–69 |

---

## 6. Волхонка — Стрелка — Болотный остров

### 6.1 `cathedral-saviour` — Храм Христа Спасителя (A, skyline)

**Facts.** 1839–83 K. Thon; blown up 1931; rebuilt 1994–99 [S:w-hhs]. Height with cross **103.5 m** [S:w-hhs, um-hhs]. r7314898, 918 parts.
OSM's top of cross is 117: **parts from the drum up are too high** — it counts from the lower street. Scale z above
55 m by 0.77 so that the cross ends at 103; walls keep their size.

| Part [D, top corrected C] | m |
|---|---|
| stylobate 212×211 with stairs on all four sides, white balustrade, lamps | 0–~10; granite and white |
| Greek cross body ~80 m wide, white marble, arcaded gallery, corners notched | 10–~48 |
| on every front **three keel-arched gables, middle one taller**, over 3 bronze doors; belt of dark bronze high reliefs of saints | gable 55 |
| four corner bell towers, octagonal, gold onion domes | to ~62–66 |
| main drum 34 m wide, 8 sides (arcade) | ~50–64 |
| **main dome 30 m wide, gilded, ribbed, slightly pointed** | 64–~92 |
| lantern and cross | –103 |

**Materials.** White marble `#ECE9E1`, plinth red-brown granite, bronze reliefs `#4A3B2C`, domes gilding (titanium-nitride
sheen, `#D9A93F`, colder than leaf). **Night.** White, very strong flood; gold glows. **Around.** Wide granite
square with church-like lamp posts, no cars; **Alexander II** n416562794 (6 m [D], faces az 216, on the south-west side; 2005, A. Rukavishnikov, with two
lions [N]); **Must get right.** Dome's flat top curve; five domes seen in
one group; bronze reliefs dark against white. **Views.** From Patriarch Bridge (az 325); from B. Kamenny bridge; from
Prechistenskie Vorota. Info text must stay neutral about 2012.

### 6.2 `patriarch-bridge` — Патриарший мост (A)

2004, M. Posokhin, Z. Tsereteli [S:w-patr]. r1790163, pedestrian only, 203 m over the river, span 105 m, ~10 m wide [N], 12.5 m above water [S:w-patr];
second part across the island and Vodootvodny canal. Steel arch **above and below the deck**: three flat arches
painted pale grey-white, tan granite piers with niches; **cast-iron lattice parapets, heavy black multi-ball
lamp posts**, setts and granite slabs, benches; at island end glass stairs. Night: strings of white light on arches.
The most photographed view of the city: Kremlin to the north-east (az 60).

### 6.3 `pertsova` — Дом Перцовой, and `tsvetkov` (A, small)

- **Pertsova** w52434899, Соймоновский 1. 1907 S. Malyutin, N. Zhukov, B. Schnaubert [S:um-pertsov]. Fairy-tale house: dark red brick
  `#93452F`, wall broken in bays and towers, **very steep pointed gables with majolica (sun, bull and bear, birds, plants)**,
  big hipped yellow-brown tile-pattern roofs, small-paned windows, stone portal with carved beasts, balconies
  on carved beams (V). 4 floors + 2 in the roof: walls 17, ridges 24, tips ~28 E.
- **Tsvetkov gallery** w52434941, Prechistenskaya emb. 29, residence of the Lebanon ambassador; 1899–1901, by V. Vasnetsov's
  drawing [S:w-cvet]: small red-brick «terem», blue-green tile belts, white stone frames, steep dark-green tent roof, ~14 E.
Between them the plain houses of Kursovoy lane; opposite the ferry-like floating restaurants.

### 6.4 `peter-monument` — Памятник Петру I (A, skyline)

1997, Z. Tsereteli; **98 m** in all, Peter 18 m [S:w-petr]. w191679568 on its own round island at the spit; OSM 96. **Bottom to top:** island of granite with
fountain jets around 0–6; shaft made of **ship prows (rostra) with flags** stacked like a tree 6–~55; three-masted ship with
rigging, hull ~20 m, on top; Peter in Roman dress at the helm, holding a **gilded scroll**, masts and furled sails above
him, cross on the top flags. Steel frame clad with dark brown bronze sheets `#4B4138`, blue-green tint on sails, gilt cross
and scroll. Rigging = lines. Night: warm from below, water jets white. Looks north-west to downstream (az ~320 V?).
**Must get right.** The ship is far too large for its pillar; the figure stands as high as a 5-storey house.

### 6.5 `red-october` — «Красный Октябрь» (A)

1889–1911 factory of Einem, A. Kalmykov, mostly 4–6 storey blocks [S:w-ro where given, else N]. Ids: Берсеневская наб. 6: w160194399
(34×24), w160194400 (58×26), r9904132 (89×40, the long tall block, 7 fl.), w505114610; Болотная наб. 3: w160191342/3, w160194395,
w254325760, w160194398, w254329306; Берсеневская 8 r9904131 (53×52), Берсеневский 2 r9904135; 5: r9905215–7, r9904151. OSM: levels only, no colours.
**Look (V).** Brick `#8E3B2E`–`#A5492F`, washed lighter on the river side, strips of flat pilasters, segment-headed large
windows in white or dark frames, stepped brick cornices; the river head has **two square mansard towers with iron
crests** and between them the high gable with big round **red neon sign «Красный Октябрь» / letters on the roof**; steel fire stairs,
arched gateways, brick chimney ~40 E. Ground: old setts and rails of the yard, wooden terraces, bars, murals, bicycles; strings of bulbs.
Red brick warm-lit at night, reflected in the river. **Must get right.** Mansard towers; the sign; not one brick colour.
At the point w48859875 (Стрелка, former boat house) and the rowing pontoons.

### 6.6 `ges-2` — Дом культуры «ГЭС-2» (A)

1904–07 V. Bashkirov, tram power station, rebuilt by Renzo Piano 2015–21 [S:w-ges2]. **r13573686**, 103×52, front az 126 to Bolotnaya
embankment. Long basilica: **white-lime façade** with big arched windows, central gable and clock turret with tent
top, green-grey-glass roof with solar louvres; at the south-west side **four tall steel pipes, painted blue
`#2F6DB5`** in two pairs (n9255372566–9, tagged blue [D]), 70 m [S:w-ges2]. Birch grove on a rising terrace to the west (~600 birches [N]) on the
embankment. **Urs Fischer's «Большая глина № 4» is gone**: taken down from 28 July 2025, since September 2025 at metro «Новаторская» [S: rbc.ru, msk1.ru]; do not draw it here. Brick «Своды» w48859896 beside it. Night: white interior glow through all glass.

### 6.7 `embankment-house` — Дом на набережной, «Ударник» (A)

**Facts.** 1927–31 B. Iofan; 505 flats, 8 blocks of 9–11 storeys, ~50 m [S:w-dnn]. w42766224 (259×139 with three courts), cinema «Ударник» w42766192
(53×46; half-dome roof that could open), shop w145878593. OSM: a single outline: needs hand-made blocks.
**River front, az 318** (V): lower 8-storey middle with stone porches, between two 11–12-storey towers whose corners step up
to square crowns; ends flat; ground floor grey granite. **Serafimovicha side, az 60** (145 m): plain rows of
windows, vertical stair glazing, open arches into courts. Colour: **light grey-beige** `#C9C2B5`, darker streaks (often said «grey house»).
On the river roof formerly the Mercedes star (removed 2011 [S:w-dnn]) — do not build. Udarnik: grey, glazed curved front, ribbed
steel half-dome `#7D8488`, big letters «УДАРНИК»; restoration runs to the end of 2027 [S: vedomosti.ru]: draw it whole, dark windows, a low site fence.
Neighbour, contrast by scale: **chambers of Averky Kirillov** and St Nicholas on Bersenevka, §13.

---

## 7. Замоскворечье: Tretyakov and Pyatnitskaya

### 7.1 `tretyakov` — Третьяковская галерея (A)

1902–06 front after V. Vasnetsov's drawing (V. Bashkirov [N]); rebuilding ended 1995 [S:um-tret]. r1907261, 64×53, front az 71 to Lavrushinsky lane.
**Bottom to top** (V): plinth and stone portal with polychrome columns, tent-hooded porch 0–6; ochre-red painted
brick wall, windowless on the upper floor, 6–12; **wide white band with blue-lettered «vyaz» inscription and tile belt**,
12–14; upper white frieze; three-part **middle with tall keel-shaped gable: white St George in relief on red**,
14–22; glass roofs behind. Colours: walls `#B5563F`, white `#EFE9DB`, tile green-blue, roof `#6E7478`.
Before it statue of **Pavel Tretyakov** (grey granite, 1980 A. Kibalnikov [N]). Left: Engineering wing w53548436 (1989, same dark red, plain), right: church
of St Nicholas in Tolmachi w53548437 (§13). Kadashevskaya wing w642091604 (opened 2024 [N]): at the canal, pale brick, large
glazed corner with printed pictures. **Ground:** Lavrushinsky and Tolmachi lanes are pedestrian, granite, lime trees, benches; «Artists' fountain» on the canal.
Night: soft, gable bright. **Must get right.** The *ornament frieze as text*, not stripes; no windows upstairs.

### 7.2 Pyatnitskaya, Bolshaya Ordynka and Polyanka (street of two-storey houses)

Standard house: 2 floors on a white-stone cellar, 9–11 m, plaster in yellow, pink, pale green, grey-blue with white frames; green, brown or grey
sheet roofs; low gates to the yards. Bake keeps it with right colours. The bell towers do the rest (§13).

| Object | T | OSM | One line |
|---|---|---|---|
| Марфо-Мариинская обитель | A | w53551259 | §12.6 |
| Колокольня Иоанна Предтечи под Бором | A | r7402497, 11×11, 55.74482, 37.62708 | yellow, white columns, 6 tiers narrowing, gold top ~40 E: marks the entrance of Pyatnitskaya |
| Дом Демидовых (библиотека Ушинского) | A | r20429251 (67×26), Б. Толмачёвский 3 | library: **iron fence with vases, the richest of Moscow**, yellow palace of 1760s |
| Усадьба Коробковой | B | w82591265 | grey-blue baroque with half columns, bay, 1866/1890s L. Kekushev |
| Дом-музей Островского (М. Ордынка 9) | C | w156493132 | brown wooden house, white frames |
| Балчуг 1 (Кемпински) | B | w44185735, 66×60 | 1897, grey-cream, 8 fl., spired corner tower facing the bridge |
| ГЭС-1 имени Смидовича | A | r9975367 (113×91), w53854165; chimneys n4683093048–57 | power station 1897 [N]: red-brown brick with white bands, **ten steel chimneys on the roof [D] with steam in winter**, on every view of the river; tops ~55–70 E |
| Новокузнецкая pavilion | A | r18213777 | §14 |

---

## 8. Тверская

The street: 60 m wide, axis 326° (from Manezhnaya to Triumfalnaya), 4 lanes each way; since 2016–17 **wide granite pavements with
rows of limes in square grilles, no kerb parking**, benches, tall black lamp posts with 2–3 warm lanterns [N]. Up to Pushkin Square the
houses of 1937–50 (A. Mordvinov and others) make one wall: 6–8 floors, polished red granite ground floors with
shop windows, beige ceramic, brown terracotta ornaments, arches into the lanes, plaques.

### 8.1 `mayors-house` — Мэрия Москвы (Моссовет) and `dolgoruky` (A)

**Facts.** 1782 M. Kazakov for the governor; moved back 13.65 m in 1939; two storeys added, portico raised by D. Chechulin [S:w-mossovet; 1944–46 N]. r85639,
87×60, front az 58. Main storey order: **dark crimson `#8E2F2B` with white trim**; rusticated grey-granite ground
floor with central arch 0–6; four floors with giant white Corinthian half-columns in the middle (**8**, V),
3-window side parts with pilasters; cornice ~25, attic with gilded state arms and flag, ~31 E. Iron gates.
OSM colour «violet» is wrong. Night: white order bright, red wall dim.
**Across the street** Tverskaya square: **Yuri Dolgoruky** n253124200, h ~14 m with pedestal [N], 1954 S. Orlov, A. Antropov, N. Shtamm [S:w-dolg]: rider in armour,
right arm stretched out and down («here»), horse walking; verdigris bronze on a **tall tapering dark-grey granite pedestal** with a carved band of roundels and gold letters «ОСНОВАТЕЛЮ МОСКВЫ ЮРИЮ ДОЛГОРУКОМУ» (V); faces the city hall (az ~238 E). Flower beds,
fountains in the ground, behind it the park with Lenin 1938 (seated) and the former party archive. 

### 8.2 `telegraph` — Центральный телеграф (A)

1925–27 I. Rerberg [S:um-teleg]. r451292, corner of Tverskaya 7 and Gazetny lane. Five-sided corner tower a little higher than the two wings;
(V) base of dark grey labradorite with small windows 0–8; **grid of giant windows 4 floors high between slim
stone ribs** 12–32, row of small windows beneath the cornice; on the tower the **lit globe with the hammer and sickle and a ribbon**, clock at the corner.
~40 E. Grey-ochre artificial granite `#B3A88E`, window glass dark `#46505A`; flat roof. Night: globe and clock light. OSM «maroon» is wrong.
**State.** Restored 2022–26; the Central University has worked in it since September 2026, the globe turns again, the clock runs, last works to September 2027 [S: moskvichmag.ru, vedomosti.ru]: clean front, lit windows, slowly turning globe.

### 8.3 `savvinskoye` — Саввинское подворье (A, in the yard of Tverskaya 6)

1905–07 I. Kuznetsov; moved 50 m back in March 1938 [S:um-savv]. r451293, 60×39, front az 60 → in the court behind the arch of Tverskaya 6.
**Fully glazed in tiles**: cream-white ground, wide belts of green-blue `#4F9A94`, terracotta and yellow plants; two **narrow tower
bays with tent spires**, stepped gables with keel arches, ogee windows, strong bracket cornice (V). ~40 E tip. Night: lit white. Surprise effect: passage must be walkable.

### 8.4 The street fronts (B, all from ceramics + granite kit)

| No | OSM | What makes it |
|---|---|---|
| 4 | r2669519 (232 m, 7 fl.) | long 1937–39 wall, granite base to 1st floor, light plaster panels, balconies with pots; big archway to Kamergersky |
| 5/6 Ермоловой / дом страхового общества «Санкт-Петербург» | r9569689 | corner pavilion with glass dome, grey sandstone; 1907 [N] |
| 6 | r2669535 (229 m) | the pair of no 4; granite, three great arches, bay windows on the corner, plant reliefs |
| 8 | r2669533, r2669508 | with bookshop «Москва»; 9 floors, ground floor red granite |
| 9 | w31550345 (132 m) | 1949 A. Zhukov: base of **red granite brought by the Germans for a victory monument** [N], tan upper walls |
| 10 | w31560937 | hotel «Центральная»/Filippov's bakery, yellow, being rebuilt |
| 11 | w52933353 | ministry, dark grey |
| 12 | w31560831, w392445034 | Bakhrushin houses, 1901 K. Gippius: yellow, art-nouveau gables |
| 15 | w31560940 | arch and pilasters, beige |
| 17 | w49151821 | rounded corner tower (once with a dancer's statue), beige; shop «Армения» |
| 16 «Галерея Актёр» | w47973323 | pink-beige 1990s round corner with glass dome |
| 19 | w47685256 | 9 fl., yellow; giant advertising wall at Pushkin Square |
| 18Б Sytin | r1428824 | 1904 A. Erichson: art nouveau, white-grey, lattice windows under round heads, moved 33 m in 1979 |
| 21 Музей современной истории (Английский клуб) | r16685841 | **A**: 1780/1817 Gilardi; **deep red with white Doric 8-column portico, court with two stone lions on the gate**, cast-iron fence; front az 48 |
| 25/9, 27, 28, 30 | w31251296, r6667301, r1420993, r1421086 | 8-storey Stalin blocks with towers on corners, beige |

### 8.5 `eliseevsky` — Елисеевский магазин (A)

r4042346, Тверская 14. 1790s M. Kazakov; 1898–1901 G. Baranovsky [N]. 3 floors, front az 233; ground floor all black-framed
shop windows with gilt letters; pairs of **fluted Corinthian half columns two floors high**, garlands, balustrade with cartouche and
vases (V); pale pink-beige `#DDC5AC`, white trim. ~20 E. Closed since 11 April 2021 and no reopening found up to
December 2026: dark shop windows, no people going in; the chandeliers may be seen dimly through the glass. **Must get right.** Columns stand in pairs.

### 8.6 `pushkin-square` — Пушкинская площадь (A)

- **Pushkin** n416562790: A. Opekushin, 1880 [D]; total ~11 m [N], figure 4.4 [N]; **light green verdigris `#7FA596`**, head bowed, hat behind the back, cloak; polished near-black granite pedestal
  `#3A3634` on a round of red-brown granite steps; **heavy chains with bronze laurel garlands on low posts, four black cast-iron lamps of 5 lanterns on red granite blocks**, paving of small red-brown slabs (V); stands
  at the head of the garden, looks across Tverskaya (az ~230 E). Flower beds, rose granite steps, wide fountain behind.
- **«Известия»** r1428877: G. and M. Barkhin, 1925–27 [S:w-izv]. (V) 7-storey block, today **dark grey plaster `#6E7072`** with light window frames, wide strip windows, on the left a
  stack of balconies, **row of four round windows on the top floor**, big white letters «ИЗВЕСТИЯ» standing on the roof edge. Next to it the 1970s block r1428850 (112 m,
  beige stone, screen, relief). Restored 2016–19.
- **Cinema «Россия»** w46837169 (60×52, 1961 Yu. Sheverdyaev [N]): glass front between grey-white walls, cantilevered upper box, **wide open stair
  bridge** from the garden; today a musical theatre: big lit sign.
- McDonald's «Вкусно — и точка» in the ground floor of Большая Бронная 29 r8478778 (the first of the USSR, 1990): green-less grey front with orange-red sign.
- Around: ВТО house w47685256, Нирнзее §11.5, Страстной bulvar start, trolley-free, underpasses of three metro stations: granite stair boxes.

### 8.7 `mayakovsky-square` — Триумфальная площадь (B, on the ring)

| Object | T | OSM | Look |
|---|---|---|---|
| Mayakovsky | A | n566683529 | 1958 A. Kibalnikov; bronze man ~6 m, striding pose, hand in pocket, on a low granite block; faces az ~135 E |
| Концертный зал Чайковского | A | r16682984 | 1940 D. Chechulin, K. Orlov: (V) **porch of 10 square pillars with posters between, wall above in red-orange terracotta diamond tiles** `#B5654A`, grey-white frame, frieze with round windows and letters; metro «Маяковская» in its corner |
| Гостиница «Пекин» | A | r2142863 | 1939–55 D. Chechulin [S:um-pekin]: small high-rise, 9-storey beige wings, square tower with set-backs, **clock, glazed lantern and gold spire with star, ~70 E**; night white tower over yellow wings (V) |
| Театр Сатиры | C | r16682983 | former circus, grey, ribbed dome |
| Театр Моссовета, сад «Аквариум» | B | r16682982 | columns, garden with lights |
| square | | | swings under white arcs, granite, no cars (2015) |

---

## 9. Арбат and Новый Арбат

**Old Arbat** is pedestrian from Арбатские Ворота to Смоленская, 1.2 km, axis ~250°. Ground: **brown-red and grey concrete brick in herring-bone with darker
diamonds** (V), no kerbs; black **lamp posts with 1–5 white globes** (V: tall one with a single globe crowned); flower bowls, portrait artists,
buskers, kiosks with fur hats, matryoshka figures. Houses 2–5 floors, pastel, plus the pre-war 8-storey blocks. All trees small.

### 9.1 `vakhtangov` — Театр имени Вахтангова (A)

1946–47 P. Abrosimov [S:um-vakht]. w224225490, front az 155. (V) Low ground floor of dark stone with nine glazed doors and posters; above it
**one giant order of grey fluted flat pilasters in groups, between them orange-red wall `#B5583A` with tall round-headed niches holding
windows**; heavy grey cornice with modillions, small balustrade; corner loggia. Grey `#8B8878`. ~22 E. Night: up-lights, red glow. Before it:
**«Принцесса Турандот»** n1024733996 — gilded girl on a throne in a rotunda-niche of dark granite, 1997 A. Burganov.

### 9.2 `tsoi-wall` — Стена Цоя (A)

South wall of Арбат 37 w47291363 (2 floors), at Кривоарбатский lane; point n2624695929. Whole wall 0–5 m painted in layers: big face of Viktor Tsoi, words
«Цой жив», «Перемен», «Мы ждём перемен», flowers and cigarettes at the foot. Draw our **own** texture of brush letters and a simple dark portrait: do not copy a
photo. Always some people with a guitar. (Kino songs are under copyright: no melody.)

### 9.3 `melnikov` — Дом Мельникова (A)

1927–29 K. Melnikov [S:w-melnik]. w224146643 in Кривоарбатский 10, behind a wooden fence and trees. **Two white cylinders, Ø 9–10 m, cut into each other**; street one lower
(~8 E) with flat glass front of 4 rows in dark frames, inscription on top «КОНСТАНТИН МЕЛЬНИКОВ АРХИТЕКТОР»; back one taller (~11 E),
**rows of hexagonal windows, long side upright**, about 60 [N], 38 of them round the studio [S:w-melnik]; many are filled. White plaster `#E8E6E0`, flat
roof terrace. OSM gives a rectangle with 2 floors: replace.

### 9.4 `praga` — Ресторан «Прага», `khudozhestvenny` — Кинотеатр «Художественный» (A)

- **Praga** w160232266, Арбат 2/1: long wedge, yellow `#E4C98A` and white, 1954 look [N]; 3 floors + arcaded roof terrace; **rounded corner to
  the square (az ~100) with columns in 2 tiers and on top an open colonnade rotunda**, letters «ПРАГА» (V). ~24 E.
- **Khudozhestvenny** w35814561, Арбатская пл. 14, 1909/1912 F. Shekhtel; restored 2021 [N]: low pale grey-white front, porch with 4 Doric-like columns,
  relief friezes at both sides, gilt letters; ~11 E.
- Gogol (Tomsky) and metro pavilions: §11A, §14. The white 8-storey block of the Ministry of Defence w238756693 (Арбатская пл. 1, 100×45) closes the square on the south.

### 9.5 The rest of the Arbat (B/C)

| Object | T | OSM | One line |
|---|---|---|---|
| Окуджава | A | n1142662936 | 2002 G. Frangulyan: bronze man walking through two rough archway pieces with a table and bench; at Арбат 43 |
| Пушкин и Гончарова | B | n1024733998 | 1999, pair holding hands, Арбат 53; statue of N. Goncharova n3045638227 |
| Квартира Пушкина, Арбат 53 | B | w47219542 | 2-storey, turquoise `#8FBDB8` with white, bowed ends |
| Дом с рыцарями, Арбат 35 | A | r4027706, 71×59 | 1913 V. Dubovskoy, 8 fl.: grey neo-gothic, towers with battlements, **two knights at 5th floor** |
| Дом Пороховщикова | A | w274909164 | Староконюшенный 36, 1871 [N]: **log house, dark red-brown `#5A2E22`, carved frames and eaves in ochre**, tent porch of grey sheet, white stone plinth; one floor + attic, ~9 E (V) |
| Спасо-хаус | B | w243920374 | residence of the US ambassador, neo-Empire, yellow-white, garden |
| МИД at the end of the street | | | the tower closes the view (az 250): most important picture of the street |
| Плотников пер. 4/5 | C | w104179433 | relief frieze of writers (grey, lower floor), 1907 |

### 9.6 `new-arbat` — Новый Арбат (A as a group)

1962–68, M. Posokhin, A. Mndoyants and others [S:w-novarb]. Street 800 m, 6–8 lanes.
**South side:** four office «open books» r4237468 (no 11), r4237469 (15), r4237454 (19), r4237433 (21), each 26 storeys, 100 m to the top (OSM part 91 m):
**two thin slabs, 48–55 and 56 m long, 12–13 m thick; the western one runs east–west, the eastern one is turned 34° towards the street
[D]; the open side looks north, to the street**, curtain wall of blue-green glass with aluminium ribs and pale
ends; joined by **a two-storey glass gallery 850 m long [S:w-novarb], 14 m high [D]** (w160318334, w243894627 and the feet of the towers), shops, big letters. **North side:** five 24-storey flats r18622036 (10), w32783705 (16),
w32783692 (22), w32783698 (26) + one [D 82 m]: slim white towers, **balconies as vertical folds in light grey concrete**; between them low
pavilions, cinema «Октябрь» r6087595 (no 24, 106×56; long wall relief of the Revolution, mosaic-stone, grey; LED on top), Дом книги w35814576 (no 8, 88×22, glass box on 2 floors).
On the north pavement a very long bench (300 m [S:w-novarb]) and lamp rows; dark red paving. Night: **the books are giant screens** — window
grids form pictures, ribbon lights. At the east end small white church of **Симеон Столпник** (§13) at the foot of the towers: the classic contrast.
**Must get right.** Books are thin (12 m) and folded, not boxes; equal spacing ~190 m.

---

## 10. The Stalin high-rises of the ring

**Common kit.** Granite plinth and portal `#6B4540`; ceramic blocks `#D8CCB2`, a little darker towards the ground and in streaks; windows
in vertical strips between ribs, spandrels slightly darker; each step ends with a **parapet of merlons, obelisks, urns and sheaves**; corner turrets
repeat the main one; spire of metal and glass, star with ears in a wreath. **Build them from one parametric kit** (`tower({steps, turrets, spire})`) and add
the individual crown. Night: white-warm floodlight from every step upward, star lit; from afar they are the lights of the night city.
OSM: Kudrinskaya and MFA have measured parts; the other three have parts with *floors only* or wrong: take the tables below.

### 10.1 `kotelnicheskaya` (A)

**Facts.** 1938–40 (wing A), 1948–52 the tower; D. Chechulin, A. Rostkovsky, engineer L. Gokhman; 32 floors with the technical ones, side wings 8–10, **176 m** [S:w-kotel].
**Position.** Tower w136389429 at the corner of the Yauza and Moskva; **plan of three rays**, 80×71; wing A w151077467 along the river (189×46), wing V
w151077468 along Podgorskaya emb. (163×67). The river front looks az ~250–270, over the mouth of the Yauza to the Kremlin.

| Part (V on a height of 176; parts' floors D) | from–to m |
|---|---|
| rough granite base with portal, arched windows of shops and cinema «Иллюзион» | 0–10 |
| ends of rays (28×22, 18 fl.) with pinnacles | 10–67, pinnacles 93 |
| second step (16×14, 23 fl.) | –84 |
| core 34×29, 26 fl., round-cornered, vertical ribs, obelisks on the shoulder | –109, tips 125 |
| **round crown: drum with tall arcade and merlon ring** | 111–141 |
| tapering spire, green-grey copper then gilt, star in wreath | 143–170, star to 176 |
| wing A: 8–10 storeys, square block towers with obelisks | ~40, towers ~55 E |

Reliefs and stone figures of workers over the gate arch. Cream ceramic, warmest of the seven (V). **Must get right.** Round, not square, crown; it stands *in* the river
angle: water on two sides. **Views.** From Bolshoi Ustyinsky bridge; from Zaryadye's floating bridge (az 100); from Moskvoretskaya emb.

### 10.2 `kudrinskaya` (A)

**Facts.** 1948–54 M. Posokhin, A. Mndoyants; 24 floors; **take 156 m** [S:um-kudr] (160 in the English Wikipedia), 152 m in the Russian Wikipedia and in the OSM tag [S:w-kudr]; the parts give 156. r3556055, **24 parts with good heights**: bake geometry from them.
Steps [D]: podium 109×85 to 10; wings 32 → 52 → 68 → 76 (stepped down symmetric to both sides); centre slab 71×22 to 60; shaft 31×22 to 92; 15×13 to 96; four
corner pinnacles 6×6 to 110; crown 12×12 to 110; pyramid 9×9, 115–150; star 156.
**Look (V).** Rusticated pale stone podium with round-arched shop windows, broad granite stairs, seated stone figures of workers and athletes on the
corners; lower and thicker than the others; green metal ornament on wing turrets; windows with bay-like frames.
Beige `#D9C9A6`. Fronts: az 108 (Kudrinskaya sq., the ring), az 198 and 18. In front the square with fountain and flowers; behind the Planetarium (SW file).
Façade restoration going on since 2026 [S:um-kudr]: ignore scaffolding.

### 10.3 `mfa` — Министерство иностранных дел (A)

**Facts.** 1948–53 V. Gelfreikh, M. Minkus; 27 floors, 172 m; the steel spire (56 m, painted ochre) was added on Stalin's wish, no star; arms of the
USSR 144 m² at height 114 m [S:w-mid]. r3881262, 194 parts.
Steps [D]: long wings 109×44 to 28; side blocks to 30, their towers 24×22 to 34–38; shoulders 45×27 to 58.5, turrets 70–75; core 47×29 to 97; four mid turrets 110; 30×19 to 120, corner turrets
128–132; 16×16 to 138; spire 8×8 → 172.
**Look (V).** Gothic in feeling: ribs run unbroken from the ground to every merlon; **grey-ochre below `#A99C85`, cleaner and paler on top `#CFC5AE`**;
granite portal with three metal-grille doors 14–18 m high, bronze lanterns, reliefs, obelisks before it; huge arms on the core. Front to Smolenskaya-Sennaya, az ~75, over the ring;
court fences, flag. Night: strong white from below, spire warm.
**Must get right.** The greyest and most vertical tower; **no star**; spire looks thinner than the crown.

### 10.4 `krasnye-vorota` (A; owner of the model: this file, back and wings from north-east §3.6)

**Facts.** 1947–53 A. Dushkin, B. Mezentsev; 138 m; built leaning on frozen ground; 24 floors in the centre, wings 11–15 [S:w-krv]; limestone, red granite
ground floors [S:w-krv]. w32545680, 115×94; the tower front az 204 to the ring, **wings run back along two streets like an open "П"**.

| Part (V on 138; floors D) | from–to m |
|---|---|
| granite portal 3 floors, entrance of metro «Красные Ворота» (north exit) at the left wing | 0–17 |
| shaft 28×16, plain ribs, corner turrets 14 fl. (to ~50) | 17–70, wreathed arms at ~62 |
| set-back block 12×10 with merlon crown | 70–92 |
| octagonal/ square lantern | 92–117 |
| **spire, dark bronze-green** with star | 117–138 |
| wings 9–13 fl., end towers with **open arched lanterns** | 35–50, ~55 |

Paler and drier than the others `#D5CCB8`; less sculpture. Next to it on the ring: Наркомзем r16386205 (A. Shchusev, 1928–33, Садовая-Спасская 11/1 [S:um-narkomzem]): **rust-orange
walls `#C4562F`, strip windows, half-round glazed corner tower** (V), B.

### 10.5 `leningradskaya` — «Hilton Moscow Leningradskaya» (A; owner of the model: north-east §3.1, this is the second description)

**Facts.** 1949–54 L. Polyakov, A. Boretsky; 136 m [S:um-len, S:w-len], the smallest of the seven. w130850433; main fronts az 330 (to Komsomolskaya) 55 m and the
long side 95 m; OSM height 139.
Steps (V): red-granite plinth 0–8; wings 6–7 fl. to ~26; tower 33×31 with 19 floors to ~75; 16×16 to ~88 with eight-sided corner tents; neck with gilt
ring ~100; **tent-like octagonal green spire with gold ribs**, star with ears, 136. Beige `#D6C6A3` with **red-brown spandrels between
the windows**, white-stone lace: its style is 17th-century Moscow, «Naryshkin» (V). Gilt details lit by night.
**Must get right.** Crown like a church bell tower, not like the others. Railway bridge of the Alexeyevskaya line runs before it (Каланчёвская).

---

## 11. Mansions and houses of character

### 11.1 `a-morozov` — Особняк Арсения Морозова (A)

1895–99 V. Mazyrin [S:w-amor]. r5371125, Воздвиженка 16, front az 186. White-cream stone `#E6DCC6`: **two round squat towers studded with stone shells** beside
a portal of rope-twisted columns under a horseshoe-lace arch; crenellated, pierced parapet; right part plain with windows framed by ropes and knots. 2 floors,
towers ~13, parapet lace ~15 E. Low stone wall with lace. Night: cool white, towers from below. (V on PastVu.)

### 11.2 `z-morozova` — Особняк З. Г. Морозовой (A)

1893–98 F. Shekhtel, sculpture M. Vrubel [S:um-zmor]. w51049346, Спиридоновка 17, front az 222; reception house of the Foreign ministry. English
Gothic, cream-white `#E5DCC8`; square **tower with merlons and small corner turrets**, main hall with big traceried pointed window, porch on 4 columns
with ornamented terrace, gargoyles; ochre stone fence with iron lattice (V). Wall ~11, tower ~16 E.

### 11.3 `ryabushinsky` — Особняк Рябушинского, музей Горького (A)

1900–03 F. Shekhtel [S:um-ryab]. w46932330, 28×24, front az 193. Cube of **pale yellowish glazed brick `#D9CDB0`**, flat roof with far-overhanging
dark eaves; right under them a **broad mosaic frieze of orchids, blue-violet-green**, 1.5 m high; windows all different, brown wooden
frames with tree-like bars; two **porches of white stone running out like a wave**, balcony with wave grille; ochre fence with spiral waves (V). ~12 E.
Next: old wooden-green garden, opposite the Great Ascension. **Must get right.** Mosaic and window bars: the rest is a plain box.

### 11.4 More art nouveau and Empire (B; C where noted)

| Object | T | OSM | One line |
|---|---|---|---|
| Дерожинская | A− | w45819339 | 1901 Shekhtel, Кропоткинский 13; Australian embassy: pale green-grey tile, huge three-part window with bowed top |
| Кекушева | A− | w76633251 | Остоженка 21, 1900–03: castle with steep hipped tower roof, brown-pink brick; **lioness on the gable** (copy) |
| Тарасов | B | r16682979 | Спиридоновка 30, 1909–12 I. Zholtovsky: Palazzo Thiene copy, brown-grey rustication, painted eaves |
| Собственные дома Шехтеля | B | w52582022, w52582025 | Ермолаевский 28: small castle with round tower, mosaic irises over the door; Б. Садовая 4: white |
| Смирнов | B | w52132591 | Тверской б-р 18, 1901/06 Shekhtel: pink-white with wide windows |
| М. К. Морозова | C | w47512415 | Пречистенский / Глазовский: Kekushev's plan, sand + olive |
| Пречистенка 21 | B | r8914102 | Academy of Arts, Morozov's gallery; white with columns |
| Пречистенка 12 (музей Пушкина), 11 (музей Толстого) | A− | r9464684, w45818597 | Empire, wooden under plaster: **yellow/white portico with 6 columns and reliefs** (12: on a high stone cellar at a corner; 11: grey-ochre) |
| Усадьба Луниных | B | w255690525 | Никитский 12а: D. Gilardi, white loggia with Ionic columns: Museum of the East |
| Гоголь: дом Талызина | B | r5371132 | Никитский 7: 2-storey yellow, arched stone gallery under a balcony; Andreev's Gogol in the yard |
| Поварская 52 (Долгоруковы, «Ростовы») | B | w47387761 with wings w247574138, w819786155/6 | Empire three-winged court, yellow; statue of Tolstoy |
| Дом архитектора/литераторов, Святополк-Четвертинский | B | w52435403 | Поварская 50: French Gothic, spire tower |
| Дом Калабухова | B | w47584419 | Пречистенка 24: «Собачье сердце», 1904 |
| Нехорошая квартира, дом Пигит | B | r7164364 | Б. Садовая 10: grey-green art nouveau, plaque and figures of Behemoth and Koroviev in the yard |
| Дом Моссельпрома | A | w255069618 | Калашный 2/10: **sky-blue and white painted advertising letters over the whole tower** (V. Mayakovsky's line «Нигде кроме как в Моссельпроме», design by A. Rodchenko, V. Stepanova [N]), 9–11 fl. ~38 E |
| Дом Нирнзее | A | w31560938 | Б. Гнездниковский 10, 1912–13; 10 fl., >40 m [S:um-nirn], first Moscow "skyscraper"; yellow-beige, gables, majolica panel, roof terrace |
| Дом с животными | A | w45256537 | Чистопрудный 14, 1908: aquamarine `#7FB3AE`, **belt of terracotta fantastic beasts between 2nd and 4th floors** after Dmitrovsky cathedral |
| «Чайный дом» Перлова | A | r15671461 | Мясницкая 19: K. Gippius 1896: **Chinese tower, dragons, green-blue tiles, gold hieroglyphs**; two-tier pagoda on the parapet |
| Дом Юшкова (ВХУТЕМАС), Мясницкая 21 | B | r15671458 | 1780s Bazhenov: rounded corner with Ionic rotunda-loggia |
| Почтамт | B | r418691 | Мясницкая 26, 1912, O. Munts + Shukhov glass roof: brown brick, Romanesque-Byzantine corner arches |
| Госторг | B | r2139743 | Мясницкая 47, 1927 B. Velikovsky: glass and concrete 5–6 fl. |
| Центросоюз (Le Corbusier) | A | r8016233 | Мясницкая 39 / ак. Сахарова, 1928–36: **pink-red Artik tuff `#B0705C` slabs with narrow windows and full glass walls**, black round pilotis, curved wing; Le Corbusier statue n3736300436 |
| Дом Наркомфина | A | w37645151 | Новинский 25: M. Ginzburg 1928–30, restored 2020 [S:um-narkomfin]; **white ship, 6 strips of windows, dark round pilotis at ground, roof cabin; white communal cube with glass wall joined by a bridge** (V) |
| ТАСС | A | r7239516 | Б. Никитская / Тверской: 1976–77 V. Yegerev. (V) 8-storey **pale grey stone cube, huge rounded «TV-screen» windows two floors high**, bronze globe over the portal; ~35 E; OSM h 4 is wrong |
| Дворец Юсуповых | A | w52769675 | Б. Харитоньевский 21: **red chambers, checkered painted roofs of many heights, gilded weather-vanes** |
| Дурасов (ВШЭ) | B | r6663745, r8082301 | Покровский б-р 11: yellow Empire palace with white portico, glass atrium behind; Lazarev institute r531489 (Armenian lane, yellow, obelisk; Armenian embassy) |
| Опекунский совет | B | r17361977 | Солянка 14, D. Gilardi: (V) pale cream, **8 white Ionic columns over an arched ground floor with 5 doors**, broad stair, letters «ОПЕКУНСКIЙ СОВѢТЪ», flat ribbed dome, relief frieze |
| Воспитательный дом | A | r17361989–93, w49010009, w49010038 | 1764–81 K. Blank: river side 380 m long [N]; (V) 5 floors, off-white to pale yellow `#E2D9C2`, almost bare, **in the middle a white square lantern with green sheet dome and thin green spire (~45 E)**; the big quiet block of every river view; see from Raushskaya embankment |
| Кригскомиссариат | B | r174179 | Космодамианская 24–26: N. Legrand 1780: **round corner towers with domes**, portico, yellow |
| Ансамбль на Солянке 1 | B | r450822 | 1913 grey neo-Empire, with vast cellars |
| Дом с атлантами | B | r12198829 | Солянка 7: two pairs of atlantes |
| Сандуновские бани | A | r6812723 | Неглинная 14, 1894–96 B. Freudenberg [S:um-sand]: cream baroque, **big arch with nereids on sea-horses, corner sign «САНДУНЫ»** |
| Петровский пассаж | A | r7216540, 115×88 | 1903–06 S. Kalugin [S:um-pass]: (V) cream-brown front with **two high arches on white marble columns, red banded reveals**, brown awnings; glass vault behind |
| Петровские линии | B | r8910970 | bowed twin fronts, hotel «Будапешт» |
| Банк России | B | w96935135 | Неглинная 12, 1890–94 K. Bykovsky: Italian renaissance, grey-yellow, medallions |
| МХТ | A | r2669481 | Камергерский 3, Shekhtel 1902: (V) pale green, A. Golubkina's **wave relief «Пловец»** above the right door, brown art nouveau doors and lamps, large lantern; statue Stanislavsky–Nemirovich n3058809530, Chekhov n1161887274 |
| Консерватория | A | r3395098 | Б. Никитская 13, 1895–1901 V. Zagorsky [S:um-kons]: (V) pale cream, 4-column corner rotunda, letters «БОЛЬШОЙ ЗАЛЪ»; **seated Tchaikovsky** (V. Mukhina, 1954) in a half-round of music-lattice railing |
| Театр Наций | B | w47138160 | Петровский 3, red brick neo-Russian, 1885 |
| Музыкальный театр Станиславского | B | r456961 | Б. Дмитровка 17: (V) pink-red with arcade of white columns |
| Ленком | B | w52597841 | М. Дмитровка 6, 1909 I. Ivanov-Schitz: grey-yellow, Ionic, medallions |
| Новая Опера, сад Эрмитаж | B | r6741553 | white, in the garden with light arches |
| Цирк Никулина | A | r86444 + n1869020674 | Цветной 13: glass and grey half-round front, letters; **bronze Nikulin stepping out of a car** |
| МХАТ Горького | C | w47675276 | Тверской 22: brown tuff mass, 1973 |
| Бахрушинский музей | B | Зацепский Вал (on the ring) | (V) red-brick neo-Gothic, turquoise roof `#6CC3AE`, pointed gables |

### 11.5 `rossiya-house` — Дом страхового общества «Россия» (A)

1899–1902 N. Proskurnin [S:um-ross]. r454647 (6/1 с1) and r87118 (с2), Сретенский бульвар; the best tenement house of Moscow. (V) Ochre-yellow brick `#C99E5B` with white stone frames,
bays on all corners, 5–6 fl. (~27); steep roofs with dormers; two blocks with a lane and a cast-iron gate between them; on the corner to the boulevard a **square clock tower**
with white battlements, grey tent spire with small lantern (after the Spasskaya/Italian campanile), ~58 E. Statue of Krupskaya n416562788 before it.
Night: tower and gables from below. OSM: no parts, no heights.

### 11.6 More named buildings (B short, C one line; looks N, ids, sizes and floors D)

| Object | T | OSM | lat, lon | plan · floors | One line |
|---|---|---|---|---|---|
| Курский вокзал | B | r1395483 | 55.75740, 37.66092 | 219×65 · 3 | on the ring: 1972 glass-and-aluminium hall 200 m, thin folded white canopy over the old station of 1896; hidden behind the mall «Атриум» w27566774 |
| Странноприимный дом (НИИ Склифосовского) | A | r16374693 | 55.77318, 37.63519 | 175×88 · 3 | on the ring: 1794–1810 E. Nazarov, G. Quarenghi: **wide half-circle court, white double Doric colonnade like a half rotunda**, yellow walls, green dome |
| Дом-усадьба Черткова | B | w32616458 | 55.76058, 37.63099 | 63×35 · 3 | Мясницкая 7: green-grey baroque-revival front with half columns |
| Палаты Троекуровых | C | w46512994 | 55.75850, 37.61569 | 34×29 · 3 | yard behind the Duma: red-brick 17th c., museum of music |
| Большая палата Голицыных | C | w53016616 | 55.76150, 37.63553 | 35×32 · 2 | same yard |
| Геликон-опера | B | w162058125 | 55.75686, 37.60075 | 79×66 · ? | Б. Никитская 19: red-brown with white columns, 5-storey corner |
| Театр Маяковского | B | w52813030 | 55.75670, 37.60155 | 80×49 · 3 | Б. Никитская 19/13: **red-brick neo-Russian front with white lace**, 1886 K. Tersky, F. Shekhtel |
| Театр оперетты | B | w46513023 | 55.76022, 37.61630 | 59×41 · 5 | Б. Дмитровка 6: 1894, pale yellow, arches |
| Театр на Бронной | C | r9341259 | 55.75959, 37.59803 | 76×57 · 4 | grey constructivist corner with letters |
| Театр «Электротеатр Станиславский» | C | w47704687 | 55.77301, 37.62740 | 27×26 · ? | cinema «Форум» on the ring: 1914 yellow columns, half ruined |
| Центральный дом литераторов | B | w47031131 | 55.75796, 37.58776 | 40×30 · 4 | Поварская 50/53 |
| Посольство Италии (особняк Берга) | A− | w47513393 | 55.74316, 37.58759 | 51×39 · 2 | Денежный 5: 1897 P. Boitsov, neo-Gothic grey-cream castle, spire, Gothic hall windows |
| Посольство Дании | C | w47584795 | 55.74350, 37.59195 | 63×42 · 1 | Пречистенский 9: yellow Empire |
| Посольство Бразилии | C | w47031147 | 55.75836, 37.58792 | 35×17 · 2 | Б. Никитская 54 |
| Дом-музей Тургенева | B | w76618921 | 55.73873, 37.59614 | 24×22 · 1 | Остоженка 37: small grey-blue wooden house with 6 white columns, seated Turgenev in the yard |
| Дом-музей Лермонтова | C | w300426887 | 55.75357, 37.59418 | 23×13 · 2 | М. Молчановка 2: small ochre wooden house behind the New Arbat |
| Дом-музей Цветаевой | C | w300426888 | 55.75420, 37.59010 | 25×21 · 2 | Борисоглебский 6: brown-ochre; stone poet opposite |
| Дом-музей Станиславского | C | w205731716 | 55.75894, 37.60281 | 39×23 · 2 | Леонтьевский 6: white-yellow |
| Дом-музей Скрябина | C | w343180316 | 55.75074, 37.59009 | 23×16 · 2 | Б. Николопесковский 11 |
| Белые палаты | B | w45818589 | 55.74388, 37.59990 | 34×31 · 2 | Пречистенка 1: white 17th c. at an angle to the street, open passage |
| Палаты Мазепы | C | r9037250 | 55.75635, 37.64168 | 26×14 · 2 | Колпачный 10 |
| Палаты Сверчковых | C | w41087037 | 55.75988, 37.64027 | 30×23 · 2 | Сверчков 8 |
| Мультимедиа Арт Музей | B | w193498236 | 55.74166, 37.59850 | 57×39 · 4 | Остоженка 16: 7-storey white glass atrium front |
| Дом Бурганова | B | w173172365 | 55.74654, 37.59723 | 7×5 · 2 | open yard full of sculpture |
| Дом-усадьба Толстых (Пречистенка 32), Дом учёных | B | w129212972 | 55.74344, 37.59633 | 63×22 · 4 | Пречистенка 16: gate with **lions**, white baroque revival, glass canopy |
| Дом полярников | C | r5371131 | 55.75467, 37.59978 | 64×23 · 9 | Никитский б-р 9: 1936, beige, plaques of polar men |
| Дворец на Стопани (особняк Стахеева/Высоцкого) | B | r7998457 | 55.76524, 37.64243 | 81×35 · 2 | Огородная слобода 6: grey-green romantic front with towers |
| Зоологический музей МГУ | B | w31482160 | 55.75584, 37.60943 | 82×80 · 3 | Б. Никитская 2: 1902 K. Bykovsky, pale brick, long pilasters, animal frieze |
| Савой | C | r6210567 | 55.76040, 37.62335 | 56×21 · 5 | Рождественка 3: grey art nouveau |
| Новый Манеж | C | r8675640 | 55.75938, 37.61530 | 94×25 · 1 | Георгиевский 3: brick-red power station with yellow frame |
| Библиотека иностранной литературы | C | r55214 | 55.74855, 37.64820 | 89×77 · 8 | Яузская emb.: 1967 light-grey slab; busts in the yard; in sight of Kotelnicheskaya |
| ВЭБ (дом-шкаф), пр. Сахарова | B | w130850432 | 55.77219, 37.64492 | 160×53 · 15 | 1978–95: brown-gold glass slab, giant «balcony»; ~100 m; skyline of NE |
| Росатом | C | r13626693 | 55.73986, 37.62332 | 111×66 · 13 | Б. Ордынка 24: grey Stalin block, 9 fl. |
| МВД, Житная | B | r380619 | 55.73102, 37.61387 | 83×81 · 9 | white 20-floor slab on the ring at Oktyabrskaya, clock |
| Азимут Смоленская | B | r10899399 | 55.74627, 37.58033 | 54×33 · 22 | twin of the Golden Ring: 1970, 23 fl., grey concrete grid; both flank the MFA |
| Золотое кольцо | B | r10899400 | 55.74520, 37.58055 | 81×61 · 22 | the pair of the row above |
| Министерство культуры | C | w52132608 | 55.76237, 37.60542 | 48×45 · 4 | Леонтьевский / М. Гнездниковский: pale green |
| Государственный институт искусствознания | C | w47973338 | 55.76501, 37.60940 | 51×19 · 2 | Козицкий 5: yellow palace of 18th c. |
| ЦИК, Б. Черкасский | C | w317918942 | 55.75755, 37.62657 | 53×53 · 4 | red-brick 1900s |
| Росрыболовство | C | w52673166 | 55.76609, 37.62726 | 65×52 · 3 | Рождественский б-р 12: green-white mansion |
| Геологический музей Вернадского | C | w31482144 | 55.75597, 37.61258 | 71×34 · 3 | Моховая 11/11: yellow, next to the Manege square |
| Торговый центр «Наутилус» | C | w31560418 | 55.75914, 37.62479 | 40×39 · 5 | Никольская 25: 1998 post-modern, glass spire; loud, keep it plain |
| Музей русской иконы | C | w151077489 | 55.74632, 37.64545 | 20×14 · 2 | Гончарная 3 |
| Церковь Девяти мучеников Кизических | B | w37645144 | 55.75458, 37.57980 | 47×26 · 5 | just outside at the ring by the White House: white-yellow, baroque tower |
| Николы на Щепах | B | r7688142 | 55.74912, 37.58036 | 42×24 · 4 | 1-й Смоленский 20: white, 1686 |
| Типография Левенсона | B | r18530505 | 55.76530, 37.59655 | 77×22 · 4 | Трёхпрудный 9: 1900 F. Shekhtel, brick "castle" with tower |
| Доходный дом Меркеля | C | w53027130 | 55.76126, 37.63763 | 38×37 · 6 | Милютинский |
| МДХ, Кузнецкий Мост 11 | C | r2669510 | 55.76225, 37.62222 | 63×42 · 1 | art-nouveau glass front by F. Shekhtel, brown stone |

Not listed here although named in the data: about 40 more embassies, institutes and house museums (`office=diplomatic`, `tourism=museum`, `heritage`): generic building with the
true name on the plate, colour from OSM, flag for embassies.

---

## 11A. The Boulevard Ring, squares, ponds and their monuments

**A boulevard** = two one-way carriageways (2 lanes, trams only on Chistoprudny, Pokrovsky, Yauzsky) with a raised garden 20–40 m wide between them: gravel-yellow
or paved middle walk, 2–4 rows of old limes, **low cast-iron fence ~0.8 m, green-black**, slatted benches with iron ends, black lamps with
one or two globes, flower beds; in winter arches of lights. It counts as one of the main pictures of Moscow: bake it as a place, not as
leftover grass. From west to east:

| Boulevard | What must be there |
|---|---|
| Гоголевский | upper and lower carriageway at different heights (east side lower [N]); Sholokhov boat; Gogol by Tomsky at the Arbat end; Kropotkinskaya arch at the south end |
| Никитский | Lunin house, Gogol house with Andreev's statue in the yard |
| Тверской | longest and oldest (~870 m, 1796 [N]); Timiryazev, Yesenin, Pushkin oak, fir tree; ТАСС, МХАТ, Pushkin theatre; ends at Pushkin across the street |
| Страстной | widest (123 m [N]): Vysotsky, Rachmaninov, Tvardovsky; Novo-Ekaterininskaya hospital with **12-column white portico**, M. Kazakov (Петровские Ворота) |
| Петровский | no monuments, falls to Trubnaya; low yellow houses |
| Рождественский | steep, monastery wall on the south side, white and red |
| Сретенский | shortest (214 m [N]): Krupskaya, Shukhov; Rossiya house |
| Чистопрудный | **pond r9051984, 1.2 ha [S:w-chist]**, oblong with granite edge and lawn slope; pavilion-café; Griboyedov; tram «Аннушка» (A) turns at the head; winter ice rink; «Современник» w42503311 (white, half-round columned front, 1914 cinema by R. Klein) |
| Покровский | restored barracks r12819470 (yellow, portico); foot of the White City wall w275902058 opened in a sunk garden (amphitheatre at Хохловская пл.) |
| Яузский | bell tower of Trinity in Serebryaniki closes the view; Stalin house with gate arch and two statues (soldier, miner woman) by I. Golosov, 1936 |

**Патриаршие пруды** (A): one square pond 9 900 m², 2.5 m deep, park 2.2 ha [S:w-patrpr]; low green slope, sand walk, limes, benches facing the water; **yellow-white columned pavilion** on the
north side; Krylov n1334562944 (1976, A. Drevin, D. Mitlyansky; seated in an armchair, around him flat bronze reliefs of the fables on posts); sign «Запрещено разговаривать с незнакомцами»
(trolley no. 1 with Koroviev). Ice rink with lights in winter [S:w-patrpr]. House with the lions, Ермолаевский 9; tower-shaped house «Патриарх» (2002, with a Tatlin tower on the roof).
**Болотная площадь** (A): Repin, Shemyakin's «Дети — жертвы пороков взрослых», garden with fountains, **Третьяковский мост** with iron trees of padlocks. **Никитские Ворота**: rotunda fountain
«Наталья и Александр» w465453187 (1999: gilt dome over two bronze figures, 8 columns). **Аптекарский огород, Hermitage, Bauman garden, Milutin garden**: C as gardens.

### Monuments (ids and coordinates D; looks N)

"Hands, faces and folds" follow the statue rules of the Petersburg bible §1. Bronze set up before ~1970 is light verdigris, later dark brown-black.

| Monument | T | OSM | lat, lon | Look |
|---|---|---|---|---|
| Vysotsky, Strastnoy (Petrovskie Vorota) | A | n416562789 | 55.76817, 37.61292 | 1995 G. Raspopov: arms spread wide, guitar on the back, on a flat granite disc |
| Rachmaninov, Strastnoy | A | n2568228440 | 55.76759, 37.61129 | 1999 O. Komov: seated sideways, elbow on the chair, long face; grey granite |
| Tvardovsky, Strastnoy | B | n3282470567 | 55.76699, 37.60975 | 2013: standing, by the «Novy mir» office |
| Yesenin, Tverskoy | A | n2623288251 | 55.76154, 37.60179 | 1995 A. Bichukov: tall slim man, granite pedestal; small Pegasus on a base before him |
| Timiryazev, Никитские Ворота | A | n416562791 | 55.75790, 37.59859 | 1923 S. Merkurov: grey granite, narrow robe, arms crossed low, on high cubic blocks with formula rings; faces down the boulevard |
| Griboyedov, Чистые пруды | A | n416562786 | 55.76446, 37.63926 | 1959 A. Manuilov: on a tall round-ish column pedestal with bronze figures of his comedy behind a curtain |
| Chernyshevsky, Покровский бульвар | A | n489814793 | 55.75907, 37.64711 | 1988 Yu. Neroda: seated on a bench, hands clasped |
| Krupskaya, Сретенский | B | n416562788 | 55.76662, 37.63229 | 1976: striding young woman with stone inscriptions |
| Shukhov, Сретенский / Тургеневская | A | n416562785 | 55.76611, 37.63571 | 2008 S. Shcherbakov: in cloak with rolled plans; base with details of the lattice tower; benches of anvils and tools round it |
| Gogol by N. Andreev (in the yard Никитский 7а) | A | n710059408 | 55.75394, 37.59977 | 1909: **seated, bowed, wrapped in a cloak**, dark brown granite block with «ГОГОЛЬ» and a **bronze frieze of his characters at the foot**; verdigris folds (V) |
| Gogol by N. Tomsky, Гоголевский | A | n253043145 | 55.75069, 37.60045 | 1952: upright, smiling, tall granite pedestal, lions with globes on the lamp posts round it (from the old monument) |
| Sholokhov, Гоголевский | A | n1352865160 | 55.74698, 37.59987 | 2007 A. Rukavishnikov: **writer in a rowing boat, heads of swimming horses in the sloping basin behind** (water runs over stone) |
| Blok, Спиридоновка | B | n2403500813 | 55.75913, 37.59530 | 1991 O. Komov: standing in a long coat |
| A. N. Tolstoy, Никитские Ворота | B | n2872507949 | 55.75781, 37.59430 | 1957 G. Motovilov: seated |
| Khachaturian, Брюсов переулок | A | n1145283024 | 55.75947, 37.60822 | 2006: seated in a big ring of the lyre-chair with instruments round |
| Rostropovich, Брюсов / Елисеевский | B | n2157117342 | 55.75911, 37.60708 | 2012 A. Rukavishnikov: playing the cello |
| Prokofiev, Камергерский | B | n4549688095 | 55.76029, 37.61447 | 2016: walking |
| Chekhov, Камергерский | A | n1161887274 | 55.75959, 37.61307 | 1998 M. Anikushin: tall thin figure leaning at a column, high narrow pedestal |
| Stanislavsky and Nemirovich-Danchenko, Камергерский | A | n3058809530 | 55.75948, 37.61232 | 2014 A. Morozov: two standing men on a plate |
| Plisetskaya, Б. Дмитровка | A | n4516890322 | 55.76182, 37.61459 | 2016 V. Mitroshin: Carmen pose on a rough stone, small garden, wall painting behind |
| Vorovsky, Кузнецкий Мост / Б. Лубянка | A | n1559435148 | 55.76247, 37.62690 | 1924 M. Katz: small, comic twisted gesture, on a dark pedestal |
| Shchepkin, Неглинная | B | n5083895951 | 55.76053, 37.62141 | small, at the Maly theatre school |
| A. N. Ostrovsky, Малый театр | A | n4639900102 | 55.75962, 37.62030 | 1929 N. Andreev: seated in an armchair with fur gown, stone base |
| Kalashnikov, Оружейный сквер (ring) | A | n5107445534 | 55.77274, 37.60472 | 2017 S. Shcherbakov: 7.5 m with rifle in the hands, high plinth; St Michael and globe beside |
| Kobzon, Оружейный сквер | B | n10031344142 | 55.77352, 37.60804 | 2021–22 |
| Жеглов и Шарапов, Петровка 38 | A | n4490646737 | 55.77000, 37.61242 | 2016: two walking detectives; at the police headquarters |
| Brodsky, Новинский бульвар (ring) | A | n2574198424 | 55.75696, 37.58497 | 2011 G. Frangulyan: flat cut-out crowd of figures with the poet, hands in pockets, on a long slab |
| Bunin, Поварская | B | n937181834 | 55.75513, 37.59175 | 2007 A. Burganov: standing with a coat over the arm |
| Leo Tolstoy, Поварская 52 | B | n3651472308 | 55.75795, 37.58666 | 1956 G. Novokreshchenova: seated, granite |
| S. Mikhalkov, Поварская | B | n3333717498 | 55.75733, 37.58628 | seated with a stick, a small girl |
| Shaliapin, Новинский бульвар 25 | A | n2640796038 | 55.75720, 37.58347 | 2003 V. Tserkovnikov: leaning back on his arms |
| Primakov, Смоленская-Сенная | A | n6927182362 | 55.74577, 37.58111 | 2019 G. Frangulyan: standing before a half ring of petals, opposite the MFA |
| Surikov, Пречистенка 23 | B | n1927750436 | 55.74105, 37.59192 | 2003: standing with palette |
| Engels, Пречистенские Ворота | A | n916076746 | 55.74420, 37.60122 | 1976 I. Kozlovsky: standing with folded arms, granite pedestal ~8 m |
| Repin, Болотная площадь | A | n1070716586 | 55.74491, 37.61786 | 1958 M. Manizer: standing with palette and brushes; high grey granite |
| «Дети — жертвы пороков взрослых», Болотная | A | n1081354475 | 55.74593, 37.61942 | 2001 M. Shemyakin: 15 figures: two gilded children in the middle and 13 dark animal-headed vices on a half-ring; behind a fence |
| Alexander II | A | n416562794 | 55.74575, 37.60686 | §6.1 |
| Patriarch Hermogen, Александровский сад | B | n2390706732 | 55.75399, 37.61404 | 2013 S. Shcherbakov (Kremlin file) |
| Lermontov, Красные Ворота | A | n1527894509 | 55.76926, 37.65092 | 1965 I. Brodsky: standing, wind in the coat, granite wall with verses and Mtsyri fighting the leopard; before the Stalin tower |
| P. Tretyakov | A | n5058447577 | 55.74147, 37.62092 | §7.1 |
| Lenin, Калужская площадь | A | n257089557 | 55.72943, 37.61322 | 1985 L. Kerbel, V. Fyodorov: 22 m with a revolutionary crowd round the base, granite cylinder (SW neighbour) |

The extract holds 725 monuments, statues, reliefs and fountains in the ring; most of the rest stand in Muzeon and in two sculptors' yards (Prechistenka 19–21, B. Afanasyevsky). Bake all as
small generic statues or busts on a pedestal with the right name on the plate.

---

## 11B. Famous places missing in the first pass

*Added by the critic after comparing all four files with the Wikidata-tagged objects of the extract inside the MKAD (3 742 of them),
with Wikipedia's lists of Moscow monasteries and of its buildings over 100 m, and with the unnamed large outlines. Positions D. A look
without a mark is N: compare it with a photograph before modelling.*

| Object | T | OSM | lat, lon | One line |
|---|---|---|---|---|
| Дом-яйцо, ул. Машкова 1 | B | r9830039 | 55.76279, 37.64915 | 2002, bureau of S. Tkachenko; **four storeys in the form of an egg**, skin of red ceramic scales, copper cap with small round windows, white stone foot; stuck to the corner of a yellow neo-classical block; stands empty [S: rbc.ru, aif.ru]. ~13 m wide D. One small lathe body, famous on every «odd houses» list |
| Соловецкий камень | B | n1096224117 | 55.75913, 37.62762 | boulder from the Solovki islands on a low plinth in the green of Lubyanskaya square, opposite the grey-orange building; flowers. (**No Dzerzhinsky statue there** in December 2026: only calls for it [S]; his bronze stands in Музеон, n4142854541, 55.73536, 37.60904) |
| Дом Высоцкого / Нехорошая квартира / Бункер-42 | C+ | n2715045290, n11741417323, n1733057309 | 55.7445, 37.6518 · 55.7670, 37.5939 · 55.74165, 37.64911 | museums inside common houses: only a plate and a door sign; the bunker is a green gate in a yellow two-storey front |
| Музей Отечественной войны 1812 года | C+ | n6055217813 | 55.75627, 37.61869 | since 2012 in the **roofed yard of the former City Duma** [S: mos.ru]: nothing on the street but banners and a door; it belongs to the model of the Duma (§3 / Kremlin file §8), glass roof seen from the air |
| Памятник «Возрождение», Лужкову, Щусеву and other small bronzes | C | n1359123449, n14208354052 |  | figure kit on a plain plinth |

---

## 12. Monasteries inside the ring

Common: brick wall painted white or red 3–5 m high with green sheet cap, gate church, paved yard with lawns and flower beds, black lamps, benches, no cars. Bells ring (sound).

### 12.1 `vysoko-petrovsky` — Высоко-Петровский монастырь (A). Петровка 28; the red ensemble of the Naryshkins, 1690s

| Part | OSM | Look (V where photo) |
|---|---|---|
| Собор Петра митрополита | w52613460, 13×13 | 1514–17 Aloisio Novy [S:w-vpetr]; **eight-petalled brick tower**, unpainted red, large octagon with **helmet dome of dark grey tiles**, gold cross; ~22 m (V) |
| Bell tower and gate church of Pokrov | r3138565, 18×12 | 1690–94, two-tier bell tower over the gate arch [S:w-vpetr]: red with white columns, small gilt dome, ~28 (V); on the street line of Petrovka: the picture of the whole street |
| Боголюбский собор | w47144596 | cube, 5 dark onions, red-white lace |
| Сергия с трапезной | w52613457, 51×24 | large flat-roofed hall with arcade walk, 5 black onions, **white shells and paired columns** |
| Нарышкинские палаты | r3138566 | long 2-storey red range with rich white frames, green roof |
| Толгская, Пахомиевская | r3138568, r6957066 | small baroque |

### 12.2 `sretensky` — Сретенский монастырь (A). Большая Лубянка 19

Old cathedral w51259798, 1679 [S:um-sreten]: white cube, five domes (four green, middle gold), porch paintings. **New church of the New Martyrs w484755695**, 2014–17, 42×37, ~60 m [S:um-sreten]: white-grey
limestone, square mass rising in steps, reliefs of saints on the walls, one big and several small gilded domes; the largest new silhouette between Lubyanka and the ring. OSM no height.

### 12.3 `rozhdestvensky` — Богородице-Рождественский монастырь (A). Рождественка 20

Cathedral w49578626, 1501–05 [S:w-rozhd]: **white, one helmet dome on three tiers of kokoshniks**, low additions round it. Zlatoust church w51259167, 1677: white-orange-green, five dark onions (V). Kazan church w49578624: large neo-Russian red-white,
1904–06 F. Shekhtel. Bell tower w51259015, 1835–36 N. Kozlovsky [S:w-rozhd]: classical, three tiers with round arches, yellow with white columns, gold cap ~35 E: the end of the pedestrian Rozhdestvenka. Wall with small corner turrets along the
falling Rozhdestvensky boulevard.

### 12.4 `zachatyevsky` — Зачатьевский монастырь (B+). 2-й Зачатьевский 2

New cathedral w52434927, 2010 [S:w-zach]: white, Old-Moscow style with high porches, **one gold and four silver domes with gold stars** (V); OSM h 24 fits the walls only, top ~38 E. **Gate church** r18085258, 1696: crimson-red with white lace, dark dome, h 19.8 D (V): the picture of Ostozhenka's lanes. Descent of
the Spirit church w47978077, St Anne w47924379.

### 12.5 Ивановский монастырь (A). Забелина / М. Ивановский

w270296738, 44×37 + twin towers w321657112, w321657113; 1861–78 M. Bykovsky [N]: **ribbed Florentine dome, dark grey, on eight sides**, two square bell towers with small domes flanking the gate; pale cream-grey `#D9D0BC`; dome to ~40 E (OSM 20). On top of Ivanovskaya Gorka, opposite the white church of St Vladimir: one of the best corners of the old city.
Elizabeth church w52387421.

### 12.6 `marfo-mariinskaya` — Марфо-Мариинская обитель (A). Большая Ордынка 34

Pokrov church w53551259, 42×22, 1908–12 A. Shchusev [S:w-marfo]. White-lime smooth walls with **carved stone plaques scattered over them** (S. Konenkov); Pskov belfry; one **large slate-black helmet-onion dome**, on the west two slim round turrets with
small caps, mosaic of the Saviour over the door (V). ~24 E. Garden of roses and white lilac; low white wall with gate; statue of Elizaveta Fyodorovna, white marble (1990, V. Klykov). **Must get right.** Curves by hand: no straight edge.

---

## 13. The churches

### 13.1 Numbers

174 religious objects in the ring + 120 m: 113 `church`, 22 `chapel`, 13 `cathedral`, 6 `temple`, 2 mosques, 2 synagogues, others `yes` [D]. 135 are named and not chapels. **Only 14 have a height, 49 any `building:part`, 78 a wall colour, 64 a
roof colour.** Without work, 120 of the best-loved buildings of Moscow come out as flat-roofed boxes: the worst fault possible here.

### 13.2 Decision proposed: one parametric church builder

`church({ body, domes, tower, wall, trim, roof, h, axis })`, fed by a table in the city config, keyed by OSM id. Orientation comes from the outline: the apse is the round end (or the end nearest az 90 ± 45); the bell tower stands at the other end.

| `body` | Geometry |
|---|---|
| Q1 / Q5 | cube 10–14 m wide, 2 rows of windows with carved frames, 1–3 rows of kokoshniks, hipped roof; 1 or 5 drums (Ø 1.6–2.4, 3–5 m tall, blind arcade) with **onions 1.5× as wide as the drum**, gold ball, 8-point cross with chains |
| OCT | octagon(s) on a cube, "Naryshkin": white columns at the corners, shell gables, 1 dome |
| TENT | one or more 8-sided tents 2–2.5× as high as wide |
| BAR | big cube with rounded corners, high 8-sided dome with dormers, lantern |
| ROT | rotunda Ø 14–23 m with 4-column porticoes, wide hemisphere |
| tower `tent` | square, then octagon with arches, white tent with 2–3 rows of dormers («слухи»), small onion |
| tower `tier n` | square tiers narrowing by 0.8, columns at the corners, arch on each side with bells, cap, spike or onion |

Heights: walls = plan width × 0.8; top of the main cross = width × 2.2 (Q5), × 2.6 (OCT), × 1.8 (ROT) [E, checked on Ioann Voin 27 m and Troitsa]. Between cube and tower the low trapeza (1 floor, 5–6 m, pitched roof). Around: iron fence on a stone foot, gate, lawn, lime trees, notice board.
Domes: gold only where the table says so. Sheet green `#4E7F62`, black `#2E3133`, blue `#2F4E8C` with stars, silver `#A9AFB2`.

### 13.3 Table

T = tier (A = own model file, on the shared builder; B = table row with 1–2 extras; C = generic). Heights E unless D or S. Body · domes · bell tower. M: V photo seen, D colour from OSM, N recalled, ? unknown: look before building.

| Church (OSM name, shortened) | T | OSM | lat, lon | plan | Body · domes · bell tower | top m | wall | Notes | M |
|---|---|---|---|---|---|---|---|---|---|
| Англиканская церковь Святого Андрея | A− | w52132579 | 55.75796, 37.60526 | 34×34 | Victorian Gothic · square tower with 4 pinnacles · tower | ~28 (D 10 = nave) | `#9A3F32` | Voznesensky lane 8, 1884 R. Freeman: red brick, white stone lines | D |
| Домовый храм Иверской иконы на Полянке | C | w53553542 | 55.73849, 37.61729 | 16×12 | house church · — · — |  | ? | inside a building | ? |
| Древлеправославный храм в честь Покрова Богородицы | B | r12344757 | 55.73255, 37.63425 | 35×14 | Q1 neo-Russian · 1 helmet · tower | ~28 | `#E9E4DA` | Old Believers, Novokuznetskaya 38, 1908–10 V. Desyatov | N |
| Историческая мечеть | B | r7418784 | 55.73909, 37.63300 | 24×20 | mosque · small dome, crescent · low minaret | ~16 | `#E6D3A5` | Bolshaya Tatarskaya 28, 1823: oldest of Moscow | N |
| Кафедральный собор Святых Петра и Павла | A | r7524307 | 55.75672, 37.64080 | 54×34 | neo-Gothic · spire grey · tower | 62 D | `#D9CDB0` | Starosadsky 7, 1905 V. Kossov: beige, rose window, spire with cock/cross; organ inside: sound | D |
| Колокольня Троицы в Серебряниках | A | r17443823 | 55.74996, 37.64451 | 18×17 | tower · gold cap · tier 4, K. Blank 1768 | ~42 | `#F0EEE8` | white with blue-grey; seen along Yauzsky boulevard and Serebryanichesky | N |
| Колокольня Храма Усекновения Главы Иоанна Предтечи под Бором | A | r7402497 | 55.74482, 37.62708 | 11×11 | tower · gold cap · tier 6 | ~40 | `#E6C27C` | see §7.2: bell tower over the start of Pyatnitskaya, 1758 | N |
| Московская хоральная синагога | A− | w45768173 | 55.75545, 37.63511 | 48×38 | classicist · ribbed grey-brown dome on a square attic, 4 small corner turrets, gold star · — | ~28 | `#E3A935` | B. Spasoglinishchevsky 10, 1891/1906 S. Eibuschitz; bright ochre, white trim, 4-column portico; its street climbs | V |
| Синагога на Большой Бронной | C | w52122728 | 55.76019, 37.59809 | 41×33 | modern glass front · — · — | ~18 | ? |  | D |
| Скорбященская церковь | A | r6897502 | 55.74150, 37.62444 | 53×29 | ROT · 1 broad dome, dark grey tiles · round, 3 tiers | ~32 | `#E8C48E` | V. Bazhenov tower 1783–91, O. Bove rotunda 1828–33; peach-yellow, white Ionic | V |
| Апостола Иоанна Богослова под Вязом | B | w84675632 | 55.75756, 37.62783 | 34×22 | Empire · 1 dome · tier 3 | ~28 | `#F0BC7A` | Novaya pl. 12: opposite the Polytechnic; 1825 | D |
| Большое Вознесение у Никитских ворот | A | w32045644 | 55.75773, 37.59546 | 70×40 | ROT Ø23+trapeza · 1 hemisphere, dark grey, small gold lantern · tier 3, spike (2004) | ~45 | `#E3BE63` | Never reads as "five domes": one huge low dome, 4-column white portico on both sides; Pushkin was married here; rotunda fountain in front | V |
| Введения во Богородицы в Барашах | B | r8062619 | 55.75909, 37.64986 | 45×33 | Q5 Naryshkin · 5, black-green · tier 3 | ~30 | `#B4553A` | Barashevsky lane, 1701: red with white | D |
| вмч. Георгия Победоносца в Ендове | B | r9969079 | 55.74743, 37.62697 | 32×21 | Q5 · 5 onions, green-black · tier 3, stand-alone yellow classic (1806) | ~28 | `#C4503A` | Endova, 1653: red with white, on the canal side of Raushskaya | N |
| вмч. Никиты | A | w151077511 | 55.74578, 37.64482 | 39×39 | Q5 white stone · 1 helmet + small · tent, 1685 | ~30 | `#F0EEE8` | Nikita on Shvivaya hill, 1595: white, in front of Kotelnicheskaya — in the same picture | N |
| вмч. Феодора Стратилата | A− | r9241418 | 55.76297, 37.63917 | 27×22 | Gothic classic by I. Egotov · 1 small · in one with church | ~24 | `#EBD193` | 1806, beside the Menshikov tower: pointed windows | D |
| Владимира равноапостольного в Старых Садех | A | r9955953 | 55.75534, 37.64048 | 24×22 | Q1 1514 Aloisio · 1 black helmet · tent | ~24 | `#F0EEE8` | Starosadsky: St Vladimir in the Old Gardens, white with red brick ornaments; steep hill | D |
| Вознесения Господня на Никитской | B | r8463582 | 55.75705, 37.60387 | 23×17 | OCT small · 1, green-black · tent white | 15 D | `#F0EEE8` | Little Ascension, B. Nikitskaya 18, 1584–1680s | D |
| Воскресения Словущего в Барашах | B | w42503887 | 55.75983, 37.64929 | 48×21 | classic · 1 · tier | ~25 | `#E8CC8A` | Pokrovka 26: crown-like top of legend | N |
| Воскресения Словущего на Успенском Вражке | B | r7259659 | 55.75947, 37.60734 | 34×20 | Q1 · 1 gold · tier, small | 25 D | `#D9A79B` | Bryusov lane, 1634; actors' church; pink-white | D |
| Воскресения Христова в Кадашах | A | w80503341 | 55.74327, 37.62245 | 42×36 | Q5 on high podium with gallery · 5 onions on slim drums: green in 1998, today gilt (check) · tier 6, "candle" | 43 S | `#B4553A` | Naryshkin baroque, white shell scallops instead of gables, 2 rows of comb; 1687–1695 | V 1998 |
| Всех Святых на Кулишках | A | r9854949 | 55.75357, 37.63507 | 29×24 | Q1 brick · 1 gold onion · tier 3, leaning 1.3 m | ~26 | `#B4553A` | All Saints on Kulishki, Slavyanskaya sq.; red with white, high windows; two-tone | D |
| Державной иконы | B | w643415242 | 55.74315, 37.60608 | 13×12 | small chapel church · 1 gold · none | ~14 | `#F3F1EA` | wooden/white, at the cathedral of Christ the Saviour | ? |
| Иверской иконы Божьей Матери на Всполье | B | r7483246 | 55.73629, 37.62472 | 37×24 | OCT on cube baroque · 1 · tier | ~28 | `#E9D5AF` | B. Ordynka 39, 1802; yellow-white | N |
| Илии пророка | B | w676561518 | 55.75341, 37.65508 | 20×17 | small old church · 1 · — | 16 D | `#F0EEE8` | part of the same | D |
| Михаила Архангела | B | r8443298 | 55.74469, 37.63285 | 31×16 | Q5 · 5 · tier | ~26 | `#F0EEE8` | Ovchinniki, 1662; white with green roof | D |
| Николая | B | w104202015 | 55.74471, 37.58486 | 18×14 | Q1 · 1 gold · tier | ~20 | `#F0EEE8` | Nicholas in Plotniki/Shchepy area: check | ? |
| Николая в Толмачах | B | w53548437 | 55.74078, 37.62032 | 34×27 | Q5 · 5, gold and dark · tier 3 | ~32 | ? | church of the Tretyakov gallery, keeps the Vladimir icon | N |
| Сергия Радонежского в Крапивниках | B | r18420802 | 55.76699, 37.61765 | 22×22 | Q1 · 1 small gold on octagon · tier | ~20 | `#F0EEE8` | Krapivinsky lane, in the garden | N |
| Рождества Богородицы | A | r7583383 | 55.76702, 37.60692 | 30×24 | TENT · 4 white tents + small tents, dark blue onions, gold crosses · tent, 8-sided, in the middle | ~30 | `#EFECE4` | 1649–52, last tent church of Moscow; white lace of kokoshniks; stands at the corner of Pushkin square | V |
| Николая в Котельниках | B | r14352897 | 55.74445, 37.64483 | 29×15 | ROT O. Bove · 1 low dome · tier 3 | ~28 | `#EBD193` | Kotelnichesky, 1824 | N |
| Николая в Кузнецкой Слободе | B | w110894021 | 55.73666, 37.63261 | 46×26 | Empire rotunda · 1 dome grey-gold · tier 3 | ~32 | `#EBD193` | Vishnyakovsky 15, 1805 | N |
| Николая в Старом Ваганькове | B | w165740280 | 55.75024, 37.60749 | 30×20 | Q1 classic · 1, green · tier 3 | 17 D | `#E8D3A6` | behind the Pashkov house, Starovagankovsky lane | D |
| Святого Апостола Иакова Зеведеева в Казенной Слободе | B | r8763486 | 55.75828, 37.65415 | 33×27 | classic cross · 1 low · tier | ~26 | `#EBD193` | Yakovoapostolsky lane | N |
| Святого Людовика Французского | B | r7719252 | 55.76264, 37.63130 | 42×23 | basilica Empire · 2 small square bell turrets · 2 | 13 D | `#EAD9A8` | Malaya Lubyanka 12, 1835 A. Gilardi: Doric columns, no dome | D |
| Святого Пророка Божия Илии | B | w40437974 | 55.75382, 37.65492 | 47×31 | classic · 1 · tier | ~26 | `#EBD193` | Vorontsovo pole 16, today with the Orient museum | N |
| Святой Живоначальной Троицы в Хохлах | B | r8043044 | 55.75670, 37.64401 | 34×17 | OCT Naryshkin · 1 gold · tier | ~25 | `#EFE6D2` | Khokhlovsky lane, 1696 | N |
| Священномученика Антипы на Колымажном дворе | B | r2424377 | 55.74798, 37.60535 | 31×29 | two small parts · 1 + 1, gold · tier, low | 27 D | `#F3F1EA` | Kolymazhny yard, 16th c.; behind the GMII; well rebuilt | D |
| Симеона Столпника за Яузой | A | w37769988 | 55.74718, 37.64994 | 43×23 | ROT Ø20 · 1 large flat green dome · tier 4 classic | ~40 | `#EBD193` | Nikoloyamskaya/Taganka: Simeon beyond Yauza, 1798–1812 | N |
| Софии Премудрости Божией | B | r11369155 | 55.76077, 37.62562 | 31×28 | Q5 · 5 black · tent low | ~24 | `#E8CC8A` | Pushechnaya 15: opposite Detsky Mir, 1650–1692 | D |
| Софии Премудрости Божией в Средних Садовниках | A | w92227425 | 55.74769, 37.62188 | 31×25 | Q5 kokoshniks behind · 5, dark with gold · **tier, gate tower on the embankment, 1862–68 N. Kozlovsky**, white-blue | ~52 | `#E9E4DA` | Sofiyskaya emb. 32, facing the Kremlin: part of every river view | N |
| Спаса Преображения | B | w534370303 | 55.73452, 37.63170 | 20×17 | small · 1 · none | ~18 | `#C4503A` | Nikola/ Spas area Tatarskaya: check | ? |
| Троицы Живоначальной | A | r10317488 | 55.75940, 37.64407 | 35×30 | BAR eclectic · 1 huge silver-grey dome · tier 3, tall | ~45 | `#A9C3A9` | Trinity at the Mud (Gryazi), Pokrovka 13, 1861 M. Bykovsky: pale green, tower cut since 1930s? check | D |
| Троицы Живоначальной в Вишняках | B | r7455707 | 55.73586, 37.62832 | 42×22 | ROT · 1 broad dome green-grey, Empire · tier 3 | ~33 | `#D98A4F` | Pyatnitskaya 51, 1804–24 | D |
| Троицы Живоначальной в Листах | A− | r19595736 | 55.77169, 37.63185 | 33×24 | Q5 · 5, dark blue-green · tier rebuilt | ~27 | `#F0EEE8` | Trinity in Listy at Sukharevskaya, on the ring: white, 1650–61 | N |
| Троицы Живоначальной в Серебряниках | B | r17443827 | 55.75010, 37.64494 | 35×20 | classic · 1 grey dome · see above | ~24 | `#F0EEE8` | 1781 | N |
| Трёх Святителей на Кулишках | B | r7623552 | 55.75422, 37.64465 | 35×19 | Q2 old · 2 · tent | ~28 | `#F0EEE8` | Three Hierarchs on Kulishki: from red to white, high on the hill | D |
| Усекновения главы Иоанна Предтечи под Бором | B | r7402492 | 55.74470, 37.62621 | 41×16 | classic + tent · 1 · see tower | ~18 | `#EBD193` |  | N |
| Успения Богородицы в Казачьей слободке | B | r9482191 | 55.73529, 37.62012 | 45×20 | ROT small · 1 · tier | ~24 | `#E8CC8A` | B. Polyanka 37, 1797 | N |
| Успения Богородицы | B | r7968458 | 55.74217, 37.65045 | 26×15 | Q5 · 5, blue with stars · tent | ~24 | `#B9503C` | Goncharnaya 29, 1654; red, tile icons; yellow trapeza | D |
| Успения Богородицы в Печатниках | B | r9688342 | 55.76703, 37.63109 | 31×29 | classic · 1 grey · tier | ~30 | `#F0EEE8` | Sretenka 3, corner of the boulevard, 1695 | D |
| Успения Богородицы в Путинках | B | w52609063 | 55.76895, 37.60738 | 26×18 | Q1 · 1, dark · none | ~18 | `#E8C48E` | Uspensky lane; small, yellow | ? |
| Успения Богородицы на Могильцах | A | r10967050 | 55.74383, 37.59057 | 31×22 | BAR · 1 big dome + two west towers with small cupolas · 2 towers | ~32 | `#E6D6B8` | Likhov/Mogiltsevsky lane; 1791–1806 N. Legrand: classicist, Ionic portico, half-round | N |
| Успения Богородицы на Успенском вражке | B | r10165684 | 55.75859, 37.60986 | 34×21 | eclectic red · 1 + 4 · tent-like | 15 D (body) | `#B9583C` | Gazetny lane 15, 1860 A. Nikitin; D says light blue: check | D |
| Успения Богородицы на Чижевском подворье | B | r18245700 | 55.75722, 37.62361 | 14×13 | small · 1 · none | ~16 | `#F0EEE8` | Chizhevskoye yard, off Nikolskaya, 1691 | D |
| в честь всех афонских святых | C | r14352889 | 55.74570, 37.64412 | 13×13 | chapel church · 1 · — | ~14 | ? |  | D |
| вмч. Георгия Победоносца в Старых Лучниках | B | r10485566 | 55.75823, 37.63025 | 34×23 | Q1 · 1 · tent low | ~22 | `#A8402F` | Lubyansky lane; St George in Luchniki 1694 | D |
| великомученицы Екатерины на Всполье | B | r7695875 | 55.73309, 37.62356 | 63×24 | BAR K. Blank · 1 on octagon, gilt · tier; twin church of 1870s | ~30 | `#EAD9B2` | B. Ordynka 60, 1766–75; grille from the Kremlin, given by Catherine II | N |
| во имя иконы «Знамение» за Петровскими воротами | B | r16713276 | 55.76929, 37.61441 | 40×24 | Q5 · 5 onions, dark blue-black · tier 3, 2nd half of 17th c. | ~28 | `#B4553A` | Kolobovsky lane, 1681: red and white | N |
| во имя святых бессребреников Космы и Дамиана в Шубине | B | r2669538 | 55.76167, 37.61143 | 38×34 | Q1 · 1 onion, dark green · tier | ~26 | `#F0EEE8` | Stoleshnikov lane 2: white cube of 1626 amid tall houses | N |
| иконы «Знамение» | B | w252370791 | 55.75388, 37.60949 | 40×15 | OCT Naryshkin · 1 gold, octagon on octagon · in the tower | ~30 | `#CC6B45` | Sheremetev yard, Romanov lane, 1691: orange-red with white lace; hidden by hospital | D |
| Иова Почаевского | C | w52435406 | 55.74308, 37.62271 | 19×7 | house church · 1 small · — | ~14 | ? |  | ? |
| Феодора Студита у Никитских Ворот | B | r9326509 | 55.75692, 37.59773 | 20×13 | Q5 · 5 small onions, dark · tent, restored | ~22 | `#EFE6D2` | Suvorov's parish; white and yellow | D |
| святителей Афанасия и Кирилла на Сивцевом Вражке | B | r7725971 | 55.74790, 37.59767 | 28×20 | cube, Doric · 1 low dome · low | ~20 | `#C46A50` | Sivtsev Vrazhek, 1856 | D |
| Николая "Красный звон" | A− | r7596233 | 55.75379, 37.62924 | 39×22 | neo-Russian · 5, tent bell tower · tower | ~35 | `#E6D9BD` | Nikolsky lane: "Red ringing", 1858; hidden among the ministries | D |
| Николая в Кленниках | B | r7259821 | 55.75750, 37.63216 | 33×16 | Q1 · 1 gold · tier 1749 | ~27 | `#B9503C` | Maroseika 5: Nikola in Klenniki, red-white | D |
| Власия в Старой Конюшенной слободе | B | w176241685 | 55.74525, 37.59174 | 34×22 | Q1+ · 1 green on kokoshniks · tier | ~22 | `#EFE6D2` | Gagarinsky lane, 1644 | N |
| Климента папы Римского | A | r9919623 | 55.74073, 37.62711 | 63×28 | BAR5 · 5: centre gold, four blue with gold stars, on high grey-silver drums · tier 3, gold top | ~45 | `#A8323A` | crimson with cream-white double columns and balustrade; the sight of Pyatnitskaya and Klimentovsky lane | V |
| Храм-часовня Иверской иконы на Сивцевом Вражке | C | w120726475 | 55.74768, 37.59488 | 5×5 | chapel · 1 · — | ~7 | `#F0EEE8` |  | D |
| Александра Невского | C | w52609069 | 55.76884, 37.61025 | 19×9 | cube · 1 · none | ~12 | ? |  | ? |
| Владимира равноапостольного | C | w291234541 | 55.77207, 37.61330 | 22×12 | Q1 neo-Russian · 1 · tent | ~18 | `#A8402F` | hospital church on the ring | D |
| Воскресения Словущего (апостола Филиппа) | B | w166222246 | 55.75020, 37.59897 | 27×24 | Q5 · 5 green-black onions · tier | ~24 | `#B9503C` | Philippovsky lane, Jerusalem metochion, 1688 | D |
| Григория Неокесарийского в Дербицах | A | r11661228 | 55.73755, 37.61935 | 48×30 | Q5 · 5 onions, green-blue sheet · tent, over the porch, on 4 pillars | ~33 | `#C0503A` | 1668–79: red with white; **the "peacock eye" tile frieze by S. Polubes**, polychrome | N |
| Илии Пророка Обыденная | A | r18096252 | 55.74225, 37.60377 | 45×18 | Q1 baroque · 1 black-gold on octagon · tier 3 (1868) | ~30 | `#E8CC8A` | Elijah the Everyday, 2nd Obydensky lane, 1702; yellow-white, green roof; never closed | D |
| Ильи Пророка на Новгородском подворье | C | w84632785 | 55.75455, 37.62389 | 37×16 | top of house · 1 · — | ~18 | `#DDA99B` | Ilyinka 3: under restoration | D |
| Иоанна Богослова на Бронной | B | r9535897 | 55.76215, 37.60079 | 29×27 | Q5 · 5 onions, black · tier 3 | ~26 | `#F0EEE8` | Bogoslovsky lane, 1652–65 | N |
| Иоанна Воина | A | r15457013 | 55.73278, 37.61113 | 42×18 | OCT on cube · 1 gold onion on 2 octagons, coloured tile-pattern roof below · tier 4, tent-less | 27 D | `#C8553D` | 1704–13, I. Zarudny (attr.): red-orange, white, blue-yellow-green chequered roof; best church of Yakimanka | D, V outline |
| Казанской Божией Матери | B | r6913366 | 55.73053, 37.61286 | 13×13 | modern · 1 gold helmet · none | 22.8 D | `#F3F1EA` | Kaluzhskaya sq., 2000s | D |
| Космы и Дамиана в Старых Панех | B | r9308383 | 55.75606, 37.62611 | 18×14 | Q1 · 1 gold/green · — | ~18 | `#DDA99B` | Staropansky lane 4; 1640 | D |
| Космы и Дамиана на Маросейке | A | w52504840 | 55.75788, 37.63849 | 33×21 | ROT, M. Kazakov · 1 big + 2 half cylinders, dark · tier | ~28 | `#9FC3C9` | Maroseika 14, 1793: **plain cylinders without ornament, pale blue-green** | D |
| Михаила и Фёдора Черниговских | B | r7106735 | 55.74451, 37.62628 | 28×10 | Q5 kokoshniks · 5 small, green-blue · tent | ~22 | `#B9503C` | Chernigovsky lane, 1675: red with white | N |
| Николая | B | w224921691 | 55.73808, 37.61156 | 38×26 | Q5 · 5 · tier | ~28 | `#B9503C` | Yakimanka lanes, Golutvin, 1686–92 | N |
| Николая | B | r6941118 | 55.74281, 37.65274 | 40×15 | Q5 · 5 · tent | ~26 | `#C4503A` | Bolvanovka, Taganka, 1697–1712; last of old style | N |
| Николая | B | r10319252 | 55.75303, 37.64152 | 22×18 | Q1 · 1 · tier | ~22 | `#B9503C` | Nikola in Podkopai, 1750/1855 | D |
| Николая в Дербенёве | B | w52739535 | 55.76841, 37.63769 | 37×35 | Q1 baroque · 1 grey · low | ~20 | `#EBD193` | Ulansky lane, 1715 | D |
| Николая в Заяицком | B | r9529826 | 55.74699, 37.63522 | 61×18 | BAR D. Ukhtomsky (attr.) · 1 on tall octagon · tier | ~32 | `#E9C97F` | Raushskaya side, 1741–59, yellow baroque | N |
| Николая в Звонарях | A− | r6812719 | 55.76426, 37.62316 | 30×21 | BAR K. Blank · 1 on lantern, silver · tier | ~30 | `#EBD193` | Nikola in Zvonari, Rozhdestvenka 15, 1762–81 | D |
| Николая в Пыжах | A | r8453866 | 55.73887, 37.62509 | 35×26 | Q5 kokoshniks · 5 onions: centre gold, sides green-black · tent, richest of the city | ~32 | `#EFECE4` | all white, lace of kokoshniks; Bolshaya Ordynka 27a, 1670 | N |
| Петра и Павла | B | w52387394 | 55.75128, 37.64335 | 31×19 | OCT Naryshkin · 1 gold, 1700 · tier 1771 | ~28 | `#B9503C` | Petr and Pavel at Yauza gates, Serbian metochion: red with white | N |
| Покрова Богородицы | B | w76633314 | 55.73677, 37.59788 | 23×18 | Q1 Novgorod · 1 helmet, grey · belfry on wall | ~22 | `#F0EEE8` | Turchaninov lane, Old Believers, 1907–11 V. Adamovich, V. Mayat; mosaic over the portal | N |
| Покрова Богородицы | B | w136577481 | 55.74840, 37.65414 | 29×21 | BAR · 1 · tier | ~26 | `#F0EEE8` | Lyshchikov hill, 1696 | D |
| Преображения Господня, что на Песках | B | r7688144 | 55.74947, 37.58826 | 48×18 | Q5 · 5 dark blue with stars · tent, white | ~27 | `#F3F1EA` | **«Московский дворик» of Polenov**: Spasopeskovskaya square, white, with garden | N |
| Рождества Богоматери | A | r12198830 | 55.75289, 37.63985 | 39×22 | ROT Empire · 1 grey dome · tier, corner | ~34 | `#EBD193` | Rozhdestvo at the Kulishki, corner of Solyanka and Podkolokolny, D. Gilardi circle 1821 | N |
| Рождества Иоанна Предтечи у Варварских ворот | B | r19088121 | 55.75323, 37.63228 | 28×19 | classic · 1 grey · tier | ~26 | `#E3A99A` | Varvarskie gates, D. Balashov 1741; pink-white | D |
| Николая На Берсеневке В Верхних Садовника | A | w48859890 | 55.74375, 37.61068 | 29×27 | Q5 kokoshniks · 5 onions, dark · none (lost) | ~25 | `#B9503C` | 1657; red with white, joined to the chambers of Averky Kirillov (red, white carved windows, baroque attic with scroll gable) | V chambers |
| Троицы в Никитниках | A | w52467191 | 55.75406, 37.63143 | 29×27 | Q5 · 5, malachite green, gold crosses · tent 8-sided, open arches | ~32 | `#A8402F` | red with white frames and tiles; three tiers of white kokoshniks; tent porch; 1628–51 | V |
| Марона Пустынника | B | r15469780 | 55.73520, 37.61165 | 36×20 | OCT · 1 gold · tier | 17 D | `#F0EEE8` | B. Yakimanka 32, white; opposite the President hotel | D |
| Симеона Столпника | B | w47294387 | 55.75337, 37.59709 | 34×18 | Q5 · 5 small green onions, gold crosses · tent, low | ~22 | `#F0EEE8` | 1676–79; white dice at the foot of the New Arbat towers | N |

Churches of Kitay-gorod's Varvarka and of the Kremlin: Kremlin file. Not matched by name but in the data: 22 chapels and house churches (C: small cube, one onion).

### 13.4 `menshikov` — Меншикова башня, храм Архангела Гавриила (A)

1704–07 I. Zarudny. Was 84 m with a wooden top and 30 m spire; these burnt in 1723; since 1773–80 a baroque cap instead [S:w-mensh]. **So today ~52 m (V, from a photo of 1977 [S:pv-mensh]), not 80; OSM's 15 is the nave.** w1164348040.
Bottom to top (V): cross-shaped nave with two huge **scroll buttresses either side of the west porch**, balcony on fluted Corinthian columns with an iron basket, reliefs of cherubs under an arched pediment, 0–15; square tier with round
"ears" and oval windows, 15–24; tall octagon with white frames, balustrade and vases, 24–34; second, slimmer octagon 34–42; dark dome 42–45; **gilded twisted flame-like finial with cross**, to 52. Walls **salmon-pink `#E3A58F`** with white lace.
Beside it the warm, "Gothic-classic" Феодор Стратилат r9241418. Court open to Archangelsky lane.

---

## 14. Metro pavilions (all A or B: every visitor uses them)

The area has ~136 entrances [D]; most are granite stair boxes with a lit red **«М»** on a pole. Houses of their own:

| Station | T | OSM | lat, lon | Look |
|---|---|---|---|---|
| Арбатская (Филёвская) | A | r3339829, 30 parts, h 12 | 55.75212, 37.60155 | 1935 L. Teplitsky: **five-pointed star in plan**, two tiers, terracotta-red and white, letters «МЕТРО» |
| Арбатская / Александровский сад | B | r3339830, 47×45 | 55.75206, 37.60353 | 1953 L. Polyakov, heavy cream pavilion with columns, at Воздвиженка |
| Кропоткинская | A | **no outline in OSM**; entrances n253039428, n1470892775 | 55.74500, 37.60164 | 1935 S. Kravets [S:w-krop]: two small pavilions joined by a big **half-round arch on columns**, opening to Гоголевский бульвар; pale pink-cream |
| Красные Ворота, south | A | w34319587, 28×18 | 55.76832, 37.64786 | 1935 N. Ladovsky [S:w-krvst]: **concentric half-round shell portal like a sound wave**, grey-pink granite |
| Новокузнецкая | A | r18213777, 21 parts, h 13 | 55.74239, 37.62926 | 1943 V. Gelfreikh, I. Rozhin [S:w-novokuz]: rotunda Ø 34, columns all round, flat dome, frieze relief; cream |
| Таганская (кольц.) | B | w37770006, 39×18 | 55.74242, 37.65337 | 1950 K. Ryzhkov: cream, high arch, dome-like hall, red star reliefs |
| Добрынинская | B | w39578458, 41×31 | 55.72900, 37.62254 | 1950 L. Pavlov: three arches, reliefs, white |
| Парк культуры (кольц. / Сок.) | B | w45463075, 51×38; w132429050 | 55.73524, 37.59311 | 1949, round-cornered hall with dome and portico, cream |
| Октябрьская (кольц. / рад.) | B | r6913355; r6913368 h 6 | 55.72930, 37.61110 | 1950 L. Polyakov: triumphal gate with white columns, set into a house; the other a low glass box |
| Смоленская (АПЛ) | B | w47218714, 41×37 | 55.74775, 37.58385 | 1953 portico with four round columns, in the corner of the Arbat; blue-white |
| Краснопресненская | B | w37645205, Ø 42 | 55.7604, 37.5770 | 1954 rotunda with statues of 1905 workers, coloured ceramic; just outside the ring |
| Баррикадная | C | w37645201 | 55.7608, 37.5812 | 1972 dark stone trapezoid, 1905 relief |
| Кузнецкий Мост | C | r18055693 | 55.76152, 37.62444 | in the arch of a yard, Рождественка |
| Площадь Революции (3) | B | r18245698, r17594099 / w1088017804, r6207165 | 55.7567, 37.6200 | shared low granite halls with bronze lamps; yellow |
| Чистые пруды | B | w31724111, 26×13 | 55.76508, 37.6382 | 1935 N. Kolli: **white temple-like pavilion with square pillars at the head of the boulevard** |
| Библиотека им. Ленина / Боровицкая | C | w1221294041 | 55.75048, 37.60916 | granite slot |
| Маяковская, Театральная, Охотный Ряд, Лубянка | B | in houses | | Маяковская: corner of the Tchaikovsky hall; Охотный Ряд: ground floor of the Moskva and arcade house; Лубянка: **double arch portal**, one of 1935 |

**Ventilation kiosks** (~55 `ventilation_shaft` [D], 5–7 m square): a small typical thing of the centre: rusticated plaster cubes with louvres and hipped roofs, in yards and squares. One model, 4 colours.

---

## 15. Bridges

Decks of large river bridges lie 8–14 m above the water, with long ramps through the quarters: the deck gets its real height from the terrain and the deck heights `az` (`../design/relief.md`, `../design/scale.md` §8.3). Railings are part of the look.

| Bridge | T | OSM | Facts | Look |
|---|---|---|---|---|
| Большой Москворецкий | A | w161280389, axis 346→ | 1938 A. Shchusev, 554 m long, 40 wide [S:w-bmosk] | **one shallow concrete arch 92 m [N] and two side ones, faced in pink-red granite `#A8746A`, solid granite parapet**, no lamps above: plain and monumental. Best view of Kremlin + St Basil. Flowers at the place of Nemtsov's death: leave out |
| Большой Каменный | A | r1794442 | 1938 V. Gelfreikh, V. Shchuko, M. Minkus; steel arch 105 m; 487 m, 40 wide [S:w-bkam] | pale grey steel ribs, grey granite piers, **cast-iron grille with the old arms of Moscow (obelisk, star)** `#3C4644`. The Kremlin panorama of every postcard |
| Малый Каменный | B | r1907265 | 1938 | granite, arch, same grille |
| Малый Москворецкий | B | r1907300 | 1938 | single concrete arch, pink-grey granite |
| Патриарший | A | r1790163 | §6.2 | |
| Крымский | A | r1777043 | south-west file | |
| Третьяковский (Лужков) | A | r1907260 | 1994 | light arched steel footbridge, padlock trees |
| Чугунный | B | r3996231 | 1889 | low, iron rail, tram tracks earlier |
| Большой Устьинский | A | r3571210 | 1938, steel arch 134 m, 40 wide [S:w-bust] | flat grey-blue arches under the deck, thin rail; foreground of Kotelnicheskaya |
| Малый Устьинский | B | r1837280 | 1938, 64 m [S:w-must] | over the Yauza's mouth, dark granite |
| Большой Краснохолмский | A | r5365101 | 1938, **168 m arch, rise 10.7**, 40 wide [S:w-bkras] | slim steel; Swissotel behind |
| Садовнический, Комиссариатский, Зверев, Шлюзовой | C+ | w161280390, w129508205, w533077578, w533077597, w481050346 | footbridges over the canal, 1930–2000 | humped, steel arches, some with stairs and glass |
| Астаховский, Тессинский, Высокояузский | C | r1837282, r1837272, w670643141, r1839401 | Yauza | low concrete / steel |
| Троицкий | A | r7707305 | Kremlin file | |
| Самотёчная эстакада | B | r2881539 | 1968 | concrete flyover of the ring on thick pillars, over Цветной |
| Новоарбатский, Бородинский, Парящий мост | | r2135508, r1781381, w480821442 | SW / Kremlin files | |

Embankments: vertical granite walls ~3–4 m over the water with parapet blocks 1 m high, cast-iron rail only at landings; stairs to water with lamps; two to four lanes of traffic. Vodootvodny canal: narrower (30–40 m), same granite, fountains in summer opposite Болотная.

---

## 16. Night

Moscow is far brighter than Petersburg: nearly all fronts of the centre are lit, warm white, till ~1–2 h [N]. Three classes for the planner:

1. **Full flood, bright** (visible from 2 km): Christ the Saviour, seven high-rises, Bolshoi, Pashkov (white), Moskva hotel, Lenin Library, GUM and Kremlin, bridges (arches), Peter's fountains, New Arbat screens, Kliment.
2. **Piers and cornices with small up-lights**: Tverskaya fronts, Metropol, National, TsUM, Detsky Mir, Duma, Telegraph, theatres, MSU, embassies.
3. **Only lamps and windows**: lanes of Arbat, Zamoskvorechye, Ivanovskaya Gorka, monastery yards; churches have 2–4 spots at the bell tower.

Street decoration: strings of lights and lit arches over Kuznetsky Most, Stoleshnikov, Kamergersky, Nikolskaya, Tverskoy boulevard and Tretyakovsky proezd most of the year; from mid December to the end of January New Year towns and tall trees in Manezhnaya, Tverskaya sq., Pushkinskaya, Bolshoi forecourt [N].

---

## 17. OSM corrections for the bake

Order: replace by model → fix value → colour. `lv` = levels only.

| OSM | Object | Fault | Correct |
|---|---|---|---|
| r3334755 | Большой театр | wall `#E0D040` acid yellow | `#E6D6B8`, trim `#F2EEE4`, roof `#7C8286` |
| r7314898 | Храм Христа Спасителя | parts up to 117 | 103.5 [S]; squeeze above 55 m |
| w1164348040 | Меншикова башня | h 15 | 52, §13.4 |
| w191679568 | Пётр I | 96 | 98 [S] |
| w130850433 | Ленинградская | 139; parts by floors | 136 [S], §10.5 |
| w136389429, w32545680 | Котельническая, Красные Ворота | parts without heights | tables §10.1, §10.4 |
| w151077467/8 | wings of Kotelnicheskaya | 13 and 10 lv | check: ~10 floors, 40 m |
| r8888875 | Политехнический | 13 parts, no heights | 22 / 28 / 32 E |
| r225031 | Националь | colour red | `#C6B79B` + `#C07A55` |
| r85639 | Мэрия | violet | `#8E2F2B` + white |
| r451292 | Телеграф | maroon, no height | `#B3A88E`, 40 |
| r85761, r2669485, r530604, r19569819 | Метрополь, ЦУМ, Лубянка, Детский мир | no height | 33–40, 36, 34–40, 33 E |
| w42766224 | Дом на набережной | one outline, no height | blocks 28–50 m |
| r7239516 | ТАСС | h 4 | ~35 E |
| r6210565 | Дом Союзов | h 12 | ~19 E |
| w224146643 | Дом Мельникова | rectangle, 2 lv | two cylinders, 11 m |
| w31560938 | Дом Нирнзее | no height | >40 S |
| w35983847 | Дом музыки | h 5 | SW file |
| r12416321 | «Имперский дом» | 110 m with 17 floors | ~60 E; check |
| r5969167 | Пашков | roof turquoise | `#5E8F7B` |
| r2421978 | ГМИИ | roof green | grey glass |
| w52434927, w270296738, w45768173, w52132579, r7719252 | cathedral of Zachatyevsky, Ивановский, synagogue, St Andrew, St Louis | height of nave only | §12, §13 |
| all of §13 | churches | 121 of 135 without height | table §13.3 |
| — | Кропоткинская | building missing | add §14 |
| r13573686 | ГЭС-2 | easily taken for Red October | its own model |
| w1088017804 / r17594099 | Площадь Революции | same building twice | keep one |
| — | roofs «green» | the trial bake made them lawn-green | map `green` on roofs to `#5E7F6B` |
| — | colour words (`tan`, `goldenrod`, `violet`, `aqua`) | mapped literally | a Moscow table of soft plaster tones; saturation ≤ 0.35 |
| — | pedestrian streets of §0.2 | parked cars | no kerb parking on `highway=pedestrian`, surfaces of squares and boulevards |

### 17.1 Order of work (proposal)

1. **Church builder + table §13.3** (one task: changes 98 buildings at once) and the **high-rise kit** with its five towers of this file (Ukraina and the University use it too).
2. **First walk**: Bolshoi, Maly, Metropol, TsUM, Moskva, Duma, National, Detsky Mir, Lubyanka, Tretyakovsky gate; Lenin Library, Pashkov, Manege (paint only), MSU.
3. **River walk**: Christ the Saviour, Patriarch bridge, Peter, Red October, GES-2, House on the Embankment, Pertsova; B. Moskvoretsky, B. Kamenny, B. Ustyinsky bridges; GES-1; Orphanage.
4. **Streets**: Tverskaya with Pushkin square; Arbat; New Arbat; Tretyakov gallery with Lavrushinsky lane; the Boulevard Ring as a place with its tier A statues.
5. **Houses of character** (§11: 30 small models, one batch of 5–6 per builder), six monasteries, metro pavilions, the rest of the bridges.
6. Tier C and §11.6: only data (height, colour, roof, name), no model.

**Test poses** (lat, lon, eye): 55.7589, 37.6194 az 343 (Bolshoi) · 55.7565, 37.6158 az 60 (Moskva, Duma, National) · 55.7599, 37.6262 az 270 (Detsky Mir) · 55.7506, 37.6107 az 270 (Library, Dostoevsky) ·
55.7487, 37.6095 az 320 (Pashkov) · 55.7432, 37.6085 az 325 and az 60 (Patriarch bridge) · 55.7397, 37.6075 az 100 (Red October, Peter) · 55.7650, 37.6050 az 20 (Pushkin, Izvestia) ·
55.7499, 37.5920 az 250 (Arbat → MFA) · 55.7527, 37.5985 az 268 (New Arbat) · 55.7463, 37.6385 az 80 (Kotelnicheskaya) · 55.7411, 37.6275 az 190 (Kliment) · 55.7612, 37.6410 az 160 (Чистые пруды) · 55.7641, 37.5925 az 0 (Патриаршие).
[E: move a few metres where a wall or water is in the way]

---

## 18. Not verified, not found

- **Not seen on a photograph**: RAMT, Dom Soyuzov, Polytechnic (page gone), GMII, Melnikov house in colour, half of the churches (mark N or ?), most monuments, Tretyakovsky proezd, GES-2. Their looks are recalled: check 2–3 pictures before building.
- **Wikimedia Commons refuses automated picture downloads** (robot policy); sobory.ru, temples.ru, culture.ru did not answer; mosday.ru refused. PastVu and um.mos.ru work with pauses.
- Heights marked E of pre-war houses: no open source found. The city's open data has floors, not metres. A builder may tune by ±15 %.
- Dome colours change with repairs (Kadashi green → gilt; Tolmachi, Golutvin): newest photo wins.
- Checked by the critic: Yeliseevsky still closed; Udarnik in restoration to the end of 2027; the main building of the GMII open, it closes only after the new quarter is ready (to 2030); Fischer's sculpture moved away in 2025. Kudrinskaya's restoration: not confirmed.
- Embassies: 60+ flags and plates in the lanes between Arbat, Povarskaya and Spiridonovka are in OSM as `office=diplomatic`: generic flag, plate, guard booth; only Morozova, Derozhinskaya, Spaso House, Igumnov (outside, French) deserve models.
- Building count: 9 762 here against 7 300 in the brief: the polygon used here includes both sides of the ring and small sheds.

---

## 19. Sources (opened December 2026)

**OSM**: © OpenStreetMap contributors, ODbL, extract of Moscow. **Facts only** were taken from the pages below; no text or picture may ship.

| key | page |
|---|---|
| w-bolshoi | https://ru.wikipedia.org/wiki/Большой_театр |
| w-maly | https://ru.wikipedia.org/wiki/Малый_театр |
| w-tsum | https://ru.wikipedia.org/wiki/ЦУМ |
| w-metropol | https://ru.wikipedia.org/wiki/Метрополь_(гостиница,_Москва) |
| w-moskva | https://ru.wikipedia.org/wiki/Москва_(гостиница) |
| w-sto | https://ru.wikipedia.org/wiki/Здание_Совета_Труда_и_Обороны |
| w-lub | https://ru.wikipedia.org/wiki/Здание_органов_госбезопасности_на_Лубянке |
| w-detmir | https://ru.wikipedia.org/wiki/Центральный_детский_магазин_на_Лубянке |
| w-poly | https://ru.wikipedia.org/wiki/Политехнический_музей_(Москва) |
| w-manezh | https://ru.wikipedia.org/wiki/Манеж_(Москва) |
| w-rgb | https://ru.wikipedia.org/wiki/Российская_государственная_библиотека |
| w-pashkov | https://ru.wikipedia.org/wiki/Дом_Пашкова |
| w-hhs | https://ru.wikipedia.org/wiki/Храм_Христа_Спасителя |
| w-patr | https://ru.wikipedia.org/wiki/Патриарший_мост |
| w-petr | https://ru.wikipedia.org/wiki/Памятник_Петру_I_(Москва) |
| w-ro | https://ru.wikipedia.org/wiki/Красный_Октябрь_(кондитерская_фабрика) |
| w-dnn | https://ru.wikipedia.org/wiki/Дом_на_набережной |
| w-mossovet | https://ru.wikipedia.org/wiki/Здание_Моссовета |
| w-dolg | https://ru.wikipedia.org/wiki/Памятник_Юрию_Долгорукому |
| w-izv | https://ru.wikipedia.org/wiki/Здание_газеты_«Известия» |
| w-melnik | https://ru.wikipedia.org/wiki/Дом_Мельникова |
| w-novarb | https://ru.wikipedia.org/wiki/Новый_Арбат |
| w-kotel | https://ru.wikipedia.org/wiki/Жилой_дом_на_Котельнической_набережной |
| w-kudr | https://ru.wikipedia.org/wiki/Жилой_дом_на_Кудринской_площади |
| w-mid | https://ru.wikipedia.org/wiki/Здание_Министерства_иностранных_дел_России |
| w-krv | https://ru.wikipedia.org/wiki/Высотное_здание_у_Красных_Ворот |
| w-len | https://ru.wikipedia.org/wiki/Ленинградская_(гостиница) |
| w-mensh | https://ru.wikipedia.org/wiki/Меншикова_башня |
| w-vpetr | https://ru.wikipedia.org/wiki/Высоко-Петровский_монастырь |
| w-rozhd | https://ru.wikipedia.org/wiki/Богородице-Рождественский_монастырь_(Москва) |
| w-zach | https://ru.wikipedia.org/wiki/Зачатьевский_монастырь |
| w-marfo | https://ru.wikipedia.org/wiki/Марфо-Мариинская_обитель |
| w-chist | https://ru.wikipedia.org/wiki/Чистые_пруды |
| w-patrpr | https://ru.wikipedia.org/wiki/Патриаршие_пруды |
| w-kadash | https://ru.wikipedia.org/wiki/Храм_Воскресения_Христова_в_Кадашах |
| w-krop | https://ru.wikipedia.org/wiki/Кропоткинская |
| w-krvst | https://ru.wikipedia.org/wiki/Красные_Ворота_(станция_метро) |
| w-novokuz | https://ru.wikipedia.org/wiki/Новокузнецкая_(станция_метро) |
| w-bmosk | https://ru.wikipedia.org/wiki/Большой_Москворецкий_мост |
| w-bkam | https://ru.wikipedia.org/wiki/Большой_Каменный_мост |
| w-bust | https://ru.wikipedia.org/wiki/Большой_Устьинский_мост |
| w-must | https://ru.wikipedia.org/wiki/Малый_Устьинский_мост |
| w-bkras | https://ru.wikipedia.org/wiki/Большой_Краснохолмский_мост |
| w-ges2 | https://ru.wikipedia.org/wiki/ГЭС-2_(Москва) |
| w-amor | https://ru.wikipedia.org/wiki/Особняк_Арсения_Морозова |
| w-cvet | https://ru.wikipedia.org/wiki/Особняк_Цветкова |
| pv-mensh | https://pastvu.com/p/1391591 (1977), also 356220, 13594 |
| pv | https://pastvu.com: photographs near each object, 1900–2000 (used for V) |

**City guide «Узнай Москву»** (photographs seen for V, facts for S), `https://um.mos.ru/houses/<slug>/`:

um-bolshoi `bolshoy_teatr` · um-maly `malyy_teatr` · um-metropol `gostinitsa_metropol` · um-national `gostinitsa_natsional` · um-moskva `gostinitsa_moskva` · um-duma `zdanie_gosudarstvennoy_dumy` · um-tsum `torgovyy-dom-myur-i-meriliz` · um-detmir `detskiy_mir` · um-ross `zdanie_fsb` · um-hhs `khram-khrista-spasitelya-volhonka` · um-dnn `dom-na-naberezhnoy` · um-ro `krasnyy_oktyabr` · um-tret `tretyakovskaya_galereya` · um-pashkov `dom_pashkova` · um-mgu `moskovskiy_universitet` · um-zholt `dom_zholtovskogo_na_mokhovoy` · um-manege `manezh` · um-kons `moskovskaya_konservatoriya` · um-izv `izvestiya` · um-elis `eliseevskiy_magazin` · um-praga `restoran_praga` · um-kotel `vysotka-na-kotelnicheskoy-naberezhnoy` · um-kudr `vysotka-na-kudrinskoy-ploshchadi` · um-krv `vysotka-vozle-krasnykh-vorot` · um-mid `zdanie-mida` · um-len `gostinitsa-leningradskaya` · um-zmor `osobnyak_zinaidy_morozovoy` · um-ryab `osobnyak_ryabushinskogo` · um-sand `sandunovskie_bani` · um-mkht `zdanie-mkht` · um-savv `savvinskoe_podvore` · um-nirn `dom-nirnzee` · um-pertsov `dom_pertsova` · um-smirnov `dom-p-a-smirnova` · um-bakhr `muzey-im-a-a-bakhrushina` · um-stanisl `muzykalnyy_teatr_im_stanislavskogo_i_nemirovicha_danchenko` · um-sytin `tipografiya_sytina` · um-narkomzem `zdanie_narkomata_zemledeliya` · um-narkomob `zdanie_narkomata_oborony` · um-vakht `teatr_vakhtangova` · um-teleg `tsentralnyy_telegraf` · um-talyz `dom_talyzina` · um-pass `petrovskiy_passazh` · um-narkomfin `dom_narkomfina` · um-tass `zdanie_tass` · um-pekin `gostinitsa_pekin` · um-chaik `kontsertnyy_zal_im_chaykovskogo` · um-nikitn `tserkov_troitsy_v_nikitnikakh` · um-sinag `khoralnaya_sinagoga` · um-opek `opekunskiy_sovet` · um-vospit `vospitatelnyy_dom` · um-porokh `dom_porokhovshchikova` · um-vpetr `vysoko_petrovskiy_monastyr` · um-rozhd `rozhdestvenskiy_monastyr` · um-sreten `sretenskiy-monastyr` · um-zach `zachatevskiy_monastyr` · um-marfo `marfo-mariinskaya-obitel` · um-klim `khram-sv-klimenta` · um-vozn `tserkov-bolshoe-voznesenie` · um-skorb `tserkov_ikony_vsekh_skorbyashchikh_radost` · um-putink `tserkov_rozhdestva_bogoroditsy_v_putinkakh` · um-bersen `palaty_averkiya_kirillova` · um-bmosk `bolshoy_moskvoretskiy_most` · um-bkam `bolshoy_kamennyy_most`

Monuments, same site under `/monuments/`: `pamyatnik_yuriyu_dolgorukomu`, `pamyatnik_a_s_pushkinu`, `pamyatnik-n-v-gogolyu`.
