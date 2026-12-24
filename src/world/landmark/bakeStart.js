/**
 * Makes the start table (startFormat.js) of a city from its models: loads every model, builds its far level and its
 * collision as the worker does (build.js) and keeps the results. Runs in Node only, at the build of the site
 * (scripts/landmark-start.mjs) and in the test that compares the table with the models. Never import it in the game.
 */
import { listIds, loadAll } from './registry.js';
import { buildLandmark } from './build.js';

export { encodeStart } from './startFormat.js';

/** JSON gives back what it was given? (a function, NaN or a class instance in a `meta` would be lost on the way) */
function survivesJson(v) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(survivesJson);
  if (typeof v !== 'object' || Object.getPrototypeOf(v) !== Object.prototype) return false;
  return Object.values(v).every((x) => x === undefined || survivesJson(x));
}

/** The far level of a model on one day, in the shape the table keeps (the item grids of the walls are made when it is read). */
async function farOf(city, id, constants, dayOfYear) {
  const r = await buildLandmark({ city, id, lod: 'far', quality: 1, constants, collision: true, dayOfYear });
  if (!r.main) throw new Error('empty far level');
  const { main, text, items, bounds, tris, missing } = r;
  return { main, text, items, bounds, tris, missing, collision: { segs: r.collision.segs, tris: r.collision.tris } };
}

const same = (a, b) => {
  if (ArrayBuffer.isView(a)) return a.constructor === b.constructor && a.length === b.length && a.every((x, i) => x === b[i]);
  if (!a || typeof a !== 'object') return a === b;
  return !!b && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => same(a[k], b[k]));
};

/**
 * @param {string} city id
 * @param {{origin: {lat: number, lon: number}, curbHeight: number, waterLevel: number}} constants of its manifest
 * @returns {Promise<{city: string, constants: Object, models: Object[]}>} per model `{id, meta, sidecar, sculpts, far}`:
 *   `sculpts` true when the near and mid levels need files (the code of the model says which), `far` one entry a season
 *   of the model (landmarks.js `seasonKey`; a single one without `meta.seasons`), a number where it is the same as an
 *   earlier one
 */
export async function bakeStart(city, constants) {
  const models = [];
  const entries = await loadAll(city);
  // A model whose code fails is left out, as the game itself leaves it out (loadAll has said which); none at all means
  // that something else is wrong, and a table without models would empty the city.
  if (!entries.length && listIds(city).length) throw new Error('no model could be loaded');
  for (const e of entries) {
    if (!survivesJson(e.meta)) throw new Error(`${e.id}: meta holds something that is no plain data`);
    const days = Array.isArray(e.meta.seasons) && e.meta.seasons.length ? e.meta.seasons.slice().sort((a, b) => a - b) : null;
    const far = [];
    try {
      for (let k = 0; k < (days ? days.length : 1); k++) {
        const r = await farOf(city, e.id, constants, days ? days[(k + days.length - 1) % days.length] : undefined);
        const i = far.findIndex((x) => typeof x === 'object' && same(x, r));
        far.push(i < 0 ? r : i);
      }
    } catch (err) {
      // as at run time: this model alone is asked for again there, and dropped if it fails there too
      console.warn(`[landmarks] ${e.id}: no far level in the start table: ${err && err.message}`);
      far.length = 0;
    }
    models.push({ id: e.id, meta: e.meta, sidecar: e.sidecar, sculpts: !!e.sculpts, far });
  }
  return { city, constants, models };
}
