/**
 * System `scooter`: the player rides a rental kick scooter.
 *
 * Within `BOARD_RADIUS` of one that stands or lies in the street (the rows of people/scenes.js, May to October, or
 * one left by the player) the hint offers it; E takes it out of its row and the player stands on it, facing the way
 * they look. E again (or the button «Сойти») brakes and gets off: the scooter stays where it stopped, can be taken
 * again, and is gone at the end of the season. Flying off, a teleport and boarding something else end the ride too.
 *
 * Controls while riding: W throttle, S brake (held at a standstill: roll back), A/D or the look steer, Space the bell.
 *
 * - scooter/ride.js: the motion (a `player.vehicle` of the controller), on top of player/motion.js;
 * - scooter/rules.js, cities/<id>/scooterZones.js: the season, days without service, slow and closed places;
 * - scooter/model.js (worker), scooter/view.js: what one sees; scooter/sound.js: what one hears.
 *
 * `ctx.world.scooter`: `riding`, `ride` (ScooterRide), `rules`, `board({ x, z, yaw, tint }?)` (without arguments the
 * nearest one), `leave()`, `ring()`, `stats()`.
 * Events: `scooter:board { x, z }`, `scooter:leave { x, z, distance, seconds }`, `scooter:zone { limit, name }`.
 * Settings (category «Движение»): `scooter.enabled`, `scooter.hint`, `scooter.speed`, `scooter.zones`, `scooter.sound`.
 */
import { buildScooterModel } from './scooter/model.js';
import { ScooterRide, STAND } from './scooter/ride.js';
import { theCity } from '../cities/index.js';
import { ScooterRules, inSeason } from './scooter/rules.js';
import { ScooterView } from './scooter/view.js';
import { defineSounds } from './scooter/sound.js';
import { clamp, wrapAngle } from '../core/geo.js';

const CATEGORY = 'Движение';
/** Metres from which a parked scooter can be taken. */
export const BOARD_RADIUS = 2;
const HINT_EVERY = 0.4;
/** Kilometres of a full battery ([E]: such scooters are given 40-50 km). */
const RANGE_KM = 42;
const FLEETS = [0xf5d21f, 0x7a3fc2, 0xf2f2f0];
/** Seconds the eye takes from where one stood onto the deck. */
const STEP_ON = 0.45;
/** One looks down at the bar when stepping on, radians: it shows at the lower edge of the picture. */
const LOOK_DOWN = -0.2;

function defineSettings(settings) {
  const { limit, texts } = theCity().scooter;
  const def = (d) => settings.define({ category: CATEGORY, ...d });
  def({ key: 'scooter.enabled', label: 'Поездки на самокате', description: `Прокатные самокаты на тротуарах можно брать: ${texts.season}`, type: 'bool', default: true });
  def({ key: 'scooter.hint', label: 'Подсказка у самоката', description: 'Напоминать клавишу рядом с припаркованным самокатом', type: 'bool', default: true });
  def({
    key: 'scooter.speed',
    label: 'Самокат: наибольшая скорость',
    description: `${texts.place} прокатные самокаты едут не быстрее ${limit} км/ч`,
    type: 'range',
    min: 10,
    max: 25,
    step: 1,
    unit: 'км/ч',
    default: limit,
  });
  def({ key: 'scooter.zones', label: 'Самокат: медленные зоны', description: `${texts.slow} и в других тесных местах самокат сам едет медленнее, а на закрытых площадях мотор выключается`, type: 'bool', default: true });
  def({ key: 'scooter.sound', label: 'Самокат: звук', type: 'bool', default: true });
}

let state = null;
const _box = { x: 0, z: 0, fx: 0, fz: 0, hl: 0, hw: 0, px: 0, pz: 0, live: false };
const _pos = { x: 0, y: 0, z: 0 };

function scenesOf(ctx) {
  const P = ctx.world.pedestrians;
  const sc = P && P.crowd && P.crowd.scenes;
  return sc && typeof sc.scooterNear === 'function' ? sc : null;
}

function toast(s, text, ms, id = 'scooter') {
  const ui = s.ctx.ui;
  return ui && typeof ui.toast === 'function' ? ui.toast(text, { id, ms }) : null;
}

const isTouch = (ctx) => !!(ctx.ui && ctx.ui.state && ctx.ui.state.touch);

