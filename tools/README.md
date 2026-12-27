# tools: the city bake

Python pipeline that turns an OpenStreetMap extract plus `cities/<id>/city.json` into the baked files of
`docs/data-format.md` under `public/data/<id>/`. The runtime reads only those files.

The extract is untrusted input: always start Python with `-I`, never run anything from `.cache/`.

```
python3 -m venv .venv && .venv/bin/pip install -r tools/requirements.txt

.venv/bin/python -I tools/build_city.py cities/spb            # whole bake (about 5.5 minutes on 4 cores)
.venv/bin/python -I tools/validate.py cities/spb              # check every invariant, print a summary
.venv/bin/python -I tools/preview.py cities/spb --landmark kazan --size 500 --labels -o .shots/pipeline/kazan.png
.venv/bin/python -I tools/dump_area.py cities/spb --landmark isaac --radius 80 --raw --json .shots/isaac.json
.venv/bin/python -I -m pytest tools/tests -q -p no:cacheprovider   # 207 tests, a few seconds
```

## Как добавить новый город

Это раздел для владельца проекта. Всё остальное в файле — справочник для тех, кто меняет сам конвейер.

Город — это одна папка `cities/<id>/` с файлом `city.json`. Кода под новый город писать не нужно.

**1. Создать `cities/<id>/city.json`.** Проще всего скопировать `cities/spb/city.json` и поменять поля.
`<id>` — короткое имя латиницей (`msk`, `kazan`); оно же имя папки и поле `id`.

| поле | что это |
|---|---|
| `id`, `name.ru`, `name.en` | идентификатор и название; название попадёт в список городов игры |
| `source.pbfUrl` | https-ссылка на выгрузку OSM (см. шаг 3) |
| `source.pbfCache` | куда положить скачанный файл, например `.cache/osm/<id>.osm.pbf` |
| `origin.lat`, `origin.lon` | начало координат мира: все метры в данных отсчитываются от этой точки. Берите заметное место в центре (в Петербурге это Александровская колонна). После первой выпечки не менять: сдвинутся все координаты |
| `bbox` | прямоугольник, который будет построен (см. шаг 2) |
| `spawn.lat`, `spawn.lon`, `spawn.yaw` | где появляется игрок и куда смотрит (0 — на север, по часовой стрелке) |
| `timezoneOffsetHours` | смещение от UTC, для солнца |
| `waterLevel`, `curbHeight` | уровень воды относительно мостовой и высота бордюра, в метрах; для равнинного города подойдут питерские `-2.6` и `0.15` |
| `style` | подсказки для высот и цветов: высота этажа по эпохам, этажность по умолчанию для типов зданий, форма крыш, палитры фасадов и крыш. Для города с другой архитектурой поменяйте палитры и `defaultLevels` |
| `planting` | по желанию: `open` — номера парков OSM, на лужайках которых конвейер не сажает деревья (Марсово поле); `rows` — ряды деревьев вдоль дорожек, которых нет на карте (бульвар Фурштатской улицы): `ways` — номера дорожек, `off` — метры от оси, `step` — шаг, `h` — высоты |
| `landmarks` | список достопримечательностей (`id`, `name`, `lat`, `lon`): к ним можно телепортироваться, и по `id` их находят `preview.py --landmark` и `dump_area.py --landmark` |
| `sim` | маршрут карет, чайки, катера; можно оставить пустым объектом `{}` |
| `chunkTiles`, `overviewSide`, `treeMedians`, `paint`, `card`, `tagline` | по желанию: размер файлов с плитками, размер обзорной картинки, газон под деревьями посреди широких улиц, что означают слова цвета на карте, строки для страницы выбора города. Описание — `docs/data-format.md`, «City tables»; пример — `cities/msk/city.json` |

Обязательны только `id`, `source`, `origin` и `bbox`.

Рядом с `city.json` могут лежать ещё файлы, все по желанию: `volumes.json` (высоты, купола и цвета отдельных зданий), `map.json`
(ошибки карты и места без машин: площади, пешеходные улицы, бульвары), `enrich.json` (годы и стили домов, `tools/enrich/`),
`landmarks-info.json` (тексты карточек). После правки `volumes.json` достаточно `--stages buildings,far,chunks,manifest`, после правки
`map.json` нужна полная выпечка.

