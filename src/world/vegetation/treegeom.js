/**
 * Procedural tree models (pure, safe in workers).
 *
 * `buildTreeGeometry(family, lod, seed)` builds one canonical tree of a geometry family (species.js `FAMILY`):
 * height 1, trunk foot at the origin, crown radius `FAMILY_SHAPE[family].radius`. The vegetation shader scales it
 * per instance (height, crown radius, trunk girth, crown lift, clipping) and turns each branch around its own
 * pivot by a per-instance angle, so one model gives every tree of a family its own crown.
 *
 * Parts: tapered tubes for the trunk, the limbs and the branches (bark), and leaf cards: quads that carry a cluster
 * of leaves and, under it, a tuft of bare twigs (the shader shows one or the other by season).
 *
 * Attributes (all Float32):
 * - `position` (3), `normal` (3): canonical. Card normals lean towards the outside of the crown so that a crown
 *   shades like a volume and not like a heap of flat cards.
 * - `uv` (2): bark: around and along; card: 0..1 within its atlas cell.
 * - `aBranch` (4): xyz the pivot the vertex sways around (the foot of its limb), w the level (0 trunk, 1 limb,
 *   2 branch, 3 twig or card).
 * - `aInfo` (4): x kind (0 bark, 1 card), y ambient occlusion 0..1, z phase 0..1 (wind), w card id 0..1 / bark: 0.
 * - `aRadial` (3): bark only: the vector from the axis of the tube to the vertex (the shader scales girth with it).
 *
 * LOD 0 is the full model (about 1 500 - 2 500 triangles), LOD 1 the cheap one (150 - 300 triangles): a trunk, a
 * few limbs and fewer, bigger cards on the same crown envelope.
 */
import { Rng, seedFrom } from '../../core/rng.js';
import { FAMILY } from './species.js';

/**
 * Crown envelope of a family: `radius` the widest crown radius, `base` where the crown starts, `widest` where it
 * is widest (fraction of the crown height), `girth` trunk radius at the foot (canonical units).
 */
export const FAMILY_SHAPE = Object.freeze([
  { radius: 0.3, base: 0.3, widest: 0.42, girth: 0.018, top: 1.0 }, // EGG
  { radius: 0.4, base: 0.25, widest: 0.35, girth: 0.02, top: 1.0 }, // DOME
  { radius: 0.2, base: 0.33, widest: 0.45, girth: 0.016, top: 1.0 }, // NARROW
  { radius: 0.19, base: 0.06, widest: 0.0, girth: 0.014, top: 1.0 }, // CONIFER
  { radius: 0.5, base: 0.0, widest: 0.42, girth: 0.012, top: 1.0 }, // SHRUB
]);

/**
 * Radius of the crown envelope at canonical height y (0 outside the crown).
 * @param {number} family
 * @param {number} y
 */
export function envelope(family, y) {
  const s = FAMILY_SHAPE[family];
  const t = (y - s.base) / (s.top - s.base);
  if (t < 0 || t > 1) return 0;
  if (family === FAMILY.CONIFER) {
    // a cone, rounded a little at the foot
    return s.radius * Math.pow(1 - t, 0.95) * Math.min(1, 0.55 + t * 6);
  }
  const w = s.widest;
  const k = t < w ? (t - w) / (w + 0.04) : (t - w) / (1 - w);
  let r = Math.sqrt(Math.max(0, 1 - k * k));
  if (family === FAMILY.DOME) r = Math.pow(r, 0.6);
  if (family === FAMILY.SHRUB) r = Math.pow(r, 0.7);
  return s.radius * r;
}

/* ------------------------------------------------------------------------------------------ buffers */

