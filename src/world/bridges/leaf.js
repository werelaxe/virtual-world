/**
 * Builder of one leaf of a drawbridge (DOM-free: runs in a worker and in the unit tests).
 *
 * A leaf is the lifting part of a deck from its pivot axis to its free end, plus a short tail of roadway behind
 * the axis (draw.js describes the frame). The tile builder (build.js) leaves that part of the deck out; this one
 * builds it as its own mesh, in metres from the pivot point in world axes with the leaf DOWN, so that the runtime
 * only turns it about the axis:
 *
 * - the deck: asphalt roadway, raised granite kerbs, slab footways, in the same pattern coordinates as the fixed
 *   deck (`aEmb.x` = station along the bridge, `aEmb.z` = distance from the baked axis), so the two meet without a
 *   seam when the leaf is down;
 * - the steel that shows when it is up: side girders with their rib and cornice, the deck plate from below, a row
 *   of riveted main girders that are deep at the root and shallow at the free end, cross girders every few metres
 *   and diagonal wind bracing between them (the lattice of life.md 10.4), the plate that closes the cut end of the
 *   deck, the root plate and the underside of the tail;
 * - instance lists for the railing kit: the iron bays of the bridge's pattern, their posts and the lamp columns
 *   that stand on the leaf (at the same stations along the bridge as the tile builder would have put them);
 * - the red lights of the free end (landmarks.md: "open leaves show a red light at the tip");
 * - the walkable top as triangles in leaf coordinates, for the ground under the player's feet.
 *
 * Extra vertex attribute `aLeaf`: x = light of the leaf's own lamps on this vertex (they turn with the leaf, so
 * it is baked: the plan-projected light map of the lamps system cannot follow a tilted deck), y = how much of the
 * white floodlight from below it gets (the steel under the deck).
 */
import { Stone, lin } from '../embankments/build.js';
import { KIND } from '../embankments/patterns.js';
import { POST, RAILINGS } from '../embankments/rules.js';
import { bridgeStyle, ASPHALT, SLABS } from './types.js';
import { cityDraw } from './schedule.js';
import { drawLeaves, leafRest, leafDepth, BARRIER_AHEAD } from './draw.js';

const KERB_H = 0.12;
const KERB_W = 0.3;
/** How far the railing of a river bridge runs on past the water (build.js RAIL_EXT). */
const RAIL_EXT = 4;
/** How far inside the ends of the leaf its first and last railing posts stand. */
export const END_POST = 0.18;
/** Width of the fixed strip of deck that stays on each side wall of the pit beside the tail. */
export const PIT_WALL = 0.5;

const C_ASPHALT = lin(ASPHALT);
const C_SLABS = lin(SLABS);
const C_KERB = lin(0x8f8780);

/**
 * Lamp columns of the bridges by post kind: height of the lamp head above the deck, intensity `I` and reach of the
 * pool (a pool of about 1.7 on the footway, as a street post). Shared with lamps/place.js `_bridgeLights`.
 */
export const HEADS = { [POST.NEVALAMP]: [5.35, 155, 26], [POST.CANDELABRA]: [5.5, 165, 28], [POST.TORCHERE]: [3.6, 93, 18] };

/**
 * Stations along the baked axis where the lamp columns of a bridge stand (both sides): every `lampPitch` over the
 * water and a little beyond. The tile builder and the leaf builder share it, so the row runs on across the joint.
 * @param {{wet: number[], L: number}} deck entry of cityDraw().decks (or any `{wet: [a, b], L}`)
 * @param {number} pitch
 * @returns {number[]}
 */
export function lampStations(deck, pitch) {
  const r0 = Math.max(0.5, deck.wet[0] - RAIL_EXT);
  const r1 = Math.min(deck.L - 0.5, deck.wet[1] + RAIL_EXT);
  const out = [];
  if (!(pitch > 0)) return out;
  for (let s = r0 + pitch / 2; s < r1 - 2; s += pitch) out.push(s);
  return out;
}

