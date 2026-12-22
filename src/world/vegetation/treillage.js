/**
 * The green architecture of a formal garden, built per tile in a worker (classify.js calls `buildWorks` with the
 * plan of `rules.works`, see src/cities/spb/landmarks/summer-garden/plan.js): berceaux (covered galleries of
 * lattice and trained linden), the lattice domes of the green cabinets, the gates of the bosquets with their
 * wings, the basins of the fountains with their winter boarding and their water, the wooden booths.
 *
 * One merged geometry per tile (`WorksGeometry`): world positions, normals, a linear colour and `aux`
 * (u, v in metres for the patterns, kind, season); the material of gardenworks.js draws the lattice, the leaves
 * and the planks from them, so a whole gallery costs a few hundred triangles. `season`: 0 always there, 1 only
 * while the fountains are boarded up for the winter. The water (`water`) is a second small geometry: the
 * surface of each basin and its jets; gardenworks.js shows it while the fountains run.
 * `solids`: wall segments for the collision (`[x1, z1, x2, z2, y0, y1]` world, both faces listed).
 */

/** Surface kinds of `aux.z` (gardenworks.js draws them). */
export const KIND = Object.freeze({ TIMBER: 0, LATTICE: 1, BERCEAU: 2, STONE: 3, PLANKS: 4, GILT: 5, CHEQUER: 6, TUFA: 7, FENCE: 8, GRAVEL: 9 });
/** Kinds of the water geometry's `aux.x`. */
export const WATER = Object.freeze({ SURFACE: 0, JET: 1, VEIL: 2 });

/** Linear colours. */
const C = {
  paint: [0.05, 0.14, 0.075], // the green of the garden's timber
  paintDark: [0.035, 0.09, 0.05],
  gilt: [0.83, 0.56, 0.12],
  plank: [0.36, 0.27, 0.17],
  black: [0.035, 0.035, 0.04],
  pink: [0.6, 0.47, 0.39], // pale pinkish limestone [S: photographs of the Gerbovy fountain]
  grey: [0.42, 0.41, 0.38],
  marble: [0.78, 0.77, 0.73],
  gravel: [0.434, 0.3, 0.201], // the rolled gravel of the squares: the footways of the ground (palette.js ROAD_COLORS.gravel)
  tufa: [0.3, 0.27, 0.22],
  floor: [0.2, 0.22, 0.21],
  roof: [0.045, 0.1, 0.06],
};

/**
 * The fountains by kind: rim (width, height, colour), shape (`lobes` a lobed outline of depth `lobe`, `sides` a
 * polygon; both turn with the garden: the plan's `rot`), the
 * middle piece and the jets (`jet` height of the middle one, `ring` [count, radius, height] of side jets).
 */
export const FOUNTAINS = {
  tsaritsyn: { rim: 0.42, h: 0.34, col: C.black, floor: KIND.CHEQUER, mid: 'tufa', jet: 3.2 },
  gerbovy: { rim: 0.6, h: 0.46, col: C.pink, lobes: 4, lobe: 0.075, mid: 'tufa', jet: 3.8, ring: [4, 0.58, 1.4] },
  octagon: { rim: 0.42, h: 0.42, col: C.grey, sides: 8, mid: 'none', jet: 2.6 },
  pyramid: { rim: 0.4, h: 0.4, col: C.grey, mid: 'pyramid', jet: 1.3, ring: [8, 0.45, 0.9] },
  crown: { rim: 0.5, h: 0.26, col: C.marble, step: true, floorCol: C.marble, mid: 'crown', jet: 1.1, ring: [8, 0, 0.7] },
  nereid: { rim: 0.3, h: 0.38, col: C.marble, mid: 'figure', jet: 0, ring: [4, 0.5, 0.8] },
  'plain-dark': { rim: 0.32, h: 0.36, col: C.black, mid: 'none', jet: 2.0 },
  plain: { rim: 0.32, h: 0.36, col: C.grey, mid: 'none', jet: 1.6 },
};

