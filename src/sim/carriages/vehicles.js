/**
 * The carriages of life.md §5.1 and their people (§5.3), procedural: the open carriage (landau with a folding
 * hood), the closed coach («карета») and the winter sleigh, each with its driver on the box and seats for
 * passengers. Plain typed arrays (mesh.js), built once (in a worker when there is one).
 *
 * ## Frames
 *
 * Metres, x to the LEFT, y up, z forward. A vehicle is two rigid units joined at a pivot:
 * - the body unit **B** (body, seats, people, hood, rear axle and wheels): origin on the ground under the middle
 *   of the rear axle (the sleigh: under the middle of the runners);
 * - the front unit **A** (front axle and wheels, the shafts or the pole, swingletrees; the horses walk in it):
 *   origin on the ground under the middle of the front axle (the sleigh: under the front of the body, where the
 *   shafts are fixed). At rest A sits at B + (0, 0, `wheelbase`).
 *
 * Vertex attributes (VSTRIDE floats): position, normal, `a` = rig, `b` = paint.
 * - `a0` part (`VPART`): CHASSIS (B, unsprung), BODY (B, on the springs), FRONT (A), WHEEL (`a1` axle 0 rear /
 *   1 front, `a2` side +1 left / -1 right, `a3` hub height: turns about its axle), LINE (reins and traces between
 *   points the simulation gives every frame: `a1` line, `a2` position along it 0..1, `a3` angle round it),
 *   WHIP (B, sways; `a1` height 0..1).
 * - `b0` region (`VREG`), `b1` pattern / index (passenger number, ...), `b2` group (`VGROUP`: drawn only when the
 *   instance has the bit `1 << group`), `b3` baked ambient occlusion.
 *
 * Lines: reins `0..3` (horse h, side s: `h * 2 + s`, s 0 left), three points each: bit ring, terret, hand;
 * traces `4..7` (`4 + h * 2 + s`), two points: hames hook, swingletree.
 */
import { MeshBuilder } from './mesh.js';

export const VPART = Object.freeze({ CHASSIS: 0, BODY: 1, FRONT: 2, WHEEL: 3, LINE: 4, WHIP: 5 });
export const VREG = Object.freeze({
  PAINT: 0, // body colour of the instance
  TRIM: 1, // gilding
  WHEEL: 2, // wheel colour (spokes, felloes, hubs)
  IRON: 3, // tyres, springs, axles: black iron
  LEATHER: 4, // hood, dashboard, black leather
  VELVET: 5, // upholstery of the instance
  BRASS: 6, // lamp frames, handles, finials
  GLASS: 7, // lamp glass (lit at dusk) and windows
  COAT: 8, // driver's coat (colour of the costume)
  BRAID: 9, // gold braid of the livery
  SKIN: 10,
  HAIR: 11,
  HAT: 12,
  LEGS: 13, // stockings of the livery, trousers otherwise
  BOOT: 14,
  PASS: 15, // passengers' clothes, `b1` = passenger index
  FUR: 16, // fur hat, sheepskin, sleigh rug
  ROPE: 17, // reins and traces (leather)
  WINDOW: 18, // coach windows (dark glass)
  WOOD: 19, // the whip's stock, the sleigh's runners
  SHIRT: 20, // collars, cuffs, gloves of the driver
});
export const VGROUP = Object.freeze({
  ALWAYS: 0,
  SINGLE: 1, // shafts, one horse
  PAIR: 2, // pole, the second horse's lines
  HOOD_UP: 3,
  HOOD_DOWN: 4,
  TRICORN: 5,
  TOPHAT: 6,
  CAP: 7,
  FURHAT: 8,
  CAPE: 9,
  LONGCOAT: 10,
  PASS0: 11,
  PASS1: 12,
  PASS2: 13,
  PASS3: 14,
  DRIVER: 15, // the driver on the box (off when he stands at the horse's head)
  LINES0: 16, // the first horse's reins and traces
  RUG: 17, // the sleigh's fur rug
  WHIP: 18, // the whip in its socket (the driver's body may be a figure of the crowd: crew.js)
});
export const VTYPE = Object.freeze({ LANDAU: 0, COACH: 1, SLEIGH: 2 });

/** Floats of one vehicle's pose for the renderer (27 texels of 4). */
export const VPOSE = 108;
/** Offsets into a vehicle pose. */
export const VP = Object.freeze({
  BX: 0, BY: 1, BZ: 2, BYAW: 3, // body unit: ground point under the rear axle, heading
  AX: 4, AY: 5, AZ: 6, AYAW: 7, // front unit: ground point under the front axle, heading
  SPIN: 8, // wheel angles: rear left, rear right, front left, front right (radians)
  BOB: 12, PITCH: 13, ROLL: 14, WHIP: 15, // the body on its springs; the whip's sway
  ROW: 16, COUNT: 17, FLAGS: 18, LAMPS: 19, // geometry row (texel), vertex count, groups, lamps lit 0..1
  COL: 20, // body colour, plain trim (1: no gilding), wheel colour, upholstery colour
  LOOK: 24, // driver's costume, coat colour, passengers' seed, seed
  LINES: 28, // points [x, y, z, -]: reins 0..3 x 3 points, then traces 4..7 x 2 points (world)
});

/**
 * Dimensions of each type. `hitch`: from the front unit's origin to the middle of the horse (pair: to the
 * middle of each horse), `pairX`: lateral offset of each horse of a pair; `hands`: the driver's left hand in B
 * (x from the middle of his seat); `seat` the driver's seat: on the open carriage and the sleigh he sits on the
 * left half of the box, so that a rider on the right-hand rear seat sees the horse past his shoulder; `pass`: passenger seats `[x, y, z, facing]` in B (y = the top of the cushion);
 * `ride`: where a rider sits (feet, B frame) and looks; `trace`: the swingletree ends in A for a single horse
 * (left), `traceP`: for each horse of a pair (left end of the left horse's bar; mirror for the right).
 */
export const TYPES = [
  {
    name: 'landau',
    wheelbase: 1.95,
    rRear: 0.575,
    rFront: 0.45,
    spokesRear: 16,
    spokesFront: 14,
    track: 1.45,
    hitch: 2.45,
    pairX: 0.72,
    length: 2.9,
    width: 1.6,
    seat: [0.18, 1.35, 1.82],
    hands: [0.09, 1.71, 2.18],
    pass: [
      [0.32, 1.0, -0.25, 1],
      [-0.32, 1.0, -0.25, 1],
    ],
    ride: [-0.3, 0.85, -0.35],
    trace: [0.32, 0.72, 0.62],
    traceP: [1.0, 0.72, 0.62],
    lamps: [[0.44, 1.5, 1.98]],
  },
  {
    name: 'coach',
    wheelbase: 2.2,
    rRear: 0.62,
    rFront: 0.48,
    spokesRear: 16,
    spokesFront: 14,
    track: 1.5,
    hitch: 2.55,
    pairX: 0.72,
    length: 3.2,
    width: 1.7,
    seat: [0, 1.95, 2.0],
    hands: [0.09, 2.31, 2.36],
    pass: [
      [0.3, 1.32, 0.1, 1],
      [-0.3, 1.32, 0.1, 1],
    ],
    ride: [-0.3, 1.15, 0.0],
    trace: [0.32, 0.74, 0.62],
    traceP: [1.0, 0.74, 0.62],
    lamps: [[0.76, 1.95, 1.52]],
  },
  {
    name: 'sleigh',
    wheelbase: 1.25,
    rRear: 0,
    rFront: 0,
    spokesRear: 0,
    spokesFront: 0,
    track: 1.1,
    hitch: 2.25,
    pairX: 0.72,
    length: 2.8,
    width: 1.3,
    seat: [0.18, 0.98, 0.5],
    hands: [0.09, 1.34, 0.86],
    pass: [
      [0.27, 0.72, -0.55, 1],
      [-0.27, 0.72, -0.55, 1],
    ],
    ride: [-0.27, 0.42, -0.65],
    trace: [0.36, 0.45, 0.05],
    traceP: [1.0, 0.45, 0.05],
    lamps: [],
  },
];

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/* --------------------------------------------------------------------------------------- pieces */

