/**
 * The figure of the two levels one looks in the face: a person in clothes (render.js levels 0 and 1; model.js keeps the levels beyond, the boats' crews
 * and the pieces a person puts on or carries, which are the same here).
 *
 * - the head and the hair are lists of triangles over the table of shapes.js: `aMorph.x` is the column of the corner, `aMorph.y` 1 the head, 2 the hair;
 *   a corner of the head keeps the place on the master head in `position`: the paint of the face is written there;
 * - the clothes are few long pieces, each drawn once round the body: the trunk, a sleeve from the armhole to the cuff, a trouser leg from the hip to the
 *   shoe. Corners near a joint follow two bones (`aExt.x`: the share of the bone above, negative of the bone below), so elbows, knees and shoulders bend
 *   as cloth does and no ball shows;
 * - `aExt.y` is how far the cloth stands off the skin: a bare arm or leg, tights and narrow trousers lose it (render.js);
 * - `aExt.zw` is the place on the sheet of folds (cloth.js), a tile per garment;
 * - the big folds, a finger deep, are in the net itself (`crease`): the bunching inside an elbow, behind a knee and over a shoe, the roll over the waist.
 *   They count as slack, so they go where the cloth lies close and where there is none: a bare arm is smooth.
 *
 * Close: about 9 300 triangles with every optional piece, 6 000 to 7 200 on one person; middle: about 1 700, 900 to 1 200.
 */
import { BONE, REGION, FEAT, SKEL, Builder, hats, accessories, torsoAt } from './model.js';
import { hairline, headNet, hairIndex, hairStrand, onSkull, shapeTable, CAP, CURTAIN, HAIR_CORNERS, HAIR_ROW, SIZE_COL, TABLE_W } from './shapes.js';
import { TILE } from './cloth.js';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const gs = (t) => Math.exp(-t * t);

class Cloth extends Builder {
  constructor() {
    super();
    this.ext = [];
  }

  vert(p, n, a, mf, mh, e) {
    this.ext.push(e ? e[0] : 0, e ? e[1] : 0, e ? e[2] : 0, e ? e[3] : 0);
    return super.vert(p, n, a, mf, mh);
  }

  finish() {
    return { ...super.finish(), ext: new Float32Array(this.ext) };
  }

  /**
   * A piece round the body: `rows` of `cols` + 1 corners (the first and the last at one place, so the sheet of folds has a seam), `at(row, u, female,
   * heavy)` the place of a corner. A row: `{ bone, region?, ao?, blend?, slack?, v }`, `v` its height on the garment's tile.
   */
  round(o) {
    this.begin();
    const base = this.count;
    const { cols, rows, at } = o;
    const n = cols + 1;
    // (a row of the lower bone is written in that bone's frame, `down` below the upper one: the faces are made in one frame)
    const lift = (k, by) => { for (let j = 0; j < n; j++) this.pos[(base + k * n + j) * 3 + 1] += by * (rows[k].down || 0); };
    rows.forEach((r, k) => {
      const ring = Array.from({ length: n }, (_, j) => at(k, j / cols, 0, 0));
      ring.forEach((p, j) => {
        const u = j / cols, f = at(k, u, 1, 0), h = at(k, u, 0, 1);
        this.vert(p, [0, 1, 0], [r.bone, r.region ?? o.region, o.mask || 0, (r.ao ?? 1) * (o.shade ? o.shade(k, u) : 1)], [f[0] - p[0], f[1] - p[1], f[2] - p[2]], [h[0] - p[0], h[1] - p[1], h[2] - p[2]], [r.blend || 0, (typeof r.slack === 'function' ? r.slack(u) : r.slack) || 0, u, o.tile[0] + (o.tile[1] - o.tile[0]) * r.v]);
      });
      lift(k, -1);
    });
    // one way round for the whole piece: the way that turns the first full band outwards
    const P = this.pos, at3 = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    const m = o.outward || 1, [a, b, c] = [at3(base + m * n), at3(base + m * n + 1), at3(base + (m + 1) * n)];
    let cx = 0, cz = 0;
    for (let j = 0; j < cols; j++) { const p = at3(base + m * n + j); cx += p[0] / cols; cz += p[2] / cols; }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const out = (uy * vz - uz * vy) * (a[0] - cx) + (ux * vy - uy * vx) * (a[2] - cz) > 0;
    for (let k = 0; k < rows.length - 1; k++) {
      if (rows[k].skip) continue;
      for (let j = 0; j < cols; j++) {
        const q = base + k * n + j, w = q + n;
        if (out) this.idx.push(q, q + 1, w + 1, q, w + 1, w);
        else this.idx.push(q, w + 1, q + 1, q, w, w + 1);
      }
    }
    this.smooth();
    this.seam(base);
    rows.forEach((_, k) => lift(k, 1));
  }

  /** One normal where corners share a place in the piece: its first and last column, the two rows where the colour changes. */
  seam(from) {
    const groups = new Map(), P = this.pos, N = this.nrm;
    for (let v = from; v < this.count; v++) {
      const k = [0, 1, 2].map((c) => Math.round(P[v * 3 + c] * 2e4)).join();
      if (groups.has(k)) groups.get(k).push(v);
      else groups.set(k, [v]);
    }
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      const s = [0, 1, 2].map((c) => g.reduce((t, v) => t + N[v * 3 + c], 0)), l = Math.hypot(...s);
      if (l > 1e-9) for (const v of g) for (let c = 0; c < 3; c++) N[v * 3 + c] = s[c] / l;
    }
  }
}

/** One row in from two: the numbers of a table of `[y, ...]` rows (falling or rising in y) at a height between them. */
function between(rows, y) {
  const up = rows[rows.length - 1][0] > rows[0][0] ? 1 : -1;
  let k = 0;
  while (k < rows.length - 2 && (rows[k + 1][0] - y) * up < 0) k++;
  const a = rows[k], b = rows[k + 1], t = clamp((y - a[0]) / (b[0] - a[0]));
  return a.map((v, i) => v + (b[i] - v) * t);
}