/** A growing mesh. */
class Builder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.col = [];
    this.aux = [];
    this.idx = [];
  }

  get count() {
    return this.pos.length / 3;
  }

  /**
   * A quad a-b-c-d (world points `[x, y, z]`), flat normal from its winding; `uv` four `[u, v]` pairs.
   * @param {number[]} col @param {number} kind @param {number} [season]
   */
  quad(a, b, c, d, uv, col, kind, season = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-9)) return;
    nx /= l;
    ny /= l;
    nz /= l;
    const v0 = this.count;
    const P = [a, b, c, d];
    for (let k = 0; k < 4; k++) {
      this.pos.push(P[k][0], P[k][1], P[k][2]);
      this.nrm.push(nx, ny, nz);
      this.col.push(col[0], col[1], col[2]);
      this.aux.push(uv[k][0], uv[k][1], kind, season);
    }
    this.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
  }

  /** A triangle. */
  tri(a, b, c, uv, col, kind, season = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-9)) return;
    const v0 = this.count;
    const P = [a, b, c];
    for (let k = 0; k < 3; k++) {
      this.pos.push(P[k][0], P[k][1], P[k][2]);
      this.nrm.push(nx / l, ny / l, nz / l);
      this.col.push(col[0], col[1], col[2]);
      this.aux.push(uv[k][0], uv[k][1], kind, season);
    }
    this.idx.push(v0, v0 + 1, v0 + 2);
  }

  /** An upright panel from (x0, z0) to (x1, z1), `y0..y1`, the pattern running along it from `u0`. */
  panel(x0, z0, x1, z1, y0, y1, col, kind, season = 0, u0 = 0) {
    const l = Math.hypot(x1 - x0, z1 - z0);
    this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [[u0, y0], [u0 + l, y0], [u0 + l, y1], [u0, y1]], col, kind, season);
  }

  /** An upright box on a rectangle: centre, half sizes along the unit vector (tx, tz) and across it. */
  box(cx, cz, tx, tz, ha, hb, y0, y1, col, kind, season = 0, top = true) {
    const nx = -tz, nz = tx;
    const p = (a, b) => [cx + tx * a + nx * b, cz + tz * a + nz * b];
    const q = [p(-ha, -hb), p(ha, -hb), p(ha, hb), p(-ha, hb)];
    let u = 0;
    for (let k = 0; k < 4; k++) {
      const A = q[k], B = q[(k + 1) % 4];
      this.panel(A[0], A[1], B[0], B[1], y0, y1, col, kind, season, u);
      u += Math.hypot(B[0] - A[0], B[1] - A[1]);
    }
    if (top) this.quad([q[0][0], y1, q[0][1]], [q[1][0], y1, q[1][1]], [q[2][0], y1, q[2][1]], [q[3][0], y1, q[3][1]], [[0, 0], [2 * ha, 0], [2 * ha, 2 * hb], [0, 2 * hb]], col, kind, season);
  }

  /** A gilded ball on a short neck: the finial of a post. */
  finial(x, y, z, r) {
    const n = 6;
    this.box(x, z, 1, 0, r * 0.3, r * 0.3, y, y + r * 0.6, C.gilt, KIND.GILT, 0, false);
    const cy = y + r * 1.4;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
      const e0 = [x + Math.cos(a0) * r, cy, z + Math.sin(a0) * r], e1 = [x + Math.cos(a1) * r, cy, z + Math.sin(a1) * r];
      this.tri(e0, e1, [x, cy + r * 1.15, z], [[0, 0], [1, 0], [0.5, 1]], C.gilt, KIND.GILT);
      this.tri(e1, e0, [x, cy - r, z], [[0, 0], [1, 0], [0.5, 1]], C.gilt, KIND.GILT);
    }
  }

  /**
   * A surface of revolution (or of a lobed / polygonal outline) round (cx, cz): `profile` points `[r, y, v]`
   * joined ring to ring; `shape(angle)` scales the radius; `n` steps round.
   */
  lathe(cx, cz, profile, n, shape, col, kind, season = 0, rot = 0) {
    for (let k = 0; k < n; k++) {
      const a0 = rot + (k / n) * Math.PI * 2, a1 = rot + ((k + 1) / n) * Math.PI * 2;
      const s0 = shape ? shape(a0) : 1, s1 = shape ? shape(a1) : 1;
      const c0 = Math.cos(a0), z0 = Math.sin(a0), c1 = Math.cos(a1), z1 = Math.sin(a1);
      for (let j = 0; j + 1 < profile.length; j++) {
        const [r0, y0, v0] = profile[j], [r1, y1, v1] = profile[j + 1];
        const u0 = (k / n) * 6.283 * Math.max(r0, r1), u1 = ((k + 1) / n) * 6.283 * Math.max(r0, r1);
        const A = [cx + c0 * r0 * s0, y0, cz + z0 * r0 * s0], B = [cx + c1 * r0 * s1, y0, cz + z1 * r0 * s1];
        const Cc = [cx + c1 * r1 * s1, y1, cz + z1 * r1 * s1], D = [cx + c0 * r1 * s0, y1, cz + z0 * r1 * s0];
        if (r0 < 1e-6) this.tri(A, Cc, D, [[u0, v0], [u1, v1], [u0, v1]], col, kind, season);
        else if (r1 < 1e-6) this.tri(A, B, Cc, [[u0, v0], [u1, v0], [u1, v1]], col, kind, season);
        else this.quad(A, B, Cc, D, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], col, kind, season);
      }
    }
  }

  result() {
    return {
      position: Float32Array.from(this.pos),
      normal: Float32Array.from(this.nrm),
      color: Float32Array.from(this.col),
      aux: Float32Array.from(this.aux),
      index: this.count > 65535 ? Uint32Array.from(this.idx) : Uint16Array.from(this.idx),
    };
  }
}

/** The water of the fountains: positions and `aux` (kind, along 0..1, phase, radius). */
class WaterBuilder {
  constructor() {
    this.pos = [];
    this.aux = [];
    this.idx = [];
  }

  get count() {
    return this.pos.length / 3;
  }

  vert(x, y, z, kind, t, phase, r) {
    this.pos.push(x, y, z);
    this.aux.push(kind, t, phase, r);
    return this.count - 1;
  }

  /** The surface inside a basin: a fan on the outline. */
  surface(cx, cz, y, r, n, shape, rot) {
    const c = this.vert(cx, y, cz, WATER.SURFACE, 0, 0, r);
    const ring = [];
    for (let k = 0; k < n; k++) {
      const a = rot + (k / n) * Math.PI * 2;
      const s = shape ? shape(a) : 1;
      ring.push(this.vert(cx + Math.cos(a) * r * s, y, cz + Math.sin(a) * r * s, WATER.SURFACE, 1, 0, r));
    }
    for (let k = 0; k < n; k++) this.idx.push(c, ring[(k + 1) % n], ring[k]);
  }