class Builder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.uv = [];
    this.br = [];
    this.info = [];
    this.rad = [];
    this.idx = [];
    this.n = 0;
  }

  vertex(p, n, u, v, pivot, level, kind, ao, phase, id, radial) {
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.br.push(pivot[0], pivot[1], pivot[2], level);
    this.info.push(kind, ao, phase, id);
    if (radial) this.rad.push(radial[0], radial[1], radial[2]);
    else this.rad.push(0, 0, 0);
    return this.n++;
  }

  tri(a, b, c) {
    this.idx.push(a, b, c);
  }

  finish(meta) {
    const position = Float32Array.from(this.pos);
    let x0 = Infinity;
    let y0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < position.length; i += 3) {
      x0 = Math.min(x0, position[i]);
      x1 = Math.max(x1, position[i]);
      y0 = Math.min(y0, position[i + 1]);
      y1 = Math.max(y1, position[i + 1]);
      z0 = Math.min(z0, position[i + 2]);
      z1 = Math.max(z1, position[i + 2]);
    }
    return {
      attributes: {
        position,
        normal: Float32Array.from(this.nrm),
        uv: Float32Array.from(this.uv),
        aBranch: Float32Array.from(this.br),
        aInfo: Float32Array.from(this.info),
        aRadial: Float32Array.from(this.rad),
      },
      index: this.n < 65536 ? Uint16Array.from(this.idx) : Uint32Array.from(this.idx),
      triangles: this.idx.length / 3,
      vertices: this.n,
      bounds: [x0, y0, z0, x1, y1, z1],
      ...meta,
    };
  }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Direction from azimuth (around y) and elevation above the horizontal, radians. */
function dir(az, el) {
  const c = Math.cos(el);
  return [Math.cos(az) * c, Math.sin(el), Math.sin(az) * c];
}

/**
 * A tapered tube along a polyline.
 * @param {Builder} b
 * @param {number[][]} path points
 * @param {number[]} radii radius at each point
 * @param {number} sides
 * @param {Object} o pivot, level, ao (function of the point), phase, uScale, vScale
 */
function tube(b, path, radii, sides, o) {
  const n = path.length;
  let t0 = norm(sub(path[1], path[0]));
  let ref = Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let nx = norm(cross(ref, t0));
  let vAcc = 0;
  const rings = [];
  for (let i = 0; i < n; i++) {
    const t = i < n - 1 ? norm(sub(path[i + 1], path[i])) : norm(sub(path[i], path[i - 1]));
    // parallel transport of the frame
    nx = norm(sub(nx, mul(t, dot(nx, t))));
    if (!(len(nx) > 0.5)) nx = norm(cross(Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], t));
    const ny = cross(t, nx);
    if (i > 0) vAcc += len(sub(path[i], path[i - 1]));
    const ring = [];
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const si = Math.sin(a);
      const nn = [nx[0] * c + ny[0] * si, nx[1] * c + ny[1] * si, nx[2] * c + ny[2] * si];
      const r = radii[i];
      const radial = mul(nn, r);
      const p = add(path[i], radial);
      ring.push(b.vertex(p, nn, s / sides, vAcc * o.vScale, o.pivot, o.level, 0, o.ao(path[i], i / (n - 1)), o.phase, 0, radial));
    }
    rings.push(ring);
    t0 = t;
  }
  for (let i = 0; i < n - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let s = 0; s < sides; s++) {
      b.tri(r0[s], r0[s + 1], r1[s + 1]);
      b.tri(r0[s], r1[s + 1], r1[s]);
    }
  }
  // close a thick tip with a cone point so no hole shows from below
  if (radii[n - 1] > 0.004) {
    const tip = path[n - 1];
    const t = norm(sub(path[n - 1], path[n - 2]));
    const p = add(tip, mul(t, radii[n - 1] * 1.5));
    const c = b.vertex(p, t, 0.5, vAcc * o.vScale, o.pivot, o.level, 0, o.ao(tip, 1), o.phase, 0, [0, 0, 0]);
    const last = rings[n - 1];
    for (let s = 0; s < sides; s++) b.tri(last[s], last[s + 1], c);
  }
}

/**
 * A leaf card: a quad of size `size` centred at `c`, facing `n`, its up axis `up`.
 */
