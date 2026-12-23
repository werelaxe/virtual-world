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
export const KIND = Object.freeze({ TIMBER: 0, LATTICE: 1, BERCEAU: 2, STONE: 3, PLANKS: 4, GILT: 5, CHEQUER: 6, TUFA: 7, FENCE: 8, GRAVEL: 9, TILES: 10, VAULT: 11, MASK: 12, SHELL: 13 });
/** Kinds of the water geometry's `aux.x`: `FALL` is a sheet of water running over a step. */
export const WATER = Object.freeze({ SURFACE: 0, JET: 1, VEIL: 2, FALL: 3 });
/** A vault or dome of hoops and laths with `share` (0..1) of it grown over: the share travels in the fraction of the kind. */
export const vaultKind = (share) => KIND.VAULT + Math.max(0, Math.min(0.95, share)) * 0.5;

/** Linear colours. */
const C = {
  // the green of the garden's timber, a warm one [S: photographs of the Cross promenade and of the Gerbovy square]
  paint: [0.056, 0.135, 0.043],
  paintDark: [0.046, 0.112, 0.036],
  gate: [0.032, 0.092, 0.05], // the darker, bluer green of the portals [S: photograph of the Crown fountain]
  gateDark: [0.024, 0.07, 0.038],
  gilt: [0.83, 0.56, 0.12],
  plank: [0.5, 0.5, 0.47], // the pale grey boards of the winter [S: photograph of the Crown fountain in autumn]
  black: [0.03, 0.028, 0.032],
  pink: [0.6, 0.46, 0.37], // pale pinkish travertine [S: photographs of the Gerbovy fountain]
  grey: [0.42, 0.41, 0.38],
  marble: [0.74, 0.72, 0.68],
  curb: [0.2, 0.185, 0.17], // the granite kerb of the pond
  slab: [0.17, 0.215, 0.27], // the blue-grey cushion under the Nereid [S: photograph of the Cross promenade]
  gravel: [0.434, 0.3, 0.201], // the rolled gravel of the squares: the footways of the ground (palette.js ROAD_COLORS.gravel)
  tufa: [0.44, 0.31, 0.22], // pinkish, as in the basins of the Gerbovy square
  tufaDark: [0.15, 0.127, 0.1], // the rockwork of the Crown
  rubble: [0.4, 0.37, 0.31], // the pale stones heaped round its foot
  mask: [0.5, 0.39, 0.17], // its ochre masks
  tiles: [0.6, 0.72, 0.66], // pale greenish floors
  floor: [0.3, 0.34, 0.31],
  roof: [0.045, 0.1, 0.06],
};

/**
 * The fountains by kind: rim (width, height, colour), outline (`foil` four round bays on the axes between notched
 * corners, `sides` a polygon, `square`; all turn with the garden: the plan's `rot`), the floor (`floor` kind,
 * `floorCol`), the middle piece (`mid`) and the jets (`jet` height of the middle one, `ring` [count, radius share,
 * height] of side jets).
 */
export const FOUNTAINS = {
  tsaritsyn: { rim: 0.46, h: 0.36, col: C.black, floor: KIND.CHEQUER, mid: 'tufa', jet: 2.9 },
  gerbovy: { rim: 0.6, h: 0.5, col: C.pink, foil: 0.925, floor: KIND.TILES, floorCol: C.tiles, mid: 'tufa', jet: 4.3, ring: [8, 0.62, 1.3] },
  octagon: { rim: 0.42, h: 0.42, col: C.grey, sides: 8, floor: KIND.TILES, floorCol: C.floor, mid: 'none', jet: 2.6 },
  pyramid: { rim: 0.42, h: 0.32, col: C.marble, square: true, floor: KIND.TILES, floorCol: C.tiles, mid: 'pyramid', jet: 0 },
  crown: { rim: 0.5, h: 0.28, col: C.marble, step: true, floorCol: C.marble, mid: 'crown', jet: 1.1, ring: [8, 0, 0.7] },
  nereid: { rim: 0.24, h: 0.24, col: C.marble, floor: KIND.TILES, floorCol: C.marble, mid: 'figure', jet: 0, ring: [4, 0.62, 0.35] },
  // the yard of the Dovecote: a low heap of tufa in the middle [S: photographs of the yard]
  'plain-dark': { rim: 0.32, h: 0.36, col: C.black, floor: KIND.TILES, floorCol: C.floor, mid: 'tufa', jet: 1.8 },
  plain: { rim: 0.32, h: 0.36, col: C.grey, floor: KIND.TILES, floorCol: C.floor, mid: 'none', jet: 1.6 },
};
/** Where the marble of the Nereid stands: the height of the top of her pedestal over the ground (summer-garden-nereid.js). */
export const NEREID_BASE = 0.8;

/** Unit outlines (points on or inside the unit circle or square, turning from +x to +z). */
function circle(n, rot = 0) {
  return Array.from({ length: n }, (_, k) => [Math.cos(rot + (k / n) * Math.PI * 2), Math.sin(rot + (k / n) * Math.PI * 2)]);
}
/** A square of half side 1. */
function squareOutline(rot) {
  return circle(4, rot + Math.PI / 4).map((p) => [p[0] * Math.SQRT2, p[1] * Math.SQRT2]);
}
/** The outline of the Gerbovy basin: four wide round bays on the axes, set forward of the corners by square notches. */
function foilOutline(rot, inner) {
  const out = [];
  const half = (34 * Math.PI) / 180;
  for (let q = 0; q < 4; q++) {
    const a = rot + (q * Math.PI) / 2;
    for (let k = -4; k <= 4; k++) out.push([Math.cos(a + (k / 4) * half), Math.sin(a + (k / 4) * half)]);
    const w = Math.PI / 2 - 2 * half;
    for (let k = 0; k <= 3; k++) out.push([Math.cos(a + half + (k / 3) * w) * inner, Math.sin(a + half + (k / 3) * w) * inner]);
  }
  return out;
}

