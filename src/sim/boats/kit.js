/**
 * The building kit of the vessel models: a mesh builder and the parts every boat is made of (hull, glazed houses,
 * benches, rails, fenders, flags, lamps). DOM-free, no three.js.
 *
 * Local frame of a model: metres, bow towards -Z, starboard towards +X, y = 0 at the still waterline. A vertex carries
 * `position`, `normal`, `color`, `uv` and `aux` (`aux.x` the material code `CODE`, `aux.y` the number of the passenger it
 * belongs to). The colour of `HULL`, `BAND` and `CLOTH` parts comes from the instance (its livery), that of `TOP`,
 * `LEGS`, `HAIR` and `BLANKET` from the passenger's number and the boat (batch.js); `color` is then only the shade.
 */

/** Material codes (`aux.x`), read by the shaders of batch.js. */
export const CODE = Object.freeze({
  PLAIN: 0,
  HULL: 1,
  BAND: 2,
  GLASS: 3, // opaque glazing of the coarser levels and of cabins one cannot look into
  RED: 4,
  GREEN: 5,
  WHITE: 6,
  NAME: 7,
  FLAG: 8,
  WINDOW: 9, // windows of big ships and kiosks, some of them lit at night
  SIGNAL: 10, // a signal flag or a pennant: waves like the flag, in its own colour
  BULB: 11,
  METAL: 12,
  WOOD: 13,
  CLOTH: 14,
  RUBBER: 15,
  DECK: 16,
  ROOM: 17, // the inside of a saloon: lit when its lamps are on
  // people: gone when the passenger is not aboard
  SKIN: 20,
  CLOTHES: 21,
  TOP: 22,
  LEGS: 23,
  HAIR: 24,
  BLANKET: 25,
  FACE: 26, // the skin of a head: eyes, brows and lips are painted on it (figures.js puts the place into uv)
  FACE_LIT: 27, // the same inside a saloon
});

/** Codes from here on belong to a passenger. */
export const PERSON_FROM = 20;
/**
 * The point of a face in `uv`: metres from the middle of the head, across times FACE_U and up times FACE_V, about 0.5.
 * What is not in front of the head goes to v = 0, below the chin.
 */
export const FACE_U = 5;
export const FACE_V = 3.5;
/** The number of the crew, who are always aboard. */
export const CREW = 999;

/** sRGB hex to linear [r, g, b]. */
export function lin(hex) {
  const f = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}

const LIN = new Map();
const linOf = (hex) => {
  let c = LIN.get(hex);
  if (!c) LIN.set(hex, (c = lin(hex)));
  return c;
};

/** Sides of a glass bulb. */
const SIDES = [0, 1, 2, 3, 4, 5, 6, 7];