/**
 * A spoked wheel in the plane x = cx (its axle along x), centre (cx, r, cz) of its unit.
 * @param {MeshBuilder} m
 */
function wheel(m, cx, cz, r, spokes, axle, side, detail) {
  const set = (reg) => m.setA(VPART.WHEEL, axle, side, r).setB(reg, 0, 0, 1);
  const cy = r;
  const N = detail ? spokes + 8 : 10;
  // felloe with its iron tyre: one ring of six-sided sections (the outer face is the tyre)
  const r0 = r - 0.075;
  const r1 = r - 0.036;
  const sec = [
    [r, 0.026, VREG.IRON],
    [r, -0.026, VREG.IRON],
    [r1, -0.028, VREG.WHEEL],
    [r0, -0.028, VREG.WHEEL],
    [r0, 0.028, VREG.WHEEL],
    [r1, 0.028, VREG.WHEEL],
  ];
  const rings = [];
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const ring = [];
    for (const [rr, w] of sec) ring.push(cx + w, cy + c * rr, cz + s * rr);
    rings.push(ring);
  }
  m.loft(rings, {
    closed: true,
    attr: (k, j, a, b) => {
      a[0] = VPART.WHEEL;
      a[1] = axle;
      a[2] = side;
      a[3] = r;
      b[0] = j >= 0 && j < 2 ? VREG.IRON : VREG.WHEEL;
      b[1] = 0;
      b[2] = 0;
      b[3] = 1;
    },
  });
  // spokes
  set(VREG.WHEEL);
  const ns = detail ? spokes : Math.max(6, spokes / 2);
  for (let k = 0; k < ns; k++) {
    const a = ((k + 0.5) / ns) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // dished: the spokes lean out a little towards the rim
    const p0 = [cx, cy + c * 0.07, cz + s * 0.07];
    const p1 = [cx + side * 0.025, cy + c * (r - 0.06), cz + s * (r - 0.06)];
    m.tube([p0, p1], [0.017, 0.013], 3);
  }
  // hub: a turned shape along the axle
  set(VREG.WHEEL);
  const hub = [
    [-0.09, 0.05],
    [0.0, 0.085],
    [0.08, 0.065],
    [0.13, 0.035],
  ];
  const hr = [];
  const HN = detail ? 8 : 5;
  for (const [dx, rr] of hub) {
    const ring = [];
    for (let j = 0; j < HN; j++) {
      const a = (j / HN) * TAU;
      ring.push(cx + side * dx, cy + Math.cos(a) * rr, cz + Math.sin(a) * rr);
    }
    hr.push(ring);
  }
  m.loft(hr, { capEnd: true, flip: side < 0 });
  // brass hub cap
  m.setB(VREG.BRASS, 0, 0, 1);
  if (detail) m.ellipsoid([cx + side * 0.135, cy, cz], 0.02, 0.032, 0.032, 6, 3);
}

/** An elliptic leaf spring along z at (x, y0) between two heights, in the current part. */
function ellipticSpring(m, x, y0, y1, z, half) {
  const top = [];
  const bot = [];
  const ym = (y0 + y1) / 2;
  const h = (y1 - y0) / 2;
  for (let k = 0; k <= 8; k++) {
    const t = (k / 8) * 2 - 1;
    const e = Math.sqrt(Math.max(0, 1 - t * t));
    top.push([x, ym + h * e, z + t * half]);
    bot.push([x, ym - h * e, z + t * half]);
  }
  m.setB(VREG.IRON, 0, 0, 1);
  for (const line of [top, bot]) m.tube(line, 0.02, 4);
}

/** A curved tube through points with radius r, smooth (Catmull-Rom resampling). */
function curve(m, pts, r, n = 6, per = 4, o = {}) {
  if (m.far) {
    n = Math.min(n, 4);
    per = Math.min(per, 2);
  }
  const out = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const p0 = pts[Math.max(0, k - 1)];
    const p1 = pts[k];
    const p2 = pts[k + 1];
    const p3 = pts[Math.min(pts.length - 1, k + 2)];
    for (let s = 0; s < per; s++) {
      const t = s / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const q = [0, 0, 0];
      for (let i = 0; i < 3; i++) {
        q[i] = 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3);
      }
      out.push(q);
    }
  }
  out.push(pts[pts.length - 1]);
  return m.tube(out, r, n, { capStart: o.capStart !== false, capEnd: o.capEnd !== false, up: o.up });
}

/**
 * The open tub of a carriage or a sleigh: lofted U-sections (outer skin, inner skin, rim) between stations
 * `[z, bottom y, top y, half width at the bottom, half width at the top]`.
 * Regions: outer PAINT, inner VELVET above `velvetY`, rim TRIM.
 */
