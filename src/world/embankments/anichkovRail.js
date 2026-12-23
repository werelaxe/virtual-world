/**
 * The cast-iron railing of Anichkov Bridge (after Schinkel's Palace Bridge in Berlin; landmarks.md 3.23), one bay for
 * patterns.js: two panels between flat pilasters, the first with the pair of seahorses holding a trident, the second
 * with the pair of mermaids holding a shell, as they alternate along the bridge. Every panel is pierced inside a border
 * of meander with a rosette in each corner; under it a plinth, over it a broad handrail.
 *
 * The figures are sculpted in clay (scripts/horse-tamers/groups/rail-*.js, cast by scripts/horse-tamers/rail.mjs into
 * anichkovRail.mesh.js), in two levels: `close` for the bays a walker stands at, a light one for the rest. The trident, the
 * shell and the rosettes are built here, in the pixels of the two photographs all of it was read from: x 251, y 148 is the
 * middle of the window, `S` metres a pixel. Everything is the same on both sides. DOM-free.
 */
import { decodeSculpt, fromBase64 } from '../landmark/sculptFormat.js';
import * as CAST from './anichkovRail.mesh.js';

const PI = Math.PI;
const S = 0.0034;
/** The figures stand out of the plane of the frame, but not as deep as they are wide. */
const FLAT = 0.62;

/** One key of the meander, from one post to the next: [along, across]; the light one draws the double step in its middle as one. */
const KEY_CLOSE = [[0, 0.03], [0, 0.9], [0.71, 0.9], [0.71, 0.4], [0.43, 0.4], [0.43, 0.61], [0.2, 0.61], [0.2, 0.1], [1, 0.1]];
const KEY_LIGHT = [[0, 0.03], [0, 0.9], [0.71, 0.9], [0.71, 0.5], [0.2, 0.5], [0.2, 0.1], [1, 0.1]];

/** Catmull-Rom through [x, y, r] points, `sub` pieces between two. */
function smooth(pts, sub) {
  const at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  const out = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (let j = 1; j <= sub; j++) {
      const t = j / sub;
      out.push([0, 1, 2].map((k) => (k === 2 ? b[2] + (c[2] - b[2]) * t : 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))));
    }
  }
  return out;
}

