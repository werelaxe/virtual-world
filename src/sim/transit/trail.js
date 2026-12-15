/**
 * The path a vehicle's front has travelled, and the placement of its sections, joints, bogies and trolley poles
 * on it. Pure (no three.js), used by sim.js and the tests.
 *
 * A `Trail` is a ring buffer of points along the path of the vehicle's front reference point (the front axle of
 * a bus, the front bogie of a tram), one every `spacing` metres, each with its arc length, height and the point
 * of the overhead wire line above it (trolleybuses). Every section hangs on two reference points of the trail
 * (catalog `modelInfo`: axles, pivots, bogies) at the section's chord, found by walking back along the trail,
 * so the sections follow the path exactly as rigid bodies joined at shared pivots: an articulated bus or a tram
 * bends at its joints without gaps, and a tram's bogies stand on the rails (the trail *is* the rail line).
 *
 * ```js
 * const tr = new Trail(); tr.reset(x, y, z, hx, hz, 40);        // a straight run-up behind the front
 * tr.push(x, y, z, wx, wz);                                       // each frame, the new front point
 * const pose = new VehiclePose(modelInfo(MODELS[k])); placeVehicle(tr, info, pose);
 * pose.sx[i], pose.sy[i], pose.sz[i], pose.yaw[i], pose.pitch[i]  // section centres
 * ```
 */

const TAU = Math.PI * 2;

/** Wrap an angle to [-pi, pi). */
export function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

export class Trail {
  /**
   * @param {number} [capacity] points kept (capacity * spacing metres of path)
   * @param {number} [spacing] metres between points
   */
  constructor(capacity = 160, spacing = 0.4) {
    this.cap = capacity;
    this.spacing = spacing;
    this.x = new Float64Array(capacity);
    this.y = new Float64Array(capacity);
    this.z = new Float64Array(capacity);
    this.s = new Float64Array(capacity);
    this.wx = new Float64Array(capacity);
    this.wz = new Float64Array(capacity);
    /** 1 where the wire line is known at this point. */
    this.wk = new Uint8Array(capacity);
    this.head = -1;
    this.n = 0;
  }

  /** Arc length of the front. */
  get front() {
    return this.n ? this.s[this.head] : 0;
  }

  /** Length of path kept behind the front. */
  get length() {
    if (this.n < 2) return 0;
    return this.s[this.head] - this.s[this._idx(this.n - 1)];
  }

  /** Index of the k-th point back from the head (0 = head). */
  _idx(k) {
    let i = this.head - k;
    if (i < 0) i += this.cap;
    return i;
  }

  /**
   * Start a trail at a point, with a straight run-up of `len` metres behind it along heading (hx, hz).
   * Wire line: (wx, wz) beside the front with the same offset all along, or NaN for none.
   */
  reset(x, y, z, hx, hz, len, wx = NaN, wz = NaN) {
    this.head = -1;
    this.n = 0;
    const steps = Math.min(this.cap - 2, Math.ceil(len / this.spacing));
    const hasW = Number.isFinite(wx) ? 1 : 0;
    for (let k = steps; k >= 0; k--) {
      const b = k * this.spacing;
      this._append(x - hx * b, y, z - hz * b, -b, hasW ? wx - hx * b : 0, hasW ? wz - hz * b : 0, hasW);
    }
  }

  _append(x, y, z, s, wx, wz, wk) {
    this.head = (this.head + 1) % this.cap;
    const i = this.head;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.s[i] = s;
    this.wx[i] = wx;
    this.wz[i] = wz;
    this.wk[i] = wk;
    if (this.n < this.cap) this.n++;
  }

  /**
   * Move the front to a new point. A new trail point is laid every `spacing` metres; in between the head point
   * itself moves, so the front is always exact. Wire (wx, wz) may be NaN.
   */
  push(x, y, z, wx = NaN, wz = NaN) {
    if (this.n < 2) {
      this._append(x, y, z, 0, wx || 0, wz || 0, Number.isFinite(wx) ? 1 : 0);
      return;
    }
    const h = this.head;
    const p = this._idx(1);
    const d = Math.hypot(x - this.x[p], z - this.z[p]);
    const wk = Number.isFinite(wx) ? 1 : 0;
    if (d >= this.spacing) {
      // keep the head where it is (it becomes a fixed point) and append the new front
      const dh = Math.hypot(x - this.x[h], z - this.z[h]);
      this._append(x, y, z, this.s[h] + dh, wk ? wx : 0, wk ? wz : 0, wk);
    } else {
      this.x[h] = x;
      this.y[h] = y;
      this.z[h] = z;
      this.s[h] = this.s[p] + d;
      this.wx[h] = wk ? wx : 0;
      this.wz[h] = wk ? wz : 0;
      this.wk[h] = wk;
    }
  }

