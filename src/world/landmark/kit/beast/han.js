/**
 * The six Chinese characters cut into the plinths of the Shi-Tsza, 大清光緒三十 ("of the Great Qing, of the reign of Guangxu, the thirtieth ..."),
 * read off a photograph of the plinth: strokes as open polylines in a unit square, y up. No font of the project holds them.
 */
export const HAN = {
  大: [[0.08, 0.62, 0.92, 0.62], [0.5, 0.95, 0.5, 0.62, 0.36, 0.3, 0.08, 0.05], [0.52, 0.6, 0.68, 0.28, 0.94, 0.05]],
  清: [[0.12, 0.9, 0.2, 0.82], [0.05, 0.66, 0.14, 0.58], [0.06, 0.08, 0.22, 0.4], [0.34, 0.88, 0.94, 0.88], [0.4, 0.74, 0.88, 0.74], [0.3, 0.6, 0.98, 0.6], [0.64, 0.97, 0.64, 0.6], [0.44, 0.5, 0.42, 0.15, 0.36, 0.04], [0.44, 0.5, 0.84, 0.5, 0.84, 0.08, 0.76, 0.06], [0.44, 0.36, 0.84, 0.36], [0.44, 0.22, 0.84, 0.22]],
  光: [[0.5, 0.97, 0.5, 0.58], [0.22, 0.88, 0.32, 0.7], [0.8, 0.9, 0.68, 0.7], [0.06, 0.56, 0.94, 0.56], [0.36, 0.56, 0.32, 0.28, 0.08, 0.05], [0.62, 0.56, 0.62, 0.14, 0.7, 0.08, 0.92, 0.08, 0.94, 0.24]],
  緒: [[0.24, 0.95, 0.1, 0.76, 0.26, 0.74], [0.34, 0.82, 0.08, 0.52, 0.36, 0.56], [0.22, 0.5, 0.22, 0.06], [0.1, 0.36, 0.05, 0.16], [0.32, 0.38, 0.38, 0.2], [0.48, 0.82, 0.86, 0.82], [0.66, 0.96, 0.66, 0.62], [0.42, 0.62, 0.98, 0.62], [0.92, 0.9, 0.42, 0.36], [0.54, 0.44, 0.54, 0.05, 0.86, 0.05, 0.86, 0.44, 0.54, 0.44], [0.54, 0.25, 0.86, 0.25]],
  三: [[0.16, 0.86, 0.84, 0.86], [0.22, 0.5, 0.78, 0.5], [0.06, 0.1, 0.94, 0.1]],
  十: [[0.06, 0.55, 0.94, 0.55], [0.5, 0.95, 0.5, 0.05]],
};

/**
 * Characters side by side, centred on x = 0, their feet on y = 0, standing off the plane z = 0: every stroke a low ridge that takes the light
 * on one flank and the shade on the other.
 * @param {import('../geo.js').Geo} g
 * @param {string} text characters of `HAN`, in the order they stand from left to right
 * @param {{h: number, pitch: number, r?: number, deep?: number}} o height, step from one to the next, half the width and the height of a stroke
 */
export function drawHan(g, text, o) {
  const { h, pitch, r = h * 0.045, deep = h * 0.05 } = o;
  [...text].forEach((ch, i) => {
    const x0 = (i - (text.length - 1) / 2) * pitch - h / 2;
    for (const s of HAN[ch] || []) for (let k = 0; k + 3 < s.length; k += 2) {
      const ax = x0 + s[k] * h, ay = s[k + 1] * h, bx = x0 + s[k + 2] * h, by = s[k + 3] * h, l = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / l) * r, ny = ((bx - ax) / l) * r, ex = ((bx - ax) / l) * r * 0.6, ey = ((by - ay) / l) * r * 0.6;
      const A = [ax - ex, ay - ey], B = [bx + ex, by + ey];
      g.quad([A[0] - nx, A[1] - ny, 0], [B[0] - nx, B[1] - ny, 0], [B[0], B[1], deep], [A[0], A[1], deep]);
      g.quad([A[0], A[1], deep], [B[0], B[1], deep], [B[0] + nx, B[1] + ny, 0], [A[0] + nx, A[1] + ny, 0]);
    }
  });
}
