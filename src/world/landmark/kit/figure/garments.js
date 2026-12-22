/**
 * The wardrobe of the sculpted figure: what is worn over the body besides the skirt, the mantle and the cloak of
 * `drapery.js`, and the named garments (`GARMENTS`) that put all of them together, from the peplos of an antique
 * goddess to the uniform and the ermine of an emperor.
 *
 * Pieces: the overfold of a peplos, the end of a mantle thrown over a forearm, the muscle cuirass with its rims,
 * shoulder straps and pteryges, and the trim of 18th and 19th century dress (epaulettes, the ribbon of an order,
 * its star, a standing collar, a lace jabot, the cuffs of boots).
 *
 * Everything is in the figure frame (origin between the feet, +y up, +z front, +x the figure's left), sizes in
 * figure heights `H`; pure code, no DOM or three.js.
 */
import { TAU, add, sub, mul, madd, dot, cross, norm, perp, clamp, mix, smooth, lerp3, tube, blob, grid, prng } from './mesh.js';
import { torsoShape } from './body.js';
import { bodySupport, makeFolds, ringDrape, cascade, outerAt, hangAxis } from './drapery.js';

/**
 * Named garments for `figure({ dress })`: each is a set of the figure's clothing options; the caller's own
 * options win over them (`{ dress: 'peplos', mantle: 'L' }` adds a mantle to the peplos).
 */
export const GARMENTS = Object.freeze({
  /** Nude. */
  nude: { robe: 'none' },
  /** A chiton: a thin gown to the feet, girdled, short sleeves. */
  chiton: { robe: 'long' },
  /** A short chiton or tunic to the knees, belted. */
  tunic: { robe: 'short' },
  /** An exomis: a short tunic clasped on the left shoulder, the right shoulder and breast bare (Vulcan, a hunter). */
  exomis: { robe: { kind: 'short', bare: 'R' } },
  /** A chiton slipped off the right shoulder: the bared breast of a baroque Flora, Venus or Amazon. */
  slipped: { robe: { kind: 'long', bare: 'R' } },
  /** A peplos: a heavy gown to the feet with an overfold hanging over the girdle, pinned on the shoulders. */
  peplos: { robe: { kind: 'long', deep: 1.15, folds: 10 }, overfold: true, sleeves: false },
  /** A chiton clinging to the legs, as the baroque carves it: the knees and the thighs show through. */
  wet: { robe: { kind: 'long', cling: 0.75 } },
  /** A himation over a chiton: over the left shoulder, across the body to the right hip. */
  himation: { robe: 'long', mantle: { wrap: 'diagonal' } },
  /** A himation alone, the chest bare: a philosopher, Zeus, Asclepius. */
  philosopher: { robe: 'none', mantle: { wrap: 'toga', hem: 0.09 }, sandals: true },
  /** A mantle slipped to the hips, the body bare above it: Venus, a nymph, a river god. */
  hipMantle: { robe: 'none', mantle: { wrap: 'hips' } },
  /** A toga over a tunic, to the ankles. */
  toga: { robe: 'long', mantle: { wrap: 'toga', vol: 1.1 }, sleeves: false },
  /** A chlamys alone: the short cloak of a hero or a hunter, pinned on the right shoulder. */
  chlamys: { robe: 'none', cloak: { style: 'chlamys' } },
  /** A muscle cuirass with pteryges over a tunic, and a general's cloak. */
  cuirass: { robe: { kind: 'short', hem: 0.3 }, armor: 'cuirass', sandals: true },
  /** A 19th-century frock coat, trousers and shoes. */
  frock: { robe: 'coat' },
  /** A military uniform of the 19th century: a tunic coat with a standing collar, epaulettes, boots. */
  uniform: { robe: 'coat', coat: { cut: 'uniform', epaulettes: true }, boots: true },
  /** The dress of the 18th century: a full-skirted coat to the knees with big cuffs, breeches, a jabot. */
  justaucorps: { robe: 'coat', coat: { cut: 'justaucorps' } },
  /** A greatcoat or a cloak worn on the shoulders over a uniform. */
  greatcoat: { robe: 'coat', coat: { cut: 'uniform' }, cloak: { style: 'cape', to: 0.14 }, boots: true },
  /** A robe of state: an ermine-lined mantle to the ground with an ermine cape over the shoulders. */
  ermine: { cloak: { style: 'ermine' } },
  /** A cassock: a plain gown to the feet with long sleeves and a standing collar. */
  cassock: { robe: 'cassock' },
});

