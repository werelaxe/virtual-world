/**
 * Памятник И. А. Крылову в Летнем саду (Pyotr Klodt, the reliefs after Aleksandr Agin's drawings, 1855). Dossier: docs/style/landmarks.md §3.16, "Inside".
 *
 * Local frame: origin = the mapped point (59.94621, 30.33502 [M]); +z = azimuth 246°, the way he looks (towards the main alley of the garden [E]).
 *
 * 6.5 m in all [S:O]; the rest measured on photographs of Commons against it:
 * - the fabulist, 2.66 m as he sits, on a rounded stone: an old heavy man in a long loose overcoat, an open book in both hands;
 * - a light granite cornice and a dark plinth slab under him; below them the bronze, 2.2 m wide and 1.8 m high, all four sides of it a crowd of the beasts of his
 *   fables under oaks, firs and vines, most of them nearly in the round. On the front the lion, the wolf, the quartet of monkey, donkey, goat and bear round the plate
 *   «КРЫЛОВУ 1855»; on his left the elephant and the pug, Demyan's fish soup, the fox with the grapes, the wolf and the crane; on his right the marsh with
 *   the frogs, the two medallions, the mice; behind him the lion grown old, the sheep, the bull, the pig under the oak;
 * - a block of grey granite 3 m wide with a rounded edge;
 * - round it a kerb of red granite with a cast-iron railing: two bands of rings with an eight-pointed star in each, turned balusters joined by arches between
 *   them, at the corners square posts with a panel of fruit and a pine cone in a cup.
 *
 * The figure is modelled in clay by scripts/monuments/krylov.js and the reliefs by scripts/monuments/krylov/, side by side with photographs, and baked into
 * krylov-monument/sculpts/; until a file has arrived the kit's figure and beasts stand in.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { boxPlan, tier } from '../../../world/landmark/ext/equestrian/ornament.js';
import { statue, beast } from '../../../world/landmark/ext/monuments/figures.js';
import manFar from './krylov-monument/sculpts/krylov.far.js';
import frontFar from './krylov-monument/sculpts/krylov-front.far.js';
import rightFar from './krylov-monument/sculpts/krylov-right.far.js';
import backFar from './krylov-monument/sculpts/krylov-back.far.js';
import leftFar from './krylov-monument/sculpts/krylov-left.far.js';

/** Heights: the kerb, the iron foot of the railing, its top rail; the relief's foot and head; the cornice, the plinth he sits on. */
const Y = { floor: 0.12, kerb: 0.46, foot: 0.56, rail: 1.6, relief: 1.5, corn: 3.26, slab: 3.68, top: 3.84 };
const TOTAL = 6.5, FIG = TOTAL - Y.top;
/** The clay of the reliefs is drawn a little smaller: 1.8 m of wall for the 1.76 m between block and cornice. */
const SCALE = 0.978, WALL = 1.1 * SCALE;
/** The railing: half its width, and how many rings to a side. */
const FENCE = 2.65, RINGS = 23;
/** The reliefs counter-clockwise from the front, and the beasts of the kit that stand in for them: [kind, x, y, size, pose]. */
const SIDES = [
  { name: 'krylov-front', far: frontFar, kit: [['lion', -0.92, 0, 0.8, 'lie'], ['wolf', -0.2, 0, 0.6, 'stand'], ['goat', 0.35, 0, 0.7, 'stand'], ['bear', 0.95, 0, 0.95, 'sit'], ['donkey', 0.7, 0.8, 0.6, 'stand']] },
  { name: 'krylov-right', far: rightFar, kit: [['crane', -0.9, 0, 0.9], ['cat', -0.2, 0, 0.45, 'sit'], ['pig', 0.45, 0, 0.6, 'stand'], ['fox', 0.95, 0.5, 0.5, 'sit']] },
  { name: 'krylov-back', far: backFar, kit: [['lion', -0.9, 0, 1.0, 'lie'], ['sheep', 0.35, 0, 0.75, 'stand'], ['bear', -0.8, 1.0, 0.7, 'stand'], ['crow', 0.6, 1.1, 0.4]] },
  { name: 'krylov-left', far: leftFar, kit: [['dog', -0.8, 0, 0.85, 'stand'], ['pig', 0.1, 0, 0.5, 'stand'], ['wolf', 0.6, 0, 0.8, 'sit'], ['crane', 1.0, 0, 0.9], ['bear', 0.9, 0.95, 0.8, 'sit']] },
];

