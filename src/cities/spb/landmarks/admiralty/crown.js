/**
 * The top of the Admiralty tower, from the roof of the colonnade up: the low yellow drum, a square with cut corners; the gilded dome on the same plan, its
 * four clocks set in it as round dormers; the balcony; the round grey lantern with eight windows; the gilded needle with the crown, the ball and the ship.
 * Measures and their source: TOP in tower.js.
 */
import { TOP, RINGS } from './tower.js';

const DEG = Math.PI / 180;
/** The plan: a square of half width `a` whose faces are `2 c` long, corners cut; `[x, z]` left to right seen from outside, the garden face first. */
export const cut = (a, c) => [[-c, a], [c, a], [a, c], [a, -c], [c, -a], [-c, -a], [-a, -c], [-a, c]];
/** A wall round the plan between two rings. */
const band = (g, [a0, c0, y0], [a1, c1, y1]) => { const p = cut(a0, c0), q = cut(a1, c1); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; g.quad([p[i][0], y0, p[i][1]], [p[j][0], y0, p[j][1]], [q[j][0], y1, q[j][1]], [q[i][0], y1, q[i][1]]); } };

export function crown(g, k, Q, y0) {
  const { drum: W, dome, clock, balcony: B, lantern: L, spire: S } = TOP, M = k.KIND;
  const rust = k.mat(M.roof, '#6E3A2C', { flood: 0.3 });
  // ------------------------------------------------------------------ the drum: yellow, on each wide face a window in the back of a big shallow arch
  g.mat(Q.wall).flood(0.55);
  if (g.far) band(g, [W.a, W.c, y0], [W.a, W.c, W.y1 + 0.2]);
  else {
    const p = cut(W.a, W.c), h = W.y1 - y0, hole = { x: 0, y: y0 + 0.02, w: 3.5, h: 34.5 - y0, head: 'round' };
    for (let i = 0; i < 8; i++) {
      const a = p[i], b = p[(i + 1) % 8];
      if (i % 2) { g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], W.y1, b[1]], [a[0], W.y1, a[1]]); continue; }
      g.push().rotY(i * 45);
      const n = g.seg(14, 6);
      g.mat(Q.wall).flood(0.55);
      g.wallOpenings({ x0: -W.c, y0, w: W.c * 2, h, z: W.a, holes: [hole], depth: 0.45, segments: n });
      g.ao(0.8); g.face(k.openingOutline(hole, n).map(([x, y]) => [x, y, W.a - 0.45])); g.ao(1);
      g.mat(Q.dark); g.face(k.openingOutline({ x: 0, y: y0 + 0.3, w: 1.5, h: 2.05, head: 'segment', rise: 0.28 }, 6).map(([x, y]) => [x, y, W.a - 0.42]));
      if (g.near) { g.mat(Q.trim).flood(0.6); for (const x of [-0.25, 0.25]) g.box({ w: 0.05, h: 1.9, d: 0.04, x, y: y0 + 0.3, z: W.a - 0.4, open: 'kb' }); for (const y of [0.95, 1.6]) g.box({ w: 1.5, h: 0.05, d: 0.04, y: y0 + y, z: W.a - 0.4, open: 'k' }); }
      g.pop();
    }
  }
  // its cornice: white, a yellow band, the brown sheet metal of the eave
  const ring = cut(W.a, W.c), sweep = (y, profile) => g.sweep({ path: ring, closed: true, y, profile });
  if (g.far) { g.mat(Q.trim).flood(0.8); band(g, [W.a, W.c, W.y1 + 0.2], [W.a + W.out, W.c + W.out * 0.41, W.eave - 0.2]); g.mat(rust); band(g, [W.a + W.out, W.c + W.out * 0.41, W.eave - 0.2], [W.a + W.out, W.c + W.out * 0.41, W.eave]); }
  else {
    g.mat(Q.trim).flood(0.9);
    sweep(W.y1, g.near ? [[0, -0.12], [0.05, -0.1], [0.05, 0], [0.12, 0.08], [0.17, 0.2], [0.26, 0.28], [0.26, 0.42], [0.1, 0.45]] : [[0, -0.1], [0.05, 0], [0.26, 0.3], [0.26, 0.42], [0.1, 0.45]]);
    g.mat(Q.wall).flood(0.7);
    sweep(W.y1 + 0.42, [[0.1, 0], [0.13, 0.42], [0.42, 0.62]]);
    g.mat(rust);
    sweep(W.y1 + 1.0, [[0.4, 0.02], [W.out, 0.04], [W.out, 0.2], [W.out - 0.04, 0.24], [0.1, 0.32]]);
  }
  // ------------------------------------------------------------------ the dome: sheets of gilded copper, flat across a face and round upwards, rolls on the edges
  g.mat(Q.spire).flood(1.3);
  const D = g.near ? dome : g.mid ? dome.filter((_, i) => i % 2 === 0) : [dome[0], dome[3], dome[8]];
  // the slope of the profile at every step, for a surface that is smooth upwards and keeps its edges
  const slope = D.map((_, i) => { const p = D[Math.max(0, i - 1)], q = D[Math.min(D.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, -(q[1] - p[1]) / l]; });
  for (let f = 0; f < 8; f++) {
    const rows = D.map(([y, a, c]) => { const p = cut(a, c), u = p[f], v = p[(f + 1) % 8]; return [[u[0], y, u[1]], [v[0], y, v[1]]]; }), t = f * 45 * DEG, nx = Math.sin(t), nz = Math.cos(t);
    // the cut corners lean by the two lengths, not by one
    let last = null;
    rows.forEach((r, i) => {
      let [up, out] = [slope[i][1], slope[i][0]]; if (f % 2) { const q = rows[Math.min(rows.length - 1, i + 1)], p = rows[Math.max(0, i - 1)], d = (e) => (e[0][0] + e[1][0]) * 0.5 * nx + (e[0][2] + e[1][2]) * 0.5 * nz, dy = q[0][1] - p[0][1], dd = d(q) - d(p), l = Math.hypot(dy, dd) || 1; out = dy / l; up = -dd / l; }
      const row = r.map((p, j) => g.vert(p[0], p[1], p[2], nx * out, up, nz * out, j, i));
      if (last) { g.tri(last[0], last[1], row[1]); g.tri(last[0], row[1], row[0]); }
      last = row;
    });
  }
  if (g.near) {
    g.mat(Q.gold).flood(1.3);
    for (let i = 0; i < 8; i++) g.tube({ path: D.map(([y, a, c]) => { const p = cut(a, c)[i]; return [p[0], y, p[1]]; }), r: 0.065, segments: 5 });
    // the joints of the sheets
    for (let f = 0; f < 4; f++) { g.push().rotY(f * 90); for (const y of [38.6, 39.5]) { const i = D.findIndex((q) => q[0] === y), [, a, c] = D[i]; g.box({ w: c * 2, h: 0.03, d: 0.03, y, z: a + 0.005, open: 'kb' }); } g.pop(); }
  }
  // the clocks: a drum of gold that comes out of the dome, a hood over it, a blue rim
  const blue = k.mat(M.glazed, '#25265F', { flood: 0.6 }), zc = dome[0][1] + 0.06;
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90).at(0, clock.y, 0);
    if (!g.far) {
      g.mat(Q.spire).flood(1.3);
      g.push().at(0, 0, 3.3).rotX(90); g.lathe({ profile: [[clock.r * 1.17, 0], [clock.r * 1.17, zc - 3.3]], segments: g.seg(26, 12) }); g.pop();
      const n = g.seg(14, 7), P = (r, z) => Array.from({ length: n + 1 }, (_, j) => { const a = (-68 + (136 * j) / n) * DEG; return [Math.sin(a) * r, Math.cos(a) * r, z - 0.16 * (1 - Math.cos(a))]; });
      const o = P(clock.r * 1.24, zc + 0.36), u = P(clock.r * 1.16, zc + 0.36), ob = P(clock.r * 1.24, zc - 0.5), ub = P(clock.r * 1.16, zc);
      for (let j = 0; j < n; j++) { g.quad(ob[j], o[j], o[j + 1], ob[j + 1]); g.quad(u[j], ub[j], ub[j + 1], u[j + 1]); g.quad(o[j], u[j], u[j + 1], o[j + 1]); }
    }
    g.clock({ r: clock.r, z: zc, numerals: 'roman', rimMat: g.far ? k.mat(M.glazed, '#D9DAD6', { flood: 0.7 }) : blue, face: '#EFEEE8', ink: '#23245C' });
    g.pop();
  }
  // ------------------------------------------------------------------ the balcony on a gilded cornice, its iron railing
  const by = B.y - B.y0;
  g.mat(Q.spire).flood(1.3);
  if (g.far) band(g, [B.a, B.c, B.y0], [B.a + 0.2, B.c + 0.08, B.y]);
  else {
    g.sweep({ path: cut(B.a - 0.06, B.c), closed: true, y: B.y0, profile: [[0, 0], [0.06, 0.06], [0.06, by - 0.2], [0.3, by - 0.12], [0.34, by]] });
    if (g.near) { const p = cut(B.a, B.c); for (let i = 0; i < 8; i++) { const a = p[i], b = p[(i + 1) % 8], n = i % 2 ? 4 : 8; for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; g.push().at(a[0] + (b[0] - a[0]) * t, B.y - 0.3, a[1] + (b[1] - a[1]) * t).rotY(i * 45); g.box({ w: 0.12, h: 0.18, d: 0.24, z: 0.12, open: 'kb' }); g.pop(); } } }
  }
  g.mat(rust);
  g.face(cut(B.a + 0.28, B.c + 0.12).map(([x, z]) => [x, B.y, z]));
  const iron = k.mat(M.iron, '#2E2C2A', { flood: 0.2 });
  if (g.near) {
    g.mat(iron);
    for (const h of [0.5, B.h]) g.torus({ R: B.rail, r: 0.022, y: B.y + h, segments: 32, sides: 4 });
    for (let i = 0; i < 40; i++) { const a = (i * 9) * DEG; g.box({ w: 0.024, h: B.h, d: 0.024, x: Math.sin(a) * B.rail, y: B.y, z: Math.cos(a) * B.rail, open: 'tb' }); }
  }
  // ------------------------------------------------------------------ the lantern: round, pale grey, eight tall windows with white bars, a cornice like a plate
  const grey = k.mat(M.glazed, '#AEB8BE', { flood: 0.7 }), white = k.mat(M.glazed, '#E4E6E4', { flood: 0.8 }), glass = k.mat(M.glass, '#20262B');
  g.mat(grey);
  g.cyl({ r: L.r, h: L.y1 - B.y, y: B.y, segments: g.seg(32, 16, 8), caps: false });
  g.mat(white);
  g.lathe({ profile: g.near ? [[L.r, L.y1 - 0.1], [L.r + 0.1, L.y1], [L.r + 0.14, L.y1 + 0.18], [L.r + 0.36, L.y1 + 0.38], [L.out - 0.04, L.y1 + 0.5], [L.out, L.y1 + 0.62]] : [[L.r, L.y1], [L.out, L.y1 + 0.6]], segments: g.seg(36, 16, 8) });
  g.mat(iron);
  g.lathe({ profile: [[L.out, L.y1 + 0.6], [L.out, L.top], [S.flare[0][0] - 0.05, L.top + 0.1]], segments: g.seg(36, 16, 8) });
  if (!g.far) {
    const w = L.win, win = g.part((p) => {
      p.push().at(0, 0, L.r);
      const n = p.near ? 8 : 4, ov = (q, d) => k.openingOutline({ x: 0, y: w.y, w: w.w - 2 * q, h: w.h - q, head: 'round' }, n).map(([x, y]) => [x, y, d]);
      if (p.near) {
        const o = ov(0, 0.1), i = ov(0.09, 0.1);
        p.mat(white);
        for (let j = 1; j < o.length; j++) { const e = (j + 1) % o.length; p.quad(o[j], o[e], i[e], i[j]); const q = (v) => [v[0], v[1], -0.25]; p.quad(q(o[j]), q(o[e]), o[e], o[j]); }
      }
      p.mat(glass).litAux(0.15);
      p.face(ov(p.near ? 0.09 : 0.06, p.near ? 0.045 : 0.06));
      if (p.near) { p.mat(white); p.box({ w: 0.07, h: w.h - 0.1, d: 0.05, y: w.y, z: 0.07, open: 'kb' }); for (const f of [0.22, 0.44, 0.66, 0.84]) p.box({ w: w.w - 0.16, h: f > 0.8 ? 0.08 : 0.035, d: 0.04, y: w.y + w.h * f, z: 0.065, open: 'k' }); }
      p.pop();
    });
    for (let i = 0; i < 8; i++) g.put(win, 0, 0, 0, i * 45);
  }
  // ------------------------------------------------------------------ the spire: eight faces without a ring, the crown, the ball and the ship
  g.mat(Q.spire).flood(1.6);
  const [tr, ty] = S.tip;
  g.lathe({ profile: [...(g.near ? S.flare : [S.flare[0], S.flare[2], S.flare[4]]), S.tip, [0.09, ty + 0.35], [0.07, 70.2]], sides: 8 });
  if (g.near) for (let i = 0; i < 8; i++) { const a = (i * 45 + 22.5) * DEG, q = 1 / Math.cos(22.5 * DEG), P = (r, y) => [Math.sin(a) * r * q, y, Math.cos(a) * r * q]; g.tube({ path: [P(S.flare[4][0], S.flare[4][1]), P(tr, ty)], radii: [0.04, 0.015], segments: 4 }); }
  g.ball({ r: 0.3, y: 67.75, segments: g.seg(14, 8, 6), rings: g.seg(8, 6, 4) });
  if (!g.far) g.lathe({ profile: [[0.1, 68.5], [0.26, 68.62], [0.2, 68.8], [0.38, 69.15], [0.36, 69.4], [0.16, 69.62], [0.08, 69.75]], segments: g.seg(14, 8) });
  g.push().at(-0.96, 70.3, 0);
  if (g.far) g.box({ w: 1.9, h: 1.4, d: 0.1, x: 0.96 }); else g.ship({ l: 1.92 });
  g.pop();
}

