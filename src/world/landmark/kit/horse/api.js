/**
 * The horse of the landmark kit: one carved horse for every monument, chariot and bridge group of the city.
 * `horse(g, o)` and `rider(g, o)` are what `g.horse` / `g.rider` call (kit/sculpture.js delegates here); models
 * that need more (the key points, reins to a hand) may import this file directly.
 *
 * The horse stands on the origin of the current frame and faces +z; `h` is its height at the withers in metres.
 * Guide with pictures: src/world/landmark/README.md §3.7 "The horse".
 */
import { Finish, Skin, clamp } from './mesh.js';
import { BUILDS, BUILD_ALIASES, restOf, sectionOf } from './anatomy.js';
import { drawHorse, POSES, resOf } from './index.js';
import { rx } from './rig.js';
import { tackOf, drawReins } from './tack.js';
import { POSES as FIGURE_POSES, figure } from '../figure/api.js';
import { skeleton } from '../figure/body.js';

export { BUILDS, BUILD_ALIASES, POSES, resOf };

/**
 * The poses of the first kit horse (body pitch and the four legs `[upper, lower]` in degrees from the vertical,
 * + = forwards; `lower` is measured from the upper segment). Kept because chariots and older models pass these
 * objects: `horse` reads them, and draws the carved pose of the same name (`POSES`) when it is given one whole.
 */
export const HORSE_POSES = Object.freeze({
  stand: { pitch: 0, FL: [4, -4], FR: [-2, 2], HL: [4, -6], HR: [-4, 2] },
  walk: { pitch: 0, FL: [38, -52], FR: [-12, 6], HL: [-18, 10], HR: [16, -22], neck: 8 },
  trot: { pitch: 2, FL: [48, -70], FR: [-16, 4], HL: [-22, 6], HR: [26, -40], neck: 10 },
  /** Rearing on the hind legs: the Bronze Horseman, the Anichkov tamers. */
  rear: { pitch: 42, FL: [70, -110], FR: [48, -95], HL: [10, -14], HR: [-4, 0], neck: 18 },
  /** Half-rear: front hooves just off the ground. */
  prance: { pitch: 20, FL: [55, -90], FR: [20, -30], HL: [6, -8], HR: [-6, 2], neck: 14 },
});

const same = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]));

/**
 * The pose a caller gave, for the rig. A name is a carved pose. An object that is one of the old `HORSE_POSES`
 * (or one with its left and right legs exchanged, as the chariot teams pass) becomes the carved pose of that
 * name, mirrored the same way; any other object goes through with its `base` (old leg pairs are read by the rig,
 * an old `neck` is a small raise of the neck).
 */
function poseFor(p) {
  if (!p) return 'stand';
  if (typeof p === 'string') return POSES[p] ? p : 'stand';
  for (const name in HORSE_POSES) {
    const L = HORSE_POSES[name];
    if (!POSES[name] || (p.pitch || 0) !== L.pitch) continue;
    const C = POSES[name];
    if (same(p.FL, L.FL) && same(p.FR, L.FR) && same(p.HL, L.HL) && same(p.HR, L.HR)) return extras(p, L, { ...C });
    if (same(p.FL, L.FR) && same(p.FR, L.FL) && (same(p.HL, L.HL) || same(p.HL, L.HR))) return extras(p, L, { ...C, FL: C.FR, FR: C.FL, HL: C.HR, HR: C.HL });
  }
  const out = { ...p };
  if (out.base && !POSES[out.base]) out.base = 'stand';
  return out;
}
/** Keys of `p` beyond the old pose `L` (turn, mouth, ears...) laid over the carved pose `C`. */
function extras(p, L, C) {
  for (const k in p) if (!(k in L) && k !== 'base') C[k] = p[k];
  return C;
}

