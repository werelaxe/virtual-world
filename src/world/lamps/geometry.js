/**
 * Geometry of the lamp catalogue (catalog.js): lathe posts, swept arms and scrolls, globes and lanterns, built as
 * triangle soups (position, normal, surface code per vertex) at two levels of detail, then packed into float
 * textures for the batch renderer (batch.js fetches vertex `gl_VertexID` of an instance's type, as the vehicle
 * batch does). Pure and DOM-free: built once in a worker (`lamps.models`), tested in node.
 *
 * Shapes follow street.md 6.2: the Nevsky post (cast base 1.6 high, octagonal plinth 0.55 wide, fluted bell,
 * tapering shaft, collar at 3.0, crossbar with two S-scrolled arms 1.1 m out, spike finial at 9.6, pendant opal
 * globes Ø 0.48 at 8.5), the crook (swan neck of radius 0.7, globe 1.2 m out, top at 9.3), the Field of Mars
 * torchère, the park hexagon lantern, the 1950s globe post, the wall bracket, the cable pendant, the modern mast,
 * the wire pole with a lamp, the Soviet concrete mast, the wall flood, the anchor plate and the plain wire pole.
 */
import { TYPE, TYPE_COUNT, MAT } from './catalog.js';

const TAU = Math.PI * 2;

/** Growing triangle soup. */
export class Soup {
  constructor() {
    /** @type {number[]} */ this.p = [];
    /** @type {number[]} */ this.n = [];
    /** @type {number[]} */ this.c = [];
  }

  get tris() {
    return this.c.length / 3;
  }

  /**
   * One triangle with per-vertex normals. The winding is fixed so that the face is counter-clockwise seen from
   * the side the normals point to.
   */
  triN(a, b, c, na, nb, nc, code) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const gx = uy * vz - uz * vy;
    const gy = uz * vx - ux * vz;
    const gz = ux * vy - uy * vx;
    if (gx * gx + gy * gy + gz * gz < 1e-14) return;
    const sx = na[0] + nb[0] + nc[0];
    const sy = na[1] + nb[1] + nc[1];
    const sz = na[2] + nb[2] + nc[2];
    if (gx * sx + gy * sy + gz * sz < 0) {
      const t = b;
      b = c;
      c = t;
      const tn = nb;
      nb = nc;
      nc = tn;
    }
    this._v(a, na, code);
    this._v(b, nb, code);
    this._v(c, nc, code);
  }

  /** Flat triangle facing `out` (a rough outward direction). */
  triF(a, b, c, out, code) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-7) return;
    nx /= l;
    ny /= l;
    nz /= l;
    if (nx * out[0] + ny * out[1] + nz * out[2] < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const n = [nx, ny, nz];
    this.triN(a, b, c, n, n, n, code);
  }

  _v(p, n, code) {
    this.p.push(p[0], p[1], p[2]);
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    this.n.push(n[0] / l, n[1] / l, n[2] / l);
    this.c.push(code);
  }

  /** Append another soup moved by `(dx, dy, dz)`. */
  add(other, dx = 0, dy = 0, dz = 0) {
    for (let i = 0; i < other.p.length; i += 3) this.p.push(other.p[i] + dx, other.p[i + 1] + dy, other.p[i + 2] + dz);
    for (let i = 0; i < other.n.length; i++) this.n.push(other.n[i]);
    for (let i = 0; i < other.c.length; i++) this.c.push(other.c[i]);
  }

  /** Mirror a copy of this soup across the plane z = 0 and append it (winding fixed by `triN`). */
  mirrorZ() {
    const n = this.c.length;
    for (let v = 0; v < n; v += 3) {
      const P = (k) => [this.p[(v + k) * 3], this.p[(v + k) * 3 + 1], -this.p[(v + k) * 3 + 2]];
      const N = (k) => [this.n[(v + k) * 3], this.n[(v + k) * 3 + 1], -this.n[(v + k) * 3 + 2]];
      this.triN(P(0), P(1), P(2), N(0), N(1), N(2), this.c[v]);
    }
  }

  /** Bounding box `[minX, minY, minZ, maxX, maxY, maxZ]`. */
  bounds() {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < this.p.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        b[k] = Math.min(b[k], this.p[i + k]);
        b[k + 3] = Math.max(b[k + 3], this.p[i + k]);
      }
    }
    return b;
  }
}

/* ------------------------------------------------------------------------------------------- primitives */

/**
 * Surface of revolution about a vertical axis through `(cx, cz)`.
 * @param {Soup} s
 * @param {number[][]} prof `[r, y]` from the bottom up; r 0 closes the surface on the axis
 * @param {number} sides
 * @param {number} code
 * @param {Object} [o]
 * @param {number} [o.cx] @param {number} [o.cz] @param {number} [o.cy] axis offset
 * @param {boolean} [o.flat] faceted around (octagonal plinths, hexagonal lanterns)
 * @param {number} [o.rot] start angle, radians
 * @param {boolean} [o.capTop] @param {boolean} [o.capBottom] close the ends with a flat disc
 * @param {number[]} [o.codes] a code per profile segment (overrides `code`)
 */
