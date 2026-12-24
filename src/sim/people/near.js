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
 * - `aExt.zw` is the place on the sheet of folds (cloth.js), a tile per garment.
 *
 * Close: about 6 900 triangles with every optional piece, 4 000 to 4 900 on one person; middle: about 1 600, 900 to 1 100.
 */
import { BONE, REGION, FEAT, SKEL, Builder, hats, accessories, torsoAt } from './model.js';
import { headNet, hairIndex, hairStrand, onSkull, HAIR_CORNERS } from './shapes.js';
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
        this.vert(p, [0, 1, 0], [r.bone, r.region ?? o.region, o.mask || 0, (r.ao ?? 1) * (o.shade ? o.shade(k, u) : 1)], [f[0] - p[0], f[1] - p[1], f[2] - p[2]], [h[0] - p[0], h[1] - p[1], h[2] - p[2]], [r.blend || 0, r.slack || 0, u, o.tile[0] + (o.tile[1] - o.tile[0]) * r.v]);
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

/** Trunk: rounder than a box, flatter than a barrel; the breast, the shoulder blades and the belly on it. u 0 the middle of the back, 0.5 the front. */
function trunk(b, lod) {
  const ys = lod === 0 ? [-0.075, -0.03, 0.05, 0.12, 0.18, 0.225, 0.27, 0.31, 0.345, 0.37, 0.386, 0.402, 0.419, 0.437, 0.441] : [-0.075, 0.03, 0.13, 0.225, 0.31, 0.37, 0.402, 0.437];
  const cols = lod === 0 ? 20 : 10;
  const at = (k, u, fem, heavy) => {
    const y0 = ys[k], y = Math.min(y0, 0.437), a = u * TAU, lip = y0 > 0.437;
    const [rx, rz, cz, f, h] = torsoAt(y);
    const e = 2 / (2 + 0.22 * ramp(0.4, 0.3, y));
    const s = Math.sin(a), c = Math.cos(a); // c 1 the back, -1 the front
    const w = rx + f[0] * fem + h[0] * heavy - (lip ? 0.007 : 0), d = rz + f[1] * fem + h[1] * heavy - (lip ? 0.007 : 0);
    let x = -Math.sign(s) * Math.abs(s) ** e * w;
    let z = cz + f[2] * fem + h[2] * heavy + Math.sign(c) * Math.abs(c) ** e * d;
    if (c < 0) {
      // the breast; a man's chest is a broad shallow plate
      const t = gs((Math.abs(x) - 0.07) / 0.05) * gs((y - 0.205) / 0.062) * ramp(0, 0.5, -c);
      z -= t * (0.004 + 0.026 * fem + 0.012 * heavy);
      x += Math.sign(x) * t * 0.004 * fem;
      z += 0.007 * gs(x / 0.02) * gs((y - 0.21) / 0.05) * fem; // between them
    } else {
      z += 0.007 * gs((Math.abs(x) - 0.075) / 0.045) * gs((y - 0.29) / 0.07) - 0.005 * gs(x / 0.022) * ramp(0.05, 0.15, y) * ramp(0.4, 0.3, y);
    }
    // the hollow of the shoulder line beside the neck
    // (and the neck of a garment: higher at the nape, dipping at the throat)
    return [x, y + (y > 0.38 ? Math.abs(c) ** 0.5 * (c > 0 ? 0.006 + 0.012 * ramp(0.4, 0.43, y) : -0.0036 - 0.006 * ramp(0.4, 0.43, y)) : 0), z];
  };
  b.round({
    region: REGION.TOP, cols, at, tile: TILE.trunk,
    rows: ys.map((y) => ({ bone: BONE.TORSO, v: clamp((0.44 - y) / 0.62), ao: y < -0.06 ? 0.88 : y > 0.437 ? 0.7 : 1, slack: ramp(0.36, 0.43, y) * 0.75 })),
    shade: (k, u) => 1 - 0.22 * gs((Math.abs(Math.abs(u - 0.5) - 0.25)) / 0.07) * ramp(0.12, 0.26, ys[k]) * ramp(0.37, 0.33, ys[k]), // under the arm
  });
}

