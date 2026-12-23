/**
 * The watch lions of the Palace Pier (Дворцовая пристань, docs/style/street.md §7.4 `D-PIER`): two lions of
 * hammered copper after the Medici lions, set up in 1832 at the stair to the Neva by the Winter Palace (C. Rossi's
 * pier) and moved with it to the Admiralty Embankment when Palace Bridge was built. Each stands on a granite
 * pedestal at the top of the stair, a forepaw on a ball, the head turned towards the stair.
 *
 * Read off two photographs (Commons: a postcard of the pier before the move, and the upper part of one lion
 * today): the bodies stand square to the river and face it; the pair is mirrored, the ball under the inner
 * forepaw and the heads turned inwards; the lion stands on a metal plinth of two steps painted like itself, a
 * console lying along each long side of the lower step with its big volute at the landward end; the pedestal of
 * pink granite is about as high as the lion. The metal is a grey-green patina. Sizes [E]: pedestal 1.5 × 3.5 ×
 * 2.0 m (street.md gives the 2 m), plinth 0.62 m, lion 2.8 m long and 1.85 m to the crown of the head.
 *
 * Real data: the OSM `artwork` node «Львы» (one node for the pair, planar -384.36, 96.86) on the axis of the
 * stair (`highway=steps`, 8.8 m long, running out to the river at azimuth 323.3°), and the gap of 28.6 m in the
 * parapet where the stair meets the water. The stair itself is the generic embankment's: this model adds the
 * lions at its two upper corners, 15.3 m either side of the axis [E]. The two porphyry vases of the pier are not
 * modelled.
 *
 * Local frame: origin = on the axis of the stair at its top, pavement level; +z = towards the river (azimuth
 * 323.3), +x = along the embankment to the south-west.
 *
 * The lion is carved offline after the photographs (scripts/beasts/recipes.js, `palace-pier-lion`; landmark/sculpt.js):
 * the drawn-up brows, the great mane of thick curls, the paw on the ball; its twin is drawn as the mirror image.
 * Without the baked file the kit's lion stands in.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import lionFar from './beasts/palace-pier-lion.far.js';

/** Half the distance between the lions, and how far behind the top of the stair the pedestals are centred. */
const HALF = 15.3;
const PZ = 0;
/** The granite pedestal: `w` along the embankment, `d` towards the river. */
const PED = { w: 1.5, d: 3.5, h: 2.0, base: 0.4 };
/** The metal plinth: lower step and upper block (heights), the margin of the step round the block. */
const PL = { step: 0.26, block: 0.36, w: 1.0, d: 2.9, out: 0.2 };
const TOP = PED.h + PL.step + PL.block;
const DEG = Math.PI / 180;
/** Height of a lion to the crown of the head. */
const LION = 1.85;

export const meta = {
  id: 'palace-pier-lions',
  name: 'Львы Дворцовой пристани',
  replaces: [],
  at: { e: -384.15, n: 95.15 },
  facing: 323.3,
  ground: 'curb',
  radius: 20,
  height: TOP + LION + 0.3,
  nearTo: 85, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 380,
  clear: [
    ...[-1, 1].map((s) => ({ x: s * HALF, z: PZ, r: 2.6, props: true })),
    // the OSM node of the pair, on the axis: no generic statue there
    { x: -0.85, z: 1.5, r: 1.5, props: ['artwork'] },
  ],
  flood: { color: '#FFF1DC', strength: 0.6, axes: true },
  studio: { detail: [-HALF, 3.4, 0, 7, 215, 4] },
};

export const sculpts = (q) => sculptFiles('palace-pier-lion', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  // at night the lion is what is lit, the pale pedestal a quarter as much
  // (a material carries its own floodlight weight: `g.mat` sets it)
  const granite = { ...k.M.granitePink, aux: 32 };
  // matte grey-green patina, like the monument bronzes (the `bronze` kind shone like glazed pottery)
  const metal = k.mat(k.KIND.patina, '#4E5D55', { flood: 0.85 });
  for (const s of [-1, 1]) {
    g.push().at(s * HALF, 0, PZ);
    g.mat(granite);
    // base course, die, cap
    g.box({ w: PED.w + 0.24, d: PED.d + 0.24, h: PED.base, open: 'b' });
    g.box({ w: PED.w, d: PED.d, h: PED.h - PED.base - 0.14, y: PED.base, open: 'b' });
    // the cap overhangs: its underside is seen from the pavement
    g.box({ w: PED.w + 0.12, d: PED.d + 0.12, h: 0.14, y: PED.h - 0.14 });
    const from = g.nv;
    g.mat(metal);
    plinth(g);
    g.at(0, TOP, -0.12);
    // the inner forepaw on the ball, the head turned to the stair
    g.push().scale(s, 1, 1);
    const carved = drawSculpt(g, env, 'palace-pier-lion', { far: lionFar, height: LION });
    g.pop();
    if (!carved) {
      g.lion({
        total: LION, pose: 'stand', ball: -s, turn: -s * 32, bow: 10, open: 12, mane: true, volume: 1.15,
        girth: 1.26, brawn: 1.4, headSize: 1.12, tail: s, detail: 'medium', seed: s > 0 ? 31 : 32,
      });
    }
    ownLight(g, from);
    g.pop();
  }
  return g;
}

