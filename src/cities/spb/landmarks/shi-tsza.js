/**
 * Ши-цза: the pair of Manchurian guardian lions on Petrovskaya Embankment (docs/style/landmarks.md §4.5). Grey
 * granite, brought from Girin in Manchuria and set up in 1907; ≈ 4.5 m with the pedestals [K]. Squat, frog-like
 * beasts sitting upright on a Chinese waisted plinth, a big square head with bulging eyes and open jaws, the
 * mane in rows of tight curls; one has a ball under the paw, the other a cub. They flank the wide granite
 * stair down to the Neva in front of Peter's cabin.
 *
 * The beasts are carved by the beast kit (`kit/beast/`: the seated big cat with the `'archaic'` face, the mane
 * `'curls'`, a heavy build and a head a third larger than a lion's), each with a bell on the chest and a bushy
 * tail standing up the back: the male with the ball under a forepaw, the female with a cub lying under hers.
 * Each stands on its carved waisted plinth, and that on the big granite block of the embankment (photographs:
 * the block comes to eye level, the plinth is about 0.6 of the lion). Sizes fitted to the 4.5 m [E]: block 1.2 m
 * and its step 0.35 m, plinth 1.15 m, lion 1.9 m.
 *
 * Real data: the two OSM `artwork` nodes «Ши-Цза» (planar 861.72, 1504.43 and 880.86, 1513.23: 21.1 m apart)
 * and the embankment's retaining wall, which runs at azimuth 65.5° with the river to the south-south-east.
 * Which lion holds the ball is not verified: by the Chinese rule (the male on the left of the pair as it looks
 * out, the ball under his right paw) the male is the east one [E].
 *
 * Local frame: origin = midway between the two lions at pavement level, +z = towards the river (azimuth 155.3),
 * +x = along the embankment to the east-north-east (azimuth 65.3).
 */

/** Planar (e, n) of the two OSM nodes, west then east. */
const NODES = [[861.72, 1504.43], [880.86, 1513.23]];
const MID = { e: (NODES[0][0] + NODES[1][0]) / 2, n: (NODES[0][1] + NODES[1][1]) / 2 };
/** Half the distance between the lions. */
const HALF = Math.hypot(NODES[1][0] - NODES[0][0], NODES[1][1] - NODES[0][1]) / 2;
/** The granite block of the embankment under each lion and the step on it (x along the embankment). */
const BASE = { w: 2.3, d: 3.0, h: 1.2, sw: 1.6, sd: 2.3, sh: 0.35 };
const B_TOP = BASE.h + BASE.sh;
/** The plinth: footing, lower moulding, waist, upper moulding, top slab (heights) and the plan of the waist. */
const P = { foot: 0.2, low: 0.18, waist: 0.42, up: 0.18, slab: 0.17, w: 1.0, d: 1.55 };
const P_TOP = B_TOP + P.foot + P.low + P.waist + P.up + P.slab;
/** Height of a lion to the top of its curls (with P_TOP = 2.7: 4.6 m in all). */
const H = 1.9;

