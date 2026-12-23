/**
 * A carved mantle: a sheet of cloth with thickness that is laid over a body and shaped by lines drawn on the photograph.
 *
 * All marble cloth is made of a handful of forms, and each has its line here:
 *  - `lap`   a broad plane ends in a lip, turns under, and the next plane comes out from beneath it (a saw, not a wave);
 *            the lip overhangs, so there is a black line below it. This is nine tenths of a mantle;
 *  - `ridge` a soft roll that dies out at both ends;
 *  - `dart`  the short sharp dent where two pulls meet;
 *  - `hem`   the free edge: thick, round, turned over so that the inside shows, a zigzag where laps run out over it;
 *  - the gather: laps that run together to a fist, a belt or a hip (draw them so, they need nothing else).
 *
 * The sheet starts as a smooth base (`wrap`: round an axis, over a hull of plain masses; `net`: through rows of points).
 * Lines are drawn in pixels of a photograph (lib/photo.js) or on the sheet itself. A lap asks for a jump in height across
 * its line and the rest of the sheet is spread between the lines like a skin (one sparse solve): planes rise by themselves
 * from the tuck of one lap to the lip of the next, and die out where the laps end. No line, no fold: nothing repeats.
 */
import { V, spline, castRay, smoothstep, hash } from '../../horse-tamers/lib/sdf.js';
import { shell } from './shell.js';

const RAD = Math.PI / 180;

/* ------------------------------------------------------------------------------------------- bases */

/** A lattice of points with smooth interpolation; `a` runs along the cloth (closed for a wrap), `b` down it, both in metres. */
function lattice(P, na, nb, A, B, closed) {
  const ma = closed ? na : na + 1, at = (i, j) => ((closed ? ((i % na) + na) % na : i < 0 ? 0 : i > na ? na : i) + ma * (j < 0 ? 0 : j > nb ? nb : j)) * 3;
  const w = [0, 0, 0, 0], v = [0, 0, 0, 0], dw = [0, 0, 0, 0], dv = [0, 0, 0, 0];
  const cr = (t, o, d) => {
    const t2 = t * t, t3 = t2 * t;
    o[0] = 0.5 * (-t + 2 * t2 - t3); o[1] = 0.5 * (2 - 5 * t2 + 3 * t3); o[2] = 0.5 * (t + 4 * t2 - 3 * t3); o[3] = 0.5 * (t3 - t2);
    d[0] = 0.5 * (-1 + 4 * t - 3 * t2); d[1] = 0.5 * (-10 * t + 9 * t2); d[2] = 0.5 * (1 + 8 * t - 9 * t2); d[3] = 0.5 * (3 * t2 - 2 * t);
  };
  /** Position, outward normal, and how many metres of surface one unit of `a` and of `b` cover. */
  const eva = (a, b, o) => {
    let u = a / A * na, q = b / B * nb;
    if (!closed) u = Math.max(-0.5, Math.min(na + 0.5, u));
    q = Math.max(-0.5, Math.min(nb + 0.5, q));
    const i = closed ? Math.floor(u) : Math.max(0, Math.min(na - 1, Math.floor(u))), j = Math.max(0, Math.min(nb - 1, Math.floor(q)));
    cr(u - i, w, dw); cr(q - j, v, dv);
    let x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
    for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) {
      const k = at(i + n - 1, j + m - 1), c = w[n] * v[m], ca = dw[n] * v[m], cb = w[n] * dv[m];
      x += P[k] * c; y += P[k + 1] * c; z += P[k + 2] * c; ax += P[k] * ca; ay += P[k + 1] * ca; az += P[k + 2] * ca; bx += P[k] * cb; by += P[k + 1] * cb; bz += P[k + 2] * cb;
    }
    let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax;
    const l = Math.hypot(nx, ny, nz) || 1;
    o[0] = x; o[1] = y; o[2] = z; o[3] = nx / l; o[4] = ny / l; o[5] = nz / l;
    o[6] = Math.hypot(ax, ay, az) * na / A; o[7] = Math.hypot(bx, by, bz) * nb / B;
    return o;
  };
  return { P, na, nb, A, B, closed, eval: eva, at };
}

