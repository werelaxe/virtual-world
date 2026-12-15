/**
 * Procedural models of the rat and the cat: geometry as plain typed arrays (no three.js), unit tested in node.
 *
 * A model is built in its **rest pose**: standing, legs hanging straight down from their joints, tail straight
 * back, head level. The vertex shader (render.js) re-poses every vertex each frame from a handful of
 * per-instance numbers (pose.js): where the hip and shoulder joints are, where each foot is, the angle of each
 * paw, the head joint and its pitch and yaw, the tail's curve. So one mesh walks, trots, bounds, sits, loafs,
 * stretches and swims.
 *
 * Modelling space: x to the animal's right, y up, z forward (towards the nose), metres at scale 1; the origin is
 * on the ground under the middle of the body. The shader maps z onto the compass heading, which mirrors the
 * model, so the index buffer is written with the opposite winding (see `Builder.finish`).
 *
 * Vertex attributes besides position and normal:
 * - `rig` (x4): `x` part: 0 body (neck included), 1 head (ears included), 2 leg, 3 tail, 4 eye;
 *   body: `y` weight of the head transform (the neck blends from the body into the head);
 *   head: `y` ear side (0 not an ear, -1 left, +1 right), `z` height up the ear 0..1;
 *   leg: `y` leg (0 front left, 1 front right, 2 hind left, 3 hind right), `z` segment 0..2 (3: the toes), `w`
 *   weight of the segment above (of the body for segment 0) at this ring: the joints bend smoothly;
 *   tail: `y` position along the tail 0 (base) .. 1 (tip);
 *   eye: `y` side -1 / +1.
 * - `paint` (x4): `x` region (`REGION`), `y` how readily the coat turns white here 0..1 (belly, chest, chin and
 *   paws high, the back low), `z` stripe coordinate (tabby stripes are its integer steps), `w` baked shade.
 */

/** Paint regions. */
export const REGION = Object.freeze({ FUR: 0, NOSE: 1, EAR_IN: 2, EYE: 3, PAD: 4, SKIN: 5 });

/** Parts. */
export const PART = Object.freeze({ BODY: 0, HEAD: 1, LEG: 2, TAIL: 3, EYE: 4 });

/**
 * Rest rigs (modelling metres). `hip`, `shoulder`, `neck`, `tailBase` are `[y, z]`; leg lengths are the three
 * segments from the joint down; `ear` and `eye` are the right-hand ones `[x, y, z(, radius)]`.
 */
