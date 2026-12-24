/**
 * Hotel Astoria: the two street fronts of fourteen axes and the granite ground floor with its arches. Pure, worker-safe.
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { stroke, leaf } from '../passage/ornament.js';
import { TRANSOM } from '../../../../world/landmark/glazing.js';
import { N, W, E, S, Y, WEST, SOUTH } from './plan.js';
import { panel, festoon, drop, mask, medallion, fluted, balcony, polyBalcony, awning, lantern, ovalFrame, putto, arabesque, urn } from './ornament.js';

const ARCH = { w: 2.45, y: 0.42, h: 3.9 }; // spring 3.1, crown 4.32
const F1 = { w: 1.2, y: 5.95, h: 1.65 };
const F3 = { w: 1.35, y: 9.35, h: 2.0 };
const F4 = { w: 1.35, y: 12.95, h: 1.85 };
const F5 = { w: 1.35, y: 16.45, h: 1.9 };
const F6 = { w: 1.25, y: 20.0, h: 1.65 };
const GATE = { w: 2.65, y: 0.02, h: 4.3 }, ENTRY = { w: 3.3, y: 0.02, h: 4.85 }, NICHE = { w: 1.9, y: 0.02, h: 3.95 }, SIDE = { w: 2.45, y: 0.02, h: 4.3 };

/** A window with two casements under a transom, set in its flat frame; drawn at x = 0 with the sill at y = 0. */
function casement(g, M, f, o = {}) {
  g.window({ w: f.w, h: f.h, reveal: 0.2, frame: 0.075, bars: [2, g.mid ? TRANSOM : 1], frameMat: M.frame, lit: 0.42, glass: 'room', sill: o.sill === false ? false : { h: 0.09, proj: 0.12 }, trimMat: M.ledge, surround: o.surround === undefined ? { type: 'band', w: 0.13, proj: 0.035, mat: M.wall } : o.surround });
  if (!g.near) return;
  g.push().mat(M.frame);
  g.box({ w: f.w, h: 0.1, d: 0.07, x: 0, y: f.h * 0.7, z: -0.14, open: 'klr' });
  g.pop();
}

/** The tall arched window of the ground floor in its timber frame: an inner arch and rays in the head. */
export function archWindow(g, M, f = ARCH) {
  const r = f.w / 2, ys = f.h - r;
  g.window({ w: f.w, h: f.h, head: 'round', reveal: 0.36, frame: 0.12, bars: g.mid ? [3, 4] : [1, 1], frameMat: M.timber, lit: 0.85, glass: 'room', sill: false, trimMat: g.mid ? M.granite : undefined });
  if (!g.near) return;
  g.push().at(0, 0, -0.32).mat(M.timber);
  const bar = (x0, y0, x1, y1) => g.box({ w: x1 - x0, h: y1 - y0, d: 0.05, x: (x0 + x1) / 2, y: y0, z: 0.03, open: 'k' });
  for (const s of [-1, 1]) {
    bar(s * r * 0.5 - 0.05, 0, s * r * 0.5 + 0.05, ys);
    bar(s * r * 0.77 - 0.02, 0, s * r * 0.77 + 0.02, ys);
  }
  bar(-0.02, 0, 0.02, ys);
  bar(-r, ys - 0.06, r, ys + 0.06);
  for (const t of [0.2, 0.47, 0.74]) bar(-r, ys * t - 0.02, r, ys * t + 0.02);
  const arc = (q, w) => stroke(g, Array.from({ length: 13 }, (_, i) => [-q * Math.cos((i / 12) * Math.PI), ys + q * Math.sin((i / 12) * Math.PI)]), w, 0.05);
  arc(r * 0.5, 0.09);
  for (const a of [30, 60, 90, 120, 150]) {
    const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
    stroke(g, [[c * r * 0.5, ys + s * r * 0.5], [c * r * 0.96, ys + s * r * 0.96]], 0.045, 0.05);
  }
  g.pop();
}

