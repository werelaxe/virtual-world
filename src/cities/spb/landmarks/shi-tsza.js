/**
 * Ши-цза: the pair of Manchurian guardian lions on Petrovskaya Embankment (docs/style/landmarks.md §4.5). Grey
 * granite, brought from Girin (Jilin) in Manchuria and set up in 1907; ≈ 4.5 m with the pedestals [K]. They flank the
 * wide granite stair down to the Neva in front of Peter's cabin and look at the river.
 *
 * The beasts are carved offline (scripts/beasts/shi-tsza.js after photographs of both sides, landmark/sculpt.js): an
 * upright, narrow, hunched body 1.35 times as high as its slab is long, the forelegs like columns, the head a third of
 * the height; ears like flat leaves laid over the skull, the mouth a smooth dark cave with one tongue and no teeth, three
 * rows of flat whorls for a mane, a collar with a bell and two purses, scales, a notched rim and flames in low relief, the
 * flame of the tail against the back, running down over the edge of the slab. The male rests his right forepaw on a ball
 * with a ribbon, the female her left on a cub. Without the baked files the squat lion of the beast kit stands in.
 *
 * The pedestal, from the pavement up (photographs; heights and plan measured on them against the lion [E]): two blocks
 * of grey granite with bevelled tops, the upper one with the inscription on the side towards the stair, a step of
 * red granite with a sloping top, and the Chinese plinth that came with the lions: leaves of lotus, a waist with
 * sunk panels and the characters 大清光緒三十 in them (right to left; read on one long side, given to both [E]), leaves again, a rope edge, a slab with vines (`kit/beast/plinth.js` `xumizuo`).
 *
 * Real data: the two OSM `artwork` nodes «Ши-Цза» (planar 861.72, 1504.43 and 880.86, 1513.23: 21.1 m apart)
 * and the embankment's retaining wall, which runs at azimuth 65.5° with the river to the south-south-east.
 * Which lion holds the ball is not verified: by the Chinese rule (the male on the left of the pair as it looks
 * out, the ball under his right paw) the male is the east one [E]; a photograph of the male shows the inscription and
 * the steps on his right, which fits.
 *
 * Local frame: origin = midway between the two lions at pavement level, +z = towards the river (azimuth 155.3),
 * +x = along the embankment to the east-north-east (azimuth 65.3).
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ownLight } from '../../../world/landmark/kit/beast/light.js';
import { xumizuo } from '../../../world/landmark/kit/beast/plinth.js';
import maleFar from './beasts/shi-tsza-male.far.js';
import femaleFar from './beasts/shi-tsza-female.far.js';

/** Planar (e, n) of the two OSM nodes, west then east. */
const NODES = [[861.72, 1504.43], [880.86, 1513.23]];
const MID = { e: (NODES[0][0] + NODES[1][0]) / 2, n: (NODES[0][1] + NODES[1][1]) / 2 };
/** Half the distance between the lions. */
const HALF = Math.hypot(NODES[1][0] - NODES[0][0], NODES[1][1] - NODES[0][1]) / 2;
/** The blocks of the pedestal from the pavement up: plan (x along the embankment), height, and the bevel at the top
 * `[in, high]`. */
const BLOCKS = [
  { w: 2.35, d: 2.95, h: 0.72, bevel: [0.1, 0.1] },
  { w: 2.05, d: 2.65, h: 0.98, bevel: [0.22, 0.12] },
  { w: 1.58, d: 2.15, h: 0.42, bevel: [0.33, 0.12] },
];
const B_TOP = BLOCKS.reduce((s, b) => s + b.h, 0);
/** The Chinese plinth: the slab under the lion and what stands under the slab. */
const P = { w: 0.735, d: 1.16, slab: 0.25, h: 0.6, signs: ['十三', '緒光', '清大'] };
const P_TOP = B_TOP + P.h + P.slab;
/** Height of a lion to the top of its head (with P_TOP = 2.97: 4.58 m in all). */
const H = 1.61;
const INSCRIPTION = 'ШИ-ЦЗА\nИЗЪ ГОРОДА ГИРИНА ВЪ МАНЧ-\nЖУРIИ ПЕРЕВЕЗЕНА ВЪ САНКТЪ-\nПЕТЕРБУРГЪ ВЪ 1907 ГОДУ.';
const GIFT = 'ДАРЪ ГЕНЕРАЛА ОТЪ ИНФАНТЕРIИ\nНИКОЛАЯ ИВАНОВИЧА ГРОДЕКОВА';

export const meta = {
  id: 'shi-tsza',
  name: 'Ши-цза',
  replaces: [],
  at: MID,
  facing: 155.3,
  ground: 'curb',
  radius: 14,
  height: P_TOP + H,
  nearTo: 80, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 340,
  clear: [-1, 1].map((s) => ({ x: s * HALF, z: 0, r: 2.2, props: true })),
  flood: { color: '#FFE8CC', strength: 0.7, axes: true },
  studio: { detail: [HALF, 3.4, 0, 6, 200, 6] },
};

