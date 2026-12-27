# Relief of Moscow: the ground and how the engine gets it

Marks: S sourced (link), D counted in data, V seen on a picture, C computed, N recalled standard, E estimate. Heights are metres above sea (EGM2008; the Moskva at the Kremlin reads 119.8 to 120.1 in Copernicus and is published as about 120, so no datum shift is applied). Everything below was made outside the repository; nothing in the repository was changed.

Beside this file: `relief.vwz` (the proposed game file, 2.12 MB), `relief-grid.npz` (the 10 m grid, land and water, cm), `relief-hillshade.png`, `relief-before-after.png`, `relief-proof.png`, `relief-src/` (all scripts, the proof page in `proof/`).

## 1. Decisions

1. **Data.** Bare ground of the whole MKAD with about 3 km of margin, derived from Copernicus GLO-30, GEDTM30, OSM and ICESat-2. One tile (N55 E037) covers all of it.
2. **One lattice of 25 m for the whole city, one file of 2.1 MB**, loaded at start; heights between posts are linear in fixed triangles. No streaming of relief, no second level.
3. **Flat frame.** The simulations, the player, collision, audio and all distances keep today's coordinates: y = height above the local ground. The vertex stage adds the ground: `y_drawn = y + H(x, z) - H(camera)`. It is a vertical shear: walls stay vertical, plan positions do not change, the camera needs no change on foot.
4. **Ground-like meshes are cut on the lattice in the worker; rigid things (houses, landmarks, bridges) are "pre-cancelled" in the worker** so that the shader puts their horizontals back exactly.
5. **Petersburg**: no `relief` in its manifest, so no shader string, buffer or triangle changes. Pixel-identical by construction, to be confirmed by test 9.1.
6. The riskiest point is proven (section 6): the flat frame gives the same picture as true heights, to 0.004 of 255 grey levels on average.

## 2. Data

### 2.1 Sources and licences

