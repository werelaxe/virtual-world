/**
 * Sculpture (docs/style/landmarks.md §1.4): a parametric human figure in a pose with drapery and attributes,
 * wings, horses and riders, lions, sphinxes, winged lions, eagles, vases, trophies, wreaths, garlands, a chariot
 * group and bas-relief panels. Built from capsules, ellipsoids and lathes: readable at 30 m, honest at 5 m.
 *
 * Every creature stands on the origin of the current frame and faces +z. Sizes are metres. The current material
 * is used (set `M.bronze`, `M.patina`, `M.gold`, `M.marble` first). Near = full; mid = about a quarter of the
 * triangles; far = a silhouette of a few boxes. Put a crowd of roof statues in `g.withLod('mid', ...)`.
 */
import { box, lathe, ball, capsule, cyl, torus, tube, extrude } from './solids.js';


const DEG = Math.PI / 180;

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function add(a, d, l) {
  return [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l];
}
/** Rotate direction `d` by `deg` towards the direction `b0` (made perpendicular to `d`). */
function bend(d, b0, deg) {
  const k = b0[0] * d[0] + b0[1] * d[1] + b0[2] * d[2];
  const b = norm([b0[0] - k * d[0], b0[1] - k * d[1], b0[2] - k * d[2]]);
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  return norm([d[0] * c + b[0] * s, d[1] * c + b[1] * s, d[2] * c + b[2] * s]);
}

function limb(g, a, b, ra, rb) {
  capsule(g, a, b, ra, rb, { segments: g.seg(7, 5, 4), rings: g.near ? 2 : 1 });
}

/** Named poses of `figure`. Arms: `[raise, out, elbow]`, legs: `[forward, knee, out]`, degrees. */
export const POSES = Object.freeze({
  stand: { armR: [8, 80, 12], armL: [8, 80, 12], legR: [0, 0, 3], legL: [0, 0, 3] },
  contrapposto: { armR: [20, 40, 35], armL: [10, 80, 15], legR: [0, 0, 3], legL: [14, 22, 6], twist: 8 },
  /** Right arm raised to the sky, left holding a staff: the angel of the Alexander Column. */
  pointUp: { armR: [165, 30, 12], armL: [55, 25, 50], legR: [0, 0, 3], legL: [8, 12, 5], bow: 22 },
  blessing: { armR: [100, 20, 55], armL: [30, 50, 60], legR: [0, 0, 3], legL: [8, 12, 4] },
  orant: { armR: [120, 70, 40], armL: [120, 70, 40], legR: [0, 0, 3], legL: [0, 0, 3] },
  /** Both arms up carrying a load: atlantes. */
  atlas: { armR: [150, 60, 95], armL: [150, 60, 95], legR: [6, 10, 4], legL: [-4, 4, 4], bow: 25, lean: 8 },
  stride: { armR: [40, 10, 25], armL: [-25, 10, 15], legR: [-18, 8, 3], legL: [28, 25, 3], lean: 6 },
  /** Arm stretched forward with a wreath: Victory, Glory. */
  victory: { armR: [100, 15, 8], armL: [25, 60, 30], legR: [-8, 4, 3], legL: [16, 18, 3], lean: 5 },
  trumpet: { armR: [95, 10, 120], armL: [20, 70, 20], legR: [0, 0, 3], legL: [10, 14, 4], bow: -12 },
  /** Astride a horse. */
  ride: { armR: [35, 20, 60], armL: [35, 20, 60], legR: [55, 70, 24], legL: [55, 70, 24] },
  /** Rider with the right arm stretched out: the Bronze Horseman. */
  command: { armR: [80, 70, 5], armL: [35, 20, 60], legR: [55, 70, 24], legL: [55, 70, 24], look: -15 },
  sit: { armR: [20, 30, 70], armL: [20, 30, 70], legR: [85, 85, 6], legL: [85, 85, 6] },
  /** Charioteer holding reins. */
  drive: { armR: [60, 15, 30], armL: [60, 15, 30], legR: [0, 0, 5], legL: [10, 10, 5], lean: 4 },
});

function holdItem(g, item, hand, foot, H, side) {
  const it = typeof item === 'string' ? { type: item } : item;
  const type = it.type;
  g.push();
  if (it.mat) g.mat(it.mat);
  const r = H * 0.011;
  if (type === 'cross' || type === 'staff' || type === 'spear' || type === 'banner') {
    // a pole standing on the ground beside the figure, passing through the hand
    const top = foot + (it.h || 1.5) * H;
    const base = [hand[0] + side * H * 0.02, foot, hand[2] + H * 0.02];
    capsule(g, base, [hand[0], top, hand[2]], r * 1.3, r * 1.1, { segments: g.seg(6, 4, 3), caps: false, flatCaps: true });
    if (type === 'cross') {
      const cw = (it.w || 0.3) * H, t = r * 2.6;
      box(g, { w: cw, h: t, d: t, x: hand[0], y: top - cw * 0.42, z: hand[2] });
      box(g, { w: t, h: cw * 0.6, d: t, x: hand[0], y: top - cw * 0.6, z: hand[2] });
    } else if (type === 'spear') {
      lathe(g, { profile: [[r * 1.2, 0], [r * 3, H * 0.03], [0, H * 0.14]], x: hand[0], y: top, z: hand[2], sides: 4 });
    } else if (type === 'banner') {
      const bw = H * 0.4, bh = H * 0.3;
      g.quad([hand[0], top - bh, hand[2]], [hand[0] + side * bw, top - bh * 1.1, hand[2] - bw * 0.2], [hand[0] + side * bw, top - bh * 0.1, hand[2] - bw * 0.2], [hand[0], top, hand[2]]);
      g.quad([hand[0] + side * bw, top - bh * 1.1, hand[2] - bw * 0.2], [hand[0], top - bh, hand[2]], [hand[0], top, hand[2]], [hand[0] + side * bw, top - bh * 0.1, hand[2] - bw * 0.2]);
    }
  } else if (type === 'sword') {
    const len = (it.h || 0.5) * H, dir = it.up ? 1 : -1;
    box(g, { w: r * 1.6, h: len, d: r * 0.8, x: hand[0], y: dir > 0 ? hand[1] : hand[1] - len, z: hand[2] });
    box(g, { w: r * 9, h: r * 1.4, d: r * 1.4, x: hand[0], y: hand[1] - r * 0.7, z: hand[2] });
  } else if (type === 'wreath') {
    g.at(hand[0], hand[1] + H * 0.06, hand[2] + H * 0.02).rotX(-(it.tilt || 20));
    wreath(g, { r: H * 0.075, thick: H * 0.016 });
  } else if (type === 'trumpet') {
    const len = (it.h || 0.45) * H;
    g.at(hand[0], hand[1], hand[2]).rotX(80);
    lathe(g, { profile: [[r, -len * 0.25], [r * 1.2, len * 0.55], [r * 4.5, len * 0.75]], segments: g.seg(8, 5, 4) });
  } else if (type === 'torch') {
    const len = (it.h || 0.3) * H;
    lathe(g, { profile: [[r, 0], [r * 2.4, len], [r * 1.6, len * 1.05], [0, len * 1.4]], x: hand[0], y: hand[1] - len * 0.3, z: hand[2], segments: g.seg(6, 4, 3) });
  } else if (type === 'shield') {
    g.at(hand[0] + side * H * 0.03, hand[1] + H * 0.04, hand[2]).rotZ(-side * 90);
    lathe(g, { profile: [[H * 0.14, 0], [H * 0.12, H * 0.02], [0, H * 0.035]], segments: g.seg(12, 8, 6), capBottom: true });
  } else if (type === 'branch') {
    const len = (it.h || 0.45) * H;
    tube(g, { path: [[hand[0], hand[1] - len * 0.2, hand[2]], [hand[0] + side * len * 0.1, hand[1] + len * 0.4, hand[2] + len * 0.1], [hand[0] + side * len * 0.3, hand[1] + len * 0.8, hand[2] + len * 0.15]], radii: [r, r * 2.6, r * 0.6], segments: 4 });
  }
  g.pop();
}

