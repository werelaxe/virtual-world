# Building facts: sources, rules, coverage

What `cities/spb/enrich.json` contains, where every value comes from, how sure it is, and how to rebuild it.
Written for the person who turns these values into facades.

Every number below is marked by its origin:

- **measured**: counted by the scripts in `tools/enrich/` on the run of 2026-12-14;
- **sourced**: taken from a register or a tag;
- **own estimate**: a constant or a table chosen by the author of the scripts. Change these freely.

## 1. The product

`cities/spb/enrich.json` is one JSON object, one line per building, sorted by id. Key = OSM way id, or the
negated relation id for a multipolygon, as a string. All 25,192 buildings that touch the city rectangle have an entry
(measured).

| key | type | present on | meaning |
|---|---|---:|---|
| `ar` | string | 25,192 | style class, one of the 14 below. Always present |
| `arSrc` | string | 25,192 | origin of `ar`: `tag`, `source`, `year`, `estimate` (section 6). `source` includes the 85 buildings of the hand-made landmark table |
| `yr` | int | 9,727 | best known year of the present street front; for `gkh` the register's construction year (section 5) |
| `yrSrc` | string | 9,727 | origin of `yr`. **Not in the original field list**: an extra key, ignore it if not wanted |
| `n` | string | 3,306 | name from the heritage list or Wikidata, only where OSM has no `name` |
| `architect` | string | 4,020 | architect names, `; ` separated, at most three |
| `c` | `#rrggbb` | 54 | wall colour. Only from the landmark table, **own estimate from memory** (section 8) |
| `rc` | `#rrggbb` | 1 | roof colour, same origin |

`lv` and `h` are never written: no open source reached from this machine gives storeys or heights that OSM lacks.

How the pipeline uses the file (`tools/vw/buildings.py`, as read on 2026-12-14): `yr`, `ar`, `n`, `c`, `rc` from
`enrich.json` replace the value from OSM tags; `arSrc`, `yrSrc` and `architect` are ignored. So today the facade
generator cannot tell a sourced style from an estimated one, and plaques cannot name the architect. Passing the two
keys through is a small change in the pipeline and is recommended.

Style vocabulary: `petrine_baroque`, `baroque`, `classicism`, `eclectic`, `brick_style`, `art_nouveau`,
`neoclassical_revival`, `constructivism`, `stalinist`, `khrushchev`, `soviet_modernism`, `contemporary`,
`industrial`, `utility`.

`yrSrc` values: `heritage` (heritage list, exact and unambiguous), `heritage~` (heritage list, approximate or one of
several construction phases), `osm`, `osm~` (approximate tag such as `~1730` or `1860s`), `wikidata`, `wikidata~`
(decade precision), `gkh` (housing register), `landmark` (hand table). A `~` means "within about 25 years".

How to read the pair `yr` + `ar`: **`ar` decides the look.** In 66 buildings (measured) the year lies more than
10 years outside the range of the style, because the only known year is the first construction and the style comes
from a tag or a register that describes the later front. Do not derive a style from `yr` when `ar` is there.

## 2. Coverage at a glance (measured)

| | buildings | share | share of footprint area |
|---|---:|---:|---:|
| all buildings in the rectangle | 25,192 | 100 % | 100 % |
| with a sourced year | 9,727 | 38.6 % | |
| style from an OSM tag (`tag`) | 803 | 3.2 % | 4.9 % |
| style named by a register (`source`) | 1,052 | 4.2 % | 9.0 % |
| style from a sourced year (`year`) | 8,118 | 32.2 % | 42.7 % |
| style estimated (`estimate`) | 15,219 | 60.4 % | 43.4 % |
| of these: by a rule on building type or land use | 6,119 | 24.3 % | |
| of these: from dated neighbours | 9,100 | 36.1 % | |

Before this work OSM alone gave a year for 698 buildings (2.8 %) and a style for 776 (3.1 %).

What the registers change (measured by running the same chain with no register configured): from OSM tags alone
the estimator spreads the 406 `stalinist_neoclassicism` tags over the city and returns 3,051 Stalinist and 3,584
eclectic buildings; with the registers it returns 925 and 8,115.

The estimated share is large by count and smaller by area because most undated buildings are courtyard wings,
sheds, garages and works buildings. Share of buildings with a sourced style (measured):