/** A mesh in picture pixels (x right, y down, z to the viewer), turned into metres of the bay by `place`. */
class Cast {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.idx = [];
  }

  vert(x, y, z, nx, ny, nz) {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.pos.push(x, y, z);
    this.nor.push(nx / l, ny / l, nz / l);
    return this.pos.length / 3 - 1;
  }

  tri(a, b, c) {
    // the winding follows the normals, so that nothing here has to think about it
    const P = this.pos, N = this.nor, u = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), v = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    let d = 0;
    for (let k = 0; k < 3; k++) d += n[k] * (N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k]);
    if (Math.hypot(n[0], n[1], n[2]) < 1e-9) return;
    if (d >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  /** A limb: a tube along [x, y, radius] points, round-ended. */
  tube(pts, o = {}) {
    const n = o.n || 6, P = smooth(pts, o.sub || 2), flat = o.flat || FLAT, z = o.z || 0;
    let prev = null;
    P.forEach((p, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, ring = [];
      for (let k = 0; k < n; k++) {
        const c = Math.cos((k / n) * 2 * PI), s = Math.sin((k / n) * 2 * PI);
        ring.push(this.vert(p[0] - ty * p[2] * c, p[1] + tx * p[2] * c, z + p[2] * flat * s, -ty * c * flat, tx * c * flat, s));
      }
      if (prev) for (let k = 0; k < n; k++) { const m = (k + 1) % n; this.tri(prev[k], prev[m], ring[m]); this.tri(prev[k], ring[m], ring[k]); }
      if (i === 0 || i === P.length - 1) {
        const e = i === 0 ? -0.6 : 0.6, tip = this.vert(p[0] + tx * p[2] * e, p[1] + ty * p[2] * e, z, tx * e, ty * e, 0);
        for (let k = 0; k < n; k++) this.tri(tip, ring[k], ring[(k + 1) % n]);
      }
      prev = ring;
    });
  }

  /** A flat bar of iron `z` thick to each side: the convex outline `P` with square edges. */
  plate(P, z) {
    const mx = P.reduce((q, p) => q + p[0], 0) / P.length, my = P.reduce((q, p) => q + p[1], 0) / P.length;
    for (const s of [1, -1]) { const v = P.map(([x, y]) => this.vert(x, y, s * z, 0, 0, s)); for (let i = 2; i < v.length; i++) this.tri(v[0], v[i - 1], v[i]); }
    P.forEach(([x0, y0], i) => {
      const [x1, y1] = P[(i + 1) % P.length];
      let nx = y1 - y0, ny = x0 - x1;
      if (nx * ((x0 + x1) / 2 - mx) + ny * ((y0 + y1) / 2 - my) < 0) { nx = -nx; ny = -ny; }
      const v = [[x0, y0, z], [x1, y1, z], [x1, y1, -z], [x0, y0, -z]].map((q) => this.vert(...q, nx, ny, 0));
      this.tri(v[0], v[1], v[2]);
      this.tri(v[0], v[2], v[3]);
    });
  }

  ball(x, y, rx, ry, rz, z = 0, n = 8, m = 4) {
    let prev = null;
    for (let j = 0; j <= m; j++) {
      const b = (j / m) * PI, ring = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * PI, nx = Math.sin(b) * Math.cos(a), nz = Math.sin(b) * Math.sin(a), ny = Math.cos(b);
        ring.push(this.vert(x + rx * nx, y + ry * ny, z + rz * nz, nx / rx, ny / ry, nz / rz));
      }
      if (prev) for (let k = 0; k < n; k++) { const q = (k + 1) % n; this.tri(prev[k], prev[q], ring[q]); this.tri(prev[k], ring[q], ring[k]); }
      prev = ring;
    }
  }

  /** A ribbed fan on both sides: rim points round (x, y) from angle a0 to a1, the ribs raised. */
  fan(x, y, r0, r1, a0, a1, ribs, h) {
    for (const s of [1, -1]) {
      const hub = this.vert(x, y, s * h * 0.7, 0, 0, s), rim = [];
      for (let k = 0; k <= ribs * 2; k++) {
        const a = a0 + ((a1 - a0) * k) / (ribs * 2), up = k % 2, r = up ? r1 : r0, t = up ? 0 : k % 4 ? 1.1 : -1.1;
        rim.push(this.vert(x + Math.cos(a) * r, y + Math.sin(a) * r, s * h * (up ? 1 : 0.3), -Math.sin(a) * t, Math.cos(a) * t, s));
      }
      for (let k = 0; k < ribs * 2; k++) this.tri(hub, rim[k], rim[k + 1]);
    }
  }

  /**
   * A dish of `n` flutes round (x, y) on both sides, from the ellipse `[rx, ry, z]` `inner` to `outer`, angle a0 to a1: broad
   * ribs, between them slots `deep` that the outer rim closes, the edge scalloped.
   */
  flutes(x, y, inner, outer, a0, a1, n, deep) {
    const da = (a1 - a0) / n;
    for (const s of [1, -1]) {
      // t: 0 at the inner ellipse, 1 at the outer
      const at = (a, t, z, out = 1) => { const q = (k) => inner[k] + (outer[k] - inner[k]) * t; return [x + Math.cos(a) * q(0) * out, y + Math.sin(a) * q(1) * out, s * (q(2) + z)]; };
      const quad = (P, N) => { const v = P.map((p, i) => this.vert(...p, ...(N[i] || N[0]))); this.tri(v[0], v[1], v[2]); this.tri(v[0], v[2], v[3]); };
      const lean = (a, t) => [-Math.sin(a) * t, Math.cos(a) * t, s], w = 0.3;
      for (let k = 0; k < n; k++) {
        const a = a0 + (k + 0.5) * da, l = a - w * da, r = a + w * da, e = r + (1 - 2 * w) * da, side = (q) => [[-Math.sin(q), Math.cos(q), 0.2 * s]];
        // the rib, a little round, to its scallop
        quad([at(l, 0, -0.3), at(a, 0, 0.3), at(a, 1, 0.3, 1.02), at(l, 1, -0.3, 0.985)], [lean(l, -0.5), lean(a, 0), lean(a, 0), lean(l, -0.5)]);
        quad([at(a, 0, 0.3), at(r, 0, -0.3), at(r, 1, -0.3, 0.985), at(a, 1, 0.3, 1.02)], [lean(a, 0), lean(r, 0.5), lean(r, 0.5), lean(a, 0)]);
        if (k === n - 1) continue;
        const f = 0.84;
        quad([at(r, f, -0.3), at(e, f, -0.3), at(e, 1, -0.3, 0.985), at(r, 1, -0.3, 0.985)], [[0, 0, s]]);
        quad([at(r, 0.04, -deep), at(e, 0.04, -deep), at(e, f, -deep), at(r, f, -deep)], [[0, 0, s]]);
        quad([at(r, 0, -0.3), at(r, f, -0.3), at(r, f, -deep), at(r, 0.04, -deep)], side(r));
        quad([at(e, 0, -0.3), at(e, f, -0.3), at(e, f, -deep), at(e, 0.04, -deep)], side(e).map((q) => [-q[0], -q[1], q[2]]));
        quad([at(r, f, -0.3), at(e, f, -0.3), at(e, f, -deep), at(r, f, -deep)], [[-Math.cos((r + e) / 2), -Math.sin((r + e) / 2), 0.2 * s]]);
      }
      // the lip: over the edge to the middle plane
      if (s > 0) for (let k = 0; k < n * 2; k++) {
        const p = a0 + (k / (n * 2)) * (a1 - a0), q = p + da / 2, m = (v) => [Math.cos(v), Math.sin(v), 0], z = outer[2] - 0.3;
        const P = (v, h) => [x + Math.cos(v) * outer[0], y + Math.sin(v) * outer[1], h];
        quad([P(p, z), P(q, z), P(q, -z), P(p, -z)], [m(p), m(q), m(q), m(p)]);
      }
    }
  }

  /** As a primitive of patterns.js: pixels to metres about the middle (cx, cy) of the window, mirrored when `mx` is -1. */
  place(cx, cy, mx) {
    const pos = this.pos.map((v, i) => (i % 3 === 0 ? cx + mx * (v - 251) * S : i % 3 === 1 ? cy - (v - 148) * S : v * S));
    const nor = this.nor.map((v, i) => (i % 3 === 0 ? v * mx : i % 3 === 1 ? -v : v));
    const idx = mx > 0 ? [] : this.idx.slice();
    // the picture's y runs down, so the unmirrored figure is the one whose winding turns over
    if (mx > 0) for (let k = 0; k < this.idx.length; k += 3) idx.push(this.idx[k], this.idx[k + 2], this.idx[k + 1]);
    return ['m', pos, nor, idx];
  }
}