  /**
   * The point `back` metres of arc behind the front, linearly interpolated, with the unit tangent (forward).
   * @param {number} back @param {Float64Array|number[]} out [x, y, z, hx, hz, wx, wz, wireKnown]
   */
  at(back, out) {
    const n = this.n;
    const target = this.s[this.head] - back;
    // walk back from the head (vehicles query near the head; at most a few dozen steps)
    let k = 0;
    while (k < n - 1 && this.s[this._idx(k + 1)] > target) k++;
    const i = this._idx(k);
    const j = this._idx(Math.min(k + 1, n - 1));
    const sa = this.s[i];
    const sb = this.s[j];
    const span = sa - sb;
    let t = span > 1e-9 ? (sa - target) / span : 0;
    if (k >= n - 1) t = span > 1e-9 ? (sa - target) / span : 0;
    let hx = this.x[i] - this.x[j];
    let hz = this.z[i] - this.z[j];
    const hl = Math.hypot(hx, hz);
    if (hl > 1e-9) {
      hx /= hl;
      hz /= hl;
    } else {
      hx = 0;
      hz = -1;
    }
    out[0] = this.x[i] + (this.x[j] - this.x[i]) * t;
    out[1] = this.y[i] + (this.y[j] - this.y[i]) * t;
    out[2] = this.z[i] + (this.z[j] - this.z[i]) * t;
    out[3] = hx;
    out[4] = hz;
    const wk = this.wk[i] && this.wk[j];
    out[5] = wk ? this.wx[i] + (this.wx[j] - this.wx[i]) * t : 0;
    out[6] = wk ? this.wz[i] + (this.wz[j] - this.wz[i]) * t : 0;
    out[7] = wk ? 1 : 0;
    return out;
  }

  /**
   * The arc distance behind the front of the point that lies `chord` metres (straight line, in plan) behind
   * the point at `back`. Exact on the polyline.
   */
  chordBack(back, chord, ax, az) {
    const n = this.n;
    const target = this.s[this.head] - back;
    let k = 0;
    while (k < n - 1 && this.s[this._idx(k + 1)] > target) k++;
    // walk segments back from the one containing `back` until a vertex is farther than `chord`
    const c2 = chord * chord;
    let prevBack = back;
    let px = ax;
    let pz = az;
    for (let m = k + 1; m < n; m++) {
      const i = this._idx(m);
      const dx = this.x[i] - ax;
      const dz = this.z[i] - az;
      const d2 = dx * dx + dz * dz;
      const b = this.s[this.head] - this.s[i];
      if (d2 >= c2) {
        // intersect the segment (px,pz)-(xi,zi) with the circle of radius chord about A
        const ex = this.x[i] - px;
        const ez = this.z[i] - pz;
        const fx = px - ax;
        const fz = pz - az;
        const A = ex * ex + ez * ez;
        const B = 2 * (fx * ex + fz * ez);
        const C = fx * fx + fz * fz - c2;
        const disc = Math.max(0, B * B - 4 * A * C);
        const t = A > 1e-12 ? (-B + Math.sqrt(disc)) / (2 * A) : 0;
        return prevBack + (b - prevBack) * Math.min(1, Math.max(0, t));
      }
      prevBack = b;
      px = this.x[i];
      pz = this.z[i];
    }
    // the trail is too short: extrapolate straight back
    const i = this._idx(n - 1);
    const dl = Math.hypot(this.x[i] - ax, this.z[i] - az);
    return this.s[this.head] - this.s[i] + Math.max(0, chord - dl);
  }
}

/** Where every part of one vehicle is this frame (filled by `placeVehicle`). */
export class VehiclePose {
  /** @param {ReturnType<import('./catalog.js').modelInfo>} info */
  constructor(info) {
    const n = info.sections.length;
    this.n = n;
    // section centres on the road, yaw, pitch
    this.sx = new Float64Array(n);
    this.sy = new Float64Array(n);
    this.sz = new Float64Array(n);
    this.yaw = new Float64Array(n);
    this.pitch = new Float64Array(n);
    /** arc distance behind the front reference of each section's two reference points */
    this.backA = new Float64Array(n);
    this.backB = new Float64Array(n);
    // joints: pivot point, mean yaw, bend
    const j = info.joints.length;
    this.jx = new Float64Array(j);
    this.jy = new Float64Array(j);
    this.jz = new Float64Array(j);
    this.jyaw = new Float64Array(j);
    this.jbend = new Float64Array(j);
    // bogies (trams): on the trail
    const b = info.bogies.length;
    this.bx = new Float64Array(b);
    this.by = new Float64Array(b);
    this.bz = new Float64Array(b);
    this.byaw = new Float64Array(b);
    this.bback = new Float64Array(b);
    this.ok = false;
  }
}

const _a = new Float64Array(8);
const _b = new Float64Array(8);

/**
 * Place the sections of a vehicle whose front reference point is the head of `trail`.
 * @param {Trail} trail
 * @param {ReturnType<import('./catalog.js').modelInfo>} info
 * @param {VehiclePose} pose
 */