  /**
   * A jet: a thin column from (x, y0, z) to the height `h` above it, and the veil of its fall down to `yw`,
   * spreading to the radius `spread`.
   */
  jet(x, y0, z, h, yw, spread, phase) {
    const sides = 5, segs = 4;
    const r0 = 0.02 + h * 0.005;
    let prev = null;
    for (let j = 0; j <= segs; j++) {
      const t = j / segs;
      const ring = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const r = r0 * (1 + 0.8 * t);
        ring.push(this.vert(x + Math.cos(a) * r, y0 + h * t, z + Math.sin(a) * r, WATER.JET, t, phase, r));
      }
      if (prev) for (let k = 0; k < sides; k++) this.idx.push(prev[k], prev[(k + 1) % sides], ring[(k + 1) % sides], prev[k], ring[(k + 1) % sides], ring[k]);
      prev = ring;
    }
    // the fall: an umbrella from the top
    const vs = 8, vr = 5;
    prev = null;
    const top = y0 + h;
    for (let j = 0; j <= vr; j++) {
      const t = j / vr;
      const ring = [];
      for (let k = 0; k < vs; k++) {
        const a = (k / vs) * Math.PI * 2 + phase;
        const r = r0 * 1.5 + spread * t;
        ring.push(this.vert(x + Math.cos(a) * r, top + h * 0.03 * Math.sin(t * Math.PI) - (top - yw) * t * t, z + Math.sin(a) * r, WATER.VEIL, t, phase, spread));
      }
      if (prev) for (let k = 0; k < vs; k++) this.idx.push(prev[k], prev[(k + 1) % vs], ring[(k + 1) % vs], prev[k], ring[(k + 1) % vs], ring[k]);
      prev = ring;
    }
  }

  result() {
    return { position: Float32Array.from(this.pos), aux: Float32Array.from(this.aux), index: Uint16Array.from(this.idx) };
  }
}

