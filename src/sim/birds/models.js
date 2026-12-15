/**
 * Procedural bird models: geometry as plain typed arrays (no three.js, so the shapes are unit tested in node).
 *
 * Every detailed model exists in two poses with the same topology, and the vertex shader blends between them:
 * - `position` / `normal`: **flying**, body level, neck stretched, wings spread flat, feet tucked. The origin
 *   is the body centre.
 * - `fold` / `foldNormal`: **standing** (for the duck: swimming), wings folded on the back, on its feet. The
 *   origin is the point on the ground between the feet (for the duck: on the waterline).
 *
 * Modelling space: x to the bird's right, y up, z forward (towards the bill), metres at the family's
 * reference size (`FAMILY_LENGTH`). The shader maps z onto the heading; that map is a reflection, so the
 * index buffer is written with the opposite winding (see `Builder.finish`).
 *
 * Vertex attributes besides the two poses:
 * - `bird` (x4): `x` wing coordinate: 0 on the body, `side * (1 + s)` on a wing (`s` 0 at the shoulder .. 1 at
 *   the tip, side +1 right / -1 left); `y` head weight 0..1 (head bob, pecking reach, looking around);
 *   `z` leg coordinate: 0, or `side * (1 + w)` with `w` 0 at the hip .. 1 at the foot; `w` chord position on a
 *   wing (0 leading edge .. 1 trailing edge), 1 on the tail, else 0;
 * - `paint` (x4): `x` palette region seen from outside / above, `y` region of the back face (underwing),
 *   `z` shade multiplier baked per vertex, `w` iridescence weight.
 */
import { FAMILY_LENGTH } from './species.js';

/** Regions per family palette row (the uniform array holds `MAX_VARIANTS * MAX_REGIONS` colours). */
export const MAX_REGIONS = 16;
export const MAX_VARIANTS = 5;

const V = (x, y, z) => [x, y, z];

class Builder {
  constructor() {
    this.pos = [];
    this.fold = [];
    this.bird = [];
    this.paint = [];
    this.idx = [];
  }

  /**
   * @param {number[]} fly position in the flying pose @param {number[]} stand position in the standing pose
   * @param {{wing?: number, head?: number, leg?: number, aux?: number, region?: number, under?: number, shade?: number, irid?: number}} a
   * @returns {number} vertex index
   */
  vert(fly, stand, a = {}) {
    const i = this.pos.length / 3;
    this.pos.push(fly[0], fly[1], fly[2]);
    this.fold.push(stand[0], stand[1], stand[2]);
    this.bird.push(a.wing || 0, a.head || 0, a.leg || 0, a.aux || 0);
    const region = a.region || 0;
    this.paint.push(region, a.under !== undefined ? a.under : region, a.shade !== undefined ? a.shade : 1, a.irid || 0);
    return i;
  }

  tri(a, b, c) {
    this.idx.push(a, b, c);
  }

  quad(a, b, c, d) {
    this.idx.push(a, b, c, a, c, d);
  }

  /** Area-weighted vertex normals of one pose. */
  _normals(p) {
    const n = new Float32Array(p.length);
    const idx = this.idx;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3;
      const b = idx[t + 1] * 3;
      const c = idx[t + 2] * 3;
      const ux = p[b] - p[a];
      const uy = p[b + 1] - p[a + 1];
      const uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a];
      const vy = p[c + 1] - p[a + 1];
      const vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) {
        n[k] += nx;
        n[k + 1] += ny;
        n[k + 2] += nz;
      }
    }
    for (let k = 0; k < n.length; k += 3) {
      const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1;
      n[k] /= l;
      n[k + 1] /= l;
      n[k + 2] /= l;
    }
    return n;
  }

  finish() {
    const position = new Float32Array(this.pos);
    const fold = new Float32Array(this.fold);
    const normal = this._normals(position);
    const foldNormal = this._normals(fold);
    // Triangles are wound counter-clockwise seen from outside in modelling space. The shader's map onto the
    // world (z forward -> heading) mirrors the model, so the index buffer gets the opposite order.
    const index = new Uint16Array(this.idx.length);
    for (let t = 0; t < this.idx.length; t += 3) {
      index[t] = this.idx[t];
      index[t + 1] = this.idx[t + 2];
      index[t + 2] = this.idx[t + 1];
    }
    return {
      position,
      normal,
      fold,
      foldNormal,
      bird: new Float32Array(this.bird),
      paint: new Float32Array(this.paint),
      index,
      vertices: position.length / 3,
      triangles: index.length / 3,
    };
  }
}

/* ------------------------------------------------------------------------------------------ the loft */

/**
 * One cross-section of a spine: `[z, y, rx, ryTop, ryBottom]`.
 * @typedef {[number, number, number, number, number]} Station
 */

/** Point of the body surface: station `st` with its dorsal direction `(uy, uz)`, at angle `phi` from the top. */
function ringPoint(st, uy, uz, phi) {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const ry = c >= 0 ? st[3] : st[4];
  return V(st[2] * s, st[1] + uy * ry * c, st[0] + uz * ry * c);
}

/** Dorsal direction (perpendicular to the spine in the y-z plane) at every station. */
function dorsals(stations) {
  const out = [];
  const K = stations.length;
  for (let k = 0; k < K; k++) {
    const a = stations[Math.max(0, k - 1)];
    const b = stations[Math.min(K - 1, k + 1)];
    let tz = b[0] - a[0];
    let ty = b[1] - a[1];
    const l = Math.hypot(tz, ty) || 1;
    tz /= l;
    ty /= l;
    // tangent (ty, tz) in (y, z); the dorsal is the tangent turned by 90 degrees towards +y
    out.push([tz, -ty]);
  }
  return out;
}

/**
 * Body of revolution-like skin over a spine given in both poses. Station 0 is the rear end, the last one the
 * tip of the bill; both ends close in a point.
 * @param {Builder} b
 * @param {Station[]} fly @param {Station[]} stand
 * @param {number} sides
 * @param {(k: number, phi: number) => Object} paint vertex attributes of station `k` at angle `phi`
 */
function loft(b, fly, stand, sides, paint) {
  const K = fly.length;
  const df = dorsals(fly);
  const ds = dorsals(stand);
  const rings = [];
  for (let k = 0; k < K; k++) {
    const ring = [];
    const apex = k === 0 || k === K - 1;
    const n = apex ? 1 : sides;
    for (let j = 0; j < n; j++) {
      const phi = apex ? 0 : (j / sides) * Math.PI * 2;
      const pf = apex ? V(0, fly[k][1], fly[k][0]) : ringPoint(fly[k], df[k][0], df[k][1], phi);
      const ps = apex ? V(0, stand[k][1], stand[k][0]) : ringPoint(stand[k], ds[k][0], ds[k][1], phi);
      ring.push(b.vert(pf, ps, paint(k, phi)));
    }
    rings.push(ring);
  }
  for (let k = 0; k < K - 1; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    for (let j = 0; j < sides; j++) {
      const j1 = (j + 1) % sides;
      if (r0.length === 1) b.tri(r0[0], r1[j], r1[j1]);
      else if (r1.length === 1) b.tri(r0[j], r1[0], r0[j1]);
      else {
        // outward = tangent x ring direction
        b.tri(r0[j], r1[j], r0[j1]);
        b.tri(r0[j1], r1[j], r1[j1]);
      }
    }
  }
}

/** Interpolated section of a spine at the point of the y-z plane nearest to `(y, z)`: centre and radii. */
function sectionAt(stations, y, z) {
  let best = Infinity;
  let out = stations[0];
  for (let k = 0; k < stations.length - 1; k++) {
    const a = stations[k];
    const c = stations[k + 1];
    const dz = c[0] - a[0];
    const dy = c[1] - a[1];
    const l2 = dz * dz + dy * dy || 1e-9;
    const t = Math.min(1, Math.max(0, ((z - a[0]) * dz + (y - a[1]) * dy) / l2));
    const pz = a[0] + dz * t;
    const py = a[1] + dy * t;
    const d = (z - pz) ** 2 + (y - py) ** 2;
    if (d < best) {
      best = d;
      out = [pz, py, a[2] + (c[2] - a[2]) * t, a[3] + (c[3] - a[3]) * t, a[4] + (c[4] - a[4]) * t];
    }
  }
  return out;
}