/** Hash of a pair of numbers to 0..1 (phases of the jets, the lumps of the rockwork). */
function hash2(a, b) {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
}
/** Value noise of three numbers, 0..1. */
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const s = (t) => t * t * (3 - 2 * t);
  const fx = s(x - xi), fy = s(y - yi), fz = s(z - zi);
  const h = (a, b, c) => hash2(a * 1.31 + c * 7.17, b * 2.23 + c * 3.71);
  const l = (a, b, t) => a + (b - a) * t;
  const f = (c) => l(l(h(xi, yi, c), h(xi + 1, yi, c), fx), l(h(xi, yi + 1, c), h(xi + 1, yi + 1, c), fx), fy);
  return l(f(zi), f(zi + 1), fz);
}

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

  /** A vertex with its own normal. */
  vert(x, y, z, nx, ny, nz, u, v, col, kind, season = 0) {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.pos.push(x, y, z);
    this.nrm.push(nx / l, ny / l, nz / l);
    this.col.push(col[0], col[1], col[2]);
    this.aux.push(u, v, kind, season);
    return this.count - 1;
  }

  /** A square timber from p to q (world points), `w` across (level) and `h` high round the line. */
  beam(p, q, w, h, col, kind = KIND.TIMBER) {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2];
    const l = Math.hypot(dx, dy, dz);
    const f = Math.hypot(dx, dz);
    if (l < 1e-4 || f < 1e-6) return;
    const sx = -dz / f, sz = dx / f; // to the side, level
    const ux = (-dx / l) * (dy / f), uy = f / l, uz = (-dz / l) * (dy / f); // up, square to the line
    const c = (P, a, b) => [P[0] + sx * a + ux * b, P[1] + uy * b, P[2] + sz * a + uz * b];
    const s = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    for (let k = 0; k < 4; k++) {
      const [a0, b0] = s[k], [a1, b1] = s[(k + 1) % 4];
      this.quad(c(p, a1, b1), c(p, a0, b0), c(q, a0, b0), c(q, a1, b1), [[0, 0.1], [0, 0], [l, 0], [l, 0.1]], col, kind);
    }
  }

  /**
   * A moulding or a wall running round (cx, cz) along the outline `out` (unit points, see `circle`), its profile
   * `prof` points `[radius, y]`; a profile that climbs on the outside looks outwards. Corners of the outline
   * sharper than 35 degrees and of the profile sharper than 50 stay sharp, the rest is rounded.
   */
  ring(cx, cz, out, prof, col, kind, season = 0) {
    const n = out.length;
    // the outward normal of every edge of the outline, and at both its ends
    const en = [];
    for (let k = 0; k < n; k++) {
      const a = out[k], b = out[(k + 1) % n];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      en.push([dz / l, -dx / l, l]);
    }
    const soft = (a, b) => (a[0] * b[0] + a[1] * b[1] > 0.819 ? [a[0] + b[0], a[1] + b[1]] : null);
    // the outward normal of every piece of the profile (radial, up)
    const pn = [];
    for (let j = 0; j + 1 < prof.length; j++) {
      const dr = prof[j + 1][0] - prof[j][0], dy = prof[j + 1][1] - prof[j][1], l = Math.hypot(dr, dy) || 1;
      pn.push([dy / l, -dr / l]);
    }
    const mix = (a, b) => (b && a[0] * b[0] + a[1] * b[1] > 0.643 ? [a[0] + b[0], a[1] + b[1]] : a);
    const unit = (p) => {
      const l = Math.hypot(p[0], p[1]) || 1;
      return [p[0] / l, p[1] / l];
    };
    let u = 0;
    for (let k = 0; k < n; k++) {
      const a = out[k], b = out[(k + 1) % n];
      const na = unit(soft(en[(k + n - 1) % n], en[k]) || en[k]), nb = unit(soft(en[k], en[(k + 1) % n]) || en[k]);
      let v = 0;
      for (let j = 0; j + 1 < prof.length; j++) {
        const [r0, y0] = prof[j], [r1, y1] = prof[j + 1];
        const l = Math.hypot(r1 - r0, y1 - y0);
        if (l < 1e-6) continue;
        const m0 = unit(mix(pn[j], pn[j - 1])), m1 = unit(mix(pn[j], pn[j + 1]));
        const R = Math.max(r0, r1);
        const V = (p, r, y, q, m, uu, vv) => this.vert(cx + p[0] * r, y, cz + p[1] * r, q[0] * m[0], m[1], q[1] * m[0], uu, vv, col, kind, season);
        const A = r0 > 1e-6 ? V(a, r0, y0, na, m0, u * R, v) : -1;
        const D = r1 > 1e-6 ? V(a, r1, y1, na, m1, u * R, v + l) : -1;
        const Cc = V(b, r1, y1, nb, m1, (u + en[k][2]) * R, v + l);
        const Bb = r0 > 1e-6 ? V(b, r0, y0, nb, m0, (u + en[k][2]) * R, v) : -1;
        if (A < 0) {
          const A0 = V(a, r0, y0, na, m0, u * R, v);
          this.idx.push(A0, D, Cc);
        } else if (D < 0) this.idx.push(A, Cc, Bb);
        else this.idx.push(A, D, Cc, A, Cc, Bb);
        v += l;
      }
      u += en[k][2];
    }
  }

  /** A level floor on an outline; `uv` in metres of the garden's own axes (turned by `rot`). */
  floor(cx, cz, out, r, y, rot, col, kind, season = 0) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const V = (x, z) => this.vert(cx + x, y, cz + z, 0, 1, 0, x * c + z * s, -x * s + z * c, col, kind, season);
    const m = V(0, 0);
    const ring = out.map((p) => V(p[0] * r, p[1] * r));
    for (let k = 0; k < ring.length; k++) this.idx.push(m, ring[(k + 1) % ring.length], ring[k]);
  }

  /**
   * Rockwork: a lumpy body on the profile `prof` (`[radius, y]` from the foot to the top, the last radius 0),
   * `n` round, one row of vertices to a profile point; `amp` the depth of the lumps (share of the radius), `size`
   * their size in metres.
   */
  rock(cx, cz, prof, n, amp, size, col, stretch = 1, rot = 0) {
    const v0 = this.count;
    const m = prof.length;
    const P = [];
    const cr = Math.cos(rot), sr = Math.sin(rot);
    let v = 0;
    for (let j = 0; j < m; j++) {
      const [r, y] = prof[j];
      if (j) v += Math.hypot(r - prof[j - 1][0], y - prof[j - 1][1]);
      for (let k = 0; k <= n; k++) {
        const a = ((k % n) / n) * Math.PI * 2;
        const x0 = Math.cos(a) * r, z0 = Math.sin(a) * r;
        const q = 1 / size;
        const h = noise3((cx + x0) * q, y * q + 5, (cz + z0) * q) * 0.65 + noise3((cx + x0) * q * 2.3, y * q * 2.3, (cz + z0) * q * 2.3 + 9) * 0.35;
        const f = j === 0 ? 1 : 1 + (h - 0.45) * 2 * amp;
        const lx = x0 * f * stretch, lz = z0 * f;
        P.push([cx + lx * cr - lz * sr, y + (j && j < m - 1 ? (h - 0.5) * amp * 0.5 * Math.min(size, r) : 0), cz + lx * sr + lz * cr, (k / n) * 6.283 * Math.max(r, 0.15), v]);
      }
    }
    const N = P.map(() => [0, 0, 0]);
    const w = n + 1;
    const faces = [];
    const face = (a, b, c) => {
      const A = P[a], Bb = P[b], Cc = P[c];
      const ux = Bb[0] - A[0], uy = Bb[1] - A[1], uz = Bb[2] - A[2], vx = Cc[0] - A[0], vy = Cc[1] - A[1], vz = Cc[2] - A[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (Math.hypot(nx, ny, nz) < 1e-9) return;
      for (const i of [a, b, c]) {
        N[i][0] += nx;
        N[i][1] += ny;
        N[i][2] += nz;
      }
      faces.push(a, b, c);
    };
    for (let j = 0; j + 1 < m; j++) for (let k = 0; k < n; k++) {
      const a = j * w + k, b = a + 1, c = a + w, d = c + 1;
      face(a, c, d);
      face(a, d, b);
    }
    // the seam and the top share their normals
    for (let j = 0; j < m; j++) {
      const a = N[j * w], b = N[j * w + n];
      for (let i = 0; i < 3; i++) a[i] = b[i] = a[i] + b[i];
    }
    for (let i = 0; i < P.length; i++) {
      const [nx, ny, nz] = N[i], l = Math.hypot(nx, ny, nz);
      this.vert(P[i][0], P[i][1], P[i][2], l > 1e-12 ? nx : 0, l > 1e-12 ? ny : 1, l > 1e-12 ? nz : 0, P[i][3], P[i][4], col, KIND.TUFA);
    }
    for (const i of faces) this.idx.push(v0 + i);
  }

  /**
   * A mask or a shell set into the rockwork: a plate bent round its middle, looking along (dx, dz), `w` and `h` half
   * its width and height. Its outline and its relief are the shader's (gardenworks.js, `KIND.MASK`, `KIND.SHELL`).
   */
  plate(x, y, z, dx, dz, w, h, col, kind) {
    const v = [];
    for (const u of [-1, 0, 1]) for (const t of [-1, 1]) {
      const out = u ? 0 : w * 0.35;
      v.push(this.vert(x + dz * u * w + dx * out, y + t * h, z - dx * u * w + dz * out, dx + dz * u * 0.5, 0.1, dz - dx * u * 0.5, u, t, col, kind));
    }
    for (const k of [0, 2]) this.idx.push(v[k], v[k + 2], v[k + 3], v[k], v[k + 3], v[k + 1]);
  }
  shell(x, y, z, dx, dz, r) {
    this.plate(x, y, z, dx, dz, r * 0.75, r, C.marble, KIND.SHELL);
  }

  /** The acorn on a small post, gilded unless told otherwise. */
  finial(x, y, z, r, col = C.gilt, kind = KIND.GILT) {
    this.ring(x, z, circle(6), [[r * 0.32, y], [r * 0.3, y + r * 0.4], [r * 0.85, y + r * 0.9], [r, y + r * 1.4], [r * 0.7, y + r * 2], [0, y + r * 2.7]], col, kind);
  }

  /**
   * The turned pinnacle of a tall post (photographs of the Cross promenade and of the gates of the Gerbovy
   * square): a green vase with a gilded collar of swags, a slender concave spire and a gilded flame; about a
   * metre high at `s` 1.
   */
  pinnacle(x, y, z, s) {
    const o = circle(8, Math.PI / 8);
    const P = (a) => a.map(([r, h]) => [r * s, y + h * s]);
    this.ring(x, z, o, P([[0.16, 0], [0.15, 0.035], [0.08, 0.085], [0.075, 0.13], [0.1, 0.17]]), C.paint, KIND.TIMBER);
    this.ring(x, z, o, P([[0.1, 0.17], [0.19, 0.2], [0.21, 0.24], [0.15, 0.3]]), C.gilt, KIND.GILT);
    this.ring(x, z, o, P([[0.13, 0.3], [0.155, 0.335], [0.1, 0.42], [0.06, 0.58], [0.042, 0.76], [0.085, 0.79], [0.08, 0.82], [0.03, 0.83]]), C.paint, KIND.TIMBER);
    this.ring(x, z, circle(6), P([[0.03, 0.83], [0.075, 0.89], [0.06, 0.95], [0, 1.05]]), C.gilt, KIND.GILT);
  }

  /** A square post `2a` wide with a plinth and a moulded cap, from `y0` to `y1`; (tx, tz) along a side. */
  post(x, z, tx, tz, a, y0, y1, col = C.paint) {
    const out = squareOutline(Math.atan2(tz, tx));
    const cap = a * 0.5;
    this.ring(x, z, out, [[a * 1.18, y0], [a * 1.18, y0 + a * 1.6], [a, y0 + a * 1.8], [a, y1 - a * 1.1], [a * 1.12, y1 - a * 1.05], [a * 1.12, y1 - a * 0.8], [a * 1.4, y1 - a * 0.4], [a * 1.5, y1 - a * 0.1], [a * 1.5, y1], [0, y1 + cap * 0.3]], col, KIND.TIMBER);
    // the sunk panel of its faces: a darker board in a frame
    if (a > 0.12) for (let k = 0; k < 4; k++) {
      const an = Math.atan2(tz, tx) + (k * Math.PI) / 2, ux = Math.cos(an), uz = Math.sin(an);
      const px = x + ux * (a + 0.004), pz = z + uz * (a + 0.004);
      this.panel(px + uz * a * 0.62, pz - ux * a * 0.62, px - uz * a * 0.62, pz + ux * a * 0.62, y0 + a * 2.6, y1 - a * 2, C.paintDark, KIND.TIMBER);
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

  /** The surface inside a basin: a fan on the outline (`circle` ...) scaled by `r`. */
  surface(cx, cz, y, r, out) {
    const c = this.vert(cx, y, cz, WATER.SURFACE, 0, 0, r);
    const ring = out.map((p) => this.vert(cx + p[0] * r, y, cz + p[1] * r, WATER.SURFACE, 1, 0, r));
    for (let k = 0; k < ring.length; k++) this.idx.push(c, ring[(k + 1) % ring.length], ring[k]);
  }

  /** A sheet running over a step: a quad from the line a-b (its top) to the line d-c. */
  fall(a, b, c, d, phase) {
    const w = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const i = this.vert(...a, WATER.FALL, 0, phase, w);
    this.vert(...b, WATER.FALL, 0, phase, w);
    this.vert(...c, WATER.FALL, 1, phase, w);
    this.vert(...d, WATER.FALL, 1, phase, w);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** One skin of a turned body: `prof` points `[radius, y, t]`. */
  skin(x, z, prof, sides, kind, phase, spread) {
    let prev = null;
    for (const [r, y, t] of prof) {
      const ring = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + phase * 6.28;
        ring.push(this.vert(x + Math.cos(a) * r, y, z + Math.sin(a) * r, kind, t, phase, spread));
      }
      if (prev) for (let k = 0; k < sides; k++) this.idx.push(prev[k], prev[(k + 1) % sides], ring[(k + 1) % sides], prev[k], ring[(k + 1) % sides], ring[k]);
      prev = ring;
    }
  }

  /**
   * A jet: a foaming column from (x, y0, z) to the height `h` above it, and its fall down to `yw` close round the
   * column (photographs: a dense white plume, hardly wider than an arm's length at three metres), in two skins;
   * `slim` one of the strings of the Pyramid.
   */
  jet(x, y0, z, h, yw, phase, slim = false) {
    const r0 = slim ? 0.014 : 0.026 + h * 0.007;
    const top = y0 + h;
    this.skin(x, z, slim ? [[r0, y0, 0], [r0 * 2.2, y0 + h * 0.85, 0.85], [r0 * 1.2, top, 1]] : [[r0, y0, 0], [r0 * 1.4, y0 + h * 0.4, 0.4], [r0 * 2.1, y0 + h * 0.8, 0.8], [r0 * 1.7, top, 1]], slim ? 4 : 5, WATER.JET, phase, r0);
    const spread = slim ? 0.075 + h * 0.03 : 0.1 + h * 0.1;
    const f = (k, t) => [r0 + spread * k * Math.sqrt(t) * (0.75 + 0.25 * t), top - (top - yw) * t ** 1.5, t];
    if (slim) this.skin(x, z, [f(1, 0.02), f(1, 0.35), f(1, 1)], 5, WATER.VEIL, phase, spread);
    else {
      this.skin(x, z, [0, 0.12, 0.35, 0.65, 1].map((t) => f(0.5, t)), 7, WATER.VEIL, phase, spread * 0.5);
      this.skin(x, z, [0.03, 0.2, 0.5, 1].map((t) => f(1, t)), 9, WATER.VEIL, phase + 0.37, spread);
    }
  }

  result() {
    return { position: Float32Array.from(this.pos), aux: Float32Array.from(this.aux), index: Uint16Array.from(this.idx) };
  }
}

/**
 * A berceau (photographs of the Cross promenade): two lattice walls on a foot rail, a moulded rail at the spring,
 * a round vault of hoops and laths over the path, the linden trained over it; an arched portal at each open end,
 * the outer one between tall posts with pinnacles; a wall with a lunette at a blind one.
 */
function berceau(B, S, w, y) {
  const [ax, az] = [w.a[0], -w.a[1]], [bx, bz] = [w.b[0], -w.b[1]];
  const L = Math.hypot(bx - ax, bz - az);
  if (L < 1) return;
  const tx = (bx - ax) / L, tz = (bz - az) / L;
  const nx = -tz, nz = tx;
  const hw = w.w / 2, hs = w.spring;
  const ARC = 10;
  const vault = vaultKind(0.62);
  // the round of the vault from one wall over to the other: (across, height, metres along it)
  const arc = [];
  for (let k = 0; k <= ARC; k++) {
    const a = Math.PI - (k / ARC) * Math.PI;
    arc.push([Math.cos(a) * hw, hs + Math.sin(a) * hw, (k / ARC) * Math.PI * hw]);
  }
  const parts = Math.max(1, Math.round(L / 4));
  const at = (s, c, h) => [ax + tx * s + nx * c, y + h, az + tz * s + nz * c];
  for (let p = 0; p < parts; p++) {
    const s0 = (L * p) / parts, s1 = (L * (p + 1)) / parts;
    for (const sd of [-1, 1]) B.quad(at(s0, sd * hw, 0), at(s1, sd * hw, 0), at(s1, sd * hw, hs), at(s0, sd * hw, hs), [[s0, 0], [s1, 0], [s1, hs], [s0, hs]], C.paint, KIND.BERCEAU);
    for (let k = 0; k < ARC; k++) {
      const [c0, h0, v0] = arc[k], [c1, h1, v1] = arc[k + 1];
      B.quad(at(s0, c0, h0), at(s1, c0, h0), at(s1, c1, h1), at(s0, c1, h1), [[s0, v0], [s1, v0], [s1, v1], [s0, v1]], C.paint, vault);
    }
  }
  // the rails: at the spring of the vault (inside) and at the foot
  for (const sd of [-1, 1]) {
    B.beam(at(0, sd * (hw - 0.04), hs), at(L, sd * (hw - 0.04), hs), 0.1, 0.09, C.paint);
    B.beam(at(0, sd * hw, 0.13), at(L, sd * hw, 0.13), 0.06, 0.08, C.paintDark);
  }
  // an arch of moulded timber round the end of the vault
  const arch = (s, dir, band, deep) => {
    const f = 1 + band / hw;
    const o = s + dir * deep;
    for (let k = 0; k < ARC; k++) {
      const [c0, h0] = arc[k], [c1, h1] = arc[k + 1];
      const p0 = [c0 * f, hs + (h0 - hs) * f], p1 = [c1 * f, hs + (h1 - hs) * f];
      const uv = [[0, 0], [0.4, 0], [0.4, band], [0, band]];
      B.quad(at(o, c0, h0), at(o, c1, h1), at(o, p1[0], p1[1]), at(o, p0[0], p0[1]), uv, C.paint, KIND.TIMBER);
      B.quad(at(o, p0[0], p0[1]), at(o, p1[0], p1[1]), at(s - dir * 0.05, p1[0], p1[1]), at(s - dir * 0.05, p0[0], p0[1]), uv, C.paintDark, KIND.TIMBER);
      B.quad(at(o, c0, h0), at(o, c1, h1), at(s - dir * 0.05, c1, h1), at(s - dir * 0.05, c0, h0), uv, C.paintDark, KIND.TIMBER);
    }
  };
  const portal = (s, dir, tall) => {
    arch(s, dir, tall ? 0.16 : 0.12, tall ? 0.1 : 0.07);
    for (const sd of [-1, 1]) {
      // the jamb under the arch, and beside it the tall post of the outer portal
      const j = tall ? 0.09 : 0.075;
      const qx = ax + tx * s + nx * sd * (hw + j), qz = az + tz * s + nz * sd * (hw + j);
      B.box(qx, qz, tx, tz, tall ? 0.1 : 0.07, j, y, y + hs, C.paint, KIND.TIMBER);
      if (!tall) continue;
      const px = qx + nx * sd * 0.3, pz = qz + nz * sd * 0.3;
      B.post(px, pz, tx, tz, 0.165, y, y + hs + 0.75);
      B.pinnacle(px, y + hs + 0.77, pz, 1.0);
    }
  };
  portal(0, -1, false);
  if (w.closed) {
    // a wall of lattice with the lunette of the vault
    const px = bx, pz = bz;
    B.panel(px - nx * hw, pz - nz * hw, px + nx * hw, pz + nz * hw, y, y + hs, C.paint, KIND.BERCEAU, 0, 0.5);
    for (let k = 0; k < ARC; k++) {
      const [c0, h0] = arc[k], [c1, h1] = arc[k + 1];
      B.tri(at(L, c0, h0), at(L, c1, h1), at(L, 0, hs), [[c0 + hw, h0 - hs], [c1 + hw, h1 - hs], [hw, 0]], C.paint, vault);
    }
    B.beam(at(L - 0.03, -hw, hs), at(L - 0.03, hw, hs), 0.08, 0.09, C.paint);
  } else portal(L, 1, true);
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

/**
 * A green cabinet (photographs of the Tsaritsyn square): a cornice on the green walls of the alcove, an airy dome
 * of hoops and laths, hardly grown over, an arched portal between two posts.
 */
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
    B.beam(at(A[0], A[1], top), at(Bq[0], Bq[1], top), 0.12, 0.14, C.paint);
  }
  // the dome: a cloister vault of hoops and laths, four curved sides
  const RINGS = 7, rise = 1.45, dome = vaultKind(0.1);
  const row = (f) => [f > 0.999 ? 0.13 : Math.max(0.13, h * Math.cos((f * Math.PI) / 2) ** 0.85), top + 0.07 + rise * Math.sin((f * Math.PI) / 2)];
  let v0 = 0;
  for (let j = 0; j < RINGS; j++) {
    const [s0, y0] = row(j / RINGS), [s1, y1] = row((j + 1) / RINGS);
    const v1 = v0 + Math.hypot(s1 - s0, y1 - y0);
    const q0 = [[-s0, -s0], [s0, -s0], [s0, s0], [-s0, s0]], q1 = [[-s1, -s1], [s1, -s1], [s1, s1], [-s1, s1]];
    for (let k = 0; k < 4; k++) {
      const k1 = (k + 1) % 4;
      B.quad(at(q0[k][0], q0[k][1], y0), at(q0[k1][0], q0[k1][1], y0), at(q1[k1][0], q1[k1][1], y1), at(q1[k][0], q1[k][1], y1), [[k * 3.6 - s0, v0], [k * 3.6 + s0, v0], [k * 3.6 + s1, v1], [k * 3.6 - s1, v1]], C.paint, dome);
      // the hip between two sides
      B.beam(at(q0[k][0], q0[k][1], y0), at(q1[k][0], q1[k][1], y1), 0.07, 0.07, C.paint);
    }
    v0 = v1;
  }
  const apex = at(0, 0, top + 0.07 + rise);
  B.box(apex[0], apex[2], tx, tz, 0.17, 0.17, apex[1] - 0.05, apex[1] + 0.1, C.paint, KIND.TIMBER);
  B.pinnacle(apex[0], apex[1] + 0.1, apex[2], 0.7);
  // the portal: two posts at the ends of the walls, a round arch between them
  const [d0, d1] = w.door;
  const P0 = [d0[0], -d0[1]], P1 = [d1[0], -d1[1]];
  const dl = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) || 1;
  const ux = (P1[0] - P0[0]) / dl, uz = (P1[1] - P0[1]) / dl;
  for (const P of [P0, P1]) {
    B.post(P[0], P[1], ux, uz, 0.1, y, y + top + 0.3);
    B.finial(P[0], y + top + 0.32, P[1], 0.09);
  }
  const N = 8, rr = dl / 2 - 0.1, ys = top - 0.12 - rr;
  for (let k = 0; k < N; k++) {
    const a0 = Math.PI - (k / N) * Math.PI, a1 = Math.PI - ((k + 1) / N) * Math.PI;
    const p = (a, r) => [P0[0] + ux * (dl / 2 + Math.cos(a) * r), y + ys + Math.sin(a) * r, P0[1] + uz * (dl / 2 + Math.cos(a) * r)];
    B.beam(p(a0, rr), p(a1, rr), 0.1, 0.09, C.paint);
    // the lattice of the spandrels, between the arch and the cornice
    const a = p(a0, rr), b = p(a1, rr);
    const u0 = dl / 2 + Math.cos(a0) * rr, u1 = dl / 2 + Math.cos(a1) * rr;
    if (u1 - u0 > 0.01) B.quad(a, b, [b[0], y + top, b[2]], [a[0], y + top, a[2]], [[u0, a[1] - y], [u1, b[1] - y], [u1, top], [u0, top]], C.paint, KIND.LATTICE);
  }
  void S;
}