/**
 * Light over the middle of the wide roadways of the Neva bridges. The columns stand on the edges, 11 to 18 m from
 * the middle, and each throws its light down onto its own footway; what two rows of them and the lamps hung over
 * the carriageway give there in the real city, an even, dimmer light [E], is a row of sources without a lamp of
 * their own over the axis, at every column and halfway between: `lift` metres above the heads, `gain` of their
 * intensity, on decks at least `minHalf` wide to each side.
 */
export const FILL = Object.freeze({ lift: 3, gain: 0.95, minHalf: 9, reach: 30 });

/** The style of a bridge of cityDraw().decks, as the tile builder resolves it. */
export function drawStyle(name) {
  const d = cityDraw().decks[name];
  return bridgeStyle({ n: name, k: 'road', L: d.L, wt: 1 }, cityDraw().water, d.wet[1] - d.wet[0], d.side[0] + d.side[1]);
}

/**
 * Where the barriers of a draw span stand and what closes on them: one line across the fixed deck before each
 * pivot (and beyond the free end of a single leaf), with a boom over each half of the roadway hinged on a post at
 * the kerb and a short gate over each footway hinged at the railing.
 * @param {string} name @param {number} [curb] @param {number} [waterLevel]
 * @returns {Array<{leaf: import('./draw.js').Leaf, a: number, out: number, y: number,
 *   booms: Array<{c: number, len: number, toward: number, road: boolean}>}>} `a`: leaf coordinate of the line,
 *   `out`: +1 / -1, the direction along `a` that leads away from the span, `y`: world height of the deck there;
 *   per boom: `c` of its hinge, its length and the direction across (+1: towards greater `c`) it reaches when down
 */
export function barrierLines(name, curb = 0.15, waterLevel = -2.6) {
  const leaves = drawLeaves(name, curb, waterLevel);
  if (!leaves.length) return [];
  const st = drawStyle(name);
  const out = [];
  for (const leaf of leaves) {
    const hw = leaf.hw;
    const footway = st.footway > 0 && hw - st.footway > 2 ? st.footway : 0;
    const kc = hw - footway - KERB_W;
    const booms = [];
    for (const side of [-1, 1]) {
      booms.push({ c: side * (kc + KERB_W / 2), len: kc - 0.2, toward: -side, road: true });
      if (footway > 1.4) booms.push({ c: side * (hw - 0.75), len: footway - 0.95, toward: -side, road: false });
    }
    const line = (a, dir) => out.push({ leaf, a, out: dir, y: leaf.py + leafRest(leaf, a, curb), booms });
    line(-BARRIER_AHEAD, -1);
    if (leaves.length === 1) line(leaf.len + BARRIER_AHEAD, 1);
  }
  return out;
}

/**
 * @param {{name: string, k: number, curbHeight?: number, waterLevel?: number}} opts bridge name and leaf index
 * @returns {{mesh: Object|null, bays: Float32Array, posts: Float32Array, tips: Float32Array, lamps: Float32Array,
 *   walk: Float32Array, stats: Object}|null} `bays` / `posts`: railing-kit records in metres from the pivot (x, z)
 *   and world y; `tips`, `lamps`: leaf coordinates (a, h, c) of the red lights and of the lamp heads; `walk`: the
 *   walkable top as triangles of leaf coordinates (9 numbers each)
 */