/** Half width of the body skin at a point of the y-z plane (0 outside the body's height there). */
function halfWidthAt(stations, y, z) {
  const s = sectionAt(stations, y, z);
  const d = Math.hypot(y - s[1], z - s[0]);
  const ry = y >= s[1] ? s[3] : s[4];
  if (ry <= 1e-6 || d >= ry) return 0;
  return s[2] * Math.sqrt(1 - (d / ry) ** 2);
}

/* ------------------------------------------------------------------------------------- wings and tail */

/**
 * Both wings.
 * @param {Builder} b
 * @param {Object} w wing description: `shoulder` [x, y, z] (flying pose), `half` length from shoulder to tip,
 *   `st` stations `[s, leading z, trailing z]` relative to the shoulder, `camber`, `paint(s, c)`,
 *   `rest` the folded wing as a patch on the flank: `o` [y, z] front upper corner, `rear` [dy, dz] to the
 *   wing tip, `down` [dy, dz] height of the patch, `pad`
 * @param {Station[]} stand standing spine, for the width of the body under the folded wing
 */
function wings(b, w, stand) {
  const rest = w.rest;
  for (const side of [1, -1]) {
    const cols = [];
    const tris = [];
    for (const [s, le, te] of w.st) {
      const col = [];
      for (const c of [0, 0.42, 1]) {
        const z = w.shoulder[2] + le + (te - le) * c;
        const y = w.shoulder[1] + w.camber * Math.sin(Math.PI * Math.min(1, c * 1.15)) * (1 - 0.6 * s);
        const fly = V(side * (w.shoulder[0] + s * w.half), y, z);

        // Folded: the arm lies along the top of the flank with its feathers pointing back, the hand under it
        // along the lower edge with the primaries reaching furthest back.
        const hand = Math.min(1, Math.max(0, (s - 0.5) / 0.5));
        const v = Math.min(1, s / 0.5);
        const rInner = 0.04 + 0.68 * c;
        const r = rInner + (0.98 - 0.12 * (1 - c) - rInner) * hand;
        const taper = 1 - 0.72 * r;
        const fy = rest.o[0] + rest.rear[0] * r + rest.down[0] * v * taper;
        const fz = rest.o[1] + rest.rear[1] * r + rest.down[1] * v * taper;
        const hw = halfWidthAt(stand, fy, fz);
        const stand_ = V(side * (hw + rest.pad * (1 - 0.6 * r)), fy, fz);

        const a = w.paint(s, c);
        col.push(b.vert(fly, stand_, { wing: side * (1 + s), aux: c, region: a[0], under: a[1], shade: a[2] !== undefined ? a[2] : 1 }));
      }
      cols.push(col);
    }
    for (let m = 0; m < cols.length - 1; m++) {
      const p = cols[m];
      const q = cols[m + 1];
      for (let r = 0; r < 2; r++) {
        // top face up on the right wing; mirrored on the left
        if (side > 0) {
          b.tri(p[r], q[r], p[r + 1]);
          b.tri(p[r + 1], q[r], q[r + 1]);
        } else {
          b.tri(p[r], p[r + 1], q[r]);
          b.tri(p[r + 1], q[r + 1], q[r]);
        }
        tris.push([p[r], q[r], p[r + 1]], [p[r + 1], q[r], q[r + 1]]);
      }
    }
    // A flat triangle between three points of a round flank cuts through the body: push the folded wing out
    // until the middle of every triangle and of every edge is clear of it.
    const f = b.fold;
    const clear = rest.pad * 0.5;
    for (let pass = 0; pass < 6; pass++) {
      for (const t of tris) {
        for (const [wa, wb, wc] of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) {
          const x = wa * f[t[0] * 3] + wb * f[t[1] * 3] + wc * f[t[2] * 3];
          const y = wa * f[t[0] * 3 + 1] + wb * f[t[1] * 3 + 1] + wc * f[t[2] * 3 + 1];
          const z = wa * f[t[0] * 3 + 2] + wb * f[t[1] * 3 + 2] + wc * f[t[2] * 3 + 2];
          const need = halfWidthAt(stand, y, z) + clear - side * x;
          if (need > 0) for (const i of t) f[i * 3] += side * need * 0.8;
        }
      }
    }
    if (w.fingers) fingers(b, w, side, cols[cols.length - 1]);
  }
}

/**
 * The slotted primaries of a broad wing (crows): narrow feathers fanned out beyond the last station, with gaps
 * between them, the corvid's "fingers". Folded, each collapses onto the tip of the folded wing.
 * @param {Builder} b @param {Object} w wing description with `fingers` `{len: number[], fan: [front, back]
 *   (rad, positive sweeps back), fill: 0..1 share of the tip chord under feathers}`
 * @param {number} side @param {number[]} tip vertex indices of the tip column at chord 0, 0.42, 1
 */
function fingers(b, w, side, tip) {
  const F = w.fingers;
  const n = F.len.length;
  const [s0, le, te] = w.st[w.st.length - 1];
  const f = b.fold;
  const foldAt = (c) => {
    const i = c < 0.42 ? tip[0] : tip[1];
    const j = c < 0.42 ? tip[1] : tip[2];
    const t = c < 0.42 ? c / 0.42 : (c - 0.42) / 0.58;
    return V(f[i * 3] + (f[j * 3] - f[i * 3]) * t, f[i * 3 + 1] + (f[j * 3 + 1] - f[i * 3 + 1]) * t, f[i * 3 + 2] + (f[j * 3 + 2] - f[i * 3 + 2]) * t);
  };
  const x0 = w.shoulder[0] + s0 * w.half;
  const y0 = w.shoulder[1];
  for (let k = 0; k < n; k++) {
    const cm = (k + 0.5) / n;
    const ca = cm - (0.5 * F.fill) / n;
    const cb = cm + (0.5 * F.fill) / n;
    const zc = (c) => w.shoulder[2] + le + (te - le) * c;
    const ang = F.fan[0] + (F.fan[1] - F.fan[0]) * cm;
    const len = F.len[k];
    const ax = x0 + len * Math.cos(ang);
    const az = zc(cm) - len * Math.sin(ang);
    const sa = s0 + (ax - x0) / w.half;
    const a = w.paint(1, cm);
    const at = (c, sx) => ({ wing: side * (1 + sx), aux: c, region: a[0], under: a[1], shade: a[2] !== undefined ? a[2] : 1 });
    const A = b.vert(V(side * x0, y0, zc(ca)), foldAt(ca), at(ca, s0));
    const B = b.vert(V(side * x0, y0, zc(cb)), foldAt(cb), at(cb, s0));
    // a blunt end, half as wide as the base, across the feather's own direction
    const hw = (0.25 * F.fill * (te - le)) / n;
    const ty = y0 - (0.004 * len) / 0.08;
    const tipFold = foldAt(cm);
    tipFold[1] -= 0.002;
    const tipFold2 = foldAt(cm);
    tipFold2[1] -= 0.003;
    const C = b.vert(V(side * (ax + Math.sin(ang) * hw), ty, az + Math.cos(ang) * hw), tipFold, at(ca, sa));
    const D = b.vert(V(side * (ax - Math.sin(ang) * hw), ty, az - Math.cos(ang) * hw), tipFold2, at(cb, sa));
    if (side > 0) {
      b.tri(A, C, B);
      b.tri(B, C, D);
    } else {
      b.tri(A, B, C);
      b.tri(B, D, C);
    }
  }
}

/**
 * Tail fan.
 * @param {Builder} b
 * @param {Object} t `fly`: {base [y, z], len, spread (half angle), width (of the base)}, `stand`: {base, dir
 *   [dy, dz] unit, len, spread}, `n` feathers across, `paint(u, v)` with u 0 base .. 1 tip, v -1 left .. 1 right
 */
