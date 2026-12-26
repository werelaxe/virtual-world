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
 *   second, 3 by the colour its good draws on this instance (goods.js); tag 0 always shows, 1..15 shows only on instances whose `aux` equals it, 16 + n on those with
 *   `aux >= n`;
 * - `ctl.y`: how the vertex moves (`MOVE`), `ctl.z`, `ctl.w`: its parameters (a pivot, an amplitude).
 */
import { BIKE, SCOOTER } from './rig.js';
import { GOODS, good } from './goods.js';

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
  /** A burning ball on its chain: turns all the time about the x axis through (z-param, w-param), the right one half a turn behind. */
  POI: 10,
  /** A flame standing on its bowl: sways and leaps above y = z-param. */
  FLAME: 11,
  /** A wing of a bird on the wing: beats about the line x = +-z-param, y = w-param by the instance's `phase`. */
  WING: 12,
  /** A spark of a sparkler: shoots out of (0, w-param, 0) again and again, z-param its own beat. */
  SPARK: 13,
});

/** Kinds of gear, one instanced mesh each. */
export const GEAR = Object.freeze({
  BIKE: 'bike',
  SCOOTER: 'scooter',
  DOG: 'dog',
  DOG_SMALL: 'dogSmall',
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
  FIRE: 'fire',
  TERRACE: 'terrace',
  /** The New Year: Father Frost's hat and furs, a sparkler (feast.js). */
  FEAST: 'feast',
});

/** Variants (`aux`) of the kinds that have them. */
export const VARIANT = Object.freeze({
  // bike: what it carries (threshold tags)
  BIKE_BARE: 0,
  BIKE_GUARDS: 1,
  BIKE_RACK: 2,
  BIKE_BASKET: 3,
  // dog: pricked ears and a tail curled over the back, or hanging ears and a sabre tail
  DOG_PRICK: 1,
  DOG_DROP: 2,
  TABLE_SQUARE: 1,
  TABLE_ROUND: 2,
  CHAIR_PLAIN: 1,
  CHAIR_BLANKET: 2,
  PARASOL_OPEN: 1,
  PARASOL_CLOSED: 2,
  // (the counter with the goods is common to the last two: a threshold tag)
  STALL_BOOTH: 1,
  STALL_TABLE: 2,
  STALL_TENT: 3,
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
  SMALL_DOVE_FLY: 10, // ... on the wing
  // the New Year (feast.js): what Father Frost and Snegurochka wear over the clothes of a figure, a burning sparkler
  FEAST_FROST_HEAD: 1, // a red hat with a rim of white fur, the beard and the hair, worn over the head
  FEAST_FROST_TRIM: 2, // the fur down the front and round the hem of a long coat, the staff in the right hand
  FEAST_SNOW_HEAD: 3, // a hat with a rim of fur and a fair plait over the shoulder
  FEAST_SNOW_TRIM: 4, // the fur of her coat
  FEAST_SPARKLER: 5, // held at the origin, the wire up: sparks round its burning end
  MUSIC_GUITAR: 1,
  MUSIC_VIOLIN: 2,
  MUSIC_SAX: 3,
  MUSIC_ACCORDION: 4,
  MUSIC_DRUMS: 5,
  MUSIC_CASE: 6,
  MUSIC_CASE_SMALL: 7,
  MUSIC_AMP: 8,
  MUSIC_HAT: 9,
  MUSIC_TRUMPET: 10,
  MUSIC_TROMBONE: 11,
  MUSIC_TUBA: 12,
  MUSIC_FLUTE: 13,
  FIRE_POI: 1, // two burning balls on chains, swung beside the body
  FIRE_BOWL: 2, // a bowl of fire on the ground
  // what edges a cafe terrace (street.md 10.11, 10.13)
  TERRACE_BOX: 1, // a timber trough of clipped boxwood and petunias, 1.0 m along x
  TERRACE_MENU: 2, // a menu stand, read from -z
  TERRACE_HEATER: 3, // a gas heater, off
  TERRACE_HEATER_ON: 4, // ... glowing
  TERRACE_STRING: 5, // TERRACE_SPAN metres of bulbs on a wire along x between two poles, off
  TERRACE_STRING_LIT: 6, // ... burning
});