/** Where a pixel of a photograph falls on a base: the lattice is projected and the pixel looked up in its cells. */
function lookup(base, cam, inside) {
  const { na, nb, A, B, closed } = base, m = 2, ga = na * m, gb = nb * m, W = ga + 1, U = new Float64Array(W * (gb + 1) * 3), o = [];
  for (let j = 0; j <= gb; j++) for (let i = 0; i <= ga; i++) {
    base.eval(i / ga * A, j / gb * B, o);
    const [px, py, d] = cam.project(o), k = (i + W * j) * 3, f = o[3] * (cam.eye[0] - o[0]) + o[4] * (cam.eye[1] - o[1]) + o[5] * (cam.eye[2] - o[2]);
    U[k] = px; U[k + 1] = py; U[k + 2] = f > 0 !== !!inside ? d : -d;
  }
  const span = Array.isArray(inside) ? inside.map((t) => base.place(t, 0)[0] / A * ga) : [0, ga];
  return (px, py) => {
    let best = null, depth = Infinity, close = null, gap = Infinity;
    for (let j = 0; j < gb; j++) for (let i = Math.max(0, Math.floor(span[0])); i < span[1] && i < ga; i++) {
      const p = (i + W * j) * 3, q = p + 3, r = p + W * 3, s = r + 3;
      if (U[p + 2] < 0 && U[q + 2] < 0 && U[r + 2] < 0 && U[s + 2] < 0) continue;
      const d0 = (U[p] - px) ** 2 + (U[p + 1] - py) ** 2;
      if (d0 < gap) { gap = d0; close = [i / ga * A, j / gb * B]; }
      if (Math.min(U[p], U[q], U[r], U[s]) > px || Math.max(U[p], U[q], U[r], U[s]) < px || Math.min(U[p + 1], U[q + 1], U[r + 1], U[s + 1]) > py || Math.max(U[p + 1], U[q + 1], U[r + 1], U[s + 1]) < py) continue;
      // the pixel in the cell as a bilinear patch: two Newton steps are plenty
      let u = 0.5, v = 0.5;
      for (let n = 0; n < 4; n++) {
        const X = (U[p] * (1 - u) + U[q] * u) * (1 - v) + (U[r] * (1 - u) + U[s] * u) * v - px, Y = (U[p + 1] * (1 - u) + U[q + 1] * u) * (1 - v) + (U[r + 1] * (1 - u) + U[s + 1] * u) * v - py;
        const xu = (U[q] - U[p]) * (1 - v) + (U[s] - U[r]) * v, xv = (U[r] - U[p]) * (1 - u) + (U[s] - U[q]) * u, yu = (U[q + 1] - U[p + 1]) * (1 - v) + (U[s + 1] - U[r + 1]) * v, yv = (U[r + 1] - U[p + 1]) * (1 - u) + (U[s + 1] - U[q + 1]) * u, D = xu * yv - xv * yu;
        if (Math.abs(D) < 1e-9) break;
        u -= (X * yv - Y * xv) / D; v -= (Y * xu - X * yu) / D;
      }
      const d = Math.abs(U[p + 2]);
      if (u > -0.02 && u < 1.02 && v > -0.02 && v < 1.02 && d < depth) { depth = d; best = [(i + u) / ga * A, (j + v) / gb * B]; }
    }
    if (best) best.off = 0; else if (close) close.off = Math.sqrt(gap);
    return best || close;
  };
}

/**
 * The base of a cloth that goes round something: rays from an axis outwards onto a hull of plain masses.
 * @param {Function} hull a field of plain masses (the body in few cones, and where the cloth stands off it, clay under it). A lap goes half its height
 *   in and half out, so let the hull stand off the body by half the deepest fold; what sinks into `against` is pushed out again and the fold goes flat
 * @param {{axis: number[][], up?: number[], front?: number[], from?: number, to?: number, reach?: number, cell?: number, soft?: number}} o
 *   `axis` two or more points from the top of the cloth to its foot; angles are measured from `front` towards the left of
 *   the figure, a full circle when `from`/`to` are left out; `soft` rounds of smoothing over the lattice
 */
export function wrap(hull, o) {
  const { axis, front = [0, 0, 1], reach = 0.5, cell = 0.012, soft = 2 } = o, closed = o.from == null;
  const up = V.norm(o.up || V.sub(axis[0], axis[axis.length - 1])), f = V.norm(V.sub(front, V.mul(up, V.dot(front, up)))), s = V.cross(up, f);
  const B = V.dot(V.sub(axis[0], axis[axis.length - 1]), up), from = (o.from ?? 0) * RAD, to = closed ? from + 2 * Math.PI : o.to * RAD;
  const centre = (b) => { const h = V.dot(axis[0], up) - b; for (let i = 0; i + 1 < axis.length; i++) { const p = V.dot(axis[i], up), q = V.dot(axis[i + 1], up); if (h >= q || i + 2 === axis.length) { const t = (p - h) / (p - q || 1), c = V.lerp(axis[i], axis[i + 1], t); return V.mad(c, up, h - V.dot(c, up)); } } return axis[0]; };
  const R0 = o.radius || 0.2, A = R0 * (to - from), na = Math.max(8, Math.round(A / cell)), nb = Math.max(4, Math.round(B / cell)), ma = closed ? na : na + 1;
  let R = new Float64Array(ma * (nb + 1));
  for (let j = 0; j <= nb; j++) for (let i = 0; i < ma; i++) {
    const c = centre(j / nb * B), t = from + i / na * (to - from), d = V.add(V.mul(f, Math.cos(t)), V.mul(s, Math.sin(t))), h = castRay(hull, V.mad(c, d, reach), V.mul(d, -1), reach);
    R[i + ma * j] = h < 0 ? 0.01 : reach - h;
  }
  for (let n = 0; n < soft; n++) {
    const Q = R.slice(), g = (i, j) => Q[(closed ? (i + na) % na : Math.max(0, Math.min(na, i))) + ma * Math.max(0, Math.min(nb, j))];
    for (let j = 0; j <= nb; j++) for (let i = 0; i < ma; i++) R[i + ma * j] = 0.5 * g(i, j) + 0.125 * (g(i - 1, j) + g(i + 1, j) + g(i, j - 1) + g(i, j + 1));
  }
  const P = new Float64Array(ma * (nb + 1) * 3);
  for (let j = 0; j <= nb; j++) for (let i = 0; i < ma; i++) {
    const t = from + i / na * (to - from), r = R[i + ma * j], c = centre(j / nb * B), k = (i + ma * j) * 3;
    for (let q = 0; q < 3; q++) P[k + q] = c[q] + (f[q] * Math.cos(t) + s[q] * Math.sin(t)) * r;
  }
  const L = lattice(P, na, nb, A, B, closed), top = V.dot(axis[0], up);
  /** A place on the cloth from an angle in degrees and a height along the axis. */
  L.place = (deg, h) => [((deg * RAD - from)) * R0, top - h];
  /** The place on the cloth nearest to a point in space, seen from the axis. */
  L.under = (q) => { const h = V.dot(q, up), c = centre(top - h), d = V.sub(q, c), a = Math.atan2(V.dot(d, s), V.dot(d, f)) - from; return [(closed ? ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) : a) * R0, top - h]; };
  L.angle = (a) => (a / R0 + from) / RAD;
  L.height = (b) => top - b;
  return L;
}

