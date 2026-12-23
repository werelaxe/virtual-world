/**
 * The harness of a ridden horse as meshes on the clay: bridles, reins, breast straps, stirrups, tassels; and shells
 * (helmets, caps) turned round the head of a rider. Shared by the monuments of this folder.
 */
import { grid } from '../../../src/world/landmark/kit/figure/mesh.js';
import { strap, body, finishOf } from './dress.js';
import { part } from './soup.js';
import { add, mul, madd, cross, norm, mix } from './clay.js';

const TAU = Math.PI * 2;

/**
 * A bridle on the head of the horse `K` and its reins to the point `hand`. `o.w` width of a strap (0.034 head
 * lengths), `o.nose` a noseband, `o.curb` a second rein from a curb bit with cheeks, `o.sag` (m) of the reins, `o.rein` their width, `o.smooth` drawn taut round the neck, `o.throat` false: no throat latch, `o.stud`
 * bosses where the straps cross.
 */
export function bridleOf(g, F, C, K, hand, o = {}) {
  const L = K.headLen, w0 = o.w || 0.034;
  const P = (l, d, x) => K.headPoint(l, d, x);
  const st = (pts, w = w0, sink = 0) => strap(g, F, C, pts, w * L, 0.011 * L, { off: 0.001, sink });
  if (o.nose) for (const s of [-1, 1]) st([P(0.61, 0.22, 0), P(0.61, 0.2, s * 0.05), P(0.63, 0.04, s * 0.12), P(0.65, -0.09, s * 0.1), P(0.655, -0.13, s * 0.08)], w0 * 1.2, 0.12);
  for (const s of [-1, 1]) {
    st([P(0.02, 0.2, 0), P(0.03, 0.17, s * 0.1), P(0.08, 0.08, s * 0.17), P(0.25, 0.03, s * 0.18), P(0.5, 0.0, s * 0.15), P(0.72, -0.02, s * 0.11), P(0.84, -0.04, s * 0.11)]);
    st([P(0.13, 0.22, 0), P(0.12, 0.17, s * 0.1), P(0.1, 0.08, s * 0.17)], w0 * 1.2);
    if (o.throat !== false) st([P(0.07, 0.08, s * 0.17), P(0.125, -0.09, s * 0.18), P(0.17, -0.22, s * 0.15), P(0.23, -0.32, s * 0.13)], w0 * 0.85, 0.4);
    if (o.stud) for (const [l, d, x] of [[0.1, 0.08, 0.17], [0.63, 0.0, 0.125]]) boss(g, F, C, P(l, d, s * x), 0.03 * L);
    for (const [l, d, k] of o.curb ? [[0.85, -0.04, 0], [0.92, -0.14, 1]] : [[0.86, -0.05, 0]]) {
      let ring = P(l, d, s * 0.12);
      const rr = [];
      // a chin drawn to the neck: the ring lies beside the neck, not in it
      for (let it = 0; it < 20 && C.at(ring[0], ring[1], ring[2]) < 0.012; it++) ring = add(ring, [s * 0.01, 0, 0]);
      for (let i = 0; i <= 10; i++) rr.push(add(ring, add(mul(K.headDir, Math.cos((i / 10) * TAU) * 0.036 * L), mul(K.headUp, Math.sin((i / 10) * TAU) * 0.036 * L))));
      strap(g, F, null, rr, 0.014 * L, 0.01 * L, { free: true, up: K.headSide, n: 14 });
      if (k) strap(g, F, null, [P(0.8, 0.04, s * 0.122), P(0.86, -0.06, s * 0.125), ring], 0.022 * L, 0.012 * L, { free: true, up: K.headSide, n: 5 });
      const rein = [], sag = (o.sag === undefined ? 0.1 : o.sag) * (1 + 0.8 * k);
      for (let i = 0; i <= 14; i++) {
        let p = [0, 1, 2].map((q) => mix(ring[q], hand[q], i / 14));
        p = madd(p, [0, -1, 0], sag * Math.sin((i / 14) * Math.PI));
        if (i > 0 && i < 14) for (let it = 0; it < 40 && C.at(p[0], p[1], p[2]) < 0.02; it++) p = add(p, [s * 0.02, 0, 0]);
        rein.push(p);
      }
      if (o.smooth) for (let it = 0; it < 14; it++) for (let i = 1; i < 14; i++) {
        // drawn taut round the neck: no kinks where it leaves the hand
        rein[i] = [0, 1, 2].map((q) => rein[i][q] * 0.4 + (rein[i - 1][q] + rein[i + 1][q]) * 0.3);
        const v = C.at(rein[i][0], rein[i][1], rein[i][2]);
        if (v < 0.022) rein[i] = madd(rein[i], C.normal(rein[i], 0.05), 0.022 - v);
      }
      for (let it = 0; it < 4; it++) for (let i = 1; i < 14; i++) if (Math.abs(rein[i][0]) < Math.abs((rein[i - 1][0] + rein[i + 1][0]) / 2)) rein[i][0] = (rein[i - 1][0] + rein[i + 1][0]) / 2;
      strap(g, F, null, rein, (o.rein || 0.036) * L, 0.008 * L, { free: true, up: [s, 0.35, 0], n: 32 });
    }
  }
}