export const meta = {
  id: 'krylov-monument',
  name: 'Памятник Крылову',
  replaces: [],
  at: { e: 1073.42, n: 799.27 },
  facing: 246,
  ground: 'curb',
  radius: 6,
  height: TOTAL,
  nearTo: 60, // the reliefs are carved finer than a pixel further out (landmark/README.md §11)
  midTo: 220,
  clear: [{ r: 4.6, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 0.9 },
  studio: { detail: [0, 2.4, 0, 6, 32, 0] },
};

/** The baked sculptures a level needs (src/world/landmark/sculpt.js). */
export const sculpts = (q) => ['krylov', ...SIDES.map((s) => s.name)].flatMap((n) => sculptFiles(n, q, (name) => new URL(`./krylov-monument/sculpts/${name}.vws`, import.meta.url)));

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const Q = {
    red: k.mat(K.stone, '#6E4F42', { flood: 0.1 }),
    kerb: k.mat(K.stone, '#7D665B', { flood: 0.12 }),
    gravel: k.mat(K.porous, '#6E665A', { flood: 0.08 }),
    grey: k.mat(K.stone, '#8B8A85', { flood: 0.32 }),
    light: k.mat(K.stone, '#89837A', { flood: 0.4 }),
    slab: k.mat(K.stone, '#62655F', { flood: 0.4 }),
    relief: k.mat(K.patina, '#73726B', { flood: 0.28 }),
    patina: k.mat(K.patina, '#58534A', { flood: 0.5 }),
    iron: k.mat(K.iron, '#2B2723', { flood: 0.2 }),
  };
  kerb(g, Q);
  block(g, Q);

  /* the beasts of the fables */
  g.mat(Q.relief);
  SIDES.forEach((side, i) => {
    g.push().rotY(i * 90).at(0, Y.relief, WALL).scale(SCALE, SCALE, SCALE);
    if (!drawSculpt(g, env, side.name, { far: side.far, height: 1.8, brown: true })) reliefOfKit(g, side.kit);
    g.pop();
  });

  /* the fabulist */
  g.mat(Q.patina);
  g.push().at(0, Y.top, 0);
  if (!drawSculpt(g, env, 'krylov', { far: manFar, height: FIG, brown: true })) manOfKit(g);
  g.pop();

  railing(g, Q);
  g.flood(1);
  return g;
}

/** The kerb of red granite: rough below, a moulded course above; the ground inside it lies lower. */
function kerb(g, Q) {
  g.mat(Q.red);
  tier(g, boxPlan(5.9, 5.9), [[0, 0], [0, 0.29], [-0.03, 0.3]]);
  g.mat(Q.kerb);
  tier(g, boxPlan(5.84, 5.84), [[0, 0.3], [0, 0.325], [-0.03, 0.34], [-0.05, 0.375], [-0.09, 0.395], [-0.1, 0.41], [-0.1, Y.kerb]], { cap: g.far });
  if (g.far) return;
  const a = 2.82, w = 0.44;
  for (const s of [-1, 1]) {
    g.box({ w: 2 * a, h: Y.kerb - Y.floor, d: w, y: Y.floor, z: s * (a - w / 2), open: 'b' });
    g.box({ w, h: Y.kerb - Y.floor, d: 2 * (a - w), y: Y.floor, x: s * (a - w / 2), open: 'b' });
  }
  g.mat(Q.gravel);
  const q = a - w;
  g.quad([-q, Y.floor, q], [q, Y.floor, q], [q, Y.floor, -q], [-q, Y.floor, -q]);
}

/** The granite of the monument itself: the block under the bronze, the cornice over it, the slab under his feet. */
function block(g, Q) {
  g.mat(Q.grey);
  tier(g, boxPlan(3, 3), [[0, g.far ? Y.kerb : Y.floor], [0, 1.16], [0.024, 1.175], [0.034, 1.21], [0.024, 1.25], [0, 1.27], [-0.02, 1.3], [-0.035, 1.37], [-0.07, 1.44], [-0.085, Y.relief]], { cap: true });
  g.mat(Q.light);
  const c = Y.corn;
  tier(g, boxPlan(2.2, 2.2), [[-0.1, c - 0.1], [0.06, c - 0.02], [0.065, c + 0.05], [0.09, c + 0.07], [0.12, c + 0.12], [0.18, c + 0.17], [0.215, c + 0.19], [0.22, c + 0.215], [0.245, c + 0.22], [0.245, Y.slab - 0.015], [0.23, Y.slab]], { cap: true });
  g.mat(Q.slab);
  tier(g, boxPlan(2, 1.92), [[0, Y.slab], [0, Y.top - 0.01], [-0.01, Y.top]], { cap: true });
}

