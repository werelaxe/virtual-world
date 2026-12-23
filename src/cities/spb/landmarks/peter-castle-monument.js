/**
 * Памятник Петру I у Михайловского замка («Прадеду правнук»): modelled by Bartolomeo Carlo Rastrelli the elder in
 * 1716-1724, cast by 1747, set up by Paul I in 1800. Dossier: docs/style/landmarks.md §3.14, "Surroundings".
 *
 * Local frame: origin = the dossier's point (59.93921, 30.33854 [M]) on the axis of the castle's south front,
 * 140 m in front of it; +z = 161°, the way the horse walks (away from the castle, down the alley).
 *
 * The group is a calm baroque parade, the opposite of the Bronze Horseman: modelled in clay by
 * scripts/equestrian/groups/rastrelli-peter.js and baked into peter-castle-monument/sculpts/. The pedestal from the photographs: two courses of light grey granite with a weathered top; a die of pink and
 * white marble with corner piers and narrow grey insets; dark mouldings round a pink frieze, a heavy grey cornice, a pink
 * attic and a plinth of dark bronze. In front a slab of grey marble with the gilt words «ПРАДѢДУ ПРАВНУКЪ 1800», over it
 * the gilt eagle with the shield of Moscow and, higher up on the cornice, the crown; behind, a gilt wreath over a trophy
 * of banners and a cannon; on the long sides two bronze reliefs: the sea fight of Gangut on the horse's right, the battle
 * of Poltava on its left. Heights and widths are read from the photographs against the 9.8 m of the whole [E].
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { boxPlan, tier, reliefOn, finishOf, tassel } from '../../../world/landmark/ext/equestrian/ornament.js';
import { verdigris } from '../../../world/landmark/ext/equestrian/verdigris.js';
import { lockMesh, strap } from '../../../world/landmark/ext/equestrian/trimmings.js';
import { sceneTools } from '../../../world/landmark/ext/equestrian/relief-scene.js';
import { grid } from '../../../world/landmark/kit/figure/mesh.js';
import groupFar from './peter-castle-monument/sculpts/rastrelli-peter.far.js';

const TOP = 5.12;
/** The die: width, length; the corner piers on the long sides. */
const W = 2.5, L = 5.4, PIER = 1.05;
const REL = { w: 2.6, h: 1.76, y: 1.72 };
const TAU = Math.PI * 2;
/** The skin of the bronze: near black, a grey green on what lies open to the rain. */
const SKIN = { dark: '#343831', worn: '#5F675B', green: '#739889', edge: 0.5, run: 0.3, scale: 1.5 };