/** The collar: turned up, or folded down over itself for shirts and coats (`aExt.yzw` is the way of its lower edge to there, render.js). */
function collar(b, lod) {
  const cols = lod === 0 ? 14 : 7, gap = 0.95;
  const rows = [
    { y: 0.405, rx: 0.094, rz: 0.083, cz: 0.014, ao: 0.95, fold: 1 },
    { y: 0.432, rx: 0.086, rz: 0.077, cz: 0.015, ao: 1, fold: 0.62 },
    { y: 0.472, rx: 0.073, rz: 0.069, cz: 0.02, ao: 1, fold: 0.1 },
    { y: 0.472, rx: 0.069, rz: 0.065, cz: 0.02, ao: 0.8, fold: 0.1, in: true },
    { y: 0.42, rx: 0.066, rz: 0.061, cz: 0.014, ao: 0.6, fold: 0, in: true },
  ].filter((_, i) => lod === 0 || i !== 1);
  b.begin();
  const base = b.count, n = cols + 1;
  for (const r of rows) for (let j = 0; j < n; j++) {
    const a = gap / 2 + ((TAU - gap) * j) / cols, s = Math.sin(a), c = -Math.cos(a), p = [r.rx * s, r.y, r.cz + r.rz * c], q = r.in ? -1 : 1;
    const corner = Math.max(0, 1 - Math.min(a, TAU - a) / 1.15);
    // folded: the edge comes down outside, its points reach forward and down
    const fd = r.fold, d = [s * (0.012 * fd + 0.012 * corner * fd), r.y > 0.45 ? -0.018 : -0.004 * fd - 0.036 * corner * fd, c * (0.01 * fd) - 0.012 * corner * fd];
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
  // centre x (outwards) y z, half-width, depth, how far the ring leans (90 the armhole, 0 across the arm), bone, colour, share of the next bone, slack
  const f = (y) => y + uf;
  let R = [
    [-0.018, -0.056, 0.004, 0.06, 0.068, 84, U, REGION.UARM, 0.9, 0],
    [-0.008, -0.058, 0.003, 0.06, 0.068, 52, U, REGION.UARM, 0.5, 0.002],
    [0, -0.08, 0.002, 0.055, 0.063, 25, U, REGION.UARM, 0.16, 0.006],
    [0.001, -0.105, 0, 0.053, 0.058, 4, U, REGION.UARM, 0, 0.008],
    [0, -0.15, -0.001, 0.05, 0.054, 0, U, REGION.UARM, 0, 0.009],
    [0, -0.15, -0.001, 0.05, 0.054, 0, U, REGION.FARM, 0, 0.009],
    [0, -0.215, 0, 0.0475, 0.0515, 0, U, REGION.FARM, 0, 0.009],
    [0, -0.262, 0.002, 0.0455, 0.05, 0, U, REGION.FARM, -0.2, 0.009],
    [0, f(-0.3), 0.004, 0.045, 0.049, 0, F, REGION.FARM, 0.5, 0.009],
    [0, f(-0.342), 0.002, 0.0455, 0.049, 0, F, REGION.FARM, 0.16, 0.007],
    [0, f(-0.4), 0, 0.043, 0.047, 0, F, REGION.FARM, 0, 0.006],
    [0, f(-0.47), 0, 0.039, 0.042, 0, F, REGION.FARM, 0, 0.008],
    [0, f(-0.533), 0, 0.0365, 0.0395, 0, F, REGION.FARM, 0, 0.011],
    [0, f(-0.527), 0, 0.028, 0.033, 0, F, REGION.FARM, 0, -0.003, 1],
  ];
  if (lod > 0) R = [R[0], R[2], R[4], R[5], R[8], R[10], R[12]];
  const at = (k, u, fem, heavy) => {
    const r = R[k], a = u * TAU, t = (r[5] * Math.PI) / 180;
    const thin = r[6] === U ? 0.006 : 0.004, w = r[3] - thin * fem + (r[6] === U ? 0.013 : 0.007) * heavy, d = r[4] - thin * fem + (r[6] === U ? 0.012 : 0.007) * heavy;
    const o = Math.cos(a) * w, z = Math.sin(a) * d; // u 0 the outside, 0.25 the back
    return [side * (r[0] + o * Math.cos(t)), r[1] + o * Math.sin(t), r[2] + z];
  };
  b.round({
    region: REGION.FARM, cols: lod === 0 ? 10 : 6, at, tile: TILE.sleeve,
    rows: R.map((r, k) => ({ bone: r[6], down: r[6] === F ? uf : 0, region: r[7], blend: r[8], slack: r[9], ao: r[10] ? 0.55 : 1, v: clamp((k < 3 && lod === 0 ? 0.02 + k * 0.05 : r[6] === U ? -r[1] : uf - r[1]) / 0.54), skip: lod === 0 && k === 4 })),
    shade: (k, u) => 1 - 0.25 * gs((Math.abs(u - 0.5)) / 0.14) * ramp(-0.3, -0.06, R[k][6] === U ? R[k][1] : -1), // against the ribs
  });
}

/** A trouser leg from the hip to the shoe. */
function leg(b, lod, side) {
  const T = side < 0 ? BONE.THIGH_L : BONE.THIGH_R, N = side < 0 ? BONE.SHIN_L : BONE.SHIN_R, L = SKEL.thigh, g = (y) => y + L;
  // y, half-width, depth in front, depth behind, centre x (outwards), z, bone, colour, share of the next bone, slack, female, heavy
  let R = [
    [0.062, 0.075, 0.081, 0.09, 0.003, 0.008, T, REGION.THIGH, 0.9, 0, 0.008, 0.018],
    [-0.035, 0.087, 0.094, 0.109, 0.003, 0.006, T, REGION.THIGH, 0.42, 0.005, 0.01, 0.022],
    [-0.11, 0.085, 0.091, 0.1, 0.004, 0.001, T, REGION.THIGH, 0.1, 0.01, 0.007, 0.019],
    [-0.21, 0.075, 0.083, 0.08, 0.005, -0.002, T, REGION.THIGH, 0, 0.011, 0.004, 0.015],
    [-0.3, 0.068, 0.076, 0.072, 0.003, -0.003, T, REGION.THIGH, 0, 0.011, 0.002, 0.012],
    [-0.3, 0.068, 0.076, 0.072, 0.003, -0.003, T, REGION.SHIN, 0, 0.011, 0.002, 0.012],
    [-0.375, 0.0635, 0.072, 0.068, 0.001, -0.003, T, REGION.SHIN, -0.22, 0.011, 0, 0.009],
    [g(-0.42), 0.062, 0.071, 0.067, 0, -0.002, N, REGION.SHIN, 0.5, 0.011, 0, 0.007],
    [g(-0.475), 0.06, 0.066, 0.068, 0, 0.002, N, REGION.SHIN, 0.14, 0.01, -0.001, 0.007],
    [g(-0.56), 0.059, 0.062, 0.07, 0, 0.005, N, REGION.SHIN, 0, 0.009, -0.002, 0.007],
    [g(-0.67), 0.056, 0.06, 0.064, 0, 0.003, N, REGION.SHIN, 0, 0.016, -0.002, 0.004],
    [g(-0.76), 0.055, 0.061, 0.06, 0, -0.002, N, REGION.SHIN, 0, 0.021, -0.001, 0.002],
    [g(-0.818), 0.057, 0.069, 0.058, 0, -0.006, N, REGION.SHIN, 0, 0.024, 0, 0.002],
    [g(-0.806), 0.042, 0.048, 0.046, 0, -0.002, N, REGION.SHIN, 0, -0.012, 0, 0, 1],
  ];
  if (lod > 0) R = [R[0], R[2], R[4], R[5], R[7], R[9], R[12]];
  const at = (k, u, fem, heavy) => {
    const r = R[k], a = u * TAU, x = Math.cos(a), z = Math.sin(a), m = r[10] * fem + r[11] * heavy;
    return [side * (r[4] + x * (r[1] + m)), r[0], r[5] + z * ((z < 0 ? r[2] : r[3]) + m)];
  };
  b.round({
    region: REGION.THIGH, cols: lod === 0 ? 12 : 7, at, tile: TILE.leg,
    rows: R.map((r, k) => ({ bone: r[6], down: r[6] === N ? L : 0, region: r[7], blend: r[8], slack: r[9], ao: r[12] ? 0.45 : k === 0 ? 0.85 : 1, v: 0.1 + 0.9 * clamp((r[6] === T ? 0.045 - r[0] : 0.045 + L - r[0]) / 0.87), skip: lod === 0 && k === 4 })),
    shade: (k, u) => 1 - 0.3 * gs((Math.abs(u - 0.5)) / 0.13) * ramp(-0.32, 0, R[k][6] === T ? R[k][0] : -1), // between the legs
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

/** A hand: the back of it, a thumb, four fingers a little bent and not quite alike. */
function hand(b, lod, side) {
  const bone = side < 0 ? BONE.HAND_L : BONE.HAND_R, k = -side, reg = REGION.HANDS;
  if (lod > 0) {
    b.loft({ bone, region: reg, segs: 4, capBottom: true, rings: [{ y: -0.165, rx: 0.01, rz: 0.022, cx: k * 0.02 }, { y: -0.08, rx: 0.02, rz: 0.042, cz: -0.004 }, { y: 0.01, rx: 0.02, rz: 0.028 }] });
    return;
  }
  b.loft({ bone, region: reg, segs: 8, capBottom: true, rings: [{ y: -0.098, rx: 0.0115, rz: 0.0385, cx: k * 0.004, sq: 2.8 }, { y: -0.066, rx: 0.015, rz: 0.0415, sq: 2.5 }, { y: -0.03, rx: 0.0175, rz: 0.036, cz: -0.002 }, { y: 0.02, rx: 0.02, rz: 0.028 }] });
  const F = [[-0.0285, 0.071, 0.0092, 0.7], [-0.0097, 0.079, 0.0095, 0.78], [0.0093, 0.073, 0.0092, 0.88], [0.0265, 0.058, 0.0082, 1]];
  for (const [z, len, r, curl] of F) b.tube({ bone, region: reg, segs: 5, bulge: 0.8, path: [[k * 0.004, -0.084, z * 0.97, r * 1.04], [k * (0.004 + 0.009 * curl), -0.09 - len * 0.5, z * 0.96, r], [k * (0.014 + 0.022 * curl), -0.09 - len * (0.95 - 0.1 * curl), z * 0.9, r * 0.8]] });
  b.tube({ bone, region: reg, segs: 5, bulge: 0.8, path: [[k * 0.004, -0.004, -0.018, 0.0125], [k * 0.013, -0.05, -0.043, 0.0118], [k * 0.02, -0.09, -0.051, 0.0085]] });
}

/** Spectacles: two rims, a bridge, the sides back to the ears; the dark glasses of sunglasses are pieces of their own (render.js hides them). */
function glasses(b) {
  const at = (x, y, out) => [x, 0.183 + y, -0.0985 + Math.max(0, Math.abs(x) - 0.012) ** 2 * 3.4 - out]; // the plane before the eyes, bent round the face
  const mask = FEAT.GLASSES, bone = BONE.HEAD, n = 10;
  for (const s of [-1, 1]) {
    const p = (a, k) => at(s * 0.0315 + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * 0.0235 * k, -0.002 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.8 * 0.0185 * k, 0);
    const ring = (k) => Array.from({ length: n }, (_, j) => p((TAU * j) / n, k));
    for (const [region, rows] of [[REGION.PHONE, [ring(1.07), ring(0.93)]], [REGION.EYE, [ring(0.95), [at(s * 0.0315, -0.002, -0.001)]]]]) {
      b.begin();
      const ids = rows.map((pts) => pts.map((q) => b.vert(q, [0, 0.1, -1], [bone, region, mask, 1])));
      for (let j = 0; j < n; j++) { const j1 = (j + 1) % n; if (ids[1].length === 1) b.tri(ids[0][j], ids[0][j1], ids[1][0]); else b.quad(ids[0][j], ids[0][j1], ids[1][j1], ids[1][j]); }
    }
    const e = at(s * 0.056, 0.004, 0);
    b.box({ bone, region: REGION.PHONE, mask, c: [s * 0.0665, 0.186, -0.046], s: [0.0025, 0.0045, 0.096], axes: [[0.985, 0, -0.17 * s], [0, 1, 0], [0.17 * s, 0, 0.985]], skip: [3] });
    void e;
  }
  b.box({ bone, region: REGION.PHONE, mask, c: [0, 0.184, -0.0995], s: [0.018, 0.0035, 0.003], skip: [4] });
}

/** The head and the hair: corners by number, places in the table. */
function head(b, lod) {
  const N = headNet(), n = lod === 0 ? N.corners : N.midCorners, idx = lod === 0 ? N.near : N.mid;
  let base = b.count;
  for (let i = 0; i < n; i++) b.vert([N.master[i * 3], N.master[i * 3 + 1], N.master[i * 3 + 2]], [0, 0, -1], [BONE.HEAD, REGION.SKIN, 0, 1], [i, 1, 0]);
  for (const i of idx) b.idx.push(base + i);
  base = b.count;
  const h = hairIndex(lod), num = new Map();
  for (let t = 0; t < h.length; t += 3) {
    // (a triangle over the line where the strands' numbers start again goes on counting: its corners there are written twice)
    const s = [hairStrand(h[t]), hairStrand(h[t + 1]), hairStrand(h[t + 2])], top = Math.max(s[0][0], s[1][0], s[2][0]);
    for (let q = 0; q < 3; q++) {
      const [u0, d, round] = s[q], i = h[t + q], on = top - u0 > round * 0.5, key = on ? i + 0.5 : i;
      let v = num.get(key);
      if (v === undefined) { v = b.vert([0, 0.2, 0], [0, 1, 0], [BONE.HEAD, REGION.HAIR, 0, 1], [i, 2, 0], null, [0, 0, on ? u0 + round : u0, d]); num.set(key, v); }
      b.idx.push(v);
    }
  }
  if (lod === 0) glasses(b);
}

/** Hair, hats and bags of model.js know two levels by the same numbers. */
const hatGrid = (lod) => (lod === 0 ? { su: 18, sv: 12, warp: 0.3 } : { su: 10, sv: 8, warp: 0.25 });

/**
 * @param {0|1} lod
 * @returns {ReturnType<import('./model.js').buildFigure> & {ext: Float32Array}}
 */
export function buildPerson(lod) {
  const b = new Cloth();
  head(b, lod);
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
  if (HAIR_CORNERS > 512) throw new Error('people: the table is too narrow');
  return b.finish();
}
