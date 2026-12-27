/**
 * Кутафья башня (1516, the white crown 1685): 13.5 m, the low horseshoe before the Troitsky bridge, open to the sky. Dossier:
 * docs/style-msk/landmarks-kremlin.md §2.4; levels and bays measured on a photograph of 2026. A smooth white wall, red tapered
 * corbels under a scalloped white line, an arcade of paired white pilasters, red panels and double arches with a pendant, a white
 * baluster rail, a crest of shells and finials. Plan from OSM r3061015.
 *
 * Local frame: +z to Manezhnaya street (azimuth 285): the west portal; the bridge starts at the straight back. Both gates stand
 * open: the player walks from the street through the tower on to the bridge.
 */
import { palette, gateBlock, rect, rail, band, shaft, faces } from '../../../world/landmark/ext/msk-1H/kit.js';
import { towerMeta, FOOT } from '../../../world/landmark/ext/msk-1H/tower.js';

/** Corners of the wall, left to right seen from outside, a bay of the arcade on every side; the first is the front bay. */
const RIGHT = [[1.55, 12.55], [4.4, 11.95], [6.55, 9.75], [7.45, 6.85]];
const SIDE = [1, 2, 3, 4].map((i) => [7.45 + 0.05 * i, 6.85 - 3.08 * i]);
const BACK = 5, BX = 7.7, BZ = -8.55;
const HALF = [...RIGHT, ...SIDE, [BX, BZ]];
export const PLAN = [...HALF.slice().reverse().map((p) => [-p[0], p[1]]), ...HALF];
/** Portal and back gate: `w`, `h` of the opening. */
export const PORTAL = { w: 3.9, h: 4.8 }, REAR = { w: 3.6, h: 4.4 };
const THICK = 1.7;

export const meta = towerMeta({
  id: 'kutafya',
  name: 'Кутафья башня',
  at: [-500.633, -153.074],
  facing: 285,
  // the mapped gates are the model's own
  clear: [{ r: 15, props: ['gate'] }],
  height: 13.6,
  radius: 17,
  ids: [-3061015],
  flood: { color: '#FFD9A8', strength: 0.75 },
  studio: { detail: [4, 9, 10, 14, 30, 4] },
});

/** A white block with an open arched passage, its foot under the ground. */
function passage(g, P, b, top, o) {
  gateBlock(g, { ...P, brick: P.white, sunk: P.grey }, b, 0, top, { gw: o.w, gh: o.h });
  g.mat(P.white);
  shaft(g, b, FOOT, 0, { skip: [0, 2] });
  faces(g, b, (w) => { for (const s of [-1, 1]) g.quad([Math.min(s * o.w, s * w) / 2, FOOT, 0], [Math.max(s * o.w, s * w) / 2, FOOT, 0], [Math.max(s * o.w, s * w) / 2, 0, 0], [Math.min(s * o.w, s * w) / 2, 0, 0]); }, [0, 2]);
}

/** Every bay as `[a, b]`: round the horseshoe, then the straight back. */
function bays() {
  const L = [];
  for (let i = 0; i + 1 < PLAN.length; i++) L.push([PLAN[i], PLAN[i + 1]]);
  for (let i = 0; i < BACK; i++) L.push([[BX - (2 * BX * i) / BACK, BZ], [BX - (2 * BX * (i + 1)) / BACK, BZ]]);
  return L;
}

