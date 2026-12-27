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
 * The people of the city are drawn close by near.js (levels 0 and 1, which borrows the hats and the things people
 * carry from here); this module's own levels 0 and 1 are the figures on the boats. Levels 2 (about 280 triangles: still
 * with moving legs, which is what makes a far crowd read as people) and 3 (a tinted capsule of about 75) are everybody's.
 * A sleeve or a leg of shorts ends on a seam: the lower part of the upper arm takes the forearm's colour (skin under a
 * T-shirt), the lower thigh the shin's.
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
  FARM: 5, // forearm: sleeve or skin (and the lower upper arm: a short sleeve ends above the elbow)
  HIPS: 6, // upper pelvis: jacket hem or trousers
  THIGH: 7, // trousers, shorts, tights, skin
  SHIN: 8, // (and the lower thigh: shorts end above the knee)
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
  GOLD: 24, // the badge of a service cap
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
  COLLAR: 4194304, // the turned-up collar of a jacket or a coat
  PONYTAIL: 8388608, // the last bit a float32 holds exactly
  // not a bit of its own: the peaked cap of police and naval cadets is CAP and TRICORN together (no figure wears
  // both); a piece masked PEAKED shows only with both bits, and with both neither the baseball cap nor the tricorn
  // shows (pieceShown, render.js)
  PEAKED: 16 | 131072,
  // likewise the hussar's shako is BEANIE and TRICORN together (without CAP); the costume of a courtier is TRICORN
  // and WIG: his own powdered hair and no hat, and no hoops under the skirts of his coat (render.js)
  SHAKO: 8 | 131072,
  COURT: 131072 | 2097152,
  // the hats of the coachmen (carriages/crew.js) and of winter: HEADSCARF together with another hat; then neither of
  // the two shows. The cape over the shoulders of a coat goes with the top hat (life.md 5.3)
  TOPHAT: 1048576 | 131072,
  FURHAT: 1048576 | 8,
  FLATCAP: 1048576 | 16,
});
/** The bits of `flags` that make one of the three hats above, or 0. */
export function specialHat(flags) {
  const f = flags & (FEAT.HEADSCARF | FEAT.TRICORN | FEAT.BEANIE | FEAT.CAP);
  return f === FEAT.TOPHAT || f === FEAT.FURHAT || f === FEAT.FLATCAP ? f : 0;
}

/**
 * Whether a piece with feature mask `mask` shows on a figure with feature bits `flags` (the vertex shader of
 * render.js does the same).
 * @param {number} mask @param {number} flags
 */
export function pieceShown(mask, flags) {
  if (mask === 0) return true;
  const special = specialHat(flags);
  if (mask === FEAT.TOPHAT || mask === FEAT.FURHAT || mask === FEAT.FLATCAP) return special === mask;
  if (special && (mask === FEAT.HEADSCARF || mask === FEAT.TRICORN || mask === FEAT.BEANIE || mask === FEAT.CAP)) return false;
  const peak = (flags & FEAT.PEAKED) === FEAT.PEAKED;
  const shako = !peak && (flags & FEAT.SHAKO) === FEAT.SHAKO;
  if (mask === FEAT.PEAKED) return peak;
  if (mask === FEAT.SHAKO) return shako;
  if (shako && (mask === FEAT.BEANIE || mask === FEAT.TRICORN)) return false;
  if (mask === FEAT.TRICORN && (flags & FEAT.WIG) !== 0) return false;
  if (peak && (mask === FEAT.CAP || (mask & FEAT.TRICORN) !== 0)) return false;
  return (mask & flags) !== 0;
}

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
  shoulderHalf: 0.175,
  head: 0.295, // base of the neck to the top of the head
  uarm: 0.3,
  farm: 0.255,
  hand: 0.18,
  footBack: 0.06,
  footFront: 0.205,
});

/* ------------------------------------------------------------------------------------------ the builder */

const TAU = Math.PI * 2;

export class Builder {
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
   * Average the normals of vertices from `from` on that share a bone and a position: the seams of a piece
   * split for colour (a sleeve's end, the open front of a jacket) then shade as one smooth surface.
   */
  weld(from) {
    const P = this.pos;
    const N = this.nrm;
    const groups = new Map();
    for (let v = from; v < this.count; v++) {
      const k = `${this.info[v * 4]}:${Math.round(P[v * 3] * 2e4)},${Math.round(P[v * 3 + 1] * 2e4)},${Math.round(P[v * 3 + 2] * 2e4)}`;
      const g = groups.get(k);
      if (g) g.push(v);
      else groups.set(k, [v]);
    }
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      let x = 0;
      let y = 0;
      let z = 0;
      for (const v of g) {
        x += N[v * 3];
        y += N[v * 3 + 1];
        z += N[v * 3 + 2];
      }
      const l = Math.hypot(x, y, z);
      if (l < 1e-9) continue;
      for (const v of g) {
        N[v * 3] = x / l;
        N[v * 3 + 1] = y / l;
        N[v * 3 + 2] = z / l;
      }
    }
  }