| Set | Use | Licence, what we must print |
|---|---|---|
| [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/), tile `Copernicus_DSM_COG_10_N55_00_E037_00_DEM` (30.7 MB) | the surface, main source | free to reproduce, distribute, adapt (S, `eula_F.pdf` in the tile). Notice: "produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved", and the sentence that the organisations in charge of the Copernicus programme do not incur any liability for any use of it. No hint of endorsement |
| [GEDTM30 v1.2](https://zenodo.org/records/18887460) (a terrain model by machine learning, 30 m) | ground in woods, cap on open land | CC BY 4.0: name the authors and the change |
| ICESat-2 ATL08 through [OpenAltimetry](https://openaltimetry.earthdatacloud.nasa.gov/) | 16 708 laser ground points of 16 dates; fit and check | NASA open data; cite the product |
| OpenStreetMap | footprints, woods, water, walls, bridges, 17 spot heights | ODbL, as the rest of the bake |

No free airborne laser survey of Moscow turned up in the sources opened; the search was not exhaustive. GEDTM30 alone is not enough: it keeps 1.1 to 1.4 m of the built blocks and 4.8 m of the woods (D).

### 2.2 How the ground is derived (`dtm.py`, `water.py`, `compose.py`, `deliver.py`)

1. Both models are resampled on 10 m posts; cover of houses, woods, water, roads and bridges is rasterised from OSM.
2. The canopy is taken off with a formula fitted on the laser (cover, wide cover, difference of the two models). Open cells are capped at GEDTM30 + 1.2 m, which removes trees the map lacks and keeps knolls.
3. A weighted surface from 600 m down to 26 m, five passes; points above it lose weight in built blocks; water, shores and bridges have none, so the land is carried across the river from its banks. What is left of roofs and cars (0.6 m) is fitted and removed.
4. Laser points outside dense blocks and 17 spot heights from OSM enter as heavy observations.
5. Water: the regulated river is flat between its dams; ponds take the median of the surface model, lowered under their shore where trees raised it (751 of 1 169 ponds); streams fall monotonically along the OSM lines.
6. Shores without a wall or a road within 20 m come down to the water; walled ones keep the height of the bank.

Water levels used: Rublyovo to Karamyshevo 124.8 (C), Karamyshevo to Perervinsky dam **120.0** (S "about 120", and C), below it 113.0 (C), below Trudkommuna 111.5 (C), Khimki reservoir **162.0** (S 162.11; the satellite saw 159 at low water), canal between locks 7 and 8 142 (C), Yauza below the Syromyatniki lock 120.0 (E), Borisovsky pond 128.5, Tsaritsyno lower 132.5, Serebryano-Vinogradny 135.0 (C).

### 2.3 Accuracy

Against the laser points of 1 km blocks that were **not** used (difference grid minus laser, metres; NMAD = robust standard deviation):

| Cover | points | Copernicus as is: median / NMAD | GEDTM30 | **our ground** |
|---|---|---|---|---|
| all land | 7 810 | +2.89 / 3.94 | +0.96 / 2.89 | **+0.30 / 1.76** |
| open | 1 251 | +0.88 / 1.63 | -0.25 / 1.46 | **-0.07 / 1.13** |
| houses on 5 to 20 % | 2 213 | +2.69 / 3.30 | +1.17 / 2.61 | **+0.68 / 1.54** |
| houses on 20 to 40 % | 1 080 | +2.56 / 3.15 | +1.44 / 2.83 | **+0.22 / 1.80** |
| woods | 1 129 | +14.09 / 7.55 | +4.76 / 5.62 | **+0.73 / 3.43** |

The filter's settings were chosen by looking at these same points (some ten variants), so the last column is a little flattering; the fit itself never saw them.

In blocks with more than 40 % of houses many "ground" returns are roofs, so the laser says nothing there.

Against published heights, with a grid that saw none of them (44 points: OSM survey points, benchmarks, barrow surveys, hill tops, weather stations, airfields and helipads):

- **All 44: median -0.26, NMAD 4.6, RMS 19.7 m.** The RMS is made by 11 values that I set aside **after** seeing the errors, for these reasons: three fuel stations (tag 15 to 31 m over both models), a GPS point 263.1 (both models 176 to 177), "256" on a shop (models 194 to 195, laser 191), "203" on a building (the laser on its roof reads 201, the ground is 156), a helipad 21 m over the ground (E: on a roof, not confirmed), three excavations (tag 207 to 209, laser within 100 m 216 to 219), and a "peak 170" at Dyakovo.
- **Dyakovo is also a fault of ours**: both models read 153 to 157 on that knoll, the check grid 144. Knolls narrower than about 100 m on open land lose up to 10 m; the pipeline needs a short list of such hills (Dyakovo, Krylatskoye, burial mounds) as extra spot heights.
- **The other 33: median +0.03, mean +0.28, NMAD 2.9, RMS 3.6 m; 22 within 3 m, 27 within 5 m; worst +7.6 m (in a wood).** All 44 values are printed by `checkpub.py`. Sources: OSM `ele` tags; [aif.ru](https://aif.ru/moscow/nemyslimye_vysoty_gde_nayti_v_moskve_znamenitye_sem_holmov) (254.6); [GHCN station list](https://www.ncei.noaa.gov/pub/data/ghcn/daily/ghcnd-stations.txt); [OurAirports](https://davidmegginson.github.io/ourairports-data/airports.csv). Most OSM tags carry no source of their own.
- Examples, published / grid: highest point of Moscow 254.6 / 254.6; benchmark in Bitsa 230.2 / 230.0; Borovitsky hill 145 / 143.5; Vorobyovy Gory 200 / 197.8; Khodynka 153 / 155.9; Tushino airfield 128 / 126.9; survey point 161.1 / 163.0; weather station VDNKh 156 / 151.8 (other sources give 147).

The delivered grid also contains 17 of these points, so it is a little better at them. Spot values of it: Red Square 144.9, Ivan the Great 145.7, Kremlin embankment 129.4 (E: about 3 m too high, the hill leaks into the narrow road), Sofiyskaya embankment 126, Lubyanka 152, Taganka 142, Luzhniki 124, viewpoint of Vorobyovy Gory 179 at the brink and 198 at the university, Poklonnaya 169, Ostankino tower 160, VDNKh 146, Tsaritsyno palace 159, Krylatskoye floodplain 126.

Seen on the hillshade (V): the river terraces, the brink of Vorobyovy Gory, the Setun, Yauza, Skhodnya, Ramenka and Tsaritsyno valleys, Teply Stan; houses, stadium and motorway decks are gone. Not in the data: walls and terraces finer than 25 m, road cuttings and underpasses, the exact foot of the Kremlin wall.

### 2.4 What the relief means for the city (D)

| | p50 | p90 | p99 |
|---|---|---|---|
| ground range under one house, whole MKAD (147 747) | 0.44 m | 1.72 | 4.42 |
| same, Garden Ring (10 733) | 0.37 m | 1.20 | 3.04 |
| same, houses longer than 120 m (11 340) | 1.61 m | 4.14 | 8.14 |
| slope along streets, all classes | 1.0 to 1.1 % | 2.8 to 3.2 % | 5.5 to 6.3 % |
| height range inside a 250 m tile | 6.6 m | 14.1 | 27.1 |
| river bank over the water, centre, walled | 6.2 m | - | 10.7 (p95) |

23 % of the houses have more than 1 m under them, 7.5 % more than 2 m, 1.4 % more than 4 m. So steep plinths are a detail for one house in four, not the rule.

## 3. Three ways compared

| | A. True heights everywhere | **B. Flat frame, relief in the vertex stage (chosen)** | C. Hybrid: true frame, static meshes baked, moving things converted |
|---|---|---|---|
| Idea | every builder and every simulation works in metres above sea | section 1.3 | workers bake heights, simulations stay flat and add H when they write a matrix |
| Code that must learn the ground | everything: 62 lines of `heightAt`, 145 of `waterLevel` / `curbHeight`, 78 of camera height, some 390 of a local curb; every "0 = road" in the sims | about 25 files (section 5) | the static builders, every instance writer, every CPU test that mixes a sim object with the world |
| Collision, walking, sight rays | rewritten or offset per segment | unchanged; tops and roofs of rigid things offset once | two frames on the CPU at the same time: the source of endless small faults |
| Petersburg | new code runs in it | untouched | partly touched |
| GPU | nothing | 3 `texelFetch` per vertex (12 more where a ground normal is wanted) | nothing |
| Triangles | cut ground, as B | cut ground: x1.4 to 2.3 on the ground mesh | as B |
| Precision | y up to 260 m: fine | fine, camera-relative | fine |
| Weak point | size of the change | hand-written shaders need a line each; world-space effects see a view angle off by the slope | two frames |

B wins because the city was written on "y = 0 is the road" everywhere, and a vertical shear is the one transformation under which all of that stays true.

## 4. The design

### 4.1 The field

- `H(x, z)`: posts every 25 m on multiples of 25 m from the city origin (so tile borders, 250 m, carry posts); in a cell with fractions u (east), v (north): `u >= v: a + (b-a)u + (d-b)v`, else `a + (c-a)v + (d-c)u`, with a south-west, b south-east, c north-west, d north-east. The same function in the pipeline, the workers, the main thread and GLSL. CPU and GPU agree to 0.04 mm (test, 65 536 points).
- Why 25 m: against 10 m it differs by 0.12 m RMS (p99 0.48), the laser sees no difference (NMAD 0.96 against 0.92 on points in the fit), and the whole city fits one texture below 2048 a side.
- Second channel `drop(x, z)` = land minus water level, near water only. In the flat frame **the water stands at `-drop`**; Petersburg's constant is 2.6.

### 4.2 File `public/data/<city>/relief.vwz` (gzip JSON like all baked files; `manifest.relief = { file, step: 25 }`)

```
{ "v": 1, "e0": -19000, "n0": -23500, "step": 25, "w": 1441, "h": 1773, "unit": 0.02,
  "land": "<base64>",     // metres above sea / unit
  "drop": "<base64>" }    // land - water / unit, 0 farther than 60 m from water
```

Row 0 is the south. Residual of the planar predictor `q[i-1] + q[i-w] - q[i-w-1]` (first row and column: the neighbour), zigzag, all low bytes, then all high bytes. Measured: 2.12 MB packed, 13.6 MB as text, 64 ms to unpack and 78 ms to decode in Node (do it in a worker). As raw binary the same data would be 1.86 MB; the JSON wrapper is kept so that hosts without `.vwz` (`plainData`) keep working.

In memory: 5.1 MB per channel on the CPU, one `RG16UI` texture 1441 x 1773 = 10.2 MB on the GPU. 2 cm steps.

Alternatives measured: 10 m posts 6.4 MB for the city, or 10.8 KB a chunk with its margin; 20 m 2.1 MB (land only).

### 4.3 Main thread: `src/world/relief.js` (new)

`h(x,z)`, `drop(x,z)`, `waterY(x,z)` (= -drop, or `city.waterLevel` without relief), `grad(x,z)`, `patch(i,j)` for the workers, `cam` (H under the camera, set once a frame before rendering), the texture, `install()` (the shader patch), and the shifted culling. Without `manifest.relief`: `h = 0`, `waterY = waterLevel`, and `install()` is never called.

### 4.4 Shaders

`install()` runs before the first material compiles and changes three strings of `ShaderChunk` and one hook (the exact text is in `relief-src/proof/main.js`):

- `project_vertex`: `mvPosition = modelViewMatrix * p + viewMatrix[1] * (H(world.xz) - uReliefCam)`. Instances and batches are covered because three has already applied their matrix.
- `shadowmap_vertex`: `worldPosition.y += H - uReliefFix`.
- `clipping_planes_pars_vertex`: the declarations (every built-in vertex shader includes it).
- `ShaderLib.depth` (and `distance`): `#define VW_RELIEF_SHADOW_PASS`, which uses the constant `uReliefFix` (150 m) in place of `uReliefCam`.
- `Material.prototype.onBeforeCompile` gives the shared uniforms to plain materials; `core/shader.js applyExtensions` gives them to extended ones (an own `onBeforeCompile` hides the prototype's).

Varyings of the extensions (`vVwWorldPos`, `vFacWPos`, ...) stay in the flat frame, which is what dirt at the foot of a wall, puddles, lamp pools and snow want.

**Modes** (a define on the material): none = follow the ground; `VW_RELIEF_NORMAL` = tilt the normal by the smooth gradient (ground, paint, grass, far ground: no visible facets); `VW_RELIEF_WATER` = use `H - drop + 2.6` (water sheet, boats, wakes, pontoons, ice), so all of these keep their y = -2.6; `VW_RELIEF_ANCHOR` = H at the object's origin (fireworks, steam columns: a burst over a slope must stay round).

**Samplers.** The relief sampler is used only in the vertex stage. It does not count towards the 16 fragment units. Test at the exact limit (32 of 32 fragment units on SwiftShader, plus 1): links and draws right; three only prints "Trying to use 33 texture units". Set `renderer.capabilities.maxTextures = MAX_COMBINED_TEXTURE_IMAGE_UNITS` (32 or more by the WebGL2 standard) in `install()`. A second shadow program must not get a second relief sampler: the uniform is shared.

### 4.5 Shadows

Shadow maps are drawn and read in a frame fixed to the city (`uReliefFix`), not to the camera. So cascades 2 and 3, drawn on demand, stay right while the player walks up a hill, and the texel snap does not swim (tested: poses 2 and 3 use an old map). In `render/sky/cascades.js` only the centre changes: `groundY` becomes `groundY + H(camera) - uReliefFix` in the two places that build `_c` and `cy`; `h = camera.y - groundY` stays. Range along the light: `back` and `far` grow by the height range inside the cascade (tile table, 4.7). `facade/shadowCull.js` compares boxes in light space: shift them by H of their centre and widen by the tile's range.

### 4.6 What the workers do

`tasks/tiles.js loadChunk` puts a patch into every tile (`tile.h`: 36 x 36 posts, 300 m of overhang on each side, two channels, about 13 KB of JSON), so **every task that takes `tile.bytes` has the ground without a new argument**. New pure module `src/world/relief/field.js`: `fieldOf(tile)` (null without `tile.h`), `cut(mesh)`, `rigidify(positions, base)`, `buildingBase(tile, b)`.

**a) Things that follow the ground** (ground, street paint, kerbs, tram rails, fences, hedges, railings, far ground): cut along the lattice lines x, z and the diagonal; `clipTrianglesByLevels` in `geom/clip.js` does it watertight. Not cutting is visibly wrong (last column of `relief-proof.png`: 10 to 28 % of the pixels). Cutting the finished triangles is too dear; cut **polygons by cell**, then triangulate each piece:

| Triangles per tile, trial bakes (D) | today | finished mesh cut at 10 m | at 25 m | polygons cut at 25 m (counted by merging) |
|---|---|---|---|---|
| ground near, centre / outside | 4 624 / 1 065 | 54 853 / 30 757 | 19 819 / 9 100 | **6 657 / 2 425** |
| ground mid | 2 377 / 543 | 45 719 / 26 446 | 15 169 / 7 339 | **4 130 / 1 624** |
| street paint | 4 736 / 1 266 | 23 090 / 11 690 | 10 928 / 4 876 | **8 017 / 2 813** |

Inside the radii of "high" (600 and 2 000 m: about 25 near and 175 mid tiles, not all in view) this adds at most 0.45 M triangles to the 4 M budget in the centre (C). Far ground: 2, 8, 50 or 200 triangles a tile so that it stays within 2 m of the lattice: 23 on average, 0.59 M for the whole 36 x 44 km, 1.40 M at 1 m; with skirts of 3 m between tiles of different fineness.

**b) Rigid things** (houses with roofs, signs, facade lamps, plates, drainpipes; landmarks; bridges): after the builder, `y += base - H(x, z)` at every vertex, where `base` is the height of their zero. The shader adds H back and the result is exact, also inside large triangles, and shadows need no special material. Texture courses need one more thing: brick, slabs and photo textures use world y as a coordinate, which now slopes against the wall; there use `VW_ABS_Y(y) = y + H(x,z) - uReliefFix`, passed as a varying (`facade/material.js` 810, 834, 1074; `landmark/material.js`; `far/material.js` 171, 180). Without relief the macro is `y`.

**c) House on a slope.** Let r = highest minus lowest ground under the footprint.
- r <= 0.6 m (61 % of the houses, D): the ground floor absorbs it: below the first-floor band the offset fades from "follow the ground" at y = 0 to "rigid" at the band. No plinth, every door at the pavement.
- r > 0.6 m: `base` = highest ground - 0.6 m, the rest is plinth down to the lowest ground - 0.3 m, in the plinth material of the style class. A door higher than 0.2 m over the pavement gets steps (0.15 m each, up to 5) from the facade system; higher than 0.75 m the door and the shop window move to the next bay uphill.
- r > 2.8 m (3.5 % of the houses) on a street front: the plinth gets cellar windows, or is a real extra storey where the OSM levels allow it.
- Houses over 60 m with r > 1.5 m: split the base at the section joints (`parts`, or every 24 to 36 m on Soviet slabs), so the roof steps as real blocks do.

**d) Embankments and retaining walls.** The river needs nothing new: `embankments/build.js` puts the wall foot at `-drop(x,z) - BED_DEPTH` in place of `waterLevel - ...`; the height of 5 to 8 m comes from the data, and the wall must be banded (granite courses to 3 m, then a slope or a second wall; see the street bible). Unwalled shores already come down to 0.45 m over the water. OSM holds 4 779 retaining walls, 900 embankments, 516 earth banks (D): the lattice cannot step, so a retaining wall is drawn as a wall of its tagged height or, without one, the difference of H at 8 m to either side, 0.6 to 5 m (E), with a railing on top.

