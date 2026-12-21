/**
 * Памятник И. А. Крылову в Летнем саду (Pyotr Klodt, 1855). Dossier: docs/style/landmarks.md §3.16, "Inside".
 *
 * Local frame: origin = the mapped point (59.94621, 30.33502 [M]); +z = azimuth 246°, the way he looks (towards
 * the main alley of the garden [E]).
 *
 * [S: photos of the monument, Commons; ru.wikipedia «Памятник Крылову (Летний сад)»] 6.5 m in all [S:O]:
 * - the fabulist seated on a stone, upright, the legs apart, in a frock coat with a fur-collared overcoat thrown
 *   over it that falls between his knees to the shins; an open book on his lap in both hands, the head bent a
 *   little over it; short hair;
 * - the pedestal: a light-grey granite cornice slab and a plinth under him; the die below it wrapped on all four
 *   sides in a deep bronze high relief (Aleksandr Agin's drawings) of the animals and people of the fables,
 *   standing out farthest at the corners; on the front, at the top, the plaque «КРЫЛОВУ 1855»;
 * - a cast-iron railing round it on a broad red granite base: corner posts with urns, a row of rings at the foot,
 *   bars with pointed tips (~1.4 m).
 * Sizes from the photos against the 6.5 m total [E].
 */
import { statue, beast } from '../../../world/landmark/ext/monuments/figures.js';
import { rng } from '../../../core/rng.js';

const BASE = 0.45; // the red granite base under the railing
const DIE0 = 1.15, DIE1 = 3.35; // the relief zone of the die
const CORN = 3.8; // top of the cornice slab
const TOP = 3.98; // top of the plinth he sits on
const FIG = 3.0; // the figure (standing height of the seated man)
const W = 2.4; // the die core
const FENCE_R = 2.65, FENCE_H = 1.4;
const TAU = Math.PI * 2;