  /**
   * A tube along y through elliptical rings, optionally capped. Each ring:
   * `{ y, rx, rz, cx?, cz?, f?: [drx, drz, dcz], h?: [drx, drz, dcz], r?: region, ao?, mask?,
   *    a0?, arc? (this ring's own start angle and arc), sq? (squareness: 2 an ellipse, 4..10 a rounded box),
   *    inward? (an inner wall: faces the axis), ny? (tilts the provisional normal up or down: edges and rims) }`.
   * @param {Object} o
   * @param {number} o.bone @param {number} o.region @param {number} [o.mask]
   * @param {Object[]} o.rings @param {number} o.segs
   * @param {boolean} [o.capTop] @param {boolean} [o.capBottom]
   * @param {number} [o.a0] start angle (radians) of the first ring vertex
   * @param {number} [o.arc] 2*PI for a closed tube; less for an open shell (no caps then)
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
      let cx = r.cx || 0;
      const d = which === 1 ? r.f : which === 2 ? r.h : null;
      if (d) {
        rx += d[0] || 0;
        rz += d[1] || 0;
        cz += d[2] || 0;
        cx += d[3] || 0;
      }
      let c = Math.cos(ang);
      let s = Math.sin(ang);
      if (r.sq) {
        const e = 2 / r.sq;
        c = Math.sign(c) * Math.abs(c) ** e;
        s = Math.sign(s) * Math.abs(s) ** e;
      }
      // positive z (the back) of a ring may be flattened; the front keeps its curve
      const bz = s > 0 && r.flat ? 1 - r.flat * 0.35 : 1;
      return [cx + rx * c, r.y, cz + rz * s * bz];
    };
    for (let k = 0; k < rings.length; k++) {
      const r = rings[k];
      const ra0 = r.a0 !== undefined ? r.a0 : a0;
      const rarc = r.arc !== undefined ? r.arc : arc;
      const sg = r.inward ? -1 : 1;
      for (let j = 0; j < cols; j++) {
        const ang = ra0 + (rarc * j) / segs;
        const p = ringPos(r, ang, 0);
        const pf = ringPos(r, ang, 1);
        const ph = ringPos(r, ang, 2);
        const n = [(sg * Math.cos(ang)) / Math.max(r.rx, 1e-3), (r.ny || 0) * 40, (sg * Math.sin(ang)) / Math.max(r.rz, 1e-3)];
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
   * A tube along a path of points `[x, y, z, radius]`, its ends closed by domes: thumbs, ponytails, handles.
   * @param {Object} o @param {number} o.bone @param {number} o.region @param {number} [o.mask]
   * @param {number[][]} o.path @param {number} o.segs @param {number} [o.bulge] dome height / radius
   * @param {boolean} [o.open] leave the ends open
   */
  tube(o) {
    this.begin();
    const pts = o.path;
    const segs = o.segs;
    const base = this.count;
    const mask = o.mask || 0;
    const ao = o.ao !== undefined ? o.ao : 1;
    let ref = [1, 0, 0];
    const tan = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[Math.max(0, i - 1)];
      const q = pts[Math.min(pts.length - 1, i + 1)];
      const t = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const l = Math.hypot(t[0], t[1], t[2]) || 1;
      tan.push([t[0] / l, t[1] / l, t[2] / l]);
    }
    for (let i = 0; i < pts.length; i++) {
      const t = tan[i];
      // a frame perpendicular to the path, carried along it
      let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
      let ul = Math.hypot(u[0], u[1], u[2]);
      if (ul < 1e-6) {
        ref = [0, 0, 1];
        u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
        ul = Math.hypot(u[0], u[1], u[2]) || 1;
      }
      u = [u[0] / ul, u[1] / ul, u[2] / ul];
      const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      ref = [-w[0], -w[1], -w[2]]; // (t x -w = u again: with +w the next ring was turned half round and the tube wrung like a cloth)
      const [x, y, z, r] = pts[i];
      for (let j = 0; j < segs; j++) {
        const a = (TAU * j) / segs;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const n = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s];
        this.vert([x + n[0] * r, y + n[1] * r, z + n[2] * r], n, [o.bone, o.region, mask, ao]);
      }
    }
    for (let k = 0; k < pts.length - 1; k++) {
      for (let j = 0; j < segs; j++) {
        const j1 = (j + 1) % segs;
        this.quad(base + k * segs + j, base + k * segs + j1, base + (k + 1) * segs + j1, base + (k + 1) * segs + j);
      }
    }
    if (!o.open) {
      for (const [k, dir] of [
        [0, -1],
        [pts.length - 1, 1],
      ]) {
        const t = tan[k];
        const [x, y, z, r] = pts[k];
        const bl = (o.bulge !== undefined ? o.bulge : 0.7) * r * dir;
        const c = this.vert([x + t[0] * bl, y + t[1] * bl, z + t[2] * bl], [t[0] * dir, t[1] * dir, t[2] * dir], [o.bone, o.region, mask, ao]);
        for (let j = 0; j < segs; j++) this.tri(c, base + k * segs + j, base + k * segs + ((j + 1) % segs));
      }
    }
    this.smooth();
  }

  /**
   * An ellipsoid (UV sphere) with an optional per-vertex deformation and a filter on which latitude/longitude
   * cells to keep (for hair caps and hoods).
   * @param {Object} o
   * @param {number[]} o.c centre @param {number[]} o.r radii
   * @param {number} o.su segments around @param {number} o.sv segments from top to bottom
   * @param {number[]} [o.rows] explicit latitudes v (0 top .. 1 bottom) instead of `sv` equal bands
   * @param {number} [o.warp] 0..0.9: crowd the columns towards the front (u = 0.75), for faces
   * @param {boolean} [o.inward] an inside surface (faces the centre): hoods, hats seen from below
   * @param {(p: number[], n: number[], u: number, v: number) => void} [o.deform] u around 0..1 (0 = right,
   *   0.25 = back, 0.5 = left, 0.75 = front), v from the top 0..1
   * @param {(u: number, v: number) => boolean} [o.keep] keep the cell whose centre is at (u, v)
   * @param {(a: Object, b: Object, c: Object, d: Object) => boolean} [o.keepCell] keep the cell by its corners
   *   (`{p, n, u, v}` each, after `deform`)
   * @param {(u: number, v: number, p: number[]) => number} [o.regionAt] region per vertex
   * @param {(u: number, v: number, p: number[], n: number[]) => number} [o.aoAt]
   */
  ellipsoid(o) {
    this.begin();
    const { c, r, su } = o;
    const rows = o.rows || Array.from({ length: o.sv + 1 }, (_, i) => i / o.sv);
    const sv = rows.length - 1;
    const k = o.warp || 0;
    const uOf = (t) => t - (k * Math.sin(TAU * (t - 0.75))) / TAU;
    const sg = o.inward ? -1 : 1;
    const grid = [];
    for (let i = 0; i <= sv; i++) {
      const v = rows[i];
      const th = v * Math.PI;
      const row = [];
      for (let j = 0; j <= su; j++) {
        const u = uOf(j / su);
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
      const region = o.regionAt ? o.regionAt(g.u, g.v, g.p) : o.region;
      const ao = o.aoAt ? o.aoAt(g.u, g.v, g.p, g.n) : 1;
      const nn = [g.n[0] * sg, g.n[1] * sg, g.n[2] * sg];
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
        id = this.vert(g.p, nn, [o.bone, region, o.mask || 0, ao], o.mf ? o.mf(g.p, g.u, g.v) : null, o.mh ? o.mh(g.p, g.u, g.v) : null);
        used.set(pk, id);
        used.set(key, id);
        return id;
      }
      id = this.vert(g.p, nn, [o.bone, region, o.mask || 0, ao], o.mf ? o.mf(g.p, g.u, g.v) : null, o.mh ? o.mh(g.p, g.u, g.v) : null);
      used.set(key, id);
      return id;
    };
    for (let i = 0; i < sv; i++) {
      for (let j = 0; j < su; j++) {
        const uc = uOf((j + 0.5) / su);
        const vc = (rows[i] + rows[i + 1]) / 2;
        if (o.keep && !o.keep(((uc % 1) + 1) % 1, vc)) continue;
        if (o.keepCell && !o.keepCell(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j])) continue;
        const a = vid(i, j);
        const b = vid(i, j + 1);
        const cc = vid(i + 1, j + 1);
        const d = vid(i + 1, j);
        if (i === 0) this.tri(a, cc, d);
        else if (i === sv - 1) this.tri(a, b, cc);
        else if (o.mirror && Math.cos(uc * TAU) < 0) this.quad(b, cc, d, a); // (the diagonals of the two halves mirror each other)
        else this.quad(a, b, cc, d);
      }
    }
    if (o.smooth !== false) this.smooth();
  }

  /**
   * A box with flat faces, optionally tapered: `size` at the bottom face, `top` (x, z scale) at the top.
   * @param {Object} o @param {number[]} o.c centre @param {number[]} o.s full size
   * @param {number[]} [o.top] x and z scale of the top face (default 1, 1)
   * @param {number[][]} [o.axes] rotate: rows are the box's x, y, z axes in the bone frame
   * @param {(p: number[]) => (number[][]|null)} [o.morph] female and heavy deltas of a corner (things lying on the body)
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
      const ids = f.slice(1).map((q) => {
        const p = P(q[0], q[1], q[2]);
        const m = o.morph ? o.morph(p) : null;
        return this.vert(p, n, [o.bone, region, o.mask || 0, o.ao !== undefined ? o.ao : 1], m && m[0], m && m[1]);
      });
      this.quad(ids[0], ids[1], ids[2], ids[3]);
    });
    // flat normals: tapered sides are close enough to their provisional normals
    if (o.top) this.smooth();
  }

  /**
   * A rounded box (a loft of superellipses with domed ends): bags, backpacks, the courier's cube.
   * @param {Object} o @param {number[]} o.c centre @param {number[]} o.s full size @param {number} [o.sq] 4 soft .. 10 boxy
   * @param {number} [o.segs] @param {number[]} [o.top] x and z scale at the top
   * @param {number[]} [o.mf] @param {number[]} [o.mh] female and heavy shift of the whole piece ([0, 0, dz] moves it back)
   * @param {(p: number[]) => number[][]} [o.ringMorph] or per ring: female and heavy deltas at the ring's centre
   */
  rbox(o) {
    const [sx, sy, sz] = o.s;
    const sq = o.sq || 4;
    const tx = o.top ? o.top[0] : 1;
    const tz = o.top ? o.top[1] : 1;
    const y0 = o.c[1] - sy / 2;
    const e = Math.min(sx, sz) * 0.18;
    const rings = [0, e / sy, 0.5, 1 - e / sy, 1].map((t, i) => {
      const k = i === 0 || i === 4 ? 0.82 : 1;
      const y = y0 + sy * t;
      let f = o.mf;
      let h = o.mh;
      if (o.ringMorph) {
        const m = o.ringMorph([o.c[0], y, o.c[2]]);
        f = [0, 0, m[0][2], m[0][0]];
        h = [0, 0, m[1][2], m[1][0]];
      }
      return { y, rx: (sx / 2) * k * (1 + (tx - 1) * t), rz: (sz / 2) * k * (1 + (tz - 1) * t), cx: o.c[0], cz: o.c[2], sq, f, h };
    });
    this.loft({ bone: o.bone, region: o.region, mask: o.mask, segs: o.segs || 12, rings, capTop: true, capBottom: true, capBulge: 0.12 });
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
const PI = Math.PI;
const gs = (t) => Math.exp(-t * t);
const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Segment counts per level. */
const SEGS = [
  { torso: 18, pelvis: 16, limb: 12, arm: 10, head: 24, hair: 18, foot: 8, skirt: 18, hand: 8 },
  { torso: 10, pelvis: 9, limb: 7, arm: 6, head: 10, hair: 10, foot: 6, skirt: 10, hand: 4 },
  { torso: 4, pelvis: 4, limb: 3, arm: 3, head: 4, hair: 4, foot: 4, skirt: 5, hand: 3 },
];

/** The head ellipsoid (head frame: centre and radii). */
const HC = [0, 0.18, -0.008];
const HR = [0.077, 0.113, 0.094];
/** Latitudes of the close head: dense over the face. */
const HEAD_ROWS0 = [0, 0.1, 0.19, 0.27, 0.33, 0.38, 0.43, 0.475, 0.52, 0.565, 0.61, 0.66, 0.71, 0.77, 0.84, 0.92, 1];
/** Latitudes of the shells over the close head (hair, knitted hat): every row of the head but two of the face's. */
const SHELL_ROWS0 = [0, 0.1, 0.19, 0.27, 0.33, 0.38, 0.43, 0.52, 0.61, 0.66, 0.71, 0.77, 0.84, 0.92, 1];
const headGrid = (lod) =>
  lod === 0 ? { su: SEGS[0].head, rows: HEAD_ROWS0, warp: 0.55 } : lod === 1 ? { su: SEGS[1].head, sv: 8, warp: 0.25 } : { su: 4, sv: 3 };
/** Hair and hats need no face: a coarser grid. */
const hatGrid = (lod) => (lod === 0 ? { su: SEGS[0].hair, sv: 12, warp: 0.3 } : headGrid(lod));

/**
 * The skull and face: an ellipsoid shaped into a head. u: 0 right, 0.25 back, 0.5 left, 0.75 front; v from
 * the top; n is the point on the unit sphere (its -z is how much it faces forward).
 */
function headDeform(p, n, u, v) {
  const C = HC;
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
  // the features of the face (forward is -z)
  const fz = sstep(0.5, 0.9, -n[2]);
  if (fz > 0) {
    const x = p[0];
    const ax = Math.abs(x);
    let dz = 0;
    dz -= 0.0055 * gs((dy - 0.03) / 0.011) * gs(x / 0.05); // brow ridge
    dz += 0.0085 * gs(Math.hypot((ax - 0.031) / 0.015, (dy - 0.011) / 0.011)); // eye sockets
    dz -= 0.005 * gs(x / 0.01) * sstep(-0.03, -0.012, dy) * (1 - sstep(0.022, 0.036, dy)); // bridge of the nose
    dz -= 0.004 * gs(x / 0.028) * gs((dy + 0.05) / 0.02); // the mouth
    dz -= 0.006 * gs(x / 0.024) * gs((dy + 0.089) / 0.014); // chin
    dz -= 0.003 * gs((ax - 0.045) / 0.018) * gs((dy + 0.01) / 0.02); // cheeks
    p[2] += dz * fz;
  }
}

/** Ambient occlusion of the face: the eye sockets, under the nose, the line of the mouth, under the jaw. */
function headAO(u, v, p, n) {
  let ao = v > 0.84 ? 0.85 : 1;
  const fz = sstep(0.5, 0.9, -n[2]);
  if (fz > 0) {
    const dy = p[1] - HC[1];
    const x = p[0];
    const ax = Math.abs(x);
    ao -= fz * 0.3 * gs(Math.hypot((ax - 0.03) / 0.017, (dy - 0.012) / 0.012));
    ao -= fz * 0.1 * gs(x / 0.03) * gs((dy + 0.034) / 0.008);
    ao -= fz * 0.1 * gs(x / 0.02) * gs((dy + 0.053) / 0.006);
  }
  return ao;
}

/** The female head: a narrower jaw and a softer brow. */
function headFem(p) {
  const dy = p[1] - HC[1];
  const t = dy < -0.02 ? Math.min(1, (-0.02 - dy) / 0.08) : 0;
  return [-(p[0] - HC[0]) * 0.07 * t, 0, (p[2] < HC[2] - 0.06 ? 0.002 : 0) * (1 - t)];
}

/** A point of the face surface at (x, dy above the head centre), for placing the nose and the glasses. */
function faceAt(x, dy) {
  const nx = x / HR[0];
  const ny = dy / HR[1];
  const nz = -Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const n = [nx, ny, nz];
  const p = [HC[0] + HR[0] * nx, HC[1] + HR[1] * ny, HC[2] + HR[2] * nz];
  const u = (((Math.atan2(nz, nx) / TAU) % 1) + 1) % 1;
  headDeform(p, n, u, Math.acos(Math.max(-1, Math.min(1, ny))) / PI);
  return p;
}

/**
 * Torso rings of the close level: [y, rx, rz, cz, female, heavy, half-angle of the open front, ao].
 * The shoulders fall from the neck to the arm joints (y 0.37, x 0.175), a little hollow, as a trapezius does.
 */
const TORSO0 = [
  [-0.075, 0.172, 0.116, 0.006, [0.024, 0.006, 0.004], [0.05, 0.055, -0.032], 0, 0.85],
  [-0.03, 0.163, 0.11, 0.002, [0.006, 0.002, 0.002], [0.048, 0.054, -0.036], 0, 0.95],
  [0.05, 0.157, 0.105, -0.003, [-0.015, -0.002, 0], [0.05, 0.058, -0.043], 0],
  [0.12, 0.16, 0.109, -0.006, [-0.017, 0.004, -0.004], [0.05, 0.055, -0.04], 0],
  [0.19, 0.166, 0.115, -0.009, [-0.018, 0.012, -0.01], [0.045, 0.045, -0.03], 0.05],
  [0.25, 0.171, 0.118, -0.008, [-0.021, 0.014, -0.012], [0.035, 0.03, -0.012], 0.14],
  [0.3, 0.176, 0.114, -0.004, [-0.022, 0.006, -0.008], [0.03, 0.022, -0.004], 0.22],
  [0.335, 0.175, 0.105, 0.001, [-0.024, -0.002, -0.002], [0.027, 0.015, 0], 0.3],
  [0.362, 0.168, 0.096, 0.006, [-0.024, -0.005, 0], [0.025, 0.012, 0], 0.36],
  [0.383, 0.168, 0.087, 0.01, [-0.022, -0.005, 0], [0.022, 0.01, 0], 0.42],
  [0.4, 0.147, 0.079, 0.013, [-0.018, -0.005, 0], [0.018, 0.009, 0], 0.55],
  [0.418, 0.108, 0.07, 0.015, [-0.013, -0.004, 0], [0.012, 0.008, 0], 0.75],
  [0.437, 0.063, 0.059, 0.014, [-0.006, -0.004, 0], [0.008, 0.006, 0], 1.1],
];
const TORSO1 = [TORSO0[0], TORSO0[3], TORSO0[5], TORSO0[7], TORSO0[8], TORSO0[9], TORSO0[11], TORSO0[12]];

/** The close torso ring at height y (linear between rows): [rx, rz, cz, female delta, heavy delta]. */
export function torsoAt(y) {
  let k = 0;
  while (k < TORSO0.length - 2 && TORSO0[k + 1][0] < y) k++;
  const a = TORSO0[k];
  const b = TORSO0[k + 1];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  const l = (i) => a[i] + (b[i] - a[i]) * t;
  const ld = (i) => [0, 1, 2].map((j) => a[i][j] + (b[i][j] - a[i][j]) * t);
  return [l(1), l(2), l(3), ld(4), ld(5)];
}

/** Female and heavy deltas of a point lying on the torso (things strapped to it follow the body). */
export function torsoMorph(p) {
  const [rx, rz, cz, f, h] = torsoAt(p[1]);
  const c = p[0] / rx;
  const sn = (p[2] - cz) / rz;
  return [
    [c * f[0], 0, sn * f[1] + f[2]],
    [c * h[0], 0, sn * h[1] + h[2]],
  ];
}

/**
 * A point on the torso surface: lateral x and height y on the front (side -1) or the back (side 1), or on top of
 * the shoulder when y is omitted (the highest y whose ring still holds x at depth z = the ring centre).
 */
export function onTorso(x, y, side, lift = 0.005) {
  if (y === undefined) {
    let yy = TORSO0[TORSO0.length - 1][0];
    for (; yy > 0.2; yy -= 0.002) if (torsoAt(yy)[0] >= Math.abs(x)) break;
    return [x, yy + lift, torsoAt(yy)[2]];
  }
  const [rx, rz, cz] = torsoAt(y);
  const xc = Math.max(-0.96 * rx, Math.min(0.96 * rx, x));
  const sn = Math.sqrt(Math.max(0, 1 - (xc / rx) ** 2));
  const ex = (xc / rx) * lift;
  return [xc + ex, y, cz + side * (rz * sn + lift)];
}

function torso(b, lod) {
  const s = SEGS[lod].torso;
  const ring = (row, extra) => ({ y: row[0], rx: row[1], rz: row[2], cz: row[3], f: row[4], h: row[5], r: REGION.TOP, ao: row[7] !== undefined ? row[7] : 1, ...extra });
  if (lod === 0) {
    const w0 = b.count;
    // the outer layer around the back, and the open front (the shirt under a jacket) between its edges
    b.loft({ bone: BONE.TORSO, region: REGION.TOP, segs: s, arc: TAU - 1e-4, rings: TORSO0.map((r) => ring(r, { a0: -PI / 2 + r[6], arc: TAU - 2 * r[6] })) });
    const first = TORSO0.findIndex((r) => r[6] > 0) - 1;
    b.loft({ bone: BONE.TORSO, region: REGION.INNER, segs: 4, arc: 1, rings: TORSO0.slice(first).map((r) => ring(r, { r: REGION.INNER, a0: -PI / 2 - r[6], arc: 2 * r[6] })) });
    b.weld(w0);
  } else if (lod === 1) {
    b.loft({ bone: BONE.TORSO, region: REGION.TOP, segs: s, a0: PI / 2, rings: TORSO1.map((r) => ring(r)) });
  } else {
    const rings = [
      { y: -0.07, rx: 0.172, rz: 0.116, cz: 0.006, f: [0.022, 0.006, 0.004], h: [0.05, 0.055, -0.03] },
      { y: 0.2, rx: 0.17, rz: 0.12, cz: -0.01, f: [-0.02, 0.02, -0.015], h: [0.04, 0.04, -0.02] },
      { y: 0.362, rx: 0.186, rz: 0.098, f: [-0.026, 0, 0], h: [0.025, 0.012, 0] },
      { y: 0.43, rx: 0.075, rz: 0.06, cz: 0.01 },
    ];
    b.loft({ bone: BONE.TORSO, region: REGION.TOP, rings, segs: s, a0: PI / 2, capTop: true });
  }
}

/** The turned-up collar of a jacket or a coat (with an inside), open at the throat. */
function collar(b, lod) {
  if (lod > 1) return;
  const gap = 1.0;
  b.loft({
    bone: BONE.TORSO,
    region: REGION.TOP,
    mask: FEAT.COLLAR,
    segs: lod === 0 ? 14 : 6,
    a0: -PI / 2 + gap / 2,
    arc: TAU - gap,
    rings: [
      { y: 0.4, rx: 0.104, rz: 0.086, cz: 0.012, f: [-0.008, -0.004, 0], h: [0.018, 0.012, 0] },
      { y: 0.47, rx: 0.088, rz: 0.077, cz: 0.018, f: [-0.008, -0.004, 0], h: [0.012, 0.01, 0], ny: 1 },
      { y: 0.47, rx: 0.078, rz: 0.067, cz: 0.018, f: [-0.008, -0.004, 0], h: [0.012, 0.01, 0], ny: 1, inward: true, ao: 0.75 },
      { y: 0.415, rx: 0.082, rz: 0.069, cz: 0.014, f: [-0.008, -0.004, 0], h: [0.014, 0.01, 0], inward: true, ao: 0.55 },
    ],
  });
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
          { y: -0.1, rx: 0.14, rz: 0.094, cz: 0.008, f: [0.01, 0.002, 0.004], h: [0.028, 0.028, 0], r: 7, ao: 0.8 },
          { y: -0.05, rx: 0.166, rz: 0.108, cz: 0.012, f: [0.022, 0.006, 0.006], h: [0.038, 0.04, -0.008], r: 6 },
          { y: 0.0, rx: 0.172, rz: 0.11, cz: 0.012, f: [0.024, 0.006, 0.006], h: [0.04, 0.04, -0.01], r: 6 },
          { y: 0.06, rx: 0.164, rz: 0.106, cz: 0.006, f: [0.016, 0.0, 0.0], h: [0.045, 0.05, -0.03], r: 6 },
          { y: S.waist - 0.03, rx: 0.152, rz: 0.104, cz: 0.0, f: [-0.022, 0, 0], h: [0.045, 0.05, -0.035], r: 6 },
        ]
      : [
          { y: -0.12, rx: 0.12, rz: 0.08, r: 7 },
          { y: 0.0, rx: 0.17, rz: 0.11, f: [0.02, 0.006, 0], h: [0.04, 0.04, 0], r: 6 },
          { y: S.waist - 0.03, rx: 0.152, rz: 0.104, f: [-0.022, 0, 0], h: [0.045, 0.05, -0.03], r: 6 },
        ];
  b.loft({ bone: BONE.PELVIS, region: REGION.HIPS, rings, segs: s, a0: PI / 2, capBottom: true });
}

