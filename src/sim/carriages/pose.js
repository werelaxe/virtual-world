/**
 * The horse's vertex posing on the CPU: the same transform as the vertex shader in render.js (keep the two in
 * step). Used to find where posed points are (the bit rings for the reins, the hames' hooks for the traces) and by
 * the tests and previews.
 */
import { RIG, PART, COLLAR_WEIGHT } from './horse.js';
import { P } from './gait.js';

function pitch(p, pz, py, a, out) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const rz = p[2] - pz;
  const ry = p[1] - py;
  out[0] = p[0];
  out[1] = py + rz * s + ry * c;
  out[2] = pz + rz * c - ry * s;
}

function yaw(p, z0, b, out) {
  const c = Math.cos(b);
  const s = Math.sin(b);
  const z = p[2] - z0;
  const x = p[0];
  out[0] = x * c + z * s;
  out[1] = p[1];
  out[2] = z0 - x * s + z * c;
}

function seg(p, pose, q, out) {
  const c = pose[q];
  const s = pose[q + 1];
  const y = p[1];
  const z = p[2];
  out[0] = p[0];
  out[1] = pose[q + 3] - s * z + c * y;
  out[2] = pose[q + 2] + c * z + s * y;
}

function torso(p, pose, o, out) {
  pitch(p, RIG.torso[0], RIG.torso[1], pose[o + P.PITCH], out);
  out[1] += pose[o + P.BOB] + p[0] * pose[o + P.ROLL];
}

const _a = [0, 0, 0];
const _b = [0, 0, 0];

/**
 * Pose one model-space point.
 * @param {ArrayLike<number>} pose packed poses (gait.js `POSE` floats per horse) @param {number} o offset
 * @param {ArrayLike<number>} rig the vertex's `a` attribute (part, ...)
 * @param {ArrayLike<number>} p model position [x, y, z]
 * @param {number[]} out world position
 * @param {boolean} [local] stop in the horse's frame (no scale, yaw, translation)
 * @returns {number[]} out
 */
export function posePoint(pose, o, rig, p, out, local = false) {
  const part = Math.round(rig[0]);
  let q = [p[0], p[1], p[2]];
  if (part === PART.LEG) {
    const leg = Math.round(rig[1]);
    const k = Math.round(rig[2]);
    seg(q, pose, o + P.SEG + (leg * 4 + k) * 4, _a);
    const w = rig[3];
    if (w > 0.001) {
      if (k === 0) torso(q, pose, o, _b);
      else seg(q, pose, o + P.SEG + (leg * 4 + k - 1) * 4, _b);
      for (let i = 0; i < 3; i++) _a[i] += (_b[i] - _a[i]) * w;
    }
    q = _a.slice();
  } else {
    if (part !== PART.BODY) {
      if (part === PART.TAIL) {
        const u = rig[1];
        pitch(q, RIG.tail[0], RIG.tail[1], -pose[o + P.TAIL_PITCH] * (0.4 + 0.6 * u), _a);
        yaw(_a, RIG.tail[0], pose[o + P.TAIL_YAW] * (0.25 + 0.75 * u), q);
      } else {
        let wn = 1;
        let wh = 1;
        if (part === PART.NECK) {
          wn = rig[1];
          wh = rig[2];
        }
        if (part === PART.EAR) {
          const e = rig[1] > 0 ? pose[o + P.EAR_L] : pose[o + P.EAR_R];
          const t = Math.min(1, Math.max(0, rig[2] / 0.25));
          const k = t * t * (3 - 2 * t);
          pitch(q, RIG.ear[2], RIG.ear[1], -e, _a);
          for (let i = 0; i < 3; i++) q[i] += (_a[i] - q[i]) * k;
        }
        if (part === PART.PLUME) {
          q[2] += pose[o + P.PLUME] * rig[1] * 0.12;
          q[0] += pose[o + P.PLUME] * rig[1] * 0.05;
        }
        pitch(q, RIG.poll[0], RIG.poll[1], pose[o + P.HEAD_PITCH] * wh, _a);
        yaw(_a, RIG.poll[0], pose[o + P.HEAD_YAW] * wh, _b);
        pitch(_b, RIG.neck[0], RIG.neck[1], pose[o + P.NECK_PITCH] * wn, _a);
        yaw(_a, RIG.neck[0], pose[o + P.NECK_YAW] * wn, q);
      }
    }
    torso(q, pose, o, _a);
    q = _a.slice();
  }
  if (local) {
    out[0] = q[0];
    out[1] = q[1];
    out[2] = q[2];
    return out;
  }
  const sc = pose[o + P.SCALE] || 1;
  const c = Math.cos(pose[o + P.YAW]);
  const s = Math.sin(pose[o + P.YAW]);
  const x = q[0] * sc;
  const y = q[1] * sc;
  const z = q[2] * sc;
  out[0] = pose[o + P.X] + x * c + z * s;
  out[1] = pose[o + P.Y] + y;
  out[2] = pose[o + P.Z] - x * s + z * c;
  return out;
}

const HEAD_RIG = [PART.HEAD, 0, 0, 0];
const NECK_RIG = [PART.NECK, COLLAR_WEIGHT, 0, 0];

/**
 * World position of the bit ring on one side (where the rein ends).
 * @param {ArrayLike<number>} pose @param {number} o @param {number} side +1 left, -1 right @param {number[]} out
 */
export function bitPoint(pose, o, side, out) {
  return posePoint(pose, o, HEAD_RIG, [side * RIG.bit[0], RIG.bit[1], RIG.bit[2]], out);
}

/**
 * World position of the hames' trace hook on one side (where the trace starts).
 * @param {ArrayLike<number>} pose @param {number} o @param {number} side @param {number[]} out
 */
export function hookPoint(pose, o, side, out) {
  return posePoint(pose, o, NECK_RIG, [side * RIG.hook[0], RIG.hook[1], RIG.hook[2]], out);
}