function tub(m, stations, o = {}) {
  const thick = 0.035;
  const section = (st, inset) => {
    const [z, yb, yt, wb, wt] = st;
    const ring = [];
    const P = [
      [wt, yt],
      [lerp(wt, wb, 0.45), lerp(yt, yb, 0.5)],
      [wb, yb + 0.1],
      [wb * 0.85, yb + 0.015],
      [0, yb],
    ];
    for (let k = 0; k < P.length; k++) {
      const [x, y] = P[k];
      const xi = Math.max(0, x - inset);
      ring.push(xi, y + (k >= 3 ? inset : 0), z);
    }
    for (let k = P.length - 2; k >= 0; k--) {
      const [x, y] = P[k];
      const xi = Math.max(0, x - inset);
      ring.push(-xi, y + (k >= 3 ? inset : 0), z);
    }
    return ring;
  };
  const outer = stations.map((st) => section(st, 0));
  const inner = stations.map((st) => section(st, thick));
  m.setA(o.part === undefined ? VPART.BODY : o.part).setB(VREG.PAINT, 0, 0, 1);
  m.loft(outer, { closed: false, flip: true });
  const vy = o.velvetY === undefined ? 0.9 : o.velvetY;
  m.loft(inner, {
    closed: false,
    attr: (k, j, a, b) => {
      a[0] = o.part === undefined ? VPART.BODY : o.part;
      const y = inner[k][Math.max(0, j) * 3 + 1];
      b[0] = y > vy ? VREG.VELVET : VREG.LEATHER;
      b[1] = 0;
      b[2] = 0;
      b[3] = 0.8;
    },
  });
  // the rim: a rounded gilt-edged rail along both top edges and round the ends
  m.setB(VREG.TRIM, 0, 0, 1);
  for (const side of [1, -1]) {
    const pts = stations.map(([z, , yt, , wt]) => [side * (wt - thick / 2), yt + 0.012, z]);
    curve(m, pts, 0.024, 6, 2);
  }
  // a gilt moulding along the side, below the rim
  if (o.moulding !== false) {
    for (const side of [1, -1]) {
      const pts = stations.slice(1, -1).map(([z, yb, yt, wb, wt]) => [side * (lerp(wt, wb, 0.3) + 0.006), lerp(yt, yb, 0.3), z]);
      curve(m, pts, 0.01, 4, 2);
    }
  }
  // close the ends with panels
  m.setB(VREG.PAINT, 0, 0, 1);
  for (const [k, dir] of [
    [0, -1],
    [stations.length - 1, 1],
  ]) {
    const ring = outer[k];
    const n = ring.length / 3;
    // a fan from the middle of the bottom
    const cxyz = [0, (stations[k][1] + stations[k][2]) / 2, stations[k][0]];
    const c = m.vertex(cxyz[0], cxyz[1], cxyz[2], 0, 0, dir);
    for (let j = 0; j < n; j++) m.vertex(ring[j * 3], ring[j * 3 + 1], ring[j * 3 + 2], 0, 0, dir);
    for (let j = 0; j < n - 1; j++) {
      if (dir > 0) m.tri(c, c + 1 + j, c + 2 + j);
      else m.tri(c, c + 2 + j, c + 1 + j);
    }
  }
}

/** A cushion: a soft box (rounded by an ellipsoid on top of a box). */
function cushion(m, cx, cy, cz, hx, hy, hz, reg = VREG.VELVET) {
  m.setB(reg, 0, 0, 0.95);
  m.box(cx, cy - hy * 0.35, cz, hx, hy * 0.65, hz);
  m.ellipsoid([cx, cy + hy * 0.2, cz], hx * 1.02, hy * 0.6, hz * 1.02, 10, 4);
}

/* ------------------------------------------------------------------------------------------ people */

/**
 * A seated person. Local frame: origin on the seat under the pelvis, facing +z; `facing` -1 turns them round.
 * @param {MeshBuilder} m
 * @param {Object} o
 * @param {number[]} o.at seat point [x, y, z] in the unit
 * @param {number} o.facing 1 forward, -1 backward
 * @param {boolean} o.driver hands forward holding the reins
 * @param {number} o.part VPART of the unit
 * @param {number} o.group group of the whole figure
 * @param {number} [o.index] passenger index (paint pattern)
 * @param {number} [o.drop] height of the seat above the floor (legs)
 * @param {boolean} o.detail
 */
function person(m, o) {
  const start = m.count;
  const driver = !!o.driver;
  const g = o.group;
  const idx = o.index || 0;
  const cloth = driver ? VREG.COAT : VREG.PASS;
  const set = (reg, group = g, ao = 1) => m.setA(o.part, 0, 0, 0).setB(reg, idx, group, ao);
  const N = o.detail ? (driver ? 10 : 8) : 4;
  const drop = o.drop || 0.42;
  // legs: thighs forward, shins down to the floor
  const ankleY = -drop + 0.08;
  for (const s of [1, -1]) {
    const hip = [s * 0.1, 0.1, 0.0];
    const knee = [s * 0.115, 0.13, 0.42];
    const ankle = [s * 0.12, ankleY, 0.46 + (driver ? 0.1 : 0)];
    set(driver ? VREG.LEGS : cloth);
    m.tube([hip, [s * 0.11, 0.12, 0.22], knee], [0.08, 0.072, 0.06], N, { capStart: true });
    m.tube([knee, ankle], [0.058, 0.045], N, { capEnd: true });
    set(VREG.BOOT);
    m.ellipsoid([ankle[0], ankle[1] - 0.03, ankle[2] + 0.07], 0.052, 0.045, 0.12, o.detail ? 7 : 4, 3);
    if (driver) {
      // tall boots or shoes: the lower shin in BOOT, the shader decides per costume
      set(VREG.BOOT, g);
      m.tube([[knee[0], lerp(knee[1], ankle[1], 0.55), lerp(knee[2], ankle[2], 0.55)], ankle], [0.05, 0.048], N);
    }
  }
  // torso
  set(cloth);
  const T = [
    [0.04, 0.165, 0.13, -0.02],
    [0.2, 0.155, 0.115, -0.03],
    [0.36, 0.17, 0.115, -0.035],
    [0.5, 0.195, 0.12, -0.045],
    [0.6, 0.185, 0.11, -0.05],
    [0.66, 0.11, 0.075, -0.05],
    [0.7, 0.055, 0.05, -0.045],
  ];
  const rings = T.map(([y, hw, hd, zo]) => {
    const ring = [];
    for (let j = 0; j < N; j++) {
      const a = (j / N) * TAU;
      ring.push(Math.sin(a) * hw, y, zo + Math.cos(a) * hd);
    }
    return ring;
  });
  m.loft(rings, { capStart: true });
  // collar / neck
  set(driver ? VREG.SHIRT : VREG.SKIN);
  m.tube([[0, 0.66, -0.045], [0, 0.76, -0.035]], [0.05, 0.045], N);
  // head
  set(VREG.SKIN);
  const hs = m.count;
  m.ellipsoid([0, 0.84, -0.02], 0.082, 0.105, 0.095, o.detail ? (driver ? 12 : 9) : 6, o.detail ? (driver ? 7 : 5) : 4);
  // hair on the back and the top of the head
  m.transform(hs, (p, n, a, b) => {
    if (p[2] < -0.035 || p[1] > 0.9) b[0] = VREG.HAIR;
  });
  m.setB(VREG.SKIN, idx, g, 1);
  if (o.detail) m.ellipsoid([0, 0.82, 0.075], 0.018, 0.025, 0.02, 5, 3); // nose
  // arms
  const sh = 0.19;
  for (const s of [1, -1]) {
    const shoulder = [s * sh, 0.58, -0.045];
    const elbow = driver ? [s * 0.22, 0.34, 0.1] : [s * 0.215, 0.31, 0.04];
    const hand = driver ? [s * 0.09, 0.36, 0.36] : [s * 0.12, 0.18, 0.26];
    set(cloth);
    m.tube([shoulder, elbow], [0.058, 0.05], N, { capStart: true });
    m.tube([elbow, hand], [0.05, 0.042], N);
    set(driver ? VREG.SHIRT : VREG.SKIN);
    m.ellipsoid(hand, 0.04, 0.045, 0.05, o.detail ? 6 : 4, 3);
  }
  if (driver) {
    // long coat: skirts over the thighs and hanging at the sides of the seat
    set(VREG.COAT, VGROUP.LONGCOAT);
    for (const s of [1, -1]) {
      const r = [];
      for (const t of [0, 0.5, 1]) {
        r.push([s * lerp(0.17, 0.2, t), lerp(0.14, -0.22, t), lerp(-0.12, -0.05, t), s * lerp(0.02, 0.04, t), lerp(0.16, 0.1, t), lerp(0.36, 0.3, t)]);
      }
      // a flap: from the hip down the side of the seat, and over the thigh
      m.face([r[0][0], r[0][1], r[0][2]], [r[0][3], r[0][4], r[0][5]], [r[2][3], r[2][4] - 0.04, r[2][5]], [r[2][0], r[2][1], r[2][2]]);
      m.face([r[2][0], r[2][1], r[2][2]], [r[2][3], r[2][4] - 0.04, r[2][5]], [r[0][3], r[0][4], r[0][5]], [r[0][0], r[0][1], r[0][2]]);
    }
    m.face([0.2, 0.14, -0.14], [-0.2, 0.14, -0.14], [-0.21, -0.25, -0.1], [0.21, -0.25, -0.1]);
    // braid down the front of the coat and round the cuffs (livery: the shader shows it only there)
    set(VREG.BRAID);
    m.tube([[0.02, 0.06, 0.112], [0.025, 0.36, 0.082], [0.03, 0.62, 0.06]], 0.009, 4);
    m.tube([[-0.02, 0.06, 0.112], [-0.025, 0.36, 0.082], [-0.03, 0.62, 0.06]], 0.009, 4);
    // cape over the shoulders
    set(VREG.COAT, VGROUP.CAPE);
    const cr = [];
    for (const [y, r, zo] of [
      [0.7, 0.07, -0.045],
      [0.62, 0.21, -0.05],
      [0.48, 0.28, -0.03],
      [0.36, 0.3, -0.01],
    ]) {
      const ring = [];
      for (let j = 0; j < N + 2; j++) {
        const a = (j / (N + 2)) * TAU;
        ring.push(Math.sin(a) * r, y, zo + Math.cos(a) * r * 0.72);
      }
      cr.push(ring);
    }
    m.loft(cr, {});
    m.loft(cr, { flip: true });
    // hats
    hats(m, o, g);
  } else {
    // some passengers wear a summer hat: the shader shows it by the passenger's seed (PASS colour / HAT)
    set(VREG.HAIR);
    m.ellipsoid([0, 0.9, -0.03], 0.088, 0.05, 0.095, 8, 3);
  }
  // turn and place
  const [X, Y, Z] = o.at;
  const f = o.facing < 0 ? -1 : 1;
  m.transform(start, (p, n) => {
    const x = p[0] * f;
    const z = p[2] * f;
    p[0] = X + x;
    p[1] = Y + p[1];
    p[2] = Z + z;
    n[0] *= f;
    n[2] *= f;
  });
}