const cast = new Map();
/**
 * A sculpted figure as primitives of patterns.js: the half towards the viewer and its mirror behind, in the window whose
 * middle is (cx, cy); `mx` -1 is the other one of the pair.
 */
function figure(name, cx, cy, mx) {
  let m = cast.get(name);
  if (!m) cast.set(name, (m = decodeSculpt(fromBase64(CAST[name]))));
  const sill = cy - 58 * S, out = [];
  for (const mz of [1, -1]) {
    const pos = new Array(m.pos.length), nor = new Array(m.pos.length), idx = Array.from(m.idx);
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = cx + mx * m.pos[i];
      pos[i + 1] = sill + m.pos[i + 1];
      pos[i + 2] = mz * m.pos[i + 2];
      nor[i] = mx * m.nrm[i];
      nor[i + 1] = m.nrm[i + 1];
      nor[i + 2] = mz * m.nrm[i + 2];
    }
    if (mx * mz < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    out.push(['m', pos, nor, idx]);
  }
  return out;
}

function trident() {
  const c = new Cast();
  c.plate([[247.2, 204], [247.2, 130], [253.8, 130], [253.8, 204]], 4);
  // the yoke, wider below, and the three prongs with barbs
  c.plate([[226.8, 133.6], [230.2, 124.6], [271.8, 124.6], [275.2, 133.6]], 4.6);
  for (const [x, w, b] of [[233.2, 2.9, 4.8], [250.5, 3.5, 7.3], [268.8, 2.9, 4.8]]) {
    c.plate([[x - w, 125], [x - w, 100], [x + w, 100], [x + w, 125]], 4);
    c.plate([[x - w, 101.5], [x - b, 97.6], [x - b + 1.4, 94], [x + b - 1.4, 94], [x + b, 97.6], [x + w, 101.5]], 4.5);
  }
  return c;
}

