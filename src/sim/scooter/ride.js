/**
 * The ride: how a kick scooter with somebody on it moves. No DOM and no scene here (tests/scooter.test.js).
 *
 * `ScooterRide` is a `ctx.player.vehicle` (src/core/player.js): the player controller calls `drive(dt, frame,
 * motion)` instead of walking. The ride decides the speed and the heading; the body is then moved by
 * `motion.walk` (src/player/motion.js), so walls, parapets, ledges and heights are the walker's own. On top of it
 * the front wheel feels the way ahead: a kerb is a bump, steps, an edge, water, a wall, a person or a car stop it.
 *
 * The rider's feet are `player.position` on the ground under the deck; the middle of the scooter is `STAND` metres
 * ahead of them. Headings are compass radians, as `player.yaw`.
 *
 * Steering: A/D turn the scooter and the view together; without them the scooter turns to where one looks.
 * The turn is limited by the grip (`GRIP`), so the faster, the wider.
 */
import { clamp, wrapAngle } from '../../core/geo.js';
import { SCOOTER } from '../people/rig.js';

/** Metres from the rider's feet forward to the middle of the scooter (one stands over the rear of the deck). */
export const STAND = 0.28;
/** From the feet to the axles. */
const FRONT = STAND - SCOOTER.frontZ;
const REAR = SCOOTER.rearZ - STAND;
const BASE = FRONT + REAR;
/** The eye: up by the deck, down by the bent knees. */
export const EYE_UP = SCOOTER.deckY - 0.07;

const KMH = 1 / 3.6;
/** The motor: pull from a standstill, m/s², and power per mass, m²/s³ (350 W on wheels, about 95 kg with the rider). */
const PULL = 1.35;
const POWER = 3.7;
/** Brakes on a dry and on a wet road, m/s²; the gentle slowing down to a lower limit. */
const BRAKE = 3.2;
const BRAKE_WET = 2.2;
const EASE = 1.0;
/** Pushed along by foot where the motor is off, and backwards, m/s. */
export const PUSH = 1.4;
const BACK = 0.6;
/** Sideways acceleration one leans into, m/s²; the quickest turn, rad/s. */
const GRIP = 2.9;
const TURN = 1.9;
/** Highest rise a wheel climbs, over `STEPS_IN` metres in all, and the deepest drop it takes, metres. */
export const KERB_MAX = 0.18;
const STEPS_MAX = 0.27;
const STEPS_IN = 0.7;
/** Rolling resistance by the surface, m/s². */
const ROLL = { asphalt: 0.22, slabs: 0.26, setts: 0.42, wood: 0.3, metal: 0.22, gravel: 0.75, earth: 0.7, grass: 1.0 };
/** How much the surface shakes. */
export const SHAKE = { asphalt: 0.12, slabs: 0.3, setts: 1, wood: 0.5, metal: 0.2, gravel: 0.6, earth: 0.4, grass: 0.45 };

const _intent = { moveX: 0, moveY: 0, up: 0, run: false, jump: false, jumpHeld: false };
const _params = { walkSpeed: 0, runSpeed: 0, jumpHeight: 0.1, flyCollide: true, flyRate: 4, flyBoost: 1 };

export class ScooterRide {
  /**
   * @param {Object} o
   * @param {import('../../core/player.js').Player} o.player
   * @param {(x: number, z: number, hx: number, hz: number, reach: number) => number} [o.clearance] free metres before
   *   the front wheel up to a person or a car (Infinity: none)
   */
  constructor(o) {
    this.player = o.player;
    this.clearance = o.clearance || null;
    /** Allowed speed, m/s; `motor` false: only pushed by foot. */
    this.limit = 20 * KMH;
    this.motor = true;
    this.wet = 0;
    this.heading = 0;
    /** Speed along the heading, m/s (negative: rolled backwards). */
    this.v = 0;
    this.turn = 0;
    this.steer = 0;
    this.lean = 0;
    this.throttle = 0;
    this.brake = 0;
    /** Stop, then `stopped` turns true (getting off on the move). */
    this.halting = false;
    this.stopped = false;
    this.material = 'asphalt';
    this.odo = 0;
    this.spin = 0;
    /** Heights of the ground under the wheels as the suspension gives them, and the slope of the deck. */
    this.yF = this.yR = 0;
    this.pitch = 0;
    this.shake = 0;
    this._dip = 0;
    this._dipV = 0;
    this._about = false; // being turned round to a look over the shoulder
    this._way = 0; // the long way round (-1, 1) because the short one is blocked, 0: the short way
    this._gF = this._gR = 0;
    /** What happened in the last `drive` (read by the system each frame): */
    this.bump = 0; // strength of a kerb felt, 0 none
    this.hit = 0; // speed lost against an obstacle, m/s
    this.why = ''; // 'wall' | 'steps' | 'edge' | 'water' | 'body': what holds the front wheel, '' nothing
    this.rang = false;
    this.wantsOff = false;
  }

