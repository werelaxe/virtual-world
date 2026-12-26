/**
 * How a horse moves (life.md §5.2): the gaits, the standing horse, and the pose the vertex shader draws.
 * Pure: no three.js. One `HorseGait` per horse; the carriage simulation moves the horse (position, heading,
 * speed) and calls `update` every frame; `write` packs the pose for the renderer (layout `POSE`).
 *
 * ## Locomotion
 *
 * - **Walk**: four beats, lateral sequence left hind, left fore, right hind, right fore, evenly spaced; duty
 *   factor 0.62; 0.9-1.0 strides a second at 1.5-1.8 m/s. **Trot**: two beats, diagonal pairs (left hind with
 *   right fore), duty 0.42, 1.3 strides a second at 3.0-3.6 m/s. The horse goes into a trot above 2.4 m/s and
 *   back to a walk below 2.0; the timing of the legs blends over a second.
 * - **No sliding**: at touchdown a hoof is planted at a point of the world and stays there through the stance,
 *   whatever the body does (speeding up, braking, turning). The swing carries the hoof from where it left the
 *   ground to where it will land (half a stance length ahead of its neutral spot at the present speed).
 * - **The legs** are solved in the sagittal plane of each leg with the real joints: fore leg shoulder-blade pivot
 *   S, point of shoulder A, elbow E, knee K, fetlock F; hind leg hip P, stifle S, hock T, fetlock F; pastern and
 *   hoof rigid below the fetlock. In stance the knee is straight and the fetlock sinks; the reach is made up by
 *   the shoulder (fore) and by the stifle and hock (hind); a hoof far behind rolls over its toe (breakover), one
 *   far in front lands on its heel. In the swing the knee folds, the hock flexes and the hoof turns its sole back.
 * - **Body**: the withers rise and fall twice a stride, the body rolls with the hind legs, the head nods with the
 *   walk (it drops as each fore hoof lands), the tail sways.
 * - **Standing**: weight on three legs with one hind hoof resting on its toe and the hip on that side dropped,
 *   the head lowered, a weight shift every 30-120 s, tail swishes every 5-20 s, ear flicks, and a head toss when
 *   someone comes within 1.5 m (`startle()`).
 *
 * Events: `contacts` (bit per leg) is set in the frame a hoof touches down, for the hoof sounds.
 */
import { RIG } from './horse.js';

/** Floats of one horse's pose (24 texels of 4). */
export const POSE = 96;
/** Offsets into the pose. */
export const P = Object.freeze({
  X: 0, Y: 1, Z: 2, YAW: 3,
  SCALE: 4, COAT: 5, SEED: 6, FLAGS: 7,
  BOB: 8, PITCH: 9, ROLL: 10, SPARE0: 11,
  NECK_PITCH: 12, NECK_YAW: 13, HEAD_PITCH: 14, HEAD_YAW: 15,
  EAR_L: 16, EAR_R: 17, TAIL_YAW: 18, TAIL_PITCH: 19,
  PLUME: 20, SPARE1: 21, SPARE2: 22, SPARE3: 23,
  LOOK0: 24, // plume colour, rug colour, white socks (bit per leg), blaze
  LOOK1: 28, // cloth colour, dapples 0..1, -, -
  /**
   * Leg segments: leg i (0 LF, 1 RF, 2 LH, 3 RH), segment k (0..3) at `SEG + (i * 4 + k) * 4`: a rigid motion of
   * the sagittal plane `(c, s, oz, oy)`: `z' = oz + c z + s y`, `y' = oy - s z + c y`.
   */
  SEG: 32,
});

/** Gait parameters [walk, trot]. */
const DUTY = [0.62, 0.42];
/** Phase of each leg's touchdown within the stride: LF, RF, LH, RH. */
const OFFSET_WALK = [0.25, 0.75, 0.0, 0.5];
const OFFSET_TROT = [0.5, 0.0, 0.0, 0.5];
/** Peak lift of the hoof in the swing, metres [fore, hind] at walk and at trot. */
const LIFT = [[0.13, 0.1], [0.27, 0.18]];
/** Hoof flexion in the swing, radians [fore, hind]. */
const FLEX = [[1.35, 0.85], [1.9, 1.15]];
/** Hock flexion in the swing (hind), radians. */
const HOCK = [0.55, 0.85];
/** Trot above this speed, back to a walk below the other, m/s. */
const TROT_UP = 2.4;
const TROT_DOWN = 2.0;

/** Stride frequency, strides a second, at speed v (m/s) and gait blend g (0 walk, 1 trot). */
export function strideFrequency(v, g) {
  const fw = Math.min(1.05, Math.max(0.72, 0.62 + 0.2 * v));
  const ft = Math.min(1.42, Math.max(1.2, 1.2 + 0.03 * v));
  return fw + (ft - fw) * g;
}