**2. Выбрать `bbox`.** Это четыре числа: `minLat`, `minLon` (юго-западный угол), `maxLat`, `maxLon`
(северо-восточный). Удобно взять их на openstreetmap.org: кнопка «Экспорт» → «Выделить другую область
вручную» — над картой появятся четыре числа рамки. Рамка сама округляется наружу до плиток по 250 м.

Ориентир по размеру: Петербург — рамка 10,9 × 8,9 км, 26 тысяч зданий, 26 МБ готовых данных и
около 5,5 минут выпечки. Объём и время растут примерно как число зданий в рамке. Начинать лучше с исторического
центра 4–6 км в поперечнике и расширять потом: расширение рамки не ломает уже сделанное, меняется только
число плиток. Точка `origin` должна лежать внутри рамки или рядом с ней: проекция плоская, и дальше
30–40 км от `origin` расстояния начинают заметно искажаться.

**3. Взять выгрузку OSM (`.pbf`).** Нужен файл, который целиком накрывает рамку с запасом 400 м. Годится
любой из источников:

- `https://download.openstreetmap.fr/extracts/` — города и регионы (питерский файл оттуда, 77 МБ);
- `https://download.geofabrik.de/` — страны и крупные регионы; файл больше, читается дольше, но подходит;
- `https://extract.bbbike.org/` — выгрузка произвольного прямоугольника по заказу.

Впишите https-ссылку в `source.pbfUrl` — файл скачается сам при первом запуске. Либо скачайте руками и
положите по пути `source.pbfCache`, либо укажите при запуске `--pbf путь`. Чтобы обновить город по свежим
данным OSM, удалите файл из `.cache/osm/` и запустите выпечку заново.

**4. Сначала пробный кусок, потом весь город.**

```
# кусок 1 × 1 км вокруг центра: меньше минуты, пишет в .cache/bake/<id>/, готовые данные не трогает
.venv/bin/python -I tools/build_city.py cities/<id> --bbox minLon,minLat,maxLon,maxLat
.venv/bin/python -I tools/validate.py   cities/<id> --data .cache/bake/<id>
.venv/bin/python -I tools/preview.py    cities/<id> --data .cache/bake/<id> --all -o .shots/<id>-test.png

# весь город: пишет в public/data/<id>/ и добавляет город в public/data/cities.json
.venv/bin/python -I tools/build_city.py cities/<id>
```

Обратите внимание: в `--bbox` порядок «долгота, широта», а в `city.json` поля подписаны по именам.
Для Петербурга полная выпечка идёт около 5,5 минут на 4 ядрах (из них чтение `.pbf` — 40 секунд; оно
выполняется один раз, повторные запуски берут готовый кэш `.cache/build/<id>/`). Основной процесс занимал до
1,5 ГБ памяти; с запасом на параллельные процессы рассчитывайте на 4 ГБ.

**5. Проверить результат.**

```
.venv/bin/python -I tools/validate.py cities/<id>             # должно закончиться строкой "OK: every invariant holds"
.venv/bin/python -I tools/preview.py  cities/<id> --all -o .shots/<id>-all.png
.venv/bin/python -I tools/preview.py  cities/<id> --center 59.9342,30.3245 --size 500 --labels -o .shots/<id>-a.png
.venv/bin/python -I tools/preview.py  cities/<id> --landmark <id достопримечательности> --mode flags -o .shots/<id>-b.png
.venv/bin/python -I tools/preview.py  cities/<id> --center 59.9333,30.3434 --size 600 --nav -o .shots/<id>-nav.png
```

На что смотреть:

- `public/data/<id>/overview.png` — карта всего города: суша, зелень, улицы, рельсы, мосты; вода прозрачная.
  Если море или большая река закрашены сушей (или наоборот), выгрузка не накрывает рамку или в OSM разорвана
  береговая линия;
- обычная картинка `preview.py` с `--labels`: высоты и этажность зданий, названия мостов. Дома без этажности в
  OSM получают её из `style.defaultLevels` — если район выглядит слишком низким или высоким, правьте там;
- `--mode flags`: зелёным — стены, выходящие на улицу, красным — глухие стены между соседними домами
  (брандмауэры), серым — дворовые, синим — стены внутри арок; пурпурные отрезки — проёмы арок;
- `--nav`: граф для машин, трамваев, пешеходов и катеров; `--route 3` подсветит маршрут № 3;
- `--mark lamp` или `--mark tree`: синие — нанесённые в OSM, пурпурные — расставленные конвейером;
- `validate.py` печатает и размеры: сколько весит каждый файл и город целиком.