export function lathe(s, prof, sides, code, o = {}) {
  const cx = o.cx || 0;
  const cy = o.cy || 0;
  const cz = o.cz || 0;
  const rot = o.rot || 0;
  const P = (r, y, a) => [cx + r * Math.cos(a), cy + y, cz + r * Math.sin(a)];
  for (let k = 0; k + 1 < prof.length; k++) {
    const [r0, y0] = prof[k];
    const [r1, y1] = prof[k + 1];
    const dr = r1 - r0;
    const dy = y1 - y0;
    const len = Math.hypot(dr, dy);
    if (len < 1e-6) continue;
    // normal of the profile segment in the (r, y) plane
    const nr = dy / len;
    const ny = -dr / len;
    const cd = o.codes ? o.codes[k] : code;
    for (let i = 0; i < sides; i++) {
      const a0 = rot + (i / sides) * TAU;
      const a1 = rot + ((i + 1) / sides) * TAU;
      const am = (a0 + a1) / 2;
      const n0 = o.flat ? [nr * Math.cos(am), ny, nr * Math.sin(am)] : [nr * Math.cos(a0), ny, nr * Math.sin(a0)];
      const n1 = o.flat ? n0 : [nr * Math.cos(a1), ny, nr * Math.sin(a1)];
      const p00 = P(r0, y0, a0);
      const p01 = P(r0, y0, a1);
      const p10 = P(r1, y1, a0);
      const p11 = P(r1, y1, a1);
      if (r0 > 1e-6) s.triN(p00, p10, p01, n0, n0, n1, cd);
      if (r1 > 1e-6) s.triN(p01, p10, p11, n1, n0, n1, cd);
    }
  }
  const disc = (r, y, up) => {
    if (r < 1e-6) return;
    const n = [0, up ? 1 : -1, 0];
    const c = [cx, cy + y, cz];
    for (let i = 0; i < sides; i++) {
      const a0 = rot + (i / sides) * TAU;
      const a1 = rot + ((i + 1) / sides) * TAU;
      s.triN(c, P(r, y, a0), P(r, y, a1), n, n, n, code);
    }
  };
  if (o.capTop) disc(prof[prof.length - 1][0], prof[prof.length - 1][1], true);
  if (o.capBottom) disc(prof[0][0], prof[0][1], false);
}

/** UV sphere. */
export function sphere(s, cx, cy, cz, r, segU, segV, code, squashY = 1) {
  const pt = (u, v) => {
    const th = (u / segU) * TAU;
    const ph = (v / segV) * Math.PI;
    const n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
    return { p: [cx + r * n[0], cy + r * squashY * n[1], cz + r * n[2]], n: [n[0], n[1] / squashY, n[2]] };
  };
  for (let v = 0; v < segV; v++) {
    for (let u = 0; u < segU; u++) {
      const a = pt(u, v);
      const b = pt(u + 1, v);
      const c = pt(u, v + 1);
      const d = pt(u + 1, v + 1);
      if (v > 0) s.triN(a.p, c.p, b.p, a.n, c.n, b.n, code);
      if (v < segV - 1) s.triN(b.p, c.p, d.p, b.n, c.n, d.n, code);
    }
  }
}

/**
 * Tube swept along a path. Frames use `ref` as the normal of the plane the path mostly lies in (default +X, for
 * arms that lie in the y-z plane of a lamp).
 * @param {Soup} s
 * @param {number[][]} path points `[x, y, z]`
 * @param {number|number[]} radius one value or one per point
 * @param {number} sides
 * @param {number} code
 * @param {Object} [o] `{ref, capStart, capEnd}`
 */
export function tube(s, path, radius, sides, code, o = {}) {
  const ref = o.ref || [1, 0, 0];
  const n = path.length;
  if (n < 2) return;
  const rings = [];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n - 1, i + 1)];
    let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const tl = Math.hypot(t[0], t[1], t[2]) || 1;
    t = [t[0] / tl, t[1] / tl, t[2] / tl];
    let side = cross(t, ref);
    let sl = Math.hypot(side[0], side[1], side[2]);
    if (sl < 0.2) {
      side = cross(t, [0, 0, 1]);
      sl = Math.hypot(side[0], side[1], side[2]) || 1;
    }
    side = [side[0] / sl, side[1] / sl, side[2] / sl];
    const up = cross(side, t);
    const r = Array.isArray(radius) ? radius[i] : radius;
    const ring = [];
    for (let k = 0; k <= sides; k++) {
      const th = (k / sides) * TAU;
      const nn = [side[0] * Math.cos(th) + up[0] * Math.sin(th), side[1] * Math.cos(th) + up[1] * Math.sin(th), side[2] * Math.cos(th) + up[2] * Math.sin(th)];
      ring.push({ p: [path[i][0] + nn[0] * r, path[i][1] + nn[1] * r, path[i][2] + nn[2] * r], n: nn });
    }
    rings.push({ ring, t, c: path[i] });
  }
  for (let i = 0; i + 1 < n; i++) {
    const A = rings[i].ring;
    const B = rings[i + 1].ring;
    for (let k = 0; k < sides; k++) {
      s.triN(A[k].p, B[k].p, A[k + 1].p, A[k].n, B[k].n, A[k + 1].n, code);
      s.triN(A[k + 1].p, B[k].p, B[k + 1].p, A[k + 1].n, B[k].n, B[k + 1].n, code);
    }
  }
  const cap = (R, dir) => {
    const nn = [R.t[0] * dir, R.t[1] * dir, R.t[2] * dir];
    for (let k = 0; k < sides; k++) s.triN(R.c, R.ring[k].p, R.ring[k + 1].p, nn, nn, nn, code);
  };
  if (o.capStart) cap(rings[0], -1);
  if (o.capEnd) cap(rings[n - 1], 1);
}

