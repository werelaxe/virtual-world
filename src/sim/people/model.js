/**
 * Procedural human figures for the pedestrians (pure JavaScript, no three.js: testable in node).
 *
 * A figure is a set of rigid pieces, each attached to one bone of a small skeleton. The geometry of a piece is
 * written in the bone's own frame for a canonical adult man 1.75 m tall; the vertex shader of `render.js`
 * builds the skeleton per instance (height, build, sex, age), poses it (walk, run, stand, sit, arm poses) and
 * moves every vertex with its bone. The frames:
 *
 * - body: x to the right, y up, z backwards (the figure faces -z), feet on y = 0;
 * - PELVIS pivot at the middle of the two hip joints (y = 0.915 for the canonical man);
 * - TORSO pivot at the waist, 0.13 above the pelvis pivot; HEAD pivot at the base of the neck, 0.41 above it;
 * - limbs hang along -y from their joint: thigh from the hip joint, shin from the knee, foot from the ankle
 *   (the foot points along -z), upper arm from the shoulder, forearm from the elbow, hand from the wrist;
 * - SKIRT (skirts, dresses and coat tails) hangs from the pelvis pivot and is bent by the legs in the shader.
 *
 * Per vertex: `position`, `normal`, `aInfo` = (bone, colour region, feature mask, ambient occlusion),
 * `aMorph` = displacement towards the female shape (xyz) and `aHeavy` = towards the heavy build (xyz).
 * A vertex with a non-zero mask is only drawn when the instance has that feature bit (hair style, hat, bag...).
 *
 * Four levels: 0 close (about 2 800 triangles with every optional piece, 1 700 to 1 900 shown for a typical
 * person), 1 middle (about 880 / 600 to 700), 2 far (about 210 / 150: still with moving legs, which is what
 * makes a far crowd read as people), 3 very far: a tinted capsule of about 75.
 */

/** Bones. L is the figure's left (x < 0). */
export const BONE = Object.freeze({
  PELVIS: 0,
  TORSO: 1,
  HEAD: 2,
  THIGH_L: 3,
  THIGH_R: 4,
  SHIN_L: 5,
  SHIN_R: 6,
  FOOT_L: 7,
  FOOT_R: 8,
  UARM_L: 9,
  UARM_R: 10,
  FARM_L: 11,
  FARM_R: 12,
  HAND_L: 13,
  HAND_R: 14,
  SKIRT: 15,
});

/**
 * Colour regions. 0..15 are per-instance colour slots (look.js fills them), 16 and up are fixed colours.
 */
export const REGION = Object.freeze({
  SKIN: 0,
  HAIR: 1,
  TOP: 2, // outer layer on the torso: jacket, coat, shirt, dress
  INNER: 3, // what shows at the open front and the collar
  UARM: 4, // upper arm: sleeve or skin
  FARM: 5, // forearm: sleeve or skin
  HIPS: 6, // upper pelvis: jacket hem or trousers
  THIGH: 7, // trousers, shorts, tights, skin
  SHIN: 8,
  SHOES: 9,
  HAT: 10, // hat, cap, scarf
  BAG: 11, // backpack, bags
  SKIRT: 12, // skirt, dress, coat tail
  ACC: 13, // accessory: flag, broom head, paddle
  SOLE: 14, // shoe soles (white trainers, black shoes)
  HANDS: 15, // skin or gloves
  // fixed colours
  EYE: 16,
  PHONE: 17,
  CUP: 18,
  LIP: 19,
  WHITE: 20,
  WOOD: 21,
  STRAP: 22,
  BROW: 23, // hair colour, darkened
});

/** Feature bits (per-instance `flags`); a piece with a mask is drawn only when its bit is set. */
export const FEAT = Object.freeze({
  HAIR_SHORT: 1,
  HAIR_LONG: 2,
  HAIR_BUN: 4,
  BEANIE: 8,
  CAP: 16,
  HOOD: 32,
  SKIRT: 64,
  BACKPACK: 128,
  SHOULDERBAG: 256,
  HANDBAG: 512,
  PHONE: 1024,
  CUP: 2048,
  CUBE: 4096,
  FLAG: 8192,
  SCARF: 16384,
  GLASSES: 32768,
  BEARD: 65536,
  TRICORN: 131072,
  BROOM: 262144,
  CHILD_BAG: 524288,
  HEADSCARF: 1048576,
  WIG: 2097152,
});

/** Canonical skeleton (man 1.75 m), metres. The shader rescales it per instance. */
export const SKEL = Object.freeze({
  height: 1.75,
  ankle: 0.075,
  hip: 0.915, // hip joints above the ground
  hipHalf: 0.088, // hip joints from the middle
  thigh: 0.415,
  shin: 0.425,
  waist: 0.13, // waist pivot above the pelvis pivot
  torso: 0.41, // waist to the base of the neck
  shoulderY: 0.37, // shoulder joints above the waist
  shoulderHalf: 0.19,
  head: 0.295, // base of the neck to the top of the head
  uarm: 0.3,
  farm: 0.255,
  hand: 0.18,
  footBack: 0.06,
  footFront: 0.205,
});

/* ------------------------------------------------------------------------------------------ the builder */

