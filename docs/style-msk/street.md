# Moscow: the street

Delta to `docs/style/street.md` (the Petersburg bible, "SPb §n" below). Subject by subject: **STAYS** (use the
Petersburg rule and code as they are), **CHANGES** (same subject, other numbers or look), **NEW** (no counterpart).
What is not mentioned stays. Moving things, light and sound are in `life.md`.

Marks: **[S:key]** source opened, §15 · **[D]** counted in the OSM extract of 23 Dec 2026 · **[V:key]** measured or seen
on a photograph, §15 · **[C]** computed · **[N]** general knowledge or a standard quoted from memory, not checked ·
**[E]** estimate, may be tuned until the picture is right · **[E−]** doubtful, check before building.
Metres. Zones: **S** inside the Garden Ring, **T** Garden Ring to Third Ring, **M** Third Ring to MKAD.

## 1. What makes the street look like Moscow

The first ten are the ones a visitor would name. Each replaces a Petersburg invariant that is false here.

1. **Blue plates with white letters, not black arched ones.** In the centre a figured blue plate with a belly at the
   bottom and a round number disc above it (§3). [V:PYA][V:TVY]
2. **A red letter М** at every metro entrance, with lit rings in the line colours under it. Petersburg's is blue. [S:M-SIGN]
3. **Clean sky.** Ordinary trolleybuses are gone, cables were put underground in "My Street" [S:MS1]. Wires exist only
   over tram tracks, and not even there on проспект Академика Сахарова [S:TRAM]. No lamps on cables across streets,
   no roof-to-roof webs inside S.
4. **Wide, new, stone pavements**: large granite or concrete slabs, wide granite kerbs, a technical strip with lamps,
   posts and trees along the kerb [S:MS1]. Paved footways S 333 km against 181 km asphalt; in T it turns to
   410 against 731, in M to 1 520 against 5 035 [D].
5. **Lamps on posts everywhere.** Black "bell" lamps on hooped arms in the old streets, grey tapered masts with flat
   LED heads on the main roads [V:PYA][V:SAKH].
6. **Bright.** Over 1.3 million light sources, about 2 300 floodlit buildings [S:L1][S:L2]; every shop sign must be
   lit [S:902].
7. **Scale of the roads.** The Garden Ring and the radial avenues are far wider than Nevsky: 12.5 km of road in S is
   tagged with 5–6 lanes [D]. They are crossed by underpasses, not zebras.
8. **The boulevard ring**: a tree-lined garden in the middle of the street with a one-way road on each side.
9. **Barriers and fences**: 1 408 lift gates and 4 109 gates inside S alone [D]. Yards are closed; arches have a barrier.
10. **The river is wide, low between high walls, and has no iron railing**: granite parapets. One canal only.
11. **Hills.** The SPb invariant "the street is flat" is false: the Kremlin hill, the slopes to the Neglinnaya and
    Yauza valleys, Воробьёвы горы. Decided: relief is built (`../design/relief.md`); lamps, kerbs, stairs and walls stand on
    `ground.heightAt`, never on a constant.
12. **Mixed house heights**: a 2-storey mansion beside an 8-storey Stalin block. Plates, signs and lamps must take their
    height from the house, not from a constant cornice line.

**Must NOT appear in Moscow** (street side): navy/black arched plates and the Leningrad lantern; flood marks; the
Nevsky 14 inscription; blue М; cast-iron canal railings between granite posts; Neva sphinxes and landings with lions;
rostral torches; opal-globe Nevsky lamps; cable lamps; trolleybus wires; hanging petunia baskets on every post; granite
guard bollards at every arch; steps down to semi-basement shops as a mass feature; the words парадная, поребрик, шаверма, булка,
сосули (Moscow: подъезд, бордюр, шаурма, батон/белый хлеб, сосульки).

## 2. Street tiers and density

**STAYS**: the method of SPb §2 and the tiers C, D, P, E. **CHANGES**: A and B are wider. **NEW**: tiers R, V, W.

| tier | test (first match wins) | facade to facade | cross-section from one wall |
|---|---|---|---|
| **W** expressway | `trunk`, Третье транспортное кольцо, МКАД, limit ≥ 80 | — | lanes 3.75, central barrier, noise screens, no kerb parking, no zebra |
| **R** ring / radial | name in: Садовое кольцо (all `Садовая-…`, `… Вал`, бульвары of the ring, Земляной Вал), Новый Арбат, Ленинский, Кутузовский, Ленинградский, Комсомольский проспекты, проспект Мира, Волгоградский, Рязанский, шоссе Энтузиастов | 55–80 [E] | pavement 5–9 · strip 1–1.5 · bus lane 3.5 · 3–5 lanes 3.25 · double line or reserve · mirror |
| **A** parade | Тверская, 1-я Тверская-Ямская, Моховая, Охотный Ряд, Театральный проезд, Воздвиженка, Б. Лубянка, Лубянская пл., Знаменка, Волхонка | 35–60 [E] | pavement 6–12 · strip 1.0 · bus lane 3.5 · 2–4 lanes 3.25 |
| **V** boulevard | the ten boulevards (§11.3), Цветной бульвар | 45–80 [E] | pavement 3 · 2 lanes one-way · fence · garden 20–45 · fence · 2 lanes · pavement 3 |
| **P** pedestrian | `highway=pedestrian` | 12–25 | wall-to-wall slabs, §9 |
| **B** main | `primary`, `secondary` not above | 20–35 | pavement 3–5 · parking or cycle lane 2 · 2–3 lanes · mirror |
| **C** ordinary lane (переулок) | `tertiary`, `residential`, `unclassified` in S/T | 12–18 | pavement 2–3.5 · 1 lane 3.5 one-way · parking on **one** side 2.2 · pavement 2–3.5 |
| **D** yard | `service`, courtyards | — | asphalt with a real concrete kerb, lawn, parking, playground |
| **E** district | the rest beyond T | 40–90 | pavement 2.5 behind a 4–8 m lawn with trees · 2–3 lanes · mirror |