/** The dressings of an arched opening: a thin fillet round the arch, the mask on the keystone, the block above it. */
function archTrim(g, M, f, withMask = true) {
  if (!g.near) return;
  g.push().mat(M.smooth);
  const r = f.w / 2, ys = f.y + f.h - r, pts = [[-r, f.y]];
  for (let i = 0; i <= 12; i++) pts.push([-r * Math.cos((i / 12) * Math.PI), ys + r * Math.sin((i / 12) * Math.PI)]);
  pts.push([r, f.y]);
  g.sweepV({ path: pts, profile: [[0, 0], [0.045, 0], [0.045, 0.1], [0, 0.14]] });
  if (withMask) {
    g.push().at(0, 0, 0.05);
    mask(g, 0, 4.72, 0.44);
    g.pop();
    g.box({ w: 0.62, h: 0.52, d: 0.07, x: 0, y: 5.02, z: 0.035, open: 'k' });
  }
  g.pop();
}

/** A window of the first floor in the granite: a ledge on two brackets. */
function graniteWindow(g, M) {
  g.push().mat(M.smooth);
  g.window({ w: F1.w, h: F1.h, reveal: 0.28, frame: 0.075, bars: [2, g.mid ? TRANSOM : 1], frameMat: M.frame, lit: 0.42, glass: 'room', sill: false });
  if (g.near) {
    g.box({ w: 1.66, h: 0.15, d: 0.2, x: 0, y: -0.17, z: 0.1, open: 'k' });
    for (const s of [-1, 1]) g.box({ w: 0.16, h: 0.2, d: 0.14, x: s * 0.66, y: -0.37, z: 0.07, open: 'k' });
    g.push().mat(M.frame).box({ w: F1.w, h: 0.09, d: 0.06, x: 0, y: F1.h * 0.7, z: -0.22, open: 'klr' });
    g.pop();
  }
  g.pop();
}

/** Everything over and under a window of the third floor (origin: the axis, y absolute). */
function thirdFloor(g, M, type) {
  const T = type.toUpperCase(), top = F3.y + F3.h;
  g.mat(M.relief);
  if (T === 'P') {
    g.mat(M.ledge);
    g.sweep({ path: [[-1.0, 0], [-1.0, 0.02], [1.0, 0.02], [1.0, 0]], y: 11.9, profile: [[0, 0], [0.08, 0.05], [0.2, 0.09], [0.24, 0.12], [0.24, 0.2], [0, 0.23]], caps: false });
    if (g.near) {
      g.mat(M.relief);
      g.box({ w: 1.7, h: 0.32, d: 0.05, x: 0, y: top + 0.2, z: 0.025, open: 'k' });
      for (const s of [-1, 1]) {
        g.box({ w: 0.16, h: 0.4, d: 0.13, x: s * 0.86, y: 11.5, z: 0.065, open: 'k' });
        drop(g, s * 0.86, 10.75, 11.5, 0.15, 0.09);
      }
      g.push().at(0, 0, 0.06);
      medallion(g, 12.12);
      g.pop();
    }
  } else if (T === 'G') {
    if (g.near) {
      panel(g, 0, top + 0.05, 1.5, 1.32, 0.04);
      g.push().at(0, 0, 0.04);
      festoon(g, -0.62, 0.62, 12.46, 0.26, 0.13, 0.09);
      for (const s of [-1, 1]) leaf(g, s * 0.62, 12.46, 0.42, -90, 0, 0.12, 0.07, 3);
      mask(g, 0, 11.86, 0.24, false);
      leaf(g, 0, 11.72, 0.24, -90, 0, 0.13, 0.05, 2);
      g.pop();
    } else g.box({ w: 1.5, h: 1.32, d: 0.04, x: 0, y: top + 0.05, z: 0.02, open: 'k' });
  } else {
    // the great window over the entrance: festoons at the sides, two putti on the cornice, the cartouche between them
    g.mat(M.ledge);
    g.sweep({ path: [[-1.12, 0], [-1.12, 0.05], [1.12, 0.05], [1.12, 0]], y: 11.72, profile: [[0, 0], [0.1, 0.06], [0.22, 0.12], [0.3, 0.16], [0.3, 0.28], [0, 0.32]], caps: false });
    if (g.near) {
      g.mat(M.relief);
      for (const s of [-1, 1]) {
        g.box({ w: 0.24, h: 2.4, d: 0.06, x: s * 0.96, y: 9.32, z: 0.03, open: 'k' });
        drop(g, s * 0.96, 9.5, 11.5, 0.24, 0.15);
      }
      g.push().at(0, 12.02, 0.05).scale(1.25, 1.22, 1.2);
      putto(g, -1);
      putto(g, 1);
      festoon(g, -0.42, 0.42, 0.42, 0.16, 0.13, 0.16);
      g.pop();
      g.push().at(0, 11.85, 0.3).scale(1, 1.35, 0.6);
      g.ball({ r: 0.24, segments: 10, rings: 6 });
      g.pop();
    } else g.box({ w: 1.7, h: 0.75, d: 0.2, x: 0, y: 12.0, z: 0.1, open: 'kb' });
  }
  g.mat(M.wall);
  if (T === 'S') polyBalcony(g.mat(M.ledge), 8.05, 4.3, 1.15);
  else if (type === T) balcony(g.mat(M.ledge), 8.05, 2.15, 0.5);
  else if (g.near) {
    g.mat(M.ledge).box({ w: 1.72, h: 0.13, d: 0.2, x: 0, y: 9.2, z: 0.1, open: 'k' });
    for (const s of [-1, 1]) g.box({ w: 0.16, h: 0.26, d: 0.14, x: s * 0.62, y: 8.94, z: 0.07, open: 'k' });
    g.mat(M.relief);
    panel(g, 0, 8.15, 1.3, 0.7, 0.03);
  }
}