/** Folds of the net, metres outwards at the angle `a` round a piece and the height `y` on it. */
const crease = {
  // the shirt or jacket falls over the waist in a soft roll, hangs from the chest in broad drapes and waves at its hem
  trunk: (a, y) => 0.0035 * gs((y - 0.07 - 0.016 * Math.cos(3 * a + 1)) / 0.045) * (0.5 + 0.5 * Math.cos(2 * a + 0.8)) - 0.0018 * gs((y - 0.006 - 0.012 * Math.cos(2 * a + 2)) / 0.032) + 0.0035 * Math.cos(5 * a + 9 * y + 0.7) * ramp(0.3, 0.12, y) * ramp(-0.03, 0.03, y) + (0.0045 * Math.cos(4 * a + 0.9) + 0.003 * Math.cos(7 * a + 2)) * ramp(-0.02, -0.12, y),
  // y down the arm from the shoulder, the elbow at -0.3; the front (inside the elbow) at a = 270 degrees
  sleeve: (a, y) => {
    const inn = clamp(0.35 - 0.75 * Math.sin(a));
    return 0.0065 * gs((y + 0.3) / 0.06) * Math.cos((TAU * (y + 0.3)) / 0.066 + 1.1 * Math.cos(a)) * inn + 0.003 * Math.cos((TAU * y) / 0.115 + a + 1) * ramp(-0.1, -0.17, y) * ramp(-0.3, -0.22, y) + 0.0036 * Math.cos((TAU * y) / 0.07 + 2 * a) * ramp(-0.36, -0.45, y);
  },
  // y down the leg from the hip joint, the knee at -0.415, the back at a = 90 degrees
  leg: (a, y) => {
    const back = clamp(0.3 + 0.8 * Math.sin(a));
    return 0.006 * gs((y + 0.415) / 0.055) * Math.cos((TAU * (y + 0.415)) / 0.062 + 0.9 * Math.cos(a)) * back + 0.004 * gs((y + 0.45) / 0.05) * clamp(-Math.sin(a)) + 0.0028 * Math.cos(3 * a + 14 * y) * ramp(-0.12, -0.22, y) * ramp(-0.68, -0.5, y) + 0.0068 * Math.cos((TAU * (y + 0.82)) / 0.066 + 1.3 * Math.sin(a + 0.5)) * ramp(-0.65, -0.74, y);
  },
};

/** The neck the clothes lie round: `[y, half-width, half-depth, middle]`; the last rows lie inside the neck of every head (shapes.js), so skin meets skin. */
const NECK = [[0.418, 0.1, 0.073, 0.012], [0.43, 0.08, 0.068, 0.0115], [0.444, 0.064, 0.061, 0.012], [0.46, 0.0545, 0.054, 0.015], [0.476, 0.046, 0.046, 0.018]];

/** Trunk: rounder than a box, flatter than a barrel; the breast, the shoulder blades and the belly on it. u 0 the middle of the back, 0.5 the front. */
function trunk(b, lod) {
  const ys = lod === 0 ? [-0.12, -0.09, -0.05, -0.01, 0.03, 0.062, 0.095, 0.135, 0.18, 0.225, 0.268, 0.306, 0.34, 0.366, 0.386, 0.402, 0.418, 0.43, 0.444, 0.46, 0.476] : [-0.12, 0.03, 0.13, 0.225, 0.34, 0.394, 0.43, 0.47];
  const cols = lod === 0 ? 24 : 10;
  const at = (k, u, fem, heavy) => {
    const y = ys[k], a = u * TAU, nk = y > 0.418 ? between(NECK, y) : null;
    let [rx, rz, cz, f, h] = torsoAt(clamp(y, -0.075, 0.418));
    if (nk) [, rx, rz, cz] = nk;
    const g = nk ? ramp(0.476, 0.418, y) : 1, e = 2 / (2 + 0.22 * ramp(0.4, 0.3, y)), hem = ramp(-0.06, -0.12, y);
    const s = Math.sin(a), c = Math.cos(a); // c 1 the back, -1 the front
    const d0 = lod === 0 ? crease.trunk(a, y) : 0;
    const w = rx + (f[0] * fem + h[0] * heavy) * g + 0.006 * hem + d0, d = rz + (f[1] * fem + h[1] * heavy) * g + 0.004 * hem + d0;
    let x = -Math.sign(s) * Math.abs(s) ** e * w;
    let z = cz + (f[2] * fem + h[2] * heavy) * g + Math.sign(c) * Math.abs(c) ** e * d;
    if (c < 0) {
      // the breast; a man's chest is a broad shallow plate; cloth bridges the hollow between and falls from the points
      const t = gs((Math.abs(x) - 0.07) / 0.05) * gs((y - 0.205) / 0.062) * ramp(0, 0.5, -c);
      z -= t * (0.004 + 0.026 * fem + 0.012 * heavy);
      x += Math.sign(x) * t * 0.004 * fem;
      z += 0.004 * gs(x / 0.02) * gs((y - 0.21) / 0.05) * fem - 0.009 * fem * gs((y - 0.115) / 0.05) * ramp(0, 0.6, -c);
    } else {
      z += 0.007 * gs((Math.abs(x) - 0.075) / 0.045) * gs((y - 0.29) / 0.07) - 0.005 * gs(x / 0.022) * ramp(0.05, 0.15, y) * ramp(0.4, 0.3, y);
    }
    // the hollow of the shoulder line beside the neck
    // (and the neck of a garment: higher at the nape, dipping at the throat)
    return [x, y + (y > 0.38 ? Math.abs(c) ** 0.5 * (c > 0 ? 0.006 + 0.012 * ramp(0.4, 0.43, y) : -0.0036 - 0.006 * ramp(0.4, 0.43, y)) : 0), z];
  };
  b.round({
    region: REGION.TOP, cols, at, tile: TILE.trunk,
    rows: ys.map((y) => ({ bone: BONE.TORSO, v: clamp((0.44 - y) / 0.62), ao: y < -0.1 ? 0.88 : 1, slack: ramp(0.36, 0.43, y) })),
    shade: (k, u) => 1 - 0.3 * gs((Math.abs(Math.abs(u - 0.5) - 0.25)) / 0.075) * ramp(0.02, 0.2, ys[k]) * ramp(0.37, 0.33, ys[k]), // under the arm
  });
}

