/**
 * The sculpted horse put together: build and pose resolved, the skin built at rest (body.js, head.js), mane and
 * forelock laid on it (hair.js), everything turned into the pose (rig.js) and written through the statue finish,
 * then the tail and the tack, and the key points a rider, a groom or a chariot needs.
 *
 * The options and the returned points are documented on `horse` in api.js and in README §3.7.
 */
import { Finish, Skin, DEG, clamp, smooth, mix, norm, sub } from './mesh.js';
import { PART, restOf, sectionOf } from './anatomy.js';
import { solvePose, skinPoint, trunkDir, headDir, rx } from './rig.js';
import { buildBody, trunkPoint } from './body.js';
import { buildHead, MOUTH_CORNER, EYE } from './head.js';
import { mane, forelock, tail } from './hair.js';
import { tackOf, seatLift, restTack, drawReins } from './tack.js';

/** Detail step of a horse for the level of the Geo: -1 far, 0 mid, 1 low, 2 medium, 3 high. */
export function resOf(g, detail) {
  if (g.far) return -1;
  const d = detail === 'high' || detail === 'full' ? 3 : detail === 'medium' ? 2 : 1;
  if (g.near) return d;
  return d >= 3 ? 1 : 0;
}

/**
 * Named poses. A leg that stands is `{ z, y, tilt, toe }` (where the middle of its sole is, h from the origin
 * along the horse; fore hooves stand at 0.345 and hind hooves at -0.38 when the horse is square); a free leg is
 * a list of angles from the plumb line, + = forward: `[forearm, cannon, pastern]` in front,
 * `[thigh, gaskin, cannon, pastern]` behind (`null` = as it falls).
 */
export const POSES = Object.freeze({
  /** Four-square, as on parade. */
  square: {},
  /** At ease: the legs a little staggered. */
  stand: { FL: { z: 0.365 }, FR: { z: 0.325 }, HL: { z: -0.355 }, HR: { z: -0.41 } },
  /** Trubetskoy's heavy horse: braced square, the head pulled down and in. */
  brace: { FL: { z: 0.375 }, FR: { z: 0.36 }, HL: { z: -0.41 }, HR: { z: -0.39 }, neck: -14, arch: 22, head: 22 },
  /** A collected walk, the left foreleg raised (Rastrelli's Peter, Klodt's Nicholas... the classic monument). */
  walk: { FL: [40, -24, null], FR: { z: 0.3 }, HL: { z: -0.48 }, HR: { z: -0.27 }, neck: 6, arch: 6 },
  /** A trot: one diagonal in the air. */
  trot: { pitch: 1.5, FL: [52, -42, null], HR: { z: -0.3, y: 0.11, toe: 30, tilt: 12 }, FR: { z: 0.27 }, HL: { z: -0.46 }, neck: 8, arch: 6 },
  /** Half-rear: the forehand just off the ground. */
  prance: { pitch: 19, FL: [62, -48, null], FR: [34, -20, null], HL: { z: -0.31 }, HR: { z: -0.39 }, neck: 10, arch: 12 },
  /** The levade of the riding school: sitting on deeply bent hocks, the forelegs tucked. */
  levade: { pitch: 33, drop: 0.13, FL: [80, -62, null], FR: [72, -70, null], HL: { z: -0.19, tilt: 26 }, HR: { z: -0.24, tilt: 24 }, neck: 8, arch: 18 },
  /** The pesade: reared higher on hocks bent as deeply, the hind hooves well under the body (Falconet's horse). */
  pesade: { pitch: 36, drop: 0.15, FL: [74, -54, null], FR: [58, -62, null], HL: { z: -0.12, tilt: 30 }, HR: { z: -0.24, tilt: 26 }, neck: 12, arch: 18 },
  /** Rearing high on bent hind legs, the forelegs striking out: the Anichkov horses. */
  rear: { pitch: 44, drop: 0.13, FL: [74, -52, null], FR: [54, -58, null], HL: { z: -0.14, tilt: 28 }, HR: { z: -0.26, tilt: 24 }, neck: 10, arch: 16 },
});

const LEG_NAMES = ['FL', 'FR', 'HL', 'HR'];

