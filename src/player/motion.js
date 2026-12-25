/**
 * The player's body: walking, running, jumping, swimming, climbing out of the water and flying, against
 * `ctx.world.ground` and `ctx.world.collision` (contracts in src/core/engine.js). No DOM here: the controller
 * (controller.js) turns input into an {@link Intent} and calls `walk` or `fly` once per frame; the unit tests do
 * the same with stand-in worlds.
 *
 * Rules of the body
 * - The feet follow `ground.heightAt(x, z, feet + STEP_UP)`: ledges up to 0.55 m are climbed (kerbs, stairs) and
 *   followed down up to 0.6 m (steps, ramps); a bigger drop is a fall. A surface between step height and body
 *   height is a wall; so is a bridge deck lower than body height plus its thickness (one cannot walk into the
 *   underside of a ramp). Anything higher is overhead: walking under bridges, through carved passages.
 * - A point whose every surface lies above the head is solid ground (the bank seen from the water): a wall too.
 * - Walls of buildings, parapets and railings come from `collision.resolve`; the body slides along them and along
 *   ledge walls.
 * - Water (`ground.surfaceAt(...).type === 'water'`, the bed lies 1.4 m below `city.waterLevel`) is swum at the
 *   surface. One gets out by swimming onto a descent (steps and landings reach the water and count as ground), by
 *   pressing jump at an embankment wall (the body climbs over it onto the bank) or by taking off (F).
 * - While the ground under the body is still loading the body does not fall (see `groundFinal`).
 * - Flight: inertia, collisions with ground, roofs and walls unless switched off.
 */
import { Vector3 } from 'three';
import { clamp } from '../core/geo.js';
import { sidestep } from './unstuck.js';

/** m/s^2: a little stronger than real for a crisp jump. */
export const GRAVITY = 14;
/** Highest ledge climbed without jumping, metres (the ground contract). */
export const STEP_UP = 0.55;
/** Largest drop followed without falling, metres. */
export const STEP_DOWN = 0.6;
/** Fastest fall, m/s (a human body in air). */
export const TERMINAL_SPEED = 55;
/** Thickness assumed below the top of a bridge deck when deciding whether one can walk under it, metres. */
export const DECK_THICKNESS = 1.2;
/** Height of the eye above the water while swimming, metres. */
export const SWIM_EYE = 0.38;
/** Swimming speeds, m/s. */
export const SWIM_SPEED = 1.1;
export const SWIM_FAST = 1.9;
/** From the water one may step onto anything up to this far above the water surface (a landing of a descent). */
export const SWIM_STEP = 0.45;
/** Highest wall the body climbs out of the water over (from the feet), metres. */
export const CLIMB_MAX = 5.2;
/** Fly speed range, m/s. */
export const FLY_MIN = 0.5;
export const FLY_MAX = 3000;
/** The flight check of the ground along the path, metres between samples (roofs up to 70 degrees are met). */
const FLY_STEP = 0.2;
const FLY_STEPS_MAX = 64;
/** Longest move handed to one `collision.resolve` call in flight, metres. */
const FLY_CHUNK = 12;
const FLY_CHUNKS_MAX = 32;
/** A surface found inside the body (a tile finished loading around it) lifts the feet onto it only up to this
 * height above them, metres; a deeper one is the rim of a stairwell or a bank and is left to the ledge test. */
const POP_MAX = 1.0;
/** Seconds a jump press is remembered before landing, and a jump is still allowed after walking off an edge. */
const JUMP_BUFFER = 0.13;
const COYOTE = 0.12;
/** Seconds the body waits in the air for the ground under it to load before it falls anyway. */
const WAIT_MAX = 12;

const _from = new Vector3();
const _to = new Vector3();
const _out = new Vector3();
const _out2 = new Vector3();
const _probe = new Vector3();

/**
 * What the player wants this frame. Filled by the controller from keyboard, mouse, touch and gamepad.
 * @typedef {Object} Intent
 * @property {number} moveX -1..1, right positive (strafe)
 * @property {number} moveY -1..1, forward positive; (moveX, moveY) has length <= 1
 * @property {number} up -1..1 in flight: up positive
 * @property {boolean} run running on foot, boost in flight
 * @property {boolean} jump the jump went down this frame
 * @property {boolean} jumpHeld the jump is held
 */

