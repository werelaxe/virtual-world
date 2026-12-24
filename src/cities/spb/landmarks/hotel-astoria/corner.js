/**
 * Hotel Astoria: the corner face between the square and Bolshaya Morskaya with the bowed terrace of the winter garden before it.
 * Pure, worker-safe.
 */
import { onRun, cartouche } from '../../../../world/landmark/ext/south-west/common.js';
import { stroke, leaf } from '../passage/ornament.js';
import { TRANSOM } from '../../../../world/landmark/glazing.js';
import { W, E, Y, TERRACE } from './plan.js';
import { panel, festoon, drop, mask, fluted, polyBalcony, urn } from './ornament.js';
import { archWindow } from './fronts.js';

const LEN = Math.hypot(E[0] - W[0], E[1] - W[1]), MID = LEN / 2;
const OVAL = [2.25, LEN - 2.25];

/** A pair of narrow windows with a stone mullion between them, 2.0 m wide. */
function pair(g, M, y, h) {
  for (const s of [-1, 1]) g.window({ x: MID + s * 0.6, y, w: 0.86, h, reveal: 0.2, frame: 0.07, bars: [1, g.mid ? TRANSOM : 1], frameMat: M.frame, lit: 0.42, glass: 'room', sill: false });
  if (!g.near) return;
  g.push().mat(M.frame);
  for (const s of [-1, 1]) g.box({ w: 0.86, h: 0.09, d: 0.06, x: MID + s * 0.6, y: y + h * 0.7, z: -0.14, open: 'klr' });
  g.mat(M.ledge).box({ w: 2.34, h: 0.1, d: 0.16, x: MID, y: y - 0.1, z: 0.08, open: 'k' });
  g.pop();
  g.sweepV({ path: [[MID - 1.08, y], [MID - 1.08, y + h + 0.05], [MID + 1.08, y + h + 0.05], [MID + 1.08, y]], profile: [[0, 0], [0.04, 0], [0.04, 0.13], [0, 0.13]] });
}

export function cornerFace(g, k, M) {
  if (g.far) {
    g.facade({
      path: [W, E], y: 0, bay: 4.4, segments: { 0: { bays: 3, margin: 0.5 } }, trimMat: M.ledge,
      storeys: [{ h: 7.7, mat: M.granite }, { h: 4.0, mat: M.wall }, { h: 3.5, mat: M.wall }, { h: 3.6, mat: M.wall }],
      cornice: { h: 1.1, proj: 0.62, mat: M.ledge },
    });
    onRun(g, W, E, (len) => {
      g.mat(M.wall).quad([0, 19.9, 0], [len, 19.9, 0], [len, 22.4, 0], [0, 22.4, 0]);
      g.mat({ ...k.M.glass, aux: g.litAux(0.4) });
      for (const [y, h] of [[9.3, 2], [12.9, 1.9], [16.4, 1.9], [20, 1.7]]) g.quad([MID - 0.95, y, 0.05], [MID + 0.95, y, 0.05], [MID + 0.95, y + h, 0.05], [MID - 0.95, y + h, 0.05]);
      arms(g, M);
    });
    return;
  }
  onRun(g, W, E, () => face(g, k, M));
}

