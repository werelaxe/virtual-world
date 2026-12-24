/** From the marks of a person to his skin, his eyes and the places of everything on his head, in the frame of the master (millimetres). */
import { master, clearLip, rollLips } from './master.js';
import { subdivide, through, triangles, normals, fair } from './net.js';
import { chisel } from './chisel.js';
import { fit } from './fit.js';
import { ball } from './tools.js';

const mean = (l) => l.reduce((a, b) => a.map((v, i) => v + b[i] / l.length), [0, 0, 0]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
/**
 * The lids: `r` mm of the ball, `in` mm it is sunk, `up` how far the edge of the upper lid stands over it (2 to 2.6 is marble: the edge has an underside and throws a line),
 * `low` the same for the lower lid, `high` the least height of the upper lid, `fold` mm its crease lies over the ball, `bag` the most the lower lid is pushed out, `wide` how much the ball
 * is drawn out from corner to corner so that no slit stays open there; `iris`, `pupil` mm of an engraved ring and a drilled hole (0 = a blank marble eye), `gaze` [degrees to its left, up].
 */
export const EYE = { r: 15, in: 0.8, up: 2.4, low: 1.3, high: 4.6, fold: 1.2, bag: 2.2, wide: 1.16, iris: 0, pupil: 0, gaze: [0, 0] };

/**
 * A few marks pull single corners of a nose about, and what was round comes out as a box or as three balls: the whole nose of the master is laid over the bent one as one piece (length, width, height, slant, the hook of its
 * back: least squares) and only `keep` of every corner's own bend is left.
 */
function settle(M, pos, keep) {
  const ids = M.name.flatMap((n, i) => (/^(n[1-7]\.|k|w|o\.|p\.|sill)/.test(n) ? [i] : [])), B = ids.map((i) => { const [x, y, z] = [0, 1, 2].map((c) => M.pos[i * 3 + c] / 20 + [0, 1.5, -5][c]); return [1, x, y, z, y * y]; }), n = 5, A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => B.reduce((s, b) => s + b[i] * b[j], i === j ? 1e-3 : 0)));
  const R = Array.from({ length: n }, (_, i) => [0, 1, 2].map((c) => B.reduce((s, b, q) => s + b[i] * pos[ids[q] * 3 + c], 0)));
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = 0; j < n; j++) A[k][j] -= f * A[i][j]; for (let c = 0; c < 3; c++) R[k][c] -= f * R[i][c]; }
  ids.forEach((i, q) => { for (let c = 0; c < 3; c++) { const v = B[q].reduce((s, b, j) => s + b * R[j][c] / A[j][j], 0); pos[i * 3 + c] = v + keep * (pos[i * 3 + c] - v); } });
}

/**
 * @param {object} p `{ photos, push, before(M), after(M, pos), eye, eyeLeft, eyeRight, lips, part, strokes, side, hold }`
 * @param {{ level?: number, log?: Function }} [o] `level` rounds of subdivision: 3 to look, 4 to cast
 * @returns {{ M, F, cams, net, skin, at, balls, plug }} `at(name)` a corner of the bent net, `cams` the cameras of the photographs in the marked pixels
 */