/**
 * Tunables read from the settings every frame.
 * @typedef {Object} MotionParams
 * @property {number} walkSpeed m/s
 * @property {number} runSpeed m/s
 * @property {number} jumpHeight metres
 * @property {boolean} flyCollide
 * @property {number} flyRate 1/s, how fast the flight velocity follows the wish (inertia)
 * @property {number} flyBoost speed factor of `run` in flight
 * @property {boolean} [sidestep] step round a post or a corner straight ahead (unstuck.js)
 */

/** @returns {Intent} */
export function emptyIntent() {
  return { moveX: 0, moveY: 0, up: 0, run: false, jump: false, jumpHeld: false };
}

/** @type {MotionParams} */
export const DEFAULT_PARAMS = Object.freeze({
  walkSpeed: 1.4,
  runSpeed: 4.5,
  jumpHeight: 0.6,
  flyCollide: true,
  flyRate: 4,
  flyBoost: 3,
  sidestep: true,
});

export class Motion {
  /**
   * @param {Object} o
   * @param {import('../core/player.js').Player} o.player
   * @param {import('../core/engine.js').World} o.world `ctx.world` (read every frame: systems arrive late)
   * @param {{waterLevel?: number, hasTile?: Function, tileSize?: number}} [o.city]
   * @param {(type: string, payload: Object) => void} [o.emit]
   */
  constructor(o) {
    this.player = o.player;
    this.world = o.world;
    this.city = o.city || null;
    this.emit = o.emit || (() => {});
    /** World y of the water surface. */
    this.waterLevel = this.city && Number.isFinite(this.city.waterLevel) ? this.city.waterLevel : -2.6;
    /** Keep the feet on the topmost surface until the ground there is final (after a teleport). */
    this.snap = false;
    /** Seconds of grace for a jump after walking off an edge. */
    this.coyote = 0;
    /** Seconds a jump press is still waiting for the ground. */
    this.jumpBuffer = 0;
    /** True while in the water deeper than the hips. */
    this.swimming = false;
    /** True while the feet are below the water surface (wading or swimming). */
    this.inWater = false;
    /** Climbing out of the water: `{ t, dur, from, to }` or null. */
    this.climb = null;
    /** Seconds spent waiting in the air for the ground to load. */
    this.waiting = 0;
    /** Seconds of pushing against something, and the side (-1, 1) of the step round it (unstuck.js). */
    this.stalled = 0;
    this.side = 0;
    /** Smoothed height of the feet for the camera (steps move the feet at once, the eye follows). */
    this.smoothY = null;
    /** Kind of surface under the feet (`SurfaceInfo.material`), for footsteps. */
    this.material = 'asphalt';
    /** Type of the surface under the feet (`SurfaceInfo.type`), or '' without a ground system. */
    this.surfaceType = '';
    /** Vertical speed at the last landing, m/s (positive). */
    this.lastLandSpeed = 0;
    /** Horizontal distance moved on the ground this frame, metres (for steps and head bob). */
    this.groundDistance = 0;
    /** Time since the start, seconds (for the water bob). */
    this.time = 0;
  }

  /** Forget transient state (teleport, mode change). @param {boolean} [snap] */
  reset(snap = false) {
    this.snap = snap;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.climb = null;
    this.waiting = 0;
    this.smoothY = null;
    this.groundDistance = 0;
    if (!snap) return;
    this._setSwimming(false);
    this.inWater = false;
  }

  /* -------------------------------------------------------------------------------------- queries */

  /** @returns {Object|null} the ground system, if any */
  get ground() {
    const g = this.world && this.world.ground;
    return g && typeof g.heightAt === 'function' ? g : null;
  }

  /** @returns {Object|null} the collision system, if any */
  get collision() {
    const c = this.world && this.world.collision;
    return c && typeof c.resolve === 'function' ? c : null;
  }

  /** Surface height at or below `y` (topmost without it); 0 without ground. */
  height(x, z, y) {
    return this.player.groundHeight(x, z, y);
  }

  /**
   * The surface at or below `y` with its kind, or null when the ground system cannot tell kinds.
   * @returns {{type: string, y: number, material: string, water: boolean}|null}
   */
  surface(x, z, y) {
    const g = this.ground;
    if (!g || typeof g.surfaceAt !== 'function') return null;
    const s = g.surfaceAt(x, z, y);
    return s && Number.isFinite(s.y) ? s : null;
  }

