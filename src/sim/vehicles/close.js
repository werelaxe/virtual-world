/**
 * The close-up level of the road vehicles: what one sees standing beside a car (within about 15 m). Pure and
 * DOM-free like build.js, whose loft it reuses with a finer cross-section:
 *
 * - the side is no slab: the door skin tucks in towards the sill, swells to a character line under the handles,
 *   is undercut above it and leans in to the belt; the wings flare a little round the wheel arches, which are round
 *   (18 stations each, not 8);
 * - the side glass sits behind a sill moulding and under a door frame, with a black frame at its ends and at the
 *   B-pillar; the screens have their black borders (cowl, header, the ends of the rear glass);
 * - wheels of 28 segments: a tyre with shoulders and a bulging sidewall, a rim with a lip, a face in which the
 *   shader cuts the openings between the spokes (batch.js, `VV_CLOSE`), and behind them the barrel, the brake disc
 *   and its hub in real depth;
 * - mirrors on their stalks, door handles, wipers on the windscreen (and on the rear glass of a hatchback), an
 *   aerial (a fin, or a whip on the old ones), the exhaust pipe under the rear bumper, mud flaps on some.
 *
 * The bodies of special.js (motorcycles, working machines, coaches) and the wedding cars have no close-up level:
 * `hasClose(b)` is false and they keep their near one.
 *
 * ```js
 * const lod = buildCloseLod(BODY);      // { name: 'close', perType: [...], index: [block of type i or -1] }
 * const packed = packCloseLod(lod);     // as packLod, plus `index`
 * ```
 */
import { BODY, MAT, frontAxleZ, rearAxleZ, wheelX } from './catalog.js';
import { roundedBox } from './shapes.js';
import { Soup, bodyInfo, topRounding, section, quadMat, loftBody, interp, extras, plates, underShadow, packLod } from './build.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp2 = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];

/** Has this body a close-up level of its own? */
export function hasClose(b) {
  return !b.build && !(b.extras && b.extras.includes('wedding'));
}

/** Meaning of the 20 segments of the close-up ring: 0..7 as in build.js, 8 the sill moulding of the side glass, 9 the door frame above it. */
const MEANING = [0, 0, 1, 2, 3, 3, 3, 3, 4, 4, 8, 8, 5, 5, 5, 9, 6, 6, 7, 7];
const RING = MEANING.map((_, i) => i).concat([MEANING.length]);
/** Width of the black frame at the ends of the side glass and of the borders of the screens, metres. */
const FRAME = 0.035;

/**
 * The half cross-section at `u` for the close-up level: 21 points from the bottom centre round the right side to
 * the top centre, shaped on the 14 of build.js `section`.
 */
