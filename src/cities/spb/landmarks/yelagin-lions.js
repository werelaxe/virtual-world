/**
 * Львы Елагина дворца: the terrace before the western front of Yelagin Palace (Carlo Rossi, 1818-1822), its stairs and
 * carriage ramps, and on two low blocks at the foot of the stairs the pair of cast-iron lions painted white, each with a
 * forepaw on a ball. They are casts of the same two models as the pair of the Mikhailovsky Palace; the mark on
 * the plinth reads «Издѣліе С. П. казеннаго литейнаго завода 1822».
 *
 * Read off four photographs (Commons, category "Lions in front of the Yelagin Palace"): the ball lies on the side of the
 * stairs; the northern lion has turned its head to the visitor and grins, the southern one parts its lips. The walls are of
 * weathered grey limestone, the railings of white cast iron: crossed spears with a rosette where they meet, palmettes between
 * them above and below, a band of ovals under the hand rail.
 *
 * Real data: the outline of OSM building 173206736. The map has it as a house of 10 m; it is the terrace (two stairs and both lions
 * are mapped inside it), so it is replaced here and followed point by point. The stairs are the three mapped `steps`. Heights are
 * read off the photographs: blocks and landing 0.8 m, terrace 2.12 m. The palace itself is the generic house of the city.
 *
 * Local frame: origin = the middle between the lions; +z = away from the palace (azimuth 272.6), +x = to the south.
 *
 * The lions are carved offline (scripts/beasts/lions/medici.js; scripts/beasts/lions/bake.mjs casts them).
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import { castPlinth } from './beasts/plinths.js';
import westFar from './beasts/mikhailovsky-west.far.js';
import eastFar from './beasts/mikhailovsky-east.far.js';

/** Heights: the landing with the lions' blocks, the terrace, the railing. */
const LOW = 0.8, TOP = 2.12, RAIL = 0.98;
/** The outline of the terrace proper: the front from left to right, then the back along the palace. */
const FRONT = -6.57, STEP = 4.1, OUT = -3.95;
const BACK = [
  [15.98, -11.32], [15.93, -13.69], [14.58, -13.69], [14.58, -15.43], [12.93, -15.42], [12.93, -14.55], [9.11, -14.54], [9.12, -13.68],
  [-10.55, -13.66], [-10.55, -14.52], [-13.81, -14.52], [-13.81, -15.6], [-15.36, -15.6], [-15.37, -13.66], [-17.24, -13.65], [-17.16, -11.64],
];
/** The two carriage ramps: the edge on the side of the lions and the outer one, from the terrace down to the drive. */
const RAMPS = [
  { inner: [[13.13, -6.57], [21.19, -1.89], [25.11, 1.22], [28.77, 5.4], [31.96, 9.71]], outer: [[15.98, -11.32], [18.87, -10.25], [21.71, -8.72], [24.48, -7.02], [26.65, -5.21], [30.62, -1.8], [33.2, 1.53], [36.58, 6.52]] },
  { inner: [[-14.56, -6.57], [-18.21, -5.94], [-21.53, -4.19], [-24.98, -1.86], [-27.93, 0.6], [-34.42, 7.38]], outer: [[-17.16, -11.64], [-21.33, -9.55], [-24.86, -7.66], [-27.51, -5.82], [-29.79, -3.95], [-34.28, 0.52], [-37.65, 4.52]] },
];
const LANDING = { x0: -10.77, x1: 9.68, z1: -2.1 };
const LION = { x: 6.2, w: 1.86, z0: -2.1, z1: 1.08, u: 1.12, z: -0.14 };
/** The stairs: the middle one up to the landing, two from the landing up to the terrace, one from each side. */
const STAIR = { n: 5, run: 0.5 }, SIDE = { n: 8, run: STEP / 8, w: 2.4 };
const SECTIONS = 12;

/** `n + 1` points at equal steps along a polyline. */
function along(pts, n) {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return Array.from({ length: n + 1 }, (_, k) => {
    const s = (at[at.length - 1] * k) / n;
    let i = 1;
    while (i < pts.length - 1 && at[i] < s) i++;
    const t = (s - at[i - 1]) / (at[i] - at[i - 1]);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
  });
}

/** A ramp cut into sections: `[inner, outer, height]`, from the terrace down. */
const SECTION = RAMPS.map((r) => {
  const a = along(r.inner, SECTIONS), b = along(r.outer, SECTIONS);
  return a.map((p, i) => [p, b[i], Math.max(0.02, TOP * (1 - i / SECTIONS))]);
});

