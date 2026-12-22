/**
 * The things people of the street bring with them: bicycles, kick scooters, dogs and their leads, cafe tables,
 * chairs and parasols, souvenir stalls, easels and portrait stands, stools, buckets, fishing rods, bouquets,
 * instruments, open cases and amplifiers (life.md 6.5, street.md 10.12 and 10.13).
 *
 * Pure geometry, no three.js: `buildGear(kind)` returns typed arrays for one instanced mesh per kind
 * (gearRender.js draws them; the worker task people.js builds them off the main thread). A kind holds one model
 * or a few *variants* of which an instance shows one (`aux` of the instance record).
 *
 * Model frame, as the figures': x right, y up, z back (forward is -z), metres, origin on the ground. Per vertex:
 * position, normal, colour (linear RGB) and four control numbers `ctl`:
 *
 * - `ctl.x = tint + 4 * tag`: tint 0 keeps the vertex colour, 1 multiplies it by the instance's first tint, 2 by the
 *   second; tag 0 always shows, 1..15 shows only on instances whose `aux` equals it, 16 + n on those with
 *   `aux >= n`;
 * - `ctl.y`: how the vertex moves (`MOVE`), `ctl.z`, `ctl.w`: its parameters (a pivot, an amplitude).
 */
import { BIKE, SCOOTER } from './rig.js';

/** Ways a vertex moves (the vertex shader of gearRender.js). */
export const MOVE = Object.freeze({
  NONE: 0,
  /** Turns about the x axis through (y = z-param, z = w-param) by the instance's `spin`. */
  WHEEL: 1,
  /** Turns about the bottom bracket by the instance's `phase` (cycles). */
  CRANK: 2,
  /** Rides the end of a crank of signed length z-param, staying level. */
  PEDAL: 3,
  /** Slides along x and z with the bowing hand: amplitude z-param (x), w-param (z). */
  BOW: 4,
  /** Moves along x by z-param times the opening of the bellows. */
  BELLOWS: 5,
  /** A dog's leg: swings about the x axis through (z-param, w-param); the tag is the leg (its place in the gait). */
  LEG: 6,
  /** A dog's tail: wags about the y axis through z = w-param. */
  TAIL: 7,
  /** A dog's neck and head: turn about the x axis through (z-param, w-param) by the instance's `pose`. */
  HEAD: 8,
  /** A fishing line: hangs straight down from the rod's tip by z-param times the instance's `drop`. */
  LINE: 9,
});

/** Kinds of gear, one instanced mesh each. */
export const GEAR = Object.freeze({
  BIKE: 'bike',
  SCOOTER: 'scooter',
  DOG: 'dog',
  DOG_SIT: 'dogSit',
  LEAD: 'lead',
  TABLE: 'table',
  CHAIR: 'chair',
  PARASOL: 'parasol',
  STALL: 'stall',
  EASEL: 'easel',
  SMALL: 'small',
  ROD: 'rod',
  MUSIC: 'music',
});

/** Variants (`aux`) of the kinds that have them. */
export const VARIANT = Object.freeze({
  // bike: what it carries (threshold tags)
  BIKE_BARE: 0,
  BIKE_GUARDS: 1,
  BIKE_RACK: 2,
  BIKE_BASKET: 3,
  TABLE_SQUARE: 1,
  TABLE_ROUND: 2,
  CHAIR_PLAIN: 1,
  CHAIR_BLANKET: 2,
  PARASOL_OPEN: 1,
  PARASOL_CLOSED: 2,
  STALL_TABLE: 1,
  STALL_TENT: 2,
  STALL_BOOTH: 3,
  EASEL_WORK: 1,
  EASEL_PORTRAITS: 2,
  EASEL_VIEWS: 3,
  SMALL_STOOL: 1,
  SMALL_BUCKET: 2,
  SMALL_BOX: 3,
  SMALL_BOUQUET: 4,
  SMALL_ABOARD: 5,
  SMALL_MEGAPHONE: 6,
  SMALL_PLUSH_BEAR: 7, // the head of a plush costume, worn over the head: a bear
  SMALL_PLUSH_HORSE: 8, // ... a horse or a zebra
  SMALL_DOVE: 9, // a white dove perched on an arm or a shoulder
  MUSIC_GUITAR: 1,
  MUSIC_VIOLIN: 2,
  MUSIC_SAX: 3,
  MUSIC_ACCORDION: 4,
  MUSIC_DRUMS: 5,
  MUSIC_CASE: 6,
  MUSIC_CASE_SMALL: 7,
  MUSIC_AMP: 8,
  MUSIC_HAT: 9,
});

/** A dog standing: the height of its back and where the collar is (model units, scale 1 = a large dog). */
export const DOG = Object.freeze({ back: 0.6, collarY: 0.6, collarZ: -0.3, length: 0.95 });

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** '#rrggbb' -> linear [r, g, b]. */
export function rgb(s) {
  const v = parseInt(s.slice(1), 16);
  return [lin(((v >> 16) & 255) / 255), lin(((v >> 8) & 255) / 255), lin((v & 255) / 255)];
}
const WHITE = [1, 1, 1];

/** Rotation matrix (row-major 3x3) of yaw `ry`, then pitch `rx`, then roll `rz` (applied roll first). */
function rot(ry = 0, rx = 0, rz = 0) {
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  // Ry * Rx * Rz
  return [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx];
}
const mul = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function norm(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/** Collects faces; every primitive takes the current state (tint, tag, move) and transform. */
export class GearBuilder {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.k = [];
    this.i = [];
    this.tint = 0;
    this.tag = 0;
    this.move = 0;
    this.ma = 0;
    this.mb = 0;
    this.m = null;
    this.o = [0, 0, 0];
  }

  /** Sets the state for the faces that follow. */
  set(o) {
    if (o.tint !== undefined) this.tint = o.tint;
    if (o.tag !== undefined) this.tag = o.tag;
    if (o.move !== undefined) {
      this.move = o.move;
      this.ma = o.a || 0;
      this.mb = o.b || 0;
    }
    return this;
  }

  /** Runs `fn` with everything placed at `pos`, turned by yaw, pitch, roll. */
  at(pos, ry, rx, rz, fn) {
    const m0 = this.m;
    const o0 = this.o;
    const r = rot(ry, rx, rz);
    const p = this.pt(pos);
    this.m = m0 ? [0, 1, 2].flatMap((a) => [0, 1, 2].map((b) => m0[a * 3] * r[b] + m0[a * 3 + 1] * r[3 + b] + m0[a * 3 + 2] * r[6 + b])) : r;
    this.o = p;
    fn();
    this.m = m0;
    this.o = o0;
    return this;
  }

  pt(v) {
    return this.m ? add(mul(this.m, v), this.o) : add(v, this.o);
  }

  dir(v) {
    return this.m ? mul(this.m, v) : v;
  }

  vert(p, n, col) {
    const q = this.pt(p);
    const d = this.dir(n);
    this.p.push(q[0], q[1], q[2]);
    this.n.push(d[0], d[1], d[2]);
    this.c.push(col[0], col[1], col[2]);
    this.k.push(this.tint + 4 * this.tag, this.move, this.ma, this.mb);
    return this.p.length / 3 - 1;
  }

  /**
   * A flat convex face. Wound so that it faces `out` (a direction, or with `from` the point it faces away from).
   * @param {number[][]} pts @param {number[]} col @param {number[]} [out] @param {boolean} [both] also the back
   */
  face(pts, col, out, both) {
    let n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    let order = pts;
    if (out && dot(n, out) < 0) {
      order = pts.slice().reverse();
      n = scl(n, -1);
    }
    const i0 = this.vert(order[0], n, col);
    for (let k = 1; k < order.length; k++) this.vert(order[k], n, col);
    for (let k = 1; k < order.length - 1; k++) this.i.push(i0, i0 + k, i0 + k + 1);
    if (both) this.face(order.slice().reverse(), col);
    return this;
  }

  /** A box of size `s` centred on `c`, optionally turned (yaw, pitch, roll). */
  box(c, s, col, ry = 0, rx = 0, rz = 0) {
    const h = [s[0] / 2, s[1] / 2, s[2] / 2];
    const build = () => {
      const P = (x, y, z) => [x * h[0], y * h[1], z * h[2]];
      this.face([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], col, [0, 0, 1]);
      this.face([P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1)], col, [0, 0, -1]);
      this.face([P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1)], col, [1, 0, 0]);
      this.face([P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)], col, [-1, 0, 0]);
      this.face([P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1)], col, [0, 1, 0]);
      this.face([P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], col, [0, -1, 0]);
    };
    return this.at(c, ry, rx, rz, build);
  }

  /**
   * A prism of `n` sides from `p0` (radius `r0`) to `p1` (radius `r1`), smooth round its axis.
   * @param {number} caps 0 none, 1 at p0, 2 at p1, 3 both
   */
  tube(p0, p1, r0, r1, n, col, caps = 3) {
    const ax = norm(sub(p1, p0));
    const up = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cross(up, ax));
    const v = cross(ax, u);
    const ring = (c, r) => {
      const out = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const d = add(scl(u, Math.cos(a)), scl(v, Math.sin(a)));
        out.push([add(c, scl(d, r)), d]);
      }
      return out;
    };
    const a = ring(p0, r0);
    const b = ring(p1, r1);
    const base = this.p.length / 3;
    for (let k = 0; k < n; k++) {
      this.vert(a[k][0], a[k][1], col);
      this.vert(b[k][0], b[k][1], col);
    }
    // wound to face outwards: checked on the first side
    const q0 = a[0][0];
    const q1 = b[0][0];
    const q2 = a[1][0];
    const flip = dot(cross(sub(q1, q0), sub(q2, q0)), a[0][1]) < 0;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const i0 = base + 2 * k;
      const i1 = base + 2 * k + 1;
      const j0 = base + 2 * k1;
      const j1 = base + 2 * k1 + 1;
      if (flip) this.i.push(i0, j0, i1, i1, j0, j1);
      else this.i.push(i0, i1, j0, i1, j1, j0);
    }
    if (caps & 1 && r0 > 0) this.face(a.map((e) => e[0]), col, scl(ax, -1));
    if (caps & 2 && r1 > 0) this.face(b.map((e) => e[0]), col, ax);
    return this;
  }

  /** A chain of tubes through `pts` with radii `rs`. */
  pipe(pts, rs, n, col) {
    for (let k = 0; k + 1 < pts.length; k++) this.tube(pts[k], pts[k + 1], rs[k], rs[k + 1], n, col, (k === 0 ? 1 : 0) | (k + 2 === pts.length ? 2 : 0));
    return this;
  }

  /** A tyre: a ring about the x axis, centre `c`, radius `R` to the middle of a diamond section `r`. */
  ring(c, R, r, seg, col, rx = r * 0.8) {
    const sec = [
      [0, r],
      [rx, 0],
      [0, -r],
      [-rx, 0],
    ];
    const base = this.p.length / 3;
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      const dy = Math.sin(a);
      const dz = Math.cos(a);
      for (const [x, d] of sec) {
        const n = norm([x, d * dy, d * dz]);
        this.vert([c[0] + x, c[1] + (R + d) * dy, c[2] + (R + d) * dz], n, col);
      }
    }
    for (let s = 0; s < seg; s++) {
      const s1 = (s + 1) % seg;
      for (let q = 0; q < 4; q++) {
        const q1 = (q + 1) % 4;
        const a = base + s * 4 + q;
        const b = base + s * 4 + q1;
        const d = base + s1 * 4 + q;
        const e = base + s1 * 4 + q1;
        this.i.push(a, b, d, b, e, d);
      }
    }
    return this;
  }

  /** A flat panel `w` by `h` about `c`, facing -z, leaning back by `tilt` (its top towards +z). */
  panel(c, w, h, tilt, col, both) {
    return this.at(c, 0, tilt, 0, () => {
      this.face(
        [
          [-w / 2, -h / 2, 0],
          [w / 2, -h / 2, 0],
          [w / 2, h / 2, 0],
          [-w / 2, h / 2, 0],
        ],
        col,
        [0, 0, -1],
        both,
      );
    });
  }

  /** A flat disc of `n` sides about `c` facing `axis`. */
  disc(c, axis, R, n, col, both) {
    const ax = norm(axis);
    const up = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cross(up, ax));
    const v = cross(ax, u);
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      pts.push(add(c, add(scl(u, R * Math.cos(a)), scl(v, R * Math.sin(a)))));
    }
    return this.face(pts, col, ax, both);
  }

  /** @returns {{position: Float32Array, normal: Float32Array, color: Float32Array, ctl: Float32Array, index: Uint16Array|Uint32Array, triangles: number}} */
  done() {
    const nv = this.p.length / 3;
    return {
      position: new Float32Array(this.p),
      normal: new Float32Array(this.n),
      color: new Float32Array(this.c),
      ctl: new Float32Array(this.k),
      index: nv > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i),
      triangles: this.i.length / 3,
    };
  }
}