export function sectionClose(b, info, u) {
  const sc = section(b, info, u);
  const r = sc.ring;
  const hw = sc.hw;
  const car = b.cls === 'car';
  const cargo = u > info.cabEnd;
  // how near a wheel arch: 1 over the wheel, falling to 0 within 0.14 m beyond the arch
  let near = 0;
  for (const a of info.axles) {
    const d = Math.abs(u - a) - info.archR;
    near = Math.max(near, d <= 0 ? 1 : clamp01(1 - d / 0.14));
  }
  // the box of a truck is a box: no tuck, no line, no flare
  const k = cargo ? 0 : 1;
  const flare = (car ? 0.014 : 0.008) * near * near * k;
  const tuck = (car ? 0.05 : 0.022) * k;
  const ySill = r[2][1];
  const ySide0 = r[3][1];
  const A = r[7];
  const B = r[9];
  const span = A[1] - ySide0;
  // the character line: 0.2 m under the belt where the body is tall enough, else squeezed with it (nose, tail)
  const yC = Math.min(Math.max(sc.belt - 0.2, ySide0 + 0.25 * span), ySide0 + 0.8 * span);
  const up = A[1] - yC;
  const ks = clamp01(up / 0.2) * k;
  const y0 = b.gc + 0.16;
  const tuckAt = (y) => tuck * Math.pow(1 - clamp01((y - y0) / Math.max(0.05, yC - y0)), 1.7);
  const door = (f, fl) => {
    const y = ySide0 + (yC - ySide0) * f;
    return [hw - tuckAt(y) + flare * fl, y];
  };
  const c2 = lerp2(r[1], r[2], 0.7);
  c2[1] -= 0.3 * (ySill - r[1][1]);
  const Ab = [A[0] - 0.011 * ks, A[1] - 0.003 * ks];
  // the glass lies 5 mm behind its moulding and its frame
  const dx = B[0] - Ab[0];
  const dy = B[1] - Ab[1];
  const dl = Math.hypot(dx, dy) || 1;
  const nx = dy / dl;
  const ny = -dx / dl;
  const g = sc.g * k;
  const glass = (f, out) => {
    const p = lerp2(Ab, B, f);
    return [p[0] + nx * out, p[1] + ny * out];
  };
  sc.ring = [
    r[0],
    r[1],
    c2,
    // the bottom edge of the skin turns in 2 cm: the rocker's underside, the return flange of a wheel arch
    [hw - tuckAt(ySide0) - 0.004 * k - 0.014 * (1 - k) + flare - 0.021, ySill],
    [hw - tuckAt(ySide0) - 0.004 * k - 0.014 * (1 - k) + flare, ySide0],
    door(0.33, 0.6),
    door(0.7, 0.25),
    [hw, yC],
    [hw - 0.011 * ks, yC + 0.12 * up],
    [hw - 0.017 * ks - 0.003 * (1 - ks), yC + 0.55 * up],
    Ab,
    glass(0.06, 0),
    glass(0.075, -0.005 * g),
    glass(0.36, -0.005 * g + 0.006 * g),
    glass(0.66, -0.005 * g + 0.006 * g),
    glass(0.945, -0.005 * g),
    B,
    r[10],
    r[11],
    r[12],
    r[13],
  ];
  return sc;
}

/** Materials of the close-up loft: build.js `quadMat`, plus the mouldings and frames round the glass. */
function quadMatClose(b, info, u, g, k) {
  const inSide = g > 0.5 && u > b.side[0] && u < b.side[1] && u <= info.cabEnd;
  if (k === 8) return inSide ? MAT.TRIM : quadMat(b, info, u, g, 4);
  if (k === 9) return inSide ? MAT.TRIM : quadMat(b, info, u, g, 6);
  if (k === 5 && inSide && (u < b.side[0] + FRAME || u > b.side[1] - FRAME)) return MAT.TRIM;
  if (k === 7 && u <= info.cabEnd) {
    // the black borders of the screens: the cowl under the wipers, the header, the ends of the rear glass
    if (u > info.cowl && u < info.wsEnd && (u < info.cowl + 0.06 || u > info.wsEnd - FRAME)) return MAT.TRIM;
    if (info.rgStart >= 0 && u > info.rgStart && u < info.rgEnd && (u < info.rgStart + FRAME || u > info.rgEnd - FRAME)) return MAT.TRIM;
  }
  return quadMat(b, info, u, g, k);
}

/** Stations the close-up level adds: the frames of the glass. */
function moreStations(b, info) {
  const out = [b.side[0] + FRAME, b.side[1] - FRAME, info.cowl + 0.06, info.wsEnd - FRAME];
  if (info.rgStart >= 0 && info.rgEnd - info.rgStart > 3 * FRAME) out.push(info.rgStart + FRAME, info.rgEnd - FRAME);
  return out;
}

/** The close-up level (the fourth, nearer than `LOD_DEFS[0]`). */
export const CLOSE_DEF = Object.freeze({
  name: 'close',
  step: 0.3,
  merge: 0.022,
  nose: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
  arch: 18,
  wheelSegs: 28,
  round: true,
  ring: RING,
  section: sectionClose,
  meaning: MEANING,
  quadMat: quadMatClose,
  more: moreStations,
});

