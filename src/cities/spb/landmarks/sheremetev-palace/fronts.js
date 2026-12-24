/**
 * Fountain House: the walls of the palace with their windows, pilasters, mouldings, the balcony and the wooden porch.
 * Pure, worker-safe.
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { TRANSOM } from '../../../../world/landmark/glazing.js';
import { FRONTS, GARDEN, Y, STEP, len, runs, outAt, pathOf } from './plan.js';
import { hood, hoodLine, headpiece, garland, leaf, stroke, scroll } from './ornament.js';

const SPLIT = 4.9; // the seam between the two storeys of wall, behind the belt
const W2 = { w: 1.2, y: Y.sill2, h: Y.head2 - Y.sill2, head: 'segment', rise: 0.1 };
const SHAPE = { A: W2, B: W2, C: W2, D: W2, F: { ...W2, y: 5.5, h: Y.head2 - 5.5 }, W: { w: 1.7, y: 5.6, h: 3.05 } };
const LOW = { w: 1.24, y: Y.sill1, h: Y.head1 - Y.sill1, head: 'segment', rise: 0.12 };

/** A window as the house has them: one pane over a transom at three fifths of the height, two leaves under it. */
export function casement(p, o) {
  if (!p.near) return void p.window({ ...o, bars: [2, TRANSOM] });
  p.window({ ...o, bars: [1, 1] });
  const z = (o.z || 0) - o.reveal + 0.03, x = o.x || 0, y = o.y || 0, t = o.h * 0.62, keep = p.cur.slice();
  p.mat(o.frameMat).box({ w: o.w, h: 0.08, d: 0.06, x, y: y + t, z, open: 'lrk' }).box({ w: 0.085, h: t, d: 0.05, x, y, z, open: 'tbk' });
  p.cur = keep;
}

