/**
 * Procedural vehicle geometry: every body type of `catalog.js` at three levels of detail, as triangle soups.
 * Pure and DOM-free (runs in a worker: `ctx.workers.call('vehicles.build')`), no three.js.
 *
 * The body is lofted: a cross-section (a half ring of 9 points, mirrored) is placed at a list of stations along
 * the length, from the silhouette, the plan rounding of the corners, the wheel arches and the run of the side
 * glass of the type. Every quad gets a material code (paint, glass, black trim, underside ...); lamps, grille,
 * number plates, door gaps and liveries are not geometry but painted by the fragment shader of `batch.js`
 * from the body coordinates. Wheels are separate cylinders whose vertices carry the index of their wheel, so
 * the vertex shader can turn and steer them.
 *
 * Vertex code: `MAT.* + 16 * wheel`, wheel 0 = not a wheel, 1 front left, 2 front right, 3 rear left,
 * 4 rear right (left = -X in the body frame, which faces -Z), 5 and 6 the axle `TANDEM` behind the rear one.
 * Motorcycles, the city's working machines and the coaches are made by `special.js` on the same terms.
 *
 * ```js
 * const lods = buildAllLods();            // [{ name, perType: [{ pos, nrm, code, tris }] }, ...]
 * const packed = packLod(lods[0], 1024);  // textures for the batch renderer
 * ```
 */
import { BODY, MAT, frontAxleZ, rearAxleZ, wheelX } from './catalog.js';
import { buildSpecial } from './special.js';
import { roundedBox } from './shapes.js';
import { dressWedding } from './wedding.js';

/**
 * Levels of detail, nearest first. `ring` selects points of the half cross-section (`section`); the mid level
 * keeps the corners of the near one (bottom, sill, shoulder, belt, roof rail, crown) so the switch does not pop.
 */
export const LOD_DEFS = Object.freeze([
  Object.freeze({ name: 'near', step: 0.55, merge: 0.035, nose: [0, 0.15, 0.3, 0.45, 0.6, 0.74, 0.87, 1], arch: 8, wheelSegs: 14, mirrors: true, extras: true, details: true, round: true, ring: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] }),
  Object.freeze({ name: 'mid', step: 1.8, merge: 0.1, nose: [0, 1], arch: 3, wheelSegs: 7, mirrors: false, extras: true, details: false, ring: [0, 1, 2, 5, 7, 9, 13] }),
  Object.freeze({ name: 'far', box: true }),
]);

/**
 * Meaning of each segment of the full ring (0 underside, 1 sill / arch liner, 2 rocker, 3 door, 4 shoulder to
 * belt, 5 side glass, 6 roof rail and pillars, 7 roof, windscreen, bonnet). A merged segment of a coarser
 * level takes the highest meaning it spans.
 */
const SEG_MEANING = [0, 1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7];
/**
 * Normals are shared between neighbouring quads of one smoothing class (paint, glass, black trim, underside)
 * whose faces turn less than this (cosine of about 48 degrees) and never across a crease station: the body
 * reads as one smooth skin, the glass and the trim keep crisp edges.
 */
const SMOOTH_COS = 0.67;
const smoothClass = (mat) => (mat === MAT.GLASS ? 1 : mat === MAT.TRIM ? 2 : mat === MAT.UNDER ? 3 : 0);

/** Growing triangle soup: positions, normals, codes (one per vertex). */
export class Soup {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
  }

  get tris() {
    return this.c.length / 3;
  }

  v(x, y, z, nx, ny, nz, code) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(code);
  }

  /** Flat triangle (counter-clockwise seen from outside). */
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, code) {
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return;
    nx /= l;
    ny /= l;
    nz /= l;
    this.v(ax, ay, az, nx, ny, nz, code);
    this.v(bx, by, bz, nx, ny, nz, code);
    this.v(cx, cy, cz, nx, ny, nz, code);
  }

  /** Flat quad a b c d (counter-clockwise seen from outside). */
  quad(a, b, c, d, code) {
    this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], code);
    this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], code);
  }

  /** Axis-aligned box; `skip` names faces to leave out ('px','nx','py','ny','pz','nz'). */
  box(x0, y0, z0, x1, y1, z1, code, skip = '', codes = null) {
    const f = (name) => (codes && codes[name] !== undefined ? codes[name] : code);
    if (!skip.includes('px')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], f('px'));
    if (!skip.includes('nx')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], f('nx'));
    if (!skip.includes('py')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], f('py'));
    if (!skip.includes('ny')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], f('ny'));
    if (!skip.includes('pz')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], f('pz'));
    if (!skip.includes('nz')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], f('nz'));
  }

  /** Smooth triangle with given normals. */
  triN(a, na, b, nb, c, nc, code) {
    this.v(a[0], a[1], a[2], na[0], na[1], na[2], code);
    this.v(b[0], b[1], b[2], nb[0], nb[1], nb[2], code);
    this.v(c[0], c[1], c[2], nc[0], nc[1], nc[2], code);
  }

  /** Mirror in x everything added since triangle `from` (`soup.tris` then): the left half of a symmetric body. */
  mirrorFrom(from) {
    const end = this.c.length;
    for (let t = from * 3; t < end; t += 3) {
      // reverse the winding: a c b
      for (const k of [t, t + 2, t + 1]) {
        this.p.push(-this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]);
        this.n.push(-this.n[k * 3], this.n[k * 3 + 1], this.n[k * 3 + 2]);
        this.c.push(mirrorCode(this.c[k]));
      }
    }
  }
}

/** A wheel code changes side when mirrored (1 <-> 2, 3 <-> 4). */
function mirrorCode(code) {
  const w = code >> 4;
  if (!w) return code;
  const m = code & 15;
  const mw = w % 2 === 1 ? w + 1 : w - 1;
  return m + 16 * mw;
}

/* ----------------------------------------------------------------------------------------- profiles */