Measured lengths [D], km: roads in S by lane count 1: 57.7 · 2: 105.9 · 3: 28.4 · 4: 21.4 · 5: 10.6 · 6: 1.9.
Pedestrian streets S 7.4, T 2.7, M 70. Service roads and yards S 381, T 988, M 8 808. Pavements S 333, T 557, M 2 291.
Lane width 3.25, with public transport 3.5; pavement at least 2 [S:MS1][S:MS2].

Density per 100 m of one side; only rows that differ from SPb §2.2 [E, checked against D where a total exists]:

| item | R | A | V | P | B | C | D | E |
|---|---|---|---|---|---|---|---|---|
| lamps | 3.3 | 3.5 | 4 (two rows, garden) | 5 | 3.3 | 3.3 | 2 | 3 |
| cable lamps, roof cables | 0 | 0 | 0 | 0 | 0 | 0 | 0 in S, 1 in M | 0 |
| overhead span wires | tram streets only | | | | | | | |
| street trees | 6 | 5 | 20 | 1 | 2 | 0.7 | 6 | 14 |
| benches | 0.6 | 2 | 5 | 4 | 0.5 | 0.3 | 1.5 | 0.7 |
| litter bins | 2.5 | 3.5 | 4 | 4 | 2 | 1.5 | 1 | 1 |
| parking posts/bollards along the kerb | 0 | 8 | 0 | 6 (at ends) | 8 | 12 | 0 | 0 |
| navigation stelae and guideposts | 0.4 | 0.6 | 0.4 | 0.8 | 0.3 | 0.15 | 0 | 0.05 |
| pedestrian guard rail, m | 40 | 10 | 100 (low garden fence) | 0 | 10 | 0 | 15 (lawn fence) | 25 |
| kerb parking, % | 0 | 0–15 | 40 | 0 | 40 | 80 one side | 60 | 60 |
| barrier or gate at an arch or yard drive | — | per arch 0.8 | 0.8 | 0.8 | 0.8 | 0.7 | — | 0.3 |
| semi-basement stairs | 0 | 0 | 0.1 | 0.2 | 0.2 | 0.4 | 0 | 0 |

Mapped counts to use first, S / T / M [D]: lamps 1 525 / 898 / 8 249 · trees 5 835 / 6 595 / 24 653 · tree rows km 3.6 /
18 / 210 · benches 1 766 / 2 682 / 17 504 · bins 495 / 972 / 7 729 · bus stops 258 / 874 / 7 990 · tram stops 26 / 231 /
625 · metro entrances 103 / 142 / 879 · signals 305 / 812 / 3 688 · crossings 2 019 / 4 374 / 21 093 · bollards 181 / 251 /
660 · lift gates 1 408 / 2 881 / 6 183 · gates 4 109 / 4 914 / 17 215 · plaques 686 / 347 / 429 · kiosks (nodes+areas) 51 /
124 / 667 · fountains 62 / 55 / 268 · clocks 39 / 72 / 147 · guideposts 349 / 250 / 929 · map boards 312 / 194 / 547 ·
ad columns 37 / 46 / – · poster boxes 38 / – / – · billboards 11 / 28 / 247 · toilets 98 / 167 / 931 · chargers 54 / 77 / 159 ·
bicycle parking 554 / 453 / 1 757 · statues S 100, busts S 48 · flagpoles 57 / 26 / 184 · speed cameras 17 / 84 / 630.
**Mapped lamps cover only about 15 % of what the streets of S need** [C]: synthesise as in Petersburg.

## 3. Address plates — CHANGES completely

One city standard since 2014, white on blue; more than 126 000 signs in place [S:P1]. Four families: магистральный,
квартальный, квартальный эконом, квартальный пешеходный, each for street and for number [S:P2]. In the centre and on
walking streets a figured plate in the "Старомосковский" serif, elsewhere a simple one; for blocks set back from
the street a vertical combined plate with a big number; street and number may share one plate [S:P3]. Older lit boxes survive.