/** Hash of a pair of numbers to 0..1 (phases of the jets). */
function hash2(a, b) {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * A berceau: two lattice walls and a round lattice vault over the path, a framed portal at each open end, a wall
 * with a lunette at a blind one.
 */
function berceau(B, S, w, y) {
  const [ax, az] = [w.a[0], -w.a[1]], [bx, bz] = [w.b[0], -w.b[1]];
  const L = Math.hypot(bx - ax, bz - az);
  if (L < 1) return;
  const tx = (bx - ax) / L, tz = (bz - az) / L;
  const nx = -tz, nz = tx;
  const hw = w.w / 2, hs = w.spring;
  const ARC = 6;
  // cross-section: (across, height, v) from the foot of one wall over the vault to the foot of the other
  const sec = [[-hw, 0, 0], [-hw, hs, hs]];
  for (let k = 1; k <= ARC; k++) {
    const a = Math.PI - (k / ARC) * Math.PI;
    sec.push([Math.cos(a) * hw, hs + Math.sin(a) * hw, hs + (k / ARC) * Math.PI * hw]);
  }
  sec.push([hw, 0, 2 * hs + Math.PI * hw]);
  const parts = Math.max(1, Math.round(L / 4));
  const at = (s, c, h) => [ax + tx * s + nx * c, y + h, az + tz * s + nz * c];
  for (let p = 0; p < parts; p++) {
    const s0 = (L * p) / parts, s1 = (L * (p + 1)) / parts;
    for (let k = 0; k + 1 < sec.length; k++) {
      const [c0, h0, v0] = sec[k], [c1, h1, v1] = sec[k + 1];
      B.quad(at(s0, c0, h0), at(s1, c0, h0), at(s1, c1, h1), at(s0, c1, h1), [[s0, v0], [s1, v0], [s1, v1], [s0, v1]], C.paint, KIND.BERCEAU);
    }
  }
  // the ends
  const end = (s, dir, closed) => {
    const px = ax + tx * s, pz = az + tz * s;
    if (closed) {
      // a wall of lattice with the lunette of the vault
      B.panel(px - nx * hw, pz - nz * hw, px + nx * hw, pz + nz * hw, y, y + hs, C.paint, KIND.BERCEAU, 0, 0.5);
      for (let k = 1; k < sec.length - 2; k++) {
        const [c0, h0] = sec[k], [c1, h1] = sec[k + 1];
        B.tri(at(s, c0, h0), at(s, c1, h1), at(s, 0, hs), [[c0 + hw, h0], [c1 + hw, h1], [hw, hs]], C.paint, KIND.BERCEAU);
      }
      return;
    }
    // a portal: two posts with gilded finials, an arch of timber between them
    for (const sd of [-1, 1]) {
      const qx = px + nx * sd * (hw + 0.09), qz = pz + nz * sd * (hw + 0.09);
      B.box(qx, qz, tx, tz, 0.09, 0.09, y, y + hs + 0.25, C.paintDark, KIND.TIMBER);
      B.finial(qx, y + hs + 0.25, qz, 0.1);
    }
    const o = dir * 0.06;
    for (let k = 1; k < sec.length - 2; k++) {
      const [c0, h0] = sec[k], [c1, h1] = sec[k + 1];
      const f0 = 1 + 0.14 / hw;
      const c0o = c0 * f0, h0o = hs + (h0 - hs) * f0, c1o = c1 * f0, h1o = hs + (h1 - hs) * f0;
      B.quad(at(s + o, c0, h0), at(s + o, c1, h1), at(s + o, c1o, h1o), at(s + o, c0o, h0o), [[0, 0], [0.4, 0], [0.4, 0.14], [0, 0.14]], C.paintDark, KIND.TIMBER);
    }
  };
  end(0, -1, false);
  end(L, 1, !!w.closed);
  // the walls stop a walker; the lattice lets the eye through only in winter: a low solid would not hide a
  // landmark behind, a full one would, wrongly, in winter: keep it at the height of the dado
  for (const sd of [-1, 1]) {
    const x0 = ax + nx * sd * hw, z0 = az + nz * sd * hw, x1 = bx + nx * sd * hw, z1 = bz + nz * sd * hw;
    S.push(x0, z0, x1, z1, y, y + 1.4, x1, z1, x0, z0, y, y + 1.4);
  }
  if (w.closed) {
    const x0 = bx - nx * hw, z0 = bz - nz * hw, x1 = bx + nx * hw, z1 = bz + nz * hw;
    S.push(x0, z0, x1, z1, y, y + 1.4, x1, z1, x0, z0, y, y + 1.4);
  }
}

/** A green cabinet: posts in the corners of the alcove, a cornice on its walls, a lattice dome, a portal. */
function cabinet(B, S, w, y) {
  const cx = w.c[0], cz = -w.c[1];
  let tx = w.ax[0] - w.c[0], tz = -(w.ax[1] - w.c[1]);
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl;
  tz /= tl;
  const nx = -tz, nz = tx;
  const h = w.half, top = 2.62;
  const at = (a, b, hh) => [cx + tx * a + nx * b, y + hh, cz + tz * a + nz * b];
  // the cornice over the green walls
  const rim = [[-h, -h], [h, -h], [h, h], [-h, h]];
  for (let k = 0; k < 4; k++) {
    const A = rim[k], Bq = rim[(k + 1) % 4];
    const a0 = at(A[0], A[1], 0), b0 = at(Bq[0], Bq[1], 0);
    B.panel(a0[0], a0[2], b0[0], b0[2], y + top - 0.14, y + top + 0.08, C.paintDark, KIND.TIMBER);
  }
  // the dome: a cloister vault of lattice, four curved sides
  const RINGS = 5, rise = 1.5;
  for (let j = 0; j < RINGS; j++) {
    const f0 = j / RINGS, f1 = (j + 1) / RINGS;
    const s0 = h * Math.cos((f0 * Math.PI) / 2) ** 0.85, s1 = j + 1 === RINGS ? 0.12 : h * Math.cos((f1 * Math.PI) / 2) ** 0.85;
    const y0 = top + 0.08 + rise * Math.sin((f0 * Math.PI) / 2), y1 = top + 0.08 + rise * Math.sin((f1 * Math.PI) / 2);
    const v0 = f0 * 2.2, v1 = f1 * 2.2;
    const q0 = [[-s0, -s0], [s0, -s0], [s0, s0], [-s0, s0]], q1 = [[-s1, -s1], [s1, -s1], [s1, s1], [-s1, s1]];
    for (let k = 0; k < 4; k++) {
      const k1 = (k + 1) % 4;
      B.quad(at(q0[k][0], q0[k][1], y0), at(q0[k1][0], q0[k1][1], y0), at(q1[k1][0], q1[k1][1], y1), at(q1[k][0], q1[k][1], y1), [[k * 3 - s0, v0], [k * 3 + s0, v0], [k * 3 + s1, v1], [k * 3 - s1, v1]], C.paint, KIND.BERCEAU);
    }
  }
  const apex = at(0, 0, top + 0.08 + rise);
  B.box(apex[0], apex[2], tx, tz, 0.13, 0.13, apex[1] - 0.05, apex[1] + 0.12, C.paintDark, KIND.TIMBER);
  B.finial(apex[0], apex[1] + 0.12, apex[2], 0.15);
  // the portal: two posts with finials at the ends of the walls, a lintel of lattice between them
  const [d0, d1] = w.door;
  const P0 = [d0[0], -d0[1]], P1 = [d1[0], -d1[1]];
  const dl = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) || 1;
  const ux = (P1[0] - P0[0]) / dl, uz = (P1[1] - P0[1]) / dl;
  for (const P of [P0, P1]) {
    B.box(P[0], P[1], ux, uz, 0.1, 0.1, y, y + top + 0.3, C.paintDark, KIND.TIMBER);
    B.finial(P[0], y + top + 0.3, P[1], 0.11);
  }
  B.panel(P0[0], P0[1], P1[0], P1[1], y + 2.2, y + top + 0.05, C.paint, KIND.LATTICE);
  B.panel(P0[0], P0[1], P1[0], P1[1], y + top + 0.05, y + top + 0.17, C.paintDark, KIND.TIMBER);
  void S;
}