**6. Что получится.** В `public/data/<id>/`: `manifest.json`, `chunks/*.vwz` (всё, что видно вблизи),
`far.vwz` (упрощённые объёмы всех зданий для дальнего плана), `nav.vwz` (граф движения и маршруты
транспорта), `overview.png` и копия `cities/<id>/landmarks-info.json` (тексты карточек), если такой файл есть. Город сам добавляется в `public/data/cities.json` — это список для выбора
города в игре; порядок в этом файле можно поменять руками, он сохранится.

**7. По желанию: годы постройки и стили.** Без этого шага стиль и цвет дома выбираются по тегам OSM и
общим правилам. Чтобы дома получили настоящие годы, стили и названия из реестров, соберите
`cities/<id>/enrich.json` цепочкой из `tools/enrich/` (раздел "Adding a city" в `tools/enrich/README.md`) и
перезапустите выпечку со стадии зданий: `build_city.py cities/<id> --stages buildings..`.

**8. Для тех, кто моделирует достопримечательности вручную:**

```
.venv/bin/python -I tools/dump_area.py cities/<id> --landmark <id> --radius 120 --raw --json .shots/<id>-area.json
```

Команда печатает сводку и сохраняет JSON со всем, что выпечено вокруг точки: здания с частями, высотами,
крышами и исходными тегами OSM, вода, мосты, дорожки, фонари, деревья. Координаты — метры от центра запроса.

## build_city.py

```
build_city.py <city dir> [--pbf PATH] [--bbox minLon,minLat,maxLon,maxLat] [--stages SPEC] [--out DIR]
              [--force] [--clean]
```

- `--stages`: comma list and/or ranges in pipeline order, e.g. `ground..`, `..bridges`, `buildings,chunks,manifest`.
  Default: all. Stages:
  `extract, water, streets, bridges, ground, buildings, features, synth, far, nav, overview, chunks, manifest`.
- `--pbf`: extract to read. Default `source.pbfCache` of city.json; when that file is missing it is downloaded
  from `source.pbfUrl` (https only, atomic).
- `--bbox`: bake only this window: a quick test bake (the Palace Square window takes under a minute). It uses its
  own cache `.cache/build/<id>-bbox/` and writes to `.cache/bake/<id>/` unless `--out` is given, so it can never
  overwrite the committed data. Check it with `validate.py <city dir> --data .cache/bake/<id>` and look at it with
  `preview.py <city dir> --data .cache/bake/<id>`.
- `--out DIR`: write the baked files there. `public/data/cities.json` is updated only by a bake into
  `public/data/<id>/`.
- `--force` re-reads the PBF even when the extract cache is current (same file size and time, same window, same
  `EXTRACT_VERSION`). `--clean` deletes the city's build cache first.

The PBF is read once, by `extract`. Every later stage reads the build cache `.cache/build/<id>/` and writes
its own layers there, so stages can be re-run one at a time. A stage must be re-run when a stage before it
changed:

```
water -> bridges -> ground -> buildings -> features -> synth -> far, nav, overview -> chunks -> manifest
```

`far` needs `buildings`; `nav` needs `bridges`, `ground`, `buildings`; `overview` needs `ground`, `features`,
`synth`; `manifest` must come last (it records the overview picture and the byte sizes). After a change of
`cities/<id>/enrich.json` run `--stages buildings..`.

Saint Petersburg on 4 cores: extract 38 s, water 5 s, bridges 4 s, ground 84 s, buildings 85 s, features 13 s,
synth 44 s, far 4 s, nav 40 s, overview 11 s, chunks 7 s, manifest under 1 s: 5.6 minutes in all. `validate.py`
takes 9 s.

**After every bake that writes chunks: `node scripts/addresses.mjs`** (Node, no packages, 6 s). It derives `addresses.vwz`,
the streets and house numbers for the search on the map, from the finished chunks; `--check` only compares.
`npm run bundle` runs it too, and `tests/address-search.test.js` fails while the file is stale.

## The other commands

```
validate.py <city dir> [--data DIR] [--max-messages N] [--workers N]
preview.py  <city dir> (--center lat,lon | --en e,n | --landmark id | --all) [--size S | W,H] [--scale px/m]
            [--mode map|flags|roofs|era|style|colors] [--labels] [--ways] [--pois] [--no-props] [--mark KIND]
            [--nav] [--route REF] [--grid] [--data DIR] [-o OUT.png]
dump_area.py <city dir> (--center lat,lon | --en e,n | --landmark id) [--radius 150] [--data DIR] [--raw]
            [--json OUT] [--quiet]
```

