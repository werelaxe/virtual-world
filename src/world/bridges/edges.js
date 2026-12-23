/**
 * Where a bank and the decks of the bridges meet (DOM-free, pure: worker and unit tests).
 *
 * Two builders put iron beside the water: the embankments (src/world/embankments/build.js) along the banks and the
 * bridges (build.js) along the decks. Both ask here, so that they agree on every corner:
 * - a bank has **no** railing where a deck lies level with it, whether the deck runs over the edge of the bank or only
 *   comes up to it (`cutAtDecks`): that is the way onto the bridge;
 * - a deck **has** a railing along every edge beside which the floor is lower than a step, over water and over land,
 *   wings, platforms and slanting ends included, and none where a bank, a road or another deck adjoins
 *   (`guardedEdges`).
 * So whoever walks from the quay onto a bridge meets iron on his water side all the way, and nothing across it.
 *
 * Plan coordinates are tile-local metres (x east, y north) unless said otherwise.
 */
import { classify } from '../geom/grid.js';
import { inPolygon, offsetLine } from '../embankments/shore.js';
import { deckHeightAt } from '../bridges.js';

/** A floor this much lower than the deck is a drop: the same height as in terrain.js. */
export const DROP = 0.6;
/** A deck beside the edge that is higher than this is out of reach: just under what the player climbs (collision.js, 0.55). */
export const CLIMB = 0.54;
/**
 * A deck that ends short of the bank, or beside another deck, by no more than this adjoins it, metres. The outlines of
 * the map meet to within a few decimetres, and nobody (radius 0.3) falls through a slit of this width.
 */
export const JOIN = 0.45;
/** Distances beside an edge at which the floor is looked at. */
const PROBES = [0.1, 0.3, JOIN];
/** Under a deck this high above the bank people walk: the railing of the bank goes on there. */
export const HEADROOM = 1.9;
/** The roadway of a deck runs through an edge this near to the end of its axis (half of the widest decks), metres. */
const MOUTH = 14;
/** A step of a walker, metres: he gets over a pocket of water narrower than this without falling into it. */
const STRIDE = 0.9;
/** The bed: lower than any floor. */
const NOWHERE = -9;

/**
 * @typedef {Object} DeckPlan
 * @property {Object} b the BridgePiece
 * @property {number[][]} rings outline in tile metres
 * @property {number} x0 @property {number} y0 @property {number} x1 @property {number} y1 its bounds
 * @property {(x: number, y: number) => number} top height of the deck surface over a plan point
 * @property {number} th thickness
 * @property {{x: number, y: number, dx: number, dy: number}[]} tips the two ends of its axis and the direction there
 */

/**
 * The decks of a tile.
 * @param {Object} tile decoded tile
 * @param {{i: number, j: number, tileSize?: number, curbHeight?: number}} opts
 * @returns {DeckPlan[]}
 */
export function deckPlans(tile, opts) {
  const T = opts.tileSize || 250;
  const curb = opts.curbHeight !== undefined ? opts.curbHeight : 0.15;
  const e0 = (opts.i || 0) * T;
  const n0 = (opts.j || 0) * T;
  const out = [];
  for (const b of tile.bridges || []) {
    if (!b || !Array.isArray(b.p) || !b.p.length || b.p[0].length < 6) continue;
    const rings = b.p.map((ring) => Array.from(ring, (v) => v / 100));
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let k = 0; k < rings[0].length; k += 2) {
      x0 = Math.min(x0, rings[0][k]);
      x1 = Math.max(x1, rings[0][k]);
      y0 = Math.min(y0, rings[0][k + 1]);
      y1 = Math.max(y1, rings[0][k + 1]);
    }
    const line = Array.isArray(b.ax) && b.ax.length >= 4;
    const tips = [];
    for (const [k, q] of line ? [[0, 2], [b.ax.length - 2, b.ax.length - 4]] : []) {
      const dx = b.ax[k] - b.ax[q];
      const dy = b.ax[k + 1] - b.ax[q + 1];
      const l = Math.hypot(dx, dy) || 1;
      tips.push({ x: b.ax[k] - e0, y: b.ax[k + 1] - n0, dx: dx / l, dy: dy / l });
    }
    out.push({ b, rings, x0, y0, x1, y1, top: line ? (x, y) => deckHeightAt(b, e0 + x, n0 + y, curb) : () => curb, th: b.th > 0 ? b.th : 0.6, tips });
  }
  return out;
}

