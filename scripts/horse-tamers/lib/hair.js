/**
 * The hair of tails and manes as a sculptor models it: one full mass that swings as a whole, covered by broad flat tufts that overlap
 * like tiles; every tuft is combed by fine parallel grooves which run together towards its point. (Tubes side by side read as a bundle
 * of rods with blunt ends.)
 */
import { V, spline, hash, noise3, smoothstep, union, carve, ellipsoid } from './sdf.js';
import { shell } from './drape.js';

/** Lines with evenly spaced points by length: `at(u, t)` is smooth across them (u) and along them (t), both 0..1. */
export function strands(guides, S = 64) {
  const lines = guides.map((g) => {
    const r = spline(g, 28), L = [0];
    for (let i = 1; i < r.length; i++) L.push(L[i - 1] + V.dist(r[i], r[i - 1]));
    let a = 0;
    return Array.from({ length: S + 1 }, (_, i) => { const l = L[L.length - 1] * i / S; while (a < r.length - 2 && L[a + 1] < l) a++; return V.lerp(r[a], r[a + 1], Math.min(1, (l - L[a]) / (L[a + 1] - L[a] || 1))); });
  });
  const on = (g, t) => { const x = Math.min(S - 1e-6, Math.max(0, t * S)), i = Math.floor(x); return V.lerp(g[i], g[i + 1], x - i); };
  const Q = lines.length - 1;
  return (u, t) => {
    const x = Math.min(Q - 1e-6, Math.max(0, u * Q)), i = Math.floor(x), q = x - i, b = on(lines[i], t), c = on(lines[i + 1], t);
    const a = i ? on(lines[i - 1], t) : V.sub(V.mul(b, 2), c), d = i + 2 <= Q ? on(lines[i + 2], t) : V.sub(V.mul(c, 2), b);
    const p = [0, 1, 2].map((e) => b[e] + 0.5 * q * (c[e] - a[e] + q * (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e] + q * (3 * (b[e] - c[e]) + d[e] - a[e]))));
    // past the outer lines: straight on
    const over = u < 0 ? u * Q : u > 1 ? (u - 1) * Q : 0;
    return over ? V.add(p, V.mul(V.sub(c, b), over)) : p;
  };
}

/**
 * A mass of hair between `guides`: the lines the hair follows from the root to the tip, side by side from one edge of the mass to the other.
 * @param {number[][][]} guides [x, y, z] knots of every line
 * @param {object} o
 * @param {number} [o.tufts] tufts across one face of the mass @param {number} [o.combs] strands (ridges) of one tuft
 * @param {number} [o.depth] half the thickness of the mass, metres @param {number[]|((u: number, t: number) => number[])} [o.face] the way its broad side looks
 * @param {boolean} [o.both] hair on both faces (false: it lies on a body, only the outer face is made) @param {number} [o.dive] the edge of a tuft lies this deep
 * @param {number} [o.waves] @param {number} [o.sway] waves along the hair and how far they swing, metres; the whole mass swings together
 * @param {number} [o.part] where along the hair the tufts begin to part and to close to their points
 * @param {number[]} [o.ends] the shortest and the longest tuft, parts of the full length @param {number} [o.amp] depth of the grooves, metres
 * @param {number} [o.width] how much of its share a tuft covers (above 1 they overlap) @param {number} [o.curl] how far a point turns aside, metres
 * @param {number} [o.blunt] width of the points, part of the tuft's own @param {number} [o.layers] rows of tufts, one over the other, the upper ones shorter @param {number} [o.half] half the thickness of a tuft
 * @returns field
 */
