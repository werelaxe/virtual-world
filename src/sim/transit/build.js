/**
 * Procedural geometry of the buses, trolleybuses and trams (catalog.js) as triangle soups, packed into the
 * float textures of the instanced renderer (render.js). Pure and DOM-free: it runs in a worker
 * (`ctx.workers.call('transit.build')`), no three.js.
 *
 * Two batches of part types:
 * - **sections**: one body per section of every model (`SECTION_TYPES`) at three levels of detail. The body is a
 *   rounded box: a plan outline with rounded corners extruded between the skirt and the roof edge (the front
 *   raked back over the windscreen), a rounded roof edge, the roof, wheel arches with liners and wheels (buses),
 *   door openings with a portal (the interior seen through an open door) and door leaves, roof equipment,
 *   mirrors, the trolley pole base. Windows, pillars, lamps, route boards and liveries are not geometry: the
 *   fragment shader paints them from the section coordinates and the type parameters (`sectionParams`).
 * - **parts**: bellows, tram bogie, trolley pole, pantographs and a person at the doors (`PART`), two levels.
 *
 * Vertex layout of a soup: position, normal, `mat` (catalog `MAT`) and `aux`: the axle z of a wheel vertex (the
 * shader spins it about y = wheel radius, z = aux), the signed slide of a door leaf, the swing sign of a limb.
 *
 * ```js
 * const lods = buildSections();        // [{ name, perType: [{ pos, nrm, mat, aux, tris }] }, ...]  near, mid, far
 * const packed = packLod(lods[0]);     // { pos, nrm, width, rows, types, vertices, tris }
 * const params = sectionParams(MODELS[0], 0);   // Float32Array of PARAM_TEXELS * 4 for the shader
 * ```
 */
import { MODELS, SECTION_TYPES, MAT, PART, PART_COUNT, WIRE } from './catalog.js';

/** Texels (vec4) of shader parameters per section type. */
export const PARAM_TEXELS = 11;

/** Levels of detail of the sections. */
export const SECTION_LODS = Object.freeze([
  Object.freeze({ name: 'near', corner: 7, roof: 3, arch: 8, wheel: 14, leaves: true, mirrors: true, chamfer: true }),
  Object.freeze({ name: 'mid', corner: 3, roof: 1, arch: 4, wheel: 8, leaves: true, mirrors: false, chamfer: false }),
  Object.freeze({ name: 'far', box: true }),
]);

/** Levels of detail of the small parts. */
export const PART_LODS = Object.freeze([Object.freeze({ name: 'near', segs: 8 }), Object.freeze({ name: 'mid', segs: 4 })]);

/** Nominal height of the pantograph head above its base (the instance matrix scales it to the wire). */
export const PANTO_HEIGHT = 2.0;

/** Growing triangle soup. */
export class Soup {
  constructor() {
    this.p = [];
    this.n = [];
    this.m = [];
    this.a = [];
  }

  get tris() {
    return this.m.length / 3;
  }

  v(x, y, z, nx, ny, nz, mat, aux = 0) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.m.push(mat);
    this.a.push(aux);
  }

  /**
   * Flat triangle, counter-clockwise seen from the side its normal points to. With `want` (a direction) the
   * winding is turned so that the face looks that way.
   */
  tri(a, b, c, mat, aux = 0, want = null) {
    if (want) {
      const g = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      if (g[0] * want[0] + g[1] * want[1] + g[2] * want[2] < 0) {
        const t = b;
        b = c;
        c = t;
      }
    }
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
    if (l < 1e-12) return;
    nx /= l;
    ny /= l;
    nz /= l;
    this.v(a[0], a[1], a[2], nx, ny, nz, mat, aux);
    this.v(b[0], b[1], b[2], nx, ny, nz, mat, aux);
    this.v(c[0], c[1], c[2], nx, ny, nz, mat, aux);
  }

  /** Flat quad a b c d (counter-clockwise from outside, or turned to face `want`). */
  quad(a, b, c, d, mat, aux = 0, want = null) {
    if (want) {
      const g = cross([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]);
      if (g[0] * want[0] + g[1] * want[1] + g[2] * want[2] < 0) {
        this.tri(a, d, c, mat, aux);
        this.tri(a, c, b, mat, aux);
        return;
      }
    }
    this.tri(a, b, c, mat, aux);
    this.tri(a, c, d, mat, aux);
  }

  /** Quad with a normal per corner (smooth shading across neighbours). */
  quadN(a, na, b, nb, c, nc, d, nd, mat, aux = 0) {
    // skip degenerate quads
    const ux = c[0] - a[0];
    const uy = c[1] - a[1];
    const uz = c[2] - a[2];
    if (ux * ux + uy * uy + uz * uz < 1e-12) return;
    const put = (p, n) => this.v(p[0], p[1], p[2], n[0], n[1], n[2], mat, aux);
    // the winding follows the given normals (counter-clockwise seen from where they point)
    const g = cross([ux, uy, uz], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]);
    const want = [na[0] + nb[0] + nc[0] + nd[0], na[1] + nb[1] + nc[1] + nd[1], na[2] + nb[2] + nc[2] + nd[2]];
    if (g[0] * want[0] + g[1] * want[1] + g[2] * want[2] < 0) {
      put(a, na);
      put(d, nd);
      put(c, nc);
      put(a, na);
      put(c, nc);
      put(b, nb);
      return;
    }
    put(a, na);
    put(b, nb);
    put(c, nc);
    put(a, na);
    put(c, nc);
    put(d, nd);
  }

  /** Axis-aligned box; `skip` lists faces to leave out ('px nx py ny pz nz'). */
  box(x0, y0, z0, x1, y1, z1, mat, skip = '', aux = 0) {
    if (!skip.includes('px')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], mat, aux);
    if (!skip.includes('nx')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], mat, aux);
    if (!skip.includes('py')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], mat, aux);
    if (!skip.includes('ny')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], mat, aux);
    if (!skip.includes('pz')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], mat, aux);
    if (!skip.includes('nz')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], mat, aux);
  }

  /**
   * Cylinder along an axis from `a` to `b` (arrays), radius r, `segs` sides, optional caps.
   * @param {number[]} a @param {number[]} b @param {number} r @param {number} segs
   */
  tube(a, b, r, segs, mat, caps = false, aux = 0, r2 = r) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const t = [dx / len, dy / len, dz / len];
    // a vector not parallel to t
    const h = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cross(t, h));
    const w = cross(t, u);
    const ring = (c, rad, k) => {
      const ang = (k / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const nx = u[0] * ca + w[0] * sa;
      const ny = u[1] * ca + w[1] * sa;
      const nz = u[2] * ca + w[2] * sa;
      return [[c[0] + nx * rad, c[1] + ny * rad, c[2] + nz * rad], [nx, ny, nz]];
    };
    for (let k = 0; k < segs; k++) {
      const [p0, n0] = ring(a, r, k);
      const [p1, n1] = ring(a, r, k + 1);
      const [q0] = ring(b, r2, k);
      const [q1] = ring(b, r2, k + 1);
      this.quadN(p0, n0, q0, n0, q1, n1, p1, n1, mat, aux);
    }
    if (caps) {
      for (let k = 0; k < segs; k++) {
        const [p0] = ring(a, r, k);
        const [p1] = ring(a, r, k + 1);
        this.tri(a, p1, p0, mat, aux, [-t[0], -t[1], -t[2]]);
        const [q0] = ring(b, r2, k);
        const [q1] = ring(b, r2, k + 1);
        this.tri(b, q0, q1, mat, aux, t);
      }
    }
  }

  /** Append another soup. */
  append(o) {
    for (let i = 0; i < o.p.length; i++) this.p.push(o.p[i]);
    for (let i = 0; i < o.n.length; i++) this.n.push(o.n[i]);
    for (let i = 0; i < o.m.length; i++) this.m.push(o.m[i]);
    for (let i = 0; i < o.a.length; i++) this.a.push(o.a[i]);
  }

  /** Typed arrays for transfer. */
  done() {
    return { pos: new Float32Array(this.p), nrm: new Float32Array(this.n), mat: new Float32Array(this.m), aux: new Float32Array(this.a), tris: this.tris };
  }
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* -------------------------------------------------------------------------------------- section numbers */