/** x of the skin at height y on the side of a close-up ring (between the rocker and the door frame). */
function skinX(ring, y) {
  for (let i = 3; i < 16; i++) {
    const a = ring[i];
    const c = ring[i + 1];
    if (y >= a[1] && y <= c[1] && c[1] > a[1]) return a[0] + ((c[0] - a[0]) * (y - a[1])) / (c[1] - a[1]);
  }
  return ring[7][0];
}

/** y of the top skin at lateral position x of a close-up ring (roof, screens, bonnet). */
function topY(ring, x) {
  const ax = Math.abs(x);
  for (let i = 16; i < ring.length - 1; i++) {
    const a = ring[i];
    const c = ring[i + 1];
    if (ax <= a[0] && ax >= c[0] && a[0] > c[0]) return a[1] + ((c[1] - a[1]) * (a[0] - ax)) / (a[0] - c[0]);
  }
  return ring[ring.length - 1][1];
}

/**
 * A wheel along x at (cx, cy, cz) for the close-up level; `side` +1 right, -1 left. Tyre: tread, two shoulder
 * rings, the sidewall bulging out, the bead. Rim: the lip, the face from the lip in to the hub (`MAT.RIM`: the
 * shader cuts the openings between the spokes out of it), behind it the barrel (`MAT.TRIM` on a wheel), the brake
 * disc with its hub (`MAT.CHROME` on a wheel) and a dark back.
 */