/**
 * A human figure, `h` metres tall, standing on the origin and facing +z.
 *
 * - `pose`: a name from `POSES` or an object: `lean` (torso forward), `twist` (shoulders against hips), `bow`
 *   (head down), `look` (head turned), `armR` / `armL`: `[raise, out, elbow]` (raise 0 = hanging, 90 = level,
 *   180 = straight up; out 0 = forwards, 90 = sideways), `legR` / `legL`: `[forward, knee, out]`. A partial
 *   object overrides the named `base` pose: `{ base: 'stand', armR: [120, 20, 10] }`. Right and left are the
 *   figure's own (its right arm is on the viewer's left);
 * - `robe`: `'long'` (a gown to the ankles with folds; the default), `'short'` (tunic to the knees), `'none'`;
 *   `cloak: true` adds a cape down the back;
 * - `wings`: `true` or `{ span, raise, sweep }`, see `wings`; `halo: true`; `helmet: true`; `female: true`;
 * - `holdR` / `holdL`: `'cross' | 'staff' | 'spear' | 'banner' | 'sword' | 'wreath' | 'trumpet' | 'torch' |
 *   'shield' | 'branch'` or `{ type, h, w, mat }` (`h`, `w` in figure heights);
 * - `plinth`: height of a square block under the feet (in the current material).
 * Returns `{ handR, handL, head, top }` in the frame of the figure.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function figure(g, o = {}) {
  const H = o.h || 2;
  const pIn = typeof o.pose === 'string' ? POSES[o.pose] : o.pose;
  const P = { ...POSES.stand, ...(pIn && pIn.base ? POSES[pIn.base] : null), ...pIn };
  const robe = o.robe === undefined ? 'long' : o.robe;
  let y0 = 0;
  g.push();
  const m0 = g.m;
  if (o.plinth) {
    box(g, { w: H * 0.36, d: H * 0.36, h: o.plinth, open: 'b' });
    y0 = o.plinth;
    g.at(0, y0, 0);
  }
  const out = { handR: [0, 0, 0], handL: [0, 0, 0], head: [0, H * 0.93, 0], top: y0 + H };
  if (g.far) {
    // silhouette: a tapering body and a head
    lathe(g, { profile: [[H * 0.1, 0], [H * 0.085, H * 0.5], [H * 0.12, H * 0.8], [H * 0.04, H * 0.86]], sides: 4 });
    box(g, { w: H * 0.1, d: H * 0.1, h: H * 0.13, y: H * 0.86 });
    if (o.wings) wings(g, { h: H, ...(o.wings === true ? {} : o.wings) });
    g.pop();
    return out;
  }
  const fem = !!o.female;
  const hipY = H * 0.5, shW = H * (fem ? 0.11 : 0.128), hipW = H * (fem ? 0.092 : 0.082);
  // legs
  const legs = robe !== 'long';
  const footY = H * 0.035;
  for (const side of [-1, 1]) {
    const L = side < 0 ? P.legR : P.legL;
    const th = norm([side * Math.sin((L[2] || 0) * DEG), -Math.cos(L[0] * DEG) * Math.cos((L[2] || 0) * DEG), Math.sin(L[0] * DEG)]);
    const hip = [side * hipW, hipY, 0];
    const knee = add(hip, th, H * 0.235);
    // the knee folds back in the leg's own plane; a near-level thigh (sitting) is antiparallel to the fixed
    // backward hint, which would fold the shin up, so it takes the thigh turned 90° down about x instead
    const sh = bend(th, L[0] > 65 ? [0, -th[2], th[1]] : [0, 0.15, -1], L[1]);
    const ankle = add(knee, sh, H * 0.225);
    // keep the standing foot on the ground: feet never sink below it
    if (ankle[1] < footY) ankle[1] = footY;
    if (legs) {
      limb(g, hip, knee, H * 0.056, H * 0.042);
      limb(g, knee, ankle, H * 0.042, H * 0.028);
    }
    if (legs || robe === 'long') {
      // foot (peeps out from under a long robe)
      const fz = ankle[2] + H * 0.045;
      if (legs || ankle[1] <= footY + 1e-6) ball(g, { rx: H * 0.03, ry: H * 0.028, rz: H * 0.062, x: ankle[0], y: Math.max(H * 0.028, ankle[1] - H * 0.01), z: fz, segments: g.seg(6, 4), rings: g.seg(4, 3) });
    }
  }
  // robe below the waist
  if (robe === 'long' || robe === 'short') {
    const hem = robe === 'long' ? H * 0.03 : H * 0.27;
    const fl = robe === 'long' ? 1 : 0.8;
    const lead = Math.max(P.legR[0], P.legL[0]) * DEG; // the forward knee pushes the cloth out
    g.push().at(0, 0, Math.sin(lead) * H * 0.05).scale(1, 1, 0.78);
    lathe(g, {
      profile: [[H * 0.145 * fl, hem], [H * 0.13 * fl, hem + (hipY - hem) * 0.45], [hipW * 1.32, hipY], [H * (fem ? 0.075 : 0.085), H * 0.6]],
      segments: g.seg(14, 8),
      lobes: 7,
      lobeDepth: g.near ? 0.085 : 0.05,
      crease: 60,
    });
    g.pop();
  } else {
    ball(g, { rx: hipW * 1.25, ry: H * 0.07, rz: H * 0.075, y: hipY, segments: g.seg(8, 5), rings: g.seg(5, 3) });
  }
  // torso, arms and head lean and twist about the hips
  g.push().at(0, hipY, 0);
  if (P.lean) g.rotX(P.lean);
  if (P.twist) g.rotY(P.twist);
  const T = (y) => y - hipY;
  const segs = g.seg(9, 6);
  g.push().scale(1, 1, 0.66);
  lathe(g, {
    profile: [
      [hipW * 1.22, T(H * 0.5)], [H * (fem ? 0.07 : 0.082), T(H * 0.6)], [H * (fem ? 0.098 : 0.112), T(H * 0.72)], [shW * 0.97, T(H * 0.79)], [H * 0.05, T(H * 0.835)], [H * 0.032, T(H * 0.85)],
    ],
    segments: segs,
    crease: 70,
  });
  g.pop();
  // neck and head
  g.push().at(0, T(H * 0.84), 0);
  if (P.look) g.rotY(P.look);
  if (P.bow) g.rotX(P.bow);
  limb(g, [0, 0, 0], [0, H * 0.045, H * 0.005], H * 0.03, H * 0.028);
  ball(g, { rx: H * 0.047, ry: H * 0.062, rz: H * 0.055, y: H * 0.092, z: H * 0.008, segments: g.seg(10, 6), rings: g.seg(7, 4) });
  if (g.near) {
    // hair or helmet, and a nose so the head has a front
    ball(g, { rx: H * 0.051, ry: H * 0.056, rz: H * 0.056, y: H * 0.104, z: -H * 0.008, segments: 8, rings: 5 });
    box(g, { w: H * 0.012, h: H * 0.026, d: H * 0.016, y: H * 0.076, z: H * 0.062 });
  }
  if (o.helmet) {
    lathe(g, { profile: [[H * 0.056, H * 0.1], [H * 0.05, H * 0.15], [H * 0.02, H * 0.175], [0, H * 0.2]], segments: g.seg(8, 5) });
    if (g.near) box(g, { w: H * 0.012, h: H * 0.07, d: H * 0.13, y: H * 0.15, z: -H * 0.02 });
  }
  if (o.halo) {
    g.push().at(0, H * 0.1, -H * 0.05).rotX(90);
    torus(g, { R: H * 0.09, r: H * 0.006, segments: g.seg(14, 8), tube: 4 });
    g.pop();
  }
  out.head = g.point(0, H * 0.092, 0);
  g.pop();
  // arms
  const hands = {};
  for (const side of [-1, 1]) {
    const A = side < 0 ? P.armR : P.armL;
    const th = A[0] * DEG, ph = A[1] * DEG;
    const up = norm([side * Math.sin(th) * Math.sin(ph) + side * 0.04, -Math.cos(th), Math.sin(th) * Math.cos(ph)]);
    const sh = [side * shW, T(H * 0.805), 0];
    const el = add(sh, up, H * 0.17);
    const fo = bend(up, [-side * 0.35, 0.55, 0.8], A[2]);
    const wr = add(el, fo, H * 0.15);
    ball(g, { r: H * 0.043, x: sh[0], y: sh[1], z: 0, segments: g.seg(6, 4), rings: g.seg(4, 3) });
    limb(g, sh, el, H * 0.037, H * 0.03);
    limb(g, el, wr, H * 0.03, H * 0.022);
    const hand = add(wr, fo, H * 0.03);
    ball(g, { rx: H * 0.02, ry: H * 0.03, rz: H * 0.024, x: hand[0], y: hand[1], z: hand[2], segments: g.seg(6, 4), rings: g.seg(4, 3) });
    hands[side] = hand;
    const it = side < 0 ? o.holdR : o.holdL;
    if (it) {
      // the foot of a staff is on the ground of the figure: express it in the torso frame
      const ground = -hipY / Math.cos((P.lean || 0) * DEG);
      holdItem(g, it, hand, ground, H, side);
    }
  }
  out.handR = g.point(...hands[-1]);
  out.handL = g.point(...hands[1]);
  if (o.cloak) {
    g.push().at(0, 0, -H * 0.02).scale(1, 1, 0.7);
    lathe(g, {
      profile: [[H * 0.17, T(H * 0.2)], [H * 0.15, T(H * 0.5)], [shW * 1.08, T(H * 0.8)], [H * 0.05, T(H * 0.845)]],
      segments: g.seg(10, 6),
      start: 100,
      sweep: 160,
      lobes: 9,
      lobeDepth: 0.06,
      crease: 60,
    });
    g.pop();
  }
  if (o.wings) wings(g, { h: H, y: T(0), ...(o.wings === true ? {} : o.wings) });
  g.pop();
  g.pop();
  // the points were taken in the root frame: give them back in the caller's
  out.handR = g.local(out.handR, m0);
  out.handL = g.local(out.handL, m0);
  out.head = g.local(out.head, m0);
  return out;
}

const WING = [
  [0, 0.07], [0.22, 0.17], [0.55, 0.16], [0.84, 0.08], [1, -0.05], [0.9, -0.15], [0.8, -0.1], [0.71, -0.23], [0.58, -0.17], [0.48, -0.31],
  [0.35, -0.24], [0.24, -0.35], [0.12, -0.26], [0, -0.2],
];

/**
 * A pair of wings for a figure `h` tall (rooted at the shoulder blades of a figure standing on the origin).
 * `span`: length of one wing in figure heights (0.75); `raise`: angle of the wing above the horizontal (40;
 * −70 = folded down the back); `sweep`: how far the wings point backwards (35; 0 = straight out to the sides).
 * @param {import('./geo.js').Geo} g
 * @param {{h?: number, y?: number, span?: number, raise?: number, sweep?: number, root?: number[]}} o
 */
