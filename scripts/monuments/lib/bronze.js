/**
 * What the bronze saints in the niches of the Kazan Cathedral have in common, in clay: beards and hair of single curls, embroidered and chased borders,
 * the bark of a cross, the bronze plinth. Used by saint-alexander.js, saint-john.js, saint-andrew.js (saint-vladimir.js came first and has its own).
 * Metres of a man of 1.8; parts are `[field, radius of the seam]` for `add`.
 */
import { V, M3, sphere, ellipsoid as ball, cone, torus, box, union, add, displace, intersect, carve, hash, noise3, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { hand } from '../../horse-tamers/lib/man.js';
import { limb } from '../../garden-statues/lib/anatomy.js';
import { snail, tress } from '../../garden-statues/lib/hair.js';
import { E, region, onto } from './general.js';

const D = Math.PI / 180;

/** The point of the face `f` before (x, y) in the frame of the head, `l` metres off it. */
export const skinOf = (f) => (x, y, l = 0) => V.add(onto(f, [x, y, 0.3], [0, 0, 1], 0.45), [0, 0, l]);

/**
 * A beard: a mass from ear to ear and, laid over it like tiles, locks that begin as points in the skin and end in a curl. `long` how far it hangs under the chin, `wide` its half width there,
 * `r` the size of the curls, `curl` 0 (wavy locks) .. 1 (snails), `fork` a parting in the middle, `lip` the height of the mouth, `open` half the gap round the lips.
 */
export function beard(f, { long = 0.05, wide = 0.045, r = 0.014, curl = 0.7, fork = 0, lip = -0.069, chin = -0.12, seed = 1, open = 0.024, side = 0.071, high = 0.004, moustache = 0.0072, droop = 0.012, out = 0.062, cheek = 40 } = {}) {
  const parts = [], skin = skinOf(f), k = side / 0.071;
  const mass = union(0.028, limb([[-side, high - 0.01, 0.016, 0.014], [-0.066 * k, -0.06, 0.044, 0.021], [-0.036, chin + 0.012, out - 0.008, 0.025], [0, chin - 0.002, out, 0.028], [0.036, chin + 0.012, out - 0.008, 0.025], [0.066 * k, -0.06, 0.044, 0.021], [side, high - 0.01, 0.016, 0.014]]),
    ...(fork ? [-1, 1].map((s) => limb([[s * 0.014, chin, out - 0.006, 0.029], [s * (0.016 + fork), chin - long * 0.6, out - 0.004, 0.025], [s * (0.018 + fork), chin - long, out - 0.008, 0.013]])) : [limb([[0, chin, out - 0.012, wide * 0.72], [0, chin - long * 0.55, out - 0.01, wide * 0.6], [0, chin - long, out - 0.014, wide * 0.34]])]));
  parts.push([mass, 0.01]);
  const jaw = union(0.01, f, mass), at = (a, y, g = jaw) => { const low = Math.max(0, (chin - y) / long), d = V.norm([Math.sin(a), -0.95 * low ** 1.5, Math.cos(a)]); return { d, p: onto(g, V.add([0, y + low * 0.012, out - 0.04 + 0.01 * low], V.mul(d, 0.2)), d, 0.3) }; };
  // rows of locks from the bottom up, the upper ones over the lower
  const rows = Math.ceil((high - 0.012 - (chin - long)) / (r * 1.15));
  for (let j = -1; j <= rows; j++) {
    const y = chin - long + 0.006 + j * r * 1.15, below = y < lip - 0.02, reach = y < chin ? 75 + 25 * (1 - (chin - y) / long) : 100, from = below ? 0 : cheek + 26 * smoothstep(lip - 0.01, high - 0.03, y), n = Math.max(1, Math.round((reach - from) * D * 0.085 / (r * 1.45)));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const h = (q) => hash(seed + j * 31 + i, q + (s > 0 ? 7 : 0)), a = s * (from + (reach - from) * (i + 0.5 * (j % 2) + 0.15 + 0.3 * h(1)) / n) * D, yy = y + (h(2) - 0.5) * r * 0.7, { d, p } = at(a, yy), R = r * (0.8 + 0.45 * h(3));
      if (jaw(p[0], p[1], p[2]) > 0.004) continue;
      if (!below && Math.hypot(p[0] / (open * 1.1), (yy - lip) / 0.012) < 1) continue;
      if (h(4) < curl) parts.push([snail(V.mad(p, d, R * 0.2), d, R, { thick: 0.34, turns: 1.35, hand: h(5) > 0.5 ? 1 : -1, at: 360 * h(6), rise: 0.42 }), 0.002]);
      else { // a wavy lock that hangs and turns its point up
        const t = V.norm(V.cross([0, 1, 0], d)), w = (h(5) > 0.5 ? 1 : -1) * R, q = (x, z, up) => V.add(p, V.add(V.mul(t, x), V.add(V.mul(d, up), [0, z, 0])));
        parts.push([tress([[...q(0, R * 1.3, -0.002), R * 0.3], [...q(w * 0.5, R * 0.3, R * 0.22), R * 0.55], [...q(-w * 0.2, -R * 0.8, R * 0.3), R * 0.52], [...q(w * 0.55, -R * 1.6, R * 0.25), R * 0.34], [...q(w * 1.0, -R * 1.45, R * 0.3), R * 0.16]], () => d, { flat: 0.6, strands: 3, deep: 0.0018, wave: 0.1, seed: seed + i }), 0.002]);
      }
    }
  }
  // the moustache, parted under the nose
  if (moustache) for (const s of [-1, 1]) { const m = moustache, P = (x, y, l) => skin(s * x, y, l); parts.push([tress([[...P(0.003, lip + 0.0135, 0.001), m * 0.75], [...P(0.015, lip + 0.011, 0.003), m * 1.05], [...P(0.028, lip + 0.002, 0.003), m], [...P(0.036, lip - droop, 0.005), m * 0.72], [...P(0.034, lip - droop * 2, 0.008), m * 0.35]], (p) => V.norm([p[0] * 3, 0.1, 0.09]), { flat: 0.7, strands: 3, deep: 0.0018, wave: 0.05, seed: seed + 5 }), 0.0025]); }
  return parts;
}