/** The metal plinth on the pedestal: a step, the block, and a console along each long side of the step. */
function plinth(g) {
  const y = PED.h;
  if (g.far) {
    g.box({ w: PL.w + PL.out, d: PL.d + PL.out, h: PL.step + PL.block, y, open: 'b' });
    return;
  }
  g.box({ w: PL.w + 2 * PL.out, d: PL.d + 2 * PL.out, h: PL.step, y, open: 'b' });
  g.box({ w: PL.w, d: PL.d, h: PL.block, y: y + PL.step, open: 'b' });
  if (g.near) g.box({ w: PL.w + 0.05, d: PL.d + 0.05, h: 0.05, y: y + PL.step + PL.block - 0.05, open: 'b' });
  // the consoles: an S of a fluted roll with a husk tied round its middle, from the small volute at the river end to
  // the big one, a spiral of two turns, at the landward end
  const y0 = y + PL.step;
  for (const s of [-1, 1]) {
    const x = s * (PL.w / 2 + PL.out * 0.55);
    const zs = [PL.d / 2 + PL.out * 0.55, PL.d * 0.34, PL.d * 0.12, -PL.d * 0.12, -PL.d * 0.32, -PL.d / 2 + 0.06];
    const rs = [0.055, 0.072, 0.06, 0.066, 0.09, 0.125];
    const ys = [0.07, 0.066, 0.056, 0.062, 0.088, 0.2];
    g.tube({ path: zs.map((z, i) => [x, y0 + ys[i], z]), radii: rs, segments: g.seg(10, 5) });
    if (g.near) {
      // reeds along the roll, and the husk: three bands round it with leaves swelling between them
      for (const a of [-60, -20, 20, 60]) {
        const c = Math.cos(a * DEG), t = Math.sin(a * DEG);
        g.tube({ path: zs.map((z, i) => [x + s * rs[i] * c * 0.93, y0 + ys[i] + rs[i] * t * 0.93, z]), r: 0.014, segments: 5 });
      }
      for (const [z, r, l] of [[0.17, 0.088, 0.05], [0.0, 0.102, 0.08], [-0.17, 0.088, 0.05]]) g.ball({ x, y: y0 + 0.062, z, rx: r, ry: r, rz: l, segments: 12, rings: 6 });
    }
    volute(g, x, y0, -PL.d / 2 - 0.02, 0.21, s, 1);
    volute(g, x, y0, PL.d / 2 + PL.out * 0.6, 0.095, s, -1);
  }
}

/** A volute standing on `y` at `z`: a drum across the console, and on its outer face the spiral with its eye. */
function volute(g, x, y, z, r, s, hand) {
  const w = 0.2;
  g.push().at(x - s * w * 0.5, y + r, z).rotZ(-90 * s);
  g.cyl({ r, h: w, sides: g.seg(20, 8), capBottom: true });
  g.pop();
  if (!g.near) return;
  const n = 34, turns = 2.1, face = x + s * w * 0.5;
  const path = [], radii = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = hand * t * turns * 2 * Math.PI, q = r * (1 - 0.075) * (1 - 0.78 * t ** 0.8);
    path.push([face, y + r + Math.cos(a) * q, z - Math.sin(a) * q]);
    radii.push(r * 0.085 * (1 - 0.45 * t));
  }
  g.tube({ path, radii, segments: 6 });
  g.ball({ x: face, y: y + r, z, r: r * 0.17, segments: 10, rings: 6 });
}

/** The pedestals stop the walker. */
export function collision(c) {
  for (const s of [-1, 1]) c.box({ x: s * HALF, z: PZ, w: PED.w + 0.24, d: PED.d + 0.24, y0: 0, y1: TOP + 1.2 });
}
