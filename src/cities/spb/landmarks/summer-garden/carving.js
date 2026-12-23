/**
 * Летний сад: carved parts the sculpture kit (src/world/landmark/kit/figure/) does not have, drawn in the frame
 * of a figure the kit has just drawn (origin between the feet, +y up, +z front, +x the figure's own left), with
 * its skeleton `S`, resolution `R` and statue finish `F`:
 *
 * - `hipWrap`: the drapery wound round the hips of a half-nude allegory (the most common dress in the garden): a
 *   rolled edge slanting from a knot on one hip, folds fanning out from the knot, a hem low on one side and high
 *   on the other, and optionally a long fall of cloth from that side down to the plinth;
 * - `headItem`: what the dossier puts on a head beyond the kit's headdresses (ears of wheat, a crescent, a star,
 *   a crown of rays, a sun crest, a beret, a turban, ostrich plumes, a periwig, a topknot, a moustache, ...);
 * - `chestItem`: on a bust's chest (a rayed sun, a jewelled chain, a lace jabot, a collar, a boss);
 * - `handItem`: what a hand holds beyond the kit's attributes (bow, arrow, flute, tambourine, sun disk, dividers,
 *   compass card, grapes, patera, partridge, lotus, fasces, beads, a child, a cloth over the forearm, ...);
 * - `placeItem`: what stands by the figure (a lion, a globe under the foot, a money bag, a crocodile, a dragon,
 *   a monkey on a rock, a heap of fruit, a tall flower, a Medusa head, a square post, an altar, an obelisk, a
 *   rusticated pier, a rudder, a vine-wrapped trunk, a cloud, a crag, a tree trunk, a rock).
 *
 * Every size is in figure heights (`S.H`) unless it says metres. Pure and deterministic (seeded `prng`).
 */
import { TAU, add, sub, mul, madd, cross, len, norm, perp, clamp, mix, smooth, lerp3, mv, grid, tube, blob, prng, hull2, rayHull } from '../../../../world/landmark/kit/figure/mesh.js';
import { bodySupport, hangAxis, skirtXform, cascade } from '../../../../world/landmark/kit/figure/drapery.js';
import { handFrame, rod, lathe, cuboid, flowerHead, grapeBunch, wheatEar, leaf } from '../../../../world/landmark/kit/figure/attributes.js';
import { drawFigure } from '../../../../world/landmark/kit/figure/index.js';
import { POSES, lion } from '../../../../world/landmark/kit/sculpture.js';

const UP = [0, 1, 0];
const HEAD = [0.047, 0.063, 0.056];