| group | buildings | sourced style |
|---|---:|---:|
| no address in OSM | 6,897 | 1.3 % |
| with an address | 18,295 | 54.0 % |
| front houses (address without литера Б or later) | 11,804 | 67.4 % |
| `building=` apartments, residential, house, dormitory | 5,659 | 88.4 % |
| front houses on улица Рубинштейна | 33 | 93.9 % |
| front houses on Литейный проспект | 62 | 90.3 % |
| front houses on Каменноостровский проспект | 74 | 89.2 % |
| front houses on Большая Морская улица | 62 | 88.7 % |
| front houses on Невский проспект | 157 | 84.1 % |
| front houses on набережная реки Фонтанки | 160 | 78.1 % |
| front houses on Садовая улица | 157 | 52.2 % |

So a walk along a main street of the centre meets a sourced front four times out of five; the courtyards behind
are estimated.

![Where the style is sourced and where it is estimated](enrich-spb-provenance.png)

## 3. Sources used

| source | gives | licence | how it is read | volume (measured) |
|---|---|---|---|---|
| OpenStreetMap extract (`.cache/osm/saint_petersburg.osm.pbf`) | footprints, addresses, `start_date`, `building:architecture`, `architect`, `wikidata`, `design:ref` | ODbL 1.0 | local file, pyosmium | 25,192 buildings; year tag on 698, style tag on 776, `wikidata` on 580, `building:levels` on 14,793, address on 18,292 |
| Heritage lists of Russian Wikivoyage, "Культурное наследие России / Санкт-Петербург" (the Wiki Loves Monuments copy of the state heritage register) | name, address, point, dating prose, authors, style word, protection category, register number | CC BY-SA 4.0 (Wikivoyage text) | MediaWiki API, wikitext of 63 list pages, 17 requests | 8,479 objects, 7,327 in or near the rectangle |
| Wikidata | inception (P571) with precision, style (P149), architect (P84), heritage status (P1435), instance of (P31), material (P186) | CC0 | SPARQL endpoint only, 34 requests | 6,503 items: 3,620 with inception, 645 with style, 341 with architect |
| "Износ и аварийность многоквартирных домов" (GIS ZhKH, Minstroy; cleaned and published by "Если быть точным") | address, point, year built, year commissioned, standard series, wall type of apartment buildings | CC BY 4.0 | one CSV download (584 MB, version `v20260917`, data as of August 2026) | 956,147 rows in Russia, 9,751 in or near the rectangle |

Licence notes. The CC BY 4.0 terms and the citation line of the housing dataset were read on its page
(`tochno.st/gisgkh`) and in its description PDF. For Wikivoyage, CC BY-SA 4.0 is the licence the Wikimedia terms of
use apply to text since 2023; it is stated here from general knowledge and was not re-read from the site (the API
answered the check with a rate limit). The heritage lists themselves are a volunteer copy of the state register
(ЕГРОКН). ODbL for OpenStreetMap and CC0 for Wikidata are likewise stated from general knowledge.

Required credit. The city manifest should name all four (the coordinator decides the wording):

```
© OpenStreetMap contributors (ODbL)
Heritage data: Wikivoyage "Культурное наследие России", CC BY-SA 4.0
Wikidata, CC0
Износ и аварийность многоквартирных домов // ГИС ЖКХ, Минстрой России; обработка: «Если быть точным», 2026.
https://tochno.st/gisgkh (CC BY 4.0)
```

The names in `n` are short labels copied from the heritage lists and Wikidata; everything else is facts (years,
classes). No prose was copied.

Manners: every response is cached under `.cache/enrich/http/<host>/`, at least 1.5 s between requests to one host
(2 s for SPARQL), back-off on HTTP 429 and 5xx, a refusal is recorded and never retried, the User-Agent is generic.
A full rebuild from a warm cache makes no request (checked). A cold run makes about 50: 17 to Wikivoyage, 34 to
Wikidata, one file download. The cache never expires; delete `.cache/enrich/http/<host>/` to fetch a source again.

## 4. Sources refused or not used

| source | what it would give | outcome |
|---|---|---|
| `data.gov.spb.ru`, `classif.gov.spb.ru` (city open data: technical passports of apartment buildings, with storeys) | year, storeys, series | connection refused from this machine |
| `kgiop.gov.spb.ru` (city heritage committee) | official heritage list | connection refused |
| `opendata.mkrf.ru` (Ministry of Culture: state heritage register) | official register | connection refused. Its content is reached through the Wikivoyage copy |
| `dom.gosuslugi.ru` (GIS ZhKH itself) | housing register | connection refused. Reached through the tochno.st copy |
| `www.reformagkh.ru` | housing register | HTTP 403 from the site |
| `overpass-api.de` | fresher OSM tags | connection refused. The local extract is used |
| `www.wikidata.org/w/api.php`, `ru.wikipedia.org/w/api.php` | entity lookups, article infoboxes | HTTP 429 (rate limit on the shared address). Not retried; the SPARQL endpoint was enough |
| citywalls.ru | year, style and architect for almost every historic house in the city | **not attempted**: no open licence. This is the best source for the city and the reason the estimate share is 60 % |
| mingkh.ru, how-old-is-this.house and similar aggregators | year | not attempted: no open licence |