| id | look | size | where, share |
|---|---|---|---|
| **MA** old-Moscow pair | street plate: blue `#2C66B8` sunlit `#3F75CF`, white edge line 0.02 inside the rim; rectangle whose lower edge drops in a **belly** at the middle; name in capitals of a sharp wedge-serif, one line; under it, in the belly, `УЛИЦА` / `ПЕРЕУЛОК` at 0.7 of the letter height. Above, centred and touching: a **round disc** with a white ring and the number in the same serif. Both are boxes 0.10 deep, sides dark navy, lit from inside | body 0.27 high, 0.37 with the belly; width = 0.36 + 0.06 × letters (ПЯТНИЦКАЯ 0.90, 1-Я ТВЕРСКАЯ-ЯМСКАЯ 1.50); disc 0.45; on long names an oval 0.55 × 0.38 [V:PYA][V:TVY, scaled from a 0.9 m road sign, ±15 %] | all pre-1956 houses in S, and P/A/V streets: 85 % in S, 25 % in T |
| **MB** modern bar | flat rectangle, same blue, no edge line, white sans-serif: name large, type of street small under it, Latin under that inside S; a separate square with the number to the right, arrow triangles for the numbering direction | street 0.30 high, width 0.40 + 0.065 × letters; number 0.30 × 0.30, avenues ×1.4 [E] | T 60 %, M 45 % |
| **MC** block plate | vertical blue panel, number on top in digits 0.45 high, street name in two lines below | 0.70 × 1.05 [E] | gable ends of panel blocks, 1 per gable, 30 % of M |
| **MD** old light box | **cream** street box `#E8E2C8` with navy letters, thin navy frame, small triangles; beside it a **navy** square with a white numeral; navy case | 1.50 × 0.42 + 0.42 × 0.42 × 0.12 [V:BER, E for size] | T 15 %, M 25 % |

- Corner house: fractional number `28/34` [S:P2]. Building parts: `стр. 2`, `корп. 1`, `с3` are very common here: print them
  small to the right of the number (from `addr:housenumber`). Petersburg's `лит. А` never appears.
- **Night**: all are lit from inside by LEDs [S:P4]: emissive white letters, 4 000 K, on with the street lamps; 5 % dead [E].
- **Where**: as SPb §3.5, bottom at 2.8–3.5; on the first pier from the corner on each street. In MA the disc sits **above**
  the street plate, never side by side.
- **Street signs on posts** ("городские указатели"): over 11 500 [S:P4]; blue finger boards 0.20 × 1.2 on lamp posts and
  own posts with pictogram, name and walking minutes, a red М for the metro; since 2020 some carry a QR code [S:P4].
- **NEW navigation stela**: pale green-white slab `#DDE8DF`, rounded corners, 0.65 × 2.2 × 0.12 on a black foot
  0.25 high; walking man and street name on top, arrows, map with 5-minute circles, overview disc below [V:SAKH].
- Historic: a few white Soviet enamel plates and hooded lamps with a lit number (1950s) remain [S:P4]: 1 % in S.

## 4. Shop signs

**STAYS**: separate letters on the wall in the band over the ground floor; generated from `Poi` first; SPb §4.2 pipeline.
**CHANGES**, rules of 902-ПП, ed. 17.03.2026 [S:902]:

| rule | Moscow | SPb |
|---|---|---|
| band | one horizontal axis; at or below the slab between floors 1 and 2; if there is a frieze, only on the frieze | below 1st-floor sills |
| height | ≤ 0.50, letters without backing: body ≤ 0.50, capitals ≤ 0.75 | ≤ 0.62, letters 0.55 |
| length | ≤ 70 % of the tenant's front and ≤ 15 | |
| projection | ≤ 0.20; semi-basement ≤ 0.10 and ≥ 0.60 above ground | |
| frieze sign | backing = full frieze height, letters ≤ 70 % of it | |
| bracket sign | one per tenant, ≥ 10 apart, bottom ≥ 2.50, reach ≤ 1.0, ≤ 1.0 high; on listed or pre-1952 houses ≤ 0.50 high; thickness 0.20 | |
| window sign | ≤ 0.40 high, 0.15–1.0 behind the glass | |
| roof letters | allowed, separate letters only: ≤ 1.8 (1–3 floors), 3 (4–7), 4 (8–12), 5 (13–17), 6 (18+) | "never on the roof" |
| awning text | ≤ 0.20 high | |
| **light** | **obligatory**, internal, steady, on by the street-lighting schedule | optional |
| door plate | ≤ 0.60 × 0.40; menu ≤ 0.80 × 0.60 | |

- Roof letters: 1 per 40 buildings in M and on R avenues, none in S except mapped or landmark ones [E].
- Named streets have own schemes ("архитектурно-художественная концепция") [S:902]; use one letter colour (white) and one
  axis per house on Тверская, Арбат, Никольская, Кузнецкий Мост, Столешников [E].
- Since 1 March 2026 the Russian-language law applies [S:902]: 90 % of generated signs in Russian letters.
- Empty shops: 4.9 % on main streets, Столешников 24.7 % at the end of 2025 [S:RBC-V]: dark window, white film, "АРЕНДА".

**What the signs say** — counts from OSM, S+T / M [D]. Banks 592 / 1 065, cafes 2 152 / 2 569, fast food 1 068 / 2 602,
restaurants 1 350 / 1 035, bars 581 / 232, pharmacies 637 / 3 254, beauty 1 412 / 1 822, convenience 588 / 2 806, alcohol 354 /
1 655, florists 531 / 1 098, clothes 1 047 / 1 572. Take weights in this order for generated names:

- кофе: Surf Coffee, Cofix, Prime, Кулинарная лавка братьев Караваевых, Шоколадница, Дринкит, Даблби, Брусника, SeDelice, Stars Coffee, CofeFest
- еда: One Price Coffee, Правда Кофе, Милти, Rostic's, Бургер Кинг, Вкусно — и точка, Теремок, Додо Пицца, Крошка Картошка, Стардогс, Шаурма
- рестораны: Кофемания, Вареничная №1, The Бык, Тануки, Brasserie Lambic, Хинкальная, IL Патио, Корчма, Сыроварня, Хачапури и вино, Чайхона №1, Якитория
- бары: Настоишная, Моряк и чайка, Right Hops, Harat's, Практика, Евгенич · аптеки: 36,6, Горздрав, Ригла, Столички, Неофарм, Планета здоровья
- продукты: ВкусВилл (644 in all), Азбука daily, Магнолия, У Палыча, МясновЪ, Авокадо, Фасоль, Продукты, Магнит, Пятёрочка
- алкоголь: Винлаб, Красное&Белое, Ароматный мир, SimpleWine · пекарни: Буханка, SeDelice, Хлебница, Монастырская выпечка, Франсуа
- банки: Сбербанк, ВТБ, Альфа-Банк, Почта Банк, Газпромбанк, Россельхозбанк · книги: Читай-город, Республика, Библио-Глобус, Москва
- сладости: Алёнка, Конфаэль, Добрынинский, Народный кондитер · цветы: Цветочный склад, Цветочная база, Мосцветторг, Простоцветы
- одежда: Bosco, Henderson, Lime, Familia, Gloria Jeans, O'Stin, Смешные цены · косметика: Л'Этуаль, Подружка, Yves Rocher, Золотое яблоко, Рив Гош

Use generic invented look-alikes where the Petersburg system already does so; the list says which trades and words are typical.
Awnings, display windows: **STAYS**. Semi-basement steps: only where data or an old low house says so.

## 5. Plaques and things on walls

- Memorial plaques: **STAYS** in look (granite, bronze, marble, SPb §5.1). 1 462 mapped, 686 of them in S [D]: place the
  mapped ones; synthesise none in S. NEW: "Последний адрес" steel cards 0.11 × 0.19 [N], 1 per 60 old houses [E].
- Heritage plates: city form, brown-bronze plate 0.60 × 0.40 "Объект культурного наследия … Охраняется государством" [N][E for size].
- Wartime inscription, flood marks, pre-revolution fire plates of SPb: **remove**.
- **NEW** plaques of the "Узнай Москву" type with a QR code beside the door on houses of S, 0.20 × 0.30 [N][E].
- Flag brackets: **STAYS**; flags on 1 May, 9 May, 12 June, first weekend of September, 4 November: Russian tricolour plus the
  **red Moscow flag with St George**.
- Gas pipes on facades: rare in S (0.1 of the SPb rate) [E]. Air-conditioner boxes: hidden behind baskets on fronts in S, frequent in yards and in M [E].
- Word on the ice tape: **СОСУЛЬКИ / ОПАСНАЯ ЗОНА**.

## 6. Lamps and wires — CHANGES completely

| id | name | build | where |
|---|---|---|---|
| **ML1** old-street bell | black `#1B1C1E` post on a turned cast base 1.8 high (0.45 wide, ribbed), shaft 0.14, collars at 3.4 and 5.0, spike on top; overall 7.2. **Two hooped arms at different heights on opposite sides**: road arm, lamp at 5.8, reach 1.0; pavement arm, lamp at 4.3, reach 0.9. Head: black bell 0.65 across with a white glass bowl | [V:PYA], ±10 % | C, P, A lanes of S rebuilt in "My Street": Пятницкая and its like; default for C and B in S |
| **ML2** lantern post | black post 4.5, one or two four-sided lanterns with a pyramid cap 0.42 × 0.75 | [V:POK] | Покровка, Маросейка, lanes of Китай-город, church yards |
| **ML3** wall lantern | the same lantern hanging from or standing on a scrolled iron bracket 0.9, at 4.2 | [V:MOKH] | houses on A streets with narrow pavements, 25 % of C in S |
| **ML4** boulevard lamp | black cast post 4.5, one or two upright opal globes or lanterns | [E−], measure | V gardens, Александровский сад, старые парки |
| **ML5** grey city mast | tapered grey `#5F6468` steel pole on a cast skirt 0.9 high (Moscow detail: ribbed socle even on modern poles), 9–11; one or two up-curved arms 1.5–2.5 with a flat LED head 0.7 × 0.3, and a **low arm for the pavement** at 5 on the back | [V:SAKH] | R, B, A roads, squares; Garden Ring both sides 30–33 apart |
| **ML6** embankment | granite pier or cast candelabrum on the parapet axis | [E−] | Кремлёвская, Софийская, Москворецкая, Фрунзенская наб. |
| **ML7** Stalin candelabrum | cast column 7–9 with 3–5 opal globes or lanterns, moulded base | [N] | Тверская's upper part, Кутузовский, Ленинский, ВДНХ, МГУ, Лужники |
| **ML8** highway mast | galvanised 12–16, two heads; Third Ring and MKAD | [E] | W |
| **ML9** yard and district | straight steel mast 4.5–8, one LED head; path lamps 4–4.5 | OSM heights: 4.5 m ×1 624, 5 ×344, 8 ×187, 10 ×118; straight 1 815, bent 784 [D] | D, E, parks |
| **ML10** Zaryadye mast | tall leaning bundle masts and mushroom lights | landmark agent | Зарядье |