const C = {
  tyre: rgb('#19191B'),
  steel: rgb('#9A9DA1'),
  dark: rgb('#1E1F22'),
  black: rgb('#101011'),
  chrome: rgb('#C4C7CA'),
  saddle: rgb('#2A211B'),
  wood: rgb('#8A6238'),
  woodPale: rgb('#C9A772'),
  woodDark: rgb('#4E3521'),
  paper: rgb('#EDE8DA'),
  brass: rgb('#C9A23A'),
  red: rgb('#B3262B'),
  nose: rgb('#141211'),
  granite: rgb('#6B6763'),
};

/** One bicycle wheel at height `R` and `z`. */
function bikeWheel(b, z) {
  const R = BIKE.wheelR;
  b.set({ move: MOVE.WHEEL, a: R, b: z });
  b.ring([0, R, z], R - 0.022, 0.022, 12, C.tyre);
  // spokes: three flat bars across the wheel, seen from both sides
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const dy = Math.sin(a) * (R - 0.05);
    const dz = Math.cos(a) * (R - 0.05);
    const w = 0.006;
    const ny = Math.cos(a) * w;
    const nz = -Math.sin(a) * w;
    b.face(
      [
        [0, R - dy - ny, z - dz - nz],
        [0, R + dy - ny, z + dz - nz],
        [0, R + dy + ny, z + dz + nz],
        [0, R - dy + ny, z - dz + nz],
      ],
      C.steel,
      [1, 0, 0],
      true,
    );
  }
  b.tube([-0.045, R, z], [0.045, R, z], 0.018, 0.018, 5, C.steel);
  b.set({ move: 0 });
}

/** An arc of mudguard over a wheel. */
function mudguard(b, z, a0, a1, col) {
  const R = BIKE.wheelR + 0.025;
  const seg = 6;
  const w = 0.028;
  for (let k = 0; k < seg; k++) {
    const u0 = a0 + ((a1 - a0) * k) / seg;
    const u1 = a0 + ((a1 - a0) * (k + 1)) / seg;
    const P = (u, x) => [x, BIKE.wheelR + R * Math.sin(u), z + R * Math.cos(u)];
    b.face([P(u0, -w), P(u0, w), P(u1, w), P(u1, -w)], col, [0, Math.sin((u0 + u1) / 2), Math.cos((u0 + u1) / 2)], true);
  }
}

function buildBike() {
  const b = new GearBuilder();
  const B = BIKE;
  bikeWheel(b, B.rearZ);
  bikeWheel(b, B.frontZ);
  const bb = [0, B.bbY, B.bbZ];
  const st = [0, 0.8, 0.235];
  const ht = [0, 0.93, -0.385];
  const hb = [0, 0.76, -0.43];
  const ra = [0, B.wheelR, B.rearZ];
  const fa = [0, B.wheelR, B.frontZ];
  const frame = WHITE;
  b.set({ tint: 1 });
  b.tube(bb, st, 0.017, 0.017, 5, frame, 0);
  b.tube(st, ht, 0.016, 0.016, 5, frame, 0);
  b.tube(bb, hb, 0.019, 0.019, 5, frame, 0);
  b.tube(hb, ht, 0.02, 0.02, 5, frame, 3);
  for (const x of [-0.05, 0.05]) {
    b.tube([x * 0.4, bb[1], bb[2]], [x, ra[1], ra[2]], 0.01, 0.009, 4, frame, 0);
    b.tube([x * 0.3, st[1] - 0.03, st[2]], [x, ra[1], ra[2]], 0.009, 0.008, 4, frame, 0);
    b.tube([x, hb[1] - 0.02, hb[2] - 0.004], [x, fa[1], fa[2]], 0.012, 0.009, 4, frame, 0);
  }
  b.set({ tint: 0 });
  // seat post and saddle
  b.tube(st, [0, B.saddleY - 0.04, B.saddleZ - 0.01], 0.012, 0.012, 4, C.chrome, 0);
  b.box([0, B.saddleY - 0.02, B.saddleZ + 0.04], [0.15, 0.04, 0.14], C.saddle);
  b.box([0, B.saddleY - 0.022, B.saddleZ - 0.08], [0.07, 0.034, 0.13], C.saddle);
  // stem, bars, grips
  const bar = [0, B.barY, B.barZ - 0.05];
  b.tube(ht, bar, 0.012, 0.012, 4, C.chrome, 0);
  b.tube([-B.barHalf + 0.05, B.barY, B.barZ - 0.05], [B.barHalf - 0.05, B.barY, B.barZ - 0.05], 0.011, 0.011, 4, C.chrome);
  for (const s of [-1, 1]) b.tube([s * (B.barHalf - 0.05), B.barY, B.barZ - 0.05], [s * B.barHalf, B.barY, B.barZ + 0.05], 0.014, 0.014, 4, C.black);
  // chainring, chain, cranks, pedals
  b.disc([0.045, B.bbY, B.bbZ], [1, 0, 0], 0.09, 8, C.dark, true);
  b.box([0.045, (B.bbY + B.wheelR) / 2 + 0.035, (B.bbZ + B.rearZ) / 2], [0.006, 0.012, B.rearZ - B.bbZ], C.dark, 0, -Math.atan2(B.wheelR - B.bbY - 0.05, B.rearZ - B.bbZ));
  b.box([0.045, (B.bbY + B.wheelR) / 2 - 0.045, (B.bbZ + B.rearZ) / 2], [0.006, 0.012, B.rearZ - B.bbZ], C.dark, 0, -Math.atan2(B.wheelR - B.bbY + 0.05, B.rearZ - B.bbZ));
  b.set({ move: MOVE.CRANK, a: B.bbY, b: B.bbZ });
  // (phase 0: the left pedal at the top, as the rider's left foot in render.js)
  b.box([-0.075, B.bbY + B.crank / 2, B.bbZ], [0.014, B.crank + 0.02, 0.026], C.chrome);
  b.box([0.075, B.bbY - B.crank / 2, B.bbZ], [0.014, B.crank + 0.02, 0.026], C.chrome);
  b.tube([-0.075, B.bbY, B.bbZ], [0.075, B.bbY, B.bbZ], 0.02, 0.02, 5, C.dark);
  b.set({ move: MOVE.PEDAL, a: -B.crank });
  b.box([B.pedalX + 0.02, B.bbY, B.bbZ], [0.09, 0.02, 0.075], C.black);
  b.set({ move: MOVE.PEDAL, a: B.crank });
  b.box([-B.pedalX - 0.02, B.bbY, B.bbZ], [0.09, 0.02, 0.075], C.black);
  b.set({ move: 0 });
  // lamps
  b.box([0, 0.62, -0.47], [0.04, 0.04, 0.03], rgb('#E8E6DC'));
  b.box([0, B.saddleY - 0.09, B.saddleZ + 0.1], [0.04, 0.03, 0.02], rgb('#C01818'));
  // mudguards (a town bicycle), a rear rack, a basket on the bars
  b.set({ tag: 16 + 1, tint: 1 });
  mudguard(b, B.rearZ, -0.35, 2.6, scl(WHITE, 0.8));
  mudguard(b, B.frontZ, 0.5, 2.9, scl(WHITE, 0.8));
  b.set({ tag: 16 + 2, tint: 0 });
  b.box([0, B.wheelR * 2 + 0.07, B.rearZ + 0.02], [0.14, 0.012, 0.36], C.dark);
  for (const x of [-0.065, 0.065]) b.tube([x, B.wheelR * 2 + 0.065, B.rearZ + 0.15], [x, B.wheelR, B.rearZ], 0.006, 0.006, 3, C.dark, 0);
  b.set({ tag: 16 + 3 });
  const bk = [0, 0.93, -0.66];
  const wire = rgb('#3A3B3E');
  b.box([bk[0], bk[1] - 0.11, bk[2]], [0.3, 0.01, 0.22], wire);
  for (const [dx, dz, sx, sz] of [
    [0, -0.11, 0.3, 0.008],
    [0, 0.11, 0.3, 0.008],
    [-0.15, 0, 0.008, 0.22],
    [0.15, 0, 0.008, 0.22],
  ]) {
    const c = [bk[0] + dx, bk[1], bk[2] + dz];
    const h = [sx / 2, 0.11, sz / 2];
    const out = [dx, 0, dz];
    const P = sx > sz ? [[-h[0], -h[1], 0], [h[0], -h[1], 0], [h[0], h[1], 0], [-h[0], h[1], 0]] : [[0, -h[1], -h[2]], [0, -h[1], h[2]], [0, h[1], h[2]], [0, h[1], -h[2]]];
    b.face(P.map((q) => add(c, q)), wire, out, true);
  }
  b.set({ tag: 0, tint: 0 });
  return b.done();
}