/** The figure's options with the named garment (`o.dress`) spread under them. */
export function dressOf(o) {
  const d = typeof o.dress === 'string' ? GARMENTS[o.dress] : o.dress;
  return d ? { ...d, ...o } : o;
}

/** A point on the torso at angle `a` (from the front towards +x) and height `y` (H), `off` (H) outside it. */
export function onTorso(S, a, y, off = 0) {
  const H = S.H;
  const [x, z] = torsoShape(S.fem, a, y, S.bld || S.brawn);
  const l = Math.hypot(x, z) || 1;
  return S.spine([S.pivot[0] + (x + (x / l) * off) * H, y * H, (z + (z / l) * off) * H]);
}

/** A flat band laid on the torso along `path` (`[[angle, height], ...]`), `w` wide and `t` thick (H). */
export function band(g, Fi, S, R, path, o = {}) {
  const H = S.H;
  const off = o.off === undefined ? 0.012 : o.off;
  const n = Math.max(path.length - 1, R.r >= 3 ? (o.n || 14) : R.r === 2 ? Math.round((o.n || 14) * 0.6) : 4);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * (path.length - 1);
    const k = Math.min(path.length - 2, Math.floor(u)), f = u - k;
    pts.push(onTorso(S, mix(path[k][0], path[k + 1][0], f), mix(path[k][1], path[k + 1][1], f), off));
  }
  const w = (o.w || 0.02) * H, t = (o.t || 0.004) * H;
  tube(g, Fi, pts, pts.map((_, i) => [i, w / 2, t]), {
    seg: R.r >= 2 ? 6 : 4,
    refAt: (u) => {
      const p = pts[Math.round(clamp(u, 0, n))];
      return norm([p[0] - S.pivot[0], 0, p[2]], [0, 0, 1]);
    },
    startCap: true,
    endCap: true,
    capRings: 1,
    cav: () => o.cav || 0.12,
  });
  return pts;
}

/* ------------------------------------------------------------------------------------ antique dress */

/**
 * The overfold of a peplos (the apoptygma): a second layer of the gown hanging free from the shoulders over the
 * girdle to `to` (figure heights), with its own folds and hem, pinned on both shoulders.
 */
