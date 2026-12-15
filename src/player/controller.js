/**
 * Player controller (system `player`): first-person walking, running, jumping and free flight.
 *
 * Drives `ctx.player` (see src/core/player.js for the state and its conventions) and the camera.
 * - Walk: W A S D, Shift runs, Space jumps. The feet follow `ctx.world.ground.heightAt(x, z, y)` (0 when no
 *   ground system exists); horizontal moves go through `ctx.world.collision.resolve(...)` when it exists.
 *   Ledges up to 0.55 m are climbed (kerbs, stairs); a surface between that and head height is a wall.
 * - Fly (toggle with F): W A S D along the view direction, Space up, Ctrl / C / Q down, Shift boosts, the
 *   mouse wheel changes the cruise speed from 1 to 2000 m/s. The ground stops the flight from below (roofs are
 *   ground too: `heightAt` reports them, so one can land on a roof and walk there), walls stop it from the
 *   side through the same `collision.resolve` as in walk mode (the collision system gives up above a few
 *   metres per frame, so fast flight passes through houses).
 * - Mouse look needs pointer lock (or drag with the left button when the pointer is not locked).
 *
 * A first, deliberately plain version: correct and predictable. Feel (head bob, inertia, step sounds) and
 * richer collision are for a later pass.
 */
import { Vector3 } from 'three';
import { clamp, damp, DEG2RAD } from '../core/geo.js';

const GRAVITY = 19; // m/s^2, a bit stronger than real for a crisp jump
const JUMP_SPEED = 5.6; // m/s, about 0.8 m high
const STEP_UP = 0.55; // m, highest ledge climbed without jumping (kerbs, stairs)
const STEP_DOWN = 0.6; // m, largest drop followed without falling
const FLY_MIN = 1;
const FLY_MAX = 2000;
const FLY_STEP = 0.2; // m, horizontal step of the ground check in flight: roofs up to 70 degrees are met
const FLY_STEPS_MAX = 64; // per frame (12.8 m: about 770 m/s at 60 fps; faster flight checks coarser)
const PITCH_LIMIT = 89 * DEG2RAD;

const _from = new Vector3();
const _to = new Vector3();
const _out = new Vector3();
const _wish = new Vector3();

let off = [];
let smoothY = null;
let snapPending = true;

function defineSettings(settings) {
  settings.define({
    key: 'player.sensitivity',
    label: 'Чувствительность мыши',
    category: 'Управление',
    type: 'range',
    min: 0.2,
    max: 3,
    step: 0.05,
    default: 1,
  });
  settings.define({
    key: 'player.invertY',
    label: 'Инвертировать мышь по вертикали',
    category: 'Управление',
    type: 'bool',
    default: false,
  });
  settings.define({
    key: 'player.walkSpeed',
    label: 'Скорость ходьбы',
    category: 'Управление',
    type: 'range',
    min: 1,
    max: 6,
    step: 0.1,
    unit: 'м/с',
    default: 1.9,
  });
  settings.define({
    key: 'player.runSpeed',
    label: 'Скорость бега',
    category: 'Управление',
    type: 'range',
    min: 3,
    max: 20,
    step: 0.5,
    unit: 'м/с',
    default: 6.5,
  });
}

function look(ctx) {
  const { input, player, settings } = ctx;
  const m = input.mouse;
  if (m.dx === 0 && m.dy === 0) return;
  const k = 0.0022 * settings.get('player.sensitivity');
  const inv = settings.get('player.invertY') ? -1 : 1;
  player.yaw += m.dx * k;
  if (player.yaw > Math.PI) player.yaw -= 2 * Math.PI;
  else if (player.yaw < -Math.PI) player.yaw += 2 * Math.PI;
  player.pitch = clamp(player.pitch - m.dy * k * inv, -PITCH_LIMIT, PITCH_LIMIT);
}

/**
 * True when the ground has a surface between step height and head height at a point: the body would be inside
 * it. Surfaces above the head (a bridge deck overhead) do not count. Also true for a ground system that
 * ignores the reference height and reports a ledge that is too high to step on.
 */
function wallAt(player, x, z, reach, head) {
  return player.groundHeight(x, z, head) > reach + 0.01;
}