- **STAYS**: spacing logic, splat light, sources API, switch at sun −2°. **CHANGES**: `L1`–`L10`, `L13`, `L14` must never be drawn in Moscow.
- Light: warm 2 700–3 000 K in S and on ML1–ML4, neutral 4 000 K on ML5, ML8, ML9 [E]; no orange sodium in S, 10 % in M yards [E].
  Illuminance on A and P about 1.5 × the Petersburg value [E]: this city is brighter.
- **Tram overhead**: contact wire 5.2–6.0 high, 550 V [S:TRAM]; one wire per track, on grey poles between or beside the tracks 30–35
  apart. None on проспект Сахарова (Площадь трёх вокзалов – Чистые пруды) and Трифоновская: trams run on battery [S:TRAM].
- Trolleybus: only the museum line Т (Комсомольская пл. – Елоховская пл.) is mapped [D]; twin wires there and nowhere else [E−: check it runs].

## 7. Embankments — CHANGES

- One river 200–250 wide in M, 90–130 in the centre [E], 7.4 km in S, 11.2 in T, 59.9 in M; Водоотводный канал 4.1 km, 30–50 wide;
  Яуза 21 km, 20–30 wide in stone banks [D for lengths, E for widths].
- **Profile (all three)**: vertical or slightly battered granite wall, **solid granite parapet** 1.0 high × 0.45 thick with pedestals every 20–40 m; Soviet 1930s
  grey-pink granite in big smooth blocks. No iron, except simple bars on parts of the Yauza and the canal [E−].
- Water stands **about 4 below the pavement** on the main river (SPb 2.45) [E: pool of the Перерва weir about 120 m, embankment roads 124–125 m, N]. **The relief document wins:** the water stands at `-drop(x, z)`, 5–8 m under the embankment by the terrain data; no constant `waterLevel` for Moscow;
  the river does not flood and has no tide or surge: no flood marks, no level animation.
- Landings: broad granite stairs parallel to the wall, two flights to a platform 0.6 above the water [N]; **floating piers** for the
  electric boats: grey pontoon with a glass pavilion, white-blue stela, gangway; 23 of them [S:RIV1]. Positions E,N of mapped piers [D]:
  Новоспасский 2046 −2629 · Китай-город/Устьинский 915 −587 · Красный Октябрь −630 −977 · Крымский мост −1554 −2386 · Radisson −1450 −2563 ·
  Нескучный сад −1857 −3469 · Воробьёвы горы −4635 −4698 · Южный речной вокзал 3510 −7178 · Коломенское 3500 −9386 · Марьино 6536 −12484 · Братеево 8358 −12557 · Захарково −10135 10589.
- Walking embankments without cars: Крымская наб. (0.88 km, wave paving, dry fountains), Якиманская (0.31), Парк Горького, Воробьёвская [D].

## 8. Bridges — CHANGES

- **No drawbridge, no lions-and-griffins footbridges.** Types: (a) 1930s one- or three-span steel arch or beam bridges with granite towers and 30–43 wide decks (Большой Каменный, Большой Москворецкий, Крымский
  — suspension with chains, Краснохолмский, Устьинский, Новоспасский); (b) concrete road bridges of the rings; (c) metro bridges (Лужнецкий with the station inside, Смоленский); (d) footbridges with glass or steel parapets (Патриарший, Богдана Хмельницкого, Андреевский, Багратион, Парящий at Зарядье, Репинский 2026 with a light line in the handrail [S:L2]); (e) small canal bridges.
- Railing: cast panels between granite pedestals on the 1930s bridges; steel bars elsewhere. SPb §8.1–8.2 shared parts stay for abutments and joints.
- Clearance over water 8.6 at least on the river [N]: boats never wait.
- Named models belong to the landmark documents.

## 9. The ground

