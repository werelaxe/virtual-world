/**
 * Ши-цза: the pair of Manchurian guardian lions on Petrovskaya Embankment (docs/style/landmarks.md §4.5). Grey
 * granite, brought from Girin in Manchuria and set up in 1907; ≈ 4.5 m with the pedestals [K]. Squat, frog-like
 * beasts sitting upright on a Chinese waisted plinth, a big square head with bulging eyes and open jaws, the
 * mane in rows of tight curls; one has a ball under the paw, the other a cub. They flank the wide granite
 * stair down to the Neva in front of Peter's cabin.
 *
 * Real data: the two OSM `artwork` nodes «Ши-Цза» (planar 861.72, 1504.43 and 880.86, 1513.23: 21.1 m apart)
 * and the embankment's retaining wall, which runs at azimuth 65.5° with the river to the south-south-east.
 * Which lion holds the ball is not verified: by the Chinese rule (the male on the left of the pair as it looks
 * out, the ball under his right paw) the male is the east one [E]. The plinth profile and the proportions of the
 * beasts are estimates fitted to the 4.5 m [E].
 *
 * Local frame: origin = midway between the two lions at pavement level, +z = towards the river (azimuth 155.3),
 * +x = along the embankment to the east-north-east (azimuth 65.3).
 */

/** Planar (e, n) of the two OSM nodes, west then east. */
const NODES = [[861.72, 1504.43], [880.86, 1513.23]];
const MID = { e: (NODES[0][0] + NODES[1][0]) / 2, n: (NODES[0][1] + NODES[1][1]) / 2 };
/** Half the distance between the lions. */
const HALF = Math.hypot(NODES[1][0] - NODES[0][0], NODES[1][1] - NODES[0][1]) / 2;
/** The plinth: footing, lower moulding, waist, upper moulding, top slab (heights) and the plan of the waist. */
const P = { foot: 0.35, low: 0.28, waist: 0.8, up: 0.28, slab: 0.14, w: 1.9, d: 1.3 };
const P_TOP = P.foot + P.low + P.waist + P.up + P.slab;
/** Height of a lion to the top of its head (with P_TOP ≈ 1.85: 4.5 m in all). */
const H = 2.65;

