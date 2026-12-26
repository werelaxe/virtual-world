# Moscow — landmarks outside the Garden Ring: north, north-west and east

Dossiers for the model builders. Sector: azimuth from the city origin (55.7539, 37.6208) 300° through 0° to 130°, from the
outer side of the Garden Ring to the MKAD; Zhivopisny bridge, Novospassky and Krutitsy lie a little outside these azimuths
but were given to this file. South and west: `landmarks-south-west.md`. Centre: `landmarks-centre.md` (it owns the high-rise of Красные Ворота and all inside the Garden Ring).
Kremlin: `landmarks-kremlin.md`.

The owner's rule for this belt: only important things need be drawn between the TTK and the MKAD, **but every famous place
must be well drawn, even far from the centre**. So this file is ordered by what people know, not by distance.

**Contents.** §0 how to read, master table, skyline · §1 Останкино · §2 ВДНХ and its gate · §3 Комсомольская площадь and
Красные Ворота · §4 Басманная and Лефортово · §5 monasteries of the south-east · §6 Измайлово · §7 Кусково (and Кузьминки)
· §8 Сокольники, Преображенка, Ростокино · §9 from Цветной to Рижская and Савёловская · §10 Ленинградский проспект · §11 the
water and the north-west · §12 other B objects · §13 bridges, MCC and MCD · §14 new towers and chimneys · §15 C table · §16
faults of the OSM data · §17 do not draw · §18 not verified · §19 build order and reuse · §20 sources.

## 0. How to read

**Tiers.** **A** = hand-built: every visitor comes here, or it stands on the skyline. **B** = hand-built, simpler (one to
three materials, little sculpture). **C** = the generic building with the right height, colour and roof is enough.

**Trust marks.** `S` sourced, key in square brackets (list in §20) · `O` tag or part value in the OSM extract (free, ODbL)
· `D` counted or measured by me in the extract (sizes are the bounding box *turned to the building*) · `V` seen or measured
by me on a photograph, ±10 % (photographs named by their pastvu number) · `C` computed · `N` recalled general knowledge,
not opened in a source · `E` estimate, ±15–25 %. **Every hex colour is E.** Archive photographs show the building before the
last restoration: shapes are safe, colours must be checked once on a new picture. Azimuths: 0 = north, 90 = east.

**Position line.** `w` way, `r` relation, `n` node, then centre lat, lon, size length × depth in metres and the azimuth of
the long side. World: `x = (lon − 37.6208) · 62 650`, `z = −(lat − 55.7539) · 111 320`.

**The ground is not flat.** `../design/relief.md` decides it: terrain is built in the foundation wave as a vertex shear, and a landmark
stands on it through `meta.base` / `meta.pad` / `relief: 'follow'`. All heights here stay heights over the building's own ground. Real relief matters here mostly for Крутицы and Андроников (bank of the Yauza and the
Moskva, 10–15 m), Братцево and the river terminal (terraces to the water, 5–8 m). All heights are from the building's own
ground.

**Shared materials** (the same names as in the south-west file). Gilding `#E0B24E`; white stone trim `#ECE6D8`; Moscow red
brick `#9A4B3C`; white lime wash `#EDEAE0`; bronze `#3B3A33`; oxidised copper / green sheet roof `#7FA693` (**never lawn green**:
the raw trial painted palace roofs like grass); dark sheet roof `#5A4A42`; grey sheet roof `#6E7478`; Stalin-era ceramic
tile `#CFC2A6`, its granite plinth `#6B4C45`; ВДНХ plaster white `#EFEBE0`, ВДНХ warm trim `#D9CDB4`; titanium `#A9B0B5`;
stainless steel `#B9BDBE`; tower concrete `#B5B2A8`.

**Squares and forecourts.** The raw trial filled squares with cars. In this file "no cars" means: paving or lawn polygons
with people, lamps, benches and beds, no parking and no lane. It is written wherever it matters.

### 0.1 Master table (A and the main B)

`h` = metres to the very top. x, z = world metres (east, south).

| slug | name on the plate | tier | OSM | lat, lon | x, z | h | § |
|---|---|---|---|---|---|---|---|
| ostankino-tower | Останкинская телевизионная башня | A | r3440930 | 55.81973, 37.61166 | -573, -7328 | 540.1 S | 1.1 |
| ostankino-palace | Останкинский дворец | A | r3415610 | 55.82492, 37.61469 | -383, -7906 | 24 O | 1.2 |
| ostankino-trinity | Церковь Троицы в Останкине | A | r7505329 | 55.82411, 37.61359 | -452, -7816 | ~33 E | 1.3 |
| telecentre | Телецентр «Останкино», АСК-1 | B | r3818407 | 55.82269, 37.60628 | -910, -7658 | 56 O | 1.4 |
| vdnh-arch | Арка главного входа ВДНХ | A | r1391529 | 55.82627, 37.63759 | 1052, -8056 | 32 S | 2.1 |
| vdnh-pavilion-1 | Центральный павильон (№ 1) | A | r12859332 | 55.82870, 37.63367 | 806, -8327 | 97 S | 2.2 |
| fountain-druzhba | Фонтан «Дружба народов» | A | w65575928 | 55.82986, 37.63180 | 689, -8456 | 10.5 E | 2.3 |
| fountain-stone-flower | Фонтан «Каменный цветок» | A | w287609328 | 55.83220, 37.62802 | 452, -8716 | ~6 E | 2.4 |
| fountain-zolotoy-kolos | Фонтан «Золотой колос» | B | w45759185 | 55.83840, 37.61640 | -276, -9407 | 16 S | 2.5 |
| vdnh-kosmos | Павильон «Космос» | A | r6922687 | 55.83564, 37.62094 | 9, -9099 | 68 O, 75 S | 2.6 |
| vostok | Ракета-носитель «Восток» | A | w45757945 | 55.83430, 37.62309 | 143, -8950 | 42.5 O | 2.7 |
| buran | Буран БТС-001 | B | w372500263 | 55.83215, 37.62284 | 128, -8711 | 16.4 N | 2.7 |
| vdnh-pavilion-58 | Павильон № 58 «Украина» («Слово») | A | w28847475 | 55.83277, 37.62706 | 392, -8780 | ~42 E | 2.8 |
| vdnh-pavilions | Павильоны 59, 66, 18, 14, 70, Атом … | B | w28852219 | 55.83322, 37.62799 | 450, -8830 | ~45 E | 2.8 |
| moskvarium | Москвариум | B | r11901212 | 55.83295, 37.61849 | -145, -8800 | 31 O | 2.9 |
| solntse-moskvy | Колесо «Солнце Москвы» | A | w1093600277 | 55.82675, 37.62630 | 345, -8110 | 140 S | 2.10 |
| worker-kolkhoz | «Рабочий и колхозница» | A | n614438912 | 55.82818, 37.64675 | 1626, -8269 | 59 S | 2.11 |
| conquerors-of-space | «Покорителям космоса» | A | n250525422 | 55.82268, 37.63972 | 1185, -7657 | 107 S | 2.12 |
| hotel-kosmos | Гостиница «Космос» | A | r7006911 | 55.82223, 37.64629 | 1597, -7606 | ~90 E | 2.13 |
| leningradskaya | Гостиница «Ленинградская» | A | w130850433 | 55.77403, 37.65144 | 1919, -2241 | 136 S | 3.1 |
| kazansky | Казанский вокзал | A | r1309225 | 55.77351, 37.65635 | 2227, -2183 | 73 S | 3.2 |
| yaroslavsky | Ярославский вокзал | A | r1397947 | 55.77679, 37.65738 | 2292, -2548 | ~31 E | 3.3 |
| leningradsky | Ленинградский вокзал | A | r1736667 | 55.77675, 37.65489 | 2136, -2544 | ~33 E | 3.4 |
| komsomolskaya-metro | Метро «Комсомольская» | A | r5428216 | 55.77647, 37.65612 | 2213, -2512 | 46.5 O | 3.5 |
| yelokhovo | Богоявленский собор в Елохове | A | w52313291 | 55.77259, 37.67467 | 3375, -2081 | 65 S | 4.1 |
| catherine-palace | Екатерининский дворец | A | r454411 | 55.76192, 37.69564 | 4688, -893 | ~20 E | 4.2 |
| lefortovo-palace | Лефортовский дворец | B | r946824 | 55.76791, 37.68546 | 4051, -1560 | ~18 E | 4.3 |
| bauman | МГТУ им. Н. Э. Баумана | B | r64496 | 55.76592, 37.68500 | 4022, -1338 | ~60 E | 4.3 |
| nikita-basmannaya | Храм Никиты Мученика | A- | r2379668 | 55.76569, 37.66188 | 2573, -1312 | ~45 E | 4.3 |
| kursky | Курский вокзал | B | r1395483 | 55.75743, 37.66091 | 2513, -393 | 15 O | 4.3 |
| andronikov | Спасо-Андроников монастырь | A | r7064791 | 55.74907, 37.67078 | 3131, 538 | 25 E, 35 E | 5.1 |
| rogozhskoye | Рогожская слобода | A | w49260766 | 55.73958, 37.70271 | 5131, 1594 | ~80 S | 5.2 |
| novospassky | Новоспасский монастырь | A | r7295268 | 55.73165, 37.65669 | 2248, 2477 | 78 S | 5.3 |
| krutitsy | Крутицкое подворье | A- | r19809008 | 55.72797, 37.65866 | 2372, 2887 | ~30 E | 5.4 |
| pokrovsky | Покровский монастырь | B | r4848258 | 55.73819, 37.67089 | 3138, 1749 | 30 S | 5.5 |
| izmailovo-island | Измайловский остров, Покровский собор | A | w309523737 | 55.79133, 37.76500 | 9033, -4167 | 57 O | 6.1 |
| izmailovo-kremlin | «Кремль в Измайлово» | A | w127605811 | 55.79431, 37.75057 | 8129, -4498 | 46 S | 6.2 |
| izmailovo-hotels | Гостиницы «Измайлово» | B | w39251618 | 55.79178, 37.74856 | 8004, -4217 | ~95 E | 6.3 |
| kuskovo | Усадьба Кусково | A | r9219896 | 55.73529, 37.80762 | 11703, 2072 | ~25 E | 7.1 |
| kuzminki | Усадьба Кузьминки, Конный двор | B | w42277564 | 55.68953, 37.78425 | 10239, 7166 | ~14 E | 7.2 |
| sokolniki-church | Храм Воскресения в Сокольниках | A | w91208490 | 55.79099, 37.67703 | 3523, -4129 | ~48 E | 8.1 |
| rusakov-club | ДК им. Русакова | A- | w45119508 | 55.79129, 37.68733 | 4168, -4162 | ~18 E | 8.3 |
| rostokino-aqueduct | Ростокинский акведук | A | w44925120 | 55.82892, 37.65561 | 2181, -8351 | 15 S | 8.5 |
| army-theatre | Театр Российской армии | A | r5308329 | 55.78279, 37.61380 | -439, -3216 | 90 O | 9.1 |
| mosque | Московская соборная мечеть | A | w128264422 | 55.77900, 37.62699 | 388, -2794 | 78 S | 9.2 |
| olimpiysky | Комплекс «Олимпийский» | B | w23170575 | 55.78103, 37.62641 | 351, -3020 | ~60 E | 9.3 |
| rizhsky | Рижский вокзал | A | r15686538 | 55.79290, 37.63262 | 740, -4341 | ~22 E | 9.4 |
| belorussky | Белорусский вокзал | A | r1440812 | 55.77607, 37.58081 | -2505, -2468 | ~30 V | 9.5 |
| savyolovsky | Савёловский вокзал | B | r1519141 | 55.79441, 37.58813 | -2047, -4510 | ~14 E | 9.6 |
| obraztsov | Театр кукол им. Образцова | B | r13670814 | 55.77411, 37.61437 | -403, -2250 | ~20 E | 9.7 |
| armenian-cathedral | Армянский собор | B | r15544246 | 55.78822, 37.62138 | 36, -3821 | 30 O | 9.7 |
| sklif | Странноприимный дом (Склифосовского) | A- | r16374682 | 55.77505, 37.63591 | 947, -2354 | ~28 E | 9.7 |
| bakhmetevsky | Бахметьевский гараж | B | w29070592 | 55.78927, 37.60805 | -799, -3937 | ~10 E | 9.7 |
| zuev-club | ДК им. Зуева | A- | w36735528 | 55.77898, 37.59028 | -1912, -2792 | ~20 E | 9.7 |
| hippodrome | Центральный Московский ипподром | A | r14998371 | 55.77890, 37.55946 | -3843, -2783 | ~55 E | 10.1 |
| petrovsky-palace | Петровский путевой дворец | A | r7783092 | 55.79336, 37.55180 | -4323, -4393 | ~31 E | 10.2 |
| vtb-arena | ВТБ Арена | A | r11033475 | 55.79131, 37.55984 | -3819, -4164 | 55 S | 10.3 |
| begovaya-34 | «Дом на ножках» | A- | w185283573 | 55.78372, 37.56436 | -3536, -3320 | ~50 E | 10.4 |
| azhurny-dom | Ажурный дом | A- | w160527109 | 55.78407, 37.56640 | -3408, -3359 | ~26 E | 10.5 |
| triumph-palace | Триумф-Палас | A | r2138132 | 55.79820, 37.52070 | -6271, -4931 | 264.1 S | 10.6 |
| gidroproekt | Гидропроект | B | r2018324 | 55.80770, 37.50546 | -7225, -5989 | 104 S | 10.7 |
| veb-arena | ВЭБ Арена | A- | r3868693 | 55.79141, 37.51611 | -6558, -4176 | 142 S | 10.7 |
| parus | Дом «Парус» | B | r2138189 | 55.78261, 37.53185 | -5572, -3196 | ~80 E | 10.7 |
| river-terminal | Северный речной вокзал | A | r3570365 | 55.85112, 37.46714 | -9626, -10823 | 75 S | 11.1 |
| tushino-museum | Подводная лодка Б-396, экраноплан | B | w122743551 | 55.85245, 37.45648 | -10294, -10971 | ~12 E | 11.2 |
| lukoil-arena | «Лукойл Арена» | A | r4006875 | 55.81783, 37.44028 | -11309, -7117 | ~52 E | 11.3 |
| zhivopisny-bridge | Живописный мост | A | r7712053 | 55.77628, 37.44333 | -11118, -2491 | 105 S | 11.4 |
| pokrovskoye-streshnevo | Усадьба Покровское-Стрешнево | B | w104264562 | 55.81531, 37.47199 | -9322, -6836 | ~18 E | 11.5 |
| medvedkovo | Церковь Покрова в Медведкове | A- | w26233885 | 55.86525, 37.63807 | 1082, -12395 | ~40 E | 12 |
| botanical-lab | Лабораторный корпус, Ботанический сад | B | r17802943 | 55.84427, 37.58991 | -1935, -10060 | 22.5 O | 12 |
| botanical-glass | Новая оранжерея | B | w54265950 | 55.83493, 37.59499 | -1617, -9020 | 33.6 S | 12 |
| timiryazevka | Тимирязевская академия | B | r9464126 | 55.83301, 37.54990 | -4442, -8807 | ~25 E | 12 |

### 0.2 Skyline: what must be in the far layer

Order by the distance at which it is recognised. Everything here needs a far model (100–1 500 triangles) that never drops out with the tile.

| object | top, m | known from afar by | mark |
|---|---|---|---|
| Останкинская башня | 540.1 | needle with one knot at 330 m, seen from the whole city | S |
| Триумф-Палас | 264.1 | stepped cone with a grey needle | S |
| ТЭЦ-23, three to four chimneys | 250, 180 | steam in the north-east | O |
| Триколор, D1, Graphite, Afi Tower, Indian, Режиссёр | 176–192 | slab bunch north of the TTK | O |
| Alcon III, Савёловский group, Оружейный, Ходынка, Домников | 126–174 | | O |
| «Солнце Москвы» | 140 | white ring, turning | S |
| Красные Ворота, Ленинградская | 138, 136 | two dark needles over the three stations | S |
| «Покорителям космоса» | 107 | thin silver curve | S |
| Живописный мост | 105 | red arch over the river | S |
| Гидропроект; Измайлово hotels | 104; ~95 | end of the avenue; white wall in the east | S; E |
| Павильон № 1; театр Российской армии | 97; 90 | gold spire; star-shaped tower | S; O |
| Рогожская колокольня; Новоспасская колокольня; Елохово | ~80; 78; 65 | white pillars of the east | S |
| Казанский вокзал; Речной вокзал; Соборная мечеть | 73; 75; 78 | | S |
| «Космос» dome; «Рабочий и колхозница» | 68–75; 59 | | O S |
| Покровский собор, Измайлово | 57 | five black onions | O |

---

## 1. Останкино

### 1.1 `ostankino-tower` — Останкинская телевизионная башня (A, first of all)

**Facts.** Built 1960–67, first signal 4 Nov 1967; engineer N. V. Nikitin, architects L. I. Batalov, D. I. Burdin, M. A. Shkud;
**540.1 m with the flagstaff**, concrete part to 385 m, last floor 360.9 m; ten legs, leg zone 62 m high, base Ø 60 m; 149
steel ropes inside the shaft; the cone is an upturned lily [S w-tower]. The tallest free-standing structure of Europe (N) and the one object that
is visible from almost every street of the north: **it must be in the far layer at any draw distance**, from the ground at the
Kremlin (7.3 km) as well.

**Position.** r3440930, 55.81973, 37.61166, 61 × 60 m, az 2°, ул. Академика Королёва, 15 к1. Outline of the round base w89305874.

OSM holds **200 `building:part` = 76 distinct bodies with exact radii and heights**: take the table below as the dimension
table, do not measure photographs again. The parts have almost no colours, and round bodies are cylinders in steps: the
builder makes smooth cones of them (`k.lathe`).

| # | part, from the ground up | from – to, m | Ø or size, m | mark |
|---|---|---|---|---|
| 1 | glass ground storeys inside the legs: floor bands 1.2 m `#A7AFB9`, glass 2.7 m `#A9BEA5` | 0 – 18.5 | 28 | O |
| 2 | **ten legs**, flat radial blades, 8 × 6 at the foot to 9 × 5 at the top; between them ten tall arches with round heads | 0 – 18.5 (heads to 27) | on Ø 60 | O S |
| 3 | lower cone, concave line, ten soft facets that die out upwards; **two rows of round portholes** | 18.5 – 63 | 46 → 20 | O V |
| 4 | first ring balcony | 45 – 47.4 | 29 | O |
| 5 | second ring at the end of the cone | 60 – 62.7 | 18 | O |
| 6 | shaft, straight taper | 62.7 – 311 | 18 → 8 | O |
| 7 | ring deck (technical balcony) | 85.25 – 87 | 20 | O S 85 |
| 8 | two decks | 128.3 – 129.7, 132.5 – 134 | 21 | O |
| 9 | glazed drum | 147.2 – 150 (glass 148.4 – 149.5) | 23 | O S 147 |
| 10 | two thin rings | 201.8 – 203.2, 239 – 240.4 | 17 | O |
| 11 | drum with two glass bands | 243.8 – 253 (glass 246.5 – 247.3, 251.1 – 251.9) | 19 | O |
| 12 | three antenna rings, then the 269 m deck | 257, 261, 265 (1.4 each); 269 – 272.2 | 16 | O S 269 |
| 13 | two small rings | 288.25 – 290, 305.2 – 307 | 12 | O |
| 14 | neck | 310 – 385 | 8 | O |
| 15 | collar under the pod | 323 – 325 | 16 | O |
| 16 | **pod «Седьмое небо»**: four glass bands 326.5–327.6, 329–330.6, 332.1–333.7, 335.2–336.8 | 325 – 337.3 | 19 | O S 328–334 |
| 17 | widest disc, glazed view deck | 337.3 – 340.8 (glass 338.3 – 340.1) | **23** | O S 337 |
| 18 | open deck with railing, then the concrete head with five narrow glass bands at 343, 346.8, 351.7, 355.4, 359 | 340.8 – 360.6 | 19 | O S 340 |
| 19 | cap; upper ring | 360 – 363; 385 – 388 | 16; 12 | O |
| 20 | **steel antenna** in five steps | 385 – 420.55 / – 454.1 / – 478.5 / – 503.8 / – 540 | 4 / 3 / 2.6 / 1.7 / 0.7 | O |
| 21 | antenna rings | 420.55 – 423.6; 454.1 – 457; 478.5 – 480.9; 503.8 – 505.4; 523.9 – 525.5 | 8; 7; 5; 5; 3 | O |
| 22 | flag 5 × 2 m, white-blue-red | top | | S |

