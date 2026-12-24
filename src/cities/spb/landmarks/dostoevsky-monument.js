/**
 * Памятник Ф. М. Достоевскому на Большой Московской улице, by the Vladimirskaya metro (Lyubov Kholina with Pavel and
 * Pyotr Ignatiev, architect Vasily Petrov, opened 30 May 1997).
 *
 * Local frame: origin = the mapped point (59.927461, 30.347538 [M]); +z = azimuth 2°, along the street towards the
 * Vladimir Cathedral, the way he looks; +x = west, to the carriageway (its kerb is 3.2 m away [M]).
 *
 * The bronze is 3.5 m high [M]; the rest is measured against it on KartaView pictures of 2017 and 2023, all of them taken
 * from behind him, so that the face and the hands are known only in kind:
 * - a stooping seated man, an overcoat hung over his shoulders and falling to the block at his left side, the hands
 *   joined on the knee; under him a rough square seat 1.4 m high, bronze like the figure;
 * - a plain block of dark brownish granite, 1.76 m square and 2.2 m high;
 * - one low step of light granite slabs, a good deal wider to the front and to the pavement;
 * - along the kerb thick posts of the same light granite, a metre high, with two iron rails between them.
 */
import { statue } from '../../../world/landmark/ext/monuments/figures.js';

/** Heights: the step, the top of the granite block, the top of the bronze. */
export const Y = { step: 0.3, block: 2.5, top: 6.0 };
const BLOCK = 1.76;
/** The posts along the kerb: distance from the axis of the monument, and where along the street. */
const POSTS = { x: 2.5, z: [5.2, 9.4, 13.6, 17.8] };