function buildScooter() {
  const b = new GearBuilder();
  const S = SCOOTER;
  // wheels: solid, with a fender over the rear one
  for (const z of [S.rearZ, S.frontZ]) {
    b.tube([-0.03, S.wheelR, z], [0.03, S.wheelR, z], S.wheelR, S.wheelR, 10, C.tyre);
    b.tube([-0.034, S.wheelR, z], [0.034, S.wheelR, z], 0.05, 0.05, 6, C.steel);
  }
  // deck: a dark board with the fleet's colour along its sides
  const dz = (S.deckZ0 + S.deckZ1) / 2;
  const dl = S.deckZ1 - S.deckZ0;
  b.box([0, S.deckY - 0.03, dz], [S.deckHalf * 2, 0.06, dl], C.dark);
  b.box([0, S.deckY + 0.001, dz], [S.deckHalf * 2 - 0.02, 0.004, dl - 0.04], C.black);
  b.set({ tint: 1 });
  for (const s of [-1, 1]) b.box([s * (S.deckHalf + 0.004), S.deckY - 0.03, dz], [0.008, 0.045, dl - 0.06], WHITE);
  b.box([0, S.wheelR * 2 + 0.03, S.rearZ - 0.01], [0.07, 0.02, 0.2], WHITE, 0, 0.25);
  b.set({ tint: 0 });
  b.box([0, S.wheelR + 0.02, S.deckZ1 + 0.03], [0.05, 0.04, 0.12], C.dark);
  // neck and stem
  const foot = [0, S.wheelR + 0.02, S.frontZ + 0.02];
  const knee = [0, 0.36, S.frontZ + 0.09];
  const top = [0, S.barY - 0.01, S.barZ];
  b.tube([0, S.deckY - 0.03, S.deckZ0], knee, 0.03, 0.028, 5, C.dark, 0);
  for (const s of [-1, 1]) b.tube([s * 0.042, S.wheelR, S.frontZ], [s * 0.03, 0.36, S.frontZ + 0.09], 0.012, 0.012, 3, C.dark, 0);
  b.tube(foot, knee, 0.02, 0.024, 4, C.dark, 0);
  b.tube(knee, top, 0.022, 0.02, 6, C.dark, 2);
  b.set({ tint: 1 });
  const mid = (k) => add(knee, scl(sub(top, knee), k));
  b.tube(mid(0.08), mid(0.6), 0.034, 0.03, 6, WHITE, 3);
  b.set({ tint: 0 });
  // bars, grips, the display
  b.tube([-S.barHalf, S.barY, S.barZ], [S.barHalf, S.barY, S.barZ], 0.014, 0.014, 5, C.dark);
  for (const s of [-1, 1]) b.tube([s * (S.barHalf - 0.11), S.barY, S.barZ], [s * S.barHalf, S.barY, S.barZ], 0.018, 0.018, 5, C.black);
  b.box([0, S.barY + 0.012, S.barZ + 0.005], [0.07, 0.02, 0.05], C.black);
  b.box([0, S.barY - 0.1, S.barZ - 0.028], [0.04, 0.04, 0.02], rgb('#E8E6DC'));
  b.box([0, S.wheelR * 2 + 0.035, S.rearZ + 0.09], [0.04, 0.02, 0.012], rgb('#C01818'));
  return b.done();
}

/** Head, muzzle, ears and nose of a dog about the point `h` (the middle of the skull), looking along -z. */
function dogHead(b, h, k = 1) {
  b.set({ tint: 1 });
  b.box(h, [0.135 * k, 0.13 * k, 0.16 * k], WHITE);
  b.set({ tint: 2 });
  b.box([h[0], h[1] - 0.03 * k, h[2] - 0.13 * k], [0.075 * k, 0.07 * k, 0.12 * k], WHITE);
  for (const s of [-1, 1]) b.box([h[0] + s * 0.055 * k, h[1] + 0.075 * k, h[2] + 0.03 * k], [0.04 * k, 0.07 * k, 0.03 * k], scl(WHITE, 0.8), 0, 0.25, s * -0.3);
  b.set({ tint: 0 });
  b.box([h[0], h[1] - 0.015 * k, h[2] - 0.195 * k], [0.035 * k, 0.03 * k, 0.02 * k], C.nose);
  for (const s of [-1, 1]) b.box([h[0] + s * 0.04 * k, h[1] + 0.02 * k, h[2] - 0.081 * k], [0.018 * k, 0.018 * k, 0.004], C.nose);
}

function buildDog() {
  const b = new GearBuilder();
  const backY = 0.5;
  // barrel: deep chest, lighter loin
  b.set({ tint: 1 });
  b.tube([0, backY - 0.01, -0.27], [0, backY + 0.01, 0.06], 0.125, 0.115, 7, WHITE, 1);
  b.tube([0, backY + 0.01, 0.06], [0, backY + 0.015, 0.31], 0.115, 0.095, 7, WHITE, 2);
  // neck, head (they turn together about the withers)
  const pivot = [0.56, -0.25];
  b.set({ move: MOVE.HEAD, a: pivot[0], b: pivot[1] });
  b.tube([0, 0.54, -0.24], [0, 0.71, -0.4], 0.085, 0.065, 6, WHITE, 0);
  b.set({ tint: 0 });
  b.tube([0, 0.6, -0.295], [0, 0.63, -0.325], 0.082, 0.078, 6, C.red, 0);
  dogHead(b, [0, 0.745, -0.45]);
  b.set({ move: 0 });
  // legs: tag = place in the gait (0 and 2 move together, 1 and 3 half a cycle later)
  const legs = [
    [-0.08, -0.21, 0],
    [0.08, -0.21, 1],
    [-0.08, 0.27, 1],
    [0.08, 0.27, 0],
  ];
  for (const [x, z, g] of legs) {
    b.set({ tint: 1, move: MOVE.LEG, a: 0.44, b: z, tag: g });
    b.tube([x, 0.47, z], [x, 0.22, z + (z > 0 ? 0.03 : 0)], 0.05, 0.034, 5, WHITE, 0);
    b.set({ tint: 2 });
    b.tube([x, 0.22, z + (z > 0 ? 0.03 : 0)], [x, 0.03, z], 0.034, 0.028, 5, WHITE, 0);
    b.box([x, 0.02, z - 0.02], [0.06, 0.04, 0.09], WHITE);
  }
  b.set({ tag: 0, tint: 1, move: MOVE.TAIL, a: 0, b: 0.3 });
  b.pipe(
    [
      [0, 0.52, 0.3],
      [0, 0.62, 0.42],
      [0, 0.74, 0.47],
    ],
    [0.035, 0.026, 0.01],
    4,
    WHITE,
  );
  b.set({ move: 0, tint: 0 });
  return b.done();
}