export function buildLeaf(opts) {
  const curb = opts.curbHeight ?? 0.15;
  const leaf = drawLeaves(opts.name, curb, opts.waterLevel ?? -2.6)[opts.k | 0];
  if (!leaf) return null;
  const deck = cityDraw().decks[opts.name];
  const st = drawStyle(opts.name);
  const stone = new Stone();
  const { dx, dz, hw, len, tail } = leaf;
  const rest = (a) => leafRest(leaf, a, curb);
  const depth = (a) => leafDepth(leaf, a);
  const P = (a, h, c) => [dx * a - dz * c, h, dz * a + dx * c];
  const stn = (a) => leaf.s0 + leaf.sd * a;
  /** Signed distance left of the baked axis: the pattern coordinate across the deck. */
  const dOf = (c) => leaf.off + leaf.flip * c;
  // facing hints in world axes
  const U = [dx, 0, dz];
  const K = [-dz, 0, dx];
  const rnd = 0.37 + 0.1 * leaf.k;
  const cFascia = lin(st.fascia);
  const cRib = cFascia.map((v) => Math.round(v * 0.55));
  const cSteel = lin(st.steel).map((v) => Math.round(v * 0.8));
  const cDark = cSteel.map((v) => Math.round(v * 0.6));

  // ---- stations along the leaf
  const as = [];
  if (tail > 0) as.push(-tail);
  const nSeg = Math.max(4, Math.round(len / 2.4));
  for (let i = 0; i <= nSeg; i++) as.push((len * i) / nSeg);

  // ---- the deck top: zones across (c from -hw to hw)
  const footway = st.footway > 0 && hw - st.footway > 2 ? st.footway : 0;
  const kc = hw - footway - KERB_W; // kerb line
  /** @type {Array<[number, number, number]>} zone edges: c0, c1, zone (0 road, 1 footway, 2 kerb) */
  const zones = [];
  if (footway) {
    zones.push([-hw, -kc - KERB_W, 1], [-kc - KERB_W, -kc, 2]);
    const nr = Math.max(2, Math.round((2 * kc) / 5));
    for (let i = 0; i < nr; i++) zones.push([-kc + (2 * kc * i) / nr, -kc + (2 * kc * (i + 1)) / nr, 0]);
    zones.push([kc, kc + KERB_W, 2], [kc + KERB_W, hw, 1]);
  } else {
    const nr = Math.max(2, Math.round((2 * hw) / 5));
    for (let i = 0; i < nr; i++) zones.push([-hw + (2 * hw * i) / nr, -hw + (2 * hw * (i + 1)) / nr, 0]);
  }
  const walk = [];
  const topQuad = (a0, a1, c0, c1, zone) => {
    const lift = zone === 2 ? KERB_H : 0;
    const kind = zone === 0 ? KIND.DECK : zone === 2 ? KIND.PLAIN : KIND.FOOT;
    const col = zone === 0 ? C_ASPHALT : zone === 2 ? C_KERB : C_SLABS;
    const h0 = rest(a0) + lift;
    const h1 = rest(a1) + lift;
    const sl = (h1 - h0) / (a1 - a0);
    const nl = Math.hypot(1, sl);
    // normal of the sloping top in world axes: up, leaning against the slope
    const nx = (-sl / nl) * dx;
    const ny = 1 / nl;
    const nz = (-sl / nl) * dz;
    const pts = [
      [a0, h0, c0],
      [a1, h1, c0],
      [a1, h1, c1],
      [a0, h0, c1],
    ];
    const ids = pts.map(([a, h, c]) => {
      const p = P(a, h, c);
      return stone.v(p[0], p[1], p[2], nx, ny, nz, col, stn(a), kind, dOf(c));
    });
    // wind so that the face looks up: (p1 - p0) x (p3 - p0) = U x K = -Y, so the order is reversed
    stone.mb.quad(ids[0], ids[3], ids[2], ids[1]);
  };
  for (let i = 0; i + 1 < as.length; i++) {
    const a0 = as[i];
    const a1 = as[i + 1];
    const onTail = a1 <= 1e-6;
    {
      // the walkable top (the kerbs are not steps for the feet, as on the fixed deck)
      const w = onTail ? hw - PIT_WALL : hw;
      const h0 = rest(a0);
      const h1 = rest(a1);
      walk.push(a0, h0, -w, a1, h1, -w, a1, h1, w, a0, h0, -w, a1, h1, w, a0, h0, w);
    }
    for (const [c0, c1, zone] of zones) {
      // the tail is narrower: a strip of fixed deck stays on each side wall of the pit
      const q0 = onTail ? Math.max(c0, -hw + PIT_WALL) : c0;
      const q1 = onTail ? Math.min(c1, hw - PIT_WALL) : c1;
      if (q1 - q0 < 1e-3) continue;
      topQuad(a0, a1, q0, q1, zone);
      if (zone === 2) {
        // the faces of the raised kerb
        for (const [cc, out] of [
          [q0, -1],
          [q1, 1],
        ]) {
          const h0 = rest(a0);
          const h1 = rest(a1);
          stone.quad(P(a0, h0, cc), P(a1, h1, cc), P(a1, h1 + KERB_H, cc), P(a0, h0 + KERB_H, cc), K[0] * out, 0, K[2] * out, C_KERB, stn(a0), stn(a1), KIND.PLAIN, rnd);
        }
      }
    }
  }

  // ---- the steel
  const SLAB = 0.35; // deck plate and paving
  const at = (a, h, c) => P(a, h, c);
  const ua = (a) => stn(a);
  for (let i = 0; i + 1 < as.length; i++) {
    const a0 = as[i];
    const a1 = as[i + 1];
    if (a1 <= 1e-6) {
      // the tail: a flat box under its roadway
      const c0 = -hw + PIT_WALL;
      const c1 = hw - PIT_WALL;
      const b0 = rest(a0) - depth(a0);
      const b1 = rest(a1) - depth(-1);
      stone.quad(at(a0, b0, c0), at(a1, b1, c0), at(a1, b1, c1), at(a0, b0, c1), 0, -1, 0, cDark, ua(a0), ua(a1), KIND.STEEL, rnd);
      stone.quad(at(a0, b0, c0), at(a0, b0, c1), at(a0, rest(a0), c1), at(a0, rest(a0), c0), -U[0], 0, -U[2], cDark, 0, c1 - c0, KIND.STEEL, rnd);
      for (const [cc, out] of [
        [c0, -1],
        [c1, 1],
      ]) {
        stone.quad(at(a0, b0, cc), at(a1, b1, cc), at(a1, rest(a1), cc), at(a0, rest(a0), cc), K[0] * out, 0, K[2] * out, cDark, ua(a0), ua(a1), KIND.STEEL, rnd);
      }
      continue;
    }
    const t0 = rest(a0);
    const t1 = rest(a1);
    const b0 = t0 - depth(a0);
    const b1 = t1 - depth(a1);
    // deck plate from below
    stone.quad(at(a0, t0 - SLAB, -hw), at(a1, t1 - SLAB, -hw), at(a1, t1 - SLAB, hw), at(a0, t0 - SLAB, hw), 0, -1, 0, cDark, ua(a0), ua(a1), KIND.STEEL, rnd);
    // side girders: rib along the lower edge, the plate, the cornice under the deck edge
    for (const out of [-1, 1]) {
      const cc = hw * out;
      const hx = K[0] * out;
      const hz = K[2] * out;
      const band = 0.45;
      const corn = 0.3;
      stone.quad(at(a0, b0, cc), at(a1, b1, cc), at(a1, b1 + band, cc), at(a0, b0 + band, cc), hx, 0, hz, cRib, ua(a0), ua(a1), KIND.STEEL, rnd);
      stone.quad(at(a0, b0 + band, cc), at(a1, b1 + band, cc), at(a1, t1 - corn, cc), at(a0, t0 - corn, cc), hx, 0, hz, cFascia, ua(a0), ua(a1), KIND.STEEL, rnd);
      const q = cc + 0.12 * out;
      stone.quad(at(a0, t0 - corn, q), at(a1, t1 - corn, q), at(a1, t1, q), at(a0, t0, q), hx, 0, hz, cFascia, ua(a0), ua(a1), KIND.STEEL, rnd);
      stone.quad(at(a0, t0 - corn, cc), at(a1, t1 - corn, cc), at(a1, t1 - corn, q), at(a0, t0 - corn, q), 0, -1, 0, cFascia, ua(a0), ua(a1), KIND.STEEL, rnd);
      stone.quad(at(a0, t0, cc), at(a1, t1, cc), at(a1, t1, q), at(a0, t0, q), 0, 1, 0, cFascia, ua(a0), ua(a1), KIND.STEEL, rnd);
      // the inner face of the side girder, seen from under the leaf
      stone.quad(at(a0, b0, cc), at(a1, b1, cc), at(a1, t1 - SLAB, cc), at(a0, t0 - SLAB, cc), -hx, 0, -hz, cSteel, ua(a0), ua(a1), KIND.STEEL, rnd);
    }
  }
  // main girders between the side girders: a riveted web seen from both sides and a bottom flange
  const nGird = Math.max(2, Math.round((2 * hw) / 4.6) - 1);
  const girders = [];
  for (let g = 0; g < nGird; g++) girders.push(-hw + (2 * hw * (g + 1)) / (nGird + 1));
  const FL = 0.3; // half-width of a flange
  for (let i = 0; i + 1 < as.length; i++) {
    const a0 = as[i];
    const a1 = as[i + 1];
    if (a1 <= 1e-6) continue;
    const t0 = rest(a0) - SLAB;
    const t1 = rest(a1) - SLAB;
    const b0 = rest(a0) - depth(a0);
    const b1 = rest(a1) - depth(a1);
    for (const cc of girders) {
      for (const out of [-1, 1]) {
        stone.quad(at(a0, b0, cc), at(a1, b1, cc), at(a1, t1, cc), at(a0, t0, cc), K[0] * out, 0, K[2] * out, cSteel, ua(a0), ua(a1), KIND.STEEL, rnd);
      }
      stone.quad(at(a0, b0, cc - FL), at(a1, b1, cc - FL), at(a1, b1, cc + FL), at(a0, b0, cc + FL), 0, -1, 0, cRib, ua(a0), ua(a1), KIND.STEEL, rnd);
    }
    for (const out of [-1, 1]) {
      const cc = hw * out;
      stone.quad(at(a0, b0, cc - FL * out * 2), at(a1, b1, cc - FL * out * 2), at(a1, b1, cc), at(a0, b0, cc), 0, -1, 0, cRib, ua(a0), ua(a1), KIND.STEEL, rnd);
    }
  }
  // cross girders, and diagonal bracing in the plane of the bottom flanges between them
  const lines = [-hw, ...girders, hw];
  const nCross = Math.max(2, Math.round(len / 4.7));
  const crossAt = [];
  for (let i = 1; i <= nCross; i++) crossAt.push((len * i) / (nCross + 1));
  for (const a of crossAt) {
    const t = rest(a) - SLAB;
    const b = rest(a) - depth(a) * 0.82;
    for (const out of [-1, 1]) {
      stone.quad(at(a, b, -hw), at(a, b, hw), at(a, t, hw), at(a, t, -hw), U[0] * out, 0, U[2] * out, cSteel, 0, 2 * hw, KIND.STEEL, rnd);
    }
  }
  const stops = [0.25, ...crossAt, len - 0.25];
  const BR = 0.16; // half-width of a bracing strip
  for (let i = 0; i + 1 < stops.length; i++) {
    const a0 = stops[i];
    const a1 = stops[i + 1];
    for (let g = 0; g + 1 < lines.length; g++) {
      const c0 = lines[g];
      const c1 = lines[g + 1];
      for (const [ca, cb] of [
        [c0, c1],
        [c1, c0],
      ]) {
        const ha = rest(a0) - depth(a0) + 0.04;
        const hb = rest(a1) - depth(a1) + 0.04;
        const l = Math.hypot(a1 - a0, cb - ca);
        const ox = (-(cb - ca) / l) * BR;
        const oc = ((a1 - a0) / l) * BR;
        stone.quad(at(a0 + ox, ha, ca + oc), at(a1 + ox, hb, cb + oc), at(a1 - ox, hb, cb - oc), at(a0 - ox, ha, ca - oc), 0, -1, 0, cRib, 0, l, KIND.STEEL, rnd);
      }
    }
  }
  // the plate over the cut end of the deck, and the root plate under the axis
  {
    const t = rest(len);
    const b = t - depth(len);
    stone.quad(at(len, b, -hw), at(len, b, hw), at(len, t - 0.14, hw), at(len, t - 0.14, -hw), U[0], 0, U[2], cDark, 0, 2 * hw, KIND.STEEL, rnd);
    stone.quad(at(len, t - 0.14, -hw), at(len, t - 0.14, hw), at(len, t, hw), at(len, t, -hw), U[0], 0, U[2], C_ASPHALT.map((v) => Math.round(v * 0.6)), 0, 2 * hw, KIND.PLAIN, rnd);
    const r = rest(0);
    stone.quad(at(0, r - depth(0), -hw), at(0, r - depth(0), hw), at(0, r - depth(-1), hw), at(0, r - depth(-1), -hw), -U[0], 0, -U[2], cDark, 0, 2 * hw, KIND.STEEL, rnd);
  }

  // ---- railings, posts and lamp columns of the leaf, for the railing kit
  const bays = [];
  const posts = [];
  const lamps = [];
  const def = RAILINGS[st.rail];
  if (def) {
    const inset = def.post !== POST.BRG && def.post !== POST.NONE ? def.postW / 2 + 0.03 : 0.12;
    const railCol = st.railColor;
    const postCol = def.post === POST.BRG ? railCol : 0xffffff;
    const h = def.postW / 2;
    // the end posts stand a little inside the leaf, so that each leaf has its own beside the joint
    const aS = END_POST;
    const aE = len - END_POST;
    const count = Math.max(1, Math.round((aE - aS) / def.pitch));
    for (const out of [-1, 1]) {
      const cc = (hw - inset) * out;
      // direction of the edge so that +z of a post points out of the deck (build.js: dir = along the edge with the
      // outside on its right; `c` grows to the right of the leaf's direction)
      const sgn = out;
      const dirX = dx * sgn;
      const dirZ = dz * sgn;
      for (let k = 0; k < count; k++) {
        const a0 = aS + ((aE - aS) * k) / count;
        const a1 = aS + ((aE - aS) * (k + 1)) / count;
        const p0 = P(a0, 0, cc);
        const p1 = P(a1, 0, cc);
        const y0 = leaf.py + rest(a0);
        const y1 = leaf.py + rest(a1);
        if (def.post) posts.push(p0[0], y0, p0[2], dirX, dirZ, def.post, postCol, 1);
        // the bay between the half-widths of its posts
        const q0 = P(a0 + h, 0, cc);
        const q1 = P(a1 - h, 0, cc);
        if (sgn > 0) bays.push(q0[0], y0 + def.lift, q0[2], q1[0], y1 + def.lift, q1[2], st.rail, railCol);
        else bays.push(q1[0], y1 + def.lift, q1[2], q0[0], y0 + def.lift, q0[2], st.rail, railCol);
      }
      if (def.post) {
        const pe = P(aE, 0, cc);
        posts.push(pe[0], leaf.py + rest(aE), pe[2], dirX, dirZ, def.post, postCol, 1);
      }
      // lamp columns standing just inside the iron
      if (st.lamp) {
        for (const s of lampStations(deck, st.lampPitch)) {
          let a = (s - leaf.s0) * leaf.sd;
          // a station at the joint of two leaves belongs to the first; no column stands at the very end of a leaf
          if (!(a > 0) || (leaf.k === 0 ? a > len + 1e-6 : a >= len - 1e-6)) continue;
          a = Math.min(len - 0.9, Math.max(0.9, a));
          const cl = (hw - inset - 0.45) * out;
          const p = P(a, 0, cl);
          posts.push(p[0], leaf.py + rest(a), p[2], dirX, dirZ, st.lamp, 0xffffff, 1);
          const head = HEADS[st.lamp] || HEADS[POST.NEVALAMP];
          lamps.push(a, rest(a) + head[0], cl, head[1], head[2]);
        }
      }
    }
  }

  // ---- the red lights of the free end: one on each corner, on the end post of the railing
  const tips = [];
  for (const out of [-1, 1]) tips.push(len - 0.25, rest(len) + 1.45, (hw - 0.3) * out);

  // the lamps of the fixed deck beside the leaf light its ends too (as they do while it is down)
  const light = lamps.slice();
  const single = drawLeaves(opts.name, curb, opts.waterLevel ?? -2.6).length === 1;
  if (st.lamp) {
    const head = HEADS[st.lamp] || HEADS[POST.NEVALAMP];
    for (const s of lampStations(deck, st.lampPitch)) {
      const a = (s - leaf.s0) * leaf.sd;
      const fixed = !(a > 0) || (single && a > len + 1e-6);
      if (!fixed || a < -head[2] || a > len + head[2]) continue;
      for (const out of [-1, 1]) light.push(a, rest(a) + head[0], (hw - 0.6) * out, head[1], head[2]);
    }
    // the light over the roadway of the leaf itself rises with it
    if (hw >= FILL.minHalf) {
      for (const s0 of lampStations(deck, st.lampPitch)) {
        for (const s of [s0, s0 + st.lampPitch / 2]) {
          const a = (s - leaf.s0) * leaf.sd;
          if (a > -FILL.reach && a < len + FILL.reach) light.push(a, rest(Math.max(-tail, Math.min(len, a))) + head[0] + FILL.lift, 0, head[1] * FILL.gain, FILL.reach);
        }
      }
    }
  }
  const mesh = stone.mb.count ? stone.finish() : null;
  if (mesh) mesh.attributes.aLeaf = bakeLight(mesh, leaf, light, rest);
  return {
    mesh,
    bays: new Float32Array(bays),
    posts: new Float32Array(posts),
    tips: new Float32Array(tips),
    lamps: new Float32Array(lamps),
    walk: new Float32Array(walk),
    stats: { triangles: mesh ? mesh.triangles : 0, bays: bays.length / 8, posts: posts.length / 8, lamps: lamps.length / 5 },
  };
}