export function mass(guides, { seed = 1, tufts = 7, combs = 4, depth = 0.08, face = [1, 0, 0], both = true, dive = 0.014, waves = 2, sway = 0.022, part = 0.55, ends = [0.8, 1.03], amp = 0.011, width = 1.35, curl = 0.03, loose = 0, blunt = 0.2, layers = 1, half = 0.0062, nv = 56, core = true } = {}) {
  const line = strands(guides), H = (i, j = 0) => hash(seed, i, 311 + j), ph = H(0) * 6.28, NU = combs * 7;
  const face0 = typeof face === 'function' ? face : () => face;
  // the waves are as long on the short hair as on the long
  const reach = Array.from({ length: 33 }, (_, i) => { let L = 0; for (let k = 0; k < 24; k++) L += V.dist(line(i / 32, k / 24), line(i / 32, (k + 1) / 24)); return L; }), most = Math.max(...reach);
  const share = (u) => { const x = Math.min(31.999, Math.max(0, u * 32)), i = Math.floor(x); return (reach[i] + (reach[i + 1] - reach[i]) * (x - i)) / most; };
  const frame = (u, t) => { // the hair at (u, t) with the swing on it, the way across and the way out
    const c = line(u, t), tan = V.norm(V.sub(line(u, Math.min(1, t + 0.02)), line(u, Math.max(0, t - 0.02)))), f = face0(u, t);
    const sd = V.norm(V.cross(f, tan)), out = V.norm(V.cross(tan, sd)), r = t * share(u), a = 6.2832 * waves * r + ph + 1.1 * u, g = smoothstep(0.06, 0.5, r);
    return { c: V.add(c, V.add(V.mul(sd, sway * g * Math.sin(a)), V.mul(out, 0.45 * sway * g * Math.cos(a * 0.85 + 0.7)))), sd, out };
  };
  const body = (u, t) => depth * Math.sqrt(Math.max(0.004, 1 - (2 * u - 1) ** 2)) * smoothstep(-0.02, 0.2, t) * (1 - 0.6 * smoothstep(0.6, 1, t));
  const pos = [], thick = [], idx = [];
  const grid = (nu, m, at) => {
    const o = thick.length;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= nu; i++) {
      const [p, h] = at(i / nu, j / m);
      pos.push(...p); thick.push(h);
      if (i < nu && j < m) { const a = o + j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
    }
  };
  for (const l of both ? [1, -1] : [1]) for (let r = 0; r < layers; r++) for (let k = 0; k < tufts; k++) {
    const id = 100 * r + 1000 * (l > 0 ? 1 : 2) + k, h = (j) => H(id, j);
    const u0 = (k + 0.5 + 0.3 * (h(1) - 0.5) + 0.5 * (r % 2) * (k < tufts - 1 ? 1 : 0)) / tufts, w0 = 0.5 * width / tufts * (0.8 + 0.45 * h(2));
    const end = (ends[0] + (ends[1] - ends[0]) * h(3)) * (1 - 0.18 * r), p0 = part * (0.85 + 0.3 * h(4)) * (1 - 0.18 * r), turn = (h(5) - 0.5) * 2, lay = 0.35 + 0.65 * h(6);
    grid(NU, nv, (a, b) => {
      const t = b * end, x = 2 * a - 1, near = smoothstep(p0, end, t), open = (blunt * (1 - 0.6 * smoothstep(0.85, 1, b)) + (1 - blunt) * Math.pow(1 - near, 0.8)) * (1 - 0.25 * smoothstep(0.12, 0, t));
      const drift = turn * (0.25 / tufts) * smoothstep(0.2, 0.9, t) * Math.sin(3 * t + h(7) * 6), u = Math.min(1, Math.max(0, u0 + drift + x * w0 * open));
      const q = frame(u, t), z = noise3(u0 * 31 + seed, t * 3.1 + id, 1.7) * 0.25 + 0.12 * Math.sin(6.28 * (1.3 * t + h(8)));
      // strands of unequal width: a ridge with sharp valleys
      const s = (a + 0.09 * Math.sin(6.28 * a * 1.5 + 6 * h(9))) * combs + z, n = Math.floor(s), e = s - n, big = 0.55 + 0.45 * hash(seed, id * 17 + n, 5), rg = Math.pow(0.5 - 0.5 * Math.cos(6.2832 * e), 0.8) * big;
      const show = smoothstep(0, 0.1, t) * (0.35 + 0.65 * open);
      const lift = body(Math.min(1, Math.max(0, u)), t) + r * 0.012 * Math.min(1, open * 1.5) + (lay * 0.012 + dive) * (1 - x * x) * smoothstep(0, 0.12, t) * (0.3 + 0.7 * open) - dive + amp * rg * show;
      const own = loose * smoothstep(0.15, 1, t), tip = curl * near * near * turn + own * Math.sin(5.5 * waves * t + 6.28 * h(10)), rise = own * (0.5 + 0.9 * (h(11) - 0.35) + 0.5 * Math.sin(4.6 * waves * t + 6.28 * h(12)));
      return [V.add(q.c, V.add(V.mul(q.out, l * (lift + rise)), V.mul(q.sd, tip))), half * (1 + 0.35 * near * (1 - b))];
    });
  }
  const f = shell(Float64Array.from(pos), idx, Float64Array.from(thick));
  if (!core) return f;
  // the hair inside, so that no light shows through between the tufts
  pos.length = thick.length = idx.length = 0;
  grid(12, 20, (a, b) => { const t = b * (ends[0] * 0.9), u = 0.04 + 0.92 * a, q = frame(u, t); return [q.c, Math.max(0.006, body(u, t) * 0.92 * (1 - 0.7 * smoothstep(0.75, 1, b)) - 0.004)]; });
  return union(0, f, shell(Float64Array.from(pos), idx, Float64Array.from(thick)));
}