/** The edges of the terrace that carry a railing, left to right as seen from outside: `[x, y, z]`. */
function edges() {
  const top = (p) => [p[0], TOP, p[1]];
  const out = [
    [top([RAMPS[1].inner[0][0], FRONT]), top([-STEP, FRONT])],
    [top([-STEP, OUT]), top([STEP, OUT])],
    [top([STEP, FRONT]), top([RAMPS[0].inner[0][0], FRONT])],
  ];
  const line = (r, i) => SECTION[r].map((s) => [s[i][0], s[2], s[i][1]]);
  out.push(line(0, 0), line(1, 0).reverse(), line(0, 1).reverse(), line(1, 1));
  return out;
}

export const meta = {
  id: 'yelagin-lions',
  name: 'Львы Елагина дворца',
  replaces: [173206736],
  at: { e: -2579.19, n: 4486.2 },
  facing: 272.6,
  ground: 'curb',
  radius: 41,
  height: 3.4,
  nearTo: 95, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 480,
  clear: [
    // (the map has the terrace as a house of 10 m, and so the front of the palace over it as a blind party wall)
    { x: 0, z: -22, r: 22, props: false, walls: true },
    { x: 0, z: -7, r: 11, props: true }, ...[-1, 1].map((s) => ({ x: s * LION.x, z: 0, r: 2, props: ['artwork'] })),
    { x: 13, z: -10, r: 5, props: true }, { x: -14, z: -10, r: 5, props: true },
    ...SECTION.flatMap((r) => r.filter((_, i) => i % 3 === 1).map(([a, b]) => ({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, r: 3.2, props: true }))),
  ],
  flood: { color: '#FFF1DC', strength: 0.55, axes: true },
  studio: { detail: [-6.2, 1.5, 0, 6, 30, 5] },
};

export const sculpts = (q) => sculptFiles(['mikhailovsky-west', 'mikhailovsky-east'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const m = {
    wall: k.mat(k.KIND.stone, '#A39B8B', { pattern: 'ashlar', param: 33, flood: 0.35 }),
    cope: k.mat(k.KIND.stone, '#8F887B', { flood: 0.3 }),
    paving: k.mat(k.KIND.stone, '#ABA498', { pattern: 'ashlar', param: 55, flood: 0.15 }),
    steps: k.mat(k.KIND.stone, '#A19A8C', { flood: 0.25 }),
    iron: k.mat(k.KIND.flat, '#E3E1DA', { flood: 0.4 }),
    lion: k.mat(k.KIND.marble, '#EDEBE4', { flood: 0.9 }), ink: k.mat(k.KIND.marble, '#C2BEB4', { flood: 0.7 }),
  };
  terrace(g, m);
  stairs(g, m);
  for (const e of edges()) railing(g, m, e, 0.14);
  // down the two side stairs, along the landing
  const F = OUT + 0.12, y0 = LOW;
  for (const s of [-1, 1]) {
    const foot = STEP + SIDE.n * SIDE.run;
    const line = [[s * STEP, TOP, F - 0.02], [s * foot, y0, F - 0.02]];
    railing(g, m, s > 0 ? line : line.reverse(), 0);
    const end = s > 0 ? LANDING.x1 : LANDING.x0;
    railing(g, m, s > 0 ? [[LION.x + LION.w / 2, LOW, LANDING.z1], [end, LOW, LANDING.z1]] : [[end, LOW, LANDING.z1], [-LION.x - LION.w / 2, LOW, LANDING.z1]], 0.14);
    railing(g, m, s > 0 ? [[end, LOW, LANDING.z1], [end, LOW, FRONT]] : [[end, LOW, FRONT], [end, LOW, LANDING.z1]], 0.14);
  }
  for (const s of [-1, 1]) {
    const nv = g.nv;
    g.push().at(s * LION.x, LOW, LION.z);
    const top = castPlinth(g, { u: LION.u, mat: m.lion, ink: m.ink, mark: ['ИЗДѢЛІЕ', 'С. П: КАЗЕННАГО ЛИТЕЙНАГО ЗАВОДА', '1822'] });
    g.mat(m.lion).at(0, top, 0);
    // the northern one is the model with the turned head, its left paw on the ball
    const carved = s > 0 ? drawSculpt(g, env, 'mikhailovsky-west', { far: westFar, height: 1.4 }) : drawSculpt(g, env, 'mikhailovsky-east', { far: eastFar, height: 1.4 });
    if (!carved) g.lion({ h: LION.u, pose: 'stand', ball: -s, turn: s > 0 ? -12 : 48, bow: 16, open: s > 0 ? 4 : 13, tail: -s, detail: 'medium' });
    g.pop();
    ownLight(g, nv);
  }
  return g;
}

/** A wall from `a` to `b` (`[x, y, z]`, `y` its top), left to right as seen from outside, down to `foot`, with a coping. */
function wall(g, m, a, b, foot) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / L, nz = (b[0] - a[0]) / L;
  const P = (p, y, d) => [p[0] + nx * d, y, p[2] + nz * d];
  g.mat(m.wall).quad(P(a, foot, 0), P(b, foot, 0), P(b, b[1], 0), P(a, a[1], 0));
  if (g.far) return;
  const c = 0.17, d = 0.06, lo = (p) => Math.max(foot, p[1] - c);
  if (a[1] - foot < 0.05 && b[1] - foot < 0.05) return;
  g.mat(m.cope);
  g.quad(P(a, lo(a), d), P(b, lo(b), d), P(b, b[1] + 0.004, d), P(a, a[1] + 0.004, d));
  g.quad(P(a, lo(a), 0), P(b, lo(b), 0), P(b, lo(b), d), P(a, lo(a), d));
  g.quad(P(a, a[1] + 0.004, d), P(b, b[1] + 0.004, d), P(b, b[1] + 0.004, -0.36), P(a, a[1] + 0.004, -0.36));
  if (g.near) {
    // a second fillet under it
    g.quad(P(a, lo(a) - 0.07, d / 2), P(b, lo(b) - 0.07, d / 2), P(b, lo(b), d / 2), P(a, lo(a), d / 2));
    g.quad(P(a, lo(a) - 0.07, 0), P(b, lo(b) - 0.07, 0), P(b, lo(b) - 0.07, d / 2), P(a, lo(a) - 0.07, d / 2));
  }
}

