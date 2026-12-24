/**
 * Main Post Office: the street fronts. Ground floor of arches between rough blocks that bend into the arches; over it two rows of
 * windows, in the recessed parts between Tuscan pilasters; the portico of four columns over three portals.
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { TRANSOM } from '../../../../world/landmark/glazing.js';
import { ARCH, BACK, F2, F3, PORTICO, RING, SIDES, Y, streetLine } from './plan.js';

/** The joints of the blocks over the imposts. */
const LV = [Y.impostTop, 3.45, 3.98, 4.51, Y.string];
const GAP = 0.018, PROUD = 0.05;

/** The joint at height `y` beside an arch: where it leaves the archivolt and where it turns level. */
function bend(a, y, i, dir) {
  const R = a.r + ARCH.band + 0.015, h = y - a.s;
  if (h <= 0.01) return [[a.x + dir * R, y], [a.x + dir * R, y]];
  const q = Math.min(0.935, h / (R + 0.26 + 0.1 * i)), c = Math.sqrt(1 - q * q);
  return [[a.x + dir * R * c, a.s + R * q], [a.x + (dir * h * c) / q, y]];
}

/** Left or right flank of a block, from its lower to its upper joint. */
function flank(e, y0, y1, i, dir) {
  if (e.edge !== undefined) return [[e.edge + dir * GAP, y0], [e.edge + dir * GAP, y1]];
  const lo = bend(e, y0, i, dir), hi = bend(e, y1, i + 1, dir), R = e.r + ARCH.band + 0.015, out = [];
  if (y0 > e.s + 0.01) out.push(lo[1]);
  out.push(lo[0]);
  const t0 = Math.asin(Math.min(1, Math.max(0, (lo[0][1] - e.s) / R))), t1 = Math.asin(Math.min(1, Math.max(0, (hi[0][1] - e.s) / R)));
  if (lo[0][1] < e.s) out.push([e.x + dir * R, e.s]);
  if (t1 - t0 > 0.1) out.push([e.x + dir * R * Math.cos((t0 + t1) / 2), e.s + R * Math.sin((t0 + t1) / 2)]);
  if (y1 > e.s + 0.01) out.push(hi[0]);
  out.push(hi[1]);
  return out;
}

/** All blocks of a ground floor `L` long; `down`: they go down to the base (the portico), else to the granite plinth. */
function blocks(g, M, L, arches, down) {
  const list = [{ edge: 0 }, ...arches, { edge: L }];
  const put = (pts, m = M.block, z1 = PROUD) => g.mat(m).extrude({ pts, z0: 0, z1, back: false });
  for (let j = 0; j + 1 < list.length; j++) {
    const A = list[j], B = list[j + 1], x0 = A.edge !== undefined ? A.edge : A.x + A.r + ARCH.band, x1 = B.edge !== undefined ? B.edge : B.x - B.r - ARCH.band, w = x1 - x0, x = (x0 + x1) / 2;
    const rows = [...(down ? [Y.base, 0.85] : []), Y.plinth, 1.74, 2.18, Y.impost];
    g.mat(M.block);
    for (let i = 0; i + 1 < rows.length; i++) g.box({ w: w - 2 * GAP, h: rows[i + 1] - rows[i] - 2 * GAP, d: PROUD, x, y: rows[i] + GAP, z: PROUD / 2, open: 'k' });
    g.mat(M.trim).box({ w, h: 0.19, d: 0.07, x, y: Y.impost, z: 0.035, open: 'k' });
    g.box({ w: w + 0.06, h: 0.08, d: 0.12, x, y: Y.impost + 0.21, z: 0.06, open: 'k' });
    for (let i = 0; i < 4; i++) put([...flank(A, LV[i] + GAP, LV[i + 1] - GAP, i, 1), ...flank(B, LV[i] + GAP, LV[i + 1] - GAP, i, -1).reverse()]);
    if (!down) {
      // rough granite in two rows under the piers
      g.mat(M.granite);
      for (const y of [Y.base, 0.85]) g.box({ w: w + 0.1, h: 0.43, d: 0.09, x, y: y + 0.01, z: 0.045, open: 'k' });
    }
  }
  for (const a of arches) {
    const R = a.r + ARCH.band + 0.015, top = LV[4] - GAP, h = top - a.s, t = (80 * Math.PI) / 180;
    for (const s of [-1, 1]) {
      const [p, q] = bend(a, LV[4] - GAP, 4, s);
      put([[p[0] + s * -0.03, p[1] + 0.012], [a.x + s * R * Math.cos(t), a.s + R * Math.sin(t)], [a.x + (s * h) / Math.tan(t), top], [q[0] - s * 0.045, q[1]]]);
    }
    const u = 0.15;
    put([[a.x - u * (a.r / R), a.s + a.r - 0.05], [a.x + u * (a.r / R), a.s + a.r - 0.05], [a.x + u * 1.5, Y.string + 0.02], [a.x - u * 1.5, Y.string + 0.02]], M.trim, 0.12);
  }
}