/** The panel between the windows of the fourth and the fifth floor. */
function between(g, M, type) {
  g.mat(M.relief);
  if (type === 'A') return panel(g, 0, 14.98, 1.45, 1.12, 0.04, 0.16);
  g.box({ w: 1.45, h: 1.2, d: 0.04, x: 0, y: 14.95, z: 0.02, open: 'k' });
  for (let i = 0; i < 6; i++) {
    const x = -0.55 + i * 0.22;
    g.quad([x - 0.075, 15.05, 0.043], [x, 15.05, 0.075], [x, 15.7, 0.075], [x - 0.075, 15.7, 0.043]);
    g.quad([x, 15.05, 0.075], [x + 0.075, 15.05, 0.043], [x + 0.075, 15.7, 0.043], [x, 15.7, 0.075]);
  }
  g.push().at(0, 15.72, 0.05).scale(0.26, 0.3, 0.1);
  g.ball({ r: 1, segments: 9, rings: 4 });
  g.pop();
  for (const s of [-1, 1]) leaf(g, s * 0.2, 15.82, 0.42, s < 0 ? 170 : 10, s * -30, 0.15, 0.12, 3);
}

function pipeRun(g, M, x, top, foot, off) {
  if (g.far) return;
  g.push().mat(M.pipe);
  if (foot < 1) {
    // from the cornice down the plaster, round the granite belt, down to the pavement
    const path = [[x, top, 0.52], [x, top - 0.45, 0.5], [x, top - 0.95, 0.17], [x, 8.35, 0.17], [x, 7.85, off], [x, 0.42, off], [x, 0.2, off + 0.22]];
    g.tube({ path, r: 0.085, segments: g.seg(8, 4) });
    if (g.near) for (const y of [17, 14.5, 12, 9.5, 6.4, 3.6, 1.6]) g.box({ w: 0.23, h: 0.06, d: y > 8 ? 0.27 : off + 0.1, x, y, z: (y > 8 ? 0.27 : off + 0.1) / 2, open: 'k' });
  } else g.tube({ path: [[x, top, 0.34], [x, top - 0.18, 0.32], [x, top - 0.42, 0.16], [x, foot + 0.25, 0.16], [x, foot + 0.12, 0.3]], r: 0.075, segments: g.seg(8, 4) });
  g.pop();
}

const spans = (spec) => spec.axes.map((x, i) => [i ? (spec.axes[i - 1] + x) / 2 : 0, i + 1 < spec.axes.length ? (spec.axes[i + 1] + x) / 2 : spec.len]);
const groundHole = { A: ARCH, W: ARCH, G: GATE, E: ENTRY, N: NICHE, C: SIDE };