function card(b, c, n, up, size, o) {
  const right = norm(cross(up, n));
  const upv = norm(cross(n, right));
  const h = size / 2;
  const corners = [
    [-h, -h, 0, 0],
    [h, -h, 1, 0],
    [h, h, 1, 1],
    [-h, h, 0, 1],
  ];
  const ids = [];
  for (const [x, y, u, v] of corners) {
    const p = add(c, add(mul(right, x * o.aspect), mul(upv, y)));
    // the normal leans to the outside of the crown: centre of the crown -> vertex
    const out = sub(p, o.centre);
    out[1] *= 0.8;
    const sn = norm(add(mul(norm(out), o.sphere), mul(n, 1 - o.sphere)));
    ids.push(b.vertex(p, sn, u, v, o.pivot, 3, 1, o.ao(p), o.phase, o.id, null));
  }
  b.tri(ids[0], ids[1], ids[2]);
  b.tri(ids[0], ids[2], ids[3]);
}

/* ------------------------------------------------------------------------------------- crown helpers */

/** Normalised depth of a point in the crown: 0 on the axis, 1 on the envelope. */
function depthIn(family, p) {
  const r = envelope(family, p[1]);
  if (r <= 0) return 1;
  return Math.min(1.2, Math.hypot(p[0], p[2]) / r);
}

function aoFor(family) {
  const s = FAMILY_SHAPE[family];
  return (p) => {
    const d = depthIn(family, p);
    const hy = Math.min(1, Math.max(0, (p[1] - s.base) / (s.top - s.base)));
    // deep and low in the crown is dark; the top and the skin are lit
    return Math.min(1, (0.38 + 0.62 * Math.pow(Math.min(1, d), 1.4)) * (0.72 + 0.28 * hy));
  };
}

/** Grow a branch from `start` in direction `d`, bending by `bend` per step, until it meets the envelope. */
function growPath(family, start, d, maxLen, steps, bend, rng, reach = 0.95) {
  const path = [start];
  let p = start;
  let dd = d;
  const step = maxLen / steps;
  for (let k = 0; k < steps; k++) {
    dd = norm(add(dd, add(bend, [(rng.next() - 0.5) * 0.38, (rng.next() - 0.5) * 0.2, (rng.next() - 0.5) * 0.38])));
    const q = add(p, mul(dd, step));
    const r = envelope(family, q[1]);
    const inside = Math.hypot(q[0], q[2]) <= r * reach && q[1] < FAMILY_SHAPE[family].top * 0.99;
    if (!inside && k > 0) {
      // stop on the envelope
      path.push(q);
      break;
    }
    path.push(q);
    p = q;
  }
  return path;
}

function pointAlong(path, t) {
  const segs = path.length - 1;
  const x = Math.min(segs - 1e-6, Math.max(0, t * segs));
  const i = Math.floor(x);
  const f = x - i;
  return add(mul(path[i], 1 - f), mul(path[i + 1], f));
}

function tangentAlong(path, t) {
  const segs = path.length - 1;
  const i = Math.min(segs - 1, Math.max(0, Math.floor(t * segs)));
  return norm(sub(path[i + 1], path[i]));
}

/* ------------------------------------------------------------------------------------------ families */

/**
 * Broad-leaved crowns (EGG, DOME, NARROW, SHRUB): a trunk that splits into limbs, branches, twigs and leaf cards.
 */