**Materials.** Raw concrete `#B5B2A8`, darker streaks below every ring `#8F8D86`, ring undersides `#77766F`; antenna: painted
steel in **red `#B5372E` and white `#E6E3DC`** bands from 385 m up (N, V pale on 890197); glass bands dark `#3E4B55`; the pod
glazing has a faint gold-green reflection.

**Details that make the scale.** At the rings between 85 and 272 m the shaft is hairy: panel antennas, dishes and pairs of
small slanted **davit cranes** sticking out from the decks (V 890197). Draw them as 40–60 instanced boxes and rods in three or
four rings: without them the shaft looks like a pencil. Vertical shutter lines on the concrete every 5 m of height (E).

**Around it.** Low glazed excursion building (D near the foot), fence, lawn, big lindens; ул. Академика Королёва with tram
tracks and the grey ruin of the monorail (§2.14); **Останкинский пруд** 300 m to the north with granite parapet and the
palace behind it (§1.2). The flat lawn round the legs: no cars.

**Night.** LED media facades hang on the shaft in two tiers, **83–128 m and 146–192 m**, 3 753 m² in all [S w-tower]: slow
colour washes, white-blue-red on holidays; pod and rings are washed white; red aviation lights at every antenna ring and at
the top (N). This is a landmark light seen from the whole city: an emissive band on the far model is enough beyond 3 km.

**Views.** From the pond with the palace church on the left; from the arch of ВДНХ over the trees; straight up between the
legs; from any street of the centre that runs north, as a needle.

**Will go wrong.** (1) A cone made straight: it is a concave trumpet, steep at the foot and almost vertical at 60 m.
(2) A round wall at the foot instead of ten legs with light between them. (3) The pod drawn too big: it is only 23 m wide on a
shaft of 8 m, at 0.6 of the height. (4) The antenna is 155 m, 29 % of the height: people always make it too short. (5) `height`
344.5 on the outline w89305874 must not make a second box.

### 1.2 `ostankino-palace` — Останкинский дворец (A)

**Facts.** Sheremetev palace-theatre, 1792–98, **pine timber plastered to look like stone**; Camporesi, Starov, Brenna,
Quarenghi, Blanc, Nazarov and the serf masters Mironov, Dikushin, Argunov; flat dome on a wide drum by Camporesi; closed
since 2013 for restoration [S w-ostankino]. Draw it whole and fresh, without scaffolding.

**Position.** r3415610, 55.82492, 37.61469, 131 × 65 m, az 88°; the court opens to the south, to the pond. 75 parts with heights: usable.

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| lower storey, rusticated, all plan | 0 – 4 | 125 × 61; low glazed galleries, 1 storey, lead to two end pavilions | O V |
| main body | 4 – 12 | 47 × 41; upper large windows with small square ones above | O |
| **centre portico** | 4 – 12 + pediment 13.5 – 17 | six Corinthian columns on the arcade of the ground floor, pediment 17 wide with relief | S O |
| side porticoes | to 12 | four Ionic columns each, low pediment | S |
| park side | | loggia of ten columns, Venetian windows | S |
| roof | 12 – 16 | low hipped, pale grey `#B9BDB8` | O V |
| **dome** | drum to 20, dome to 24 | Ø 18, flat, on a round drum with windows; pale green-grey | O V |
| end pavilions (Egyptian west, Italian east) | 0 – 10 E | square blocks, own small pediments; rotunda at the Italian one | S V |

**Materials.** Walls **soft pink `#E3B7A4`** with white order `#F1EDE3` (O "pink, white"); parapet statues and vases white; doors
dark. Horseshoe court with a **round lawn**, white stone urns and statues on low posts, iron fence to the square (V 69405).

**Must get right.** Low and wide: 17 m high on a front of 125 m. Trees of the park stand 25 m behind it, higher than the roof.

### 1.3 `ostankino-trinity` — Церковь Троицы Живоначальной в Останкине (A)

**Facts.** 1678–83, master Pavel Potekhin; tent-topped bell tower 1877–78 by N. V. Sultanov; brick with white stone, five domes and two
chapels with one dome each [S w-ostankino]. One of the best patterned churches of the city. OSM: **no parts**, "levels 2".

**Position.** r7505329, 55.82411, 37.61359, 38 × 32 m, az 180°, between the palace court and the pond.

| Part | m | Detail | mark |
|---|---|---|---|
| cellar storey with open arcaded gallery on three sides | 0 – 3.5 | square piers, hanging arches, covered stairs with little tent roofs | V E |
| main cube | 3.5 – 13 | two rows of windows in white frames with twisted columns and pointed gables; corner bundles of half columns | V E |
| kokoshnik pyramid | 13 – 18 | three rows, one over another, white rims | V |
| five drums and onions | 18 – 33 | middle drum Ø 3.5, onions fat, **green scale `#3F7360`** (O: green roof), gold crosses | V O E |
| two side chapels | 0 – 20 | each its own cube with kokoshniks and one onion | V |
| bell tower over the west porch | 0 – 30 | brick, octagon with arches, tent | S E |

Brick `#A34A38`, white stone `#F0EBDF`, a few green tiles.
**Must get right.** White ornament covers half of the brick: a plain red box with onions is a failure. Use the kit's
`kokoshnikRing` twice, then the gallery arcade.

### 1.4 `ostankino-pond` and neighbours

* **Останкинский пруд** — grey granite parapet, reflection of the tower, church and telecentre in one picture: the postcard
  (V). Lamps along the quay, lindens.
* **Телецентр «Останкино», АСК-1** (B): r3818407, 55.82269, 37.60628, 417 × 132 m, az 90°. 1967, Batalov, Shekhoyan, Zharov, Zakaryan and others; 13 storeys, 55 m, glass and concrete [S w-tc].
  O steps: podium 386 × 81 to 17 m, roof slabs 126 × 45 and 130 × 44 to 20, stair boxes to 24, **tower slab 122 × 61, 17 – 56 m**. Continuous
  dark ribbon windows `#3D4A52` between pale spandrels `#C9CCC8`; its narrow end to the pond differs: blank with a tall glass
  panel; big blue letters «ОСТАНКИНО» N. OSM parts carry heights: B with a facade texture is enough.
* **АСК-3** (Королёва, 19, 1980 [S w-tc]) — long low block, vertical concrete ribs: C with ribbed facade.
* **Часовня Успения** w349612232, 55.81723, 37.61334, 10 × 10 m, az 19° C.
* Останкинский парк r1343768: old oaks and lindens, wooden pavilions, tram at the gate (N).

---

## 2. ВДНХ and its gate

Grounds r1250525, centre 55.83274, 37.62613, 240 ha [S w-vdnh]. The plan is a Baroque axis: **arch → central alley → pavilion 1 → Friendship of Peoples →
Stone Flower → pavilion 58 → square with the rocket → Космос → ponds with the Golden Ear.** The grid is turned: streets
run 47° and 137°. From the arch to pavilion 1 the axis runs 318° and is 365 m long (C), from pavilion 1 to the rocket 313°, 910 m
(C). **The whole ground is pedestrian: no cars, no road marks, no kerb parking**; light paving `#C9C2B5` with darker
bands, lawns, rose beds, clipped lindens, blue spruces, white benches, little electric trains.

**Style kit for all pavilions of 1950–54:** white and cream plaster, giant order with *invented* capitals (wheat, sunflowers,
cotton), pediments full of fruit, gilded sheaves and stars, republic arms, dark green or brown doors. A kit `vdnh-order`
(column with wheat capital, garland, medallion, sheaf, star, vase) serves twenty buildings.

**Lamps of the alleys (street kit, two types):** (1) «колос» lamp: white post 6–7 m with four or five tiers of
white globes gathered like an ear or a sheaf, stone base (V 1625357, 766622); (2) dark cast-iron post with 2–3 globes on side alleys (N).

### 2.1 `vdnh-arch` — Арка главного входа ВДНХ (A)

**Facts.** 1951–54, I. D. Melchakov; **32 m with the sculpture**, one opening, six pairs of columns with reliefs, two half-round
propylaea; on top **«Тракторист и колхозница»** by S. M. Orlov, a sheaf held over their heads, covered with gold smalt, sheaf of brass; reliefs
by G. I. Motovilov and others; restored 2017–18 [S w-arch].

**Position.** r1391529, 55.82627, 37.63759, 57 × 24 m, az 47°, 206 parts. Propylaea r1391528 (144 × 46) and r1379200 (143 × 47): two quarter circles that embrace the square outside.

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| plinth | 0 – 2.2 | grey granite | V |
| piers, square, close pairs | 2 – 20.5 | faced with vertical relief panels: figures, coats of arms, wheat; between the pairs open side passages | O V |
| arch curve | springs 16, crown 20.6 | broad archivolt with relief | O V |
| entablature with the name | 20.5 – 25 | 55 × 21; frieze letters 1.3 m: today **«ВДНХ»** N, 1960s photographs show the long Soviet name (V 823272) | O |
| cornice | 24.5 – 25 | | O |
| attic | 25 – 27.5, raised centre 16 × 6 to 29.5 | relief: arms of the USSR among banners; small obelisks with sheaves on the corners | O V |
| sculpture (O: a block 10 × 4) | 29 – 32; the group with the sheaf is ≈ 4–5 m tall (E), its feet hidden behind the raised attic | gold | O S |

Propylaea (V): colonnade of square piers 9 m high, flat roof with vases, 24 bays each (E), pavilions at the ends with ticket windows, white. Materials: warm white stone-like plaster `#E9E2D2`, reliefs one tone darker,
gold `#E0B24E`.
**In front:** wide square, ten flagpoles, flower carpet, a fan of steps from the metro; no cars. **Night:** floodlit warm white, gold on top.
**Must get right.** The arch is **twice as wide as high** (57 × 32) and transparent; the gold group is small but must shine from the metro.

### 2.2 `vdnh-pavilion-1` — Центральный павильон (№ 1) (A)

**Facts.** G. V. Shchuko, E. A. Stolyarov, 1951–54, restored 2017–23. **Height 97 m, spire 31 m, star with its base 8 m** [S mos-spire, search text only];
the encyclopaedia gives 90 m [S w-pav1]: use 97. Stepped terraces like the Petersburg Admiralty tower; 16 medallions a side with arms of the
republics; Lenin statue before the steps; steel, brick, concrete, granite [S w-pav1].

**Position.** r12859332, 55.82870, 37.63367, 81 × 61 m, az 138°. OSM: **no height at all**, two bodies: 27 × 25 "levels 4–6", 13 × 9 "levels 6–9".

| # | part | from – to, m | Detail | mark |
|---|---|---|---|---|
| 1 | granite stylobate, wide stairs on the front, two side pedestals | 0 – 3 | grey-red | V |
| 2 | **main block** 81 × 61, front slightly concave; **giant fluted colonnade** all along the front, corner blocks with sculpture groups | 3 – 21 | columns ~14 m, wheat capitals; frieze with round medallions | V D |
| 3 | parapet with vases | 21 – 23 | | V |
| 4 | second tier 27 × 25, own colonnade, arms of the USSR in a wreath, inscription «Союз Советских Социалистических Республик» | 23 – 42 | | V O |
| 5 | stepped tower with arched openings, corner sheaves | 42 – 64 | 13 × 13 → 9 × 9 | V |
| 6 | crown of laurel and wheat | 64 – 66 | gold | V |
| 7 | **spire**, eight faces, very thin | 66 – 89 | 2.4 → 0.4 | S V |
| 8 | **star** in a wreath on its base | 89 – 97 | star ≈ 5 across | S E |

White-cream `#F1ECE0`, reliefs in the same colour, only spire, star, sheaves gold. Heights 3–66 were measured on 766622 and 12489 (±10 %).
**Around.** Lenin (dark bronze, 6 m with pedestal E); **central alley** 365 m with a string of low cast-iron fountains in the middle (fourteen, S), beds of
begonias, two rows of clipped lindens, sheaf lamps, benches. **Night:** the brightest object of the north after the tower.
**Must get right.** Slenderness: the spire is one third of the height; the generic bake gives a 4-storey shed here.

### 2.3 `fountain-druzhba` — Фонтан «Дружба народов» (A)

**Facts.** K. Topuridze, G. Konstantinovsky, 1951–54; **octagonal basin 81 × 56 m**, oval centre, **sheaf 7.4 m** of wheat, hemp and
sunflowers, **16 gilded women**, stepped red granite; up to 800 jets; 465 lamps; restored 2019 [S w-druzhba]; figures ≈ 4 m, jets to 20–24 m [S tripster, search text].
**Position.** w65575928, 55.82986, 37.63180, 25 × 25 m, az 83° — this is only the inner island; the basin ring must be drawn (long side along az 47, C from the grid, check).
**From the ground up.** Low granite kerb 0.8 m; water; ring of small jets inclined to the middle; dark-red granite drum in three steps, 25 m across, 0–3 m;
sixteen women in a ring, **facing outward, arms with the fruits of their land**, 3–7 m; the sheaf bowl above them to 10.5 m; a dome of water
over all. Gold `#E3B24A` over bronze; granite `#6E3A33`. The kit's `figure()` with 4 variants × 4 turns and different things in the hands is enough.
**Must get right.** Gold women in front of white palaces, water in the light. In winter (Nov–Apr) no water; the skating rink of ВДНХ covers the alleys round it (N).

### 2.4 `fountain-stone-flower` — Фонтан «Каменный цветок» (A)

1950–54, Topuridze, Dobrynin; flower of concrete slabs faced with **many-coloured smalt**, two-step red granite base, horns of plenty, sixteen
granite tables with fruit, bronze geese and sturgeons that spit water; up to 1000 jets; back since 30 Apr 2019 [S w-kamenny]. w287609328, 55.83220, 37.62802, 23 × 23 m, az 128°.
Shape (N, E): basin Ø 45, stepped plinth, eight crystal-like petals 4–5 m high that open like a tulip, faceted, turquoise `#3E8F8C`, malachite `#2E6E57`, gold and ruby pieces;
a tall central jet. Faceted low-poly petals with a mosaic shader; geese and fish 1 m, bronze. White benches in a ring; pavilions 58, 59, 66 round the square.

### 2.5 `fountain-zolotoy-kolos` — Фонтан «Золотой колос» (B)

In the middle of the upper pond (r3346797): w45759185, 55.83840, 37.61640, 11 × 11 m, az 101°. **16 m**, 66 jets, 30 of them to 25 m; concrete, gold and red smalt, grey granite base with horns of plenty;
relit 2018 [S w-kolos]. An ear of wheat with rows of grains, slightly spread, each grain a nozzle: one lathe with instanced grains. Seen
over water with trees behind: a gold spot at the end of the axis.

### 2.6 `vdnh-kosmos` — Павильон № 32–34 «Космос» («Машиностроение») (A)

**Facts.** 1938–39 (Andreev, Taranov, Bykova), dome 1954, restored 2016–18; steel, glass, concrete, modelled on a railway shed [S w-kosmos]. Glass dome **36 m high on a
base of Ø 42** with a ruby star Ø 4.24 inside [S mos-kosmos]. **Position.** r6922687, 55.83564, 37.62094, 235 × 82 m, az 137°, 241 parts with heights: the best mapped pavilion.

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| entrance steps, two **pylons** 8 × 8 with reliefs | 0 – 29.5 | on each a group: tractor driver, woman on a combine | O S |
| **entrance arch** between them: half-round glass wall in a deep relief frame, letters **«КОСМОС»** | 0 – 26 | wheat garland frieze of 2018 | V |
| nave 154 × 41, round steel-and-glass vault | 0 – 23 | ribs every 6 m | O V |
| side aisles 124 × 50 with **30 round-topped bays of 8 m** | 0 – 4.5 (heads 8) | glass arcades, two-tier galleries behind | O S |
| crossing hall 82 × 82 | 0 – 16 | smooth white, corner annexes | O |
| drum 53 × 52 with colonnade and glazing | 16 – 26 | octagonal feeling | O V |
| **dome**, ribbed, glass between silver ribs | 26 – 68 (75 with spike, S aif) | small lantern with spike | O S |

White `#EEEAE0`, ribs and roof silver-grey `#9FA8AC`, glass blue-grey. **Before it: the round square with the rocket.**
**Must get right.** Seen from the front it is an arch with a dome far behind it (150 m); the raw box model loses both.

### 2.7 `vostok` — Ракета-носитель «Восток» and the aircraft (A)

w45757945, 55.83430, 37.62309, 5 × 5 m, az 60°, O 7.2 – 42.5 m. White-grey R-7: core with **four conical boosters**, 20 nozzles below, lattice between the stages, pointed fairing with the capsule (V 601945, N).
It hangs in a slanted steel mast: **two inclined blue-grey lattice legs** from a low round ribbed podium. White `#E4E4DE`, band `#7D868A`, nozzles copper `#8A5A3C`.
Colours: 4 materials. On the same square: **Як-42** w45757946, **Су-27** w372847173 on a pole, **Ми-8** w375923093.
**Буран БТС-001** w372500263, 55.83215, 37.62284, 32 × 25 m, az 176°: full-size test ship by pavilion 20, since 2014; N: 36.4 m long, span 23.9 m, 16.4 m to the fin; white with black belly and nose tiles, red flag, «БУРАН»; stands on its wheels with a steel
stair at the side. (B by geometry, A by love: children know it.)

### 2.8 Pavilions

A = own model, B = kit `vdnh-order` with own front, C = generic body with the white VDNKh treatment. Heights without a mark: E 14–16 m for two high floors.

