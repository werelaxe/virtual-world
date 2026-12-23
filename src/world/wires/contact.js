/**
 * Where the trolleybus and tram contact wires run (docs/style/street.md 6.5), from the navigation data: one line
 * per directed street edge a trolleybus route uses (over the centre of its kerb lane, the pair of wires
 * `PAIR_SPACING` apart, as src/sim/transit `wireLine` aims the poles), and one line per tram track (over its axis).
 * Heights follow the roadway and the bridge decks (`CONTACT_HEIGHT` above them). The navigation learns the deck of a
 * bridge only when a tile of it has loaded, long after the lines are laid: `followDecks` lifts them then.
 *
 * The lamp placement (worker) hangs the span wires on these lines; the wire renderer draws them. Both get the
 * same lines from `contactLines(nav)` (memoised per nav object).
 */
import { CONTACT_HEIGHT, PAIR_SPACING } from './kinds.js';
import { hashFloat } from '../../core/rng.js';
import { jointed } from './joints.js';

/**
 * @typedef {Object} ContactLine
 * @property {Float32Array} pts world x, y, z per point (y = height of the wire)
 * @property {boolean} pair a trolleybus pair (else one tram wire)
 * @property {boolean} primary seeds span stations (one direction per street edge)
 * @property {number} x0 @property {number} z0 @property {number} x1 @property {number} z1 bounding box
 * @property {number} rev revision of the lines (`ContactLines.rev`) that last changed its heights, 0 = as laid
 * @property {number} flat id of the bridge it runs over while the deck of that is not known (`pts` are as over a flat
 *   one), else 0
 */

/**
 * @typedef {Object} ContactLines
 * @property {ContactLine[]} lines @property {Map<string, number[]>} byTile @property {number} tileSize
 * @property {number} rev goes up when `followDecks` changed lines
 * @property {{version: number, hasBridge: (id: number) => boolean}|null} heights the heights the lines follow
 * @property {number} seen the version of `heights` last looked at
 * @property {Array<{L: ContactLine, bridge: number, lay: () => (Float32Array|null)}>} waiting lines on bridges whose
 *   deck is not known yet, and how to lay each again
 */

const cache = new WeakMap();

/**
 * All contact wire lines of a nav runtime.
 * @param {Object} nav `ctx.world.nav`
 * @param {{tileSize?: number, step?: number}} [o]
 * @returns {ContactLines}
 */