export function wings(g, o = {}) {
  const H = o.h || 2;
  const len = (o.span === undefined ? 0.75 : o.span) * H;
  const raise = o.raise === undefined ? 40 : o.raise, sw = o.sweep === undefined ? 35 : o.sweep;
  const root = o.root || [H * 0.045, (o.y || 0) + H * 0.76, -H * 0.055];
  const th = g.far ? 0.012 * H : 0.02 * H;
  const pts = (g.far ? [WING[0], WING[2], WING[4], WING[9], WING[13]] : g.mid ? WING.filter((_, i) => i % 2 === 0 || i === 13) : WING).map((p) => [p[0] * len, p[1] * len]);
  for (const side of [-1, 1]) {
    g.push().at(side * root[0], root[1], root[2]);
    if (side < 0) g.mirrorX();
    g.rotY(sw).rotZ(raise);
    extrude(g, { pts, z0: -th / 2, z1: th / 2 });
    if (g.near) {
      // a raised arm of the wing and a second row of feathers give it relief
      capsule(g, [0, len * 0.06, 0], [len * 0.8, len * 0.08, 0], th * 1.4, th * 0.6, { segments: 5, rings: 1 });
      extrude(g, { pts: pts.map((p) => [p[0] * 0.72, p[1] * 0.62 + len * 0.02]), z0: -th * 0.9, z1: th * 0.9 });
    }
    g.pop();
  }
  return g;
}

