# Moscow: the build plan

For the coordinator and the builders. Written December 2026 after a check of all documents. Style rules: `../style-msk/README.md`; places:
`../style-msk/landmarks-index.md`; how: `relief.md`, `scale.md`. Ten waves, 78 agents, at most eight at a time in one checkout, on a machine with four cores and no
graphics card. **Every wave ends with a commit the owner can pull and walk in.**

## 1. The order, and why

The owner's most essential wish is that **all famous places are drawn well, also outside the centre**. So famous places are built from the first wave on, beside the
foundation, not after it. The four he named are done early: Ostankino, Luzhniki and the gate of VDNKh in wave 3, the rest of VDNKh and Tsaritsyno in wave 4.

| wave | name | what the owner sees after the pull | agents |
|---|---|---|---|
| 0 | coordinator alone | nothing new; Petersburg's pictures stored as the reference | – |
| 1 | Moscow opens | the start page offers two cities; one walks in Moscow inside the Garden Ring (still flat), and the Kremlin stands with its wall and all twenty towers | 8 |
| 2 | The hill | the city has its hills, slopes and the low river; St Basil's, Red Square with the Mausoleum and the Historical Museum, Cathedral Square with Ivan the Great | 8 |
| 3 | All Moscow | the whole city inside the MKAD can be walked and flown over; seven Stalin towers, University, Luzhniki, Ostankino tower, the gate of VDNKh; 90 churches with their domes | 8 |
| 4 | The postcards | GUM, the palaces of the Kremlin, Bolshoi, Christ the Saviour, Peter, VDNKh with the rocket, Moscow City, Tsaritsyno, Kolomenskoye | 8 |
| 5 | The Moscow street | the streets inside the Garden Ring stop looking like Petersburg: Empire mansions, Stalin houses, blue plates, red М, lamps, boulevards with monuments, trams, granite river with boats | 8 |
| 6 | Inside the Garden Ring, all of it | Zaryadye, Lubyanka, Tverskaya, Mokhovaya, Arbat, Zamoskvorechye, mansions and monasteries: every tier A place of the centre stands | 8 |
| 7 | To the Third Ring | the stations, Novodevichy, Gorky Park, Shukhov tower, Poklonnaya, the mosque; ordinary streets as good as in Petersburg | 8 |
| 8 | To the MKAD | Izmailovo, Kuskovo, river terminal, stadiums, Fili; the panel districts recognisable by series; the ring road and the forests | 8 |
| 9 | The second row, and life | about 145 smaller known places; Muscovites, voices and chimes, guided walks and cards, New Year | 8 |
| 10 | Acceptance | faults found by walking robots and by eye are gone; both cities load fast; the site can be published | 6 |

If the work has to stop early: after wave 4 the city is worth showing; after wave 6 the first half of the wish is met; after wave 8 all of it.

**What may slip.** The bake of the whole city is the only risky step of wave 3. The pipeline takes windows, so bake in the order of fame: centre · VDNKh and Ostankino · Luzhniki, University,
City · Kolomenskoye · Tsaritsyno · Izmailovo · then the rest. If the last windows fail, the famous places can still be visited.

## 2. Rules of the house

**Machine.** Four cores, software rendering: a picture of the city keeps a core busy for a long time. So:
- Two **picture slots** and one **heavy slot**, taken with `flock`: `flock .shots/.pic1 npm run shot -- …` (or `.pic2`); `flock .shots/.heavy …` for a bake, `npm run build`, the full `npm test`, `npm run check`.
  Everything with `nice -n 10`. While the full bake of wave 3 runs, nobody takes a picture slot.
- Landmark builders work in the studio (`npm run lm`, small sizes); one picture in the city per model at the end, at a pose of the dossier.
- One agent bakes data per wave. Nobody else writes `public/data/msk/`.

**Checkout.** Everybody edits only the files of his row. Shared files (`main.js`, `core/*`, `systems.js`, `docs/data-format.md`, `cities/*/city.json`, `src/cities/*/index.js`) have one owner per wave; others hand him the
lines. No `git add`, `commit`, `stash`, `checkout`. The coordinator commits.

**A landmark row means** (not repeated below): files `src/cities/msk/landmarks/<slug>.js`, helper folder of the same name, shared parts in `src/world/landmark/ext/msk-<agent>/`; read `src/world/landmark/README.md`, the dossier, its
correction table and "not verified" list; three levels, collision, night, `meta.replaces`, `meta.base` or `pad` on slopes, `meta.far: 'city'` where the plan says **far**; test `tests/landmark.msk-<agent>.test.js`
(height ±1 %, footprint inside the outline ±0.5 m, triangles per level, no NaN, foot under the ground everywhere); picture check: the test poses of the dossier beside the reference photographs, day and night.
**Look at one photograph of every object marked "not verified" before modelling it.** Places of tier B in the same section go with it.

**Wave end** (coordinator): full `npm test` · `npm run check` for both cities · Petersburg comparison (§3) · `scripts/first-load.mjs` · `npm run build` and one start of the built site · texts of the start page true for what is baked · commit.

**Definition of done for a place:** a person who knows it names it from the picture without a caption, from the street and from 100 m up.

## 3. Petersburg stays as it is

