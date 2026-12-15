/**
 * The garbage containers of the yards (architecture.md §6.3: "2–5 wheeled containers (1.1 m³, green/blue/grey)"),
 * where the rats of a yard feed. Drawn by the animals system only while no props system draws yard furniture;
 * a props system can take the spots from `ctx.world.animals.bins()` and this file's model.
 *
 * - `containerModel()`: a 1.1 m³ wheeled container, front towards model −z (so the instance yaw is a proper
 *   rotation): a body tapering to the bottom, a rim, a domed lid with a front lip, side lifting pins, four castors.
 *   Flat-shaded, ~280 triangles; `aReg` per vertex: 0 body, 1 lid, 2 rubber, 3 galvanised metal.
 * - `CONTAINER_COLOURS`: the coats and their shares; `layoutBins()`: a row of 2–4 containers at a yard spot.
 * Pure, DOM-free.
 */
import { hashFloat } from '../../core/rng.js';

/** Region ids of the container's vertices. */
export const BIN_REG = Object.freeze({ BODY: 0, LID: 1, RUBBER: 2, METAL: 3 });

/** Container coats (sRGB), with shares [E]: green the most common, then grey, blue, bare galvanised steel. */
export const CONTAINER_COLOURS = Object.freeze([
  { id: 'green', share: 0.45, body: '#2f5b3a', lid: '#284d32' },
  { id: 'grey', share: 0.25, body: '#5f6468', lid: '#4f5458' },
  { id: 'blue', share: 0.2, body: '#2a4a73', lid: '#233f63' },
  { id: 'steel', share: 0.1, body: '#8a8f93', lid: '#7a7f83' },
]);

/** Width (across the front), depth and height of the container with its lid, metres. */
export const CONTAINER_SIZE = Object.freeze({ w: 1.37, d: 1.1, h: 1.33 });

class Builder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.reg = [];
    this.idx = [];
  }

  /**
   * A flat quad (or triangle when `d` is null) whose winding is made to face away from `centre`.
   * @param {number[]} a @param {number[]} b @param {number[]} c @param {number[]|null} d
   * @param {number[]} centre @param {number} region
   */
  face(a, b, c, d, centre, region) {
    const pts = d ? [a, b, c, d] : [a, b, c];
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    let fx = 0;
    let fy = 0;
    let fz = 0;
    for (const p of pts) {
      fx += p[0] / pts.length;
      fy += p[1] / pts.length;
      fz += p[2] / pts.length;
    }
    const flip = nx * (fx - centre[0]) + ny * (fy - centre[1]) + nz * (fz - centre[2]) < 0;
    if (flip) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
      pts.reverse();
    }
    const base = this.pos.length / 3;
    for (const p of pts) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(nx, ny, nz);
      this.reg.push(region);
    }
    this.idx.push(base, base + 1, base + 2);
    if (d) this.idx.push(base, base + 2, base + 3);
  }

  /** A box whose bottom (y0) and top (y1) rectangles may differ in size: `[hw, hd]` half sizes. */
  frustum(cx, cz, y0, y1, bot, top, region, faces = 'all') {
    const c = [cx, (y0 + y1) / 2, cz];
    const B = [
      [cx - bot[0], y0, cz - bot[1]],
      [cx + bot[0], y0, cz - bot[1]],
      [cx + bot[0], y0, cz + bot[1]],
      [cx - bot[0], y0, cz + bot[1]],
    ];
    const T = [
      [cx - top[0], y1, cz - top[1]],
      [cx + top[0], y1, cz - top[1]],
      [cx + top[0], y1, cz + top[1]],
      [cx - top[0], y1, cz + top[1]],
    ];
    for (let k = 0; k < 4; k++) {
      const k1 = (k + 1) % 4;
      this.face(B[k], B[k1], T[k1], T[k], c, region);
    }
    if (faces === 'all' || faces === 'bottom') this.face(B[0], B[1], B[2], B[3], c, region);
    if (faces === 'all' || faces === 'top') this.face(T[0], T[1], T[2], T[3], c, region);
  }

  /** A closed cylinder along x. */
  cylX(cx, cy, cz, r, len, segs, region) {
    const c = [cx, cy, cz];
    const ring = (x) => {
      const out = [];
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        out.push([x, cy + Math.sin(a) * r, cz + Math.cos(a) * r]);
      }
      return out;
    };
    const L = ring(cx - len / 2);
    const R = ring(cx + len / 2);
    for (let k = 0; k < segs; k++) {
      const k1 = (k + 1) % segs;
      this.face(L[k], L[k1], R[k1], R[k], c, region);
    }
    for (let k = 1; k + 1 < segs; k++) {
      this.face(L[0], L[k], L[k + 1], null, c, region);
      this.face(R[0], R[k], R[k + 1], null, c, region);
    }
  }

  finish() {
    return {
      position: Float32Array.from(this.pos),
      normal: Float32Array.from(this.nor),
      region: Float32Array.from(this.reg),
      index: Uint16Array.from(this.idx),
      vertices: this.pos.length / 3,
      triangles: this.idx.length / 3,
    };
  }
}

let cached = null;