/** A mesh in the making. */
export class Soup {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.u = [];
    this.a = [];
    this.i = [];
    this.rgb = [1, 1, 1];
    this.code = 0;
    this.param = 0;
    /** lamps for the far glow (batch.js): [x, y, z, kind] kind 0 red 1 green 2 white 3 warm */
    this.lights = [];
    /** see-through panes (the close level only) */
    this.glass = null;
  }

  /** Current colour and code. @param {number} hex sRGB @param {number} [code] @param {number} [param] */
  set(hex, code = CODE.PLAIN, param = 0) {
    this.rgb = linOf(hex);
    this.code = code;
    this.param = param;
    return this;
  }

  _v(x, y, z, nx, ny, nz, u = 0, v = 0) {
    this.i.push(this.p.length / 3);
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(this.rgb[0], this.rgb[1], this.rgb[2]);
    this.u.push(u, v);
    this.a.push(this.code, this.param);
  }

  /** A vertex of its own colour, for `index`. @returns {number} its number */
  vertex(x, y, z, nx, ny, nz, hex, code, param, shade = 1) {
    const c = linOf(hex);
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(c[0] * shade, c[1] * shade, c[2] * shade);
    this.u.push(0, 0);
    this.a.push(code, param);
    return this.p.length / 3 - 1;
  }

  index(a, b, c) {
    this.i.push(a, b, c);
  }

  /**
   * A flat triangle; its winding is chosen so that the normal points along (dx, dy, dz) (or away from that point when
   * `away`). UVs optional.
   */
  tri(a, b, c, dx, dy, dz, away = false, uv = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-8) return;
    nx /= l;
    ny /= l;
    nz /= l;
    if (away) {
      dx = (a[0] + b[0] + c[0]) / 3 - dx;
      dy = (a[1] + b[1] + c[1]) / 3 - dy;
      dz = (a[2] + b[2] + c[2]) / 3 - dz;
    }
    const w = uv || ZERO6;
    if (nx * dx + ny * dy + nz * dz < 0) {
      this._v(a[0], a[1], a[2], -nx, -ny, -nz, w[0], w[1]);
      this._v(c[0], c[1], c[2], -nx, -ny, -nz, w[4], w[5]);
      this._v(b[0], b[1], b[2], -nx, -ny, -nz, w[2], w[3]);
    } else {
      this._v(a[0], a[1], a[2], nx, ny, nz, w[0], w[1]);
      this._v(b[0], b[1], b[2], nx, ny, nz, w[2], w[3]);
      this._v(c[0], c[1], c[2], nx, ny, nz, w[4], w[5]);
    }
  }

  /** Quad a b c d (in order round its edge), facing (dx, dy, dz) or away from a point. */
  quad(a, b, c, d, dx, dy, dz, away = false, uv = null) {
    this.tri(a, b, c, dx, dy, dz, away, uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]);
    this.tri(a, c, d, dx, dy, dz, away, uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]);
  }

  /**
   * A smooth surface over a grid of points `grid[row][column]`, facing away from the point `from` (or towards it with
   * `sign` -1). @param {Function|null} [uv] (row, column) => [u, v]
   */
  sheet(grid, uv, from, sign = 1) {
    const R = grid.length, C = grid[0].length;
    const nr = [];
    for (let i = 0; i < R; i++) {
      for (let j = 0; j < C; j++) {
        const a = grid[Math.min(R - 1, i + 1)][j], b = grid[Math.max(0, i - 1)][j];
        const c = grid[i][Math.min(C - 1, j + 1)], d = grid[i][Math.max(0, j - 1)];
        const t1x = a[0] - b[0], t1y = a[1] - b[1], t1z = a[2] - b[2];
        const t2x = c[0] - d[0], t2y = c[1] - d[1], t2z = c[2] - d[2];
        let nx = t1y * t2z - t1z * t2y, ny = t1z * t2x - t1x * t2z, nz = t1x * t2y - t1y * t2x;
        const p = grid[i][j];
        const l = Math.hypot(nx, ny, nz);
        if (l < 1e-9) {
          nx = p[0] - from[0];
          ny = p[1] - from[1];
          nz = p[2] - from[2];
        }
        const s = ((nx * (p[0] - from[0]) + ny * (p[1] - from[1]) + nz * (p[2] - from[2]) < 0 ? -1 : 1) * sign) / (Math.hypot(nx, ny, nz) || 1);
        nr.push([nx * s, ny * s, nz * s]);
      }
    }
    const put = (i, j) => {
      const p = grid[i][j], n = nr[i * C + j], w = uv ? uv(i, j) : ZERO6;
      this._v(p[0], p[1], p[2], n[0], n[1], n[2], w[0], w[1]);
    };
    for (let i = 0; i < R - 1; i++) {
      for (let j = 0; j < C - 1; j++) {
        this._cell(grid, nr, C, i, j, i, j + 1, i + 1, j + 1, put);
        this._cell(grid, nr, C, i, j, i + 1, j + 1, i + 1, j, put);
      }
    }
  }

  _cell(G, nr, C, i0, j0, i1, j1, i2, j2, put) {
    const a = G[i0][j0], b = G[i1][j1], c = G[i2][j2];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) return;
    const n0 = nr[i0 * C + j0], n1 = nr[i1 * C + j1], n2 = nr[i2 * C + j2];
    put(i0, j0);
    if (nx * (n0[0] + n1[0] + n2[0]) + ny * (n0[1] + n1[1] + n2[1]) + nz * (n0[2] + n1[2] + n2[2]) < 0) {
      put(i2, j2);
      put(i1, j1);
    } else {
      put(i1, j1);
      put(i2, j2);
    }
  }

  /**
   * Axis-aligned box. `skip`: letters of faces to leave out: b bottom, t top, f front (-Z), r rear (+Z), l left (-X),
   * s starboard (+X).
   */
  box(x0, y0, z0, x1, y1, z1, skip = '') {
    const P = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    if (!skip.includes('b')) this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), 0, -1, 0);
    if (!skip.includes('t')) this.quad(P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1), 0, 1, 0);
    if (!skip.includes('f')) this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), 0, 0, -1);
    if (!skip.includes('r')) this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), 0, 0, 1);
    if (!skip.includes('l')) this.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), -1, 0, 0);
    if (!skip.includes('s')) this.quad(P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0), 1, 0, 0);
  }

  /** Box by centre and size. */
  cbox(cx, cy, cz, sx, sy, sz, skip = '') {
    this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, skip);
  }

  /** A round bar through the points of a path, `seg` sides (4 or more), smooth. `r` a radius or one per point. */
  tube(path, r, seg = 5, caps = false) {
    const n = path.length;
    const grid = [];
    let px = 0, py = 0, pz = 0;
    for (let i = 0; i < n; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
      let fx = b[0] - a[0], fy = b[1] - a[1], fz = b[2] - a[2];
      const l = Math.hypot(fx, fy, fz) || 1;
      fx /= l;
      fy /= l;
      fz /= l;
      if (i === 0) {
        // any direction across
        if (Math.abs(fy) < 0.9) (px = -fz), (py = 0), (pz = fx);
        else (px = 1), (py = 0), (pz = 0);
      }
      const d = px * fx + py * fy + pz * fz;
      px -= fx * d;
      py -= fy * d;
      pz -= fz * d;
      const pl = Math.hypot(px, py, pz) || 1;
      px /= pl;
      py /= pl;
      pz /= pl;
      const qx = fy * pz - fz * py, qy = fz * px - fx * pz, qz = fx * py - fy * px;
      const R = Array.isArray(r) ? r[i] : r;
      const row = [];
      for (let k = 0; k <= seg; k++) {
        const t = (k / seg) * Math.PI * 2;
        const c = Math.cos(t), s = Math.sin(t);
        row.push([px * c + qx * s, py * c + qy * s, pz * c + qz * s, R]);
      }
      grid.push(row);
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < seg; k++) {
        const v = (m, q) => {
          const w = grid[m][q], c = path[m];
          this._v(c[0] + w[0] * w[3], c[1] + w[1] * w[3], c[2] + w[2] * w[3], w[0], w[1], w[2]);
        };
        v(i, k);
        v(i + 1, k + 1);
        v(i + 1, k);
        v(i, k);
        v(i, k + 1);
        v(i + 1, k + 1);
      }
    }
    if (caps) {
      for (const [m, o] of [[0, 1], [n - 1, n - 2]]) {
        const c = path[m], q = path[o];
        for (let k = 1; k < seg - 1; k++) {
          const at = (j) => [c[0] + grid[m][j][0] * grid[m][j][3], c[1] + grid[m][j][1] * grid[m][j][3], c[2] + grid[m][j][2] * grid[m][j][3]];
          this.tri(at(0), at(k), at(k + 1), c[0] - q[0], c[1] - q[1], c[2] - q[2]);
        }
      }
    }
  }

  /** A square bar between two points. */
  beam(ax, ay, az, bx, by, bz, t) {
    this.tube([[ax, ay, az], [bx, by, bz]], t * 0.6, 4);
  }

  /** Cylinder along an axis from (cx, cy, cz), `h` long, smooth sides, caps. */
  cyl(cx, cy, cz, r, h, seg = 8, axis = 'y', caps = true) {
    const e = axis === 'y' ? [cx, cy + h, cz] : axis === 'x' ? [cx + h, cy, cz] : [cx, cy, cz + h];
    this.tube([[cx, cy, cz], e], r, seg, caps);
  }

  /** A ring (a lifebuoy, a tyre) about an axis. */
  torus(cx, cy, cz, R, r, axis = 'x', seg = 10, side = 5, paint = null) {
    for (let i = 0; i < seg; i++) {
      if (paint) paint(i);
      for (let k = 0; k < side; k++) {
        const v = (a, b) => {
          const t = (a / seg) * Math.PI * 2, s = (b / side) * Math.PI * 2;
          const c = Math.cos(s), h = Math.sin(s);
          const u = Math.cos(t), w = Math.sin(t);
          const f = (q, d) => (axis === 'x' ? [q, d * u, d * w] : axis === 'y' ? [d * u, q, d * w] : [d * u, d * w, q]);
          const p = f(h * r, R + c * r), n = f(h, c);
          return [cx + p[0], cy + p[1], cz + p[2], n[0], n[1], n[2]];
        };
        const a = v(i, k), b = v(i + 1, k), c = v(i + 1, k + 1), d = v(i, k + 1);
        // winding by a flat test
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
        const o = (uy * wz - uz * wy) * a[3] + (uz * wx - ux * wz) * a[4] + (ux * wy - uy * wx) * a[5];
        for (const t of o > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) this._v(...t);
      }
    }
  }

  /** Everything added since `v0` is inside a lit saloon: full marks in `uv` (the shader warms it when the lamps are on). */
  indoor(v0) {
    for (let v = v0; v < this.p.length / 3; v++) {
      const c = this.a[v * 2];
      if (c === CODE.FACE) this.a[v * 2] = CODE.FACE_LIT;
      else if (c !== CODE.BULB && c !== CODE.FACE_LIT) this.u[v * 2] = this.u[v * 2 + 1] = 1;
    }
  }

  /** Lamp: a small emissive box of a code, recorded for the far glow. */
  lamp(code, x, y, z, s = 0.14) {
    const keep = [this.rgb, this.code, this.param];
    this.set(code === CODE.RED ? 0xaa1111 : code === CODE.GREEN ? 0x118833 : code === CODE.BULB ? 0xffd890 : 0xf4f4f0, code);
    if (code === CODE.BULB && s > 0) {
      // a glass bulb on its socket: it hangs a hand above the heads
      const rings = [[0.75, 0.3], [0.2, 0.62], [-0.35, 0.68], [-0.8, 0.34], [-0.95, 0.02]];
      const ids = rings.map(([h, q]) => SIDES.map((k) => {
        const a = (k * Math.PI) / 4;
        const l = Math.hypot(0.8, h + 0.1);
        return this.vertex(x + Math.cos(a) * q * s, y + h * s, z + Math.sin(a) * q * s, (Math.cos(a) * 0.8) / l, (h + 0.1) / l, (Math.sin(a) * 0.8) / l, 0xffd890, code, 0);
      }));
      for (let i = 1; i < ids.length; i++) for (let k = 0; k < 8; k++) {
        const n = (k + 1) % 8;
        this.index(ids[i][k], ids[i - 1][k], ids[i - 1][n]);
        this.index(ids[i][k], ids[i - 1][n], ids[i][n]);
      }
    } else if (s > 0) this.cbox(x, y, z, s, s * 1.3, s);
    this.lights.push(x, y + s * 0.2, z, code === CODE.RED ? 0 : code === CODE.GREEN ? 1 : code === CODE.WHITE ? 2 : 3);
    [this.rgb, this.code, this.param] = keep;
  }

  /** Pack into small typed arrays with every vertex once. */
  pack() {
    const n = this.p.length / 3;
    const size = Math.max(16, 2 ** Math.ceil(Math.log2(n * 2 + 1)));
    const table = new Int32Array(size).fill(-1);
    const map = new Int32Array(n);
    const q = new Int32Array(13);
    const keys = new Int32Array(n * 13);
    let m = 0;
    for (let v = 0; v < n; v++) {
      for (let k = 0; k < 3; k++) q[k] = Math.round(this.p[v * 3 + k] * 2000);
      for (let k = 0; k < 3; k++) q[3 + k] = Math.round(Math.max(-1, Math.min(1, this.n[v * 3 + k])) * 127);
      for (let k = 0; k < 3; k++) q[6 + k] = Math.round(Math.sqrt(Math.max(0, Math.min(1, this.c[v * 3 + k]))) * 255);
      for (let k = 0; k < 2; k++) q[9 + k] = Math.round(Math.max(0, Math.min(1, this.u[v * 2 + k])) * 65535);
      q[11] = this.a[v * 2];
      q[12] = this.a[v * 2 + 1];
      let h = 7;
      for (let k = 0; k < 13; k++) h = Math.imul(h ^ q[k], 0x01000193) + (h >>> 13);
      h = (h >>> 0) & (size - 1);
      for (;;) {
        const e = table[h];
        if (e < 0) {
          table[h] = m;
          keys.set(q, m * 13);
          map[v] = m++;
          break;
        }
        let same = true;
        for (let k = 0; k < 13 && same; k++) same = keys[e * 13 + k] === q[k];
        if (same) {
          map[v] = e;
          break;
        }
        h = (h + 1) & (size - 1);
      }
    }
    const position = new Float32Array(m * 3);
    const normal = new Int8Array(m * 4);
    const color = new Uint8Array(m * 4);
    const uv = new Uint16Array(m * 2);
    const aux = new Uint16Array(m * 2);
    for (let v = 0; v < m; v++) {
      const o = v * 13;
      for (let k = 0; k < 3; k++) {
        position[v * 3 + k] = keys[o + k] / 2000;
        normal[v * 4 + k] = keys[o + 3 + k];
        color[v * 4 + k] = keys[o + 6 + k];
      }
      color[v * 4 + 3] = 255;
      uv[v * 2] = keys[o + 9];
      uv[v * 2 + 1] = keys[o + 10];
      aux[v * 2] = keys[o + 11];
      aux[v * 2 + 1] = keys[o + 12];
    }
    const index = new Uint32Array(this.i.length);
    for (let k = 0; k < index.length; k++) index[k] = map[this.i[k]];
    return { position, normal, color, uv, aux, index, triangles: index.length / 3, lights: new Float32Array(this.lights) };
  }
}