/** A lattice gate of a bosquet: two tall posts with gilded balls, two open leaves, wings to the ends of its fence. */
function gate(B, S, w, y) {
  const cx = w.c[0], cz = -w.c[1];
  const E = w.ends.map((p) => [p[0], -p[1]]);
  let tx = E[1][0] - E[0][0], tz = E[1][1] - E[0][1];
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl;
  tz /= tl;
  const nx = -tz, nz = tx;
  const hw = w.w / 2, ph = 2.7;
  const posts = [[cx - tx * (hw + 0.13), cz - tz * (hw + 0.13)], [cx + tx * (hw + 0.13), cz + tz * (hw + 0.13)]];
  posts.forEach((P, i) => {
    B.box(P[0], P[1], tx, tz, 0.13, 0.13, y, y + ph, C.paintDark, KIND.TIMBER);
    B.box(P[0], P[1], tx, tz, 0.17, 0.17, y + ph, y + ph + 0.07, C.paintDark, KIND.TIMBER);
    B.finial(P[0], y + ph + 0.07, P[1], 0.13);
    // the leaf, swung open into the bosquet
    const sd = i ? -1 : 1;
    const hx = P[0] + tx * sd * 0.13, hz = P[1] + tz * sd * 0.13;
    const ang = 1.25;
    const lx = hx + (tx * sd * Math.cos(ang) + nx * Math.sin(ang)) * (hw - 0.05), lz = hz + (tz * sd * Math.cos(ang) + nz * Math.sin(ang)) * (hw - 0.05);
    B.panel(hx, hz, lx, lz, y + 0.08, y + 2.0, C.paint, KIND.LATTICE);
    S.push(hx, hz, lx, lz, y, y + 1.2, lx, lz, hx, hz, y, y + 1.2);
    // the wing: lattice sweeping down from the post to the end of the fence
    const e = E[i];
    const wx = P[0] - tx * sd * 0.13, wz = P[1] - tz * sd * 0.13;
    const wl = Math.hypot(e[0] - wx, e[1] - wz);
    if (wl > 0.3) {
      const N = 4;
      for (let k = 0; k < N; k++) {
        const f0 = k / N, f1 = (k + 1) / N;
        const h0 = 1.75 + 0.75 * (1 - f0) ** 2.2, h1 = 1.75 + 0.75 * (1 - f1) ** 2.2;
        const a = [wx + (e[0] - wx) * f0, wz + (e[1] - wz) * f0], b = [wx + (e[0] - wx) * f1, wz + (e[1] - wz) * f1];
        B.quad([a[0], y + 0.05, a[1]], [b[0], y + 0.05, b[1]], [b[0], y + h1, b[1]], [a[0], y + h0, a[1]], [[f0 * wl, 0.05], [f1 * wl, 0.05], [f1 * wl, h1], [f0 * wl, h0]], C.paint, KIND.LATTICE);
      }
      B.box(e[0], e[1], tx, tz, 0.08, 0.08, y, y + 1.85, C.paintDark, KIND.TIMBER);
      S.push(wx, wz, e[0], e[1], y, y + 1.2, e[0], e[1], wx, wz, y, y + 1.2);
    }
  });
}

/** A wooden booth: plank walls in the garden's green, a pyramid roof with eaves. */
function booth(B, S, w, y) {
  const R = w.ring.map((p) => [p[0], -p[1]]);
  if (R.length < 4) return;
  let cx = 0, cz = 0;
  for (const p of R) {
    cx += p[0] / R.length;
    cz += p[1] / R.length;
  }
  const wall = 2.35;
  let u = 0;
  for (let k = 0; k < R.length; k++) {
    const A = R[k], Bq = R[(k + 1) % R.length];
    B.panel(A[0], A[1], Bq[0], Bq[1], y, y + wall, C.paint, KIND.PLANKS, 0, u);
    u += Math.hypot(Bq[0] - A[0], Bq[1] - A[1]);
  }
  const eave = R.map((p) => [cx + (p[0] - cx) * 1.22, cz + (p[1] - cz) * 1.22]);
  for (let k = 0; k < R.length; k++) {
    const A = eave[k], Bq = eave[(k + 1) % R.length];
    const l = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]);
    B.tri([A[0], y + wall - 0.05, A[1]], [Bq[0], y + wall - 0.05, Bq[1]], [cx, y + wall + 0.95, cz], [[0, 0], [l, 0], [l / 2, 1.6]], C.roof, KIND.TIMBER);
    B.quad([R[k][0], y + wall - 0.06, R[k][1]], [R[(k + 1) % R.length][0], y + wall - 0.06, R[(k + 1) % R.length][1]], [Bq[0], y + wall - 0.05, Bq[1]], [A[0], y + wall - 0.05, A[1]], [[0, 0], [l, 0], [l, 0.3], [0, 0.3]], C.paintDark, KIND.TIMBER);
  }
  B.finial(cx, y + wall + 0.95, cz, 0.09);
  for (let k = 0; k < R.length; k++) {
    const A = R[k], Bq = R[(k + 1) % R.length];
    S.push(A[0], A[1], Bq[0], Bq[1], y, y + wall, Bq[0], Bq[1], A[0], A[1], y, y + wall);
  }
}

/**
 * A fountain: the basin, its middle piece, the boarding of the winter, the water and the jets; into `A` the
 * gravel that lies round the basin on its mapped patch (`w.patch`, a ring round the middle), flat on the ground.
 */