function tail(b, t) {
  const n = t.n || 4;
  const rows = [0, 0.7, 1];
  const grid = [];
  for (const u of rows) {
    const row = [];
    for (let i = 0; i <= n; i++) {
      const v = (i / n) * 2 - 1;
      const round = 1 - (t.round !== undefined ? t.round : 0.12) * v * v;
      const af = v * t.fly.spread;
      const lf = t.fly.len * u * round;
      const fly = V(t.fly.width * v * (1 - u) + Math.sin(af) * lf, t.fly.base[0], t.fly.base[1] - Math.cos(af) * lf);
      const as = v * t.stand.spread;
      const ls = t.stand.len * u * round;
      const side = t.stand.width * v * (1 - u) + Math.sin(as) * ls;
      const stand = V(side, t.stand.base[0] + t.stand.dir[0] * Math.cos(as) * ls, t.stand.base[1] + t.stand.dir[1] * Math.cos(as) * ls);
      const a = t.paint(u, v);
      row.push(b.vert(fly, stand, { aux: 1, region: a[0], under: a[1] !== undefined ? a[1] : a[0], shade: a[2] !== undefined ? a[2] : 1 }));
    }
    grid.push(row);
  }
  for (let r = 0; r < rows.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      // top face up: the fan runs backwards (-z), right is +x
      b.tri(grid[r][i], grid[r][i + 1], grid[r + 1][i]);
      b.tri(grid[r][i + 1], grid[r + 1][i + 1], grid[r + 1][i]);
    }
  }
}

/**
 * Legs and feet.
 * @param {Builder} b
 * @param {Object} l `hip` [x, y, z] standing, `foot` [y, z] ankle on the ground, `r` leg radius, `toe` length,
 *   `tuck` [x, y, z] where the foot goes in flight, `region`, `web` true for a webbed foot
 */
function legs(b, l) {
  for (const side of [1, -1]) {
    const hx = side * l.hip[0];
    const at = (w, p, q) => b.vert(q, p, { leg: side * (1 + w), region: l.region, shade: l.shade || 1 });
    const tuckHip = V(side * l.tuck[0], l.tuck[1], l.tuck[2]);
    const tuckFoot = V(side * l.tuck[0], l.tuck[1] - 0.004, l.tuck[2] - l.toe * 0.9);
    // tarsus: a three-sided prism from the hip to the ankle
    const top = [];
    const bot = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const dx = Math.cos(a) * l.r;
      const dz = Math.sin(a) * l.r;
      top.push(at(0, V(hx + dx * 1.4, l.hip[1], l.hip[2] + dz * 1.4), V(tuckHip[0] + dx, tuckHip[1], tuckHip[2] + dz)));
      bot.push(at(0.9, V(hx + dx, l.foot[0] + 0.004, l.foot[1] + dz), V(tuckFoot[0] + dx, tuckFoot[1], tuckFoot[2] + dz + l.toe * 0.5)));
    }
    for (let k = 0; k < 3; k++) {
      const k1 = (k + 1) % 3;
      b.tri(top[k], top[k1], bot[k]);
      b.tri(top[k1], bot[k1], bot[k]);
    }
    // foot: three toes forward and one back, flat on the ground
    const y = l.foot[0] + 0.003;
    const heel = at(1, V(hx, y + 0.004, l.foot[1]), V(tuckFoot[0], tuckFoot[1], tuckFoot[2] + l.toe * 0.5));
    const spread = l.web ? 0.75 : 0.55;
    const tips = [];
    for (const ang of [-spread, 0, spread]) {
      const len = l.toe * (ang === 0 ? 1 : 0.85);
      tips.push(at(1, V(hx + Math.sin(ang) * len, y, l.foot[1] + Math.cos(ang) * len), V(tuckFoot[0] + Math.sin(ang) * len * 0.3, tuckFoot[1], tuckFoot[2])));
    }
    const back = at(1, V(hx, y, l.foot[1] - l.toe * 0.35), V(tuckFoot[0], tuckFoot[1], tuckFoot[2] + l.toe * 0.6));
    if (l.web) {
      b.tri(heel, tips[0], tips[1]);
      b.tri(heel, tips[1], tips[2]);
    } else {
      const wd = l.r * 0.9;
      for (const tip of tips) {
        const pf = b.fold;
        const tx = pf[tip * 3];
        const tz = pf[tip * 3 + 2];
        const nx = -(tz - l.foot[1]);
        const nz = tx - hx;
        const nl = Math.hypot(nx, nz) || 1;
        const sidePt = at(1, V(hx + (nx / nl) * wd, y + 0.003, l.foot[1] + (nz / nl) * wd), V(tuckFoot[0], tuckFoot[1], tuckFoot[2] + l.toe * 0.5));
        b.tri(heel, sidePt, tip);
      }
    }
    b.tri(heel, bot[0], back);
  }
}

/**
 * Eyes: a small diamond on each side of the head.
 * @param {Builder} b
 * @param {Object} e `fly` [x, y, z], `stand` [x, y, z] centre on the right side, `r` radius, `region`,
 *   optional `ring` region of a second, larger diamond behind it (eye ring, cheek patch)
 */
function eyes(b, e) {
  const diamond = (side, r, out, region, shade) => {
    const mk = (dy, dz) =>
      b.vert(V(side * (e.fly[0] + out), e.fly[1] + dy, e.fly[2] + dz), V(side * (e.stand[0] + out), e.stand[1] + dy, e.stand[2] + dz), {
        head: 1,
        region,
        shade,
      });
    const up = mk(r, 0);
    const front = mk(0, r);
    const down = mk(-r, 0);
    const rear = mk(0, -r);
    // outward is +x on the right side
    if (side > 0) {
      b.tri(up, front, down);
      b.tri(up, down, rear);
    } else {
      b.tri(up, down, front);
      b.tri(up, rear, down);
    }
  };
  for (const side of [1, -1]) {
    if (e.ring !== undefined) diamond(side, e.r * (e.ringScale || 2.2), 0.0006, e.ring, 1);
    diamond(side, e.r, 0.0014, e.region, 1);
  }
}

/* --------------------------------------------------------------------------------------- the families */

/** Belly darker, back lighter: a little baked shading so the bird reads as round under flat light. */
const roundShade = (phi) => 0.86 + 0.14 * Math.cos(phi);
/** 0 on the back .. 1 on the belly. */
const ventral = (phi) => 0.5 - 0.5 * Math.cos(phi);

