/**
 * Памятник Александру Невскому на площади Александра Невского (2002, V. Kozenyuk, A. Palmin; architects V. Popov,
 * G. Peychev). Dossier: docs/style/landmarks.md §3.25, "Alexander Nevsky Square".
 *
 * Local frame: origin = the mapped memorial node in the middle of the round lawn (59.92360, 30.38536 [M]);
 * +z = azimuth 290° [E], the way the rider looks: up Nevsky Prospekt towards the city.
 *
 * Read from the photographs: the horse walks (scripts/equestrian/groups/nevsky.js), it does not stand square. The
 * pedestal, 3.74 m [S:W], is a tall narrow block of pink-grey granite whose sides lean in: below, a rectangular base; above it the
 * corners are cut off and die into the base in sloping stops; round the top runs a prayer to the prince in carved
 * Slavonic letters; a stone cross stands in a cross-shaped niche in front; two bronze reliefs of 2005 fill the middle course of the long
 * sides, the battle of the Neva on the horse's right, the journey of the relics on its left. A plate of dark
 * bronze carries the horse. The block stands on a terrace of three steps with square blocks at the corners;
 * before the horse a wedge of granite carries a bronze scroll with the dedication. Round it a paved court, clipped shrubs, a low railing between granite posts [M].
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { tier, reliefOn, finishOf } from '../../../world/landmark/ext/equestrian/ornament.js';
import { sceneTools } from '../../../world/landmark/ext/equestrian/relief-scene.js';
import { lockMesh, strap } from '../../../world/landmark/ext/equestrian/trimmings.js';
import { grid, prng } from '../../../world/landmark/kit/figure/mesh.js';
import groupFar from './alexander-nevsky-monument/sculpts/nevsky.far.js';

const TAU = Math.PI * 2;
/** The terrace, the joints of the block, its top, the top of the bronze plate. */
const Y0 = 0.45, Y1 = Y0 + 1.32, Y2 = Y0 + 2.8, Y3 = Y0 + 3.74, TOP = Y3 + 0.16;
/** The middle of the lawn in the frame of the monument, the radius of the railing. */
const RING = { x: 0.17, z: -0.27, r: 9.3, n: 28 };
const REL = { w: 2.06, h: Y2 - Y1 };