/** Named poses of `horse`: body pitch and the four legs `[upper, lower]` in degrees from the vertical (+ = forwards). */
export const HORSE_POSES = Object.freeze({
  stand: { pitch: 0, FL: [4, -4], FR: [-2, 2], HL: [4, -6], HR: [-4, 2] },
  walk: { pitch: 0, FL: [38, -52], FR: [-12, 6], HL: [-18, 10], HR: [16, -22], neck: 8 },
  trot: { pitch: 2, FL: [48, -70], FR: [-16, 4], HL: [-22, 6], HR: [26, -40], neck: 10 },
  /** Rearing on the hind legs: the Bronze Horseman, the Anichkov tamers. */
  rear: { pitch: 42, FL: [70, -110], FR: [48, -95], HL: [10, -14], HR: [-4, 0], neck: 18 },
  /** Half-rear: front hooves just off the ground. */
  prance: { pitch: 20, FL: [55, -90], FR: [20, -30], HL: [6, -8], HR: [-6, 2], neck: 14 },
});

/**
 * A horse, `h` metres high at the withers (a real horse 1.6; monuments 2.5 to 4), standing on the origin and
 * facing +z. `pose`: a name from `HORSE_POSES` or `{ pitch, FL, FR, HL, HR, neck }` (a partial object
 * overrides `base`). `tail`: `false` to leave it out. Returns `{ saddle, head, pitch }`: where a rider sits
 * (in the current frame).
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function horse(g, o = {}) {
  const h = o.h || 1.6;
  const pIn = typeof o.pose === 'string' ? HORSE_POSES[o.pose] : o.pose;
  const P = { ...HORSE_POSES.stand, ...(pIn && pIn.base ? HORSE_POSES[pIn.base] : null), ...pIn };
  const hipY = h * 0.66, hipZ = -h * 0.36;
  g.push();
  const m0 = g.m;
  // the whole animal turns about the hind hips when it rears; the hind legs stay under it
  g.at(0, hipY, hipZ).rotX(-(P.pitch || 0));
  const B = (y, z) => [0, y - hipY, z - hipZ];
  if (g.far) {
    box(g, { w: h * 0.3, h: h * 0.38, d: h * 0.95, y: h * 0.55 - hipY, z: -hipZ });
    box(g, { w: h * 0.16, h: h * 0.5, d: h * 0.22, y: h * 0.85 - hipY, z: h * 0.5 - hipZ });
    for (const z of [h * 0.32, -h * 0.34]) box(g, { w: h * 0.3, h: h * 0.56, d: h * 0.1, y: -hipY - (z < 0 ? 0 : 0), z: z - hipZ });
    const s = g.local(g.point(0, h * 0.95 - hipY, -h * 0.02 - hipZ), m0);
    g.pop();
    return { saddle: s, pitch: P.pitch || 0, h };
  }
  const sg = g.seg(9, 6);
  // barrel, chest and croup
  g.push().scale(0.84, 1, 1);
  capsule(g, B(h * 0.75, -h * 0.3), B(h * 0.73, h * 0.3), h * 0.205, h * 0.215, { segments: sg, rings: g.near ? 3 : 2 });
  g.pop();
  // neck and head
  const nk = (P.neck || 0) * DEG;
  const n0 = B(h * 0.84, h * 0.36), n1 = B(h * (1.2 + 0.04 * Math.sin(nk)), h * (0.6 + 0.06 * Math.sin(nk)));
  g.push().scale(0.72, 1, 1);
  capsule(g, n0, n1, h * 0.16, h * 0.09, { segments: sg, rings: 2 });
  g.pop();
  const hd0 = [0, n1[1] + h * 0.03, n1[2] - h * 0.01], hd1 = [0, hd0[1] - h * 0.27, hd0[2] + h * 0.22];
  g.push().scale(0.8, 1, 1);
  capsule(g, hd0, hd1, h * 0.09, h * 0.052, { segments: sg, rings: 2 });
  g.pop();
  if (g.near) {
    for (const s of [-1, 1]) lathe(g, { profile: [[h * 0.022, 0], [0, h * 0.07]], sides: 4, x: s * h * 0.04, y: hd0[1] + h * 0.06, z: hd0[2] - h * 0.02 });
    // mane: a crest along the neck
    const mdx = n1[2] - n0[2], mdy = n1[1] - n0[1], ml = Math.hypot(mdx, mdy);
    g.push().at(0, n0[1], n0[2]).rotX(90 - Math.atan2(mdy, mdx) / DEG);
    box(g, { w: h * 0.035, h: ml * 1.02, d: h * 0.1, y: h * 0.02, z: -h * 0.14 });
    g.pop();
  }
  // legs: upper, lower, hoof, in the vertical plane of the body; angles are from the true vertical
  const pr = (P.pitch || 0) * DEG;
  const dirAt = (a) => [0, -Math.cos(a - pr), Math.sin(a - pr)];
  const leg = (x, y, z, A, front) => {
    const a1 = A[0] * DEG, a2 = (A[0] + A[1]) * DEG;
    const p0 = B(y, z);
    p0[0] = x;
    const k1 = add(p0, dirAt(a1), h * 0.3);
    limb(g, p0, k1, h * (front ? 0.075 : 0.095), h * 0.045);
    let end, hd;
    if (front) {
      hd = dirAt(a2);
      end = add(k1, hd, h * 0.26);
      limb(g, k1, end, h * 0.045, h * 0.03);
    } else {
      // the gaskin angles backwards to the hock, the cannon comes forward again
      const k2 = add(k1, dirAt(a2 - 0.5), h * 0.168);
      hd = dirAt(a2 + 0.25);
      end = add(k2, hd, h * 0.168);
      limb(g, k1, k2, h * 0.05, h * 0.036);
      limb(g, k2, end, h * 0.036, h * 0.03);
    }
    capsule(g, end, add(end, hd, h * 0.06), h * 0.036, h * 0.046, { segments: g.seg(6, 4), caps: false, flatCaps: true });
  };
  leg(-h * 0.1, h * 0.62, h * 0.3, P.FR, true);
  leg(h * 0.1, h * 0.62, h * 0.3, P.FL, true);
  leg(-h * 0.11, h * 0.66, -h * 0.36, P.HR, false);
  leg(h * 0.11, h * 0.66, -h * 0.36, P.HL, false);
  if (o.tail !== false) {
    const t0 = B(h * 0.84, -h * 0.5);
    tube(g, { path: [t0, [0, t0[1] + h * 0.04, t0[2] - h * 0.12], [0, t0[1] - h * 0.2, t0[2] - h * 0.26], [0, t0[1] - h * 0.5, t0[2] - h * 0.24]], radii: [h * 0.04, h * 0.055, h * 0.06, h * 0.02], segments: g.seg(6, 4) });
  }
  const saddle = g.local(g.point(0, h * 0.95 - hipY, -h * 0.02 - hipZ), m0);
  const head = g.local(g.point(hd0[0], hd0[1], hd0[2]), m0);
  g.pop();
  return { saddle, head, pitch: P.pitch || 0, h };
}

/**
 * An equestrian statue: `horse` options plus a rider. `h` = height of the horse at the withers;
 * `rider`: options of `figure` (default pose `'ride'`, height `1.12 h`, no long robe); `plinth` under the hooves
 * is the caller's. Returns what `horse` and `figure` return: `{ horse, rider }`.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function rider(g, o = {}) {
  const h = o.h || 2;
  const hr = horse(g, { h, pose: o.pose, tail: o.tail });
  const fo = o.rider || {};
  const fh = fo.h || h * 1.12;
  // hr.saddle is in the root frame; find it in ours by drawing in a nested frame instead
  const P = { ...HORSE_POSES.stand, ...(typeof o.pose === 'string' ? HORSE_POSES[o.pose] : o.pose) };
  const hipY = h * 0.66, hipZ = -h * 0.36;
  g.push().at(0, hipY, hipZ).rotX(-(P.pitch || 0)).at(0, h * 0.95 - hipY, -h * 0.02 - hipZ);
  // sit upright: take most of the pitch back out
  g.rotX((P.pitch || 0) * 0.65);
  g.at(0, -fh * 0.5, 0);
  const fr = figure(g, { robe: 'short', pose: 'ride', ...fo, h: fh });
  g.pop();
  return { horse: hr, rider: fr };
}

/**
 * A lion, `h` metres high at the shoulder, facing +z. `pose`: `'stand'` (the guard lions of the Palace Pier:
 * add `ball: true` for the paw on a sphere), `'lie'` (couchant, head up), `'sit'`. `mane: false` for a lioness.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function lion(g, o = {}) {
  const h = o.h || 1.1;
  const pose = o.pose || 'stand';
  g.push();
  if (g.far) {
    box(g, { w: h * 0.4, h: h * (pose === 'lie' ? 0.45 : 0.55), d: h * 1.3, y: pose === 'lie' ? 0 : h * 0.4, z: 0 });
    box(g, { w: h * 0.4, h: h * 0.45, d: h * 0.4, y: h * (pose === 'lie' ? 0.4 : 0.8), z: h * 0.6 });
    g.pop();
    return { head: [0, h * 1.1, h * 0.6] };
  }
  const sg = g.seg(8, 5);
  let by = h * 0.72, pitch = 0;
  if (pose === 'lie') by = h * 0.3;
  if (pose === 'sit') pitch = 38;
  g.at(0, pose === 'sit' ? h * 0.3 : by, -h * 0.5).rotX(-pitch);
  // body from the haunches (origin) to the chest
  g.push().scale(0.82, 1, 1);
  capsule(g, [0, 0, 0], [0, h * 0.04, h * 0.95], h * 0.25, h * 0.28, { segments: sg, rings: 2 });
  g.pop();
  // head, muzzle, mane
  const hy = h * 0.3, hz = h * 1.2;
  g.push().at(0, hy, hz).rotX(pitch * 0.9);
  if (o.mane !== false) lathe(g, { profile: [[0, -h * 0.34], [h * 0.3, -h * 0.2], [h * 0.36, 0], [h * 0.3, h * 0.2], [0, h * 0.3]], z: -h * 0.12, segments: g.seg(10, 6), lobes: 9, lobeDepth: 0.08, crease: 80 });
  ball(g, { rx: h * 0.19, ry: h * 0.2, rz: h * 0.2, z: h * 0.08, y: h * 0.03, segments: sg, rings: g.seg(5, 3) });
  box(g, { w: h * 0.17, h: h * 0.13, d: h * 0.16, y: -h * 0.1, z: h * 0.25 });
  if (g.near) for (const s of [-1, 1]) ball(g, { r: h * 0.045, x: s * h * 0.13, y: h * 0.2, z: h * 0.02, segments: 5, rings: 3 });
  const head = g.point(0, 0, 0);
  g.pop();
  // legs
  const paw = (p) => ball(g, { rx: h * 0.085, ry: h * 0.05, rz: h * 0.11, x: p[0], y: p[1], z: p[2] + h * 0.04, segments: g.seg(6, 4), rings: g.seg(4, 3) });
  for (const s of [-1, 1]) {
    const fx = s * h * 0.17, front = [fx, -h * 0.02, h * 0.92], hind = [s * h * 0.19, -h * 0.02, h * 0.02];
    if (pose === 'lie') {
      // forelegs stretched out in front, haunches folded
      const e = [fx, -by + h * 0.07, h * 1.5];
      limb(g, [fx, -h * 0.1, h * 0.9], e, h * 0.085, h * 0.07);
      paw([e[0], -by + h * 0.05, e[2]]);
      ball(g, { rx: h * 0.13, ry: h * 0.2, rz: h * 0.28, x: s * h * 0.2, y: -h * 0.06, z: h * 0.1, segments: sg, rings: g.seg(5, 3) });
      paw([s * h * 0.22, -by + h * 0.05, h * 0.36]);
    } else if (pose === 'sit') {
      // forelegs straight down to the ground (true vertical), haunches folded on it
      const c = Math.cos(pitch * DEG), sn = Math.sin(pitch * DEG);
      const down = [0, -c, -sn]; // the true vertical in the tilted frame
      const top = [fx, -h * 0.02, h * 0.9];
      const len = (h * 0.3 + (top[2] * sn + top[1] * c)) / 1;
      const end = add(top, down, Math.max(h * 0.3, len - h * 0.06));
      limb(g, top, end, h * 0.09, h * 0.065);
      paw(add(end, down, h * 0.02));
      ball(g, { rx: h * 0.15, ry: h * 0.24, rz: h * 0.3, x: s * h * 0.2, y: h * 0.0, z: h * 0.12, segments: sg, rings: g.seg(5, 3) });
    } else {
      const raised = o.ball && s > 0;
      const knee = [front[0], front[1] - h * 0.3, front[2] + (raised ? h * 0.12 : 0.02 * h)];
      const foot = [front[0], raised ? -by + h * 0.34 : -by + h * 0.06, front[2] + (raised ? h * 0.2 : 0)];
      limb(g, front, knee, h * 0.11, h * 0.075);
      limb(g, knee, foot, h * 0.075, h * 0.06);
      paw([foot[0], foot[1] - h * 0.01, foot[2]]);
      if (raised) ball(g, { r: h * 0.15, x: foot[0], y: -by + h * 0.15, z: foot[2] + h * 0.04, segments: g.seg(10, 6), rings: g.seg(6, 4) });
      const hk = [hind[0], hind[1] - h * 0.3, hind[2] + h * 0.1], hh = [hind[0], hind[1] - h * 0.48, hind[2] - h * 0.08];
      limb(g, hind, hk, h * 0.14, h * 0.08);
      limb(g, hk, hh, h * 0.08, h * 0.055);
      const hf = [hind[0], -by + h * 0.06, hind[2] - h * 0.02];
      limb(g, hh, hf, h * 0.055, h * 0.05);
      paw([hf[0], hf[1] - h * 0.01, hf[2]]);
    }
  }
  // tail
  if (pose === 'stand') {
    tube(g, { path: [[0, h * 0.1, -h * 0.2], [0, h * 0.0, -h * 0.42], [0, -h * 0.35, -h * 0.5], [0, -h * 0.5, -h * 0.36]], radii: [h * 0.045, h * 0.035, h * 0.03, h * 0.05], segments: g.seg(5, 4) });
  } else {
    tube(g, { path: [[0, -h * 0.05, -h * 0.2], [h * 0.3, -h * 0.2, -h * 0.28], [h * 0.5, -h * 0.22, h * 0.1]], radii: [h * 0.045, h * 0.035, h * 0.05], segments: g.seg(5, 4) });
  }
  g.pop();
  return { head };
}

/**
 * A sphinx, `l` metres long: a couchant lion with a human head in a striped headcloth (the sphinxes of the
 * University Embankment carry the double crown: `crown: true`).
 * @param {import('./geo.js').Geo} g
 * @param {{l?: number, crown?: boolean}} o
 */