/** Thigh, knee, shin and foot of one leg. */
function leg(b, lod, side) {
  const s = SEGS[lod].limb;
  const ox = side * 0.006;
  const thigh = side < 0 ? BONE.THIGH_L : BONE.THIGH_R;
  const shin = side < 0 ? BONE.SHIN_L : BONE.SHIN_R;
  const foot = side < 0 ? BONE.FOOT_L : BONE.FOOT_R;
  const L = S.thigh;
  const T = REGION.THIGH;
  const N = REGION.SHIN;
  const w0 = b.count;
  // the leg of a pair of shorts ends above the knee: the lower thigh takes the shin's colour
  b.loft({
    bone: thigh,
    region: T,
    segs: s,
    a0: PI / 2,
    rings:
      lod === 0
        ? [
            { y: 0.05, rx: 0.08, rz: 0.088, cx: ox, cz: 0.006, f: [0.008, 0.006, 0.004], h: [0.02, 0.02, 0], ao: 0.85 },
            { y: -0.1, rx: 0.079, rz: 0.085, cx: ox, cz: -0.002, f: [0.007, 0.005, 0], h: [0.019, 0.019, 0] },
            { y: -0.22, rx: 0.071, rz: 0.076, cx: ox * 0.7, cz: -0.005, f: [0.004, 0.003, 0], h: [0.015, 0.015, 0] },
            { y: -0.3, rx: 0.064, rz: 0.069, cx: ox * 0.5, cz: -0.006, f: [0.002, 0.002, 0], h: [0.012, 0.012, 0] },
            { y: -0.3, rx: 0.064, rz: 0.069, cx: ox * 0.5, cz: -0.006, f: [0.002, 0.002, 0], h: [0.012, 0.012, 0], r: N },
            { y: -0.36, rx: 0.057, rz: 0.062, cz: -0.005, h: [0.009, 0.009, 0], r: N },
            { y: -L * 1.02, rx: 0.052, rz: 0.056, cz: -0.004, h: [0.006, 0.006, 0], r: N },
          ]
        : lod === 1
        ? [
            { y: 0.05, rx: 0.08, rz: 0.088, cx: ox, cz: 0.006, f: [0.008, 0.006, 0.004], h: [0.02, 0.02, 0], ao: 0.85 },
            { y: -0.15, rx: 0.076, rz: 0.082, cx: ox, cz: -0.004, f: [0.006, 0.004, 0], h: [0.018, 0.018, 0] },
            { y: -0.3, rx: 0.064, rz: 0.069, cx: ox * 0.5, cz: -0.006, f: [0.002, 0.002, 0], h: [0.012, 0.012, 0] },
            { y: -0.3, rx: 0.064, rz: 0.069, cx: ox * 0.5, cz: -0.006, f: [0.002, 0.002, 0], h: [0.012, 0.012, 0], r: N },
            { y: -L * 1.02, rx: 0.052, rz: 0.056, cz: -0.004, h: [0.006, 0.006, 0], r: N },
          ]
        : [
            { y: 0.04, rx: 0.078, rz: 0.085, cx: ox, f: [0.008, 0.006, 0], h: [0.02, 0.02, 0] },
            { y: -0.3, rx: 0.064, rz: 0.069, h: [0.012, 0.012, 0] },
            { y: -0.3, rx: 0.064, rz: 0.069, h: [0.012, 0.012, 0], r: N },
            { y: -L * 1.02, rx: 0.052, rz: 0.056, h: [0.006, 0.006, 0], r: N },
          ],
  });
  if (lod < 2) b.weld(w0);
  const Ls = S.shin;
  if (lod === 0) {
    // the knee: a cap round the joint keeps a bent knee closed
    b.ellipsoid({ bone: shin, region: N, c: [0, -0.004, -0.004], r: [0.052, 0.05, 0.056], su: 8, sv: 5, mh: () => [0.006, 0, 0] });
  }
  b.loft({
    bone: shin,
    region: N,
    segs: s,
    a0: PI / 2,
    rings:
      lod === 0
        ? [
            { y: 0.02, rx: 0.051, rz: 0.054, cz: -0.004, h: [0.006, 0.006, 0] },
            { y: -0.08, rx: 0.053, rz: 0.059, cz: 0.008, f: [-0.002, -0.002, 0], h: [0.008, 0.008, 0] },
            { y: -0.17, rx: 0.051, rz: 0.057, cz: 0.012, f: [-0.002, -0.002, 0], h: [0.008, 0.008, 0] },
            { y: -0.28, rx: 0.043, rz: 0.046, cz: 0.006 },
            { y: -0.36, rx: 0.038, rz: 0.04, cz: 0.002 },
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
          [0.062, 0.032, sole + 0.006, 0.0],
          [0.05, 0.04, sole, 0.03],
          [0.0, 0.045, sole, 0.032],
          [-0.05, 0.048, sole, 0.008],
          [-0.1, 0.05, sole, -0.014],
          [-0.15, 0.049, sole, -0.03],
          [-0.183, 0.043, sole + 0.002, -0.04],
          [-0.2, 0.032, sole + 0.005, -0.047],
          [-0.21, 0.016, sole + 0.008, -0.052],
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
      const a = (TAU * j) / cols + PI / cols;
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

/** Upper arm (its deltoid rolls the shoulder), elbow, forearm and hand of one side. */
function arm(b, lod, side) {
  const s = SEGS[lod].arm;
  const ua = side < 0 ? BONE.UARM_L : BONE.UARM_R;
  const fa = side < 0 ? BONE.FARM_L : BONE.FARM_R;
  const hd = side < 0 ? BONE.HAND_L : BONE.HAND_R;
  const U = REGION.UARM;
  const F = REGION.FARM;
  const fd = [-0.008, -0.006, 0];
  const hv = [0.014, 0.012, 0];
  const w0 = b.count;
  // a short sleeve ends above the elbow: the lower upper arm takes the forearm's colour
  b.loft({
    bone: ua,
    region: U,
    segs: s,
    capTop: true,
    capBulge: lod < 2 ? 0.25 : 0.4,
    rings:
      lod === 0
        ? [
            { y: -S.uarm - 0.01, rx: 0.038, rz: 0.04, f: [-0.005, -0.004, 0], h: [0.008, 0.008, 0], r: F },
            { y: -0.2, rx: 0.044, rz: 0.047, f: fd, h: hv, r: F },
            { y: -0.12, rx: 0.048, rz: 0.051, f: fd, h: hv, r: F },
            { y: -0.12, rx: 0.048, rz: 0.051, f: fd, h: hv },
            { y: -0.06, rx: 0.052, rz: 0.055, f: fd, h: hv },
            { y: 0.0, rx: 0.052, rz: 0.055, f: [-0.009, -0.007, 0], h: [0.015, 0.013, 0] },
            { y: 0.012, rx: 0.044, rz: 0.048, f: [-0.008, -0.006, 0], h: [0.013, 0.011, 0] },
            { y: 0.02, rx: 0.028, rz: 0.032, f: [-0.005, -0.004, 0], h: [0.008, 0.007, 0] },
          ]
        : lod === 1
        ? [
            { y: -S.uarm - 0.01, rx: 0.038, rz: 0.04, h: [0.008, 0.008, 0], r: F },
            { y: -0.12, rx: 0.048, rz: 0.051, f: fd, h: hv, r: F },
            { y: -0.12, rx: 0.048, rz: 0.051, f: fd, h: hv },
            { y: 0.0, rx: 0.052, rz: 0.055, f: fd, h: hv },
            { y: 0.017, rx: 0.034, rz: 0.038, f: fd, h: hv },
          ]
        : [
            { y: -S.uarm - 0.01, rx: 0.038, rz: 0.04, h: [0.008, 0.008, 0], r: F },
            { y: -0.12, rx: 0.046, rz: 0.049, f: fd, h: hv, r: F },
            { y: -0.12, rx: 0.046, rz: 0.049, f: fd, h: hv },
            { y: 0.006, rx: 0.052, rz: 0.056, f: fd, h: hv },
          ],
  });
  if (lod < 2) b.weld(w0);
  if (lod === 0) {
    // the elbow: a cap round the joint keeps a bent arm closed
    b.ellipsoid({ bone: fa, region: F, c: [0, 0, 0], r: [0.032, 0.034, 0.034], su: 8, sv: 6, mf: () => [-0.004, 0, 0], mh: () => [0.008, 0, 0] });
  }
  // (the levels without a hand close the wrist: rings from the wrist up, capped at the first)
  const farm =
      lod === 0
        ? [
            { y: 0.02, rx: 0.034, rz: 0.036, f: [-0.004, -0.004, 0], h: [0.007, 0.007, 0] },
            { y: -0.07, rx: 0.043, rz: 0.046, f: [-0.005, -0.004, 0], h: [0.009, 0.009, 0] },
            { y: -0.16, rx: 0.035, rz: 0.04, f: [-0.004, -0.003, 0], h: [0.006, 0.006, 0] },
            { y: -S.farm, rx: 0.026, rz: 0.032, f: [-0.003, -0.003, 0] },
          ]
        : lod === 1
        ? [
            { y: 0.02, rx: 0.035, rz: 0.037, f: [-0.004, -0.004, 0], h: [0.007, 0.007, 0] },
            { y: -S.farm * 0.3, rx: 0.04, rz: 0.044, f: [-0.005, -0.004, 0], h: [0.008, 0.008, 0] },
            { y: -S.farm, rx: 0.027, rz: 0.033, f: [-0.003, -0.003, 0] },
          ]
        : [
            { y: 0.02, rx: 0.039, rz: 0.041 },
            { y: -S.farm, rx: 0.028, rz: 0.033 },
          ];
  b.loft({ bone: fa, region: F, segs: s, capBottom: lod > 0, rings: lod > 0 ? farm.reverse() : farm });
  if (lod === 0) {
    // the hand: palm towards the body (thin along x), a thumb in front; relaxed, the fingers half curled in towards
    // the palm and held together (a flat open paddle reads as a doll's mitten)
    const k = -side;
    b.loft({
      bone: hd,
      region: REGION.HANDS,
      segs: SEGS[0].hand,
      capBottom: true,
      capBulge: 0.5,
      rings: [
        { y: 0.012, rx: 0.019, rz: 0.026 },
        { y: -0.03, rx: 0.022, rz: 0.038 },
        { y: -0.072, rx: 0.023, rz: 0.041 },
        { y: -0.104, rx: 0.021, rz: 0.038, cx: k * 0.006, ao: 0.9 },
        { y: -0.133, rx: 0.017, rz: 0.032, cx: k * 0.014, ao: 0.85 },
        { y: -0.152, rx: 0.013, rz: 0.022, cx: k * 0.02, cz: 0.002, ao: 0.85 },
      ],
    });
    b.tube({
      bone: hd,
      region: REGION.HANDS,
      segs: 6,
      path: [
        [k * 0.004, -0.028, -0.026, 0.012],
        [k * 0.009, -0.06, -0.046, 0.0105],
        [k * 0.012, -0.09, -0.052, 0.0085],
      ],
    });
  } else if (lod === 1) {
    b.box({ bone: hd, region: REGION.HANDS, c: [0, -0.066, -0.004], s: [0.04, 0.14, 0.076], top: [1.1, 0.85] });
  }
}

/** The head: neck, skull, face, ears; hair, hats and hoods as masked pieces. */
function head(b, lod) {
  const G = headGrid(lod);
  const C = HC;
  const R = HR;
  // neck
  if (lod < 2)
    b.loft({
      bone: BONE.HEAD,
      region: REGION.SKIN,
      segs: lod === 0 ? 12 : 6,
      rings: [
        { y: -0.03, rx: 0.058, rz: 0.056, cz: 0.012, f: [-0.008, -0.006, 0], h: [0.012, 0.012, 0], ao: 0.7 },
        { y: 0.04, rx: 0.052, rz: 0.052, cz: 0.008, f: [-0.008, -0.006, 0], h: [0.011, 0.011, 0], ao: 0.8 },
        { y: 0.09, rx: 0.049, rz: 0.049, cz: 0.006, f: [-0.008, -0.006, 0], h: [0.01, 0.01, 0], ao: 0.9 },
        { y: 0.125, rx: 0.047, rz: 0.047, cz: 0.004 },
      ],
    });
  b.ellipsoid({
    bone: BONE.HEAD,
    region: REGION.SKIN,
    c: C,
    r: R,
    ...G,
    deform: headDeform,
    aoAt: lod === 0 ? headAO : (u, v) => (v > 0.8 ? 0.85 : 1),
    mf: lod < 2 ? headFem : null,
  });
  if (lod === 0) nose(b);
  else if (lod === 1) {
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
      b.ellipsoid({ bone: BONE.HEAD, region: REGION.SKIN, c: [side * (R[0] - 0.003), C[1] - 0.006, C[2] + 0.014], r: [0.011, 0.029, 0.018], su: 8, sv: 5, aoAt: (u) => (Math.cos(u * TAU) * side < 0 ? 0.7 : 0.9) });
    }
    // glasses: two thin frames (the painted eyes show through) on a bridge, the arms reaching back into the head
    for (const side of [-1, 1]) {
      const e = faceAt(side * 0.031, 0.012);
      const x = side * 0.031;
      const y = C[1] + 0.012;
      const z = e[2] - 0.011;
      // (the faces towards the head are never seen)
      const g = { bone: BONE.HEAD, region: REGION.PHONE, mask: FEAT.GLASSES, skip: [4] };
      b.box({ ...g, c: [x, y + 0.0095, z], s: [0.036, 0.0035, 0.004] });
      b.box({ ...g, c: [x, y - 0.0095, z], s: [0.034, 0.0022, 0.004] });
      b.box({ ...g, c: [x + 0.0165, y, z], s: [0.0025, 0.02, 0.004] });
      b.box({ ...g, c: [x - 0.0165, y, z], s: [0.0025, 0.02, 0.004] });
      b.box({ ...g, c: [side * 0.057, C[1] + 0.017, e[2] + 0.01], s: [0.005, 0.005, 0.04] });
    }
    const nb = faceAt(0, 0.018);
    b.box({ bone: BONE.HEAD, region: REGION.PHONE, mask: FEAT.GLASSES, skip: [4], c: [0, C[1] + 0.018, nb[2] - 0.006], s: [0.03, 0.004, 0.004] });
    // beard
    b.ellipsoid({
      bone: BONE.HEAD,
      region: REGION.HAIR,
      mask: FEAT.BEARD,
      c: C,
      r: [R[0] + 0.006, R[1] + 0.006, R[2] + 0.007],
      ...G,
      deform: headDeform,
      keep: (u, v) => v > 0.6 && v < 0.95 && Math.sin(u * TAU) < 0.2,
    });
  }
  hair(b, lod, hatGrid(lod));
  hats(b, lod, hatGrid(lod));
}

/** The nose: a ridge from between the eyes to a rounded tip with wings, set into the face. */
function nose(b) {
  b.begin();
  // rows from the root to the base: [dy, [x, z-offset] for left wing, middle, right wing]; z-offset is
  // relative to the face surface (negative stands out)
  const rows = [
    [0.024, 0.007, 0.001, -0.002],
    [0.008, 0.009, 0.001, -0.008],
    [-0.008, 0.012, 0.0, -0.016],
    [-0.018, 0.016, -0.001, -0.021],
    [-0.026, 0.017, 0.001, -0.016],
    [-0.031, 0.009, 0.002, -0.004],
  ];
  const ids = [];
  for (const [dy, hx, zs, zm] of rows) {
    const row = [];
    for (const x of [-hx, 0, hx]) {
      const f = faceAt(x, dy);
      const z = f[2] + (x === 0 ? zm : zs);
      const n = x === 0 ? [0, dy < -0.024 ? -1 : 0.1, -1] : [Math.sign(x), dy < -0.02 ? -0.6 : 0, -0.5];
      const ao = dy < -0.022 && x !== 0 ? 0.82 : 1;
      row.push(b.vert([x, HC[1] + dy, z], n, [BONE.HEAD, REGION.SKIN, 0, ao]));
    }
    ids.push(row);
  }
  for (let k = 0; k < rows.length - 1; k++) {
    b.quad(ids[k][0], ids[k][1], ids[k + 1][1], ids[k + 1][0]);
    b.quad(ids[k][1], ids[k][2], ids[k + 1][2], ids[k + 1][1]);
  }
  b.smooth();
}

/** Piecewise-linear table lookup: `tab` is [[x, y], ...] sorted by x. */
function lerpTab(tab, x) {
  if (x <= tab[0][0]) return tab[0][1];
  for (let k = 1; k < tab.length; k++) {
    if (x <= tab[k][0]) {
      const a = tab[k - 1];
      const b = tab[k];
      return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
    }
  }
  return tab[tab.length - 1][1];
}

/**
 * Hairlines and hat lines: the latitude v (0 top .. 1 bottom of the head ellipsoid) where a shell ends, by how
 * much the direction faces forward (front = -sin(2 pi u): 1 the face, 0 the ears, -1 the nape).
 */
const LINE_SHORT = [[-1, 0.69], [-0.6, 0.67], [-0.36, 0.56], [-0.22, 0.44], [0.05, 0.41], [0.2, 0.46], [0.3, 0.52], [0.38, 0.5], [0.46, 0.42], [0.55, 0.33], [0.64, 0.28], [0.75, 0.262], [0.87, 0.272], [1, 0.278]];
const LINE_LONG = [[-1, 0.72], [-0.5, 0.7], [-0.2, 0.61], [0.1, 0.56], [0.3, 0.53], [0.42, 0.43], [0.5, 0.33], [0.65, 0.272], [0.85, 0.258], [1, 0.262]];
const LINE_BEANIE = [[-1, 0.62], [-0.4, 0.57], [0, 0.5], [0.3, 0.46], [0.6, 0.375], [1, 0.36]];
/** The lower edge of a baseball cap's crown: the middle of the forehead, over the tops of the ears, the back of the head. */
const LINE_CAP = [[-1, 0.47], [-0.5, 0.455], [0, 0.42], [0.45, 0.37], [0.8, 0.335], [1, 0.33]];

/** A point of the shaped head at (u, v) of its ellipsoid, moved `t` metres out along the sphere direction; `fit` puts it on the net of the close head. */
function headAt(u, v, t, fit) {
  const th = v * PI;
  const ph = u * TAU;
  const n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
  const p = [HC[0] + HR[0] * n[0], HC[1] + HR[1] * n[1], HC[2] + HR[2] * n[2]];
  headDeform(p, n, u, v);
  if (fit) fit(p);
  return [p[0] + n[0] * t, p[1] + n[1] * t, p[2] + n[2] * t];
}

/**
 * Rows of points joined by quads into one smooth piece: row k to row k + 1, column j to j + 1 (closed rows wrap);
 * a row of a single point is a pole (a fan). `out(p)` (the row's own or the piece's) gives the outward direction
 * that decides the winding.
 * @param {Object} o `{ bone, region, mask, closed, out, mf?, rows: [{ pts, region?, ao?, out? }] }`
 */
export function strips(b, o) {
  b.begin();
  const ids = o.rows.map((r) =>
    r.pts.map((p) => b.vert(p, (r.out || o.out)(p), [o.bone, r.region !== undefined ? r.region : o.region, o.mask, r.ao !== undefined ? r.ao : 1], o.mf ? o.mf(p) : null)),
  );
  for (let k = 0; k < ids.length - 1; k++) {
    const A = ids[k];
    const B = ids[k + 1];
    const n = Math.max(A.length, B.length);
    const segs = o.closed ? n : n - 1;
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % n;
      if (A.length === 1) b.tri(A[0], B[j], B[j1]);
      else if (B.length === 1) b.tri(A[j], A[j1], B[0]);
      else b.quad(A[j], A[j1], B[j1], B[j]);
    }
  }
  b.smooth();
}

/**
 * The visor of a cap: a thin plate from `root` (points along the cap's lower edge, left to right) out to `tip`
 * (the outer edge), arched up by `arch` in the middle (0: flat), with its underside (`under`: the root tucked in
 * under the crown) and its rim.
 */
function visor(b, o) {
  const { root, tip } = o;
  const th = o.thick;
  const lift = (p, dy) => [p[0], p[1] + dy, p[2]];
  const mid = root.map((p, j) => {
    const q = tip[j];
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + o.arch, (p[2] + q[2]) / 2];
  });
  const base = { bone: BONE.HEAD, region: o.region, mask: o.mask, mf: headFem };
  strips(b, { ...base, out: () => [0, 1, 0], rows: o.arch ? [{ pts: root }, { pts: mid }, { pts: tip }] : [{ pts: root }, { pts: tip }] });
  strips(b, { ...base, out: () => [0, -1, 0], rows: [{ pts: o.under, ao: 0.5 }, { pts: tip.map((p) => lift(p, -th)), ao: 0.62 }] });
  // the rim: outward from the cap's middle
  const c = o.centre;
  strips(b, { ...base, out: (p) => [p[0] - c[0], 0, p[2] - c[2]], rows: [{ pts: tip, ao: 0.9 }, { pts: tip.map((p) => lift(p, -th)), ao: 0.75 }] });
}

/**
 * A shell over the skull on the head's own grid: each vertex is the head's vertex moved out along the sphere
 * normal by `thick(u, v)` metres. Where `thick` turns negative the shell dips under the skin, so the edge is a
 * smooth line that melts into the head, with no rim (hairlines; the edge of a knitted hat sits on the head).
 * Cells entirely below `cut` (as `line(front) - v`) are left out.
 */
function headShell(b, lod, o) {
  const front = (u) => -Math.sin(u * TAU);
  b.ellipsoid({
    bone: BONE.HEAD,
    region: o.region,
    mask: o.mask,
    c: HC,
    r: HR,
    ...(lod === 0 ? { su: SEGS[0].head, rows: SHELL_ROWS0, warp: 0.55 } : headGrid(lod)),
    deform: (p, n, u, v) => {
      // (a hat of the close heads ends on its line, not at the steps of the net: corners past it are drawn up to it)
      const line = lerpTab(o.line, front(u));
      const past = !!o.fit && v > line;
      if (past) {
        const q = headAt(u, line, 0, o.fit);
        p[0] = q[0];
        p[1] = q[1];
        p[2] = q[2];
      } else {
        headDeform(p, n, u, v);
        if (o.fit) o.fit(p);
      }
      const t = o.thick(u, past ? line : v, past ? 0 : line - v);
      p[0] += n[0] * t;
      p[1] += n[1] * t;
      p[2] += n[2] * t;
    },
    mirror: true, // (an edge that slants down to the back is cut the same on both sides, no steps on one of them)
    // a cell is kept when one of its corners is above the skin
    keepCell: (a, b2, c, d) => {
      const cut = o.cut !== undefined ? o.cut : -0.004;
      for (const g of [a, b2, c, d]) if (lerpTab(o.line, front(g.u)) - g.v > cut) return true;
      return false;
    },
    aoAt: o.aoAt ? (u, v) => o.aoAt(u, v, lerpTab(o.line, front(u)) - v) : undefined,
    mf: lod < 2 ? headFem : null,
  });
}

/** Thickness that rises from under the skin at the line (d = 0) to `t` within about a centimetre inside it. */
const edgeIn = (d, t, a = -0.004, w = 0.045) => -0.0035 + (t + 0.0035) * sstep(a, w, d);

/** Hair: short (with volume on top), long (a thick mass to the shoulder blades), ponytail, bun; bald is none. */
function hair(b, lod, G) {
  const C = HC;
  const R = HR;
  const grow = (dr, top = 0.6) => [R[0] + dr, R[1] + dr * top, R[2] + dr];
  const front = (u) => -Math.sin(u * TAU);
  if (lod === 2) {
    const hairLine = (u, v) => v < (front(u) > 0.3 ? 0.33 : front(u) > -0.4 ? 0.52 : 0.68);
    b.ellipsoid({ bone: BONE.HEAD, region: REGION.HAIR, mask: FEAT.HAIR_SHORT | FEAT.HAIR_LONG | FEAT.HAIR_BUN | FEAT.PONYTAIL, c: C, r: grow(0.012), ...G, deform: headDeform, keep: hairLine });
    b.loft({
      bone: BONE.HEAD,
      region: REGION.HAIR,
      mask: FEAT.HAIR_LONG,
      segs: 4,
      arc: PI * 1.15,
      a0: -0.08 * PI,
      rings: [
        { y: C[1] + 0.03, rx: R[0] + 0.014, rz: R[2] + 0.012, cz: C[2] + 0.004 },
        { y: C[1] - 0.08, rx: R[0] + 0.012, rz: R[2] + 0.004, cz: C[2] + 0.015 },
        { y: C[1] - 0.2, rx: 0.088, rz: 0.06, cz: C[2] + 0.045 },
      ],
    });
    return;
  }
  // short: close at the back and the sides, fuller on top, a fringe line at the top of the forehead with the
  // temples a little receded, sideburns before the ears, round the ears to the nape; the edge melts into the skin
  headShell(b, lod, {
    region: REGION.HAIR,
    mask: FEAT.HAIR_SHORT,
    line: LINE_SHORT,
    thick: (u, v, d) => {
      const f = front(u);
      const top = 1 - sstep(0.06, 0.42, v);
      const t = 0.0052 + 0.0085 * top + 0.0018 * Math.max(0, f) * (1 - sstep(0.2, 0.34, v)) + 0.0012 * Math.max(0, -f);
      return edgeIn(d, t);
    },
    aoAt: (u, v, d) => 0.9 + 0.1 * sstep(0.0, 0.08, d),
  });
  // long hair, ponytail and bun: a close cap over the forehead and the tops of the ears
  headShell(b, lod, {
    region: REGION.HAIR,
    mask: FEAT.HAIR_LONG | FEAT.HAIR_BUN | FEAT.PONYTAIL,
    line: LINE_LONG,
    thick: (u, v, d) => edgeIn(d, 0.0072 + 0.0032 * (1 - sstep(0.08, 0.4, v))),
    aoAt: (u, v, d) => 0.88 + 0.12 * sstep(0.0, 0.07, d),
  });
  // the long mass: an outer surface from the temples to the shoulder blades and an inner one back up, open
  // for the face (wider below, where the hair falls behind the shoulders)
  const outer = [
    // y, rx, rz, cz, half-width of the face opening
    [C[1] + 0.045, R[0] + 0.012, R[2] + 0.01, C[2] + 0.006, 1.05],
    [C[1] - 0.015, R[0] + 0.017, R[2] + 0.012, C[2] + 0.01, 0.95],
    [C[1] - 0.075, 0.09, 0.09, C[2] + 0.02, 1.05],
    [C[1] - 0.14, 0.094, 0.074, C[2] + 0.038, 1.4],
    [C[1] - 0.205, 0.1, 0.058, C[2] + 0.058, 1.62],
    [C[1] - 0.25, 0.096, 0.047, C[2] + 0.066, 1.72],
  ];
  const pick = lod === 0 ? outer : [outer[0], outer[2], outer[3], outer[5]];
  const thick = (k) => 0.016 - 0.009 * (k / (pick.length - 1));
  const rings = [];
  pick.forEach((r, k) => rings.push({ y: r[0], rx: r[1], rz: r[2], cz: r[3], a0: -PI / 2 + r[4], arc: TAU - 2 * r[4], ny: k === pick.length - 1 ? -1 : 0 }));
  for (let k = pick.length - 1; k >= 0; k--) {
    const r = pick[k];
    const t = thick(k);
    rings.push({ y: r[0], rx: r[1] - t, rz: r[2] - t, cz: r[3], a0: -PI / 2 + r[4], arc: TAU - 2 * r[4], inward: true, ao: 0.7, ny: k === pick.length - 1 ? -1 : 0 });
  }
  b.loft({ bone: BONE.HEAD, region: REGION.HAIR, mask: FEAT.HAIR_LONG, segs: lod === 0 ? 14 : 6, arc: 5, rings });
  // ponytail: a band at the back of the crown and a tapering tail
  const tz = C[2] + R[2];
  b.tube({
    bone: BONE.HEAD,
    region: REGION.HAIR,
    mask: FEAT.PONYTAIL,
    segs: lod === 0 ? 6 : 4,
    bulge: 0.5,
    path:
      lod === 0
        ? [
            [0, C[1] + 0.05, tz - 0.012, 0.02],
            [0, C[1] + 0.035, tz + 0.016, 0.024],
            [0, C[1] - 0.01, tz + 0.036, 0.027],
            [0, C[1] - 0.08, tz + 0.046, 0.024],
            [0, C[1] - 0.15, tz + 0.044, 0.017],
            [0, C[1] - 0.2, tz + 0.036, 0.008],
          ]
        : [
            [0, C[1] + 0.045, tz - 0.006, 0.022],
            [0, C[1] - 0.03, tz + 0.04, 0.026],
            [0, C[1] - 0.19, tz + 0.04, 0.01],
          ],
  });
  if (lod === 0) b.ellipsoid({ bone: BONE.HEAD, region: REGION.BROW, mask: FEAT.PONYTAIL, c: [0, C[1] + 0.043, tz + 0.006], r: [0.021, 0.014, 0.017], su: 8, sv: 4 });
  // bun
  b.ellipsoid({ bone: BONE.HEAD, region: REGION.HAIR, mask: FEAT.HAIR_BUN, c: [0, C[1] + 0.068, C[2] + 0.086], r: [0.04, 0.034, 0.037], su: lod === 0 ? 8 : 5, sv: lod === 0 ? 5 : 3 });
}

/** Where the band of the service cap sits (as a fraction of the head from the crown): two fingers above the brows. */
const PEAKED_V = 0.352;
/** Its peak, 32 degrees below the level: short enough to leave the eyes free. */
const PEAK = { len: 0.054, down: 0.53, out: 0.848 };

/** The badge of a service cap, in the middle of the front of the band. */
function capBadge(b, front, mf) {
  const ring = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    ring.push([front[0] + 0.0135 * Math.cos(a), front[1] + 0.023 + 0.017 * Math.sin(a), front[2] - 0.0035]);
  }
  strips(b, { bone: BONE.HEAD, mask: FEAT.PEAKED, region: REGION.GOLD, closed: true, mf, out: () => [0, 0, -1], rows: [{ pts: ring, ao: 0.8 }, { pts: [[front[0], front[1] + 0.025, front[2] - 0.009]] }] });
}