/** The colonnade under it: the yellow block, 28 Ionic columns with a balustrade between them, the core with its doors, the entablature and the parapet of the statues. Returns the top of the roof. */
export function colonnade(g, k, Q, foot, places, ringY) {
  const R = RINGS, S = R.s, half = R.base / 2, rust = k.mat(k.KIND.roof, '#6E3A2C', { flood: 0.3 });
  g.mat(Q.wall).flood(0.75);
  g.box({ w: R.base, h: R.y - foot - 0.1, d: R.base, y: foot, open: 'tb' });
  if (g.near) for (let i = 0; i < 4; i++) { g.push().rotY(i * 90); g.box({ w: 8.6, h: 0.62, d: 0.14, y: foot, z: half + 0.07, open: 'kb' }); g.pop(); }
  g.mat(Q.trim).flood(0.9);
  if (g.far) g.box({ w: R.base + 0.2, h: 0.25, d: R.base + 0.2, y: R.y - 0.25 });
  else { g.sweep({ path: k.rectPath(R.base, R.base), closed: true, y: R.y - 0.28, profile: [[0, 0], [0.05, 0.04], [0.14, 0.16], [0.14, 0.28], [-0.3, 0.29]] }); g.box({ w: R.base - 0.4, h: 0.02, d: R.base - 0.4, y: R.y - 0.02, open: 'b' }); }
  const ey = R.y + R.h;
  if (g.far) {
    g.mat(Q.wall).flood(0.5); g.box({ w: R.core, h: R.h, d: R.core, y: R.y, open: 'tb' });
    g.mat(Q.trim).flood(0.9);
    for (const [x, z] of places) g.box({ w: R.d, h: R.h, d: R.d, x, y: R.y, z, open: 'tb' });
    const o = S + 0.7; g.box({ w: o, h: 0.5, d: o, y: ey }); g.box({ w: o + 1.2, h: 0.6, d: o + 1.2, y: ey + R.ent - 0.6 });
    g.mat(Q.wall).flood(0.7); g.box({ w: o, h: ringY - ey - 0.5, d: o, y: ey + 0.5, open: 'b' });
    return ey + R.ent;
  }
  // the core: a door in the middle of each side, a window on either hand
  g.mat(Q.wall).flood(0.5);
  g.facade({ path: k.rectPath(R.core, R.core), closed: true, y: R.y - 0.05, bay: 3.2, margin: 0.2, storeys: [{ h: R.h + 0.05, mat: Q.wall, window: { w: 1.25, h: 2.9, sill: 0.15, head: 'round', bars: [2, 4], lit: 0.5, surround: false } }], trimMat: Q.trim });
  g.mat(Q.trim).flood(0.9);
  const col = g.part((p) => { p.cur = g.cur.slice(); k.column(p, { order: 'ionic', h: R.h, d: R.d, segments: g.mid ? 6 : undefined }); });
  for (const [x, z] of places) g.put(col, x, R.y, z);
  // the balustrade between the columns
  const gap = S / 7 - R.d, rail = g.part((p) => {
    p.box({ w: gap, h: 0.12, d: 0.2, open: 'lrb' }); p.box({ w: gap, h: 0.11, d: 0.22, y: 0.82, open: 'lr' });
    if (p.near) for (let i = 0; i < 5; i++) p.lathe({ profile: [[0.05, 0.12], [0.085, 0.3], [0.045, 0.58], [0.065, 0.82]], segments: 5, x: ((i + 0.5) / 5 - 0.5) * gap });
    else p.box({ w: gap, h: 0.7, d: 0.06, y: 0.12, open: 'lrtb' });
  });
  for (let i = 0; i < places.length; i++) { const a = places[i], b = places[(i + 1) % places.length]; g.put(rail, (a[0] + b[0]) / 2, R.y, (a[1] + b[1]) / 2, Math.floor(i / 7) * 90); }
  const rT = (R.d * 0.85) / 2, o = S + 2 * rT;
  const ent = g.entablature({ path: k.rectPath(o, o), closed: true, y: ey, h: R.ent, order: 'ionic', parts: [0.26, 0.3, 0.44], depth: (o - R.core) / 2, proj: 0.62, dentils: true, friezeMat: Q.wall });
  // the parapet: yellow between the white blocks of the statues, a coping of brown sheet metal
  g.mat(Q.wall).flood(0.75);
  const pw = S + 0.5, ph = ringY - 0.1 - ent.top;
  g.box({ w: pw, h: ph, d: pw, y: ent.top, open: 'tb' });
  { const q = pw / 2 - 0.4; for (let i = 0; i < 4; i++) { g.push().rotY(i * 90); g.quad([q, ent.top, -q], [-q, ent.top, -q], [-q, ringY - 0.1, -q], [q, ringY - 0.1, -q]); g.pop(); } }
  g.mat(rust);
  g.sweep({ path: k.rectPath(pw, pw), closed: true, y: ringY - 0.12, profile: [[0, 0], [0.09, 0.02], [0.09, 0.1], [-0.4, 0.11], [-0.4, 0]] });
  g.mat(Q.trim).flood(0.9);
  for (const [x, z] of places) g.box({ w: 0.86, h: ph + 0.12, d: 0.86, x, y: ent.top, z, open: 'b' });
  g.mat(Q.roof).flood(0);
  g.box({ w: S, h: 0.05, d: S, y: ent.top + 0.1, open: 'b' });
  return ent.top + 0.1;
}
