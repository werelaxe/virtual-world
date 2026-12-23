/**
 * The architecture and the ornament of the pedestals: tiers on a plan of ovals and straight sides with projecting
 * piers (`ovalPlan`, `tier`), curved relief panels with crowds of figures (`reliefOn`), scrolls (`ribbon`), acanthus
 * leaves, festoons, trophies of arms, crowned shields.
 */
import { grid, add, sub, mul, madd, cross, norm, mix, prng } from '../../kit/figure/mesh.js';
import { lockMesh, strap, finishOf, tassel } from './trimmings.js';

const TAU = Math.PI * 2;

/**
 * The plan of a tier: an oval of the half axes `a` (x) and `b` (z), with a pier `w` wide on every diagonal whose flat face
 * stands `d` metres from the centre in the direction `deg` (from +z towards +x; mirrored to the four corners). A list of
 * points `[x, z]`, from the front towards +x. Without `w` a plain oval, squarer with `e` over 2 (a superellipse).
 */
export function ovalPlan(g, a, b, w = 0, d = 0, deg = 45, e = 2) {
  const k = 2 / e, pw = (v) => Math.sign(v) * Math.pow(Math.abs(v), k);
  const E = (t) => (e === 2 ? [a * Math.sin(t), b * Math.cos(t)] : [a * pw(Math.sin(t)), b * pw(Math.cos(t))]);
  const n = g.near ? 10 : g.mid ? (w ? 3 : 4) : 2, out = [];
  if (!w) {
    for (let i = 0; i < n * 8; i++) out.push(E((i / (n * 8)) * TAU));
    return out;
  }
  const u = (deg * Math.PI) / 180, D = [Math.sin(u), Math.cos(u)], X = [Math.cos(u), -Math.sin(u)];
  const cut = (v) => {
    let lo = 0, hi = Math.PI / 2;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2, p = E(m);
      if (p[0] * X[0] + p[1] * X[1] < v) lo = m;
      else hi = m;
    }
    return lo;
  };
  const t1 = cut(-w / 2), t2 = cut(w / 2), q = [];
  for (let i = 0; i <= n; i++) q.push(E((i / n) * t1));
  for (const v of [-w / 2, w / 2]) q.push([D[0] * d + X[0] * v, D[1] * d + X[1] * v]);
  for (let i = 0; i <= n; i++) q.push(E(mix(t2, Math.PI / 2, i / n)));
  const m = q.length;
  for (let i = 0; i < m; i++) out.push(q[i]);
  for (let i = m - 2; i >= 0; i--) out.push([q[i][0], -q[i][1]]);
  for (let i = 1; i < m; i++) out.push([-q[i][0], -q[i][1]]);
  for (let i = m - 2; i > 0; i--) out.push([-q[i][0], q[i][1]]);
  return out;
}

/** A rectangular plan with chamfered corners (`c`). */
export function boxPlan(w, l, c = 0) {
  const a = w / 2, b = l / 2;
  if (!c) return [[-a, b], [a, b], [a, -b], [-a, -b]];
  return [[-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c]];
}

/**
 * Sweep the profile `[[off, y], ...]` (metres out of the plan, height; from the foot up) round the plan: mouldings run
 * parallel to every side and mitre at the corners. `o.cap` closes the top; `o.crease` degrees (28).
 */