export function sphinx(g, o = {}) {
  const l = o.l || 5;
  const h = l / 2.1;
  g.push();
  if (g.far) {
    box(g, { w: h * 0.6, h: h * 0.5, d: l * 0.9 });
    box(g, { w: h * 0.45, h: h * 0.6, d: h * 0.45, y: h * 0.5, z: l * 0.3 });
    g.pop();
    return g;
  }
  const sg = g.seg(9, 5);
  const by = h * 0.3;
  g.push().at(0, by, -l * 0.34).scale(0.85, 1, 1);
  capsule(g, [0, 0, 0], [0, h * 0.06, l * 0.55], h * 0.3, h * 0.3, { segments: sg, rings: 2 });
  g.pop();
  for (const s of [-1, 1]) {
    capsule(g, [s * h * 0.2, h * 0.12, l * 0.2], [s * h * 0.2, h * 0.09, l * 0.48], h * 0.11, h * 0.09, { segments: g.seg(6, 4), rings: 1 });
    ball(g, { rx: h * 0.17, ry: h * 0.26, rz: h * 0.36, x: s * h * 0.24, y: h * 0.24, z: -l * 0.28, segments: sg, rings: g.seg(5, 3) });
  }
  // chest rising to the human head with the nemes headcloth
  capsule(g, [0, h * 0.4, l * 0.2], [0, h * 0.85, l * 0.24], h * 0.26, h * 0.17, { segments: sg, rings: 1 });
  ball(g, { rx: h * 0.15, ry: h * 0.19, rz: h * 0.17, y: h * 1.08, z: l * 0.25, segments: sg, rings: g.seg(6, 4) });
  lathe(g, { profile: [[h * 0.3, h * 0.78], [h * 0.26, h * 1.0], [h * 0.19, h * 1.22], [0, h * 1.3]], sides: 4, start: 45, z: l * 0.215 });
  if (o.crown) lathe(g, { profile: [[h * 0.15, h * 1.25], [h * 0.19, h * 1.55], [h * 0.13, h * 1.6], [h * 0.09, h * 1.75], [0, h * 1.76]], z: l * 0.23, segments: g.seg(8, 5) });
  tube(g, { path: [[0, h * 0.2, -l * 0.42], [h * 0.34, h * 0.1, -l * 0.36], [h * 0.4, h * 0.08, -l * 0.1]], radii: [h * 0.05, h * 0.045, h * 0.05], segments: 4 });
  g.pop();
  return g;
}