function hats(m, o, g) {
  const N = o.detail ? 10 : 6;
  void g;
  // tricorn: a low crown and a brim cocked up on three sides, gold edge
  m.setB(VREG.HAT, 0, VGROUP.TRICORN, 1);
  const crown = [];
  for (const [y, r] of [
    [0.9, 0.092],
    [0.96, 0.094],
    [0.99, 0.08],
    [1.0, 0.04],
  ]) {
    const ring = [];
    for (let j = 0; j < N; j++) {
      const a = (j / N) * TAU;
      ring.push(Math.sin(a) * r, y, -0.02 + Math.cos(a) * r * 1.05);
    }
    crown.push(ring);
  }
  m.loft(crown, { capEnd: true });
  const brim = [];
  for (const [y0, rr] of [
    [0.915, 0.09],
    [0.93, 1],
    [0.99, 0.94],
  ]) {
    const ring = [];
    for (let j = 0; j < 18; j++) {
      const a = (j / 18) * TAU;
      // three corners: front, back left, back right
      const corner = Math.pow(Math.abs(Math.cos(1.5 * a)), 3);
      const r = rr < 0.5 ? rr : (0.13 + 0.07 * corner) * rr;
      const up = rr < 0.5 ? 0 : (1 - corner) * 0.06;
      ring.push(Math.sin(a) * r, y0 + up * (rr > 0.95 && rr < 0.99 ? 1 : 1.0), -0.02 + Math.cos(a) * r);
    }
    brim.push(ring);
  }
  m.loft(brim, {});
  m.loft(brim, { flip: true });
  m.setB(VREG.BRAID, 0, VGROUP.TRICORN, 1);
  const edge = [];
  for (let j = 0; j <= 18; j++) {
    const a = (j / 18) * TAU;
    const corner = Math.pow(Math.abs(Math.cos(1.5 * a)), 3);
    const r = (0.13 + 0.07 * corner) * 0.94;
    edge.push([Math.sin(a) * r, 0.99 + (1 - corner) * 0.06 * 1.0 - 0.0, -0.02 + Math.cos(a) * r]);
  }
  m.tube(edge, 0.008, 4);
  // top hat
  m.setB(VREG.HAT, 0, VGROUP.TOPHAT, 1);
  const th = [];
  for (const [y, r] of [
    [0.91, 0.088],
    [1.05, 0.084],
    [1.1, 0.092],
    [1.1, 0.0],
  ]) {
    const ring = [];
    for (let j = 0; j < N; j++) {
      const a = (j / N) * TAU;
      ring.push(Math.sin(a) * r, y, -0.02 + Math.cos(a) * r * 1.08);
    }
    th.push(ring);
  }
  m.loft(th, {});
  const tb = [];
  for (const [y, r] of [
    [0.915, 0.085],
    [0.92, 0.15],
    [0.935, 0.155],
  ]) {
    const ring = [];
    for (let j = 0; j < N; j++) {
      const a = (j / N) * TAU;
      const curl = Math.abs(Math.sin(a)) * 0.015;
      ring.push(Math.sin(a) * r, y + (r > 0.14 ? curl : 0), -0.02 + Math.cos(a) * r * 1.1);
    }
    tb.push(ring);
  }
  m.loft(tb, {});
  m.loft(tb, { flip: true });
  // flat cap
  m.setB(VREG.HAT, 0, VGROUP.CAP, 1);
  m.ellipsoid([0, 0.925, -0.015], 0.1, 0.045, 0.11, N, 4);
  m.face([0.07, 0.91, 0.07], [-0.07, 0.91, 0.07], [-0.06, 0.895, 0.14], [0.06, 0.895, 0.14]);
  m.face([0.06, 0.895, 0.14], [-0.06, 0.895, 0.14], [-0.07, 0.91, 0.07], [0.07, 0.91, 0.07]);
  // fur hat
  m.setB(VREG.FUR, 0, VGROUP.FURHAT, 1);
  const fh = [];
  for (const [y, r] of [
    [0.88, 0.105],
    [0.98, 0.112],
    [1.03, 0.1],
    [1.04, 0.0],
  ]) {
    const ring = [];
    for (let j = 0; j < N; j++) {
      const a = (j / N) * TAU;
      ring.push(Math.sin(a) * r, y, -0.02 + Math.cos(a) * r * 1.05);
    }
    fh.push(ring);
  }
  m.loft(fh, {});
}

/* ------------------------------------------------------------------------------------- lines, whip */

