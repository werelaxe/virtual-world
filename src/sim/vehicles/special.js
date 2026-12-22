/**
 * Geometry of the vehicles that are not a lofted car: motorcycles and courier mopeds with their riders, the city's
 * working machines (washing truck, snow plough, kerb sweeper, refuse truck), the fire engine, the tourist coach and
 * the red sightseeing double-decker (life.md §3.1, §3.3). Pure, no three.js; called by `buildBody` (build.js) for a
 * body with a `build` name, which passes its own tools in `kit` (the triangle soup, the lofted shell, the wheels).
 *
 * The same rules as in build.js: the body frame faces -Z, +X is its right, the origin lies on the ground in the
 * middle of the footprint, every vertex carries `MAT.* + 16 * wheel`. A builder makes all three levels; the vertex
 * budget of a level is that of the largest car (the renderer draws every body with the vertex count of the largest).
 */
import { BODY, MAT, frontAxleZ, rearAxleZ, wheelX, TANDEM } from './catalog.js';
import { roundedBox } from './shapes.js';

/** The three levels: segments round a limb, a tank and a wheel. */
const DETAIL = { near: { limb: 7, tank: 20, wheel: 14, lat: 6, lon: 10 }, mid: { limb: 4, tank: 10, wheel: 7, lat: 3, lon: 6 }, far: { limb: 0, tank: 6, wheel: 0, lat: 2, lon: 4 } };

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** A tapered round limb from `a` (radius `ra`) to `b` (radius `rb`), open or with flat ends. */
function limb(soup, a, b, ra, rb, segs, code, ends = false) {
  const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = norm([d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]);
  const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const ring = (c, r, k) => {
    const t = (k / segs) * Math.PI * 2;
    const n = [u[0] * Math.cos(t) + w[0] * Math.sin(t), u[1] * Math.cos(t) + w[1] * Math.sin(t), u[2] * Math.cos(t) + w[2] * Math.sin(t)];
    return [[c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n];
  };
  for (let k = 0; k < segs; k++) {
    const [p0, n0] = ring(a, ra, k);
    const [p1, n1] = ring(a, ra, k + 1);
    const [q0, m0] = ring(b, rb, k);
    const [q1, m1] = ring(b, rb, k + 1);
    soup.triN(p0, n0, p1, n1, q1, m1, code);
    soup.triN(p0, n0, q1, m1, q0, m0, code);
    if (ends) {
      soup.tri(a[0], a[1], a[2], p1[0], p1[1], p1[2], p0[0], p0[1], p0[2], code);
      soup.tri(b[0], b[1], b[2], q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], code);
    }
  }
}

/** A rounded solid (`shapes.js`) in one material. */
function lump(soup, c, r, e, D, code, skew) {
  roundedBox({ c, r, e, lat: D.lat, lon: D.lon, skew }, (A, nA, B, nB, C, nC) => soup.triN(A, nA, B, nB, C, nC, code));
}

/** An elliptic tank along z: `rings` = [[z, scale], ...] of the ellipse rx, ry round (0, cy); closed at both ends. */
function tank(soup, cy, rx, ry, rings, segs, code) {
  const P = (z, k, s) => {
    const t = (k / segs) * Math.PI * 2;
    return [rx * s * Math.sin(t), cy + ry * s * Math.cos(t), z];
  };
  const N = (k, nz) => {
    const t = (k / segs) * Math.PI * 2;
    return norm([Math.sin(t) / rx, Math.cos(t) / ry, nz]);
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    const [z0, s0] = rings[i];
    const [z1, s1] = rings[i + 1];
    const slope = ((s0 - s1) / Math.max(1e-3, z1 - z0)) * 0.9;
    for (let k = 0; k < segs; k++) {
      const a = P(z0, k, s0);
      const b = P(z0, k + 1, s0);
      const c = P(z1, k + 1, s1);
      const d = P(z1, k, s1);
      // (k runs clockwise seen from the front, so a, d, c is counter-clockwise from outside)
      soup.triN(a, N(k, slope), d, N(k, slope), c, N(k + 1, slope), code);
      soup.triN(a, N(k, slope), c, N(k + 1, slope), b, N(k + 1, slope), code);
    }
  }
  for (const [i, dir] of [[0, -1], [rings.length - 1, 1]]) {
    const [z, s] = rings[i];
    for (let k = 0; k < segs; k++) {
      const a = P(z, k, s);
      const b = P(z, k + 1, s);
      if (dir < 0) soup.tri(0, cy, z, a[0], a[1], a[2], b[0], b[1], b[2], code);
      else soup.tri(0, cy, z, b[0], b[1], b[2], a[0], a[1], a[2], code);
    }
  }
}

/** The wheels of a truck: a pair at the front axle, twin tyres at the rear axle and at the tandem axle behind it. */
function truckWheels(soup, b, D, kit, tandem) {
  const x = wheelX(b);
  const r = b.rw;
  if (!D.wheel) {
    // far away: one dark block across the body at each axle
    const zr = rearAxleZ(b);
    soup.box(-x - b.ww / 2, 0, frontAxleZ(b) - r * 0.9, x + b.ww / 2, r * 1.6, frontAxleZ(b) + r * 0.9, MAT.TYRE, 'nypy');
    soup.box(-x - b.ww / 2, 0, zr - r * 0.9, x + b.ww / 2, r * 1.6, zr + r * 0.9 + (tandem ? TANDEM : 0), MAT.TYRE, 'nypy');
    return;
  }
  const axles = [[frontAxleZ(b), 1, b.ww], [rearAxleZ(b), 3, b.ww * 1.7]];
  if (tandem) axles.push([rearAxleZ(b) + TANDEM, 5, b.ww * 1.7]);
  for (const [z, idx, w] of axles) {
    kit.wheel(soup, -x, r, z, r, w, D.wheel, -1, idx, D.wheel < 10);
    kit.wheel(soup, x, r, z, r, w, D.wheel, 1, idx + 1, D.wheel < 10);
  }
}

/** The cab of a truck: the shell of a body definition of its own, its nose at the nose of `b` (or `at` metres back). */
function cab(soup, b, def, lod, kit, at = 0) {
  const z0 = -b.L / 2 + at;
  if (lod.box) {
    const hw = def.hw;
    const belt = def.belt[0];
    soup.box(-hw, def.gc, z0, hw, belt, z0 + def.L, MAT.PAINT, 'ny');
    soup.box(-hw * 0.98, belt, z0 + 0.1, hw * 0.98, def.H, z0 + def.L, MAT.PAINT, 'ny', { nz: MAT.GLASS });
    return;
  }
  const from = soup.c.length;
  kit.shell(soup, def, lod);
  const dz = z0 + def.L / 2;
  for (let k = from; k < soup.c.length; k++) soup.p[k * 3 + 2] += dz;
}