/** Axis-aligned box. */
export function box(s, cx, cy, cz, hx, hy, hz, code) {
  const c = [cx, cy, cz];
  const corners = [];
  for (let i = 0; i < 8; i++) corners.push([cx + (i & 1 ? hx : -hx), cy + (i & 2 ? hy : -hy), cz + (i & 4 ? hz : -hz)]);
  const faces = [
    [0, 2, 6, 4, [-1, 0, 0]],
    [1, 5, 7, 3, [1, 0, 0]],
    [0, 4, 5, 1, [0, -1, 0]],
    [2, 3, 7, 6, [0, 1, 0]],
    [0, 1, 3, 2, [0, 0, -1]],
    [4, 6, 7, 5, [0, 0, 1]],
  ];
  for (const [a, b, d, e, n] of faces) {
    s.triN(corners[a], corners[b], corners[d], n, n, n, code);
    s.triN(corners[a], corners[d], corners[e], n, n, n, code);
  }
  void c;
}

/** Box turned about the vertical axis by `rot` radians (around its own centre). */
export function boxRot(s, cx, cy, cz, hx, hy, hz, rot, code) {
  const t = new Soup();
  box(t, 0, 0, 0, hx, hy, hz, code);
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  for (let i = 0; i < t.p.length; i += 3) {
    const x = t.p[i];
    const z = t.p[i + 2];
    t.p[i] = cx + x * c - z * sn;
    t.p[i + 1] += cy;
    t.p[i + 2] = cz + x * sn + z * c;
    const nx = t.n[i];
    const nz = t.n[i + 2];
    t.n[i] = nx * c - nz * sn;
    t.n[i + 2] = nx * sn + nz * c;
  }
  s.add(t);
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** Points of a circular arc in the y-z plane (x = 0): centre `(cy, cz)`, radius `r`, angles from +z towards +y. */
export function arcYZ(cy, cz, r, a0, a1, steps) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    out.push([0, cy + r * Math.sin(a), cz + r * Math.cos(a)]);
  }
  return out;
}

/** A flat scroll (spiral) in the y-z plane ending at its centre side: start point, centre, turns. */
export function spiralYZ(cy, cz, r0, r1, a0, turns, steps) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + turns * TAU * t;
    const r = r0 + (r1 - r0) * t;
    out.push([0, cy + r * Math.sin(a), cz + r * Math.cos(a)]);
  }
  return out;
}

/* ---------------------------------------------------------------------------------------------- parts */

/** The cast base and shaft shared by L1 and L2 (street.md 6.2), up to `top`. */
function castPost(s, top, near) {
  if (near) {
    // octagonal plinth 0.55 wide with a chamfered top
    lathe(s, [[0.3, 0], [0.3, 0.3], [0.255, 0.36], [0.24, 0.44]], 8, MAT.IRON, { flat: true, rot: Math.PI / 8, capTop: false });
    // the fluted bell tapering to 0.22
    lathe(s, [[0.24, 0.44], [0.235, 0.62], [0.205, 0.88], [0.16, 1.16], [0.125, 1.4], [0.112, 1.5]], 12, MAT.FLUTED);
    // ring at the top of the cast base
    lathe(s, [[0.112, 1.5], [0.14, 1.52], [0.14, 1.6], [0.105, 1.64]], 10, MAT.IRON);
    // plain tapering shaft with the collar at 3.0
    lathe(s, [[0.105, 1.64], [0.098, 2.92]], 10, MAT.IRON);
    lathe(s, [[0.098, 2.92], [0.125, 2.96], [0.125, 3.06], [0.095, 3.1]], 10, MAT.IRON);
    lathe(s, [[0.095, 3.1], [0.07, top]], 10, MAT.IRON);
  } else {
    lathe(s, [[0.29, 0], [0.24, 0.5], [0.13, 1.45], [0.1, 1.62], [0.07, top]], 5, MAT.IRON, { flat: false });
  }
}

/** A pendant opal globe of diameter 0.48 hanging from `(0, yTop, z)` with its centre at `(0, yc, z)`. */
function pendantGlobe(s, yTop, yc, z, near) {
  const r = 0.24;
  if (near) {
    tube(s, [[0, yTop, z], [0, yc + r + 0.1, z]], 0.014, 4, MAT.IRON);
    lathe(s, [[0.03, yc + r + 0.12], [0.13, yc + r + 0.02], [0.0, yc + r - 0.01]], 10, MAT.IRON, { cz: z });
    sphere(s, 0, yc, z, r, 12, 8, MAT.OPAL);
  } else {
    tube(s, [[0, yTop, z], [0, yc + r, z]], 0.02, 3, MAT.IRON);
    sphere(s, 0, yc, z, r, 5, 3, MAT.OPAL);
  }
}