/**
 * A leg given the old way, `[upper, lower]` (the upper segment from the plumb line, the lower one relative to
 * it; kit/sculpture.js before the carved horse): where the old stick leg put its hoof decides whether the leg
 * stands (the hoof is planted there) or is free (the angles are kept).
 */
function legacyLeg(name, A, pitch) {
  const front = name[0] === 'F';
  const dir = (a) => [-Math.cos(a * DEG), Math.sin(a * DEG)]; // (y, z)
  const a1 = A[0], a2 = A[0] + A[1];
  if (front) {
    const sh = rx([0, 0.62, 0.3], [0, 0.66, -0.36], pitch);
    const d1 = dir(a1), d2 = dir(a2);
    const e = [sh[1] + d1[0] * 0.3 + d2[0] * 0.32, sh[2] + d1[1] * 0.3 + d2[1] * 0.32];
    if (e[0] < 0.045) return { z: e[1] + 0.045 };
    return [a1, a2, null];
  }
  const d1 = dir(a1), d2 = dir(a2 - 28.65), ca = a2 + 14.3, d3 = dir(ca);
  const e = [0.66 + d1[0] * 0.3 + d2[0] * 0.168 + d3[0] * 0.228, -0.36 + d1[1] * 0.3 + d2[1] * 0.168 + d3[1] * 0.228];
  const natural = 1 - smooth(5, 25, Math.abs(pitch));
  const tilt = clamp((ca - 12) * 0.5, -15, 25);
  if (e[0] < 0.045) return { z: e[1] + 0.035 - 0.06 * natural, tilt };
  return { z: e[1] + 0.035, y: Math.max(0.03, e[0]), tilt, toe: 25 };
}

/** Pose numbers that may also stand beside the pose, as options of the horse itself. */
const MOOD = ['mouth', 'ears', 'earL', 'earR', 'flare', 'turn'];

/** The pose a caller gave (a name, or an object over a `base` name) as the rig wants it. */
export function poseOf(p, R) {
  const named = (n) => POSES[n] || POSES.stand;
  let P;
  if (!p) P = { ...POSES.stand };
  else if (typeof p === 'string') P = { ...named(p) };
  else P = { ...named(p.base || 'stand'), ...p };
  const pitch = P.pitch || 0;
  for (const k of LEG_NAMES) {
    const A = P[k];
    // two numbers are the old `[upper, lower]`
    if (Array.isArray(A) && A.length === 2) P[k] = legacyLeg(k, A, pitch);
  }
  const B = R.B;
  const arch = P.arch === undefined ? B.arch : P.arch + B.arch * 0.5;
  return {
    ...P,
    pitch,
    neck: R.neck.rest + (P.neck || 0),
    arch,
    head: P.head === undefined ? R.head.angle - 0.55 * arch : P.head,
  };
}

/**
 * Draw a horse. See `horse` in api.js for the options.
 * @param {import('../geo.js').Geo} g
 * @param {Object} o
 */