| danger | guard |
|---|---|
| Moving tables into the city module changes streets, signs, lamps | wave 0 stores 14 pictures (poses of `check.mjs`, fixed time, weather clear, moving systems off) and their hashes in `.shots/spb-base/`; after every table and at each wave end they are **byte-identical** or the change is explained and looked at |
| Relief code slows or shifts the flat city | no `manifest.relief` → no shader string, buffer or triangle changes: hash test of `ShaderChunk`, equal draw calls and triangles (`relief.md` §9.1) |
| A new bake with the repaired tools changes paving strips in 903 of 1 665 tiles | **Petersburg is not baked again** in this plan. `git diff --stat public/data/spb` is empty at every wave end. Before a later bake somebody looks at the 35 wide losses (`scale.md` §8.1) |
| New building classes shift indices | `empire`, `wooden`, `neo_russian`, `luzhkov` are appended (14 to 17); each has a `base`; a test holds 0 to 13 |
| The new formats (`grid`, cells) break the old one | the reader decides by the manifest; `tests/city-grid.test.js` runs on both forms, with Petersburg's real files |
| Petersburg downloads Moscow's models or code | start tables per city; a test that no request of one city names the other; first load of Petersburg ≤ 27.3 MB |
| Old links | `#pos=`, `#at=isaac`, `#kremlin` without a city lead to the right one (`tests/choose.test.js`) |
| Walk progress and settings overwritten | keys per city (in the patch) |
| Same names in both cities (Миллионная, Троицкий мост, Дворцовая площадь) | tables are chosen by city, never by name alone; a test forbids street names of either city in shared code |
| Edits in shared kits (`landmark/kit`, `domes.js`) change old models | additions only in `ext/`; the hash of the far level of all Petersburg models is part of the test |

## 4. The waves

Columns: **files** the agent owns · **reads** · **result** · **tests** · **picture check**. K, C, NE, SW = the landmark files. Style documents are meant when no path is given.

### Wave 0 — coordinator, before anybody else

Wait until the running Petersburg wave (sounds and voices) is committed: the reference is taken from a clean tree · apply patches `01` to `04` and `10` (order of `scale.md` §8) · copy `city2/docs` to `docs/style-msk/`, `relief.md`, `scale.md`, this plan to `docs/design/` · create `src/cities/index.js` (`cityModule`, `NEUTRAL`), empty modules
`src/cities/spb/index.js` and `src/cities/msk/index.js`, `ctx.city.mod` in `main.js` · store Petersburg's reference pictures and hashes · run `npm test` and the 233 tools tests.

### Wave 1 — Moscow opens

| agent | files | reads | result | tests | picture check |
|---|---|---|---|---|---|
| **1A choice** | `src/ui/choose.js`, `start.js`, `menu.js`, `walks.js`, `main.js`, `core/city.js`, `release.js`, `index.html`, `public/cards/`, `scripts/{check,first-load}.mjs` | `scale.md` §6 | start page with two cards, nothing of a city loaded before the choice; «Сменить город»; a stand-in card for Moscow until wave 2 | `choose`, `city`, `release`; the check starts without `city` and sees no request to `data/<id>/` | the page at 1280×720, 390×700, 760×360; **a real start through it** |
| **1B module: streets** | `facade/streets.js`, `lamps/{place,catalog}.js`, `sim/traffic/{clock,sim,parked}.js`, `sim/people/{demand,crowd,sites}.js`, `roads/cityGround.js`, `vegetation/gardens.js`; both `index.js`, key `streets`, `lamps`, `people`, `parking` | `scale.md` §3.1, §4; `street.md` §2 | one tier table for all; `tierOf` knows W R A V P B C D E; Moscow with its own list and plain posts, no cable lamps | `city-modules` | Petersburg hash after each table; Tverskaya and a lane in Moscow |
| **1C module: signs, transport, bridges** | `signage/*`, `sim/transit/{catalog,schedule}.js`, `sim/vehicles/batch.js`, `world/bridges/{types,schedule,draw,leaf}.js`, `embankments/rules.js`, `water/ice.js`, `sim/boats/*` (switch only), `sim/carriages/routes.js`, `sim/scooter/rules.js` | `scale.md` §3.1; `street.md` §3 (row MB), §7, §8; `life.md` §4 | Moscow gets the plain blue plate, blue buses, plates 77 to 799, granite banks; no drawbridges, carriages or boats yet | `city-modules`, `signage`, `transit`, `drawbridges` | hash; a corner with plates |
| **1D module: life** | `audio/{places,place,schedule,ambience,voices}.js`, `render/weather/calendar.js`, `weather.js`, `festive/*`, `sim/birds/species.js`, `sim/animals/places.js`, `ui/{panels/time,text,addressSearch}.js` (the lines for `ui/start.js` go to 1A), `scripts/{lm,shot,robot,addresses,bundle}.mjs` (`--city`) | `scale.md` §3; `life.md` §1, §9, §11, §12 | no noon gun, white nights or Neva in Moscow; its climate and quick dates; scripts take a city | `city-modules`, `weather`, `audio`, `address-search` | time panel, winter day |
| **1E relief core** | `tools/relief.py`, new `world/relief.js`, `world/relief/field.js`, `core/shader.js`, `core/engine.js`, `render/sky/cascades.js`, `facade/shadowCull.js`, `workers/tasks/tiles.js` | `relief.md` §2, §4.1–4.7, §9 | field, shader patch, culling, shadows, `?relief=1`; in the manifest still off | `relief.md` §9.1, .2, .8, .9 | Vasilyevsky Spusk with raw houses; **run the self-test on a real graphics card as soon as the owner opens it** |
| **1F relief ground** | `geom/{terrain,clip}.js`, `roads/street.js`, `streetShader.js`, `far/ground.js`, `embankments/shore.js` | `relief.md` §4.6 a | ground, paint, kerbs, rails, far ground cut on the lattice | §9.3, §9.5 | Rozhdestvensky boulevard, paint lies on the ground |
| **1G config and bake** | `cities/msk/`, `tools/enrich/cities/msk*`, `tools/vw/{colors,heights}.py` (tables from the config), **`public/data/msk/`** | `scale.md` §3.3, §7, §10 step 8; correction tables; `architecture.md` §6, §12 | 30 km² baked with `chunkTiles: 2`; override table of wrong heights and colours; colour words; car-free polygons; roofs never lawn green | tools tests; the validator on Moscow | trial places: Red Square without cars, a lane, the Garden Ring |
| **1H Kremlin wall** | landmark row; kit `ext/msk-1H` (merlons, tents, ruby star, vane) | K §2, §0.1, §13 | wall `relief: 'follow'`, 20 towers, Troitsky bridge; stars lit; **far** | landmark; star heights | K §12 poses 1, 3, 5, 6 |