export const meta = {
  id: 'krylov-monument',
  name: 'Памятник Крылову',
  replaces: [],
  at: { e: 1073.42, n: 799.27 },
  facing: 246,
  ground: 'curb',
  radius: 6,
  height: 6.5,
  clear: [{ r: 4.6, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 0.9 },
  studio: { detail: [0, 3.5, 0, 8, 30, 10] },
};

/** The animals and people of the fables on one face (relief frame: x across, y up from DIE0, +z out). */
const FACES = [
  // front (under the plaque): the Monkey and the Glasses, the Crow and the Fox, the Quartet, the Lion
  [['lion', -0.92, 0, 0.62, 'lie', 0.3], ['fox', -0.25, 0, 0.5, 'sit', 0.22], ['crow', 0.18, 0.62, 0.32], ['goat', 0.55, 0, 0.55, 'stand', 0.2], ['bear', 0.98, 0, 0.66, 'sit', 0.32],
    ['donkey', -0.6, 0.7, 0.45, 'stand', 0.12], ['man', 0.62, 0.62, 0.62, 'sit', 0.1], ['dog', -0.1, 0.92, 0.36, 'stand', 0.1], ['cat', 0.9, 1.15, 0.3, 'sit', 0.18], ['crane', -0.92, 1.05, 0.42]],
  // his left: the Wolf and the Lamb, the Pig under the Oak, the Elephant and the Pug
  [['wolf', -0.8, 0, 0.6, 'stand', 0.25], ['sheep', -0.05, 0, 0.5, 'stand', 0.2], ['pig', 0.75, 0, 0.5, 'stand', 0.3], ['man', -0.6, 0.72, 0.7, 'stand', 0.1],
    ['dog', 0.2, 0.75, 0.4, 'sit', 0.12], ['cock', 0.8, 0.8, 0.36], ['crow', -0.15, 1.45, 0.3], ['fox', 0.45, 1.3, 0.38, 'lie', 0.1], ['cat', -0.9, 1.4, 0.32, 'sit', 0.1]],
  // the back: Demyan's Fish Soup, the Dragonfly and the Ant, the Swan, the Pike and the Crab
  [['bear', -0.85, 0, 0.62, 'stand', 0.25], ['dog', 0.05, 0, 0.45, 'lie', 0.2], ['goat', 0.75, 0, 0.5, 'stand', 0.25], ['man', -0.2, 0.62, 0.66, 'sit', 0.1], ['man', 0.45, 0.62, 0.7, 'stand', 0.1],
    ['crane', 0.95, 0.7, 0.45], ['sheep', -0.75, 0.85, 0.4, 'lie', 0.1], ['cock', -0.35, 1.4, 0.33], ['cat', 0.25, 1.38, 0.32, 'sit', 0.1]],
  // his right: the Cat and the Cook, the Donkey and the Nightingale, the Frog and the Ox
  [['donkey', -0.7, 0, 0.62, 'stand', 0.25], ['cat', 0.05, 0, 0.42, 'sit', 0.2], ['lion', 0.8, 0, 0.55, 'stand', 0.3], ['man', 0.45, 0.66, 0.68, 'stand', 0.1],
    ['crow', -0.25, 0.7, 0.32], ['wolf', -0.65, 0.8, 0.42, 'lie', 0.1], ['pig', 0.0, 1.4, 0.32, 'stand', 0.1], ['fox', 0.75, 1.3, 0.34, 'sit', 0.1], ['crane', -0.9, 1.25, 0.4]],
];

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const redGranite = k.mat(K.polished, '#7C4A42');
  const redRough = k.mat(K.stone, '#86564C');
  const grey = k.mat(K.stone, '#9B9893');
  const greyDark = k.mat(K.polished, '#4E4C4A');
  const patina = k.mat(K.patina, '#433F33');
  const iron = k.M.iron;

  /* the broad red granite base under the railing */
  g.flood(0.8);
  g.mat(redRough);
  g.box({ w: 5.9, h: BASE - 0.12, d: 5.9 });
  g.mat(redGranite);
  g.box({ w: 5.75, h: 0.12, d: 5.75, y: BASE - 0.12 });
  /* the pedestal: grey socle, the die in its relief, the light cornice slab, the plinth */
  g.mat(grey);
  g.box({ w: 3.3, h: 0.3, d: 3.3, y: BASE });
  g.box({ w: 3.0, h: DIE0 - BASE - 0.3, d: 3.0, y: BASE + 0.3 });
  g.mat(greyDark);
  g.box({ w: W, h: DIE1 - DIE0, d: W, y: DIE0 });
  g.mat(grey);
  if (g.far) g.box({ w: 3.0, h: CORN - DIE1, d: 3.0, y: DIE1 });
  else {
    const q = Math.SQRT2;
    g.lathe({ profile: [[1.25 * q, DIE1], [1.36 * q, DIE1 + 0.12], [1.5 * q, DIE1 + 0.22], [1.52 * q, DIE1 + 0.24], [1.52 * q, CORN], [0, CORN]], sides: 4, crease: 20 });
  }
  g.box({ w: 2.3, h: TOP - CORN, d: 2.0, y: CORN });

  /* the relief round the die */
  g.mat(patina).flood(1);
  for (let side = 0; side < 4; side++) {
    g.push().rotY(side * 90).at(0, DIE0, W / 2);
    // the ground of the relief: a rough bronze slab, the scene rising from it
    g.box({ w: W + 0.2, h: DIE1 - DIE0 - 0.05, d: 0.08, z: 0.04, open: 'k' });
    if (!g.far) {
      // the ground line of the scene: rocks and earth along the foot
      g.box({ w: W + 0.3, h: 0.12, d: 0.34, z: 0.17 });
      const R = rng('krylov-relief', side);
      for (const [kind, x, y, s, pose, z] of FACES[side]) {
        if (!g.near && s < 0.5) continue;
        const flip = R.next() < 0.5 ? 180 : 0;
        const sz = s * 1.3;
        g.push().at(x, y * 1.05 + (y > 0 ? 0.02 : 0.12), 0.08 + (z || 0.15)).rotY(flip);
        if (kind === 'man') {
          g.push().scale(1, 1, 0.6);
          g.figure({ h: sz * (pose === 'sit' ? 1.25 : 1), detail: 'low', robe: 'short', pose: pose === 'sit' ? { base: 'sit' } : { base: 'stand', armR: [40, 20, 60], look: 20 }, seat: pose === 'sit' ? 'rock' : undefined, seed: Math.round(x * 100) + side });
          g.pop();
        } else {
          g.push().scale(1, 1, 0.75);
          beast(g, kind, { s: sz, pose });
          g.pop();
        }
        g.pop();
      }
      // more of the fables' beasts filling the field between them, half sunk in the ground of the relief
      if (g.near) {
        const kinds = ['dog', 'fox', 'sheep', 'goat', 'cat', 'wolf', 'pig', 'crow', 'cock', 'donkey', 'bear'];
        for (let i = 0; i < 7; i++) {
          const kind = kinds[R.int(0, kinds.length - 1)];
          const x = -1.05 + (2.1 * (i + R.range(0.2, 0.8))) / 7;
          const y = R.range(0.35, side === 0 && Math.abs(x) < 0.6 ? 0.95 : 1.25); // clear of the plaque
          g.push().at(x, y, 0.1 + R.range(0.0, 0.08)).rotY(R.next() < 0.5 ? 180 : 0).scale(1, 1, 0.55);
          beast(g, kind, { s: R.range(0.38, 0.55), pose: R.next() < 0.35 ? 'sit' : R.next() < 0.3 ? 'lie' : 'stand' });
          g.pop();
        }
      }
      // leaves and branches between them (the oak of the fables): lumps on the ground of the relief
      if (g.near) {
        for (let i = 0; i < 14; i++) {
          let x = R.range(-1.2, 1.2);
          const y = i < 10 ? R.range(1.55, 2.1) : R.range(0.5, 1.4);
          // keep the plaque on the front clear
          if (side === 0 && y > 1.35 && Math.abs(x) < 0.62) x = Math.sign(x || 1) * (0.62 + Math.abs(x) * 0.9);
          g.ball({ rx: R.range(0.14, 0.26), ry: R.range(0.09, 0.16), rz: R.range(0.06, 0.12), x, y, z: 0.1, segments: 8, rings: 4 });
        }
        // the trunk of the oak at one side
        const tx = side % 2 ? -1.0 : 1.02;
        g.capsule([tx, 0.1, 0.14], [tx * 0.9, 1.7, 0.12], 0.1, 0.06, { segments: 7 });
      }
    }
    if (side === 0 && !g.far) {
      // the plaque at the top of the front
      g.box({ w: 0.86, h: 0.42, d: 0.06, y: DIE1 - DIE0 - 0.6, z: 0.12 });
      g.text({ text: 'КРЫЛОВУ\n1855', h: 0.12, w: 0.7, x: 0, y: DIE1 - DIE0 - 0.43, z: 0.155, mat: k.M.bronze, font: 'serif', spacing: 0.08 });
    }
    g.pop();
  }

  /* Krylov, seated on a stone, the open book on his lap in both hands. The kit seats a figure with the hips at
     half its height and the shins hanging, the feet well above its origin: the figure is lowered so the feet
     stand on the plinth, and its seat block sinks into the stone. */
  g.mat(patina).flood(1.25);
  const sink = 0.205 * FIG;
  g.push().at(0, TOP - sink, 0.1);
  const book = [-0.025, 0.585, 0.17];
  const f = statue(g, {
    h: FIG,
    detail: g.near ? 'high' : 'low',
    robe: 'coat',
    coatLen: 0.1,
    fur: true,
    hair: 'short',
    bulk: [1.1, 1.06],
    seat: { type: 'block', w: 0.46, d: 0.36 },
    pose: { base: 'seated', armR: { to: [book[0] - 0.07, book[1] + 0.01, book[2] - 0.01] }, armL: { to: [book[0] + 0.06, book[1] + 0.02, book[2] + 0.03] }, legR: [82, 82, 13], legL: [80, 80, 13], bow: 13, look: -4, lean: 3 },
    // the overcoat with its fur collar thrown over the shoulders and round the back, over the stone; its skirts
    // over the lap and down between the knees
    cloak2: { range: [1.15, TAU - 1.15], top: 0.8, hem: 0.3, ease: 0.026, folds: 12, amp: 0.018, fur: true, collar: true, roll: 0.016, seed: 6, flare: 0.05 },
    lap: { to: 0.75, amp: 0.012, seed: 4 },
    seed: 1844,
  });
  if (!g.far && f.S) {
    // the open book: two pages and the spine, tilted towards him
    const c = f.scale(f.S.spine([book[0] * FIG, book[1] * FIG, book[2] * FIG]));
    g.mat(k.M.bronze);
    g.push().at(c[0], c[1] + 0.004 * FIG, c[2] + 0.01 * FIG).rotY(8).rotX(-24);
    for (const sd of [-1, 1]) {
      g.push().at(sd * 0.034 * FIG, 0, 0).rotZ(sd * 7);
      g.box({ w: 0.066 * FIG, h: 0.008 * FIG, d: 0.09 * FIG });
      g.pop();
    }
    g.box({ w: 0.012 * FIG, h: 0.012 * FIG, d: 0.09 * FIG, y: -0.004 * FIG });
    g.pop();
    g.mat(patina);
  }
  g.pop();

  /* the cast-iron railing on the base */
  if (!g.far) railingKrylov(g, iron);
  g.flood(1);
  return g;
}