function broadleaf(family, lod, rng) {
  const b = new Builder();
  const s = FAMILY_SHAPE[family];
  const ao = aoFor(family);
  const crownH = s.top - s.base;
  const girth = s.girth;
  const centre = [0, s.base + crownH * s.widest, 0];
  const full = lod === 0;

  const limbs = []; // {path, radius, pivot, phase}
  const barkAo = (p) => 0.55 + 0.45 * Math.min(1, Math.max(0, 1 - (p[1] - s.base) / crownH)) * (p[1] < s.base ? 1 : 0.6);

  if (family === FAMILY.SHRUB) {
    // many stems from the ground
    const stems = full ? 7 : 4;
    for (let k = 0; k < stems; k++) {
      const az = (k / stems) * Math.PI * 2 + rng.next() * 0.6;
      const el = 1.05 + rng.next() * 0.35;
      const path = growPath(family, [Math.cos(az) * 0.02, 0, Math.sin(az) * 0.02], dir(az, el), 0.85, full ? 4 : 2, [0, 0.02, 0], rng, 0.85);
      const phase = rng.next();
      limbs.push({ path, radius: girth * (0.7 + 0.4 * rng.next()), pivot: [0, 0, 0], phase });
    }
  } else {
    // trunk
    const leader = family === FAMILY.NARROW;
    const split = leader ? s.top * 0.92 : s.base + crownH * (family === FAMILY.DOME ? 0.12 : 0.22);
    const trunkPath = [];
    const tSteps = full ? 6 : 3;
    let wob = [0, 0];
    for (let k = 0; k <= tSteps; k++) {
      const y = (split * k) / tSteps;
      if (k > 0) wob = [wob[0] + (rng.next() - 0.5) * 0.012, wob[1] + (rng.next() - 0.5) * 0.012];
      trunkPath.push([wob[0], y, wob[1]]);
    }
    const trunkR = trunkPath.map((p, k) => girth * (1.25 - 0.55 * (k / tSteps)) * (k === 0 ? 1.18 : 1));
    if (leader) for (let k = 0; k < trunkR.length; k++) trunkR[k] = girth * (1.2 - 1.0 * (k / tSteps)) + 0.002;
    tube(b, trunkPath, trunkR, full ? 7 : 4, { pivot: [0, 0, 0], level: 0, ao: barkAo, phase: 0, vScale: 6 });

    // limbs
    const nLimb = leader ? (full ? 8 : 5) : family === FAMILY.DOME ? (full ? 6 : 4) : full ? 5 : 3;
    const golden = Math.PI * (3 - Math.sqrt(5));
    const az0 = rng.next() * Math.PI * 2;
    for (let k = 0; k < nLimb; k++) {
      const az = az0 + k * golden + (rng.next() - 0.5) * 0.4;
      let start;
      let el;
      let reach = 0.92;
      if (leader) {
        const y = s.base + crownH * (0.04 + 0.78 * (k / nLimb)) + rng.next() * 0.02;
        start = [trunkPath[0][0], y, trunkPath[0][2]];
        const tk = Math.min(tSteps, Math.round((y / split) * tSteps));
        start = [trunkPath[tk][0], y, trunkPath[tk][2]];
        el = 0.95 + rng.next() * 0.35; // steep, fastigiate
        reach = 0.95;
      } else {
        const y = split - (k % 2) * crownH * 0.06 * rng.next();
        const tk = Math.min(tSteps, Math.round((y / split) * tSteps));
        start = [trunkPath[tk][0], y, trunkPath[tk][2]];
        el = family === FAMILY.DOME ? 0.45 + rng.next() * 0.4 : 0.85 + rng.next() * 0.35;
      }
      const maxLen = leader ? envelope(family, start[1] + 0.1) * 1.6 + 0.05 : crownH * (family === FAMILY.DOME ? 0.95 : 0.9);
      const bend = family === FAMILY.DOME ? [0, -0.02, 0] : [0, 0.05, 0];
      // the cheap model's few limbs stop well inside its cards: a bare stick poking out of a far crown reads as
      // a wire against the sky
      const path = growPath(family, start, dir(az, el), maxLen * (full ? 1 : 0.8), full ? 5 : 3, bend, rng, full ? reach : reach * 0.72);
      const r0 = leader ? girth * 0.35 * (1 - 0.5 * (k / nLimb)) : girth * (0.62 + 0.15 * rng.next());
      limbs.push({ path, radius: r0, pivot: start, phase: rng.next() });
    }
    if (!leader && family === FAMILY.EGG) {
      // a central stem on to the top of the crown
      const start = trunkPath[trunkPath.length - 1];
      const path = growPath(family, start, [0, 1, 0], (s.top - start[1]) * (full ? 1 : 0.75), full ? 4 : 2, [0, 0.1, 0], rng, 0.9);
      limbs.push({ path, radius: girth * 0.55, pivot: start, phase: rng.next() });
    }
  }

  // limb tubes
  const branches = [];
  for (const L of limbs) {
    // the cheap model draws two thirds of a limb, down to a point inside the cluster that hangs on its last third: its few
    // big cards do not hide a tip, and the bare tips of thick old limbs stood over the crowns like poles
    const wood = full ? L.path : [0, 0.24, 0.48, 0.7].map((t) => pointAlong(L.path, t));
    const n = wood.length;
    const radii = wood.map((p, k) => L.radius * (1 - (full ? 0.86 : 0.94) * Math.pow(k / (n - 1), 0.8)) + 0.0006);
    tube(b, wood, radii, full ? 5 : 3, { pivot: L.pivot, level: 1, ao: (p) => 0.5 + 0.3 * depthIn(family, p), phase: L.phase, vScale: 6 });
    branches.push({ path: L.path, pivot: L.pivot, phase: L.phase, radius: L.radius });
    if (!full) continue;
    // branches off the limb
    const nb = family === FAMILY.SHRUB ? 2 : 4 + Math.floor(rng.next() * 2);
    for (let q = 0; q < nb; q++) {
      const t = 0.28 + 0.62 * ((q + rng.next() * 0.5) / nb);
      const p0 = pointAlong(L.path, t);
      const tg = tangentAlong(L.path, t);
      const side = norm(cross(tg, [0, 1, 0]));
      const sgn = q % 2 ? 1 : -1;
      let d = norm(add(mul(tg, 0.6), add(mul(side, sgn * 0.75), [0, 0.25, 0])));
      if (family === FAMILY.NARROW) d = norm(add(d, [0, 0.6, 0]));
      const lenB = (family === FAMILY.SHRUB ? 0.35 : 0.5) * len(sub(L.path[L.path.length - 1], L.path[0])) * (0.6 + 0.5 * rng.next());
      const path = growPath(family, p0, d, lenB, 3, [0, family === FAMILY.NARROW ? 0.08 : 0.02, 0], rng, 1.0);
      if (path.length < 2) continue;
      const r0 = L.radius * (1 - 0.8 * t) * 0.55 + 0.0008;
      tube(b, path, path.map((p, k) => r0 * (1 - 0.85 * (k / (path.length - 1))) + 0.0004), 3, {
        pivot: L.pivot,
        level: 2,
        ao: (p) => 0.5 + 0.35 * depthIn(family, p),
        phase: L.phase,
        vScale: 6,
      });
      branches.push({ path, pivot: L.pivot, phase: L.phase, radius: r0 });
    }
  }

  // leaf cards on the skin of the crown, each tied by a twig to the nearest branch
  const cardsN = family === FAMILY.SHRUB ? (full ? 70 : 22) : family === FAMILY.NARROW ? (full ? 150 : 36) : full ? 175 : 38;
  const sizeBase = (family === FAMILY.NARROW ? 0.38 : family === FAMILY.SHRUB ? 0.42 : 0.35) * s.radius * (full ? 1 : 1.95);
  const samples = [];
  for (const B of branches) {
    for (let k = 0; k <= 8; k++) samples.push({ p: pointAlong(B.path, k / 8), B });
  }
  let made = 0;
  for (const B of branches) {
    if (made >= cardsN * 0.45) break;
    const n = B.path.length;
    if (n < 2) continue;
    const tip = B.path[n - 1];
    const tg = norm(sub(tip, B.path[n - 2]));
    const size = sizeBase * (0.85 + 0.3 * rng.next());
    // the full model hangs the cluster past the tip, the cheap one (bigger cards) a little inside it
    const c = full ? add(tip, mul(tg, size * 0.3)) : pointAlong(B.path, 0.8);
    c[1] = Math.min(Math.max(c[1], size * 0.72), s.top + 0.1 - size * 0.5);
    const outv = norm([c[0] + 1e-4, (c[1] - centre[1]) * 0.6 + 0.12, c[2]]);
    let nn = norm(add(outv, [(rng.next() - 0.5) * 1.2, (rng.next() - 0.5) * 0.8, (rng.next() - 0.5) * 1.2]));
    if (family === FAMILY.NARROW) nn = norm([nn[0], nn[1] * 0.5, nn[2]]);
    let up = norm(add(tg, [0, 0.2, 0]));
    if (Math.abs(dot(up, nn)) > 0.95) up = [0, 1, 0];
    card(b, c, nn, up, size, { centre, sphere: 0.7, pivot: B.pivot, phase: B.phase, id: rng.next(), ao, aspect: 1 });
    made++;
  }
  let tries = 0;
  while (made < cardsN && tries < cardsN * 40) {
    tries++;
    const y = s.base + crownH * (0.04 + 0.94 * rng.next());
    const r = envelope(family, y);
    if (r <= 0) continue;
    // more cards towards the skin
    const dn = Math.pow(rng.next(), 0.45) * 0.92 + 0.08;
    if (dn < 0.35 && rng.next() < 0.7) continue;
    const a = rng.next() * Math.PI * 2;
    const c = [Math.cos(a) * r * dn, y, Math.sin(a) * r * dn];
    // nearest branch point
    let best = null;
    let bd = Infinity;
    for (const smp of samples) {
      const d = len(sub(smp.p, c));
      if (d < bd) {
        bd = d;
        best = smp;
      }
    }
    if (!best) break;
    const size = sizeBase * (0.75 + 0.5 * rng.next()) * (0.8 + 0.3 * dn);
    c[1] = Math.max(c[1], size * 0.72); // no card under the ground, however it is turned
    // orientation: outwards from the crown, randomly tilted
    const out = norm([c[0] + (rng.next() - 0.5) * 0.2, (c[1] - centre[1]) * 0.6 + 0.12, c[2] + (rng.next() - 0.5) * 0.2]);
    let n = norm(add(out, [(rng.next() - 0.5) * 1.4, (rng.next() - 0.5) * 1.0, (rng.next() - 0.5) * 1.4]));
    if (family === FAMILY.NARROW) n = norm([n[0], n[1] * 0.5, n[2]]);
    let up = norm(add(sub(c, best.p), [0, 0.3, 0]));
    if (Math.abs(dot(up, n)) > 0.95) up = [0, 1, 0];
    card(b, c, n, up, size, {
      centre,
      sphere: 0.7,
      pivot: best.B.pivot,
      phase: best.B.phase,
      id: rng.next(),
      ao,
      aspect: 1,
    });
    // a short twig from the card towards its branch (full model only), so that a bare crown is joined up;
    // long ones would read as straight wires
    if (full && bd > size * 0.4 && bd < size * 1.8 && family !== FAMILY.SHRUB && rng.next() < 0.45) {
      const toward = norm(sub(best.p, c));
      const from = add(c, mul(toward, size * 0.25));
      const to = add(c, mul(toward, Math.min(bd, size * 1.1)));
      tube(b, [to, from], [0.0016, 0.0006], 3, { pivot: best.B.pivot, level: 2, ao: () => 0.6, phase: best.B.phase, vScale: 6 });
    }
    made++;
  }
  return b.finish({ family, lod, radius: s.radius, base: s.base, girth: s.girth, cards: made });
}