function buildPigeon() {
  const b = new Builder();
  const R = { BODY: 0, HEAD: 1, NECK: 2, BREAST: 3, WING: 4, BAR: 5, PRIMARY: 6, UNDERWING: 7, RUMP: 8, TAIL: 9, TAILBAND: 10, BILL: 11, CERE: 12, EYE: 13, FEET: 14, BELLY: 15 };
  /** @type {Station[]} */
  const stand = [
    [-0.085, 0.075, 0.004, 0.004, 0.004],
    [-0.062, 0.084, 0.034, 0.026, 0.03],
    [-0.026, 0.099, 0.049, 0.04, 0.05],
    [0.01, 0.112, 0.053, 0.044, 0.058],
    [0.042, 0.128, 0.047, 0.04, 0.053],
    [0.06, 0.152, 0.031, 0.027, 0.035],
    [0.066, 0.172, 0.021, 0.02, 0.022],
    [0.074, 0.19, 0.021, 0.021, 0.02],
    [0.092, 0.191, 0.013, 0.012, 0.011],
    [0.1, 0.188, 0.0065, 0.006, 0.005],
    [0.121, 0.182, 0.001, 0.001, 0.001],
  ];
  /** @type {Station[]} */
  const fly = [
    [-0.105, 0.0, 0.004, 0.004, 0.004],
    [-0.08, 0.002, 0.03, 0.022, 0.024],
    [-0.04, 0.004, 0.046, 0.036, 0.042],
    [0.0, 0.004, 0.052, 0.04, 0.05],
    [0.04, 0.004, 0.047, 0.038, 0.046],
    [0.07, 0.008, 0.032, 0.027, 0.032],
    [0.09, 0.012, 0.022, 0.02, 0.022],
    [0.108, 0.016, 0.021, 0.02, 0.019],
    [0.126, 0.014, 0.013, 0.012, 0.011],
    [0.134, 0.011, 0.0065, 0.006, 0.005],
    [0.155, 0.006, 0.001, 0.001, 0.001],
  ];
  const DROP = 0.022; // short legs: the body rides low
  for (const st of stand) st[1] -= DROP;
  const headW = [0, 0, 0, 0, 0.05, 0.35, 0.75, 1, 1, 1, 1];
  loft(b, fly, stand, 8, (k, phi) => {
    const v = ventral(phi);
    let region = R.BODY;
    let irid = 0;
    if (k <= 1) region = v < 0.5 ? R.RUMP : R.BELLY;
    else if (k === 2) region = v < 0.35 ? R.RUMP : v > 0.6 ? R.BELLY : R.BODY;
    else if (k === 3) region = v > 0.6 ? R.BELLY : R.BODY;
    else if (k === 4) region = v > 0.45 ? R.BREAST : R.BODY;
    else if (k === 5 || k === 6) {
      region = R.NECK;
      irid = k === 5 ? 0.4 : 0.9;
    } else if (k === 7 || k === 8) region = R.HEAD;
    else if (k === 9) region = v < 0.5 ? R.CERE : R.BILL;
    else region = R.BILL;
    return { head: headW[k], region, shade: roundShade(phi), irid };
  });
  wings(
    b,
    {
      shoulder: [0.034, 0.022, 0.034],
      half: 0.291,
      camber: 0.012,
      st: [
        [0, 0.03, -0.085],
        [0.2, 0.04, -0.087],
        [0.42, 0.048, -0.078],
        [0.65, 0.03, -0.062],
        [0.85, 0.0, -0.05],
        [1, -0.05, -0.064],
      ],
      paint: (s, c) => {
        // two black bars across the inner wing, dark primaries
        if (s > 0.55) return [c > 0.4 || s > 0.9 ? R.PRIMARY : R.WING, R.UNDERWING, s > 0.9 ? 0.85 : 1];
        if (c > 0.9) return [R.BAR, R.UNDERWING];
        return [R.WING, R.UNDERWING];
      },
      rest: { o: [0.158 - DROP, 0.052], rear: [-0.078, -0.168], down: [-0.07, 0.022], pad: 0.006 },
    },
    stand,
  );
  // The second bar: a strip of the inner wing at mid chord is coloured through the chord station at 0.42.
  for (let i = 0; i < b.bird.length / 4; i++) {
    const s = Math.abs(b.bird[i * 4]) - 1;
    if (s >= 0 && s < 0.5 && Math.abs(b.bird[i * 4 + 3] - 0.42) < 0.01 && s > 0.05) b.paint[i * 4] = R.BAR;
  }
  tail(b, {
    n: 4,
    fly: { base: [0.004, -0.088], len: 0.1, spread: 0.5, width: 0.022 },
    stand: { base: [0.08 - DROP, -0.07], dir: [-0.42, -0.907], len: 0.092, spread: 0.26, width: 0.024 },
    paint: (u) => [u > 0.85 ? R.TAILBAND : u > 0.6 ? R.TAILBAND : R.TAIL, undefined, u > 0.85 ? 1 : 1],
  });
  legs(b, { hip: [0.022, 0.066 - DROP, 0.004], foot: [0, 0.0], r: 0.0042, toe: 0.03, tuck: [0.018, -0.03, -0.05], region: R.FEET });
  eyes(b, { fly: [0.0195, 0.02, 0.112], stand: [0.0195, 0.194 - DROP, 0.079], r: 0.0045, region: R.EYE });
  const g = b.finish();
  return {
    ...g,
    regions: R,
    // amp: flap amplitude (rad), dihedral: wing angle in a glide, outer: extra swing of the tip, droop: how
    // far the outer wing hangs in a glide (the gull's arched wing)
    wing: { amp: 1.0, dihedral: 0.42, outer: 0.35, droop: 0.0, pivot: [0.03, 0.02] },
    // stride (m per cycle of both legs), head bob amplitude (m), hop height (m), body roll (rad), kind 0 walk / 1 hop
    gait: { stride: 0.09, bob: 0.03, hop: 0, roll: 0.05, kind: 0, lift: 0.014 },
    hip: [0.07 - DROP, 0.004],
    headPivot: [0.16 - DROP, 0.064],
    peck: 1.25,
    swimDrop: 0.05,
    irid: ['#3f8a6a', '#8a4f9a'],
    mottleFreq: 95,
    palettes: [
      // BODY HEAD NECK BREAST WING BAR PRIMARY UNDERWING RUMP TAIL TAILBAND BILL CERE EYE FEET BELLY  (hex, or [hex, mottle])
      ['#7F8791', '#4F5661', '#4b5560', '#6c6f80', '#A3ABB5', '#23252a', '#555b65', '#d6dade', '#e6e6e3', '#6f7781', '#2a2c31', '#2b2b2e', '#e6e3de', '#d9702b', '#a8544c', '#8a9099'],
      ['#757c86', '#4a505a', '#48515b', '#666a7a', ['#7d848d', 0.6], '#23252a', '#4a4f58', '#c9ced3', '#7b828b', '#69717a', '#2a2c31', '#2b2b2e', '#e6e3de', '#d9702b', '#a8544c', '#7f868f'],
      ['#2e3036', '#25272c', '#2c3238', '#2f3038', '#2c2e33', '#1c1d20', '#222326', '#55585e', '#30323a', '#26282c', '#1b1c1f', '#232325', '#cfccc7', '#d9702b', '#9c3a35', '#33353b'],
      ['#8a5a45', '#7a4a3a', '#7a5050', '#8a5648', '#cdbfb3', '#7a4633', '#d8cfc6', '#e2dcd6', '#d8cfc6', '#cfc4ba', '#b39a8a', '#4a3a34', '#e6e3de', '#d9702b', '#a8544c', '#a37a66'],
      [['#9aa0a8', 0.0], '#e4e3df', '#6b7480', '#8c8f9c', ['#dfe1e3', 0.35], '#3a3c42', '#ecece8', '#e9e9e6', '#ecece8', '#8c929a', '#3a3c42', '#3a3432', '#e6e3de', '#d9702b', '#a8544c', '#e6e6e2'],
    ],
  };
}