/** The arms before the solid middle of the parapet: an oval shield under a mask, scrolls with two cups, a swag hanging below. */
function arms(g, M) {
  g.push().mat(M.relief).at(MID, Y.cornice2, 0.05).scale(1.16, 1, 1);
  const side = [[0.3, 0.86], [1.52, 0.86], [1.5, 0.96], [1.2, 1.12], [0.92, 1.12], [0.7, 1.24], [0.52, 1.52], [0.3, 1.6]];
  if (g.far) {
    g.box({ w: 1.5, h: 1.3, d: 0.34, y: 0.8, z: -0.15, open: 'b' });
    g.pop();
    return;
  }
  for (const s of [-1, 1]) g.extrude({ pts: s > 0 ? side : side.map((p) => [-p[0], p[1]]).reverse(), z0: -0.35, z1: 0.04 });
  g.box({ w: 0.9, h: 1.05, d: 0.36, y: 0.8, z: -0.16, open: 'b' });
  g.push().at(0, 1.38, 0.05).scale(0.4, 0.55, 0.16);
  g.ball({ r: 1, segments: g.seg(12, 8), rings: g.seg(6, 4) });
  g.pop();
  if (!g.near) {
    g.box({ w: 0.5, h: 0.4, d: 0.3, y: 1.85, z: -0.1, open: 'b' });
    for (const s of [-1, 1]) g.box({ w: 0.22, h: 0.5, d: 0.25, x: s * 0.74, y: 1.3, z: -0.05, open: 'b' });
    g.pop();
    return;
  }
  const ring = Array.from({ length: 20 }, (_, i) => [0.42 * Math.cos((-i / 20) * 2 * Math.PI), 1.38 + 0.58 * Math.sin((-i / 20) * 2 * Math.PI)]);
  g.sweepV({ path: ring, closed: true, profile: [[0, 0], [0.16, 0.02], [0.18, 0.08], [0.1, 0.14], [0, 0.14]] });
  mask(g.push().at(0, 0, 0.12), 0, 2.02, 0.46);
  g.pop();
  for (const s of [-1, 1]) {
    g.tube({ path: [[s * 0.2, 2.24, 0.02], [s * 0.42, 2.06, 0.06], [s * 0.5, 1.82, 0.08], [s * 0.66, 1.66, 0.06], [s * 0.82, 1.5, 0.06], [s * 0.74, 1.3, 0.1], [s * 0.6, 1.36, 0.12]], radii: [0.07, 0.11, 0.09, 0.09, 0.11, 0.1, 0.06], segments: 7 });
    g.lathe({ profile: [[0.05, 1.56], [0.07, 1.64], [0.14, 1.8], [0.15, 1.86], [0.1, 1.98], [0, 2.02]], segments: 8, x: s * 0.76, z: 0.02 });
    g.tube({ path: [[s * 0.36, 1.18, 0.1], [s * 0.7, 1.12, 0.08], [s * 1.1, 1.06, 0.06], [s * 1.38, 1.0, 0.06], [s * 1.36, 0.9, 0.08]], radii: [0.06, 0.1, 0.11, 0.1, 0.05], segments: 7 });
    // the ribbons of the swag on the parapet
    g.tube({ path: [[s * 0.4, 0.86, 0.06], [s * 0.52, 0.62, 0.05], [s * 0.44, 0.4, 0.05], [s * 0.7, 0.24, 0.04], [s * 0.98, 0.3, 0.03]], radii: [0.05, 0.11, 0.09, 0.08, 0.03], segments: 6 });
  }
  for (const [r, y] of [[0.36, 0.84], [0.22, 0.78]]) g.tube({ path: Array.from({ length: 9 }, (_, i) => [-r * Math.cos((i / 8) * Math.PI), y - r * 1.25 * Math.sin((i / 8) * Math.PI), 0.07]), radii: Array.from({ length: 9 }, (_, i) => 0.04 + 0.045 * Math.sin((i / 8) * Math.PI)), segments: 6 });
  g.pop();
}