function terrace(g, m) {
  const lvl = (x, z, y) => [x, y, z];
  const x0 = RAMPS[1].inner[0][0], x1 = RAMPS[0].inner[0][0];
  const ring = [[x0, FRONT], [-STEP, FRONT], [-STEP, OUT], [STEP, OUT], [STEP, FRONT], [x1, FRONT], ...BACK];
  g.mat(m.paving).face(ring.map(([x, z]) => lvl(x, z, TOP)), { concave: true });
  const W = (a, b, y, foot) => wall(g, m, lvl(a[0], a[1], y), lvl(b[0], b[1], y), foot);
  W([x0, FRONT], [LANDING.x0, FRONT], TOP, 0);
  W([LANDING.x0, FRONT], [-STEP, FRONT], TOP, LOW);
  W([-STEP, OUT], [STEP, OUT], TOP, LOW);
  W([STEP, FRONT], [LANDING.x1, FRONT], TOP, LOW);
  W([LANDING.x1, FRONT], [x1, FRONT], TOP, 0);
  // the short ends beside the palace
  W(BACK[0], BACK[1], TOP, 0);
  W(BACK[BACK.length - 2], BACK[BACK.length - 1], TOP, 0);
  for (let r = 0; r < 2; r++) {
    const S = SECTION[r], step = g.near ? 1 : g.mid ? 2 : 4;
    for (let i = 0; i < SECTIONS; i += step) {
      const a = S[i], b = S[i + step], V = (p, h) => lvl(p[0], p[1], h);
      g.mat(m.paving);
      if (r === 0) g.quad(V(a[0], a[2]), V(b[0], b[2]), V(b[1], b[2]), V(a[1], a[2]));
      else g.quad(V(b[0], b[2]), V(a[0], a[2]), V(a[1], a[2]), V(b[1], b[2]));
      if (r === 0) { wall(g, m, V(a[0], a[2]), V(b[0], b[2]), 0); wall(g, m, V(b[1], b[2]), V(a[1], a[2]), 0); }
      else { wall(g, m, V(b[0], b[2]), V(a[0], a[2]), 0); wall(g, m, V(a[1], a[2]), V(b[1], b[2]), 0); }
    }
  }
  // the landing and the two blocks of the lions in front of it
  g.mat(m.paving).quad([LANDING.x0, LOW, LANDING.z1], [LANDING.x1, LOW, LANDING.z1], [LANDING.x1, LOW, FRONT], [LANDING.x0, LOW, FRONT]);
  const li = LION.x - LION.w / 2, lo = LION.x + LION.w / 2;
  W([LANDING.x0, FRONT], [LANDING.x0, LANDING.z1], LOW, 0);
  W([LANDING.x0, LANDING.z1], [-lo, LANDING.z1], LOW, 0);
  W([lo, LANDING.z1], [LANDING.x1, LANDING.z1], LOW, 0);
  W([LANDING.x1, LANDING.z1], [LANDING.x1, FRONT], LOW, 0);
  for (const [a, b] of [[-lo, -li], [li, lo]]) {
    g.mat(m.paving).quad([a, LOW, LION.z1], [b, LOW, LION.z1], [b, LOW, LION.z0], [a, LOW, LION.z0]);
    W([a, LION.z0], [a, LION.z1], LOW, 0);
    W([a, LION.z1], [b, LION.z1], LOW, 0);
    W([b, LION.z1], [b, LION.z0], LOW, 0);
  }
}