function fountain(B, W, S, w, y, A) {
  const F = FOUNTAINS[w.kind] || FOUNTAINS.plain;
  const cx = w.c[0], cz = -w.c[1];
  const r = w.r;
  // lobes and sides look down the alleys of the garden
  const gr = w.rot || 0;
  let shape = null;
  let n = 28;
  let rot = 0;
  let inner = 1;
  if (F.lobes) {
    const amp = F.lobe || 0.1;
    shape = (a) => 1 - amp + amp * Math.cos(F.lobes * (a - gr));
    inner = 1 - 2 * amp;
    n = 40;
  } else if (F.sides) {
    n = F.sides;
    rot = Math.PI / F.sides + gr;
    inner = Math.cos(Math.PI / F.sides);
  }
  if (A && w.patch && w.patch.length > 2) {
    const P = w.patch, m = P.length, rin = r * inner * 0.86;
    const at = (p) => {
      const dx = p[0] - cx, dz = -p[1] - cz, l = Math.hypot(dx, dz) || 1, k = Math.min(1, rin / l);
      return [[cx + dx * k, y, cz + dz * k], [cx + dx, y, cz + dz]];
    };
    for (let k = 0; k < m; k++) {
      const [ip, op] = at(P[k]), [iq, oq] = at(P[(k + 1) % m]);
      A.quad(ip, op, oq, iq, [[ip[0], ip[2]], [op[0], op[2]], [oq[0], oq[2]], [iq[0], iq[2]]], C.gravel, KIND.GRAVEL);
    }
  }
  const ri = r - F.rim;
  const prof = [[r + 0.04, 0, 0], [r + 0.04, F.h * 0.25, F.h * 0.25], [r, F.h * 0.3, F.h * 0.3], [r, F.h, F.h], [ri + 0.03, F.h, F.h + F.rim], [ri, F.h - 0.06, F.h + F.rim + 0.07], [ri, 0.05, 2 * F.h + F.rim]];
  if (F.step) prof.unshift([r + 0.5, 0, -0.7], [r + 0.5, 0.14, -0.56], [r + 0.04, 0.14, -0.1]);
  B.lathe(cx, cz, prof.map(([pr, py, pv]) => [pr, y + py, pv]), n, shape, F.col, KIND.STONE, 0, rot);
  // the floor of the basin
  B.lathe(cx, cz, [[ri, y + 0.05, ri], [0, y + 0.05, 0]], n, shape, F.floorCol || (F.floor === KIND.CHEQUER ? C.marble : C.floor), F.floor || KIND.STONE, 0, rot);
  const yw = y + F.h - 0.13;
  // the winter boarding covers the basin, unless the middle piece decides otherwise
  let coverR = r + 0.12, lid = y + F.h + 0.06;
  /** @type {{y: number, r: number}|null} a second, higher water inside the basin */
  let upper = null;
  // the middle piece
  let nozzle = y + 0.3;
  if (F.mid === 'tufa') {
    const tr = Math.min(0.9, r * 0.22);
    B.lathe(cx, cz, [[tr, y + 0.05, 0], [tr * 0.92, y + 0.35, 0.3], [tr * 0.6, y + 0.62, 0.65], [tr * 0.25, y + 0.8, 0.9], [0, y + 0.82, 1.1]], 7, (a) => 0.82 + 0.3 * hash2(Math.round(a * 10), cx), C.tufa, KIND.TUFA);
    nozzle = y + 0.8;
  } else if (F.mid === 'crown') {
    // the Crown (photograph): inside the wide low kerb a raised round basin of white marble on a step, its floor
    // chequered; in its middle a column of tufa (a foot, a waist, a belly with masks, a neck and the flaring
    // crown with shells); four long heaps of tufa lie in the outer ring, between the alleys
    const rough = (a) => 0.82 + 0.3 * hash2(Math.round(a * 10), cx);
    const rb = Math.min(3.0, ri * 0.52), hb = 0.75, yb = y + hb - 0.25;
    B.lathe(cx, cz, [[rb + 0.3, y + 0.05, 0], [rb + 0.3, y + 0.27, 0.22], [rb + 0.04, y + 0.27, 0.48], [rb + 0.04, y + hb - 0.08, 0.9], [rb + 0.09, y + hb - 0.05, 0.95], [rb + 0.09, y + hb, 1.0], [rb - 0.2, y + hb, 1.3], [rb - 0.22, yb, 1.55]], 24, null, C.marble, KIND.STONE);
    B.lathe(cx, cz, [[rb - 0.22, yb, rb], [0, yb, 0]], 24, null, C.marble, KIND.CHEQUER);
    B.lathe(cx, cz, [[1.35, yb, 0], [1.05, yb + 0.45, 0.5], [0.6, yb + 0.85, 1.0], [0.55, yb + 1.15, 1.3], [0.95, yb + 1.5, 1.8], [1.05, yb + 1.95, 2.3], [0.62, yb + 2.3, 2.8], [0.7, yb + 2.5, 3.0], [1.0, yb + 2.85, 3.45], [0.55, yb + 2.95, 3.9], [0, yb + 2.9, 4.4]], 8, rough, C.tufa, KIND.TUFA);
    // masks on the belly and shells on the crown: white against the tufa, on the axes of the garden
    for (let k = 0; k < 4; k++) {
      const a = gr + (k * Math.PI) / 2, ux = Math.cos(a), uz = Math.sin(a);
      B.box(cx + ux * 1.0, cz + uz * 1.0, ux, uz, 0.07, 0.17, yb + 1.55, yb + 1.92, C.marble, KIND.STONE);
      const b = a + Math.PI / 4;
      B.box(cx + Math.cos(b) * 0.95, cz + Math.sin(b) * 0.95, Math.cos(b), Math.sin(b), 0.06, 0.13, yb + 2.62, yb + 2.88, C.marble, KIND.STONE);
    }
    const rh = (ri + rb + 0.3) / 2;
    for (let q = 0; q < 4; q++) {
      for (let m = -1; m <= 1; m++) {
        const a = gr + Math.PI / 4 + (q * Math.PI) / 2 + m * 0.3, sz = (m === 0 ? 1 : 0.78) * (0.9 + 0.25 * hash2(q * 3 + m, cz));
        B.lathe(cx + Math.cos(a) * rh, cz + Math.sin(a) * rh, [[0.85 * sz, y + 0.05, 0], [0.7 * sz, y + 0.5 * sz, 0.55], [0.32 * sz, y + 0.9 * sz, 1.0], [0, y + 0.95 * sz, 1.4]], 6, rough, C.tufa, KIND.TUFA);
      }
    }
    nozzle = yb + 2.9;
    // the upper water, in the raised basin; the winter boards cover that basin and case the column
    upper = { y: y + hb - 0.1, r: rb - 0.21 };
    coverR = rb + 0.42;
    lid = y + hb + 0.06;
  } else if (F.mid === 'pyramid') {
    // three square steps of rough stone, the water running down them
    const steps = [[1.15, 0.42], [0.78, 0.8], [0.42, 1.15]];
    let y0 = y + 0.05;
    for (const [hs, top] of steps) {
      B.box(cx, cz, Math.cos(gr), Math.sin(gr), hs, hs, y0, y + top, C.tufa, KIND.TUFA);
      y0 = y + top;
    }
    nozzle = y + 1.15;
  } else if (F.mid === 'figure') {
    // the Nereid: a marble figure on a rock, as a turned form
    const tr = 0.55;
    B.lathe(cx, cz, [[tr, y + 0.05, 0], [tr * 0.9, y + 0.45, 0.4], [tr * 0.55, y + 0.75, 0.75], [0.2, y + 0.85, 0.95]], 7, (a) => 0.85 + 0.25 * hash2(Math.round(a * 10), cz), C.tufa, KIND.TUFA);
    // she looks down the open gallery (`face`): broad across the shoulders, slim from the side, arms at her sides
    const ang = w.face ? Math.atan2(-(w.face[1] - w.c[1]), w.face[0] - w.c[0]) : 0;
    const body = (a) => 1 / Math.hypot(Math.cos(a - ang) / 0.76, Math.sin(a - ang) / 1.28);
    B.lathe(cx, cz, [[0.2, y + 0.85, 0], [0.21, y + 1.1, 0.25], [0.15, y + 1.35, 0.5], [0.19, y + 1.62, 0.8], [0.13, y + 1.84, 1.0], [0.07, y + 1.9, 1.1], [0.1, y + 2.0, 1.2], [0.085, y + 2.12, 1.32], [0, y + 2.16, 1.4]], 8, body, C.marble, KIND.STONE, 0, ang + Math.PI / 8);
    const fx = Math.cos(ang), fz = Math.sin(ang);
    for (const sd of [-1, 1]) B.box(cx - fz * sd * 0.27 + fx * 0.02, cz + fx * sd * 0.27 + fz * 0.02, fx, fz, 0.05, 0.05, y + 1.28, y + 1.8, C.marble, KIND.STONE, 0, false);
    nozzle = y + 0.8;
  } else {
    B.lathe(cx, cz, [[0.16, y + 0.05, 0], [0.12, y + F.h + 0.02, 0.4], [0.04, y + F.h + 0.1, 0.5], [0, y + F.h + 0.1, 0.55]], 6, null, C.black, KIND.STONE);
    nozzle = y + F.h;
  }
  // the winter boarding: a low deck of planks over the basin and a case round the middle piece
  B.lathe(cx, cz, [[coverR, lid - 0.16, 0], [coverR, lid, 0.2], [0, lid + 0.12 + coverR * 0.03, 0.2 + coverR]], Math.min(n, 16), F.lobes ? null : shape, C.plank, KIND.PLANKS, 1, rot);
  if (F.mid !== 'none') {
    const ch = F.mid === 'figure' ? 2.4 : F.mid === 'crown' ? 3.75 : F.mid === 'pyramid' ? 1.5 : 1.1, cw = F.mid === 'pyramid' ? 1.3 : F.mid === 'crown' ? 1.2 : F.mid === 'figure' ? 0.55 : Math.min(1.0, r * 0.26);
    B.box(cx, cz, Math.cos(gr), Math.sin(gr), cw, cw, lid, y + ch, C.plank, KIND.PLANKS, 1, false);
    B.lathe(cx, cz, [[cw * 1.5, y + ch - 0.03, 0], [0, y + ch + cw * 0.5, cw * 1.6]], 4, null, C.plank, KIND.PLANKS, 1, Math.PI / 4 + gr);
  }
  // the water
  W.surface(cx, cz, yw, ri - 0.01, n, shape, rot);
  if (upper) W.surface(cx, cz, upper.y, upper.r, 20, null, 0);
  const ph = hash2(cx, cz);
  // the jets fall back into the water under them
  const fall = upper ? upper.y : yw;
  if (F.jet > 0) W.jet(cx, nozzle, cz, F.jet, fall, Math.min(ri * 0.5, 0.35 + F.jet * 0.22), ph);
  if (F.ring) {
    const [cnt, rr, hh] = F.ring;
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * Math.PI * 2 + 0.4;
      // the Crown throws its ring from the rim of the crown itself
      const jr = F.mid === 'crown' ? 0.88 : ri * rr;
      const j0 = F.mid === 'crown' ? nozzle - 0.08 : F.mid === 'pyramid' ? y + (k % 2 ? 0.8 : 0.42) : yw;
      W.jet(cx + Math.cos(a) * jr, j0, cz + Math.sin(a) * jr, hh, fall, 0.2 + hh * 0.2, ph + k * 0.37);
    }
  }
  // the rim keeps a walker out of the water
  const cn = 12;
  for (let k = 0; k < cn; k++) {
    const a0 = (k / cn) * Math.PI * 2, a1 = ((k + 1) / cn) * Math.PI * 2;
    S.push(cx + Math.cos(a1) * r, cz + Math.sin(a1) * r, cx + Math.cos(a0) * r, cz + Math.sin(a0) * r, y, y + F.h + 0.55);
    S.push(cx + Math.cos(a0) * r, cz + Math.sin(a0) * r, cx + Math.cos(a1) * r, cz + Math.sin(a1) * r, y, y + F.h + 0.55);
  }
}