/** Reins and traces: thin square tubes whose points the shader takes from the instance. */
function lines(m, detail) {
  const seg = detail ? 6 : 3;
  for (let l = 0; l < 8; l++) {
    const h = l < 4 ? l >> 1 : (l - 4) >> 1;
    const g = h === 0 ? VGROUP.LINES0 : VGROUP.PAIR;
    const n = l < 4 ? seg * 2 : seg;
    const rings = [];
    const meta = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const ring = [];
      for (let j = 0; j < 4; j++) ring.push(0, 0, 0);
      rings.push(ring);
      meta.push(t);
    }
    m.loft(rings, {
      attr: (k, j, a, b) => {
        a[0] = VPART.LINE;
        a[1] = l;
        a[2] = meta[k];
        a[3] = (Math.max(0, j) / 4) * TAU + Math.PI / 4;
        b[0] = VREG.ROPE;
        b[1] = 0;
        b[2] = g;
        b[3] = 1;
      },
    });
  }
}

/** The long whip, standing upright in its socket by the driver's right hand. */
function whip(m, base) {
  m.setA(VPART.WHIP, 0, 0, 0).setB(VREG.WOOD, 0, VGROUP.WHIP, 1);
  const pts = [];
  const rad = [];
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    pts.push([base[0] - 0.05 * t, base[1] + t * 1.75, base[2] + 0.12 * t - 0.25 * t * t * t]);
    rad.push(lerp(0.014, 0.004, t));
  }
  const s0 = m.count;
  m.tube(pts, rad, 5, { capStart: true });
  m.transform(s0, (p, n, a) => {
    a[1] = Math.max(0, (p[1] - base[1]) / 1.75);
  });
  // the lash hangs from the tip
  const tip = pts[pts.length - 1];
  const lash = [];
  for (let k = 0; k <= 5; k++) {
    const t = k / 5;
    lash.push([tip[0], tip[1] - t * 0.7, tip[2] + 0.06 * Math.sin(t * 3)]);
  }
  m.setB(VREG.ROPE, 0, VGROUP.WHIP, 1);
  const s1 = m.count;
  m.tube(lash, 0.004, 3);
  m.transform(s1, (p, n, a) => {
    a[0] = VPART.WHIP;
    a[1] = 1;
  });
}

/** A carriage lamp: black body, brass top, glass front and sides (lit at dusk). */
function lamp(m, x, y, z, detail) {
  m.setB(VREG.LEATHER, 0, 0, 1);
  m.box(x, y, z, 0.055, 0.09, 0.055);
  m.setB(VREG.GLASS, 0, 0, 1);
  m.box(x, y + 0.01, z + 0.002, 0.058, 0.065, 0.058);
  m.setB(VREG.BRASS, 0, 0, 1);
  m.ellipsoid([x, y + 0.105, z], 0.06, 0.035, 0.06, detail ? 8 : 6, 3);
  m.ellipsoid([x, y + 0.15, z], 0.02, 0.025, 0.02, 6, 3);
  m.beam([x, y - 0.09, z], [x * 0.85, y - 0.22, z - 0.05], 0.02, 0.02);
}

/* ----------------------------------------------------------------------------------- undercarriage */

/** Axles, springs, perch, front unit with shafts and pole, wheels. */
function running(m, T, detail) {
  const WB = T.wheelbase;
  const tr = T.track / 2;
  // rear axle and its springs (chassis, B)
  m.setA(VPART.CHASSIS).setB(VREG.IRON, 0, 0, 1);
  m.beam([-tr + 0.08, T.rRear, 0], [tr - 0.08, T.rRear, 0], 0.06, 0.06);
  for (const s of [1, -1]) ellipticSpring(m, s * 0.52, T.rRear + 0.03, T.rRear + 0.24, 0, 0.42);
  // perch from the rear axle to the fifth wheel
  m.setB(VREG.WHEEL, 0, 0, 1);
  m.beam([0, T.rRear + 0.02, -0.1], [0, T.rFront + 0.25, WB - 0.25], 0.08, 0.08);
  m.setB(VREG.IRON, 0, 0, 1);
  m.torus([0, T.rFront + 0.27, WB], [1, 0, 0], [0, 0, 1], 0.33, 0.018, detail ? 18 : 10, 4);
  // rear wheels
  for (const s of [1, -1]) wheel(m, s * tr, 0, T.rRear, T.spokesRear, 0, s, detail);
  // front unit (A): axle, springs, fifth wheel, splinter bar, swingletrees
  m.setA(VPART.FRONT).setB(VREG.IRON, 0, 0, 1);
  m.beam([-tr + 0.08, T.rFront, 0], [tr - 0.08, T.rFront, 0], 0.06, 0.06);
  for (const s of [1, -1]) ellipticSpring(m, s * 0.45, T.rFront + 0.03, T.rFront + 0.22, 0, 0.32);
  m.torus([0, T.rFront + 0.24, 0], [1, 0, 0], [0, 0, 1], 0.33, 0.018, detail ? 18 : 10, 4);
  m.setB(VREG.WHEEL, 0, 0, 1);
  // the futchells: beams from the axle forward to the splinter bar
  for (const s of [1, -1]) m.beam([s * 0.2, T.rFront + 0.02, -0.25], [s * 0.18, 0.7, 0.62], 0.05, 0.06);
  front(m, T, detail);
  for (const s of [1, -1]) wheel(m, s * tr, 0, T.rFront, T.spokesFront, 1, s, detail);
}

/** Shafts (single) or pole (pair), swingletrees: in the front unit A. */
function front(m, T, detail) {
  const h = T.hitch;
  const sw = T.trace;
  // single: swingletree and shafts
  m.setA(VPART.FRONT).setB(VREG.WHEEL, 0, VGROUP.SINGLE, 1);
  m.beam([-sw[0] - 0.04, sw[1], sw[2]], [sw[0] + 0.04, sw[1], sw[2]], 0.05, 0.05);
  m.setB(VREG.IRON, 0, VGROUP.SINGLE, 1);
  for (const s of [1, -1]) m.ellipsoid([s * sw[0], sw[1], sw[2]], 0.02, 0.02, 0.02, 4, 3);
  m.setB(VREG.WHEEL, 0, VGROUP.SINGLE, 1);
  for (const s of [1, -1]) {
    curve(
      m,
      [
        [s * 0.4, 0.62, 0.35],
        [s * 0.47, 0.9, h - 0.9],
        [s * 0.46, 1.1, h - 0.1],
        [s * 0.44, 1.18, h + 0.62],
      ],
      0.028,
      detail ? 6 : 4,
      detail ? 3 : 2,
    );
    m.setB(VREG.BRASS, 0, VGROUP.SINGLE, 1);
    m.ellipsoid([s * 0.44, 1.18, h + 0.64], 0.032, 0.032, 0.032, 6, 3);
    m.setB(VREG.WHEEL, 0, VGROUP.SINGLE, 1);
  }
  // pair: splinter bar, two swingletrees and the pole
  m.setB(VREG.WHEEL, 0, VGROUP.PAIR, 1);
  const px = T.pairX;
  m.beam([-px - 0.35, sw[1] - 0.04, sw[2] - 0.1], [px + 0.35, sw[1] - 0.04, sw[2] - 0.1], 0.06, 0.06);
  for (const s of [1, -1]) m.beam([s * px - 0.32, sw[1], sw[2]], [s * px + 0.32, sw[1], sw[2]], 0.045, 0.045);
  curve(
    m,
    [
      [0, 0.62, 0.3],
      [0, 0.8, h - 0.6],
      [0, 1.08, h + 0.85],
    ],
    0.04,
    detail ? 6 : 4,
    3,
  );
  m.setB(VREG.BRASS, 0, VGROUP.PAIR, 1);
  m.ellipsoid([0, 1.09, h + 0.88], 0.045, 0.045, 0.06, 6, 3);
}

