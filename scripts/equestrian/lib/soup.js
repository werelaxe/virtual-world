/**
 * What is thinner than a muscle is drawn as meshes (locks of hair, straps, cloth, the carved head of the figure kit) and
 * then melted into the clay: a part, any soup of triangles, becomes a mass of the field with a true distance. Its inside
 * is told by the winding number, so parts may overlap themselves, touch, and have small holes where nobody looks. The
 * whole group is cast as one skin: no gaps between a strap and the hide, no leaf that sticks through its neighbour.
 *
 *   const g = bench();                    // a Geo of the landmark kit to draw into
 *   part(g, 0.004, () => grid(g, F, ...)) // what is drawn inside is one part, melted in over 4 mm
 *   for (const p of partsOf(g)) C.add(soup(p.T), p.k);
 */
import { createKit } from '../../../src/world/landmark/kit/index.js';
import { Geo } from '../../../src/world/landmark/kit/geo.js';

const kit = createKit();

/** A Geo to draw parts into; `fine` is the length of the edges of its meshes (metres). */
export function bench(fine = 0.012) {
  const g = new Geo({ lod: 'near', quality: 1, seed: 1 });
  g.mat(kit.mat(kit.KIND.bronze, '#777777'));
  g.fine = fine;
  g.parts = [];
  g.inside = 0;
  return g;
}

/**
 * What `fn` draws is one part, melted into the rest over the width `k` (metres); a part inside a part belongs to the outer.
 * `o.pn`: every triangle is divided so often along each side and bent after its normals (the coarse meshes of the kit).
 */
export function part(g, k, fn, o = {}) {
  const from = g.tris;
  g.inside++;
  const r = fn();
  g.inside--;
  if (!g.inside && g.tris > from) g.parts.push({ from, to: g.tris, k, pn: o.pn || 1 });
  return r;
}

/** The parts of a bench as plain arrays `{ k, T }`: nine numbers a triangle. */
export function partsOf(g) {
  return g.parts.map(({ from, to, k, pn }) => ({ k, T: pn > 1 ? bent(g, from, to, pn) : flat(g, from, to) }));
}

function flat(g, from, to) {
  const T = new Float64Array((to - from) * 9);
  for (let i = from * 3, o = 0; i < to * 3; i++) for (let k = 0; k < 3; k++) T[o++] = g.pos[g.idx[i] * 3 + k];
  return T;
}