*Side by side:* all. 1E gives 1F the signature of `fieldOf(tile)` and `cut` first (it stands in `relief.md` §4.6). 1B and 1C meet only in `src/cities/*/index.js`: each has its own keys. 1G bakes on the first day, so that the others see Moscow.
*Can go wrong:* the moved tables change Petersburg (one table at a time, hash after each); the choice page was never tried with the whole game; relief half done at the wave's end: it stays switched off.

### Wave 2 — The hill

| agent | files | reads | result | tests | picture check |
|---|---|---|---|---|---|
| **2A rigid houses** | `geom/{buildings,roofs,roofscape}.js`, `facade/{emit,footprint,midBatch,stack,zones}.js`, `far/build.js`, `yards/*` | `relief.md` §4.6 b–c | houses, roofs, plinths, steps, split bases, near, mid and far | §9.4: eaves level to 1 mm | Ivanovskaya Gorka, Zamoskvorechye from the Kremlin |
| **2B rigid things** | `landmarks.js`, `landmark/{build,replace}.js`, `collision.js`, `ground.js`, `signage/writer.js`, `props/*`, `barriers.js`, `wires.js`, `vegetation/{impostor,…}` | `relief.md` §4.6 g, §5 | landmarks with `base` and `pad`, collision, signs, lamps, fences, trees on the slope | §9.5, §9.8 | Kremlin wall from Alexander Garden |
| **2C water and banks** | `water.js`, `water/*`, `embankments/*` (gives `waterY` to 2E) | `relief.md` §4.6 d, §4.9; `street.md` §7 | sheets at `-drop`, high banded walls, mirror | §9.6 | Kremlin embankment, Yauza, pond of Tsaritsyno |
| **2D deck heights** | `tools/vw/bridges.py`, `validate.py`, `core/geo.js` (`deckHeight`), `bridges/{build,roadway}.js`, `barriers/decks.js`, `roads/ramps.js`, `sim/nav/heights.js`, `docs/data-format.md` | `scale.md` §8.3; `relief.md` §4.6 f | node heights solved with the same H, `az`; without `az` today's formula | §9.7; joints over 0.3 m under 1 % in four windows | an interchange of the Third Ring, Bolshoi Moskvoretsky |
| **2E player and tables** | `player/{controller,motion}.js`, shaders of `relief.md` §5 E, `landmark/{bakeStart,startFormat}.js`, `scripts/landmark-start.mjs` | `relief.md` §4.8, §5; `scale.md` §5.6 | flight keeps its height, swimming at the right level; fireworks, steam, spray on the hill; start table by cells, first one ≤ 2.8 MB | `controller.fly`, `landmark.start` | flight from the Kremlin to Sparrow Hills |
| **2F St Basil's** | landmark row; kit `ext/msk-churches` (patterned onions, kokoshniks, tents) — **the kit first, then the model** | K §6, §7.5, §7.6 | the cathedral with nine different heads, Minin and Pozharsky, Lobnoye; **far** | landmark; nine head positions | K §12 poses 1, 4 |
| **2G Red Square** | landmark row; `src/cities/msk/ground.js` (setts, lines) | K §7, §8.2, §8.4 | floor, Mausoleum, necropolis, Historical Museum, Resurrection Gate | landmark | K §12 pose 2 |
| **2H Cathedral Square** | landmark row | K §3, §0.1 | Ivan the Great first, then four cathedrals and the belfry; **far** | landmark; Ivan 81 m | K §12 pose 7 |

*Side by side:* 2A, 2B, 2C after 1E and 1F are in. 2D before 2C touches bridge ends: they share `deckHeight`, 2D owns it. 2F hands the onion kit to 2H; until then 2H does Ivan the Great and the bodies.
*Can go wrong:* one missed consumer of a height floats or sinks: §5 of `relief.md` is the list, 2B walks it with pictures at 20 poses; the Kremlin embankment is about 3 m too high in the grid: pad. At the end 1G's bake is repeated once with `az` and relief is switched **on**.

### Wave 3 — All Moscow