export function overfold(g, Fi, S, R, o = {}) {
  const H = S.H;
  if (R.r < 1) return null;
  const yTop = (o.from || 0.772) * H, yBot = (o.to || (S.fem ? 0.605 : 0.57)) * H;
  const sup = bodySupport(S, { torsoEase: 0.006 });
  const n = o.folds || (R.r >= 3 ? 10 : R.r === 2 ? 8 : 5);
  const folds = makeFolds((o.seed || 1) + 17, { n, yTop, startMin: 0.012 * H, startMax: 0.07 * H, grow: 0.05 * H, amp: 0.011 * H * (o.deep || 1) * (R.r === 1 ? 0.6 : 1), drift: 0.25, vary: 0.5, lean: R.r >= 2 ? 0.6 : 0, swell: 0.9 });
  const dr = ringDrape(g, Fi, S, {
    U: 14,
    V: R.r >= 3 ? 7 : R.r === 2 ? 5 : 3,
    yTop,
    yBot,
    ease: 0.007 * H,
    fall: 0.3,
    hullK: 0.9,
    folds,
    aligned: R.r >= 3 ? 6 : R.r === 2 ? 4 : 0,
    hemWave: 0.005 * H,
    taut: 0.8,
    support: sup,
    axis: () => [S.pivot[0], 0],
    xform: (p) => S.spine(p),
    spacing: 1,
  });
  if (R.r >= 2) {
    const hem = dr.rows[dr.rows.length - 1];
    const ring = hem.concat([hem[0]]);
    tube(g, Fi, ring, ring.map((_, i) => [i, H * 0.0045, H * 0.0038]), { seg: 4, ref: [0, 1, 0], cav: () => 0.35 });
    // pinned on the shoulders: a strap over each and a round fibula
    for (const s of [-1, 1]) {
      band(g, Fi, S, R, [[s * 0.5, 0.77], [s * 0.72, 0.815], [s * 1.5, 0.84], [s * 2.45, 0.815], [s * 2.6, 0.772]], { w: 0.03, t: 0.005, off: 0.007, n: 8 });
      blob(g, Fi, onTorso(S, s * 0.66, 0.806, 0.012), [H * 0.011, H * 0.011, H * 0.006], { seg: 7, rings: 3, cav: 0.1 });
    }
  }
  return dr;
}

/**
 * The end of a mantle thrown over a forearm: wound round it and falling from it in pleats to `to` (figure
 * heights). `side` -1 the right arm, +1 the left.
 */
export function armDrape(g, Fi, S, R, side, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const A = S.arms[side];
  const vol = o.vol || 1;
  const hi = R.r >= 3, md = R.r === 2;
  const ax = norm(sub(A.wr, A.el));
  const yTo = (o.to === undefined ? 0.32 : o.to) * H;
  if (Math.abs(ax[1]) > 0.8) {
    // nothing lies over a forearm that hangs or is raised: the cloth winds round it as a band and falls from it
    const a = lerp3(A.el, A.wr, -0.02), b = lerp3(A.el, A.wr, 0.6);
    const n = hi ? 6 : md ? 4 : 2;
    const st = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const r = H * (0.0245 + 0.003 * Math.sin(Math.PI * u)) * (i % 2 ? 1.07 : 0.97);
      st.push([u, r, r * 1.06, -0.004 * H, null, R.r >= 2 ? { n: 5, a: 0.08, ph: i * 1.1 } : null]);
    }
    tube(g, Fi, [a, b], st, { seg: hi ? 10 : md ? 8 : 5, ref: [0, 1, 0], startCap: true, endCap: true, capRings: 1, cav: (u, an) => 0.15 + 0.3 * Math.max(0, -Math.cos(an)) + (Math.round(u * n) % 2 ? 0 : 0.2) });
    const mid = lerp3(a, b, 0.5);
    let dir = [A.fo[0], 0, A.fo[2]];
    if (Math.hypot(dir[0], dir[2]) < 0.35) dir = [0, 0, 1];
    const top = mid[1] - 0.02 * H;
    cascade(g, Fi, S, R, null, null, { at: [mid[0], top, mid[2]], dir: norm(dir), yTop: top, yEnd: Math.min(top - 0.1 * H, yTo), vol: 0.9 * vol, seed: o.seed });
    return;
  }
  // over a forearm held out or across the body the cloth lies as over a rail: a thin saddle on top of the arm, a
  // short end behind it and the long end falling in front in pleats, its hem stepping with them
  const up = perp([0, 1, 0], ax);
  let out = norm(cross(ax, up));
  const m0 = lerp3(A.el, A.wr, 0.3);
  if (out[0] * (m0[0] - S.pivot[0]) + out[2] * m0[2] < 0) out = mul(out, -1);
  const rnd = prng((o.seed || 1) + 77);
  const u0 = -0.1, u1 = 0.64;
  const nU = hi ? 10 : md ? 6 : 3;
  const nI = hi ? 2 : 1, nA = hi ? 5 : md ? 3 : 2, nO = hi ? 5 : md ? 3 : 2;
  const pleats = hi ? 2.5 : md ? 1.5 : 1;
  const ph = rnd() * TAU;
  const thick = 0.006 * H;
  const rows = [], cav = [];
  for (let i = 0; i <= nU; i++) {
    const f = i / nU;
    const u = mix(u0, u1, f);
    const c = lerp3(A.el, A.wr, u);
    const w = Math.cos(TAU * pleats * f + ph);
    const end = i === 0 || i === nU;
    const rr = H * (mix(0.03, 0.0245, clamp(u, 0, 1)) * (S.limb || 1) + 0.004 + 0.0035 * vol * (0.5 + 0.5 * w));
    const th = end ? 0 : thick;
    // the hem: the crest of a pleat hangs lower than its trough, and the whole end is longest near the elbow
    const top = c[1];
    const yOut = Math.min(top - 0.06 * H, yTo + 0.05 * H * f - 0.022 * H * w * vol);
    const yIn = top - (0.085 + 0.02 * w) * H;
    const front = [], back = [], cf = [];
    const put = (pf, pb, cv) => {
      front.push(pf);
      back.push(pb);
      cf.push(cv);
    };
    for (let k = nI; k >= 1; k--) {
      const t = k / nI;
      const q = madd(madd(c, out, -rr - 0.004 * H * w * t), [0, 1, 0], (yIn - top) * t);
      put(q, madd(q, out, th), 0.55 + 0.25 * t);
    }
    for (let k = 0; k <= nA; k++) {
      const an = Math.PI * (1 - k / nA);
      const d = add(mul(out, Math.cos(an)), mul(up, Math.sin(an)));
      put(madd(c, d, rr), madd(c, d, rr - th), 0.12 + 0.3 * Math.max(0, -w));
    }
    for (let k = 1; k <= nO; k++) {
      const t = k / nO;
      const amp = H * 0.016 * vol * smooth(0, 0.55, t);
      const q = madd(madd(madd(c, out, rr + amp * w + 0.006 * H * t), [0, 1, 0], (yOut - top) * t), ax, 0.012 * H * t * Math.sin(ph + 3 * f));
      put(q, madd(q, out, -th), 0.15 + 0.6 * Math.max(0, -w) * smooth(0, 0.5, t));
    }
    const row = front.slice(), cr = cf.slice();
    for (let k = back.length - 1; k >= 0; k--) {
      row.push(back[k]);
      cr.push(0.85);
    }
    rows.push(row);
    cav.push(cr);
  }
  grid(g, Fi, rows, { closed: true, cav, flip: dot(cross(ax, out), up) > 0 });
}