/** Duty factor (share of the stride a hoof is on the ground) for the gait blend g. */
export function dutyFactor(g) {
  return DUTY[0] + (DUTY[1] - DUTY[0]) * g;
}

/** Touchdown phase of leg i for the gait blend g. */
export function legOffset(i, g) {
  let a = OFFSET_WALK[i];
  let b = OFFSET_TROT[i];
  // go the short way round the circle
  if (b - a > 0.5) b -= 1;
  else if (a - b > 0.5) b += 1;
  const o = a + (b - a) * g;
  return o - Math.floor(o);
}

const frac = (x) => x - Math.floor(x);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (t) => t * t * (3 - 2 * t);

/** Rotate (z, y) by the hoof angle psi (toe down positive) into out[o], out[o+1]. */
function rotPsi(z, y, psi, out, o) {
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  out[o] = z * c + y * s;
  out[o + 1] = -z * s + y * c;
}

/**
 * Middle joint of a two-bone chain from p0 to p2 (sagittal (z, y)), bending so that the joint lies forward of
 * the line when the chain hangs down. Writes the joint into out[o], out[o+1]; returns the reach error (metres the
 * chain falls short of p2, 0 when reached).
 */
export function ik2(p0z, p0y, p2z, p2y, l1, l2, out, o) {
  let dz = p2z - p0z;
  let dy = p2y - p0y;
  let d = Math.sqrt(dz * dz + dy * dy) || 1e-6;
  const uz = dz / d;
  const uy = dy / d;
  const max = l1 + l2 - 1e-5;
  const min = Math.abs(l1 - l2) + 1e-5;
  const err = d > max ? d - max : 0;
  d = clamp(d, min, max);
  const a = (l1 * l1 + d * d - l2 * l2) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  // forward normal of a downward line
  const nz = -uy;
  const ny = uz;
  out[o] = p0z + uz * a + nz * h;
  out[o + 1] = p0y + uy * a + ny * h;
  return err;
}

/* ------------------------------------------------------------------------------- rest constants */

const F_ = RIG.fore;
const H_ = RIG.hind;
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const FORE = {
  S: F_.S,
  lSA: len(F_.S, F_.A),
  lAE: len(F_.A, F_.E),
  lEK: len(F_.E, F_.K),
  lKF: len(F_.K, F_.F),
  dF: [F_.F[0] - F_.H[0], F_.F[1] - F_.H[1]],
  dE: [(F_.E[0] - F_.F[0]) / len(F_.E, F_.F), (F_.E[1] - F_.F[1]) / len(F_.E, F_.F)],
  E: F_.E,
  H: F_.H,
  theta0: Math.atan2(F_.F[0] - F_.S[0], F_.S[1] - F_.F[1]),
};
FORE.lEF = FORE.lEK + FORE.lKF;
const HIND = {
  P: H_.P,
  lPS: len(H_.P, H_.S),
  lST: len(H_.S, H_.T),
  lTF: len(H_.T, H_.F),
  dF: [H_.F[0] - H_.H[0], H_.F[1] - H_.H[1]],
  dT: [(H_.T[0] - H_.F[0]) / len(H_.T, H_.F), (H_.T[1] - H_.F[1]) / len(H_.T, H_.F)],
  H: H_.H,
  theta0: Math.atan2(H_.F[0] - H_.P[0], H_.P[1] - H_.F[1]),
};
/** Toe and heel of the sole relative to the hoof centre, metres along z. */
const TOE = 0.08;
const HEEL = -0.07;
/** Neutral hoof positions (body frame z): mid-stance. */
const NEUTRAL = [F_.H[0] - 0.03, F_.H[0] - 0.03, H_.H[0] + 0.02, H_.H[0] + 0.02];
/** Where a hoof lands ahead of its neutral spot, in stance lengths (it leaves 1 - this behind). */
const LAND = [0.4, 0.4, 0.46, 0.46];
/** Largest stance excursion before the hoof is lifted anyway (teleports, sharp stops), metres. */
const MAX_REACH = 0.85;

const _j = new Float64Array(8);
const _t = new Float64Array(2);

/**
 * The point at distance `rF` from (Fz, Fy) nearest the preferred point (pz, py) (which lies on that circle)
 * that is no further than `rA` from (Az, Ay). Writes out[o], out[o+1]; returns false when the circles do not meet
 * (the point is then put on the line from A to F, as far as it can go).
 */