/** Height of the bottom of the body (skirt) above the road. */
export function bodyBottom(m) {
  if (m.mode === 'tram') return m.floor < 0.5 ? 0.3 : 0.62;
  return 0.3;
}

/** Radius of the rounded roof edge. */
export function roofEdge(m) {
  return m.mode === 'tram' ? 0.26 : 0.2;
}

/** Top of the door openings. */
export function doorTop(m) {
  return Math.min(m.winT + 0.02, m.floor + 2.08);
}

/** The geometry numbers of one section in centred coordinates. */
export function sectionGeom(m, si) {
  const s = m.sections[si];
  const L = s.L;
  const z0 = -L / 2;
  const z1 = L / 2;
  const cab = s.front === 'cab';
  const rearEnd = s.rear === 'rear';
  return {
    L,
    z0,
    z1,
    hw: m.hw,
    H: m.H,
    yb: bodyBottom(m),
    rr: roofEdge(m),
    cab,
    rearEnd,
    rf: cab ? m.nose.r : 0.06,
    rb: rearEnd ? m.tailR : 0.06,
    rake: cab ? m.nose.rake : 0,
    rakeRear: rearEnd ? 0.06 : 0,
    ws: cab ? m.nose.ws : m.winB,
    doors: (s.doors || []).map(([a, b]) => [a + z0, b + z0]),
    axles: (s.axles || []).map((a) => a + z0),
    doorTop: doorTop(m),
  };
}

/**
 * Shader parameters of a section type: `PARAM_TEXELS` vec4 (see render.js `TYPE_GLSL` for the meaning).
 * @returns {Float32Array}
 */
export function sectionParams(m, si) {
  const g = sectionGeom(m, si);
  const s = m.sections[si];
  const out = new Float32Array(PARAM_TEXELS * 4);
  const set = (t, a, b, c, d) => {
    out[t * 4] = a;
    out[t * 4 + 1] = b;
    out[t * 4 + 2] = c;
    out[t * 4 + 3] = d;
  };
  const mode = m.mode === 'bus' ? 0 : m.mode === 'trolleybus' ? 1 : 2;
  set(0, g.L, g.hw, g.H, m.floor);
  set(1, m.winB, m.winT, m.pillar, g.doorTop);
  set(2, g.cab ? 1 : 0, g.rearEnd ? 1 : 0, g.rf, g.rake);
  const n = m.nose;
  set(3, g.ws, n.board[0], n.board[1], n.board[2]);
  set(4, n.lamp[0], n.lamp[1], n.lamp[2], n.lamp[3]);
  set(5, n.round, g.rb, g.yb, mode);
  const d = g.doors;
  const dz = (k, e) => (d[k] ? d[k][e] : 99);
  set(6, dz(0, 0), dz(0, 1), dz(1, 0), dz(1, 1));
  set(7, dz(2, 0), dz(2, 1), dz(3, 0), dz(3, 1));
  // side route board: in the first window behind the first door of the section that has the cab, else none
  const sideBoard = g.cab && d.length ? d[0][1] + 0.12 : 99;
  set(8, sideBoard, si, m.sections.length, g.rr);
  // pillar phase: a pillar just behind the cab window; interior from behind the cab to the rear
  const cabEnd = g.cab ? g.z0 + Math.max(1.3, g.rf + 0.9) : g.z0 + 0.12;
  set(9, g.cab ? g.z0 + 1.0 : g.z0 + 0.45, cabEnd, g.z1 - 0.12, s.pole !== undefined ? s.pole + g.z0 : 99);
  // wheel radius; z of the rear window end of the interior; does the section end in a rear window; mode bits
  set(10, m.rw || 0.47, g.rearEnd ? g.z1 - 0.12 : g.z1 + 1, m.retro ? 1 : 0, m.floor > 0.5 ? 1 : 0);
  return out;
}

/* ------------------------------------------------------------------------------------------- outline */