/** The largest notch in the outline of a deck that is paved over: its opening, metres, and its area, square metres. */
const NOTCH_WIDTH = 6;
const NOTCH_AREA = 8;
/** Less open water than this in a notch is left to the sills (`slits`), square metres. */
const WELL_AREA = 0.25;
/** Tiles whose decks have been closed. */
const closed = new WeakSet();

/**
 * Pave the notches in the ends of the decks. Where the outlines of a roadway and of its footways are joined the map
 * leaves a bite of a metre or two between the deck and the bank: a well of open water in the middle of a street (at
 * Kazansky Bridge, with a railing round it). Every builder that reads the outlines of the decks calls this first; the
 * tile is changed once.
 * @param {Object} tile decoded tile @param {number} [tileSize] metres
 */
export function closeNotches(tile, tileSize = 250) {
  if (closed.has(tile)) return;
  closed.add(tile);
  const wet = (x, y) => (tile.water || []).some((w) => w && Array.isArray(w.p) && inPolygon(w.p, x, y));
  for (const b of tile.bridges || []) {
    if (!b || !Array.isArray(b.p) || !b.p.length || b.p[0].length < 14) continue;
    let ring = b.p[0];
    let turn = 0;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) turn += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
    for (let i = 0; i < ring.length; i += 2) {
      for (let m = 2; m <= 6; m++) {
        const n = ring.length >> 1;
        if (n - m < 3) continue;
        const at = (k) => 2 * (((i >> 1) + k) % n);
        const ax = ring[at(0)];
        const ay = ring[at(0) + 1];
        const dx = ring[at(m)] - ax;
        const dy = ring[at(m) + 1] - ay;
        if (Math.hypot(dx, dy) > NOTCH_WIDTH * 100) continue;
        // (what the tile border cuts off goes on in the next tile)
        if ([[ax, dx], [ay, dy]].some(([v, d]) => Math.abs(d) < 2 && (v < 2 || v > tileSize * 100 - 2))) continue;
        // the area the path cuts out of the deck, and whether it reaches out over the water
        let area = 0;
        let well = false;
        for (let k = 0; k <= m; k++) {
          const q = at(k);
          const r = at(k === m ? 0 : k + 1);
          area += ring[q] * ring[r + 1] - ring[r] * ring[q + 1];
          if (k > 0 && k < m) well = well || wet(ring[q], ring[q + 1]);
        }
        area *= -Math.sign(turn) / 2e4;
        if (area < 0.05 || area > NOTCH_AREA || !well || [0.1, 0.5, 0.9].some((t) => wet(ax + dx * t, ay + dy * t))) continue;
        const path = [];
        for (let k = 0; k <= m; k++) path.push(ring[at(k)], ring[at(k) + 1]);
        if (wetArea(path, wet) < WELL_AREA) continue;
        const gone = new Set();
        for (let k = 1; k < m; k++) gone.add(at(k));
        ring = ring.filter((_, k) => !gone.has(k - (k % 2)));
        b.p = [ring, ...b.p.slice(1)];
        i = -2;
        break;
      }
    }
  }
}

/** Square metres of water inside a small ring (centimetres). */
function wetArea(ring, wet) {
  const xs = ring.filter((_, k) => k % 2 === 0);
  const ys = ring.filter((_, k) => k % 2 === 1);
  const q = 15;
  let n = 0;
  for (let x = Math.min(...xs) + q / 2; x < Math.max(...xs); x += q) for (let y = Math.min(...ys) + q / 2; y < Math.max(...ys); y += q) if (inPolygon([ring], x, y) && wet(x, y)) n++;
  return (n * q * q) / 1e4;
}

/** Whether a plan point lies on a deck. @param {DeckPlan} d */
export function onDeck(d, x, y) {
  return x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1 && inPolygon(d.rings, x, y);
}

/** How a deck lies over a bank whose top is at `top`: 1 level with it, 2 high above it, 3 in between. */
function overBank(d, x, y, top) {
  const h = d.top(x, y) - top;
  return h <= DROP ? 1 : h - d.th > HEADROOM ? 2 : 3;
}