function parts(g, M) {
  const glazed = { frameMat: M.frame, trimMat: M.trim, reveal: 0.24, frame: 0.08, sill: false };
  const upper = (kind) => g.part((p) => {
    const o = SHAPE[kind], plain = kind === 'D';
    p.mat(M.trim);
    casement(p, { ...o, ...glazed, lit: 0.32, surround: { type: 'architrave', w: 0.16, proj: 0.09 } });
    const line = hoodLine(p, plain ? 'B' : kind === 'F' ? 'C' : kind, Y.ear);
    // the plate between the head of the window and the hood
    const inner = line.filter(([x]) => Math.abs(x) < 0.9);
    if (p.near) {
      p.extrude({ pts: [[-0.66, 8.6], [-0.62, 8.86], [0.62, 8.86], [0.66, 8.6], [0.74, 8.6], [0.74, Y.ear], ...inner.slice().reverse(), [-0.74, Y.ear], [-0.74, 8.6]], z0: 0, z1: 0.045, back: false });
      const foot = kind === 'F' ? 5.5 : 5.95;
      for (const s of [-1, 1]) {
        p.box({ w: 0.12, h: Y.ear - foot, d: 0.055, x: s * 0.82, y: foot, z: 0.0275, open: 'kb' });
        p.box({ w: 0.17, h: 0.44, d: 0.15, x: s * 0.82, y: Y.ear - 0.44, z: 0.075, open: 'kt' });
        p.box({ w: 0.1, h: 0.42, d: 0.05, x: s * 0.68, y: 8.1, z: 0.025, open: 'k' }); // the ears of the frame
        if (!plain) for (const q of [-0.05, 0, 0.05]) p.box({ w: 0.028, h: 0.32, d: 0.03, x: s * 0.82 + q, y: Y.ear - 0.42, z: 0.165, open: 'ktb' }); // the flutes of the bracket
      }
    } else {
      p.face([[-0.8, 8.8, 0.045], [0.8, 8.8, 0.045], [0.8, Y.ear, 0.045], ...inner.slice().reverse().map(([x, y]) => [x, y, 0.045]), [-0.8, Y.ear, 0.045]], { concave: true });
    }
    hood(p, line, 0.14);
    p.mat(M.stucco);
    if (!plain) headpiece(p, 9.16, kind === 'C' || kind === 'F' ? 0.95 : 1.12, true);
    p.mat(M.trim);
    if (kind === 'A') {
      p.box({ w: 1.86, h: 0.13, d: 0.24, y: o.y - 0.13, z: 0.12, open: 'k' });
      p.mat(M.stucco);
      garland(p, o.y - 0.16, 1.7);
    } else if (kind === 'B' || kind === 'C' || plain) {
      p.box({ w: 1.42, h: 0.09, d: 0.15, y: o.y - 0.09, z: 0.075, open: 'k' });
      if (p.near) p.sweepV({ path: [[0.82, 6.0], [0.72, 5.94], [0.56, 5.82], [0.3, 5.76], [-0.3, 5.76], [-0.56, 5.82], [-0.72, 5.94], [-0.82, 6.0]], profile: [[0, 0], [0.05, 0], [0.06, 0.1], [0, 0.12]] });
      else p.quad([-0.8, 5.72, 0.03], [0.8, 5.72, 0.03], [0.8, 5.84, 0.03], [-0.8, 5.84, 0.03]);
    }
  });
  const low = (rich) => g.part((p) => {
    casement(p.mat(M.trim), { ...LOW, ...glazed, lit: 0.35, surround: { type: 'architrave', w: 0.2, proj: 0.08 } });
    p.box({ w: 1.8, h: 0.1, d: 0.18, y: LOW.y - 0.1, z: 0.09, open: 'k' });
    if (!p.near || !rich) return;
    for (const s of [-1, 1]) {
      p.box({ w: 0.12, h: 0.62, d: 0.07, x: s * 0.86, y: 2.5, z: 0.035, open: 'k' });
      p.box({ w: 0.1, h: 0.3, d: 0.05, x: s * 0.84, y: LOW.y, z: 0.025, open: 'k' });
    }
    p.mat(M.stucco).push().at(0, 3.56, 0.03);
    for (const a of [30, 60, 90, 120, 150]) leaf(p, Math.cos((a * Math.PI) / 180) * 0.08, 0, 0.24, a, 0, 0.12, 0.1, 2);
    p.push().scale(0.12, 0.13, 0.12).ball({ r: 1, segments: 6, rings: 4 }).pop();
    for (const s of [-1, 1]) stroke(p, scroll(s * 0.27, -0.02, 0.1, s < 0 ? 0 : 180, s * 1.1, 7), 0.05, 0.07);
    p.pop();
  });
  return {
    A: upper('A'), B: upper('B'), C: upper('C'), D: upper('D'), F: upper('F'),
    W: g.part((p) => {
      const o = SHAPE.W;
      casement(p.mat(M.trim), { ...o, ...glazed, lit: 0.6, surround: { type: 'band', w: 0.12, proj: 0.05 } });
      p.box({ w: 3.0, h: 0.26, d: 0.2, y: 8.78, z: 0.1, open: 'k' });
      for (const s of [-1, 1]) p.pilaster({ order: 'ionic', w: 0.34, proj: 0.16, x: s * 1.2, y: Y.foot, h: 8.78 - Y.foot });
      p.arch({ w: 2.1, rise: 1.05, thick: 0.2, depth: 0.12, y: 9.04, z: 0.12, faces: 'f' });
      if (!p.near) return;
      p.sweepV({ path: Array.from({ length: 14 }, (_, i, a = (-i / 14) * 2 * Math.PI) => [0.3 * Math.cos(a), 9.5 + 0.3 * Math.sin(a)]), closed: true, profile: [[0, 0], [0.06, 0.02], [0.05, 0.08], [0, 0.1]] });
      p.balustrade({ w: 1.7, y: 5.32, h: 0.78, z: 0.06, spacing: 0.24, pedestals: 0, thick: 0.12, mat: M.trim });
    }),
    low: low(true), lowPlain: low(false),
    pil: g.part((p) => {
      p.mat(M.trim).pilaster({ order: 'composite', w: 0.64, proj: 0.13, y: Y.foot, h: Y.cap - Y.foot });
      p.box({ w: 0.66, h: Y.bed - Y.frieze + 0.02, d: 0.12, y: Y.frieze - 0.01, z: 0.06, open: 'ktb' });
      if (!p.near) return;
      p.mat(M.stucco); // the little flower on the block of the frieze
      p.box({ w: 0.16, h: 0.05, d: 0.03, y: 10.93, z: 0.135, open: 'k' }).box({ w: 0.05, h: 0.16, d: 0.03, y: 10.875, z: 0.135, open: 'k' });
    }),
  };
}