function buildGull() {
  const b = new Builder();
  const R = { BODY: 0, HEAD: 1, MANTLE: 2, WING: 3, WINGTIP: 4, TIPSPOT: 5, UNDERWING: 6, TAIL: 7, BILL: 8, BILLSPOT: 9, LEGS: 10, EYE: 11, TRAIL: 12, TAILBAND: 13, UNDERTIP: 14, EAR: 15 };
  const dy = -0.03;
  /** @type {Station[]} */
  const stand = [
    [-0.2, 0.17 + dy, 0.005, 0.005, 0.005],
    [-0.15, 0.18 + dy, 0.045, 0.038, 0.04],
    [-0.08, 0.195 + dy, 0.072, 0.058, 0.066],
    [0.0, 0.21 + dy, 0.082, 0.066, 0.08],
    [0.07, 0.225 + dy, 0.074, 0.06, 0.076],
    [0.12, 0.25 + dy, 0.052, 0.044, 0.052],
    [0.14, 0.285 + dy, 0.036, 0.033, 0.035],
    [0.152, 0.32 + dy, 0.034, 0.034, 0.032],
    [0.18, 0.325 + dy, 0.024, 0.022, 0.022],
    [0.198, 0.32 + dy, 0.012, 0.013, 0.012],
    [0.235, 0.314 + dy, 0.008, 0.01, 0.011],
    [0.264, 0.302 + dy, 0.001, 0.001, 0.001],
  ];
  /** @type {Station[]} */
  const fly = [
    [-0.2, 0.0, 0.005, 0.005, 0.005],
    [-0.155, 0.002, 0.042, 0.034, 0.036],
    [-0.085, 0.004, 0.07, 0.054, 0.06],
    [0.0, 0.004, 0.08, 0.06, 0.072],
    [0.075, 0.004, 0.072, 0.056, 0.068],
    [0.135, 0.008, 0.05, 0.042, 0.048],
    [0.17, 0.014, 0.036, 0.032, 0.034],
    [0.2, 0.02, 0.034, 0.033, 0.031],
    [0.228, 0.02, 0.024, 0.022, 0.022],
    [0.244, 0.016, 0.012, 0.013, 0.012],
    [0.278, 0.01, 0.008, 0.01, 0.011],
    [0.305, 0.0, 0.001, 0.001, 0.001],
  ];
  const headW = [0, 0, 0, 0, 0, 0.3, 0.75, 1, 1, 1, 1, 1];
  loft(b, fly, stand, 8, (k, phi) => {
    const v = ventral(phi);
    let region = R.BODY;
    if (k >= 1 && k <= 4 && v < 0.32) region = k === 1 ? R.BODY : R.MANTLE;
    else if (k === 5 && v < 0.2) region = R.MANTLE;
    else if (k === 6) region = v < 0.9 ? R.HEAD : R.BODY;
    else if (k === 7 || k === 8) region = R.HEAD;
    else if (k === 9) region = R.BILL;
    else if (k === 10) region = v > 0.6 ? R.BILLSPOT : R.BILL;
    else if (k === 11) region = R.BILL;
    return { head: headW[k], region, shade: 0.88 + 0.12 * Math.cos(phi) };
  });
  wings(
    b,
    {
      shoulder: [0.05, 0.03, 0.06],
      half: 0.65,
      camber: 0.02,
      st: [
        [0, 0.06, -0.11],
        [0.22, 0.075, -0.105],
        [0.45, 0.085, -0.085],
        [0.68, 0.04, -0.085],
        [0.87, -0.035, -0.098],
        [1, -0.125, -0.14],
      ],
      paint: (s, c) => {
        if (s >= 0.999) return [R.TIPSPOT, R.UNDERTIP];
        if (s > 0.8) return [R.WINGTIP, R.UNDERTIP];
        if (s > 0.6 && c > 0.3) return [c > 0.9 ? R.WINGTIP : R.WING, R.UNDERWING];
        if (c > 0.9) return [R.TRAIL, R.UNDERWING];
        return [R.WING, R.UNDERWING];
      },
      rest: { o: [0.262 + dy, 0.105], rear: [-0.075, -0.445], down: [-0.1, 0.02], pad: 0.008 },
    },
    stand,
  );
  tail(b, {
    n: 4,
    fly: { base: [0.004, -0.17], len: 0.125, spread: 0.42, width: 0.03 },
    stand: { base: [0.178 + dy, -0.17], dir: [-0.12, -0.993], len: 0.125, spread: 0.16, width: 0.028 },
    paint: (u) => [u > 0.6 ? R.TAILBAND : R.TAIL],
  });
  legs(b, { hip: [0.03, 0.105, -0.01], foot: [0, -0.012], r: 0.006, toe: 0.05, tuck: [0.02, -0.04, -0.13], region: R.LEGS, web: true });
  eyes(b, { fly: [0.0315, 0.026, 0.208], stand: [0.0315, 0.326 + dy, 0.162], r: 0.006, region: R.EYE, ring: R.EAR, ringScale: 2.0 });
  const g = b.finish();
  const W = '#F1F1EE';
  return {
    ...g,
    regions: R,
    wing: { amp: 0.55, dihedral: 0.12, outer: 0.5, droop: 0.34, pivot: [0.045, 0.03] },
    gait: { stride: 0.16, bob: 0.008, hop: 0, roll: 0.04, kind: 0, lift: 0.02 },
    hip: [0.1, -0.01],
    headPivot: [0.25, 0.14],
    peck: 0.9,
    swimDrop: 0.115,
    irid: ['#000000', '#000000'],
    mottleFreq: 46,
    palettes: [
      // BODY HEAD MANTLE WING WINGTIP TIPSPOT UNDERWING TAIL BILL BILLSPOT LEGS EYE TRAIL TAILBAND UNDERTIP EAR
      [W, W, '#B4BAC1', '#B4BAC1', '#1B1C1E', '#f2f2ef', '#f0f0ee', W, '#E2C23A', '#C8352B', '#D9A3A0', '#2a2416', '#f2f2ef', W, '#4a4b4f', W],
      [['#8B7B68', 0.55], ['#a39683', 0.4], ['#7d6e5c', 0.6], ['#7d6e5c', 0.6], '#3a322b', '#3a322b', ['#8f8172', 0.4], ['#8a7a68', 0.5], '#2a2623', '#2a2623', '#a08a80', '#15120f', '#6e6052', '#3a322b', '#4f463d', ['#a39683', 0.4]],
      [W, W, '#99a1aa', '#99a1aa', '#1B1C1E', '#f2f2ef', '#f0f0ee', W, '#B9B94A', '#B9B94A', '#A9AD52', '#17140f', '#f2f2ef', W, '#4a4b4f', W],
      [W, '#4a3328', '#C9CED4', '#C9CED4', '#1B1C1E', '#1B1C1E', '#f0f0ee', W, '#8E2B2B', '#8E2B2B', '#8E2B2B', '#f0eee8', '#f2f2ef', W, '#55565a', '#4a3328'],
      [W, '#ecece9', '#C9CED4', '#C9CED4', '#1B1C1E', '#1B1C1E', '#f0f0ee', W, '#A83A32', '#4a2a28', '#A83A32', '#17140f', '#f2f2ef', W, '#55565a', '#4d4a48'],
    ],
  };
}