/**
 * The peaked cap of the middle and far levels (18 m and beyond), the silhouette of the close one in a few dozen
 * triangles: the black band round the head a finger above the brows, the crown flaring out wider than the head to
 * a flat top raised at the front (the hat colour: navy, or the cadets' white summer top) and the black peak tipped
 * down over the eyes. Columns start straight ahead, so the peak sits on them.
 */
function peakedFar(b, lod) {
  const C = HC;
  const su = lod === 1 ? 8 : 6;
  const front = (u) => -Math.sin(u * TAU);
  const uAt = (j) => 0.75 + j / su;
  const vb = PEAKED_V;
  // over the hair (the coarse shells sag between their columns: a little more room than the close cap)
  const tb = (u) => 0.0135 - 0.0065 * sstep(0.3, 0.6, front(u));
  const cz = C[2] + 0.004;
  const yTop = headAt(0, vb, tb(0))[1] + 0.04;
  const bot = [];
  const top = [];
  const rim = [];
  for (let j = 0; j < su; j++) {
    const u = uAt(j);
    const p = headAt(u, vb, tb(u));
    bot.push(p);
    top.push([C[0] + (p[0] - C[0]) * 1.07, p[1] + 0.04, cz + (p[2] - cz) * 1.07]);
    const a = u * TAU;
    rim.push([C[0] + 0.12 * Math.cos(a), yTop + 0.034 + 0.014 * front(u), cz + 0.01 + 0.133 * Math.sin(a)]);
  }
  const mf = lod < 2 ? headFem : null;
  const flat = (p) => [p[0] - C[0], 0, p[2] - C[2]];
  const cap = { bone: BONE.HEAD, mask: FEAT.PEAKED, closed: true, mf };
  strips(b, { ...cap, region: REGION.EYE, out: flat, rows: [{ pts: bot, ao: 0.85 }, { pts: top }] });
  strips(b, { ...cap, region: REGION.HAT, out: (p) => [p[0] - C[0], -0.05, p[2] - cz], rows: [{ pts: top, ao: 0.62 }, { pts: rim, ao: 0.85 }] });
  strips(b, { ...cap, region: REGION.HAT, out: () => [0, 1, 0], rows: [{ pts: rim }, { pts: [[C[0], yTop + 0.05, cz + 0.012]] }] });
  if (lod === 1) capBadge(b, bot[0], mf);
  // the peak over the three front columns, its top and its underside
  const root = [];
  const tip = [];
  const under = [];
  for (let k = -1; k <= 1; k++) {
    const p = bot[(k + su) % su];
    const s = k * 0.8;
    let dx = (p[0] - C[0]) * 0.45;
    let dz = (p[2] - C[2]) * 0.45 - 0.06;
    const l = Math.hypot(dx, dz);
    dx /= l;
    dz /= l;
    const L = PEAK.len * Math.sqrt(1 - 0.7 * s * s);
    root.push([p[0], p[1] + 0.003, p[2]]);
    tip.push([p[0] + dx * L * PEAK.out, p[1] + 0.003 - L * PEAK.down, p[2] + dz * L * PEAK.out]);
    under.push([p[0] - dx * 0.002, p[1] - 0.001, p[2] - dz * 0.002]);
  }
  const peak = { bone: BONE.HEAD, mask: FEAT.PEAKED, region: REGION.EYE, mf };
  strips(b, { ...peak, out: () => [0, 1, -0.4], rows: [{ pts: root }, { pts: tip }] });
  strips(b, { ...peak, out: () => [0, -1, 0.3], rows: [{ pts: under, ao: 0.5 }, { pts: tip.map((p) => [p[0], p[1] - 0.004, p[2]]), ao: 0.62 }] });
}