class Builder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.info = [];
    this.mf = [];
    this.mh = [];
    this.idx = [];
    // per piece: provisional normals decide the winding, then smooth normals are accumulated
    this._p0 = 0;
  }

  get count() {
    return this.pos.length / 3;
  }

  begin() {
    this._p0 = this.count;
    this._i0 = this.idx.length;
  }

  /**
   * @param {number[]} p position @param {number[]} n provisional outward normal
   * @param {number[]} a info (bone, region, mask, ao) @param {number[]} [mf] female delta @param {number[]} [mh] heavy delta
   */
  vert(p, n, a, mf, mh) {
    const i = this.count;
    this.pos.push(p[0], p[1], p[2]);
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    this.nrm.push(n[0] / l, n[1] / l, n[2] / l);
    this.info.push(a[0], a[1], a[2], a[3]);
    this.mf.push(mf ? mf[0] : 0, mf ? mf[1] : 0, mf ? mf[2] : 0);
    this.mh.push(mh ? mh[0] : 0, mh ? mh[1] : 0, mh ? mh[2] : 0);
    return i;
  }

  /** Triangle, wound so that it faces along the provisional normals of its corners. */
  tri(a, b, c) {
    const P = this.pos;
    const N = this.nrm;
    const ux = P[b * 3] - P[a * 3];
    const uy = P[b * 3 + 1] - P[a * 3 + 1];
    const uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3];
    const vy = P[c * 3 + 1] - P[a * 3 + 1];
    const vz = P[c * 3 + 2] - P[a * 3 + 2];
    const fx = uy * vz - uz * vy;
    const fy = uz * vx - ux * vz;
    const fz = ux * vy - uy * vx;
    const nx = N[a * 3] + N[b * 3] + N[c * 3];
    const ny = N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1];
    const nz = N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2];
    if (fx * fx + fy * fy + fz * fz < 1e-16) return;
    if (fx * nx + fy * ny + fz * nz < 0) this.idx.push(a, c, b);
    else this.idx.push(a, b, c);
  }

  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** Replace the provisional normals of the current piece by smooth ones from its faces. */
  smooth() {
    const P = this.pos;
    const N = this.nrm;
    const p0 = this._p0;
    const n = this.count - p0;
    const acc = new Float64Array(n * 3);
    for (let t = this._i0; t < this.idx.length; t += 3) {
      const a = this.idx[t];
      const b = this.idx[t + 1];
      const c = this.idx[t + 2];
      const ux = P[b * 3] - P[a * 3];
      const uy = P[b * 3 + 1] - P[a * 3 + 1];
      const uz = P[b * 3 + 2] - P[a * 3 + 2];
      const vx = P[c * 3] - P[a * 3];
      const vy = P[c * 3 + 1] - P[a * 3 + 1];
      const vz = P[c * 3 + 2] - P[a * 3 + 2];
      const fx = uy * vz - uz * vy;
      const fy = uz * vx - ux * vz;
      const fz = ux * vy - uy * vx;
      for (const v of [a, b, c]) {
        if (v < p0) continue;
        acc[(v - p0) * 3] += fx;
        acc[(v - p0) * 3 + 1] += fy;
        acc[(v - p0) * 3 + 2] += fz;
      }
    }
    for (let i = 0; i < n; i++) {
      const x = acc[i * 3];
      const y = acc[i * 3 + 1];
      const z = acc[i * 3 + 2];
      const l = Math.hypot(x, y, z);
      if (l < 1e-12) continue;
      N[(p0 + i) * 3] = x / l;
      N[(p0 + i) * 3 + 1] = y / l;
      N[(p0 + i) * 3 + 2] = z / l;
    }
  }

  /**
   * A tube along y through elliptical rings, optionally capped. Each ring:
   * `{ y, rx, rz, cx?, cz?, f?: [drx, drz, dcz], h?: [drx, drz, dcz], r?: region, ao? }`.
   * @param {Object} o
   * @param {number} o.bone @param {number} o.region @param {number} [o.mask]
   * @param {Object[]} o.rings @param {number} o.segs
   * @param {boolean} [o.capTop] @param {boolean} [o.capBottom]
   * @param {number} [o.a0] start angle (radians) of the first ring vertex
   * @param {number} [o.arc] 2*PI for a closed tube; less for an open shell (no caps then)
   * @param {number} [o.flatBack] 0..1 flattens the back (z > 0) side
   */
  loft(o) {
    this.begin();
    const segs = o.segs;
    const arc = o.arc || Math.PI * 2;
    const closed = arc >= Math.PI * 2 - 1e-6;
    const cols = closed ? segs : segs + 1;
    const a0 = o.a0 || 0;
    const rings = o.rings;
    const base = this.count;
    const ringPos = (r, ang, which) => {
      let rx = r.rx;
      let rz = r.rz;
      let cz = r.cz || 0;
      const cx = r.cx || 0;
      const d = which === 1 ? r.f : which === 2 ? r.h : null;
      if (d) {
        rx += d[0] || 0;
        rz += d[1] || 0;
        cz += d[2] || 0;
      }
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      // positive z (the back) of a ring may be flattened; the front keeps its curve
      const bz = s > 0 && r.flat ? 1 - r.flat * 0.35 : 1;
      return [cx + rx * c, r.y, cz + rz * s * bz];
    };
    for (let k = 0; k < rings.length; k++) {
      const r = rings[k];
      for (let j = 0; j < cols; j++) {
        const ang = a0 + (arc * j) / segs;
        const p = ringPos(r, ang, 0);
        const pf = ringPos(r, ang, 1);
        const ph = ringPos(r, ang, 2);
        const n = [Math.cos(ang) / Math.max(r.rx, 1e-3), 0, Math.sin(ang) / Math.max(r.rz, 1e-3)];
        const mask = r.mask !== undefined ? r.mask : o.mask || 0;
        this.vert(
          p,
          n,
          [o.bone, r.r !== undefined ? r.r : o.region, mask, r.ao !== undefined ? r.ao : 1],
          r.f ? [pf[0] - p[0], pf[1] - p[1], pf[2] - p[2]] : null,
          r.h ? [ph[0] - p[0], ph[1] - p[1], ph[2] - p[2]] : null,
        );
      }
    }
    for (let k = 0; k < rings.length - 1; k++) {
      for (let j = 0; j < segs; j++) {
        const j1 = closed ? (j + 1) % segs : j + 1;
        const a = base + k * cols + j;
        const b = base + k * cols + j1;
        const c = base + (k + 1) * cols + j1;
        const d = base + (k + 1) * cols + j;
        this.quad(a, b, c, d);
      }
    }
    // provisional normals of the side are radial; caps get +-y
    const capRing = (k, up) => {
      const r = rings[k];
      const dir = up ? 1 : -1;
      const mask = r.mask !== undefined ? r.mask : o.mask || 0;
      const region = o.capRegion !== undefined && up ? o.capRegion : r.r !== undefined ? r.r : o.region;
      const cy = r.y + dir * (o.capBulge || 0) * Math.min(r.rx, r.rz);
      const c = this.vert(
        [r.cx || 0, cy, r.cz || 0],
        [0, dir, 0],
        [o.bone, region, mask, r.ao !== undefined ? r.ao : 1],
        r.f ? [0, 0, r.f[2] || 0] : null,
        r.h ? [0, 0, r.h[2] || 0] : null,
      );
      // the provisional normals of the rim point outwards; for the winding test of the cap use the cap normal
      for (let j = 0; j < segs; j++) {
        const a = base + k * cols + j;
        const b = base + k * cols + ((j + 1) % segs);
        this._capTri(c, a, b, dir);
      }
    };
    if (closed && o.capTop) capRing(rings.length - 1, true);
    if (closed && o.capBottom) capRing(0, false);
    if (o.smooth !== false) this.smooth();
  }

  /** A cap triangle wound to face +-y. */
  _capTri(c, a, b, dir) {
    const P = this.pos;
    const ux = P[a * 3] - P[c * 3];
    const uz = P[a * 3 + 2] - P[c * 3 + 2];
    const vx = P[b * 3] - P[c * 3];
    const vz = P[b * 3 + 2] - P[c * 3 + 2];
    const fy = uz * vx - ux * vz;
    if (Math.abs(fy) < 1e-14) return;
    if (fy * dir < 0) this.idx.push(c, b, a);
    else this.idx.push(c, a, b);
  }

  /**
   * An ellipsoid (UV sphere) with an optional per-vertex deformation and a filter on which latitude/longitude
   * cells to keep (for hair caps and hoods).
   * @param {Object} o
   * @param {number[]} o.c centre @param {number[]} o.r radii
   * @param {number} o.su segments around @param {number} o.sv segments from top to bottom
   * @param {(p: number[], n: number[], u: number, v: number) => void} [o.deform] u around 0..1 (0 = right,
   *   0.25 = back, 0.75 = front), v from the top 0..1
   * @param {(u: number, v: number) => boolean} [o.keep] keep the cell whose centre is at (u, v)
   * @param {(u: number, v: number) => number} [o.regionAt] region per vertex
   * @param {(u: number, v: number) => number} [o.aoAt]
   */
  ellipsoid(o) {
    this.begin();
    const { c, r, su, sv } = o;
    const base = this.count;
    const grid = [];
    for (let i = 0; i <= sv; i++) {
      const v = i / sv;
      const th = v * Math.PI;
      const row = [];
      for (let j = 0; j <= su; j++) {
        const u = j / su;
        const ph = u * Math.PI * 2;
        const n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
        const p = [c[0] + r[0] * n[0], c[1] + r[1] * n[1], c[2] + r[2] * n[2]];
        if (o.deform) o.deform(p, n, u, v);
        row.push({ p, n, u, v });
      }
      grid.push(row);
    }
    const used = new Map();
    const vid = (i, j) => {
      const key = i * (su + 1) + j;
      let id = used.get(key);
      if (id !== undefined) return id;
      const g = grid[i][j];
      const region = o.regionAt ? o.regionAt(g.u, g.v) : o.region;
      const ao = o.aoAt ? o.aoAt(g.u, g.v) : 1;
      // seam: the last column repeats the first one; reuse it so that normals are smooth across it
      if (j === su) {
        id = vid(i, 0);
        used.set(key, id);
        return id;
      }
      if (i === 0 || i === sv) {
        // poles: one vertex
        const pk = i === 0 ? -1 : -2;
        const pid = used.get(pk);
        if (pid !== undefined) {
          used.set(key, pid);
          return pid;
        }
        id = this.vert(g.p, g.n, [o.bone, region, o.mask || 0, ao], o.mf ? o.mf(g.p, g.u, g.v) : null, o.mh ? o.mh(g.p, g.u, g.v) : null);
        used.set(pk, id);
        used.set(key, id);
        return id;
      }
      id = this.vert(g.p, g.n, [o.bone, region, o.mask || 0, ao], o.mf ? o.mf(g.p, g.u, g.v) : null, o.mh ? o.mh(g.p, g.u, g.v) : null);
      used.set(key, id);
      return id;
    };
    for (let i = 0; i < sv; i++) {
      for (let j = 0; j < su; j++) {
        const uc = (j + 0.5) / su;
        const vc = (i + 0.5) / sv;
        if (o.keep && !o.keep(uc, vc)) continue;
        const a = vid(i, j);
        const b = vid(i, j + 1);
        const cc = vid(i + 1, j + 1);
        const d = vid(i + 1, j);
        if (i === 0) this.tri(a, cc, d);
        else if (i === sv - 1) this.tri(a, b, cc);
        else this.quad(a, b, cc, d);
      }
    }
    void base;
    if (o.smooth !== false) this.smooth();
  }

  /**
   * A box with flat faces, optionally tapered: `size` at the bottom face, `top` (x, z scale) at the top.
   * @param {Object} o @param {number[]} o.c centre @param {number[]} o.s full size
   * @param {number[]} [o.top] x and z scale of the top face (default 1, 1)
   * @param {number[][]} [o.axes] rotate: rows are the box's x, y, z axes in the bone frame
   */
  box(o) {
    this.begin();
    const [sx, sy, sz] = o.s;
    const hx = sx / 2;
    const hy = sy / 2;
    const hz = sz / 2;
    const tx = o.top ? o.top[0] : 1;
    const tz = o.top ? o.top[1] : 1;
    const ax = o.axes || [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    const P = (x, y, z) => {
      const kx = y > 0 ? tx : 1;
      const kz = y > 0 ? tz : 1;
      x *= kx;
      z *= kz;
      return [
        o.c[0] + ax[0][0] * x + ax[1][0] * y + ax[2][0] * z,
        o.c[1] + ax[0][1] * x + ax[1][1] * y + ax[2][1] * z,
        o.c[2] + ax[0][2] * x + ax[1][2] * y + ax[2][2] * z,
      ];
    };
    const D = (x, y, z) => [ax[0][0] * x + ax[1][0] * y + ax[2][0] * z, ax[0][1] * x + ax[1][1] * y + ax[2][1] * z, ax[0][2] * x + ax[1][2] * y + ax[2][2] * z];
    const faces = [
      [[1, 0, 0], [hx, -hy, -hz], [hx, -hy, hz], [hx, hy, hz], [hx, hy, -hz]],
      [[-1, 0, 0], [-hx, -hy, -hz], [-hx, hy, -hz], [-hx, hy, hz], [-hx, -hy, hz]],
      [[0, 1, 0], [-hx, hy, -hz], [hx, hy, -hz], [hx, hy, hz], [-hx, hy, hz]],
      [[0, -1, 0], [-hx, -hy, -hz], [-hx, -hy, hz], [hx, -hy, hz], [hx, -hy, -hz]],
      [[0, 0, 1], [-hx, -hy, hz], [-hx, hy, hz], [hx, hy, hz], [hx, -hy, hz]],
      [[0, 0, -1], [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz]],
    ];
    const skip = o.skip || [];
    faces.forEach((f, fi) => {
      if (skip.includes(fi)) return;
      const n = D(f[0][0], f[0][1], f[0][2]);
      const region = o.faceRegion ? o.faceRegion(fi) : o.region;
      const ids = f.slice(1).map((q) => this.vert(P(q[0], q[1], q[2]), n, [o.bone, region, o.mask || 0, o.ao !== undefined ? o.ao : 1]));
      this.quad(ids[0], ids[1], ids[2], ids[3]);
    });
    // flat normals: tapered sides are close enough to their provisional normals
    if (o.top) this.smooth();
  }

  /** A flat quad facing `n` (two triangles), for eyes, brows, mouths, flags. */
  plate(bone, region, mask, c, ux, uy, n, ao = 1) {
    this.begin();
    const v = (a, b) => this.vert([c[0] + ux[0] * a + uy[0] * b, c[1] + ux[1] * a + uy[1] * b, c[2] + ux[2] * a + uy[2] * b], n, [bone, region, mask, ao]);
    const ids = [v(-1, -1), v(1, -1), v(1, 1), v(-1, 1)];
    this.quad(ids[0], ids[1], ids[2], ids[3]);
  }

  /** Arrays ready for a BufferGeometry. */
  finish() {
    const n = this.count;
    return {
      position: new Float32Array(this.pos),
      normal: new Float32Array(this.nrm),
      info: new Float32Array(this.info),
      morph: new Float32Array(this.mf),
      heavy: new Float32Array(this.mh),
      index: n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx),
      vertices: n,
      triangles: this.idx.length / 3,
    };
  }
}