| agent | files | reads | result | tests | picture check |
|---|---|---|---|---|---|
| **3A far** | `workers/tasks/far.js`, `world/far.js`, `far/{boxes,contour,material}.js`, `tools/vw/far.py` | `scale.md` §5.1, §5.2 | every house of the city as a box at once, cells of 2 km after it; no box inside a landmark | `far-boxes`, `city-grid` | from 300 m over the Kremlin to all sides |
| **3B ground and map** | `water/field.js`, `waterfront.js`, `ui/mapData.js`, `tasks/uimap.js`, `tools/vw/overview.py` | §5.3 | ground sheets, shore field, map of the whole city | `city-grid`, `water` | map zoomed out and in; bank at Strogino |
| **3C nav** | `sim/nav.js`, `sim/nav/*`, `tasks/nav.js`, `tools/vw/nav.py`, small edits in the users of `ctx.world.nav` | §5.4 | window of 3×3 cells that slides; cars and buses survive the change | `nav-window`: two cells joined = the uncut graph | drive along the Garden Ring over a border |
| **3D pipeline** | `tools/build_city.py`, `tools/vw/{windows,stages,config,manifest,chunks}.py`, `cities/msk/city.json` (`clip`), **`public/data/msk/`** | §7.2, §9 | the city by windows, resumable; **the whole MKAD baked at the end of the wave**, alone on the machine | four windows = one, byte for byte; validator | 20 random places, 8 famous ones |
| **3E churches** | landmark row, one builder with a table: `ext/msk-churches/build.js` | C §13; NE §15 (class C+ churches) | 28 churches of tier A and 61 of tier B, right class, height, domes | every row: height, heads, colours | contact sheet of all; six in the city |
| **3F high-rises** | landmark row; kit `ext/msk-highrise` | C §10; NE §3.1, §3.6; SW §8.1 | Kotelnicheskaya, Kudrinskaya, MFA, Krasnye Vorota, Leningradskaya, Ukraina; **far** in steps with star | landmark | skyline from the Kremlin; night |
| **3G University, Luzhniki** | landmark row | SW §3, §4 | University with wings, terrace and ski jump of Sparrow Hills, cable car, the great arena, metro bridge; **far** | landmark; roof to 57, spire 239 | from the terrace to Luzhniki and back |
| **3H Ostankino, VDNKh gate** | landmark row; kit `ext/msk-vdnh` (Stalin order, gilding) | NE §1.1, §2.1–2.3, §2.11, §2.12 | tower with its screens, main arch, pavilion 1, Druzhba fountain, Worker and Kolkhoz Woman, the rocket monument; **far** | landmark; 540.1 m | alley from the arch; tower from Prospekt Mira |

*Side by side:* 3A, 3B, 3C, 3D agree on the formats of `scale.md` §5 on the first day and write them into `docs/data-format.md` (3D owns it). They try them on the two windows centre and VDNKh. Landmark builders need no bake: outlines come from the extract.
*Can go wrong:* memory of the bake (3.5 GB for the city-wide part: alone); a window with a broken tile stops nothing (`WARNING tile`), but is listed; nav numbers change under running cars; the commit grows by about 137 MB: owner's question 4.

### Wave 4 — The postcards

All eight are landmark rows; nobody touches shared code.

| agent | places | reads | special |
|---|---|---|---|
| **4A** | GUM with its glass vaults, Kazan Cathedral, Tomb of the Unknown Soldier and Alexander Garden, Manezhnaya with the fountains, Manege, Zhukov | K §8, §9; C §5.2 | festive GUM lights at night |
| **4B** | Grand Palace, Faceted Chamber, Terem, Senate, Arsenal, Armoury, Patriarch's Palace, State Palace, Tsar Cannon and Bell | K §3.5–§5 | muzzle direction: look at a photograph |
| **4C** | Bolshoi, Maly, Metropol, TsUM, the fountain and the square between them | C §3.1–3.4 | quadriga: the horse kit of Petersburg |
| **4D** | Christ the Saviour, Patriarch bridge, Peter the First | C §6.1, §6.2, §6.4 | 922 parts in the map, 14 m too tall: own model; **far** |
| **4E** | VDNKh: about 20 pavilions by kit, Kosmos with Vostok and Buran, Stone Flower, wheel, hotel Kosmos | NE §2 | uses the kit of 3H |
| **4F** | Moscow City (19 towers), Bagration bridge, White House, SEV | SW §7, §8.2, §8.3 | glass by `landmark/glass.js`; cranes; **far** |
| **4G** | Tsaritsyno: palace, Bread House, Opera House, bridges, gates, fountain, ponds | SW §1 | bridges stand in the ravine: several bases |
| **4H** | Kolomenskoye: Ascension, Dyakovo, Kazan church, gates; wooden palace of Alexei | SW §2 | spot height for the knoll of Dyakovo to 3D's pipeline |

*Can go wrong:* eight agents at the picture slots: studio first. 4D and 4F are the heaviest models: triangles by level are checked before the city picture. At the end 1A's card of Moscow gets its real picture and the text «вся Москва внутри МКАД».

### Wave 5 — The Moscow street

