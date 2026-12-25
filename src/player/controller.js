/**
 * Player controller (system `player`): walking, running, jumping, swimming and flying through the city.
 *
 * Drives `ctx.player` (state and conventions in src/core/player.js) and the camera. The body physics live in
 * motion.js (read its header for the rules: steps, ledges, walls, water, loading ground, flight collisions);
 * this file gathers the input, applies the settings (settings.js), and adds what the eye feels: head bob, a
 * landing dip, a wider view when running.
 *
 * Controls
 * - Keyboard: W A S D / arrows walk, Shift runs (or toggles running, setting `player.runToggle`), Space jumps.
 *   F, or a double tap of Space, toggles flight. In flight Space rises, Ctrl / C / Q sink, Shift boosts and the
 *   mouse wheel sets the cruise speed (0.5 to 3000 m/s, about 20 % per notch).
 * - Mouse: look with pointer lock, or, where the lock is refused (a sandboxed iframe), by dragging with the
 *   left button held.
 * - Touch (touch.js): a stick under the left thumb, drag to look elsewhere, buttons for jump / up, down, run,
 *   flight and the flight speed. Created inside `ctx.ui.root` only for the touch layout (`ui.touch`, which
 *   follows the device; without the ui system: a coarse pointer).
 * - Gamepad (gamepad.js, standard mapping).
 * - In the water: Space at an embankment wall climbs out onto the bank; steps of descents are walked up.
 *
 * Events (all payload coordinates are world space, feet)
 * - `player:step`  `{ surface, speed, x, y, z, foot, run, swim }` on every footfall (and every swimming stroke):
 *   `surface` is the material under the feet from `ground.surfaceAt` (`asphalt`, `setts`, `slabs`, `gravel`,
 *   `grass`, `earth`, `metal`, `wood`, `water`; `asphalt` without a ground system), `speed` m/s, `foot`
 *   `'left' | 'right'`, `run` true when running, `swim` true for strokes in the water.
 * - `player:jump`  `{ x, y, z, speed }` the feet left the ground (speed: horizontal, m/s).
 * - `player:land`  `{ speed, surface, x, y, z }` back on the ground after being airborne; `speed` is the
 *   vertical speed of the impact, m/s (0 for a touch-down from flight).
 * - `player:splash` `{ x, y, z, speed }` the body fell into the water (`y` is the water surface; `speed` the
 *   vertical speed, m/s); also `{ ..., kick: true }` for a kick that found no bank to climb.
 * - `player:swim`  `{ swimming }` started or stopped swimming.
 * - `player:climb` `{ x, y, z, height }` started climbing out of the water onto the bank (over a wall, or up onto
 *   the landing of a descent) at (x, y, z); `player:climbfail` `{ x, y, z }` jump in the water found no bank.
 * - `player:attach` / `player:detach` `{ object }` (from src/core/player.js), `player:mode` (core).
 *
 * API for other systems
 * - `ctx.player.attachTo(object3d, offset, { turn })` / `ctx.player.detach()`: ride something; while attached
 *   the controller does not move the body (look only), see src/core/player.js.
 * - `ctx.player.vehicle = { drive(dt, frame, motion) }`: drive the body oneself with the frame input (a scooter).
 * - `ctx.player.swimming`, `ctx.player.running`, `ctx.player.grounded`, `ctx.player.velocity` are kept current.
 * - `controller.api` (also `ctx.player.controller`): `{ motion, touch, gamepad, frame }` for tests and tools;
 *   `ctx.player.controller.motion.tryClimbOut()` etc.
 *
 * Settings: see settings.js (category «Управление»).
 */
import { Vector3 } from 'three';
import { clamp, DEG2RAD } from '../core/geo.js';
import { Rescue } from './unstuck.js';
import { Motion, FLY_MIN, FLY_MAX, DEFAULT_PARAMS } from './motion.js';
import { defineSettings, setting } from './settings.js';
import { TouchControls, isTouchDevice } from './touch.js';
import { GamepadInput } from './gamepad.js';

const PITCH_LIMIT = 89 * DEG2RAD;
/** Mouse: radians per pixel at sensitivity 1. */
const MOUSE_K = 0.0022;
/** Finger: radians per CSS pixel at sensitivity 1. */
const TOUCH_K = 0.0046;
/** Seconds between two jump presses that toggle flight. */
const DOUBLE_TAP = 0.3;
/** Head bob amplitudes, metres, at walking and running speed. */
const BOB_WALK = 0.022;
const BOB_RUN = 0.048;
const SWAY = 0.012;
/** Extra field of view, degrees, at full running speed and at full flight boost. */
const FOV_RUN = 5;
const FOV_BOOST = 9;