/** One street front from x = 0 to x = `spec.len` in its own frame. */
function front(g, k, M, spec) {
  const near = g.near, { axes, len } = spec, sp = spans(spec);
  // the walls: strips from pier to pier with their holes, or whole sheets
  if (near) {
    axes.forEach((x, i) => {
      const [a, b] = sp[i], w = b - a, gh = groundHole[spec.ground[i]];
      g.mat(M.granite);
      g.wallOpenings({ x0: a, y0: 0, w, h: Y.belt, holes: [{ x, y: gh.y, w: gh.w, h: gh.h, head: 'round' }, { x, y: F1.y, w: F1.w, h: F1.h - 0.001 }] });
      g.mat(M.wall);
      g.wallOpenings({ x0: a, y0: Y.belt, w, h: Y.frieze + 0.1 - Y.belt, holes: [F3, F4, F5].map((f) => ({ x, y: f.y, w: f.w, h: f.h })) });
      g.wallOpenings({ x0: a, y0: Y.cornice - 0.1, w, h: Y.attic + 0.1 - Y.cornice + 0.1, holes: [{ x, y: F6.y, w: F6.w, h: F6.h }] });
    });
  } else {
    const q = (y0, y1) => g.quad([0, y0, 0], [len, y0, 0], [len, y1, 0], [0, y1, 0]);
    g.mat(M.granite);
    q(0, Y.belt);
    g.mat(M.wall);
    q(Y.belt, Y.frieze + 0.1);
    q(Y.cornice - 0.1, Y.attic + 0.1);
  }
  // parts that are repeated
  const parts = {
    F1: g.part((p) => graniteWindow(p, M)),
    F3: g.part((p) => { p.mat(M.wall); casement(p, M, F3); }),
    F4: g.part((p) => { p.mat(M.wall); casement(p, M, F4); }),
    F5: g.part((p) => { p.mat(M.wall); casement(p, M, F5); }),
    F6: g.part((p) => { p.mat(M.wall); casement(p, M, F6, { sill: { h: 0.08, proj: 0.1 } }); }),
    arch: g.part((p) => { p.mat(M.smooth); archWindow(p, M); }),
    trim: g.part((p) => archTrim(p, M, ARCH)),
    flute: g.part((p) => { p.mat(M.pier); fluted(p, 0, 1.45, 8.0, Y.frieze); }),
    urn: g.part((p) => { p.mat(M.relief); urn(p); }),
    A: g.part((p) => between(p, M, 'A')),
    B: g.part((p) => between(p, M, 'B')),
    arab: near ? g.part((p) => { p.mat(M.relief); arabesque(p, 0, 20.25, 0.5, 1.75); }) : null,
  };
  const thirds = {};
  const bars = near ? g.part((p) => grille(p, M)) : null;
  const awn = g.part((p) => awning(p, M, ARCH.w));
  axes.forEach((x, i) => {
    g.put(parts.F1, x, F1.y, 0);
    g.put(parts.F3, x, F3.y, 0);
    g.put(parts.F4, x, F4.y, 0);
    g.put(parts.F5, x, F5.y, 0);
    g.put(parts.F6, x, F6.y, 0);
    if (near) g.put(parts[spec.panel[i]], x, 0, 0);
    const t = spec.third[i];
    thirds[t] = thirds[t] || g.part((p) => thirdFloor(p, M, t));
    g.put(thirds[t], x, 0, 0);
    if (near && spec.panel[i] === 'B') for (const s of [-1, 1]) g.put(parts.arab, x + s * 0.98, 0, 0);
    const q = spec.ground[i];
    if (q === 'A' || q === 'W') {
      g.put(parts.arch, x, ARCH.y, 0);
      g.put(parts.trim, x, 0, 0);
      if (bars) g.put(bars, x, 0, 0);
      if (q === 'A') g.put(awn, x, 3.05, 0);
    } else g.with(() => (q === 'G' ? gate : q === 'E' ? entrance : q === 'C' ? sideEntrance : blindDoor)(g.at(x, 0, 0), k, M));
  });
  // the piers between the axes
  for (let i = 0; i + 1 < axes.length; i++) {
    const x = (axes[i] + axes[i + 1]) / 2, kind = spec.piers[i];
    if (kind === 'f') g.put(parts.flute, x, 0, 0);
    else if (near) {
      g.mat(M.pier);
      g.box({ w: 1.3, h: Y.frieze - 8.0, d: 0.06, x, y: 8.0, z: 0.03, open: 'kb' });
      if (kind === 'p') panel(g.mat(M.wall), x, 9.2, 0.95, 8.6, 0.09);
    }
    if (kind === 'f') g.put(parts.urn, x, Y.cornice + 0.02, 0.33);
    else g.mat(M.relief).box({ w: 1.0, h: 0.34, d: 0.36, x, y: Y.cornice, z: 0.24, open: 'kb' });
  }
  if (spec.endPiers[1] === 'f') {
    g.put(parts.flute, len - 0.95, 0, 0);
    g.put(parts.urn, len - 0.72, Y.cornice + 0.02, 0.33);
  }
  for (const x of spec.pipes) pipeRun(g, M, x, 19.35, 0, 0.13);
  for (const x of spec.atticPipes) pipeRun(g, M, x, 22.62, 20.0, 0);
}