/** Three points and their own normal. */
function facet(g, a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
  const put = (p) => g.vert(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l);
  g.tri(put(a), put(b), put(c));
}

/** An eight-pointed star in the plane of the railing, a ridge along every ray, the same from both sides. */
function star(g, x, y, r, z = 0, back = true) {
  const at = (i, q) => [x + Math.sin((i * Math.PI) / 8) * q, y + Math.cos((i * Math.PI) / 8) * q, z];
  for (const s of back ? [1, -1] : [1]) {
    const c = [x, y, z + s * r * 0.24];
    for (let i = 0; i < 16; i += 2) {
      const tip = at(i, r), l = at(i - 1, r * 0.42), m = at(i + 1, r * 0.42);
      if (s > 0) { facet(g, c, tip, l); facet(g, c, m, tip); } else { facet(g, c, l, tip); facet(g, c, tip, m); }
    }
  }
}

/** The cast-iron railing round the kerb. */
function railing(g, Q) {
  if (g.far) return;
  const R = FENCE, y0 = Y.foot, L = 2 * R - 0.24, p = L / RINGS, r = p / 2 - 0.008;
  const low = y0 + r + 0.012, high = Y.rail - 0.05 - r - 0.012, a0 = low + r + 0.1, a1 = high - r - 0.1;
  for (let side = 0; side < 4; side++) {
    g.push().rotY(side * 90).at(0, 0, R);
    g.mat(Q.iron);
    g.box({ w: L, h: 0.045, d: 0.15, y: Y.kerb, open: 'lr' });
    g.box({ w: L, h: Y.foot - Y.kerb - 0.045, d: 0.09, y: Y.kerb + 0.045, open: 'lr' });
    g.box({ w: L, h: 0.05, d: 0.07, y: Y.rail - 0.05, open: 'lr' });
    if (g.near) {
      for (let i = 0; i < RINGS; i++) {
        const x = -L / 2 + (i + 0.5) * p;
        for (const y of [low, high]) {
          g.push().at(x, y, 0).rotX(90);
          g.torus({ R: r - 0.009, r: 0.012, segments: 14, tube: 3 });
          g.pop();
          star(g, x, y, r - 0.012);
        }
        // the baluster under the ring, turned with a knop in its middle
        const m = (a0 + a1) / 2, h = a1 - a0;
        g.lathe({ profile: [[0.009, a0], [0.02, a0 + 0.02], [0.01, a0 + 0.045], [0.017, a0 + h * 0.3], [0.013, m - 0.05], [0.027, m], [0.013, m + 0.05], [0.017, a1 - h * 0.3], [0.01, a1 - 0.045], [0.02, a1 - 0.02], [0.009, a1]], segments: 5, x, crease: 70 });
        // half circles from baluster to baluster, over them and under them
        if (i + 1 < RINGS) for (const [y, s] of [[a1, 1], [a0, -1]]) {
          const path = [];
          for (let q = 0; q <= 6; q++) { const t = (q / 6) * Math.PI; path.push([x + p / 2 - Math.cos(t) * p / 2, y + s * Math.sin(t) * 0.105, 0]); }
          g.tube({ path, r: 0.0095, segments: 3 });
        }
      }
    } else {
      // seen from further off: a flat star for every ring and a flat bar for every baluster, so that one still looks through the railing
      const both = (a, b, c, d) => { g.quad(a, b, c, d); g.quad(b, a, d, c); };
      for (let i = 0; i < RINGS; i++) {
        const x = -L / 2 + (i + 0.5) * p;
        for (const y of [low, high]) both([x - r, y, 0], [x, y - r, 0], [x + r, y, 0], [x, y + r, 0]);
        both([x - 0.018, low + r, 0], [x + 0.018, low + r, 0], [x + 0.018, high - r, 0], [x - 0.018, high - r, 0]);
      }
      for (const y of [low + r, high - r]) g.box({ w: L, h: 0.03, d: 0.03, y, open: 'lr' });
    }
    g.push().at(R, 0, 0);
    post(g);
    g.pop();
    g.pop();
  }
}