/** The collar: turned up, or folded down over itself for shirts and coats (`aExt.yzw` is the way of its lower edge to there, render.js). */
function collar(b, lod) {
  const cols = lod === 0 ? 20 : 7, gap = 0.74;
  const rows = [
    { y: 0.402, rx: 0.099, rz: 0.086, cz: 0.014, ao: 0.95, fold: 1 },
    { y: 0.43, rx: 0.087, rz: 0.078, cz: 0.015, ao: 1, fold: 0.62 },
    { y: 0.456, rx: 0.077, rz: 0.072, cz: 0.018, ao: 1, fold: 0.3 },
    { y: 0.474, rx: 0.0705, rz: 0.067, cz: 0.02, ao: 1, fold: 0.1 },
    { y: 0.472, rx: 0.067, rz: 0.0635, cz: 0.02, ao: 0.8, fold: 0.1, in: true },
    { y: 0.42, rx: 0.065, rz: 0.06, cz: 0.014, ao: 0.6, fold: 0, in: true },
  ].filter((_, i) => lod === 0 || (i !== 1 && i !== 2));
  b.begin();
  const base = b.count, n = cols + 1;
  for (const r of rows) for (let j = 0; j < n; j++) {
    const a = gap / 2 + ((TAU - gap) * j) / cols, s = Math.sin(a), c = -Math.cos(a), high = ramp(0.42, 0.474, r.y);
    // the ends are rounded off and lean apart; the nape stands higher than the throat
    const end = clamp(1 - (Math.min(a, TAU - a) - gap / 2) / 0.62), y = r.y - high * (0.03 * end * end - 0.006 * Math.max(0, c));
    const p = [(r.rx + 0.006 * end * high) * s, y, r.cz + r.rz * c - 0.004 * end * high], q = r.in ? -1 : 1;
    const corner = Math.max(0, 1 - Math.min(a, TAU - a) / 1.15);
    // folded: the edge comes down outside, its points reach forward and down
    const fd = r.fold, d = [s * (0.012 * fd + 0.012 * corner * fd), r.y > 0.45 ? -0.018 * (1 - fd) - 0.02 * fd : -0.004 * fd - 0.036 * corner * fd, c * (0.01 * fd) - 0.012 * corner * fd];
    b.vert(p, [q * s, r.y > 0.45 && !r.in ? 0.6 : 0, q * c], [BONE.TORSO, REGION.TOP, FEAT.COLLAR, r.ao], [-0.008 * s, 0, -0.004 * c], [0.014 * s, 0, 0.011 * c], [0, ...d]);
  }
  for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < cols; j++) b.quad(base + k * n + j, base + k * n + j + 1, base + (k + 1) * n + j + 1, base + (k + 1) * n + j);
  b.smooth();
}

/** The hips under the coat or the jacket: what the two trouser legs hang from. */
function hips(b, lod) {
  // (between the legs it is a narrow bridge that lets the trouser legs meet; under the hem of a shirt it is slimmer than the shirt)
  const R = [[-0.112, 0.026, 0.022, 0, [0, 0, 0], [0.008, 0.008, 0], REGION.THIGH, 0.5], [-0.078, 0.07, 0.034, 0.006, [0.012, 0.003, 0.004], [0.022, 0.012, 0], REGION.THIGH, 0.7], [-0.03, 0.14, 0.071, 0.008, [0.022, 0.006, 0.006], [0.034, 0.024, -0.004], REGION.HIPS, 0.9], [0.02, 0.167, 0.107, 0.009, [0.022, 0.005, 0.005], [0.041, 0.04, -0.013], REGION.HIPS, 1], [0.065, 0.152, 0.099, 0.005, [0.012, 0, 0], [0.041, 0.042, -0.027], REGION.HIPS, 1], [0.105, 0.138, 0.09, 0.001, [-0.02, 0, 0], [0.04, 0.04, -0.03], REGION.HIPS, 0.95]].filter((_, i) => lod === 0 || i % 2 === 1 || i === 2);
  const at = (k, u, fem, heavy) => {
    const [y, rx, rz, cz, f, h] = R[k], a = u * TAU, s = Math.sin(a), c = Math.cos(a), e = 0.88;
    return [-Math.sign(s) * Math.abs(s) ** e * (rx + f[0] * fem + h[0] * heavy), y, cz + f[2] * fem + h[2] * heavy + Math.sign(c) * Math.abs(c) ** e * (rz + f[1] * fem + h[1] * heavy)];
  };
  b.round({ region: REGION.HIPS, cols: lod === 0 ? 14 : 8, at, tile: TILE.leg, rows: R.map((r) => ({ bone: BONE.PELVIS, region: r[6], ao: r[7], v: clamp(0.13 - r[0]) * 0.4 })) });
}