const _right = new Vector3();

/**
 * Frame input, gathered from every source.
 * @typedef {Object} FrameInput
 * @property {number} moveX @property {number} moveY @property {number} up
 * @property {boolean} run held run (key, trigger) @property {boolean} runToggle a toggle press (key in toggle
 *   mode, touch button, stick press)
 * @property {boolean} jump @property {boolean} jumpHeld @property {boolean} fly toggle flight
 * @property {boolean} leave get off the vehicle (touch button)
 * @property {number} lookYaw @property {number} lookPitch radians to add
 * @property {number} speedSteps wheel notches for the flight speed (positive: slower)
 */
function newFrame() {
  return { moveX: 0, moveY: 0, up: 0, run: false, runToggle: false, jump: false, jumpHeld: false, fly: false, leave: false, lookYaw: 0, lookPitch: 0, speedSteps: 0 };
}

function clearFrame(f) {
  f.moveX = f.moveY = f.up = f.lookYaw = f.lookPitch = f.speedSteps = 0;
  f.run = f.runToggle = f.jump = f.jumpHeld = f.fly = f.leave = false;
}

/** The controller's state; one per page (systems are singletons). */
const S = {
  ctx: null,
  motion: null,
  /** Sets a player who is shut in somewhere back to the pavement. @type {Rescue|null} */
  rescue: null,
  touch: null,
  gamepad: null,
  frame: newFrame(),
  intent: { moveX: 0, moveY: 0, up: 0, run: false, jump: false, jumpHeld: false },
  params: { ...DEFAULT_PARAMS },
  off: [],
  runLatched: false,
  lastJumpAt: -10,
  time: 0,
  // camera feel
  stepPhase: 0,
  bobAmp: 0,
  landDip: 0,
  landVel: 0,
  fovExtra: 0,
  appliedFov: NaN,
  strokeTimer: 0,
  foot: 0,
  lastSwimHint: -100,
  lastClimbHint: -100,
  touchWanted: null,
};

function toast(text, id) {
  const ui = S.ctx && S.ctx.ui;
  if (ui && typeof ui.toast === 'function') {
    try {
      ui.toast(text, { ms: 5200, id });
    } catch {
      // the interface is optional
    }
  }
}

function emit(type, payload) {
  S.ctx.events.emit(type, payload);
  if (type === 'player:swim' && payload.swimming && S.time - S.lastSwimHint > 45) {
    S.lastSwimHint = S.time;
    const fly = keyLabel('fly', 'F');
    toast(S.touch && S.touch.layout ? 'Вы в воде. У стенки набережной — «Прыжок», чтобы выбраться; или «Полёт»' : `Вы в воде. Пробел у стенки набережной — выбраться на берег; ${fly} — взлететь`, 'swim');
  }
  if (type === 'player:climbfail' && S.time - S.lastClimbHint > 8) {
    S.lastClimbHint = S.time;
    toast('Здесь не выбраться: подплывите к стенке набережной или к спуску', 'swim');
  }
}

function keyLabel(action, fallback) {
  const codes = S.ctx.input && typeof S.ctx.input.bindingOf === 'function' ? S.ctx.input.bindingOf(action) : [];
  const c = codes[0] || '';
  if (c.startsWith('Key')) return c.slice(3);
  return c || fallback;
}

/* ------------------------------------------------------------------------------------------- input */

function readKeyboard(ctx, f) {
  const input = ctx.input;
  f.moveY += input.axis('back', 'forward');
  f.moveX += input.axis('left', 'right');
  if (ctx.player.mode === 'fly') f.up += input.axis('flyDown', 'flyUp');
  const runKey = input.isDown('run');
  if (setting(ctx.settings, 'player.runToggle', false)) {
    if (typeof input.pressed === 'function' && input.pressed('run')) f.runToggle = true;
  } else if (runKey) f.run = true;
  if (typeof input.pressed === 'function') {
    if (input.pressed('jump')) f.jump = true;
    if (input.pressed('fly')) f.fly = true;
  }
  if (input.isDown('jump')) f.jumpHeld = true;
  const m = input.mouse;
  if (m && !input.blocked) {
    const k = MOUSE_K * setting(ctx.settings, 'player.sensitivity', 1);
    const inv = setting(ctx.settings, 'player.invertY', false) ? -1 : 1;
    f.lookYaw += (m.dx || 0) * k;
    f.lookPitch -= (m.dy || 0) * k * inv;
    f.speedSteps += m.wheel || 0;
  }
}

