/**
 * How far around the camera boats leave a wake. DOM-free: the wake texture (wakes.js) and the boats
 * (src/sim/boats/sim.js) both ask here, so nobody drops puffs where they are not painted.
 */

/** Side of the square the wake texture covers, metres, by the height of the eye over the water. */
const SPAN = [[0, 384], [14, 640], [26, 1080], [45, 1800]];

/** Texels along the side of the texture on the bank, and from the air. */
export const WAKE_TEXELS = [512, 1024];

/**
 * On the bank the wakes near the player are drawn sharp; from the air the white trails of the boats are what one
 * sees of them first, out to the far bank and the next bridge (life.md 13: from the air boats 1 500 m, "with wakes").
 * @param {number} h height of the eye over the water, metres
 * @param {number} [was] the level now in use: it is left only when the eye is well below its height
 * @returns {number} index of the level
 */
export function wakeLevel(h, was = 0) {
  let k = 0;
  while (k + 1 < SPAN.length && h > SPAN[k + 1][0] * (k + 1 <= was ? 0.85 : 1)) k++;
  return k;
}

/** @param {number} level of wakeLevel @returns {number} side of the covered square, metres */
export const wakeExtent = (level) => SPAN[level][1];