| № and present name | position | tier | what makes it known | mark |
|---|---|---|---|---|
| **58 «Украина» / «Слово»** | w28847475, 55.83277, 37.62706, 53 × 28 m, az 48° | **A** | end of the vista behind the Stone Flower: portal in a deep frame of coloured majolica wheat and flowers, stained-glass arch, **stepped round crown of sheaves with a red-gold star**; O bodies 18 × 18, 15 × 15, 7 × 7 one over another; total ~42 E; cream, terracotta and gold | O V N |
| **59 «Зерно»** | w28852219, 55.83322, 37.62799, 65 × 26 m, az 47° | A− | **slim white tower with spire and star** over a columned front; tower 11 × 11 then 5 × 5 (O); ~45 E | O V |
| **66 «Узбекистан»** | w28852195, 55.83159, 37.63187, 73 × 48 m, az 134° | A− | in front of it an open **round pavilion of thin columns with a pierced star top**, deep loggias with carved ganch ornament and star patterns | V N |
| **18 «Беларусь»** | r19626017, 55.83197, 37.62559, 83 × 56 m, az 46° | A− | tall portico, majolica band, stepped tower (22 × 15, 8 × 8, 6 × 6) with a **standing woman** on top; OSM levels 8 belong to the tower, the body has 3 | O V |
| **14 «Азербайджан»** | w28852152, 55.83098, 37.62703, 73 × 29 m, az 48° | B | front opened again: huge pointed-arch loggia with stalactites and tile | N |
| 68 «Армения» | w28847472, 55.83088, 37.63370, 54 × 47 m, az 9° | B | stone arcade, heavy tufa-like colour `#C9A98A` | N |
| 67 «Карелия» | w28847473, 55.83106, 37.63257, 33 × 32 m, az 88° | B | wooden pediment with a deep carved relief, timber columns | N |
| 64 «Оптика» (Ленинград) | w28847474, 55.83288, 37.62923, 70 × 41 m, az 136° | B | Corinthian portico with half-round wings, statues, Petersburg classicism | N |
| 11 «Казахстан» | r14450821, 55.83000, 37.62876, 83 × 42 m, az 47° | B | white, blue domed centre; long hidden in a metal box | S N |
| 4 «Кыргызстан» | r14451091, 55.82860, 37.63038, 38 × 27 m, az 87° | B | white, Kirghiz ornament on the frieze | N |
| 5 «Физика» (Латвия) | r14451088, 55.82869, 37.62951, 49 × 39 m, az 137° | B | six-column portico; 1950s, Ayvars, Zakis, Pluksne | S |
| 6 «Абхазия» | w28852197, 55.82919, 37.62945, 38 × 25 m, az 7° | B | white arcade | N |
| 8 «Музей шоколада» (Юннаты) | w28852202, 55.82888, 37.62732, 44 × 35 m, az 138° | B | light wooden portico, greenhouse | S N |
| 10 «Молдова» | w28867956, 55.82967, 37.62949, 49 × 43 m, az 97° | B | arcade with vines | N |
| 13 «Музей Востока» | w28852156, 55.83077, 37.62766, 53 × 36 m, az 47° | B | survivor of 1939, metal case of 1967 | S |
| 15 «Радиоэлектроника» | w28852153, 55.83154, 37.62653, 50 × 42 m, az 137° | B | screen of **aluminium discs** in front of the old front (state of 2026 not checked) | N |
| 25 «Нефть» | r11901217, 55.83371, 37.61962, 41 × 31 m, az 177° | B | | |
| 26 Музей транспорта | r402442, 55.83435, 37.62118, 76 × 50 m, az 92° | B | gabled long hall, giant frieze; 63 O parts | O |
| 29 «Цветоводство» | r6102047, 55.83575, 37.61829, 85 × 46 m, az 97° | B | 1969–71 crystal roofs on three boxes, 89 O parts usable | O |
| 31 «Геология» | r14461893, 55.83499, 37.61976, 35 × 34 m, az 96° | B | small temple with 85 O parts, usable | O |
| 33 | r14483967, 55.83565, 37.62188, 103 × 23 m, az 137° | C | low, 1967 | O |
| 47 «Свиноводство» | r17618236, 55.83729, 37.62424, 96 × 37 m, az 2° | B | sculptures of animals, tower-like entrance | N |
| 54 Музей ГОН | r14483884, 55.83629, 37.62238, 95 × 41 m, az 2° | C+ | O parts | O |
| 55 | r14456788, 55.83547, 37.62318, 95 × 47 m, az 2° | C+ | O parts | O |
| 57 «Россия — моя история» | r14523199, 55.83422, 37.62629, 229 × 59 m, az 137° | B | 229 m long modern front, white perforated screens | O N |
| 60, 62, 63 | w28852218, 55.83394, 37.62808, 37 × 34 m, az 47°; w28852217, 55.83515, 37.62765, 38 × 34 m, az 48°; w28852212, 55.83509, 37.63229, 65 × 43 m, az 46° | B | columned fronts of 1939–54; 62 is tagged `construction` | O |
| 70 «Москва» (Montreal 1967) | w23161470, 55.82905, 37.64177, 139 × 66 m, az 118° | **B+** | **roof bent like a ski-jump on two V-shaped supports**, all glass; 139 × 66, roof 12 → 25 E; dark steel; moved here from Expo 67 | S N |
| 71 «Дворец госуслуг» | r12859204, 55.82996, 37.63430, 63 × 50 m, az 97° | B | deep white portico | N |
| 2 «Сбер» | w28847466, 55.82848, 37.63138, 71 × 53 m, az 178° | C | O h 7 | O |
| **«Атом»** | r17852201, 55.83247, 37.62471, 77 × 77 m, az 47° | **B** | 2023; black glass box with a **40 m-class cantilever over the entrance** (N), curved ramp; O 185 parts, 0–20 m: usable | O N |
| 75 | r16150514, 55.83071, 37.63870, 404 × 149 m, az 155° | C | huge trade hall, 404 × 149, h 16 E | O |
| Зелёный театр | r13268537, 55.83148, 37.61750, 66 × 57 m, az 96° | B | open-air stage with white colonnade portico | O N |
| Круговая кинопанорама | w28852204, 55.82712, 37.62983, 28 × 28 m, az 150° | B | **round drum of 1959**, Ø 28, h 12 E, white ribs | O N |
| Дом культуры | w49655511, 55.83340, 37.63458, 43 × 36 m, az 125° | C | | |

Other numbered pavilions with outlines but no story for the player (C, white, two floors, hipped grey roof): 7 r18372797, 9 r14451987, 12 r14450823,
17 r17773396, 20 r9588006 (h 12), 21 r17844353, 22 r13260655, 27 r17745869, 30 r14462503, 36 r13051584, 37 r14581816, 38 r14580210, 40 r6098781,
41–43 r6098780, r6098782, r6098783, 48 r6098785, 49 r6098786, 51 r6102048, 52 r17856567; Макет Москвы r18081076; Северный вход: arch of 1939 by L. Polyakov [S w-vdnh]: B.

### 2.9 `moskvarium` — Москвариум (B)

r11901212, 55.83295, 37.61849, 111 × 93 m, az 97°. 2013–15. O volumes: 91 × 46 to 23 m, 91 × 62 to 26, 91 × 36 to 29, all 30–31. A big rounded grey-blue shell, dark glass, sign «МОСКВАРИУМ», whale hall. C-shaped body with
soft corners `#8E9BA3`; no parking in front (it is under the ground, N).

### 2.10 `solntse-moskvy` — Колесо обозрения «Солнце Москвы» (A, skyline)

**140 m high, rim Ø 90 m** as the page gives them (the two do not fit a usual base: a 90 m rim would need an axle at 95 m; other texts give the rim larger — *check*, I propose rim Ø 130 E,
axle at 74 E), 30 closed cabins of 10 m² for 15 people, opened 10 Sep 2022, one turn 18 min 40 s; 1 800 t; boarding hall
and a two-storey complex at the foot [S w-wheel]. w1093600277, 55.82675, 37.62630, 64 × 60 m, az 6°: the outline is the base, not the wheel.
White lattice rim and spokes `#E9ECEE`, cabins dark glass with white frames, two pairs of slanted white legs. It turns 0.0056 rad/s (C): **animate it**. Wheel plane: along az 6 (from the outline, check on a photograph).
**Night:** LED on rim and spokes, moving patterns, seen for 10 km. The older wheel «Москва-850» is gone (N): do not draw it.

### 2.11 `worker-kolkhoz` — «Рабочий и колхозница» (A)

**Facts.** V. Mukhina, B. Iofan, 1937, Paris; stainless chromium-nickel steel; back on a copy of its pavilion since 28 Nov 2009, opened 4 Dec 2009. **Statue 24.5 m, pavilion 34.5 m high and 66 m long**
[S w-worker]; total ≈ 59 m (C). The scarf in the first design ≈ 30 m long [S].

**Position.** Statue n614438912, 55.82818, 37.64675; pavilion r7868982, 55.82823, 37.64654, 84 × 36 m, az 117°, body r14022760 67 × 23. The tall end with the statue is the **ESE end** and the figures stride
towards **az 117**, to проспект Мира (C from the outline).

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| wide steps in front | 0 – 2 | 17 m deep | D V |
| long body rising in ledges from the back to the front | 12 → 20 → 27 (E) | vertical fluted pylons, beige-grey stone `#C8BEAA`, narrow glass slots | V |
| front tower | 0 – 34.5 | smooth vertical ribs, red-brown sides, arms of the USSR on the front, reliefs at the foot | S V |
| **two figures** | 34.5 – 59 | see below | S |

**The group** (V): two striding figures side by side, left legs forward, bodies leaning 10–12° into the wind; **the man's left and the woman's right arm go up together**, hammer in his hand, sickle in hers, crossed at the top; the other arms are thrown back and down; her skirt
and the **scarf** fly back horizontally behind them, a loop one figure long: without the scarf the silhouette is dead.
Heads ≈ 3 m. Steel plates `#B9BDBE`, spot-welded seams in a grid of about 1–2 m, soft reflections: metalness 0.9, roughness 0.35. **Sculpt from code (.vws, near ≤ 60 000 triangles), like the Bronze Horseman**, with a mid model of 1 500.
**Night:** cold white floodlight from below, the most graphic night object of the city.
**Views.** From проспект Мира by the metro bridge, three-quarter from the left; from the Kosmos hotel.

### 2.12 `conquerors-of-space` — Монумент «Покорителям космоса» (A)

**Facts.** 1958–64, opened 4 Nov 1964; Barshch, Kolchin, sculptor Faidysh-Krandievsky, engineer Shchipakin; **107 m**, rocket 11 m, **polished titanium**; granite base with bronze reliefs on the long sides and metal
letters of a poem on the front; restored 2022–23; museum in the base since 1981 [S w-space].

**Position.** n250525422, 55.82268, 37.63972; base and museum r18440666, 55.82278, 37.63975, 133 × 85 m, az 6°, 149 parts.

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| grass banks of the stylobate and steps | 0 – 5 | 133 × 85, body 114 × 56, sloped sides | O |
| dark granite base with **bronze reliefs**, 2 × 30 m long, people of space marching to the rocket | 5 – 12 | labradorite `#2F3236`, bronze | O V |
| **titanium plume** | 7 – 100 | horizontal sections, O: 58 × 30 at 7–12.5; 47 × 24 at 15; 31 × 17 at 20; 26 × 15 at 24; 20 × 12 at 31; 16 × 10 at 39; 13 × 9 at 46; 10 × 7 at 54; 7 × 6 at 61; 4 × 4 at 76; 3 × 3 at 84; 2 × 1 at 99 | O |
| its lean | | the centre moves **south by 25–30 m** from foot to top; northern edge is a long concave parabola, southern edge almost vertical | O C |
| rocket | 96 – 107 | slim cone with fins | S O |

Titanium `#A9B0B5` with blue-violet sheen, plates 1.5 × 3 m, seams visible near. Cross-section: a flat wedge with a groove down the middle of the convex side (N).
**Around.** Tsiolkovsky (granite, seated) in front; **Аллея космонавтов**: 500 m of paving, busts of Gagarin, Tereshkova, Komarov and others in bronze, star-shaped stones, a globe, solar-system model [S], spruces; metro ВДНХ. No cars. **Night:** white from below, bright tip.
**Must get right.** It is a curve, not an obelisk; loft through the O sections.

### 2.13 `hotel-kosmos` — Гостиница «Космос» (A)

1976–79, Andreev, Zaikin, Steiskal and Sofre (Kakub, Jouglet, Epstein); **25 floors, half circle**, metal cladding, media screen of 876.6 m²; before it de Gaulle by Tsereteli, 8 m [S w-hkosmos].
r7006911, 55.82223, 37.64629, 197 × 123 m, az 56°. Main body r7006924: arc with **outer radius ≈ 77 m, thickness ≈ 15 m, about 160° (C)**; the **hollow side looks to the arch of ВДНХ (az ≈ 295)**.
**Height corrected by the critic:** the Council on Tall Buildings lists 103.6 m and 28 floors [S: skyscrapercenter.com], so 72 m is too low. Body 0–82 m (E: 25 × 3.1 + 4), two stair towers "28 levels" to ~90 E (measure once against the 107 m obelisk on a photograph), low blocks of 2–4 floors 108 × 48, 119 × 44, 92 × 34.
**Golden-brown anodised metal** `#9C7B52` with fine vertical ribs, small square windows in strict grid; blank ribbed band on top; blank end slab; ground blocks beige ribbed concrete `#BDAF97`; blue oval sign «Космос / Cosmos» (V 1280730).
**Must get right.** Colour: neither grey nor the "rosybrown" of the tag; in low sun it glows like brass.

### 2.14 `monorail` — Московский монорельс (B, state of autumn 2026)

Closed on the evening of 27 June 2025. By 23 Oct 2026: station «Улица Сергея Эйзенштейна» **gone with about 1 km of track**; «Выставочный центр» a bare concrete skeleton; «Улица Академика Королёва» a grey frame; the rest
is still standing and is to become a park in the air, promised for 2027, ≈ 4 km [S msk1-mono, w-mono]. OSM already carries «Парк на высоте» r22251940, r22251939.
**Proposal: draw it as the park it becomes** — single concrete beam on T-shaped posts every 25–30 m, 6 m above the ground (12 m at Королёва [S]), wooden deck, railing and grass on it, **no trains**, nothing east of
«Выставочный центр». If the coordinator wants the honest state of today: bare beam and posts only. Never the whole old loop with trains.

---

## 3. Комсомольская площадь and Красные Ворота

Three stations, a metro palace and a high-rise on one square: the densest set of famous silhouettes outside the centre. Order by effect:
Leningradskaya, Kazansky tower, Yaroslavsky, Leningradsky, metro pavilion.
**The square:** wide asphalt with tram tracks and 8–10 lanes, crowds, islands with railings, Lenin on the north side; paved forecourts before the stations
(granite `#8B857C`), **no parking on them**; stalls, bus stop, clocks. Flags and big roof letters. Lamps: tall modern masts; three-globe cast iron
in front of the metro pavilion (E).

### 3.1 `leningradskaya` — Гостиница «Ленинградская» (Hilton) (A)

**Facts.** One of the seven sisters, the lowest: **136 m to the tip**, 1949–54, L. Polyakov, A. Boretsky; eight-sided gilded ribbed spire, gilded rosettes between the pilasters, gilded balls on obelisks; porch
like a Russian terem with hanging arches [S w-leningr]. Moscow Baroque in tower form. **Position.** w130850433, 55.77403, 37.65144, 80 × 63 m, az 61°; the front looks south-west to Каланчёвская; O height 139, parts with levels only.

| # | part | from – to, m | plan | mark |
|---|---|---|---|---|
| 1 | plinth of dark red-brown granite, terem porch in the middle | 0 – 6 | | S V |
| 2 | wings, 6 floors, stepping | 0 – 27 / 30 | 60 wide in front; O blocks 36 × 25, 41 × 24, 28 × 17 | O V |
| 3 | portal gable over the entrance, stepped, with white ornament | to 36 | | V |
| 4 | **shaft**: tight vertical pilaster strips, narrow windows between, gilded rosettes under the top | 30 – 82 | 33 × 31 | O V |
| 5 | parapet with obelisks and gold balls | 82 – 86 | | V |
| 6 | crown, first step | 82 – 95 | 16 × 16 | O V |
| 7 | second step with arches | 95 – 110 | 10 × 9 | O V |
| 8 | **spire**, 8 faces with gold ribs, from an open lantern | 110 – 131 | 6 → 0.5 | O V |
| 9 | star in a wreath | 131 – 136 | | V |

Walls ceramic, warm yellowish-white `#DCCFAF`; red tile accents `#9C4A38`; spire dull green-gold `#9C8B4E`, ribs gold. **Night:** warm vertical grazing light, gold spire.
**Must get right.** Slim and vertical (no cornices on the shaft); the crown is Kremlin-like, not Gothic.

### 3.2 `kazansky` — Казанский вокзал (A)

**Facts.** A. Shchusev, 1913–40, rebuilt 1987–97. A "town" of different volumes: corner tower after the Syuyumbike tower of Kazan; on its spire the gilded dragon **Zilant at 70 m, 2.7 m, 250 kg**; clock
with **zodiac signs**; the left tower after the Kremlin's Kutafya; steep roofs, one wavy shed over the tracks [S w-kazansky]. **Position.** r1309225, 55.77351, 37.65635, 234 × 217 m, az 161°, 57 parts. The long front (≈ 200 m) is the north side, to the square.

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| **Tower:** passage block with a giant arch in white rustication | 0 – 22 | 21 × 20 | V O |
| tier 2 | 22 – 30.5 | brick-red `#B0573F` with white windows of Moscow Baroque | V |
| tier 3 | 30.5 – 39.5 | 17 wide | V |
| tier 4, arcade | 40 – 47 | 10 wide | V |
| lantern | 47 – 54 | 4.5 wide | V |
| spire with Zilant | 54 – 73 | green-brown tiled, dragon gold | V S |
| **clock block** 7 × 7, on the front east of the tower | 18 – 26 | round blue dial with gold zodiac signs, in a stepped scrolled gable, St Mark's in small | O S |
| **left (Kutafya) tower** 17 × 17 | 0 – 25, pyramid roof to 34 | low, round-cornered, swallow-tail parapet | O S |
| **Tsar's tower** 19 × 19, at the back on the west side | 0 – 16, **steep roof 16 – 40**, 5 × 5 lantern to 45 | tiled tent, seen from Рязанский проезд | O S |
| long front | 10 – 18 | separate houses with different high hipped roofs, white carved window frames, big diamond rustication at corners; sign «КАЗАНСКИЙ ВОКЗАЛ» | V |
| platform sheds | 23 – 26 | wavy pale vaults | O S |

Walls: pale warm white and brick red mixed: O "floralwhite"; V: **the tower and base storeys are reddish, ornaments white**: check the ratio on a new photograph. Roofs grey-green sheet `#7F8C84`.
**Must get right.** No symmetry anywhere. The great tower is the north-west corner of the station (86 m west, 71 m north of its centre, O).

### 3.3 `yaroslavsky` — Ярославский вокзал (A)

**Facts.** F. Shekhtel, 1902–04, north-Russian Art Nouveau; vestibule as a city gate between **two half-round pylons**, high **comb-crested roof**, tall tent on the left tower, **turquoise majolica frieze** of the Abramtsevo workshop, arms of
Moscow, Yaroslavl, Arkhangelsk; forged ridge ornaments; Kuzmin's old small windows on the left part [S w-yarosl]. **Position.** r1397947, 55.77679, 37.65738, 110 × 90 m, az 165°; tagged `building=construction` though it stands (repairs): draw it finished.

| Part | from – to, m (E) | Detail |
|---|---|---|
| grey rock-faced plinth | 0 – 1.5 | |
| **portal**: deep pointed horseshoe arch, white, with majolica strawberries and flowers, big window behind | 0 – 14 | 16 wide |
| pylons, each with a small conical roof and a carved band | 0 – 15 | Ø 6 |
| crested roof of the vestibule, curved like a barrel roof, with a black forged comb | 15 – 26 | dark grey scale |
| left tower with steep tent and weather vane | 0 – 31 | square 8 × 8, small windows under the eaves |
| right turret, low | 0 – 18 | |
| long wings, two high floors, frieze 1.4 m below the eaves | 0 – 11 | |