export function contactLines(nav, o = {}) {
  if (!nav || nav.empty) return { lines: [], byTile: new Map(), tileSize: o.tileSize || 250, rev: 0, heights: null, seen: 0, waiting: [] };
  const hit = cache.get(nav);
  if (hit) return hit;
  const H = nav.heights && typeof nav.heights.hasBridge === 'function' ? nav.heights : null;
  const waiting = [];
  const add = (g, de, off, pair, primary) => {
    const lay = () => line(g, de, off, step);
    const pts = lay();
    if (!pts) return;
    const L = finish(pts, pair, primary);
    lines.push(L);
    const bridge = H && g.edgeBridge ? g.edgeBridge[de >> 1] : 0;
    if (bridge && !H.hasBridge(bridge)) {
      L.flat = bridge;
      waiting.push({ L, bridge, lay });
    }
  };
  const T = o.tileSize || 250;
  const step = o.step || 4;
  const lines = [];
  const tr = nav.transit;
  const streets = (tr && tr.graphs && tr.graphs.streets) || nav.streets;
  // trolleybus: every directed edge a trolleybus route uses
  if (tr && Array.isArray(tr.routes) && streets) {
    const wired = new Set();
    for (const r of tr.routes) {
      if (r.type !== 'trolleybus') continue;
      for (const run of r.runs || []) for (const de of run.des || []) wired.add(de);
    }
    const sorted = [...wired].sort((a, b) => a - b);
    for (const de of sorted) {
      const twin = de ^ 1;
      const lanes = typeof streets.lanes === 'function' ? streets.lanes(de) : streets.deLanes ? streets.deLanes[de] : 1;
      const off = streets.laneOffset(de, Math.max(0, lanes - 1));
      add(streets, de, off, true, !wired.has(twin) || de < twin);
    }
  }
  // tram: every track once
  const tram = (tr && tr.graphs && tr.graphs.tram) || nav.tram;
  if (tram && tram.edgeCount > 0) {
    for (let e = 0; e < tram.edgeCount; e++) {
      add(tram, e * 2, 0, false, true);
    }
  }
  const byTile = new Map();
  const margin = 40;
  lines.forEach((L, idx) => {
    const seen = new Set();
    const p = L.pts;
    for (let k = 0; k < p.length; k += 3) {
      const e = p[k];
      const n = -p[k + 2];
      for (const de of [-margin, margin]) {
        for (const dn of [-margin, margin]) {
          const key = `${Math.floor((e + de) / T)}_${Math.floor((n + dn) / T)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          let list = byTile.get(key);
          if (!list) byTile.set(key, (list = []));
          list.push(idx);
        }
      }
    }
  });
  const out = { lines, byTile, tileSize: T, rev: 0, heights: H, seen: H ? H.version : 0, waiting };
  cache.set(nav, out);
  return out;
}

/**
 * Lift the lines over the bridges that have become known since the last call. Cheap while there are none.
 * @param {ContactLines} C
 * @returns {boolean} lines changed (`C.rev` went up; theirs is the new `rev`)
 */
export function followDecks(C) {
  if (!C.heights || C.heights.version === C.seen) return false;
  C.seen = C.heights.version;
  const rev = C.rev + 1;
  C.waiting = C.waiting.filter((w) => {
    if (!C.heights.hasBridge(w.bridge)) return true;
    const pts = w.lay();
    if (pts) {
      w.L.pts = pts;
      w.L.rev = C.rev = rev;
      w.L.flat = 0;
    }
    return false;
  });
  return C.rev === rev;
}

function line(g, de, off, step) {
  const size = g.polylineSize(de, step);
  if (!(size >= 2)) return null;
  const pts = new Float32Array(size * 3);
  const n = g.polyline(de, off, pts, 1, step);
  if (n < 2) return null;
  for (let k = 0; k < n; k++) pts[k * 3 + 1] += CONTACT_HEIGHT;
  return n * 3 === pts.length ? pts : pts.slice(0, n * 3);
}

function finish(pts, pair, primary) {
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (let k = 0; k < pts.length; k += 3) {
    x0 = Math.min(x0, pts[k]);
    x1 = Math.max(x1, pts[k]);
    z0 = Math.min(z0, pts[k + 2]);
    z1 = Math.max(z1, pts[k + 2]);
  }
  return { pts, pair, primary, x0, z0, x1, z1, rev: 0, flat: 0 };
}

/**
 * The lines near one tile, packed for the `lamps.tile` worker task (place.js `WireLines`).
 * @param {ContactLines} C
 * @param {number} i @param {number} j
 * @returns {{pts: Float32Array, offs: Int32Array, pair: Uint8Array, primary: Uint8Array, bridge: Int32Array}|null}
 *   `bridge`: `ContactLine.flat`. A tile is built before the navigation hears of its bridges, but it holds their decks
 */
export function linesForTile(C, i, j) {
  followDecks(C);
  const idx = C.byTile.get(`${i}_${j}`);
  if (!idx || !idx.length) return null;
  let total = 0;
  for (const k of idx) total += C.lines[k].pts.length / 3;
  const pts = new Float32Array(total * 3);
  const offs = new Int32Array(idx.length + 1);
  const pair = new Uint8Array(idx.length);
  const primary = new Uint8Array(idx.length);
  const bridge = new Int32Array(idx.length);
  let at = 0;
  idx.forEach((k, q) => {
    const L = C.lines[k];
    offs[q] = at;
    pts.set(L.pts, at * 3);
    at += L.pts.length / 3;
    pair[q] = L.pair ? 1 : 0;
    primary[q] = L.primary ? 1 : 0;
    bridge[q] = L.flat;
  });
  offs[idx.length] = at;
  return { pts, offs, pair, primary, bridge };
}

/**
 * The wires of every contact line, ready to draw: one polyline per wire (two for a trolleybus pair, `PAIR_SPACING`
 * apart across the line), each point lowered by the sag of its bay between two hangers `bay` metres apart, and cut at
 * the joints of the drawbridges (`joints`, wires/joints.js).
 * @param {{lines: ContactLine[]}} C `contactLines` result
 * @param {{bay?: number, sag?: number, joints?: import('./joints.js').JointedSpan[]}} [o]
 * @returns {Array<{wires: Float32Array[], x0: number, z0: number, x1: number, z1: number}>} one per line, in order
 */
export function contactWires(C, o = {}) {
  const bay = o.bay || 30;
  const sag = o.sag ?? 0.07;
  const out = [];
  for (const L of C.lines) {
    const p = L.pts;
    const n = p.length / 3;
    // arc length and the hanger phase (the same rhythm on both wires of a pair)
    const s = new Float32Array(n);
    for (let k = 1; k < n; k++) s[k] = s[k - 1] + Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 2] - p[k * 3 - 1]);
    const phase = hashFloat('contact-bay', Math.round(p[0]), Math.round(p[2])) * bay;
    const offs = L.pair ? [-PAIR_SPACING / 2, PAIR_SPACING / 2] : [0];
    const wires = offs.map((off) => {
      const w = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) {
        const a = Math.max(0, k - 1);
        const b = Math.min(n - 1, k + 1);
        let dx = p[b * 3] - p[a * 3];
        let dz = p[b * 3 + 2] - p[a * 3 + 2];
        const l = Math.hypot(dx, dz) || 1;
        dx /= l;
        dz /= l;
        const u = ((s[k] + phase) / bay) % 1;
        // across the line in the ground plane (to the right of its direction)
        w[k * 3] = p[k * 3] - dz * off;
        w[k * 3 + 1] = p[k * 3 + 1] - sag * 4 * u * (1 - u);
        w[k * 3 + 2] = p[k * 3 + 2] + dx * off;
      }
      return o.joints ? jointed(w, L, o.joints) : w;
    });
    out.push({ wires, x0: L.x0, z0: L.z0, x1: L.x1, z1: L.z1 });
  }
  return out;
}