/* ------------------------------------------------------------------------------------------- the figure */

const S = SKEL;
const TAU = Math.PI * 2;

/** Segment counts per level. */
const SEGS = [
  { torso: 14, pelvis: 14, limb: 9, arm: 8, head: [14, 10], hair: [14, 10], foot: 8, skirt: 14, hand: 6 },
  { torso: 8, pelvis: 8, limb: 6, arm: 5, head: [8, 6], hair: [8, 6], foot: 5, skirt: 8, hand: 4 },
  { torso: 4, pelvis: 4, limb: 3, arm: 3, head: [4, 3], hair: [4, 3], foot: 4, skirt: 5, hand: 3 },
];

function torso(b, lod) {
  const s = SEGS[lod].torso;
  // rings from the waist (y = 0, relative to the waist pivot) to the base of the neck
  // f: female deltas [rx, rz, cz], h: heavy deltas
  const rings =
    lod === 1
      ? [
          { y: -0.03, rx: 0.152, rz: 0.104, f: [-0.022, -0.004, 0], h: [0.045, 0.05, -0.035], r: 2, ao: 0.9 },
          { y: 0.12, rx: 0.162, rz: 0.112, cz: -0.006, f: [-0.024, 0.004, -0.006], h: [0.05, 0.055, -0.04], r: 2 },
          { y: 0.27, rx: 0.18, rz: 0.12, cz: -0.008, f: [-0.022, 0.02, -0.018], h: [0.033, 0.026, -0.008], r: 2 },
          { y: 0.36, rx: 0.2, rz: 0.1, cz: 0.004, f: [-0.028, -0.006, 0], h: [0.025, 0.012, 0], r: 2 },
          { y: 0.412, rx: 0.07, rz: 0.06, cz: 0.012, f: [-0.008, -0.004, 0], h: [0.01, 0.008, 0], r: 3 },
        ]
      : lod === 0
      ? [
          { y: -0.03, rx: 0.152, rz: 0.104, cz: 0.0, f: [-0.022, -0.004, 0], h: [0.045, 0.05, -0.035], r: 2, ao: 0.9 },
          { y: 0.07, rx: 0.157, rz: 0.108, cz: -0.004, f: [-0.026, -0.004, 0], h: [0.05, 0.06, -0.045], r: 2 },
          { y: 0.17, rx: 0.166, rz: 0.115, cz: -0.008, f: [-0.02, 0.012, -0.012], h: [0.045, 0.045, -0.03], r: 2 },
          { y: 0.25, rx: 0.176, rz: 0.12, cz: -0.01, f: [-0.02, 0.022, -0.02], h: [0.035, 0.03, -0.012], r: 2 },
          { y: 0.315, rx: 0.188, rz: 0.115, cz: -0.004, f: [-0.024, 0.004, -0.008], h: [0.03, 0.02, 0], r: 2 },
          { y: 0.36, rx: 0.2, rz: 0.1, cz: 0.004, f: [-0.028, -0.006, 0], h: [0.025, 0.012, 0], r: 2 },
          { y: 0.39, rx: 0.15, rz: 0.08, cz: 0.012, f: [-0.02, -0.006, 0], h: [0.02, 0.01, 0], r: 2 },
          { y: 0.412, rx: 0.068, rz: 0.06, cz: 0.012, f: [-0.008, -0.004, 0], h: [0.01, 0.008, 0], r: 3 },
        ]
      : [
          { y: -0.03, rx: 0.152, rz: 0.104, f: [-0.022, 0, 0], h: [0.045, 0.05, -0.03], r: 2 },
          { y: 0.2, rx: 0.17, rz: 0.12, cz: -0.01, f: [-0.02, 0.02, -0.015], h: [0.04, 0.04, -0.02], r: 2 },
          { y: 0.36, rx: 0.2, rz: 0.1, f: [-0.028, 0, 0], h: [0.025, 0.012, 0], r: 2 },
          { y: 0.41, rx: 0.07, rz: 0.06, cz: 0.01, r: 2 },
        ];
  b.loft({ bone: BONE.TORSO, region: REGION.TOP, rings, segs: s, a0: Math.PI / 2, capTop: true, capBottom: false });
  if (lod === 0) {
    // the open front of a jacket: a strip of the inner layer down the chest
    b.loft({
      bone: BONE.TORSO,
      region: REGION.INNER,
      segs: 2,
      arc: 0.5,
      a0: -Math.PI / 2 - 0.25,
      rings: [
        { y: 0.0, rx: 0.155, rz: 0.11, cz: -0.0045, f: [-0.026, -0.004, 0], h: [0.05, 0.06, -0.045], ao: 0.9 },
        { y: 0.17, rx: 0.167, rz: 0.1165, cz: -0.0085, f: [-0.02, 0.012, -0.012], h: [0.045, 0.045, -0.03] },
        { y: 0.3, rx: 0.184, rz: 0.1185, cz: -0.007, f: [-0.023, 0.01, -0.012], h: [0.03, 0.022, 0] },
        { y: 0.395, rx: 0.12, rz: 0.083, cz: 0.006, f: [-0.016, -0.004, 0], h: [0.016, 0.01, 0] },
      ],
    });
  }
  // shoulders: balls at the joints so that the arm meets the torso
  if (lod < 2) {
    for (const side of [-1, 1]) {
      b.ellipsoid({
        bone: BONE.TORSO,
        region: REGION.UARM,
        c: [side * (S.shoulderHalf - 0.005), S.shoulderY - 0.005, 0.004],
        r: [0.062, 0.058, 0.06],
        su: lod === 0 ? 8 : 4,
        sv: lod === 0 ? 6 : 3,
        mf: (p) => [-side * 0.024, 0, 0],
        mh: (p) => [side * 0.025, 0, 0],
      });
    }
  }
}