- `validate.py` checks the chunks (ground partition, volumes, passages, props, references), `far.vwz`, `nav.vwz`,
  `overview.png` and `cities.json` against the format, prints counts and sizes, and exits 1 on any finding.
- `preview.py`: `--mode flags` colours the wall flags (PARTY red, STREET green, PASSAGE blue, courtyard grey),
  draws the passage mouths (`ao`) magenta and leaves out the upper halves of carved buildings; `--mark lamp`
  draws only that prop kind, mapped blue and synthesised magenta;
  `--nav` draws the graphs of nav.vwz (one-way arrows, pavement sides, signals, crossings, stops), `--route 3`
  highlights the routes with that ref. A negative `--en` needs the `=` form: `--en=-163,2060`.
- `dump_area.py` gathers everything baked within the radius of a point, in local metres from that point (x east,
  y north): `buildings` (each with its `parts`), `orphanParts`, `props`, `pois`, `ways`, `rails`, `barriers`,
  `water`, `areas`, `roads`, `bridges`. `--raw` adds the OSM tags of the buildings and parts from the build
  cache. `collect(data_dir, ce, cn, radius) -> dict` is importable.

## Layout

```
tools/build_city.py     CLI: stages, PBF download
tools/validate.py       checks a baked city against docs/data-format.md
tools/preview.py        PNG map of any window of a baked city
tools/dump_area.py      everything baked around a point, as JSON (for landmark modellers)
tools/vw/config.py      City (city.json, projection, tile range, window, paths), TILE_SIZE, CHUNK_TILES
tools/vw/geo.py         Projection, tile / chunk maths, bearing, stable hashes
tools/vw/geom.py        ring encoding (cm, winding), clipping to tiles, polyline helpers, smoothstep
tools/vw/store.py       build cache I/O (gzip JSON + hex WKB; never pickle)
tools/vw/tiles.py       TileLayer: the per-tile output of one stage
tools/vw/tags.py        parsing of OSM values (lengths, levels, years, directions)
tools/vw/colors.py      colour names -> #rrggbb; wall colours of the tags mapped onto the facade palette (wall_paint)
tools/vw/corrections.py cities/<id>/map.json: corrected tags, dropped objects, zones without cars (stage extract)
tools/vw/medians.py     strips of lawn under rows of trees between two carriageways (stage ground, city.json treeMedians)
tools/vw/roads.py       street classes, resolved lanes / width / surface, the Seg network
tools/vw/widths.py      guessed carriageway widths fitted to the pavements mapped along them
tools/vw/streets.py     stage streets (carriageways that grow out to their pavements, rows of parked cars: `pk`)
tools/vw/paving.py      leftover strips between a paved footway and the kerb or the wall (used by stage ground)
tools/vw/trams.py       what lies between two carriageways where a tram runs: roadway, or the tram's own strip (stage ground)
tools/vw/heights.py     resolved height / levels / roof of a volume, era and style classes
tools/vw/wallflags.py   PARTY / STREET flags per wall edge
tools/vw/osm_extract.py stage extract
tools/vw/water.py       stage water
tools/vw/bridges.py     stage bridges (+ deck_height, the format's profile function)
tools/vw/ground.py      stage ground (roadway, land, water, areas, deck pieces; one process per tile batch)
tools/vw/buildings.py   stage buildings (footprints, volumes, parts, wall flags, entrances, enrich.json)
tools/vw/domes.py       roofs of one-outline churches, bell towers and domed halls (body, drum, dome, spire)
tools/vw/passages.py    building passages: corridors, the split into lower and upper halves, mouths
                        (called by stage buildings)
tools/vw/features.py    stage features (ways, rails, barriers, props, pois)
tools/vw/synth.py       stage synth (trees of parks and woods, street and park lamps; props with g: 1)
tools/vw/far.py         stage far (far.vwz)
tools/vw/nav.py         stage nav (nav.vwz: streets, tram, rail, water graphs, transit routes)
tools/vw/overview.py    stage overview (overview.png)
tools/vw/chunks.py      stage chunks (merges every tile layer; read_vwz / write_vwz)
tools/vw/manifest.py    stage manifest (manifest.json, public/data/cities.json, the copy of landmarks-info.json)
tools/vw/stages.py      the ordered stage list
tools/tests/            pytest: geometry helpers, bridge profile, wall flags, heights, the per-tile ground bake,
                        water reconstruction, passages, the nav graph builder, far footprints, the overview
                        palette, the wall colour mapping, and a whole synthetic town through every stage, the validator and the tools
tools/enrich/           (another task) builds cities/<id>/enrich.json
```