/**
 * The container model (shared, built once). Front towards −z, origin on the ground at the centre.
 * @returns {{position: Float32Array, normal: Float32Array, region: Float32Array, index: Uint16Array,
 *   vertices: number, triangles: number}}
 */
export function containerModel() {
  if (cached) return cached;
  const b = new Builder();
  const W = CONTAINER_SIZE.w / 2;
  const D = CONTAINER_SIZE.d / 2;
  // the tub: narrower at the bottom, so the containers nest; it stands on its castors 0.2 m up
  b.frustum(0, 0, 0.2, 1.16, [W - 0.11, D - 0.1], [W - 0.04, D - 0.05], BIN_REG.BODY, 'bottom');
  // the rim, overhanging all round (the lid rests on it, the lifting comb grips it at the front)
  b.frustum(0, 0, 1.14, 1.22, [W - 0.01, D - 0.01], [W, D], BIN_REG.BODY);
  // the lid: a low dome in two steps, and a lip hanging over the front
  b.frustum(0, 0.005, 1.22, 1.27, [W - 0.005, D - 0.005], [W - 0.02, D - 0.02], BIN_REG.LID, 'top');
  b.frustum(0, 0.03, 1.27, 1.31, [W - 0.12, D - 0.12], [W - 0.2, D - 0.2], BIN_REG.LID, 'top');
  b.frustum(0, -D - 0.005, 1.17, 1.225, [W - 0.15, 0.02], [W - 0.15, 0.02], BIN_REG.LID);
  // the lifting pins on the sides
  for (const s of [-1, 1]) b.cylX(s * (W - 0.02), 0.93, 0, 0.045, 0.12, 8, BIN_REG.METAL);
  // the push handles on the back corners
  for (const s of [-1, 1]) b.frustum(s * (W - 0.18), D - 0.02, 1.02, 1.08, [0.12, 0.03], [0.12, 0.03], BIN_REG.BODY);
  // castors: a fork under each corner and a solid rubber wheel
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (W - 0.2);
      const z = sz * (D - 0.18);
      b.frustum(x, z, 0.13, 0.2, [0.05, 0.05], [0.07, 0.07], BIN_REG.METAL);
      b.cylX(x, 0.075, z, 0.075, 0.05, 8, BIN_REG.RUBBER);
    }
  }
  cached = b.finish();
  return cached;
}

/** Signed volume of the container mesh (positive when it faces outwards): for the tests. */
export function containerVolume() {
  const m = containerModel();
  const p = m.position;
  let v = 0;
  for (let t = 0; t < m.index.length; t += 3) {
    const a = m.index[t] * 3;
    const b = m.index[t + 1] * 3;
    const c = m.index[t + 2] * 3;
    v += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
  }
  return v;
}

/** Floats per container in a layout: x, y, z, compass yaw, colour index. */
export const BIN_LAYOUT_STRIDE = 5;

/**
 * A row of 2–4 containers at a yard's container spot, backs to the wall, along it away from the corner.
 * Deterministic from the spot.
 * @param {number} x @param {number} z the spot (1 m off the wall, sites.js) @param {number} yaw compass yaw of the
 *   fronts (away from the wall)
 * @param {(x: number, z: number) => boolean} free the footprint of a container there is clear
 * @param {(x: number, z: number) => number} ground
 * @param {number[]} out receives `BIN_LAYOUT_STRIDE` floats per container
 * @returns {number} containers placed
 */
export function layoutBins(x, z, yaw, free, ground, out) {
  const key = `${Math.round(x * 10)}:${Math.round(z * 10)}`;
  const n = 2 + Math.floor(hashFloat('bins-n', key) * 3);
  const fx = Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = Math.sin(yaw);
  // backs 0.12 m off the wall: the spot is 1 m out, the container 1.1 m deep
  const bx = x - fx * 0.32;
  const bz = z - fz * 0.32;
  let u = hashFloat('bins-u', key);
  let colour = 0;
  for (let k = 0; k < CONTAINER_COLOURS.length; k++) {
    u -= CONTAINER_COLOURS[k].share;
    if (u < 0) {
      colour = k;
      break;
    }
  }
  // a mixed row now and then (one replaced, another colour)
  const odd = hashFloat('bins-odd', key) < 0.3 ? Math.floor(hashFloat('bins-oddk', key) * n) : -1;
  let placed = 0;
  for (const side of hashFloat('bins-side', key) < 0.5 ? [1, -1] : [-1, 1]) {
    placed = 0;
    const start = out.length;
    for (let k = 0; k < n; k++) {
      const s = side * k * 1.45;
      const cx = bx + rx * s;
      const cz = bz + rz * s;
      if (!free(cx, cz)) break;
      const jitter = (hashFloat('bins-j', key, k) - 0.5) * 0.12;
      out.push(cx + fx * jitter * 0.5, ground(cx, cz), cz + fz * jitter * 0.5, yaw + jitter, k === odd ? (colour + 1) % CONTAINER_COLOURS.length : colour);
      placed++;
    }
    if (placed >= Math.min(2, n)) return placed;
    out.length = start;
  }
  return 0;
}