function wheelClose(soup, cx, cy, cz, r, w, segs, side, idx) {
  const code = (m) => m + 16 * idx;
  const xo = cx + (side * w) / 2;
  const X = (d) => xo - side * d;
  // [depth in from the outer face, radius / r, normal out, normal radial, material]
  const deep = Math.min(w - 0.03, 0.14);
  const prof = [
    [w, 0.7, -1, 0, MAT.TYRE],
    [w, 0.92, -0.9, 0.44, MAT.TYRE],
    [w - 0.022, 1, -0.2, 0.98, MAT.TYRE],
    [0.036, 1, 0.12, 0.99, MAT.TYRE],
    [0.018, 0.984, 0.5, 0.87, MAT.TYRE],
    [0.006, 0.952, 0.86, 0.5, MAT.TYRE],
    [0, 0.895, 1, 0.08, MAT.TYRE],
    [0.004, 0.77, 0.97, -0.24, MAT.TYRE],
    [0.012, 0.69, 0.86, -0.5, MAT.TYRE],
  ];
  // the rim: lip (flat ring), its inner edge, then the face to the hub and the cap
  const rim = [
    [0.008, 0.69, 1, 0, MAT.RIM],
    [0.008, 0.655, 1, -0.15, MAT.RIM],
    [0.022, 0.63, 0.45, -0.89, MAT.RIM],
  ];
  const face = [
    [0.022, 0.63, 0.97, 0.24, MAT.RIM],
    [0.03, 0.4, 0.99, 0.12, MAT.RIM],
    [0.034, 0.17, 0.99, 0.1, MAT.RIM],
    [0.028, 0.13, 0.8, 0.6, MAT.RIM],
  ];
  const barrel = [
    [0.022, 0.628, 0, -1, MAT.TRIM],
    [deep, 0.615, 0, -1, MAT.TRIM],
  ];
  const disc = [
    [0.07, 0.19, 0, 1, MAT.CHROME],
    [0.085, 0.19, 0, 1, MAT.CHROME],
    [0.085, 0.5, 1, 0, MAT.CHROME],
  ];
  const T = (p, c, s) => [X(p[0]), cy + p[1] * r * c, cz + p[1] * r * s];
  const N = (p, c, s) => {
    const l = Math.hypot(p[2], p[3]) || 1;
    return [(side * p[2]) / l, (p[3] * c) / l, (p[3] * s) / l];
  };
  const tri = (A, nA, Bp, nB, C, nC, m) => {
    if (side > 0) soup.triN(A, nA, Bp, nB, C, nC, code(m));
    else soup.triN(A, nA, C, nC, Bp, nB, code(m));
  };
  const strip = (list, c0, s0, c1, s1, flipped) => {
    for (let i = 0; i < list.length - 1; i++) {
      const p = list[i];
      const q = list[i + 1];
      const a = T(p, c0, s0);
      const bq = T(p, c1, s1);
      const c = T(q, c1, s1);
      const d = T(q, c0, s0);
      const na = N(p, c0, s0);
      const nb = N(p, c1, s1);
      const nc = N(q, c1, s1);
      const nd = N(q, c0, s0);
      if (flipped) {
        tri(a, na, c, nc, bq, nb, q[4]);
        tri(a, na, d, nd, c, nc, q[4]);
      } else {
        tri(a, na, bq, nb, c, nc, q[4]);
        tri(a, na, c, nc, d, nd, q[4]);
      }
    }
  };
  const out = [side, 0, 0];
  const inn = [-side, 0, 0];
  for (let s = 0; s < segs; s++) {
    const a0 = (s / segs) * Math.PI * 2;
    const a1 = ((s + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    strip(prof, c0, s0, c1, s1, false);
    strip(rim, c0, s0, c1, s1, false);
    strip(face, c0, s0, c1, s1, false);
    // the cap of the hub
    const hub = face[face.length - 1];
    tri([X(hub[0] - 0.004), cy, cz], out, T(hub, c0, s0), out, T(hub, c1, s1), out, MAT.RIM);
    // the barrel is seen from inside, the disc and the back from outside
    strip(barrel, c0, s0, c1, s1, false);
    strip(disc, c0, s0, c1, s1, true);
    tri([X(0.07), cy, cz], out, T(disc[0], c0, s0), out, T(disc[0], c1, s1), out, MAT.CHROME);
    const back = [deep, 0.615];
    tri([X(deep), cy, cz], out, T(back, c0, s0), out, T(back, c1, s1), out, MAT.UNDER);
    // inner face, dark
    tri([X(w), cy, cz], inn, T(prof[0], c1, s1), inn, T(prof[0], c0, s0), inn, MAT.UNDER);
  }
}

function addWheels(soup, b, info, segs) {
  const x = info.wx;
  const r = b.rw;
  for (const [z, front] of [
    [info.fz, true],
    [info.rz, false],
  ]) {
    const w = !front && b.cls === 'truck' ? b.ww * 1.5 : b.ww;
    wheelClose(soup, -x, r, z, r, w, segs, -1, front ? 1 : 3);
    wheelClose(soup, x, r, z, r, w, segs, 1, front ? 2 : 4);
  }
}

/** A bar of rectangular section from p to q (w across, h along `up`), closed at both ends. */
function bar(soup, p, q, up, w, h, mat) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  const t = [d[0] / l, d[1] / l, d[2] / l];
  // side = t x up, then the true up = side x t
  let s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]];
  const sl = Math.hypot(s[0], s[1], s[2]) || 1;
  s = [s[0] / sl, s[1] / sl, s[2] / sl];
  const n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
  const P = (o, a, c) => [o[0] + s[0] * a + n[0] * c, o[1] + s[1] * a + n[1] * c, o[2] + s[2] * a + n[2] * c];
  const hw = w / 2;
  const a0 = P(p, -hw, 0);
  const a1 = P(p, hw, 0);
  const a2 = P(p, hw, h);
  const a3 = P(p, -hw, h);
  const b0 = P(q, -hw, 0);
  const b1 = P(q, hw, 0);
  const b2 = P(q, hw, h);
  const b3 = P(q, -hw, h);
  const quad = (A, Bq, C, D) => {
    // wound to face away from the axis of the bar
    const mx = (A[0] + C[0]) / 2 - (p[0] + q[0]) / 2 - (n[0] * h) / 2;
    const my = (A[1] + C[1]) / 2 - (p[1] + q[1]) / 2 - (n[1] * h) / 2;
    const mz = (A[2] + C[2]) / 2 - (p[2] + q[2]) / 2 - (n[2] * h) / 2;
    const ux = Bq[0] - A[0];
    const uy = Bq[1] - A[1];
    const uz = Bq[2] - A[2];
    const vx = D[0] - A[0];
    const vy = D[1] - A[1];
    const vz = D[2] - A[2];
    const fx = uy * vz - uz * vy;
    const fy = uz * vx - ux * vz;
    const fz = ux * vy - uy * vx;
    if (fx * mx + fy * my + fz * mz >= 0) soup.quad(A, Bq, C, D, mat);
    else soup.quad(A, D, C, Bq, mat);
  };
  quad(a0, b0, b1, a1);
  quad(a1, b1, b2, a2);
  quad(a2, b2, b3, a3);
  quad(a3, b3, b0, a0);
  // the end faces: their middles lie beyond the ends of the axis
  const end = (A, Bq, C, D, dir) => {
    const ux = Bq[0] - A[0];
    const uy = Bq[1] - A[1];
    const uz = Bq[2] - A[2];
    const vx = D[0] - A[0];
    const vy = D[1] - A[1];
    const vz = D[2] - A[2];
    const f = (uy * vz - uz * vy) * t[0] + (uz * vx - ux * vz) * t[1] + (ux * vy - uy * vx) * t[2];
    if (f * dir >= 0) soup.quad(A, Bq, C, D, mat);
    else soup.quad(A, D, C, Bq, mat);
  };
  end(a0, a1, a2, a3, -1);
  end(b0, b1, b2, b3, 1);
}