| agent | files | reads | result | tests | picture check |
|---|---|---|---|---|---|
| **5A data of houses** | `tools/enrich/*`, `tools/vw/buildings.py`, `docs/data-format.md`, **`public/data/msk/`** | `architecture.md` §2, §4.2, §10, §12 | `sr`, `sv`, `c2`, four classes, years from the lists; bake on the **second day** | tools tests; share of classes against §2.2 | classes in colours over the centre |
| **5B old houses** | `facade/{styles,plan,types}.js` and new `src/cities/msk/styles.js`, `facade/elements/msk/*` | §3.1–3.5 | Empire mansion with portico, wooden and half-stone houses, low trading houses, neo-Russian | `facade.msk` | Prechistenka, Ostozhenka, Pokrovka |
| **5C big houses** | `facade/modern/{constructivism,stalinist,contemporary}.js`, new `luzhkov.js`, `facade/elements/msk-modern/*` | §3.6–3.11 | Art Nouveau with glazed brick, constructivism, four kinds of Stalin houses, Luzhkov style | `facade.modern` | Tverskaya, Povarskaya, a settlement |
| **5D plates, signs, metro** | `signage/*` (kind `msk`), `src/cities/msk/signage.js`, metro entrances in `props/*`; pavilions as landmark rows | `street.md` §3–5, §10.1; C §14 | figured blue plates, Moscow chains, red М with rings, five kinds of entrance, pavilions | `signage` | a corner by day and night; Kropotkinskaya |
| **5E lamps and kerb** | `lamps/{catalog,geometry}.js` (types ML), `props/*` (bollards, stelae, barriers), `roads/{street,surfaces}.js`, underpasses `world/underpass.js`, steps and retaining walls | `street.md` §2, §6, §9, §10; `relief.md` §4.6 e | ten kinds of lamps, stone pavements, R and W cross-sections, **underpasses one can walk through** | `lamps`, `roads`, `underpass` | cross the Garden Ring on foot; Pyatnitskaya at night |
| **5F transport** | `sim/transit/*` (new models), `sim/vehicles/*` (taxi), `wires/*` | `life.md` §3, §4 | «Витязь-М», «Львёнок», electric bus, yellow and banded taxis, poles between the tracks | `transit`, `vehicles` | Chistye Prudy, Belorusskaya |
| **5G boulevards and statues** | `vegetation/*` (street trees, boulevard), landmark rows for the monuments | C §11A; `street.md` §11.3 | ten boulevards with 29 tier A monuments, Pushkin with his square in 6C | landmark | each statue against its photograph |
| **5H river** | `bridges/types.js` (Moscow), `sim/boats/*`, new `scripts/boats.mjs`, `embankments/materials.js`; landmark rows for bridges | `street.md` §7, §8; `life.md` §8; C §15; `scale.md` §5.7 | the bridges of the centre, piers, electric boats and restaurant ships; the boat plan baked for both cities | `boats`; Petersburg's first load falls | from the Patriarch bridge both ways |

*Side by side:* 5A first gives a table `id → class` as a sidecar, so 5B and 5C need not wait for the bake. 5D and 5E share `props/*`: 5D the metro folder, 5E the rest.
*Can go wrong:* shared façade code changes Petersburg (new elements in `msk` folders, hashes); near triangles over 4 M on wide avenues: count before and after; the boat plan is computed for Petersburg without a new bake of its chunks.

### Wave 6 — Inside the Garden Ring, all of it

Landmark rows. Also in the row: the tier B places of the same sections.

| agent | places | reads |
|---|---|---|
| **6A** | Zaryadye with the floating bridge, Varvarka with its churches and chambers | K §10 |
| **6B** | Lubyanka, Detsky Mir, Polytechnic Museum, Plevna chapel, Tretyakovsky gate, Epiphany cathedral, Trinity in Nikitniki, Synodal printing house | C §4 |
| **6C** | Duma, National, hotel Moskva, Telegraph, Dolgoruky, mayor's house, Savvinskoye, Eliseevsky, Pushkin square, Art Theatre | C §3.5–3.7, §8 |
| **6D** | Lenin Library, Pashkov house, Pushkin Museum, old University, House on the Embankment, Red October, GES-2, Pertsova house | C §5, §6 |
| **6E** | Old Arbat, New Arbat, Melnikov house, Vakhtangov theatre, Praga, Tsoi wall, house with knights, Okudzhava | C §9 |
| **6F** | Tretyakov Gallery with its lane, Marfo-Mariinsky convent, GES-1, Novokuznetskaya; Mayakovsky square with hotel Peking and the concert hall | C §7, §8.7 |
| **6G** | Houses of character, west: Ryabushinsky, two Morozovs, Kekushev, Derozhinskaya, Mosselprom, Narkomfin, Conservatory, TASS, Prechistenka 12, Italian embassy | C §11 |
| **6H** | North and east: Nikulin circus, Sanduny, Tsentrosoyuz, Perlov tea house, Yusupov palace, Nirnsee house, house with animals, Orphanage, Petrovsky passage, three monasteries | C §11, §12 |

*Can go wrong:* eleven to fourteen models an agent: order inside a row is that of the index; what is not reached is named in the report and goes to wave 9. Doubles with class fronts of wave 5: `meta.replaces`.

### Wave 7 — To the Third Ring

