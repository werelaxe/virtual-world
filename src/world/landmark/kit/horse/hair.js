/**
 * Mane, forelock and tail of the sculpted horse, carved in locks.
 *
 * The mane and the forelock are laid on the neck and the forehead at rest and turned with the skin, so they
 * follow an arched or turned neck exactly. The tail is drawn in the pose: it leaves the dock the way the croup
 * points and then hangs by the plumb line, streams behind, or sweeps down to the ground (the third support of a
 * rearing bronze).
 */
import { Skin, tubeRings, poleRow, TAU, DEG, add, sub, mul, madd, dot, cross, len, norm, clamp, smooth, mix, prng } from './mesh.js';
import { PART, trunkAt, trunkUA } from './anatomy.js';
import { headPoint, headStation } from './head.js';
import { trunkPoint } from './body.js';
import { skinPoint, trunkDir } from './rig.js';

/** Locks per detail step: `[mane locks, rings per lock, points round, forelock locks, tail rings, tail points]`. */
const RES = [
  [0, 0, 0, 0, 3, 3],
  [0, 0, 0, 0, 5, 5],
  [9, 3, 4, 1, 7, 6],
  [15, 5, 5, 3, 12, 10],
];

/**
 * A lock: a flattened tube along `path` (points at rest), `across[k]` the direction of its width and `out[k]` the
 * direction of its thickness at every point, `w` and `th` the half width and the half thickness at the root.
 */
function lock(skin, part, path, across, out, w, th, m, a1 = 1) {
  const K = path.length - 1;
  const rows = [], cav = [];
  for (let k = 0; k < K; k++) {
    const t = k / K;
    const ww = w * (1 - 0.72 * t * t), tt = th * (1 - 0.55 * t);
    const row = [], crow = [];
    for (let j = 0; j < m; j++) {
      const a = (j / m) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      // flat underneath (it lies on the neck), ridged on top
      const o = sa > 0 ? sa : sa * 0.35;
      row.push([path[k][0] + across[k][0] * ww * ca + out[k][0] * tt * o, path[k][1] + across[k][1] * ww * ca + out[k][1] * tt * o, path[k][2] + across[k][2] * ww * ca + out[k][2] * tt * o]);
      crow.push(0.25 + 0.45 * Math.abs(ca) * (sa < 0.5 ? 1 : 0.4));
    }
    rows.push(row);
    cav.push(crow);
  }
  rows.push(poleRow(path[K], m));
  cav.push(new Array(m).fill(0.2));
  const mid = path.map((p, k) => [p[0] - out[Math.min(k, K - 1)][0] * th * 0.2, p[1] - out[Math.min(k, K - 1)][1] * th * 0.2, p[2] - out[Math.min(k, K - 1)][2] * th * 0.2]);
  const inside = (c) => {
    let b = mid[0], bd = Infinity;
    for (const p of mid) {
      const d = (p[0] - c[0]) * (p[0] - c[0]) + (p[1] - c[1]) * (p[1] - c[1]) + (p[2] - c[2]) * (p[2] - c[2]);
      if (d < bd) {
        bd = d;
        b = p;
      }
    }
    return b;
  };
  const g = skin.grid(rows, { part, cav, a1, a2: 0, inside });
  // close the root
  skin.cap(g.ids[0], sub(path[0], path[1]), part, 0.4);
}

/**
 * The mane. `o.style`: `'fall'` (lying on one side of the neck in overlapping locks), `'fly'` (lifted and
 * streaming back), `'short'` (a hogged, upright crest, as on antique horses); `o.side`: 1 = on the horse's left,
 * -1 = on its right (the default), 0 = parted to both sides; `o.len` (h).
 */