export function tier(g, plan, profile, o = {}) {
  // from the mid level on a moulding keeps the steps one can still see, far away only the big ones
  if (g.mid) profile = plain(profile, 0.05);
  if (g.far) profile = profile.filter((p, i) => i === 0 || i === profile.length - 1 || Math.abs(p[0] - profile[i - 1][0]) > 0.24 || Math.abs((profile[i + 1] || p)[1] - p[1]) > 0.9);
  const n = plan.length, cr = Math.cos(((o.crease || 28) * Math.PI) / 180);
  const en = plan.map((p, i) => {
    const q = plan[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l]; // out of the plan, whose points run from +z towards +x
  });
  const sgn = en[0][1] >= 0 ? 1 : -1;
  for (const e of en) {
    e[0] *= sgn;
    e[1] *= sgn;
  }
  const mt = plan.map((_, i) => {
    const a = en[(i + n - 1) % n], b = en[i], c = a[0] * b[0] + a[1] * b[1], k = 1 / Math.max(0.35, 1 + c);
    return { m: [(a[0] + b[0]) * k, (a[1] + b[1]) * k], s: c > cr, a, b };
  });
  const at = (i, off) => [plan[i][0] + mt[i].m[0] * off, plan[i][1] + mt[i].m[1] * off];
  for (let j = 0; j + 1 < profile.length; j++) {
    const [o0, y0] = profile[j], [o1, y1] = profile[j + 1];
    const dy = y1 - y0, dq = o1 - o0, l = Math.hypot(dy, dq);
    if (l < 1e-6) continue;
    const nh = dy / l, nv = -dq / l;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const N0 = mt[i].s ? norm([mt[i].m[0], 0, mt[i].m[1]]) : [en[i][0], 0, en[i][1]], N1 = mt[k].s ? norm([mt[k].m[0], 0, mt[k].m[1]]) : [en[i][0], 0, en[i][1]];
      const p = at(i, o0), q = at(k, o0), r = at(k, o1), s = at(i, o1);
      const V = (e, y, N) => g.vert(e[0], y, e[1], N[0] * nh, nv, N[2] * nh);
      const a = V(p, y0, N0), b = V(q, y0, N1), c = V(r, y1, N1), d = V(s, y1, N0);
      g.tri(a, b, c);
      g.tri(a, c, d);
    }
  }
  if (o.cap) {
    const [off, y] = profile[profile.length - 1], c = g.vert(0, y, 0, 0, 1, 0), v0 = g.nv;
    for (let i = 0; i <= n; i++) {
      const p = at(i % n, off);
      g.vert(p[0], y, p[1], 0, 1, 0);
    }
    for (let i = 0; i < n; i++) g.tri(c, v0 + i, v0 + i + 1);
  }
}

/** The points of a profile without which it would be more than `eps` off (Douglas and Peucker). */
function plain(q, eps) {
  if (q.length < 3) return q;
  const [a, b] = [q[0], q[q.length - 1]], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]);
  let far = 0, at = 0;
  for (let i = 1; i < q.length - 1; i++) {
    const e = [q[i][0] - a[0], q[i][1] - a[1]], off = l > 1e-6 ? Math.abs(e[0] * d[1] - e[1] * d[0]) / l : Math.hypot(e[0], e[1]);
    if (off > far) { far = off; at = i; }
  }
  return far <= eps ? [a, b] : [...plain(q.slice(0, at + 1), eps).slice(0, -1), ...plain(q.slice(at), eps)];
}

/** Walk round a plan (offset by `off`) and call `fn(x, z, deg)` every `step` metres on its sides (dentils, flutes). */
export function along(plan, off, step, fn) {
  const n = plan.length;
  let rest = step / 2;
  for (let i = 0; i < n; i++) {
    const p = plan[i], q = plan[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz);
    if (l < 1e-6) continue;
    const nx = -dz / l, nz = dx / l;
    while (rest < l) {
      fn(p[0] + (dx * rest) / l + nx * off, p[1] + (dz * rest) / l + nz * off, (Math.atan2(nx, nz) * 180) / Math.PI);
      rest += step;
    }
    rest -= l;
  }
}

/**
 * The same face by face: the plan is taken `off` metres out with its corners mitred, cut where it turns sharply (over 20°), and
 * every face gets a whole number of pieces, centred. `count(len)` pieces on a face `len` metres long (0 leaves it bare);
 * `fn(x, z, deg, pitch, len)`.
 */
