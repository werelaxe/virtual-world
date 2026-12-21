# Building facts: sources, rules, coverage

What `cities/spb/enrich.json` contains, where every value comes from, how sure it is, and how to rebuild it.
Written for the person who turns these values into facades.

Every number below is marked by its origin:

- **measured**: counted by the scripts in `tools/enrich/` on the last run of 2026-12-15, after the fixes of 5.4 and
  of its second check (where a number changed, the value of an earlier run is sometimes given as "was");
- **sourced**: taken from a register or a tag;
- **own estimate**: a constant or a table chosen by the author of the scripts. Change these freely.

## 1. The product

`cities/spb/enrich.json` is one JSON object, one line per building, sorted by id. Key = OSM way id, or the
negated relation id for a multipolygon, as a string. All 25,192 buildings that touch the city rectangle have an entry
(measured).

| key | type | present on | meaning |
|---|---|---:|---|
| `ar` | string | 25,192 | style class, one of the 14 below. Always present |
| `arSrc` | string | 25,192 | origin of `ar`: `tag`, `source`, `year`, `estimate` (section 6). `source` includes the 100 buildings of the hand-made landmark table that it gives a style (the 4 museum ships are `estimate`) |
| `yr` | int | 9,647 | best known year of the present street front; for `gkh` the register's construction year (section 5) |
| `yrSrc` | string | 9,647 | origin of `yr`. **Not in the original field list**: an extra key, ignore it if not wanted |
| `n` | string | 3,302 | name from the heritage list or Wikidata, only where OSM has no `name` |
| `architect` | string | 3,913 | architects only (no sculptors, engineers, restorers), nominative, one format «И. О. Фамилия», `; ` separated, at most three, the architect of the dated front first (section 5.4, fault 9) |
| `c` | `#rrggbb` | 68 | wall colour. Only from the landmark table: the colours of `landmarks.md` where it gives one, a cited source (three, section 8), otherwise **own estimate from memory** (section 8) |
| `rc` | `#rrggbb` | 1 | roof colour, same origin |

`lv` and `h` are never written: no open source reached from this machine gives storeys or heights that OSM lacks.

How the pipeline uses the file (`tools/vw/buildings.py`, as read on 2026-12-15): `yr`, `ar`, `n`, `c`, `rc` from
`enrich.json` replace the value from OSM tags; `yrSrc` and `arSrc` are baked as the integer codes `ys` and `as` of
the building record (docs/data-format.md, "Fact sources"), so the runtime can tell a sourced fact from an estimate;
`architect` is baked as `arc` since 2026-12-21 (an empty value drops the OSM `architect` tag; 3,912 buildings carry
one) and shown on the information card of a building («Архитектор») and on its heritage plaque («арх. …»).

The committed city `public/data/spb/` was rebaked from this file (whole city, swapped in on 2026-12-16; `validate.py`
OK): every baked building with an entry here carries exactly its `yr` and `ar` (checked on all 26,152 building ids).
Re-checked on 2026-12-20: `build.py` rewrites this file byte for byte (same SHA-1), and a fresh whole-city bake into a
staging directory is byte-identical to the committed files except the `generated` time in `manifest.json`; `yr`,
`ar`, `c`, `rc` and the `ys`/`as` codes agree with this file on every baked building that has an entry.

Style vocabulary: `petrine_baroque`, `baroque`, `classicism`, `eclectic`, `brick_style`, `art_nouveau`,
`neoclassical_revival`, `constructivism`, `stalinist`, `khrushchev`, `soviet_modernism`, `contemporary`,
`industrial`, `utility`.

`yrSrc` values: `heritage` (heritage list, exact and unambiguous), `heritage~` (heritage list, approximate or one of
several construction phases), `osm`, `osm~` (approximate tag such as `~1730` or `1860s`), `wikidata`, `wikidata~`
(decade precision), `gkh` (housing register), `landmark` (hand table). A `~` means "within about 25 years".

How to read the pair `yr` + `ar`: **`ar` decides the look.** In 45 buildings (measured; was 66, then 52) the year lies more than
10 years outside the range of the style, because the only known year is the first construction and the style comes
from a tag or a register that describes the later front. Do not derive a style from `yr` when `ar` is there.

## 2. Coverage at a glance (measured)

| | buildings | share | share of footprint area |
|---|---:|---:|---:|
| all buildings in the rectangle | 25,192 | 100 % | 100 % |
| with a sourced year | 9,647 | 38.3 % | |
| style from an OSM tag (`tag`) | 802 | 3.2 % | 4.9 % |
| style named by a register (`source`) | 1,040 | 4.1 % | 9.0 % |
| style from a sourced year (`year`) | 8,050 | 32.0 % | 42.4 % |
| style estimated (`estimate`) | 15,300 | 60.7 % | 43.7 % |
| of these: by a rule on building type or land use | 6,185 | 24.6 % | |
| of these: from dated neighbours | 9,115 | 36.2 % | |

The fixes of 5.4 cost 50 sourced years (9,727 before): 67 first-construction years below 1840 on buildings of five
storeys or more (66 of them from the housing register), 18 heritage records refused on new buildings, and
institution founding dates from Wikidata are no longer used as years; 40 buildings gained a year. The second check
(5.4) cost 30 more (9,647): 32 housing-register years of the filler years 1756, 1777 and 1806 and one century phrase on
a five-storey house were dropped, three landmark buildings gained a year.

Before this work OSM alone gave a year for 698 buildings (2.8 %) and a style for 776 (3.1 %).

What the registers change (measured by running the same chain with no register configured): from OSM tags alone
the estimator spreads the 406 `stalinist_neoclassicism` tags over the city and returns 3,051 Stalinist and 3,584
eclectic buildings; with the registers it returns 934 and 8,424 (2026-12-14 run, before 5.4: 925 and 8,115).

The estimated share is large by count and smaller by area because most undated buildings are courtyard wings,
sheds, garages and works buildings. Share of buildings with a sourced style (measured):

| group | buildings | sourced style |
|---|---:|---:|
| no address in OSM | 6,897 | 1.3 % |
| with an address | 18,295 | 53.7 % |
| front houses (address without литера Б or later) | 11,791 | 67.1 % |
| `building=` apartments, residential, house, dormitory | 5,659 | 87.6 % |
| front houses on улица Рубинштейна | 33 | 87.9 % |
| front houses on Литейный проспект | 62 | 87.1 % |
| front houses on Каменноостровский проспект | 74 | 89.2 % |
| front houses on Большая Морская улица | 62 | 90.3 % |
| front houses on Невский проспект | 157 | 83.4 % |
| front houses on набережная реки Фонтанки | 160 | 76.9 % |
| front houses on Садовая улица | 157 | 52.2 % |

(Re-measured on the first run of 2026-12-15 with one script on the old and the new file; the old file gives the
earlier column within 0.7 points. Not re-measured after the second check, which changed 188 sourced values. The small losses are five-storey houses whose only year was a pre-1840 housing-register year: they keep
"before 1917" and their style is now estimated.)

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
other address contradicts it. Added after the fact check of 5.4 (`join.py`):

- a heritage record whose Wikidata item is the building's own OSM `wikidata` tag, with the record's point within
  4 m of the footprint, joins that building even when the OSM address disagrees (Petrischule, addressed
  "Малая Конюшенная 3" in OSM, had the record of the Swedish church at Малая Конюшенная 1-3);
- refused: a record whose every phase is before 1918 on a building of 8 storeys or more; on a building of another
  строение that the housing register or OSM dates from 1957 on; an annex or ensemble record on a shopping centre of
  5,000 m² or more (fault 4);