export const meta = {
  id: 'peter-castle-monument',
  name: 'Памятник Петру I у Михайловского замка',
  replaces: [],
  at: { lat: 59.93921, lon: 30.33854 },
  facing: 161,
  ground: 'curb',
  radius: 7,
  height: 9.8,
  nearTo: 78, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 200,
  clear: [{ r: 5.5, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  studio: { detail: [0, 6.5, 0, 9, 40, 8] },
};

/** The baked sculpture a level needs (src/world/landmark/sculpt.js). */
export const sculpts = (q) => sculptFiles('rastrelli-peter', q, (name) => new URL(`./peter-castle-monument/sculpts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env), K = k.KIND, M = k.M, near = g.near;
  const Q = {
    step: k.mat(K.stone, '#8A8078', { flood: 0.34 }),
    granite: k.mat(K.stone, '#B9B7B2', { pattern: k.PATTERN.ashlar, param: 58, flood: 0.4 }),
    pink: k.mat(K.marble, '#B5A59E', { flood: 0.42 }),
    grey: k.mat(K.marble, '#7C8388', { flood: 0.4 }),
    dark: k.mat(K.polished, '#7E766C', { flood: 0.34 }),
    // very dark bronze; the green, only where the rain has run, is laid on vertex by vertex
    bronze: k.mat(K.patina, g.far ? '#464B43' : '#40443C', { flood: 0.62 }),
  };
  const aged = (from) => { if (!g.far) verdigris(g, from, SKIN); };

  /* the steps and the granite */
  g.mat(Q.step);
  g.box({ w: 5.5, h: 0.12, d: 8.4, open: 'b' });
  g.box({ w: 4.2, h: 0.22, d: 7.1, y: 0.12, open: 'b' });
  const plan = near || g.mid ? pierPlan() : boxPlan(W, L);
  g.mat(Q.granite);
  tier(g, plan, [[0.24, 0.34], [0.24, 0.84], [0.225, 0.845], [0.225, 1.3], [0.2, 1.34], [0.035, 1.52]]);
  /* the marble */
  g.mat(Q.pink);
  tier(g, plan, [[0.035, 1.52], [0.035, 1.56], [0, 1.6], [0, 3.7]]);
  g.mat(Q.dark);
  tier(g, plan, [[0, 3.7], [0.05, 3.71], [0.065, 3.745], [0.05, 3.78], [0.01, 3.79]]);
  g.mat(Q.pink);
  tier(g, plan, [[0.01, 3.79], [0.01, 4.05]]);
  g.mat(Q.dark);
  tier(g, plan, [[0.01, 4.05], [0.04, 4.06], [0.05, 4.1], [0.11, 4.15], [0.12, 4.19], [0.17, 4.2], [0.18, 4.24], [0.27, 4.26], [0.275, 4.36], [0.3, 4.39], [0.3, 4.43], [0.05, 4.47], [-0.09, 4.475]]);
  const top = boxPlan(W - 0.1, L - 0.1);
  g.mat(Q.pink);
  tier(g, top, [[0, 4.44], [0, 4.76], [-0.02, 4.78], [-0.13, 4.785]]);
  g.mat(Q.bronze);
  const plate = g.nv;
  tier(g, top, [[-0.13, 4.785], [-0.13, TOP - 0.04], [-0.15, TOP], [-0.16, TOP]], { cap: true });
  aged(plate);

  const F = finishOf(g, 5);
  /* narrow grey insets on the corner piers, the frames of the reliefs, the slabs of the short sides */
  if (!g.far) {
    g.mat(Q.grey);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      g.push().at(x * W * 0.5, 1.9, z * (L / 2 - PIER / 2)).rotY(x * 90);
      g.box({ w: 0.42, h: 1.55, d: 0.02 });
      g.pop();
    }
  }
  for (const s of [-1, 1]) {
    g.push().at(0, 0, s * L * 0.5).rotY(s > 0 ? 0 : 180);
    g.mat(Q.grey);
    g.box({ w: 1.9, h: 1.86, d: 0.05, y: 1.68 });
    if (near) {
      g.mat(M.iron);
      for (const x of [-1, 1]) for (const y of [1.69, 3.53]) g.box({ w: 0.05, h: 0.05, d: 0.075, x: x * 0.78, y: y - 0.02 });
    }
    g.mat(M.gold).flood(1);
    F.sync();
    if (s > 0) front(g, k, F);
    else if (!g.far) trophy(g, F);
    g.pop();
  }

  /* the reliefs */
  g.mat(Q.bronze);
  F.sync();
  const cast = g.nv;
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.075);
    reliefOn(g, F, (u) => ({ p: [x, -s * u], n: [s, 0] }), REL.w, REL.h, REL.y, { frame: 0.075 }, near ? (place) => (s < 0 ? gangut : poltava)(sceneTools(g, F, place, REL.w - 0.17, REL.h - 0.17)) : null);
  }

  /* the statue: the horse stands on two low mounds of the plinth */
  g.mat(Q.bronze);
  g.push().at(0, TOP, -0.12);
  // until the file has arrived the kit's horse and rider stand in
  if (!drawSculpt(g, env, 'rastrelli-peter', { far: groupFar })) g.rider({ h: 2.75, pose: 'walk', detail: 'medium', rider: { h: 3.5, robe: 'short', cloak: true, hair: 'curls', headdress: 'wreath', pose: { base: 'ride', armR: [40, 20, 50], armL: [25, 10, 80] } } });
  if (near) for (const [x, z, rx, rz, h] of [[-0.2, -1.62, 0.34, 0.6, 0.1], [0.15, -0.52, 0.36, 0.75, 0.05]]) {
    g.push().at(x, -0.01, z).scale(rx, h, rz);
    g.lathe({ profile: [[1, 0], [0.93, 0.35], [0.7, 0.75], [0.35, 0.96], [0, 1]], segments: 14 });
    g.pop();
  }
  g.pop();
  aged(cast);
  g.flood(1);
  return g;
}

/** The plan of the die: corner piers stand 7 cm before the long sides. */
function pierPlan() {
  const a = W / 2, b = L / 2, c = a - 0.075, d = b - PIER;
  return [[-a, b], [a, b], [a, d], [c, d], [c, -d], [a, -d], [a, -b], [-a, -b], [-a, -d], [-c, -d], [-c, d], [-a, d]];
}

/** The gilt eagle, the crown on the cornice, the words. */
function front(g, k, F) {
  const near = g.near;
  if (g.far) return void g.box({ w: 0.75, h: 0.6, d: 0.1, y: 3.5 });
  g.push().at(0, 3.45, 0.14);
  g.eagle({ h: 0.68, heads: 2, crown: true, detail: near ? 'medium' : 'low', raise: 40 });
  if (near) {
    // the shield of Moscow over a star of rays
    g.push().at(0, 0.29, 0.115);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU, d = [Math.sin(a), Math.cos(a)];
      lockMesh(g, F, [[d[0] * 0.04, d[1] * 0.04, -0.015], [d[0] * 0.1, d[1] * 0.11, -0.008], [d[0] * 0.165, d[1] * 0.18, -0.02]], 0.03, 0.012, { up: [0, 0, 1], ridges: 0, rows: 3, seg: 6, root: 1, full: 0.2, tip: 0.05 });
    }
    const e = (q, z) => [[-0.075, 0.09], [0.075, 0.09], [0.078, -0.03], [0.045, -0.085], [0, -0.115], [-0.045, -0.085], [-0.078, -0.03]].map(([x, y]) => [x * q, y * q, z]);
    grid(g, F, [e(1, -0.02), e(1, 0.018), e(0.92, 0.024), e(0.88, 0.014), e(0.03, 0.014)], { closed: true, flip: true });
    g.withLod('mid', () => { g.push().at(0, -0.055, 0.016).rotY(-90).scale(0.4, 1, 1); g.horse({ h: 0.072, detail: 'low', pose: { base: 'trot' } }); g.pop(); });
    g.pop();
  }
  g.pop();
  // the crown of the empire on the face of the cornice
  g.push().at(0, 4.16, 0.33);
  g.lathe({ profile: [[0.075, 0], [0.09, 0.01], [0.09, 0.035], [0.075, 0.04], [0.11, 0.09], [0.1, 0.135], [0.045, 0.165], [0.02, 0.17], [0.03, 0.19], [0.02, 0.21], [0, 0.215]], segments: g.seg(14, 8), lobes: near ? 7 : 0, lobeDepth: 0.08 });
  g.box({ w: 0.014, h: 0.07, d: 0.014, y: 0.21 });
  g.box({ w: 0.045, h: 0.014, d: 0.014, y: 0.245 });
  g.pop();
  if (!near) return;
  // the first letter of each word is a third taller, all widely spaced
  for (const [t, y, h] of [['ПРАДѢДУ', 3.13, 0.15], ['ПРАВНУКЪ', 2.72, 0.15], ['1800', 2.26, 0.17]]) {
    const wd = (c, i) => (i === 0 && c === 'П' ? 1.35 : 1) * h * (c === '1' ? 0.75 : 1.12);
    let u = -[...t].reduce((q, c, i) => q + wd(c, i), 0) / 2;
    [...t].forEach((c, i) => {
      const w = wd(c, i);
      g.text({ text: c, h: i === 0 && c === 'П' ? h * 1.32 : h, x: u + w / 2, y: y + (i === 0 && c === 'П' ? h * 0.16 : 0), z: 0.052, mat: k.M.gold, align: 'center', font: 'serif' });
      u += w;
    });
  }
}

/** Behind: a laurel wreath over banners, a cannon with a ball, a helmet and a sword, all gilt. */
function trophy(g, F) {
  const near = g.near, line = (p, w, th, n) => strap(g, F, p, w, th, { up: [0, 0, 1], n: n || p.length - 1 });
  // the wreath
  const n = near ? 11 : 5, R = 0.23, cy = 3.16;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const a = Math.PI - (0.25 + (i / n) * 2.75), c = [s * Math.sin(a) * R * 0.92, cy + Math.cos(a) * R, 0.06];
    const d = [s * -Math.cos(a), Math.sin(a)], o = [s * Math.sin(a), Math.cos(a)];
    for (const q of near ? [-1, 1] : [0]) {
      const v = [d[0] + o[0] * q * 0.75, d[1] + o[1] * q * 0.75], l = 0.105 / Math.hypot(...v);
      lockMesh(g, F, [c, [c[0] + v[0] * l * 0.5, c[1] + v[1] * l * 0.5, 0.085], [c[0] + v[0] * l, c[1] + v[1] * l, 0.07]], near ? 0.021 : 0.05, 0.007, { up: [0, 0, 1], rows: 4, seg: 5, ridges: 2, root: 0.25, full: 0.5 });
    }
  }
  if (near) {
    line(Array.from({ length: 19 }, (_, i) => { const a = Math.PI - 0.12 - (i / 18) * 6.04; return [Math.sin(a) * R * 0.92, cy + Math.cos(a) * R, 0.058]; }), 0.014, 0.012);
    for (const s of [-1, 1]) lockMesh(g, F, [[0, cy - R, 0.07], [s * 0.06, cy - R - 0.01, 0.085], [s * 0.07, cy - R - 0.08, 0.07], [s * 0.09, cy - R - 0.13, 0.07]], 0.02, 0.006, { up: [0, 0, 1], rows: 5, seg: 5, tip: 0.9 });
  }
  // the banners: staffs from the middle of the foot outwards, the cloth heaped over the cannon
  g.box({ w: 1.7, h: 0.07, d: 0.09, y: 1.73, z: 0.05 });
  for (const s of [-1, 1]) for (const [x, y, m] of [[0.76, 2.62, 0], [0.64, 2.74, 1]]) {
    const tip = [s * x, y, 0.1 - 0.02 * m], foot = [-s * 0.3, 1.95 + 0.1 * m, 0.06], at = (t) => [0, 1, 2].map((q) => foot[q] + (tip[q] - foot[q]) * t);
    line([foot, tip], 0.024, 0.024);
    lockMesh(g, F, [at(0.97), at(1.02), at(1.12)], 0.032, 0.014, { up: [0, 0, 1], rows: 3, seg: 6, ridges: 0, root: 0.4, full: 0.35, tip: 0.05 });
    const e0 = at(0.92), e1 = at(0.4);
    lockMesh(g, F, [e0, [e0[0] * 0.86, e0[1] - 0.22, 0.13], [e0[0] * 0.62, e0[1] - 0.42, 0.16], [e0[0] * 0.3, 1.98 + 0.05 * m, 0.17], [s * -0.04, 1.86, 0.12]], 0.2 - 0.03 * m, 0.055, { up: [0, 0, 1], rows: near ? 12 : 4, seg: near ? 18 : 6, ridges: 5, cut: 0.55, root: 0.35, full: 0.5, tip: 0.3, ph: m + s });
    lockMesh(g, F, [e0, [(e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2 - 0.06, 0.13], [e1[0], e1[1] - 0.06, 0.13]], 0.11, 0.04, { up: [0, 0, 1], rows: near ? 9 : 3, seg: near ? 14 : 5, ridges: 4, cut: 0.5, root: 0.5, full: 0.5, tip: 0.6, ph: m });
    if (near) for (const q of [0, 1]) tassel(g, F, [e0[0] + s * (0.02 + 0.03 * q), e0[1] - 0.03 - 0.05 * q, 0.12], 0.12, 0.022);
  }
  // the cannon, the ball, the helmet, the sword
  g.push().at(0.62, 1.86, 0.1).rotZ(92);
  g.lathe({ profile: [[0, 0], [0.085, 0], [0.095, 0.03], [0.075, 0.06], [0.082, 0.4], [0.098, 0.42], [0.098, 0.46], [0.088, 0.5], [0.1, 0.86], [0.112, 0.9], [0.1, 0.94], [0.05, 0.98], [0.035, 1.02], [0.045, 1.06], [0, 1.09]], segments: g.seg(14, 7) });
  g.pop();
  g.lathe({ profile: [[0, 0], [0.05, 0.012], [0.082, 0.05], [0.09, 0.09], [0.075, 0.14], [0.04, 0.17], [0, 0.18]], x: 0.66, y: 1.79, z: 0.11, segments: g.seg(12, 6) });
  g.push().at(-0.66, 1.86, 0.11).rotZ(14);
  g.lathe({ profile: [[0.125, 0], [0.135, 0.015], [0.112, 0.03], [0.12, 0.1], [0.1, 0.18], [0.055, 0.225], [0, 0.235]], segments: g.seg(16, 8) });
  if (near) lockMesh(g, F, [[0.12, 0.16, 0], [0.06, 0.28, 0], [-0.05, 0.3, 0], [-0.13, 0.2, 0]], 0.025, 0.03, { up: [0, 0, 1], rows: 8, seg: 8, ridges: 3, root: 0.7, tip: 0.6 });
  g.pop();
  if (near) {
    line([[-0.2, 1.83, 0.15], [-0.5, 1.8, 0.15], [-0.68, 1.785, 0.15]], 0.04, 0.02);
    line([[-0.51, 1.86, 0.155], [-0.5, 1.75, 0.155]], 0.022, 0.022);
  }
}

/* ------------------------------------------------------------------------------------------------ the reliefs */

/** Gangut, 27 July 1714: the stern of the flagship under a furled sail, the galleys, Fame over the smoke, the lion of Sweden on a cloud. */
function gangut(q) {
  const { sheet, line } = q;
  q.waves(0.3, 0.06);
  // the flagship at the left edge: the carved stern, the cabin with its windows, the mast with the yard, the sail and the great flag
  sheet((P) => {
    const st = (z) => [[0.1, 0.36], [0.2, 0.34], [0.205, 0.22], [0.15, 0.2], [0.105, 0.21]].map(([u, v]) => P(u, v, z)), c = P(0.152, 0.28, 0.12);
    const inn = st(0.12).map((p) => p.map((v, i) => c[i] + (v - c[i]) * 0.8));
    grid(q.g, q.F, [st(0), st(0.115), inn, inn.map(() => P(0.152, 0.28, 0.135))], { closed: true, flip: true });
    for (const s of [-1, 1]) lockMesh(q.g, q.F, [P(0.152, 0.385, 0.12), P(0.152 + s * 0.03, 0.392, 0.125), P(0.152 + s * 0.052, 0.36, 0.12)], 0.022, 0.018, { up: [0, 0, 1], rows: 6, seg: 6 });
    for (let i = 0; i < 9; i++) { const a = (i / 8) * TAU; line([P(0.152 + Math.cos(a) * 0.022, 0.285 + Math.sin(a) * 0.034, 0.138), P(0.152 + Math.cos(a + 0.7) * 0.026, 0.285 + Math.sin(a + 0.7) * 0.04, 0.138)], 0.014, 0.012, 1); }
    const side = [[0.0, 0.33], [0.1, 0.36], [0.105, 0.21], [0.1, 0.1], [0.05, 0.09], [0.0, 0.1]].map(([u, v]) => [u, v]);
    const sc = [0.05, 0.22];
    grid(q.g, q.F, [side.map(([u, v]) => P(u, v, 0.02)), side.map(([u, v]) => P(u, v, 0.085)), side.map(([u, v]) => P(sc[0] + (u - sc[0]) * 0.1, sc[1] + (v - sc[1]) * 0.1, 0.1))], { closed: true, flip: true });
    for (const v of [0.31, 0.21, 0.17]) line([P(0.0, v - 0.02, 0.1), P(0.1, v + 0.008, 0.1)], 0.014, 0.014, 1);
    for (const u of [0.055, 0.08]) line([P(u, 0.235, 0.098), P(u, 0.285, 0.098)], 0.028, 0.012, 1);
    line([P(0.03, 0.38, 0.05), P(0.03, 0.84, 0.045)], 0.06, 0.055, 1);
    for (const v of [0.42, 0.45, 0.7, 0.73, 0.76]) line([P(0.008, v, 0.055), P(0.052, v, 0.055)], 0.016, 0.06, 1);
    line([P(0.0, 1.0, 0.05), P(0.2, 0.74, 0.05)], 0.02, 0.022, 1);
    line([P(0.102, 0.39, 0.05), P(0.102, 0.63, 0.05)], 0.02, 0.022, 1);
    for (const u of [0.045, 0.062]) line([P(u, 0.78, 0.03), P(u + 0.018, 0.45, 0.03)], 0.007, 0.007, 1);
    for (let i = 0; i < 7; i++) line([P(0.046 + i * 0.0025, 0.76 - i * 0.045, 0.034), P(0.063 + i * 0.0025, 0.76 - i * 0.045, 0.034)], 0.007, 0.007, 1);
  });
  q.cloth([[0.01, 0.9], [0.06, 0.8, 0.07], [0.12, 0.8, 0.07], [0.165, 0.84]], 0.04, { ridges: 6, seg: 20, rows: 12 });
  q.cloth([[0.15, 0.82], [0.165, 0.7, 0.06], [0.22, 0.63, 0.06], [0.26, 0.66, 0.06], [0.275, 0.58, 0.05]], 0.034, { ridges: 5, seg: 16, rows: 12, tip: 0.3 });
  q.cloth([[0.104, 0.5], [0.15, 0.49, 0.06], [0.2, 0.44, 0.05], [0.27, 0.39, 0.04]], 0.066, { ridges: 7, seg: 24, rows: 12, tip: 0.35 });
  for (const [u, h] of [[0.018, 0.2], [0.045, 0.22]]) q.figure(u, 0.33, 0.35, 60, h, { base: 'stand', armR: [40, 20, 60], armL: [20, 20, 50] });
  // the fleet
  q.ship(0.35, 0.22, 0.32, 0.8, [[0.255, 0.52], [0.285, 0.57], [0.325, 0.54]]);
  q.ship(0.37, 0.52, 0.3, 0.9, [[0.4, 0.5], [0.445, 0.57], [0.495, 0.54]]);
  q.ship(0.54, 0.62, 0.37, 0.5, [[0.56, 0.46], [0.58, 0.48], [0.605, 0.47]], { bare: true });
  q.ship(0.63, 0.72, 0.33, 0.7, [[0.645, 0.55], [0.675, 0.53], [0.7, 0.56]]);
  q.ship(0.985, 0.745, 0.2, 1.35, [[0.765, 0.6], [0.862, 0.67]]);
  q.cloth([[0.93, 0.63], [0.9, 0.5, 0.06], [0.92, 0.44, 0.06], [0.88, 0.4, 0.05]], 0.045, { ridges: 6, seg: 20, rows: 12 });
  for (let i = 0; i < 5; i++) q.figure(0.79 + i * 0.03, 0.215, 0.3, -60 + i * 25, 0.1, 'stand');
  // the boat with three rowers
  q.ship(0.23, 0.42, 0.115, 0.8, []);
  for (const [u, d, h] of [[0.26, 60, 0.21], [0.35, -70, 0.2], [0.295, 80, 0.17]]) q.figure(u, 0.06, 0.45, d, h * 1.5, { base: 'sit', armR: [70, 10, 30], armL: [60, 10, 30], lean: 22 }, { z: 0.06 });
  // Fame with the wreath, the genius with the trumpet, the lion
  q.cloud(0.4, 0.66, 0.07, 0.035, 6, 3);
  q.cloud(0.56, 0.7, 0.075, 0.03, 7, 5);
  q.cloud(0.81, 0.78, 0.085, 0.045, 9, 9);
  q.figure(0.52, 0.66, 0.42, 24, 0.56, { base: 'stand', armR: [96, 10, 6], armL: [40, 40, 30], legR: [24, 40, 10], legL: [-14, 46, 14], look: 10 }, { roll: 66, dress: 'nude', hair: 'bun', female: true, fine: true, z: 0.05 });
  q.cloth([[0.4, 0.79, 0.075], [0.44, 0.755, 0.1], [0.49, 0.72, 0.1], [0.54, 0.665, 0.08]], 0.034, { ridges: 6, seg: 20, rows: 12, root: 0.6, tip: 0.8 });
  q.cloth([[0.42, 0.77, 0.09], [0.4, 0.73, 0.1], [0.43, 0.7, 0.09], [0.4, 0.66, 0.06]], 0.018, { ridges: 4, rows: 10, tip: 0.3 });
  q.wing([0.44, 0.83], [0.53, 0.86], 0.14);
  sheet((P) => line(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU, c = P(0.298, 0.8, 0.06); return [c[0] + Math.cos(a) * 0.036, c[1] + Math.sin(a) * 0.042, 0.06]; }), 0.02, 0.018));
  q.figure(0.585, 0.7, 0.42, 60, 0.3, { base: 'stand', armR: [96, 5, 10], armL: [90, 5, 20], legR: [40, 60, 10], legL: [20, 40, 10] }, { dress: 'nude', roll: 12, z: 0.045 });
  q.wing([0.565, 0.8], [0.5, 0.86], 0.1);
  sheet((P) => lockMesh(q.g, q.F, [P(0.6, 0.79, 0.06), P(0.65, 0.82, 0.06), P(0.69, 0.85, 0.06)], 0.03, 0.026, { up: [0, 0, 1], rows: 6, seg: 7, ridges: 0, root: 0.25, full: 0.98, tip: 0.95 }));
  q.lion(0.82, 0.785, 0.17);
}

/** Poltava, 27 June 1709: Peter and his generals at the gallop, the Swedes thrown back, Fame above them. */
function poltava(q) {
  const { sheet, line } = q;
  q.waves(0.13, 0.05, 0.7);
  // the ranks behind, heads and hats over one another
  for (const [i, u] of [0.35, 0.377, 0.404, 0.431, 0.458, 0.485, 0.512].entries()) q.figure(u, 0.2 + (i % 2) * 0.045, i % 2 ? 0.16 : 0.26, -75, 0.36, 'stand', { tricorne: true });
  for (const [i, u] of [0.87, 0.9, 0.93, 0.96].entries()) q.figure(u, 0.16 + (i % 2) * 0.06, 0.3, -80, 0.5, 'stand', { tricorne: true });
  sheet((P) => { for (let i = 0; i < 9; i++) line([P(0.35 + i * 0.022, 0.42, 0.02), P(0.36 + i * 0.022, 0.55 + 0.02 * (i % 3), 0.02)], 0.007, 0.009, 1); });
  // the banner between the riders
  sheet((P) => line([P(0.665, 0.3, 0.03), P(0.655, 0.82, 0.03)], 0.014, 0.014, 1));
  q.cloth([[0.656, 0.77], [0.668, 0.68, 0.05], [0.675, 0.58, 0.05], [0.69, 0.48]], 0.034, { ridges: 5, seg: 18, rows: 10 });
  // the second general, then the emperor with his sword over the horse's head
  q.horse(0.82, 0.04, 0.42, -90, 0.6, 'levade', { pose: { base: 'ride', armR: [30, 20, 70], armL: [30, 15, 70] }, fine: true, seed: 5 });
  q.horse(0.7, 0.1, 0.25, -80, 0.58, 'levade', { pose: { base: 'ride', armR: [30, 20, 70], armL: [30, 15, 70] }, seed: 9 });
  q.horse(0.58, 0.03, 0.5, -90, 0.62, 'levade', { pose: { base: 'ride', armR: [118, 6, 6], armL: [30, 15, 70], look: 8 }, fine: true, seed: 3 });
  sheet((P) => line([P(0.475, 0.665, 0.1), P(0.34, 0.735, 0.08)], 0.018, 0.012, 1));
  // the melee at the left, the fallen, the stump
  for (const [u, v, h, d] of [[0.07, 0.2, 0.3, 90], [0.17, 0.27, 0.26, -90], [0.24, 0.19, 0.28, 90], [0.12, 0.38, 0.2, 90], [0.27, 0.36, 0.19, -90]]) q.horse(u, v, 0.3, d, h, u > 0.15 && u < 0.2 ? 'rear' : 'levade', { pose: { base: 'ride', armR: [140, 20, 20], armL: [40, 10, 60] } });
  for (const [u, v, r] of [[0.26, 0.09, 84], [0.1, 0.05, -80], [0.5, 0.04, 82], [0.78, 0.04, -84]]) q.figure(u, v, 0.35, 90, 0.4, { base: 'stand', armR: [120, 30, 30], armL: [30, 40, 20], legR: [30, 50, 0] }, { roll: r });
  sheet((P) => {
    lockMesh(q.g, q.F, [P(0.33, 0.1, 0.05), P(0.33, 0.2, 0.06), P(0.345, 0.3, 0.05)], 0.05, 0.05, { up: [0, 0, 1], rows: 6, seg: 10, ridges: 4, cut: 0.6, root: 1, full: 0.2, tip: 0.8 });
    for (let i = 0; i < 6; i++) line([P(0.02 + i * 0.045, 0.42, 0.02), P(0.05 + i * 0.05, 0.56 + 0.03 * (i % 2), 0.02)], 0.006, 0.008, 1);
  });
  // Fame with the trumpet, the genius with a palm, the clouds, the arc of the zodiac
  q.cloud(0.25, 0.68, 0.075, 0.035, 8, 2);
  q.cloud(0.39, 0.62, 0.08, 0.03, 8, 4);
  q.cloud(0.84, 0.72, 0.08, 0.04, 9, 6);
  q.figure(0.4, 0.63, 0.42, 24, 0.46, { base: 'stand', armR: [96, 10, 6], armL: [60, 40, 20], legR: [24, 40, 10], legL: [-14, 46, 14] }, { roll: -52, dress: 'nude', hair: 'bun', female: true, fine: true, z: 0.05 });
  q.cloth([[0.47, 0.8, 0.075], [0.445, 0.74, 0.1], [0.42, 0.69, 0.1], [0.385, 0.64, 0.08]], 0.032, { ridges: 6, seg: 20, rows: 12, root: 0.6, tip: 0.8 });
  q.wing([0.44, 0.82], [0.35, 0.9], 0.14);
  q.figure(0.28, 0.66, 0.42, -40, 0.4, { base: 'stand', armR: [96, 5, 10], armL: [90, 5, 20], legR: [20, 30, 10], legL: [-10, 40, 10] }, { roll: -34, dress: 'nude', female: true, z: 0.05 });
  q.cloth([[0.26, 0.8, 0.075], [0.255, 0.75, 0.095], [0.27, 0.7, 0.095], [0.25, 0.65, 0.07]], 0.024, { ridges: 5, seg: 18, rows: 10, root: 0.6, tip: 0.8 });
  q.wing([0.23, 0.83], [0.3, 0.92], 0.11);
  sheet((P) => {
    lockMesh(q.g, q.F, [P(0.2, 0.85, 0.06), P(0.15, 0.88, 0.06), P(0.1, 0.9, 0.06)], 0.03, 0.026, { up: [0, 0, 1], rows: 6, seg: 7, ridges: 0, root: 0.25, full: 0.98, tip: 0.95 });
    const arc = (r) => Array.from({ length: 9 }, (_, i) => { const a = 1.5 - i * 0.16; return P(0.55 + Math.cos(a) * r, 0.44 + Math.sin(a) * r * 1.35, 0.015); });
    line(arc(0.38), 0.01, 0.012);
    line(arc(0.42), 0.01, 0.012);
    for (let i = 0; i < 4; i++) line([P(0.43 + i * 0.03, 0.7 - i * 0.03, 0.06), P(0.47 + i * 0.03, 0.78 - i * 0.03, 0.06)], 0.012, 0.01, 1);
  });
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 5.5, d: 8.4, y0: 0, y1: 0.12 });
  c.box({ x: 0, z: 0, w: 4.2, d: 7.1, y0: 0.12, y1: 0.34 });
  c.box({ x: 0, z: 0, w: W + 0.48, d: L + 0.48, y0: 0.34, y1: 1.5 });
  c.box({ x: 0, z: 0, w: W, d: L, y0: 1.5, y1: TOP });
}
