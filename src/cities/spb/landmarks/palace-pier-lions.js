/**
 * The watch lions of the Palace Pier (Дворцовая пристань, docs/style/street.md §7.4 `D-PIER`): two lions of
 * hammered copper after the Medici lions, set up in 1832 at the stair to the Neva by the Winter Palace (C. Rossi's
 * pier) and moved with it to the Admiralty Embankment when Palace Bridge was built. Each stands on a granite
 * pedestal at the top of the stair, a forepaw on a ball, the head turned towards the stair.
 *
 * Read off two photographs (Commons: a postcard of the pier before the move, and the upper part of one lion
 * today): the bodies stand square to the river and face it; the pair is mirrored, the ball under the inner
 * forepaw and the heads turned inwards; the lion stands on a metal plinth painted like itself: a slab, a block a
 * little wider, and under the block a step of the same width that runs out at both SHORT ends, where a scrolled bolster
 * tied with a cord leans on the block (Rossi's console, the same as at the Mikhailovsky Palace: `scrollConsole`). The
 * pedestal under it is coarse red granite without a cornice. The metal is a grey-green patina. Measured on the postcard
 * against the lion (2.1 m to the top of the mane): slab 3.45 × 0.37 m, block 3.67 × 0.55 m, step 5.7 × 0.32 m, bolster
 * 1.02 × 0.5 m; the widths and the height of the granite, 1.8 m, are estimates [E] (street.md: 2 m).
 *
 * Real data: the mapped pier (`man_made=pier`) that fills the opening of 28.9 m between the walls of the embankment, the OSM
 * `artwork` node «Львы» (one node for the pair, planar -384.36, 96.86) and the line of the steps (`highway=steps`, 8.8 m long,
 * running out to the river at azimuth 323.3°) on its axis. The lions stand at the two upper corners of that opening,
 * 15.3 m either side of the axis [E]. The stair down to the water, the pier and the two porphyry vases on it:
 * `palace-pier/stair.js`; the ground is opened for them by `meta.basin`.
 *
 * Local frame: origin = on the axis of the stair at its top, pavement level; +z = towards the river (azimuth
 * 323.3), +x = along the embankment to the south-west.
 *
 * The lion is carved offline after the photographs (scripts/beasts/lions/medici.js; landmark/sculpt.js):
 * the drawn-up brows, the great mane of heavy locks, the paw on the ball; its twin is drawn as the mirror image.
 * Without the baked file the kit's lion stands in.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import { scrollConsole } from './beasts/plinths.js';
import { BASIN, stair, stairCollision } from './palace-pier/stair.js';
import lionFar from './beasts/palace-pier-lion.far.js';

/** Half the distance between the lions, and how far behind the top of the stair the pedestals are centred. */
const HALF = 15.3;
const PZ = 0;
/** The granite pedestal: `w` along the embankment, `d` towards the river; `cut` = the slope of its upper edge. */
const PED = { w: 1.5, d: 5.94, h: 1.8, base: 0.36, cut: 0.05 };
/** The metal plinth from the granite up: the step with the bolsters, the block, the slab under the lion. */
const PL = { w: 1.24, step: { d: 5.7, h: 0.32 }, block: { d: 3.67, h: 0.55 }, slab: { w: 1.02, d: 3.45, h: 0.37 } };
const TOP = PED.h + PL.step.h + PL.block.h + PL.slab.h;
/** The lion on its slab: how far back from the middle, so that the ball and the tail both stand on it. */
const BACK = -0.25;
/** Height of a lion to the crown of the head. */
const LION = 1.85;