Walls light grey-cream `#E4DDCB`, brown glazed bricks at the base `#8C5A3C`, frieze `#2F8C86` with green and brown, roof `#4E5358` (V 10604, 27623).
**Must get right.** The big sheltering roof and the crest; it must look like a drawing by Vasnetsov, not like a box with a sign.

### 3.4 `leningradsky` — Ленинградский вокзал (A, cheap)

K. Ton, R. Zhelyazevich, 1844–51; facade restored, reopened 22 May 2026 [S w-leningradsky]. **The twin of the Moskovsky station: the kit model `moskovsky-station` of Petersburg can be reused with a new tower
and colours.** r1736667, 55.77675, 37.65489, 194 × 58 m, az 160°; old front block 49 × 19 (O), glass hall of the 1970s behind (C).
Front, two floors (V 912596): ground arcade of round-headed windows, upper row of twin round-headed windows between half-columns, strong cornice at 13 m; **clock tower in the middle, 9 × 8 m**: square tier with paired windows to 20 m,
second tier with white round dials to 25 m (O 25), steep **green helmet roof** with small dormers and a flag spire to ≈ 33 m E.
Warm yellow `#E5C27A` with white frames, roof `#6F9C88`. Night: clock lit.

### 3.5 `komsomolskaya-metro` — Метро «Комсомольская» (A, data almost ready)

1952, A. Shchusev and others (N). r5428216, 55.77647, 37.65612, 64 × 41 m, az 160°, **127 parts with heights and materials: build straight from them.** Plinth of brown granite 0 – 0.6; six-columned porticoes with 12 pale marble columns 0.6 – 9;
entablature 9 – 13; pyramid roof 12 – 18; octagon 16 – 19.4; **dome Ø 22, 19.35 – 26**, lantern 25 – 35 and a thin spire with a star to **46.5** (O). Tan plaster `#D8C9A8`, trim white, dome grey-silver.
It stands between the Leningradsky and Yaroslavsky stations. Mosaic frieze over the doors, wooden doors, big M.

### 3.6 `krasnye-vorota` — Высотка на площади Красных Ворот (A, the dossier is in `landmarks-centre.md` §10.4)

w32545680, 55.76982, 37.64950, 115 × 94 m, az 23°, 138 m S, 24 floors, wings 11–15, limestone over red granite [S w-krvorota]. The centre file gives the full table; only this from the extract, for the back and the wings that look to Комсомольская:
O blocks (levels, no heights): wings 64 × 17 and 64 × 15 to level 9–10 under gabled roofs, corner blocks 29 × 18 and 32 × 17 to level 12, 13 with set-back tops; main block 40 × 25 to level 13; four turrets 4 × 4 at levels 13–14; shaft 28 × 16 to 19; 12 × 10 to 22; 5 × 5 to 24; spire.
The shell vestibule of 1935 w34319587, 55.76832, 37.64786, 28 × 18 m, az 68° is in the centre file too.

### 3.7 Around the square

| Object | tier | position | note |
|---|---|---|---|
| Императорский павильон | B | r9464465, 55.77593, 37.65128, 21 × 17 m, az 68° | one floor, red with white, small dome-like roof; stands alone on the edge of the tracks |
| ЦДКЖ | B | w53888273, 55.77540, 37.65856, 79 × 36 m, az 156° | 1927 Shchusev; round corner hall, cream; constructivist-Baroque mix |
| Универмаг «Московский» | C | | glass 1983 block |
| Деловой центр «Домников» | B (skyline) | r4482542, 55.77236, 37.64825, 158 × 107 m, az 151° | 141 m O; two pale slabs with a gap, glass corners |
| Круговое депо | B | r14271028, 55.78100, 37.65320, 68 × 55 m, az 122° | 1846–51, round engine house, brick; threatened, stands in OSM |

---

## 4. Басманная and Лефортово

### 4.1 `yelokhovo` — Богоявленский кафедральный собор в Елохове (A)

**Facts.** E. Tyurin, 1835–45, dome and refectory rebuilt by P. Zykov in the 1890s; body **56 m**, bell tower **65 m in three tiers**, drum with twelve arched windows, wide porticoes on the sides [S w-elokhovo]. Pushkin was baptised in the earlier church
(N). **Position.** w52313291, 55.77259, 37.67467, 71 × 38 m, az 54°. O: two parts, no heights.

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| refectory and body | 0 – 16 | flat pilasters, attics, three-arched side porches | S V |
| main cube | 0 – 22 | big round-arched thermal windows, corner towers | V E |
| **four small domes** on round drums | 22 – 36 | silver-grey, gold crosses | V E |
| **great drum** | 22 – 36 | Ø 17 E, twelve arched windows, coupled columns | S E |
| **great dome**, high, ribbed, on a rounded profile | 36 – 50 | silver-grey `#AEB6B8`, gilded lantern and onion to 56 | V S |
| bell tower | 0 – 52, 3 tiers | paired columns at the corners, arched openings | V S |
| its head | 52 – 65 | **golden helmet and cross** | V S |

Walls **pale blue-green `#A9CFC9`** with white order `#F2EFE6` (OSM says "light green, white"; V 497392 pale blue): the colour is the identity. Lawn, old trees, forged fence of 1900, granite steps. **Must get right.** Domes are silver, only the bell tower and the crosses are gold.

### 4.2 `catherine-palace` — Екатерининский (Головинский) дворец (A)

**Facts.** 1773–96, Rinaldi, Quarenghi, Camporesi and others; **a loggia of 16 Corinthian columns of grey sandstone in one row between projecting ends**; saturated red walls; iron grille between the columns; restoration since April 2026 for the Tropinin museum [S w-ekater].
**Position.** r454411, 55.76192, 37.69564, 279 × 133 m, az 34°. **The straight front of 191 m (C) faces az 124**, to the 1-й Краснокурсантский проезд; court side to the park of Лефортово.
Heights (E, 3 floors O): plinth 1.5; rusticated ground floor to 5.5; great order 5.5 – 16; entablature to 18.5; balustrade with vases to 20; low grey roof.
Red `#A8402F`, columns warm grey `#B8AE9C`, trim white. Draw it finished. **Must get right.** The dark cool loggia behind the columns: real depth 4 m.

### 4.3 `lefortovo-park` and the rest

* **Лефортовский парк**: ponds, stone dam, grotto of Rastrelli (rough stone arches on the slope, B), rotunda with Peter's bust, Venus pavilion (white domed gazebo). Paths, no cars.
* **Лефортовский дворец** (B): r946824, 55.76791, 37.68546, 142 × 113 m, az 14°. 1696–1840s; red **brick** with white composite pilasters over two floors, gate with a wide white-stone arch and paired pilasters, court 140 × 106 m [S w-lefort]. Low hipped roofs. The gate front on 2-я Бауманская is what people see.
* **МГТУ им. Баумана** (B): r64496, 55.76592, 37.68500, 245 × 186 m, az 20°. Old Slobodskoy palace (D. Gilardi, 1826–32 N): cream-yellow, white portico with a **big sculpture group by Vitali on the attic**; to the Yauza the main building of 1949–60 (N): 12-floor centre with six statues on top, pale tile. A postcard of the embankment.
* **Главный военный госпиталь им. Бурденко** (B): w55176127, 55.76824, 37.69635, 277 × 136 m, az 135°. I. Yegotov 1798–1802 (N): eight Corinthian columns in the middle, yellow and white, very long wings.
* **Лефортовский мост** w486562967: 1777, three stone arches, the oldest working bridge of Moscow (N): B, white-grey stone, arches to the Yauza.
* **Введенское кладбище** and the red-brick Lefortovo prison: C.
* **Гараж на Новорязанской** (Melnikov, 1926–29 N): r2338712, 55.77240, 37.66619, 150 × 88 m, az 102°, horseshoe plan; front ends with vertical glass bays: B.
* **Гараж Госплана** (Melnikov 1936 N): w166679899, 55.73961, 37.72207, 81 × 80 m, az 6°; giant **round window** and vertical fluted tower: B, one front.
* **Никита Мученик на Старой Басманной** (A−): r2379668, 55.76569, 37.66188, 75 × 24 m, az 63°. 1751, Moscow Baroque; red with white order, octagon with dome, small side domes, three-tier bell tower to ≈ 45 E. The key view of Старая Басманная.
* **Петра и Павла на Новой Басманной** (B): r11351999, 55.76987, 37.65647, 60 × 25 m, az 90°. Built on a drawing by Peter I (N): red and white, single dome, tall **gold spire** ≈ 45 E.
* **Вознесения на Гороховом поле** (B): w52774034, 55.76403, 37.67165, 43 × 25 m, az 100°. M. Kazakov, 1788–93 (N): round church with a colonnade around, white-yellow, green dome.
* Усадьба Демидова w45831629: gilded rooms, plain yellow front with six columns: C+. Дом Муравьёва-Апостола: wooden columns, yellow: C+.
* **Курский вокзал** (B): r1395483, 55.75743, 37.66091, 219 × 65 m, az 165°. 1968–72, G. Voloshinov: **200 m of glass** in an aluminium grid, **folded plate roof with a 9 m canopy**, marble ends; the station of 1896 inside, seen from the tracks [S w-kursky]. h ≈ 15 (O). The mall «Атриум» in front hides half of it. Folds: 25–30 V-shaped waves along the roof edge (E).
* **Электрозавод** (B): r11962797, 55.78696, 37.70242, 719 × 405 m, az 12° (whole plant, begun 1915): red-brick Gothic towers on Большая Семёновская, two crenellated blocks with green tent roofs (N).

---

## 5. Monasteries and the Old Believers' town

### 5.1 `andronikov` — Спасо-Андроников монастырь (A)

**Facts.** The **Спасский собор of 1420–27 is the oldest standing building of Moscow**; white stone; its kokoshniks, drum and helmet dome were rebuilt in 1959–60; refectory 1504–06; Archangel Michael church
1694–1739, Moscow Baroque in three tiers; Rublev worked and died here (N); museum of old Russian art [S w-andronik]. The great 73 m bell tower was pulled down in 1929–32: **do not draw it**.
**Position.** Monastery r7064791, 55.74907, 37.67078, 158 × 126 m, az 21°; on a high bank over the Yauza.

**Спасский собор** w176331561, 55.74927, 37.67084, 15 × 14 m, az 100° — 15 × 14 m, only three storeys high, small and precious:

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| base and stairs to three portals | 0 – 1.8 | white stone, deep portals with pointed (keel) arches | V |
| cube, three bays, middle bay higher; three apses to the east | 1.8 – 10 | flat pilasters, slit windows; **big blocks of white limestone**, warm `#D9D2C2`, darker at the foot | V E |
| **pyramid of kokoshniks**, two tiers, keel-shaped, corner ones diagonal | 10 – 15 | | V |
| round drum with narrow windows and carved band | 15 – 20 | Ø 4.5 | V E |
| **helmet dome** (not an onion) and cross | 20 – 25 | dark grey `#4C5053` | V E |

* **Архангела Михаила** with refectory: w176331575, 55.74920, 37.67015, 35 × 27 m, az 106°. Red brick with rich white frames, green roofs, octagon on cube to ≈ 35 E, one dome; refectory lower, steep green roof (B).
* Holy gate w176331573, 55.74879, 37.67112, 21 × 16 m, az 19°, white walls and round corner towers with green tent roofs (N); wooden belfry; statue of Андрей Рублёв before the gate (O. Komov, 1985 N).
* Inside: lawn, cobbled paths, lindens, black lamp posts (V); no cars.

**Must get right.** Its size: the cathedral is as small as a two-floor house. Massive slightly leaning walls, no white paint: stone.

### 5.2 `rogozhskoye` — Рогожская слобода, the Old Believers' centre (A as an ensemble)

* **Собор Покрова** w49260766, 55.73958, 37.70271, 63 × 49 m, az 87°. M. Kazakov, 1790–92; **the largest church of Moscow by area in its time**, five domes and apses were cut down by order of the empress: one dome left [S w-rogozh]. Hence the odd look (V, 1999): a **huge
  bright yellow classicist block with white pilasters, no apse**, 0–16 m, low green hipped roof, and one small drum with lucarnes and a gold onion to ≈ 32 m E. Yellow `#E3B64F`, white.
* **Колокольня — церковь Воскресения** w49260754, 55.73917, 37.70175, 30 × 23 m, az 87°. 1912–13, F. Gornostaev (N; the page names nobody); pillar church like the old belfries, "more than 80 m", never measured [S w-rogozh] — take **80**. Steps (V, E): cube with stairs 0–14; tall square body with
  long flat recesses 14–40; bell tier with open arches 40–52; octagon 52–62; onion on kokoshniks 62–80. **White stone, carved fantastic birds and a pelican** on the lower front; gold dome.
* **Рождества Христова** w49260759, 55.73884, 37.70275, 54 × 44 m, az 86°: winter church, white and yellow, five domes returned (N), h ≈ 30 E. B.
* **Никольская** r14221881, 55.74031, 37.70267, 48 × 28 m, az 87°: 1776, Baroque-Russian, bright red-white-blue frames, five blue-green domes, tent bell tower: B, colourful.
* Wide lawn, wooden shops, bakery, low white wall, cemetery behind. Quiet; no cars inside.

### 5.3 `novospassky` — Новоспасский монастырь (A)

Shared with the south-west file (§6.4 there, the river side). **One builder must take the whole of it from both texts.**
**Position.** r7295268, 55.73165, 37.65669, 247 × 167 m, az 162°. Walls of 1640s, **650 m long, 7.5 m high, up to 2 m thick, corner towers** [S w-novospas]; w53818910–13 and w53818915 are the towers.

| Object | id, size | steps, m | look | mark |
|---|---|---|---|---|
| **Bell tower** (I. Zherebtsov, 1759–85) | w53819488, 55.73203, 37.65763, 29 × 28 m, az 163° | **78 m** S (O gives 57). Take O widths 23 / 17 / 15 / 12 and stretch the heights × 1.37: tiers to 33, 49, 70, dome 70 – 74, cross 78 | pale yellow `#FFE399` (O) with white paired columns, green cornice roofs, low dome; no spire | S O C |
| **Спасо-Преображенский собор** (1645–49) | r9354546, 55.73195, 37.65634, 40 × 34 m, az 74° | cube to 20, drums, onions: side 32, centre 38 E (O 21–24 too low) | white; **four blue onions, golden middle one**; pointed arches (zakomary) under a hipped roof; galleries with painted porch | O S E |
| Покровская with refectory (1670s) | w53819491 | 0 – 22 E | white, dark roof, one gold dome | S E |
| **Знаменская** (Nazarov, 1791–95), Sheremetev tomb | w53819489 | 0 – 20 E | classical, low round dome, coupled pilasters, portico | S V |
| Никольская and cells (1652) | r3661884 | 0 – 14 E | white with red | S |
| **towers** | five | 0 – 12 + roof 8 | cream-white square towers with **stepped wooden tent roofs `#3A3A29`** and weather vane | V |

Outside the east gate: **Сорока мучеников** w53519022, 55.73177, 37.65899, 48 × 30 m, az 74°: yellow, green roof, Baroque bell tower ≈ 35 E, B. Under the south-west wall the pond w23359303, 277 × 50: paved path, benches, willows. No cars inside, one gate lane.

### 5.4 `krutitsy` — Крутицкое подворье (A−)

Shared with the south-west file (§6.5). r19809008, 55.72797, 37.65866, 256 × 134 m, az 178°: a small cobbled village where nothing modern is in sight.
* **Теремок** w242682018, 55.72839, 37.65788, 22 × 8 m, az 91°, O. Startsev, 1680–90 [S w-krut]: two arched gates (one tall, one lower) in a **red-brick wall**, upper room with four windows, **its whole front of coloured glazed tiles**: green, yellow, brown, blue vines, three-quarter columns round the windows; hipped roof `#5F5548` with a small vane (V). 0–5 gate, 5–10 room, roof to 13.5 E.
* **Gallery** w242682014, 55.72850, 37.65796, 22 × 5 m, az 90° and wall passage (645359440 in the south-west file) on arches with pot-shaped columns, brick with white stone and tiles by S. Polubes [S].
* **Успенский собор** w242682006, 55.72811, 37.65911, 42 × 31 m, az 177°: brick, unpainted, **five brick onions on brick drums** (V: the domes themselves are of brick), tent bell tower at the west, stairs with porch; ≈ 28 m, tower 30 E.
* Палаты, кресты, казармы r19809006, two wooden log houses, log fence, cobbles `#8C857B`, forged lamps, limes. No cars.

### 5.5 `pokrovsky` — Покровский ставропигиальный женский монастырь (Матрона) (B)

r4848258, 55.73819, 37.67089, 279 × 166 m, az 73°. The convent of St Matrona, always full (N): a queue of women with flowers along the wall. Yellow `#EBC86A` and white. Church of the Intercession w151403576, 55.73819, 37.67064, 27 × 22 m, az 75° (1806–14, **one dome**), Resurrection w151403575, 55.73818, 37.67002, 42 × 25 m, az 76° (M. Bykovsky, 1855), **bell tower in three tiers, 30 m, exact copy of 2002**, walls 1833–55 with small
round towers [S w-pokrov]. Lawns with roses, stone paths. Hotel «Покровская» w249556236.

---

## 6. Измайлово

### 6.1 `izmailovo-island` — Измайловский остров, the tsar's estate (A)

**Facts.** Royal farm of Alexei Mikhailovich, 1671–79; **Покровский собор** 1679, five domes, tiles «павлинье око» by S. Polubes; Bridge tower 1671–79 with about 300 old tiles, gilded double eagle on top; front and back gates 1682–83;
almshouse by K. Ton 1839–49 **built against the cathedral**; cast-iron gate 1852; Peter I by L. Kerbel 1998 [S w-izmusad]. An island in the Серебряно-Виноградный пруд r20451 (1 030 × 550 with the island), lawns, old limes. No cars.

| Object | id | from – to, m | look | mark |
|---|---|---|---|---|
| **Покровский собор** | w309523737, 55.79133, 37.76500, 32 × 24 m, az 108° | cube to 24, zakomary to 28, drums, **onions close together** to 57 with cross | dark red **unplastered brick `#8E4A3B`**, five big **dark scaly onions `#3E4442`**, wide tile band under the roof and in the zakomary: green, yellow, white, blue eyes; keel-shaped portal | O 57, V |
| almshouse wings | touching N, S and W sides of the cathedral | 0 – 14 | **three floors, white `#ECE8DC`**, rows of small round-arched windows, green-grey roofs; they hide the lower half of the church | V S |
| **Мостовая башня** | w189922987, 55.79079, 37.76550, 18 × 16 m, az 9° | 0 – 9 square with passage; octagon tiers 9 – 20; tent roof and eagle to 28 E | brick with white columns, tile bands, walk-round balcony | S E |
| Передние / Задние ворота | w39251764, 55.79177, 37.76331, 20 × 5 m, az 8° ; w306630336, 55.79239, 37.75930, 20 × 7 m, az 7° | 0 – 8, tent roof to 17 E | white, **three arches** (one wide, two narrow) with a hanging pendant, tent of green tiles | S N |
| Чугунная арка | w309523738, 55.79072, 37.76377, 12 × 5 m, az 96° | 0 – 7 | three-bay **black-green cast iron**, eagles | S N |
| service wings | w39251563, 55.79171, 37.75911, 67 × 11 m, az 7° ; w306630343, 55.79275, 37.76182, 133 × 13 m, az 98° ; w306630323, 55.79127, 37.75969, 97 × 21 m, az 97° | 0 – 5 / 8 | white and yellow barrack rows round the Tsar's court, green roofs | O |

