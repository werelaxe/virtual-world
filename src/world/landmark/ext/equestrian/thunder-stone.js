/**
 * The Thunder Stone, the pedestal of the Bronze Horseman, in clay (clay.js), after photographs from all sides.
 *
 * What makes it unlike any other rock: it is a wave. A flat crest runs forward to a square nose with a clean flat
 * face, under which the stone is scooped out in one deep smooth hollow; behind the hind hooves the back runs down to
 * the ground. The flanks are large calm planes with sharp ridges between them, no rubble; towards the foot they
 * spread and end in upright flutes. A lower block with its own curved joint is set in front under the hollow, and a
 * slab breaks off along a long diagonal on the Admiralty side.
 *
 * Frame: +z the nose, +x the Senate side (Latin inscription), y = 0 the pavement; metres.
 */
import { Clay, clamp, smooth, mix, noise3, ell } from './clay.js';

/** The top of the rock along its axis. */
const TOP = [[-9.2, -0.4], [-8.5, 0.35], [-7.4, 1.15], [-6.2, 1.95], [-5.2, 2.6], [-3.9, 3.35], [-2.8, 4.02], [-1.6, 4.6], [-0.5, 4.97], [0.4, 5.1], [1.6, 5.12], [3.0, 5.04], [4.5, 4.92]];
export function topAt(z) {
  if (z <= TOP[0][0]) return TOP[0][1];
  for (let i = 1; i < TOP.length; i++) if (z <= TOP[i][0]) return mix(TOP[i - 1][1], TOP[i][1], (z - TOP[i - 1][0]) / (TOP[i][0] - TOP[i - 1][0]));
  return TOP[TOP.length - 1][1];
}
// the plane of the inscriptions on both flanks: |x| = FX - FS * y
const FX = 3.12, FS = 0.4;
/** Where the letters stand: middle along the axis, height of the middle line, and the lean of the plane. */
export const INSCR = { z: 1.05, y: 3.98, x: (y) => FX - FS * y, lean: Math.atan(FS) };

const max2 = (a, b, k) => {
  const h = k - Math.abs(a - b);
  return Math.max(a, b) + (h > 0 ? (h * h) / (4 * k) : 0);
};
const ridge = (t) => 1 - Math.abs(Math.sin(t)); // hollows with sharp ridges between them

/** The great upper stone: a height, two flanks, a nose. */
function body(x, y, z) {
  const s = x < 0 ? -1 : 1, ax = Math.abs(x);
  const T = topAt(z);
  // the crest is narrow and a little hollowed across, higher on the Senate side
  const top = (y - T - 0.05 * s * Math.min(1, ax) + 0.09 * Math.max(0, ax - 0.55)) * 0.93;
  // the flanks: the plane of the letters above, spreading below
  const calm = smooth(-1.3, -0.5, z) * (1 - smooth(2.6, 3.1, z)) * smooth(2.5, 3.35, y);
  let w = FX - FS * y;
  const back = smooth(-1.0, -7.5, z);
  // behind, the plane follows the falling back: the ridge line comes down with it
  w = mix(w, 0.95 + 0.62 * Math.max(0, T - y) + 0.25 * noise3(z * 0.5, 3, s), back * 0.95 + 0.0);
  const low = smooth(2.9, 0.2, y);
  if (s > 0) {
    // the Senate side: under the letters a hollow, then a rounded shoulder running down to the back, flutes at the foot
    const line = 3.0 - 0.36 * (1.6 - z);
    w += 0.34 * smooth(line + 0.15, line - 0.25, y) * smooth(-7, -5, z) - 0.16 * Math.exp(-(((y - line - 0.4) / 0.5) ** 2)) * (1 - calm);
    w += low * 0.24 * ridge(z * 1.35 + 1.1 * noise3(z * 0.7, y * 0.6, 1) + 0.45 * y) + low * low * 0.2;
    w += 0.26 * smooth(1.7, 0.1, y) * smooth(1.0, -0.6, z) * ridge(z * 3.3 + 1.6 * noise3(z * 0.9, y * 0.8, 5) - 0.9 * y);
  } else {
    // the Admiralty side: a slab broken off along a diagonal
    const line = 0.75 + 0.42 * (z + 4.2) + 0.25 * noise3(z * 0.9, 7, 2);
    w -= 0.5 * smooth(line + 0.17, line - 0.17, y) * smooth(-3.9, -3.2, z) * (1 - smooth(2.3, 2.7, z));
    w += 0.22 * smooth(2.2, 0.6, y) * smooth(-3.2, -4.4, z);
    w += low * 0.18 * ridge(z * 1.1 + 1.4 * noise3(z * 0.6, y * 0.5, 9)) + low * low * 0.26;
    w += 0.18 * smooth(1.5, 0.1, y) * ridge(z * 2.7 + 1.8 * noise3(z * 0.8, y * 0.7, 6) + 0.7 * y);
  }
  // slabs flaked off: planes that meet in slanting ridges
  const slab = Math.abs(((z * 0.31 + y * 0.42 + 0.5 * noise3(z * 0.4, y * 0.4, 12)) % 1) + 1) % 1;
  w += 0.2 * (Math.abs(slab - 0.5) - 0.25) * (1 - calm);
  const rough = (noise3(x * 0.55 + 4, y * 0.6, z * 0.5) - 0.5) * 0.42 + (noise3(x * 1.7, y * 1.6 + 9, z * 1.5) - 0.5) * 0.13;
  w += rough * (1 - calm);
  const flank = (ax - Math.max(0.25, w)) * 0.86;
  // the nose: a flat face, narrower than the stone behind it and turned a little to the Senate side
  const nose = z - (4.28 + 0.1 * (4.6 - y) - 0.16 * x);
  const cheek = (ax - (1.22 + 0.34 * (4.3 - z) + 0.1 * (5 - y))) * 0.93;
  const tail = -9.1 - z;
  return max2(max2(max2(top, flank, 0.16), max2(nose, cheek, 0.05), 0.07), Math.max(tail, -0.35 - y), 0.05);
}

