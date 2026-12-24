/**
 * Церковь Трёх Святителей beside St Andrew's Cathedral (1740–1760, G. Trezzini): the warm church of the parish, a plain Baroque
 * house of God of two rows of windows. Measured from the mapped outline and photographs of 1900, 1911 and 1997 (PastVu):
 * main eave 8.5 m, the lower eastern part 6.5 m, the cornice of the drum 17.4 m, the cross 22.9 m. The ochre walls and
 * the red-brown roof are those of the colour photograph of 1997, the only one of this church among the sources.
 *
 * In the frame of the cathedral (+z = to the 6th Line, +x = towards Bolshoy Prospekt); the apse is at −z.
 */
import { ngon, at, shrink, skirt, apron, cornerPilasters, flatPilaster, archTrim, facetOnion, sheet, order, gable } from '../../../../world/landmark/ext/small-churches/common.js';

const X = -37.35;
/** The mapped outline: the walls keep to it. */
export const RING = [[-45.52, 27.62], [-29.39, 27.57], [-29.05, 1.44], [-31.71, 1.22], [-34.77, -3.58], [-39.19, -3.62], [-42.04, 1.06], [-45.56, 1.14]];
export const CROSS = 22.9;
const Z = { porch: 27.6, west: 25.3, r0: 15.65, r1: 6.2, low: 1.2 };
const E = { order: 7.15, eave: 8.5, lowOrder: 5.35, lowEave: 6.5, ridge: 14.2 };
const wp = 4.2, wb = 7.6, wr = 8.1, wl = 8.05;

export function threeSaints(g, k, M0) {
  const { KIND: K, PATTERN: P } = k;
  const M = {
    ...M0,
    wall: k.mat(K.plaster, g.far ? '#E2B598' : '#DE9F7C'), // from far away one tone for the wall and its pilasters
    shade: k.mat(K.plaster, '#CF906E'),
    roof: k.mat(K.roof, '#8C6059', { pattern: P.seams, param: 60 }),
    dome: k.mat(K.roof, '#59685F', { pattern: P.seams, param: 70 }),
    cap: k.mat(K.roof, '#59685F', { pattern: P.none }),
  };
  g.push().at(X, 0, 0);
  body(g, M);
  low(g, M);
  roofs(g, M);
  drum(g, M);
  g.pop();
}

const W1 = { w: 1.0, h: 2.1, sill: 0.95, bars: [2, 4], lit: 0.3, reveal: 0.24, surround: { type: 'eared', w: 0.18, proj: 0.07 }, pediment: { type: 'triangle', h: 0.42, proj: 0.2, gap: 0.12 }, sill2: true };
const W2 = { w: 0.95, h: 1.2, sill: 0.3, bars: [2, 2], lit: 0.3, reveal: 0.24, surround: { type: 'eared', w: 0.2, proj: 0.07 }, pediment: { type: 'segment', h: 0.22, proj: 0.16, gap: 0.05 } };