function pelvis(b, lod) {
  const s = SEGS[lod].pelvis;
  const rings =
    lod === 1
      ? [
          { y: -0.125, rx: 0.09, rz: 0.07, r: 7, ao: 0.6 },
          { y: -0.03, rx: 0.17, rz: 0.11, cz: 0.012, f: [0.022, 0.006, 0.006], h: [0.04, 0.04, -0.01], r: 6 },
          { y: 0.06, rx: 0.164, rz: 0.106, cz: 0.006, f: [0.016, 0.0, 0.0], h: [0.045, 0.05, -0.03], r: 6 },
          { y: S.waist - 0.03, rx: 0.152, rz: 0.104, f: [-0.022, 0, 0], h: [0.045, 0.05, -0.035], r: 6 },
        ]
      : lod === 0
      ? [
          { y: -0.135, rx: 0.06, rz: 0.06, cz: 0.0, r: 7, ao: 0.6 },
          { y: -0.09, rx: 0.15, rz: 0.1, cz: 0.008, f: [0.012, 0.002, 0.004], h: [0.03, 0.03, 0], r: 7, ao: 0.8 },
          { y: -0.02, rx: 0.172, rz: 0.11, cz: 0.012, f: [0.024, 0.006, 0.006], h: [0.04, 0.04, -0.01], r: 6 },
          { y: 0.06, rx: 0.164, rz: 0.106, cz: 0.006, f: [0.016, 0.0, 0.0], h: [0.045, 0.05, -0.03], r: 6 },
          { y: S.waist - 0.03, rx: 0.152, rz: 0.104, cz: 0.0, f: [-0.022, 0, 0], h: [0.045, 0.05, -0.035], r: 6 },
        ]
      : [
          { y: -0.12, rx: 0.12, rz: 0.08, r: 7 },
          { y: 0.0, rx: 0.17, rz: 0.11, f: [0.02, 0.006, 0], h: [0.04, 0.04, 0], r: 6 },
          { y: S.waist - 0.03, rx: 0.152, rz: 0.104, f: [-0.022, 0, 0], h: [0.045, 0.05, -0.03], r: 6 },
        ];
  b.loft({ bone: BONE.PELVIS, region: REGION.HIPS, rings, segs: s, a0: Math.PI / 2, capBottom: true });
}