/**
 * A horse, `h` metres high at the withers (a real horse 1.6; monuments 2.5 to 4.5), standing on the origin and
 * facing +z: one smooth carved skin over a skeleton (kit/horse/).
 *
 * - `build`: `'parade'` (default; the heavy horse of the Baroque riding school: Falconet's, Rastrelli's, the
 *   chariot teams; `'heavy'` is the same), `'light'` (a dry Arab or thoroughbred: Klodt), `'cob'` (a massive
 *   short-legged draught horse: Trubetskoy), or numbers over one of them: `{ base: 'parade', barrel: 1.1, legs:
 *   0.96, neckThick: 1.2, head: 1.05, bone: 1.1, ... }` (see `BUILDS` in kit/horse/anatomy.js);
 * - `pose`: a name from `POSES` (`square`, `stand`, `brace`, `walk`, `trot`, `prance`, `levade`, `pesade`, `rear`) or an
 *   object over a `base`:
 *     `pitch` (degrees, nose up, about a point between the hind legs), `drop` (h; the body lowered onto bent
 *     hocks), `lift`, `shift` (h);
 *     `FL`, `FR`: a foreleg, standing `{ z, y, toe, support }` (where the middle of the sole is, in h along the
 *     horse from the origin: 0.345 when square; `y` above 0 with `support: true` = on a rock) or free
 *     `[forearm, cannon, pastern]` (degrees from the plumb line, + = forward; `null` = as it falls);
 *     `HL`, `HR`: a hind leg, standing `{ z, y, tilt, toe, support }` (-0.38 when square; `tilt` leans the cannon)
 *     or free `[thigh, gaskin, cannon, pastern]`;
 *     `neck` (degrees the neck is raised above its natural carriage), `arch` (the crest rounded and the poll
 *     brought over), `head` (the face from the vertical: 40 at rest, 0 = on the bit, plumb), `turn` (the head and
 *     neck turned, + = to the horse's left), `tilt`, `mouth` (opened, degrees), `ears` (1 pricked, 0 at ease, -1
 *     laid back; `earL`, `earR` singly), `flare` (nostrils, 0..1);
 *     a leg given by two numbers is the old `[upper, lower]` (lower measured from the upper segment): a leg
 *     whose old hoof was on the ground stands, the others keep their angles;
 * - `detail`: `'low'` (default; chariots, attics) | `'medium'` | `'high'` (or `'full'`; a monument people walk up
 *   to). The mid level of `'high'` is the low horse, of the others a cheaper one; far is a few boxes;
 * - `mane`: `'fall'` (default) | `'fly'` | `'short'` | `false` | `{ style, side, len }` (`side` 1 = on the left,
 *   -1 = on the right, 0 = parted); `forelock: false`;
 * - `tail`: `'hang'` (default) | `'stream'` | `'ground'` (sweeps down to the ground behind the hooves: the third
 *   support of a rearing bronze) | `'dock'` | `false` | `{ style, lift, swing, len, to: [x, y, z] }` (`to` in
 *   metres, where a `'ground'` tail lands);
 * - `tack`: `true` (bridle, cloth, girth) | `'bridle cloth saddle girth breast shoes'` | `{ bridle: true | {
 *   reins: 'neck' | false | [x, y, z], noseband, browband, bit }, cloth: true | 'cloth' | 'shabrack' | 'skin' | {
 *   kind, from, to, drop }, saddle, girth, breast, shoes }`;
 * - `mouth`, `ears`, `earL`, `earR`, `flare`, `turn` may also stand beside the pose, as options of the horse;
 * - `seed` varies the locks; `finish: false` turns off the statue finish.
 *
 * Returns key points in the caller's frame (metres): `saddle` = `seat` (where a rider sits), `head` = `poll`,
 * `pitch`, `h`, `withers`, `croup`, `tailRoot`, `chest`, `shoulders` [left, right], `girth` { top, bottom, left,
 * right }, `bit` [left, right] (the rings at the corners of the mouth), `nose`, `mouth`, `chin`, `throat`,
 * `forehead`, `eyes`, `headDir` / `headUp` / `headSide` (unit vectors of the head: along the nose, towards the
 * forehead, to the horse's left), `headLen`, `backDir`, `up`, `hoof` { FL, FR, HL, HR: { sole, toe, fetlock,
 * planted } }, `seatWidth`, `barrelDepth`, `tail` { root, end }, and the functions `body(x, y, z)` (a point of the
 * standing horse, in units of h, carried into the pose with the trunk), `surface(u, aDeg, off)` (a point on the
 * skin of the trunk or the neck), `headPoint(l, d, x)` and `section(z)`.
 * @param {import('../geo.js').Geo} g
 * @param {Object} o
 */