/** Door mirrors: a black stalk and sail plate, a rounded housing leaning back, its flat back the mirror glass. */
function mirrors(soup, b, info) {
  const u = b.side[0] + 0.1;
  const z = u - b.L / 2;
  const sec = sectionClose(b, info, u);
  const big = b.cls !== 'car';
  const rx = big ? 0.1 : 0.092;
  const ry = big ? 0.15 : 0.062;
  const rz = big ? 0.05 : 0.052;
  const y0 = sec.belt + (big ? 0.1 : 0.055);
  const xs = skinX(sec.ring, sec.belt - 0.02) - 0.02;
  const cx = sec.hw + 0.03 + rx;
  const start = soup.tris;
  // the sail plate in the corner of the glass and the stalk
  soup.box(xs, sec.belt - 0.03, z - 0.07, xs + 0.03, y0 + ry * 0.2, z + 0.05, MAT.TRIM, 'nx');
  bar(soup, [xs + 0.01, y0 - ry * 0.75, z - 0.005], [cx - rx * 0.55, y0 - ry * 0.75, z + 0.004], [0, 1, 0], 0.05, 0.03, MAT.TRIM);
  const housing = big ? MAT.TRIM : MAT.PAINT;
  roundedBox({ c: [cx, y0, z], r: [rx, ry, rz], e: 0.72, lat: 7, lon: 14, flatBack: 0.42, skew: [0.12, 0.25] }, (A, nA, Bp, nB, C, nC, back) =>
    soup.triN(A, nA, Bp, nB, C, nC, back ? MAT.CHROME : housing),
  );
  soup.mirrorFrom(start);
}

/** Door handles: a rounded grip standing 2 cm proud at the rear edge of each door, on the character line. */
function handles(soup, b, info) {
  const d = b.doors || [];
  const start = soup.tris;
  for (let k = 1; k < d.length && k < 3; k++) {
    const u1 = d[k] - 0.11;
    const u0 = d[k] - 0.31;
    if (u0 < b.side[0] - 0.1) continue;
    const um = (u0 + u1) / 2;
    const sec = sectionClose(b, info, um);
    const hy = sec.belt - 0.11;
    const xs = skinX(sec.ring, hy);
    roundedBox({ c: [xs + 0.004, hy, um - b.L / 2], r: [0.02, 0.016, (u1 - u0) / 2], e: 0.6, lat: 4, lon: 8 }, (A, nA, Bp, nB, C, nC) =>
      soup.triN(A, nA, Bp, nB, C, nC, MAT.HANDLE),
    );
  }
  soup.mirrorFrom(start);
}

