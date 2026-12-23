/**
 * The lions of the Lobanov-Rostovsky house, «дом со львами» (Admiralteysky Prospect 12, A. Montferrand, 1817–1820;
 * the lions by Paolo Triscorni, white Carrara marble, about 1810): the pair Pushkin's Evgeny sat on in «The
 * Bronze Horseman». Two watch lions after the Medici lions stand on tall granite pedestals either side of the
 * middle arch of the portico: the bodies square to the front and facing the street, a forepaw on a ball, the
 * heads lowered and turned towards each other.
 *
 * Read off a photograph (Commons, the pair seen along the front): the pedestal of red granite comes over a
 * man's head (about 2 m), a marble slab on it; the lion is about as long as the pedestal is high and stands a
 * little lower than it is long; the ball lies under the inner forepaw; a rough marble prop stands under the
 * breast (the stone could not carry the body on three legs). Sizes [E]: pedestal 1.15 × 2.8 × 1.9 m, lion 2.4 m
 * long and 1.6 m to the crown of the head.
 *
 * Real data: the two OSM `artwork` nodes «Лев» (planar -461.71, -409.17 and -466.31, -412.76: 5.83 m apart),
 * 1.6 m in front of the 23.9 m edge of the portico of building -3077276, which runs at azimuth 232.4°. The house
 * itself is the generic classicist building of the tile layer: this model only adds the pair.
 *
 * Local frame: origin = midway between the two nodes at pavement level, +z = out of the portico into the street
 * (azimuth 322.4), +x = along the front to the south-west.
 *
 * The lion, with the stump that carries it, is carved offline after the photographs (scripts/beasts/recipes.js,
 * `lobanov-lion`; landmark/sculpt.js) as the north-eastern one; its twin is the mirror image. Without the baked file
 * the kit's lion stands in.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import lionFar from './beasts/lobanov-lion.far.js';

/** Planar (e, n) of the two OSM nodes, north-east then south-west. */
const NODES = [[-461.71, -409.17], [-466.31, -412.76]];
const MID = { e: (NODES[0][0] + NODES[1][0]) / 2, n: (NODES[0][1] + NODES[1][1]) / 2 };
/** Half the distance between the lions. */
const HALF = Math.hypot(NODES[1][0] - NODES[0][0], NODES[1][1] - NODES[0][1]) / 2;
/** The pedestal: `w` along the front, `d` out of the portico; `back` = how far behind the node it starts. */
const PED = { w: 1.15, d: 2.8, h: 1.9, base: 0.32, back: 1.6 };
const SLAB = 0.12;
/** The lion: height to the crown of the head as the kit counts it (the mane stands a little higher). */
const LION = 1.6;
const TOP = PED.h + SLAB;
/** Middle of a pedestal along z. */
const PZ = PED.d / 2 - PED.back;

export const meta = {
  id: 'lobanov-lions',
  name: 'Львы дома Лобанова-Ростовского',
  replaces: [],
  at: MID,
  facing: 322.4,
  ground: 'curb',
  radius: 8,
  height: TOP + LION + 0.2,
  nearTo: 70, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 330,
  clear: [-1, 1].map((s) => ({ x: s * HALF, z: PZ, r: 2.2, props: true })),
  flood: { color: '#FFF1DC', strength: 0.6, axes: true },
  studio: { detail: [HALF, 2.9, 0.2, 5.5, 150, 2] },
};

export const sculpts = (q) => sculptFiles('lobanov-lion', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  // dark polished red-brown granite (the photograph; the kit's `graniteRed` read as a box of red paint in the
  // shade of the house). It takes less of the floodlight than the marble (a material carries its own weight)
  const granite = k.mat(k.KIND.polished, '#7E5A54', { flood: 0.4 });
  const marble = k.M.statueMarble;
  for (const s of [-1, 1]) {
    g.push().at(s * HALF, 0, PZ);
    g.mat(granite);
    // base course, die, a thin cap
    g.box({ w: PED.w + 0.16, d: PED.d + 0.16, h: PED.base, open: 'b' });
    g.box({ w: PED.w, d: PED.d, h: PED.h - PED.base - 0.1, y: PED.base, open: 'b' });
    // the cap overhangs: its underside is seen from the pavement
    g.box({ w: PED.w + 0.08, d: PED.d + 0.08, h: 0.1, y: PED.h - 0.1 });
    const from = g.nv;
    g.mat(marble);
    // the slab is cut in one piece with the lion: its corners are rounded off (the photograph)
    const sw = (PED.w - 0.14) / 2, sd = (PED.d - 0.16) / 2, plan = [];
    for (const [cx, cz, a0] of [[1, 1, 0], [1, -1, 90], [-1, -1, 180], [-1, 1, 270]]) {
      for (let i = 0, n = g.seg(5, 2, 1); i <= n; i++) {
        const a = ((a0 + (90 * i) / n) * Math.PI) / 180;
        plan.push([cx * (sw - 0.32) + 0.32 * Math.sin(a), cz * (sd - 0.32) + 0.32 * Math.cos(a)]);
      }
    }
    g.prism({ pts: plan, y0: PED.h, y1: TOP, bottom: false });
    g.at(0, TOP, -0.12);
    g.push().scale(-s, 1, 1);
    const carved = drawSculpt(g, env, 'lobanov-lion', { far: lionFar, height: LION });
    g.pop();
    if (!carved) lion(g, -s, s);
    ownLight(g, from);
    g.pop();
  }
  return g;
}

/**
 * The stand-in: a watch lion of the kit standing on y = 0 and facing +z: the forepaw on the side `inner` (±1 along x) on a ball, the head
 * lowered and turned to the same side.
 */
function lion(g, inner, seed) {
  const L = g.lion({
    total: LION, pose: 'stand', ball: inner, turn: inner * 34, bow: 14, open: 8, mane: true, volume: 1.12,
    girth: 1.24, brawn: 1.38, headSize: 1.12, tail: -inner, detail: 'medium', seed: seed > 0 ? 21 : 22,
  });
  if (g.far) return;
  // the prop under the breast: a rough stump of the same block
  const u = L.u;
  g.lathe({
    profile: [[0.085 * u, 0], [0.075 * u, 0.06 * u], [0.068 * u, 0.3 * u], [0.074 * u, 0.5 * u], [0.06 * u, 0.56 * u]],
    segments: g.seg(10, 6), x: 0, z: 0.36 * u, lobes: 7, lobeDepth: 0.06,
  });
}

/** The pedestals stop the walker. */
export function collision(c) {
  for (const s of [-1, 1]) c.box({ x: s * HALF, z: PZ, w: PED.w + 0.16, d: PED.d + 0.16, y0: 0, y1: TOP + 1.0 });
}
