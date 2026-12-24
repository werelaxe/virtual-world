/**
 * The Church of the Resurrection by the Warsaw Station, on the Obvodny Canal (G. D. Grimm, G. G. von Goli, A. L. Gun, 1904–1908), built
 * for the workers' temperance society. Dossier: docs/style/landmarks.md §4.4 (row `resurrection-varshavsky`). Yellow-brown
 * brick, almost bare walls with crosses laid in them, three-light windows in a rope of bosses, a broad drum with an arcade under a
 * dome with shields, four corner turrets, and a bell tower under a tent.
 *
 * Measured on PastVu 1544024, taken from over the canal with the picture plane parallel to the front (scale 13.2 pixels to the
 * metre on the front; the shift of dome, apse and tower against the plan of the map puts the camera 60 m off and 33 m to the
 * east), checked with 761258, 1616582 and 1655451. So the bell tower stands over the west arm (x = 25.4), not over the porch as
 * our building data had it, and the church is about 63 m high, not 45 m: within about 3 m [E]. Brick after the
 * pictures of 1991 (1655451) and of 2023 (KartaView). The south side repeats the north [E].
 *
 * Local frame: +z = north, onto the canal; +x = west; y = 0 the pavement.
 */
import { upTri } from '../../../world/landmark/ext/nevsky/roof.js';
import { kok, kokRing } from '../../../world/landmark/ext/nevsky/russian.js';
import { onRun } from '../../../world/landmark/ext/south-west/common.js';
import { arcadeDrum, corbel, ringOf, rope, turret, wallCross } from '../../../world/landmark/ext/brick-churches/parts.js';

export const meta = {
  id: 'resurrection-varshavsky',
  name: 'Церковь Воскресения Христова у Варшавского вокзала',
  replaces: [28893613],
  at: { e: -332.9, n: -3437.55 },
  facing: 0,
  ground: 'curb',
  radius: 46,
  height: 66,
  midTo: 800,
  flood: { color: '#FFE0B0', strength: 0.5 },
  glass: { use: 'church', look: [90, 40, 40, 40] },
  studio: { detail: [-20, 14, 48, 6, 24, 0] },
};

/** Heights over the pavement. */
export const Y = {
  plinth: 2.3, band: 3.2, sill: 11.2, head: 19.6, wall: 23.7, gable: 29.6, foot: 36.8, drum: 38.8, eave: 50.6, dome: 59.2, top: 63.3, // the church
  arm: 17.2, ridge: 22.5, apse: 16.6, cube: 24.3, arcade: 29.6, low: 36.0, bells: 43.4, crown: 47.0, neck: 57.6, cap: 60.0, cross: 65.2, // the west arm and the tower
};
const AX = [-17.2, 11.25], MID = -2.95, N = 13.9, IN = 12.5, PIER = 6.4;
/** Axis of the great dome and of the bell tower, half the width of the tower. */
export const DOME = { x: -0.9, z: 0.1, r: 8.7 }, TOWER = { x: 25.4, z: 0.6, half: 5.0 };

function materials(k) {
  const K = k.KIND, T = k.PATTERN, brick = '#A98A60';
  return {
    brick: k.mat(K.plaster, brick, { pattern: T.brick, param: 38 }),
    trim: k.mat(K.plaster, '#B99B71'),
    field: k.mat(K.plaster, '#8A6D49', { ao: 0.8 }),
    white: k.mat(K.stone, '#DDD6C6'),
    plinth: k.mat(K.stone, '#8A7F79', { pattern: T.ashlar, param: 55 }),
    dark: k.mat(K.flat, '#241F1B', { flood: 0 }),
    dome: k.mat(K.roof, '#5E6B69', { pattern: T.seams, param: 60 }),
    rib: k.mat(K.roof, '#6F7D79'),
    shield: k.mat(K.roof, '#77827C'),
    tent: k.mat(K.plaster, '#A8855A', { pattern: T.scales, param: 40 }),
    roof: k.mat(K.roof, '#7E9384', { pattern: T.seams, param: 60, flood: 0 }),
    gold: k.mat(K.gold, '#D9B24C'),
    glass: k.M.glass,
    bar: k.mat(K.flat, '#4B4740'),
    door: k.mat(K.wood, '#4A3527'),
  };
}