/* ------------------------------------------------------------------------------------------ armour */

/** The lower edge of a muscle cuirass at angle `a` (figure heights): over the hip bones, down over the belly. */
export function cuirassEdge(a) {
  return 0.574 - 0.026 * Math.pow(Math.max(0, Math.cos(a)), 3) + 0.006 * Math.pow(Math.max(0, -Math.cos(a)), 2);
}

/**
 * The trim of a muscle cuirass (the shell itself is the torso drawn with `shell`): the rolled rims at the neck
 * and the lower edge, the straps over the shoulders tied to a ring on the chest, a medallion, and the pteryges:
 * `rows` (1 or 2) of leather tongues hanging from the edge over the tunic (`sk` = its skirt), and one row over
 * each shoulder.
 */
export function cuirassTrim(g, Fi, S, R, sk, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const shell = o.shell === undefined ? 0.008 : o.shell;
  // the lower rim
  const nR = R.r >= 3 ? 28 : R.r === 2 ? 18 : 10;
  const rim = [];
  for (let j = 0; j <= nR; j++) {
    const a = (j / nR) * TAU;
    rim.push(onTorso(S, a, cuirassEdge(a), shell + 0.004));
  }
  tube(g, Fi, rim, rim.map((_, i) => [i, H * 0.006, H * 0.0075]), { seg: R.r >= 2 ? 5 : 4, ref: [0, 1, 0], cav: () => 0.25 });
  // pteryges round the hips
  const outer = outerAt(S, sk);
  const axisAt = (y) => (sk ? sk.axis(y) : hangAxis(S)(y));
  const rows = R.r >= 2 ? (o.rows === undefined ? 2 : o.rows) : 1;
  const n = R.r >= 3 ? 18 : R.r === 2 ? 14 : 8;
  for (let row = rows - 1; row >= 0; row--) {
    const len = (row ? 0.125 : 0.078) * (o.len || 1);
    for (let j = 0; j < n; j++) {
      const a = ((j + (row ? 0.5 : 0)) / n) * TAU;
      const y0 = cuirassEdge(a) * H - 0.004 * H, y1 = y0 - len * H;
      const pts = [];
      for (const t of [0, 0.55, 1]) {
        const y = mix(y0, y1, t);
        const ax = axisAt(y);
        const r = Math.max(outer(a, y), outer(a, y0) * 0.9) + H * (row ? 0.004 : 0.01);
        const p = [ax[0] + r * Math.sin(a), y, ax[1] + r * Math.cos(a)];
        pts.push(lerp3(p, S.spine(p), clamp((y / H - 0.5) / 0.13, 0, 1)));
      }
      const w = (Math.PI * Math.hypot(pts[0][0] - S.pivot[0], pts[0][2])) / n * 0.86;
      tube(g, Fi, pts, [[0, w, H * 0.004], [1.6, w, H * 0.004], [2, w * 0.7, H * 0.0035]], { seg: 4, refAt: () => [Math.sin(a), 0, Math.cos(a)], endCap: true, capRings: 1, cav: () => 0.15 + 0.25 * row });
    }
  }
  if (R.r < 2) return;
  // the neck rim, the shoulder straps and their ring, a medallion
  const nk = [];
  const nN = R.r >= 3 ? 18 : 12;
  for (let j = 0; j <= nN; j++) {
    const a = (j / nN) * TAU;
    nk.push(S.spine([S.pivot[0] + 0.05 * H * Math.sin(a), (0.842 - 0.016 * Math.max(0, Math.cos(a))) * H, (0.043 * Math.cos(a) - 0.004) * H]));
  }
  tube(g, Fi, nk, nk.map((_, i) => [i, H * 0.006, H * 0.005]), { seg: 5, ref: [0, 1, 0], cav: () => 0.2 });
  for (const s of [-1, 1]) {
    band(g, Fi, S, R, [[s * 0.4, 0.735], [s * 0.5, 0.79], [s * 0.85, 0.828], [s * 1.9, 0.835], [s * 2.6, 0.8]], { w: 0.032, t: 0.005, off: shell + 0.004, n: 8 });
    blob(g, Fi, onTorso(S, s * 0.4, 0.728, shell + 0.008), [H * 0.008, H * 0.008, H * 0.005], { seg: 6, rings: 3 });
    // tongues over the shoulder
    const A = S.arms[s];
    const out = norm(cross(cross(A.up, [s, 0, 0]), A.up), [s, 0, 0]);
    const fr = norm(cross(out, A.up));
    const nS = R.r >= 3 ? 5 : 3;
    for (let k = 0; k < nS; k++) {
      const ph = ((k - (nS - 1) / 2) / nS) * 2.5;
      const rd = add(mul(out, Math.cos(ph)), mul(fr, Math.sin(ph) * s));
      const p0 = madd(madd(A.sh, A.up, -0.005 * H), rd, 0.04 * H);
      const p1 = madd(madd(A.sh, A.up, 0.075 * H), rd, 0.044 * H);
      tube(g, Fi, [p0, p1], [[0, H * 0.019, H * 0.004], [0.8, H * 0.019, H * 0.004], [1, H * 0.013, H * 0.0035]], { seg: 4, ref: rd, endCap: true, capRings: 1, cav: () => 0.15 });
    }
  }
  if (o.medallion !== false) blob(g, Fi, onTorso(S, 0, 0.752, shell + 0.006), [H * 0.019, H * 0.019, H * 0.008], { seg: 10, rings: 4, cav: 0.15 });
}

