# tools/enrich: real facts for every building

Builds `cities/<id>/enrich.json`: year, style class, name and architect per OSM building, from open registers,
with an estimate where no register knows the building. What the values mean, how good they are and which licences
apply: `docs/style/sources.md`.

## Run

From the repository root. `-I` is required: the OSM extract and every downloaded file are untrusted input.

```sh
.venv/bin/python -I tools/enrich/osm_extract.py      cities/spb   # 16 s  buildings, streets, land use from the .pbf
.venv/bin/python -I tools/enrich/fetch_gisgkh.py     cities/spb   #  7 s  housing register (first run: 584 MB download)
.venv/bin/python -I tools/enrich/fetch_wikivoyage.py cities/spb   #  2 s  heritage lists (first run: 17 requests, ~1 min)
.venv/bin/python -I tools/enrich/fetch_wikidata.py   cities/spb   #  1 s  Wikidata (first run: 34 SPARQL requests, ~2 min)
.venv/bin/python -I tools/enrich/join.py             cities/spb   #  3 s  registers -> buildings
.venv/bin/python -I tools/enrich/build.py            cities/spb   #  6 s  writes cities/spb/enrich.json
.venv/bin/python -I tools/enrich/report.py           cities/spb   #  8 s  maps into docs/style/, tables into the cache
.venv/bin/python -I -m pytest tools/enrich -q -p no:cacheprovider #       42 tests: addresses, datings, names, the faults of sources.md 5.4
```

Times are from a warm cache. The order matters only left to right: `fetch_wikidata.py` reads the Wikidata ids found
by `osm_extract.py` and `fetch_wikivoyage.py`. A fetch stage that cannot reach its host reports it and stops; the
later stages work with whatever registers are in the cache (checked with none: styles then come from OSM tags
and the estimator alone).

The result is deterministic: the same cache gives a byte-identical `enrich.json`.

## Stages and files

| stage | reads | writes (under `.cache/enrich/<id>/` unless noted) |
|---|---|---|
| `osm_extract.py` | `cities/<id>/city.json`, the `.pbf` named there | `osm_buildings.json` (id, tags, centroid, area, rings), `osm_streets.json` (block network, land use) |
| `fetch_gisgkh.py` | `cities/<id>.json` here, the national CSV | `gisgkh.json`; the CSV stays in `.cache/enrich/tochno_gisgkh/` |
| `fetch_wikivoyage.py` | Wikivoyage API | `wikivoyage.json` |
| `fetch_wikidata.py` | SPARQL endpoint | `wikidata.json` |
| `join.py` | all of the above | `joined.json` (per building: the housing row, the heritage object, the Wikidata items), `join_stats.json` |
| `build.py` | `joined.json`, `cities/<id>_landmarks.json` here | **`cities/<id>/enrich.json`**, `build_stats.json`, `decisions.json` (per building: how the style was reached) |
| `report.py` | `decisions.json`, `build_stats.json`, `join_stats.json` | `docs/style/enrich-<id>-provenance.png`, `docs/style/enrich-<id>-styles.png`, `report_tables.md` |

Library modules: `vwe_common.py` (paths, city config, polite cached HTTP), `vwe_address.py` (Russian address
normalisation), `vwe_dates.py` (heritage dating prose and its phases with their people, OSM dates),
`vwe_people.py` (who in the prose is an architect, names in the nominative and one format «И. О. Фамилия»),
`vwe_style.py` (vocabulary and every mapping table).

Tests: `test_address.py`, `test_dates.py`, `test_people.py`, and `test_faults.py`, which holds one test or more for
each of the nine faults of the fact check in `docs/style/sources.md` 5.4, on the register texts of its examples.

To debug one building, look it up by id in `decisions.json` (style, origin, rule, block, land use) and in
`joined.json` (the register records it received).

## Network manners

All requests go through `vwe_common.Http`:

- every response is cached in `.cache/enrich/http/<host>/`; a second run makes no request. The cache never
  expires: delete the host's directory to fetch that source again;
- at least 1.5 s between requests to one host (2 s for SPARQL), back-off on 429 and 5xx with `Retry-After`;
- a refused connection or a 403 is recorded and not retried in that run;
- generic User-Agent, no personal data in any request.

Only sources with an open licence are configured. Do not add a scraper for a site without one.

## Adding a city

1. `cities/<id>/city.json` exists (bbox, origin, `.pbf`).
2. Create `tools/enrich/cities/<id>.json` (copy `spb.json`): `gisgkh.regionName` as the register spells the
   region, `wikivoyage.prefix` = the heritage-list page prefix, `wikivoyage.skip` = suburbs to leave out. Remove a
   block to skip that source.
3. Optional: `tools/enrich/cities/<id>_landmarks.json` with corrections for famous buildings (format: see the
   comment at the top of `spb_landmarks.json`). Run `build.py` and read its log: it names every landmark it could
   not find. A row with `"late": true` corrects its building after the styles of the unknown houses round it are
   estimated: use it when a famous building is corrected later, so that the street beside it is not repainted.
4. Run the chain. Then check, in this order: the match rates in `join_stats.json` (below 85 % means the street
   normalisation misses a local form: add it to `STREET_TYPES` or `NAME_REWRITES` in `vwe_address.py` with a test);
   a spike in a single year of `build_stats.json` `decades` (a filler year: add it to `GKH_PLACEHOLDER_YEARS` in
   `build.py`); the leave-one-out accuracy printed by `build.py`.
5. What is specific to Saint Petersburg and needs a look for another city: the year ranges and the 1898-1917 overlap
   table in `vwe_style.py`, the filler years, and the address forms `В.О.`, `П.С.`, `литера`. Outside Russia the
   housing register and the heritage lists do not exist; `osm_extract.py`, `fetch_wikidata.py`, the estimator and
   `report.py` still work.

## Dependencies

`osmium`, `shapely`, `numpy`, `pillow`, `pytest` from `tools/requirements.txt`, and `requests`, which is not listed
there and arrives as a dependency of `osmium`.