/** The low iron grille before the arched windows. */
function grille(g, M) {
  g.push().mat(M.iron);
  const w = ARCH.w - 0.1, y0 = 0.42, y1 = 2.5;
  for (const y of [y0 + 0.05, y0 + 1.05, y1]) g.box({ w, h: 0.035, d: 0.035, x: 0, y, z: 0.04 });
  const n = 15;
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + (w * i) / n;
    g.quad([x - 0.011, y0, 0.05], [x + 0.011, y0, 0.05], [x + 0.011, y1 + 0.08, 0.05], [x - 0.011, y1 + 0.08, 0.05]);
    g.quad([x, y0, 0.03], [x, y0, 0.055], [x, y1 + 0.08, 0.055], [x, y1 + 0.08, 0.03]);
  }
  g.mat(M.smooth).box({ w: ARCH.w + 0.2, h: 0.14, d: 0.16, x: 0, y: ARCH.y - 0.14, z: 0.08, open: 'k' });
  g.pop();
}

/** An arched leaf on the wall face for the middle level. */
function midArch(g, k, mat, f) {
  g.mat(mat).face(k.openingOutline({ x: 0, y: f.y, w: f.w, h: f.h, head: 'round' }, 6).map((p) => [p[0], p[1], 0.05]));
}

/** The carriage gate at the joint with the Angleterre: iron leaves, a stone lintel, a grille in the head. */
function gate(g, k, M) {
  const r = GATE.w / 2, ys = GATE.h - r;
  if (g.mid) return midArch(g, k, M.dark, GATE);
  g.mat(M.granite);
  g.door({ w: GATE.w, h: GATE.h, head: 'round', reveal: 0.5, mat: M.dark, panels: g.near ? [2, 4] : undefined, transom: 0, leaves: 2 });
  if (!g.near) return;
  archTrim(g, M, GATE, true);
  g.push().mat(M.smooth).box({ w: GATE.w, h: 0.28, d: 0.3, x: 0, y: ys - 0.1, z: -0.3, open: 'klr' });
  g.mat(M.iron);
  for (let i = 1; i < 12; i++) {
    const x = -r + (GATE.w * i) / 12, h = Math.sqrt(Math.max(0, r * r - x * x));
    g.box({ w: 0.03, h: h - 0.05, d: 0.03, x, y: ys + 0.18, z: -0.35, open: 'tb' });
  }
  g.pop();
}

/** A blind arched niche with a small door under a triangular pediment. */
function blindDoor(g, k, M) {
  const r = NICHE.w / 2;
  g.mat(M.granite);
  const back = 0.28;
  if (g.near) {
    const pts = [[-r, NICHE.y], [r, NICHE.y]], arc = [];
    for (let i = 0; i <= 12; i++) arc.push([r * Math.cos((i / 12) * Math.PI), NICHE.h - r + NICHE.y + r * Math.sin((i / 12) * Math.PI)]);
    const out = [...pts, ...arc];
    const keep = g.cur[7];
    for (let i = 1; i < out.length; i++) {
      const a = out[i], b = out[(i + 1) % out.length];
      g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -back], [a[0], a[1], -back]);
    }
    g.cur[7] = Math.round(keep * 0.9);
    g.wallOpenings({ x0: -r - 0.05, y0: 0, w: NICHE.w + 0.1, h: NICHE.h + 0.1, z: -back, holes: [{ x: 0, y: 0.03, w: 1.05, h: 2.15 }] });
    g.cur[7] = keep;
  }
  g.push().at(0, 0, g.near ? -back : 0);
  g.mat(M.smooth);
  g.door({ w: 1.05, h: 2.15, y: 0.03, reveal: 0.14, mat: M.dark, panels: [1, 3], leaves: 2, surround: { type: 'band', w: 0.12, proj: 0.06 }, pediment: { type: 'triangle', h: 0.12, proj: 0.16, gap: 0.05 } });
  g.pop();
  archTrim(g, M, NICHE, true);
}

