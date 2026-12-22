/**
 * A classical head in clay. Local frame: origin between the ears, +z out of the face, +y up, +x her left; metres
 * for a head 0.24 m from chin to crown. Returns the bare head (no hair); `curl` and `lock` build hair on it.
 */
import { V, M3, sphere, ellipsoid, cone, tube, union, add, carve, intersect, plane, spline, box } from './sdf.js';

const mirror = (p) => [-p[0], ...p.slice(1)];
const both = (fn) => [fn(1), fn(-1)];

/**
 * @param {object} [o] proportions that give the face its character
 * @param {number} [o.cheek] fullness of the cheeks (1 = default)   @param {number} [o.jaw] width of the jaw
 * @param {number} [o.lidU] upper lid edge, degrees above the axis of the eye  @param {number} [o.lidL] lower lid, degrees below
 * @param {number} [o.smile] lift of the corners of the mouth in metres
 * @param {number} [o.pout] how far the lips are set back into the face, metres (0 = full classical lips)
 * @param {number} [o.mouth] width of the mouth (1 = the small classical mouth, as wide as the nose)
 * @param {number} [o.brow] 0..1 the heavy brow, deep eyes, flat cheeks and square chin of a man
 * @param {number} [o.open] 0..1 how far the lips part
 */
export function head(o = {}) {
  const cheek = o.cheek ?? 1, jaw = o.jaw ?? 1, smile = o.smile ?? 0.0012, pz = -(o.pout ?? 0), mw = o.mouth ?? 1;
  const back = (x) => pz - 0.014 * (mw - 1) * (Math.abs(x) / 0.0195) ** 2;      // a wider mouth wraps further round the teeth
  const man = o.brow ?? 0, gape = o.open ?? 0;
  const lidU = (o.lidU ?? 20) * Math.PI / 180, lidL = (o.lidL ?? 13) * Math.PI / 180;
  const skull = union(0.03,
    ellipsoid([0, 0.035, -0.012], [0.076, 0.09, 0.094]),                     // cranium
    ellipsoid([0, -0.024, 0.026], [0.061 * jaw, 0.08, 0.07]),                // the mass of the face
    ellipsoid([0, 0.05, 0.05], [0.062, 0.05, 0.0465]),                       // forehead
  );
  let f = add(skull, [
    [ellipsoid([0, -0.076, 0.046], [0.031 * jaw, 0.034, 0.042]), 0.028],     // jaw
    [ellipsoid([0, -0.096, 0.0815], [0.0165, 0.017, 0.019]), 0.018],         // chin
    [ellipsoid([0, -0.095, 0.03], [0.03, 0.017, 0.04]), 0.022],              // fullness under the chin
    ...both((s) => [ellipsoid([0.033 * s, -0.034, 0.0585], [0.028 * cheek, 0.035, 0.027 * cheek]), 0.026]),   // cheeks
    ...both((s) => [ellipsoid([0.05 * s, -0.004, 0.05], [0.021, 0.017, 0.021]), 0.022]),                     // cheek bones
    [ellipsoid([0, -0.058, 0.079], [0.025, 0.025, 0.0225]), 0.014],          // the muzzle the lips sit on
    // brows: a soft roll over each eye, meeting over the root of the nose
    ...both((s) => [tube(spline([[0.008 * s, 0.025, 0.0885, 0.0065], [0.022 * s, 0.0285, 0.0865, 0.0065], [0.04 * s, 0.0275, 0.0775, 0.006], [0.054 * s, 0.02, 0.063, 0.005]], 8)), 0.016]),
  ]);
  // eye sockets
  f = carve(f, [
    ...both((s) => [ellipsoid([0.0325 * s, 0.006, 0.0885 - 0.0015 * man], [0.021 + 0.002 * man, 0.0125 + 0.0025 * man, 0.0145], ), 0.012 - 0.004 * man]),
    ...both((s) => [ellipsoid([0.074 * s, 0.012, 0.042], [0.012, 0.03, 0.03]), 0.03]),          // temples
  ]);
  // eyeballs and lids
  const eyes = [];
  for (const s of [1, -1]) {
    const E = [0.0325 * s, 0.0055, 0.0672];
    const up = intersect(sphere(E, 0.0164), plane(E, [0, -Math.cos(lidU), Math.sin(lidU)]));
    const lo = intersect(sphere(E, 0.0157), plane(E, [0, Math.cos(lidL), Math.sin(lidL)]));
    eyes.push([sphere(E, 0.0142), 0.001], [up, 0.0012], [lo, 0.0012]);
    // the fold of skin over the upper lid, and the bag under the lower
    if (man < 0.5) eyes.push([tube(spline([[E[0] - 0.016 * s, 0.0125, 0.073, 0.0035], [E[0] - 0.004 * s, 0.0185, 0.0805, 0.004], [E[0] + 0.009 * s, 0.0175, 0.0775, 0.004], [E[0] + 0.019 * s, 0.01, 0.066, 0.0035]], 8)), 0.006]);
  }
  f = add(f, eyes);
  // nose: a straight classical bridge running out of the forehead
  f = add(f, [
    [cone([0, 0.032, 0.09], [0, -0.027, 0.113], 0.007, 0.0072), 0.011],
    ...(man ? both((s) => [tube(spline([[0.006 * s, 0.021, 0.093, 0.006 * man], [0.02 * s, 0.0235, 0.091, 0.0075 * man], [0.038 * s, 0.0245, 0.083, 0.007 * man], [0.054 * s, 0.015, 0.066, 0.005 * man]], 8)), 0.007]) : []),
    ...(man ? both((s) => [ellipsoid([0.05 * s, -0.013, 0.05], [0.013, 0.012, 0.026], M3.rotY(30 * s)), 0.024]) : []),
    ...(man ? [[box([0, -0.0955, 0.083], [0.012 * man, 0.006, 0.006], 0.009), 0.012]] : []),
    [ellipsoid([0, -0.018, 0.091], [0.0105, 0.03, 0.013]), 0.011],
    [ellipsoid([0, -0.0325, 0.115], [0.0082, 0.0078, 0.0088]), 0.006],
    ...both((s) => [ellipsoid([0.0112 * s, -0.0375, 0.1008], [0.0062, 0.006, 0.0085], M3.rotY(-20 * s)), 0.007]),
    [cone([0, -0.0405, 0.113], [0, -0.0445, 0.099], 0.0042, 0.0048), 0.004],
  ]);
  f = carve(f, [
    ...both((s) => [ellipsoid([0.0064 * s, -0.0452, 0.1035], [0.0038, 0.0038, 0.006]), 0.0025]),            // nostrils
  ]);
  // lips: tapering cushions wrapped round the teeth, parted by the line of the mouth
  f = add(f, [
    ...both((s) => [ellipsoid([0.0075 * mw * s, -0.058, 0.0962 + back(0.006)], [0.0108 * mw, 0.0054, 0.0078], M3.rotY(24 * s)), 0.003]),
    [sphere([0, -0.0592, 0.1032 + pz], 0.004), 0.003],                                             // the bead of the upper lip
    ...both((s) => [ellipsoid([0.0058 * mw * s, -0.069, 0.0952 + back(0.005)], [0.0098 * mw, 0.0068, 0.0084], M3.rotY(22 * s)), 0.003]),
  ]);
  const line = spline([[-0.0195, -0.0618 + smile, 0.0875, 0.0013], [-0.011, -0.0636, 0.0992, 0.0015], [-0.004, -0.063, 0.1035, 0.0014], [0, -0.0636, 0.1045, 0.0014], [0.004, -0.063, 0.1035, 0.0014], [0.011, -0.0636, 0.0992, 0.0015], [0.0195, -0.0618 + smile, 0.0875, 0.0013]].map((q) => [q[0] * mw, q[1], q[2] + back(q[0]), q[3]]), 18);
  f = carve(f, [
    [tube(line), 0.002],
    ...(gape ? [[ellipsoid([0, -0.0645, 0.1 + pz], [0.013 * mw, 0.0055 * gape, 0.012]), 0.003]] : []),
    ...both((s) => [sphere([0.0205 * mw * s, -0.0614 + smile, 0.087 + back(0.0205)], man ? 0.0012 : 0.0028), 0.005]),           // the corners of the mouth
    [tube([[0, -0.0462, 0.1045, 0.0018], [0, -0.0525, 0.1075, 0.0022]]), 0.004],              // the groove under the nose
    [ellipsoid([0, -0.0805, 0.1035], [0.013, 0.0045, 0.005]), 0.008],                         // between lip and chin
  ]);
  // ears, mostly under the hair
  f = add(f, both((s) => [ellipsoid([0.0745 * s, -0.004, -0.002], [0.0075, 0.03, 0.017], M3.euler(-18 * s, 0, 8 * s)), 0.004]));
  f = carve(f, both((s) => [ellipsoid([0.081 * s, -0.002, 0.002], [0.005, 0.018, 0.009], M3.euler(-18 * s, 0, 8 * s)), 0.004]));
  return f;
}