/* -------------------------------------------------------------------------------------------- types */

function buildLandau(m, T, detail) {
  running(m, T, detail);
  // the tub: rear seat over the rear axle, a low door between the wheels, the front seat facing back
  m.setA(VPART.BODY);
  tub(m, [
    [-0.78, 1.05, 1.45, 0.36, 0.5],
    [-0.7, 0.9, 1.6, 0.5, 0.64],
    [-0.5, 0.8, 1.58, 0.58, 0.7],
    [-0.25, 0.76, 1.38, 0.6, 0.71],
    [0.0, 0.74, 1.2, 0.6, 0.7],
    [0.35, 0.72, 1.12, 0.58, 0.68],
    [0.75, 0.72, 1.14, 0.56, 0.66],
    [1.08, 0.74, 1.26, 0.54, 0.63],
    [1.25, 0.8, 1.34, 0.5, 0.58],
  ], { velvetY: 0.95 });
  // seats
  cushion(m, 0, 0.95, -0.28, 0.6, 0.08, 0.26);
  cushion(m, 0, 0.93, 0.98, 0.52, 0.07, 0.2);
  // the box: an iron frame from the front of the tub up to the driver's seat over the front wheels
  m.setB(VREG.IRON, 0, 0, 1);
  for (const s of [1, -1]) {
    m.beam([s * 0.45, 0.9, 1.22], [s * 0.35, 1.25, 1.65], 0.04, 0.04);
    m.beam([s * 0.35, 0.82, 1.22], [s * 0.3, 0.72, 1.62], 0.04, 0.04);
  }
  m.setB(VREG.PAINT, 0, 0, 1);
  m.box(0, 1.25, 1.82, 0.36, 0.04, 0.24);
  cushion(m, 0, 1.33, 1.82, 0.34, 0.06, 0.22, VREG.LEATHER);
  // seat back rail
  m.setB(VREG.IRON, 0, 0, 1);
  m.beam([-0.34, 1.33, 1.6], [-0.34, 1.55, 1.58], 0.025, 0.025);
  m.beam([0.34, 1.33, 1.6], [0.34, 1.55, 1.58], 0.025, 0.025);
  m.setB(VREG.LEATHER, 0, 0, 1);
  m.beam([-0.36, 1.53, 1.58], [0.36, 1.53, 1.58], 0.05, 0.1);
  // footboard and dashboard (leather over an iron frame)
  m.setB(VREG.PAINT, 0, 0, 1);
  m.beam([-0.36, 0.98, 2.22], [0.36, 0.98, 2.22], 0.64, 0.03, [0, 1, 0]);
  m.setB(VREG.LEATHER, 0, 0, 1);
  const dash = [];
  for (const [y, z] of [
    [0.98, 2.53],
    [1.12, 2.58],
    [1.28, 2.57],
    [1.36, 2.53],
  ]) {
    const ring = [];
    for (const x of [-0.38, -0.2, 0, 0.2, 0.38]) ring.push(x, y, z);
    dash.push(ring);
  }
  m.loft(dash, { closed: false });
  m.loft(dash, { closed: false, flip: true });
  // step irons
  m.setB(VREG.IRON, 0, 0, 1);
  for (const s of [1, -1]) {
    m.beam([s * 0.6, 0.76, 0.5], [s * 0.74, 0.5, 0.52], 0.02, 0.02);
    m.box(s * 0.76, 0.49, 0.52, 0.06, 0.01, 0.09);
  }
  // lamps by the box
  for (const [x, y, z] of T.lamps) for (const s of [1, -1]) lamp(m, s * x, y, z, detail);
  // the hood: down (folded behind the rear seat) or up (over the rear seat)
  hood(m, detail);
}

function hood(m, detail) {
  const N = detail ? 14 : 8;
  // down: a thick folded roll behind the rear seat back
  m.setA(VPART.BODY).setB(VREG.LEATHER, 0, VGROUP.HOOD_DOWN, 1);
  for (const [dz, dy, r] of [
    [-0.86, 1.6, 0.11],
    [-0.8, 1.68, 0.09],
  ]) {
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const x = lerp(-0.62, 0.62, k / 6);
      pts.push([x, dy - 0.04 * Math.pow(Math.abs(x) / 0.62, 4), dz]);
    }
    m.tube(pts, r, N, { capStart: true, capEnd: true });
  }
  // the hood joints: brass S-irons on the sides
  m.setB(VREG.BRASS, 0, VGROUP.HOOD_DOWN, 1);
  for (const s of [1, -1]) m.beam([s * 0.71, 1.4, -0.55], [s * 0.72, 1.62, -0.8], 0.02, 0.03);
  // up: a shell over the rear seat on four bows
  m.setB(VREG.LEATHER, 0, VGROUP.HOOD_UP, 1);
  const bows = [
    [-0.82, 1.5, 2.15, -0.05],
    [-0.62, 1.55, 2.28, 0.0],
    [-0.32, 1.45, 2.3, 0.06],
    [0.02, 1.32, 2.22, 0.14],
  ];
  const rings = [];
  for (const [z, ys, yt, lean] of bows) {
    const ring = [];
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI;
      const x = Math.cos(a) * 0.7;
      const y = ys + (yt - ys) * Math.sin(a);
      ring.push(x, y, z + lean * Math.sin(a));
    }
    rings.push(ring);
  }
  m.loft(rings, { closed: false });
  m.loft(rings, { closed: false, flip: true });
  // the back curtain of the hood
  const back = rings[0];
  const c0 = m.count;
  for (let j = 0; j <= N; j++) m.vertex(back[j * 3], back[j * 3 + 1], back[j * 3 + 2], 0, 0, -1);
  m.vertex(0, 1.5, -0.84, 0, 0, -1);
  for (let j = 0; j < N; j++) {
    m.tri(c0 + N + 1, c0 + j + 1, c0 + j);
    m.tri(c0 + N + 1, c0 + j, c0 + j + 1);
  }
  m.setB(VREG.BRASS, 0, VGROUP.HOOD_UP, 1);
  for (const s of [1, -1]) m.beam([s * 0.71, 1.4, -0.55], [s * 0.7, 1.52, -0.05], 0.02, 0.03);
}