/** An upright opal globe sitting on a socket whose top is at `y0`. */
function uprightGlobe(s, x, y0, z, r, near) {
  if (near) {
    lathe(s, [[0.035, y0 - 0.1], [0.07, y0 - 0.03], [0.075, y0]], 8, MAT.IRON, { cx: x, cz: z, capTop: true });
    sphere(s, x, y0 + r * 0.95, z, r, 12, 8, MAT.OPAL);
  } else {
    sphere(s, x, y0 + r * 0.95, z, r, 4, 3, MAT.OPAL);
  }
}

/** A flat LED head 0.7 long (along +z), 0.3 wide, 0.1 thick, centred at `(0, y, z)`, tilted up by `tilt`. */
function ledHead(s, y, z, tilt, near) {
  const t = new Soup();
  box(t, 0, 0.02, 0, 0.15, 0.05, 0.36, MAT.HOUSING);
  box(t, 0, -0.034, 0.03, 0.12, 0.006, 0.26, MAT.LENS);
  if (near) box(t, 0, 0.075, -0.2, 0.06, 0.02, 0.12, MAT.HOUSING);
  const c = Math.cos(tilt);
  const sn = Math.sin(tilt);
  for (let i = 0; i < t.p.length; i += 3) {
    const yy = t.p[i + 1];
    const zz = t.p[i + 2];
    t.p[i + 1] = y + yy * c + zz * sn;
    t.p[i + 2] = z - yy * sn + zz * c;
    const ny = t.n[i + 1];
    const nz = t.n[i + 2];
    t.n[i + 1] = ny * c + nz * sn;
    t.n[i + 2] = -ny * sn + nz * c;
  }
  s.add(t);
}

/** An older rounded sodium "cobra" head centred at `(0, y, z)`: dark hood over an orange bowl. */
function sodiumHead(s, y, z, near) {
  const seg = near ? 12 : 6;
  const t = new Soup();
  // hood: a half ellipsoid stretched along z
  sphere(t, 0, 0, 0, 0.22, seg, near ? 6 : 3, MAT.STEEL, 0.45);
  // keep the upper half as the hood and the lower half as the bowl
  for (let i = 0; i < t.c.length; i++) if (t.p[i * 3 + 1] < -0.005) t.c[i] = MAT.BOWL;
  for (let i = 0; i < t.p.length; i += 3) {
    t.p[i + 2] *= 1.7;
    t.p[i] *= 0.95;
  }
  s.add(t, 0, y, z);
}

/* ------------------------------------------------------------------------------------------- the types */

function buildNevsky(near) {
  const s = new Soup();
  castPost(s, 9.0, near);
  // capital ring and the crossbar
  if (near) lathe(s, [[0.07, 8.92], [0.1, 8.96], [0.1, 9.04], [0.05, 9.08]], 10, MAT.IRON, { capTop: true });
  const arm = new Soup();
  if (near) {
    // crossbar half
    tube(arm, [[0, 9.0, 0], [0, 9.0, 0.32]], 0.032, 6, MAT.IRON);
    // the main arm: rises gently and swings out to 1.1 m, ending in a small curl
    const main = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      main.push([0, 9.0 + 0.16 * Math.sin(t * Math.PI * 0.9), 0.3 + 0.82 * t]);
    }
    tube(arm, main, 0.028, 6, MAT.IRON);
    tube(arm, spiralYZ(9.03, 1.12, 0.09, 0.02, Math.PI * 0.45, 0.85, 5), 0.018, 4, MAT.IRON);
    // the S-scroll under the arm, from the shaft up to the arm
    const sc = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      sc.push([0, 8.3 + 0.72 * t - 0.12 * Math.sin(t * TAU), 0.07 + 0.62 * t + 0.07 * Math.sin(t * Math.PI)]);
    }
    tube(arm, sc, 0.02, 5, MAT.IRON);
    tube(arm, spiralYZ(8.36, 0.17, 0.08, 0.015, Math.PI * 1.3, 0.9, 5), 0.016, 4, MAT.IRON);
    pendantGlobe(arm, 9.12, 8.5, 1.1, true);
  } else {
    tube(arm, [[0, 9.0, 0], [0, 9.12, 1.1]], 0.04, 3, MAT.IRON);
    pendantGlobe(arm, 9.12, 8.5, 1.1, false);
  }
  arm.mirrorZ();
  s.add(arm);
  // spike finial with a ball
  if (near) {
    sphere(s, 0, 9.15, 0, 0.055, 8, 5, MAT.IRON);
    lathe(s, [[0.035, 9.18], [0.0, 9.6]], 8, MAT.IRON);
  } else {
    lathe(s, [[0.04, 9.05], [0.0, 9.6]], 4, MAT.IRON);
  }
  return s;
}

function buildCrook(near) {
  const s = new Soup();
  castPost(s, 8.6, near);
  // swan neck of radius 0.7: from the shaft top over to the road side, the top at 9.3
  const neck = arcYZ(8.6, 0.7, 0.7, Math.PI, 0.12, near ? 11 : 4);
  const rad = neck.map((_, i) => 0.068 - (0.03 * i) / (neck.length - 1));
  tube(s, neck, rad, near ? 8 : 3, MAT.IRON);
  if (near) {
    // the small inward scroll at the end
    const end = neck[neck.length - 1];
    tube(s, spiralYZ(end[1] - 0.09, end[2] - 0.02, 0.09, 0.02, 0.3, -0.9, 6), 0.022, 5, MAT.IRON);
    // a decorative scroll in the crook
    tube(s, spiralYZ(8.75, 0.28, 0.16, 0.03, Math.PI * 0.95, -0.8, 7), 0.018, 5, MAT.IRON);
  }
  // the globe 1.2 m out, hanging 0.5 below the neck
  const a = Math.acos((1.2 - 0.7) / 0.7);
  const yTop = 8.6 + 0.7 * Math.sin(a);
  pendantGlobe(s, yTop, 8.25, 1.2, near);
  return s;
}