/** Thigh, shin and foot of one leg. */
function leg(b, lod, side) {
  const s = SEGS[lod].limb;
  const ox = side * 0.006;
  const thigh = side < 0 ? BONE.THIGH_L : BONE.THIGH_R;
  const shin = side < 0 ? BONE.SHIN_L : BONE.SHIN_R;
  const foot = side < 0 ? BONE.FOOT_L : BONE.FOOT_R;
  const L = S.thigh;
  b.loft({
    bone: thigh,
    region: REGION.THIGH,
    segs: s,
    a0: Math.PI / 2,
    rings:
      lod < 2
        ? [
            { y: 0.05, rx: 0.08, rz: 0.088, cx: ox, cz: 0.006, f: [0.008, 0.006, 0.004], h: [0.02, 0.02, 0], ao: 0.85 },
            { y: -L * 0.3, rx: 0.077, rz: 0.083, cx: ox, cz: -0.004, f: [0.006, 0.004, 0], h: [0.018, 0.018, 0] },
            { y: -L * 0.68, rx: 0.062, rz: 0.068, cx: ox * 0.5, cz: -0.006, f: [0.002, 0.002, 0], h: [0.012, 0.012, 0] },
            { y: -L * 1.02, rx: 0.052, rz: 0.056, cz: -0.004, h: [0.006, 0.006, 0] },
          ]
        : [
            { y: 0.04, rx: 0.078, rz: 0.085, cx: ox, f: [0.008, 0.006, 0], h: [0.02, 0.02, 0] },
            { y: -L * 1.02, rx: 0.052, rz: 0.056, h: [0.006, 0.006, 0] },
          ],
  });
  const Ls = S.shin;
  b.loft({
    bone: shin,
    region: REGION.SHIN,
    segs: s,
    a0: Math.PI / 2,
    rings:
      lod === 0
        ? [
            { y: 0.02, rx: 0.052, rz: 0.055, cz: -0.004, h: [0.006, 0.006, 0] },
            { y: -Ls * 0.28, rx: 0.054, rz: 0.06, cz: 0.012, f: [-0.002, -0.002, 0], h: [0.008, 0.008, 0] },
            { y: -Ls * 0.7, rx: 0.04, rz: 0.042, cz: 0.004 },
            { y: -Ls - 0.01, rx: 0.036, rz: 0.038, cz: 0.0 },
          ]
        : lod === 1
        ? [
            { y: 0.02, rx: 0.052, rz: 0.055 },
            { y: -Ls * 0.3, rx: 0.053, rz: 0.058, cz: 0.01 },
            { y: -Ls - 0.01, rx: 0.036, rz: 0.038 },
          ]
        : [
            { y: 0.02, rx: 0.052, rz: 0.056, cz: 0.004 },
            { y: -Ls - 0.01, rx: 0.036, rz: 0.038 },
          ],
  });
  // the shoe: a loft along z from the heel to the toe, sole at y = -ankle
  const fs = SEGS[lod].foot;
  const sole = -S.ankle;
  if (lod === 2) {
    b.box({ bone: foot, region: REGION.SHOES, c: [0, sole + 0.04, -0.07], s: [0.09, 0.08, 0.26], top: [0.9, 0.7], skip: [2] });
    return;
  }
  const sections =
    lod === 0
      ? [
          // [z, half width, bottom, top]
          [0.06, 0.036, sole + 0.004, 0.01],
          [0.04, 0.043, sole, 0.03],
          [-0.02, 0.046, sole, 0.03],
          [-0.09, 0.05, sole, -0.008],
          [-0.15, 0.049, sole, -0.03],
          [-0.19, 0.04, sole + 0.002, -0.042],
          [-0.205, 0.022, sole + 0.006, -0.05],
        ]
      : [
          [0.06, 0.04, sole, 0.02],
          [-0.08, 0.05, sole, -0.005],
          [-0.2, 0.03, sole + 0.004, -0.045],
        ];
  b.begin();
  const base = b.count;
  const cols = fs;
  for (const [z, hw, y0, y1] of sections) {
    const cy = (y0 + y1) / 2;
    const hy = (y1 - y0) / 2;
    for (let j = 0; j < cols; j++) {
      const a = (TAU * j) / cols + Math.PI / cols;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      // a rounded rectangle: superellipse
      const e = 0.6;
      const x = Math.sign(c) * Math.abs(c) ** e * hw;
      const y = cy + Math.sign(sn) * Math.abs(sn) ** e * hy;
      const region = sn < -0.6 ? REGION.SOLE : REGION.SHOES;
      b.vert([x, y, z], [c, sn, 0], [foot, region, 0, 1]);
    }
  }
  for (let k = 0; k < sections.length - 1; k++) {
    for (let j = 0; j < cols; j++) {
      const j1 = (j + 1) % cols;
      b.quad(base + k * cols + j, base + k * cols + j1, base + (k + 1) * cols + j1, base + (k + 1) * cols + j);
    }
  }
  // close heel and toe
  for (const [k, dir] of [
    [0, 1],
    [sections.length - 1, -1],
  ]) {
    const [z, , y0, y1] = sections[k];
    const c = b.vert([0, (y0 + y1) / 2, z + dir * 0.006], [0, 0, dir], [foot, REGION.SHOES, 0, 1]);
    for (let j = 0; j < cols; j++) {
      const a = base + k * cols + j;
      const bb = base + k * cols + ((j + 1) % cols);
      // wind to face +-z
      const P = b.pos;
      const ux = P[a * 3] - P[c * 3];
      const uy = P[a * 3 + 1] - P[c * 3 + 1];
      const vx = P[bb * 3] - P[c * 3];
      const vy = P[bb * 3 + 1] - P[c * 3 + 1];
      const fz = ux * vy - uy * vx;
      if (fz * dir >= 0) b.idx.push(c, a, bb);
      else b.idx.push(c, bb, a);
    }
  }
  b.smooth();
}

/** Upper arm, forearm and hand of one side. */
function arm(b, lod, side) {
  const s = SEGS[lod].arm;
  const ua = side < 0 ? BONE.UARM_L : BONE.UARM_R;
  const fa = side < 0 ? BONE.FARM_L : BONE.FARM_R;
  const hd = side < 0 ? BONE.HAND_L : BONE.HAND_R;
  b.loft({
    bone: ua,
    region: REGION.UARM,
    segs: s,
    rings:
      lod < 2
        ? [
            { y: 0.02, rx: 0.052, rz: 0.054, f: [-0.008, -0.006, 0], h: [0.014, 0.012, 0] },
            { y: -S.uarm * 0.45, rx: 0.046, rz: 0.05, f: [-0.008, -0.006, 0], h: [0.014, 0.012, 0] },
            { y: -S.uarm - 0.01, rx: 0.038, rz: 0.04, f: [-0.005, -0.004, 0], h: [0.008, 0.008, 0] },
          ]
        : [
            { y: 0.02, rx: 0.05, rz: 0.052, f: [-0.008, -0.006, 0], h: [0.014, 0.012, 0] },
            { y: -S.uarm - 0.01, rx: 0.038, rz: 0.04, h: [0.008, 0.008, 0] },
          ],
  });
  b.loft({
    bone: fa,
    region: REGION.FARM,
    segs: s,
    capBottom: lod > 0,
    rings:
      lod < 2
        ? [
            { y: 0.02, rx: 0.039, rz: 0.041, f: [-0.004, -0.004, 0], h: [0.008, 0.008, 0] },
            { y: -S.farm * 0.3, rx: 0.04, rz: 0.044, f: [-0.005, -0.004, 0], h: [0.008, 0.008, 0] },
            { y: -S.farm, rx: 0.027, rz: 0.033, f: [-0.003, -0.003, 0] },
          ]
        : [
            { y: 0.02, rx: 0.039, rz: 0.041 },
            { y: -S.farm, rx: 0.028, rz: 0.033 },
          ],
  });
  if (lod === 0) {
    // a mitten hand with a thumb; the palm faces the body (thin along x), the thumb points forward
    b.loft({
      bone: hd,
      region: REGION.HANDS,
      segs: SEGS[lod].hand,
      a0: 0,
      capTop: false,
      capBottom: true,
      capBulge: 0.6,
      rings: [
        { y: 0.01, rx: 0.022, rz: 0.03 },
        { y: -0.06, rx: 0.022, rz: 0.043 },
        { y: -0.12, rx: 0.016, rz: 0.04 },
        { y: -0.165, rx: 0.011, rz: 0.028 },
      ],
    });
    b.box({ bone: hd, region: REGION.HANDS, c: [side * -0.004, -0.06, -0.045], s: [0.02, 0.07, 0.022], axes: [[1, 0, 0], [0, 0.94, -0.34], [0, 0.34, 0.94]] });
  } else if (lod === 1) {
    b.box({ bone: hd, region: REGION.HANDS, c: [0, -0.07, -0.004], s: [0.038, 0.15, 0.085], top: [1.1, 0.9] });
  }
}