export const RIGS = Object.freeze({
  cat: {
    hip: [0.21, -0.13],
    shoulder: [0.21, 0.1],
    neck: [0.272, 0.192],
    tailBase: [0.222, -0.198],
    legX: [0.034, 0.045],
    front: [0.098, 0.092, 0.034],
    hind: [0.1, 0.104, 0.066],
    tail: { length: 0.3, r0: 0.0185, r1: 0.0125 },
    ear: [0.0281, 0.3217, 0.2028],
    eye: [0.0211, 0.2925, 0, 0.0099],
    body: [
      // z, centre y, half width, top radius, bottom radius, head weight
      [-0.222, 0.212, 0, 0, 0, 0],
      [-0.214, 0.212, 0.034, 0.03, 0.034, 0],
      [-0.19, 0.211, 0.054, 0.046, 0.058, 0],
      [-0.15, 0.208, 0.062, 0.05, 0.075, 0],
      [-0.098, 0.205, 0.06, 0.048, 0.077, 0],
      [-0.045, 0.204, 0.058, 0.048, 0.074, 0],
      [0.005, 0.207, 0.06, 0.051, 0.078, 0],
      [0.055, 0.213, 0.062, 0.053, 0.082, 0],
      [0.1, 0.221, 0.056, 0.051, 0.078, 0],
      [0.135, 0.234, 0.048, 0.047, 0.066, 0],
      [0.162, 0.25, 0.043, 0.042, 0.054, 0.4],
      [0.185, 0.266, 0.04, 0.038, 0.045, 0.8],
      [0.205, 0.279, 0.036, 0.033, 0.036, 1],
      [0.212, 0.283, 0, 0, 0, 1],
    ],
    head: [
      [0.1747, 0.2947, 0.0, 0.0, 0.0],
      [0.1801, 0.2947, 0.0302, 0.0281, 0.0281],
      [0.192, 0.2958, 0.0432, 0.0378, 0.0378],
      [0.2082, 0.2947, 0.0497, 0.04, 0.0421],
      [0.2266, 0.2914, 0.0497, 0.0378, 0.0421],
      [0.2417, 0.286, 0.0432, 0.0324, 0.0367],
      [0.2536, 0.2796, 0.0324, 0.0184, 0.0302],
      [0.2622, 0.2763, 0.0259, 0.014, 0.0238],
      [0.2687, 0.2763, 0.0184, 0.0108, 0.0173],
      [0.2719, 0.2774, 0.0, 0.0, 0.0],
    ],
    // radii [rx, rz] at the rings of each segment, top to bottom: front upper, front lower, front paw, hind ...
    frontR: [
      [[0.027, 0.038], [0.021, 0.026], [0.017, 0.019]],
      [[0.019, 0.021], [0.016, 0.018], [0.0135, 0.015]],
      [[0.013, 0.014], [0.0145, 0.018]],
    ],
    hindR: [
      [[0.036, 0.056], [0.028, 0.04], [0.019, 0.023]],
      [[0.021, 0.027], [0.016, 0.02], [0.012, 0.014]],
      [[0.0105, 0.012], [0.013, 0.017]],
    ],
    toe: [0.012, 0.011],
    earShape: { w: 0.041, h: 0.0443, round: 0, thick: 0.004, tilt: 0.34, lean: -0.12 },
    sides: { body: 12, head: 12, leg: 6, tail: 6 },
    tailRings: 12,
  },
  rat: {
    hip: [0.04, -0.062],
    shoulder: [0.038, 0.044],
    neck: [0.052, 0.082],
    tailBase: [0.046, -0.106],
    legX: [0.017, 0.022],
    front: [0.02, 0.019, 0.013],
    hind: [0.022, 0.026, 0.038],
    tail: { length: 0.2, r0: 0.0068, r1: 0.0016 },
    ear: [0.0125, 0.071, 0.087],
    eye: [0.0145, 0.0618, 0, 0.0042],
    body: [
      [-0.118, 0.048, 0, 0, 0, 0],
      [-0.111, 0.048, 0.02, 0.017, 0.018, 0],
      [-0.092, 0.05, 0.033, 0.028, 0.031, 0],
      [-0.064, 0.05, 0.04, 0.032, 0.037, 0],
      [-0.034, 0.049, 0.039, 0.031, 0.036, 0],
      [-0.004, 0.047, 0.035, 0.029, 0.033, 0],
      [0.026, 0.046, 0.03, 0.026, 0.029, 0],
      [0.051, 0.047, 0.024, 0.022, 0.025, 0],
      [0.068, 0.05, 0.02, 0.019, 0.02, 0.5],
      [0.08, 0.053, 0.017, 0.017, 0.017, 1],
      [0.085, 0.054, 0, 0, 0, 1],
    ],
    head: [
      [0.071, 0.056, 0, 0, 0],
      [0.077, 0.056, 0.016, 0.016, 0.015],
      [0.09, 0.057, 0.021, 0.019, 0.017],
      [0.105, 0.055, 0.019, 0.016, 0.016],
      [0.12, 0.051, 0.0145, 0.0125, 0.0125],
      [0.133, 0.047, 0.0095, 0.0085, 0.0085],
      [0.142, 0.045, 0.0055, 0.0055, 0.0055],
      [0.147, 0.045, 0, 0, 0],
    ],
    frontR: [
      [[0.012, 0.016], [0.008, 0.009], [0.006, 0.0065]],
      [[0.0055, 0.006], [0.0045, 0.005]],
      [[0.004, 0.0045], [0.0045, 0.006]],
    ],
    hindR: [
      [[0.014, 0.02], [0.011, 0.014], [0.008, 0.009]],
      [[0.0065, 0.007], [0.005, 0.0055]],
      [[0.0042, 0.0045], [0.0048, 0.0065]],
    ],
    toe: [0.006, 0.006],
    earShape: { w: 0.022, h: 0.016, round: 1, thick: 0.0015, tilt: 0.55, lean: -0.35 },
    sides: { body: 10, head: 10, leg: 5, tail: 5 },
    tailRings: 12,
  },
});

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

class Builder {
  constructor() {
    this.pos = [];
    this.rig = [];
    this.paint = [];
    this.idx = [];
  }

  /** @returns {number} vertex index */
  vert(p, rig, paint) {
    const i = this.pos.length / 3;
    this.pos.push(p[0], p[1], p[2]);
    this.rig.push(rig[0] || 0, rig[1] || 0, rig[2] || 0, rig[3] || 0);
    this.paint.push(paint[0] || 0, paint[1] || 0, paint[2] || 0, paint[3] === undefined ? 1 : paint[3]);
    return i;
  }

