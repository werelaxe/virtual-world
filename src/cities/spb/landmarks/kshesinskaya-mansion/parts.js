/**
 * Kshesinskaya mansion: the pieces every front uses: walls with openings, sashes under iron lintels, flat ironwork, swags,
 * wreaths, eaves, low roofs. Pure, worker-safe.
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { TRANSOM } from '../../../../world/landmark/glazing.js';
import { leaf, stroke, scroll } from '../passage/ornament.js';
import { len } from './plan.js';

export { onRun, leaf, stroke, scroll };
const TAU = Math.PI * 2;
/** A fixed pseudo-random number 0..1 for a number. */
export const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** A window: one light over a transom at `t` of the height, `n` leaves below it, small panes above when `grid` is given. */
export function sash(p, M, { x = 0, y = 0, w, h, z = 0, t = 0.68, n = 2, grid = 0, reveal = 0.24, lit = 0.3, frame = M.frame, trim = M.sand }) {
  const o = { x, y, w, h, z, reveal, lit, frame: 0.07, frameMat: frame, trimMat: trim, sill: false };
  if (!p.near) return void p.window({ ...o, bars: h > 1.1 ? [n > 1 && w > 0.75 ? 2 : 1, TRANSOM] : [1, 1] });
  p.window({ ...o, bars: [1, 1] });
  const q = z - reveal + 0.035, m = h * t, keep = p.cur.slice();
  p.mat(frame);
  if (h > 1.1) p.box({ w, h: 0.09, d: 0.07, x, y: y + m, z: q, open: 'lrk' });
  for (let i = 1; i < n; i++) p.box({ w: 0.07, h: h > 1.1 ? m : h, d: 0.05, x: x - w / 2 + (w * i) / n, y, z: q, open: 'tbk' });
  for (let i = 1; i < grid; i++) p.box({ w: 0.03, h: h - m - 0.09, d: 0.03, x: x - w / 2 + (w * i) / grid, y: y + m + 0.09, z: q, open: 'tbk' });
  p.cur = keep;
}

/** An iron girder over an opening with ears that hang down at both ends and a rosette over every support. */
export function lintel(g, M, x0, x1, y, h = 0.27, studs = []) {
  g.mat(M.lintel).box({ w: x1 - x0, h, d: 0.12, x: (x0 + x1) / 2, y, z: 0.06, open: 'k' });
  if (!g.near) return;
  for (const [x, s] of [[x0, 1], [x1, -1]]) g.box({ w: 0.13, h: 0.24, d: 0.1, x: x + s * 0.065, y: y - 0.22, z: 0.05, open: 'kt' });
  for (const x of studs) g.push().at(x, y + h / 2, 0.12).rotX(90).cyl({ r: 0.07, r2: 0.05, h: 0.035, segments: 8 }).pop();
}

/** A flat iron bar between two points of a plane z = const (both faces). */
export function bar(g, a, b, w = 0.03) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * (w / 2), ny = (dx / l) * (w / 2);
  const P = [[a[0] - nx, a[1] - ny, 0], [b[0] - nx, b[1] - ny, 0], [b[0] + nx, b[1] + ny, 0], [a[0] + nx, a[1] + ny, 0]];
  g.quad(...P);
  g.quad(P[3], P[2], P[1], P[0]);
}
export function line(g, pts, w = 0.03) {
  for (let i = 0; i + 1 < pts.length; i++) bar(g, pts[i], pts[i + 1], w);
}
export const circle = (x, y, r, n = 12, a0 = 0, a1 = 360) => Array.from({ length: n + 1 }, (_, i, a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180) => [x + r * Math.cos(a), y + r * Math.sin(a)]);

/** A swag of leaves and fruit from (0, y) to (w, y), hanging down `sag`. */
export function swag(g, w, y, sag, th = 0.17) {
  const n = g.seg(12, 4), at = (t) => [w * t, y - sag * 4 * t * (1 - t)];
  if (!g.near) {
    const p = Array.from({ length: n + 1 }, (_, i) => at(i / n));
    for (let i = 0; i < n; i++) {
      const s = th * (0.55 + 0.45 * Math.sin((Math.PI * (i + 0.5)) / n));
      g.quad([p[i][0], p[i][1] - s, 0.06], [p[i + 1][0], p[i + 1][1] - s, 0.06], [p[i + 1][0], p[i + 1][1] + s, 0.06], [p[i][0], p[i][1] + s, 0.06]);
    }
    return;
  }
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, [x, q] = at(t), r = th * (0.5 + 0.5 * Math.sin(Math.PI * t)), up = i % 2 ? 1 : -1;
    g.push().at(x, q, 0.05).scale(1, 0.9, 0.7).ball({ r, segments: 6, rings: 4 }).pop();
    leaf(g, x, q, r * 1.9, 90 * up + (t - 0.5) * 60, 0, 0.13, 0.06, 2);
    leaf(g, x, q + r * 0.3 * up, r * 1.6, 90 * up + 50 * (i % 4 < 2 ? 1 : -1), 0, 0.1, 0.08, 2);
  }
}