/**
 * A low lattice fence along a mapped line: a diamond-lattice screen between posts (drawn by the shader every
 * 1.25 m) under a square cap rail. Only the part of the line on the tile is built, so that every tile draws and
 * stops the walker on its own ground. Returns whether anything was built.
 */
function fence(B, S, w, y, o) {
  const T = o.tileSize, x0 = o.i * T, x1 = x0 + T, n0 = o.j * T, n1 = n0 + T;
  const h = w.h || 1;
  // painted the green of the garden's timber unless the plan gives a colour (`col`, linear rgb)
  const col = w.col || C.paint, rail = w.col ? [w.col[0] * 0.86, w.col[1] * 0.86, w.col[2] * 0.86] : C.paintDark;
  let u = 0, any = false;
  for (let k = 0; k + 1 < w.pts.length; k++) {
    const a = w.pts[k], b = w.pts[k + 1];
    const dx = b[0] - a[0], dn = b[1] - a[1];
    const l = Math.hypot(dx, dn);
    if (l < 1e-3) continue;
    // the part of the segment on this tile (Liang-Barsky)
    let t0 = 0, t1 = 1;
    const edge = (p, q) => {
      if (Math.abs(p) < 1e-12) return q >= 0;
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
      return true;
    };
    if (edge(-dx, a[0] - x0) && edge(dx, x1 - a[0]) && edge(-dn, a[1] - n0) && edge(dn, n1 - a[1]) && t1 - t0 > 1e-6) {
      const ax = a[0] + dx * t0, az = -(a[1] + dn * t0), bx = a[0] + dx * t1, bz = -(a[1] + dn * t1);
      B.panel(ax, az, bx, bz, y + 0.04, y + h, col, KIND.FENCE, 0, u + l * t0);
      // the cap rail
      const tx = (bx - ax) / (l * (t1 - t0)), tz = (bz - az) / (l * (t1 - t0));
      B.box((ax + bx) / 2, (az + bz) / 2, tx, tz, (l * (t1 - t0)) / 2 + 0.03, 0.035, y + h - 0.02, y + h + 0.05, rail, KIND.TIMBER);
      S.push(ax, az, bx, bz, y, y + h, bx, bz, ax, az, y, y + h);
      any = true;
    }
    u += l;
  }
  return any;
}

