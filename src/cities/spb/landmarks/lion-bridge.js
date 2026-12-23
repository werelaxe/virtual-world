/**
 * Львиный мост: the four seated lions of the chain footbridge over the Griboedov Canal, 1825–1826, W. von
 * Traitteur, sculptor P. Sokolov. Dossier: docs/style/landmarks.md §4.5, docs/style/street.md §8.3.
 *
 * The bridges layer draws the plank deck, the railing (a net of diamonds with half-round rosettes, `RAIL.LION`)
 * and the granite pedestals `POST.PED_LION` (2.0 × 1.1 m, 1.4 m high). This model puts the lions on those
 * pedestals and adds the chains out of their mouths and the two eight-sided lanterns at mid-span. It replaces no
 * OSM building.
 *
 * Pedestals: the anchors `ctx.world.bridges.anchors('lion')` as the city computes them: `buildBridges` from the bake
 * AND the shore field of the water system, which moves the ends of a deck by metres (without it two of the four
 * stood 1.5 m beside their pedestals). tests/south-west-bridges.test.js fails if they move. They stand
 * within 2 m of the OSM sculpture nodes «Лев».
 *
 * Look: four seated lions ≈ 2.2 m [K], cast iron painted white `#E8E6E0`, each pair facing across the water at
 * the other, the chains coming out of their mouths. The lion is carved offline (scripts/beasts/lions/bridge.js,
 * after photographs; landmark/sculpt.js): the broad face of the Empire lions under knitted brows,
 * round eyes with drilled pupils, the mouth open on its teeth, the mane in heavy wavy locks down to the chest, the
 * long forelegs, the tail laid round the haunch. All four are casts of one model, as in life. Without the baked file
 * the seated lion of the beast kit stands in. The chains are what they are in life: round iron bars a metre long
 * linked by collars, the first bar coming straight out of the mouth (`rods`). The lanterns on cast-iron posts at the middle of each railing [E: post height and lantern size].
 *
 * Local frame: origin = the middle of the four pedestals on the roadway level (ground 'road', local y = world
 * y), facing 90: +z = east, +x = north.
 */
import { centreOf, frameOf, humpDeck, sidesOf, sideChains, rods, studioPedestal } from '../../../world/landmark/ext/south-west/chain-bridge.js';
import { seatedLion } from '../../../world/landmark/ext/south-west/beasts.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import { KEYS } from './beasts/keys.js';
import lionFar from './beasts/lion-bridge.far.js';

/** The pedestal tops of the bridges layer: planar metres, world y of the top, azimuth of the axis away from the middle. */
export const PEDESTALS = Object.freeze([
  { e: -805.557, n: -1336.286, y: 1.602, away: -24.7 },
  { e: -794.295, n: -1360.774, y: 1.554, away: 155.3 },
  { e: -807.555, n: -1337.279, y: 1.602, away: -24.28 },
  { e: -796.429, n: -1361.95, y: 1.554, away: 155.72 },
]);
/** Pedestal size of the bridges layer (src/world/embankments/rules.js `PEDESTALS[POST.PED_LION]`). */
const PED = { top: 1.4, along: 2.0, across: 1.1 };
/** Roadway y of the bridges layer half-way between the pedestals. */
const DECK_MID = 1.05;
/** Lion height to the top of the mane, and its shift on the pedestal that centres its footprint. */
const H = 2.1, SHIFT = 0.1;
/** The granite slab under a lion: the beast is 2.3 m long, longer than the pedestal of the bridges layer. */
const SLAB = { w: 1.24, d: 2.36, h: 0.1 };
/** Planar (e, n) of the OSM `artwork=sculpture` nodes «Лев». */
const OSM_STATUES = [[-805.4, -1336.7], [-807.46, -1337.54], [-797.21, -1360.28], [-795.17, -1359.33]];

const C = centreOf(PEDESTALS);

export const meta = {
  id: 'lion-bridge',
  name: 'Львиный мост',
  replaces: [],
  at: { e: C.e, n: C.n },
  facing: 90,
  ground: 'road',
  radius: 17,
  height: 4.2,
  nearTo: 95, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 480,
  clear: [
    ...PEDESTALS.map((p) => ({ x: p.n - C.n, z: p.e - C.e, r: 1.2, props: true })),
    ...OSM_STATUES.map(([e, n]) => ({ x: n - C.n, z: e - C.e, r: 0.9, props: ['artwork'] })),
  ],
  flood: { color: '#FFE4C0', strength: 0.6, axes: true }, // white paint: at 0.7 and an even wash the lions burned out to a flat cream
  // the two lanterns at mid-span (landmark/pools.js)
  lamps: sidesOf(PEDESTALS).map((s) => {
    const a = frameOf(PEDESTALS[s.a], C), b = frameOf(PEDESTALS[s.b], C), step = PED.across / 2 - 0.3;
    return { x: (a.x + b.x) / 2 + s.out[0] * step, y: DECK_MID + 2.6, z: (a.z + b.z) / 2 + s.out[1] * step, I: 60, R: 18 };
  }),
  studio: { detail: [11.2, 2.6, -4.4, 5, 30, 8] },
};