/**
 * Plan outline of a section: points round the body (front centre, right side front to rear, rear, left side),
 * each `{ x, z, nx, nz, front }` with the outward normal and the weight of the front rake (1 on the front face,
 * 0 on the sides). Side points are inserted at every z in `breaks`.
 */
function outline(g, corner, breaks) {
  const pts = [];
  const { hw, z0, z1, rf, rb } = g;
  const add = (x, z, nx, nz) => pts.push({ x, z, nx, nz, front: Math.max(0, -nz), rear: Math.max(0, nz) });
  const arc = (cx, cz, r, t0, t1, n) => {
    for (let k = 0; k <= n; k++) {
      const t = t0 + ((t1 - t0) * k) / n;
      const nx = Math.sin(t);
      const nz = -Math.cos(t);
      add(cx + r * nx, cz + r * nz, nx, nz);
    }
  };
  const nf = Math.max(1, Math.round(corner * Math.min(1, rf / 0.5 + 0.35)));
  const nb = Math.max(1, Math.round(corner * Math.min(1, rb / 0.5 + 0.35)));
  add(0, z0, 0, -1);
  arc(hw - rf, z0 + rf, rf, 0, Math.PI / 2, nf);
  const right = breaks.filter((z) => z > z0 + rf + 1e-3 && z < z1 - rb - 1e-3).sort((a, b) => a - b);
  for (const z of right) add(hw, z, 1, 0);
  arc(hw - rb, z1 - rb, rb, Math.PI / 2, Math.PI, nb);
  add(0, z1, 0, 1);
  arc(-hw + rb, z1 - rb, rb, Math.PI, (3 * Math.PI) / 2, nb);
  for (let i = right.length - 1; i >= 0; i--) add(-hw, right[i], -1, 0);
  arc(-hw + rf, z0 + rf, rf, (3 * Math.PI) / 2, 2 * Math.PI, nf);
  // drop duplicates
  const out = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q && Math.abs(q.x - p.x) < 1e-4 && Math.abs(q.z - p.z) < 1e-4) continue;
    out.push(p);
  }
  const f = out[0];
  const l = out[out.length - 1];
  if (Math.abs(f.x - l.x) < 1e-4 && Math.abs(f.z - l.z) < 1e-4) out.pop();
  return out;
}

/** Arch of a wheel at axle z: height of the cut at z (below it the side wall is open), or -1 outside. */
function archAt(g, m, z) {
  const R = m.rw + 0.09;
  for (const az of g.axles) {
    const d = z - az;
    if (Math.abs(d) <= R + 1e-6) return m.rw + Math.sqrt(Math.max(0, R * R - d * d));
  }
  return -1;
}

/** Door opening of the right side at z (index), or -1. */
function doorAt(g, z0, z1) {
  for (let k = 0; k < g.doors.length; k++) {
    const d = g.doors[k];
    if (z0 >= d[0] - 1e-6 && z1 <= d[1] + 1e-6) return k;
  }
  return -1;
}

/* ------------------------------------------------------------------------------------------- sections */

/**
 * One section of a model at one level of detail.
 * @param {import('./catalog.js').ModelDef} m @param {number} si @param {Object} lod entry of SECTION_LODS
 * @returns {Soup}
 */