function face(g, k, M) {
  const near = g.near;
  const door = { x: MID, y: Y.terrace + 0.06, w: 1.5, h: 2.35 };
  if (near) {
    g.mat(M.granite).wallOpenings({ x0: 0, y0: 0, w: LEN, h: Y.belt, holes: [door] });
    g.mat(M.wall).wallOpenings({ x0: 0, y0: Y.belt, w: LEN, h: Y.frieze + 0.1 - Y.belt, holes: [
      { x: MID, y: 9.2, w: 1.5, h: 2.15 },
      ...[[12.95, 1.85], [16.45, 1.9]].flatMap(([y, h]) => [-1, 1].map((s) => ({ x: MID + s * 0.6, y, w: 0.86, h }))),
    ] });
    g.wallOpenings({ x0: 0, y0: Y.cornice - 0.1, w: LEN, h: Y.attic + 0.2 - Y.cornice, holes: [-1, 1].map((s) => ({ x: MID + s * 0.6, y: 20, w: 0.86, h: 1.68 })) });
  } else {
    const q = (y0, y1) => g.quad([0, y0, 0], [LEN, y0, 0], [LEN, y1, 0], [0, y1, 0]);
    g.mat(M.granite);
    q(0, Y.belt);
    g.mat(M.wall);
    q(Y.belt, Y.frieze + 0.1);
    q(Y.cornice - 0.1, Y.attic + 0.1);
  }
  g.mat(M.wall);
  g.window({ x: MID, y: 9.2, w: 1.5, h: 2.15, reveal: 0.2, frame: 0.08, bars: [2, g.mid ? TRANSOM : 2], frameMat: M.frame, lit: 0.5, glass: 'room', sill: false, surround: { type: 'band', w: 0.14, proj: 0.04 } });
  pair(g, M, 12.95, 1.85);
  pair(g, M, 16.45, 1.9);
  pair(g, M, 20.0, 1.68);
  g.mat(M.smooth).door({ ...door, reveal: 0.2, mat: M.frame, transom: door.h - 0.25, leaves: 2, frameMat: M.frame, lit: 0.6 });
  // pilasters, the blind bays with their oval windows
  g.mat(M.pier);
  for (const x of [0.75, 3.85, LEN - 3.85, LEN - 0.75]) fluted(g, x, 1.4, 8.0, Y.frieze, 0.1, 9);
  for (const x of OVAL) {
    g.push().at(x, 10.15, 0).scale(0.46, 1, 1);
    g.mat(M.ledge).oculus({ r: 0.52, ring: 0.1, proj: 0.05, lit: 0.3 });
    g.pop();
    if (near) {
      g.mat(M.relief);
      panel(g, x, 8.35, 1.1, 1.02, 0.045, 0.14);
      g.push().at(0, 0, 0.045);
      festoon(g, x - 0.36, x + 0.36, 9.2, 0.2, 0.1, 0.07);
      for (const s of [-1, 1]) leaf(g, x + s * 0.36, 9.2, 0.3, -90, 0, 0.09, 0.06, 2);
      mask(g, x, 9.2, 0.2, false);
      g.pop();
    }
  }
  if (near) for (const x of OVAL) for (const [y, h] of [[Y.frieze - 0.02, 0]]) panel(g.mat(M.wall), x, 11.3, 1.25, y - 11.7 + h, 0.02);
  // the great window: festoons, a broken pediment with a cartouche, the balcony
  g.mat(M.ledge);
  if (near) {
    g.mat(M.relief);
    for (const s of [-1, 1]) {
      g.box({ w: 0.24, h: 2.35, d: 0.07, x: MID + s * 1.05, y: 9.2, z: 0.035, open: 'k' });
      drop(g, MID + s * 1.05, 9.5, 11.4, 0.24, 0.15);
    }
    g.mat(M.ledge);
    g.sweep({ path: [[MID - 1.3, 0], [MID - 1.3, 0.06], [MID + 1.3, 0.06], [MID + 1.3, 0]], y: 11.62, profile: [[0, 0], [0.08, 0.05], [0.18, 0.1], [0.24, 0.13], [0.24, 0.22], [0, 0.26]], caps: false });
    for (const s of [-1, 1]) {
      const p = [];
      for (let i = 0; i <= 7; i++) {
        const t = i / 7, x = 1.42 - t * 0.98;
        p.push([MID + s * x, 11.86 + 0.68 * Math.sin((t * Math.PI) / 2)]);
      }
      g.sweepV({ path: s < 0 ? p : p.slice().reverse(), profile: [[0, 0], [0.2, 0], [0.26, 0.1], [0.26, 0.17], [0, 0.17]] });
    }
    g.mat(M.relief);
    g.push().at(MID, 12.28, 0.1);
    cartouche(g, { w: 0.62, h: 0.86 });
    for (const s of [-1, 1]) leaf(g, s * 0.3, -0.05, 0.62, s < 0 ? 190 : -10, s * 14, 0.2, 0.12);
    g.pop();
  } else {
    g.box({ w: 2.7, h: 0.22, d: 0.28, x: MID, y: 11.62, z: 0.14, open: 'k' });
    g.box({ w: 1.7, h: 0.6, d: 0.2, x: MID, y: 11.84, z: 0.1, open: 'kb' });
  }
  g.with(() => polyBalcony(g.at(MID, 0, 0).mat(M.ledge), 8.05, 4.0, 1.25));
  // «HOTEL ASTORIA HOTEL» in gilded letters along the frieze
  for (const [x, words, w] of [[MID - 3.95, 'HOTEL', 1.6], [MID, 'ASTORIA', 3.4], [MID + 3.95, 'HOTEL', 1.6]]) g.text({ text: words, h: 0.42, w, x, y: Y.frieze + 0.13, z: 0.09, bold: true, spacing: words === 'ASTORIA' ? 0.22 : 0.06, mat: M.gilt });
  // the attic storey: blind panels, urns, pipes
  g.mat(M.relief);
  const u = g.part((p) => { p.mat(M.relief); urn(p); });
  for (const x of [0.72, 3.9, LEN - 3.9, LEN - 0.72]) g.put(u, x, Y.cornice + 0.02, 0.33);
  if (near) for (const x of OVAL) {
    g.sweepV({ path: [[x - 0.85, 20.25], [x - 0.85, 22.05], [x + 0.85, 22.05], [x + 0.85, 20.25]], closed: true, profile: [[0, 0], [0.05, 0.02], [0.05, 0.09], [0, 0.11]] });
    for (const s of [-1, 1]) panel(g, MID + s * 1.55, 20.2, 0.5, 1.8, 0.04);
  }
  g.push().mat(M.pipe);
  for (const x of [1.35, 5.0, LEN - 5.0, LEN - 1.35]) g.tube({ path: [[x, 22.6, 0.34], [x, 22.42, 0.32], [x, 22.18, 0.16], [x, 20.2, 0.16], [x, 20.08, 0.3]], r: 0.075, segments: g.seg(8, 4) });
  g.pop();
  arms(g, M);
}