export function build(k, env) {
  const g = k.geo(env);
  const P = palette(k, { brick: '#B44C36' });
  const front = (PLAN.length - 2) / 2, all = bays(), rear = PLAN.length - 1 + 2;
  all.forEach(([a, b], i) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], w = Math.hypot(dx, dz);
    g.push().at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
    bay(g, P, w, i === front || i === rear ? 'gate' : i === front - 1 ? 'left' : i === front + 1 ? 'right' : i === rear - 1 ? 'rleft' : i === rear + 1 ? 'rright' : '');
    g.pop();
  });
  portal(g, P, k);
  // the back gate towards the bridge
  passage(g, P, rect(6.2, THICK + 0.3, 0, BZ + THICK / 2), 6.6, REAR);
  // the walk behind the arcade and the inner wall
  const inner = ringIn(THICK);
  if (!g.far) {
    const outer = PLAN, n = outer.length;
    g.mat(P.floor);
    for (let i = 0; i < n; i++) {
      const a = outer[i], b = outer[(i + 1) % n], c = inner[i], d = inner[(i + 1) % n];
      g.quad([a[0], 8.9, a[1]], [b[0], 8.9, b[1]], [d[0], 8.9, d[1]], [c[0], 8.9, c[1]]);
    }
    g.mat(P.white);
    for (let i = 0; i < n; i++) {
      const c = inner[i], d = inner[(i + 1) % n], gate = i === front || i === n - 1, y = gate ? 6.3 : 0;
      g.quad([d[0], y, d[1]], [c[0], y, c[1]], [c[0], 8.9, c[1]], [d[0], 8.9, d[1]]);
    }
  }
  return g;
}

/** The plan moved inside by `t` (convex, close enough at the corners). */
function ringIn(t) {
  const n = PLAN.length;
  return PLAN.map((p, i) => {
    const a = PLAN[(i + n - 1) % n], b = PLAN[(i + 1) % n];
    const nrm = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; };
    const m = nrm(a, p), q = nrm(p, b), x = m[0] + q[0], z = m[1] + q[1], s = Math.max(0.6, (x * x + z * z) / 2);
    return [p[0] - (x * t) / s, p[1] - (z * t) / s];
  });
}