export const meta = {
  id: 'shi-tsza',
  name: 'Ши-цза',
  replaces: [],
  at: MID,
  facing: 155.3,
  ground: 'curb',
  radius: 14,
  height: P_TOP + H,
  clear: [-1, 1].map((s) => ({ x: s * HALF, z: 0, r: 2.2, props: true })),
  flood: { color: '#FFE8CC', strength: 0.7 },
  studio: { detail: [HALF, 3.4, 0, 6, 200, 6] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const M = {
    // floodlight weights live in the materials (`g.mat` sets the weight): pale granite under an even wash went
    // flat and white at night
    block: k.mat(K.polished, '#9C8983', { flood: 0.4 }),
    stone: k.mat(K.stone, '#8F8D88', { pattern: k.PATTERN.ashlar, param: 40, flood: 0.5 }),
    beast: k.mat(K.stone, '#A19F99', { flood: 0.6 }),
  };
  for (const s of [-1, 1]) {
    g.push().at(s * HALF, 0, 0);
    // the block of the embankment and its step
    g.mat(M.block);
    g.box({ w: BASE.w + 0.2, d: BASE.d + 0.2, h: 0.3, open: 'b' });
    g.box({ w: BASE.w, d: BASE.d, h: BASE.h - 0.3, y: 0.3, open: 'b' });
    g.box({ w: BASE.sw, d: BASE.sd, h: BASE.sh, y: BASE.h, open: 'b' });
    g.push().at(0, B_TOP, 0).mat(M.stone);
    plinth(g);
    g.pop();
    g.at(0, P_TOP, 0).mat(M.beast);
    // the inner front paw rests on the ball (east, male) or on the cub (west, female)
    shiTsza(g, { inner: -s, male: s > 0 });
    g.pop();
  }
  return g;
}

/** The waisted plinth (a xumizuo): footing, mouldings out, a panelled waist, mouldings back, the top slab. */
function plinth(g) {
  const h = P.foot + P.low + P.waist + P.up + P.slab;
  if (g.far) {
    g.box({ w: P.w + 0.3, d: P.d + 0.3, h, open: 'b' });
    return;
  }
  g.box({ w: P.w + 0.36, d: P.d + 0.36, h: P.foot, y: 0, open: 'b' });
  let y = P.foot;
  frustum(g, P.w + 0.26, P.d + 0.26, P.w, P.d, y, P.low);
  y += P.low;
  g.box({ w: P.w, d: P.d, h: P.waist, y, open: 'bt' });
  if (g.near) {
    // sunk panels on the waist: a raised frame on each face, small posts between
    for (const [w, d, ry] of [[P.w, P.d, 0], [P.d, P.w, 90], [P.w, P.d, 180], [P.d, P.w, 270]]) {
      g.push().rotY(ry);
      const fw = w * 0.84, fh = P.waist * 0.7, fy = y + P.waist * 0.15, z = d / 2;
      g.box({ w: fw, h: 0.04, d: 0.04, y: fy, z: z + 0.015, open: 'k' });
      g.box({ w: fw, h: 0.04, d: 0.04, y: fy + fh - 0.04, z: z + 0.015, open: 'k' });
      const posts = w > 1.2 ? 4 : 3;
      for (let i = 0; i <= posts; i++) g.box({ w: 0.05, h: fh, d: 0.04, x: -fw / 2 + 0.025 + ((fw - 0.05) * i) / posts, y: fy, z: z + 0.015, open: 'k' });
      g.pop();
    }
  }
  y += P.waist;
  frustum(g, P.w, P.d, P.w + 0.26, P.d + 0.26, y, P.up);
  y += P.up;
  // the top slab, a carved band round it
  g.box({ w: P.w + 0.3, d: P.d + 0.3, h: P.slab, y, open: 'b' });
  if (g.near) g.box({ w: P.w + 0.34, d: P.d + 0.34, h: 0.05, y: y + 0.06, open: 'bt' });
}

/** A four-sided frustum from w0 × d0 at y to w1 × d1 at y + h, sides only. */
function frustum(g, w0, d0, w1, d1, y, h) {
  const a = [[-w0 / 2, -d0 / 2], [w0 / 2, -d0 / 2], [w0 / 2, d0 / 2], [-w0 / 2, d0 / 2]];
  const b = [[-w1 / 2, -d1 / 2], [w1 / 2, -d1 / 2], [w1 / 2, d1 / 2], [-w1 / 2, d1 / 2]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // counter-clockwise seen from outside
    g.quad([a[j][0], y, a[j][1]], [a[i][0], y, a[i][1]], [b[i][0], y + h, b[i][1]], [b[j][0], y + h, b[j][1]]);
  }
}

/**
 * One guardian lion sitting upright, facing +z, its feet on y = 0, `H` high. `inner` = the side (±1) of the paw
 * on the ball or the cub.
 */
function shiTsza(g, o) {
  const xi = o.inner;
  // the kit's crown is that of a plain head: the big head and its curls stand 0.195 of the height above it.
  // Small curls in close rows, the head thrown up and roaring
  const L = g.lion({
    total: H / 1.195, pose: 'sit', mane: 'curls', curl: 0.066, volume: 0.75, face: 'archaic', headSize: 1.42, girth: 1.42, brawn: 1.6,
    lean: 0, bow: -16, open: 26, ball: xi, orb: o.male, tail: false, detail: 'high', seed: o.male ? 5 : 9,
  });
  if (g.far) return;
  const u = L.u;
  // the bell on the chest
  const c = L.chest;
  g.ball({ r: 0.05 * u, x: c[0], y: c[1] - 0.02 * u, z: c[2] + 0.045 * u, segments: g.seg(10, 6), rings: g.seg(6, 4) });
  if (g.near) g.box({ w: 0.012 * u, h: 0.03 * u, d: 0.06 * u, x: c[0], y: c[1] - 0.085 * u, z: c[2] + 0.06 * u });
  // the bushy tail: a bud of locks standing up the back
  g.push().at(0, 0.2 * u, -0.6 * u).rotX(-18);
  g.lathe({
    profile: [[0.03, 0], [0.15, 0.08], [0.2, 0.22], [0.17, 0.4], [0.09, 0.54], [0.03, 0.62], [0, 0.64]].map(([r, y]) => [r * u, y * u]),
    segments: g.seg(18, 9), lobes: 6, lobeDepth: 0.22, twist: 40,
  });
  g.pop();
  if (!o.male && L.ball) {
    // the cub lies across before the mother's forelegs, its head under her paw
    const b = L.ball;
    const uc = (b.c[1] + b.r) / 1.02;
    const a = (xi * 62 * Math.PI) / 180;
    g.push().at(b.c[0] - Math.sin(a) * 0.73 * uc, 0, b.c[2] - Math.cos(a) * 0.73 * uc + 0.1 * u).rotY(xi * 62);
    g.lion({ h: uc, pose: 'lie', mane: false, face: 'archaic', headSize: 1.4, girth: 1.3, brawn: 1.3, lean: 0, detail: g.near ? 'medium' : 'low', seed: 3 });
    g.pop();
  }
}

export function collision(c) {
  for (const s of [-1, 1]) {
    c.box({ x: s * HALF, z: 0, w: BASE.w + 0.2, d: BASE.d + 0.2, y0: 0, y1: BASE.h });
    c.box({ x: s * HALF, z: 0, w: BASE.sw, d: BASE.sd, y0: BASE.h, y1: P_TOP + 1.6 });
  }
}