/** One front in its own frame. */
function front(g, M, F, P, garden) {
  const L = len(F.a, F.b);
  const door = F.door || [-9, -9];
  const lows = F.up.map(([x]) => x).filter((x) => x < door[0] || x > door[1]);
  const kindOf = (x, kind) => (F.id === 'main' && kind === 'C' ? 'F' : kind);
  if (g.far) {
    for (const [x0, x1, o] of runs(F)) {
      const n = Math.max(1, F.up.filter(([x]) => x > x0 && x < x1).length);
      g.mat(garden ? M.plain : M.plainWhite).push().at(0, 0, o);
      g.quad([x0, 0, 0], [x1, 0, 0], [x1, Y.bed, 0], [x0, Y.bed, 0], [[0, 0], [n, 0], [n, 2], [0, 2]]);
      g.pop();
    }
    return;
  }
  const R = runs(F);
  R.forEach(([x0, x1, o], i) => {
    const inside = (x) => x > x0 && x < x1;
    const holes1 = g.near ? lows.filter(inside).map((x) => ({ ...LOW, x })) : [];
    const holes2 = g.near ? F.up.filter(([x]) => inside(x)).map(([x, kd]) => ({ ...SHAPE[kindOf(x, kd)], x })) : [];
    g.push().at(0, 0, o);
    g.mat(o && !garden ? M.rustic : M.wall).wallOpenings({ x0, y0: -0.4, w: x1 - x0, h: SPLIT + 0.4, holes: holes1 });
    g.mat(M.wall).wallOpenings({ x0, y0: SPLIT, w: x1 - x0, h: Y.bed + 0.1 - SPLIT, holes: holes2 });
    // the white rusticated edges
    if (o || F.id === 'main') {
      const w = F.pil.length > 6 ? 0.32 : 0.56;
      g.mat(M.quoin);
      for (const [x, yes] of [[x0 + w / 2, x0 < 0.01 || F.id !== 'main'], [x1 - w / 2, x1 > L - 0.01 || F.id !== 'main']]) if (yes && !garden) g.box({ w, h: Y.cap - Y.foot, d: 0.07, x, y: Y.foot, z: 0.035, open: 'ktb' });
    }
    g.pop();
    if (i + 1 < R.length) {
      const a = o, b = R[i + 1][2];
      g.mat(M.wall).quad([x1, -0.4, a], [x1, -0.4, b], [x1, Y.bed, b], [x1, Y.bed, a]);
    }
  });
  for (const [x, kd] of F.up) g.put(P[kindOf(x, kd)], x, 0, outAt(F, x));
  for (const x of lows) g.put(garden ? P.lowPlain : P.low, x, 0, outAt(F, x));
  for (const x of F.pil) {
    g.put(P.pil, x, 0, outAt(F, x));
    if (x > door[0] - 0.6 && x < door[1] + 0.6) continue;
    g.mat(M.quoin).box({ w: 0.72, h: 4.66 - Y.plinth, d: 0.08, x, y: Y.plinth, z: outAt(F, x) + 0.04, open: 'ktb' });
  }
}