function gather(ctx, dt) {
  const f = S.frame;
  clearFrame(f);
  readKeyboard(ctx, f);
  const blocked = !!ctx.input.blocked;
  if (S.touch) {
    S.touch.enabled = !blocked;
    S.touch.poll(f, TOUCH_K * setting(ctx.settings, 'player.touchSensitivity', 1), setting(ctx.settings, 'player.invertY', false));
  }
  if (S.gamepad && !blocked) {
    const before = f.lookPitch;
    S.gamepad.poll(f, dt, setting(ctx.settings, 'player.padSensitivity', 1));
    if (setting(ctx.settings, 'player.invertY', false)) f.lookPitch = before - (f.lookPitch - before);
  }
  return f;
}

/* -------------------------------------------------------------------------------------------- look */

function look(ctx, f) {
  const p = ctx.player;
  if (f.lookYaw === 0 && f.lookPitch === 0) return;
  let yaw = p.yaw + f.lookYaw;
  if (yaw > Math.PI) yaw -= 2 * Math.PI;
  else if (yaw < -Math.PI) yaw += 2 * Math.PI;
  p.yaw = yaw;
  p.pitch = clamp(p.pitch + f.lookPitch, -PITCH_LIMIT, PITCH_LIMIT);
}

/* -------------------------------------------------------------------------------------------- modes */

function toggleFly(ctx) {
  const p = ctx.player;
  if (p.attachment) return;
  if (p.mode === 'fly') {
    p.setMode('walk');
    // Fall from where we are: keep a little of the momentum, never more than a run.
    const v = p.velocity;
    const h = Math.hypot(v.x, v.z);
    const max = S.params.runSpeed;
    if (h > max) {
      v.x *= max / h;
      v.z *= max / h;
    }
    if (v.y > 2) v.y = 2;
    p.grounded = false;
    S.motion.reset(false);
  } else {
    p.setMode('fly');
    S.motion.reset(false);
  }
}

/* ------------------------------------------------------------------------------------- camera feel */

function cameraFeel(ctx, dt) {
  const p = ctx.player;
  const m = S.motion;
  const strength = setting(ctx.settings, 'player.headBob', 1);
  const speed = Math.hypot(p.velocity.x, p.velocity.z);
  let bob = 0;
  let sway = 0;

  if (p.mode === 'walk' && !p.attachment && !p.vehicle && (p.grounded || m.swimming)) {
    if (m.swimming) {
      // strokes: one every ~1.1 s while moving
      if (speed > 0.25) {
        S.strokeTimer += dt * (0.6 + speed * 0.35);
        if (S.strokeTimer >= 1) {
          S.strokeTimer -= 1;
          S.foot ^= 1;
          emit('player:step', { surface: 'water', speed, x: p.position.x, y: ctx.city ? ctx.city.waterLevel : p.position.y, z: p.position.z, foot: S.foot ? 'left' : 'right', run: !!p.running, swim: true });
        }
      } else S.strokeTimer = 0.6;
      S.bobAmp += (0 - S.bobAmp) * (1 - Math.exp(-4 * dt));
    } else {
      // Footfalls: step length grows with speed (0.8 m walking, 1.5 m running).
      const stride = clamp(0.5 + 0.22 * speed, 0.55, 1.8);
      const before = S.stepPhase;
      S.stepPhase += m.groundDistance / stride;
      if (Math.floor(S.stepPhase) !== Math.floor(before) && speed > 0.3) {
        S.foot ^= 1;
        emit('player:step', { surface: m.material, speed, x: p.position.x, y: p.position.y, z: p.position.z, foot: S.foot ? 'left' : 'right', run: !!p.running, swim: false });
      }
      const runK = clamp((speed - S.params.walkSpeed) / Math.max(0.1, S.params.runSpeed - S.params.walkSpeed), 0, 1);
      const want = speed < 0.15 ? 0 : (BOB_WALK + (BOB_RUN - BOB_WALK) * runK) * clamp(speed / 0.8, 0, 1);
      S.bobAmp += (want - S.bobAmp) * (1 - Math.exp(-6 * dt));
      // lowest at the footfall, highest in mid-stride
      const ph = S.stepPhase % 1;
      bob = -S.bobAmp * 0.5 * (1 + Math.cos(2 * Math.PI * ph));
      sway = S.bobAmp * (SWAY / BOB_WALK) * 0.6 * Math.sin(Math.PI * (S.stepPhase % 2));
    }
  } else {
    S.bobAmp += (0 - S.bobAmp) * (1 - Math.exp(-6 * dt));
  }

  // Landing dip: a damped spring kicked by the impact.
  S.landVel += (-S.landDip * 90 - S.landVel * 14) * dt;
  S.landDip += S.landVel * dt;

  if (strength > 0) {
    p.eyeOffset += (bob + S.landDip) * strength;
  }
  p.syncCamera();
  if (strength > 0 && sway !== 0) {
    const cam = ctx.camera;
    _right.set(Math.cos(p.yaw), 0, Math.sin(p.yaw));
    cam.position.addScaledVector(_right, sway * strength);
    cam.updateMatrixWorld();
  }

  // Field of view: a little wider when running, more when boosting in flight.
  let extra = 0;
  if (setting(ctx.settings, 'player.runFov', true)) {
    if (p.mode === 'fly') {
      if (p.running) extra = FOV_BOOST * clamp(p.velocity.length() / Math.max(1, p.flySpeed * 1.5), 0, 1);
    } else if (p.running && p.grounded) {
      extra = FOV_RUN * clamp((speed - S.params.walkSpeed) / Math.max(0.1, S.params.runSpeed - S.params.walkSpeed), 0, 1);
    }
  }
  S.fovExtra += (extra - S.fovExtra) * (1 - Math.exp(-5 * dt));
  const base = setting(ctx.settings, 'render.fov', ctx.camera.fov);
  const fov = base + S.fovExtra;
  if (!(Math.abs(fov - ctx.camera.fov) < 0.01)) {
    ctx.camera.fov = fov;
    ctx.camera.updateProjectionMatrix();
  }
}

