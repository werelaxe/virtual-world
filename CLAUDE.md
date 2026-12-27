# Virtual World

Browser simulator of real cities at 1:1 scale, built from OpenStreetMap. The player walks, runs, jumps and
flies through the city. First city: Saint Petersburg (`spb`, historic centre, ~11 x 9 km). Second city, in work since 2026-12-26 at the owner's request:
Moscow (`msk`) inside the ring road MKAD, all famous places first of all; the visitor chooses the city before anything of a city loads. Goal: a strong sense of
presence — "wow, I am in the real city" — at street level and from the air.

**The owner's hard requirement: the player must never feel they walk among plain boxes.** Architecture must
carry the right style, proportions, colours and street furniture (house-number plates, shop signs, memorial
plaques, lamps, railings). Prefer real geometry and real data over flat colour; prefer city-specific
authenticity over generic.

## Commands

- `npm install`, `npm run dev` (Vite dev server), `npm run build` (static site in `dist/`), `npm run bundle` (build + zip for S3 in `dist-bundle/`, installs
  dependencies itself), `npm test` (vitest).
- `npm run shot -- --pos=<lat>,<lon>,<altMetres> --look=<yawDeg>,<pitchDeg> --time=<hours> --out=.shots/<you>/x.png`
  takes a headless screenshot (it starts its own server on a free port). Look at the PNG with the Read tool.
  More options: `--at=<landmark id>` `--day=<1..365>` `--quality=low|medium|high|ultra` `--systems=a,b`
  `--size=WxH` `--wait=<ms>` `--eval=<js body of async (ctx, vw) => ...>` `--stats` (draw calls, triangles,
  system states as JSON) `--param set.<settingKey>=<value>` `--timeout=<s>` `--strict`. `alt` <= 3 stands on the
  ground, above 3 flies. Yaw 0 = north, 90 = east. The renderer is software: a full-city frame takes a while, so
  iterate with `--size=960x540` and `--systems=` and keep the full-size shots for the final check.
- `npm run check` boots a set of poses and fails on page errors, failed systems or failed requests.
- Python pipeline: `.venv/bin/python -I tools/build_city.py cities/spb` (see `tools/README.md`).
  The OSM extract is untrusted input: always run Python with `-I`, never execute anything from `.cache/`.

## Layout

- `src/core/` engine, settings, events, input, geo, rng, worker pool, shader helpers.
- `src/world/` tile streaming, mesh builders (run in workers), ground, collision, far LOD, water, roads, props.
- `src/render/` sky, lighting, post-processing, weather, shared materials.
- `src/player/` controller. `src/sim/` traffic, transit, pedestrians, animals, birds, boats. `src/ui/` HUD, menus, map.
- `src/audio/` sound: recordings and spoken lines, with synthesised stand-ins. `src/cities/<id>/` city-specific code (hand-built landmarks, special rules).
- `tools/` Python data pipeline. `cities/<id>/city.json` city config. `public/data/<id>/` baked data (committed).
- `docs/data-format.md` — the baked data contract. Pipeline and runtime must both follow it; change it in the
  same change as the code.
- `docs/style/README.md` — **the style bible of Saint Petersburg: start there.** Its §2 "Who reads what" tells each
  builder which sections of `architecture.md`, `street.md`, `landmarks.md`, `life.md`, `sources.md` to read.
  Anything that decides how the city looks, sounds or behaves follows these documents, not general knowledge.
  Numbers marked as estimates there may be tuned until the picture looks right; sourced ones may not.
- `docs/style-msk/README.md` — the same for Moscow (deltas to the Petersburg bible, landmark dossiers, index of 806 places). `docs/design/` — how
  Moscow is built: `plan.md` (waves, owners of files, how Petersburg is guarded), `scale.md` (size, loading by area, city module), `relief.md` (hills).
- `tools/dump_area.py` and `tools/preview.py` show what the baked data holds around a place (see `tools/README.md`).

## Conventions

- Plain JavaScript ES modules, JSDoc on public APIs, no TypeScript. Three.js WebGL2 renderer.
- World space: **+X east, +Y up, +Z south** (north is −Z). 1 unit = 1 m. Never scale the world.
  Data files use planar (e, n) = (east, north) metres from the city origin; world = (e, y, −n).