- inside an ensemble (same `complex`, or the same address line) a footprint of at least half the area of the
  ensemble's largest takes a main record over an annex record (services, wings, numbered corpora, fences, gardens),
  a smaller footprint takes the annex record (fault 3);
- a church record goes to the church building when a plot has both a church and a house.

Match rates (measured):

| register | records in the rectangle | joined | rate | buildings that got a record |
|---|---:|---:|---:|---:|
| housing register | 8,167 | 7,826 (7,353 tier 1 + 473 tier 2) | 95.8 % | 8,075 |
| heritage list, objects that are buildings | 5,280 | 4,774 (3,998 address + point, 525 address, 161 point only, 67 other литера, 23 Wikidata id + point) | 90.4 % | 4,428 |
| Wikidata | | 2,123 through the heritage list, 580 through the OSM tag, 240 by point | | 2,898 |

Of the heritage joins, 285 were confirmed or redirected by the Wikidata id, 60 were moved inside an ensemble
(14 main records to the large footprint, 46 annex records to small ones), 18 were refused (13 for 8 storeys or more,
2 for the строение, 3 on shopping centres) and 26 church records were kept to the church.

Not joined: 341 housing rows have no OSM building with that address; 315 heritage points fall on a building with
another address and 183 match nothing. 1,785 heritage entries are skipped on purpose (fences, bridges, graves,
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
of two kinds, see 5.4 (fixed there).

### 5.2 Which source wins

First hit in this order (own estimate, tuned on the agreement table below):

| rank | source | `yrSrc` | condition |
|---:|---|---|---|
| 0 | landmark table | `landmark` | |
| 1 | heritage list | `heritage` | a span of at most 8 years and an unambiguous phase, or a phase that an exact OSM or Wikidata year falls into |
| 2 | OSM `start_date`, `building:year_built` | `osm` | exact year or a range of at most 8 years (the end year is taken) |
| 3 | Wikidata P571 | `wikidata` | year precision, and the item is a building (P31), so that the founding year of an institution is not taken |
| 4 | heritage list | `heritage~` | span up to 25 years, or one of several phases chosen by a guess (all phases, with their architects, are read from both the `year` and the `author` field) |
| 5 | OSM, Wikidata | `osm~`, `wikidata~` | approximate values |
| 6 | housing register | `gkh` | not one of the filler years |

If a style is already named by a tag or a register, a year that fits the style's range (± 6 years) beats a
higher-ranked year that does not. A Wikidata style word plays this part only when the heritage record has at most
one phase (fault 5 of 5.4).

Checks added after the fact check of 5.4 (`build.py`, `sourced_facts`):

- the register dates a rebuild (its chosen phase starts after the end of the first phase): an OSM, Wikidata or
  housing-register year more than 2 years before the rebuild ranks after it; when the phase was a guess, only a
  year more than 20 years before it (fault 1);
- five storeys or more: a year before 1840 from OSM, Wikidata or the housing register is dropped and the building
  keeps only "before 1917" (fault 1). A heritage phase before 1840 on such a building stays: the register chose it
  with the storeys in view (rule 7 of 5.3), and houses of five and six storeys from the 1820s and 1830s exist
  (Nevsky 30, 1829-1831). 33 buildings remain with a year before 1840 at five storeys or more, all from the
  heritage list (was 105, 67 of them from the housing register; 47 after the first fixes);
- every phase of the heritage record lies before 1918: a year from 1918 on from another source is the founding of
  the institution or a repair, and is dropped (BDT: Wikidata 1919, the year of the theatre company);
- a Wikidata inception is used only when the item's class is a building, never for an institution that is not
  also classed as a building;
- a century (`C18`, `late C18`) is not a year: it says "before 1917" and gives no style (fault 6).

Added after the second check (5.4):

- an OSM or Wikidata year more than 20 years before every phase of the heritage record ranks after the register: it
  dates a predecessor or the founding of the institution (Academy printing house: Wikidata 1727, register 1808-1810);
- a Wikidata item with several inceptions gives the one that falls into a register phase (Tuchkov Buyan: 1726 and
  1763, register 1763-1772);
- a heritage phase dated only by a part of a century ("кон. XVIII в.") before 1840 on a building of five storeys or
  more says "before 1917" and gives no year, like the century of an OSM date.

Agreement between sources on the same building, share within 5 years (measured):

| pair | agree within 5 years |
|---|---:|
| heritage list vs Wikidata | 79 % |
| OSM vs housing register | 75 % |
| heritage list vs OSM | 69 % |
| Wikidata vs housing register | 69 % |
| heritage list vs housing register | 58 % (identical year 26 %, within 25 years 74 %) |

### 5.3 Traps in the year data

**Filler years in the housing register.** 1917, 1916, 1798, 1828, 1846, 1756, 1777 and 1806 are entered when the real year is
unknown. Measured against the heritage list: 1917 agrees within 5 years in 12 % of 648 rows, 1798 in 4 % of 108,
1916 in 21 % of 189, 1828 in 25 % of 82 (a normal year such as 1910 agrees in 93 %). The last three were found by
the second check: 26, 22 and 24 rows in one year against a mean of 0.1, 0.6 and 3.8 in the seven years on either
side; within 5 years of any heritage phase 2 of 14, 1 of 10 and 8 of 15 agree (an ordinary year of 1840-1914: 80 %
by the same count; 1806 is the weakest case). These eight years are never
used as a year. They still say "built before 1917", which the estimator uses.

**The housing register gives the first construction.** Zakharyevskaya 23 is 1832 there and "1832, 1911-1913" in
the heritage list; the Art Nouveau front is from 1913. This is why the register is ranked last.

**Heritage datings list several phases**, for example "1730-е гг., 1791-1793 гг., 1806-1810 гг.", and the
`author` field adds more: "арх. Ф.-Б. Растрелли, 1829-1831 гг., арх. П.П. Жако, 1859 г., ...". Both fields are read
as one sequence (`parse_heritage` in `vwe_dates.py`): names before the first date of `author` belong to the last phase
of `year`, names after a date to that date; each name keeps its role (architect or not, `vwe_people.py`). Names of
people are blanked before the keywords are read, so that "Л.Ф. Фонтана" is not a fountain. The rule for choosing one
phase (`facade_phase`):

1. phases marked as restoration, design, fence or pedestal are ignored;
2. a phase inside the range of a style already named by a source wins;
3. a building first dated after 1917 keeps its first phase;
4. a single phase before 1918 is taken;
5. an explicit rebuild ("перестройка", "переделка фасада") before 1918 by an architect: the last one (a rebuild by
   an engineer alone is a repair: Peter and Paul Cathedral 1857-1858, Zhuravsky);
6. minor phases make no front: one whose only named people are engineers, sculptors or craftsmen, and a one-year
   phase after a campaign of several years. A phase dated only by a part of a century or a decade ("сер. XVIII в.",
   "1730-е гг.") is no campaign: "1730-е гг. | 1864 г., арх. Л.Ф. Фонтана" is Fontana's house of 1864 (second check);
7. five storeys or more: the last major phase from 1850 on;
8. a palace, church, theatre, museum, station (read from the name outside brackets) takes the first phase that
   names an architect before 1900; the choice is sure only when no later major phase names an architect, otherwise
   it is a guess and an exact OSM or Wikidata year outranks it (Beloselsky Palace: OSM 1847..1848);
9. otherwise a guess, marked `heritage~`: the last major phase before 1918. The old rule "a federal monument takes
   the first phase" is gone (fault 2 of 5.4).

A guessed phase that an exact OSM or Wikidata year falls into (± 2 years) becomes sure; a year that falls into a
later phase moves the choice there (Mariinsky Palace: register "1762-1768, 1839-1844", Wikidata 1839). A year that
falls only into the first phase settles nothing, since OSM and Wikidata usually give the first construction, unless
a style named outside the register (an unambiguous OSM tag, or the Wikidata style word read at that year) fits the
first phase and not the guessed one: then the first phase stands and the later ones added a storey or a porch
(Assignation Bank: OSM 1783..1790, Wikidata classicism, Bertels' storey of 1903-1904; second check).

No rule for step 9 agrees with OSM dates in more than 50 to 64 % of cases (measured before 5.4), so these years are
ranked below exact OSM and Wikidata years. 1,080 buildings carry a `heritage~` year (was 975, then 1,098).

Scored on two truth sets with the landmark table switched off (`yr` within 5 years, `ar` equal; measured): the
years and styles that the landmark table gives by hand, 46 of 90 years and 68 of 100 styles right (first fixes, on
the smaller table: 46 of 82 and 67 of 92; old rules: 38 and 62); the examples of 5.4, 18 of 19 years and 16 of 19
styles (old rules: 5 and 2). Two misses are the random draw of 6.1 and the third is the Vorontsov Palace, whose
footprint the first check had confused with its services (see the second check below); all three are fixed in the
landmark table.

**Wikidata inception is sometimes the institution's.** The Philharmonia hall had 1921, Petrischule 1709. Only
items whose class is a building are used; the remaining cases are repaired in the landmark table.

### 5.4 Fact check of 76 named buildings (2026-12-14)

An independent reader looked up 76 buildings that can be identified with certainty by name or address and
compared year and style with what is generally published about them. 57 were right, 19 wrong. The data file was
**not** edited; the errors below are systematic and were fixed in `tools/enrich/` on 2026-12-15 (last column; tests
in `tools/enrich/test_faults.py` and `test_people.py`, on these examples), not in the output. Keys are
those of `enrich.json`. This also qualifies the sentence in 5.1 that "the join is sound": it held for the 14
addresses checked there, but the join does go wrong inside ensembles (fault 3) and on plots that hold a monument
and a new building (fault 4).

| # | fault | examples (key: what the file says → what stands there) | suggested fix | fixed 2026-12-15: how, and the examples now |
|---|---|---|---|---|
| 1 | **Year of the first building on the plot, front rebuilt later.** The later phase is in the heritage `author` field ("перестроен в 1908–1910, арх. …") but only the `year` field is parsed; a Wikidata or OSM first-construction year (rank 2–3) then beats the multi-phase heritage year (rank 4) | `-7034614` Nevsky 30: 1759 baroque → front of 1829–1832, classicism. `-2873195` Nevsky 44: 1778 classicism → 1908–1910 neoclassical revival, 7 floors. `-1404110` English Emb. 28: 1717 Petrine Baroque → von Derviz mansion of 1889–1890, eclectic. `-1436618` Moika 12: 1739 Petrine Baroque → classicist front of the 1770s–1800s. `102157005` Nevsky 18: 1738 with classicism → 1812–1816 | parse dated phases with an architect out of `author`; let a dated rebuild beat a first-construction year; reject `yr` < 1840 when `building:levels` ≥ 5 (105 buildings fail this test today, 67 of them `gkh`) | `vwe_dates.parse_heritage` reads the phases of `year` and `author` together, with their architects; `build.py` ranks a non-register year more than 2 years before a dated rebuild after it (20 years when the phase was a guess); at 5 storeys or more a pre-1840 year from OSM, Wikidata or the housing register is dropped (67 dropped, 66 of them `gkh`); a phase whose only names are engineers is minor. Now: Nevsky 30 1831 classicism, Nevsky 44 1910, English Emb. 28 1890 eclectic, Moika 12 1779 classicism, Nevsky 18 1816 classicism |
| 2 | **"Federal monument takes the first phase" picks the predecessor** (rule 7 of 5.3) | `-1083410` Conservatory: 1783 classicism (the Bolshoi Kamenny theatre that stood there) → 1891–1896, eclectic | drop the rule when a later phase names an architect | the federal-monument rule is removed (rule 9 of 5.3 takes the last major phase); a palace, church or theatre keeps its first named phase only when no later phase names an architect, otherwise the choice is a guess that an exact OSM or Wikidata year settles (rule 8). Now: Conservatory 1896 eclectic; also Beloselsky Palace 1848, Mariinsky Palace 1844 by the rules |
| 3 | **Join to the wrong record of an ensemble.** Several heritage records share one address; the building takes an annex record | `66519293` Vorontsov Palace, Sadovaya 26: joined to «Службы (три корпуса)», 1807 classicism → Rastrelli's palace of 1749–1757, baroque. `-17331204` Fontanka 57: «Юго-западный корпус», 1862 eclectic → Rossi's ministry of 1830–1834 (OSM `start_date=1834` was overruled) | inside one `complex` give the main record to the largest footprint and records named Службы, Флигель, Корпус N, Ограда, Сад only to small ones | `join.pick_wikivoyage`: inside one `complex` (or address line) a footprint of at least half the largest takes the main record, annex records (`_ANNEX`: службы, флигель, корпус N, ограда, сад ...) go to smaller ones; 14 + 46 records moved. Now: Vorontsov Palace 1757 baroque, Rastrelli; Fontanka 57 1834 classicism, Rossi |
| 4 | **Heritage record attached to a new building on the same plot** | `1411200578` Obvodny 169 с1, 10 floors: «Измайловские провиантские магазины», Stasov, 1916 neoclassical revival. `1270738944` Ligovsky 242 с1, 11 floors: goods station, 1904 Art Nouveau. `-17139227` Barochnaya 12, 12 floors: 1915. `72890361` Sennaya shopping centre (2000s): «Корпус 2», 1883 eclectic | refuse a heritage join when `building:levels` ≥ 8, or when the address differs in строение / корпус (11 buildings with 9 floors or more carry a pre-1917 style today) | `join.refuse`: no pre-1918 record on 8 storeys or more (13), on another строение dated from 1957 (2), or an annex record on a mall of 5,000 m² (3). Now: Obvodny 169 с1 2025 contemporary, Ligovsky 242 с1 2025 contemporary, Barochnaya 12 2010 contemporary, Sennaya contemporary (estimate). Buildings of 9 storeys or more with a pre-1917 style: 3 (was 11) |
| 5 | **Style word from Wikidata overrides the year.** P149 "Renaissance Revival", "modern" and similar are mapped without looking at the date | `66233044` Wawelberg bank, Nevsky 7–9 (1911–1912) and `-1268114` Mertens house, Nevsky 21 (1911–1912): Art Nouveau → neoclassical revival. `-448437` B. Morskaya 15 (1912–1914): eclectic → neoclassical revival. `-1051888` Hotel Europe: 1914 Art Nouveau → eclectic front of 1873–1875. `-1453595` M. Konyushennaya 3, Lidval, 1904–1905: eclectic → Art Nouveau | for 1905–1917 map revival words to `neoclassical_revival`; when the heritage record has several phases do not fit the year to the style | `vwe_style.style_from_wd`: neo-Renaissance, neo-Baroque, neo-Rococo give `neoclassical_revival` in 1905-1917; a Wikidata style word fits the year only when the record has at most one phase, and on a sure phase of a several-phase record a word that fits no phase is ignored. Now: Wawelberg, Mertens, B. Morskaya 15 `neoclassical_revival`; Hotel Europe 1875 eclectic (also by rule, and in the landmark table). `-1453595` is **not** Lidval's house: it is the Petrischule (OSM name and `wikidata` Q2388897); it carried the record of the Swedish church at Малая Конюшенная 1-3 through its OSM address, and now carries its own record (1760-1762 ... 1913-1915, Collins). Lidval's house of 1904-1905 is `102273582` (Малая Конюшенная 1-3 литВ): 1905 `art_nouveau`, before and after |
| 6 | **Century-precision dates become a style.** OSM "C18" → 1750 → baroque | `-1405159` Bobrinsky Palace: 1750 baroque → 1792–1796, classicism (Rusca) | keep such a year for "before 1917" only, never for a style | `parse_osm_date` returns no year for `C18`, `early C19` ...; `osm_date_constraint` turns them into a range that only sets "before 1917". Now: Bobrinsky Palace 1796 classicism (register phase 1792-1796, Rusca) |
| 7 | **The 1898–1917 random draw on famous houses** | `-1574790` Tavricheskaya 35, the "Tower" of Vyacheslav Ivanov (1903–1905): neoclassical revival by a draw of p = 0.06 → Art Nouveau | acceptable for anonymous houses; add named ones to the landmark table | landmark table: the Tower (`art_nouveau`), Nevsky 44 (`neoclassical_revival`), Hotel Europe (1875, `eclectic`, Fontana), Hotel Moskva (`soviet_modernism`); also the Armenian church and the Narva Gate (colours, below). Lidval's house `102273582` needed no entry. Nevsky 44 and the Tower are the two 5.4 examples the rules alone still get wrong |
| 8 | **Estimator gives historic styles to large modern buildings** | `233091647` and `-10358434` Hotel Moskva (1970s): classicism, Stalinist. `38578114` Vladimirsky 23, 8 floors, 2000s: Stalinist. `74173201` Pik shopping centre (2004): eclectic. `271498451` Stachek Sq. 7: constructivism | hotels, malls and offices with a large footprint and many floors: `soviet_modernism` or `contemporary`, not the neighbours' style | `build.py`, `Estimator.modern_kind`: an undocumented building (no `wikidata`, `heritage`, `start_date` ... tag) of type commercial, retail, office, hotel, mall or untyped that is a mall of 1,500 m² or more, a hotel of 1,500 m² and 6 storeys or more, or an office or commercial building of 8 storeys or more gets `contemporary` (malls) or the better of `soviet_modernism` and `contemporary` by the neighbour vote (73 buildings). Now: Hotel Moskva `soviet_modernism` (landmark table), Vladimirsky 23, Pik, Stachek Sq. 7 `contemporary` |
| 9 | **`architect` holds people who are not architects, and names in oblique cases** | restorers, sculptors and craftsmen: Kikin Hall «И. Н. Бенуа», B. Morskaya 35 «П. К. Ваулин», Wawelberg «Л. А. Дитрих; В. В. Козлов». Cases: «А. Д. Захарова» × 8, «Э. И. Фольратом» × 4, «М. С. Лялевича», «С. И. Минашем; Н. С. Островским». Three name formats in one field (6,208 «И. О. Фамилия», 122 full names, 16 «Фамилия И.О.») | drop roles marked ск., инж., реставратор; normalise to the nominative and to one format | new module `vwe_people.py`: roles from the prose (architects: арх., гражд. инж., инж.-арх., арх.-худ., техник; not: ск., инж., воен. инж., худ., реставратор, мастер ...), names after им./имени skipped, oblique cases undone from the nominative forms seen elsewhere in the lists, OSM tags and Wikidata labels converted to «И. О. Фамилия»; the architect of the chosen phase first. Now: Kikin Hall, B. Morskaya 35 and Wawelberg without the non-architects; no «Захарова», «Фольратом», «Лялевича», «Минашем» left; 5,970 names in 3,914 buildings, all «И. О. Фамилия» except two Latin-script values (Tchoban Voss Architekten, Auguste Montferrand) |

Also seen in `tools/enrich/cities/spb_landmarks.json`: Kazan Cathedral `#a39a8a` and St Isaac's
`#8f8a86` differ from the dossier colours in `landmarks.md` (`#A69C88`, `#9A9C98`); Petrikirche is classed
`classicism` although the dossier calls it neo-Romanesque. Fixed 2026-12-15: Kazan `#a69c88`, St Isaac's
`#9a9c98`, Petrikirche `eclectic` (the class of the Romanesque revival) with the dossier wall `#e6ddbe`.

Before and after for every example key (`yr` `yrSrc` / `ar` `arSrc`; measured on the two `enrich.json` files):

| # | key | before | after | architect before | architect after |
|---|---|---|---|---|---|
| 1 | `-7034614` Nevsky 30 | 1759 wikidata / baroque year | 1831 heritage~ / classicism year | Ф.-Б. Растрелли; П. П. Жако; Л. Н. Бенуа | П. П. Жако; Ф.-Б. Растрелли; Л. Н. Бенуа |
| 1 | `-2873195` Nevsky 44 | 1778 wikidata / classicism year | 1910 heritage / neoclassical_revival source | Н. П. Гребёнка; Б. И. Гиршович; М. С. Лялевича | Б. И. Гиршович; М. С. Лялевич; Н. П. Гребёнка |
| 1 | `-1404110` English Emb. 28 | 1717 heritage~ / petrine_baroque year | 1890 heritage~ / eclectic year | Александр Фёдорович Красовский | А. Ф. Красовский |
| 1 | `-1436618` Moika 12 | 1739 heritage~ / petrine_baroque year | 1779 heritage~ / classicism year | М. П. Гвоздецкий |  |
| 1 | `102157005` Nevsky 18 | 1738 osm / classicism source | 1816 heritage / classicism source | В. П. Стасов; О. И. Минервин | В. П. Стасов |
| 2 | `-1083410` Conservatory | 1783 heritage~ / classicism year | 1896 heritage~ / eclectic year | А. Ринальди; Ж.-Ф. Тома; А. К. Кавос | В. В. Николя; А. Ринальди; Ж.-Ф. Тома де Томон |
| 3 | `66519293` Vorontsov Palace | 1807 heritage~ / classicism year | 1757 heritage~ / baroque source | А. К. Кавос | Ф.-Б. Растрелли; Д. Кваренги; А. Е. Штауберт |
| 3 | `-17331204` Fontanka 57 | 1862 heritage / eclectic year | 1834 heritage / classicism source | Карл Иванович Росси | К. И. Росси |
| 4 | `1411200578` Obvodny 169 с1 | 1916 heritage / neoclassical_revival source | 2025 gkh / contemporary year | В. П. Стасов |  |
| 4 | `1270738944` Ligovsky 242 с1 | 1904 heritage / art_nouveau source | 2025 osm / contemporary year | С. А. Бржозовский; С. И. Минашем; Н. С. Островским |  |
| 4 | `-17139227` Barochnaya 12 | 1915 heritage / neoclassical_revival year | 2010 gkh / contemporary year | А. А. Ламагин |  |
| 4 | `72890361` Sennaya centre | 1883 heritage / eclectic year | -  / contemporary estimate | Г. И. Карпов |  |
| 5 | `66233044` Wawelberg | 1912 heritage / art_nouveau source | 1912 heritage / neoclassical_revival source | М. М. Перетяткович; Л. А. Дитрих; В. В. Козлов | М. М. Перетяткович |
| 5 | `-1268114` Mertens | 1912 heritage / art_nouveau source | 1912 heritage / neoclassical_revival source | Мариан Станиславович Лялевич | М. С. Лялевич |
| 5 | `-448437` B. Morskaya 15 | 1914 heritage / eclectic source | 1914 heritage / neoclassical_revival source | М. М. Перетяткович; Л. А. Дитрих; В. В. Козлов | М. М. Перетяткович |
| 5 | `-1051888` Hotel Europe | 1914 heritage / art_nouveau source | 1875 landmark / eclectic source | П. И. Габерцетель; А. И. Постников; К. И. Росси | Л. Ф. Фонтана |
| 5 | `-1453595` Petrischule (5.4: "Lidval") | 1905 heritage / eclectic source | 1915 heritage~ / art_nouveau year | К. К. Андерсон; Ф. И. Лидваль | В. Э. Коллинс; Г.-Х. Гофман; Д. Феррари |
| 5 | `102273582` Lidval, M. Konyushennaya 1-3 литВ | 1905 heritage / art_nouveau source | 1905 heritage / art_nouveau source | Ф. И. Лидваль | Ф. И. Лидваль |
| 6 | `-1405159` Bobrinsky Palace | 1750 osm~ / baroque year | 1796 heritage~ / classicism year | Л. Руска; А. А. Михайлов | Л. Руска; А. А. Михайлов 2-й |
| 7 | `-1574790` Tower | 1905 heritage / neoclassical_revival year | 1905 heritage / art_nouveau source | М. Н. Кондратьев | М. Н. Кондратьев |
| 8 | `233091647` Hotel Moskva | -  / classicism estimate | -  / soviet_modernism source |  |  |
| 8 | `-10358434` Hotel Moskva | -  / stalinist estimate | -  / soviet_modernism source |  |  |
| 8 | `38578114` Vladimirsky 23 | -  / stalinist estimate | -  / contemporary estimate |  |  |
| 8 | `74173201` Pik | -  / eclectic estimate | -  / contemporary estimate |  |  |
| 8 | `271498451` Stachek Sq. 7 | -  / constructivism estimate | -  / contemporary estimate |  |  |

Over the whole file (measured): `ar` changed on 941 buildings, `yr` on 784 (90 lost a year, 40 gained one),
`architect` on 1,248 (mostly the format), `c` on 12. The shares of the styles moved by at most 0.6 points:
classicism 1,735 → 1,580 (6.9 % → 6.3 %), eclectic 8,115 → 8,254 (32.2 % → 32.8 %), neoclassical revival 580 →
613, baroque 51 → 43, petrine baroque 70 → 67, industrial 2,886 → 2,868, contemporary 1,054 → 1,064; the rest within
± 7. The largest flows are classicism → eclectic (279: mostly houses whose later rebuild the `author` field dates,
and their estimated neighbours) and eclectic → classicism (150). The leave-one-out check of the estimator did not get
worse: style 58.7 % → 58.9 %, era 86.9 % → 87.0 % (on 9,685 instead of 9,738 known buildings).

**Correction to row 3.** `66519293` is not the Vorontsov Palace: it is the L-shaped services along улица Ломоносова
(the register's «Службы (три корпуса)», нач. XIX в., 1831-1834, А. К. Кавос, whose point lies inside it). The palace
is `-1809856` (Садовая 26 литД, with the Maltese chapel at its back; the register's «Дворец» point lies inside it). The
ensemble rule of fault 3 gave the palace record to the services and the chapel record (1800, Quarenghi) to the
palace. Both footprints are now in the landmark table: the palace 1757 `baroque` Rastrelli, the services 1834
`classicism` Cavos.

#### Second check (2026-12-15)

A second independent reader checked 145 buildings after the fixes above: the 25 keys of the table above (24 right),
the 1,205 distinct architect names (no oblique form left), and about 120 buildings across all eras, districts and
styles. 10 of those 120 buildings (12 footprints, about 8 %) were wrong, against 19 of 76 in the first check; the
Petrischule `-1453595` stays open (1915 `art_nouveau` from Collins's phase of 1913-1915, which may only have added a
storey; not settled). Fixed the same day, in the rules where
the fault is systematic and in the landmark table otherwise (tests: `test_faults.py`, `test_check2_*`):

| key | the file said | truth | fix | now |
|---|---|---|---|---|
| `-349265` Assignation Bank | 1904 `heritage~` `neoclassical_revival` | Quarenghi 1783-1790, classicism; Bertels added a storey | rule: a first phase confirmed by an exact year and a style word (5.3) | 1790 `heritage` `classicism` |
| `-19826133` South warehouse of the Exchange | 1915 `heritage~` `neoclassical_revival` | Luchini 1826-1832, classicism | the same rule | 1832 `heritage` `classicism` |
| `-1426086` Rumyantsev mansion | 1886 `heritage~` `eclectic` | Glinka's front of 1824-1827, classicism | landmark table | 1827 `classicism` |
| `115428587` Gostiny Dvor, outer segment | 1757 `heritage` `baroque` (Rastrelli's unbuilt project) | Vallin de la Mothe 1761-1785 | landmark table (Gostiny Dvor entry) | 1785 `classicism` |
| `79639194` Academy printing house | 1727 `wikidata` `petrine_baroque` | Porto 1808-1810 | rule: a year a generation before every phase ranks after the register (5.2) | 1810 `heritage` `classicism` |
| `30352025` Tuchkov Buyan | 1726 `wikidata` | Rinaldi 1763-1772 | rule: the inception inside a register phase (5.2) | 1763 `wikidata` `classicism` |
| `-6702553` Sea Terminal | 1982 `contemporary` (OSM `postmodern`) | 1977-1982, late Soviet modernism | rule: `postmodern` before 1991 is `soviet_modernism` (6) | 1982 `soviet_modernism` |
| `222751438` Alexandrinsky New Stage | estimate `classicism` | 2010-2013, Yavein | landmark table (Wikidata has only the opening date, which the cache does not hold) | 2013 `contemporary` |
| `100016301`, `102048766` General Staff arches | estimate `utility` | Rossi 1819-1829 | landmark table | 1829 `classicism` |
| `99677590` Anglican church | ~1730 `osm~` | Quarenghi's rebuild of 1814-1815 | landmark table | 1815 `classicism` |
| `-9907863` Sampsonievsky Cathedral | architect Aplaksin; Lanceray (of 1909) | no generally named architect | rule: an architect the record dates to a later phase is dropped when the front names nobody; table `"architect": ""` | no architect |

Patterns the check measured without verifying single houses, both fixed by rule: the filler years 1756 and 1777 of
the housing register (11 houses `baroque`, 12 `classicism`; 1806 was reviewed and added too, 9 houses; 5.3), and
«сер. XVIII в.» becoming 1750 `baroque` on 8 houses, some of five storeys, because a one-year rebuild after a century
phrase counted as a minor alteration (rule 6 of 5.3). No house has a `heritage~` year of 1750 or a housing-register
year of 1756, 1777 or 1806 now.

**Wrong after the fix: 0 of the 10** (12 footprints) on the keys checked. Doubtful, not counted: the pass office
`635547761` (53 m², it shares the bank's record and stays 1904 `neoclassical_revival`), the Botanical Garden
greenhouses `-1920691` (now 1954 `stalinist` from the joined record «Ботанический музей», 1950-е гг., probably the
record of another building; was 1823 from Wikidata) and the Pavlovsky Institute `57383938` (now the register's 1849
`eclectic`; was Wikidata 1807).

Over the whole file, against the file of the first fixes: `ar` changed on 271 buildings (147 of them sourced, the
rest estimates that follow their neighbours), `yr` on 187 (33 lost a year, 3 gained one), `architect` on 71. Styles:
classicism 1,580 → 1,443, eclectic 8,254 → 8,424, petrine baroque 67 → 44, baroque 43 → 22, the others within ± 10.
Most of the flow (classicism → eclectic 150, Petrine Baroque → eclectic 19, Baroque → eclectic 16) comes from rule 6:
houses whose register gives the first building only a century or a decade ("кон. XVIII в., 1877 г., арх. Ф.Л.
Миллер") now take the dated rebuild by the named architect, as rule 9 intends. Leave-one-out: style 58.9 % → 59.6 %,
era 87.0 % → 86.9 % (9,654 known buildings).

## 6. The style

Order of evidence, first hit wins. The value of `arSrc` is in brackets.

1. Landmark table (`source`).
2. OSM `building:architecture` (`tag`). 776 buildings have the tag; the value table is `OSM_ARCH` in
   `vwe_style.py` (47 spellings). Ambiguous words are settled by the year: `neoclassicism` means classicism before
   1880, the revival up to 1925, Stalinist after; with no year, five storeys or more mean the revival. `modern`
   means Art Nouveau before 1918. `baroque` at or before 1740 means Petrine Baroque. `postmodern` before 1991
   means late Soviet modernism (the Sea Terminal of 1977-1982; second check of 5.4).
3. A style named by a register (`source`): the heritage list marks three styles (`модерн` 611 buildings,
   `конструктивизм` 116, `совмод` 8, measured); Wikidata P149 is mapped through `WD_STYLE` (49 items; "baroque" with
   a year from 1771 to 1840 is read as classicism, after 1840 as eclectic). Revival words (neo-Renaissance,
   neo-Baroque, neo-Rococo, (neo)classicism) mean `neoclassical_revival` for a year of 1905-1917 and win over
   "модерн" given to the same building, `eclectic` before 1905, `stalinist` from 1932 (fault 5 of 5.4). When the
   year is a phase chosen with certainty from a register with several phases, a Wikidata word that fits none of
   the year ± 10 is dropped: it describes another phase (Hotel Europe: "модерн" of 1908-1914 on Fontana's front of
   1873-1875).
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

For 15,300 buildings no register and no tag says anything. `build.py` decides in this order.

Rules that need no neighbour (6,185 buildings; the rules are own estimates, the counts measured):

| condition | style | buildings |
|---|---|---:|
| `building=` garage, garages, shed, kiosk, service, roof, guardhouse, toilets, carport, greenhouse, container ... (32 values, `UTILITY_TYPES`), or an untyped building with a `power` tag | `utility` | 3,941 with the next row |
| `building=` industrial, warehouse, factory, manufacture, depot, hangar ... (12 values, `INDUSTRIAL_TYPES`) | `industrial`; `brick_style` if a register says pre-1917 | |
| untyped, footprint under 30 m², no address, no name | `utility` | 781 |
| untyped on `landuse=garages` | `utility` | 20 |
| `building=construction` | `contemporary` | 65 |
| no sourced building within 250 m | by storeys and type alone; `industrial` on works land | 1,280 |
| church, chapel, mosque ... with no date | era fixed to pre-1917; `classicism` or `eclectic` | 21 |
| museum ships (landmark table) | `industrial` | 4 |
| large modern building with no documenting tag (`wikidata`, `heritage`, `start_date`, `architect` ...) and no sign of pre-1917: a shopping centre of 1,500 m² or more | `contemporary` | 14 |
| the same: a hotel of 1,500 m² and 6 storeys or more, or an office or commercial building of 8 storeys or more | the better of `soviet_modernism` and `contemporary` in the neighbour vote | 9 + 50 |

Neighbour vote (9,115 buildings). Every building whose style is sourced votes for buildings within 250 m:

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

How good it is (measured, leave-one-out: each of the 9,654 buildings with a sourced style is estimated as if it had
none; 2026-12-14, before 5.4: 9,738 buildings, 58.7 %, 86.9 %, 43.2 %; after the first fixes: 9,685, 58.9 %, 87.0 %,
43.5 %):

| | value |
|---|---:|
| same style class | 59.6 % |
| same era | 86.9 % |
| baseline, always `eclectic` | 44.4 % |

Where it fails (rows: sourced style, columns: estimate; the main cells only):

| sourced | eclectic | classicism | art_nouveau | neoclassical_revival | brick_style | own class correct |
|---|---:|---:|---:|---:|---:|---:|
| eclectic (4,286) | 3,317 | 224 | 410 | 92 | 127 | 77 % |
| art_nouveau (1,354) | 709 | 29 | 446 | 57 | 43 | 33 % |
| classicism (757) | 406 | 261 | 20 | 9 | 39 | 34 % |
| neoclassical_revival (391) | 199 | 13 | 93 | 37 | 16 | 9 % |
| brick_style (361) | 65 | 9 | 11 | 6 | 245 | 68 % |
| stalinist (619) | 146 | 8 | 54 | 14 | 8 | 52 % |
| khrushchev (713) | 64 | 2 | 34 | 6 | 10 | 73 % |
| contemporary (641) | 110 | 9 | 63 | 10 | 7 | 59 % |

Read it this way: an estimated building is in the right era six times out of seven; which of the pre-1917 styles it
gets is right for the district as a mix and often wrong for the individual house. Treat `arSrc: "estimate"` as
"plausible for this street", not as a fact about the house.

## 8. The landmark table

`tools/enrich/cities/spb_landmarks.json`: 94 entries, 107 footprints (measured; was 80 and 89, then 86 and 98, then 91 and 104). It overrides everything for the
buildings a visitor recognises: year of the present front, style, architect and a wall colour.

- Year, style, architect: textbook facts **written from memory by the author, not fetched**. They repair register
  errors found by hand, for example: Alexandrinsky Theatre (Wikidata 1756, built 1828-1832), New Hermitage (joined
  to the Old Hermitage record, built 1842-1851), City Duma (1752, the present building 1847-1852), Kunstkamera
  (1887), Philharmonia (1921), Cossack Cathedral of the Exaltation (1749, built 1848-1851), Finland Station (1870,
  the present building 1960), Yubileyny Sports Palace (estimated as classicism).
- Colours (`c`, 68 buildings; `rc`, 1): the wall colour of `landmarks.md` where the dossier gives one (many of
  those are marked [E] there), otherwise **own estimate from memory of the present paint scheme, not measured.**
  Good enough to tell the pale green Winter Palace from the yellow Admiralty; not good enough to match a
  photograph. OSM tags the Winter Palace `building:colour=aquamarine`, which as a CSS keyword is `#7fffd4`, a neon
  green; the table's `#9cc4b4` is closer.
- Changes of 2026-12-15 (fact check of 5.4 and a colour check of the ensembles):
  - added: the Tower (Tavricheskaya 35, `art_nouveau`), the Rossiya insurance house (Nevsky 44,
    `neoclassical_revival`), Grand Hotel Europe (1875, `eclectic`, Fontana), Hotel Moskva (two footprints,
    `soviet_modernism`), the Armenian church (Nevsky 40-42, 1780, Felten, `#a8c8de`), the Narva Gate (1834, Stasov,
    `#3e5a4e`), the two arches of the General Staff over Bolshaya Morskaya (`#e8d08c`);
  - removed: "Петришуле" on `60146989`: that footprint is the church house at Nevsky 24 (OSM `wikidata` is a café);
    the Petrischule itself is `-1453595` and is dated by its register record;
  - the General Staff entry now names only its three footprints on the square (`-1453436`, `309796655`,
    `-1453435`); the east wing `-1453435` (Дворцовая пл. 10) had no colour and came out green (`#b2c6b2`, the
    classicism palette's green, drawn by id); it now has the yellow `#e8d08c`, as have the two arches, which had come
    out brick red and grey as `utility`;
  - colours set from the dossier: Old Hermitage `#e5d9b8` (was a palette blue), New Hermitage `#d9c9a0` (was a
    palette pink), Hermitage Theatre `#b9d0b5` (was a palette yellow), Vitebsky station `#d9cdb4`, Kazan Cathedral
    `#a69c88`, St Isaac's `#9a9c98`, Petrikirche `#e6ddbe` (and `eclectic`);
  - architect names in one format («Ф.-Б. Растрелли», «Ж.-Ф. Тома де Томон», «Б. де Симон», «П. П. Жако»,
    «В. Ф. Бренна»).
- Changes of the second check of 5.4: added the Vorontsov Palace `-1809856` (1757, `baroque`, Rastrelli) and its
  services `66519293` (1834, `classicism`, Cavos), the Rumyantsev mansion (1827, Glinka), the Anglican church (1815,
  Quarenghi), the Alexandrinsky New Stage (2013, `contemporary`, Н. И. Явейн), the outer segment `115428587` to the
  Gostiny Dvor entry, year, style and architect to the General Staff arches; the Sampsonievsky Cathedral has
  `"architect": ""` (nobody known; the names of other phases and of Wikidata are dropped).
- Colours of 2026-12-21, each from a cited source (the entry's `comment` says the same; fetched 2026-12-21):
  - Conservatory (Театральная пл. 3, `-1083410`): `#e4d7b8`, light beige. The restoration of 2014-2024 gave the
    front back the colour it had from the reopening in the 1960s: «Стены консерватории приобрели светло-бежевый
    цвет, в который здание было окрашено с момента открытия в 1960-х после капремонта» (RBC Realty, 2024-04-10, «Как
    будет выглядеть консерватория в Петербурге после реставрации»); «фасадам вернули исторический цвет … немного
    более светлый, чем привыкли петербуржцы» (Rossiyskaya Gazeta, 2023-10-29, rg.ru/2023/10/29/reg-szfo/
    podkova-rubinshtejna.html). The hex is an own pick of a light beige, not measured.
  - Azov-Don bank (Б. Морская 3-5, `-20271182`, Lidval, 1907-1913): `#bcb9b1`, light grey granite: «Фасады
    облицованы светло-серым гранитом» (ru.wikipedia, «Здание Азовско-Донского коммерческого банка
    (Санкт-Петербург)»). Before: a palette dark red.
  - Malo-Mikhailovsky Palace (Адмиралтейская наб. 8, `33112677`, Messmacher, 1885-1891): `#ab968b`, the mean of grey
    and dark pink sandstone: «Фасад облицован серым и темно-розовым песчаником» (ru.wikipedia, «Дворец Михаила
    Михайловича»). Before: a palette grey-green.
- Still without a colour, because no source was found that states one (searched 2026-12-21; they keep the palette
  guess of their style class, which may be wrong): Nevsky 13 `-419768` (the Chaplin house; ru.wikipedia gives no
  colour), Nevsky 11 `-7087430`, Nevsky 3 `-1027336`, the Capella `100616697` and `100613660`, Moika 22 `-1437572`,
  Galernaya 4 `-1403913`, Galernaya 5 `-1374231`, Dvortsovaya nab. 38 litБ `567780996`. In all (measured 2026-12-15), 139 footprints over 150 m² around Palace Square, the
  Admiralty, Senate Square and the first blocks of Nevsky have no colour tag and no `c`; most are ordinary houses
  whose palette guess is plausible.
- The cell ranges of the Smolny convent (since 2026-12-21). In this OSM extract the convent ring and the Smolny
  Institute are one outline, `-2133719` «Смольный институт» (30,618 m², measured), so a colour in this table would
  repaint the Institute too. `cities/spb/volumes.json` now splits the outline (docs/data-format.md, "Volume
  overrides", `split`) where the landmark model `smolny-institute.js` cuts it: the Institute keeps 13,058 m² and
  its table entry; the convent ranges become «Корпуса Смольного монастыря», 17,561 m², `#86b6dc` and white, 1769,
  `baroque`, «Ф.-Б. Растрелли», two storeys and 15 m (the storeys and the height are the model's estimate).
  Colour: Saint Petersburg State University, which holds the ranges (Смольный-2), calls them blue and white:
  «…события, оставившие свой след в бело-голубых стенах» (creative.spbu.ru/smolny-history, «Смольный. Столетия в
  сердце Петербурга», read 2026-12-21). It gives no shade, so the hex is the cathedral's blue of the landmark dossier
  (`landmarks.md`, Smolny; the model draws the same `#86B6DC`). ru.wikipedia «Смольный монастырь» has no colour words
  for the ranges; it dates them: the convent was built by 1769. Tourist pages that say «бело-голубая гамма» of the
  ranges were not taken as a source. The card «Угловые церкви Смольного монастыря» now links to these ranges (where the landmark models
  are not drawn; the models replace both pieces, and the card then comes from its point).
- Tag colours (since 2026-12-21). `building:colour` and `building:part` colours from OSM are no longer passed
  through as CSS colours: `tools/vw/colors.py` `wall_paint` maps them onto the facade palette of `architecture.md`
  §5.2. A colour keyword (`yellow`, `red`, `grey`, `aqua`, also the non-CSS `rose` and `cream`) becomes the paint of
  its family (`yellow` → Y3 `#e0bf72`, `red` → R4 `#a9503f`, `aqua` → B3 `#8db7d6`, `grey` → `#a7abac`, ...); a hex
  value that is a pure screen colour (saturation ≥ 0.85) becomes the family paint of its hue; any other hex keeps its
  hue and is clamped to the plaster range (saturation ≤ 0.55, value 0.35-0.92). Gilding (`gold`, `goldenrod` or a
  gilt hex) is kept on parts, where it is a dome or a spire. Roof colours are not touched; a landmark-table `c`
  still wins over the tag. Counted by the bake of 2026-12-21: 490 building footprints carry a tag colour, 269 of
  them are changed; 958 part footprints carry one, 638 changed. Against the bake of 2026-12-15 the baked chunks
  differ in the wall colour of 260 buildings (by id: 257 tag colours, the three table colours above) and of 713
  parts; the most common changes are `#808080` → `#a7abac` (50 buildings), `#ff0000` → `#a9503f` (15),
  `#ffff00` → `#e0bf72` (14), `#ffffff` → `#efece2` (369 parts). The runtime (`src/world/palette.js` `tagPaint`)
  still mutes tag colours on its own; it now gets colours that are already in range.
- `top` (height of the spire or cross: Peter and Paul 122.5 m, St Isaac's 101.5 m, Smolny 93.7 m, Savior on Blood
  81 m, Trinity 80 m, Admiralty 72.5 m, Kazan 71.5 m; from memory, the 81 m and 80 m agree with the OSM `height`
  tags) is kept in the table for reference and **not** written to `h`, because `h` raises the whole footprint.
- Four museum ships and submarines that OSM maps as buildings (ids -3272566 cruiser Aurora, -3283438 icebreaker
  Krasin, -14595064 and 133084707 submarines) are set to `industrial`. The pipeline may prefer to skip them.

## 9. Distributions (measured)

Styles, with the origin of each:

| `ar` | buildings | share | tag | source | year | estimate |
|---|---:|---:|---:|---:|---:|---:|
| petrine_baroque | 44 | 0.2 % | 0 | 13 | 31 | 0 |
| baroque | 22 | 0.1 % | 1 | 10 | 11 | 0 |
| classicism | 1,443 | 5.7 % | 26 | 172 | 591 | 654 |
| eclectic | 8,424 | 33.4 % | 52 | 74 | 4,203 | 4,095 |
| brick_style | 1,683 | 6.7 % | 38 | 24 | 371 | 1,250 |
| art_nouveau | 2,166 | 8.6 % | 109 | 578 | 683 | 796 |
| neoclassical_revival | 610 | 2.4 % | 32 | 45 | 320 | 213 |
| constructivism | 543 | 2.2 % | 95 | 76 | 82 | 290 |
| stalinist | 934 | 3.7 % | 407 | 10 | 210 | 307 |
| khrushchev | 802 | 3.2 % | 25 | 1 | 687 | 89 |
| soviet_modernism | 472 | 1.9 % | 13 | 35 | 195 | 229 |
| contemporary | 1,064 | 4.2 % | 4 | 2 | 654 | 404 |
| industrial | 2,868 | 11.4 % | 0 | 0 | 12 | 2,856 |
| utility | 4,117 | 16.3 % | 0 | 0 | 0 | 4,117 |

Change against the run of 2026-12-14 (before the fixes of 5.4): classicism −292 (6.9 % → 5.7 %), eclectic +309
(32.2 % → 33.4 %), neoclassical revival +30, petrine baroque −26, baroque −29, industrial −18, contemporary +10, the
others within ± 7. Of these, the second check moved classicism −137, eclectic +170, petrine baroque −23 and baroque
−21 (5.4).

![One map per style class](enrich-spb-styles.png)

Sourced years by decade (9,647 buildings):

| decade | buildings | decade | buildings | decade | buildings |
|---|---:|---|---:|---|---:|
| 1700s | 0 | 1810s | 79 | 1920s | 58 |
| 1710s | 4 | 1820s | 149 | 1930s | 269 |
| 1720s | 23 | 1830s | 265 | 1940s | 63 |
| 1730s | 12 | 1840s | 333 | 1950s | 477 |
| 1740s | 12 | 1850s | 392 | 1960s | 538 |
| 1750s | 9 | 1860s | 468 | 1970s | 153 |
| 1760s | 12 | 1870s | 798 | 1980s | 77 |
| 1770s | 13 | 1880s | 668 | 1990s | 54 |
| 1780s | 47 | 1890s | 975 | 2000s | 219 |
| 1790s | 73 | 1900s | 1,789 | 2010s | 240 |
| 1800s | 76 | 1910s | 1,150 | 2020s | 152 |

Origin of the years: housing register 4,749; heritage list 2,943 exact and 1,080 approximate; Wikidata 331 and 30;
OSM 424 and 0; landmark table 90 (2026-12-14: 4,850; 2,734 and 975; 590 and 34; 460 and 5; 79; after the first fixes:
4,781; 2,926 and 1,098; 334 and 30; 425 and 1; 82). Wikidata lost most:
250 of its 590 years gave way to a heritage phase (a dated rebuild, or the phase that the Wikidata year falls into),
10 were dropped (items of an institution or not classed as a building, and one pre-1840 year at five storeys).

Six in ten dated buildings are from 1860 to 1919, and three in ten from the two decades 1900-1919. That is the
city the user walks through: eclectic and Art Nouveau apartment houses, with classicism concentrated between the
Neva and the Fontanka and on the eastern end of Vasilyevsky Island (see the `classicism` panel above).

## 10. Known weaknesses

1. **61 % of buildings are estimated** (44 % of the footprint area). Where the answer is known the estimator picks
   the right class 60 % of the time; Art Nouveau is under-estimated (33 % found) and the neoclassical revival nearly
   lost (9 %), both absorbed by `eclectic`; classicism is found in 34 %.
2. **The housing register covers apartment buildings only** and dates them by first construction. Where the
   heritage list dates a rebuild, the rebuild now wins (5.2), and at five storeys or more a pre-1840 register year
   is dropped; but a house of 1830 refaced in 1905 that is not listed is still `classicism` here. Likely effect (own
   estimate, not measured): the centre looks somewhat older and plainer than it is.
3. **Filler years** other than the eight removed may exist. A spike in a single year of the decade table is the
   sign to look for.
4. **1,080 `heritage~` years are approximate**: a span of up to 25 years, or a choice between construction phases
   (on the 90 hand-dated landmarks the rules alone get 46 years within 5 years, 5.3). A phase that only adds a
   storey ("надстройка") is not told from a refacing: the Petrischule (`-1453595`, five storeys) takes Collins's
   1913-1915 phase and an Art Nouveau draw, though its front is probably of the 1870s.
5. **The 1898-1917 draw is random per building.** Singer-class landmarks are fixed by the table; an ordinary Art
   Nouveau house without a "модерн" mark in the heritage list gets Art Nouveau only with the table's probability.
6. **No dated neighbour within 250 m** (1,280 buildings, mostly works land in the south-east and north-east):
   the style falls back to type and storeys, and for untyped buildings outside mapped industrial land that means
   `eclectic`. The green patches in the `eclectic` panel of the style map show them.
7. **Colours are missing.** 68 landmark colours (the dossier's where it has one, three from a cited source, else
   from memory), nothing else. OSM has `building:colour` on 464 buildings; the pipeline maps those onto the facade
   palette (section 8, "Tag colours"). A colour per style and street still has to come from the facade
   generator, and its guess can be wrong for a known building (section 8 lists the ones seen around Palace Square).
8. **Storeys and heights are not improved.** `building:levels` is missing on 41 % of buildings; no reachable open
   source fills it (the city's technical passports would, and were unreachable).
9. **`building:part` is not covered**: styles are per building outline.
10. **Ids are tied to this OSM extract.** After a new download some ways are split or replaced; re-run the chain
    (seconds from a warm cache) instead of keeping the old file.
11. **`architect` is normalised by rule, not by a list of people** (`vwe_people.py`): an oblique form whose
    nominative never occurs in the lists is guessed from its ending, which can be wrong for a foreign or a female
    surname, and the order "chosen phase first" can put a later architect
    before the original one (the Rosenstein house: Rosenstein, then Belogrud). Two Latin-script names from OSM stay
    as written.
12. **A register style can be disputable.** Wikidata gives both a revival word and "модерн" for the Mertens house
    (Nevsky 21, 1911-1912); the revival word now wins for 1905-1917 (5.4, fault 5). Where Wikidata gives "модерн"
    alone, it stays.
13. **The landmark table is one person's memory.** It was not checked against a source.
14. **Some OSM "buildings" are not houses.** The curtain walls and ravelins of the Peter and Paul Fortress are
    building outlines (ids -227969, -2594679, -2594690; `petrine_baroque` from their sourced years), and four
    museum ships are too (section 8). A facade generator should not put windows on them.

## 11. Rebuild

Commands, cache layout and how to add a city: `tools/enrich/README.md`. From a warm cache the whole chain runs in
under a minute, makes no request and writes a byte-identical `enrich.json` (checked: same SHA-1 on repeated runs).