/**
 * The shako of a hussar of 1812 (life.md 6.5; FEAT.SHAKO), close and middle levels: a tall black felt cylinder a
 * little wider at its flat top, set on the head like the service cap, a short lacquered peak and a white plume
 * upright at the front. The cords and the badge are painted (render.js).
 */
function shako(b, lod) {
  const C = HC;
  const su = lod === 0 ? 10 : 6;
  const front = (u) => -Math.sin(u * TAU);
  const uAt = (j) => 0.75 + j / su;
  const vb = PEAKED_V;
  const tb = (u) => (lod === 0 ? 0.0045 + 0.006 * (1 - sstep(0.3, 0.6, front(u))) : 0.0135 - 0.0065 * sstep(0.3, 0.6, front(u)));
  const cz = C[2] + 0.004;
  const bot = [];
  const top = [];
  const tuck = [];
  for (let j = 0; j < su; j++) {
    const u = uAt(j);
    const p = headAt(u, vb, tb(u));
    bot.push(p);
    const a = u * TAU;
    top.push([C[0] + 0.115 * Math.cos(a), p[1] + SHAKO_H, cz + 0.006 + 0.127 * Math.sin(a)]);
    tuck.push(headAt(u, vb + 0.014, 0.0005));
  }
  const mf = headFem;
  const cap = { bone: BONE.HEAD, mask: FEAT.SHAKO, region: REGION.HAT, closed: true, mf };
  const flat = (p) => [p[0] - C[0], 0, p[2] - C[2]];
  if (lod === 0) strips(b, { ...cap, out: flat, rows: [{ pts: tuck, ao: 0.6 }, { pts: bot, ao: 0.8 }] });
  strips(b, { ...cap, out: flat, rows: [{ pts: bot, ao: 0.85 }, { pts: top }] });
  strips(b, { ...cap, out: () => [0, 1, 0], rows: [{ pts: top }, { pts: [[C[0], top[0][1] - 0.006, cz]] }] });
  // the peak over the front columns, its top and its underside
  const root = [];
  const tip = [];
  const under = [];
  const nk = lod === 0 ? 2 : 1;
  for (let k = -nk; k <= nk; k++) {
    const p = headAt(0.75 + (0.15 * k) / nk, vb, tb(0.75) + 0.002);
    const s = (0.85 * k) / nk;
    let dx = (p[0] - C[0]) * 0.45;
    let dz = (p[2] - C[2]) * 0.45 - 0.06;
    const l = Math.hypot(dx, dz);
    dx /= l;
    dz /= l;
    const L = PEAK.len * Math.sqrt(1 - 0.7 * s * s);
    root.push([p[0], p[1] + 0.004, p[2]]);
    tip.push([p[0] + dx * L * PEAK.out, p[1] + 0.004 - L * PEAK.down, p[2] + dz * L * PEAK.out]);
    under.push([p[0] - dx * 0.002, p[1] - 0.001, p[2] - dz * 0.002]);
  }
  const peak = { bone: BONE.HEAD, mask: FEAT.SHAKO, region: REGION.EYE, mf };
  strips(b, { ...peak, out: () => [0, 1, -0.4], rows: [{ pts: root }, { pts: tip }] });
  strips(b, { ...peak, out: () => [0, -1, 0.3], rows: [{ pts: under, ao: 0.5 }, { pts: tip.map((p) => [p[0], p[1] - 0.004, p[2]]), ao: 0.62 }] });
  // the plume, from the top edge at the front
  const [px, py, pz] = top[0];
  const plume = lod === 0 ? [[-0.03, 0.013], [0.05, 0.024], [0.15, 0.021], [0.19, 0.004]] : [[-0.03, 0.02], [0.17, 0.016]];
  b.loft({
    bone: BONE.HEAD,
    region: REGION.WHITE,
    mask: FEAT.SHAKO,
    segs: lod === 0 ? 5 : 3,
    a0: -PI / 2,
    rings: plume.map(([dy, r], k) => ({ y: py + dy, rx: r, rz: r, cx: px, cz: pz - 0.008 - 0.012 * Math.max(0, dy / 0.19), ao: k ? 1 : 0.8 })),
  });
}
/** Height of the shako's wall, metres (its top 20 cm above the brows). */
const SHAKO_H = 0.17;

