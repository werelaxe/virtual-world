/**
 * One turnout: the vehicle and its horse(s) as a small articulated body (life.md §5.1). Pure: no three.js.
 *
 * The simulation moves the FRONT unit: the horses and the front axle (with the shafts or the pole) are one
 * rigid unit that follows the lane; the body trails behind it on its rear axle (a trailer hitched at the fifth
 * wheel above the front axle), so the rear wheels cut the corners like a real carriage. The wheels turn by the
 * distance each one rolls, the body sways on its springs, the horses walk or trot with their hooves planted
 * (gait.js), the reins run from the bits through the terrets to the driver's hands, the traces from the hames
 * to the swingletrees.
 *
 * `write*` packs the poses for the renderer (gait.js `POSE`, vehicles.js `VPOSE`).
 */
import { HorseGait, POSE, P } from './gait.js';
import { bitPoint, hookPoint, posePoint } from './pose.js';
import { PART, TERRET } from './horse.js';
import { TYPES, VTYPE, VP, VPOSE, horseSpot, tracePoint } from './vehicles.js';
import { horseFlags, vehicleFlags } from './catalog.js';

const _a = [0, 0, 0];
const _b = [0, 0, 0];
const _spot = [0, 0];
const _hs = [0, 0];
const _tp = [0, 0, 0];
const BODY_RIG = [PART.BODY, 0, 0, 0];

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Turnout {
  /**
   * @param {import('./catalog.js').TurnoutSpec} spec
   */
  constructor(spec) {
    this.spec = spec;
    this.type = spec.type;
    this.T = TYPES[spec.type];
    this.n = spec.n;
    this.gaits = [];
    for (let h = 0; h < spec.n; h++) this.gaits.push(new HorseGait(spec.horses[h].seed));
    /** Packed horse poses (POSE floats each) and the vehicle's (VPOSE). */
    this.hpose = new Float32Array(POSE * spec.n);
    this.vpose = new Float32Array(VPOSE);
    // front unit (ground point under the front axle) and rear axle point
    this.ax = 0;
    this.az = 0;
    this.ay = 0;
    this.ayaw = 0;
    this.rx = 0;
    this.rz = 0;
    this.ry = 0;
    this.byaw = 0;
    this.v = 0;
    this.spin = [0, 0, 0, 0];
    this.placed = false;
    // springs: bob, pitch, roll and their velocities
    this.sway = [0, 0, 0];
    this.swayV = [0, 0, 0];
    this._prevV = 0;
    this._t = spec.seed * 50;
    /** Visible state. */
    this.state = { hood: false, passengers: 0, driver: true, rug: false, lamps: 0, bodies: true };
  }

  /** Middle of horse h (world x, z) for the current front unit. */
  horseAt(h, out = [0, 0]) {
    horseSpot(this.type, this.n, h, _hs);
    const px = _hs[0];
    const pz = _hs[1];
    const c = Math.cos(this.ayaw);
    const s = Math.sin(this.ayaw);
    out[0] = this.ax + px * c + pz * s;
    out[1] = this.az - px * s + pz * c;
    return out;
  }

  /**
   * Put the turnout somewhere, straight, standing.
   * @param {number} ax @param {number} az ground point under the front axle @param {number} yaw heading
   * @param {(x: number, z: number) => number} [ground]
   */
  place(ax, az, yaw, ground) {
    this.ax = ax;
    this.az = az;
    this.ayaw = yaw;
    this.byaw = yaw;
    const WB = this.T.wheelbase;
    this.rx = ax - Math.sin(yaw) * WB;
    this.rz = az - Math.cos(yaw) * WB;
    this.ay = ground ? ground(ax, az) : 0;
    this.ry = ground ? ground(this.rx, this.rz) : 0;
    this.v = 0;
    for (let h = 0; h < this.n; h++) {
      const p = this.horseAt(h, _spot);
      this.gaits[h].place(p[0], p[1], yaw, ground);
    }
    this.placed = true;
  }

  /**
   * Advance one frame: the front unit is now at (ax, az) with heading `yaw`, moving at `v` m/s.
   * @param {number} dt
   * @param {number} ax @param {number} az @param {number} yaw @param {number} v
   * @param {(x: number, z: number) => number} [ground]
   */
  update(dt, ax, az, yaw, v, ground) {
    if (!this.placed) this.place(ax, az, yaw, ground);
    const T = this.T;
    const WB = T.wheelbase;
    const tr = T.track / 2;
    // the front wheels roll by how far each moves along the unit's heading
    const oldA = [this.ax, this.az, this.ayaw];
    const oldB = [this.rx, this.rz, this.byaw];
    this.ax = ax;
    this.az = az;
    this.ayaw = yaw;
    this.ay = ground ? ground(ax, az) : 0;
    // the rear axle trails the fifth wheel at the wheelbase
    let dx = ax - this.rx;
    let dz = az - this.rz;
    let d = Math.hypot(dx, dz);
    if (d < 1e-6 || d > WB * 3) {
      // lost (a teleport): straighten up
      this.rx = ax - Math.sin(yaw) * WB;
      this.rz = az - Math.cos(yaw) * WB;
      dx = ax - this.rx;
      dz = az - this.rz;
      d = WB;
      oldB[0] = this.rx;
      oldB[1] = this.rz;
    }
    this.rx = ax - (dx / d) * WB;
    this.rz = az - (dz / d) * WB;
    this.byaw = Math.atan2(dx, dz);
    this.ry = ground ? ground(this.rx, this.rz) : 0;
    if (T.rRear > 0) {
      const roll = (px, pz, pyaw, nx, nz, nyaw, side, r, k) => {
        // the wheel at lateral offset `side * tr` of the axle point
        const x0 = px + Math.cos(pyaw) * side * tr;
        const z0 = pz - Math.sin(pyaw) * side * tr;
        const x1 = nx + Math.cos(nyaw) * side * tr;
        const z1 = nz - Math.sin(nyaw) * side * tr;
        const ds = (x1 - x0) * Math.sin(nyaw) + (z1 - z0) * Math.cos(nyaw);
        this.spin[k] = (this.spin[k] + ds / r) % (Math.PI * 2);
      };
      roll(oldB[0], oldB[1], oldB[2], this.rx, this.rz, this.byaw, 1, T.rRear, 0);
      roll(oldB[0], oldB[1], oldB[2], this.rx, this.rz, this.byaw, -1, T.rRear, 1);
      roll(oldA[0], oldA[1], oldA[2], ax, az, yaw, 1, T.rFront, 2);
      roll(oldA[0], oldA[1], oldA[2], ax, az, yaw, -1, T.rFront, 3);
    }
    // the body on its springs: pitch with braking and speeding up, roll in the bends, a jolt at the trot
    this._t += dt;
    const acc = dt > 0 ? (v - this._prevV) / dt : 0;
    this._prevV = v;
    const yawRate = dt > 0 ? wrap(this.byaw - oldB[2]) / dt : 0;
    const trot = this.gaits.length ? this.gaits[0].g : 0;
    const jolt = v > 0.3 ? (0.004 + 0.008 * trot) * Math.sin(this._t * (2 * Math.PI) * (trot > 0.5 ? 2.6 : 1.9)) : 0;
    const target = [jolt - 0.004 * Math.min(1, v / 3), -0.006 * Math.max(-2, Math.min(2, acc)), -0.012 * Math.max(-2, Math.min(2, v * yawRate))];
    for (let i = 0; i < 3; i++) {
      // a damped spring
      const k = 60;
      const c = 9;
      const a = k * (target[i] - this.sway[i]) - c * this.swayV[i];
      this.swayV[i] += a * dt;
      this.sway[i] += this.swayV[i] * dt;
    }
    this.v = v;
    // horses
    for (let h = 0; h < this.n; h++) {
      const p = this.horseAt(h, _spot);
      this.gaits[h].update(dt, p[0], p[1], yaw, v, ground);
    }
  }

  /**
   * Pack every pose (horses and vehicle) for the renderer.
   * @param {{lamps?: number}} [o]
   */
  pack(o = {}) {
    const spec = this.spec;
    const st = this.state;
    for (let h = 0; h < this.n; h++) {
      const hs = spec.horses[h];
      this.gaits[h].write(this.hpose, h * POSE, { scale: hs.scale, coat: hs.coat, seed: hs.seed, flags: horseFlags(spec, h, st), look0: hs.look0, look1: hs.look1 });
    }
    const vp = this.vpose;
    const T = this.T;
    vp[VP.BX] = this.rx;
    vp[VP.BY] = this.ry;
    vp[VP.BZ] = this.rz;
    vp[VP.BYAW] = this.byaw;
    vp[VP.AX] = this.ax;
    vp[VP.AY] = this.ay;
    vp[VP.AZ] = this.az;
    vp[VP.AYAW] = this.ayaw;
    for (let i = 0; i < 4; i++) vp[VP.SPIN + i] = this.spin[i];
    vp[VP.BOB] = this.sway[0];
    // the slope between the axles tilts the body too
    vp[VP.PITCH] = this.sway[1] + Math.atan2(this.ay - this.ry, T.wheelbase) * 0;
    vp[VP.ROLL] = this.sway[2];
    vp[VP.WHIP] = 0.15 * Math.sin(this._t * 1.7) * Math.min(1, 0.2 + this.v / 2) + 0.05 * Math.sin(this._t * 4.3);
    vp[VP.FLAGS] = vehicleFlags(spec, st);
    vp[VP.LAMPS] = o.lamps || st.lamps || 0;
    for (let i = 0; i < 4; i++) {
      vp[VP.COL + i] = spec.col[i];
      vp[VP.LOOK + i] = spec.look[i];
    }
    // reins: bit -> terret -> hand; traces: hook -> swingletree
    const cb = Math.cos(this.byaw);
    const sb = Math.sin(this.byaw);
    const ca = Math.cos(this.ayaw);
    const sa = Math.sin(this.ayaw);
    for (let h = 0; h < 2; h++) {
      const hh = Math.min(h, this.n - 1);
      for (let s = 0; s < 2; s++) {
        const side = s === 0 ? 1 : -1;
        const l = h * 2 + s;
        let q = VP.LINES + l * 12;
        bitPoint(this.hpose, hh * POSE, side, _a);
        vp[q] = _a[0];
        vp[q + 1] = _a[1];
        vp[q + 2] = _a[2];
        posePoint(this.hpose, hh * POSE, BODY_RIG, [side * TERRET[0], TERRET[1], TERRET[2]], _b);
        vp[q + 4] = _b[0];
        vp[q + 5] = _b[1];
        vp[q + 6] = _b[2];
        const hx = T.seat[0] + side * T.hands[0];
        const hy = T.hands[1] + this.sway[0];
        const hz = T.hands[2];
        vp[q + 8] = this.rx + hx * cb + hz * sb;
        vp[q + 9] = this.ry + hy;
        vp[q + 10] = this.rz - hx * sb + hz * cb;
        // traces
        q = VP.LINES + 48 + l * 8;
        hookPoint(this.hpose, hh * POSE, side, _a);
        vp[q] = _a[0];
        vp[q + 1] = _a[1];
        vp[q + 2] = _a[2];
        tracePoint(this.type, this.n, hh, side, _tp);
        vp[q + 4] = this.ax + _tp[0] * ca + _tp[2] * sa;
        vp[q + 5] = this.ay + _tp[1];
        vp[q + 6] = this.az - _tp[0] * sa + _tp[2] * ca;
      }
    }
  }

  /** Where a rider's feet are (B frame offset) and the body unit's world pose, for the player's attachment. */
  get rideOffset() {
    const r = this.T.ride;
    return { x: r[0], y: r[1], z: r[2] };
  }

  /** Middle of the turnout (between the horses' heads and the rear wheels), world x, z. */
  centre(out = [0, 0]) {
    const p = this.horseAt(0, _spot);
    out[0] = (p[0] + this.rx) / 2;
    out[1] = (p[1] + this.rz) / 2;
    return out;
  }

  /** Length from the horses' noses to the rear of the body (metres). */
  get length() {
    return this.T.hitch + 1.45 + this.T.wheelbase + 0.85;
  }
}

export { VTYPE, P };