export const sculpts = (q) => sculptFiles(['shi-tsza-male', 'shi-tsza-female'], q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const M = {
    // floodlight weights live in the materials (`g.mat` sets the weight): pale granite under an even wash went
    // flat and white at night
    block: k.mat(K.polished, '#9A938A', { flood: 0.4 }),
    red: k.mat(K.polished, '#8A5E55', { flood: 0.4 }),
    stone: k.mat(K.stone, '#A8A294', { flood: 0.55 }),
    // (param 1: a carved stone, modelled by the lamps at night like marble)
    beast: k.mat(K.stone, '#A8A294', { param: 1, flood: 0.8 }),
    cut: k.mat(K.flat, '#5A524A', { flood: 0.4 }),
  };
  for (const s of [-1, 1]) {
    g.push().at(s * HALF, 0, 0);
    let y = 0;
    BLOCKS.forEach((b, i) => {
      g.mat(i === 2 ? M.red : M.block);
      g.box({ w: b.w, d: b.d, h: b.h - b.bevel[1], y, open: 'bt' });
      frustum(g, b.w, b.d, b.w - 2 * b.bevel[0], b.d - 2 * b.bevel[0], y + b.h - b.bevel[1], b.bevel[1]);
      y += b.h;
    });
    if (!g.far) {
      // the inscription cut into the upper block, on the side towards the stair
      const b = BLOCKS[1], y0 = BLOCKS[0].h;
      g.push().rotY(-s * 90);
      const z = b.w / 2 - 0.006;
      g.text({ text: INSCRIPTION, y: y0 + 0.685, z, h: 0.082, w: 2.3, mat: M.cut, font: 'serif' });
      if (g.near) g.mat(M.cut).box({ w: 0.5, h: 0.006, d: 0.004, y: y0 + 0.265, z: z + 0.006, open: 'k' });
      g.text({ text: GIFT, y: y0 + 0.185, z, h: 0.048, w: 1.6, mat: M.cut, font: 'serif' });
      g.pop();
    }
    g.push().at(0, B_TOP, 0).mat(M.stone);
    xumizuo(g, P);
    g.pop();
    g.at(0, P_TOP, 0).mat(M.beast);
    const male = s > 0, from = g.nv;
    if (!drawSculpt(g, env, male ? 'shi-tsza-male' : 'shi-tsza-female', { far: male ? maleFar : femaleFar, height: H })) kitLion(g, { inner: -s, male });
    ownLight(g, from);
    g.pop();
  }
  return g;
}

/** A four-sided frustum from w0 × d0 at y to w1 × d1 at y + h, with its top. */
function frustum(g, w0, d0, w1, d1, y, h) {
  const a = [[-w0 / 2, -d0 / 2], [w0 / 2, -d0 / 2], [w0 / 2, d0 / 2], [-w0 / 2, d0 / 2]];
  const b = [[-w1 / 2, -d1 / 2], [w1 / 2, -d1 / 2], [w1 / 2, d1 / 2], [-w1 / 2, d1 / 2]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // counter-clockwise seen from outside
    g.quad([a[j][0], y, a[j][1]], [a[i][0], y, a[i][1]], [b[i][0], y + h, b[i][1]], [b[j][0], y + h, b[j][1]]);
  }
  g.quad([b[3][0], y + h, b[3][1]], [b[2][0], y + h, b[2][1]], [b[1][0], y + h, b[1][1]], [b[0][0], y + h, b[0][1]]);
}

/**
 * The lion of the beast kit, when the carved one cannot be had: sitting upright, facing +z, its feet on y = 0, `H`
 * high. `inner` = the side (±1) of the paw on the ball or the cub.
 */
function kitLion(g, o) {
  // the kit's crown is that of a plain head: the big head and its curls stand 0.195 of the height above it
  g.lion({
    total: H / 1.195, pose: 'sit', mane: 'curls', curl: 0.066, volume: 0.75, face: 'archaic', headSize: 1.42, girth: 1.42, brawn: 1.6,
    lean: 0, bow: -16, open: 26, ball: o.inner, orb: true, tail: true, detail: 'medium', seed: o.male ? 5 : 9,
  });
}

export function collision(c) {
  for (const s of [-1, 1]) {
    let y = 0;
    for (const b of BLOCKS) {
      c.box({ x: s * HALF, z: 0, w: b.w, d: b.d, y0: y, y1: y + b.h });
      y += b.h;
    }
    c.box({ x: s * HALF, z: 0, w: P.w + 0.1, d: P.d + 0.1, y0: B_TOP, y1: P_TOP + 1.4 });
  }
}
