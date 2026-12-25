/**
 * How much sky a point of the city sees: the arithmetic behind the soft shade of the houses (DOM-free; runs in the
 * worker task `skylight` and in the unit tests; skylight.js is the side that runs in the page).
 *
 * 1. `rasterSolids`: the walls and walkable roofs of one tile or one landmark (the sets of world/query.js) become a map
 *    of 1 m cells with two heights: `top` of what stands there and `under`, the underside of what hangs over the ground
 *    (a carved passage, an arch), 0 when it stands on it.
 * 2. `skyField`: the maps are laid together and, on a grid of 2 m at the heights `SLICES`, every free point looks out
 *    in `DIRS` directions. In each it keeps one gap of open sky, from the highest edge in front of it up to the edge of
 *    a ceiling over its head; the share is weighted by the cosine, so it is the light a horizontal plate gets from an
 *    even sky (1 on open ground, 1/2 at the foot of a long high wall).
 * 3. Points inside a house have no value of their own. Close to a wall they take the one of the air outside it (so
 *    that filtering never mixes a wall with what lies behind it), deeper the one of the next height up, which is what
 *    a roof sees; inside the masonry over a passage, the one of the passage.
 *
 * World metres throughout, z south. Everything is laid on whole metres of the world, so two windows agree exactly on
 * what they share.
 */

/** Heights over the roadway the field is known at, metres. The channels of the texture. */
export const SLICES = [0.5, 6, 14, 24];
/** Cell of the field, metres, and cells along a side of the window (576 m). */
export const CELL = 2;
export const SIDE = 288;
/** How far a point looks for houses, metres: at 90 m a house of 20 m takes 5 % of that direction. */
export const REACH = 90;
export const DIRS = 16;

/** Steps of the stored heights: `top` in half metres (up to 127 m), `under` in decimetres. */
const TOP_Q = 2;
const UNDER_Q = 10;
const UNDER_NONE = 255;
/** A volume that starts lower than this stands on the ground. */
const GROUNDED = 1.2;

/**
 * @typedef {Object} SolidRaster
 * @property {number} x @property {number} z world position of the north-west corner, whole metres
 * @property {number} cols @property {number} rows cells of 1 m
 * @property {Uint8Array} top half metres, 0 = nothing stands here
 * @property {Uint8Array} under decimetres, 0 = down to the ground
 */

/**
 * @param {{ox: number, oz: number, segs: Float32Array, tris: Float32Array|null}} set walls `x1, z1, x2, z2, y0, y1` and
 *   roof triangles, metres from (ox, oz)
 * @returns {SolidRaster|null}
 */