export function mane(skin, R, r, o = {}) {
  const [n0, K0, m] = RES[r];
  const style = o.style || 'fall';
  const u0 = 10.9, u1 = 18.0;
  if (!n0) {
    if (r === 1) crest(skin, R, u0, u1);
    return;
  }
  const rnd = prng((o.seed || 7) * 131 + 17);
  const sideOpt = o.side === undefined ? -1 : o.side;
  const nk = R.neck;
  const axis = [0, nk.ax[1], nk.ax[0]], dors = [0, nk.dorsal[1], nk.dorsal[0]];
  if (style === 'fall') {
    const n = Math.max(4, Math.round(n0 * (r >= 2 ? 1.7 : 1.2) * (o.q || 1)));
    const K = K0 + 1;
    const length = o.len || 0.22;
    const w0 = ((u1 - u0) / n) * 0.068 * (r >= 2 ? 1.05 : 0.95); // half the width of a lock at its root: neighbours overlap
    for (let i = 0; i < n; i++) {
      const side = sideOpt || (i % 2 ? 1 : -1);
      const u = mix(u0, u1, (i + 0.5) / n) + (rnd() - 0.5) * 0.2;
      const s = trunkAt(R, u);
      // shorter towards the withers and behind the ears, longest in the middle of the neck
      const ln = length * (0.74 + 0.5 * rnd()) * (0.62 + 0.38 * Math.sin((Math.PI * (i + 0.6)) / n));
      const sweep = 0.1 + 0.3 * rnd(), ph = rnd() * 6, wv = 0.008 + 0.012 * rnd();
      const base = i % 2 ? 0.006 : 0.002;
      const rows = [], cav = [];
      for (let k = 0; k < K; k++) {
        const t = k / K;
        // it hangs by its weight, swept back a little, waving
        const zc = s[0] - sweep * ln * t * t * 0.8 + wv * Math.sin(t * 5 + ph) * t;
        const yc = s[1] - ln * t;
        const w = w0 * (1 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.4))) * (1 - 0.55 * t * t);
        const th = 0.005 + 0.012 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.9));
        const row = [];
        for (const c of [-1, 0, 1]) {
          const ua = trunkUA(R, zc + nk.ax[0] * w * c, yc + nk.ax[1] * w * c, 9.5, 18);
          row.push(trunkPoint(R, ua.u, side * Math.max(ua.a, k === 0 ? 0 : 0.12), c === 0 ? base + th : base));
        }
        rows.push(row);
        cav.push([0.6, 0.05, 0.6]);
      }
      const tip = trunkUA(R, s[0] - sweep * ln * 0.8 + wv * Math.sin(5 + ph), s[1] - ln, 9.5, 18);
      rows.push(poleRow(trunkPoint(R, tip.u, side * Math.max(tip.a, 0.12), base + 0.004), 3));
      cav.push([0.4, 0.4, 0.4]);
      skin.grid(rows, { part: PART.trunk, closed: false, cav, inside: (c) => [0, c[1], c[2]] });
    }
    return;
  }
  const n = Math.max(3, Math.round(n0 * (o.q || 1)));
  const K = style === 'short' ? Math.max(2, K0 - 2) : K0;
  const length = o.len || (style === 'short' ? 0.05 : 0.3);
  const spacing = ((u1 - u0) / n) * 0.068; // about the distance between the roots (h)
  for (let i = 0; i < n; i++) {
    const side = sideOpt || (i % 2 ? 1 : -1);
    const u = mix(u0, u1, (i + 0.5) / n) + (rnd() - 0.5) * 0.25;
    const ln = length * (0.8 + 0.4 * rnd()) * (0.75 + 0.25 * Math.sin((Math.PI * (i + 0.5)) / n));
    const slant = 0.55 + 0.5 * rnd();
    const wave = (rnd() - 0.5) * 0.5;
    const path = [], across = [], out = [];
    const root = trunkPoint(R, u, side * -0.05, -0.004);
    for (let k = 0; k <= K; k++) {
      const t = k / K;
      let p, nrm;
      if (style === 'short') {
        // upright, leaning a little forward
        const d = norm([side * 0.1, dors[1] + axis[1] * 0.25, dors[2] + axis[2] * 0.25]);
        p = madd(root, d, ln * t);
        nrm = [side, 0, 0];
      } else {
        // lifted off the crest and streaming back along the neck, waving
        const up = Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) * (0.7 + 0.6 * slant - 0.3);
        const x = side * (0.02 + 0.05 * t) + wave * 0.07 * Math.sin(t * 6 + i) * t;
        p = [root[0] + x, root[1] + (dors[1] * 0.42 * up - axis[1] * t * (0.7 + 0.3 * slant)) * ln, root[2] + (dors[2] * 0.42 * up - axis[2] * t * (0.7 + 0.3 * slant)) * ln];
        p[1] += 0.035 * Math.sin(t * 6 + i * 1.7) * t;
        nrm = norm([side, 0.25, 0]);
      }
      path.push(p);
      out.push(nrm);
      across.push(axis);
    }
    if (style !== 'short') {
      // a streaming lock is a blade on edge: its width across its own run, in the plane of the neck
      for (let k = 0; k <= K; k++) {
        const tg = norm(sub(path[Math.min(K, k + 1)], path[Math.max(0, k - 1)]));
        let ac = cross(tg, out[k]);
        if (len(ac) < 1e-6) ac = axis;
        across[k] = norm(ac);
        out[k] = norm(cross(across[k], tg));
      }
    }
    lock(skin, PART.trunk, path, across, out, spacing * (style === 'short' ? 0.6 : 1.7), style === 'short' ? 0.011 : 0.013, m);
  }
}