/** Metres from pole to pole of a string of bulbs on a terrace: the pitch of its tables. */
export const TERRACE_SPAN = 2.05;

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
const scl = (a, k) => {
  const r = [a[0] * k, a[1] * k, a[2] * k];
  if (a.good) r.good = a.good; // (a good in its shade, goods.js)
  return r;
};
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
    if (col.good) this.k.push(3 + 4 * this.tag, 0, col.good[0], col.good[1]);
    else this.k.push(this.tint + 4 * this.tag, this.move, this.ma, this.mb);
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

  /**
   * A bent pipe through `pts` with radii `rs`: one skin, mitred at the bends, closed at both ends, or open at the
   * far one: the bell of a horn, dark inside.
   * @param {number[][]} pts @param {number[]} rs @param {number} n sides @param {number[]} col @param {boolean} bell
   */
  pipe(pts, rs, n, col, bell = false) {
    const m = pts.length;
    const base = this.p.length / 3;
    const legs = [];
    for (let k = 0; k + 1 < m; k++) legs.push(norm(sub(pts[k + 1], pts[k])));
    let u = Math.abs(legs[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const rings = [];
    for (let k = 0; k < m; k++) {
      const t = norm(add(legs[Math.max(0, k - 1)], legs[Math.min(m - 2, k)]));
      // the frame is carried along the pipe, so it does not twist
      u = norm(sub(u, scl(t, dot(u, t))));
      const v = cross(t, u);
      const k0 = Math.max(0, k - 1);
      const k1 = Math.min(m - 1, k + 1);
      const d = sub(pts[k1], pts[k0]);
      const slope = (rs[k1] - rs[k0]) / Math.max(Math.sqrt(dot(d, d)), 1e-6);
      const ring = [];
      for (let q = 0; q < n; q++) {
        const a = (q / n) * Math.PI * 2;
        const e = add(scl(u, Math.cos(a)), scl(v, Math.sin(a)));
        const at = add(pts[k], scl(e, rs[k]));
        ring.push(at);
        this.vert(at, norm(sub(e, scl(t, slope))), col);
      }
      rings.push(ring);
    }
    for (let k = 0; k + 1 < m; k++) {
      for (let q = 0; q < n; q++) {
        const q1 = (q + 1) % n;
        const a = base + k * n + q;
        const b = base + k * n + q1;
        this.i.push(a, b, b + n, a, b + n, a + n);
      }
    }
    this.face(rings[0], col, scl(legs[0], -1));
    if (!bell) {
      this.face(rings[m - 1], col, legs[m - 2]);
      return this;
    }
    const axis = legs[m - 2];
    const deep = this.p.length / 3;
    for (const [k, shade] of [[m - 1, 0.75], [m - 2, 0.3]]) {
      for (const at of rings[k]) this.vert(at, norm(add(norm(sub(pts[k], at)), scl(axis, 0.8))), scl(col, shade));
    }
    for (let q = 0; q < n; q++) {
      const q1 = (q + 1) % n;
      this.i.push(deep + n + q, deep + q1, deep + n + q1, deep + n + q, deep + q, deep + q1);
    }
    this.face(rings[m - 2], scl(col, 0.18), axis);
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

  /**
   * A skin over a row of elliptic rings, smooth all over: bodies, necks, legs. A ring is
   * `[y, z, rx, ry, turn, tint, x, colour]`: its middle, its half axes across and in its own plane, the turn of that plane
   * about the x axis (0 = upright, facing along z; PI / 2 = lying flat), the tint (or the current one), x and a colour of its own.
   * @param {number[][]} rings @param {number} n sides @param {number[]} col @param {number} caps as `tube`
   */
  loft(rings, n, col, caps = 3) {
    const m = rings.length;
    const pts = rings.map(([y, z, rx, ry, turn = 0, , x = 0]) => {
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const out = [];
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5) / n) * Math.PI * 2;
        const e = ry * Math.sin(a);
        out.push([x + rx * Math.cos(a), y + e * c, z + e * s]);
      }
      return out;
    });
    const nor = pts.map((r) => r.map(() => [0, 0, 0]));
    const quads = [];
    let out = 0;
    for (let i = 0; i + 1 < m; i++) {
      const mid = scl(add([rings[i][6] || 0, rings[i][0], rings[i][1]], [rings[i + 1][6] || 0, rings[i + 1][0], rings[i + 1][1]]), 0.5);
      for (let k = 0; k < n; k++) {
        const k1 = (k + 1) % n;
        const q = [pts[i][k], pts[i][k1], pts[i + 1][k1], pts[i + 1][k]];
        const f = cross(sub(q[2], q[0]), sub(q[3], q[1]));
        for (const [a, b] of [[i, k], [i, k1], [i + 1, k1], [i + 1, k]]) nor[a][b] = add(nor[a][b], f);
        out += dot(f, sub(scl(add(q[0], q[2]), 0.5), mid));
        quads.push([i * n + k, i * n + k1, (i + 1) * n + k1, (i + 1) * n + k]);
      }
    }
    const side = out < 0 ? -1 : 1;
    const base = this.p.length / 3;
    const tint = this.tint;
    for (let i = 0; i < m; i++) {
      if (rings[i][5] !== undefined) this.tint = rings[i][5];
      for (let k = 0; k < n; k++) this.vert(pts[i][k], scl(norm(nor[i][k]), side), rings[i][7] || col);
      this.tint = tint;
    }
    for (const [a, b, c, d] of quads) {
      if (side > 0) this.i.push(base + a, base + b, base + c, base + a, base + c, base + d);
      else this.i.push(base + a, base + c, base + b, base + a, base + d, base + c);
    }
    const cap = (i, j) => {
      if (rings[i][5] !== undefined) this.tint = rings[i][5];
      this.face(pts[i], col, sub([0, rings[i][0], rings[i][1]], [0, rings[j][0], rings[j][1]]));
      this.tint = tint;
    };
    if (caps & 1) cap(0, 1);
    if (caps & 2) cap(m - 1, m - 2);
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
  b.ring([0, R, z], R - 0.022, 0.022, 24, C.tyre);
  // spokes: five flat bars across the wheel, seen from both sides
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI;
    const dy = Math.sin(a) * (R - 0.05);
    const dz = Math.cos(a) * (R - 0.05);
    const w = 0.0035;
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
  const seg = 8;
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
  b.disc([0.045, B.bbY, B.bbZ], [1, 0, 0], 0.09, 12, C.dark, true);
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
  const wire = rgb('#6E5638');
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
    b.tube([-0.03, S.wheelR, z], [0.03, S.wheelR, z], S.wheelR, S.wheelR, 16, C.tyre);
    b.tube([-0.034, S.wheelR, z], [0.034, S.wheelR, z], 0.05, 0.05, 8, C.steel);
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

const FLAT = Math.PI / 2;

/**
 * Head, muzzle, ears and nose of a dog about the point `h` (the middle of the skull), looking along -z, `k` times
 * the size of a large dog's. Pricked ears belong to the variant `DOG_PRICK`, hanging ones to `DOG_DROP`.
 */
function dogHead(b, h, k = 1) {
  const Y = (v) => h[1] + v * k;
  const Z = (v) => h[2] + v * k;
  /** Rings about the skull: [dy, dz, rx, ry, turn, tint, x]. */
  const skin = (rings, n, col, caps) =>
    b.loft(rings.map(([y, z, rx, ry, turn = 0, tint, x = 0]) => [Y(y), Z(z), rx * k, ry * k, turn, tint, x * k]), n, col, caps);
  b.set({ tint: 1, tag: 0 });
  skin(
    [
      [-0.014, 0.088, 0.036, 0.036],
      [0, 0.05, 0.068, 0.066],
      [0.002, -0.005, 0.074, 0.066],
      [-0.012, -0.052, 0.058, 0.054],
      [-0.024, -0.08, 0.043, 0.042, 0, 2],
      [-0.031, -0.135, 0.036, 0.034, 0, 2],
      [-0.033, -0.16, 0.022, 0.023, 0, 2],
    ],
    8,
    WHITE,
  );
  b.set({ tint: 0 });
  // nose, the line of the mouth, eyes with a spark
  skin([[-0.02, -0.146, 0.019, 0.014], [-0.02, -0.171, 0.012, 0.01]], 5, C.nose, 2);
  b.box([0, Y(-0.055), Z(-0.115)], [0.06 * k, 0.006 * k, 0.085 * k], C.nose);
  for (const s of [-1, 1]) {
    b.disc([s * 0.0515 * k, Y(0.016), Z(-0.0505)], [s * 0.62, 0.25, -0.74], 0.0135 * k, 6, C.nose);
    b.disc([s * 0.051 * k, Y(0.021), Z(-0.0555)], [s * 0.62, 0.25, -0.74], 0.004 * k, 3, WHITE);
  }
  // pricked ears: hollow triangles; hanging ears: soft flaps along the cheeks
  for (const s of [-1, 1]) {
    b.set({ tag: VARIANT.DOG_PRICK, tint: 1 });
    skin([[0.045, 0.022, 0.03, 0.014, FLAT, 1, s * 0.046], [0.095, 0.022, 0.018, 0.009, FLAT, 1, s * 0.055], [0.13, 0.018, 0.003, 0.003, FLAT, 1, s * 0.059]], 5, WHITE, 0);
    b.face([[s * 0.027, 0.05, 0.005], [s * 0.068, 0.05, 0.006], [s * 0.058, 0.115, 0.007]].map(([x, y, z]) => [x * k, Y(y), Z(z)]), rgb('#A07A6C'), [0, 0, -1]);
    b.set({ tag: VARIANT.DOG_DROP, tint: 1 });
    skin([[0.05, 0.02, 0.012, 0.028, 0.5, 1, s * 0.052], [0.026, 0.014, 0.012, 0.036, FLAT, 1, s * 0.08], [-0.045, 0.006, 0.01, 0.032, FLAT, 1, s * 0.083], [-0.078, 0, 0.004, 0.013, FLAT, 1, s * 0.077]], 5, scl(WHITE, 0.8), 3);
  }
  b.set({ tag: 0, tint: 0 });
}

/** The tails: curled over the back (`DOG_PRICK`) or a sabre (`DOG_DROP`), rooted at (y, z). */
function dogTail(b, y, z, curled, sabre) {
  const ring = ([dy, dz, r, turn]) => [y + dy, z + dz, r, r, turn, r < 0.015 ? 2 : 1];
  b.set({ tag: VARIANT.DOG_PRICK, move: MOVE.TAIL, a: 0, b: z });
  b.loft(curled.map(ring), 5, WHITE, 2);
  b.set({ tag: VARIANT.DOG_DROP });
  b.loft(sabre.map(ring), 5, WHITE, 2);
  b.set({ tag: 0, move: MOVE.NONE });
}

/**
 * A dog standing or trotting. The large one is built like a retriever or a shepherd; the small one (`small`) like
 * a spitz, a corgi or a terrier: the same height of back by its own scale, but a long coat, short legs and a big
 * head.
 */
function buildDog(small = false) {
  const b = new GearBuilder();
  const w = small ? 1.32 : 1.06;
  // the trunk: rump, tucked loin, deep chest, breast (a thicker coat hangs down from the same back)
  b.set({ tint: 1 });
  b.loft(
    [
      [0.52, 0.345, 0.04, 0.05],
      [0.505, 0.29, 0.085, 0.092],
      [0.512, 0.15, 0.09, 0.09],
      [0.49, 0.0, 0.108, 0.115],
      [0.472, -0.15, 0.118, 0.137],
      [0.482, -0.26, 0.1, 0.122, 0, 2],
      [0.5, -0.325, 0.045, 0.06, 0, 2],
    ].map(([y, z, rx, ry, t, c]) => [y + ry * (1 - w), z, rx * w, ry * w, t, c]),
    9,
    WHITE,
  );
  // neck and head turn together about the withers
  const nk = small ? 1.3 : 1.12;
  b.set({ move: MOVE.HEAD, a: 0.56, b: -0.25 });
  b.loft([[0.515, -0.215, 0.09 * nk, 0.105 * nk, 0.75], [0.61, -0.305, 0.07 * nk, 0.08 * nk, 0.8], [0.72, -0.385, 0.058 * nk, 0.062 * nk, 0.7]], 8, WHITE, 0);
  b.set({ tint: 0 });
  b.loft([[0.598, -0.292, 0.077 * nk, 0.088 * nk, 0.8], [0.624, -0.317, 0.073 * nk, 0.083 * nk, 0.8]], 8, C.red, 0);
  if (small) dogHead(b, [0, 0.765, -0.43], 1.36);
  else dogHead(b, [0, 0.752, -0.435], 1.08);
  // legs: tag = place in the gait (0 and 2 move together, 1 and 3 half a cycle later)
  const fore = [
    [0.47, -0.2, 0.042, 0.064, FLAT, 1],
    [0.32, -0.205, 0.033, 0.042, FLAT, 1],
    [0.2, -0.2, 0.026, 0.03, FLAT, 2],
    [0.07, -0.205, 0.023, 0.026, FLAT, 2],
    [0.035, -0.222, 0.031, 0.042, FLAT, 2],
    [0, -0.226, 0.034, 0.048, FLAT, 2],
  ];
  const hind = [
    [0.5, 0.235, 0.044, 0.095, FLAT, 1],
    [0.38, 0.228, 0.045, 0.076, FLAT, 1],
    [0.27, 0.262, 0.03, 0.045, FLAT, 1],
    [0.175, 0.322, 0.022, 0.029, FLAT, 2],
    [0.07, 0.3, 0.021, 0.025, FLAT, 2],
    [0.035, 0.282, 0.031, 0.042, FLAT, 2],
    [0, 0.278, 0.034, 0.048, FLAT, 2],
  ];
  const lw = small ? 1.25 : 1;
  for (const [x, rings, z, g] of [
    [-0.075, fore, -0.2, 0],
    [0.075, fore, -0.2, 1],
    [-0.072, hind, 0.25, 1],
    [0.072, hind, 0.25, 0],
  ]) {
    b.set({ tint: 1, move: MOVE.LEG, a: 0.46, b: z, tag: g });
    b.loft(rings.map(([y, zz, rx, ry, t, c]) => [y, zz, rx * lw, ry * lw, t, c, x]), 6, WHITE, 0);
  }
  b.set({ tag: 0, move: 0 });
  const tw = small ? 1.45 : 1.1;
  dogTail(
    b,
    0.555,
    0.33,
    [[-0.01, -0.02, 0.028, 0.4], [0.07, 0.045, 0.034, 1.1], [0.15, 0.03, 0.036, 2.2], [0.17, -0.05, 0.028, 3.0], [0.13, -0.09, 0.008, 3.6]].map((r) => [r[0], r[1], r[2] * tw, r[3]]),
    [[-0.01, -0.02, 0.026, 0], [0.0, 0.06, 0.027, 0.2], [0.03, small ? 0.13 : 0.17, 0.022, 0.5], [0.09, small ? 0.18 : 0.26, 0.007, 0.8]].map((r) => [r[0], r[1], r[2] * tw, r[3]]),
  );
  return b.done();
}

function buildDogSit() {
  const b = new GearBuilder();
  b.set({ tint: 1 });
  // the trunk rises from the haunches to the breast
  b.loft(
    [
      [0.05, 0.25, 0.05, 0.045, 0.3],
      [0.12, 0.2, 0.105, 0.115, 0.55],
      [0.24, 0.11, 0.11, 0.125, 0.85],
      [0.36, 0.02, 0.112, 0.13, 0.95],
      [0.47, -0.05, 0.105, 0.128, 0.95, 2],
      [0.56, -0.09, 0.075, 0.09, 1.0],
    ],
    9,
    WHITE,
  );
  for (const s of [-1, 1]) {
    // folded thighs and the long hind feet, straight fore legs
    b.loft([[0.2, 0.17, 0.03, 0.07, 0.2, 1, s * 0.09], [0.15, 0.09, 0.047, 0.1, 0.1, 1, s * 0.105], [0.11, 0.0, 0.036, 0.06, 0, 1, s * 0.112], [0.08, -0.04, 0.02, 0.03, 0, 1, s * 0.112]], 6, WHITE);
    b.loft([[0.022, 0.12, 0.024, 0.022, 0, 2, s * 0.115], [0.026, -0.03, 0.028, 0.026, 0, 2, s * 0.118], [0.015, -0.075, 0.022, 0.015, 0, 2, s * 0.118]], 5, WHITE);
    b.loft([[0.42, -0.1, 0.038, 0.055, FLAT, 1, s * 0.066], [0.28, -0.145, 0.03, 0.036, FLAT, 1, s * 0.062], [0.17, -0.155, 0.023, 0.026, FLAT, 2, s * 0.06], [0.06, -0.16, 0.021, 0.024, FLAT, 2, s * 0.06], [0.032, -0.175, 0.029, 0.04, FLAT, 2, s * 0.06], [0, -0.18, 0.032, 0.046, FLAT, 2, s * 0.06]], 6, WHITE, 0);
  }
  b.set({ tint: 1, move: MOVE.HEAD, a: 0.54, b: -0.12 });
  b.loft([[0.52, -0.075, 0.085, 0.1, 1.15], [0.64, -0.12, 0.068, 0.08, 1.15], [0.76, -0.175, 0.056, 0.06, 0.9]], 8, WHITE, 0);
  b.set({ tint: 0 });
  b.loft([[0.625, -0.112, 0.076, 0.089, 1.15], [0.66, -0.126, 0.072, 0.084, 1.15]], 8, C.red, 0);
  dogHead(b, [0, 0.79, -0.22], 1.15);
  b.set({ move: 0 });
  dogTail(
    b,
    0.055,
    0.26,
    [[0.0, -0.02, 0.028, 0.3], [0.05, 0.06, 0.034, 1.0], [0.13, 0.055, 0.036, 2.2], [0.16, -0.01, 0.028, 2.9], [0.13, -0.05, 0.008, 3.5]],
    [[0.0, -0.02, 0.026, 0], [-0.022, 0.08, 0.026, 0], [-0.028, 0.2, 0.02, 0], [-0.03, 0.29, 0.007, 0]],
  );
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

/** A nesting doll `h` tall standing at (x, y, z), her face to -z: the coat, the shawl over the head, the apron. */
function doll(b, x, y, z, h, coat, shawl) {
  const n = h > 0.12 ? 7 : 5;
  const ring = (k, r, col) => [y + h * k, z, r * h, r * h, FLAT, undefined, x, col];
  b.loft([ring(0, 0.165, coat), ring(0.27, 0.205, coat), ring(0.53, 0.155, coat), ring(0.62, 0.14, shawl), ring(0.79, 0.15, shawl), ring(0.93, 0.105, shawl), ring(1, 0.03, shawl)], n, coat, 0);
  const oval = (cy, rx, ry, d, sides, col, lean) => {
    const pts = [];
    for (let k = 0; k < sides; k++) {
      const t = (k / sides) * 6.2832;
      pts.push([x + rx * h * Math.cos(t), y + h * (cy + ry * Math.sin(t)), z - h * (d - lean * Math.sin(t))]);
    }
    b.face(pts, col, [0, 0, -1]);
  };
  oval(0.27, 0.115, 0.16, 0.208, 6, rgb('#F2E6CC'), 0.014);
  oval(0.77, 0.085, 0.095, 0.157, 6, rgb('#F0CBA8'), 0.012);
  if (h > 0.12) {
    // two flowers on the apron, the hair, the eyes
    for (const [fx, fy, c] of [[-0.03, 0.31, '#C22A2A'], [0.035, 0.22, '#D9541E'], [0.03, 0.34, '#2E6C54']]) b.panel([x + fx * h, y + fy * h, z - 0.216 * h], 0.05 * h, 0.05 * h, 0, rgb(c));
    b.panel([x, y + 0.835 * h, z - 0.161 * h], 0.12 * h, 0.035 * h, 0, rgb('#4A2E1A'));
    b.panel([x, y + 0.775 * h, z - 0.166 * h], 0.075 * h, 0.014 * h, 0, rgb('#2A1E18'));
  }
}

/** What a souvenir stall sells, on a counter at height `y` with a shelf 0.22 m higher behind it. */
function souvenirs(b, W, y) {
  // (every thing a good: its colour differs from stall to stall, some are sold)
  const doll2 = (n) => [good(n, GOODS.DOLL), good(n + 50, GOODS.DOLL)];
  // two sets of nesting dolls in a row by size on the counter, a third of large ones on the shelf
  let x = -W / 2 + 0.12;
  for (const h of [0.2, 0.165, 0.13, 0.1, 0.072]) {
    doll(b, x, y, -0.24, h, ...doll2(1));
    x += h * 0.62 + 0.03;
  }
  x += 0.05;
  for (const h of [0.17, 0.14, 0.11, 0.085]) {
    doll(b, x, y, -0.23, h, ...doll2(2));
    x += h * 0.62 + 0.03;
  }
  for (let k = 0; k < 3; k++) doll(b, 0.1 + k * 0.2, y + 0.22, 0.16, [0.26, 0.23, 0.2][k], ...doll2(3 + k));
  // black lacquer boxes with a painted lid, mugs, a snow globe
  for (let k = 0; k < 3; k++) {
    const bx = -0.62 + k * 0.24;
    b.box([bx, y + 0.035, -0.02], [0.17, 0.07, 0.11], rgb('#17120F'));
    b.disc([bx, y + 0.0715, -0.02], [0, 1, 0], 0.045, 6, good(7 + k, GOODS.DOLL));
  }
  for (let k = 0; k < 4; k++) {
    const bx = 0.12 + k * 0.13;
    const col = good(11 + k, GOODS.MUG);
    b.tube([bx, y, 0], [bx, y + 0.095, 0], 0.04, 0.042, 7, col, 0);
    b.disc([bx, y + 0.08, 0], [0, 1, 0], 0.04, 7, rgb('#3A302A'));
    b.box([bx + 0.052, y + 0.05, 0], [0.025, 0.055, 0.012], col);
  }
  // fur hats on the shelf: a round crown with the flaps tied over it
  for (let k = 0; k < 3; k++) {
    const fur = good(16 + k, GOODS.FUR);
    const hx = -W / 2 + 0.2 + k * 0.27;
    const ring = (dy, r, col) => [y + 0.22 + dy, 0.18, r, r * 1.12, FLAT, undefined, hx, col];
    b.loft([ring(0, 0.105, fur), ring(0.05, 0.122, fur), ring(0.11, 0.118, fur), ring(0.115, 0.1, scl(fur, 0.75)), ring(0.15, 0.06, scl(fur, 0.75))], 8, fur, 2);
    b.disc([hx, y + 0.3, 0.044], [0, 0, -1], 0.018, 5, C.red);
  }
}

/**
 * The cloth over a folding table `W` x `D`, `y` high: flat on the top, hanging in folds to a hand above the ground,
 * a darker border along the hem, the shade of the table under it.
 */
function tableCloth(b, W, D, y) {
  const hem = 0.07;
  const at = [];
  const side = (x0, z0, x1, z1, nx, nz, n) => {
    for (let k = 0; k < n; k++) {
      const t = k / n;
      // out on the ridge of a fold, in between two, the corners stand out most
      const f = k === 0 ? 0.045 : k % 2 ? -0.014 : 0.03 + 0.012 * Math.sin(k * 2.7 + x0 * 3);
      const cx = k === 0 ? Math.sign(x0) * f : nx * f;
      const cz = k === 0 ? Math.sign(z0) * f : nz * f;
      at.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, cx, cz, in: k % 2 === 1 });
    }
  };
  const w = W / 2;
  const d = D / 2;
  side(-w, -d, w, -d, 0, -1, 14);
  side(w, -d, w, d, 1, 0, 6);
  side(w, d, -w, d, 0, 1, 10);
  side(-w, d, -w, -d, -1, 0, 6);
  b.face([[-w, y, -d], [w, y, -d], [w, y, d], [-w, y, d]], WHITE, [0, 1, 0]);
  const rows = [[y, 0], [hem + 0.11, 0.88], [hem, 1]];
  for (let k = 0; k < at.length; k++) {
    const p = at[k];
    const q = at[(k + 1) % at.length];
    const P = (v, r) => [v.x + v.cx * r[1], r[0], v.z + v.cz * r[1]];
    const out = [(p.x + q.x) / w, 0, (p.z + q.z) / d];
    // (the flank of a fold that turns away lies in its shade)
    const sh = p.in ? 0.97 : 0.84;
    b.face([P(p, rows[0]), P(q, rows[0]), P(q, rows[1]), P(p, rows[1])], scl(WHITE, sh), out);
    b.face([P(p, rows[1]), P(q, rows[1]), P(q, rows[2]), P(p, rows[2])], scl(WHITE, sh * 0.6), out);
  }
}

