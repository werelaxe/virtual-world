/**
 * The opening (system `opening`, `ctx.world.opening`): behind the start screen the city is seen from high above, and
 * «Начать прогулку» lets the camera fall along a curve into the eyes of the player, who has been standing at the
 * start of the walk all the time. Only the camera flies: this system runs right after the controller and moves the camera
 * the controller has just put in the player's eyes, so at the end there is nothing to hand over; the last frame of
 * the flight and the first of the walk differ by nothing.
 *
 * It also hides the loading. `ctx.world.viewFocus` `{ position, direction }` (null when the camera is where the player
 * is) names the eyes of the player during the flight; what streams the city by the place of the camera (tiles, the
 * relief of the facades, landmark models) goes by it, so the street of the landing loads from the first second on. If
 * it is not there in time the camera slows down over the river and waits (`FlightClock` in opening/path.js).
 *
 * It runs once a page, for a plain start only: not with `pos`, `at` or `look` in the address (screenshots, a kept place,
 * the reload for a new version), not with `prefers-reduced-motion`, not when the setting `ui.opening` is off, not after a
 * teleport. The way itself is `src/cities/<id>/opening.js`, for other cities `defaultKeys`.
 *
 * `ctx.world.opening`: `state` ('off' | 'sky' | 'fall'), `ready` (the street is on screen), `cityReady` (the city as seen
 * from above is: the walk may begin), `tau` 0..1,
 * `play()` starts the fall (true if there is one; call it inside the gesture), `skip()` ends it on the street.
 * Events: `opening:start {}`, `opening:end { skipped, seconds, waited }`.
 *
 * For pictures `?opening=0.4` holds the camera at that time of the flight (0 the sky, 1 the street), also with `shot=1`;
 * `hold(tau)` moves it on.
 */
import { Vector3 } from 'three';
import { FlightClock, FlightPath, Pace, defaultKeys, newPose, smooth } from './opening/path.js';

const cityWays = import.meta.glob('../cities/*/opening.js');

/** The wait over the river while no tile of the street arrives (s); then the camera lands whatever there is. */
const PATIENCE = 25;
/** Drift of the camera behind the start screen: half its reach (m, east, up, north) and the periods (s). */
const DRIFT = [34, 7, 20];
const PERIOD = [71, 47, 59];

let S = null;

const now = () => performance.now() / 1000;