/** A flat-nosed cab (forward control), `len` long. */
function cabDef(b, len, height, hw, extra = {}) {
  return {
    ...b,
    build: undefined,
    cls: 'truck',
    L: len,
    H: height,
    hw,
    roofW: 0.9,
    nose: 0.2,
    tail: 0.05,
    width: undefined,
    bottom: undefined,
    gc: 0.55,
    wb: 40, // no rear axle under the cab
    top: [[0, 1.15], [0.05, 1.35], [0.12, 1.5, 1], [0.3, 2.3], [0.42, height - 0.14], [0.62, height], [len - 0.05, height], [len, height - 0.04]],
    belt: [1.5, 1.5],
    side: [0.28, len - 0.35],
    bp: extra.bp || [],
    doors: [],
    ...extra,
  };
}

/** Amber beacons at the ends of a bar on the cab roof. */
function amberBar(soup, y, z, w, D) {
  if (!D.wheel) {
    soup.quad([w, y, z - 0.05], [-w, y, z - 0.05], [-w, y + 0.2, z], [w, y + 0.2, z], MAT.AMBER);
    soup.quad([-w, y, z + 0.05], [w, y, z + 0.05], [w, y + 0.2, z], [-w, y + 0.2, z], MAT.AMBER);
    return;
  }
  soup.box(-w, y, z - 0.03, w, y + 0.03, z + 0.03, MAT.TRIM, 'ny');
  for (const s of [-1, 1]) lump(soup, [s * (w - 0.1), y + 0.1, z], [0.085, 0.085, 0.085], 0.8, D, MAT.AMBER);
}

/** Frame rails, mudguards, tail bar with the lamps, side guards of a truck from `z0` back. */
function chassis(soup, b, z0, yTop, D) {
  const L2 = b.L / 2;
  if (!D.wheel) {
    soup.box(-b.hw + 0.02, b.lamps.tail[0] - 0.2, z0, b.hw - 0.02, yTop, L2 - 0.03, MAT.TRIM, 'pynynz');
    return;
  }
  soup.box(-0.48, b.rw * 0.9, z0, 0.48, yTop, L2 - 0.12, MAT.UNDER, 'py');
  // the lamps are painted by the shader on the tail bar (`lamps.tail`)
  const ty = b.lamps.tail[0];
  soup.box(-b.hw + 0.02, ty - 0.12, L2 - 0.14, b.hw - 0.02, ty + 0.12, L2 - 0.03, MAT.TRIM);
  const zr = rearAxleZ(b);
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? b.hw - 0.42 : -b.hw + 0.02;
    // the fuel tank or tool box ahead of the rear wheels
    soup.box(x0, 0.5, frontAxleZ(b) + b.rw + 0.35, x0 + 0.4, 0.98, frontAxleZ(b) + b.rw + 1.35, s > 0 ? MAT.TRIM : MAT.CHROME);
    // a flat mudguard over the rear wheels
    const w0 = s > 0 ? b.hw - 0.56 : -b.hw;
    soup.box(w0, b.rw * 2 + 0.06, zr - b.rw - 0.05, w0 + 0.56, b.rw * 2 + 0.1, zr + b.rw + (b.tandem ? TANDEM : 0) + 0.05, MAT.TRIM);
  }
}

/** Mirrors of a truck cab: a black housing on two arms. */
function truckMirrors(soup, b, hw, D) {
  if (D.lat < 6) return;
  const from = soup.tris;
  const z = -b.L / 2 + (b.cabAt || 0) + 0.18;
  soup.box(hw - 0.05, 2.16, z - 0.02, hw + 0.2, 2.19, z + 0.02, MAT.TRIM);
  soup.box(hw - 0.05, 1.66, z - 0.02, hw + 0.2, 1.69, z + 0.02, MAT.TRIM);
  lump(soup, [hw + 0.2, 1.92, z], [0.1, 0.24, 0.045], 0.45, D, MAT.TRIM);
  soup.mirrorFrom(from);
}

/** A rear plate for the machines. */
function rearPlate(soup, b, D) {
  if (D.lat < 6) return;
  const l = b.lamps;
  soup.box(-0.26, l.plateF - 0.056, -b.L / 2 + (b.cabAt || 0) - 0.014, 0.26, l.plateF + 0.056, -b.L / 2 + (b.cabAt || 0) + 0.004, MAT.PLATE, 'pz');
  soup.box(-0.26, l.plateR - 0.056, b.L / 2 - 0.034, 0.26, l.plateR + 0.056, b.L / 2 - 0.016, MAT.PLATE, 'nz');
}

/* ------------------------------------------------------------------------------------------ two wheels */

function cycleWheels(soup, b, D, kit) {
  for (const [z, idx] of [[frontAxleZ(b), 1], [rearAxleZ(b), 3]]) {
    if (!D.wheel) {
      soup.box(-b.ww / 2, 0, z - b.rw * 0.9, b.ww / 2, b.rw * 1.9, z + b.rw * 0.9, MAT.TYRE, 'ny');
      continue;
    }
    // two half wheels back to back: both faces show the rim
    kit.wheel(soup, 0.001, b.rw, z, b.rw, b.ww, D.wheel, 1, idx, true);
    kit.wheel(soup, -0.001, b.rw, z, b.rw, b.ww, D.wheel, -1, idx, true);
  }
}

/**
 * A rider: hips, knees, feet, shoulders, elbows and hands given for the right side (mirrored), trousers of dark
 * cloth, the jacket in `coat`, a helmet in `hat`.
 */
function rider(soup, o, D, coat, hat) {
  const { hip, knee, foot, shoulder, elbow, hand, head } = o;
  if (!D.limb) {
    soup.box(-0.19, hip[1] - 0.35, hip[2] - 0.42, 0.19, hip[1] + 0.1, hip[2] + 0.06, MAT.CLOTH, 'nypz');
    soup.box(-0.22, hip[1] + 0.05, shoulder[2] - 0.12, 0.22, shoulder[1] + 0.06, hip[2] + 0.08, coat, 'ny');
    soup.box(-0.12, head[1] - 0.14, head[2] - 0.13, 0.12, head[1] + 0.14, head[2] + 0.13, hat, 'ny');
    return;
  }
  const from = soup.tris;
  limb(soup, hip, knee, 0.095, 0.065, D.limb, MAT.CLOTH);
  limb(soup, knee, foot, 0.062, 0.045, D.limb, MAT.CLOTH);
  soup.box(foot[0] - 0.045, foot[1] - 0.07, foot[2] - 0.2, foot[0] + 0.045, foot[1] + 0.02, foot[2] + 0.07, MAT.TRIM);
  limb(soup, shoulder, elbow, 0.065, 0.05, D.limb, coat);
  limb(soup, elbow, hand, 0.05, 0.035, D.limb, coat);
  lump(soup, hand, [0.045, 0.04, 0.05], 0.8, { lat: 3, lon: 5 }, MAT.TRIM);
  soup.mirrorFrom(from);
  // the trunk leans from the hips to the shoulders
  const cy = (hip[1] + shoulder[1]) / 2 + 0.02;
  const cz = (hip[2] + shoulder[2]) / 2;
  const lean = (shoulder[2] - hip[2]) / Math.max(0.1, shoulder[1] - hip[1]);
  lump(soup, [0, cy, cz], [0.21, (shoulder[1] - hip[1]) / 2 + 0.13, 0.135], 0.7, D, coat, [0, lean]);
  limb(soup, [0, shoulder[1], shoulder[2]], [0, head[1] - 0.08, head[2] + 0.01], 0.06, 0.06, D.limb, MAT.CLOTH);
  lump(soup, head, [0.13, 0.145, 0.155], 0.92, D, hat);
  if (D.lat >= 6) lump(soup, [0, head[1] + 0.015, head[2] - 0.075], [0.105, 0.05, 0.09], 0.7, D, MAT.TRIM);
}