function buildDogSit() {
  const b = new GearBuilder();
  b.set({ tint: 1 });
  // the trunk rises from the haunches to the chest
  b.tube([0, 0.15, 0.2], [0, 0.34, 0.03], 0.13, 0.125, 7, WHITE, 1);
  b.tube([0, 0.34, 0.03], [0, 0.52, -0.1], 0.125, 0.11, 7, WHITE, 2);
  for (const s of [-1, 1]) {
    b.set({ tint: 1 });
    b.box([s * 0.12, 0.1, 0.1], [0.09, 0.2, 0.26], WHITE, 0, 0.2);
    b.tube([s * 0.07, 0.46, -0.13], [s * 0.07, 0.2, -0.17], 0.045, 0.032, 5, WHITE, 0);
    b.set({ tint: 2 });
    b.tube([s * 0.07, 0.2, -0.17], [s * 0.07, 0.03, -0.17], 0.032, 0.028, 5, WHITE, 0);
    b.box([s * 0.07, 0.02, -0.19], [0.06, 0.04, 0.09], WHITE);
    b.box([s * 0.12, 0.02, -0.05], [0.06, 0.04, 0.1], WHITE);
  }
  b.set({ tint: 1, move: MOVE.HEAD, a: 0.54, b: -0.12 });
  b.tube([0, 0.5, -0.1], [0, 0.72, -0.19], 0.085, 0.065, 6, WHITE, 0);
  b.set({ tint: 0 });
  b.tube([0, 0.6, -0.14], [0, 0.635, -0.155], 0.082, 0.078, 6, C.red, 0);
  dogHead(b, [0, 0.78, -0.23]);
  b.set({ tint: 1, move: MOVE.TAIL, a: 0, b: 0.28 });
  b.pipe(
    [
      [0, 0.06, 0.28],
      [0, 0.05, 0.42],
      [0, 0.07, 0.54],
    ],
    [0.035, 0.026, 0.01],
    4,
    WHITE,
  );
  b.set({ move: 0, tint: 0 });
  return b.done();
}

/** A lead: a sagging strap one metre long from the origin along -z (the instance stretches it). */
function buildLead() {
  const b = new GearBuilder();
  const seg = 6;
  const w = 0.008;
  b.set({ tint: 1 });
  for (let k = 0; k < seg; k++) {
    const u0 = k / seg;
    const u1 = (k + 1) / seg;
    const y0 = -0.09 * 4 * u0 * (1 - u0);
    const y1 = -0.09 * 4 * u1 * (1 - u1);
    b.face(
      [
        [-w, y0, -u0],
        [w, y0, -u0],
        [w, y1, -u1],
        [-w, y1, -u1],
      ],
      WHITE,
      [0, 1, 0],
      true,
    );
    b.face(
      [
        [0, y0 - w, -u0],
        [0, y0 + w, -u0],
        [0, y1 + w, -u1],
        [0, y1 - w, -u1],
      ],
      WHITE,
      [1, 0, 0],
      true,
    );
  }
  return b.done();
}

function buildTable() {
  const b = new GearBuilder();
  const top = 0.74;
  b.tube([0, 0.03, 0], [0, top - 0.03, 0], 0.03, 0.03, 6, C.dark, 0);
  b.set({ tag: VARIANT.TABLE_SQUARE });
  b.box([0, 0.015, 0], [0.42, 0.03, 0.42], C.dark);
  b.set({ tint: 1 });
  b.box([0, top - 0.015, 0], [0.7, 0.03, 0.7], WHITE);
  b.set({ tag: VARIANT.TABLE_ROUND, tint: 0 });
  b.tube([0, 0, 0], [0, 0.03, 0], 0.23, 0.2, 8, C.dark, 2);
  b.set({ tint: 1 });
  b.tube([0, top - 0.03, 0], [0, top, 0], 0.35, 0.35, 12, WHITE, 3);
  // what stands on it: two cups on saucers, a menu card, an ashtray
  b.set({ tag: 0, tint: 0 });
  const cup = rgb('#EFEDE6');
  for (const [x, z] of [
    [0.16, -0.14],
    [-0.14, 0.13],
  ]) {
    b.tube([x, top, z], [x, top + 0.008, z], 0.065, 0.07, 8, cup, 2);
    b.tube([x, top + 0.008, z], [x, top + 0.07, z], 0.03, 0.04, 6, cup, 2);
    b.disc([x, top + 0.066, z], [0, 1, 0], 0.033, 6, rgb('#3B2416'));
  }
  b.box([-0.12, top + 0.08, -0.12], [0.1, 0.16, 0.006], rgb('#2A2B2E'), 0.5, 0.12);
  b.box([-0.12, top + 0.085, -0.123], [0.08, 0.12, 0.004], rgb('#E6DFCB'), 0.5, 0.12);
  return b.done();
}

function buildChair() {
  const b = new GearBuilder();
  const seat = 0.45;
  const zc = -0.05;
  b.set({ tint: 1 });
  b.box([0, seat - 0.02, zc], [0.42, 0.04, 0.42], WHITE);
  b.box([0, 0.73, zc + 0.215], [0.4, 0.2, 0.025], WHITE, 0, -0.12);
  b.set({ tint: 0 });
  const leg = rgb('#2B2C2F');
  for (const sx of [-1, 1]) {
    b.box([sx * 0.19, (seat - 0.04) / 2, zc - 0.19], [0.025, seat - 0.04, 0.025], leg);
    b.box([sx * 0.19, 0.425, zc + 0.2], [0.025, 0.85, 0.025], leg, 0, -0.07);
  }
  // a blanket over the back (cool evenings, life.md 6.5: blankets under 15 °C)
  b.set({ tag: VARIANT.CHAIR_BLANKET, tint: 2 });
  b.box([0, 0.72, zc + 0.225], [0.44, 0.34, 0.06], WHITE, 0, -0.12);
  b.box([0.1, 0.5, zc + 0.26], [0.2, 0.14, 0.02], scl(WHITE, 0.85), 0, -0.1);
  b.set({ tag: 0, tint: 0 });
  return b.done();
}

function buildParasol() {
  const b = new GearBuilder();
  b.box([0, 0.04, 0], [0.5, 0.08, 0.5], rgb('#3A3A3C'));
  b.tube([0, 0.08, 0], [0, 2.75, 0], 0.025, 0.022, 6, rgb('#7A6A52'), 2);
  // open: a square canopy of 3 x 3 m, its edge 2.4 m up (street.md 10.13), a valance, four ribs
  b.set({ tag: VARIANT.PARASOL_OPEN, tint: 1 });
  const e = 1.5;
  const y0 = 2.4;
  const y1 = 2.82;
  const apex = [0, y1, 0];
  const cs = [
    [-e, y0, -e],
    [e, y0, -e],
    [e, y0, e],
    [-e, y0, e],
  ];
  for (let k = 0; k < 4; k++) {
    const a = cs[k];
    const c = cs[(k + 1) % 4];
    const out = [(a[0] + c[0]) / 2, 0.6, (a[2] + c[2]) / 2];
    b.face([a, c, apex], k % 2 ? scl(WHITE, 0.93) : WHITE, out, true);
    b.face([a, c, [c[0], y0 - 0.16, c[2]], [a[0], y0 - 0.16, a[2]]], scl(WHITE, 0.86), out, true);
  }
  b.set({ tint: 0 });
  for (const c of cs) b.tube([0, 2.2, 0], [c[0] * 0.55, y0 + 0.17, c[2] * 0.55], 0.012, 0.01, 3, rgb('#7A6A52'), 0);
  // closed: the cloth furled round the pole
  b.set({ tag: VARIANT.PARASOL_CLOSED, tint: 1 });
  b.tube([0, 1.25, 0], [0, 2.7, 0], 0.11, 0.045, 6, scl(WHITE, 0.9), 3);
  b.set({ tag: 0, tint: 0 });
  return b.done();
}

/** Nesting dolls, mugs and boxes on a stall: `n` small bright things in a row along x at height `y`, depth `z`. */
function trinkets(b, n, x0, x1, y, z, seed) {
  const cols = ['#C22A2A', '#E8C21E', '#2E6C54', '#1F4E9C', '#D9541E', '#F0EEE8', '#7A1E2B', '#2E9C74'].map(rgb);
  for (let k = 0; k < n; k++) {
    const x = x0 + ((x1 - x0) * (k + 0.5)) / n;
    const r = (k * 7 + seed * 3) % 5;
    const h = 0.07 + 0.035 * r;
    const col = cols[(k * 3 + seed) % cols.length];
    if ((k + seed) % 3 === 0) b.tube([x, y, z], [x, y + h, z], 0.06, 0.06, 4, col, 2);
    else {
      // a nesting doll: a rounded body, a paler face
      b.tube([x, y, z], [x, y + h, z], 0.36 * h, 0.2 * h, 5, col, 2);
      b.panel([x, y + h * 0.72, z - 0.3 * h], 0.22 * h, 0.2 * h, 0, rgb('#EBC9A6'));
    }
  }
}