function wrapA(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

/* ------------------------------------------------------------------------------------------ the hip wrap */

/**
 * Drapery wound round the hips. `o`: `knot` 'L' | 'R' (the hip where the rolled edge is tied, higher), `long`
 * 'L' | 'R' (where the hem hangs lowest), `top` (height of the roll in the middle, 0.5), `slant` (0.045),
 * `lo` / `hi` (hem heights at the long and the short side), `fall` (a pleated fall from the long side to the
 * plinth), `seed`. Returns `{ outer(a, y) }` for a cascade laid over it.
 */
export function hipWrap(g, F, S, R, o = {}) {
  const H = S.H;
  const axis = hangAxis(S);
  const sup = bodySupport(S, { torsoEase: 0.004 });
  const cache = new Map();
  const step = H * 0.005;
  const hitAt = (y) => {
    const k = Math.round(y / step);
    let h = cache.get(k);
    if (!h) {
      h = sup(k * step);
      cache.set(k, h);
    }
    return h;
  };
  const sk = o.knot === 'R' ? -1 : 1;
  const sl = o.long === 'R' ? -1 : o.long === 'L' ? 1 : -sk;
  const thK = sk * Math.PI * 0.45;
  const thL = sl * Math.PI * (o.longBack ? 0.7 : 0.52);
  const top = o.top === undefined ? 0.5 : o.top;
  const slant = o.slant === undefined ? 0.045 : o.slant;
  const lo = o.lo === undefined ? 0.27 : o.lo, hi = o.hi === undefined ? 0.4 : o.hi;
  const topY = (th) => H * (top + slant * Math.cos(th - thK));
  const hemY = (th) => {
    const c = 0.5 + 0.5 * Math.cos(th - thL);
    return H * mix(hi, lo, c * c);
  };
  const r = R.r;
  const U = r >= 3 ? 52 : r === 2 ? 34 : 14, V = r >= 3 ? 14 : r === 2 ? 9 : 4;
  // the folds fan out from the knot: each runs from near the knot at the roll to its own angle at the hem
  const rnd = prng((o.seed || 1) * 7 + 3);
  const nF = r >= 3 ? 10 : r === 2 ? 7 : 3;
  const folds = [];
  for (let k = 0; k < nF; k++) {
    const u = (k + 0.5 + (rnd() - 0.5) * 0.6) / nF;
    const thHem = thK + Math.PI * 0.25 + u * TAU * 0.85;
    folds.push({ th0: mix(thK, thHem, 0.35 + 0.2 * rnd()), th1: thHem, amp: H * (0.009 + 0.009 * rnd()) * (r === 1 ? 0.6 : 1), w: (TAU / nF) * (0.45 + 0.3 * rnd()) });
  }
  const ths = [];
  for (let j = 0; j < U; j++) ths.push((j / U) * TAU);
  const rows = [], cav = [];
  let prev = null;
  for (let i = 0; i <= V; i++) {
    const t = i / V;
    const tt = Math.pow(t, 0.95);
    const base = [], ys = [];
    for (let j = 0; j < U; j++) {
      const th = ths[j];
      const y = mix(topY(th), hemY(th), tt);
      const ax = axis(y);
      let rr = Math.max(hitAt(y)(ax[0], ax[1], Math.sin(th), Math.cos(th)), 0.03 * H) + H * mix(0.003, 0.013, t);
      if (prev) rr = Math.max(rr, prev.r[j] - 0.3 * Math.max(0, prev.y[j] - y));
      base.push(rr);
      ys.push(y);
    }
    // bridge the hollow between the legs (cloth spans it)
    const pts = base.map((rr, j) => [rr * Math.sin(ths[j]), rr * Math.cos(ths[j])]);
    const hl = hull2(pts);
    for (let j = 0; j < U; j++) {
      const rh = rayHull(hl, [Math.sin(ths[j]), Math.cos(ths[j])]);
      if (rh > base[j]) base[j] = mix(base[j], rh, 0.85);
    }
    prev = { r: base.slice(), y: ys };
    const row = [], cr = [];
    for (let j = 0; j < U; j++) {
      const th = ths[j];
      let best = 0, ref = 0;
      for (const f of folds) {
        const a = f.amp * smooth(0.04, 0.55, t);
        if (a > ref) ref = a;
        const c = mix(f.th0, f.th1, smooth(0, 1, t));
        const d = Math.abs(wrapA(th - c));
        if (d < f.w) best = Math.max(best, a * (0.5 + 0.5 * Math.cos((Math.PI * d) / f.w)));
      }
      const rr = Math.max(base[j] * 0.7, base[j] + best - 0.5 * ref);
      const ax = axis(ys[j]);
      const rel = ref > 1e-6 ? best / ref : 1;
      const y = ys[j] + (i === V ? H * 0.008 * (1 - rel) : 0);
      row.push([ax[0] + rr * Math.sin(th), y, ax[1] + rr * Math.cos(th)]);
      // the trough between two folds is in shade; cloth lying flat away from the folds is not
      cr.push(ref > 1e-6 ? clamp(1 - rel, 0, 1) * 0.35 * smooth(0.0, 0.5, t) : 0);
    }
    rows.push(row);
    cav.push(cr);
  }
  const xf = skirtXform(S);
  const P = rows.map((row) => row.map(xf));
  grid(g, F, P, { closed: true, flip: true, cav });
  const outer = (a, y) => {
    const ax = axis(y);
    const b = hitAt(y)(ax[0], ax[1], Math.sin(a), Math.cos(a));
    return y <= topY(a) && y >= hemY(a) - 0.01 * H ? b + 0.016 * H : b;
  };
  if (r >= 2) {
    // the rolled hem, and the twisted roll of the upper edge
    const hem = P[P.length - 1].concat([P[P.length - 1][0]]);
    tube(g, F, hem, hem.map((_, i) => [i, H * 0.0045, H * 0.0035]), { seg: 4, ref: UP, cav: () => 0.3 });
  }
  // the upper edge is a sash: a band of flat pleats, gathered at the knot, fuller and hanging lower away from it (a round
  // twisted roll reads as a hosepipe)
  const roll = P[0].map((p, j) => {
    const th = ths[j], far = 0.5 - 0.5 * Math.cos(th - thK);
    return madd(madd(p, [Math.sin(th), 0, Math.cos(th)], H * 0.0045), UP, -H * 0.014 * far);
  });
  roll.push(roll[0]);
  const cen = axis(H * top);
  const full = (i) => { const far = 0.5 - 0.5 * Math.cos(((i / U) * TAU) - thK); return 0.62 + 0.38 * smooth(0, 0.45, far) + 0.07 * Math.sin(i * 0.83 + (o.seed || 1)); };
  tube(g, F, roll, roll.map((_, i) => [i, H * 0.0225 * full(i), H * 0.0095 * (1.25 - 0.3 * full(i)), 0, null, r >= 2 ? { n: r >= 3 ? 7 : 5, a: 0.17, ph: 0.5 * Math.sin(i * 0.24 + (o.seed || 1)) } : null]), {
    seg: r >= 3 ? 21 : r === 2 ? 12 : 4,
    refAt: (u) => {
      const p = roll[Math.max(0, Math.min(roll.length - 1, Math.round(u)))];
      return norm([p[0] - cen[0], 0, p[2] - cen[1]], [0, 0, 1]);
    },
    cav: (u, a) => (r >= 2 ? 0.08 + 0.5 * Math.pow(Math.max(0, -Math.cos((r >= 3 ? 7 : 5) * a + 0.5 * Math.sin(u * 0.24 + (o.seed || 1)))), 1.5) : 0.25),
  });
  // the knot on the hip and its two short tails
  const jK = Math.round(((thK + TAU) % TAU) / TAU * U) % U;
  const kp = madd(P[0][jK], [Math.sin(thK), 0, Math.cos(thK)], H * 0.01);
  if (r >= 1) {
    blob(g, F, kp, [H * 0.022, H * 0.018, H * 0.016], { seg: r >= 2 ? 8 : 5, rings: r >= 2 ? 5 : 3, axes: [[Math.cos(thK), 0, -Math.sin(thK)], UP, [Math.sin(thK), 0, Math.cos(thK)]], cav: 0.2 });
    if (r >= 2) {
      for (const d of [-1, 1]) {
        const out = [Math.sin(thK + d * 0.25), 0, Math.cos(thK + d * 0.25)];
        const a = madd(kp, out, H * 0.006);
        const pts = [a, add(madd(a, out, H * 0.012), [0, -H * 0.05, 0]), add(madd(a, out, H * 0.014 + H * 0.006 * d), [0, -H * (0.1 + 0.025 * d), 0])];
        tube(g, F, pts, [[0, H * 0.012, H * 0.005], [1, H * 0.014, H * 0.004, 0, null, { n: 3, a: 0.3 }], [2, H * 0.016, H * 0.003]], { seg: 6, ref: out, startCap: 'pole', endCap: true, capRings: 1, cav: () => 0.3 });
      }
    }
  }
  if (o.fall && r >= 2) {
    cascade(g, F, S, R, outer, axis, { a: thL, yTop: hemY(thL) + 0.09 * H, yEnd: Math.max(0.03 * H, o.fallTo === undefined ? 0.03 * H : o.fallTo * H), seed: o.seed });
  }
  return { outer, axis };
}

/**
 * The mantle of a bust (a paludamentum or a himation): a sheet of cloth thrown over the left shoulder (mirror
 * the bust for the right), covering the shoulder and the left of the chest down to the cut, its edge running
 * diagonally from behind the neck across the breast in a soft roll, with folds fanning down from the shoulder.
 * `o.brooch` pins it on the shoulder with a round fibula, `o.ease` lifts it off a tunic, `o.wide` (0..1) how far
 * across the chest it reaches. Drawn in the bust's figure frame (the cut at 0.64 h).
 */
export function bustMantle(g, F, S, R, o = {}) {
  const H = S.H;
  const r = R.r;
  if (r < 0) return;
  const px = S.pivot[0];
  const k = S.shW / H / 0.106;
  const wd = o.wide === undefined ? 0.5 : o.wide;
  // the edge (rolled) and the outer boundary (the cut and the arm), from the back round the shoulder to the front
  const C = [[0.035, 0.7, -0.085], [0.075, 0.8, -0.06], [0.098, 0.856, -0.005], [0.07, 0.82, 0.062], [0.01, 0.74, 0.09], [-0.05 - 0.04 * wd, 0.66, 0.08]];
  const E = [[0.1, 0.645, -0.07], [0.135, 0.7, -0.05], [0.145, 0.75, 0.0], [0.135, 0.7, 0.05], [0.105, 0.645, 0.08], [0.03, 0.645, 0.092]];
  const sup = bodySupport(S, { shoulders: true, torsoEase: 0.004 });
  const ease = (o.ease || 0) + 0.006;
  const nV = r >= 3 ? 22 : r === 2 ? 14 : 8;
  const nT = r >= 3 ? 7 : r === 2 ? 5 : 3;
  const n = C.length - 1;
  const at = (L, v) => {
    const u = v * n, i = Math.min(n - 1, Math.floor(u)), f = u - i;
    // Catmull-Rom through the list
    const p0 = L[Math.max(0, i - 1)], p1 = L[i], p2 = L[i + 1], p3 = L[Math.min(n, i + 2)];
    const out = [];
    for (let c = 0; c < 3; c++) {
      const a = p1[c], b = p2[c];
      const m1 = (p2[c] - p0[c]) / 2, m2 = (p3[c] - p1[c]) / 2;
      const f2 = f * f, f3 = f2 * f;
      out.push((2 * f3 - 3 * f2 + 1) * a + (f3 - 2 * f2 + f) * m1 + (-2 * f3 + 3 * f2) * b + (f3 - f2) * m2);
    }
    return out;
  };
  const rnd = prng((o.seed || 1) * 13 + 5);
  const folds = [];
  for (let i = 0; i < (r >= 3 ? 5 : 3); i++) folds.push({ v: 0.42 + (i + rnd() * 0.6) * 0.12, w: 0.05 + 0.03 * rnd(), a: (0.006 + 0.005 * rnd()) * H });
  // a point of the sheet in the upright frame, pushed out onto the body, then into the pose
  const place = (v, t, lift) => {
    const a = at(C, v), b = at(E, v);
    const p = [px + mix(a[0], b[0], t) * k * H, mix(a[1], b[1], t) * H, mix(a[2], b[2], t) * H];
    const d = norm([p[0] - px, 0, p[2]], [0, 0, 1]);
    const rr = sup(p[1])(px, 0, d[0], d[2]);
    const cur = Math.hypot(p[0] - px, p[2]);
    const want = Math.max(cur, rr) + (ease + lift) * H;
    // over the top of the shoulder lift it up as well as out
    const up = smooth(0.79, 0.85, p[1] / H) * (1 - t) * 0.01 * H;
    return S.spine([px + d[0] * want, p[1] + up, d[2] * want]);
  };
  const rows = [], cav = [];
  for (let i = 0; i <= nT; i++) {
    const t = i / nT;
    const row = [], cr = [];
    for (let j = 0; j <= nV; j++) {
      const v = j / nV;
      let lift = 0, c = 0.1;
      for (const f of folds) {
        const d = (v - f.v) / f.w;
        const crest = Math.exp(-d * d * 2.5);
        lift += f.a * crest * smooth(0.0, 0.5, t) / H;
        c = Math.max(c, 0.45 * (1 - crest) * smooth(0.1, 0.6, t) * Math.exp(-d * d * 0.4));
      }
      row.push(place(v, t, 0.004 + lift));
      cr.push(c);
    }
    rows.push(row);
    cav.push(cr);
  }
  grid(g, F, rows, { closed: false, cav, flip: !!o.flip });
  // the rolled edge
  const edge = rows[0];
  tube(g, F, edge, edge.map((_, i) => [i, 0.0065 * H, 0.0055 * H, 0, null, r >= 2 ? { n: 3, a: 0.25, ph: i * 0.8 } : null]), { seg: r >= 3 ? 7 : 5, ref: [0, 0, 1], startCap: true, endCap: true, capRings: 1, cav: () => 0.2 });
  if (o.brooch && r >= 1) {
    const b = place(0.62, 0.15, 0.012);
    const nrm = norm([0.35, 0.25, 1]);
    lathe(g, F, b, nrm, [[0, 0], [0.02 * H, 0.002 * H], [0.019 * H, 0.008 * H], [0.008 * H, 0.012 * H], [0, 0.013 * H]], r >= 3 ? 14 : 8);
  }
}

/** A strap or sash across the torso from shoulder `from` ('L' | 'R') to the other hip. */
export function strap(g, F, S, R, from = 'R', o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const s = from === 'L' ? 1 : -1;
  const sp = (x, y, z) => [S.pivot[0] + x * H, y * H, z * H], bend = skirtXform(S);
  const w = o.w || 0.012;
  const key = [sp(s * 0.07, 0.838, -0.02), sp(s * 0.062, 0.822, 0.04), sp(s * 0.0, 0.69, 0.083), sp(-s * 0.065, 0.58, 0.075), sp(-s * 0.1, 0.53, 0.0), sp(-s * 0.05, 0.6, -0.07), sp(s * 0.04, 0.72, -0.075), sp(s * 0.07, 0.838, -0.02)];
  const sup = bodySupport(S, { torsoEase: 0.004 });
  // drawn through the points and pushed out onto the upright body all the way, then bent into the pose with it: a straight
  // piece between two points would run under the breast and leave bits of a strap in the air
  const n = R.r >= 3 ? 5 : 3, pts = [];
  for (let i = 0; i + 1 < key.length; i++) {
    const p0 = key[Math.max(0, i - 1)], p1 = key[i], p2 = key[i + 1], p3 = key[Math.min(key.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      pts.push(p1.map((v, c) => 0.5 * (2 * v + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * v + 4 * p2[c] - p3[c]) * t2 + (3 * v - p0[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  pts.push(key[key.length - 1]);
  const out = pts.map((p) => {
    const hit = sup(p[1]);
    const d = norm([p[0] - S.pivot[0], 0, p[2]], [0, 0, 1]);
    const rr = hit(S.pivot[0], 0, d[0], d[2]);
    return bend(rr > 0 && p[1] < 0.8 * H ? [S.pivot[0] + d[0] * (rr + 0.007 * H), p[1], d[2] * (rr + 0.007 * H)] : p);
  });
  tube(g, F, out, out.map((_, i) => [i, w * H, 0.0035 * H]), {
    seg: 4,
    refAt: (u) => {
      const p = out[Math.max(0, Math.min(out.length - 1, Math.round(u)))];
      return norm([p[0] - S.pivot[0], 0, p[2]], [0, 0, 1]);
    },
    cav: () => 0.2,
  });
}

/** A belt round the hips (zodiac belt, vine-leaf or rose girdle): a lobed ring at height `y`. */
export function belt(g, F, S, R, o = {}) {
  const H = S.H;
  const y = (o.y || 0.5) * H;
  const sup = bodySupport(S, { torsoEase: 0.004 })(y);
  const ax = hangAxis(S)(y);
  const n = R.r >= 3 ? 28 : R.r === 2 ? 18 : 10;
  const ring = [];
  for (let j = 0; j < n; j++) {
    const a = (j / n) * TAU;
    const rr = sup(ax[0], ax[1], Math.sin(a), Math.cos(a)) + H * 0.006;
    ring.push([ax[0] + rr * Math.sin(a), y + Math.cos(a) * H * (o.slant || 0.015), ax[1] + rr * Math.cos(a)]);
  }
  ring.push(ring[0]);
  const lob = o.leafy && R.r >= 2 ? { n: 6, a: 0.35 } : null;
  tube(g, F, ring, ring.map((_, i) => [i, H * (o.r || 0.008), H * (o.r || 0.008) * 0.7, 0, null, lob ? { ...lob, ph: i * 1.7 } : null]), { seg: 5, refAt: () => [0, 1, 0], cav: () => 0.25 });
}

/**
 * The end of the sash falling behind the legs to the slab: a broad sheet in deep pleats that spreads on the stone (it holds the
 * marble up, and fills the gap between the calves as in the photographs). `side` 1 | -1: the hip it comes from, `from` the
 * height it starts at (under the sash), `w` its width at the slab, `z` how far behind (figure heights).
 */
export function backFall(g, F, S, R, side, o = {}) {
  const H = S.H, r = R.r;
  if (r < 1) return;
  const top = (o.from || 0.42) * H, W1 = (o.w || 0.17) * H, np = r >= 3 ? 5 : r === 2 ? 3 : 2, q4 = r >= 2 ? 4 : 2, K = np * q4, nT = r >= 3 ? 12 : r === 2 ? 7 : 2, rnd = prng((o.seed || 1) * 11 + 5);
  const xt = S.legs[side].hip ? S.legs[side].hip[0] : side * 0.05 * H, xb = (o.x === undefined ? side * 0.02 : o.x) * H, zb = -(o.z || 0.06) * H;
  const dep = Array.from({ length: np + 1 }, () => 0.6 + 0.7 * rnd()), hem = Array.from({ length: np + 1 }, () => 0.02 * rnd());
  const rows = [], cav = [];
  for (let i = 0; i <= nT; i++) {
    const t = i / nT, tt = smooth(0, 1, t), row = [], cr = [];
    const y0 = mix(top, 0.004 * H, t), w = mix(W1 * 0.5, W1, tt) * (1 + 0.16 * smooth(0.85, 1, t)), xc = mix(mix(xt, S.pivot[0], 0.3), xb, tt), zc = mix(-0.045 * H, zb, tt);
    const pt = (k, back) => {
      const u = k / K - 0.5, q = Math.min(np, Math.round(k / q4)), f = 0.5 - 0.5 * Math.cos((k * TAU) / q4);
      const d = f * dep[q] * mix(0.012, 0.034, tt) * H;
      // folded round the calves at its edges, the crests lying out on the stone
      const z = zc + d - 0.05 * H * (2 * Math.abs(u)) ** 2 * tt + (back ? -0.007 * H : 0.003 * H) + 0.02 * H * f * smooth(0.88, 1, t);
      return [xc + u * w, Math.max(0.002 * H, y0 + (i === nT ? hem[q] * H * (1 - f) : 0)), z, 0.65 * (1 - f)];
    };
    for (let k = 0; k <= K; k++) { const p = pt(k, false); row.push([p[0], p[1], p[2]]); cr.push(p[3]); }
    for (let k = K; k >= 0; k--) { const p = pt(k, true); row.push([p[0], p[1], p[2]]); cr.push(0.4); }
    rows.push(row);
    cav.push(cr);
  }
  grid(g, F, rows, { closed: true, flip: false, cav });
}

/** Noon's skirt: two rows of broad leaves hanging from a girdle round the hips, their ribs carved. */
export function leafSkirt(g, F, S, R, o = {}) {
  const H = S.H, r = R.r, y = (o.y || 0.5) * H, l = (o.l || 0.1) * H;
  if (r < 1) return;
  const sup = bodySupport(S, { torsoEase: 0.006, legExtra: 0.004 }), ax = hangAxis(S)(y), n = r >= 3 ? 13 : r === 2 ? 9 : 6;
  for (const [row, dy, ll] of r >= 2 ? [[1, -0.014 * H, l], [0, 0, l * 0.72]] : [[0, 0, l]]) {
    for (let i = 0; i < n; i++) {
      const a = ((i + row * 0.5) / n) * TAU, d = [Math.sin(a), 0, Math.cos(a)], w = (TAU * 0.085 * H) / n;
      const at = (yy, off) => { const q = Math.max(sup(yy)(ax[0], ax[1], d[0], d[2]), 0.07 * H) + off; return [ax[0] + d[0] * q, yy, ax[1] + d[2] * q]; };
      const y0 = y + dy, pts = [at(y0, 0.006 * H), at(y0 - ll * 0.5, (0.016 - row * 0.005) * H), at(y0 - ll, 0.012 * H)];
      tube(g, F, pts, [[0, w * 0.35, 0.004 * H], [0.6, w * 0.92, 0.006 * H, 0, null, { n: 5, a: 0.16 }], [1.4, w * 0.8, 0.005 * H, 0, null, { n: 5, a: 0.16 }], [2, w * 0.12, 0.002 * H]], { seg: r >= 3 ? 9 : 6, ref: d, startCap: true, endCap: 'pole', capRings: 1, cav: () => 0.22 });
    }
  }
}

/* ------------------------------------------------------------------------------------------ head items */

/** Point in the head frame (offsets in figure heights). */
function headP(S) {
  const H = S.H;
  return (x, y, z) => add(S.headC, mv(S.Rh, [x * H, y * H, z * H]));
}

/**
 * Something on the head. `type`: wheat, crescent, star, rays, fan, sunDisk, beret, turban, tallTurban, plumes,
 * wig, sideRolls, topknot, moustache, flower, jewel, lilies.
 */
export function headItem(g, F, S, R, type, o = {}) {
  const H = S.H;
  const r = R.r;
  if (r < 1) return;
  const P = headP(S);
  const [rx, ry, rz] = HEAD;
  const M = S.Rh;
  const dirH = (x, y, z) => norm(mv(M, [x, y, z]));
  const sg = r >= 3 ? 8 : r === 2 ? 6 : 4;
  switch (type) {
    case 'topknot': {
      // a small knot tied over the forehead: two loops of hair and the lock drawn through them (not a cone on the crown)
      const c = P(0, ry * 0.98, rz * 0.12);
      if (r >= 2) for (const d of [-1, 1]) {
        const o1 = P(d * 0.021, ry * 1.13, rz * 0.06);
        tube(g, F, [c, P(d * 0.012, ry * 1.2, rz * 0.12), o1, P(d * 0.026, ry * 1.0, -rz * 0.05)], [[0, H * 0.009, H * 0.008], [1, H * 0.012, H * 0.011, 0, null, { n: 3, a: 0.2 }], [2, H * 0.012, H * 0.011], [3, H * 0.006, H * 0.006]], { seg: sg, ref: dirH(0, 0, 1), startCap: true, endCap: true, capRings: 1, cav: () => 0.2 });
      }
      blob(g, F, P(0, ry * 1.08, rz * 0.14), [H * 0.013, H * 0.016, H * 0.012], { seg: sg, rings: 4, cav: 0.25 });
      break;
    }
    case 'wheat': {
      // ears of wheat rising from the crown like a plume (Ceres), a jewel at their foot
      const base = P(0, ry * 0.95, rz * 0.15);
      blob(g, F, base, [H * 0.012, H * 0.01, H * 0.009], { seg: 6, rings: 3, cav: 0.2 });
      const n = r >= 3 ? 7 : 4;
      for (let i = 0; i < n; i++) {
        const s = i / (n - 1) - 0.5;
        const d = dirH(s * 1.2, 1, -0.2 + Math.abs(s) * 0.5);
        const p1 = madd(base, d, H * 0.035);
        const p2 = madd(p1, d, H * (0.035 + 0.01 * (1 - Math.abs(s))));
        rod(g, F, base, p1, H * 0.0025, H * 0.002, 4);
        tube(g, F, [p1, p2], [[0, H * 0.003, H * 0.003], [0.4, H * 0.007, H * 0.005, 0, null, r >= 3 ? { n: 4, a: 0.3 } : null], [1, H * 0.002, H * 0.002]], { seg: 6, ref: dirH(0, 0, 1), startCap: 'pole', endCap: 'pole' });
      }
      break;
    }
    case 'crescent': {
      const c = P(0, ry * 0.98, rz * 0.35);
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * (0.15 + 0.7 * (i / 8));
        pts.push(add(c, mv(M, [Math.cos(a) * 0.028 * H, (0.012 - Math.sin(a) * 0.012) * H + Math.sin(a) * 0.004 * H, 0])));
      }
      tube(g, F, pts, pts.map((_, i) => [i, H * 0.004 * Math.sin((Math.PI * i) / 8) + H * 0.001, H * 0.003]), { seg: 4, ref: dirH(0, 0, 1), startCap: 'pole', endCap: 'pole' });
      break;
    }
    case 'star': {
      const c = P(0, ry * 0.62, rz * 0.92);
      lathe(g, F, c, dirH(0, 0.2, 1), [[0, 0], [H * 0.014, H * 0.002], [0, H * 0.006]], 10);
      break;
    }
    case 'rays': {
      // a crown of short rays round the front of the head
      const n = r >= 3 ? 11 : 7;
      for (let i = 0; i < n; i++) {
        const a = -1.5 + (3 * i) / (n - 1);
        const p = P(rx * 1.12 * Math.sin(a), ry * 0.55, rz * 1.12 * Math.cos(a));
        const d = dirH(Math.sin(a) * 0.8, 1, Math.cos(a) * 0.5);
        rod(g, F, p, madd(p, d, H * (i % 2 ? 0.03 : 0.045)), H * 0.006, H * 0.001, 4);
      }
      break;
    }
    case 'fan':
    case 'sunDisk': {
      // a crest standing over the forehead: a fan of feathers bound at the foot (the Nymph of the Air), five short tongues of
      // flame (Noon)
      const big = type === 'fan', n = big ? (r >= 3 ? 9 : 5) : 5, c = P(0, ry * 0.92, rz * (big ? 0.15 : 0.35));
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1)) * 2 - 1, d = dirH(Math.sin(u * 1.15), Math.cos(u * 1.15), -0.12), l = H * (big ? 0.062 : 0.034) * (1 - 0.18 * u * u);
        const f = dirH(0, 0.12, 1), q = madd(c, d, l * 0.55);
        tube(g, F, [c, q, madd(madd(c, d, l), f, -l * 0.1)], [[0, l * 0.07, l * 0.06], [1, l * (big ? 0.15 : 0.2), l * 0.06], [1.7, l * (big ? 0.14 : 0.1), l * 0.05], [2, l * 0.02, l * 0.02]], { seg: 6, ref: f, startCap: 'pole', endCap: 'pole', cav: (w) => 0.3 * (1 - Math.min(1, w)) });
      }
      blob(g, F, c, [H * (big ? 0.016 : 0.012), H * 0.01, H * 0.01], { seg: sg, rings: 3, cav: 0.3 });
      break;
    }
    case 'beret': {
      // a soft flat beret (the philosophers): a wide disc on the crown, tilted to one side
      const tilt = o.tilt || 0.25;
      const c = P(tilt * rx * 0.3, ry * 0.85, -rz * 0.05);
      const d = dirH(tilt, 1, -0.15);
      lathe(g, F, madd(c, d, -H * 0.02), d, [[rx * 0.95 * H, 0], [rx * 1.35 * H, H * 0.012], [rx * 1.38 * H, H * 0.022], [rx * 1.1 * H, H * 0.035], [0, H * 0.04]], r >= 3 ? 18 : 12, { cav: (u) => (u < H * 0.01 ? 0.4 : 0.1) });
      break;
    }
    case 'turban':
    case 'tallTurban': {
      // cloth wound round the head in two or three rolls
      const rolls = type === 'tallTurban' ? 3 : 2;
      for (let k = 0; k < rolls; k++) {
        const ring = [];
        const n = r >= 3 ? 20 : 12;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * TAU;
          const k1 = 1.16 - k * 0.1;
          ring.push(P(rx * k1 * Math.sin(a), ry * (0.42 + k * 0.32 + 0.1 * Math.cos(a + k)), rz * k1 * Math.cos(a)));
        }
        tube(g, F, ring, ring.map((_, i) => [i, H * 0.016, H * 0.014, 0, null, r >= 2 ? { n: 3, a: 0.2, ph: i * 1.1 + k } : null]), { seg: sg, ref: dirH(0, 1, 0), cav: () => 0.3 });
      }
      if (type === 'tallTurban') blob(g, F, P(0, ry * 1.35, -rz * 0.2), [rx * 0.8 * H, ry * 0.6 * H, rz * 0.8 * H], { seg: sg + 2, rings: 4, cav: 0.15 });
      blob(g, F, P(0, ry * 0.6, rz * 1.12), [H * 0.008, H * 0.008, H * 0.005], { seg: 6, rings: 3 });
      break;
    }
    case 'plumes': {
      // big ostrich plumes rising from a helmet and curling back (Bellona, Minerva, Mars)
      const base = P(0, ry * 1.25, -rz * 0.1);
      const n = r >= 3 ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const s = n > 1 ? i / (n - 1) - 0.5 : 0;
        const p1 = madd(base, dirH(s * 0.8, 1, 0.25), H * 0.05);
        const p2 = madd(p1, dirH(s * 1.2, 0.7, -0.8), H * 0.05);
        const p3 = madd(p2, dirH(s * 1.4, -0.6, -1), H * 0.045);
        tube(g, F, [base, p1, p2, p3], [[0, H * 0.006, H * 0.005], [1, H * 0.02, H * 0.009, 0, null, r >= 2 ? { n: 5, a: 0.25 } : null], [2, H * 0.018, H * 0.008, 0, null, r >= 2 ? { n: 5, a: 0.3 } : null], [3, H * 0.004, H * 0.003]], { seg: sg, ref: dirH(1, 0, 0), endCap: 'pole', startCap: 'pole', cav: () => 0.25 });
      }
      break;
    }
    case 'wig':
    case 'sideRolls': {
      // a full-bottomed periwig: masses of curls down both sides to the shoulders (or rolls over the ears)
      for (const s of [-1, 1]) {
        if (type === 'wig') {
          const a = P(s * rx * 0.9, ry * 0.7, -rz * 0.2), b = P(s * rx * 1.25, -ry * 0.6, -rz * 0.2), c = P(s * rx * 1.6, -ry * 1.9, -rz * 0.1);
          tube(g, F, [a, b, c], [[0, H * 0.03, H * 0.03], [1, H * 0.042, H * 0.04, 0, null, r >= 2 ? { n: 7, a: 0.2 } : null], [2, H * 0.036, H * 0.034, 0, null, r >= 2 ? { n: 7, a: 0.25, ph: 1 } : null]], { seg: sg + 4, ref: dirH(0, 0, 1), startCap: true, endCap: true, capRings: 1, cav: () => 0.3 });
        } else {
          for (let k = 0; k < 2; k++) {
            const a = P(s * rx * 1.02, ry * (0.05 - k * 0.35), rz * 0.35), b = P(s * rx * 1.1, ry * (0.05 - k * 0.35), -rz * 0.55);
            rod(g, F, a, b, H * 0.016, H * 0.016, sg, { start: true, end: true, ref: dirH(1, 0, 0) });
          }
        }
      }
      break;
    }
    case 'moustache': {
      for (const s of [-1, 1]) rod(g, F, P(0, -ry * 0.32, rz * 0.98), P(s * rx * 0.55, -ry * 0.45, rz * 0.82), H * 0.006, H * 0.002, 4);
      break;
    }
    case 'flower':
    case 'jewel': {
      const c = type === 'jewel' ? P(0, ry * 0.92, rz * 0.6) : P(-rx * 0.85, ry * 0.55, -rz * 0.3);
      blob(g, F, c, [H * 0.012, H * 0.012, H * 0.008], { seg: 7, rings: 4, cav: 0.15 });
      break;
    }
    case 'lilies': {
      const n = r >= 3 ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const a = -1.2 + (2.4 * i) / (n - 1);
        const p = P(rx * 1.05 * Math.sin(a), ry * 0.75, rz * 1.0 * Math.cos(a));
        lathe(g, F, p, dirH(Math.sin(a) * 0.6, 1, Math.cos(a) * 0.4), [[0, 0], [H * 0.006, H * 0.008], [H * 0.012, H * 0.02], [0, H * 0.016]], 6);
      }
      break;
    }
    default:
      break;
  }
}

/* ------------------------------------------------------------------------------------------ chest items */

/** On the chest of a bust or a figure: `sun` (a rayed sun with a face), `chain` (jewels in two loops), `jabot`,
 *  `collar` (lace or fur round the neck), `boss` (a round shield before the chest), `necklace`. */
export function chestItem(g, F, S, R, type) {
  const H = S.H;
  if (R.r < 1) return;
  const sp = (x, y, z) => S.spine([S.pivot[0] + x * H, y * H, z * H]);
  const fwd = norm(mv(S.Rc, [0, 0, 1]));
  switch (type) {
    case 'sun': {
      const c = sp(0, 0.745, 0.074);
      lathe(g, F, c, fwd, [[0, -0.002 * H], [0.03 * H, 0, true], [0.022 * H, 0.004 * H], [0, 0.009 * H]], R.r >= 3 ? 16 : 10);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const X = mv(S.Rc, [Math.cos(a), Math.sin(a), 0]);
        rod(g, F, madd(c, X, 0.028 * H), madd(c, X, (i % 2 ? 0.045 : 0.055) * H), 0.003 * H, 0.0008 * H, 4);
      }
      break;
    }
    case 'chain':
    case 'necklace': {
      const loops = type === 'chain' ? [[0.79, 0.69], [0.78, 0.63]] : [[0.815, 0.775]];
      for (const [y0, y1] of loops) {
        const pts = [];
        for (let i = 0; i <= 10; i++) {
          const u = i / 10 - 0.5;
          pts.push(sp(u * 0.15, mix(y1, y0, (2 * u) ** 2), 0.07 + 0.012 * (1 - (2 * u) ** 2)));
        }
        tube(g, F, pts, pts.map((_, i) => [i, 0.004 * H, 0.004 * H, 0, null, R.r >= 2 ? { n: 3, a: 0.4 } : null]), { seg: 4, ref: fwd, cav: () => 0.2 });
      }
      break;
    }
    case 'jabot': {
      const a = sp(0, 0.825, 0.05), b = sp(0, 0.74, 0.085);
      tube(g, F, [a, b], [[0, 0.012 * H, 0.008 * H], [0.6, 0.03 * H, 0.012 * H, 0, null, { n: 6, a: 0.25 }], [1, 0.022 * H, 0.008 * H]], { seg: 10, ref: fwd, startCap: 'pole', endCap: true, capRings: 1, cav: () => 0.3 });
      break;
    }
    case 'collar': {
      const ring = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * TAU;
        ring.push(sp(0.07 * Math.sin(a), 0.82 - 0.012 * Math.cos(a), 0.055 * Math.cos(a) - 0.005));
      }
      tube(g, F, ring, ring.map((_, i) => [i, 0.014 * H, 0.01 * H, 0, null, R.r >= 2 ? { n: 4, a: 0.25, ph: i } : null]), { seg: 6, ref: [0, 1, 0], cav: () => 0.3 });
      break;
    }
    case 'boss': {
      const c = sp(0, 0.7, 0.095);
      lathe(g, F, c, fwd, [[0, 0], [0.045 * H, 0.002 * H, true], [0.04 * H, 0.012 * H], [0, 0.02 * H]], R.r >= 3 ? 16 : 10);
      break;
    }
    default:
      break;
  }
}