export function drawHorse(g, o = {}) {
  const h = o.h || 1.6;
  const R = restOf(o.build);
  const r = o.res !== undefined ? o.res : resOf(g, o.detail);
  // the mood may also be given beside the pose: `{ pose: 'rear', mouth: 0.6, ears: -1 }`
  let given = o.pose;
  for (const k of MOOD) {
    if (o[k] === undefined) continue;
    given = { ...(typeof given === 'string' ? { base: given } : given), [k]: o[k] };
  }
  const pose = poseOf(given, R);
  const S = solvePose(R, pose);
  const q = g.near ? g.quality : 1;
  const seed = o.seed || 7;
  const P3 = (p, part = PART.rigid, a1 = 1, a2 = 0) => {
    const w = skinPoint(S, p, part, a1, a2);
    return [w[0] * h, w[1] * h, w[2] * h];
  };

  /* key points */
  const H = R.head, L = H.L;
  const headRest = (l, d, x) => [x * L, H.o[1] + L * (l * H.dl[1] + d * H.dd[1]), H.o[2] + L * (l * H.dl[2] + d * H.dd[2])];
  const hp = (l, d, x) => P3(headRest(l, d, x), PART.head, 1, 0);
  const T = tackOf(o.tack);
  const seatU = 7.7;
  const seatRest = trunkPoint(R, seatU, 0, seatLift(T));
  const hoof = {};
  for (const k of LEG_NAMES) {
    const Lg = S.rest[k];
    hoof[k] = { sole: P3(Lg.sole, Lg.part), fetlock: P3(Lg.fet, Lg.part), toe: P3([Lg.sole[0], Lg.sole[1], Lg.sole[2] + 0.05], Lg.part), planted: S.legs[k].planted };
  }
  const girthU = 9.7;
  const sec = sectionOf(R, seatRest[2]);
  const key = {
    h,
    pitch: S.pitch,
    build: R.B,
    /** where a rider sits: the lowest point of the back */
    seat: P3(seatRest),
    saddle: P3(seatRest),
    seatRest,
    /** the half width of the barrel under the seat and how deep it is (metres) */
    seatWidth: sec.w * h,
    barrelDepth: sec.hh * 2 * h,
    withers: P3(trunkPoint(R, 11.2, 0, 0)),
    croup: P3(trunkPoint(R, 3, 0, 0)),
    tailRoot: P3([0, R.sy(0.9), -0.432]),
    chest: P3(trunkPoint(R, 13.2, Math.PI, 0), PART.trunk),
    girth: {
      top: P3(trunkPoint(R, girthU, 0, 0)),
      bottom: P3(trunkPoint(R, girthU, Math.PI, 0)),
      left: P3(trunkPoint(R, girthU, Math.PI / 2, 0)),
      right: P3(trunkPoint(R, girthU, -Math.PI / 2, 0)),
    },
    shoulders: [P3([0.14 * R.B.chest, R.sy(0.69), 0.47], PART.trunk), P3([-0.14 * R.B.chest, R.sy(0.69), 0.47], PART.trunk)],
    poll: hp(0, 0.165, 0),
    head: hp(0, 0.165, 0),
    forehead: hp(0.25, 0.22, 0),
    nose: hp(0.97, 0.12, 0),
    mouth: hp(1.01, -0.03, 0),
    chin: hp(0.95, -0.105, 0),
    throat: hp(0.24, -0.3, 0),
    /** the corners of the mouth, where the bit rings hang: the horse's left (+x), then its right */
    bit: [hp(MOUTH_CORNER[0], MOUTH_CORNER[1], MOUTH_CORNER[2]), hp(MOUTH_CORNER[0], MOUTH_CORNER[1], -MOUTH_CORNER[2])],
    eyes: [hp(EYE[0], EYE[1], EYE[2]), hp(EYE[0], EYE[1], -EYE[2])],
    headDir: norm(headDir(S, H.dl)),
    headUp: norm(headDir(S, H.dd)),
    headSide: norm(headDir(S, [1, 0, 0])),
    headLen: L * h,
    backDir: norm(trunkDir(S, [0, 0, 1])),
    up: norm(trunkDir(S, [0, 1, 0])),
    hoof,
    hoofL: hoof.HL.sole,
    hoofR: hoof.HR.sole,
    /** a point of the standing horse `(x, y, z)` (in units of h) carried with the trunk into the pose (metres) */
    body: (x, y, z) => P3([x, y, z]),
    bodyRot: S.pitch,
    /** a point on the skin of the trunk: station `u`, angle `a` (degrees from the top line, + = left), `off` out (h) */
    surface: (u, a, off = 0) => P3(trunkPoint(R, u, a * DEG, off), PART.trunk),
    /** a point of the head `(l, d, x)` in head lengths: along the nose from the poll, towards the forehead, across */
    headPoint: hp,
    section: (z) => sectionOf(R, z),
  };

  if (r < 0) {
    silhouette(g, S, R, h, P3, key);
    return key;
  }

  /* the skin at rest */
  const body = buildBody(R, r, q);
  const skin = body.skin;
  const head = buildHead(skin, R, r, body.neckRing, { mouth: pose.mouth, ears: pose.ears, earL: pose.earL, earR: pose.earR, flare: pose.flare, q });
  const mo = typeof o.mane === 'string' ? { style: o.mane } : o.mane || {};
  if (o.mane !== false) {
    mane(skin, R, r, { seed, q, ...mo });
    if (o.forelock !== false) forelock(skin, R, r, { seed, style: mo.style });
  }

  if (T) restTack(skin, R, r, T, q);

  /* into the pose and out */
  const F = new Finish(g, h * 1.5, o.finish !== false);
  const P = new Array(skin.P0.length);
  for (let i = 0; i < P.length; i++) P[i] = skinPoint(S, skin.P0[i], skin.part[i], skin.a1[i], skin.a2[i]);
  skin.emit(g, F, P, h);

  /* what is drawn in the pose: tail, tack */
  const extra = new Skin();
  if (o.tail !== false) {
    const to = typeof o.tail === 'string' ? { style: o.tail } : o.tail === true || !o.tail ? {} : { ...o.tail };
    if (to.to) to.to = [to.to[0] / h, to.to[1] / h, to.to[2] / h];
    key.tail = tail(extra, S, R, r, { q, ...to });
    if (key.tail) key.tail = { root: key.tail.root.map((v) => v * h), end: key.tail.end.map((v) => v * h) };
  }
  if (T && T.bridle && r >= 1) {
    const B = T.bridle === true ? {} : T.bridle;
    const reins = T.reins !== undefined ? T.reins : B.reins === undefined ? 'neck' : B.reins;
    if (reins) {
      const to = reins === true || reins === 'neck' ? 'neck' : Array.isArray(reins[0]) ? reins.map((p) => [p[0] / h, p[1] / h, p[2] / h]) : [reins[0] / h, reins[1] / h, reins[2] / h];
      const keyH = { bit: key.bit.map((p) => [p[0] / h, p[1] / h, p[2] / h]), surface: (u, a, off = 0) => skinPoint(S, trunkPoint(R, u, a * DEG, off), PART.trunk) };
      drawReins(extra, keyH, to, { seg: r >= 3 ? 4 : 3, rings: r >= 3 ? undefined : 6 });
    }
  }
  if (extra.T.length) extra.emit(g, F, extra.P0, h);
  return key;
}