**Must get right.** The strange picture of the cathedral grown into a white barrack: only from the east side the brick façade is free. The onions are dark and huge, not gold.

### 6.2 `izmailovo-kremlin` — «Кремль в Измайлово» (A)

**Facts.** 1998–2007, a wooden fantasy town by the vernissage market; church of St Nicholas, **wooden, 46 m**, one of the tallest wooden buildings of the country; Palace of the Russian Feast after 2005 [S w-izmkreml]. The most colourful place outside the centre: children and tourists come by metro.
**Position.** w127605811, 55.79431, 37.75057, 187 × 75 m, az 100°. OSM has the outlines, **no heights and few colours**.

| Object | id | size | h (E, V where said) | look |
|---|---|---|---|---|
| **Church of St Nicholas** | w127409786 | 28 × 26 | 46 S | dark logs, **stack of many tents and barrels, silver-grey shingle, small onions** like Kizhi |
| Palace (Трапеза, wedding hall) | w127409788 | 43 × 25 | 28, levels 6 | copy of Kolomenskoye: barrel roofs, onion gables, brown-red with yellow and green carving |
| White block with tents | w127409755 | 42 × 13 | 20 | white, green hipped roof |
| Pink block | w127409781 | 46 × 10 | 16 | pink with white, red roof |
| Tower house | w127409766 | 18 × 15 | 30, levels 6 | white, steep pyramid roof |
| Gate towers | w127409772, w306512272 | | 24, levels 4 | white, **red pyramid tents**, swallow-tail battlements |
| Small towers | w127409740, w127409744, w127409738 | | 14–18 | round and square, tents in green, red, blue scale |
| Walls | w127409782 (86 m), w127409777 (72 m), w127409780, w127409779, w127409783, w127409778 | | 6–8 | white stone below, painted wood above |
| Bridge | w306489854 | 71 m | | timber, on the pond side, carved bears at the end (N) |
| Vernissage halls | w72413004 | 103 × 54 | 8 | open wooden stalls with carved gables, painted signs |

Palette: white `#F0ECE2`, red `#B4473A`, green `#3F7D5C`, ochre `#D7A24A`, blue `#3E6C9E`, logs `#7A5637`, gold stars. A kit of ten pieces (tent, barrel roof, kokoshnik gable, balcony, carved column, battlement) repeats everywhere: build the
kit, then the town. **Must get right.** Crowded, tall and thin: roofs make two thirds of the picture. Lanterns, wooden market, no cars.

### 6.3 `izmailovo-hotels` — Гостиничный комплекс «Измайлово» (B, skyline)

1974–80, Burdin, Rabaev, Klimov, Putyatin: **five equal towers of 30 floors** for the Olympics of 1980, white cement panels and pylons [S w-izmhotel]. Alpha w72412496, 55.78985, 37.74953, 80 × 26 m, az 102°; Beta w72412555, 55.78961, 37.74763, 81 × 26 m, az 12°; Vega w39251585, 55.79050, 37.74721, 79 × 26 m, az 102°; Gamma-Delta w39251618, 55.79178, 37.74856, 168 × 30 m, az 18° (two towers end to end). h ≈ 95 E (30 × 3.0 + 5).
White vertical pylons `#DDDAD0` between brown glass strips, concave ends, letters «АЛЬФА», «БЕТА», «ВЕГА», «ГАММА», «ДЕЛЬТА» on the roof lit at night. Concert hall w25484682, 55.78945, 37.74760, 76 × 52 m, az 12°. From the metro bridge they stand as a white wall behind the painted kremlin: keep both in one view.

---

## 7. Кусково (and Кузьминки)

### 7.1 `kuskovo` — Усадьба Кусково (A)

**Facts.** Summer palace of the Sheremetevs; regular French park with marble statues, mirrored pond, pavilions, 26 ha today [S w-kuskovo]. Everything is low, pale and doll-like. **The axis:** pond (r173793, 646 × 642) → palace → parterre → Big stone orangery, az 28 (C).

| Object | id | from – to, m (E) | look | mark |
|---|---|---|---|---|
| **Дворец** 1769–75 | r9219896, 55.73529, 37.80762, 68 × 40 m, az 117° | plinth 0 – 2.5; main floor 2.5 – 8; attic floor 8 – 10.5; roof 13; pediment 14 | **timber, painted soft pink `#E8B7A2`** N with white; **three colonnaded porches**, the middle one with six columns and a carved pediment «ПС» under a crown; side ones with half-round lunette pediments; **curved ramps for carriages and white stairs with sphinxes** | S V |
| **Грот** 1756–61, F. Argunov | r9219900, 55.73504, 37.81041, 32 × 16 m, az 29° | 0 – 7, dome to 15 with lantern | ochre-yellow `#DDB56A` and white; 32 coupled columns, statues in eight niches; **ribbed green-grey dome with white rocaille ribs, round dormers**; wrought grilles like seaweed; mirrored in its own small pond w29693163 | S V |
| **Большая каменная оранжерея** 1761–63 | w38250710, 55.73820, 37.81039, 87 × 21 m, az 119° | centre 0 – 12, wings 6 | round-cornered middle hall with balcony, glass wings; pale yellow, white | S |
| Американская оранжерея | w70069022, 55.73760, 37.81230, 126 × 19 m, az 119° | 0 – 7 | long glass front, green roof | O |
| **Эрмитаж** 1765–67, K. Blank | w70069039, 55.73736, 37.80780, 14 × 12 m, az 30° | 0 – 13 | cross with **round corners**, niches with busts of emperors, dome with a statue of Flora N; pink-red and white | S N |
| **Голландский домик** 1749 | r9219901, 55.73691, 37.80559, 14 × 8 m, az 28° | 0 – 11 | **red brick with stepped gable**, white bands, on its own little pond | S |
| **Итальянский домик** 1754–55 | w70069020, 55.73521, 37.81123, 19 × 14 m, az 28° | 0 – 10 | small villa, pale yellow, balcony, balustrade | S O |
| Швейцарский домик 1870s, N. Benois | w70069080, 55.73589, 37.80671, 18 × 16 m, az 55° | 0 – 11 | chalet: lower floor painted as brick, carved wooden balcony; restored 2026 | S |
| **Церковь Спаса Всемилостивого** 1737–39 | w70069008, 55.73482, 37.80841, 14 × 10 m, az 119° | 0 – 18 | yellow and white, drum, **an angel with a cross on the dome** | S |
| Колокольня 1792 | beside it | 0 – 25 | wooden, three tiers, thin **gilded spire** N | S N |
| Кухонный флигель 1755–57 | w70069062, 55.73494, 37.80898, 37 × 13 m, az 118° | 0 – 8 | columns, arched windows, balustrade with vases; pink-white | S |
| Обелиск Екатерине II | w119490449, 55.73573, 37.80801, 4 × 4 m, az 28° | 0 – 7 | white marble N | O |

**Park.** Two clipped lawns with patterned beds, 60-odd white marble statues and busts on plinths (N) along alleys of clipped lindens, trellis walls, orange trees in tubs in summer, gravel `#CDBE9F`. **No cars, no lamps higher than 3 m.** In winter statues stand in grey wooden boxes (N) — a nice detail.
**Pond.** Huge flat mirror with a low grass edge and two stone lions at the water stairs (N); the palace seen across it is the postcard; opposite, the canal w165466992 (247 × 38) goes on to the horizon.
**Must get right.** Pastel wood, not stone: thin mouldings, sharp white. Generic treatment gave the church 7 m: wrong.

### 7.2 `kuzminki` — Усадьба Кузьминки–Влахернское (B)

Golitsyn estate by a chain of ponds; the main house burned in 1916 and its replacement is another building. Worth building: **Конный двор** w42277564, 55.68953, 37.78425, 108 × 44 m, az 9° with the **Музыкальный павильон** w82650751 in the middle (Gilardi, 1820s N): white-yellow, deep arch with a colonnade, two bronze-like groups of **horse tamers after Klodt** — reuse the
Anichkov horses of Petersburg; **Львиная пристань** w416588020, 55.68803, 37.78871, 13 × 11 m, az 161° (gate with cast-iron lions); **Круглая пристань** w416588964, 55.68704, 37.78836, 13 × 10 m, az 14°; Египетский павильон w82650712 (kitchen with Egyptian columns); main house w82650703; Влахернская церковь (yellow drum, blue-white, 0–30 E). Museum w162959682, 55.69019, 37.79381, 221 × 68 m, az 103°.

---

## 8. Сокольники, Преображенка, Ростокино

### 8.1 `sokolniki-church` — Храм Воскресения Христова в Сокольниках (A)

**Facts.** P. Tolstykh, 1909–13; plan a cross; **nine domes: the middle one gilded, eight black**; drums ringed by **intense blue Abramtsevo tiles**; the altar looks **south**; 960 m²; restoration finished before Easter 2026 with **the
façade left without plaster** [S w-sokol]. **Position.** w91208490, 55.79099, 37.67703, 51 × 42 m, az 161°, on the axis of the avenue from the metro to the park.

| Part (E, V 1999 pictures) | from – to, m | Detail |
|---|---|---|
| grey stone plinth, deep porches with thick short columns | 0 – 2 | |
| cross-shaped body, large smooth gables with keel tops | 2 – 17 | three tall windows in a frame on every arm |
| four corner drums, four small ones at the arms | 17 – 30 | narrow, blue tile belts |
| eight **black onions**, tight and pointed | 28 – 36 | dark `#23272A` |
| **middle: tall black tent with gold ribs**, drum, **gold onion** | 20 – 46 | total 46–50 E |

Wall colour: until 2024 pale green and white; **now bare brick after the restoration** (S says "unplastered"; the tint not seen: take light brown-red `#B07A62`, *check first*). Paved round, limes, tram loop, fountain. **Must get right.** Modern line: big plain walls, ornament only in bands.

### 8.2 `sokolniki-park` — Парк «Сокольники» (B)

Park r1333996, 516 ha (N). **Main gate** with white arches and letters, straight alley to the **Большой фонтан**, wheel, rosary, five radial просеки (dirt and asphalt under pines), wooden pavilions, a skating rink in winter. **Пожарная каланча** (55.7892, 37.6818): red-brick fire tower of 1884, ≈ 35 m E, white
bands, lantern: B, great street mark. Дача Лямина r11805352, 55.81243, 37.68172, 224 × 215 m, az 13°: C+.

### 8.3 `rusakov-club` — Дом культуры им. Русакова (A−)

K. Melnikov, 1927–29, restored 2015 [S w-rusakov]: one of the most famous buildings of the avant-garde. w45119508, 55.79129, 37.68733, 51 × 39 m, az 97°.
**V:** a wedge plan like a gear; ground floor smooth, with outside stairs up to a terrace; above it **three white boxes stick out over the street** (each ≈ 9 m wide, 6 m out, with sloping undersides, 8 – 17 m), between them two tall narrow glazed shafts set back; end boxes with
the words «Профсоюзы — школа коммунизма» restored on the front [S]. Side walls grey and brick-red. White `#E9E6DE`, windows thin dark steel. The plan and steps in OSM (39 × 26, 25 × 25 brick) help. h ≈ 18 E.

### 8.4 Преображенка and Черкизово

* **Преображенская свеча** w198560029, 55.79117, 37.71681, 9 × 9 m, az 96°: red-brick bell tower of the former Никольский единоверческий monastery on Преображенский Вал, white trim, h ≈ 40 E, with white walls, small towers and the Old Believers' prayer houses w198560027 beside it, next to the market: B (dates and author not checked).
* **Храм Преображения Господня** w359586243, 55.79556, 37.71107, 43 × 25 m, az 87°: rebuilt 2015 (N), yellow and white, pale-blue roofs, bell tower ≈ 45 E: B.
* **Илии Пророка в Черкизове** w52499760, 55.80027, 37.73440, 31 × 19 m, az 89°: 1690 (O), white, dark dome and a bell tower above a pond: B.
* **РЖД Арена** (Локомотив) 55.8036, 37.7412: bowl with four corner pylons and a white-red shell, 27 300 seats N: B.

### 8.5 `rostokino-aqueduct` — Ростокинский акведук (A)

**Facts.** F. Bauer, 1783–84; **356 m, 21 arches, up to 15 m high**, white limestone; footbridge since 2004–07 with a decorative roof and lights; restoration since March 2025 [S w-rostok]. Its people's name is Миллионный мост. **Position.** w44925120, 55.82892, 37.65561, 328 × 6 m, az 31°, over the Yauza by проспект Мира.
**Section.** Pier 2.5 m, arch span 8.5 m, spring 6 m, crown 11 m, channel wall 11 – 15 m with a thin cornice; piers with pointed cutwaters in the river; width 6 m (O) at the foot, 2.5 at the channel (E). A small **white pavilion with pediment at each end** (V).
Limestone `#DCD5C4` with grey-green damp at the foot. Meadow, birches, bicycle path, benches below; people walk **on top**: make the deck walkable. **Must get right.** Slim like a Roman one; a solid wall with arch textures is no good here.

---

## 9. From Цветной бульвар to Рижская and Савёловская

### 9.1 `army-theatre` — Центральный академический театр Российской армии (A)

**Facts.** K. Alabyan, V. Simbirtsev, 1934–40; the **plan is a five-pointed star**; 96 columns 18 m high stand around it; the planned statue on the roof was never made [S w-army]. **Position.** r5308329, 55.78279, 37.61380, 139 × 135 m, az 157°, **180 parts, 61 distinct bodies: build from them.**

| Part | from – to, m | plan | mark |
|---|---|---|---|
| star-shaped podium with wide stairs in dark granite | 0 – 5 | 138 × 135 | O V |
| **ring of columns** (90 in the data, 96 in the text), square-faced with star section, wheat capitals | 5 – 27 | 2 × 2 | O S |
| walls behind them | 5 – 27 | 115 × 110 | O |
| entablature | 27 – 32 | 134 × 131 | O |
| star roof | 32.5 – 38 | green sheet | O |
| second star with loggias | 38 – 52 – 61 | 65 × 61, then 58 × 51 | O |
| low pyramid roof | 62 – 75 | 51 × 50 | O |
| turrets | 62 – 71 – 77 | 19 × 18, 13 × 12 | O |
| lantern of thin columns with cap | 77 – 90 | | O |

Columns white `#EDE8DC`, walls behind warm ochre `#CDA66B` (V), plinth `#4B4442`, roofs grey-green `#7F9C8E` (O `#68AF9D` is too fresh). Suvorov statue on the square, Екатерининский парк with a pond behind. No parking on the stairs. **Must get right.** Points of the star in plan: a viewer sees a sharp edge towards him, not a flat front; from the air it is a star.
**Музей Вооружённых сил** r2792560 next door: white block of 1965, open yard with **tanks, guns, aircraft, missiles**: B, 30 instanced machines.

### 9.2 `mosque` — Московская соборная мечеть (A)

New building 2015, I. Tazhiev; six floors; **dome 46 m high, Ø 27, gilded with 12 kg of leaf; two main minarets 78 m** [S w-mosque, msk1.ru of 26 Oct 2026; news of the opening in 2015 gives 72] (take 78), a small minaret with the old crescent over the historic corner; Canadian marble; roofs blue-green; minarets shaped after the Spasskaya
tower and Syuyumbike [S w-mosque]. **Position.** w128264422, 55.77900, 37.62699, 67 × 51 m, az 87°; O no heights.
Steps (E): body 0–22, cream-white marble `#E9E1D0` with turquoise tiled bands `#3C8C93` and pointed windows; small gold corner domes to 28; drum 22–30; **gold onion-like dome 30–46**; minarets: square 0–30 white, octagon 30–50, steep green-blue tent with gold ribs to 72, crescent 78.
Madrasa w128264423. Marble yard, black fence; on feast days thousands of people. **Night:** gold and white. The kit model `mosque` of Petersburg gives arches and tiles, not the form.

### 9.3 `olimpiysky` — Комплекс «Олимпийский» (B, unfinished)

The bowl and pool of 1980 were demolished in 2019–20 [S w-olimp]. **State 27 Oct 2026:** ≈ 80 % ready, four buildings, three on one platform; concert hall on the 50 m level, indoor running track on 41 m, opening promised for 2027; "the main building keeps historical features" [S msk1-olimp]. Outlines: w23170575, 55.78103, 37.62641, 219 × 186 m, az 178°; w1473904237 229 × 117; w1473904238 146 × 60.
**Proposal:** the finished volume — an oval drum 219 × 186, h ≈ 60 E, **vertical white ribs like the old bowl**, glass between, terraces of green on the platform. Mark as uncertain; look at the new pictures before building. Not a building site, not the old arena.

### 9.4 `rizhsky` — Рижский вокзал (A)

S. Brzozowski, 1897–1901, Russian style; clock over the main door; closed 2023–24, for sale since 2026 [S w-rizhsky]. **Position.** r15686538, 55.79290, 37.63262, 196 × 28 m, az 176°.
**V.** Three high blocks joined by lower wings, 196 m: middle 0–12 with **steep dark mansard to 20**, big **kokoshnik gable with a round ornament**, three arched doors, coupled round-arched windows with carved frames; end blocks with small **corner tent turrets**; wing windows in threes. **Pale turquoise-green `#9FC3AE`, white lace `#F2EFE6`, roof `#4B5553`.**
The most sugar-like of the stations. Square with a flower bed; tram; the Крестовский flyover behind. The **railway museum** with 60 engines on the tracks to the north [S]: B, 10 engines instanced.

### 9.5 `belorussky` — Белорусский вокзал (A)

I. Strukov, 1907–12, neoclassicism with modern; two wings that meet at an angle on the square of Тверская Застава [S w-belor]. **Position.** r1440812, 55.77607, 37.58081, 357 × 116 m, az 43°, 176 parts, usable up to 20 m.
**V.** Left: big **round-arched glass wall with a clock** between **two square towers with stepped belfries**; right: second entrance under a low round dome; between them a long wing with columns and arched windows, statues and vases, second floor with a mansard (O 13–20).
O heights: ledges in steps of 0.5 m from 13 to 20 are real mouldings of the towers. Tower tops in O 20.5–27: on the photograph they are higher than the arch (≈ 30 m): raise by 15–20 %, check. **Pale mint-blue `#A9C7C4` with white order**, roof grey. In front: Gorky statue in a round lawn (returned 2017 N), tram ring, white tents of Aeroexpress; heavy traffic on the bridge.
* Next to it: **Старообрядческий храм Николы у Тверской заставы** r1394963, 55.77780, 37.58570, 37 × 35 m, az 13° (1914–21 O, A. Gurzhienko N): white Novgorod-like church with a dark helmet dome and tall bell wall, ≈ 30 m: B. **Белая площадь** offices: glass, C.

### 9.6 `savyolovsky` — Савёловский вокзал (B)

r1519141, 55.79441, 37.58813, 75 × 23 m, az 89°. Opened 23 Mar 1902, A. Sumarokov; one floor, two in the middle; second floor on all wings since 1992; a **30 m water tower** of the same years stands beside [S w-savel]. Simple yellow `#E8C982` with white frames, metal grey roof, clock, red letters. Under the flyover of the TTK. Water tower: brick octagon with a wooden drum, B.

### 9.7 Other known things in this belt