function buildCoach(m, T, detail) {
  running(m, T, detail);
  const N = detail ? 16 : 10;
  // the body: closed sections along z, curved underneath, slightly bowed sides
  m.setA(VPART.BODY).setB(VREG.PAINT, 0, 0, 1);
  const st = [
    // z, bottom y, waist y, roof y, half width at bottom, waist, roof
    [-0.62, 1.32, 1.6, 2.4, 0.4, 0.66, 0.64],
    [-0.55, 1.08, 1.58, 2.5, 0.56, 0.74, 0.7],
    [-0.35, 0.96, 1.56, 2.55, 0.6, 0.76, 0.71],
    [0.2, 0.93, 1.55, 2.57, 0.6, 0.77, 0.72],
    [0.9, 0.93, 1.55, 2.57, 0.6, 0.77, 0.72],
    [1.38, 0.98, 1.56, 2.53, 0.58, 0.75, 0.7],
    [1.52, 1.18, 1.58, 2.46, 0.5, 0.72, 0.66],
    [1.56, 1.4, 1.6, 2.38, 0.38, 0.66, 0.62],
  ];
  const rings = st.map(([z, yb, yw, yr, wb, ww, wr]) => {
    const ring = [];
    for (let j = 0; j < N; j++) {
      const a = (j / N) * TAU; // 0 = top
      const c = Math.cos(a);
      const s = Math.sin(a);
      let y;
      let w;
      if (c >= 0) {
        // upper half: from the waist to the roof, nearly straight sides
        const t = Math.pow(c, 0.25);
        y = lerp(yw, yr, t);
        w = lerp(ww, wr * 0.98, Math.pow(c, 3));
      } else {
        const t = Math.pow(-c, 0.6);
        y = lerp(yw, yb, t);
        w = lerp(ww, wb, Math.pow(-c, 1.6));
      }
      ring.push(Math.sign(s) * w * Math.pow(Math.abs(s), 0.3), y, z);
    }
    return ring;
  });
  m.loft(rings, { capStart: true, capEnd: true, flip: true });
  // windows: door windows on the sides, the front and back lights
  m.setB(VREG.WINDOW, 0, 0, 1);
  for (const s of [1, -1]) {
    const x = s * 0.78;
    const P = [
      [x, 1.68, 0.25],
      [x, 1.68, 0.85],
      [x, 2.28, 0.85],
      [x, 2.28, 0.25],
    ];
    if (s > 0) m.face(P[0], P[1], P[2], P[3]);
    else m.face(P[1], P[0], P[3], P[2]);
    // side quarter lights
    const Q = [
      [x * 0.985, 1.75, -0.4],
      [x * 0.985, 1.75, 0.08],
      [x * 0.985, 2.25, 0.08],
      [x * 0.985, 2.25, -0.4],
    ];
    if (s > 0) m.face(Q[0], Q[1], Q[2], Q[3]);
    else m.face(Q[1], Q[0], Q[3], Q[2]);
  }
  m.face([0.5, 1.72, 1.565], [-0.5, 1.72, 1.565], [-0.5, 2.25, 1.555], [0.5, 2.25, 1.555]);
  m.face([-0.32, 1.85, -0.625], [0.32, 1.85, -0.625], [0.32, 2.22, -0.62], [-0.32, 2.22, -0.62]);
  // gilt mouldings round the windows, the doors and the waist
  m.setB(VREG.TRIM, 0, 0, 1);
  for (const s of [1, -1]) {
    const x = s * 0.785;
    const frame = (z0, z1, y0, y1) => {
      m.beam([x, y0, z0], [x, y0, z1], 0.025, 0.03);
      m.beam([x, y1, z0], [x, y1, z1], 0.025, 0.03);
      m.beam([x, y0, z0], [x, y1, z0], 0.025, 0.03);
      m.beam([x, y0, z1], [x, y1, z1], 0.025, 0.03);
    };
    frame(0.22, 0.88, 1.66, 2.3);
    frame(0.18, 0.92, 1.0, 1.52);
    frame(-0.42, 0.1, 1.73, 2.27);
    // waist rail along the whole side
    m.beam([x * 0.99, 1.56, -0.55], [x * 0.99, 1.56, 1.45], 0.03, 0.035);
    // door handle
    m.setB(VREG.BRASS, 0, 0, 1);
    m.beam([x * 1.01, 1.5, 0.8], [x * 1.01, 1.5, 0.7], 0.02, 0.02);
    m.setB(VREG.TRIM, 0, 0, 1);
  }
  // roof rail and the crown finials (gilt)
  for (const s of [1, -1]) m.beam([s * 0.68, 2.57, -0.5], [s * 0.68, 2.57, 1.42], 0.04, 0.04);
  m.beam([-0.68, 2.57, -0.5], [0.68, 2.57, -0.5], 0.04, 0.04);
  m.beam([-0.68, 2.57, 1.42], [0.68, 2.57, 1.42], 0.04, 0.04);
  for (const [x, z] of [
    [0.66, -0.48],
    [-0.66, -0.48],
    [0.66, 1.4],
    [-0.66, 1.4],
  ]) {
    m.ellipsoid([x, 2.64, z], 0.045, 0.06, 0.045, 8, 4);
    m.ellipsoid([x, 2.71, z], 0.02, 0.03, 0.02, 6, 3);
  }
  // the crown on the middle of the roof
  m.torus([0, 2.62, 0.45], [1, 0, 0], [0, 0, 1], 0.12, 0.02, 12, 4);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    m.beam([Math.cos(a) * 0.12, 2.62, 0.45 + Math.sin(a) * 0.12], [Math.cos(a) * 0.04, 2.77, 0.45 + Math.sin(a) * 0.04], 0.02, 0.02);
  }
  m.ellipsoid([0, 2.8, 0.45], 0.04, 0.04, 0.04, 6, 4);
  // the coachman's box over the front axle, with a hammercloth (velvet with a gold fringe)
  m.setB(VREG.PAINT, 0, 0, 1);
  m.box(0, 1.55, 1.95, 0.42, 0.3, 0.3);
  m.setB(VREG.VELVET, 0, 0, 1);
  m.box(0, 1.6, 1.95, 0.47, 0.32, 0.35);
  m.setB(VREG.TRIM, 0, 0, 1);
  m.box(0, 1.29, 1.95, 0.48, 0.035, 0.36);
  cushion(m, 0, 1.96, 2.0, 0.4, 0.05, 0.22, VREG.VELVET);
  m.setB(VREG.PAINT, 0, 0, 1);
  m.beam([-0.4, 1.53, 2.5], [0.4, 1.53, 2.5], 0.36, 0.03, [0, 0.93, -0.36]); // (the footboard, rising forward)
  m.setB(VREG.IRON, 0, 0, 1);
  for (const s of [1, -1]) m.beam([s * 0.35, 1.25, 1.7], [s * 0.3, 0.9, 2.1], 0.04, 0.04);
  // footman's board at the back
  m.setB(VREG.PAINT, 0, 0, 1);
  m.box(0, 1.08, -0.78, 0.5, 0.025, 0.14);
  m.setB(VREG.IRON, 0, 0, 1);
  for (const s of [1, -1]) m.beam([s * 0.45, 1.08, -0.74], [s * 0.4, T.rRear + 0.25, -0.1], 0.03, 0.03);
  // C-springs behind the rear axle carrying the body on leather braces
  for (const s of [1, -1]) {
    m.setB(VREG.IRON, 0, 0, 1);
    curve(m, [
      [s * 0.62, T.rRear + 0.2, -0.05],
      [s * 0.64, T.rRear + 0.25, -0.45],
      [s * 0.65, T.rRear + 0.6, -0.62],
      [s * 0.64, T.rRear + 0.95, -0.5],
      [s * 0.63, T.rRear + 0.98, -0.32],
    ], 0.03, 5, 3);
    m.setB(VREG.LEATHER, 0, 0, 1);
    m.beam([s * 0.63, T.rRear + 0.98, -0.32], [s * 0.6, 1.0, -0.1], 0.05, 0.02);
  }
  // lamps at the front corners
  for (const [x, y, z] of T.lamps) for (const s of [1, -1]) lamp(m, s * x, y, z, detail);
  // a step under each door
  m.setB(VREG.IRON, 0, 0, 1);
  for (const s of [1, -1]) {
    m.beam([s * 0.62, 0.95, 0.55], [s * 0.72, 0.6, 0.55], 0.02, 0.02);
    m.box(s * 0.74, 0.58, 0.55, 0.07, 0.01, 0.1);
  }
}