function within(Az, Ay, rA, Fz, Fy, rF, pz, py, out, o) {
  const ax = pz - Az;
  const ay = py - Ay;
  if (ax * ax + ay * ay <= rA * rA) {
    out[o] = pz;
    out[o + 1] = py;
    return true;
  }
  const dz = Fz - Az;
  const dy = Fy - Ay;
  const d = Math.sqrt(dz * dz + dy * dy) || 1e-6;
  if (d >= rA + rF || d <= Math.abs(rA - rF)) {
    out[o] = Az + (dz / d) * rA;
    out[o + 1] = Ay + (dy / d) * rA;
    return d <= Math.abs(rA - rF);
  }
  const a = (rA * rA - rF * rF + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, rA * rA - a * a));
  const mz = Az + (dz / d) * a;
  const my = Ay + (dy / d) * a;
  const nz = -dy / d;
  const ny = dz / d;
  const z1 = mz + nz * h;
  const y1 = my + ny * h;
  const z2 = mz - nz * h;
  const y2 = my - ny * h;
  if ((z1 - pz) ** 2 + (y1 - py) ** 2 <= (z2 - pz) ** 2 + (y2 - py) ** 2) {
    out[o] = z1;
    out[o + 1] = y1;
  } else {
    out[o] = z2;
    out[o + 1] = y2;
  }
  return true;
}

const _m = new Float64Array(2);

/**
 * Solve one leg. Hoof centre (hz, hy) in the body frame, hoof angle psi (toe down positive; the sole turns about
 * its toe when psi > 0 and about its heel when psi < 0, so a planted hoof stays planted); torso bob, pitch (nose
 * up), roll (left up); x the side of the leg. `swing` 0..1 is the weight of the swing posture, `flexH` the extra
 * flexion of the hock. Writes the joints into `out` (8 floats from `o`: fore A, E, K, F; hind P, S, T, F) and
 * returns the hoof angle used (a stance hoof out of reach rolls over its toe or onto its heel).
 * @returns {number} psi
 */
function solveLeg(fore, x, hz, hy, psi, bob, pitch, roll, swing, flexH, pivot, out, o, err) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const tz = RIG.torso[0];
  const ty = RIG.torso[1];
  const L = fore ? FORE : HIND;
  const piv = fore ? FORE.S : HIND.P;
  const rz = piv[0] - tz;
  const ry = piv[1] - ty;
  const Pz = tz + rz * cp - ry * sp;
  const Py = ty + rz * sp + ry * cp + bob + x * roll;
  pivot[0] = Pz;
  pivot[1] = Py;
  // the upper chain: shoulder blade + arm (fore), thigh + gaskin (hind)
  const rA = fore ? (L.lSA + L.lAE) * 0.995 : (L.lPS + L.lST) * 0.995;
  // the middle bone hanging from the fetlock: forearm + cannon (fore), cannon (hind)
  const rF = fore ? L.lEF : L.lTF;
  // fetlock for a hoof angle p: the sole turns about its toe (p > 0) or its heel (p < 0)
  const fet = (p) => {
    const pv = p >= 0 ? TOE : HEEL;
    rotPsi(-pv, 0, p, _t, 0);
    const cz = hz + pv + _t[0];
    const cy = hy + _t[1];
    rotPsi(L.dF[0], L.dF[1], p, _t, 0);
    _m[0] = cz + _t[0];
    _m[1] = cy + _t[1];
  };
  const short = (p) => {
    fet(p);
    return Math.hypot(_m[0] - Pz, _m[1] - Py) - (rA + rF) * 0.999;
  };
  let used = psi;
  if (short(used) > 0) {
    // out of reach: roll over the toe (hoof behind) or back onto the heel (hoof in front)
    const behind = hz < (fore ? NEUTRAL[0] : NEUTRAL[2]);
    let lo = used;
    let hi = behind ? Math.max(used, 0) + 1.0 : Math.min(used, 0) - 0.5;
    if (short(hi) > 0) used = hi;
    else {
      for (let it = 0; it < 16; it++) {
        const mid = (lo + hi) / 2;
        if (short(mid) > 0) lo = mid;
        else hi = mid;
      }
      used = hi;
    }
  }
  fet(used);
  const Fz = _m[0];
  const Fy = _m[1];
  // limb angle from the rest pose
  const th = Math.atan2(Fz - Pz, Py - Fy) - L.theta0;
  let Uz;
  let Uy;
  if (fore) {
    // stance: forearm and cannon in line, leaning with the leg: the elbow stays under the shoulder, behind a hoof that is
    // ahead (rotPsi turns an upright bone forward for psi > 0)
    rotPsi(L.dE[0], L.dE[1], -1.15 * th, _t, 0);
    Uz = Fz + _t[0] * rF;
    Uy = Fy + _t[1] * rF;
    if (swing > 0) {
      // swing: the elbow follows the shoulder blade forward and up, the knee folds
      rotPsi(FORE.E[0] - FORE.S[0], FORE.E[1] - FORE.S[1], -0.55 * th, _t, 0);
      Uz += (Pz + _t[0] - Uz) * swing;
      Uy += (Py + _t[1] + 0.03 - Uy) * swing;
    }
  } else {
    rotPsi(L.dT[0], L.dT[1], -0.85 * th + flexH * swing, _t, 0);
    Uz = Fz + _t[0] * rF;
    Uy = Fy + _t[1] * rF;
  }
  let e = 0;
  if (fore) {
    if (swing > 0) {
      // the elbow is free; keep it where the shoulder can put it
      const dz = Uz - Pz;
      const dy = Uy - Py;
      const d = Math.hypot(dz, dy);
      if (d > rA) {
        Uz = Pz + (dz / d) * rA;
        Uy = Py + (dy / d) * rA;
      }
      out[o + 2] = Uz;
      out[o + 3] = Uy;
    } else {
      within(Pz, Py, rA, Fz, Fy, rF, Uz, Uy, out, o + 2);
    }
    const Ez = out[o + 2];
    const Ey = out[o + 3];
    e += ik2(Pz, Py, Ez, Ey, L.lSA, L.lAE, out, o);
    e += ik2(Ez, Ey, Fz, Fy, L.lEK, L.lKF, out, o + 4);
    const kz = out[o + 4];
    const ky = out[o + 5];
    const cz = Fz - kz;
    const cy = Fy - ky;
    const cl = Math.hypot(cz, cy) || 1;
    out[o + 6] = kz + (cz / cl) * L.lKF;
    out[o + 7] = ky + (cy / cl) * L.lKF;
  } else {
    within(Pz, Py, rA, Fz, Fy, rF, Uz, Uy, _m, 0);
    const Tz = _m[0];
    const Ty = _m[1];
    out[o] = Pz;
    out[o + 1] = Py;
    e += ik2(Pz, Py, Tz, Ty, L.lPS, L.lST, out, o + 2);
    const sz = out[o + 2];
    const sy = out[o + 3];
    const dz = Tz - sz;
    const dy = Ty - sy;
    const dl = Math.hypot(dz, dy) || 1;
    out[o + 4] = sz + (dz / dl) * L.lST;
    out[o + 5] = sy + (dy / dl) * L.lST;
    const tz2 = out[o + 4];
    const ty2 = out[o + 5];
    const cz = Fz - tz2;
    const cy = Fy - ty2;
    const cl = Math.hypot(cz, cy) || 1;
    out[o + 6] = tz2 + (cz / cl) * L.lTF;
    out[o + 7] = ty2 + (cy / cl) * L.lTF;
  }
  if (err) err[0] = e;
  return used;
}