| slug | place | tier | position | what to draw |
|---|---|---|---|---|
| `obraztsov` | **Театр кукол им. Образцова** | B | r13670814, 55.77411, 37.61437, 57 × 46 m, az 176° | 1970 concrete front with the **clock of twelve little houses with animals** (V. Shakhovskoy, D. Shakhovskoy N): every hour a door opens: build the clock as a real moving object. Outer side of the Garden Ring |
| `armenian-cathedral` | **Армянский кафедральный собор** | B | r15544246, 55.78822, 37.62138, 38 × 33 m, az 107° | 2013, red-brown tufa `#B35642` (O), 17 parts to 30 m but tag `height=4`; central drum with a **pointed cone roof**, main cross ≈ 57 m N, chapel and museum round a court |
| `metropolitan-philip` | Митрополита Филиппа | B | r6496989, 55.78092, 37.63092, 39 × 32 m, az 95° | M. Kazakov 1777–88 N: rotunda with a big drum and dome, yellow-white, in the shade of the Олимпийский |
| `trifon` | Трифона в Напрудном | B | w108149013, 55.78830, 37.62673, 13 × 8 m, az 60° | about 1500 N: tiny white-stone cube with a helmet dome and three-lobed gables, behind a wall |
| `vasnetsov` | Дом-музей Васнецова | B | w45627008, 55.77673, 37.62608, 25 × 16 m, az 6° | 1894, **fairy-tale log and white house** with a steep tower room, tiles |
| `sklif` | Склифосовского / Странноприимный дом | A− | r16374682, 55.77505, 37.63591, 521 × 313 m, az 12° | Garden Ring front: **half-circle double colonnade** of Quarenghi, 1792–1807 N: pale yellow `#EBD9A8`, white columns, green dome over the church, lawn court behind an iron fence; shared with the centre file |
| `aptekarsky` | Аптекарский огород | B | r14212255, 55.77840, 37.63544, 302 × 276 m, az 100° | palm house of the 1890s, white iron; pond, old larch |
| `bakhmetevsky` | **Бахметьевский гараж** — Еврейский музей | B | w29070592, 55.78927, 37.60805, 203 × 55 m, az 102° | Melnikov 1926–27, Shukhov trusses N; **parallelogram plan with saw-tooth ends**, brick gates with round windows, letters |
| `butyrka` | Бутырский замок | B− | r12701394, 55.78451, 37.59401, 167 × 148 m, az 152° | M. Kazakov 1784 N: red-brick square with four round corner towers, church in the middle w46739103; surrounded by houses, seen in gaps |
| `zuev-club` | **ДК им. Зуева** | A− | w36735528, 55.77898, 37.59028, 68 × 23 m, az 134° | I. Golosov, 1927–29 [S w-zuev]: **glass stair cylinder on the corner cut by a horizontal slab**, 5 floors; grey render; O levels 1 and pink colour are wrong; h ≈ 20 E |
| `tikhvin-alekseevskoe` | Тихвинской иконы в Алексеевском | B | r17704848, 55.81816, 37.64430, 49 × 35 m, az 105° | 1676–80 N: red-white five domes with green tiles, by проспект Мира |
| `oruzheiny` | МФК «Оружейный» | B (skyline) | r2139294, 55.77365, 37.60558, 133 × 88 m, az 78° | **148 m O**, on the Garden Ring, pale stone-faced stepped tower in the spirit of the sisters, 17 parts usable; the street front shared with the centre file |
| `pekin` | Гостиница «Пекин» | — | r2142863, 55.76864, 37.59309, 107 × 90 m, az 38° | on the Garden Ring: centre file |

---

## 10. Ленинградский проспект

A ten-lane avenue with boulevards of old lindens on both sides; from Белорусская to Сокол every second house is known. Stalin-era fronts: 8–9 floors, cream tile, two-floor stone base.

### 10.1 `hippodrome` — Центральный Московский ипподром (A)

I. Baryutin, S. Kulagin 1889–94, rebuilt 1951–55 by **I. Zholtovsky** in a Palladian manner [S w-ippodrom]; the restored building opened in September 2026 [S bfm]. **Position.** main stand r14998371, 55.77890, 37.55946, 198 × 50 m, az 23°; the ground r1788141 is not a building (775 × 715, ovals of sand and grass).
**V (452894, 645364).** Long yellow front to Беговая: rusticated lower floor, order of pilasters, in the middle a **stepped tower: square, then a round colonnaded lantern, then a needle spire**, rearing horses on the corners, sign «ИППОДРОМ 1834»; south end = **temple front**: eight giant Corinthian columns, relief pediment, sculptural attic with a
**quadriga** and single horses above 20 m [S height]; urns and small obelisks along the cornice; to the track side: tiers of seats under a light roof on thin columns.
Steps (E): base 0–6, order 6–17, cornice 18, attic 22, tower square to 30, lantern to 40, spire to 55. Warm yellow `#E2B871`, white order, bronze-dark horses. Trotting horses on the track are a lovely extra: the carriage gait shader exists.
**Must get right.** The end portico with horses is the famous view, from the third ring and the lane.

### 10.2 `petrovsky-palace` — Петровский путевой дворец (A)

**Facts.** M. Kazakov, 1776–80, stop of the tsars before Moscow; "Gothic" with old-Russian and classical parts; brick painted **red**, trim of white stone tinted yellowish-pink; round hall under a big dome covered with white tin, drum with lancet windows; low curved wings close a round court with two watch towers at the gate [S w-petrovsky].
**Position.** r7783092, 55.79336, 37.55180, 164 × 162 m, az 137°; main house r7783101 49 × 43, drum 28 × 28, dome Ø 19.

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| ground floor | 0 – 5 | white rustic, pointed windows | V |
| **porch**: two pairs of **fat pitcher columns**, pointed arch with a **hanging stone pendant** between | 0 – 7 | | V |
| upper floors with **white pointed window frames, zigzag and stars** | 5 – 14 | corner half-columns in clusters | V |
| parapet with pinnacles | 14 – 16 | white | V S |
| drum with lancet windows | 14 – 20 | 28 × 28 octagon-like → Ø 19 | O |
| **dome**, low, white-grey ribs | 20 – 27, spire with ball 31 | | S E |
| curved wings | 0 – 6 | red, pointed arcade; crenellated wall | O V |
| two **gate towers**, round, with white domed caps and battlements | 0 – 14 | 9 × 9 | V O |

Red `#B0493A`, trim `#EFE3CF`. Court: cobbles and a round lawn with a vase. Hotel, no cars in the court. **Must get right.** Lace: the white pointed frames are a third of the wall.

### 10.3 `vtb-arena` — ВТБ Арена — «Динамо» (A)

D. Manica after E. van Egeraat; 27 Nov 2018; stadium named after Lev Yashin 25 716 seats, ice arena 10 523, in one shell; stadium 55 m, small arena 35 m [S w-vtb, en-vtb]. **Position.** r11033475, 55.79131, 37.55984, 291 × 174 m, az 46°.
A long **silver whale**: smooth double-curved roof `#B9BEC2` of metal panels rising to 55 at the west; on Ленинградский side a cut with glass; **the old Dynamo wall of 1928 with reliefs of athletes and pilasters kept as the base on the west side** (N, sources only hint). Blue light at night (N). Metro «Динамо» vestibules w568573481, 55.79043, 37.55665, 34 × 23 m, az 128° and r13782889, 55.78905, 37.55976, 34 × 23 m, az 128°: two temples with **relief friezes of athletes**
by E. Janson-Manizer (N), D. Chechulin 1938, columns, marble: **B+, everyone comes out here**. Statue of Yashin, square with fountains; no cars.

### 10.4 `begovaya-34` — Дом авиаторов, «дом на ножках» (A−)

A. Meyerson, 1973–78 [S ruwiki-bega, search text]: **130 m long house on 40 slanted legs in 20 pairs**, 13 floors above. w185283573, 55.78372, 37.56436, 127 × 21 m, az 38°. Legs 0–8 m (E), tapering down, raw concrete, V-shaped in section view; three **oval stair towers** at the back; long loggias, grey panels overlapped like scales. h ≈ 50. `#A9A69D`. The ground below is open: people walk under it.

### 10.5 `azhurny-dom` — Ажурный дом (A−)

A. Burov, B. Blokhin, 1939–40: six floors of big blocks, kitchens' loggias behind **cast concrete lace screens after drawings by V. Favorsky**, pilasters tinted like marble with medallions, convex balcony grilles, shops below, U-plan [S w-azhur]. w160527109, 55.78407, 37.56640, 61 × 36 m, az 128°. A flat façade with one excellent texture: leaf ornament panel 1.2 × 2.4 m, alpha-cut, with depth 0.3 m. Cream-pink-grey `#CFC0B0`.

### 10.6 `triumph-palace` — Триумф-Палас (A, skyline)

**Facts.** 2001–06, "Tromos" (Trofimov and others); **264.1 m, roof 216.1, spire 48 m**, 57 floors, nine sections on a five-floor base; travertine and porcelain tile [S w-triumph]. The eighth sister in fake. **Position.** r2138132, 55.79820, 37.52070, 262 × 107 m, az 10°; O steps with levels × 4 m:

| Step | top, m | plan |
|---|---|---|
| arcaded white base with shops | 20 | 262 × 107 |
| wings, falling outwards | 60, 76, 96, 112 | blocks ≈ 25 × 25, each with a 4 m crown |
| middle blocks | 160, 184 | |
| tower | 184 – 200 (19 × 18), 200 – 220 (11 × 11) | corner turrets |
| crown | – 231 (7 × 7), – 242 (5 × 5), – 253 (3 × 3), **– 264.1 needle** | grey |

Beige-brown `#B79A7C` and cream `#DDCDB2` tiers, white pilaster strips, greenish glass attics `#7E9A93`, grey thin spire **without a star** (V, Commons picture). **Night:** warm uplight on every ledge. Seen from Сокол, Ходынка, the river terminal.

### 10.7 Аэропорт, Сокол, Ходынка

* **Метро «Аэропорт»** and **«Сокол»** vestibules of 1938 (Сокол: twin round pavilions with arcade, w157617245 31 × 21 and r8095654 27 × 15 O): B, small.
* **Храм Всех Святых на Соколе** (B): w48125186, 55.80389, 37.51403, 48 × 26 m, az 69°. 1733–36 N: orange-red and white Baroque, five small domes, bell tower ≈ 35 E, half sunk by the road.
* **Посёлок «Сокол»**: 1923 garden village, 114 wooden cottages in lime streets (N): C+ with the right generic: log and plank houses, gardens, crooked streets, no towers.
* **Гидропроект** (B, skyline): r2018324, 55.80770, 37.50546, 128 × 87 m, az 57°. **104 m, 27 floors**, 1965–68, Yakovlev, Dzhevanshirova; black and mirror bands with silver vertical ribs, on a 3-floor podium; **the whole front is an LED screen since 2012** [S w-gidro]. At the fork of Ленинградское and Волоколамское: the exact end of the view up the avenue. Give it a slow moving screen at night.
* **Гостиница «Советский» / ресторан «Яръ»** (B): r1275698, 55.78481, 37.57000, 115 × 87 m, az 39°; orange-cream with white order, 1910 and 1950.
* **Комбинат «Правда»** (B−): r7809897, 55.78771, 37.58179, 148 × 51 m, az 31°, 1930–35 P. Golosov (N): ribbon windows, rounded glass stairs.
* **Ходынское поле**: park of 2018 with hills, playground, white metro ЦСКА statues. **ВЭБ Арена** (A−): stadium r3868693, 55.79141, 37.51611, 210 × 164 m, az 162° (grounds r3868694), 30 114 seats, 2016, D. Bush, A. Bokov [S w-veb]; dark-blue-red-grey block with **four corner houses**; at the south-west corner O gives a
  round body Ø 38 with **38 levels, 142 m** [S: realty.rbc.ru, 2016, on the building works; the 170 m came from one encyclopaedia text and nobody confirms it], called Golden Tower, "in the form of the UEFA Cup". *Its crown was not seen: look at a photograph before modelling.* **Мегаспорт** r7903975, 55.78660, 37.53997, 265 × 217 m, az 38°: glass drum, O to 40 m: B. **«Парус»** r2138189, 55.78261, 37.53185, 175 × 21 m, az 83° (B, skyline): 25 floors, half-moon sail: O gives 13 slices, each shorter: 171 m at the
  foot to 28 m at the top: blue-white wedge. **Авиапарк** r3789959: huge mall, C, with old aircraft gone.
* **Alcon** towers, **«Монарх»**: §14. **Музей русского импрессионизма** w160527076, 55.78039, 37.57026, 33 × 21 m, az 154°: round former sugar silo with metal mesh, Ø 20, h 15 E: B−.

---

## 11. The water and the north-west

### 11.1 `river-terminal` — Северный речной вокзал (A)

**Facts.** A. Rukhlyadev, V. Krinsky, 1933–37; a stone ship: **75 m with spire, front 150 m, spire 27 m**; galleries with **150 four-sided columns of white Tarusa stone**; plinth red granite, main portals grey-green diorite; **24 majolica discs Ø 1.5 m** by
N. Danko; four statues at the foot of the tower; clock with chimes; gilded star of 1935; two fountains (dolphins; polar bears and geese); restored, open since 5 Sep 2020 [S w-river].
**Position.** r3570365, 55.85112, 37.46714, 144 × 36 m, az 161°; long side parallel to the Химкинское водохранилище (water to the west). O: levels only: 7 (15 × 15), 11 (6 × 6), 13 (4 × 4), 16 (1 × 1).

| Part | from – to, m | Detail | mark |
|---|---|---|---|
| red granite plinth, wide stairs to park and quay | 0 – 1.5 | on the quay side one floor more | S V |
| lower gallery, **square columns** every 3.6 m | 1.5 – 7 | open walk all around, 2.5 m deep | V |
| upper gallery, **round-headed arcade** on slim columns, balustrades | 7 – 13 | set back; round "bow" ends with fountains | V S |
| flat roof terrace with balustrade | 13 – 14 | walkable | S |
| **central risalit**, dark stone, three tall arches; on the four piers three majolica discs each (12 to each side) | 0 – 17 | 24 wide | V |
| tower base, arcaded, four statues at the corners | 17 – 27 | 15 × 15 | V S |
| tower with columns and naval emblems, clock on four sides | 27 – 48 | 9 → 6 | S V E |
| **spire with ship-like lattice, gilded star in a ring** | 48 – 75 | 27 | S |

White `#EFEAE0`, stone `#5E6460`, gold. **Around:** park with straight alley of poplars and lawns, lamps = bouquet of globes on stone pedestals (V 37410), quay with moored three-deck ships and the «Восход» boats: use the boat system. Night: warm, spire bright. No cars.
**Must get right.** Lightness: 80 % of the front is air. Not a wall with columns painted on.

### 11.2 `tushino-museum` — Музейный комплекс ВМФ (B)

**Подводная лодка Б-396 «Новосибирский комсомолец»** w122743551, 55.85245, 37.45648, 86 × 8 m, az 172°: project 641Б, black, 86 m (D), conning tower amidships, steps and gangway: reuse the kit's `submarine-s189` with a longer hull. **Экраноплан А-90 «Орлёнок»** w122743553, 55.85160, 37.45628, 59 × 33 m, az 92°: 58 m long, wing 31.5 m (N; O 59 × 33): grey-white
flying boat with a high T-tail, one big propeller on the fin, two nose turbines: a unique toy for the player. Small craft «Скат» w122743552, 55.85152, 37.45485, 19 × 8 m, az 70°. They lie on the shore of the Химки reservoir, park Северное Тушино.

### 11.3 `lukoil-arena` — «Лукойл Арена» («Спартак») (A)

AECOM / Dexter Moren, 2010–14; 45 360–45 496 seats; **Gladiator** before the entrance, A. Rukavishnikov, 24.5 m with pedestal (other texts: 12 m figure); brothers Starostin group [S w-lukoil]. Building r4006875, 55.81783, 37.44028, 237 × 195 m, az 167° (grounds r4006864).
Rounded box, **skin of thousands of rhombic metal cassettes** in red-white-silver, changes light at night to the colours of the playing team (N); h ≈ 52 E; flat pale roof with a rectangular opening over the 105 × 68 pitch (N). Red bands and rhombus of Spartak, huge letters «ЛУКОЙЛ АРЕНА». Square paved, metro «Спартак» in front. The old airfield beside is being filled with towers.
**Must get right.** The diamond pattern: one instanced rhombus 2.4 m or a texture with relief.

### 11.4 `zhivopisny-bridge` — Живописный мост (A)

**Facts.** 2004–07, chief engineer V. Kurepin, capsule N. Shurygina; a cable-stayed bridge hung from one steel arch, the road runs under it; **length 1 460 m, main span 409.5 m, deck 37 m wide, ≈ 30 m above the water; arch span 182 m, 90 m high, structure 105 m; 72 cables; glass capsule 33 × 24 × 13 m under
the crown** [S w-zhiv]. Deck w157471733, 55.77588, 37.44254, 1434 × 129 m, az 57°; arch r7712053, 55.77628, 37.44333, 156 × 44 m, az 139°.
**Geometry.** The arch stands square across the deck (O: arch az 139, deck az 57 in the middle, a wide curve); the deck lies almost *lengthwise* over the river and the arch has its feet on the two banks (N, check on a map), 182 m apart, box section ≈ 4 × 4 → 3 × 3 m (E), slightly flattened parabola. Cables in two bundles, from the arch's shoulders to both edges of the deck, forming **two crossing twisted fans**.
Capsule: silver-grey egg with a belt of glass, hung in a steel cradle, never opened (N). **Red `#C8322B`** arch and deck beam, cables red (V? check: sources do not give the tint), 8 lanes.
**Must get right.** The twist of the cable fans; the arch does not touch the deck. Also in the south-west file (§10.7 row): build once.

### 11.5 Покровское-Стрешнево, Братцево, Тушино, Химки

* **Усадьба Покровское-Стрешнево** (B): main house w104264562, 55.81531, 37.47199, 77 × 38 m, az 37°, tagged `construction`: restoration of the 2020s; **pink-red brick wall with Gothic-Russian towers** along the road, white classical house with wooden upper floors, "castle" with round corner towers and red battlements (1880s, N); church r8786488, 55.81468, 37.47171, 23 × 20 m, az 78°: small, yellow-white; orangery w163383965. State of works unknown: draw finished.
* **Усадьба Братцево** (B): w23146719, 55.84851, 37.39782, 73 × 44 m, az 11°, yellow-white villa with a dome belvedere above the Сходня, A. Voronikhin's school (N); **ротонда** w168923032, 55.85011, 37.39407, 10 × 10 m, az 80°: round gazebo of eight white columns on the edge.
* **Сходненская ГЭС** w544516659, 55.83529, 37.43077, 39 × 27 m, az 155°: small Stalin-era power house with columns, water step: B−. **Шлюзы № 7 and 8**: §13.
* **Северные ворота**, cable car over the reservoir… **Химкинский мост** §13.

---

## 12. Other B objects in the north