/** The tail of a coat, a skirt or a dress: hangs in soft vertical folds, the deeper the lower. */
function skirt(b, lod) {
  const ys = lod === 0 ? [0.08, -0.02, -0.12, -0.21, -0.31, -0.4, -0.392] : [0.08, -0.02, -0.2, -0.4];
  const R = [[0.08, 0.166, 0.111, 0.006, [0.016, 0.002, 0], [0.045, 0.05, -0.03]], [-0.02, 0.181, 0.124, 0.01, [0.022, 0.006, 0.004], [0.045, 0.045, -0.01]], [-0.12, 0.187, 0.132, 0.01, [0.021, 0.006, 0.002], [0.042, 0.042, -0.004]], [-0.4, 0.204, 0.15, 0.006, [0.012, 0.004, 0], [0.035, 0.035, 0]]];
  const mix = (y) => { let k = 0; while (k < 2 && R[k + 1][0] > y) k++; const A = R[k], B = R[k + 1], t = clamp((A[0] - y) / (A[0] - B[0])), l = (p, q) => p + (q - p) * t; return [l(A[1], B[1]), l(A[2], B[2]), l(A[3], B[3]), A[4].map((v, i) => l(v, B[4][i])), A[5].map((v, i) => l(v, B[5][i]))]; };
  const at = (k, u, fem, heavy) => {
    const y = Math.max(ys[k], -0.4), a = u * TAU, s = Math.sin(a), c = Math.cos(a), [rx, rz, cz, f, h] = mix(y), e = 0.93, low = ramp(0, -0.4, y), inn = k > 0 && ys[k] > ys[k - 1] ? 0.02 : 0;
    const wv = 1 + (0.045 * Math.cos(a * 5 + 0.6) + 0.025 * Math.cos(a * 7 + 2)) * low;
    return [-Math.sign(s) * Math.abs(s) ** e * (rx + f[0] * fem + h[0] * heavy - inn) * wv, ys[k], cz + f[2] * fem + h[2] * heavy + Math.sign(c) * Math.abs(c) ** e * (rz + f[1] * fem + h[1] * heavy - inn) * wv];
  };
  b.round({ region: REGION.SKIRT, mask: FEAT.SKIRT, cols: lod === 0 ? 20 : 10, at, tile: TILE.skirt, rows: ys.map((y, k) => ({ bone: BONE.SKIRT, v: clamp((0.08 - y) / 0.48), ao: k > 0 && y > ys[k - 1] ? 0.5 : 1 })) });
}

/** One sleeve with the arm in it: a set-in sleeve head over the shoulder, a bend at the elbow, a cuff. */
function sleeve(b, lod, side) {
  const U = side < 0 ? BONE.UARM_L : BONE.UARM_R, F = side < 0 ? BONE.FARM_L : BONE.FARM_R, uf = SKEL.uarm;
  // the armhole: height, centre x (outwards), z, half-width, depth, how far the ring leans (90 the armhole, 0 across the arm), share of the trunk
  // (the head of the sleeve goes on where the shoulder of the trunk ends, in one line)
  const HOLE = [[-0.0555, -0.029, 0.004, 0.0655, 0.064, 85, 0.96], [-0.0545, -0.016, 0.003, 0.065, 0.0635, 62, 0.66], [-0.0675, -0.006, 0.002, 0.0605, 0.06, 41, 0.22], [-0.0925, -0.0008, 0, 0.0534, 0.0565, 20, 0.03]];
  // down the arm: height, half-width and depth of the sleeve, those of the bare arm in it
  const DOWN = [[-0.102, 0.051, 0.057, 0.0425, 0.049], [-0.15, 0.048, 0.053, 0.0405, 0.0455], [-0.215, 0.0455, 0.05, 0.038, 0.0415], [-0.262, 0.0445, 0.0485, 0.0365, 0.039], [-0.3, 0.045, 0.049, 0.036, 0.0385], [-0.345, 0.0448, 0.0485, 0.0385, 0.04], [-0.4, 0.0425, 0.046, 0.0365, 0.0365], [-0.47, 0.0385, 0.042, 0.0305, 0.03], [-0.533, 0.036, 0.039, 0.0245, 0.0285]];
  const ys = lod === 0 ? [-0.128, -0.15, -0.15, -0.18, -0.208, -0.232, -0.253, -0.272, -0.291, -0.31, -0.33, -0.353, -0.385, -0.418, -0.447, -0.473, -0.497, -0.518, -0.533, -0.527] : [-0.15, -0.15, -0.3, -0.4, -0.533];
  const rows = [...HOLE.filter((_, i) => lod === 0 || i === 0 || i === 2).map((h, i) => (lod && !i ? h.map((q, j) => (j === 3 ? q * 0.87 : q)) : h)).map((h) => ({ y: h[0], hole: h, bone: U, region: REGION.UARM, blend: h[6] }))];
  ys.forEach((y, k) => {
    const lower = y < -0.28, lip = lod === 0 && k === ys.length - 1;
    // (a share of the upper bone on the forearm's side, of the lower one, negative, on the arm's)
    rows.push({ y, bone: lower ? F : U, region: ys.indexOf(y) < k || y < -0.15 ? REGION.FARM : REGION.UARM, blend: lower ? 0.5 * ramp(-0.375, -0.285, y) : -0.42 * ramp(-0.21, -0.285, y), lip });
  });
  const cols = lod === 0 ? 12 : 6;
  const shape = (r, u) => {
    const a = u * TAU, fold = lod === 0 && !r.hole && !r.lip ? crease.sleeve(a, r.y) : 0;
    if (r.hole) return { w: r.hole[3], d: r.hole[4], fold, slack: r.hole[6] > 0.4 ? 0.002 : 0.007 };
    const q = between(DOWN, r.y), t = r.lip ? 0.007 : 0;
    return { w: q[1] - t, d: q[2] - t, fold, slack: ((q[1] - q[3]) * Math.abs(Math.cos(a)) + (q[2] - q[4]) * Math.abs(Math.sin(a))) / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) - t };
  };
  const at = (k, u, fem, heavy) => {
    const r = rows[k], a = u * TAU, t = r.hole ? (r.hole[5] * Math.PI) / 180 : 0, q = shape(r, u);
    const thin = r.bone === U ? 0.006 : 0.004, w = q.w + q.fold - thin * fem + (r.bone === U ? 0.013 : 0.007) * heavy, d = q.d + q.fold - thin * fem + (r.bone === U ? 0.012 : 0.007) * heavy;
    const o = Math.cos(a) * w, z = Math.sin(a) * d; // u 0 the outside, 0.25 the back
    return [side * ((r.hole ? r.hole[1] : 0) + o * Math.cos(t)), (r.bone === F ? r.y + uf : r.y) + o * Math.sin(t), (r.hole ? r.hole[2] : 0.002 * gs((r.y + 0.3) / 0.05)) + z];
  };
  const twin = rows.findIndex((r, k) => k > 0 && r.region === REGION.FARM && rows[k - 1].region === REGION.UARM);
  b.round({
    region: REGION.FARM, cols, at, tile: TILE.sleeve,
    rows: rows.map((r, k) => ({ bone: r.bone, down: r.bone === F ? uf : 0, region: r.region, blend: r.blend, slack: (u) => { const q = shape(r, u); return q.slack + q.fold; }, ao: r.lip ? 0.55 : 1, v: clamp((k < 3 && lod === 0 ? 0.02 + k * 0.03 : -r.y) / 0.54), skip: lod === 0 && k === twin - 1 })),
    shade: (k, u) => 1 - 0.36 * gs((Math.abs(u - 0.5)) / 0.15) * ramp(-0.42, -0.08, rows[k].y), // against the ribs
  });
}

