/** The reliefs on the pedestal of the Alexander Column: `make(name, cell)` works one of them on a board. */
import { Board } from './lib/board.js';

/** The size of a panel (landmarks.md §3.2), metres. */
export const PANEL = { w: 5.24, h: 3.1 };

export async function make(name, cell = 0.005) {
  const mod = await import(`./panels/${name}.js`), B = new Board({ ...(mod.size || PANEL), cell });
  mod.default(B);
  B.smooth(1);
  B.cut = !!mod.cut;
  return B;
}