/** What is left of the blocks in the middle distance: keystones and the band of the imposts. */
function plainBands(g, M, L, arches) {
  const cuts = [0, ...arches.flatMap((a) => [a.x - a.r - ARCH.band, a.x + a.r + ARCH.band]), L];
  g.mat(M.trim);
  for (let i = 0; i < cuts.length; i += 2) g.box({ w: cuts[i + 1] - cuts[i], h: Y.impostTop - Y.impost, d: 0.08, x: (cuts[i] + cuts[i + 1]) / 2, y: Y.impost, z: 0.04, open: 'kblr' });
  for (const a of arches) g.box({ w: 0.36, h: Y.string - Y.arch, d: 0.12, x: a.x, y: Y.arch, z: 0.06, open: 'ktb' });
}

/** The parts that repeat along the fronts, drawn once. */
export function pieces(g, k, M) {
  const win = (f, rows, bar) => g.part((p) => {
    p.mat(M.wall).window({ w: f.w, h: f.h, reveal: 0.26, frame: 0.08, bars: [2, p.mid ? (f === F2 ? TRANSOM : 1) : rows], frameMat: M.frame, lit: 0.45, sill: false });
    if (p.near && bar) p.mat(M.frame).box({ w: f.w, h: 0.1, d: 0.07, y: f.h * bar, z: -0.2, open: 'klr' });
  });
  const h = Y.arch - Y.plinth;
  const arch = g.part((p) => {
    p.mat(M.trim).window({ w: ARCH.w, h, y: Y.plinth, head: 'round', reveal: 0.36, frame: 0.09, bars: [2, p.mid ? TRANSOM : 4], frameMat: M.frame, lit: 0.6, glass: 'hall', sill: { h: 0.1, proj: 0.12 }, surround: { type: 'band', w: ARCH.band, proj: 0.06 } });
    if (p.near) p.mat(M.panel).box({ w: ARCH.w + 0.3, h: Y.plinth - Y.base - 0.12, d: 0.03, y: Y.base, z: 0.015, open: 'k' });
  });
  const portal = (r, lit) => g.part((p) => door(p, M, r, lit));
  return { w2: win(F2, 4, 0.66), w3: win(F3, 2), arch, gate: portal(0.9, 0.25), side: portal(0.91, 0.7), main: portal(1.65, 1) };
}