function buildTorch(near) {
  const s = new Soup();
  if (near) {
    // hollow octagonal cast-iron pedestal 1.1 high
    lathe(s, [[0.36, 0], [0.36, 0.12], [0.31, 0.16], [0.29, 0.9], [0.33, 0.96], [0.33, 1.06], [0.22, 1.1]], 8, MAT.IRON, { flat: true, rot: Math.PI / 8 });
    // Corinthian column: base, fluted shaft, flared capital
    lathe(s, [[0.2, 1.1], [0.2, 1.16], [0.15, 1.2], [0.14, 1.26]], 12, MAT.IRON);
    lathe(s, [[0.14, 1.26], [0.12, 3.62]], 16, MAT.FLUTED);
    lathe(s, [[0.12, 3.62], [0.15, 3.66], [0.17, 3.8], [0.22, 3.92], [0.26, 3.96], [0.26, 4.02], [0.2, 4.04]], 12, MAT.IRON, { capTop: true });
    // octagonal glazed lantern 0.55 across, 0.8 high, pyramidal roof
    lathe(s, [[0.2, 4.04], [0.28, 4.08]], 8, MAT.IRON, { flat: true, rot: Math.PI / 8 });
    lathe(s, [[0.24, 4.08], [0.29, 4.83]], 8, MAT.GLASS, { flat: true, rot: Math.PI / 8 });
    // frame posts of the lantern
    for (let k = 0; k < 8; k++) {
      const a = Math.PI / 8 + (k / 8) * TAU + Math.PI / 8;
      const ca = Math.cos(a - Math.PI / 8);
      const sa = Math.sin(a - Math.PI / 8);
      tube(s, [[0.245 * ca, 4.08, 0.245 * sa], [0.295 * ca, 4.83, 0.295 * sa]], 0.012, 3, MAT.IRON, { ref: [0, 0, 1] });
    }
    lathe(s, [[0.3, 4.83], [0.33, 4.86], [0.31, 4.9], [0.0, 5.18]], 8, MAT.IRON, { flat: true, rot: Math.PI / 8 });
    sphere(s, 0, 5.22, 0, 0.045, 6, 4, MAT.IRON);
    lathe(s, [[0.02, 5.26], [0, 5.35]], 6, MAT.IRON);
  } else {
    lathe(s, [[0.36, 0], [0.3, 1.1], [0.13, 1.15], [0.12, 4.0], [0.25, 4.05]], 6, MAT.IRON, { flat: true });
    lathe(s, [[0.25, 4.05], [0.29, 4.83]], 6, MAT.GLASS, { flat: true });
    lathe(s, [[0.31, 4.83], [0.0, 5.2]], 6, MAT.IRON, { flat: true });
  }
  return s;
}

function buildPark(near) {
  const s = new Soup();
  if (near) {
    // bell base 0.8 high
    lathe(s, [[0.17, 0], [0.17, 0.06], [0.15, 0.1], [0.135, 0.3], [0.1, 0.6], [0.08, 0.76], [0.095, 0.8], [0.07, 0.84]], 12, MAT.IRON);
    // slender fluted post
    lathe(s, [[0.07, 0.84], [0.06, 3.36]], 12, MAT.FLUTED);
    lathe(s, [[0.06, 3.36], [0.085, 3.4], [0.085, 3.46], [0.06, 3.5]], 10, MAT.IRON, { capTop: true });
    // the short ladder bar under the head
    tube(s, [[-0.25, 3.3, 0], [0.25, 3.3, 0]], 0.018, 5, MAT.IRON, { ref: [0, 0, 1], capStart: true, capEnd: true });
    // upright hexagonal lantern tapering downward, 0.40 across x 0.65 high
    lathe(s, [[0.06, 3.5], [0.13, 3.56]], 6, MAT.IRON, { flat: true });
    lathe(s, [[0.13, 3.56], [0.2, 4.15]], 6, MAT.GLASS, { flat: true });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      tube(s, [[0.133 * Math.cos(a), 3.56, 0.133 * Math.sin(a)], [0.205 * Math.cos(a), 4.15, 0.205 * Math.sin(a)]], 0.01, 3, MAT.IRON, { ref: [0, 0, 1] });
    }
    // crown and finial
    lathe(s, [[0.2, 4.15], [0.235, 4.18], [0.2, 4.22], [0.06, 4.33], [0.04, 4.36]], 6, MAT.IRON, { flat: true, capTop: true });
    sphere(s, 0, 4.4, 0, 0.035, 6, 4, MAT.IRON);
    lathe(s, [[0.015, 4.42], [0, 4.5]], 5, MAT.IRON);
  } else {
    lathe(s, [[0.16, 0], [0.09, 0.8], [0.06, 3.5], [0.13, 3.56]], 5, MAT.IRON);
    lathe(s, [[0.13, 3.56], [0.2, 4.15]], 6, MAT.GLASS, { flat: true });
    lathe(s, [[0.21, 4.15], [0.0, 4.4]], 6, MAT.IRON, { flat: true });
  }
  return s;
}

