/**
 * Player state (`ctx.player`). The core creates it so that every system can read where the player is even
 * when the controller system is not loaded; `src/player/controller.js` drives it from input.
 *
 * Units and conventions:
 * - `position` is the position of the FEET in world space; the eye is `eyeHeight` above it;
 * - `yaw` and `pitch` are in RADIANS. `yaw` is a compass angle: 0 looks north (-Z), PI/2 looks east (+X).
 *   `pitch` is positive when looking up;
 * - poses (`teleport`, URL parameters, landmark views) use DEGREES for yaw and pitch.
 */
import { Vector3 } from 'three';
import { DEG2RAD, RAD2DEG, clamp, wrapAngle } from './geo.js';

/** Default height of the eye above the feet, metres. */
export const EYE_HEIGHT = 1.7;
/** `alt` values up to this are "standing on the ground"; above it the pose is a flying one. */
export const WALK_ALT_MAX = 3;

const PITCH_LIMIT = 89 * DEG2RAD;

/**
 * @typedef {Object} TeleportTarget
 * @property {number} [x] world x (use x/z or lat/lon)
 * @property {number} [z] world z
 * @property {number} [lat] degrees
 * @property {number} [lon] degrees
 * @property {number} [alt] height of the eye, metres. Omitted or <= 3: walk mode, standing on the ground
 *   (a value between 0.3 and 3 also becomes the eye height). Above 3: fly mode with the camera at world
 *   y = alt (0 is roadway level).
 * @property {number} [y] explicit world y of the feet; overrides `alt` and keeps the current mode
 * @property {number} [yaw] compass degrees (0 = north, 90 = east); omitted: unchanged
 * @property {number} [pitch] degrees, positive up; omitted: unchanged
 * @property {'walk'|'fly'} [mode] force a mode
 */

export class Player {
  /**
   * @param {Object} opts
   * @param {import('three').PerspectiveCamera} opts.camera
   * @param {import('./events.js').Events} opts.events
   * @param {import('./city.js').City} opts.city
   * @param {Object} opts.world `ctx.world` (for `world.ground`)
   */
  constructor(opts) {
    this._camera = opts.camera;
    this._events = opts.events;
    this._city = opts.city;
    this._world = opts.world;
    /** Position of the feet, world space. */
    this.position = new Vector3();
    /** Velocity, m/s, world space. */
    this.velocity = new Vector3();
    /** Compass yaw in radians: 0 = north (-Z), PI/2 = east (+X). */
    this.yaw = 0;
    /** Pitch in radians, positive up, limited to +-89 degrees. */
    this.pitch = 0;
    /** @type {'walk'|'fly'} */
    this.mode = 'walk';
    /** Height of the eye above the feet, metres. */
    this.eyeHeight = EYE_HEIGHT;
    /** Visual-only vertical offset of the camera (step smoothing, head bob). Set by the controller. */
    this.eyeOffset = 0;
    /** Collision radius of the body, metres. */
    this.radius = 0.3;
    /** Collision height of the body, metres. */
    this.height = 1.8;
    /** True while standing on the ground (walk mode). */
    this.grounded = true;
    /** Current cruise speed of the flight mode, m/s (changed with the mouse wheel). */
    this.flySpeed = 30;
  }

  /** Yaw as compass degrees [0, 360). */
  get yawDeg() {
    const d = (this.yaw * RAD2DEG) % 360;
    return d < 0 ? d + 360 : d;
  }

  /** Pitch in degrees. */
  get pitchDeg() {
    return this.pitch * RAD2DEG;
  }

  /** Horizontal speed, m/s. */
  get speed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  /**
   * Position of the eye (the camera), world space.
   * @param {Vector3} [out]
   * @returns {Vector3}
   */
  eye(out = new Vector3()) {
    return out.set(this.position.x, this.position.y + this.eyeHeight, this.position.z);
  }

  /**
   * Unit view direction (includes pitch).
   * @param {Vector3} [out]
   * @returns {Vector3}
   */
  forward(out = new Vector3()) {
    const c = Math.cos(this.pitch);
    return out.set(Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c);
  }