## 5. The year

### 5.1 Joining the registers to OSM buildings

Address normalisation (`tools/enrich/vwe_address.py`, 12 tests in `test_address.py`, `test_dates.py`):

- street key = type + sorted name words: `ё` to `е`, ordinals (`5-я` to `5`), `В.О.` and `П.С.` unified, `реки`
  dropped, the usual abbreviations of 21 street types (`ул.`, `пр-кт`, `наб.`, `пер.`, `линия` ...);
- house = number, optional second number (`7-9-11`), fraction (`70/33`), letter (`3А`), корпус, строение, литера;
- tier 1 = same house, corpus and литера (a missing литера equals `А`); tier 2 = same house, another or no литера;
- OSM `addr2:*`, `addr3:*` and `addr:street2` are read, and a corner house `1/23` is also tried as `23` on the
  other street.

A register record joins a building when the address agrees **and** the register point is near (300 m for the
housing register, 250 m for the heritage list), or when the point lies inside the footprint (within 4 m) and no
other address contradicts it.

Match rates (measured):

| register | records in the rectangle | joined | rate | buildings that got a record |
|---|---:|---:|---:|---:|
| housing register | 8,167 | 7,826 (7,353 tier 1 + 473 tier 2) | 95.8 % | 8,075 |
| heritage list, objects that are buildings | 5,295 | 4,769 (4,006 address + point, 533 address, 163 point only, 67 other литера) | 90.1 % | 4,419 |
| Wikidata | | 2,161 through the heritage list, 580 through the OSM tag, 237 by point | | 2,922 |

Not joined: 341 housing rows have no OSM building with that address; 339 heritage points fall on a building with
another address and 187 match nothing. 1,770 heritage entries are skipped on purpose (fences, bridges, graves,
memorial plaques, archaeology), 45 are marked destroyed.

Street names: OSM has 717 street keys in the rectangle. Every housing-register street inside the rectangle maps to
one of them; the 129 keys that do not are streets in the 1 km margin.

Hand check. Before the landmark table existed, 14 famous addresses were compared with what the registers gave:
Singer house (Nevsky 28: 1902-1904, модерн, Сюзор), Eliseev (Nevsky 56: 1902-1903, модерн), Wawelberg (Nevsky 7-9:
1911-1912, Перетяткович), Hermitage Theatre (1783-1787, Кваренги), Lidval house (Kamennoostrovsky 1-3: 1899-1904),
"Big House" (Liteyny 4: 1931-1932, конструктивизм), Lensovet house (Karpovka 13: 1931-1934), Fabergé (B. Morskaya
24: 1899), Tolstoy house (1910-1912, Лидваль), Kshesinskaya mansion (1904-1906), Anichkov Palace (1741-1754),
St Isaac's (1818-1858), Gorokhovaya 4 (1908-1909), Egyptian house (Zakharyevskaya 23: 1832, 1911-1913). All 14
joined to the right footprint. For these the join is sound; the errors found were in **which year a register
states** (5.3), and they are what the landmark table repairs. A later check of 76 buildings did find join errors
of two kinds, see 5.4.

### 5.2 Which source wins

First hit in this order (own estimate, tuned on the agreement table below):

| rank | source | `yrSrc` | condition |
|---:|---|---|---|
| 0 | landmark table | `landmark` | |
| 1 | heritage list | `heritage` | a span of at most 8 years and an unambiguous phase |
| 2 | OSM `start_date`, `building:year_built` | `osm` | exact year or a range of at most 8 years (the end year is taken) |
| 3 | Wikidata P571 | `wikidata` | year precision, and the item is a building (P31), so that the founding year of an institution is not taken |
| 4 | heritage list | `heritage~` | span up to 25 years, or one of several phases chosen by a guess |
| 5 | OSM, Wikidata | `osm~`, `wikidata~` | approximate values |
| 6 | housing register | `gkh` | not one of the filler years |

If a style is already named by a tag or a register, a year that fits the style's range (± 6 years) beats a
higher-ranked year that does not.

Agreement between sources on the same building, share within 5 years (measured):

| pair | agree within 5 years |
|---|---:|
| heritage list vs Wikidata | 79 % |
| OSM vs housing register | 75 % |
| heritage list vs OSM | 69 % |
| Wikidata vs housing register | 69 % |
| heritage list vs housing register | 58 % (identical year 26 %, within 25 years 74 %) |

