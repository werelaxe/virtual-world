/**
 * Медный всадник (1768–1782, É. M. Falconet; head by M.-A. Collot, serpent by F. Gordeev). Dossier:
 * docs/style/landmarks.md §3.6.
 *
 * Local frame: origin = the mapped point of the monument (node «Петру Великому») on the ground of the lawn,
 * +z = where the horse looks: the Neva (324°); +x = towards the Senate (234°), −x = towards the Admiralty (54°).
 *
 * The Thunder Stone (ext/equestrian/thunder-stone.js): a granite wave 14 m long and 6 m wide at the foot [K], its crest
 * 5.1 m high with a square nose over a deep hollow. On the crest the group (ext/equestrian/falconet.js), 5.35 m high:
 * the horse rearing on its folded hind legs, the tail on the serpent, Peter with the right hand stretched over the
 * river. Total 10.4 m [S]. Bronze letters stand straight on the granite, no slab: photographs from both sides show the
 * Latin text on the horse's left (the Senate side) and the Russian one on its right (the Admiralty side).
 */
import { falconet } from '../../../world/landmark/ext/equestrian/falconet.js';
import { noise3, smooth } from '../../../world/landmark/ext/equestrian/clay.js';
import { thunderStone, topAt, INSCR, CRACKS } from '../../../world/landmark/ext/equestrian/thunder-stone.js';

export const meta = {
  id: 'bronze-horseman',
  name: 'Медный всадник',
  replaces: [],
  at: { e: -757.9, n: -291.75 },
  facing: 324,
  ground: 'curb',
  radius: 12,
  height: 10.4,
  nearTo: 90, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 340,
  clear: [{ x: 0, z: -1.5, r: 9.5, props: true, barriers: true }],
  flood: { color: '#FFE2B8', strength: 1.15 },
  studio: { detail: [0, 7.8, -0.5, 9, 60, 4] },
};

/** The origin of the group along the axis: the hind hooves stand 0.7 and 1.3 m behind it. */
const GROUP = 0.55;

/** The letters on one flank, big words with small ones after them; `side` 1 = the Senate side. */
function inscription(g, k, side, lines) {
  const mat = k.mat(k.KIND.bronze, '#46483C');
  g.push().rotY(side * 90).at(-side * INSCR.z, INSCR.y, INSCR.x(INSCR.y) + 0.022).rotX((-INSCR.lean * 180) / Math.PI);
  let y = 0.34;
  for (const [big, small, h, x, w, w2] of lines) {
    if (big) g.text({ text: big, h, w, x: x + w / 2, y, z: 0, mat, font: 'serif', bold: true, spacing: 0.08, align: 'center' });
    if (small) g.text({ text: small, h: h * 0.64, w: w2, x: x + w + (big ? 0.18 : 0) + w2 / 2, y, z: 0, mat, font: 'serif', bold: true, spacing: 0.08, align: 'center' });
    y -= 0.33;
  }
  g.pop();
}

/** The granite: calm planes, the hollows and the foot a little darker. */
function stone(g, k) {
  const C = thunderStone();
  // param 2: a boulder of coarse grain, modelled by the floodlights at night (material.js)
  g.mat(k.mat(k.KIND.stone, '#ADA59E', { param: 2 })).flood(0.42);
  const v0 = g.nv;
  const cell = g.near ? 0.135 : g.mid ? 0.42 : 1.1;
  C.emit(g, { cell, eps: g.near ? cell * 0.34 : cell * 0.62, ao: g.near ? 0.9 : 1.2, finish: false, paint: g.far ? null : (p, n, cav) => g.ao(1 - 0.55 * cav * cav - 0.12 * Math.max(0, 0.6 - p[1])) });
  // the granite is never one grey: large weathered patches, rain runs down the flanks, a coarse grain, dirt in the hollows
  if (!g.far) for (let i = v0; i < g.nv; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], c = i * 4;
    const patch = noise3(x * 0.8 + 3, y * 0.8, z * 0.7) - 0.5, grain = noise3(x * 4.1, y * 4.1 + 7, z * 4.1) - 0.5, run = smooth(0.56, 0.8, noise3(z * 1.7 + x, y * 0.22, x * 1.7 + 11));
    const m = (1 + 0.09 * patch + (g.near ? 0.09 : 0.04) * grain - 0.07 * run) * (0.62 + (0.38 * g.col[c + 3]) / 255);
    g.col[c] *= m * (1 + 0.05 * patch);
    g.col[c + 1] *= m;
    g.col[c + 2] *= m * (1 - 0.05 * patch);
  }
  g.ao(1);
  if (g.near) for (const [side, w, pts] of CRACKS) crack(g, k, C, side, w, pts);
}