function buildStall() {
  const b = new GearBuilder();
  const topY = 0.78;
  const W = 1.8;
  const D = 0.75;
  // the table under its cloth, a stepped shelf at the back (the seller stands behind, at +z; buyers at -z)
  const table = () => {
    b.set({ tint: 2 });
    b.box([0, (topY + 0.04) / 2, 0], [W, topY - 0.04, D], WHITE);
    b.box([0, topY + 0.11, 0.2], [W - 0.1, 0.22, 0.3], scl(WHITE, 0.85));
    b.set({ tint: 0 });
    trinkets(b, 9, -W / 2 + 0.05, W / 2 - 0.05, topY, -0.22, 1);
    trinkets(b, 8, -W / 2 + 0.08, W / 2 - 0.08, topY, -0.03, 4);
    trinkets(b, 7, -W / 2 + 0.1, W / 2 - 0.1, topY + 0.22, 0.2, 2);
    // a board of fridge magnets leaning at one end
    b.box([W / 2 - 0.22, topY + 0.2, -0.3], [0.36, 0.4, 0.015], rgb('#2B2C30'), 0, 0.3);
    const mg = ['#E8C21E', '#69A9DA', '#C22A2A', '#F0EEE8', '#2E9C74', '#E58AAE'].map(rgb);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) b.panel([W / 2 - 0.33 + c * 0.11, topY + 0.09 + r * 0.115, -0.348 + r * 0.035], 0.07, 0.075, 0.3, mg[(r * 3 + c) % 6]);
  };
  b.set({ tag: VARIANT.STALL_TABLE });
  table();
  // a round sun umbrella in broad stripes on a pole behind the table
  b.tube([0.2, 0, 0.5], [0.2, 2.45, 0.5], 0.022, 0.02, 5, C.steel, 0);
  const R = 1.35;
  const ap = [0.2, 2.5, 0.3];
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2;
    const a1 = ((k + 1) / 8) * Math.PI * 2;
    const p0 = [ap[0] + R * Math.cos(a0), 2.08, ap[2] + R * Math.sin(a0)];
    const p1 = [ap[0] + R * Math.cos(a1), 2.08, ap[2] + R * Math.sin(a1)];
    b.set({ tint: k % 2 ? 0 : 1 });
    b.face([p0, p1, ap], k % 2 ? rgb('#EDEAE0') : WHITE, [Math.cos((a0 + a1) / 2), 1, Math.sin((a0 + a1) / 2)], true);
  }
  // a tent: four posts, a pitched roof with a valance, a back wall hung with shawls and fur hats on the shelf
  b.set({ tag: VARIANT.STALL_TENT, tint: 0 });
  table();
  const hw = 1.05;
  const z0 = -0.5;
  const z1 = 1.3;
  for (const [x, z] of [
    [-hw, z0],
    [hw, z0],
    [-hw, z1],
    [hw, z1],
  ])
    b.tube([x, 0, z], [x, 2.15, z], 0.02, 0.02, 4, C.steel, 0);
  b.set({ tint: 1 });
  const rf = [
    [-hw - 0.1, 2.15, z0 - 0.1],
    [hw + 0.1, 2.15, z0 - 0.1],
    [hw + 0.1, 2.15, z1 + 0.1],
    [-hw - 0.1, 2.15, z1 + 0.1],
  ];
  const top = [0, 2.75, (z0 + z1) / 2];
  for (let k = 0; k < 4; k++) {
    const a = rf[k];
    const c = rf[(k + 1) % 4];
    const out = [(a[0] + c[0]) / 2, 1, (a[2] + c[2]) / 2 - top[2]];
    b.face([a, c, top], k % 2 ? scl(WHITE, 0.92) : WHITE, out, true);
    b.face([a, c, [c[0], 1.95, c[2]], [a[0], 1.95, a[2]]], scl(WHITE, 0.84), out, true);
  }
  b.set({ tint: 2 });
  b.face(
    [
      [-hw, 0.1, z1],
      [hw, 0.1, z1],
      [hw, 2.15, z1],
      [-hw, 2.15, z1],
    ],
    scl(WHITE, 0.7),
    [0, 0, -1],
    true,
  );
  b.set({ tint: 0 });
  const shawl = ['#B3262B', '#1F2A44', '#2E6C54', '#E8C21E', '#7A1E2B', '#F0EEE8'].map(rgb);
  for (let k = 0; k < 6; k++) {
    const x = -hw + 0.2 + k * 0.34;
    b.panel([x, 1.55 - (k % 2) * 0.12, z1 - 0.03], 0.28, 0.62, 0, shawl[k]);
    b.panel([x, 1.55 - (k % 2) * 0.12, z1 - 0.04], 0.12, 0.2, 0, shawl[(k + 3) % 6]);
  }
  const fur = ['#4A3325', '#1C1D20', '#D8D3C8', '#6E6A64'].map(rgb);
  for (let k = 0; k < 4; k++) b.box([-0.6 + k * 0.4, topY + 0.52, 0.2], [0.2, 0.14, 0.22], fur[k]);
  // a ticket booth of the boat trips (life.md 6.5): 1.2 x 1.2 x 2.3, the window to -z; the body takes tint2, the
  // fascia and the stripe the instance's tint
  b.set({ tag: VARIANT.STALL_BOOTH, tint: 2 });
  const bw = 0.6;
  b.box([0, 1.06, 0], [1.2, 2.0, 1.2], WHITE);
  b.set({ tint: 0 });
  b.box([0, 0.03, 0], [1.26, 0.06, 1.26], rgb('#3A3B3E'));
  // the roof: a slab with an overhang to the front
  b.box([0, 2.12, -0.08], [1.36, 0.1, 1.44], rgb('#2B2C30'));
  // the fascia over the window and a stripe round the waist
  b.set({ tint: 1 });
  b.box([0, 1.93, -bw - 0.02], [1.22, 0.26, 0.05], WHITE);
  b.box([0, 0.86, 0], [1.215, 0.09, 1.215], scl(WHITE, 0.9));
  b.set({ tint: 0 });
  // lettering on the fascia: pale bars
  for (let k = 0; k < 5; k++) b.panel([-0.42 + k * 0.21, 1.93, -bw - 0.05], k === 2 ? 0.1 : 0.16, 0.1, 0, rgb('#F4F1E6'));
  // the window: dark glass in a pale frame, a sill for the change
  b.panel([0, 1.42, -bw - 0.004], 0.8, 0.66, 0, rgb('#E9E6DC'));
  b.panel([0, 1.42, -bw - 0.008], 0.7, 0.56, 0, rgb('#1B2430'));
  b.panel([0.14, 1.5, -bw - 0.011], 0.3, 0.3, 0, rgb('#2D3B4C'));
  b.box([0, 1.06, -bw - 0.07], [0.86, 0.035, 0.16], rgb('#C9CBCD'));
  // under the window the map of the route: water blue with the loop of the rivers and canals, the prices beside
  b.panel([-0.2, 0.52, -bw - 0.004], 0.7, 0.5, 0, rgb('#F4F1E6'));
  b.panel([-0.2, 0.52, -bw - 0.008], 0.62, 0.42, 0, rgb('#BFD8E6'));
  b.panel([-0.2, 0.6, -bw - 0.012], 0.5, 0.05, 0, rgb('#2F6FB3'));
  b.panel([-0.38, 0.5, -bw - 0.012], 0.05, 0.22, 0, rgb('#2F6FB3'));
  b.panel([-0.06, 0.47, -bw - 0.012], 0.05, 0.28, 0, rgb('#2F6FB3'));
  b.panel([-0.22, 0.38, -bw - 0.012], 0.36, 0.05, 0, rgb('#2F6FB3'));
  b.panel([-0.3, 0.6, -bw - 0.016], 0.05, 0.05, 0, rgb('#C22A2A'));
  b.panel([0.36, 0.62, -bw - 0.004], 0.3, 0.22, 0, rgb('#E8C21E'));
  b.panel([0.36, 0.62, -bw - 0.008], 0.2, 0.05, 0, rgb('#1E1F22'));
  b.panel([0.36, 0.4, -bw - 0.004], 0.3, 0.18, 0, rgb('#F4F1E6'));
  b.panel([0.36, 0.43, -bw - 0.008], 0.22, 0.03, 0, rgb('#C22A2A'));
  b.panel([0.36, 0.37, -bw - 0.008], 0.22, 0.03, 0, rgb('#3A3B3E'));
  // posters of the boats on the sides, the door at the back
  for (const sx of [-1, 1]) {
    b.at([sx * (bw + 0.004), 1.35, 0], (sx * Math.PI) / 2, 0, 0, () => {
      b.panel([0, 0, 0], 0.8, 0.9, 0, rgb('#F4F1E6'), true);
      b.panel([0, 0.12, sx > 0 ? -0.004 : 0.004], 0.7, 0.5, 0, rgb('#7FB2D6'), true);
      b.panel([0, -0.02, sx > 0 ? -0.008 : 0.008], 0.5, 0.12, 0, rgb('#F2F2F0'), true);
      b.panel([0, -0.3, sx > 0 ? -0.004 : 0.004], 0.6, 0.08, 0, rgb('#C22A2A'), true);
    });
  }
  b.panel([0.1, 1.0, bw + 0.004], 0.7, 1.86, 0, rgb('#D4D1C6'), true);
  b.box([-0.18, 1.0, bw + 0.02], [0.03, 0.12, 0.03], C.steel);
  b.set({ tag: 0, tint: 0 });
  return b.done();
}