/**
 * Free way before the front wheel up to a person or a standing car, metres along (hx, hz), at most `reach`.
 * Moving cars look out for the player themselves.
 */
function clearance(ctx, x, z, hx, hz, reach) {
  let gap = Infinity;
  const P = ctx.world.pedestrians;
  const c = P && P.crowd;
  const y = ctx.player.position.y;
  if (c && c.mode && c.x) {
    for (let i = 0; i < c.cap; i++) {
      if (!c.mode[i]) continue;
      const dx = c.x[i] - x;
      const dz = c.z[i] - z;
      const a = dx * hx + dz * hz;
      if (a < -0.5 || a > reach + 0.3) continue;
      const side = dx * -hz + dz * hx;
      // the bar is half a metre wide, a person as much again
      if (side > 0.46 || side < -0.46 || Math.abs(c.y[i] - y) > 1.5) continue;
      // someone beside the front wheel is passed
      if (a < 0.1 && Math.abs(side) > 0.3) continue;
      gap = Math.min(gap, Math.max(0, a - 0.28));
    }
  }
  const T = ctx.world.traffic;
  if (T && typeof T.parkedAt === 'function') {
    for (let d = 0.1; d < Math.min(reach, gap); d += 0.45) {
      if (!T.parkedAt(x + hx * d, z + hz * d, 0.12, _box, y)) continue;
      gap = Math.min(gap, Math.max(0, d - 0.25));
      break;
    }
  }
  return gap;
}

/* ----------------------------------------------------------------------------------- getting on and off */

function mayRide(s) {
  const p = s.ctx.player;
  return !s.on && s.ctx.settings.get('scooter.enabled') && p.mode === 'walk' && !p.attachment && !p.vehicle && !p.swimming;
}

/** @param {{x: number, z: number, yaw?: number, tint?: number}} [from] a scooter out of nowhere (tests, pictures) */
function board(s, from) {
  const { ctx } = s;
  const p = ctx.player;
  if (!mayRide(s) || !p.grounded) return false;
  const day = ctx.env.dayOfYear || 172;
  if (!inSeason(day)) return false;
  let tint = from && from.tint !== undefined ? from.tint : FLEETS[0];
  let seat = null;
  if (!from) {
    const sc = scenesOf(ctx);
    const it = sc && sc.scooterNear(p.position.x, p.position.z, BOARD_RADIUS);
    if (!it || Math.abs((it.y || 0) - p.position.y) > 1) return false;
    if (s.rules.closed(day, p.position.x, p.position.z)) {
      toast(s, 'Сегодня праздник: прокат в центре отключён', 3500);
      return true;
    }
    seat = it;
    tint = it.tint;
  } else if (from.x !== undefined) p.position.set(from.x, p.groundHeight(from.x, from.z, p.position.y + 0.5), from.z);
  const motion = p.controller && p.controller.motion;
  // it is rolled out of the row to where one stands and turned to where one looks, or as near to that as there is room
  const want = from && from.yaw !== undefined ? from.yaw : p.yaw;
  let heading = want;
  if (motion) {
    for (let k = 0; k <= 12; k++) {
      const h = want + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6);
      if (s.ride.fits(h, motion)) {
        heading = h;
        break;
      }
    }
  }
  if (seat) scenesOf(ctx).takeScooter(seat);
  const key = seat && seat.ride ? seat.ride : { number: 10000 + (Math.abs(Math.round((seat ? seat.x * 31 + seat.z * 17 : 4817) * 100)) % 89999), charge: seat ? 38 + (Math.abs(Math.round(seat.x * 7 + seat.z * 13)) % 61) : 82 };
  s.number = key.number;
  s.charge = key.charge;
  s.tint = tint;
  s.on = true;
  s.leaving = false;
  s.nod = p.pitch > LOOK_DOWN && p.pitch < 0.35;
  s.time = 0;
  s.said.clear();
  s.hintOff();
  p.vehicle = s.ride;
  p.velocity.set(0, 0, 0);
  p.yaw = wrapAngle(p.yaw + (heading - want));
  s.ride.halting = s.ride.wantsOff = false;
  s.ride.odo = 0;
  s.ride.start(heading);
  s.rules.reset(p.position.x, p.position.z);
  s.view.show(tint, s.number);
  s.view.update(s.ride, s.shown);
  play(s, 'scooter.beep', 0.8);
  const touch = isTouch(ctx);
  toast(s, touch ? 'Вверх на стике — газ, вниз — тормоз. Рулите стиком или взглядом' : 'W — газ, S — тормоз, A и D или взгляд — руль, пробел — звонок, E — сойти', 6500);
  zoneMessage(s);
  ctx.events.emit('scooter:board', { x: p.position.x, z: p.position.z });
  return true;
}

