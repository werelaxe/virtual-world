/**
 * The sound of the weather, through `ctx.audio` when an audio system is there (life.md §9.7: rain on asphalt,
 * a hollow drumming when the listener stands under a roof or a bridge, wind in gusts, thunder after the flash).
 *
 * The audio system is another module and may be absent or load later, so everything here is asked for at call
 * time and guarded. Three loops are requested by name: `rain`, `rain-roof`, `wind`; thunder is a one-shot
 * `thunder`. Whatever the audio system does not know it may ignore. The same numbers are public as
 * `ctx.world.weather.sound` for an audio system that would rather pull them.
 */

/** Set the loudness of a loop handle, whatever shape the audio system gave it. */
function setGain(handle, v) {
  if (!handle) return;
  if (typeof handle.setGain === 'function') handle.setGain(v);
  else if (typeof handle.setVolume === 'function') handle.setVolume(v);
  else if (handle.gain && typeof handle.gain.setTargetAtTime === 'function') handle.gain.setTargetAtTime(v, 0, 0.2);
  else if (handle.gain && 'value' in handle.gain) handle.gain.value = v;
  else if ('gain' in handle && typeof handle.gain === 'number') handle.gain = v;
  else if ('volume' in handle) handle.volume = v;
}

function stop(handle) {
  if (!handle) return;
  if (typeof handle.stop === 'function') handle.stop();
  else if (typeof handle === 'function') handle();
}

export class WeatherSound {
  /** @param {import('../../core/engine.js').Ctx} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.loops = { rain: null, roof: null, wind: null };
    this.levels = { rain: 0, roof: 0, wind: 0 };
    this.failed = false;
    this._roof = 0;
    this._listener = () => this.ctx.camera.position;
  }

  _loop(key, name, level) {
    const audio = this.ctx.audio;
    if (!audio || this.failed || typeof audio.loopOn !== 'function') return;
    let h = this.loops[key];
    if (!h && level > 0.01) {
      // the loop follows the listener: rain is everywhere
      h = audio.loopOn(name, this._listener, { gain: 0, volume: 0, follow: true });
      this.loops[key] = h || null;
    }
    if (h && Math.abs(level - this.levels[key]) > 0.01) {
      this.levels[key] = level;
      setGain(h, level);
    }
    if (h && level <= 0.001 && this.levels[key] <= 0.011) {
      stop(h);
      this.loops[key] = null;
      this.levels[key] = 0;
    }
  }

  /**
   * @param {number} dt seconds
   * @param {{rain: number, roof: number, wind: number, gust: number}} s 0..1 each
   */
  update(dt, s) {
    if (!this.ctx.audio || this.failed) return;
    try {
      // moving under a roof cross-fades over half a second
      this._roof += (s.roof - this._roof) * Math.min(1, dt * 4);
      const loud = Math.sqrt(Math.min(1, s.rain));
      this._loop('rain', 'rain', loud * (1 - 0.75 * this._roof));
      this._loop('roof', 'rain-roof', loud * this._roof);
      this._loop('wind', 'wind', Math.min(1, s.wind * (0.6 + 0.8 * s.gust)));
    } catch (err) {
      this.failed = true;
      console.warn('[weather] sound disabled:', err && err.message);
    }
  }

  /**
   * Thunder after a flash.
   * @param {number} delay seconds between the flash and the sound (distance / 340 m/s)
   * @param {number} strength 0..1
   */
  thunder(delay, strength) {
    const audio = this.ctx.audio;
    if (!audio || this.failed || typeof audio.playAt !== 'function') return;
    try {
      const p = this.ctx.camera.position;
      audio.playAt('thunder', { x: p.x, y: p.y + 300, z: p.z }, { delay, gain: strength, volume: strength });
    } catch (err) {
      this.failed = true;
    }
  }

  dispose() {
    for (const key of Object.keys(this.loops)) {
      try {
        stop(this.loops[key]);
      } catch (err) {
        /* ignore */
      }
      this.loops[key] = null;
    }
  }
}