/** A framed picture on a board: a mount of paper and a painted patch (`kind` 0 a portrait, 1 a view). */
function picture(b, c, w, h, tilt, kind, seed) {
  b.panel(c, w, h, tilt, C.paper);
  const fr = (k) => {
    const s = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  b.at(c, 0, tilt, 0, () => {
    if (kind === 0) {
      // head and shoulders in sanguine, sepia or charcoal
      const ink = [rgb('#8A4A32'), rgb('#4A3A30'), rgb('#3A3A3C'), rgb('#6E4B3A')][Math.floor(fr(1) * 4)];
      b.disc([0, h * 0.12, -0.006], [0, 0, -1], w * 0.2, 7, ink);
      b.face(
        [
          [-w * 0.3, -h * 0.42, -0.006],
          [w * 0.3, -h * 0.42, -0.006],
          [w * 0.16, -h * 0.12, -0.006],
          [-w * 0.16, -h * 0.12, -0.006],
        ],
        scl(ink, 1.25),
        [0, 0, -1],
      );
      b.panel([0, h * 0.2, -0.007], w * 0.5, h * 0.1, 0, scl(ink, 0.6));
    } else {
      // a view: sky, a band of buildings or a spire, water
      const sky = [rgb('#9DB9D6'), rgb('#E3B98A'), rgb('#C7CBD2'), rgb('#6F8FB8')][Math.floor(fr(2) * 4)];
      b.panel([0, h * 0.18, -0.006], w * 0.86, h * 0.46, 0, sky);
      b.panel([0, -h * 0.22, -0.006], w * 0.86, h * 0.34, 0, scl(sky, 0.55));
      b.panel([0, -h * 0.02, -0.007], w * 0.86, h * 0.12, 0, [rgb('#D9B25A'), rgb('#B9A486'), rgb('#7A1E2B')][Math.floor(fr(3) * 3)]);
      if (fr(4) < 0.6) b.panel([w * (fr(5) - 0.5) * 0.5, h * 0.14, -0.008], w * 0.035, h * 0.3, 0, rgb('#D9B25A'));
    }
  });
}

function buildEasel() {
  const b = new GearBuilder();
  const leg = C.woodPale;
  // 1: the easel an artist works at: three legs, a ledge, a board with the sheet (the artist sits at -z... the
  // board faces -z, towards the artist)
  b.set({ tag: VARIANT.EASEL_WORK });
  b.tube([-0.3, 0, 0.02], [-0.03, 1.75, 0.32], 0.016, 0.014, 4, leg);
  b.tube([0.3, 0, 0.02], [0.03, 1.75, 0.32], 0.016, 0.014, 4, leg);
  b.tube([0, 0, 0.85], [0, 1.72, 0.33], 0.016, 0.014, 4, leg);
  const tilt = Math.atan2(0.3, 1.75);
  b.box([0, 0.86, 0.14], [0.56, 0.03, 0.07], leg, 0, tilt);
  b.box([0, 1.2, 0.185], [0.52, 0.66, 0.016], rgb('#B9A486'), 0, tilt);
  picture(b, [0, 1.21, 0.172], 0.44, 0.58, tilt, 0, 3);
  // 2: a stand of finished portraits: a dark cloth on a tall frame, six sheets
  // 3: a stand of views of the city in colour
  for (const v of [VARIANT.EASEL_PORTRAITS, VARIANT.EASEL_VIEWS]) {
    b.set({ tag: v, tint: 0 });
    const t2 = 0.2;
    b.tube([-0.52, 0, 0], [-0.52, 1.78, 0.36], 0.015, 0.015, 4, C.woodDark);
    b.tube([0.52, 0, 0], [0.52, 1.78, 0.36], 0.015, 0.015, 4, C.woodDark);
    b.tube([-0.5, 0, 0.95], [-0.5, 1.7, 0.36], 0.013, 0.013, 4, C.woodDark);
    b.tube([0.5, 0, 0.95], [0.5, 1.7, 0.36], 0.013, 0.013, 4, C.woodDark);
    b.set({ tint: 2 });
    b.box([0, 1.03, 0.205], [1.1, 1.52, 0.012], WHITE, 0, t2);
    b.set({ tint: 0 });
    const rows = v === VARIANT.EASEL_PORTRAITS ? 3 : 4;
    const cols = v === VARIANT.EASEL_PORTRAITS ? 2 : 3;
    const pw = v === VARIANT.EASEL_PORTRAITS ? 0.42 : 0.3;
    const ph = v === VARIANT.EASEL_PORTRAITS ? 0.42 : 0.3;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = (c - (cols - 1) / 2) * (1.02 / cols);
        const y = 0.4 + (r + 0.5) * (1.34 / rows);
        const land = v === VARIANT.EASEL_VIEWS && (r + c) % 2 === 0;
        picture(b, [x, y, 0.205 + (y - 1.03) * Math.tan(t2) - 0.012], land ? pw : pw * 0.9, land ? ph * 0.75 : ph * (v === VARIANT.EASEL_PORTRAITS ? 1.05 : 1), t2, v === VARIANT.EASEL_PORTRAITS ? 0 : 1, r * 5 + c + v * 11);
      }
  }
  b.set({ tag: 0, tint: 0 });
  return b.done();
}

