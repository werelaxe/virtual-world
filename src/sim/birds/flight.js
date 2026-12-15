/**
 * Flight paths of one bird, written straight into the bird's own fields (nothing is allocated per frame).
 *
 * Two kinds of path:
 * - ORBIT: a launch from where the bird stands, blended into a circle (a flock's circuit, a gull soaring), and
 *   at the end an optional landing glide that decelerates onto a target. The circle's centre may move while
 *   the bird is on it (a gull following a boat, a circuit drifting downwind): the path stays continuous.
 * - CURVE: a cubic Bezier from A to B, eased in and out (a hop onto a tree, into a bush, down from a roof, an
 *   arrival from out of sight, a departure).
 *
 * The bird's position is its body centre. Pure functions of plain numbers: unit tested in node.
 */

/** Flight kinds. */
export const FM = Object.freeze({ NONE: 0, ORBIT: 1, CURVE: 2 });

/** Gravity, for the bank angle of a turn. */
const G = 9.81;

export const smooth01 = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const smooth = (a, b, x) => smooth01((x - a) / (b - a));

/**
 * The fields a flying bird carries (see `Bird` in flocks.js). Listed here so the path code is readable on its own.
 * @typedef {Object} FlightState
 * @property {number} fm `FM`
 * @property {number} ft seconds since the start of the path
 * @property {number} p0x @property {number} p0y @property {number} p0z start (body centre)
 * @property {number} v0x @property {number} v0y @property {number} v0z launch velocity (ORBIT)
 * @property {number} T1 ORBIT: seconds over which the launch blends into the circle
 * @property {number} ocx @property {number} ocy @property {number} ocz circle centre; `ocy` the base height
 * @property {number} oR radius @property {number} ow angular speed, rad/s (sign: direction of turn)
 * @property {number} oth angle at t = 0 @property {number} oH height of the circle above `ocy`
 * @property {number} oClimb seconds to reach `oH` @property {number} odh individual height offset
 * @property {number} T2 ORBIT: time at which the landing starts (Infinity: never)
 * @property {number} T3 ORBIT: duration of the landing glide (computed when it starts)
 * @property {number} lx @property {number} ly @property {number} lz landing target (body centre)
 * @property {number} ax @property {number} ay @property {number} az ORBIT: where the landing glide started
 * @property {number} b1x @property {number} b1y @property {number} b1z CURVE control points
 * @property {number} b2x @property {number} b2y @property {number} b2z
 * @property {number} bT CURVE duration, seconds
 * @property {number} bEase 0: eased in and out; 1: eased in only (departures keep their speed)
 */

/**
 * Start an orbit.
 * @param {FlightState} b
 * @param {number} x @param {number} y @param {number} z where the bird is now (body centre)
 * @param {number} vx @param {number} vy @param {number} vz launch velocity
 * @param {{cx: number, cy: number, cz: number, R: number, w: number, th0: number, H: number, climb: number}} c the circle
 * @param {number} lag seconds behind the circle's leader (a flock strings out)
 * @param {number} dh height offset in the flock
 * @param {number} dr radius offset in the flock
 * @param {number} T1 seconds of blending from the launch into the circle
 */
export function startOrbit(b, x, y, z, vx, vy, vz, c, lag, dh, dr, T1) {
  b.fm = 1;
  b.ft = 0;
  b.p0x = x;
  b.p0y = y;
  b.p0z = z;
  b.v0x = vx;
  b.v0y = vy;
  b.v0z = vz;
  b.T1 = T1;
  b.ocx = c.cx;
  b.ocy = c.cy;
  b.ocz = c.cz;
  b.oR = c.R + dr;
  b.ow = c.w;
  b.oth = c.th0 - c.w * lag;
  b.oH = c.H;
  b.oClimb = c.climb;
  b.odh = dh;
  b.T2 = Infinity;
  b.T3 = 0;
  b.ax = b.ay = b.az = 0;
}

/**
 * Point of the circle at time t (no launch, no landing).
 * @param {FlightState} b @param {number} t @param {{x: number, y: number, z: number}} out
 */