export function person(p, { level = 4, log = () => {} } = {}) {
  const M = master(); if (p.before) p.before(M);
  const F = fit(M, p.photos, { push: p.push, rest: M.rest, side: p.side, log }), bent = { ...M, pos: F.pos };
  const net = fair(bent, Float64Array.from(M.name, (n) => { const g = /^(g|m5\.|c)(\d+)/.exec(n); return !g ? 0 : g[1] === 'c' ? 0.5 : g[1] === 'g' ? (+g[2] > 12 ? 0 : 0.5) : 0.2; }), { rounds: 40, hold: p.hold ?? 0.12 }); settle(M, net.pos, p.nose ?? 0.3); if (p.after) p.after(M, net.pos);
  const at = (n) => { const i = M.id[n] * 3; return [net.pos[i], net.pos[i + 1], net.pos[i + 2]]; }, put = (n, q) => { const i = M.id[n] * 3; for (let k = 0; k < 3; k++) net.pos[i + k] = q[k]; }, balls = [];
  for (const t of ['', '~']) {
    const o = { ...EYE, ...p.eye, ...(t ? p.eyeRight : p.eyeLeft) }, along = unit([0, 1, 2].map((c) => at(`e1.8${t}`)[c] - at(`e1.0${t}`)[c]));
    // in this frame the drawn out ball is round
    const flat = (d) => { const s = dot(d, along) * (1 / o.wide - 1); return d.map((v, j) => v + along[j] * s); };
    // the ball that lies best against the inner edge of the lids
    const ring = Array.from({ length: 16 }, (_, i) => at(`e1.${i}${t}`)), wt = ring.map((_, i) => (i % 8 === 0 ? 0.35 : 1)), W = wt.reduce((a, b) => a + b), c = mean(ring); c[2] -= o.r - 3;
    for (let it = 0; it < 200; it++) { const g = [0, 0, 0]; ring.forEach((q, i) => { const d = flat(q.map((v, k) => v - c[k])), l = Math.hypot(...d), e = (l - o.r - 0.1) * wt[i]; for (let k = 0; k < 3; k++) g[k] += d[k] / l * e; }); for (let k = 0; k < 3; k++) c[k] += 1.2 * g[k] / W; }
    c[2] -= o.in;
    // rings must not run through each other: the lid keeps a height between its edge and its crease, the crease a distance from the rim of the socket
    for (let i = 1; i < 16; i++) { if (i === 8) continue; const top = i < 8, u = Math.sin((i % 8) / 8 * Math.PI), s = top ? 1 : -1, a = at(`e2.${i}${t}`), b = at(`e4.${i}${t}`), e = at(`e5.${i}${t}`), need = (top ? o.high : 3) * u; let y = Math.max((b[1] - a[1]) * s, need); const room = (e[1] - a[1]) * s - 1.6 * u; if (top && y > room) y = Math.max(0.55 * need, room); b[1] = a[1] + y * s; put(`e4.${i}${t}`, b); put(`e3.${i}${t}`, a.map((v, j) => v + (b[j] - v) * 0.55)); }
    const see = (o.ahead ?? (t && Math.abs(F.poses[0].yaw) > 15)) ? [0, 0, 1] : F.cams[0].R[2], fs = flat(see), ls = Math.hypot(...fs), ns = fs.map((v) => v / ls);
    for (let i = 0; i < 16; i++) {
      const top = i < 9 && i > 0, u = Math.sin((i % 8) / 8 * Math.PI), rise = (top ? o.up : o.low) * (0.3 + 0.7 * Math.sqrt(u)), w = 0.3 + 0.7 * Math.min(1, 1.8 * u);
      // along the line of sight, so that the marks stay where the photograph has them
      const on = (n, r, k = 1, least = false, most = 9) => { const q = at(n), d = flat(q.map((v, j) => v - c[j])), a = dot(d, ns), h2 = r * r - (dot(d, d) - a * a); if (h2 < 6) return; let m = (Math.sqrt(h2) - a) / ls * w * k; if (least !== false && m < 0) m *= least; m = Math.min(m, most); put(n, q.map((v, j) => v + see[j] * m)); };
      on(`e0.${i}${t}`, o.r - 1.8); on(`e1.${i}${t}`, o.r - 0.1); on(`e2.${i}${t}`, o.r + rise); on(`e3.${i}${t}`, o.r + rise * (top ? 1.1 : 1.3), 0.9, top ? false : 0, top ? 4 : 2); on(`e4.${i}${t}`, o.r + (top ? o.fold : o.low * 1.6), u, 0.4, top ? 4 : o.bag);
    }
    balls.push({ c, r: o.r, stretch: { along, by: o.wide }, iris: o.iris, pupil: o.pupil, gaze: o.gaze });
  }
  // the red of the lips is a cushion, not a shelf: it swells between the line they meet in and its outer edge
  if (p.lips && p.lips.clear) clearLip(M, net.pos, p.lips.clear);
  if (p.lips !== null && !p.after) rollLips(M, net.pos, { up: 0.9, low: 1.8, back: 1.8, ...p.lips });
  // a closed mouth: the lips roll into a groove `part` mm deep and meet there
  if (p.part !== null) for (let i = 0; i < 5; i++) for (const t of i ? ['', '~'] : ['']) { const a = at(`m1.${i}${t}`); put(`m1.${10 - i}${t}`, [a[0], a[1] - 0.3, a[2] - 0.3]); const b = at(`m1.${10 - i}${t}`), q = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 - (p.part ?? 2) * (1 - 0.19 * i)]; put(`m0.${i}${t}`, [q[0], q[1] + 0.2, q[2]]); put(`m0.${10 - i}${t}`, [q[0], q[1] - 0.2, q[2]]); if (i === 4) { const e = at(`m1.5${t}`); put(`m0.5${t}`, [e[0] * 0.98, e[1], e[2] - 0.5]); } }
  const skin = triangles(subdivide(through(net), level)); skin.nrm = normals(skin.pos, skin.idx);
  const out = { p, M, F, cams: F.cams, field: F.field, net, skin, at, balls, extra: [] };
  if (p.strokes) chisel(skin, typeof p.strokes === 'function' ? p.strokes(out) : p.strokes, F.cams);
  // what fills the slit between closed lips, a little behind them
  if (p.part !== null) out.plug = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((i) => { const c = Math.min(5, Math.abs(i)), q = at(`m1.${c}${i < 0 ? '~' : ''}`), r = Math.abs(i) > 5 ? 1.5 : 3 - 0.3 * c; return [q[0] + (Math.abs(i) > 5 ? Math.sign(i) * 1.6 : 0), q[1] - 0.15, q[2] - r - (p.groove ?? 0.9), r].map((v) => v / 1000); });
  if (p.layers) p.layers(out);
  skin.nrm = normals(skin.pos, skin.idx);
  out.eyes = balls.map((b) => ball(b.c, b.r, 48, b.stretch));
  return out;
}
