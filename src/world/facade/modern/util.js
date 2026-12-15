/**
 * Helpers shared by the modern style modules. No imports of the modules or of plan.js, so that the circular
 * import plan.js -> modern/index.js -> module -> util.js stays harmless.
 */
import { KIND_STREET, KIND_COURT } from '../segments.js';
import { srgbToLinearByte, hexToRgb } from '../../palette.js';
import { hashFloat } from '../../../core/rng.js';
import { STYLES } from '../styles.js';

/** Linear colour bytes (what the writer takes) of sRGB bytes or a `#rrggbb` string. */
export function lin(c) {
  const v = typeof c === 'string' ? hexToRgb(c) : c;
  return [srgbToLinearByte(v[0]), srgbToLinearByte(v[1]), srgbToLinearByte(v[2])];
}

/** sRGB bytes of `#rrggbb`. */
export const rgb = (hex) => hexToRgb(hex);

/** A seeded number 0..1 of a building. */
export const seeded = (vp, ...names) => hashFloat('modern', vp.bid, ...names);

/** Rebuild what `composeVolume` derives from a segment's openings, bays and balconies. */
export function refreshLookups(s) {
  s.archTop = 0;
  for (const o of s.open) {
    const top = Math.max(o.y1, o.portal || 0);
    if (o.type === 3 && top > s.archTop) s.archTop = top;
  }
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
 * mark the yard side (the long side that faces no street, where the entrances are).
 * Sets `seg.side` ('long' | 'end' | 'other') and `seg.yard` on every planned wall.
 * @returns {{longs: Object[], ends: Object[]}}
 */
export function classifySides(vp) {
  const box = vp.box;
  const longs = [];
  const ends = [];
  for (const s of vp.segs) {
    s.side = 'other';
    s.yard = false;
    if (!s.cols) continue;
    const along = Math.abs(s.tx * box.dx + s.ty * box.dy);
    if (along > 0.8 && s.L >= Math.min(0.35 * box.L, 12)) {
      s.side = 'long';
      longs.push(s);
    } else if (along < 0.45 && s.L >= 0.6 * box.D && s.L <= 1.25 * box.D + 1) {
      s.side = 'end';
      ends.push(s);
    }
  }
  if (longs.length) {
    // The yard side: the long walls with the least street in front; of two alike, the one the seed picks.
    const street = (s) => (s.kind === KIND_STREET ? 1 + s.street : 0);
    let min = Infinity;
    for (const s of longs) min = Math.min(min, street(s));
    const cands = longs.filter((s) => street(s) === min);
    const pickS = cands[Math.floor(seeded(vp, 'yard') * cands.length) % cands.length];
    // the outward normal of the picked wall: (ty, -tx); every long wall facing the same way is yard side too
    for (const s of longs) if (s.ty * pickS.ty + s.tx * pickS.tx > 0.5 && street(s) === min) s.yard = true;
  }
  return { longs, ends };
}

/** Centre of axis `k` of a segment, metres along it. */
export const axisX = (seg, k) => seg.m0 + (k + 0.5) * seg.a;

/** Remove the doors (and, with `shops`, the shop fronts) of a segment's ground floor and free their axes. */
export function clearDoors(seg, shops = false) {
  const drop = (o) => o.type === 2 || (shops && (o.type === 4 || o.type === 5));
  seg.open = seg.open.filter((o) => !drop(o));
  for (let k = 0; k < seg.N; k++) if (seg.cols[k] === 2 || (shops && (seg.cols[k] === 4 || seg.cols[k] === 5))) seg.cols[k] = 0;
  if (shops) seg.shops = false;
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

/** The longest planned wall of a kind (or of any kind), or null. */
export function longest(vp, kind) {
  let best = null;
  for (const s of vp.segs) if (s.cols && s.N && (kind === undefined || s.kind === kind) && (!best || s.L > best.L)) best = s;
  return best;
}

/** Swap the wall colour of the emission context for one wall (restored by `restoreColour`). */
export function swapColour(E, wallLin) {
  if (!E._linSave) E._linSave = E.lin;
  E.lin = Object.assign({}, E._linSave, { wall: wallLin, ground: wallLin });
}
export function restoreColour(E) {
  if (E._linSave) {
    E.lin = E._linSave;
    E._linSave = null;
  }
}

/**
 * Share of pre-1917 houses among the buildings of the tile being planned (the old core and the old factory
 * districts have most), cached on the plan context.
 */
export function historicShare(ctx) {
  if (!ctx || !ctx.buildings) return 0.5;
  if (ctx._histShare === undefined) {
    let h = 0;
    let n = 0;
    for (const b of ctx.buildings) {
      const ar = b.arData !== undefined && b.arData !== null ? b.arData : b.ar;
      if (!ar || ar === 'utility' || ar === 'industrial') continue;
      n++;
      if (STYLES[ar] && STYLES[ar].pre1917) h++;
    }
    ctx._histShare = n ? h / n : 0.5;
  }
  return ctx._histShare;
}

export { KIND_STREET, KIND_COURT };