export function orbitPoint(b, t, out) {
  const th = b.oth + b.ow * t;
  out.x = b.ocx + b.oR * Math.cos(th);
  out.z = b.ocz + b.oR * Math.sin(th);
  out.y = b.ocy + (b.oH + b.odh) * smooth(0, b.oClimb, t) + 0.5 * Math.sin(th * 2 + b.odh * 3);
  return out;
}

const _o = { x: 0, y: 0, z: 0 };

/**
 * Position on the path at time t.
 * @param {FlightState} b @param {number} t @param {{x: number, y: number, z: number}} out
 * @returns {boolean} true when the path has ended (landed, or the curve is complete)
 */
export function flightPoint(b, t, out) {
  if (b.fm === 2) {
    const u = b.bT > 0 ? Math.min(1, t / b.bT) : 1;
    const e = b.bEase;
    const s = e === 1 ? u * u : e === 2 ? 1 - (1 - u) * (1 - u) : e === 3 ? u : smooth01(u);
    const r = 1 - s;
    const k0 = r * r * r;
    const k1 = 3 * r * r * s;
    const k2 = 3 * r * s * s;
    const k3 = s * s * s;
    out.x = k0 * b.p0x + k1 * b.b1x + k2 * b.b2x + k3 * b.lx;
    out.y = k0 * b.p0y + k1 * b.b1y + k2 * b.b2y + k3 * b.ly;
    out.z = k0 * b.p0z + k1 * b.b1z + k2 * b.b2z + k3 * b.lz;
    return u >= 1;
  }
  orbitPoint(b, t, _o);
  if (t < b.T1) {
    // launch: thrown away from the threat and climbing, then drawn onto the circle
    const s = smooth01(t / b.T1);
    const ax = b.p0x + b.v0x * t;
    const ay = b.p0y + b.v0y * t + 0.6 * t * t;
    const az = b.p0z + b.v0z * t;
    out.x = ax + (_o.x - ax) * s;
    out.y = ay + (_o.y - ay) * s;
    out.z = az + (_o.z - az) * s;
    return false;
  }
  if (t < b.T2) {
    out.x = _o.x;
    out.y = _o.y;
    out.z = _o.z;
    return false;
  }
  // landing glide: leave the circle and slow down onto the target
  const tau = b.T3 > 0 ? (t - b.T2) / b.T3 : 1;
  if (tau >= 1) {
    out.x = b.lx;
    out.y = b.ly;
    out.z = b.lz;
    return true;
  }
  const r = (1 - tau) * (1 - tau);
  const cx = b.lx + (b.ax - b.lx) * r;
  const cy = b.ly + (b.ay - b.ly) * r;
  const cz = b.lz + (b.az - b.lz) * r;
  const s = smooth01(tau / 0.55);
  out.x = _o.x + (cx - _o.x) * s;
  out.y = _o.y + (cy - _o.y) * s;
  out.z = _o.z + (cz - _o.z) * s;
  return false;
}

/**
 * End an orbit: glide down onto a target from the current point of the circle, starting at time `t`.
 * @param {FlightState} b @param {number} t now (seconds since the start of the path)
 * @param {number} x @param {number} y @param {number} z target (body centre)
 * @param {number} speed air speed on the circle, m/s (sets the length of the glide)
 */
export function landOrbit(b, t, x, y, z, speed) {
  orbitPoint(b, t, _o);
  b.T2 = Math.max(t, b.T1);
  b.ax = _o.x;
  b.ay = _o.y;
  b.az = _o.z;
  b.lx = x;
  b.ly = y;
  b.lz = z;
  const d = Math.hypot(_o.x - x, _o.y - y, _o.z - z);
  b.T3 = Math.min(9, Math.max(1.6, (2 * d) / Math.max(1, speed)));
}

