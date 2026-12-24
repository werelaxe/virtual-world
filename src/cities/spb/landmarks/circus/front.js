/**
 * The Circus on the Fontanka: the front block with its three big windows, the entablature on brackets, the attic with the masks, the
 * parapet, and the wrought canopy before the doors. Frame: that of the model. Pure, worker-safe.
 */
import { fan } from '../../../../world/landmark/ext/south-west/fanlight.js';
import { greekKey } from '../chariots/ornament.js';
import { archPoints } from '../../../../world/landmark/kit/solids.js';
import { offsetPath } from '../../../../world/landmark/kit/facade.js';
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { arms, cornerGroup, disc, keyMask, lyreGroup, maskChain, spray, trophies } from './ornament.js';
import { BLOCK, CANOPY, FRONT, LEFT, RIGHT, Y } from './plan.js';

const F = FRONT;
const WIN = { w: 2.6, y: Y.sill + 0.12, h: Y.crown - Y.sill - 0.12 };
const DOORS = [[-CANOPY.porch, 2.3, 4.2], [-F.bay, 2.65, 4.5], [0, 2.65, 4.5], [F.bay, 2.65, 4.5], [CANOPY.porch, 2.3, 4.2]];
/** Plan lines of the front with the steps of its corner parts, `o` metres out of the wall. */
const stepped = (o = 0) => [[-F.corner, 0 + o], [-F.corner, -F.step + o], [F.corner, -F.step + o], [F.corner, 0 + o]];
/** The whole line round the block: left side, front, right side. */
export const AROUND = [LEFT[0], LEFT[1], ...stepped(), RIGHT[0], RIGHT[1], RIGHT[2]];
const box = (g, x0, x1, y0, y1, d, z = 0, open = 'k') => g.box({ w: x1 - x0, h: y1 - y0, d, x: (x0 + x1) / 2, y: y0, z: z + d / 2, open });

/** The mouldings round an arch `w` wide, its crown at `crown`. */
function archivolt(p, M, w, crown, bw, proj) {
  const r = w / 2, path = archPoints(w, r, p.seg(16, 8)).map(([x, y]) => [x, crown - r + y]);
  p.mat(M.trim).sweepV({ path, profile: [[0, 0], [proj, 0], [proj, bw * 0.3], [proj * 0.6, bw * 0.34], [proj * 0.6, bw * 0.66], [proj * 1.1, bw * 0.74], [proj * 1.1, bw], [0, bw]], z: 0, caps: true });
}

/** One of the big arched windows with the order round it, its axis at x = 0, the wall at z = 0. */
function bigWindow(p, M, statue) {
  const r = WIN.w / 2, near = p.near;
  p.mat(M.trim).window({ x: 0, y: WIN.y, w: WIN.w, h: WIN.h, head: 'round', reveal: 0.42, frame: 0.1, bars: [2, 1], lit: 0.6, sill: false, frameMat: M.frame, surround: false });
  if (near) {
    // the transom at the springing and the fanlight over it
    p.push().at(0, Y.spring, -0.36);
    fan(p, M.frame, WIN.w - 0.2, 5);
    p.mat(M.frame).box({ w: WIN.w, h: 0.16, d: 0.12, y: -0.12, z: 0.02, open: 'klr' });
    p.pop();
  }
  p.mat(M.trim);
  // the two small piers that carry the archivolt
  for (const s of [-1, 1]) {
    const a = s * r, b = s * (r + 0.52), x0 = Math.min(a, b), x1 = Math.max(a, b);
    box(p, x0, x1, Y.sill, Y.spring - 0.28, 0.13);
    box(p, x0 - 0.05, x1 + 0.05, Y.sill, Y.sill + 0.24, 0.18);
    box(p, x0 - 0.03, x1 + 0.03, Y.spring - 0.28, Y.spring - 0.16, 0.18, 0, near ? 'k' : 'kb');
    box(p, x0 - 0.08, x1 + 0.08, Y.spring - 0.16, Y.spring, 0.24);
    if (near) box(p, x0 + 0.1, x1 - 0.1, Y.sill + 0.5, Y.spring - 0.55, 0.03, 0.13);
  }
  archivolt(p, M, WIN.w, Y.crown, 0.5, 0.14);
  p.mat(M.sculpture).push().at(0, Y.crown + 0.42, 0.08);
  keyMask(p, M.dark, 0.82);
  p.pop();
  if (near) for (const s of [-1, 1]) { p.push().at(0, Y.crown + 0.66, 0.0); spray(p, s); p.pop(); }
  // the strip of balusters under it, the pedestal and the Muse
  const y0 = Y.dado + 0.1, y1 = Y.sill;
  p.mat(M.recess).quad([-r, y0, 0.012], [r, y0, 0.012], [r, y1, 0.012], [-r, y1, 0.012]);
  p.mat(M.trim);
  if (near) {
    const bal = p.part((q) => q.lathe({ profile: [[0.05, 0], [0.05, 0.05], [0.035, 0.1], [0.068, 0.24], [0.03, 0.42], [0.05, 0.5], [0.05, 0.56]], segments: 7 }));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.put(bal, s * (0.52 + i * 0.21), y0 + 0.08, 0.09);
  }
  box(p, -r, r, y1 - 0.02, y1 + 0.13, 0.22);
  box(p, -r, r, y0 - 0.02, y0 + 0.08, 0.16);
  if (!statue) return;
  box(p, -0.36, 0.36, Y.dado - 0.35, y1 + 0.05, 0.62);
  box(p, -0.42, 0.42, y1 + 0.05, y1 + 0.2, 0.7);
  p.mat(M.sculpture).push().at(0, y1 + 0.2, 0.36);
  if (near) p.figure({ h: 2.75, female: true, ...statue });
  else p.lathe({ profile: [[0.42, 0], [0.34, 0.9], [0.4, 1.9], [0.16, 2.3], [0.18, 2.6], [0, 2.75]], segments: 6 });
  p.pop();
}