**e) Steps** (`highway=steps`): treads of 0.15 m; the tread at arc s stands at `round(H/0.15)*0.15 - H(x,z)` in the flat frame. Collision needs nothing: the walker follows the slope.

**f) Bridges.** A deck is a rigid thing with its own profile: absolute height `lerp(H(end 1), H(end 2), s/L) + rise(s)`, flat frame = that minus H(x, z). With the node heights of `scale.md` 8.3: `az` then holds **absolute** centimetres, solved in the pipeline with the same H, and the one shared `deckHeight(b, s)` subtracts H at the point. `DeckProfile` users: `ground.js:225`, `geom/terrain.js:902`, `roads/street.js:365`, `bridges/build.js:163,299`, `bridges/draw.js:138,184`, `sim/nav/heights.js`, `core/geo.js:368`. Clearance over water uses the pool level (120.0), not -2.6. Slope limits in `tools/vw/bridges.py` must include the difference of the ends.

**g) Landmarks.** The anchor's H is the model's zero; the build step applies `rigidify`. A model may give `meta.base` (metres above sea) and `meta.pad` (polygon the pipeline flattens: stadium field, terrace of the cathedral, Red Square trading rows). Long things (Kremlin wall, Tsaritsyno bridges, park walls) declare `relief: 'follow'` or give several bases. Each model on a slope must bring its plinth down to `H(lowest) - H(anchor)`; the kit gets `env.groundAt(x, z)`.