/**
 * Start a Bezier flight from (x0, y0, z0) to (x3, y3, z3).
 * @param {FlightState} b
 * @param {number} h1 how far the path rises above the start at its first third
 * @param {number} h2 the same above the end, at its last third
 * @param {number} speed m/s along the way (sets the duration)
 * @param {number} [ease] 0 eased in and out (lands), 1 eased in only (keeps flying), 2 eased out only (comes in flying
 *   and lands), 3 not eased (a leg in the middle of a route)
 */
export function startCurve(b, x0, y0, z0, x3, y3, z3, h1, h2, speed, ease = 0) {
  b.fm = 2;
  b.ft = 0;
  b.p0x = x0;
  b.p0y = y0;
  b.p0z = z0;
  b.lx = x3;
  b.ly = y3;
  b.lz = z3;
  const dx = x3 - x0;
  const dz = z3 - z0;
  b.b1x = x0 + dx * 0.3;
  b.b1z = z0 + dz * 0.3;
  b.b1y = y0 + (y3 - y0) * 0.3 + h1;
  b.b2x = x3 - dx * 0.3;
  b.b2z = z3 - dz * 0.3;
  b.b2y = y3 - (y3 - y0) * 0.3 + h2;
  const len = Math.hypot(dx, dz) + Math.abs(y3 - y0) * 0.6 + (Math.abs(h1) + Math.abs(h2)) * 0.5;
  // an eased curve averages 2/3 of its peak speed
  b.bT = Math.max(0.5, (len / Math.max(0.5, speed)) * (ease === 3 ? 1 : ease === 1 || ease === 2 ? 1.15 : 1.4));
  b.bEase = ease;
  b.T2 = Infinity;
}

/**
 * A point of the current curve at the curve parameter `s` (0..1, before easing): for checking a path.
 * @param {FlightState} b @param {number} s @param {{x: number, y: number, z: number}} out
 */
export function curveAt(b, s, out) {
  const r = 1 - s;
  const k0 = r * r * r;
  const k1 = 3 * r * r * s;
  const k2 = 3 * r * s * s;
  const k3 = s * s * s;
  out.x = k0 * b.p0x + k1 * b.b1x + k2 * b.b2x + k3 * b.lx;
  out.y = k0 * b.p0y + k1 * b.b1y + k2 * b.b2y + k3 * b.ly;
  out.z = k0 * b.p0z + k1 * b.b1z + k2 * b.b2z + k3 * b.lz;
  return out;
}

/**
 * Heading, pitch and bank from the velocity of a flying body.
 * @param {{vx: number, vy: number, vz: number, yaw: number, pitch: number, roll: number}} b velocity in, angles in and out
 * @param {number} dt
 * @param {number} [maxBank] radians
 */
export function attitude(b, dt, maxBank = 0.75) {
  const h = Math.hypot(b.vx, b.vz);
  if (h > 0.4) {
    const yaw = Math.atan2(b.vx, -b.vz);
    let dy = yaw - b.yaw;
    if (dy > Math.PI) dy -= Math.PI * 2;
    else if (dy < -Math.PI) dy += Math.PI * 2;
    const k = 1 - Math.exp(-dt * 10);
    const rate = dt > 0 ? (dy * k) / dt : 0;
    b.yaw += dy * k;
    if (b.yaw > Math.PI) b.yaw -= Math.PI * 2;
    else if (b.yaw < -Math.PI) b.yaw += Math.PI * 2;
    // a coordinated turn: tan(bank) = v * yawRate / g; a turn to the right (yaw growing) banks right
    let roll = Math.atan((h * rate) / G);
    roll = roll > maxBank ? maxBank : roll < -maxBank ? -maxBank : roll;
    b.roll += (roll - b.roll) * (1 - Math.exp(-dt * 5));
  } else {
    b.roll += (0 - b.roll) * (1 - Math.exp(-dt * 5));
  }
  let pitch = Math.atan2(b.vy, Math.max(h, 0.5)) * 0.8;
  pitch = pitch > 0.7 ? 0.7 : pitch < -0.6 ? -0.6 : pitch;
  b.pitch += (pitch - b.pitch) * (1 - Math.exp(-dt * 6));
}