/**
 * One curled lock lying on the head: a spiral of two strands. `c` centre, `n` outward normal, `t` direction of
 * the start of the spiral, `R` its radius, `r` thickness of the lock.
 */
export function curl(c, n, t, R, r, { turns = 1.15, hand = 1, lift = 0.5, steps = 22 } = {}) {
  n = V.norm(n);
  t = V.norm(V.sub(t, V.mul(n, V.dot(t, n))));
  const b = V.cross(n, t);
  const strands = [];
  for (const off of [-0.34, 0.34]) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const s = i / steps, ang = s * turns * 2 * Math.PI * hand;
      const rad = R * (1 - 0.8 * s) + off * r * (1 - 0.5 * s);
      const p = V.add(c, V.add(V.add(V.mul(t, Math.cos(ang) * rad), V.mul(b, Math.sin(ang) * rad)), V.mul(n, lift * r * s)));
      pts.push([...p, r * 0.64 * (1 - 0.4 * s)]);
    }
    strands.push(tube(pts));
  }
  return union(0.0012, ...strands);
}

/** A wavy lock of three strands along a path of [x, y, z, r] points. */
export function lock(path, steps = 14) {
  const pts = spline(path, steps);
  const out = [];
  for (let k = 0; k < 3; k++) {
    const ph = k * 2.094;
    out.push(tube(pts.map((p, i) => {
      const a = i * 0.9 + ph, w = p[3] * 0.42;
      return [p[0] + Math.cos(a) * w, p[1], p[2] + Math.sin(a) * w, p[3] * 0.66];
    })));
  }
  return union(0.0012, ...out);
}

export { mirror };