/** The three Muses, left to right: a mask and a wrap, one arm at her veil, a scroll. */
const MUSES = [
  { dress: 'himation', pose: { base: 'holdHip', armR: [40, 20, 110] }, holdL: 'mask', seed: 5 },
  { dress: 'peplos', pose: { base: 'raiseArm', armR: [125, 50, 80], armL: [20, 70, 30] }, seed: 8 },
  { dress: 'himation', pose: { base: 'holdChest' }, holdL: 'scroll', seed: 12 },
];

/** A panelled pilaster with small volutes, `w` wide, from the dado to the entablature. */
function pilaster(p, M, w) {
  const y0 = Y.sill, y1 = Y.order;
  p.mat(M.trim);
  box(p, -w / 2, w / 2, y0, y1 - 0.5, 0.14);
  box(p, -w / 2 - 0.07, w / 2 + 0.07, y0, y0 + 0.34, 0.2);
  box(p, -w / 2 - 0.04, w / 2 + 0.04, y1 - 0.62, y1 - 0.52, 0.18);
  box(p, -w / 2 - 0.02, w / 2 + 0.02, y1 - 0.52, y1 - 0.14, 0.16);
  box(p, -w / 2 - 0.1, w / 2 + 0.1, y1 - 0.14, y1, 0.24);
  if (p.mid) return;
  box(p, -w / 2 + 0.13, w / 2 - 0.13, y0 + 2.5, y1 - 0.95, 0.035, 0.14);
  box(p, -w / 2 + 0.13, w / 2 - 0.13, y0 + 0.62, y0 + 2.2, 0.035, 0.14);
  for (const s of [-1, 1]) p.push().at(s * (w / 2 - 0.05), y1 - 0.28, 0.16).rotX(90).torus({ R: 0.1, r: 0.045, segments: 9, tube: 4 }).pop();
}

/** A pair of doors in a deep opening with a glazed light over them. */
function doors(p, M, w, h) {
  p.mat(M.ground).door({ x: 0, y: 0, w, h, head: 'segment', rise: 0.34, reveal: 0.42, transom: 1.05, leaves: 2, mat: M.door, trimMat: M.trim, surround: false });
  if (!p.near) return;
  p.mat(M.trim).push().at(0, h + 0.3, 0.05);
  keyMask(p, M.dark, 0.5);
  p.pop();
  // the carved panels of the two leaves
  for (const s of [-1, 1]) {
    const c = (s * w) / 4, pw = w / 2 - 0.36;
    p.mat(M.door);
    for (const [y, ph] of [[0.28, 0.72], [1.2, 0.34], [1.72, h - 1.05 - 1.72 - 0.2]]) p.box({ w: pw, h: ph, d: 0.05, x: c, y, z: -0.34, open: 'k' });
    p.mat(M.frame);
    for (const [y, ph] of [[0.4, 0.48], [1.84, h - 1.05 - 1.72 - 0.44]]) p.box({ w: pw - 0.22, h: ph, d: 0.03, x: c, y, z: -0.305, open: 'k' });
  }
}