| subject | verdict |
|---|---|
| asphalt | **CHANGES**: darker and smoother `#4A4B4D`; renewed every 3–5 years [E]: patch density 0.3 × SPb, almost no holes in S |
| markings | **STAYS** in geometry (same national standard). **CHANGES**: zebras are **white and yellow** in alternate bars [V:PYA]; **yellow kerb line** 0.10 wide where stopping is forbidden, along most kerbs of S [V:PYA]; yellow "waffle" boxes at junctions [V:MOKH]; bus lane letter **А** on 16.3 km in S, 66 in T, 504 in M [D]; blue-edged paid-parking bays with the wheelchair sign every 10th |
| kerbs | **CHANGES**: word **бордюр**. In rebuilt S: grey granite, **wide top 0.20–0.30**, low face 0.10–0.12 [V:PYA, MOKH; ±]; concrete 0.15 × 0.30 in D, E, M. Raised crossings: carriageway lifted to pavement level at side streets [S:MS1] |
| technical strip | **NEW**: 0.30–0.60 (up to 1.2 with trees) along the kerb in small setts 0.10 × 0.10, holding lamps, posts, signs, trees [S:MS1] |
| slabs | **CHANGES**: S-A, V, R: granite slabs 0.60 × 0.30 and 0.80 × 0.40 (0.08 thick) in running bond, light grey `#ABA095` with 20 % darker; S-C, S-B: square concrete-granite slabs 0.40–0.50 in two greys as a loose checker `#AA9B94` / `#96897F` [V:PYA for the pattern and colour, E for sizes]. "Large format" since 2015 is three times as long and twice as wide as the old standard [S:M24-L]; concrete on Тверская gave way to granite in 2016 [S:M24-T] |
| setts | Красная площадь: black-grey basalt setts 0.10 × 0.20 in arcs/rows [N]; Никольская, Третьяковский проезд, Воскресенские Ворота keep old setts [S:MS1]; 0.8 km of sett carriageway in S [D] |
| asphalt pavements | S-C 20 %, T 60 %, M 75 % [D: footway surfaces] |
| Palace Square | **not applicable**; Red Square, Манежная, Театральная, Болотная are landmark subjects |
| manholes | **STAYS**; letters МВ, ГТС, ТС, МГТС, К, В [N]; 25 % carry "МОСВОДОКАНАЛ" [E] |
| tram rails | **STAYS** (gauge 1 524 [S:TRAM]). S 11.9 km, T 93.9, M 302.5 of track [D]; 60 % on a fenced own bed with grass or concrete in M |
| yards, arches | **CHANGES**: not the Petersburg well. Low wing, 1–3 trees, lawn with a 0.4 fence, coloured rubber playground, granite kerb, rubbish shed; arch with a lift gate |
| winter, wet | **CHANGES**: more snow (life.md §9), carriageway black and wet from reagent all winter with **white salt traces**, brown slush 0.05 at kerbs, pavements cleared to the slab; snow heaps 0.6–1.2 in yards and M lawns until late March |

Shares by zone for synthesised pavement: S slab 75 / asphalt 20 / setts 5 · T 38 / 60 / 2 · M 24 / 75 / 1.

## 10. Street furniture

| subject | verdict and numbers |
|---|---|
| benches | **CHANGES**: `MBN1` "My Street" bench: granite or dark-steel ends, wooden slats, back, 2.0 long, seat 0.45 [E]; `MBN2` backless granite block with timber top 2.0–3.0; `MBN3` round tree seat ⌀ 2.4 on P; `MBN4` cast-iron with a scrolled side in boulevards; `MBN5` swing benches on Триумфальная площадь [N] |
| bins | `MU1` black vertical-slat steel drum ⌀ 0.45 × 0.95 on Пятницкая and in S [V:PYA]; `MU2` box 0.45 × 0.45 × 0.95 with **brown wooden slats** and open steel top [V:SAKH]; M: grey steel tilt bin, and in yards blue (recyclable) + grey (mixed) containers in a shed [N] |
| bollards | `MK1` parking post: black or grey steel ⌀ 0.09 × 0.80, every 1.5–2.0 along the kerb of C and at crossings [E]; `MK2` granite sphere ⌀ 0.5 or cylinder at P entrances; `MK3` rising steel posts at P entrances. Guard stones at arches: only on palaces |
| barriers | **NEW**: red-white lift gate, arm 3–4, orange or grey cabinet, orange hoop guards on a white concrete foot [V:SAKH, MYA]; use the 1 408 mapped in S |
| stops | **CHANGES**: 213 of 258 stops in S have a shelter, 73 % in T, 74 % in M [D]. Shelter 4.2 × 1.6 × 2.5: dark grey frame, glass back and one side, flat roof with lit edge, backlit poster 1.2 × 1.8 at one end [V:SAKH for the poster end, E for sizes], bench 1.8, electronic board, ticket machine at 77 places in S [D]. Pole sign: blue square with bus or tram, route list with М/Т/С/е/н prefixes. A row of guard posts to the road [S:MS1] |
| metro | see 10.1 |
| kiosks | **CHANGES**: few. 51 in S, 124 T, 667 M [D]. City type: dark-grey or graphite box 2.5 × 2.0 × 2.7 with big glass and a lit sign; `Пресса`, `Айсберри` / `Мороженое` (white-blue), `Стардогс`, `Проездные билеты`, `Цветы`. No walls of kiosks at the metro |
| advertising | **CHANGES**: no billboards in S except 11 mapped; ad columns 37, poster boxes 38 [D]; big media facades on Новый Арбат and construction-net prints |
| signals | **STAYS**; heads on grey poles, long **mast arms** 5–8 over the road on R and A [V:MYA]; countdown on 80 %; black or grey housings; pedestrian sound; crossings by zebra 1 419, by signal 526 in S [D] |
| road signs | **STAYS** (national). **CHANGES**: small format 0.60; pedestrian crossing signs carry a **fluorescent yellow-green frame** 0.90 [V:PYA]; no-stopping sign with the tow-truck plate is the commonest sign of S [V:PYA, MYA, SAKH]; limits **50 on 80 km of main streets, 30 on 113 km of side streets in S** [D]; paid-parking plate with a zone number; speed cameras as white boxes on masts 17 / 84 / 630 [D] |
| guard rails | **CHANGES**: grey steel bars 1.1 on R at underpasses; low black lawn fence 0.4–0.6 in V and D; 4.9 km of bridle path fences in Битца and the like ignored |
| planters | **CHANGES**: rectangular granite or Corten boxes 1.2 × 0.6 × 0.6, round pots ⌀ 1.0 with clipped pine or lime on A and P; flower beds of tulips in May, petunias and grasses June–October. Hanging baskets rare |
| bikes, scooters | 554 bicycle racks in S (steel П hoops) [D]; lanes 23 km in S, 15 T, 292 M [D]: Б. Ордынка 1.8, Мясницкая 1.4, Цветной 1.2, Петровка 1.2; Лесная 2.2, Старая Басманная 1.5: 1.5–2.0 wide, white line and bike sign, green paint only at crossings [E]. Scooter parking: white frame 1.5 × 6 on the pavement or road with a sign, 51 / 76 mapped; season in life.md §3.3 |
| terraces | **CHANGES**: more and bigger, from 1 April to 31 October [N]: timber deck 0.15, dark frames, parasols, planters as an edge; 3 per 100 m on P, 2 on A, 1 on C in S. No terrace on Красная площадь except ГУМ's |
| toilets, lockers | grey city toilets 98 in S [D]; parcel lockers 12 / 52 / 335 (white-green or violet) |
| flagpoles, clocks, post | **STAYS**; blue post boxes 32 in S; street clocks 39 |
| drainpipes | **STAYS** in old houses; painted in the wall colour or grey [V:MOKH]; outlets go into a grate more often than onto the slab |
| **NEW** e-bus chargers | sky-blue cabinet 3.0 × 1.0 × 2.0 (faded `#6AAFDB`, new `#0181C5`), light-grey mast 5.0 with a flat hood 2.0 × 1.2 over the parked bus, number in white [V:KIEV]; 2–6 at a terminus such as Киевский вокзал |
| **NEW** charging posts | "Энергия Москвы": slim post 1.6, blue-white, 54 in S [D] |