/* ------------------------------------------------------------------------- 18th and 19th century */

/** Epaulettes: a board along each shoulder, the crescent at its end and (`fringe`) the bullion hanging from it. */
export function epaulettes(g, Fi, S, R, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  for (const s of [-1, 1]) {
    const A = S.arms[s];
    const X = norm(S.spine([S.pivot[0] + s * H, A.sh[1], 0]).map((v, i) => v - S.spine([S.pivot[0], A.sh[1], 0])[i]), [s, 0, 0]);
    const Y = [0, 1, 0];
    const Z = norm(cross(X, Y), [0, 0, 1]);
    const c = add(A.sh, [0, 0.033 * H, 0]);
    blob(g, Fi, madd(c, X, -0.026 * H), [0.036 * H, 0.006 * H, 0.022 * H], { seg: R.r >= 2 ? 8 : 5, rings: R.r >= 2 ? 4 : 3, axes: [X, Y, Z], cav: 0.1 });
    const e = madd(madd(c, X, 0.012 * H), Y, -0.003 * H);
    blob(g, Fi, e, [0.024 * H, 0.009 * H, 0.032 * H], { seg: R.r >= 2 ? 10 : 6, rings: R.r >= 2 ? 4 : 3, axes: [X, Y, Z], cav: 0.1 });
    if (o.fringe !== false && R.r >= 2) {
      const lob = { n: R.r >= 3 ? 12 : 8, a: 0.13 };
      tube(g, Fi, [madd(e, X, 0.004 * H), add(madd(e, X, 0.008 * H), [0, -0.04 * H, 0])], [[0, 0.022 * H, 0.031 * H, 0, null, lob], [1, 0.024 * H, 0.033 * H, 0, null, lob]], { seg: R.r >= 3 ? 24 : 16, ref: Z, endCap: true, capRings: 1, cav: (u, an) => 0.25 + 0.2 * Math.max(0, Math.cos(lob.n * an)) });
    }
  }
}