/** A wreath of leaves of radius `r` about (0, 0). */
export function wreath(g, r, th = 0.07) {
  const n = g.seg(14, 7, 5);
  if (!g.near) return void g.push().rotX(90).torus({ R: r, r: th, segments: n, sides: 3 }).pop();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = r * Math.cos(a), y = r * Math.sin(a), d = (a * 180) / Math.PI + 90;
    leaf(g, x, y, r * 0.72, d + 24, 0, th * 1.5, 0.07, 2);
    leaf(g, x, y, r * 0.72, d - 24, 0, th * 1.5, 0.07, 2);
  }
}

/**
 * A wall from `a` to `b`: `holes` = list of { x, y, w, h, head, rise }, `mat` its material. The far level draws a plain sheet, or the
 * window shader when `far` = [columns, rows].
 */
export function wall(g, a, b, { y0 = -0.4, y1, mat, holes = [], far, farMat }) {
  onRun(g, a, b, (L) => {
    if (g.far) {
      const [n, m] = far || [0, 0];
      g.mat(n ? farMat : mat).quad([0, 0, 0], [L, 0, 0], [L, y1, 0], [0, y1, 0], n ? [[0, 0], [n, 0], [n, m], [0, m]] : undefined);
      return;
    }
    g.mat(mat).wallOpenings({ x0: 0, y0, w: L, h: y1 - y0, holes: g.near ? holes.map(({ x, y, w, h, head, rise }) => ({ x, y, w, h, head, rise })) : [] });
  });
}

/** The wide eave: `path` left to right seen from outside, soffit at `y`, `out` its reach. Leaves a flat top. */
export function eave(g, M, path, y, out, { closed = false, h = 0.5 } = {}) {
  if (g.far) {
    g.mat(M.eave).sweep({ path, y, closed, profile: [[0, 0], [out, 0], [out, h]], caps: false });
    return void g.mat(M.metal).sweep({ path, y, closed, profile: [[out, h], [0, h + 0.1]], caps: false });
  }
  g.mat(M.soffit).sweep({ path, y, closed, profile: [[0, 0.08], [out - 0.16, 0]], caps: false });
  g.mat(M.eave).sweep({ path, y, closed, caps: true, profile: g.near ? [[out - 0.16, 0], [out - 0.14, 0.1], [out - 0.06, 0.13], [out - 0.05, 0.26], [out + 0.04, 0.32], [out + 0.08, h]] : [[out - 0.16, 0], [out + 0.08, h]] });
  g.mat(M.metal).sweep({ path, y, closed, caps: true, profile: [[out + 0.08, h], [out + 0.08, h + 0.03], [0, h + 0.13]] });
}

/** Brick over the eave with a stone coping: an open path left to right, `t` thick, both faces. */
export function parapet(g, M, mat, path, y0, y1, t = 0.36) {
  const prof = [[0, y0], [0, y1], [0.05, y1], [0.05, y1 + 0.1], [-t - 0.05, y1 + 0.1], [-t - 0.05, y1], [-t, y1], [-t, y0]];
  g.mat(mat).sweep({ path, y: 0, profile: prof.slice(0, 2), caps: false });
  g.mat(M.eave).sweep({ path, y: 0, profile: prof.slice(1, 7), caps: true });
  g.mat(mat).sweep({ path, y: 0, profile: prof.slice(6), caps: false });
  for (const [p, q, s] of [[path[0], path[1], 1], [path.at(-1), path.at(-2), -1]]) {
    const L = len(p, q), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [u[1] * s, -u[0] * s]; // n: inwards from the wall
    const r = [p[0] + n[0] * t * 1, p[1] + n[1] * t * 1], P = [[p[0], y0, p[1]], [r[0], y0, r[1]], [r[0], y1, r[1]], [p[0], y1, p[1]]];
    g.mat(mat).face(s > 0 ? [P[1], P[0], P[3], P[2]] : P);
  }
}

/** A flat, slightly raised sheet of roof over a ring (counted left to right seen from outside): walls of the ring are drawn elsewhere. */
export function lid(g, mat, ring, y) {
  g.mat(mat).face(ring.map(([x, z]) => [x, y, z]), { concave: true });
}

/** A brick chimney with the crown of iron and tile that the mansion has. */
export function chimney(g, M, x, z, y0, y1, w = 0.9) {
  g.mat(g.near ? M.brick : M.plainBrick).box({ w, h: y1 - y0, d: w, x, y: y0, z, open: 'b' });
  g.mat(M.eave).box({ w: w + 0.22, h: 0.16, d: w + 0.22, x, y: y1, z });
  if (g.far) return;
  g.mat(M.cast).lathe({ x, z, y: y1 + 0.16, profile: [[w * 0.42, 0], [w * 0.36, 0.25], [w * 0.62, 0.42], [w * 0.62, 0.52], [w * 0.3, 0.56]], segments: g.seg(12, 6), capTop: true, capBottom: false });
}