function buildSmall() {
  const b = new GearBuilder();
  // 1: a folding stool: crossed legs, a canvas seat 0.42 up
  b.set({ tag: VARIANT.SMALL_STOOL, tint: 0 });
  for (const sx of [-1, 1]) {
    b.tube([sx * 0.15, 0, -0.16], [sx * 0.15, 0.41, 0.16], 0.011, 0.011, 4, C.steel);
    b.tube([sx * 0.15, 0, 0.16], [sx * 0.15, 0.41, -0.16], 0.011, 0.011, 4, C.steel);
  }
  b.set({ tint: 1 });
  b.box([0, 0.415, 0], [0.34, 0.02, 0.34], WHITE);
  // 2: a plastic bucket
  b.set({ tag: VARIANT.SMALL_BUCKET });
  b.tube([0, 0, 0], [0, 0.27, 0], 0.11, 0.14, 8, WHITE, 1);
  b.set({ tint: 0 });
  b.disc([0, 0.2, 0], [0, 1, 0], 0.128, 8, rgb('#4A5A63'));
  b.set({ tint: 1 });
  b.tube([0, 0.27, 0], [0, 0.285, 0], 0.148, 0.148, 8, scl(WHITE, 0.85), 0);
  // 3: a tackle box with a thermos beside it
  b.set({ tag: VARIANT.SMALL_BOX });
  b.box([0, 0.11, 0], [0.38, 0.22, 0.2], WHITE);
  b.set({ tint: 0 });
  b.box([0, 0.225, 0], [0.4, 0.02, 0.22], rgb('#2B2C30'));
  b.box([0, 0.26, 0], [0.12, 0.03, 0.02], rgb('#2B2C30'));
  b.tube([0.3, 0, 0.05], [0.3, 0.26, 0.05], 0.04, 0.04, 6, rgb('#5E6166'));
  b.tube([0.3, 0.26, 0.05], [0.3, 0.3, 0.05], 0.03, 0.03, 6, C.chrome);
  // 4: a bouquet held upright in the hand: a paper cone, a head of flowers, a few leaves
  b.set({ tag: VARIANT.SMALL_BOUQUET, tint: 2 });
  b.tube([0, -0.1, 0], [0, 0.2, 0], 0.02, 0.1, 6, WHITE, 0);
  b.set({ tint: 0 });
  b.tube([0, 0.19, 0], [0, 0.2, 0], 0.1, 0.11, 6, rgb('#3F6B3A'), 2);
  b.set({ tint: 1 });
  const fl = [
    [0, 0.25, 0, 0.07],
    [0.07, 0.23, 0.02, 0.055],
    [-0.06, 0.235, 0.04, 0.055],
    [0.01, 0.24, -0.07, 0.055],
    [-0.04, 0.23, -0.05, 0.045],
    [0.05, 0.225, -0.05, 0.045],
  ];
  fl.forEach(([x, y, z, r], k) => {
    b.tube([x, y - r * 0.6, z], [x, y, z], r * 0.5, r, 5, k % 3 === 2 ? scl(WHITE, 0.8) : WHITE, 0);
    b.tube([x, y, z], [x, y + r * 0.55, z], r, r * 0.35, 5, WHITE, 2);
  });
  // 5: an A-board with the map of a boat trip and its prices: two leaves 0.6 x 1.0 leaning together
  b.set({ tag: VARIANT.SMALL_ABOARD, tint: 0 });
  for (const s of [-1, 1]) {
    b.at([0, 0.5, s * 0.17], s > 0 ? Math.PI : 0, 0.33, 0, () => {
      b.box([0, 0, 0.012], [0.62, 1.06, 0.024], rgb('#2B2C30'));
      b.panel([0, 0, -0.002], 0.56, 1.0, 0, rgb('#F4F1E6'));
      b.set({ tint: 1 });
      b.panel([0, 0.4, -0.006], 0.56, 0.2, 0, WHITE);
      b.set({ tint: 0 });
      b.panel([0, 0.4, -0.01], 0.4, 0.06, 0, rgb('#F4F1E6'));
      // the loop of the route on blue water, a red "you are here"
      b.panel([0, 0.06, -0.006], 0.48, 0.4, 0, rgb('#BFD8E6'));
      b.panel([0, 0.16, -0.01], 0.38, 0.045, 0, rgb('#2F6FB3'));
      b.panel([-0.17, 0.05, -0.01], 0.045, 0.24, 0, rgb('#2F6FB3'));
      b.panel([0.15, 0.03, -0.01], 0.045, 0.28, 0, rgb('#2F6FB3'));
      b.panel([-0.02, -0.08, -0.01], 0.34, 0.045, 0, rgb('#2F6FB3'));
      b.panel([-0.1, 0.16, -0.014], 0.05, 0.05, 0, rgb('#C22A2A'));
      // prices: a yellow tag and two lines
      b.panel([-0.1, -0.3, -0.006], 0.3, 0.14, 0, rgb('#E8C21E'));
      b.panel([-0.1, -0.3, -0.01], 0.2, 0.04, 0, rgb('#1E1F22'));
      b.panel([0.16, -0.27, -0.006], 0.16, 0.03, 0, rgb('#3A3B3E'));
      b.panel([0.16, -0.33, -0.006], 0.16, 0.03, 0, rgb('#3A3B3E'));
    });
  }
  // 6: a hand megaphone held at the origin by its grip, the horn along -z; the horn takes the instance's tint
  b.set({ tag: VARIANT.SMALL_MEGAPHONE, tint: 1 });
  b.tube([0, 0.07, 0.03], [0, 0.07, -0.26], 0.028, 0.105, 8, WHITE, 0);
  b.set({ tint: 0 });
  b.tube([0, 0.07, -0.26], [0, 0.07, -0.275], 0.105, 0.11, 8, C.red, 0);
  b.disc([0, 0.07, -0.2], [0, 0, -1], 0.082, 8, rgb('#2B2C30'));
  b.tube([0, 0.07, 0.03], [0, 0.07, 0.1], 0.04, 0.04, 6, rgb('#D8D8D4'));
  b.tube([0, 0.07, 0.1], [0, 0.07, 0.125], 0.03, 0.022, 6, rgb('#2B2C30'));
  b.box([0, -0.01, 0.04], [0.03, 0.13, 0.035], rgb('#2B2C30'), 0, 0.25);
  // 7: the head of a plush costume, its centre at the origin (the wearer's head inside), the face to -z: a bear.
  // The plush takes the instance's tint, the muzzle and the inner ears tint2.
  const dark = rgb('#1B1B1E');
  b.set({ tag: VARIANT.SMALL_PLUSH_BEAR, tint: 1 });
  b.tube([0, -0.21, 0], [0, -0.1, 0], 0.15, 0.22, 8, scl(WHITE, 0.92), 1);
  b.tube([0, -0.1, 0], [0, 0.08, 0], 0.22, 0.22, 8, WHITE, 0);
  b.tube([0, 0.08, 0], [0, 0.2, 0], 0.22, 0.13, 8, WHITE, 2);
  for (const sx of [-1, 1]) {
    b.set({ tint: 1 });
    b.tube([sx * 0.16, 0.2, 0.03], [sx * 0.16, 0.2, -0.03], 0.075, 0.075, 7, scl(WHITE, 0.95));
    b.set({ tint: 2 });
    b.disc([sx * 0.16, 0.2, -0.032], [0, 0, -1], 0.045, 7, WHITE);
    b.set({ tint: 0 });
    b.disc([sx * 0.085, 0.05, -0.205], [sx * 0.35, 0.1, -1], 0.028, 6, dark);
  }
  b.set({ tint: 2 });
  b.tube([0, -0.06, -0.17], [0, -0.065, -0.29], 0.11, 0.075, 7, WHITE, 2);
  b.set({ tint: 0 });
  b.box([0, -0.035, -0.292], [0.06, 0.04, 0.02], dark);
  // 8: ... a horse or a zebra: a long muzzle, pointed ears, a mane down the back of the head (tint2)
  b.set({ tag: VARIANT.SMALL_PLUSH_HORSE, tint: 1 });
  b.tube([0, -0.21, 0.02], [0, -0.1, 0.02], 0.14, 0.19, 8, scl(WHITE, 0.92), 1);
  b.tube([0, -0.1, 0.02], [0, 0.1, 0.02], 0.19, 0.19, 8, WHITE, 0);
  b.tube([0, 0.1, 0.02], [0, 0.22, 0.02], 0.19, 0.11, 8, WHITE, 2);
  b.tube([0, 0.02, -0.1], [0, -0.1, -0.33], 0.15, 0.1, 7, WHITE, 0);
  b.set({ tint: 2 });
  b.tube([0, -0.1, -0.33], [0, -0.125, -0.39], 0.1, 0.085, 7, WHITE, 2);
  b.box([0, 0.08, 0.2], [0.055, 0.36, 0.09], WHITE, 0, 0.12);
  b.box([0, 0.25, 0.02], [0.05, 0.06, 0.26], WHITE);
  for (const sx of [-1, 1]) {
    b.set({ tint: 1 });
    b.tube([sx * 0.1, 0.19, 0.05], [sx * 0.13, 0.36, 0.05], 0.045, 0.006, 5, WHITE, 1);
    b.set({ tint: 0 });
    b.disc([sx * 0.155, 0.05, -0.1], [sx, 0.1, -0.45], 0.03, 6, dark);
    b.disc([sx * 0.04, -0.125, -0.392], [0, 0, -1], 0.014, 4, dark);
  }
  // 9: a white dove perched at the origin, looking along -z
  b.set({ tag: VARIANT.SMALL_DOVE, tint: 0 });
  const dove = rgb('#F3F2EC');
  const pink = rgb('#C98A86');
  b.tube([0, 0.075, 0.1], [0, 0.085, 0.0], 0.028, 0.052, 6, scl(dove, 0.96), 1);
  b.tube([0, 0.085, 0.0], [0, 0.1, -0.08], 0.052, 0.045, 6, dove, 0);
  b.tube([0, 0.1, -0.08], [0, 0.115, -0.115], 0.045, 0.02, 6, dove, 2);
  b.tube([0, 0.125, -0.085], [0, 0.165, -0.105], 0.027, 0.03, 6, dove, 0);
  b.tube([0, 0.165, -0.105], [0, 0.19, -0.11], 0.03, 0.012, 6, dove, 2);
  b.tube([0, 0.166, -0.13], [0, 0.16, -0.158], 0.008, 0.002, 3, pink, 0);
  b.box([0, 0.07, 0.17], [0.075, 0.012, 0.12], scl(dove, 0.95), 0, 0.18);
  for (const sx of [-1, 1]) {
    b.box([sx * 0.05, 0.095, 0.045], [0.014, 0.055, 0.17], scl(dove, 0.92), 0, 0.1);
    b.tube([sx * 0.018, 0, -0.01], [sx * 0.018, 0.05, 0.0], 0.004, 0.004, 3, pink, 0);
    b.disc([sx * 0.027, 0.172, -0.108], [sx, 0, -0.2], 0.005, 4, dark);
  }
  b.set({ tag: 0, tint: 0 });
  return b.done();
}

/** A fishing rod held at the origin, pointing along -z (the instance pitches it up), with its line and float. */
function buildRod() {
  const b = new GearBuilder();
  const len = 4.2;
  b.tube([0, 0, 0.3], [0, 0, -0.25], 0.014, 0.012, 4, rgb('#2A2B2E'));
  b.tube([0, 0, -0.25], [0, 0, -len], 0.011, 0.003, 4, rgb('#3B3F47'), 0);
  b.box([0, -0.04, -0.12], [0.03, 0.06, 0.06], C.steel);
  // the line: from the tip straight down by the instance's drop
  b.set({ move: MOVE.LINE, a: 0, b: 0 });
  const w = 0.004;
  const line = rgb('#C9CED4');
  const L = (x, k) => {
    b.ma = k;
    return b.vert([x, 0, -len], [0, 0, -1], line);
  };
  const i0 = L(-w, 0);
  L(w, 0);
  L(w, 1);
  L(-w, 1);
  b.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
  // the float at the end of it, red over white
  b.ma = 1;
  b.tube([0, -0.02, -len], [0, 0.05, -len], 0.018, 0.022, 5, rgb('#EFEDE6'), 1);
  b.tube([0, 0.05, -len], [0, 0.12, -len], 0.022, 0.006, 5, rgb('#D92B1E'), 2);
  b.set({ move: 0 });
  return b.done();
}

/** An open case on the ground: a tray lined with velvet, the lid standing behind, coins and notes inside. */
function openCase(b, L, W) {
  b.set({ tint: 0 });
  b.box([0, 0.045, 0], [L, 0.09, W], C.black);
  b.box([0, W / 2 + 0.06, W / 2 + 0.07], [L, W, 0.04], C.black, 0, -0.3);
  b.set({ tint: 1 });
  b.box([0, 0.092, 0], [L - 0.05, 0.004, W - 0.05], WHITE);
  b.box([0, W / 2 + 0.06, W / 2 + 0.047], [L - 0.05, W - 0.05, 0.004], scl(WHITE, 0.8), 0, -0.3);
  b.set({ tint: 0 });
  const money = [
    [-0.2, 0.02, 0.05, '#B8BCC2'],
    [-0.05, -0.06, 0.04, '#D0B24A'],
    [0.12, 0.05, 0.045, '#B8BCC2'],
    [0.22, -0.03, 0.04, '#D0B24A'],
    [0.02, 0.08, 0.04, '#B8BCC2'],
  ];
  for (const [x, z, r, c] of money) b.disc([x * (L / 1.05), 0.096, z * (W / 0.38)], [0, 1, 0], r * 0.45, 6, rgb(c));
  b.box([-0.3 * (L / 1.05), 0.096, -0.05], [0.15, 0.002, 0.065], rgb('#7FA7A0'), 0.5);
  b.box([0.3 * (L / 1.05), 0.097, 0.04], [0.15, 0.002, 0.065], rgb('#9FB37A'), -0.3);
  b.box([0.08 * (L / 1.05), 0.098, -0.09], [0.15, 0.002, 0.065], rgb('#7FA7A0'), 1.1);
}

