/**
 * The two-storey wing of the podvorye along the embankment, its porch with the double arch and the small onion, and the
 * plain ranges round the yard (15th Line side). The river front and the porch follow the photographs of about 1905,
 * 1977 and 1996 (PastVu 245546, 1255761, 711251); the yard fronts are the same wall without its ornament [E].
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { at } from '../../../../world/landmark/ext/small-churches/common.js';
import { iconFigure } from '../../../../world/landmark/ext/nevsky/russian.js';
import { stepArch, gablet, beaded, square, squareRow, toothed, belt, pane, wall, crossOn, keelPath } from './parts.js';

const X0 = -47.05, XA = -26.49, XB = -16.09, XC = -12;
const ZA = 22.55, ZB = 19.63, ZR = 12.6; // fronts of the two parts and of the wall behind the porch
const EAVE = 12.6;

/** The outline on the ground without the porch, left to right seen from outside; the range up the yard follows. */
const PLAN = [[X0, ZA], [XA, ZA], [XA, ZB], [XB, ZB], [XB, ZR], [XC, ZR], [XC, -5.52], [-27.5, -5.52], [-27.48, 2.52], [-36, 2.54], [-36.04, -39.16], [-0.35, -39.2], [-0.36, -50.14], [X0, -50.11]];

/** Windows of a run: `[middle, kind]`; `big` a wide light under a tall keel, `three` narrow lights, `blind` a filled one. */
const RUNS = [
  { bays: [[2.5, 'one'], [5.9, 'one'], [9.7, 'three'], [13.4, 'one'], [16.7, 'big']], rich: true },
  { bays: [[1.45, 'one']], rich: true },
  { bays: [[2.0, 'one'], [4.95, 'one'], [8.0, 'one']], rich: true, door: 8.55 },
  { bays: [[1.5, 'one'], [3.6, 'blind'], [5.7, 'blind']], rich: true, upper: true },
  { bays: [[2.0, 'three']], rich: true, upper: true },
  null, // against the church
  { bays: [[2.5, 'one'], [6, 'one'], [9.5, 'one'], [13, 'one']] },
  { bays: [[2.3, 'one'], [5.8, 'one']] },
  { bays: [[2.2, 'one'], [6.2, 'one']] },
  { bays: [3, 7, 11, 15, 19, 23, 27, 31, 35, 39].map((x) => [x, 'one']) },
  { bays: [3, 7, 11, 15, 19, 23, 27, 31].map((x) => [x, 'one']) },
  { bays: [[5.4, 'one']] },
  { bays: [3, 7.5, 12, 16.5, 21, 25.5, 30, 34.5, 39, 43.5].map((x) => [x, 'one']) },
  null, // the party wall
];

/** The windows of one bay on one floor, relative to its middle. */
const lights = (kind, floor) => {
  const [y, h] = floor ? [7.3, 3.0] : [2.95, 2.6];
  if (kind === 'three') return [-0.95, 0, 0.95].map((x) => ({ x, y, w: 0.62, h: h + 0.1 }));
  return [{ x: 0, y, w: kind === 'big' ? 1.6 : 1.12, h: kind === 'big' ? h + 0.35 : h }];
};