export function interp(points, u) {
  if (u <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (u <= b[0]) {
      const t = b[0] > a[0] ? (u - a[0]) / (b[0] - a[0]) : 1;
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return points[points.length - 1][1];
}

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Derived numbers of a body: zones of the glass, axle positions, the cowl.
 * @param {import('./catalog.js').BodyDef} b
 */
export function bodyInfo(b) {
  const top = b.top;
  const creases = top.filter((p) => p[2] === 1).map((p) => p[0]);
  const cowl = creases.length ? creases[0] : top[1][0];
  // windscreen: the steep segments right after the cowl
  let wsEnd = cowl;
  let i = top.findIndex((p) => p[0] === cowl);
  for (; i < top.length - 1; i++) {
    const a = top[i];
    const c = top[i + 1];
    if ((c[1] - a[1]) / Math.max(1e-6, c[0] - a[0]) > 0.35) wsEnd = c[0];
    else break;
  }
  // rear glass: steep falling segments behind the roof, above the beltline
  let rgStart = -1;
  let rgEnd = -1;
  const beltR = b.belt[1];
  for (let k = i; k < top.length - 1; k++) {
    const a = top[k];
    const c = top[k + 1];
    const slope = (c[1] - a[1]) / Math.max(1e-6, c[0] - a[0]);
    if (slope < -0.3 && c[1] >= beltR - 0.03 && c[0] - a[0] > 0.12 && b.cls !== 'truck') {
      if (rgStart < 0) rgStart = a[0];
      rgEnd = c[0];
    }
  }
  const fz = frontAxleZ(b);
  const rz = rearAxleZ(b);
  let roofY = 0;
  for (const p of top) if (p[0] > cowl && p[0] < b.L - 0.3) roofY = Math.max(roofY, p[1]);
  // the cab of a truck ends where the box begins (the second crease)
  const cabEnd = b.cls === 'truck' && creases.length > 1 ? creases[1] - 0.05 : b.L;
  return {
    cowl,
    wsEnd,
    rgStart,
    rgEnd,
    axles: [b.fo, b.fo + b.wb],
    archR: b.rw + (b.cls === 'truck' ? 0.1 : 0.07),
    fz,
    rz,
    wx: wheelX(b),
    roofY,
    cabEnd,
  };
}

function halfWidth(b, u) {
  let hw = b.width ? interp(b.width, u) : b.hw;
  const rn = b.nose;
  const rt = b.tail;
  if (u < rn) {
    const d = rn - u;
    hw -= rn - Math.sqrt(Math.max(0, rn * rn - d * d));
  } else if (u > b.L - rt) {
    const d = u - (b.L - rt);
    hw -= rt - Math.sqrt(Math.max(0, rt * rt - d * d));
  }
  // a car's front corners are a little lower and narrower than the body: keep the nose from being a slab
  return hw;
}

function bottomAt(b, u) {
  if (b.bottom) return interp(b.bottom, u);
  let y = b.gc;
  // bumpers rise at the ends (approach and departure angles)
  const fe = 0.28;
  if (u < fe) y += 0.1 * (1 - u / fe);
  if (u > b.L - fe) y += 0.12 * ((u - (b.L - fe)) / fe);
  return y;
}

/**
 * Half length (metres along the body) of the rounding at each point of the silhouette: none at a crease, at the
 * ends or where the profile hardly bends; otherwise up to 0.2 m, at most 40 % of the shorter neighbouring run.
 * @returns {number[]}
 */
export function topRounding(b) {
  const top = b.top;
  return top.map((p, i) => {
    if (p[2] === 1 || i === 0 || i === top.length - 1) return 0;
    const bend = topBend(b, i);
    // a gentle bend (a few degrees: the bonnet falling to the nose) is rounded too, else it shows as a band
    // across the reflections; it gets no stations of its own (see `stations`), the ones there sample the arc
    if (bend < GENTLE_BEND) return 0;
    return Math.min(0.2, 0.4 * (p[0] - top[i - 1][0]), 0.4 * (top[i + 1][0] - p[0]));
  });
}

/** Slope bends below this are left as they are; from it up to `STATION_BEND` they are rounded without stations. */
const GENTLE_BEND = 0.05;
const STATION_BEND = 0.3;

/** How much the silhouette's slope changes at point `i` of `top`. */
function topBend(b, i) {
  const top = b.top;
  const a = top[i - 1];
  const p = top[i];
  const c = top[i + 1];
  const s1 = (p[1] - a[1]) / Math.max(1e-6, p[0] - a[0]);
  const s2 = (c[1] - p[1]) / Math.max(1e-6, c[0] - p[0]);
  return Math.abs(s2 - s1);
}

/**
 * Height of the silhouette at `u`: the polyline of `top` with its bends rounded off (a quadratic arc over
 * `topRounding` either side of a point), so the windscreen header, the nose and the tail do not show as kinks.
 */
function topAt(b, u, rounds) {
  const top = b.top;
  for (let i = 1; i < top.length - 1; i++) {
    const w = rounds[i];
    if (w <= 0) continue;
    const p = top[i];
    if (u > p[0] - w && u < p[0] + w) {
      const y0 = interp(top, p[0] - w);
      const y2 = interp(top, p[0] + w);
      const t = (u - (p[0] - w)) / (2 * w);
      return (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * p[1] + t * t * y2;
    }
  }
  return interp(top, u);
}

/**
 * The half cross-section at `u` (14 points from the bottom centre round the right side to the top centre).
 * @returns {{ring: number[][], g: number, yt: number, yb: number, hw: number}}
 */
export function section(b, info, u) {
  const yt = info.rounds ? topAt(b, u, info.rounds) : interp(b.top, u);
  const yb = Math.min(bottomAt(b, u), yt - 0.2);
  const hw = halfWidth(b, u);
  const t = clamp01((u - info.cowl) / Math.max(0.1, b.L - info.cowl));
  const belt = b.belt[0] + (b.belt[1] - b.belt[0]) * t;
  const inCab = u <= info.cabEnd;
  const g = inCab ? clamp01((yt - belt - 0.06) / 0.3) : 0;
  let arch = 0;
  for (const a of info.axles) {
    const du = u - a;
    const r = info.archR;
    if (Math.abs(du) < r) arch = Math.max(arch, b.rw + Math.sqrt(r * r - du * du));
  }
  const yBelt = Math.min(belt, yt - 0.03);
  let yShoulder = Math.min(belt - 0.12, yt - 0.1);
  let ySide0 = Math.max(yb + 0.16, arch + 0.04);
  let ySill = Math.max(yb + 0.05, arch);
  ySide0 = Math.min(ySide0, yShoulder - 0.02);
  ySill = Math.min(ySill, ySide0 - 0.02);
  yShoulder = Math.max(yShoulder, ySide0 + 0.01);
  const roofHw = hw * b.roofW;
  const lerp2 = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];
  // a point between a and c pushed out of the chord by `d` (towards +x / up)
  const bulge = (a, c, k, d) => {
    const m = lerp2(a, c, k);
    const dx = c[0] - a[0];
    const dy = c[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [m[0] + (dy / l) * d, m[1] - (dx / l) * d];
  };
  const p6r = lerp2([hw - 0.07, yt - 0.012], [roofHw, yt - 0.07], g);
  const p7r = lerp2([hw * 0.62, yt], [roofHw - 0.1, yt], g);
  const crown = 0.014 + 0.012 * g;
  const pBelt = [hw - 0.025, Math.max(yBelt, yShoulder + 0.01)];
  const p6 = [Math.min(p6r[0], hw - 0.03), Math.max(p6r[1], pBelt[1] + 0.01)];
  const p7 = [p7r[0], Math.max(p7r[1], p6[1] + 0.005)];
  // the door skin is barrel-shaped: widest a little below the shoulder line, tucked in at the sill
  const yMid = ySide0 + (yShoulder - ySide0) * 0.5;
  const pShoulder = [hw - 0.003, yShoulder];
  // the crown of the roof, bonnet and boot lid: an arc from p7 to the centre line, not one flat strip
  const pCrown = [p7[0] * 0.5, p7[1] + crown * 0.78];
  let p67 = bulge(p6, p7, 0.4, 0.008 + 0.016 * g);
  if (g < 1) {
    // over the bonnet and the boot lid (g = 0) the top from p6 to the centre line is one parabola: the bulge of
    // the roof edge would ripple it there (a flat step and a dip), and the paint mirrors every ripple
    const yC = p7[1] + crown;
    const par = (q) => {
      const k = clamp01(q[0] / p6[0]);
      return yC - (yC - p6[1]) * k * k;
    };
    pCrown[1] += (par(pCrown) - pCrown[1]) * (1 - g);
    p7[1] += (par(p7) - p7[1]) * (1 - g);
    p67 = [p67[0], p67[1] + (par(p67) - p67[1]) * (1 - g)];
  }
  const ring = [
    [0, yb],
    [Math.max(0.05, hw - 0.3), yb],
    [hw - 0.035, ySill],
    [hw - 0.014, ySide0],
    [hw, yMid],
    pShoulder,
    bulge(pShoulder, pBelt, 0.5, 0.004),
    pBelt,
    bulge(pBelt, p6, 0.5, 0.012 * g),
    p6,
    p67,
    p7,
    pCrown,
    [0, p7[1] + crown],
  ];
  return { ring, g, yt, yb, hw, belt };
}

/** Stations along the body for a level of detail. */
function stations(b, info, lod) {
  const set = [];
  const add = (u) => {
    if (u >= 0 && u <= b.L) set.push(u);
  };
  b.top.forEach((p, i) => {
    add(p[0]);
    // the rounded bends of the silhouette get a station at each end of their arc (the point itself is the middle)
    const w = info.rounds ? info.rounds[i] : 0;
    if (w > 0.05 && topBend(b, i) >= STATION_BEND) {
      add(p[0] - w);
      add(p[0] + w);
    }
  });
  if (b.width) for (const p of b.width) add(p[0]);
  if (b.bottom) for (const p of b.bottom) add(p[0]);
  for (const f of lod.nose) {
    add(b.nose * (1 - Math.cos((f * Math.PI) / 2)));
    add(b.L - b.tail * (1 - Math.cos((f * Math.PI) / 2)));
  }
  for (const a of info.axles) {
    for (let k = 0; k < lod.arch; k++) {
      const th = -Math.PI / 2 + (Math.PI * k) / (lod.arch - 1);
      add(a + info.archR * Math.sin(th));
    }
    add(a - info.archR - 0.06);
    add(a + info.archR + 0.06);
  }
  add(b.side[0]);
  add(b.side[1]);
  for (const [u, w] of b.bp) {
    add(u - w / 2);
    add(u + w / 2);
  }
  add(info.cowl);
  add(info.wsEnd);
  if (info.rgStart >= 0) {
    add(info.rgStart);
    add(info.rgEnd);
  }
  add(info.cabEnd);
  if (lod.more) for (const u of lod.more(b, info)) add(u);
  set.sort((x, y) => x - y);
  const out = [];
  for (const u of set) if (!out.length || u - out[out.length - 1] > lod.merge) out.push(u);
  if (out[out.length - 1] < b.L - 0.005) {
    if (b.L - out[out.length - 1] < lod.merge) out[out.length - 1] = b.L;
    else out.push(b.L);
  }
  // subdivide long runs
  const fine = [];
  for (let i = 0; i < out.length; i++) {
    if (i > 0) {
      const d = out[i] - out[i - 1];
      const n = Math.floor(d / lod.step);
      for (let k = 1; k <= n; k++) fine.push(out[i - 1] + (d * k) / (n + 1));
    }
    fine.push(out[i]);
  }
  return fine;
}

/** Material of the loft quad between stations at `u` (its middle) for ring segment k. */
export function quadMat(b, info, u, g, k) {
  const L = b.L;
  const end = u < 0.22 || u > L - 0.2;
  const cargo = u > info.cabEnd;
  const body = cargo ? MAT.CARGO : MAT.PAINT;
  switch (k) {
    case 0:
    case 1:
      return MAT.UNDER;
    case 2: {
      if (end && b.cls !== 'truck') return MAT.TRIM;
      if (b.cladding) return MAT.TRIM;
      let nearArch = false;
      for (const a of info.axles) if (Math.abs(u - a) < info.archR + 0.04) nearArch = true;
      return nearArch ? MAT.TRIM : cargo ? MAT.UNDER : MAT.PAINT;
    }
    case 3:
      // a crossover's arch cladding is painted by the shader as a band round the arch (batch.js), not as
      // whole black quads of the door skin
      return body;
    case 4:
      return body;
    case 5: {
      if (g > 0.5 && u > b.side[0] && u < b.side[1]) {
        for (const [bu, w] of b.bp) if (Math.abs(u - bu) < w / 2) return MAT.TRIM;
        return MAT.GLASS;
      }
      return body;
    }
    case 6:
      return body;
    case 7: {
      if (u > info.cowl && u < info.wsEnd && !cargo) return MAT.GLASS;
      if (info.rgStart >= 0 && u > info.rgStart && u < info.rgEnd) return MAT.GLASS;
      return body;
    }
    default:
      return body;
  }
}

/**
 * Lofted body: the right half, then mirrored. A level may bring its own cross-section (`lod.section`), the meaning of
 * its segments (`lod.meaning`) and their materials (`lod.quadMat`): the close-up level of close.js does.
 */
export function loftBody(soup, b, info, lod) {
  const us = stations(b, info, lod);
  const S = us.length;
  const sel = lod.ring;
  const NS = sel.length;
  const sectionOf = lod.section || section;
  const meaning = lod.meaning || SEG_MEANING;
  const matOf = lod.quadMat || quadMat;
  // meaning (0..7) of each selected segment: a merged one takes the highest meaning it spans
  const ko = [];
  for (let q = 0; q < NS - 1; q++) {
    let m = 0;
    for (let j = sel[q]; j < sel[q + 1]; j++) m = Math.max(m, meaning[j]);
    ko.push(m);
  }
  const secs = us.map((u) => {
    const sc = sectionOf(b, info, u);
    sc.ring = sel.map((j) => sc.ring[j]);
    return sc;
  });
  const creaseU = new Set(b.top.filter((p) => p[2] === 1).map((p) => p[0]));
  const crease = us.map((u) => {
    for (const c of creaseU) if (Math.abs(c - u) < 0.013) return true;
    return false;
  });
  // positions of the grid, z = u - L / 2
  const P = (i, j) => [secs[i].ring[j][0], secs[i].ring[j][1], us[i] - b.L / 2];
  // face normals of the quads (right side: outward = +x)
  const fn = [];
  for (let i = 0; i < S - 1; i++) {
    const row = [];
    for (let k = 0; k < NS - 1; k++) {
      const a = P(i, k);
      const c = P(i + 1, k + 1);
      const bq = P(i + 1, k);
      const d = P(i, k + 1);
      // diagonals cross product (robust for skinny quads)
      const d1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const d2 = [d[0] - bq[0], d[1] - bq[1], d[2] - bq[2]];
      let nx = d1[1] * d2[2] - d1[2] * d2[1];
      let ny = d1[2] * d2[0] - d1[0] * d2[2];
      let nz = d1[0] * d2[1] - d1[1] * d2[0];
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      // orient outward: the ring runs bottom -> top on the right side, stations front -> rear
      row.push([nx, ny, nz]);
    }
    fn.push(row);
  }
  // check orientation once with a side quad (should point +x)
  const probe = fn[Math.floor((S - 1) / 2)][ko.indexOf(4) >= 0 ? ko.indexOf(4) : 2];
  const flip = probe[0] < 0 ? -1 : 1;
  // material and smoothing class of every quad
  const qm = [];
  const qc = [];
  for (let i = 0; i < S - 1; i++) {
    const um = (us[i] + us[i + 1]) / 2;
    const gm = (secs[i].g + secs[i + 1].g) / 2;
    const rm = [];
    const rc = [];
    for (let k = 0; k < NS - 1; k++) {
      const mat = matOf(b, info, um, gm, ko[k]);
      rm.push(mat);
      rc.push(smoothClass(mat));
    }
    qm.push(rm);
    qc.push(rc);
  }
  const vnorm = (i, j, qi, qk) => {
    // normal at grid vertex (i, j) for quad (qi, qk): the average of the quads sharing the vertex that are of the
    // same smoothing class and turn less than SMOOTH_COS from this one (never across a crease station)
    const own = fn[qi][qk];
    const cls = qc[qi][qk];
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let ii = i - 1; ii <= i; ii++) {
      if (ii < 0 || ii >= S - 1) continue;
      if (crease[i] && ii !== qi) continue;
      for (let kk = j - 1; kk <= j; kk++) {
        if (kk < 0 || kk >= NS - 1 || qc[ii][kk] !== cls) continue;
        const n = fn[ii][kk];
        if (n[0] * own[0] + n[1] * own[1] + n[2] * own[2] < SMOOTH_COS) continue;
        nx += n[0];
        ny += n[1];
        nz += n[2];
      }
    }
    // on the centre line the mirrored half must get the same normal: no crease down the middle of the bonnet
    if (secs[i].ring[j][0] === 0) nx = 0;
    const l = Math.hypot(nx, ny, nz) || 1;
    return [(flip * nx) / l, (flip * ny) / l, (flip * nz) / l];
  };
  const start = soup.tris;
  for (let i = 0; i < S - 1; i++) {
    for (let k = 0; k < NS - 1; k++) {
      const mat = qm[i][k];
      const a = P(i, k);
      const bq = P(i + 1, k);
      const c = P(i + 1, k + 1);
      const d = P(i, k + 1);
      const na = vnorm(i, k, i, k);
      const nb = vnorm(i + 1, k, i, k);
      const nc = vnorm(i + 1, k + 1, i, k);
      const nd = vnorm(i, k + 1, i, k);
      // winding: outward normal +x for the right side; with stations along +z and the ring upward, (a, d, c)
      // is counter-clockwise seen from +x. Where the profile steps (windscreen base, boot lid) a quad between
      // two close stations folds over: each triangle is wound to face the way its smoothed normals point.
      outTri(soup, a, na, d, nd, c, nc, mat);
      outTri(soup, a, na, c, nc, bq, nb, mat);
    }
  }
  // end caps (flat), fan from the middle of the section
  const cap = (i, dir) => {
    const ring = secs[i].ring;
    const z = us[i] - b.L / 2;
    const cy = (ring[0][1] + ring[NS - 1][1]) / 2;
    for (let k = 0; k < NS - 1; k++) {
      const p = ring[k];
      const q = ring[k + 1];
      const cargo = us[i] > info.cabEnd + 0.01;
      // the whole end face is body (the fan from mid-height would paint a dark wedge with the underside code)
      const mat = cargo ? MAT.CARGO : MAT.PAINT;
      if (dir < 0) soup.tri(0, cy, z, q[0], q[1], z, p[0], p[1], z, mat);
      else soup.tri(0, cy, z, p[0], p[1], z, q[0], q[1], z, mat);
    }
  };
  cap(0, -1);
  cap(S - 1, 1);
  return start;
}

/** A smooth triangle wound counter-clockwise as seen from the side its vertex normals point to. */
function outTri(soup, a, na, b, nb, c, nc, code) {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const fx = uy * vz - uz * vy;
  const fy = uz * vx - ux * vz;
  const fz = ux * vy - uy * vx;
  const d = fx * (na[0] + nb[0] + nc[0]) + fy * (na[1] + nb[1] + nc[1]) + fz * (na[2] + nb[2] + nc[2]);
  if (d < 0) soup.triN(a, na, c, nc, b, nb, code);
  else soup.triN(a, na, b, nb, c, nc, code);
}

/**
 * Wheel along x at (cx, cy, cz); `side` +1 right, -1 left; outward face at cx + side * w / 2. The near wheel has
 * a rounded tyre (tread, shoulder, sidewall), a rim lip, a dished face that rises to the hub (the spokes are
 * painted on it by the shader, in the wheel's own coordinates so they turn) and a dark inner face.
 */
function wheel(soup, cx, cy, cz, r, w, segs, side, idx, simple) {
  const code = (m) => m + 16 * idx;
  const xo = cx + (side * w) / 2;
  const xi = cx - (side * w) / 2;
  const rr = r * 0.66; // rim radius
  const T = (x, rad, c, sn) => [x, cy + rad * c, cz + rad * sn];
  const tri = (A, nA, B, nB, C, nC, m) => {
    if (side > 0) soup.triN(A, nA, B, nB, C, nC, code(m));
    else soup.triN(A, nA, C, nC, B, nB, code(m));
  };
  const out = [side, 0, 0];
  for (let s = 0; s < segs; s++) {
    const a0 = (s / segs) * Math.PI * 2;
    const a1 = ((s + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const n0 = [0, c0, s0];
    const n1 = [0, c1, s1];
    if (!simple) {
      // tyre: tread (slightly narrower than the section), rounded shoulder, sidewall bulging out
      const xa = xi + side * 0.02;
      const xb = xo - side * 0.03;
      const xw = xo - side * 0.004;
      const r2 = r * 0.9;
      const r3 = r * 0.78;
      tri(T(xa, r, c0, s0), n0, T(xa, r, c1, s1), n1, T(xb, r, c1, s1), n1, MAT.TYRE);
      tri(T(xa, r, c0, s0), n0, T(xb, r, c1, s1), n1, T(xb, r, c0, s0), n0, MAT.TYRE);
      const ns0 = [side * 0.75, c0 * 0.66, s0 * 0.66];
      const ns1 = [side * 0.75, c1 * 0.66, s1 * 0.66];
      tri(T(xb, r, c0, s0), n0, T(xb, r, c1, s1), n1, T(xw, r2, c1, s1), ns1, MAT.TYRE);
      tri(T(xb, r, c0, s0), n0, T(xw, r2, c1, s1), ns1, T(xw, r2, c0, s0), ns0, MAT.TYRE);
      const nw0 = [side * 0.95, c0 * 0.3, s0 * 0.3];
      const nw1 = [side * 0.95, c1 * 0.3, s1 * 0.3];
      tri(T(xw, r2, c0, s0), ns0, T(xw, r2, c1, s1), ns1, T(xo, r3, c1, s1), nw1, MAT.TYRE);
      tri(T(xw, r2, c0, s0), ns0, T(xo, r3, c1, s1), nw1, T(xo, r3, c0, s0), nw0, MAT.TYRE);
      tri(T(xo, r3, c0, s0), out, T(xo, r3, c1, s1), out, T(xo, rr, c1, s1), out, MAT.TYRE);
      tri(T(xo, r3, c0, s0), out, T(xo, rr, c1, s1), out, T(xo, rr, c0, s0), out, MAT.TYRE);
      // rim lip: the barrel steps in from the tyre bead to the dished face
      const xr = xo - side * 0.045;
      const ni0 = [side * 0.25, -c0, -s0];
      const ni1 = [side * 0.25, -c1, -s1];
      tri(T(xo, rr, c0, s0), ni0, T(xo, rr, c1, s1), ni1, T(xr, rr * 0.95, c1, s1), ni1, MAT.RIM);
      tri(T(xo, rr, c0, s0), ni0, T(xr, rr * 0.95, c1, s1), ni1, T(xr, rr * 0.95, c0, s0), ni0, MAT.RIM);
      // the face rises from the barrel to the hub (spokes run out to the rim), then a flat cap
      const xh = xo - side * 0.012;
      const nf0 = [side, c0 * 0.25, s0 * 0.25];
      const nf1 = [side, c1 * 0.25, s1 * 0.25];
      tri(T(xr, rr * 0.95, c0, s0), nf0, T(xr, rr * 0.95, c1, s1), nf1, T(xh, rr * 0.3, c1, s1), nf1, MAT.RIM);
      tri(T(xr, rr * 0.95, c0, s0), nf0, T(xh, rr * 0.3, c1, s1), nf1, T(xh, rr * 0.3, c0, s0), nf0, MAT.RIM);
      tri([xh + side * 0.006, cy, cz], out, T(xh, rr * 0.3, c0, s0), out, T(xh, rr * 0.3, c1, s1), out, MAT.RIM);
    } else {
      tri(T(xi, r, c0, s0), n0, T(xi, r, c1, s1), n1, T(xo, r, c1, s1), n1, MAT.TYRE);
      tri(T(xi, r, c0, s0), n0, T(xo, r, c1, s1), n1, T(xo, r, c0, s0), n0, MAT.TYRE);
      // outer face: tyre ring and rim disc
      tri(T(xo, r, c0, s0), out, T(xo, r, c1, s1), out, T(xo, rr, c1, s1), out, MAT.TYRE);
      tri(T(xo, r, c0, s0), out, T(xo, rr, c1, s1), out, T(xo, rr, c0, s0), out, MAT.TYRE);
      tri([xo, cy, cz], out, T(xo, rr, c0, s0), out, T(xo, rr, c1, s1), out, MAT.RIM);
    }
    // inner face, dark
    const inn = [-side, 0, 0];
    tri([xi, cy, cz], inn, T(xi, r, c1, s1), inn, T(xi, r, c0, s0), inn, MAT.UNDER);
  }
}

function addWheels(soup, b, info, segs, simple) {
  const x = info.wx;
  const r = b.rw;
  for (const [z, front] of [
    [info.fz, true],
    [info.rz, false],
  ]) {
    const w = !front && b.cls === 'truck' ? b.ww * 1.5 : b.ww;
    wheel(soup, -x, r, z, r, w, segs, -1, front ? 1 : 3, simple);
    wheel(soup, x, r, z, r, w, segs, 1, front ? 2 : 4, simple);
  }
}

/** x of the body skin at height y on the side of a cross-section (between the rocker and the roof rail). */
function skinX(ring, y) {
  for (let i = 2; i < ring.length - 1; i++) {
    const a = ring[i];
    const c = ring[i + 1];
    if (y >= a[1] && y <= c[1] && c[1] > a[1]) return a[0] + ((c[0] - a[0]) * (y - a[1])) / (c[1] - a[1]);
  }
  return ring[4][0];
}

/**
 * Door mirrors: a black arm from the corner of the side glass and a rounded housing (body colour on cars, black
 * on vans and trucks) whose flat back is the mirror glass.
 */
function mirrors(soup, b, info) {
  const u = b.side[0] + 0.08;
  const z = u - b.L / 2;
  const sec = section(b, info, u);
  const big = b.cls !== 'car';
  const rx = big ? 0.1 : 0.088;
  const ry = big ? 0.15 : 0.06;
  const rz = big ? 0.05 : 0.048;
  const y0 = sec.belt + (big ? 0.1 : 0.05);
  const xs = skinX(sec.ring, sec.belt - 0.02) - 0.02;
  const cx = sec.hw + 0.02 + rx;
  const start = soup.tris;
  // the arm and the sail plate where it meets the door
  soup.box(xs, y0 - ry * 0.55 - 0.02, z - 0.035, cx - rx * 0.5, y0 - ry * 0.55 + 0.02, z + 0.02, MAT.TRIM, 'nx');
  soup.box(xs, sec.belt - 0.03, z - 0.06, xs + 0.035, y0 - ry * 0.4, z + 0.06, MAT.TRIM, 'nx');
  const housing = big ? MAT.TRIM : MAT.PAINT;
  roundedBox({ c: [cx, y0, z], r: [rx, ry, rz], e: 0.5, lat: 5, lon: 9, flatBack: 0.25 }, (A, nA, B, nB, C, nC, back) =>
    soup.triN(A, nA, B, nB, C, nC, back ? MAT.CHROME : housing),
  );
  soup.mirrorFrom(start);
}

/** Door handles: a small rounded grip at the rear edge of each door (`MAT.HANDLE`: chrome or body colour). */
function handles(soup, b, info) {
  const d = b.doors || [];
  const start = soup.tris;
  for (let k = 1; k < d.length && k < 3; k++) {
    const u1 = d[k] - 0.12;
    const u0 = d[k] - 0.3;
    if (u0 < b.side[0] - 0.1) continue;
    const um = (u0 + u1) / 2;
    const sec = section(b, info, um);
    const hy = sec.belt - 0.11;
    const xs = skinX(sec.ring, hy);
    roundedBox({ c: [xs + 0.002, hy, um - b.L / 2], r: [0.016, 0.014, (u1 - u0) / 2], e: 0.45, lat: 3, lon: 6 }, (A, nA, B, nB, C, nC) =>
      soup.triN(A, nA, B, nB, C, nC, MAT.HANDLE),
    );
  }
  soup.mirrorFrom(start);
}

/** Number plates (life.md 3.2: 0.52 x 0.112) standing a little proud of the bumpers; the shader paints them. */
export function plates(soup, b) {
  const l = b.lamps;
  const w = 0.26;
  const h = 0.056;
  const zf = -b.L / 2;
  soup.box(-w, l.plateF - h, zf - 0.014, w, l.plateF + h, zf + 0.004, MAT.PLATE, 'pz');
  const zr = b.cls === 'truck' ? b.L / 2 - 0.03 : b.L / 2;
  soup.box(-w, l.plateR - h, zr - 0.004, w, l.plateR + h, zr + 0.014, MAT.PLATE, 'nz');
}

export function extras(soup, b, info) {
  const list = b.extras || [];
  const roofMid = (info.wsEnd + (info.rgStart > 0 ? info.rgStart : b.L - 0.4)) / 2;
  for (const e of list) {
    if (e === 'taxiSign') {
      const u = roofMid + 0.1;
      const z = u - b.L / 2;
      const y = interp(b.top, u) + 0.008;
      // a trapezoid lamp across the roof
      const w = 0.24;
      const dz = 0.07;
      const h = 0.13;
      const k = MAT.SIGN;
      soup.quad([-w, y, z + dz], [w, y, z + dz], [w * 0.85, y + h, z + dz * 0.6], [-w * 0.85, y + h, z + dz * 0.6], k);
      soup.quad([w, y, z - dz], [-w, y, z - dz], [-w * 0.85, y + h, z - dz * 0.6], [w * 0.85, y + h, z - dz * 0.6], k);
      soup.quad([-w * 0.85, y + h, z + dz * 0.6], [w * 0.85, y + h, z + dz * 0.6], [w * 0.85, y + h, z - dz * 0.6], [-w * 0.85, y + h, z - dz * 0.6], k);
      soup.quad([w, y, z + dz], [w, y, z - dz], [w * 0.85, y + h, z - dz * 0.6], [w * 0.85, y + h, z + dz * 0.6], k);
      soup.quad([-w, y, z - dz], [-w, y, z + dz], [-w * 0.85, y + h, z + dz * 0.6], [-w * 0.85, y + h, z - dz * 0.6], k);
    } else if (e === 'lightBar') {
      const u = info.wsEnd + (b.cls === 'car' ? 0.32 : 0.25);
      const z = u - b.L / 2;
      const y = interp(b.top, u);
      const w = b.cls === 'car' ? 0.55 : 0.65;
      const dz = b.cls === 'car' ? 0.12 : 0.15;
      soup.box(-w * 0.3, y, z - 0.04, w * 0.3, y + 0.03, z + 0.04, MAT.TRIM, 'ny');
      soup.box(-w, y + 0.03, z - dz, w, y + 0.12, z + dz, MAT.BEACON, 'ny');
    } else if (e === 'roofRails') {
      const u0 = info.wsEnd + 0.12;
      const u1 = (info.rgStart > 0 ? info.rgStart : b.L - 0.3) - 0.02;
      const y0 = interp(b.top, (u0 + u1) / 2);
      const x = b.hw * b.roofW - 0.16;
      for (const s of [-1, 1]) {
        soup.box(s * x - 0.025, y0 + 0.035, u0 - b.L / 2, s * x + 0.025, y0 + 0.065, u1 - b.L / 2, MAT.TRIM, 'ny');
        soup.box(s * x - 0.02, y0 - 0.01, u0 - b.L / 2, s * x + 0.02, y0 + 0.035, u0 - b.L / 2 + 0.08, MAT.TRIM, 'ny');
        soup.box(s * x - 0.02, y0 - 0.01, u1 - b.L / 2 - 0.08, s * x + 0.02, y0 + 0.035, u1 - b.L / 2, MAT.TRIM, 'ny');
      }
    } else if (e === 'chassis') {
      // frame rails, fuel tank and rear bar under the box
      const z0 = info.cabEnd - b.L / 2 - 0.2;
      const z1 = b.L / 2 - 0.25;
      const yTop = interp(b.bottom || [[0, 1]], b.L - 0.5);
      soup.box(-0.5, b.rw * 0.85, z0, 0.5, yTop, z1, MAT.UNDER, 'py');
      soup.box(-b.hw + 0.12, 0.42, z0 + 0.3, -b.hw + 0.5, 0.82, z0 + 1.1, MAT.CHROME, 'py');
      soup.box(-b.hw + 0.08, 0.45, b.L / 2 - 0.12, b.hw - 0.08, 0.6, b.L / 2 - 0.04, MAT.TRIM);
      // the lamp clusters under the box (the shader paints the tail lamps on them)
      const [ty, th, tx0, tx1] = b.lamps.tail;
      for (const s of [-1, 1]) {
        const xa = s * (tx0 - 0.04);
        const xb = s * (tx1 + 0.03);
        soup.box(Math.min(xa, xb), ty - th - 0.02, b.L / 2 - 0.14, Math.max(xa, xb), ty + th + 0.02, b.L / 2 - 0.05, MAT.TRIM);
      }
    }
  }
}

/** The lofted shell of a definition, both halves (for special.js: the cab of a truck, a coach). */
function shell(soup, b, lod) {
  const info = bodyInfo(b);
  if (lod.round) info.rounds = topRounding(b);
  soup.mirrorFrom(loftBody(soup, b, info, lod));
}

const KIT = Object.freeze({ wheel, shell });

/** Dark quad on the ground under the body: reads as the contact shadow. */
export function underShadow(soup, b) {
  const x = b.hw - 0.06;
  const z = b.L / 2 - 0.12;
  soup.quad([-x, 0.012, z], [x, 0.012, z], [x, 0.012, -z], [-x, 0.012, -z], MAT.UNDER);
}

/** The far level: boxes with the lamps painted on by the shader. */
function farBox(soup, b, info) {
  const L2 = b.L / 2;
  const hw = b.hw;
  const yb = Math.max(b.gc, 0.12);
  const belt = (b.belt[0] + b.belt[1]) / 2;
  if (b.cls === 'truck') {
    const zc = info.cabEnd - L2;
    const cabTop = interp(b.top, info.cabEnd * 0.6);
    const cw = b.width ? b.width[0][1] : hw;
    soup.box(-cw, yb + 0.2, -L2, cw, belt, zc, MAT.PAINT, 'ny');
    soup.box(-cw * 0.98, belt, -L2 + 0.35, cw * 0.98, cabTop, zc, MAT.PAINT, 'ny', { nz: MAT.GLASS });
    const boxY = b.bottom ? b.bottom[b.bottom.length - 1][1] : 1;
    soup.box(-hw, boxY, zc + 0.08, hw, b.H, L2, MAT.CARGO, '', { ny: MAT.UNDER });
  } else {
    // lower body, then the glasshouse as a narrower box
    const yTopLow = belt;
    soup.box(-hw, yb, -L2 + 0.05, hw, yTopLow, L2 - 0.05, MAT.PAINT, '', { ny: MAT.UNDER });
    const z0 = info.cowl - L2 + 0.15;
    const z1 = (info.rgEnd > 0 ? info.rgEnd : b.L - 0.08) - L2 - 0.1;
    const rw = hw * b.roofW;
    const yt = info.roofY;
    // trapezoid sides
    const G = MAT.GLASS;
    const back = info.rgStart > 0 ? G : b.cls === 'van' ? MAT.PAINT : G;
    soup.quad([hw - 0.02, belt, z1], [hw - 0.02, belt, z0], [rw, yt, z0 + 0.35], [rw, yt, z1 - 0.1], b.cls === 'van' && b.id !== 'minivan' ? MAT.PAINT : G);
    soup.quad([-hw + 0.02, belt, z0], [-hw + 0.02, belt, z1], [-rw, yt, z1 - 0.1], [-rw, yt, z0 + 0.35], b.cls === 'van' && b.id !== 'minivan' ? MAT.PAINT : G);
    soup.quad([-hw + 0.02, belt, z0], [-rw, yt, z0 + 0.35], [rw, yt, z0 + 0.35], [hw - 0.02, belt, z0], G);
    soup.quad([hw - 0.02, belt, z1], [rw, yt, z1 - 0.1], [-rw, yt, z1 - 0.1], [-hw + 0.02, belt, z1], back);
    soup.quad([-rw, yt, z0 + 0.35], [-rw, yt, z1 - 0.1], [rw, yt, z1 - 0.1], [rw, yt, z0 + 0.35], MAT.PAINT);
  }
  // wheels as dark blocks
  for (const z of [info.fz, info.rz]) {
    for (const s of [-1, 1]) {
      const x = s * info.wx;
      soup.box(x - b.ww / 2, 0, z - b.rw * 0.9, x + b.ww / 2, b.rw * 1.6, z + b.rw * 0.9, MAT.TYRE, s > 0 ? 'nx' : 'px');
    }
  }
}

/**
 * Geometry of one body type at one level.
 * @param {import('./catalog.js').BodyDef} b
 * @param {Object} lod one of LOD_DEFS
 * @returns {{pos: Float32Array, nrm: Float32Array, code: Float32Array, tris: number}}
 */
export function buildBody(b, lod) {
  if (b[lod.name]) lod = { ...lod, ...b[lod.name] };
  const info = bodyInfo(b);
  if (lod.round) info.rounds = topRounding(b);
  const soup = new Soup();
  if (b.build) {
    buildSpecial(soup, b, lod, KIT);
  } else if (lod.box) {
    farBox(soup, b, info);
  } else {
    const from = loftBody(soup, b, info, lod);
    soup.mirrorFrom(from);
    addWheels(soup, b, info, lod.wheelSegs, !lod.mirrors);
    if (lod.mirrors) mirrors(soup, b, info);
    if (lod.details) {
      handles(soup, b, info);
      plates(soup, b);
    }
    if (lod.extras) extras(soup, b, info);
    if (lod.extras && b.extras && b.extras.includes('wedding')) dressWedding(soup, b, info, !!lod.details, (u) => section(b, info, u));
  }
  underShadow(soup, b);
  return {
    pos: Float32Array.from(soup.p),
    nrm: Float32Array.from(soup.n),
    code: Float32Array.from(soup.c),
    tris: soup.tris,
  };
}

/**
 * Every type at every level.
 * @param {import('./catalog.js').BodyDef[]} [bodies]
 * @returns {Array<{name: string, perType: ReturnType<typeof buildBody>[]}>}
 */
export function buildAllLods(bodies = BODY) {
  return LOD_DEFS.map((lod) => ({ name: lod.name, perType: bodies.map((b) => buildBody(b, lod)) }));
}

/**
 * Pack one level into the two RGBA float textures the batch renderer fetches from: row block `type * rows`,
 * vertex `v` at texel `(v % width, type * rows + floor(v / width))`. Types with fewer vertices are padded with
 * degenerate triangles at the origin.
 * @param {{name: string, perType: ReturnType<typeof buildBody>[]}} lod
 * @param {number} [width] texture width
 * @returns {{name: string, vertices: number, width: number, rows: number, types: number, pos: Float32Array, nrm: Float32Array, tris: number[]}}
 */
export function packLod(lod, width = 1024) {
  let maxV = 0;
  for (const t of lod.perType) maxV = Math.max(maxV, t.code.length);
  const rows = Math.max(1, Math.ceil(maxV / width));
  const types = lod.perType.length;
  const texels = width * rows * types;
  const pos = new Float32Array(texels * 4);
  const nrm = new Float32Array(texels * 4);
  lod.perType.forEach((t, ti) => {
    const base = ti * rows * width;
    const n = t.code.length;
    for (let v = 0; v < n; v++) {
      const o = (base + v) * 4;
      pos[o] = t.pos[v * 3];
      pos[o + 1] = t.pos[v * 3 + 1];
      pos[o + 2] = t.pos[v * 3 + 2];
      pos[o + 3] = t.code[v];
      nrm[o] = t.nrm[v * 3];
      nrm[o + 1] = t.nrm[v * 3 + 1];
      nrm[o + 2] = t.nrm[v * 3 + 2];
      nrm[o + 3] = 0;
    }
    for (let v = n; v < rows * width; v++) {
      const o = (base + v) * 4;
      pos[o + 3] = MAT.UNDER;
      nrm[o + 1] = 1;
    }
  });
  return { name: lod.name, vertices: maxV, width, rows, types, pos, nrm, tris: lod.perType.map((t) => t.tris) };
}