const ZERO6 = [0, 0, 0, 0, 0, 0];

/* --------------------------------------------------------------------------------------------------- the hull */

/**
 * A hull lofted over stations from the stern to the stem: full amidships, the bow drawn in by the exponents `bp`, `bq`
 * (2.2 and 1.7 a spoon bow, 1.4 and 1 a sharp one), the stem raked, the livery band under the gunwale, a dark boot top
 * at the waterline, decks inside bulwarks with a cap rail, a rubbing strake.
 *
 * @param {Soup} g @param {number} lod
 * @param {Object} o
 * @param {number} o.L @param {number} o.B beam @param {number} o.fb gunwale over the water amidships @param {number} o.dr draught
 * @param {number} [o.bow] part of the length the bow takes (0.3) @param {number} [o.bp] @param {number} [o.bq]
 * @param {number} [o.stern] part of the length the stern takes (0.15) @param {number} [o.transom] its half width at the end (0.86)
 * @param {number} [o.rake] of the stem, m @param {number} [o.trake] of the transom, m (its foot forward of its head)
 * @param {number} [o.sheer] rise of the gunwale at the bow, m @param {number} [o.flare] of the sides (0.05) @param {number} [o.bowFlare]
 * @param {number} [o.band] height of the livery band, m
 * @param {{z0: number, z1: number, y: number, hex?: number, code?: number}[]} [o.decks] from the bow aft; none: one flush deck
 * @param {number} [o.wall] thickness of the bulwark (0.09)
 * @param {number} [o.hullHex] @param {number} [o.hullCode] @param {number} [o.bandHex] @param {number} [o.bandCode]
 * @param {number} [o.bottom] @param {number} [o.boot] @param {number} [o.inner] inside of the bulwark @param {number} [o.cap] its rail
 * @param {number} [o.capCode] @param {number} [o.strake] size of the rubbing strake, m (0: none) @param {number} [o.strakeHex]
 * @returns {{at: (z: number, y: number) => number, top: (z: number) => number, bow: (y: number) => number}}
 *   half width of the outside at a place and a height, height of the gunwale, where the stem is at a height
 */