function run(g, k, M, len, r) {
  const holes = [];
  for (const [x, kind] of r.bays) for (const f of r.upper || (g.far && !r.rich) ? [1] : [0, 1]) for (const l of lights(kind, f)) {
    if (r.door && f === 0 && x === 8.0) continue;
    holes.push({ ...l, x: l.x + x, blind: kind === 'blind' });
  }
  g.mat(M.brick);
  wall(g, { x0: 0, x1: len, y0: 2.1, y1: EAVE, holes: holes.filter((h) => !h.blind) });
  for (const h of holes) {
    if (h.blind) g.mat(M.deep).quad([h.x - h.w / 2, h.y, 0.02], [h.x + h.w / 2, h.y, 0.02], [h.x + h.w / 2, h.y + h.h - 0.3, 0.02], [h.x - h.w / 2, h.y + h.h - 0.3, 0.02]);
    else pane(g, M, { ...h, bars: h.w < 0.8 ? [1, 4] : [2, 4], reveal: 0.28, lit: 0.45 });
  }
  if (!r.rich || g.far) return;
  const tall = g.part((p) => { p.mat(M.trim); beaded(p, 2.35, 0.13, 5); }), low = g.part((p) => { p.mat(M.trim); beaded(p, 1.95, 0.12, 4); });
  for (const [x, kind] of r.bays) for (const f of r.upper ? [1] : [0, 1]) {
    const L = lights(kind, f), w = L[0].w, top = L[0].y + L[0].h, near = kind === 'three' ? 1.55 : w / 2 + 0.3;
    if (r.door && f === 0 && x === 8.0) continue;
    for (const s of [-1, 1]) if (g.near) {
      g.put(f ? tall : low, x + s * near, L[0].y, 0.18);
      g.mat(M.trim).box({ w: 0.4, h: 0.35, d: 0.36, x: x + s * near, y: L[0].y + (f ? 2.35 : 1.95), z: 0.18, open: 'k' });
    }
    if (kind === 'three') for (const l of L) stepArch(g, k, M, { x: x + l.x, y: top - 0.3, r: 0.56, d: 0.2, keel: 52, tile: M.glass });
    else stepArch(g, k, M, { x, y: top - w / 2, r: w / 2 + 0.42, d: 0.22, keel: f ? 56 : 0, tile: M.glass });
    if (g.near) belt(g, M, { path: [[x - near - 0.2, 0], [x + near + 0.2, 0]], y: L[0].y - 0.5, h: 0.4, p: 0.16 });
  }
  // squares on the strips between the windows and little archivolts over them
  const xs = r.bays.map((b) => b[0]), strips = [];
  for (let i = 0; i + 1 < xs.length; i++) strips.push((xs[i] + xs[i + 1]) / 2);
  if (len > 9) strips.push(len - (len > 15 ? 1.7 : 0.75), 0.6);
  for (const x of strips) {
    for (const y of r.upper ? [7.9, 9.0] : [3.5, 4.75, 7.9, 9.0]) square(g, M, { x, y, s: 0.62 });
    if (g.near) stepArch(g, k, M, { x, y: 9.85, r: 0.5, d: 0.2, keel: 56 });
  }
  if (r.door) sideDoor(g, k, M, r.door);
  if (g.near) for (const [x, kind] of r.bays) if (!r.upper && kind !== 'three') g.mat(M.dark).quad([x - 0.5, 0.5, 0.2], [x + 0.5, 0.5, 0.2], [x + 0.5, 1.5, 0.2], [x - 0.5, 1.5, 0.2]);
}

/** The small keel porch over the door of the wing. */
function sideDoor(g, k, M, x) {
  g.push().at(x, 0, 0);
  g.mat(M.stone).box({ w: 2.3, h: 2.5, d: 0.75, y: 0, z: 0.38, open: 'kb' });
  g.mat(M.oak).face([[-0.6, 0.2, 0.78], [0.6, 0.2, 0.78], [0.6, 2.0, 0.78], [0.3, 2.45, 0.78], [-0.3, 2.45, 0.78], [-0.6, 2.0, 0.78]]);
  stepArch(g, k, M, { y: 2.3, z: 0.5, r: 1.15, d: 0.35, back: 0.5, keel: 56, tile: M.deep });
  g.mat(M.granite).box({ w: 1.9, h: 0.17, d: 0.5, y: 0, z: 1.0, open: 'kb' });
  if (g.near) for (const s of [-1, 1]) { g.push().at(s * 0.9, 0.3, 0.88); g.mat(M.trim); beaded(g, 1.95, 0.13, 2); g.pop(); }
  g.pop();
}

/** Middle of the porch front, which stands across the corner between the wing and the church [PastVu 128795, 138629, 245546]. */
const PORCH = { x: -12.07, z: 16.77, hw: 2.3, d: 3.4 };

