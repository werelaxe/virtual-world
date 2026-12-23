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
import { smooth, mix, noise3, ell } from '../lib/clay.js';
import { along, topAt, facets, SENATE, ADMIRALTY } from '../../../src/world/landmark/ext/equestrian/rock.js';

export const cast = { cell: 0.026, safety: 4 };

const max2 = (a, b, k) => {
  const h = k - Math.abs(a - b);
  return Math.max(a, b) + (h > 0 ? (h * h) / (4 * k) : 0);
};
/** Leaf-shaped hollows side by side, one per unit of `t`: each falls in behind a sharp ridge and comes out softly; 0..-1. */
const flute = (t) => {
  const f = t - Math.floor(t), d = Math.min(f / 0.36, (1 - f) / 0.64), e = Math.sqrt(d * d + 0.0025) - 0.05;
  return Math.pow(Math.max(0, 1 - e / 0.95), 1.5) - 1;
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

// the diagonal on the Admiralty side, where the plane of the letters ends
const BREAK = [[-9.2, -0.6], [-1.3, -0.4], [-0.8, 0.1], [0.7, 0.98], [2.2, 1.68], [3.0, 1.95], [4.8, 1.2]];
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
    // under the shoulder long slabs lean over one another, each edge running aslant down to the back
    const f = smooth(2.7, 0.7, y) * smooth(0.5, -0.9, z) * smooth(-9, -7.4, z), q = z - 0.95 * y;
    w += f * (0.2 + 0.34 * noise3(q * 0.7, y * 0.3 + 8, 1)) * (flute(-q * 0.66 + 1.3 * noise3(q * 0.5, y * 0.5, 5)) + 0.32);
    w += f * 0.1 * (flute(-q * 1.7 + 0.9 * noise3(q, y * 0.8, 15) + 0.35 * y) + 0.4) * smooth(0.35, 0.7, noise3(q * 0.6 + 3, y * 0.7, 4));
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

/** The thin joints and cracks, lines on the surface: [side, half width, depth, [[z, y], ...]]. */
const CRACKS = [
  [1, 0.02, 0.05, [[4.45, 4.52], [3.9, 4.36], [3.4, 4.28], [2.95, 4.2], [2.55, 4.15]]],
  [1, 0.03, 0.09, JOINT[0].map(([y, z]) => [z, y])],
  [-1, 0.03, 0.09, JOINT[1].map(([y, z]) => [z, y])],
  [-1, 0.018, 0.045, [[-1.9, 3.72], [-2.1, 3.5], [-2.5, 3.32], [-2.95, 3.24], [-3.3, 3.2]]],
  [-1, 0.026, 0.07, [[-5.3, 2.2], [-4.7, 1.96], [-4.2, 1.9], [-3.7, 1.62], [-3.25, 1.3], [-3.0, 1.1], [-3.12, 0.7], [-3.2, 0.3], [-3.1, 0]]],
  [1, 0.02, 0.05, [[-7.3, 0.2], [-6.9, 0.55], [-6.2, 0.86], [-5.7, 1.18], [-5.1, 1.3]]],
];

/** The stone as clay. */
export function model(C) {
  C.add({ f: body, b: [-4.6, -0.4, -9.2, 4.6, 5.4, 4.95] }, 0);
  // the hollow of the wave under the nose
  C.cut(ell([0.1, 2.5, 5.28], [3.6, 1.36, 1.86]), 0.045);
  // which on the Senate side bites into the flank up to a sharp upright edge
  C.cut(ell([2.45, 2.62, 4.0], [1.15, 0.92, 1.25]), 0.018);
  // the block in front, a joint round it
  C.add({ f: foot, b: [-3.6, -0.4, 0.8, 3.6, 2.9, 7.2] }, 0.006);
  /* the hewn skin: small planes with sharp edges between them, the coarse grain of the granite, rubbed smooth by hands and boots
     along the crest; hardly any of it under the letters */
  C.relief((x, y, z) => {
    const calm = 1 - 0.55 * smooth(-2.2, -0.4, z) * smooth(4.2, 3.0, z) * smooth(2.4, 3.6, y) * smooth(0.9, 1.3, Math.abs(x));
    const u = z + 0.9 * x, a = hewn(u * 2.1 - y * 0.7 + 3, y * 2.4 + 0.5 * x, 21) - 0.5, b = hewn(u * 5.3 + y * 1.1, y * 5.9 - 1.3 * x + 4, 23) - 0.5, c = noise3(x * 17, y * 17, z * 17) - 0.5;
    return calm * (0.036 * a + 0.018 * b + 0.014 * c);
  }, [-5, -0.5, -9.5, 5, 5.6, 7.5], 0.05);
  for (const [side, w, deep, pts] of CRACKS) {
    const zs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), r = 4 * w;
    C.relief((x, y, z) => {
      if (x * side < 0.3) return 0;
      let d = 1e9, at = 0;
      const qz = z + 0.05 * (noise3(z * 5, y * 5, 3) - 0.5), qy = y + 0.05 * (noise3(z * 5, y * 5, 9) - 0.5);
      for (let i = 0; i + 1 < pts.length; i++) {
        const [az, ay] = pts[i], bz = pts[i + 1][0] - az, by = pts[i + 1][1] - ay, t = Math.max(0, Math.min(1, ((qz - az) * bz + (qy - ay) * by) / (bz * bz + by * by))), e = Math.hypot(qz - az - t * bz, qy - ay - t * by);
        if (e < d) { d = e; at = (i + t) / (pts.length - 1); }
      }
      return d > r ? 0 : -deep * Math.sqrt(Math.sin(Math.PI * (0.06 + 0.88 * at))) * Math.exp(-((d / w) ** 2));
    }, [side > 0 ? 0.3 : -4.6, Math.min(...ys) - r, Math.min(...zs) - r, side > 0 ? 4.6 : -0.3, Math.max(...ys) + r, Math.max(...zs) + r], deep);
  }
  return {};
}