/**
 * A winged lion sitting on its haunches (the "griffins" of the Bank Bridge): `h` = height at the shoulder when
 * standing; the wings take the material `wingMat` (gilded there).
 * @param {import('./geo.js').Geo} g
 * @param {{h?: number, wingMat?: Object}} o
 */
export function griffin(g, o = {}) {
  const h = o.h || 1.4;
  const r = lion(g, { h, pose: 'sit' });
  g.push();
  if (o.wingMat) g.mat(o.wingMat);
  wings(g, { h: h * 1.5, span: 0.85, raise: 62, sweep: 55, root: [h * 0.14, h * 0.92, h * 0.05] });
  g.pop();
  return r;
}

/**
 * A heraldic eagle `h` metres high with spread wings, facing +z. `heads`: 1, 2 (the imperial double-headed
 * eagle) or 3; `crown: true`. Flat enough to stand on a fence or a gable, solid enough for a pedestal corner.
 * @param {import('./geo.js').Geo} g
 * @param {{h?: number, heads?: number, crown?: boolean, spread?: number}} o
 */
export function eagle(g, o = {}) {
  const h = o.h || 1;
  const heads = o.heads || 1;
  g.push();
  if (g.far) {
    box(g, { w: h * (o.spread === 0 ? 0.3 : 1.1), h: h * 0.9, d: h * 0.12 });
    g.pop();
    return g;
  }
  const sg = g.seg(7, 4);
  ball(g, { rx: h * 0.16, ry: h * 0.26, rz: h * 0.14, y: h * 0.42, segments: sg, rings: g.seg(5, 3) });
  // tail fan and legs
  extrude(g, { pts: [[-h * 0.13, h * 0.2], [0, h * 0.02], [h * 0.13, h * 0.2], [h * 0.05, h * 0.3], [-h * 0.05, h * 0.3]], z0: -h * 0.03, z1: h * 0.03 });
  for (const s of [-1, 1]) capsule(g, [s * h * 0.09, h * 0.25, h * 0.03], [s * h * 0.15, h * 0.05, h * 0.06], h * 0.045, h * 0.025, { segments: 4, rings: 1 });
  const hs = heads === 1 ? [0] : heads === 2 ? [-1, 1] : [-1, 0, 1];
  for (const s of hs) {
    const top = [s * h * 0.16, h * 0.82, 0];
    capsule(g, [s * h * 0.05, h * 0.6, 0], top, h * 0.06, h * 0.05, { segments: sg, rings: 1 });
    ball(g, { r: h * 0.062, x: top[0], y: top[1] + h * 0.02, z: 0, segments: sg, rings: g.seg(4, 3) });
    const bd = s === 0 ? [0, -0.3, 1] : [s, -0.25, 0.25];
    const b = norm(bd);
    capsule(g, [top[0], top[1] + h * 0.02, 0], add([top[0], top[1] + h * 0.02, 0], b, h * 0.12), h * 0.03, h * 0.008, { segments: 4, caps: false });
    if (o.crown && g.near) lathe(g, { profile: [[h * 0.04, 0], [h * 0.055, h * 0.05], [0, h * 0.08]], x: top[0], y: top[1] + h * 0.075, segments: 5 });
  }
  if (o.crown && heads > 1) lathe(g, { profile: [[h * 0.05, 0], [h * 0.075, h * 0.07], [h * 0.02, h * 0.11], [0, h * 0.14]], y: h * 0.98, segments: g.seg(6, 4) });
  if (o.spread !== 0) wings(g, { h: h * 0.9, span: o.spread || 0.78, raise: 28, sweep: 6, root: [h * 0.1, h * 0.56, -h * 0.02] });
  g.pop();
  return g;
}