/** The ground storey and the big storey of the front and of its two short sides. */
export function walls(g, M) {
  const hole = { x: 0, y: WIN.y, w: WIN.w, h: WIN.h, head: 'round' };
  if (g.far) {
    g.wall({ path: AROUND, y: Y.foot, h: Y.belt - Y.foot, mat: M.ground });
    g.wall({ path: AROUND, y: Y.belt, h: Y.order - Y.belt, mat: M.stone });
    g.mat(M.dim);
    for (const x of [-F.bay, 0, F.bay]) g.quad([x - 1.2, Y.sill, 0.02], [x + 1.2, Y.sill, 0.02], [x + 1.2, Y.crown - 0.3, 0.02], [x - 1.2, Y.crown - 0.3, 0.02]);
    for (const [x, w, h] of DOORS) g.mat(M.doorFar).quad([x - w / 2, 0, 0.02], [x + w / 2, 0, 0.02], [x + w / 2, h, 0.02], [x - w / 2, h, 0.02]);
    g.mat(M.farWall);
    for (const s of [-1, 1]) for (const [a, b] of [[1.3, 1.85], [2.15, 3.15], [3.45, 4.02], [6.58, 7.15], [7.35, 7.9]]) { const x0 = Math.min(s * a, s * b), x1 = Math.max(s * a, s * b); g.quad([x0, Y.sill, 0.02], [x1, Y.sill, 0.02], [x1, Y.order, 0.02], [x0, Y.order, 0.02]); }
    for (const s of [-1, 1]) g.quad([s * 10.25 - 0.85, 7.95, 0.02], [s * 10.25 + 0.85, 7.95, 0.02], [s * 10.25 + 0.85, 12.7, 0.02], [s * 10.25 - 0.85, 12.7, 0.02]);
    return;
  }
  const near = g.near;
  const cut = (x0, x1, y0, y1, holes, mat) => g.mat(mat).wallOpenings({ x0, y0, w: x1 - x0, h: y1 - y0, holes: near ? holes : [], depth: 0 });
  const doorHoles = DOORS.map(([x, w, h]) => ({ x, y: 0, w, h, head: 'segment', rise: 0.34 }));
  // the corner parts, the middle a step back, the returns between them
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -F.half : F.corner, x1 = s < 0 ? -F.corner : F.half, xr = s * F.corner;
    cut(x0, x1, Y.foot, Y.belt, [doorHoles[s < 0 ? 0 : 4]], M.ground);
    cut(x0, x1, Y.belt, Y.order, [], M.stone);
    g.mat(M.stone);
    const q = [[xr, Y.foot, -F.step], [xr, Y.foot, 0], [xr, Y.attic, 0], [xr, Y.attic, -F.step]];
    g.face(s < 0 ? q.reverse() : q);
  }
  g.push().at(0, 0, -F.step);
  cut(-F.corner, F.corner, Y.foot, Y.belt, doorHoles.slice(1, 4), M.ground);
  cut(-F.corner, F.corner, Y.belt, Y.order, [-F.bay, 0, F.bay].map((x) => ({ ...hole, x })), M.wall);
  [-F.bay, 0, F.bay].forEach((x, i) => g.put(g.part((p) => bigWindow(p, M, MUSES[i])), x, 0, 0));
  const full = g.part((p) => pilaster(p, M, 1.0)), half = g.part((p) => pilaster(p, M, 0.56));
  for (const s of [-1, 1]) { g.put(full, s * F.bay / 2, 0, 0); g.put(half, s * (F.corner - 0.3), 0, 0); }
  g.pop();
  for (const [x, w, h] of DOORS) g.put(g.part((p) => doors(p, M, w, h)), x, 0.15, Math.abs(x) > F.corner ? 0 : -F.step);
  // the arms and the hanging trophies on the corner parts
  for (const s of [-1, 1]) {
    g.push().mat(M.sculpture).at(s * 10.25, 0, 0);
    g.push().at(0, 11.5, 0);
    arms(g);
    g.pop();
    g.push().at(0, 7.95, 0);
    trophies(g, 3.05, s < 0 ? 0 : 1);
    g.pop();
    g.pop();
  }
  // the short sides: one big window and two small ones under it
  const small = g.part((p) => p.mat(M.ground).window({ x: 0, y: 2.1, w: 0.95, h: 2.6, reveal: 0.3, frame: 0.07, bars: [2, 2], lit: 0.3, frameMat: M.frame, trimMat: M.trim, sill: true, surround: false }));
  const side = g.part((p) => bigWindow(p, M, null));
  for (const [a, b] of [[LEFT[0], LEFT[1]], [RIGHT[0], RIGHT[1]]]) {
    onRun(g, a, b, (len) => {
      const c = len / 2, at2 = [c - 1.5, c + 1.5];
      cut(0, len, Y.foot, Y.belt, at2.map((x) => ({ x, y: 2.1, w: 0.95, h: 2.6 })), M.ground);
      cut(0, len, Y.belt, Y.order, [{ ...hole, x: c }], M.stone);
      for (const x of at2) g.put(small, x, 0, 0);
      g.put(side, c, 0, 0);
    });
  }
  g.wall({ path: [RIGHT[1], RIGHT[2]], y: Y.foot, h: Y.order - Y.foot, mat: M.stone });
}