export function horse(g, o = {}) {
  const K = drawHorse(g, { ...o, pose: poseFor(o.pose) });
  K.saddle = K.seat;
  K.head = K.poll;
  return K;
}

/** The crotch of a figure above its soles (figure heights): what sits on the horse's back. */
const HIP = 0.455;

/** The half width of the trunk at rest at `(z, y)` (h), for seating a rider: never less than at mid height. */
function halfWidth(R, z, y) {
  const s = sectionOf(R, clamp(z, -0.2, 0.26));
  const v = clamp((y - s.bottom) / (s.top - s.bottom), 0.32, 1);
  if (v >= 1 - s.m) {
    const c = Math.pow((v - (1 - s.m)) / s.m, s.eu / 2);
    return s.w * Math.pow(Math.max(0, 1 - c * c), 1 / s.eu);
  }
  const c = Math.pow(1 - v / (1 - s.m), s.el / 2);
  return s.w * Math.pow(Math.max(0, 1 - c * c), 1 / s.el);
}

const SEATS = new Map();

/**
 * The legs of a rider astride: `[forward, knee, out, roll]` of the figure kit, found so that the thigh lies round
 * the barrel, the shin hangs down the horse's side and the foot is by the girth. `P` = the figure's merged pose,
 * `fo` its options, `fh` its height (m), `h` the horse's, `seatRest` the seat on the horse at rest (h); `delta` =
 * how much more the horse is pitched than its rider (degrees).
 */
function astride(R, h, fh, P, fo, seatRest, delta, key) {
  if (SEATS.has(key)) return SEATS.get(key);
  const k = fh / h;
  const at = (p) => {
    // the figure's frame (figure heights, the crotch on the seat) -> the horse at rest (h)
    const v = rx([p[0] * k, (p[1] - HIP) * k, p[2] * k], [0, 0, 0], -delta);
    return [v[0], seatRest[1] + v[1], seatRest[2] + v[2]];
  };
  const cost = (q) => {
    const S = skeleton(1, { ...P, legR: q, legL: q, astride: true }, fo);
    const L = S.legs[1];
    const kp = at(L.knee), ap = at(L.ankle), mp = at([(L.hip[0] + L.knee[0]) / 2, (L.hip[1] + L.knee[1]) / 2, (L.hip[2] + L.knee[2]) / 2]);
    const gap = (p, r) => p[0] - halfWidth(R, p[2], p[1]) - r * k;
    const dm = gap(mp, 0.06), dk = gap(kp, 0.05), da = gap(ap, 0.036);
    const pen = (d) => d * d * (d < 0 ? 6 : 1);
    // the shin a little behind the plumb line under the knee, the knee below the hip
    const dz = ap[2] - kp[2] + 0.035;
    return 8 * pen(dm) + 8 * pen(dk) + 5 * pen(da) + 3 * dz * dz + 4e-5 * (q[0] - 50) * (q[0] - 50);
  };
  let best = [50, 55, 30, 30], bj = Infinity;
  for (let f = 38; f <= 62; f += 6) for (let kn = 30; kn <= 90; kn += 12) for (let out = 12; out <= 48; out += 9) for (let roll = 0; roll <= 75; roll += 15) {
    const j = cost([f, kn, out, roll]);
    if (j < bj) {
      bj = j;
      best = [f, kn, out, roll];
    }
  }
  for (const step of [4, 2, 1]) {
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 4; i++) for (const s of [-step, step]) {
      const q = best.slice();
      q[i] += s;
      if (q[0] < 30 || q[0] > 64 || q[1] < 10 || q[3] < 0) continue;
      const j = cost(q);
      if (j < bj) {
        bj = j;
        best = q;
      }
    }
  }
  SEATS.set(key, best);
  return best;
}