export function hull(g, lod, o) {
  const L = o.L, H = o.B / 2, fb = o.fb, dr = o.dr;
  const bow = o.bow ?? 0.3, bp = o.bp ?? 2.2, bq = o.bq ?? 1.6;
  const stern = o.stern ?? 0.15, transom = o.transom ?? 0.86;
  const rake = o.rake ?? 0.8, trake = o.trake ?? 0.12, sheer = o.sheer ?? 0.2, band = o.band ?? 0.26;
  const flare = o.flare ?? 0.05, bowFlare = o.bowFlare ?? 0.35;
  const nb = lod === 0 ? 9 : lod === 1 ? 6 : 3;
  const us = [];
  for (const s of lod === 2 ? [0, 1] : lod === 1 ? [0, 0.5, 1] : [0, 0.3, 0.65, 1]) us.push(s * stern);
  if (lod < 2) us.push((stern + 1 - bow) / 2);
  for (let k = 0; k <= nb; k++) us.push(1 - bow + bow * Math.sin(((k / nb) * Math.PI) / 2) ** 0.92);
  const S = us.map((u) => {
    const t = Math.max(0, (u - (1 - bow)) / bow);
    const s = Math.max(0, (stern - u) / stern);
    const w = Math.max(0.03, H * Math.pow(Math.max(0, 1 - Math.pow(t, bp)), 1 / bq) * (1 - (1 - transom) * s * s));
    const top = fb + sheer * t * t + (o.sternSheer ?? 0.05) * s;
    const keel = -dr * (1 - 0.8 * Math.pow(t, 3)) * (1 - 0.35 * s * s);
    return { t, s, w, top, keel, z: L / 2 - u * L, r: rake * Math.pow(t, 1.4), q: trake * s * s, fl: Math.min(0.85, flare + bowFlare * t * t) };
  });
  const pt = (e, y) => {
    const f = (y - e.keel) / (e.top - e.keel || 1);
    let x;
    if (y >= 0) x = e.w * (1 - e.fl * Math.pow(Math.max(0, 1 - y / e.top), 1.25));
    else x = e.w * (1 - e.fl) * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, y / e.keel), 2.6)), 0.6);
    return [Math.max(x, 0.02), y, e.z + e.r * (1 - f) - e.q * (1 - f)];
  };
  const bootY = Math.min(0.14, fb * 0.16);
  const rowsOf = (e) => (lod === 2 ? [e.top, Math.max(e.top - band, bootY + 0.1), -0.15] : [e.top, Math.max(e.top - band, bootY + 0.1), (Math.max(e.top - band, bootY + 0.1) + bootY) / 2, bootY, -0.02, e.keel * 0.45, e.keel * 0.85, e.keel]);
  const hullHex = o.hullHex ?? 0xffffff, hullCode = o.hullCode ?? CODE.HULL;
  const mats = lod === 2
    ? [[o.bandHex ?? 0xffffff, o.bandCode ?? CODE.BAND], [hullHex, hullCode]]
    : [[o.bandHex ?? 0xffffff, o.bandCode ?? CODE.BAND], [hullHex, hullCode], [hullHex, hullCode], [o.boot ?? 0x22282e, CODE.PLAIN], [o.bottom ?? 0x5a2420, CODE.PLAIN], [o.bottom ?? 0x5a2420, CODE.PLAIN], [o.bottom ?? 0x5a2420, CODE.PLAIN]];
  const grid = S.map((e) => rowsOf(e).map((y) => pt(e, y)));
  const rows = grid[0].length;
  for (const side of [1, -1]) {
    // each strake with the normals of the whole side: smooth across the paint
    const nr = grid.map((row, i) => row.map((p, j) => {
      const a = grid[Math.min(S.length - 1, i + 1)][j], b = grid[Math.max(0, i - 1)][j];
      const c = row[Math.min(rows - 1, j + 1)], d = row[Math.max(0, j - 1)];
      let nx = (a[1] - b[1]) * (c[2] - d[2]) - (a[2] - b[2]) * (c[1] - d[1]);
      let ny = (a[2] - b[2]) * (c[0] - d[0]) - (a[0] - b[0]) * (c[2] - d[2]);
      let nz = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]);
      const l = (Math.hypot(nx, ny, nz) || 1) * (nx < 0 ? -1 : 1);
      return [(nx / l) * side, ny / l, nz / l];
    }));
    for (let j = 0; j < rows - 1; j++) {
      g.set(mats[j][0], mats[j][1]);
      for (let i = 0; i < S.length - 1; i++) {
        const v = (a, b) => {
          const p = grid[a][b], n = nr[a][b];
          g._v(p[0] * side, p[1], p[2], n[0], n[1], n[2]);
        };
        const q = side > 0 ? [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]] : [[i, j], [i + 1, j + 1], [i, j + 1], [i, j], [i + 1, j], [i + 1, j + 1]];
        for (const [a, b] of q) v(a, b);
      }
    }
  }
  // the transom, painted like the sides, and the stem bar
  for (const [k, dz] of [[0, 1], [S.length - 1, -1]]) {
    for (let j = 0; j < rows - 1; j++) {
      const a = grid[k][j], b = grid[k][j + 1];
      g.set(mats[j][0], mats[j][1]);
      g.quad([-a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]], 0, 0, dz);
    }
  }
  const at = (z, y) => {
    for (let i = 0; i < S.length - 1; i++) {
      const a = pt(S[i], Math.min(y, S[i].top)), b = pt(S[i + 1], Math.min(y, S[i + 1].top));
      if (z <= a[2] && z >= b[2]) return a[0] + (b[0] - a[0]) * ((a[2] - z) / (a[2] - b[2] || 1));
    }
    return z > 0 ? pt(S[0], y)[0] : 0;
  };
  const top = (z) => {
    for (let i = 0; i < S.length - 1; i++) if (z <= S[i].z && z >= S[i + 1].z) return S[i].top + (S[i + 1].top - S[i].top) * ((S[i].z - z) / (S[i].z - S[i + 1].z || 1));
    return z > 0 ? S[0].top : S[S.length - 1].top;
  };
  const bowAt = (y) => pt(S[S.length - 1], y)[2];
  // decks
  const wall = o.wall ?? 0.09;
  const decks = lod === 2 || !o.decks ? [{ z0: -L / 2, z1: L / 2, y: null, hex: o.decks ? o.decks[0].hex : o.deckHex, code: o.decks ? o.decks[0].code : o.deckCode }] : o.decks;
  const zsAll = S.map((e) => e.z).sort((a, b) => a - b);
  decks.forEach((d, k) => {
    const y = (z) => (d.y === null ? top(z) - (lod === 2 ? 0.05 : 0) : Math.min(d.y, top(z)));
    // the forward end of a deck is where the bulwarks meet
    const zf = Math.max(d.z0, d.y === null ? -L / 2 : bowAt(d.y) + 0.02);
    const zs = [zf, ...zsAll.filter((z) => z > zf + 0.05 && z < d.z1 - 0.05), Math.min(d.z1, L / 2 - (d.y === null ? 0 : 0.05))];
    const inner = (z, h) => Math.max(0, at(z, h) - (d.y === null ? 0 : wall));
    for (let i = 0; i < zs.length - 1; i++) {
      const a = zs[i], b = zs[i + 1];
      g.set(d.hex ?? 0x8a7a66, d.code ?? CODE.DECK);
      const wa = inner(a, y(a)), wb = inner(b, y(b));
      g.quad([-wa, y(a), a], [wa, y(a), a], [wb, y(b), b], [-wb, y(b), b], 0, 1, 0);
      if (d.y === null) continue;
      for (const s of [1, -1]) {
        const ta = inner(a, top(a)), tb = inner(b, top(b));
        g.set(o.cap ?? 0x6b4a2e, o.capCode ?? CODE.WOOD);
        g.quad([ta * s, top(a), a], [at(a, top(a)) * s, top(a), a], [at(b, top(b)) * s, top(b), b], [tb * s, top(b), b], 0, 1, 0);
      }
    }
    // the inside of the bulwarks, one smooth face along the boat (it is twisted: flat pieces show every triangle)
    if (d.y !== null) for (const s of [1, -1]) {
      g.set(o.inner ?? 0xe6e4de, o.innerCode ?? CODE.PLAIN);
      const col = lod === 0 ? [0, 0.5, 1] : [0, 1];
      g.sheet(zs.map((z) => col.map((f) => {
        const h = y(z) + (top(z) - y(z)) * f;
        return [inner(z, h) * s, h, z];
      })), null, [s * 1000, 0, 0]);
    }
    // the step to the deck behind
    const nx = decks[k + 1];
    if (nx && d.y !== null && nx.y !== null && Math.abs(nx.y - d.y) > 0.02) {
      const w = inner(d.z1, Math.max(d.y, nx.y));
      g.set(o.inner ?? 0xe6e4de, CODE.PLAIN);
      g.quad([-w, d.y, d.z1], [w, d.y, d.z1], [w, nx.y, d.z1], [-w, nx.y, d.z1], 0, 0, d.y > nx.y ? 1 : -1);
    }
    if (!nx && d.y !== null) {
      // inside of the transom and its rail
      const z = L / 2 - 0.05, w = at(z, top(z));
      g.set(o.inner ?? 0xe6e4de, CODE.PLAIN);
      g.quad([-w, d.y, z], [w, d.y, z], [w, top(z), z], [-w, top(z), z], 0, 0, -1);
      g.set(o.cap ?? 0x6b4a2e, o.capCode ?? CODE.WOOD);
      g.quad([-w, top(z), z], [w, top(z), z], [w, top(z), L / 2], [-w, top(z), L / 2], 0, 1, 0);
    }
  });
  // rubbing strake
  const st = o.strake ?? 0.06;
  if (st > 0 && lod < 2) {
    g.set(o.strakeHex ?? 0x1c1d1f, o.strakeCode ?? CODE.RUBBER);
    for (const s of [1, -1]) {
      for (let i = 0; i < S.length - 1; i++) {
        const y0 = Math.max(S[i].top - band, bootY + 0.1), y1 = Math.max(S[i + 1].top - band, bootY + 0.1);
        const a = pt(S[i], y0), b = pt(S[i + 1], y1);
        const A = [a[0] * s, y0 + st * 0.6, a[2]], Bq = [b[0] * s, y1 + st * 0.6, b[2]];
        const C = [(b[0] + st) * s, y1, b[2] - (S[i + 1].t > 0.9 ? st : 0)], D = [(a[0] + st) * s, y0, a[2] - (S[i].t > 0.9 ? st : 0)];
        g.quad(A, Bq, C, D, s, 1, 0);
        g.quad([a[0] * s, y0 - st * 0.6, a[2]], [b[0] * s, y1 - st * 0.6, b[2]], C, D, s, -1, 0);
      }
    }
  }
  return { at, top, bow: bowAt };
}