/**
 * A lattice gate of a bosquet (photograph of the Gerbovy square): two tall posts with pinnacles, two open leaves,
 * wings to the ends of its fence under a rail that sweeps down in a hollow curve to a lower post.
 */
function gate(B, S, w, y) {
  const cx = w.c[0], cz = -w.c[1];
  const E = w.ends.map((p) => [p[0], -p[1]]);
  let tx = E[1][0] - E[0][0], tz = E[1][1] - E[0][1];
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl;
  tz /= tl;
  const nx = -tz, nz = tx;
  const hw = w.w / 2, ph = 3.1, pa = 0.15;
  const posts = [[cx - tx * (hw + pa), cz - tz * (hw + pa)], [cx + tx * (hw + pa), cz + tz * (hw + pa)]];
  posts.forEach((P, i) => {
    B.post(P[0], P[1], tx, tz, pa, y, y + ph);
    B.pinnacle(P[0], y + ph + 0.02, P[1], 0.95);
    // the leaf, swung open into the bosquet
    const sd = i ? -1 : 1;
    const hx = P[0] + tx * sd * pa, hz = P[1] + tz * sd * pa;
    const ang = 1.25;
    const lx = hx + (tx * sd * Math.cos(ang) + nx * Math.sin(ang)) * (hw - 0.05), lz = hz + (tz * sd * Math.cos(ang) + nz * Math.sin(ang)) * (hw - 0.05);
    B.panel(hx, hz, lx, lz, y + 0.08, y + 2.0, C.paint, KIND.LATTICE);
    B.beam([hx, y + 2.03, hz], [lx, y + 2.03, lz], 0.06, 0.08, C.paint);
    B.box(lx, lz, tx, tz, 0.04, 0.04, y + 0.06, y + 2.12, C.paint, KIND.TIMBER);
    S.push(hx, hz, lx, lz, y, y + 1.2, lx, lz, hx, hz, y, y + 1.2);
    // the wing: lattice under the sweeping rail, from the post to the end of the fence
    const e = E[i];
    const wx = P[0] - tx * sd * pa, wz = P[1] - tz * sd * pa;
    const wl = Math.hypot(e[0] - wx, e[1] - wz);
    if (wl > 0.3) {
      const N = 6;
      const hh = (f) => 1.72 + 1.1 * (1 - f) ** 2.6 + 0.3 * f ** 5;
      for (let k = 0; k < N; k++) {
        const f0 = k / N, f1 = (k + 1) / N;
        const h0 = hh(f0), h1 = hh(f1);
        const a = [wx + (e[0] - wx) * f0, wz + (e[1] - wz) * f0], b = [wx + (e[0] - wx) * f1, wz + (e[1] - wz) * f1];
        B.quad([a[0], y + 0.05, a[1]], [b[0], y + 0.05, b[1]], [b[0], y + h1, b[1]], [a[0], y + h0, a[1]], [[f0 * wl, 0.05], [f1 * wl, 0.05], [f1 * wl, h1], [f0 * wl, h0]], C.paint, KIND.LATTICE);
        B.beam([a[0], y + h0, a[1]], [b[0], y + h1, b[1]], 0.09, 0.1, C.paint);
      }
      B.post(e[0], e[1], tx, tz, 0.1, y, y + 2.15);
      B.pinnacle(e[0], y + 2.16, e[1], 0.6);
      S.push(wx, wz, e[0], e[1], y, y + 1.2, e[0], e[1], wx, wz, y, y + 1.2);
    }
  });
}