/**
 * Where the hoof centre is, given the fetlock and the hoof angle (the inverse of the rigid pastern).
 * @returns {[number, number]} [z, y]
 */
export function hoofFromFetlock(fore, Fz, Fy, psi) {
  const L = fore ? FORE : HIND;
  rotPsi(L.dF[0], L.dF[1], psi, _t, 0);
  return [Fz - _t[0], Fy - _t[1]];
}

const _piv = new Float64Array(2);
const _err = new Float64Array(1);

class Leg {
  constructor(i) {
    this.i = i;
    this.fore = i < 2;
    this.x = (i % 2 === 0 ? 1 : -1) * (this.fore ? RIG.fore.x : RIG.hind.x);
    this.stance = true;
    /** Planted hoof centre, world. */
    this.wx = 0;
    this.wy = 0;
    this.wz = 0;
    /** Body-frame hoof at lift-off. */
    this.lz = 0;
    this.ly = 0;
    this.lpsi = 0;
    /** Current body-frame hoof centre and angle. */
    this.hz = NEUTRAL[i];
    this.hy = 0;
    this.psi = 0;
    /** Resting on the toe (standing), 0..1. */
    this.rest = 0;
    /** Reach error of the last solve, metres. */
    this.err = 0;
    /** Slip of the planted point since touchdown (tests), metres. */
    this.slip = 0;
    /** Seconds since the last touchdown (a hoof re-planted out of reach makes no second sound). */
    this.since = 1;
  }
}

/**
 * Locomotion and behaviour of one horse.
 */
