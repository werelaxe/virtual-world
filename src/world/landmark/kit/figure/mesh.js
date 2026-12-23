/**
 * Low-level helpers of the sculpted figure (kit/sculpture.js `figure`): small vector maths, smooth grid surfaces
 * (rows of points skinned with normals taken from the surface itself, so a body reads as one carved form, not as
 * facets), tubes along a smoothed bone chain, and the statue finish: per-vertex ambient occlusion in the folds
 * and between the limbs, faint grey weathering on marble, greener cavities and brighter worn highlights on bronze.
 *
 * Everything is computed in the frame of the figure (origin between the feet, +y up, +z front, +x the figure's
 * left) and written through `g.vert`, so the caller's transform applies. Deterministic, DOM-free.
 */
import { KIND } from '../../mats.js';

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

/* ------------------------------------------------------------------------------------------- vectors */

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const madd = (a, d, s) => [a[0] + d[0] * s, a[1] + d[1] * s, a[2] + d[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function norm(a, fb = [0, 1, 0]) {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : fb.slice();
}
/** `v` made perpendicular to the unit vector `t` and normalised (`fb` when they are parallel). */
export function perp(v, t, fb) {
  const k = dot(v, t);
  const p = [v[0] - t[0] * k, v[1] - t[1] * k, v[2] - t[2] * k];
  if (Math.hypot(p[0], p[1], p[2]) > 1e-6) return norm(p);
  return fb ? perp(fb, t) : norm(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
}
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export function smooth(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-9), 0, 1);
  return t * t * (3 - 2 * t);
}
export const mix = (a, b, t) => a + (b - a) * t;

/** Rotation matrices (row-major 3x3) and their product with a vector. */
export function rotX(deg) {
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}
export function rotY(deg) {
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}
export function rotZ(deg) {
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}
export function mm(a, b) {
  const r = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return r;
}
export const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/** Rotation of `deg` about the unit axis `a` (Rodrigues). */
export function rotAxis(a, deg) {
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG), t = 1 - c;
  const [x, y, z] = a;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}

/** Small deterministic generator (mulberry32) for fold layouts. */
export function prng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cheap smooth value noise in 3D, 0..1 (weathering streaks; no tables). */
function h3(x, y, z) {
  let h = Math.imul(x | 0, 0x8da6b343) ^ Math.imul(y | 0, 0xd8163841) ^ Math.imul(z | 0, 0xcb1ab31f);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}

/* --------------------------------------------------------------------------------------- the finish */

const STONEY = new Set([KIND.marble, KIND.stone, KIND.porous, KIND.plaster, KIND.polished, KIND.flat]);
const METAL = new Set([KIND.bronze, KIND.patina]);

/**
 * Per-vertex shading of a statue: `cav` (0 open .. 1 deep fold or crevice) darkens the ambient light (`aCol.a`)
 * and, on marble, greys the stone a little; on bronze and patina it turns the cavities greener and darker and
 * the exposed upper surfaces brighter (rubbed and washed by the rain). `H` = figure height (noise scale).
 */
export class Finish {
  constructor(g, H, on = true) {
    this.g = g;
    const c = g.cur;
    this.kind = c[0];
    this.rgb = [c[4], c[5], c[6]];
    this.ao = c[7] / 255;
    this.on = on;
    this.stone = STONEY.has(this.kind);
    this.metal = METAL.has(this.kind);
    this.s = 9 / Math.max(H, 0.2);
    /** Bronze that is kept waxed: brown and dark in the folds, no verdigris. */
    this.brown = false;
  }

  /** Re-read the current material (after the caller's `mat` for an attribute). */
  sync() {
    const c = this.g.cur;
    this.kind = c[0];
    this.rgb = [c[4], c[5], c[6]];
    this.ao = c[7] / 255;
    this.stone = STONEY.has(this.kind);
    this.metal = METAL.has(this.kind);
  }