  tri(a, b, c) {
    this.idx.push(a, b, c);
  }

  /** Area-weighted vertex normals. */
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
    const normal = this._normals(position);
    // Wound counter-clockwise seen from outside in modelling space; the shader's map onto the world mirrors
    // the model, so the index buffer gets the opposite order.
    const index = new Uint16Array(this.idx.length);
    for (let t = 0; t < this.idx.length; t += 3) {
      index[t] = this.idx[t];
      index[t + 1] = this.idx[t + 2];
      index[t + 2] = this.idx[t + 1];
    }
    return {
      position,
      normal,
      rig: new Float32Array(this.rig),
      paint: new Float32Array(this.paint),
      index,
      vertices: position.length / 3,
      triangles: index.length / 3,
    };
  }
}

/* ------------------------------------------------------------------------------------------- tubes */

/**
 * Skin over a list of rings. A ring is `{c, a, u, rs, ru, n, rig, paint}`: centre, unit axis (direction of the
 * tube), unit "up" perpendicular to it, radii along the side (`u x a`) and along up, and per-vertex attribute
 * functions of the angle (0 at up, increasing towards the side). A ring with zero radii is an apex.
 * Triangles come out counter-clockwise seen from outside (checked by the tests' signed volume).
 * @param {Builder} b
 * @param {Array<Object>} rings
 * @param {number} sides
 */
function tube(b, rings, sides) {
  const ids = [];
  for (const r of rings) {
    const s = [r.u[1] * r.a[2] - r.u[2] * r.a[1], r.u[2] * r.a[0] - r.u[0] * r.a[2], r.u[0] * r.a[1] - r.u[1] * r.a[0]];
    const apex = r.rs <= 0 && r.ru <= 0;
    const ring = [];
    const n = apex ? 1 : sides;
    for (let j = 0; j < n; j++) {
      const phi = apex ? 0 : (j / sides) * Math.PI * 2;
      const sp = Math.sin(phi);
      const cp = Math.cos(phi);
      const ru = typeof r.ru === 'function' ? r.ru(cp) : r.ru;
      const p = [0, 1, 2].map((k) => r.c[k] + s[k] * r.rs * sp + r.u[k] * ru * cp);
      ring.push(b.vert(p, r.rig(phi), r.paint(phi)));
    }
    ids.push(ring);
  }
  for (let k = 0; k < ids.length - 1; k++) {
    const r0 = ids[k];
    const r1 = ids[k + 1];
    for (let j = 0; j < sides; j++) {
      const j1 = (j + 1) % sides;
      if (r0.length === 1 && r1.length === 1) continue;
      if (r0.length === 1) b.tri(r0[0], r1[j], r1[j1]);
      else if (r1.length === 1) b.tri(r0[j], r1[0], r0[j1]);
      else {
        b.tri(r0[j], r1[j], r0[j1]);
        b.tri(r0[j1], r1[j], r1[j1]);
      }
    }
  }
}

/** Ring radius along "up" for a station with different top and bottom radii. */
const updown = (top, bottom) => (cp) => (cp >= 0 ? top : bottom);

/* --------------------------------------------------------------------------------------- the parts */

function body(b, R, white, stripeK) {
  const rings = R.body.map((st) => {
    const [z, cy, rx, ryT, ryB, w] = st;
    return {
      c: [0, cy, z],
      a: [0, 0, 1],
      u: [0, 1, 0],
      rs: rx,
      ru: rx > 0 ? updown(ryT, ryB) : 0,
      rig: () => [0, w],
      paint: (phi) => {
        const v = (1 - Math.cos(phi)) / 2; // 0 on the back, 1 under the belly
        const chest = sstep(R.shoulder[1] - 0.02, R.shoulder[1] + 0.04, z) * sstep(0.35, 0.8, v);
        const p = clamp01(v * 0.82 + chest * 0.35 + w * 0.2 * v);
        const shade = 0.78 + 0.22 * (1 - v * v);
        return [0, white ? p : v, z * stripeK + v * 0.45, shade];
      },
    };
  });
  tube(b, rings, R.sides.body);
}

