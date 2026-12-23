/**
 * The mane pressed in clay (clay.js). First a core: the skull, the neck, the shoulders and the breast thickened by the
 * depth of the hair. Then some hundred separate locks grow on the surface of that core: their roots are scattered
 * evenly over it, and every lock is traced along the way the hair falls (away from the face, back over the skull, down
 * under its own weight), waving a little from side to side, its root sunk under the locks before it and its tip lying
 * on those after it. A lock is a flat ribbon of three strands that swells, tapers and hooks at its point, as the
 * carvers of the Empire cut them.
 *
 * Because the locks follow the surface and not a table of sections, the same code dresses a standing, a seated and a
 * lying beast, a turned head, a ruff of curls or a great mane.
 *
 * `o`: `mane` (`'full'`: to the withers and down the breast; `'short'`: round the head and the throat; `'ruff'`: one
 * band from the ears round the jaw), `volume` (how far the mane stands off, 1), and the habits of the hair, factors
 * about 1: `lockSize` (width), `lockLong` (length), `lockThick`, `wave` (how far the locks swing), `curl` (how far the
 * tips hook), `strands` (depth of the grooves), `hairs` (how many
 * grooves a lock has, 3), `fall` (how soon the hair of the head turns down), `hairline` (how far
 * back it starts, head units), `browBare` (no hair over the forehead in front of this line, head units towards the
 * nose), `tuck` (0..1: how closely the last row lies on the skin), `clear` (units kept bare round the
 * forearms of a standing beast), `core: 'short'` (the hair adds its bulk to the head and the throat only), `edge` (`[back,
 * flank, breast]`: the stations of the trunk the full mane reaches down to, `[6, 6.7, 6]`), `dense` (the spacing of the roots, 1: smaller
 * where thick short locks leave gaps), `oval` (half the width of the bare face, 1.5 head units: narrower where
 * a turned head leaves the hair of the neck beside it), `faceTop` (above this height, head
 * units, the hair hangs over the forehead), `crest`, `crestZ` (hair piled up over the crown, and
 * where, head units), `fringe` (`[from, to, back, front]`:
 * curls along the belly between two stations of the trunk, up the flank to so many degrees from its lowest line behind and
 * in front), `elbow` (how much more than `clear` the elbows stay bare, a factor), `trim` (the length of a
 * lock that would end on the bare skin, 1), `bareY` (no hair
 * lower than this on a standing beast, 0.4 units), `stray` (how far clumps of hair lean out of the common fall, 1), `seed`.
 */
import { TAU, DEG, add, sub, madd, mv, dot, norm, cross, smooth, mix, prng, noise3 } from '../../src/world/landmark/kit/beast/mesh.js';

const tmv = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];

/** The core of the mane on the clay; `d` = metres the core stands under the crests of the locks. */
function core(C, S, H, o, style) {
  const u = S.u, hs = H.hs, k = o.volume === undefined ? 1 : o.volume;
  const drop = Math.sin((o.open === true ? 16 : o.open || 0) * DEG);
  const at = (x, y, z) => add(H.C, mv(H.R, [x * hs, y * hs, z * hs]));
  const ax = [mv(H.R, [1, 0, 0]), mv(H.R, [0, 1, 0]), mv(H.R, [0, 0, 1])];
  const blend = 0.09 * u;
  if (style === 'ruff') return;
  // round the skull, and under the jaw
  C.ell(at(0, 0.16, -0.42), [1.24 * hs * mix(1, k, 0.7), 1.12 * hs * mix(1, k, 0.6), 1.12 * hs], { ax, k: blend });
  C.ell(at(0, -0.62 - 0.4 * drop, -0.3), [1.16 * hs * mix(1, k, 0.7), 0.95 * hs, 0.98 * hs], { ax, k: blend });
  if (o.crest) C.ell(at(0, 0.62 + 0.35 * o.crest, o.crestZ || -0.5), [1.12 * hs, (0.62 + 0.65 * o.crest) * hs, 1.05 * hs], { ax, k: blend });
  // the neck, the shoulders and the breast
  const rows = style === 'short' || o.core === 'short' ? [[9, 0.09, 0.05, 0.1], [8, 0.055, 0.025, 0.08], [7.3, 0.0, 0.0, 0.03]] : [[9, 0.12, 0.08, 0.13], [8, 0.115, 0.07, 0.15], [7, 0.085, 0.05, 0.135], [6, 0.045, 0.03, 0.08], [5.4, 0.0, 0.0, 0.02]];
  const pts = [], st = [], x = [];
  rows.forEach(([i, dw, du, dl], q) => {
    const f = S.trunk.frame(i);
    pts.push(f.p);
    x.push(f.X);
    st.push([q, f.w + dw * u * k, f.up + du * u * k, f.lo + dl * u * k]);
  });
  C.chain(pts, st, { x: x.map((v) => [-v[0], -v[1], -v[2]]), n: 12, k: blend, cap: 0.4 });
}