## The build cache (`.cache/build/<id>/`)

All files are `<name>.json.gz`: gzip JSON, geometries as hex WKB in planar metres (`e` east, `n` north of the
origin). Read and write them with `vw.store.Cache`:

```python
import sys; sys.path.insert(0, "tools")
from vw.config import load_city
from vw.store import Cache
city = load_city("cities/spb")            # City: .proj, .bounds, .tile_range, .tile_bounds, .window, .out_dir, .cache_dir
cache = Cache(city.cache_dir)
ways = cache.load("ways")                 # list of dicts; a geometry comes back as a shapely object under "g"
cache.save("mylayer", [{"id": 1, "g": polygon}])
info = cache.load_json("chunks_info")     # plain JSON layers: save_json / load_json
```

Written by `extract` (everything inside the window = baked tiles + 400 m; ids are OSM ids, areas assembled from
a relation carry the negated relation id):

| layer | records |
|---|---|
| `meta` (JSON) | `{version, window: [minE, minN, maxE, maxN], origin, pbf: {path, size, mtime}, counts}` |
| `nodes` | tagged nodes `{id, e, n, tags}` |
| `ways` | linear ways `{id, tags, nd: [node ids], xy: [e0, n0, e1, n1, ...]}`: highway, railway (subway too), waterway, barrier, natural=tree_row / coastline / cliff, man_made lines, power, untagged ways are not kept |
| `buildings` | `{id, tags, g}` building=* areas, not clipped |
| `parts` | `{id, tags, g}` building:part=* areas |
| `areas` | `{id, tags, g}` every other tagged area, clipped to the window; buildings that are also an amenity, shop, tourism ... object are repeated here |
| `relations` | `{id, tags, m: [["n"\|"w"\|"r", ref, role], ...]}` route, route_master, bridge, tunnel, building, restriction, public_transport, site, street, associatedStreet, waterway relations with a member in the window |
| `broken` | `{id, tags, lines, missing}` multipolygons the extract holds only partly (the Neva) |

Written by the later stages:

| layer | stage | records |
|---|---|---|
| `water` | water | `{k, n?, g}` water polygons, mutually disjoint, before culverts are cut |
| `piers` | water | `{id, g}` |
| `streets` (JSON) | streets | `{"<way id>": [w, w before or null, pk]}` for every way whose width was changed or whose parking rows were decided |
| `bridges` | bridges | `{id, n?, k, g: deck polygon (not clipped), ax, L, rise, ramp, th, wt, need, members: [[way id, s0, s1], ...]}`; `members` are the stretches of OSM ways (metres along the way) that lie on the bridge, approach extensions included; `need` is the clearance the deck was asked to reach |
| `roadway` | ground | `{s, g}` city-wide roadway, one record per surface (`asphalt`, `paving_stones`, `sett`, ...); the records are disjoint, the whole roadway is their union |
| `water_final` | ground | `{k, n?, g}` water as baked (culverts cut out) |
| `buildings_resolved` | buildings | `{id, part: 0\|1, tile: [i, j], a: {baked attributes without p / wf}, g: Polygon}` for every baked Building and Part; the upper half of a carved passage (`a.tn == 2`) also has `mh0`, the bottom the volume had before carving |
| `passages_info` (JSON) | buildings | the carving statistics: passage ways, carved buildings, lower / upper parts, every reason for not carving with its count |
| `synth_info` (JSON) | synth | counts of synthesised trees per area class and lamps per kind, mapped props respected, the crossing check |
| `far_info`, `nav_info`, `overview_info` (JSON) | far, nav, overview | sizes and counts of the three files, printed by the stages |
| `chunks_info` (JSON) | chunks | `{chunks: [keys], counts, bytes, largest, layers}` |
| `layer_ground`, `layer_buildings`, `layer_features`, `layer_synth` (JSON) | | tile layers, see below |