| slug | place | position | what to draw | mark |
|---|---|---|---|---|
| `botanical-lab` | **Лабораторный корпус** of the Главный ботанический сад | r17802943, 55.84427, 37.58991, 97 × 43 m, az 92° | 1950s palace, I. Petrov's garden plan; **66 parts to 22.5 m, usable**: white-yellow, columned loggia, winter garden, long pool with lilies in front | O S |
| `botanical-glass` | **Новая оранжерея** | w54265950, 55.83493, 37.59499, 64 × 62 m, az 152° | two glass **pyramids/waves, 33.6 m**, 9 000 m², 1992–2016; second wing w54265949; blue-green glass, white steel | S |
| `botanical-stock` | Фондовая оранжерея | w54265947, 55.83406, 37.59701, 139 × 65 m, az 47° | long gable glass houses, white | O |
| `japanese-garden` | Японский сад | NE part of the garden | pagoda of 13 stone tiers, red bridge, two wooden pavilions, sakura that flower in early May; K. Nakajima | S N |
| `medvedkovo` | **Покрова в Медведкове** | w26233885, 55.86525, 37.63807, 22 × 16 m, az 62° | 1634–35 N: **tall white tent on red-white kokoshniks**, side domes green; h ≈ 40 E; O levels 1 wrong; one of the finest tents left: A− for lovers of churches | O N |
| `sviblovo` | Усадьба Свиблово | r13110742, 55.85306, 37.63174, 195 × 172 m, az 18° | yellow house, white-red church, on the Yauza bank | O |
| `leonovo` | Ризоположения в Леонове | w153263321, 55.84161, 37.64426, 24 × 17 m, az 89° | 1719 N, small, white-yellow, tall thin drum | N |
| `altufyevo` | Усадьба Алтуфьево | r17590149, 55.90825, 37.58540, 184 × 107 m, az 114° | pond, house with columns, church 1760s | N |
| `timiryazevka` | **Тимирязевская академия, 10-й корпус** | r9464126, 55.83301, 37.54990, 62 × 31 m, az 159° | N. Benois, 1865 (O): dark-red with white, **clock turret, bent glass window panes**; round lawns in front, century-old park; old steam-tram square | O N |
| `mikhalkovo` | Усадьба Михалково | r10045084, 55.84175, 37.51819, 126 × 84 m, az 113° | red Gothic towers and battlements, V. Bazhenov circle N; on Головинские пруды | N |
| `grachyovka` | Грачёвка | r14206919, 55.86561, 37.50776, 211 × 175 m, az 123° | white palace of 1900 "like Monte Carlo", L. Kekushev N; big dome, statues | N |
| `vladykino` | Рождества Богородицы во Владыкине | near МЦК «Владыкино» | red-white church by the flyover | N |
| `perovo` | Знамения в Перове | w415648730, 55.74310, 37.77301, 13 × 12 m, az 155° | 1705 N, white Baroque tier, O height 10 wrong ≈ 28 E | O |
| `vysokiye` | Вознесения / Введенский храм Вешняки: **Успенская церковь в Вешняках** | not found by name | 1644–46 N, white tent church by the railway | — |
| `solunsky` | Димитрия Солунского, Благуша | w425338603, 55.78128, 37.73157, 55 × 32 m, az 78° | 1911, white and red, black roofs | O |
| `prison-hospital` | Матросская Тишина, Введенские горы | | plain red-brick: C | |
| `vdnkh-184` | Дом на проспекте Мира, 184 | w531322405, 55.82810, 37.65022, 104 × 62 m, az 31° | Stalin-era 11 floors with **corner towers and statues**, 1950s, opposite Worker and Kolkhoz Woman; B front: big pylon arcade | O N |
| `korolev-house` | Дом-музей С. П. Королёва | r2110469 | two-floor villa in a garden | N |
| `metro-vdnh` | Метро «ВДНХ», южный вестибюль | r1344024 39 × 38, 55.82229, 37.64143 | round drum with dome, 1958: B−, first thing visitors see | O N |
| `metro-rizhskaya` | Метро «Рижская» | r14987627 38 × 38 | glass and concrete disc | O |
| `metro-alekseevskaya` | Метро «Алексеевская» | r1333246 38 × 37 | domed drum | O |
| `metro-rechnoy` | «Речной вокзал», «Водный стадион», «Войковская», «Сокольники», «Измайловская» | w24513859/60, w28709572, w57383896 | 1964 glass boxes with a flat roof, 31 × 22: one kit model for all | O |

---

## 13. Bridges, MCC and MCD

### 13.1 Bridges

The engine's bridge builder draws the deck, piers and railing from data; the column "own part" says what the builder adds.

| Bridge | id, box | own part | tier |
|---|---|---|---|
| **Живописный** | §11.4 | arch, cables, capsule | A |
| **Электрозаводский** 1954 | r12893317, 261 × 38 | grey granite, low arches, cast railings with stars and wheat | B |
| **Лефортовский** 1777 | w486562967 | three white-stone arches | B |
| **Матросский** 1956 | w538433000 | granite, metal arch | C+ |
| Салтыковский, Преображенский **metro bridge** r11331274 | | white covered gallery with windows: metro trains visible over the Yauza (1965 N) | B |
| **Высокояузский** 1963 | r1839401 | arch, granite; three bridges in one view below Андроников | C+ |
| Костомаровский | w538142148 | concrete arch of 1941 | C+ |
| **Андроников виадук** (railway, 1865 N) | near 55.7476, 37.673 | brick and stone arches over the Yauza valley, trains above | B |
| Новоспасский | w533065240, 437 × 46 | three steel arches, 1911 / 2000 | C+ |
| **Самотёчная эстакада** | r2881539, 676 × 42 | slim concrete, single posts, 1960s | C+ |
| Крестовский путепровод | r19051227, 443 × 45 | by the Rizhsky station; two old water towers stood there: gone | C |
| Северянинский путепровод | r3580825, 638 × 40 | | C |
| Рижская эстакада | r5385174, 430 × 59 (its OSM name says «Новорижская») | | C |
| **Тверской путепровод** | r6050383, box from the extract | 1904, modern-style iron rail and lamps at Belorussky [S w-savel mentions it] | B− |
| Ленинградский мост (канал) | w180712383, w180712385 | 1937 / rebuilt 2010s; **four pylons with ships N**: check | B |
| Химкинский мост | r7657802 | concrete arches, 1937 | C+ |
| Строгинский мост | w400154529, 575 × 36 | metro under the road: glass side | C+ |
| Хорошёвский мост and МЦК steel arch next to it | w157471736 | old steel truss arches of the ring railway, 1907 N | B |
| Ульяновская эстакада r5365048, Олений мост w165542762, Спасский мост w45555237 | | | C |
| **Канал имени Москвы, шлюзы № 7 и № 8** near 55.8335, 37.4600 (not looked up by id) | | towers with columns and small statues, gates; the Volokolamsk road passes **under** the lock in a tunnel | B |

**Богатырский / Ростокинский**: aqueduct §8.5.

### 13.2 Московское центральное кольцо (MCC)

Ring of 54 km with 31 stations, opened 10 Sep 2016; **red-grey «Ласточка» trains every 4–8 min** (N): a moving train on it is worth more than any station. The old stations of 1903–08 stand beside the new ones:

| Historic station | position | tier |
|---|---|---|
| Андроновка | w241752897, 55.74116, 37.73271, 33 × 14 m, az 17° | B: brick modern-style with white frames, A. Pomerantsev N |
| Лефортово | w241752894, 55.76205, 37.74576, 21 × 11 m, az 180° | B |
| Белокаменная | w61411451, 55.82934, 37.70012, 36 × 11 m, az 121° | **B+: in the forest of Лосиный Остров, white ghost** |
| Казарма | r19002019 (1908) | C+ |

One **kit for all** (1908): yellow silicate brick walls, white stone corners and arched window frames, dark sheet hipped roof, wooden eaves brackets, round water tower. **New stations:** kit of two: (a) steel-and-glass overpass gallery with stairs and lifts, two platforms 150–200 m with light canopies; (b) larger hub with a hall:
Ростокино, Ботанический сад (w104485523 30 × 13, curved roof), Локомотив, Измайлово, Окружная (r17474916 202 × 59 with the MCD hall), Владыкино, Лихоборы, Коптево, Балтийская, Стрешнево (r21624113 136 × 57), Панфиловская, Зорге, Хорошёво, Шоссе Энтузиастов, Андроновка, Нижегородская (w734830090 134 × 44, w1163998589 201 × 59).

### 13.3 Diameters (MCD)

New stations are one family: **white-grey platform canopies with a thick white edge, blue-orange-green line marks, glass hall in the middle**. Worth a second look: Белорусская MCD-1 hall r16646551; Савёловская, Дмитровская; **Рижская MCD** r5385143, w1370312391; Площадь трёх вокзалов r16164867 (55 × 40, with a covered walk to Казанский); Электрозаводская; **Восточный вокзал**
r18154818, 55.80296, 37.74730, 64 × 36 m, az 179° (2021, white swoop, high-speed station: B−); **Лосиноостровская** r1516939, 55.86308, 37.68326, 52 × 16 m, az 41° (**old wooden-like modern station 1900s**, B−); Щукинская/Стрешнево hub w567601120, w567601134 (glass, 15–18 levels O).

---

## 14. New towers and chimneys (skyline, all of them B− or C)

They are not famous, but the horizon of the north consists of them: without them the Ostankino tower stands in a field. The generic builder must know the height; no hand model, one **kit "tower-new"** (slab / square / twin, glass or
panel in two colours, flat top with a lit frame, 40–60 floors). Heights O unless marked.

| Tower | position | m |
|---|---|---|
| **Триколор** 1 and 3 (white-blue-red stripes, by проспект Мира) | w1389899517, 55.83442, 37.65797, 42 × 40 m, az 20° ; w1389899518, 55.83546, 37.65820, 43 × 40 m, az 66° | 192, 58 fl |
| Триколор 4 (slab) | w52065636, 55.83434, 37.65966, 137 × 20 m, az 31° | 126 |
| **D1** | r13709632, 55.80877, 37.57865, 82 × 67 m, az 73° | 191, 60 fl |
| **Савёловский Сити:** Graphite / Crystal / Sienna / Silver | w1191738994, 55.80610, 37.57114, 36 × 23 m, az 164° ; w1191739013 | 190 `#625050` / 173.75 / 126.5 / 151.55 |
| Armstrong, Coltrane, Ellington, Whiteman (Summit / Савёловский) | r13035912, 55.80262, 37.59182, 70 × 50 m, az 156° ; w292381404, 55.80301, 37.59151, 54 × 26 m, az 66° ; r13035908, 55.80341, 37.59119, 70 × 50 m, az 156° | 155.65 ×3, 126.9 |
| **Режиссёр** (right beside ВДНХ: visible in the arch) | w1065800393, 55.83483, 37.63900, 125 × 111 m, az 105° | 176, 48 fl, 4 parts |
| Afi Tower (Свиблово) | w949332609, 55.84889, 37.65034, 53 × 29 m, az 174° | 182.4 |
| Indian (Тушино) | r17772294, 55.83065, 37.40068, 98 × 83 m, az 110° | 179.25 |
| **Alcon III** (Белорусская) | w920932692, 55.78527, 37.56811, 86 × 40 m, az 128° | 165.7, white and beige |
| **«Монарх»** (Беговая) | r2146655, 55.78363, 37.56016, 199 × 100 m, az 128° | 120, orange-grey stepped, 46 parts |
| «Оружейный» | §9.7 | 148 |
| «Домников» | §3.7 | 141 |
| «Корона Севера» | w107279200 | 138 |
| Ходынка towers | r9967488, r9967499, r13078919–21, r6156075 | 147.1, 150, 39–40 fl, 109 |
| Марьина Роща group «Эверест, Эльбрус, Монблан, Атлас» (ЖК MOD) | 55.812, 37.607–37.610 | 46–58 fl, **no height**: the two tallest 200 S (list of buildings over 100 m), others 160–190 E |
| three towers near 55.797, 37.6245 | w1065679314, w1065679318, w1583670877 | 44–55 fl, no height: 150–185 E |
| Park Tower (hotel, by the monorail depot) | r17955321, 55.82655, 37.57153, 60 × 54 m, az 92° | 25 fl ≈ 90 E |
| Измайловский | r6355520 | 37 fl ≈ 125 E |
| Башня 1, 2 | w1159857394, w1159857395 | 100 |
| Прео 8 | w387617423 | 106 |
| under construction near 55.830, 37.399 | | to 180 |

**Chimneys and cooling towers** — true Moscow skyline, seen in winter with steam; white and red bands on top: ТЭЦ-23 (Гольяново): **250 m** w53521351, w53521354 (55.8206, 37.771–37.773), 180 m w53521352, w53521353; ТЭЦ-11 (шоссе Энтузиастов) 180 m w53521340 (55.7517, 37.7318); ТЭЦ-21 (Ховрино) seven of 110–120 m
(55.891–55.8957, 37.504–37.511) (names of the plants N, heights O). Cooling towers 60–90 m with steam plumes: a cheap particle that says "Moscow winter".

---

## 15. C table: right height, colour and roof are enough

`C+` = generic body, but one detail by hand or by rule. One line each.

| Place | position | tier | hint |
|---|---|---|---|
| **Стена скорби** (Garden Ring / пр. Сахарова) | r19819961, 55.77017, 37.64246, 52 × 47 m, az 118° | **B** | on the ring itself; not in the centre file; bronze wall of faceless figures, 30 × 6 m, G. Frangulyan 2017 (N, O date); passages through it; dark `#4A443A` |
| Внешэкономбанк (пр. Сахарова) | w130850432, 55.77213, 37.64481, 160 × 53 m, az 35° | B− | 1980s stepped gold-brown mirror glass |
| **Мартина Исповедника** (Таганка) | r12555469, 55.74361, 37.66021, 68 × 35 m, az 63° | B | R. Kazakov, 1791–1806 N: "little St Paul's", dome on a columned drum ≈ 50 m, pale yellow |
| **Усадьба Разумовского** (Казакова, 18) | w49902978, 55.76444, 37.66261, 98 × 78 m, az 153° | B | 1791 O; deep half-round niche porch with columns; yellow-white, long wings |
| **Арма**: four round gasholders (Нижний Сусальный, 5) | w110591250 33 × 33, r6864313 35 × 35 and two more, 55.7605, 37.6645 | B | red-brick rotundas with blind arches, new glass tops |
| Винзавод (4-й Сыромятнический, 1) | r14689197, r14683954 | C+ | red-brick wine stores, murals |
| Флакон / Хлебозавод № 9 (Новодмитровская) | w340909196 and others | C+ | factory halls with painted walls, brick drum |
| **Елизаветинский дворец** (Покровское-Рубцово) | w127321477, 55.78235, 37.69508, 101 × 28 m, az 86° | C+ | long white and red house |
| **Покрова в Рубцове** | w49588578, 55.78160, 37.69524, 27 × 23 m, az 85° | B | 1619–27 N, kokoshnik pyramid and one dome, white on a gallery |
| Николая в Покровском | r7332451, 55.78048, 37.69511, 45 × 31 m, az 65° | C+ | Baroque, green |
| Ирины (Троицы) на Бауманской | w130538871, 55.77517, 37.68802, 45 × 31 m, az 46° | C+ | |
| Петра и Павла в Лефортове (Солдатская) | w133254630, 55.76535, 37.70023, 45 × 24 m, az 129° | B− | 1711 N, white-red-yellow, slim bell tower |
| Мавзолей Эрлангеров, Введенское кладбище | w628029259, 55.76933, 37.70639, 5 × 5 m, az 149° | C+ | small white rotunda-temple, F. Shekhtel N |
| Покрова в Красном Селе | r14110523, 55.77719, 37.66880, 44 × 34 m, az 65° | C | green-white |
| Воскресения и Покрова (Токмаков пер.) | w131173273, 55.76674, 37.67115, 36 × 15 m, az 75° | C+ | Old Believers, 1907–08 O, I. Bondarenko N: painted majolica belfry |
| Дом-музей Щепкина | w125674952, 55.78171, 37.62904, 21 × 20 m, az 89° | C+ | wooden, 1800 |
| Сошествия Св. Духа (Лазаревское) | w46414267, 55.79135, 37.61850, 44 × 23 m, az 90° | B− | two bell towers and a big dome, yellow, 1780s N |
| Знамения на Рижской (Переяславская слобода) | w172839719, 55.79170, 37.64017, 44 × 25 m, az 91° | C+ | |
| Троицы на Пятницком кладбище | w84442103, 55.79991, 37.63943, 46 × 17 m, az 91° | C+ | 1835, twin with Рогожская style |
| Доходный дом Солодовникова (Гиляровского, 65) | w51543680, 55.78928, 37.63257, 165 × 69 m, az 9° | C+ | 1908 brick giant, courtyards |
| Особняк Динга | w48585251, 55.79007, 37.66078, 27 × 24 m, az 133° | C+ | 1903, Moscow Gothic |
| Николая в Новой Слободе | r8264136, 55.77607, 37.60237, 50 × 31 m, az 72° | C+ | |
| ВСХВ hall «Депо. Москва» (Лесная) | r9297088, 55.78019, 37.59300, 103 × 87 m, az 41° | C+ | old tram depot, brick sheds, food hall |
| Общественная палата (Миусская) | r18558110, 55.77882, 37.59299, 56 × 38 m, az 132° | C | |
| Прага, cinema | r19616943, 55.79265, 37.57798, 66 × 36 m, az 172° | C | |
| Царский павильон, Ходынка 1882 | w185283595, 55.78539, 37.56210, 29 × 25 m, az 38° | C+ | ruin-like brick pavilion, eagle |
| **Благовещения в Петровском парке** | w26233081, 55.79567, 37.55282, 32 × 31 m, az 154° | B− | 1844 N, red-white, dome with small onions on a high drum |
| **Вилла «Чёрный лебедь»** (Рябушинский) | w57970156, 55.79675, 37.55320, 33 × 17 m, az 2° | C+ | white villa, 1909 N |
| Hyatt Petrovsky Park | w879170818, 55.78749, 37.56652, 94 × 57 m, az 30° | C | glass, 14 fl |
| Аэростар; Росавиация | r391480, 55.79042, 37.54731, 104 × 88 m, az 38° ; r391481, 55.79153, 37.54639, 55 × 55 m, az 38° | C | |
| Дом художников; Дом художников (Верхняя Масловка) | w34320661, 55.77808, 37.55565, 149 × 29 m, az 25° ; w26136957, 55.79200, 37.56735, 74 × 20 m, az 123° | C+ | big studio windows on top floors |
| Сергия на Ходынском поле | w491294128, 55.78761, 37.53695, 38 × 33 m, az 103° | C+ | white, round, gold dome |
| ЦСКА football-athletics hall | w24666041, 55.79095, 37.53922, 307 × 109 m, az 128° | C+ | 307 m long folded shell roof, 1979 |
| Метрополис | w48225794, 55.82227, 37.49929, 75 × 57 m, az 156° | C | glass office |
| Ленинград, cinema (Новопесчаная) | w35014609, 55.79885, 37.51328, 49 × 30 m, az 115° | C+ | 1959, columned box |
| Родина, cinema (Семёновская) | w25912383, 55.78161, 37.71788, 41 × 40 m, az 84° | B− | 1938, eight fluted pillars, roof terrace |
| Дворец на Яузе | w52521802, 55.78407, 37.70467, 87 × 41 m, az 114° | C+ | 1903 people's theatre with columns |
| Моссовета, cinema (Преображенская) | w25912425, 55.79431, 37.71384, 62 × 55 m, az 176° | C | |
| Воздвижения на Преображенском кладбище | w167427275, 55.79333, 37.71728, 30 × 16 m, az 83° | C+ | 1809–11 O |
| Тихона Задонского (Ширяево поле) | w122614494, 55.80178, 37.68308, 24 × 22 m, az 2° | C+ | **wooden**, 1863 rebuilt, many tents |
| Рождества Иоанна Предтечи (Сокольники) | w474728685, 55.79890, 37.69450, 31 × 22 m, az 46° | C+ | wooden, 1917 |
| Преображения в Богородском | w154363989, 55.81461, 37.69603, 39 × 28 m, az 109° | C+ | **wooden, 1880 O**, blue |
| Рождества Христова в Измайлове | w44448153, 55.80085, 37.76969, 37 × 21 m, az 92° | B− | 1676 N, white, five green domes, tent bell tower |
| Измайловская мануфактура | w52496012, 55.80052, 37.78056, 119 × 115 m, az 88° | C+ | brick mill |
| Строкинское укрепление | r w586211039 | C | bank and ditch, forest |
| Депо «Подмосковная» | r7476067 round house 156 × 72 (55.81394, 37.53055); w315071337 | B− | restored station of 1901 with steam engines, by МЦД «Красный Балтиец» |
| Музей Вильямса | r1813336, 55.83465, 37.54865, 66 × 22 m, az 157° | C+ | 1938 O, columns and statues |
| Николая у Соломенной сторожки | w117334408, 55.81851, 37.56812, 25 × 14 m, az 84° | C+ | wooden, 1916 N, copy 1997 |
| Рождества Богородицы во Владыкине | r13887231, 55.84920, 37.58411, 28 × 13 m, az 85° | C+ | 1859 N |
| Бориса и Глеба в Дегунине | w230808640, 55.86685, 37.53426, 30 × 17 m, az 105° | C+ | brick |
| Субурган, Отрадное | w145405760, 55.85490, 37.59105, 8 × 8 m, az 117° | C+ | white Buddhist stupa, 2017 O, gold top: next to mosque and synagogue in one block |
| Знамения в Ховрине / Аксиньине | w116777383, 55.86467, 37.50935, 20 × 19 m, az 35° ; w242466020, 55.85793, 37.48637, 19 × 18 m, az 72° | C+ | A. Bykovsky 1868–70 N |
| Космы и Дамиана, Космодемьянское | w48333936, 55.88034, 37.45539, 28 × 18 m, az 88° | C+ | manor on the canal |
| Воздвижения в Алтуфьеве | w50612064, 55.90800, 37.58638, 37 × 19 m, az 112° | C+ | 1763 O |
| Троицы в Свиблове | w44077483, 55.85314, 37.63202, 26 × 14 m, az 94° | C+ | 1708 N, bell tower with a lace of white stone |
| **Успения в Вешняках** | w422097888, 55.72366, 37.79848, 26 × 14 m, az 88° | B− | 1644–46 N, white tent, side tents, by the railway; O levels 6 |
| Усадьба Гиреево | w94933034, 55.75861, 37.81519, 33 × 26 m, az 1° | C+ | 1718 N, brick manor |
| Реутов factory settlement | w38429377 and others | C | brick barracks 1881 O |
| Дом «Лебедь» (Ленинградское ш., 44) | not found by name | C+ | four white towers on one podium, Meyerson 1973 N |
| Московский еврейский общинный центр | w29070590, 55.79087, 37.60833, 65 × 25 m, az 177° | C+ | blue glass and stone, 7 fl |
| Сатирикон | w151133370, 55.79686, 37.61806, 104 × 68 m, az 88° | C | in construction |
| Дом ветеранов сцены, больницы, НИИ | | C | |
| Парк «Лосиный остров» | forest NE | — | the biggest forest of the city, moose; pine and birch, dirt roads: vegetation, no models |
| Измайловский лесопарк | r | — | wheel, ponds, oaks |