/**
 * A vase or urn `h` metres high on the origin. `type`: `'urn'` (the default: foot, body, neck, lid),
 * `'bowl'` (a wide tazza), `'amphora'`, `'flame'` (an urn with a flame: torch vases on parapets).
 * @param {import('./geo.js').Geo} g
 * @param {{h?: number, type?: string, flameMat?: Object, handles?: boolean}} o
 */
export function vase(g, o = {}) {
  const h = o.h || 1.2;
  const type = o.type || 'urn';
  g.push();
  let prof;
  if (type === 'bowl') prof = [[h * 0.2, 0], [h * 0.2, h * 0.08], [h * 0.07, h * 0.16], [h * 0.07, h * 0.42], [h * 0.3, h * 0.62], [h * 0.52, h * 0.86], [h * 0.56, h * 0.96], [h * 0.5, h], [0, h * 0.9]];
  else if (type === 'amphora') prof = [[h * 0.1, 0], [h * 0.12, h * 0.04], [h * 0.06, h * 0.1], [h * 0.2, h * 0.38], [h * 0.22, h * 0.56], [h * 0.12, h * 0.76], [h * 0.07, h * 0.86], [h * 0.11, h * 0.97], [h * 0.09, h], [0, h]];
  else prof = [[h * 0.17, 0], [h * 0.17, h * 0.06], [h * 0.07, h * 0.12], [h * 0.07, h * 0.2], [h * 0.22, h * 0.4], [h * 0.25, h * 0.56], [h * 0.14, h * 0.7], [h * 0.12, h * 0.76], [h * 0.19, h * 0.8], [h * 0.17, h * 0.84], [h * 0.06, h * 0.94], [0, h]];
  if (g.far) lathe(g, { profile: [[h * 0.12, 0], [h * 0.22, h * 0.5], [0, h]], sides: 4 });
  else lathe(g, { profile: prof, segments: g.seg(12, 6), crease: 45 });
  if (o.handles && g.near && type !== 'bowl') {
    for (const s of [-1, 1]) tube(g, { path: [[s * h * 0.2, h * 0.5, 0], [s * h * 0.34, h * 0.62, 0], [s * h * 0.3, h * 0.78, 0], [s * h * 0.13, h * 0.76, 0]], r: h * 0.02, segments: 4 });
  }
  if (type === 'flame' && !g.far) {
    if (o.flameMat) g.mat(o.flameMat);
    lathe(g, { profile: [[h * 0.05, h * 0.94], [h * 0.11, h * 1.08], [h * 0.06, h * 1.22], [0, h * 1.42]], segments: g.seg(6, 4), lobes: 3, lobeDepth: 0.25, twist: 80 });
  }
  g.pop();
  return g;
}

/**
 * A wreath: a ring of leaves of radius `r` standing upright in the x-y plane (facing +z), centred on the origin.
 * @param {import('./geo.js').Geo} g
 * @param {{r?: number, thick?: number, flat?: boolean}} o `flat: true` lays it down
 */
export function wreath(g, o = {}) {
  const r = o.r || 0.5, t = o.thick || r * 0.2;
  const n = g.seg(24, 12, 8) & ~1;
  const path = [], radii = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    path.push(o.flat ? [r * Math.cos(a), 0, -r * Math.sin(a)] : [r * Math.cos(a), r * Math.sin(a), 0]);
    radii.push(t * (i % 2 ? 1.25 : 0.75));
  }
  tube(g, { path, radii, closed: true, segments: g.seg(6, 4, 3) });
  return g;
}

/**
 * A garland hanging between two points `a` and `b` (`[x, y, z]`), sagging `sag` metres, `r` thick in the middle.
 * @param {import('./geo.js').Geo} g
 */
export function garland(g, a, b, sag = 0.3, r = 0.08) {
  const n = g.seg(8, 5, 3);
  const path = [], radii = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    path.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
    radii.push(r * (0.45 + 0.55 * Math.sin(Math.PI * t)) * (1 + 0.18 * (i % 2)));
  }
  return tube(g, { path, radii, segments: g.seg(6, 4, 3) });
}

/**
 * A trophy of arms `h` metres high against a wall or on a pedestal (facing +z): cuirass and helmet on a post,
 * a round shield, crossed spears and banners.
 * @param {import('./geo.js').Geo} g
 * @param {{h?: number}} o
 */