/** Off the scooter: it stays standing where it is; the player steps aside when `aside`. */
function getOff(s, aside) {
  if (!s.on) return;
  const { ctx } = s;
  const p = ctx.player;
  const R = s.ride;
  s.on = false;
  s.leaving = false;
  if (p.vehicle === R) p.vehicle = null;
  // (after a teleport the player is somewhere else already: the scooter is where it was last seen)
  _pos.x = s.view.root.position.x;
  _pos.y = s.view.root.position.y;
  _pos.z = s.view.root.position.z;
  s.view.hide();
  stopLoops(s);
  const sc = scenesOf(ctx);
  if (sc && s.keep && inSeason(ctx.env.dayOfYear || 172)) {
    const it = sc.leaveScooter(_pos.x, _pos.y, _pos.z, R.heading, s.tint);
    it.ride = { number: s.number, charge: s.charge };
  }
  s.keep = true;
  if (aside) {
    p.velocity.set(0, 0, 0);
    p.eyeOffset = 0;
    const m = p.controller && p.controller.motion;
    const rx = Math.cos(R.heading);
    const rz = Math.sin(R.heading);
    // to the left of it as one gets off a bicycle, else to the right, else back
    for (const [a, b] of [[-0.6, 0.1], [0.6, 0.1], [-0.4, -0.5], [0, -0.7]]) {
      const x = p.position.x + rx * a + Math.sin(R.heading) * b;
      const z = p.position.z + rz * a - Math.cos(R.heading) * b;
      const y = p.groundHeight(x, z, p.position.y + 0.4);
      if (Math.abs(y - p.position.y) > 0.3) continue;
      const c = m && m.collision;
      if (c && typeof c.blocked === 'function' && c.blocked(x, z, p.radius, y, p.height)) continue;
      s.from.x = p.position.x - x;
      s.from.z = p.position.z - z;
      s.from.t = 1;
      p.position.set(x, y, z);
      break;
    }
    if (m && typeof m.reset === 'function') m.reset(false);
    play(s, 'scooter.beep', 0.6, 0.75);
  }
  ctx.events.emit('scooter:leave', { x: _pos.x, z: _pos.z, distance: R.odo, seconds: s.time });
}

/** E while riding: brake, then step off (at once when it stands). */
function leave(s) {
  if (!s.on) return false;
  s.ride.halting = true;
  s.leaving = true;
  return true;
}

/* ----------------------------------------------------------------------------------------------- words */

function zoneMessage(s) {
  if (!s.on || !s.ctx.settings.get('scooter.zones')) return;
  const { limit, name } = s.rules;
  if (!name || s.said.has(name)) return;
  s.said.add(name);
  if (limit > 0) {
    if (limit < s.ctx.settings.get('scooter.speed')) toast(s, name === 'парк' ? `В парке не быстрее ${limit} км/ч` : `Медленная зона, ${name}: не быстрее ${limit} км/ч`, 4200, 'scooter-zone');
  } else toast(s, `${name}: на самокате здесь нельзя. Мотор выключен, можно катить ногой`, 5200, 'scooter-zone');
}

function hints(s, dt) {
  const { ctx } = s;
  s.hintAt -= dt;
  if (s.hintAt > 0) return;
  s.hintAt = HINT_EVERY;
  const p = ctx.player;
  const ui = ctx.ui && ctx.ui.state;
  // not over the menu, a photograph or (on a phone, where it fills the lower half) a card
  const covered = !!ui && (ui.menu || ui.photo || ui.opening || (ui.touch && s.card));
  const sc = !covered && ctx.settings.get('scooter.hint') && mayRide(s) ? scenesOf(ctx) : null;
  const it = sc && sc.scooterNear(p.position.x, p.position.z, BOARD_RADIUS);
  if (!it || Math.abs((it.y || 0) - p.position.y) > 1 || !inSeason(ctx.env.dayOfYear || 172)) {
    s.hintOff();
    return;
  }
  if (!isTouch(ctx)) {
    toast(s, 'E — поехать на самокате', 1100);
    return;
  }
  // a finger has no key: the hint is a button, kept while the scooter is in reach
  if (s.button || typeof document === 'undefined') return;
  const b = document.createElement('button');
  b.className = 'vw-btn vw-btn-primary';
  b.style.pointerEvents = 'auto';
  b.textContent = 'Поехать на самокате';
  b.addEventListener('click', () => board(s));
  s.button = toast(s, b, 3600000);
}

