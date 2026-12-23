/**
 * What the bridges mean for the mapped barriers (pure, used by the worker task of the barriers system):
 *
 * - a bridge that is dressed by the bridge kit has a railing on both edges already (src/world/bridges/build.js, and
 *   the leaves of a drawbridge theirs, bridges/leaf.js). The same railing is often mapped as a `fence` too, a hand's
 *   breadth beside it: Liteyny, Anichkov, Belinsky, Ioannovsky bridges. Laid as a fence it stands twice, and where
 *   the mapped line runs just outside the outline of the deck, on the river bed. `railCuts` takes those stretches out
 *   (of a retaining wall only what would stand on the deck as a second parapet: the wall at the foot of a ramp stays);
 * - the guard rails and fences along the roadway of a drawbridge (Blagoveshchensky) have a joint where the leaf
 *   parts from the fixed deck: `leafCuts` cuts them there, so that no bay reaches over the joint and hangs over the
 *   open pit or sticks into the foot of the raised leaf.
 *
 * Coordinates are those of the barrier lines: tile-local metres, x east, y north.
 */
import { inPolygon } from '../embankments/shore.js';
import { buildBridges } from '../bridges/build.js';
import { drawDeck, drawLeaves } from '../bridges/draw.js';

/** A mapped barrier this close to a railing of the kit, and along it, is that railing, metres. */
export const SAME_RAIL = 1;
/** ... with the line no more than this far off its direction (cosine, 25 degrees). */
const ALONG = 0.9;
/** Half of the gap a barrier has at a joint of a leaf, metres. */
export const JOINT_GAP = 0.1;
const STEP = 0.5;
/** Left-over pieces shorter than this beside a dropped stretch go with it. */
const CRUMB = 2;

/** Whether a mapped line comes near an edge of a deck of the tile (few do: elsewhere no bridge need be built). */
function nearEdge(tile, reach) {
  const r2 = reach * reach;
  for (const b of tile.bridges || []) {
    for (const ring of b.p || []) {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (let k = 0; k < ring.length; k += 2) {
        x0 = Math.min(x0, ring[k] / 100 - reach);
        x1 = Math.max(x1, ring[k] / 100 + reach);
        y0 = Math.min(y0, ring[k + 1] / 100 - reach);
        y1 = Math.max(y1, ring[k + 1] / 100 + reach);
      }
      for (const q of tile.barriers || []) {
        if (!mapped(q) || q.k === 'guard_rail') continue;
        for (let k = 0; k + 3 < q.pl.length; k += 2) {
          const ax = q.pl[k] / 100;
          const ay = q.pl[k + 1] / 100;
          const dx = q.pl[k + 2] / 100 - ax;
          const dy = q.pl[k + 3] / 100 - ay;
          if (Math.max(ax, ax + dx) < x0 || Math.min(ax, ax + dx) > x1 || Math.max(ay, ay + dy) < y0 || Math.min(ay, ay + dy) > y1) continue;
          const n = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
          for (let s = 0; s <= n; s++) {
            const x = ax + (dx * s) / n;
            const y = ay + (dy * s) / n;
            if (x < x0 || x > x1 || y < y0 || y > y1) continue;
            for (let e = 0, p = ring.length - 2; e < ring.length; p = e, e += 2) {
              const ex = ring[p] / 100;
              const ey = ring[p + 1] / 100;
              const ux = ring[e] / 100 - ex;
              const uy = ring[e + 1] / 100 - ey;
              const l2 = ux * ux + uy * uy;
              const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ex) * ux + (y - ey) * uy) / l2)) : 0;
              if ((x - ex - ux * t) ** 2 + (y - ey - uy * t) ** 2 < r2) return true;
            }
          }
        }
      }
    }
  }
  return false;
}

/** Whether the barriers system lays this record at all (parapets of the embankments and hedges are others' work). */
function mapped(q) {
  return !!q && Array.isArray(q.pl) && q.pl.length >= 4 && !q.wt && q.k !== 'hedge';
}

/** The leaves whose bridge has a deck in this tile. */
function tileLeaves(tile, opts) {
  const names = new Set();
  for (const b of tile.bridges || []) if (drawDeck(b)) names.add(b.n);
  const out = [];
  for (const n of names) out.push(...drawLeaves(n, opts.curbHeight, opts.waterLevel));
  return out;
}

/**
 * What of the bridges of a tile the barriers have to know.
 * @param {Object} tile decoded Tile
 * @param {{i: number, j: number, tileSize: number, curbHeight?: number, waterLevel?: number}} opts
 * @returns {{rails: Float64Array, plans: number[][][], leaves: Object[], ox: number, oy: number}|null} `rails`:
 *   `[x0, y0, x1, y1]` of every railing of the kit; `plans`: the outlines of the decks (rings, centimetres); null when no
 *   barrier has to do with a bridge
 */