function motorcycle(soup, b, lod, kit, D) {
  const zf = frontAxleZ(b);
  const zr = rearAxleZ(b);
  // (seen close by, and small: they can afford rounder solids than the trucks)
  if (D.lat >= 6) D = { ...D, limb: 9, lat: 8, lon: 14 };
  cycleWheels(soup, b, D, kit);
  const r = b.rw;
  rider(
    soup,
    { hip: [0.12, 0.86, 0.34], knee: [0.23, 0.76, -0.08], foot: [0.2, 0.36, 0.2], shoulder: [0.2, 1.3, 0.02], elbow: [0.31, 1.08, -0.16], hand: [0.31, 1.0, -0.42], head: [0, 1.5, -0.07] },
    D,
    MAT.TRIM,
    MAT.ACCENT,
  );
  if (!D.limb) {
    soup.box(-0.13, 0.35, zf + 0.15, 0.13, 0.95, b.L / 2 - 0.15, MAT.PAINT, 'ny');
    return;
  }
  // fork, mudguard, headlamp nacelle
  const from = soup.tris;
  limb(soup, [0.1, r, zf], [0.09, 0.98, zf + 0.3], 0.026, 0.03, 5, MAT.CHROME);
  // handlebar and mirrors
  limb(soup, [0.05, 1.0, zf + 0.3], [0.36, 1.02, zf + 0.36], 0.016, 0.018, 4, MAT.TRIM);
  if (D.lat >= 6) {
    limb(soup, [0.24, 1.02, zf + 0.33], [0.3, 1.2, zf + 0.3], 0.007, 0.007, 3, MAT.TRIM);
    lump(soup, [0.32, 1.22, zf + 0.3], [0.055, 0.035, 0.018], 0.6, { lat: 3, lon: 6 }, MAT.TRIM);
  }
  // the radiator shroud of the fairing
  soup.quad([0.17, 0.92, zf + 0.36], [0.17, 0.62, zf + 0.42], [0.14, 0.5, -0.02], [0.16, 0.86, 0.02], MAT.PAINT);
  soup.quad([0.17, 0.92, zf + 0.36], [0.1, 0.9, zf + 0.24], [0.12, 0.66, zf + 0.34], [0.17, 0.62, zf + 0.42], MAT.PAINT);
  // the silencer
  soup.mirrorFrom(from);
  lump(soup, [0, 0.9, zf + 0.2], [0.13, 0.12, 0.13], 0.75, D, MAT.PAINT);
  soup.quad([-0.12, 1.0, zf + 0.12], [0.12, 1.0, zf + 0.12], [0.09, 1.22, zf + 0.26], [-0.09, 1.22, zf + 0.26], MAT.TRIM);
  soup.quad([0.12, 1.0, zf + 0.12], [-0.12, 1.0, zf + 0.12], [-0.09, 1.22, zf + 0.26], [0.09, 1.22, zf + 0.26], MAT.TRIM);
  soup.box(-0.07, r * 2 + 0.02, zf - 0.22, 0.07, r * 2 + 0.045, zf + 0.2, MAT.PAINT);
  lump(soup, [0, 0.88, -0.08], [0.15, 0.13, 0.27], 0.7, D, MAT.PAINT);
  lump(soup, [0, 0.52, -0.02], [0.16, 0.2, 0.27], 0.45, D, MAT.TRIM);
  lump(soup, [0, 0.5, zf + 0.62], [0.06, 0.15, 0.09], 0.5, D, MAT.CHROME);
  lump(soup, [0, 0.81, 0.36], [0.13, 0.055, 0.25], 0.6, D, MAT.TRIM);
  // the tail with its lamp, the swing arm, the plate holder
  lump(soup, [0, 0.85, 0.68], [0.085, 0.065, 0.31], 0.45, D, MAT.PAINT, [0, 0]);
  soup.box(-0.09, r - 0.03, 0.25, -0.05, r + 0.03, zr, MAT.TRIM);
  soup.box(0.05, r - 0.03, 0.25, 0.09, r + 0.03, zr, MAT.TRIM);
  soup.box(-0.095, 0.5, b.L / 2 - 0.16, 0.095, 0.66, b.L / 2 - 0.13, MAT.TRIM);
  limb(soup, [0.15, 0.36, 0.1], [0.16, 0.48, zr + 0.12], 0.035, 0.05, D.limb, MAT.CHROME, true);
}

function moped(soup, b, lod, kit, D) {
  const zf = frontAxleZ(b);
  const zr = rearAxleZ(b);
  // (seen close by, and small: they can afford rounder solids than the trucks)
  if (D.lat >= 6) D = { ...D, limb: 9, lat: 8, lon: 14 };
  cycleWheels(soup, b, D, kit);
  const r = b.rw;
  rider(
    soup,
    { hip: [0.11, 0.8, 0.26], knee: [0.17, 0.72, -0.16], foot: [0.14, 0.34, -0.24], shoulder: [0.2, 1.28, 0.2], elbow: [0.29, 1.03, 0.04], hand: [0.27, 0.98, -0.32], head: [0, 1.51, 0.17] },
    D,
    MAT.ACCENT,
    MAT.TRIM,
  );
  // the courier's cube on the back
  soup.box(-0.22, 0.98, 0.36, 0.22, 1.42, 0.78, MAT.ACCENT, D.limb ? '' : 'nz');
  if (!D.limb) {
    soup.box(-0.16, 0.3, zf + 0.16, 0.16, 0.78, b.L / 2 - 0.12, MAT.PAINT, 'nypy');
    return;
  }
  if (D.lat >= 6) {
    // the bag's black edges and the reflective band
    soup.box(-0.225, 0.975, 0.355, 0.225, 1.0, 0.785, MAT.TRIM);
    soup.box(-0.18, 1.14, 0.776, 0.18, 1.18, 0.786, MAT.CHROME);
  }
  const from = soup.tris;
  limb(soup, [0.06, r, zf], [0.05, 0.62, zf + 0.14], 0.022, 0.024, 4, MAT.CHROME);
  limb(soup, [0.03, 1.0, zf + 0.3], [0.31, 0.99, zf + 0.38], 0.02, 0.02, 4, MAT.TRIM);
  // the leg shield
  soup.quad([0, 0.92, zf + 0.22], [0, 0.34, zf + 0.18], [0.2, 0.34, zf + 0.3], [0.17, 0.92, zf + 0.32], MAT.PAINT);
  soup.quad([0.17, 0.92, zf + 0.32], [0.2, 0.34, zf + 0.3], [0, 0.34, zf + 0.22], [0, 0.92, zf + 0.26], MAT.TRIM);
  soup.mirrorFrom(from);
  lump(soup, [0, 0.96, zf + 0.26], [0.12, 0.09, 0.1], 0.7, D, MAT.PAINT);
  soup.box(-0.06, r * 2 + 0.02, zf - 0.16, 0.06, r * 2 + 0.05, zf + 0.16, MAT.PAINT);
  soup.box(-0.16, 0.24, zf + 0.26, 0.16, 0.31, 0.08, MAT.TRIM);
  lump(soup, [0, 0.52, 0.36], [0.17, 0.2, 0.36], 0.5, D, MAT.PAINT);
  lump(soup, [0, 0.75, 0.33], [0.15, 0.05, 0.33], 0.55, D, MAT.TRIM);
  soup.box(-0.08, r - 0.1, zr - 0.22, 0.02, r + 0.16, zr + 0.1, MAT.TRIM);
  soup.box(-0.075, 0.6, b.L / 2 - 0.2, 0.075, 0.68, b.L / 2 - 0.12, MAT.PAINT);
  soup.box(-0.095, 0.4, b.L / 2 - 0.13, 0.095, 0.56, b.L / 2 - 0.11, MAT.TRIM);
}