export function rasterSolids({ ox, oz, segs, tris }) {
  if (!tris || !tris.length) return null;
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < tris.length; i += 3) {
    if (tris[i] < minX) minX = tris[i];
    if (tris[i] > maxX) maxX = tris[i];
    if (tris[i + 2] < minZ) minZ = tris[i + 2];
    if (tris[i + 2] > maxZ) maxZ = tris[i + 2];
  }
  if (!(maxX > minX && maxZ > minZ)) return null;
  const x = Math.floor(ox + minX);
  const z = Math.floor(oz + minZ);
  const cols = Math.ceil(ox + maxX) - x;
  const rows = Math.ceil(oz + maxZ) - z;
  if (cols * rows > 4e6) return null;
  const top = new Uint8Array(cols * rows);
  const under = new Uint8Array(cols * rows).fill(UNDER_NONE);
  // cell centres in the frame of the set
  const cx = x + 0.5 - ox;
  const cz = z + 0.5 - oz;

  for (let i = 0; i < tris.length; i += 9) {
    const ax = tris[i];
    const ay = tris[i + 1];
    const az = tris[i + 2];
    const ux = tris[i + 3] - ax;
    const uy = tris[i + 4] - ay;
    const uz = tris[i + 5] - az;
    const vx = tris[i + 6] - ax;
    const vy = tris[i + 7] - ay;
    const vz = tris[i + 8] - az;
    const det = ux * vz - uz * vx;
    if (Math.abs(det) < 1e-6) continue;
    const c0 = Math.max(0, Math.ceil(Math.min(ax, ax + ux, ax + vx) - cx));
    const c1 = Math.min(cols - 1, Math.floor(Math.max(ax, ax + ux, ax + vx) - cx));
    const r0 = Math.max(0, Math.ceil(Math.min(az, az + uz, az + vz) - cz));
    const r1 = Math.min(rows - 1, Math.floor(Math.max(az, az + uz, az + vz) - cz));
    for (let r = r0; r <= r1; r++) {
      const pz = cz + r - az;
      for (let c = c0; c <= c1; c++) {
        const px = cx + c - ax;
        const s = (px * vz - pz * vx) / det;
        const t = (ux * pz - uz * px) / det;
        if (s < -1e-4 || t < -1e-4 || s + t > 1.0001) continue;
        const h = Math.min(255, Math.round((ay + s * uy + t * vy) * TOP_Q));
        const k = r * cols + c;
        if (h > top[k]) top[k] = h;
      }
    }
  }

  // What stands on the ground and what hangs: the closed rings of walls, row by row, one level of undersides at a time.
  const lines = new Array(rows);
  for (let i = 0; i < segs.length; i += 6) {
    const z1 = segs[i + 1];
    const z2 = segs[i + 3];
    if (z1 === z2) continue;
    const y0 = segs[i + 4] < GROUNDED ? 0 : Math.min(UNDER_NONE - 1, Math.round(segs[i + 4] * UNDER_Q));
    const r0 = Math.max(0, Math.ceil(Math.min(z1, z2) - cz));
    const r1 = Math.min(rows - 1, Math.ceil(Math.max(z1, z2) - cz) - 1);
    const kx = (segs[i + 2] - segs[i]) / (z2 - z1);
    for (let r = r0; r <= r1; r++) {
      const at = segs[i] + (cz + r - z1) * kx;
      (lines[r] || (lines[r] = [])).push({ y0, x: at, d: z2 > z1 ? 1 : -1 });
    }
  }
  for (let r = 0; r < rows; r++) {
    const l = lines[r];
    if (!l) continue;
    l.sort((a, b) => a.y0 - b.y0 || a.x - b.x);
    for (let i = 0; i < l.length; ) {
      let e = i;
      let sum = 0;
      while (e < l.length && l[e].y0 === l[i].y0) sum += l[e++].d;
      // a row that does not close (loose walls of a model) says nothing about what is inside
      if (sum === 0) {
        let w = 0;
        for (let k = i; k < e - 1; k++) {
          w += l[k].d;
          if (w === 0) continue;
          const c0 = Math.max(0, Math.ceil(l[k].x - cx));
          const c1 = Math.min(cols - 1, Math.floor(l[k + 1].x - cx));
          for (let c = c0; c <= c1; c++) {
            const q = r * cols + c;
            if (l[i].y0 < under[q]) under[q] = l[i].y0;
          }
        }
      }
      i = e;
    }
  }
  settleUnders(top, under, cols, rows);
  return { x, z, cols, rows, top, under };
}

/**
 * Roofed cells whose walls did not close (the rows of a colonnade, a strip along an outline) follow their neighbours;
 * a roof that nobody knows more of stands on the ground.
 */
function settleUnders(top, under, cols, rows) {
  const open = [];
  for (let k = 0; k < top.length; k++) {
    if (!top[k]) under[k] = UNDER_NONE;
    else if (under[k] === UNDER_NONE) open.push(k);
  }
  for (let pass = 0; pass < 3; pass++) {
    const found = [];
    for (const k of open) {
      if (under[k] !== UNDER_NONE) continue;
      const c = k % cols;
      const r = (k / cols) | 0;
      let ground = 0;
      let hung = 0;
      let low = UNDER_NONE;
      for (let j = Math.max(0, r - 1); j <= Math.min(rows - 1, r + 1); j++) {
        for (let i = Math.max(0, c - 1); i <= Math.min(cols - 1, c + 1); i++) {
          const u = under[j * cols + i];
          if (u === UNDER_NONE) continue;
          if (u === 0) ground++;
          else {
            hung++;
            if (u < low) low = u;
          }
        }
      }
      if (ground + hung >= 2) found.push(k, hung >= ground ? low : 0);
    }
    for (let i = 0; i < found.length; i += 2) under[found[i]] = found[i + 1];
  }
  for (const k of open) if (under[k] === UNDER_NONE) under[k] = 0;
}