/** A domed boss on the clay. */
export function boss(g, F, C, p, r) {
  const q = C.snap(p, 0, 4), N = C.normal(q, 0.02), X = norm(cross(N, [0.3, 1, 0.2])), Y = cross(N, X);
  const n = Math.max(12, Math.min(32, Math.round((TAU * r) / g.fine))), rows = [];
  for (const [a, b] of [[1.05, -0.5], [1.05, 0.0], [1, 0.35], [0.88, 0.58], [0.7, 0.75], [0.45, 0.86], [0.2, 0.9]]) rows.push(Array.from({ length: n }, (_, i) => madd(madd(madd(q, X, Math.cos((i / n) * TAU) * r * a), Y, Math.sin((i / n) * TAU) * r * a), N, r * b)));
  body(g, F, rows, { k: Math.min(0.002, r * 0.1) });
}

/** A tassel hanging from `p`: a knob and a skirt of threads, `l` long. */
export function tassel(g, F, p, l, r = l * 0.2, dir = [0, -1, 0]) {
  const n = 40, X = norm(cross(dir, [0.2, 0.1, 1])), Y = cross(dir, X), rows = [];
  for (const [a, b] of [[0, 0.15], [0.02, 0.5], [0.05, 0.75], [0.1, 0.93], [0.16, 0.95], [0.21, 0.82], [0.26, 0.6], [0.3, 0.62], [0.34, 0.75], [0.45, 0.87], [0.58, 0.95], [0.7, 1.0], [0.85, 1.06], [1, 1.1]]) {
    const row = [];
    for (let i = 0; i < n; i++) {
      const k = a > 0.3 ? 1 - 0.12 * (1 - Math.cos((i / n) * TAU * 9)) : 1; // the threads
      row.push(madd(madd(madd(p, dir, (a + (a === 1 ? 0.05 * Math.sin(i * 2.4) : 0)) * l), X, Math.cos((i / n) * TAU) * r * b * k), Y, Math.sin((i / n) * TAU) * r * b * k));
    }
    rows.push(row);
  }
  body(g, F, rows, { k: 0.002 });
}

/** The stirrup under the foot `s` of the rider `B` and its leather up to the point `hang` (default beside the knee). */
export function stirrupOf(g, F, C, B, s, o = {}) {
  const H = B.H, A = B.leg[s];
  const f = madd(madd(A.ankle, A.toe, (o.fwd || 0.052) * H), [0, -1, 0], (o.low || 0.05) * H), X = norm(cross([0, 1, 0], A.toe));
  const arch = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    arch.push(madd(madd(f, X, Math.cos(a) * 0.035 * H), [0, 1, 0], Math.sin(a) * 0.068 * H));
  }
  strap(g, F, null, arch, 0.012 * H, 0.0035 * H, { free: true, up: A.toe, n: 16 });
  strap(g, F, null, [madd(f, X, -0.038 * H), madd(f, X, 0.038 * H)], 0.026 * H, 0.0045 * H, { free: true, up: [0, 1, 0], n: 2 });
  // the leather runs up the inner side of the boot and under the thigh
  const t = madd(f, [0, 1, 0], 0.068 * H), on = (e, x) => add([0, 1, 2].map((k) => mix(A.ankle[k], A.knee[k], e)), [-s * x * H, 0, 0.01 * H]);
  strap(g, F, C, [t, on(0.3, 0.036), on(0.6, 0.042), on(0.95, 0.05)], 0.013 * H, 0.0035 * H, { n: 14 });
}

/**
 * A shell turned round the head `hd` (rider.js `drawHead`): rows `[y, rx, rf, rb]` in half heights of the head (the half
 * width, how far to the front and to the back), upwards from the brim; `o.a0`, `o.a1` (degrees from the face) for a part of
 * the round (a peak, a neck guard; `o.th` its thickness in half heights); `o.wave(a, i)` a factor on the radius, `o.dip(a, i)`
 * one on the height. The last row may be a point.
 */
export function shellOf(g, F, hd, rows, o = {}) {
  const some = o.a0 !== undefined, a0 = ((some ? o.a0 : 0) * Math.PI) / 180, a1 = ((some ? o.a1 : 360) * Math.PI) / 180;
  const n = Math.max(o.n || 0, some ? 28 : 56), N = some ? n + 1 : n, P = [], In = [];
  rows.forEach(([y, rx, rf, rb], i) => {
    const row = [], back = [];
    for (let j = 0; j < N; j++) {
      const a = a0 + (a1 - a0) * (j / n), z = Math.cos(a), k = o.wave ? o.wave(a, i) : 1, th = o.th || 0.05;
      const at = (e) => hd.at(Math.sin(a) * (rx * k - e), y + (o.tilt || 0) * z + (o.dip ? o.dip(a, i) : 0), z * ((z > 0 ? rf : rb) * k - e) - 0.03);
      row.push(at(0));
      back.push(at(th));
    }
    P.push(row);
    In.push(back);
  });
  if (some) body(g, F, P.map((r, i) => [...r, ...In[i].reverse()]), { flip: !!o.flip, k: 0.002 });
  else part(g, 0.002, () => grid(g, F, [new Array(n).fill(hd.at(0, rows[0][0], -0.03)), ...P, new Array(n).fill(hd.at(0, rows[rows.length - 1][0], -0.03))], { closed: true, flip: !!o.flip }), { pn: 3 });
}
export { finishOf };