export function alongFaces(plan, off, count, fn) {
  const n = plan.length, nm = plan.map((p, i) => {
    const q = plan[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
  });
  const at = plan.map((p, i) => {
    const a = nm[(i + n - 1) % n], b = nm[i], k = off / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
  const corner = plan.map((_, i) => nm[(i + n - 1) % n][0] * nm[i][0] + nm[(i + n - 1) % n][1] * nm[i][1] < 0.94);
  const first = Math.max(0, corner.indexOf(true));
  for (let i = 0; i < n;) {
    const run = [at[(first + i) % n]];
    do run.push(at[(first + ++i) % n]); while (i < n && !corner[(first + i) % n]);
    const L = [0];
    for (let q = 1; q < run.length; q++) L.push(L[q - 1] + Math.hypot(run[q][0] - run[q - 1][0], run[q][1] - run[q - 1][1]));
    const len = L[L.length - 1], m = count(len);
    for (let e = 0, q = 1; e < m; e++) {
      const d = ((e + 0.5) / m) * len;
      while (q < run.length - 1 && L[q] < d) q++;
      const p = run[q - 1], r = run[q], t = (d - L[q - 1]) / (L[q] - L[q - 1] || 1), dx = r[0] - p[0], dz = r[1] - p[1];
      fn(p[0] + dx * t, p[1] + dz * t, (Math.atan2(-dz, dx) * 180) / Math.PI, len / m, len);
    }
  }
}

/**
 * A strip bent along `path` (metres): the scroll of a volute, the ribbon of a cartouche. `w` its width (a number or a
 * function of 0..1), `th` its thickness, `side` the direction of its width, `flutes` grooves along it.
 */
export function ribbon(g, F, path, w, th, side, o = {}) {
  const n = path.length - 1, m = g.near ? (o.flutes || 3) * 4 : 2, rows = [], cav = [];
  const W = typeof w === 'function' ? w : () => w;
  for (let i = 0; i <= n; i++) {
    const t = norm(sub(path[Math.min(n, i + 1)], path[Math.max(0, i - 1)])), N = norm(cross(side, t)), r = [], c = [];
    const ww = W(i / n);
    for (let j = 0; j <= m; j++) {
      const e = j / m, fl = g.near ? Math.abs(Math.sin(e * Math.PI * (o.flutes || 3))) : 0.6;
      const rim = Math.min(1, Math.min(e, 1 - e) * 14);
      r.push(madd(madd(path[i], side, (e - 0.5) * ww), N, th * (0.5 + 0.35 * fl) * (0.6 + 0.4 * rim)));
      c.push((1 - fl) * 0.8);
    }
    for (let j = m; j >= 0; j--) {
      r.push(madd(madd(path[i], side, (j / m - 0.5) * ww), N, -th * 0.5));
      c.push(0.4);
    }
    rows.push(r);
    cav.push(c);
  }
  const flat = (r) => {
    const c = mul(r.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / r.length);
    return r.map(() => c);
  };
  grid(g, F, [flat(rows[0]), ...rows, flat(rows[n])], { closed: true, flip: !!o.flip, cav: [cav[0], ...cav, cav[n]] });
}

/** An acanthus leaf from `p`: `d` where it grows, `out` what it curls over to, `l` long, `w` half width: five lobes and a rib. */
export function acanthus(g, F, p, d, out, l, w, o = {}) {
  const S = norm(cross(d, out)), curl = o.curl === undefined ? 0.55 : o.curl;
  const lobe = (ang, ll, ww, s0) => {
    const a = norm(add(mul(d, Math.cos(ang)), mul(S, Math.sin(ang)))), c0 = madd(p, d, l * s0), pts = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      pts.push(madd(madd(c0, a, ll * (t - 0.12 * curl * t * t)), out, ll * curl * (0.9 * t * t - 0.05)));
    }
    lockMesh(g, F, pts, ww, w * 0.16, { up: norm(sub(out, mul(d, 0.2))), ridges: 3, rows: g.near ? 5 : 3, seg: g.near ? 7 : 4, root: 0.5, full: o.blunt ? 0.62 : 0.55, tip: o.blunt ? 0.42 : 0.15 });
  };
  lobe(0, l, w * 0.5, 0);
  for (const s of [-1, 1]) {
    lobe(s * (o.blunt ? 0.3 : 0.42), l * 0.74, w * 0.38, 0.04);
    if (g.near && !o.few) lobe(s * (o.blunt ? 0.62 : 0.85), l * 0.5, w * 0.32, 0.08);
  }
}

/** A festoon of flowers and leaves hanging between `a` and `b`, `sag` deep, `r` thick, ribbons at its ends. */
export function festoon(g, F, a, b, sag, r, out, o = {}) {
  const rnd = prng((o.seed || 5) * 31 + 1);
  const at = (t) => {
    const p = [0, 1, 2].map((k) => mix(a[k], b[k], t));
    p[1] -= sag * 4 * t * (1 - t);
    return p;
  };
  if (!g.near) return void g.garland(a, b, sag, r);
  const n = o.n || 44, X = norm(sub(b, a));
  for (let i = 0; i < n; i++) {
    const t = (i + rnd()) / n, th = r * (0.55 + 0.6 * Math.sin(Math.PI * t)), c = at(t), e = (rnd() - 0.5) * 2;
    const up = norm(add(add(mul([0, 1, 0], e), mul(out, 0.75)), mul(X, rnd() - 0.5)));
    const q = madd(madd(c, [0, 1, 0], e * th * 0.6), out, th * (0.35 + 0.35 * (1 - e * e)));
    if (i % 3 === 0) {
      // a rose
      const v0 = g.nv, A = norm(cross(up, [0.3, 0.2, 1])), B = cross(up, A), R = th * (0.42 + 0.2 * rnd()), m = 7;
      F.vert(madd(q, up, R * 0.5), up, 0.5);
      for (const [k, y, cv] of [[0.35, 0.72, 0], [0.55, 0.4, 0.7], [0.95, 0.45, 0], [1.1, -0.2, 0.6]]) for (let j = 0; j < m; j++) {
        const an = (j / m) * TAU + k * 2, d = add(mul(A, Math.cos(an)), mul(B, Math.sin(an)));
        F.vert(madd(madd(q, d, R * k), up, R * y), norm(add(up, mul(d, k))), cv);
      }
      for (let j = 0; j < m; j++) {
        const j1 = (j + 1) % m;
        g.tri(v0, v0 + 1 + j, v0 + 1 + j1);
        for (let k = 0; k < 3; k++) {
          const s = v0 + 1 + k * m;
          g.tri(s + j, s + m + j, s + m + j1);
          g.tri(s + j, s + m + j1, s + j1);
        }
      }
    } else {
      const d = norm(add(mul(X, (rnd() - 0.5) * 2), add(mul([0, 1, 0], e), mul(out, 0.3)))), l = th * (0.9 + 0.6 * rnd());
      lockMesh(g, F, [madd(q, d, -l * 0.4), madd(q, out, l * 0.12), madd(q, d, l * 0.6)], l * 0.3, l * 0.09, { up, rows: 4, seg: 5, ridges: 2, root: 0.2, full: 0.5 });
    }
  }
  for (const [p, s] of [[a, -1], [b, 1]]) {
    const L = sag * 0.9;
    for (const k of [0.25, 0.6]) lockMesh(g, F, [p, madd(madd(p, X, s * L * k * 0.5), [0, 1, 0], -L * 0.4), madd(madd(p, X, s * L * k * 0.4), [0, 1, 0], -L * 0.75), madd(madd(p, X, s * L * k), [0, 1, 0], -L * 1.1)], r * 0.4, r * 0.1, { up: out, ridges: 2, tip: 0.7, full: 0.6 });
  }
}

/** A banner hanging in folds from the lance between `a` (its top) and `b`, to the side `s`. */
function banner(g, F, a, b, s, l, seed) {
  const nu = 14, nv = 5, P = [], cav = [], rnd = prng(seed * 13 + 5), ph = rnd() * 6;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv, row = [], cr = [], r = [0, 1, 2].map((k) => mix(a[k], b[k], v));
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, w = Math.sin(u * 15 + ph + v * 1.5), dr = u * u * (0.75 - 0.35 * v) + u * 0.2;
      row.push([r[0] + s * l * u * (0.95 - 0.25 * v), r[1] - l * dr, r[2] + 0.05 + l * 0.1 * Math.sin(u * 3) + w * l * 0.055 * Math.min(1, u * 4)]);
      cr.push(w < 0 ? -w * 0.8 : 0);
    }
    P.push(row);
    cav.push(cr);
  }
  grid(g, F, P, { closed: false, flip: s > 0, cav });
  grid(g, F, P.map((r) => r.map((p) => [p[0], p[1], p[2] - 0.02])), { closed: false, flip: s < 0 });
}