/** The base through rows of points: `rows[j][i]`, every row along the cloth, the rows down it; the outside is to the left of `down` seen along the row. */
export function net(rows, { cell = 0.012, closed = false } = {}) {
  const len = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += V.dist(p[i], p[i - 1]); return l; };
  const A = rows.reduce((q, r) => q + len(r), 0) / rows.length, B = rows[0].reduce((q, _, i) => q + len(rows.map((r) => r[Math.min(i, r.length - 1)])), 0) / rows[0].length;
  const na = Math.max(4, Math.round(A / cell)), nb = Math.max(4, Math.round(B / cell)), wide = rows.map((r) => spline(closed ? [...r, r[0]] : r, na)), P = new Float64Array((closed ? na : na + 1) * (nb + 1) * 3);
  for (let i = 0; i < (closed ? na : na + 1); i++) spline(wide.map((r) => r[i]), nb).forEach((p, j) => P.set(p, (i + (closed ? na : na + 1) * j) * 3));
  const L = lattice(P, na, nb, A, B, closed);
  L.place = (u, v) => [u * A, v * B];
  return L;
}

/* ------------------------------------------------------------------------------------------ the sheet */

const along = (list, t) => { if (typeof list === 'number') return list; const u = t * (list.length - 1), i = Math.min(list.length - 2, Math.floor(u)); return list.length === 1 ? list[0] : list[i] + (list[i + 1] - list[i]) * (u - i); };
/** Conjugate gradients on the five point grid: (L + e) x = b, `ok` marks the nodes of the sheet. */
function solve(b, ok, na, nb, ma, closed, e, wa, wb, rounds = 400) {
  const n = b.length, x = new Float64Array(n), r = Float64Array.from(b), D = new Float64Array(n), p = new Float64Array(n), q = new Float64Array(n);
  const right = (i, j) => (i + 1 < ma ? i + 1 + ma * j : closed ? ma * j : -1);
  const mul = (s, o) => {
    for (let k = 0; k < n; k++) o[k] = e * s[k];
    for (let j = 0; j <= nb; j++) for (let i = 0; i < ma; i++) {
      const k = i + ma * j; if (!ok[k]) continue;
      const a = right(i, j), c = j < nb ? k + ma : -1;
      if (a >= 0 && ok[a]) { const d = wa[k] * (s[k] - s[a]); o[k] += d; o[a] -= d; }
      if (c >= 0 && ok[c]) { const d = wb[k] * (s[k] - s[c]); o[k] += d; o[c] -= d; }
    }
  };
  D.fill(e);
  for (let j = 0; j <= nb; j++) for (let i = 0; i < ma; i++) { const k = i + ma * j; if (!ok[k]) continue; const a = right(i, j), c = j < nb ? k + ma : -1; if (a >= 0 && ok[a]) { D[k] += wa[k]; D[a] += wa[k]; } if (c >= 0 && ok[c]) { D[k] += wb[k]; D[c] += wb[k]; } }
  let rz = 0, r0 = 0;
  for (let k = 0; k < n; k++) { p[k] = r[k] / D[k]; rz += r[k] * p[k]; r0 += r[k] * r[k]; }
  if (r0 < 1e-20) return x;
  for (let it = 0; it < rounds; it++) {
    mul(p, q);
    let pq = 0; for (let k = 0; k < n; k++) pq += p[k] * q[k];
    const al = rz / pq; let rr = 0, z2 = 0;
    for (let k = 0; k < n; k++) { x[k] += al * p[k]; r[k] -= al * q[k]; rr += r[k] * r[k]; z2 += r[k] * r[k] / D[k]; }
    if (rr < 1e-8 * r0) break;
    const be = z2 / rz; rz = z2;
    for (let k = 0; k < n; k++) p[k] = r[k] / D[k] + be * p[k];
  }
  return x;
}