export function buildSection(m, si, lod) {
  const g = sectionGeom(m, si);
  const s = m.sections[si];
  const S = new Soup();
  if (lod.box) {
    buildBox(S, g, m, s);
    return S;
  }
  const { hw, H, yb, rr, z0, z1 } = g;
  const ys = H - rr;

  // side breakpoints: door edges, arch columns, regular steps
  const breaks = [];
  for (const d of g.doors) breaks.push(d[0], d[1]);
  const R = m.rw + 0.09;
  for (const az of g.axles) for (let k = 0; k <= lod.arch; k++) breaks.push(az - R + (2 * R * k) / lod.arch);
  const step = lod.corner > 4 ? 1.6 : 4;
  for (let z = z0 + step; z < z1; z += step) if (!breaks.some((b) => Math.abs(b - z) < 0.3)) breaks.push(z);
  const ol = outline(g, lod.corner, breaks);

  // rows of the wall
  const rows = [yb];
  if (lod.corner > 4) rows.push(0.65, g.ws, (g.ws + ys) / 2, m.winT);
  else rows.push(g.ws);
  rows.push(ys);
  rows.sort((a, b) => a - b);
  for (let i = rows.length - 1; i > 0; i--) if (rows[i] - rows[i - 1] < 0.03) rows.splice(i, 1);
  // the windscreen rake is a shear of the nose: everything ahead of the end of the corner moves back with height,
  // fading out along the first metre of the sides (the leaning A-pillar)
  const wF = (z) => 1 - smooth(z0 + g.rf, z0 + g.rf + 1.1, z);
  const wR = (z) => smooth(z1 - g.rb - 0.8, z1 - g.rb, z);
  const rakeAt = (y, p) => g.rake * wF(p.z) * smooth(g.ws, ys + rr, y) - g.rakeRear * wR(p.z) * smooth(m.winB, ys + rr, y);
  const P = (p, y, inset = 0) => [p.x - p.nx * inset, y, p.z + rakeAt(y, p) - p.nz * inset];
  // normal of the wall at a point: tilted back by the rake
  const N = (p, y) => {
    const dy = 0.02;
    const k = (rakeAt(y + dy, p) - rakeAt(y - dy, p)) / (2 * dy); // dz/dy
    // tangent up: (0, 1, k); horizontal normal (nx, 0, nz); tilt so it is perpendicular to the tangent
    const nx = p.nx;
    const nz = p.nz;
    const ny = -k * nz;
    const l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  };

  const n = ol.length;
  for (let i = 0; i < n; i++) {
    const a = ol[i];
    const b = ol[(i + 1) % n];
    const side = a.nx > 0.99 && b.nx > 0.99 ? 1 : a.nx < -0.99 && b.nx < -0.99 ? -1 : 0;
    let cutA = yb;
    let cutB = yb;
    let door = -1;
    if (side !== 0) {
      const za = Math.min(a.z, b.z);
      const zb = Math.max(a.z, b.z);
      if (side > 0) door = doorAt(g, za, zb);
      if (door >= 0) cutA = cutB = g.doorTop;
      else {
        const ha = archAt(g, m, a.z);
        const hb = archAt(g, m, b.z);
        if (ha > 0 && hb > 0) {
          cutA = ha;
          cutB = hb;
        }
      }
    }
    // the end of a joint is a dark frame: only its rim shows round the bellows
    const endFace = (a.front > 0.7 && b.front > 0.7 && !g.cab) || (a.rear > 0.7 && b.rear > 0.7 && !g.rearEnd);
    const mat = endFace ? MAT.END : MAT.BODY;
    for (let r = 0; r < rows.length - 1; r++) {
      const y0 = rows[r];
      const y1 = rows[r + 1];
      if (y1 <= Math.min(cutA, cutB) + 1e-4) continue;
      const ya = Math.min(y1, Math.max(y0, cutA));
      const yb2 = Math.min(y1, Math.max(y0, cutB));
      if (ya >= y1 && yb2 >= y1) continue;
      S.quadN(P(a, ya), N(a, ya), P(b, yb2), N(b, yb2), P(b, y1), N(b, y1), P(a, y1), N(a, y1), mat);
    }
  }

  // roof edge and roof
  const rings = [];
  for (let k = 0; k <= lod.roof; k++) {
    const phi = (k / lod.roof) * (Math.PI / 2);
    rings.push({ inset: rr * (1 - Math.cos(phi)), y: ys + rr * Math.sin(phi), up: Math.sin(phi), out: Math.cos(phi) });
  }
  const rakeTop = (p) => rakeAt(ys + rr, p);
  for (let k = 0; k < rings.length - 1; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    for (let i = 0; i < n; i++) {
      const a = ol[i];
      const b = ol[(i + 1) % n];
      const pa0 = [a.x - a.nx * r0.inset, r0.y, a.z + (k === 0 ? rakeAt(ys, a) : rakeTop(a)) - a.nz * r0.inset];
      const pb0 = [b.x - b.nx * r0.inset, r0.y, b.z + (k === 0 ? rakeAt(ys, b) : rakeTop(b)) - b.nz * r0.inset];
      const pa1 = [a.x - a.nx * r1.inset, r1.y, a.z + rakeTop(a) - a.nz * r1.inset];
      const pb1 = [b.x - b.nx * r1.inset, r1.y, b.z + rakeTop(b) - b.nz * r1.inset];
      // where the inset is larger than a tight corner the inner edge turns over: collapse it to a point
      if ((pb1[0] - pa1[0]) * (pb0[0] - pa0[0]) + (pb1[2] - pa1[2]) * (pb0[2] - pa0[2]) < 0) {
        pa1[0] = pb1[0] = (pa1[0] + pb1[0]) / 2;
        pa1[2] = pb1[2] = (pa1[2] + pb1[2]) / 2;
      }
      const na0 = [a.nx * r0.out, r0.up, a.nz * r0.out];
      const nb0 = [b.nx * r0.out, r0.up, b.nz * r0.out];
      const na1 = [a.nx * r1.out, r1.up, a.nz * r1.out];
      const nb1 = [b.nx * r1.out, r1.up, b.nz * r1.out];
      S.quadN(pa0, na0, pb0, nb0, pb1, nb1, pa1, na1, MAT.BODY);
    }
  }
  // roof top: a fan from the centre
  const top = rings[rings.length - 1];
  const zc = (z0 + z1) / 2 + g.rake * 0.5;
  for (let i = 0; i < n; i++) {
    const a = ol[i];
    const b = ol[(i + 1) % n];
    const pa = [a.x - a.nx * top.inset, H, a.z + rakeTop(a) - a.nz * top.inset];
    const pb = [b.x - b.nx * top.inset, H, b.z + rakeTop(b) - b.nz * top.inset];
    S.tri([0, H, zc], pb, pa, MAT.BODY, 0, [0, 1, 0]);
  }
  // underside
  for (let i = 0; i < n; i++) {
    const a = ol[i];
    const b = ol[(i + 1) % n];
    S.tri([0, yb, (z0 + z1) / 2], [a.x, yb, a.z + rakeAt(yb, a)], [b.x, yb, b.z + rakeAt(yb, b)], MAT.UNDER, 0, [0, -1, 0]);
  }

  // door portals and leaves (right side)
  for (let k = 0; k < g.doors.length; k++) {
    const [d0, d1] = g.doors[k];
    const yt = g.doorTop;
    const fy = Math.max(yb, m.floor - 0.02);
    // the interior seen through the opening; the step below the floor of a high-floor car
    S.quad([hw - 0.03, yb, d1], [hw - 0.03, yb, d0], [hw - 0.03, yt, d0], [hw - 0.03, yt, d1], MAT.PORTAL, 0, [1, 0, 0]);
    if (fy > yb + 0.1) S.quad([hw - 0.02, yb, d1], [hw - 0.02, yb, d0], [hw - 0.02, fy, d0], [hw - 0.02, fy, d1], MAT.TRIM, 0, [1, 0, 0]);
    // jambs and lintel (dark rubber)
    S.quad([hw, yb, d0], [hw - 0.03, yb, d0], [hw - 0.03, yt, d0], [hw, yt, d0], MAT.TRIM, 0, [0, 0, 1]);
    S.quad([hw - 0.03, yb, d1], [hw, yb, d1], [hw, yt, d1], [hw - 0.03, yt, d1], MAT.TRIM, 0, [0, 0, -1]);
    S.quad([hw - 0.03, yt, d0], [hw - 0.03, yt, d1], [hw, yt, d1], [hw, yt, d0], MAT.TRIM, 0, [0, -1, 0]);
    if (lod.leaves) {
      const w = d1 - d0;
      const double = w > 0.95;
      const leaves = double ? [[d0, d0 + w / 2, -1], [d0 + w / 2, d1, 1]] : [[d0, d1, 1]];
      for (const [a0, a1, dir] of leaves) {
        const slide = dir * (a1 - a0 - 0.04);
        const x0 = hw - 0.015;
        const x1 = hw + 0.018;
        const ya = yb + 0.03;
        const yt2 = yt - 0.025;
        const za = a0 + 0.012;
        const zb = a1 - 0.012;
        if (lod.chamfer) S.box(x0, ya, za, x1, yt2, zb, MAT.DOOR, 'nx', slide);
        else S.quad([x1, ya, zb], [x1, ya, za], [x1, yt2, za], [x1, yt2, zb], MAT.DOOR, slide, [1, 0, 0]);
      }
    }
  }

  // wheel arches (liners) and wheels
  for (const az of g.axles) {
    for (const sx of [1, -1]) {
      const segs = lod.arch;
      const xo = sx * hw;
      const xi = sx * (hw - 0.42);
      const pts = [];
      for (let k = 0; k <= segs; k++) {
        const t = Math.PI - (Math.PI * k) / segs;
        pts.push([az + R * Math.cos(t), m.rw + R * Math.sin(t)]);
      }
      // the arch opens down to the skirt: extend the ends
      pts[0][1] = Math.min(pts[0][1], yb);
      pts[segs][1] = Math.min(pts[segs][1], yb);
      for (let k = 0; k < segs; k++) {
        const [za, ya] = pts[k];
        const [zb, yb2] = pts[k + 1];
        // the liner faces the wheel
        const want = [0, m.rw - (ya + yb2) / 2, az - (za + zb) / 2];
        S.quad([xo, ya, za], [xi, ya, za], [xi, yb2, zb], [xo, yb2, zb], MAT.TRIM, 0, want);
      }
      // the back plate of the wheel well
      const zA = az - R;
      const zB = az + R;
      const yt = m.rw + R;
      S.quad([xi, 0.2, zB], [xi, 0.2, zA], [xi, yt, zA], [xi, yt, zB], MAT.UNDER, 0, [sx, 0, 0]);
      // the wheel: tyre and rim facing out; twin tyres on the rear axles of buses
      const rear = az > (z0 + z1) / 2;
      const width = rear && m.mode !== 'tram' ? 0.5 : 0.3;
      const xOut = sx * (hw - 0.07);
      const xIn = sx * (hw - 0.07 - width);
      wheel(S, xOut, xIn, m.rw, az, lod.wheel, sx);
    }
  }

  // roof equipment
  const roof = s.roof || [];
  for (let k = 0; k + 4 < roof.length; k += 5) {
    const [a, b, w, h, painted] = roof.slice(k, k + 5);
    roofBox(S, a + z0, b + z0, w, H - 0.02, h, painted ? MAT.ROOFBOX : MAT.METAL, lod.chamfer);
  }
  // trolley pole base, pole hooks at the rear
  if (s.pole !== undefined) {
    const pz = s.pole + z0;
    roofBox(S, pz - 0.5, pz + 0.5, 0.46, H + (m.mode === 'trolleybus' ? 0.3 : 0), 0.16, MAT.METAL, lod.chamfer);
    if (lod.mirrors) for (const sx of [-0.31, 0.31]) S.box(sx - 0.04, H + 0.3, z1 - 0.9, sx + 0.04, H + 0.55, z1 - 0.8, MAT.METAL);
  }
  // pantograph base insulators
  if (s.panto) {
    const pz = (z0 + z1) / 2;
    for (const [dx, dz] of [[-0.5, -0.45], [0.5, -0.45], [-0.5, 0.45], [0.5, 0.45]]) S.box(dx - 0.06, H - 0.02, pz + dz - 0.06, dx + 0.06, H + 0.2, pz + dz + 0.06, MAT.METAL, 'ny');
  }

  // mirrors ("ears") at the front corners of buses and trolleybuses; small camera arms on new trams
  if (lod.mirrors && g.cab) {
    for (const sx of [1, -1]) {
      if (m.mode === 'tram') {
        S.box(sx > 0 ? hw - 0.02 : -hw - 0.22, 2.18, z0 + g.rf * 0.6 + 0.2, sx > 0 ? hw + 0.22 : -hw + 0.02, 2.24, z0 + g.rf * 0.6 + 0.26, MAT.TRIM);
        S.box(sx > 0 ? hw + 0.14 : -hw - 0.24, 2.02, z0 + g.rf * 0.6 + 0.16, sx > 0 ? hw + 0.24 : -hw - 0.14, 2.26, z0 + g.rf * 0.6 + 0.3, MAT.TRIM);
      } else {
        const zA = z0 + g.rake * 0.4 + 0.05;
        // arm forward and out from the roof corner, head hanging down in front of the windscreen corner
        S.box(sx > 0 ? hw - 0.25 : -hw + 0.05, H - 0.32, zA - 0.42, sx > 0 ? hw - 0.05 : -hw + 0.25, H - 0.27, zA, MAT.TRIM);
        S.box(sx > 0 ? hw - 0.15 : -hw - 0.02, H - 0.32, zA - 0.46, sx > 0 ? hw + 0.02 : -hw + 0.15, H - 0.28, zA - 0.38, MAT.TRIM);
        S.box(sx > 0 ? hw - 0.05 : -hw - 0.17, H - 0.86, zA - 0.5, sx > 0 ? hw + 0.17 : -hw + 0.05, H - 0.32, zA - 0.4, MAT.TRIM);
      }
    }
  }
  return S;
}