export function trophy(g, o = {}) {
  const h = o.h || 2.5;
  g.push();
  if (g.far) {
    box(g, { w: h * 0.5, h, d: h * 0.2 });
    g.pop();
    return g;
  }
  // cuirass and helmet
  g.push().scale(1, 1, 0.6);
  lathe(g, { profile: [[h * 0.11, h * 0.28], [h * 0.13, h * 0.4], [h * 0.16, h * 0.56], [h * 0.06, h * 0.64]], segments: g.seg(8, 5) });
  g.pop();
  ball(g, { r: h * 0.075, y: h * 0.72, segments: g.seg(8, 5), rings: g.seg(5, 3) });
  box(g, { w: h * 0.02, h: h * 0.1, d: h * 0.16, y: h * 0.76, z: -h * 0.01 });
  // skirt of straps
  lathe(g, { profile: [[h * 0.15, h * 0.14], [h * 0.11, h * 0.28]], segments: g.seg(8, 5), lobes: 8, lobeDepth: 0.12 });
  box(g, { w: h * 0.06, h: h * 0.3, d: h * 0.06 });
  // shield
  g.push().at(-h * 0.16, h * 0.36, h * 0.1).rotX(78).rotZ(12);
  lathe(g, { profile: [[h * 0.17, 0], [h * 0.14, h * 0.025], [0, h * 0.045]], segments: g.seg(12, 7), capBottom: true });
  g.pop();
  // crossed spears and a banner
  for (const s of [-1, 1]) {
    const a = [s * h * 0.2, 0, -h * 0.03], b = [-s * h * 0.26, h, -h * 0.03];
    capsule(g, a, b, h * 0.012, h * 0.01, { segments: 4, caps: false });
    g.push().at(b[0], b[1], b[2]).aim(b[0] - a[0], b[1] - a[1], 0);
    lathe(g, { profile: [[h * 0.012, 0], [h * 0.03, h * 0.03], [0, h * 0.11]], sides: 4 });
    g.pop();
  }
  g.quad([h * 0.22, h * 0.6, -h * 0.02], [h * 0.42, h * 0.5, -h * 0.02], [h * 0.36, h * 0.82, -h * 0.02], [h * 0.24, h * 0.9, -h * 0.02]);
  g.pop();
  return g;
}

/**
 * A chariot group facing +z: `horses` (4 = quadriga, 6 = the General Staff arch) abreast, fanning out, a
 * two-wheeled chariot and a standing figure. `h` = height of the horses at the withers; `figure`: options of the
 * driver (default a winged Victory holding a wreath, 1.5 h tall); `spread`: degrees between neighbouring horses;
 * `pose`: horse pose (default `'prance'`); `attendants: true` adds two warriors leading the outer horses.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function quadriga(g, o = {}) {
  const h = o.h || 3;
  const n = o.horses || 4;
  const spread = o.spread === undefined ? 7 : o.spread;
  g.push();
  for (let i = 0; i < n; i++) {
    const k = i - (n - 1) / 2;
    g.push().at(k * h * 0.5, 0, h * 0.9).rotY(k * spread);
    // alternate the poses a little so the team does not look stamped
    const base = o.pose || 'prance';
    const P = HORSE_POSES[base] || HORSE_POSES.prance;
    horse(g, { h, pose: i % 2 ? { ...P, FL: P.FR, FR: P.FL } : P });
    g.pop();
  }
  // chariot: floor, curved front, wheels
  const cw = h * 0.62;
  box(g, { w: cw, h: h * 0.06, d: h * 0.6, y: h * 0.42, z: -h * 0.55 });
  if (!g.far) {
    lathe(g, { profile: [[cw * 0.52, h * 0.48], [cw * 0.56, h * 0.75], [cw * 0.5, h * 0.95]], z: -h * 0.6, segments: g.seg(10, 6), start: -100, sweep: 200 });
    for (const s of [-1, 1]) {
      g.push().at(s * (cw / 2 + h * 0.04), h * 0.4, -h * 0.6).rotZ(90);
      torus(g, { R: h * 0.36, r: h * 0.03, segments: g.seg(14, 8), tube: 4 });
      cyl(g, { r: h * 0.06, h: h * 0.08, y: -h * 0.04, segments: 6, capBottom: true });
      if (g.near) for (let a = 0; a < 4; a++) {
        g.push().rotY(a * 45);
        box(g, { w: h * 0.7, h: h * 0.03, d: h * 0.03, y: -h * 0.015 });
        g.pop();
      }
      g.pop();
    }
    // pole
    capsule(g, [0, h * 0.44, -h * 0.3], [0, h * 0.6, h * 0.9], h * 0.025, h * 0.02, { segments: 4, caps: false });
  }
  const fo = o.figure === undefined ? { pose: 'victory', wings: { raise: 55, sweep: 50, span: 0.8 }, holdR: 'wreath' } : o.figure;
  if (fo) {
    g.push().at(0, h * 0.48, -h * 0.58);
    figure(g, { h: h * 1.5, ...fo });
    g.pop();
  }
  if (o.attendants) {
    for (const s of [-1, 1]) {
      g.push().at(s * ((n / 2) * h * 0.5 + h * 0.45), 0, h * 1.2).rotY(-s * 20);
      figure(g, { h: h * 1.25, pose: { base: 'stride', armR: s < 0 ? [20, 60, 20] : [110, 60, 30], armL: s < 0 ? [110, 60, 30] : [20, 60, 20] }, robe: 'short', helmet: true, [s < 0 ? 'holdR' : 'holdL']: { type: 'spear', h: 1.35 } });
      g.pop();
    }
  }
  g.pop();
  return g;
}

/**
 * A bas-relief panel `w` x `h` on the wall plane `z` (facing +z): a framed slab with a frieze of flattened
 * figures. `x` = middle, `y` = bottom. `figures`: how many (default by width); `seed` varies their poses;
 * `frame`: width of the moulded border (0 = none); `depth`: how far the figures stand out (0.12 h at most).
 * Far and mid: the slab only (mid keeps the frame).
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function relief(g, o = {}) {
  const w = o.w || 3, h = o.h || 1.5;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const fr = o.frame === undefined ? Math.min(w, h) * 0.06 : o.frame;
  g.push().at(x, y, z);
  if (o.mat) g.mat(o.mat);
  box(g, { w, h, d: 0.03, y: 0, z: 0.015, open: 'k' });
  if (fr > 0 && !g.far) {
    for (const [bw, bh, bx, by] of [[w, fr, 0, 0], [w, fr, 0, h - fr], [fr, h - 2 * fr, -w / 2 + fr / 2, fr], [fr, h - 2 * fr, w / 2 - fr / 2, fr]]) box(g, { w: bw, h: bh, d: 0.07, x: bx, y: by, z: 0.035, open: 'k' });
  }
  if (g.near) {
    const ih = h - 2 * fr - 0.04 * h;
    const n = o.figures || Math.max(1, Math.round((w - 2 * fr) / (ih * 0.5)));
    const names = ['stand', 'contrapposto', 'blessing', 'victory', 'stride', 'orant'];
    let s = (o.seed || 7) >>> 0;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    g.withLod('mid', () => {
      for (let i = 0; i < n; i++) {
        const fx = -w / 2 + fr + ((i + 0.5) * (w - 2 * fr)) / n;
        g.push().at(fx, fr, 0.03).scale(1, 1, o.depth ? o.depth / (ih * 0.2) : 0.3).rotY((rnd() - 0.5) * 50);
        figure(g, { h: ih * (0.9 + rnd() * 0.1), pose: names[Math.floor(rnd() * names.length)], robe: rnd() > 0.4 ? 'long' : 'short', helmet: rnd() > 0.7 });
        g.pop();
      }
    });
  }
  g.pop();
  return g;
}