  /** Stand on the scooter where the player is. @param {number} heading compass radians */
  start(heading) {
    const p = this.player;
    this.heading = wrapAngle(heading);
    this.v = this.turn = this.steer = this.lean = 0;
    const y = p.position.y;
    this._probe(y);
    this.yF = this._gF;
    this.yR = this._gR;
    this.pitch = Math.atan2(this.yF - this.yR, BASE);
    this._dip = -EYE_UP; // the eye rises onto the deck
    this._dipV = 0;
  }

  /** Middle of the scooter on the ground. @param {{x: number, y: number, z: number}} out */
  origin(out) {
    const p = this.player.position;
    out.x = p.x + Math.sin(this.heading) * STAND;
    out.z = p.z - Math.cos(this.heading) * STAND;
    // the line through the wheels
    out.y = this.yR + ((this.yF - this.yR) * (REAR + STAND)) / BASE;
    return out;
  }

  /** Is there room for the front of the scooter at a heading? */
  fits(heading, motion) {
    const p = this.player.position;
    const x = p.x + Math.sin(heading) * FRONT;
    const z = p.z - Math.cos(heading) * FRONT;
    return !this._walled(x, z, p.y, motion) && !this._ledge(x, z, p.y);
  }

  _height(x, z, y) {
    return this.player.groundHeight(x, z, y + 0.45);
  }

  /** The ground under the two wheels. */
  _probe(y) {
    const p = this.player.position;
    const sx = Math.sin(this.heading);
    const sz = -Math.cos(this.heading);
    const f = this._height(p.x + sx * FRONT, p.z + sz * FRONT, y);
    const r = this._height(p.x - sx * REAR, p.z - sz * REAR, y);
    // (a wheel over an edge hangs, it does not reach down the wall)
    this._gF = Math.abs(f - y) < 0.4 ? f : y;
    this._gR = Math.abs(r - y) < 0.4 ? r : y;
  }

  _walled(x, z, y, motion) {
    const c = motion && motion.collision;
    return !!c && typeof c.blocked === 'function' && c.blocked(x, z, 0.16, y, 1.1);
  }

  _ledge(x, z, y) {
    const h = this._height(x, z, y);
    return h - y > KERB_MAX + 0.05 || y - h > 0.45;
  }

  /** What stands before the front wheel `ds` metres on: '' or the reason. */
  _ahead(ds, motion) {
    const p = this.player.position;
    const sx = Math.sin(this.heading);
    const sz = -Math.cos(this.heading);
    const d = FRONT + ds;
    if (this._walled(p.x + sx * (d + 0.02), p.z + sz * (d + 0.02), p.y, motion)) return 'wall';
    const x = p.x + sx * d;
    const z = p.z + sz * d;
    const g = motion.ground;
    if (g && typeof g.surfaceAt === 'function') {
      const s = g.surfaceAt(x + sx * 0.25, z + sz * 0.25, p.y + 0.45);
      if (s && s.type === 'water') return 'water';
    }
    const y0 = this._gF;
    const h = this._height(x + sx * 0.04, z + sz * 0.04, p.y);
    if (h - y0 > KERB_MAX) return 'steps';
    if (y0 - h > 0.3) return 'edge';
    const h2 = this._height(x + sx * STEPS_IN, z + sz * STEPS_IN, Math.max(p.y, h));
    if (h !== y0) {
      // one kerb is a bump; another riser right behind it is a flight of steps
      if (h > y0 + 0.05 && h2 - y0 > STEPS_MAX) return 'steps';
      if (h < y0 - 0.05 && y0 - h2 > STEPS_MAX) return 'steps';
    }
    if (typeof motion.ledgeAt === 'function' && motion.ledgeAt(x, z, p.y)) return 'wall';
    return '';
  }

