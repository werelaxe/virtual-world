/**
 * The shore field: one city-wide two-channel texture computed from the alpha of `overview.png` (water pixels
 * are transparent there, see docs/data-format.md). DOM-free: runs in a worker and in the unit tests.
 *
 * - channel 0, signed distance to the shore line: `SHORE_ZERO + px * SHORE_SCALE`, pixels counted positive
 *   into the water (up to about 43 px) and negative into the land (down to 8 px);
 * - channel 1, openness ("fetch"): the largest distance to a shore found within `FETCH_RADIUS` pixels,
 *   `px * SHORE_SCALE`, smoothed. A canal 30 m wide never gets beyond 15 m, the middle and the banks of the
 *   Neva alike reach the maximum, and the mouth of a canal picks up the swell of the river it opens into.
 *
 * The water shader reads both to decide where water may be drawn beyond the loaded tiles, how rough it is and
 * how much the banks darken it; `ctx.world.water` answers `isWater` / `fetchAt` / `shoreDistanceAt` from it.
 */

/** Channel 0 value at the shore line. */
export const SHORE_ZERO = 40;
/** Channel units per pixel of distance (both channels). */
export const SHORE_SCALE = 5;
/** Window of the openness search, pixels. */
export const FETCH_RADIUS = 24;
/** Pixels with alpha below this are water. */
export const WATER_ALPHA = 128;

const CAP = 255; // chamfer units: 3 per pixel straight, 4 diagonal

/** Two-pass 3-4 chamfer distance, in place. `d` holds 0 at the sources and CAP elsewhere. */
function chamfer(d, w, h) {
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      let v = d[i];
      if (v === 0) continue;
      if (x > 0 && d[i - 1] + 3 < v) v = d[i - 1] + 3;
      if (y > 0) {
        const up = i - w;
        if (d[up] + 3 < v) v = d[up] + 3;
        if (x > 0 && d[up - 1] + 4 < v) v = d[up - 1] + 4;
        if (x < w - 1 && d[up + 1] + 4 < v) v = d[up + 1] + 4;
      }
      d[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = w - 1; x >= 0; x--) {
      const i = row + x;
      let v = d[i];
      if (v === 0) continue;
      if (x < w - 1 && d[i + 1] + 3 < v) v = d[i + 1] + 3;
      if (y < h - 1) {
        const dn = i + w;
        if (d[dn] + 3 < v) v = d[dn] + 3;
        if (x < w - 1 && d[dn + 1] + 4 < v) v = d[dn + 1] + 4;
        if (x > 0 && d[dn - 1] + 4 < v) v = d[dn - 1] + 4;
      }
      d[i] = v;
    }
  }
}

/** Running maximum over a window of radius `r` along lines of `n` samples `step` apart (van Herk). */
function maxLine(src, dst, start, n, step, r, g, hh) {
  const k = 2 * r + 1;
  // prefix maxima inside blocks of k, and suffix maxima
  for (let i = 0; i < n; i++) {
    const v = src[start + i * step];
    g[i] = i % k === 0 ? v : v > g[i - 1] ? v : g[i - 1];
  }
  for (let i = n - 1; i >= 0; i--) {
    const v = src[start + i * step];
    hh[i] = i === n - 1 || (i + 1) % k === 0 ? v : v > hh[i + 1] ? v : hh[i + 1];
  }
  for (let i = 0; i < n; i++) {
    const a = i - r < 0 ? 0 : i - r;
    const b = i + r > n - 1 ? n - 1 : i + r;
    // The window [a, b] spans at most two blocks: suffix maximum from a, prefix maximum up to b. Inside one
    // block (a window clamped at an end of the line) only the half that does not look beyond it is valid.
    const m1 = hh[a];
    const m2 = g[b];
    if (Math.floor(a / k) === Math.floor(b / k)) dst[start + i * step] = a % k === 0 ? m2 : m1;
    else dst[start + i * step] = m1 > m2 ? m1 : m2;
  }
}