export class HorseGait {
  /**
   * @param {number} seed 0..1, fixed per horse (timings of the idle behaviour)
   */
  constructor(seed = 0.5) {
    this.seed = seed;
    this.legs = [0, 1, 2, 3].map((i) => new Leg(i));
    /** Stride phase 0..1. */
    this.phase = seed;
    /** Gait blend: 0 walk, 1 trot. */
    this.g = 0;
    this.trot = false;
    this.v = 0;
    /** World pose of the body (centre on the ground). */
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.placed = false;
    /** Seconds standing still. */
    this.still = 0;
    /** Bits of the legs that touched down in the last update. */
    this.contacts = 0;
    /** Torso and head. */
    this.bob = 0;
    this.pitch = 0;
    this.roll = 0;
    this.neckPitch = 0;
    this.neckYaw = 0;
    this.headPitch = 0;
    this.headYaw = 0;
    this.earL = 0;
    this.earR = 0;
    this.tailYaw = 0;
    this.tailPitch = 0;
    this.plume = 0;
    // idle behaviour
    this._t = seed * 100;
    this._restLeg = seed < 0.5 ? 2 : 3;
    this._shiftAt = 20 + 60 * seed;
    this._swishAt = 3 + 10 * seed;
    this._swish = 0;
    this._earAt = 2 + 5 * seed;
    this._earSide = 0;
    this._ear = 0;
    this._toss = 0;
    this._lookAt = 6 + 9 * seed;
    this._look = 0;
    this._lookTarget = 0;
    this._yawRate = 0;
    this._rng = Math.floor(seed * 2147483646) + 1;
    this._shifting = 0;
    /** Head toss requested (someone close). */
    this._tossCool = 0;
  }

  _rand() {
    // Park-Miller: deterministic per horse
    this._rng = (this._rng * 48271) % 2147483647;
    return (this._rng - 1) / 2147483646;
  }

  /** A person came close: toss the head (once in a while). */
  startle() {
    if (this._tossCool <= 0 && this.v < 0.3) {
      this._toss = 1;
      this._tossCool = 6 + 6 * this._rand();
    }
  }