export const meta = {
  id: 'shi-tsza',
  name: 'Ши-цза',
  replaces: [],
  at: MID,
  facing: 155.3,
  ground: 'curb',
  radius: 14,
  height: P_TOP + H,
  clear: [-1, 1].map((s) => ({ x: s * HALF, z: 0, r: 1.8, props: true })),
  flood: { color: '#FFE8CC', strength: 0.7 },
  studio: { detail: [HALF, 2.6, 0, 5.5, 200, 6] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const stone = k.mat(K.stone, '#8F8D88', { pattern: k.PATTERN.ashlar, param: 40 });
  const beast = k.mat(K.stone, '#9A9893');
  const dark = k.mat(K.stone, '#4A4846');
  g.flood(0.8);
  for (const s of [-1, 1]) {
    g.push().at(s * HALF, 0, 0);
    g.mat(stone);
    plinth(g);
    g.at(0, P_TOP, 0).mat(beast);
    // the inner front paw rests on the ball (east, male) or on the cub (west, female)
    shiTsza(g, { inner: -s, male: s > 0, beast, dark });
    g.pop();
  }
  return g;
}

/** The waisted plinth (a xumizuo): footing, mouldings out, a panelled waist, mouldings back, the top slab. */
function plinth(g) {
  if (g.far) {
    g.box({ w: P.w + 0.5, d: P.d + 0.5, h: P_TOP, open: 'b' });
    return;
  }
  g.box({ w: P.w + 0.5, d: P.d + 0.5, h: P.foot, y: 0, open: 'b' });
  let y = P.foot;
  frustum(g, P.w + 0.3, P.d + 0.3, P.w, P.d, y, P.low);
  y += P.low;
  g.box({ w: P.w, d: P.d, h: P.waist, y, open: 'bt' });
  if (g.near) {
    // sunk panels on the waist: a raised frame on each face
    for (const [w, d, ry] of [[P.w, P.d, 0], [P.d, P.w, 90], [P.w, P.d, 180], [P.d, P.w, 270]]) {
      g.push().rotY(ry);
      const fw = w * 0.78, fh = P.waist * 0.62, fy = y + P.waist * 0.19, z = d / 2;
      g.box({ w: fw, h: 0.06, d: 0.05, y: fy, z: z + 0.02, open: 'k' });
      g.box({ w: fw, h: 0.06, d: 0.05, y: fy + fh - 0.06, z: z + 0.02, open: 'k' });
      for (const sx of [-1, 1]) g.box({ w: 0.06, h: fh, d: 0.05, x: sx * (fw / 2 - 0.03), y: fy, z: z + 0.02, open: 'k' });
      g.pop();
    }
  }
  y += P.waist;
  frustum(g, P.w, P.d, P.w + 0.3, P.d + 0.3, y, P.up);
  y += P.up;
  g.box({ w: P.w + 0.4, d: P.d + 0.4, h: P.slab, y, open: 'b' });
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
 * on the ball or the cub. Drawn at the size of H = 2.65 m.
 */
function shiTsza(g, o) {
  const xi = o.inner;
  if (g.far) {
    g.box({ w: 1.3, h: 1.5, d: 1.5, y: 0, z: -0.05 });
    g.box({ w: 1.15, h: 1.05, d: 1.0, y: 1.5, z: 0.2 });
    return;
  }
  const sg = g.seg(12, 5), rg = g.seg(7, 3);
  // haunches, folded hind legs and hind paws
  for (const s of [-1, 1]) {
    g.ball({ rx: 0.32, ry: 0.4, rz: 0.5, x: s * 0.38, y: 0.42, z: -0.25, segments: sg, rings: rg });
    g.ball({ rx: 0.15, ry: 0.1, rz: 0.22, x: s * 0.48, y: 0.08, z: 0.18, segments: g.seg(7, 4), rings: g.seg(4, 2) });
  }
  // the upright body, broad and squat
  g.push().scale(1.15, 1, 1);
  g.capsule([0, 0.45, -0.3], [0, 1.3, 0.05], 0.46, 0.44, { segments: sg, rings: g.seg(3, 2) });
  g.pop();
  // forelegs: straight, a little apart; the inner one raised on the ball or the cub
  const lift = o.male ? 0.5 : 0.22;
  for (const s of [-1, 1]) {
    const up = s === xi ? lift : 0;
    const foot = [s * 0.3, 0.1 + up, 0.5 + (s === xi ? 0.08 : 0)];
    g.capsule([s * 0.3, 1.05, 0.22], foot, 0.15, 0.12, { segments: g.seg(8, 4), rings: g.seg(2, 1) });
    g.ball({ rx: 0.16, ry: 0.09, rz: 0.19, x: foot[0], y: foot[1] - 0.02, z: foot[2] + 0.05, segments: g.seg(7, 4), rings: g.seg(4, 2) });
    if (g.near) for (const t of [-1, 0, 1]) g.ball({ r: 0.045, x: foot[0] + t * 0.08, y: foot[1] - 0.03, z: foot[2] + 0.22, segments: 5, rings: 3 });
  }
  if (o.male) {
    // the embroidered ball under the paw, with a band of ribbon
    g.ball({ r: 0.27, x: xi * 0.33, y: 0.28, z: 0.6, segments: sg, rings: rg });
    if (g.near) {
      g.push().at(xi * 0.33, 0.28, 0.6).rotZ(35);
      g.torus({ R: 0.27, r: 0.03, segments: 12, tube: 4 });
      g.pop();
    }
  } else {
    // the cub on its back under the mother's paw
    g.push().at(xi * 0.36, 0.13, 0.62).rotY(-xi * 70);
    g.capsule([0, 0, -0.18], [0, 0, 0.12], 0.12, 0.12, { segments: g.seg(7, 4), rings: g.seg(2, 1) });
    g.ball({ r: 0.12, y: 0.03, z: 0.25, segments: g.seg(7, 4), rings: g.seg(4, 2) });
    g.pop();
  }
  // chest mane: a bib down the front
  g.ball({ rx: 0.5, ry: 0.42, rz: 0.32, y: 1.32, z: 0.22, segments: sg, rings: rg });
  // the head: big and square, raised high
  const hy = 2.0, hz = 0.3;
  g.ball({ rx: 0.55, ry: 0.5, rz: 0.48, y: hy, z: hz, segments: sg, rings: rg });
  // the face: brow, bulging eyes, flat nose, open jaws with the tongue
  g.box({ w: 0.78, h: 0.12, d: 0.16, y: hy + 0.16, z: hz + 0.4 });
  for (const s of [-1, 1]) g.ball({ r: 0.11, x: s * 0.2, y: hy + 0.06, z: hz + 0.46, segments: g.seg(8, 4), rings: g.seg(5, 2) });
  g.ball({ rx: 0.16, ry: 0.1, rz: 0.1, y: hy - 0.08, z: hz + 0.56, segments: g.seg(7, 4), rings: g.seg(4, 2) });
  g.box({ w: 0.62, h: 0.2, d: 0.3, y: hy - 0.3, z: hz + 0.42 }); // upper jaw
  g.box({ w: 0.5, h: 0.12, d: 0.26, y: hy - 0.6, z: hz + 0.38 }); // lower jaw
  g.push().mat(o.dark);
  g.box({ w: 0.46, h: 0.18, d: 0.18, y: hy - 0.48, z: hz + 0.4, open: 'k' }); // the open mouth
  g.pop();
  for (const s of [-1, 1]) g.ball({ rx: 0.1, ry: 0.13, rz: 0.06, x: s * 0.5, y: hy + 0.22, z: hz + 0.05, segments: 6, rings: 3 }); // ears
  if (!g.near) return;
  // fangs
  for (const s of [-1, 1]) g.box({ w: 0.05, h: 0.09, d: 0.05, x: s * 0.2, y: hy - 0.39, z: hz + 0.56 });
  // the mane: rows of tight curls round the back of the head and down the neck
  for (let row = 0; row < 5; row++) {
    const el = 50 - row * 22; // elevation of the row, degrees
    const n = 9 + (row % 2);
    for (let i = 0; i < n; i++) {
      const az = -150 + (300 * (i + (row % 2) * 0.5)) / n; // 0 = straight ahead
      if (Math.abs(az) < 62 && row < 3) continue; // keep the face free
      const ce = Math.cos((el * Math.PI) / 180);
      const x = 0.58 * ce * Math.sin((az * Math.PI) / 180);
      const z = 0.5 * ce * Math.cos((az * Math.PI) / 180);
      const y = 0.52 * Math.sin((el * Math.PI) / 180);
      g.ball({ r: 0.1, x, y: hy + y, z: hz - 0.05 + z, segments: 5, rings: 3 });
    }
  }
  // curls on the chest bib and on the haunches; the bushy tail as a cluster of curls
  for (let i = 0; i < 7; i++) g.ball({ r: 0.085, x: (i - 3) * 0.13, y: 1.05 + (i % 2) * 0.12, z: 0.5 - Math.abs(i - 3) * 0.04, segments: 5, rings: 3 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.ball({ r: 0.08, x: s * 0.58, y: 0.5 + i * 0.16, z: -0.3 + i * 0.1, segments: 5, rings: 3 });
  for (let i = 0; i < 5; i++) g.ball({ r: 0.12, x: (i - 2) * 0.13, y: 0.55 + (i % 2) * 0.15, z: -0.78, segments: 5, rings: 3 });
}

export function collision(c) {
  for (const s of [-1, 1]) c.box({ x: s * HALF, z: 0, w: P.w + 0.5, d: P.d + 0.5, y0: 0, y1: P_TOP + 2.2 });
}