/**
 * Cut a bank where the decks begin and end. The bank itself is looked at and lines up to `JOIN` towards the water: a
 * deck often ends right on the edge of the bank or a hand's breadth before it.
 * @param {number[]} pts flat x, y, water on the right @param {(k: number) => number} topOf height of the wall top along segment `k`
 * @param {DeckPlan[]} decks
 * @returns {{pts: number[], src: number[], deck: number[]}} per new segment: the segment it comes from, and 0 no deck,
 *   1 a deck level with the bank (the way onto a bridge), 2 a deck high above it, 3 a deck above it that leaves no room
 *   to walk there
 */
export function cutAtDecks(pts, topOf, decks) {
  const out = [pts[0], pts[1]];
  const src = [];
  const deck = [];
  const ts = [];
  for (let k = 0; k + 3 < pts.length; k += 2) {
    const ax = pts[k];
    const ay = pts[k + 1];
    const dx = pts[k + 2] - ax;
    const dy = pts[k + 3] - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len; // towards the water
    const ny = -dx / len;
    const top = topOf(k >> 1);
    ts.length = 0;
    ts.push(0, 1);
    const close = [];
    for (const d of decks) {
      if (Math.max(ax, ax + dx) + JOIN < d.x0 || Math.min(ax, ax + dx) - JOIN > d.x1 || Math.max(ay, ay + dy) + JOIN < d.y0 || Math.min(ay, ay + dy) - JOIN > d.y1) continue;
      close.push(d);
      for (const off of [0, ...PROBES]) crossings(ax + nx * off, ay + ny * off, dx, dy, d.rings, ts);
    }
    ts.sort((p, q) => p - q);
    const stateAt = (t) => {
      const x = ax + dx * t;
      const y = ay + dy * t;
      let above = 0;
      for (const d of close) {
        for (const off of [0, ...PROBES]) {
          const px = x + nx * off;
          const py = y + ny * off;
          if (!onDeck(d, px, py)) continue;
          const o = overBank(d, px, py, top);
          if (o === 1) return 1;
          if (off === 0) above = Math.max(above, o);
        }
      }
      return above;
    };
    // (a deck slopes: along a piece of bank it counts as level when either end of the piece can be stepped on)
    const pieceState = (t0, t1) => stateAt((t0 + t1) / 2) && [0.5, 0.05, 0.95].reduce((a, f) => { const s = stateAt(t0 + (t1 - t0) * f); return a === 1 || s === 1 ? 1 : Math.max(a, s); }, 0);
    let last = -1;
    let from = 0;
    for (let q = 0; q + 1 < ts.length; q++) {
      if ((ts[q + 1] - ts[q]) * len < 0.01 && q + 2 < ts.length) continue;
      const s = close.length ? pieceState(ts[q], ts[q + 1]) : 0;
      if (last >= 0 && s !== last && ts[q] - from > 1e-4) {
        out.push(ax + dx * ts[q], ay + dy * ts[q]);
        src.push(k >> 1);
        deck.push(last);
        from = ts[q];
      }
      last = s;
    }
    out.push(ax + dx, ay + dy);
    src.push(k >> 1);
    deck.push(Math.max(0, last));
  }
  return { pts: out, src, deck };
}

/** Parameters 0..1 at which the segment from (ax, ay) by (dx, dy) crosses the edges of rings, added to `ts`. */
function crossings(ax, ay, dx, dy, rings, ts) {
  for (const ring of rings) {
    for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
      const cx = ring[j];
      const cy = ring[j + 1];
      const ex = ring[i] - cx;
      const ey = ring[i + 1] - cy;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((cx - ax) * ey - (cy - ay) * ex) / den;
      const s = ((cx - ax) * dy - (cy - ay) * dx) / den;
      if (t > 1e-4 && t < 1 - 1e-4 && s >= 0 && s <= 1) ts.push(t);
    }
  }
}