/* ------------------------------------------------------------------------------------ working machines */

/** The washing truck: cab, tank, front spray bar with its fan of water, amber beacons, hoses and a ladder. */
function washer(soup, b, lod, kit, D) {
  const L2 = b.L / 2;
  const def = cabDef(b, 1.95, 2.72, b.hw - 0.06);
  cab(soup, b, def, lod, kit);
  truckMirrors(soup, b, def.hw, D);
  truckWheels(soup, b, D, kit, true);
  const z0 = -L2 + 2.0;
  chassis(soup, b, z0 - 0.3, 1.12, D);
  rearPlate(soup, b, D);
  // the tank, dished at both ends, on two saddles
  const t0 = z0 + 0.12;
  const t1 = L2 - 0.75;
  const rings = !D.wheel ? [[t0, 1], [t1, 1]] : D.lat >= 6 ? [[t0, 0.6], [t0 + 0.08, 0.86], [t0 + 0.2, 1], [t0 + 1.7, 1], [t1 - 1.7, 1], [t1 - 0.2, 1], [t1 - 0.08, 0.86], [t1, 0.6]] : [[t0, 0.75], [t0 + 0.16, 1], [t1 - 0.16, 1], [t1, 0.75]];
  tank(soup, 2.02, 1.18, 0.9, rings, D.tank, MAT.PAINT);
  if (D.lat >= 6) {
    // straps, the walkway with its rail, the hatch
    for (const z of [t0 + 0.9, (t0 + t1) / 2, t1 - 0.9]) tank(soup, 2.02, 1.195, 0.915, [[z - 0.03, 1], [z + 0.03, 1]], D.tank, MAT.TRIM);
    soup.box(-0.28, 2.9, t0 + 0.4, 0.28, 2.95, t1 - 0.4, MAT.TRIM);
    lump(soup, [0, 2.98, (t0 + t1) / 2], [0.24, 0.07, 0.24], 0.5, D, MAT.CHROME);
    for (const s of [-1, 1]) {
      limb(soup, [s * 0.32, 3.1, t0 + 0.4], [s * 0.32, 3.1, t1 - 0.4], 0.015, 0.015, 4, MAT.CHROME);
      for (const z of [t0 + 0.4, (t0 + t1) / 2, t1 - 0.4]) limb(soup, [s * 0.32, 2.92, z], [s * 0.32, 3.1, z], 0.012, 0.012, 3, MAT.CHROME);
      // the hose box along the side
      const x0 = s > 0 ? 0.86 : -1.2;
      soup.box(x0, 1.12, t0 + 0.7, x0 + 0.34, 1.36, t0 + 2.4, MAT.TRIM);
    }
    // the pump and the ladder at the back
    soup.box(-0.55, 1.0, L2 - 0.72, 0.55, 1.7, L2 - 0.2, MAT.TRIM);
    for (const s of [0.62, 0.92]) limb(soup, [s, 1.05, L2 - 0.3], [s, 2.85, L2 - 0.6], 0.018, 0.018, 4, MAT.CHROME);
    for (let k = 0; k < 6; k++) limb(soup, [0.62, 1.2 + k * 0.28, L2 - 0.33 - k * 0.046], [0.92, 1.2 + k * 0.28, L2 - 0.33 - k * 0.046], 0.012, 0.012, 3, MAT.CHROME);
  } else if (D.wheel) {
    soup.box(-0.28, 2.9, t0 + 0.4, 0.28, 2.98, t1 - 0.4, MAT.TRIM, 'ny');
    soup.box(-0.55, 1.0, L2 - 0.72, 0.55, 1.7, L2 - 0.2, MAT.TRIM);
  }
  amberBar(soup, 2.7, -L2 + 0.75, 0.62, D);
  // the spray bar, and the two fans of water it throws ahead and to the kerb (drawn only while it washes)
  if (D.wheel) soup.box(-1.28, 0.4, -L2 - 0.1, 1.28, 0.5, -L2 - 0.02, MAT.CHROME);
  const z = -L2 - 0.08;
  const n = D.lat >= 6 ? 6 : D.wheel ? 2 : 1;
  for (let k = 0; k < n; k++) {
    // a fan bending down to the road: from the bar forwards and outwards on the right
    const u0 = k / n;
    const u1 = (k + 1) / n;
    const at = (u, t) => {
      const x = -1.25 + 2.5 * u;
      const reach = 1.9 * t;
      return [x + (0.55 + 0.9 * u) * t, 0.46 - 0.44 * t * t + 0.1 * t, z - reach];
    };
    for (const [t0b, t1b] of n > 2 ? [[0, 0.5], [0.5, 1]] : [[0, 1]]) {
      const a = at(u0, t0b);
      const c = at(u1, t0b);
      const d = at(u1, t1b);
      const e = at(u0, t1b);
      soup.quad(a, c, d, e, MAT.SPRAY);
      soup.quad(a, e, d, c, MAT.SPRAY);
    }
  }
}