/**
 * Lay a cloth on a base.
 *
 * A point of a line is `[px, py]` (a pixel of the photograph) or `{ t: degrees, y: height }` on a wrap or `{ u, v }` (0..1) on a net,
 * or `{ px, in }` with another photograph, or `{ xyz }` (the place nearest to a point in space, on a wrap).
 * Lines: `{ lap: points, h, over, up, ends }` | `{ ridge: points, h, w }` | `{ dart: points, h, w }`; numbers may be lists spread
 * along the line. `h` metres of height (default 0.022 for a lap), `over` how far the lip hangs over the next plane (0.008),
 * `up` which side of the line is the upper sheet, as a direction in the picture (default [0, -1]: above it), `ends` metres over
 * which the fold comes up and dies out at its two ends (0 where it runs out over a hem or round the body), `inside` when the photograph
 * shows the inner side of the cloth there (a curtain behind the legs), or the degrees of the wrap between which it does: `[185, 260]`.
 * @param {object} base wrap() or net()
 * @param {{photo?: object, lines: object[], top?: any[], bottom?: any[], step?: number, spread?: number, half?: number|Function, against?: Function, clear?: number, rounds?: number, hem?: {bottom?: object, top?: object}, warp?: Function}} o
 *   `top`/`bottom` the free edges of a wrap; `spread` metres after which a plane forgets its fold; `half` half the thickness;
 *   `against` the body it must not sink into; `hem`: `{ r, turn }` radius and degrees of the turned edge (lists along the edge, `turn` also a function of the point), `out` false turns it in
 */