  /**
   * One frame of the ride (called by the controller).
   * @param {number} dt seconds
   * @param {{moveX: number, moveY: number, jump: boolean, leave?: boolean}} f the frame input
   * @param {import('../../player/motion.js').Motion} motion
   */
  drive(dt, f, motion) {
    const p = this.player;
    this.bump = this.hit = 0;
    this.why = '';
    this.stopped = false;
    this.rang = !!f.jump;
    if (f.leave) this.wantsOff = true;
    if (!(dt > 0)) {
      p.eyeOffset = EYE_UP + this._dip;
      return;
    }
    const gas = this.halting ? 0 : clamp(f.moveY, 0, 1);
    const stop = this.halting ? 0.8 : clamp(-f.moveY, 0, 1);
    this.throttle = gas;
    this.brake = this.v > 0.05 ? stop : 0;

    this._steer(dt, clamp(f.moveX, -1, 1), gas, motion);
    this._speed(dt, gas, stop);

    // the way ahead
    if (this.v > 0) {
      const why = this._ahead(this.v * dt, motion);
      if (why) this._halt(why);
      else if (this.clearance) {
        const sx = Math.sin(this.heading);
        const sz = -Math.cos(this.heading);
        const reach = 0.8 + this.v * 1.2;
        const gap = this.clearance(p.position.x + sx * FRONT, p.position.z + sz * FRONT, sx, sz, reach);
        if (gap < reach) {
          // the rider brakes hard before anybody is touched
          const most = gap <= 0.12 ? 0 : Math.sqrt(2 * 4.5 * (gap - 0.12));
          if (this.v > most) {
            this.why = 'body';
            this.v = most;
            this.brake = 1;
          }
        }
      }
    }

    this._move(dt, motion);
    this._wheels(dt);
    if (this.halting && Math.abs(this.v) < 0.25) {
      this.v = 0;
      this.stopped = true;
    }
  }

  _halt(why) {
    this.why = why;
    if (this.v > 0.6) {
      this.hit = this.v;
      this._dipV -= Math.min(0.5, this.v * 0.1);
    }
    this.v = 0;
  }

  _steer(dt, key, gas, motion) {
    const p = this.player;
    const v = Math.abs(this.v);
    const most = Math.min(TURN, GRIP / Math.max(v, 0.5));
    let want = 0;
    const off = wrapAngle(p.yaw - this.heading);
    const keyed = Math.abs(key) > 0.06;
    if (keyed) want = key * most;
    // Looking over the shoulder does not steer, except when setting off: then the scooter is turned round to the look,
    // the other way about when a wall is in the way (one has ridden up to a house and wants to go on).
    else if ((v > 0.25 || gas > 0) && Math.abs(off) > 0.02) {
      if (gas <= 0 || Math.abs(off) < 2) this._about = false;
      else if (v <= 0.25) this._about = true;
      if (this._way && (gas <= 0 || Math.abs(off) < 0.3 || Math.sign(off) === this._way)) this._way = 0;
      if (this._way) want = this._way * most;
      else if (Math.abs(off) < 2 || this._about) want = clamp(off * 2.4, -most, most);
    }
    // on the spot the scooter is turned by hand
    if (v < 0.25 && !keyed && gas <= 0) want = 0;
    this.turn += (want - this.turn) * (1 - Math.exp(-7 * dt));
    if (!want && Math.abs(this.turn) < 1e-3) this.turn = 0;
    const d = this.turn * dt;
    if (d !== 0) {
      const next = wrapAngle(this.heading + d);
      if (this.fits(next, motion) || !this.fits(this.heading, motion)) {
        this.heading = next;
        if (keyed) p.yaw = wrapAngle(p.yaw + d);
      } else {
        this.turn = 0;
        if (!keyed && v <= 0.25 && gas > 0) this._way = -Math.sign(d);
      }
    }
    const bar = clamp(Math.atan((this.turn * BASE) / Math.max(v, 1.1)), -0.75, 0.75);
    this.steer += (bar - this.steer) * (1 - Math.exp(-14 * dt));
    const lean = clamp(Math.atan((this.v * this.turn) / 9.81), -0.4, 0.4);
    this.lean += (lean - this.lean) * (1 - Math.exp(-7 * dt));
  }