/** The same truck in winter: a slanted blade in front, a sand and salt hopper with the spreader disc behind. */
function plough(soup, b, lod, kit, D) {
  const L2 = b.L / 2;
  const def = cabDef(b, 1.95, 2.72, b.hw - 0.06);
  cab(soup, b, def, lod, kit, b.cabAt);
  truckMirrors(soup, b, def.hw, D);
  truckWheels(soup, b, D, kit, true);
  const z0 = -L2 + b.cabAt + 2.0;
  chassis(soup, b, z0 - 0.3, 1.12, D);
  rearPlate(soup, b, D);
  // the hopper: sides sloping in towards its bottom, a grid of ribs, the tarpaulin on top
  const h0 = z0 + 0.12;
  const h1 = L2 - 0.7;
  const yb = 1.15;
  const yt = 2.75;
  const xb = 0.55;
  const xt = 1.2;
  const from = soup.tris;
  soup.quad([xb, yb, h1], [xb, yb, h0], [xt, yt - 0.45, h0], [xt, yt - 0.45, h1], MAT.PAINT);
  soup.quad([xt, yt - 0.45, h1], [xt, yt - 0.45, h0], [xt, yt, h0], [xt, yt, h1], MAT.PAINT);
  if (D.lat >= 6) for (let k = 0; k <= 5; k++) {
    const z = h0 + ((h1 - h0) * k) / 5;
    soup.quad([xb + 0.04, yb, z + 0.03], [xb + 0.04, yb, z - 0.03], [xt + 0.04, yt - 0.45, z - 0.03], [xt + 0.04, yt - 0.45, z + 0.03], MAT.PAINT);
    soup.box(xt, yt - 0.45, z - 0.03, xt + 0.045, yt, z + 0.03, MAT.PAINT, 'nx');
  }
  soup.mirrorFrom(from);
  for (const [z, d] of [[h0, -1], [h1, 1]]) {
    const q = [[-xb, yb, z], [xb, yb, z], [xt, yt - 0.45, z], [-xt, yt - 0.45, z]];
    const t = [[-xt, yt - 0.45, z], [xt, yt - 0.45, z], [xt, yt, z], [-xt, yt, z]];
    if (d < 0) for (const f of [q, t]) f.reverse();
    soup.quad(...q, MAT.PAINT);
    soup.quad(...t, MAT.PAINT);
  }
  if (D.wheel) {
    tank(soup, yt - 0.02, xt - 0.02, 0.24, [[h0 + 0.02, 1], [h1 - 0.02, 1]], Math.max(8, D.tank >> 1), MAT.TRIM);
    // the spreader: a chute down to a disc close to the road
    soup.box(-0.3, 0.55, L2 - 0.55, 0.3, 1.3, L2 - 0.2, MAT.TRIM);
  } else soup.quad([-xt, yt, h1], [xt, yt, h1], [xt, yt, h0], [-xt, yt, h0], MAT.TRIM);
  if (D.limb) limb(soup, [0, 0.36, L2 - 0.12], [0, 0.44, L2 - 0.12], 0.3, 0.3, D.tank >> 1, MAT.CHROME, true);
  amberBar(soup, 2.7, -L2 + b.cabAt + 0.75, 0.62, D);
  blade(soup, -L2 + 0.62, 1.45, D);
}

/** A snow blade 2.9 m wide, turned to throw the snow to the right, with a rubber edge and the push frame. */
function blade(soup, z, half, D) {
  const turn = 0.3; // radians: the right end lies further back
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const at = (u, y, d) => [u * c, y, z + u * s + d];
  const prof = [[0.12, 0], [0.4, 0.1], [0.7, 0.08], [0.98, -0.12]]; // [height, depth back] of the curved mouldboard
  const seg = D.lat >= 6 ? 3 : 1;
  const rows = D.lat >= 6 ? [0, 1, 2, 3] : [0, 3];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [y0, d0] = prof[rows[i]];
    const [y1, d1] = prof[rows[i + 1]];
    for (let k = 0; k < seg; k++) {
      const u0 = -half + (2 * half * k) / seg;
      const u1 = -half + (2 * half * (k + 1)) / seg;
      soup.quad(at(u1, y0, d0), at(u0, y0, d0), at(u0, y1, d1), at(u1, y1, d1), MAT.ACCENT);
      soup.quad(at(u0, y0, d0 + 0.05), at(u1, y0, d0 + 0.05), at(u1, y1, d1 + 0.05), at(u0, y1, d1 + 0.05), MAT.TRIM);
    }
  }
  soup.quad(at(half, 0.02, -0.01), at(-half, 0.02, -0.01), at(-half, 0.14, 0), at(half, 0.14, 0), MAT.TRIM);
  soup.quad(at(-half, 0.02, 0.03), at(half, 0.02, 0.03), at(half, 0.14, 0.05), at(-half, 0.14, 0.05), MAT.TRIM);
  if (D.limb) for (const x of [-0.5, 0.5]) limb(soup, [x, 0.5, z + x * s + 0.1], [x * 0.9, 0.55, z + 1.0], 0.06, 0.06, 5, MAT.TRIM);
}

/** The kerb sweeper: a glazed cab over the front axle, a hopper behind, two gutter brushes and the suction mouth. */
function sweeper(soup, b, lod, kit, D) {
  const L2 = b.L / 2;
  const hw = b.hw;
  const def = cabDef(b, 1.5, 2.05, hw - 0.04, {
    top: [[0, 0.85], [0.04, 0.98], [0.1, 1.05, 1], [0.24, 1.7], [0.34, 1.98], [0.5, 2.05], [1.45, 2.05], [1.5, 2.0]],
    belt: [1.05, 1.05],
    side: [0.2, 1.36],
    gc: 0.4,
    H: 2.05,
  });
  cab(soup, b, def, lod, kit);
  const z0 = -L2 + 1.56;
  if (lod.box) {
    soup.box(-hw, 0.5, z0, hw, b.H - 0.05, L2 - 0.05, MAT.PAINT);
  } else {
    // the hopper: a rounded box with the engine grille at the back
    lump(soup, [0, 1.38, (z0 + L2) / 2], [hw, 0.8, (L2 - z0) / 2 - 0.02], 0.16, D, MAT.PAINT);
    soup.box(-hw * 0.7, 0.95, L2 - 0.05, hw * 0.7, 1.55, L2 - 0.005, MAT.TRIM, 'nz');
    soup.box(-hw * 0.6, 0.32, z0 - 0.2, hw * 0.6, 0.7, L2 - 0.15, MAT.UNDER);
    soup.box(-0.5, 0.06, -0.2, 0.5, 0.34, 0.2, MAT.TRIM);
    // the suction hose up into the hopper
    limb(soup, [0, 0.3, 0.05], [0, 1.0, z0 + 0.1], 0.14, 0.14, D.limb, MAT.TRIM);
  }
  if (D.wheel) soup.box(-hw + 0.05, b.lamps.tail[0] - 0.09, L2 - 0.06, hw - 0.05, b.lamps.tail[0] + 0.09, L2 + 0.0, MAT.TRIM);
  // stripes along the hopper in the second colour
  if (D.wheel) for (const s of [-1, 1]) soup.box(s * (hw + 0.004) - 0.004, 1.02, z0 + 0.25, s * (hw + 0.004) + 0.004, 1.2, L2 - 0.3, MAT.ACCENT);
  truckWheels(soup, b, D, kit, false);
  rearPlate(soup, b, D);
  // the gutter brushes: flat cones of bristles tilted out to the kerb, on their arms
  if (D.limb) {
    const from = soup.tris;
    limb(soup, [hw - 0.05, 0.02, -L2 + 0.36], [hw - 0.05, 0.24, -L2 + 0.36], 0.36, 0.14, D.tank, MAT.CLOTH);
    limb(soup, [hw - 0.05, 0.24, -L2 + 0.36], [hw - 0.05, 0.34, -L2 + 0.36], 0.16, 0.14, D.tank >> 1, MAT.ACCENT, true);
    limb(soup, [hw - 0.05, 0.38, -L2 + 0.36], [hw * 0.45, 0.52, -L2 + 0.75], 0.04, 0.045, 4, MAT.TRIM);
    soup.mirrorFrom(from);
  }
  amberBar(soup, 2.03, -L2 + 0.75, 0.42, D);
}