/** A wall in its own frame: plinth, white band, brick. */
function wall(g, M, a, b, h, y = 0) {
  onRun(g, a, b, (l) => {
    if (y === 0) {
      const e = 0.12, f = 0.03;
      g.mat(M.plinth).quad([-e, 0, e], [l + e, 0, e], [l + e, Y.plinth, e], [-e, Y.plinth, e]);
      if (!g.far) g.quad([-e, Y.plinth, e], [l + e, Y.plinth, e], [l, Y.plinth, 0], [0, Y.plinth, 0]);
      g.mat(M.white).quad([-f, Y.plinth, f], [l + f, Y.plinth, f], [l + f, Y.band, f], [-f, Y.band, f]);
    }
    g.mat(M.brick).quad([0, y, 0], [l, y, 0], [l, h, 0], [0, h, 0]);
  });
}

/** A round-headed light with bars and a rope round it, on the wall plane z = 0. */
function light(g, k, M, x, y, w, h, o = {}) {
  if (g.far) { if (w > 0.9) g.mat(M.glass).quad([x - w / 2, y, 0.03], [x + w / 2, y, 0.03], [x + w / 2, y + h, 0.03], [x - w / 2, y + h, 0.03]); return; }
  const out = k.openingOutline({ x, y, w, h, head: 'round' }, g.seg(12, 7));
  g.mat({ ...M.glass, aux: g.litAux(o.lit === undefined ? 0.5 : o.lit) }).face(out.map((p) => [p[0], p[1], 0.03]));
  if (g.near) {
    g.mat(M.bar);
    const n = Math.max(1, Math.round(w / 0.6)), m = Math.round(h / 0.75), r = w / 2;
    for (let i = 1; i < n; i++) { const xx = x - r + (w * i) / n, t = y + h - r + Math.sqrt(Math.max(0, r * r - (xx - x) ** 2)); g.quad([xx - 0.03, y, 0.05], [xx + 0.03, y, 0.05], [xx + 0.03, t, 0.05], [xx - 0.03, t, 0.05]); }
    for (let j = 1; j < m; j++) { const yy = y + (h * j) / m; if (yy < y + h - r) g.quad([x - r, yy - 0.025, 0.05], [x + r, yy - 0.025, 0.05], [x + r, yy + 0.025, 0.05], [x - r, yy + 0.025, 0.05]); }
  }
  if (!g.far && o.rope !== false) rope(g, k, M, { x, y, w, h, z: 0.02, band: o.band || 0.3, step: o.step || 0 });
}