function walk(dt, ctx) {
  const { input, player, settings, world } = ctx;
  const pos = player.position;
  const vel = player.velocity;

  // Wish direction on the ground plane, relative to the heading.
  const f = input.axis('back', 'forward');
  const s = input.axis('left', 'right');
  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  _wish.set(sin * f + cos * s, 0, -cos * f + sin * s);
  const len = _wish.length();
  if (len > 1) _wish.multiplyScalar(1 / len);
  const speed = input.isDown('run') ? settings.get('player.runSpeed') : settings.get('player.walkSpeed');

  // Quick, slightly soft acceleration on the ground; little control in the air.
  const k = damp(player.grounded ? 12 : 2, dt);
  vel.x += (_wish.x * speed - vel.x) * k;
  vel.z += (_wish.z * speed - vel.z) * k;

  if (player.grounded && input.pressed('jump')) {
    vel.y = JUMP_SPEED;
    player.grounded = false;
  }
  if (!player.grounded) vel.y -= GRAVITY * dt;

  _from.copy(pos);
  _to.set(pos.x + vel.x * dt, pos.y, pos.z + vel.z * dt);
  const collision = world.collision;
  if (collision && typeof collision.resolve === 'function') {
    collision.resolve(_from, _to, player.radius, player.height, _out);
    if (Number.isFinite(_out.x) && Number.isFinite(_out.z)) {
      // Keep only the velocity that was actually realised, so the player slides instead of sticking.
      if (dt > 0) {
        vel.x = (_out.x - _from.x) / dt;
        vel.z = (_out.z - _from.z) / dt;
      }
      _to.x = _out.x;
      _to.z = _out.z;
    }
  }
  pos.x = _to.x;
  pos.z = _to.z;

  const prevY = pos.y;
  if (snapPending) {
    // After a teleport: stand on the topmost surface, and keep doing so until the ground there is final
    // (tiles may still be loading, and the surface may turn out to be a bridge deck).
    pos.y = player.groundHeight(pos.x, pos.z);
    vel.y = 0;
    player.grounded = true;
    const g = world.ground;
    if (!g || typeof g.isLoaded !== 'function' || g.isLoaded(pos.x, pos.z)) snapPending = false;
  } else {
    const reach = prevY + STEP_UP;
    const head = prevY + player.height;
    if (wallAt(player, pos.x, pos.z, reach, head) && !wallAt(player, _from.x, _from.z, reach, head)) {
      // A surface between step height and head height is a wall: a ledge, the side of a ramp or of a low
      // deck. Slide along it: keep the part of the move along one axis that stays free.
      if (!wallAt(player, pos.x, _from.z, reach, head)) {
        pos.z = _from.z;
        vel.z = 0;
      } else if (!wallAt(player, _from.x, pos.z, reach, head)) {
        pos.x = _from.x;
        vel.x = 0;
      } else {
        pos.x = _from.x;
        pos.z = _from.z;
        vel.x = 0;
        vel.z = 0;
      }
    }
    // The surface to stand on: the highest one within reach. When the player is already inside something
    // (the surface rose under them: a tile finished loading), climb out onto it instead.
    let ground = player.groundHeight(pos.x, pos.z, reach);
    if (ground <= reach + 0.01) {
      const above = player.groundHeight(pos.x, pos.z, head);
      if (above > reach + 0.01) ground = above;
    }
    if (player.grounded) {
      if (ground < prevY - STEP_DOWN) {
        player.grounded = false; // walked off an edge
        vel.y = 0;
      } else {
        pos.y = ground;
      }
    } else {
      pos.y += vel.y * dt;
      if (pos.y <= ground && vel.y <= 0) {
        pos.y = ground;
        vel.y = 0;
        player.grounded = true;
      }
    }
    if (pos.y < ground) {
      pos.y = ground; // never under the surface
      if (vel.y < 0) vel.y = 0;
      player.grounded = true;
    }
  }

  // Steps and kerbs move the feet instantly; let the eye follow smoothly.
  if (smoothY === null || Math.abs(pos.y - smoothY) > 1.5 || !player.grounded) smoothY = pos.y;
  else smoothY += (pos.y - smoothY) * damp(14, dt);
  player.eyeOffset = smoothY - pos.y;
}