/**
 * The ribbon of an order: a broad band over shoulder `over` ('R' | 'L') across the chest to the other hip.
 */
export function orderSash(g, Fi, S, R, o = {}) {
  const s = o.over === 'L' ? 1 : -1;
  const off = o.off === undefined ? 0.013 : o.off;
  // (on a bust it ends at the cut of the chest: `bust: true`)
  const path = o.bust
    ? [[s * 2.5, 0.77], [s * 1.75, 0.836], [s * 0.75, 0.8], [s * 0.2, 0.735], [-s * 0.42, 0.678], [-s * 0.72, 0.655]]
    : [[s * 2.5, 0.77], [s * 1.75, 0.836], [s * 0.75, 0.8], [s * 0.2, 0.735], [-s * 0.45, 0.66], [-s * 1.1, 0.6], [-s * 1.75, 0.585], [-s * 2.45, 0.62], [-s * 3.0, 0.7]];
  band(g, Fi, S, R, path, { w: o.w || 0.034, t: 0.004, off, n: o.bust ? 12 : 20 });
}

/** The star of an order on the chest at (`x`, `y`) (figure heights from the middle; default the left breast). */
export function orderStar(g, Fi, S, R, o = {}) {
  const H = S.H;
  if (R.r < 2) return;
  const x = o.x === undefined ? 0.045 : o.x, y = o.y === undefined ? 0.725 : o.y;
  const a = Math.atan2(x, 0.06);
  const p = onTorso(S, a, y, (o.off === undefined ? 0.012 : o.off));
  const q = onTorso(S, a, y, (o.off === undefined ? 0.012 : o.off) + 0.006);
  const r = (o.r || 0.019) * H;
  const lob = { n: 8, a: 0.3 };
  tube(g, Fi, [p, q], [[0, r, r, 0, null, lob], [0.6, r * 0.8, r * 0.8, 0, null, lob], [1, r * 0.35, r * 0.35]], { seg: 16, ref: [0, 1, 0], endCap: true, capRings: 1, cav: (u, an) => 0.3 * Math.max(0, -Math.cos(8 * an)) });
}