### 5.3 Traps in the year data

**Filler years in the housing register.** 1917, 1916, 1798, 1828 and 1846 are entered when the real year is
unknown. Measured against the heritage list: 1917 agrees within 5 years in 12 % of 648 rows, 1798 in 4 % of 108,
1916 in 21 % of 189, 1828 in 25 % of 82 (a normal year such as 1910 agrees in 93 %). These five years are never
used as a year. They still say "built before 1917", which the estimator uses.

**The housing register gives the first construction.** Zakharyevskaya 23 is 1832 there and "1832, 1911-1913" in
the heritage list; the Art Nouveau front is from 1913. This is why the register is ranked last.

**Heritage datings list several phases**, for example "1730-е гг., 1791-1793 гг., 1806-1810 гг.". The rule for
choosing one (`facade_phase` in `vwe_dates.py`):

1. phases marked as restoration, design, fence or pedestal are ignored;
2. a phase inside the range of a style already named by a source wins;
3. a building first dated after 1917 keeps its first phase;
4. a single phase before 1918 is taken;
5. an explicit rebuild ("перестройка", "переделка фасада") before 1918: the last one;
6. five storeys or more: the last phase from 1850 on;
7. otherwise a guess, marked `heritage~`: a palace, church, theatre or federal monument takes the first phase, an
   ordinary house the last phase before 1918.

No rule for step 7 agrees with OSM dates in more than 50 to 64 % of cases (measured), so these years are ranked
below exact OSM and Wikidata years. The register also often dates a palace by its predecessor on the plot (Mariinsky
Palace "1762-1768", built 1839-1844). 975 buildings carry such a `heritage~` year.

**Wikidata inception is sometimes the institution's.** The Philharmonia hall had 1921, Petrischule 1709. Only
items whose class is a building are used; the remaining cases are repaired in the landmark table.

### 5.4 Fact check of 76 named buildings (2026-12-14)

An independent reader looked up 76 buildings that can be identified with certainty by name or address and
compared year and style with what is generally published about them. 57 were right, 19 wrong. The data file was
**not** edited; the errors below are systematic and need a fix in `tools/enrich/`, not in the output. Keys are
those of `enrich.json`. This also qualifies the sentence in 5.1 that "the join is sound": it held for the 14
addresses checked there, but the join does go wrong inside ensembles (fault 3) and on plots that hold a monument
and a new building (fault 4).

