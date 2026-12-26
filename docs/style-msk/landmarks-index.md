# Moscow — index of the famous places

All four landmark files in one table: **806 objects, 277 of tier A, 352 of tier B, 177 of tier C**, sorted by fame, doubles removed.
Made by a script from the tier tables of `landmarks-kremlin.md` (**K**), `landmarks-centre.md` (**C**), `landmarks-north-east.md` (**NE**) and
`landmarks-south-west.md` (**SW**) and from the OSM extract of 23 December 2026; made again after an edit, not edited by hand.

| | inside the Garden Ring (S) | to the Third Ring (T) | to the MKAD (M) |
|---|---|---|---|
| A | 168 | 48 | 61 |
| B | 184 | 60 | 108 |
| C | 52 | 36 | 89 |

**Columns.** *Tier*: A = by hand or by a kit with its own table row; B = one own model from kits, short; C = generic body, only height, colour and roof right
(`+` = one detail by hand). *Dossier*: the file and section **that owns the model**, other mentions in brackets: the owner's text wins. Rows of one place that
have their own tier (the walls and towers of the Kremlin, the parts of an estate) stay apart: one agent takes them together.
*State of the OSM parts*: `building:part` objects whose middle lies in the box of the outline, highest top, how many carry a colour. «one outline» = everything
must come from the dossier; «without heights» = the bake falls back to storeys. A box may catch a neighbour's part: read it as a hint, not as a count.
*Fame*: number of Wikipedia languages of the object (Wikidata, December 2026). `E` = set by the critic because the object has no entry in the extract.
`*` = the number belongs to the institution or the underground station, not to the house: it counts a third in the order. **0 = no entry, not "unknown"**:
new buildings (National Space Centre, Dream Island) and many churches stand low only for this reason.

**How to use it.** The order of building is in `../design/plan.md`; it follows fame, not files. Whoever builds a place opens its dossier, then checks the
OSM correction tables (K §13, C §17, NE §16, SW §15).

**One owner per model** (settled here): Манеж → C §5.2; высотки МИД and Кудринская, Дом Наркомфина, Странноприимный дом → C; Красные Ворота → C §10.4 (north side and
station front from NE §3.6); «Ленинградская» → NE §3.1; Новоспасский, Крутицы → NE §5.3–5.4; Крымский мост, Планетарий, Провиантские склады, Живописный мост → SW;
Курский вокзал → NE §4.3; Стена скорби → NE §15.

