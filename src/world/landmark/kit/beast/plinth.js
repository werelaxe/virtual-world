/**
 * Carved plinths for beasts: `xumizuo`, the waisted plinth of the Chinese guardian lions, and `reliefBand`, the
 * four-sided course it is made of: a moulding of any profile with a low relief on its faces, mitred at the corners.
 *
 * Everything stands on y = 0 of the current frame, `w` along x, `d` along z, in the current material.
 */

import { drawHan } from './han.js';

const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bump = (v, r) => Math.exp(-((v / r) * (v / r)));

/**
 * One course round a rectangular core `w` x `d`: `h` high from `y`, its face standing `prof(v)` metres off the core at
 * the height `v` (0 .. 1), and the relief `rel(s, v, len)` metres on top (`s` = metres along the face from its middle,
 * `len` = the length of the face there). `nu` / `nv`: how many cells along a metre and up the face. No top or bottom.
 * @param {import('../geo.js').Geo} g
 */
export function reliefBand(g, o) {
  const { w, d, y, h, prof } = o;
  const rel = o.rel || (() => 0);
  const nv = Math.max(1, o.nv || 1);
  for (const [len, dep, ry] of [[w, d, 0], [d, w, 90], [w, d, 180], [d, w, 270]]) {
    const nu = Math.max(1, Math.round(len * (o.nu || 0)));
    g.push().rotY(ry);
    const P = (i, j) => {
      const v = j / nv, out = prof(v), L = len + 2 * out;
      const s = (i / nu - 0.5) * L;
      // the relief dies away at the corners, where two faces share an edge
      const edge = Math.min(1, (L / 2 - Math.abs(s)) / 0.03);
      return [s, y + h * v, dep / 2 + out + (edge > 0 ? rel(s, v, L) * edge : 0)];
    };
    const at = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const a = P(Math.max(0, i - 1), j), b = P(Math.min(nu, i + 1), j), c = P(i, Math.max(0, j - 1)), e = P(i, Math.min(nv, j + 1));
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - c[0], vy = e[1] - c[1], vz = e[2] - c[2];
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        const p = P(i, j);
        at.push(g.vert(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, p[0], p[1]));
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const q = j * (nu + 1) + i;
        g.quadi(at[q], at[q + 1], at[q + nu + 2], at[q + nu + 1]);
      }
    }
    g.pop();
  }
}

/** Lotus leaves side by side, each a swelling with a raised rim and a curled drop in it: metres of relief at (s, v). */
function lotus(s, v, len, pitch, deep) {
  const n = Math.max(1, Math.round(len / pitch));
  const q = (s / len + 0.5) * n;
  // the leaves lean away from the middle of the face, as on the original
  const lean = (0.5 - q / n) * 0.7 * (1 - v);
  const f = q + lean - Math.floor(q + lean) - 0.5;
  // narrow at the root, full above the middle, round at the tip
  const wide = 0.5 * Math.min(1, 0.45 + 1.1 * v) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.72) / 0.3) ** 2));
  if (wide < 1e-3) return 0;
  const x = Math.abs(f) / wide;
  if (x >= 1) return 0;
  const leaf = Math.min(1, (1 - x) / 0.16);
  // the ground of the leaf is hollowed inside its rim, the drop stands in the hollow
  const hollow = 0.45 * smooth(0.82, 0.6, x) * smooth(0.95, 0.8, v);
  const drop = 0.75 * bump(Math.hypot(f * 1.3, (v - 0.5) * 0.75), 0.13);
  return deep * (leaf - hollow + drop);
}

/** Vines with flowers in low relief: metres of relief at (s, v) on a band `h` high. */
function vines(s, v, h) {
  const t = v * h;
  let r = 0;
  const y1 = h * (0.5 + 0.24 * Math.sin(s * 11)), y2 = h * (0.5 - 0.24 * Math.sin(s * 11 + 0.5));
  r += bump(t - y1, 0.007) + 0.8 * bump(t - y2, 0.006);
  // a flower in every bend: a boss with five petals
  const k = Math.round(s / 0.2855), c = k * 0.2855, cy = h * (0.5 + (k % 2 ? 0.16 : -0.16));
  const dx = s - c, dy = t - cy, rr = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  r += 1.1 * bump(rr, 0.014) + 0.9 * bump(rr - 0.036 * (1 + 0.28 * Math.cos(5 * a + k)), 0.008);
  // leaves off the stem
  r += 0.7 * bump(t - y1 - 0.02 * Math.sin(s * 47), 0.005) * bump(Math.sin(s * 23.5), 0.6);
  // the sunk ground has a flat border
  const m = Math.min(t, h - t);
  return m < 0.014 ? 0.006 : Math.min(1.2, r) * 0.0075;
}

