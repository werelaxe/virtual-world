/** Apraksin Dvor: a pavilion of the northern part: the giant arch between two Tuscan columns, the curved pediment, attic and mansard. */
import { TRANSOM } from '../../../../world/landmark/glazing.js';
import { cartouche } from '../../../../world/landmark/ext/south-west/common.js';
import { archHole, archivolt, reveals } from './bays.js';
import { P, WALK, Y } from './plan.js';

const H = P.w / 2;
const ORDER = { ped: 2.1, col: 7.95, top: 9.62 };
const bx = (p, x0, x1, y0, y1, d, z = 0, open = 'k') => p.box({ w: x1 - x0, h: y1 - y0, d, x: (x0 + x1) / 2, y: y0, z: z + d / 2, open });
/** The side windows of the two storeys, the pair over the arch, the lights of the attic. */
const SIDE = { x: 4.62, w: 1.08 };
const MID = { c: 0.8, w: 0.95, y: Y.sill3 + 0.02 };

/** A square window with frame, shelf and panel. */
function single(p, M, x, y0, y1, apron) {
  const w = SIDE.w, o = w / 2 + 0.34;
  p.mat(M.wall).window({ x, y: y0, w, h: y1 - y0, bars: [2, TRANSOM], reveal: 0.24, frameMat: M.frame, lit: 0.4, sill: false });
  p.mat(M.trim);
  for (const s of [-1, 1]) bx(p, x + (s < 0 ? -o : w / 2), x + (s < 0 ? -w / 2 : o), y0, y1 + 0.24, 0.09, 0, 'kt');
  if (p.near) {
    bx(p, x - w / 2, x + w / 2, y1, y1 + 0.24, 0.09, 0, 'kb');
    bx(p, x - o - 0.06, x + o + 0.06, y1 + 0.24, y1 + 0.34, 0.2);
    bx(p, x - o, x + o, y0 - 0.1, y0, 0.18);
    bx(p, x - o, x + o, apron, y0 - 0.1, 0.05, 0, 'kt');
    p.mat(M.wall).box({ w: 2 * o - 0.4, h: y0 - apron - 0.42, d: 0.02, x, y: apron + 0.17, z: 0.06, open: 'k' }).mat(M.trim);
  }
  bx(p, x - o - 0.14, x + o + 0.14, y1 + 0.34, y1 + 0.44, 0.3);
}

/** Everything of one pavilion in front of the plane of the wall and in it; x from -7 to 7. */
export function pavilion(p, k, M, oval) {
  p.k = k;
  const big = archHole(0, P.open, P.crown), small = [-1, 1].map((s) => archHole(s * P.side, P.sideW, P.sideCrown));
  const holes = [big, ...small];
  if (p.near) {
    for (const s of [-1, 1]) for (const [a, b] of [[Y.sill2, Y.top2], [Y.sill3, Y.top3]]) holes.push({ x: s * SIDE.x, y: a, w: SIDE.w, h: b - a });
    for (const s of [-1, 1]) holes.push({ x: s * MID.c, y: MID.y, w: MID.w, h: Y.top3 - MID.y });
  }
  p.mat(M.wall).wallOpenings({ x0: -H, y0: -0.6, w: P.w, h: Y.eave + 0.6, holes, depth: 0 });
  // through the wall into the walk; the giant arch goes on as a vault as far as the shops
  p.mat(M.inner);
  for (const h of small) reveals(p, h, WALK.wall);
  const r = P.open / 2, sp = P.crown - r, zb = -WALK.back;
  p.push().at(0, 0, -WALK.wall).rotY(180);
  p.wallOpenings({ x0: -H, y0: -0.6, w: P.w, h: WALK.ceil + 0.6, holes: [...small.map((h) => ({ ...h, x: -h.x })), { x: 0, y: -0.35, w: P.open, h: WALK.ceil + 0.2 }], depth: 0 });
  p.pop();
  for (const s of [-1, 1]) {
    const q = [[s * r, -0.35, 0], [s * r, -0.35, -WALK.wall], [s * r, sp, -WALK.wall], [s * r, sp, 0]], u = [[s * r, WALK.ceil, -WALK.wall], [s * r, WALK.ceil, zb], [s * r, sp, zb], [s * r, sp, -WALK.wall]];
    for (const f of [q, u]) p.quad(...(s < 0 ? f : f.slice().reverse()));
  }
  p.mat(M.coffer).vault({ w: P.open, z0: 0, z1: zb, y: sp, segments: p.seg(14, 8) });
  // its end: a wall with a lower arch, the shop behind it
  const inner = k.archPoints(P.open, r, p.seg(14, 8)).map((q) => [q[0], sp + q[1], zb]).reverse();
  p.mat(M.inner).face([[-r, -0.3, zb], [r, -0.3, zb], ...inner], { concave: true, holes: p.near ? [k.openingOutline({ x: 0, y: 0.05, w: 2.8, h: 4.5, head: 'round' }, 10).map((q) => [q[0], q[1], zb])] : [] });
  p.window({ y: 0.05, w: 2.8, h: 4.5, z: zb, head: 'round', bars: [3, 4], reveal: 0.25, glass: 'shop', lit: 0.9, frameMat: M.shop, sill: false });
  if (p.near) p.mat(M.trim).arch({ w: 2.86, thick: 0.18, y: 4.55 - 1.4, z: zb + 0.05, depth: 0.05, faces: 'fe' });
  // the small arches beside it
  for (const s of [-1, 1]) {
    p.push().at(s * P.side, 0, 0);
    if (p.near) archivolt(p, M, P.sideW, P.sideCrown, Y.plinth, 0.17, 0.06);
    p.mat(M.base);
    for (const t of [-1, 1]) bx(p, t < 0 ? -P.sideW / 2 - 0.42 : P.sideW / 2, t < 0 ? -P.sideW / 2 : P.sideW / 2 + 0.36, -0.3, Y.plinth, 0.08);
    p.pop();
    single(p, M, s * SIDE.x, Y.sill2, Y.top2, Y.belt + 0.03);
    single(p, M, s * SIDE.x, Y.sill3, Y.top3, Y.top2 + 0.72);
  }
  portal(p, k, M);
  crown(p, k, M, oval);
}