### 10.1 Metro — CHANGES completely

- **Sign**: red `#D8232A` letter М, flat with straight legs, on a tall grey leg; under it one lit ring per line in the line colour, two at
  interchanges [S:M-SIGN]. Build: leg 3.6, М 0.9 × 0.7, rings ⌀ 0.45 [E]. Night: М and rings emissive. Exits are numbered: "Выход 4" [S:M-SIGN][S:RIV2].
- **Entrance types**: (1) *underpass stair* — most of S: granite parapet 1.0–1.1 around the opening [V:SAKH], two flights 3–4 wide, sometimes a glass canopy; doors are below;
  (2) *pavilion* of the 1930s–50s: domed or columned hall, always a landmark model (Арбатская star, Красные Ворота shell, Кропоткинская arch, Парк культуры, Маяковская in a house…); (3) *built into a house*: wide portal with "МЕТРО" letters; (4) *glass box* of the 2010s–20s with line-coloured edge (БКЛ, Солнцевская, Некрасовская, Троицкая);
  (5) МЦК and МЦД: glass footbridge halls over the tracks, red and white.
- 103 entrances in S, 142 T, 879 M [D]. 51 vestibules are floodlit until 01:00 [S:L2].
- Crowd, doors, voices: life.md.

### 10.2 Underpasses — NEW

Pedestrian subways are normal on R, A and W. Look: stair 2.5–3.5 wide, granite or tile parapet, blue sign with a walking man on steps, inside
white or brown tile, LED strips, no kiosks since 2015 [N]. OSM holds 821 tunnel footways in S, 989 T, 3 498 M (metro passages included) and 247 / 287 / 759 passages through houses [D].
**A walker must be able to cross the Garden Ring**: either real underpass interiors (short straight tube, 3.0 × 2.5) or a "go down here, come up there" step. Without one the ring cuts the city. **Decided in `../design/plan.md`: a straight tube one can walk through, built with the streets of the Garden Ring.**

## 11. Greenery — CHANGES

- 11.1 **Trees stand in the streets**: planted in the technical strip of A and R (lime, maple, pear, apple, oak, elm, rowan [S:MS1][S:MS2]), 6–7 high, trunk guards. The SPb rule "almost no street trees" is false here.
- 11.2 Species in data are mostly untagged; tagged in S: birch 96, lime 95, spruce 18; in M: apple 1 603, then cherry, birch, pear, oak [D]. Mix to synthesise — S: lime 45, maple 20, elm/ash 10, apple/pear 10, birch 5, larch/pine 5, chestnut 5; M yards: maple 20, birch 18, lime 17, poplar 15, ash 10, apple 10, rowan 5, spruce/larch 5 [E]. Poplars shed fluff in the first half of June.
- 11.3 **Boulevard ring — NEW**: Гоголевский, Никитский, Тверской, Страстной, Петровский, Рождественский, Сретенский, Чистопрудный, Покровский, Яузский [N]. Garden 20–45 wide (Страстной the widest) between two one-way roads: low iron fence 0.7, central sand-coloured or slab alley 6–10, benches both sides every 8–10, lamps ML4 every 20, 2–4 rows of old lime and maple 14–18 high, lawns, a monument at the end. Чистые пруды has a pond (rink in winter). Tram А crosses at Чистые пруды and runs along Чистопрудный and Покровский [D].
- 11.4 Formal gardens: no Letny Sad. Александровский сад, Парк Горького, Нескучный, Коломенское, Царицыно, Кусково are landmark subjects. Forest parks (Лосиный Остров, Сокольники, Битца, Измайлово) need a cheap forest layer: 210 km of tree rows and most of M's green are not single trees in the data.
- 11.5 Lawns: rolled turf, cut short, low fence; dandelions in May in M.
- 11.6 Year at 55.8° N against 60° [E]: buds 20 April, full leaf 10 May, lime flowers late June, first yellow 5 September, peak 25 September–10 October, bare by 28 October. Spring is **7–10 days earlier**, autumn about the same.