  /**
   * Put the horse somewhere, all four hooves planted in their neutral spots (a new horse, a teleport).
   * @param {(x: number, z: number) => number} ground
   */
  place(x, z, yaw, ground) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.y = ground ? ground(x, z) : 0;
    this.v = 0;
    for (const L of this.legs) {
      L.stance = true;
      L.hz = NEUTRAL[L.i];
      L.hy = 0;
      L.psi = 0;
      this._toWorld(L.x, L.hz, L);
      L.wy = ground ? ground(L.wx, L.wz) : this.y;
      L.slip = 0;
    }
    this.placed = true;
  }

  _toWorld(bx, bz, out) {
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    out.wx = this.x + bx * c + bz * s;
    out.wz = this.z - bx * s + bz * c;
  }

  /**
   * Advance one frame.
   * @param {number} dt seconds
   * @param {number} x world x of the body centre @param {number} z
   * @param {number} yaw heading (three.js yaw: forward = (sin yaw, cos yaw))
   * @param {number} v speed along the heading, m/s (>= 0)
   * @param {(x: number, z: number) => number} [ground] ground height
   */
  update(dt, x, z, yaw, v, ground) {
    if (!this.placed) this.place(x, z, yaw, ground);
    const dYaw = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this._yawRate += ((dt > 0 ? dYaw / dt : 0) - this._yawRate) * Math.min(1, dt * 4);
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.y = ground ? ground(x, z) : 0;
    this.v = v;
    this._t += dt;
    this.contacts = 0;

    // gait choice with hysteresis, blended over about a second
    if (!this.trot && v > TROT_UP) this.trot = true;
    else if (this.trot && v < TROT_DOWN) this.trot = false;
    const gT = this.trot ? 1 : 0;
    this.g += clamp(gT - this.g, -dt * 0.9, dt * 0.9);
    const g = this.g;
    const beta = dutyFactor(g);

    // standing still: settle the legs first, then stop the stride
    const moving = v > 0.05;
    let busy = false;
    if (!moving) {
      for (const L of this.legs) {
        if (!L.stance) busy = true;
        else if (Math.abs(L.hz - NEUTRAL[L.i]) > 0.22) busy = true;
      }
    }
    this.still = moving ? 0 : this.still + dt;
    const f = moving ? strideFrequency(v, g) : busy ? 0.85 : 0;
    const step = f * dt;
    this.phase = frac(this.phase + step);
    const D = f > 0 ? (v * beta) / f : 0;

    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const ph = this.phase;

    // torso motion
    const walkW = 1 - g;
    const bobAmp = (moving ? 0.014 * walkW + 0.03 * g : 0) * Math.min(1, v / 1.2);
    const bobT = moving ? -Math.cos(4 * Math.PI * (ph - 0.05)) : 0;
    const restRoll = this._restRoll();
    this.bob += (bobAmp * bobT - (moving ? 0 : 0.008 * Math.abs(restRoll) / 0.03) - this.bob) * Math.min(1, dt * 12);
    const rollT = moving ? 0.022 * walkW * Math.sin(2 * Math.PI * ph) - 0.012 * g * Math.sin(2 * Math.PI * ph) : restRoll;
    this.roll += (rollT - this.roll) * Math.min(1, dt * 6);
    const pitchT = moving ? 0.008 * Math.sin(4 * Math.PI * ph) * (walkW + 0.6 * g) : -0.004;
    this.pitch += (pitchT - this.pitch) * Math.min(1, dt * 8);

    for (const L of this.legs) {
      L.since += dt;
      const u = frac(ph - legOffset(L.i, g));
      const inStance = !moving && !busy ? true : u < beta;
      // body-frame coordinates of the planted point
      if (L.stance) {
        const dx = L.wx - x;
        const dz = L.wz - z;
        L.hz = dx * s + dz * c;
        L.hy = L.wy - this.y;
        // teleport or a hard stop far from the spot: lift it (start a swing now)
        if (Math.abs(L.hz - NEUTRAL[L.i]) > MAX_REACH) {
          L.stance = false;
          L.lz = L.hz;
          L.ly = L.hy;
          L.lpsi = 0;
        }
      }
      if (L.stance && !inStance && (moving || busy)) {
        // lift-off
        L.stance = false;
        L.lz = L.hz;
        L.ly = L.hy;
        L.lpsi = L.psi;
      } else if (!L.stance && inStance) {
        // touchdown: plant the hoof where it is
        L.stance = true;
        this._toWorld(L.x, L.hz, L);
        L.wy = ground ? ground(L.wx, L.wz) : this.y;
        L.hy = L.wy - this.y;
        L.slip = 0;
        if (L.since > 0.2) this.contacts |= 1 << L.i;
        L.since = 0;
      }
      let swingW = 0;
      let flexH = 0;
      if (!L.stance) {
        // swing: from the lift-off point to the landing point ahead of the neutral spot
        const sw = clamp(moving || busy ? (u - beta) / (1 - beta) : 1, 0, 1);
        const landZ = NEUTRAL[L.i] + D * LAND[L.i];
        let ly = 0;
        if (ground) {
          const wx = x + L.x * c + landZ * s;
          const wz = z - L.x * s + landZ * c;
          ly = ground(wx, wz) - this.y;
        }
        const e = smooth(sw);
        const gi = g;
        const lift = (L.fore ? LIFT[0][0] * (1 - gi) + LIFT[1][0] * gi : LIFT[0][1] * (1 - gi) + LIFT[1][1] * gi) * clamp(0.45 + D / 0.9, 0.45, 1.15);
        const flex = L.fore ? FLEX[0][0] * (1 - gi) + FLEX[1][0] * gi : FLEX[0][1] * (1 - gi) + FLEX[1][1] * gi;
        const peak = L.fore ? 0.38 : 0.45;
        const bump = Math.sin(Math.PI * Math.pow(sw, Math.log(0.5) / Math.log(peak)));
        L.hz = L.lz + (landZ - L.lz) * e;
        const psiLand = L.fore ? -0.06 : 0;
        L.psi = L.lpsi + (psiLand - L.lpsi) * smooth(clamp(sw * 1.25 - 0.1, 0, 1)) + flex * bump * Math.min(1, D / 0.5 + 0.3);
        let hy = L.ly + (ly - L.ly) * sw + lift * Math.sin(Math.PI * Math.pow(sw, 0.85));
        // keep the toe (or the heel) out of the ground
        const low = L.psi >= 0 ? TOE * Math.sin(L.psi) : -HEEL * Math.sin(-L.psi);
        const gy = L.ly + (ly - L.ly) * sw;
        if (hy < gy + low + 0.002) hy = gy + low + 0.002;
        L.hy = hy;
        swingW = Math.sin(Math.PI * sw) ** 0.7;
        flexH = (HOCK[0] * (1 - gi) + HOCK[1] * gi) * bump * Math.min(1, D / 0.5 + 0.3);
      } else {
        // stance: flat, rolling over the toe at the end (breakover), or resting on the toe (standing)
        const wantRest = !moving && this.still > 2 && L.i === this._restLeg && !busy ? 1 : 0;
        L.rest += clamp(wantRest - L.rest, -dt * 1.6, dt * 1.1);
        let psi = 0.62 * smooth(L.rest);
        if (moving || busy) {
          const k = clamp((u / beta - 0.72) / 0.28, 0, 1);
          psi = Math.max(psi, (L.fore ? 0.55 : 0.4) * k * k * Math.min(1, D / 0.6 + 0.2));
        }
        L.psi = psi;
      }
      const o = 0;
      const psi = solveLeg(L.fore, L.x, L.hz, L.hy, L.psi, this.bob, this.pitch, this.roll, swingW, flexH, _piv, this._joints || (this._joints = new Float64Array(32)), L.i * 8 + o, _err);
      L.err = _err[0];
      if (L.stance) {
        L.psi = psi;
        // how far the drawn hoof is from the planted point (for the tests)
        const j = this._joints;
        const [hz, hy] = hoofFromFetlock(L.fore, j[L.i * 8 + 6], j[L.i * 8 + 7], psi);
        const piv = psi >= 0 ? TOE : HEEL;
        // the sole's pivot must be where the planted centre's pivot was
        rotPsi(-piv, 0, psi, _t, 0);
        const pz = hz - _t[0];
        const py = hy - _t[1];
        L.slip = Math.max(L.slip, Math.hypot(pz - (L.hz + piv), py - L.hy));
      } else L.psi = psi;
    }

    this._head(dt, moving, ph, g);
    this._tail(dt, moving, ph, g);
  }

  /** Roll of the standing horse towards the resting hind leg. */
  _restRoll() {
    const L = this.legs[this._restLeg];
    const side = L.x > 0 ? 1 : -1;
    return -0.028 * side * smooth(L.rest);
  }

  _head(dt, moving, ph, g) {
    const T = this._t;
    // idle: weight shift, looking about, ear flicks
    if (!moving && this.still > 2) {
      if (T > this._shiftAt) {
        this._restLeg = this._restLeg === 2 ? 3 : 2;
        this._shiftAt = T + 30 + 90 * this._rand();
        this.contacts |= 1 << this._restLeg;
      }
      if (T > this._lookAt) {
        this._lookTarget = (this._rand() - 0.5) * 0.7;
        this._lookAt = T + 4 + 10 * this._rand();
      }
    } else {
      this._lookTarget = clamp(this._yawRate * 0.25, -0.25, 0.25);
    }
    this._look += (this._lookTarget - this._look) * Math.min(1, dt * 1.5);
    if (this._tossCool > 0) this._tossCool -= dt;
    // head nod of the walk: the head drops as a fore hoof lands
    const walkW = 1 - g;
    const nod = moving ? 0.07 * walkW * Math.cos(4 * Math.PI * (ph - 0.25 - 0.06)) + 0.015 * g * Math.cos(4 * Math.PI * ph) : 0;
    const base = moving ? -0.02 + 0.05 * g : -0.13 - 0.04 * Math.sin(T * 0.21 + this.seed * 9);
    let toss = 0;
    if (this._toss > 0) {
      const k = 1 - this._toss;
      toss = Math.sin(k * Math.PI * 2.2) * 0.35 * (1 - k);
      this._toss = Math.max(0, this._toss - dt / 0.9);
    }
    const npT = base + nod * 0.6 + toss;
    this.neckPitch += (npT - this.neckPitch) * Math.min(1, dt * 8);
    this.headPitch += (nod * 0.4 + toss * 0.4 + (moving ? 0 : -0.05) - this.headPitch) * Math.min(1, dt * 8);
    this.neckYaw += (this._look * 0.6 - this.neckYaw) * Math.min(1, dt * 3);
    this.headYaw += (this._look * 0.4 - this.headYaw) * Math.min(1, dt * 3);
    // ears: forward in motion, flicks at rest
    let eL = moving ? -0.15 : 0.05;
    let eR = eL;
    if (T > this._earAt) {
      this._earSide = this._rand() < 0.5 ? 1 : -1;
      this._ear = 1;
      this._earAt = T + (moving ? 4 : 2) + 6 * this._rand();
    }
    if (this._ear > 0) {
      this._ear = Math.max(0, this._ear - dt / 0.8);
      const k = Math.sin(Math.PI * (1 - this._ear));
      if (this._earSide > 0) eL += 0.7 * k;
      else eR += 0.7 * k;
    }
    this.earL += (eL - this.earL) * Math.min(1, dt * 14);
    this.earR += (eR - this.earR) * Math.min(1, dt * 14);
    this.plume += ((moving ? 0.12 * Math.sin(4 * Math.PI * ph) * (0.4 + g) : 0.02 * Math.sin(T * 1.3)) - this.plume) * Math.min(1, dt * 6);
  }

  _tail(dt, moving, ph, g) {
    const T = this._t;
    let yawT;
    let pitchT;
    if (moving) {
      yawT = 0.09 * Math.sin(2 * Math.PI * ph) * (1 - 0.5 * g);
      pitchT = 0.05 + 0.08 * g;
    } else {
      if (T > this._swishAt) {
        this._swish = 1;
        this._swishAt = T + 5 + 15 * this._rand();
        this._swishDir = this._rand() < 0.5 ? 1 : -1;
      }
      yawT = 0;
      pitchT = 0;
      if (this._swish > 0) {
        const k = 1 - this._swish;
        yawT = this._swishDir * 0.55 * Math.sin(k * Math.PI * 2) * (1 - k * 0.5);
        pitchT = 0.12 * Math.sin(k * Math.PI);
        this._swish = Math.max(0, this._swish - dt / 1.3);
      }
    }
    this.tailYaw += (yawT - this.tailYaw) * Math.min(1, dt * 7);
    this.tailPitch += (pitchT - this.tailPitch) * Math.min(1, dt * 5);
  }

  /**
   * Pack the pose for the renderer.
   * @param {Float32Array} out @param {number} o offset (multiple of `POSE`)
   * @param {{scale?: number, coat?: number, seed?: number, flags?: number, look0?: number[], look1?: number[]}} look
   */
  write(out, o, look) {
    out[o + P.X] = this.x;
    out[o + P.Y] = this.y;
    out[o + P.Z] = this.z;
    out[o + P.YAW] = this.yaw;
    out[o + P.SCALE] = look.scale || 1;
    out[o + P.COAT] = look.coat || 0;
    out[o + P.SEED] = look.seed !== undefined ? look.seed : this.seed;
    out[o + P.FLAGS] = look.flags || 0;
    out[o + P.BOB] = this.bob;
    out[o + P.PITCH] = this.pitch;
    out[o + P.ROLL] = this.roll;
    out[o + P.SPARE0] = 0;
    out[o + P.NECK_PITCH] = this.neckPitch;
    out[o + P.NECK_YAW] = this.neckYaw;
    out[o + P.HEAD_PITCH] = this.headPitch;
    out[o + P.HEAD_YAW] = this.headYaw;
    out[o + P.EAR_L] = this.earL;
    out[o + P.EAR_R] = this.earR;
    out[o + P.TAIL_YAW] = this.tailYaw;
    out[o + P.TAIL_PITCH] = this.tailPitch;
    out[o + P.PLUME] = this.plume;
    out[o + P.SPARE1] = 0;
    out[o + P.SPARE2] = 0;
    out[o + P.SPARE3] = 0;
    for (let k = 0; k < 4; k++) {
      out[o + P.LOOK0 + k] = look.look0 ? look.look0[k] || 0 : 0;
      out[o + P.LOOK1 + k] = look.look1 ? look.look1[k] || 0 : 0;
    }
    if (!this._joints) this._joints = new Float64Array(32);
    segmentMotions(this._joints, this.legs, out, o + P.SEG);
  }
}