/** The porch: the deep keel arch with two arches hung from its middle, three lunettes of mosaic, the onion. */
function porch(g, k, M) {
  const { hw, d } = PORCH, top = 6.1, spring = 3.75;
  // the low wall between it and the church, with one window
  g.push().at(XC, 0, 12.95).rotY(90);
  g.mat(M.granite).quad([-1.0, 0, 0.06], [1.2, 0, 0.06], [1.2, 1.6, 0.06], [-1.2, 1.6, 0.06]);
  const fl = { x: -0.1, y: 2.0, w: 0.8, h: 2.6 };
  g.mat(M.brick);
  wall(g, { x0: -1.2, x1: 1.0, y0: 1.55, y1: top, holes: [fl] });
  pane(g, M, { ...fl, bars: [2, 3], lit: 0.2 });
  if (g.near) for (const s of [-1, 1]) { g.push().at(fl.x + s * 0.56, 2.0, 0.12); g.mat(M.trim); beaded(g, 2.2, 0.1, 6); g.pop(); }
  toothed(g, M, { path: [[-1.2, 0], [1.0, 0]], y: top - 0.45, h: 0.5, p: 0.26, caps: false });
  g.pop();
  g.mat(M.roof).quad([XC + 0.26, top + 0.06, 14.4], [XC + 0.26, top + 0.06, 11.9], [XB, 7.9, 11.9], [XB, 7.9, 14.4]);

  g.push().at(PORCH.x, 0, PORCH.z).rotY(45);
  // its sides
  g.mat(M.brick);
  for (const s of [-1, 1]) { const f = [[s * hw, 0, 0], [s * hw, 0, -d], [s * hw, top, -d], [s * hw, top, 0]]; g.quad(...(s > 0 ? f : f.reverse())); }
  if (g.far) {
    g.quad([-hw, 0, 0], [hw, 0, 0], [hw, 8.2, 0], [-hw, 8.2, 0]);
    g.mat(M.dark).quad([-1.3, 0.2, 0.05], [1.3, 0.2, 0.05], [1.3, 4.6, 0.05], [-1.3, 4.6, 0.05]);
  } else {
    const n = g.seg(12, 6), w = 2.5, arch = [];
    for (let i = 0; i <= n; i++) arch.push([(w / 2) * Math.cos((i / n) * Math.PI), spring + (w / 2) * Math.sin((i / n) * Math.PI)]);
    const hole = [[-w / 2, 0.3], [w / 2, 0.3], ...arch], c3 = (l, z) => l.map((p) => [p[0], p[1], z]);
    g.mat(M.trim).face([[-hw, 0, 0], [hw, 0, 0], [hw, top, 0], [-hw, top, 0]], { concave: true, holes: [c3(hole, 0)] });
    for (let i = 0; i < hole.length; i++) { const a = hole[i], b = hole[(i + 1) % hole.length]; g.quad([...a, 0], [...b, 0], [...b, -1.3], [...a, -1.3]); }
    if (g.near) {
      // two arches and the hanging stone between them, in the air above the steps
      const plate = [[-w / 2, 3.6]];
      for (const s of [-1, 1]) for (let i = 0; i <= 8; i++) plate.push([s * 0.61 - 0.5 * Math.cos((i / 8) * Math.PI), 3.85 + 0.5 * Math.sin((i / 8) * Math.PI)]);
      plate.push([w / 2, 3.6]);
      for (const a of arch) if (a[1] > 3.76) plate.push(a);
      g.mat(M.plaster).extrude({ pts: plate, z0: -0.45, z1: -0.2, back: false });
      g.mat(M.trim).lathe({ x: 0, z: -0.32, segments: 8, crease: 50, profile: [[0, 3.32], [0.14, 3.44], [0.19, 3.58], [0.1, 3.7], [0.2, 3.84], [0.2, 3.95]] });
      g.mat(M.tile).lathe({ x: 0, z: -0.2, segments: 8, profile: [[0.16, 4.62], [0.17, 4.63]] });
    }
    g.mat(M.dark).face(c3(hole, -1.28));
    g.mat(M.oak).quad([-0.95, 0.3, -1.24], [0.95, 0.3, -1.24], [0.95, 3.0, -1.24], [-0.95, 3.0, -1.24]);
    if (g.near) g.mat(M.iron).box({ w: 0.05, h: 2.7, d: 0.04, y: 0.3, z: -1.22, open: 'kbt' });
    // the archivolts: a wide ornamented band drawn up to a point
    const line = keelPath(0, spring, w / 2 + 0.03, g.seg(14, 6), 66);
    g.mat(M.trim);
    if (g.near) {
      g.sweepV({ path: line, z: 0, profile: [[0, 0], [0.12, 0], [0.12, 0.2], [0.2, 0.24]] });
      g.mat(M.dentBig).sweepV({ path: line, z: 0, profile: [[0.2, 0.24], [0.28, 0.42]] });
      g.mat(M.band).sweepV({ path: line, z: 0, profile: [[0.32, 0.42], [0.32, 0.72]] });
      g.mat(M.trim).sweepV({ path: line, z: 0, profile: [[0.32, 0.72], [0.42, 0.76], [0.44, 0.88], [0.36, 0.96], [0, 1.0]] });
    } else g.sweepV({ path: line, z: 0, profile: [[0.14, 0], [0.42, 0.88], [0, 0.98]] });
    // the pillars: a foot, a shaft with squares, a tall stepped capital
    for (const s of [-1, 1]) {
      const x = s * 1.76, B = (bw, y, h, z) => g.box({ w: bw, h, d: z, x, y, z: z / 2, open: 'kb' });
      g.mat(M.granite); B(1.0, 0, 0.75, 0.56);
      g.mat(M.trim); B(0.78, 0.75, 2.2, 0.36);
      if (g.near) { for (const y of [1.25, 2.3]) square(g, M, { x, y, z: 0.36, s: 0.52, tile: M.tileGreen }); B(0.92, 1.65, 0.26, 0.44); B(0.86, 2.95, 0.22, 0.42); B(0.94, 3.17, 0.24, 0.47); }
      B(1.04, 3.41, 0.36, 0.54);
    }
    g.mat(M.granite).box({ w: 3.4, h: 0.15, d: 1.1, y: 0, z: 0.55, open: 'kb' });
    g.box({ w: 2.8, h: 0.15, d: 0.6, y: 0.15, z: 0.3, open: 'kb' });
    toothed(g, M, { path: [[-hw, -1.4], [-hw, 0], [hw, 0], [hw, -1.4]], y: top - 0.1, h: 0.36, p: 0.2, caps: false });
    // three lunettes on squat piers: Christ in the middle, a saint on either side
    const face = (cx, cy, rx, ry, z, n = 12) => g.face([...Array(n)].map((_, i) => [cx + rx * Math.cos((i * 2 * Math.PI) / n), cy + ry * Math.sin((i * 2 * Math.PI) / n), z]));
    for (const [x, r, y] of [[-1.45, 0.72, 7.3], [1.45, 0.72, 7.3], [0, 0.98, 7.45]]) {
      const z = x ? -0.1 : 0.05;
      g.mat(M.trim).box({ w: 2 * r, h: y - 6.2, d: 0.9, x, y: 6.2, z: z - 0.45, open: 'kbt' });
      stepArch(g, k, M, { x, y, z, r, d: 0.24, back: 0.9, keel: 58, tile: M.scroll });
      if (!g.near) continue;
      if (x) {
        g.mat(M.scroll).quad([x - 0.26, 6.5, z + 0.03], [x + 0.26, 6.5, z + 0.03], [x + 0.26, y, z + 0.03], [x - 0.26, y, z + 0.03]);
        iconFigure(g, x, 6.52, z + 0.05, 0.95, { halo: M.gold, skin: M.trim, robe: M.plaster, mantle: M.tile });
      } else {
        const f = z + 0.25;
        g.mat(M.trim); face(0, 7.2, 0.66, 0.66, f, 18);
        g.mat(M.gold); face(0, 7.2, 0.55, 0.55, f + 0.01, 18);
        g.mat(M.tile).face([[-0.4, 6.84, f + 0.02], [0.4, 6.84, f + 0.02], [0.2, 7.12, f + 0.02], [-0.2, 7.12, f + 0.02]]);
        g.mat(M.scroll); face(0, 7.34, 0.27, 0.27, f + 0.02);
        g.mat(M.flower); face(0, 7.3, 0.17, 0.22, f + 0.03);
        g.mat(M.band); face(0, 7.32, 0.12, 0.17, f + 0.04);
      }
    }
    if (g.near) for (const x of [-2.13, -0.86, 0.86, 2.13]) { g.push().at(x, 6.25, 0.06); g.mat(M.trim); beaded(g, 1.1, 0.12, 3); g.pop(); }
  }
  // its roof and the neck, the ribbed onion
  const S = { segments: g.seg(18, 10, 5) }, zo = -1.0;
  g.mat(M.roof).loft({ rings: [at([[-hw, -0.5], [hw, -0.5], [hw, -d], [-hw, -d]], 6.3), at([[-0.75, zo + 0.7], [0.75, zo + 0.7], [0.75, zo - 0.7], [-0.75, zo - 0.7]], 8.7)], closed: true, smooth: false });
  g.push().at(0, 0, zo);
  g.mat(M.trim).lathe({ ...S, crease: 25, profile: g.near ? [[1.0, 8.2], [1.02, 9.0], [0.74, 9.35], [0.76, 9.6], [0.44, 9.95], [0.44, 10.7], [0.66, 10.95], [0.66, 11.2], [0.48, 11.25]] : [[1.0, 8.2], [0.95, 9.0], [0.44, 9.95], [0.62, 11.2]] });
  if (g.near) for (let i = 0; i < 8; i++) { g.push().rotY(i * 45); gablet(g, M, { y: 9.0, z: 0.8, w: 0.64, h: 0.6, d: 0.12 }); g.pop(); }
  const bulb = [[0.52, 11.2], [0.8, 11.45], [0.89, 11.78], [0.82, 12.1], [0.56, 12.42], [0.26, 12.7], [0.1, 12.95], [0.06, 13.1]];
  g.mat(M.copper).lathe(g.near ? { segments: 48, lobes: 12, lobeDepth: 0.1, profile: bulb } : { ...S, profile: g.mid ? bulb : [bulb[0], bulb[2], bulb[4], bulb[7]] });
  crossOn(g, M, { y: 13.15, h: 1.75, ball: 0.14 });
  g.pop();
  g.pop();
}