function portal(p, k, M) {
  // the arch: a smooth broad band with imposts and a keystone, rough on the reveals
  p.mat(M.stone);
  const r = P.open / 2, sp = P.crown - r;
  if (p.near) archivolt(p, { trim: M.stone }, P.open, P.crown, 0.7, 0.4, 0.1);
  else {
    p.arch({ w: P.open, thick: 0.4, y: sp, z: 0.06, faces: 'f' });
    for (const s of [-1, 1]) bx(p, s < 0 ? -r - 0.4 : r, s < 0 ? -r : r + 0.4, 0, sp, 0.06, 0, 'ktb');
  }
  for (const s of [-1, 1]) {
    if (p.near) for (const [y, d] of [[sp - 0.3, 0.14], [sp - 0.18, 0.2]]) bx(p, s < 0 ? -r - 0.44 : r - 0.02, s < 0 ? -r + 0.02 : r + 0.44, y, y + 0.1, d);
    // pedestal and column
    p.push().at(s * P.col, 0, 0);
    p.mat(M.stone);
    bx(p, -0.66, 0.66, -0.3, ORDER.ped, 1.32);
    bx(p, -0.72, 0.72, -0.3, 0.42, 1.42);
    bx(p, -0.74, 0.74, ORDER.ped - 0.2, ORDER.ped, 1.44, 0, 'k');
    p.column({ order: 'tuscan', h: ORDER.col - ORDER.ped, d: P.d, y: ORDER.ped, z: 0.72 });
    p.pop();
  }
  // the entablature steps forward over the columns
  const o = P.col + 0.62, i = P.col - 0.62, f = 1.26, b = 0.2;
  const path = [[-o, 0], [-o, f], [-i, f], [-i, b], [i, b], [i, f], [o, f], [o, 0]];
  const h = ORDER.top - ORDER.col;
  const near = [[0, 0], [0, 0.22], [0.05, 0.24], [0.05, 0.44], [0.12, 0.5], [0.02, 0.52], [0.02, 1.0], [0.1, 1.06], [0.12, 1.12], [0.34, 1.16], [0.34, 1.36], [0.42, 1.42], [0.46, 1.54], [0.46, h], [-0.02, h]];
  p.mat(M.stone).sweep({ path, y: ORDER.col, profile: p.near ? near : [[0, 0], [0.05, 0.5], [0.05, 1.05], [0.4, 1.3], [0.46, h], [-0.02, h]] });
  p.face(k.offsetPath(path, false, 0.02).map((q) => [q[0], ORDER.top - 0.01, q[1]]), { concave: true });
  for (const s of [-1, 1]) p.quad([s * P.col - 0.62, ORDER.col, 0], [s * P.col + 0.62, ORDER.col, 0], [s * P.col + 0.62, ORDER.col, f], [s * P.col - 0.62, ORDER.col, f]);
  bx(p, -i, i, ORDER.col, ORDER.col + 0.02, b, 0, 'kt');
  if (p.near) {
    bx(p, -0.24, 0.24, P.crown - 0.08, ORDER.col + 0.5, 0.36); // the keystone
  }
}