function globePostBase(s, top, near, rFoot = 0.2, rShaft = 0.1) {
  if (near) {
    // square moulded base
    lathe(s, [[0.3, 0], [0.3, 0.16], [0.26, 0.2], [0.24, 0.42], [0.2, 0.46]], 4, MAT.IRON, { flat: true, rot: Math.PI / 4 });
    lathe(s, [[rFoot, 0.46], [rFoot, 0.5], [rShaft + 0.02, 0.56], [rShaft, 0.6]], 12, MAT.IRON);
    lathe(s, [[rShaft, 0.6], [rShaft * 0.85, top - 0.12]], 16, MAT.FLUTED);
    lathe(s, [[rShaft * 0.85, top - 0.12], [rShaft * 1.25, top - 0.06], [rShaft * 1.25, top], [0.04, top + 0.02]], 10, MAT.IRON, { capTop: true });
  } else {
    lathe(s, [[0.28, 0], [0.24, 0.45], [rShaft, 0.6], [rShaft * 0.85, top]], 4, MAT.IRON, { rot: Math.PI / 4 });
  }
}

function buildGlobe(near) {
  const s = new Soup();
  globePostBase(s, 4.12, near);
  uprightGlobe(s, 0, 4.25, 0, 0.23, near);
  if (near) lathe(s, [[0.04, 4.12], [0.04, 4.25]], 8, MAT.IRON);
  return s;
}

function buildCluster(near) {
  const s = new Soup();
  globePostBase(s, 6.3, near, 0.24, 0.13);
  const H = 6.3;
  // four curved arms out to 0.78 m
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const arm = [];
    const n = near ? 6 : 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const r = 0.06 + 0.72 * t;
      arm.push([r * Math.cos(a), H - 0.25 + 0.3 * Math.sin(t * Math.PI * 0.5) + 0.1 * t, r * Math.sin(a)]);
    }
    tube(s, arm, near ? 0.025 : 0.035, near ? 5 : 3, MAT.IRON, { ref: [-Math.sin(a), 0, Math.cos(a)] });
    uprightGlobe(s, 0.78 * Math.cos(a), H + 0.13, 0.78 * Math.sin(a), 0.2, near);
  }
  if (near) lathe(s, [[0.05, H + 0.02], [0.04, H + 0.6]], 8, MAT.IRON);
  uprightGlobe(s, 0, H + 0.62, 0, 0.23, near);
  return s;
}

function buildWall(near) {
  const s = new Soup();
  if (near) {
    // the wall plate
    box(s, 0, -0.18, 0.012, 0.09, 0.26, 0.012, MAT.IRON);
    // the bracket: a straight top bar out to 1.45 and a scrolled brace under it
    tube(s, [[0, 0, 0.02], [0, 0.02, 0.8], [0, 0.0, 1.45]], 0.026, 6, MAT.IRON);
    const brace = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      brace.push([0, -0.4 + 0.42 * t + 0.06 * Math.sin(t * Math.PI), 0.02 + 1.0 * t * t * 0.9 + 0.1 * t]);
    }
    tube(s, brace, 0.02, 5, MAT.IRON);
    tube(s, spiralYZ(-0.32, 0.2, 0.12, 0.02, Math.PI * 1.5, 0.8, 8), 0.016, 5, MAT.IRON);
    tube(s, spiralYZ(0.07, 1.38, 0.06, 0.015, -Math.PI * 0.5, 0.8, 6), 0.014, 4, MAT.IRON);
  } else {
    tube(s, [[0, 0, 0], [0, 0, 1.45]], 0.035, 3, MAT.IRON);
    tube(s, [[0, -0.4, 0], [0, 0, 1.0]], 0.025, 3, MAT.IRON);
  }
  pendantGlobe(s, 0.0, -0.52, 1.42, near);
  return s;
}

function buildCable(near) {
  const s = new Soup();
  // hanger from the cable down to a dark shallow dome 0.45 across, the lamp under it
  if (near) {
    tube(s, [[0, 0, 0], [0, -0.2, 0]], 0.012, 4, MAT.HOUSING);
    lathe(s, [[0.0, -0.18], [0.05, -0.2], [0.17, -0.25], [0.225, -0.31], [0.23, -0.33]], 14, MAT.HOUSING);
    lathe(s, [[0.21, -0.33], [0.14, -0.36], [0.0, -0.37]], 14, MAT.LENS);
    lathe(s, [[0.23, -0.33], [0.21, -0.33]], 14, MAT.HOUSING);
  } else {
    lathe(s, [[0.0, -0.18], [0.225, -0.31], [0.0, -0.36]], 6, MAT.HOUSING, { codes: [MAT.HOUSING, MAT.LENS] });
  }
  return s;
}