function stairs(g, m) {
  const w = 2 * (LION.x - LION.w / 2);
  g.mat(m.steps);
  g.stairs({ w, n: STAIR.n, rise: LOW / STAIR.n, run: STAIR.run, x: 0, y: 0, z: LANDING.z1 + STAIR.n * STAIR.run, sides: false });
  for (const s of [-1, 1]) {
    g.push().at(s * (STEP + SIDE.n * SIDE.run), LOW, OUT - 0.12 - SIDE.w / 2).rotY(s * 90);
    g.stairs({ w: SIDE.w + 0.24, n: SIDE.n, rise: (TOP - LOW) / SIDE.n, run: SIDE.run, x: 0, y: 0, z: 0, sides: true });
    g.pop();
  }
}

/**
 * The white cast-iron railing over a line `[x, y, z]`, `inset` metres inside the edge: hand rail, a band of ovals, crossed
 * spears with a rosette at the crossing, palmettes between them, a foot rail; a post every 2 m, cones on the end ones.
 */
function railing(g, m, line, inset) {
  if (g.far) return;
  const H = RAIL;
  g.mat(m.iron);
  // the line moved inwards
  const n = line.length, pts = line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    return [p[0] + ((b[2] - a[2]) / L) * inset, p[1], p[2] - ((b[0] - a[0]) / L) * inset];
  });
  const up = (p, h) => [p[0], p[1] + h, p[2]];
  const rail = (h, r, seg) => g.tube({ path: pts.map((p) => up(p, h)), r, segments: seg });
  rail(H, 0.027, g.near ? 8 : 4);
  if (g.near) {
    rail(0.8, 0.012, 4);
    rail(0.09, 0.014, 4);
  }
  for (let i = 0; i + 1 < n; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (L < 0.2) continue;
    if (!g.near) {
      // the same open work in flat strips seen from both sides: crossed spears, the band of ovals as one thin line, a foot rail
      const strip = (p, q, dx, dy) => {
        const w = [((b[0] - a[0]) / L) * dx, dy, ((b[2] - a[2]) / L) * dx], at = (e, d) => [e[0] + w[0] * d, e[1] + w[1] * d, e[2] + w[2] * d];
        g.quad(at(p, -1), at(p, 1), at(q, 1), at(q, -1));
        g.quad(at(p, 1), at(p, -1), at(q, -1), at(q, 1));
      };
      const N = Math.max(1, Math.round(L / 0.3)), P = (t, h) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t];
      for (let j = 0; j < N; j++) for (const q of [-0.34, 0.34]) strip(P((j + 0.5 + q) / N, 0.09), P((j + 0.5 - q) / N, 0.8), 0.012, 0);
      strip(up(a, 0.09), up(b, 0.09), 0, 0.014);
      strip(up(a, 0.86), up(b, 0.86), 0, 0.045);
      continue;
    }
    const N = Math.max(1, Math.round(L / 0.3)), P = (t, h) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t];
    const yaw = (Math.atan2(-(b[2] - a[2]), b[0] - a[0]) * 180) / Math.PI;
    const bar = (p, q, r) => g.tube({ path: [p, q], r, segments: 4 });
    for (let j = 0; j < N; j++) {
      const t = (d) => (j + 0.5 + d) / N;
      bar(P(t(-0.34), 0.09), P(t(0.34), 0.8), 0.0095);
      bar(P(t(0.34), 0.09), P(t(-0.34), 0.8), 0.0095);
      // the rosette, the oval in the band, the two palmettes on the joint of two units
      const c = P(t(0), 0.445), o = P(t(0), 0.89), e = P(t(-0.5), 0);
      g.push().at(c[0], c[1], c[2]).rotY(yaw);
      g.ball({ rx: 0.036, ry: 0.036, rz: 0.02, segments: 8, rings: 4 });
      g.pop();
      g.push().at(o[0], o[1], o[2]).rotY(yaw);
      g.tube({ path: Array.from({ length: 9 }, (_, q) => [Math.sin((q / 8) * Math.PI * 2) * 0.085, Math.cos((q / 8) * Math.PI * 2) * 0.052, 0]), r: 0.008, segments: 3 });
      g.ball({ rx: 0.028, ry: 0.036, rz: 0.014, segments: 6, rings: 3 });
      g.pop();
      g.push().at(e[0], e[1], e[2]).rotY(yaw);
      for (const [y, s] of [[0.1, 1], [0.79, -1]]) for (const d of [-1, 0, 1]) bar([0, y, 0], [d * 0.055, y + s * (0.1 - Math.abs(d) * 0.035), 0], 0.012);
      if (j % 7 === 0) g.box({ w: 0.034, d: 0.034, h: H });
      g.pop();
    }
  }
  for (const p of [pts[0], pts[n - 1]]) {
    g.box({ w: 0.042, d: 0.042, h: H + 0.02, x: p[0], y: p[1], z: p[2] });
    if (g.near) g.ball({ x: p[0], y: p[1] + H + 0.07, z: p[2], rx: 0.034, ry: 0.055, rz: 0.034, segments: 8, rings: 5 });
  }
}