/* ------------------------------------------------------------------------------------------------ the houses */

/**
 * A glazed house (saloon, wheelhouse, cabin) over a symmetric plan: walls to the sill, panes between slim pillars, a
 * cambered roof with a rounded eave. At the close level with `see` the panes are real glass and the walls have an
 * inside.
 *
 * @param {Soup} g @param {number} lod
 * @param {Object} o
 * @param {number[][]} o.plan starboard half from the front to the back: `[x, z, rake]`, `rake` metres aft per metre up
 * @param {number} o.y0 foot @param {number} o.ys sill @param {number} o.yh head of the panes @param {number} o.yr eave @param {number} o.yc crown
 * @param {number} [o.lean] tumblehome of the sides, m per m @param {number} [o.pane] widest pane, m (1.2)
 * @param {number} [o.pillar] width of a pillar, m (0.08) @param {number} [o.hex] @param {number} [o.code] walls
 * @param {number} [o.pillarHex] @param {number} [o.roofHex] @param {number} [o.roofCode] @param {number} [o.over] eave overhang (0.08)
 * @param {number} [o.glass] CODE of the panes at the coarser levels (GLASS) @param {boolean} [o.see] see-through when close
 * @param {string} [o.blind] ends without panes: 'f', 'b' @param {boolean} [o.open] no back wall
 * @param {number} [o.fascia] height of the eave board @param {number} [o.fasciaHex] @param {number} [o.fasciaCode]
 */