function reducedMotion() {
  try {
    return !!globalThis.matchMedia && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Whether the page was opened plainly, at the start of the walk. @param {import('../core/params.js').Params} p */
export function plainStart(p) {
  return !p.shot && !p.pos && !p.look && !p.landmark;
}

/** Is everything the player will see in the first moment on the street on screen? */
export function streetReady(world) {
  const t = world.tiles;
  if (!t || !t.stats) return true;
  return t.stats.nearReadyMs !== null && t.stats.nearPending === 0;
}

/** Is the whole city there as it is seen from the sky (the far level)? */
export function cityReady(world) {
  const f = world.far;
  if (!f || !f.stats) return streetReady(world);
  return f.stats.built > 0 && f.stats.missing === 0;
}

function prepare(s) {
  const { ctx } = s;
  const p = ctx.player;
  const eye = p.eye(new Vector3());
  const end = { x: eye.x, y: eye.y, z: eye.z, yaw: p.yaw, pitch: p.pitch };
  const way = s.way;
  const own = way && (!way.near || Math.hypot(eye.x - way.near.e, -eye.z - way.near.n) <= way.near.within);
  s.path = new FlightPath(own ? way.keys : defaultKeys(end), end);
  s.end = end;
  s.clock = new FlightClock({ seconds: (own && way.seconds) || 8, hold: (own && way.hold) || 0.25, patience: PATIENCE });
  s.focus = { position: eye, direction: p.forward(new Vector3()) };
  ctx.world.viewFocus = s.focus;
  s.state = 'sky';
}

/** The camera stays where the controller puts it from now on. */
function finish(s, skipped) {
  if (s.state === 'off') return;
  const flew = s.state === 'fall';
  s.state = 'off';
  s.done = true;
  s.ctx.world.viewFocus = null;
  if (s.rush) s.rush.stop(skipped ? 0.35 : 0.1);
  s.rush = null;
  if (flew) s.ctx.events.emit('opening:end', { skipped, seconds: s.clock.elapsed, waited: s.clock.waited });
}

/**
 * The shaders of the street, asked for as soon as it is loaded: seen for the first time they would each hold up a frame
 * of the fall. Before this system the street stood behind the start screen, and that was where it happened.
 */
function warmUp(s) {
  s.warmed = true;
  const { renderer, scene, camera, post } = s.ctx;
  if (!renderer || typeof renderer.compileAsync !== 'function') return;
  const target = renderer.getRenderTarget();
  try {
    // the programs depend on what is drawn into: the first buffer of the post chain, if it runs
    if (post && post.enabled && post.composer && post.composer.inputBuffer) renderer.setRenderTarget(post.composer.inputBuffer);
    renderer.compileAsync(scene, camera).catch(() => {});
  } catch (err) {
    console.warn('[opening] the shaders were not prepared:', err && err.message);
  } finally {
    renderer.setRenderTarget(target);
  }
}

/** A cut from the sky to the street is softened by a short dark veil. */
function veil(s) {
  const root = s.ctx.ui && s.ctx.ui.root;
  if (!root || typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.style.cssText = 'position:absolute;inset:0;background:#0c0f1a;opacity:0.85;pointer-events:none;transition:opacity 0.45s ease-out';
  root.appendChild(el);
  s.veil = el;
  requestAnimationFrame(() => requestAnimationFrame(() => (el.style.opacity = '0')));
  setTimeout(() => el.remove(), 700);
}

/** The rush of the fall, which gives way to the street before the camera is down. */
function sound(s, dt) {
  const A = s.ctx.audio;
  if (!s.rush) {
    if (!A || typeof A.loopOn !== 'function') return;
    s.rush = A.loopOn('flight.rush', null, { gain: 0 });
  }
  const p = s.pose;
  const v = dt > 0 ? Math.hypot(p.x - s.last.x, p.y - s.last.y, p.z - s.last.z) / dt : 0;
  s.speed += (v - s.speed) * (1 - Math.exp(-5 * dt));
  const down = 1 - smooth((s.clock.tau - 0.55) / 0.42);
  const high = Math.min(1, Math.max(0, p.y) / 240);
  s.rush.setGain((0.3 * high + 0.9 * Math.pow(Math.min(1, s.speed / 260), 0.8)) * down * smooth(s.clock.elapsed / 0.8));
  s.rush.set('speed', 12 + Math.min(68, s.speed * 0.24));
}

function place(s, tau) {
  const { camera, player } = s.ctx;
  const pose = s.path.at(tau, s.pose);
  // the feet may have moved a little since the way was made (the ground of the square arrived): the end is the live eye
  const k = smooth(tau);
  pose.x += (player.position.x - s.end.x) * k;
  pose.y += (player.position.y + player.eyeHeight - s.end.y) * k;
  pose.z += (player.position.z - s.end.z) * k;
  // the drift dies away in the first third of the fall
  const d = 1 - smooth(tau / 0.35);
  if (d > 0) {
    const w = 2 * Math.PI * s.time;
    pose.x += DRIFT[0] * Math.sin(w / PERIOD[0]) * d;
    pose.y += DRIFT[1] * Math.sin(w / PERIOD[1]) * d;
    pose.z -= DRIFT[2] * Math.sin(w / PERIOD[2]) * d;
    pose.yaw += 0.035 * Math.sin(w / PERIOD[0] + 0.4) * d;
  }
  camera.position.set(pose.x, pose.y, pose.z);
  camera.rotation.set(pose.pitch, -pose.yaw, pose.roll, 'YXZ');
  camera.updateMatrixWorld();
}

export default {
  id: 'opening',
  deps: ['player'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    ctx.settings.define({
      key: 'ui.opening', type: 'bool', default: true, category: 'Интерфейс', label: 'Пролёт в начале',
      description: 'Прогулка начинается с высоты: камера спускается над городом на улицу. Любая клавиша пропускает пролёт',
    });
    const held = ctx.params.raw && ctx.params.raw.opening !== undefined ? Number(ctx.params.raw.opening) : NaN;
    S = {
      ctx, state: 'off', done: false, held, warmed: false, got: 0, pace: new Pace(), way: null, path: null, end: null, clock: null, focus: null,
      pose: newPose(), last: new Vector3(), time: 0, speed: 0, rush: null, veil: null, off: [],
    };
    const s = S;
    const loader = cityWays[`../cities/${ctx.city.id}/opening.js`];
    if (loader) {
      try {
        s.way = (await loader()).default;
      } catch (err) {
        console.warn('[opening] the way of the city did not load:', err && err.message);
      }
    }
    if (S !== s) return;
    s.off.push(
      // somebody took the player elsewhere: the sky over the old place means nothing any more
      ctx.events.on('player:teleport', () => {
        s.done = true;
        finish(s, true);
      }),
      ctx.events.on('settings:changed', (e) => {
        if (e && e.key === 'ui.opening' && !ctx.settings.get('ui.opening') && !Number.isFinite(s.held)) finish(s, true);
      }),
    );
    ctx.world.opening = {
      get state() {
        return s.state;
      },
      get ready() {
        return streetReady(ctx.world);
      },
      get cityReady() {
        return cityReady(ctx.world);
      },
      get tau() {
        return s.clock ? s.clock.tau : 1;
      },
      play() {
        if (s.state !== 'sky' || Number.isFinite(s.held)) return false;
        s.state = 'fall';
        s.pace.start(now());
        s.last.copy(ctx.camera.position);
        ctx.events.emit('opening:start', {});
        return true;
      },
      /** For tools: hold the camera at a time of the flight (needs a page opened with `?opening=`). */
      hold(tau) {
        if (Number.isFinite(s.held)) s.held = Number(tau);
      },
      skip() {
        if (s.state !== 'fall') return;
        veil(s);
        finish(s, true);
        ctx.player.syncCamera();
      },
    };
  },

  update(dt, ctx) {
    const s = S;
    if (!s || (s.done && s.state === 'off')) return;
    if (s.state === 'off') {
      // the first frame: is there a start screen to fly behind?
      const ui = ctx.ui && ctx.ui.state;
      const held = Number.isFinite(s.held);
      if (!held && !(plainStart(ctx.params) && ui && ui.phase === 'start' && ctx.settings.get('ui.opening') && !reducedMotion() && ctx.player.mode === 'walk' && !ctx.city.error)) {
        s.done = true;
        return;
      }
      prepare(s);
    }
    if (Number.isFinite(s.held)) {
      s.time = 0;
      place(s, s.held);
      return;
    }
    s.time += dt;
    if (!s.warmed && streetReady(ctx.world)) warmUp(s);
    if (s.state === 'sky') {
      place(s, 0);
      return;
    }
    const got = ctx.world.tiles && ctx.world.tiles.stats ? ctx.world.tiles.stats.near : 0;
    if (got > s.got) s.clock.progress();
    s.got = got;
    const tau = s.clock.step(s.pace.step(dt, now()), streetReady(ctx.world));
    if (tau >= 1) {
      finish(s, false); // the controller has put the camera in the eyes of the player
      return;
    }
    place(s, tau);
    sound(s, dt);
    s.last.copy(ctx.camera.position);
  },

  dispose() {
    if (!S) return;
    for (const off of S.off) off();
    finish(S, true);
    if (S.veil) S.veil.remove();
    S.ctx.world.opening = null;
    S = null;
  },
};