function bay(g, P, w, kind) {
  const h = w / 2;
  // the white wall; the gates cut it
  const x0 = kind === 'right' ? 4.1 - 1.55 - h + 0.1 : kind === 'rright' ? -h + 1.55 : -h, x1 = kind === 'left' ? h - (4.1 - 1.55 + 0.1) : kind === 'rleft' ? h - 1.55 : h;
  const wall = (a, b, y0, y1) => b > a && g.quad([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0]);
  g.mat(P.white);
  if (kind === 'gate') wall(-h, h, 6.2, 8.35);
  else {
    wall(-h, h, 6.2, 8.35);
    wall(x0, x1, FOOT, 6.2);
  }
  const O = 0.5;
  if (g.far) {
    g.mat({ ...P.brick, pattern: 10, param: 105 }).quad([-h, 6.6, O * 0.4], [h, 6.6, O * 0.4], [h, 8.1, O], [-h, 8.1, O]);
    g.mat(P.white).box({ w: w + 0.3, h: 0.8, d: 0.9, y: 8.1, z: O - 0.4, open: '' });
    for (const s of [-1, 1]) g.box({ w: 0.75, h: 3.5, d: 0.5, x: s * (h - 0.35), y: 8.9, z: O - 0.3, open: 'b' });
    g.box({ w: w + 0.3, h: 0.5, d: 0.5, y: 12, z: O - 0.3, open: '' });
    g.extrude({ pts: [[-0.8, 12.5], [0.8, 12.5], [0.5, 13.1], [0, 13.3], [-0.5, 13.1]], z0: O - 0.4, z1: O });
    return;
  }
  // corbels: red wedges, wider and prouder upwards, a white scallop over every gap
  const n = 3, p = w / n;
  const wedge = g.part((q) => {
    q.mat(P.brick);
    const a = 0.2, b = 0.3;
    q.quad([-a, 6.6, 0.08], [a, 6.6, 0.08], [b, 7.95, O], [-b, 7.95, O]);
    q.quad([a, 6.6, 0.08], [a, 6.6, 0], [b, 7.95, 0], [b, 7.95, O]);
    q.quad([-a, 6.6, 0], [-a, 6.6, 0.08], [-b, 7.95, O], [-b, 7.95, 0]);
  });
  for (let i = 0; i < n; i++) g.put(wedge, -h + (i + 0.5) * p, 0, 0);
  g.mat(P.brick).box({ w: w + 0.42, h: 0.42, d: O, y: 7.9, z: O / 2, open: 'k' });
  g.mat(P.white);
  if (g.near) for (let i = 0; i <= n; i++) g.arch({ w: p * 0.62, thick: 0.13, depth: 0.12, x: -h + i * p, y: 7.86, z: O + 0.08, faces: 'fse', segments: 6 });
  g.box({ w: w + 0.5, h: 0.2, d: 0.72, y: 8.28, z: O - 0.24, open: '' }).box({ w: w + 0.42, h: 0.36, d: 0.6, y: 8.48, z: O - 0.24, open: '' }).box({ w: w + 0.56, h: 0.1, d: 0.76, y: 8.8, z: O - 0.24, open: '' });
  // the arcade: a slab 0.55 thick with an opening, paired pilasters outside
  const zf = O - 0.08, zb = zf - 0.55, half = 0.76, top = 12, w2 = w + 0.36, H2 = w2 / 2;
  const slab = [[-H2, 8.9], [-half, 8.9], [-half, 11.15]];
  if (g.near) for (const c of [-0.38, 0.38]) for (let i = 1; i <= 4; i++) slab.push([c - 0.38 * Math.cos((Math.PI * i) / 4), 11.15 + 0.38 * Math.sin((Math.PI * i) / 4)]);
  else slab.push([half, 11.15]);
  slab.push([half, 8.9], [H2, 8.9], [H2, top], [-H2, top]);
  g.mat(P.brick).extrude({ pts: slab, z0: zb, z1: zf });
  g.mat(P.white);
  if (g.near) {
    // white lining of the opening, the pendant
    for (const s of [-1, 1]) g.box({ w: 0.17, h: 2.25, d: 0.62, x: s * (half - 0.02), y: 8.9, z: zf - 0.27, open: 'tb' });
    g.lathe({ profile: [[0.02, 10.78], [0.13, 10.92], [0.06, 11.05], [0.16, 11.2], [0.16, 11.3]], z: zf - 0.2, segments: 6 });
    for (const c of [-0.38, 0.38]) g.arch({ w: 0.62, thick: 0.14, depth: 0.1, x: c, y: 11.15, z: zf + 0.09, faces: 'fe', segments: 6 });
  }
  for (const s of [-1, 1]) {
    const x = s * 1.05;
    if (g.near) {
      g.box({ w: 0.5, h: 0.45, d: 0.3, x, y: 8.9, z: zf + 0.15, open: 'kb' });
      for (let i = 0; i < 4; i++) g.box({ w: i & 1 ? 0.36 : 0.44, h: 0.6, d: i & 1 ? 0.2 : 0.26, x, y: 9.35 + i * 0.6, z: zf + 0.11, open: 'kb' });
      g.box({ w: 0.54, h: 0.25, d: 0.34, x, y: 11.75, z: zf + 0.16, open: 'k' });
      g.box({ w: 0.44, h: 0.42, d: 0.3, x, y: 12, z: zf + 0.14, open: 'k' });
    } else g.box({ w: 0.44, h: 3.5, d: 0.26, x, y: 8.9, z: zf + 0.12, open: 'kb' });
  }
  rail(g, P, { w: 1.4, h: 0.9, y: 8.9, z: zf - 0.1, pitch: 0.3, t: 0.2 });
  // the entablature: white lines, red between, a shell on top, finials over the pilasters
  g.box({ w: w2 + 0.14, h: 0.14, d: 0.72, y: 11.62, z: zf - 0.24, open: 'k' }).box({ w: w2 + 0.3, h: 0.16, d: 0.86, y: 12.38, z: zf - 0.24, open: '' });
  g.mat(P.brick).box({ w: w2, h: 0.4, d: 0.5, y: 12, z: zf - 0.26, open: '' });
  const r = 0.78;
  g.extrude({ pts: [[-r, 12.54], [r, 12.54], ...[1, 2, 3, 4, 5].map((i) => [r * Math.cos((Math.PI * i) / 6), 12.54 + 0.72 * Math.sin((Math.PI * i) / 6)])], z0: zf - 0.3, z1: zf - 0.06 });
  g.mat(P.white);
  g.sweepV({ path: Array.from({ length: g.near ? 9 : 5 }, (_, i) => { const t = Math.PI - (Math.PI * i) / (g.near ? 8 : 4); return [r * Math.cos(t), 12.54 + 0.72 * Math.sin(t)]; }), profile: [[-0.36, -0.02], [0.06, -0.02], [0.06, 0.14], [-0.36, 0.14]], z: zf - 0.02, caps: true });
  if (g.near) {
    for (const a of [-60, -30, 0, 30, 60]) {
      const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), z = zf - 0.03;
      g.quad([-0.03 * c, 12.6 + 0.03 * s, z], [0.03 * c, 12.6 - 0.03 * s, z], [s * 0.66 + 0.07 * c, 12.58 + c * 0.6 - 0.07 * s, z], [s * 0.66 - 0.07 * c, 12.58 + c * 0.6 + 0.07 * s, z]);
    }
    for (const s of [-1, 1]) g.lathe({ profile: [[0.16, 12.54], [0.16, 12.68], [0.07, 12.74], [0.19, 12.95], [0.17, 13.1], [0.05, 13.22], [0.1, 13.32], [0.02, 13.5]], x: s * 1.07, z: zf - 0.1, segments: 7 });
    g.lathe({ profile: [[0.09, 13.36], [0.13, 13.46], [0.02, 13.6]], z: zf - 0.14, segments: 6 });
  }
}