export function mantle(base, o) {
  const { step = 0.003, spread = 0.09, half = 0.0045, against = null, clear = 0.001, rounds = 4, hem = {} } = o, { A, B, closed } = base;
  const na = Math.round(A / step), nb = Math.round(B / step), ma = closed ? na : na + 1, ga = A / na, gb = B / nb, N = ma * (nb + 1), cams = new Map(), e = [];
  const place = (p, cam = o.photo, inside = false) => {
    if (p.px) return place(p.px, p.in);
    if (p.xyz) return base.under(p.xyz);
    if (!Array.isArray(p)) return p.t != null ? base.place(p.t, p.y) : base.place(p.u, p.v);
    const seen = cams.get(cam) || cams.set(cam, {}).get(cam), i = String(inside);
    return (seen[i] || (seen[i] = lookup(base, cam, inside)))(p[0], p[1]);
  };
  // a drawn line on the cloth: about one point a step, with its length so far
  const trace = (pts, cam, loop = false, inside = false) => {
    let q = pts.map((p) => place(p, cam, inside));
    if (closed) for (let i = 1; i < q.length; i++) { const d = q[i][0] - q[i - 1][0]; if (d > A / 2) q[i] = [q[i][0] - A * Math.round(d / A), q[i][1]]; else if (d < -A / 2) q[i] = [q[i][0] + A * Math.round(-d / A), q[i][1]]; }
    if (loop) q = [...q, [q[0][0] + A, q[0][1]]];
    let l = 0; for (let i = 1; i < q.length; i++) l += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    const s = q.length < 2 ? q : spline(q, Math.max(2, Math.ceil(l / step / 0.8))), out = [];
    let c = 0;
    s.forEach((p, i) => { if (i) { base.eval(p[0], p[1], e); c += Math.hypot((p[0] - s[i - 1][0]) * e[6], (p[1] - s[i - 1][1]) * e[7]); } out.push([p[0], p[1], c]); });
    out.len = c;
    return out;
  };
  /** Nodes within `w` cells of a line: what(node, distance in cells, side, foot, share of the length). */
  const beside = (line, w, what) => {
    const best = new Map(), n = line.length - 1;
    for (let s = 0; s < n; s++) {
      const x0 = line[s][0] / ga, y0 = line[s][1] / gb, x1 = line[s + 1][0] / ga, y1 = line[s + 1][1] / gb, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-12;
      for (let j = Math.max(0, Math.ceil(Math.min(y0, y1) - w)); j <= Math.min(nb, Math.floor(Math.max(y0, y1) + w)); j++) for (let i = Math.ceil(Math.min(x0, x1) - w); i <= Math.floor(Math.max(x0, x1) + w); i++) {
        if (!closed && (i < 0 || i > na)) continue;
        const raw = ((i - x0) * dx + (j - y0) * dy) / l2, t = Math.max(0, Math.min(1, raw)), ex = i - x0 - t * dx, ey = j - y0 - t * dy, d = Math.hypot(ex, ey);
        if (d > w) continue;
        const k = (closed ? ((i % na) + na) % na : i) + ma * j, had = best.get(k);
        if (had && had[0] <= d) continue;
        best.set(k, [d, ex * dy - ey * dx, (x0 + t * dx - i) * ga, (y0 + t * dy - j) * gb, (line[s][2] + t * (line[s + 1][2] - line[s][2])) / (line.len || 1), (s === 0 && raw < 0) || (s === n - 1 && raw > 1), dx, dy]);
      }
    }
    for (const [k, v] of best) what(k, v);
    return best;
  };

  // the free edges: which nodes belong to the sheet, and the nodes beside an edge drawn onto it
  const ok = new Uint8Array(N).fill(1), rim = new Int8Array(N), da = new Float64Array(N), db = new Float64Array(N), chains = {};
  for (const [name, sign] of [['top', 1], ['bottom', -1]]) {
    if (!o[name]) continue;
    const line = trace(o[name], o.photo, closed);
    const cross = Array.from({ length: ma }, () => []);
    for (let s = 0; s + 1 < line.length; s++) {
      const x0 = line[s][0] / ga, x1 = line[s + 1][0] / ga, lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      for (let i = Math.ceil(lo); i < hi; i++) { if (!closed && (i < 0 || i > na)) continue; cross[closed ? ((i % na) + na) % na : i].push((line[s][1] + (i - x0) / (x1 - x0) * (line[s + 1][1] - line[s][1])) / gb); }
    }
    const out = new Uint8Array(N);
    for (let i = 0; i < ma; i++) for (let j = 0; j <= nb; j++) { let c = 0; for (const y of cross[i]) if (sign > 0 ? y <= j : y > j) c++; if (!(c & 1)) out[i + ma * j] = 1; }
    const list = [], near = beside(line, 1.5, () => {}), next = (k, q) => { const i = k % ma, j = (k - i) / ma; return q === 0 ? (i + 1 < ma ? k + 1 : closed ? k + 1 - ma : -1) : q === 1 ? (i > 0 ? k - 1 : closed ? k - 1 + ma : -1) : q === 2 ? (j < nb ? k + ma : -1) : j > 0 ? k - ma : -1; };
    for (const [k, v] of near) {
      let cut = false; for (let q = 0; q < 4; q++) { const m = next(k, q); if (m >= 0 && out[m] !== out[k]) cut = true; }
      if (!cut || v[0] > 0.72) continue;
      out[k] = 0; rim[k] = sign; da[k] = v[2]; db[k] = v[3]; list.push([k, v[4]]);
    }
    for (let k = 0; k < N; k++) if (out[k]) ok[k] = 0;
    chains[name] = { list: list.sort((p, q) => p[1] - q[1]), line };
  }

  // metres of surface a cell covers, and from them how strongly neighbours hold together
  const sa = new Float32Array(N), sb = new Float32Array(N), wa = new Float64Array(N), wb = new Float64Array(N);
  for (let j = 0; j <= nb; j++) for (let i = 0; i < ma; i++) { const k = i + ma * j; base.eval(i * ga, j * gb, e); sa[k] = Math.max(0.2, e[6]); sb[k] = Math.max(0.2, e[7]); const q = sb[k] * gb / (sa[k] * ga); wa[k] = Math.max(0.1, Math.min(10, q)); wb[k] = 1 / wa[k]; }

  // the lines
  const Jh = [new Float64Array(N), new Float64Array(N)], Ja = [new Float64Array(N), new Float64Array(N)], Jb = [new Float64Array(N), new Float64Array(N)], plus = new Float64Array(N), snap = new Float32Array(N).fill(9), traced = [], hi = [], lo = [], own = new Int32Array(N), wall = [new Uint8Array(N), new Uint8Array(N)];
  let count = 0;
  for (const ln of o.lines) {
    const id = ++count, pts = ln.lap || ln.ridge || ln.dart, cam = ln.in || o.photo, line = trace(pts, cam, false, ln.inside), ends = ln.ends || [0.03, 0.03], L = line.len, up = ln.up || [0, -1];
    if (!(L > 0)) continue;
    traced.push({ kind: ln.lap ? 'lap' : ln.ridge ? 'ridge' : 'dart', line });
    const fade = (t) => (ends[0] ? smoothstep(0, ends[0], t * L) : 1) * (ends[1] ? smoothstep(0, ends[1], (1 - t) * L) : 1);
    // which side is the upper one: from the drawing at the middle of the line
    const m = pts.length >> 1, p0 = pts[Math.max(0, m - 1)], p1 = pts[Math.min(pts.length - 1, m)], q0 = Array.isArray(p0) ? p0 : place(p0), q1 = Array.isArray(p1) ? p1 : place(p1), turn = (up[0] * (q1[1] - q0[1]) - up[1] * (q1[0] - q0[0])) >= 0 ? 1 : -1;
    if (ln.lap) {
      const h = ln.h ?? 0.022, over = ln.over ?? 0.008, near = beside(line, 1.6, () => {}), cut = new Set();
      const J = (k, m, a) => {                                       // the edge from node k to its neighbour m
        const v = near.get(k), w = near.get(m);
        if (!v || !w || v[5] || w[5] || (v[1] >= 0) === (w[1] >= 0)) return;
        cut.add(k).add(m); wall[a][k] = 1;
        const t = (v[4] + w[4]) / 2, q = fade(t), s = (v[1] >= 0 ? 1 : -1) * turn, H = along(h, t) * q, O = along(over, t) * Math.min(1, q * 1.5), l = Math.hypot(v[6] * ga * sa[k], v[7] * gb * sb[k]) || 1;
        Jh[a][k] += s * H;
        // from the upper side to the lower: the lip goes that way, the tuck the other
        const nx = -turn * v[7] * gb * sb[k] / l, ny = turn * v[6] * ga * sa[k] / l;
        Ja[a][k] += s * O * nx / sa[k]; Jb[a][k] += s * O * ny / sb[k];
      };
      for (const [k, v] of near) {
        const i = k % ma, j = (k - i) / ma;
        if (i + 1 < ma) J(k, k + 1, 0); else if (closed) J(k, k + 1 - ma, 0);
        if (j < nb) J(k, k + ma, 1);
      }
      for (const [k, v] of near) {
        const q = Math.min(1, fade(v[4]) * 3);
        if (!v[5] && v[0] < (cut.has(k) ? 1.05 : 0.5) && v[0] < snap[k] && !rim[k]) { snap[k] = v[0]; da[k] = v[2] * q; db[k] = v[3] * q; (v[1] * turn >= 0 ? hi : lo).push([k, v[4], id]); own[k] = id; }
      }
      // the lip is round and the plane below it comes out of a scoop: both as deep as the lap is high
      const big = Math.max(...[h].flat()), lip = ln.lip ?? 0.26, scoop = ln.scoop ?? 0.6;
      beside(line, (big * 1.2 + 0.01) / Math.min(ga, gb) * 1.2, (k, v) => {
        const t = v[4], H = along(h, t) * fade(t), d = own[k] === id ? 0 : Math.hypot(v[2] * sa[k], v[3] * sb[k]) * (v[5] ? 3 : 1);
        if (v[1] * turn >= 0) { const w = 0.4 * H + 0.004, u = 1 - d / w; if (u > 0) plus[k] -= lip * H * u * u; } else { const w = 1.2 * H + 0.008, u = 1 - d / w; if (u > 0) plus[k] -= scoop * H * u * u; }
      });
    } else {
      const w = ln.w ?? (ln.ridge ? 0.02 : 0.012), h = ln.h ?? (ln.ridge ? 0.012 : 0.01), wide = Array.isArray(w[0]) ? w : [w, w], most = Math.max(...wide.flat());
      beside(line, most / Math.min(ga, gb) * 1.3, (k, v) => {
        const s = v[1] >= 0 ? 1 : -1, side = s * turn > 0 ? 0 : 1, t = v[4], d = Math.hypot(v[2] * sa[k], v[3] * sb[k]) / along(wide[side], t);
        if (d >= 1) return;
        plus[k] += along(h, t) * fade(t) * (ln.ridge ? 0.5 + 0.5 * Math.cos(Math.PI * d) : -((1 - d) ** 1.6));
      });
    }
  }
  const rhs = (J) => { const b = new Float64Array(N); for (let j = 0; j <= nb; j++) for (let i = 0; i < ma; i++) { const k = i + ma * j; if (!ok[k]) continue; const a = i + 1 < ma ? k + 1 : closed ? k + 1 - ma : -1, c = j < nb ? k + ma : -1; if (a >= 0 && ok[a] && J[0][k]) { b[k] += wa[k] * J[0][k]; b[a] -= wa[k] * J[0][k]; } if (c >= 0 && ok[c] && J[1][k]) { b[k] += wb[k] * J[1][k]; b[c] -= wb[k] * J[1][k]; } } return b; };
  const H = solve(rhs(Jh), ok, na, nb, ma, closed, (step / spread) ** 2, wa, wb), g = (step / (o.pull ?? 0.014)) ** 2, Sa = solve(rhs(Ja), ok, na, nb, ma, closed, g, wa, wb), Sb = solve(rhs(Jb), ok, na, nb, ma, closed, g, wa, wb);

  // the sheet in space
  const P = new Float64Array(N * 3), Q = new Float32Array(N * 3), ring = (k, f) => { const i = k % ma, j = (k - i) / ma, a = i + 1 < ma ? k + 1 : closed ? k + 1 - ma : -1, c = i > 0 ? k - 1 : closed ? k - 1 + ma : -1; if (a >= 0 && ok[a]) f(a); if (c >= 0 && ok[c]) f(c); if (j < nb && ok[k + ma]) f(k + ma); if (j > 0 && ok[k - ma]) f(k - ma); };
  for (let j = 0; j <= nb; j++) for (let i = 0; i < ma; i++) {
    const k = i + ma * j; if (!ok[k]) continue;
    const a = i * ga + da[k] + Sa[k], b = j * gb + db[k] + Sb[k];
    base.eval(a, b, e);
    const h = H[k] + plus[k] + (o.warp ? o.warp(a, b, e) : 0);
    for (let c = 0; c < 3; c++) { P[k * 3 + c] = e[c] + e[3 + c] * h; Q[k * 3 + c] = e[3 + c]; }
  }
  // smoothing over the planes only: never across a lap, and the lips themselves are smoothed along their line
  const plane = (k, f) => { const i = k % ma, j = (k - i) / ma, a = i + 1 < ma ? k + 1 : closed ? k + 1 - ma : -1, c = i > 0 ? k - 1 : closed ? k - 1 + ma : -1; if (a >= 0 && ok[a] && !wall[0][k]) f(a); if (c >= 0 && ok[c] && !wall[0][c]) f(c); if (j < nb && ok[k + ma] && !wall[1][k]) f(k + ma); if (j > 0 && ok[k - ma] && !wall[1][k - ma]) f(k - ma); };
  const smooth = (times) => { for (let n = 0; n < times; n++) { const O = P.slice(); for (let k = 0; k < N; k++) { if (!ok[k] || own[k] || rim[k]) continue; let x = 0, y = 0, z = 0, c = 0; plane(k, (m) => { x += O[m * 3]; y += O[m * 3 + 1]; z += O[m * 3 + 2]; c++; }); if (c < 3) continue; P[k * 3] += 0.6 * (x / c - O[k * 3]); P[k * 3 + 1] += 0.6 * (y / c - O[k * 3 + 1]); P[k * 3 + 2] += 0.6 * (z / c - O[k * 3 + 2]); } } };
  const need = (typeof half === 'number' ? half : 0.0045) + clear, free = (R, k) => {
    for (let n = 0; n < 3; n++) {
      const x = R[k], y = R[k + 1], z = R[k + 2], d = against(x, y, z); if (d >= need) return;
      const q = 0.002, gx = against(x + q, y, z) - d, gy = against(x, y + q, z) - d, gz = against(x, y, z + q) - d, l = Math.hypot(gx, gy, gz) || 1, m = need - d;
      R[k] += gx / l * m; R[k + 1] += gy / l * m; R[k + 2] += gz / l * m;
    }
  };
  // the lips and the tucks of the laps run smooth along their lines
  for (const side of [hi, lo]) {
    const lines = new Map(); for (const q of side) if (own[q[0]] === q[2] && ok[q[0]]) { if (!lines.has(q[2])) lines.set(q[2], []); lines.get(q[2]).push(q); }
    for (const list of lines.values()) { list.sort((p, q) => p[1] - q[1]); for (let r = 0; r < 14; r++) { const O = list.map(([k]) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]); list.forEach(([k], i) => { if (!i || i === list.length - 1) return; for (let c = 0; c < 3; c++) P[k * 3 + c] = 0.4 * O[i][c] + 0.3 * (O[i - 1][c] + O[i + 1][c]); }); } }
  }
  // the free edges run smooth from node to node along the drawn line, not in the steps of the grid
  for (const { list } of Object.values(chains)) for (let r = 0; r < 3; r++) {
    const O = list.map(([k]) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]), n = list.length;
    list.forEach(([k], i) => { const a = O[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = O[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; for (let c = 0; c < 3; c++) P[k * 3 + c] = 0.5 * O[i][c] + 0.25 * (a[c] + b[c]); });
  }
  smooth(rounds);
  if (against) for (let k = 0; k < N; k++) if (ok[k]) free(P, k * 3);

  // the triangles, and the turned edges
  const id = new Int32Array(N).fill(-1), pos = [], idx = [];
  for (let k = 0; k < N; k++) if (ok[k]) { id[k] = pos.length / 3; pos.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); }
  for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) {
    const q = [i + ma * j, (i + 1) % (closed ? na : na + 1) + ma * j, (i + 1) % (closed ? na : na + 1) + ma * (j + 1), i + ma * (j + 1)], v = q.filter((k) => ok[k]);
    if (v.length < 3 || v.every((k) => rim[k])) continue;
    const s = v.map((k) => id[k]);
    if (s.length === 3) idx.push(s[0], s[1], s[2]);
    else { const d = (x, y) => Math.hypot(pos[s[x] * 3] - pos[s[y] * 3], pos[s[x] * 3 + 1] - pos[s[y] * 3 + 1], pos[s[x] * 3 + 2] - pos[s[y] * 3 + 2]); if (d(0, 2) <= d(1, 3)) idx.push(s[0], s[1], s[2], s[0], s[2], s[3]); else idx.push(s[0], s[1], s[3], s[1], s[2], s[3]); }
  }
  for (const [name, h] of Object.entries(hem)) {
    const chain = chains[name] && chains[name].list; if (!chain || chain.length < 4) continue;
    const n = chain.length, E = chain.map(([k]) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]), T = chain.map(([, t]) => t), wrapAt = (i) => (closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i)));
    // out of the sheet over its edge, and away from the body
    let D = chain.map(([k], i) => { let c = [0, 0, 0], m = 0; const seen = new Set([k]); let rank = [k]; for (let r = 0; r < 3; r++) { const nx = []; for (const q of rank) ring(q, (z) => { if (!seen.has(z)) { seen.add(z); nx.push(z); if (!rim[z]) { c = [c[0] + P[z * 3], c[1] + P[z * 3 + 1], c[2] + P[z * 3 + 2]]; m++; } } }); rank = nx; } return m ? V.sub(E[i], V.mul(c, 1 / m)) : [0, -1e-3, 0]; });
    let M = chain.map(([k]) => [Q[k * 3], Q[k * 3 + 1], Q[k * 3 + 2]]);
    for (let r = 0; r < 4; r++) { D = D.map((d, i) => V.norm(V.add(V.mul(V.norm(d), 2), V.add(V.norm(D[wrapAt(i - 1)]), V.norm(D[wrapAt(i + 1)]))))); M = M.map((d, i) => V.norm(V.add(V.mul(d, 2), V.add(M[wrapAt(i - 1)], M[wrapAt(i + 1)])))); }
    const rowsN = 9; let prev = chain.map(([k]) => id[k]);
    for (let q = 1; q <= rowsN; q++) {
      const row = [];
      for (let i = 0; i < n; i++) {
        const t = T[i], r = along(h.r ?? 0.008, t), phi = (typeof h.turn === 'function' ? h.turn(E[i]) : along(h.turn ?? 150, t)) * RAD * q / rowsN, tang = V.norm(V.sub(E[wrapAt(i + 1)], E[wrapAt(i - 1)])), d = V.norm(V.sub(D[i], V.mul(tang, V.dot(D[i], tang)))), w = V.norm(V.sub(M[i], V.mul(d, V.dot(M[i], d)))), s = h.out === false ? -1 : 1;
        const p = V.add(E[i], V.add(V.mul(d, r * Math.sin(phi)), V.mul(w, s * r * (1 - Math.cos(phi)))));
        if (against) free(p, 0);
        row.push(pos.length / 3); pos.push(...p);
      }
      for (let i = 0; i + (closed ? 0 : 1) < n; i++) { const m = wrapAt(i + 1); if (V.dist(E[i], E[m]) > 0.04) continue; idx.push(prev[i], prev[m], row[m], prev[i], row[m], row[i]); }
      prev = row;
    }
  }
  const mesh = { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
  if (typeof half === 'function') { mesh.r = new Float32Array(mesh.pos.length / 3); for (let i = 0; i < mesh.r.length; i++) mesh.r[i] = half(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); }
  const field = shell(mesh, typeof half === 'number' ? half : 0.0045);
  return { mesh, field, traced, base, place };
}