/** A tyre with its rim: an outer face at `xOut`, the tread to `xIn`. */
function wheel(S, xOut, xIn, r, z, segs, sx) {
  const yc = r;
  const pts = [];
  for (let k = 0; k <= segs; k++) {
    const t = (k / segs) * Math.PI * 2;
    pts.push([Math.cos(t), Math.sin(t)]);
  }
  for (let k = 0; k < segs; k++) {
    const [c0, s0] = pts[k];
    const [c1, s1] = pts[k + 1];
    const a = [xOut, yc + r * s0, z + r * c0];
    const b = [xOut, yc + r * s1, z + r * c1];
    const c = [xIn, yc + r * s1, z + r * c1];
    const d = [xIn, yc + r * s0, z + r * c0];
    // tread
    S.quadN(a, [0, s0, c0], d, [0, s0, c0], c, [0, s1, c1], b, [0, s1, c1], MAT.TYRE, z);
    // outer sidewall ring and the rim, dished in
    const ri = r * 0.62;
    const e = [xOut, yc + ri * s0, z + ri * c0];
    const f = [xOut, yc + ri * s1, z + ri * c1];
    const cen = [xOut - sx * 0.04, yc, z];
    S.quad(a, b, f, e, MAT.TYRE, z, [sx, 0, 0]);
    S.tri(e, f, cen, MAT.RIM, z, [sx, 0, 0]);
  }
}

