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
import { KIND_STREET, KIND_COURT } from '../segments.js';
import { planToday } from '../today.js';
import { srgbToLinearByte, hexToRgb } from '../../palette.js';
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

/** Linear colour bytes (what the writer takes) of sRGB bytes or a `#rrggbb` string. */
export function lin(c) {
  const rgb = typeof c === 'string' ? hexToRgb(c) : c;
  return [srgbToLinearByte(rgb[0]), srgbToLinearByte(rgb[1]), srgbToLinearByte(rgb[2])];
}

/** sRGB bytes of `#rrggbb`. */
export const rgb = (hex) => hexToRgb(hex);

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

/** Rebuild what `composeVolume` derives from a segment's openings, bays and balconies. */
export function refreshLookups(s) {
  s.archTop = 0;
  for (const o of s.open) if (o.type === 3 && Math.max(o.y1, o.portal || 0) > s.archTop) s.archTop = Math.max(o.y1, o.portal || 0);
  s.bayAt = undefined;
  s.balcAt = undefined;
  if (s.bays && s.bays.length) {
    const bays = s.bays;
    s.bayAt = (fi, k) => bays.some((b) => b.k === k && fi >= b.f0 && fi <= b.f1);
  }
  if (s.balc && s.balc.length) {
    const set = new Set();
    for (const b of s.balc) for (let k = b.k0; k <= b.k1; k++) set.add(b.fi * 4096 + k);
    s.balcAt = (fi, k) => set.has(fi * 4096 + k);
  }
}

/**
 * Sort the walls of a free-standing block into long sides and ends by the direction of its oriented box, and
 * mark the yard side (the long side that faces no street) where the entrances are.
 * Sets `seg.side` ('long' | 'end' | 'other') and `seg.yard` on every planned wall.
 * @returns {{longs: Object[], ends: Object[]}}
 */
export function classifySides(vp) {
  const box = vp.box;
  const longs = [];
  const ends = [];
  for (const s of vp.segs) {
    if (!s.cols) continue;
    const along = Math.abs(s.tx * box.dx + s.ty * box.dy);
    if (along > 0.8 && s.L >= Math.min(0.35 * box.L, 12)) {
      s.side = 'long';
      longs.push(s);
    } else if (along < 0.45 && s.L >= 0.6 * box.D && s.L <= 1.25 * box.D + 1) {
      s.side = 'end';
      ends.push(s);
    } else s.side = 'other';
    s.yard = false;
  }
  if (longs.length) {
    // The yard side: a long wall with no street in front; of two alike, the one the seed picks.
    const street = (s) => (s.kind === KIND_STREET ? 1 + s.street : 0);
    const rank = longs.map((s) => street(s));
    const min = Math.min(...rank);
    const cands = longs.filter((s, i) => rank[i] === min);
    // All long walls on one side of the box (a bent block) count as the yard side together.
    const pick = cands[Math.floor(vp.seed * 7919) % cands.length];
    const nx = -pick.ty;
    const ny = pick.tx;
    for (const s of longs) if (-s.ty * nx + s.tx * ny > 0.5 && (s.kind === KIND_COURT || street(s) === min)) s.yard = true;
  }
  return { longs, ends };
}

/** Centre of axis `k` of a segment, metres along it. */
export const axisX = (seg, k) => seg.m0 + (k + 0.5) * seg.a;

/** Remove the ground floor openings (except real passages) of a segment and free their axes. */
export function clearGround(seg, keepTypes = [3]) {
  seg.open = seg.open.filter((o) => keepTypes.includes(o.type) && o.real !== false);
  for (let k = 0; k < seg.N; k++) if (!keepTypes.includes(seg.cols[k])) seg.cols[k] = 0;
  seg.shops = false;
}

/** Add an opening and keep the list sorted. */
export function addOpen(seg, o) {
  seg.open.push(o);
  seg.open.sort((p, q) => p.x0 - q.x0);
  return o;
}

/** A weighted pick from `[[value, weight], ...]` with a number 0..1. */
export function pick(pairs, t) {
  let total = 0;
  for (const p of pairs) total += p[1];
  let x = t * total;
  for (const p of pairs) {
    x -= p[1];
    if (x < 0) return p[0];
  }
  return pairs[pairs.length - 1][0];
}

/** Copy the style row once per volume so that a module can change its ranges. */
export function ownStyle(vp, changes) {
  vp.st = Object.assign({}, vp.st, changes);
  return vp.st;
}

export { MODULES };