/** A trouser leg from the hip to the shoe. */
function leg(b, lod, side) {
  const T = side < 0 ? BONE.THIGH_L : BONE.THIGH_R, N = side < 0 ? BONE.SHIN_L : BONE.SHIN_R, L = SKEL.thigh;
  // y down from the hip joint, half-width, depth in front, depth behind, centre x (outwards), z, slack, female, heavy
  const G = [
    [0.062, 0.075, 0.081, 0.09, 0.003, 0.008, 0, 0.008, 0.018],
    [-0.035, 0.087, 0.094, 0.109, 0.003, 0.006, 0.005, 0.01, 0.022],
    [-0.11, 0.085, 0.091, 0.1, 0.004, 0.001, 0.01, 0.007, 0.019],
    [-0.21, 0.075, 0.083, 0.08, 0.005, -0.002, 0.011, 0.004, 0.015],
    [-0.3, 0.068, 0.076, 0.072, 0.003, -0.003, 0.011, 0.002, 0.012],
    [-0.375, 0.0635, 0.072, 0.068, 0.001, -0.003, 0.011, 0, 0.009],
    [-0.42, 0.062, 0.071, 0.067, 0, -0.002, 0.011, 0, 0.007],
    [-0.475, 0.06, 0.066, 0.068, 0, 0.002, 0.01, -0.001, 0.007],
    [-0.56, 0.059, 0.062, 0.07, 0, 0.005, 0.009, -0.002, 0.007],
    [-0.67, 0.056, 0.06, 0.064, 0, 0.003, 0.016, -0.002, 0.004],
    [-0.76, 0.055, 0.061, 0.06, 0, -0.002, 0.021, -0.001, 0.002],
    [-0.818, 0.057, 0.069, 0.058, 0, -0.006, 0.024, 0, 0.002],
  ];
  const ys = lod === 0 ? [0.062, 0.005, -0.05, -0.11, -0.165, -0.225, -0.3, -0.3, -0.345, -0.375, -0.402, -0.43, -0.458, -0.49, -0.54, -0.6, -0.655, -0.69, -0.718, -0.744, -0.77, -0.796, -0.822, -0.806] : [0.062, -0.11, -0.3, -0.3, -0.42, -0.56, -0.818];
  const rows = ys.map((y, k) => {
    const shin = y < -0.415, lip = lod === 0 && k === ys.length - 1;
    const up = y > -0.2 ? 0.9 * ramp(-0.16, 0.05, y) ** 1.2 : -0.45 * ramp(-0.33, -0.415, y);
    return { y, shin, lip, region: ys.indexOf(y) < k || y < -0.3 ? REGION.SHIN : REGION.THIGH, blend: shin ? 0.52 * ramp(-0.51, -0.42, y) : up };
  });
  const shape = (r, u) => { const q = between(G, clamp(r.y, -0.818, 0.062)), t = r.lip ? 0.016 : 0; return { q, t, fold: lod === 0 && !r.lip ? crease.leg(u * TAU, r.y) : 0 }; };
  const at = (k, u, fem, heavy) => {
    const r = rows[k], a = u * TAU, x = Math.cos(a), z = Math.sin(a), { q, t, fold } = shape(r, u), m = q[7] * fem + q[8] * heavy + fold - t;
    return [side * (q[4] + x * (q[1] + m)), r.shin ? r.y + L : r.y, q[5] + z * ((z < 0 ? q[2] : q[3]) + m)];
  };
  const twin = rows.findIndex((r, k) => k > 0 && r.region === REGION.SHIN && rows[k - 1].region === REGION.THIGH);
  b.round({
    region: REGION.THIGH, cols: lod === 0 ? 14 : 7, at, tile: TILE.leg,
    rows: rows.map((r, k) => ({ bone: r.shin ? N : T, down: r.shin ? L : 0, region: r.region, blend: r.blend, slack: (u) => { const { q, t, fold } = shape(r, u); return q[6] + fold - t * 1.5; }, ao: r.lip ? 0.45 : k === 0 ? 0.85 : 1, v: 0.1 + 0.9 * clamp((0.045 - r.y) / 0.87), skip: lod === 0 && k === twin - 1 })),
    shade: (k, u) => 1 - 0.36 * gs((Math.abs(u - 0.5)) / 0.14) * ramp(-0.45, 0, rows[k].y), // between the legs
  });
}

/** The ankle in the shoe: seen under a skirt, over trainers, when a sitter's trousers ride up. */
function ankle(b, side) {
  const y = SKEL.thigh, at = (v, rx, rz, cz) => ({ y: v + y, rx, rz, cz });
  b.loft({ bone: side < 0 ? BONE.SHIN_L : BONE.SHIN_R, region: REGION.SHIN, segs: 8, rings: [at(-0.853, 0.031, 0.04, 0), at(-0.815, 0.0295, 0.036, -0.002), at(-0.775, 0.031, 0.037, -0.002)] });
}