function head(b, R, rat) {
  const z0 = R.head[0][0];
  const z1 = R.head[R.head.length - 1][0];
  const rings = R.head.map((st) => {
    const [z, cy, rx, ryT, ryB] = st;
    const f = (z - z0) / (z1 - z0);
    return {
      c: [0, cy, z],
      a: [0, 0, 1],
      u: [0, 1, 0],
      rs: rx,
      ru: rx > 0 ? updown(ryT, ryB) : 0,
      rig: () => [1, 0, 0],
      paint: (phi) => {
        const v = (1 - Math.cos(phi)) / 2;
        const front = sstep(0.62, 0.9, f);
        let region = 0;
        // the rat's pink nose tip (the cat's nose leather is painted in the shader, see render.js)
        if (rat && f > 0.93 && (rx === 0 || Math.cos(phi) > -0.2)) region = 1;
        const p = clamp01(0.08 + 0.5 * v + 0.35 * front * v + 0.28 * front);
        return [region, p, z * (rat ? 0 : 85) + Math.abs(Math.sin(phi)) * 0.8, 0.82 + 0.18 * (1 - v)];
      },
    };
  });
  tube(b, rings, R.sides.head);
}

/** Half width and centre of the head loft at z (for placing eyes and ears on its surface). */
function headSection(R, z) {
  const H = R.head;
  for (let k = 0; k < H.length - 1; k++) {
    const a = H[k];
    const c = H[k + 1];
    if (z >= a[0] && z <= c[0]) {
      const t = (z - a[0]) / (c[0] - a[0] || 1);
      return { cy: a[1] + (c[1] - a[1]) * t, rx: a[2] + (c[2] - a[2]) * t, ryT: a[3] + (c[3] - a[3]) * t, ryB: a[4] + (c[4] - a[4]) * t };
    }
  }
  return { cy: H[0][1], rx: 0, ryT: 0, ryB: 0 };
}

/** Is a point inside the head loft? */
function insideHead(R, x, y, z) {
  const s = headSection(R, z);
  if (s.rx <= 0) return false;
  const ry = y >= s.cy ? s.ryT : s.ryB;
  return (x / s.rx) ** 2 + ((y - s.cy) / ry) ** 2 < 1;
}

/**
 * Where the eye sits: the eye centre at height y and side x is moved along z (cat: looking forward) or
 * sideways (rat: eyes on the sides) until it is half out of the head surface. Writes R.eye[2].
 */
export function eyeCentre(R, rat) {
  const [ex, ey, , er] = R.eye;
  if (rat) {
    // the rat's eye is on the side of the head at about 40 % of the head's length
    const z = R.head[0][0] + (R.head[R.head.length - 1][0] - R.head[0][0]) * 0.47;
    return [ex, ey, z, er];
  }
  let lo = R.head[1][0];
  let hi = R.head[R.head.length - 1][0];
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (insideHead(R, ex, ey, m)) lo = m;
    else hi = m;
  }
  return [ex, ey, lo - er * 0.35, er];
}

function eyes(b, R, rat) {
  const [ex, ey, ez, er] = eyeCentre(R, rat);
  const rings = 5;
  const segs = 8;
  // almond: wider than tall, shallow in depth
  const sx = rat ? 1 : 1.12;
  const sy = rat ? 1 : 0.82;
  const sz = rat ? 0.85 : 0.62;
  for (const side of [1, -1]) {
    // the eye looks forward and a little out (cat) or out (rat)
    const yaw = side * (rat ? 1.15 : 0.32);
    const cy = Math.cos(yaw);
    const syw = Math.sin(yaw);
    const ids = [];
    for (let i = 0; i <= rings; i++) {
      const th = (i / rings) * Math.PI; // 0 at the front pole
      const row = [];
      const n = i === 0 || i === rings ? 1 : segs;
      for (let j = 0; j < n; j++) {
        const ph = (j / segs) * Math.PI * 2;
        // local: z out of the eye, x across, y up
        const lz = Math.cos(th) * er * sz;
        const lx = Math.sin(th) * Math.cos(ph) * er * sx;
        const ly = Math.sin(th) * Math.sin(ph) * er * sy;
        const wx = side * ex + lx * cy + lz * syw;
        const wz = ez - lx * syw + lz * cy;
        row.push(b.vert([wx, ey + ly, wz], [4, side], [3, 0, 0, 1]));
      }
      ids.push(row);
    }
    for (let i = 0; i < rings; i++) {
      const r0 = ids[i];
      const r1 = ids[i + 1];
      for (let j = 0; j < segs; j++) {
        const j1 = (j + 1) % segs;
        const t = (a, c, d) => b.tri(a, c, d);
        if (r0.length === 1) t(r0[0], r1[j], r1[j1]);
        else if (r1.length === 1) t(r0[j], r1[0], r0[j1]);
        else {
          t(r0[j], r1[j], r0[j1]);
          t(r0[j1], r1[j], r1[j1]);
        }
      }
    }
  }
}