function body(g, M) {
  const path = [
    [-wp, Z.porch], [wp, Z.porch], [wp, Z.west], [wb, Z.west], [wb, Z.r0], [wr, Z.r0], [wr, Z.r1], [wb, Z.r1],
    [-wb, Z.r1], [-wr, Z.r1], [-wr, Z.r0], [-wb, Z.r0], [-wb, Z.west], [-wp, Z.west],
  ];
  const kind = ['porch', 'blank', 'end', 'side', 'blank', 'risalit', 'blank', 'east', 'blank', 'risalit', 'blank', 'side', 'end', 'blank'];
  const frame = { frameMat: M.frame, frame: 0.06 };
  const h1 = 4.0;
  const f = g.facade({
    path, closed: true,
    segments: Object.fromEntries(kind.map((q, i) => [i, q === 'side' ? { bays: 2, margin: 1.5 } : q === 'risalit' ? { bays: 3, margin: 1.55 } : q === 'porch' ? { bays: 1, margin: 0 } : q === 'end' ? { bays: 1, margin: 0.4 } : { blank: true }])),
    plinth: { h: 0.4, proj: 0.08, mat: M.plinth },
    storeys: [{ h: h1, mat: M.wall, window: { ...W1, ...frame } }, { h: E.order - 0.4 - h1, mat: M.wall, window: { ...W2, ...frame } }],
    trimMat: M.white,
    each: ({ seg, bay, storey }) => {
      const q = kind[seg];
      if (q === 'end') return storey ? { ...W2, w: 0.8, ...frame } : null;
      if (storey) return undefined;
      if (q === 'porch') return { door: { w: 1.25, h: 2.75, y: 0.0, head: 'round', mat: M.door, panels: [1, 3], reveal: 0.35, surround: { type: 'band', w: 0.16 } } };
      if (q !== 'risalit') return undefined;
      return bay === 1 ? { door: { w: 1.3, h: 2.6, y: 0.0, mat: M.door, panels: [1, 3], reveal: 0.3 } } : { ...W1, w: 1.1, h: 2.45, sill: 0.8, head: 'round', surround: false, pediment: false, ...frame };
    },
  });
  order(g.mat(M.white), { path, closed: true, y: E.order, h: E.eave - E.order, order: 'tuscan', proj: 0.55 });
  const pil = g.part((p) => flatPilaster(p.mat(M.white), { y: 0.4, h: E.order - 0.4, w: 0.72, proj: 0.13 }));
  const arch = g.part((p) => { archTrim(p.mat(M.white), { y: 1.2, w: 1.1, h: 2.45, t: 0.18, d: 0.08 }); if (p.near) p.box({ w: 1.7, h: 0.13, d: 0.22, y: 1.07, z: 0.11, open: 'k' }).box({ w: 1.9, h: 0.12, d: 0.22, y: 4.02, z: 0.11, open: 'k' }); });
  f.segments.forEach((s, i) => s.frame(() => {
    const q = kind[i];
    const west = i < 7 ? 0 : 1; // the side runs away from the street on the south, towards it on the north
    if (g.far) return;
    if (q === 'side') {
      const list = [0.42, 1.36, s.len / 2, s.len - 0.42];
      for (const x of list) g.put(pil, west ? s.len - x : x, 0, 0);
    } else if (q === 'risalit') for (const x of [0.45, 1.36, s.len - 1.36, s.len - 0.45]) g.put(pil, x, 0, 0);
    else if (q === 'porch') for (const x of [0.42, 1.34, s.len - 1.34, s.len - 0.42]) g.put(pil, x, 0, 0);
    if (q === 'risalit') {
      g.put(arch, s.centres[0], 0, 0);
      g.put(arch, s.centres[2], 0, 0);
      canopy(g, M, s.centres[1]);
    }
  }));
  // the pediments: the porch to the west, the projections to the south and the north
  const ped = (w, rise, depth) => gable(g, { w, y: E.eave, z: 0, rise, recess: 0.08, depth, cornice: { h: 0.45, proj: 0.5 }, mat: g.far ? M.wall : M.white, tympanumMat: M.wall, roofMat: M.roof });
  g.push().at(0, 0, Z.porch);
  ped(2 * wp, 2.5, 5.6);
  g.pop();
  for (const s of [-1, 1]) {
    g.push().at(s * wr, 0, (Z.r0 + Z.r1) / 2).rotY(s * 90);
    ped(Z.r0 - Z.r1, 2.55, 5.4);
    g.pop();
  }
  g.mat(M.step).box({ w: 2.4, h: 0.16, d: 0.8, z: Z.porch + 0.4, open: 'kb' });
}

/** The bent metal canopy over the southern and northern door, on two iron posts. */
function canopy(g, M, x) {
  const n = g.seg(8, 4), pts = [], lo = [];
  for (let i = 0; i <= n; i++) {
    const u = -1 + (2 * i) / n;
    const y = 3.75 + 0.42 * Math.cos((u * Math.PI) / 2);
    pts.push([x + u * 1.35, y]);
    lo.push([x + u * 1.35, y - 0.05]);
  }
  g.mat(M.cap).extrude({ pts: [...lo, ...pts.slice().reverse()], z0: 0, z1: 1.75 });
  if (!g.near) return;
  g.mat(M.iron);
  for (const s of [-1, 1]) {
    g.box({ w: 0.06, h: 3.75, d: 0.06, x: x + s * 1.25, z: 1.65, open: 'b' });
    g.tube({ path: [[x + s * 1.25, 3.0, 1.62], [x + s * 1.1, 3.5, 1.62], [x + s * 0.7, 3.9, 1.62]], r: 0.025, segments: 4 });
    g.tube({ path: [[x + s * 1.25, 2.9, 1.6], [x + s * 1.25, 3.5, 1.2], [x + s * 1.25, 3.72, 0.6]], r: 0.025, segments: 4 });
  }
  g.mat(M.step).box({ w: 2.2, h: 0.14, d: 1.3, x, z: 0.65, open: 'kb' });
}

