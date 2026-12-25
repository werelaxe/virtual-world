/**
 * The rental kick scooter one rides: the close model, seen from a metre away (the ones parked in the streets are
 * `buildScooter` of people/gear.js; the two share the dimensions `SCOOTER` of people/rig.js). Pure (worker task
 * `scooter.build`), no brands.
 *
 * Parts, each with its own origin:
 * - `body`: deck, neck, rear guard, stand; the scooter's frame, y 0 the ground, forward -z;
 * - `steer`: fork, stem, bar, grips, bell, display housing, headlight, cables; origin at `HEAD`, turned about `AXIS`;
 * - `front`, `rear`: the wheels about their hubs; `leverL`, `leverR`: the brake levers about their pivots;
 * - `display`, `label`: flat panels with uv for the canvases (view.js).
 *
 * Vertex attributes: `position`, `normal`, `color`, and `aScMat` = (roughness, metalness, lamp: 1 head 2 tail, tint
 * by the colour of the fleet 0..1).
 */
import { SCOOTER } from '../people/rig.js';

const S = SCOOTER;
const TAU = Math.PI * 2;

/** The steering head, metres in the scooter's frame, and the top of the stem. */
export const HEAD = Object.freeze([0, 0.36, S.frontZ + 0.09]);
const TOP = [0, S.barY, S.barZ];
const axisLen = Math.hypot(TOP[1] - HEAD[1], TOP[2] - HEAD[2]);
/** The steering axis (unit), and its lean from the vertical. */
export const AXIS = Object.freeze([0, (TOP[1] - HEAD[1]) / axisLen, (TOP[2] - HEAD[2]) / axisLen]);
const RAKE = Math.atan2(AXIS[2], AXIS[1]);
/** Pivots of the brake levers in the frame of `steer`. */
export const LEVERS = Object.freeze([-1, 1].map((s) => [s * 0.125, axisLen, 0].concat()).map(([x, y]) => [x, y * Math.cos(RAKE), y * Math.sin(RAKE) - 0.03]));
/** Where the headlight is, in the frame of `steer`. */
export const LAMP_AT = Object.freeze([0, S.barY - 0.13 - HEAD[1], S.barZ - 0.075 - HEAD[2]]);

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = (h) => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];

/** Materials: colour, roughness, metalness, lamp, tint. */
const M = {
  frame: [hex(0x24262a), 0.42, 0.35, 0, 0], // powder-coated aluminium
  plastic: [hex(0x17181b), 0.62, 0, 0, 0],
  rubber: [hex(0x101113), 0.92, 0, 0, 0],
  grip: [hex(0x1b1c1f), 0.86, 0, 0, 0],
  mat: [hex(0x26282b), 0.95, 0, 0, 0],
  steel: [hex(0xb9bcc0), 0.32, 0.9, 0, 0],
  alu: [hex(0x8d9196), 0.45, 0.85, 0, 0],
  brass: [hex(0xc9a860), 0.28, 0.9, 0, 0],
  fleet: [[1, 1, 1], 0.38, 0, 0, 1],
  lens: [hex(0xe9edf0), 0.12, 0, 1, 0],
  tail: [hex(0xb01414), 0.25, 0, 2, 0],
  reflector: [hex(0xd8dcdf), 0.2, 0.3, 0, 0],
  amber: [hex(0xe07812), 0.25, 0, 0, 0],
};

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