/** The balcony of the middle on its brackets. */
function balcony(g, M) {
  const half = 6.4, d = 1.55, y = 5.02, z0 = STEP;
  g.mat(M.rail);
  g.box({ w: 2 * half, h: 0.34, d, y, z: z0 + d / 2, open: 'k' });
  g.sweep({ path: [[-half, z0], [-half, z0 + d], [half, z0 + d], [half, z0]], y: y + 0.12, profile: [[0, 0], [0.06, 0.04], [0.1, 0.14], [0.1, 0.24], [0, 0.26]], caps: false });
  const top = y + 0.34, h = 0.92, zf = z0 + d - 0.1;
  for (const [x0, x1, zz, side] of [[-half + 0.08, half - 0.08, zf, 0], [-half + 0.08, 0, 0, 1], [half - 0.08, 0, 0, 1]]) {
    if (side) {
      g.box({ w: 0.12, h: 0.1, d, x: x0, y: top + h - 0.1, z: z0 + d / 2, open: 'k' });
      g.box({ w: 0.1, h: 0.08, d, x: x0, y: top + 0.04, z: z0 + d / 2, open: 'k' });
    } else {
      g.box({ w: x1 - x0 + 0.16, h: 0.1, d: 0.14, x: (x0 + x1) / 2, y: top + h - 0.1, z: zz });
      g.box({ w: x1 - x0, h: 0.08, d: 0.1, x: (x0 + x1) / 2, y: top + 0.04, z: zz });
    }
  }
  const posts = Array.from({ length: 6 }, (_, i) => -half + 0.08 + (i * (2 * half - 0.16)) / 5);
  for (const x of posts) g.box({ w: 0.16, h, d: 0.16, x, y: top, z: zf, open: 'b' });
  if (g.near) {
    const b = g.part((p) => p.mat(M.baluster).lathe({ profile: [[0.045, 0], [0.045, 0.06], [0.03, 0.1], [0.065, 0.3], [0.03, 0.52], [0.05, 0.6], [0.045, 0.7]], segments: 6, capTop: false, capBottom: false }));
    const n = 48;
    for (let i = 0; i < n; i++) {
      const x = -half + 0.2 + ((i + 0.5) * (2 * half - 0.4)) / n;
      if (posts.every((q) => Math.abs(q - x) > 0.13)) g.put(b, x, top + 0.12, zf);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.put(b, s * (half - 0.08), top + 0.12, z0 + 0.15 + i * 0.27);
  } else g.mat(M.baluster).box({ w: 2 * half - 0.3, h: 0.62, d: 0.04, y: top + 0.14, z: zf, open: 'tblr' });
  // the brackets: an S of wood under each end and between
  g.mat(M.rail);
  for (const x of [-6.1, -4.35, 4.35, 6.1]) {
    g.push().at(x, 0, z0).rotY(-90);
    g.extrude({ pts: [[0, 4.05], [0.16, 4.08], [0.24, 4.3], [0.2, 4.52], [0.5, 4.72], [1.05, 4.84], [1.2, y], [0, y]], z0: -0.12, z1: 0.12 });
    g.pop();
  }
}

/** The glazed wooden porch under the balcony: three bays, the middle one with an arched light over the door. */
function porch(g, M) {
  const half = 3.7, z = STEP + 1.3, h = 4.95;
  if (g.mid) {
    g.mat(M.wood).box({ w: 2 * half, h, d: 1.3, z: STEP + 0.65, open: 'ktb' });
    g.mat(M.dark);
    for (const x of [-2.55, 0, 2.55]) g.quad([x - 0.75, 0.3, z + 0.03], [x + 0.75, 0.3, z + 0.03], [x + 0.75, 3.6, z + 0.03], [x - 0.75, 3.6, z + 0.03]);
    return;
  }
  g.mat(M.wood);
  const holes = [{ x: 0, y: 0.12, w: 1.9, h: 4.1, head: 'segment', rise: 0.55 }, ...[-2.55, 2.55].flatMap((x) => [{ x, y: 1.15, w: 1.35, h: 1.55 }, { x, y: 2.95, w: 1.35, h: 0.8, head: 'segment', rise: 0.2 }])];
  g.wallOpenings({ x0: -half, y0: 0, w: 2 * half, h, holes, depth: 0.12, z });
  for (const s of [-1, 1]) {
    const x = s * half, a = [x, 0, STEP], b = [x, 0, z], q = [[a, b], [b, a]][s < 0 ? 0 : 1];
    g.quad(q[0], q[1], [x, h, q[1][2]], [x, h, q[0][2]]);
  }
  const lights = { frameMat: M.woodDark, trimMat: M.wood, reveal: 0.12, frame: 0.07, sill: false, lit: 1, glass: 'hall', surround: { type: 'architrave', w: 0.12, proj: 0.05 } };
  g.window({ x: 0, y: 2.75, w: 1.9, h: 1.47, head: 'segment', rise: 0.55, z, ...lights, bars: [2, 1] });
  for (const x of [-2.55, 2.55]) {
    g.window({ x, y: 1.15, w: 1.35, h: 1.55, z, ...lights, bars: [2, 1] });
    g.window({ x, y: 2.95, w: 1.35, h: 0.8, head: 'segment', rise: 0.2, z, ...lights, bars: [2, 1] });
    g.mat(M.wood).box({ w: 1.5, h: 0.62, d: 0.05, x, y: 0.3, z: z + 0.025, open: 'k' });
    g.mat(M.woodDark).box({ w: 1.2, h: 0.36, d: 0.03, x, y: 0.43, z: z + 0.06, open: 'k' });
  }
  // the double door
  g.mat(M.glassy || M.dark);
  for (const s of [-1, 1]) {
    g.window({ x: s * 0.47, y: 1.05, w: 0.62, h: 1.45, z: z - 0.08, ...lights, surround: false, bars: [1, 1], reveal: 0.03 });
    g.mat(M.wood);
    g.box({ w: 0.16, h: 2.5, d: 0.08, x: s * 0.86, y: 0.12, z: z - 0.1, open: 'k' }).box({ w: 0.15, h: 2.5, d: 0.08, x: s * 0.08, y: 0.12, z: z - 0.1, open: 'k' });
    g.box({ w: 0.95, h: 0.93, d: 0.08, x: s * 0.47, y: 0.12, z: z - 0.1, open: 'k' }).box({ w: 0.95, h: 0.25, d: 0.08, x: s * 0.47, y: 2.5, z: z - 0.1, open: 'k' });
    g.mat(M.woodDark).box({ w: 0.6, h: 0.55, d: 0.03, x: s * 0.47, y: 0.3, z: z - 0.05, open: 'k' });
  }
  // posts, the carved head of the arch, a cornice
  g.mat(M.wood);
  for (const x of [-3.58, -1.6, -1.2, 1.2, 1.6, 3.58]) {
    g.box({ w: 0.2, h: 4.4, d: 0.12, x, y: 0.12, z: z + 0.06, open: 'kb' });
    g.box({ w: 0.28, h: 0.2, d: 0.18, x, y: 4.3, z: z + 0.09, open: 'k' });
  }
  g.box({ w: 2 * half + 0.24, h: 0.28, d: 0.2, y: 4.6, z: z + 0.1, open: 'k' });
  g.mat(M.woodDark).push().at(0, 4.35, z + 0.03);
  for (const a of [40, 65, 90, 115, 140]) leaf(g, Math.cos((a * Math.PI) / 180) * 0.1, -0.05, 0.3, a, 0, 0.14, 0.08, 2);
  for (const s of [-1, 1]) stroke(g, scroll(s * 0.4, -0.05, 0.17, s < 0 ? 0 : 180, s * 1.2, 9), 0.07, 0.07);
  g.pop();
  g.mat(M.base).box({ w: 8, h: 0.14, d: 0.6, y: -0.02, z: z + 0.3 });
}

export function fronts(g, k, M) {
  const P = g.far ? null : parts(g, M);
  for (const F of FRONTS) onRun(g, F.a, F.b, () => front(g, M, F, P, false));
  for (const F of GARDEN) onRun(g, F.a, F.b, () => front(g, M, F, P, true));
  // the blind end of the northern wing over the low range
  g.mat(M.wall).quad([-44.6, -0.4, -33.62], [-44.6, -0.4, -13.42], [-44.6, Y.bed, -13.42], [-44.6, Y.bed, -33.62]);
  const court = [...FRONTS], garden = [...GARDEN];
  const press = (F) => F.pil.map((x) => [x - 0.4, x + 0.4, 0.1]);
  const bodyCornice = [[0, 0], [0.08, 0.05], [0.14, 0.16], [0.36, 0.22], [0.4, 0.36], [0.5, 0.48], [0.52, 0.59], [0, 0.62]];
  for (const [list, order] of [[court, true], [garden, false]]) {
    const path = pathOf(list, order && g.near ? press : null), flat = pathOf(list);
    g.mat(M.trim);
    if (g.far) {
      g.sweep({ path: flat, y: Y.bed, profile: [[0, 0], [0.45, 0.35], [0.5, 0.59]], caps: false });
      continue;
    }
    if (g.near) {
      g.sweep({ path, y: Y.cap, profile: [[0, 0], [0.05, 0], [0.05, 0.09], [0.1, 0.12], [0.1, 0.2], [0, 0.24]], caps: false });
      g.sweep({ path, y: 4.6, profile: [[0, 0], [0.06, 0.01], [0.06, 0.1], [0.02, 0.13], [0.02, 0.32], [0.1, 0.4], [0.22, 0.48], [0.22, 0.6], [0, 0.72]], caps: false });
      g.mat(M.base).sweep({ path: flat, y: -0.4, profile: [[0.1, 0], [0.1, 1.14], [0, 1.24]], caps: false });
      g.mat(M.trim);
    } else {
      g.sweep({ path: flat, y: Y.cap, profile: [[0, 0], [0.08, 0.04], [0, 0.22]], caps: false });
      g.sweep({ path: flat, y: 4.6, profile: [[0, 0], [0.2, 0.42], [0, 0.72]], caps: false });
      g.mat(M.base).sweep({ path: flat, y: -0.4, profile: [[0.1, 0], [0.1, 1.14], [0, 1.24]], caps: false });
      g.mat(M.trim);
    }
    g.sweep({ path, y: Y.bed, profile: g.near ? bodyCornice : [[0, 0], [0.14, 0.18], [0.46, 0.36], [0.52, 0.6], [0, 0.62]], caps: false });
  }
  if (g.far) {
    g.mat(M.rail).box({ w: 12.8, h: 1.2, d: 1.4, y: 5.02, z: STEP + 0.75, open: 'k' });
    g.mat(M.wood).box({ w: 7.4, h: 4.95, d: 1.3, z: STEP + 0.65, open: 'ktb' });
    return;
  }
  balcony(g, M);
  porch(g, M);
  // the rain pipes in the corners of the parts that step forward
  if (g.near) {
    g.mat(M.metal);
    for (const x of [-13.75, 13.75]) {
      g.cyl({ r: 0.07, h: Y.bed - 0.3, x, y: 0.15, z: 0.16, segments: 6 });
      g.cyl({ r: 0.07, r2: 0.16, h: 0.3, x, y: Y.bed - 0.15, z: 0.16, segments: 6 });
      g.capsule([x, 0.2, 0.16], [x, 0.05, 0.36], 0.07, 0.07, { segments: 6, rings: 1 });
    }
  }
}