function buildCrow() {
  const b = new Builder();
  const R = { BODY: 0, HEAD: 1, BIB: 2, WING: 3, UNDERWING: 4, TAIL: 5, BILL: 6, LEGS: 7, EYE: 8, NAPE: 9, BELLY: 10 };
  /** @type {Station[]} */
  const stand = [
    [-0.13, 0.13, 0.005, 0.005, 0.005],
    [-0.09, 0.142, 0.045, 0.036, 0.04],
    [-0.035, 0.16, 0.066, 0.054, 0.062],
    [0.025, 0.178, 0.072, 0.058, 0.07],
    [0.075, 0.2, 0.062, 0.052, 0.062],
    [0.105, 0.232, 0.044, 0.04, 0.044],
    [0.12, 0.262, 0.034, 0.032, 0.034],
    [0.135, 0.288, 0.033, 0.03, 0.031],
    [0.162, 0.288, 0.024, 0.021, 0.022],
    [0.178, 0.284, 0.014, 0.014, 0.013],
    [0.21, 0.279, 0.009, 0.01, 0.009],
    [0.238, 0.27, 0.001, 0.001, 0.001],
  ];
  /** @type {Station[]} */
  const fly = [
    [-0.13, 0.0, 0.005, 0.005, 0.005],
    [-0.095, 0.002, 0.042, 0.032, 0.036],
    [-0.04, 0.004, 0.064, 0.05, 0.056],
    [0.02, 0.004, 0.07, 0.054, 0.064],
    [0.075, 0.004, 0.06, 0.05, 0.058],
    [0.115, 0.008, 0.044, 0.039, 0.042],
    [0.142, 0.012, 0.034, 0.031, 0.033],
    [0.166, 0.016, 0.033, 0.03, 0.03],
    [0.19, 0.016, 0.024, 0.021, 0.022],
    [0.204, 0.013, 0.014, 0.014, 0.013],
    [0.232, 0.008, 0.009, 0.01, 0.009],
    [0.256, 0.0, 0.001, 0.001, 0.001],
  ];
  const DROP = 0.036;
  for (const st of stand) st[1] -= DROP;
  const headW = [0, 0, 0, 0, 0, 0.3, 0.75, 1, 1, 1, 1, 1];
  loft(b, fly, stand, 8, (k, phi) => {
    const v = ventral(phi);
    let region = R.BODY;
    if (k <= 1) region = v < 0.5 ? R.BODY : R.BELLY;
    else if (k === 2 || k === 3) region = v > 0.6 ? R.BELLY : R.BODY;
    else if (k === 4) region = v > 0.7 ? R.BIB : R.BODY;
    else if (k === 5) region = v > 0.45 ? R.BIB : R.NAPE;
    else if (k === 6) region = v > 0.4 ? R.HEAD : R.NAPE;
    else if (k === 7 || k === 8) region = R.HEAD;
    else region = R.BILL;
    return { head: headW[k], region, shade: roundShade(phi) };
  });
  wings(
    b,
    {
      shoulder: [0.045, 0.025, 0.06],
      half: 0.4,
      camber: 0.018,
      st: [
        [0, 0.06, -0.14],
        [0.28, 0.075, -0.142],
        [0.56, 0.08, -0.128],
        [0.8, 0.066, -0.116],
        [0.93, 0.05, -0.106],
        [1, 0.036, -0.098],
      ],
      // the broad, blunt hand ends in five slotted primaries spread like fingers, the corvid silhouette
      fingers: { len: [0.04, 0.065, 0.075, 0.068, 0.05], fan: [-0.25, 0.45], fill: 0.72 },
      paint: (s, c) => [R.WING, R.UNDERWING, 0.92 + 0.08 * (1 - c)],
      rest: { o: [0.238 - DROP, 0.095], rear: [-0.125, -0.3], down: [-0.095, 0.03], pad: 0.007 },
    },
    stand,
  );
  tail(b, {
    n: 4,
    round: 0.2,
    fly: { base: [0.004, -0.11], len: 0.155, spread: 0.42, width: 0.03 },
    stand: { base: [0.135 - DROP, -0.108], dir: [-0.3, -0.954], len: 0.165, spread: 0.2, width: 0.032 },
    paint: () => [R.TAIL],
  });
  legs(b, { hip: [0.03, 0.112 - DROP, 0.02], foot: [0, 0.012], r: 0.0058, toe: 0.045, tuck: [0.022, -0.035, -0.08], region: R.LEGS });
  eyes(b, { fly: [0.0305, 0.021, 0.172], stand: [0.0305, 0.292 - DROP, 0.142], r: 0.0055, region: R.EYE });
  const g = b.finish();
  return {
    ...g,
    regions: R,
    wing: { amp: 0.8, dihedral: 0.06, outer: 0.3, droop: 0.0, pivot: [0.04, 0.025] },
    gait: { stride: 0.2, bob: 0.012, hop: 0, roll: 0.11, kind: 0, lift: 0.025 },
    hip: [0.115 - DROP, 0.02],
    headPivot: [0.245 - DROP, 0.11],
    peck: 1.05,
    swimDrop: 0.1,
    irid: ['#000000', '#000000'],
    mottleFreq: 60,
    palettes: [
      // BODY HEAD BIB WING UNDERWING TAIL BILL LEGS EYE NAPE BELLY
      ['#9A9C9F', '#141517', '#141517', '#17181b', '#232427', '#141517', '#1a1a1c', '#1e1e20', '#0b0b0c', '#9A9C9F', '#a3a5a8'],
      ['#2a2b2f', '#17181b', '#222327', '#1c1d21', '#2c2d31', '#17181b', '#1a1a1c', '#1e1e20', '#d7dbe0', '#8f9297', '#303136'],
    ],
  };
}

function buildSmall() {
  const b = new Builder();
  const R = { BACK: 0, UNDER: 1, CROWN: 2, CHEEK: 3, BIB: 4, NAPE: 5, WING: 6, WINGBAR: 7, UNDERWING: 8, TAIL: 9, BILL: 10, LEGS: 11, EYE: 12, RUMP: 13, STRIPE: 14 };
  /** @type {Station[]} */
  const stand = [
    [-0.038, 0.034, 0.002, 0.002, 0.002],
    [-0.026, 0.04, 0.015, 0.012, 0.013],
    [-0.008, 0.048, 0.022, 0.018, 0.021],
    [0.008, 0.056, 0.024, 0.019, 0.023],
    [0.022, 0.066, 0.021, 0.017, 0.02],
    [0.03, 0.078, 0.016, 0.014, 0.015],
    [0.036, 0.088, 0.0145, 0.0135, 0.013],
    [0.046, 0.089, 0.0105, 0.009, 0.009],
    [0.052, 0.087, 0.0065, 0.006, 0.0055],
    [0.065, 0.083, 0.0006, 0.0006, 0.0006],
  ];
  /** @type {Station[]} */
  const fly = [
    [-0.04, 0.0, 0.002, 0.002, 0.002],
    [-0.028, 0.001, 0.014, 0.011, 0.012],
    [-0.01, 0.002, 0.021, 0.017, 0.019],
    [0.008, 0.002, 0.023, 0.018, 0.021],
    [0.026, 0.002, 0.02, 0.016, 0.019],
    [0.04, 0.004, 0.016, 0.014, 0.015],
    [0.052, 0.006, 0.0145, 0.0135, 0.013],
    [0.062, 0.006, 0.0105, 0.009, 0.009],
    [0.068, 0.005, 0.0065, 0.006, 0.0055],
    [0.08, 0.002, 0.0006, 0.0006, 0.0006],
  ];
  const DROP = 0.013;
  for (const st of stand) st[1] -= DROP;
  const headW = [0, 0, 0, 0, 0.1, 0.6, 1, 1, 1, 1];
  loft(b, fly, stand, 8, (k, phi) => {
    const v = ventral(phi);
    let region = v < 0.42 ? R.BACK : R.UNDER;
    if (k <= 1) region = v < 0.5 ? R.RUMP : R.UNDER;
    else if (k === 2 || k === 3) region = v > 0.9 ? R.STRIPE : v < 0.42 ? R.BACK : R.UNDER;
    else if (k === 4) region = v > 0.9 ? R.STRIPE : v > 0.72 ? R.BIB : v < 0.3 ? R.NAPE : v < 0.45 ? R.BACK : R.UNDER;
    else if (k === 5) region = v > 0.7 ? R.BIB : v < 0.3 ? R.NAPE : R.CHEEK;
    else if (k === 6) region = v < 0.38 ? R.CROWN : v > 0.8 ? R.BIB : R.CHEEK;
    else if (k === 7 && v >= 0.5) region = R.BIB;
    else if (k === 7) region = v < 0.5 ? R.CROWN : R.BIB;
    else region = R.BILL;
    return { head: headW[k], region, shade: roundShade(phi) };
  });
  wings(
    b,
    {
      shoulder: [0.016, 0.008, 0.018],
      half: 0.099,
      camber: 0.005,
      st: [
        [0, 0.018, -0.04],
        [0.3, 0.024, -0.041],
        [0.6, 0.022, -0.035],
        [0.85, 0.008, -0.027],
        [1, -0.012, -0.023],
      ],
      paint: (s, c) => {
        if (s < 0.62 && Math.abs(c - 0.42) < 0.01) return [R.WINGBAR, R.UNDERWING];
        return [R.WING, R.UNDERWING, s > 0.6 ? 0.85 : 1];
      },
      rest: { o: [0.074 - DROP, 0.024], rear: [-0.032, -0.068], down: [-0.03, 0.008], pad: 0.003 },
    },
    stand,
  );
  tail(b, {
    n: 2,
    round: -0.08,
    fly: { base: [0.001, -0.03], len: 0.05, spread: 0.25, width: 0.008 },
    stand: { base: [0.038 - DROP, -0.03], dir: [-0.26, -0.966], len: 0.048, spread: 0.16, width: 0.011 },
    paint: () => [R.TAIL],
  });
  legs(b, { hip: [0.01, 0.035 - DROP, 0.004], foot: [0, 0.004], r: 0.0018, toe: 0.014, tuck: [0.008, -0.012, -0.02], region: R.LEGS });
  eyes(b, { fly: [0.0138, 0.0085, 0.055], stand: [0.0138, 0.0905 - DROP, 0.039], r: 0.0026, region: R.EYE });
  const g = b.finish();
  return {
    ...g,
    regions: R,
    wing: { amp: 1.15, dihedral: 0.1, outer: 0.2, droop: 0.0, pivot: [0.014, 0.008] },
    gait: { stride: 0.11, bob: 0, hop: 0.03, roll: 0, kind: 1, lift: 0.006 },
    hip: [0.036 - DROP, 0.004],
    headPivot: [0.074 - DROP, 0.03],
    peck: 1.1,
    swimDrop: 0.03,
    irid: ['#000000', '#000000'],
    mottleFreq: 240,
    palettes: [
      // BACK UNDER CROWN CHEEK BIB NAPE WING WINGBAR UNDERWING TAIL BILL LEGS EYE RUMP STRIPE
      [['#8A6A4B', 0.55], '#B8AC9A', '#6f6f72', '#d6d0c4', '#1d1b1a', '#7a4a2c', ['#7a5a3c', 0.35], '#e6dfd0', '#b9ad9c', '#5d4a38', '#2a2725', '#a07a62', '#0c0b0b', '#84765f', '#B8AC9A'],
      [['#96805f', 0.45], '#bdb19e', '#8a765c', '#b9aa92', '#bdb19e', '#917a5c', ['#86694a', 0.35], '#ddd3bf', '#b9ad9c', '#665340', '#9a8468', '#a07a62', '#0c0b0b', '#8f8068', '#bdb19e'],
      [['#8A6A4B', 0.55], '#c2b6a4', '#7a4426', '#ece6da', '#1d1b1a', '#ece6da', ['#7a5a3c', 0.35], '#e6dfd0', '#b9ad9c', '#5d4a38', '#2a2725', '#a07a62', '#0c0b0b', '#84765f', '#c2b6a4'],
      ['#6f7d45', '#e3cf45', '#15171c', '#f0eee8', '#15171c', '#1b1d21', '#5f7387', '#e9ebe9', '#c9cdd0', '#4e6177', '#22242a', '#55606e', '#0c0b0b', '#6f8596', '#15171c'],
      ['#7f8f5a', '#e6d75a', '#3d6fb0', '#f2f1ec', '#22324e', '#2e4a78', '#3f6aa5', '#eef0f0', '#c9cdd0', '#3a5f96', '#22242a', '#4f5f78', '#0c0b0b', '#6a8f6a', '#b9ae4a'],
    ],
  };
}

