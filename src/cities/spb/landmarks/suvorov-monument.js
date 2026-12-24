/**
 * Памятник Суворову на Суворовской площади (Mikhail Kozlovsky, 1799-1801). Dossier: docs/style/landmarks.md §3.17,
 * "Around it".
 *
 * Local frame: origin = the mapped point (59.94590, 30.32988 [M]); +z = azimuth 336°, the way he faces: Trinity Bridge, his back to
 * the Field of Mars. (Two photographs give 337° and 335°: behind him from the front stands the spire of the Mikhailovsky Castle, from
 * his right front the Saviour on Blood; the island he stands on runs along 334°.)
 *
 * Not a portrait but the god Mars, and that is how the city tells him: a beardless young Roman who looks away over his right shoulder
 * while the drawn sword crosses before him to the left; the helmet with a mask over the brow and a rolled plume that falls in long tongues to
 * the shoulder blades; lames on the thighs and the right sleeve; a cloak pinned on the right shoulder, a sash, the monogram П under a
 * crown on the breast. His shield with the double-headed eagle covers a three-sided altar with cherubs on its corners and Faith, Hope and Charity
 * on its sides; on it lie the tiara and the crowns of Naples and Sardinia that he defended, before it stands the scabbard.
 * Bronze, 3.4 m, in a green and brown patina: clay in code, scripts/monuments/suvorov.js, baked into `suvorov-monument/sculpts/`.
 * The blade is a thin plate and drawn here.
 *
 * The pedestal (Andrei Voronikhin) is a drum of pink-grey granite with gilded mouldings; measured on a photograph against the 3.4 m: 4.35 m
 * with the steps. On its front the gilded relief of Fyodor Gordeev (scripts/monuments/suvorov-genii.js): Glory and Peace with a palm and a wreath
 * over a dark board with the name. Round it a bed of red flowers in summer, low bollards with chains, lamps at the corners.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { verdigris } from '../../../world/landmark/ext/equestrian/verdigris.js';
import { rng } from '../../../core/rng.js';
import marsFar from './suvorov-monument/sculpts/suvorov-mars.far.js';
import altarFar from './suvorov-monument/sculpts/suvorov-altar.far.js';
import geniiFar from './suvorov-monument/sculpts/suvorov-genii.far.js';

/** Metres of the monument for one unit of the clay (1.9 high with the plume). */
const SCALE = 3.4 / 1.9, TOP = 4.35;
/** Heights of the pedestal: the two steps, the lower drum, the gilded foot of the shaft, its ring, the cornice, the neck under the bronze. */
const Y = { step: 0.42, drum: 1.36, foot: 1.53, ring: 3.44, shaft: 3.68, crown: 3.89, neck: 4.09 };
/** Radius of the shaft; the relief is bent to it. */
const R = 0.92;
/** Half sizes of the flower bed, and the days of the year between which it is planted. */
const BED = [4.7, 4.5], PLANTED = [140, 283];
/** The blade in the frame of the clay: where it leaves the guard, its point, the way its flat side looks. */
const BLADE = { root: [-0.023, 1.324, 0.694], tip: [0.386, 1.793, 0.357], flat: [0.342, 0, 0.94], half: 0.0112 };