  /** Write one vertex with its shade. */
  vert(p, n, cav = 0, u = 0, v = 0) {
    const g = this.g;
    if (!this.on) return g.vert(p[0], p[1], p[2], n[0], n[1], n[2], u, v);
    const c = g.cur;
    const r0 = c[4], g0 = c[5], b0 = c[6], a0 = c[7];
    const up = n[1];
    // ambient occlusion: folds and crevices, and a little under everything that faces down
    let occ = clamp(cav, 0, 1) * 0.62 + (up < 0 ? -up * 0.14 : 0);
    const ao = clamp(this.ao * (1 - occ), 0.18, 1);
    c[7] = Math.round(ao * 255);
    // a cavity above 1 (the eye sockets, the nostrils, the mouth line of a carved face) is also kept in shade in
    // direct light: it darkens the stone itself, not only the ambient light
    const deep = cav > 1 ? 1 - 0.5 * clamp(cav - 1, 0, 1) : 1;
    const rgb = deep < 1 ? [this.rgb[0] * deep, this.rgb[1] * deep, this.rgb[2] * deep] : this.rgb;
    if (this.stone) {
      // faint grey weathering: streaks run down, deeper in the cavities and on what faces the sky
      const nz = noise3(p[0] * this.s, p[1] * this.s * 0.35, p[2] * this.s);
      const w = clamp(0.1 * nz + 0.3 * cav + 0.05 * (up > 0 ? up : 0), 0, 0.42);
      c[4] = Math.round(rgb[0] + (128 * deep - rgb[0]) * w);
      c[5] = Math.round(rgb[1] + (127 * deep - rgb[1]) * w);
      c[6] = Math.round(rgb[2] + (120 * deep - rgb[2]) * w);
    } else if (this.metal) {
      // bronze: green-dark in the cavities, rubbed brighter where it stands out and faces up
      const nz = noise3(p[0] * this.s, p[1] * this.s, p[2] * this.s);
      const green = clamp(cav * 0.8 + 0.2 * nz, 0, 1);
      const worn = clamp((1 - cav * 2.5) * (0.25 + 0.75 * Math.max(0, up)) * (0.6 + 0.4 * nz), 0, 1);
      const G = this.brown ? 0 : green, dark = this.brown ? 1 - 0.45 * green : 1;
      c[4] = Math.round(clamp(rgb[0] * dark * (1 - 0.35 * G) + 46 * worn, 0, 255));
      c[5] = Math.round(clamp(rgb[1] * dark * (1 - 0.12 * G) + 8 * G + 38 * worn, 0, 255));
      c[6] = Math.round(clamp(rgb[2] * dark * (1 - 0.18 * G) + 22 * worn, 0, 255));
    } else if (deep < 1) {
      c[4] = Math.round(rgb[0]);
      c[5] = Math.round(rgb[1]);
      c[6] = Math.round(rgb[2]);
    }
    const i = g.vert(p[0], p[1], p[2], n[0], n[1], n[2], u, v);
    c[4] = r0;
    c[5] = g0;
    c[6] = b0;
    c[7] = a0;
    return i;
  }
}

/* ---------------------------------------------------------------------------------- smooth surfaces */

/**
 * Skin a grid of points `P[row][col]` (`[x, y, z]`, every row the same length). `closed` (default true): the
 * columns wrap round (rings). Normals are taken from the grid by central differences, so a coarse grid still
 * shades as one smooth form; a row that collapses to a point (a pole) takes the direction away from the next
 * ring. Orientation: the outside is on the side of `(dP/dcol) x (dP/drow)`; `flip` turns it over.
 * `cav` (optional) gives the cavity of every point, same shape as `P`.
 * @param {import('../geo.js').Geo} g
 * @param {Finish} F
 * @param {number[][][]} P
 * @param {{closed?: boolean, flip?: boolean, cav?: number[][]}} [o]
 */