/** The shell the mermaids lift: two tiers of flutes, the small one out of the bowl of the great one, on a hinge rolled up at both ends. */
function shell(close) {
  const c = new Cast(), hinge = (z, r) => c.tube([[235, 129.5, r * 1.1], [243, 130, r], [259, 130, r], [267, 129.5, r * 1.1]], { sub: 1, n: 8, z, flat: 0.8 });
  if (!close) {
    c.fan(251, 130, 28, 33, -PI * 1.13, PI * 0.13, 11, 7);
    hinge(0, 9);
    return c;
  }
  c.flutes(251, 127, [14, 11, 4], [30.5, 33, 7.5], -PI * 1.16, PI * 0.16, 15, 3.4);
  c.flutes(251, 127.5, [4, 1.2, 5], [17.5, 16.5, 8.6], -PI, 0, 9, 3);
  for (const s of [1, -1]) {
    hinge(s * 5.5, 4.6);
    // the hand that holds it: four fingers bent over the hinge
    for (let k = 0; k < 4; k++) c.tube([[245.6 + k * 3.1, 124.6, 1.3], [247.6 + k * 3.1, 128, 1.6], [247.8 + k * 2.8, 132, 1.5], [246.6 + k * 2.5, 135.4, 1.3]], { sub: 2, n: 5, z: s * 9.6, flat: 1.1 });
    // the rolls: a ring with an eye in it
    for (const x of [235, 267]) {
      let was = null;
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * 2 * PI, u = Math.cos(a), v = Math.sin(a), ring = [[5.6, 6.5, 1], [4.6, 10.6, 0.5], [3.2, 10.8, -0.5], [2.4, 8.6, -1]].map(([r, z, n]) => c.vert(x + u * r, 129.5 + v * r, s * z, u * n, v * n, s * 0.7));
        if (was) for (let q = 0; q < 3; q++) { c.tri(was[q], ring[q], ring[q + 1]); c.tri(was[q], ring[q + 1], was[q + 1]); }
        was = ring;
      }
      c.ball(x, 129.5, 2.5, 2.5, 2.2, s * 8.6, 6, 3);
    }
  }
  return c;
}

/** A flower of twelve round petals about a button, on both faces. */
function rosette(close) {
  const c = new Cast(), n = 12, m = 0.84, at = (a, r, z, t, o) => c.vert(251 + Math.cos(a) * r * m, 148 + Math.sin(a) * r * m, z, -Math.sin(a) * t + Math.cos(a) * o, Math.cos(a) * t + Math.sin(a) * o, z > 0 ? 1 : -1);
  for (const s of [1, -1]) {
    const hub = c.vert(251, 148, s * 11, 0, 0, s);
    for (let k = 0; k < n; k++) {
      const a = (k * 2 * PI) / n, d = PI / n;
      if (!close) { c.tri(hub, at(a - d, 10.5, s * 6, -0.9, 0.3), at(a, 11.5, s * 8.5, 0, 0.5)); c.tri(hub, at(a, 11.5, s * 8.5, 0, 0.5), at(a + d, 10.5, s * 6, 0.9, 0.3)); continue; }
      const root = at(a, 3.2, s * 8, 0, -0.3), top = at(a, 8.6, s * 10, 0, 0.1), tip = at(a, 11.8, s * 7.6, 0, 1.2);
      for (const q of [1, -1]) {
        const foot = at(a + q * d * 0.8, 3.4, s * 6.4, q, -0.2), wide = at(a + q * d * 0.93, 9, s * 6.6, q * 1.3, 0.1), end = at(a + q * d * 0.62, 11.2, s * 6.8, q * 0.8, 1);
        c.tri(root, foot, wide); c.tri(root, wide, top); c.tri(top, wide, end); c.tri(top, end, tip);
      }
    }
    if (close) c.ball(251, 148, 2.7, 2.7, 2.4, s * 9, 8, 4);
  }
  return c;
}

/**
 * @param {number} L length of the bay (two panels) @param {number} H height of the iron
 * @param {boolean} [close] the figures as a walker at the rail sees them
 * @returns {Array[]} primitives of patterns.js: bars `b` and meshes `m`
 */