/** Two wipers at rest on the windscreen, and one on the rear glass of a body that ends in a tailgate. */
function wipers(soup, b, info) {
  if (info.wsEnd - info.cowl < 0.25) return;
  const L2 = b.L / 2;
  const at = (x, u, lift) => {
    const sec = sectionClose(b, info, u);
    return [x, topY(sec.ring, x) + lift, u - L2];
  };
  const w = b.hw * b.roofW;
  // [pivot x, tip x]: the driver's blade (left) is the longer one; both lie along the foot of the glass
  for (const [x0, x1] of [
    [-w * 0.8, -w * 0.06],
    [-w * 0.01, w * 0.66],
  ]) {
    const u0 = info.cowl + 0.07;
    const u1 = info.cowl + 0.105;
    // the blade follows the glass in three pieces
    const pts = [0, 1 / 3, 2 / 3, 1].map((f) => at(x0 + (x1 - x0) * f, u0 + (u1 - u0) * f, 0.01));
    for (let i = 0; i < 3; i++) bar(soup, pts[i], pts[i + 1], [0, 1, 0], 0.014, 0.014, MAT.TRIM);
    // the arm: from the pivot on the cowl to the middle of the blade
    const m = [(pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2 + 0.014, (pts[1][2] + pts[2][2]) / 2];
    const pv = at(x0 + (x1 - x0) * 0.1, info.cowl + 0.02, 0.012);
    bar(soup, pv, m, [0, 1, 0], 0.01, 0.008, MAT.TRIM);
  }
  // rear wiper: only where the rear glass is a tailgate's (no boot lid behind it)
  if (info.rgStart >= 0 && info.rgEnd > b.L - 0.45 && b.cls === 'car') {
    const u = info.rgEnd - 0.07;
    const p = at(-0.02, u, 0.012);
    const q = at(w * 0.42, u - 0.02, 0.012);
    bar(soup, p, q, [0, 1, 0], 0.014, 0.012, MAT.TRIM);
    bar(soup, at(0, info.rgEnd - 0.01, 0.01), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.012, (p[2] + q[2]) / 2], [0, 1, 0], 0.012, 0.008, MAT.TRIM);
  }
}

/** The aerial: a fin at the back of the roof, or a whip on the wing of the old ones (`b.whip`). */
function aerial(soup, b, info) {
  if (b.cls === 'truck') return;
  const L2 = b.L / 2;
  if (b.whip) {
    const u = info.cowl - 0.12;
    const sec = sectionClose(b, info, u);
    const x = -(sec.hw - 0.16);
    const y = topY(sec.ring, x);
    bar(soup, [x, y - 0.01, u - L2], [x - 0.02, y + 0.62, u - L2 + 0.2], [0, 0, 1], 0.006, 0.006, MAT.TRIM);
    return;
  }
  const u = (info.rgStart > 0 ? info.rgStart : b.L - 0.35) - 0.2;
  const y = interp(b.top, u);
  roundedBox({ c: [0, y + 0.028, u - L2], r: [0.024, 0.04, 0.075], e: 0.85, lat: 5, lon: 8, skew: [0, 0.9] }, (A, nA, Bp, nB, C, nC) =>
    soup.triN(A, nA, Bp, nB, C, nC, MAT.TRIM),
  );
}