/** The front of an arm of the cross between its two piers, frame: middle x = 0, the wall at z = 0, `half` = half its width. */
function front(g, k, M, half) {
  const n = g.seg(12, 8, 4), pts = [];
  // the arched gable, a bow drawn up to a small round kokoshnik
  for (let i = 0; i <= n; i++) { const t = i / n, x = half * (1 - t); pts.push([x, Y.wall + (Y.gable - 1.7 - Y.wall) * Math.pow(Math.sin((t * Math.PI) / 2), 0.9)]); }
  const line = [...pts, ...pts.slice(0, -1).reverse().map((p) => [-p[0], p[1]])];
  g.mat(M.brick);
  for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1]; g.quad([b[0], Y.wall - 0.01, 0], [a[0], Y.wall - 0.01, 0], [a[0], a[1], 0], [b[0], b[1], 0]); }
  g.mat(M.trim).sweepV({ path: line.slice().reverse(), profile: g.far ? [[0, 0], [0.5, 0.3], [0, 0.6]] : [[0, -0.7], [0.12, -0.7], [0.12, -0.3], [0.4, 0], [0.45, 0.35], [0, 0.4]], z: 0, caps: true });
  // a vaulted roof behind it to the foot of the drum
  g.mat(M.roof);
  for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1]; g.quad([a[0], a[1] + 0.38, 0.4], [a[0] * 0.9, a[1] + 0.38, -8], [b[0] * 0.9, b[1] + 0.38, -8], [b[0], b[1] + 0.38, 0.4]); }
  g.mat(M.brick).box({ w: 5, h: 1.7, d: 1.4, y: 25.9, z: 0, open: g.near ? 'k' : '' });
  kok(g, k, { w: 5.4, h: 2.7, y: 27.6, z: 0.75, depth: 1.4, type: 'round', mat: M.trim, fieldMat: M.field, back: true });
  if (g.near) {
    const boss = g.part((p) => p.mat(M.trim).box({ w: 0.3, h: 0.42, d: 0.3, y: -0.75, z: 0.12, open: 'k' }));
    for (let i = 1; i < 26; i++) { const t = i / 26, x = half * (1 - 2 * t); const u = 1 - Math.abs(x) / half; g.put(boss, x, Y.wall + (Y.gable - 1.7 - Y.wall) * Math.pow(Math.sin((u * Math.PI) / 2), 0.9) - 0.15, 0); }
  }
  // the great three-light window
  if (g.far) { g.mat(M.glass).face(k.openingOutline({ x: 0, y: Y.sill, w: 6.4, h: Y.head - Y.sill, head: 'round' }, 4).map((p) => [p[0], p[1], 0.05])); return; }
  const wo = 7.3, ho = Y.head - Y.sill + 1.0;
  g.mat(M.field).face(k.openingOutline({ x: 0, y: Y.sill - 0.5, w: wo, h: ho, head: 'segment', rise: 2.6 }, g.seg(14, 8)).map((p) => [p[0], p[1], 0.01]));
  for (const [x, h] of [[-2.25, 6.9], [0, 8.2], [2.25, 6.9]]) light(g, k, M, x, Y.sill, 1.85, h, { band: 0.24, lit: 0.7 });
  const frame = [[-wo / 2, Y.sill - 0.5]];
  for (const p of k.archPoints(wo, 2.6, g.seg(16, 8))) frame.push([p[0], Y.sill - 0.5 + ho - 2.6 + p[1]]);
  frame.push([wo / 2, Y.sill - 0.5]);
  g.mat(M.trim).sweepV({ path: frame, profile: [[0, 0], [0.2, 0], [0.2, 0.2], [0.06, 0.25], [0.06, 0.62], [0.16, 0.66], [0.16, 0.78], [0, 0.8]], z: 0, caps: true });
  if (g.near) {
    const boss = g.part((p) => p.mat(M.trim).box({ w: 0.3, h: 0.3, d: 0.2, y: -0.15, z: 0.1, open: 'k' }));
    let left = 0.25;
    for (let i = 0; i < frame.length - 1; i++) {
      const a = frame[i], b = frame[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      for (; left < l; left += 0.52) g.put(boss, a[0] + ux * left - uy * 0.44, a[1] + uy * left + ux * 0.44, 0);
      left -= l;
    }
  }
  g.mat(M.trim).box({ w: wo + 1.8, h: 0.5, d: 0.42, y: Y.sill - 1.05, z: 0.21, open: 'k' });
  g.mat(M.dark); for (const x of [-4.4, -1.5, 1.5, 4.4]) g.quad([x - 0.55, 0.8, 0.14], [x + 0.55, 0.8, 0.14], [x + 0.55, 1.6, 0.14], [x - 0.55, 1.6, 0.14]);
}