/** The stone foot of a straight wall from `x0` to `x1`, left out before the doors (`[axis, width]`). */
export function plinth(g, M, x0, x1, doorsAt) {
  let a = x0;
  for (const [x, w] of [...doorsAt, [x1, 0]]) {
    const b = x - w / 2;
    if (b > a + 0.05) g.mat(M.plinth).sweep({ path: [[a, 0], [b, 0]], y: Y.foot, profile: [[0.08, 0], [0.08, 0.95], [0, 1.02]], caps: true });
    a = x + w / 2;
  }
}

/** The mouldings, the entablature with its brackets, the attic, the parapet and all that stands on them. */
export function top(g, M) {
  const near = g.near, line = AROUND, attic = BLOCK;
  const run = (y, profile, mat = M.trim) => g.mat(mat).sweep({ path: line, y, profile, caps: true });
  if (g.far) {
    run(Y.order, [[0, 0], [0.7, Y.corona - Y.order], [0.75, Y.attic - Y.order], [0, Y.attic - Y.order]]);
    g.wall({ path: attic, closed: true, y: Y.attic - 0.1, h: Y.top - Y.attic + 0.1, mat: M.wall });
    g.mat(M.sheet).face(attic.map(([x, z]) => [x, Y.top, z]), { concave: true });
    for (const s of [-1, 1]) g.push().mat(M.trim).at(s * 10.2, 0, 0).extrude({ pts: [[-2.4, Y.upper], [2.4, Y.upper], [1.6, 18.2], [0, 18.8], [-1.6, 18.2]], z0: -0.6, z1: 0.1 }).pop();
    g.mat(M.sculpture).extrude({ pts: [[-2.75, Y.top], [2.75, Y.top], [0.9, 19.7], [0.45, 22], [-0.45, 22], [-0.9, 19.7]], z0: -0.8, z1: -0.2 });
    return;
  }
  // plinth, the string course over the ground storey, the dado and its sill
  if (near) {
    onRun(g, LEFT[0], LEFT[1], (len) => plinth(g, M, 0, len + 0.08, []));
    onRun(g, RIGHT[0], RIGHT[1], (len) => plinth(g, M, -0.08, len, []));
    for (const s of [-1, 1]) plinth(g, M, s < 0 ? -F.half - 0.08 : F.corner, s < 0 ? -F.corner : F.half + 0.08, [DOORS[s < 0 ? 0 : 4]]);
    g.push().at(0, 0, -F.step);
    plinth(g, M, -F.corner, F.corner, DOORS.slice(1, 4));
    g.pop();
  }
  run(Y.belt, near ? [[0, 0], [0.05, 0.04], [0.09, 0.14], [0.2, 0.2], [0.2, 0.34], [0, 0.45]] : [[0, 0], [0.2, 0.2], [0.2, 0.34], [0, 0.45]]);
  run(Y.sill - 0.12, near ? [[0, 0], [0.06, 0.03], [0.06, 0.13], [0, 0.16]] : [[0, 0], [0.06, 0.03], [0.06, 0.13], [0, 0.16]]);
  // the entablature
  run(Y.order, near ? [[0, 0], [0.08, 0], [0.08, 0.13], [0.12, 0.15], [0.12, 0.27], [0.18, 0.31], [0.18, 0.36], [0.03, 0.4], [0.03, Y.corona - Y.order]] : [[0, 0], [0.1, 0], [0.14, 0.34], [0.03, 0.4], [0.03, Y.corona - Y.order]]);
  run(Y.corona, near ? [[0.03, 0], [0.14, 0.02], [0.2, 0.09], [0.66, 0.1], [0.66, 0.27], [0.72, 0.3], [0.8, 0.44], [0.8, 0.5], [0, 0.57]] : [[0.03, 0], [0.66, 0.1], [0.8, 0.45], [0.8, 0.5], [0, 0.57]]);
  const console_ = g.part((p) => {
    p.mat(M.trim);
    if (p.mid) { box(p, -0.25, 0.25, 0.1, 0.62, 0.5, 0, 'kt'); return; }
    p.push().rotY(-90).extrude({ pts: [[0, 0], [0.2, 0.02], [0.26, 0.14], [0.24, 0.26], [0.56, 0.34], [0.6, 0.62], [0, 0.62]], z0: -0.24, z1: 0.24 }).pop();
    for (const x of [-0.15, 0, 0.15]) box(p, x - 0.045, x + 0.045, -0.12, 0.04, 0.08, 0, 'kt');
  });
  const one = near ? g.part((p) => { p.mat(M.sculpture); disc(p); }) : null;
  const yc = Y.corona - 0.52;
  const row = (len, n, pitch) => { for (let i = 0; i < n; i++) { const x = len / 2 + (i - (n - 1) / 2) * pitch; g.put(console_, x, yc, 0.03); if (one && i) g.put(one, x - pitch / 2, yc + 0.24, 0.03); } };
  onRun(g, [-F.half, 0], [-F.corner, 0], (len) => row(len, 4, 1.12));
  onRun(g, [F.corner, 0], [F.half, 0], (len) => row(len, 4, 1.12));
  onRun(g, [-F.corner, -F.step], [F.corner, -F.step], (len) => row(len, 16, 0.96));
  onRun(g, LEFT[0], LEFT[1], (len) => row(len, 8, 1.05));
  onRun(g, RIGHT[0], RIGHT[1], (len) => row(len, 6, 1.08));

  // the attic: its wall a step back, corner parts, a cornice, the parapet
  const inset = (d) => offsetPath(attic, true, -d);
  g.wall({ path: inset(0.12), closed: true, y: Y.attic - 0.06, h: Y.upper - Y.attic + 0.1, mat: M.wall });
  for (const s of [-1, 1]) g.mat(M.wall).box({ w: 4.72, h: Y.upper - Y.attic + 0.1, d: 0.4, x: s * 10.24, y: Y.attic - 0.04, z: -0.2, open: 'bt' });
  const cornice = [[-0.12, 0], [-0.04, 0.02], [0.02, 0.1], [0.26, 0.14], [0.3, 0.26], [0.36, 0.34], [0.36, 0.38], [-0.4, 0.46]];
  g.mat(M.trim).sweep({ path: attic, closed: true, y: Y.upper - 0.06, profile: near ? cornice : [[-0.12, 0], [0.26, 0.14], [0.36, 0.38], [-0.4, 0.46]] });
  g.mat(M.sheet).face(inset(0.38).map(([x, z]) => [x, Y.block + 0.1, z]), { concave: true });
  const wall2 = offsetPath(attic, false, -0.45);
  g.mat(M.wall).sweep({ path: wall2, y: Y.block, profile: [[0, 0], [0, Y.top - Y.block - 0.2], [-0.32, Y.top - Y.block - 0.2], [-0.32, 0]], caps: true });
  g.mat(M.trim).sweep({ path: wall2, y: Y.top - 0.22, profile: near ? [[0, 0], [0.08, 0.05], [0.12, 0.13], [0.12, 0.18], [-0.1, 0.22], [-0.38, 0.22], [-0.38, 0]] : [[0, 0], [0.12, 0.13], [0.12, 0.2], [-0.38, 0.22], [-0.38, 0]], caps: true });
  // the middle and the corners of the parapet stand a little forward
  g.mat(M.wall).box({ w: 5.7, h: Y.top - Y.block + 0.02, d: 0.5, x: 0, y: Y.block, z: -0.55, open: 'b' });
  g.mat(M.trim).box({ w: 5.94, h: 0.14, d: 0.66, x: 0, y: Y.top - 0.1, z: -0.52 });

  // the masks, the inscription and the years
  const face = -0.12;
  for (const s of [-1, 1]) { g.push().mat(M.sculpture).at(s * 5.2, (Y.attic + Y.upper) / 2 - 0.04, face); maskChain(g, M.dark, 4.2, 0.98); g.pop(); }
  for (const s of [-1, 1]) g.mat(M.trim).box({ w: 0.6, h: Y.upper - Y.attic, d: 0.1, x: s * 2.72, y: Y.attic - 0.03, z: face + 0.05, open: 'kbt' });
  g.mat(M.trim).box({ w: 4.5, h: 1.06, d: 0.07, x: 0, y: Y.attic + 0.4, z: face + 0.035, open: 'k' });
  g.mat(M.wall).box({ w: 4.26, h: 0.84, d: 0.02, x: 0, y: Y.attic + 0.51, z: face + 0.08, open: 'k' });
  g.text({ text: 'ЦИРКЪ ЧИНИЗЕЛЛИ', h: 0.44, w: 4.0, x: 0, y: Y.attic + 0.71, z: face + 0.095, mat: M.letters, bold: true });
  for (const s of [-1, 1]) {
    g.mat(M.sculpture).box({ w: 1.5, h: 0.6, d: 0.06, x: s * 10.24, y: Y.attic + 0.62, z: 0.03, open: 'k' });
    if (!near) continue;
    g.text({ text: s < 0 ? '1876' : '1877', h: 0.32, x: s * 10.24, y: Y.attic + 0.76, z: 0.065, mat: M.letters, bold: true });
    g.garland([s * 10.24 - 1.0, Y.attic + 0.62, 0.05], [s * 10.24 + 1.0, Y.attic + 0.62, 0.05], 0.2, 0.09);
    for (const t of [-1, 1]) g.garland([s * 10.24 + t * 0.85, Y.attic + 1.1, 0.04], [s * 10.24 + t * 1.75, Y.attic + 1.0, 0.04], 0.16, 0.07);
  }
  // the curved pediments of the corners
  for (const s of [-1, 1]) {
    g.push().at(s * 10.24, Y.upper + 0.24, 0);
    g.mat(M.trim).pediment({ type: 'segment', w: 4.55, rise: 1.66, y: 0.05, z: 0.02, cornice: { h: 0.3, proj: 0.34 }, recess: 0.12, depth: 0.75, tympanumMat: M.wall, roofMat: M.sheet, mat: M.trim });
    // the field behind the open ornament, up into the cornice
    const hw = 4.55 / 2 + 0.34, R = (hw ** 2 + 1.66 ** 2) / 3.32, a1 = Math.asin(hw / R), back = [];
    for (let i = 0; i <= 16; i++) { const a = a1 * (1 - i / 8); back.push([(R + 0.16) * Math.sin(a), 1.71 - R + (R + 0.16) * Math.cos(a)]); }
    g.mat(M.wall).extrude({ pts: back, z0: -0.7, z1: -0.11 });
    g.mat(M.sculpture).push().at(0, 0.1, 0.0);
    cornerGroup(g, 4.4, 1.62);
    g.pop();
    g.pop();
  }
  g.push().mat(M.sculpture).at(0, Y.top + 0.04, -0.7);
  lyreGroup(g, M.dark);
  g.pop();
}