function buildDuck() {
  const b = new Builder();
  const R = { BODY: 0, HEAD: 1, COLLAR: 2, BREAST: 3, BACK: 4, RUMP: 5, TAIL: 6, WING: 7, SPECULUM: 8, SPECBORDER: 9, PRIMARY: 10, UNDERWING: 11, BILL: 12, LEGS: 13, EYE: 14, BELLY: 15 };
  // Swimming pose: y = 0 is the waterline.
  /** @type {Station[]} */
  const swim = [
    [-0.17, 0.05, 0.004, 0.004, 0.004],
    [-0.13, 0.042, 0.05, 0.03, 0.034],
    [-0.06, 0.036, 0.078, 0.048, 0.06],
    [0.01, 0.035, 0.085, 0.052, 0.068],
    [0.075, 0.04, 0.074, 0.05, 0.062],
    [0.112, 0.058, 0.05, 0.042, 0.046],
    [0.126, 0.082, 0.033, 0.03, 0.031],
    [0.1295, 0.094, 0.0285, 0.027, 0.028],
    [0.133, 0.106, 0.027, 0.026, 0.027],
    [0.136, 0.132, 0.029, 0.029, 0.027],
    [0.16, 0.137, 0.024, 0.022, 0.021],
    [0.18, 0.128, 0.016, 0.012, 0.01],
    [0.215, 0.12, 0.017, 0.007, 0.005],
    [0.24, 0.116, 0.002, 0.002, 0.002],
  ];
  /** @type {Station[]} */
  const fly = [
    [-0.19, 0.0, 0.004, 0.004, 0.004],
    [-0.15, 0.002, 0.046, 0.03, 0.032],
    [-0.08, 0.004, 0.074, 0.046, 0.054],
    [0.0, 0.004, 0.08, 0.05, 0.06],
    [0.07, 0.004, 0.07, 0.046, 0.056],
    [0.125, 0.006, 0.045, 0.038, 0.042],
    [0.16, 0.009, 0.03, 0.028, 0.029],
    [0.175, 0.01, 0.027, 0.026, 0.027],
    [0.19, 0.011, 0.026, 0.025, 0.026],
    [0.218, 0.014, 0.028, 0.028, 0.026],
    [0.243, 0.014, 0.024, 0.022, 0.021],
    [0.26, 0.01, 0.016, 0.012, 0.01],
    [0.29, 0.006, 0.017, 0.007, 0.005],
    [0.312, 0.004, 0.002, 0.002, 0.002],
  ];
  const headW = [0, 0, 0, 0, 0, 0.15, 0.45, 0.6, 0.75, 1, 1, 1, 1, 1];
  loft(b, fly, swim, 8, (k, phi) => {
    const v = ventral(phi);
    let region = R.BODY;
    let irid = 0;
    if (k <= 1) region = R.RUMP;
    else if (k === 2) region = v < 0.3 ? R.RUMP : v > 0.7 ? R.BELLY : R.BODY;
    else if (k === 3) region = v < 0.3 ? R.BACK : v > 0.7 ? R.BELLY : R.BODY;
    else if (k === 4) region = v < 0.25 ? R.BACK : R.BREAST;
    else if (k === 5 || k === 6) region = R.BREAST;
    else if (k === 7) region = R.COLLAR;
    else if (k === 8 || k === 9 || k === 10) {
      region = R.HEAD;
      irid = 0.55;
    } else region = R.BILL;
    return { head: headW[k], region, shade: 0.84 + 0.16 * Math.cos(phi), irid };
  });
  wings(
    b,
    {
      shoulder: [0.06, 0.03, 0.05],
      half: 0.39,
      camber: 0.014,
      st: [
        [0, 0.045, -0.105],
        [0.25, 0.058, -0.102],
        [0.5, 0.06, -0.086],
        [0.75, 0.03, -0.07],
        [0.92, -0.015, -0.066],
        [1, -0.068, -0.082],
      ],
      paint: (s, c) => {
        if (s > 0.55) return [R.PRIMARY, R.UNDERWING];
        if (c > 0.9) return [s > 0.1 ? R.SPECULUM : R.WING, R.UNDERWING];
        if (Math.abs(c - 0.42) < 0.01 && s > 0.1) return [R.SPECBORDER, R.UNDERWING];
        return [R.WING, R.UNDERWING];
      },
      rest: { o: [0.086, 0.07], rear: [0.0, -0.235], down: [-0.07, 0.0], pad: 0.006 },
    },
    swim,
  );
  tail(b, {
    n: 4,
    fly: { base: [0.004, -0.165], len: 0.08, spread: 0.45, width: 0.03 },
    stand: { base: [0.052, -0.155], dir: [0.3, -0.954], len: 0.085, spread: 0.3, width: 0.03 },
    paint: (u) => [u > 0.4 ? R.TAIL : R.RUMP],
  });
  // Paddling legs under the body: hidden while swimming, trailing in flight.
  legs(b, { hip: [0.035, -0.02, -0.03], foot: [-0.075, -0.05], r: 0.006, toe: 0.045, tuck: [0.025, -0.035, -0.14], region: R.LEGS, web: true });
  eyes(b, { fly: [0.0262, 0.021, 0.226], stand: [0.027, 0.14, 0.146], r: 0.0048, region: R.EYE });
  const g = b.finish();
  return {
    ...g,
    regions: R,
    wing: { amp: 0.62, dihedral: -0.05, outer: 0.25, droop: 0.0, pivot: [0.055, 0.03] },
    gait: { stride: 0.16, bob: 0.012, hop: 0, roll: 0.03, kind: 0, lift: 0.0 },
    hip: [0.02, 0.0],
    headPivot: [0.1, 0.125],
    peck: 0.95,
    swimDrop: 0.0,
    irid: ['#1c6a3e', '#3a2a7a'],
    mottleFreq: 52,
    palettes: [
      // BODY HEAD COLLAR BREAST BACK RUMP TAIL WING SPECULUM SPECBORDER PRIMARY UNDERWING BILL LEGS EYE BELLY
      ['#B9B9B4', '#1F5A3A', '#eeeeea', '#6B3A2A', '#77706a', '#1b1c1e', '#e9e7e1', '#8a8580', '#2f4fa8', '#f0f0ec', '#4a4640', '#e9e7e3', '#D9C23A', '#E0752A', '#0c0b0b', '#c9c9c4'],
      [['#7A6248', 0.5], ['#8a7256', 0.3], ['#84694c', 0.4], ['#7f6549', 0.5], ['#6a543d', 0.5], ['#6a543d', 0.5], ['#a8906e', 0.3], ['#6f5a43', 0.35], '#2f4fa8', '#f0f0ec', '#4a3e30', '#ddd6cc', '#c9812f', '#E0752A', '#0c0b0b', ['#9a8263', 0.4]],
      [['#7A6248', 0.45], ['#6f5c46', 0.3], ['#7a6248', 0.4], ['#7a563c', 0.45], ['#655039', 0.5], ['#5a4633', 0.4], ['#a8906e', 0.3], ['#6f5a43', 0.35], '#2f4fa8', '#f0f0ec', '#4a3e30', '#ddd6cc', '#b9ad4a', '#E0752A', '#0c0b0b', ['#9a8263', 0.4]],
      [['#a8914c', 0.35], '#b39b52', '#b39b52', '#ad964f', ['#4f3f2b', 0.4], '#4f3f2b', '#4f3f2b', '#4f3f2b', '#4f3f2b', '#a8914c', '#4f3f2b', '#b39b52', '#3e352d', '#5e5040', '#0c0b0b', '#c2ab5e'],
      ['#c9954a', '#c8702a', '#f0ece2', '#5a2a48', '#4a4a3a', '#3a3a52', '#4a3f38', '#d98a2f', '#2f6a8a', '#f0f0ec', '#3a3a52', '#d9d2c6', '#c8352b', '#d9952a', '#0c0b0b', '#eee6d6'],
    ],
  };
}