/** A portal: a deep arched recess in smooth plaster, the wooden door under a fan at its back. */
function door(g, M, r, lit) {
  const h = Y.arch - 0.02, s = Y.arch - r;
  if (g.near) {
    g.mat(M.trim).door({ w: 2 * r, h, y: 0.02, head: 'round', reveal: 0.95, mat: M.door, frameMat: M.door, transom: Y.arch - Math.min(s, 2.75), leaves: 2, lit, surround: { type: 'band', w: ARCH.band, proj: 0.06, mat: M.trim } });
    g.mat(M.base).box({ w: 2 * r, h: 0.34, d: 0.95, y: -0.3, z: -0.475, open: 'kblr' });
    // framed panels on the leaves, a moulding under the fan
    const n = r > 1.2 ? 4 : 2, w = (2 * r - 0.16) / n, top = Math.min(s, 2.75) - 0.1;
    g.mat(M.door).box({ w: 2 * r, h: 0.12, d: 0.12, y: top + 0.04, z: -0.93, open: 'klr' });
    for (let i = 0; i < n; i++) for (const [y0, y1] of [[0.2, 0.86], [1.0, 1.62], [1.76, top - 0.06]]) {
      const x = -r + 0.08 + (i + 0.5) * w;
      g.box({ w: w - 0.16, h: y1 - y0, d: 0.05, x, y: y0, z: -0.93, open: 'k' });
      g.box({ w: w - 0.3, h: y1 - y0 - 0.14, d: 0.03, x, y: y0 + 0.07, z: -0.9, open: 'k' });
    }
  } else {
    g.mat(M.trim).window({ w: 2 * r, h, y: 0.02, head: 'round', bars: [2, 3], frameMat: M.door, lit, glass: 'hall', sill: false, surround: { type: 'band', w: ARCH.band } });
    g.mat(M.door).box({ w: 2 * r, h: Math.min(s, 2.75), d: 0.09, y: 0.02, z: 0.045, open: 'kb' });
  }
}

const panes = (axes, l0, l1) => axes.map((x, i) => [i ? (axes[i - 1] + x) / 2 : l0, i + 1 < axes.length ? (axes[i + 1] + x) / 2 : l1, x]);

/** The smooth wall of the ground floor with its arches cut in; joints drawn by the shader where the blocks are not modelled. */
function groundWall(g, M, L, arches, gates) {
  g.mat(g.near ? M.joint : M.blockFlat);
  if (!g.near) { g.quad([0, 0, 0], [L, 0, 0], [L, Y.belt, 0], [0, Y.belt, 0]); return; }
  const holes = arches.map((a) => ({ x: a.x, y: gates(a) ? 0.02 : Y.plinth, w: 2 * a.r, h: Y.arch - (gates(a) ? 0.02 : Y.plinth), head: 'round' }));
  if (!holes.length) { g.quad([0, 0, 0], [L, 0, 0], [L, Y.belt, 0], [0, Y.belt, 0]); return; }
  panes(arches.map((a) => a.x), 0, L).forEach(([a, b], i) => g.wallOpenings({ x0: a, y0: 0, w: b - a, h: Y.belt, holes: [holes[i]] }));
}

function base(g, M, L, a0, a1, gates) {
  // the smooth granite at the pavement, cut at the portals
  const cuts = [a0, ...gates.flatMap(([x, r]) => [x - r + 0.03, x + r - 0.03]), a1];
  g.mat(M.base);
  for (let i = 0; i < cuts.length; i += 2) g.box({ w: cuts[i + 1] - cuts[i], h: Y.base + 0.3, d: 0.4, x: (cuts[i] + cuts[i + 1]) / 2, y: -0.3, z: -0.07, open: 'kb' });
}