export function grid(g, F, P, o = {}) {
  const R = P.length;
  if (R < 2) return;
  const C = P[0].length;
  const closed = o.closed !== false;
  const flip = !!o.flip;
  const cav = o.cav;
  const v0 = g.nv;
  const pole = new Uint8Array(R);
  for (let i = 0; i < R; i++) {
    const r = P[i];
    let span = 0;
    for (let j = 1; j < C; j++) span = Math.max(span, Math.abs(r[j][0] - r[0][0]) + Math.abs(r[j][1] - r[0][1]) + Math.abs(r[j][2] - r[0][2]));
    pole[i] = span < 1e-7 ? 1 : 0;
  }
  const cen = (r) => {
    let x = 0, y = 0, z = 0;
    for (const p of r) {
      x += p[0];
      y += p[1];
      z += p[2];
    }
    return [x / r.length, y / r.length, z / r.length];
  };
  for (let i = 0; i < R; i++) {
    const im = i > 0 ? i - 1 : 0, ip = i < R - 1 ? i + 1 : R - 1;
    let poleN = null;
    if (pole[i]) {
      // the normal of the fan round the pole, oriented like its triangles (a flat disc has its pole in the plane
      // of the next ring, so "away from the next ring" says nothing there)
      const nb = i === 0 ? 1 : R - 2;
      const p = P[i][0], q = P[nb];
      const fan = [0, 0, 0];
      const m = closed ? C : C - 1;
      for (let j = 0; j < m; j++) {
        const c = cross(sub(q[j], p), sub(q[(j + 1) % C], p));
        fan[0] += c[0];
        fan[1] += c[1];
        fan[2] += c[2];
      }
      const sgn = (i === 0 ? -1 : 1) * (flip ? -1 : 1);
      const fl = len(fan);
      let ring = 0;
      for (const v of q) ring = Math.max(ring, len(sub(v, p)));
      poleN = fl > 1e-6 * ring * ring ? mul(fan, sgn / fl) : norm(sub(p, cen(q)));
    }
    for (let j = 0; j < C; j++) {
      const p = P[i][j];
      let n;
      if (poleN) n = poleN;
      else {
        const jm = closed ? (j + C - 1) % C : Math.max(0, j - 1), jp = closed ? (j + 1) % C : Math.min(C - 1, j + 1);
        // across a neighbouring pole the column derivative of this ring stands in
        let du = sub(P[i][jp], P[i][jm]);
        let a = P[ip][j], b = P[im][j];
        let dv = sub(a, b);
        if (Math.abs(dv[0]) + Math.abs(dv[1]) + Math.abs(dv[2]) < 1e-9) dv = sub(P[Math.min(R - 1, i + 1)][j], p);
        n = cross(du, dv);
        let l = len(n);
        if (l < 1e-14) {
          // a crease or a degenerate spot: one-sided differences
          du = sub(P[i][jp], p);
          dv = sub(P[ip][j], p);
          n = cross(du, dv);
          l = len(n);
        }
        n = l > 1e-14 ? [n[0] / l, n[1] / l, n[2] / l] : norm(sub(p, cen(P[i])));
        if (flip) n = [-n[0], -n[1], -n[2]];
      }
      F.vert(p, n, cav ? cav[i][j] : 0, j / Math.max(1, C - 1), i);
    }
  }
  const cols = closed ? C : C - 1;
  for (let i = 0; i + 1 < R; i++) {
    for (let j = 0; j < cols; j++) {
      const jn = (j + 1) % C;
      const a = v0 + i * C + j, b = v0 + i * C + jn, c = v0 + (i + 1) * C + jn, d = v0 + (i + 1) * C + j;
      if (!pole[i]) flip ? g.tri(a, c, b) : g.tri(a, b, c);
      if (!pole[i + 1]) flip ? g.tri(a, d, c) : g.tri(a, c, d);
    }
  }
}

/** Close an open ring `pts` (a hem, the end of a sleeve) with a fan to its centre, facing `dir`. */
export function capRing(g, F, pts, dir, cav = 0.6) {
  const n = norm(dir);
  const c = [0, 0, 0];
  for (const p of pts) {
    c[0] += p[0] / pts.length;
    c[1] += p[1] / pts.length;
    c[2] += p[2] / pts.length;
  }
  const v0 = g.nv;
  F.vert(c, n, cav);
  for (const p of pts) F.vert(p, n, cav);
  const m = pts.length;
  // orientation from the polygon's own winding against `dir`
  let s = 0;
  for (let j = 0; j < m; j++) s += dot(cross(sub(pts[j], c), sub(pts[(j + 1) % m], c)), n);
  for (let j = 0; j < m; j++) {
    const a = v0 + 1 + j, b = v0 + 1 + ((j + 1) % m);
    if (s >= 0) g.tri(v0, a, b);
    else g.tri(v0, b, a);
  }
}