function crown(p, k, M, oval) {
  const y0 = ORDER.top, top = Y.corona;
  // short pilasters with a scroll and a shield, the pair of windows between them
  for (const s of [-1, 1]) {
    p.push().at(s * P.col, 0, 0);
    p.mat(M.stone);
    bx(p, -0.6, 0.6, y0, top, 0.4, 0, 'kbt');
    bx(p, -0.52, 0.52, y0, top - 0.5, 0.52, 0, 'kb');
    if (p.near) {
      p.mat(M.trim);
      bx(p, -0.62, 0.62, 12.1, 12.24, 0.62);
      for (const x of [-0.26, 0, 0.26]) bx(p, x - 0.07, x + 0.07, 11.0, 12.0, 0.56, 0, 'k');
      p.push().at(0, 10.5, 0.6).rotY(90).cyl({ r: 0.2, h: 0.1, segments: 10 }).pop();
      cartouche(p, { w: 0.94, h: 1.24, x: 0, y: 10.4, z: 0.6 });
    }
    p.pop();
  }
  const o = MID.c + MID.w / 2 + 0.42;
  for (const s of [-1, 1]) p.mat(M.wall).window({ x: s * MID.c, y: MID.y, w: MID.w, h: Y.top3 - MID.y, bars: [2, TRANSOM], reveal: 0.24, frameMat: M.frame, lit: 0.4, sill: false });
  p.mat(M.trim);
  for (const s of [-1, 1]) bx(p, s < 0 ? -o : MID.c + MID.w / 2, s < 0 ? -MID.c - MID.w / 2 : o, y0, Y.top3 + 0.3, 0.1, 0, 'kb');
  bx(p, -MID.c + MID.w / 2, MID.c - MID.w / 2, y0, Y.top3 + 0.02, 0.1, 0, 'kb');
  bx(p, -o + 0.42, o - 0.42, Y.top3, Y.top3 + 0.3, 0.1, 0, 'k');
  bx(p, -o - 0.1, o + 0.1, Y.top3 + 0.3, Y.top3 + 0.44, 0.26);
  // the cornice carried forward, the curved pediment with a shield between leaves
  const w = 2 * P.col + 1.5, f = 0.55;
  p.mat(M.trim);
  p.box({ w, h: top - Y.frieze + 0.05, d: f, y: Y.frieze - 0.05, z: f / 2, open: 'kt' });
  p.sweep({ path: [[-w / 2, 0], [-w / 2, f], [w / 2, f], [w / 2, 0]], y: top, profile: p.near ? k.profiles.cornice(0.42, 0.34) : k.profiles.corniceSimple(0.42, 0.34) });
  p.quad([-w / 2, top + 0.42, f], [w / 2, top + 0.42, f], [w / 2, top + 0.42, 0], [-w / 2, top + 0.42, 0]);
  p.pediment({ type: 'segment', w: w - 0.5, rise: 1.95, y: top + 0.4, z: f, cornice: { h: 0.62, proj: 0.4 }, recess: 0.12, depth: f + 0.35, tympanumMat: M.wall, roofMat: M.roofRed });
  if (p.near) {
    p.mat(M.trim);
    const cy = top + 0.4 + 0.96;
    p.push().at(0, cy, f - 0.12);
    p.push().scale(0.62, 0.78, 0.2).ball({ r: 1, segments: 16, rings: 6 }).pop();
    p.push().rotX(90).torus({ R: 0.7, r: 0.1, segments: 18, tube: 6 }).pop();
    p.mat(M.glassDark).push().at(0, 0, 0.14).scale(0.32, 0.4, 0.08).ball({ r: 1, segments: 12, rings: 4 }).pop();
    p.mat(M.trim);
    for (const s of [-1, 1]) {
      for (const [x, y, a, l] of [[0.95, 0.3, 40, 0.42], [1.2, -0.1, 12, 0.5], [1.55, 0.12, 48, 0.36], [1.75, -0.32, 8, 0.44], [2.15, -0.42, 16, 0.34], [0.92, -0.42, -14, 0.36], [1.42, -0.5, 4, 0.4]]) {
        p.push().at(s * x, y, 0).rotZ(s * a).scale(l, 0.15, 0.13).ball({ r: 1, segments: 8, rings: 4 }).pop();
      }
    }
    p.pop();
  }
  // the attic, a hand behind the wall
  const z = -0.2, xs = [-1, 1].map((s) => s * 4.95);
  const lights = xs.map((x) => (oval ? null : { x, y: 14.42, w: 0.95, h: 1.3 }));
  p.mat(M.wall).wallOpenings({ x0: -H, y0: Y.eave - 0.4, w: P.w, h: Y.attic - Y.eave + 0.1, z, holes: p.near && !oval ? lights : [], depth: 0 });
  for (const x of xs) {
    if (oval) {
      p.push().at(x, 15.12, z).scale(1.35, 1, 1);
      p.mat(M.trim).oculus({ r: 0.44, z: 0.01, ring: 0.12, proj: 0.08, lit: 0.2, trimMat: M.trim });
      p.pop();
    } else {
      p.mat(M.wall).window({ x, y: 14.42, w: 0.95, h: 1.3, z, bars: [2, TRANSOM], frameMat: M.frame, lit: 0.3, sill: false, surround: { type: 'band', w: 0.16, proj: 0.05 }, trimMat: M.trim });
    }
  }
  p.mat(M.trim);
  for (const s of [-1, 1]) for (const x of [3.5, 6.42]) bx(p, s * x - 0.36, s * x + 0.36, Y.eave, Y.attic - 0.3, 0.08, z, 'kbt');
}