function buildStall() {
  const b = new GearBuilder();
  const topY = 0.78;
  const W = 1.8;
  const D = 0.75;
  // the table under its cloth, a stepped shelf at the back (the seller stands behind, at +z; buyers at -z)
  {
    b.set({ tag: 16 + VARIANT.STALL_TABLE, tint: 2 });
    tableCloth(b, W, D, topY);
    b.box([0, topY + 0.11, 0.2], [W - 0.1, 0.22, 0.3], scl(WHITE, 0.85));
    b.set({ tint: 0 });
    souvenirs(b, W, topY);
    // a board of fridge magnets leaning at one end
    b.box([W / 2 - 0.22, topY + 0.2, -0.3], [0.36, 0.4, 0.015], rgb('#2B2C30'), 0, 0.3);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) b.panel([W / 2 - 0.352 + c * 0.088, topY + 0.1 + r * 0.1, -0.346 + r * 0.031], 0.06 + 0.012 * ((r + c) % 2), 0.055, 0.3, good(20 + r * 4 + c, GOODS.MAGNET));
  }
  b.set({ tag: VARIANT.STALL_TABLE, tint: 0 });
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
  // shawls of Pavlovo Posad over the rail: a fringe, a border and a bunch of flowers on the ground
  for (let k = 0; k < 6; k++) {
    const x = -hw + 0.2 + k * 0.34;
    const y = 1.55 - (k % 2) * 0.12;
    const ground = good(40 + k, GOODS.SHAWL);
    const print = good(100 + k, GOODS.SHAWL);
    b.panel([x, y - 0.015, z1 - 0.026], 0.29, 0.67, 0, scl(ground, 0.45));
    b.panel([x, y, z1 - 0.03], 0.29, 0.6, 0, print);
    b.panel([x, y, z1 - 0.034], 0.23, 0.53, 0, ground);
    b.at([x, y, z1 - 0.038], 0, 0, Math.PI / 4, () => {
      b.panel([0, 0, 0], 0.13, 0.13, 0, print);
      b.panel([0, 0, -0.004], 0.065, 0.065, 0, good(160 + k, GOODS.SHAWL));
    });
  }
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