/* ------------------------------------------------------------------------------------------ tubes */

/** Catmull-Rom point and tangent on the chain `pts` at `u` (0 .. pts.length - 1). */
export function chainAt(pts, u) {
  const n = pts.length;
  const k = Math.min(n - 2, Math.max(0, Math.floor(u)));
  const t = u - k;
  const p1 = pts[k], p2 = pts[k + 1];
  const p0 = k > 0 ? pts[k - 1] : sub(mul(p1, 2), p2);
  const p3 = k + 2 < n ? pts[k + 2] : sub(mul(p2, 2), p1);
  const t2 = t * t, t3 = t2 * t;
  const p = [0, 0, 0], d = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    p[i] = 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3);
    d[i] = 0.5 * (-p0[i] + p2[i] + 2 * (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t + 3 * (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t2);
  }
  return { p, t: norm(d, norm(sub(p2, p1))) };
}

/**
 * A tube along the joint chain `pts` (`[[x, y, z], ...]`), smoothed through the joints: limbs, fingers, locks of
 * hair, the horn of plenty. `at` lists the ring stations `[u, rx, rz, off?, bulge?]`: `u` runs 0 .. pts.length-1
 * along the chain (1 = the second joint), `rx` the radius across, `rz` the radius towards `ref` (the front of the
 * limb), `off` shifts the ring centre towards `ref` (a calf swells backwards with a negative `off`), `bulge`
 * (`[angleDeg, amount, width]`, or a list of them) adds a bump at that angle round the ring (0 = towards `ref`;
 * a kneecap, the muscles of a limb), `lobes`
 * (`{ n, a, ph }`) ripples the ring into `n` folds of relative depth `a`.
 * `seg` points round; `startCap` / `endCap`: close the ends with a rounded cap (`true`) or a pole (`'pole'`).
 * `cav(u, a)` optional cavity per station `u` and angle `a`.
 * @returns {{rings: number[][][]}} the rings drawn (for hems and attachments)
 */
export function tube(g, F, pts, at, o = {}) {
  const seg = Math.max(3, o.seg | 0 || 6);
  const ref0 = o.ref || [0, 0, 1];
  const rows = [];
  const cavRows = [];
  const stations = at.slice();
  const first = chainAt(pts, stations[0][0]), last = chainAt(pts, stations[stations.length - 1][0]);
  // rounded caps: a few shrinking rings beyond the end, then a pole
  const capRings = (st, end, dirSign) => {
    const out = [];
    const r = Math.max(st[1], st[2]);
    const k = o.capRings === undefined ? 2 : o.capRings;
    for (let i = 1; i <= k; i++) {
      const a = (i / (k + 1)) * (Math.PI / 2);
      out.push({ c: madd(end.p, end.t, dirSign * Math.sin(a) * r), t: end.t, rx: st[1] * Math.cos(a), rz: st[2] * Math.cos(a), off: st[3] || 0, bulge: null, u: st[0] });
    }
    out.push({ c: madd(end.p, end.t, dirSign * r), t: end.t, rx: 0, rz: 0, off: st[3] || 0, bulge: null, u: st[0] });
    return out;
  };
  const list = [];
  for (const st of stations) {
    const e = chainAt(pts, st[0]);
    list.push({ c: e.p, t: e.t, rx: st[1], rz: st[2], off: st[3] || 0, bulge: st[4] || null, lobes: st[5] || null, u: st[0] });
  }
  if (o.startCap) {
    const c = o.startCap === 'pole' ? [{ c: madd(first.p, first.t, -0.0001), t: first.t, rx: 0, rz: 0, off: 0, u: stations[0][0] }] : capRings(stations[0], first, -1);
    list.unshift(...c.reverse());
  }
  if (o.endCap) {
    const st = stations[stations.length - 1];
    const c = o.endCap === 'pole' ? [{ c: madd(last.p, last.t, 0.0001), t: last.t, rx: 0, rz: 0, off: 0, u: st[0] }] : capRings(st, last, 1);
    list.push(...c);
  }
  for (const s of list) {
    const B = perp(o.refAt ? o.refAt(s.u) : ref0, s.t);
    const A = cross(s.t, B);
    const ring = [];
    const cr = [];
    const c = madd(s.c, B, s.off);
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU;
      let rx = s.rx, rz = s.rz;
      if (s.lobes && (rx > 0 || rz > 0)) {
        const f = 1 + s.lobes.a * Math.cos(s.lobes.n * a + (s.lobes.ph || 0));
        rx *= f;
        rz *= f;
      }
      if (s.bulge && (rx > 0 || rz > 0)) {
        // one bump or a list of them (the muscles of a limb)
        const list = Array.isArray(s.bulge[0]) ? s.bulge : [s.bulge];
        for (const bl of list) {
          const d = Math.abs(((a / DEG - bl[0] + 540) % 360) - 180);
          const w = bl[2] || 50;
          if (d < w) {
            const b = bl[1] * (0.5 + 0.5 * Math.cos((Math.PI * d) / w));
            rx += b;
            rz += b;
          }
        }
      }
      ring.push(madd(madd(c, A, rx * Math.sin(a)), B, rz * Math.cos(a)));
      cr.push(o.cav ? o.cav(s.u, a) : 0);
    }
    rows.push(ring);
    cavRows.push(cr);
  }
  // A = T x B, so A x T = B: (dP/da) x (dP/du) points out of the tube
  grid(g, F, rows, { closed: true, flip: false, cav: cavRows });
  return { rings: rows };
}