The street network with resolved attributes: `vw.roads.load_network(cache.load("ways"), cache.load_json("streets"))` returns `Seg` objects
(`id, tags, nd, pts, fam: road|foot|rail|tram, r: resolved attributes, bridge, tunnel, passage, layer, hw, rank,
length, cum`). Underground tunnels are in the list with `tunnel = True`; the baked ground leaves them out.
`vw.ground.bridge_intervals(cache.load("bridges"))` gives `way id -> [(s0, s1, bridge id)]`.
`vw.bridges.deck_height(ax_points, L, rise, ramp, e, n, curb)` is the deck profile of the format.
`vw.nav.edge_points(graph) -> [[(e, n), ...]]` decodes the polylines of a nav.vwz graph (`streets`, `tram`,
`rail`, `water`) into metres.

## Adding a stage

A stage is a function `run(city, cache, log)`. It reads cache layers, writes its own, and puts what belongs in
the chunk files into a tile layer:

```python
from vw.tiles import TileLayer
layer = TileLayer("synth")                       # -> .cache/build/<id>/layer_synth.json.gz
layer.add(i, j, "props", {"k": "tree", "x": 1200, "y": 300, "h": 9.0, "cr": 2.5, "lt": "b", "g": 1})
layer.save(cache)
```

Objects in a tile layer are already in the baked format (tile-relative integer centimetres; use
`vw.geom.encode_polygon / encode_polygons / encode_line` and `vw.geom.clip_line_to_tiles / split_by_tiles`).
`chunks` merges every `layer_*.json.gz` it finds, concatenating the arrays of the same tile field (`ground`,
`buildings`, `features` first, then the others alphabetically), so a new stage needs no change in `chunks`.
To REPLACE objects of an earlier layer, rewrite that layer: `TileLayer.load(cache, "buildings")`, edit
`layer.tiles[(i, j)]["buildings"]`, `layer.save(cache)`.
Register the stage in `vw/stages.py` before `chunks`. Files that are not chunks (far.vwz, nav.vwz,
overview.png) are written to `city.out_dir` directly; `vw.chunks.write_vwz(path, obj)` writes deterministic
gzip JSON. `manifest` adds the `overview` block when `overview.png` exists and the byte sizes of every file, so
it runs last. Add the checks of a new output to `validate.py` and a case to the synthetic town of
`tools/tests/test_pipeline.py` in the same change.

## What the bake decides

- **Water**: natural=water, riverbank, docks, reservoirs; the Neva relation, of which the city extract holds
  only a part, is rebuilt inside the window; the sea side of natural=coastline (13 coastline ways enter the
  west edge of the Saint Petersburg bbox); river / canal centre lines without an area are buffered.
- **Bridges**: bridge ways that share a mapped outline, continue each other or run side by side become one
  bridge with one deck and one axis; see "BridgePiece" in the format for the profile rules.
- **Ground**: roadway = buffered drivable ways + mapped carriageway areas; land = tile - water - roadway;
  areas by priority; everything on the 1 cm grid.
- **Buildings**: tags first (height, levels, roof), then `cities/<id>/enrich.json` (Building id as string ->
  any of `yr, ar, n, c, rc, lv, h`, laid over the tag values; `yrSrc` / `arSrc` become the source codes `ys` / `as`
  of the record, see "Fact sources" in the format), then heuristics from `city.json` `style` and the
  style classes of `docs/style/architecture.md` (floor heights, the 23.5 m pre-1917 cornice limit, roof shape
  and pitch per class).
- **Passages** (`tunnel=building_passage`, `covered=yes` ways through a building): the building is split into
  ground-floor pieces beside the corridor and the volume above it; see "Building passages" in the format. The
  bake log and `passages_info` list every reason a passage was not carved, with counts.
- **Synthesised props** (`g: 1`): trees inside parks, gardens, cemeteries and woods where mappers drew none,
  lamps along lit streets and park paths. Everything is seeded from OSM ids: the same extract gives the same
  bytes. Mapped trees and lamps always win; nothing else is invented. See "Synthesised trees and lamps".
- **far.vwz**: one simplified outline per building, or its parts when it has real ones (domes, spires, towers);
  the halves of a carved passage are folded back into one volume.
- **nav.vwz**: the graphs are cut at the edge of the baked tiles; pavements beside a street are offsets of the
  street edge (`sl`, `sr`) where there is room and no separately mapped sidewalk; transit routes come from the
  OSM route relations and keep the order of their ways. Turn restrictions are not baked.
- **overview.png**: at most 4096 px on the long side, never finer than 0.5 m per pixel, palette PNG with
  transparent water.