/** The rays, as offsets in cells of 1 m with the inverse of their length. */
function rays() {
  const out = [];
  for (let a = 0; a < DIRS; a++) {
    const t = ((a + 0.37) / DIRS) * 2 * Math.PI;
    const ray = [];
    let last = '';
    for (let d = 1; d <= REACH; d += Math.min(8, Math.max(1, d * 0.2))) {
      const dx = Math.round(Math.cos(t) * d);
      const dz = Math.round(Math.sin(t) * d);
      if (`${dx},${dz}` === last) continue;
      last = `${dx},${dz}`;
      ray.push(dx, dz, 1 / Math.hypot(dx, dz));
    }
    out.push(Float64Array.from(ray));
  }
  return out;
}
const RAYS = rays();

/**
 * The visible share of the sky in a square window.
 * @param {{rasters: SolidRaster[], x: number, z: number, side?: number}} args north-west corner of the window (whole
 *   metres), cells of `CELL` along a side
 * @returns {Uint8Array} `side * side * 4`, rows from north to south, a channel per height of `SLICES`, 255 = the whole sky
 */
export function skyField({ rasters, x, z, side = SIDE }) {
  const pad = REACH + 2;
  const W = side * CELL + 2 * pad;
  const top = new Uint8Array(W * W);
  const under = new Uint8Array(W * W).fill(UNDER_NONE);
  const wx = x - pad;
  const wz = z - pad;
  for (const s of rasters) {
    const c0 = Math.max(0, wx - s.x);
    const c1 = Math.min(s.cols, wx + W - s.x);
    const r1 = Math.min(s.rows, wz + W - s.z);
    for (let r = Math.max(0, wz - s.z); r < r1; r++) {
      let to = (s.z + r - wz) * W + s.x + c0 - wx;
      for (let k = r * s.cols + c0, e = r * s.cols + c1; k < e; k++, to++) {
        if (s.top[k] > top[to]) top[to] = s.top[k];
        if (s.under[k] < under[to]) under[to] = s.under[k];
      }
    }
  }
  // the highest thing within reach, by blocks: past the distance at which it could still rise over what is seen
  // already, a ray stops
  const B = 16;
  const nb = Math.ceil(W / B);
  let highest = new Uint8Array(nb * nb);
  for (let r = 0, k = 0; r < W; r++) {
    for (let c = 0; c < W; c++, k++) {
      const b = ((r / B) | 0) * nb + ((c / B) | 0);
      if (top[k] > highest[b]) highest[b] = top[k];
    }
  }
  const R = Math.ceil(REACH / B) + 1;
  for (const step of [1, nb]) {
    const wide = new Uint8Array(nb * nb);
    for (let n = 0; n < wide.length; n++) {
      const at = step === 1 ? n % nb : (n / nb) | 0;
      for (let k = Math.max(-R, -at); k <= Math.min(R, nb - 1 - at); k++) wide[n] = Math.max(wide[n], highest[n + k * step]);
    }
    highest = wide;
  }

  const N = side * side;
  const out = new Uint8Array(N * 4);
  const steps = RAYS.map((r) => {
    const o = new Int32Array(r.length / 3);
    const inv = new Float64Array(r.length / 3);
    for (let i = 0; i < o.length; i++) {
      o[i] = r[3 * i + 1] * W + r[3 * i];
      inv[i] = r[3 * i + 2];
    }
    return { o, inv };
  });
  const SUB = [0, W + 1, 1, W]; // the four cells of 1 m under one cell of the field

  /** @type {Float32Array|null} the finished layer above */
  let above = null;
  const kinds = [];
  const layers = [];
  for (let l = 0; l < SLICES.length; l++) {
    const h = SLICES[l];
    const v = new Float32Array(N);
    const kind = new Uint8Array(N); // 0 free air, 1 inside a house, 2 in the masonry over a passage
    for (let j = 0, n = 0; j < side; j++) {
      for (let i = 0; i < side; i++, n++) {
        const base = (pad + j * CELL) * W + pad + i * CELL;
        let p = -1;
        let solid = 0;
        for (let q = 0; q < 4; q++) {
          const at = base + SUB[q];
          if (top[at] / TOP_Q <= h || under[at] / UNDER_Q > h) {
            p = at;
            break;
          }
          if (under[at] > 0) solid = 1;
        }
        if (p < 0) {
          kind[n] = solid ? 2 : 1;
          continue;
        }
        const roofed = top[p] / TOP_Q > h;
        const rise = highest[((((p / W) | 0) / B) | 0) * nb + (((p % W) / B) | 0)] / TOP_Q - h;
        if (rise <= 0) {
          v[n] = 1;
          continue;
        }
        const start = roofed ? (under[p] / UNDER_Q - h) * 2 : 1e6;
        let sum = 0;
        for (let a = 0; a < DIRS; a++) {
          const { o, inv } = steps[a];
          let lo = 0;
          let hi = start;
          for (let s = 0; s < o.length; s++) {
            const f = inv[s];
            if (rise * f <= lo || lo >= hi) break; // nothing further out can matter
            const q = p + o[s];
            const t = top[q] / TOP_Q - h;
            if (t <= 0) continue;
            const u = under[q] / UNDER_Q - h;
            if (u > 0 && lo < u * f && t * f >= hi) {
              // still under the ceiling
              if (u * f < hi) hi = u * f;
            } else if (t * f > lo) lo = t * f;
          }
          if (hi > lo) sum += (hi * hi) / (1 + hi * hi) - (lo * lo) / (1 + lo * lo);
        }
        v[n] = sum / DIRS;
      }
    }
    layers.push(v);
    kinds.push(kind);
  }
  for (let l = SLICES.length - 1; l >= 0; l--) {
    above = settle(layers[l], kinds[l], side, above);
    layers[l] = above;
  }
  for (let l = 0; l < SLICES.length; l++) {
    const v = layers[l];
    const kind = kinds[l];
    const below = l ? layers[l - 1] : v;
    if (l && kind.includes(2)) hang(v, below, kind, side);
    for (let n = 0; n < N; n++) {
      out[n * 4 + l] = Math.max(0, Math.min(255, Math.round(v[n] * 255)));
    }
  }
  return out;
}