/** A thin joint in the granite: a dark ribbon on the surface, tapering at its ends. */
function crack(g, k, C, side, w, pts) {
  g.mat(k.mat(k.KIND.stone, '#3A3431')).ao(0.35);
  const line = [];
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < 6; j++) line.push([0, 1].map((q) => pts[i][q] + ((pts[i + 1][q] - pts[i][q]) * j) / 6));
  line.push(pts[pts.length - 1]);
  const P = line.map(([z, y]) => {
    let lo = 0.1, hi = 4.6;
    for (let it = 0; it < 24; it++) { const m = (lo + hi) / 2; if (C.at(side * m, y, z) < 0) lo = m; else hi = m; }
    return [side * lo, y, z];
  });
  let prev = null;
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], N = C.normal(p, 0.1);
    const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], c = [t[1] * N[2] - t[2] * N[1], t[2] * N[0] - t[0] * N[2], t[0] * N[1] - t[1] * N[0]];
    const l = Math.hypot(...c) || 1, e = w * (0.35 + 0.65 * Math.sin((Math.PI * (i + 0.6)) / (P.length + 0.2)));
    const v = [-1, 1].map((q) => g.vert(p[0] + (c[0] / l) * e * q + N[0] * 0.014, p[1] + (c[1] / l) * e * q + N[1] * 0.014, p[2] + (c[2] / l) * e * q + N[2] * 0.014, N[0], N[1], N[2]));
    if (prev) { g.tri(prev[0], prev[1], v[1]); g.tri(prev[0], v[1], v[0]); }
    prev = v;
  });
  g.ao(1);
}

export function build(k, env) {
  const g = k.geo(env);
  stone(g, k);
  if (g.near) {
    inscription(g, k, 1, [['PETRO', 'PRIMO', 0.23, -0.8, 0.92, 0.62], ['CATHARINA', 'SECUNDA', 0.23, -1.4, 1.74, 0.9], ['', 'MDCCLXXXII', 0.25, -0.55, 0, 1.36]]);
    inscription(g, k, -1, [['ПЕТРУ', 'ПЕРЬВОМУ', 0.23, -1.1, 0.96, 0.94], ['ЕКАТЕРИНА', 'ВТОРАЯ', 0.23, -1.4, 1.76, 0.82], ['', 'ЛѢТА 1782·', 0.25, -0.75, 0, 1.36]]);
  }
  if (env.rockOnly) return g;
  g.mat(k.mat(k.KIND.patina, '#5A605A')).flood(0.8); // dark bronze, greener in the folds
  const y = topAt(GROUP) - 0.02;
  g.push().at(0, y, GROUP);
  falconet(g, { ground: (z) => topAt(z + GROUP) - 0.02 - y });
  g.pop();
  return g;
}

/** The rock as a solid you walk round (its foot is too high to climb onto), the statue out of reach on top. */
export function collision(c) {
  c.box({ x: 0, z: 0.4, w: 5.6, d: 11.2, y0: 0, y1: 5.2 });
  c.box({ x: 0, z: -6.9, w: 3.8, d: 3.6, y0: 0, y1: 2.0 });
}