/** The square body with its four piers, their turrets, the roof and the great drum with the dome. */
function body(g, k, M) {
  const [xa, xb] = AX, half = (xb - xa) / 2 - PIER;
  for (const s of [1, -1]) {
    g.push().at(MID, 0, s * IN).rotY(s > 0 ? 0 : 180);
    onRun(g, [-half, 0], [half, 0], () => {});
    wall(g, M, [-half, 0], [half, 0], Y.wall);
    front(g, k, M, half);
    g.pop();
  }
  // east and west above the lower parts
  wall(g, M, [xa, -IN], [xa, IN], Y.wall);
  wall(g, M, [xb, IN], [xb, -IN], Y.wall);
  for (const sx of [-1, 1]) {
    g.push().at(sx < 0 ? xa : xb, 0, 0).rotY(sx * 90).at(0, 0, 0.02);
    const w = 7.6, m = g.seg(12, 8, 5), pts = []; for (let i = 0; i <= m; i++) { const t = (i / m) * Math.PI; pts.push([w * Math.cos(t), Y.wall - 0.1 + 4.6 * Math.sin(t)]); }
    g.mat(M.brick).extrude({ pts, z0: -4, z1: 0 });
    g.mat(M.trim).sweepV({ path: pts.slice().reverse(), profile: [[0, 0], [0.4, 0.05], [0.45, 0.4], [0, 0.45]], z: 0, caps: true });
    g.pop();
  }
  const T = [];
  for (const s of [1, -1]) for (const q of [-1, 1]) {
    const x0 = q < 0 ? xa : xb - PIER, x1 = x0 + PIER, z0 = s > 0 ? N - PIER : -N, z1 = z0 + PIER, ring = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
    for (let i = 0; i < 4; i++) if (!g.far || i !== (s > 0 ? 3 : 1)) wall(g, M, ring[i], ring[(i + 1) % 4], Y.wall);
    corbel(g, M, { path: ring, closed: true, y: Y.wall - 1.1, h: 1.1, proj: 0.5, step: 0.7 });
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    T.push([cx, cz]);
    g.mat(M.roof); ring.forEach((a, i) => { const b = ring[(i + 1) % 4], m = (p) => [cx + (p[0] - cx) * 1.12, Y.wall, cz + (p[1] - cz) * 1.12]; upTri(g, m(a), m(b), [cx, Y.wall + 2.2, cz]); });
    g.push().at(cx, 0, s > 0 ? z1 : z0).rotY(s > 0 ? 0 : 180);
    for (const x of [-0.35]) wallCross(g, M, x, 10.0, 0, 3.6);
    if (!g.far) { g.mat(M.trim).box({ w: 2.4, h: 0.5, d: 0.5, y: 18.4, z: 0.25, open: 'k' }); g.box({ w: 1.7, h: 0.4, d: 0.34, y: 18.0, z: 0.17, open: 'k' }); }
    g.pop();
    g.push().at(q < 0 ? x0 : x1, 0, cz).rotY(q * 90);
    wallCross(g, M, 0, 10.0, 0, 3.6);
    g.pop();
    if (!g.far) for (const deg of [0, 90, 180, 270]) for (const t of [-1, 0, 1]) { g.push().at(cx, Y.wall, cz).rotY(deg).at(t * 2.05, 0, PIER / 2 + 0.1); kok(g, k, { w: 1.95, h: 1.5, depth: 0.5, type: 'round', mat: M.trim, fieldMat: M.field, back: true }); g.pop(); }
  }
  if (!g.far) { g.mat(M.dome); for (const x of [xa + PIER + 0.2, xb - PIER - 0.2]) for (const s of [1, -1]) g.cyl({ r: 0.1, h: Y.wall - 1.4, x, y: 0.3, z: s * (IN + 0.16), segments: g.seg(8, 5) }); }
  for (const [x, z] of T) turret(g, k, M, { x, z, y: Y.wall + 1.2, r: 1.5, base: 2.2, foot: 2.4, h: 4.0, onionR: 1.65, onionH: 5.0, bulge: 1.42, crossH: 1.5 });
  // the roof rising to the drum
  const eave = [[xa + 0.6, -IN + 0.6], [xa + 0.6, IN - 0.6], [xb - 0.6, IN - 0.6], [xb - 0.6, -IN + 0.6]];
  g.mat(M.roof);
  const foot = ringOf(DOME.r + 0.8, g.seg(32, 24, 8)).map((p) => [p[0] + DOME.x, p[1] + DOME.z]);
  const edge = (p) => { const dx = p[0] - DOME.x, dz = p[1] - DOME.z, t = Math.min(Math.abs(dx) < 1e-6 ? 1e9 : ((dx > 0 ? eave[2][0] : eave[0][0]) - DOME.x) / dx, Math.abs(dz) < 1e-6 ? 1e9 : ((dz > 0 ? eave[1][1] : eave[0][1]) - DOME.z) / dz); return [DOME.x + dx * t, DOME.z + dz * t]; };
  foot.forEach((a, i) => {
    const b = foot[(i + 1) % foot.length], A = edge(a), B = edge(b), lo = (q) => [q[0], Y.wall + 0.3, q[1]], hi = (q) => [q[0], Y.foot, q[1]];
    // a corner of the square between the two feet
    if (Math.abs(A[0] - B[0]) > 1e-3 && Math.abs(A[1] - B[1]) > 1e-3) upTri(g, lo(A), lo([Math.abs(A[0] - DOME.x) > Math.abs(B[0] - DOME.x) ? A[0] : B[0], Math.abs(A[1] - DOME.z) > Math.abs(B[1] - DOME.z) ? A[1] : B[1]]), lo(B));
    upTri(g, lo(A), lo(B), hi(b));
    upTri(g, lo(A), hi(b), hi(a));
  });
  g.push().at(DOME.x, 0, DOME.z);
  g.mat(M.brick).lathe({ profile: [[DOME.r + 0.9, Y.foot - 0.6], [DOME.r + 0.9, Y.foot + 0.8], [DOME.r + 0.2, Y.drum + 0.2]], segments: g.seg(36, 20, 9) });
  if (!g.far) kokRing(g, k, { r: DOME.r + 1.05, n: 20, h: 2.2, y: Y.foot - 0.2, mat: M.trim, fieldMat: M.field, type: 'round' });
  g.pop();
  const top = arcadeDrum(g, k, M, { x: DOME.x, z: DOME.z, r: DOME.r, y: Y.drum, h: Y.eave - Y.drum, n: 16, w: 1.45, wh: 6.0, sill: 1.0, rows: 2, kh: 1.7 });
  g.push().at(DOME.x, 0, DOME.z);
  g.mat(M.dome).lathe({ profile: [[DOME.r - 0.2, top - 0.03], [DOME.r + 0.5, top - 0.02], [DOME.r + 0.55, top + 0.25], [DOME.r - 0.7, top + 0.9]], segments: g.seg(40, 24, 9) });
  const d = g.dome({ type: 'hemisphere', r: DOME.r - 0.65, h: Y.dome - top - 0.8, y: top + 0.8, segments: g.seg(44, 24, 9), rings: g.seg(12, 8, 3), ribs: g.near ? 16 : 0, ribW: 0.06, ribMat: M.rib });
  if (!g.far) { // the shields round the foot of the dome
    const shield = g.part((p) => { kok(p, k, { w: 3.5, h: 3.6, depth: 0.5, mat: M.shield, fieldMat: M.dome, back: true }); if (p.near) { p.mat(M.shield).torus({ R: 0.6, r: 0.14, y: 0, segments: 16, tube: 5 }); } });
    for (let i = 0; i < 8; i++) g.push().rotY(i * 45 + 22.5).at(0, top + 0.45, DOME.r + 0.05).put(shield).pop();
  }
  g.mat(M.dome).lathe({ profile: g.far ? [[0.8, d.top - 0.3], [0.12, d.top + 1.6]] : [[0.8, d.top - 0.3], [0.45, d.top + 0.3], [0.32, d.top + 0.7], [0.42, d.top + 1.0], [0.12, d.top + 1.6]], segments: g.seg(14, 8, 6) });
  g.mat(M.gold).cross({ type: 'orthodox', h: Y.top - d.top - 1.2, y: d.top + 1.2, thick: 0.1, ball: 0.3 });
  g.pop();
}