export function anichkovRail(L, H, close = false) {
  const p = [], W = L / 2, bar = (x0, y0, x1, y1, w, d) => p.push(['b', x0, y0, x1, y1, w, d]), cy = 0.565;
  // plinth and handrail, unbroken along the bridge
  bar(0, 0.035, L, 0.035, 0.07, 0.15);
  bar(0, 0.135, L, 0.135, 0.13, 0.085);
  bar(0, 0.213, L, 0.213, 0.026, 0.12);
  bar(0, H - 0.135, L, H - 0.135, 0.03, 0.115);
  bar(0, H - 0.1, L, H - 0.1, 0.04, 0.085);
  bar(0, H - 0.04, L, H - 0.04, 0.08, 0.17);
  const level = close ? 'close' : 'light', kinds = [['seahorse', trident()], ['mermaid', shell(close)]], rose = rosette(close);
  const KEY = close ? KEY_CLOSE : KEY_LIGHT;
  // half sizes: the frame, the band of meander, the window
  const FX = W / 2 - 0.075, FY = 0.33, LIP = 0.02, BAND = 0.068, IN = 0.04;
  const y0 = 0.226, y1 = H - 0.15;
  for (let q = 0; q < 2; q++) {
    const cx = W * (q + 0.5);
    for (const s of [1, -1]) {
      // the pilaster and the plate beside the frame, the lips of the frame, the ledge round the window
      const xp = cx + s * (W / 2 - 0.0375);
      bar(xp, y0, xp, y1, 0.075, 0.07);
      bar(cx + s * (W / 2 - 0.02), y0, cx + s * (W / 2 - 0.02), y1, 0.04, 0.12);
      bar(cx + s * (FX - LIP / 2), cy - FY, cx + s * (FX - LIP / 2), cy + FY, LIP, 0.07);
      bar(cx - FX, cy + s * (FY - LIP / 2), cx + FX, cy + s * (FY - LIP / 2), LIP, 0.07);
      const wx = FX - LIP - BAND - IN / 2, wy = FY - LIP - BAND - IN / 2;
      bar(cx + s * wx, cy - wy - IN / 2, cx + s * wx, cy + wy + IN / 2, IN, 0.075);
      bar(cx - wx, cy + s * wy, cx + wx, cy + s * wy, IN, 0.075);
      for (const t of [1, -1]) {
        const rx = cx + s * (FX - LIP - BAND / 2), ry = cy + t * (FY - LIP - BAND / 2);
        bar(rx - BAND / 2, ry, rx + BAND / 2, ry, BAND, 0.04);
        p.push(rose.place(rx, ry, 1));
      }
      // the meander: along the band u, across it v (0 at the window, 1 at the lip), one line that turns back on itself
      const run = (ax, ay, ux, uy, vx, vy, len) => {
        const n = Math.round(len / 0.1), k = len / n;
        for (let i = 0; i < n; i++) {
          let was = null;
          for (const [u, v] of KEY) {
            const q = [ax + ux * (i + u) * k + vx * v * BAND, ay + uy * (i + u) * k + vy * v * BAND];
            if (was) {
              // every stroke runs half its width on, so that the corners are full
              const l = Math.hypot(q[0] - was[0], q[1] - was[1]), ex = ((q[0] - was[0]) / l) * 0.007, ey = ((q[1] - was[1]) / l) * 0.007;
              bar(was[0] - ex, was[1] - ey, q[0] + ex, q[1] + ey, 0.014, 0.036);
            }
            was = q;
          }
        }
      };
      const hx = FX - LIP - BAND, hy = FY - LIP - BAND;
      run(cx - s * hx, cy + s * hy, s, 0, 0, s, 2 * hx);
      run(cx + s * hx, cy + s * hy, 0, -s, s, 0, 2 * hy);
    }
    const [one, middle] = kinds[q];
    for (const s of [1, -1]) p.push(...figure(`${one}_${level}`, cx, cy, s));
    p.push(middle.place(cx, cy, 1));
    // the lines between the frame and the bands above and below
    bar(cx - W / 2, (cy + FY + y1) / 2, cx + W / 2, (cy + FY + y1) / 2, Math.max(0.004, y1 - cy - FY), 0.06);
    bar(cx - W / 2, (cy - FY + y0) / 2, cx + W / 2, (cy - FY + y0) / 2, Math.max(0.004, cy - FY - y0), 0.06);
  }
  return p;
}