/** The head: neck, skull, face, ears; hair, hats and hoods as masked pieces. */
function head(b, lod) {
  const [su, sv] = SEGS[lod].head;
  const C = [0, 0.18, -0.008];
  const R = [0.077, 0.113, 0.094];
  // neck
  if (lod < 2) b.loft({
    bone: BONE.HEAD,
    region: REGION.SKIN,
    segs: lod === 0 ? 8 : 5,
    rings: [
      { y: -0.02, rx: 0.058, rz: 0.056, cz: 0.012, f: [-0.008, -0.006, 0], h: [0.012, 0.012, 0], ao: 0.75 },
      { y: 0.08, rx: 0.05, rz: 0.05, cz: 0.006, f: [-0.008, -0.006, 0], h: [0.01, 0.01, 0], ao: 0.85 },
      { y: 0.12, rx: 0.048, rz: 0.048, cz: 0.004 },
    ],
  });
  // the skull and face: a deformed ellipsoid. u: 0 right, 0.25 back, 0.5 left, 0.75 front; v from the top
  const deform = (p, n, u, v) => {
    const dy = p[1] - C[1];
    const front = Math.max(0, -Math.sin(u * TAU)); // 1 facing forward
    const back = Math.max(0, Math.sin(u * TAU));
    // the jaw narrows and the chin comes forward
    if (dy < -0.02) {
      const t = Math.min(1, (-0.02 - dy) / 0.09);
      p[0] = C[0] + (p[0] - C[0]) * (1 - 0.28 * t);
      p[2] = C[2] + (p[2] - C[2]) * (1 - 0.22 * t * back) - 0.012 * t * front;
    }
    // the back of the skull is fuller, the face flatter
    if (dy > -0.03) p[2] += 0.012 * back * (1 - Math.abs(dy) / 0.12);
    p[2] += 0.01 * front * front * (dy > -0.02 && dy < 0.05 ? 1 : 0.4);
    // cheekbones
    if (Math.abs(dy) < 0.03) p[0] += Math.sign(p[0] - C[0]) * 0.004 * front;
  };
  b.ellipsoid({
    bone: BONE.HEAD,
    region: REGION.SKIN,
    c: C,
    r: R,
    su,
    sv,
    deform,
    aoAt: (u, v) => (v > 0.8 ? 0.85 : 1),
  });
  if (lod < 2) {
    // nose: a small wedge
    b.begin();
    const tip = b.vert([0, C[1] - 0.008, C[2] - R[2] - 0.026], [0, -0.2, -1], [BONE.HEAD, REGION.SKIN, 0, 1]);
    const top = b.vert([0, C[1] + 0.03, C[2] - R[2] - 0.006], [0, 0.4, -1], [BONE.HEAD, REGION.SKIN, 0, 1]);
    const l = b.vert([-0.017, C[1] - 0.024, C[2] - R[2] - 0.006], [-1, -0.3, -0.5], [BONE.HEAD, REGION.SKIN, 0, 0.9]);
    const r = b.vert([0.017, C[1] - 0.024, C[2] - R[2] - 0.006], [1, -0.3, -0.5], [BONE.HEAD, REGION.SKIN, 0, 0.9]);
    const bot = b.vert([0, C[1] - 0.028, C[2] - R[2] - 0.004], [0, -1, -0.3], [BONE.HEAD, REGION.SKIN, 0, 0.8]);
    b.tri(tip, top, l);
    b.tri(tip, r, top);
    b.tri(tip, l, bot);
    b.tri(tip, bot, r);
  }
  if (lod === 0) {
    // ears
    for (const side of [-1, 1]) {
      b.ellipsoid({ bone: BONE.HEAD, region: REGION.SKIN, c: [side * (R[0] - 0.002), C[1] - 0.004, C[2] + 0.012], r: [0.012, 0.028, 0.018], su: 6, sv: 4, aoAt: () => 0.85 });
    }
    // eyes, brows and the mouth: small plates in front of the face
    const zf = C[2] - R[2] - 0.0005;
    for (const side of [-1, 1]) {
      const x = side * 0.03;
      const zz = zf + 0.012;
      b.plate(BONE.HEAD, REGION.EYE, 0, [x, C[1] + 0.012, zz], [0.0105, 0, side * -0.003], [0, 0.0055, 0], [0, 0, -1]);
      b.plate(BONE.HEAD, REGION.BROW, 0, [x, C[1] + 0.031, zz - 0.003], [0.014, 0.001 * side, side * -0.004], [0, 0.0032, 0], [0, 0.3, -1]);
    }
    b.plate(BONE.HEAD, REGION.LIP, 0, [0, C[1] - 0.052, zf + 0.009], [0.017, 0, 0], [0, 0.0045, 0.001], [0, -0.1, -1]);
    // glasses: two dark lenses on a bridge, the hinges reaching back into the head (no bar across the face)
    for (const side of [-1, 1]) {
      b.box({ bone: BONE.HEAD, region: REGION.PHONE, mask: FEAT.GLASSES, c: [side * 0.03, C[1] + 0.013, zf + 0.008], s: [0.034, 0.021, 0.004] });
      b.box({ bone: BONE.HEAD, region: REGION.PHONE, mask: FEAT.GLASSES, c: [side * 0.056, C[1] + 0.018, zf + 0.026], s: [0.012, 0.005, 0.03] });
    }
    b.box({ bone: BONE.HEAD, region: REGION.PHONE, mask: FEAT.GLASSES, c: [0, C[1] + 0.018, zf + 0.004], s: [0.028, 0.005, 0.004] });
    // beard
    b.ellipsoid({
      bone: BONE.HEAD,
      region: REGION.HAIR,
      mask: FEAT.BEARD,
      c: C,
      r: [R[0] + 0.006, R[1] + 0.006, R[2] + 0.007],
      su,
      sv,
      deform,
      keep: (u, v) => v > 0.6 && v < 0.95 && Math.sin(u * TAU) < 0.2,
    });
  }
  // hair: the upper part of a slightly larger head, cut along a hairline
  const hairLine = (u, v) => {
    const front = -Math.sin(u * TAU); // 1 at the face
    // forehead line high in front, down to the nape behind, above the ears at the sides
    const limit = front > 0.3 ? 0.36 - 0.06 * front : front > -0.4 ? 0.52 : 0.68;
    return v < limit;
  };
  const [hu, hv] = SEGS[lod].hair;
  const grow = (dr) => [R[0] + dr, R[1] + dr * 0.6, R[2] + dr];
  b.ellipsoid({ bone: BONE.HEAD, region: REGION.HAIR, mask: FEAT.HAIR_SHORT | FEAT.HAIR_LONG | FEAT.HAIR_BUN, c: C, r: grow(0.011), su: hu, sv: hv, deform, keep: hairLine });
  // long hair: a shell behind the head down to the shoulders
  b.loft({
    bone: BONE.HEAD,
    region: REGION.HAIR,
    mask: FEAT.HAIR_LONG,
    segs: lod === 0 ? 8 : 4,
    arc: Math.PI * 1.15,
    a0: -0.08 * Math.PI,
    rings: [
      { y: C[1] + 0.03, rx: R[0] + 0.014, rz: R[2] + 0.012, cz: C[2] + 0.004 },
      { y: C[1] - 0.06, rx: R[0] + 0.012, rz: R[2] + 0.004, cz: C[2] + 0.012 },
      { y: C[1] - 0.16, rx: 0.085, rz: 0.075, cz: C[2] + 0.03 },
      { y: C[1] - 0.25, rx: 0.08, rz: 0.06, cz: C[2] + 0.05 },
    ].slice(0, lod === 2 ? 3 : 4),
  });
  if (lod === 0) {
    // bun
    b.ellipsoid({ bone: BONE.HEAD, region: REGION.HAIR, mask: FEAT.HAIR_BUN, c: [0, C[1] + 0.07, C[2] + 0.085], r: [0.034, 0.03, 0.032], su: lod === 0 ? 8 : 5, sv: lod === 0 ? 5 : 3 });
  }
  // knitted hat: covers the top down to the ears
  const hatLine = (u, v) => v < (-Math.sin(u * TAU) > 0.3 ? 0.4 : 0.5);
  b.ellipsoid({
    bone: BONE.HEAD,
    region: REGION.HAT,
    mask: FEAT.BEANIE,
    c: [C[0], C[1] + 0.012, C[2]],
    r: grow(0.02),
    su: hu,
    sv: hv,
    keep: hatLine,
    deform: (p, n, u, v) => {
      if (v < 0.25) p[1] += 0.018 * (1 - v / 0.25); // a little slouch on top
    },
    aoAt: (u, v) => (v > 0.36 ? 0.8 : 1),
  });
  // headscarf (elderly women): covers the head and the nape (a beanie further away, see render.js)
  if (lod === 0) b.ellipsoid({
    bone: BONE.HEAD,
    region: REGION.HAT,
    mask: FEAT.HEADSCARF,
    c: C,
    r: grow(0.016),
    su: hu,
    sv: hv,
    deform,
    keep: (u, v) => v < (-Math.sin(u * TAU) > 0.45 ? 0.33 : 0.8),
  });
  // baseball cap: a tight dome and a visor (a beanie further away)
  if (lod === 0) b.ellipsoid({
    bone: BONE.HEAD,
    region: REGION.HAT,
    mask: FEAT.CAP,
    c: [C[0], C[1] + 0.02, C[2]],
    r: grow(0.014),
    su: hu,
    sv: hv,
    keep: (u, v) => v < 0.36,
  });
  if (lod === 0) {
    b.box({ bone: BONE.HEAD, region: REGION.HAT, mask: FEAT.CAP, c: [0, C[1] + 0.06, C[2] - R[2] - 0.035], s: [0.15, 0.008, 0.08], top: [1, 1], axes: [[1, 0, 0], [0, 0.97, 0.24], [0, -0.24, 0.97]] });
  }
  // hood (up): a larger shell open at the face
  b.ellipsoid({
    bone: BONE.HEAD,
    region: REGION.TOP,
    mask: FEAT.HOOD,
    c: [C[0], C[1] - 0.004, C[2] + 0.012],
    r: [R[0] + 0.035, R[1] + 0.03, R[2] + 0.03],
    su: hu,
    sv: hv,
    keep: (u, v) => !(-Math.sin(u * TAU) > 0.55 && v > 0.22) && v < 0.86,
    aoAt: (u, v) => (-Math.sin(u * TAU) > 0.3 ? 0.7 : 1),
  });
  // tricorn of "Peter I": a flat crown with three upturned brims
  if (lod < 2) {
    b.loft({
      bone: BONE.HEAD,
      region: REGION.HAT,
      mask: FEAT.TRICORN | FEAT.WIG,
      segs: 3,
      a0: Math.PI / 2,
      capTop: true,
      rings: [
        { y: C[1] + 0.075, rx: 0.2, rz: 0.2, cz: C[2], mask: FEAT.TRICORN },
        { y: C[1] + 0.13, rx: 0.16, rz: 0.16, cz: C[2], mask: FEAT.TRICORN },
      ],
    });
  }
  if (lod < 2) {
    // scarf: a thick ring at the base of the neck
    b.loft({
      bone: BONE.HEAD,
      region: REGION.HAT,
      mask: FEAT.SCARF,
      segs: lod === 0 ? 10 : 5,
      capTop: lod === 0,
      capBottom: lod === 0,
      rings: [
        { y: -0.03, rx: 0.088, rz: 0.084, cz: 0.012 },
        { y: 0.02, rx: 0.08, rz: 0.078, cz: 0.008 },
        { y: 0.065, rx: 0.068, rz: 0.066, cz: 0.006 },
      ],
    });
    // the scarf's hanging end in front
    b.box({ bone: BONE.TORSO, region: REGION.HAT, mask: FEAT.SCARF, c: [-0.05, 0.3, -0.115], s: [0.06, 0.2, 0.014] });
  }
}