class Mesh {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.m = [];
    this.i = [];
    this.o = [0, 0, 0];
  }

  vert(p, n, mat) {
    this.p.push(p[0] - this.o[0], p[1] - this.o[1], p[2] - this.o[2]);
    this.n.push(n[0], n[1], n[2]);
    this.c.push(mat[0][0], mat[0][1], mat[0][2]);
    this.m.push(mat[1], mat[2], mat[3], mat[4]);
    return this.p.length / 3 - 1;
  }

  /** A grid of rings (closed round, `rows` of equal length) with smooth normals; `out(p, row)` a point inside. */
  skin(rows, mat, inside, caps = 3) {
    const n = rows[0].length;
    const nor = rows.map((r) => r.map(() => [0, 0, 0]));
    const quads = [];
    let vote = 0;
    for (let a = 0; a + 1 < rows.length; a++) {
      const mid = scl(add(inside[a], inside[a + 1]), 0.5);
      for (let k = 0; k < n; k++) {
        const k1 = (k + 1) % n;
        const q = [rows[a][k], rows[a][k1], rows[a + 1][k1], rows[a + 1][k]];
        const f = cross(sub(q[2], q[0]), sub(q[3], q[1]));
        vote += dot(f, sub(scl(add(q[0], q[2]), 0.5), mid));
        nor[a][k] = add(nor[a][k], f);
        nor[a][k1] = add(nor[a][k1], f);
        nor[a + 1][k1] = add(nor[a + 1][k1], f);
        nor[a + 1][k] = add(nor[a + 1][k], f);
        quads.push([a * n + k, a * n + k1, (a + 1) * n + k1, (a + 1) * n + k]);
      }
    }
    const side = vote < 0 ? -1 : 1;
    const base = this.p.length / 3;
    rows.forEach((r, a) => r.forEach((p, k) => this.vert(p, scl(norm(nor[a][k]), side), mat)));
    for (const [a, b, c, d] of quads) {
      if (side > 0) this.i.push(base + a, base + b, base + c, base + a, base + c, base + d);
      else this.i.push(base + a, base + c, base + b, base + a, base + d, base + c);
    }
    const last = rows.length - 1;
    if (caps & 1) this.fan(rows[0], sub(inside[0], inside[1]), mat);
    if (caps & 2) this.fan(rows[last], sub(inside[last], inside[last - 1]), mat);
    return this;
  }

  /** A flat convex face towards `out`. */
  fan(pts, out, mat) {
    const d = norm(out);
    const turn = dot(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), d) < 0;
    const list = turn ? pts.slice().reverse() : pts;
    const b = this.p.length / 3;
    for (const p of list) this.vert(p, d, mat);
    for (let k = 1; k + 1 < list.length; k++) this.i.push(b, b + k, b + k + 1);
    return this;
  }

  /** A bent pipe through `pts` with radii `r` (a number or a list), `n` sides, rounded at the ends when `round`. */
  pipe(pts, r, n, mat, round = 0) {
    let P = pts;
    let R = pts.map((_, k) => (Array.isArray(r) ? r[k] : r));
    if (round) {
      const a = norm(sub(pts[0], pts[1]));
      const z = pts.length - 1;
      const b = norm(sub(pts[z], pts[z - 1]));
      P = [add(pts[0], scl(a, round)), add(pts[0], scl(a, round * 0.7)), ...pts, add(pts[z], scl(b, round * 0.7)), add(pts[z], scl(b, round))];
      R = [R[0] * 0.5, R[0] * 0.85, ...R, R[z] * 0.85, R[z] * 0.5];
    }
    const legs = [];
    for (let k = 0; k + 1 < P.length; k++) legs.push(norm(sub(P[k + 1], P[k])));
    let u = Math.abs(legs[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const rows = P.map((c, k) => {
      const t = norm(add(legs[Math.max(0, k - 1)], legs[Math.min(P.length - 2, k)]));
      u = norm(sub(u, scl(t, dot(u, t))));
      const v = cross(t, u);
      const ring = [];
      for (let q = 0; q < n; q++) {
        const a = (q / n) * TAU;
        ring.push(add(c, add(scl(u, Math.cos(a) * R[k]), scl(v, Math.sin(a) * R[k]))));
      }
      return ring;
    });
    return this.skin(rows, mat, P);
  }

  /**
   * A body of rounded-rectangle sections: stations `[centre, halfWidth (x), halfHeight, corner share 0..1]`, each
   * section square to the path. `edge` rounds the two ends off.
   */
  body(st, mat, edge = 0, caps = 3) {
    let list = st;
    if (edge) {
      const a = st[0];
      const b = st[st.length - 1];
      const da = norm(sub(a[0], st[1][0]));
      const db = norm(sub(b[0], st[st.length - 2][0]));
      const in1 = (s, d, k) => [add(s[0], scl(d, edge * k)), s[1] - edge * (k > 0.8 ? 1 : 0.35), s[2] - edge * (k > 0.8 ? 1 : 0.35), s[3]];
      list = [in1(a, da, 1), in1(a, da, 0.7), ...st, in1(b, db, 0.7), in1(b, db, 1)];
    }
    const m = list.length;
    const rows = list.map(([c, hx, hy, cr], k) => {
      const t = norm(sub(list[Math.min(m - 1, k + 1)][0], list[Math.max(0, k - 1)][0]));
      const right = [1, 0, 0];
      const up = norm(cross(right, t));
      const r = Math.max(1e-4, Math.min(hx, hy)) * cr;
      const ring = [];
      for (let q = 0; q < 4; q++) {
        const sx = q === 0 || q === 3 ? 1 : -1;
        const sy = q < 2 ? 1 : -1;
        for (let j = 0; j < 4; j++) {
          const a = q * (Math.PI / 2) + (j / 3) * (Math.PI / 2);
          const x = sx * (hx - r) + Math.cos(a) * r;
          const y = sy * (hy - r) + Math.sin(a) * r;
          ring.push(add(c, add(scl(right, x), scl(up, y))));
        }
      }
      return ring;
    });
    return this.skin(rows, mat, list.map((s) => s[0]), caps);
  }

  /** Turned about the x axis through `c`: profile `[x, r]`; hard edges where a point is doubled. */
  lathe(c, prof, n, mat, dir = 1) {
    const parts = [[prof[0]]];
    for (let k = 1; k < prof.length; k++) {
      const a = prof[k - 1];
      if (a[0] === prof[k][0] && a[1] === prof[k][1]) parts.push([prof[k]]);
      else parts[parts.length - 1].push(prof[k]);
    }
    for (const q of parts) {
      if (q.length < 2) continue;
      const base = this.p.length / 3;
      for (let k = 0; k < q.length; k++) {
        const a = q[Math.max(0, k - 1)];
        const b = q[Math.min(q.length - 1, k + 1)];
        // outwards: left of the way along the profile (x to the right, r up)
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const nx = (-(b[1] - a[1]) / l) * dir;
        const nr = ((b[0] - a[0]) / l) * dir;
        for (let j = 0; j <= n; j++) {
          const w = (j / n) * TAU;
          this.vert([c[0] + q[k][0], c[1] + Math.cos(w) * q[k][1], c[2] + Math.sin(w) * q[k][1]], [nx, Math.cos(w) * nr, Math.sin(w) * nr], mat);
        }
      }
      for (let k = 0; k + 1 < q.length; k++) {
        for (let j = 0; j < n; j++) {
          const a = base + k * (n + 1) + j;
          const b = a + n + 1;
          if (dir > 0) this.i.push(a, a + 1, b, b, a + 1, b + 1);
          else this.i.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    return this;
  }

  done() {
    return {
      position: new Float32Array(this.p),
      normal: new Float32Array(this.n),
      color: new Float32Array(this.c),
      aScMat: new Float32Array(this.m),
      index: new Uint32Array(this.i),
    };
  }
}

/** A wheel about its hub: a tyre with a tread line, a rim, the hub motor or a plain hub, spokes. */
function buildWheel(motor) {
  const b = new Mesh();
  const R = S.wheelR;
  const w = 0.026;
  const c = [0, 0, 0];
  const tyre = [];
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI - (k / 10) * Math.PI;
    tyre.push([Math.cos(a) * w, R - 0.03 + Math.sin(a) ** 0.8 * 0.03]);
  }
  b.lathe(c, tyre, 40, M.rubber);
  // two grooves of the tread, as thin darker bands standing a hair proud
  for (const x of [-0.009, 0.009]) b.lathe(c, [[x - 0.0015, R - 0.002], [x, R + 0.0006], [x + 0.0015, R - 0.002]], 40, M.plastic);
  // the sides: tyre wall, rim, web
  for (const s of [-1, 1]) {
    const d = s > 0 ? 1 : -1;
    b.lathe(c, [[s * w, R - 0.03], [s * w * 0.96, R - 0.042], [s * w * 0.96, R - 0.042], [s * w * 0.72, R - 0.044], [s * w * 0.6, R - 0.056], [s * w * 0.6, R - 0.056], [s * w * 0.35, R - 0.058], [s * w * 0.35, 0.03]], 32, M.alu, d);
    const h = motor ? 0.052 : 0.026;
    b.lathe(c, [[s * w * 0.35, h], [s * w * 0.95, h], [s * w * 0.95, h], [s * w * 1.1, h - 0.008], [s * w * 1.1, 0.012], [s * w * 1.1, 0.012], [s * (w + 0.012), 0.012], [s * (w + 0.012), 0.012], [s * (w + 0.012), 0.0001]], 24, motor ? M.frame : M.alu, d);
    // five spokes
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + (motor ? 0.2 : 0);
      const at = (r, x) => [x, Math.cos(a) * r, Math.sin(a) * r];
      b.pipe([at(h - 0.004, s * w * 0.55), at(R - 0.05, s * w * 0.5)], [0.011, 0.008], 6, M.alu);
    }
  }
  return b.done();
}

/** Deck, neck, rear guard, stand. */
function buildBody() {
  const b = new Mesh();
  const y = S.deckY;
  const z0 = S.deckZ0;
  const z1 = S.deckZ1;
  const w = S.deckHalf;
  // the battery box under the board, rounded; its ends draw in
  b.body([[[0, y - 0.045, z0 - 0.02], w * 0.62, 0.026, 0.6], [[0, y - 0.045, z0 + 0.05], w * 0.95, 0.034, 0.5], [[0, y - 0.045, z1 - 0.06], w * 0.95, 0.034, 0.5], [[0, y - 0.042, z1 + 0.02], w * 0.6, 0.026, 0.6]], M.frame, 0.012);
  // the coloured rails along both sides
  for (const s of [-1, 1]) b.body([[[s * (w + 0.001), y - 0.014, z0 + 0.005], 0.008, 0.014, 0.9], [[s * (w + 0.003), y - 0.014, z1 - 0.01], 0.008, 0.014, 0.9]], M.fleet, 0.006);
  // the board and its rubber mat with cross ribs
  b.body([[[0, y - 0.01, z0 - 0.005], w * 0.9, 0.009, 0.5], [[0, y - 0.01, z0 + 0.04], w, 0.009, 0.5], [[0, y - 0.01, z1 - 0.04], w, 0.009, 0.5], [[0, y - 0.01, z1], w * 0.88, 0.009, 0.5]], M.plastic, 0.004);
  const ribs = 30;
  for (let k = 0; k < ribs; k++) {
    const z = z0 + 0.035 + (k / (ribs - 1)) * (z1 - z0 - 0.07);
    if (k > 12 && k < 17) continue; // the plain field in the middle
    b.pipe([[-w + 0.012, y - 0.0015, z], [w - 0.012, y - 0.0015, z]], 0.0032, 5, M.mat);
  }
  b.fan([[-w + 0.014, y + 0.0006, z0 + 0.395], [w - 0.014, y + 0.0006, z0 + 0.395], [w - 0.014, y + 0.0006, z0 + 0.335], [-w + 0.014, y + 0.0006, z0 + 0.335]], [0, 1, 0], M.fleet);
  // the neck: a bent box up to the steering head
  const H = HEAD;
  b.body([[[0, y - 0.04, z0 + 0.06], 0.05, 0.026, 0.6], [[0, y - 0.03, z0 - 0.02], 0.044, 0.027, 0.7], [[0, y + 0.03, z0 - 0.085], 0.036, 0.027, 0.8], [[0, H[1] - 0.045, H[2] + 0.018], 0.03, 0.026, 0.95], [[0, H[1] - 0.005, H[2] + 0.004], 0.029, 0.025, 1]], M.frame, 0.004);
  // the head tube round the axis, with bearings
  const ax = (k) => add(H, scl(AXIS, k));
  b.pipe([ax(-0.075), ax(0.045)], 0.031, 18, M.frame);
  for (const k of [-0.08, 0.044]) b.pipe([ax(k), ax(k + 0.01)], 0.034, 18, M.steel);
  // the rear fork and the guard over the wheel
  const R = S.wheelR;
  for (const s of [-1, 1]) b.body([[[s * 0.05, y - 0.045, z1 - 0.02], 0.012, 0.024, 0.6], [[s * 0.046, R + 0.008, S.rearZ - 0.03], 0.007, 0.019, 0.7], [[s * 0.045, R, S.rearZ + 0.012], 0.006, 0.016, 0.9]], M.frame, 0.004);
  const guard = [];
  for (let k = 0; k <= 9; k++) {
    const a = -0.95 + (k / 9) * 2.05;
    guard.push([[0, R + Math.cos(a) * (R + 0.017), S.rearZ + Math.sin(a) * (R + 0.017)], 0.037 - 0.006 * Math.max(0, k - 6) * 0.6, 0.004, 0.9]);
  }
  b.body(guard, M.fleet, 0.003);
  // the tail lamp at its end, the number plate's holder is part of the sticker
  const ta = 1.02;
  const tp = [0, R + Math.cos(ta) * (R + 0.028), S.rearZ + Math.sin(ta) * (R + 0.028)];
  b.body([[add(tp, [0, 0.013, -0.004]), 0.024, 0.008, 0.8], [add(tp, [0, -0.013, 0.006]), 0.024, 0.008, 0.8]], M.tail, 0.004);
  // the stand folded up along the left side
  b.pipe([[-w - 0.004, y - 0.055, 0.02], [-w - 0.012, y - 0.07, 0.05], [-w - 0.012, y - 0.075, 0.2], [-w - 0.03, y - 0.078, 0.225]], 0.0075, 8, M.steel, 0.004);
  return b.done();
}

/** Fork, stem, bar and everything on it; origin at HEAD. */
function buildSteer() {
  const b = new Mesh();
  b.o = HEAD.slice();
  const H = HEAD;
  const L = axisLen;
  const R = S.wheelR;
  // a point `u` metres up the axis from the head, `f` metres forward of it, `x` to the right
  const F = norm(cross([1, 0, 0], AXIS)); // forward or back, square to the axis
  const fwd = F[2] < 0 ? F : scl(F, -1);
  const at = (u, f = 0, x = 0) => add(add(H, scl(AXIS, u)), [x, fwd[1] * f, fwd[2] * f]);
  // the fork: a crown under the head, two legs with rubber gaiters to the axle
  const hub = [0, R, S.frontZ];
  b.body([[at(-0.085, 0.012), 0.05, 0.022, 0.7], [at(-0.115, 0.02), 0.052, 0.022, 0.7]], M.frame, 0.006);
  for (const s of [-1, 1]) {
    const top = at(-0.105, 0.022, s * 0.043);
    const low = [s * 0.043, hub[1], hub[2]];
    const mid = (k) => add(top, scl(sub(low, top), k));
    b.pipe([top, mid(0.45)], 0.0125, 12, M.steel);
    b.pipe([mid(0.34), mid(0.37), mid(0.4), mid(0.43), mid(0.46), mid(0.49)], [0.0135, 0.0175, 0.0145, 0.0178, 0.0148, 0.0175], 12, M.rubber);
    b.pipe([mid(0.46), mid(0.8), mid(1.04)], [0.0165, 0.0155, 0.013], 12, M.frame, 0.004);
    b.pipe([[s * 0.034, hub[1], hub[2]], [s * 0.062, hub[1], hub[2]]], 0.0085, 8, M.steel, 0.002);
  }
  // the front guard with its stay
  const guard = [];
  for (let k = 0; k <= 9; k++) {
    const a = -1.25 + (k / 9) * 2.15;
    guard.push([[0, R + Math.cos(a) * (R + 0.015), S.frontZ + Math.sin(a) * (R + 0.015)], 0.034, 0.0035, 0.9]);
  }
  b.body(guard, M.fleet, 0.003);
  // the stem: an oval tube, the lower half in the shell of the fleet's colour
  b.pipe([at(0.05), at(L - 0.03)], 0.0225, 18, M.frame);
  b.body([[at(0.075, 0.004), 0.029, 0.034, 1], [at(0.11, 0.006), 0.036, 0.042, 1], [at(0.46, 0.004), 0.033, 0.037, 1], [at(0.52, 0.002), 0.027, 0.03, 1]], M.fleet, 0.006);
  b.pipe([at(0.052), at(0.075)], 0.034, 18, M.plastic, 0.002);
  // a clamp, the reflector on the front
  b.pipe([at(0.535), at(0.56)], 0.027, 18, M.plastic, 0.002);
  b.body([[at(0.6, 0.0245), 0.012, 0.003, 0.5], [at(0.64, 0.0245), 0.012, 0.003, 0.5]], M.reflector, 0.001);
  // the headlight on its bracket: a barrel with a lens
  const lp = add(H, LAMP_AT);
  b.pipe([add(lp, [0, 0.004, 0.06]), add(lp, [0, 0.002, 0.03])], 0.013, 10, M.plastic);
  b.pipe([add(lp, [0, 0, 0.036]), add(lp, [0, 0, 0.024]), add(lp, [0, 0, -0.006]), add(lp, [0, 0, -0.012])], [0.016, 0.027, 0.03, 0.0285], 20, M.plastic);
  b.pipe([add(lp, [0, 0, -0.004]), add(lp, [0, 0, -0.0125]), add(lp, [0, 0, -0.016])], [0.026, 0.024, 0.012], 20, M.lens);
  // the bar: swept a little back and up towards the ends
  const y = S.barY;
  const z = S.barZ;
  const W = S.barHalf;
  const bar = (x) => {
    const k = Math.min(1, Math.max(0, (Math.abs(x) - 0.05) / (W - 0.05)));
    return [x, y + 0.012 * k * k, z + 0.03 * k * k];
  };
  b.pipe([-W, -0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2, W].map(bar), 0.0112, 14, M.frame);
  b.body([[at(L - 0.045), 0.027, 0.027, 0.9], [at(L + 0.004), 0.03, 0.024, 0.7]], M.frame, 0.006);
  for (const s of [-1, 1]) {
    // ribbed rubber grips with a flange and an end plug
    const g0 = W - 0.112;
    const pts = [bar(s * g0), bar(s * (g0 + 0.004))];
    const rad = [0.0205, 0.0205];
    for (let k = 0; k <= 20; k++) {
      pts.push(bar(s * (g0 + 0.006 + k * 0.005)));
      rad.push(k % 2 ? 0.0152 : 0.0168);
    }
    b.pipe(pts, rad, 16, M.grip);
    b.pipe([bar(s * (W - 0.002)), bar(s * (W + 0.004))], 0.0162, 16, M.plastic, 0.004);
    // the lever's mount
    const m = bar(s * 0.118);
    b.pipe([add(m, [-0.009, 0, 0]), add(m, [0.009, 0, 0])], 0.0165, 14, M.plastic);
    b.body([[add(m, [0, 0, -0.012]), 0.009, 0.008, 0.6], [add(m, [0, -0.002, -0.034]), 0.009, 0.007, 0.6]], M.plastic, 0.003);
    // the brake cable: out of the mount, a loop before the bar, into the stem
    const p0 = add(m, [s * -0.008, -0.002, -0.03]);
    b.pipe([p0, add(p0, [s * -0.02, 0.012, -0.022]), add(p0, [s * -0.052, 0.008, -0.042]), add(p0, [s * -0.082, -0.03, -0.042]), add(p0, [s * -0.097, -0.09, -0.012]), at(L - 0.2, 0.02, s * 0.006)], 0.0026, 7, M.rubber);
  }
  // the bell on the left: a brass dome on a clip with its striker
  const bl = bar(-0.083);
  b.pipe([add(bl, [-0.006, 0, 0]), add(bl, [0.006, 0, 0])], 0.0145, 12, M.plastic);
  const dome = [];
  const dr = [];
  for (let k = 0; k <= 6; k++) {
    const a = (k / 6) * (Math.PI / 2);
    dome.push(add(bl, [0, 0.016 + Math.sin(a) * 0.017, 0]));
    dr.push(Math.max(0.0008, Math.cos(a) * 0.0215));
  }
  b.pipe([add(bl, [0, 0.0135, 0]), ...dome], [0.0205, ...dr], 20, M.brass);
  b.pipe([add(bl, [0.012, 0.012, 0.012]), add(bl, [0.024, 0.02, 0.02])], 0.0032, 8, M.steel, 0.003);
  // the thumb throttle on the right
  const th = bar(0.083);
  b.pipe([add(th, [-0.008, 0, 0]), add(th, [0.012, 0, 0])], 0.0175, 14, M.plastic);
  b.body([[add(th, [0.004, -0.004, 0.012]), 0.009, 0.004, 0.8], [add(th, [0.01, -0.012, 0.034]), 0.011, 0.004, 0.8]], M.amber, 0.002);
  // the display's housing: a rounded slab leaning to the rider
  b.body(DISPLAY_AT.slab, M.plastic, 0.005);
  return b.done();
}

/** The screen on the bar: centre in the scooter's frame, half sizes, the lean to the rider. */
const TILT = 0.62;
const SCREEN = { c: [0, S.barY + 0.034, S.barZ + 0.012], hw: 0.034, hh: 0.024 };
const upOf = (t) => [0, Math.sin(t), -Math.cos(t)]; // along the screen, away from the rider
const outOf = (t) => [0, Math.cos(t), Math.sin(t)]; // out of the screen, to the rider's eyes
const DISPLAY_AT = {
  slab: [-1, 1].map((k) => [add(add(SCREEN.c, scl(upOf(TILT), k * (SCREEN.hh + 0.004))), scl(outOf(TILT), -0.0095)), SCREEN.hw + 0.007, 0.009, 0.8]),
};

/** A flat panel with uv (0,0 bottom left as the rider sees it), in the frame of `steer`. */
function panel(c, hw, hh, tilt, proud) {
  const u = upOf(tilt);
  const o = outOf(tilt);
  const m = add(sub(c, HEAD), scl(o, proud));
  const P = [];
  const N = [];
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const p = add(add(m, [x * hw, 0, 0]), scl(u, y * hh));
    P.push(...p);
    N.push(...o);
  }
  return { position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), index: new Uint32Array([0, 1, 2, 0, 2, 3]) };
}

/** A brake lever about its pivot: `s` -1 left, 1 right. */
function buildLever(s) {
  const b = new Mesh();
  b.pipe([[0, 0, 0], [s * 0.02, 0, -0.012], [s * 0.05, -0.002, -0.013], [s * 0.085, -0.003, -0.006], [s * 0.103, -0.003, -0.004]], [0.0052, 0.0056, 0.005, 0.0052, 0.006], 10, M.steel, 0.004);
  b.pipe([[0, -0.009, 0], [0, 0.009, 0]], 0.0065, 10, M.plastic);
  return b.done();
}

/** @returns {Object<string, Object>} typed arrays per part */
export function buildScooterModel() {
  return {
    body: buildBody(),
    steer: buildSteer(),
    front: buildWheel(false),
    rear: buildWheel(true),
    leverL: buildLever(-1),
    leverR: buildLever(1),
    display: panel(SCREEN.c, SCREEN.hw, SCREEN.hh, TILT, 0.0012),
    // the sticker with the code and the number on the stem, facing the rider
    label: panel(add(add(HEAD, scl(AXIS, axisLen - 0.2)), [0, 0, 0]), 0.0175, 0.036, Math.PI / 2 - RAKE - 0.0001, 0.0232),
  };
}
