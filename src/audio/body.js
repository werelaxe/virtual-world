/**
 * The listener's own body (life.md §11.1 "the listener: own footsteps, own wind when flying"), from the events of
 * the player controller (src/player/controller.js):
 *
 * - `player:step` `{ surface?, speed?, run?, swim? }` -> a footstep on that surface (a ground material of
 *   `ctx.world.ground.materialAt` or a Way surface; looked up under the feet when missing), louder and brighter
 *   when running, on snow or wet asphalt as the weather says; a swimming stroke is a soft splash;
 * - `player:jump` -> the scuff of the take-off;
 * - `player:land` `{ speed (vertical, m/s; 0 for a touch-down from flight)?, surface? }` -> a body thump plus a
 *   step on the surface;
 * - `player:splash` `{ speed?, kick? }` -> falling into the water (a kick: a small one);
 * - flying: the rush of air rising with speed.
 *
 * Without the `player` system (or before it sends its first event of a kind), steps, landings and splashes are
 * derived here from `ctx.player` (walk mode, on the ground, one step per stride); the first real event of a kind
 * switches its stand-in off for good, so the two never play together.
 */
import { stepName } from './library.js';

const PRESENCE = 2; // own steps sit 6 dB above what a microphone at the ear would get: they carry the walk

function num(v, fallback) {
  const n = Number(v);
  return v !== null && v !== undefined && Number.isFinite(n) ? n : fallback;
}

export class Body {
  /**
   * @param {Object} o
   * @param {import('./engine.js').AudioEngine} o.engine
   * @param {import('../core/engine.js').Ctx} o.ctx
   */
  constructor(o) {
    this.engine = o.engine;
    this.ctx = o.ctx;
    this.events = { step: false, land: false, splash: false };
    this._dist = 0;
    this._air = false;
    this._vy = 0;
    this._wet = false;
    this._n = 0;
    this.flight = null;
    this.lastStep = null;
    const ev = this.ctx.events;
    this._offs = [];
    if (ev) {
      this._offs.push(
        ev.on('player:step', (p) => {
          this.events.step = true;
          this.step(p || {});
        }),
        ev.on('player:jump', () => {
          this.step({ speed: 1.2, scuff: true });
        }),
        ev.on('player:land', (p) => {
          this.events.land = true;
          this.land(p || {});
        }),
        ev.on('player:splash', (p) => {
          this.events.splash = true;
          this.splash(p || {});
        }),
        ev.on('player:teleport', () => {
          this._dist = 0;
          this._air = false;
          this._wet = false;
        }),
      );
    }
  }

  /** Material under the player's feet. */
  _surface() {
    const g = this.ctx.world && this.ctx.world.ground;
    const p = this.ctx.player && this.ctx.player.position;
    if (!g || !p || typeof g.materialAt !== 'function') return 'asphalt';
    try {
      return g.materialAt(p.x, p.z, p.y + 0.55) || 'asphalt';
    } catch {
      return 'asphalt';
    }
  }

  _weather() {
    const env = this.ctx.env;
    return { wet: (env.wetness || 0) > 0.35 || (env.rain || 0) > 0.2, snow: (env.snow || 0) > 0.3 };
  }

  /**
   * Play one footstep.
   * @param {{surface?: string, speed?: number}} p
   */
  step(p) {
    const surface = p.swim ? 'water' : p.surface || this._surface();
    const name = stepName(surface, this._weather());
    const speed = Math.max(0, num(p.speed, 1.4));
    const run = p.run ? Math.max(0.5, Math.min(1, (speed - 2) / 3)) : Math.min(1, Math.max(0, (speed - 2) / 3));
    this._n++;
    const jitter = ((this._n * 0.618034) % 1) - 0.5;
    this.lastStep = name;
    let g = PRESENCE * (0.55 + 0.25 * Math.min(1, speed / 2) + 0.3 * run);
    if (p.swim) g *= 0.6; // a stroke: the hands slip in, the water gurgles
    if (p.scuff) g *= 0.45;
    return this.engine.play(name, { gain: g, rate: 1 + 0.06 * jitter + 0.04 * run - (p.swim ? 0.12 : 0) });
  }

  /** @param {{speed?: number, impact?: number, vy?: number, surface?: string}} p */
  land(p) {
    const v = Math.abs(num(p.impact ?? p.speed ?? p.vy, 4));
    // a touch-down from flight (speed 0) is only a step; a jump or a fall adds the thump of the body
    if (v > 1) this.engine.play('player.land', { gain: PRESENCE * Math.min(1.5, 0.15 + v / 8) });
    this.step({ surface: p.surface, speed: 1.5 + v });
  }

  /** @param {{speed?: number}} p */
  splash(p) {
    const v = Math.abs(num(p.speed, 4));
    if (p.kick) this.step({ swim: true, speed: 2 });
    else this.engine.play('player.splash', { gain: Math.min(1.5, 0.4 + v / 8), rate: v < 3 ? 1.15 : 1 });
  }

  /** @param {number} dt */
  update(dt) {
    const pl = this.ctx.player;
    if (!pl) return;
    const v = pl.velocity;
    const flying = pl.mode === 'fly';
    // ---- the rush of air in flight (and in a long fall)
    const speed3 = v ? Math.hypot(v.x, v.y, v.z) : 0;
    const rush = flying ? Math.pow(Math.min(1, Math.max(0, speed3 - 2) / 60), 0.8) : v && v.y < -8 ? Math.min(1, (-v.y - 8) / 30) : 0;
    if (!this.flight && rush > 0.01) this.flight = this.engine.loopOn('flight.rush', null, { gain: 0 });
    if (this.flight) {
      this.flight.setGain(rush * 1.6);
      this.flight.set('speed', speed3);
    }
    if (flying) {
      this._dist = 0;
      this._air = false;
      return;
    }
    // ---- stand-ins while no controller sends its events
    const sys = this.ctx.engine && this.ctx.engine.systems;
    if (sys && typeof sys.isReady === 'function' && sys.isReady('player')) return;
    const grounded = pl.grounded !== false;
    if (!this.events.land) {
      if (!grounded) this._vy = Math.min(this._vy, v ? v.y : 0);
      if (grounded && this._air && this._vy < -3) this.land({ impact: -this._vy });
      if (grounded) this._vy = 0;
    }
    this._air = !grounded;
    if (!this.events.splash) {
      const g = this.ctx.world && this.ctx.world.ground;
      const p = pl.position;
      let inWater = false;
      if (g && typeof g.surfaceAt === 'function') {
        try {
          const s = g.surfaceAt(p.x, p.z, p.y + 0.55);
          inWater = s.type === 'water' && p.y < this.ctx.city.waterLevel + 0.3;
        } catch {
          inWater = false;
        }
      }
      if (inWater && !this._wet) this.splash({ speed: v ? Math.abs(v.y) : 4 });
      this._wet = inWater;
    }
    if (!this.events.step && grounded) {
      const s = pl.speed !== undefined ? pl.speed : v ? Math.hypot(v.x, v.z) : 0;
      if (s > 0.4) {
        const stride = s <= 1.6 ? 0.72 : 0.72 + (s - 1.6) * 0.28;
        this._dist += s * dt;
        if (this._dist >= stride) {
          this._dist -= stride;
          this.step({ speed: s });
        }
      } else this._dist = Math.min(this._dist, 0.5);
    }
  }

  dispose() {
    for (const off of this._offs) off();
    if (this.flight) this.flight.stop(0.1);
  }
}
