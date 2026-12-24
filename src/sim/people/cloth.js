/**
 * The sheet of folds: how cloth hangs on a person, as one small picture made of numbers (render.js samples it once per point of the clothes).
 *
 * Four tiles over each other, each once round its garment (it repeats sideways): the trunk (the drag from the armpits, the slack over the waist), a sleeve
 * (the zigzag inside the elbow, the push at the cuff), a trouser leg (from the crotch, behind the knee, the stack over the shoe) and the hanging folds of
 * a coat tail or a skirt. Red and green are the slope of the cloth along and down the tile, blue its shade (dark in the furrows), alpha the wear (light on
 * the ridges and the knees: jeans, leather). Drawn from strokes, seeded: the same sheet every time. Pure, runs in a worker (`people.cloth`).
 */
import { Rng, seedFrom } from '../../core/rng.js';

/** Rows of the sheet a garment has, 0..1 from the top. */
export const TILE = { trunk: [0.004, 0.326], sleeve: [0.334, 0.556], leg: [0.564, 0.806], skirt: [0.814, 0.996] };
/** Metres a tile covers: round the body and down it. */
const SPAN = { trunk: [1.0, 0.62], sleeve: [0.31, 0.54], leg: [0.42, 0.95], skirt: [1.12, 0.5] };
/** A slope of 1 on the sheet is this in metres per metre. */
export const SLOPE = 0.9;