const plate = (g, M, x, y, w, h, words) => {
  g.mat(M.brass).box({ w, h, d: 0.04, x, y, z: 0.02, open: 'k' });
  g.mat(M.dark).box({ w: w - 0.08, h: h - 0.08, d: 0.012, x, y: y + 0.04, z: 0.046, open: 'k' });
  g.text({ text: words, h: h * 0.16, w: w - 0.16, x, y: y + h * 0.42, z: 0.055, font: 'serif', bold: true, mat: M.gold });
};

/** The main entrance under its ribbed canopy: carved timber, two leaves with side lights, the lunette. */
function entrance(g, k, M) {
  const r = ENTRY.w / 2, ys = ENTRY.h - r;
  g.mat(M.smooth);
  if (g.near) {
    const out = k.openingOutline({ x: 0, y: ENTRY.y, w: ENTRY.w, h: ENTRY.h, head: 'round' }, g.seg(12, 6));
    for (let i = 1; i < out.length; i++) {
      const a = out[i], b = out[(i + 1) % out.length];
      g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -0.55], [a[0], a[1], -0.55]);
    }
    g.push().at(0, 0, -0.5).mat(M.dark);
    g.face(out.map((p) => [p[0], p[1], -0.02]));
    // the lunette: a carved field between two quarter panels
    g.mat(M.timber);
    const arc = (q, w, a0 = 0, a1 = 180) => stroke(g, Array.from({ length: 15 }, (_, i) => [-q * Math.cos(((a0 + ((a1 - a0) * i) / 14) * Math.PI) / 180), ys + q * Math.sin(((a0 + ((a1 - a0) * i) / 14) * Math.PI) / 180)]), w, 0.09);
    arc(r - 0.1, 0.2);
    const field = Array.from({ length: 25 }, (_, i, a = (i / 24) * 2 * Math.PI) => [Math.sign(Math.cos(a)) * 0.84 * Math.abs(Math.cos(a)) ** 0.7, ys + 0.72 + Math.sign(Math.sin(a)) * 0.44 * Math.abs(Math.sin(a)) ** 0.7]);
    stroke(g, field, 0.1, 0.09);
    for (const q of [0.62, 0.36]) stroke(g, field.map(([x, y]) => [x * q, ys + 0.72 + (y - ys - 0.72) * q]), 0.05, 0.05);
    for (const s of [-1, 1]) stroke(g, [[s * 0.95, ys + 0.2], [s * 1.02, ys + 0.62], [s * 0.8, ys + 1.16]], 0.07, 0.07);
    // the beam and the four posts
    g.box({ w: ENTRY.w, h: 0.34, d: 0.2, x: 0, y: ys - 0.24, z: 0.08, open: 'klr' });
    for (let i = 0; i < 26; i++) g.box({ w: 0.05, h: 0.18, d: 0.03, x: -0.78 + i * 0.0624, y: ys - 0.16, z: 0.19, open: 'kb' });
    for (const x of [-r + 0.08, -0.98, 0.98, r - 0.08]) g.box({ w: 0.16, h: ys - 0.24, d: 0.16, x, y: 0, z: 0.07, open: 'ktb' });
    // the glazed leaves and the side lights
    const leafAt = (x0, x1) => {
      const w = x1 - x0, x = (x0 + x1) / 2;
      g.mat(M.timber);
      g.box({ w, h: 0.62, d: 0.07, x, y: 0.02, z: 0.035, open: 'kb' });
      g.box({ w, h: 0.16, d: 0.07, x, y: ys - 0.4, z: 0.035, open: 'k' });
      for (const e of [x0 + 0.055, x1 - 0.055]) g.box({ w: 0.11, h: ys - 0.6, d: 0.07, x: e, y: 0.4, z: 0.035, open: 'ktb' });
      g.push().mat({ ...k.M.glass, aux: g.litAux(1) });
      g.pane({ x, y: 0.62, w: w - 0.2, h: ys - 1.02, z: 0.012, bars: [1, 1], glass: 'hall' });
      g.pop();
    };
    leafAt(-0.9, -0.01);
    leafAt(0.01, 0.9);
    leafAt(-r + 0.16, -1.06);
    leafAt(1.06, r - 0.16);
    g.mat(M.gold);
    for (const s of [-1, 1]) g.box({ w: 0.035, h: 0.5, d: 0.035, x: s * 0.13, y: 0.95, z: 0.13 });
    g.pop();
  } else {
    g.push().mat(M.timber);
    g.window({ w: ENTRY.w, h: ENTRY.h, y: 0.02, head: 'round', bars: [4, 3], frameMat: M.timber, lit: 1, glass: 'hall', sill: false, trimMat: M.granite });
    g.pop();
  }
  canopy(g, M, ys + 0.05, r + 0.32, 1.35);
  if (!g.near) return;
  for (const s of [-1, 1]) {
    plate(g, M, s * 2.55, 1.5, 0.95, 0.72, s < 0 ? 'HOTEL\nASTORIA' : 'ГОСТИНИЦА\nАСТОРИЯ');
    for (const x of [2.1, 6.35]) g.with(() => ovalFrame(g.mat(M.smooth).at(s * x, 6.55, 0)));
    g.with(() => lantern(g.at(s * 2.1, 6.75, 0.08), M, M.lamp));
  }
}