function buildMusic() {
  const b = new GearBuilder();
  // 1: an acoustic guitar as a standing player holds it (1.75 m): body before the belly, neck up to the left
  b.set({ tag: VARIANT.MUSIC_GUITAR, tint: 0 });
  b.at([0.09, 1.07, -0.2], 0, 0, -0.32, () => {
    // the body lies in the x-y plane, facing -z: two bouts and a waist
    b.set({ tint: 1 });
    b.tube([0.1, 0, 0.05], [0.1, 0, -0.05], 0.19, 0.19, 10, scl(WHITE, 0.6), 1);
    b.tube([-0.14, 0, 0.05], [-0.14, 0, -0.05], 0.145, 0.145, 10, scl(WHITE, 0.6), 1);
    b.disc([0.1, 0, -0.051], [0, 0, -1], 0.19, 10, WHITE);
    b.disc([-0.14, 0, -0.051], [0, 0, -1], 0.145, 10, WHITE);
    b.set({ tint: 0 });
    b.disc([-0.06, 0, -0.053], [0, 0, -1], 0.05, 8, C.black);
    b.box([0.17, 0, -0.056], [0.03, 0.13, 0.008], C.woodDark);
    b.box([-0.5, 0, -0.045], [0.5, 0.05, 0.022], C.woodDark);
    b.box([-0.82, 0, -0.04], [0.15, 0.07, 0.02], C.woodDark, 0, 0, 0);
    b.box([-0.38, 0, -0.058], [0.72, 0.035, 0.003], C.steel);
  });
  // 2: a violin under the chin, a bow across it (the bow goes with the right hand)
  b.set({ tag: VARIANT.MUSIC_VIOLIN, tint: 0 });
  b.at([-0.12, 1.455, -0.17], -0.85, 0, 0.12, () => {
    // long axis along -x here (towards the scroll), the belly up
    b.set({ tint: 1 });
    b.tube([0.06, -0.02, 0], [0.06, 0.02, 0], 0.1, 0.1, 8, WHITE, 3);
    b.tube([-0.1, -0.02, 0], [-0.1, 0.02, 0], 0.085, 0.085, 8, WHITE, 3);
    b.set({ tint: 0 });
    b.box([-0.3, 0.025, 0], [0.3, 0.02, 0.028], C.black);
    b.box([-0.47, 0.02, 0], [0.07, 0.035, 0.035], C.woodDark);
    b.box([0.14, 0.03, 0.06], [0.09, 0.02, 0.07], C.black);
  });
  b.set({ move: MOVE.BOW, a: 0.083, b: -0.073 });
  b.tube([0.09, 1.4, -0.38], [-0.45, 1.5, 0.095], 0.006, 0.005, 3, C.woodDark);
  b.set({ move: 0 });
  // 3: a saxophone on its sling: mouthpiece, neck, body, bow and bell
  b.set({ tag: VARIANT.MUSIC_SAX });
  b.pipe(
    [
      [0, 1.52, -0.13],
      [0.0, 1.5, -0.2],
      [0.02, 1.42, -0.24],
      [0.05, 1.0, -0.27],
      [0.05, 0.9, -0.33],
      [0.05, 0.96, -0.42],
      [0.05, 1.12, -0.47],
    ],
    [0.008, 0.014, 0.02, 0.04, 0.05, 0.055, 0.085],
    6,
    C.brass,
  );
  b.disc([0.05, 1.118, -0.468], [0, 0.95, -0.3], 0.07, 6, scl(C.brass, 0.35));
  for (let k = 0; k < 5; k++) b.box([0.05 - 0.04, 1.36 - k * 0.075, -0.243 - k * 0.006], [0.02, 0.035, 0.035], scl(C.brass, 1.2));
  // 4: an accordion on the chest: keys to the right, bellows, the bass side moving with the left hand
  b.set({ tag: VARIANT.MUSIC_ACCORDION, tint: 1 });
  b.box([0.17, 1.2, -0.21], [0.1, 0.36, 0.19], WHITE);
  b.set({ tint: 0 });
  b.box([0.225, 1.2, -0.24], [0.012, 0.32, 0.06], rgb('#EFEDE6'));
  for (let k = 0; k < 6; k++) b.box([0.232, 1.08 + k * 0.05, -0.24], [0.006, 0.014, 0.04], C.black);
  const ribs = 6;
  for (let k = 0; k < ribs; k++) {
    const u = k / ribs;
    b.set({ move: MOVE.BELLOWS, a: -u - 0.5 / ribs, b: 0 });
    b.box([0.12 - (u + 0.5 / ribs) * 0.2, 1.2, -0.21], [0.2 / ribs + 0.002, k % 2 ? 0.33 : 0.3, k % 2 ? 0.175 : 0.155], k % 2 ? rgb('#7A1E2B') : rgb('#2A1416'));
  }
  b.set({ move: MOVE.BELLOWS, a: -1, b: 0, tint: 1 });
  b.box([-0.13, 1.2, -0.21], [0.09, 0.34, 0.19], WHITE);
  b.set({ move: 0, tint: 0 });
  // 5: three upturned buckets and a pan before a drummer on a stool
  b.set({ tag: VARIANT.MUSIC_DRUMS });
  const bk = [
    [-0.28, -0.5, '#EDEAE0', 0.3],
    [0.02, -0.56, '#2F6FB3', 0.34],
    [0.32, -0.48, '#E8742A', 0.28],
  ];
  for (const [x, z, col, h] of bk) {
    b.tube([x, 0, z], [x, h, z], 0.15, 0.12, 8, rgb(col), 2);
    b.tube([x, 0, z], [x, 0.02, z], 0.158, 0.158, 8, scl(rgb(col), 0.8), 0);
  }
  b.tube([0.55, 0, -0.25], [0.55, 0.5, -0.25], 0.012, 0.012, 3, C.steel, 0);
  b.tube([0.55, 0.5, -0.25], [0.55, 0.52, -0.25], 0.17, 0.02, 8, C.brass, 3);
  // 6, 7: open cases for the coins
  b.set({ tag: VARIANT.MUSIC_CASE });
  openCase(b, 1.05, 0.38);
  b.set({ tag: VARIANT.MUSIC_CASE_SMALL });
  openCase(b, 0.78, 0.26);
  // 8: a small amplifier and a microphone on a stand
  b.set({ tag: VARIANT.MUSIC_AMP, tint: 0 });
  b.box([0, 0.22, 0], [0.4, 0.44, 0.26], C.black);
  b.box([0, 0.2, -0.132], [0.34, 0.32, 0.006], rgb('#4A4B4F'));
  b.box([0, 0.41, -0.132], [0.34, 0.035, 0.006], rgb('#B8BCC2'));
  b.tube([0.55, 0, -0.1], [0.55, 1.45, -0.1], 0.011, 0.011, 4, C.dark, 0);
  b.tube([0.55, 1.45, -0.1], [0.42, 1.56, -0.3], 0.009, 0.009, 4, C.dark, 0);
  b.tube([0.42, 1.56, -0.3], [0.4, 1.58, -0.36], 0.022, 0.028, 5, rgb('#5E6166'));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    b.tube([0.55, 0.12, -0.1], [0.55 + 0.25 * Math.cos(a), 0, -0.1 + 0.25 * Math.sin(a)], 0.009, 0.009, 3, C.dark, 0);
  }
  // 9: a cap upside down on the pavement
  b.set({ tag: VARIANT.MUSIC_HAT, tint: 1 });
  b.tube([0, 0, 0], [0, 0.07, 0], 0.09, 0.12, 8, WHITE, 1);
  b.set({ tint: 0 });
  b.disc([0, 0.04, 0], [0, 1, 0], 0.1, 8, rgb('#17181A'));
  b.disc([0.03, 0.045, 0.01], [0, 1, 0], 0.02, 6, rgb('#D0B24A'));
  b.disc([-0.04, 0.045, -0.02], [0, 1, 0], 0.02, 6, rgb('#B8BCC2'));
  b.set({ tag: 0, tint: 0 });
  return b.done();
}

const BUILDERS = {
  [GEAR.BIKE]: buildBike,
  [GEAR.SCOOTER]: buildScooter,
  [GEAR.DOG]: buildDog,
  [GEAR.DOG_SIT]: buildDogSit,
  [GEAR.LEAD]: buildLead,
  [GEAR.TABLE]: buildTable,
  [GEAR.CHAIR]: buildChair,
  [GEAR.PARASOL]: buildParasol,
  [GEAR.STALL]: buildStall,
  [GEAR.EASEL]: buildEasel,
  [GEAR.SMALL]: buildSmall,
  [GEAR.ROD]: buildRod,
  [GEAR.MUSIC]: buildMusic,
};

/**
 * The mesh of one kind of gear.
 * @param {string} kind GEAR.*
 * @returns {{position: Float32Array, normal: Float32Array, color: Float32Array, ctl: Float32Array, index: Uint16Array|Uint32Array, triangles: number}}
 */
export function buildGear(kind) {
  const f = BUILDERS[kind];
  if (!f) throw new Error(`gear: unknown kind ${kind}`);
  return f();
}

/** All kinds at once (the worker task): `{ kind: mesh }`. */
export function buildAllGear() {
  const out = {};
  for (const k of Object.keys(BUILDERS)) out[k] = BUILDERS[k]();
  return out;
}