/** A box on the roof with chamfered top edges. */
function roofBox(S, za, zb, w, y0, h, mat, chamfer) {
  if (!chamfer) {
    S.box(-w, y0, za, w, y0 + h, zb, mat, 'ny');
    return;
  }
  const c = Math.min(0.1, h * 0.4);
  const y1 = y0 + h;
  // sides (the ends lean in to meet the chamfers)
  S.quad([w, y0, zb], [w, y0, za], [w, y1 - c, za + c], [w, y1 - c, zb - c], mat, 0, [1, 0, 0]);
  S.quad([-w, y0, za], [-w, y0, zb], [-w, y1 - c, zb - c], [-w, y1 - c, za + c], mat, 0, [-1, 0, 0]);
  S.quad([-w, y0, za], [-w, y1 - c, za + c], [w, y1 - c, za + c], [w, y0, za], mat, 0, [0, 0, -1]);
  S.quad([w, y0, zb], [w, y1 - c, zb - c], [-w, y1 - c, zb - c], [-w, y0, zb], mat, 0, [0, 0, 1]);
  // chamfers and top
  S.quad([w, y1 - c, zb - c], [w, y1 - c, za + c], [w - c, y1, za + c], [w - c, y1, zb - c], mat, 0, [1, 1, 0]);
  S.quad([-w, y1 - c, za + c], [-w, y1 - c, zb - c], [-w + c, y1, zb - c], [-w + c, y1, za + c], mat, 0, [-1, 1, 0]);
  S.quad([-w, y1 - c, za + c], [-w + c, y1, za + c], [w - c, y1, za + c], [w, y1 - c, za + c], mat, 0, [0, 1, -1]);
  S.quad([w, y1 - c, zb - c], [w - c, y1, zb - c], [-w + c, y1, zb - c], [-w, y1 - c, zb - c], mat, 0, [0, 1, 1]);
  S.quad([-w + c, y1, zb - c], [w - c, y1, zb - c], [w - c, y1, za + c], [-w + c, y1, za + c], mat, 0, [0, 1, 0]);
}

/** The far level: a box with bevelled vertical corners and the roof equipment as one block. */
function buildBox(S, g, m, s) {
  const { hw, H, yb, z0, z1 } = g;
  const c = Math.min(0.5, g.rf * 0.6 + 0.05);
  const k = g.rake;
  const pts = [
    [hw - c, z0],
    [hw, z0 + c],
    [hw, z1 - 0.1],
    [hw - 0.1, z1],
    [-hw + 0.1, z1],
    [-hw, z1 - 0.1],
    [-hw, z0 + c],
    [-hw + c, z0],
  ];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const ka = a[1] < z0 + c + 0.01 ? k : 0;
    const kb = b[1] < z0 + c + 0.01 ? k : 0;
    const mx = (a[0] + b[0]) / 2;
    const mz = (a[1] + b[1]) / 2 - (z0 + z1) / 2;
    S.quad([a[0], yb, a[1]], [b[0], yb, b[1]], [b[0], H, b[1] + kb], [a[0], H, a[1] + ka], MAT.BODY, 0, [mx, 0, mz]);
  }
  for (let i = 1; i < n - 1; i++) {
    const a = pts[0];
    const b = pts[i];
    const d = pts[i + 1];
    const ka = k;
    const kb = b[1] < z0 + c + 0.01 ? k : 0;
    const kd = d[1] < z0 + c + 0.01 ? k : 0;
    S.tri([a[0], H, a[1] + ka], [d[0], H, d[1] + kd], [b[0], H, b[1] + kb], MAT.BODY, 0, [0, 1, 0]);
  }
  const roof = s.roof || [];
  if (roof.length >= 5) {
    let a = Infinity;
    let b = -Infinity;
    let h = 0;
    for (let q = 0; q + 4 < roof.length; q += 5) {
      a = Math.min(a, roof[q]);
      b = Math.max(b, roof[q + 1]);
      h = Math.max(h, roof[q + 3]);
    }
    S.box(-0.85, H - 0.02, a + z0, 0.85, H + h * 0.9, b + z0, roof[4] ? MAT.ROOFBOX : MAT.METAL, 'ny');
  }
}

/* ------------------------------------------------------------------------------------------ small parts */

/**
 * The bellows of a joint, local z from -len/2 to +len/2 round the pivot (the vertex shader bends it).
 * `aux` holds nothing; the shader uses the vertex z.
 */
function buildBellows(S, m, segs, low) {
  const hw = m.hw - 0.08;
  const y0 = bodyBottom(m) + 0.06;
  const y1 = m.H - 0.1;
  const len = m.gap + 0.5;
  const nz = low ? 2 : 8;
  const r = 0.16;
  // cross-section: rounded rectangle, half (right) mirrored
  const cs = [];
  const nc = low ? 1 : 3;
  cs.push([hw, y0, 1, 0]);
  for (let k = 0; k <= nc; k++) {
    const t = (k / nc) * (Math.PI / 2);
    cs.push([hw - r + r * Math.cos(t), y1 - r + r * Math.sin(t), Math.cos(t), Math.sin(t)]);
  }
  cs.push([0, y1, 0, 1]);
  const full = [...cs, ...cs.slice(0, -1).reverse().map(([x, y, nx, ny]) => [-x, y, -nx, ny])];
  for (let j = 0; j < nz; j++) {
    const za = -len / 2 + (len * j) / nz;
    const zb = -len / 2 + (len * (j + 1)) / nz;
    for (let i = 0; i < full.length - 1; i++) {
      const [xa, ya, nxa, nya] = full[i];
      const [xb, yb, nxb, nyb] = full[i + 1];
      // counter-clockwise from outside: walking the section from right-bottom over the top to left-bottom
      S.quadN([xa, ya, zb], [nxa, nya, 0], [xa, ya, za], [nxa, nya, 0], [xb, yb, za], [nxb, nyb, 0], [xb, yb, zb], [nxb, nyb, 0], MAT.BELLOWS);
    }
  }
  // floor plate under the joint
  S.box(-hw + 0.1, y0 - 0.05, -len / 2, hw - 0.1, y0, len / 2, MAT.UNDER, 'py');
}