/** The refuse truck: a cab, a ribbed body, the loading hopper with its lifting comb and the crew's footboards. */
function refuse(soup, b, lod, kit, D) {
  const L2 = b.L / 2;
  const def = cabDef(b, 1.95, 2.72, b.hw - 0.06);
  cab(soup, b, def, lod, kit);
  truckMirrors(soup, b, def.hw, D);
  truckWheels(soup, b, D, kit, false);
  const z0 = -L2 + 2.05;
  const z1 = L2 - 1.75;
  chassis(soup, b, z0 - 0.3, 1.1, D);
  rearPlate(soup, b, D);
  const hw = b.hw;
  const y0 = 1.08;
  const y1 = b.H;
  // the body: slab sides with rounded shoulders
  const from = soup.tris;
  soup.quad([hw, y0, z1], [hw, y0, z0], [hw, y1 - 0.3, z0], [hw, y1 - 0.3, z1], MAT.ACCENT);
  soup.quad([hw, y1 - 0.3, z1], [hw, y1 - 0.3, z0], [hw - 0.3, y1, z0], [hw - 0.3, y1, z1], MAT.ACCENT);
  soup.quad([hw - 0.3, y1, z1], [hw - 0.3, y1, z0], [0, y1 + 0.02, z0], [0, y1 + 0.02, z1], MAT.ACCENT);
  if (D.lat >= 6) {
    for (let k = 0; k < 6; k++) {
      const z = z0 + 0.06 + ((z1 - z0 - 0.12) * k) / 5;
      soup.box(hw, y0, z - 0.05, hw + 0.05, y1 - 0.32, z + 0.05, MAT.ACCENT, 'nx');
    }
    soup.box(hw, y0, z0, hw + 0.05, y0 + 0.12, z1, MAT.ACCENT, 'nx');
    soup.box(hw, y1 - 0.42, z0, hw + 0.05, y1 - 0.32, z1, MAT.ACCENT, 'nx');
  }
  // the tailgate hopper: bulges back and tapers up to the roof
  const tl = !D.wheel ? [[y0 - 0.35, L2 - 0.25], [y0 + 0.8, L2 - 0.1], [y1, z1 + 0.5]] : [[y0 - 0.35, L2 - 0.25], [y0 + 0.55, L2 - 0.02], [y0 + 1.15, L2 - 0.35], [y1 - 0.25, z1 + 0.75], [y1, z1 + 0.35]];
  for (let k = 0; k + 1 < tl.length; k++) {
    const [ya, za] = tl[k];
    const [yb, zb] = tl[k + 1];
    // the side of it, and the back: the loading mouth is the dark part in the middle
    soup.quad([hw - 0.02, ya, za], [hw - 0.02, ya, z1], [hw - 0.02, yb, z1], [hw - 0.02, yb, zb], MAT.ACCENT);
    const mouth = k === 1;
    soup.quad([0, ya, za], [hw - 0.02, ya, za], [hw - 0.02, yb, zb], [0, yb, zb], mouth ? MAT.UNDER : MAT.ACCENT);
  }
  if (D.limb) {
    // the hand rail and the footboard
    limb(soup, [hw + 0.04, 1.3, L2 - 0.1], [hw + 0.04, 2.3, L2 - 0.4], 0.018, 0.018, 4, MAT.CHROME);
    soup.box(hw - 0.55, 0.42, L2 - 0.3, hw + 0.02, 0.47, L2 + 0.05, MAT.TRIM);
    // the lifting comb across the mouth
    soup.box(0, 1.24, L2 - 0.02, 0.95, 1.34, L2 + 0.06, MAT.TRIM, 'nx');
    // the lifting rams beside the tailgate
    limb(soup, [hw + 0.03, 1.6, z1 - 0.15], [hw + 0.03, 2.9, z1 + 0.55], 0.05, 0.035, 5, MAT.CHROME);
  }
  soup.mirrorFrom(from);
  // the front wall over the cab
  soup.quad([hw, y0, z0], [-hw, y0, z0], [-hw, y1 - 0.3, z0], [hw, y1 - 0.3, z0], MAT.ACCENT);
  soup.quad([hw, y1 - 0.3, z0], [-hw, y1 - 0.3, z0], [-hw + 0.3, y1, z0], [hw - 0.3, y1, z0], MAT.ACCENT);
  amberBar(soup, 2.7, -L2 + 0.75, 0.62, D);
}

/** The fire engine: a crew cab with four doors, a body with roller shutters, ladders on the roof, blue beacons. */
function fire(soup, b, lod, kit, D) {
  const L2 = b.L / 2;
  const def = cabDef(b, 3.1, 2.78, b.hw - 0.05, { bp: [[1.55, 0.22]], doors: [0.3, 1.55, 2.75], side: [0.28, 2.75] });
  cab(soup, b, def, lod, kit);
  truckMirrors(soup, b, def.hw, D);
  truckWheels(soup, b, D, kit, true);
  const hw = b.hw;
  const z0 = -L2 + 3.16;
  const z1 = L2 - 0.04;
  const y0 = 0.95;
  const y1 = 2.95;
  chassis(soup, b, z0 - 0.4, y0 + 0.05, D);
  rearPlate(soup, b, D);
  soup.box(-hw, y0, z0, hw, y1, z1, MAT.PAINT, 'ny');
  for (const s of [-1, 1]) {
    // the white band round the body and the cab, the roller shutters above it
    const x = s * hw;
    const far = s > 0 ? 'nxpynypznz' : 'pxpynypznz';
    soup.box(Math.min(x, x + s * 0.012), 1.16, -L2 + 0.5, Math.max(x, x + s * 0.012), 1.4, z1 - 0.02, MAT.ACCENT, D.lat >= 6 ? '' : far);
    if (!D.wheel) {
      soup.box(Math.min(x, x + s * 0.02), 1.5, z0 + 0.12, Math.max(x, x + s * 0.02), 2.72, z1 - 0.1, MAT.ALU, far);
      continue;
    }
    const n = 3;
    for (let k = 0; k < n; k++) {
      const a = z0 + 0.12 + ((z1 - z0 - 0.2) * k) / n;
      const c = a + (z1 - z0 - 0.2) / n - 0.1;
      soup.box(Math.min(x, x + s * 0.02), 1.5, a, Math.max(x, x + s * 0.02), 2.72, c, MAT.ALU, D.lat >= 6 ? '' : far);
      if (D.lat >= 6) for (let q = 1; q < 7; q++) soup.box(Math.min(x, x + s * 0.026), 1.5 + q * 0.17, a, Math.max(x, x + s * 0.026), 1.512 + q * 0.17, c, MAT.TRIM);
    }
  }
  // the rear shutter, the ladders on the roof, the water cannon
  if (D.wheel) soup.box(-0.7, 1.45, z1, 0.7, 2.7, z1 + 0.02, MAT.ALU, 'nz');
  if (D.lat >= 6) {
    for (const x of [-0.72, -0.34, 0.34, 0.72]) limb(soup, [x, y1 + 0.16, z0 - 0.9], [x, y1 + 0.16, z1 - 0.1], 0.028, 0.028, 4, MAT.CHROME);
    const rungs = 13;
    for (let k = 0; k < rungs; k++) {
      const z = z0 - 0.7 + ((z1 - z0 + 0.4) * k) / (rungs - 1);
      for (const x of [-0.53, 0.53]) limb(soup, [x - 0.19, y1 + 0.16, z], [x + 0.19, y1 + 0.16, z], 0.014, 0.014, 3, MAT.CHROME);
    }
    for (const z of [z0 + 0.3, z1 - 0.4]) soup.box(-0.8, y1, z - 0.04, 0.8, y1 + 0.13, z + 0.04, MAT.TRIM, 'ny');
  } else if (D.wheel) {
    for (const x of [-0.53, 0.53]) soup.box(x - 0.2, y1 + 0.1, z0 - 0.9, x + 0.2, y1 + 0.18, z1 - 0.1, MAT.CHROME);
  } else soup.box(-0.75, y1, z0, 0.75, y1 + 0.18, z1 - 0.1, MAT.CHROME, 'ny');
  // the light bar across the cab roof
  soup.box(-0.95, 2.78, -L2 + 0.62, 0.95, 2.94, -L2 + 0.92, MAT.BEACON, 'ny');
}