| # | Place | slug | Tier | Ring | OSM id | Dossier | State of the OSM parts | Fame |
|---|---|---|---|---|---|---|---|---|
| 1 | Московский Кремль: стена и 20 башен | `kremlin-walls` | A | S | — | **K §2.1** | no single object | 99 |
| 2 | Красная площадь: setts, lines, rink, fair | `red-square` | A | S | — | **K §7.1** | no single object | 90E |
| 3 | Собор Василия Блаженного | `st-basil` | A | S | r3030568 | **K §6** | 513 parts to 67 m, 131 coloured, h 67 | 79 |
| 4 | Большой театр | `bolshoi` | A | S | r3334755 | **C §3.1** | 129 parts to 40.7 m, 10 coloured, h 40.7 | 76 |
| 5 | Большая спортивная арена | `luzhniki` | A | M | r162802 | **SW §4.1** | 5 parts without heights, no colour | 67 |
| 6 | Мавзолей В. И. Ленина | `mausoleum` | A | S | r3272726 | **K §7.3** | 73 parts to 12.5 m, 72 coloured | 62 |
| 7 | Храм Христа Спасителя | `cathedral-saviour` | A | S | r7314898 | **C §6.1** | 922 parts to 117 m, 11 coloured | 62 |
| 8 | «Лукойл Арена» | `lukoil-arena` | A | M | r4006875 | **NE §11.3** | not in the named set: look by id | 61 |
| 9 | Останкинская телевизионная башня | `ostankino-tower` | A | M | r3440930 | **NE §1.1** | 200 parts to 540 m, 34 coloured, h 540 | 61 |
| 10 | Третьяковская галерея | `tretyakov` | A | S | r1907261 | **C §7.1** | one outline, 4 levels | 60 |
| 11 | Главное здание МГУ | `msu` | A | M | r3433571 r1822658 | **SW §3.1** | 39 parts to 240 m, no colour | 60E |
| 12 | Москва-Сити, 19 towers | `moscow-city` | A | M | — | **SW §7** | no single object | 60 |
| 13 | ГМИИ имени А. С. Пушкина | `gmii` | A | S | r2421978 | **C §5.6** | 8 parts to 20 m, 1 coloured | 48 |
| 14 | Новодевичий монастырь | `novodevichy` | A | M | r1543094 | **SW §5** | 48 parts to 72 m, 46 coloured | 47 |
| 15 | Новодевичье кладбище |  | B | M | r1543093 | **SW §13A** | 33 parts to 24 m, 32 coloured | 47 |
| 16 | Царь-пушка, Царь-колокол | `tsar-cannon, tsar-bell` | A | S | n311999396 n311999397 | **K §5** | point | 44 |
| 17 | Церковь Вознесения Господня | `kolomenskoye-ascension` | A | M | r21844010 | **SW §2.1** | 4 parts without heights, no colour | 44 |
| 18 | Успенский собор | `dormition` | A | S | r3028585 | **K §3.1** | 15 parts to 40.4 m, 5 coloured | 42 |
| 19 | Исторический музей | `historical-museum` | A | S | r5963922 | **K §8.2** | 86 parts to 57 m, 83 coloured, 3 levels | 41 |
| 20 | ГУМ | `gum` | A | S | r3330565 | **K §8.1** | 189 parts to 38 m, 70 coloured, 4 levels | 40 |
| 21 | Старый Арбат | `arbat` | A | S | — | **C §9** | no single object | 40E |
| 22 | Зоопарк, главный вход | `zoo` | B | T | w37645194 r1785922 | **SW §8.7** | one outline, **no height** | 40 |
| 23 | Дом Правительства | `white-house` | A | T | r153792 | **SW §8.2** | 7 parts to 84 m, 6 coloured, h 102 | 39 |
| 24 | «Рабочий и колхозница» | `worker-kolkhoz` | A | M | n614438912 | **NE §2.11** | point | 39 |
| 25 | Московская соборная мечеть | `mosque` | A | T | w128264422 | **NE §9.2** | one outline, **no height** | 37 |
| 26 | Архангельский собор | `archangel` | A | S | r1359243 | **K §3.2** | 99 parts to 41 m, no colour | 36 |
| 27 | МХТ |  | A | S | r2669481 | **C §11.4** | one outline, 3 levels | 35 |
| 28 | Главный вход Парка Горького | `gorky-park-gate` | A | T | r6913335 | **SW §10.2** | 97 parts to 21.6 m, no colour, h 21.6 | 34 |
| 29 | Большой Кремлёвский дворец | `grand-palace` | A | S | r225033 | **K §4.1** | 348 parts to 47 m, 155 coloured | 33 |
| 30 | Грановитая палата, Ризоположения, Терем | `facets` | A | S | r225033 | **K §3.5** | 348 parts to 47 m, 155 coloured | 33 |
| 31 | Ленинградский вокзал | `leningradsky` | A | T | r1736667 | **NE §3.4** | 9 parts to 25 m, 9 coloured, 3 levels | 33 |
| 32 | Оружейная палата | `armoury` | B | S | r1359335 | **K §4.5** | 28 parts to 30 m, no colour | 33 |
| 33 | Благовещенский собор | `annunciation` | A | S | r1359251 | **K §3.3** | 67 parts to 27 m, 13 coloured | 32 |
| 34 | Смотровая площадка, трамплин, канатная дорога | `sparrow-hills` | A | M | — | **SW §3.2** | no single object | 32 |
| 35 | Триумф-Палас | `triumph-palace` | A | M | r2138132 | **NE §10.6** | 36 parts to 264.1 m, no colour | 32 |
| 36 | Казанский собор | `kazan-moscow` | A | S | r7624254 | **K §8.3** | 54 parts to 18 m, 2 coloured, 2 levels | 31 |
| 37 | Малый театр | `maly` | A | S | r85762 | **C §3.2** | 5 parts to 36 m, no colour, h 25 | 31 |
| 38 | Спасская башня | `spasskaya` | A | S | r1360656 | **K §2.2** | 86 parts to 71 m, 86 coloured, h 71 | 31 |
| 39 | Шуховская башня | `shukhov-tower` | A | M | r1453198 | **SW §10.1** | 6 parts to 148 m, no colour, h 148 | 31 |
| 40 | «РЖД Арена» with steam engine and park |  | B | M | r357602 r6567548 | **NE §15A** | one outline, area | 31 |
| 41 | Колокольня Ивана Великого, Успенская звонница | `ivan-great` | A | S | r1359281 r1359278 | **K §3.4** | 18 parts to 73 m, no colour | 29 |
| 42 | Могила Неизвестного Солдата | `unknown-soldier` | A | S | r16492515 | **K §9.1** | one outline, area | 29 |
| 43 | Белорусский вокзал | `belorussky` | A | T | r1440812 | **NE §9.5** | 188 parts to 27 m, no colour, 3 levels | 29 |
| 44 | Киевский вокзал | `kievsky` | A | T | r2261797 | **SW §8.5** | one outline, h 20 | 29 |
| 45 | ВЭБ Арена | `veb-arena` | A− | M | r3868693 | **NE §10.7** | not in the named set: look by id | 29 |
| 46 | Парк Победы: обелиск, музей, храм, фонтаны | `victory-park` | A | M | — | **SW §9.1** | no single object | 29 |
| 47 | Гостиница «Украина» | `ukraina` | A | T | r3889572 | **SW §8.1** | 33 parts to 206 m, no colour, h 206 | 28 |
| 48 | Собор Непорочного Зачатия | `catholic-cathedral` | A | T | w41220145 | **SW §8.7** | one outline, **no height** | 28 |
| 49 | Сенатский дворец | `senate` | A | S | r1359233 | **K §4.2** | 64 parts to 50 m, 63 coloured, 4 levels | 27 |
| 50 | Центральный павильон (№ 1) | `vdnh-pavilion-1` | A | M | r12859332 | **NE §2.2** | 2 parts without heights, no colour, 4 levels | 27 |
| 51 | Данилов монастырь | `danilov` | B | T | w355669596 | **SW §6.2** | 186 parts to 45 m, 164 coloured | 27 |
| 52 | Казанский вокзал | `kazansky` | A | T | r1309225 | **NE §3.2** | 66 parts to 75 m, 3 coloured, 3 levels | 26 |
| 53 | Государственная Дума (Дом СТО) | `duma` | A | S | r5968416 r5968415 | **C §3.6** | ≈3 parts near it to 65 m | 77* |
| 54 | Памятник Минину и Пожарскому | `minin-pozharsky` | A | S | n995935368 | **K §7.6** | point, h 8.8 | 25 |
| 55 | Павелецкий вокзал | `paveletsky` | A | T | r7253185 | **SW §11** | one outline, 4 levels | 25 |
| 56 | ЦСКА Арена | `cska` | C+ | M | w327413317 | **SW §11** | one outline, 6 levels | 24 |
| 57 | Здание ФСБ на Лубянской площади | `lubyanka` | A | S | r530604 | **C §4.1** | not in the named set: look by id | 23 |
| 58 | Донской монастырь | `donskoy` | A | M | w25056967 | **SW §6.1** | 8 parts to 25 m, no colour | 23 |
| 59 | Тверская ул., 16 «Галерея Актёр»: pink-beige 1990s round corner with … |  | B | S | w47973323 | **C §8.4** | one outline, 6 levels | 23 |
| 60 | Ваганьковское кладбище |  | B | M | r5394306 | **SW §13A** | one outline, area | 23 |
| 61 | Крымский мост | `crimean-bridge` | A | T | r1777043 | **SW §10.6** (C §15) | one outline, area | 22 |
| 62 | Рижский вокзал | `rizhsky` | A | T | r15686538 | **NE §9.4** | one outline, 2 levels | 22 |
| 63 | Большой Царицынский дворец | `tsaritsyno-palace` | A | M | r6455367 | **SW §1.1** | 11 parts to 25 m, 1 coloured, 4 levels | 22 |
| 64 | Государственный Кремлёвский дворец | `state-palace` | B | S | r3031379 | **K §4.4** | 144 parts to 32 m, 132 coloured | 22 |
| 65 | Курский вокзал | `kursky` | B | S | r1395483 | **NE §4.3** (C §11.6) | 12 parts to 15 m, 9 coloured, 3 levels | 22 |
| 66 | «Речной вокзал», «Водный стадион», «Войковская», «Сокольники», … | `metro-rechnoy` | B | M | w24513859 w28709572 … | **NE §12** | one outline, 1 levels | 22 |
| 67 | Живописный мост | `zhivopisny-bridge` | A | M | w157471733 r7712053 | **SW §13.2** (NE §11.4) | 19 parts without heights, no colour | 21 |
| 68 | Арсенал | `arsenal` | B | S | r51497 | **K §4.3** | 156 parts to 44 m, 39 coloured, h 24 | 21 |
| 69 | Савёловский вокзал | `savyolovsky` | B | T | r1519141 | **NE §9.6** | 3 parts without heights, no colour, 2 levels | 21 |
| 70 | Российская государственная библиотека | `lenin-library` | A | S | r4168584 | **C §5.4** | 67 parts to 40 m, 67 coloured | 61* |
| 71 | Библиотека им. Ленина / Боровицкая |  | C | S | w1221294041 | **C §14** | not in the named set: look by id | 61* |
| 72 | «Покорителям космоса» | `conquerors-of-space` | A | M | n250525422 | **NE §2.12** | point | 20 |
| 73 | Соловецкий камень |  | B | S | n1096224117 | **C §11B** | point | 20 |
| 74 | Манеж | `manege` | A | S | r3062892 | **C §5.2** (K §9.3) | 504 parts to 24 m, 504 coloured, h 24 | 19 |
| 75 | Театр Вахтангова | `vakhtangov` | A | S | w224225490 | **C §9.1** | one outline, 4 levels | 19 |
| 76 | парк «Зарядье», Парящий мост, концертный зал | `zaryadye` | A | S | r7840854 r7555555 | **K §10.1** | one outline, area | 19 |
| 77 | Усадьба Кусково | `kuskovo` | A | M | r9219896 | **NE §7.1** | one outline, 3 levels | 19 |
| 78 | Большой Московский цирк | `circus` | B | M | w155217637 | **SW §13** | one outline, 2 levels | 19 |
| 79 | Гостиница «Националь» | `national` | A | S | r225031 | **C §3.7** | one outline, 6 levels | 18 |
| 80 | Гостиница «Ленинградская» | `leningradskaya` | A | T | w130850433 | **NE §3.1** (C §10.5) | 13 parts without heights, 1 coloured, h 139 | 18 |
| 81 | Мост Багратион | `bagration` | A | M | w135629310 | **SW §7.1** | one outline, area | 18 |
| 82 | Высотка на Котельнической набережной | `kotelnicheskaya` | A | S | w136389429 w151077467 … | **C §10.1** | 8 parts without heights, no colour, 32 levels | 17 |
| 83 | Памятник Петру I | `peter-monument` | A | S | w191679568 | **C §6.4** | one outline, h 96 | 17 |
| 84 | Троицкая |  | A | S | r1360627 | **K §2.3** | 73 parts to 84 m, 73 coloured, h 80 | 17 |
| 85 | Богоявленский собор в Елохове | `yelokhovo` | A | T | w52313291 | **NE §4.1** | 2 parts without heights, no colour | 17 |
| 86 | Останкинский дворец | `ostankino-palace` | A | M | r3415610 | **NE §1.2** | 75 parts to 24 m, no colour, 3 levels | 17 |
| 87 | Посольство США |  | B | T | w37645148 | **SW §13A** | one outline, 9 levels | 17 |
| 88 | Симонов монастырь | `simonov` | B | T | — | **SW §6.3** | no single object | 17 |
| 89 | Воскресенские ворота, Иверская часовня | `resurrection-gate` | A | S | r1932724 r21104374 | **K §8.4** | 21 parts to 34 m, 18 coloured | 16 |
| 90 | Гостиница «Москва» (Four Seasons) | `moskva-hotel` | A | S | r225030 | **C §3.5** | 189 parts to 66 m, no colour, h 60 | 16 |
| 91 | Московская хоральная синагога |  | A− | S | w45768173 | **C §13.3** | one outline, 2 levels | 16 |
| 92 | Высотка на Кудринской площади | `kudrinskaya` | A | T | r3556055 | **C §10.2** | 24 parts to 156 m, no colour, h 152 | 16 |
| 93 | Банк России |  | B | S | w96935135 | **C §11.4** | one outline, 3 levels | 48* |
| 94 | Музыкальный театр Станиславского |  | B | S | r456961 | **C §11.4** | one outline, 5 levels | 16 |
| 95 | Потешный дворец | `poteshny` | B | S | r1359337 | **K §1** | 59 parts to 27 m, 41 coloured | 16 |
| 96 | Стена скорби (Garden Ring / пр. Сахарова) |  | B | S | r19819961 | **NE §15** | one outline, area | 16 |
| 97 | Большой Москворецкий |  | A | S | w161280389 | **C §15** | one outline, area | 15 |
| 98 | Бульварное кольцо, памятники | `boulevards` | A | S | — | **C §11A** | no single object | 15E |
| 99 | Дом Пашкова | `pashkov` | A | S | r5969167 | **C §5.5** | 29 parts to 31 m, 29 coloured, 3 levels | 15 |
| 100 | Климента папы Римского |  | A | S | r9919623 | **C §13.3** | one outline, **no height** | 15 |
| 101 | Метрополь | `metropol` | A | S | r85761 | **C §3.4** | one outline, 5 levels | 15 |
| 102 | Новый Арбат | `new-arbat` | A | S | — | **C §9.6** | no single object | 15E |
| 103 | Политехнический музей | `polytech` | A | S | r8888875 | **C §4.3** | 21 parts without heights, 17 coloured, 5 levels | 15 |
| 104 | Цирк Никулина |  | A | S | r86444 n1869020674 | **C §11.4** | one outline, **no height** | 15 |
| 105 | Новоспасский монастырь | `novospassky` | A | T | r7295268 | **NE §5.3** (SW §6.4) | 17 parts to 57 m, 12 coloured | 15 |
| 106 | Георгий, башня, ворота, Казанская | `kolomenskoye-estate` | A | M | — | **SW §0.1** | no single object | 15E |
| 107 | Малый дворец, Оперный дом, корпуса, ворота, галерея | `tsaritsyno-small` | A | M | — | **SW §0.1** | no single object | 15E |
| 108 | Дом Союзов | `dom-soyuzov` | B | S | r6210565 | **C §3.8** | 4 parts to 7 m, no colour, h 12 | 15 |
| 109 | Историческая мечеть |  | B | S | r7418784 | **C §13.3** | one outline, **no height** | 15 |
| 110 | Музеон, Новая Третьяковка, «Гараж» | `muzeon` | B | S | r3224482 w48503927 | **SW §10.3** | 22 parts to 110 m, no colour | 15 |
| 111 | РУДН; НИЦЭВТ («лежачий небоскрёб») |  | C+ | M | r2798648 | **SW §13A** | 1176 parts to 270.8 m, 170 coloured | 43* |
| 112 | Дом на набережной, «Ударник» | `embankment-house` | A | S | w42766224 w42766192 | **C §6.7** | one outline, 10 levels | 14 |
| 113 | Меншикова башня | `menshikov` | A | S | w1164348040 r9241418 | **C §13.4** | 7 parts without heights, no colour, h 15 | 14 |
| 114 | Спасо-Андроников монастырь | `andronikov` | A | T | r7064791 | **NE §5.1** | one outline, area | 14 |
| 115 | Храм Покрова в Филях | `fili-church` | A | M | w1321433340 | **SW §12.1** | one outline, **no height** | 14 |
| 116 | Большой Каменный |  | A | S | r1794442 | **C §15** | 118 parts to 57.7 m, 118 coloured | 13 |
| 117 | Гостиница «Пекин» |  | A | T | r2142863 | **C §8.7** | 5 parts without heights, no colour, 7 levels | 13 |
| 118 | Памятник Ю. А. Гагарину | `gagarin` | A | M | r2427997 | **SW §10.5** | one outline, h 42.5 | 13 |
| 119 | Триумфальная арка | `triumphal-arch` | A | M | r9382100 | **SW §9.2** | 4 parts to 16 m, no colour | 13 |
| 120 | Ленком |  | B | S | w52597841 | **C §11.4** | one outline, 3 levels | 13 |
| 121 | Дом на Мосфильмовской | `mosfilmovskaya` | B | M | w37446040 | **SW §13** | 2 parts to 213 m, no colour, h 213 | 13 |
| 122 | Парк «Сокольники» | `sokolniki-park` | B | M | r1333996 | **NE §8.2** | 93 parts to 74.92 m, 26 coloured | 13 |
| 123 | Росатом |  | C | S | r13626693 | **C §11.6** | 2 parts without heights, no colour, 13 levels | 39* |
| 124 | Ближняя дача Сталина |  | C | M | n12049378269 | **SW §13A** | point | 13 |
| 125 | ВГИК |  | C+ | M | r2798620 | **NE §15A** | 4 parts without heights, no colour | 38* |
| 126 | МВД, Житная |  | B | T | r380619 | **C §11.6** | one outline, 9 levels | 37* |
| 127 | «Красный Октябрь» | `red-october` | A | S | — | **C §6.5** | no single object | 12E |
| 128 | Всех Святых на Кулишках |  | A | S | r9854949 | **C §13.3** | 13 parts to 19 m, 4 coloured, h 5 | 12 |
| 129 | Высотка у Красных Ворот | `krasnye-vorota` | A | S | w32545680 | **C §10.4** | 27 parts without heights, 6 coloured, h 138 | 12 |
| 130 | Лобное место | `lobnoye` | A | S | r3226496 | **K §7.5** | 13 parts to 3 m, no colour, h 3 | 12 |
| 131 | Министерство иностранных дел | `mfa` | A | T | r3881262 | **C §10.3** | 195 parts to 172 m, no colour, h 172 | 12 |
| 132 | «Кремль в Измайлово» | `izmailovo-kremlin` | A | M | w127605811 | **NE §6.2** | one outline, area | 12E |
| 133 | Гостиница «Космос» | `hotel-kosmos` | A | M | r7006911 | **NE §2.13** | 20 parts without heights, no colour, 25 levels | 12 |
| 134 | Дворец царя Алексея Михайловича | `alexei-palace` | A | M | r14065287 | **SW §2.4** | one outline, **no height** | 12E |
| 135 | Национальный космический центр | `space-centre` | A | M | w1268692697 | **SW §13** | one outline, h 288 | 12E |
| 136 | Петровский путевой дворец | `petrovsky-palace` | A | M | r7783092 | **NE §10.2** | 16 parts without heights, no colour, 4 levels | 12 |
| 137 | Хлебный дом | `khlebny-dom` | A | M | r6525824 | **SW §1.2** | one outline, h 12 | 12E |
| 138 | Зоологический музей МГУ |  | B | S | w31482160 | **C §11.6** | 3 parts without heights, 1 coloured, 3 levels | 12 |
| 139 | Святого Людовика Французского |  | B | S | r7719252 | **C §13.3** | 40 parts to 13 m, 40 coloured, h 13 | 12 |
| 140 | Тверская ул., 10: hotel «Центральная»/Filippov's bakery, yellow, being … |  | B | S | w31560937 | **C §8.4** | one outline, 4 levels | 12 |
| 141 | Театр Моссовета, сад «Аквариум» |  | B | S | r16682982 | **C §8.7** | one outline, 4 levels | 12 |
| 142 | Дом Высоцкого / Нехорошая квартира / Бункер-42 |  | C+ | S | n2715045290 n11741417323 … | **C §11B** | point | 12 |
| 143 | Дарвиновский музей | `darwin` | C | M | n288506766 | **SW §13** | point | 12 |
| 144 | Метро «Комсомольская» | `komsomolskaya-metro` | A | T | r5428216 | **NE §3.5** | 127 parts to 46.5 m, 126 coloured, h 46 | 35* |
| 145 | Театр Российской армии | `army-theatre` | A | T | r5308329 | **NE §9.1** | 182 parts to 90 m, 72 coloured, 8 levels | 11 |
| 146 | Храм Николая Чудотворца в Хамовниках | `khamovniki-church` | A | T | w45463107 | **SW §8.7** | one outline, **no height** | 11 |
| 147 | Северный речной вокзал | `river-terminal` | A | M | r3570365 | **NE §11.1** | 4 parts without heights, no colour, 4 levels | 11 |
| 148 | Мультимедиа Арт Музей |  | B | S | w193498236 | **C §11.6** | one outline, 4 levels | 11 |
| 149 | Театр Маяковского |  | B | S | w52813030 | **C §11.6** | not in the named set: look by id | 11 |
| 150 | Москвариум | `moskvarium` | B | M | r11901212 | **NE §2.9** | 33 parts to 31 m, no colour, h 31 | 11 |
| 151 | Богоявленский собор |  | A | S | w51014903 | **C §4.5** | 4 parts to 30 m, 4 coloured, 2 levels | 10 |
| 152 | Воскресения Христова в Кадашах |  | A | S | w80503341 | **C §13.3** | one outline, **no height** | 10 |
| 153 | Сретенский монастырь | `sretensky` | A | S | w51259798 | **C §12.2** | one outline, 2 levels | 10 |
| 154 | Центросоюз (Le Corbusier) |  | A | S | r8016233 | **C §11.4** | 24 parts without heights, no colour, 6 levels | 10 |
| 155 | Дом музыки и «Свиссотель» | `red-hills` | A | T | w35983847 w35983848 | **SW §11** | one outline, h 5 | 10 |
| 156 | Екатерининский дворец | `catherine-palace` | A | T | r454411 | **NE §4.2** | one outline, 3 levels | 10 |
| 157 | Иоанна Воина |  | A | T | r15457013 | **C §13.3** | 6 parts to 27 m, no colour | 10 |
| 158 | Посольство Италии (особняк Берга) |  | A− | T | w47513393 | **C §11.6** | one outline, 2 levels | 10 |
| 159 | Триумфальная площадь | `mayakovsky-square` | A | T | — | **C §8.7** | no single object | 10 |
| 160 | Лужнецкий метромост | `luzhniki-metro-bridge` | A | M | w154377057 | **SW §4.3** | one outline, area | 10E |
| 161 | Площадь Революции (3) |  | B | S | r18245698 r17594099 … | **C §14** | not in the named set: look by id | 30* |
| 162 | Спасо-хаус |  | B | S | w243920374 | **C §9.5** | one outline, 3 levels | 10 |
| 163 | Телецентр «Останкино», АСК-1 | `telecentre` | B | M | r3818407 | **NE §1.4** | 32 parts to 56 m, no colour | 10 |
| 164 | Дом Мельникова | `melnikov` | A | S | w224146643 | **C §9.3** | one outline, 2 levels | 9 |
| 165 | Марфо-Мариинская обитель | `marfo-mariinskaya` | A | S | w53551259 | **C §7.2** (C §12.6) | one outline, **no height** | 9 |
| 166 | Рождества Богородицы |  | A | S | r7583383 | **C §13.3** | one outline, **no height** | 9 |
| 167 | Церковь Троицы в Никитниках |  | A | S | w52467191 | **C §4.5** (C §13.3) | one outline, 1 levels | 9 |
| 168 | ДК им. Зуева | `zuev-club` | A− | T | w36735528 | **NE §9.7** | one outline, 1 levels | 9 |
| 169 | Дом Наркомфина | `narkomfin` | A | T | w37645151 | **C §11.4** (SW §8.7) | one outline, 6 levels | 9 |
| 170 | Свиссотель Красные Холмы |  | A | T | w35983848 | **SW §11** | one outline, h 142 | 9 |
| 171 | Музей архитектуры (Талызины) |  | B | S | w32693733 | **C §5.7** | one outline, 3 levels | 9 |
| 172 | Армянский собор | `armenian-cathedral` | B | T | r15544246 | **NE §9.7** | 8 parts to 30 m, no colour, h 4 | 9 |
| 173 | Московский планетарий | `planetarium` | B | T | r18135199 | **SW §8.7** | 26 parts to 28.7 m, no colour, h 28.7 | 9 |
| 174 | Парк культуры (кольц. / Сок.) |  | B | T | w45463075 w132429050 | **C §14** | ≈2 parts near it to 0 m | 27* |
| 175 | Гидропроект | `gidroproekt` | B | M | r2018324 | **NE §10.7** | 3 parts to 100 m, no colour, 3 levels | 9 |
| 176 | Театр Сатиры |  | C | S | r16682983 | **C §8.7** | one outline, 2 levels | 9 |
| 177 | Музей Ферсмана; Музей Московской железной дороги |  | C+ | T | n2161495261 w132469316 | **SW §13A** | point | 9 |
| 178 | Эдельвейс 27569173 (176); Алые Паруса -7707299 (179), 38027550/557; … | `edelweiss, alye-parusa, astrus` | C | M | w27569173 r7707299 … | **SW §13** | 2 parts without heights, 1 coloured, h 176 | 9 |
| 179 | Новокузнецкая pavilion |  | A | S | r18213777 | **C §7.2** (C §14) | 21 parts to 13 m, no colour, h 13 | 26* |
| 180 | Кропоткинская |  | A | S | n253039428 n1470892775 | **C §14** | point | 25* |
| 181 | Лефортовская тюрьма |  | C | T | r2019684 | **NE §15A** | one outline, area | 25* |
| 182 | Богородице-Рождественский монастырь | `rozhdestvensky` | A | S | w49578626 | **C §12.3** | one outline, 2 levels | 8 |
| 183 | Большое Вознесение у Никитских ворот |  | A | S | w32045644 | **C §13.3** | one outline, 3 levels | 8 |
| 184 | Кутафья |  | A | S | r3061015 | **K §2.3** | 5 parts to 13.5 m, 5 coloured, h 13.5 | 8 |
| 185 | Памятник Пушкину, «Известия», «Россия» | `pushkin-square` | A | S | n416562790 r1428877 … | **C §8.6** | point | 8 |
| 186 | Памятник Юрию Долгорукому | `dolgoruky` | A | S | n253124200 | **C §8.1** | point | 8 |
| 187 | Патриарший мост | `patriarch-bridge` | A | S | r1790163 | **C §6.2** (C §15) | 129 parts to 9.4 m, no colour | 8 |
| 188 | Софии Премудрости Божией в Средних Садовниках |  | A | S | w92227425 | **C §13.3** | one outline, **no height** | 8 |
| 189 | ЦУМ | `tsum` | A | S | r2669485 | **C §3.3** | 19 parts to 35 m, no colour, 7 levels | 8 |
| 190 | ДК им. Русакова | `rusakov-club` | A− | M | w45119508 | **NE §8.3** | 6 parts without heights, 2 coloured, 5 levels | 8 |
| 191 | Ростокинский акведук | `rostokino-aqueduct` | A | M | w44925120 | **NE §8.5** | one outline, **no height** | 8 |
| 192 | Таганская (кольц.) |  | B | S | w37770006 | **C §14** | not in the named set: look by id | 24* |
| 193 | Театр Наций |  | B | S | w47138160 | **C §11.4** | one outline, 5 levels | 8 |
| 194 | Добрынинская |  | B | T | w39578458 | **C §14** | not in the named set: look by id | 24* |
| 195 | Метро «Рижская» | `metro-rizhskaya` | B | T | r14987627 | **NE §12** | one outline, 1 levels | 24* |
| 196 | Покровский монастырь | `pokrovsky` | B | T | r4848258 | **NE §5.5** | 3 parts without heights, no colour | 8 |
| 197 | 70 «Москва» (Montreal 1967) |  | B+ | M | w23161470 | **NE §2.8** | one outline, 6 levels | 8 |
| 198 | Велотрек «Крылатское» | `velodrome` | B | M | r7621048 | **SW §13** | 3 parts without heights, no colour, 1 levels | 8 |
| 199 | Гостиницы «Измайлово» | `izmailovo-hotels` | B | M | w39251618 | **NE §6.3** | one outline, 29 levels | 8 |
| 200 | Малая спортивная арена |  | B | M | w127908276 | **SW §4.2** | one outline, 3 levels | 8 |
| 201 | Библиотека иностранной литературы |  | C | S | r55214 | **C §11.6** | one outline, 8 levels | 8 |
| 202 | Посольство Бразилии |  | C | S | w47031147 | **C §11.6** | one outline, 2 levels | 8 |
| 203 | Новоспасский |  | C+ | T | w533065240 | **NE §13.1** | one outline, area | 8 |
| 204 | Дорогомиловские, Бережковский, Лужнецкий ж/д (-1777562), Новоспасский … |  | C | M | r1777562 w533065240 … | **SW §13.2** | one outline, area | 8 |
| 205 | Чистые пруды |  | B | S | w31724111 | **C §14** | not in the named set: look by id | 23* |
| 206 | Октябрьская (кольц. / рад.) |  | B | T | r6913355 r6913368 | **C §14** | not in the named set: look by id | 23* |
| 207 | Аэростар; Росавиация |  | C | M | r391480 r391481 | **NE §15** | one outline, 9 levels | 23* |
| 208 | Красные Ворота, south |  | A | S | w34319587 | **C §14** | not in the named set: look by id | 22* |
| 209 | Краснопресненская |  | B | T | w37645205 | **C §14** | not in the named set: look by id | 22* |
| 210 | Смоленская (АПЛ) |  | B | T | w47218714 | **C §14** | not in the named set: look by id | 22* |
| 211 | Alexander II |  | A | S | n416562794 | **C §11A** | point, h 6 | 7 |
| 212 | «Дети — жертвы пороков взрослых», Болотная |  | A | S | n1081354475 | **C §11A** | point | 7 |
| 213 | Англиканская церковь Святого Андрея |  | A− | S | w52132579 | **C §13.3** | one outline, 3 levels | 7 |
| 214 | Боровицкая |  | A | S | r1360630 | **K §2.3** | 23 parts to 52 m, 23 coloured, h 54 | 7 |
| 215 | Кафедральный собор Святых Петра и Павла |  | A | S | r7524307 | **C §13.3** | 3 parts to 62 m, no colour, 3 levels | 7 |
| 216 | Сандуновские бани |  | A | S | r6812723 | **C §11.4** | one outline, 2 levels | 7 |
| 217 | Бородинский |  | A− | T | r1781381 | **SW §13.2** | one outline, area | 7 |
| 218 | Храм Воскресения в Сокольниках | `sokolniki-church` | A | T | w91208490 | **NE §8.1** | one outline, 5 levels | 7 |
| 219 | Измайловский остров, Покровский собор | `izmailovo-island` | A | M | w309523737 | **NE §6.1** | one outline, h 57 | 7 |
| 220 | Колесо «Солнце Москвы» | `solntse-moskvy` | A | M | w1093600277 | **NE §2.10** | one outline, h 140 | 7 |
| 221 | Космы и Дамиана в Старых Панех |  | B | S | r9308383 | **C §13.3** | 2 parts without heights, 2 coloured, 2 levels | 7 |
| 222 | Нехорошая квартира, дом Пигит |  | B | S | r7164364 | **C §11.4** | one outline, 5 levels | 7 |
| 223 | Николая в Котельниках |  | B | S | r14352897 | **C §13.3** | one outline, **no height** | 7 |
| 224 | Николая в Толмачах |  | B | S | w53548437 | **C §13.3** | one outline, **no height** | 7 |
| 225 | Новая Опера, сад Эрмитаж |  | B | S | r6741553 | **C §11.4** | one outline, 5 levels | 7 |
| 226 | Театр кукол им. Образцова | `obraztsov` | B | S | r13670814 | **NE §9.7** | not in the named set: look by id | 7 |
| 227 | Азимут Смоленская |  | B | T | r10899399 | **C §11.6** | one outline, h 84 | 21* |
| 228 | Мартина Исповедника (Таганка) |  | B | T | r12555469 | **NE §15** | one outline, **no height** | 7 |
| 229 | великомученицы Екатерины на Всполье |  | B | T | r7695875 | **C §13.3** | one outline, **no height** | 7 |
| 230 | Метро «Алексеевская» | `metro-alekseevskaya` | B | M | r1333246 | **NE §12** | one outline, **no height** | 21* |
| 231 | Южный речной вокзал | `south-river-station` | B | M | w66587749 | **SW §11** | one outline, 3 levels | 7 |
| 232 | Кузнецкий Мост |  | C | S | r18055693 | **C §14** | not in the named set: look by id | 21* |
| 233 | Посольство Дании |  | C | S | w47584795 | **C §11.6** | one outline, 1 levels | 7 |
| 234 | Общественная палата (Миусская) |  | C | T | r18558110 | **NE §15** | one outline, 6 levels | 7 |
| 235 | Московский нефтеперерабатывающий завод |  | C+ | M | r7371868 | **SW §13A** | one outline, area | 7 |
| 236 | Баррикадная |  | C | T | w37645201 | **C §14** | not in the named set: look by id | 20* |
| 237 | ВЭБ (дом-шкаф), пр. Сахарова |  | B | S | w130850432 | **C §11.6** (NE §15) | 4 parts without heights, 4 coloured, 15 levels | 19* |
| 238 | Домовый храм Иверской иконы на Полянке |  | C | S | w53553542 | **C §13.3** | one outline, **no height** | 19* |
| 239 | Министерство культуры |  | C | S | w52132608 | **C §11.6** | one outline, 4 levels | 19* |
| 240 | Engels, Пречистенские Ворота |  | A | S | n916076746 | **C §11A** | point | 6 |
| 241 | Lermontov, Красные Ворота |  | A | S | n1527894509 | **C §11A** | point | 6 |
| 242 | Беклемишевская (Москворецкая) |  | A | S | r1360651 | **K §2.3** | 31 parts to 48 m, 31 coloured, h 46.2 | 6 |
| 243 | Большой Краснохолмский |  | A | S | r5365101 | **C §15** (SW §13.2) | 11 parts without heights, 1 coloured | 6 |
| 244 | Большой Устьинский |  | A | S | r3571210 | **C §15** | one outline, area | 6 |
| 245 | Николая в Пыжах |  | A | S | r8453866 | **C §13.3** | one outline, **no height** | 6 |
| 246 | Особняк Арсения Морозова | `a-morozov` | A | S | r5371125 | **C §11.1** | one outline, 2 levels | 6 |
| 247 | Памятник героям Плевны |  | A | S | n3047362972 | **C §4.5** | point | 6 |
| 248 | Странноприимный дом (Склифосовского) | `sklif` | A− | S | r16374693 | **C §11.6** (NE §9.7) | one outline, 3 levels | 6 |
| 249 | Царская |  | A | S | r1360663 | **K §2.3** | one outline, h 16 | 6 |
| 250 | Центральный детский магазин | `detsky-mir` | A | S | r19569819 | **C §4.2** | one outline, 8 levels | 6 |
| 251 | вмч. Никиты |  | A | S | w151077511 | **C §13.3** | one outline, 2 levels | 6 |
| 252 | Храм Никиты Мученика | `nikita-basmannaya` | A− | T | r2379668 | **NE §4.3** | one outline, 2 levels | 6 |
| 253 | Дворец гимнастики Ирины Винер |  | A | M | w584904933 | **SW §4.2** | one outline, h 40 | 6 |
| 254 | Церковь Троицы в Останкине | `ostankino-trinity` | A | M | r7505329 | **NE §1.3** | one outline, 2 levels | 6 |
| 255 | Апостола Иоанна Богослова под Вязом |  | B | S | w84675632 | **C §13.3** | one outline, 2 levels | 6 |
| 256 | Зачатьевский монастырь | `zachatyevsky` | B+ | S | w52434927 | **C §12.4** | 9 parts to 24 m, 4 coloured | 6 |
| 257 | Петра и Павла |  | B | S | w52387394 | **C §13.3** | one outline, 2 levels | 6 |
| 258 | РАМТ | `ramt` | B | S | r365169 | **C §3.2** | 78 parts to 30 m, no colour, 4 levels | 6 |
| 259 | Тверская ул., 21 Музей современной истории (Английский клуб): A: … |  | B | S | r16685841 | **C §8.4** | one outline, 3 levels | 6 |
| 260 | Трёх Святителей на Кулишках |  | B | S | r7623552 | **C §13.3** | 2 parts without heights, no colour, 2 levels | 6 |
| 261 | Аптекарский огород | `aptekarsky` | B | T | r14212255 | **NE §9.7** | 5 parts without heights, 1 coloured | 6 |
| 262 | Пушкинский (Андреевский) пешеходный |  | B | T | r7613320 | **SW §13.2** | 31 parts to 9.34 m, 31 coloured | 6 |
| 263 | Смоленский метромост |  | B | T | r8872094 | **SW §13.2** | one outline, area | 6 |
| 264 | Создателям первого спутника Земли |  | B | T | n3111400723 | **NE §15A** | point, h 7 | 6 |
| 265 | Бородинская панорама | `borodino-panorama` | B | M | r8310817 | **SW §9.3** | 4 parts without heights, no colour, 3 levels | 6 |
| 266 | Дворец водных видов спорта |  | B | M | w127909765 | **SW §4.2** | one outline, 7 levels | 6 |
| 267 | Де Голль, у гостиницы «Космос» |  | B | M | n1019315274 | **NE §15A** | point | 6 |
| 268 | Палеонтологический музей | `paleo` | B | M | n12811381906 | **SW §13** | point | 6 |
| 269 | Салтыковский, Преображенский metro bridge r11331274 |  | B | M | r11331274 | **NE §13.1** | one outline, area | 6 |
| 270 | Узкое | `uzkoye` | B | M | r14345299 w48343516 … | **SW §12** | 12 parts to 27 m, 5 coloured | 6 |
| 271 | Президент-Отель 42766205 | `presidium neighbours` | C | S | w42766205 | **SW §13** | 2 parts without heights, no colour, 15 levels | 6 |
| 272 | Сатирикон |  | C | T | w151133370 | **NE §15** | one outline, 4 levels | 6 |
| 273 | Стадион им. Стрельцова | `streltsov` | C | T | r2788846 | **SW §11** | 23 parts to 99 m, 1 coloured | 18* |
| 274 | Экипажу «Курска», у музея Вооружённых сил |  | C+ | T | n971973904 | **NE §15A** | point | 6 |
| 275 | Круглые дома: Нежинская 13 and Довженко 6 |  | C+ | M | n4511608906 | **SW §13A** | point | 6 |
| 276 | П. И. Багратиону; Хо Ши Мину; Холмсу и Ватсону; «Офицеры» |  | C+ | M | n253221694 n417283706 … | **SW §13A** | point, h 10 | 6 |
| 277 | ЦИК, Б. Черкасский |  | C | S | w317918942 | **C §11.6** | one outline, 4 levels | 16* |
| 278 | Rachmaninov, Strastnoy |  | A | S | n2568228440 | **C §11A** | point | 5 |
| 279 | Водовзводная |  | A | S | r1360648 | **K §2.3** | 48 parts to 57.7 m, 48 coloured, h 61.25 | 5 |
| 280 | Григория Неокесарийского в Дербицах |  | A | S | r11661228 | **C §13.3** | one outline, **no height** | 5 |
| 281 | Дом Моссельпрома |  | A | S | w255069618 | **C §11.4** | one outline, 7.5 levels | 5 |
| 282 | Космы и Дамиана на Маросейке |  | A | S | w52504840 | **C §13.3** | one outline, **no height** | 5 |
| 283 | Николая На Берсеневке В Верхних Садовника |  | A | S | w48859890 | **C §13.3** | one outline, **no height** | 5 |
| 284 | Памятник Г. К. Жукову | `zhukov` | A | S | n660203683 | **K §1** | point, h 6 | 5 |
| 285 | Скорбященская церковь |  | A | S | r6897502 | **C §13.3** | one outline, 3 levels | 5 |
| 286 | Троицкий |  | A | S | r7707305 | **C §15** | 100 parts to 25.5 m, 100 coloured | 5 |
| 287 | Троицы Живоначальной в Листах |  | A− | S | r19595736 | **C §13.3** | one outline, 2 levels | 5 |
| 288 | Угловая Арсенальная (Собакина) |  | A | S | r1360653 | **K §2.3** | 21 parts to 57 m, 21 coloured, h 60 | 5 |
| 289 | Lenin, Калужская площадь |  | A | T | n257089557 | **C §11A** | point, h 22 | 5 |
| 290 | Mayakovsky |  | A | T | n566683529 | **C §8.7** | point, h 10 | 5 |
| 291 | Крутицкое подворье | `krutitsy` | A− | T | r19809008 | **NE §5.4** (SW §6.5) | one outline, area | 5 |
| 292 | Казанская церковь |  | A | M | w37801055 | **SW §2.2** | one outline, **no height** | 5 |
| 293 | Павильон № 58 «Украина» («Слово») | `vdnh-pavilion-58` | A | M | w28847475 | **NE §2.8** | 3 parts without heights, no colour, 3 levels | 5 |
| 294 | Аптека Феррейна |  | B | S | w31560527 | **C §4.5** | one outline, 3 levels | 5 |
| 295 | Введения во Богородицы в Барашах |  | B | S | r8062619 | **C §13.3** | one outline, 4 levels | 5 |
| 296 | Вознесения Господня на Никитской |  | B | S | r8463582 | **C §13.3** | 2 parts to 15 m, 2 coloured, h 10 | 5 |
| 297 | Вторая Безымянная |  | B | S | r3229567 | **K §2.3** | 17 parts to 32 m, 17 coloured, h 30.2 | 5 |
| 298 | Михаила и Фёдора Черниговских |  | B | S | r7106735 | **C §13.3** | one outline, **no height** | 5 |
| 299 | Набатная |  | B | S | r1360661 | **K §2.3** | 19 parts to 32 m, 19 coloured, h 38 | 5 |
| 300 | Николая |  | B | S | r10319252 | **C §13.3** | one outline, 2 levels | 5 |
| 301 | Николая в Заяицком |  | B | S | r9529826 | **C §13.3** | one outline, **no height** | 5 |
| 302 | Николая в Кленниках |  | B | S | r7259821 | **C §13.3** | 2 parts without heights, 1 coloured, 2 levels | 5 |
| 303 | Первая Безымянная |  | B | S | r1360642 | **K §2.3** | 15 parts to 36.5 m, 15 coloured, h 34.15 | 5 |
| 304 | Святой Живоначальной Троицы в Хохлах |  | B | S | r8043044 | **C §13.3** | one outline, 2 levels | 5 |
| 305 | Средняя Арсенальная (Гранёная) |  | B | S | r1360654 | **K §2.3** | 17 parts to 44 m, 17 coloured, h 28.9 | 5 |
| 306 | Феодора Студита у Никитских Ворот |  | B | S | r9326509 | **C §13.3** | one outline, 1 levels | 5 |
| 307 | Dominion Tower | `dominion` | B | T | w52462299 | **SW §13** | one outline, 7 levels | 5 |
| 308 | Бахметьевский гараж | `bakhmetevsky` | B | T | w29070592 | **NE §9.7** | one outline, 2 levels | 5 |
| 309 | Золотое кольцо |  | B | T | r10899400 | **C §11.6** | 4 parts without heights, no colour, h 80 | 5 |
| 310 | Новоарбатский |  | B | T | r2135508 | **SW §13.2** | one outline, area | 5 |
| 311 | Петра и Павла в Лефортове (Солдатская) |  | B− | T | w133254630 | **NE §15** | one outline, **no height** | 5 |
| 312 | Усадьба Шаляпина |  | B | T | r9938302 | **SW §13A** | one outline, area | 5E |
| 313 | Ф. М. Достоевскому, у Мариинской больницы |  | B | T | n1712547072 | **NE §15A** | point | 5E |
| 314 | Покрова в Рубцове |  | B | M | w49588578 | **NE §15** | one outline, 2 levels | 5 |
| 315 | Тихвинской иконы в Алексеевском | `tikhvin-alekseevskoe` | B | M | r17704848 | **NE §9.7** | one outline, **no height** | 5 |
| 316 | УСЗ «Дружба» |  | B | M | w52708461 | **SW §4.2** | one outline, **no height** | 5 |
| 317 | Усадьба Алтуфьево | `altufyevo` | B | M | r17590149 | **NE §12** | one outline, area | 5 |
| 318 | ЦЭМИ | `cemi` | B | M | w41183746 | **SW §13** | one outline, 22 levels | 5 |
| 319 | Церковь Троицы в Троице-Лыкове | `troitse-lykovo` | B | M | w48764342 | **SW §12** | one outline, **no height** | 5 |
| 320 | Дом-музей Лермонтова |  | C | S | w300426887 | **C §11.6** | one outline, 2 levels | 5 |
| 321 | МХАТ Горького |  | C | S | w47675276 | **C §11.4** | one outline, 6 levels | 5 |
| 322 | Музей Отечественной войны 1812 года |  | C+ | S | n6055217813 | **C §11B** | point | 5E |
| 323 | Музей русской иконы |  | C | S | w151077489 | **C §11.6** | one outline, 2 levels | 5 |
| 324 | Покрова в Красном Селе |  | C | T | r14110523 | **NE §15** | one outline, 2 levels | 5 |
| 325 | Андреевские автодорожный / железнодорожный |  | C+ | M | r6090271 r1782155 | **SW §13.2** | one outline, area | 5 |
| 326 | Белорусские (Филёвские) ж/д |  | C+ | M | w147239673 w819012178 | **SW §13.2** | one outline, area | 5 |
| 327 | Гребной канал | `rowing` | C | M | r71894 | **SW §13** | 10 parts without heights, no colour | 5 |
| 328 | Парк Дружбы, «Дети мира» |  | C+ | M | n2033713598 n3933035975 … | **NE §15A** | point | 5 |
| 329 | Griboyedov, Чистые пруды |  | A | S | n416562786 | **C §11A** | point | 4 |
| 330 | Repin, Болотная площадь |  | A | S | n1070716586 | **C §11A** | point | 4 |
| 331 | Timiryazev, Никитские Ворота |  | A | S | n416562791 | **C §11A** | point | 4 |
| 332 | Vysotsky, Strastnoy (Petrovskie Vorota) |  | A | S | n416562789 | **C §11A** | point | 4 |
| 333 | Дом Перцовой | `pertsova` | A | S | w52434899 | **C §6.3** | one outline, 5 levels | 4 |
| 334 | Елисеевский магазин | `eliseevsky` | A | S | r4042346 | **C §8.5** | one outline, 3 levels | 4 |
| 335 | Илии Пророка Обыденная |  | A | S | r18096252 | **C §13.3** | 2 parts without heights, no colour, 2 levels | 4 |
| 336 | Концертный зал Чайковского |  | A | S | r16682984 | **C §8.7** | one outline, 6 levels | 4 |
| 337 | Николая в Звонарях |  | A− | S | r6812719 | **C §13.3** | one outline, 3 levels | 4 |
| 338 | Никольская |  | A | S | r1359372 | **K §2.3** | 16 parts to 73.5 m, 15 coloured, h 70.4 | 4 |
| 339 | Особняк Зинаиды Морозовой | `z-morozova` | A | S | w51049346 | **C §11.2** | one outline, 2 levels | 4 |
| 340 | Рождества Богоматери |  | A | S | r12198830 | **C §13.3** | one outline, **no height** | 4 |
| 341 | Саввинское подворье | `savvinskoye` | A | S | r451293 | **C §8.3** | one outline, **no height** | 4 |
| 342 | Сенатская |  | A | S | r1359374 | **K §2.3** | 6 parts to 34 m, 6 coloured, h 34 | 4 |
| 343 | Симеона Столпника за Яузой |  | A | S | w37769988 | **C §13.3** | one outline, **no height** | 4 |
| 344 | Центральный телеграф | `telegraph` | A | S | r451292 | **C §8.2** | 3 parts without heights, 1 coloured | 4 |
| 345 | Brodsky, Новинский бульвар (ring) |  | A | T | n2574198424 | **C §11A** | point | 4 |
| 346 | Мост Богдана Хмельницкого | `khmelnitsky-bridge` | A | T | r6879112 | **SW §8.6** | one outline, area | 4 |
| 347 | Рогожская слобода | `rogozhskoye` | A | T | w49260766 | **NE §5.2** | one outline, **no height** | 4 |
| 348 | Ярославский вокзал | `yaroslavsky` | A | T | r1397947 | **NE §3.3** | one outline, 4 levels | 4 |
| 349 | Арка главного входа ВДНХ | `vdnh-arch` | A | M | r1391529 | **NE §2.1** | 206 parts to 32 m, 62 coloured, h 32 | 4 |
| 350 | Фонтан «Дружба народов» | `fountain-druzhba` | A | M | w65575928 | **NE §2.3** | one outline, area | 4 |
| 351 | Фонтан «Каменный цветок» | `fountain-stone-flower` | A | M | w287609328 | **NE §2.4** | one outline, area | 4 |
| 352 | Церковь Усекновения главы Иоанна Предтечи | `dyakovo` | A | M | r7253310 | **SW §2.3** | 4 parts without heights, no colour | 4 |
| 353 | Patriarch Hermogen, Александровский сад |  | B | S | n2390706732 | **C §11A** | point | 4 |
| 354 | Балчуг 1 (Кемпински) |  | B | S | w44185735 | **C §7.2** | one outline, 9 levels | 4 |
| 355 | Власия в Старой Конюшенной слободе |  | B | S | w176241685 | **C §13.3** | one outline, **no height** | 4 |
| 356 | Воскресения Словущего (апостола Филиппа) |  | B | S | w166222246 | **C §13.3** | one outline, **no height** | 4 |
| 357 | Воскресения Словущего на Успенском Вражке |  | B | S | r7259659 | **C §13.3** | 5 parts to 25 m, 2 coloured, h 20 | 4 |
| 358 | Гоголь: дом Талызина |  | B | S | r5371132 | **C §11.4** | one outline, 2 levels | 4 |
| 359 | Заиконоспасский собор |  | B | S | w84690464 | **C §4.5** | one outline, **no height** | 4 |
| 360 | Иверской иконы Божьей Матери на Всполье |  | B | S | r7483246 | **C §13.3** | one outline, **no height** | 4 |
| 361 | Иоанна Богослова на Бронной |  | B | S | r9535897 | **C §13.3** | one outline, 2 levels | 4 |
| 362 | Комендантская (Колымажная) |  | B | S | r1360655 | **K §2.3** | 5 parts to 41 m, 5 coloured, h 41.25 | 4 |
| 363 | Константино-Еленинская |  | B | S | r1360645 | **K §2.3** | 21 parts to 39 m, 21 coloured, h 36.8 | 4 |
| 364 | Марона Пустынника |  | B | S | r15469780 | **C §13.3** | 7 parts to 17 m, no colour | 4 |
| 365 | Николая |  | B | S | r6941118 | **C §13.3** | one outline, **no height** | 4 |
| 366 | Оружейная (Конюшенная) |  | B | S | r1360631 | **K §2.3** | 9 parts to 38.3 m, 9 coloured, h 32.65 | 4 |
| 367 | Петровская (Угрешская) |  | B | S | r1360660 | **K §2.3** | 9 parts to 29 m, 9 coloured, h 27.15 | 4 |
| 368 | Покрова Богородицы |  | B | S | w76633314 | **C §13.3** | one outline, 2 levels | 4 |
| 369 | Сергия Радонежского в Крапивниках |  | B | S | r18420802 | **C §13.3** | one outline, 1 levels | 4 |
| 370 | Спаса Преображения |  | B | S | w534370303 | **C §13.3** | one outline, **no height** | 4 |
| 371 | Театр оперетты |  | B | S | w46513023 | **C §11.6** | one outline, 5 levels | 4 |
| 372 | Усадьба Луниных |  | B | S | w255690525 | **C §11.4** | one outline, 2 levels | 4 |
| 373 | Успения Богородицы в Печатниках |  | B | S | r9688342 | **C §13.3** | one outline, 2 levels | 4 |
| 374 | Успения Богородицы на Чижевском подворье |  | B | S | r18245700 | **C §13.3** | 4 parts without heights, 3 coloured, 2 levels | 4 |
| 375 | Храм Варвары Великомученицы |  | B | S | r19079948 | **K §10.3** | 2 parts without heights, no colour, 2 levels | 4 |
| 376 | Центральный дом литераторов |  | B | S | w47031131 | **C §11.6** | one outline, 4 levels | 4 |
| 377 | Церковь Георгия на Псковской горке |  | B | S | r19084834 | **K §10.3** | 7 parts without heights, 7 coloured, 2 levels | 4 |
| 378 | Церковь Максима Блаженного |  | B | S | r19083613 | **K §10.3** | 3 parts without heights, 3 coloured, 1 levels | 4 |
| 379 | вмч. Георгия Победоносца в Ендове |  | B | S | r9969079 | **C §13.3** | one outline, 3 levels | 4 |
| 380 | вмч. Георгия Победоносца в Старых Лучниках |  | B | S | r10485566 | **C §13.3** | 5 parts without heights, 5 coloured, 2 levels | 4 |
| 381 | иконы «Знамение» |  | B | S | w252370791 | **C §13.3** | one outline, 1 levels | 4 |
| 382 | святителей Афанасия и Кирилла на Сивцевом Вражке |  | B | S | r7725971 | **C §13.3** | one outline, 2 levels | 4 |
| 383 | Горбатый мост |  | B | T | w475557763 | **SW §13A** | one outline, area | 4 |
| 384 | Дом-музей Васнецова | `vasnetsov` | B | T | w45627008 | **NE §9.7** | one outline, 1 levels | 4 |
| 385 | Древлеправославный храм в честь Покрова Богородицы |  | B | T | r12344757 | **C §13.3** | one outline, **no height** | 4 |
| 386 | Лефортовский дворец | `lefortovo-palace` | B | T | r946824 | **NE §4.3** | one outline, 4 levels | 4 |
| 387 | Московский дворец молодёжи (МДМ) |  | B | T | r1834559 | **SW §13A** | 4 parts without heights, no colour, h 17 | 4 |
| 388 | Ново-Алексеевский монастырь, Красносельская |  | B | T | r4719444 w44778340 | **NE §15A** | one outline, area | 4 |
| 389 | Церковь Девяти мучеников Кизических |  | B | T | w37645144 | **C §11.6** | one outline, 5 levels | 4 |
| 390 | Белокаменная |  | B+ | M | w61411451 | **NE §13.2** | not in the named set: look by id | 4 |
| 391 | Благовещения в Петровском парке |  | B− | M | w26233081 | **NE §15** | one outline, 2 levels | 4 |
| 392 | Димитрия Солунского, Благуша | `solunsky` | B | M | w425338603 | **NE §12** | one outline, 1 levels | 4 |
| 393 | Круговая кинопанорама |  | B | M | w28852204 | **NE §2.8** | one outline, 3 levels | 4 |
| 394 | Рождества Христова в Измайлове |  | B− | M | w44448153 | **NE §15** | one outline, 1 levels | 4 |
| 395 | Усадьба Покровское-Стрешнево | `pokrovskoye-streshnevo` | B | M | w104264562 | **NE §11.5** | one outline, **no height** | 4 |
| 396 | Усадьба Свиблово | `sviblovo` | B | M | r13110742 | **NE §12** | one outline, area | 4 |
| 397 | Успения в Вешняках |  | B− | M | w422097888 | **NE §15** | one outline, 6 levels | 4 |
| 398 | Савой |  | C | S | r6210567 | **C §11.6** | one outline, 5 levels | 4 |
| 399 | Воскресения и Покрова (Токмаков пер.) |  | C+ | T | w131173273 | **NE §15** | one outline, 2 levels | 4 |
| 400 | Знамения на Рижской (Переяславская слобода) |  | C+ | T | w172839719 | **NE §15** | one outline, **no height** | 4 |
| 401 | Ирины (Троицы) на Бауманской |  | C+ | T | w130538871 | **NE §15** | one outline, 1 levels | 4 |
| 402 | Центр международной торговли, Crowne Plaza | `wtc` | C | T | — | **SW §13** | no single object | 4 |
| 403 | Битца, конно-спортивный комплекс |  | C | M | r4229877 | **SW §13A** | one outline, area | 4 |
| 404 | Бориса и Глеба в Дегунине |  | C+ | M | w230808640 | **NE §15** | one outline, 3 levels | 4 |
| 405 | Знамения в Ховрине / Аксиньине |  | C+ | M | w116777383 w242466020 | **NE §15** | one outline, 2 levels | 4 |
| 406 | Метрополис |  | C | M | w48225794 | **NE §15** | one outline, 11 levels | 4 |
| 407 | Николая в Покровском |  | C+ | M | r7332451 | **NE §15** | one outline, 1 levels | 4 |
| 408 | Онкоцентр им. Блохина | `onco` | C | M | w425381597 | **SW §13** | one outline, 24 levels | 4 |
| 409 | Рождества Богородицы во Владыкине |  | C+ | M | r13887231 | **NE §15** | one outline, 1 levels | 4 |
| 410 | Театр им. Н. Сац | `sats` | C+ | M | w37786997 | **SW §13** | one outline, **no height** | 4 |
| 411 | Троицы в Свиблове |  | C+ | M | w44077483 | **NE §15** | one outline, 5 levels | 4 |
| 412 | A. N. Ostrovsky, Малый театр |  | A | S | n4639900102 | **C §11A** | point | 3 |
| 413 | Chekhov, Камергерский |  | A | S | n1161887274 | **C §11A** | point | 3 |
| 414 | Khachaturian, Брюсов переулок |  | A | S | n1145283024 | **C §11A** | point | 3 |
| 415 | Sholokhov, Гоголевский |  | A | S | n1352865160 | **C §11A** | point | 3 |
| 416 | Shukhov, Сретенский / Тургеневская |  | A | S | n416562785 | **C §11A** | point | 3E |
| 417 | Vorovsky, Кузнецкий Мост / Б. Лубянка |  | A | S | n1559435148 | **C §11A** | point | 3 |
| 418 | «Чайный дом» Перлова |  | A | S | r15671461 | **C §11.4** | one outline, 3 levels | 3 |
| 419 | «Часы мира», «Времена года», Охотный ряд | `manezhnaya` | A | S | r1362329 r6233742 | **K §9.2** | one outline, area | 3 |
| 420 | Высоко-Петровский монастырь | `vysoko-petrovsky` | A | S | w52613460 | **C §12.1** | one outline, 2 levels | 3 |
| 421 | Дом культуры «ГЭС-2» | `ges-2` | A | S | r13573686 | **C §6.6** | one outline, 3 levels | 3 |
| 422 | Знаменский собор |  | A− | S | r19080710 | **K §10.3** | 7 parts without heights, 5 coloured, 2 levels | 3 |
| 423 | Кекушева |  | A− | S | w76633251 | **C §11.4** | one outline, 3 levels | 3 |
| 424 | Колокольня Иоанна Предтечи под Бором |  | A | S | r7402497 | **C §7.2** (C §13.3) | one outline, 3 levels | 3 |
| 425 | Колокольня Троицы в Серебряниках |  | A | S | r17443823 | **C §13.3** | one outline, 3 levels | 3 |
| 426 | МГУ на Моховой | `mgu-mokhovaya` | A | S | r3389046 r15344966 … | **C §5.1** | 2 parts without heights, 1 coloured, 4 levels | 3 |
| 427 | Особняк Рябушинского (музей Горького) | `ryabushinsky` | A | S | w46932330 | **C §11.3** | one outline, 2 levels | 3 |
| 428 | Ресторан «Прага», «Художественный» | `praga` | A | S | w160232266 w35814561 | **C §9.4** | one outline, 4 levels | 3 |
| 429 | Стена Цоя | `tsoi-wall` | A | S | w47291363 | **C §9.2** | one outline, 2 levels | 3 |
| 430 | Успения Богородицы на Могильцах |  | A | S | r10967050 | **C §13.3** | one outline, **no height** | 3 |
| 431 | Дерожинская |  | A− | T | w45819339 | **C §11.4** | one outline, **no height** | 3 |
| 432 | 18 «Беларусь» |  | A− | M | r19626017 | **NE §2.8** | 121 parts to 19.12 m, no colour, 8 levels | 3 |
| 433 | Павильон «Космос» | `vdnh-kosmos` | A | M | r6922687 | **NE §2.6** | 397 parts to 68 m, no colour, h 68 | 3 |
| 434 | Церковь Покрова в Медведкове | `medvedkovo` | A− | M | w26233885 | **NE §12** | one outline, 1 levels | 3 |
| 435 | A. N. Tolstoy, Никитские Ворота |  | B | S | n2872507949 | **C §11A** | point | 3 |
| 436 | Krupskaya, Сретенский |  | B | S | n416562788 | **C §11A** | point | 3 |
| 437 | Leo Tolstoy, Поварская 52 |  | B | S | n3651472308 | **C §11A** | point | 3 |
| 438 | Rostropovich, Брюсов / Елисеевский |  | B | S | n2157117342 | **C §11A** | point | 3 |
| 439 | Ансамбль на Солянке 1 |  | B | S | r450822 | **C §11.4** | one outline, 6 levels | 3 |
| 440 | Биржа |  | B | S | w50885565 | **C §4.5** | one outline, 3 levels | 3 |
| 441 | Благовещенская |  | B | S | r3229300 | **K §2.3** | 35 parts to 32 m, 35 coloured, h 30.7 | 3 |
| 442 | Воскресения Словущего в Барашах |  | B | S | w42503887 | **C §13.3** | one outline, 6 levels | 3 |
| 443 | Дом архитектора/литераторов, Святополк-Четвертинский |  | B | S | w52435403 | **C §11.4** | one outline, 9 levels | 3 |
| 444 | Дом-музей Тургенева |  | B | S | w76618921 | **C §11.6** | one outline, 1 levels | 3 |
| 445 | Дом-усадьба Черткова |  | B | S | w32616458 | **C §11.6** | one outline, 3 levels | 3 |
| 446 | Илии пророка |  | B | S | w676561518 | **C §13.3** | 3 parts to 16 m, 3 coloured, h 16 | 3 |
| 447 | Малый Москворецкий |  | B | S | r1907300 | **C §15** | one outline, area | 3 |
| 448 | Малый Устьинский |  | B | S | r1837280 | **C §15** | one outline, area | 3 |
| 449 | Михаила Архангела |  | B | S | r8443298 | **C §13.3** | one outline, **no height** | 3 |
| 450 | Николая |  | B | S | w224921691 | **C §13.3** | one outline, **no height** | 3 |
| 451 | Николая в Кузнецкой Слободе |  | B | S | w110894021 | **C §13.3** | one outline, **no height** | 3 |
| 452 | Николая в Старом Ваганькове |  | B | S | w165740280 | **C §13.3** | 4 parts to 17 m, 4 coloured, 2 levels | 3 |
| 453 | Опекунский совет |  | B | S | r17361977 | **C §11.4** | one outline, 3 levels | 3 |
| 454 | Покрова Богородицы |  | B | S | w136577481 | **C §13.3** | one outline, 2 levels | 3 |
| 455 | Почтамт |  | B | S | r418691 | **C §11.4** | one outline, 3 levels | 3 |
| 456 | Преображения Господня, что на Песках |  | B | S | r7688144 | **C §13.3** | one outline, 2 levels | 3 |
| 457 | Святого Пророка Божия Илии |  | B | S | w40437974 | **C §13.3** | one outline, 3 levels | 3 |
| 458 | Священномученика Антипы на Колымажном дворе |  | B | S | r2424377 | **C §13.3** | 10 parts to 27 m, no colour | 3 |
| 459 | Софии Премудрости Божией |  | B | S | r11369155 | **C §13.3** | one outline, 1 levels | 3 |
| 460 | Старый Английский двор |  | B | S | r19075670 | **K §10.3** | one outline, 2 levels | 3 |
| 461 | Тайницкая |  | B | S | r3229147 | **K §2.3** | 27 parts to 40 m, 27 coloured, h 38.4 | 3 |
| 462 | Троицы Живоначальной в Вишняках |  | B | S | r7455707 | **C §13.3** | one outline, **no height** | 3 |
| 463 | Троицы Живоначальной в Серебряниках |  | B | S | r17443827 | **C §13.3** | one outline, 1 levels | 3 |
| 464 | Усекновения главы Иоанна Предтечи под Бором |  | B | S | r7402492 | **C §13.3** | one outline, 1 levels | 3 |
| 465 | Успения Богородицы |  | B | S | r7968458 | **C §13.3** | one outline, **no height** | 3 |
| 466 | Успения Богородицы на Успенском вражке |  | B | S | r10165684 | **C §13.3** | 3 parts to 15 m, 2 coloured, 2 levels | 3 |
| 467 | «Дружба навеки», Тишинская площадь |  | B | T | n664908423 | **NE §15A** | point, h 42 | 3 |
| 468 | Казанской Божией Матери |  | B | T | r6913366 | **C §13.3** | 43 parts to 22.75 m, 41 coloured | 3 |
| 469 | Николы на Щепах |  | B | T | r7688142 | **C §11.6** | one outline, 4 levels | 3 |
| 470 | Тверской путепровод |  | B− | T | r6050383 | **NE §13.1** | 57 parts to 25 m, no colour | 3 |
| 471 | Трифона в Напрудном | `trifon` | B | T | w108149013 | **NE §9.7** | one outline, 2 levels | 3 |
| 472 | 11 «Казахстан» |  | B | M | r14450821 | **NE §2.8** | 4 parts without heights, no colour, 3 levels | 3 |
| 473 | 14 «Азербайджан» |  | B | M | w28852152 | **NE §2.8** | 2 parts to 23 m, no colour, h 18 | 3 |
| 474 | Андроновка |  | B | M | w241752897 | **NE §13.2** | one outline, 1 levels | 3 |
| 475 | Даниловский рынок | `danilovsky` | B | M | r7025807 | **SW §11** | 2 parts to 20 m, 1 coloured, h 20 | 3 |
| 476 | Дом-корабль, Б. Тульская 2 | `ship-house` | B | M | w29279101 | **SW §11** | 2 parts without heights, no colour, 18 levels | 3 |
| 477 | Подводная лодка Б-396, экраноплан | `tushino-museum` | B | M | w122743551 | **NE §11.2** | one outline, area | 3 |
| 478 | Спасские (Задние) ворота |  | B | M | r7253305 | **SW §2.2** | one outline, **no height** | 3 |
| 479 | Усадьба Михалково | `mikhalkovo` | B | M | r10045084 | **NE §12** | one outline, area | 3 |
| 480 | Фонтан «Золотой колос» | `fountain-zolotoy-kolos` | B | M | w45759185 | **NE §2.5** | one outline, area | 3 |
| 481 | Церковь Георгия Победоносца |  | B | M | w74203146 | **SW §2.2** | one outline, **no height** | 3 |
| 482 | Астаховский, Тессинский, Высокояузский |  | C | S | r1837282 r1837272 … | **C §15** (NE §13.1) | one outline, area | 3 |
| 483 | Геологический музей Вернадского |  | C | S | w31482144 | **C §11.6** | one outline, 3 levels | 3 |
| 484 | Дом-музей Скрябина |  | C | S | w343180316 | **C §11.6** | one outline, 2 levels | 3 |
| 485 | МДХ, Кузнецкий Мост 11 |  | C | S | r2669510 | **C §11.6** | one outline, 1 levels | 3 |
| 486 | Новый Манеж |  | C | S | r8675640 | **C §11.6** | 2 parts without heights, 2 coloured, 1 levels | 3 |
| 487 | Памятник «Возрождение», Лужкову, Щусеву and other small bronzes |  | C | S | n1359123449 n14208354052 | **C §11B** | point | 3 |
| 488 | Садовнический, Комиссариатский, Зверев, Шлюзовой |  | C+ | S | w161280390 w129508205 … | **C §15** | one outline, area | 3 |
| 489 | Синагога на Большой Бронной |  | C | S | w52122728 | **C §13.3** | one outline, 5 levels | 3 |
| 490 | Театр на Бронной |  | C | S | r9341259 | **C §11.6** | one outline, 4 levels | 3 |
| 491 | Ульяновская эстакада r5365048, Олений мост w165542762, Спасский мост … |  | C | S | r5365048 w165542762 … | **NE §13.1** | one outline, area | 3 |
| 492 | Крестовский путепровод |  | C | T | r19051227 | **NE §13.1** | one outline, area | 3 |
| 493 | М. К. Морозова |  | C | T | w47512415 | **C §11.4** | one outline, 1.5 levels | 3 |
| 494 | Московский еврейский общинный центр |  | C+ | T | w29070590 | **NE §15** | one outline, 7 levels | 3 |
| 495 | Николая в Новой Слободе |  | C+ | T | r8264136 | **NE §15** | 2 parts to 9 m, no colour, 3 levels | 3 |
| 496 | Троицы на Пятницком кладбище |  | C+ | T | w84442103 | **NE §15** | one outline, 2 levels | 3 |
| 497 | Усадьба Трубецких, Дворец молодёжи, Клуб «Каучук», Погодинская изба … | `trubetskoy` | C | T | w74200772 | **SW §8.7** | one outline, 2 levels | 3 |
| 498 | Воздвижения в Алтуфьеве |  | C+ | M | w50612064 | **NE §15** | one outline, **no height** | 3 |
| 499 | Космы и Дамиана, Космодемьянское |  | C+ | M | w48333936 | **NE §15** | one outline, **no height** | 3 |
| 500 | Матросский 1956 |  | C+ | M | w538433000 | **NE §13.1** | one outline, area | 3 |
| 501 | Преображения в Богородском |  | C+ | M | w154363989 | **NE §15** | one outline, 1 levels | 3 |
| 502 | Рождества Иоанна Предтечи (Сокольники) |  | C+ | M | w474728685 | **NE §15** | one outline, h 8 | 3 |
| 503 | Арбатская (Филёвская) |  | A | S | r3339829 | **C §14** | ≈30 parts near it to 12 m | 8* |
| 504 | Chernyshevsky, Покровский бульвар |  | A | S | n489814793 | **C §11A** | point | 2 |
| 505 | Stanislavsky and Nemirovich-Danchenko, Камергерский |  | A | S | n3058809530 | **C §11A** | point | 2 |
| 506 | Дворец Юсуповых |  | A | S | w52769675 | **C §11.4** | one outline, **no height** | 2 |
| 507 | Дом Нирнзее |  | A | S | w31560938 | **C §11.4** | one outline, 10 levels | 2 |
| 508 | Дом Пороховщикова |  | A | S | w274909164 | **C §9.5** | one outline, 2 levels | 2 |
| 509 | Дом с животными |  | A | S | w45256537 | **C §11.4** | one outline, 7 levels | 2 |
| 510 | Николая "Красный звон" |  | A− | S | r7596233 | **C §13.3** | 10 parts without heights, 9 coloured, 5 levels | 2 |
| 511 | Пречистенка 12 (музей Пушкина), 11 (музей Толстого) |  | A− | S | r9464684 w45818597 | **C §11.4** | one outline, 2 levels | 2 |
| 512 | Синодальная типография |  | A | S | r9303001 | **C §4.5** | 2 parts without heights, 1 coloured, 2 levels | 2 |
| 513 | ТАСС |  | A | S | r7239516 | **C §11.4** | 2 parts to 4 m, no colour, 8 levels | 2 |
| 514 | Третьяковский (Лужков) |  | A | S | r1907260 | **C §15** | one outline, area | 2 |
| 515 | Троицы Живоначальной |  | A | S | r10317488 | **C §13.3** | one outline, 2 levels | 2 |
| 516 | Primakov, Смоленская-Сенная |  | A | T | n6927182362 | **C §11A** | point | 2 |
| 517 | Shaliapin, Новинский бульвар 25 |  | A | T | n2640796038 | **C §11A** | point | 2 |
| 518 | «Дом на ножках» | `begovaya-34` | A− | T | w185283573 | **NE §10.4** | 7 parts without heights, 1 coloured, 17 levels | 2 |
| 519 | Ажурный дом | `azhurny-dom` | A− | T | w160527109 | **NE §10.5** | one outline, 6 levels | 2 |
| 520 | 59 «Зерно» | `vdnh-pavilions` | A− | M | w28852219 | **NE §2.8** | 2 parts without heights, no colour, 3 levels | 2 |
| 521 | 66 «Узбекистан» |  | A− | M | w28852195 | **NE §2.8** | one outline, 2 levels | 2 |
| 522 | Водовзводная башня |  | A | M | w74203199 | **SW §2.2** | one outline, **no height** | 2 |
| 523 | Малый (Полуциркульный) дворец |  | A | M | r6455368 | **SW §1.3** | one outline, 1 levels | 2 |
| 524 | Передние ворота |  | A | M | r7253306 | **SW §2.2** | 3 parts without heights, no colour | 2 |
| 525 | Светодинамический фонтан | `tsaritsyno-fountain` | A | M | r7707309 | **SW §1.5** | one outline, area | 2 |
| 526 | Средний дворец (Оперный дом) |  | A | M | r7677747 | **SW §1.3** | 2 parts to 19 m, no colour, h 17 | 2 |
| 527 | Фигурный мост, Большой мост через овраг | `tsaritsyno-bridges` | A | M | w538142211 r7774547 | **SW §0.1** | one outline, area | 2 |
| 528 | Blok, Спиридоновка |  | B | S | n2403500813 | **C §11A** | point | 2 |
| 529 | Tvardovsky, Strastnoy |  | B | S | n3282470567 | **C §11A** | point | 2 |
| 530 | Апраксин-«Дом-комод» |  | B | S | r8062635 | **C §5.7** | one outline, 3 levels | 2 |
| 531 | Белые палаты |  | B | S | w45818589 | **C §11.6** | one outline, 2 levels | 2 |
| 532 | Госторг |  | B | S | r2139743 | **C §11.4** | one outline, 7 levels | 2 |
| 533 | Дворец на Стопани (особняк Стахеева/Высоцкого) |  | B | S | r7998457 | **C §11.6** | one outline, 2 levels | 2 |
| 534 | Державной иконы |  | B | S | w643415242 | **C §13.3** | one outline, **no height** | 2 |
| 535 | Дом на Моховой (Жолтовского) | `mokhovaya-13` | B | S | w44642920 | **C §5.3** | one outline, 7 levels | 2 |
| 536 | Дом с атлантами |  | B | S | r12198829 | **C §11.4** | one outline, 4 levels | 2 |
| 537 | Дом-усадьба Толстых (Пречистенка 32), Дом учёных |  | B | S | w129212972 | **C §11.6** | one outline, 4 levels | 2 |
| 538 | Дом-яйцо, ул. Машкова 1 |  | B | S | r9830039 | **C §11B** | one outline, area | 2 |
| 539 | Кригскомиссариат |  | B | S | r174179 | **C §11.4** | one outline, 3 levels | 2 |
| 540 | Круглая башня |  | B | S | r5968195 | **C §4.5** | one outline, h 15 | 2 |
| 541 | Малый Каменный |  | B | S | r1907265 | **C §15** | one outline, area | 2 |
| 542 | Палаты бояр Романовых |  | B | S | r19077852 | **K §10.3** | one outline, 2 levels | 2 |
| 543 | Петровские линии |  | B | S | r8910970 | **C §11.4** | one outline, 5 levels | 2 |
| 544 | Пречистенка 21 |  | B | S | r8914102 | **C §11.4** | one outline, 2 levels | 2 |
| 545 | Рождества Иоанна Предтечи у Варварских ворот |  | B | S | r19088121 | **C §13.3** (K §10.3) | one outline, 2 levels | 2 |
| 546 | Самотёчная эстакада |  | B | S | r2881539 | **C §15** (NE §13.1) | one outline, area | 2 |
| 547 | Святого Апостола Иакова Зеведеева в Казенной Слободе |  | B | S | r8763486 | **C §13.3** | 2 parts without heights, no colour, 2 levels | 2 |
| 548 | Смирнов |  | B | S | w52132591 | **C §11.4** | one outline, 3 levels | 2 |
| 549 | Собственные дома Шехтеля |  | B | S | w52582022 w52582025 | **C §11.4** | one outline, 2 levels | 2 |
| 550 | Старый и Новый Гостиный двор |  | B | S | w52495091 | **C §4.5** (K §10.3) | one outline, 3 levels | 2 |
| 551 | Тарасов |  | B | S | r16682979 | **C §11.4** | one outline, 3 levels | 2 |
| 552 | Тверская ул., 12: Bakhrushin houses, 1901 K. Gippius: yellow, … |  | B | S | w31560831 w392445034 | **C §8.4** | one outline, 5 levels | 2 |
| 553 | Тверская ул., 15: arch and pilasters, beige |  | B | S | w31560940 | **C §8.4** | one outline, 7 levels | 2 |
| 554 | Тверская ул., 18Б Sytin: 1904 A. Erichson: art nouveau, white-grey, … |  | B | S | r1428824 | **C §8.4** | 3 parts without heights, no colour, 4 levels | 2 |
| 555 | Типография Левенсона |  | B | S | r18530505 | **C §11.6** | one outline, 4 levels | 2 |
| 556 | Усадьба Коробковой |  | B | S | w82591265 | **C §7.2** | one outline, 2 levels | 2 |
| 557 | Успения Богородицы в Путинках |  | B | S | w52609063 | **C §13.3** | one outline, **no height** | 2 |
| 558 | Чугунный |  | B | S | r3996231 | **C §15** | one outline, area | 2 |
| 559 | во имя святых бессребреников Космы и Дамиана в Шубине |  | B | S | r2669538 | **C §13.3** | one outline, **no height** | 2 |
| 560 | ДК ЗИЛ | `zil-club` | B | T | w93943569 | **SW §11** | one outline, 4 levels | 2 |
| 561 | Императорский павильон |  | B | T | r9464465 | **NE §3.7** | one outline, 1 levels | 2 |
| 562 | Круговое депо |  | B | T | r14271028 | **NE §3.7** | one outline, 3 levels | 2 |
| 563 | Лефортовский 1777 |  | B | T | w486562967 | **NE §13.1** | one outline, area | 2 |
| 564 | МГТУ им. Н. Э. Баумана | `bauman` | B | T | r64496 | **NE §4.3** | 5 parts without heights, no colour | 2 |
| 565 | Сошествия Св. Духа (Лазаревское) |  | B− | T | w46414267 | **NE §15** | one outline, 3 levels | 2 |
| 566 | 10 «Молдова» |  | B | M | w28867956 | **NE §2.8** | one outline, 4 levels | 2 |
| 567 | 13 «Музей Востока» |  | B | M | w28852156 | **NE §2.8** | one outline, 3 levels | 2 |
| 568 | 15 «Радиоэлектроника» |  | B | M | w28852153 | **NE §2.8** | one outline, h 17.5 | 2 |
| 569 | 4 «Кыргызстан» |  | B | M | r14451091 | **NE §2.8** | 2 parts without heights, no colour, 2 levels | 2 |
| 570 | 5 «Физика» (Латвия) |  | B | M | r14451088 | **NE §2.8** | 3 parts without heights, no colour, 3 levels | 2 |
| 571 | 6 «Абхазия» |  | B | M | w28852197 | **NE §2.8** | one outline, 2 levels | 2 |
| 572 | 60, 62, 63 |  | B | M | w28852218 w28852217 … | **NE §2.8** | one outline, 3 levels | 2 |
| 573 | 64 «Оптика» (Ленинград) |  | B | M | w28847474 | **NE §2.8** | one outline, 3 levels | 2 |
| 574 | 67 «Карелия» |  | B | M | w28847473 | **NE §2.8** | one outline, 3 levels | 2 |
| 575 | 71 «Дворец госуслуг» |  | B | M | r12859204 | **NE §2.8** | one outline, 4 levels | 2 |
| 576 | Борис и Глеб в Зюзине; усадьба Ясенево 226835937 | `zyuzino, yasenevo` | B | M | w226835937 | **SW §12** | one outline, area | 2 |
| 577 | Воронцово | `vorontsovo` | B | M | r7507978 w40008968 | **SW §12** | 2 parts to 66 m, no colour | 2 |
| 578 | Георгиевская церковь (деревянная) |  | B | M | w339190991 | **SW §2.2** | one outline, 3 levels | 2 |
| 579 | Грачёвка | `grachyovka` | B | M | r14206919 | **NE §12** | one outline, area | 2 |
| 580 | Дворец пионеров | `pioneers` | B | M | r5716612 | **SW §13** | one outline, 2 levels | 2 |
| 581 | Дворцовый павильон 1825 |  | B | M | w74203185 | **SW §2.2** | one outline, 1 levels | 2 |
| 582 | Дом «Парус» | `parus` | B | M | r2138189 | **NE §10.7** | 13 parts without heights, no colour | 2 |
| 583 | Дом-музей С. П. Королёва | `korolev-house` | B | M | r2110469 | **NE §12** | one outline, area | 2 |
| 584 | Домик Петра I |  | B | M | w434720581 | **SW §2.2** | one outline, **no height** | 2 |
| 585 | Зелёный театр |  | B | M | r13268537 | **NE §2.8** | 11 parts to 15 m, no colour, h 15 | 2 |
| 586 | Знамения в Перове | `perovo` | B | M | w415648730 | **NE §12** | one outline, h 10 | 2 |
| 587 | Ленинградский мост (канал) |  | B | M | w180712383 w180712385 | **NE §13.1** | one outline, area | 2 |
| 588 | Ризоположения в Леонове | `leonovo` | B | M | w153263321 | **NE §12** | one outline, 1 levels | 2 |
| 589 | Родина, cinema (Семёновская) |  | B− | M | w25912383 | **NE §15** | one outline, 3 levels | 2 |
| 590 | Усадьба Н. А. Дурасова, Люблино | `lyublino` | B | M | r7486944 | **SW §12** | 10 parts without heights, no colour | 2 |
| 591 | Усадьба Нарышкиных, Кунцево | `kuntsevo` | B | M | r8442848 | **SW §12** | one outline, area | 2 |
| 592 | Хорошёвский мост and МЦК steel arch next to it |  | B | M | w157471736 | **NE §13.1** | one outline, area | 2 |
| 593 | Электрозаводский 1954 |  | B | M | r12893317 | **NE §13.1** | one outline, area | 2 |
| 594 | Банковские дома Ильинки |  | C | S | r1265068 w84675555 | **C §4.5** | one outline, 5 levels | 2 |
| 595 | Большая палата Голицыных |  | C | S | w53016616 | **C §11.6** | one outline, 2 levels | 2 |
| 596 | Государственный институт искусствознания |  | C | S | w47973338 | **C §11.6** | one outline, 2 levels | 2 |
| 597 | Дом полярников |  | C | S | r5371131 | **C §11.6** | one outline, 9 levels | 2 |
| 598 | Дом-музей Станиславского |  | C | S | w205731716 | **C §11.6** | one outline, 2 levels | 2 |
| 599 | Дом-музей Цветаевой |  | C | S | w300426888 | **C §11.6** | one outline, 2 levels | 2 |
| 600 | Ильи Пророка на Новгородском подворье |  | C | S | w84632785 | **C §13.3** | one outline, 3 levels | 2 |
| 601 | Палаты Мазепы |  | C | S | r9037250 | **C §11.6** | one outline, 2 levels | 2 |
| 602 | Палаты Сверчковых |  | C | S | w41087037 | **C §11.6** | one outline, 2 levels | 2 |
| 603 | Палаты Троекуровых |  | C | S | w46512994 | **C §11.6** | one outline, 3 levels | 2 |
| 604 | Театр «Электротеатр Станиславский» |  | C | S | w47704687 | **C §11.6** | one outline, **no height** | 2 |
| 605 | Торговый центр «Наутилус» |  | C | S | w31560418 | **C §11.6** | one outline, 5 levels | 2 |
| 606 | Дом-музей Щепкина |  | C+ | T | w125674952 | **NE §15** | one outline, 1 levels | 2 |
| 607 | Доходный дом Солодовникова (Гиляровского, 65) |  | C+ | T | w51543680 | **NE §15** | one outline, 5 levels | 2 |
| 608 | Костомаровский |  | C+ | T | w538142148 | **NE §13.1** | one outline, area | 2 |
| 609 | Мавзолей Эрлангеров, Введенское кладбище |  | C+ | T | w628029259 | **NE §15** | one outline, **no height** | 2 |
| 610 | Особняк Динга |  | C+ | T | w48585251 | **NE §15** | one outline, 2 levels | 2 |
| 611 | Рижская эстакада |  | C | T | r5385174 | **NE §13.1** | one outline, area | 2 |
| 612 | 2 «Сбер» |  | C | M | w28847466 | **NE §2.8** | 2 parts without heights, no colour, h 7 | 2 |
| 613 | Park Tower (hotel, by the monorail depot) |  | C | M | r17955321 | **NE §14** | 2 parts without heights, no colour, 25 levels | 2 |
| 614 | Воздвижения на Преображенском кладбище |  | C+ | M | w167427275 | **NE §15** | one outline, 3 levels | 2 |
| 615 | Дворец на Яузе |  | C+ | M | w52521802 | **NE §15** | one outline, 4 levels | 2 |
| 616 | Дом культуры |  | C | M | w49655511 | **NE §2.8** | one outline, 2 levels | 2 |
| 617 | Елизаветинский дворец (Покровское-Рубцово) |  | C+ | M | w127321477 | **NE §15** | one outline, 3 levels | 2 |
| 618 | Зиларт, парк «Тюфелева роща» -13806070, набережная Марка Шагала | `zilart` | C | M | r13806070 | **SW §11** | 13 parts to 150 m, 1 coloured | 2 |
| 619 | Измайловская мануфактура |  | C+ | M | w52496012 | **NE §15** | one outline, 4 levels | 2 |
| 620 | Ленинград, cinema (Новопесчаная) |  | C+ | M | w35014609 | **NE §15** | one outline, 4 levels | 2 |
| 621 | Музей Вильямса |  | C+ | M | r1813336 | **NE §15** | one outline, 3 levels | 2 |
| 622 | Николая у Соломенной сторожки |  | C+ | M | w117334408 | **NE §15** | one outline, **no height** | 2 |
| 623 | Северянинский путепровод |  | C | M | r3580825 | **NE §13.1** | one outline, area | 2 |
| 624 | Сергия на Ходынском поле |  | C+ | M | w491294128 | **NE §15** | one outline, **no height** | 2 |
| 625 | Строгинский мост |  | C+ | M | w400154529 | **NE §13.1** | one outline, area | 2 |
| 626 | Тихона Задонского (Ширяево поле) |  | C+ | M | w122614494 | **NE §15** | one outline, **no height** | 2 |
| 627 | Surikov, Пречистенка 23 |  | B | S | n1927750436 | **C §11A** | point | 1 |
| 628 | Большой театр. Новая сцена | `bolshoi-new` | B | S | r6204093 | **C §3.2** | one outline, h 28 | 1 |
| 629 | Дом Калабухова |  | B | S | w47584419 | **C §11.4** | one outline, 5 levels | 1 |
| 630 | Красный монетный двор |  | B | S | r4137492 | **C §4.5** | one outline, h 19 | 1 |
| 631 | Тверская ул., 4: long 1937–39 wall, granite base to 1st floor, light … |  | B | S | r2669519 | **C §8.4** | 2 parts to 82 m, no colour, 7 levels | 1 |
| 632 | Тверская ул., 9: 1949 A. Zhukov: base of red granite brought by the … |  | B | S | w31550345 | **C §8.4** | one outline, 8 levels | 1 |
| 633 | Арма: four round gasholders (Нижний Сусальный, 5) |  | B | T | w110591250 r6864313 | **NE §15** | one outline, 6 levels | 1 |
| 634 | Квартира Пушкина, Арбат 53 |  | B | T | w47219542 | **C §9.5** | one outline, 2 levels | 1 |
| 635 | 1-й Кавалерский корпус |  | B | M | w93038203 | **SW §1.3** | one outline, 1 levels | 1 |
| 636 | 2-й Кавалерский корпус (Восьмигранник) |  | B | M | w38446449 | **SW §1.3** | one outline, h 6 | 1 |
| 637 | 3-й Кавалерский корпус |  | B | M | w93038201 | **SW §1.3** | one outline, h 12 | 1 |
| 638 | Буран БТС-001 | `buran` | B | M | w372500263 | **NE §2.7** | one outline, area | 1 |
| 639 | Дом на проспекте Мира, 184 | `vdnkh-184` | B | M | w531322405 | **NE §12** | 3 parts without heights, 2 coloured, 11 levels | 1 |
| 640 | Лефортово |  | B | M | w241752894 | **NE §13.2** | one outline, **no height** | 1 |
| 641 | Моховая башня Сумского острога, башня Братского острога |  | B | M | w339190979 w339190983 … | **SW §2.2** | one outline, **no height** | 1 |
| 642 | Братский корпус |  | C | S | r19086176 | **K §10.3** | one outline, 2 levels | 1 |
| 643 | Доходный дом Меркеля |  | C | S | w53027130 | **C §11.6** | one outline, 6 levels | 1 |
| 644 | Росрыболовство |  | C | S | w52673166 | **C §11.6** | one outline, 3 levels | 1 |
| 645 | Служебный корпус |  | C | S | r7841114 | **K §10.3** | one outline, 1 levels | 1 |
| 646 | Вилла «Чёрный лебедь» (Рябушинский) |  | C+ | M | w57970156 | **NE §15** | one outline, 3 levels | 1 |
| 647 | Моссовета, cinema (Преображенская) |  | C | M | w25912425 | **NE §15** | one outline, 3 levels | 1 |
| 648 | Прага, cinema |  | C | M | r19616943 | **NE §15** | one outline, 4 levels | 1 |
| 649 | Субурган, Отрадное |  | C+ | M | w145405760 | **NE §15** | one outline, **no height** | 1 |
| 650 | ЦСКА football-athletics hall |  | C+ | M | w24666041 | **NE §15** | one outline, 5 levels | 1 |
| 651 | Царский павильон, Ходынка 1882 |  | C+ | M | w185283595 | **NE §15** | one outline, 2 levels | 1 |
| 652 | Тверская ул., 5/6 Ермоловой / дом страхового общества … |  | B | S | r9569689 | **C §8.4** | 3 parts without heights, 1 coloured | 1* |
| 653 | Gogol by N. Andreev (in the yard Никитский 7а) |  | A | S | n710059408 | **C §11A** | point | 0 |
| 654 | Gogol by N. Tomsky, Гоголевский |  | A | S | n253043145 | **C §11A** | point | 0 |
| 655 | P. Tretyakov |  | A | S | n5058447577 | **C §11A** | point | 0 |
| 656 | Plisetskaya, Б. Дмитровка |  | A | S | n4516890322 | **C §11A** | point | 0 |
| 657 | Yesenin, Tverskoy |  | A | S | n2623288251 | **C §11A** | point | 0 |
| 658 | Владимира равноапостольного в Старых Садех |  | A | S | r9955953 | **C §13.3** | one outline, **no height** | 0 |
| 659 | Воспитательный дом |  | A | S | r17361989 w49010009 … | **C §11.4** | not in the named set: look by id | 0 |
| 660 | ГЭС-1 имени Смидовича |  | A | S | r9975367 w53854165 … | **C §7.2** | not in the named set: look by id | 0 |
| 661 | Дом Демидовых (библиотека Ушинского) |  | A | S | r20429251 | **C §7.2** | not in the named set: look by id | 0 |
| 662 | Дом с рыцарями, Арбат 35 |  | A | S | r4027706 | **C §9.5** | not in the named set: look by id | 0 |
| 663 | Дом страхового общества «Россия» | `rossiya-house` | A | S | r454647 r87118 | **C §11.5** | one outline, 5 levels | 0 |
| 664 | Жеглов и Шарапов, Петровка 38 |  | A | S | n4490646737 | **C §11A** | point | 0 |
| 665 | Консерватория |  | A | S | r3395098 | **C §11.4** | not in the named set: look by id | 0 |
| 666 | Мэрия Москвы (Моссовет) | `mayors-house` | A | S | r85639 | **C §8.1** | one outline, 5 levels | 0 |
| 667 | Нулевой километр | `km-zero` | A | S | n583204619 | **K §1** | point | 0 |
| 668 | Окуджава |  | A | S | n1142662936 | **C §9.5** | point | 0 |
| 669 | Петровский пассаж |  | A | S | r7216540 | **C §11.4** | not in the named set: look by id | 0 |
| 670 | Третьяковский проезд | `tretyakov-gate` | A | S | r3146438 r9302993 | **C §4.4** | not in the named set: look by id | 0 |
| 671 | вмч. Феодора Стратилата |  | A− | S | r9241418 | **C §13.3** | one outline, 2 levels | 0 |
| 672 | Kalashnikov, Оружейный сквер (ring) |  | A | T | n5107445534 | **C §11A** | point | 0 |
| 673 | Здание Правительства Москвы (СЭВ) | `sev` | A | T | r5818982 | **SW §8.3** | 4 parts to 105 m, no colour, h 106 | 0 |
| 674 | Центральный Московский ипподром | `hippodrome` | A | T | r14998371 | **NE §10.1** | not in the named set: look by id | 0 |
| 675 | ВТБ Арена | `vtb-arena` | A | M | r11033475 | **NE §10.3** | one outline, h 55 | 0 |
| 676 | Колокольня церкви Георгия |  | A | M | w127192082 | **SW §2.2** | not in the named set: look by id | 0 |
| 677 | Президиум Академии наук | `ras` | A | M | r7394180 w37786992 | **SW §10.4** | 3 parts to 3 m, 1 coloured, 3 levels | 0 |
| 678 | Ракета-носитель «Восток» | `vostok` | A | M | w45757945 | **NE §2.7** | one outline, h 42.5 | 0 |
| 679 | Bunin, Поварская |  | B | S | n937181834 | **C §11A** | point | 0 |
| 680 | Kobzon, Оружейный сквер |  | B | S | n10031344142 | **C §11A** | point | 0 |
| 681 | Prokofiev, Камергерский |  | B | S | n4549688095 | **C §11A** | point | 0 |
| 682 | S. Mikhalkov, Поварская |  | B | S | n3333717498 | **C §11A** | point | 0 |
| 683 | Shchepkin, Неглинная |  | B | S | n5083895951 | **C §11A** | point | 0 |
| 684 | Арбатская / Александровский сад |  | B | S | r3339830 | **C §14** | ≈10 parts near it to 33 m | 0* |
| 685 | Бахрушинский музей |  | B | S | — | **C §11.4** | no single object | 0 |
| 686 | Геликон-опера |  | B | S | w162058125 | **C §11.6** | one outline, **no height** | 0 |
| 687 | Деловой центр «Домников» |  | B | S | r4482542 | **NE §3.7** | 14 parts without heights, 5 coloured, h 141 | 0 |
| 688 | Дом Бурганова |  | B | S | w173172365 | **C §11.6** | one outline, 2 levels | 0 |
| 689 | Дом Генштаба, Знаменка 19 |  | B | S | w177804758 | **C §5.7** | one outline, 6 levels | 0 |
| 690 | Дом Юшкова (ВХУТЕМАС), Мясницкая 21 |  | B | S | r15671458 | **C §11.4** | not in the named set: look by id | 0 |
| 691 | Дурасов (ВШЭ) |  | B | S | r6663745 r8082301 | **C §11.4** | one outline, 4 levels | 0 |
| 692 | Кирилл и Мефодий |  | B | S | n252934686 | **C §4.5** | point | 0 |
| 693 | Китайгородская стена at Китайгородский проезд |  | B | S | w35552032 r7842900 | **C §4.5** | one outline, area | 0 |
| 694 | Маяковская, Театральная, Охотный Ряд, Лубянка |  | B | S | — | **C §14** | no single object | 0* |
| 695 | Наркомат обороны, Колымажный пер. 14 |  | B | S | w62044244 | **C §5.7** | not in the named set: look by id | 0 |
| 696 | Николая в Дербенёве |  | B | S | w52739535 | **C §13.3** | one outline, **no height** | 0 |
| 697 | Патриаршие палаты, церковь Двенадцати апостолов | `patriarch` | B | S | r1359248 r1359249 | **K §3.6** | 123 parts to 40.4 m, 13 coloured | 0 |
| 698 | Поварская 52 (Долгоруковы, «Ростовы») |  | B | S | w47387761 w247574138 … | **C §11.4** | not in the named set: look by id | 0 |
| 699 | Провиантские склады (Музей Москвы) | `provision-stores` | B | S | r6011325 | **SW §8.7** | not in the named set: look by id | 0 |
| 700 | Симеона Столпника |  | B | S | w47294387 | **C §13.3** | one outline, 2 levels | 0 |
| 701 | Тверская ул., 11: ministry, dark grey |  | B | S | w52933353 | **C §8.4** | not in the named set: look by id | 0 |
| 702 | Тверская ул., 17: rounded corner tower (once with a dancer's statue), … |  | B | S | w49151821 | **C §8.4** | not in the named set: look by id | 0 |
| 703 | Тверская ул., 19: 9 fl., yellow; giant advertising wall at Pushkin Square |  | B | S | w47685256 | **C §8.4** | not in the named set: look by id | 0 |
| 704 | Тверская ул., 25/9, 27, 28, 30: 8-storey Stalin blocks with towers on … |  | B | S | w31251296 r6667301 … | **C §8.4** | not in the named set: look by id | 0 |
| 705 | Тверская ул., 6: the pair of no 4; granite, three great arches, bay … |  | B | S | r2669535 | **C §8.4** | not in the named set: look by id | 0 |
| 706 | Тверская ул., 8: with bookshop «Москва»; 9 floors, ground floor red … |  | B | S | r2669533 r2669508 | **C §8.4** | not in the named set: look by id | 0 |
| 707 | Успения Богородицы в Казачьей слободке |  | B | S | r9482191 | **C §13.3** | one outline, **no height** | 0 |
| 708 | во имя иконы «Знамение» за Петровскими воротами |  | B | S | r16713276 | **C §13.3** | one outline, 1 levels | 0 |
| 709 | грот «Руины», Романовский обелиск, Гермоген, Александр I | `alexander-garden` | B | S | — | **K §9.1** | no single object | 0 |
| 710 | 1-я Градская: Центральное здание | `golitsyn-hospital` | B | T | r9354453 | **SW §8.7** | 13 parts to 23 m, 6 coloured, 3 levels | 0 |
| 711 | Андроников виадук (railway, 1865 N) |  | B | T | — | **NE §13.1** | no single object | 0 |
| 712 | Бутырский замок | `butyrka` | B− | T | r12701394 | **NE §9.7** | 13 parts without heights, 10 coloured | 0 |
| 713 | Комплекс «Олимпийский» | `olimpiysky` | B | T | w23170575 | **NE §9.3** | not in the named set: look by id | 0 |
| 714 | МФК «Оружейный» | `oruzheiny` | B | T | r2139294 | **NE §9.7** | 19 parts to 148 m, no colour, 36 levels | 0 |
| 715 | Митрополита Филиппа | `metropolitan-philip` | B | T | r6496989 | **NE §9.7** | one outline, **no height** | 0 |
| 716 | Николая |  | B | T | w104202015 | **C §13.3** | one outline, **no height** | 0 |
| 717 | Пушкин и Гончарова |  | B | T | n1024733998 | **C §9.5** | point | 0 |
| 718 | Усадьба Разумовского (Казакова, 18) |  | B | T | w49902978 | **NE §15** | one outline, 3 levels | 0 |
| 719 | ЦДКЖ |  | B | T | w53888273 | **NE §3.7** | one outline, 4 levels | 0 |
| 720 | Центр «Зотов» (хлебозавод № 5) |  | B | T | n10262107044 r15456330 | **SW §13A** | point | 0 |
| 721 | 25 «Нефть» |  | B | M | r11901217 | **NE §2.8** | 14 parts without heights, no colour, 1 levels | 0 |
| 722 | 26 Музей транспорта |  | B | M | r402442 | **NE §2.8** | 63 parts to 19 m, no colour, 2 levels | 0 |
| 723 | 29 «Цветоводство» |  | B | M | r6102047 | **NE §2.8** | 89 parts to 15.5 m, no colour, 2 levels | 0 |
| 724 | 31 «Геология» |  | B | M | r14461893 | **NE §2.8** | 88 parts to 17.5 m, no colour, 2 levels | 0 |
| 725 | 47 «Свиноводство» |  | B | M | r17618236 | **NE §2.8** | 15 parts without heights, no colour, 2 levels | 0 |
| 726 | 57 «Россия — моя история» |  | B | M | r14523199 | **NE §2.8** | 3 parts to 16 m, no colour, h 16 | 0 |
| 727 | 68 «Армения» |  | B | M | w28847472 | **NE §2.8** | one outline, 4 levels | 0 |
| 728 | 8 «Музей шоколада» (Юннаты) |  | B | M | w28852202 | **NE §2.8** | one outline, h 10 | 0 |
| 729 | «Атом» |  | B | M | r17852201 | **NE §2.8** | 370 parts to 20 m, no colour | 0 |
| 730 | Вознесения / Введенский храм Вешняки: Успенская церковь в Вешняках | `vysokiye` | B | M | — | **NE §12** | no single object | 0 |
| 731 | Газпром, Намёткина 16 | `gazprom` | B | M | w46178375 | **SW §13** | 7 parts to 121 m, 6 coloured, h 108 | 0 |
| 732 | Депо «Подмосковная» |  | B− | M | r7476067 w315071337 | **NE §15** | one outline, **no height** | 0 |
| 733 | Канал имени Москвы, шлюзы № 7 и № 8 near 55.8335, 37.4600 (not looked … |  | B | M | — | **NE §13.1** | no single object | 0 |
| 734 | Лабораторный корпус, Ботанический сад | `botanical-lab` | B | M | r17802943 | **NE §12** | 66 parts to 22.5 m, no colour, 3 levels | 0 |
| 735 | Матросская Тишина, Введенские горы | `prison-hospital` | B | M | — | **NE §12** | no single object | 0 |
| 736 | Метро «ВДНХ», южный вестибюль | `metro-vdnh` | B | M | r1344024 | **NE §12** | ≈73 parts near it to 13.8 m | 0* |
| 737 | Московский монорельс | `monorail` | B | M | r22251940 | **NE §2.14** | one outline, area | 0 |
| 738 | Новая оранжерея | `botanical-glass` | B | M | w54265950 | **NE §12** | one outline, 1 levels | 0 |
| 739 | Оранжереи |  | B | M | w176631992 | **SW §1.3** | one outline, 1 levels | 0 |
| 740 | Остров Мечты | `dream-island` | B | M | w589096510 | **SW §11** | one outline, h 35 | 0 |
| 741 | Рождества Богородицы во Владыкине | `vladykino` | B | M | — | **NE §12** | no single object | 0 |
| 742 | Тимирязевская академия | `timiryazevka` | B | M | r9464126 | **NE §12** | one outline, **no height** | 0 |
| 743 | Усадьба Кузьминки, Конный двор | `kuzminki` | B | M | w42277564 | **NE §7.2** | one outline, **no height** | 0 |
| 744 | Фондовая оранжерея | `botanical-stock` | B | M | w54265947 | **NE §12** | 2 parts without heights, no colour, 3 levels | 0 |
| 745 | Храм Троицы в Орехове-Борисове |  | B | M | w1363656147 | **SW §13A** | 7 parts to 40 m, no colour | 0 |
| 746 | Черёмушки-Знаменское | `cheryomushki` | B | M | r20601290 r19322170 | **SW §12** | 36 parts to 16.5 m, 12 coloured | 0 |
| 747 | Японский сад | `japanese-garden` | B | M | — | **NE §12** | no single object | 0 |
| 748 | Александра Невского |  | C | S | w52609069 | **C §13.3** | one outline, 1 levels | 0 |
| 749 | Владимира равноапостольного |  | C | S | w291234541 | **C §13.3** | one outline, 3 levels | 0 |
| 750 | Военторг |  | C | S | — | **C §5.7** | no single object | 0 |
| 751 | Деловой двор |  | C | S | r1247655 | **C §4.5** | not in the named set: look by id | 0 |
| 752 | Дом-музей Островского (М. Ордынка 9) |  | C | S | w156493132 | **C §7.2** | not in the named set: look by id | 0 |
| 753 | Иова Почаевского |  | C | S | w52435406 | **C §13.3** | one outline, **no height** | 0 |
| 754 | Плотников пер. 4/5 |  | C | S | w104179433 | **C §9.5** | not in the named set: look by id | 0 |
| 755 | Храм-часовня Иверской иконы на Сивцевом Вражке |  | C | S | w120726475 | **C §13.3** | one outline, **no height** | 0 |
| 756 | в честь всех афонских святых |  | C | S | r14352889 | **C §13.3** | one outline, 2 levels | 0 |
| 757 | Alcon III (Белорусская) |  | C | T | w920932692 | **NE §14** | 6 parts to 165.69 m, no colour, h 165.69 | 0 |
| 758 | Artplay |  | C+ | T | r8855724 | **NE §15A** | 2 parts without heights, no colour | 0 |
| 759 | three towers near 55.797, 37.6245 |  | C | T | w1065679314 w1065679318 … | **NE §14** | 3 parts without heights, 3 coloured, 55 levels | 0 |
| 760 | §9.4; Badaevsky; -17866079 (165 m, Paveletskaya); 83407003 (198) | `badaevsky, soul, famous` | C | T | r17866079 w83407003 | **SW §13** | 11 parts to 165 m, no colour, h 165 | 0 |
| 761 | Башня 1, 2 |  | C | T | w1159857394 w1159857395 | **NE §14** | one outline, h 100 | 0 |
| 762 | Башня «Риверсайд», Красные Холмы |  | C | T | — | **SW §11** | no single object | 0 |
| 763 | ВСХВ hall «Депо. Москва» (Лесная) |  | C+ | T | r9297088 | **NE §15** | one outline, 1 levels | 0 |
| 764 | Винзавод (4-й Сыромятнический, 1) |  | C+ | T | r14689197 r14683954 | **NE §15** | not in the named set: look by id | 0 |
| 765 | Дом художников; Дом художников (Верхняя Масловка) |  | C+ | T | w34320661 w26136957 | **NE §15** | one outline, 11 levels | 0 |
| 766 | ТЭЦ-12 | `ivanovsky chimneys` | C | T | w284645522 w284645525 | **SW §13** | one outline, h 180 | 0 |
| 767 | Универмаг «Московский» |  | C | T | — | **NE §3.7** | no single object | 0 |
| 768 | 33 |  | C | M | r14483967 | **NE §2.8** | 43 parts to 23 m, no colour, 1 levels | 0 |
| 769 | 54 Музей ГОН |  | C+ | M | r14483884 | **NE §2.8** | 25 parts to 14 m, no colour, 2 levels | 0 |
| 770 | 55 |  | C+ | M | r14456788 | **NE §2.8** | 16 parts to 15 m, no colour, 3 levels | 0 |
| 771 | 75 |  | C | M | r16150514 | **NE §2.8** | one outline, 3 levels | 0 |
| 772 | Afi Tower (Свиблово) |  | C | M | w949332609 | **NE §14** | one outline, h 182.4 | 0 |
| 773 | Armstrong, Coltrane, Ellington, Whiteman (Summit / Савёловский) |  | C | M | r13035912 w292381404 … | **NE §14** | 2 parts without heights, 2 coloured, h 155.65 | 0 |
| 774 | D1 |  | C | M | r13709632 | **NE §14** | 4 parts without heights, 4 coloured, h 191 | 0 |
| 775 | Hyatt Petrovsky Park |  | C | M | w879170818 | **NE §15** | 2 parts without heights, no colour, 14 levels | 0 |
| 776 | Indian (Тушино) |  | C | M | r17772294 | **NE §14** | 17 parts to 179.25 m, no colour, h 179.25 | 0 |
| 777 | «Корона Севера» |  | C | M | w107279200 | **NE §14** | 2 parts to 138 m, no colour, h 138 | 0 |
| 778 | «Монарх» (Беговая) |  | C | M | r2146655 | **NE §14** | 51 parts to 120 m, 1 coloured, 38 levels | 0 |
| 779 | Большая глина № 4 |  | C+ | M | — | **SW §13A** | no single object | 0 |
| 780 | Водяная мельница |  | C | M | w74203176 | **SW §2.2** | one outline, area | 0 |
| 781 | Воробьёвы горы (Мосфильмовская 70) | `vorobyovy-gory` | C+ | M | w160671055 w160671059 … | **SW §13** | one outline, h 192.1 | 0 |
| 782 | Входной павильон |  | C | M | w93038202 | **SW §1.3** | one outline, h 5 | 0 |
| 783 | ДК Горбунова 44423175; ТК «Горбушка» | `filion, gorbushka` | C | M | w44423175 | **SW §13** | 2 parts without heights, no colour, 2 levels | 0 |
| 784 | Дом «Лебедь» (Ленинградское ш., 44) |  | C+ | M | — | **NE §15** | no single object | 0 |
| 785 | Дом ветеранов сцены, больницы, НИИ |  | C | M | — | **NE §15** | no single object | 0 |
| 786 | Измайловский |  | C | M | r6355520 | **NE §14** | 13 parts without heights, no colour, 37 levels | 0 |
| 787 | Казарма |  | C+ | M | r19002019 | **NE §13.2** | one outline, 1 levels | 0 |
| 788 | Крылатские холмы | `krylatsky-hills` | C | M | — | **SW §13** | no single object | 0 |
| 789 | Ледовый дворец «Кристалл» |  | C | M | w579739389 | **SW §4.2** | one outline, area | 0 |
| 790 | Ледовый дворец «Крылатское» | `ice-palace` | C | M | — | **SW §13** | no single object | 0 |
| 791 | Лужники, северное и южное ядро, набережная |  | C | M | — | **SW §4.2** | no single object | 0 |
| 792 | Марьина Роща group «Эверест, Эльбрус, Монблан, Атлас» (ЖК MOD) |  | C | M | — | **NE §14** | no single object | 0 |
| 793 | Мосфильм | `mosfilm` | C | M | w37082781 | **SW §13** | 2 parts to 23.6 m, no colour, h 17 | 0 |
| 794 | Нагатинский метромост | `nagatino-metro-bridge` | C | M | — | **SW §11** | no single object | 0 |
| 795 | Прео 8 |  | C | M | w387617423 | **NE §14** | 4 parts to 106 m, 4 coloured, h 106 | 0 |
| 796 | РУДН 48719054, Олимпийская деревня 98370942 | `rudn, mgimo, olympic village` | C | M | w48719054 w98370942 | **SW §13** | 3 parts without heights, no colour, 9 levels | 0* |
| 797 | Режиссёр (right beside ВДНХ: visible in the arch) |  | C | M | w1065800393 | **NE §14** | 4 parts without heights, no colour, h 176 | 0 |
| 798 | Савёловский Сити: Graphite / Crystal / Sienna / Silver |  | C | M | w1191738994 w1191739013 | **NE §14** | one outline, h 190 | 0 |
| 799 | Строкинское укрепление |  | C | M | w586211039 | **NE §15** | one outline, area | 0 |
| 800 | Сытный двор |  | C | M | r7253307 | **SW §2.2** | one outline, 2 levels | 0 |
| 801 | Триколор 1 and 3 (white-blue-red stripes, by проспект Мира) |  | C | M | w1389899517 w1389899518 | **NE §14** | one outline, h 192 | 0 |
| 802 | Триколор 4 (slab) |  | C | M | w52065636 | **NE §14** | one outline, h 126 | 0 |
| 803 | Усадьба Гиреево |  | C+ | M | w94933034 | **NE §15** | one outline, **no height** | 0 |
| 804 | Флакон / Хлебозавод № 9 (Новодмитровская) |  | C+ | M | w340909196 | **NE §15** | not in the named set: look by id | 0 |
| 805 | Химкинский мост |  | C+ | M | r7657802 | **NE §13.1** | one outline, area | 0 |
| 806 | Ходынка towers |  | C | M | r9967488 r9967499 … | **NE §14** | one outline, h 147.1 | 0 |
