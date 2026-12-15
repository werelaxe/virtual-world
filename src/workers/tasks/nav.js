/**
 * Worker tasks of the navigation system (`src/sim/nav.js`): the street, tram, rail and water graphs of
 * `nav.vwz` leave the worker as typed arrays, so the main thread never parses or walks the file.
 */
import { fetchVwz } from '../../core/vwz.js';
import { buildNav } from '../../sim/nav/build.js';

/**
 * Fetch and decode `nav.vwz` (gzip or plain JSON) and build the runtime arrays.
 * Called as `ctx.workers.call('nav.load', { url: ctx.city.dataUrl('nav.vwz') })`.
 * @param {{url: string}} args absolute URL of the file
 * @returns {Promise<Object>} see `buildNav` in `src/sim/nav/build.js`; every typed array is transferred
 */
export async function load(args) {
  const json = await fetchVwz(args.url);
  return buildNav(json);
}

/**
 * Build the runtime arrays from an already decoded file (tests, tools).
 * @param {{json: Object}} args
 * @returns {Object} see `buildNav`
 */
export function build(args) {
  return buildNav(args.json);
}