function upper(g, k, M, P, s, l0, l1) {
  const z = -BACK, y0 = Y.belt - 0.05, h = Y.cap + 0.1 - y0, recess = s.kind === 'recess';
  g.mat(M.wall);
  if (!g.near || !s.axes.length) g.quad([l0, y0, z], [l1, y0, z], [l1, y0 + h, z], [l0, y0 + h, z]);
  else panes(s.axes, l0, l1).forEach(([a, b, x], i) => {
    const blind = s.blind === i;
    g.wallOpenings({ x0: a, y0, w: b - a, h, z, depth: blind ? 0.16 : 0, holes: blind ? [{ x, y: F2.y, w: 2.3, h: 3.45 }, { x, y: Y.band + 0.16, w: 2.3, h: 1.36, head: 'round' }] : [{ x, y: F2.y, w: F2.w, h: F2.h }, { x, y: F3.y, w: F3.w, h: F3.h }] });
    if (blind) g.mat(M.wall).quad([x - 1.2, F2.y - 0.1, z - 0.16], [x + 1.2, F2.y - 0.1, z - 0.16], [x + 1.2, Y.cap, z - 0.16], [x - 1.2, Y.cap, z - 0.16]);
  });
  const axes = s.axes;
  axes.forEach((x, i) => {
    if (s.blind !== i) { g.put(P.w2, x, F2.y, z); g.put(P.w3, x, F3.y, z); }
    if (s.rail === i || s.blind === i) g.mat(M.trim).balustrade({ w: 1.9, x, y: Y.belt + 0.05, z: z + 0.13, h: 0.92, thick: 0.15, spacing: 0.24, pedestals: 0 });
  });
  g.mat(M.trim);
  const shelf = (a, b, y, hh, d) => g.box({ w: b - a, h: hh, d, x: (a + b) / 2, y, z: z + d / 2, open: g.mid && recess ? 'klr' : 'k' });
  if (!recess) {
    // the broad plain belts of the corner parts, carried round their corners
    for (const [y, hh, dd] of [[Y.sill2 - 0.14, 0.14, 0.12], [Y.band - 0.52, 0.5, 0.035], [Y.band, 0.12, 0.13]]) shelf(l0 - (l0 > 0 ? dd : 0), l1 + dd, y, hh, dd);
    return;
  }
  const half = 1.65, posts = [axes[0] - half, ...axes.map((x) => x + half)].filter((x) => x > l0 + 0.3 && x < l1 - 0.3);
  for (const x of posts) {
    g.mat(M.trim).pilaster({ x, y: Y.foot, z, w: 0.72, h: Y.cap - Y.foot, proj: 0.13, order: 'tuscan', mat: M.trim, capMat: M.trim, baseMat: M.trim });
    g.mat(M.trim).box({ w: 0.94, h: Y.foot - Y.belt + 0.02, d: 0.19, x, y: Y.belt - 0.02, z: z + 0.095, open: g.mid ? 'kblr' : 'kb' });
  }
  const cuts = [l0 - 0.36, ...posts, l1 + 0.36];
  g.mat(M.trim);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i] + 0.36, b = cuts[i + 1] - 0.36;
    if (b - a < 0.4) continue;
    shelf(a, b, Y.sill2 - 0.14, 0.14, 0.13);
    shelf(a, b, Y.band, 0.11, 0.13);
    if (g.near) shelf(a, b, Y.band - 0.3, 0.05, 0.03);
  }
}

/** The four columns, the porch behind them, the balustrades. Frame of the portico side; the storey below is drawn by `ground`. */
function porch(g, k, M, P, L) {
  const { columns, back, d, arches } = PORTICO, z = -back, y0 = Y.belt, axes = arches.map((a) => a.x);
  g.mat(M.wall);
  const h = Y.cap + 0.05 - y0;
  if (g.near) panes(axes, 0, L).forEach(([a, b, x]) => g.wallOpenings({ x0: a, y0, w: b - a, h, z, holes: [{ x, y: F2.y, w: F2.w, h: F2.h }, { x, y: F3.y, w: F3.w, h: F3.h }] }));
  else g.quad([0, y0, z], [L, y0, z], [L, y0 + h, z], [0, y0 + h, z]);
  for (const x of axes) { g.put(P.w2, x, F2.y, z); g.put(P.w3, x, F3.y, z); }
  // the floor and the ceiling of the porch
  g.mat(M.base).quad([0.2, y0, -BACK], [L - 0.2, y0, -BACK], [L - 0.2, y0, z], [0.2, y0, z]);
  g.mat(M.trim).quad([BACK, Y.cap, z], [L - BACK, Y.cap, z], [L - BACK, Y.cap, -BACK], [BACK, Y.cap, -BACK]);
  const foot = y0, zc = -BACK - d * 0.42;
  const col = g.part((p) => {
    p.mat(M.trim).box({ w: 1.4, h: 0.3, d: 1.4, y: foot - 0.14, z: 0, open: 'b' });
    p.column({ order: 'tuscan', h: Y.cap - foot - 0.16, d, y: foot + 0.16, taper: 0.84, mat: M.trim, capMat: M.trim, baseMat: M.trim });
  });
  for (const x of columns) {
    g.put(col, x, 0, zc);
    g.mat(M.trim).pilaster({ x, y: foot, z, w: 0.78, h: Y.cap - foot, proj: 0.12, order: 'tuscan', mat: M.trim, capMat: M.trim, baseMat: M.trim });
  }
  for (let i = 0; i < 3; i++) {
    const a = columns[i] + 0.54, b = columns[i + 1] - 0.54;
    g.mat(M.trim).balustrade({ w: b - a, x: (a + b) / 2, y: foot, z: zc + 0.1, h: 0.86, thick: 0.2, spacing: 0.27, pedestals: 0 });
  }
  g.mat(M.trim);
  for (const [a, b] of [[[0.02, z], [0.02, zc + 0.3]], [[L - 0.02, zc + 0.3], [L - 0.02, z]]]) g.balustrade({ path: [[a[0], a[1]], [b[0], b[1]]], y: foot, h: 0.86, thick: 0.2, spacing: 0.27, pedestals: 0 });
}