/** A standing collar round the neck, open in front (a uniform, a cassock). */
export function standCollar(g, Fi, S, R, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const n = R.r >= 3 ? 16 : R.r === 2 ? 11 : 6;
  const gap = o.gap === undefined ? 0.2 : o.gap;
  const rr = (S.fem ? 0.036 : 0.041) * (1 + ((S.limb || 1) - 1) * 0.6);
  const pts = [];
  for (let j = 0; j <= n; j++) {
    const a = gap + ((TAU - 2 * gap) * j) / n;
    pts.push(S.spine([S.pivot[0] + rr * H * Math.sin(a), (0.856 - 0.008 * Math.max(0, Math.cos(a))) * H, (rr * Math.cos(a) - 0.004) * H]));
  }
  tube(g, Fi, pts, pts.map((_, i) => [i, H * 0.005, H * (o.h || 0.017)]), { seg: 4, ref: [0, 1, 0], startCap: true, endCap: true, capRings: 1, cav: () => 0.1 });
}

/**
 * A lace jabot: a knot at the throat and two flat ruffled falls over the chest, the upper one shorter.
 */
export function jabot(g, Fi, S, R, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const off = o.off === undefined ? 0.014 : o.off;
  const falls = R.r >= 2 ? [[0.822, 0.725, 0.03, 0], [0.826, 0.768, 0.024, 0.006]] : [[0.822, 0.74, 0.028, 0]];
  for (const [y0, y1, w, lift] of falls) {
    const n = R.r >= 3 ? 5 : 3;
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push(onTorso(S, 0, mix(y0, y1, i / n), off + lift + 0.004 * Math.sin((Math.PI * i) / n)));
    const lob = R.r >= 2 ? { n: 4, a: 0.16 } : null;
    tube(g, Fi, pts, pts.map((_, i) => [i, H * w * (0.35 + 0.65 * Math.sqrt(i / n)), H * 0.005, 0, null, i ? lob : null]), {
      seg: R.r >= 3 ? 16 : R.r === 2 ? 10 : 5,
      refAt: () => S.spine([S.pivot[0], 0, 1]).map((v, i) => v - S.spine([S.pivot[0], 0, 0])[i]),
      startCap: 'pole',
      endCap: true,
      capRings: 1,
      cav: (u, an) => 0.12 + 0.3 * Math.max(0, -Math.cos(4 * an)) + (u > n - 0.5 ? 0.15 : 0),
    });
  }
  blob(g, Fi, onTorso(S, 0, 0.826, off + 0.008), [H * 0.017, H * 0.011, H * 0.01], { seg: 8, rings: 4, cav: 0.15 });
}

/**
 * The collar and the lapels of a 19th-century coat: a turned-down collar round the back of the neck running
 * into two lapels that close in a V over the waistcoat, a cravat tied at the throat.
 */