/** An arched canopy: an iron barrel on ribs, `r` in radius, springing at `ys`, standing `out` before the wall. */
function canopy(g, M, ys, r, out) {
  const n = g.seg(20, 8), ry = r * 0.98;
  const pt = (a, q) => [-(r + q) * Math.cos(a), ys + (ry + q) * Math.sin(a)];
  g.push().mat(M.canopy);
  for (let i = 0; i < n; i++) {
    const a = pt((Math.PI * i) / n, 0), b = pt((Math.PI * (i + 1)) / n, 0), c = pt((Math.PI * (i + 1)) / n, 0.07), d = pt((Math.PI * i) / n, 0.07);
    g.quad([d[0], d[1], out], [c[0], c[1], out], [c[0], c[1], 0], [d[0], d[1], 0]); // the top
    g.quad([a[0], a[1], out], [b[0], b[1], out], [c[0], c[1], out], [d[0], d[1], out]); // the edge
    g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], out], [a[0], a[1], out]); // the underside
  }
  if (g.near) {
    const m = 34;
    for (let i = 0; i <= m; i++) {
      const a = (Math.PI * i) / m, p = pt(a, 0.085);
      g.push().at(p[0], p[1], 0).rotZ(90 - (a * 180) / Math.PI);
      g.box({ w: 0.055, h: 0.045, d: out, x: 0, y: -0.02, z: out / 2, open: 'kb' });
      g.pop();
    }
    for (const s of [-1, 1]) {
      g.push().at(s * (r + 0.1), ys - 0.06, 0).rotX(90);
      g.cyl({ r: 0.13, h: out, segments: 10 });
      g.pop();
    }
  }
  g.pop();
}

/** The entrance from Bolshaya Morskaya: the same arch with a glazed double door under a smaller canopy and two lanterns. */
function sideEntrance(g, k, M) {
  g.mat(M.smooth);
  if (g.mid) midArch(g, k, M.timber, SIDE);
  else g.door({ w: SIDE.w, h: SIDE.h, head: 'round', reveal: 0.36, mat: M.timber, frameMat: M.timber, panels: [2, 4], transom: 1.4, lit: 1 });
  canopy(g, M, SIDE.h - SIDE.w / 2 + 0.05, SIDE.w / 2 + 0.24, 1.1);
  if (g.near) for (const s of [-1, 1]) g.with(() => lantern(g.at(s * 1.97, 5.7, 0.02), M, M.lamp));
}

