/**
 * Египетский мост: the four cast-iron sphinxes at the corners of the bridge over the Fontanka. Sculpture of 1826
 * by P. Sokolov from the chain bridge that fell in 1905; the bridge of today is of 1954–1955. Dossier:
 * docs/style/landmarks.md §4.5, docs/style/street.md §8.3.
 *
 * The bridges layer draws the steel span, the railing with Egyptian motifs and the core of the granite pedestals
 * (`POST.PED_SPHINX`, 3.0 × 1.3 m, 1.25 m high, with a plinth and a cornice like the other bridges'); this model puts
 * its own skin round the core, the plain block of three rough stones with open joints of the photograph, lays the
 * sphinxes on it, stands the four obelisk lamps of 1955 behind them and replaces no OSM building.
 *
 * Pedestals: the anchors `ctx.world.bridges.anchors('sphinx')` as the city computes them (`buildBridges` with the shore field)
 * (tests/south-west-bridges.test.js fails if they move). The bake knows this bridge only as a narrow deck, so its
 * pedestals stand 7 to 20 m off the four OSM sculpture nodes «Сфинкс» at the true corners; the sphinxes follow
 * the pedestals, and the generic statues of the OSM nodes are cleared.
 *
 * Look: cast iron (street.md gives black `#1C1E1F` [E−]; photographs show a dull grey-green: `#545E5A`, which the
 * patina kind turns to the measured colour, matte) with
 * gilded head-dresses. The sphinx is carved offline (scripts/beasts/sphinx.js, recipe `egyptian-bridge`; landmark/sculpt.js)
 * in two parts, the iron and the gold, and measured on a photograph from the side whose camera was fitted to the corners
 * of the iron plate: 2.55 m from the heel to the toes, 2.17 m to the tip of the crest, the back at 0.68 m, the eyes at
 * 1.37 m over the plate. A lion's body with the forelegs stretched, a round shoulder with the edge of the blade behind
 * it, the breast and the calm full face of a woman, her nose in one line with the forehead; a plain hood of the body's
 * iron that hangs close behind the face and ends in a queue on the back; an iron diadem. Gilded are its border, its buds
 * and drops, the row of shells over it that grows into the plume, and the bars of the lappets from behind the ears to the
 * breast. The front and the left side are not in the photograph [E]. All four are casts of one model.
 * Without the baked files the sphinx of the beast kit (`kit/beast/sphinx.js`, style `'empire'`) stands in. Each lies along the bridge axis with
 * its back to the span, looking at those who come to the bridge (photograph: the sphinx before its obelisk looks
 * along the street, away from the river), unlike the griffins and lions of the chain bridges, which look at the
 * middle. Length 2.8 m on the 3.0 m pedestal [E]. (The hexagonal lanterns the sphinxes of 1826 carried on their
 * heads were not put back in 1955: today they hang on the obelisks.)
 *
 * The obelisks (same photograph): a cast-iron needle of the sphinxes' colour on a granite block in the line of
 * the railing some metres behind each sphinx, gilded rosettes and bands on its faces, and near the top a crook
 * towards the roadway with a small hexagonal lantern. Sizes [E]: 6 m with the block, 7 m behind the sphinx.
 * They stand on the line between the two pedestals of a side, just inside the railing of the bridges layer.
 *
 * Local frame: origin = the middle of the four pedestals on the roadway level (ground 'road', local y = world
 * y), facing 90: +z = east, +x = north.
 */
import { centreOf, frameOf, sidesOf } from '../../../world/landmark/ext/south-west/chain-bridge.js';
import { sphinx } from '../../../world/landmark/ext/south-west/beasts.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import ironFar from './beasts/egyptian-bridge.far.js';
import goldFar from './beasts/egyptian-bridge-gold.far.js';

/** The pedestal tops of the bridges layer: planar metres, world y of the top, azimuth of the axis away from the middle. */
export const PEDESTALS = Object.freeze([
  { e: -1019.104, n: -2428.682, y: 1.401, away: 2.18 },
  { e: -1031.951, n: -2497.679, y: 1.401, away: 176.67 },
  { e: -1043.614, n: -2430.664, y: 1.401, away: -4.73 },
  { e: -1045.586, n: -2497.822, y: 1.406, away: -162.01 },
]);
/** Pedestal size of the bridges layer (src/world/embankments/rules.js `PEDESTALS[POST.PED_SPHINX]`). */
const PED = { top: 1.25, along: 3.0, across: 1.3 };
/** Sphinx length, rump to forepaws (`ext/south-west/beasts.js` `sphinx`: the tip of the crest at 0.8 l), sized to
 * fill the 3 m top of the pedestal. */
const L = 2.8;
/** The skin of a pedestal: how far it stands out over the core, how far it goes into the ground, the joints. */
const SKIN = { out: 0.025, sink: 0.06, stones: [0.96, 1.02, 1.07], joint: 0.012 };
/** The iron plate under a sphinx (its proportions from the photograph). */
const PLATE = { w: 1.1, d: 2.9, h: 0.06 };
/** Planar (e, n) of the OSM `artwork=sculpture` nodes «Сфинкс» (NE, NW, SE, SW). */
const OSM_STATUES = [[-1013.4, -2420.29], [-1056.86, -2440.58], [-1006.74, -2483.09], [-1050.77, -2503.04]];