/** Rest joint chains `[z, y]`: fore A, E, K, F; hind P, S, T, F. */
const REST_CHAIN = [
  [F_.A, F_.E, F_.K, F_.F],
  [F_.A, F_.E, F_.K, F_.F],
  [H_.P, H_.S, H_.T, H_.F],
  [H_.P, H_.S, H_.T, H_.F],
];

/**
 * The rigid motion of each leg segment from the solved joints (layout of `P.SEG`).
 * @param {ArrayLike<number>} joints 32 floats: per leg 4 joints `[z, y]`
 * @param {{psi: number}[]} legs hoof angles
 * @param {Float32Array|number[]} out @param {number} o
 */
export function segmentMotions(joints, legs, out, o) {
  for (let i = 0; i < 4; i++) {
    const R = REST_CHAIN[i];
    const j = i * 8;
    const unset = joints[j] === 0 && joints[j + 1] === 0;
    for (let k = 0; k < 4; k++) {
      const q = o + (i * 4 + k) * 4;
      if (unset) {
        out[q] = 1;
        out[q + 1] = 0;
        out[q + 2] = 0;
        out[q + 3] = 0;
        continue;
      }
      let psi;
      let pz;
      let py;
      let rz;
      let ry;
      if (k < 3) {
        const a0 = Math.atan2(R[k + 1][1] - R[k][1], R[k + 1][0] - R[k][0]);
        const a1 = Math.atan2(joints[j + 2 * k + 3] - joints[j + 2 * k + 1], joints[j + 2 * k + 2] - joints[j + 2 * k]);
        psi = a0 - a1;
        pz = joints[j + 2 * k];
        py = joints[j + 2 * k + 1];
        rz = R[k][0];
        ry = R[k][1];
      } else {
        psi = legs[i].psi;
        pz = joints[j + 6];
        py = joints[j + 7];
        rz = R[3][0];
        ry = R[3][1];
      }
      const c = Math.cos(psi);
      const s = Math.sin(psi);
      out[q] = c;
      out[q + 1] = s;
      out[q + 2] = pz - (rz * c + ry * s);
      out[q + 3] = py - (-rz * s + ry * c);
    }
  }
}

/** Neutral hoof positions in the body frame (tests). */
export const NEUTRAL_Z = NEUTRAL;