/**
 * An arched portal in a row of the trellis where an alley crosses it (photograph of the Crown fountain in autumn):
 * a round arch on posts over the alley; either side of it a bay under a lintel with a broken scroll pediment, in
 * which a statue behind shows as in a frame; open lattice over the bays up to the walls' height; on the crown of the
 * arch a little openwork aedicule between volutes. `ends` where the walls of the row stop.
 */
function portal(B, S, w, y) {
  const E = w.ends.map((p) => [p[0], -p[1]]);
  let tx = E[1][0] - E[0][0], tz = E[1][1] - E[0][1];
  const L = Math.hypot(tx, tz);
  if (L < 3) return;
  tx /= L;
  tz /= L;
  const nx = -tz, nz = tx;
  const cx = (E[0][0] + E[1][0]) / 2, cz = (E[0][1] + E[1][1]) / 2;
  const a = 0.13, H = L / 2;
  const R = Math.min(1.45, 1.2 + Math.max(0, L - 5.9) * 0.15); // the arch grows a little with a wide crossing
  const under = 1.98, hs = under + 0.18, band = 0.22, deep = 0.17, R1 = R + band, top = 2.98;
  const at = (s, h, d = 0) => [cx + tx * s + nx * d, y + h, cz + tz * s + nz * d];
  const uv0 = [[0, 0], [0.4, 0], [0.4, 0.2], [0, 0.2]];
  // the arch: two faces, the soffit and the back
  const N = 16;
  const P = (k, r) => [Math.cos(Math.PI * (1 - k / N)) * r, hs + Math.sin(Math.PI * (1 - k / N)) * r];
  for (let k = 0; k < N; k++) {
    const i0 = P(k, R), i1 = P(k + 1, R), o0 = P(k, R1), o1 = P(k + 1, R1);
    B.quad(at(...i0, deep), at(...i1, deep), at(...o1, deep), at(...o0, deep), uv0, C.gate, KIND.TIMBER);
    B.quad(at(...i1, -deep), at(...i0, -deep), at(...o0, -deep), at(...o1, -deep), uv0, C.gate, KIND.TIMBER);
    B.quad(at(...i1, deep), at(...i0, deep), at(...i0, -deep), at(...i1, -deep), uv0, C.gateDark, KIND.TIMBER);
    B.quad(at(...o0, deep), at(...o1, deep), at(...o1, -deep), at(...o0, -deep), uv0, C.gate, KIND.TIMBER);
  }
  for (const sd of [-1, 1]) {
    for (const s of [R + a, H - a]) {
      const q = at(sd * s, 0);
      B.post(q[0], q[2], tx, tz, a, y, y + under, C.gate);
      for (const f of [-1, 1]) {
        const g = at(sd * s - a * f, 0, a * f), e = at(sd * s + a * f, 0, a * f), g1 = at(sd * s + a * f, 0, -a * f);
        S.push(g[0], g[2], e[0], e[2], y, y + under, e[0], e[2], g1[0], g1[2], y, y + under);
      }
    }
    // the lintel over the bay, in two mouldings
    const s0 = R - 0.03, s1 = H + 0.04;
    B.beam(at(sd * s0, under + 0.05), at(sd * s1, under + 0.05), 0.3, 0.1, C.gate);
    B.beam(at(sd * (s0 - 0.03), under + 0.14), at(sd * (s1 + 0.03), under + 0.14), 0.4, 0.08, C.gate);
    // the broken pediment: two scrolls that climb to the middle and curl, between them a small post with a ball
    const b0 = R1 + 0.02, b1 = H + 0.02, mid = (b0 + b1) / 2, half = (b1 - b0) / 2, M = 4;
    const rise = Math.min(0.24, 0.1 + half * 0.2), gap = 0.12;
    const hh = (f) => 0.05 + rise * (f * f * (3 - 2 * f));
    for (const e of [-1, 1]) {
      for (let k = 0; k < M; k++) {
        const f0 = k / M, f1 = (k + 1) / M;
        const u0 = sd * (mid + e * (half - (half - gap) * f0)), u1 = sd * (mid + e * (half - (half - gap) * f1));
        const h0 = hs + hh(f0), h1 = hs + hh(f1);
        for (const d of [0.06, -0.06]) B.quad(at(u0, hs, d), at(u1, hs, d), at(u1, h1, d), at(u0, h0, d), uv0, C.gateDark, KIND.TIMBER);
        B.beam(at(u0, h0), at(u1, h1), 0.17, 0.07, C.gate);
      }
      // the curl: an octagon at the end of the scroll
      const c = [sd * (mid + e * (gap + 0.01)), hs + hh(1) - 0.05], r = 0.075;
      for (let k = 0; k < 6; k++) {
        const g = (q) => [c[0] + Math.cos((q / 6) * Math.PI * 2) * r, c[1] + Math.sin((q / 6) * Math.PI * 2) * r];
        const p0 = g(k), p1 = g(k + 1);
        B.quad(at(...p0, 0.09), at(...p1, 0.09), at(...p1, -0.09), at(...p0, -0.09), uv0, C.gate, KIND.TIMBER);
        for (const d of [0.09, -0.09]) B.tri(at(...c, d), at(...p0, d), at(...p1, d), [[0, 0], [0.1, 0], [0.1, 0.1]], C.gate, KIND.TIMBER);
      }
    }
    const m = at(sd * mid, 0);
    B.box(m[0], m[2], tx, tz, 0.035, 0.035, y + hs, y + hs + rise + 0.02, C.gate, KIND.TIMBER);
    B.finial(m[0], y + hs + rise + 0.02, m[2], 0.06, C.gate, KIND.TIMBER);
    // the open lattice over the bay, cut by the arch, under a rail
    const J = 5;
    const edge = (h) => Math.sqrt(Math.max(0, (R1 - 0.03) ** 2 - (h - hs) ** 2));
    for (let j = 0; j < J; j++) {
      const h0 = hs + ((top - hs) * j) / J, h1 = hs + ((top - hs) * (j + 1)) / J;
      const e0 = edge(h0), e1 = edge(h1);
      B.quad(at(sd * e0, h0), at(sd * H, h0), at(sd * H, h1), at(sd * e1, h1), [[e0, h0 - 1.9], [H, h0 - 1.9], [H, h1 - 1.9], [e1, h1 - 1.9]], C.gate, KIND.LATTICE);
    }
    B.beam(at(sd * edge(top), top), at(sd * (H + 0.06), top), 0.12, 0.09, C.gate);
    const e = at(sd * (H - 0.03), 0);
    B.box(e[0], e[2], tx, tz, 0.045, 0.045, y + hs, y + top, C.gate, KIND.TIMBER);
    // the volute that carries the aedicule: a hollow curve from the back of the arch to its shoulder
    const ya = hs + R1 - 0.05, V = 5;
    const vx = (f) => 0.27 + 0.4 * (1 - f) ** 2.4;
    for (let k = 0; k < V; k++) {
      const f0 = k / V, f1 = (k + 1) / V;
      const foot = (s) => hs + Math.sqrt(Math.max(0, R1 * R1 - s * s)) - 0.02;
      const x0 = vx(f0), x1 = vx(f1), y0 = foot(x0) + (ya + 0.62 - foot(x0)) * f0, y1 = foot(x1) + (ya + 0.62 - foot(x1)) * f1;
      for (const d of [0.04, -0.04]) B.quad(at(sd * 0.25, y0, d), at(sd * x0, y0, d), at(sd * x1, y1, d), at(sd * 0.25, y1, d), uv0, C.gateDark, KIND.TIMBER);
      B.beam(at(sd * x0, y0), at(sd * x1, y1), 0.13, 0.05, C.gate);
    }
    // the stile of the aedicule
    const st = at(sd * 0.24, 0);
    B.box(st[0], st[2], tx, tz, 0.05, 0.08, y + ya - 0.08, y + ya + 0.66, C.gate, KIND.TIMBER);
  }
  const ya = hs + R1 - 0.05;
  B.beam(at(-0.3, ya + 0.02), at(0.3, ya + 0.02), 0.24, 0.1, C.gate);
  B.beam(at(-0.4, ya + 0.69), at(0.4, ya + 0.69), 0.28, 0.07, C.gate);
  B.quad(at(-0.2, ya + 0.06), at(0.2, ya + 0.06), at(0.2, ya + 0.66), at(-0.2, ya + 0.66), [[0.05, 0.3], [0.45, 0.3], [0.45, 0.9], [0.05, 0.9]], C.gate, KIND.FENCE);
  // its round head, a fan of laths under a hoop
  const K = 6, rh = 0.27;
  for (let k = 0; k < K; k++) {
    const g = (q, r) => [Math.cos(Math.PI * (1 - q / K)) * r, ya + 0.72 + Math.sin(Math.PI * (1 - q / K)) * r];
    const p0 = g(k, rh), p1 = g(k + 1, rh);
    B.beam(at(...p0), at(...p1), 0.12, 0.05, C.gate);
    B.beam(at(...g(k + 0.5, 0.02)), at(...g(k + 0.5, rh)), 0.03, 0.03, C.gate);
  }
  const f = at(0, 0);
  B.finial(f[0], y + ya + 0.72 + rh + 0.02, f[2], 0.06, C.gate, KIND.TIMBER);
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
 * The Pyramid (photograph of the fountain): in the middle of the square basin a square platform of white marble
 * with a pool on it; down the middle of each of its sides three steps, over which the water runs, between sloping
 * cheeks with little posts; on the pool a square of jets, higher towards the middle.
 */
function pyramidPlatform(B, W, cx, cz, y, yw, gr) {
  const R = 2.7, top = yw + 0.6, pool = top - 0.06;
  const sq = squareOutline(gr);
  const M = C.marble;
  B.ring(cx, cz, sq, [[R, y + 0.05], [R, top - 0.05], [R + 0.025, top - 0.045], [R + 0.025, top], [R - 0.2, top], [R - 0.2, pool - 0.12]], M, KIND.STONE);
  B.floor(cx, cz, sq, R - 0.2, pool - 0.12, gr, C.tiles, KIND.TILES);
  W.surface(cx, cz, pool, R - 0.2, sq);
  for (let q = 0; q < 4; q++) {
    const a = gr + (q * Math.PI) / 2, dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx;
    const at = (o, b, h) => [cx + dx * o + sx * b, h, cz + dz * o + sz * b];
    const hb = 1.05, tread = 0.42;
    // the steps: broad rounded lips of marble, water over each
    let prev = pool + 0.015, from = R - 0.21;
    for (let k = 0; k < 3; k++) {
      const h = top - 0.02 - 0.17 * (k + 1), out = R + tread * (k + 1);
      const m = at(R + (out - R) / 2, 0, 0);
      B.box(m[0], m[2], dx, dz, (out - R) / 2, hb, y + 0.05, h, M, KIND.STONE);
      W.fall(at(from, -hb, prev), at(from, hb, prev), at(R + tread * k + 0.03, hb, prev), at(R + tread * k + 0.03, -hb, prev), q * 0.21 + k * 0.33);
      W.fall(at(R + tread * k + 0.03, -hb, prev), at(R + tread * k + 0.03, hb, prev), at(R + tread * k + 0.07, hb, h + 0.02), at(R + tread * k + 0.07, -hb, h + 0.02), q * 0.21 + k * 0.33 + 0.1);
      prev = h + 0.02;
      from = R + tread * k + 0.07;
    }
    const end = R + tread * 3 + 0.03;
    W.fall(at(from, -hb, prev), at(from, hb, prev), at(end, hb, prev), at(end, -hb, prev), q * 0.21 + 0.8);
    W.fall(at(end, -hb, prev), at(end, hb, prev), at(end + 0.05, hb, yw), at(end + 0.05, -hb, yw), q * 0.21 + 0.9);
    for (const sd of [-1, 1]) {
      // the cheek: a wall that slopes with the steps, a post with a little dome at each end
      const b0 = sd * (hb + 0.02), b1 = sd * (hb + 0.24), o1 = R + tread * 3 + 0.05;
      const hA = top + 0.04, hB = yw + 0.22;
      for (const b of [b0, b1]) B.quad(at(R, b, y + 0.05), at(o1, b, y + 0.05), at(o1, b, hB), at(R, b, hA), [[0, 0], [1.3, 0], [1.3, 0.4], [0, 0.8]], M, KIND.STONE);
      B.quad(at(R, b0, hA), at(o1, b0, hB), at(o1, b1, hB), at(R, b1, hA), [[0, 0], [1.4, 0], [1.4, 0.22], [0, 0.22]], M, KIND.STONE);
      for (const [o, h] of [[R + 0.02, top + 0.16], [o1 + 0.12, yw + 0.4]]) {
        const c = at(o, sd * (hb + 0.13), 0);
        const pr = [[0.15, y + 0.05], [0.15, h - 0.03], [0.175, h - 0.02], [0.175, h], [0.11, h + 0.02], [0.085, h + 0.06], [0, h + 0.085]];
        B.ring(c[0], c[2], circle(8, gr + Math.PI / 8), pr, M, KIND.STONE);
      }
    }
  }
  // the jets: seven by seven, a pyramid of water
  const H = [4.3, 3.0, 2.15, 1.45];
  const c = Math.cos(gr), s = Math.sin(gr);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const u = i * 0.42, v = j * 0.42, m = Math.max(Math.abs(i), Math.abs(j));
    const ph = hash2(i * 3.1 + 7, j * 5.3 + 2);
    W.jet(cx + u * c - v * s, pool, cz + u * s + v * c, H[m] * (0.97 + 0.06 * ph), pool, ph, m > 0);
  }
  return top;
}

