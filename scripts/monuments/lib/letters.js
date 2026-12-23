/**
 * Raised letters for a bronze plate, as fields of clay: the upright Roman capitals of the middle of the nineteenth century, thick stems, thin hairs
 * and flat serifs. A letter is drawn in a box one unit high: `[kind, ...]` strokes; `word` sets them side by side.
 */
import { box, tube, union } from '../../horse-tamers/lib/sdf.js';

const bar = (x0, y0, x1, y1) => ['b', x0, y0, x1, y1], line = (r, ...p) => ['l', r, p];
const stem = (x, w = 0.15) => [bar(x, 0, x + w, 1), bar(x - 0.07, 0, x + w + 0.07, 0.05), bar(x - 0.07, 0.95, x + w + 0.07, 1)];
const arc = (cx, cy, rx, ry, a0, a1, r0, r1) => { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12, a = (a0 + (a1 - a0) * t) * Math.PI / 180; p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a), r0 + (r1 - r0) * Math.sin(Math.PI * t)]); } return ['c', p]; };
const GLYPHS = {
  К: [0.72, ...stem(0.08), line(0.03, [0.22, 0.46], [0.5, 0.94]), bar(0.42, 0.95, 0.66, 1), line(0.068, [0.32, 0.6], [0.6, 0.06]), bar(0.48, 0, 0.72, 0.05)],
  Р: [0.68, ...stem(0.08), arc(0.27, 0.715, 0.3, 0.255, 90, -90, 0.025, 0.075), bar(0.2, 0.93, 0.32, 0.99), bar(0.2, 0.44, 0.32, 0.485)],
  Ы: [0.98, ...stem(0.08), arc(0.27, 0.27, 0.27, 0.245, 90, -90, 0.025, 0.072), bar(0.2, 0.5, 0.32, 0.545), bar(0.2, 0, 0.32, 0.05), ...stem(0.74)],
  Л: [0.8, ...stem(0.55), bar(0.26, 0.95, 0.7, 1), line(0.035, [0.34, 0.95], [0.28, 0.5], [0.2, 0.14], [0.1, 0.06]), ['c', [[0.1, 0.09, 0.055], [0.11, 0.09, 0.055]]]],
  О: [0.78, arc(0.38, 0.5, 0.26, 0.45, 90, 270, 0.03, 0.075), arc(0.38, 0.5, 0.26, 0.45, 90, -90, 0.03, 0.075)],
  В: [0.74, ...stem(0.08), arc(0.27, 0.745, 0.25, 0.225, 90, -90, 0.025, 0.068), arc(0.27, 0.275, 0.3, 0.25, 90, -90, 0.025, 0.075), bar(0.2, 0.94, 0.32, 0.995), bar(0.2, 0.5, 0.32, 0.54), bar(0.2, 0.005, 0.32, 0.055)],
  У: [0.74, line(0.07, [0.17, 0.94], [0.4, 0.36]), bar(0.03, 0.95, 0.33, 1), line(0.03, [0.6, 0.94], [0.4, 0.36], [0.28, 0.1], [0.17, 0.045]), bar(0.47, 0.95, 0.72, 1), ['c', [[0.16, 0.08, 0.055], [0.17, 0.08, 0.055]]]],
  1: [0.42, bar(0.15, 0, 0.29, 1), bar(0.06, 0, 0.38, 0.05), line(0.03, [0.16, 0.93], [0.05, 0.84])],
  8: [0.6, arc(0.29, 0.745, 0.17, 0.215, 0, 360, 0.05, 0.05), arc(0.29, 0.27, 0.21, 0.235, 0, 360, 0.055, 0.055)],
  5: [0.58, line(0.03, [0.14, 0.95], [0.11, 0.54]), bar(0.12, 0.88, 0.48, 0.99), arc(0.25, 0.3, 0.23, 0.27, 125, -135, 0.035, 0.07)],
};
/**
 * @param {string} text @param {{x: number, y: number, z: number, h: number, w?: number, deep?: number}} o the middle of the foot of the word on the plate, height of the letters, width it is
 *   set to, how far it stands out
 */
export function word(text, { x, y, z, h, w = 0, deep = 0.012 }) {
  const G = [...text].map((c) => GLYPHS[c]), adv = G.reduce((s, g) => s + g[0] + 0.05, -0.05), sx = w ? w / adv : h, P = [];
  let at = x - (adv * sx) / 2;
  for (const g of G) {
    for (const s of g.slice(1)) {
      if (s[0] === 'b') P.push(box([at + ((s[1] + s[3]) / 2) * sx, y + ((s[2] + s[4]) / 2) * h, z + deep / 2], [((s[3] - s[1]) / 2) * sx, ((s[4] - s[2]) / 2) * h, deep / 2 + 0.002], 0.0012));
      else { const p = s[0] === 'l' ? s[2].map(([a, b]) => [a, b, s[1]]) : s[1]; P.push(tube(p.map(([a, b, r]) => [at + a * sx, y + b * h, z + deep * 0.45, r * h]), { flat: Math.min(1, (deep * 0.62) / (0.07 * h)), up: [0, 0, 1] })); }
    }
    at += (g[0] + 0.05) * sx;
  }
  return union(0.001, ...P);
}