/** Curved PN triangles (Vlachos and others): a coarse mesh with good normals gives a smooth surface again. */
function bent(g, from, to, n) {
  const T = new Float64Array((to - from) * 9 * n * n);
  let o = 0;
  const P = (v) => [g.pos[v * 3], g.pos[v * 3 + 1], g.pos[v * 3 + 2]], N = (v) => { const a = [g.nrm[v * 3], g.nrm[v * 3 + 1], g.nrm[v * 3 + 2]], l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  for (let t = from; t < to; t++) {
    const p = [0, 1, 2].map((k) => P(g.idx[t * 3 + k])), m = [0, 1, 2].map((k) => N(g.idx[t * 3 + k]));
    // the control point a third of the way from corner i to corner j, laid into the tangent plane of i
    const c = (i, j) => { const w = (p[j][0] - p[i][0]) * m[i][0] + (p[j][1] - p[i][1]) * m[i][1] + (p[j][2] - p[i][2]) * m[i][2]; return [0, 1, 2].map((k) => (2 * p[i][k] + p[j][k] - w * m[i][k]) / 3); };
    const b210 = c(0, 1), b120 = c(1, 0), b021 = c(1, 2), b012 = c(2, 1), b102 = c(2, 0), b201 = c(0, 2);
    const at = (i, j) => {
      const u = 1 - (i + j) / n, v = i / n, w = j / n;
      return [0, 1, 2].map((k) => {
        const E = (b210[k] + b120[k] + b021[k] + b012[k] + b102[k] + b201[k]) / 6, V = (p[0][k] + p[1][k] + p[2][k]) / 3;
        return p[0][k] * u * u * u + p[1][k] * v * v * v + p[2][k] * w * w * w + 3 * (b210[k] * u * u * v + b120[k] * u * v * v + b201[k] * u * u * w + b021[k] * v * v * w + b102[k] * u * w * w + b012[k] * v * w * w) + 6 * (E + (E - V) / 2) * u * v * w;
      });
    };
    const put = (...q) => { for (const e of q) for (let k = 0; k < 3; k++) T[o++] = e[k]; };
    for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) {
      put(at(i, j), at(i + 1, j), at(i, j + 1));
      if (i + j < n - 1) put(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    }
  }
  return T;
}

/* --------------------------------------------------------------------------------- the distance to a soup */

const LEAF = 6, W = 14; // a node: box 6 | left child or first triangle | count (0 = inner) | area vector 3 | its middle 3
const I4 = 1 / (4 * Math.PI);

/** The mass of a soup of triangles `T` (nine numbers each), turned outside when its volume is negative. */
export const soup = (T) => soupOf(treeOf(T));

const shared = (Type, a) => { const s = new Type(new SharedArrayBuffer(a.length * Type.BYTES_PER_ELEMENT)); s.set(a); return s; };

/** The search tree of a soup, in shared memory: built once, used by every worker of a cast (`soupOf`). */
export function treeOf(T) {
  const n = T.length / 9, order = new Uint32Array(n), mid = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) { order[i] = i; for (let k = 0; k < 3; k++) mid[i * 3 + k] = (T[i * 9 + k] + T[i * 9 + 3 + k] + T[i * 9 + 6 + k]) / 3; }
  let cap = 256, nn = 0, B = new Float64Array(cap * W);
  const box = (at, from, to) => {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = from; i < to; i++) for (let c = 0; c < 9; c++) { const v = T[order[i] * 9 + c], k = c % 3; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; }
    for (let k = 0; k < 6; k++) B[at + k] = b[k];
  };
  const build = (from, to) => {
    if (nn === cap) { cap *= 2; const b2 = new Float64Array(cap * W); b2.set(B); B = b2; }
    const at = nn++ * W;
    box(at, from, to);
    if (to - from <= LEAF) {
      B[at + 6] = from;
      B[at + 7] = to - from;
      return at;
    }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = from; i < to; i++) for (let k = 0; k < 3; k++) { const v = mid[order[i] * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const ax = hi[0] - lo[0] >= hi[1] - lo[1] && hi[0] - lo[0] >= hi[2] - lo[2] ? 0 : hi[1] - lo[1] >= hi[2] - lo[2] ? 1 : 2, half = (lo[ax] + hi[ax]) / 2;
    let cut = from;
    for (let i = from; i < to; i++) if (mid[order[i] * 3 + ax] < half) { const s = order[i]; order[i] = order[cut]; order[cut++] = s; }
    if (cut === from || cut === to) cut = (from + to) >> 1;
    const l = build(from, cut), r = build(cut, to);
    B[at + 6] = l;
    B[at + 7] = 0;
    kids.push(at, l, r);
    return at;
  };
  const kids = [];
  build(0, n);
  const right = new Map();
  for (let i = 0; i < kids.length; i += 3) right.set(kids[i], kids[i + 2]);
  // the triangles in the order of the leaves
  const Q = new Float64Array(n * 9);
  for (let i = 0; i < n; i++) for (let c = 0; c < 9; c++) Q[i * 9 + c] = T[order[i] * 9 + c];
  let vol = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 9, x0 = B[0], y0 = B[1], z0 = B[2];
    const ax = Q[o] - x0, ay = Q[o + 1] - y0, az = Q[o + 2] - z0, bx = Q[o + 3] - x0, by = Q[o + 4] - y0, bz = Q[o + 5] - z0, cx = Q[o + 6] - x0, cy = Q[o + 7] - y0, cz = Q[o + 8] - z0;
    vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  // area vectors and their middles from the leaves up (children stand behind their parent)
  const R = new Uint32Array(nn), rad = new Float64Array(nn), area = new Float64Array(nn);
  for (let q = nn - 1; q >= 0; q--) {
    const at = q * W;
    let ar = 0, sx = 0, sy = 0, sz = 0, mx = 0, my = 0, mz = 0;
    if (B[at + 7]) for (let i = B[at + 6]; i < B[at + 6] + B[at + 7]; i++) {
      const o = i * 9, ux = Q[o + 3] - Q[o], uy = Q[o + 4] - Q[o + 1], uz = Q[o + 5] - Q[o + 2], vx = Q[o + 6] - Q[o], vy = Q[o + 7] - Q[o + 1], vz = Q[o + 8] - Q[o + 2];
      const nx = (uy * vz - uz * vy) / 2, ny = (uz * vx - ux * vz) / 2, nz = (ux * vy - uy * vx) / 2, a = Math.sqrt(nx * nx + ny * ny + nz * nz);
      sx += nx; sy += ny; sz += nz; ar += a;
      mx += (a * (Q[o] + Q[o + 3] + Q[o + 6])) / 3; my += (a * (Q[o + 1] + Q[o + 4] + Q[o + 7])) / 3; mz += (a * (Q[o + 2] + Q[o + 5] + Q[o + 8])) / 3;
    } else {
      R[q] = right.get(at) / W;
      for (const c of [B[at + 6] / W, R[q]]) {
        const b = c * W, a = area[c];
        ar += a; sx += B[b + 8]; sy += B[b + 9]; sz += B[b + 10]; mx += a * B[b + 11]; my += a * B[b + 12]; mz += a * B[b + 13];
      }
    }
    area[q] = ar;
    B[at + 8] = sx; B[at + 9] = sy; B[at + 10] = sz;
    const i = ar > 0 ? 1 / ar : 0;
    B[at + 11] = ar > 0 ? mx * i : B[at]; B[at + 12] = ar > 0 ? my * i : B[at + 1]; B[at + 13] = ar > 0 ? mz * i : B[at + 2];
    // how far the node reaches from its middle
    let r2 = 0;
    for (let k = 0; k < 3; k++) r2 += Math.max(B[at + 3 + k] - B[at + 11 + k], B[at + 11 + k] - B[at + k]) ** 2;
    rad[q] = r2;
  }
  return { B: shared(Float32Array, B.subarray(0, nn * W)), Q: shared(Float32Array, Q), R: shared(Uint32Array, R), rad: shared(Float32Array, rad), volume: vol / 6, n };
}

