/**
 * A pair of white doves let go by newlyweds (life.md 6.5: "pose, release doves, drink"). The bride and the groom
 * hold a bird each before the breast, throw their hands up together, and the birds climb in a widening turn over
 * the party and away. Everything is a function of the time since the birds were handed over: nothing to simulate.
 *
 * Pure, no three.js; scenes.js poses the couple and draws the birds.
 */
import { DOVE_HOLD, DOVE_UP } from './rig.js';

/** A party lets doves go once in this many seconds (the handler has several pairs; parties change by the half hour). */
export const DOVE_EVERY = 200;
/** The birds are in the hands, seconds after the hand-over: from here ... */
export const DOVE_TAKE = 0.9;
/** ... to here, when they are let go. */
export const DOVE_GO = 24;
/** They are watched for this long, seconds. */
export const DOVE_FLY = 16;
/** The hands go up in this time, stay up and come down again in these, seconds. */
const THROW = 0.45;
const WAVE = 2.4;
const DOWN = 1.5;

/** The hands of the couple `t` seconds after the hand-over: 0 .. DOVE_UP (rig.js), or -1 when they are their own again. */
export function doveHands(t) {
  if (t < 0 || t >= DOVE_GO + WAVE + DOWN) return -1;
  if (t < DOVE_TAKE) return Math.round((t / DOVE_TAKE) * DOVE_HOLD);
  if (t < DOVE_GO - THROW) return DOVE_HOLD;
  if (t < DOVE_GO) return Math.round(DOVE_HOLD + (1 - (DOVE_GO - t) / THROW) * (DOVE_UP - DOVE_HOLD));
  if (t < DOVE_GO + WAVE) return DOVE_UP;
  return Math.round((1 - (t - DOVE_GO - WAVE) / DOWN) * DOVE_UP);
}

/** How high the hands with the bird are over the ground at a step of `doveHands`, metres at 1.75 m, and how far forward. */
export function doveAt(step, out) {
  const s = (a, b) => {
    const u = Math.min(Math.max((step - a) / (b - a), 0), 1);
    return u * u * (3 - 2 * u);
  };
  const p = s(0, DOVE_HOLD);
  const q = s(DOVE_HOLD, DOVE_UP);
  // (the hand reaches 9-10 cm past the wrist the pose is given for)
  out.up = (0.875 + 0.24 * p) * (1 - q) + 1.86 * q;
  out.fwd = (0.1 + 0.2 * p) * (1 - q) + 0.34 * q;
  return out;
}

/** Where a bird is `s` seconds after it was let go, from the hands: x and z in metres, y up. `side` 1 turns left. */
function path(s, side, a0, out) {
  const r = 0.75 * s + 0.2 * s * s;
  const a = a0 - side * 2.1 * Math.log(1 + 0.42 * s);
  out.x = Math.sin(a) * r;
  out.z = -Math.cos(a) * r;
  out.y = 2.5 * (1 - Math.exp(-1.4 * s)) + 1.05 * s + 0.045 * s * s;
}

const _p = { x: 0, y: 0, z: 0 };
const _q = { x: 0, y: 0, z: 0 };

/**
 * A bird on the wing `s` seconds after it was let go: its place from the hands, the yaw it flies along (as gear.js: it
 * faces (-sin yaw, -cos yaw)), its climb and its bank, and its size (it goes out over the last two seconds, far away).
 * @param {number} s @param {number} side 1 turns left, -1 right @param {number} a0 the way it is thrown, `yawOf`
 */
export function doveFlight(s, side, a0, out) {
  path(s, side, a0, _p);
  path(s + 0.05, side, a0, _q);
  const dx = _q.x - _p.x;
  const dz = _q.z - _p.z;
  out.x = _p.x;
  out.y = _p.y;
  out.z = _p.z;
  out.yaw = Math.atan2(-dx, -dz);
  out.pitch = 0.75 * Math.atan2(_q.y - _p.y, Math.sqrt(dx * dx + dz * dz));
  out.roll = side * 0.38 * Math.min(1, s);
  out.scale = s > DOVE_FLY - 2 ? Math.max(0, (DOVE_FLY - s) / 2) : 1;
  return out;
}