/**
 * Height of the highest floor under `y` at a plan point: a deck, land, roadway, or nothing (water).
 * @param {{grid: Object, polyKind: Uint8Array, S: number, curb: number, decks: DeckPlan[], railed?: (x: number, y: number) => boolean, along?: (x: number, y: number, ox: number, oy: number) => boolean}} ground
 *   `grid` as bankStretches gives it; `railed`: whether a bank with a railing or a parapet runs past a point; `along`: whether it
 *   runs along the edge with this outward normal
 * @param {number} x @param {number} y @param {number} h only decks up to here count
 * @param {DeckPlan} [skip] this deck does not count
 */
export function floorAt(ground, x, y, h, skip) {
  const S = ground.S;
  const cx = Math.max(1, Math.min(S - 1, x * 100));
  const cy = Math.max(1, Math.min(S - 1, y * 100));
  const p = classify(ground.grid, cx, cy);
  let best = p < 0 ? ground.curb : ground.polyKind[p] === 2 ? NOWHERE : 0;
  for (const d of ground.decks) {
    if (d === skip || !onDeck(d, cx / 100, cy / 100)) continue;
    const t = d.top(x, y);
    if (t <= h && t > best) best = t;
  }
  return best;
}

/**
 * @typedef {Object} EdgeChain a run of the outline of a deck that needs a railing
 * @property {number[]} pts flat x, y along the edge of the deck, the drop on the right
 * @property {boolean} closed a whole ring (the last point repeats the first)
 * @property {[boolean, boolean]} joins whether its start and its end lie where a bank, a road or a deck adjoins
 * @property {[number, number]} [slit] how far off the adjoining thing is there, up to `JOIN`, metres
 * @property {boolean} [nub] only the notch of a corner, shorter than half a metre: no iron, but nobody walks there
 */

/**
 * The edges of a deck beside which there is a drop, as polylines along its outline.
 * @param {DeckPlan} d
 * @param {Object} ground see `floorAt`
 * @param {(x: number, y: number) => number} topAt height of the deck surface
 * @param {{mouths?: boolean, skip?: (x: number, y: number, long: boolean) => boolean, extra?: (x: number, y: number, long: boolean) => boolean,
 *   long?: (ax: number, ay: number, bx: number, by: number) => boolean}} [rule] `mouths`: no railing where the road of one deck
 *   goes on over another, though a step may lie between them, nor where another deck lies right on top (for what is seen; what stops a walker stays); `skip`: no railing here whatever lies beside (a leaf that
 *   opens); `extra`: a railing here all the same; `long`: whether an edge runs along the axis
 * @returns {EdgeChain[]}
 */