/** The railing: four panels between corner posts with urns; rings at the foot, bars with tips, a top rail. */
function railingKrylov(g, iron) {
  g.mat(iron).flood(0.5);
  const R = FENCE_R, y0 = BASE;
  for (let side = 0; side < 4; side++) {
    g.push().rotY(side * 90).at(0, y0, R);
    const L = 2 * R - 0.24;
    // rails
    for (const [y, h] of [[0.06, 0.06], [0.42, 0.05], [FENCE_H - 0.3, 0.04], [FENCE_H - 0.06, 0.06]]) g.box({ w: L, h, d: 0.05, y });
    if (g.near) {
      // the rings at the foot
      const nR = Math.round(L / 0.3);
      for (let i = 0; i < nR; i++) {
        g.push().at(-L / 2 + ((i + 0.5) * L) / nR, 0.27, 0).rotX(90);
        g.torus({ R: 0.13, r: 0.016, segments: 12, tube: 4 });
        g.pop();
      }
      // the bars with tips, and a small ring between each two in the top band
      const nB = Math.round(L / 0.11);
      for (let i = 0; i < nB; i++) {
        const x = -L / 2 + ((i + 0.5) * L) / nB;
        g.box({ w: 0.022, h: FENCE_H - 0.47, d: 0.022, x, y: 0.47 });
        g.lathe({ profile: [[0.03, FENCE_H], [0.032, FENCE_H + 0.02], [0, FENCE_H + 0.1]], sides: 4, x, y: 0 });
        if (i % 2 === 0) {
          g.push().at(x + L / nB / 2, FENCE_H - 0.18, 0).rotX(90);
          g.torus({ R: 0.045, r: 0.01, segments: 8, tube: 3 });
          g.pop();
        }
      }
    } else {
      g.mat({ ...iron, pattern: 10, param: 11 }).flood(0.5);
      g.quad([-L / 2, 0.1, 0], [L / 2, 0.1, 0], [L / 2, FENCE_H, 0], [-L / 2, FENCE_H, 0]);
      g.quad([L / 2, 0.1, 0], [-L / 2, 0.1, 0], [-L / 2, FENCE_H, 0], [L / 2, FENCE_H, 0]);
      g.mat(iron).flood(0.5);
    }
    // the corner post with its urn
    g.push().at(R, 0, 0);
    g.box({ w: 0.24, h: FENCE_H + 0.12, d: 0.24 });
    g.box({ w: 0.3, h: 0.06, d: 0.3, y: FENCE_H + 0.12 });
    if (g.near) g.lathe({ profile: [[0.05, FENCE_H + 0.18], [0.1, FENCE_H + 0.26], [0.11, FENCE_H + 0.34], [0.05, FENCE_H + 0.42], [0.06, FENCE_H + 0.45], [0, FENCE_H + 0.5]], segments: 12, y: 0 });
    g.pop();
    g.pop();
  }
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 5.9, d: 5.9, y0: 0, y1: BASE });
  c.box({ x: 0, z: 0, w: 3.3, d: 3.3, y0: BASE, y1: TOP + 2.0 });
  const R = FENCE_R;
  c.ring([[-R, R], [R, R], [R, -R], [-R, -R]], BASE, BASE + FENCE_H);
}
