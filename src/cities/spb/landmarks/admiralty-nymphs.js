/**
 * The sculpture of the Admiralty gate a walker passes: two groups of three sea nymphs who carry a sphere (F. F. Shchedrin, Pudost stone, 1812–1813) on tall
 * pedestals of grey-pink granite, and the stucco of I. I. Terebenev on the wall: the band of trophies with the two-headed eagle under the great arch, the fasces
 * in laurel on its piers, the panels of three wreaths.
 *
 * Clay in code after photographs (scripts/monuments/nymphs.js, scripts/monuments/gate.js), baked once (landmark/sculpt.js). The women of the two groups are
 * alike, turned the same way and not mirrored; the globes differ: the bands fall to the right on the left hand of the arch and rise to the right on the other. The tower with the arch is `admiralty.js`, the measures of the gate `admiralty/gate.js`,
 * the sculpture above `admiralty-sculpture.js`. A model of its own, because its near level is wanted only within the forecourt.
 *
 * Local frame: that of `admiralty.js` (the middle of the arch at x = CUBE.cx, the wall at z = CUBE.front, +z towards the garden).
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { hash01 } from '../../../world/landmark/ext/nevsky/russian.js';
import { CUBE } from './admiralty/tower.js';
import { GATE } from './admiralty/gate.js';
import nymphs from './admiralty-nymphs/sculpts/nymphs.far.js';
import left from './admiralty-nymphs/sculpts/nymphs-left.far.js';
import trophies from './admiralty-nymphs/sculpts/trophies.far.js';
import fasces from './admiralty-nymphs/sculpts/fasces.far.js';
import wreaths from './admiralty-nymphs/sculpts/wreaths.far.js';

const FAR = { nymphs, 'nymphs-left': left, trophies, fasces, wreaths };
const { x: NX, z: NZ, unit: U } = GATE.nymphs, C = GATE.clay, WALL = CUBE.front, TOP = GATE.spring;

export const meta = {
  id: 'admiralty-nymphs',
  name: 'Нимфы у ворот Адмиралтейства',
  replaces: [],
  at: { e: -400.42, n: -171.35 },
  facing: 142.53,
  ground: 'curb',
  radius: 18,
  height: 14,
  nearTo: 62,
  midTo: 300,
  clear: [-1, 1].map((s) => ({ x: CUBE.cx + s * NX, z: WALL + NZ, r: 2.2, props: true })),
  flood: { color: '#FFDDAA', strength: 0.95 },
  studio: { detail: [CUBE.cx - NX, TOP + 2.4, WALL + NZ, 11, 20, -8] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR), q, (name) => new URL(`./admiralty-nymphs/sculpts/${name}.vws`, import.meta.url));

/**
 * The pedestal from the pavement up: the plinth, the die of large blocks, a hollow that carries the cornice, the plain block course on it, and the pale slab of the group.
 * Half widths in front and at the sides; the back stands in the wall.
 */
const PED = { plinth: [1.52, 0.5], die: 1.36, cove: 0.2, cornice: [1.61, 0.13], top: [1.43, 0.34], slab: [1.31, 0.24] };
const DIE = TOP - PED.slab[1] - PED.top[1] - PED.cornice[1] - PED.cove, COURSES = [0.5, 1.5, 2.3, 3.3, DIE];