export function guardedEdges(d, ground, topAt, rule = {}) {
  const T = ground.S / 100;
  const border = (ax, ay, bx, by) => (ax < 0.02 && bx < 0.02) || (ay < 0.02 && by < 0.02) || (ax > T - 0.02 && bx > T - 0.02) || (ay > T - 0.02 && by > T - 0.02);
  const out = [];
  for (const ring of d.rings) {
    const n = ring.length >> 1;
    // the guarded pieces of every edge, in order round the ring
    const parts = [];
    for (let k = 0; k < n; k++) {
      const ax = ring[2 * k];
      const ay = ring[2 * k + 1];
      const bx = ring[2 * ((k + 1) % n)];
      const by = ring[2 * ((k + 1) % n) + 1];
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 1e-3) continue;
      if (border(ax, ay, bx, by)) {
        parts.push({ gap: true });
        continue;
      }
      const ox = (by - ay) / len; // outward: right-hand side
      const oy = -(bx - ax) / len;
      const long = rule.long ? rule.long(ax, ay, bx, by) : true;
      /** whether the axis of a deck ends at this edge, running through it, near a point of it */
      const mouth = (q, x, y) => q.tips.some((t) => Math.abs(t.dx * oy - t.dy * ox) < 0.6 && Math.abs((t.x - x) * ox + (t.y - y) * oy) < 2.5 && Math.hypot(t.x - x, t.y - y) < MOUTH);
      /** whether a deck lies over this one so low that nobody walks between them: iron would stick out of its surface */
      const buried = (q, x, y, h) => q.top(x, y) > h + CLIMB && q.top(x, y) - q.th < h + HEADROOM && onDeck(q, x - ox * 0.05, y - oy * 0.05);
      /** 1 a railing, 0 something adjoins, 2 only this same deck beyond a slit in it, -1 none for another reason */
      const state = (t) => {
        const x = ax + (bx - ax) * t;
        const y = ay + (by - ay) * t;
        if (rule.skip && rule.skip(x, y, long)) return -1;
        if (rule.extra && rule.extra(x, y, long)) return 1;
        const h = topAt(x, y);
        // (a deck that ends on the edge of a bank: one railing there, that of the bank)
        if (ground.along && h - ground.curb < DROP && ground.along(x, y, ox, oy)) return 0;
        for (const q of PROBES) {
          const px = x + ox * q;
          const py = y + oy * q;
          // (where pieces of one road meet end to end the map can give them different heights: never iron across it)
          if (rule.mouths) for (const o of ground.decks) if (o !== d && onDeck(o, px, py) && (mouth(d, x, y) || mouth(o, x, y) || buried(o, x, y, h))) return 0;
          if (h - floorAt(ground, px, py, h + CLIMB, d) > DROP) continue;
          // a strip of bank narrower than a foot beside the deck needs the railing here, unless the bank has its own
          if (q === JOIN || !ground.railed || ground.railed(px, py) || h - floorAt(ground, x + ox * JOIN, y + oy * JOIN, h + CLIMB, d) <= DROP) return 0;
        }
        return onDeck(d, x + ox * JOIN, y + oy * JOIN) ? 2 : 1;
      };
      const m = Math.max(1, Math.ceil(len / 0.5));
      let t0 = 0;
      let s0 = state(0.5 / m);
      for (let q = 1; q <= m; q++) {
        const s1 = q < m ? state((q + 0.5) / m) : NaN;
        if (s1 === s0) continue;
        let t1 = 1;
        if (q < m) {
          let lo = (q - 0.5) / m;
          let hi = (q + 0.5) / m;
          for (let it = 0; it < 9; it++) {
            const mid = (lo + hi) / 2;
            if (state(mid) === s0) lo = mid;
            else hi = mid;
          }
          t1 = (lo + hi) / 2;
        }
        parts.push({ s: s0, len: len * (t1 - t0), ax: ax + (bx - ax) * t0, ay: ay + (by - ay) * t0, bx: ax + (bx - ax) * t1, by: ay + (by - ay) * t1 });
        t0 = t1;
        s0 = s1;
      }
    }
    if (!parts.length) continue;
    // (the tip of a notch in the outline is no slit: the iron goes round it)
    fill(parts, 2, 1, 2);
    for (const p of parts) if (p.s === 2) p.s = 0;
    // an opening too narrow for a person between two railings is closed; a bit of iron shorter than that is left out, but
    // nobody shall step through the notch it stood at when open water lies beyond it (a pocket in the middle of a road
    // that goes on behind it is walked over)
    fill(parts, 0, 1, 0.5);
    const iron = parts.map((p) => p.s === 1);
    fill(parts, 1, 0, 0.5);
    parts.forEach((p, k) => {
      if (!iron[k] || p.s !== 0 || p.len < 0.2) return;
      const ux = (p.bx - p.ax) / p.len;
      const uy = (p.by - p.ay) / p.len;
      const x = (p.ax + p.bx) / 2;
      const y = (p.ay + p.by) / 2;
      const h = topAt(x, y);
      if (h - floorAt(ground, x + uy * STRIDE, y - ux * STRIDE, h + CLIMB, d) <= DROP) return;
      const w = 0.5; // as far as the railings of the banks beside it, which end over the corners of the notch
      out.push({ pts: [p.ax - ux * w, p.ay - uy * w, p.bx + ux * w, p.by + uy * w], closed: false, joins: [true, true], nub: true });
    });
    const first = parts.findIndex((p) => p.gap || p.s !== 1);
    if (first < 0) {
      const pts = [];
      for (const p of parts) pts.push(p.ax, p.ay);
      // start at the sharpest corner: the pattern of the iron has its seam there
      const at = sharpest(pts);
      const turned = [...pts.slice(2 * at), ...pts.slice(0, 2 * at)];
      turned.push(turned[0], turned[1]);
      out.push({ pts: turned, closed: true, joins: [false, false] });
      continue;
    }
    /**
     * How far what adjoins lies off the edge, at the end of a chain (`e` 1) or its start (-1). At a bank the whole
     * `JOIN`: the strip between its railing and the water is no way round either.
     */
    const slitAt = (p, e) => {
      const l = Math.hypot(p.bx - p.ax, p.by - p.ay) || 1;
      const ux = (p.bx - p.ax) / l;
      const uy = (p.by - p.ay) / l;
      const x = (e > 0 ? p.bx : p.ax) + ux * e * 0.05;
      const y = (e > 0 ? p.by : p.ay) + uy * e * 0.05;
      const h = topAt(x, y);
      for (let w = 0.05; w < JOIN; w += 0.05) {
        if (h - floorAt(ground, x + uy * w, y - ux * w, h + CLIMB, d) > DROP) continue;
        return ground.decks.some((o) => o !== d && onDeck(o, x + uy * w, y - ux * w)) ? w : JOIN;
      }
      return JOIN;
    };
    let chain = null;
    let before = null;
    let last = null;
    for (let q = 0; q <= parts.length; q++) {
      const p = parts[(first + q) % parts.length];
      if (q < parts.length && !p.gap && p.s === 1) {
        if (!chain) {
          chain = { pts: [p.ax, p.ay], closed: false, joins: [!!before && !before.gap && before.s === 0, false], slit: [JOIN, JOIN] };
          if (chain.joins[0]) chain.slit[0] = slitAt(p, -1);
          out.push(chain);
        }
        chain.pts.push(p.bx, p.by);
        last = p;
      } else if (chain) {
        chain.joins[1] = !p.gap && p.s === 0;
        if (chain.joins[1]) chain.slit[1] = slitAt(last, 1);
        chain = null;
      }
      before = p;
    }
  }
  return out;
}

