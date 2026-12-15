/**
 * The listener's own body (life.md §11.1 "the listener: own footsteps, own wind when flying"):
 *
 * - `player:step` `{ surface?, speed? }` -> a footstep on that surface (a ground material of
 *   `ctx.world.ground.materialAt` or a Way surface; looked up under the feet when missing), louder and brighter
 *   when running, on snow or wet asphalt as the weather says;
 * - `player:land` `{ speed?|impact?|vy?, surface? }` -> a body thump plus a step on the surface;
 * - `player:splash` `{ speed? }` -> falling into the water;
 * - flying: the rush of air rising with speed.
 *
 * Until the controller emits `player:step`, steps are derived here from `ctx.player` (walk mode, on the ground,
 * one step per stride); the first real `player:step` event switches this stand-in off for good, so the two never
 * play together. Landing and splashing are derived the same way until their events arrive.
 */
import { stepName } from './library.js';

const PRESENCE = 2; // own steps sit 6 dB above what a microphone at the ear would get: they carry the walk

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
    const surface = p.surface || this._surface();
    const name = stepName(surface, this._weather());
    const speed = Math.max(0, Number(p.speed) || 1.4);
    const run = Math.min(1, Math.max(0, (speed - 2) / 3));
    this._n++;
    const jitter = ((this._n * 0.618034) % 1) - 0.5;
    this.lastStep = name;
    return this.engine.play(name, { gain: PRESENCE * (0.55 + 0.25 * Math.min(1, speed / 2) + 0.3 * run), rate: 1 + 0.06 * jitter + 0.04 * run });
  }

  /** @param {{speed?: number, impact?: number, vy?: number, surface?: string}} p */
  land(p) {
    const v = Math.abs(Number(p.impact ?? p.speed ?? p.vy) || 4);
    const g = Math.min(1.5, 0.3 + v / 8);
    this.engine.play('player.land', { gain: PRESENCE * g });
    this.step({ surface: p.surface, speed: 3 + v });
  }

  /** @param {{speed?: number}} p */
  splash(p) {
    const v = Math.abs(Number(p.speed) || 4);
    this.engine.play('player.splash', { gain: Math.min(1.5, 0.5 + v / 8) });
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
    // ---- stand-ins until the controller sends its events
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
