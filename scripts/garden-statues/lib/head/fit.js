/**
 * Bending the master to a person. The marks on a photograph (named corners of the net, lines along named rows, the outline) are few and flat; what lies
 * between and behind them is filled in by the most likely smooth bend: a Gaussian process over the master (a field of displacements, large and slow for bone,
 * small and quick for the soft parts, the same on both halves of the face but for a small rest), conditioned on the marks. The camera of every photograph is
 * found in the same reckoning: the one under which the bend that is left over is the least.
 */
import { axes } from './tools.js';
import { subdivide } from './net.js';

const SCALES = [[95, 6], [45, 4.5], [20, 2.4], [9, 1.1]], SIDE = 0.22;       // reach and size in mm; share of what may differ left and right
/** Covariance of the bend at a and b: [same axis, x of the mirror, y and z of the mirror]. */
function cov(a, b, side) {
  const dx = a[0] - b[0], mx = a[0] + b[0], dy = a[1] - b[1], dz = a[2] - b[2], r = dy * dy + dz * dz, d2 = dx * dx + r, m2 = mx * mx + r; let k = 0, m = 0;
  for (const [l, s] of SCALES) { const q = 0.5 / (l * l), v = s * s; k += v * Math.exp(-d2 * q); m += v * Math.exp(-m2 * q); }
  return [k * (0.5 + side), 0.5 * m];
}

/** Camera of a photograph: turn of the head in degrees, pixels to a millimetre, the pixel of the origin of the head. */
export function lens(p) {
  const R = axes(p.yaw, p.pitch, p.roll), D = p.dist || 3200;
  return { ...p, R, project(x, y, z, q = [0, 0, 0]) { const d = R[2][0] * x + R[2][1] * y + R[2][2] * z, f = p.s / (1 - d / D); q[0] = p.x + f * (R[0][0] * x + R[0][1] * y + R[0][2] * z); q[1] = p.y - f * (R[1][0] * x + R[1][1] * y + R[1][2] * z); q[2] = D - d; return q; } };
}
const jac = (cam, p) => { const h = 0.5, a = cam.project(...p); return [0, 1, 2].map((c) => { const q = p.slice(); q[c] += h; const b = cam.project(...q); return [(b[0] - a[0]) / h, (b[1] - a[1]) / h]; }); };

function cholesky(A, n) { for (let j = 0; j < n; j++) { let s = A[j * n + j]; for (let k = 0; k < j; k++) s -= A[j * n + k] ** 2; const d = Math.sqrt(Math.max(1e-12, s)); A[j * n + j] = d; for (let i = j + 1; i < n; i++) { let t = A[i * n + j]; for (let k = 0; k < j; k++) t -= A[i * n + k] * A[j * n + k]; A[i * n + j] = t / d; } } return A; }
const forward = (L, n, b) => { const x = Float64Array.from(b); for (let i = 0; i < n; i++) { let s = x[i]; for (let k = 0; k < i; k++) s -= L[i * n + k] * x[k]; x[i] = s / L[i * n + i]; } return x; };
const backward = (L, n, b) => { const x = Float64Array.from(b); for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let k = i + 1; k < n; k++) s -= L[k * n + i] * x[k]; x[i] = s / L[i * n + i]; } return x; };

/** `e1.1-7~` -> the corners e1.1~ ... e1.7~; plain names stay. */
export const names = (s) => { const m = /^(.*?)(\d+)-(\d+)(\.\d+)?(~?)$/.exec(s); if (!m) return [s]; const out = [], a = +m[2], b = +m[3]; for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) out.push(`${m[1]}${i}${m[4] || ''}${m[5]}`); return out; };

/**
 * @param {object} M the master  @param {object[]} photos `{ pose: { yaw, pitch, roll, s, x, y }, marks: { name: [px, py, sigma?] }, lines: { 'e1.1-7': [[px, py], ...] }, outline: { jaw | head | skull | neck | hair: [[[px, py], ...]] }, under, sigma }`; a `hair` line runs round
 *   the hair and the skull is fitted `under` mm inside it (12), give or take `loose` mm (7), for nobody knows how thick the hair is: what is left up to the line `hair.reach` finds again for `mass` and the locks
 * @param {{ push?: Object<string, number[]>, rounds?: number, rest?: Float64Array }} o `push`: known displacements in mm (null = free), `rest`: where the bend is measured (the master with its mouth open)
 */