/** The mane of the low level: one thin ridge along the crest. */
function crest(skin, R, u0, u1) {
  const n = 6;
  const rows = [];
  const nk = R.neck;
  for (let i = 0; i <= n; i++) {
    const u = mix(u0, u1, i / n);
    const top = trunkPoint(R, u, 0, 0);
    const k = Math.sin((Math.PI * i) / n);
    const up = [0, top[1] + nk.dorsal[1] * 0.03 * k, top[2] + nk.dorsal[0] * 0.03 * k];
    rows.push([[0.014, top[1] - 0.025, top[2]], up, [-0.014, top[1] - 0.025, top[2]]]);
  }
  skin.grid(rows, { part: PART.trunk, closed: false, cav: 0.3, inside: (c) => [0, c[1] - 0.05, c[2]] });
}

/** The forelock: locks from the poll down the forehead between the ears. */
export function forelock(skin, R, r, o = {}) {
  const n = Math.round(RES[r][3]);
  if (!n) return;
  const K = RES[r][1] + 1;
  const rnd = prng((o.seed || 7) * 71 + 3);
  const fly = o.style === 'fly';
  for (let i = 0; i < n; i++) {
    // broad tongues of hair from between the ears down the forehead, overlapping: the middle one longest and on top
    const c = n === 1 ? 0 : i / (n - 1) - 0.5;
    const mid = 1 - Math.abs(c) * 2;
    const a0 = c * 0.34;
    const ln = (0.25 + 0.05 * rnd()) * (0.8 + 0.3 * mid) * (n === 1 ? 1.1 : 1);
    const ph = rnd() * 6;
    const base = 0.003 + 0.006 * mid;
    const w0 = n === 1 ? 0.2 : 0.14;
    const rows = [], cav = [];
    for (let k = 0; k <= K; k++) {
      const t = k / K;
      const l = -0.045 + ln * t;
      const u = headStation(l);
      // the lock fans out a little as it comes down, waves, and ends in a rounded tongue
      const ac = a0 * (1 + 0.7 * t) + 0.05 * Math.sin(t * 4 + ph) * t;
      const w = w0 * (0.75 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.2))) * Math.sqrt(Math.max(0, 1 - t * t * t * t));
      const lift = fly ? 0.12 * t : 0;
      const th = 0.01 + 0.016 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85));
      if (k === K) rows.push(poleRow(headPoint(R, u, ac, base + 0.004 + lift).p, 5));
      else {
        rows.push([
          headPoint(R, u, ac - w, base - 0.004 + lift).p,
          headPoint(R, u, ac - w * 0.5, base + th * 0.8 + lift).p,
          headPoint(R, u, ac, base + th * 0.55 + lift).p,
          headPoint(R, u, ac + w * 0.5, base + th * 0.8 + lift).p,
          headPoint(R, u, ac + w, base - 0.004 + lift).p,
        ]);
      }
      cav.push([0.5, 0.05, 0.45, 0.05, 0.5]);
    }
    skin.grid(rows, { part: PART.head, closed: false, cav, a1: 1, a2: 0, inside: (c0) => [0, c0[1] - 0.04, c0[2] - 0.04] });
  }
}

/**
 * The tail, drawn in the pose into `skin` (a skin of posed points). `o.style`: `'hang'`, `'stream'`, `'ground'`
 * (sweeps to the ground at `o.to` = `[x, y, z]` in h, by default behind the hind hooves), `'dock'` (cropped short);
 * `o.lift` (degrees the dock is carried above the line of the croup), `o.swing` (degrees to the horse's left),
 * `o.len` (h).
 */