/** Roof of a pavilion: a bell-shaped mansard round, a low hip on top, the round lucarne and its spike. x from -7 to 7, z back to `-d`. */
export function pavilionRoof(p, k, M, d = 13) {
  const z0 = -0.2, ring = (i, dy = 0) => [[-H + i, z0 - i - dy], [H - i, z0 - i - dy], [H - i, -d + i], [-H + i, -d + i]];
  // cheeks and back of the attic above the roofs beside it
  p.mat(M.wall);
  const y0 = Y.eave - 0.3, y1 = Y.attic - 0.3;
  for (const [a, b] of [[[H, z0], [H, -d]], [[H, -d], [-H, -d]], [[-H, -d], [-H, z0]]]) p.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]);
  p.mat(M.trim).sweep({ path: ring(0), closed: true, y: Y.attic - 0.42, profile: p.near ? k.profiles.cornice(0.42, 0.42) : k.profiles.corniceSimple(0.42, 0.42) });
  const prof = p.far ? [[-0.4, Y.attic], [2.9, Y.manse]] : p.mid ? [[-0.4, Y.attic], [0.75, 18.1], [2.9, Y.manse]] : [[-0.4, Y.attic], [0.1, 16.95], [0.55, 17.65], [1.15, 18.5], [1.95, 19.45], [2.9, Y.manse]];
  p.mat(M.roofRed);
  for (let i = 0; i + 1 < prof.length; i++) band(p, ring(prof[i][0]), ring(prof[i + 1][0]), prof[i][1], prof[i + 1][1]);
  const e = ring(2.9), t = Y.manse + 0.14;
  band(p, k.offsetPath(e, true, 0.1), k.offsetPath(e, true, 0.1), Y.manse, t);
  const lo = k.offsetPath(e, true, 0.1), mz = (e[0][1] + e[2][1]) / 2, half = (e[0][1] - e[2][1]) / 2 + 0.1, rx = H - 2.9 + 0.1 - half;
  const A = [-Math.max(rx, 0.05), Y.top, mz], B = [Math.max(rx, 0.05), Y.top, mz], V = (q) => [q[0], t, q[1]];
  p.quad(V(lo[0]), V(lo[1]), B, A);
  p.face([V(lo[1]), V(lo[2]), B]);
  p.quad(V(lo[2]), V(lo[3]), A, B);
  p.face([V(lo[3]), V(lo[0]), A]);
  if (p.far) return;
  // the round lucarne in the middle of the front slope
  const cy = 18.1, zf = -0.75;
  p.push().at(0, cy, zf);
  const n = p.seg(16, 8), q = k.archPoints(1.7, 0.95, n);
  const face = [[-0.95, -1.0, 0], [0.95, -1.0, 0], [0.85, 0, 0], ...q.slice(1, -1).reverse().map((v) => [v[0], v[1], 0]), [-0.85, 0, 0]];
  p.mat(M.roofRed).face(face);
  for (let i = 0; i < face.length; i++) {
    const a = face[i], b = face[(i + 1) % face.length];
    p.quad([b[0], b[1], 0], [a[0], a[1], 0], [a[0], a[1], -2.6], [b[0], b[1], -2.6]);
  }
  p.push().scale(0.72, 1, 1).oculus({ r: 0.66, z: 0.02, ring: 0.16, proj: 0.12, trimMat: M.roofRed, lit: 0 }).pop();
  p.pop();
  p.mat(M.iron).lathe({ x: 0, y: cy + 0.9, z: zf - 0.5, segments: 6, profile: [[0.16, 0], [0.09, 0.12], [0.09, 0.4], [0.2, 0.6], [0.16, 0.85], [0.05, 1.05], [0.03, 1.8], [0, 1.85]] });
}

function band(p, a, b, ya, yb) {
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    p.quad([a[i][0], ya, a[i][1]], [a[j][0], ya, a[j][1]], [b[j][0], yb, b[j][1]], [b[i][0], yb, b[i][1]]);
  }
}

/** The rough strips at both ends of a pavilion stand at these axes. */
export const STRIPS = [-P.strip, P.strip];

