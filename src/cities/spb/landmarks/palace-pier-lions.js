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
 */

/** Half the distance between the lions, and how far behind the top of the stair the pedestals are centred. */
const HALF = 15.3;
const PZ = 0;
/** The granite pedestal: `w` along the embankment, `d` towards the river. */
const PED = { w: 1.5, d: 3.5, h: 2.0, base: 0.4 };
/** The metal plinth: lower step and upper block (heights), the margin of the step round the block. */
const PL = { step: 0.26, block: 0.36, w: 1.0, d: 2.9, out: 0.2 };
const TOP = PED.h + PL.step + PL.block;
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
  clear: [
    ...[-1, 1].map((s) => ({ x: s * HALF, z: PZ, r: 2.6, props: true })),
    // the OSM node of the pair, on the axis: no generic statue there
    { x: -0.85, z: 1.5, r: 1.5, props: ['artwork'] },
  ],
  flood: { color: '#FFF1DC', strength: 0.6 },
  studio: { detail: [-HALF, 3.4, 0, 7, 215, 4] },
};

export function build(k, env) {
  const g = k.geo(env);
  // at night the lion is what is lit (an aimed spot: the copper is dark), the pale pedestal a quarter as much
  // (a material carries its own floodlight weight: `g.mat` sets it)
  const granite = { ...k.M.granitePink, aux: 32 };
  // matte grey-green patina, like the monument bronzes (the `bronze` kind shone like glazed pottery)
  const metal = k.mat(k.KIND.patina, '#4E5D55', { flood: 1.4 });
  for (const s of [-1, 1]) {
    g.push().at(s * HALF, 0, PZ);
    g.mat(granite);
    // base course, die, cap
    g.box({ w: PED.w + 0.24, d: PED.d + 0.24, h: PED.base, open: 'b' });
    g.box({ w: PED.w, d: PED.d, h: PED.h - PED.base - 0.14, y: PED.base, open: 'b' });
    // the cap overhangs: its underside is seen from the pavement
    g.box({ w: PED.w + 0.12, d: PED.d + 0.12, h: 0.14, y: PED.h - 0.14 });
    g.mat(metal);
    plinth(g);
    g.at(0, TOP, -0.12);
    // the inner forepaw on the ball, the head turned to the stair
    g.lion({
      total: LION, pose: 'stand', ball: -s, turn: -s * 32, bow: 10, open: 12, mane: true, volume: 1.15,
      girth: 1.26, brawn: 1.4, headSize: 1.12, tail: s, detail: 'high', seed: s > 0 ? 31 : 32,
    });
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
  // the consoles: a roll that swells from the river end to the big volute at the landward end
  const y0 = y + PL.step;
  for (const s of [-1, 1]) {
    const x = s * (PL.w / 2 + PL.out * 0.5);
    const zs = [PL.d / 2 + PL.out * 0.6, PL.d * 0.3, 0, -PL.d * 0.3, -PL.d / 2 + 0.02];
    const rs = [0.05, 0.075, 0.07, 0.09, 0.13];
    g.tube({ path: zs.map((z, i) => [x, y0 + rs[i] * 0.9, z]), radii: rs, segments: g.seg(8, 5) });
    // the volutes: discs standing on the step at both ends, the faces turned outwards
    for (const [z, r] of [[-PL.d / 2 - 0.02, 0.2], [PL.d / 2 + PL.out * 0.6, 0.085]]) {
      g.push().at(x - 0.09, y0 + r, z).rotZ(-90);
      g.cyl({ r, h: 0.18, sides: g.seg(14, 8) });
      if (g.near) g.cyl({ r: r * 0.42, h: 0.22, y: -0.02, sides: g.seg(10, 6) });
      g.pop();
    }
  }
}

/** The pedestals stop the walker. */
export function collision(c) {
  for (const s of [-1, 1]) c.box({ x: s * HALF, z: PZ, w: PED.w + 0.24, d: PED.d + 0.24, y0: 0, y1: TOP + 1.2 });
}