export function lapels(g, Fi, S, R, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const off = o.off === undefined ? 0.017 : o.off;
  const to = o.to === undefined ? 0.645 : o.to;
  // the collar: up the back of the neck and down both sides to the notch
  band(g, Fi, S, R, [[0.62, 0.8], [0.95, 0.838], [1.9, 0.852], [Math.PI, 0.854], [TAU - 1.9, 0.852], [TAU - 0.95, 0.838], [TAU - 0.62, 0.8]], { w: 0.036, t: 0.007, off: off - 0.004, n: 16 });
  for (const sx of [-1, 1]) {
    // the lapel: broadest at the notch, running out at the top button
    const path = [[sx * 0.6, 0.806], [sx * 0.5, 0.775], [sx * 0.36, 0.735], [sx * 0.22, 0.69], [sx * 0.09, to]];
    const n = R.r >= 3 ? 8 : R.r === 2 ? 5 : 3;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * (path.length - 1);
      const k = Math.min(path.length - 2, Math.floor(u)), f = u - k;
      pts.push(onTorso(S, mix(path[k][0], path[k + 1][0], f), mix(path[k][1], path[k + 1][1], f), off));
    }
    tube(g, Fi, pts, pts.map((_, i) => [i, H * mix(0.024, 0.007, Math.pow(i / n, 1.3)), H * 0.006]), {
      seg: R.r >= 2 ? 6 : 4,
      refAt: (u) => {
        const q = pts[Math.round(clamp(u, 0, n))];
        return norm([q[0] - S.pivot[0], 0, q[2]], [0, 0, 1]);
      },
      startCap: true,
      endCap: true,
      capRings: 1,
      cav: () => 0.14,
    });
  }
  if (o.cravat !== false) {
    // the cravat: a soft band round the neck and its knot
    blob(g, Fi, onTorso(S, 0, 0.812, 0.012), [H * 0.024, H * 0.016, H * 0.012], { seg: 8, rings: 4, cav: 0.2 });
    if (R.r >= 2) blob(g, Fi, onTorso(S, 0, 0.782, 0.012), [H * 0.013, H * 0.02, H * 0.008], { seg: 6, rings: 3, cav: 0.25 });
  }
}

/**
 * Cuffs: a wide turned-back cuff on each forearm from `from` to `to` along it (0 = the elbow, 1 = the wrist),
 * `r` its radius in figure heights (the dress of the 18th century: 0.04; a uniform: 0.031), `buttons` on it.
 */
export function cuffs(g, Fi, S, R, o = {}) {
  const H = S.H;
  if (R.r < 1) return;
  const from = o.from === undefined ? 0.5 : o.from, to = o.to === undefined ? 0.93 : o.to;
  const r = (o.r || 0.04) * H * (S.fem ? 0.9 : 1);
  for (const s of [-1, 1]) {
    const A = S.arms[s];
    const a = lerp3(A.el, A.wr, from), b = lerp3(A.el, A.wr, to);
    const ref = norm(cross(cross(A.fo, [0, 1, 0]), A.fo), [0, 0, 1]);
    tube(g, Fi, [a, b], [[0, r * 0.84, r * 0.8], [0.12, r, r * 0.95], [1, r * 0.92, r * 0.86], [1, r * 0.6, r * 0.55]], { seg: R.r >= 3 ? 10 : R.r === 2 ? 8 : 5, ref, startCap: 'pole', endCap: 'pole', cav: (u) => (u >= 1 ? 0.6 : 0.1) });
    if (o.buttons !== false && R.r >= 2) {
      const side = norm(cross(A.fo, ref), [s, 0, 0]);
      for (let i = 0; i < 3; i++) {
        const c = madd(lerp3(a, b, 0.25 + 0.25 * i), side, s * r * 0.97);
        blob(g, Fi, c, [H * 0.005, H * 0.005, H * 0.005], { seg: 5, rings: 3 });
      }
    }
  }
}

/** The turned-down cuffs of riding boots under each knee (the boot itself is the leg drawn with `boot`). */
export function bootCuffs(g, Fi, S, R) {
  const H = S.H;
  if (R.r < 2) return;
  for (const s of [-1, 1]) {
    const l = S.legs[s];
    const a = lerp3(l.knee, l.ankle, 0.1), b = lerp3(l.knee, l.ankle, 0.22);
    tube(g, Fi, [a, b], [[0, 0.044 * H, 0.046 * H], [0.25, 0.046 * H, 0.048 * H], [1, 0.043 * H, 0.045 * H]], { seg: R.r >= 3 ? 12 : 8, ref: [0, 0, 1], cav: () => 0.15 });
  }
}