/* ------------------------------------------------------------------------------------------ touch */

function wantTouchLayout(ctx) {
  const s = ctx.settings;
  if (s && typeof s.has === 'function' && s.has('ui.touch')) return !!s.get('ui.touch');
  return isTouchDevice();
}

function touchVisible(ctx) {
  const ui = ctx.ui || {};
  const st = ui.state;
  if (st) return !!st.shown && st.phase === 'play' && !st.menu && !st.photo && !st.opening;
  return !(ctx.engine && ctx.engine.shot);
}

function updateTouch(ctx) {
  if (!S.touch) return;
  const want = wantTouchLayout(ctx) && touchVisible(ctx);
  if (want !== S.touchWanted) {
    S.touchWanted = want;
    S.touch.setLayout(want);
    if (!want) S.touch.release();
  }
  if (want) S.touch.sync(ctx.player.mode, ctx.player.mode === 'fly' ? false : S.runLatched || ctx.player.running, ctx.player.flySpeed, !!ctx.player.vehicle);
}

/* --------------------------------------------------------------------------------------------- api */

/** Read the settings into the motion parameters. */
function readParams(ctx) {
  const s = ctx.settings;
  const P = S.params;
  P.walkSpeed = setting(s, 'player.walkSpeed', 1.4);
  P.runSpeed = Math.max(P.walkSpeed, setting(s, 'player.runSpeed', 4.5));
  P.jumpHeight = setting(s, 'player.jumpHeight', 0.6);
  P.flyCollide = setting(s, 'player.flyCollide', true);
  // smooth 0 -> rate 14/s (almost immediate), 0.5 -> 4/s, 1 -> 1.1/s (heavy)
  P.flyRate = 14 * Math.pow(0.08, setting(s, 'player.flySmooth', 0.5));
  P.flyBoost = 3;
}