/** Points along the bow, `n` of them, as the arcs of the baked outline smoothed to one curve. */
function bow() {
  // the frame of the corner face: x along it, z outwards
  const dx = (E[0] - W[0]) / LEN, dz = (E[1] - W[1]) / LEN;
  const loc = TERRACE.map(([x, z]) => [(x - W[0]) * dx + (z - W[1]) * dz, -(x - W[0]) * dz + (z - W[1]) * dx]);
  const depth = Math.max(...loc.map((p) => p[1]));
  return { depth };
}
const BOW = bow().depth;
/** The five bays of the bow in plan: chords of a flat arch from W to E. */
export function bowPath(inset = 0) {
  const out = [], n = 5, R = ((LEN / 2) ** 2 + BOW ** 2) / (2 * BOW), a1 = Math.asin(Math.min(1, LEN / 2 / R));
  const full = BOW > LEN / 2 ? Math.PI - a1 : a1;
  for (let i = 0; i <= n; i++) {
    const a = -full + (2 * full * i) / n;
    out.push([MID + (R - inset) * Math.sin(a), BOW - R + (R - inset) * Math.cos(a)]);
  }
  return out;
}

/** The terrace: five arched windows with masks on a bow of granite, a moulded ledge, the railing with four stone groups. */
export function terrace(g, k, M) {
  onRun(g, W, E, () => {
    const path = bowPath();
    const f = { w: 2.05, y: 0.35, h: 3.75 };
    for (let i = 0; i + 1 < path.length; i++) {
      const [a, b] = [path[i], path[i + 1]];
      onRun(g, a, b, (len) => {
        const x = len / 2;
        g.mat(M.granite);
        if (g.near) g.wallOpenings({ x0: 0, y0: 0, w: len, h: Y.terrace, holes: [{ x, y: f.y, w: f.w, h: f.h, head: 'round' }] });
        else g.quad([0, 0, 0], [len, 0, 0], [len, Y.terrace, 0], [0, Y.terrace, 0]);
        if (g.far) {
          g.mat({ ...k.M.glass, aux: g.litAux(1) }).quad([x - 1, 0.4, 0.04], [x + 1, 0.4, 0.04], [x + 1, 3.8, 0.04], [x - 1, 3.8, 0.04]);
          return;
        }
        g.with(() => archWindow(g.at(x, f.y, 0), M, f));
        if (g.near) {
          g.push().at(x, 0, 0).mat(M.smooth);
          const r = f.w / 2, pts = [[-r, f.y]];
          for (let j = 0; j <= 12; j++) pts.push([-r * Math.cos((j / 12) * Math.PI), f.y + f.h - r + r * Math.sin((j / 12) * Math.PI)]);
          pts.push([r, f.y]);
          g.sweepV({ path: pts, profile: [[0, 0], [0.045, 0], [0.045, 0.1], [0, 0.14]] });
          mask(g.push().at(0, 0, 0.06), 0, 4.45, 0.5);
          g.pop();
          g.pop();
        }
      });
    }
    g.mat(M.smooth);
    g.sweep({ path, y: 0, profile: [[0.1, 0], [0.1, 0.3], [0, 0.35]], caps: false });
    g.sweep({ path, y: Y.terrace - 0.3, profile: [[0, 0], [0.1, 0.05], [0.24, 0.1], [0.24, 0.24], [0.3, 0.28], [0.3, 0.36], [-0.3, 0.36]], caps: false });
    // the floor
    g.push().mat(M.smooth);
    g.face(path.slice().reverse().map((p) => [p[0], Y.terrace + 0.05, p[1]]).reverse(), { concave: true });
    g.pop();
    if (g.far) return;
    const rp = bowPath(0.12);
    for (let i = 0; i + 1 < rp.length; i++) onRun(g, rp[i], rp[i + 1], (len) => railing(g, M, len));
    for (let i = 1; i < 5; i++) {
      const p = rp[i];
      g.push().at(p[0], Y.terrace + 0.06, p[1]).rotY(((p[0] - MID) / (LEN / 2)) * 42);
      g.mat(M.smooth).box({ w: 0.62, h: 0.95, d: 0.62, open: 'b' });
      g.box({ w: 0.74, h: 0.12, d: 0.74, y: 0.95 });
      if (g.near) {
        // two children under a basket
        g.at(0, 1.07, 0).mat(k.M.pudost || M.smooth);
        for (const s of [-1, 1]) {
          g.push().at(s * 0.15, 0, 0.02).rotY(s * 28);
          g.figure({ h: 0.92, child: true, dress: 'nude', pose: 'orant', seed: i * 2 + s });
          g.pop();
        }
        g.lathe({ profile: [[0.24, 0], [0.2, 0.3], [0.13, 0.7], [0.12, 0.86], [0.3, 1.0], [0.34, 1.12], [0.28, 1.16], [0, 1.2]], segments: 10 });
      } else g.at(0, 1.07, 0).box({ w: 0.44, h: 1.15, d: 0.36, open: 'b' });
      g.pop();
    }
  });
}

function railing(g, M, len) {
  const y = Y.terrace + 0.06, h = 0.95;
  g.push().mat(M.iron);
  for (const [yy, t] of [[0.06, 0.035], [0.72, 0.025], [h, 0.05]]) g.box({ w: len, h: t, d: t, x: len / 2, y: y + yy, z: 0 });
  const n = g.near ? Math.round(len / 0.14) : Math.round(len / 0.6);
  for (let i = 0; i <= n; i++) g.box({ w: 0.024, h: h - 0.06, d: 0.024, x: (len * i) / n, y: y + 0.06, z: 0, open: 'tb' });
  if (g.near) for (let i = 0; i < n; i += 2) stroke(g, Array.from({ length: 7 }, (_, j) => [(len * (i + 0.5)) / n + 0.06 * Math.cos((j / 6) * 6.28), y + 0.85 + 0.06 * Math.sin((j / 6) * 6.28)]), 0.016, 0.012);
  g.pop();
}