/**
 * Ears: a thin leaf standing on the head, its hollow facing forward. `round` 0 makes the cat's triangle,
 * 1 the rat's rounded flap. Front face pink (or skin), back face fur.
 */
function ears(b, R, rat) {
  const E = R.earShape;
  const [bx, by, bz] = R.ear;
  const n = E.round ? 6 : 2;
  for (const side of [1, -1]) {
    // outline in the ear's own plane: u across (towards the outside of the head), v up
    const out = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      if (E.round) {
        const a = Math.PI * t;
        out.push([-Math.cos(a) * E.w * 0.5, Math.sin(a) * E.h + (1 - Math.sin(a)) * 0.0, t]);
      } else {
        // triangle: inner base corner, tip (a little to the outside), outer base corner
        const pts = [
          [-E.w * 0.5, 0],
          [E.w * 0.18, E.h],
          [E.w * 0.5, 0],
        ];
        out.push([pts[k][0], pts[k][1], t]);
      }
    }
    // the ear plane: faces forward, tilted outwards by `tilt` and leaning back by `lean`
    const tilt = E.tilt;
    const lean = E.lean;
    const place = (u, v, d) => {
      // in the ear frame: x across (outwards), y up, z out of the hollow (forward)
      let x = u;
      let y = v;
      let z = d;
      // lean back: rotate about x
      const cl = Math.cos(lean);
      const sl = Math.sin(lean);
      [y, z] = [y * cl - z * sl, y * sl + z * cl];
      // tilt outwards: rotate about z
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      [x, y] = [x * ct + y * st, -x * st + y * ct];
      return [side * (bx + x), by + y, bz + z];
    };
    const front = [];
    const back = [];
    const centreF = [];
    for (const [u, v, t] of out) {
      const h = v / E.h;
      front.push(b.vert(place(u, v, E.thick * 0.5 * (1 - h)), [1, side, h], [rat ? 5 : 2, rat ? 0.9 : 0.05, 0, 0.75]));
      back.push(b.vert(place(u, v, -E.thick * 0.5 * (1 - h)), [1, side, h], [rat ? 5 : 0, rat ? 0.6 : 0.05, 0, 0.9]));
    }
    // the hollow: a centre point set back, so the inner face is a shallow cup
    centreF.push(b.vert(place(0, E.h * 0.33, -E.thick * 0.2), [1, side, 0.33], [rat ? 5 : 2, 0.05, 0, 0.55]));
    const base0 = b.vert(place(0, -E.h * 0.08, 0), [1, side, 0], [0, 0.05, 0, 0.8]);
    const c = centreF[0];
    const tri = (p, q, r) => (side > 0 ? b.tri(p, q, r) : b.tri(p, r, q));
    for (let k = 0; k < out.length - 1; k++) {
      // front (towards +z): order so that the normal points forward for the right ear
      tri(c, front[k + 1], front[k]);
      tri(back[k], back[k + 1], base0);
    }
    tri(c, front[0], base0);
    tri(c, base0, front[out.length - 1]);
    // rim
    for (let k = 0; k < out.length - 1; k++) {
      tri(front[k], front[k + 1], back[k + 1]);
      tri(front[k], back[k + 1], back[k]);
    }
  }
}

/**
 * Legs, hanging straight down from their joints in the rest pose.
 * @param {Builder} b
 */