/** A hipped roof over a rectangle: eaves at the cornice, the ridge along the longer side. */
function hip(g, M, x0, z0, x1, z1, rise) {
  const p = 0.4, a = [x0 - p, z1 + p], b = [x1 + p, z0 - p], y = EAVE + 0.32, t = y + rise;
  const w = b[0] - a[0], d = a[1] - b[1], cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
  const A = [a[0], y, a[1]], B = [b[0], y, a[1]], C = [b[0], y, b[1]], D = [a[0], y, b[1]];
  g.mat(M.roof);
  if (w >= d) {
    const l = [a[0] + d / 2, t, cz], r = [b[0] - d / 2, t, cz];
    g.quad(A, B, r, l); g.quad(C, D, l, r); g.face([B, C, r]); g.face([D, A, l]);
  } else {
    const n = [cx, t, b[1] + w / 2], s = [cx, t, a[1] - w / 2];
    g.quad(B, C, n, s); g.quad(D, A, s, n); g.face([A, B, s]); g.face([C, D, n]);
  }
}

export function wings(g, k, M) {
  const n = PLAN.length;
  g.mat(M.granite);
  if (!g.near) skirt2(g, 0, 2.12);
  else for (const line of [PLAN.slice(0, 5), PLAN.slice(6)]) g.sweep({ path: line, y: 0, caps: false, profile: [[0.18, 0], [0.18, 1.75], [0.1, 1.85], [0.1, 2.05], [0, 2.15]] });
  for (let i = 0; i < n; i++) {
    const r = RUNS[i], a = PLAN[i], b = PLAN[(i + 1) % n];
    if (i === 5) continue; // the wall of the church
    onRun(g, a, b, (len) => {
      if (!r) return void g.mat(M.brick).quad([0, 2.1, 0], [len, 2.1, 0], [len, EAVE, 0], [0, EAVE, 0]);
      run(g, k, M, len, r);
    });
  }
  // where the wall beside the porch meets the pier of the church
  g.mat(M.brick).quad([XC, 0, ZR], [XC, 0, 11.8], [XC, EAVE + 0.6, 11.8], [XC, EAVE + 0.6, ZR]);
  const river = PLAN.slice(0, 6), yard = PLAN.slice(6);
  belt(g, M, { path: river.slice(0, 5), y: 5.75, h: 0.42, p: 0.2 });
  belt(g, M, { path: river, y: 6.35, h: 0.45, p: 0.24 });
  if (g.near) belt(g, M, { path: yard, y: 6.1, h: 0.4, p: 0.16 });
  for (const [i, len] of [[0, 20.56], [2, 10.4], [3, 7.03], [4, 4.09]]) onRun(g, PLAN[i], PLAN[i + 1], () => squareRow(g, M, { x0: 0.2, x1: len - 0.2, n: Math.round(len / 0.62), y: 11.45, z: 0, s: 0.42 }));
  toothed(g, M, { path: river, y: 11.75, h: 1.15, p: 0.45 });
  toothed(g, M, { path: yard, y: 12.0, h: 0.9, p: 0.4 });
  // the roofs, the dormers over the cornice, the chimneys
  hip(g, M, X0, 2.52, XA, ZA, 2.7);
  hip(g, M, -29.5, -5.52, XB, ZB, 2.5);
  g.mat(M.roof).quad([XB, EAVE + 0.32, ZR + 0.4], [XC, EAVE + 0.32, ZR + 0.4], [XC, EAVE + 2.2, 7], [XB, EAVE + 2.2, 7]);
  g.quad([XC, EAVE + 0.32, -5.9], [XB, EAVE + 0.32, -5.9], [XB, EAVE + 2.2, 7], [XC, EAVE + 2.2, 7]);
  hip(g, M, X0, -50.11, -36.04, 14, 2.4);
  hip(g, M, X0, -50.14, -0.36, -39.2, 2.4);
  const dormer = (x, z, ry, r, y = 12.9) => { g.push().at(x, 0, z).rotY(ry); stepArch(g, k, M, { y, r, d: 0.22, back: 2.2, keel: 56 }); g.pop(); };
  const h = XA - X0;
  for (const f of [0.02, 0.96]) dormer(X0 + h * f + 0.6, ZA - 0.05, 0, 0.72);
  dormer(X0 + 9.7, ZA - 0.05, 0, 1.0);
  dormer(XB - 0.75, ZB - 0.05, 0, 0.72);
  dormer(XB - 0.05, ZB - 0.75, 90, 0.72);
  // the great blind dormer over the porch and the smaller one beside the church
  if (!g.far) {
    g.push().at(XB, 0, 16.0).rotY(90);
    const keel = (w, y) => keelPath(0, y, w / 2, g.seg(12, 6), 54);
    const body = [[-1.1, 11.3], ...keel(2.2, 13.1), [1.1, 11.3]];
    g.mat(M.brick).extrude({ pts: body, z0: -2.5, z1: 0.3, back: false });
    g.mat(M.trim).sweepV({ path: keel(2.2, 13.1), z: 0.25, profile: g.near ? [[0, -0.3], [0.12, -0.3], [0.12, -0.05], [0.28, 0.02], [0.28, 0.22], [-0.4, 0.3]] : [[0.1, -0.25], [0.28, 0.22], [-0.4, 0.3]] });
    g.mat(M.deep).face([[-0.6, 11.6, 0.32], [0.6, 11.6, 0.32], ...keel(1.2, 13.1).reverse().map((p) => [p[0], p[1], 0.32])], { concave: true });
    g.pop();
    dormer((XB + XC) / 2 + 0.2, ZR - 0.02, 0, 0.85);
  }
  const stack = (x, z, w, d, top) => {
    g.mat(M.brick).box({ w, h: top - 12.6, d, x, y: 12.6, z, open: 'b' });
    if (!g.far) g.mat(M.trim).box({ w: w + 0.24, h: 0.3, d: d + 0.24, x, y: top - 0.45, z });
  };
  for (const [x, z, w, d, t] of [[-44, 14, 1.6, 0.8, 16.8], [-39, 11, 0.9, 0.8, 16.6], [-34.5, 14, 1.8, 0.8, 17.0], [-30, 11, 0.8, 0.8, 16.4], [-24.5, 9, 0.8, 0.8, 16.5], [-22.2, 11, 0.8, 0.8, 16.8], [-18.5, 8, 1.0, 0.8, 17.0], [-41.5, -12, 1.4, 0.8, 16.4], [-41.5, -28, 1.4, 0.8, 16.4], [-28, -44.7, 1.4, 0.8, 16.4], [-12, -44.7, 1.4, 0.8, 16.4]]) if (!g.far || w > 1.2) stack(x, z, w, d, t);
  if (g.near) for (const [x, z] of [[XA + 0.25, ZB + 0.2], [XB + 0.22, ZR + 0.35], [XC - 0.25, ZR + 0.25]]) g.mat(M.iron).tube({ path: [[x, 11.9, z], [x, 0.4, z], [x + 0.05, 0.2, z + 0.12]], r: 0.075, segments: 6 });
  porch(g, k, M);

  function skirt2(q, y0, y1) {
    for (let i = 0; i < n; i++) { if (i === 5) continue; const a = PLAN[i], b = PLAN[(i + 1) % n]; q.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); }
  }
}

export function wingCollision(c) {
  c.ring(PLAN, 0, 13);
  c.ring([[XB, 14.2], [XC, 14.2], [XC, ZR - 1], [XB, ZR - 1]], 0, 6.2);
  const q = Math.SQRT1_2, at2 = (x, z) => [PORCH.x + (x + z) * q, PORCH.z + (z - x) * q];
  c.ring([at2(-PORCH.hw, 0), at2(PORCH.hw, 0), at2(PORCH.hw, -PORCH.d), at2(-PORCH.hw, -PORCH.d)], 0, 7.5);
}