const BUILDERS = { pigeon: buildPigeon, gull: buildGull, crow: buildCrow, small: buildSmall, duck: buildDuck };
const cache = new Map();

/**
 * The detailed model of a family.
 * @param {'pigeon'|'gull'|'crow'|'small'|'duck'} family
 * @returns {{position: Float32Array, normal: Float32Array, fold: Float32Array, foldNormal: Float32Array,
 *   bird: Float32Array, paint: Float32Array, index: Uint16Array, vertices: number, triangles: number,
 *   regions: Object<string, number>, palettes: Array<Array<string|[string, number]>>, wing: Object, gait: Object,
 *   hip: number[], headPivot: number[], peck: number, swimDrop: number, irid: string[], mottleFreq: number,
 *   length: number}}
 */
export function familyModel(family) {
  let m = cache.get(family);
  if (!m) {
    const build = BUILDERS[family];
    if (!build) throw new Error(`birds: no model for family "${family}"`);
    m = build();
    m.length = FAMILY_LENGTH[family];
    cache.set(family, m);
  }
  return m;
}

/**
 * The far model: one small mesh for every species, shaped per instance in the vertex shader from the look's
 * `aspect`, `sweep`, `chord`, `stance` (see render.js). Template coordinates are in body lengths.
 * `bird.x` is the wing coordinate as in the detailed models; on a wing `position.x` is unused (the shader
 * builds it from `s`), `position.z` is the chord position (0 leading .. -1 trailing edge).
 * `paint.x` is 0 body, 1 head, 2 wing, 3 wing tip.
 * @returns {{position: Float32Array, normal: Float32Array, bird: Float32Array, paint: Float32Array, index: Uint16Array, triangles: number}}
 */
export function farModel() {
  const pos = [];
  const nrm = [];
  const bird = [];
  const paint = [];
  const idx = [];
  const vert = (p, n, wing, region, shade, head = 0) => {
    pos.push(p[0], p[1], p[2]);
    nrm.push(n[0], n[1], n[2]);
    bird.push(wing, head, 0, 0);
    paint.push(region, region, shade, 0);
    return pos.length / 3 - 1;
  };
  // body: an elongated octahedron with a head end
  const nose = vert([0, 0.01, 0.5], [0, 0.2, 1], 0, 1, 1, 1);
  const tailTip = vert([0, 0.0, -0.5], [0, 0.2, -1], 0, 0, 0.9);
  const top = vert([0, 0.13, 0.04], [0, 1, 0], 0, 0, 1.0);
  const bot = vert([0, -0.14, 0.02], [0, -1, 0], 0, 0, 0.78);
  const right = vert([0.14, 0, 0.04], [1, 0, 0], 0, 0, 0.9);
  const left = vert([-0.14, 0, 0.04], [-1, 0, 0], 0, 0, 0.9);
  const tris = [
    [nose, right, top],
    [nose, top, left],
    [nose, bot, right],
    [nose, left, bot],
    [tailTip, top, right],
    [tailTip, left, top],
    [tailTip, right, bot],
    [tailTip, bot, left],
  ];
  // wings: root, wrist, tip; leading and trailing edge
  for (const side of [1, -1]) {
    const w = (s, c, region) => vert([0, 0, -c], [0, 1, 0], side * (1 + s), region, 1);
    const r0 = w(0, 0, 2);
    const r1 = w(0, 1, 2);
    const m0 = w(0.5, 0, 2);
    const m1 = w(0.5, 0.92, 2);
    const tip = w(1, 0.5, 3);
    if (side > 0) tris.push([r0, m0, r1], [r1, m0, m1], [m0, tip, m1]);
    else tris.push([r0, r1, m0], [r1, m1, m0], [m0, m1, tip]);
  }
  // tail
  const t0 = vert([0, 0.01, -0.3], [0, 1, 0], 0, 0, 0.95);
  const t1 = vert([0.11, 0.01, -0.62], [0, 1, 0], 0, 3, 0.9);
  const t2 = vert([-0.11, 0.01, -0.62], [0, 1, 0], 0, 3, 0.9);
  tris.push([t0, t1, t2]);
  for (const t of tris) idx.push(t[0], t[2], t[1]); // mirrored like the detailed models
  return {
    position: new Float32Array(pos),
    normal: new Float32Array(nrm),
    bird: new Float32Array(bird),
    paint: new Float32Array(paint),
    index: new Uint16Array(idx),
    triangles: idx.length / 3,
  };
}

/**
 * The two-triangle flapping sprite of the far distance: the two wings of the far model without a body.
 * Same attributes as `farModel`.
 */
export function spriteModel() {
  const pos = [];
  const nrm = [];
  const bird = [];
  const paint = [];
  const w = (side, s, c, region) => {
    pos.push(0, 0, -c);
    nrm.push(0, 1, 0);
    bird.push(side * (1 + s), 0, 0, 0);
    paint.push(region, region, 1, 0);
    return pos.length / 3 - 1;
  };
  const a0 = w(1, 0, -0.25, 0);
  const a1 = w(1, 0, 1.15, 0);
  const at = w(1, 1, 0.5, 3);
  const b0 = w(-1, 0, -0.25, 0);
  const b1 = w(-1, 0, 1.15, 0);
  const bt = w(-1, 1, 0.5, 3);
  return {
    position: new Float32Array(pos),
    normal: new Float32Array(nrm),
    bird: new Float32Array(bird),
    paint: new Float32Array(paint),
    index: new Uint16Array([a0, a1, at, b0, bt, b1]),
    triangles: 2,
  };
}