/** A shoe on its sole: the sole stands out all round, the vamp rises to the tongue, the heel is firm. The toes bend with the step (render.js). */
function shoe(b, lod, side) {
  const bone = side < 0 ? BONE.FOOT_L : BONE.FOOT_R, G = -SKEL.ankle;
  // z, half-width, underside, top of the sole, top of the shoe, lean of the outline inwards at the toe
  let S = [
    [0.072, 0.024, 0.004, 0.026, 0.052, 0],
    [0.056, 0.036, 0, 0.027, 0.078, 0],
    [0.02, 0.04, 0, 0.026, 0.085, 0],
    [-0.03, 0.041, 0, 0.024, 0.088, 0.001],
    [-0.078, 0.046, 0, 0.023, 0.068, 0.002],
    [-0.12, 0.05, 0, 0.022, 0.056, 0.004],
    [-0.158, 0.046, 0.002, 0.022, 0.048, 0.007],
    [-0.19, 0.034, 0.006, 0.023, 0.041, 0.011],
    [-0.206, 0.016, 0.01, 0.024, 0.033, 0.013],
  ];
  if (lod > 0) S = [S[0], S[2], S[5], S[8]];
  const arcs = lod === 0 ? 7 : 4;
  b.begin();
  const base = b.count;
  const W = [];
  for (const [z, w, y0, y1, y2, lean] of S) {
    const cx = -side * lean, put = (x, y, nx, ny, reg, ao) => b.vert([cx + x, G + y, z], [nx, ny, 0], [bone, reg, 0, ao]);
    const ring = [put(-w * 0.86, y0, -0.3, -1, REGION.SOLE, 0.7), put(w * 0.86, y0, 0.3, -1, REGION.SOLE, 0.7), put(w, y0 + 0.005, 1, -0.3, REGION.SOLE, 0.9), put(w, y1, 1, 0.2, REGION.SOLE, 1)];
    for (let j = 0; j < arcs; j++) { const a = (Math.PI * j) / (arcs - 1), c = Math.cos(a), s = Math.sin(a), k = w * 0.93; ring.push(put(Math.sign(c) * Math.abs(c) ** 0.72 * k * (1 - 0.12 * s), y1 + (y2 - y1) * s ** 0.85, c, s, REGION.SHOES, 1)); }
    ring.push(put(-w, y1, -1, 0.2, REGION.SOLE, 1), put(-w, y0 + 0.005, -1, -0.3, REGION.SOLE, 0.9));
    W.push(ring);
  }
  const m = W[0].length;
  for (let k = 0; k < W.length - 1; k++) for (let j = 0; j < m; j++) { const j1 = (j + 1) % m; if (j === 3 || j === m - 3) continue; b.quad(W[k][j], W[k][j1], W[k + 1][j1], W[k + 1][j]); }
  // the welt: the edge of the sole seen from above, then heel and toe closed
  for (let k = 0; k < W.length - 1; k++) for (const j of [3, m - 3]) { const j1 = j + 1; b.quad(W[k][j], W[k][j1], W[k + 1][j1], W[k + 1][j]); }
  for (const [ring, dz] of [[W[0], 0.007], [W[W.length - 1], -0.006]]) {
    const z = b.pos[ring[0] * 3 + 2] + dz, mid = (reg, y) => b.vert([b.pos[ring[4] * 3] * 0.5 + b.pos[ring[4 + arcs - 1] * 3] * 0.5, G + y, z], [0, 0, Math.sign(dz)], [bone, reg, 0, 1]);
    const lo = mid(REGION.SOLE, 0.014), hi = mid(REGION.SHOES, 0.034);
    for (const j of ring) b.nrm[j * 3 + 2] = Math.sign(dz) * 2;
    for (let j = 4; j < 4 + arcs - 1; j++) b.tri(hi, ring[j], ring[j + 1]);
    for (const [p, q] of [[3, 2], [2, 1], [1, 0], [0, m - 1], [m - 1, m - 2], [m - 2, 3]]) b.tri(lo, ring[p], ring[q]);
    void base;
  }
  b.smooth();
}

/**
 * The four fingers of the near hand, index to little: `[z across the palm, length, radius]` in the frame of the hand (metres at a height of 1.75; the
 * knuckles lie at y -0.084, the fingers run down -y, the palm looks to -x on the right hand).
 */
export const FINGERS = Object.freeze([[-0.0285, 0.0675, 0.0092], [-0.0097, 0.075, 0.0095], [0.0093, 0.0693, 0.0092], [0.0265, 0.0551, 0.0082]]);

/** A hand: the back of it, a thumb, four fingers a little bent and not quite alike. */
function hand(b, lod, side) {
  const bone = side < 0 ? BONE.HAND_L : BONE.HAND_R, k = -side, reg = REGION.HANDS;
  if (lod > 0) {
    b.loft({ bone, region: reg, segs: 4, capBottom: true, rings: [{ y: -0.165, rx: 0.01, rz: 0.022, cx: k * 0.02 }, { y: -0.08, rx: 0.02, rz: 0.042, cz: -0.004 }, { y: 0.01, rx: 0.02, rz: 0.028 }] });
    return;
  }
  b.loft({ bone, region: reg, segs: 8, capBottom: true, rings: [{ y: -0.098, rx: 0.0115, rz: 0.0385, cx: k * 0.004, sq: 2.8 }, { y: -0.066, rx: 0.015, rz: 0.0415, sq: 2.5 }, { y: -0.03, rx: 0.0175, rz: 0.036, cz: -0.002 }, { y: 0.02, rx: 0.02, rz: 0.028 }] });
  // the fingers are made straight and numbered (1 index .. 4 little, 5 the thumb): the shader bends each at its three joints by what the hand does
  // (render.js "the fingers"): hanging loosely, round a handle, round a cup. The lengths are FINGERS above, the joints at 0.45 and 0.75 of them.
  FINGERS.forEach(([z, len, r], f) => {
    const v0 = b.count;
    b.tube({ bone, region: reg, segs: 5, bulge: 0.8, path: [[k * 0.004, -0.084, z * 0.97, r * 1.04], [k * 0.004, -0.084 - len * 0.45, z * 0.965, r], [k * 0.004, -0.084 - len * 0.75, z * 0.95, r * 0.93], [k * 0.004, -0.084 - len, z * 0.935, r * 0.8]] });
    for (let v = v0; v < b.count; v++) b.ext[v * 4 + 2] = f + 1;
  });
  const t0 = b.count;
  b.tube({ bone, region: reg, segs: 5, bulge: 0.8, path: [[k * 0.004, -0.004, -0.018, 0.0125], [k * 0.013, -0.05, -0.043, 0.0118], [k * 0.02, -0.09, -0.051, 0.0085]] });
  for (let v = t0; v < b.count; v++) b.ext[v * 4 + 2] = 5;
}