/** The height of the porch over the canopy's straight edge at `x` from its middle. */
const bow = (x, w = 4.1) => CANOPY.rise * Math.max(0, 1 - (x / (w / 2)) ** 2);

/** The wrought canopy: a sheet roof on iron posts with a pierced fringe, an arched porch at each end. */
export function canopy(g, M) {
  const C = CANOPY, xe = C.porch - 2.05, xo = C.porch + 2.05, y1 = C.edge, z1 = C.d - 0.1;
  const slab = (x0, x1) => {
    g.mat(M.canopyRoof).quad([x0, y1 + 0.32, z1], [x1, y1 + 0.32, z1], [x1, C.wall, 0.05], [x0, C.wall, 0.05]);
    g.mat(M.canopyUnder).quad([x1, y1 + 0.27, z1], [x0, y1 + 0.27, z1], [x0, C.wall - 0.05, -0.1], [x1, C.wall - 0.05, -0.1]);
  };
  slab(-xe, xe);
  const n = g.near ? 12 : g.mid ? 6 : 3, arcs = [];
  for (let i = 0; i <= n; i++) { const x = -2.05 + (4.1 * i) / n; arcs.push([x, y1 + 0.3 + bow(x)]); }
  for (const s of [-1, 1]) {
    g.push().at(s * C.porch, 0, 0);
    for (let i = 0; i < n; i++) {
      const [a, ya] = arcs[i], [b, yb] = arcs[i + 1];
      g.mat(M.canopyRoof).quad([a, ya, z1 + 0.12], [b, yb, z1 + 0.12], [b, yb, 0], [a, ya, 0]);
      g.mat(M.canopyUnder).quad([b, yb - 0.05, z1 + 0.1], [a, ya - 0.05, z1 + 0.1], [a, ya - 0.05, 0], [b, yb - 0.05, 0]);
    }
    if (g.far) { g.mat(M.iron).face([...arcs.map(([x, y]) => [x, y, z1 + 0.12]).reverse(), [-2.05, y1 - 0.05, z1 + 0.12], [2.05, y1 - 0.05, z1 + 0.12]], { concave: true }); g.pop(); continue; }
    // the arched band and the straight one under it, the light between them
    const t = g.near ? 0.06 : 0.08;
    for (const zf of [z1 + 0.12]) {
      g.mat(M.iron);
      for (const [d0, d1] of g.near ? [[0, -0.09], [-0.42, -0.5]] : [[0, -0.46]]) {
        for (let i = 0; i < n; i++) {
          const [a, ya] = arcs[i], [b, yb] = arcs[i + 1];
          g.quad([a, ya + d1, zf + t], [b, yb + d1, zf + t], [b, yb + d0, zf + t], [a, ya + d0, zf + t]);
          g.quad([b, yb + d1, zf], [a, ya + d1, zf], [a, ya + d0, zf], [b, yb + d0, zf]);
          if (d0 === 0) g.quad([a, ya, zf + t], [b, yb, zf + t], [b, yb, zf], [a, ya, zf]);
          else g.quad([b, yb + d1, zf + t], [a, ya + d1, zf + t], [a, ya + d1, zf], [b, yb + d1, zf]);
        }
      }
      if (g.near) {
        // the key pattern between the bands, a palmette in the light
        for (let i = 0; i < 14; i++) {
          const x = -1.9 + (3.8 * (i + 0.5)) / 14, y = y1 + 0.3 + bow(x) - 0.42;
          g.box({ w: 0.035, h: 0.34, d: 0.03, x: x - 0.09, y, z: zf + 0.03, open: 'tb' });
          g.box({ w: 0.17, h: 0.035, d: 0.03, x: x - 0.01, y: y + 0.24, z: zf + 0.03 });
          g.box({ w: 0.035, h: 0.18, d: 0.03, x: x + 0.075, y: y + 0.08, z: zf + 0.03 });
        }
        for (const t2 of [-1, 1]) {
          g.tube({ path: [[0, y1 + 0.42, zf + 0.03], [t2 * 0.35, y1 + 0.62, zf + 0.03], [t2 * 0.8, y1 + 0.5, zf + 0.03], [t2 * 1.15, y1 + 0.32, zf + 0.03]], r: 0.03, segments: 4 });
          g.tube({ path: [[0, y1 + 0.3, zf + 0.03], [t2 * 0.25, y1 + 0.42, zf + 0.03], [t2 * 0.6, y1 + 0.34, zf + 0.03]], r: 0.025, segments: 4 });
        }
        g.ball({ rx: 0.24, ry: 0.36, rz: 0.06, y: y1 + 0.62, z: zf + 0.03, segments: 9, rings: 5 });
      }
    }
    g.pop();
  }
  if (g.far) { for (const s of [-1, 1]) for (const x of C.posts) g.mat(M.iron).box({ w: 0.12, h: y1, d: 0.12, x: s * x, y: 0, z: z1 - 0.1, open: 'tb' }); return; }
  // the fringe along the straight edge and round the porches
  const fringe = (w, turns) => {
    if (g.near) { g.push().at(0, y1 - 0.02, 0); greekKey(g, w, 0.3, turns); g.pop(); g.box({ w, h: 0.05, d: 0.06, y: y1 + 0.27, z: 0.02 }); } else g.box({ w, h: 0.3, d: 0.04, y: y1 - 0.02, z: 0.02 });
  };
  g.mat(M.iron);
  g.push().at(0, 0, z1 - 0.02);
  fringe(2 * xe, 40);
  g.pop();
  for (const s of [-1, 1]) {
    g.push().at(s * C.porch, 0, z1 + 0.13);
    fringe(4.1, 10);
    g.pop();
    // the open sides of the porch: the outer one whole, the inner one before the straight roof
    g.push().at(s * (xo + 0.01), 0, z1 / 2 + 0.06).rotY(s * 90);
    fringe(z1 + 0.1, 11);
    g.pop();
  }
  // posts with their collars and brackets; globes on the porches, lanterns on the wall
  const post = g.part((p) => {
    p.mat(M.iron);
    if (p.mid) { p.cyl({ r: 0.075, h: y1 + 0.3, segments: 5 }); return; }
    p.lathe({ profile: [[0.16, 0], [0.16, 0.16], [0.11, 0.24], [0.11, 0.85], [0.14, 0.92], [0.075, 1.02], [0.065, 3.7], [0.1, 3.78], [0.07, 3.86], [0.06, 4.35], [0.11, 4.5], [0.13, y1 - 0.1], [0.13, y1 + 0.02]], segments: 10 });
    p.box({ w: 0.13, h: 0.3, d: 0.13, y: y1 });
    for (const s of [-1, 1]) {
      p.tube({ path: [[s * 0.06, 3.86, 0], [s * 0.12, 4.35, 0], [s * 0.34, 4.72, 0], [s * 0.52, y1 - 0.03, 0]], r: 0.026, segments: 5 });
      p.push().at(s * 0.2, 4.72, 0).rotX(90).torus({ R: 0.1, r: 0.018, segments: 10, tube: 4 }).pop();
    }
  });
  for (const s of [-1, 1]) for (const x of C.posts) g.put(post, s * x, 0, z1);
  for (const s of [-1, 1]) {
    // the beams from the wall to the posts
    g.mat(M.iron).capsule([s * C.posts[0], y1 + 0.2, z1], [s * C.posts[0], C.wall - 0.12, -F.step], 0.05, 0.05, { segments: 4 });
    for (const x of C.posts.slice(1)) g.box({ w: 0.07, h: 0.12, d: z1, x: s * x, y: y1 + 0.18, z: z1 / 2, open: 'kf' });
    g.push().at(s * C.porch, y1 + 0.3 + C.rise, z1);
    g.mat(M.iron).cyl({ r: 0.05, h: 0.3, segments: 6 });
    g.mat(M.lamp).ball({ r: 0.2, y: 0.46, segments: g.seg(12, 6), rings: g.seg(8, 4) });
    if (g.near) g.mat(M.iron).lathe({ profile: [[0.12, 0.62], [0.06, 0.7], [0.03, 0.9], [0, 0.95]], segments: 7 });
    g.pop();
  }
  if (!g.near) return;
  const wallLamp = g.part((p) => {
    p.mat(M.iron).tube({ path: [[0, 0, 0], [0, 0.1, 0.24], [0, 0.32, 0.34]], r: 0.028, segments: 5 });
    p.lathe({ profile: [[0.05, 0.3], [0.11, 0.36], [0.11, 0.4], [0, 0.4]], z: 0.34, segments: 6 });
    p.mat(M.lamp).lathe({ profile: [[0.1, 0.4], [0.16, 0.8]], z: 0.34, segments: 6 });
    p.mat(M.iron).lathe({ profile: [[0.2, 0.78], [0.12, 0.94], [0.03, 1.02], [0, 1.1]], z: 0.34, segments: 6 });
  });
  for (const s of [-1, 1]) for (const x of [F.bay / 2, F.corner]) g.put(wallLamp, s * x, 2.7, x < F.corner ? -F.step : 0.02);
  // playbills in frames beside the doors
  for (const s of [-1, 1]) {
    g.push().at(s * F.bay / 2, 0, -F.step);
    g.mat(M.door).box({ w: 0.95, h: 1.35, d: 0.07, y: 1.25, z: 0.035, open: 'k' });
    g.mat(M.bill).quad([-0.4, 1.33, 0.075], [0.4, 1.33, 0.075], [0.4, 2.52, 0.075], [-0.4, 2.52, 0.075]);
    g.mat(M.billRed).quad([-0.33, 2.2, 0.08], [0.33, 2.2, 0.08], [0.33, 2.44, 0.08], [-0.33, 2.44, 0.08]);
    g.pop();
  }
}
export { DOORS };