const C = centreOf(PEDESTALS);

/** The obelisk lamp [E]: granite block, iron plinth, the needle (width at foot and top) and its point. */
const OB = { block: 1.0, blockH: 0.95, plinth: 0.3, w0: 0.62, w1: 0.34, shaft: 4.3, tip: 0.55, behind: 7.0, inset: 0.6 };
/** Height of an obelisk from the roadway level. */
const OB_H = OB.blockH + OB.plinth + OB.shaft + OB.tip;

/**
 * The four obelisks in the model frame: the foot `[x, z]`, and `ry` that turns +z towards the roadway.
 * @returns {{x: number, z: number, ry: number}[]}
 */
export function obelisks() {
  const out = [];
  for (const side of sidesOf(PEDESTALS)) {
    const A = frameOf(PEDESTALS[side.a], C), B = frameOf(PEDESTALS[side.b], C);
    const len = Math.hypot(B.x - A.x, B.z - A.z) || 1;
    const ux = (B.x - A.x) / len, uz = (B.z - A.z) / len;
    const ry = (Math.atan2(-side.out[0], -side.out[1]) * 180) / Math.PI;
    for (const [P, d] of [[A, 1], [B, -1]]) {
      out.push({ x: P.x + d * ux * OB.behind - side.out[0] * OB.inset, z: P.z + d * uz * OB.behind - side.out[1] * OB.inset, ry });
    }
  }
  return out;
}

export const meta = {
  id: 'egyptian-bridge',
  name: 'Египетский мост',
  replaces: [],
  at: { e: C.e, n: C.n },
  facing: 90,
  ground: 'road',
  radius: 48,
  height: OB_H + 0.2,
  nearTo: 130, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 620,
  clear: [
    ...PEDESTALS.map((p) => ({ x: p.n - C.n, z: p.e - C.e, r: 1.7, props: true })),
    ...obelisks().map((o) => ({ x: o.x, z: o.z, r: 0.9, props: true })),
    ...OSM_STATUES.map(([e, n]) => ({ x: n - C.n, z: e - C.e, r: 1.5, props: ['artwork'] })),
  ],
  flood: { color: '#FFE4C0', strength: 0.75, axes: true },
  studio: { detail: [35.0, 2.1, 16.0, 5, 70, 8] },
};

/**
 * An obelisk lamp standing on y = 0, +z towards the roadway: the granite block, the iron needle with its gilded
 * rosettes and bands, the crook and the hexagonal lantern.
 */
function obelisk(g, M) {
  const y1 = OB.blockH, y2 = y1 + OB.plinth, y3 = y2 + OB.shaft;
  // half width of the needle at a height above its foot
  const hw = (t) => (OB.w0 + (OB.w1 - OB.w0) * t) / 2;
  g.mat(M.granite);
  g.box({ w: OB.block, d: OB.block, h: y1 - 0.1, open: 'b' });
  if (!g.far) g.box({ w: OB.block + 0.08, d: OB.block + 0.08, h: 0.1, y: y1 - 0.1 });
  g.mat(M.iron);
  if (!g.far) g.box({ w: OB.w0 + 0.14, d: OB.w0 + 0.14, h: OB.plinth, y: y1, open: 'b' });
  // the needle: four flat faces square to the bridge (`cyl` with four sides has its flats on the axes)
  g.push().at(0, y2, 0);
  g.cyl({ r: hw(0) * Math.SQRT2, r2: hw(1) * Math.SQRT2, h: OB.shaft, sides: 4, caps: false });
  g.at(0, OB.shaft, 0);
  g.cyl({ r: hw(1) * Math.SQRT2, r2: 0, h: OB.tip, sides: 4, caps: false });
  g.pop();
  if (g.far) return;
  // the crook towards the roadway and the lantern hanging from it
  const yb = y2 + OB.shaft * 0.8, z0 = hw(0.8) - 0.02, R = 0.022;
  const lz = z0 + 0.62, ly = yb + 0.2;
  g.tube({ path: [[0, yb, z0], [0, yb + 0.2, z0 + 0.2], [0, yb + 0.4, z0 + 0.42], [0, yb + 0.4, z0 + 0.56], [0, ly + 0.03, lz]], radii: [R * 1.5, R * 1.2, R, R, R * 0.8], segments: g.seg(6, 4) });
  g.push().at(0, ly, lz);
  // roof, finial and foot of iron; six panes of glass, wider at the top
  g.cyl({ r: 0.04, r2: 0.2, h: 0.03, y: -0.03, sides: 6 });
  g.cyl({ r: 0.2, r2: 0.05, h: 0.11, y: -0.03 + 0.03 - 0.11 + 0.11, sides: 6, caps: false });
  g.pop();
  g.push().at(0, ly - 0.03, lz);
  g.cyl({ r: 0.085, r2: 0.105, h: 0.03, y: -0.4, sides: 6 });
  if (g.near) {
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * Math.PI * 2, c = Math.sin(a), sn = Math.cos(a);
      g.tube({ path: [[c * 0.1, -0.38, sn * 0.1], [c * 0.172, -0.02, sn * 0.172]], radii: [0.008, 0.008], segments: 4 });
    }
  }
  g.mat(M.glass);
  g.cyl({ r: 0.094, r2: 0.165, h: 0.35, y: -0.37, sides: 6, caps: false });
  g.pop();
  // gilding: three rosettes on each face of the upper half, each between two thin bands, and one low down
  g.mat(M.gold);
  for (const t of [0.14, 0.44, 0.58, 0.72]) {
    const w = hw(t), r = w * 0.56;
    for (let f = 0; f < 4; f++) {
      g.push().rotY(f * 90).at(0, y2 + OB.shaft * t, w - 0.006).rotX(90);
      g.cyl({ r, r2: r * 0.8, h: 0.022, sides: g.near ? 12 : 6 });
      if (g.near) g.cyl({ r: r * 0.42, r2: r * 0.2, h: 0.05, sides: 8 });
      g.pop();
    }
    if (t < 0.3) continue;
    for (const dt of [-0.052, 0.052]) {
      const wb = hw(t + dt) * 2 + 0.036;
      g.box({ w: wb, d: wb, h: 0.034, y: y2 + OB.shaft * (t + dt) - 0.017 });
    }
  }
}

