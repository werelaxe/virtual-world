/**
 * Where the landmark models live. One file per landmark, `src/cities/<city>/landmarks/<id>.js`, found here by
 * `import.meta.glob`, so adding a model never means editing a shared file. Used in the workers (to run `build`) and on
 * the main thread: in the development server to read the `meta` of every model at start (`loadAll`); the built site has
 * the start table for that (startFormat.js) and loads the code of a model when its near or mid level is first wanted.
 *
 * A model module that fails to load or has no usable `meta` is reported and skipped: it never takes the others
 * down.
 */
const modules = import.meta.glob('../../cities/*/landmarks/*.js');
const sidecars = import.meta.glob('../../cities/*/landmarks/*.osm.json');
const demos = { 'kit-demo': () => import('./demo/kit-demo.js'), 'sculpture-demo': () => import('./demo/sculpture-demo.js'), 'beast-demo': () => import('./demo/beast-demo.js'), 'horse-demo': () => import('./demo/horse-demo.js') };

const cache = new Map();

function pathOf(city, id, ext) {
  return `../../cities/${city}/landmarks/${id}${ext}`;
}

/** Ids of the models of a city (file names), without loading them. */
export function listIds(city) {
  const prefix = `../../cities/${city}/landmarks/`;
  const out = [];
  for (const p in modules) if (p.startsWith(prefix)) out.push(p.slice(prefix.length, -3));
  return out.sort();
}

/**
 * Load one model module (cached). Studio-only demonstration models (`kit-demo`) are found under any city.
 * @returns {Promise<{meta: Object, build: Function, collision?: Function, sculpts?: Function}|null>}
 */
export function loadModule(city, id) {
  const key = `${city}/${id}`;
  if (cache.has(key)) return cache.get(key);
  const loader = modules[pathOf(city, id, '.js')] || demos[id];
  const p = loader
    ? loader().then(
        (m) => {
          if (!m || !m.meta || typeof m.build !== 'function') {
            console.warn(`[landmarks] ${key}: the module needs "export const meta" and "export function build"`);
            return null;
          }
          if (m.meta.id !== id) console.warn(`[landmarks] ${key}: meta.id is "${m.meta.id}", expected the file name "${id}"`);
          return m;
        },
        (err) => {
          // not remembered: a line that dropped for a moment must not cost the model its near level for good
          cache.delete(key);
          console.warn(`[landmarks] ${key} failed to load:`, err && err.message ? err.message : err);
          return null;
        },
      )
    : Promise.resolve(null);
  cache.set(key, p);
  return p;
}

/** The outline sidecar of a model (`<id>.osm.json`, written by `npm run lm`), or null. */
export async function loadSidecar(city, id) {
  const loader = sidecars[pathOf(city, id, '.osm.json')];
  if (!loader) return null;
  try {
    const m = await loader();
    return m.default || m;
  } catch (err) {
    console.warn(`[landmarks] ${city}/${id}: outline file failed to load:`, err && err.message ? err.message : err);
    return null;
  }
}

/**
 * Meta of every model of a city, plus the studio-only demonstration models. Loads the code of all of them (`only`: of
 * that one alone, for the studio).
 * @returns {Promise<{id: string, meta: Object, sidecar: Object|null, sculpts: Function|null}[]>} `sculpts`: which baked
 *   files a level of the model needs (sculpt.js)
 */
export async function loadAll(city, { demo = false, only = null } = {}) {
  let ids = listIds(city);
  if (demo) ids.push(...Object.keys(demos));
  if (only) ids = ids.filter((id) => id === only);
  const out = await Promise.all(
    ids.map(async (id) => {
      const [m, sidecar] = await Promise.all([loadModule(city, id), loadSidecar(city, id)]);
      return m ? { id, meta: m.meta, sidecar, hasCollision: typeof m.collision === 'function', sculpts: typeof m.sculpts === 'function' ? m.sculpts : null } : null;
    }),
  );
  return out.filter(Boolean);
}