### 4.7 Culling

three tests spheres in the flat frame. With relief, `Frustum.prototype.intersectsSphere` and `intersectsBox` are wrapped: centre moved by `H(centre) - ref`, radius widened by the height range of the tiles it touches (table of 250 m cells made at load; for r < 15 m simply + r/2). `ref` is H(camera), or `uReliefFix` while the shadow pass runs (wrap `renderer.shadowMap.render`). Three systems have their own plane tests and need the same line: `sim/traffic.js:255`, `sim/transit.js:163`, `sim/carriages.js:143`.

### 4.8 Player, flight, camera

On foot nothing changes. In `player/motion.js fly()` add `y += H(before) - H(after)` so that flight keeps its true altitude and does not ride over the hills. Swimming reads `waterY(x, z)`. The altitude in the HUD shows y (over the ground); the map card may show metres above sea.

### 4.9 Water

One plane becomes a sheet per tile, made from the water polygons grown by 0.5 m and cut on the lattice (`VW_RELIEF_WATER`), plus a far sheet for the big waters. The mirror plane stands at the level W of the water nearest to the camera, in the drawn frame `W - H(camera)`; water at another level by more than 0.3 m falls back to the sky reflection it has with mirrors off. `water/material.js` must take its world position after the shift (it feeds `uReflMatrix`), and `reflection.js` render with `uReliefCam` unchanged (same x, z). Karamyshevo, Perervinsky and the lock gates are steps in `drop` between two posts: draw the dam over them.

