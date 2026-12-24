/** Worker task of the sound engine (src/audio/engine.js): a buffer sound of the library rendered off the main thread. */
import { LIBRARY } from '../../audio/library.js';
import { renderSound } from '../../audio/render.js';

/** @param {{name: string, variant?: number}} args @returns {{channels: Float32Array[], sr: number}} */
export function render({ name, variant = 0 }) {
  const def = LIBRARY[name];
  if (!def || !def.recipe) throw new Error(`no buffer sound "${name}"`);
  const d = renderSound(name, def, variant);
  // a recipe may return a view into a larger work buffer: only the sound itself is sent
  return { sr: d.sr, channels: d.channels.map((c) => (c.byteLength === c.buffer.byteLength ? c : c.slice())) };
}