/* ---------------------------------------------------------------------------------------------- coaches */

/** The tourist coach: one tall shell with tinted glass from the windscreen to the tail, hatches below it. */
function coach(soup, b, lod, kit, D) {
  const L2 = b.L / 2;
  const hw = b.hw;
  if (lod.box) {
    soup.box(-hw, 0.35, -L2, hw, 1.62, L2, MAT.PAINT, '', { ny: MAT.UNDER });
    soup.box(-hw, 1.62, -L2, hw, 3.12, L2, MAT.GLASS, 'nypy');
    soup.box(-hw, 3.12, -L2 + 0.1, hw, b.H, L2, MAT.PAINT);
  } else {
    kit.shell(soup, { ...b, build: undefined, bp: D.lat >= 6 ? b.bp : b.bp.slice(0, 1) }, D.lat >= 6 ? { ...lod, step: 2.2, nose: [0, 0.2, 0.45, 0.7, 0.87, 1], arch: 7 } : { ...lod, step: 6 });
    // the air conditioner on the roof, the long mirrors bent forwards like horns, the luggage hatches
    lump(soup, [0, b.H + 0.02, 0.8], [0.95, 0.14, 1.5], 0.3, D, MAT.PAINT);
    const from = soup.tris;
    limb(soup, [hw - 0.12, b.H - 0.35, -L2 + 0.12], [hw + 0.2, b.H - 0.55, -L2 - 0.12], 0.03, 0.03, 4, MAT.TRIM);
    lump(soup, [hw + 0.2, b.H - 0.9, -L2 - 0.1], [0.1, 0.32, 0.07], 0.5, D, MAT.TRIM);
    soup.mirrorFrom(from);
  }
  truckWheels(soup, b, D, kit, false);
  rearPlate(soup, b, D);
}

/** Clothes of the people on the open deck. */
const COATS = [MAT.CLOTH, MAT.SHIRT, MAT.WHITE, MAT.TRIM, MAT.RED];

/** Someone sitting on the open deck: trunk and head. */
function sitter(soup, x, y, z, k) {
  const coat = COATS[k % 5];
  soup.box(x - 0.18, y, z - 0.12, x + 0.18, y + 0.52, z + 0.12, coat, 'ny');
  lump(soup, [x, y + 0.68, z - 0.02], [0.095, 0.12, 0.1], 0.95, { lat: 4, lon: 6 }, k % 3 ? MAT.SKIN : MAT.TRIM);
}

/**
 * The red sightseeing double-decker: two decks, the front half of the upper one glazed and roofed, the rear half
 * open with a rail, rows of seats and people on them.
 */