## 12. Palette

STAYS: sky, brick, stucco method. CHANGES: plates blue `#2C66B8`; bus blue `#0181C5`; М red `#D8232A`; slabs warm light grey `#ABA095`; plinths brown-pink granite `#7D6457` [V:PYA]; black street metal `#1B1C1E`; grey road metal `#5F6468`; yellow line `#E3B23A`; fluorescent frame `#E8F000`. Overall contrast a little higher and lighter than Petersburg: more white, cream and pink stucco, dry air, brighter lamps.

## 13. Geometry and instancing

SPb §13 stays. New instanced kinds: MA/MB/MC/MD plates, ML1–ML9, М sign, stela, lift gate, MK1 post (most numerous: about 12 per 100 m of C, S total about 15 000 [C]), wood-slat bin, shelter, e-bus charger, floating pier. Everything behind a `city` catalogue key: **no Moscow item may fall back to a Petersburg one**; the fallback is "draw nothing".

## 14. Mistakes to avoid

Granite canal look on the Moskva · black arched plates on Тверская · a blue М · trolleybus wires on the Garden Ring · empty kerbs without posts, slabs without the technical strip · orange night · zebra across the Garden Ring · every house at one cornice height · Petersburg words on signs · signs unlit at night · `лит. А` in addresses.

## 15. Sources

Read December 2026. OSM data © OpenStreetMap contributors, **ODbL**: may be shipped with attribution; everything else is used for facts only, no text or picture may be shipped.

- S:902 [Moscow rules for signs, 902-ПП, ed. 17.03.2026](https://www.mos.ru/upload/content/files/1cee59bc44931e3d8900a26440b8feeb/902-PP%28sizmot17032026%29.pdf)
- S:P1 [mos.ru 178128073](https://www.mos.ru/news/item/178128073/) · S:P2 [mos.ru 12768073](https://www.mos.ru/news/item/12768073/) · S:P3 [sostav.ru, plates by the Lebedev studio](https://www.sostav.ru/publication/studiya-lebedeva-uluchshila-navigatsiyu-moskvy-9278.html) · S:P4 [mos.ru 113275073](https://www.mos.ru/news/item/113275073/) · also [m24.ru 58517](https://www.m24.ru/articles/58517), [mos.ru 85059073](https://www.mos.ru/news/item/85059073/)
- S:M-SIGN [mos.ru 13748073](https://www.mos.ru/news/item/13748073) · S:TRAM [ru.wikipedia, Московский трамвай](https://ru.wikipedia.org/wiki/Московский_трамвай)
- S:MS1 [mos.ru 11671073, pavements of "My Street"](https://www.mos.ru/news/item/11671073) · S:MS2 [mos.ru 9051073](https://www.mos.ru/news/item/9051073), [m24.ru 102533](https://www.m24.ru/articles/102533) · S:M24-T [m24.ru 101745](https://www.m24.ru/articles/101745) · S:M24-L m24.ru note on large slabs, 2015 (search extract, not reopened)
- S:L1 [m24.ru 973422](https://www.m24.ru/news/08122026/973422) · S:L2 [vedomosti.ru, winter lighting](https://www.vedomosti.ru/gorod/ourcity/articles/zimnii-rezhim), [mos.ru 161011073](https://www.mos.ru/news/item/161011073/), [mos.ru 169090073](https://www.mos.ru/news/item/169090073/)
- S:RIV1 [msk1.ru 76252790](https://msk1.ru/text/transport/2026/02/06/76252790/) · S:RIV2 [mos.ru river project](https://www.mos.ru/city/projects/reka/) · S:RBC-V realty.rbc.ru, vacancy 2025 (search extract)
- Photographs, Wikimedia Commons, looked at only: V:PYA "Moscow, Pyatnitskaya 9..23, VW Polo sedan taxi, 2024-08-06" · V:TVY "1st-Tverskaya-Yamskaya-Moscow" · V:BER "Address plate of Beregovaya ulitsa, 3 in Moscow" · V:SAKH "Moscow tram 30641 2025-09 Academician Sakharov Avenue 71-911 98" · V:MYA "Moscow Myasnitskaya Street 12 2025-09 116" · V:MOKH "Moscow, Mokhovaya Street July 2024 03" · V:POK "Moscow, Pokrovka 14,12, electric bus, May 2021 03" · V:KIEV "Moscow, Kievsky Terminal square, bus station, Sept 2026 01"

### Not found
Official sizes of the plates, granite slabs, kerbs, lamps, benches and shelters (the Moscow street-standard albums were not found; one album by that name proved to be of another region) · which lamp model stands on which street, boulevard and embankment lamps · parapet and water level by section · whether the museum trolleybus line runs · a photograph of the current MB plate, of the М pylon and of a shelter from near. **First job of the street builder: 15–20 photographs for ML4, ML6, MB, the М pylon, shelter and MBN1–2.**