export function placeVehicle(trail, info, pose) {
  let back = 0;
  const secs = info.sections;
  for (let i = 0; i < secs.length; i++) {
    const s = secs[i];
    trail.at(back, _a);
    const backB = trail.chordBack(back, s.chord, _a[0], _a[2]);
    trail.at(backB, _b);
    let ux = _a[0] - _b[0];
    let uz = _a[2] - _b[2];
    const ul = Math.hypot(ux, uz);
    if (ul > 1e-9) {
      ux /= ul;
      uz /= ul;
    } else {
      ux = _a[3];
      uz = _a[4];
    }
    // the centre: from A towards B by -refA (refA is negative for a reference ahead of the centre)
    const f = -s.refA / Math.max(1e-6, s.chord);
    pose.sx[i] = _a[0] + ux * s.refA;
    pose.sz[i] = _a[2] + uz * s.refA;
    pose.sy[i] = _a[1] + (_b[1] - _a[1]) * f;
    pose.yaw[i] = Math.atan2(-ux, -uz);
    pose.pitch[i] = Math.asin(Math.max(-0.3, Math.min(0.3, (_a[1] - _b[1]) / Math.max(1e-6, s.chord))));
    pose.backA[i] = back;
    pose.backB[i] = backB;
    if (i < secs.length - 1) {
      pose.jx[i] = _b[0];
      pose.jy[i] = _b[1];
      pose.jz[i] = _b[2];
    }
    back = backB;
  }
  for (let i = 0; i < info.joints.length; i++) {
    const bend = wrapAngle(pose.yaw[i] - pose.yaw[i + 1]);
    pose.jbend[i] = bend;
    pose.jyaw[i] = wrapAngle(pose.yaw[i + 1] + bend / 2);
  }
  // bogies of a tram stand exactly at the reference points: the front one, each pivot, the rear one
  for (let k = 0; k < info.bogies.length; k++) {
    const b = k === 0 ? pose.backA[0] : pose.backB[Math.min(k - 1, secs.length - 1)];
    trail.at(b, _a);
    pose.bx[k] = _a[0];
    pose.by[k] = _a[1];
    pose.bz[k] = _a[2];
    pose.byaw[k] = Math.atan2(-_a[3], -_a[4]);
    pose.bback[k] = b;
  }
  pose.ok = true;
  return pose;
}

/**
 * Local section point (x, y, z) to world, for section `i` of a pose: yaw about Y then pitch.
 * @returns {Float64Array|number[]} out [x, y, z]
 */
export function sectionToWorld(pose, i, lx, ly, lz, out) {
  const cy = Math.cos(pose.yaw[i]);
  const sy = Math.sin(pose.yaw[i]);
  const cp = Math.cos(pose.pitch[i]);
  const sp = Math.sin(pose.pitch[i]);
  // Rx(pitch): y' = y cp - z sp ... matches render.js `place` (local -Z rises for pitch > 0)
  const y1 = ly * cp - lz * sp;
  const z1 = ly * sp + lz * cp;
  out[0] = pose.sx[i] + cy * lx + sy * z1;
  out[1] = pose.sy[i] + y1;
  out[2] = pose.sz[i] - sy * lx + cy * z1;
  return out;
}

/**
 * Where the two trolley pole tips touch the wires: the point on the wire line behind the pole base at which the
 * pole (length `len`) reaches the wire height. Writes [tipX, tipY, tipZ, ok] for the middle of the pair; ok = 0
 * when the wire is unknown or out of reach (fold the poles).
 * @param {Trail} trail
 * @param {number} baseBack arc distance of the pole base behind the trail front
 * @param {number} bx @param {number} by @param {number} bz world position of the base (middle of the pair)
 * @param {number} wireY world height of the contact wire
 * @param {number} len pole length @param {number} maxSide largest sideways reach
 */
export function poleTips(trail, baseBack, bx, by, bz, wireY, len, maxSide, out) {
  out[3] = 0;
  const dy = wireY - by;
  if (dy <= 0.2 || dy >= len) return out;
  const reach = Math.sqrt(len * len - dy * dy);
  // walk back from the base until the horizontal distance to the wire point reaches `reach`
  let prev = -1;
  let px = 0;
  let pz = 0;
  for (let b = baseBack; b < baseBack + reach + 2; b += 0.25) {
    trail.at(b, _a);
    if (!_a[7]) return out;
    const d = Math.hypot(_a[5] - bx, _a[6] - bz);
    if (d >= reach) {
      // interpolate between the previous sample and this one
      let t = 1;
      if (prev >= 0 && d - prev > 1e-6) t = (reach - prev) / (d - prev);
      const x = px + (_a[5] - px) * t;
      const z = pz + (_a[6] - pz) * t;
      // sideways offset of the wire from the vehicle's line: perpendicular distance at the tip
      const side = Math.abs((x - _a[0]) * _a[4] - (z - _a[2]) * _a[3]);
      if (side > maxSide) return out;
      out[0] = x;
      out[1] = wireY;
      out[2] = z;
      out[3] = 1;
      return out;
    }
    prev = d;
    px = _a[5];
    pz = _a[6];
  }
  return out;
}
