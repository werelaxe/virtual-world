/**
 * Signed distance fields of glyphs (DOM-free, pure).
 *
 * The method of Mapbox's TinySDF (BSD-2-Clause, re-implemented here): the antialiased coverage of a rendered
 * glyph gives each edge pixel a sub-pixel distance to the outline, then the exact Euclidean distance transform
 * of Felzenszwalb and Huttenlocher spreads it over the cell, once for the outside and once for the inside.
 *
 * Encoding: byte = 255 · clamp(0.5 + d / (2 · radius)), d in pixels, positive inside. The outline is at 127.5,
 * so a shader keeps the fragments with `sample >= 0.5`.
 */

const INF = 1e20;

/**
 * One-dimensional squared distance transform of `grid` along a line (in place).
 * @param {Float64Array} grid
 * @param {number} offset index of the first sample
 * @param {number} stride step between samples
 * @param {number} length samples on the line
 * @param {Float64Array} f scratch, length >= length
 * @param {Uint16Array} v scratch, length >= length
 * @param {Float64Array} z scratch, length >= length + 1
 */
function edt1d(grid, offset, stride, length, f, v, z) {
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 0; q < length; q++) f[q] = grid[offset + q * stride];
  let k = 0;
  for (let q = 1; q < length; q++) {
    let s;
    for (;;) {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
      if (s <= z[k] && k > 0) k--;
      else if (s <= z[k]) {
        k = -1;
        break;
      } else break;
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < length; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    const qr = q - r;
    grid[offset + q * stride] = f[r] + qr * qr;
  }
}

/** Two-dimensional squared Euclidean distance transform of a w × h grid, in place. */
function edt2d(grid, w, h, f, v, z) {
  for (let x = 0; x < w; x++) edt1d(grid, x, w, h, f, v, z);
  for (let y = 0; y < h; y++) edt1d(grid, y * w, 1, w, f, v, z);
}

/**
 * Signed distance field of a coverage image.
 * @param {ArrayLike<number>} alpha coverage per pixel, 0..255 (for example the alpha channel of a canvas)
 * @param {number} w @param {number} h
 * @param {number} radius distance in pixels that maps to the ends of the byte range
 * @param {Uint8Array} [out] w · h bytes
 * @param {number} [stride] step between alpha samples (4 for RGBA image data, reading the alpha byte from
 *   `alphaOffset`)
 * @param {number} [alphaOffset]
 * @returns {Uint8Array}
 */
export function sdfFromAlpha(alpha, w, h, radius, out, stride = 1, alphaOffset = 0) {
  const n = w * h;
  const res = out || new Uint8Array(n);
  const outer = new Float64Array(n);
  const inner = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = alpha[i * stride + alphaOffset] / 255;
    if (a >= 1) {
      outer[i] = 0;
      inner[i] = INF;
    } else if (a <= 0) {
      outer[i] = INF;
      inner[i] = 0;
    } else {
      const d = 0.5 - a;
      outer[i] = d > 0 ? d * d : 0;
      inner[i] = d < 0 ? d * d : 0;
    }
  }
  const m = Math.max(w, h);
  const f = new Float64Array(m);
  const v = new Uint16Array(m);
  const z = new Float64Array(m + 1);
  edt2d(outer, w, h, f, v, z);
  edt2d(inner, w, h, f, v, z);
  for (let i = 0; i < n; i++) {
    const d = Math.sqrt(inner[i]) - Math.sqrt(outer[i]);
    const b = Math.round(255 * (0.5 + d / (2 * radius)));
    res[i] = b < 0 ? 0 : b > 255 ? 255 : b;
  }
  return res;
}