function fly(dt, ctx) {
  const { input, player } = ctx;
  const pos = player.position;
  const vel = player.velocity;

  if (input.mouse.wheel !== 0) {
    // One notch changes the speed by about 20 %: fine control when slow, quick to reach city-crossing speeds.
    player.flySpeed = clamp(player.flySpeed * Math.pow(1.2, -input.mouse.wheel), FLY_MIN, FLY_MAX);
  }
  const f = input.axis('back', 'forward');
  const s = input.axis('left', 'right');
  const u = input.axis('flyDown', 'flyUp');
  const sinY = Math.sin(player.yaw);
  const cosY = Math.cos(player.yaw);
  const cosP = Math.cos(player.pitch);
  const sinP = Math.sin(player.pitch);
  _wish.set(sinY * cosP * f + cosY * s, sinP * f + u, -cosY * cosP * f + sinY * s);
  const len = _wish.length();
  if (len > 1) _wish.multiplyScalar(1 / len);
  const speed = player.flySpeed * (input.isDown('run') ? 3 : 1);

  const k = damp(6, dt);
  vel.x += (_wish.x * speed - vel.x) * k;
  vel.y += (_wish.y * speed - vel.y) * k;
  vel.z += (_wish.z * speed - vel.z) * k;
  _from.copy(pos);
  pos.x += vel.x * dt;
  pos.y += vel.y * dt;
  pos.z += vel.z * dt;

  // Walls: the same horizontal resolve as on foot, at the new height.
  const collision = ctx.world.collision;
  if (collision && typeof collision.resolve === 'function') {
    collision.resolve(_from, pos, player.radius, player.height, _out);
    if (Number.isFinite(_out.x) && Number.isFinite(_out.z)) {
      pos.x = _out.x;
      pos.z = _out.z;
    }
  }

  // The surface under the height the move started from, so that a fast descent lands on a roof or a deck
  // instead of passing through it between two frames. Looked up along the path in steps of FLY_STEP: one frame
  // of fast level flight crosses metres, over which a pitched roof climbs more than STEP_UP and would not be
  // seen at the end point alone (the flight then ended inside the roof).
  const dx = pos.x - _from.x;
  const dz = pos.z - _from.z;
  const n = Math.min(FLY_STEPS_MAX, Math.max(1, Math.ceil(Math.hypot(dx, dz) / FLY_STEP)));
  const dy = (pos.y - _from.y) / n;
  let y = _from.y;
  let landed = false;
  for (let k = 1; k <= n; k++) {
    const next = y + dy;
    const ground = player.groundHeight(_from.x + (dx * k) / n, _from.z + (dz * k) / n, Math.max(y, next) + STEP_UP);
    if (next < ground) {
      y = ground;
      landed = true;
    } else y = next;
  }
  pos.y = y;
  if (landed && vel.y < 0) vel.y = 0;
  player.grounded = false;
  player.eyeOffset = 0;
  smoothY = null;
}

export default {
  id: 'player',
  deps: [],

  /** @param {import('../core/engine.js').Ctx} ctx */
  init(ctx) {
    defineSettings(ctx.settings);
    off = [
      ctx.input.onAction('fly', () => {
        if (ctx.input.blocked) return;
        ctx.player.setMode(ctx.player.mode === 'fly' ? 'walk' : 'fly');
      }),
      ctx.events.on('player:teleport', (e) => {
        smoothY = null;
        snapPending = !!e.snap;
      }),
      ctx.events.on('player:mode', () => {
        snapPending = false;
      }),
    ];
    smoothY = null;
    snapPending = ctx.player.mode === 'walk';
    ctx.player.syncCamera();
  },

  /** @param {number} dt @param {import('../core/engine.js').Ctx} ctx */
  update(dt, ctx) {
    look(ctx);
    if (ctx.player.mode === 'fly') fly(dt, ctx);
    else walk(dt, ctx);
    ctx.player.syncCamera();
  },

  dispose() {
    for (const fn of off) fn();
    off = [];
  },
};