/** Skirts, dresses and coat tails: a cone from the hips to the knee (length set per instance). */
function skirt(b, lod) {
  const s = SEGS[lod].skirt;
  b.loft({
    bone: BONE.SKIRT,
    region: REGION.SKIRT,
    mask: FEAT.SKIRT,
    segs: s,
    a0: Math.PI / 2,
    capBottom: false,
    rings:
      lod < 2
        ? [
            { y: 0.08, rx: 0.17, rz: 0.112, cz: 0.006, f: [0.018, 0.002, 0], h: [0.045, 0.05, -0.03] },
            { y: -0.02, rx: 0.183, rz: 0.122, cz: 0.012, f: [0.024, 0.006, 0.004], h: [0.045, 0.045, -0.01] },
            { y: -0.2, rx: 0.195, rz: 0.14, cz: 0.01, f: [0.018, 0.006, 0], h: [0.04, 0.04, 0] },
            { y: -0.4, rx: 0.205, rz: 0.15, cz: 0.006, f: [0.012, 0.004, 0], h: [0.035, 0.035, 0] },
          ]
        : [
            { y: 0.06, rx: 0.17, rz: 0.11, f: [0.02, 0, 0], h: [0.045, 0.05, 0] },
            { y: -0.4, rx: 0.2, rz: 0.145, h: [0.035, 0.035, 0] },
          ],
  });
}

/** Bags, backpacks, phones, cups, flags. */
function accessories(b, lod) {
  if (lod === 2) {
    b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.BACKPACK | FEAT.CHILD_BAG, c: [0, 0.22, 0.17], s: [0.26, 0.32, 0.12] });
    b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.CUBE, c: [0, 0.27, 0.33], s: [0.42, 0.42, 0.4] });
    return;
  }
  // backpack, with a softer top
  b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.BACKPACK, c: [0, 0.21, 0.175], s: [0.27, 0.34, 0.13], top: [0.9, 0.8] });
  if (lod === 0) {
    b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.BACKPACK, c: [0, 0.12, 0.25], s: [0.2, 0.14, 0.04], ao: 0.85 });
    // straps over the shoulders
    for (const side of [-1, 1]) {
      b.box({ bone: BONE.TORSO, region: REGION.STRAP, mask: FEAT.BACKPACK, c: [side * 0.095, 0.3, -0.118], s: [0.035, 0.16, 0.012], axes: [[1, 0, 0], [0, 0.97, -0.24], [0, 0.24, 0.97]] });
      b.box({ bone: BONE.TORSO, region: REGION.STRAP, mask: FEAT.BACKPACK, c: [side * 0.1, 0.4, 0.0], s: [0.04, 0.012, 0.2] });
    }
  }
  // a child's school backpack, smaller and higher
  b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.CHILD_BAG, c: [0, 0.23, 0.165], s: [0.24, 0.26, 0.11] });
  // the courier's cube backpack
  b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.CUBE, c: [0, 0.27, 0.33], s: [0.44, 0.44, 0.42], faceRegion: (fi) => (fi === 2 ? REGION.BAG : REGION.BAG) });
  // shoulder bag on the left hip, strap across the chest from the right shoulder
  b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.SHOULDERBAG, c: [-0.2, -0.04, -0.01], s: [0.065, 0.2, 0.25], top: [0.9, 0.95] });
  if (lod === 0) {
    const strap = [
      [0.16, 0.38, 0.0],
      [0.12, 0.33, -0.106],
      [0.0, 0.2, -0.124],
      [-0.13, 0.07, -0.112],
      [-0.2, 0.06, -0.02],
    ];
    for (let i = 0; i < strap.length - 1; i++) {
      const p = strap[i];
      const q = strap[i + 1];
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const len = Math.hypot(d[0], d[1], d[2]);
      const ay = d.map((x) => x / len);
      // the strap lies on the body: its normal points away from the torso axis
      let nx = (p[0] + q[0]) / 2;
      let nz = (p[2] + q[2]) / 2;
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl;
      nz /= nl;
      // x axis of the box = normal x y
      const ax = [ay[1] * nz - ay[2] * 0, ay[2] * nx - ay[0] * nz, ay[0] * 0 - ay[1] * nx];
      const al = Math.hypot(ax[0], ax[1], ax[2]) || 1;
      b.box({
        bone: BONE.TORSO,
        region: REGION.STRAP,
        mask: FEAT.SHOULDERBAG,
        c: [(p[0] + q[0]) / 2 + nx * 0.004, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + nz * 0.004],
        s: [0.035, len + 0.01, 0.006],
        axes: [[ax[0] / al, ax[1] / al, ax[2] / al], ay, [nx, 0, nz]],
        skip: [0, 1, 2, 3, 5],
      });
    }
  }
  // a bag held in the left hand
  b.box({ bone: BONE.HAND_L, region: REGION.BAG, mask: FEAT.HANDBAG, c: [0, -0.2, 0.0], s: [0.1, 0.26, 0.32], top: [0.85, 0.95] });
  if (lod === 0) {
    b.box({ bone: BONE.HAND_L, region: REGION.STRAP, mask: FEAT.HANDBAG, c: [0, -0.06, 0], s: [0.015, 0.08, 0.12] });
    // phone in the right hand, screen towards the face
    b.box({ bone: BONE.HAND_R, region: REGION.PHONE, mask: FEAT.PHONE, c: [0.004, -0.1, -0.02], s: [0.008, 0.15, 0.072] });
    // paper cup in the left hand
    b.loft({
      bone: BONE.HAND_L,
      region: REGION.CUP,
      mask: FEAT.CUP,
      segs: 8,
      capTop: true,
      capBottom: true,
      capRegion: REGION.WOOD,
      rings: [
        { y: -0.13, rx: 0.026, rz: 0.026, cz: -0.04 },
        { y: -0.02, rx: 0.036, rz: 0.036, cz: -0.04 },
      ],
    });
  }
  // guide's flag on a stick in the right hand, past the fingers (-y), so up when the arm is raised
  b.box({ bone: BONE.HAND_R, region: REGION.WOOD, mask: FEAT.FLAG, c: [0, -0.24, -0.04], s: [0.014, 0.56, 0.014] });
  b.box({ bone: BONE.HAND_R, region: REGION.ACC, mask: FEAT.FLAG, c: [0.0, -0.42, -0.17], s: [0.006, 0.18, 0.25] });
  // broom: a long handle with a bundle of twigs
  if (lod === 0) {
    b.box({ bone: BONE.HAND_R, region: REGION.WOOD, mask: FEAT.BROOM, c: [0, -0.35, 0.02], s: [0.025, 1.3, 0.025] });
    b.box({ bone: BONE.HAND_R, region: REGION.ACC, mask: FEAT.BROOM, c: [0, -1.08, 0.02], s: [0.07, 0.4, 0.2], top: [0.3, 0.3] });
  }
}