/**
 * A framed picture on a board: a mount of paper and a painted patch (`kind` 0 a portrait, 1 a view). What is on it is
 * a good (goods.js) of the number `seed`: the sitter's colouring and hair, the light, the houses and the sight differ
 * from board to board.
 */
function picture(b, c, w, h, tilt, kind, seed) {
  b.panel(c, w, h, tilt, C.paper);
  const fr = (k) => {
    const s = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  b.at(c, 0, tilt, 0, () => {
    if (kind === 0) {
      // head and shoulders in sanguine, sepia, charcoal, pastel
      const P = (role, o) => good(seed, GOODS.PORTRAIT, { role, ...o });
      const hair = P(1);
      const face = P(3);
      const dark = P(4);
      const turn = (fr(10) - 0.5) * 0.05 * w; // the head a little to one side
      const hy = h * 0.11;
      const oval = (x, y, rx, ry, a0, a1, n, z, col) => {
        const pts = [];
        for (let k = 0; k < n; k++) {
          const t = a0 + ((a1 - a0) * k) / (a1 - a0 > 6.28 ? n : n - 1);
          pts.push([x + rx * Math.cos(t), y + ry * Math.sin(t), z]);
        }
        b.face(pts, col, [0, 0, -1]);
      };
      b.panel([0, h * 0.03, -0.002], w * 0.84, h * 0.84, 0, P(0));
      // hair behind the face, down to the shoulders or cropped
      oval(turn, hy + h * 0.03, w * 0.235, h * 0.215, 0, 6.2832, 8, -0.004, hair);
      b.face([[turn - w * 0.235, hy, -0.004], [turn + w * 0.235, hy, -0.004], [turn + w * 0.25, -h * 0.17, -0.004], [turn - w * 0.25, -h * 0.17, -0.004]], P(1, { opt: 0, of: 2 }), [0, 0, -1]);
      b.face([[-w * 0.42, -h * 0.39, -0.006], [w * 0.42, -h * 0.39, -0.006], [w * 0.36, -h * 0.25, -0.006], [w * 0.12, -h * 0.17, -0.006], [-w * 0.12, -h * 0.17, -0.006], [-w * 0.36, -h * 0.25, -0.006]], P(2), [0, 0, -1]);
      b.face([[-w * 0.075, -h * 0.2, -0.008], [w * 0.075, -h * 0.2, -0.008], [turn + w * 0.075, 0, -0.008], [turn - w * 0.075, 0, -0.008]], P(6), [0, 0, -1]);
      oval(turn, hy, w * 0.165, h * 0.17, 0, 6.2832, 10, -0.01, face);
      // the fringe, the eyes, the shadow of the nose, the mouth; some of the cropped heads have a beard
      oval(turn, hy + h * 0.055, w * 0.19, h * 0.15, 0.25, 2.9, 6, -0.012, hair);
      b.face([[turn - w * 0.155, hy - h * 0.05, -0.011], [turn - w * 0.09, hy - h * 0.2, -0.011], [turn + w * 0.09, hy - h * 0.2, -0.011], [turn + w * 0.155, hy - h * 0.05, -0.011]], P(1, { opt: 2, of: 3 }), [0, 0, -1]);
      for (const e of [-1, 1]) b.panel([turn * 1.6 + e * w * 0.066, hy + h * 0.012, -0.013], w * 0.05, h * 0.02, 0, dark);
      b.panel([turn * 1.8, hy - h * 0.035, -0.013], w * 0.022, h * 0.05, 0, P(6));
      b.panel([turn * 1.6, hy - h * 0.088, -0.013], w * 0.085, h * 0.018, 0, P(5));
    } else {
      // a view of the Neva: sky, a row of houses, water, and over them a spire, a dome or the raised leaves of a bridge
      const sky = (k) => good(seed, GOODS.SKY, { k });
      const wall = (k, o) => good(seed, GOODS.WALL, { k, ...o });
      const gold = (opt) => {
        const col = [0.72, 0.46, 0.04];
        col.good = good(seed, GOODS.ONE, { opt, of: 3 }).good;
        return col;
      };
      const y0 = -h * 0.06;
      const tx = w * (fr(5) - 0.5) * 0.45;
      b.panel([0, h * 0.18, -0.004], w * 0.86, h * 0.5, 0, sky(1));
      if (seed % 2) b.panel([0, h * 0.36, -0.005], w * 0.86, h * 0.14, 0, sky(0.86)); // (a bank of cloud)
      b.panel([0, -h * 0.24, -0.004], w * 0.86, h * 0.36, 0, sky(0.5));
      // houses of different heights
      for (let k = 0; k < 5; k++) b.panel([w * (-0.344 + k * 0.172), y0 + h * (0.05 + 0.025 * fr(20 + k)), -0.006], w * 0.172, h * (0.1 + 0.05 * fr(20 + k)), 0, wall(0.6 + 0.4 * fr(30 + k)));
      b.panel([tx, h * 0.12, -0.008], w * 0.05, h * 0.16, 0, wall(1, { opt: 0, of: 3 }));
      b.face([[tx - w * 0.022, h * 0.2, -0.008], [tx + w * 0.022, h * 0.2, -0.008], [tx, h * 0.4, -0.008]], gold(0), [0, 0, -1]);
      b.panel([tx, h * 0.1, -0.008], w * 0.13, h * 0.1, 0, wall(1, { opt: 1, of: 3 }));
      const dome = [];
      for (let k = 0; k < 6; k++) dome.push([tx + w * 0.075 * Math.cos((k / 5) * 3.1416), h * 0.15 + h * 0.13 * Math.sin((k / 5) * 3.1416), -0.008]);
      b.face(dome, gold(1), [0, 0, -1]);
      const iron = [0.027, 0.042, 0.051];
      iron.good = good(seed, GOODS.ONE, { opt: 2, of: 3 }).good;
      for (const e of [-1, 1]) b.face([[tx + e * w * 0.2, y0, -0.009], [tx + e * w * 0.17, y0, -0.009], [tx + e * w * 0.06, h * 0.26, -0.009], [tx + e * w * 0.085, h * 0.26, -0.009]], iron, [0, 0, -1]);
      // light on the water under it
      b.panel([tx, -h * 0.2, -0.006], w * 0.05, h * 0.16, 0, sky(1));
      b.panel([w * (fr(6) - 0.5) * 0.4, -h * 0.32, -0.006], w * 0.3, h * 0.012, 0, sky(1));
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

/** The small things of the New Year (feast.js); the coats and hats take the instance's tint, the fur is white. */
function buildFeast() {
  const b = new GearBuilder();
  const fur = rgb('#EDEBE4');
  const gold = rgb('#C99A3A');
  // 1 and 3: hats, the centre of the head at the origin, the face to -z
  for (const [tag, snow] of [[VARIANT.FEAST_FROST_HEAD, false], [VARIANT.FEAST_SNOW_HEAD, true]]) {
    b.set({ tag, tint: 0 });
    b.tube([0, 0.045, 0.01], [0, 0.115, 0.01], 0.126, 0.122, 10, fur, 1);
    b.set({ tint: 1 });
    b.tube([0, 0.11, 0.01], [0, 0.19, 0.012], 0.108, 0.1, 10, WHITE, 0);
    b.tube([0, 0.19, 0.012], [0, snow ? 0.215 : 0.245, 0.014], 0.1, snow ? 0.06 : 0.045, 10, scl(WHITE, 0.92), 2);
    b.set({ tint: 0 });
    if (snow) {
      // a star on the front of the hat, the plait down over the left shoulder with a bow at its end
      b.disc([0, 0.155, -0.098], [0, 0, -1], 0.026, 5, rgb('#DDE8F2'));
      const hair = rgb('#C9A266');
      const way = [[-0.09, 0.02, 0.05], [-0.115, -0.1, 0.0], [-0.1, -0.2, -0.105], [-0.09, -0.33, -0.15], [-0.085, -0.47, -0.155]];
      for (let k = 0; k + 1 < way.length; k++) b.tube(way[k], way[k + 1], 0.034 - 0.004 * k, 0.03 - 0.004 * k, 6, scl(hair, k & 1 ? 0.88 : 1), k === 3 ? 2 : 0);
      b.box([-0.085, -0.48, -0.16], [0.07, 0.03, 0.02], rgb('#2D6FB0'));
    } else {
      // the hair from under the hat, the moustache and the beard down to the breast
      b.tube([0, -0.1, 0.035], [0, 0.05, 0.03], 0.1, 0.112, 9, scl(fur, 0.92), 0);
      for (const sx of [-1, 1]) b.tube([sx * 0.008, -0.045, -0.115], [sx * 0.07, -0.075, -0.09], 0.018, 0.008, 5, fur, 2);
      b.loft([[-0.07, 0.092, 0.055, -0.052], [-0.13, 0.1, 0.06, -0.075], [-0.24, 0.086, 0.045, -0.115], [-0.35, 0.05, 0.028, -0.14], [-0.42, 0.012, 0.01, -0.145]].map(([y, rx, rz, z]) => [y, z, rx, rz, FLAT, 0, 0, scl(fur, 0.98)]), 8, fur, 3);
    }
  }
  // 2 and 4: the fur of the long coats, the feet at the origin
  for (const [tag, snow] of [[VARIANT.FEAST_FROST_TRIM, false], [VARIANT.FEAST_SNOW_TRIM, true]]) {
    b.set({ tag, tint: 0 });
    const hem = snow ? 0.4 : 0.2;
    const r = snow ? 0.245 : 0.312;
    b.tube([0, hem, 0.0], [0, hem + 0.09, 0.0], r, r - 0.008, 14, fur, 3);
    b.box([0, (hem + 0.98) / 2, -0.2], [0.075, 0.98 - hem, 0.05], fur, 0, -0.05);
    b.box([0, 1.16, -0.165], [0.075, 0.38, 0.05], fur, 0, -0.09);
    // the belt with its buckle, the collar
    b.tube([0, 0.97, 0], [0, 1.03, 0], 0.19, 0.188, 12, snow ? rgb('#DDE8F2') : gold, 0);
    b.tube([0, 1.42, 0.015], [0, 1.49, 0.01], 0.135, 0.105, 10, fur, 3);
    if (!snow) {
      // the staff of ice through the hand held out before him: white with blue bands, a star of light on its top
      const at = (y) => [0.14 + 0.058 * y, y, -0.42 - 0.011 * y];
      b.tube(at(0), at(1.72), 0.017, 0.015, 6, rgb('#DCE9F2'), 0);
      for (let k = 0; k < 7; k++) b.tube(at(0.2 + 0.23 * k), at(0.25 + 0.23 * k), 0.02, 0.02, 6, rgb('#4F8FC4'), 0);
      b.tube(at(1.72), at(1.78), 0.045, 0.045, 6, gold, 3);
      const [x, y, z] = at(1.87);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * 6.2832;
        b.tube([x, y, z], [x + Math.cos(a) * 0.11, y + Math.sin(a) * 0.11, z], 0.02, 0.002, 4, [1.5, 1.7, 1.95], 0);
      }
    }
  }
  // 5: a sparkler: a steel wire, the burnt end of it dark, the head white hot, its sparks thin and short-lived
  b.set({ tag: VARIANT.FEAST_SPARKLER, tint: 0 });
  b.tube([0, -0.04, 0], [0, 0.14, 0], 0.0018, 0.0018, 3, C.steel, 0);
  b.tube([0, 0.14, 0], [0, 0.23, 0], 0.0035, 0.0035, 4, rgb('#4A4744'), 0);
  const Y = 0.235;
  b.tube([0, Y - 0.012, 0], [0, Y + 0.012, 0], 0.007, 0.004, 5, [16, 13, 8], 3);
  for (let k = 0; k < 26; k++) {
    const u = ((k + 0.5) / 26) * 2 - 1;
    const a = k * 2.39996;
    const q = Math.sqrt(1 - u * u);
    const d = [Math.cos(a) * q, u, Math.sin(a) * q];
    b.set({ move: MOVE.SPARK, a: k * 0.3819 + 0.11, b: Y });
    const r0 = 0.012;
    const r1 = 0.075 + 0.075 * ((k * 0.7548) % 1);
    b.tube([d[0] * r0, Y + d[1] * r0, d[2] * r0], [d[0] * r1, Y + d[1] * r1, d[2] * r1], 0.0028, 0.0012, 3, [11, 7.5, 3.4], 0);
  }
  b.set({ move: 0, tag: 0, tint: 0 });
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
  // 10: ... on the wing: the body along z about the origin, the tail spread, the wings beat
  b.set({ tag: VARIANT.SMALL_DOVE_FLY, tint: 0 });
  b.tube([0, -0.005, 0.12], [0, 0, 0.0], 0.018, 0.05, 5, scl(dove, 0.95), 0);
  b.tube([0, 0, 0.0], [0, 0.012, -0.12], 0.05, 0.024, 5, dove, 0);
  b.tube([0, 0.012, -0.12], [0, 0.014, -0.175], 0.026, 0.006, 5, dove, 0);
  b.face([[-0.018, 0, 0.1], [0.018, 0, 0.1], [0.085, -0.005, 0.23], [-0.085, -0.005, 0.23]], dove, [0, 1, 0], true);
  b.set({ move: MOVE.WING, a: 0.03, b: 0.02 });
  for (const sx of [-1, 1]) {
    b.face([[sx * 0.03, 0.02, -0.075], [sx * 0.17, 0.02, -0.095], [sx * 0.17, 0.02, 0.045], [sx * 0.03, 0.02, 0.07]], dove, [0, 1, 0], true);
    b.face([[sx * 0.17, 0.02, -0.095], [sx * 0.33, 0.02, 0.015], [sx * 0.31, 0.02, 0.05], [sx * 0.17, 0.02, 0.045]], scl(dove, 0.97), [0, 1, 0], true);
  }
  b.set({ move: 0 });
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
      [0, 1.585, -0.114],
      [0.0, 1.572, -0.185],
      [0.012, 1.5, -0.24],
      [0.05, 1.0, -0.27],
      [0.05, 0.9, -0.33],
      [0.05, 0.96, -0.42],
      [0.05, 1.12, -0.47],
    ],
    [0.008, 0.014, 0.02, 0.04, 0.05, 0.055, 0.085],
    8,
    C.brass,
    true,
  );
  for (let k = 0; k < 5; k++) b.box([0.05 - 0.04, 1.36 - k * 0.075, -0.243 - k * 0.006], [0.02, 0.035, 0.035], scl(C.brass, 1.2));
  // 10: a trumpet at the lips: the leadpipe, the coil with its valves, the bell
  const brass = C.brass;
  const pale = scl(brass, 1.25);
  b.set({ tag: VARIANT.MUSIC_TRUMPET });
  b.tube([0, 1.587, -0.114], [0, 1.583, -0.155], 0.012, 0.007, 6, C.chrome, 1);
  b.pipe([[0, 1.583, -0.155], [0, 1.565, -0.44], [0, 1.54, -0.47], [0, 1.512, -0.45], [0, 1.527, -0.24], [0, 1.553, -0.212]], [0.007, 0.007, 0.007, 0.007, 0.007, 0.007], 5, brass);
  b.pipe([[0.022, 1.57, -0.2], [0.022, 1.557, -0.4], [0.022, 1.547, -0.54], [0.022, 1.543, -0.6], [0.022, 1.541, -0.625]], [0.007, 0.01, 0.019, 0.034, 0.062], 10, pale, true);
  for (let k = 0; k < 3; k++) {
    b.tube([0.006, 1.49, -0.285 - k * 0.028], [0.006, 1.6, -0.28 - k * 0.028], 0.0125, 0.0125, 6, pale, 3);
    b.tube([0.006, 1.6, -0.28 - k * 0.028], [0.006, 1.617, -0.279 - k * 0.028], 0.008, 0.008, 5, C.chrome, 2);
  }
  // 11: a trombone: the slide out in front with its brace, the bell beside the head
  b.set({ tag: VARIANT.MUSIC_TROMBONE });
  b.tube([0, 1.587, -0.114], [0, 1.583, -0.16], 0.014, 0.008, 6, C.chrome, 1);
  b.pipe([[0, 1.583, -0.16], [0, 1.53, -0.88], [0, 1.505, -0.915], [0, 1.475, -0.885], [0, 1.52, -0.18]], [0.007, 0.0085, 0.0085, 0.0085, 0.007], 5, C.chrome);
  b.tube([0, 1.568, -0.36], [0, 1.508, -0.36], 0.006, 0.006, 4, C.chrome, 0);
  b.tube([0, 1.58, -0.24], [0, 1.517, -0.24], 0.006, 0.006, 4, brass, 0);
  b.pipe([[0, 1.52, -0.18], [-0.1, 1.535, 0.02], [-0.13, 1.565, 0.2], [-0.13, 1.625, 0.235], [-0.13, 1.665, 0.2], [-0.13, 1.65, -0.15], [-0.13, 1.64, -0.35], [-0.13, 1.636, -0.42], [-0.13, 1.635, -0.445]], [0.007, 0.009, 0.01, 0.0105, 0.011, 0.018, 0.034, 0.06, 0.09], 10, pale, true);
  // 12: a tuba hugged before the belly, its bell up beside the head
  b.set({ tag: VARIANT.MUSIC_TUBA });
  b.tube([0, 1.587, -0.114], [0, 1.58, -0.155], 0.017, 0.009, 6, C.chrome, 1);
  b.pipe([[0, 1.58, -0.155], [0.03, 1.53, -0.24], [0.1, 1.35, -0.26], [0.12, 1.1, -0.26]], [0.009, 0.011, 0.013, 0.016], 6, brass);
  b.pipe(
    [[0.12, 1.42, -0.29], [0.135, 1.1, -0.29], [0.1, 0.94, -0.29], [-0.02, 0.87, -0.29], [-0.14, 0.94, -0.29], [-0.18, 1.1, -0.29], [-0.19, 1.4, -0.29], [-0.195, 1.62, -0.29], [-0.198, 1.7, -0.29], [-0.2, 1.735, -0.29]],
    [0.028, 0.034, 0.042, 0.05, 0.06, 0.068, 0.088, 0.115, 0.15, 0.2],
    12,
    pale,
    true,
  );
  b.pipe([[0.12, 1.42, -0.29], [0.08, 1.475, -0.29], [0.02, 1.44, -0.3], [0.0, 1.2, -0.31], [-0.04, 1.06, -0.31]], [0.028, 0.026, 0.024, 0.022, 0.02], 7, brass);
  for (let k = 0; k < 4; k++) {
    b.tube([0.05, 1.02 + k * 0.045, -0.345], [-0.05, 1.05 + k * 0.045, -0.345], 0.02, 0.02, 6, pale, 3);
    b.tube([0.05, 1.02 + k * 0.045, -0.345], [0.08, 1.01 + k * 0.045, -0.345], 0.01, 0.01, 5, C.chrome, 2);
  }
  // 13: a flute across the lips to the player's right: the head joint, the body with its keys, the foot
  b.set({ tag: VARIANT.MUSIC_FLUTE });
  b.tube([-0.12, 1.588, -0.128], [0.55, 1.562, -0.215], 0.0105, 0.0105, 6, C.chrome, 3);
  b.tube([-0.025, 1.586, -0.137], [0.025, 1.584, -0.143], 0.0135, 0.0135, 6, C.chrome, 3);
  for (let k = 0; k < 7; k++) b.box([0.17 + k * 0.045, 1.587 - k * 0.0017, -0.166 - k * 0.0058], [0.024, 0.012, 0.017], scl(C.chrome, 1.15));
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
  [GEAR.DOG]: () => buildDog(false),
  [GEAR.DOG_SMALL]: () => buildDog(true),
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
  [GEAR.FIRE]: buildFire,
  [GEAR.TERRACE]: buildTerrace,
  [GEAR.FEAST]: buildFeast,
};

/** What stands round the tables of a cafe terrace. Colours above 1 glow by the part over 1 (gearRender.js). */
function buildTerrace() {
  const b = new GearBuilder();
  const fr = (k) => {
    const v = Math.sin(k * 12.9898 + 4.1) * 43758.5453;
    return v - Math.floor(v);
  };
  // a trough 1.0 x 0.4 x 0.5 of planks (the instance's tint) on two feet
  b.set({ tag: VARIANT.TERRACE_BOX, tint: 1 });
  for (let k = 0; k < 3; k++) b.box([0, 0.115 + k * 0.15, 0], [1.0, 0.142, 0.4], scl(WHITE, 0.86 + 0.14 * (k % 2)));
  b.set({ tint: 0 });
  b.box([0, 0.265, 0], [0.98, 0.42, 0.385], rgb('#1F1A16'));
  for (const x of [-0.42, 0.42]) b.box([x, 0.02, 0], [0.08, 0.04, 0.36], C.dark);
  // boxwood: clipped balls grown into one another
  const green = ['#2F4A25', '#3A5A2C', '#2A4322'].map(rgb);
  for (let k = 0; k < 5; k++) {
    const x = -0.4 + k * 0.2 + (fr(k) - 0.5) * 0.05;
    const r = 0.135 + 0.03 * fr(k + 9);
    const y = 0.5 + 0.1 * fr(k + 20);
    const col = green[k % 3];
    b.loft([[y - 0.06, 0.04, r * 0.8, r * 0.85, FLAT, 0, x, scl(col, 0.55)], [y + r * 0.45, 0.04, r, r * 1.05, FLAT, 0, x, col], [y + r * 1.15, 0.04, r * 0.78, r * 0.82, FLAT, 0, x, scl(col, 1.2)], [y + r * 1.6, 0.04, r * 0.28, r * 0.3, FLAT, 0, x, scl(col, 1.35)]], 7, col, 2);
  }
  // petunias hanging over the front plank (to -z, away from the tables) in the second tint
  for (let k = 0; k < 18; k++) {
    const x = -0.46 + (k / 17) * 0.92 + (fr(k + 40) - 0.5) * 0.04;
    const low = fr(k + 60);
    const y = 0.51 - 0.12 * low;
    const z = -0.16 - 0.065 * Math.min(1, low * 2);
    b.set({ tint: 0 });
    if (k % 2 === 0) b.disc([x + 0.02, y - 0.015, z + 0.006], [0.1, 0.5, -1], 0.052, 5, scl(green[k % 3], 1.3));
    b.set({ tint: 2 });
    b.disc([x, y, z], [(fr(k + 80) - 0.5) * 0.6, 0.35 + 0.5 * (1 - low), -1], 0.026 + 0.01 * fr(k + 99), 5, k % 4 === 0 ? scl(WHITE, 0.7) : WHITE);
  }
  // a menu stand: a foot, a post, a slanted board with two pages under a small lamp
  b.set({ tag: VARIANT.TERRACE_MENU, tint: 0 });
  b.tube([0, 0, 0], [0, 0.025, 0], 0.17, 0.16, 8, C.dark, 2);
  b.tube([0, 0.02, 0.03], [0, 1.05, 0.03], 0.016, 0.016, 5, C.dark, 0);
  b.box([0, 1.13, 0], [0.5, 0.36, 0.03], rgb('#3A2A1C'), 0, 0.75);
  for (const x of [-0.112, 0.112]) {
    b.at([x, 1.13, 0], 0, 0.75, 0, () => {
      b.panel([0, 0, -0.018], 0.2, 0.3, 0, rgb('#EFE8D6'));
      b.panel([0, 0.115, -0.021], 0.11, 0.022, 0, rgb('#7A1E2B'));
      for (let q = 0; q < 6; q++) b.panel([-0.012, 0.075 - q * 0.034, -0.021], 0.13 - 0.02 * (q % 2), 0.01, 0, rgb('#4A443C'));
    });
  }
  // a gas heater: the bottle in its drum, the pole, the burner, the dish 2.2 m up
  const heater = (tag, on) => {
    b.set({ tag, tint: 0 });
    b.tube([0, 0, 0], [0, 0.04, 0], 0.24, 0.24, 9, C.dark, 2);
    b.tube([0, 0.04, 0], [0, 0.78, 0], 0.18, 0.17, 9, rgb('#8C9094'), 2);
    b.tube([0, 0.78, 0], [0, 1.84, 0], 0.03, 0.03, 6, C.steel, 0);
    b.tube([0, 1.84, 0], [0, 2.08, 0], 0.075, 0.095, 9, on ? [3.4, 1.0, 0.22] : rgb('#6E7276'), 0);
    b.tube([0, 2.08, 0], [0, 2.11, 0], 0.13, 0.41, 12, rgb('#B9BDC0'), 1);
    b.tube([0, 2.11, 0], [0, 2.22, 0], 0.42, 0.09, 12, C.chrome, 2);
  };
  heater(VARIANT.TERRACE_HEATER, false);
  heater(VARIANT.TERRACE_HEATER_ON, true);
  // a string of bulbs: two poles, the wire in a shallow curve 2.4 m up, seven bulbs
  const H = 2.52;
  const sag = 0.16;
  const wy = (t) => H - 4 * sag * t * (1 - t);
  b.set({ tag: 16 + VARIANT.TERRACE_STRING, tint: 0 });
  for (const s of [-1, 1]) {
    b.tube([(s * TERRACE_SPAN) / 2, 0, 0], [(s * TERRACE_SPAN) / 2, H + 0.03, 0], 0.02, 0.016, 5, C.dark, 2);
    b.box([(s * TERRACE_SPAN) / 2, 0.02, 0], [0.24, 0.04, 0.24], C.dark);
  }
  const N = 7;
  for (let k = 0; k < N; k++) {
    const t0 = k / N;
    const t1 = (k + 1) / N;
    b.tube([(t0 - 0.5) * TERRACE_SPAN, wy(t0), 0], [(t1 - 0.5) * TERRACE_SPAN, wy(t1), 0], 0.005, 0.005, 3, C.dark, 0);
  }
  for (const [tag, glow] of [
    [VARIANT.TERRACE_STRING, 0],
    [VARIANT.TERRACE_STRING_LIT, 1],
  ]) {
    for (let k = 0; k < N; k++) {
      const t = (k + 0.5) / N;
      const x = (t - 0.5) * TERRACE_SPAN;
      const y = wy(t);
      b.set({ tag });
      b.tube([x, y - 0.045, 0], [x, y, 0], 0.014, 0.012, 4, C.dark, 0);
      b.tube([x, y - 0.085, 0], [x, y - 0.045, 0], 0.03, 0.016, 5, glow ? [7.5, 4.6, 1.9] : rgb('#D9CDB0'), 0);
      b.tube([x, y - 0.115, 0], [x, y - 0.085, 0], 0.012, 0.03, 5, glow ? [7.5, 4.6, 1.9] : rgb('#E6DCC4'), 1);
    }
  }
  b.set({ tag: 0, tint: 0 });
  return b.done();
}

/**
 * The things of a fire show (life.md 6.5, the Strelka after dark). Colours above 1 glow by the part over 1
 * (gearRender.js): the flames light themselves, the lamp light is asked for by the scene.
 */
function buildFire() {
  const b = new GearBuilder();
  const R = 0.62;
  const py = 1.13;
  const pz = -0.27;
  const hot = [9, 6.4, 3];
  const mid = [6.5, 2.6, 0.5];
  const red = [2.6, 0.5, 0.05];
  const mix = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);
  b.set({ tag: VARIANT.FIRE_POI, move: MOVE.POI, a: py, b: pz });
  for (const s of [-1, 1]) {
    const x = s * 0.4;
    b.box([x, py + R * 0.5, pz], [0.008, R, 0.008], C.steel);
    // the burning wick and the trail the eye keeps of it: an arc behind the ball, thinning and going red
    const N = 13;
    const n = 6;
    const ring = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N;
      // (from just before the ball to a third of a turn behind it)
      const phi = 0.13 - 2.1 * t;
      const w = k === 0 || k === N ? 0.002 : t < 0.09 ? 0.07 : 0.066 * (1 - t) ** 0.8 + 0.006;
      const c = t < 0.3 ? mix(hot, mid, t / 0.3) : mix(mid, red, (t - 0.3) / 0.7);
      const cy = Math.cos(phi);
      const cz = -Math.sin(phi);
      const row = [];
      for (let q = 0; q < n; q++) {
        const a = (q / n) * 6.2832;
        const out = Math.cos(a);
        const side = Math.sin(a) * 0.75;
        const nl = Math.hypot(out, side);
        row.push(b.vert([x + side * w, py + cy * (R + out * w), pz + cz * (R + out * w)], [side / nl, (cy * out) / nl, (cz * out) / nl], c));
      }
      ring.push(row);
    }
    for (let k = 0; k < N; k++) {
      for (let q = 0; q < n; q++) {
        const p = ring[k][q];
        const p1 = ring[k][(q + 1) % n];
        const r = ring[k + 1][q];
        const r1 = ring[k + 1][(q + 1) % n];
        b.i.push(p, r, p1, p1, r, r1);
      }
    }
  }
  // a shallow steel bowl on three short legs with a flame on it
  b.set({ tag: VARIANT.FIRE_BOWL, move: 0 });
  b.tube([0, 0.12, 0], [0, 0.2, 0], 0.09, 0.17, 10, C.dark, 1);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.0944;
    b.tube([Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13], [Math.cos(a) * 0.08, 0.14, Math.sin(a) * 0.08], 0.009, 0.009, 3, C.dark, 0);
  }
  b.set({ move: MOVE.FLAME, a: 0.18 });
  const flame = (x, z, h, w) =>
    b.loft([[0, 0.75, hot], [0.2, 1, hot], [0.5, 0.62, mix(hot, mid, 0.6)], [0.78, 0.28, mid], [1, 0.03, red]].map(([t, r, c]) => [0.18 + h * t, z, w * r, w * r, FLAT, 0, x, c]), 6, mid, 0);
  flame(0, 0, 0.42, 0.11);
  flame(0.07, 0.03, 0.27, 0.07);
  flame(-0.06, -0.04, 0.3, 0.075);
  b.set({ tag: 0, move: 0 });
  return b.done();
}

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
