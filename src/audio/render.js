/**
 * Rendering of the buffer sounds of the library: pure numbers, no WebAudio, so it runs in a worker as well
 * (src/workers/tasks/audio.js). A long bed (a crowd, a garden full of birds) takes up to half a second.
 */
import { Rng } from './dsp.js';
import { seedFrom } from '../core/rng.js';

/**
 * @param {string} name @param {import('./engine.js').SoundDef} def @param {number} [variant]
 * @returns {{channels: Float32Array[], sr: number}}
 */
export function renderSound(name, def, variant = 0) {
  const sr = def.sr || 32000;
  const out = def.recipe(sr, new Rng(seedFrom('sound', name, variant)), def.opts || {});
  return { channels: Array.isArray(out) ? out : [out], sr };
}
