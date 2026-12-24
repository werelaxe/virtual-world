/**
 * A soft hat on a head: a beret, a cap, a turban, a hood. One skin of cloth seen from the middle of the head, so front, sides and back are one piece (cushions drawn on one photograph look like a sack or a helmet from the side).
 *
 *   hat(o, { edge, puff, outlines, folds }) -> a closed mesh in mm of the head, for the parts `hair(o)` returns: `out.push([hat(o, { ... }), 0.002])`; `o.hat` keeps it with `.photo(k)(x, y)`, the direction `[az, el]` a pixel shows
 *
 * Directions `[az, el]` are degrees from `mid` (az + to the figure's left, el up).
 *  - `edge` `[[az, el], ...]` from -180 to 180: where the cloth meets the head. A flap that hangs beside the face is an edge that drops steeply.
 *  - `puff` `[[az, [el, mm], [el, mm], ...], ...]`: how thick the hat stands off the skull, by columns; guess it, the outlines correct it.
 *  - `outlines` `[{ photo, on: [[x, y], ...] }]`: the outline of the hat in every photograph that shows it (marked pixels). The puff is bent, as smoothly as `stiff` allows, until every line of sight just touches it. Two photographs tell the depth.
 *  - `folds` `[{ on: [[x, y], ...] | az: [[az, el], ...], photo, h, w, keen, ends }]`: `h` mm a ridge, minus a furrow, `w` mm its half width, `keen` < 1 the share of it on the left of the line (a pleat that lies over on one side), drawn on a photograph or by directions.
 *  - `roll` mm the round of the edge; `uneven` mm.
 */