/* ---------------------------------------------------------------------------------------------- sound */

function play(s, name, gain, rate) {
  const A = s.ctx.audio;
  if (!A || typeof A.play !== 'function' || !s.sounds || !s.ctx.settings.get('scooter.sound')) return;
  A.play(name, { gain, rate });
}

function stopLoops(s) {
  for (const k of ['roll', 'motor']) {
    if (s[k]) s[k].stop(0.2);
    s[k] = null;
  }
}

function sound(s) {
  const A = s.ctx.audio;
  if (!s.sounds || typeof A.loopOn !== 'function' || !s.ctx.settings.get('scooter.sound')) {
    stopLoops(s);
    return;
  }
  const R = s.ride;
  if (!s.roll) s.roll = A.loopOn('scooter.roll', null, { gain: 1 });
  if (!s.motor) s.motor = A.loopOn('scooter.motor', null, { gain: 1 });
  const v = Math.round(Math.abs(R.v) * 10) / 10;
  if (v !== s.heardV || R.material !== s.heardM) {
    if (s.roll) {
      if (R.material !== s.heardM) s.roll.set('surface', R.material);
      s.roll.set('speed', v);
    }
    if (s.motor) s.motor.set('speed', R.motor ? v : 0);
    s.heardV = v;
    s.heardM = R.material;
  }
  const load = Math.round((R.motor && !R.halting ? R.throttle * (R.v < R.limit - 0.2 ? 1 : 0.45) : 0) * 10) / 10;
  if (load !== s.heardL && s.motor) {
    s.motor.set('load', load);
    s.heardL = load;
  }
  if (R.bump > 0) play(s, 'scooter.bump', 0.4 + 0.7 * R.bump);
  if (R.hit > 1) play(s, 'scooter.bump', Math.min(1.4, 0.5 + R.hit * 0.15), 0.8);
  if (R.brake > 0.6 && R.v > 3 && !s.squealed) {
    play(s, 'scooter.brake', 0.5);
    s.squealed = true;
  } else if (R.brake < 0.1) s.squealed = false;
}

/* ---------------------------------------------------------------------------------------------- system */