/** @param {number} [size] pixels of a side @returns {{data: Uint8Array, size: number}} */
export function clothSheet(size = 1024) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) data.set([128, 128, 255, 128], i * 4);
  for (const name of Object.keys(TILE)) {
    const y0 = Math.floor(TILE[name][0] * size), y1 = Math.ceil(TILE[name][1] * size), W = size, H = y1 - y0, [mx, my] = SPAN[name];
    const h = new Float32Array(W * H), px = mx / W, py = my / H, rng = new Rng(seedFrom('people:cloth', name));
    /** A fold: from (x, y) metres along an angle (0 round the body, 90 down), its length, half-width and height; `bow` bends it. */
    const fold = (x, y, deg, len, w, a, bow = 0) => {
      const n = Math.max(6, Math.ceil(len / Math.min(px, py) / 3)), an = (deg * Math.PI) / 180, R = w * 3.2;
      const pts = Array.from({ length: n + 1 }, (_, k) => { const t = k / n - 0.5, b = bow * (0.25 - t * t) * len; return [x + Math.cos(an) * t * len - Math.sin(an) * b, y + Math.sin(an) * t * len + Math.cos(an) * b]; });
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const i0 = Math.floor((Math.min(...xs) - R) / px), i1 = Math.ceil((Math.max(...xs) + R) / px), j0 = Math.max(0, Math.floor((Math.min(...ys) - R) / py)), j1 = Math.min(H - 1, Math.ceil((Math.max(...ys) + R) / py));
      const ex = pts[n][0] - pts[0][0], ey = pts[n][1] - pts[0][1], L2 = ex * ex + ey * ey || 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const X = i * px, Y = j * py, t = Math.min(1, Math.max(0, ((X - pts[0][0]) * ex + (Y - pts[0][1]) * ey) / L2)), k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k;
        const cx = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, cy = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f, side = (X - cx) * -ey + (Y - cy) * ex, d = Math.hypot(X - cx, Y - cy) * Math.sign(side || 1);
        const ww = w * (0.55 + 0.45 * Math.sin(Math.PI * t)), u = d / (ww * (d > 0 ? 0.8 : 1.35)); // steeper on one side: cloth folds over
        if (Math.abs(u) > 3) continue;
        h[j * W + (((i % W) + W) % W)] += a * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.8 * (Math.exp(-u * u) - 0.35 * Math.exp(-(((u - 1.5) / 0.9) ** 2)));
      }
    };
    const r = (a, b) => rng.range(a, b), times = (n, f) => { for (let k = 0; k < n; k++) f(k); };
    if (name === 'trunk') { // x 0 the back, 0.25 and 0.75 the sides, 0.5 the front; y 0 the neck, 0.44 the waist, 0.6 the long hem
      for (const s of [0.25, 0.75]) {
        times(7, () => fold(s + r(-0.12, 0.12), r(0.2, 0.36), s < 0.5 ? r(20, 60) * (rng.chance(0.5) ? 1 : -1) : r(20, 60) * (rng.chance(0.5) ? 1 : -1), r(0.12, 0.24), r(0.008, 0.016), r(0.0025, 0.005), r(-0.3, 0.3)));
        times(5, () => fold(s + r(-0.05, 0.05), r(0.17, 0.27), 90 + r(-35, 35), r(0.08, 0.16), r(0.007, 0.012), r(0.003, 0.005)));
      }
      times(15, () => fold(r(0, 1), r(0.36, 0.47), r(-14, 14), r(0.1, 0.28), r(0.008, 0.015), r(0.002, 0.0045), r(-0.25, 0.25)));
      times(9, () => fold(r(0, 1), r(0.22, 0.4), 90 + r(-28, 28), r(0.14, 0.3), r(0.012, 0.022), r(0.0025, 0.0045), r(-0.2, 0.2)));
      times(8, () => fold(r(0, 1), r(0.46, 0.6), 90 + r(-22, 22), r(0.08, 0.16), r(0.01, 0.018), r(0.002, 0.004)));
      for (const s of [0.38, 0.62, 0.12, 0.88]) fold(s, r(0.1, 0.16), s < 0.5 ? 55 : 125, r(0.12, 0.2), 0.014, 0.003, 0.15);
    } else if (name === 'sleeve') { // x 0 the outside, 0.078 the back, 0.155 the ribs, 0.233 the front; the elbow at 0.3
      times(9, (k) => fold(r(0.16, 0.3), 0.235 + k * 0.016 + r(-0.008, 0.008), (k % 2 ? 1 : -1) * r(12, 34), r(0.07, 0.14), r(0.006, 0.011), r(0.003, 0.0055), r(-0.3, 0.3)));
      times(6, () => fold(r(0, 0.31), r(0.04, 0.2), 90 + r(-40, 40), r(0.08, 0.16), r(0.008, 0.013), r(0.002, 0.004), r(-0.3, 0.3)));
      times(8, () => fold(r(0, 0.31), r(0.33, 0.45), r(20, 65) * (rng.chance(0.5) ? 1 : -1), r(0.07, 0.14), r(0.006, 0.011), r(0.002, 0.004), r(-0.3, 0.3)));
      times(9, (k) => fold(r(0, 0.31), 0.44 + k * 0.0095, r(-16, 16), r(0.06, 0.14), r(0.005, 0.008), r(0.002, 0.004), r(-0.3, 0.3)));
    } else if (name === 'leg') { // x 0 the outside, 0.105 the back, 0.21 inside, 0.315 the front; y 0.095 the crotch, 0.5 the knee, 0.94 the shoe
      times(8, () => fold(r(0.2, 0.36), r(0.1, 0.2), r(8, 50), r(0.09, 0.18), r(0.007, 0.012), r(0.0025, 0.0045), r(-0.2, 0.2)));
      times(5, () => fold(r(0.06, 0.2), r(0.12, 0.22), -r(8, 45), r(0.09, 0.16), r(0.008, 0.012), r(0.002, 0.004)));
      times(9, (k) => fold(0.105 + r(-0.05, 0.05), 0.45 + k * 0.013, (k % 2 ? 1 : -1) * r(5, 26), r(0.07, 0.13), r(0.006, 0.01), r(0.003, 0.005), r(-0.3, 0.3)));
      times(6, () => fold(r(0.24, 0.39), r(0.4, 0.6), r(15, 60) * (rng.chance(0.5) ? 1 : -1), r(0.07, 0.13), r(0.007, 0.011), r(0.0015, 0.003), r(-0.3, 0.3)));
      times(6, () => fold(r(0, 0.42), r(0.24, 0.42), 90 + r(-20, 20), r(0.12, 0.24), r(0.01, 0.016), r(0.0015, 0.003)));
      times(7, () => fold(r(0, 0.42), r(0.62, 0.78), 90 + r(-35, 35), r(0.1, 0.2), r(0.009, 0.014), r(0.002, 0.0035), r(-0.2, 0.2)));
      times(13, (k) => fold(r(0, 0.42), 0.79 + k * 0.0115, r(-20, 20), r(0.08, 0.2), r(0.006, 0.01), r(0.003, 0.0055), r(-0.35, 0.35)));
    } else {
      times(13, (k) => fold((k + r(-0.3, 0.3)) * (1.12 / 13), r(0.28, 0.36), 90 + r(-7, 7), r(0.34, 0.5), r(0.012, 0.022), r(0.004, 0.008), r(-0.1, 0.1)));
      times(9, () => fold(r(0, 1.12), r(0.06, 0.2), 90 + r(-30, 30), r(0.1, 0.2), r(0.008, 0.014), r(0.002, 0.004)));
    }
    // the shade: how far a point lies below the cloth around it (two box blurs, sideways round the seam)
    const blur = (src, rx, ry) => {
      const t = new Float32Array(W * H), o = new Float32Array(W * H);
      for (let j = 0; j < H; j++) { let s = 0; for (let i = -rx; i <= rx; i++) s += src[j * W + ((i + W) % W)]; for (let i = 0; i < W; i++) { t[j * W + i] = s / (2 * rx + 1); s += src[j * W + ((i + rx + 1) % W)] - src[j * W + ((i - rx + W) % W)]; } }
      for (let i = 0; i < W; i++) { let s = 0; const q = (j) => t[Math.min(H - 1, Math.max(0, j)) * W + i]; for (let j = -ry; j <= ry; j++) s += q(j); for (let j = 0; j < H; j++) { o[j * W + i] = s / (2 * ry + 1); s += q(j + ry + 1) - q(j - ry); } }
      return o;
    };
    const soft = blur(blur(h, Math.round(0.014 / px), Math.round(0.014 / py)), Math.round(0.01 / px), Math.round(0.01 / py));
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, l = h[j * W + ((i + W - 1) % W)], rr = h[j * W + ((i + 1) % W)], u = h[Math.max(0, j - 1) * W + i], d = h[Math.min(H - 1, j + 1) * W + i];
      const sx = (rr - l) / (2 * px), sy = (d - u) / (2 * py), low = (h[k] - soft[k]) / 0.0032;
      const q = (v) => Math.max(0, Math.min(255, Math.round(128 + (127 * v) / SLOPE)));
      const o = ((y0 + j) * size + i) * 4;
      data[o] = q(sx);
      data[o + 1] = q(sy);
      data[o + 2] = Math.round(255 * Math.min(1, Math.max(0.25, 0.86 + 0.3 * Math.min(low, 0.5))));
      data[o + 3] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + 0.42 * low)));
    }
  }
  return { data, size };
}