/** The pediment and its little beams under the raking cornice. */
function gable(g, M, L) {
  const w = L - 2 * BACK, rise = 2.45, x = L / 2, z = -BACK;
  g.mat(M.trim).pediment({ w, rise, x, y: Y.eave - 0.03, z, cornice: { h: 0.5, proj: 0.78 }, recess: 0.12, depth: 6.6, roofMat: M.roof, tympanumMat: M.wall });
  if (g.far) return;
  const hw = w / 2 + 0.78, a = Math.atan2(rise, hw), l = Math.hypot(rise, hw), n = 15;
  for (const s of [-1, 1]) for (let i = 1; i < n; i++) {
    const t = i / n;
    g.push().at(x + s * hw * (1 - t), Y.eave - 0.05 + rise * t, z).rotZ((-s * a * 180) / Math.PI);
    g.box({ w: Math.min(0.3, l), h: 0.2, d: 0.5, y: -0.16, z: 0.22, open: 'k' });
    g.pop();
  }
}

/** The profile from the capitals to the eaves, swept round all street sides. */
const EAVES = [[0, Y.cap - 0.02], [0.06, Y.cap], [0.06, Y.cap + 0.1], [0.02, Y.cap + 0.14], [0.02, Y.frieze], [0.09, Y.frieze + 0.03], [0.14, Y.bed], [0.14, Y.corona - 0.01], [0.78, Y.corona], [0.78, Y.corona + 0.22], [0.86, Y.corona + 0.26], [0.95, Y.eave - 0.04], [0.55, Y.eave]];
const BELT = [[-0.02, Y.string - 0.02], [0.07, Y.string], [0.09, Y.string + 0.12], [0.24, Y.string + 0.2], [0.24, Y.string + 0.33], [0.2, Y.string + 0.36], [-BACK - 0.02, Y.belt]];

function modillions(g, M, l0, l1) {
  // in the middle distance the pitch widens a little: they merge into a row of teeth there
  const n = Math.round((l1 - l0) / (g.near ? 0.84 : 1.12)), p = (l1 - l0) / n;
  g.mat(M.trim);
  for (let i = 0; i < n; i++) g.box({ w: g.near ? 0.32 : 0.42, h: 0.19, d: 0.58, x: l0 + (i + 0.5) * p, y: Y.bed + 0.01, z: -BACK + 0.42, open: 'kt' });
}