/**
 * The hair of a head in the frame of the head (lib/head.js, metres of a head 0.24 m high): flat combed locks that spring from the scalp,
 * follow it and leave it with a turned point, the later ones over the earlier ones like tiles.
 * @param {object} [o]
 * @param {number} [o.n] locks @param {number} [o.len] their length, metres @param {number} [o.width] half their width @param {number} [o.combs] strands of a lock
 * @param {number[]} [o.wind] the way they are blown, on top of falling from the crown @param {number[]} [o.crown] the direction of the crown
 * @param {number} [o.wave] @param {number} [o.waves] how strongly and how often a lock swings from side to side on its way
 * @param {number} [o.line] height of the hairline over the brow @param {number} [o.lift] how far the free part stands off @param {number} [o.turn] curl of the points
 * @param {number} [o.nape] how low the hair goes behind (-0.5: to the collar) @param {number} [o.up] the locks over the brow rise first
 */
export function locks({ seed = 1, n = 130, len = 0.075, width = 0.0095, combs = 3, wind = [0, 0, 0], crown = [0, 0.86, -0.5], wave = 0.45, waves = 1.4, line = 0.05, lift = 0.012, turn = 0.9, nape = -0.5, up = 0.5, thick = 1, amp = 0.0034, half = 0.0022 } = {}) {
  const c = [0, 0.036, -0.014], R0 = [0.0775 + 0.004 * thick, 0.0905 + 0.005 * thick, 0.098 + 0.005 * thick], pos = [], half_ = [], idx = [], K = V.norm(crown), steps = 16, NU = combs * 5;
  const out = (p) => V.norm([(p[0] - c[0]) / R0[0] ** 2, (p[1] - c[1]) / R0[1] ** 2, (p[2] - c[2]) / R0[2] ** 2]);
  const seeds = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 1.62, a = i * 2.39996 + seed, q = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.cos(a) * q, y, Math.sin(a) * q];
    if (d[2] > 0.25 && d[1] < 0.3 + line - 0.32 * Math.abs(d[0])) continue;                                     // the brow and the face
    if (d[1] < nape || (Math.abs(d[0]) > 0.62 && d[1] < -0.02 && d[2] > -0.3)) continue;                            // under the collar, the ears
    seeds.push([V.dot(d, K), d, i]);
  }
  seeds.sort((a, b) => a[0] - b[0]);                                                                              // the ones at the crown lie on top
  seeds.forEach(([near, d, i], rank) => {
    const H = (k) => hash(seed, i, 500 + k), L = len * (0.7 + 0.6 * H(1)), front = Math.max(0, d[2]), ph = 6.28 * H(2), over = 0.0035 * rank / seeds.length;
    let p = [0, 1, 2].map((k) => c[k] + d[k] * R0[k]);
    const away = V.sub(d, V.mul(K, near));
    let dir = V.norm(V.add(V.add(V.mul(V.norm(away), 0.75), [0, -0.35 + up * 1.5 * front * (d[1] < 0.75 ? 1 : 0.3), 0]), V.add(wind, [(H(3) - 0.5) * 0.7, (H(4) - 0.5) * 0.4, (H(5) - 0.5) * 0.7])));
    const line2 = [p], hand = H(6) > 0.5 ? 1 : -1, bend = turn * (0.6 + 0.8 * H(7)) * hand;
    for (let k = 1; k <= steps; k++) {
      const u = k / steps, e = out(p);
      let t = V.norm(V.mad(dir, e, -0.94 * V.dot(dir, e)));
      const sd = V.cross(e, t), ang = wave * Math.cos(ph + u * 6.283 * waves) + bend * u * u * u * 2;
      t = V.add(V.mul(t, Math.cos(ang)), V.mul(sd, Math.sin(ang)));
      p = V.mad(p, V.norm(t), L / steps);
      const g = [0, 1, 2].map((j) => (p[j] - c[j]) / R0[j]), l = V.len(g), want = 1 + (over + lift * (0.15 + 0.85 * H(8)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.8 * u)) - 0.004 * Math.exp(-u * 9)) / 0.092;
      if (l < want || g[1] > -0.35) p = [0, 1, 2].map((j) => c[j] + g[j] / l * want * R0[j]);
      dir = p[2] > 0.03 && p[1] < 0.062 ? V.norm(V.lerp(dir, [p[0] > 0 ? 1 : -1, -0.1, -0.7], 0.6)) : V.norm(V.lerp(dir, V.norm(V.add([d[0] * 0.25, -0.8, -0.15], wind)), 0.12));   // off the face, else down
      line2.push(p);
    }
    const w0 = width * (0.75 + 0.6 * H(9)), o = half_.length;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps, tt = V.norm(V.sub(line2[Math.min(steps, k + 1)], line2[Math.max(0, k - 1)])), e = out(line2[k]), sd = V.cross(e, tt), w = w0 * (0.55 + 0.45 * smoothstep(0, 0.25, u)) * (0.1 + 0.9 * Math.pow(1 - smoothstep(0.35, 1.02, u), 0.8));
      for (let q = 0; q <= NU; q++) {
        const a = q / NU, x = 2 * a - 1, r = 0.5 - 0.5 * Math.cos(6.2832 * a * combs);
        const h = (1 - x * x) * w * 0.55 + amp * (Math.pow(r, 0.7) - 0.5) * Math.min(1, w / w0 + 0.1);
        pos.push(...V.add(line2[k], V.add(V.mul(sd, x * w), V.mul(e, h)))); half_.push(half);
        if (k < steps && q < NU) { const b = o + k * (NU + 1) + q; idx.push(b, b + 1, b + NU + 1, b + 1, b + NU + 2, b + NU + 1); }
      }
    }
  });
  const cap = carve(ellipsoid(c, R0.map((r) => r + 0.002)), [[ellipsoid([0, -0.032, 0.085], [0.078, 0.094, 0.075]), 0.01], [ellipsoid([0, -0.1, -0.01], [0.09, 0.055, 0.075]), 0.02]]);
  return union(0.0015, cap, shell(Float64Array.from(pos), idx, Float64Array.from(half_)));
}