### 4.10 What stays approximate

- World-space effects that use `cameraPosition - worldPosition` (23 files: interior mapping, glass, wet film) see a vertical angle off by the slope between eye and wall: under 3 degrees along 98 % of the streets (D). Accepted.
- A car or a person is sheared, not turned: 4.5 m at 6 % is 0.27 m, invisible against a turn. Trams bend over a kink of up to 1.6 % (p90).
- Sight rays (`traffic/occlusion.js`) ignore hills: they only draw a little too much.
- Tunnels and underpasses do not dip.

### 4.11 As built (wave 1), where it differs from the text above

- The two uniforms are `uRelief` (texture) and one `vec4 uReliefK` = (ref, 150, unit, 2.6). `ref` is H under the camera in the picture and 150 while shadow maps are drawn, so no `VW_RELIEF_SHADOW_PASS` is needed. `unit` = 0 switches the hills off for a picture: only the scene of the world is drawn with them; tree impostors, the sky cube, wakes and full-screen passes use the same materials in scenes of their own and stay flat (`relief.scenes`).
- Two pieces of **fragment** code rebuild a world point from the view position and need its height over the ground: the sky seen past the houses (`render/sky/patches.js`) and the lamps (`world/lamps/light.js`). A varying `vVwReliefLift` carries what was added and `REBUILT` in `world/relief/shader.js` rewrites the two lines; a test fails when one of them changes in its file. The varying takes one of the free slots of every lit program.
- `tile.h` holds 35 x 35 posts, 6.6 KB of base64.
- A hand-written `ShaderMaterial` (class E below) includes `<vw_relief>` and adds `vwLift(world.xz)`; the uniforms come by themselves. Until it does so it is drawn at the height of the camera's ground.
- `?relief=1` hills on, `?relief=0` off, `?relief=test` hills and the self-test panel. At every start with hills the card reckons 8 192 heights before a shader is patched; when it is wrong the city stays flat and says so.
- The bake writes `manifest.relief` as soon as `relief.vwz` lies in `public/data/<city>/` (`tools/vw/manifest.py`); `"relief": {"on": true}` in `city.json` switches the hills on for everybody. `tools/relief.py all` was run once from the raw data: 200 s, the same heights as the delivered file at every post.
- Checked (software renderer only, no real graphics card yet): Petersburg on Nevsky and in a lane has the same picture, draw calls and triangles with and without this code, and no shader source of its own. Culling: 120 views with a 9 degree lens from five places in the centre lose nothing, while culling put 60 m off on purpose loses something in 17. three's own culling loses nothing there either: the centre is too gentle, so that the correction is needed is shown only by the unit test. Shadows: 200 m up Vasilyevsky Spusk (4.9 m of climb) in the sun, old maps against fresh ones differ in one pixel of 129 600. Look at both again on the slope of Vorobyovy Gory when it is baked (wave 3).
- Ground (1F): `cutPolygon(rings, step)` of `geom/clip.js` cuts a polygon before it is triangulated; `cut()` of `relief/field.js` finishes kerb faces, walls, decks, paint and banks. Neighbours get the same points on a common edge. The bed of the river lies at `waterY - 1.4`, river walls of `geom/terrain.js` go down to it, its `water` mesh lies at `waterY` in the default mode (not at -2.6 in the water mode). `embankments/build.js` is only cut: its feet are still at `waterLevel - 1.4` (2C); `simplifyLine(pts, tol, STEP)` gives every bank a vertex at each crossing, so a foot height per vertex is exact.
- Far ground (1F): no skirts between tiles. Two tiles take the same posts of their common border, so a tile of 2 triangles beside one of 50 stays closed. Tolerance 2 m inside, 0.7 m in tiles with a shore, 0.5 m along borders, where a tile of the tile system may lie beside it (`HILL_TOLERANCE` in `far/ground.js`).

## 5. Every consumer of a height

Counted by search over `src/` (appendix: each file and line). What each class needs:

| Class | Lines / files | Change |
|---|---|---|
| A `heightAt`, `surfaceAt` callers | 62 / 32 | none: the answer is in the flat frame. Inside `world/ground.js:98-240`: bed and water from `waterY`, decks minus H, roofs of rigid things kept as absolute planes minus H(x, z) |
| B `waterLevel`, `curbHeight` | 145 / 48 | `curbHeight`: none. `waterLevel`: to `waterY(x,z)` in `player/motion.js` (12 lines), `player/controller.js:248`, `weather/cover.js:333,355`, `sim/animals/sim.js:262`, `sim/birds.js:195,204`, `people/scenes.js:1652,1733`, `world/ground.js:61-63`, `geom/terrain.js:485,983,1011`, `embankments/build.js` (11), `barriers/decks.js:84,98`, `bridges/build.js`, `bridges/leaf*.js` (no drawbridge in Moscow: leave), `vegetation.js:186`. None in boats, wakes and the water system: water mode keeps -2.6 |
| C local curb constants | 388 / 195 | none |
| D camera height | 78 / 43 | none on foot. In flight y is the height over the ground below, which is what LOD and density rules want. `water/reflection.js:115`, `cascades.js:268`: sections 4.5, 4.9 |
| E own clip-space code in GLSL | 47 / 23 | one include `vw_relief` (a function that is 0 without relief) and one term each: `fireworks/torches.js:36,53`, `fireworks/batch.js:195-283` (anchor), `festive/steam.js:40,48` (anchor), `bridges/leafShader.js:120`, `vegetation/impostor.js:53`, `lamps/batch.js:385,402`, `water/material.js:50`, `boats/spray.js:38`, `boats/batch.js:670` (water), `animals/render.js:502`, `people/breath.js:43`. Leave: `sky/dome.js`, `sky/envmap.js`, `weather/particles.js` (camera-relative), normals only: `facade/material.js:832,833,1396`, `embankments/materials.js:186`, `roads/*Shader.js`, `hedges.js:356`, `gardenworks.js:435`, `lamps/light.js:423,470`, `people/render.js:1237`, `transit/service.js:376` |
| F code hung on the patched chunks | 12 / 9 | `core/shader.js` hands out the uniforms; the others insert after the chunk and keep flat-frame varyings. Check `bridges/leafShader.js:200` and `animals/render.js:500`, which set `mvPosition` themselves |
| G culling | 25 / 8 | section 4.7 |
| H `cameraPosition` | 39 / 23 | none (4.10), water excepted |
| I world y in fragment code | 28 / 11 | texture courses: `VW_ABS_Y`; dirt, puddles, lamp drop, snow: none |
| Far city | `far/build.js:407,515`, `far/ground.js:248-270`, `far/outer.js` | houses: `rigidify`, sink 1.0 to 2.5 m; ground: 4.6a; `outer.js` is Petersburg's: Moscow gets the lattice margin and a flat rim |
| 2D maps (lamp light, wakes, cover, snow) | - | none, they are indexed by x, z |
| Audio | `ambience`, `body`, `voices` | none |

## 6. Proof (`relief-src/proof`, picture `relief-proof.png`)

A page of its own with three.js 0.187 on the real slope of Vorobyovy Gory (1.6 km, 121 to 200 m) and on the Kremlin: cut ground, a street as a decal with polygon offset, 83 turned houses with plinths, 250 instanced and 250 batched posts, water sheet, a 2048 shadow map, fog. The same scene (A) with true heights in every vertex, a true camera and stock three, and (B) flat frame with the patch.

| Pose | mean difference of 255 | pixels off by more than 8 |
|---|---|---|
| at the ground, fresh shadow map | 0.0036 | 0.001 % |
| 83 m on, ground 4 m lower, old map | 0.0001 | 0.000 % |
| 85 m the other way, ground 11 m higher, old map | 0.0000 | 0.000 % |
| 90 m in the air | 0.0024 | 0.007 % |
| Kremlin, four poses | 0.0000 to 0.0007 | up to 0.002 % |
| **ground not cut** (counter-check) | 3.0 to 11.2 | 10 to 28 % |

Sampler limit: at 32 of 32 fragment units the program links with the vertex sampler and draws the same. CPU against GPU: largest difference 0.038 mm. Not tested: a real GPU and Metal or D3D (the code uses only `texelFetch` on an integer texture, standard in WebGL2), the engine's own materials, speed.

## 7. Order of the edits

Each step leaves both cities running; with `?relief=0` Moscow is flat again.

1. **Pipeline** (S): `tools/relief.py` from `relief-src/` (needs rasterio, scipy, shapely; run once by hand, inputs in `.cache/`; the scripts expect the folder layout of `city2/work-relief/`, where the raw tiles and the OSM pass still lie; order: gedtm, osm_pass, base, masks, is2final, water, final, compose, crop, deliver), output `relief.vwz`, `manifest.relief`; `docs/data-format.md`; notices in `docs/relief.md` and on the credits page. `tools/vw/bridges.py` reads the grid.
2. **Core** (M): `world/relief.js`, `world/relief/field.js`, the shader patch, `core/shader.js` hook, culling, `cascades.js`, `shadowCull.js`, `tile.h` in `loadChunk`. After this everything stands on the hills, uncut ground looks broken.
3. **Ground** (M): polygon cutting in `geom/terrain.js`, `roads/street.js`, kerbs, embankment tops, far ground; normals.
4. **Rigid things** (L): `rigidify` in houses near and mid, roofs, signs, lamps, zones, landmarks, far houses; collision tops and roof planes; plinths, steps, split bases.
5. **Water and bridges** (L): sheets, `waterY`, embankment feet, mirror, boats in water mode, deck heights together with `scale.md` step 7.
6. **Player and small shaders** (S): flight, swimming, the eleven shaders of class E.
7. **Details** (M): retaining walls, `highway=steps`, cellar windows, dams and locks, pads for landmarks.

Steps 2 and 3 are the critical path; 4, 5 and 6 can run side by side after 2.

## 8. Costs

2.1 MB more to load at start (Moscow only), 10.2 MB on the GPU, 10.2 MB on the CPU, about 13 KB a tile in worker messages, near ground triangles x1.4 (centre) to x2.3 (outside, from a low base), 3 fetches a vertex in every pass. Petersburg: 0.

## 9. Tests