/** The far level: a few boxes that keep the outline (trunk, neck and head, two pairs of legs). */
function silhouette(g, S, R, h, P3, key) {
  const piv = [0, S.pivot[1] * h + S.tr[1] * h, S.pivot[2] * h + S.tr[2] * h];
  g.push().at(piv[0], piv[1], piv[2]).rotX(-S.pitch);
  const B = (y, z) => [y * h - S.pivot[1] * h, z * h - S.pivot[2] * h];
  const [by, bz] = B(R.sy(0.77), -0.02);
  g.box({ w: h * 0.32 * R.B.barrel, h: h * 0.42, d: h * 1.0, y: by - h * 0.21, z: bz });
  g.pop();
  // neck and head from the withers to the poll
  const w = key.withers, p = key.poll;
  const dz = p[2] - w[2], dy = p[1] - w[1];
  const ln = Math.hypot(dz, dy);
  g.push().at(w[0], w[1] - h * 0.12, w[2] + h * 0.05).rotX(90 - Math.atan2(dy, dz) / DEG);
  g.box({ w: h * 0.16, h: ln * 1.05, d: h * 0.24 });
  g.pop();
  const n = key.nose;
  g.push().at((p[0] + n[0]) / 2, (p[1] + n[1]) / 2, (p[2] + n[2]) / 2).rotX(90 - Math.atan2(n[1] - p[1], n[2] - p[2]) / DEG);
  g.box({ w: h * 0.13, h: h * 0.4, d: h * 0.16, y: -h * 0.2 });
  g.pop();
  // the legs: one box for each pair, from the body to the hooves
  for (const pair of [['FL', 'FR'], ['HL', 'HR']]) {
    const a = S.rest[pair[0]];
    const top = P3([0, a.front ? R.sy(0.6) : R.sy(0.66), a.front ? 0.31 : -0.34], PART.rigid);
    const s0 = key.hoof[pair[0]].sole, s1 = key.hoof[pair[1]].sole;
    const bot = [0, (s0[1] + s1[1]) / 2, (s0[2] + s1[2]) / 2];
    const ddz = bot[2] - top[2], ddy = bot[1] - top[1];
    const ll = Math.hypot(ddz, ddy);
    g.push().at(0, top[1], top[2]).rotX(90 - Math.atan2(ddy, ddz) / DEG);
    g.box({ w: h * 0.3, h: ll, d: h * 0.11 });
    g.pop();
  }
}