/** An ellipsoid with smooth normals: `c` centre, `r` = [rx, ry, rz] along the axes `ax` (3 unit vectors). */
export function blob(g, F, c, r, o = {}) {
  const seg = Math.max(3, o.seg || 6), rings = Math.max(2, o.rings || 4);
  const ax = o.axes || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const rows = [];
  const cav = [];
  for (let i = 0; i <= rings; i++) {
    const ph = -Math.PI / 2 + (i / rings) * Math.PI;
    const cp = Math.cos(ph), sp = Math.sin(ph);
    const row = [];
    const cr = [];
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU;
      const x = r[0] * cp * Math.sin(a), y = r[1] * sp, z = r[2] * cp * Math.cos(a);
      row.push([c[0] + ax[0][0] * x + ax[1][0] * y + ax[2][0] * z, c[1] + ax[0][1] * x + ax[1][1] * y + ax[2][1] * z, c[2] + ax[0][2] * x + ax[1][2] * y + ax[2][2] * z]);
      cr.push(o.cav || 0);
    }
    if (i === 0 || i === rings) for (let j = 1; j < seg; j++) row[j] = row[0];
    rows.push(row);
    cav.push(cr);
  }
  // rows climb along ax[1]; columns turn from ax[2] towards ax[0]: (dP/dcol) x (dP/drow) points out when the axes
  // are right-handed
  const rh = dot(cross(ax[0], ax[1]), ax[2]) > 0;
  grid(g, F, rows, { closed: true, flip: !rh, cav });
}

/** 2D convex hull (monotone chain) of points `[[x, y], ...]`, counter-clockwise. */
export function hull2(pts) {
  const p = pts.map((q, i) => [q[0], q[1], i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const crossZ = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) {
    while (lo.length >= 2 && crossZ(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (hi.length >= 2 && crossZ(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop();
    hi.push(q);
  }
  lo.pop();
  hi.pop();
  return lo.concat(hi);
}

/** Distance from the origin along the unit 2D direction `d` to the boundary of the convex polygon `poly`. */
export function rayHull(poly, d) {
  let best = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const ex = b[0] - a[0], ey = b[1] - a[1];
    const den = d[0] * ey - d[1] * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = (a[0] * ey - a[1] * ex) / den;
    const s = (a[0] * d[1] - a[1] * d[0]) / den;
    if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && t > best) best = t;
  }
  return best;
}