/**
 * The slits beside a deck: the outlines of the map meet to within a few decimetres, and where the deck ends `JOIN` or
 * less short of a bank or of another deck one looks down to the water between the two, and falls through (the ground is
 * asked under the middle of a walker). The terrain covers them with sills (geom/terrain.js).
 * @param {DeckPlan} d @param {Object} ground see `floorAt`
 * @returns {number[][]} rings of four points in tile metres: two on the edge of the deck and two beyond the slit
 */
export function slits(d, ground) {
  const T = ground.S / 100;
  const out = [];
  const low = (x, y, h) => h - floorAt(ground, x, y, h + CLIMB) > DROP;
  for (const ring of d.rings) {
    for (let q = 0, p = ring.length - 2; q < ring.length; p = q, q += 2) {
      const ax = ring[p];
      const ay = ring[p + 1];
      const dx = ring[q] - ax;
      const dy = ring[q + 1] - ay;
      const len = Math.hypot(dx, dy);
      if (len < 0.02 || (ax < 0.02 && ring[q] < 0.02) || (ay < 0.02 && ring[q + 1] < 0.02) || (ax > T - 0.02 && ring[q] > T - 0.02) || (ay > T - 0.02 && ring[q + 1] > T - 0.02)) continue;
      const ox = dy / len;
      const oy = -dx / len;
      const m = Math.max(1, Math.ceil(len / 0.25));
      let from = -1;
      let wide = 0;
      for (let k = 0; k <= m; k++) {
        let w = 0;
        if (k < m) {
          const t = (k + 0.5) / m;
          const x = ax + dx * t;
          const y = ay + dy * t;
          const h = d.top(x, y);
          if (low(x + ox * 0.03, y + oy * 0.03, h)) {
            for (w = 0.06; w < JOIN + 0.05 && low(x + ox * w, y + oy * w, h); w += 0.04);
            if (w >= JOIN + 0.05) w = 0;
          }
        }
        // (one sill for a slit as wide as before, another where it widens)
        if (from >= 0 && (!w || Math.abs(w - wide) > 0.1)) {
          const s = Math.max(0, from - 0.5) / m;
          const e = Math.min(m, k + 0.5) / m;
          const c = wide + 0.1;
          out.push([ax + dx * s, ay + dy * s, ax + dx * e, ay + dy * e, ax + dx * e + ox * c, ay + dy * e + oy * c, ax + dx * s + ox * c, ay + dy * s + oy * c]);
          from = -1;
        }
        if (w && from < 0) from = k;
        wide = from === k ? w : Math.max(wide, w);
      }
    }
  }
  return out;
}

