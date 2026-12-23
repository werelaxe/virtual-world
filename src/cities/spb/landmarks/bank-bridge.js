/**
 * Банковский мост: the four griffins (winged lions) of the chain footbridge over the Griboedov Canal, 1826,
 * W. von Traitteur, sculptor P. Sokolov. Dossier: docs/style/landmarks.md §4.5, docs/style/street.md §8.3.
 *
 * The bridge itself (plank deck, the fan-and-palmette railing, the granite pedestals `POST.PED_GRIFFIN`, 1.7 ×
 * 1.2 m, 1.5 m high) is the bridges layer's; this model puts the griffins on those pedestals and adds what the
 * layer has no part for: the chains out of the griffins' mouths down to the deck beams, and the lamps over their
 * heads. It replaces no OSM building.
 *
 * Pedestals: the anchors `ctx.world.bridges.anchors('griffin')` as the city computes them: `buildBridges` from the bake
 * AND the shore field of the water system, which moves the ends of a deck by metres (without it two of the four
 * stood 2.5 m beside their pedestals). tests/south-west-bridges.test.js fails if they move. They stand
 * within 2 m of the OSM sculpture nodes «Крылатый лев».
 *
 * Look: the griffins sit on their haunches facing across the water at the other pair, so that the chains leave
 * their mouths towards the middle of the bridge [K]. Bodies cast iron, dark grey-green `#3A4238` [E]; wings of
 * gilded copper `#D4AF37`, raised high. Height ≈ 2.6 m to the wing tips (bridge authority 2.4 m, Wikipedia 2.85 m).
 * The beast is carved offline (scripts/beasts/griffin.js after the photographs of the restored originals;
 * landmark/sculpt.js) in two parts, the iron and the gold: a lioness's head with the ears laid back and a ruff of
 * curls round the jaw, the mouth open on a round iron bar, a smooth strong body, the tail brought up before the
 * thigh and over the back; gilded are the wings in four rows of feathers, the strip down the nape, and the crook
 * that rises from the crown and carries a globe of milk glass under a coronet. All four are casts of one model.
 * Without the baked files the winged lion of the beast kit stands in, with the lamp drawn by `lamp`. The chains are iron bars linked by collars (`rods`); in life they are decorative
 * and reach the deck beam about a third of the way across.
 *
 * Local frame: origin = the middle of the four pedestals on the roadway level (ground 'road', so local y = world
 * y), facing 90: +z = east, +x = north.
 */
import { centreOf, frameOf, humpDeck, inFrame, sidesOf, sideChains, rods, studioPedestal } from '../../../world/landmark/ext/south-west/chain-bridge.js';
import { seatedLion } from '../../../world/landmark/ext/south-west/beasts.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import { KEYS } from './beasts/keys.js';
import ironFar from './beasts/bank-bridge.far.js';
import goldFar from './beasts/bank-bridge-gold.far.js';

/**
 * The pedestal tops of the bridges layer: planar metres, world y of the top, azimuth (degrees clockwise from
 * north) of the bridge axis pointing away from the middle of the bridge.
 */
export const PEDESTALS = Object.freeze([
  { e: 503.153, n: -752.206, y: 1.654, away: -41.99 },
  { e: 518.677, n: -769.454, y: 1.768, away: 138.01 },
  { e: 501.286, n: -753.731, y: 1.654, away: -41.26 },
  { e: 516.627, n: -771.22, y: 1.768, away: 138.74 },
]);
/** Pedestal size of the bridges layer (src/world/embankments/rules.js `PEDESTALS[POST.PED_GRIFFIN]`). */
const PED = { top: 1.5, along: 1.7, across: 1.2 };
/** Roadway y of the bridges layer half-way between the pedestals (the plank deck is humped). */
const DECK_MID = 0.955;
/** Griffin height to the crown of the head (the tips of the wings and the lamp reach 2.5 to 2.6 m), and its shift on
 * the pedestal that centres its footprint. */
const H = 1.85, SHIFT = 0.05;
/** The granite slab under a griffin: the beast is 2 m long, longer than the pedestal of the bridges layer. */
const SLAB = { w: 1.3, d: 2.1, h: 0.09 };
/** Planar (e, n) of the OSM `artwork=sculpture` nodes «Крылатый лев»: the props layer would draw a statue on each. */
const OSM_STATUES = [[504.38, -753.41], [502.41, -755.02], [517.41, -771.73], [519.25, -770.19]];

const C = centreOf(PEDESTALS);

export const meta = {
  id: 'bank-bridge',
  name: 'Банковский мост',
  replaces: [],
  at: { e: C.e, n: C.n },
  facing: 90,
  ground: 'road',
  radius: 17,
  height: 4.5,
  nearTo: 95, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 480,
  clear: [
    ...PEDESTALS.map((p) => ({ x: p.n - C.n, z: p.e - C.e, r: 1.1, props: true })),
    ...OSM_STATUES.map(([e, n]) => ({ x: n - C.n, z: e - C.e, r: 0.9, props: ['artwork'] })),
  ],
  flood: { color: '#FFE4C0', strength: 0.8, axes: true },
  // the globes over the heads: small lamps, but the only ones at the bridge (landmark/pools.js)
  lamps: PEDESTALS.map((p) => {
    const [x, y, z] = inFrame(frameOf(p, C), 0, SLAB.h + KEYS['bank-bridge'].globe[1], SHIFT + KEYS['bank-bridge'].globe[2]);
    return { x, y, z, I: 75, R: 22 };
  }),
  studio: { detail: [-8.7, 2.8, 9.6, 5.5, 30, 8] },
};

