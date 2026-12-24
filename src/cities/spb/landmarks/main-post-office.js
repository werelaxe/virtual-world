/**
 * The Main Post Office, Pochtamtskaya 9 (Nikolai Lvov, 1782–1789; portico and rusticated ground floor 1801–1803) with the gallery
 * over the street that Albert Cavos threw across to the house opposite in 1859. Dossier: docs/style/landmarks.md §4.4 (row `main-post-office`).
 *
 * A block of 71 × 108 m: rough yellow blocks round arched windows below, two rows of windows between white pilasters above, towards
 * Pochtamtskaya a portico of four Tuscan columns on three portals. The gallery carries five arched windows, the world clock and
 * the word «ПОЧТАМТЪ»; carts and cars pass under its basket arch, people beside it.
 *
 * The front to Pochtamtskaya and the corner to Pochtamtsky lane follow photographs of 1900–2020; the back street, the rest of the lane,
 * the roof and the glass roof of the hall repeat them or are guesses [E].
 *
 * Local frame: +z = out of the portico onto Pochtamtskaya, +x = right along it (towards St Isaac's Square).
 */
import { onRun } from '../../../world/landmark/ext/south-west/common.js';
import { PARTY, RING, YARD, Y, at, facing, streetLine } from './main-post-office/plan.js';
import { farFronts, fronts } from './main-post-office/fronts.js';
import { G, gallery } from './main-post-office/gallery.js';

export const meta = {
  id: 'main-post-office',
  name: 'Главный почтамт',
  replaces: [-1102506, 148613748],
  at,
  facing,
  ground: 'curb',
  radius: 74,
  height: 17.6,
  midTo: 600, // low, in narrow streets: a silhouette from here on
  flood: { color: '#FFE4B8', strength: 0.4 },
  glass: { use: 'state', look: [18, 11, 16, 14] },
  studio: { detail: [-16, 6, 58, 20, 62, 4] },
};

function materials(k) {
  const K = k.KIND, T = k.PATTERN;
  return {
    wall: k.mat(K.plaster, '#DFBF8A'),
    joint: k.mat(K.plaster, '#E2D4B6'),
    block: k.mat(K.porous, '#C9A772'),
    blockFlat: k.mat(K.plaster, '#CDAD7C', { pattern: T.ashlar, param: 46 }),
    pale: k.mat(K.plaster, '#E2CDA2'),
    trim: k.mat(K.plaster, '#EAE1D0'),
    panel: k.mat(K.plaster, '#D3C0A4'),
    granite: k.mat(K.porous, '#C2AB95'),
    base: k.mat(K.stone, '#85837F'),
    frame: k.mat(K.wood, '#453A31'),
    door: k.mat(K.wood, '#4A3323'),
    pipe: k.mat(K.flat, '#C3A574'),
    metal: k.mat(K.roof, '#8F9597', { flood: 0.3 }),
    roof: k.mat(K.roof, '#7C8485', { pattern: T.seams, param: 60, flood: 0.15 }),
    glazing: k.mat(K.roof, '#A9BCC2', { pattern: T.seams, param: 90, flood: 0.3 }),
    yard: k.mat(K.plaster, '#CDB48A'),
    chimney: k.mat(K.plaster, '#BFA98A'),
    dial: k.mat(K.flat, '#C9D6DE', { flood: 1.2 }),
    ink: k.mat(K.flat, '#1F2A3C', { flood: 1.2 }),
    gilt: k.mat(K.flat, '#C79E45'),
    white: k.mat(K.flat, '#F4F2EE', { flood: 1.3 }),
    blue: k.mat(K.flat, '#3B3A8C', { flood: 1.3 }),
  };
}

const D = 5.8;
/** The ridge runs round the block `D` metres behind the walls, the inner slopes fall to a flat roof round yard and hall. */
const box = (d) => ({ x0: -33.7 + d, x1: 35.7 - d, z0: -54.2 + d, z1: 51.3 - d });