| # | fault | examples (key: what the file says → what stands there) | suggested fix |
|---|---|---|---|
| 1 | **Year of the first building on the plot, front rebuilt later.** The later phase is in the heritage `author` field ("перестроен в 1908–1910, арх. …") but only the `year` field is parsed; a Wikidata or OSM first-construction year (rank 2–3) then beats the multi-phase heritage year (rank 4) | `-7034614` Nevsky 30: 1759 baroque → front of 1829–1832, classicism. `-2873195` Nevsky 44: 1778 classicism → 1908–1910 neoclassical revival, 7 floors. `-1404110` English Emb. 28: 1717 Petrine Baroque → von Derviz mansion of 1889–1890, eclectic. `-1436618` Moika 12: 1739 Petrine Baroque → classicist front of the 1770s–1800s. `102157005` Nevsky 18: 1738 with classicism → 1812–1816 | parse dated phases with an architect out of `author`; let a dated rebuild beat a first-construction year; reject `yr` < 1840 when `building:levels` ≥ 5 (105 buildings fail this test today, 67 of them `gkh`) |
| 2 | **"Federal monument takes the first phase" picks the predecessor** (rule 7 of 5.3) | `-1083410` Conservatory: 1783 classicism (the Bolshoi Kamenny theatre that stood there) → 1891–1896, eclectic | drop the rule when a later phase names an architect |
| 3 | **Join to the wrong record of an ensemble.** Several heritage records share one address; the building takes an annex record | `66519293` Vorontsov Palace, Sadovaya 26: joined to «Службы (три корпуса)», 1807 classicism → Rastrelli's palace of 1749–1757, baroque. `-17331204` Fontanka 57: «Юго-западный корпус», 1862 eclectic → Rossi's ministry of 1830–1834 (OSM `start_date=1834` was overruled) | inside one `complex` give the main record to the largest footprint and records named Службы, Флигель, Корпус N, Ограда, Сад only to small ones |
| 4 | **Heritage record attached to a new building on the same plot** | `1411200578` Obvodny 169 с1, 10 floors: «Измайловские провиантские магазины», Stasov, 1916 neoclassical revival. `1270738944` Ligovsky 242 с1, 11 floors: goods station, 1904 Art Nouveau. `-17139227` Barochnaya 12, 12 floors: 1915. `72890361` Sennaya shopping centre (2000s): «Корпус 2», 1883 eclectic | refuse a heritage join when `building:levels` ≥ 8, or when the address differs in строение / корпус (11 buildings with 9 floors or more carry a pre-1917 style today) |
| 5 | **Style word from Wikidata overrides the year.** P149 "Renaissance Revival", "modern" and similar are mapped without looking at the date | `66233044` Wawelberg bank, Nevsky 7–9 (1911–1912) and `-1268114` Mertens house, Nevsky 21 (1911–1912): Art Nouveau → neoclassical revival. `-448437` B. Morskaya 15 (1912–1914): eclectic → neoclassical revival. `-1051888` Hotel Europe: 1914 Art Nouveau → eclectic front of 1873–1875. `-1453595` M. Konyushennaya 3, Lidval, 1904–1905: eclectic → Art Nouveau | for 1905–1917 map revival words to `neoclassical_revival`; when the heritage record has several phases do not fit the year to the style |
| 6 | **Century-precision dates become a style.** OSM "C18" → 1750 → baroque | `-1405159` Bobrinsky Palace: 1750 baroque → 1792–1796, classicism (Rusca) | keep such a year for "before 1917" only, never for a style |
| 7 | **The 1898–1917 random draw on famous houses** | `-1574790` Tavricheskaya 35, the "Tower" of Vyacheslav Ivanov (1903–1905): neoclassical revival by a draw of p = 0.06 → Art Nouveau | acceptable for anonymous houses; add named ones to the landmark table |
| 8 | **Estimator gives historic styles to large modern buildings** | `233091647` and `-10358434` Hotel Moskva (1970s): classicism, Stalinist. `38578114` Vladimirsky 23, 8 floors, 2000s: Stalinist. `74173201` Pik shopping centre (2004): eclectic. `271498451` Stachek Sq. 7: constructivism | hotels, malls and offices with a large footprint and many floors: `soviet_modernism` or `contemporary`, not the neighbours' style |
| 9 | **`architect` holds people who are not architects, and names in oblique cases** | restorers, sculptors and craftsmen: Kikin Hall «И. Н. Бенуа», B. Morskaya 35 «П. К. Ваулин», Wawelberg «Л. А. Дитрих; В. В. Козлов». Cases: «А. Д. Захарова» × 8, «Э. И. Фольратом» × 4, «М. С. Лялевича», «С. И. Минашем; Н. С. Островским». Three name formats in one field (6,208 «И. О. Фамилия», 122 full names, 16 «Фамилия И.О.») | drop roles marked ск., инж., реставратор; normalise to the nominative and to one format |

Also seen in `tools/enrich/cities/spb_landmarks.json` (not edited): Kazan Cathedral `#a39a8a` and St Isaac's
`#8f8a86` differ from the dossier colours in `landmarks.md` (`#A69C88`, `#9A9C98`); Petrikirche is classed
`classicism` although the dossier calls it neo-Romanesque.

## 6. The style

Order of evidence, first hit wins. The value of `arSrc` is in brackets.

1. Landmark table (`source`).
2. OSM `building:architecture` (`tag`). 776 buildings have the tag; the value table is `OSM_ARCH` in
   `vwe_style.py` (47 spellings). Ambiguous words are settled by the year: `neoclassicism` means classicism before
   1880, the revival up to 1925, Stalinist after; with no year, five storeys or more mean the revival. `modern`
   means Art Nouveau before 1918. `baroque` at or before 1740 means Petrine Baroque.
3. A style named by a register (`source`): the heritage list marks three styles (`модерн` 606 buildings,
   `конструктивизм` 114, `совмод` 8, measured); Wikidata P149 is mapped through `WD_STYLE` (49 items; "baroque" with
   a year from 1771 to 1840 is read as classicism, after 1840 as eclectic).
4. A sourced year through the table below (`year`).
5. With no year: the standard series of the housing register (`source`) or of OSM `design:ref` (`tag`) gives
   `khrushchev`, `soviet_modernism` or `stalinist`.
6. An estimate (`estimate`), section 7.

### 6.1 Year to style