export function deckContext(tile, opts) {
  if (!(tile.bridges || []).length || !(tile.barriers || []).some(mapped)) return null;
  const o = { i: opts.i, j: opts.j, tileSize: opts.tileSize, curbHeight: opts.curbHeight ?? 0.15, waterLevel: opts.waterLevel ?? -2.6, lod: 'near' };
  const leaves = tileLeaves(tile, o);
  const rails = [];
  if (nearEdge(tile, SAME_RAIL + 1)) {
    const { segs } = buildBridges(tile, o);
    for (let k = 0; k < segs.length; k += 6) rails.push(segs[k], -segs[k + 1], segs[k + 2], -segs[k + 3]);
  }
  if (!rails.length && !leaves.length) return null;
  const ox = o.i * o.tileSize;
  const oy = o.j * o.tileSize;
  for (const l of leaves) {
    for (const c of [-l.hw, l.hw]) {
      const at = (a) => [l.px + l.dx * a - l.dz * c - ox, -(l.pz + l.dz * a + l.dx * c) - oy];
      rails.push(...at(-l.tail), ...at(l.len));
    }
  }
  return { rails: Float64Array.from(rails), plans: tile.bridges.map((b) => b.p || []), leaves, ox, oy };
}

/**
 * The stretches of a line that are the railing of a bridge.
 * @param {number[]} pts x, y pairs @param {ArrayLike<number>} S arc length at each point
 * @param {ArrayLike<number>} rails
 * @param {number[][][]|null} [plans] outlines: only what stands on one of them counts
 * @returns {[number, number][]} intervals of arc length
 */
export function railCuts(pts, S, rails, plans = null) {
  const out = [];
  const L = S[S.length - 1];
  if (!rails.length) return out;
  let open = null;
  for (let k = 0; k + 1 < S.length; k++) {
    const l = S[k + 1] - S[k];
    if (l < 1e-6) continue;
    const ux = (pts[2 * k + 2] - pts[2 * k]) / l;
    const uy = (pts[2 * k + 3] - pts[2 * k + 1]) / l;
    const n = Math.max(1, Math.ceil(l / STEP));
    for (let q = 0; q < n; q++) {
      const s = (l * (q + 0.5)) / n;
      const x = pts[2 * k] + ux * s;
      const y = pts[2 * k + 1] + uy * s;
      let hit = false;
      for (let r = 0; r < rails.length && !hit; r += 4) {
        const dx = rails[r + 2] - rails[r];
        const dy = rails[r + 3] - rails[r + 1];
        const d = Math.hypot(dx, dy);
        if (d < 0.2 || Math.abs(ux * dx + uy * dy) < ALONG * d) continue;
        const rx = x - rails[r];
        const ry = y - rails[r + 1];
        const t = Math.max(0, Math.min(1, (rx * dx + ry * dy) / (d * d)));
        hit = (rx - dx * t) ** 2 + (ry - dy * t) ** 2 < SAME_RAIL * SAME_RAIL;
      }
      if (!hit || (plans && !plans.some((p) => inPolygon(p, x * 100, y * 100)))) continue;
      const a = S[k] + s - l / n / 2;
      const b = a + l / n;
      if (open && a - open[1] < CRUMB) open[1] = b;
      else out.push((open = [a, b]));
    }
  }
  if (out.length && out[0][0] < CRUMB) out[0][0] = 0;
  if (out.length && L - out[out.length - 1][1] < CRUMB) out[out.length - 1][1] = L;
  return out;
}

/**
 * The joints of the leaves of the drawbridges along a line: behind the tail, at the pivot and at the free end.
 * @param {number[]} pts @param {ArrayLike<number>} S
 * @param {{leaves: Object[], ox: number, oy: number}} ctx `deckContext`
 * @returns {[number, number][]} intervals of arc length to leave out
 */
export function leafCuts(pts, S, ctx) {
  const out = [];
  for (const l of ctx.leaves) {
    for (let k = 0; k + 1 < S.length; k++) {
      const seg = S[k + 1] - S[k];
      if (seg < 1e-6) continue;
      const rx0 = pts[2 * k] + ctx.ox - l.px;
      const rz0 = -(pts[2 * k + 1] + ctx.oy) - l.pz;
      const rx1 = pts[2 * k + 2] + ctx.ox - l.px;
      const rz1 = -(pts[2 * k + 3] + ctx.oy) - l.pz;
      const a0 = rx0 * l.dx + rz0 * l.dz;
      const a1 = rx1 * l.dx + rz1 * l.dz;
      const c0 = -rx0 * l.dz + rz0 * l.dx;
      const c1 = -rx1 * l.dz + rz1 * l.dx;
      if (Math.abs(a1 - a0) < 0.05) continue;
      for (const a of l.tail > 0 ? [-l.tail, 0, l.len] : [0, l.len]) {
        // the gap reaches a hand's breadth to both sides of the joint, also over the ends of the line
        const t = (a - a0) / (a1 - a0);
        const w = (JOINT_GAP * seg) / Math.abs(a1 - a0);
        if (t * seg < -w || t * seg > seg + w || Math.abs(c0 + (c1 - c0) * t) > l.hw) continue;
        out.push([S[k] + t * seg - w, S[k] + t * seg + w]);
      }
    }
  }
  return out;
}