/** A trophy of arms against a wall, facing +z of the frame, `h` high: lances and banners, a pointed helmet, mail, shields, drum. */
export function armsTrophy(g, F, h, o = {}) {
  const w = o.w || h * 1.3;
  if (g.far) return void g.box({ w: w * 0.7, h: h * 0.9, d: 0.2, y: h * 0.05 });
  const near = g.near;
  // the fan of lances, banners and axes
  const n = near ? 9 : 4;
  for (let i = 0; i < n; i++) {
    const a = mix(-1.15, 1.15, i / (n - 1)), l = h * (0.62 + 0.1 * (i % 2)) * (1 - 0.12 * Math.abs(a)), c = [0, h * 0.34, 0.04 + 0.02 * (i % 3)];
    const d = [Math.sin(a) * (w / h) * 0.85, Math.cos(a) * 0.95, 0], dn = norm(d), e = madd(c, dn, l);
    strap(g, F, [madd(c, dn, -h * 0.3), c, e], h * 0.026, h * 0.013, { up: [0, 0, 1], n: 2 });
    lockMesh(g, F, [madd(e, dn, -h * 0.02), madd(e, dn, h * 0.05), madd(e, dn, h * 0.15)], h * 0.034, h * 0.014, { up: [0, 0, 1], ridges: 2, rows: 4, seg: 6, root: 0.35, full: 0.4 });
    if (near && i !== 4 && i % 2 === 0) banner(g, F, madd(c, dn, l * 0.95), madd(c, dn, l * 0.45), a < 0 ? -1 : 1, h * (Math.abs(a) > 0.8 ? 0.3 : 0.36), i);
  }
  // the coat of mail on its stand and the pointed helmet over it
  const lathe = (rows, y0, z, sx, sz, m = near ? 18 : 6) => {
    const P = (near ? rows : plain(rows, h * 0.02)).map(([r, y]) => Array.from({ length: m }, (_, i) => [Math.sin((i / m) * TAU) * r * sx, y0 + y, z + Math.cos((i / m) * TAU) * r * sz]));
    grid(g, F, P, { closed: true });
  };
  lathe([[0.01, 0], [0.17, 0.0], [0.15, 0.09], [0.135, 0.17], [0.175, 0.3], [0.19, 0.36], [0.12, 0.42], [0.06, 0.45], [0.01, 0.46]].map((q) => [q[0] * h, q[1] * h]), h * 0.26, 0.1, 1, 0.6);
  lathe([[0.09, 0], [0.1, 0.02], [0.092, 0.05], [0.085, 0.1], [0.055, 0.17], [0.022, 0.22], [0.012, 0.27], [0.002, 0.33]].map((q) => [q[0] * h, q[1] * h]), h * 0.73, 0.12, 1, 0.9);
  // shields leaning on both sides, the drum and the gun barrels at the foot
  for (const s of [-1, 1]) {
    g.push().at(s * h * 0.25, h * 0.33, 0.16).rotY(s * 28).rotX(82);
    g.lathe({ profile: near ? [[h * 0.15, 0], [h * 0.155, h * 0.015], [h * 0.13, h * 0.02], [h * 0.09, h * 0.045], [h * 0.03, h * 0.055], [h * 0.025, h * 0.09], [0, h * 0.1]] : [[h * 0.155, 0], [h * 0.09, h * 0.045], [0, h * 0.08]], segments: g.seg(18, 6) });
    g.pop();
    strap(g, F, [[s * h * 0.05, h * 0.12, 0.12], [s * w * 0.5, h * 0.2, 0.06]], h * 0.07, h * 0.035, { up: [0, 0, 1], n: 2 });
    lockMesh(g, F, [[s * h * 0.1, h * 0.02, 0.12], [s * h * 0.3, h * 0.0, 0.16], [s * w * 0.47, h * 0.12, 0.08]], h * 0.055, h * 0.02, { up: [0, 0, 1] });
  }
  g.push().at(0, h * 0.1, 0.16).rotZ(90).rotY(0);
  g.lathe({ profile: near ? [[h * 0.085, -h * 0.12], [h * 0.092, -h * 0.12], [h * 0.092, -h * 0.095], [h * 0.082, -h * 0.09], [h * 0.082, h * 0.09], [h * 0.092, h * 0.095], [h * 0.092, h * 0.12], [h * 0.085, h * 0.12]] : [[h * 0.09, -h * 0.12], [h * 0.09, h * 0.12]], segments: g.seg(16, 6), capTop: true, capBottom: true });
  g.pop();
}

