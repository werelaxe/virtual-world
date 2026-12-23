/**
 * The Thunder Stone, the pedestal of the Bronze Horseman, in clay (clay.js), after photographs from all sides.
 *
 * What makes it unlike any other rock: it is a wave. A narrow flat crest runs forward to a square nose with a clean flat
 * face, under which the stone is scooped out in one deep smooth hollow; behind the hind hooves the back runs down to
 * the ground. The flanks are large calm planes that meet in long sharp ridges, no rubble; at the foot they end in
 * upright flutes. On the Senate side a great smooth triangle leans under the letters, on the Admiralty side the plane
 * of the letters breaks off along one long diagonal over a hollow. The block in front and the slab behind are stones
 * of their own, set with thin joints.
 *
 * Frame: +z the nose, +x the Senate side (Latin inscription), y = 0 the pavement; metres.
 */
import { Clay, clamp, smooth, mix, noise3, ell } from './clay.js';

/** The top of the rock along its axis. */
const TOP = [[-9.2, -0.4], [-8.5, 0.35], [-7.4, 1.15], [-6.2, 1.95], [-5.2, 2.6], [-3.9, 3.35], [-2.8, 4.02], [-1.6, 4.6], [-0.5, 4.97], [0.4, 5.1], [1.6, 5.12], [3.0, 5.04], [4.8, 4.92]];
const along = (pts, z, k) => {
  if (z <= pts[0][0]) return pts[0][k];
  for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) return mix(pts[i - 1][k], pts[i][k], (z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts[pts.length - 1][k];
};
export const topAt = (z) => along(TOP, z, 1);
// the plane of the inscriptions on both flanks: |x| = FX - FS * y
const FX = 3.08, FS = 0.4;
/** Where the letters stand: middle along the axis, height of the middle line, and the lean of the plane. */
export const INSCR = { z: 1.2, y: 3.93, x: (y) => FX - FS * y, lean: Math.atan(FS) };

const max2 = (a, b, k) => {
  const h = k - Math.abs(a - b);
  return Math.max(a, b) + (h > 0 ? (h * h) / (4 * k) : 0);
};
/** Leaf-shaped hollows side by side, one per unit of `t`: each falls in behind a sharp ridge and comes out softly; 0..-1. */
const flute = (t) => {
  const f = t - Math.floor(t);
  return f < 0.3 ? -smooth(-0.12, 0.3, f) * 1.0 + 0.2 * (1 - f / 0.3) : -1 + smooth(0.3, 1, f) * 1.2;
};

/**
 * Hewn stone: a relief of flat triangles that meet in sharp edges, 0..1. (Smooth noise turns granite into dough.)
 * `u`, `v` in units of a facet.
 */
const hash = (i, j, s) => {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
function hewn(u, v, s) {
  const k = (u + v) * 0.366, i = Math.floor(u + k), j = Math.floor(v + k), a = u + k - i, b = v + k - j;
  const h0 = hash(i, j, s), h2 = hash(i + 1, j + 1, s);
  if (a > b) { const h1 = hash(i + 1, j, s); return h0 + (h1 - h0) * (a - b) + (h2 - h0) * b; }
  const h1 = hash(i, j + 1, s);
  return h0 + (h1 - h0) * (b - a) + (h2 - h0) * a;
}

/**
 * The flanks as facets: long ridges from the back to the nose, each a line of [z, y, |x|]; between two of them the stone
 * is flat. The first ridge is the edge of the crest, whose height is the top of the rock.
 */
const PL = (z, y) => [z, y, FX - FS * y];
const SENATE = [
  [[-9.2, 0, 0.5], [-7.4, 0, 0.8], [-5.2, 0, 0.92], [-2.8, 0, 1.0], [-0.5, 0, 1.08], [3.2, 0, 1.04], [4.8, 0, 0.84]],
  // the lower edge of the plane of the letters, running down to the back as a rounded shoulder
  [[-9.2, -0.4, 0.8], [-7.6, 0.72, 1.3], [-5.6, 1.62, 1.6], [-3.7, 2.55, 1.72], [-2.2, 3.12, 1.78], PL(-0.7, 3.3), PL(0.7, 3.28), PL(2.5, 3.16), PL(3.7, 3.42), [4.8, 3.72, 0.96]],
  // under it a ledge steps back behind the triangle
  [[-9.2, -0.6, 0.85], [-7.4, 0.45, 1.4], [-5.4, 1.2, 1.72], [-3.4, 1.98, 1.72], [-1.8, 2.6, 1.72], [-0.6, 2.7, 2.0], [0.8, 2.95, 2.04], [2.4, 3.02, 1.94], [3.3, 3.0, 1.6], [4.8, 3.0, 1.0]],
  // the ridge of the triangle and the shoulder behind it
  [[-9.2, -0.8, 0.9], [-7.2, 0.26, 1.62], [-5.2, 0.8, 2.12], [-3.2, 1.34, 2.2], [-1.5, 1.75, 2.2], [-0.35, 1.8, 2.76], [0.8, 1.74, 2.6], [2.2, 1.7, 2.36], [3.2, 1.6, 1.85], [4.8, 1.6, 1.4]],
  [[-9.2, -1, 0.9], [-8.6, 0, 1.0], [-6.8, 0, 2.05], [-4.8, 0, 2.6], [-2.6, 0, 2.78], [-1.5, 0, 2.85], [-0.45, 0, 3.24], [1.2, 0, 3.05], [2.4, 0, 2.7], [4.8, 0, 2.0]],
];
// the diagonal on the Admiralty side, where the plane of the letters ends
const BREAK = [[-9.2, -0.6], [-1.3, -0.4], [-0.8, 0.1], [0.7, 0.98], [2.2, 1.68], [3.0, 1.95], [4.8, 1.2]];
const ADMIRALTY = [
  [[-9.2, 0, 0.5], [-7.4, 0, 0.8], [-5.2, 0, 0.92], [-2.8, 0, 1.0], [-0.5, 0, 1.08], [3.2, 0, 1.04], [4.8, 0, 0.84]],
  // the back edge of that plane: a ridge from the crest down to the slab behind
  [[-9.2, -0.4, 0.8], [-7.6, 0.8, 1.35], [-5.6, 1.86, 1.62], [-4.6, 2.3, 1.72], PL(-3.0, 3.0), PL(-0.7, 3.6), PL(3.1, 3.6), [4.8, 3.72, 0.98]],
  [[-9.2, -0.8, 0.9], [-7.4, 0.4, 1.7], [-5.4, 1.1, 2.3], [-4.0, 1.3, 2.52], PL(-2.6, 1.6), PL(-0.8, 1.6), PL(3.1, 1.9), [4.8, 1.9, 1.5]],
  [[-9.2, -1, 0.9], [-8.6, 0, 1.0], [-6.8, 0, 2.3], [-4.6, 0, 2.95], PL(-2.6, 0), PL(3.1, 0), [4.8, 0, 2.2]],
];

function facets(rows, y, z, T) {
  let y0 = T, x0 = along(rows[0], z, 2);
  if (y >= y0) return x0 - 0.3 * (y - y0);
  for (let i = 1; i < rows.length; i++) {
    const y1 = Math.min(y0 - 0.02, along(rows[i], z, 1)), x1 = along(rows[i], z, 2);
    if (y >= y1) return mix(x1, x0, (y - y1) / (y0 - y1));
    y0 = y1;
    x0 = x1;
  }
  return x0;
}

/** The great upper stone: a height, two flanks, a nose. */
function body(x, y, z) {
  const s = x < 0 ? -1 : 1, ax = Math.abs(x);
  const T = topAt(z);
  // the crest is narrow and a little hollowed across, higher on the Senate side
  const top = (y - T - 0.05 * s * Math.min(1, ax) + 0.09 * Math.max(0, ax - 0.55)) * 0.93;
  const calm = smooth(-1.2, -0.4, z) * (1 - smooth(3.4, 3.7, z)) * smooth(1.4, 3.4, y);
  let w = facets(s > 0 ? SENATE : ADMIRALTY, y, z, T);
  if (s > 0) {
    // the crest lies on the plane of the letters as a thin slab
    w += 0.09 * smooth(-0.14, 0.12, y - (4.58 - 0.23 * (4.6 - z))) * smooth(2.5, 3.2, z);
    // slanting flutes under the shoulder
    const f = smooth(1.9, 0.3, y) * smooth(0.1, -0.6, z) * smooth(-9, -7.6, z);
    w += f * (0.24 + 0.3 * noise3(z * 0.9, 8, 1)) * (flute(-z * 0.95 + 1.1 * noise3(z * 0.8, y * 0.4, 5) + 0.42 * y) + 0.35);
    // a flake off the shoulder behind the tail
    const e = 3.6 + 0.62 * (z + 2.4) - y;
    w -= 0.2 * smooth(0, 0.34, e) * smooth(1.05, 0.4, e) * smooth(-5.2, -4.2, z) * (1 - smooth(-1.9, -1.1, z));
  } else {
    // under the diagonal the stone falls back into a hollow and comes forward again at the foot
    const d = along(BREAK, z, 1) + 0.1 * (noise3(z * 1.3, 7, 2) - 0.5) - y, on = smooth(-1.1, -0.5, z);
    if (d > 0) {
      w -= on * (0.62 * smooth(-0.02, 0.44, d) - 0.24 * smooth(0.6, 1.9, d)) * smooth(0, 0.8, along(BREAK, z, 1));
      w += on * smooth(0.2, 0.9, d) * 0.26 * (flute(z * 0.8 + 0.9 * noise3(z * 0.8, 1, 6) + 0.3 * y) + 0.4);
    }
    // the recess under the lip of the nose, with an upright edge behind it
    const lip = 3.22 + 0.3 * (z - 3.0) - y;
    w -= 0.42 * smooth(2.98, 3.14, z) * smooth(0, 0.2, lip) * (1 - 0.8 * smooth(0.5, 1.6, lip));
    // the slab behind: a rounded back of its own
    w += 0.2 * smooth(1.6, 0.4, y) * smooth(-3.0, -3.5, z) * smooth(-8.8, -7.5, z) - 0.1 * smooth(0.5, 0.05, y) * smooth(-3, -4, z);
  }
  // hewn planes over the ridges: shallow, none under the letters
  w += (0.34 * (hewn(z * 0.42 + y * 0.2, y * 0.62, 2 + s) - 0.5) + 0.13 * (hewn(z * 1.05 - y * 0.35 + 5, y * 1.2, 7 + s) - 0.5)) * (1 - calm);
  const flank = (ax - Math.max(0.25, w)) * 0.84;
  // the nose: a flat face that leans in below, its edges cut sharp, one corner of the crest struck off
  const nose = (z - (4.6 - 0.11 * (5 - y) - 0.1 * x)) * 0.97;
  const chip = ((z - 4.38) * 0.55 + (y - 4.78) * 0.7 - x * 0.45 - 0.36) * 0.98;
  const tail = -9.1 - z;
  return max2(max2(max2(top, flank, 0.07), max2(nose, chip, 0.03), 0.04), Math.max(tail, -0.35 - y), 0.05);
}

// where the block in front meets the great stone, [y, z]: on the Senate side, on the Admiralty side
const JOINT = [
  [[0, 1.3], [0.55, 1.45], [1.0, 1.75], [1.35, 2.2], [1.6, 2.75], [2.1, 3.1], [2.4, 3.5]],
  [[0, 3.05], [1.1, 3.1], [1.7, 3.35], [2.4, 3.7]],
];

/** The block in front: a low spreading foot under the hollow. */
function foot(x, y, z) {
  const ax = Math.abs(x);
  const T = 2.42 - 0.3 * Math.max(0, z - 3.6) - 0.62 * Math.max(0, z - 4.4) - 0.1 * ax + 0.26 * (hewn(x * 0.7 + 3, z * 0.8, 4) - 0.5);
  const top = (y - T) * 0.78;
  const low = smooth(1.9, 0.2, y);
  const a = Math.atan2(x, Math.max(0.1, z - 1.6));
  let cut = low * (0.22 + 0.34 * noise3(x * 0.6, 6, z * 0.6)) * (flute(a * 2.6 + 0.9 * noise3(x * 0.6, y * 0.4, z * 0.6) - 0.22 * y) + 0.3);
  cut += 0.24 * (hewn(a * 1.9 + 2, y * 0.7, 11) - 0.5);
  const side = (ax - (1.66 + 0.6 * (2.5 - y) + cut)) * 0.84;
  const front = (Math.hypot(x * 0.66, z - 1.6) - (3.35 + 0.5 * (2.5 - y) + cut)) * 0.84;
  // its joint with the great stone: a winding line, far back on the Senate side
  const back = mix(along(JOINT[1], y, 1), along(JOINT[0], y, 1), smooth(-1.3, 1.3, x)) - z;
  return max2(max2(max2(top, side, 0.06), front, 0.12), Math.max(back, -0.35 - y), 0.03);
}

/** The stone as clay; `C.at` tells where its surface is. */
export function thunderStone() {
  const C = new Clay();
  C.add({ f: body, b: [-4.6, -0.4, -9.2, 4.6, 5.4, 4.95] }, 0);
  // the hollow of the wave under the nose
  C.cut(ell([0.1, 2.5, 5.28], [3.6, 1.36, 1.86]), 0.06);
  // which on the Senate side bites into the flank up to a sharp upright edge
  C.cut(ell([2.45, 2.62, 4.0], [1.15, 0.92, 1.25]), 0.03);
  // the block in front, a joint round it
  C.add({ f: foot, b: [-3.6, -0.4, 0.8, 3.6, 2.9, 7.2] }, 0.015);
  return C;
}

/** The thin joints and cracks, lines on the surface: [side, half width, [[z, y], ...]]. */
export const CRACKS = [
  [1, 0.014, [[4.45, 4.52], [3.9, 4.36], [3.4, 4.28], [2.95, 4.2], [2.55, 4.15]]],
  [1, 0.02, JOINT[0].map(([y, z]) => [z, y])],
  [-1, 0.02, JOINT[1].map(([y, z]) => [z, y])],
  [-1, 0.012, [[-1.9, 3.72], [-2.1, 3.5], [-2.5, 3.32], [-2.95, 3.24], [-3.3, 3.2]]],
  [-1, 0.018, [[-5.3, 2.2], [-4.7, 1.96], [-4.2, 1.9], [-3.7, 1.62], [-3.25, 1.3], [-3.0, 1.1], [-3.12, 0.7], [-3.2, 0.3], [-3.1, 0]]],
];
void clamp;