/** Eyebrows as two tufts, and the crease between them. */
export function brows(f, { gap = 0.0315, y = 0.0235, r = 0.0052, arch = 0.002 } = {}) {
  const skin = skinOf(f);
  return [-1, 1].map((s) => [limb([[...skin(s * gap * 0.38, y - 0.005, -0.001), r * 0.7], [...skin(s * gap * 0.85, y + arch, -0.001), r], [...skin(s * gap * 1.4, y + arch * 0.6, -0.001), r * 0.85], [...skin(s * gap * 1.85, y - 0.008, -0.001), r * 0.45]]), 0.005]);
}

/**
 * Hair of thick swinging locks over the skull, each drawn as a line of [azimuth in degrees from the face to his left, height on the skull -1..1, lift in metres, width factor];
 * `r` half the width of a lock. The skull is that of `portrait` (frame of the head).
 */
export function lockHair(lines, { r = 0.0115, c = [0, 0.034, -0.014], R = [0.082, 0.094, 0.103], seed = 1, cap = true, flat = 0.62, deep = 0.0026, wave = 0.22, waves = 1.6, twist = 16, strands = 4 } = {}) {
  const on = ([a, e, l = 0]) => { const q = e < 0 ? 1 - 0.1 * e * e : Math.sqrt(Math.max(0, 1 - e * e)); return V.add(c, [Math.sin(a * D) * q * (R[0] + l), e * (R[1] + l), Math.cos(a * D) * q * (R[2] + l)]); }, out = (p) => V.norm([(p[0] - c[0]) / R[0] ** 2, Math.max(-0.04, p[1] - c[1]) / R[1] ** 2, (p[2] - c[2]) / R[2] ** 2]);
  const parts = lines.map((L, i) => [tress(L.map((k) => [...on(k), r * (k[3] ?? 1)]), out, { flat, strands, deep, wave, waves, twist, phase: 6.28 * hash(i, seed), seed: seed + i }), 0.002]);
  return cap ? [[ball(c, R.map((v) => v - 0.001)), 0.004], ...parts] : parts;
}

