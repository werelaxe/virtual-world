/**
 * Часовня Симеона и Анны, the little domed chapel on the very corner of Mokhovaya and Belinsky Streets (1808): a round hall under
 * a ribbed tin dome, a porch of four columns with a pediment on the cut corner, a low wing along each street.
 * Measured from PastVu 1510310 and 705950 (1977; camera and scale from the bell tower beside it): columns 0.35-3.7 m,
 * pediment 6.1, attic 7.1, dome 9.4 [E, 0.3 m]. No dated photograph shows its colours: it wears those of the church [E].
 *
 * In the frame of the church (+z = Mokhovaya Street, +x = Belinsky Street).
 */
import { skirt, flatPilaster, archTrim, order, gable, farCross } from '../../../../world/landmark/ext/small-churches/common.js';

export const OSM_ID = 96148878;
/** The mapped outline; the porch is its side 2-3. */
export const RING = [[15.7, 36.9], [21.1, 37.4], [21.7, 38.1], [24.0, 36.0], [23.3, 34.8], [23.7, 29.9], [20.2, 29.6], [16.0, 32.9]];
export const CENTRE = [20.45, 34.45];
export const TOP = 10.9;
const R = 2.95, TURN = 42.4;
const Y = { foot: 0.35, order: 3.72, eave: 4.8, belt: 6.1, attic: 7.1, dome: 9.4, wing: 4.1, wingEave: 4.5 };
/** The wings: the corners behind the porch are inside the round hall. */
const WINGS = [[15.7, 36.9], [19.55, 37.22], [20.0, 36.3], [22.2, 34.0], [23.3, 34.3], [23.7, 29.9], [20.2, 29.6], [16.0, 32.9]];

export function chapel(g, M) {
  wings(g, M);
  g.push().at(CENTRE[0], 0, CENTRE[1]).rotY(TURN);
  hall(g, M);
  porch(g, M);
  g.pop();
}

function wings(g, M) {
  const wall = g.far ? M.mix : M.wall, door = { bays: 1, margin: 0 };
  const f = g.facade({
    path: WINGS, closed: true, plinth: { h: Y.foot, proj: 0.07, mat: M.plinth }, trimMat: M.white,
    segments: Object.fromEntries(WINGS.map((_, i) => [i, !g.far && (i === 0 || i === 4) ? door : { blank: true }])),
    storeys: [{ h: Y.wing - Y.foot, mat: wall }],
    each: ({ seg }) => (seg === 0 || seg === 4 ? { door: { w: 1.15, h: 2.45, reveal: 0.22, leaves: 1, panels: [1, 4], transom: 0, mat: M.door, surround: { type: 'band', w: 0.16 } } } : null),
  });
  g.mat(M.white).sweep({ path: WINGS, closed: true, y: Y.wing, caps: false, profile: g.near ? [[0.03, 0], [0.05, 0.12], [0.16, 0.18], [0.3, 0.24], [0.32, 0.38], [0, 0.4]] : [[0.02, 0], [0.32, 0.24], [0.32, 0.4], [0, 0.4]] });
  // the low roof rises to the round hall
  const c = CENTRE, o = 0.33, n = WINGS.length;
  const out = WINGS.map((p) => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]), k = (l + o * 1.25) / l; return [c[0] + (p[0] - c[0]) * k, Y.wingEave, c[1] + (p[1] - c[1]) * k]; });
  g.mat(M.roof);
  for (let i = 0; i < n; i++) g.face([out[i], out[(i + 1) % n], [c[0], Y.belt + 0.2, c[1]]]);
  if (g.far) return;
  // rusticated strips at both ends of the walls to the streets
  for (const i of [0, 4]) f.segments[i].frame(() => {
    const L = f.segments[i].len;
    for (const x of [0.42, L - 0.42]) g.mat(M.rustic).box({ w: 0.8, h: Y.wing - Y.foot, d: 0.06, x, y: Y.foot, z: 0.03, open: 'kbt' });
  });
}