/* ------------------------------------------------------------------------------------------ hand items */

/**
 * Something held in hand `side` (-1 right, +1 left) with hand shape `shape`. `type`: bow, arrow, arrows, flute,
 * tambourine, sunface, dividers, compass, grapes, patera, bird, lotus, fruit, beads (between both hands), baby
 * (between both hands), drape (cloth hanging over the forearm), cloth (a small cloth hanging from the hand),
 * flame, apron (flowers held in a lifted fold at the hip), stylus, flowers2 (a second bunch beside the kit's item).
 */
export function handItem(g, F, S, R, side, shape, type, o = {}) {
  const H = S.H;
  const r = R.r;
  if (r < 1 && !['bow', 'baby', 'drape'].includes(type)) return;
  const hf = handFrame(S, side, shape);
  const c = hf.grip;
  const sg = r >= 3 ? 8 : r === 2 ? 6 : 4;
  switch (type) {
    case 'bow': {
      // an unstrung-looking recurve bow held upright by the middle, its ends curling forward
      const L = (o.h || 0.32) * H;
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8 - 0.5;
        pts.push(add(c, [side * 0.004 * H, u * 2 * L, (0.03 * (1 - (2 * u) ** 2) - 0.012 * (2 * u) ** 4) * H + 0.01 * H]));
      }
      tube(g, F, pts, pts.map((_, i) => [i, 0.007 * H * (1 - 0.5 * Math.abs(i / 8 - 0.5)), 0.006 * H]), { seg: r >= 2 ? 5 : 4, ref: [0, 0, 1], startCap: 'pole', endCap: 'pole' });
      if (r >= 2) rod(g, F, pts[0], pts[8], 0.0015 * H, 0.0015 * H, 3);
      break;
    }
    case 'arrow': {
      const d = norm(o.dir || [side * 0.15, 0.85, -0.5]);
      rod(g, F, madd(c, d, -0.06 * H), madd(c, d, 0.22 * H), 0.0035 * H, 0.0035 * H, 4);
      if (r >= 2) lathe(g, F, madd(c, d, 0.22 * H), d, [[0.006 * H, 0], [0, 0.025 * H]], 4);
      break;
    }
    case 'arrows': {
      const d = norm(o.dir || [-side * 0.5, 0.75, 0.25]);
      const X = perp([1, 0, 0], d);
      for (let k = 0; k < 5; k++) {
        const off = madd(madd(c, X, (k - 2) * 0.006 * H), perp([0, 0, 1], d), ((k * 7) % 3 - 1) * 0.005 * H);
        rod(g, F, madd(off, d, -0.13 * H), madd(off, d, 0.15 * H), 0.003 * H, 0.003 * H, 4);
        if (r >= 2) lathe(g, F, madd(off, d, 0.15 * H), d, [[0.005 * H, 0], [0, 0.02 * H]], 4);
      }
      break;
    }
    case 'flute': {
      const d = norm(o.dir || hf.D);
      rod(g, F, madd(c, d, -0.04 * H), madd(c, d, 0.1 * H), 0.006 * H, 0.008 * H, sg, { start: true, end: true });
      break;
    }
    case 'stylus': {
      rod(g, F, madd(c, hf.D, -0.01 * H), madd(c, hf.D, 0.05 * H), 0.0025 * H, 0.001 * H, 4);
      break;
    }
    case 'tambourine': {
      const n = norm(o.dir || [side * -0.3, 0.2, 1]);
      const cc = madd(c, n, 0.01 * H);
      const rr = 0.07 * H;
      lathe(g, F, madd(cc, n, -0.012 * H), n, [[rr * 0.9, 0], [rr, 0.002 * H, true], [rr, 0.022 * H, true], [rr * 0.94, 0.02 * H], [0, 0.017 * H]], r >= 3 ? 20 : 12);
      if (r >= 2) {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU;
          const X = perp([Math.cos(a), Math.sin(a), 0], n);
          blob(g, F, madd(madd(cc, X, rr * 1.0), n, -0.002 * H), [0.008 * H, 0.008 * H, 0.004 * H], { seg: 5, rings: 3 });
        }
      }
      break;
    }
    case 'sunface': {
      // a sun with a face on a short handle beside the head (Truth)
      const d = norm(add(UP, mul(hf.out, 0.2)));
      const cc = madd(c, d, 0.085 * H);
      rod(g, F, madd(c, d, -0.02 * H), cc, 0.006 * H, 0.006 * H, 5);
      const n = norm([side * 0.25, 0.1, 1]);
      lathe(g, F, madd(cc, n, -0.008 * H), n, [[0, 0], [0.062 * H, 0.002 * H, true], [0.055 * H, 0.008 * H], [0.03 * H, 0.016 * H], [0, 0.022 * H]], r >= 3 ? 24 : 14);
      if (r >= 2) {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU;
          const X = perp([Math.cos(a), Math.sin(a), 0], n);
          rod(g, F, madd(cc, X, 0.058 * H), madd(cc, X, (i % 2 ? 0.075 : 0.088) * H), 0.005 * H, 0.001 * H, 4);
        }
      }
      break;
    }
    case 'dividers': {
      const d = norm(o.dir || [side * 0.3, 0.6, 0.6]);
      const X = perp([1, 0, 0], d);
      for (const s of [-1, 1]) rod(g, F, madd(c, d, 0.01 * H), madd(madd(c, d, 0.13 * H), X, s * 0.03 * H), 0.004 * H, 0.0015 * H, 4);
      blob(g, F, madd(c, d, 0.008 * H), [0.008 * H, 0.008 * H, 0.008 * H], { seg: 5, rings: 3 });
      break;
    }
    case 'compass': {
      const n = norm([0, 0.6, 0.8]);
      lathe(g, F, madd(c, hf.N, 0.012 * H), n, [[0, 0], [0.045 * H, 0, true], [0.045 * H, 0.01 * H, true], [0.04 * H, 0.012 * H], [0, 0.01 * H]], r >= 3 ? 16 : 10);
      break;
    }
    case 'grapes': {
      // a bunch hanging from the raised hand (or held at the side): a cone of berries and two leaves
      const down = [0, -1, 0];
      const top = madd(c, hf.N, 0.012 * H);
      const rnd = prng(41);
      rod(g, F, add(top, [0, 0.015 * H, 0]), add(top, [0, -0.012 * H, 0]), 0.004 * H, 0.004 * H, 4);
      grapeBunch(g, F, top, down, 0.12 * H, R, rnd);
      if (r >= 2) for (const s of [-1, 1]) leaf(g, F, add(top, [0, 0.008 * H, 0]), norm([s, 0.25, -0.3]), [0, 1, 0], 0.055 * H, 0.04 * H, 5);
      break;
    }
    case 'patera': {
      const cc = madd(c, hf.N, 0.012 * H);
      lathe(g, F, cc, UP, [[0.012 * H, 0], [0.045 * H, 0.008 * H], [0.05 * H, 0.014 * H, true], [0.04 * H, 0.011 * H], [0, 0.006 * H]], r >= 3 ? 16 : 10, { cav: (u) => (u > 0.01 * H ? 0.3 : 0) });
      break;
    }
    case 'bird': {
      // a partridge held against the breast
      const b = madd(c, [0, 0, 1], 0.02 * H);
      blob(g, F, b, [0.03 * H, 0.026 * H, 0.04 * H], { seg: sg, rings: 4, axes: [[1, 0, 0], UP, [0, 0, 1]] });
      blob(g, F, add(b, [side * -0.03 * H, 0.03 * H, 0.01 * H]), [0.014 * H, 0.014 * H, 0.016 * H], { seg: 6, rings: 3 });
      rod(g, F, add(b, [side * 0.03 * H, 0, -0.01 * H]), add(b, [side * 0.06 * H, -0.01 * H, -0.02 * H]), 0.012 * H, 0.002 * H, 4);
      break;
    }
    case 'lotus': {
      const d = norm([side * 0.15, 1, 0.3]);
      const a = madd(c, d, -0.03 * H), b = madd(c, d, 0.11 * H);
      rod(g, F, a, b, 0.004 * H, 0.004 * H, 4);
      lathe(g, F, b, d, [[0, 0], [0.012 * H, 0.008 * H], [0.024 * H, 0.025 * H], [0.016 * H, 0.03 * H], [0, 0.02 * H]], 8);
      break;
    }
    case 'fruit': {
      // fruit and a bunch of grapes heaped in the hand, with vine leaves: apples of different sizes, a pear
      const cc = madd(c, hf.N, 0.03 * H);
      const rnd = prng(53);
      for (let i = 0; i < (r >= 3 ? 5 : 3); i++) {
        const a = i * 2.2;
        const rr = (0.014 + 0.006 * rnd()) * H;
        blob(g, F, add(cc, [Math.cos(a) * 0.028 * H, (rnd() - 0.2) * 0.025 * H, Math.sin(a) * 0.022 * H]), [rr, rr * (i === 2 ? 1.35 : 0.92), rr], { seg: 7, rings: 4, cav: 0.3 });
      }
      if (r >= 2) {
        grapeBunch(g, F, add(cc, [side * 0.02 * H, -0.005 * H, 0.025 * H]), norm([side * 0.3, -1, 0.3]), 0.09 * H, R, rnd);
        for (let i = 0; i < 3; i++) leaf(g, F, add(cc, [0, 0.01 * H, 0]), norm([Math.cos(i * 2.1), 0.35, Math.sin(i * 2.1)]), [0, 1, 0], 0.05 * H, 0.035 * H, 5);
      }
      break;
    }
    case 'apron': {
      // flowers heaped in a fold of the skirt lifted at the hip (Flora)
      // the lifted fold: a soft pouch of cloth, open at the top, and the flowers heaped in it and spilling over
      const cc = add(c, [-side * 0.03 * H, 0.02 * H, 0.04 * H]);
      blob(g, F, cc, [0.075 * H, 0.032 * H, 0.05 * H], { seg: sg + 2, rings: 4, cav: 0.3 });
      if (r >= 2) {
        const rnd = prng(61);
        const n = r >= 3 ? 11 : 6;
        for (let i = 0; i < n; i++) {
          const a = i * 2.4;
          const rr = Math.sqrt((i + 0.5) / n);
          const d = norm([Math.cos(a) * rr * 0.8, 1, Math.sin(a) * rr * 0.8 + 0.35]);
          flowerHead(g, F, add(cc, [Math.cos(a) * rr * 0.06 * H, (0.03 - 0.012 * rr + rnd() * 0.008) * H, Math.sin(a) * rr * 0.042 * H]), d, (0.014 + 0.005 * rnd()) * H, R, rnd);
        }
        for (let i = 0; i < 3; i++) leaf(g, F, add(cc, [0, 0.025 * H, 0.02 * H]), norm([Math.cos(i * 2.3) * 0.8, 0.2, Math.sin(i * 2.3) * 0.5 + 0.5]), [0, 1, 0], 0.045 * H, 0.02 * H, 4);
      }
      break;
    }
    case 'flowersUp': {
      // a bunch of flowers and ears held in the fist, rising past the shoulder (Ceres): stems, then blossoms
      const d = norm(o.dir || [-side * 0.12, 1, 0.12]);
      const top = madd(c, d, 0.115 * H);
      const rnd = prng(71);
      const X = perp([1, 0, 0], d), Z = norm(cross(X, d));
      rod(g, F, madd(c, d, -0.04 * H), madd(c, d, 0.07 * H), 0.011 * H, 0.015 * H, sg - 1);
      if (r >= 2) {
        // ears of wheat fanning out of the fist, poppies and cornflowers among them, a few leaves
        const ne = r >= 3 ? 9 : 5;
        const e0 = madd(c, d, 0.05 * H);
        for (let i = 0; i < ne; i++) {
          const a = i * 2.4, el = 0.12 + 0.5 * Math.sqrt((i + 0.5) / ne);
          const ed = norm(add(d, add(mul(X, Math.cos(a) * el), mul(Z, Math.sin(a) * el))));
          wheatEar(g, F, e0, ed, (0.12 + 0.04 * rnd()) * H, R, rnd);
        }
        const nf = r >= 3 ? 5 : 3;
        for (let i = 0; i < nf; i++) {
          const a = i * 2.4 + 1.1;
          const fd = norm(add(d, add(mul(X, Math.cos(a) * 0.55), mul(Z, Math.sin(a) * 0.55))));
          const p = madd(e0, fd, (0.05 + 0.03 * rnd()) * H);
          rod(g, F, e0, p, 0.003 * H, 0.0025 * H, 3);
          flowerHead(g, F, p, fd, (0.015 + 0.005 * rnd()) * H, R, rnd);
        }
        for (const s of [-1, 1]) leaf(g, F, e0, norm(madd(d, X, s * 0.9)), Z, 0.06 * H, 0.018 * H, 4);
      } else blob(g, F, top, [0.04 * H, 0.05 * H, 0.036 * H], { seg: sg + 2, rings: 4, cav: 0.25 });
      break;
    }
    case 'flame': {
      const b = madd(c, UP, 0.03 * H);
      tube(g, F, [b, madd(b, UP, 0.06 * H)], [[0, 0.012 * H, 0.012 * H], [0.4, 0.018 * H, 0.018 * H, 0, null, { n: 5, a: 0.3 }], [1, 0.001 * H, 0.001 * H]], { seg: 8, ref: [0, 0, 1], startCap: 'pole', endCap: 'pole' });
      break;
    }
    case 'beads': {
      const other = S.arms[-side] ? handFrame(S, -side, shape).grip : c;
      const pts = [c, add(lerp3(c, other, 0.5), [0, -0.09 * H, 0.03 * H]), other];
      const n = r >= 3 ? 16 : 9;
      const st = [];
      for (let i = 0; i <= n; i++) st.push([(2 * i) / n, 0.005 * H, 0.005 * H, 0, null, { n: 2, a: 0.4, ph: i }]);
      tube(g, F, pts, st, { seg: 5, ref: [0, 0, 1], startCap: true, endCap: true, capRings: 1 });
      break;
    }
    case 'cloth': {
      const at = madd(c, hf.N, 0.01 * H);
      tube(g, F, [at, add(at, [0, -0.05 * H, 0.01 * H]), add(at, [0, -0.11 * H, 0.0])], [[0, 0.012 * H, 0.004 * H], [1, 0.022 * H, 0.004 * H, 0, null, { n: 3, a: 0.3 }], [2, 0.026 * H, 0.004 * H]], { seg: 6, ref: [0, 0, 1], startCap: 'pole', endCap: true, capRings: 1, cav: () => 0.3 });
      break;
    }
    case 'drape': {
      // a mantle end hanging over the forearm (Apollo's chlamys, Antinous): pleats falling from the arm
      const at = lerp3(hf.el, hf.wr, o.at === undefined ? 0.45 : o.at);
      const yEnd = Math.max(0.05 * H, at[1] - (o.drop || 0.35) * H);
      if (r < 2) {
        tube(g, F, [at, [at[0], yEnd, at[2]]], [[0, 0.025 * H, 0.01 * H], [1, 0.04 * H, 0.012 * H]], { seg: 5, ref: [0, 0, 1], startCap: true, endCap: true, capRings: 1 });
      } else {
        const fa = sub(hf.wr, hf.el);
        cascade(g, F, S, R, () => 0, () => [0, 0], { a: 0, at, dir: norm([fa[0], 0, fa[2]], [0, 0, 1]), yTop: at[1], yEnd, seed: 5 });
      }
      break;
    }
    case 'baby': {
      // a child held across the chest, its breast at the mouth (Saturn): diagonal from the shoulder of the
      // other side down to the hip of this one, the legs dangling over the hand that carries it
      const Hc = 0.42 * H;
      const T = add(S.headC, mv(S.Rh, [0, -0.075 * H, 0.085 * H]));
      g.push();
      g.at(T[0], T[1], T[2]).rotZ(side * 55).rotY(side * 15);
      g.at(0, -0.72 * Hc, 0);
      drawFigure(g, { h: Hc, child: true, robe: 'none', hair: 'curls', detail: r >= 3 ? 'medium' : 'low' }, { ...POSES.stand, armR: [100, 40, 60], armL: [120, 60, 40], legR: [30, 50, 10], legL: [10, 30, 5] });
      g.pop();
      break;
    }
    default:
      break;
  }
}