/** Spectacles: two rims, a bridge, the sides back to the ears; the dark glasses of sunglasses are pieces of their own (render.js hides them). */
function glasses(b) {
  const at = (x, y, out) => [x, 0.183 + y, -0.0985 + Math.max(0, Math.abs(x) - 0.012) ** 2 * 3.4 - out]; // the plane before the eyes, bent round the face
  const mask = FEAT.GLASSES, bone = BONE.HEAD, n = 16;
  for (const s of [-1, 1]) {
    const p = (a, k) => at(s * 0.0315 + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * 0.0235 * k, -0.002 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.8 * 0.0185 * k, 0);
    const ring = (k) => Array.from({ length: n }, (_, j) => p((TAU * j) / n, k));
    // (a thin rim of 1.6 mm; the pane is a little round, so that the sky in it and the glint of the sun run over it and do not flash on and off)
    for (const [region, rows] of [[REGION.PHONE, [ring(1.04), ring(0.972)]], [REGION.EYE, [ring(0.98), [at(s * 0.0315, -0.002, -0.001)]]]]) {
      b.begin();
      const lens = region === REGION.EYE;
      const ids = rows.map((pts) => pts.map((q, j) => b.vert(q, lens && pts.length > 1 ? [s * 0.13 + 0.3 * Math.cos((TAU * j) / n), 0.1 + 0.26 * Math.sin((TAU * j) / n), -1] : [lens ? s * 0.13 : 0, 0.1, -1], [bone, region, mask, 1])));
      for (let j = 0; j < n; j++) { const j1 = (j + 1) % n; if (ids[1].length === 1) b.tri(ids[0][j], ids[0][j1], ids[1][0]); else b.quad(ids[0][j], ids[0][j1], ids[1][j1], ids[1][j]); }
    }
    const e = at(s * 0.056, 0.004, 0);
    b.box({ bone, region: REGION.PHONE, mask, c: [s * 0.0665, 0.186, -0.046], s: [0.0018, 0.003, 0.096], axes: [[0.985, 0, -0.17 * s], [0, 1, 0], [0.17 * s, 0, 0.985]], skip: [3] });
    void e;
  }
  b.box({ bone, region: REGION.PHONE, mask, c: [0, 0.1845, -0.0995], s: [0.018, 0.0024, 0.0024], skip: [4] });
}

/** Layers of loose strands over the hair of the close level. */
export const HAIR_LAYERS = 2;
const LOOSE_FROM = CAP.cols * CAP.rows, LOOSE_TO = LOOSE_FROM + CURTAIN.cols * CURTAIN.rows;
/**
 * The corners of the master head between which the close level has one more: the strip down the middle of the face (the ridge and the tip of the nose, its
 * wings, the lips, the chin), whose outline one sees in profile. The rest of the face gets its roundness from the light (render.js vPedSoft); the whole
 * face cost 1 284 triangles a head and showed no more.
 */
const FACE_FINE = (M, i) => { const x = M[i * 3] * 1000, y = (M[i * 3 + 1] - 0.183) * 1000, z = -(M[i * 3 + 2] + 0.008) * 1000; return z > 60 && y > -108 && y < 14 && Math.abs(x) < 20; };

/** The head and the hair: corners by number, places in the table. `close`: with the finer profile and the loose strands of the street's close level. */
function head(b, lod, close) {
  const N = headNet(), M = N.master, n = lod === 0 ? N.corners : N.midCorners, idx = lod === 0 ? N.near : N.mid;
  const base = b.count;
  for (let i = 0; i < n; i++) b.vert([M[i * 3], M[i * 3 + 1], M[i * 3 + 2]], [0, 0, -1], [BONE.HEAD, REGION.SKIN, 0, 1], [i, 1, 0]);
  if (close) {
    // Close by the face is split once more: a corner half-way between two of the net (`aMorph.z`: the second one, counted from 1), which render.js
    // lifts onto the round of the two, so the jaw, the nose and the brow have no corners in their outline and the shade no straight edges.
    const half = new Map();
    const mid = (a, c) => {
      if (!FACE_FINE(M, a) || !FACE_FINE(M, c)) return -1;
      const lo = Math.min(a, c), hi = Math.max(a, c), key = lo * 4096 + hi;
      let v = half.get(key);
      if (v === undefined) half.set(key, (v = b.vert([0, 1, 2].map((q) => (M[lo * 3 + q] + M[hi * 3 + q]) / 2), [0, 0, -1], [BONE.HEAD, REGION.SKIN, 0, 1], [lo, 1, hi + 1])));
      return v;
    };
    for (let t = 0; t < idx.length; t += 3) {
      const V = [base + idx[t], base + idx[t + 1], base + idx[t + 2]], m = [mid(idx[t], idx[t + 1]), mid(idx[t + 1], idx[t + 2]), mid(idx[t + 2], idx[t])];
      const one = m.findIndex((x) => x >= 0);
      if (m[0] >= 0 && m[1] >= 0 && m[2] >= 0) b.idx.push(V[0], m[0], m[2], m[0], V[1], m[1], m[2], m[1], V[2], m[0], m[1], m[2]);
      else if (one < 0) b.idx.push(V[0], V[1], V[2]);
      else b.idx.push(V[one], m[one], V[(one + 2) % 3], m[one], V[(one + 1) % 3], V[(one + 2) % 3]); // (at the edge of the fine part: no corner left hanging)
    }
  } else for (const i of idx) b.idx.push(base + i);
  // The hair; close by, over it, two thin layers of loose strands on every other corner (`aMorph.z` 1 and 2): render.js lifts them off the hair and
  // paint.js leaves only some locks of them, so the outline of a head of hair is broken and the eye looks into it.
  for (let layer = 0; layer <= (close ? HAIR_LAYERS : 0); layer++) {
    const h = hairIndex(layer ? 1 : lod), num = new Map();
    for (let t = 0; t < h.length; t += 3) {
      // (a triangle over the line where the strands' numbers start again goes on counting: its corners there are written twice)
      // (no loose strands along the two front edges of what hangs: the coarser layer would stand beside the lock as a strip of its own)
      if (layer && [h[t], h[t + 1], h[t + 2]].some((i) => i >= LOOSE_FROM && i < LOOSE_TO && ((i - LOOSE_FROM) % CURTAIN.cols === 0 || (i - LOOSE_FROM) % CURTAIN.cols === CURTAIN.cols - 1))) continue;
      const s = [hairStrand(h[t]), hairStrand(h[t + 1]), hairStrand(h[t + 2])], top = Math.max(s[0][0], s[1][0], s[2][0]);
      for (let q = 0; q < 3; q++) {
        const [u0, d, round] = s[q], i = h[t + q], on = top - u0 > round * 0.5, key = on ? i + 0.5 : i;
        let v = num.get(key);
        if (v === undefined) { v = b.vert([0, 0.2, 0], [0, 1, 0], [BONE.HEAD, REGION.HAIR, 0, 1], [i, 2, layer], null, [0, 0, on ? u0 + round : u0, d]); num.set(key, v); }
        b.idx.push(v);
      }
    }
  }
  if (lod === 0) glasses(b);
}

