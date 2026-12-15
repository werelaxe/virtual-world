/**
 * The programmes of the styles built after 1917 and of the non-residential kinds (docs/style/architecture.md
 * 3.9-3.15, 4, 5.5, 9.1), plugged into the facade plan and its emission without forking either.
 *
 * A style module (one file per class in this folder) may export any of:
 * - `prepare(vp, ctx)`: at the start of `composeVolume`, before the height stack: may replace `vp.st` by a
 *   derived copy (ranges of the series) and adjust the per-building choices `vp.B` (once per building);
 * - `dress(vp, ctx)`: after the wall material is chosen and before a windowless volume returns: materials and
 *   colours of the series; utility buildings plan their doors here;
 * - `compose(vp, ctx)`: after every segment is planned: re-plan entrances, stairs, balconies, shops;
 * - `window(vp, seg, k, fi, w)`: called by `windowAt` for every axis and floor with the window the generic plan
 *   gives (or null); returns the window to draw (or null). Fields a module may add: `glz` (glazing code);
 * - `emit(E, seg)`: true when the module drew the whole wall itself (the generic emission is skipped);
 * - `decorate(E, seg)`: extra geometry after the wall (relief and flat levels; never at mid unless stated).
 *
 * After the module, the present-day layer (`../today.js`) plans what every house got since 1991.
 */
import { orientedBox, seriesOf } from '../types.js';
import { planToday } from '../today.js';
import { refreshLookups } from './util.js';
import * as constructivism from './constructivism.js';
import * as stalinist from './stalinist.js';
import * as khrushchev from './khrushchev.js';
import * as sovietModernism from './soviet_modernism.js';
import * as contemporary from './contemporary.js';
import * as industrial from './industrial.js';
import * as utility from './utility.js';

const MODULES = {
  constructivism, stalinist, khrushchev, soviet_modernism: sovietModernism, contemporary, industrial, utility,
};

/** Start of `composeVolume`. */
export function modernPrepare(vp, ctx) {
  const m = MODULES[vp.st && vp.st.name] || null;
  vp.mod = m;
  vp.groundMat = undefined;
  if (!m) return;
  vp.box = orientedBox(vp.v.p) || { L: 10, D: 10, dx: 1, dy: 0, area: vp.area };
  if (vp.st.name === 'khrushchev' || vp.st.name === 'soviet_modernism') vp.series = seriesOf(vp.v, vp.box, vp.house);
  if (m.prepare) m.prepare(vp, ctx);
}

/** After the wall material, before a windowless volume returns. */
export function modernDress(vp, ctx) {
  if (vp.mod && vp.mod.dress) vp.mod.dress(vp, ctx);
}

/** End of `composeVolume` (every volume with windows): the module, then the present-day layer. */
export function modernFinish(vp, ctx) {
  if (vp.mod && vp.mod.compose) {
    vp.mod.compose(vp, ctx);
    for (const s of vp.segs) refreshLookups(s);
  }
  planToday(vp, ctx);
}

export { MODULES };