function materials(k) {
  return {
    // white oil paint on cast iron. The `marble` kind, not `flat`: at night the shader models only the sculpture
    // kinds with its lamps; under the even wash of `flat` the lions were cream cut-outs
    white: k.mat(k.KIND.marble, '#E8E6E0'),
    // what stands beside the lions at night takes little of their light: the slab matches the dark pedestal under it
    chain: k.mat(k.KIND.iron, '#5C6266', { flood: 0.3 }),
    iron: { ...k.M.iron, aux: 25 },
    glass: k.M.lamp,
    granite: k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 40, flood: 0.15 }),
  };
}

/** A cast-iron post with an eight-sided lantern, standing on the deck at `(x, y, z)`. */
function lantern(g, M, x, y, z) {
  g.push().at(x, y, z);
  g.mat(M.iron);
  if (g.far) {
    g.box({ w: 0.14, h: 2.9, d: 0.14 });
    g.pop();
    return;
  }
  g.lathe({ profile: [[0.12, 0], [0.12, 0.25], [0.07, 0.35], [0.05, 0.4], [0.045, 2.3], [0.08, 2.36], [0.1, 2.42], [0, 2.42]], sides: 8 });
  g.mat(M.glass);
  g.lathe({ profile: [[0.12, 2.42], [0.17, 2.8], [0, 2.8]], sides: 8, capTop: true });
  g.mat(M.iron);
  g.lathe({ profile: [[0.2, 2.8], [0.2, 2.84], [0.09, 2.98], [0.03, 3.05], [0.02, 3.18], [0, 3.18]], sides: 8 });
  if (g.near) for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    g.box({ w: 0.015, h: 0.4, d: 0.015, x: Math.sin(a) * 0.15, y: 2.42, z: Math.cos(a) * 0.15 });
  }
  g.pop();
}

export const sculpts = (q) => sculptFiles('lion-bridge', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const frames = PEDESTALS.map((p) => frameOf(p, C));
  let mouth = [0, 0.8 * H, 0.4 * H];
  for (const f of frames) {
    g.push().at(f.x, f.y, f.z).rotY(f.ry);
    if (env.studio) g.with(() => studioPedestal(g, M.granite, PED));
    g.mat(M.granite);
    g.box({ ...SLAB });
    g.mat(M.white);
    const side = Math.sign(f.x * Math.cos((f.ry * Math.PI) / 180) - f.z * Math.sin((f.ry * Math.PI) / 180)) || 1;
    g.push().at(0, SLAB.h, SHIFT);
    // where the chains start: between the teeth
    const from = g.nv;
    const key = drawSculpt(g, env, 'lion-bridge', { far: lionFar, height: H }) ? KEYS['lion-bridge'] : seatedLion(g, { h: H, tail: side, detail: 'medium', open: 15 });
    ownLight(g, from);
    mouth = [0, key.mouth[1] + SLAB.h, key.mouth[2] + SHIFT - 0.03];
    g.pop();
    g.pop();
  }
  const step = PED.across / 2 - 0.3; // the railing runs this far outside the pedestal centres
  for (const s of sidesOf(PEDESTALS)) {
    const fa = frames[s.a], fb = frames[s.b], deck = humpDeck(fa, fb, PED.top, DECK_MID);
    if (!g.far) {
      g.mat(M.chain);
      const beam = (t) => deck(t) - 0.12;
      for (const p of sideChains({ fa, fb, mouth, out: s.out, step: step + 0.12, deck: beam, reach: 0.3, sag: 0.16 })) rods(g, p, { link: 1.15, r: 0.032 });
    }
    lantern(g, M, (fa.x + fb.x) / 2 + s.out[0] * step, deck(0.5), (fa.z + fb.z) / 2 + s.out[1] * step);
  }
  return g;
}

export function collision(c) {
  for (const p of PEDESTALS) {
    const f = frameOf(p, C);
    c.box({ x: f.x, z: f.z, w: 0.9, d: 1.8, deg: f.ry, y0: f.y, y1: f.y + 2.2 });
  }
}