/** A tram bogie centred at its pivot: frame, four wheels on the 1524 mm gauge, axle boxes, track brakes. */
function buildBogie(S, segs) {
  const g = 0.762 + 0.035;
  const r = 0.33;
  const wb = 1.9;
  for (const sx of [1, -1]) {
    // side frame
    S.box(sx > 0 ? 0.86 : -1.0, 0.3, -1.25, sx > 0 ? 1.0 : -0.86, 0.62, 1.25, MAT.METAL);
    // axle boxes and springs
    for (const z of [-wb / 2, wb / 2]) S.box(sx > 0 ? 0.84 : -1.04, 0.22, z - 0.18, sx > 0 ? 1.04 : -0.84, 0.46, z + 0.18, MAT.UNDER);
    // magnetic track brake between the wheels
    S.box(sx * g - 0.06, 0.06, -0.55, sx * g + 0.06, 0.2, 0.55, MAT.UNDER);
    for (const z of [-wb / 2, wb / 2]) {
      const xo = sx * (g + 0.07);
      const xi = sx * (g - 0.06);
      wheelSteel(S, xo, xi, r, z, segs, sx);
    }
  }
  // cross beam and axles
  S.box(-0.9, 0.42, -0.25, 0.9, 0.62, 0.25, MAT.METAL);
  for (const z of [-wb / 2, wb / 2]) S.tube([-0.8, r, z], [0.8, r, z], 0.07, Math.max(3, segs >> 1), MAT.UNDER);
}

function wheelSteel(S, xo, xi, r, z, segs, sx) {
  for (let k = 0; k < segs; k++) {
    const t0 = (k / segs) * Math.PI * 2;
    const t1 = ((k + 1) / segs) * Math.PI * 2;
    const a = [xo, r + r * Math.sin(t0), z + r * Math.cos(t0)];
    const b = [xo, r + r * Math.sin(t1), z + r * Math.cos(t1)];
    const c = [xi, r + r * Math.sin(t1), z + r * Math.cos(t1)];
    const d = [xi, r + r * Math.sin(t0), z + r * Math.cos(t0)];
    const n0 = [0, Math.sin(t0), Math.cos(t0)];
    const n1 = [0, Math.sin(t1), Math.cos(t1)];
    S.quadN(a, n0, d, n0, c, n1, b, n1, MAT.STEEL, z);
    S.tri(a, b, [xo, r, z], MAT.STEEL, z, [sx, 0, 0]);
  }
}

/** A trolley pole from the origin along +z, `WIRE.poleLength` long, with the spring base and the shoe. */
function buildPole(S, segs) {
  const L = WIRE.poleLength;
  S.tube([0, 0, -0.15], [0, 0, 0.45], 0.06, segs, MAT.METAL, true);
  S.tube([0, 0, 0.3], [0, 0, L - 0.1], 0.028, segs, MAT.POLE, false, 0, 0.02);
  // the shoe on the wire: a short block with a groove, the head on top of the pole
  S.box(-0.03, -0.02, L - 0.14, 0.03, 0.05, L + 0.06, MAT.METAL);
}

/**
 * Single-arm pantograph (modern cars) or diamond frame (older): base at the origin, head at y = PANTO_HEIGHT
 * (the instance matrix scales y to reach the wire).
 */
function buildPanto(S, segs, diamond) {
  const h = PANTO_HEIGHT;
  const t = Math.max(3, segs >> 1);
  S.box(-0.45, 0, -0.5, 0.45, 0.12, 0.5, MAT.METAL);
  if (diamond) {
    for (const sx of [-0.55, 0.55]) {
      S.tube([sx, 0.12, -0.45], [sx * 0.7, h * 0.5, 0], 0.025, t, MAT.METAL);
      S.tube([sx, 0.12, 0.45], [sx * 0.7, h * 0.5, 0], 0.025, t, MAT.METAL);
      S.tube([sx * 0.7, h * 0.5, 0], [sx * 0.5, h - 0.05, -0.35], 0.022, t, MAT.METAL);
      S.tube([sx * 0.7, h * 0.5, 0], [sx * 0.5, h - 0.05, 0.35], 0.022, t, MAT.METAL);
    }
  } else {
    // lower arm from the hinge at the rear to the knee, upper arm forward to the head
    const knee = [0, h * 0.56, -0.65];
    for (const sx of [-0.22, 0.22]) S.tube([sx, 0.12, 0.45], [sx * 0.4, knee[1], knee[2]], 0.035, t, MAT.METAL);
    S.tube([0, 0.15, 0.35], [0, h * 0.3, -0.25], 0.02, t, MAT.METAL);
    S.tube([0, knee[1], knee[2]], [0, h - 0.06, 0.05], 0.03, t, MAT.METAL);
  }
  // the head: a bar across with two carbon strips and horns
  S.box(-0.82, h - 0.08, -0.06, 0.82, h - 0.02, 0.06, MAT.METAL);
  for (const z of [-0.12, 0.12]) S.box(-0.62, h - 0.02, z - 0.03, 0.62, h + 0.02, z + 0.03, MAT.TRIM);
  for (const sx of [-1, 1]) S.box(sx * 0.82 - 0.03, h - 0.12, -0.04, sx * 0.82 + 0.03, h - 0.02, 0.04, MAT.METAL);
}