/** All street sides but the roof. */
export function fronts(g, k, M) {
  const UP = streetLine(-BACK), P = g.far ? null : pieces(g, k, M);
  for (const s of SIDES) {
    const j = s.i + 1, ux = (s.b[0] - s.a[0]) / s.len, uz = (s.b[1] - s.a[1]) / s.len;
    const along = (p, q) => (p[0] - q[0]) * ux + (p[1] - q[1]) * uz, l0 = along(UP[s.i], s.a), l1 = s.len + along(UP[j], s.b);
    onRun(g, s.a, s.b, (L) => {
      const portico = s.kind === 'portico';
      const arches = portico ? PORTICO.arches.map((a) => ({ ...a, s: Y.arch - a.r })) : s.axes.map((x) => ({ x, r: ARCH.w / 2, s: Y.arch - ARCH.w / 2 }));
      const isGate = (a) => portico || (s.gate !== undefined && a === arches[s.gate]);
      groundWall(g, M, L, arches, isGate);
      const b0 = l0 > 0 ? -0.13 : 0.13, b1 = L + (l1 < L ? 0.13 : -0.13);
      base(g, M, L, b0, b1, arches.filter(isGate).map((a) => [a.x, a.r]));
      if (g.near) blocks(g, M, L, arches, portico || s.kind === 'jog');
      else plainBands(g, M, L, arches);
      arches.forEach((a, i) => g.put(portico ? (i === 1 ? P.main : P.side) : isGate(a) ? P.gate : P.arch, a.x, 0, 0));
      if (portico) { porch(g, k, M, P, L); gable(g, M, L); } else if (s.i !== PORTICO.side - 1 && s.i !== PORTICO.side + 1) upper(g, k, M, P, s, l0, l1);
      if (s.kind === 'recess' || portico) modillions(g, M, l0, l1);
      pipes(g, M, s, L);
    });
  }
  // the ends of the set-back storeys at the party wall
  g.mat(M.wall);
  const n = RING.length - 1;
  for (const [a, b] of [[UP[0], RING[0]], [RING[n], UP[n]]]) {
    const v = (p, y) => [p[0], y, p[1]];
    g.quad(v(a, 0), v(b, 0), v(b, Y.eave), v(a, Y.eave));
    g.quad(v(b, 0), v(a, 0), v(a, Y.eave), v(b, Y.eave));
  }
  g.mat(M.trim).sweep({ path: RING, y: 0, profile: BELT });
  g.sweep({ path: UP, y: 0, profile: EAVES });
}

/** Downpipes in the corners beside the portico and the corner parts. */
function pipes(g, M, s, L) {
  if (s.kind !== 'recess') return;
  g.mat(M.pipe);
  for (const x of [0.22, L - 0.22]) {
    if (g.mid) g.tube({ path: [[x, 13.2, 0.36], [x, 12.3, 0.02], [x, 5.9, 0.02], [x, 5.4, 0.33], [x, 4.6, 0.16], [x, 0.22, 0.24]], r: 0.09, segments: 3 });
    else g.tube({ path: [[x, 13.5, 0.4], [x, 13.0, 0.3], [x, 12.3, 0.02], [x, 5.9, 0.02], [x, 5.5, 0.32], [x, 4.95, 0.34], [x, 4.6, 0.16], [x, 0.45, 0.16], [x, 0.22, 0.36]], r: 0.085, segments: 8 });
  }
}

/** Far level: three storeys of shader windows on the outline, the portico as four posts under a gable. */
export function farFronts(g, k, M) {
  const st = (h, mat, w, wh, sill) => ({ h, mat, window: { w, h: wh, sill } });
  const storeys = [st(Y.belt, M.blockFlat, 1.8, 2.9, 1.3), st(4.6, M.wall, 1.35, 2.9, 1.18), st(3.9, M.wall, 1.35, 1.32, 0.88)];
  g.facade({ path: RING, y: 0, bay: 3.35, storeys, trimMat: M.trim });
  g.mat(M.trim).sweep({ path: streetLine(-BACK), y: 0, profile: [[0, Y.cap], [0.14, Y.corona], [0.85, Y.corona + 0.02], [0.95, Y.eave], [0.55, Y.eave]] });
  const s = SIDES[PORTICO.side];
  onRun(g, s.a, s.b, (L) => {
    g.mat(M.trim);
    for (const x of PORTICO.columns) g.box({ w: 0.86, h: Y.cap - Y.belt, d: 0.5, x, y: Y.belt, z: 0.1, open: 'ktb' });
    gable(g, M, L);
  });
}