/**
 * `aLeaf` per vertex: x = outgoing light of the leaf's own lamps per unit of albedo (the formula of the lamp light
 * map, lamps/light.js: `I / (d² + 36)`, softly capped at 2.2, Lambert), y = floodlight on the steel under the deck.
 */
function bakeLight(mesh, leaf, lamps, rest) {
  const pos = mesh.attributes.position;
  const nor = mesh.attributes.normal;
  const emb = mesh.attributes.aEmb;
  const n = mesh.count;
  const out = new Float32Array(n * 2);
  const { dx, dz } = leaf;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];
    const a = x * dx + z * dz;
    const c = -x * dz + z * dx;
    const nx = nor[i * 3] / 127;
    const ny = nor[i * 3 + 1] / 127;
    const nz = nor[i * 3 + 2] / 127;
    let e = 0;
    const dep = rest(Math.max(0, a)) - y;
    // the deck keeps the light of its lamps from all the steel under it, out to the ends of the cross girders at its
    // edges (a web lit at its two ends would show as a bright strip across the whole leaf)
    const shaded = dep > 0.25;
    for (let k = shaded ? lamps.length : 0; k < lamps.length; k += 5) {
      const la = lamps[k] - a;
      const lh = lamps[k + 1] - y;
      const lc = lamps[k + 2] - c;
      const d2 = la * la + lh * lh + lc * lc;
      const d = Math.sqrt(d2) || 1;
      // direction to the lamp in world axes, against the normal
      const lx = (dx * la - dz * lc) / d;
      const lz = (dz * la + dx * lc) / d;
      const ndl = nx * lx + ny * (lh / d) + nz * lz;
      if (ndl <= 0) continue;
      const R = lamps[k + 4];
      const r2 = la * la + lc * lc;
      if (r2 >= R * R) continue;
      const win = (1 - r2 / (R * R)) ** 2;
      // the luminaire throws down: little goes sideways, almost nothing up
      const cosv = lh / d;
      const prof = cosv >= 0 ? 0.1 + 0.9 * Math.min(1, Math.max(0, (cosv - 0.2) / 0.7)) : 0.02;
      e += ((lamps[k + 3] * prof * win) / (d2 + 36)) * ndl;
    }
    e = e / Math.sqrt(1 + (e * e) / (2.2 * 2.2));
    out[i * 2] = e / Math.PI;
    // floodlight from the piers on the steel under the deck: the flanges and bracing that face down catch it
    // full, the webs half, the deck plate deep between the girders little
    const under = dep > 0.25 && Math.round(emb[i * 3 + 1]) === KIND.STEEL && a > -0.01;
    // (brightest above the projectors at the pivot, about half of that at the free end)
    const along = 1 - 0.45 * Math.min(1, Math.max(0, a / leaf.len));
    out[i * 2 + 1] = !under ? 0 : along * (-ny > 0.7 ? (dep < 0.6 ? 0.16 : 1) : 0.42 + 0.2 * Math.min(1, dep / 2));
  }
  return out;
}