/** An oval shield under the imperial crown between two branches of laurel, facing +z, `h` high, standing on y = 0. */
export function crownedShield(g, F, h, o = {}) {
  if (g.far) return void g.box({ w: h * 0.5, h: h * 0.9, d: 0.1 });
  const m = g.near ? 20 : 8, rows = [];
  for (const [r, z] of g.near ? [[1.08, 0], [1.1, 0.05], [0.95, 0.085], [0.88, 0.05], [0.6, 0.085], [0.0, 0.11]] : [[1.1, 0], [0.98, 0.085], [0.0, 0.1]]) rows.push(Array.from({ length: m }, (_, i) => [Math.sin((i / m) * TAU) * -r * h * 0.2, h * 0.36 + Math.cos((i / m) * TAU) * r * h * 0.26, z * h * 0.9]));
  grid(g, F, rows, { closed: true });
  // the crown: a band, two swelling halves, the cross
  g.push().at(0, h * 0.66, 0.045 * h);
  g.lathe({ profile: (g.near ? [[0.1, 0], [0.115, 0.01], [0.115, 0.04], [0.1, 0.045], [0.135, 0.11], [0.12, 0.17], [0.05, 0.215], [0.02, 0.22], [0.028, 0.245], [0.005, 0.27]] : [[0.11, 0], [0.135, 0.11], [0.04, 0.22], [0.005, 0.27]]).map(([r, y]) => [r * h, y * h]), segments: g.seg(16, 6), lobes: g.near ? 8 : 0, lobeDepth: 0.06 });
  g.box({ w: 0.012 * h, h: 0.07 * h, d: 0.012 * h, y: 0.265 * h });
  g.box({ w: 0.045 * h, h: 0.012 * h, d: 0.012 * h, y: 0.3 * h });
  g.pop();
  if (!g.near) return;
  const rnd = prng(o.seed || 9);
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
    const t = i / 12, a = mix(3.0, 0.75, t), c = [Math.sin(a) * h * 0.275 * s, h * 0.36 + Math.cos(a) * h * 0.34, 0.03 * h];
    const d = [Math.cos(a) * -s * 0.6 + s * (i % 2 ? 0.7 : -0.5), Math.sin(a) * 0.9, 0.3], l = h * (0.1 + 0.02 * rnd());
    lockMesh(g, F, [c, madd(c, norm(d), l * 0.5), add(madd(c, norm(d), l), [0, 0, -0.01 * h])], h * 0.024, h * 0.007, { up: [0, 0, 1], rows: 4, seg: 5, ridges: 2, root: 0.3, full: 0.45 });
  }
}

