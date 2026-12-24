/**
 * Where the roadway of a deck lies. Most decks are a straight strip: a footway of one width along each edge and
 * asphalt between. But the city's decks are also joined from several roads (Bolsheokhtinsky Bridge with its ramps,
 * Betancourt Bridge, the viaducts of the embankments): there the carriageways fan out from the axis, and a footway
 * laid at one distance from the axis ran across the lanes, with cars and buses driving over the slabs among people.
 *
 * `roadwayOf(ways, b, stripAt)` finds where the drawn ways of a deck (`Tile.ways` with `br` = its id) leave the strip,
 * and how far outside the roadway a point lies there; null for all the other decks, which keep their two straight
 * kerbs. DOM-free, runs in the bridge worker.
 */
import { isDrivable } from '../roads/surfaces.js';

/** The kerb stands this far outside the edge of the lanes, metres. */
const MARGIN = 0.25;
/** A carriageway that reaches this much past the straight kerb line leaves the strip, metres. */
const LEAVES = 0.3;
/** The kerb comes back to the straight line over this length, metres. */
export const EASE = 6;
/** The triangles round it are at most about this big, metres. */
export const ROADWAY_STEP = 2.4;

/**
 * @param {Object[]} ways `Tile.ways` @param {Object} b the BridgePiece
 * @param {(x: number, y: number) => {s: number, d: number, out: number}} stripAt station `s`, offset `d` (left
 *   positive) and distance outside the straight kerb line (`out`, negative on the roadway) of a point, tile metres
 * @returns {{outside: (x: number, y: number, s: number, d: number) => number,
 *   box: number[]}|null} `box` (x0, y0, x1, y1): the part of the deck where the roadway leaves the strip; `outside`:
 *   metres outside the roadway there (negative on it), Infinity elsewhere
 */
export function roadwayOf(ways, b, stripAt) {
  const segs = [];
  /** The stations between which it leaves the strip, on the left (0) and on the right half of the deck (1). */
  const sides = [null, null];
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const w of ways || []) {
    if (!w || w.br !== b.id || !isDrivable(w.k) || !Array.isArray(w.pl) || w.pl.length < 4) continue;
    const hw = (w.w || 3.5) / 2 + MARGIN;
    const p = w.pl;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const ax = p[k] / 100;
      const ay = p[k + 1] / 100;
      const dx = p[k + 2] / 100 - ax;
      const dy = p[k + 3] / 100 - ay;
      const len = Math.hypot(dx, dy);
      if (len < 1e-3) continue;
      segs.push(ax, ay, dx, dy, len * len, hw);
      const n = Math.max(1, Math.ceil(len / 2));
      for (let q = 0; q <= n; q++) {
        const x = ax + (dx * q) / n;
        const y = ay + (dy * q) / n;
        const at = stripAt(x, y);
        if (at.out + hw < LEAVES) continue;
        const i = at.d >= 0 ? 0 : 1;
        const r = sides[i] || (sides[i] = { s0: Infinity, s1: -Infinity });
        r.s0 = Math.min(r.s0, at.s - hw - EASE);
        r.s1 = Math.max(r.s1, at.s + hw + EASE);
        box[0] = Math.min(box[0], x - hw - EASE);
        box[1] = Math.min(box[1], y - hw - EASE);
        box[2] = Math.max(box[2], x + hw + EASE);
        box[3] = Math.max(box[3], y + hw + EASE);
      }
    }
  }
  if (!sides[0] && !sides[1]) return null;
  const outside = (x, y, s, d) => {
    const r = sides[d >= 0 ? 0 : 1];
    if (!r || s < r.s0 || s > r.s1) return Infinity;
    let best = Infinity;
    for (let k = 0; k < segs.length; k += 6) {
      const px = x - segs[k];
      const py = y - segs[k + 1];
      const t = Math.max(0, Math.min(1, (px * segs[k + 2] + py * segs[k + 3]) / segs[k + 4]));
      const d = Math.hypot(px - segs[k + 2] * t, py - segs[k + 3] * t) - segs[k + 5];
      if (d < best) best = d;
    }
    // (at both ends the lanes reach no more than LEAVES past the straight kerb: it takes over there)
    return best + Math.max(0, 1 - Math.min(s - r.s0, r.s1 - s) / EASE) * (LEAVES + 0.1);
  };
  return { outside, box };
}