/** Where a piece of the plan stands (planar), to give it to one tile. */
function anchorOf(w) {
  if (w.c) return w.c;
  if (w.a) return w.a;
  if (w.ring) return w.ring[0];
  return [0, 0];
}

/**
 * The works of one tile.
 * @param {Object[]} works the plan (`gardenPlan().works`), planar metres
 * @param {{i: number, j: number, tileSize: number, y: number}} o `y` the ground the works stand on
 * @returns {{geometry: Object, water: Object, apron: Object|null, solids: Float32Array, holes: number[][], triangles: number, count: number}|null}
 *   `apron`: the gravel round the basins, flat on the ground (a decal: gardenworks.js)
 */
export function buildWorks(works, o) {
  if (!works || !works.length) return null;
  const T = o.tileSize;
  const B = new Builder();
  const A = new Builder();
  const W = new WaterBuilder();
  const S = [];
  let count = 0;
  /** what stands on a lawn takes the grass from under it: rings in planar metres */
  const holes = [];
  for (const w of works) {
    if (w.t === 'fence') {
      // a fence is long: every tile builds its own stretch
      if (fence(B, S, w, o.y, o)) count++;
      continue;
    }
    const p = anchorOf(w);
    if (Math.floor(p[0] / T) !== o.i || Math.floor(p[1] / T) !== o.j) continue;
    count++;
    if (w.t === 'fountain') {
      // no grass under the basin, nor on the gravel of its patch
      const ring = [];
      for (let k = 0; k < 14; k++) ring.push(w.c[0] + Math.cos((k / 14) * Math.PI * 2) * (w.r + 0.6), w.c[1] + Math.sin((k / 14) * Math.PI * 2) * (w.r + 0.6));
      holes.push(ring);
      if (w.patch) holes.push(w.patch.flat());
    } else if (w.t === 'booth') holes.push(w.ring.flat());
    if (w.t === 'berceau') berceau(B, S, w, o.y);
    else if (w.t === 'cabinet') cabinet(B, S, w, o.y);
    else if (w.t === 'gate') gate(B, S, w, o.y);
    else if (w.t === 'booth') booth(B, S, w, o.y);
    else if (w.t === 'fountain') fountain(B, W, S, w, o.y, A);
  }
  if (!count) return null;
  const geometry = B.result();
  return { geometry, water: W.result(), apron: A.count ? A.result() : null, solids: Float32Array.from(S), holes, triangles: geometry.index.length / 3, count };
}