export function house(g, lod, o) {
  const N = o.plan.length;
  const lean = o.lean ?? 0.06;
  const hex = o.hex ?? 0xf2f1ec, code = o.code ?? CODE.PLAIN;
  const see = !!o.see && lod === 0;
  if (see && !g.glass) g.glass = new Soup();
  const ring = (y, out = 0) => {
    const half = o.plan.map(([x, z, r = 0], i) => {
      const w = Math.max(0.02, x - lean * (y - o.y0));
      return [w + (x > 0.03 ? out : 0), y, z + r * (y - o.y0) + (i === 0 ? -out : i === N - 1 ? out : 0)];
    });
    return [...half, ...half.map(([x, q, z]) => [-x, q, z]).reverse()];
  };
  const A = ring(o.y0), B = ring(o.ys), C = ring(o.yh), D = ring(o.yr);
  const M = A.length;
  const mid = (i) => [0, (A[i][1] + D[i][1]) / 2, 0];
  void mid;
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M;
    const back = i === N - 1;
    const front = j === 0;
    if (back && o.open) continue;
    const len = Math.hypot(B[j][0] - B[i][0], B[j][2] - B[i][2]);
    if (len < 0.03) continue;
    // outward normal of the wall
    let ox = -(B[j][2] - B[i][2]) / len, oz = (B[j][0] - B[i][0]) / len;
    if (ox * (B[i][0] + B[j][0]) + (back ? oz : front ? -oz : 0) < 0) (ox = -ox), (oz = -oz);
    if (back && oz < 0) (ox = -ox), (oz = -oz);
    if (front && oz > 0) (ox = -ox), (oz = -oz);
    const blind = (back && (o.blind || '').includes('b')) || (front && (o.blind || '').includes('f'));
    const wallQ = (p, q, r, s) => {
      g.set(hex, code);
      g.quad(p, q, r, s, ox, 0.01, oz);
      if (see) {
        g.set(o.innerHex ?? 0xd9d2c4, CODE.ROOM);
        const f = (v) => [v[0] - ox * 0.04, v[1], v[2] - oz * 0.04];
        g.quad(f(p), f(q), f(r), f(s), -ox, 0.01, -oz);
      }
    };
    if (blind) {
      wallQ(A[i], A[j], D[j], D[i]);
      continue;
    }
    wallQ(A[i], A[j], B[j], B[i]);
    if (o.yr - o.yh > 0.01) wallQ(C[i], C[j], D[j], D[i]);
    const n = lod === 2 ? 1 : Math.max(1, Math.round(len / (o.pane ?? 1.2)));
    const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    const t = see ? g.glass : g;
    t.set(0x1e2a36, o.glass ?? CODE.GLASS);
    for (let k = 0; k < n; k++) {
      const a = lerp(B[i], B[j], k / n), b = lerp(B[i], B[j], (k + 1) / n), c = lerp(C[i], C[j], (k + 1) / n), d = lerp(C[i], C[j], k / n);
      t.quad(a, b, c, d, ox, 0.01, oz, false, [0, 0, 1, 0, 1, 1, 0, 1]);
    }
    if (lod < 2) {
      // pillars stand a little proud of the glass
      const w = (o.pillar ?? 0.08) / 2 / len;
      g.set(o.pillarHex ?? hex, o.pillarCode ?? code);
      for (let k = 0; k <= n; k++) {
        const u = k / n;
        const u0 = Math.max(0, u - w * (k === 0 || k === n ? 2 : 1)), u1 = Math.min(1, u + w * (k === 0 || k === n ? 2 : 1));
        const e = 0.03;
        const f = (p) => [p[0] + ox * e, p[1], p[2] + oz * e];
        const a = lerp(B[i], B[j], u0), b = lerp(B[i], B[j], u1), c = lerp(C[i], C[j], u1), d = lerp(C[i], C[j], u0);
        g.quad(f(a), f(b), f(c), f(d), ox, 0.01, oz);
        const tx = (B[j][0] - B[i][0]) / len, tz = (B[j][2] - B[i][2]) / len;
        if (k > 0) g.quad(a, f(a), f(d), d, -tx, 0, -tz);
        if (k < n) g.quad(b, f(b), f(c), c, tx, 0, tz);
        if (see) g.quad(a, b, c, d, -ox, 0.01, -oz);
      }
      if (lod === 0) {
        // sill board
        const e = 0.045;
        const f = (p) => [p[0] + ox * e, p[1], p[2] + oz * e];
        g.quad(B[i], B[j], f(B[j]), f(B[i]), 0, 1, 0);
        const g0 = [B[i][0], B[i][1] - 0.05, B[i][2]], g1 = [B[j][0], B[j][1] - 0.05, B[j][2]];
        g.quad(f(B[i]), f(B[j]), g1, g0, ox, -0.3, oz);
      }
    }
  }
  if (o.yc !== undefined) roof(g, lod, { ring: ring(o.yr, o.over ?? 0.08), half: N, yr: o.yr, yc: o.yc, hex: o.roofHex ?? 0xf4f3ef, code: o.roofCode ?? CODE.PLAIN, fascia: o.fascia ?? 0.07, fasciaHex: o.fasciaHex, fasciaCode: o.fasciaCode, under: see ? 0xe6e0d2 : null });
}