export default {
  id: 'scooter',
  deps: ['player'],
  after: ['tiles', 'nav', 'traffic', 'pedestrians', 'carriages', 'lamps'],

  async init(ctx) {
    defineSettings(ctx.settings);
    const load = theCity().scooter.zones;
    const zones = load ? await load() : null;
    let data = null;
    try {
      data = await ctx.workers.call('scooter.build', {}, { timeout: 60000, priority: 1 });
    } catch (err) {
      console.warn('[scooter] worker build failed, building on the main thread:', err && err.message);
    }
    const s = {
      ctx,
      view: new ScooterView(ctx, data && data.body ? data : buildScooterModel()),
      ride: null,
      rules: new ScooterRules({ zones, nav: ctx.world.nav, ground: ctx.world.ground }),
      on: false,
      leaving: false,
      keep: true,
      tint: FLEETS[0],
      number: 0,
      charge: 80,
      time: 0,
      said: new Set(),
      hintAt: 0,
      button: null,
      /** A card of the interface is open. */
      card: false,
      /** The eye on its way from where one stood: offset still to go. */
      from: { x: 0, z: 0, t: 0 },
      off: [],
      claims: null,
      sounds: false,
      roll: null,
      motor: null,
      heardV: -1,
      heardM: '',
      heardL: -1,
      squealed: false,
      nod: false,
      shown: { charge: 0, limit: 0 },
      hintOff() {
        if (s.button) s.button();
        s.button = null;
      },
    };
    s.ride = new ScooterRide({ player: ctx.player, clearance: (x, z, hx, hz, reach) => clearance(ctx, x, z, hx, hz, reach) });
    state = s;
    const ev = ctx.events;
    s.off.push(
      // flying off, a teleport, boarding a tram: the scooter stays where it was
      ev.on('player:mode', (e) => e.mode === 'fly' && getOff(s, false)),
      ev.on('player:attach', () => getOff(s, false)),
      ev.on('player:teleport', () => getOff(s, false)),
      ev.on('ui:card', (e) => (s.card = !!(e && e.open))),
    );
    ctx.world.scooter = {
      get riding() {
        return s.on;
      },
      ride: s.ride,
      rules: s.rules,
      board: (from) => board(s, from),
      leave: () => leave(s),
      ring: () => play(s, 'bike.bell', 1),
      stats: () => ({ riding: s.on, kmh: s.ride.v * 3.6, limit: s.shown.limit, zone: s.rules.name, charge: Math.round(s.charge), odo: s.ride.odo, why: s.ride.why, material: s.ride.material, number: s.number }),
    };
  },

  update(dt, ctx) {
    const s = state;
    if (!s) return;
    if (!s.sounds && ctx.audio && typeof ctx.audio.define === 'function' && typeof ctx.audio.has === 'function') {
      defineSounds(ctx.audio);
      s.sounds = true;
    }
    if (!s.claims && ctx.ui && typeof ctx.ui.claimInteract === 'function') {
      // getting off goes before every door one rides past, getting on after the doors
      s.claims = [ctx.ui.claimInteract(() => leave(s), () => s.on, true), ctx.ui.claimInteract(() => board(s))];
    }
    if (s.on) {
      const R = s.ride;
      s.time += dt;
      if (!ctx.settings.get('scooter.enabled')) getOff(s, true);
      else if (!inSeason(ctx.env.dayOfYear || 172)) {
        getOff(s, true);
        toast(s, 'Сезон проката закончился: самокаты увезли до мая', 4500);
      } else if (R.stopped || ctx.player.swimming) getOff(s, true);
      else if (R.wantsOff) {
        R.wantsOff = false;
        leave(s);
      }
      if (s.on) rideOn(s, dt);
    } else hints(s, dt);
    // the eye glides to its new place
    const from = s.from;
    if (from.t > 0) {
      from.t = Math.max(0, from.t - dt / STEP_ON);
      const k = from.t * from.t * (3 - 2 * from.t);
      ctx.camera.position.x += from.x * k;
      ctx.camera.position.z += from.z * k;
      ctx.camera.updateMatrixWorld();
    }
  },

  dispose() {
    const s = state;
    if (!s) return;
    s.keep = false;
    getOff(s, false);
    s.hintOff();
    for (const f of s.off) if (typeof f === 'function') f();
    if (s.claims) for (const f of s.claims) f();
    s.view.dispose();
    if (s.ctx.world.scooter) delete s.ctx.world.scooter;
    state = null;
  },
};

function rideOn(s, dt) {
  const { ctx } = s;
  const R = s.ride;
  const p = ctx.player;
  if (dt > 0 && s.rules.update(dt, p.position.x, p.position.z)) {
    ctx.events.emit('scooter:zone', { limit: s.rules.limit, name: s.rules.name });
    zoneMessage(s);
  }
  if (s.nod) {
    p.pitch += (LOOK_DOWN - p.pitch) * (1 - Math.exp(-5 * dt));
    if (s.time > 1) s.nod = false;
  }
  const zoned = ctx.settings.get('scooter.zones');
  const most = ctx.settings.get('scooter.speed');
  const limit = zoned && s.rules.name ? Math.min(most, s.rules.limit) : most;
  R.motor = limit > 0;
  R.limit = limit / 3.6;
  R.wet = ctx.env.wetness || 0;
  s.charge = Math.max(1, s.charge - ((Math.abs(R.v) * dt) / 1000 / RANGE_KM) * 100);
  s.shown.charge = Math.max(1, Math.round(s.charge));
  s.shown.limit = limit;
  if (R.rang) play(s, 'bike.bell', 1);
  s.view.update(R, s.shown);
  sound(s);
  // the eye leans with the scooter, a little, and shakes with it (the setting of the walker's bob)
  const k = clamp(ctx.settings.get('player.headBob') ?? 1, 0, 2);
  if (k > 0) {
    const cam = ctx.camera;
    const h = p.eyeHeight * Math.sin(R.lean) * 0.35 * k;
    cam.position.x += Math.cos(R.heading) * h;
    cam.position.z += Math.sin(R.heading) * h;
    cam.position.y += R.shake * 0.7 * k;
    cam.rotation.z = -R.lean * 0.4 * k;
    cam.updateMatrixWorld();
  }
}

export { STAND };