/** The exhaust pipe under the rear bumper, on the left: a chrome tube with a dark mouth. */
function exhaust(soup, b) {
  if (b.cls === 'truck') return;
  const z1 = b.L / 2 - 0.015;
  const z0 = z1 - 0.22;
  const x = -b.hw * 0.55;
  const y = b.gc + 0.075;
  const rad = 0.027;
  const n = 10;
  for (let s = 0; s < n; s++) {
    const a0 = (s / n) * Math.PI * 2;
    const a1 = ((s + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const p0 = [x + rad * c0, y + rad * s0, z0];
    const p1 = [x + rad * c1, y + rad * s1, z0];
    const q0 = [x + rad * c0, y + rad * s0, z1];
    const q1 = [x + rad * c1, y + rad * s1, z1];
    soup.triN(p0, [c0, s0, 0], p1, [c1, s1, 0], q1, [c1, s1, 0], MAT.CHROME);
    soup.triN(p0, [c0, s0, 0], q1, [c1, s1, 0], q0, [c0, s0, 0], MAT.CHROME);
    // the mouth, 4 cm inside
    soup.tri(x, y, z1 - 0.04, q0[0] * 0.85 + x * 0.15, q0[1] * 0.85 + y * 0.15, z1 - 0.04, q1[0] * 0.85 + x * 0.15, q1[1] * 0.85 + y * 0.15, z1 - 0.04, MAT.UNDER);
  }
}

/** Mud flaps behind the wheels (`b.flaps`). */
function flaps(soup, b, info) {
  if (!b.flaps) return;
  const start = soup.tris;
  for (const z of [info.fz, info.rz]) {
    const z0 = z + b.rw + 0.045;
    soup.box(info.wx - b.ww / 2 - 0.01, 0.09, z0, info.wx + b.ww / 2 + 0.025, b.rw + 0.06, z0 + 0.012, MAT.TRIM);
  }
  soup.mirrorFrom(start);
}

/**
 * The close-up geometry of one body type.
 * @param {import('./catalog.js').BodyDef} b
 * @returns {{pos: Float32Array, nrm: Float32Array, code: Float32Array, tris: number}}
 */
export function buildClose(b) {
  let lod = CLOSE_DEF;
  if (b.close) lod = { ...lod, ...b.close };
  const info = bodyInfo(b);
  info.rounds = topRounding(b);
  const soup = new Soup();
  soup.mirrorFrom(loftBody(soup, b, info, lod));
  addWheels(soup, b, info, lod.wheelSegs);
  mirrors(soup, b, info);
  handles(soup, b, info);
  plates(soup, b);
  extras(soup, b, info);
  wipers(soup, b, info);
  aerial(soup, b, info);
  exhaust(soup, b);
  flaps(soup, b, info);
  underShadow(soup, b);
  return { pos: Float32Array.from(soup.p), nrm: Float32Array.from(soup.n), code: Float32Array.from(soup.c), tris: soup.tris };
}

/**
 * The close-up level of every type that has one.
 * @param {import('./catalog.js').BodyDef[]} [bodies]
 * @returns {{name: string, perType: ReturnType<typeof buildClose>[], index: number[]}} `index[type]`: its block in
 *   `perType`, -1 for a type without a close-up level
 */
export function buildCloseLod(bodies = BODY) {
  const perType = [];
  const index = bodies.map((b) => {
    if (!hasClose(b)) return -1;
    perType.push(buildClose(b));
    return perType.length - 1;
  });
  return { name: 'close', perType, index };
}

const _f32 = new Float32Array(1);
const _u32 = new Uint32Array(_f32.buffer);
/** A number as the 16 bits of a half float (round to nearest). */
export function toHalf(v) {
  _f32[0] = v;
  const x = _u32[0];
  const s = (x >>> 16) & 0x8000;
  const e = ((x >>> 23) & 0xff) - 112;
  let m = x & 0x7fffff;
  if (e <= 0) {
    if (e < -10) return s;
    m |= 0x800000;
    const sh = 14 - e;
    return s | ((m >> sh) + ((m >> (sh - 1)) & 1));
  }
  if (e >= 31) return s | 0x7c00;
  return (s | (e << 10) | (m >> 13)) + ((m >> 12) & 1);
}

/**
 * Pack the close-up level as build.js `packLod` does (`types` then counts the blocks), keeping `index`. The normals
 * go as half floats (a `Uint16Array`): this level is three times the nearest one in vertices, and a normal needs no more.
 */
export function packCloseLod(lod, width = 1024) {
  const p = packLod(lod, width);
  const nrm = new Uint16Array(p.nrm.length);
  for (let i = 0; i < nrm.length; i++) nrm[i] = toHalf(p.nrm[i]);
  return { ...p, nrm, index: lod.index };
}

export { frontAxleZ, rearAxleZ, wheelX };