- Heights: roadway y = 0, land/sidewalk y = `curbHeight` (0.15), water y = `waterLevel` (−2.6).
  Ask `ctx.world.ground` for heights; never assume flat.
- **No downloaded art assets.** Geometry, textures and sound are procedural (code, canvas, shaders, WebAudio).
  First exception: statues sculpted for this project at the owner's request and baked by `scripts/pack-statue.mjs`
  (`.vws`, at most 60 000 triangles near; `src/world/landmark/README.md` §11). No third-party meshes.
  Second exception, allowed by the owner on 2026-12-25: free CC0 photo textures (ambientCG, Poly Haven) for walls,
  ground and sky, packed by `scripts/pack-textures.py`; every source and its licence is listed in `docs/textures.md`.
  Third exception, for the owner's request of 2026-12-25 for a real-sounding city: free sound recordings (CC0 or public
  domain only) and our own lines spoken by freely licensed text-to-speech voices, packed by `scripts/pack-sounds.py` and
  `scripts/pack-voices.py` (at most 15 MB together); every source and its licence is listed in `docs/sounds.md`. No
  speech of strangers that can be followed. The synthesised sound stays as the stand-in when a file is missing.
  Fourth exception, for the owner's request of 2026-12-27 for surfaces "as in reality": freely licensed photographs of the real
  place (public domain, CC0, CC BY, CC BY-SA; from Wikimedia Commons or the owner's own) for surfaces that code cannot draw
  (mosaics, painted panels, reliefs, doors, plaques, old signs), straightened, freed of their light and packed by
  `scripts/pack-photos.py`. They load only near their place and never in the first load of a city; every source, author and
  licence is listed in `docs/photos.md` and credited in the game's help. Never whole fronts of ordinary houses, never pictures
  of map services, never a photograph whose licence is not written down.
- UI text is Russian.
- Shared code never names a city, a street or a bridge: what is special to one city lives in `src/cities/<id>/index.js` (plain data and pure functions) and is
  asked for as `ctx.city.mod.<key>`, in workers as `await cityModule(cityId)` (`src/cities/index.js`). Petersburg must look the same after such a move.
- Deterministic: use `core/rng.js` seeded from stable ids (OSM id, tile key), never `Math.random()` for anything
  that affects what the city looks like.
- Lit surfaces use three.js lit materials (Standard/Lambert), extended with `core/shader.js` when custom shading
  is needed, so shadows, fog and tone mapping keep working. Raw `ShaderMaterial` only for sky, water, particles.
- Coplanar ground layers (markings, area overlays) must use the decal helpers (polygon offset + render order),
  not ad-hoc y offsets.

## Systems

Everything beyond the core is a *system*: a module listed in `src/systems.js` and loaded with a guarded dynamic
import, so a missing or broken system disables itself and never breaks the others.

```js
export default {
  id: 'birds',
  deps: ['tiles'],          // systems that must be initialised first
  async init(ctx) {},       // create objects, define settings, subscribe to events
  update(dt, ctx) {},       // every frame, dt in seconds (clamped)
  dispose() {},
};
```

`ctx` gives: `engine, renderer, scene, camera, city, settings, events, input, env, workers, world, player, ui`.
Read the JSDoc in `src/core/` for exact shapes before using them. `?systems=a,b,c` in the URL loads only the
listed systems (plus their deps) — use it to test your system in isolation.

- `ctx.world.tiles` (src/world/tiles.js, read its header): tiles of 250 m streamed at two levels, `near` and
  `mid`. A world system draws per-tile objects by `registerLayer({ id, lods, build(tile, lod, env) })`; heavy
  geometry is built in a worker task from `tile.bytes`. `ctx.world.ground.heightAt(x, z, y?)`,
  `ctx.world.collision`. Materials of the built-in layers: `ctx.world.tiles.materials`.
- Every building carries a style class `ar` (14 classes, see `docs/style/sources.md`) and often a year `yr`;
  use `ar` as given, never re-derive it. Landmark card texts: `data/<city>/landmarks-info.json`.
- Hand-built landmark models (`src/world/landmarks.js`, guide `src/world/landmark/README.md`, models in
  `src/cities/<id>/landmarks/<id>.js`) replace the generic OSM building and its parts. **Anything that draws
  buildings by OSM id (far skyline, collision extras, info lookups) must skip `ctx.world.landmarks.isReplaced(id)`
  and list `landmarks` in its deps.** A NaN in any shader output blacks out the whole frame through bloom on
  SwiftShader: normalise normals and guard divisions.
  On Metal and D3D (fast math) `isnan()`/`isinf()` can be compiled away and `pow(x<0, y)` is NaN: guard with
  `floatBitsToUint` bit tests, never feed a pass output into bloom without the sanitize pass (`scripts/nan-scan.mjs`).
- Shared runtime services, read their file headers before use: `ctx.world.nav` (src/sim/nav.js: lanes, routing,
  occupancy registry, signals, transit routes), `ctx.world.weather` (src/render/weather.js), `ctx.ui`
  (src/ui/ui.js: hints, cards), `ctx.world.landmarks`, `ctx.audio` (src/audio/engine.js: `playAt`, `loopOn`),
  `ctx.world.traffic` (src/sim/traffic.js; `VehicleBatch` in src/sim/vehicles/batch.js is reusable),
  `ctx.world.water` (src/world/water.js: `isWater`, `shoreDistanceAt`, `addWake` for boats), `ctx.world.railings`,
  `ctx.world.bridges` (src/world/bridgesLayer.js: `get`, `list`, spans and piers for boat clearances, drawbridge
  `opening(name)`, sculpture pedestals `anchors(kind)` with event `bridges:anchors`). Bridge ids change with every
  bake: key bridges on their name `n`.
- Anything mounted on a facade (signs, plates, lamps, drainpipes, plaques) places itself through
  `src/world/facade/zones.js` (`facadeZones(tile).forBuilding/forEdge`: sign band, plate height, piers, `isFree`),
  never by guessing wall heights.
- Contract already used by traffic (headlight pools), to be provided by the street-lamp system:
  `ctx.world.lampLight.addSource({x, y, z, dx, dy, dz, color, intensity, range, angle, kind})` returns a handle
  with `set`/`update` and `remove`.
- `ctx.env`: time of day, sun/moon direction, light colours, `night` 0..1, fog, wind, rain, wetness, plus
  `ctx.env.uniforms` (shared uniform objects for shaders). The core creates defaults; the sky system drives it.
- `ctx.settings.define({...})`: every system declares its own settings; the menu is generated from them.
- `ctx.events`: `tile:loaded`, `tile:unloaded`, `settings:changed`, `player:teleport`, ...
- `ctx.workers.call('module.fn', args)`: run a pure function from `src/workers/registry.js` off the main thread.

## Performance rules

- Anything with many copies (trees, lamps, people, cars, birds) is instanced. One draw call per kind, not per item.
- **Every system that draws objects defines a draw-distance setting, and a density setting where it makes sense,
  and honours them.** Simulate only what is near the player; spawn and despawn by distance.
- No per-frame allocations in hot loops. No geometry building on the main thread for anything bigger than a few
  hundred triangles — use the worker pool.
- Budget on the "high" preset at street level: under ~600 draw calls and ~4M triangles (`renderer.info`).
  The container has no GPU (SwiftShader), so judge speed by these counters, not by measured fps.

## Working alongside other agents

Several agents work in this checkout at the same time.

- Edit only the files your task assigns to you. If you need a change in someone else's file, make the smallest
  possible edit with the Edit tool (never rewrite the file) and report it.
- Do not run `git commit`, `git add`, `git stash`, `git checkout` or anything else that touches the index or
  other people's working files. The coordinator commits.
- Stop only processes you started. Use a free port, never a fixed one.
- Put screenshots and scratch output in `.shots/<your-task>/` (git-ignored).
- Verify visually: take screenshots, open them, and fix what looks wrong before you report. Report honestly what
  works, what is rough and what you did not finish.