/** Runs of parts in state `a`, shorter than `max` and between parts in state `b` on both sides, become `b`. */
function fill(parts, a, b, max) {
  const n = parts.length;
  const start = parts.findIndex((p) => !p.gap && p.s === b);
  if (start < 0) return;
  for (let q = 1; q < n; q++) {
    const k = (start + q) % n;
    if (parts[k].gap || parts[k].s !== a) continue;
    const prev = parts[(k + n - 1) % n];
    if (prev.gap || prev.s !== b) continue;
    let len = 0;
    let e = 0;
    while (e < n && !parts[(k + e) % n].gap && parts[(k + e) % n].s === a) len += parts[(k + e++) % n].len;
    const next = parts[(k + e) % n];
    if (len < max && !next.gap && next.s === b) for (let z = 0; z < e; z++) parts[(k + z) % n].s = b;
  }
}

function sharpest(pts) {
  const n = pts.length >> 1;
  let best = 0;
  let turn = -1;
  for (let k = 0; k < n; k++) {
    const p = (k + n - 1) % n;
    const q = (k + 1) % n;
    const ux = pts[2 * k] - pts[2 * p];
    const uy = pts[2 * k + 1] - pts[2 * p + 1];
    const vx = pts[2 * q] - pts[2 * k];
    const vy = pts[2 * q + 1] - pts[2 * k + 1];
    const t = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy));
    if (t > turn) {
      turn = t;
      best = k;
    }
  }
  return best;
}

/**
 * The walls that stop a walker along an edge, a little inside it. Where something adjoins, the iron ends up to `JOIN`
 * before it; there the wall turns outwards and shuts the wedge between the two, so that nobody gets round the end of the
 * railing. (It runs along the edge of the neighbour: across no way.)
 * @param {EdgeChain} c @param {number} inset metres @returns {number[]} polyline, the drop on its right
 */
export function wallLine(c, inset) {
  const line = offsetLine(c.pts, -inset, c.closed);
  if (c.closed || c.nub) return line;
  for (const q of [0, 1]) {
    if (!c.joins[q]) continue;
    const a = q ? c.pts.length - 4 : 0;
    const dx = c.pts[a + 2] - c.pts[a];
    const dy = c.pts[a + 3] - c.pts[a + 1];
    const w = ((c.slit ? c.slit[q] : JOIN) + inset) / (Math.hypot(dx, dy) || 1);
    const at = q ? a + 2 : 0;
    const x = c.pts[at] + dy * w;
    const y = c.pts[at + 1] - dx * w;
    if (q) line.push(x, y);
    else line.unshift(x, y);
  }
  return line;
}

/**
 * Collision along a railing (a polyline in tile metres, the drop on its right), blocking from the left: cut into lengths
 * where the deck rises and falls, so that it is as high over the crown of a hump as at its foot.
 * @param {number[]} segs out: `x1, z1, x2, z2, y0, y1` @param {ArrayLike<number>} pts flat x, y
 * @param {(x: number, y: number) => number} topAt height of the deck surface
 * @param {number} below @param {number} above how far under and over the deck it reaches
 */
export function guardSegs(segs, pts, topAt, below, above) {
  for (let k = 0; k + 3 < pts.length; k += 2) {
    const x = pts[k];
    const y = pts[k + 1];
    const dx = pts[k + 2] - x;
    const dy = pts[k + 3] - y;
    const len = Math.hypot(dx, dy);
    if (len < 0.02) continue;
    // (the crown of a hump lies between the ends of a short deck: look every metre or so)
    const m = Math.max(1, Math.ceil(len / 1.25));
    let from = 0;
    let last = topAt(x, y);
    let lo = last;
    let hi = last;
    const put = (a, b) => segs.push(x + dx * b, -(y + dy * b), x + dx * a, -(y + dy * a), lo - below, hi + above);
    for (let q = 1; q <= m; q++) {
      const h = topAt(x + (dx * q) / m, y + (dy * q) / m);
      // (a flat stretch is one piece)
      if (from < (q - 1) / m && Math.max(hi, h) - Math.min(lo, h) > 0.25) {
        put(from, (q - 1) / m);
        from = (q - 1) / m;
        lo = hi = last;
      }
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
      last = h;
    }
    put(from, 1);
  }
}