function buildSleigh(m, T, detail) {
  const WB = T.wheelbase;
  // runners curling up at the front (B, chassis)
  m.setA(VPART.CHASSIS).setB(VREG.IRON, 0, 0, 1);
  for (const s of [1, -1]) {
    curve(m, [
      [s * 0.52, 0.1, -1.3],
      [s * 0.52, 0.03, -1.1],
      [s * 0.52, 0.025, 0.0],
      [s * 0.52, 0.03, 0.85],
      [s * 0.5, 0.2, 1.25],
      [s * 0.48, 0.55, 1.42],
      [s * 0.46, 0.75, 1.3],
      [s * 0.45, 0.72, 1.18],
    ], 0.022, 5, 3);
    // stanchions from the runner to the body
    m.setB(VREG.WOOD, 0, 0, 1);
    for (const z of [-0.95, -0.25, 0.45]) m.beam([s * 0.52, 0.04, z], [s * 0.5, 0.36, z], 0.03, 0.03);
    m.setB(VREG.IRON, 0, 0, 1);
  }
  // the tub: a high rounded back, low sides, a curled dash
  m.setA(VPART.BODY);
  tub(m, [
    [-1.12, 0.62, 1.22, 0.32, 0.42],
    [-1.02, 0.42, 1.36, 0.44, 0.6],
    [-0.8, 0.36, 1.3, 0.5, 0.66],
    [-0.5, 0.35, 1.0, 0.52, 0.66],
    [-0.15, 0.35, 0.86, 0.52, 0.64],
    [0.3, 0.35, 0.84, 0.5, 0.6],
    [0.7, 0.36, 0.98, 0.48, 0.56],
    [1.04, 0.39, 1.16, 0.45, 0.51],
    [1.27, 0.48, 1.3, 0.38, 0.44],
  ], { velvetY: 0.5 });
  cushion(m, 0, 0.66, -0.58, 0.55, 0.08, 0.3);
  // driver's bench at the front
  m.setB(VREG.PAINT, 0, 0, 1);
  m.box(0, 0.8, 0.5, 0.42, 0.06, 0.2);
  cushion(m, 0, 0.94, 0.5, 0.38, 0.05, 0.18);
  // fur rug over the passengers' knees
  m.setB(VREG.FUR, 0, VGROUP.RUG, 1);
  const rug = [];
  for (const [y, z] of [
    [0.82, -0.34],
    [0.86, -0.1],
    [0.7, 0.1],
    [0.45, 0.16],
  ]) {
    const ring = [];
    for (const x of [-0.58, -0.3, 0, 0.3, 0.58]) ring.push(x, y + 0.04 * Math.cos(x * 6), z);
    rug.push(ring);
  }
  m.loft(rug, { closed: false });
  m.loft(rug, { closed: false, flip: true });
  // front unit: shafts and the arch over the horse's neck (дуга), a bell under it
  m.setA(VPART.FRONT).setB(VREG.WHEEL, 0, 0, 1);
  const h = T.hitch;
  for (const s of [1, -1]) {
    curve(m, [
      [s * 0.42, 0.42, 0.0],
      [s * 0.47, 0.8, h - 0.9],
      [s * 0.46, 1.05, h - 0.1],
      [s * 0.44, 1.12, h + 0.6],
    ], 0.03, detail ? 6 : 4, 3);
  }
  m.setB(VREG.PAINT, 0, 0, 1);
  const arch = [];
  for (let k = 0; k <= 10; k++) {
    const a = (k / 10) * Math.PI;
    arch.push([Math.cos(a) * 0.46, 1.12 + Math.sin(a) * 1.15, h + 0.58 - Math.sin(a) * 0.08]);
  }
  m.tube(arch, [0.03, 0.035, 0.04, 0.045, 0.05, 0.05, 0.05, 0.045, 0.04, 0.035, 0.03], 6, { capStart: true, capEnd: true });
  m.setB(VREG.TRIM, 0, 0, 1);
  const archT = arch.map(([x, y, z]) => [x * 1.0, y + 0.0, z + 0.052]);
  m.tube(archT.slice(2, 9), 0.012, 4);
  m.setB(VREG.BRASS, 0, 0, 1);
  m.ellipsoid([0, 2.12, h + 0.5], 0.05, 0.06, 0.05, 8, 4);
  m.ellipsoid([0, 2.2, h + 0.5], 0.012, 0.03, 0.012, 4, 3);
  void WB;
}

/**
 * Build one carriage type.
 * @param {number} type `VTYPE`
 * @param {{detail?: boolean}} [o] detail: the near model (false: the cheap far one)
 * @returns {{vertices: Float32Array, indices: Uint16Array|Uint32Array, count: number, triangles: number}}
 */
export function buildVehicle(type, o = {}) {
  const detail = o.detail !== false;
  const T = TYPES[type];
  const m = new MeshBuilder();
  m.far = !detail;
  if (type === VTYPE.LANDAU) buildLandau(m, T, detail);
  else if (type === VTYPE.COACH) buildCoach(m, T, detail);
  else buildSleigh(m, T, detail);
  // the driver on the box, his whip
  person(m, { at: T.seat, facing: 1, driver: true, part: VPART.BODY, group: VGROUP.DRIVER, detail, drop: type === VTYPE.COACH ? 0.5 : 0.4 });
  whip(m, [T.seat[0] - 0.26, T.seat[1] + 0.05, T.seat[2] + 0.18]);
  // passengers
  T.pass.forEach((p, i) => {
    person(m, { at: p.slice(0, 3), facing: p[3], driver: false, part: VPART.BODY, group: VGROUP.PASS0 + i, index: i, detail, drop: type === VTYPE.SLEIGH ? 0.3 : 0.32 });
  });
  lines(m, detail);
  return m.finish();
}

/**
 * Where a horse stands in the front unit A: the middle of its body `[x, z]`, for horse `h` of `n` (1 or 2).
 */
export function horseSpot(type, n, h, out = [0, 0]) {
  const T = TYPES[type];
  out[0] = n === 2 ? (h === 0 ? T.pairX : -T.pairX) : 0;
  out[1] = T.hitch;
  return out;
}

/**
 * The swingletree end for horse `h` (of `n`), side `s` (+1 left / -1 right), in A.
 * @returns {number[]} [x, y, z]
 */
export function tracePoint(type, n, h, s, out = [0, 0, 0]) {
  const T = TYPES[type];
  if (n === 2) {
    const hx = h === 0 ? T.pairX : -T.pairX;
    out[0] = hx + s * 0.28;
  } else out[0] = s * T.trace[0];
  out[1] = T.trace[1];
  out[2] = T.trace[2];
  return out;
}