/** Three sides of a square ring (front, right, left) from half width `a` at `y0` to `b` at `y1`. */
function skirt(g, a, y0, b, y1) {
  const P = (r, y) => [[-r, y, -NZ], [-r, y, r], [r, y, r], [r, y, -NZ]], lo = P(a, y0), hi = P(b, y1);
  for (let i = 0; i < 3; i++) g.quad(lo[i], lo[i + 1], hi[i + 1], hi[i]);
}
function pedestal(g, k, seed) {
  const M = (c) => k.mat(k.KIND.stone, c, { param: 3, flood: 0.5 }), pink = '#9C8F85', { plinth, die, cove, cornice, top, slab } = PED;
  g.ao(1);
  if (!g.near) {
    g.mat(M(pink));
    skirt(g, plinth[0], 0, plinth[0], plinth[1]); skirt(g, plinth[0], plinth[1], die, plinth[1] + 0.06); skirt(g, die, plinth[1] + 0.06, die, DIE); skirt(g, die, DIE, cornice[0], DIE + cove);
  } else {
    // the joints: a dark core a hair behind the blocks
    g.mat(M('#4C4643')).ao(0.55); skirt(g, plinth[0] - 0.012, 0, plinth[0] - 0.012, plinth[1]); skirt(g, die - 0.012, plinth[1], die - 0.012, DIE); g.ao(1);
    let n = 0; const tone = () => g.mat(M(k.mix('#8F8278', '#A99C91', hash01(seed, 7 + n++))));
    const J = 0.004, course = (r, y0, y1, front, side) => {
      const f = [-1, ...front, 1].map((u) => u * r), c = [-NZ, ...side.map((u) => -NZ + u * (NZ + r)), r];
      for (let i = 0; i + 1 < f.length; i++) { tone(); g.quad([f[i] + (i ? J : 0), y0 + J, r], [f[i + 1] - (i + 2 < f.length ? J : 0), y0 + J, r], [f[i + 1] - (i + 2 < f.length ? J : 0), y1 - J, r], [f[i] + (i ? J : 0), y1 - J, r]); }
      for (const s of [-1, 1]) for (let i = 0; i + 1 < c.length; i++) { tone(); const a = c[i] + (i ? J : 0), b = c[i + 1] - (i + 2 < c.length ? J : 0), q = [[s * r, y0 + J, a], [s * r, y0 + J, b], [s * r, y1 - J, b], [s * r, y1 - J, a]]; g.quad(...(s < 0 ? q : q.reverse())); }
    };
    course(plinth[0], 0, plinth[1], [-0.1], [0.5]);
    g.mat(M(pink)); skirt(g, plinth[0], plinth[1], die + 0.02, plinth[1] + 0.05);
    for (let i = 0; i + 1 < COURSES.length; i++) course(die, COURSES[i], COURSES[i + 1], i % 2 ? [0.28] : [-0.24], i % 2 ? [0.42] : [0.6]);
    // a fillet and a hollow that throws the top course out
    g.mat(M(pink)); skirt(g, die - 0.02, DIE - 0.004, die + 0.03, DIE - 0.004); skirt(g, die + 0.03, DIE - 0.004, die + 0.03, DIE); skirt(g, die + 0.03, DIE, die + 0.03, DIE + 0.035);
    let p = [die + 0.03, DIE + 0.035];
    for (let i = 1; i <= 5; i++) { const t = (i / 5) * Math.PI / 2, q = [die + 0.03 + (cornice[0] - die - 0.05) * (1 - Math.cos(t)), DIE + 0.035 + (cove - 0.035) * Math.sin(t)]; skirt(g, p[0], p[1], q[0], q[1]); p = q; }
    skirt(g, p[0], p[1], cornice[0], DIE + cove);
  }
  g.mat(M('#A3968A'));
  const y = DIE + cove + cornice[1], b = g.near ? 0.012 : 0;
  skirt(g, cornice[0], DIE + cove, cornice[0], y - 0.03); skirt(g, cornice[0], y - 0.03, top[0] - 0.01, y);
  skirt(g, top[0], y, top[0], y + top[1] - b); if (b) skirt(g, top[0], y + top[1] - b, top[0] - b, y + top[1]);
  g.quad([-top[0] + b, y + top[1], top[0] - b], [top[0] - b, y + top[1], top[0] - b], [top[0] - b, y + top[1], -NZ], [-top[0] + b, y + top[1], -NZ]);
  g.mat(k.mat(k.KIND.porous, '#DDD4BF', { flood: 1.1 }));
  const [s, h] = slab, c = g.near ? 0.015 : 0;
  g.box({ w: s * 2, d: s * 2, h: h - c + 0.012, y: TOP - h, open: c ? 'tb' : 'b' });
  if (c) { const P = (r, yy) => [[-r, yy, r], [r, yy, r], [r, yy, -r], [-r, yy, -r]], lo = P(s, TOP - c + 0.012), hi = P(s - c, TOP + 0.012); for (let i = 0; i < 4; i++) g.quad(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]); g.quad(...hi); }
}

/** While the baked files are missing: three kit figures under a ball. */
function standIn(g, seed) {
  if (g.far) { g.box({ w: 1.9, h: 3.4, d: 1.9, open: 'b' }); g.ball({ r: 1.02, y: 4.0, segments: 6, rings: 4 }); return; }
  for (let i = 0; i < 3; i++) {
    g.push().rotY(i * 120 + 12).at(0, 0, 0.72);
    g.withLod(g.near ? 'mid' : 'far', () => g.figure({ h: 3.45, female: true, robe: 'long', seed: seed + i, pose: { base: 'stand', armR: [165, 35, 15], armL: [160, 35, 18], bow: -8 } }));
    g.pop();
  }
  g.ball({ r: GATE.nymphs.unit / 2, y: 4.0, segments: g.seg(24, 12, 6), rings: g.seg(14, 7, 4) });
}

export function build(k, env) {
  const g = k.geo(env), Q = k.KIND, stone = k.mat(Q.porous, '#E6DBC3', { flood: 1.2 }), stucco = k.mat(Q.porous, '#E4E0D6', { flood: 1.1 });
  const put = (name) => drawSculpt(g, env, name, { far: FAR[name], height: name.startsWith('nymphs') ? 2.5 : 3 });
  for (const s of [-1, 1]) {
    g.push().at(CUBE.cx + s * NX, 0, WALL + NZ);
    pedestal(g, k, s + 5);
    g.mat(stone);
    g.push().at(0, TOP, 0);
    g.push().scale(U);
    const ok = put(s < 0 ? 'nymphs-left' : 'nymphs');
    g.pop();
    if (!ok) standIn(g, 40 + s);
    // the iron tie to the wall behind the women
    if (g.near) { g.mat(k.mat(Q.iron, '#3A302A')); g.tube({ path: [[0.1, 2.62, 0], [0.1, 2.62, -NZ]], r: 0.022, segments: 6 }); }
    g.pop();
    g.pop();
    g.mat(stucco);
    g.push().at(CUBE.cx + s * GATE.panel.x, GATE.panel.y, WALL + 0.02).scale(C.wreaths);
    if (!put('wreaths')) g.box({ w: 3.4, h: 1.42, d: 0.1, z: 0.03, open: 'k' });
    g.pop();
    g.push().at(CUBE.cx + s * GATE.fasces.x, GATE.fasces.y, WALL - GATE.deep).scale(C.fasces);
    if (!put('fasces')) g.box({ w: 0.42, h: 4.5, d: 0.16, z: 0.06, open: 'k' });
    g.pop();
  }
  g.mat(stucco);
  g.push().at(CUBE.cx, TOP, WALL - GATE.deep).scale(C.trophies);
  if (!put('trophies')) g.arch({ w: 6, rise: 3, thick: 1.06, depth: 0.15, z: 0.15, faces: 'fse' });
  g.pop();
  return g;
}

/** The pedestals. */
export function collision(c) {
  const [r] = PED.plinth;
  for (const s of [-1, 1]) c.box({ x: CUBE.cx + s * NX, z: WALL + (NZ + r) / 2, w: r * 2, d: NZ + r, y0: 0, y1: TOP, top: true });
}