1. Petersburg: hash of the patched `ShaderChunk` strings equals three's own; ten poses before and after are byte-identical; draw calls and triangles equal.
2. `field.js`: H on posts, on edges (both triangles agree), against the GLSL function by a readback in the browser self-test.
3. `cut`: area and outline kept, no T-junction between ground and paint, no triangle crosses a lattice line; count within 1.8 x of the uncut mesh in the centre.
4. `rigidify`: after adding H all eaves of a house are level to 1 mm; plinth foot under the ground everywhere.
5. Ground against collision: at 10 000 points `heightAt + H` equals the drawn triangle to 5 mm; roofs too.
6. Water: `waterY` under every water polygon; no post of land under water within 60 m; the pool flat; boats float.
7. Bridges: deck ends meet the road within 2 cm; clearance over the water at the real pool level.
8. Culling: no object seen with culling off is missing with it on, at 20 poses on slopes, main and shadow pass.
9. Shadows: walk 200 m up Kosygina: no swimming, no detached shadow (difference against a fresh map).
10. Views to look at: Vasilyevsky Spusk to the Kremlin, Rozhdestvensky boulevard, Ivanovskaya Gorka, Zamoskvorechye from the Kremlin brink, the Vorobyovy viewpoint towards Luzhniki, Kolomenskoye, Tsaritsyno ponds and palace, Khimki reservoir, Krylatskoye, Yauza at Lefortovo.

## 10. Open

- The levels 124.8 above Karamyshevo and 113.0 below Perervinsky are read from the satellite; no published normal level was confirmed. The Yauza above its lock is good to 1 to 2 m.
- In dense blocks of the centre no independent check exists (the laser reads roofs); error there E 2 m. Kremlin embankment E 3 m too high; the landmark builder should fix `meta.base` and pads for the Kremlin from drawings.
- The published points are mostly OSM tags, not a benchmark survey; Dyakovo and other narrow knolls must be corrected by hand (2.3).
- Metro stations' published depths and heights were not found in a usable form; no city benchmark list is open.
- Road underpasses on the Garden Ring and the Third Ring, tunnels, cuttings: a feature of its own.
- Real GPU, Metal and D3D not tested; first thing to do in step 2.
- Garden terraces, the double embankment and the Kremlin foot need walls by hand; the lattice cannot step.

## Appendix: files and lines

Search over `src/**/*.js` on 2026-12-26, comment lines left out; paths below `src/`.

**A. heightAt / surfaceAt** (62 lines, 32 files)
audio/ambience.js 223; audio/body.js 157; audio/voices.js 233; core/devScene.js 127; core/player.js 285; player/motion.js 193; render/lighting.js 268 388; render/weather.js 188 255 260 261; render/weather/cover.js 349 686; sim/animals.js 159 163 167; sim/birds.js 195 196 200 204; sim/boats.js 238 516; sim/carriages.js 300 321; sim/nav/heights.js 61 80; sim/pedestrians.js 233 397; sim/people/crowd.js 3309; sim/people/scenes.js 206 1584 1587 1595 1600 1656 1691 1704 1708; sim/scooter/ride.js 167; sim/traffic.js 1245; sim/transit.js 234; sim/transit/service.js 212 324; world/barriers.js 220 222; world/fireworks.js 98; world/ground.js 88 98 116; world/guide.js 48 269; world/guide/ribbon.js 84; world/lamps/light.js 887; world/landmark/frontLight.js 224; world/props.js 271 273; world/vegetation.js 377; world/water.js 357 372 394; world/yards.js 196

**B. waterLevel / curbHeight** (145 lines, 48 files)
audio/body.js 158; cities/spb/landmarks/lomonosov-bridge.js 131 140 156; cities/spb/landmarks/new-holland.js 40 189; core/city.js 65 66 315 316; core/geo.js 368 370 373; player/controller.js 248; player/motion.js 121 302 363 423 500 522 527 530 532 538 549 677; render/weather/cover.js 333 355; sim/animals.js 159 167 274; sim/animals/sim.js 262; sim/birds.js 195 204; sim/boats.js 208 219; sim/boats/fairway.js 210 218 275 288; sim/boats/network.js 27; sim/boats/worker.js 21; sim/nav.js 152 318; sim/people/scenes.js 1652 1733; workers/tasks/barriers.js 13 20 21 42; workers/tasks/roads.js 9 16 32; workers/tasks/tiles.js 16 28 29 98 99; workers/tasks/vegetation.js 11 20 37; world/barriers.js 95 96 214; world/barriers/decks.js 84 98; world/bridges.js 21 22 24 36 37; world/bridges/build.js 161 171 227 228 258 373 397 565 736 1114 1189 1217; world/bridges/draw.js 123 124 157 173 175; world/bridges/edges.js 57; world/bridges/leaf.js 91 92 120 121 394; world/bridges/leaves.js 225 226 251 260 364; world/bridgesLayer.js 235; world/embankments/build.js 266 286 426 427 485 526 553 640 797 800 884 893; world/embankments/index.js 80; world/embankments/materials.js 210 211; world/geom/terrain.js 484 485 486 881 982 983 1011; world/ground.js 60 61 63; world/landmark/build.js 190 191; world/landmark/frame.js 39; world/landmarks.js 560 1583; world/props.js 269; world/roads.js 82; world/roads/street.js 334; world/tiles.js 844 845; world/vegetation.js 165 186 188; world/vegetation/classify.js 823; world/water.js 178; world/wires.js 119; world/wires/joints.js 54 57; world/yards.js 195 203