/**
 * The shell of a raised hood for the middle and the far level: `n` meridians from the rim round the face over the head to
 * the middle of the back, in `rows` steps, so that the edge of the opening is the rim itself; `lined`: with a strip of the
 * dark inside behind it.
 */
function hoodSpun(b, n, rows, c, r, face, deform, lined) {
  const at = (k, s, shrink, out) => {
    const a = (TAU * k) / n;
    const x = (face.ax * Math.cos(a)) / r[0];
    const y = (face.y0 + face.ay * Math.sin(a) - c[1]) / r[1];
    const h = Math.hypot(x, y) || 1;
    // the angle from the middle of the back, and the way out from it
    const th = (PI - Math.asin(Math.min(0.98, h))) * (1 - s);
    const d = [(x / h) * Math.sin(th), (y / h) * Math.sin(th), Math.cos(th)];
    const u = Math.atan2(d[2], d[0]) / TAU;
    const p = [c[0] + (r[0] - shrink) * d[0], c[1] + (r[1] - shrink) * d[1], c[2] + (r[2] - shrink) * d[2]];
    deform(p, d, u < 0 ? u + 1 : u, Math.acos(Math.max(-1, Math.min(1, d[1]))) / PI);
    out.p = p;
    out.d = d;
    return out;
  };
  const o = {};
  b.begin();
  const base = b.count;
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < n; k++) {
      at(k, rows > 2 ? i / rows : 0.42 * i, 0, o);
      b.vert(o.p, o.d, [BONE.HEAD, REGION.TOP, FEAT.HOOD, i ? 1 : 0.8]);
    }
  }
  at(0, 1, 0, o);
  const pole = b.vert(o.p, o.d, [BONE.HEAD, REGION.TOP, FEAT.HOOD, 1]);
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    for (let i = 0; i < rows - 1; i++) b.quad(base + i * n + k, base + i * n + k1, base + (i + 1) * n + k1, base + (i + 1) * n + k);
    b.tri(base + (rows - 1) * n + k, base + (rows - 1) * n + k1, pole);
  }
  b.smooth();
  if (!lined) return;
  b.begin();
  const inner = b.count;
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < n; k++) {
      at(k, i * 0.55, 0.012, o);
      b.vert(o.p, [-o.d[0], -o.d[1], -o.d[2]], [BONE.HEAD, REGION.TOP, FEAT.HOOD, 0.42]);
    }
  }
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    b.quad(inner + n + k, inner + n + k1, inner + k1, inner + k);
  }
  b.smooth();
}