/** The block in front: a low spreading foot under the hollow. */
function foot(x, y, z) {
  const ax = Math.abs(x);
  const T = 2.72 - 0.62 * Math.max(0, z - 3.0) - 0.5 * Math.max(0, z - 4.5) - 0.12 * ax;
  const top = (y - T) * 0.82;
  const low = smooth(2.2, 0.1, y);
  const a = Math.atan2(x, Math.max(0.1, z - 1.6));
  const w = 1.72 + 0.68 * (1 - y / 2.7) + low * 0.26 * ridge(a * 4.6 + 1.1 * noise3(x * 0.7, y * 0.7, z * 0.7)) + (noise3(x * 0.8, y * 0.9 + 4, z * 0.8 + 2) - 0.5) * 0.34;
  const side = (ax - w - 0.25) * 0.88;
  const front = (Math.hypot(x * 0.62, z - 1.6) - (3.05 + 0.55 * (1 - y / 2.7) + low * 0.3 * ridge(a * 4.6 + 1.3) + (noise3(x, y, z + 8) - 0.5) * 0.26)) * 0.86;
  // its joint with the great stone: a curved line on the flanks
  const back = 1.35 + 0.5 * Math.sin(y * 1.5 + 0.4) + 0.16 * (x > 0 ? 1 : -1) - z;
  return max2(max2(max2(top, side, 0.2), front, 0.2), Math.max(back, -0.35 - y), 0.03);
}

/** The stone as clay; `C.at` tells where its surface is. */
export function thunderStone() {
  const C = new Clay();
  C.add({ f: body, b: [-4.6, -0.4, -9.2, 4.6, 5.4, 4.95] }, 0);
  // the hollow of the wave under the nose
  C.cut(ell([0.1, 2.52, 5.35], [3.6, 1.32, 2.12]), 0.14);
  C.cut(ell([2.5, 3.0, 3.95], [1.0, 0.75, 1.5]), 0.12);
  C.cut(ell([-2.6, 2.9, 3.6], [0.95, 0.7, 1.5]), 0.12);
  // the block in front, a joint round it
  C.add({ f: foot, b: [-3.4, -0.4, 0.4, 3.4, 2.9, 6.4] }, 0.02);
  // large scoops where slabs were split off
  C.cut(ell([2.9, 2.55, -3.6], [0.9, 0.62, 1.5]), 0.1);
  C.cut(ell([-2.9, 3.4, -3.1], [1.05, 0.6, 1.7]), 0.12);
  C.cut(ell([2.7, 1.35, -7.2], [0.8, 0.5, 1.3]), 0.1);
  return C;
}