function buildMast(near, two) {
  const s = new Soup();
  if (near) {
    // hinged-door base section, then the tapered pole
    lathe(s, [[0.17, 0], [0.17, 0.03], [0.115, 0.06], [0.11, 1.25], [0.1, 1.3]], 12, MAT.STEEL);
    box(s, 0, 0.7, 0.11, 0.05, 0.25, 0.006, MAT.STEEL);
    lathe(s, [[0.1, 1.3], [0.06, 9.85], [0.0, 9.9]], 10, MAT.STEEL);
  } else {
    lathe(s, [[0.15, 0], [0.11, 1.3], [0.06, 9.85], [0, 9.9]], 5, MAT.STEEL);
  }
  const arm = new Soup();
  const tilt = (12 * Math.PI) / 180;
  const pts = near ? [[0, 9.55, 0], [0, 9.68, 0.35], [0, 9.79, 1.0], [0, 9.86, 1.7]] : [[0, 9.55, 0], [0, 9.86, 1.7]];
  tube(arm, pts, near ? 0.04 : 0.05, near ? 6 : 3, MAT.STEEL);
  ledHead(arm, 9.92, 2.05, tilt, near);
  if (two) arm.mirrorZ();
  s.add(arm);
  return s;
}

/** The trolleybus / tram pole, stepped in three sections (street.md 6.5: 9-11 high, 0.22-0.30 across). */
function polePost(s, near, top) {
  if (near) {
    lathe(s, [[0.2, 0], [0.2, 0.05], [0.15, 0.09], [0.148, 3.9], [0.135, 3.98]], 12, MAT.POLEPAINT);
    lathe(s, [[0.135, 3.98], [0.128, 7.4], [0.115, 7.48]], 12, MAT.POLEPAINT);
    lathe(s, [[0.115, 7.48], [0.105, top], [0.12, top + 0.04], [0.0, top + 0.12]], 10, MAT.POLEPAINT);
    // the band and eye of the span wire at 8.6
    lathe(s, [[0.11, 8.55], [0.13, 8.58], [0.13, 8.66], [0.11, 8.69]], 10, MAT.POLEPAINT);
  } else {
    lathe(s, [[0.17, 0], [0.145, 3.95], [0.125, 7.45], [0.105, top], [0, top + 0.1]], 5, MAT.POLEPAINT);
  }
}

function buildPole(near) {
  const s = new Soup();
  polePost(s, near, 10.5);
  // lamp arm, curving up, and the head
  const pts = near ? [[0, 9.1, 0.08], [0, 9.32, 0.6], [0, 9.42, 1.2], [0, 9.45, 1.55]] : [[0, 9.1, 0], [0, 9.45, 1.55]];
  tube(s, pts, near ? 0.035 : 0.045, near ? 6 : 3, MAT.POLEPAINT);
  if (near) tube(s, [[0, 8.75, 0.1], [0, 9.15, 0.7], [0, 9.32, 0.62]], 0.016, 4, MAT.POLEPAINT);
  sodiumHead(s, 9.45, 1.85, near);
  return s;
}

function buildConcrete(near) {
  const s = new Soup();
  lathe(s, [[0.15, 0], [0.14, 0.4], [0.08, 9.0], [0.0, 9.05]], near ? 8 : 4, MAT.CONCRETE, { flat: true, rot: Math.PI / 8 });
  const pts = near ? [[0, 8.4, 0.08], [0, 8.6, 0.6], [0, 8.66, 1.3]] : [[0, 8.4, 0], [0, 8.66, 1.3]];
  tube(s, pts, near ? 0.035 : 0.045, near ? 6 : 3, MAT.STEEL);
  sodiumHead(s, 8.62, 1.55, near);
  return s;
}

function buildFlood(near) {
  const s = new Soup();
  if (near) {
    box(s, 0, 0, 0.03, 0.04, 0.05, 0.03, MAT.HOUSING);
    tube(s, [[0, 0, 0.05], [0, -0.04, 0.18]], 0.015, 4, MAT.HOUSING);
    box(s, 0, -0.1, 0.26, 0.12, 0.08, 0.035, MAT.HOUSING);
    box(s, 0, -0.112, 0.298, 0.1, 0.062, 0.004, MAT.LENS);
  } else {
    box(s, 0, -0.1, 0.22, 0.12, 0.08, 0.08, MAT.HOUSING);
    box(s, 0, -0.1, 0.305, 0.1, 0.06, 0.004, MAT.LENS);
  }
  return s;
}

function buildAnchor(near) {
  const s = new Soup();
  if (near) {
    // a round cast plate 0.25 across with a raised boss and an eye bolt (street.md 6.5 "розетка")
    const t = new Soup();
    lathe(t, [[0.0, 0.0], [0.125, 0.0], [0.122, 0.016], [0.06, 0.024], [0.045, 0.04], [0.0, 0.045]], 10, MAT.IRON);
    // the lathe is about y: turn it so that its axis points out of the wall (+z)
    for (let i = 0; i < t.p.length; i += 3) {
      const y = t.p[i + 1];
      t.p[i + 1] = t.p[i + 2];
      t.p[i + 2] = y;
      const ny = t.n[i + 1];
      t.n[i + 1] = t.n[i + 2];
      t.n[i + 2] = ny;
    }
    s.add(t);
    tube(s, [[0, 0, 0.04], [0, 0, 0.1]], 0.01, 4, MAT.IRON, { ref: [0, 1, 0] });
    tube(s, arcYZ(0, 0.13, 0.03, Math.PI, -Math.PI, 6), 0.007, 3, MAT.IRON);
  } else {
    box(s, 0, 0, 0.012, 0.11, 0.11, 0.012, MAT.IRON);
  }
  return s;
}