Year ranges (own estimate, textbook periodisation of the city's architecture):

| year of the front | style | note |
|---|---|---|
| 1703-1740 | `petrine_baroque` | |
| 1741-1762 | `baroque` | |
| 1763-1840 | `classicism` | includes Empire |
| 1841-1897 | `eclectic` | |
| 1860-1917, works building or brick hint | `brick_style` | brick hint: `brick` in `building:material`, `building:cladding` or `building:facade:material`, or a word such as завод, фабрика, депо, казармы, больница, тюрьма in the name (own estimate: such buildings of these years were left unplastered) |
| 1898-1917 | drawn from the overlap table | |
| 1918-1934 | `constructivism` | |
| 1935-1956 | `stalinist` | |
| 1957-1970 | `khrushchev` for housing, schools, kindergartens and untyped buildings; `soviet_modernism` for other types from 1960 | |
| 1971-1990 | `soviet_modernism` | |
| 1991 on | `contemporary` | |
| 1918 on, works building | `industrial` | |

Overlap 1898-1917. Three styles were built side by side. The style is drawn with these shares, seeded by the
building id, so the result is stable between runs:

| years | `eclectic` | `art_nouveau` | `neoclassical_revival` |
|---|---:|---:|---:|
| 1898-1899 | 0.95 | 0.05 | 0.00 |
| 1900-1902 | 0.85 | 0.15 | 0.00 |
| 1903-1904 | 0.68 | 0.30 | 0.02 |
| 1905-1907 | 0.44 | 0.50 | 0.06 |
| 1908-1909 | 0.45 | 0.43 | 0.12 |
| 1910-1912 | 0.33 | 0.42 | 0.25 |
| 1913 | 0.28 | 0.32 | 0.40 |
| 1914-1917 | 0.20 | 0.20 | 0.60 |

The `art_nouveau` column is **measured**: the share of heritage-list buildings of that year marked "модерн"
(3-5 % in 1898-1899, 12-18 % in 1900-1902, 28-30 % in 1903-1904, 49-53 % in 1905-1907, 40-46 % in 1908-1909,
38-43 % in 1910-1912, 30 % in 1913, 12-16 % in 1914-1916). The table rounds these; 0.20 for 1914-1917 is an own
adjustment upwards. The split of the rest between `eclectic` and `neoclassical_revival` is an **own estimate**. A single building of these years therefore has the right style only with the probability in the
table; a street has the right mix.

## 7. The estimate

For 15,219 buildings no register and no tag says anything. `build.py` decides in this order.

Rules that need no neighbour (6,119 buildings; the rules are own estimates, the counts measured):

| condition | style | buildings |
|---|---|---:|
| `building=` garage, garages, shed, kiosk, service, roof, guardhouse, toilets, carport, greenhouse, container ... (32 values, `UTILITY_TYPES`), or an untyped building with a `power` tag | `utility` | 3,943 with the next row |
| `building=` industrial, warehouse, factory, manufacture, depot, hangar ... (12 values, `INDUSTRIAL_TYPES`) | `industrial`; `brick_style` if a register says pre-1917 | |
| untyped, footprint under 30 m², no address, no name | `utility` | 781 |
| untyped on `landuse=garages` | `utility` | 20 |
| `building=construction` | `contemporary` | 66 |
| no sourced building within 250 m | by storeys and type alone; `industrial` on works land | 1,284 |
| church, chapel, mosque ... with no date | era fixed to pre-1917; `classicism` or `eclectic` | 21 |
| museum ships (landmark table) | `industrial` | 4 |

Neighbour vote (9,100 buildings). Every building whose style is sourced votes for buildings within 250 m:

```
weight = 1 / (1 + (distance / 40 m)^2)
         x 8    same street and house number (a courtyard wing of a dated front house)
         x 3    same street block (a face of the street, railway and waterway network; 3,528 blocks)
         x 1.5  storeys differ by at most 1,   x 0.4  storeys differ by 3 or more
         x 0.8  the neighbour's style itself comes from a year
         x 0.6  the neighbour is a listed monument voting for classicism, baroque, Art Nouveau or the revival,
                and the building itself is not listed
```

The votes are summed per era (historic, avant-garde, Stalinist, Khrushchev, late Soviet, contemporary) and
multiplied by how common the building's storey bucket and type bucket are within that era among sourced buildings
(missing storeys count as no information). The largest product wins.

- Hard limits: 8 storeys or more is never historic; panel cladding is never historic, avant-garde or Stalinist; a
  glass facade is contemporary.
- A register saying "before 1917" (filler year, pre-revolution series, protected status) fixes the era to historic.
- Inside the historic era the style is drawn from the vote weights raised to the power 1.5, seeded by the building
  id.
- Baroque is not estimated: such votes count as classicism. The one exception is a listed building whose register
  dating is a wide span inside the Baroque decades (1 building).
- On industrial, railway, port or depot land (2,844 untyped buildings) the result is `brick_style` only with
  evidence (a register, a brick tag, or at least 35 % of the votes red-brick), otherwise `industrial`.

All constants are own estimates and sit at the top of `build.py`.

How good it is (measured, leave-one-out: each of the 9,738 buildings with a sourced style is estimated as if it had
none):

| | value |
|---|---:|
| same style class | 58.7 % |
| same era | 86.9 % |
| baseline, always `eclectic` | 43.2 % |

Where it fails (rows: sourced style, columns: estimate; the main cells only):

| sourced | eclectic | classicism | art_nouveau | neoclassical_revival | brick_style | own class correct |
|---|---:|---:|---:|---:|---:|---:|
| eclectic (4,212) | 3,204 | 272 | 405 | 81 | 124 | 76 % |
| art_nouveau (1,349) | 701 | 39 | 439 | 56 | 43 | 33 % |
| classicism (884) | 428 | 356 | 30 | 9 | 44 | 40 % |
| neoclassical_revival (376) | 186 | 14 | 92 | 37 | 12 | 10 % |
| brick_style (360) | 63 | 11 | 10 | 5 | 247 | 69 % |
| stalinist (618) | 144 | 12 | 51 | 15 | 8 | 52 % |
| khrushchev (713) | 64 | 2 | 33 | 6 | 11 | 73 % |
| contemporary (638) | 113 | 9 | 64 | 10 | 8 | 58 % |

Read it this way: an estimated building is in the right era six times out of seven; which of the pre-1917 styles it
gets is right for the district as a mix and often wrong for the individual house. Treat `arSrc: "estimate"` as
"plausible for this street", not as a fact about the house.

## 8. The landmark table

`tools/enrich/cities/spb_landmarks.json`: 80 entries, 89 footprints (measured). It overrides everything for the
buildings a visitor recognises: year of the present front, style, architect and a wall colour.

- Year, style, architect: textbook facts **written from memory by the author, not fetched**. They repair register
  errors found by hand, for example: Alexandrinsky Theatre (Wikidata 1756, built 1828-1832), New Hermitage (joined
  to the Old Hermitage record, built 1842-1851), City Duma (1752, the present building 1847-1852), Kunstkamera
  (1887), Philharmonia (1921), Cossack Cathedral of the Exaltation (1749, built 1848-1851), Finland Station (1870,
  the present building 1960), Yubileyny Sports Palace (estimated as classicism).
- Colours (`c`, 54 buildings; `rc`, 1): **own estimate from memory of the present paint scheme, not measured.**
  Good enough to tell the pale green Winter Palace from the yellow Admiralty; not good enough to match a
  photograph. OSM tags the Winter Palace `building:colour=aquamarine`, which as a CSS keyword is `#7fffd4`, a neon
  green; the table's `#9cc4b4` is closer.
- `top` (height of the spire or cross: Peter and Paul 122.5 m, St Isaac's 101.5 m, Smolny 93.7 m, Savior on Blood
  81 m, Trinity 80 m, Admiralty 72.5 m, Kazan 71.5 m; from memory, the 81 m and 80 m agree with the OSM `height`
  tags) is kept in the table for reference and **not** written to `h`, because `h` raises the whole footprint.
- Four museum ships and submarines that OSM maps as buildings (ids -3272566 cruiser Aurora, -3283438 icebreaker
  Krasin, -14595064 and 133084707 submarines) are set to `industrial`. The pipeline may prefer to skip them.

## 9. Distributions (measured)

Styles, with the origin of each:

| `ar` | buildings | share | tag | source | year | estimate |
|---|---:|---:|---:|---:|---:|---:|
| petrine_baroque | 70 | 0.3 % | 0 | 17 | 53 | 0 |
| baroque | 51 | 0.2 % | 1 | 10 | 39 | 1 |
| classicism | 1,735 | 6.9 % | 27 | 190 | 694 | 824 |
| eclectic | 8,115 | 32.2 % | 52 | 80 | 4,117 | 3,866 |
| brick_style | 1,676 | 6.7 % | 38 | 24 | 379 | 1,235 |
| art_nouveau | 2,165 | 8.6 % | 109 | 581 | 675 | 800 |
| neoclassical_revival | 580 | 2.3 % | 32 | 30 | 320 | 198 |
| constructivism | 544 | 2.2 % | 95 | 75 | 83 | 291 |
| stalinist | 925 | 3.7 % | 407 | 10 | 209 | 299 |
| khrushchev | 801 | 3.2 % | 25 | 1 | 687 | 88 |
| soviet_modernism | 471 | 1.9 % | 12 | 33 | 199 | 227 |
| contemporary | 1,054 | 4.2 % | 5 | 1 | 651 | 397 |
| industrial | 2,886 | 11.5 % | 0 | 0 | 12 | 2,874 |
| utility | 4,119 | 16.4 % | 0 | 0 | 0 | 4,119 |

![One map per style class](enrich-spb-styles.png)

Sourced years by decade (9,727 buildings):

| decade | buildings | decade | buildings | decade | buildings |
|---|---:|---|---:|---|---:|
| 1700s | 6 | 1810s | 81 | 1920s | 58 |
| 1710s | 14 | 1820s | 160 | 1930s | 267 |
| 1720s | 28 | 1830s | 290 | 1940s | 63 |
| 1730s | 26 | 1840s | 300 | 1950s | 476 |
| 1740s | 15 | 1850s | 385 | 1960s | 538 |
| 1750s | 37 | 1860s | 465 | 1970s | 153 |
| 1760s | 18 | 1870s | 797 | 1980s | 81 |
| 1770s | 38 | 1880s | 667 | 1990s | 54 |
| 1780s | 49 | 1890s | 952 | 2000s | 221 |
| 1790s | 85 | 1900s | 1,771 | 2010s | 239 |
| 1800s | 103 | 1910s | 1,143 | 2020s | 147 |

Origin of the years: housing register 4,850; heritage list 2,734 exact and 975 approximate; Wikidata 590 and 34;
OSM 460 and 5; landmark table 79.

Six in ten dated buildings are from 1860 to 1919, and three in ten from the two decades 1900-1919. That is the
city the user walks through: eclectic and Art Nouveau apartment houses, with classicism concentrated between the
Neva and the Fontanka and on the eastern end of Vasilyevsky Island (see the `classicism` panel above).

## 10. Known weaknesses

1. **60 % of buildings are estimated** (43 % of the footprint area). Where the answer is known the estimator picks
   the right class 59 % of the time; Art Nouveau is under-estimated (33 % found) and the neoclassical revival nearly
   lost (10 %), both absorbed by `eclectic`.
2. **The housing register covers apartment buildings only** and dates them by first construction. A house of 1830
   refaced in 1905 is `classicism` here. Likely effect (own estimate, not measured): the centre looks somewhat
   older and plainer than it is.
3. **Filler years** other than the five removed may exist. A spike in a single year of the decade table is the
   sign to look for.
4. **975 `heritage~` years are approximate**: a span of up to 25 years, or a choice between construction phases
   that is right 5 to 6 times in 10.
5. **The 1898-1917 draw is random per building.** Singer-class landmarks are fixed by the table; an ordinary Art
   Nouveau house without a "модерн" mark in the heritage list gets Art Nouveau only with the table's probability.
6. **No dated neighbour within 250 m** (1,284 buildings, mostly works land in the south-east and north-east):
   the style falls back to type and storeys, and for untyped buildings outside mapped industrial land that means
   `eclectic`. The green patches in the `eclectic` panel of the style map show them.
7. **Colours are missing.** 54 landmark colours from memory, nothing else. OSM has `building:colour` on 464
   buildings. A colour per style and street still has to come from the facade generator.
8. **Storeys and heights are not improved.** `building:levels` is missing on 41 % of buildings; no reachable open
   source fills it (the city's technical passports would, and were unreachable).
9. **`building:part` is not covered**: styles are per building outline.
10. **Ids are tied to this OSM extract.** After a new download some ways are split or replaced; re-run the chain
    (seconds from a warm cache) instead of keeping the old file.
11. **`architect` is not normalised**: "Ф. И. Лидваль" (heritage list), "Лидваль Фёдор Иванович" (OSM tag) and
    "Мариан Станиславович Лялевич" (Wikidata label) are three formats of the same kind of value.
12. **A register style can be disputable.** Wikidata gives Art Nouveau for the Mertens house (Nevsky 21, 1911-1912),
    so it is `art_nouveau` here; it is more often described as neoclassical revival.
13. **The landmark table is one person's memory.** It was not checked against a source.
14. **Some OSM "buildings" are not houses.** The curtain walls and ravelins of the Peter and Paul Fortress are
    building outlines (ids -227969, -2594679, -2594690; `petrine_baroque` from their sourced years), and four
    museum ships are too (section 8). A facade generator should not put windows on them.

## 11. Rebuild

Commands, cache layout and how to add a city: `tools/enrich/README.md`. From a warm cache the whole chain runs in
under a minute, makes no request and writes a byte-identical `enrich.json` (checked: same SHA-1 on repeated runs).