/**
 * Dress the clay `C` (the body is on it already) with the mane of the skeleton `S` and the head frame `H`.
 * @returns {number} how many locks were laid
 */
export function pressMane(C, S, H, o = {}) {
  const u = S.u, hs = H.hs;
  const style = o.mane === 'short' || o.mane === 'ruff' ? o.mane : 'full';
  core(C, S, H, o, style);
  const lw = 0.112 * u * (o.lockSize || 1);
  const long = 3.0 * lw * (o.lockLong || 1);
  const th = 0.34 * lw * (o.lockThick || 1);
  const wave = (o.wave === undefined ? 1 : o.wave) * 0.24 * lw;
  const curl = (o.curl === undefined ? 1 : o.curl) * 0.6 * lw;
  const fall = o.fall === undefined ? 1 : o.fall;
  const hair = o.hairline || 0;
  const seed = (o.seed | 0) + 17;
  const drop = Math.sin((o.open === true ? 16 : o.open || 0) * DEG);

  // the surface the hair lies on: the body with the core
  C.table = null;
  const project = (p) => {
    let g = null;
    for (let i = 0; i < 4; i++) {
      const act = C.near(p, 0.12 * u);
      const d = C.dist(act.length ? act : C.near(p, u), p[0], p[1], p[2]);
      g = C.grad(act.length ? act : C.near(p, u), p, 0.012 * u);
      p = madd(p, g, -d);
    }
    return { p, n: g };
  };
  const local = (p) => tmv(H.R, sub(p, H.C)).map((v) => v / hs);

  // the hair line round the face: over the forehead it stands forward, behind the cheeks and the jaw further back
  const faceLine = (q) => 0.68 - hair - 0.2 * smooth(0.3, -0.9, q[1]) + 0.04 * smooth(0.8, 1.1, q[1]);

  // which way the hair falls at `p` (unit, along the surface)
  const flow = (p, n, belly) => {
    const q = local(p);
    const far = smooth(1.35, 2.5, Math.hypot(q[0], q[1] * 0.9, q[2]));
    // on the head: away from the middle of the face and back, bending down behind the ears
    const r = Math.hypot(q[0], q[1]) || 1e-6;
    const down = fall * (0.25 + 1.3 * smooth(0.3, -1.0, q[2])) + 0.9 * smooth(-0.2, -1.2, q[1]);
    const head = mv(H.R, [(q[0] / r) * 0.75 * (1 - 0.75 * smooth(0.3, 0.95, q[1])), (q[1] / r) * 0.75, -0.8 + 0.5 * smooth(-0.3, -1.1, q[1])]);
    head[1] -= down;
    // on the neck and the shoulders: down, and along the back towards the withers
    const sp = S.trunk.frame(6.5).T; // from the rump to the head
    const body = [0.12 * Math.sign(p[0]), -1, 0];
    // (under the belly they lie back: there is no `down` along the skin)
    const back = belly ? 1.1 : 0.75 * smooth(-0.1, 0.7, n[1] - 0.3 * n[2]) + 0.12;
    for (let i = 0; i < 3; i++) body[i] -= sp[i] * back;
    let d = [0, 1, 2].map((i) => mix(head[i], body[i], belly ? 1 : far));
    // clumps lean a little one way or the other
    const w = noise3(p[0] / (0.24 * u) + 31.4, p[1] / (0.24 * u), p[2] / (0.24 * u) + seed * 1.7) * (belly ? 0.35 : 0.75 * (o.stray === undefined ? 1 : o.stray));
    d = madd(d, n, -dot(d, n));
    d = norm(d, [0, -1, 0]);
    return norm(madd(d, cross(n, d), w), [0, -1, 0]);
  };

  // the bare parts of a standing beast that the mane hangs next to: the forelegs from the elbow down, the ball
  const bare = (p) => {
    if (o.browBare !== undefined) {
      const q = local(p);
      if (q[2] > o.browBare && q[1] > 0.3 && Math.abs(q[0]) < 0.85) return true;
    }
    if (S.pose !== 'stand') return false;
    if (p[1] < (o.bareY || 0.4) * u) return true;
    if (S.ball && Math.hypot(...sub(p, S.ball.c)) < S.ball.r * 1.35) return true;
    for (const s of [-1, 1]) {
      const A = S.legs.F[s];
      for (let i = 2; i < A.length - 1; i++) {
        const d = sub(A[i + 1], A[i]), v = sub(p, A[i]);
        const t = Math.max(0, Math.min(1, dot(v, d) / (dot(d, d) || 1e-9)));
        if (Math.hypot(...sub(v, d.map((q) => q * t))) < (o.clear || 0.16) * (o.elbow && i === 2 ? mix(o.elbow, 1, smooth(0, 0.6, t)) : 1) * u) return true;
      }
    }
    return false;
  };

  // the hind legs and the elbows, round which the curls of the belly part
  const legs = (p) => {
    for (const s of [-1, 1]) for (const [A, i0, i1, r] of [[S.legs.H[s], 0, 2, 0.16], [S.legs.F[s], 1, 3, 0.1]]) {
      for (let i = i0; i <= i1 && i + 1 < A.length; i++) {
        const d = sub(A[i + 1], A[i]), v = sub(p, A[i]), t = Math.max(0, Math.min(1, dot(v, d) / (dot(d, d) || 1e-9)));
        if (Math.hypot(...sub(v, d.map((q) => q * t))) < r * u) return true;
      }
    }
    return false;
  };

  // where the mane grows: behind the hair line round the face, down to the withers and the breast
  const inside = (p, n) => {
    if (bare(p)) return false;
    const q = local(p);
    // the oval of the face, leaning back under the jaw
    const line = faceLine(q);
    const jaw = -0.98 - 0.62 * drop;
    if (q[2] > line && q[1] > jaw && Math.abs(q[0]) < (o.oval || 1.5) && !(q[1] > o.faceTop)) return false;
    if (style === 'ruff') return Math.abs(q[2] - line + 0.28) < 0.34 && q[1] < 0.85 && Math.hypot(q[0], q[1]) < 2;
    // the nearest station of the trunk
    let best = 0, bd = Infinity;
    for (let i = 3; i <= 10; i += 0.25) {
      const f = S.trunk.frame(i).p;
      const d = Math.abs(dot(sub(p, f), S.trunk.frame(i).T));
      const e = Math.hypot(p[0] - f[0], p[1] - f[1], p[2] - f[2]);
      const v = d * 2 + e;
      if (v < bd) {
        bd = v;
        best = i;
      }
    }
    const f = S.trunk.frame(best);
    const cs = dot(norm(sub(p, f.p)), f.U); // 1 on the back, -1 on the breast
    if (style === 'short') return best > mix(8.4, 7.6, smooth(0.5, -0.8, cs));
    const e = o.edge || [6.0, 6.7, 6.0];
    const lim = mix(mix(e[0], e[1], smooth(0.8, 0.1, cs)), e[2], smooth(-0.1, -0.8, cs));
    void n;
    return best >= lim - (o.reach || 0);
  };

  // the roots: points thrown at the surface, kept where no neighbour is nearer than a lock is wide and half as long
  const rnd = prng(seed * 7 + 4211);
  const B = C.bounds();
  const lo = [0, 1, 2].map((i) => Math.max(B.lo[i], Math.min(H.C[i], S.trunk.frame(6).p[i]) - 0.75 * u)), hi = [0, 1, 2].map((i) => Math.min(B.hi[i], Math.max(H.C[i], S.trunk.frame(6).p[i]) + 0.75 * u));
  const roots = [];
  const da = lw * 0.84 * (o.dense || 1), dl = long * 0.27 * (o.dense || 1);
  let miss = 0;
  for (let i = 0; i < 90000 && miss < 9000; i++) {
    const p0 = [mix(lo[0], hi[0], rnd()), mix(lo[1], hi[1], rnd()), mix(lo[2], hi[2], rnd())];
    const act = C.near(p0, 0.12 * u);
    if (!act.length) continue;
    const d0 = C.dist(act, p0[0], p0[1], p0[2]);
    if (Math.abs(d0) > 0.1 * u) continue;
    miss++;
    const { p, n } = project(p0);
    if (!Number.isFinite(p[0])) continue;
    if (!inside(p, n)) continue;
    const size = 1;
    const d = flow(p, n), s = cross(n, d);
    let ok = true;
    for (const r of roots) {
      const v = sub(p, r.p);
      const a = dot(v, s) / (da * size), b = dot(v, d) / (dl * size), c = dot(v, n) / (da * size);
      if (a * a + b * b + c * c < 1) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    miss = 0;
    roots.push({ p, n, d, size });
  }

  // the curls of the belly: in rows along it from the flank down to the middle, half the size of the locks of the mane
  if (o.fringe) {
    const [from, to, back, front] = o.fringe;
    const T = S.trunk, size = 0.62, own = prng(seed * 11 + 907);
    const along = Math.hypot(...sub(T.frame(to).p, T.frame(from).p)), step = lw * size * 1.05;
    const n1 = Math.max(2, Math.round(along / step));
    for (const s of [-1, 1]) for (let i = 0; i <= n1; i++) {
      const t = i / n1, top = mix(back, front, smooth(0, 0.75, t));
      const f0 = T.frame(mix(from, to, t)), rows = Math.max(1, Math.round((top * DEG * (f0.lo + f0.w) * 0.5) / (long * size * 0.42)));
      for (let r = 0; r < rows; r++) {
        const f = T.frame(mix(from, to, t) + ((r % 2) * 0.5 + 0.3 * (own() - 0.5)) * ((to - from) / n1));
        const a = (top * (r + 0.6 + 0.3 * (own() - 0.5)) / rows) * DEG;
        const { p, n } = project([0, 1, 2].map((q) => f.p[q] + f.X[q] * s * Math.sin(a) * f.w - f.U[q] * Math.cos(a) * f.lo));
        if (!Number.isFinite(p[0]) || bare(p) || legs(p)) continue;
        roots.push({ p, n, d: flow(p, n, true), size });
      }
    }
  }

  // the locks, traced on the bare surface before any of them is pressed on
  const locks = [];
  for (const root of roots) {
    const j1 = rnd(), j2 = rnd(), j3 = rnd(), j4 = rnd();
    const q0 = local(root.p);
    const nearFace = smooth(0.7, 0.0, faceLine(q0) - q0[2]) * smooth(-1.4, -0.6, q0[1]);
    const L = long * (0.82 + 0.4 * j1) * mix(1, 0.85, nearFace) * root.size, w = lw * (0.5 + 0.13 * j3) * root.size;
    const hand = (root.p[0] >= 0 ? 1 : -1) * (j2 < 0.25 ? -1 : 1);
    const m = 9;
    const phase = 0.55 * noise3(root.p[0] / (0.3 * u), root.p[1] / (0.3 * u) + 9.1, root.p[2] / (0.3 * u)) + 0.22 * (j4 - 0.5);
    let p = root.p, n = root.n;
    const line = [{ p, n, s: cross(n, root.d) }];
    // a lock that would run down on to a bare leg or the ball stops short of it
    let len = L, free = true;
    const belly = root.size < 1;
    for (let q = 1; q <= m; q++) {
      const d = flow(p, n, belly);
      ({ p, n } = project(madd(p, d, len / m)));
      if (bare(p)) {
        free = q > 4 && len === L;
        if (!free) break;
        len = (L * (q - 1)) / m;
        ({ p, n } = root);
        line.length = 1;
        q = 0;
        continue;
      }
      line.push({ p, n, s: cross(n, d) });
    }
    if (!free) continue;
    // (`trim`) and one that would run out over the bare skin stops short of it
    if (o.trim && !belly && len === L && !inside(p, n)) {
      len = L * o.trim;
      ({ p, n } = root);
      line.length = 1;
      for (let q = 1; q <= m; q++) {
        const d = flow(p, n, belly);
        ({ p, n } = project(madd(p, d, len / m)));
        line.push({ p, n, s: cross(n, d) });
      }
    }
    // the last row lies close on the bare skin (`tuck`)
    const loose = o.tuck && !belly && !inside(p, n) ? 1 - o.tuck : 1;
    const pts = [], xs = [], sec = [];
    line.forEach((c, q) => {
      const t = q / m;
      const swing = hand * (wave * Math.sin(TAU * (1.25 * t + phase)) * smooth(0, 0.25, t) + curl * smooth(0.7, 1, t) ** 1.4) * root.size;
      const lift = th * (mix(mix(-1.1, -0.75, nearFace), 0.5 + 0.45 * j4, smooth(0, mix(0.42, 0.28, nearFace), t)) * mix(1, loose, smooth(0.3, 0.9, t)) + 0.35 * loose * smooth(0.72, 1, t)) * (belly ? 0.42 : 1);
      pts.push(madd(madd(c.p, c.s, swing), c.n, lift));
      const k = t < 0.4 ? mix(0.4, 1, smooth(0, 0.4, t)) : mix(1, 0.24, smooth(0.4, 1, t) ** 1.6);
      sec.push([q, w * k, th * root.size * (0.3 + 0.7 * k)]);
    });
    for (let q = 0; q <= m; q++) {
      const T = norm(sub(pts[Math.min(m, q + 1)], pts[Math.max(0, q - 1)]), [0, 0, 1]);
      let c = cross(line[q].n, T);
      const prev = xs[q - 1];
      if (prev) {
        const w2 = dot(c, prev) < 0 ? 0 : smooth(0.15, 0.6, Math.hypot(...c));
        c = [0, 1, 2].map((i) => c[i] * w2 + prev[i] * (1 - w2));
      }
      xs.push(norm(c, [1, 0, 0]));
    }
    locks.push({ pts, sec, xs, belly });
  }
  for (const l of locks) C.chain(l.pts, l.sec, { x: l.xs, n: 5, k: 0.006 * u, strands: l.belly ? 2 : o.hairs || 3, sd: th * 0.18 * (o.strands === undefined ? 1 : o.strands) });
  C.table = null;
  return locks.length;
}