function portal(g, P, k) {
  const b = rect(8.2, 3.6, 0, 12.5), zf = 14.3, { w, h } = PORTAL;
  passage(g, P, b, 6.05, PORTAL);
  g.mat(P.eaves);
  // the green sheet roof leaning on the wall
  g.quad([-4.5, 6.2, zf + 0.4], [4.5, 6.2, zf + 0.4], [4.5, 6.75, 12.3], [-4.5, 6.75, 12.3]);
  g.quad([4.5, 6.05, zf + 0.4], [4.5, 6.05, 12.3], [4.5, 6.75, 12.3], [4.5, 6.2, zf + 0.4]).quad([-4.5, 6.05, 12.3], [-4.5, 6.05, zf + 0.4], [-4.5, 6.2, zf + 0.4], [-4.5, 6.75, 12.3]);
  g.quad([-4.5, 6.05, zf + 0.4], [4.5, 6.05, zf + 0.4], [4.5, 6.2, zf + 0.4], [-4.5, 6.2, zf + 0.4]);
  if (g.far) return;
  g.mat(P.white);
  band(g, b, 5.45, [[0, 0], [0.14, 0.05], [0.14, 0.2], [0.34, 0.45], [0.34, 0.6], [0, 0.6]]);
  g.push().at(0, 0, zf);
  // rusticated jambs, the arch of raised blocks with bosses
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) g.box({ w: i & 1 ? 1.45 : 1.6, h: 0.72, d: i & 1 ? 0.12 : 0.18, x: s * 3.2, y: 0.05 + i * 0.86, z: 0.07, open: 'k' });
    if (g.near) for (let i = 0; i < 5; i++) g.push().at(s * 3.2, 0.85 + i * 0.86, 0.12).rotZ(45).box({ w: 0.24, h: 0.24, d: 0.12, y: -0.12, open: 'k' }).pop();
  }
  g.arch({ w, thick: 0.62, depth: 0.2, y: h - w / 2, z: 0.2, faces: 'fse' });
  if (g.near) {
    for (let i = 0; i < 9; i++) {
      const t = (Math.PI * (i + 0.5)) / 9;
      g.push().at((w / 2 + 0.31) * Math.cos(t), h - w / 2 + (w / 2 + 0.31) * Math.sin(t), 0.2).ball({ r: 0.1, segments: 6, rings: 4 }).pop();
    }
    const n = 18;
    for (let i = 0; i < n; i++) g.box({ w: 0.2, h: 0.2, d: 0.2, x: -3.9 + (7.8 * (i + 0.5)) / n, y: 5.42, z: 0.22, open: 'k' });
    g.box({ w: 0.7, h: 0.95, d: 0.3, y: h + 0.02, z: 0.16, open: 'k' });
    // the lattice: fixed in the arch, two leaves swung in
    const bar = k.mat('iron', '#5B5F5E', { flood: 0.3 });
    g.mat(bar);
    const grid = (W, H0, H1, step) => {
      for (let x = -W / 2; x <= W / 2 + 0.01; x += step) g.box({ w: 0.05, h: H1 - H0, d: 0.05, x, y: H0 });
      for (let y = H0; y <= H1 + 0.01; y += step) g.box({ w: W, h: 0.05, d: 0.05, y });
    };
    for (let i = -4; i <= 4; i++) { const x = i * 0.4, top = h - w / 2 + Math.sqrt((w / 2) ** 2 - x * x); g.box({ w: 0.05, h: top - 2.85, d: 0.05, x, y: 2.85, z: -0.5 }); }
    for (const y of [2.85, 3.25, 3.65, 4.05, 4.4]) { const d = Math.max(0, y - (h - w / 2)), r = Math.sqrt((w / 2) ** 2 - d * d); g.box({ w: 2 * r, h: 0.05, d: 0.05, y, z: -0.5 }); }
    for (const s of [-1, 1]) {
      g.push().at(s * (w / 2 - 0.08), 0, -1.45).rotY(90);
      grid(1.8, 0.1, 2.75, 0.36);
      g.pop();
    }
  }
  g.pop();
}