function roof(g, M) {
  const V = (p, y) => [p[0], y, p[1]], eaves = [...streetLine(0.42), PARTY[1]], n = eaves.length, R = box(D), I = box(2 * D), low = Y.eave - 0.5;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // every corner of the outline has its foot on the ridge; the party wall in the west slopes like the rest
  const foot = (p, s) => (s === 'S' ? [clamp(p[0], R.x0, R.x1), R.z1] : s === 'E' ? [R.x1, clamp(p[1], R.z0, R.z1)] : s === 'N' ? [clamp(p[0], R.x0, R.x1), R.z0] : [R.x0, clamp(p[1], R.z0, R.z1)]);
  const sideOf = (i) => (i < 9 ? 'S' : i < 18 ? 'E' : i < 27 ? 'N' : 'W');
  g.mat(M.roof);
  for (let i = 0; i < n; i++) {
    const a = eaves[i], b = eaves[(i + 1) % n], s = sideOf(i), p = foot(a, s), q = foot(b, s);
    const u = (v) => (s === 'S' ? v[0] : s === 'N' ? -v[0] : s === 'E' ? -v[1] : v[1]);
    const tri = (A, B, C, uv) => g.face([A, B, C], { uv });
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.3) { tri(V(a, Y.eave), V(b, Y.eave), V(p, Y.ridge)); tri(V(b, Y.eave), V(a, Y.eave), V(p, Y.ridge)); continue; }
    g.quad(V(a, Y.eave), V(b, Y.eave), V(q, Y.ridge), V(p, Y.ridge), [[u(a), 0], [u(b), 0], [u(q), 0], [u(p), 0]]);
  }
  const ring = (c) => [[c.x0, c.z1], [c.x1, c.z1], [c.x1, c.z0], [c.x0, c.z0]], rr = ring(R), ii = ring(I);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, l = i % 2 ? 1 : 0;
    g.quad(V(ii[j], low), V(ii[i], low), V(rr[i], Y.ridge), V(rr[j], Y.ridge), [[ii[j][l], 0], [ii[i][l], 0], [rr[i][l], 0], [rr[j][l], 0]]);
  }
  g.mat(M.metal).prism({ pts: ii, holes: [YARD], y0: low - 0.3, y1: low, top: true, bottom: false, sides: false });
  // the yard, the blank wall to the neighbours
  g.mat(M.yard);
  const court = YARD.slice().reverse(), st = (h, w) => ({ h, mat: M.yard, window: { w: 1.2, h: w, sill: (h - w) * 0.45 } });
  g.withLod('far', () => g.facade({ path: area(court) > 0 ? court : YARD, closed: true, y: -0.1, bay: 3.2, storeys: [st(5.2, 2.4), st(4.6, 2.4), st(low - 9.7, 1.3)], trimMat: M.yard }));
  g.mat(M.yard);
  for (let i = 0; i < 2; i++) onRun(g, PARTY[i], PARTY[i + 1], (l) => g.quad([0, -0.2, 0], [l, -0.2, 0], [l, Y.eave + 0.2, 0], [0, Y.eave + 0.2, 0]));
  // the glass roof of the public hall behind the portico
  const h = { x0: -11.5, x1: 14.4, z0: -9, z1: 30 }, c = (h.x0 + h.x1) / 2, w = low + 1.1, t = low + 4.6;
  g.mat(M.yard).box({ w: h.x1 - h.x0, h: 1.1, d: h.z1 - h.z0, x: c, y: low, z: (h.z0 + h.z1) / 2, open: 'tb' });
  g.mat(M.glazing).quad([h.x0, w, h.z0], [h.x0, w, h.z1], [c, t, h.z1], [c, t, h.z0], [[0, 0], [39, 0], [39, 0], [0, 0]]);
  g.quad([h.x1, w, h.z1], [h.x1, w, h.z0], [c, t, h.z0], [c, t, h.z1], [[0, 0], [39, 0], [39, 0], [0, 0]]);
  g.mat(M.yard).face([[h.x0, w, h.z1], [h.x1, w, h.z1], [c, t, h.z1]]);
  g.face([[h.x1, w, h.z0], [h.x0, w, h.z0], [c, t, h.z0]]);
  if (g.far) return;
  for (const [x, z, a] of [[-28, 44.6, 0], [-14, 46.4, 0], [-9, 46.4, 0], [13.5, 46.4, 0], [21, 46.4, 0], [30.8, 34, 90], [30.8, 22, 90], [30.8, -2, 90], [30.8, -20, 90], [30.8, -34, 90], [15, -49.3, 0], [-1.5, -49.3, 0], [-18, -49.3, 0], [-28.8, 20, 90], [-28.8, -14, 90]]) {
    g.push().at(x, Y.ridge - 1.6, z).rotY(a);
    g.mat(M.chimney).box({ w: 1.5, h: 2.75, d: 0.75, open: 'b' });
    g.mat(M.metal).box({ w: 1.7, h: 0.12, d: 0.95, y: 2.75 });
    g.pop();
  }
}

const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);

export function build(k, env) {
  const g = k.geo(env), M = materials(k);
  if (g.far) farFronts(g, k, M);
  else fronts(g, k, M);
  roof(g, M);
  gallery(g, k, { ...M, wall: M.pale }); // the gallery is painted paler than the house
  if (g.near) {
    // the plate of the street on the corner
    onRun(g, RING[8], RING[9], (l) => {
      g.plaque({ w: 1.15, h: 0.34, x: l - 0.95, y: 3.05, z: 0.08, mat: M.white, border: 0.02, textMat: M.blue, textH: 0.12, font: 'sans', text: 'Почтамтская улица' });
      g.plaque({ w: 0.42, h: 0.34, x: l - 0.95, y: 3.45, z: 0.08, mat: M.white, border: 0.02, textMat: M.blue, textH: 0.22, font: 'sans', text: '9' });
    });
  }
  return g;
}

export function collision(c) {
  const ring = [...RING, PARTY[1]];
  c.ring(ring, 0, Y.eave);
  c.ring(YARD, 0, Y.eave - 0.5, { inside: true });
  c.floor(ring, Y.eave, [YARD]);
  // the gallery: four piers, the storey over the arch
  const x = -22.715 - G.deep / 2, z = (s) => 70.92 - s, { r } = G.arch;
  for (const [a, b] of [[0, G.walks[0][0]], [G.walks[0][1], G.c - r], [G.c + r, G.walks[1][0]], [G.walks[1][1], G.len]]) c.box({ w: G.deep, h: G.floor, d: b - a, x, y: 0, z: z((a + b) / 2) });
  c.box({ w: G.deep, h: G.roof - G.arch.crown, d: G.len, x, y: G.arch.crown, z: z(G.len / 2) });
}