function materials(k) {
  // the weights of the night light: no floodlight stands here, the globes and the street lamps spill on the beasts. The
  // slab matches the dark pedestal under it, the gold keeps its feathers (at its own 1.6 it burned out to flat yellow)
  return {
    // matte like the monument bronzes (the `bronze` kind made them shine like glazed pottery)
    iron: k.mat(k.KIND.patina, '#41463F'),
    chain: k.mat(k.KIND.iron, '#3A3E3C', { flood: 0.25 }),
    gold: { ...k.M.gold, aux: 95 },
    glass: k.M.lamp,
    granite: k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 40, flood: 0.15 }),
  };
}

/**
 * The lamp over the head: a gilded crook rises from the crown between the ears, curls forward and carries a
 * globe of milk glass under a gilded coronet. `c` = the crown of the head in the griffin's frame.
 */
function lamp(g, M, c) {
  if (g.far) return;
  const [, y0, z0] = c;
  const R = 0.175; // the globe [E: about the width of the head]
  const gy = y0 + 0.33, gz = z0 + 0.24;
  g.mat(M.gold);
  // the crook: a leaf at the root, a rod that thins towards the coronet
  const path = [[0, y0 - 0.07, z0 - 0.1], [0, y0 + 0.16, z0 - 0.24], [0, y0 + 0.42, z0 - 0.25], [0, y0 + 0.62, z0 - 0.13], [0, y0 + 0.67, z0 + 0.04], [0, y0 + 0.62, z0 + 0.17], [0, gy + R + 0.03, gz]];
  g.tube({ path, radii: [0.07, 0.058, 0.046, 0.038, 0.032, 0.03, 0.034], segments: g.seg(8, 4) });
  if (g.near) {
    g.push().at(0, y0 - 0.04, z0 - 0.1);
    g.ball({ rx: 0.1, ry: 0.055, rz: 0.12, segments: 8, rings: 4 });
    g.pop();
  }
  // the coronet on the globe: a flared band with a row of beads
  g.lathe({ profile: [[R * 0.62, gy + R * 0.76], [R * 0.86, gy + R * 0.86], [R * 0.9, gy + R * 1.0], [R * 0.72, gy + R * 1.02], [R * 0.3, gy + R * 1.16], [0, gy + R * 1.2]], z: gz, segments: g.seg(14, 6) });
  if (g.near) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.ball({ r: 0.022, x: Math.sin(a) * R * 0.88, y: gy + R * 1.04, z: gz + Math.cos(a) * R * 0.88, segments: 5, rings: 3 });
    }
  }
  g.mat(M.glass);
  g.ball({ r: R, x: 0, y: gy, z: gz, segments: g.seg(16, 8), rings: g.seg(10, 5) });
}

export const sculpts = (q) => sculptFiles(['bank-bridge', 'bank-bridge-gold'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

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
    g.mat(M.iron);
    const side = Math.sign(f.x * Math.cos((f.ry * Math.PI) / 180) - f.z * Math.sin((f.ry * Math.PI) / 180)) || 1;
    g.push().at(0, SLAB.h, SHIFT);
    // at night the gilded wings are the brightest; the dark body stays dark
    g.flood(0.55);
    const from = g.nv;
    let key = KEYS['bank-bridge'];
    if (drawSculpt(g, env, 'bank-bridge', { far: ironFar, height: H })) {
      g.mat(M.gold);
      drawSculpt(g, env, 'bank-bridge-gold', { far: goldFar, height: H });
      const [x, y, z] = key.globe;
      g.mat(M.glass);
      g.ball({ r: key.globeR, x, y, z, segments: g.seg(22, 10, 5), rings: g.seg(14, 7, 4) });
    } else {
      key = seatedLion(g, { h: H, tail: side, wingMat: M.gold, detail: 'medium', open: 14 });
      g.flood(1);
      lamp(g, M, key.crown);
    }
    ownLight(g, from);
    g.pop();
    g.pop();
    mouth = [0, key.mouth[1] + SLAB.h, key.mouth[2] + SHIFT - 0.03];
  }
  // the chains: out of the mouths, down to the deck beams outside the railing (the railing runs 0.3 m outside
  // the pedestal centres, see buildBridges)
  if (!g.far) {
    g.mat(M.chain);
    for (const s of sidesOf(PEDESTALS)) {
      const road = humpDeck(frames[s.a], frames[s.b], PED.top, DECK_MID), deck = (t) => road(t) - 0.12;
      const paths = sideChains({ fa: frames[s.a], fb: frames[s.b], mouth, out: s.out, step: PED.across / 2 - 0.3 + 0.12, deck, reach: 0.3, sag: 0.16 });
      for (const p of paths) rods(g, p, { link: 1.1, r: 0.03 });
    }
  }
  return g;
}

export function collision(c) {
  for (const p of PEDESTALS) {
    const f = frameOf(p, C);
    // the griffin on the top of the pedestal (the pedestal itself is the bridges layer's)
    c.box({ x: f.x, z: f.z, w: 1.0, d: 1.5, deg: f.ry, y0: f.y, y1: f.y + 2.2 });
  }
}