/** A little onion on the roof; from far away one outline without its ball. */
function onion(g, M, o) {
  if (!g.far) return void facetOnion(g, { ball: o.yw + 1.2, br: 0.13, metal: M.cap, gold: M.gold, sides: 0, foot: 1.12, ...o });
  g.mat(M.cap).lathe({ sides: 4, profile: [[o.neck, o.y0], [o.neck, o.y1], [o.r * 1.1, o.yw], [0.06, o.yw + 0.8], [0.05, o.top]] });
}

const APSE = [[-31.71, 1.35], [-34.77, -3.58], [-39.19, -3.62], [-42.04, 1.35]].map((p) => [p[0] - X, p[1]]);
const LOW = [[wl, Z.r1], [wl, Z.low], ...APSE, [-wl, Z.low], [-wl, Z.r1]];

function low(g, M) {
  const kind = ['win', 'win', 'big', 'blind', 'big', 'win', 'win'];
  const w = { w: 1.05, h: 2.15, sill: 0.95, bars: [2, 4], lit: 0.3, reveal: 0.26, frameMat: M.frame, frame: 0.06, surround: { type: 'eared', w: 0.2, proj: 0.07 }, pediment: { type: 'triangle', h: 0.36, proj: 0.2, gap: 0.16 } };
  const f = g.facade({
    path: LOW,
    segments: Object.fromEntries(kind.map((q, i) => [i, q === 'blind' ? { blank: true } : { bays: 1, margin: 0 }])),
    plinth: { h: 0.4, proj: 0.08, mat: M.plinth },
    storeys: [{ h: E.lowOrder - 0.4, mat: M.wall, window: w }],
    trimMat: M.white,
    each: ({ seg }) => (kind[seg] === 'big' ? { ...w, w: 1.2 } : undefined),
  });
  order(g.mat(M.white), { path: LOW, y: E.lowOrder, h: E.lowEave - E.lowOrder, order: 'tuscan', proj: 0.5 });
  cornerPilasters(g.mat(M.white), LOW, { y: 0.4, h: E.lowOrder - 0.4, w: 0.55, proj: 0.12, corners: [1, 3, 4, 6], closed: false });
  if (!g.near) return;
  f.segments[3].frame(() => {
    g.mat(M.white);
    for (const s of [-1, 1]) g.box({ w: 0.16, h: 2.2, d: 0.07, x: f.segments[3].len / 2 + s * 0.6, y: 1.35, z: 0.035, open: 'kb' });
    g.box({ w: 1.7, h: 0.14, d: 0.2, x: f.segments[3].len / 2, y: 1.22, z: 0.1, open: 'k' }).box({ w: 1.5, h: 0.14, d: 0.2, x: f.segments[3].len / 2, y: 3.55, z: 0.1, open: 'k' });
  });
  g.mat(M.pipe);
  for (const [x, z, ox, oz] of [[wb, Z.west, 0.12, 0.14], [-wb, Z.west, -0.12, 0.14], [APSE[0][0], 1.35, 0.2, -0.2], [APSE[3][0], 1.35, -0.2, -0.2]]) {
    const e = z > 10 ? E.eave : E.lowEave;
    g.tube({ path: [[x + ox * 3, e - 0.2, z + oz * 3], [x + ox, e - 1.4, z + oz], [x + ox, 0.35, z + oz], [x + ox * 2, 0.15, z + oz * 2]], r: 0.07, segments: 6 });
  }
}