/** The west arm, the side porches, the bell tower and the west porch. */
function tower(g, k, M) {
  const { x, z, half: h } = TOWER, x0 = AX[1], x1 = x - h + 1.25, zn = 8.8, zs = -8.0;
  // the arm between the body and the tower
  for (const s of [1, -1]) {
    const zz = s > 0 ? zn : zs, a = s > 0 ? [x0, zz] : [x1, zz], b = s > 0 ? [x1, zz] : [x0, zz];
    wall(g, M, a, b, Y.arm);
    corbel(g, M, { path: [a, b], y: Y.arm - 0.9, h: 0.9, proj: 0.4 });
    onRun(g, a, b, (l) => { for (let i = 0; i < 4; i++) { light(g, k, M, (l * (i + 0.5)) / 4, 11.2, 0.85, 2.3, { band: 0.2 }); if (i % 2) light(g, k, M, (l * (i + 0.5)) / 4, 5.8, 0.95, 2.6, { band: 0.2 }); } });
  }
  g.mat(M.roof);
  g.quad([x0, Y.arm, zn + 0.4], [x1, Y.arm, zn + 0.4], [x1, Y.ridge, z], [x0, Y.ridge, z]);
  g.quad([x1, Y.arm, zs - 0.4], [x0, Y.arm, zs - 0.4], [x0, Y.ridge, z], [x1, Y.ridge, z]);
  // the round side porches with their half domes and a gabled door
  for (const s of [1, -1]) {
    const cz = s > 0 ? 6.2 : -5.4, r = 4.3;
    g.push().at(25.1, 0, cz).rotY(s > 0 ? 0 : 180);
    const S = { start: -90, sweep: 180, segments: g.seg(20, 12, 5) };
    g.mat(M.plinth).lathe({ profile: g.far ? [[r + 0.12, 0], [r + 0.12, Y.plinth]] : [[r + 0.12, 0], [r + 0.12, Y.plinth], [r, Y.plinth]], ...S });
    g.mat(M.white).lathe({ profile: [[r + 0.02, Y.plinth], [r + 0.02, Y.band]], ...S });
    g.mat(M.brick).lathe({ profile: g.far ? [[r, Y.plinth], [r, Y.apse]] : [[r, Y.plinth], [r, Y.apse - 0.7], [r + 0.4, Y.apse - 0.2], [r + 0.4, Y.apse]], ...S });
    g.mat(M.roof).lathe({ profile: [[r + (g.far ? 0.1 : 0.4), Y.apse], ...(g.far ? [] : [[r - 0.1, Y.apse + 0.7]]), [r * 0.82, Y.apse + 1.9], [r * 0.45, Y.apse + 3.0], [0.01, Y.apse + 3.4]], ...S });
    if (!g.far) for (const a of [-56, -28, 0, 28, 56]) { g.push().rotY(a).at(0, Y.apse - 0.1, r + 0.42); kok(g, k, { w: 2.0, h: 1.4, depth: 0.4, type: 'round', mat: M.trim, fieldMat: M.field, back: true }); g.pop(); }
    if (!g.far) for (const a of [-50, 50]) { g.push().rotY(a).at(0, 0, r); light(g, k, M, 0, 8.6, 0.9, 2.6, { band: 0.2 }); g.pop(); }
    g.push().rotY(0).at(0, 0, r); wallCross(g, M, 0, 11.4, 0.01, 2.2); g.pop();
    // the door: a small gabled porch
    g.push().at(0, 0, r - 0.4);
    const p = [[-1.9, 0], [1.9, 0], [1.9, 6.4], [0, 9.6], [-1.9, 6.4]];
    if (g.far) g.mat(M.trim).extrude({ pts: p, z0: 0, z1: 0.9 });
    else {
      g.mat(M.white).extrude({ pts: p, holes: [k.openingOutline({ x: 0, y: 0.01, w: 2.1, h: 5.6, head: 'round' }, g.seg(10, 6))], z0: 0, z1: 0.9 });
      g.mat(M.dark).quad([-1.05, 0, 0.35], [1.05, 0, 0.35], [1.05, 5.6, 0.35], [-1.05, 5.6, 0.35]);
      g.mat(M.door).box({ w: 1.7, h: 3.4, d: 0.1, y: 0.4, z: 0.4, open: 'k' });
      for (const q of [-1, 1]) g.mat(M.white).cyl({ r: 0.2, h: 4.2, x: q * 1.5, y: 0.5, z: 1.1, segments: g.seg(10, 6) });
      g.mat(M.white).box({ w: 4.2, h: 0.4, d: 0.6, y: 4.7, z: 1.0, open: 'k' });
      g.mat(M.plinth).box({ w: 4.4, h: 0.4, d: 1.6, z: 1.5, open: 'b' });
    }
    g.pop();
    g.pop();
  }
  // the square stage with the white tablets
  const ring = [[x - h, z - h], [x - h, z + h], [x + h, z + h], [x + h, z - h]];
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4];
    wall(g, M, a, b, Y.cube);
    if (!g.far) onRun(g, a, b, (l) => {
      g.push().at(l / 2, 0, 0);
      g.mat(M.white).box({ w: 6.2, h: 2.1, d: 0.12, y: 20.6, z: 0.06, open: 'k' });
      for (const s of [-1, 1]) { g.mat(M.trim).box({ w: 1.2, h: 2.1, d: 0.16, x: s * 4.0, y: 20.6, z: 0.08, open: 'k' }); g.mat(M.dark).quad([s * 4.0 - 0.35, 21.1, 0.18], [s * 4.0 + 0.35, 21.1, 0.18], [s * 4.0 + 0.35, 22.2, 0.18], [s * 4.0 - 0.35, 22.2, 0.18]); }
      if (i === 2) { // the blind arch of the west front over the porch
        const o = { x: 0, y: 9.6, w: 4.6, h: 9.6 };
        g.mat(M.field).face(k.openingOutline({ ...o, head: 'round' }, g.seg(14, 8)).map((q) => [q[0], q[1], 0.02]));
        rope(g, k, M, { ...o, z: 0.02, band: 0.5, step: 0 });
      }
      g.pop();
    });
  }
  corbel(g, M, { path: ring, closed: true, y: Y.cube - 1.1, h: 1.1, proj: 0.6, step: 0.6 });
  g.push().at(x, 0, z);
  // the square arcade, a little smaller
  const a = h - 0.55, sq = [[-a, -a], [-a, a], [a, a], [a, -a]];
  g.mat(M.brick).wall({ path: sq, closed: true, y: Y.cube, h: Y.arcade - Y.cube });
  if (!g.far) for (const deg of [0, 90, 180, 270]) { g.push().rotY(deg).at(0, 0, a); for (let i = -3; i <= 3; i++) { g.mat(M.dark).face(k.openingOutline({ x: i * 1.18, y: Y.cube + 1.7, w: 0.62, h: 2.3, head: 'round' }, g.seg(8, 4)).map((q) => [q[0], q[1], 0.02])); if (g.near) rope(g, k, M, { x: i * 1.18, y: Y.cube + 1.7, w: 0.62, h: 2.3, band: 0.16, step: 0 }); } g.pop(); }
  if (!g.far) corbel(g, M, { path: sq, closed: true, y: Y.arcade - 0.9, h: 0.9, proj: 0.5, step: 0.55 });
  // two octagons for the bells
  arcadeDrum(g, k, M, { r: 5.0, y: Y.arcade, h: Y.low - Y.arcade, n: 8, sides: 8, w: 1.4, wh: 2.9, sill: 1.9, rows: 0, open: true });
  arcadeDrum(g, k, M, { r: 4.85, y: Y.low, h: Y.bells - Y.low, n: 8, sides: 8, w: 1.95, wh: 5.1, sill: 0.9, rows: 0, open: true });
  if (!g.far) { kokRing(g, k, { r: 4.75, n: 8, h: 2.7, y: Y.bells - 0.1, mat: M.trim, fieldMat: M.field, rows: 1 }); kokRing(g, k, { r: 4.0, n: 16, h: 1.9, y: Y.bells + 1.8, mat: M.trim, fieldMat: M.field, rows: 1 }); }
  // the tent, its lucarnes, the neck and the little gilt onion
  const y0 = Y.bells + 0.05;
  g.mat(M.tent).lathe({ profile: [[4.6, y0], [3.75, Y.crown], [2.1, 52.6], [2.25, 52.8], [2.25, 53.2], [1.15, Y.neck]], sides: 8 });
  if (!g.far) for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90).at(0, 48.2, 3.0);
    g.mat(M.trim).box({ w: 1.3, h: 1.9, d: 0.9, open: 'b' });
    kok(g, k, { w: 1.6, h: 1.1, y: 1.8, z: 0.5, depth: 0.9, mat: M.trim, fieldMat: M.field, back: true });
    g.mat(M.dark).quad([-0.4, 0.3, 0.47], [0.4, 0.3, 0.47], [0.4, 1.6, 0.47], [-0.4, 1.6, 0.47]);
    g.pop();
  }
  g.mat(M.brick).lathe({ profile: [[0.9, Y.neck - 0.12], [1.35, Y.neck - 0.1], [1.35, Y.neck + 0.3], [1.0, Y.neck + 0.5], [1.0, Y.cap - 0.5], [1.3, Y.cap - 0.2], [1.3, Y.cap]], segments: g.seg(16, 10, 6) });
  const d = g.mat(M.gold).dome({ type: 'onion', r: 0.95, h: 2.9, bulge: 1.45, y: Y.cap, segments: g.seg(20, 10, 6), rings: g.seg(10, 6, 3) });
  g.cross({ type: 'orthodox', h: Y.cross - d.top, y: d.top - 0.05, thick: 0.08 });
  g.pop();
  // the west porch: a round-headed portal under a gable
  const P = [[x + h, -3.3], [x + h, 4.7], [35.3, 4.7], [35.3, -3.3]], hp = 7.6;
  for (let i = 1; i < 4; i++) wall(g, M, P[i], P[(i + 1) % 4], hp);
  g.push().at(30.4, 0, 0.7).rotY(90).mat(M.roof).extrude({ pts: [[-4.35, hp - 0.15], [4.35, hp - 0.15], [0, hp + 3.45], ], z0: 0, z1: 5.2 }).pop();
  g.push().at(35.3, 0, 0.7).rotY(90);
  g.mat(M.brick).face([[-3.95, hp - 0.02, 0.32], [3.95, hp - 0.02, 0.32], [0, hp + 3.1, 0.32]]);
  g.mat(M.trim).box({ w: 8.3, h: 0.35, d: 0.4, y: hp - 0.3, z: 0.2, open: 'k' });
  if (!g.far) {
    const o = { x: 0, y: 0.8, w: 2.8, h: 5.6 };
    g.mat(M.dark).face(k.openingOutline({ ...o, head: 'round' }, g.seg(12, 7)).map((q) => [q[0], q[1], 0.15]));
    g.mat(M.door).box({ w: 2.3, h: 3.6, d: 0.1, y: 0.8, z: 0.2, open: 'k' });
    for (const [q, m] of [[0, M.white], [0.5, M.trim], [1.0, M.white]]) rope(g, k, { ...M, trim: m }, { x: 0, y: 0.8, w: o.w + 2 * q, h: o.h + q, z: 0.12 + (q ? 0 : 0.1), band: 0.45, step: q === 0.5 ? 0.5 : 0 });
    g.mat(M.plinth).stairs({ w: 5, n: 5, rise: 0.16, run: 0.34, z: 1.8, sides: true });
  } else g.mat(M.dark).quad([-1.4, 0.8, 0.14], [1.4, 0.8, 0.14], [1.4, 6, 0.14], [-1.4, 6, 0.14]);
  g.pop();
}