/** One volute of a vine: a line that rolls up. `at` its middle, `u`, `v` the plane (v = up), `r` its size, `hand` the way it turns; it comes from `from` (degrees). */
export function volute(at, u, v, r, { hand = 1, from = 200, turns = 1.4, w = 0.0032 } = {}) {
  const p = []; for (let i = 0; i <= 18; i++) { const t = i / 18, a = (from + hand * 360 * turns * t) * D, q = r * (1 - 0.86 * t ** 0.9); p.push([...V.add(at, V.add(V.mul(u, Math.cos(a) * q), V.mul(v, Math.sin(a) * q))), w * (0.7 + 0.5 * t)]); }
  return union(0.001, limb(p), sphere(V.add(at, [0, 0, 0]), w * 1.5));
}
/** A border of running scrolls along `line` (points with `{ p, u, v }`: place, along, up), one scroll for each of its points, a small leaf in every fork. */
export function scrolls(line, r, o = {}) {
  const parts = [];
  line.forEach(({ p, u, v }, i) => { const h = i % 2 ? -1 : 1; parts.push([volute(p, u, v, r, { hand: -h, from: h > 0 ? 200 : 160, ...o }), 0.0008]); const a = V.add(p, V.add(V.mul(u, r * 1.25), V.mul(v, -h * r * 0.75))); parts.push([limb([[...V.add(p, V.add(V.mul(u, r * 0.6), V.mul(v, -h * r * 0.95))), 0.002], [...a, 0.0042], [...V.add(a, V.add(V.mul(u, r * 0.45), V.mul(v, h * r * 0.3))), 0.0016]]), 0.0008]); });
  return parts;
}

/** A ragged edge of wool along the points `p` (metres), `r` its half width. */
export const wool = (p, r) => displace(limb(p.map((q, i) => [...q, r * (i % 2 ? 0.9 : 1.1)])), (x, y, z) => 0.65 * r * noise3(x * 62, y * 62, z * 62) + 0.36 * r * noise3(x * 150, y * 150, z * 150), r, 0.015);
/** The edge of a hide: a hem with teeth of hair, every `step` metres one, that point along `d`. */
export function teeth(p, d, { r = 0.0052, long = 0.013, step = 0.012 } = {}) {
  const parts = [[wool(p, r), 0.002]]; let left = 0;
  for (let i = 0; i + 1 < p.length; i++) { const l = V.dist(p[i], p[i + 1]); for (; left < l; left += step) { const a = V.lerp(p[i], p[i + 1], left / l), h = hash(i * 37 + Math.round(left * 900), 5), t = V.norm(V.sub(p[i + 1], p[i])), q = V.mad(V.mad(a, d, long * (0.6 + 0.8 * h)), t, 0.006 * (h - 0.2)); parts.push([limb([[...a, r * 0.95], [...V.lerp(a, q, 0.6), r * 0.7], [...q, r * 0.25]]), 0.002]); } left -= l; }
  return parts;
}

/** Bark over a log: long shallow furrows along `d`, and warts. */
export const bark = (f, k = 1) => displace(f, (x, y, z) => k * (0.0034 * noise3(x * 42, y * 13, z * 42) + 0.0022 * noise3(x * 100, y * 34, z * 100)), 0.006 * k, 0.012);
/** The stub of a branch sawn off: `p` on the axis of the log, `o` the way it stood, `a` radius of the log there. */
export const knot = (p, o, a, r = 0.017, l = 0.022) => [union(0.002, cone(V.mad(p, o, a * 0.6), V.mad(p, o, a + l - r * 0.9), r * 1.15, r * 0.9), torus(V.mad(p, o, a + l * 0.7), r * 1.1, r * 0.3, M3.alongY(o, Math.abs(o[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]))), 0.007];

/** A cap of a log cut square at `p` across `d`. */
export const cutAt = (f, p, d) => intersect(f, region((x, y, z) => (x - p[0]) * d[0] + (y - p[1]) * d[1] + (z - p[2]) * d[2]), 0.004);

/**
 * The hands of `man` (horse-tamers/lib) come out with the thumb on the wrong side: seen on its back, fingers up, a right hand has it on the left. Here they are cut
 * off at the wrist and put on again the right way round. `wr`, `hands` as given to `man`, `s` its size.
 */
export function ownHands(field, wr, hands, s) {
  const d = (q) => V.norm(hands[q].dir);
  return add(carve(field, ['L', 'R'].map((q) => [sphere(V.mad(wr[q], d(q), 0.146 * s), 0.146 * s), 0.008])), ['L', 'R'].map((q) => [hand(wr[q], d(q), hands[q].back, q === 'L' ? 'R' : 'L', hands[q].kind, s).field, 0.02 * s]));
}

/** The bronze plinth, `x0..x1`, `z0..z1`, top at y = 0. */
export const plinth = (x0, x1, z0, z1, h = 0.082) => box([(x0 + x1) / 2, -h / 2, (z0 + z1) / 2], [(x1 - x0) / 2, h / 2, (z1 - z0) / 2], 0.005);
export { E, sphere, add };