export function tail(skin, S, R, r, o = {}) {
  const style = o.style || 'hang';
  const [, , , , rings, m0] = RES[r];
  const m = Math.max(3, Math.round(m0 * (r >= 2 ? o.q || 1 : 1)));
  const root = skinPoint(S, [0, R.sy(0.895), -0.425], PART.trunk);
  const back = norm(trunkDir(S, [0, -0.25, -1])), up = norm(trunkDir(S, [0, 1, -0.25]));
  const lift = (o.lift === undefined ? R.B.tailSet + (style === 'stream' ? 28 : style === 'ground' ? 4 : 0) : o.lift) * DEG;
  const swing = (o.swing || 0) * DEG;
  let d = norm([Math.sin(swing) * 0.9, back[1] * Math.cos(lift) + up[1] * Math.sin(lift), back[2] * Math.cos(lift) + up[2] * Math.sin(lift)]);
  // a hanging tail reaches the fetlocks of a standing horse and never trails on the ground under a reared one
  const length = o.len || (style === 'dock' ? 0.2 : style === 'stream' ? 0.68 : Math.min(0.66, Math.max(0.25, (root[1] - 0.12) / 0.93)));
  const N = 14;
  const pts = [root];
  let p = root;
  if (style === 'ground') {
    // from the dock out and down to the ground: a curve that leaves along the croup and lands almost upright
    let hindZ = 0;
    for (const k of ['HL', 'HR']) hindZ = Math.min(hindZ, skinPoint(S, S.rest[k].sole, S.rest[k].part)[2]);
    const to = o.to || [0.02, 0, hindZ - 0.34];
    const e = [to[0], to[1] + 0.035, to[2]];
    const L = len(sub(e, root));
    const t0 = mul(d, L * 1.25), t1 = mul(norm([0, -1, -0.45]), L * 0.9);
    for (let k = 1; k <= N; k++) {
      const t = k / N, t2 = t * t, t3 = t2 * t;
      const h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = -2 * t3 + 3 * t2, h4 = t3 - t2;
      pts.push([root[0] * h1 + t0[0] * h2 + e[0] * h3 + t1[0] * h4, root[1] * h1 + t0[1] * h2 + e[1] * h3 + t1[1] * h4, root[2] * h1 + t0[2] * h2 + e[2] * h3 + t1[2] * h4]);
    }
    // the end lies on the ground, turned back
    pts.push([e[0], to[1] + 0.02, e[2] - 0.07]);
  } else {
    const step = length / N;
    const G = [0, -1, 0];
    for (let k = 1; k <= N; k++) {
      const t = k / N;
      let gk;
      if (style === 'stream') gk = 0.05 + 0.1 * t;
      else if (style === 'dock') gk = 0.18;
      else gk = t < 0.15 ? 0.3 : 0.9;
      // the dock is stiff, the hair falls; a streaming tail waves
      d = norm([d[0] * (style === 'stream' ? 0.96 : 0.8), d[1] + G[1] * gk + (style === 'stream' ? 0.2 * Math.sin(t * 8.5 + 0.6) : 0), d[2] + (style === 'stream' ? -0.08 : t < 0.2 ? back[2] * 0.06 : 0)]);
      p = madd(p, d, step);
      pts.push(p);
    }
  }
  // thickness along the tail
  const n = pts.length - 1;
  const rad = (t) => {
    if (style === 'dock') return mix(0.036, 0.052, smooth(0, 0.5, t)) * (1 - 0.35 * smooth(0.75, 1, t));
    if (style === 'ground') return mix(0.036, 0.07, smooth(0.05, 0.4, t)) * (1 - 0.15 * smooth(0.8, 1, t));
    if (style === 'stream') return mix(0.032, 0.05, smooth(0.06, 0.35, t)) * (1 - 0.9 * smooth(0.45, 1, t) * smooth(0.45, 1, t));
    return mix(0.034, 0.066, smooth(0.08, 0.45, t)) * (1 - 0.62 * smooth(0.7, 1, t) * smooth(0.7, 1, t));
  };
  const at = [];
  // carved strands: the ring is rippled, the ripples turning slowly round the tail
  const lobes = r >= 2 ? { n: r >= 3 ? 5 : 4, a: 0.32 } : null;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const u = t * n * (style === 'dock' ? 1 : 0.985);
    const rr = rad(t);
    at.push([u, rr * 1.08, rr * 0.86, 0, null, lobes ? { n: lobes.n, a: lobes.a * smooth(0.02, 0.25, t), ph: t * 2.6 } : null]);
  }
  const rows = tubeRings(pts, at, { seg: m, ref: [1, 0, 0] });
  const cav = rows.map((row, i) => row.map((_, j) => (lobes ? 0.15 + 0.6 * (0.5 - 0.5 * Math.cos(lobes.n * (j / m) * TAU + (i / (rings - 1)) * 2.6)) * smooth(0.02, 0.25, i / (rings - 1)) : 0.2)));
  // closed at the dock (inside the croup) and at the tip
  const first = poleRow(madd(pts[0], norm(sub(pts[0], pts[1])), 0.03), m);
  const end = pts[n];
  const lastRow = poleRow(style === 'dock' ? madd(end, norm(sub(end, pts[n - 1])), 0.03) : end, m);
  const all = [first, ...rows, lastRow];
  const cv = [new Array(m).fill(0.3), ...cav, new Array(m).fill(0.3)];
  const inside = (c) => {
    let b = pts[0], bd = Infinity;
    for (const q of pts) {
      const dd = (q[0] - c[0]) * (q[0] - c[0]) + (q[1] - c[1]) * (q[1] - c[1]) + (q[2] - c[2]) * (q[2] - c[2]);
      if (dd < bd) {
        bd = dd;
        b = q;
      }
    }
    return b;
  };
  skin.grid(all, { part: PART.rigid, cav: cv, inside });
  return { root, end, path: pts };
}