/**
 * Conifers: a straight leader with whorls of drooping branches, sprays as cards along each branch. The sprays lie flat, so from the
 * side a tall narrow tree is a pole with twigs; `dense` hangs a skirt of upright sprays round every storey (the clipped blue spruces
 * of a city that has them, `gardens.denseConifers` of its module). Without it nothing changes.
 */
function conifer(lod, rng, dense = false) {
  const family = FAMILY.CONIFER;
  const b = new Builder();
  const s = FAMILY_SHAPE[family];
  const full = lod === 0;
  const ao = aoFor(family);
  const centre = [0, s.base + (s.top - s.base) * 0.3, 0];
  const trunkPath = [];
  const steps = full ? 6 : 3;
  for (let k = 0; k <= steps; k++) trunkPath.push([(rng.next() - 0.5) * 0.004, (s.top * 0.98 * k) / steps, (rng.next() - 0.5) * 0.004]);
  tube(b, trunkPath, trunkPath.map((p, k) => s.girth * (1.15 - 1.05 * (k / steps)) + 0.001), full ? 8 : 5, {
    pivot: [0, 0, 0],
    level: 0,
    ao: (p) => 0.55 + 0.25 * (p[1] < s.base ? 1 : 0.3),
    phase: 0,
    vScale: 6,
  });
  const whorls = full ? 13 : 7;
  const perWhorl = full ? 5 : 4;
  for (let w = 0; w < whorls; w++) {
    const t = (w + 0.3 + rng.next() * 0.4) / whorls;
    const y = s.base + (s.top - s.base) * t * 0.96;
    const r = envelope(family, y);
    const az0 = rng.next() * Math.PI * 2;
    for (let k = 0; k < perWhorl; k++) {
      const az = az0 + (k / perWhorl) * Math.PI * 2 + (rng.next() - 0.5) * 0.5;
      const el = -0.15 + rng.next() * 0.25 + t * 0.35;
      const length = r * (0.85 + 0.2 * rng.next());
      if (length < 0.008) continue;
      const start = [0, y, 0];
      const d = dir(az, el);
      const end = add(start, add(mul(d, length), [0, -length * 0.12, 0]));
      const mid = add(mul(add(start, end), 0.5), [0, length * 0.04, 0]);
      const phase = rng.next();
      if (full) tube(b, [start, mid, end], [s.girth * 0.25 * (1 - t) + 0.001, s.girth * 0.12 + 0.0006, 0.0006], 3, { pivot: start, level: 1, ao: () => 0.5, phase, vScale: 6 });
      // sprays: cards lying along the branch, facing up
      const nCards = full ? (length > 0.06 ? 3 : 2) : 1;
      for (let q = 0; q < nCards; q++) {
        const f = nCards === 1 ? 0.6 : 0.3 + 0.6 * (q / (nCards - 1));
        const c = add(add(start, mul(sub(end, start), f)), [0, 0.006, 0]);
        const n = norm([d[0] * 0.25 + (rng.next() - 0.5) * 0.5, 1, d[2] * 0.25 + (rng.next() - 0.5) * 0.5]);
        const size = Math.max(0.03, length * (full ? 0.62 : 1.15));
        card(b, c, n, norm([d[0], 0, d[2]]), size, { centre, sphere: 0.55, pivot: start, phase, id: rng.next(), ao, aspect: 0.8 });
      }
    }
  }
  if (dense) {
    const storeys = full ? 11 : 7, around = full ? 6 : 4;
    for (let w = 0; w < storeys; w++) {
      const y = s.base + (s.top - s.base) * ((w + 0.5) / storeys) * 0.93;
      const r = envelope(family, y);
      const az0 = rng.next() * Math.PI * 2;
      for (let k = 0; k < around; k++) {
        const az = az0 + ((k + (rng.next() - 0.5) * 0.35) / around) * Math.PI * 2;
        const [x, z] = [Math.cos(az), Math.sin(az)];
        const size = (1.9 / storeys) * (0.9 + 0.2 * rng.next());
        const c = [x * r * 0.58, y - size * 0.1, z * r * 0.58];
        card(b, c, norm([x, 0.3, z]), [0, 1, 0], size, { centre, sphere: 0.6, pivot: [0, y, 0], phase: rng.next(), id: rng.next(), ao, aspect: Math.min(1.1, (r * (full ? 1.25 : 1.6)) / size) });
      }
    }
  }
  // a tuft at the top
  card(b, [0, s.top * 0.97, 0], [1, 0.2, 0], [0, 1, 0], 0.08, { centre, sphere: 0.4, pivot: [0, s.top * 0.8, 0], phase: 0.5, id: 0.5, ao, aspect: 0.6 });
  card(b, [0, s.top * 0.97, 0], [0, 0.2, 1], [0, 1, 0], 0.08, { centre, sphere: 0.4, pivot: [0, s.top * 0.8, 0], phase: 0.5, id: 0.6, ao, aspect: 0.6 });
  return b.finish({ family, lod, radius: s.radius, base: s.base, girth: s.girth });
}

/**
 * The canonical model of a family at a level of detail.
 * @param {number} family species.js `FAMILY`
 * @param {number} lod 0 full, 1 cheap
 * @param {number} [seed]
 * @param {boolean} [dense] conifers with full skirts (see `conifer`)
 * @returns {Object} mesh data: `attributes`, `index`, `triangles`, `vertices`, `bounds`, `family`, `lod`,
 *   `radius`, `base`, `girth`
 */
export function buildTreeGeometry(family, lod, seed = 1, dense = false) {
  const rng = new Rng(seedFrom('tree-model', family, lod, seed));
  if (family === FAMILY.CONIFER) return conifer(lod, rng, dense);
  return broadleaf(family, lod, rng);
}