const controller = {
  id: 'player',
  deps: [],

  /** For tests and tools: the live parts of the controller. */
  get api() {
    return { motion: S.motion, touch: S.touch, gamepad: S.gamepad, frame: S.frame, state: S };
  },

  /** @param {import('../core/engine.js').Ctx} ctx */
  init(ctx) {
    S.ctx = ctx;
    defineSettings(ctx.settings);
    readParams(ctx);
    S.time = 0;
    S.runLatched = false;
    S.lastJumpAt = -10;
    S.stepPhase = 0;
    S.bobAmp = S.landDip = S.landVel = S.fovExtra = 0;
    S.touchWanted = null;
    S.motion = new Motion({ player: ctx.player, world: ctx.world, city: ctx.city, emit });
    S.motion.reset(ctx.player.mode === 'walk');
    S.rescue = new Rescue();

    const canvas = ctx.renderer && ctx.renderer.domElement ? ctx.renderer.domElement : ctx.input && ctx.input.element;
    const root = ctx.ui && ctx.ui.root;
    S.touch = typeof document !== 'undefined' && canvas ? new TouchControls({ root, canvas }) : null;
    S.gamepad = typeof navigator !== 'undefined' ? new GamepadInput() : null;

    S.off = [
      ctx.events.on('player:teleport', (e) => {
        S.motion.reset(!!e.snap);
        S.rescue.reset();
        S.landDip = S.landVel = 0;
      }),
      ctx.events.on('player:land', (e) => {
        // the eye dips with the impact
        if (e.speed > 2.5) S.landVel -= Math.min(2.2, (e.speed - 2) * 0.32);
      }),
      ctx.events.on('settings:changed', (e) => {
        if (e && typeof e.key === 'string' && e.key.startsWith('player.')) readParams(ctx);
        if (e && e.key === 'player.runToggle') S.runLatched = false;
        if (e && e.key === 'ui.touch') S.touchWanted = null;
      }),
    ];
    if (typeof ctx.events.on === 'function') {
      S.off.push(
        ctx.events.on('ui:ready', () => {
          S.touchWanted = null;
          const ui = ctx.ui;
          if (ui && typeof ui.describeAction === 'function') {
            try {
              ui.describeAction('jump', 'Дважды — взлететь или приземлиться', 'Полёт');
              ui.describeAction('jump', 'В воде у стенки набережной — выбраться на берег', 'Движение');
            } catch {
              // optional
            }
          }
        }),
      );
    }
    ctx.player.controller = controller.api;
    ctx.player.syncCamera();
  },

  /** @param {number} dt @param {import('../core/engine.js').Ctx} ctx */
  update(dt, ctx) {
    const p = ctx.player;
    S.time += dt;
    const f = gather(ctx, dt);

    look(ctx, f);

    // flight speed: wheel, touch buttons, d-pad
    if (f.speedSteps !== 0 && p.mode === 'fly') {
      p.flySpeed = clamp(p.flySpeed * Math.pow(1.2, -f.speedSteps), FLY_MIN, FLY_MAX);
    }

    // run: held, or latched by a toggle
    if (f.runToggle) S.runLatched = !S.runLatched;
    const run = f.run || S.runLatched;

    // flight toggles: F, a double tap of jump
    let toggled = false;
    if (f.fly) {
      toggleFly(ctx);
      toggled = true;
    }
    if (f.jump) {
      if (!toggled && setting(ctx.settings, 'player.doubleTapFly', true) && S.time - S.lastJumpAt < DOUBLE_TAP && !S.motion.swimming && !p.attachment && !p.vehicle) {
        toggleFly(ctx);
        toggled = true;
        S.lastJumpAt = -10;
      } else S.lastJumpAt = S.time;
    }

    const intent = S.intent;
    intent.moveX = f.moveX;
    intent.moveY = f.moveY;
    intent.up = clamp(f.up, -1, 1);
    intent.run = run;
    intent.jump = f.jump && !toggled;
    intent.jumpHeld = f.jumpHeld;

    if (p.attachment) {
      p.followAttachment(dt);
      p.running = false;
      p.swimming = false;
      p.eyeOffset = 0;
    } else if (p.mode === 'fly') {
      S.motion.fly(dt, intent, S.params);
      p.running = run;
      p.swimming = false;
    } else if (p.vehicle) {
      p.vehicle.drive(dt, f, S.motion);
      p.running = false;
      p.swimming = S.motion.swimming;
    } else {
      S.motion.walk(dt, intent, S.params);
      S.rescue.update(dt, S.motion, Math.abs(f.moveX) > 0.05 || Math.abs(f.moveY) > 0.05);
      p.running = run && !S.motion.swimming && (Math.abs(f.moveX) > 0.05 || Math.abs(f.moveY) > 0.05);
      p.swimming = S.motion.swimming;
    }

    cameraFeel(ctx, dt);
    updateTouch(ctx);
  },

  dispose() {
    for (const fn of S.off) {
      try {
        fn();
      } catch {
        // ignore
      }
    }
    S.off = [];
    if (S.touch) S.touch.dispose();
    if (S.gamepad) S.gamepad.dispose();
    S.touch = null;
    S.gamepad = null;
    if (S.ctx && S.ctx.player && S.ctx.player.controller) S.ctx.player.controller = null;
    S.ctx = null;
  },
};

export default controller;