/** Box blur of radius `r` along lines, running sum. */
function blurLine(src, dst, start, n, step, r) {
  let sum = 0;
  let cnt = 0;
  for (let i = 0; i <= r && i < n; i++) {
    sum += src[start + i * step];
    cnt++;
  }
  for (let i = 0; i < n; i++) {
    dst[start + i * step] = (sum / cnt + 0.5) | 0;
    const add = i + r + 1;
    const rem = i - r;
    if (add < n) {
      sum += src[start + add * step];
      cnt++;
    }
    if (rem >= 0) {
      sum -= src[start + rem * step];
      cnt--;
    }
  }
}

/**
 * @param {Uint8Array|Uint8ClampedArray} alpha `width * height` coverage values (`stride` apart, starting at
 *   `offset`): below WATER_ALPHA is water
 * @param {number} width @param {number} height
 * @param {{stride?: number, offset?: number, fetchRadius?: number}} [opts]
 * @returns {Uint8Array} `width * height * 2` bytes: shore distance, openness (see the header)
 */
export function shoreField(alpha, width, height, opts = {}) {
  const stride = opts.stride || 1;
  const offset = opts.offset || 0;
  const r = opts.fetchRadius || FETCH_RADIUS;
  const n = width * height;
  const dw = new Uint8Array(n); // distance into the water
  const dl = new Uint8Array(n); // distance into the land
  for (let i = 0; i < n; i++) {
    if (alpha[offset + i * stride] < WATER_ALPHA) dw[i] = CAP;
    else dl[i] = CAP;
  }
  chamfer(dw, width, height);
  chamfer(dl, width, height);

  // Openness: window maximum of the water distance, then smoothed.
  const a = new Uint8Array(n);
  const b = new Uint8Array(n);
  const len = Math.max(width, height);
  const g = new Uint8Array(len);
  const hh = new Uint8Array(len);
  for (let y = 0; y < height; y++) maxLine(dw, a, y * width, width, 1, r, g, hh);
  for (let x = 0; x < width; x++) maxLine(a, b, x, height, width, r, g, hh);
  const br = Math.max(1, Math.round(r / 3));
  for (let y = 0; y < height; y++) blurLine(b, a, y * width, width, 1, br);
  for (let x = 0; x < width; x++) blurLine(a, b, x, height, width, br);

  const out = new Uint8Array(n * 2);
  const k = SHORE_SCALE / 3; // chamfer units -> channel units
  for (let i = 0; i < n; i++) {
    // The shore line runs between the last land pixel and the first water pixel: half a pixel from each.
    const s = dw[i] > 0 ? SHORE_ZERO + (dw[i] - 1.5) * k : SHORE_ZERO - (dl[i] - 1.5) * k;
    out[2 * i] = s < 0 ? 0 : s > 255 ? 255 : Math.round(s);
    const f = b[i] * k;
    out[2 * i + 1] = f > 255 ? 255 : Math.round(f);
  }
  return out;
}

/**
 * CPU lookups in a shore field.
 * @param {{data: Uint8Array, width: number, height: number, minE: number, maxN: number, pixel: number}} field
 *   `pixel` is metres per pixel; pixel (0, 0) is the north-west corner at (minE, maxN)
 * @param {number} x world x @param {number} z world z
 * @param {number} channel 0 or 1
 * @returns {number} channel value 0..255 (nearest pixel, clamped to the rectangle)
 */
export function fieldSample(field, x, z, channel) {
  let px = Math.floor((x - field.minE) / field.pixel);
  let py = Math.floor((z + field.maxN) / field.pixel);
  if (px < 0) px = 0;
  else if (px >= field.width) px = field.width - 1;
  if (py < 0) py = 0;
  else if (py >= field.height) py = field.height - 1;
  return field.data[(py * field.width + px) * 2 + channel];
}

/** Signed distance to the shore in metres at a world point: positive in the water. */
export function fieldShoreDistance(field, x, z) {
  return ((fieldSample(field, x, z, 0) - SHORE_ZERO) / SHORE_SCALE) * field.pixel;
}

/** Openness in metres at a world point (see the header). */
export function fieldFetch(field, x, z) {
  return (fieldSample(field, x, z, 1) / SHORE_SCALE) * field.pixel;
}