/** The far level: whole walls with painted windows. */
function farFront(g, M, a, b, bays) {
  g.facade({
    path: [a, b], y: 0, bay: 4.2, segments: { 0: { bays, margin: 0.4 } }, trimMat: M.ledge,
    storeys: [
      { h: 4.9, mat: M.granite, window: { w: 2.45, h: 3.6, sill: 0.6 } },
      { h: 2.85, mat: M.granite, window: { w: 1.2, h: 1.65, sill: 0.9 } },
      { h: 4.0, mat: M.wall, window: { w: 1.5, h: 2.1, sill: 1.5 } },
      { h: 3.5, mat: M.wall, window: { w: 1.5, h: 1.9, sill: 1.2 } },
      { h: 3.6, mat: M.wall, window: { w: 1.5, h: 1.9, sill: 1.2 } },
    ],
    cornice: { h: 1.1, proj: 0.62, mat: M.ledge },
  });
  g.push();
  onRun(g, a, b, (len) => {
    g.mat(M.wall);
    g.facade({ path: [[0, 0], [len, 0]], y: 19.9, bay: 4.2, segments: { 0: { bays, margin: 0.4 } }, storeys: [{ h: 2.5, mat: M.wall, window: { w: 1.3, h: 1.65, sill: 0.1 } }], trimMat: M.ledge });
  });
  g.pop();
}

export function streetFronts(g, k, M) {
  for (const [a, b, spec] of [[N, W, WEST], [E, S, SOUTH]]) {
    if (g.far) farFront(g, M, a, b, 14);
    else onRun(g, a, b, () => front(g, k, M, spec));
  }
}

/** The mouldings that run round all three street fronts. */
export function cornices(g, M) {
  const path = [N, W, E, S];
  g.mat(M.smooth);
  g.sweep({ path, y: 0, profile: [[0.1, 0], [0.1, 0.36], [0, 0.42]], caps: false });
  if (g.far) {
    g.mat(M.ledge);
    g.sweep({ path, y: 22.35, profile: [[0, 0], [0.38, 0.4], [0.38, 0.6], [0, 0.65], [0, 1.4], [-0.62, 1.4]] });
    return;
  }
  g.sweep({ path, y: Y.belt, profile: [[0, 0], [0.05, 0.02], [0.05, 0.26], [0.13, 0.3], [0.13, 0.38], [0, 0.42]], caps: false });
  g.mat(M.wall);
  g.sweep({ path, y: Y.frieze, profile: [[0, 0], [0.12, 0.02], [0.14, 0.08], [0.08, 0.12], [0.08, 0.46], [0.2, 0.52], [0.26, 0.64], [0.6, 0.7], [0.6, 0.94], [0.68, 1.02], [0.7, 1.12]] });
  g.mat(M.metal);
  g.sweep({ path, y: Y.frieze, profile: [[0.7, 1.12], [0.7, 1.17], [0, Y.cornice - Y.frieze + 0.03]], caps: false });
  g.mat(M.wall);
  g.sweep({ path, y: Y.attic, profile: [[0, 0], [0.08, 0.03], [0.12, 0.16], [0.36, 0.22], [0.36, 0.42], [0.42, 0.48], [0.42, 0.54]] });
  g.mat(M.metal);
  g.sweep({ path, y: Y.attic, profile: [[0.42, 0.54], [0.42, 0.58], [-0.6, 0.68]], caps: false });
  if (!g.near) return;
  // the iron cresting on the edge of the great cornice
  g.mat(M.iron);
  const y = Y.frieze + 1.17;
  for (const [a, b] of [[N, W], [W, E], [E, S]]) onRun(g, a, b, (len) => {
    const z = 0.6, e0 = a === N ? 0 : 0.2, e1 = b === S ? 0 : 0.2, n = Math.round((len + e0 + e1) / 0.13);
    for (const h of [0.03, 0.24]) g.box({ w: len + e0 + e1, h: 0.02, d: 0.02, x: (len + e1 - e0) / 2, y: y + h, z });
    for (let i = 0; i <= n; i++) {
      const x = -e0 + ((len + e0 + e1) * i) / n;
      g.quad([x - 0.012, y, z], [x + 0.012, y, z], [x + 0.012, y + 0.29, z], [x - 0.012, y + 0.29, z]);
      g.quad([x + 0.012, y, z], [x - 0.012, y, z], [x - 0.012, y + 0.29, z], [x + 0.012, y + 0.29, z]);
    }
  });
}

/** How the middle level draws the canopies and awnings is up to their own functions; this is what the collision needs. */
export const OPENINGS = { ENTRY, GATE };