export const meta = {
  id: 'dostoevsky-monument',
  name: 'Памятник Достоевскому',
  replaces: [],
  at: { lat: 59.927461, lon: 30.347538 },
  facing: 2,
  ground: 'curb',
  radius: 6,
  height: Y.top,
  nearTo: 60,
  midTo: 200,
  clear: [{ r: 3.2, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 0.5 },
  studio: { detail: [0, 4.4, 0, 9, 30, 4] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const Q = {
    dark: k.mat(K.stone, '#6E635B', { flood: 0.5 }),
    light: k.mat(K.stone, '#A89C90', { flood: 0.3 }),
    bronze: k.mat(K.patina, '#4A413A', { flood: 0.6 }),
    letters: k.mat(K.patina, '#C2B49C', { flood: 0.5 }),
    iron: k.mat(K.iron, '#26262A', { flood: 0.2 }),
  };

  /* the step: slabs with open joints near, one block further out */
  g.mat(Q.light);
  const step = { x0: -2.9, x1: 2.2, z0: -2.3, z1: 3.6 };
  if (g.near) {
    const n = 4, d = (step.z1 - step.z0) / n;
    for (let i = 0; i < n; i++) for (const [a, b] of [[step.x0, -0.35], [-0.35, step.x1]]) {
      g.box({ w: b - a - 0.012, h: Y.step, d: d - 0.012, x: (a + b) / 2, z: step.z0 + (i + 0.5) * d, open: 'b' });
    }
  } else g.box({ w: step.x1 - step.x0, h: Y.step, d: step.z1 - step.z0, x: (step.x0 + step.x1) / 2, z: (step.z0 + step.z1) / 2, open: 'b' });

  /* the block, his name on the front */
  g.mat(Q.dark);
  g.box({ w: BLOCK, h: Y.block - Y.step, d: BLOCK, y: Y.step, open: 'b' });
  g.text({ text: 'ДОСТОЕВСКОМУ', h: 0.13, w: 1.4, y: 1.72, z: BLOCK / 2 + 0.004, bold: true, mat: Q.letters });

  /* the writer on his seat */
  g.mat(Q.bronze);
  g.push().at(0, Y.block, 0);
  man(g);
  g.pop();

  posts(g, Q);
  g.flood(1);
  return g;
}

/** The seated figure: the kit's carving in a frock coat, the overcoat over it as a second cloak. */
function man(g) {
  const top = Y.top - Y.block;
  if (g.far) {
    g.box({ w: 1.2, h: 1.7, d: 1.6, z: -0.05, open: 'b' });
    g.lathe({ profile: [[0.7, 1.5], [0.6, 2.0], [0.52, 2.6], [0.2, 2.9], [0.22, 3.3], [0, top]], segments: 6, z: -0.2 });
    return;
  }
  const H = 4.62;
  // the kit seats a figure with its hips at their standing height: let it down until the soles are on the block
  g.push().at(0, -0.2 * H, -0.47);
  statue(g, {
    h: H, detail: g.near ? 'high' : 'low', dress: 'frock', robe: 'coat', coatLen: 0.3, build: 'slender', bulk: [1.06, 1.06],
    hair: 'balding', beard: 'long', moustache: true,
    face: { type: 'portrait', forehead: 1.35, brow: 1.3, cheeks: 0.7, wrinkles: 0.8, noseProj: 0.95 },
    pose: { base: 'seated', armR: { to: [-0.02, 0.572, 0.2], hand: 'flat' }, armL: { to: [0.03, 0.585, 0.19], hand: 'flat' }, legR: [84, 78, 4], legL: [80, 86, 6], bow: 18, look: 9, tilt: 6, lean: 10 },
    lap: { to: 0.35, amp: 0.01, seed: 21 },
    cloak2: { range: [0.95, Math.PI * 2 - 1.15], top: 0.815, hem: (th) => (th < 2.1 ? 0.215 : th < 4.3 ? 0.44 : 0.36), ease: 0.018, folds: 11, amp: 0.012, seed: 1821, arms: [-1, 1] },
    seed: 1821,
  });
  g.pop();
  // the seat: a rough square block, its faces not quite plane
  const hw = 0.6, d0 = -0.86, d1 = 0.2, h = 1.32;
  if (g.near) {
    const n = 5, bump = (i, j, s) => 0.02 * Math.sin(i * 2.4 + s * 1.7) * Math.cos(j * 1.9 + s) + 0.012 * Math.sin(i * 5.1 + j * 3.3 + s);
    const face = (o, u, v, w, s) => {
      const at = (i, j) => { const b = i === 0 || i === n || j === 0 || j === n ? 0 : bump(i, j, s); return [0, 1, 2].map((q) => o[q] + (u[q] * i) / n + (v[q] * j) / n + w[q] * b); };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    };
    face([-hw, 0, d1], [2 * hw, 0, 0], [0, h, 0], [0, 0, 1], 1);
    face([hw, 0, d0], [-2 * hw, 0, 0], [0, h, 0], [0, 0, -1], 2);
    face([hw, 0, d1], [0, 0, d0 - d1], [0, h, 0], [1, 0, 0], 3);
    face([-hw, 0, d0], [0, 0, d1 - d0], [0, h, 0], [-1, 0, 0], 4);
    g.quad([-hw, h, d1], [hw, h, d1], [hw, h, d0], [-hw, h, d0]);
  } else g.box({ w: 2 * hw, h, d: d1 - d0, z: (d0 + d1) / 2, open: 'b' });
}

/** The granite posts along the kerb, wider at the foot, and the rails between each two of them. */
function posts(g, Q) {
  if (g.far) return;
  const { x, z } = POSTS;
  g.mat(Q.light);
  for (const p of z) g.box({ w: 0.6, d: 0.82, h: 1.02, x, z: p, open: 'b' });
  g.mat(Q.iron);
  for (let i = 0; i + 1 < z.length; i += 2) {
    const a = z[i] + 0.41, b = z[i + 1] - 0.41, m = (a + b) / 2;
    for (const y of [0.88, 0.2]) g.box({ w: 0.045, h: 0.03, d: b - a, x, y, z: m, open: 'fk' });
    for (const p of [a + 0.35, m, b - 0.35]) g.box({ w: 0.03, h: 0.9, d: 0.03, x, z: p, open: 'b' });
  }
}

export function collision(c) {
  c.box({ x: -0.35, z: 0.65, w: 5.1, d: 5.9, y0: 0, y1: Y.step });
  c.box({ x: 0, z: 0, w: BLOCK, d: BLOCK, y0: 0, y1: Y.block + 1.6 });
  for (const z of POSTS.z) c.box({ x: POSTS.x, z, w: 0.6, d: 0.82, y0: 0, y1: 1.02 });
  for (let i = 0; i + 1 < POSTS.z.length; i += 2) c.box({ x: POSTS.x, z: (POSTS.z[i] + POSTS.z[i + 1]) / 2, w: 0.05, d: POSTS.z[i + 1] - POSTS.z[i] - 0.82, y0: 0, y1: 0.92 });
}