/* --------------------------------------------------------------------------------- beside the figure */

/**
 * Something standing by the figure, placed in the figure frame. `type`: lion (sitting, under the hand
 * `side`), globe (under the raised foot `side`), moneybag (under the foot), crocodile, dragon, monkey, fruitHeap,
 * flower, medusa, owl, post, altar, obelisk, pier, rudder, trunkVine, fasces, cloud, rock. `side` -1 = the
 * figure's right, +1 its left. `o.h` a height (figure heights) for supports, `o.at` [x, z] (figure heights).
 */
export function placeItem(g, F, S, R, type, side, o = {}) {
  const H = S.H;
  const r = R.r;
  const s = side || 1;
  const sg = r >= 3 ? 10 : r >= 2 ? 7 : 5;
  const handY = (sd) => S.arms[sd].hand[1];
  const at = o.at ? [o.at[0] * H, o.at[1] * H] : null;
  switch (type) {
    case 'lion': {
      const hp = S.arms[s].hand;
      const lh = o.h ? o.h * H : Math.max(0.25 * H, hp[1] - 0.15 * H);
      g.push().at(at ? at[0] : hp[0] + s * 0.06 * H, 0, at ? at[1] : hp[2] - 0.2 * H).rotY(-s * 10);
      lion(g, { h: lh / 1.35, pose: 'sit' });
      g.pop();
      F.sync();
      break;
    }
    case 'globe': {
      const l = S.legs[s];
      const rr = Math.max(0.05 * H, (l.ankle[1] - 0.01 * H) * 0.55);
      blob(g, F, [l.ankle[0], rr, l.ankle[2] + 0.04 * H], [rr, rr, rr], { seg: sg + 4, rings: sg, cav: 0.1 });
      break;
    }
    case 'moneybag': {
      const l = S.legs[s];
      const rr = Math.max(0.04 * H, l.ankle[1] * 0.55);
      blob(g, F, [l.ankle[0], rr * 0.85, l.ankle[2] + 0.03 * H], [rr * 1.15, rr * 0.85, rr], { seg: sg, rings: 5, cav: 0.25 });
      if (r >= 2) for (let i = 0; i < 5; i++) blob(g, F, [l.ankle[0] + (i - 2) * 0.03 * H, 0.004 * H, l.ankle[2] + 0.1 * H + (i % 2) * 0.02 * H], [0.012 * H, 0.004 * H, 0.012 * H], { seg: 6, rings: 2 });
      break;
    }
    case 'crocodile': {
      // small, curled round the outside of the foot, on the slab
      const pts = [[0.045 * H, 0.022 * H, 0.15 * H], [0.09 * H, 0.026 * H, 0.125 * H], [0.125 * H, 0.026 * H, 0.05 * H], [0.12 * H, 0.02 * H, -0.04 * H], [0.06 * H, 0.012 * H, -0.1 * H]];
      if (s < 0) for (const p of pts) p[0] = -p[0];
      tube(g, F, pts, [[0, 0.018 * H, 0.015 * H], [1, 0.024 * H, 0.022 * H, 0, null, r >= 2 ? { n: 8, a: 0.1 } : null], [2, 0.026 * H, 0.022 * H, 0, null, r >= 2 ? { n: 8, a: 0.1 } : null], [3, 0.014 * H, 0.014 * H], [4, 0.004 * H, 0.004 * H]], { seg: sg, ref: UP, startCap: true, endCap: 'pole', cav: () => 0.15 });
      rod(g, F, pts[0], add(pts[0], [-s * 0.055 * H, -0.008 * H, -0.02 * H]), 0.013 * H, 0.007 * H, sg, { start: true });
      break;
    }
    case 'dragon': {
      const b = [s * 0.12 * H, 0.24 * H, 0.06 * H];
      tube(g, F, [[s * 0.14 * H, 0.02 * H, 0.0], [s * 0.16 * H, 0.12 * H, 0.06 * H], b, add(b, [-s * 0.02 * H, 0.06 * H, 0.04 * H])], [[0, 0.01 * H, 0.01 * H], [1, 0.025 * H, 0.022 * H], [2, 0.022 * H, 0.02 * H], [3, 0.014 * H, 0.016 * H]], { seg: sg, ref: [0, 0, 1], startCap: 'pole', endCap: true, capRings: 1, cav: () => 0.2 });
      if (r >= 2) {
        for (const d of [-1, 1]) {
          const root = add(b, [0, 0, -0.02 * H]);
          tube(g, F, [root, add(root, [d * 0.06 * H, 0.06 * H, -0.03 * H]), add(root, [d * 0.1 * H, 0.03 * H, -0.05 * H])], [[0, 0.004 * H, 0.02 * H], [1, 0.003 * H, 0.03 * H], [2, 0.002 * H, 0.01 * H]], { seg: 4, ref: [0, 0, 1], startCap: 'pole', endCap: 'pole' });
        }
      }
      break;
    }
    case 'monkey': {
      const p = at ? [at[0], 0, at[1]] : [s * 0.17 * H, 0, 0.06 * H];
      blob(g, F, [p[0], 0.07 * H, p[2]], [0.07 * H, 0.07 * H, 0.06 * H], { seg: sg, rings: 4, cav: 0.15 });
      g.push().at(p[0], 0.03 * H, p[2] - 0.004 * H).rotY(-s * 25);   // its seat on the top of the stone, not its feet
      drawFigure(g, { h: 0.24 * H, child: true, robe: 'none', hair: 'short', detail: r >= 3 ? 'medium' : 'low' }, { ...POSES.seated, bow: 10 });
      g.pop();
      break;
    }
    case 'fruitHeap': {
      const p = at || [s * 0.15 * H, 0.08 * H];
      blob(g, F, [p[0], 0.04 * H, p[1]], [0.07 * H, 0.04 * H, 0.06 * H], { seg: sg, rings: 4, axes: [[1, 0, 0], UP, [0, 0, 1]], cav: 0.2 });
      if (r >= 2) {
        const rnd = prng(67);
        for (let i = 0; i < 6; i++) {
          const a = i * 2.1;
          blob(g, F, [p[0] + Math.cos(a) * 0.05 * H, 0.06 * H + rnd() * 0.02 * H, p[1] + Math.sin(a) * 0.04 * H], [0.022 * H, 0.02 * H, 0.022 * H], { seg: 6, rings: 4, cav: 0.25 });
        }
      }
      break;
    }
    case 'flower': {
      // a tall flower growing up the crag beside the leg (Noon's sunflower, Sunset's thistle): a stalk as thick as marble needs,
      // broad leaves lying against it, the head turned to the front
      const p = at || [s * 0.16 * H, 0.05 * H];
      const h = (o.h || 0.3) * H, d = norm([s * 0.35, 0.45, 0.85]), top = [p[0] + s * 0.012 * H, h, p[1] + 0.01 * H];
      tube(g, F, [[p[0], 0, p[1] - 0.012 * H], [p[0] - s * 0.008 * H, h * 0.5, p[1] - 0.008 * H], top], [[0, 0.02 * H, 0.018 * H, 0, null, { n: 5, a: 0.15 }], [1, 0.013 * H, 0.012 * H], [2, 0.011 * H, 0.01 * H]], { seg: sg, ref: [0, 0, 1], endCap: true, capRings: 1, cav: () => 0.2 });
      if (r >= 2) {
        const rnd = prng(29 + Math.round(h * 100));
        flowerHead(g, F, madd(top, d, 0.008 * H), d, (o.r || 0.034) * H, R, rnd);
        for (let i = 0; i < 4; i++) {
          const a = (i % 2 ? 1 : -1) * (0.9 + 0.5 * rnd()), y = h * (0.16 + 0.19 * i);
          const c0 = [p[0], y, p[1]], out = norm([Math.sin(a), 0.55, Math.cos(a)]);
          tube(g, F, [c0, madd(c0, out, 0.035 * H), madd(madd(c0, out, 0.06 * H), [0, -1, 0], 0.016 * H)], [[0, 0.006 * H, 0.005 * H], [1, 0.02 * H, 0.0045 * H], [2, 0.003 * H, 0.003 * H]], { seg: 5, ref: norm(cross(cross(out, UP), out)), startCap: true, endCap: 'pole', capRings: 1, cav: () => 0.25 });
        }
      } else blob(g, F, top, [0.03 * H, 0.012 * H, 0.03 * H], { seg: 5, rings: 3 });
      break;
    }
    case 'medusa': {
      const l = S.legs[s];
      const c = [l.ankle[0], 0.035 * H, l.ankle[2] + 0.07 * H];
      blob(g, F, c, [0.045 * H, 0.035 * H, 0.045 * H], { seg: sg, rings: 5, cav: 0.2 });
      if (r >= 2) for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        rod(g, F, add(c, [Math.cos(a) * 0.035 * H, 0.01 * H, Math.sin(a) * 0.03 * H]), add(c, [Math.cos(a) * 0.065 * H, 0.0, Math.sin(a) * 0.055 * H]), 0.006 * H, 0.002 * H, 4);
      }
      break;
    }
    case 'post':
    case 'altar':
    case 'obelisk':
    case 'pier': {
      // square supports beside the figure, under the hand on that side (or at `at`)
      const hp = S.arms[s].hand;
      const x = at ? at[0] : hp[0] + s * 0.01 * H, z = at ? at[1] : hp[2] - 0.02 * H;
      const top = o.h ? o.h * H : handY(s) - 0.025 * H;
      // half the width
      const w = (type === 'altar' ? 0.1 : type === 'pier' ? 0.072 : 0.06) * H;
      const X = [1, 0, 0], Y = UP, Z = [0, 0, 1];
      if (type === 'obelisk') {
        const bh = top * 0.38;
        cuboid(g, F, [x, bh / 2, z], X, Y, Z, w * 1.15, bh / 2, w * 1.15, 0.1);
        g.push();
        lathe(g, F, [x, bh, z], UP, [[w * 0.95 * Math.SQRT2, 0], [w * 0.55 * Math.SQRT2, top - bh + 0.12 * H], [0, top - bh + 0.17 * H]], 4, { ref: [Math.SQRT1_2, 0, Math.SQRT1_2] });
        g.pop();
      } else if (type === 'pier') {
        // rusticated: stacked blocks of alternating width with deep joints
        const n = 5;
        for (let i = 0; i < n; i++) {
          const y0 = (top * i) / n, y1 = (top * (i + 1)) / n - 0.008 * H;
          const ww = w * (i % 2 ? 0.88 : 1);
          cuboid(g, F, [x, (y0 + y1) / 2, z], X, Y, Z, ww, (y1 - y0) / 2, ww, 0.15);
        }
        cuboid(g, F, [x, top + 0.012 * H, z], X, Y, Z, w * 1.12, 0.012 * H, w * 1.12, 0.05);
      } else {
        cuboid(g, F, [x, top / 2, z], X, Y, Z, w, top / 2, w, 0.1);
        cuboid(g, F, [x, top - 0.012 * H, z], X, Y, Z, w * 1.15, 0.012 * H, w * 1.15, 0.05);
        cuboid(g, F, [x, 0.02 * H, z], X, Y, Z, w * 1.2, 0.02 * H, w * 1.2, 0.2);
        if (type === 'altar' && r >= 2) {
          // an oak garland swagged round it
          for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0]]) {
            const a = [x + (dx ? dx * w * 1.05 : -w), top * 0.78, z + (dz ? dz * w * 1.05 : -w)];
            const b = [x + (dx ? dx * w * 1.05 : w), top * 0.78, z + (dz ? dz * w * 1.05 : w)];
            const m = add(lerp3(a, b, 0.5), [0, -0.06 * H, 0]);
            tube(g, F, [a, m, b], [[0, 0.012 * H, 0.012 * H], [1, 0.02 * H, 0.02 * H, 0, null, { n: 5, a: 0.3 }], [2, 0.012 * H, 0.012 * H]], { seg: 6, ref: [0, 0, 1], cav: () => 0.25 });
          }
        }
      }
      break;
    }
    case 'fasces': {
      const hp = S.arms[s].hand;
      const x = hp[0] + s * 0.01 * H, z = hp[2];
      const top = handY(s) - 0.02 * H;
      const n = r >= 2 ? 7 : 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        rod(g, F, [x + Math.cos(a) * 0.018 * H, 0, z + Math.sin(a) * 0.018 * H], [x + Math.cos(a) * 0.016 * H, top, z + Math.sin(a) * 0.016 * H], 0.008 * H, 0.008 * H, 4, { start: true, end: true });
      }
      if (r >= 2) {
        for (const y of [0.25, 0.5, 0.75]) tube(g, F, [[x - 0.03 * H, top * y, z], [x, top * y, z + 0.03 * H], [x + 0.03 * H, top * y, z], [x, top * y, z - 0.03 * H], [x - 0.03 * H, top * y, z]], [[0, 0.004 * H, 0.004 * H], [4, 0.004 * H, 0.004 * H]], { seg: 4, ref: UP });
        cuboid(g, F, [x + s * 0.05 * H, top * 0.88, z], [1, 0, 0], UP, [0, 0, 1], 0.035 * H, 0.04 * H, 0.004 * H, 0.1);
      }
      break;
    }
    case 'rudder': {
      // a tall carved ship's rudder standing behind the figure, the elbow on its head
      const x = at ? at[0] : s * 0.12 * H, z = at ? at[1] : -0.1 * H;
      const top = o.h ? o.h * H : 0.62 * H;
      cuboid(g, F, [x, top * 0.4, z], [1, 0, 0], UP, [0, 0, 1], 0.015 * H, top * 0.4, 0.07 * H, 0.1);
      rod(g, F, [x, top * 0.75, z + 0.03 * H], [x, top, z + 0.03 * H], 0.025 * H, 0.03 * H, sg, { start: true, end: true });
      if (r >= 2) blob(g, F, [x, top + 0.02 * H, z + 0.03 * H], [0.035 * H, 0.025 * H, 0.035 * H], { seg: 8, rings: 4, cav: 0.2 });
      break;
    }
    case 'trunkVine': {
      const x = at ? at[0] : s * 0.15 * H, z = at ? at[1] : -0.06 * H;
      const top = o.h ? o.h * H : 0.72 * H;
      tube(g, F, [[x, 0, z], [x + s * 0.01 * H, top * 0.5, z], [x - s * 0.01 * H, top, z - 0.01 * H]], [[0, 0.06 * H, 0.055 * H], [1, 0.045 * H, 0.042 * H, 0, null, r >= 2 ? { n: 7, a: 0.08 } : null], [2, 0.03 * H, 0.03 * H]], { seg: sg, ref: [0, 0, 1], endCap: true, capRings: 1, cav: () => 0.2 });
      if (r >= 2) {
        const pts = [];
        for (let i = 0; i <= 16; i++) {
          const t = i / 16, a = t * TAU * 2.2;
          pts.push([x + Math.cos(a) * 0.055 * H, t * top, z + Math.sin(a) * 0.05 * H]);
        }
        tube(g, F, pts, pts.map((_, i) => [i, 0.008 * H, 0.008 * H]), { seg: 4, ref: UP, startCap: 'pole', endCap: 'pole' });
        for (let i = 2; i < 16; i += 3) blob(g, F, add(pts[i], [0, 0.01 * H, 0]), [0.03 * H, 0.008 * H, 0.025 * H], { seg: 6, rings: 3, cav: 0.15 });
        blob(g, F, add(pts[14], [s * 0.02 * H, -0.04 * H, 0.03 * H]), [0.025 * H, 0.04 * H, 0.025 * H], { seg: 7, rings: 4, cav: 0.3 });
      }
      break;
    }
    case 'cloud':
    case 'crag':
    case 'trunk': {
      // what holds the marble up behind the legs: a crag of broken stone (`cloud`: of billows; `trunk`: a gnarled tree trunk
      // with two cut boughs) grown together with the calf, wider at the foot, tufts of leaves on the stone
      const tree = type === 'trunk';
      const x = at ? at[0] : S.legs[s].knee[0] * 0.75, z = at ? at[1] : -0.055 * H, h = (o.h || 0.34) * H, w = (o.w || (tree ? 0.05 : 0.062)) * H;
      const rnd = prng(71 + Math.round(h * 50) + (o.seed || 0)), nU = r >= 3 ? 26 : r === 2 ? 14 : 7, nV = r >= 3 ? (tree ? 14 : 18) : r === 2 ? 8 : 4;
      const lumps = Array.from({ length: tree ? 15 : 30 }, () => (tree
        ? { a: rnd() * TAU, y: rnd(), r: 0.22 + 0.24 * rnd(), h: 0.2 + 0.3 * rnd(), k: 0.2 + 0.2 * rnd() }
        : { a: rnd() * TAU, y: rnd(), r: 0.32 + 0.4 * rnd(), h: 0.07 + 0.08 * rnd(), k: 0.35 + 0.5 * rnd() }));
      const rows = [], cav = [];
      for (let i = 0; i <= nV; i++) {
        const t = tree ? Math.min(1, i / (nV - 1)) : i / nV, y = h * t - (tree && i === nV ? 0.006 * H : 0), row = [], cr = [], shut = tree ? (i === nV ? 0 : 1) : Math.sqrt(Math.max(0, 1 - smooth(0.86, 1, t) ** 2));
        for (let j = 0; j < nU; j++) {
          const a = (j / nU) * TAU;
          let q = 0.7;
          for (const l of lumps) {
            const da = wrapA(a - l.a) / l.r, dy = (t - l.y) / l.h, d2 = da * da + dy * dy;
            // a billow is round, a broken stone has a flat face and an edge
            if (d2 < 1) q = Math.max(q, 0.7 + l.k * (type === 'crag' ? Math.min(1, 2.2 * (1 - Math.sqrt(d2))) : Math.sqrt(1 - d2)));
          }
          const rr = w * q * (tree ? mix(1.05, 0.82, t) + 0.55 * (1 - smooth(0, 0.16, t)) : mix(1.25, 0.72, smooth(0, 0.8, t))) * shut;
          row.push([x + rr * Math.sin(a), y, z + rr * 0.85 * Math.cos(a)]);
          cr.push(clamp((1.02 - q) * 1.4, 0, 0.6));
        }
        rows.push(row);
        cav.push(cr);
      }
      grid(g, F, rows, { closed: true, flip: false, cav });
      if (tree && r >= 2) for (const [y, a, l] of [[0.62, s * 1.0, 0.05], [0.84, -s * 0.9, 0.035]]) {
        // a bough cut off short: a stub with a flat end
        const c0 = [x + w * 0.5 * Math.sin(a), h * y, z + w * 0.45 * Math.cos(a)], d = norm([Math.sin(a), 0.75, Math.cos(a)]);
        lathe(g, F, c0, d, [[w * 0.42, 0], [w * 0.3, l * 0.5 * H], [w * 0.32, l * H, true], [0, l * H - 0.003 * H]], sg, { cav: (u) => (u > l * 0.9 * H ? 0.3 : 0.1) });
      }
      // flower heads carved against it (`blooms`: how many, `br` their size)
      if (r >= 2) for (let i = 0; i < (o.blooms || 0); i++) {
        const a = (o.blooms > 1 ? -0.5 + i / (o.blooms - 1) : 0) * 1.3 + 0.25 * s, y = h * (0.9 - (0.5 * ((i * 2) % 3)) / 2), d = norm([Math.sin(a), 0.3, Math.cos(a)]);
        const c0 = [x + w * 0.78 * Math.sin(a), y, z + w * 0.7 * Math.cos(a)];
        flowerHead(g, F, c0, d, (o.br || 0.034) * H, R, rnd);
        if (r >= 3) for (let j = 0; j < 7; j++) { const q = (j / 7) * TAU, X = norm(cross(UP, d)), Y = norm(cross(d, X)); leaf(g, F, madd(c0, d, -0.004 * H), norm(add(mul(X, Math.cos(q)), mul(Y, Math.sin(q)))), d, (o.br || 0.034) * 1.35 * H, 0.016 * H); }
      }
      if (r >= 2 && !tree) for (let i = 0; i < (r >= 3 ? 9 : 5); i++) {
        const a = -2.2 + (4.4 * i) / (r >= 3 ? 8 : 4) + 0.3 * rnd(), y = h * (0.12 + 0.75 * rnd()), c0 = [x + w * 0.85 * Math.sin(a), y, z + w * 0.72 * Math.cos(a)];
        const out = norm([Math.sin(a), 0.7, Math.cos(a)]);
        tube(g, F, [c0, madd(c0, out, 0.026 * H), madd(madd(c0, out, 0.046 * H), [0, -1, 0], 0.012 * H)], [[0, 0.007 * H, 0.006 * H], [1, 0.016 * H, 0.004 * H, 0, null, { n: 3, a: 0.25 }], [2, 0.003 * H, 0.003 * H]], { seg: 6, ref: norm(cross(cross(out, UP), out)), startCap: true, endCap: 'pole', capRings: 1, cav: () => 0.3 });
      }
      break;
    }
    case 'rock': {
      const x = at ? at[0] : s * 0.15 * H, z = at ? at[1] : -0.04 * H;
      const h = (o.h || 0.22) * H;
      blob(g, F, [x, h * 0.5, z], [0.09 * H, h * 0.55, 0.08 * H], { seg: sg, rings: 4, cav: 0.2 });
      break;
    }
    case 'owl': {
      const p = at ? [at[0], 0, at[1]] : [s * 0.16 * H, 0, 0.1 * H];
      blob(g, F, add(p, [0, 0.045 * H, 0]), [0.032 * H, 0.045 * H, 0.03 * H], { seg: sg, rings: 4 });
      blob(g, F, add(p, [0, 0.1 * H, 0.004 * H]), [0.03 * H, 0.026 * H, 0.027 * H], { seg: sg, rings: 4 });
      if (r >= 2) for (const d of [-1, 1]) blob(g, F, add(p, [d * 0.012 * H, 0.102 * H, 0.026 * H]), [0.01 * H, 0.01 * H, 0.004 * H], { seg: 6, rings: 3, cav: 0.6 });
      break;
    }
    default:
      break;
  }
}

/** A snake coiled up a stump beside the figure (Apollo Belvedere). */
export function snake(g, F, S, R, x, z, h) {
  const H = S.H;
  if (R.r < 2) return;
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, a = t * TAU * 1.6;
    pts.push([x + Math.cos(a) * 0.07 * H, 0.04 * H + t * h, z + Math.sin(a) * 0.065 * H]);
  }
  tube(g, F, pts, pts.map((_, i) => [i, 0.009 * H * (1 - (i / 18) * 0.4), 0.009 * H * (1 - (i / 18) * 0.4)]), { seg: 5, ref: UP, startCap: 'pole', endCap: true, capRings: 1 });
}

export { len, sub };