function legs(b, R, rat, white) {
  for (let leg = 0; leg < 4; leg++) {
    const front = leg < 2;
    const side = leg % 2 === 0 ? -1 : 1;
    const joint = front ? R.shoulder : R.hip;
    const L = front ? R.front : R.hind;
    const radii = front ? R.frontR : R.hindR;
    const x = side * R.legX[front ? 0 : 1];
    const total = L[0] + L[1] + L[2];
    const rings = [];
    let y0 = joint[0];
    for (let s = 0; s < 3; s++) {
      const rr = radii[s];
      for (let k = 0; k < rr.length; k++) {
        const t = rr.length === 1 ? 0 : k / (rr.length - 1);
        // the first ring of segment 0 starts inside the body, above the joint
        const lift = s === 0 && k === 0 ? (front ? 0.03 : 0.035) * (rat ? 0.35 : 1) : 0;
        const y = y0 - L[s] * t + lift;
        // weight of the segment above (body for segment 0) at this ring
        let w = 0;
        if (k === 0) w = s === 0 ? 0.92 : 0.5;
        else if (k === 1 && s === 0) w = front ? 0.25 : 0.4;
        const depth = (joint[0] - y) / total;
        const skin = rat && s === 2;
        rings.push({
          c: [x, y, joint[1]],
          a: [0, -1, 0],
          u: [0, 0, 1],
          rs: rr[k][0],
          ru: rr[k][1],
          rig: () => [2, leg, s, w],
          paint: (phi) => {
            const p = clamp01(white ? 0.5 + 0.45 * depth : 0.3 + 0.5 * depth);
            const shade = 0.72 + 0.28 * (1 - depth * 0.6);
            return [skin ? 5 : 0, p, y * 55 + Math.cos(phi) * 0.1, shade];
          },
        });
      }
      y0 -= L[s];
    }
    // the toes: a bulb at the bottom reaching forward, then the pad
    const tip = y0;
    const toe = R.toe;
    const last = rings[rings.length - 1];
    rings.push({
      c: [x, tip + toe[1] * 0.35, joint[1] + toe[0] * 0.55],
      a: [0, -0.55, 0.83],
      u: [0, 0.83, 0.55],
      rs: last.rs * 0.95,
      ru: last.ru * 0.62,
      rig: () => [2, leg, 3, 0.35],
      paint: () => [rat ? 5 : 0, white ? 0.97 : 0.9, 0, 0.8],
    });
    rings.push({
      c: [x, tip + toe[1] * 0.12, joint[1] + toe[0] * 1.05],
      a: [0, -0.2, 1],
      u: [0, 1, 0.2],
      rs: 0,
      ru: 0,
      rig: () => [2, leg, 3, 0],
      paint: () => [rat ? 5 : 4, 1, 0, 0.7],
    });
    tube(b, rings, R.sides.leg);
  }
}

function tail(b, R, rat) {
  const T = R.tail;
  const n = R.tailRings;
  const [ty, tz] = R.tailBase;
  const rings = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    // furry cat tails keep their thickness and end in a rounded tip; rat tails taper to a point
    let r = rat ? T.r0 + (T.r1 - T.r0) * Math.pow(u, 0.8) : T.r0 + (T.r1 - T.r0) * Math.min(1, u / 0.85);
    if (!rat && u > 0.9) r *= Math.sqrt(Math.max(0, 1 - ((u - 0.9) / 0.1) ** 2));
    if (k === n) r = 0;
    rings.push({
      c: [0, ty, tz - u * T.length + (k === 0 ? 0.012 : 0)],
      a: [0, 0, -1],
      u: [0, 1, 0],
      rs: r,
      ru: r,
      rig: () => [3, k === 0 ? 0 : u],
      paint: (phi) => {
        const v = (1 - Math.cos(phi)) / 2;
        return [rat ? 5 : 0, rat ? v * 0.8 : clamp01(0.1 + 0.22 * u), u * T.length * (rat ? 160 : 30), 0.85 + 0.15 * (1 - v)];
      },
    });
  }
  tube(b, rings, R.sides.tail);
}

const cache = new Map();

/**
 * The model of a species.
 * @param {'cat'|'rat'} kind
 * @returns {{position: Float32Array, normal: Float32Array, rig: Float32Array, paint: Float32Array,
 *   index: Uint16Array, vertices: number, triangles: number, R: Object, eye: number[]}}
 */
export function animalModel(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const R = RIGS[kind];
  if (!R) throw new Error(`animalModel: unknown kind ${kind}`);
  const rat = kind === 'rat';
  const b = new Builder();
  body(b, R, true, rat ? 0 : 44);
  head(b, R, rat);
  eyes(b, R, rat);
  ears(b, R, rat);
  legs(b, R, rat, true);
  tail(b, R, rat);
  const out = b.finish();
  out.R = R;
  out.eye = eyeCentre(R, rat);
  cache.set(kind, out);
  return out;
}

/**
 * Signed volume of a closed mesh in modelling space with the modelling winding (the reverse of the stored
 * index order). Positive when the triangles face outwards. For the tests.
 */
export function signedVolume(model) {
  const p = model.position;
  const idx = model.index;
  let v = 0;
  for (let t = 0; t < idx.length; t += 3) {
    // stored order is (a, c, b) of the modelling order (a, b, c)
    const a = idx[t] * 3;
    const c = idx[t + 1] * 3;
    const b = idx[t + 2] * 3;
    v += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
  }
  return v;
}