function roofs(g, M) {
  const y = E.eave + 0.015, o = 0.6, r = E.ridge, a = wb + o, z0 = Z.west + o, z1 = Z.r1 - o, za = Z.west - 5.2, zb = 9.6;
  g.mat(M.roof).flood(0.35);
  // the main hipped roof with its ridge towards the drum
  // the long slopes, cut back behind the tympanum of the projections
  const cx = wr - 0.35, cy = y + ((r - y) * (a - cx)) / a, c0 = Z.r0 + 0.1, c1 = Z.r1 - 0.1;
  const slope = [[a, y, z0], [a, y, c0], [cx, cy, c0], [cx, cy, c1], [a, y, c1], [a, y, z1], [0, r, zb], [0, r, za]];
  g.face(slope, { concave: true });
  g.face(slope.map((p) => [-p[0], p[1], p[2]]).reverse(), { concave: true });
  g.face([[-a, y, z0], [a, y, z0], [0, r, za]]);
  g.face([[a, y, z1], [-a, y, z1], [0, r, zb]]);
  // the lower eastern part: a hip against the wall of the body, the many-sided roof of the apse under it
  const yl = E.lowEave + 0.015, b = wl + 0.55, zl = Z.low - 0.55, top = 11.7;
  g.quad([b, yl, Z.r1 + 0.1], [b, yl, zl], [0, top, 4.3], [0, top, Z.r1 + 3]);
  g.quad([-b, yl, zl], [-b, yl, Z.r1 + 0.1], [0, top, Z.r1 + 3], [0, top, 4.3]);
  g.face([[b, yl, zl], [-b, yl, zl], [0, top, 4.3]]);
  g.mat(M.wall);
  for (const s of [-1, 1]) g.quad(...(s > 0 ? [[b, yl - 0.05, Z.r1 - 0.02], [0, yl - 0.05, Z.r1 - 0.02], [0, E.eave, Z.r1 - 0.02], [b - 0.9, E.eave, Z.r1 - 0.02]] : [[0, yl - 0.05, Z.r1 - 0.02], [-b, yl - 0.05, Z.r1 - 0.02], [-b + 0.9, E.eave, Z.r1 - 0.02], [0, E.eave, Z.r1 - 0.02]]));
  g.mat(M.roof);
  const c = [0, 0.2];
  const ring = [[APSE[0][0] + 0.55, 3.2], ...APSE.map((p) => [p[0] * 1.11, p[1] - 0.55]), [APSE[3][0] - 0.55, 3.2]];
  const t = shrink(ring, c, 0.13);
  sheet(g, [at(ring, yl), at(t, 9.8)], { smooth: false });
  g.face(at(t, 9.8));
  g.flood(1);
  // the little onions over the apse and over the western gable
  g.push().at(0, 0, 0.2);
  onion(g, M, { neck: 0.44, y0: 9.6, y1: 10.75, r: 0.64, yw: 11.2, top: 13.9, neckMat: M.white });
  g.pop();
  g.push().at(0, 0, Z.porch - 1.6);
  onion(g, M, { neck: 0.5, y0: 10.3, y1: 11.7, r: 0.74, yw: 12.2, top: 14.9, neckMat: M.roof });
  g.pop();
  if (g.far) return;
  g.mat(M.shade).box({ w: 0.75, h: 2.6, d: 0.6, x: 4.4, y: 9.0, z: Z.west - 0.9, open: 'b' });
  g.mat(M.cap).box({ w: 0.95, h: 0.12, d: 0.8, x: 4.4, y: 11.6, z: Z.west - 0.9 });
  for (const s of [-1, 1]) {
    // a dormer in the middle of each long slope
    g.push().at(s * 4.75, 10.0, 18.6).rotY(s * 90);
    g.mat(M.shade).box({ w: 0.95, h: 1.0, d: 1.7, z: -0.55, open: 'kb' });
    g.mat(M.dark).box({ w: 0.6, h: 0.6, d: 0.03, y: 0.3, z: 0.315, open: 'k' });
    g.mat(M.roof).extrude({ pts: [[-0.72, 0.95], [0.72, 0.95], [0, 1.42]], z0: -2.0, z1: 0.45 });
    g.pop();
  }
}

/** The blind octagonal drum on the ridge, the green helmet over it, the neck with the cross. */
function drum(g, M) {
  const a = 1.85, y0 = 12.3, y1 = 16.45, e = 17.4, c = (Z.r0 + Z.r1) / 2;
  g.push().at(0, 0, c);
  const oct = ngon(8, a);
  g.mat(M.wall);
  skirt(g, oct, true, 10.8, y1);
  cornerPilasters(g.mat(M.white), oct, { y: y0, h: y1 - y0, w: 0.3, proj: 0.08, cap: 0.26, base: 0.2 });
  order(g.mat(M.white), { path: oct, closed: true, y: y1, h: e - y1, order: 'tuscan', proj: 0.36 });
  g.mat(M.cap);
  apron(g, ngon(8, a + 0.36), e - 0.02, ngon(8, a - 0.02), e + 0.14);
  const all = [[1.98, e + 0.1], [1.96, e + 0.55], [1.78, e + 1.02], [1.44, e + 1.46], [0.95, e + 1.78], [0.45, e + 1.92]];
  g.mat(M.dome).lathe({ sides: 8, crease: 50, profile: g.near ? all : g.mid ? [all[0], all[2], all[4], all[5]] : [all[0], all[2], all[5]] });
  facetOnion(g, { neck: 0.34, y0: e + 1.85, y1: 20.15, r: 0.36, yw: 20.3, ball: 20.65, br: 0.26, top: CROSS, metal: M.cap, gold: M.gold, sides: 0, foot: 1.15, ring: false });
  g.pop();
}
