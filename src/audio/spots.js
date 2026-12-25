/**
 * Sounds that belong to things standing in the city: the ticking of a signalised crossing while people may walk, the
 * children on a playground, the breath of a metro entrance, a rope beating against a flagpole in the wind.
 *
 * The things come from the tile summaries of place.js (`spots`). Every kind keeps loops on its nearest places only;
 * when, how loud and whether at all is decided here from the clock, the weather and the lights.
 */
import { WALK } from '../sim/nav/const.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * kind -> sound, how many at once, metres within which it is looked for, height of the source, and its gain now
 * (0: silent). `c` = { env, act, day, sunUp, nav }.
 */
export const KINDS = {
  crossing: {
    sound: 'crossing.signal',
    most: 2,
    range: 45,
    y: 2.4,
    gain(s, c) {
      const sig = c.nav && c.nav.signals;
      if (!sig || typeof sig.crossingAt !== 'function') return 0;
      if (s.key === undefined) s.key = sig.crossingAt(s.x, s.z, s.d);
      if (!(s.key >= 0)) return 0;
      const st = sig.pedestrian(s.key);
      // the signals of the city are quiet at night
      return st === WALK.GO || st === WALK.FLASH ? (c.env.time >= 7 && c.env.time < 23 ? 1 : 0.35) : 0;
    },
  },
  playground: {
    sound: 'playground',
    most: 1,
    range: 130,
    y: 1.2,
    gain(s, c) {
      const t = c.env.time;
      if (!c.sunUp || t < 9.5 || t > 21 || (c.env.rain || 0) > 0.15) return 0;
      const cold = c.day < 100 || c.day > 290 ? 0.5 : 1;
      return cold * clamp01(1.3 * c.act.people);
    },
  },
  subway: {
    sound: 'metro.hall',
    most: 1,
    range: 45,
    y: 2,
    // the stations are open from about half past five to midnight
    gain: (s, c) => (c.env.time > 5.6 || c.env.time < 0.4 ? 0.35 + 0.65 * clamp01(c.act.people) : 0),
  },
  flagpole: {
    sound: 'boat.halyards',
    most: 1,
    range: 70,
    y: 5,
    gain: (s, c) => clamp01(((c.env.windSpeed || 0) - 5) / 7),
  },
};

export class Spots {
  /** @param {import('./engine.js').AudioEngine} engine */
  constructor(engine) {
    this.engine = engine;
    /** The loops that exist now: `{ kind, s, h }`. */
    this.on = [];
  }

  /**
   * Choose the nearest places and set their gains; call it a few times a second.
   * @param {Map<string, import('./place.js').Acoustic>} tiles @param {{x: number, z: number}} ear
   * @param {Object} c see KINDS @param {number} fg 0..1 how much of the ground is still heard from up here
   */
  update(tiles, ear, c, fg) {
    const E = this.engine;
    for (const [kind, K] of Object.entries(KINDS)) {
      if (!E.has(K.sound)) continue;
      const near = [];
      if (fg > 0.05) {
        for (const a of tiles.values()) {
          for (const s of a.spots || []) {
            if (s.k !== kind) continue;
            const d = Math.hypot(s.x - ear.x, s.z - ear.z);
            if (d < K.range) near.push([d, s]);
          }
        }
        near.sort((a, b) => a[0] - b[0]);
      }
      const want = near.slice(0, K.most).map((n) => n[1]);
      for (let i = this.on.length - 1; i >= 0; i--) {
        const o = this.on[i];
        if (o.kind !== kind || want.some((s) => s.x === o.s.x && s.z === o.s.z)) continue;
        o.h.stop(0.6);
        this.on.splice(i, 1);
      }
      for (const s of want) {
        const g = K.gain(s, c) * fg;
        let o = this.on.find((q) => q.kind === kind && q.s.x === s.x && q.s.z === s.z);
        if (!o && g > 0.01) this.on.push((o = { kind, s, h: E.loopOn(K.sound, { x: s.x, y: (s.y || 0) + K.y, z: s.z }, { gain: 0 }) }));
        if (o) o.h.setGain(g);
      }
    }
  }

  dispose() {
    for (const o of this.on) o.h.stop(0.1);
    this.on.length = 0;
  }
}