  _speed(dt, gas, stop) {
    const roll = ROLL[this.material] !== undefined ? ROLL[this.material] : 0.3;
    const max = this.motor ? this.limit : Math.min(this.limit || PUSH, PUSH);
    let v = this.v;
    if (stop > 0 && v > 0) v = Math.max(0, v - (this.wet > 0.4 ? BRAKE_WET : BRAKE) * stop * dt);
    else if (stop > 0 && !this.halting) v = Math.max(-BACK * stop, v - 1.2 * dt);
    else if (v < 0) v = Math.min(0, v + 2 * dt);
    else if (v > max) v = Math.max(max, v - (EASE + roll) * dt);
    else if (gas > 0) {
      const a = Math.min(PULL, POWER / Math.max(v, 0.1)) * gas - roll - 0.004 * v * v;
      // the throttle is a wish for a speed too: half a turn of it rides at half the speed
      const top = max * Math.min(1, 0.25 + 0.75 * gas);
      if (v < top) v = Math.min(top, v + Math.max(0, a) * dt);
      if (a < 0) v = Math.max(0, v + a * dt);
    } else v = Math.max(0, v - (roll + 0.12 + 0.006 * v * v) * dt);
    this.v = v;
  }

  /** Move the body with the walker's physics: the exact velocity goes in, what the walls left of it comes out. */
  _move(dt, motion) {
    const p = this.player;
    const sx = Math.sin(this.heading);
    const sz = -Math.cos(this.heading);
    const back = this.v < 0;
    const a = wrapAngle(this.heading + (back ? Math.PI : 0) - p.yaw);
    _intent.moveX = Math.abs(this.v) > 1e-4 ? Math.sin(a) : 0;
    _intent.moveY = Math.abs(this.v) > 1e-4 ? Math.cos(a) : 0;
    _params.walkSpeed = _params.runSpeed = Math.abs(this.v);
    if (p.grounded) {
      p.velocity.x = sx * this.v;
      p.velocity.z = sz * this.v;
    }
    const x0 = p.position.x;
    const z0 = p.position.z;
    motion.walk(dt, _intent, _params);
    const gone = ((p.position.x - x0) * sx + (p.position.z - z0) * sz) / dt;
    if (p.grounded && Math.abs(gone) < Math.abs(this.v) * 0.7) {
      // the body met something the wheel had not felt
      if (this.v - gone > 1.5) this.hit = this.v - gone;
      if (!this.why) this.why = 'wall';
      this.v = this.v > 0 ? Math.max(0, gone) : Math.min(0, gone);
      p.velocity.x = sx * this.v;
      p.velocity.z = sz * this.v;
    }
    this.material = motion.material || 'asphalt';
    const ds = this.v * dt;
    this.odo += Math.abs(ds);
    this.spin = (this.spin + ds / SCOOTER.wheelR) % (Math.PI * 2);
  }

  /** The wheels on the ground: kerbs kick, the suspension follows, the eye rides on it. */
  _wheels(dt) {
    const p = this.player;
    const f0 = this._gF;
    const r0 = this._gR;
    this._probe(p.position.y);
    const step = Math.max(Math.abs(this._gF - f0) > 0.05 ? Math.abs(this._gF - f0) : 0, Math.abs(this._gR - r0) > 0.05 ? Math.abs(this._gR - r0) * 0.8 : 0);
    const v = Math.abs(this.v);
    if (step > 0 && v > 0.2) {
      this.bump = Math.min(1, step / 0.15) * Math.min(1, 0.3 + v / 5);
      this._dipV -= this.bump * 0.55;
      if (this._gF - f0 > 0.05) this.v *= 0.82; // a kerb upwards costs speed
    }
    const k = 1 - Math.exp(-26 * dt);
    this.yF += (this._gF - this.yF) * k;
    this.yR += (this._gR - this.yR) * k;
    this.pitch = Math.atan2(this.yF - this.yR, BASE);
    // the shaking of the surface, from the distance ridden
    const s = this.odo;
    const amp = (SHAKE[this.material] || 0.3) * Math.min(1, v / 4) * 0.004;
    this.shake = amp * (Math.sin(s * 23) * 0.6 + Math.sin(s * 41 + 1.3) * 0.4);
    // the knees: a damped spring (in steps short enough to stay calm at any frame rate)
    let left = Math.min(dt, 0.1);
    while (left > 0) {
      const h = Math.min(left, 0.016);
      this._dipV += (-this._dip * 95 - this._dipV * 15) * h;
      this._dip += this._dipV * h;
      left -= h;
    }
    const mid = this.yR + ((this.yF - this.yR) * REAR) / BASE;
    p.eyeOffset = mid - p.position.y + EYE_UP + this._dip;
  }
}