export const meta = {
  id: 'alexander-nevsky-monument',
  name: 'Памятник Александру Невскому',
  replaces: [],
  at: { e: 3880.29, n: -1717.53 },
  facing: 290,
  ground: 'curb',
  radius: 10,
  height: 11.1,
  nearTo: 78, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 200,
  clear: [{ r: 10.4, props: ['memorial', 'tree', 'bush', 'bench', 'bin'], barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  studio: { detail: [0, 6.5, 0, 9, 40, 8] },
};

/** The plan at a height: half width, half length, the cut corners (across, along). */
const plan = (a, b, ca, cb) => [[-a + ca, b], [a - ca, b], [a, b - cb], [a, -b + cb], [a - ca, -b], [-a + ca, -b], [-a, -b + cb], [-a, b - cb]];
/** Half sizes of the cut block at the height `y`: its sides lean in. */
const upper = (y) => { const t = (y - Y1) / (Y3 - Y1); return [1.11 - 0.11 * t, 2.21 - 0.09 * t]; };

/** The baked sculpture a level needs (src/world/landmark/sculpt.js). */
export const sculpts = (q) => sculptFiles('nevsky', q, (name) => new URL(`./alexander-nevsky-monument/sculpts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env), K = k.KIND, near = g.near, far = g.far;
  const Q = {
    granite: k.mat(K.stone, '#AA998E', { flood: 0.42 }),
    step: k.mat(K.stone, '#A2958C', { flood: 0.34 }),
    post: k.mat(K.stone, '#9A8C83', { flood: 0.14 }),
    pave: k.mat(K.stone, '#968C84', { flood: 0.2 }),
    dark: k.mat(K.stone, '#57493F', { flood: 0.4 }),
    cut: k.mat(K.stone, '#86766B', { flood: 0.4 }),
    letter: k.mat(K.stone, '#CDBBAC', { flood: 0.5 }),
    green: k.mat(K.porous, '#4C6034', { flood: 0.1 }),
    lawn: k.mat(K.porous, '#5F7340', { flood: 0.1 }),
    iron: k.mat(K.iron, '#4B5250', { flood: 0.15 }),
    bronze: k.mat(K.patina, '#6A716A', { flood: 0.52 }),
  };

  court(g, Q);

  /* the terrace: steps between square blocks at the corners */
  g.mat(Q.step);
  g.box({ w: 4.3, h: Y0, d: 6.1, open: 'b' });
  for (const i of far ? [2] : [1, 2]) {
    const y = Y0 - 0.15 * i, e = 0.36 * i;
    for (const s of [-1, 1]) {
      g.box({ w: e, h: y, d: 4.1, x: s * (2.15 + e / 2), open: 'b' });
      g.box({ w: 3.0, h: y, d: e, z: s * (3.05 + e / 2), open: 'b' });
    }
  }
  g.mat(Q.granite);
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.box({ w: 1.42, h: Y0 + 0.02, d: 1.42, x: x * 2.2, z: z * 2.74, open: 'b' });

  /* the block */
  g.flood(0.4);
  const F = finishOf(g, 6);
  const lo = [[1.275, 2.395, Y0], [1.2, 2.31, Y1 - 0.34]], u1 = upper(Y1);
  const R = (a, b, y, ca = 0.002, cb = 0.002) => plan(a, b, ca, cb).map(([x, z]) => [x, y, z]);
  const rings = [R(...lo[0]), R(...lo[1]), R(...u1, Y1, 0.45, 0.36)];
  skin(g, F, rings);
  for (const [ya, yb] of [[Y1, Y2], [Y2, Y3 - 0.3], [Y3 - 0.3, Y3]]) {
    const a = upper(ya), b = upper(yb), o = ya > Y3 - 0.4 ? 0.012 : 0;
    skin(g, F, [R(a[0] + o, a[1] + o, ya, 0.45, 0.36), R(b[0] + o, b[1] + o, yb, 0.45, 0.36)]);
  }
  tier(g, plan(...upper(Y3), 0.45, 0.36), [[0.012, Y3], [0.012, Y3 + 0.001], [-0.2, Y3 + 0.002]]);
  if (!far) joints(g, F, Q);

  g.mat(Q.bronze);
  tier(g, plan(...upper(Y3), 0.45, 0.36), [[-0.05, Y3], [-0.05, TOP - 0.02], [-0.07, TOP], [-0.08, TOP]], { cap: true });

  /* the niche with the cross, before and (the photographs show only the front) behind */
  cross(g, F, Q);

  /* the reliefs */
  g.mat(Q.bronze);
  F.sync();
  for (const s of [-1, 1]) {
    const x0 = upper(Y1)[0], lean = Math.atan2(upper(Y1)[0] - upper(Y2)[0], Y2 - Y1);
    g.push().at(s * (x0 - 0.02), Y1, 0).rotZ((s * lean * 180) / Math.PI);
    reliefOn(g, F, (u) => ({ p: [0, -s * u], n: [s, 0] }), REL.w, REL.h, 0, { frame: 0.045 }, near ? (place) => (s < 0 ? battle : relics)(sceneTools(g, F, place, REL.w - 0.11, REL.h - 0.11, 0.055)) : null);
    g.pop();
  }

  scroll(g, k, F, Q);
  if (near) prayer(g, k, Q);

  /* the statue */
  g.mat(Q.bronze);
  g.push().at(0, TOP, 0.12);
  // until the file has arrived the kit's horse and rider stand in
  if (!drawSculpt(g, env, 'nevsky', { far: groupFar })) g.rider({ h: 2.95, pose: 'walk', detail: 'medium', rider: { h: 3.45, robe: 'short', cloak: true, beard: 'short', headdress: 'helmet', pose: { base: 'ride', armR: [30, 70, 10], armL: [40, 40, 60] }, holdL: { type: 'spear', h: 1.4 } } });
  g.pop();
  g.flood(1);
  return g;
}

/** A closed skin of plan rings (every flat side shaded flat). */
function skin(g, F, rings) {
  const n = rings[0].length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    for (let r = 0; r + 1 < rings.length; r++) {
      const a = rings[r][i], b = rings[r][j], c = rings[r + 1][j], d = rings[r + 1][i];
      const area = Math.hypot(b[0] - a[0], b[2] - a[2]) + Math.hypot(c[0] - d[0], c[2] - d[2]);
      if (area > 0.01) grid(g, F, [[a, b], [d, c]], { closed: false, flip: false });
    }
  }
}

/** The joints of the courses: dark lines a finger wide. */
function joints(g, F, Q) {
  g.mat(Q.dark);
  F.sync();
  const w = 0.014, on = (y, p) => { // a point of the outline at the height y: p = [side, along] with side 0 = +x, 1 = front
    if (y >= Y1) { const [a, b] = upper(y); return p[0] === 0 ? [a, y, p[1]] : [p[1], y, b]; }
    const t = Math.min(1, (y - Y0) / (Y1 - 0.34 - Y0)), a = 1.275 - 0.075 * t, b = 2.395 - 0.085 * t;
    return p[0] === 0 ? [a, y, p[1]] : [p[1], y, b];
  };
  const line = (pts, up) => strap(g, F, pts, w, 0.003, { up, n: pts.length - 1 });
  for (const s of [-1, 1]) {
    const m = (p) => [p[0] * s, p[1], p[2] * s];
    for (const y of [Y1, Y2]) {
      const [a, b] = upper(y), q = [[a - 0.45, y, b], [a, y, b - 0.36], [a, y, -b + 0.36], [a - 0.45, y, -b]].map(m);
      line([q[0], q[1]], [s * 0.6, 0, s * 0.8]);
      line([q[1], q[2]], [s, 0, 0]);
      line([q[2], q[3]], [s * 0.6, 0, -s * 0.8]);
      line([[-(a - 0.45), y, b], [a - 0.45, y, b]].map(m), [0, 0, s]);
    }
    for (const z of [-1.25, 0.05, 1.3]) line([m(on(Y0, [0, z])), m(on(Y1 - 0.34, [0, z]))], [s, 0, 0]);
    for (const z of [-0.72, 0.8]) line([m(on(Y2, [0, z])), m(on(Y3, [0, z]))], [s, 0, 0]);
    line([m(on(Y0, [1, 0.12])), m(on(Y1 - 0.34, [1, 0.12]))], [0, 0, s]);
    line([m(on(Y2, [1, -0.1])), m(on(Y3, [1, -0.1]))], [0, 0, s]);
  }
}

/** The stone cross in its niche: a cross-shaped sinking, dark in its depth, the cross with a slanting foot rest standing in it. */
function cross(g, F, Q) {
  for (const s of g.far ? [1] : [1, -1]) {
    const [, b1] = upper(Y1), [, b2] = upper(Y2), lean = (Math.atan2(b1 - b2, Y2 - Y1) * 180) / Math.PI;
    g.push().rotY(s > 0 ? 0 : 180).at(0, Y1, b1).rotX(-lean);
    const H = Y2 - Y1;
    // the sinking: its floor a shade darker, with a lit lower and a shaded upper edge
    g.mat(Q.cut);
    g.box({ w: 0.29, h: H - 0.02, d: 0.012, y: 0.01 });
    g.box({ w: 0.62, h: 0.4, d: 0.012, y: H * 0.55 });
    g.mat(Q.dark);
    for (const [x, y, w, h] of [[0, H - 0.035, 0.29, 0.03], [-0.225, H * 0.55 + 0.375, 0.17, 0.028], [0.225, H * 0.55 + 0.375, 0.17, 0.028], [-0.135, 0.01, 0.022, H - 0.03], [-0.3, H * 0.55, 0.022, 0.39]]) if (!g.far) g.box({ w, h, d: 0.016, x, y });
    g.mat(Q.granite);
    g.box({ w: 0.15, h: H - 0.12, d: 0.075, y: 0.03 });
    g.box({ w: 0.46, h: 0.15, d: 0.075, y: H * 0.55 + 0.12 });
    if (!g.far) {
      g.push().at(0, 0.36, 0).rotZ(-38);
      g.box({ w: 0.34, h: 0.12, d: 0.07, y: -0.06 });
      g.pop();
    }
    g.pop();
  }
}

/** The prayer round the top, letter by letter in a tall Slavonic hand, raised on the stone. */
function prayer(g, k, Q) {
  const h = 0.2, y = Y3 - 0.165, [a, b] = upper(y);
  const say = (t, w) => {
    const L = [...t], wd = (c) => (c === ' ' ? 0.75 : c === '.' || c === 'И' || c === 'І' ? 0.8 : 'ЖШЩМЫЮ'.includes(c) ? 1.35 : 1), n = L.reduce((q, c) => q + wd(c), 0), u = w / n;
    let x = -w / 2;
    for (const c of L) {
      const cw = wd(c) * u;
      if (c !== ' ') {
        g.push().at(x + cw / 2, 0, 0).scale(Math.min(1, (u * 1.12) / (h * 0.78)), 1, 1);
        g.text({ text: c, h, x: 0.012, y: -0.008, z: 0.004, mat: Q.dark, align: 'center', font: 'serif', bold: true });
        g.text({ text: c, h, x: 0, y: 0, z: 0.009, mat: Q.letter, align: 'center', font: 'serif', bold: true });
        g.pop();
      }
      x += cw;
    }
  };
  const side = (x, z, deg, t, w) => { g.push().at(x, y, z).rotY(deg); say(t, w); g.pop(); };
  const c = (Math.atan2(0.36, 0.45) * 180) / Math.PI, ac = a - 0.225 + 0.012, bc = b - 0.18 + 0.012;
  side(-a - 0.013, 0, -90, 'СВЯТЫЙ БЛАГОВЕРНЫЙ ВЕЛИКИЙ КНЯЖЕ', 3.35);
  side(0, b + 0.013, 0, 'АЛЕКСАНДРЕ', 1.0);
  side(ac, bc, c, 'ХРАНИ', 0.5);
  side(a + 0.013, 0, 90, 'ГРАД СВЯТОГО ПЕТРА. К 300 ЛЕТИЮ ГОРОДА', 3.35);
}

/** The wedge of granite before the horse and the bronze scroll that slides down it. */
function scroll(g, k, F, Q) {
  const near = g.near, z0 = 3.0, z1 = 4.55, h0 = 0.98, h1 = 0.22, hw = 0.46;
  g.mat(Q.granite);
  F.sync();
  const pr = [[z0, 0], [z1, 0], [z1, h1], [z0 + 0.55, h0], [z0, h0]];
  for (const s of [-1, 1]) grid(g, F, [pr.map(([z, y]) => [s * hw, y, z]), pr.map(([z, y]) => [s * hw, 0.3 * y, z0 + (z - z0) * 0.02])], { closed: true, flip: s > 0 });
  for (let i = 1; i + 1 < pr.length; i++) { const [a, b] = [pr[i], pr[i + 1]]; grid(g, F, [[[-hw, a[1], a[0]], [hw, a[1], a[0]]], [[-hw, b[1], b[0]], [hw, b[1], b[0]]]], { closed: false }); }
  if (g.far) return;
  g.mat(Q.bronze);
  F.sync();
  const d = [z1 - z0 - 0.55, h1 - h0], l = Math.hypot(...d), t = [d[0] / l, d[1] / l], n = [-t[1], t[0]];
  const at = (e, o) => [z1 + t[0] * (e * l) - 0 * l + n[0] * o - t[0] * l, h1 + t[1] * (e * l) + n[1] * o - t[1] * l]; // e 0 = the head of the slope, 1 = its foot
  const curl = (c, r0, a0, a1, m) => Array.from({ length: m }, (_, i) => { const e = i / (m - 1), a = a0 + (a1 - a0) * e, r = r0 * (1 - 0.6 * e); return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
  const top = at(0, 0.03), base = Math.atan2(n[1], n[0]);
  const path = [
    ...curl([top[0] - 0.33, top[1] + 0.03], 0.13, base + 0.55, base + 0.55 + 4.6, near ? 14 : 5).reverse(),
    at(-0.06, 0.05), at(0.25, 0.02), at(0.6, 0.02), at(0.92, 0.03),
    ...curl(at(1.02, 0.105), 0.09, base + Math.PI - 0.3, base + Math.PI - 0.3 + 5.2, near ? 14 : 5),
  ];
  const row = (o) => path.map(([z, y], i) => {
    const p = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)], e = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [y + ((q[0] - p[0]) / e) * o, z - ((q[1] - p[1]) / e) * o];
  });
  const A = row(0.011), B = row(-0.011), w = 0.36, line = (P, x) => P.map(([y, z]) => [x, y, z]);
  grid(g, F, [line(B, -w), line(A, -w), line(A, -w * 0.94), line(A, w * 0.94), line(A, w), line(B, w)], { closed: true, flip: false });
  if (!near) return;
  // the arms of the city and the words
  g.push().at(0, at(0, 0)[1], at(0, 0)[0]).rotX((Math.atan2(-t[1], t[0]) * 180) / Math.PI - 90 + 90);
  g.pop();
  const P = (x, e, o = 0.036) => { const q = at(e, o); return [x, q[1], q[0]]; }, up = [0, n[1], n[0]];
  const S = (pts, ww = 0.02) => strap(g, F, pts.map(([x, e]) => P(x, e)), ww, 0.007, { up, n: pts.length * 2 });
  S(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * TAU; return [Math.sin(a) * 0.25, 0.26 + Math.cos(a) * 0.2]; }), 0.022);
  S([[-0.13, 0.17], [0.13, 0.35]], 0.026);
  S([[0.13, 0.17], [-0.13, 0.35]], 0.026);
  S([[-0.17, 0.2], [-0.13, 0.17], [-0.09, 0.14]], 0.022);
  S([[0.17, 0.2], [0.13, 0.17], [0.09, 0.14]], 0.022);
  S([[0, 0.12], [0, 0.4]], 0.022);
  g.push().at(0, at(0.72, 0.034)[1], at(0.72, 0.034)[0]).rotX(-90 + (Math.atan2(-t[1], t[0]) * 180) / Math.PI);
  g.text({ text: 'АЛЕКСАНДРУ\nНЕВСКОМУ\n2002', h: 0.075, w: 0.6, x: 0, y: 0.1, z: 0.002, mat: k.mat(k.KIND.bronze, '#9C9470'), align: 'center', font: 'serif' });
  g.pop();
}

/** The court: paving, a ring of lawn and clipped shrubs, granite posts with panels of railing. */
function court(g, Q) {
  const near = g.near, { x, z, r, n } = RING, N = near ? 56 : g.mid ? 28 : 14;
  g.flood(0.1);
  g.push().at(x, 0, z);
  g.mat(Q.lawn).lathe({ profile: [[r - 0.05, 0], [r - 0.05, 0.05], [6.1, 0.07], [6.1, 0]], segments: N });
  g.mat(Q.pave).lathe({ profile: [[6.15, 0], [6.15, 0.085], [0, 0.085]], segments: N });
  if (g.far) {
    // from afar the shrubs are one low ring, the railing its posts
    g.mat(Q.green).lathe({ profile: [[r - 0.45, 0.05], [r - 0.5, 0.42], [r - 1.2, 0.42], [r - 1.3, 0.05]], segments: N });
    g.mat(Q.post);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      g.box({ w: 0.3, h: 0.72, d: 0.3, x: Math.sin(a) * r, z: Math.cos(a) * r, open: 'b' });
    }
    return void g.pop();
  }
  // the shrubs, clipped knee-high, broken by four paths
  g.mat(Q.green);
  const rnd = prng(41), F = finishOf(g, 1), m = near ? 26 : 9;
  for (let q = 0; q < 4; q++) {
    const a0 = (q * TAU) / 4 + 0.13, a1 = ((q + 1) * TAU) / 4 - 0.13, rows = [[], [], [], [], []], cav = [[], [], [], [], []];
    for (let i = 0; i <= m; i++) {
      const a = a0 + ((a1 - a0) * i) / m, e = i === 0 || i === m ? 0.06 : 1;
      [[r - 1.3, 0.05], [r - 1.27, 0.4], [r - 0.85, 0.5], [r - 0.42, 0.38], [r - 0.4, 0.05]].forEach(([R, y], j) => {
        const b = j > 0 && j < 4 ? 0.05 : 0.02, o = (rnd() - 0.5) * 2 * b, mid = r - 0.85, RR = mid + (R - mid) * e + o;
        rows[j].push([Math.sin(a + (rnd() - 0.5) * 0.01) * RR, 0.05 + (y - 0.05) * e + (j > 0 && j < 4 ? (rnd() - 0.5) * 0.08 : 0), Math.cos(a) * RR]);
        cav[j].push(j === 0 || j === 4 ? 0.8 : rnd() * 0.5);
      });
    }
    grid(g, F, rows, { closed: false, flip: false, cav });
  }
  // the railing
  const L = 2 * r * Math.sin(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = a + Math.PI / n;
    g.push().rotY((a * 180) / Math.PI).at(0, 0, r);
    g.mat(Q.post);
    g.box({ w: 0.3, h: 0.72, d: 0.3, open: 'b' });
    g.pop();
    g.push().rotY((b * 180) / Math.PI).at(0, 0, r * Math.cos(Math.PI / n));
    g.mat(Q.iron);
    const w = L - 0.3;
    for (const y of near ? [0.14, 0.42, 0.54] : [0.14, 0.52]) g.box({ w, h: 0.028, d: 0.03, y });
    const nb = near ? 8 : 4;
    for (let j = 0; j < nb; j++) {
      const u = ((j + 0.5) / nb - 0.5) * w;
      g.box({ w: near ? 0.016 : 0.03, h: 0.4, d: 0.016, x: u, y: 0.14 });
      if (!near) continue;
      // two bars lean together into a pointed arch between the uprights
      for (const s of [-1, 1]) { g.push().at(u + (s * w) / nb / 2, 0.42, 0).rotZ(s * 33); g.box({ w: 0.013, h: 0.135, d: 0.013 }); g.pop(); }
    }
    g.pop();
  }
  g.pop();
}

/* ------------------------------------------------------------------------------------------------ the reliefs (2005) */

/** The battle of the Neva, 15 July 1240: the prince on horseback in the thick of it, spears and shields on both sides. */
function battle(q) {
  const { sheet, line } = q, war = { dress: 'tunic', headdress: 'helmet', beard: 'short' };
  q.waves(0.1, 0.03, 0.8);
  q.cloud(0.22, 0.86, 0.16, 0.035, 7, 3);
  q.cloud(0.75, 0.88, 0.18, 0.03, 7, 6);
  sheet((P) => {
    // the forest of spears, two banners
    for (let i = 0; i < 9; i++) { line([P(0.05 + i * 0.04, 0.3, 0.012), P(0.07 + i * 0.043, 0.78 + 0.05 * (i % 3), 0.012)], 0.008, 0.009, 1); line([P(0.95 - i * 0.035, 0.3, 0.012), P(0.9 - i * 0.035, 0.7 + 0.06 * (i % 3), 0.012)], 0.008, 0.009, 1); }
  });
  q.cloth([[0.3, 0.87], [0.36, 0.84, 0.045], [0.41, 0.86, 0.045], [0.46, 0.82]], 0.045, { ridges: 5, seg: 16, rows: 10, tip: 0.35 });
  q.cloth([[0.72, 0.78], [0.67, 0.75, 0.04], [0.63, 0.76, 0.04], [0.6, 0.73]], 0.035, { ridges: 4, seg: 14, rows: 9, tip: 0.35 });
  // the ranks
  for (const [i, u] of [0.05, 0.1, 0.15, 0.2, 0.25].entries()) q.figure(u, 0.16 + 0.05 * (i % 2), 0.22 + 0.1 * (i % 2 ? 0 : 1), 72, 0.5, { base: 'stand', armR: [60, 20, 60], armL: [40, 20, 70] }, war);
  for (const [i, u] of [0.8, 0.85, 0.9, 0.95].entries()) q.figure(u, 0.16 + 0.05 * (i % 2), 0.22 + 0.1 * (i % 2 ? 0 : 1), -72, 0.48, { base: 'stand', armR: [70, 20, 60], armL: [40, 20, 70] }, war);
  // the prince and the jarl meet, the fallen between them
  q.horse(0.42, 0.12, 0.42, 90, 0.5, 'levade', { pose: { base: 'ride', armR: [100, 10, 20], armL: [30, 15, 70] }, dress: 'tunic', headdress: 'helmet', cloak: true, seed: 5 });
  q.horse(0.66, 0.12, 0.36, -90, 0.48, 'levade', { pose: { base: 'ride', armR: [60, 20, 70], armL: [30, 15, 70] }, dress: 'tunic', headdress: 'helmet', seed: 9 });
  sheet((P) => line([P(0.33, 0.7, 0.1), P(0.62, 0.62, 0.085)], 0.014, 0.012, 1));
  for (const [u, v, r] of [[0.36, 0.06, 78], [0.62, 0.05, -80], [0.5, 0.12, 84]]) q.figure(u, v, 0.35, 90, 0.42, { base: 'stand', armR: [120, 30, 30], armL: [30, 40, 20], legR: [30, 50, 10], legL: [10, 20, 10] }, { ...war, roll: r, z: 0.03 });
  // round and pointed shields
  sheet((P) => {
    for (const [u, v, w] of [[0.12, 0.42, 0.05], [0.2, 0.36, 0.05], [0.87, 0.4, 0.048], [0.94, 0.35, 0.05], [0.53, 0.17, 0.05]]) lockMesh(q.g, q.F, [P(u, v + 0.09, 0.075), P(u, v, 0.09), P(u - 0.01, v - 0.12, 0.07)], w * 1.4, 0.016, { up: [0, 0, 1], rows: 6, seg: 9, ridges: 0, root: 0.45, full: 0.4, tip: 0.06 });
  });
}

/** 1724: the relics of the prince come up the Neva in a galley under a cloudy sky, the fleet behind. */
function relics(q) {
  const { sheet, line } = q;
  q.waves(0.3, 0.05, 1.3);
  q.cloud(0.3, 0.88, 0.22, 0.05, 11, 2);
  q.cloud(0.72, 0.86, 0.22, 0.04, 9, 7);
  // the fleet and the walls on the far shore
  q.ship(0.97, 0.76, 0.42, 0.7, [[0.8, 0.68], [0.86, 0.74], [0.92, 0.68]]);
  q.ship(0.72, 0.6, 0.44, 0.45, [[0.63, 0.6], [0.67, 0.62]], { bare: true });
  for (let i = 0; i < 7; i++) q.figure(0.76 + i * 0.032, 0.36, 0.2, -70, 0.2, 'stand');
  // the galley: one long hull with a high stern, its strakes and oar ports
  sheet((P) => {
    const hull = [[0.03, 0.5], [0.07, 0.42], [0.2, 0.34], [0.45, 0.315], [0.66, 0.35], [0.78, 0.44]], keel = [[0.07, 0.38], [0.1, 0.32], [0.22, 0.235], [0.45, 0.205], [0.63, 0.24], [0.74, 0.36]];
    const row = (a, z) => a.map(([u, v]) => P(u, v, z)), mid = hull.map((a, i) => [(a[0] + keel[i][0]) / 2, (a[1] + keel[i][1]) / 2]);
    grid(q.g, q.F, [row(hull, 0), row(hull, 0.075), row(mid, 0.1), row(keel, 0.05)], { closed: false, flip: false, cav: [[0.3, 0.3, 0.3, 0.3, 0.3, 0.3], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [0.7, 0.7, 0.7, 0.7, 0.7, 0.7]] });
    for (const e of [0.02, 0.4, 0.75]) line(hull.map(([u, v], i) => P(u + (keel[i][0] - u) * e, v + (keel[i][1] - v) * e, 0.082 + 0.016 * Math.sin(e * 3))), 0.014, 0.014);
    for (let i = 0; i < 9; i++) { const u = 0.16 + i * 0.052; line([P(u + 0.03, 0.3, 0.1), P(u - 0.02, 0.16, 0.085)], 0.012, 0.012, 1); }
  });
  // the shrine under its cover, the monks and the emperor round it
  sheet((P) => {
    const S = (u0, u1, v0, v1, z0, z1) => { const a = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; grid(q.g, q.F, [a.map(([u, v]) => P(u, v, z0)), a.map(([u, v]) => P(u, v, z1)), a.map(() => P((u0 + u1) / 2, (v0 + v1) / 2, z1 + 0.004))], { closed: true }); };
    S(0.29, 0.44, 0.33, 0.55, 0.0, 0.07);
    S(0.275, 0.455, 0.55, 0.585, 0.0, 0.085);
    S(0.32, 0.41, 0.585, 0.62, 0.0, 0.06);
    lockMesh(q.g, q.F, [P(0.365, 0.62, 0.03), P(0.365, 0.65, 0.04), P(0.365, 0.69, 0.03)], 0.05, 0.03, { up: [0, 0, 1], ridges: 0, rows: 5, seg: 8, root: 1, full: 0.2, tip: 0.1 });
  });
  for (let i = 0; i < 4; i++) q.cloth([[0.305 + i * 0.04, 0.545, 0.075], [0.303 + i * 0.041, 0.44, 0.08], [0.3 + i * 0.042, 0.345, 0.078]], 0.018, { ridges: 2, seg: 8, rows: 5, root: 0.8, tip: 0.9 });
  const robe = { dress: 'robe', beard: 'long' };
  q.figure(0.2, 0.33, 0.42, 70, 0.46, { base: 'stand', armR: [70, 10, 40], armL: [50, 10, 60], bow: 14 }, { ...robe, fine: true, z: 0.03 });
  q.figure(0.12, 0.36, 0.36, 60, 0.42, { base: 'stand', armR: [40, 20, 60], armL: [30, 20, 60] }, { ...robe, z: 0.02 });
  q.figure(0.5, 0.33, 0.42, -70, 0.44, { base: 'stand', armR: [60, 10, 50], armL: [50, 10, 60], bow: 18 }, { ...robe, fine: true, z: 0.03 });
  q.figure(0.6, 0.31, 0.4, -72, 0.4, { base: 'kneel', armR: [70, 10, 50], armL: [60, 10, 60], bow: 16 }, { dress: 'frock', z: 0.03 });
  // the banner over the stern
  sheet((P) => line([P(0.07, 0.42, 0.03), P(0.06, 0.82, 0.03)], 0.014, 0.014, 1));
  q.cloth([[0.065, 0.8], [0.11, 0.76, 0.045], [0.15, 0.78, 0.045], [0.2, 0.72]], 0.05, { ridges: 5, seg: 16, rows: 10, tip: 0.4 });
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 5.0, d: 6.8, y0: 0, y1: 0.3 });
  c.box({ x: 0, z: 0, w: 4.3, d: 6.1, y0: 0, y1: Y0 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) c.box({ x: x * 2.2, z: z * 2.74, w: 1.42, d: 1.42, y0: 0, y1: Y0 + 0.02 });
  c.box({ x: 0, z: 3.75, w: 0.92, d: 1.5, y0: 0, y1: 0.95 });
  c.box({ x: 0, z: 0, w: 2.5, d: 4.72, y0: Y0, y1: Y1 });
  c.box({ x: 0, z: 0, w: 2.14, d: 4.36, y0: Y1, y1: TOP });
  // the railing
  for (let i = 0; i < RING.n; i++) {
    const a = ((i + 0.5) / RING.n) * TAU, r = RING.r * Math.cos(Math.PI / RING.n);
    c.box({ x: RING.x + Math.sin(a) * r, z: RING.z + Math.cos(a) * r, w: 2.15, d: 0.2, y0: 0, y1: 0.6, deg: (a * 180) / Math.PI });
  }
}