/**
 * A cambered roof over a ring of points (as made by `house`): crown, rounded eave, underside.
 */
export function roof(g, lod, o) {
  const half = o.ring.slice(0, o.half);
  const cs = lod === 2 ? [-1, 0, 1] : lod === 1 ? [-1, -0.7, 0, 0.7, 1] : [-1, -0.93, -0.75, -0.4, 0, 0.4, 0.75, 0.93, 1];
  // rows front to back
  const rows = half.filter((p, i) => i === 0 || p[2] > half[i - 1][2] + 0.01);
  const front = rows[0];
  const grid = [];
  const y = (c, f) => o.yr + (o.yc - o.yr) * f * (1 - Math.pow(Math.abs(c), 2.6));
  const push = (w, z, f) => grid.push(cs.map((c) => [w * c, y(c, f), z]));
  const ease = lod === 2 ? 0 : Math.min(0.35, (rows[rows.length - 1][2] - front[2]) * 0.2);
  if (ease > 0) {
    push(front[0], front[2], 0.15);
    push(front[0] + (rows.length > 1 ? (rows[1][0] - front[0]) * Math.min(1, ease / (rows[1][2] - front[2] || 1)) : 0), front[2] + ease, 1);
  } else push(front[0], front[2], 1);
  for (const r of rows.slice(1)) if (r[2] > front[2] + ease + 0.02) push(r[0], r[2], 1);
  g.set(o.hex, o.code);
  g.sheet(grid, null, [0, o.yr - 6, (front[2] + rows[rows.length - 1][2]) / 2]);
  // close the back end
  const last = grid[grid.length - 1];
  for (let k = 0; k < cs.length - 1; k++) g.quad(last[k], last[k + 1], [last[k + 1][0], o.yr, last[k + 1][2]], [last[k][0], o.yr, last[k][2]], 0, 0, 1);
  if (lod === 2) return;
  // eave board all round
  const f = o.fascia;
  g.set(o.fasciaHex ?? o.hex, o.fasciaCode ?? o.code);
  const R = o.ring, M = R.length;
  for (let i = 0; i < M; i++) {
    const a = R[i], b = R[(i + 1) % M];
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.02) continue;
    let ox = -(b[2] - a[2]), oz = b[0] - a[0];
    const cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2 - (R[0][2] + R[o.half - 1][2]) / 2;
    if (ox * cx + oz * cz < 0) (ox = -ox), (oz = -oz);
    g.quad([a[0], o.yr, a[2]], [b[0], o.yr, b[2]], [b[0], o.yr - f, b[2]], [a[0], o.yr - f, a[2]], ox, 0, oz);
  }
  // underside
  if (o.under !== null && o.under !== undefined) g.set(o.under, CODE.ROOM);
  for (let k = 0; k < rows.length - 1; k++) {
    const a = rows[k], b = rows[k + 1];
    g.quad([-a[0], o.yr - f, a[2]], [a[0], o.yr - f, a[2]], [b[0], o.yr - f, b[2]], [-b[0], o.yr - f, b[2]], 0, -1, 0);
  }
}

/* --------------------------------------------------------------------------------------------- the small parts */

/** A bench of slats with a back across `x0..x1` at z (the sitters face -Z): seat height `h` over the deck. */
export function bench(g, lod, x0, x1, z, yd, h = 0.45, hex = 0x7a4e2c) {
  g.set(hex, CODE.WOOD);
  const y = yd + h;
  if (lod > 0) {
    g.box(x0, y - 0.05, z - 0.22, x1, y, z + 0.2, 'b');
    g.box(x0, y + 0.08, z + 0.2, x1, y + 0.42, z + 0.24, 'b');
    return;
  }
  for (const d of [-0.2, -0.06, 0.08]) g.box(x0, y - 0.035, z + d, x1, y, z + d + 0.12, 'b');
  for (const e of [0.1, 0.23, 0.36]) g.box(x0, y + e, z + 0.21 + e * 0.12, x1, y + e + 0.1, z + 0.24 + e * 0.12, 'b');
  g.set(0x3c3f42, CODE.METAL);
  const n = Math.max(2, Math.round((x1 - x0) / 0.9) + 1);
  for (let k = 0; k < n; k++) {
    const x = x0 + 0.08 + ((x1 - x0 - 0.16) * k) / (n - 1);
    g.box(x - 0.02, yd, z - 0.14, x + 0.02, y - 0.03, z - 0.1, 'bt');
    g.box(x - 0.02, yd, z + 0.18, x + 0.02, y + 0.46, z + 0.21, 'b');
  }
}