/** Knitted hats, headscarves, caps, hoods (with an inside), the tricorn, the shako and scarves. */
export function hats(b, lod, G, fit) {
  const C = HC;
  const loose = fit ? 0 : 1; // (the ellipsoid is smaller than its hair; the hats of the close heads sit on the skull itself)
  const R = HR;
  const grow = (dr, top = 0.6) => [R[0] + dr, R[1] + dr * top, R[2] + dr];
  const front = (u) => -Math.sin(u * TAU);
  // knitted hat: hugs the skull from the middle of the forehead to the tops of the ears, a turned-up cuff
  // (thicker, with a fold line) at its edge, which sits on the head; a little slack at the crown
  if (lod < 2) {
    headShell(b, lod, {
      fit,
      region: REGION.HAT,
      mask: FEAT.BEANIE,
      line: LINE_BEANIE,
      thick: (u, v, d) => {
        const f = front(u);
        const crown = 0.0075 * (1 - sstep(0.0, 0.3, v)) + 0.0055 * Math.max(0, -f) * (1 - sstep(0.08, 0.34, v));
        const cuff = 0.0038 * (1 - sstep(0.058, 0.07, d));
        return edgeIn(d, 0.0115 + (fit && lod ? 0.004 : 0) + 0.0043 * loose + crown + cuff, -0.006, 0.014);
      },
      cut: -0.006,
      aoAt: (u, v, d) => (d > 0.056 && d < 0.074 ? 0.74 : d < 0.012 ? 0.86 : 1),
    });
  } else {
    const hatLine = (u, v) => v < (front(u) > 0.3 ? 0.4 : 0.5);
    b.ellipsoid({ bone: BONE.HEAD, region: REGION.HAT, mask: FEAT.BEANIE, c: [C[0], C[1] + 0.004, C[2]], r: grow(0.02, 0.9), ...G, keep: hatLine, deform: headDeform });
  }
  // headscarf (elderly women): from a fold low on the forehead over the ears to the nape, where its corner hangs, and
  // tied under the chin (a beanie further away, see render.js); the hair under it is hidden by the shader
  if (lod < 2) {
    const su = lod === 0 ? 16 : 8;
    const ring = (rx, yc, up, down, z, bow) =>
      Array.from({ length: su }, (_, j) => {
        const a = (j / su) * TAU;
        const sa = Math.sin(a);
        return [rx * Math.cos(a), C[1] + yc + (sa > 0 ? up : down) * sa, C[2] + z - bow * (sa > 0 ? sa ** 1.15 : 0.72 * sa * sa)];
      });
    const scarf = { bone: BONE.HEAD, region: REGION.HAT, mask: FEAT.HEADSCARF, mf: headFem };
    const round = (p) => [p[0] - C[0], p[1] - C[1], p[2] - C[2] - 0.02];
    strips(b, {
      ...scarf,
      closed: true,
      out: round,
      rows: [
        { pts: ring(0.05, -0.026, 0.084, 0.076, -0.008, 0.066), ao: 0.5, out: (p) => [-p[0], C[1] - p[1], 0.2] },
        { pts: ring(0.072, -0.026, 0.096, 0.099, -0.036, 0.062), ao: 0.95 },
        { pts: ring(0.085, -0.02, 0.123, 0.112, -0.012, 0.048), ao: 0.9 },
        { pts: ring(0.092, -0.01, 0.138, 0.126, 0.02, 0.0) },
        { pts: ring(0.078, -0.012, 0.112, 0.166, 0.082, -0.004) },
        { pts: [[0, C[1] - 0.02, C[2] + 0.124]], out: () => [0, 0, 1] },
      ],
    });
    // the knot
    if (lod === 0) b.ellipsoid({ bone: BONE.HEAD, region: REGION.HAT, mask: FEAT.HEADSCARF, c: [0, C[1] - 0.134, C[2] - 0.071], r: [0.024, 0.014, 0.014], su: 6, sv: 4 });
  }
  // (the baseball cap is a beanie from the third level on, see render.js; the peaked cap keeps its shape: peakedFar)
  if (lod < 2) {
    const su = lod === 0 ? 16 : 8;
    const FRONT = su * 0.75; // the column straight ahead
    const out = (p) => [p[0] - C[0], p[1] - C[1] + 0.02, p[2] - C[2]];
    const flat = (p) => [p[0] - C[0], 0, p[2] - C[2]];
    // baseball cap: a crown of stiff panels over the hair, on the head's own surface, from a lower edge that sits
    // on the head all round (it tucks under onto the hair: no gap) to the button; the front panels stand a little
    // proud of the forehead. The visor grows out of the edge's front, curved across and tipped down a little
    const lineAt = (u) => lerpTab(LINE_CAP, front(u));
    const tCap = (u, v) => (lod === 0 ? 0.0165 : 0.021) - 0.0075 * (1 - loose) + 0.0035 * (1 - sstep(0.0, 0.25, v)) + 0.0065 * Math.max(0, front(u)) * gs((v - 0.2) / 0.09);
    const crown = [0.4, 0.76, 1].map((s) => {
      const pts = [];
      for (let j = 0; j < su; j++) {
        const u = j / su;
        const v = s * lineAt(u);
        pts.push(headAt(u, v, tCap(u, v), fit));
      }
      return { pts, ao: s === 1 ? 0.86 : 1, out: s === 1 ? flat : out };
    });
    const tuck = [];
    for (let j = 0; j < su; j++) tuck.push(headAt(j / su, lineAt(j / su) + 0.012, 0.001, fit));
    const cap = { bone: BONE.HEAD, region: REGION.HAT, mask: FEAT.CAP, closed: true, out, mf: headFem };
    strips(b, { ...cap, rows: [{ pts: [headAt(0, 0, tCap(0, 0), fit)] }, ...crown, { pts: tuck, ao: 0.6, out: flat }] });
    const edge = crown[crown.length - 1].pts;
    const root = [];
    const tip = [];
    const under = [];
    const nk = lod === 0 ? 3 : 1;
    for (let k = -nk; k <= nk; k++) {
      const p = edge[FRONT + k];
      const s = k / nk;
      // forward and outward from the edge, tipped down 11 degrees; a rounded outline 7.5 cm deep in the middle,
      // the sides bent down
      let dx = (p[0] - C[0]) * 0.6;
      let dz = (p[2] - C[2]) * 0.6 - 0.05;
      const l = Math.hypot(dx, dz);
      dx /= l;
      dz /= l;
      const L = 0.075 * Math.sqrt(1 - 0.72 * s * s);
      root.push(p);
      tip.push([p[0] + dx * L, p[1] - 0.2 * L - 0.011 * s * s, p[2] + dz * L]);
      under.push([p[0] - dx * 0.003, p[1] - 0.004, p[2] - dz * 0.003]);
    }
    visor(b, { root, tip, under, thick: 0.004, arch: 0.002, centre: C, region: REGION.HAT, mask: FEAT.CAP });
  }
  if (lod === 0) {
    const su = 16;
    const FRONT = 12;
    const out = (p) => [p[0] - C[0], p[1] - C[1] + 0.02, p[2] - C[2]];
    const flat = (p) => [p[0] - C[0], 0, p[2] - C[2]];
    // peaked cap (police, naval cadets; FEAT.PEAKED): a level band round the head a finger above the brows, a
    // wall flaring out to a wide oval crown raised at the front, and a black lacquered peak tipped down over
    // the eyes. Band and peak are black, the crown takes the hat colour (the white top of the cadets' summer cap)
    const vb = PEAKED_V;
    const tb = (u) => 0.004 + 0.006 * (1 - sstep(0.3, 0.6, front(u))); // on the skin of the forehead, over the hair elsewhere
    const bot = [];
    const btuck = [];
    for (let j = 0; j < su; j++) {
      bot.push(headAt(j / su, vb, tb(j / su), fit));
      btuck.push(headAt(j / su, vb + 0.014, 0.0005, fit));
    }
    const cz = C[2] + 0.004;
    const top = bot.map((p) => [C[0] + (p[0] - C[0]) * 1.07, p[1] + 0.04, cz + (p[2] - cz) * 1.07]);
    const yTop = top[0][1];
    const rim = [];
    for (let j = 0; j < su; j++) {
      const a = (j / su) * TAU;
      rim.push([C[0] + 0.12 * Math.cos(a), yTop + 0.034 + 0.014 * front(j / su), cz + 0.01 + 0.133 * Math.sin(a)]);
    }
    const peaked = { bone: BONE.HEAD, mask: FEAT.PEAKED, closed: true, out, mf: headFem };
    strips(b, { ...peaked, region: REGION.EYE, out: flat, rows: [{ pts: btuck, ao: 0.7 }, { pts: bot }, { pts: top }] });
    strips(b, { ...peaked, region: REGION.HAT, out: (p) => [p[0] - C[0], -0.05, p[2] - cz], rows: [{ pts: top, ao: 0.62 }, { pts: rim, ao: 0.8 }] });
    strips(b, { ...peaked, region: REGION.HAT, out: () => [0, 1, 0], rows: [{ pts: rim }, { pts: [[C[0], yTop + 0.05, cz + 0.012]] }] });
    capBadge(b, bot[FRONT], headFem);
    const proot = [];
    const ptip = [];
    const punder = [];
    for (let k = -3; k <= 3; k++) {
      const p = bot[FRONT + k];
      const s = k / 3;
      let dx = (p[0] - C[0]) * 0.45;
      let dz = (p[2] - C[2]) * 0.45 - 0.06;
      const l = Math.hypot(dx, dz);
      dx /= l;
      dz /= l;
      const L = PEAK.len * Math.sqrt(1 - 0.7 * s * s);
      proot.push([p[0], p[1] + 0.003, p[2]]);
      ptip.push([p[0] + dx * L * PEAK.out, p[1] + 0.003 - L * PEAK.down, p[2] + dz * L * PEAK.out]);
      punder.push([p[0] - dx * 0.002, p[1], p[2] - dz * 0.002]);
    }
    visor(b, { root: proot, tip: ptip, under: punder, thick: 0.003, arch: 0, centre: C, region: REGION.EYE, mask: FEAT.PEAKED });
  } else peakedFar(b, lod);
  if (lod < 2) shako(b, lod);
  // hood (up): a roomy shell with a peak at the back, closed under the chin (the jacket zipped up to it),
  // open round the face, which a thick rolled rim frames (fur on the coldest days: render.js), and its dark
  // inside; its lower edge flares onto the collar and the shoulders, so no neck shows between hood and coat
  const HO = [C[0], C[1] - 0.006, C[2] + 0.016];
  const HRr = [R[0] + 0.042, R[1] + 0.034, R[2] + 0.04];
  const faceE = { ax: 0.071, ay: 0.094, y0: C[1] - 0.012 };
  const inFace = (u, v, k = 1) => {
    const th = v * PI;
    const ph = u * TAU;
    const nx = Math.sin(th) * Math.cos(ph);
    const ny = Math.cos(th);
    const nz = Math.sin(th) * Math.sin(ph);
    if (-nz < 0.25) return false;
    const x = HRr[0] * nx;
    const y = HO[1] + HRr[1] * ny;
    return (x / (faceE.ax * k)) ** 2 + ((y - faceE.y0) / (faceE.ay * k)) ** 2 < 1;
  };
  const hoodDeform = (s) => (p, n, u, v) => {
    const back = Math.max(0, Math.sin(u * TAU));
    // (room for the chin)
    p[2] -= 0.017 * Math.max(0, -Math.sin(u * TAU)) * gs((v - 0.7) / 0.13);
    // the peak: the crown-back stands up and out
    const pk = back * (1 - sstep(0.12, 0.45, v)) * (1 - sstep(0.0, 0.05, Math.abs(Math.cos(u * TAU)) - 0.75));
    p[1] += 0.012 * pk * s;
    p[2] += 0.02 * pk * s;
    // the flare below the jaw onto the collar
    const fl = sstep(0.66, 1.0, v);
    p[0] += (p[0] - HO[0]) * 0.55 * fl;
    p[2] += (p[2] - HO[2]) * 0.45 * fl * (back > 0 ? 1 : 0.6) + 0.012 * fl * back;
    p[1] -= 0.03 * fl;
  };
  const hoodKeep = (u, v) => !inFace(u, v) && v < 0.97;
  const hsu = 14;
  const hsv = 10;
  // (a coarse globe with cells left out has a ragged opening: farther off the shell is spun from the rim to the back)
  if (lod) hoodSpun(b, lod === 1 ? 12 : 6, lod === 1 ? 4 : 2, HO, lod === 1 ? HRr : HRr.map((q) => q * 1.1), faceE, hoodDeform(1), lod === 1);
  else b.ellipsoid({ bone: BONE.HEAD, region: REGION.TOP, mask: FEAT.HOOD, c: HO, r: HRr, su: hsu, sv: hsv, warp: 0.3, keep: hoodKeep, deform: hoodDeform(1), aoAt: (u, v) => (inFace(u, v, 1.25) ? 0.8 : 1) });
  if (lod === 0) {
    b.ellipsoid({
      bone: BONE.HEAD,
      region: REGION.TOP,
      mask: FEAT.HOOD,
      c: HO,
      r: [HRr[0] - 0.012, HRr[1] - 0.012, HRr[2] - 0.012],
      su: hsu,
      sv: hsv,
      warp: 0.3,
      inward: true,
      // (its sides are seen from the other side past the face)
      keep: (u, v) => hoodKeep(u, v) && v < 0.82 && (inFace(u, v, 1.7) || Math.abs(Math.sin(u * TAU) + 0.2) < 0.45),
      deform: hoodDeform(0.9),
      aoAt: () => 0.42,
    });
  }
  if (lod < 2) {
    // the rolled rim round the face (region ACC: the coat's colour, or fur): a torus along an ellipse in front
    // of the face, its section turned in the plane of the opening (no twisting frame)
    const n = lod === 0 ? 18 : 12;
    const segs = lod === 0 ? 5 : 3;
    const rr = 0.0125;
    b.begin();
    const base = b.count;
    for (let k = 0; k < n; k++) {
      const a = (TAU * k) / n;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = faceE.ax * 1.03 * ca;
      const y = faceE.y0 + faceE.ay * 1.03 * sa;
      const ny = (y - HO[1]) / HRr[1];
      const nx = x / HRr[0];
      const nz = Math.sqrt(Math.max(0.04, 1 - nx * nx - ny * ny));
      // (it follows the shell out over the chin: hoodDeform)
      const z = HO[2] - HRr[2] * nz + 0.006 - (0.017 * nz * gs((Math.acos(Math.max(-1, Math.min(1, ny))) / PI - 0.7) / 0.13)) / Math.hypot(nx, nz);
      // outward in the plane of the face, and forward (-z)
      const ox = ca / faceE.ax;
      const oy = sa / faceE.ay;
      const ol = Math.hypot(ox, oy);
      for (let j = 0; j < segs; j++) {
        const t = (TAU * j) / segs;
        const cr = Math.cos(t);
        const sr = Math.sin(t);
        const dn = [(ox / ol) * cr, (oy / ol) * cr, -sr];
        b.vert([x + dn[0] * rr, y + dn[1] * rr, z + dn[2] * rr], dn, [BONE.HEAD, REGION.ACC, FEAT.HOOD, sr > 0.3 ? 1 : 0.8]);
      }
    }
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      for (let j = 0; j < segs; j++) {
        const j1 = (j + 1) % segs;
        b.quad(base + k * segs + j, base + k * segs + j1, base + k1 * segs + j1, base + k1 * segs + j);
      }
    }
    b.smooth();
  }
  // tricorn of "Peter I": three brims turned up round a low crown, one corner over the forehead
  if (lod < 2) {
    b.loft({
      bone: BONE.HEAD,
      region: REGION.HAT,
      mask: FEAT.TRICORN,
      segs: 3,
      a0: -PI / 2,
      capTop: true,
      rings: [
        { y: C[1] + 0.052, rx: 0.172, rz: 0.172, cz: C[2] },
        { y: C[1] + 0.122, rx: 0.212, rz: 0.212, cz: C[2] },
        ...(lod === 0
          ? [
              { y: C[1] + 0.105, rx: 0.165, rz: 0.165, cz: C[2] },
              { y: C[1] + 0.138, rx: 0.12, rz: 0.12, cz: C[2] },
            ]
          : []),
      ],
    });
  }
  // (its round crown, seen between the brims)
  if (fit && lod === 0) b.ellipsoid({ bone: BONE.HEAD, region: REGION.HAT, mask: FEAT.TRICORN, c: [0, C[1] + 0.06, C[2]], r: [0.09, 0.088, 0.108], su: 12, sv: 6, keep: (u, v) => v < 0.55 });
  if (fit) coachHats(b, lod, C); // (the crowd's own people only: near.js)
  if (lod < 2) {
    // scarf: a thick ring at the base of the neck
    b.loft({
      bone: BONE.HEAD,
      region: REGION.HAT,
      mask: FEAT.SCARF,
      segs: lod === 0 ? 10 : 6,
      capTop: lod === 0,
      capBottom: lod === 0,
      rings: [
        { y: -0.03, rx: 0.09, rz: 0.086, cz: 0.012, ao: 0.85 },
        ...(lod === 0 ? [{ y: 0.005, rx: 0.088, rz: 0.084, cz: 0.01 }] : []),
        { y: lod === 0 ? 0.04 : 0.024, rx: lod === 0 ? 0.08 : 0.084, rz: lod === 0 ? 0.078 : 0.081, cz: 0.008 },
        { y: 0.07, rx: 0.068, rz: 0.066, cz: 0.006, ao: 0.9 },
      ],
    });
    // the scarf's two hanging ends in front, lying on the chest: knitted bands with rounded edges, the longer
    // one over the shorter, a little wider at the fringed end; they come out from under the ring at the neck
    // (begun lower they hung on a padded chest like a board)
    const end = (x0, len, w, th, lift) => {
      const rings = [];
      const nr = lod === 0 ? 5 : 3;
      for (let k = 0; k < nr; k++) {
        const t = k / (nr - 1);
        const y = 0.425 - (len + 0.04) * t;
        const x = x0 * (0.7 + 0.3 * t) + 0.012 * t;
        const pz = onTorso(x, y, -1, 0.006 + lift)[2];
        const m = torsoMorph([x, y, pz]);
        rings.push({ y, rx: (w / 2) * (0.72 + 0.28 * t), rz: th / 2, cx: x, cz: pz - th / 2, sq: 3, f: [0, 0, m[0][2], m[0][0]], h: [0, 0, m[1][2], m[1][0]], ao: k === 0 ? 0.8 : 1 });
      }
      b.loft({ bone: BONE.TORSO, region: REGION.HAT, mask: FEAT.SCARF, segs: lod === 0 ? 6 : 4, rings, capBottom: true, capBulge: 0.2 });
    };
    end(-0.062, 0.15, 0.058, 0.016, 0);
    end(-0.03, 0.22, 0.062, 0.018, 0.012);
  }
}

/** The top hat and the cape that goes with it, the fur hat with its flaps tied up, the flat cloth cap. */
function coachHats(b, lod, C) {
  const near = lod === 0;
  const g = { bone: BONE.HEAD, region: REGION.HAT, segs: near ? 16 : 8, capTop: true };
  const ring = (y, rx, rz, cz = 0, ao = 1) => ({ y: C[1] + y, rx, rz, cz: C[2] + cz, ao });
  // (the crown a little waisted; the brim turned up at the sides is painted by its shade)
  b.loft({
    ...g,
    mask: FEAT.TOPHAT,
    rings: [
      ring(0.05, 0.08, 0.098, 0, 0.5),
      ring(0.046, 0.121, 0.15, 0, 0.7),
      ring(0.053, 0.124, 0.153),
      ring(0.055, 0.09, 0.109, 0, 0.8),
      ...(near ? [ring(0.12, 0.083, 0.101)] : []),
      ring(0.196, 0.092, 0.11),
    ],
  });
  b.loft({
    ...g,
    mask: FEAT.FURHAT,
    rings: [
      ring(0.03, 0.084, 0.1, 0.004, 0.5),
      ring(0.034, 0.105, 0.124, 0.002, 0.8),
      ...(near ? [ring(0.06, 0.115, 0.134, 0), ring(0.1, 0.114, 0.133, 0, 0.9)] : [ring(0.075, 0.115, 0.134)]),
      ring(0.13, 0.1, 0.12, 0.002),
      ...(near ? [ring(0.152, 0.066, 0.082, 0.004)] : []),
    ],
  });
  b.loft({
    ...g,
    mask: FEAT.FLATCAP,
    rings: [
      ring(0.044, 0.081, 0.1, 0, 0.6),
      ring(0.056, 0.092, 0.112, -0.004, 0.9),
      ring(0.082, 0.112, 0.134, -0.012),
      ...(near ? [ring(0.1, 0.104, 0.126, -0.008)] : []),
      ring(0.116, 0.07, 0.088, 0.004),
    ],
  });
  b.ellipsoid({ bone: BONE.HEAD, region: REGION.HAT, mask: FEAT.FLATCAP, c: [0, C[1] + 0.046, C[2] - 0.098], r: [0.068, 0.0075, 0.052], su: near ? 10 : 6, sv: near ? 4 : 3 });
  // the cape: from the collar over the shoulders to the elbows, open below
  b.loft({
    bone: BONE.TORSO,
    region: REGION.TOP,
    mask: FEAT.TOPHAT,
    segs: near ? 18 : 9,
    capBottom: false,
    rings: [
      { y: 0.462, rx: 0.074, rz: 0.07, cz: 0.012, ao: 0.7 },
      { y: 0.436, rx: 0.125, rz: 0.096, cz: 0.01 },
      { y: 0.402, rx: 0.2, rz: 0.122, cz: 0.002 },
      ...(near ? [{ y: 0.35, rx: 0.244, rz: 0.148, cz: -0.008 }] : []),
      { y: 0.27, rx: 0.266, rz: 0.18, cz: -0.02 },
      { y: 0.13, rx: 0.292, rz: 0.222, cz: -0.034, ao: 0.9 },
    ],
  });
}