/** The pedestal as the photograph shows it, its top on y = 0: three stones one behind the other, no plinth, no cornice. */
function pedestal(g, granite, dark) {
  const w = PED.across + 2 * SKIN.out, d = PED.along + 2 * SKIN.out, h = PED.top + SKIN.sink;
  g.mat(granite);
  if (!g.near) {
    g.box({ w, d, h: h + 0.004, y: -h, open: 'b' });
    return;
  }
  const sum = SKIN.stones.reduce((a, b) => a + b, 0), clear = d - SKIN.joint * (SKIN.stones.length - 1);
  let z = -d / 2;
  for (const q of SKIN.stones) {
    const l = (q / sum) * clear;
    g.push().at(0, 0, z + l / 2);
    g.box({ w, d: l, h: h + 0.004, y: -h, open: 'b' });
    g.pop();
    z += l + SKIN.joint;
  }
  // the depth of the joints
  g.mat(dark).box({ w: w - 0.016, d: d - 0.1, h: h - 0.004, y: -h, open: 'bt' });
}

export const sculpts = (q) => sculptFiles(['egyptian-bridge', 'egyptian-bridge-gold'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  // dark cast iron, matte like the monument bronzes, so that the modelling reads against the light
  // (the floodlight weights are low: at night these stand in the light of the street lamps, not in a spotlight)
  const iron = k.mat(k.KIND.patina, '#545E5A', { flood: 0.7 }), gold = { ...k.M.gold, aux: 100 };
  // (param 3: cut coarse granite, pink-grey with black flecks, as the photograph of the block shows it)
  const granite = k.mat(k.KIND.stone, '#A29490', { param: 3, flood: 0.2 }), dark = k.mat(k.KIND.stone, '#4E4644', { flood: 0.1 });
  for (const p of PEDESTALS) {
    const f = frameOf(p, C, 'out');
    g.push().at(f.x, f.y, f.z).rotY(f.ry);
    const under = g.nv;
    pedestal(g, granite, dark);
    ownLight(g, under);
    const from = g.nv;
    g.mat(iron);
    // the cast-iron lion body, the woman's face and the plain head-cloth; lappets, diadem and crest gilded
    // the flat iron plate it is cast on
    if (!g.far) g.box({ w: PLATE.w, d: PLATE.d, h: PLATE.h, open: 'b' });
    g.push().at(0, g.far ? 0 : PLATE.h, 0.04 * L - 0.03);
    if (drawSculpt(g, env, 'egyptian-bridge', { far: ironFar, height: 1.9 })) {
      g.mat(gold);
      drawSculpt(g, env, 'egyptian-bridge-gold', { far: goldFar, height: 1.9 });
    } else sphinx(g, { l: L, dress: gold, detail: 'medium', tail: Math.sign(f.x * Math.cos((f.ry * Math.PI) / 180) - f.z * Math.sin((f.ry * Math.PI) / 180)) || 1 });
    g.pop();
    g.pop();
    ownLight(g, from);
  }
  const M = { granite, iron, gold, glass: k.M.lamp };
  for (const o of obelisks()) {
    g.push().at(o.x, 0, o.z).rotY(o.ry);
    const from = g.nv;
    obelisk(g, M);
    ownLight(g, from);
    g.pop();
  }
  return g;
}

export function collision(c) {
  for (const p of PEDESTALS) {
    const f = frameOf(p, C, 'out');
    c.box({ x: f.x, z: f.z, w: 1.0, d: 2.6, deg: f.ry, y0: f.y, y1: f.y + 1.85 });
  }
  for (const o of obelisks()) c.box({ x: o.x, z: o.z, w: OB.block, d: OB.block, deg: o.ry, y0: 0, y1: OB_H });
}