/**
 * A bronze relief let into the curved side of a tier: `at(u)` gives the point of the wall `[x, z]` and its direction
 * `[nx, nz]` at `u` metres from the middle of the panel; `w`, `h`, `y`. `draw(place)` sets the figures:
 * `place(u, y, depth, fn)` calls `fn` in a frame at that place of the panel, squeezed to a high relief.
 */
export function reliefOn(g, F, at, w, h, y, o = {}, draw) {
  const n = g.near ? 12 : g.mid ? 6 : 2, fr = o.frame === undefined ? 0.13 : o.frame;
  const P = (u, v, d) => {
    const e = at(u);
    return [e.p[0] + e.n[0] * d, y + v, e.p[1] + e.n[1] * d];
  };
  // the ground of the panel, sunk a little, and the moulded frame round it: one skin of rings from the outer edge inwards
  const ring = (k, d) => {
    const a = w / 2 - k, b0 = k, b1 = h - k, q = [];
    for (let i = 0; i < n; i++) q.push(P(mix(-a, a, i / n), b0, d));
    q.push(P(a, b0, d), P(a, mix(b0, b1, 0.5), d));
    for (let i = 0; i < n; i++) q.push(P(mix(a, -a, i / n), b1, d));
    q.push(P(-a, b1, d), P(-a, mix(b0, b1, 0.5), d));
    return q;
  };
  const prof = g.far ? [[0, 0.02], [0, 0.08]] : g.mid ? [[0, 0.0], [0, 0.11], [fr * 0.7, 0.11], [fr, 0.05]] : [[0, 0.0], [0, 0.09], [0.03, 0.12], [fr * 0.55, 0.12], [fr * 0.62, 0.085], [fr * 0.85, 0.09], [fr, 0.05]];
  const R = prof.map(([k, d]) => ring(k, d));
  for (let i = 0; i + 1 < R.length; i++) grid(g, F, [R[i], R[i + 1]], { closed: true, cav: [R[i].map(() => (i % 2 ? 0.1 : 0.5)), R[i].map(() => 0.2)] });
  const a = w / 2 - (g.far ? 0 : fr), v0 = g.nv, m = g.near ? 5 : 1, lo = g.far ? 0 : fr, d0 = g.far ? 0.08 : 0.05;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const u = mix(-a, a, i / n), e = at(u), v = mix(lo, h - lo, j / m);
    F.vert(P(u, v, d0 + (g.near ? 0.02 * Math.sin(u * 5 + v * 3) * Math.sin(v * 4) : 0)), [e.n[0], 0, e.n[1]], 0.35);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const q = v0 + j * (n + 1) + i;
    g.tri(q, q + 1, q + n + 2);
    g.tri(q, q + n + 2, q + n + 1);
  }
  if (g.far || !draw) return;
  draw((u, v, depth, fn) => {
    const e = at(u);
    g.push().at(e.p[0] + e.n[0] * d0, y + v, e.p[1] + e.n[1] * d0).rotY((Math.atan2(e.n[0], e.n[1]) * 180) / Math.PI).scale(1, 1, depth);
    fn();
    g.pop();
  });
}
export { finishOf, tassel };