/** The mass over a tree of `treeOf`. */
export function soupOf({ B, Q, R, rad, volume, n }) {
  const sgn = volume < 0 ? -1 : 1, b = [B[0], B[1], B[2], B[3], B[4], B[5]], deep = Math.min(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2;
  const S = new Uint32Array(4096), D = new Float64Array(128);
  const out = (at, x, y, z) => {
    const dx = x < B[at] ? B[at] - x : x > B[at + 3] ? x - B[at + 3] : 0, dy = y < B[at + 1] ? B[at + 1] - y : y > B[at + 4] ? y - B[at + 4] : 0, dz = z < B[at + 2] ? B[at + 2] - z : z > B[at + 5] ? z - B[at + 5] : 0;
    return dx * dx + dy * dy + dz * dz;
  };
  const dist2 = (x, y, z, best) => {
    let top = 0;
    S[0] = 0; D[0] = out(0, x, y, z); top = 1;
    while (top) {
      top--;
      if (D[top] >= best) continue;
      const q = S[top], at = q * W, c = B[at + 7];
      if (c) {
        for (let i = B[at + 6], e = i + c; i < e; i++) { const d = tri2(Q, i * 9, x, y, z); if (d < best) best = d; }
        continue;
      }
      const l = B[at + 6] / W, r = R[q], dl = out(l * W, x, y, z), dr = out(r * W, x, y, z);
      if (dl < dr) { if (dr < best) { S[top] = r; D[top++] = dr; } if (dl < best) { S[top] = l; D[top++] = dl; } }
      else { if (dl < best) { S[top] = l; D[top++] = dl; } if (dr < best) { S[top] = r; D[top++] = dr; } }
    }
    return best;
  };
  /** The winding of the parts of the tree that stand in `S[0..top)`, times 4 pi. */
  const turn = (top, x, y, z) => {
    let w = 0;
    while (top) {
      const q = S[--top], at = q * W, dx = B[at + 11] - x, dy = B[at + 12] - y, dz = B[at + 13] - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 5.3 * rad[q]) { w += (B[at + 8] * dx + B[at + 9] * dy + B[at + 10] * dz) / (d2 * Math.sqrt(d2)); continue; }
      const c = B[at + 7];
      if (!c) { S[top++] = B[at + 6] / W; S[top++] = R[q]; continue; }
      for (let i = B[at + 6], e = i + c; i < e; i++) {
        const o = i * 9;
        const ax = Q[o] - x, ay = Q[o + 1] - y, az = Q[o + 2] - z, bx = Q[o + 3] - x, by = Q[o + 4] - y, bz = Q[o + 5] - z, cx = Q[o + 6] - x, cy = Q[o + 7] - y, cz = Q[o + 8] - z;
        const la = Math.sqrt(ax * ax + ay * ay + az * az), lb = Math.sqrt(bx * bx + by * by + bz * bz), lc = Math.sqrt(cx * cx + cy * cy + cz * cz);
        const det = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
        const den = la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (bx * cx + by * cy + bz * cz) * la + (cx * ax + cy * ay + cz * az) * lb;
        w += 2 * Math.atan2(det, den);
      }
    }
    return w;
  };
  const half = (0.5 / I4) * sgn;
  /** `inside(x, y, z)` tells the sign; `max`: farther than that does not matter (the clay passes how near it is itself). */
  const mass = (inside) => (x, y, z, max = 1e9) => {
    if (max < 0) {
      // the point lies in the clay already: only a part that reaches deeper round it counts
      if (-max > deep || x < b[0] || x > b[3] || y < b[1] || y > b[4] || z < b[2] || z > b[5]) return 1e3;
      const d = dist2(x, y, z, 1e9);
      return d > max * max && inside(x, y, z) ? -Math.sqrt(d) : 1e3;
    }
    if (x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5] && inside(x, y, z)) return -Math.sqrt(dist2(x, y, z, 1e9));
    return Math.sqrt(dist2(x, y, z, max * max));
  };
  const wind = (x, y, z) => { S[0] = 0; const w = turn(1, x, y, z); return sgn < 0 ? w < half : w > half; };
  const self = { b, tris: n, volume, f: mass(wind) };
  /**
   * The same mass for the points of the box `c` only: what stands far off turns round them by an even slope, only the near
   * branches are walked. Null when the box lies outside and nothing of the soup is near it.
   */
  self.cull = (c) => {
    const m = [0, 1, 2].map((k) => (c[k] + c[k + 3]) / 2), r = Math.hypot(c[3] - m[0], c[4] - m[1], c[5] - m[2]);
    const clear = dist2(m[0], m[1], m[2], r * r) >= r * r;
    if (clear) { const f = mass(() => true); return wind(m[0], m[1], m[2]) ? { b, f, cull: self.cull } : null; }
    let w0 = 0, gx = 0, gy = 0, gz = 0;
    const near = [], todo = [0];
    while (todo.length) {
      const q = todo.pop(), at = q * W, dx = B[at + 11] - m[0], dy = B[at + 12] - m[1], dz = B[at + 13] - m[2], d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), sz = Math.sqrt(rad[q]);
      if (d > 2.5 * r && d - r > 2.3 * sz) {
        const i3 = 1 / (d2 * d), nd = B[at + 8] * dx + B[at + 9] * dy + B[at + 10] * dz, k = (3 * nd) / d2;
        w0 += nd * i3;
        gx += (k * dx - B[at + 8]) * i3; gy += (k * dy - B[at + 9]) * i3; gz += (k * dz - B[at + 10]) * i3;
      } else if (B[at + 7] || sz < r) near.push(q);
      else todo.push(B[at + 6] / W, R[q]);
    }
    const nn2 = near.length;
    const inside = (x, y, z) => {
      for (let i = 0; i < nn2; i++) S[i] = near[i];
      const w = w0 + gx * (x - m[0]) + gy * (y - m[1]) + gz * (z - m[2]) + turn(nn2, x, y, z);
      return sgn < 0 ? w < half : w > half;
    };
    return { b, f: mass(inside), cull: self.cull };
  };
  return self;
}

/** Squared distance from a point to the triangle at `T[o]`. */
function tri2(T, o, x, y, z) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2], abx = T[o + 3] - ax, aby = T[o + 4] - ay, abz = T[o + 5] - az, acx = T[o + 6] - ax, acy = T[o + 7] - ay, acz = T[o + 8] - az;
  const apx = x - ax, apy = y - ay, apz = z - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let v = 0, w = 0;
  if (d1 > 0 || d2 > 0) {
    const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) v = 1;
    else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3 || 1);
      else {
        const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) w = 1;
        else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6 || 1);
          else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + (d5 - d6) || 1); v = 1 - w; }
            else { const den = 1 / (va + vb + vc || 1e-30); v = vb * den; w = vc * den; }
          }
        }
      }
    }
  }
  const dx = apx - abx * v - acx * w, dy = apy - aby * v - acy * w, dz = apz - abz * v - acz * w;
  return dx * dx + dy * dy + dz * dz;
}