export const meta = {
  id: 'suvorov-monument',
  name: 'Памятник Суворову',
  replaces: [],
  at: { e: 786.81, n: 764.76 },
  facing: 336,
  ground: 'curb',
  radius: 7,
  height: TOP + 3.4,
  nearTo: 75,
  midTo: 450,
  clear: [{ r: 6.2, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  // the days the flower bed is planted and cleared
  seasons: PLANTED,
  studio: { detail: [1.2, 6, 6.2, 11, 4, 0] },
};

/** The files each level needs (`sculpt.js`). */
export const sculpts = (q) => sculptFiles(['suvorov-mars', 'suvorov-altar', 'suvorov-genii'], q, (name) => new URL(`./suvorov-monument/sculpts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env), K = k.KIND;
  const Q = {
    pink: k.mat(K.stone, '#9A7768', { flood: 0.34, param: 3 }), step: k.mat(K.stone, '#A08474', { flood: 0.28, param: 3 }), kerb: k.mat(K.stone, '#8E8A84', { flood: 0.3 }),
    // the cast bronze: a brown-green patina, light green where the rain lies
    bronze: k.mat(K.patina, '#5B5847', { flood: 0.8 }), gilt: k.mat(K.gold, '#D9AE3C', { flood: 0.72 }), board: k.mat(K.bronze, '#20262C', { flood: 0.6 }),
    blade: k.mat(K.patina, '#7C8468', { flood: 0.8 }), iron: k.mat(K.iron, '#2A2D2E', { flood: 0.25 }),
    earth: k.mat(K.stone, '#4A3E33', { flood: 0.3 }), red: k.mat(K.flat, '#9E2430', { flood: 0.35 }), leaf: k.mat(K.flat, '#3F5A2C', { flood: 0.3 }),
  };
  pedestal(g, Q);
  relief(g, k, env, Q);
  g.mat(Q.bronze);
  g.push().at(0, TOP, 0);
  mars(g, env, Q);
  g.pop();
  bed(g, Q, env);
  g.flood(1);
  return g;
}

/** Steps, the lower drum, the shaft with its gilded mouldings, the cornice and the round plinth of bronze. */
function pedestal(g, Q) {
  const seg = g.seg(72, 28, 10), ring = (mat, profile, crease = 35) => { g.mat(mat); g.lathe({ profile, segments: seg, crease }); };
  g.mat(Q.step);
  g.box({ w: 5.0, h: 0.21, d: 5.0, open: 'b' });
  g.box({ w: 4.2, h: 0.21, d: 4.2, y: 0.21, open: 'b' });
  if (g.far) {
    ring(Q.pink, [[1.09, Y.step], [1.07, Y.foot], [R, Y.foot], [R, Y.shaft], [1.12, Y.crown], [0.94, Y.neck], [0.88, TOP], [0, TOP]]);
    return;
  }
  ring(Q.pink, [[1.105, Y.step], [1.105, Y.step + 0.03], [1.09, Y.step + 0.05], [1.085, Y.drum - 0.02], [1.07, Y.drum]]);
  ring(Q.gilt, g.near ? [[1.07, Y.drum], [1.1, Y.drum + 0.012], [1.112, Y.drum + 0.035], [1.1, Y.drum + 0.058], [1.06, Y.drum + 0.068], [1.045, Y.drum + 0.085], [1.012, Y.drum + 0.1], [0.965, Y.drum + 0.135], [0.95, Y.foot - 0.012], [0.945, Y.foot], [R, Y.foot]] : [[1.07, Y.drum], [1.11, Y.drum + 0.035], [1.05, Y.drum + 0.075], [0.95, Y.foot], [R, Y.foot]], 50);
  ring(Q.pink, [[R, Y.foot], [R, Y.ring]]);
  ring(Q.gilt, g.near ? [[R, Y.ring], [R + 0.018, Y.ring + 0.006], [R + 0.027, Y.ring + 0.022], [R + 0.018, Y.ring + 0.038], [R + 0.006, Y.ring + 0.044], [R + 0.012, Y.ring + 0.056], [R, Y.ring + 0.066]] : [[R, Y.ring], [R + 0.026, Y.ring + 0.022], [R, Y.ring + 0.066]], 50);
  ring(Q.pink, [[R, Y.ring + 0.06], [R - 0.005, Y.shaft], [R + 0.02, Y.shaft + 0.012]]);
  // the egg-and-dart under the corona, the cord over it
  ring(Q.gilt, [[R + 0.02, Y.shaft + 0.012], [R + 0.035, Y.shaft + 0.02], [R + 0.085, Y.shaft + 0.062], [R + 0.09, Y.shaft + 0.07]]);
  ring(Q.pink, [[R + 0.09, Y.shaft + 0.07], [R + 0.15, Y.shaft + 0.075], [R + 0.165, Y.shaft + 0.09], [R + 0.17, Y.shaft + 0.14], [R + 0.18, Y.shaft + 0.145]]);
  ring(Q.gilt, [[R + 0.18, Y.shaft + 0.145], [R + 0.198, Y.shaft + 0.152], [R + 0.206, Y.shaft + 0.166], [R + 0.198, Y.shaft + 0.18], [R + 0.18, Y.shaft + 0.187]], 60);
  ring(Q.pink, [[R + 0.18, Y.shaft + 0.187], [R + 0.17, Y.crown], [R + 0.08, Y.crown + 0.015], [R + 0.045, Y.crown + 0.05], [R + 0.03, Y.neck - 0.04], [R + 0.032, Y.neck], [0.88, Y.neck]]);
  if (g.near) {
    g.mat(Q.gilt);
    const n = 52, egg = g.part((p) => { p.ball({ rx: 0.034, ry: 0.036, rz: 0.026, segments: 8, rings: 5 }); }), dart = g.part((p) => { p.ball({ rx: 0.008, ry: 0.033, rz: 0.016, segments: 5, rings: 4 }); });
    for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, r = R + 0.062; g.put(i % 2 ? dart : egg, Math.sin(a) * r, Y.shaft + 0.04, Math.cos(a) * r, (a * 180) / Math.PI); }
    const bead = g.part((p) => { p.rotZ(28); p.ball({ rx: 0.02, ry: 0.013, rz: 0.012, segments: 6, rings: 4 }); });
    for (let i = 0; i < 150; i++) { const a = (i * Math.PI) / 75, r = R + 0.2; g.put(bead, Math.sin(a) * r, Y.shaft + 0.166, Math.cos(a) * r, (a * 180) / Math.PI); }
  }
  ring(Q.bronze, g.near ? [[0.915, Y.neck], [0.915, Y.neck + 0.035], [0.9, Y.neck + 0.05], [0.875, TOP - 0.02], [0.862, TOP], [0, TOP]] : [[0.915, Y.neck], [0.87, TOP], [0, TOP]]);
}

/** The board with the name and the two geniuses about it. */
function relief(g, k, env, Q) {
  const cy = 0.967, a = 0.3, b = 0.405, n = g.seg(40, 20, 8), z0 = R - 0.06, z1 = R + 0.028;
  // an egg, a little fuller below; flat before, its rim runs back to the drum
  const rim = (s, z) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * Math.PI, y = Math.sin(t), q = 1 - 0.05 * y; return [Math.cos(t) * a * s * q, Y.foot + cy + y * b * s, z]; });
  g.mat(Q.board);
  g.loft({ rings: g.far ? [rim(1, z0), rim(1, z1)] : [rim(1.03, z0), rim(1.03, z1 - 0.012), rim(1.0, z1)], closed: true, smooth: false, capEnd: true });
  if (g.near) {
    const L = (text, h, y, w) => g.text({ text, h, w, x: 0, y: Y.foot + y, z: z1 - 0.006, mat: k.M.gold, font: 'serif', bold: true, spacing: 0.06 });
    L('Князь', 0.052, 1.235, 0.24);
    L('Италійской', 0.055, 1.14, 0.43);
    L('Графъ', 0.052, 1.045, 0.24);
    L('Суворовъ', 0.074, 0.93, 0.5);
    L('Рымникской.', 0.055, 0.835, 0.46);
    L('1801 г.', 0.046, 0.725, 0.2);
  }
  g.mat(Q.gilt);
  g.push().at(0, Y.foot, 0);
  if (!drawSculpt(g, env, 'suvorov-genii', { far: geniiFar, height: 1.67, brown: true }) && g.near) {
    for (const s of [-1, 1]) {
      g.push().at(s * 0.46, 0.51, R - 0.12).rotY(s * 26);
      g.figure({ h: 1.05, detail: 'low', robe: 'long', hair: 'curls', seed: 3 + s, wings: { span: 0.4, raise: 30, sweep: 10 }, pose: { base: 'stand', armR: s < 0 ? [100, 30, 30] : [20, 20, 20], armL: s > 0 ? [100, 30, 30] : [20, 20, 20] } });
      g.pop();
    }
    g.box({ w: 1.2, h: 0.5, d: 0.16, z: R - 0.04 });
  }
  g.pop();
}

/** The skin of the cast [photos]: olive-brown metal, light green where the rain stands and in streaks below it. */
const SHIELD = [0.34, 0.99, 0.32].map((v, i) => v * SCALE + (i === 1 ? TOP : 0));
const SKIN = { dark: '#57523C', worn: '#8D8659', green: '#A3C29A', edge: 0.85, run: 0.6, scale: 1.5, where: (x, y, z) => Math.max(0.34 + 0.2 * Math.max(0, Math.min(1, (y - TOP - 2.2) / 0.6)), 0.8 * Math.max(0, Math.min(1, (0.85 - Math.hypot(x - SHIELD[0], y - SHIELD[1], z - SHIELD[2])) / 0.25))) };

/** Mars with the shield over the altar; the kit's warrior until the files have come. */
function mars(g, env, Q) {
  const from = g.nv;
  g.push().scale(SCALE);
  if (drawSculpt(g, env, 'suvorov-mars', { far: marsFar, height: 1.9 })) {
    drawSculpt(g, env, 'suvorov-altar', { far: altarFar, height: 1.9 });
    if (!g.far) verdigris(g, from, SKIN);
    blade(g, Q);
    g.pop();
    return;
  }
  g.pop();
  const f = g.figure({ h: 3.3, detail: g.near ? 'medium' : 'low', build: 'heroic', seed: 9, robe: 'short', hem: 0.3, cloak: true, helmet: true, hair: 'short', pose: { base: 'stride', armR: [58, 12, 28], armL: [18, 30, 60], legR: [-12, 6, 3], legL: [16, 12, 4], look: -40, twist: -8 } });
  blade(g.push().scale(SCALE), Q);
  g.pop();
  if (g.far) return;
  g.push().at(0.62, 0, -0.02);
  g.lathe({ profile: [[0.46, 0], [0.4, 0.14], [0.34, 0.5], [0.32, 0.9], [0.4, 1.06], [0.4, 1.15], [0, 1.15]], sides: 3, crease: 20 });
  g.lathe({ profile: [[0.14, 1.15], [0.17, 1.34], [0.1, 1.5], [0, 1.53]], segments: 8, x: 0.12, z: -0.05 });
  g.pop();
  g.push().at(f.handL[0] + 0.1, 1.9, f.handL[2] + 0.14).rotY(60).rotX(84);
  g.lathe({ profile: [[0, 0.07], [0.32, 0.05], [0.44, 0.0], [0, -0.03]], segments: g.seg(20, 10) });
  g.pop();
}

/** The blade: a flat rhombus in section that narrows to its point. */
function blade(g, Q) {
  const { root, tip, flat, half } = BLADE, sub = (p, q) => p.map((v, i) => v - q[i]), len = Math.hypot(...sub(tip, root)), d = sub(tip, root).map((v) => v / len);
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
  const side = unit(cross(d, flat)), face = unit(cross(side, d)), at = (t, w, h) => root.map((v, i) => v + d[i] * t + side[i] * w + face[i] * h);
  const ring = (t, w, h) => [at(t, w, 0), at(t, 0, h), at(t, -w, 0), at(t, 0, -h)], thick = g.far ? 2 : 1;
  g.mat(Q.blade);
  const rings = [ring(-0.01, half * thick, 0.0042 * thick), ring(len - 0.055, half * 0.76 * thick, 0.003 * thick)], end = at(len, 0, 0);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    g.face([rings[0][i], rings[0][j], rings[1][j], rings[1][i]]);
    g.face([rings[1][i], rings[1][j], end]);
  }
  g.mat(Q.bronze);
}

/** The bed of flowers in its kerb, bollards with chains, the lamps that light him. */
function bed(g, Q, env) {
  const [a, b] = BED, cut = 1.5, kerb = 0.14, day = Number.isFinite(env.dayOfYear) ? env.dayOfYear : 180, planted = day >= PLANTED[0] && day < PLANTED[1];
  const oct = (o) => { const x = a + o, z = b + o, c = cut + o * 0.41; return [[-x + c, z], [x - c, z], [x, z - c], [x, -z + c], [x - c, -z], [-x + c, -z], [-x, -z + c], [-x, z - c]]; };
  const square = [[-2.5, 2.5], [2.5, 2.5], [2.5, -2.5], [-2.5, -2.5]];
  if (g.far) {
    g.mat(planted ? Q.red : Q.earth);
    g.prism({ pts: oct(0.4), holes: [square], y0: 0, y1: 0.16, top: true, bottom: false, sides: false });
    return;
  }
  g.mat(Q.kerb);
  g.prism({ pts: oct(0), holes: [oct(-kerb)], y0: 0, y1: 0.14, top: true, bottom: false });
  g.mat(planted && !g.near ? Q.red : Q.earth);
  g.prism({ pts: oct(-kerb), holes: [square], y0: 0, y1: planted ? (g.near ? 0.12 : 0.26) : 0.09, top: true, bottom: false, sides: planted && !g.near });
  const posts = [];
  for (let i = 0; i < 8; i++) { const P = oct(0.32), p = P[i], q = P[(i + 1) % 8]; posts.push(p); if (i % 2 === 0) posts.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); }
  g.mat(Q.iron);
  const post = g.part((p) => {
    p.box({ w: 0.3, h: 0.08, d: 0.3, open: 'b' }); p.box({ w: 0.22, h: 0.06, d: 0.22, y: 0.08, open: 'b' });
    p.lathe({ profile: p.near ? [[0.09, 0.14], [0.07, 0.18], [0.12, 0.22], [0.165, 0.29], [0.17, 0.35], [0.14, 0.43], [0.07, 0.485], [0.05, 0.5], [0.07, 0.54], [0.045, 0.61], [0, 0.68]] : [[0.09, 0.14], [0.17, 0.33], [0.05, 0.5], [0.06, 0.55], [0, 0.68]], segments: p.near ? 14 : 6, crease: 60 });
  });
  for (const [x, z] of posts) g.put(post, x, 0, z);
  const link = g.near ? g.part((p) => { p.torus({ R: 0.04, r: 0.0105, y: 0, segments: 7, tube: 4 }); }) : null;
  for (let i = 0; i < posts.length; i++) {
    const [x0, z0] = posts[i], [x1, z1] = posts[(i + 1) % posts.length], l = Math.hypot(x1 - x0, z1 - z0), n = g.near ? Math.round(l / 0.073) : 4, sag = 0.2;
    const p = (t) => [x0 + (x1 - x0) * t, 0.37 - 4 * sag * t * (1 - t), z0 + (z1 - z0) * t], yaw = (Math.atan2(x1 - x0, z1 - z0) * 180) / Math.PI;
    for (let j = 0; j < n; j++) {
      const m = p((j + 0.5) / n), slope = (Math.atan2(4 * sag * (1 - (2 * j + 1) / n), l) * 180) / Math.PI;
      if (link) { g.push().at(...m).rotY(yaw).rotX(slope).rotZ(j % 2 ? 90 : 0).scale(0.72, 1, 1.12); g.put(link, 0, 0, 0); g.pop(); }
      else { const u = p(j / n), v = p((j + 1) / n); g.quad([u[0], u[1] - 0.012, u[2]], [v[0], v[1] - 0.012, v[2]], [v[0], v[1] + 0.012, v[2]], [u[0], u[1] + 0.012, u[2]]); g.quad([v[0], v[1] - 0.012, v[2]], [u[0], u[1] - 0.012, u[2]], [u[0], u[1] + 0.012, u[2]], [v[0], v[1] + 0.012, v[2]]); }
    }
  }
  // the floodlights in pairs at the corners of the bed
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const d of g.near ? [-0.22, 0.22] : [0]) {
    g.push().at(sx * (a - 0.75) + d * sz, 0.1, sz * (b - 0.75) - d * sx).rotY((Math.atan2(-sx * a, -sz * b) * 180) / Math.PI);
    g.box({ w: 0.05, h: 0.2, d: 0.05, open: 'b' });
    g.push().at(0, 0.3, 0).rotX(-38);
    g.box({ w: 0.34, h: 0.3, d: 0.2, y: -0.15 });
    g.pop();
    g.pop();
  }
  if (!planted || !g.near) return;
  const r = rng('suvorov-monument', 'bed');
  for (let x = -a + 0.3; x < a - 0.2; x += 0.24) for (let z = -b + 0.3; z < b - 0.2; z += 0.24) {
    const u = x + r.range(-0.06, 0.06), v = z + r.range(-0.06, 0.06);
    if (Math.max(Math.abs(u), Math.abs(v)) < 2.62 || Math.abs(u) / a + Math.abs(v) / b > (a + b - cut - 0.3) / ((a + b) / 2) * 0.98 || a - Math.abs(u) + b - Math.abs(v) < cut + 0.25) continue;
    plant(g, r, Q, u, 0.1, v);
  }
}

/** A low plant: a tuft of leaves and three flat heads of flowers over it. */
function plant(g, r, Q, x, y, z) {
  const a0 = r.range(0, 6.28);
  g.mat(Q.leaf);
  for (let i = 0; i < 3; i++) { const a = a0 + i * 2.09, c = Math.cos(a), s = Math.sin(a), w = 0.05, o = 0.13; const p = [x, y, z], q = [x + c * o, y + 0.13, z + s * o], l = [x + c * o * 0.5 - s * w, y + 0.1, z + s * o * 0.5 + c * w], m = [x + c * o * 0.5 + s * w, y + 0.1, z + s * o * 0.5 - c * w]; g.quad(p, l, q, m); g.quad(p, m, q, l); }
  g.mat(Q.red);
  for (let i = 0; i < 5; i++) { // heads of petals: low pyramids, so that they are seen from every side
    const a = a0 + 0.8 + i * 1.57 + r.range(-0.3, 0.3), o = i ? r.range(0.07, 0.1) : 0, h = y + r.range(0.12, 0.19), w = r.range(0.058, 0.075), cx = x + Math.cos(a) * o, cz = z + Math.sin(a) * o, p = [0, 1, 2, 3].map((q) => [cx + Math.sin(a + q * 1.571) * w, h - 0.03, cz + Math.cos(a + q * 1.571) * w]);
    for (let q = 0; q < 4; q++) g.face([p[q], p[(q + 1) % 4], [cx, h + 0.012, cz]]);
  }
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 5, d: 5, y0: 0, y1: 0.21 });
  c.box({ x: 0, z: 0, w: 4.2, d: 4.2, y0: 0.21, y1: Y.step });
  c.cylinder({ x: 0, z: 0, r: 1.1, n: 16, y0: Y.step, y1: Y.foot });
  c.cylinder({ x: 0, z: 0, r: 0.98, n: 16, y0: Y.foot, y1: TOP });
}