export function fit(M, photos, { push = {}, rounds = 6, rest = M.pos, side = SIDE, log = console.log } = {}) {
  const at = (i) => [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]], base = (i) => [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]], id = (n) => { if (!(n in M.id)) throw new Error(`no corner ${n}`); return M.id[n]; };
  const fineRest = subdivide({ ...M, pos: Float64Array.from(rest) }, 2).pos, fineBase = subdivide(M, 2).pos;
  // which part a point of the surface belongs to: 0 face down to the edge of the jaw, 1 skull, 2 neck
  const PART = M.name.map((n) => (/^c[1-9]/.test(n) || /^g1\d\.(7|8|9|10)~?$/.test(n) ? 2 : /^g1\d/.test(n) ? 1 : 0)), part = (() => { const w = subdivide({ ...M, pos: Float64Array.from(PART.flatMap((v) => [v === 0 ? 1 : 0, v === 1 ? 1 : 0, v === 2 ? 1 : 0])) }, 2).pos, o = new Uint8Array(w.length / 3); for (let i = 0; i < o.length; i++) o[i] = w[i * 3] > 0.5 ? 0 : w[i * 3 + 1] > 0.5 ? 1 : 2; return o; })();
  let poses = photos.map((p) => ({ dist: p.dist, ...p.pose })), obs = [], alpha = null, J = [];
  const field = (x) => { const d = [0, 0, 0]; for (let i = 0; i < obs.length; i++) { const [k, m] = cov(x, obs[i].x, side), a = alpha[i], j = J[i]; d[0] += a * j[0] * (k - m); d[1] += a * j[1] * (k + m); d[2] += a * j[2] * (k + m); } return d; };
  const known = Object.entries(push).flatMap(([n, d]) => names(n).flatMap((nn) => d.map((v, c) => (v === null ? null : { x: at(id(nn)), b: base(id(nn)), axis: c, want: v, s: d.soft || 0.6 })).filter(Boolean)));
  for (let round = 0; round < rounds; round++) {
    // where every observed point is now
    const now = alpha ? (x, b) => { const d = field(x); return b.map((v, c) => v + d[c]); } : (x, b) => b, next = [];
    photos.forEach((ph, k) => {
      const cam = lens(poses[k]), sg = ph.sigma || 1.5;
      for (const [n, p] of Object.entries(ph.marks || {})) { const own = n[0] === '@' ? n.slice(1).split(',').map(Number) : null, i = own ? 0 : id(n), x = own || at(i), b = own || base(i), q = now(x, b); for (const c of [0, 1]) next.push({ k, x, b, q, n: c ? [0, 1] : [1, 0], p: [p[0], p[1]], s: p[2] || sg, name: n }); }
      for (const [n, line] of Object.entries(ph.lines || {})) for (const nn of names(n)) {
        const i = id(nn), x = at(i), b = base(i), q = now(x, b), s = cam.project(...q); let best = 1e9, hit = null;
        for (let j = 0; j + 1 < line.length; j++) { const [ax, ay] = line[j], ux = line[j + 1][0] - ax, uy = line[j + 1][1] - ay, l = ux * ux + uy * uy, t = Math.max(0, Math.min(1, ((s[0] - ax) * ux + (s[1] - ay) * uy) / l)), px = ax + t * ux, py = ay + t * uy, d = Math.hypot(px - s[0], py - s[1]); if (d < best) { best = d; const m = Math.sqrt(l); hit = { p: [px, py], n: [-uy / m, ux / m], end: (t === 0 && j === 0) || (t === 1 && j === line.length - 2) }; } }
        if (!(hit.end && best > 4 * sg)) next.push({ k, x, b, q, n: hit.n, p: hit.p, s: sg });
      }
      if (round > 1 && ph.outline) {
        const N = fineRest.length / 3, P = new Float64Array(N * 2), t = [0, 0, 0], Q = new Float64Array(N * 3); for (let i = 0; i < N; i++) { const q = now([fineRest[i * 3], fineRest[i * 3 + 1], fineRest[i * 3 + 2]], [fineBase[i * 3], fineBase[i * 3 + 1], fineBase[i * 3 + 2]]); Q.set(q, i * 3); cam.project(...q, t); P[i * 2] = t[0]; P[i * 2 + 1] = t[1]; }
        const mid = cam.project(0, -20, 0);
        for (const [kind, line] of Object.entries(ph.outline).flatMap(([k, l]) => l.map((q) => [k.replace(/\d+$/, ''), q]))) for (let j = 0; j + 1 < line.length; j++) {
          const ok = { jaw: [1, 0, 0], head: [1, 1, 0], skull: [0, 1, 0], neck: [0, 0, 1], hair: [0, 1, 0] }[kind], sunk = kind === 'hair' ? (ph.under ?? 12) * cam.s : 0;
          const [ax, ay] = line[j], ux = line[j + 1][0] - ax, uy = line[j + 1][1] - ay, l = Math.hypot(ux, uy), m = Math.max(1, Math.round(l / (14 * cam.s / 3.6)));
          let n = [-uy / l, ux / l]; const way = line.flip ? -1 : 1; if ((n[0] * (ax - mid[0]) + n[1] * (ay - mid[1])) * way < 0) n = n.map((v) => -v);
          for (let h = 0; h < m; h++) { const f = (h + 0.5) / m, p = [ax + ux * f - n[0] * sunk, ay + uy * f - n[1] * sunk]; let top = -1e9, w = -1; for (let i = 0; i < N; i++) { if (!ok[part[i]]) continue; const dx = P[i * 2] - p[0], dy = P[i * 2 + 1] - p[1]; if (Math.abs(dx * n[1] - dy * n[0]) > 0.9 * cam.s) continue; const g = dx * n[0] + dy * n[1]; if (g > top && g < 30 * cam.s && g > -40 * cam.s) { top = g; w = i; } } if (w >= 0) next.push({ k, x: [fineRest[w * 3], fineRest[w * 3 + 1], fineRest[w * 3 + 2]], b: [fineBase[w * 3], fineBase[w * 3 + 1], fineBase[w * 3 + 2]], q: [Q[w * 3], Q[w * 3 + 1], Q[w * 3 + 2]], n, p, s: 1.6 * sg, hair: kind === 'hair' }); }
        }
        // the thickness of the hair is one unknown, not one for every point of the line: all points together weigh as much as three measured to `loose` mm
        const h = next.filter((o) => o.hair && o.k === k); for (const o of h) o.s = Math.max(o.s, (ph.loose ?? 7) * cam.s * Math.sqrt(h.length / 3));
      }
    });
    // the cameras: least bend left over, with the covariance of this round
    const all = [...next, ...known], n = all.length, q3 = [0, 0, 0];
    const rows = () => all.map((o) => { if (o.axis !== undefined) return [0, 1, 2].map((c) => (c === o.axis ? 1 : 0)); const j = jac(lens(poses[o.k]), o.q); return j.map((v) => v[0] * o.n[0] + v[1] * o.n[1]); });
    let Jn = rows(), L = null;
    const factor = () => { const C = new Float64Array(n * n); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { const [k, m] = cov(all[i].x, all[j].x, side), a = Jn[i], b = Jn[j]; C[i * n + j] = a[0] * b[0] * (k - m) + (a[1] * b[1] + a[2] * b[2]) * (k + m) + (i === j ? all[i].s ** 2 : 0); } L = cholesky(C, n); };
    // the miss of the unbent master, taken along the bend already found
    const miss = (P) => all.map((o, i) => { if (o.axis !== undefined) return o.want; const cam = lens(P[o.k]), s = cam.project(...o.q, q3), j = Jn[i]; return (o.p[0] - s[0]) * o.n[0] + (o.p[1] - s[1]) * o.n[1] + j[0] * (o.q[0] - o.b[0]) + j[1] * (o.q[1] - o.b[1]) + j[2] * (o.q[2] - o.b[2]); });
    factor();
    for (let it = 0; it < 5; it++) {
      const ph0 = photos[0], r0 = forward(L, n, miss(poses)), keys = ['yaw', 'pitch', 'roll', 's', 'x', 'y'], step = [0.5, 0.5, 0.5, 0.02, 1, 1], soft = [4, 4, 3, 0.03 * poses[0].s / 3.6, 1e3, 1e3], wide = [15, 10, 10, 0.5, 1e3, 1e3], cols = [];
      photos.forEach((ph, k) => keys.forEach((key, c) => { if (ph.fixed && ph.fixed.includes(key)) return; const P = poses.map((p, i) => (i === k ? { ...p, [key]: p[key] + step[c] } : p)), r = forward(L, n, miss(P)); cols.push({ k, key, h: step[c], pr: (poses[k][key] - ph.pose[key]) / (k ? wide : soft)[c], w: step[c] / (k ? wide : soft)[c], d: r.map((v, i) => v - r0[i]) }); }));
      const m = cols.length, A = new Float64Array(m * m), b = new Float64Array(m);
      for (let i = 0; i < m; i++) { for (let j = 0; j < m; j++) { let s = 0; for (let e = 0; e < n; e++) s += cols[i].d[e] * cols[j].d[e]; A[i * m + j] = s + (i === j ? cols[i].w ** 2 + 1e-9 : 0); } let s = 0; for (let e = 0; e < n; e++) s -= cols[i].d[e] * r0[e]; b[i] = s - cols[i].w * cols[i].pr; }
      const G = cholesky(A, m), x = backward(G, m, forward(G, m, b)); cols.forEach((c, i) => { poses[c.k] = { ...poses[c.k], [c.key]: poses[c.k][c.key] + Math.max(-8, Math.min(8, x[i])) * c.h }; });
    }
    Jn = rows(); factor();
    const y = miss(poses); alpha = backward(L, n, forward(L, n, y)); obs = all; J = Jn;
    if (round === rounds - 1) {
      // how far every mark is missed, in millimetres on the head: an enlargement has no say in it
      let e = 0, c = 0; const worst = []; all.forEach((o) => { if (o.axis !== undefined) return; const d = field(o.x), s = lens(poses[o.k]).project(...o.b.map((v, i) => v + d[i])), g = Math.abs((o.p[0] - s[0]) * o.n[0] + (o.p[1] - s[1]) * o.n[1]) / poses[o.k].s; if (o.s > 4 * (photos[o.k].sigma || 1.5)) return; e += g * g; c++; if (o.name && g > Math.max(2, 2 * o.s / poses[o.k].s)) worst.push(`${o.name}${o.k ? ` of photo ${o.k}` : ''} ${g.toFixed(1)}`); });
      let bend = 0; for (let i = 0; i < M.name.length; i++) bend += Math.hypot(...field(at(i)));
      log(`fit: ${n} marks, missed by ${Math.sqrt(e / c).toFixed(2)} mm, mean bend ${(bend / M.name.length).toFixed(1)} mm; ${poses.map((p) => `yaw ${p.yaw.toFixed(1)} pitch ${p.pitch.toFixed(1)} roll ${p.roll.toFixed(1)} s ${p.s.toFixed(3)} at ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' | ')}${worst.length ? `; FAR OFF (mm): ${worst.join(', ')}` : ''}`);
    }
  }
  const pos = new Float64Array(M.pos.length); for (let i = 0; i < M.name.length; i++) { const d = field(at(i)); for (let c = 0; c < 3; c++) pos[i * 3 + c] = M.pos[i * 3 + c] + d[c]; }
  M.name.forEach((nm, i) => { if (!nm.endsWith('~')) return; });
  return { pos, field, cams: poses.map(lens), poses };
}
