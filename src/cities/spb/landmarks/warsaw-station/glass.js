/**
 * The coloured glass in the portal of the Warsaw Station. The arch was a blind niche with a statue of Lenin from 1949 until the
 * rebuilding of the 2000s; since then it is glazed. Known only from two street photographs of 2023 (KartaView, some 190 px of
 * portal): a green sunburst in the round head, a dark beam across the springing, under it a coloured picture: pale on top, yellow and
 * ochre down the left side, a red band at the right, blue-green below it, a yellow-green patch over a dark foot. What the picture
 * shows cannot be made out: the leaded pieces here only repeat its fields of colour [E].
 *
 * Drawn in the current frame: x = 0 the axis, z = 0 the plane of the glass, y as in the model.
 */
import { hash32 } from '../../../../core/rng.js';

/** Rows of the picture from the foot to the beam: up to this share of the height, colours from left to right with their right edge. */
const FIELDS = [
  [0.09, [[1, '#27302E']]],
  [0.2, [[0.32, '#4E5030'], [0.68, '#AEB05A'], [1, '#55663F']]],
  [0.36, [[0.2, '#7E7038'], [0.4, '#6E6A44'], [0.55, '#3F7C8E'], [0.68, '#2D5566'], [1, '#4A8C9C']]],
  [0.56, [[0.18, '#A98A3E'], [0.36, '#86733C'], [0.56, '#5C9DAC'], [0.66, '#33606F'], [1, '#5597A6']]],
  [0.68, [[0.3, '#C79A42'], [0.5, '#A66A3C'], [0.78, '#A8453F'], [1, '#8E3A40']]],
  [0.8, [[0.34, '#D2A54C'], [0.6, '#BF7B45'], [1, '#B4605A']]],
  [1, [[0.3, '#B9B49C'], [0.66, '#A9B0AE'], [1, '#BFA39C']]],
];

/** Colour of the picture at `u` (left to right) and `v` (foot to beam), both 0..1. */
export function pictureColor(u, v) {
  const row = FIELDS.find((r) => v <= r[0]) || FIELDS[FIELDS.length - 1];
  return (row[1].find((c) => u <= c[0]) || row[1][row[1].length - 1])[1];
}

const LIGHT = 1.3;

/**
 * @param {import('../../../../world/landmark/kit/geo.js').Geo} g
 * @param {Object} k the kit
 * @param {{r: number, foot: number, spring: number, bar: Object}} o half width of the arch, foot of the glass, springing line, metal
 */
export function portalGlass(g, k, o) {
  const { r, foot, spring, bar } = o, K = k.KIND, beam = spring - 0.42;
  const pane = (c) => k.mat(K.glazed, k.mix(c, '#1B2224', 0.12), { flood: LIGHT });
  // the picture: leaded pieces with uneven corners
  const cols = g.near ? 14 : g.mid ? 6 : 3, rows = g.near ? 17 : g.mid ? 7 : 4, W = 2 * r, H = beam - foot;
  const at = (i, j) => {
    const n = hash32(i * 131 + j * 7919 + 77), jx = (n & 255) / 255 - 0.5, jy = ((n >> 8) & 255) / 255 - 0.5, inside = i > 0 && i < cols, mid = j > 0 && j < rows;
    return [-r + (W * (i + (g.near && inside ? jx * 0.55 : 0))) / cols, foot + (H * (j + (g.near && mid ? jy * 0.55 : 0))) / rows];
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const n = hash32(i * 7 + j * 263 + 5), c = pictureColor((i + 0.5) / cols, (j + 0.5) / rows), t = ((n & 255) / 255 - 0.5) * (g.near ? 0.34 : 0.1);
    const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    g.mat(pane(t < 0 ? k.mix(c, '#20282A', -t) : k.mix(c, '#E8E2C8', t))).quad(...q.map((p) => [p[0], p[1], 0]));
  }
  // the sunburst: a dark green ground, nine petals, a half disc at the springing
  const n = g.seg(26, 14, 8), arc = (R, a0 = 0, a1 = Math.PI, m = n) => { const p = []; for (let i = 0; i <= m; i++) { const a = a0 + ((a1 - a0) * i) / m; p.push([R * Math.cos(a), spring + R * Math.sin(a)]); } return p; };
  const flat = (pts, z) => g.face(pts.map((p) => [p[0], p[1], z]));
  g.mat(pane('#35605A'));
  flat([[-r, beam], [r, beam], ...arc(r)], 0);
  if (!g.far) {
    const N = 9, step = Math.PI / N;
    for (let i = 0; i < N; i++) {
      const a = step * (i + 0.5), c = Math.cos(a), s = Math.sin(a), P = (t, w) => [t * c - w * s, spring + t * s + w * c];
      const w0 = 0.2, w1 = 0.4 * (r / 3.17), R1 = r * 0.74, tip = [];
      for (let j = 0; j <= 6; j++) { const b = -Math.PI / 2 + (Math.PI * j) / 6; tip.push(P(R1 + w1 * Math.cos(b), w1 * Math.sin(b))); }
      g.mat(pane(i % 2 ? '#8FB59C' : '#79A58C'));
      flat([P(0.75, w0), P(0.75, -w0), ...tip], 0.012);
    }
    g.mat(pane('#5E8E7E'));
    flat(arc(0.8, 0, Math.PI, g.seg(12, 8)), 0.02);
  }
  if (g.far) return;
  // leads and bars
  g.mat(bar);
  g.box({ w: W, h: 0.42, d: 0.22, y: beam, z: 0.06, open: 'k' });
  g.box({ w: W, h: 0.2, d: 0.16, y: foot, z: 0.05, open: 'k' });
  for (const x of [-r / 2, 0, r / 2]) g.box({ w: 0.07, h: H, d: 0.1, x, y: foot, z: 0.04, open: 'ktb' });
  for (const t of [1 / 3, 2 / 3]) g.box({ w: W, h: 0.06, d: 0.09, y: foot + H * t, z: 0.04, open: 'klr' });
  if (!g.near) return;
  const lead = (a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ox = (-dy / l) * w, oy = (dx / l) * w; g.quad([a[0] - ox, a[1] - oy, 0.026], [b[0] - ox, b[1] - oy, 0.026], [b[0] + ox, b[1] + oy, 0.026], [a[0] + ox, a[1] + oy, 0.026]); };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    if (i < cols && j > 0 && j < rows) lead(at(i, j), at(i + 1, j), 0.014);
    if (j < rows && i > 0 && i < cols) lead(at(i, j), at(i, j + 1), 0.014);
  }
  for (let i = 0; i <= 9; i++) { const a = (Math.PI * i) / 9, c = Math.cos(a), s = Math.sin(a); if (i > 0 && i < 9) lead([0.8 * c, spring + 0.8 * s], [r * c, spring + r * s], 0.022); }
  for (const R of [0.8, r * 0.9]) { const p = arc(R); for (let i = 0; i < n; i++) lead(p[i + 1], p[i], 0.02); }
}