  /**
   * Unit horizontal heading (ignores pitch).
   * @param {Vector3} [out]
   * @returns {Vector3}
   */
  heading(out = new Vector3()) {
    return out.set(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  /**
   * Set the view direction, in radians.
   * @param {number} yaw @param {number} pitch
   */
  setLook(yaw, pitch) {
    this.yaw = wrapAngle(yaw);
    this.pitch = clamp(pitch, -PITCH_LIMIT, PITCH_LIMIT);
  }

  /**
   * Switch between walking and flying. Emits `player:mode`.
   * @param {'walk'|'fly'} mode
   */
  setMode(mode) {
    if (mode !== 'walk' && mode !== 'fly') return;
    if (mode === this.mode) return;
    const previous = this.mode;
    this.mode = mode;
    this.grounded = false;
    this._events.emit('player:mode', { mode, previous });
  }

  /**
   * Move the player discontinuously. Stops all motion, updates the camera at once and emits
   * `player:teleport` `{ x, y, z, yaw, pitch, mode, snap }` (yaw/pitch in radians) so that streaming systems
   * can react. `snap` is true when the player was put on the ground: the controller then keeps the feet on
   * the topmost surface until `ground.isLoaded(x, z)` says the ground there is final.
   * @param {TeleportTarget} target
   * @returns {boolean} false when the target has no usable position
   */
  teleport(target) {
    let x = target.x;
    let z = target.z;
    if (Number.isFinite(target.lat) && Number.isFinite(target.lon)) {
      const w = this._city.toWorld(target.lat, target.lon);
      x = w.x;
      z = w.z;
    }
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;

    let mode = this.mode;
    let y;
    let snap = false;
    if (Number.isFinite(target.y)) {
      y = target.y;
    } else if (Number.isFinite(target.alt) && target.alt > WALK_ALT_MAX) {
      mode = 'fly';
      y = target.alt - this.eyeHeight;
    } else {
      mode = 'walk';
      if (Number.isFinite(target.alt) && target.alt >= 0.3) this.eyeHeight = target.alt;
      y = this.groundHeight(x, z);
      snap = true;
    }
    if (target.mode === 'walk' || target.mode === 'fly') mode = target.mode;
    snap = snap && mode === 'walk';

    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.eyeOffset = 0;
    if (Number.isFinite(target.yaw)) this.yaw = wrapAngle(target.yaw * DEG2RAD);
    if (Number.isFinite(target.pitch)) this.pitch = clamp(target.pitch * DEG2RAD, -PITCH_LIMIT, PITCH_LIMIT);
    const previous = this.mode;
    this.mode = mode;
    this.grounded = mode === 'walk';
    this.syncCamera();
    if (previous !== mode) this._events.emit('player:mode', { mode, previous });
    this._events.emit('player:teleport', { x, y, z, yaw: this.yaw, pitch: this.pitch, mode, snap });
    return true;
  }

  /**
   * Teleport to the viewpoint of a landmark of the city config (`ctx.city.landmarkPose(id)`).
   * @param {string} id landmark id, for example `'isaac'`
   * @returns {boolean} false when the city has no such landmark
   */
  teleportToLandmark(id) {
    const pose = this._city.landmarkPose(id);
    if (!pose) return false;
    return this.teleport(pose);
  }

  /**
   * Height of the walkable ground at a world point: `ctx.world.ground.heightAt(x, z, y)` when a ground
   * system exists, otherwise 0.
   * @param {number} x @param {number} z
   * @param {number} [y] reference height: the surface at or below it is wanted (for bridges and under them)
   * @returns {number}
   */
  groundHeight(x, z, y) {
    const ground = this._world.ground;
    if (ground && typeof ground.heightAt === 'function') {
      const h = ground.heightAt(x, z, y);
      if (Number.isFinite(h)) return h;
    }
    return 0;
  }

  /** Copy the state to the camera. The controller calls this every frame; `teleport` calls it itself. */
  syncCamera() {
    const cam = this._camera;
    cam.position.set(this.position.x, this.position.y + this.eyeHeight + this.eyeOffset, this.position.z);
    cam.rotation.set(this.pitch, -this.yaw, 0, 'YXZ');
    cam.updateMatrixWorld();
  }
}