**Not mine but found empty in the neighbour's file:** **Церковь Троицы в Троице-Лыкове** (1690s, Naryshkin Baroque by Ya. Bukhvostov N, UNESCO-class, on the river bank at about 55.789, 37.405; beside it Успенская w37008289) and **Троицы в Хорошёве** (1598 N). Azimuth 286–287, west sector. They must not be lost.

---

## 15A. Famous places missing in the first pass

*Added by the critic after comparing all four files with the Wikidata-tagged objects of the extract inside the MKAD (3 742 of them),
with Wikipedia's lists of Moscow monasteries and of its buildings over 100 m, and with the unnamed large outlines. Positions D. A look
without a mark is N: compare it with a photograph before modelling.*

| Object | T | OSM | lat, lon | One line |
|---|---|---|---|---|
| Ф. М. Достоевскому, у Мариинской больницы | B | n1712547072 | 55.78332, 37.61147 | S. Merkurov's granite figure of 1914, stands since 1936 in the court of the hospital where the writer was born; grey-red Karelian granite, hands folded, twisted pose; the yellow Empire hospital behind (house-museum n1396324038) |
| «Дружба навеки», Тишинская площадь | B | n664908423 | 55.77015, 37.58283 | 1983, Z. Tsereteli and A. Voznesensky; **column 42 m D twisted from Georgian and Russian letters**, bronze, wreath of grapes and wheat on top. Skyline of the Presnya lanes |
| Создателям первого спутника Земли | B | n3111400723 | 55.79249, 37.63546 | 1958, bronze worker 7 m D with the sputnik in his raised hand, at metro «Рижская» |
| Де Голль, у гостиницы «Космос» | B | n1019315274 | 55.82276, 37.64551 | 2005, Z. Tsereteli, 8 m figure on a 10 m column, foreground of the hotel (§2.13) |
| Экипажу «Курска», у музея Вооружённых сил | C+ | n971973904 | 55.78442, 37.61631 | bronze sailor before a sail of the submarine's fin; its real conning tower behind the fence of the museum |
| Петровский парк — «Ромэн», «Советская», «Яръ» | — | n969003900 | 55.78446, 37.56950 | the theatre sits in the hotel of §10.7: one model |
| «РЖД Арена» with steam engine and park | B | r357602, grounds r6567548 | 55.80358, 37.74121 | see §8: white-red shell with four corner pylons N; roof ring light by night |
| Artplay | C+ | r8855724 | 55.75233, 37.66933 | red brick works of «Манометр» with metal bridges, beside Winzavod |
| Музей Рерихов, Музей кино, игровые автоматы, Москвариум | — | n253038783, n5177441732, n3876474244 |  | inside ВДНХ pavilions of §2.8: names on the fronts only |
| Лефортовская тюрьма | C | r2019684 | 55.76141, 37.70567 | K-shaped brown-brick block behind a wall: right outline, no detail, no sign |
| ВГИК | C+ | r2798620 | 55.83529, 37.63822 | Stalin front and a glass wing of 2012; bronze of Tarkovsky, Shpalikov, Shukshin on the steps |
| Ново-Алексеевский монастырь, Красносельская | B | r4719444; church w44778340 | 55.78404, 37.66763 | working nunnery of 1837 [S: list of monasteries], cut by a street: big red-brick church of All Saints with a green tent and five heads N, low walls; seen from the Third Ring |
| Парк Дружбы, «Дети мира» | C+ | n2033713598, n3933035975, n3933035976 | 55.85180, 37.47564 | ring of figures with a globe; «Хлеб» and «Плодородие» by V. Mukhina at the entrance |
| Кусково: вольер, Голландский домик, Швейцарский домик | — | w70069036 | 55.73648, 37.81047 | small pavilions of §7.1: part of the estate model |

---

## 16. Faults of the OSM data the bake must correct

| id | object | fault | right value |
|---|---|---|---|
| r12859332 | Павильон № 1 ВДНХ | no height, 4 levels | 97 S; own model |
| w65575928 | «Дружба народов» | only the island 25 × 25 | octagonal basin 81 × 56 S |
| w287609328, w45759185 | Каменный цветок, Золотой колос | bare outlines | §2.4, §2.5 |
| r7868982 | pavilion of «Рабочий и колхозница» | levels 7, no height, statue a point | 34.5 S + 24.5 S |
| n250525422 / r18440666 | «Покорителям космоса» | levels 3 on the relation: the parts are right, the relation must not become a box | parts |
| w89305874 | outline of the Ostankino tower | h 344.5 | drop: r3440930 replaces it |
| w1093600277 | «Солнце Москвы» | outline 64 × 60 with height 140: **would become a block** | not a building |
| w372500263, w45757945, w45757946, w372847173, w375923093, w122743551–3 | Буран, rocket, aircraft, submarine | outlines with or without height | models, never houses |
| r19626017 | Павильон № 18 | levels 8 (the tower) on the whole body | 3 floors, tower ~40 |
| w28852217, r1397947, w104264562, w23170575 (+ w1473904237/8), w151133370 | № 62, Ярославский вокзал, Покровское-Стрешнево, Олимпийский, Сатирикон | `building=construction` | first three stand: draw finished; Олимпийский §9.3 |
| r7505329, w309523737, w91208490, w49260766, w49260754, w49260759, w52313291, w176331561, w242682006, w48125186 | churches | no parts, "levels" 1–5 | §1.3, 6.1, 8.1, 5.2, 4.1, 5.1, 5.4, 10.7 |
| **all churches with `building:levels`** (e.g. w26233885: 1, w422097888: 6, w62.. ) | | levels are meaningless for a church | rule: ignore levels, use the church generator with height by class (cube side × 1.1, dome, bell tower) |
| w70069008 | церковь в Кускове | height 7 | 18 E |
| w415648730 | Знамения в Перове | height 10 | ~28 E |
| r15544246 | Армянский собор | height 4 | parts to 30, more at the main dome E |
| w53819488, r9354546 | колокольня and собор Новоспасского | 57, 24 | 78 S, ~38 E |
| r1309225 | Казанский вокзал | tower 5 × 5 as one pyramid 40 – 75 | arcade 40–47, lantern –54, spire –73, Zilant |
| r1440812 | Белорусский вокзал | tower tops 20.5–27 | about 30, check |
| w130850433, w32545680 | высотки | only levels in the parts; OSM 139 for Leningradskaya | 136 S / 138 S; steps §3.1 and the centre file |
| r3570365 | Речной вокзал | levels 4 … 16 without heights | 75 S, §11.1 |
| r7783092 | Петровский дворец | levels only | §10.2 |
| w128264422 | Соборная мечеть | no height | dome 46 S, minarets 78 S |
| r7006911 | «Космос» | no height, colour "rosybrown" | body ~82, stair towers ~90 E, golden brown |
| r11033475 | ВТБ Арена | one block of 55 | shell 55 → 35 S |
| r3868694, r4006864, r1788141 | grounds of stadiums and hippodrome | areas, not buildings | r3868693, r4006875, r14998371 |
| w36735528 | ДК Зуева | levels 1, pink | 5 floors, grey |
| r454411 | Екатерининский дворец | pink | red `#A8402F` S |
| r946824 | Лефортовский дворец | no colour | brick red S |
| r5308329, r14271028 and all `#68af9d` roofs | | too fresh green | `#7F9C8E` |
| w39251585 | Вега | levels 25 | 30 S (others 29) |
| w309523738 | Чугунная арка | date 1859 | 1852 S |
| w127605811 and its 20 buildings | Кремль в Измайлово | no heights, one or two colours | §6.2 |
| r10 towers of §14 without height | Эверест, Эльбрус, Монблан, Атлас, w1065679314/8, w1583670877, Park Tower, Измайловский | `levels` only | levels × 3.3 + 6 |
| w44925120 | Ростокинский акведук | `building=yes` 328 × 6: a wall-house 328 m long | own model |
| r13670814 | Театр кукол | no clock | §9.7 |
| r5385174 | Рижская эстакада | named «Новорижская» | sign by its real name |
| monorail ways with `railway=construction` or `monorail` | | old loop or park | §2.14 |

## 17. Do not draw

Old «Олимпийский» bowl and pool (gone 2019–20 S) · monorail trains, station «Улица Сергея Эйзенштейна», the kilometre of beam to it (gone 2026 S) · wheel «Москва-850» (gone 2016 N) · Ховринская больница (gone 2018 N) · the bell tower of Андроников (gone 1932 S) ·
old Dynamo bowl · Черкизовский рынок · the "city of kiosks" at the metro (N) · scaffolding on palaces that are in restoration.

## 18. Not verified — look before modelling

1. ВДНХ arch: which words stand on the frieze today; rim diameter and plane of the «Солнце Москвы» wheel (90 m in the source does not fit 140 m); the state of pavilion 15 (aluminium screen) and 62; dimensions of the Stone Flower.
2. Храм в Сокольниках: colour of the bare façade after spring 2026.
3. Олимпийский: final façade. ВЭБ Арена: how the crown of the 142 m corner tower was really finished. Монорельс: which spans stand next year.
4. Мечеть: settled at 78. Рогожская колокольня: "more than 80", never measured. Pavilion 1: 97 (city news) against 90 (encyclopaedia).
5. Heights measured by me on old perspective photographs (Kazansky, Leningradskaya, pavilion 1, river terminal) are ±10 %. Heights with E for churches are by proportion only.
6. Colours of Казанский вокзал (how much red), Живописный мост (cables), Екатерининский дворец after repair.
7. Facts with N come from memory. They are safe as a hint for a search, not as a caption in the game: **landmark cards must be written from the S sources only.**
8. Wikimedia Commons answered 429 almost all the time: two pictures only came from there. Colours therefore rest on ~60 archive pictures of PastVu (1950s–2000s) and on tags. One evening of slow downloads of 2–3 new photographs per A object would pay off.

## 19. Order of building, reuse

**If time is short, in this order** (what a visitor flies to first, and what the skyline needs): 1 ostankino-tower · 2 worker-kolkhoz · 3 conquerors-of-space · 4 vdnh-pavilion-1 with alley and druzhba · 5 vdnh-arch · 6 vdnh-kosmos with vostok and Buran · 7 leningradskaya · 8 kazansky, yaroslavsky, leningradsky, metro pavilion ·
9 izmailovo-kremlin and hotels · 10 triumph-palace · 11 river-terminal · 12 zhivopisny-bridge · 13 army-theatre · 14 mosque · 15 petrovsky-palace · 16 kuskovo (palace, grotto, church, orangery) · 17 izmailovo-island · 18 ostankino palace and church · 19 novospassky, krutitsy, andronikov · 20 yelokhovo · 21 belorussky, rizhsky · 22 stone flower, wheel, hotel-kosmos ·
23 vtb and lukoil arenas · 24 rogozhskoye · 25 sokolniki church · 26 hippodrome · 27 catherine-palace · 28 aqueduct · then B.

**Data almost ready to build from** (parts with heights): tower (76 bodies), arch (206), Космос (241), army theatre (180), metro pavilion (127), Belorussky (176), obelisk (149), pavilions 26, 29, 31, Atom, botanical laboratory (66), Triumph Palace (36), Moskvarium, Oruzheiny. Everything else needs the tables here.

**Reuse from Petersburg:** `moskovsky-station` → Leningradsky (its twin by Ton); `submarine-s189` → Б-396; `anichkov-bridge` horses → Кузьминки; `alexander-column`/`admiralty` ways of making spires and gilding → pavilion 1, river terminal; `savior-on-blood`, `kokoshnikRing`, `tentRoof` → Ostankino church, Izmailovo, Медведково; `mosque` tiles.
**New kits that pay back many times:** `vdnh-order` (≈ 20 pavilions), `izmailovo-wood` (≈ 25 buildings, also Коломенское in the south), `church-generator` by class (five-dome cube / octagon on cube / classic rotunda / tent), `mcc-1908` (stations), `tower-new` (≈ 45 towers), `gate-tower` with wooden tent roof (monasteries).

**Night in one line each.** Media: Ostankino, Гидропроект, Лукойл, Москвариум, wheel. Warm flood: stations, high-rises, pavilions, river terminal, churches. Cold white: Worker and Kolkhoz Woman, obelisk. Dark: Кусково, Андроников, Крутицы (only path lamps).

## 20. Sources

Facts and measures only; no text copied. **Data:** OpenStreetMap extract, © OpenStreetMap contributors, **ODbL 1.0** (attribution needed in the game, share-alike for the derived database); Wikidata **CC0**. Wikipedia pages (CC BY-SA) were read for facts. Photographs were looked at, never shipped.

Russian Wikipedia (`https://ru.wikipedia.org/wiki/…`): w-tower Останкинская_телебашня · w-tc Останкино_(телецентр) · w-ostankino Останкино_(усадьба) · w-vdnh Выставка_достижений_народного_хозяйства · w-arch Арка_главного_входа_ВДНХ · w-pav1 Главный_павильон_ВДНХ · w-druzhba Дружба_народов_(фонтан) ·
w-kamenny Каменный_цветок_(фонтан) · w-kolos Золотой_колос_(фонтан) · w-kosmos Павильон_№_34_«Космос»_на_ВДНХ · w-wheel Солнце_Москвы · w-worker Рабочий_и_колхозница · w-space Покорителям_космоса · w-hkosmos Космос_(гостиница,_Москва) · w-mono Московский_монорельс · w-leningr Ленинградская_(гостиница) ·
w-kazansky Казанский_вокзал · w-yarosl Ярославский_вокзал · w-leningradsky Ленинградский_вокзал · w-krvorota Высотное_здание_на_площади_Красных_Ворот · w-elokhovo Богоявленский_собор_в_Елохове · w-ekater Екатерининский_дворец_(Москва) · w-lefort Лефортовский_дворец · w-kursky Курский_вокзал · w-andronik Андроников_монастырь ·
w-rogozh Рогожская_слобода · w-novospas Новоспасский_монастырь · w-krut Крутицкое_подворье · w-pokrov Покровский_монастырь_(Москва) · w-izmusad Измайлово_(усадьба) · w-izmkreml Кремль_в_Измайлово · w-izmhotel Измайлово_(гостиничный_комплекс) · w-kuskovo Кусково_(усадьба) · w-sokol Храм_Воскресения_Христова_в_Сокольниках ·
w-rusakov Дом_культуры_имени_Русакова · w-rostok Ростокинский_акведук · w-army Театр_Российской_армии · w-mosque Московская_соборная_мечеть · w-olimp Олимпийский_(спорткомплекс) · w-rizhsky Рижский_вокзал · w-belor Белорусский_вокзал · w-savel Савёловский_вокзал · w-zuev Дом_культуры_имени_С._М._Зуева · w-ippodrom Центральный_Московский_ипподром ·
w-petrovsky Петровский_путевой_дворец · w-vtb ВТБ_Арена · w-azhur Ажурный_дом · w-triumph Триумф-Палас · w-gidro Гидропроект · w-veb ВЭБ_Арена · w-river Северный_речной_вокзал · w-lukoil Лукойл_Арена · w-zhiv Живописный_мост · Главный_ботанический_сад_имени_Н._В._Цицина_РАН (§12). English: en-vtb https://en.wikipedia.org/wiki/VTB_Arena.

News pages opened: mos-kosmos https://www.mos.ru/news/item/29978073/ · msk1-mono https://msk1.ru/text/gorod/2026/10/23/76713278/ · msk1-olimp https://msk1.ru/text/gorod/2026/10/27/76727667/.
Read only as **search result text**, not opened: mos-spire (mos.ru news and realty.rbc.ru on the spire of pavilion 1) · aif (Kosmos 75 m) · bfm https://www.bfm.ru/news/618346 (hippodrome) · mosque minarets 72 m (riamo, interfax) · tripster (Friendship fountain figures) · ruwiki-bega («Дом на ножках») · VDNKh press (statue).

Archive photographs looked at (`https://pastvu.com/<number>`): 890197 tower · 69405 palace · 708210 Ostankino church · 823272, 766622, 12489, 515938, 1625357 ВДНХ · 601945 rocket · 1280730 Kosmos hotel · 912596, 10604, 2274484, 27623 Komsomolskaya · 497392 Yelokhovo · 2319897, 1698873 Kuskovo · 1145026, 37410 river terminal · 452894, 645364 hippodrome;
about 40 more for the objects marked V. Wikimedia Commons: two pictures (tower, Triumph Palace).

