/**
 * The system registry: which modules exist, and in which order they are updated every frame.
 *
 * To add a system, create the module at the listed path (or add a line here) with a default export
 * `{ id, deps, init(ctx), update(dt, ctx), dispose() }` (see src/core/systemManager.js).
 * Modules are loaded with guarded dynamic imports through `import.meta.glob`:
 * - a listed module that does not exist yet is skipped silently;
 * - a module that fails to load (syntax error, bad import) or whose `init` throws only disables itself and
 *   the systems that depend on it.
 *
 * `?systems=a,b` loads only the named systems plus their dependencies (`deps`, recursively). When you test in
 * isolation remember that `sky` provides the lights and `player` the controls: `?systems=sky,player,tiles`.
 * Systems marked `optional` are only loaded when named in `?systems=` or requested by the city manifest.
 */

/**
 * Update order. Init order is this order made consistent with each system's `deps` / `after`.
 * @type {ReadonlyArray<{id: string, path: string, optional?: boolean}>}
 */
export const SYSTEMS = Object.freeze([
  { id: 'sky', path: './render/sky.js' },
  { id: 'lighting', path: './render/lighting.js' },
  // the grain of real materials (one array texture for the ground and the walls), loaded in the background
  { id: 'phototex', path: './render/phototex.js' },
  { id: 'tiles', path: './world/tiles.js' },
  // Stand-in world for the test city `_test` (ground, blocks, collision). Loaded when the manifest has
  // `"devScene": true` or when named in ?systems=.
  { id: 'devscene', path: './core/devScene.js', optional: true },
  { id: 'far', path: './world/far.js' },
  { id: 'water', path: './world/water.js' },
  { id: 'roads', path: './world/roads.js' },
  { id: 'bridges', path: './world/bridgesLayer.js' },
  { id: 'props', path: './world/props.js' },
  { id: 'lamps', path: './world/lamps.js' },
  { id: 'wires', path: './world/wires.js' },
  { id: 'vegetation', path: './world/vegetation.js' },
  { id: 'barriers', path: './world/barriers.js' },
  { id: 'yards', path: './world/yards.js' },
  { id: 'signage', path: './world/signage.js' },
  { id: 'landmarks', path: './world/landmarks.js' },
  // the stars and gilt flags of the towers, turned by the wind; empty in a city whose models name none
  { id: 'vanes', path: './world/vanes.js' },
  { id: 'festive', path: './world/festive.js' },
  { id: 'player', path: './player/controller.js' },
  // the camera's flight at the start, over the controller's camera; after `player`, before whoever reads the camera
  { id: 'opening', path: './world/opening.js' },
  { id: 'nav', path: './sim/nav.js' },
  { id: 'traffic', path: './sim/traffic.js' },
  { id: 'transit', path: './sim/transit.js' },
  // (the coachmen and the passengers are drawn with the crowd, where their carriage stands in this frame)
  { id: 'carriages', path: './sim/carriages.js' },
  { id: 'pedestrians', path: './sim/pedestrians.js' },
  { id: 'scooter', path: './sim/scooter.js' },
  { id: 'birds', path: './sim/birds.js' },
  { id: 'animals', path: './sim/animals.js' },
  { id: 'boats', path: './sim/boats.js' },
  { id: 'weather', path: './render/weather.js' },
  // adds the light of its shells to that of the sky: after `lighting` and `weather`
  { id: 'fireworks', path: './world/fireworks.js' },
  { id: 'post', path: './render/post.js' },
  { id: 'audio', path: './audio/audio.js' },
  // the way on foot to a point: a line on the pavement, on the maps and on the HUD
  { id: 'guide', path: './world/guide.js' },
  { id: 'ui', path: './ui/ui.js' },
  { id: 'debug', path: './ui/debug.js' },
]);

// The paths must be string literals for Vite; keep this list in step with SYSTEMS above.
// Paths that do not exist simply produce no entry.
const loaders = import.meta.glob([
  './render/sky.js',
  './render/lighting.js',
  './render/phototex.js',
  './world/tiles.js',
  './core/devScene.js',
  './world/far.js',
  './world/water.js',
  './world/roads.js',
  './world/bridgesLayer.js',
  './world/props.js',
  './world/lamps.js',
  './world/wires.js',
  './world/vegetation.js',
  './world/barriers.js',
  './world/yards.js',
  './world/signage.js',
  './world/landmarks.js',
  './world/vanes.js',
  './world/festive.js',
  './player/controller.js',
  './world/opening.js',
  './sim/nav.js',
  './sim/traffic.js',
  './sim/transit.js',
  './sim/pedestrians.js',
  './sim/carriages.js',
  './sim/scooter.js',
  './sim/birds.js',
  './sim/animals.js',
  './sim/boats.js',
  './render/weather.js',
  './world/fireworks.js',
  './render/post.js',
  './audio/audio.js',
  './world/guide.js',
  './ui/ui.js',
  './ui/debug.js',
]);

/**
 * @typedef {Object} SystemEntry
 * @property {string} id
 * @property {string} path
 * @property {Object|null} system default export of the module
 * @property {Error|null} error import error
 * @property {boolean} missing the module file does not exist
 */

/**
 * Import the system modules.
 * @param {Object} [opts]
 * @param {string[]|null} [opts.only] ids from `?systems=`; null or undefined loads every non-optional system
 * @param {string[]} [opts.optional] ids of optional systems to load as well
 * @param {Object<string, () => Promise<any>>} [opts.loaders] module loaders by path (tests inject their own)
 * @param {ReadonlyArray<{id: string, path: string, optional?: boolean}>} [opts.systems] registry (tests)
 * @returns {Promise<SystemEntry[]>} entries in update order, ready for `engine.systems.add(entry)`
 */
export async function loadSystems(opts = {}) {
  const registry = opts.systems || SYSTEMS;
  const load = opts.loaders || loaders;
  const byId = new Map(registry.map((s) => [s.id, s]));
  const wanted = new Set();
  if (opts.only) {
    for (const id of opts.only) {
      if (byId.has(id)) wanted.add(id);
      else console.warn(`[systems] ?systems= names an unknown system "${id}"`);
    }
  } else {
    for (const s of registry) if (!s.optional) wanted.add(s.id);
  }
  for (const id of opts.optional || []) if (byId.has(id)) wanted.add(id);

  /** @type {Map<string, SystemEntry>} */
  const entries = new Map();
  const importOne = async (id) => {
    const def = byId.get(id);
    /** @type {SystemEntry} */
    const entry = { id, path: def.path, system: null, error: null, missing: false };
    entries.set(id, entry);
    const loader = load[def.path];
    if (!loader) {
      entry.missing = true;
      return entry;
    }
    try {
      const mod = await loader();
      entry.system = mod && mod.default ? mod.default : null;
      if (!entry.system) entry.error = new Error(`${def.path} has no default export`);
    } catch (err) {
      entry.error = err instanceof Error ? err : new Error(String(err));
    }
    return entry;
  };

  // Import what was asked for, then whatever those modules depend on, until nothing new turns up.
  let round = [...wanted];
  while (round.length > 0) {
    const loaded = await Promise.all(round.map(importOne));
    round = [];
    for (const entry of loaded) {
      const deps = entry.system && Array.isArray(entry.system.deps) ? entry.system.deps : [];
      for (const dep of deps) {
        if (!wanted.has(dep) && byId.has(dep)) {
          wanted.add(dep);
          round.push(dep);
        }
      }
    }
  }
  return registry.filter((s) => entries.has(s.id)).map((s) => entries.get(s.id));
}
