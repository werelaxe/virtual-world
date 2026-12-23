/**
 * Carved flowers: the kinds a garden marble of the early 18th century is heaped with. Each is one solid seen from
 * its centre (a radius for every direction), with the centre drilled as the carvers drilled it. `flower(kind, seed)`
 * returns a distance function in the flower's own space (radius 1, facing +z); `flowerAt` sets it into a clay piece.
 */
import { frameLook, smooth, clamp, smax, rng } from './forms.mjs';

/**
 * Rows of petals over a ball, seen from the heart outwards: every row begins at a scalloped line and stands proud of
 * the one inside it. Returns the radius by the angle from the axis and the angle round it (outermost row about 1).
 */
function petals(R, rows, from, to, n, step) {
  const row = [];
  for (let i = 0; i < rows; i++) {
    const t = from + ((to - from) * i) / Math.max(1, rows - 1), m = n + (i > 1 ? 1 : 0);
    row.push({ t, n: m, ph: R() * 6.28, off: R() * 6.28, dir: R() < 0.5 ? -1 : 1, bend: R() * 6.28, s: step * (0.85 + 0.4 * R()), lift: Array.from({ length: m }, () => 0.72 + 0.62 * R()), out: Array.from({ length: m }, () => (R() - 0.5) * 0.13) });
  }
  const r0 = 1 - row.reduce((a, q) => a + q.s, 0) * 0.92;
  return (th, a) => {
    let r = r0;
    for (const q of row) {
      // each petal lies with one side over its neighbour and the other side under the next: its rim runs slantwise
      const v = ((q.dir * (a + q.ph)) / 6.28318) * q.n, i = Math.floor(v), f = v - i, j = ((i % q.n) + q.n) % q.n, l = (j + 1) % q.n, b = smooth(0.8, 1, f);
      const e = q.t + 0.08 * Math.cos(a - q.off) + (f - 0.5) * 0.24 * (1 - b) - 0.12 * b - 0.05 * Math.sin(Math.PI * f) + q.out[j] * (1 - b) + q.out[l] * b;
      const up = q.s * (q.lift[j] * (1 - b) + q.lift[l] * b);
      // a thick lip, and the dark line where it covers the row inside it
      if (th > e - 0.2) r += up * (smooth(e, e + 0.1, th) + 0.5 * (Math.exp(-(((th - e - 0.12) / 0.1) ** 2)) - smooth(e, e + 0.5, th) * 0.75) - 0.45 * Math.exp(-(((th - e + 0.05) / 0.075) ** 2)));
    }
    return r;
  };
}

const KINDS = {
  /** a full rose: a bun of petals laid one over the other like scales, round a drilled heart */
  rose(R) {
    const L = petals(R, 5, 0.42, 1.75, 4, 0.062), hole = 0.2 + 0.05 * R(), flat = 0.82 + 0.1 * R();
    return (x, y, z) => {
      const l = Math.hypot(x, y, z) || 1e-6, rho = Math.hypot(x, y), th = Math.acos(clamp(z / l, -1, 1)), a = Math.atan2(y, x);
      const round = 1 / Math.sqrt(Math.sin(th) ** 2 + (Math.cos(th) / flat) ** 2);
      const r = round * (L(th, a) - 0.12 * smooth(2.0, 2.8, th));
      return smax((l - r) * 0.85, -Math.max(rho - hole, 0.0 - z), 0.06);
    };
  },
  /** a small open flower: five or six blunt petals, dished, round a drilled eye */
  daisy(R) {
    const n = 5 + Math.floor(R() * 1.6), ph = R() * 6.28, hole = 0.21 + 0.05 * R(), flat = 0.58 + 0.12 * R(), deep = 0.15 + 0.06 * R(), dish = 0.66 + 0.1 * R();
    return (x, y, z) => {
      const l = Math.hypot(x, y, z) || 1e-6, rho = Math.hypot(x, y), s = rho / l, c = z / l, a = Math.atan2(y, x);
      const q = Math.abs(Math.cos((n * a + ph) / 2));
      let r = 1 / Math.sqrt(s * s + (c / flat) ** 2);
      // blunt petals: the outline goes in where two of them meet, and a shallow furrow runs from there to the eye
      r *= 1 - deep * Math.pow(1 - q, 1.6) * smooth(0.5, 0.95, s) - 0.03 * Math.pow(1 - q, 3) * smooth(0.3, 0.6, s);
      let d = (l - r) * 0.8;
      d = smax(d, dish - Math.hypot(x, y, z - flat - dish + 0.3), 0.07);
      return smax(d, -Math.max(rho - hole, -0.25 - z), 0.05);
    };
  },
  /** a bell: a round thick-lipped cup with a few petals laid over its outside, narrowing to the stem */
  cup(R) {
    const L = petals(R, 3, 0.95, 1.8, 3, 0.05), hole = 0.36 + 0.07 * R(), n = 3 + Math.floor(R() * 2), ph = R() * 6.28;
    return (x, y, z) => {
      const l = Math.hypot(x, y, z) || 1e-6, rho = Math.hypot(x, y), th = Math.acos(clamp(z / l, -1, 1)), a = Math.atan2(y, x);
      const r = 0.96 * L(th, a) * (1 - 0.18 * smooth(0.75, 0.1, th)) + 0.25 * smooth(2.2, 3.0, th);
      const h = hole * (1 + 0.045 * Math.cos(n * a + ph)) * (1 + 0.35 * smooth(0.45, 0.85, z));
      return smax((l - r) * 0.8, -Math.max(rho - h, -0.35 - z), 0.13);
    };
  },
  /** a bud or a peony not yet open: a ball of closed petals */
  bud(R) {
    const L = petals(R, 5, 0.25, 1.75, 3, 0.062), long = 1.0 + 0.16 * R();
    return (x, y, z) => {
      const q = z / long, l = Math.hypot(x, y, q) || 1e-6, th = Math.acos(clamp(q / l, -1, 1)), a = Math.atan2(y, x);
      return (l - L(th, a) + 0.1 * smooth(2.1, 2.9, th)) * 0.85;
    };
  },
};

export function flower(kind, seed) {
  return KINDS[kind](rng(977 + seed * 7919));
}

/**
 * Set a flower into a piece of clay (or anything with `addFn`-like `add(lo, hi, f, k)`).
 * @param {(lo: number[], hi: number[], f: Function, k: number) => void} add
 * @param {string} kind @param {number[]} c centre @param {number[]} n the way it faces @param {number} r radius
 */
export function flowerAt(add, kind, c, n, r, seed, k = 0.002) {
  const F = frameLook(c, n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
  const f = flower(kind, seed);
  const m = r * 1.25 + 0.012;
  add([c[0] - m, c[1] - m, c[2] - m], [c[0] + m, c[1] + m, c[2] + m], (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    if (px * px + py * py + pz * pz > m * m) return 0.02;
    return f((px * F.X[0] + py * F.X[1] + pz * F.X[2]) / r, (px * F.Y[0] + py * F.Y[1] + pz * F.Y[2]) / r, (px * F.Z[0] + py * F.Z[1] + pz * F.Z[2]) / r) * r;
  }, k);
}
