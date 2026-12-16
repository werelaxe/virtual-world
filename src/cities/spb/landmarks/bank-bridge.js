/**
 * Банковский мост: the four griffins (winged lions) of the chain footbridge over the Griboedov Canal, 1826,
 * W. von Traitteur, sculptor P. Sokolov. Dossier: docs/style/landmarks.md §4.5, docs/style/street.md §8.3.
 *
 * The bridge itself (plank deck, the fan-and-palmette railing, the granite pedestals `POST.PED_GRIFFIN`, 1.7 ×
 * 1.2 m, 1.5 m high) is the bridges layer's; this model puts the griffins on those pedestals and adds what the
 * layer has no part for: the chains out of the griffins' mouths down to the deck beams, and the lamps over their
 * heads. It replaces no OSM building.
 *
 * Pedestals: the anchors `ctx.world.bridges.anchors('griffin')` as `buildBridges` computes them from the bake
 * (tests/south-west-bridges.test.js fails if they move). They stand ≈ 1.7 m behind the four OSM sculpture nodes
 * «Крылатый лев», towards the banks.
 *
 * Look: the griffins sit on their haunches facing across the water at the other pair, so that the chains leave
 * their mouths towards the middle of the bridge [K]. Bodies cast iron, dark bronze-green `#3A4238` [E]; wings of
 * gilded copper `#D4AF37`, raised high. Height ≈ 2.6 m to the wing tips (bridge authority 2.4 m, Wikipedia 2.85 m).
 * Over each head a truncated sphere of milk glass with a bronze cap on a curved rod (street.md). The chains in
 * life are decorative: they reach the deck beam about a third of the way across.
 *
 * Local frame: origin = the middle of the four pedestals on the roadway level (ground 'road', so local y = world
 * y), facing 90: +z = east, +x = north.
 */
import { centreOf, frameOf, sidesOf, sideChains, chain, studioPedestal } from '../../../world/landmark/ext/south-west/chain-bridge.js';
import { seatedLion } from '../../../world/landmark/ext/south-west/beasts.js';

/**
 * The pedestal tops of the bridges layer: planar metres, world y of the top, azimuth (degrees clockwise from
 * north) of the bridge axis pointing away from the middle of the bridge.
 */
export const PEDESTALS = Object.freeze([
  { e: 503.153, n: -752.206, y: 1.654, away: -41.99 },
  { e: 520.323, n: -771.283, y: 1.654, away: 138.01 },
  { e: 501.286, n: -753.731, y: 1.654, away: -41.26 },
  { e: 518.254, n: -773.074, y: 1.654, away: 138.74 },
]);
/** Pedestal size of the bridges layer (src/world/embankments/rules.js `PEDESTALS[POST.PED_GRIFFIN]`). */
const PED = { top: 1.5, along: 1.7, across: 1.2 };
/** Deck of the bridges layer: roadway y at the pedestals and at mid-span (the plank deck is humped). */
const DECK = { end: 0.154, mid: 0.97 };
/** Griffin height to the crown of the head (`ext/south-west/beasts.js` `seatedLion` with wings: the tips reach
 * ≈ 1.48 H, 2.7 m), and its shift forward on the pedestal that centres its footprint. */
const H = 1.85, SHIFT = 0.09 * H;
/** Mouth (start of the chains) and crown of the head (foot of the lamp bracket) in the griffin's frame. */
const MOUTH = [0, 0.8 * H, 0.37 * H + SHIFT], CROWN = [0, 0.96 * H, 0.2 * H + SHIFT];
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
  clear: [
    ...PEDESTALS.map((p) => ({ x: p.n - C.n, z: p.e - C.e, r: 1.1, props: true })),
    ...OSM_STATUES.map(([e, n]) => ({ x: n - C.n, z: e - C.e, r: 0.9, props: ['artwork'] })),
  ],
  flood: { color: '#FFE4C0', strength: 0.8 },
  studio: { detail: [-8.7, 2.8, 9.6, 5.5, 30, 8] },
};

function materials(k) {
  return {
    iron: k.mat(k.KIND.bronze, '#3A4238'),
    rod: k.M.iron,
    chain: k.mat(k.KIND.iron, '#26292A'),
    gold: k.M.gold,
    glass: k.M.lamp,
    cap: k.M.bronze,
    granite: k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 40 }),
  };
}

/** Lamp over the head: a curved rod from the crown of the head, a milk-glass globe with a bronze cap. */
function lamp(g, M) {
  if (g.far) return;
  const y0 = CROWN[1] - 0.04, z0 = CROWN[2] - 0.05;
  g.mat(M.rod);
  g.tube({ path: [[0, y0, z0], [0, y0 + 0.28, z0 - 0.04], [0, y0 + 0.5, z0 + 0.04], [0, y0 + 0.6, z0 + 0.16]], r: 0.022, segments: g.seg(5, 3) });
  const gy = y0 + 0.74, gz = z0 + 0.16;
  g.mat(M.cap);
  g.lathe({ profile: [[0.07, gy - 0.16], [0.09, gy - 0.13], [0.04, gy - 0.12]], z: gz, segments: g.seg(10, 6) });
  g.mat(M.glass);
  // a sphere cut flat at the bottom
  g.lathe({ profile: [[0.09, gy - 0.12], [0.14, gy - 0.07], [0.16, gy], [0.14, gy + 0.08], [0.09, gy + 0.13]], z: gz, segments: g.seg(12, 6) });
  g.mat(M.cap);
  g.lathe({ profile: [[0.1, gy + 0.12], [0.07, gy + 0.18], [0.02, gy + 0.22], [0.012, gy + 0.3], [0, gy + 0.3]], z: gz, segments: g.seg(10, 6) });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const frames = PEDESTALS.map((p) => frameOf(p, C));
  for (const f of frames) {
    g.push().at(f.x, f.y, f.z).rotY(f.ry);
    if (env.studio) g.with(() => studioPedestal(g, M.granite, PED));
    g.mat(M.iron);
    const side = Math.sign(f.x * Math.cos((f.ry * Math.PI) / 180) - f.z * Math.sin((f.ry * Math.PI) / 180)) || 1;
    g.push().at(0, 0, SHIFT);
    // the wings are gilded copper: an aimed spot at night (life.md §10.2 keeps them the brightest thing here)
    g.flood(1.3);
    seatedLion(g, { h: H, tail: side, wingMat: M.gold });
    g.flood(1);
    g.pop();
    lamp(g, M);
    g.pop();
  }
  // the chains: out of the mouths, down to the deck beams outside the railing (the railing runs 0.3 m outside
  // the pedestal centres, see buildBridges)
  if (!g.far) {
    g.mat(M.chain);
    const deck = (t) => DECK.end + (DECK.mid - DECK.end) * 4 * t * (1 - t) - 0.12;
    for (const s of sidesOf(PEDESTALS)) {
      const paths = sideChains({ fa: frames[s.a], fb: frames[s.b], mouth: MOUTH, out: s.out, step: PED.across / 2 - 0.3 + 0.12, deck, reach: 0.3, sag: 0.25 });
      for (const p of paths) chain(g, p, { link: 0.26, wire: 0.018 });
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