function hall(g, M) {
  const seg = g.seg(32, 14, 8), wall = g.far ? M.mix : M.wall, open = 31;
  // the wall leaves the porch open: there it is flat, with the door in it
  g.mat(wall).lathe({ start: open, sweep: 360 - 2 * open, segments: seg, profile: [[R, Y.foot], [R, Y.order]] });
  g.mat(M.plinth).lathe({ start: open, sweep: 360 - 2 * open, segments: seg, profile: [[R + 0.07, 0], [R + 0.07, Y.foot], [R, Y.foot + 0.03]] });
  g.mat(M.white).lathe({ segments: seg, profile: g.near ? [[R + 0.03, Y.order], [R + 0.05, Y.order + 0.28], [R + 0.03, Y.order + 0.3], [R + 0.03, Y.order + 0.62], [R + 0.18, Y.order + 0.72], [R + 0.36, Y.order + 0.8], [R + 0.38, Y.eave], [R - 0.02, Y.eave + 0.05]] : [[R + 0.03, Y.order], [R + 0.03, Y.order + 0.6], [R + 0.38, Y.order + 0.85], [R + 0.38, Y.eave], [R - 0.02, Y.eave + 0.05]] });
  g.mat(wall).lathe({ segments: seg, profile: [[R - 0.05, Y.eave], [R - 0.05, Y.attic - 0.3]] });
  if (g.near) g.mat(M.white).lathe({ segments: seg, profile: [[R - 0.05, Y.belt], [R + 0.06, Y.belt + 0.05], [R + 0.06, Y.belt + 0.16], [R - 0.05, Y.belt + 0.2]] });
  g.mat(M.white).lathe({ segments: seg, profile: [[R - 0.05, Y.attic - 0.3], [R + 0.2, Y.attic - 0.12], [R + 0.22, Y.attic], [R - 0.1, Y.attic + 0.04]] });
  const r0 = R + 0.02, rise = Y.dome - Y.attic, k = g.near ? 9 : g.mid ? 5 : 3, prof = [];
  for (let i = 0; i <= k; i++) { const t = (i / k) * 90 * (Math.PI / 180); prof.push([Math.max(0.05, r0 * Math.cos(t)), Y.attic + 0.02 + rise * Math.sin(t)]); }
  g.mat(M.roof).lathe({ segments: seg, profile: prof });
  if (g.near) {
    g.mat(M.zinc);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI; g.tube({ path: prof.map(([r, y]) => [(r + 0.01) * Math.sin(a), y, (r + 0.01) * Math.cos(a)]), r: 0.045, segments: 4 }); }
    // two little shields on the round wall on both sides of the porch, two pilasters next to it
    for (const s of [-1, 1]) {
      for (const a of [62, 78]) { g.push().rotY(s * a).at(0, 2.05, R); g.mat(M.bronze).extrude({ pts: [[0, -0.3], [0.15, -0.12], [0.16, 0.25], [-0.16, 0.25], [-0.15, -0.12]], z0: 0, z1: 0.05, back: false }); g.pop(); }
      for (const a of [36, 45]) { g.push().rotY(s * a); flatPilaster(g.mat(M.white), { y: Y.foot, z: R - 0.02, h: Y.order - Y.foot, w: 0.32, proj: 0.12, cap: 0.36, base: 0.2 }); g.pop(); }
    }
  }
  // the ball and the cross
  g.mat(M.zinc).lathe({ segments: g.seg(10, 6, 4), profile: [[0.34, Y.dome - 0.06], [0.16, Y.dome + 0.12], [0.1, Y.dome + 0.25]] });
  if (!g.far) g.mat(M.gold).ball({ r: 0.17, y: Y.dome + 0.38, segments: g.seg(10, 6), rings: g.seg(6, 4) });
  g.push().at(0, Y.dome + (g.far ? 0.2 : 0.5), 0).mat(M.gold);
  if (g.near) g.cross({ h: TOP - Y.dome - 0.5, type: 'orthodox', ball: 0, w: 0.5, thick: 0.05 });
  else farCross(g, TOP - Y.dome - (g.far ? 0.2 : 0.5));
  g.pop();
}

function porch(g, M) {
  const f = 3.54, hw = 1.6, zb = R * Math.cos(31 * (Math.PI / 180));
  g.mat(M.plinth).box({ w: 2 * hw + 0.1, h: Y.foot, d: f - zb + 0.7, z: (f + zb) / 2 - 0.35, open: 'kb' });
  if (g.near) g.box({ w: 2 * hw + 0.1, h: 0.17, d: 0.32, z: f + 0.16, open: 'kb' });
  if (g.far) g.mat(M.mix).quad([-hw, 0, zb], [hw, 0, zb], [hw, Y.order, zb], [-hw, Y.order, zb]);
  else {
    g.facade({
      path: [[-1.52, zb], [1.52, zb]], y: Y.foot, trimMat: M.white, segments: { 0: { bays: 1, margin: 0 } }, storeys: [{ h: Y.order - Y.foot, mat: M.wall }],
      each: () => ({ door: { w: 1.1, h: 2.75, head: 'round', reveal: 0.25, leaves: 2, panels: [1, 3], transom: 0.55, lit: 0.6, mat: M.door } }),
    });
    archTrim(g.mat(M.white), { y: Y.foot, z: zb, w: 1.1, h: 2.75, t: 0.16, d: 0.07, key: g.near });
  }
  for (const x of [-1.37, -0.93, 0.93, 1.37]) {
    if (g.near) g.mat(M.white).column({ order: 'corinthian', x, y: Y.foot, z: f - 0.22, h: Y.order - Y.foot, d: 0.32 });
    else if (g.mid || Math.abs(x) > 1) g.mat(M.white).lathe({ x, z: f - 0.22, sides: g.mid ? 6 : 4, profile: [[0.17, Y.foot], [0.16, Y.order]] });
  }
  order(g.mat(M.white), { path: [[-hw, zb - 0.6], [-hw, f - 0.02], [hw, f - 0.02], [hw, zb - 0.6]], y: Y.order, h: Y.eave - Y.order, order: 'tuscan', proj: 0.3, caps: false });
  g.mat(M.shade).quad([-hw, Y.order, zb - 0.3], [hw, Y.order, zb - 0.3], [hw, Y.order, f], [-hw, Y.order, f]);
  gable(g, { w: 2 * hw, y: Y.eave, z: f - 0.02, rise: 1.05, recess: 0.08, depth: 1.5, cornice: { h: 0.24, proj: 0.3 }, mat: g.far ? M.mix : M.white, tympanumMat: M.wall, roofMat: M.zinc });
}

export function collision(c) {
  c.ring(WINGS, 0, Y.wingEave);
  const n = 12, turn = TURN * (Math.PI / 180);
  c.ring(Array.from({ length: n }, (_, i) => { const a = -(i / n) * 2 * Math.PI; return [CENTRE[0] - (R - 0.12) * Math.sin(a), CENTRE[1] + (R - 0.12) * Math.cos(a)]; }), 0, Y.dome);
  for (const s of [-1, 1]) {
    const w = (x, z) => [CENTRE[0] + x * Math.cos(turn) + z * Math.sin(turn), CENTRE[1] - x * Math.sin(turn) + z * Math.cos(turn)];
    c.ring([w(s * 1.15 - 0.45, 3.54), w(s * 1.15 + 0.45, 3.54), w(s * 1.15 + 0.45, 3.1), w(s * 1.15 - 0.45, 3.1)], 0, Y.eave);
  }
}