/**
 * A person 1.72 m tall facing -Z, feet at the origin. Leg vertices carry aux = +1 (right) / -1 (left), arms
 * +2 / -2, so that the vertex shader swings them (render.js).
 */
function buildFigure(S, segs) {
  const lowPoly = segs < 6;
  // legs: hip at 0.88
  for (const sx of [1, -1]) {
    const x = sx * 0.1;
    S.box(x - 0.07, 0.0, -0.08, x + 0.07, 0.9, 0.08, MAT.FIGURE, 'py', sx);
    S.box(x - 0.06, 0.0, -0.17, x + 0.06, 0.08, 0.08, MAT.TRIM, 'py', sx);
  }
  // body (coat), shoulders, arms
  S.box(-0.2, 0.86, -0.12, 0.2, 1.42, 0.12, MAT.FIGURE);
  S.box(-0.17, 1.42, -0.1, 0.17, 1.5, 0.1, MAT.FIGURE);
  for (const sx of [1, -1]) S.box(sx > 0 ? 0.2 : -0.28, 0.82, -0.06, sx > 0 ? 0.28 : -0.2, 1.46, 0.06, MAT.FIGURE, '', sx * 2);
  // neck and head
  S.box(-0.05, 1.48, -0.05, 0.05, 1.55, 0.05, MAT.SKIN);
  if (lowPoly) S.box(-0.09, 1.54, -0.1, 0.09, 1.72, 0.1, MAT.SKIN);
  else {
    S.tube([0, 1.54, 0], [0, 1.7, 0], 0.095, segs, MAT.SKIN, true, 0, 0.085);
    // hair or hat
    S.tube([0, 1.66, 0.01], [0, 1.74, 0.01], 0.1, segs, MAT.TRIM, true, 0, 0.07);
  }
}

/**
 * Every small part at one level of detail.
 * @param {Object} lod entry of PART_LODS
 * @returns {Soup[]} indexed by `PART`
 */
export function buildParts(lod) {
  const out = [];
  // the bellows are sized for the tallest model of each kind; a section's body covers the rest
  const tramRef = MODELS.find((m) => m.id === 'vityaz');
  const busRef = MODELS.find((m) => m.id === 'liaz6213');
  for (let p = 0; p < PART_COUNT; p++) {
    const S = new Soup();
    if (p === PART.BELLOWS) buildBellows(S, tramRef, lod.segs, lod.segs < 6);
    else if (p === PART.BELLOWS_LOW) buildBellows(S, busRef, lod.segs, lod.segs < 6);
    else if (p === PART.BOGIE) buildBogie(S, lod.segs + 2);
    else if (p === PART.POLE) buildPole(S, Math.max(3, lod.segs - 2));
    else if (p === PART.PANTO) buildPanto(S, lod.segs, false);
    else if (p === PART.PANTO_DIAMOND) buildPanto(S, lod.segs, true);
    else if (p === PART.FIGURE) buildFigure(S, lod.segs);
    out.push(S);
  }
  return out;
}

/** Every section type at every level: `[{ name, perType: [soupArrays] }]`, near first. */
export function buildSections() {
  return SECTION_LODS.map((lod) => ({
    name: lod.name,
    perType: SECTION_TYPES.map((t) => buildSection(MODELS[t.model], t.section, lod).done()),
  }));
}

/** Every small part at both levels. */
export function buildAllParts() {
  return PART_LODS.map((lod) => ({ name: lod.name, perType: buildParts(lod).map((s) => s.done()) }));
}

/**
 * Pack one level into float textures: row-major, `width` texels a row, `rows` rows per type, types stacked.
 * pos = (x, y, z, mat), nrm = (nx, ny, nz, aux). Types with fewer vertices are padded with degenerate ones.
 * @param {{name: string, perType: Array<{pos: Float32Array, nrm: Float32Array, mat: Float32Array, aux: Float32Array, tris: number}>}} lod
 * @param {number} [width]
 */
export function packLod(lod, width = 1024) {
  let maxV = 0;
  for (const t of lod.perType) maxV = Math.max(maxV, t.mat.length);
  maxV = Math.max(3, Math.ceil(maxV / 3) * 3);
  const w = Math.min(width, maxV);
  const rows = Math.ceil(maxV / w);
  const types = lod.perType.length;
  const pos = new Float32Array(w * rows * types * 4);
  const nrm = new Float32Array(w * rows * types * 4);
  const tris = [];
  for (let t = 0; t < types; t++) {
    const s = lod.perType[t];
    const base = t * w * rows * 4;
    const nv = s.mat.length;
    tris.push(nv / 3);
    for (let v = 0; v < nv; v++) {
      const o = base + v * 4;
      pos[o] = s.pos[v * 3];
      pos[o + 1] = s.pos[v * 3 + 1];
      pos[o + 2] = s.pos[v * 3 + 2];
      pos[o + 3] = s.mat[v];
      nrm[o] = s.nrm[v * 3];
      nrm[o + 1] = s.nrm[v * 3 + 1];
      nrm[o + 2] = s.nrm[v * 3 + 2];
      nrm[o + 3] = s.aux[v];
    }
    // padding: degenerate triangles at the origin (all zero) with an impossible material
    for (let v = nv; v < maxV; v++) pos[base + v * 4 + 3] = -1;
  }
  return { name: lod.name, pos, nrm, width: w, rows, types, vertices: maxV, tris };
}

/** Shader parameters of every section type, `PARAM_TEXELS` vec4 per type, types stacked. */
export function allSectionParams() {
  const out = new Float32Array(SECTION_TYPES.length * PARAM_TEXELS * 4);
  SECTION_TYPES.forEach((t, i) => out.set(sectionParams(MODELS[t.model], t.section), i * PARAM_TEXELS * 4));
  return out;
}

/**
 * Everything the renderer needs, as transferable typed arrays (the worker task `transit.build`).
 * @param {{width?: number}} [opts]
 */
export function buildAll(opts = {}) {
  const width = opts.width || 1024;
  return {
    sections: buildSections().map((l) => packLod(l, width)),
    parts: buildAllParts().map((l) => packLod(l, width)),
    params: allSectionParams(),
  };
}