/**
 * The farthest level: a tinted capsule (trouser colour below the hips, the coat above, a head with hair) on
 * the pelvis bone, so that it still bobs and sways with the gait; about 75 triangles.
 */
function capsule(b) {
  const g = -S.hip + 0.01; // the ground, below the pelvis pivot
  b.loft({
    bone: BONE.PELVIS,
    region: REGION.TOP,
    segs: 6,
    a0: Math.PI / 2,
    capTop: true,
    capBottom: true,
    rings: [
      { y: g, rx: 0.12, rz: 0.1, r: REGION.SHOES },
      { y: g + 0.1, rx: 0.12, rz: 0.1, r: REGION.SHIN },
      { y: -0.06, rx: 0.16, rz: 0.105, f: [0.02, 0.005, 0], h: [0.045, 0.045, 0], r: REGION.THIGH },
      { y: -0.06, rx: 0.16, rz: 0.105, f: [0.02, 0.005, 0], h: [0.045, 0.045, 0], r: REGION.TOP },
      { y: S.waist + 0.33, rx: 0.2, rz: 0.115, f: [-0.025, 0.01, 0], h: [0.035, 0.03, 0] },
      { y: S.waist + 0.41, rx: 0.1, rz: 0.075 },
    ],
  });
  b.ellipsoid({
    bone: BONE.HEAD,
    c: [0, 0.17, -0.008],
    r: [0.085, 0.12, 0.1],
    su: 4,
    sv: 3,
    regionAt: (u, v) => (v < 0.4 ? REGION.HAIR : REGION.SKIN),
  });
}

/**
 * Build the geometry of one level of detail.
 * @param {0|1|2|3} lod (3: the far capsule)
 * @returns {{position: Float32Array, normal: Float32Array, info: Float32Array, morph: Float32Array, heavy: Float32Array, index: Uint16Array|Uint32Array, vertices: number, triangles: number}}
 */
export function buildFigure(lod) {
  const b = new Builder();
  if (lod === 3) {
    capsule(b);
    return b.finish();
  }
  pelvis(b, lod);
  torso(b, lod);
  head(b, lod);
  for (const side of [-1, 1]) {
    leg(b, lod, side);
    arm(b, lod, side);
  }
  skirt(b, lod);
  accessories(b, lod);
  return b.finish();
}

/**
 * Triangles a figure with the given feature bits actually shows (masked pieces of other features are
 * collapsed): for budget estimates.
 * @param {ReturnType<typeof buildFigure>} fig @param {number} flags
 */
export function visibleTriangles(fig, flags) {
  let n = 0;
  const idx = fig.index;
  for (let t = 0; t < idx.length; t += 3) {
    const m = fig.info[idx[t] * 4 + 2];
    if (m === 0 || (m & flags) !== 0) n++;
  }
  return n;
}

/**
 * The umbrella (a separate instanced mesh): shaft along +y from the grip at the origin, a canopy of eight
 * gores of 1.0 m across at 0.75 above the grip.
 */
export function buildUmbrella() {
  const b = new Builder();
  const gores = 8;
  const R = 0.5;
  const top = 0.78;
  // canopy: a shallow cone with scalloped ribs
  b.begin();
  const apex = b.vert([0, top + 0.02, 0], [0, 1, 0], [0, 0, 0, 1]);
  const rim = [];
  const mid = [];
  for (let i = 0; i < gores; i++) {
    const a = (TAU * i) / gores;
    rim.push(b.vert([R * Math.cos(a), top - 0.24, R * Math.sin(a)], [Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6], [0, 0, 0, 1]));
    const am = (TAU * (i + 0.5)) / gores;
    mid.push(b.vert([R * 0.93 * Math.cos(am), top - 0.2, R * 0.93 * Math.sin(am)], [Math.cos(am) * 0.6, 0.8, Math.sin(am) * 0.6], [0, 0, 0, 1]));
  }
  for (let i = 0; i < gores; i++) {
    const j = (i + 1) % gores;
    b.tri(apex, rim[i], mid[i]);
    b.tri(apex, mid[i], rim[j]);
  }
  b.smooth();
  // underside (the same surface seen from below, darker)
  b.begin();
  const apex2 = b.vert([0, top + 0.015, 0], [0, -1, 0], [0, 1, 0, 0.55]);
  const rim2 = [];
  const mid2 = [];
  for (let i = 0; i < gores; i++) {
    const a = (TAU * i) / gores;
    rim2.push(b.vert([R * Math.cos(a), top - 0.245, R * Math.sin(a)], [-Math.cos(a) * 0.3, -1, -Math.sin(a) * 0.3], [0, 1, 0, 0.55]));
    const am = (TAU * (i + 0.5)) / gores;
    mid2.push(b.vert([R * 0.93 * Math.cos(am), top - 0.205, R * 0.93 * Math.sin(am)], [-Math.cos(am) * 0.3, -1, -Math.sin(am) * 0.3], [0, 1, 0, 0.55]));
  }
  for (let i = 0; i < gores; i++) {
    const j = (i + 1) % gores;
    b.tri(apex2, rim2[i], mid2[i]);
    b.tri(apex2, mid2[i], rim2[j]);
  }
  // shaft and handle
  b.box({ bone: 0, region: 2, c: [0, top / 2, 0], s: [0.016, top, 0.016] });
  b.box({ bone: 0, region: 2, c: [0, -0.05, 0.02], s: [0.022, 0.1, 0.05] });
  return b.finish();
}
