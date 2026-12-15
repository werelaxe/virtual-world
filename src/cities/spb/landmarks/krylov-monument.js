/**
 * Памятник И. А. Крылову в Летнем саду (Pyotr Klodt, 1855). Dossier: docs/style/landmarks.md §3.16, "Inside".
 *
 * Local frame: origin = the mapped point (59.94621, 30.33502 [M]); +z = azimuth 246°, the way he looks (towards
 * the main alley of the garden [E]).
 *
 * The fabulist seated in a long coat with an open book on his knees, bronze, on a cubic dark-grey granite
 * pedestal covered on all sides by a bronze high relief of the animals of his fables; 6.5 m in all [S:O]; a low
 * iron fence round it. Sizes of the parts [E].
 */
import { railing } from '../../../world/landmark/ext/east-gardens/common.js';

const DIE = 2.6, TOP = 3.35;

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

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const granite = k.mat(K.polished, '#4E4C4A');
  const rough = k.mat(K.stone, '#6E6A66');
  const bronze = k.M.bronze;

  /* the pedestal: two steps, the cubic die wrapped in the relief, a cornice */
  g.flood(0.8);
  g.mat(rough);
  g.box({ w: 4.6, h: 0.3, d: 4.6 });
  g.box({ w: 4.0, h: 0.3, d: 4.0, y: 0.3 });
  g.mat(granite);
  g.box({ w: DIE, h: TOP - 0.6 - 0.35, d: DIE, y: 0.6 });
  g.box({ w: DIE + 0.4, h: 0.2, d: DIE + 0.4, y: TOP - 0.35 });
  g.box({ w: DIE + 0.2, h: 0.15, d: DIE + 0.2, y: TOP - 0.15 });
  // the bronze relief: a band of beasts and birds round all four faces
  g.mat(bronze).flood(1);
  for (let side = 0; side < 4; side++) {
    g.push().rotY(side * 90).at(0, 0.75, DIE / 2);
    g.box({ w: DIE - 0.1, h: 1.95, d: 0.06, z: 0.03, open: 'k' });
    if (g.near) {
      g.push().scale(1, 1, 0.35);
      const beasts = [
        () => g.lion({ h: 0.42, pose: side % 2 ? 'lie' : 'sit' }),
        () => g.horse({ h: 0.55, pose: 'stand' }),
        () => g.eagle({ h: 0.4, heads: 1, spread: 0.6 }),
        () => g.lion({ h: 0.35, pose: 'stand', mane: false }),
      ];
      const spots = [[-0.75, 0.15, 90], [0.55, 0.1, -90], [-0.35, 1.15, 0], [0.7, 1.05, 90]];
      spots.forEach(([x, y, ry], i) => {
        g.push().at(x, y, 0.12).rotY(ry);
        beasts[(i + side) % beasts.length]();
        g.pop();
      });
      g.pop();
    }
    g.pop();
  }

  /* Krylov, seated on a rock, the open book on his knees */
  g.mat(bronze).flood(1.25);
  // the rock under him and under his feet; the figure is set so the feet rest on it (hip 0.77 m above them)
  g.box({ w: 1.6, h: 0.65, d: 2.2, y: TOP, z: 0.1 });
  g.push().at(0, TOP - 0.23, -0.05);
  const f = g.figure({ h: 3.3, robe: 'short', cloak: false, pose: { base: 'sit', armR: [35, 20, 75], armL: [30, 25, 70], look: 10, bow: 6 } });
  if (!g.far) {
    // the long coat over the knees and the book
    g.lathe({ profile: [[0.4, 0.55], [0.42, 1.0], [0.36, 1.45], [0.3, 1.6]], segments: g.seg(12, 6), start: 40, sweep: 280, lobes: 5, lobeDepth: 0.05 });
    const hx = (f.handR[0] + f.handL[0]) / 2, hy = (f.handR[1] + f.handL[1]) / 2, hz = (f.handR[2] + f.handL[2]) / 2;
    g.push().at(hx, hy - 0.04, hz + 0.05).rotX(-55);
    g.box({ w: 0.5, h: 0.035, d: 0.34 });
    g.pop();
  }
  g.pop();

  /* the low iron fence */
  g.flood(0.5);
  const R = 2.9;
  const pts = [[-R, R], [R, R], [R, -R], [-R, -R]];
  for (let i = 0; i < 4; i++) railing(g, pts[i], pts[(i + 1) % 4], { h: 0.9, pitch: 0.2, mat: k.M.iron, rails: [0.1, 0.8] });
  g.flood(1);
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 4.6, d: 4.6, y0: 0, y1: 0.6 });
  c.box({ x: 0, z: 0, w: 3.0, d: 3.0, y0: 0.6, y1: TOP + 2.5 });
  const R = 2.9;
  c.ring([[-R, R], [R, R], [R, -R], [-R, -R]], 0, 0.95);
}