export function collision(c) {
  const T = 8.9, n = PLAN.length, inner = ringIn(THICK), f = (n - 2) / 2;
  for (let i = 0; i < n; i++) {
    const a = PLAN[i], b = PLAN[(i + 1) % n], y = i === f || i === n - 1 ? 4.4 : FOOT;
    if (i === n - 1) {
      // the back: solid but for its gate
      const r = REAR.w / 2;
      c.wall(a, [r, a[1]], FOOT, T + 0.9).wall([-r, a[1]], b, FOOT, T + 0.9).wall([r, a[1]], [-r, a[1]], y, T + 0.9);
      c.wall([r, a[1]], [r, a[1] + THICK], FOOT, y).wall([-r, a[1] + THICK], [-r, a[1]], FOOT, y);
      c.wall([r, a[1] + THICK], inner[i], FOOT, T).wall(inner[0], [-r, a[1] + THICK], FOOT, T).wall([-r, a[1] + THICK], [r, a[1] + THICK], y, T);
    } else {
      c.wall(a, b, y, T + 0.9);
      c.wall(inner[i + 1], inner[i], y, T);
    }
    c.floor([a, b, inner[(i + 1) % n], inner[i]], T);
  }
  const r = PORTAL.w / 2, z0 = 14.3, z1 = 10.7;
  c.wall([-4.1, z0], [-r, z0], FOOT, 6.2).wall([r, z0], [4.1, z0], FOOT, 6.2).wall([-r, z0], [r, z0], 4.4, 6.2);
  c.wall([4.1, z0], [4.1, 11.9], FOOT, 6.2).wall([-4.1, 11.9], [-4.1, z0], FOOT, 6.2);
  c.wall([-r, z0], [-r, z1], FOOT, 4.4).wall([r, z1], [r, z0], FOOT, 4.4);
}