/** The east end: the apse with its crown of kokoshniks, two chapels with slim turrets, the low glazed gallery round them. */
function apse(g, k, M) {
  const S = { start: 180, sweep: 180 }, cz = 0.2;
  g.push().at(-17.6, 0, cz);
  // far, every second point of a profile is enough
  const lathe = (m, prof, n = g.seg(24, 14, 6)) => g.mat(m).lathe({ profile: g.far ? prof.filter((p, i) => i === 0 || i === prof.length - 1 || (prof.length > 5 && i % 2 === 0)) : prof, segments: n, ...S });
  lathe(M.plinth, [[8.4, 0], [8.4, Y.plinth], [8.3, Y.plinth]]);
  lathe(M.white, [[8.3, Y.plinth], [8.3, Y.band]]);
  lathe(M.brick, [[8.28, Y.plinth], [8.28, 7.0], [8.6, 7.3], [8.6, 7.6]]);
  lathe(M.roof, [[8.7, 7.6], [8.6, 7.75], [6.0, 9.2]]);
  lathe(M.brick, [[6.0, 8.8], [6.0, 19.6], [6.4, 20.2], [6.4, 20.6]]);
  lathe(M.roof, [[6.4, 20.6], [5.4, 21.2], [4.6, 22.6], [2.8, 24.0], [0.01, 24.6]]);
  for (let i = -2; i <= 2; i++) {
    g.push().rotY(-90 + i * 33);
    g.push().at(0, 0, 8.3);
    if (g.far) g.mat(M.glass).quad([-1.5, 3.9, 0.03], [1.5, 3.9, 0.03], [1.5, 6.6, 0.03], [-1.5, 6.6, 0.03]);
    else for (const x of [-1.15, 0, 1.15]) light(g, k, M, x, 3.9, 0.95, 2.7, { band: 0.12, lit: 0.6 });
    g.pop();
    if (Math.abs(i) < 2) { g.push().at(0, 0, 6.0); light(g, k, M, 0, 12.2, 1.2, 4.4, { band: 0.24 }); g.pop(); }
    g.pop();
  }
  if (!g.far) for (let j = 0; j < 2; j++) for (let i = 0; i < 9 - j; i++) { g.push().rotY(-178 + (i + 0.5 + j / 2) * 19.6).at(0, 20.3 + j * 1.3, 6.35 - j * 0.6); kok(g, k, { w: 2.05, h: 1.7, depth: 0.5, type: 'round', mat: M.trim, fieldMat: M.field, back: true }); g.pop(); }
  g.pop();
  for (const s of [1, -1]) {
    const x0 = -21.4, x1 = -17.2, z0 = s > 0 ? 4.4 : -9.4, z1 = z0 + 5, r = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
    for (let i = 0; i < 4; i++) if (i !== 2) wall(g, M, r[i], r[(i + 1) % 4], 17.6);
    corbel(g, M, { path: r, closed: true, y: 16.6, h: 1, proj: 0.4 });
    const cx = (x0 + x1) / 2, c2 = (z0 + z1) / 2;
    g.mat(M.roof); r.forEach((a, i) => { const b = r[(i + 1) % 4]; upTri(g, [a[0], 17.62, a[1]], [b[0], 17.62, b[1]], [cx, 19.4, c2]); });
    if (!g.far) onRun(g, s > 0 ? r[1] : r[3], s > 0 ? r[2] : r[0], (l) => { light(g, k, M, l / 2, 10.6, 1.1, 3.6, { band: 0.2 }); });
    turret(g, k, M, { x: cx, z: c2, y: 18.0, r: 0.75, base: 1.9, foot: 2.0, h: 3.6, onionR: 0.95, onionH: 3.1, bulge: 1.5, crossH: 1.2 });
  }
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k);
  body(g, k, M);
  tower(g, k, M);
  apse(g, k, M);
  return g;
}

export function collision(c) {
  c.osm();
}