/** Hair, hats and bags of model.js know two levels by the same numbers. */
const hatGrid = (lod) => (lod === 0 ? { su: 24, sv: 14, warp: 0.3 } : { su: 10, sv: 8, warp: 0.25 });

/**
 * @param {0|1} lod
 * @param {boolean} [plain] without what only the street's shader can draw: the corners between two of the face, the loose strands (`plainPerson`)
 * @returns {ReturnType<import('./model.js').buildFigure> & {ext: Float32Array}}
 */
export function buildPerson(lod, plain = false) {
  const b = new Cloth();
  head(b, lod, lod === 0 && !plain);
  hats(b, lod, hatGrid(lod), onSkull());
  trunk(b, lod);
  collar(b, lod);
  hips(b, lod);
  for (const side of [-1, 1]) {
    sleeve(b, lod, side);
    hand(b, lod, side);
    leg(b, lod, side);
    if (lod === 0) ankle(b, side);
    shoe(b, lod, side);
  }
  skirt(b, lod);
  accessories(b, lod);
  if (HAIR_CORNERS > TABLE_W) throw new Error('people: the table is too narrow');
  return b.finish();
}

const PLAIN = [];
/**
 * One person of the near net as plain triangles, for those who sit in a model of their own and are posed on the CPU (the passengers of the boats:
 * src/sim/boats/figures.js): the head of a face and the hair of a style taken out of the table and set on the net, in the frame of the head bone.
 * @param {0|1} lod @param {number} face row of `FACES` @param {number} style row of `HAIR`, -1 shaven @param {boolean} [hat] the hair pressed flat
 * @returns {ReturnType<typeof buildPerson>} the arrays that do not differ from one person to the next are shared: read only
 */
export function plainPerson(lod, face, style, hat = false) {
  const f = PLAIN[lod] || (PLAIN[lod] = buildPerson(lod, true));
  const { data } = shapeTable();
  const position = f.position.slice(), normal = f.normal.slice(), info = f.info.slice(), morph = f.morph.slice();
  const size = [0, 1, 2].map((c) => data[(face * TABLE_W + SIZE_COL) * 4 + c]), mid = [0, 0.183, -0.008];
  const drop = new Uint8Array(f.vertices);
  // (the packed normal and shade: shapes.js packNormal)
  const corner = (row, col) => {
    const o = (row * TABLE_W + col) * 4, w = data[o + 3], a = (Math.floor(w / 65536) / 255) * 2 - 1, e = ((Math.floor(w / 256) % 256) / 255) * 2 - 1, z = 1 - Math.abs(a) - Math.abs(e);
    const n = z < 0 ? [(1 - Math.abs(e)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (e >= 0 ? 1 : -1), z] : [a, e, z], l = Math.hypot(...n) || 1;
    return { p: [data[o], data[o + 1], data[o + 2]], n: n.map((v) => v / l), shade: (w % 256) / 255 };
  };
  for (let i = 0; i < f.vertices; i++) {
    const mask = info[i * 4 + 2];
    if (info[i * 4] !== BONE.HEAD) continue;
    if (mask === FEAT.BEANIE || mask === FEAT.CAP || mask === FEAT.PEAKED) for (let c = 0; c < 3; c++) position[i * 3 + c] = mid[c] + (position[i * 3 + c] - mid[c]) * size[c];
    if (mask !== 0) continue;
    const strand = info[i * 4 + 1] === REGION.HAIR;
    if (strand && style < 0) { drop[i] = 1; continue; } // (no hair on a shaven head)
    const row = strand ? HAIR_ROW + style * 2 + (hat ? 1 : 0) : face;
    const k = corner(row, Math.round(morph[i * 3]));
    for (let c = 0; c < 3; c++) {
      position[i * 3 + c] = strand ? mid[c] + (k.p[c] - mid[c]) * size[c] : k.p[c];
      normal[i * 3 + c] = k.n[c];
      morph[i * 3 + c] = 0;
    }
    info[i * 4 + 3] = k.shade;
    if (strand || style < 0 || info[i * 4 + 1] !== REGION.SKIN) continue;
    // (the shader of the street paints the scalp under the hair in its colour: here it keeps below the coarser hair instead)
    const P = [0, 1, 2].map((c) => position[i * 3 + c] - mid[c]), over = P[1] * 1000 - hairline(Math.abs(P[0]) * 1000, -P[2] * 1000, 0);
    if (over > 0) { const s = 1 - 0.16 * Math.min(1, over / 14); for (let c = 0; c < 3; c++) position[i * 3 + c] = mid[c] + P[c] * s; }
  }
  // (what a style does not have - a tail, a curtain - is folded into one point of the table: left out here)
  const at = (i, c) => position[i * 3 + c], same = (i, j) => at(i, 0) === at(j, 0) && at(i, 1) === at(j, 1) && at(i, 2) === at(j, 2);
  const index = f.index.filter((_, k) => { const t = k - (k % 3), i = f.index[t]; return !drop[i] && !(info[i * 4 + 1] === REGION.HAIR && same(i, f.index[t + 1]) && same(i, f.index[t + 2])); });
  return { ...f, position, normal, info, morph, index };
}