  /**
   * True when the ground at a point is final: loaded at full detail, or outside the city's tiles, or there is
   * no way to tell.
   */
  groundFinal(x, z) {
    const g = this.ground;
    if (!g || typeof g.isLoaded !== 'function') return true;
    if (g.isLoaded(x, z)) return true;
    const city = this.city;
    if (city && typeof city.hasTile === 'function' && city.tileSize > 0) {
      if (!city.hasTile(Math.floor(x / city.tileSize), Math.floor(-z / city.tileSize))) return true;
    }
    return false;
  }

  /**
   * True when a body standing with its feet at `feet` could not be at (x, z) because of the ground: a surface
   * between step height and body height (a ledge, the side of a ramp or a raised platform), or a bridge deck
   * so low over the head that its underside would cut the body.
   * @param {number} x @param {number} z @param {number} feet @param {number} [reach] highest surface stepped on
   */
  ledgeAt(x, z, feet, reach = feet + STEP_UP) {
    const head = feet + this.player.height;
    // The highest surface up to the head; when every surface is higher, the lowest one: then the point is solid
    // ground above the body (the bank seen from the water), a wall as well.
    const h = this.height(x, z, head);
    if (h > reach + 0.01) return true;
    const s = this.surface(x, z, head + DECK_THICKNESS);
    return !!s && s.type === 'deck' && s.y > reach + 0.01 && s.y - DECK_THICKNESS < head;
  }

  /**
   * True when the topmost surface at a point is a roof standing at least a storey above the ground under it: the
   * point is inside a building (low roofs, steps and landings, also reported as `roof`, do not count).
   */
  insideBuilding(x, z) {
    const s = this.surface(x, z);
    if (!s || s.type !== 'roof') return false;
    const top = s.y;
    return top - this.height(x, z, top - 2.4) >= 2.4;
  }

