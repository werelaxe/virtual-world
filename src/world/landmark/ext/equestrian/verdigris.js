/**
 * The skin of an old bronze under the open sky, laid on a baked sculpture vertex by vertex: brown-black where it is dry and
 * handled, and the turquoise only where water stands and runs - on what lies open to the rain, down the edges of folds, on the
 * parts the sculptor's photographs show green. One colour for the whole cast would tint all of it alike.
 *
 * Draw the cast in `KIND.patina`: a skin of oxides is dull and scatters light. `KIND.bronze` is bare metal, which only mirrors
 * the sky: this dark, and on the side turned from the sun, a black cut-out in the city.
 */
import { KIND } from '../../mats.js';
import { noise3, smooth } from '../../kit/figure/mesh.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a + (b - a) * t;
/** The material greens the folds of patina (material.js: x 0.75, 1.15, 1.05 in the deepest); here they are to stay brown: undo it. */
const UNFOLD = [0.75, 1.15, 1.05];

/**
 * Colour the vertices from `from` to the last one of `g` (call it right after `drawSculpt`).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {number} from `g.nv` before the sculpture was drawn
 * @param {Object} o
 * @param {string} [o.dark] the metal in the hollows and in the shade of the rain
 * @param {string} [o.worn] where it stands out and is rubbed
 * @param {string} [o.green] the verdigris
 * @param {number} [o.edge] 0..1 how much of it lies on what faces the sky
 * @param {number} [o.run] 0..1 how much of it runs down the steep sides in streaks
 * @param {number} [o.scale] patches per metre (1.6)
 * @param {(x: number, y: number, z: number) => number} [o.where] 0..1: parts that are green all over (model frame)
 */
export function verdigris(g, from, o = {}) {
  const dark = rgb(o.dark || '#2B2620'), worn = rgb(o.worn || '#4A4236'), green = rgb(o.green || '#5E9486');
  const edge = o.edge === undefined ? 0.5 : o.edge, run = o.run === undefined ? 0.3 : o.run, s = o.scale || 1.6, P = g.pos, N = g.nrm, c = g.col;
  for (let i = from; i < g.nv; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], up = N[i * 3 + 1], k = i * 4, open = c[k + 3] / 255; // (1 = nothing shades it)
    const patch = noise3(x * s + 5, y * s, z * s), grain = noise3(x * s * 5, y * s * 5 + 9, z * s * 5), streak = noise3(x * s * 4.5, y * s * 0.55 + 3, z * s * 4.5);
    const rub = smooth(0.62, 0.98, open) * (0.3 + 0.5 * Math.max(0, up) + 0.35 * grain);
    let v = edge * smooth(0.25, 0.85, up) * smooth(0.38, 0.72, 0.6 * patch + 0.4 * grain) * smooth(0.55, 0.85, open)
      + run * smooth(0.52, 0.78, streak) * smooth(0.35, 0.6, patch) * (0.5 + 0.5 * open) * (1 - 0.6 * Math.abs(up));
    if (o.where) { const w = o.where(x, y, z); if (w > 0) v = Math.max(v, w * (0.1 + 0.6 * grain + 0.25 * patch + 0.4 * smooth(0.4, 0.7, streak)) * (0.45 + 0.55 * open)); }
    v = v < 0 ? 0 : v > 0.92 ? 0.92 : v;
    const m = 0.86 + 0.28 * patch, fold = g.mt[k] === KIND.patina ? Math.min(1, (1 - open) * 1.5) * (1 - v) : 0;
    for (let q = 0; q < 3; q++) c[k + q] = Math.max(0, Math.min(255, Math.round(mix(mix(dark[q], worn[q], rub) * m, green[q] * (0.7 + 0.3 * open), v) * mix(1, UNFOLD[q], fold) ** (-1 / 2.2))));
  }
}

/** A `where` for `verdigris`: 1 within `r` of a line of points, fading out over the next `soft` metres. */
export function alongLine(pts, r, soft = 0.12) {
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of pts) { lo = lo.map((v, k) => Math.min(v, p[k] - r - soft)); hi = hi.map((v, k) => Math.max(v, p[k] + r + soft)); }
  return (x, y, z) => {
    if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) return 0;
    let best = Infinity;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l));
      best = Math.min(best, Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t));
    }
    return 1 - smooth(r, r + soft, best);
  };
}

/**
 * Marble that has stood in the rain under bronze: tint the vertices from `from` by `amount(x, y, z)` 0..1 towards `tint`, broken into
 * runs down the wall (the wall needs vertices to carry them: a few courses in its height).
 */
export function stained(g, from, tint, amount) {
  const t = rgb(tint), P = g.pos, c = g.col;
  for (let i = from; i < g.nv; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = amount(x, y, z), k = i * 4;
    if (a <= 0) continue;
    const v = Math.min(0.85, a * (0.35 + 1.3 * smooth(0.35, 0.75, noise3(x * 3.1 + 2, y * 0.35, z * 3.1))));
    for (let q = 0; q < 3; q++) c[k + q] = Math.round(mix(c[k + q], t[q], v));
  }
}