/** A saloon seat for two with a padded back; the sitters face -Z. */
export function seat(g, x0, x1, z, yd, h, hex) {
  g.set(hex, CODE.PLAIN);
  g.box(x0, yd + h - 0.12, z - 0.22, x1, yd + h, z + 0.2, 'b');
  g.box(x0, yd + h, z + 0.16, x1, yd + h + 0.52, z + 0.25, 'b');
  g.set(0x4a4d50, CODE.METAL);
  g.box((x0 + x1) / 2 - 0.05, yd, z - 0.06, (x0 + x1) / 2 + 0.05, yd + h - 0.12, z + 0.06, 'bt');
}

/** A rail along points `[x, y, z]` of the deck edge: posts, a hand rail, a wire. */
export function rail(g, lod, pts, h = 0.9, every = 1.2, o = {}) {
  if (lod === 2) return;
  g.set(o.hex ?? 0xdcdcd6, CODE.METAL);
  const r = o.r ?? 0.02;
  const seg = lod === 0 ? 5 : 3;
  g.tube(pts.map(([x, y, z]) => [x, y + h, z]), r, seg);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const wires = lod === 0 ? (o.wires ?? 1) : 0;
    for (let w = 1; w <= wires; w++) g.tube([a, b].map(([x, y, z]) => [x, y + (h * w) / (wires + 1), z]), r * 0.55, 3);
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / (lod === 0 ? every : every * 2)));
    for (let k = i === 0 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      g.tube([p, [p[0], p[1] + h, p[2]]], r * 0.8, lod === 0 ? 4 : 3);
    }
  }
}

/** A flag on a staff at (x, y, z), the cloth aft: the Russian tricolour, or a pennant of one colour. */
export function flag(g, lod, x, y, z, size = 0.6, staff = 1.2, hex = 0, lean = 0.12) {
  g.set(0xd8d8d4, CODE.METAL);
  g.tube([[x, y, z], [x, y + staff, z + staff * lean]], lod === 0 ? 0.018 : 0.026, lod === 2 ? 3 : 4);
  const W = size * 1.5, H = size;
  const nu = lod === 0 ? 7 : lod === 1 ? 3 : 1, nv = hex || lod ? 1 : 3;
  g.set(hex || 0xffffff, hex ? CODE.SIGNAL : CODE.FLAG);
  const y1 = y + staff - 0.03;
  const q = (u, v) => {
    const h = hex ? 0.5 + (v - 0.5) * (1 - u * 0.75) : v;
    const yy = y1 - H + h * H;
    return [x, yy, z + (yy - y) * lean + 0.02 + u * W];
  };
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv;
      const uv = [u0, v0, u1, v0, u1, v1, u0, v1];
      for (const s of [1, -1]) g.quad(q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1), s, 0, 0, false, uv);
    }
  }
}

/** The name on both bows, following the plating: `z0` its forward end, `len` long, between two heights. */
export function names(g, hl, z0, len, y0, y1, lod = 0) {
  const n = lod === 0 ? 10 : 5;
  g.set(0xffffff, CODE.NAME);
  for (const s of [1, -1]) {
    for (let k = 0; k < n; k++) {
      const a = z0 + (len * k) / n, b = z0 + (len * (k + 1)) / n;
      const p = (z, y) => [(hl.at(z, y) + 0.03) * s, y, z];
      const ua = s > 0 ? 1 - k / n : k / n, ub = s > 0 ? 1 - (k + 1) / n : (k + 1) / n;
      g.quad(p(a, y0), p(b, y0), p(b, y1), p(a, y1), s, 0, 0, false, [ua, 0, ub, 0, ub, 1, ua, 1]);
    }
  }
}

/** Fenders along both sides: tyres on their ropes, or sausages of rope and plastic. */
export function fenders(g, lod, hl, zs, y, kind = 'tyre') {
  for (const z of zs) {
    const w = hl.at(z, y);
    for (const s of [1, -1]) {
      const t = hl.top(z);
      if (kind === 'tyre') {
        g.set(0x17181a, CODE.RUBBER);
        if (lod === 0) g.torus(s * (w + 0.09), y - 0.12, z, 0.2, 0.085, 'x', 12, 6);
        else g.cyl(s * (w + 0.04) - (s < 0 ? 0.12 : 0), y - 0.12, z, 0.27, 0.12, 7, 'x');
      } else {
        g.set(0xd9dde0, CODE.RUBBER);
        g.tube([[s * (w + 0.1), y - 0.36, z], [s * (w + 0.1), y - 0.3, z], [s * (w + 0.1), y + 0.1, z], [s * (w + 0.09), y + 0.16, z]], [0.03, 0.095, 0.095, 0.03], lod === 0 ? 8 : 5);
      }
      if (lod === 0) {
        g.set(0xc9bfa4, CODE.PLAIN);
        g.tube([[s * (w + 0.06), y + (kind === 'tyre' ? 0.06 : 0.14), z], [s * (hl.at(z, t) + 0.01), t, z]], 0.012, 3);
      }
    }
  }
}

/** A lifebuoy against a side: orange with white bands. */
export function lifebuoy(g, lod, x, y, z, axis = 'x') {
  if (lod === 2) return;
  g.torus(x, y, z, 0.27, 0.06, axis, lod === 0 ? 12 : 8, lod === 0 ? 5 : 3, (i) => g.set(i % (lod === 0 ? 3 : 2) === 0 ? 0xf2f0ea : 0xe2571c, CODE.PLAIN));
}

/**
 * Navigation lights: red to port, green to starboard at (±x, y, z), white at the stern, white on a mast.
 * @param {number[]} stern [y, z] @param {number[]|null} [mast] [y, z]
 */
export function navLights(g, lod, x, y, z, stern, mast = null) {
  const s = lod === 0 ? 0.09 : 0.13;
  g.lamp(CODE.RED, -x, y, z, s);
  g.lamp(CODE.GREEN, x, y, z, s);
  g.lamp(CODE.WHITE, 0, stern[0], stern[1], s);
  if (mast) g.lamp(CODE.WHITE, 0, mast[0], mast[1], s);
}