function tour(soup, b, lod, kit, D) {
  const L2 = b.L / 2;
  const hw = b.hw;
  const deck = 2.28; // floor of the upper deck
  const wall = 3.0; // top of its parapet
  const open = 0.2; // the roof ends here (z)
  const zf = -L2;
  if (!D.wheel) {
    soup.box(-hw, 0.32, zf, hw, 1.05, L2, MAT.PAINT, 'nypy');
    soup.box(-hw, 1.05, zf + 0.02, hw, 1.98, L2, MAT.GLASS, 'nypy', { pz: MAT.PAINT });
    soup.box(-hw, 1.98, zf + 0.05, hw, wall, L2, MAT.PAINT, 'nypy');
    soup.box(-hw + 0.04, wall, zf + 0.25, hw - 0.04, b.H - 0.2, open, MAT.GLASS, 'nypy');
    soup.box(-hw + 0.06, b.H - 0.2, zf + 0.36, hw - 0.06, b.H, open + 0.1, MAT.PAINT, 'ny');
    soup.quad([-hw, wall - 0.2, L2], [hw, wall - 0.2, L2], [hw, wall - 0.2, open], [-hw, wall - 0.2, open], MAT.CLOTH);
    soup.box(-1, wall - 0.2, open + 0.5, 1, wall + 0.22, L2 - 0.5, MAT.CLOTH, 'ny');
    for (const s of [-1, 1]) {
      const x = s * (hw + 0.01);
      const q = [[x, 2.14, L2 - 0.3], [x, 2.14, zf + 0.6], [x, 2.7, zf + 0.6], [x, 2.7, L2 - 0.3]];
      if (s < 0) q.reverse();
      soup.quad(...q, MAT.ACCENT);
    }
    truckWheels(soup, b, D, kit, false);
    return;
  }
  // the lower storey and the parapet
  const e = 0.12;
  const face = (x0, x1, y0, y1, z0, z1, code, skip, codes) => soup.box(x0, y0, z0, x1, y1, z1, code, skip, codes);
  face(-hw, hw, 0.32, 1.05, zf + e, L2, MAT.PAINT, 'py', { ny: MAT.UNDER });
  face(-hw + 0.02, hw - 0.02, 1.05, 1.98, zf + e + 0.04, L2 - 0.02, MAT.GLASS, 'nypy', { pz: MAT.PAINT });
  face(-hw, hw, 1.98, wall, zf + e, L2, MAT.PAINT, 'py');
  // a slanted nose under the upper windscreen
  soup.quad([hw - 0.1, 0.34, zf], [-hw + 0.1, 0.34, zf], [-hw + 0.1, 1.05, zf], [hw - 0.1, 1.05, zf], MAT.PAINT);
  soup.quad([hw - 0.1, 1.05, zf], [-hw + 0.1, 1.05, zf], [-hw + 0.12, 2.1, zf + 0.08], [hw - 0.12, 2.1, zf + 0.08], MAT.GLASS);
  soup.quad([hw - 0.12, 2.1, zf + 0.08], [-hw + 0.12, 2.1, zf + 0.08], [-hw + 0.1, 2.62, zf + 0.06], [hw - 0.1, 2.62, zf + 0.06], MAT.PAINT);
  for (const s of [-1, 1]) {
    const x = s * hw;
    const xi = s * (hw - 0.1);
    for (const [y0, y1, code] of [[0.34, 1.05, MAT.PAINT], [1.05, 2.0, MAT.GLASS], [2.0, 2.62, MAT.PAINT]]) {
      const q = [[xi, y0, zf], [x, y0, zf + e], [x, y1, zf + e], [xi, y1, zf + (y1 > 1.5 ? 0.07 : 0)]];
      if (s > 0) q.reverse();
      soup.quad(...q, code);
    }
    // pillars of the lower windows, the doors on the right
    const n = D.lat >= 6 ? 7 : 4;
    for (let k = 1; k < n; k++) {
      const z = zf + 0.1 + (b.L * k) / (n + 0.2);
      soup.box(Math.min(xi, x), 1.05, z - 0.05, Math.max(xi, x), 1.98, z + 0.05, MAT.PAINT, 'nypypznz' + (s > 0 ? 'nx' : 'px'));
    }
    // the yellow and white graphics along the side
    const gx = (o) => [Math.min(x, x + s * o), Math.max(x, x + s * o)];
    const [g0, g1] = gx(0.008);
    const one = 'nypypznz' + (s > 0 ? 'nx' : 'px');
    soup.box(g0, 2.14, zf + 0.6, g1, 2.34, L2 - 0.25, MAT.ACCENT, one);
    soup.box(g0, 2.42, -0.4, g1, 2.78, 2.6, MAT.WHITE, one);
  }
  if (D.lat >= 6) {
    for (const z of [zf + 0.95, -0.35]) {
      soup.box(hw - 0.01, 0.4, z - 0.55, hw + 0.012, 1.95, z + 0.55, MAT.TRIM, 'nx');
      soup.box(hw + 0.01, 0.5, z - 0.48, hw + 0.016, 1.88, z - 0.04, MAT.GLASS, 'nx');
      soup.box(hw + 0.01, 0.5, z + 0.04, hw + 0.016, 1.88, z + 0.48, MAT.GLASS, 'nx');
    }
  }
  // the floor of the open deck, the inside of the parapet
  soup.quad([-hw + 0.06, deck, L2 - 0.06], [hw - 0.06, deck, L2 - 0.06], [hw - 0.06, deck, open], [-hw + 0.06, deck, open], MAT.TRIM);
  for (const s of [-1, 1]) {
    const x = s * (hw - 0.05);
    const q = [[x, deck, open], [x, deck, L2 - 0.05], [x, wall, L2 - 0.05], [x, wall, open]];
    if (s > 0) q.reverse();
    soup.quad(...q, MAT.PAINT);
    // the top edge of the parapet and the rail above it
    soup.box(Math.min(x, s * hw), wall - 0.01, open, Math.max(x, s * hw), wall, L2, MAT.PAINT, 'ny');
    if (D.lat >= 6) limb(soup, [s * (hw - 0.05), wall + 0.18, open], [s * (hw - 0.05), wall + 0.18, L2 - 0.05], 0.018, 0.018, 4, MAT.CHROME);
  }
  soup.quad([hw - 0.05, deck, L2 - 0.05], [-hw + 0.05, deck, L2 - 0.05], [-hw + 0.05, wall, L2 - 0.05], [hw - 0.05, wall, L2 - 0.05], MAT.PAINT);
  // the glazed front part of the upper deck and its roof
  const top = b.H;
  soup.quad([hw - 0.1, 2.62, zf + 0.06], [-hw + 0.1, 2.62, zf + 0.06], [-hw + 0.16, top - 0.22, zf + 0.42], [hw - 0.16, top - 0.22, zf + 0.42], MAT.GLASS);
  for (const s of [-1, 1]) {
    const q = [[s * hw, wall, open], [s * hw, wall, zf + 0.3], [s * (hw - 0.08), top - 0.22, zf + 0.44], [s * (hw - 0.08), top - 0.22, open]];
    if (s < 0) q.reverse();
    soup.quad(...q, MAT.GLASS);
    const f = [[s * hw, wall, zf + 0.3], [s * hw, wall - 0.4, zf + e], [s * (hw - 0.1), 2.62, zf + 0.06], [s * (hw - 0.14), top - 0.22, zf + 0.42]];
    if (s < 0) f.reverse();
    soup.quad(...f, MAT.PAINT);
    if (D.lat >= 6) for (const z of [zf + 1.7, zf + 3.2, open - 0.06]) limb(soup, [s * (hw - 0.0), wall, z], [s * (hw - 0.08), top - 0.2, z], 0.05, 0.05, 4, MAT.PAINT);
  }
  soup.box(-hw + 0.06, top - 0.22, zf + 0.36, hw - 0.06, top, open + 0.1, MAT.PAINT);
  // seats and people on the open deck
  const rows = 6;
  for (let k = 0; k < rows; k++) {
    const z = open + 0.75 + k * 0.78;
    for (const [i, x] of [-0.9, -0.46, 0.46, 0.9].entries()) {
      if (D.lat < 6) {
        // further away: a bench back for two, the people as two boxes each
        if (i % 2 === 0) soup.box(x - 0.2, deck + 0.4, z - 0.02, x + 0.64, deck + 0.98, z + 0.05, MAT.ACCENT, 'nypxnx');
        if ((k * 7 + i * 5 + 3) % 9 < 5) {
          soup.box(x - 0.17, deck + 0.7, z - 0.28, x + 0.17, deck + 0.98, z - 0.04, COATS[(k * 4 + i) % 5], 'nypz');
          soup.box(x - 0.09, deck + 1.0, z - 0.26, x + 0.09, deck + 1.24, z - 0.08, (k + i) % 3 ? MAT.SKIN : MAT.TRIM, 'ny');
        }
        continue;
      }
      soup.box(x - 0.2, deck + 0.4, z - 0.02, x + 0.2, deck + 0.98, z + 0.05, MAT.ACCENT);
      if (D.lat >= 6) soup.box(x - 0.2, deck + 0.36, z - 0.42, x + 0.2, deck + 0.44, z, MAT.ACCENT);
      const h = (k * 7 + i * 5 + 3) % 9;
      if (h < 5) sitter(soup, x, deck + 0.44, z - 0.16, k * 4 + i);
    }
  }
  truckMirrors(soup, b, hw, D);
  truckWheels(soup, b, D, kit, false);
  rearPlate(soup, b, D);
}

/** Builders by the `build` name of the body. */
export const BUILDERS = Object.freeze({ motorcycle, moped, washer, plough, sweeper, refuse, fire, coach, tour });

/**
 * Add the geometry of body `b` at level `lod` to `soup`.
 * @param {Object} soup the triangle soup of build.js @param {import('./catalog.js').BodyDef} b
 * @param {Object} lod one of `LOD_DEFS`
 * @param {{wheel: Function, shell: Function}} kit `shell(soup, def, lod)`: a lofted body shell, both halves
 */
export function buildSpecial(soup, b, lod, kit) {
  const f = BUILDERS[b.build];
  if (!f) throw new Error(`vehicles: no builder ${b.build} for ${b.id} (${BODY.length} bodies)`);
  f(soup, b, lod, kit, DETAIL[lod.name]);
}