import { normals } from './net.js';
import { globe } from './solid.js';
import { noise3 } from '../../../horse-tamers/lib/sdf.js';
const RAD = Math.PI / 180, STEP = 15, NA = 360 / STEP, NE = 180 / STEP + 1;
const B = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
const dirOf = (az, el) => { const a = az * RAD, e = el * RAD; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };
const toDir = ([x, y, z]) => { const r = Math.hypot(x, y, z) || 1e-9; return [Math.atan2(x, z) / RAD, Math.asin(Math.max(-1, Math.min(1, y / r))) / RAD, r]; };
const lerp = (l, x) => { if (x <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (x <= l[i][0]) { const t = (x - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1); return l[i - 1][1] + t * (l[i][1] - l[i - 1][1]); } return l[l.length - 1][1]; };
const ease = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
/** Corners of a drawn line, rounded and close together. */
function dense(l, n = 6) { const out = []; for (let i = 0; i + 1 < l.length; i++) for (let j = 0; j < n; j++) { const [p, a, b, c] = [l[Math.max(0, i - 1)], l[i], l[i + 1], l[Math.min(l.length - 1, i + 2)]], t = j / n; out.push(a.map((_, k) => 0.5 * (2 * a[k] + (b[k] - p[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - c[k]) * t * t + (3 * a[k] - p[k] - 3 * b[k] + c[k]) * t ** 3))); } out.push(l[l.length - 1]); return out; }
/** The place in the grid of the spline: sixteen weights. */
function spot(az, el) {
  const u = ((az / STEP) % NA + NA) % NA, v = Math.min(NE - 1.0001, Math.max(0, (el + 90) / STEP)), i = Math.floor(u), j = Math.floor(v), a = B(u - i), b = B(v - j), out = [];
  for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) out.push([Math.min(NE - 1, Math.max(0, j + q - 1)) * NA + (i + p - 1 + NA) % NA, a[p] * b[q]]);
  return out;
}
/** Gauss without a pivot: the matrix is positive. */
function solve(A, b, n) { for (let k = 0; k < n; k++) { const p = A[k * n + k]; for (let i = k + 1; i < n; i++) { const m = A[i * n + k] / p; if (!m) continue; for (let j = k; j < n; j++) A[i * n + j] -= m * A[k * n + j]; b[i] -= m * b[k]; } } for (let k = n - 1; k >= 0; k--) { let s = b[k]; for (let j = k + 1; j < n; j++) s -= A[k * n + j] * b[j]; b[k] = s / A[k * n + k]; } return b; }

export function hat(o, { edge, puff, outlines = [], folds = [], roll = 14, stiff = 1, uneven = 0.6, mid = [0, 36, -6], step = 1, seed = 1, log = () => {} }) {
  const G = globe(o.skin, mid.map((v) => v / 1000)), skin = (az, el) => G.rad(az, el) * 1000, P = [...puff].sort((a, b) => a[0] - b[0]), cols = P.map(([az, ...l]) => [az, l]), wrap = [[cols[cols.length - 1][0] - 360, cols[cols.length - 1][1]], ...cols, [cols[0][0] + 360, cols[0][1]]];
  const first = (az, el) => { let i = 1; while (i < wrap.length - 1 && az > wrap[i][0]) i++; const [a, l] = wrap[i - 1], [b, m] = wrap[i], t = (az - a) / (b - a || 1); return lerp(l, el) * (1 - t) + lerp(m, el) * t; };
  const C = new Float64Array(NA * NE); for (let j = 0; j < NE; j++) for (let i = 0; i < NA; i++) C[j * NA + i] = first(((i * STEP + 180) % 360) - 180, j * STEP - 90);
  const T0 = (az, el) => { let s = 0; for (const [k, w] of spot(az, el)) s += w * C[k]; return s; }; let top = 0;
  const T = (az, el) => { const w = ease((el - 64) / 22); return w ? T0(az, el) * (1 - w) + top * w : T0(az, el); }, crown = () => { top = 0; for (let a = 0; a < 360; a += STEP) top += T0(a, 84) * STEP / 360; }; crown();
  // the edge: how far a direction lies inside it, mm
  const rim = dense([...edge].sort((a, b) => a[0] - b[0]), 8), el0 = (az) => lerp(rim, az), E = []; for (let i = 1; i < rim.length; i++) { const [a, b] = [rim[i - 1], rim[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)); for (let k = 0; k < n; k++) E.push(dirOf(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)); }
  const inside = (az, el) => { const d = dirOf(az, el); let c = -1; for (const e of E) { const q = e[0] * d[0] + e[1] * d[1] + e[2] * d[2]; if (q > c) c = q; } return Math.acos(Math.min(1, c)) * 95 * (el > el0(az) ? 1 : -1); };
  // the lines of sight
  const ray = (photo, x, y) => { const c = o.cams[photo], D = c.dist || 3200, at = (d) => { const g = c.s / (1 - d / D), u = (x - c.x) / g, v = (c.y - y) / g; return [0, 1, 2].map((i) => c.R[0][i] * u + c.R[1][i] * v + c.R[2][i] * d - mid[i]); }; return at; };
  const pts = outlines.flatMap(({ photo = 0, on, open = true }) => dense(open ? on : [...on, on[0]], 3).map(([x, y]) => ray(photo, x, y))), n = NA * NE;
  const C0 = C.slice(); let miss = 0; for (let round = 0; round < 14 && pts.length; round++) {
    const A = new Float64Array(n * n), b = new Float64Array(n); miss = 0;
    for (const at of pts) { let least = 1e9, best = null; for (let d = 170; d > -170; d -= 4) { const q = toDir(at(d)), g = q[2] - skin(q[0], q[1]) - T(q[0], q[1]); if (g < least) { least = g; best = q; } } miss = Math.max(miss, Math.abs(least)); const S = spot(best[0], best[1]), v = Math.max(-12, Math.min(12, least)); for (const [i, w] of S) { b[i] += w * v; for (const [j, u] of S) A[i * n + j] += w * u; } }
    const soft = 0.05 * stiff, row = (l) => { const s = l.reduce((a, [k, w]) => a + w * (C[k] - C0[k]), 0); for (const [i, w] of l) { b[i] -= soft * w * s; for (const [j, u] of l) A[i * n + j] += soft * w * u; } };
    for (let j = 0; j < NE; j++) for (let i = 0; i < NA; i++) { const k = j * NA + i, l = j * NA + (i + NA - 1) % NA, r = j * NA + (i + 1) % NA; row([[l, 1], [k, -2], [r, 1]]); if (j && j < NE - 1) row([[k - NA, 1], [k, -2], [k + NA, 1]]); if (j === NE - 1 || !j) row([[k, 2], [r, -2]]); A[k * n + k] += 0.004; b[k] -= 0.004 * (C[k] - C0[k]); }
    const dC = solve(A, b, n); for (let i = 0; i < n; i++) C[i] = Math.max(4, C[i] + dC[i]); crown();
  }
  if (pts.length) log(`hat: the outline is missed by up to ${miss.toFixed(1)} mm`);
  const see = (photo) => (x, y) => { const at = ray(photo, x, y); for (let d = 190; d > -190; d -= 1.5) { const q = toDir(at(d)); if (q[2] < skin(q[0], q[1]) + (q[1] > el0(q[0]) ? T(q[0], q[1]) : 0)) return [q[0], q[1]]; } return null; };
  const F = folds.map(({ on, az, photo = 0, h, w = 6, keen = 1, ends = [0.3, 0.3] }) => { const l = az ? az : on.map(([x, y]) => see(photo)(x, y)).filter(Boolean); if (l.length < 2) { console.warn(`hat: the fold at ${JSON.stringify((on || az)[0])} misses the hat`); return null; } for (let i = 1; i < l.length; i++) { while (l[i][0] - l[i - 1][0] > 180) l[i][0] -= 360; while (l[i][0] - l[i - 1][0] < -180) l[i][0] += 360; } return { d: dense(l, 6).map(([a, e]) => dirOf(a, e)), h, w, keen, ends }; }).filter(Boolean);
  const relief = (d) => { let s = 0; for (const { d: L, h, w, keen, ends } of F) { let best = 1e9, sg = 1, tt = 0; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], p = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], t = Math.min(1, Math.max(0, (u[0] * p[0] + u[1] * p[1] + u[2] * p[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2 + 1e-12))), q = [p[0] - t * u[0], p[1] - t * u[1], p[2] - t * u[2]], r = q[0] ** 2 + q[1] ** 2 + q[2] ** 2; if (r < best) { best = r; tt = (i - 1 + t) / (L.length - 1); sg = (u[1] * p[2] - u[2] * p[1]) * a[0] + (u[2] * p[0] - u[0] * p[2]) * a[1] + (u[0] * p[1] - u[1] * p[0]) * a[2]; } } const r = Math.sqrt(best) * 112 / (sg > 0 ? w * keen : w); if (r < 2.6) s += h * Math.exp(-r * r) * Math.min(1, ease(tt / (ends[0] || 1e-6)), ease((1 - tt) / (ends[1] || 1e-6))); } return s; };
  const na = Math.round(360 / step), ne = Math.round(180 / step), pos = new Float32Array((na * (ne - 1) + 2) * 3), idx = [], put = (k, d, r) => { for (let c = 0; c < 3; c++) pos[k * 3 + c] = mid[c] + d[c] * r; };
  const R = (az, el) => { const s = inside(az, el), k = skin(az, el), d = dirOf(az, el); if (s <= 0) return Math.min(k - 5 - Math.min(20, -s), 120); const t = Math.max(3, T(az, el) + relief(d) * ease(s / 8) + uneven * noise3(d[0] * 5 + seed, d[1] * 5, d[2] * 5)), q = Math.min(1, s / Math.min(roll, 0.9 * t + 4)); return k - 5 + (t + 5) * Math.sqrt(1 - (1 - q) ** 2); };
  for (let j = 1; j < ne; j++) for (let i = 0; i < na; i++) { const az = -180 + i * step, el = -90 + j * step; put((j - 1) * na + i, dirOf(az, el), R(az, el)); }
  const lo = na * (ne - 1), hi = lo + 1; put(lo, [0, -1, 0], R(0, -90)); put(hi, [0, 1, 0], R(0, 90));
  for (let i = 0; i < na; i++) { const a = (i + 1) % na; idx.push(lo, a, i, hi, (ne - 2) * na + i, (ne - 2) * na + a); for (let j = 0; j < ne - 2; j++) { const p = j * na; idx.push(p + i, p + a, p + na + a, p + i, p + na + a, p + na + i); } }
  // the edge, where the cloth turns under, is steeper than the net is fine: it is smoothed, or it stands in teeth
  const near = new Uint8Array(pos.length / 3); for (let j = 1; j < ne; j++) for (let i = 0; i < na; i++) { const s = inside(-180 + i * step, -90 + j * step); if (s > -8 && s < roll * 0.7) near[(j - 1) * na + i] = 1; }
  for (let round = 0; round < 4; round++) { const P0 = pos.slice(); for (let j = 1; j < ne - 2; j++) for (let i = 0; i < na; i++) { const k = j * na + i; if (!near[k]) continue; const l = [j * na + (i + 1) % na, j * na + (i + na - 1) % na, k + na, k - na]; for (let c = 0; c < 3; c++) pos[k * 3 + c] = 0.5 * P0[k * 3 + c] + 0.125 * (P0[l[0] * 3 + c] + P0[l[1] * 3 + c] + P0[l[2] * 3 + c] + P0[l[3] * 3 + c]); } }
  const tri = new Uint32Array(idx), m = { pos, idx: tri, nrm: normals(pos, tri), photo: see, miss, puff: (az, el) => T(az, el), edge: el0, radius: (az, el) => skin(az, el) }; o.hat = m; return m;
}