export function collision(c) {
  const x0 = RAMPS[1].inner[0][0], x1 = RAMPS[0].inner[0][0];
  c.floor([[x0, FRONT], [-STEP, FRONT], [-STEP, OUT], [STEP, OUT], [STEP, FRONT], [x1, FRONT], ...BACK], TOP);
  c.floor([[LANDING.x0, FRONT], [LANDING.x1, FRONT], [LANDING.x1, LANDING.z1], [LANDING.x0, LANDING.z1]], LOW);
  // railings stop from both sides, from the ground up to the rail
  const fence = (a, b, y) => c.wall(a, b, 0, y + RAIL).wall(b, a, 0, y + RAIL);
  for (const e of edges()) for (let i = 0; i + 1 < e.length; i++) fence([e[i][0], e[i][2]], [e[i + 1][0], e[i + 1][2]], Math.max(e[i][1], e[i + 1][1]));
  fence(BACK[0], BACK[1], TOP);
  fence(BACK[BACK.length - 2], BACK[BACK.length - 1], TOP);
  for (const S of SECTION) for (let i = 0; i < SECTIONS; i++) {
    const [a, b, y] = S[i], [d, e, v] = S[i + 1];
    c.ramp([a[0], y, a[1]], [d[0], v, d[1]], [e[0], v, e[1]], [b[0], y, b[1]]);
  }
  const li = LION.x - LION.w / 2, lo = LION.x + LION.w / 2, foot = STEP + SIDE.n * SIDE.run, zi = LANDING.z1 + STAIR.n * STAIR.run;
  c.ramp([-li, 0, zi], [li, 0, zi], [li, LOW, LANDING.z1], [-li, LOW, LANDING.z1]);
  for (const s of [-1, 1]) {
    c.box({ x: s * LION.x, z: (LION.z0 + LION.z1) / 2, w: LION.w, d: LION.z1 - LION.z0, y0: 0, y1: LOW });
    c.box({ x: s * LION.x, z: LION.z, w: 1.0, d: 2.5, y0: LOW, y1: LOW + 1.6 });
    c.ramp([s * foot, LOW, OUT - 0.1], [s * foot, LOW, FRONT], [s * STEP, TOP, FRONT], [s * STEP, TOP, OUT - 0.1]);
    fence([s * STEP, OUT - 0.1], [s * foot, OUT - 0.1], (LOW + TOP) / 2);
    const end = s > 0 ? LANDING.x1 : LANDING.x0;
    fence([s * lo, LANDING.z1], [end, LANDING.z1], LOW);
    fence([end, LANDING.z1], [end, FRONT], LOW);
  }
}