/**
 * The masonry over a passage takes the value of the passage, and so do the two cells of the houses beside it: the ceiling
 * is lit by what lies under it, up to its edges.
 */
function hang(v, below, kind, side) {
  const N = side * side;
  const near = new Uint8Array(N);
  for (let j = 0, n = 0; j < side; j++) {
    for (let i = 0; i < side; i++, n++) {
      if (kind[n] !== 2) continue;
      for (let b = Math.max(0, j - 2); b <= Math.min(side - 1, j + 2); b++) {
        for (let a = Math.max(0, i - 2); a <= Math.min(side - 1, i + 2); a++) near[b * side + a] = 1;
      }
    }
  }
  // `below` was softened into the walls by the same two cells
  for (let n = 0; n < N; n++) if (kind[n] === 2 || (kind[n] === 1 && near[n])) v[n] = below[n];
}

/** Soften a layer over its free points and give the points inside the houses a value (3. of the header). */
function settle(v, kind, side, above) {
  const N = side * side;
  let a = new Float32Array(N);
  let wa = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    wa[n] = kind[n] === 0 ? 1 : 0;
    a[n] = v[n] * wa[n];
  }
  const K = [1, 4, 6, 4, 1];
  for (const step of [1, side]) {
    const b = new Float32Array(N);
    const wb = new Float32Array(N);
    for (let j = 0, n = 0; j < side; j++) {
      for (let i = 0; i < side; i++, n++) {
        const at = step === 1 ? i : j;
        for (let k = -2; k <= 2; k++) {
          if (at + k < 0 || at + k >= side) continue;
          b[n] += K[k + 2] * a[n + k * step];
          wb[n] += K[k + 2] * wa[n + k * step];
        }
      }
    }
    a = b;
    wa = wb;
  }
  // The softening has already reached two cells into the walls: that is the ring the filtering of the texture needs.
  const out = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    if (wa[n] > 0) out[n] = a[n] / wa[n];
    else out[n] = above ? above[n] : 1;
  }
  return out;
}