/** Skirts, dresses and coat tails: a cone from the hips to the knee (length set per instance). */
function skirt(b, lod) {
  const s = SEGS[lod].skirt;
  b.loft({
    bone: BONE.SKIRT,
    region: REGION.SKIRT,
    mask: FEAT.SKIRT,
    segs: s,
    a0: PI / 2,
    capBottom: false,
    rings:
      lod === 0
        ? [
            { y: 0.08, rx: 0.17, rz: 0.112, cz: 0.006, f: [0.018, 0.002, 0], h: [0.045, 0.05, -0.03], sq: 2.2 },
            { y: -0.02, rx: 0.184, rz: 0.126, cz: 0.01, f: [0.024, 0.006, 0.004], h: [0.045, 0.045, -0.01], sq: 2.7 },
            { y: -0.12, rx: 0.19, rz: 0.134, cz: 0.01, f: [0.021, 0.006, 0.002], h: [0.042, 0.042, -0.004], sq: 2.7 },
            { y: -0.22, rx: 0.196, rz: 0.14, cz: 0.01, f: [0.018, 0.006, 0], h: [0.04, 0.04, 0], sq: 2.5 },
            { y: -0.32, rx: 0.201, rz: 0.146, cz: 0.008, f: [0.015, 0.005, 0], h: [0.037, 0.037, 0], sq: 2.3 },
            { y: -0.4, rx: 0.206, rz: 0.151, cz: 0.006, f: [0.012, 0.004, 0], h: [0.035, 0.035, 0], ao: 0.9, sq: 2.2 },
          ]
        : lod === 1
        ? [
            { y: 0.08, rx: 0.17, rz: 0.112, cz: 0.006, f: [0.018, 0.002, 0], h: [0.045, 0.05, -0.03], sq: 2.2 },
            { y: -0.02, rx: 0.184, rz: 0.126, cz: 0.01, f: [0.024, 0.006, 0.004], h: [0.045, 0.045, -0.01], sq: 2.7 },
            { y: -0.2, rx: 0.195, rz: 0.14, cz: 0.01, f: [0.018, 0.006, 0], h: [0.04, 0.04, 0], sq: 2.5 },
            { y: -0.4, rx: 0.205, rz: 0.15, cz: 0.006, f: [0.012, 0.004, 0], h: [0.035, 0.035, 0] },
          ]
        : [
            { y: 0.06, rx: 0.17, rz: 0.11, f: [0.02, 0, 0], h: [0.045, 0.05, 0] },
            { y: -0.4, rx: 0.2, rz: 0.145, h: [0.035, 0.035, 0] },
          ],
  });
}

/**
 * A strap lying on the torso: flat strips between points from `onTorso`, facing away from the body, following its
 * female and heavy shapes.
 */
function ribbon(b, mask, pts, width) {
  // the body's normal at a point: the gradient of the torso's ring function (x/rx(y))^2 + ((z-cz(y))/rz(y))^2, so it
  // tilts up over the shoulder; a point above the ring's outline lies on top of the shoulder
  const F = (x, y, z) => {
    const [rx, rz, cz] = torsoAt(y);
    return (x / rx) ** 2 + ((z - cz) / rz) ** 2;
  };
  const nrm = (p) => {
    if (F(p[0], p[1], p[2]) < 0.9) return [0, 1, 0];
    const e = 0.004;
    const n = [F(p[0] + e, p[1], p[2]) - F(p[0] - e, p[1], p[2]), F(p[0], p[1] + e, p[2]) - F(p[0], p[1] - e, p[2]), F(p[0], p[1], p[2] + e) - F(p[0], p[1], p[2] - e)];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i];
    const q = pts[i + 1];
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(d[0], d[1], d[2]) || 1e-3;
    const ay = d.map((x) => x / len);
    const n0 = nrm(p);
    const n1 = nrm(q);
    let az = [n0[0] + n1[0], n0[1] + n1[1], n0[2] + n1[2]];
    const dp = az[0] * ay[0] + az[1] * ay[1] + az[2] * ay[2];
    az = [az[0] - dp * ay[0], az[1] - dp * ay[1], az[2] - dp * ay[2]];
    const zl = Math.hypot(az[0], az[1], az[2]) || 1;
    az = az.map((x) => x / zl);
    const ax = [ay[1] * az[2] - ay[2] * az[1], ay[2] * az[0] - ay[0] * az[2], ay[0] * az[1] - ay[1] * az[0]];
    b.box({
      bone: BONE.TORSO,
      region: REGION.STRAP,
      mask,
      c: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2],
      s: [width, len + 0.012, 0.004],
      axes: [ax, ay, az],
      skip: [0, 1, 2, 3, 5],
      morph: torsoMorph,
    });
    // smooth normals: each corner takes the body's normal at its end of the piece, so neighbouring pieces meet
    // (the shader lifts straps along the normal, with the cloth under them)
    for (let v = b.count - 4; v < b.count; v++) {
      const k = (b.pos[v * 3] - p[0]) * ay[0] + (b.pos[v * 3 + 1] - p[1]) * ay[1] + (b.pos[v * 3 + 2] - p[2]) * ay[2];
      const n = k < len / 2 ? n0 : n1;
      b.nrm[v * 3] = n[0];
      b.nrm[v * 3 + 1] = n[1];
      b.nrm[v * 3 + 2] = n[2];
    }
  }
}

/** Bags, backpacks, phones, cups, flags. */
export function accessories(b, lod) {
  if (lod === 2) {
    b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.BACKPACK | FEAT.CHILD_BAG, c: [0, 0.22, 0.17], s: [0.26, 0.32, 0.12] });
    b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.CUBE, c: [0, 0.27, 0.33], s: [0.42, 0.42, 0.4] });
    return;
  }
  const near = lod === 0;
  // backpack: a soft rounded body with a front pocket
  const BACK = [0, 0, 0.003];
  const BACKH = [0, 0, 0.016];
  if (near) {
    b.rbox({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.BACKPACK, c: [0, 0.21, 0.18], s: [0.27, 0.34, 0.13], top: [0.9, 0.8], sq: 4, segs: 14, mf: BACK, mh: BACKH });
    b.rbox({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.BACKPACK, c: [0, 0.13, 0.252], s: [0.2, 0.15, 0.04], sq: 4, segs: 10, mf: BACK, mh: BACKH });
    // straps over the shoulders, lying on the body
    for (const sd of [-1, 1]) {
      // ... and from the chest round the side under the arm to the bottom of the pack
      const side = (y) => { const [rx, , cz] = torsoAt(y); return [sd * (rx + 0.006), y, cz]; };
      // (points close together over the shoulder, so the straight pieces follow its curve)
      const over = [0.375, 0.4, 0.416].map((y) => (sd2) => onTorso(sd * (0.105 - (sd2 > 0 ? (0.416 - y) * 0.2 : 0)), y, sd2));
      ribbon(b, FEAT.BACKPACK | FEAT.CHILD_BAG | FEAT.CUBE, [onTorso(sd * 0.085, 0.34, 1), ...over.map((f) => f(1)), onTorso(sd * 0.105), ...over.reverse().map((f) => f(-1)), onTorso(sd * 0.11, 0.34, -1), onTorso(sd * 0.125, 0.29, -1), onTorso(sd * 0.15, 0.25, -1), side(0.22), onTorso(sd * 0.155, 0.15, 1), onTorso(sd * 0.115, 0.075, 1)], 0.036);
    }
  } else {
    b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.BACKPACK, c: [0, 0.21, 0.177], s: [0.27, 0.34, 0.13], top: [0.9, 0.8] });
  }
  // a child's school backpack, smaller and higher
  if (near) b.rbox({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.CHILD_BAG, c: [0, 0.23, 0.17], s: [0.24, 0.26, 0.11], sq: 5, segs: 12, mf: BACK, mh: BACKH });
  else b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.CHILD_BAG, c: [0, 0.23, 0.167], s: [0.24, 0.26, 0.11] });
  // the courier's cube backpack
  if (near) b.rbox({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.CUBE, c: [0, 0.27, 0.332], s: [0.44, 0.44, 0.42], sq: 10, segs: 16, mf: BACK, mh: BACKH });
  else b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.CUBE, c: [0, 0.27, 0.332], s: [0.44, 0.44, 0.42] });
  // shoulder bag on the left hip (clear of the hem, which is wider on women and heavy people), strap across the
  // chest and the back from the right shoulder
  if (near) b.rbox({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.SHOULDERBAG, c: [-0.214, -0.04, -0.01], s: [0.065, 0.2, 0.25], top: [0.9, 0.95], sq: 5, segs: 12, mf: [0, 0, 0, -0.024], mh: [0, 0, 0, -0.05] });
  else b.box({ bone: BONE.TORSO, region: REGION.BAG, mask: FEAT.SHOULDERBAG, c: [-0.214, -0.04, -0.01], s: [0.065, 0.2, 0.25], top: [0.9, 0.95] });
  if (near) {
    const top = onTorso(0.125);
    const tail = (sd) => [top, onTorso(0.122, 0.414, sd), onTorso(0.117, 0.396, sd), onTorso(0.11, 0.37, sd), onTorso(0.06, 0.3, sd), onTorso(0.0, 0.22, sd), onTorso(-0.07, 0.14, sd), onTorso(-0.13, 0.07, sd), onTorso(-0.17, 0.03, sd)];
    ribbon(b, FEAT.SHOULDERBAG, tail(-1), 0.034);
    ribbon(b, FEAT.SHOULDERBAG, tail(1), 0.034);
  }
  // a bag held in the left hand, by its handles: a handbag of about 27 x 21 x 9 cm
  if (near) {
    b.rbox({ bone: BONE.HAND_L, region: REGION.BAG, mask: FEAT.HANDBAG, c: [0, -0.175, 0.0], s: [0.09, 0.21, 0.27], top: [0.85, 0.95], sq: 5, segs: 12 });
    b.tube({
      bone: BONE.HAND_L,
      region: REGION.STRAP,
      mask: FEAT.HANDBAG,
      segs: 5,
      open: true,
      path: [
        [0, -0.075, -0.07, 0.007],
        [0, -0.035, -0.045, 0.007],
        [0, -0.015, 0, 0.007],
        [0, -0.035, 0.045, 0.007],
        [0, -0.075, 0.07, 0.007],
      ],
    });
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
  } else {
    b.box({ bone: BONE.HAND_L, region: REGION.BAG, mask: FEAT.HANDBAG, c: [0, -0.175, 0.0], s: [0.09, 0.21, 0.27], top: [0.85, 0.95] });
    // (without it a photographer at 20 m covers his mouth with both hands)
    if (lod === 1) b.box({ bone: BONE.HAND_R, region: REGION.PHONE, mask: FEAT.PHONE, c: [0.004, -0.1, -0.02], s: [0.012, 0.16, 0.08] });
  }
  // guide's flag on a stick in the right hand, past the fingers (-y), so up when the arm is raised
  b.box({ bone: BONE.HAND_R, region: REGION.WOOD, mask: FEAT.FLAG, c: [0, -0.24, -0.04], s: [0.014, 0.56, 0.014] });
  b.box({ bone: BONE.HAND_R, region: REGION.ACC, mask: FEAT.FLAG, c: [0.0, -0.42, -0.17], s: [0.006, 0.18, 0.25] });
  // broom: a long handle with a bundle of twigs
  if (near) {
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
    a0: PI / 2,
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
  collar(b, lod);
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
    if (pieceShown(fig.info[idx[t] * 4 + 2], flags)) n++;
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
  // canopy: a dome over eight ribs, the cloth drawn in and up between their tips
  const sheet = (yOff, nOf, info, dome) => {
    b.begin();
    const apex = b.vert([0, top + 0.02 + yOff, 0], nOf(0, 1), info);
    const rings = [[], []];
    for (let i = 0; i < gores * 2; i++) {
      const a = (TAU * i) / (gores * 2);
      const rib = i % 2 === 0;
      const c = Math.cos(a);
      const s = Math.sin(a);
      if (dome) rings[0].push(b.vert([R * 0.58 * c, top - 0.07 + yOff, R * 0.58 * s], nOf(c * 0.35, 0.94, s * 0.35), info));
      const r = rib ? R : R * 0.93;
      rings[1].push(b.vert([r * c, top - (rib ? 0.24 : 0.2) + yOff, r * s], nOf(c * 0.7, 0.7, s * 0.7), info));
    }
    for (let i = 0; i < gores * 2; i++) {
      const j = (i + 1) % (gores * 2);
      if (!dome) {
        b.tri(apex, rings[1][i], rings[1][j]);
        continue;
      }
      b.tri(apex, rings[0][i], rings[0][j]);
      b.quad(rings[0][i], rings[1][i], rings[1][j], rings[0][j]);
    }
  };
  sheet(0, (x, y = 0, z = 0) => (y === 1 && z === 0 && x === 0 ? [0, 1, 0] : [x, y, z]), [0, 0, 0, 1], true);
  b.smooth();
  // underside (seen from below, darker: straight from the tip to the edge, hidden under the dome from every other side)
  sheet(-0.005, (x, y = 0, z = 0) => (y === 1 && z === 0 && x === 0 ? [0, -1, 0] : [-x * 0.5, -1, -z * 0.5]), [0, 1, 0, 0.55], false);
  // the tip above the cloth
  b.box({ bone: 0, region: 2, c: [0, top + 0.05, 0], s: [0.012, 0.07, 0.012] });
  // shaft and handle
  b.box({ bone: 0, region: 2, c: [0, top / 2, 0], s: [0.016, top, 0.016] });
  // (the handle: a hand closes round it, render.js "a hand that holds a thing upright")
  b.box({ bone: 0, region: 2, c: [0, -0.05, 0.012], s: [0.024, 0.115, 0.027] });
  return b.finish();
}