| agent | places or files | reads |
|---|---|---|
| **7A** | Komsomolskaya square: Leningradsky (from Petersburg's Moskovsky), Kazansky, Yaroslavsky, metro pavilion | NE §3 |
| **7B** | Belorussky, Kievsky with its glass shed, Paveletsky, Rizhsky; Kursky | NE §4.3, §9; SW §8.5, §11 |
| **7C** | Novodevichy with the pond and cemetery, Donskoy, church in Khamovniki, Catholic cathedral | SW §5, §6, §8.7 |
| **7D** | Gorky Park gate, Crimean bridge, Gagarin, Academy of Sciences, Shukhov tower, House of Music and Swissotel, new Tretyakov | SW §8, §10, §11 |
| **7E** | Mosque, Army Theatre, Yelokhovo, Catherine Palace, St Nikita, Zuev club, house on legs, lace house, hippodrome | NE §4, §9, §10 |
| **7F** | Novospassky, Krutitsy, Andronikov, Rogozhskoye | NE §5 |
| **7G** | Victory Park, Triumphal Arch, Borodino panorama, Borodinsky and Khmelnitsky bridges | SW §8.6, §9, §13.2 |
| **7H streets to the Third Ring** | `facade/elements/msk*`, `src/cities/msk/{styles,streets}.js`, `roads/*` (Third Ring, tunnels as dark portals, noise screens) | `architecture.md` §2.2, §3.8, §3.9; `street.md` §2 (R, W, B, C) |

*Check of 7H:* twelve random places between the rings beside twelve in Petersburg of the same kind; the reviewer names what is poorer. *Can go wrong:* the Shukhov tower and other lattices flicker: line width by distance, as with the fences.

### Wave 8 — To the MKAD

| agent | places or files | reads |
|---|---|---|
| **8A** | "Kremlin in Izmailovo" by its wood kit, five hotel towers, Izmailovo island | NE §6 |
| **8B** | Kuskovo with grotto and park, Ostankino palace and Trinity church, Kuzminki | NE §1.2, §1.3, §7 |
| **8C** | Northern river terminal, Triumph Palace, Petrovsky palace, VTB, Lukoil and VEB arenas | NE §10, §11 |
| **8D** | Fili church, Zhivopisny bridge, National Space Centre, Medvedkovo, Rostokino aqueduct, Sokolniki church, Rusakov club | SW §12, §13; NE §8, §12 |
| **8E series I** | new `facade/modern/series/*` (П-44, П-44Т, П-3, КОПЭ, И-209А, II-68, П-46) | `architecture.md` §4, §6 |
| **8F series II** | `facade/modern/{khrushchev,soviet_modernism}.js` (II-18, II-49, 1-515, 1-510, II-29, 1605), new towers `ext/msk-tower-new` (about 45) | `architecture.md` §4; NE §14; SW §13 |
| **8G edge and rails** | `far/outer.js` counterpart `src/cities/msk/outer.js`, MKAD and interchanges, railways, MCC stations, surface metro | `scale.md` §3.1, §8.3; NE §13; `life.md` §4 |
| **8H districts** | `yards/*`, schools, kindergartens, garages, playgrounds, forest parks in `vegetation/*` | `architecture.md` §5, §7; `street.md` §11.4 |

*Check:* a row of П-44 beside a photograph must be told from П-3 by the reviewer; from 400 m over Yasenevo and Mitino; triangles per tile. *Can go wrong:* joint patterns shimmer far away (baked into the mid texture); forests as single trees: use the forest layer. **Photographs of six series are missing: fetch them slowly before the wave.**

### Wave 9 — The second row, and life

| agent | work | reads |
|---|---|---|
| **9A** | tier B inside the Garden Ring, 44 places, and what 6A to 6H left | C §11, §11B |
| **9B** | tier B to the Third Ring, 39 | NE §15A, SW §13A |
| **9C** | tier B in the north and east, 41 | NE §12, §14, §15A |
| **9D** | tier B in the south and west, 21; parks and estates | SW §12, §13, §13A |
| **9E people** | `sim/people/*` content of Moscow, animals, birds, scooters | `life.md` §2, §6, §7 |
| **9F sound** | `audio/*`, `scripts/pack-voices.py`, `public/data/msk/voices/` | `life.md` §11; chimes K §2.2; free recordings only |
| **9G cards, walks, map** | `cities/msk/landmarks-info.json`, `src/cities/msk/walks.js`, places of the map | `landmarks-index.md`, dossiers |
| **9H New Year and night** | `src/cities/msk/{festive,salute}.js`, floodlights of the landmarks | `life.md` §10, §12; K §7.2, §11; C §16 |

The 177 places of tier C need no model: height, colour, roof and name are put in by 1G, 3D and 5A.

### Wave 10 — Acceptance

| agent | work |
|---|---|
| **10A speed** | triangles and draw calls at 30 poses in both cities, memory over a flight across the city, slices of uploads |
| **10B robots** | `npm run robot` through all rings: gaps in the ground, blocked passages, floating things, bridge joints |
| **10C eye, centre** | every tier A place of ring S beside a photograph; repairs the ten worst |
| **10D eye, outside** | the same for T and M |
| **10E Petersburg** | full comparison with wave 0, first load, old links, settings, phones |
| **10F publishing** | `scripts/{bundle,host-build}.mjs` with `--city`, licences (OSM ODbL, Copernicus, GEDTM30, ICESat-2, housing register CC BY), credits page, `README.md`, `CLAUDE.md` |

## 5. What can go wrong with the whole

1. **Relief on real graphics cards.** Proven only in software. First real start is the owner's after wave 1 with `?relief=1`; until it is seen, relief can be switched off by the manifest.
2. **Size of the repository.** Every full bake costs about 137 MB for ever. Bake all of Moscow at most three times in the plan (waves 3, 5, 8); between them only windows that changed.
3. **Interchanges** (3 to 9 % of the joints step by more than 3 m today): 2D must be finished before 3D bakes.
4. **Too many models at the start.** 277 of tier A and 352 of tier B: start tables by cells before wave 3; first load ≤ 27.3 MB is a test, not a wish.
5. **Photographs.** Commons answers 429 after a few files; many objects are marked "not verified". The coordinator fetches one a minute between the waves; an object without a photograph is reported, not invented.
6. **The centre has no years.** Half of its houses are classed by lists and neighbours; a wrong mansion is worse than a plain house: on doubt `eclectic`, low.
7. **Living city.** Sources of December 2026 say what stands (SW §14, NE §17). Look again before publishing.

## 6. Questions for the owner

1. The halls of the metro (Маяковская, Комсомольская, Площадь Революции) as places one can walk into? Not planned; they are among the most famous rooms of the city.
2. Shukhov tower and Bagration bridge whole, although one is being taken apart and the other rebuilt? Planned: whole.
3. Main gate of the Zoo: as it stands now (bare arch behind a fence) or as people remember it? Planned: as now.
4. Moscow's data in the repository (about 137 MB for each full bake) or beside it, fetched by a command?
5. Minin and Pozharsky, Worker and Kolkhoz Woman as sculptures made for this project, like the statues of Petersburg, or from the kit?
6. Rental scooters in Moscow too (season 1 April to 30 November)?
7. Fireworks on New Year's night on by default?
8. The hymn at 0, 6, 12 and 18 from the Spasskaya tower: the melody may need a licence. Planned: quarter-hour chimes only.

## 7. Who builds which place of tier A

Made by a script from the index; number of the index in front. All 277 have an owner.

| agent | places |
|---|---|
| 1H | 1 kremlin-walls · 38 spasskaya · 84 Троицкая · 184 Кутафья · 214 Боровицкая · 242 Беклемишевская · 249 Царская · 279 Водовзводная · 288 Угловая Арсенальная · 338 Никольская · 342 Сенатская |
| 2F | 3 st-basil · 54 minin-pozharsky · 130 lobnoye |
| 2G | 2 red-square · 6 mausoleum · 19 historical-museum · 89 resurrection-gate |
| 2H | 18 dormition · 26 archangel · 33 annunciation · 41 ivan-great |
| 3E | 91 Московская хоральная синагога · 100 Климента папы Римского · 113 menshikov · 128 Всех Святых на Кулишках · 152 Воскресения Христова в Кадашах · 157 Иоанна Воина · 166 Рождества Богородицы · 183 Большое Вознесение у Никитских ворот · 188 Софии Премудрости Божией в Средних Садов · 213 Англиканская церковь Святого Андрея · 215 Кафедральный собор Святых Петра и Павла · 245 Николая в Пыжах · 251 вмч. Никиты · 280 Григория Неокесарийского в Дербицах · 282 Космы и Дамиана на Маросейке · 283 Николая На Берсеневке В Верхних Садовник · 285 Скорбященская церковь · 287 Троицы Живоначальной в Листах · 335 Илии Пророка Обыденная · 337 Николая в Звонарях · 340 Рождества Богоматери · 343 Симеона Столпника за Яузой · 425 Колокольня Троицы в Серебряниках · 430 Успения Богородицы на Могильцах · 510 Николая "Красный звон" · 515 Троицы Живоначальной · 658 Владимира равноапостольного в Старых Сад · 671 вмч. Феодора Стратилата |
| 3F | 47 ukraina · 80 leningradskaya · 82 kotelnicheskaya · 92 kudrinskaya · 129 krasnye-vorota · 131 mfa |
| 3G | 5 luzhniki · 11 msu · 34 sparrow-hills · 160 luzhniki-metro-bridge · 253 Дворец гимнастики Ирины Винер |
| 3H | 9 ostankino-tower · 24 worker-kolkhoz · 50 vdnh-pavilion-1 · 72 conquerors-of-space · 349 vdnh-arch · 350 fountain-druzhba |
| 4A | 20 gum · 36 kazan-moscow · 42 unknown-soldier · 74 manege · 284 zhukov · 419 manezhnaya · 667 km-zero |
| 4B | 16 tsar-cannon · 29 grand-palace · 30 facets · 49 senate |
| 4C | 4 bolshoi · 37 maly · 101 metropol · 189 tsum |
| 4D | 7 cathedral-saviour · 83 peter-monument · 187 patriarch-bridge |
| 4E | 133 hotel-kosmos · 220 solntse-moskvy · 293 vdnh-pavilion-58 · 351 fountain-stone-flower · 432 18 «Беларусь» · 433 vdnh-kosmos · 520 vdnh-pavilions · 521 66 «Узбекистан» · 678 vostok |
| 4F | 12 moscow-city · 23 white-house · 81 bagration · 673 sev |
| 4G | 63 tsaritsyno-palace · 107 tsaritsyno-small · 137 khlebny-dom · 523 Малый · 525 tsaritsyno-fountain · 526 Средний дворец · 527 tsaritsyno-bridges |
| 4H | 17 kolomenskoye-ascension · 106 kolomenskoye-estate · 134 alexei-palace · 292 Казанская церковь · 352 dyakovo · 522 Водовзводная башня · 524 Передние ворота · 676 Колокольня церкви Георгия |
| 5D | 180 Кропоткинская · 208 Красные Ворота, south · 503 Арбатская |
| 5G | 98 boulevards · 211 Alexander II · 212 «Дети — жертвы пороков взрослых», Болотн · 240 Engels, Пречистенские Ворота · 241 Lermontov, Красные Ворота · 278 Rachmaninov, Strastnoy · 289 Lenin, Калужская площадь · 329 Griboyedov, Чистые пруды · 330 Repin, Болотная площадь · 331 Timiryazev, Никитские Ворота · 332 Vysotsky, Strastnoy · 345 Brodsky, Новинский бульвар · 412 A. N. Ostrovsky, Малый театр · 413 Chekhov, Камергерский · 414 Khachaturian, Брюсов переулок · 415 Sholokhov, Гоголевский · 416 Shukhov, Сретенский / Тургеневская · 417 Vorovsky, Кузнецкий Мост / Б. Лубянка · 504 Chernyshevsky, Покровский бульвар · 505 Stanislavsky and Nemirovich-Danchenko, К · 516 Primakov, Смоленская-Сенная · 517 Shaliapin, Новинский бульвар 25 · 653 Gogol by N. Andreev · 654 Gogol by N. Tomsky, Гоголевский · 655 P. Tretyakov · 656 Plisetskaya, Б. Дмитровка · 657 Yesenin, Tverskoy · 664 Жеглов и Шарапов, Петровка 38 · 672 Kalashnikov, Оружейный сквер |
| 5H | 97 Большой Москворецкий · 116 Большой Каменный · 243 Большой Краснохолмский · 244 Большой Устьинский · 286 Троицкий · 514 Третьяковский |
| 6A | 76 zaryadye · 422 Знаменский собор |
| 6B | 57 lubyanka · 103 polytech · 151 Богоявленский собор · 167 Церковь Троицы в Никитниках · 247 Памятник героям Плевны · 250 detsky-mir · 512 Синодальная типография · 670 tretyakov-gate |
| 6C | 27 МХТ · 53 duma · 79 national · 90 moskva-hotel · 185 pushkin-square · 186 dolgoruky · 334 eliseevsky · 341 savvinskoye · 344 telegraph · 666 mayors-house |
| 6D | 13 gmii · 70 lenin-library · 99 pashkov · 112 embankment-house · 127 red-october · 333 pertsova · 421 ges-2 · 426 mgu-mokhovaya |
| 6E | 21 arbat · 75 vakhtangov · 102 new-arbat · 164 melnikov · 428 praga · 429 tsoi-wall · 508 Дом Пороховщикова · 662 Дом с рыцарями, Арбат 35 · 668 Окуджава |
| 6F | 10 tretyakov · 117 Гостиница «Пекин» · 159 mayakovsky-square · 165 marfo-mariinskaya · 179 Новокузнецкая pavilion · 290 Mayakovsky · 336 Концертный зал Чайковского · 424 Колокольня Иоанна Предтечи под Бором · 660 ГЭС-1 имени Смидовича · 661 Дом Демидовых |
| 6G | 158 Посольство Италии · 169 narkomfin · 246 a-morozov · 281 Дом Моссельпрома · 339 z-morozova · 423 Кекушева · 427 ryabushinsky · 431 Дерожинская · 511 Пречистенка 12 · 513 ТАСС · 665 Консерватория |
| 6H | 104 Цирк Никулина · 153 sretensky · 154 Центросоюз · 182 rozhdestvensky · 216 Сандуновские бани · 248 sklif · 418 «Чайный дом» Перлова · 420 vysoko-petrovsky · 506 Дворец Юсуповых · 507 Дом Нирнзее · 509 Дом с животными · 659 Воспитательный дом · 663 rossiya-house · 669 Петровский пассаж |
| 7A | 31 leningradsky · 52 kazansky · 144 komsomolskaya-metro · 348 yaroslavsky |
| 7B | 43 belorussky · 44 kievsky · 55 paveletsky · 62 rizhsky |
| 7C | 14 novodevichy · 48 catholic-cathedral · 58 donskoy · 146 khamovniki-church |
| 7D | 28 gorky-park-gate · 39 shukhov-tower · 61 crimean-bridge · 118 gagarin · 155 red-hills · 170 Свиссотель Красные Холмы · 677 ras |
| 7E | 25 mosque · 85 yelokhovo · 145 army-theatre · 156 catherine-palace · 168 zuev-club · 252 nikita-basmannaya · 518 begovaya-34 · 519 azhurny-dom · 674 hippodrome |
| 7F | 105 novospassky · 114 andronikov · 291 krutitsy · 347 rogozhskoye |
| 7G | 46 victory-park · 119 triumphal-arch · 217 Бородинский · 346 khmelnitsky-bridge |
| 8A | 132 izmailovo-kremlin · 219 izmailovo-island |
| 8B | 77 kuskovo · 86 ostankino-palace · 254 ostankino-trinity |
| 8C | 8 lukoil-arena · 35 triumph-palace · 45 veb-arena · 136 petrovsky-palace · 147 river-terminal · 675 vtb-arena |
| 8D | 67 zhivopisny-bridge · 115 fili-church · 135 space-centre · 190 rusakov-club · 191 rostokino-aqueduct · 218 sokolniki-church · 434 medvedkovo |