export const meta = {
  id: 'palace-pier-lions',
  name: 'Львы Дворцовой пристани',
  replaces: [],
  at: { e: -383.59, n: 95.57 }, // the middle of the mapped opening
  facing: 323.3,
  ground: 'curb',
  radius: 24,
  height: TOP + LION + 0.3,
  nearTo: 85, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 380,
  clear: [
    ...[-1, 1].map((s) => ({ x: s * HALF, z: PZ, r: 3.3, props: true })),
    // the OSM node of the pair, on the axis: no generic statue there
    { x: -0.15, z: 1.5, r: 1.5, props: ['artwork'] },
    // nothing of the street stands in the opening
    { x: 0, z: 6, r: 14, props: true },
  ],
  basin: BASIN,
  flood: { color: '#FFF1DC', strength: 0.6, axes: true },
  studio: { detail: [-HALF, 3.4, 0, 7, 215, 4] },
};

export const sculpts = (q) => sculptFiles('palace-pier-lion', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  // at night the lion is what is lit, the pale pedestal a quarter as much
  // (a material carries its own floodlight weight: `g.mat` sets it)
  // (stone with param 3: coarse granite with black flecks, as the photograph shows it)
  const granite = k.mat(k.KIND.stone, '#A67D72', { param: 3, flood: 0.13 });
  // matte grey-green patina, like the monument bronzes (the `bronze` kind shone like glazed pottery)
  const metal = k.mat(k.KIND.patina, '#4E5D55', { flood: 0.85 });
  for (const s of [-1, 1]) {
    g.push().at(s * HALF, 0, PZ);
    const from = g.nv; // (the coarse granite is lit from the axis of the statue too)
    g.mat(granite);
    // base course and die, its upper edge sloped off under the metal
    g.box({ w: PED.w + 0.2, d: PED.d + 0.2, h: PED.base, open: 'b' });
    g.box({ w: PED.w, d: PED.d, h: PED.h - PED.base - PED.cut, y: PED.base, open: 'bt' });
    slope(g, PED.w / 2, PED.d / 2, PED.cut, PED.h - PED.cut);
    g.mat(metal);
    plinth(g, metal);
    g.mat(metal);
    g.at(0, TOP, BACK);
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
  g.push();
  stair(g, k, {
    stone: k.mat(k.KIND.stone, '#A8938B', { flood: 0.1 }),
    wall: k.mat(k.KIND.stone, '#A5887E', { pattern: k.PATTERN.ashlar, param: 46, flood: 0.1 }),
    porphyry: k.mat(k.KIND.polished, '#5B3330', { flood: 0.5 }),
  });
  g.pop();
  return g;
}

/** The upper edge of a block taken off by `c` all round, with its top: from half sizes `hw`, `hd` at `y`. */
function slope(g, hw, hd, c, y) {
  const at = (w, d, h) => [[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]], a = at(hw, hd, y), b = at(hw - c, hd - c, y + c);
  for (let i = 0; i < 4; i++) g.quad(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]);
  g.quad(b[0], b[1], b[2], b[3]);
}

/** The metal plinth on the pedestal: the step, the block, the slab, and a bolster on either end of the step. */
function plinth(g, metal) {
  const y0 = PED.h, y1 = y0 + PL.step.h, y2 = y1 + PL.block.h;
  g.box({ w: PL.w, d: PL.step.d, h: PL.step.h, y: y0, open: 'b' });
  g.box({ w: PL.w, d: PL.block.d, h: PL.block.h, y: y1, open: 'b' });
  g.box({ ...PL.slab, y: y2, open: 'b' });
  for (const q of [-1, 1]) {
    // the console runs along +x of its own frame, away from the block
    g.push().at(0, y1, (q * PL.block.d) / 2).rotY(-90 * q).scale(0.86, 1, 1);
    scrollConsole(g, { depth: PL.w - 0.04, mat: metal, rolls: 5 });
    g.pop();
  }
}

/** The pedestals stop the walker. */
export function collision(c) {
  stairCollision(c);
  for (const s of [-1, 1]) {
    c.box({ x: s * HALF, z: PZ, w: PED.w + 0.2, d: PED.d + 0.2, y0: 0, y1: PED.h + PL.step.h });
    c.box({ x: s * HALF, z: PZ, w: PL.w, d: PL.block.d, y0: PED.h, y1: TOP + 1.2 });
  }
}
