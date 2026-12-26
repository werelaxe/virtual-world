/**
 * The sound of fireworks (docs/style/life.md 11.3): each shell is heard when its sound has come over the water, two
 * seconds after the light at 700 m; the thud of the mortar comes before it, the crackle of a golden shell after. In
 * a street or a yard the crack is lost and the thump stays. The recipes with their echoes off the quays are in
 * src/audio/recipes/festive.js.
 */
import { KIND, KINDS, SPLIT } from './show.js';

/** Bursts that may sound within a tenth of a second: more are one noise anyway. */
const CROWD = 3;

export class FireworksSound {
  /** @param {Object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this._window = 0;
    this._in = 0;
    /** What was played, for the statistics and the tests. */
    this.played = { lift: 0, burst: 0, crackle: 0, gun: 0 };
  }

  get _engine() {
    const A = this.ctx.audio;
    return A && typeof A.playAt === 'function' ? A : null;
  }

  /** Whether the listener has houses between himself and the river. */
  get _closed() {
    const A = this.ctx.audio;
    const a = A && A.ambience;
    return !!a && a.space !== 'open' && a.space !== 'square' && !(a.place && a.place.neva && a.place.water < 60);
  }

  lift(pos, gain) {
    const A = this._engine;
    if (!A || this._closed) return;
    A.playAt('salute.lift', pos, { travel: true, gain });
    this.played.lift++;
  }

  /** @param {import('./show.js').Shell} s @param {{x: number, y: number, z: number}} pos @param {number} now seconds */
  burst(s, pos, now) {
    const A = this._engine;
    if (!A || s.kind === KIND.MINE) return;
    if (now - this._window > 0.1) {
      this._window = now;
      this._in = 0;
    }
    if (this._in++ >= CROWD) return;
    const closed = this._closed;
    // a bigger shell is louder and lower
    const size = s.R / 80;
    const o = { travel: true, gain: (0.75 + 0.35 * KINDS[s.kind].light) * size, rate: 1.12 - 0.12 * size + 0.08 * (s.seed - 0.5) };
    A.playAt(closed ? 'salute.burst.street' : 'salute.burst', pos, o);
    this.played.burst++;
    if (closed) return;
    const late = s.kind === KIND.BROCADE ? s.life * 0.62 : s.kind === KIND.CROSSETTE ? SPLIT : 0;
    if (late) {
      A.playAt('salute.crackle', pos, { travel: true, delay: late, gain: s.kind === KIND.BROCADE ? 1 : 0.6 });
      this.played.crackle++;
    }
  }

  gun(pos) {
    const A = this._engine;
    if (!A) return;
    A.playAt(this._closed ? 'cannon.street' : 'cannon', pos, { travel: true, gain: 0.8 });
    this.played.gun++;
  }
}