/**
 * The waisted plinth: from the ground up a footing, a moulding of lotus leaves standing up, the waist with sunk panels
 * between posts, a moulding of hanging leaves, a rope edge, and the slab with vines the beast is cut in one piece with.
 * @param {import('../geo.js').Geo} g
 * @param {{w: number, d: number, h: number, slab: number, out?: number, signs?: string[]}} o the slab `w` x `d`, `slab` high; the
 *   plinth `h` high without it, standing `out` (0.05) further out than the slab; `signs` = the characters (`han.js`) in the three
 *   panels of a long side, from left to right as one stands before it
 * @returns {number} the height of the top
 */
export function xumizuo(g, o) {
  const { w, d, h, slab } = o;
  const out = o.out === undefined ? 0.05 : o.out;
  const W = w + 2 * out, D = d + 2 * out;
  if (g.far) {
    g.box({ w: W, d: D, h, open: 'b' });
    g.box({ w, d, h: slab, y: h, open: 'b' });
    return h + slab;
  }
  const foot = 0.1 * h, low = 0.27 * h, waist = 0.26 * h, up = 0.27 * h, rope = 0.1 * h;
  const inset = 0.085;
  const near = g.near;
  const lid = (ww, dd, y) => g.box({ w: ww, d: dd, h: 0.002, y: y - 0.002, open: 'bs' });
  g.box({ w: W + 0.02, d: D + 0.02, h: foot, open: 'b' });
  let y = foot;
  // the lower leaves: a swelling course that draws in to the waist
  const cyma = (v) => inset * (1 - v ** 1.7) + 0.012 * Math.sin(Math.PI * v);
  const cw = W - 2 * inset, cd = D - 2 * inset;
  reliefBand(g, { w: cw, d: cd, y, h: low, prof: cyma, nv: near ? 11 : 2, nu: near ? 105 : 0, rel: near ? (s, v, len) => lotus(s, 1 - v, len, 0.135, 0.015) : undefined });
  y += low;
  // the waist: deep panels, three on a long side and two on an end, between plain flat posts and rails
  const sunk = near ? 0.1 : 0.03;
  g.box({ w: cw - sunk, d: cd - sunk, h: waist, y, open: 'bt' });
  if (near) {
    const b = 0.05 * h;
    for (const [len, dep, ry] of [[cw, cd, 0], [cd, cw, 90], [cw, cd, 180], [cd, cw, 270]]) {
      g.push().rotY(ry);
      const z = dep / 2 - 0.024, t = 0.074, pw = 0.055;
      g.box({ w: len + 0.024, h: b, d: t, y, z: z, open: 'k' });
      g.box({ w: len + 0.024, h: b, d: t, y: y + waist - b, z: z, open: 'k' });
      const posts = len > dep ? 3 : 2;
      for (let i = 0; i <= posts; i++) {
        // (the corner posts stop at the corner: the one of the next side is the other half of it)
        const x = -len / 2 + (pw / 2 - 0.013) + ((len - pw + 0.026) * i) / posts;
        g.box({ w: pw, h: waist - 2 * b, d: t, x, y: y + b, z, open: 'kbt' });
      }
      if (posts === 3 && o.signs) {
        const hh = (waist - 2 * b) * 0.86, step = (len - pw + 0.026) / 3;
        o.signs.forEach((text, i) => {
          g.push().at((i - 1) * step, y + waist / 2 - hh / 2, (dep - sunk) / 2);
          drawHan(g, text, { h: hh, pitch: step * 0.42 });
          g.pop();
        });
      }
      g.pop();
    }
  }
  y += waist;
  reliefBand(g, { w: cw, d: cd, y, h: up, prof: (v) => cyma(1 - v), nv: near ? 11 : 2, nu: near ? 105 : 0, rel: near ? (s, v, len) => lotus(s, v, len, 0.135, 0.015) : undefined });
  y += up;
  // the rope along the upper edge
  reliefBand(g, { w: W, d: D, y, h: rope, prof: () => 0.012, nv: near ? 3 : 1, nu: near ? 70 : 0, rel: near ? (s, v) => 0.005 * Math.cos((s / 0.045 + v * 0.8) * TAU) * Math.sin(Math.PI * v) : undefined });
  y += rope;
  lid(W + 0.024, D + 0.024, y);
  // the slab
  reliefBand(g, { w, d, y, h: slab, prof: () => 0, nv: near ? Math.round(slab / 0.0115) : 1, nu: near ? 85 : 0, rel: near ? (s, v) => vines(s, v, slab) : undefined });
  y += slab;
  lid(w, d, y);
  return y;
}