/**
 * Folds for a side no photograph shows: a few unequal laps that fall from where the cloth is held, lean a little, split and
 * die out. Never even flutes: the widths go one to three, no two lines are parallel, some start half way down.
 * @param {{t: number[], y: number[], n: number, seed: number, h?: number, lean?: number, spread?: number, break?: number}} o `t` degrees and `y`
 *   heights the folds fill (top first), `n` main folds, `h` the height of the deepest, `lean` degrees they drift on their way down,
 *   `spread` how much wider they stand at the foot than at the top, `break` metres above the foot where the cloth buckles on the ground (0: it hangs free)
 */
export function fall({ t: [t0, t1], y: [y0, y1], n, seed, h = 0.026, lean = 0, spread = 1.5, break: buckle = 0 }) {
  const w = [], out = [], rnd = (i, j) => hash(i * 7 + 3, j * 13 + 1, seed), mid = (t0 + t1) / 2;
  for (let i = 0; i <= n; i++) w.push(0.5 + 1.1 * rnd(i, 1) ** 1.5 + (i % 2 ? 0.35 : 0));
  const sum = w.reduce((a, b) => a + b, 0);
  let c = 0;
  for (let i = 0; i < n; i++) {
    c += w[i] / sum;
    const start = rnd(i, 2) < 0.4 ? 0.18 + 0.3 * rnd(i, 3) : 0.04 * rnd(i, 3), end = rnd(i, 4) < 0.35 ? 0.62 + 0.25 * rnd(i, 5) : 1, foot = t0 + (t1 - t0) * c, head = mid + (foot - mid) / spread - lean, side = foot < mid ? 1 : -1, sway = (rnd(i, 6) - 0.5) * 14, H = h * (0.45 + 0.55 * rnd(i, 7)), pts = [];
    for (let q = 0; q <= 6; q++) { const s = start + (end - start) * q / 6, b = buckle && end === 1 && q === 6 ? side * 5 : 0; pts.push({ t: head + (foot - head) * s ** 0.8 + sway * Math.sin(Math.PI * s) + b, y: y0 + (y1 - y0) * s }); }
    out.push({ lap: pts, h: [start > 0.1 ? 0 : 0.35 * H, 0.6 * H, 0.9 * H, H, H, 0.9 * H, end < 1 ? 0 : 0.8 * H], up: [rnd(i, 8) < 0.75 ? side : -side, 0], ends: [0, 0] });
    if (rnd(i, 9) < 0.45) {                                          // it splits: a short fold leaves it on the open side
      const s0 = start + (end - start) * (0.3 + 0.2 * rnd(i, 10)), at = (s) => head + (foot - head) * s ** 0.8 + sway * Math.sin(Math.PI * s), d = (rnd(i, 11) < 0.5 ? -1 : 1) * (t1 - t0) / n * 0.42;
      out.push({ lap: [0, 0.3, 0.65, 1].map((q) => { const s = s0 + (1 - s0) * 0.75 * q; return { t: at(s) + d * q ** 0.7, y: y0 + (y1 - y0) * s }; }), h: [0, 0.5 * H, 0.55 * H, 0], up: [Math.sign(d), 0], ends: [0, 0] });
    }
  }
  return out;
}