function buildWirePole(near) {
  const s = new Soup();
  polePost(s, near, 10.5);
  return s;
}

/** The low path lamp: a straight steel post, a flat round LED head on a short neck. */
function buildPath(near) {
  const s = new Soup();
  if (near) {
    lathe(s, [[0.1, 0], [0.1, 0.02], [0.065, 0.05], [0.062, 0.9], [0.055, 0.93]], 10, MAT.STEEL);
    lathe(s, [[0.055, 0.93], [0.05, 4.2], [0.035, 4.22], [0.035, 4.3]], 8, MAT.STEEL);
    lathe(s, [[0.05, 4.285], [0.23, 4.285]], 14, MAT.LENS);
    lathe(s, [[0.23, 4.285], [0.26, 4.29], [0.265, 4.33], [0.2, 4.39], [0.0, 4.42]], 14, MAT.HOUSING);
  } else {
    lathe(s, [[0.07, 0], [0.05, 4.29]], 4, MAT.STEEL);
    lathe(s, [[0.05, 4.285], [0.25, 4.285]], 5, MAT.LENS);
    lathe(s, [[0.25, 4.285], [0.26, 4.33], [0.0, 4.42]], 5, MAT.HOUSING);
  }
  return s;
}

const BUILDERS = [
  buildNevsky,
  buildCrook,
  buildTorch,
  buildPark,
  buildGlobe,
  buildCluster,
  buildWall,
  buildCable,
  (near) => buildMast(near, false),
  (near) => buildMast(near, true),
  buildPole,
  buildConcrete,
  buildFlood,
  buildAnchor,
  buildWirePole,
  buildPath,
];

/**
 * @typedef {Object} LampModel
 * @property {Float32Array} pos @property {Float32Array} nrm @property {Uint8Array} code one per vertex
 * @property {number} tris
 */

/**
 * Build every type at one level of detail.
 * @param {boolean} near true: the detailed level (300-700 triangles a lamp), false: the cheap one (40-150)
 * @returns {LampModel[]} indexed by type
 */
export function buildModels(near) {
  const out = [];
  for (let t = 0; t < TYPE_COUNT; t++) {
    const s = BUILDERS[t](near);
    out.push({ pos: Float32Array.from(s.p), nrm: Float32Array.from(s.n), code: Uint8Array.from(s.c), tris: s.tris });
  }
  return out;
}

/**
 * Pack one level into two RGBA float textures (vertex `v` of type `t` at texel `(v % width, t * rows + v / width)`):
 * `pos` = x, y, z, surface code; `nrm` = normal, 0. Padding vertices have code `MAT.NONE` and sit at the origin
 * (degenerate triangles). `verts` is the vertex count every instance draws (the largest type, rounded up to 3).
 * @param {LampModel[]} models
 * @param {number} [width]
 * @returns {{pos: Float32Array, nrm: Float32Array, width: number, rows: number, types: number, verts: number, tris: number[]}}
 */
export function packModels(models, width = 512) {
  let maxV = 0;
  for (const m of models) maxV = Math.max(maxV, m.code.length);
  maxV = Math.ceil(maxV / 3) * 3;
  const rows = Math.max(1, Math.ceil(maxV / width));
  const types = models.length;
  const texels = width * rows * types;
  const pos = new Float32Array(texels * 4);
  const nrm = new Float32Array(texels * 4);
  models.forEach((m, ti) => {
    const base = ti * rows * width;
    const n = m.code.length;
    for (let v = 0; v < rows * width; v++) {
      const o = (base + v) * 4;
      if (v < n) {
        pos[o] = m.pos[v * 3];
        pos[o + 1] = m.pos[v * 3 + 1];
        pos[o + 2] = m.pos[v * 3 + 2];
        pos[o + 3] = m.code[v];
        nrm[o] = m.nrm[v * 3];
        nrm[o + 1] = m.nrm[v * 3 + 1];
        nrm[o + 2] = m.nrm[v * 3 + 2];
      } else {
        pos[o + 3] = MAT.NONE;
        nrm[o + 1] = 1;
      }
    }
  });
  return { pos, nrm, width, rows, types, verts: maxV, tris: models.map((m) => m.tris) };
}

/**
 * Size classes of one level: types whose models have at most `limits[c]` triangles go to class `c` (the last class
 * takes the rest). The batch draws one instanced mesh per class, each instance `verts[c]` vertices, so a small
 * type never pays for the largest model.
 * @param {number[]} tris triangles per type
 * @param {number[]} limits ascending
 * @returns {{classOf: number[], verts: number[]}}
 */
export function sizeClasses(tris, limits) {
  const classOf = tris.map((t) => {
    for (let c = 0; c < limits.length; c++) if (t <= limits[c]) return c;
    return limits.length;
  });
  const n = limits.length + 1;
  const verts = new Array(n).fill(0);
  tris.forEach((t, i) => (verts[classOf[i]] = Math.max(verts[classOf[i]], t * 3)));
  return { classOf, verts };
}

export { TYPE };