/**
 * Reins from the rings of a horse's bit to a hand (or anything else): `K` = what `horse` returned, `to` = a point
 * in the same frame, or two points (left rein, right rein), or `'neck'` to lay them on the neck. `sag`: how much
 * they hang (0.05). Drawn in the current material.
 */
export function reins(g, K, to, o = {}) {
  if (g.far || !K || !K.bit) return;
  const skin = new Skin();
  drawReins(skin, { bit: K.bit, surface: K.surface }, to, { w: 0.008 * K.h, th: 0.0035 * K.h, seg: g.near ? 4 : 3, rings: g.near ? undefined : 4, sag: o.sag });
  skin.emit(g, new Finish(g, K.h * 1.5, o.finish !== false), skin.P0, 1);
}

/**
 * An equestrian statue: the options of `horse` plus a rider seated on its back, the thighs round the barrel and
 * the feet by the girth. `h` = height of the horse at the withers; `rider`: options of `figure` (height `1.12 h`,
 * a short tunic; its pose gives the arms and the head: a `pose` object may give `legR` / `legL` itself to
 * override the seat); `reins`: `'L'` | `'R'` (the hand that holds them, when the horse wears a bridle; default the
 * left unless that hand holds something) | `'neck'` | `false`. The plinth under the hooves is the caller's.
 * Returns `{ horse, rider }`: what `horse` and `figure` return.
 * @param {import('../geo.js').Geo} g
 * @param {Object} o
 */
export function rider(g, o = {}) {
  const h = o.h || 2;
  const fo = o.rider || {};
  const fh = fo.h || h * 1.12;
  const T = tackOf(o.tack);
  // which hand takes the reins
  let hand = null;
  if (T && T.bridle && o.reins !== false && o.reins !== 'neck' && !(T.bridle !== true && T.bridle.reins !== undefined)) {
    hand = o.reins === 'R' ? 'R' : o.reins === 'L' ? 'L' : !fo.holdL ? 'L' : !fo.holdR ? 'R' : null;
  }
  const tack = T && T.bridle && hand ? { ...T, bridle: { ...(T.bridle === true ? {} : T.bridle), reins: false } } : o.tack;
  const { rider: _r, reins: _n, ...ho } = o;
  const hr = horse(g, { ...ho, h, tack });
  // the rider leans back with a rearing horse, but less than the horse rears
  const pitch = hr.pitch || 0;
  const lean = pitch * 0.35;
  const R = restOf(o.build);
  const pIn = typeof fo.pose === 'string' ? FIGURE_POSES[fo.pose] : fo.pose;
  const P = { ...FIGURE_POSES.ride, ...(pIn && pIn.base ? FIGURE_POSES[pIn.base] : null), ...pIn };
  const own = pIn && typeof fo.pose === 'object' && (fo.pose.legR || fo.pose.legL);
  let pose = P;
  if (!g.far && !own) {
    // everything the search reads: a seat must not depend on which rider this worker built first
    const key = JSON.stringify([R.B, fh / h, pitch - lean, !!fo.female, !!fo.child, fo.build || '', hr.seatRest, P]);
    const legs = astride(R, h, fh, P, fo, hr.seatRest, pitch - lean, key);
    pose = { ...P, legR: legs, legL: legs, astride: true };
    if (P.lean === undefined || P.lean === FIGURE_POSES.ride.lean) pose.lean = (P.lean || 0) + pitch * 0.12;
  }
  g.push().at(hr.seat[0], hr.seat[1], hr.seat[2]).rotX(-lean).at(0, -fh * HIP, 0);
  const fr = figure(g, { robe: 'short', ...fo, pose, h: fh });
  // the figure answers in its own frame: give its points back in the caller's, like the horse's
  const world = { handR: g.point(...fr.handR), handL: g.point(...fr.handL), head: g.point(...fr.head), top: g.point(0, fr.top, 0) };
  g.pop();
  const m = g.m;
  const out = { ...fr, handR: g.local(world.handR, m), handL: g.local(world.handL, m), head: g.local(world.head, m), top: g.local(world.top, m)[1] };
  if (hand && !g.far) reins(g, hr, hand === 'L' ? out.handL : out.handR, { sag: 0.04 });
  return { horse: hr, rider: out };
}
