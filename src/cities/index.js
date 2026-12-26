/**
 * The city module: everything the shared code has to know about one city and cannot read from its baked data.
 *
 * `src/cities/<id>/index.js` exports plain data and pure functions (no three.js, no system), so that workers and tests can
 * load it. Every key is optional: what a city leaves out, or a city without a module, gets the neutral rule of `NEUTRAL`.
 * Shared code never names a city, a street or a bridge; it asks the module:
 *
 * - on the main thread `ctx.city.mod.<key>` (set in `main.js` before the systems start), read in `init`, not per frame;
 * - in a worker the setup task gets the city id and calls `await cityModule(id)` itself: functions do not survive `postMessage`.
 *
 * Big content keeps its own file and its own lazy glob (landmarks, walks, festive, salute, opening, underpasses).
 * The keys and their shapes: `docs/design/scale.md` §4.
 */
const modules = import.meta.glob('./*/index.js');

const isSection = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** What holds where a city says nothing. Sections are merged key by key, everything else is replaced whole. */
export const NEUTRAL = Object.freeze({
  id: '',
});

/**
 * @param {Object|null|undefined} own the default export of a city's `index.js`
 * @returns {Object} `own` over `NEUTRAL`, frozen
 */
export function withNeutral(own) {
  const out = { ...NEUTRAL };
  for (const key of Object.keys(own || {})) {
    out[key] = isSection(own[key]) && isSection(NEUTRAL[key]) ? Object.freeze({ ...NEUTRAL[key], ...own[key] }) : own[key];
  }
  return Object.freeze(out);
}

const loaded = new Map();

/**
 * The module of a city, merged over the neutral rules. A city without one (freshly baked, or the test city) gets the neutral rules alone.
 * @param {string} id
 * @returns {Promise<Object>}
 */
export function cityModule(id) {
  if (!loaded.has(id)) {
    const load = modules[`./${id}/index.js`];
    loaded.set(id, load ? load().then((m) => withNeutral(m.default)) : Promise.resolve(withNeutral({ id })));
  }
  return loaded.get(id);
}