**C. local curb / CURB / LEVEL constants** (388 lines, 195 files)
core/devScene.js 39 249 250 254 259 339; sim/boats.js 43 208 219 443 516 546 658; sim/boats/fairway.js 274 288; sim/boats/network.js 28; sim/boats/worker.js 21; sim/nav.js 147 153 318; sim/nav/graph.js 74 391; sim/nav/heights.js 15 54 60 73 76 79 82; sim/people/crowd.js 1461; world/barriers.js 214 215 223; world/bridges/build.js 161 163 227 258 286 299 373 397 644 1180 1189; world/bridges/draw.js 123 124 138 173 175 183 184 235 243 247; world/bridges/edges.js 57 82 269 332; world/bridges/leaf.js 91 92 105 120 121 127 394; world/bridges/leaves.js 166 175 180 182 197 204 210 225 251 260 364 392 484 485 565 995; world/embankments/build.js 266 286 294; world/festive/plan.js 14 48 55 61 67 72 104 123 143 157 206 211 293 315 … 661 (28); world/geom/roofscape.js 598 949 967 971; world/geom/terrain.js 484 687 744 749 774 790 792 808 902 979 982 1011 1014; world/ground.js 60 192 195 225; world/landmark/frame.js 39 40; world/props.js 269 270 274; world/roads/ramps.js 333 347; world/roads/street.js 334 365 367 533 584 1232 1400; world/roads/wells.js 243 252; world/vegetation/classify.js 823 896 922 941 981; world/vegetation/treillage.js 35 1113 1114 1115; world/wires/joints.js 54 57 76; world/yards.js 195 196 197 203 212; and 166 landmark files of `cities/spb/` (their own curb constant, local to the model; not loaded in Moscow)

**D. camera height** (78 lines, 43 files)
render/sky/cascades.js 268; render/weather.js 615; render/weather/particles.js 93 464; sim/animals.js 187 402 410; sim/birds.js 220 424 436; sim/birds/flocks.js 451 951; sim/boats.js 443; sim/carriages.js 532; sim/people/aboard.js 67; sim/people/breath.js 119; sim/people/crowd.js 753; sim/people/fardots.js 295; sim/scooter.js 475; sim/traffic.js 745 943 1128 1130 1150 1213 1246; sim/traffic/occlusion.js 91 92 93; sim/transit.js 194 212 396; sim/transit/crew.js 181; sim/transit/service.js 520; ui/hud.js 206; ui/walks.js 320 329 338; ui/worldInfo.js 584 586; world/bridges/leaves.js 883; world/embankments/railings.js 242 246 274 314; world/far.js 345; world/festive.js 558 582 648 654; world/fireworks.js 339; world/lamps.js 345 494 512 528; world/lamps/light.js 888; world/landmarks.js 938 949 1062; world/layers/buildings.js 480; world/opening.js 71; world/signage.js 255; world/tiles.js 471; world/vegetation.js 377; world/vegetation/grass.js 336; world/vegetation/hedges.js 813; world/vegetation/pond.js 183; world/vegetation/trees.js 346; world/water.js 428 499; world/water/kelvin.js 395; world/water/reflection.js 115; world/wires.js 171 212 231 242 261; world/yards.js 307

**E. own clip-space code in GLSL** (47 lines, 23 files)
render/sky/dome.js 59; render/sky/envmap.js 42; render/weather/particles.js 170 171 186 219 228 272 278 286; sim/animals/render.js 502 506; sim/boats/batch.js 670 679; sim/boats/spray.js 38 42; sim/people/breath.js 43 45; sim/people/render.js 1237; sim/transit/service.js 376; world/bridges/leafShader.js 120 121; world/embankments/materials.js 186; world/facade/material.js 832 833 1396; world/festive/steam.js 40 48; world/fireworks/batch.js 195 196 208 225 265 283; world/fireworks/torches.js 36 53; world/lamps/batch.js 385 402; world/lamps/light.js 423 470; world/roads/groundShader.js 574; world/roads/streetShader.js 429; world/vegetation/gardenworks.js 435; world/vegetation/hedges.js 356; world/vegetation/impostor.js 53; world/water/material.js 50 51

**F. chunks project_vertex / worldpos_vertex** (12 lines, 9 files)
core/shader.js 259; sim/animals/render.js 500; world/barriers/cards.js 157; world/bridges/leafShader.js 200; world/facade/material.js 1441; world/props/material.js 161 326 383; world/roofMaterial.js 543; world/signage/material.js 102 191; world/yards/material.js 25

**G. frustum tests** (25 lines, 8 files)
sim/animals.js 181; sim/carriages.js 121 143 465 486 548; sim/people/crowd.js 766 3739; sim/people/riders.js 932; sim/people/scenes.js 2277; sim/traffic.js 229 255 945 1073 1152 1206 1217; sim/transit.js 137 163 201 214 397 505; world/landmarks.js 960 962

**H. cameraPosition in GLSL** (39 lines, 23 files)
render/phototex.js 91; render/weather/surface.js 478 527 528 538; sim/birds/render.js 219; sim/transit/render.js 299; sim/vehicles/batch.js 1154; world/barriers/cards.js 166; world/bridges/leafShader.js 255; world/facade/interior.js 67; world/facade/material.js 521 808 1251; world/far/material.js 98 368; world/festive/batch.js 51; world/festive/material.js 116 121; world/fireworks/torches.js 39; world/lamps/light.js 416; world/landmark/glass.js 178; world/landmark/material.js 326 414; world/props/material.js 189 339 397; world/roads/streetShader.js 62; world/roofMaterial.js 502; world/signage/material.js 36 252; world/water/material.js 157 269 276 354 380 516; world/wires/batch.js 58; world/yards/material.js 42

**I. world y in fragment code** (28 lines, 11 files)
core/devScene.js 89 101; render/weather/surface.js 498 527 537 596; world/facade/interior.js 65 77; world/facade/material.js 265 317 355 810 834 1074 1079 1361; world/facade/modern/glsl.js 103 112; world/far/material.js 171 180; world/festive/material.js 59 74; world/lamps/light.js 372 388; world/landmark/glass.js 62; world/props/material.js 169; world/vegetation/grass.js 145 170