  /**
   * Move the feet to the nearest point outside buildings (searching up to 80 m around) where the body fits, and
   * stand there. Used after a teleport that ended inside a building. Leaves the body alone when nothing is found.
   * @returns {boolean} true when the body was moved
   */
  moveToStreet() {
    const p = this.player;
    const pos = p.position;
    const c = this.collision;
    for (let r = 1; r <= 80; r += r < 10 ? 1 : 2) {
      const n = Math.max(8, Math.round((2 * Math.PI * r) / 1.5));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * Math.PI;
        const x = pos.x + Math.sin(a) * r;
        const z = pos.z - Math.cos(a) * r;
        if (this.insideBuilding(x, z)) continue;
        const y = this.height(x, z);
        if (c && typeof c.blocked === 'function' && c.blocked(x, z, p.radius + 0.1, y, p.height)) continue;
        if (this.ledgeAt(x, z, y)) continue;
        pos.set(x, y, z);
        p.velocity.set(0, 0, 0);
        this.smoothY = y;
        return true;
      }
    }
    return false;
  }

  /* ------------------------------------------------------------------------------------------ walk */

  /**
   * One frame on foot (or in the water).
   * @param {number} dt seconds
   * @param {Intent} intent
   * @param {MotionParams} params
   */
  walk(dt, intent, params) {
    const p = this.player;
    const pos = p.position;
    const vel = p.velocity;
    this.time += dt;
    this.groundDistance = 0;

    if (this.climb) {
      this._climbStep(dt);
      return;
    }

    if (this.snap) {
      // After a teleport: stand on the topmost surface, and keep doing so until the ground there is final
      // (tiles may still be loading, and the surface may turn out to be a bridge deck or a roof).
      pos.y = this.height(pos.x, pos.z);
      vel.set(0, 0, 0);
      p.grounded = true;
      this._setSwimming(false);
      this.inWater = false;
      this.smoothY = pos.y;
      if (this.groundFinal(pos.x, pos.z)) {
        this.snap = false;
        // A point inside a building (the topmost surface is its roof): a walker belongs on the street.
        if (this.insideBuilding(pos.x, pos.z)) this.moveToStreet();
        this._sampleSurface(pos.x, pos.z, pos.y + STEP_UP);
        // Teleported onto water (a point of the map in the river): swim.
        if (this.surfaceType === 'water' && pos.y < this.waterLevel) pos.y = this._floatFeet(pos.y);
      }
      p.eyeOffset = 0;
      return;
    }

    // ---- wish
    const sin = Math.sin(p.yaw);
    const cos = Math.cos(p.yaw);
    let mx = intent.moveX;
    let my = intent.moveY;
    const ml = Math.hypot(mx, my);
    if (ml > 1) {
      mx /= ml;
      my /= ml;
    }
    const wishX = sin * my + cos * mx;
    const wishZ = -cos * my + sin * mx;
    const speed = this.swimming
      ? intent.run
        ? SWIM_FAST
        : SWIM_SPEED
      : intent.run
        ? params.runSpeed
        : params.walkSpeed;
    const tx = wishX * speed;
    const tz = wishZ * speed;

    // ---- accelerate
    const dvx = tx - vel.x;
    const dvz = tz - vel.z;
    const dv = Math.hypot(dvx, dvz);
    if (dv > 1e-6) {
      let rate;
      let cap;
      if (this.swimming) {
        rate = 2.2;
        cap = 3;
      } else if (p.grounded) {
        const speeding = tx * tx + tz * tz > vel.x * vel.x + vel.z * vel.z;
        rate = speeding ? 9 : 12;
        cap = speeding ? 14 : 18;
      } else {
        // a little control in the air, no braking without input
        rate = ml > 0.05 ? 1.5 : 0.15;
        cap = ml > 0.05 ? 3 : 0.5;
      }
      const k = Math.min(dv * (1 - Math.exp(-rate * dt)), cap * dt) / dv;
      vel.x += dvx * k;
      vel.z += dvz * k;
    }

    // ---- jump
    if (intent.jump) this.jumpBuffer = JUMP_BUFFER;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.swimming) {
      if (intent.jump) {
        this.jumpBuffer = 0;
        if (!this.tryClimbOut(wishX, wishZ)) {
          // no bank in reach: a kick, so the press is felt
          if (vel.y < 1.2) vel.y = 1.2;
          this.emit('player:splash', { x: pos.x, y: this.waterLevel, z: pos.z, speed: 0.8, kick: true });
          this.emit('player:climbfail', { x: pos.x, y: pos.y, z: pos.z });
        }
        if (this.climb) return;
      }
    } else if (this.jumpBuffer > 0 && (p.grounded || this.coyote > 0) && !this.inWater) {
      vel.y = Math.sqrt(2 * GRAVITY * Math.max(0.05, params.jumpHeight));
      // Push off towards where one wants to go: a jump from a standstill against a railing carries over it.
      const wl = Math.hypot(wishX, wishZ);
      if (wl > 0.1) {
        const ux = wishX / wl;
        const uz = wishZ / wl;
        const along = vel.x * ux + vel.z * uz;
        const want = speed * wl;
        if (along < want) {
          vel.x += ux * (want - along);
          vel.z += uz * (want - along);
        }
      }
      p.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.emit('player:jump', { x: pos.x, y: pos.y, z: pos.z, speed: Math.hypot(vel.x, vel.z) });
    }
    this.coyote = Math.max(0, this.coyote - dt);

    // ---- gravity (the water has its own forces below)
    if (!p.grounded && !this.inWater) vel.y = Math.max(vel.y - GRAVITY * dt, -TERMINAL_SPEED);

    // While the ground under an airborne body is not loaded yet, hold it in the air (do not fall through the
    // provisional ground into a building or under a deck that is about to appear).
    const final = this.groundFinal(pos.x, pos.z);
    if (!final && !p.grounded && !this.inWater && this.waiting < WAIT_MAX) {
      this.waiting += dt;
      if (vel.y < 0) vel.y = 0;
    } else if (final) this.waiting = 0;

    // ---- horizontal move
    const prevY = pos.y;
    const reach = this._reach(prevY);
    _from.copy(pos);
    this._moveHorizontal(dt, prevY, reach);
    if (params.sidestep && p.grounded && !this.swimming && !this.inWater) sidestep(this, dt, _from.x, _from.z, tx, tz);

    // ---- vertical
    this._vertical(dt, prevY, intent);

    // ---- distance walked (steps, bob)
    if (p.grounded || this.swimming) this.groundDistance = Math.hypot(pos.x - _from.x, pos.z - _from.z);

    // ---- eye: steps and kerbs move the feet at once, the eye follows smoothly
    if (this.smoothY === null || Math.abs(pos.y - this.smoothY) > 1.5 || (!p.grounded && !this.swimming)) this.smoothY = pos.y;
    else this.smoothY += (pos.y - this.smoothY) * (1 - Math.exp(-14 * dt));
    p.eyeOffset = this.smoothY - pos.y;
  }

  /** Highest surface the feet may step onto from a height. */
  _reach(feet) {
    let reach = feet + STEP_UP;
    // From the water one pulls oneself onto a landing near the surface.
    if (this.inWater) reach = Math.max(reach, this.waterLevel + SWIM_STEP);
    return reach;
  }

  /** Move x, z by the velocity: walls of `collision`, then ledges of the ground; slide along both. */
  _moveHorizontal(dt, feet, reach) {
    const p = this.player;
    const pos = p.position;
    const vel = p.velocity;
    const mx = vel.x * dt;
    const mz = vel.z * dt;
    if (mx === 0 && mz === 0) return;
    _to.set(pos.x + mx, feet, pos.z + mz);
    this._resolveWalls(_from, _to, feet, _out);
    // Already standing in a ledge (a surface loaded around the body, the rim of a stairwell over the stairs): any
    // move that keeps a floor under the feet is allowed, so the body can get out, but not one into solid ground.
    const inLedge = this.ledgeAt(_from.x, _from.z, feet, reach);
    if (this._barred(_out.x, _out.z, feet, reach, inLedge)) {
      // A ledge wall: try the move turned away from it, shortened by the cosine (a slide).
      let found = false;
      const len = Math.hypot(mx, mz);
      const angles = [0.42, 0.8, 1.15, 1.45];
      for (let a = 0; a < angles.length && !found; a++) {
        const c = Math.cos(angles[a]);
        for (let sgn = -1; sgn <= 1 && !found; sgn += 2) {
          const s = Math.sin(angles[a] * sgn);
          const cx = (mx * c - mz * s) * c;
          const cz = (mx * s + mz * c) * c;
          if (Math.hypot(cx, cz) < len * 0.05) continue;
          _to.set(_from.x + cx, feet, _from.z + cz);
          this._resolveWalls(_from, _to, feet, _out2);
          if (!this._barred(_out2.x, _out2.z, feet, reach, inLedge)) {
            _out.copy(_out2);
            found = true;
          }
        }
      }
      if (!found) _out.copy(_from);
    }
    pos.x = _out.x;
    pos.z = _out.z;
    // Keep only the velocity that was realised, so the body slides instead of pressing into the wall. Never
    // faster than it was (a push out of a wall that just loaded is not a launch). In the air the push is kept: a
    // jump against a railing carries over it once the feet are high enough.
    if (dt > 0 && (p.grounded || this.inWater)) {
      const before = Math.hypot(vel.x, vel.z);
      let rx = (pos.x - _from.x) / dt;
      let rz = (pos.z - _from.z) / dt;
      const r = Math.hypot(rx, rz);
      if (r > before && r > 0) {
        rx *= before / r;
        rz *= before / r;
      }
      vel.x = rx;
      vel.z = rz;
    }
  }

  /** True when the ground keeps the body out of (x, z); see `_moveHorizontal` for `inLedge`. */
  _barred(x, z, feet, reach, inLedge) {
    if (!this.ledgeAt(x, z, feet, reach)) return false;
    return !inLedge || this.height(x, z, reach) > reach + 0.01;
  }

  /** `collision.resolve` with the feet at a height; copies `to` when there is no collision system. */
  _resolveWalls(from, to, feet, out) {
    const c = this.collision;
    to.y = feet;
    if (!c) return out.copy(to);
    c.resolve(from, to, this.player.radius, this.player.height, out);
    if (!Number.isFinite(out.x) || !Number.isFinite(out.z)) out.copy(to);
    out.y = feet;
    return out;
  }

  /** Feet height of a swimmer at a point whose bed is at `bed`. */
  _floatFeet(bed) {
    return Math.max(bed, this.waterLevel + SWIM_EYE - this.player.eyeHeight);
  }

  _vertical(dt, prevY, intent) {
    const p = this.player;
    const pos = p.position;
    const vel = p.velocity;
    const wasGrounded = p.grounded;
    const wasInWater = this.inWater;

    // The surface to stand on: the highest one within reach. When the body is already inside something (the
    // surface rose under it: a tile finished loading), climb out onto it instead.
    const rising = vel.y > 0 && !p.grounded;
    const top = rising ? prevY + vel.y * dt : prevY;
    const reach = this._reach(top);
    let ground = this.height(pos.x, pos.z, reach);
    if (ground <= reach + 0.01) {
      const lift = top + Math.min(p.height, POP_MAX);
      const above = this.height(pos.x, pos.z, lift);
      if (above > reach + 0.01 && above <= lift) ground = above;
    }
    this._sampleSurface(pos.x, pos.z, ground + 0.01);
    const water = this.surfaceType === 'water' && ground < this.waterLevel;

    if (water) {
      // ---- in the water: buoyancy holds the swimmer with the eye above the surface
      const float = this._floatFeet(ground);
      if (!wasInWater && pos.y + vel.y * dt < this.waterLevel) {
        // falling in
        const speed = Math.max(0, -vel.y);
        if (pos.y > this.waterLevel - 0.3) this.emit('player:splash', { x: pos.x, y: this.waterLevel, z: pos.z, speed });
      }
      if (pos.y + vel.y * dt < this.waterLevel || wasInWater) {
        this.inWater = true;
        p.grounded = false;
        const bob = Math.sin(this.time * 2.1) * 0.03;
        const target = float + bob;
        // a damped spring towards the float line; strong drag below the surface
        const below = pos.y < this.waterLevel;
        if (below) {
          vel.y += ((target - pos.y) * 18 - vel.y * 6) * dt;
        } else {
          vel.y = Math.max(vel.y - GRAVITY * dt, -TERMINAL_SPEED);
        }
        pos.y += vel.y * dt;
        if (pos.y < ground) {
          pos.y = ground;
          if (vel.y < 0) vel.y = 0;
        }
        this._setSwimming(this.waterLevel - ground > 1.0);
        if (!this.swimming && pos.y <= ground + 0.02) {
          // shallow water: wading on the bottom
          pos.y = ground;
          vel.y = 0;
          p.grounded = true;
        }
        return;
      }
    }
    if (this.inWater) {
      // left the water (onto a landing, a step or the bank)
      if (ground - pos.y > 0.6) {
        // a swimmer pulls himself up onto the landing: the short climb, not a jump of the eye
        this.climb = { t: 0, dur: 0.35 + 0.16 * (ground - pos.y), from: new Vector3(_from.x, pos.y, _from.z), to: new Vector3(pos.x, ground, pos.z) };
        pos.set(_from.x, pos.y, _from.z);
        vel.set(0, 0, 0);
        this.emit('player:climb', { x: this.climb.to.x, y: ground, z: this.climb.to.z, height: ground - this.climb.from.y });
        return;
      }
      this.inWater = false;
      this._setSwimming(false);
      if (vel.y < 0) vel.y = 0;
      p.grounded = true;
      pos.y = ground;
      return;
    }

    if (p.grounded) {
      if (ground < prevY - STEP_DOWN) {
        p.grounded = false; // walked off an edge
        this.coyote = COYOTE;
        if (vel.y > 0) vel.y = 0;
        pos.y += vel.y * dt;
      } else {
        pos.y = ground;
        vel.y = 0;
      }
    } else {
      pos.y += vel.y * dt;
      if (pos.y <= ground && vel.y <= 0) {
        this._land(-vel.y, wasGrounded);
        pos.y = ground;
        vel.y = 0;
        p.grounded = true;
      }
    }
    if (pos.y < ground) {
      pos.y = ground; // never under the surface
      if (vel.y < 0) vel.y = 0;
      if (!p.grounded) this._land(0, wasGrounded);
      p.grounded = true;
    }
  }

  _land(speed, wasGrounded) {
    if (wasGrounded) return;
    const pos = this.player.position;
    this.lastLandSpeed = speed;
    this.emit('player:land', { speed, surface: this.material, x: pos.x, y: pos.y, z: pos.z });
  }

  _setSwimming(on) {
    if (on === this.swimming) return;
    this.swimming = on;
    this.emit('player:swim', { swimming: on });
  }

  /** Remember the kind of the surface under the feet. */
  _sampleSurface(x, z, y) {
    const s = this.surface(x, z, y);
    if (s) {
      this.material = s.material || 'asphalt';
      this.surfaceType = s.type || '';
    } else {
      this.material = 'asphalt';
      this.surfaceType = '';
    }
  }

  /* ----------------------------------------------------------------------------------------- climb */

  /**
   * From the water: look for a bank within reach in a direction (the movement wish, else the view heading) and
   * start climbing onto it.
   * @param {number} [dx] @param {number} [dz] preferred horizontal direction (need not be unit)
   * @returns {boolean} true when a climb started
   */
  tryClimbOut(dx = 0, dz = 0) {
    const p = this.player;
    const pos = p.position;
    let l = Math.hypot(dx, dz);
    if (l < 0.1) {
      dx = Math.sin(p.yaw);
      dz = -Math.cos(p.yaw);
      l = 1;
    }
    dx /= l;
    dz /= l;
    // the heading first, then a little to either side
    const turns = [0, 0.35, -0.35, 0.7, -0.7];
    for (const t of turns) {
      const c = Math.cos(t);
      const s = Math.sin(t);
      const ux = dx * c - dz * s;
      const uz = dx * s + dz * c;
      const spot = this._climbSpot(ux, uz);
      if (spot) {
        this.climb = { t: 0, dur: 0.6 + 0.16 * (spot.y - pos.y), from: pos.clone(), to: spot };
        p.velocity.set(0, 0, 0);
        this.emit('player:climb', { x: spot.x, y: spot.y, z: spot.z, height: spot.y - pos.y });
        return true;
      }
    }
    return false;
  }

  /** A free place on the bank in a direction, or null. */
  _climbSpot(ux, uz) {
    const p = this.player;
    const pos = p.position;
    const c = this.collision;
    for (let d = 0.5; d <= 2.6; d += 0.25) {
      const x = pos.x + ux * d;
      const z = pos.z + uz * d;
      const s = this.surface(x, z, pos.y + CLIMB_MAX);
      const top = s ? s.y : this.height(x, z, pos.y + CLIMB_MAX);
      if (s && s.type === 'water') continue;
      if (top <= this.waterLevel + 0.05 || top > pos.y + CLIMB_MAX) continue;
      if (this.ledgeAt(x, z, top)) continue;
      if (c) {
        // nothing tall in the way (a house on the water): the path at vaulting height must stay open ...
        _probe.set(pos.x, top + 1.2, pos.z);
        _to.set(x, top + 1.2, z);
        c.resolve(_probe, _to, p.radius * 0.8, p.height, _out2);
        if (Math.hypot(_out2.x - x, _out2.z - z) > 0.05) return null;
        // ... and the body must fit where it lands
        if (typeof c.blocked === 'function' && c.blocked(x, z, p.radius, top, p.height)) continue;
      }
      return new Vector3(x, top, z);
    }
    return null;
  }

  _climbStep(dt) {
    const p = this.player;
    const cl = this.climb;
    cl.t += dt;
    const u = Math.min(1, cl.t / cl.dur);
    const sm = (a, b, x) => {
      const t = clamp((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const up = sm(0, 0.7, u);
    const over = sm(0.4, 1, u);
    // a little over the top, then down onto the feet
    const arc = Math.sin(Math.PI * over) * 0.25;
    p.position.set(cl.from.x + (cl.to.x - cl.from.x) * over, cl.from.y + (cl.to.y - cl.from.y) * up + arc, cl.from.z + (cl.to.z - cl.from.z) * over);
    p.velocity.set(0, 0, 0);
    p.grounded = false;
    p.eyeOffset = 0;
    this.smoothY = p.position.y;
    if (u >= 1) {
      p.position.copy(cl.to);
      this.climb = null;
      this.inWater = false;
      this._setSwimming(false);
      p.grounded = true;
      this._sampleSurface(p.position.x, p.position.z, p.position.y + 0.01);
      this.emit('player:land', { speed: 1, surface: this.material, x: p.position.x, y: p.position.y, z: p.position.z });
    }
  }

  /* ------------------------------------------------------------------------------------------- fly */

  /**
   * One frame of flight.
   * @param {number} dt seconds
   * @param {Intent} intent
   * @param {MotionParams} params
   */
  fly(dt, intent, params) {
    const p = this.player;
    const pos = p.position;
    const vel = p.velocity;
    this.time += dt;
    this.groundDistance = 0;
    this.climb = null;
    this.snap = false;
    if (this.inWater) {
      this.inWater = false;
      this._setSwimming(false);
    }

    let mx = intent.moveX;
    let my = intent.moveY;
    let mu = intent.up;
    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const cosP = Math.cos(p.pitch);
    const sinP = Math.sin(p.pitch);
    let wx = sinY * cosP * my + cosY * mx;
    let wy = sinP * my + mu;
    let wz = -cosY * cosP * my + sinY * mx;
    const wl = Math.hypot(wx, wy, wz);
    if (wl > 1) {
      wx /= wl;
      wy /= wl;
      wz /= wl;
    }
    // the boost multiplies the cruise speed, but never beyond the top of the wheel's range
    const speed = intent.run ? Math.min(p.flySpeed * params.flyBoost, Math.max(p.flySpeed, FLY_MAX)) : p.flySpeed;
    const k = 1 - Math.exp(-Math.max(0.3, params.flyRate) * dt);
    vel.x += (wx * speed - vel.x) * k;
    vel.y += (wy * speed - vel.y) * k;
    vel.z += (wz * speed - vel.z) * k;

    _from.copy(pos);
    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
    pos.z += vel.z * dt;

    if (!params.flyCollide) {
      if (pos.y < -60) {
        pos.y = -60;
        if (vel.y < 0) vel.y = 0;
      }
      p.grounded = false;
      p.eyeOffset = 0;
      this.smoothY = null;
      return;
    }

    // Walls: the same horizontal resolve as on foot, at the new height, in chunks that it can handle.
    const c = this.collision;
    if (c) {
      const dx = pos.x - _from.x;
      const dz = pos.z - _from.z;
      const n = Math.min(FLY_CHUNKS_MAX, Math.max(1, Math.ceil(Math.hypot(dx, dz) / FLY_CHUNK)));
      _probe.copy(_from);
      for (let i = 1; i <= n; i++) {
        // each chunk moves on from where the last one ended (after a slide), never further than FLY_CHUNK
        _to.set(_probe.x + dx / n, pos.y, _probe.z + dz / n);
        _probe.y = pos.y;
        c.resolve(_probe, _to, p.radius, p.height, _out);
        if (!Number.isFinite(_out.x) || !Number.isFinite(_out.z)) break;
        _probe.set(_out.x, pos.y, _out.z);
      }
      if (Number.isFinite(_probe.x) && Number.isFinite(_probe.z)) {
        pos.x = _probe.x;
        pos.z = _probe.z;
      }
      // slide: keep the realised horizontal velocity, never more than wanted
      if (dt > 0) {
        const want = Math.hypot(vel.x, vel.z);
        let rx = (pos.x - _from.x) / dt;
        let rz = (pos.z - _from.z) / dt;
        const r = Math.hypot(rx, rz);
        if (r > want && r > 0) {
          rx *= want / r;
          rz *= want / r;
        }
        vel.x = rx;
        vel.z = rz;
      }
    }

    // The surface under the height the move started from, sampled along the path, so that a fast descent lands
    // on a roof or a deck instead of passing through it, and level flight into a pitched roof rides up its
    // slope instead of ending inside it.
    const dx = pos.x - _from.x;
    const dz = pos.z - _from.z;
    const n = Math.min(FLY_STEPS_MAX, Math.max(1, Math.ceil(Math.hypot(dx, dz) / FLY_STEP)));
    const dy = (pos.y - _from.y) / n;
    let y = _from.y;
    let landed = false;
    for (let i = 1; i <= n; i++) {
      const next = y + dy;
      const ground = this.height(_from.x + (dx * i) / n, _from.z + (dz * i) / n, Math.max(y, next) + STEP_UP);
      if (next < ground) {
        y = ground;
        landed = true;
      } else y = next;
    }
    pos.y = y;
    if (landed && vel.y < 0) vel.y = 0;
    p.grounded = landed;
    p.eyeOffset = 0;
    this.smoothY = null;
  }
}