/** The rockwork of the Crown: the column in the raised basin with its shells and masks, the heaps in the channel. */
function crownRocks(B, cx, cz, y, yb, gr, rh) {
  // a waist over the rubble of the foot, a belly, a neck and the flaring crown
  const P = [[1.1, 0], [0.95, 0.3], [0.68, 0.6], [0.54, 0.92], [0.6, 1.2], [0.86, 1.42], [0.98, 1.66], [0.92, 1.92], [0.66, 2.14], [0.56, 2.3], [0.68, 2.48], [0.92, 2.66], [1.0, 2.84], [0.8, 2.93], [0.35, 2.9], [0, 2.9]];
  B.rock(cx, cz, P.map(([r, h]) => [r, yb + h]), 22, 0.15, 0.2, C.tufaDark);
  // pale stones lie heaped against the foot, the lowest in the water
  for (let k = 0; k < 9; k++) {
    const a = gr + ((k + 0.5) * Math.PI * 2) / 9 + (hash2(k, cx) - 0.5) * 0.3, d = 1.12 + 0.16 * hash2(cz, k), s = 0.8 + 0.4 * hash2(k, cz);
    B.rock(cx + Math.cos(a) * d, cz + Math.sin(a) * d, [[0.5 * s, yb], [0.46 * s, yb + 0.14 * s], [0.28 * s, yb + 0.29 * s], [0, yb + 0.33 * s]], 7, 0.3, 0.17, C.rubble, 1.2, a + Math.PI / 2);
  }
  for (let k = 0; k < 12; k++) {
    // ochre masks and white shells by turns, six of each, round the belly and round the crown [S: photograph]
    const a = gr + (k * Math.PI) / 6, dx = Math.cos(a), dz = Math.sin(a), e = a + Math.PI / 6, ex = Math.cos(e), ez = Math.sin(e);
    if (k % 2) {
      B.shell(cx + dx * 1.01, yb + 1.56 + 0.08 * hash2(k, cx), cz + dz * 1.01, dx, dz, 0.11);
      B.shell(cx + ex * 1.03, yb + 2.7 + 0.06 * hash2(k, cz), cz + ez * 1.03, ex, ez, 0.11);
    } else {
      B.plate(cx + dx * 0.99, yb + 1.62, cz + dz * 0.99, dx, dz, 0.19, 0.24, C.mask, KIND.MASK);
      B.plate(cx + ex * 1.0, yb + 2.7, cz + ez * 1.0, ex, ez, 0.15, 0.2, C.mask, KIND.MASK);
    }
  }
  // the ridges of the channel: humps of uneven size run together, with a white shell here and there
  for (let q = 0; q < 4; q++) {
    for (let m = -2; m <= 2; m++) {
      const a = gr + Math.PI / 4 + (q * Math.PI) / 2 + m * 0.2, sz = (1 - 0.1 * Math.abs(m)) * (0.8 + 0.36 * hash2(q * 3 + m, cz));
      B.rock(cx + Math.cos(a) * rh, cz + Math.sin(a) * rh, [[0.72, 0], [0.76, 0.16], [0.68, 0.36], [0.54, 0.52], [0.33, 0.64], [0.14, 0.69], [0, 0.68]].map(([r, h]) => [r * sz, y + 0.05 + h * sz]), 13, 0.34, 0.2, C.tufaDark, 1.2, a + Math.PI / 2);
      if (hash2(q + 7 * m, cx) > 0.45) B.shell(cx + Math.cos(a) * (rh + 0.62 * sz), y + 0.05 + 0.42 * sz, cz + Math.sin(a) * (rh + 0.62 * sz), Math.cos(a), Math.sin(a), 0.07);
    }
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
  // bays and sides look down the alleys of the garden
  const gr = w.rot || 0;
  let out, inner = 1;
  if (F.foil) {
    out = foilOutline(gr, F.foil);
    inner = F.foil;
  } else if (F.square) out = squareOutline(gr);
  else if (F.sides) {
    out = circle(F.sides, Math.PI / F.sides + gr);
    inner = Math.cos(Math.PI / F.sides);
  } else out = circle(r > 5 ? 64 : r > 3 ? 48 : 36, gr);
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
  const ri = r - F.rim, h = F.h;
  // the rim: a foot, a sunk face and a broad rounded coping that hangs a little over the water
  const c0 = h * 0.52, cr = (h - c0) / 2, cm = (h + c0) / 2;
  const prof = [[r + 0.05, 0], [r + 0.05, h * 0.2], [r + 0.02, h * 0.26], [r - 0.03, h * 0.3], [r - 0.03, c0 - 0.01], [r + 0.01, c0]];
  for (let k = 1; k <= 4; k++) prof.push([r + 0.01 + Math.sin((k / 4) * Math.PI) * cr * 0.55 - (k === 4 ? 0.03 : 0), cm - Math.cos((k / 4) * Math.PI) * cr]);
  prof.push([ri + 0.04, h], [ri - 0.01, h - 0.02], [ri - 0.02, h - 0.06], [ri + 0.03, h - 0.09], [ri + 0.03, 0.05]);
  if (F.step) prof.unshift([r + 0.5, 0], [r + 0.5, 0.12], [r + 0.47, 0.14], [r + 0.05, 0.14]);
  B.ring(cx, cz, out, prof.map(([pr, py]) => [pr, y + py]), F.col, KIND.STONE);
  B.floor(cx, cz, out, ri + 0.03, y + 0.05, gr, F.floorCol || C.marble, F.floor || KIND.STONE);
  const yw = y + h - 0.13;
  // the winter boarding covers the basin, unless the middle piece decides otherwise
  let coverR = r + 0.12, lid = y + h + 0.06;
  /** @type {{y: number, r: number}|null} a second, higher water inside the basin */
  let upper = null;
  // the middle piece
  let nozzle = y + 0.3;
  const mound = (x, z, mr, mh) => B.rock(x, z, [[mr, y + 0.05], [mr * 0.92, y + 0.05 + mh * 0.45], [mr * 0.62, y + 0.05 + mh * 0.8], [mr * 0.2, y + 0.05 + mh], [0, y + 0.05 + mh]], 11, 0.2, 0.16, C.tufa);
  if (F.mid === 'tufa') {
    const mh = h + 0.1;
    mound(cx, cz, 0.55, mh);
    nozzle = y + 0.05 + mh;
  } else if (F.mid === 'crown') {
    // the Crown (photograph): inside the wide low kerb a raised round basin of white marble on two steps, its
    // floor chequered; in its middle a column of dark rockwork with white shells; four long heaps of the same
    // rock lie in the outer ring, between the alleys
    const rb = Math.min(3.0, ri * 0.52), hb = 0.72, yb = y + hb - 0.22;
    const o = circle(32, gr);
    B.ring(cx, cz, o, [[rb + 0.6, 0.05], [rb + 0.6, 0.24], [rb + 0.56, 0.27], [rb + 0.3, 0.27], [rb + 0.3, 0.46], [rb + 0.26, 0.49], [rb + 0.04, 0.49], [rb + 0.04, hb - 0.1], [rb + 0.1, hb - 0.06], [rb + 0.1, hb - 0.01], [rb + 0.08, hb], [rb - 0.18, hb], [rb - 0.2, hb - 0.03], [rb - 0.2, hb - 0.22]].map(([a, b]) => [a, y + b]), C.marble, KIND.STONE);
    B.floor(cx, cz, o, rb - 0.2, yb, gr, C.marble, KIND.CHEQUER);
    crownRocks(B, cx, cz, y, yb, gr, (ri + rb + 0.6) / 2);
    nozzle = yb + 2.92;
    // the upper water, in the raised basin; the winter boards cover that basin and case the column
    upper = { y: y + hb - 0.09, r: rb - 0.2 };
    coverR = rb + 0.68;
    lid = y + hb + 0.06;
  } else if (F.mid === 'pyramid') lid = pyramidPlatform(B, W, cx, cz, y, yw, gr) + 0.4;
  else if (F.mid === 'figure') {
    // the pedestal of the Nereid: split tufa, wider above, under a round cushion of blue-grey stone; the marble
    // itself is a landmark model (src/cities/spb/landmarks/summer-garden-nereid.js) that stands on `NEREID_BASE`
    const t = y + NEREID_BASE - 0.15;
    B.rock(cx, cz, [[0.35, y + 0.05], [0.36, y + 0.2], [0.385, y + 0.35], [0.41, y + 0.5], [0.43, t], [0, t]], 16, 0.07, 0.12, C.tufa);
    B.ring(cx, cz, circle(20), [[0.4, t], [0.45, t + 0.02], [0.475, t + 0.07], [0.45, t + 0.12], [0.4, t + 0.15], [0, t + 0.15]], C.slab, KIND.STONE);
  } else {
    B.ring(cx, cz, circle(8), [[0.16, y + 0.05], [0.12, y + h - 0.03], [0.05, y + h], [0.04, y + h + 0.1], [0, y + h + 0.1]], C.black, KIND.STONE);
    nozzle = y + h + 0.05;
  }
  // the winter boarding: a low deck of planks over the basin and a case round the middle piece
  const cover = F.square ? [[r + 0.12, y + h - 0.12], [r + 0.12, y + h + 0.06], [3.05, lid], [0, lid + 0.16]] : [[coverR, lid - 0.16], [coverR, lid], [0, lid + 0.12 + coverR * 0.03]];
  B.ring(cx, cz, F.foil || F.mid === 'crown' ? circle(20, gr) : out.length > 24 ? circle(18, gr) : out, cover, C.plank, KIND.PLANKS, 1);
  if (F.mid === 'crown') {
    const cw = 1.25;
    B.box(cx, cz, Math.cos(gr), Math.sin(gr), cw, cw, lid, y + 3.75, C.plank, KIND.PLANKS, 1, false);
    B.ring(cx, cz, squareOutline(gr), [[cw + 0.07, y + 3.72], [cw + 0.07, y + 3.78], [0, y + 3.95]], C.plank, KIND.PLANKS, 1);
  }
  // the water
  W.surface(cx, cz, yw, ri + 0.03, out);
  if (upper) W.surface(cx, cz, upper.y, upper.r, circle(20, gr));
  const ph = hash2(cx, cz);
  // the jets fall back into the water under them
  const fall = upper ? upper.y : yw;
  if (F.jet > 0) W.jet(cx, nozzle, cz, F.jet, fall, ph);
  if (F.ring) {
    const [cnt, rr, hh] = F.ring;
    for (let k = 0; k < cnt; k++) {
      const a = gr + (k / cnt) * Math.PI * 2 + (F.mid === 'crown' ? 0.2 : F.mid === 'figure' ? Math.PI / 4 : 0);
      // the Crown throws its ring from the rim of the crown itself
      const jr = F.mid === 'crown' ? 0.88 : ri * rr;
      const x = cx + Math.cos(a) * jr, z = cz + Math.sin(a) * jr;
      let j0 = yw;
      if (F.mid === 'crown') j0 = nozzle - 0.08;
      else if (F.mid === 'tufa') {
        // every side jet springs from a small rock of its own
        mound(x, z, 0.24, h + 0.02);
        j0 = y + h + 0.05;
      }
      W.jet(x, j0, z, hh, fall, ph + k * 0.37);
    }
  }
  // the rim keeps a walker out of the water
  const rim = F.square ? out : circle(12, gr);
  for (let k = 0; k < rim.length; k++) {
    const p = rim[k], q = rim[(k + 1) % rim.length];
    S.push(cx + q[0] * r, cz + q[1] * r, cx + p[0] * r, cz + p[1] * r, y, y + h + 0.55);
    S.push(cx + p[0] * r, cz + p[1] * r, cx + q[0] * r, cz + q[1] * r, y, y + h + 0.55);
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
      if (w.frames) {
        frames(B, S, w, a, b, l, t0, t1, y);
        S.push(ax, az, bx, bz, y, y + h, bx, bz, ax, az, y, y + h);
        any = true;
        continue;
      }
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

/**
 * The fence of the yard of the Dovecote along the stretch `t0..t1` of the line a-b (planar, `l` metres long) [S:
 * photographs of the yard]: white joinery, wide flat posts, between them a plinth board, a rail and a moulded cap,
 * the field divided by broad stiles into open lights through which one sees the hedge; before it, on the side of the
 * yard (`w.side`: 1 the left hand of the way a-b, -1 the right), green benches of one plank on turned legs.
 */
function frames(B, S, w, a, b, l, t0, t1, y) {
  const tx = (b[0] - a[0]) / l, tz = -(b[1] - a[1]) / l, h = w.h || 1.1, side = w.side || 1;
  // the left hand of the way in the world (x, z)
  const nx = tz * side, nz = -tx * side;
  const white = w.col || C.marble, shade = [white[0] * 0.9, white[1] * 0.9, white[2] * 0.9];
  const u0 = l * t0, u1 = l * t1;
  const beam = (from, to, hb, y0, y1, col, off = 0, kind = KIND.TIMBER) => {
    const f = Math.max(from, u0), g = Math.min(to, u1);
    if (g - f < 0.02) return;
    const m = (f + g) / 2;
    B.box(a[0] + tx * m + nx * off, -a[1] + tz * m + nz * off, tx, tz, (g - f) / 2, hb, y + y0, y + y1, col, kind);
  };
  beam(0, l, 0.05, 0, 0.16, shade);
  beam(0, l, 0.035, 0.16, 0.27, white);
  beam(0, l, 0.035, h - 0.17, h - 0.03, white);
  beam(-0.05, l + 0.05, 0.075, h - 0.03, h + 0.015, white);
  beam(-0.05, l + 0.05, 0.1, h + 0.015, h + 0.05, white);
  // short pieces of a bend are too small for a field
  const n = Math.max(1, Math.round(l / 2.7)), pitch = l / n, green = [0.03, 0.1, 0.055], dark = [0.022, 0.075, 0.042];
  for (let k = 0; k <= n; k++) {
    const u = k * pitch;
    if (l > 2 || k === 0) {
      beam(u - 0.13, u + 0.13, 0.07, 0, h - 0.03, white);
      beam(u - 0.075, u + 0.075, 0.082, 0.24, h - 0.2, shade);
    }
    if (k === n || l < 2) continue;
    const m = pitch > 2.2 ? 3 : 2;
    for (let q = 1; q < m; q++) beam(u + (q * pitch) / m - 0.075, u + (q * pitch) / m + 0.075, 0.035, 0.27, h - 0.17, white);
    // a bench before two fields of three
    const c = u + pitch / 2, off = 0.62, L = Math.min(2.2, pitch - 0.4);
    if (k % 3 === 2 || c < u0 || c >= u1) continue;
    const cx = a[0] + tx * c + nx * off, cz = -a[1] + tz * c + nz * off;
    B.box(cx, cz, tx, tz, L / 2, 0.18, y + 0.41, y + 0.46, green, KIND.TIMBER);
    B.box(cx, cz, tx, tz, L / 2 - 0.12, 0.05, y + 0.35, y + 0.41, dark, KIND.TIMBER);
    for (const q of [-1, 0, 1]) {
      const x = cx + tx * q * (L / 2 - 0.25), z = cz + tz * q * (L / 2 - 0.25);
      for (const [r0, y0, y1] of [[0.13, 0, 0.05], [0.055, 0.05, 0.15], [0.085, 0.15, 0.25], [0.05, 0.25, 0.36]]) B.box(x, z, tx, tz, r0 * 0.55, r0, y + y0, y + y1, dark, KIND.TIMBER);
    }
    // its four sides stop the walker
    const e = L / 2, d = 0.18, P = (i, j) => [cx + tx * i * e + nx * j * d, cz + tz * i * e + nz * j * d], Q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)];
    for (let i = 0; i < 4; i++) { const A = Q[i], C1 = Q[(i + 1) % 4]; S.push(A[0], A[1], C1[0], C1[1], y, y + 0.46, C1[0], C1[1], A[0], A[1], y, y + 0.46); }
  }
}

/**
 * The stone kerb of a pond at the foot of its grass banks: a course of blocks `run` metres inside the mapped outline,
 * its top 0.16 m over the water. At a corner it turns where the foot of the bank does (the mitre of
 * world/embankments/build.js, narrow where a short side would fold), or the bank would bury it along the straight sides.
 */
function kerb(B, w) {
  const n = w.ring.length, y = w.y;
  let area = 0;
  for (let k = 0; k < n; k++) area += w.ring[k][0] * w.ring[(k + 1) % n][1] - w.ring[(k + 1) % n][0] * w.ring[k][1];
  // the banks are laid with the water on the right hand: round the pond clockwise
  const R = area > 0 ? [...w.ring].reverse() : w.ring;
  const dir = R.map((p, k) => {
    const a = R[(k + n - 1) % n], b = R[(k + 1) % n];
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const ax = (p[0] - a[0]) / la, ay = (p[1] - a[1]) / la, bx = (b[0] - p[0]) / lb, by = (b[1] - p[1]) / lb;
    const l = Math.hypot(ax + bx, ay + by) || 1, dx = (ax + bx) / l, dy = (ay + by) / l;
    let mitre = 1 / Math.max(0.65, dx * ax + dy * ay);
    if (ax * by - ay * bx < 0 && w.run * 1.1 * mitre * Math.abs(dx * ay - dy * ax) > 0.8 * Math.min(la, lb)) mitre = 1;
    return [dy * mitre, -dx * mitre];
  });
  const line = (off) => R.map((p, k) => [p[0] + dir[k][0] * off, -(p[1] + dir[k][1] * off)]).reverse(); // (faces up and out)
  const back = line(w.run - 0.24), front = line(w.run + 0.16);
  let u = 0;
  for (let k = 0; k < n; k++) {
    const i = (k + 1) % n, l = Math.hypot(front[i][0] - front[k][0], front[i][1] - front[k][1]);
    const top = y + 0.16, uv = (v0, v1) => [[u, v0], [u + l, v0], [u + l, v1], [u, v1]];
    const at = (p, h) => [p[0], h, p[1]];
    B.quad(at(back[k], top), at(back[i], top), at(front[i], top), at(front[k], top), uv(0, 0.4), C.curb, KIND.STONE);
    B.quad(at(front[k], top), at(front[i], top), at(front[i], y - 0.3), at(front[k], y - 0.3), uv(0, 0.46), C.curb, KIND.STONE);
    B.quad(at(back[k], y - 0.2), at(back[i], y - 0.2), at(back[i], top), at(back[k], top), uv(0, 0.36), C.curb, KIND.STONE);
    u += l;
  }
}

/** Where a piece of the plan stands (planar), to give it to one tile. */
function anchorOf(w) {
  if (w.c) return w.c;
  if (w.a) return w.a;
  if (w.ring) return w.ring[0];
  if (w.ends) return [(w.ends[0][0] + w.ends[1][0]) / 2, (w.ends[0][1] + w.ends[1][1]) / 2];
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
      const g = (FOUNTAINS[w.kind] || FOUNTAINS.plain).square ? squareOutline(-(w.rot || 0)) : circle(14);
      for (const p of g) ring.push(w.c[0] + p[0] * (w.r + 0.6), w.c[1] + p[1] * (w.r + 0.6));
      holes.push(ring);
      if (w.patch) holes.push(w.patch.flat());
    } else if (w.t === 'booth') holes.push(w.ring.flat());
    if (w.t === 'berceau') berceau(B, S, w, o.y);
    else if (w.t === 'cabinet') cabinet(B, S, w, o.y);
    else if (w.t === 'gate') gate(B, S, w, o.y);
    else if (w.t === 'portal') portal(B, S, w, o.y);
    else if (w.t === 'booth') booth(B, S, w, o.y);
    else if (w.t === 'kerb') kerb(B, w);
    else if (w.t === 'fountain') fountain(B, W, S, w, o.y, A);
  }
  if (!count) return null;
  const geometry = B.result();
  return { geometry, water: W.result(), apron: A.count ? A.result() : null, solids: Float32Array.from(S), holes, triangles: geometry.index.length / 3, count };
}