/** A corner post: a moulded foot, a shaft with a panel of fruit, a square with a star, and a pine cone in a cup. */
function post(g) {
  const w = 0.24, top = Y.rail + 0.05, band = Y.rail - 0.24;
  tier(g, boxPlan(w, w), [[0.05, Y.kerb], [0.05, Y.kerb + 0.07], [0.03, Y.kerb + 0.09], [0.012, Y.kerb + 0.14], [0, Y.kerb + 0.15], [0, band - 0.03], [0.02, band - 0.015], [0.02, band + 0.01], [0, band + 0.02], [0, top - 0.05], [0.03, top - 0.03], [0.035, top], [0, top + 0.02]], { cap: true });
  const y = top + 0.02;
  g.lathe({ profile: [[0.07, y], [0.065, y + 0.02], [0.026, y + 0.045], [0.022, y + 0.075], [0.05, y + 0.1], [0.072, y + 0.145], [0.076, y + 0.17], [0.06, y + 0.18], [0.064, y + 0.21], [0.056, y + 0.26], [0.035, y + 0.31], [0, y + 0.345]], segments: g.near ? 12 : 6 });
  if (!g.near) return;
  const y1 = Y.kerb + 0.2, y2 = band - 0.07;
  for (let f = 0; f < 4; f++) {
    g.push().rotY(f * 90).at(0, 0, w / 2);
    // the frames of the two panels, and in them the fruit and the star
    for (const [a, b] of [[y1, y2], [band + 0.045, top - 0.075]]) {
      for (const s of [-1, 1]) g.box({ w: 0.012, h: b - a, d: 0.01, x: s * 0.084, y: a, z: 0.004, open: 'k' });
      for (const q of [a, b - 0.012]) g.box({ w: 0.156, h: 0.012, d: 0.01, y: q, z: 0.004, open: 'k' });
    }
    star(g, 0, (band + top - 0.03) / 2, 0.055, 0.004, false);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), q = 0.02 + 0.014 * Math.sin(Math.PI * (0.15 + 0.75 * t));
      g.ball({ rx: q * 1.15, ry: q, rz: q * 0.8, x: 0.011 * (i % 2 ? 1 : -1), y: y1 + 0.05 + (y2 - y1 - 0.1) * t, z: 0.004, segments: 6, rings: 4 });
    }
    g.pop();
  }
}

/** What stands in for a relief that has not arrived: a slab and the kit's beasts before it. */
function reliefOfKit(g, list) {
  g.box({ w: 2.24, h: 1.8, d: 0.2, z: -0.1, open: 'k' });
  g.box({ w: 2.8, h: 0.1, d: 0.3, z: 0.13 });
  if (g.far) return;
  for (const [kind, x, y, s, pose] of list) {
    g.push().at(x, y + 0.1, y ? 0.12 : 0.2).rotY(x > 0 ? 180 : 0).scale(1, 1, 0.7);
    beast(g, kind, { s, pose });
    g.pop();
  }
}

/** What stands in for the fabulist: the kit's seated man, lowered so that his feet touch the slab, with a book. */
function manOfKit(g) {
  const h = 3.0, book = [-0.02, 0.585, 0.17];
  g.push().at(0, -0.205 * h, 0);
  const f = statue(g, {
    h, detail: g.near ? 'high' : 'low', robe: 'coat', coatLen: 0.1, hair: 'short', bulk: [1.1, 1.06], seat: { type: 'block', w: 0.46, d: 0.36 },
    pose: { base: 'seated', armR: { to: [book[0] - 0.07, book[1] + 0.01, book[2] - 0.01] }, armL: { to: [book[0] + 0.06, book[1] + 0.02, book[2] + 0.03] }, legR: [82, 82, 13], legL: [80, 80, 13], bow: 13, look: -4, lean: 3 },
    lap: { to: 0.75, amp: 0.012, seed: 4 }, seed: 1844,
  });
  if (!g.far && f && f.S) {
    const c = f.scale(f.S.spine([book[0] * h, book[1] * h, book[2] * h]));
    g.push().at(c[0], c[1], c[2]).rotX(-24).box({ w: 0.13 * h, h: 0.012 * h, d: 0.09 * h });
    g.pop();
  }
  g.pop();
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 5.9, d: 5.9, y0: 0, y1: Y.kerb });
  c.box({ x: 0, z: 0, w: 3, d: 3, y0: Y.kerb, y1: Y.top + 1.6 });
  const R = FENCE;
  c.ring([[-R, R], [R, R], [R, -R], [-R, -R]], Y.kerb, Y.rail + 0.05);
}
