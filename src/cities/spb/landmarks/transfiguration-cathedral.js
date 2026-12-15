/**
 * Спасо-Преображенский собор: the Cathedral of the Transfiguration of the Preobrazhensky Guards, V. Stasov,
 * 1825–1829, Empire. Dossier: docs/style/landmarks.md §4.6 (P2).
 *
 * Facts [S:W]: 41.5 m high; a four-column Ionic portico 12 m high; the main dome and four bell cupolas at the
 * corners. The fence (1832–1833): 102 captured Turkish bronze cannon barrels set muzzle down in threes on 34
 * granite bases, the middle barrel of each three taller and topped by a gilt crowned double-headed eagle, heavy
 * chains swinging between the groups. Wall `#ECD98A`, columns white, domes dark grey with gilt crosses [E].
 *
 * Built on the OSM outline `-5802451` (46 × 36 m, a cross: the central block 33 × 32.5 m with a 9 m arm to the
 * west, 4.7 m to the east and 1.9 m to the north and south). The fence follows the outer ring of OSM fences
 * round the square (≈ 40 m out, its gates west, east, north-west, south-west and a gap to the south); the generic
 * fence the barriers layer would draw on that ring is cleared.
 *
 * Estimated [E]: wall heights (cornice 13.2 m in line with the portico), the drum and dome (r 8 m, 15.5–25 m, dome
 * to 32.5 m, lantern, cross to 41.5 m), the four cupolas over the corners of the central block, the portico on the
 * west arm (the main entrance from Liteyny side), the size of the cannon groups (barrels ≈ 2.2 m, the middle one
 * 0.6 m higher) and how the three stand (in a row along the fence).
 *
 * Local frame: facing 272 (the west front), +z = west, +x = south; origin = the OSM anchor of the dossier.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';
import { column } from '../../../world/landmark/ext/palace-square/classic.js';
import { chain } from '../../../world/landmark/ext/south-west/chain-bridge.js';
import { farCross } from '../../../world/landmark/ext/south-west/common.js';
import { toLocal } from '../../../world/landmark/frame.js';

const ID = -5802451;
const E0 = 2047.03, N0 = 445.28;

/**
 * The outer ring of OSM fences round the square (planar metres from (E0, N0): east, north), closed, and the
 * gates in it (no cannon group within `GATE_R` of them).
 */
const FENCE = [
  [-54.14, 4.36], [-54.18, 2.31], [-54.27, -2.5], [-53.8, -8.83], [-50.96, -17.68], [-47.03, -23.67], [-45.7, -25.7],
  [-38.55, -31.96], [-35.82, -33.33], [-33.01, -34.73], [-27.44, -36.75], [-23.58, -37.95], [-13.57, -39.26],
  [-3.02, -39.63], [-1.31, -39.69], [3.39, -39.78], [5.43, -39.79], [14.0, -39.87], [22.49, -38.01], [30.73, -34.53],
  [36.94, -29.18], [41.23, -21.8], [43.44, -13.09], [44.02, -4.2], [42.49, 4.25], [39.41, 12.07], [37.73, 15.13],
  [36.61, 17.14], [35.36, 19.42], [29.9, 26.52], [23.06, 32.34], [15.79, 36.42], [7.54, 38.25], [-1.52, 38.69],
  [-10.11, 38.15], [-18.39, 37.27], [-26.66, 34.56], [-34.08, 31.19], [-36.73, 29.16], [-39.09, 27.34],
  [-46.72, 20.62], [-47.03, 20.12], [-51.81, 12.4],
];
const GATES = [[-54.18, 2.31], [-54.27, -2.5], [-35.82, -33.33], [1.04, -39.74], [36.61, 17.14], [-36.73, 29.16]];
const GATE_R = 2.6;
const GROUPS = 34;

/** Model-frame (x, z) of planar offsets (e, n) from the origin, for facing 272. */
function local(e, n) {
  const F = (272 * Math.PI) / 180;
  // +x looks to azimuth F − 90°, +z to F
  return { x: e * Math.sin(F - Math.PI / 2) + n * Math.cos(F - Math.PI / 2), z: e * Math.sin(F) + n * Math.cos(F) };
}

export const meta = {
  id: 'transfiguration-cathedral',
  name: 'Спасо-Преображенский собор',
  replaces: [ID],
  at: { lat: 59.94303, lon: 30.35248 },
  facing: 272,
  ground: 'curb',
  radius: 58,
  height: 41.5,
  // the generic fence of the barriers layer on the ring of the cannon fence
  clear: FENCE.map(([e, n]) => ({ ...local(e, n), r: 3.4, barriers: true })),
  flood: { color: '#FFF0D8', strength: 1.1 },
  studio: { detail: [0, 10, 30, 26, 0, 10] },
};

const LV = { plinth: 1.2, base: 0, cornice: 13.2, entH: 1.6, top: 15.5 };
const COLORS = { wall: '#ECD98A', trim: '#F4F1E8', plinth: '#8D918C', roof: '#5E6468' };
const DOME = { z: -2.2, r: 8.0, y0: 15.5, y1: 25.0, h: 7.5 };
const CUPOLAS = [[12.4, 9.8], [-12.4, 9.8], [12.4, -14.4], [-12.4, -14.4]];
/** The west arm: its front plane, half width, centre x; the portico. */
const WEST = { z: 22.9, half: 7.9, x: 0.4, cols: 4, step: 4.3, stand: 2.2, d: 1.15 };

const spec = () => ({
  ids: [ID],
  colors: COLORS,
  levels: LV,
  storeys: [
    { sill: 2.6, w: 1.9, h: 4.8, head: 'round', sw: 0.2 },
    { sill: 9.2, w: 1.6, h: 2.4, head: 'flat', sw: 0.16 },
  ],
  bay: 4.6,
  courtMin: 10,
});

function mats(k) {
  return {
    wall: k.M.plaster(COLORS.wall),
    trim: k.mat(k.KIND.plaster, COLORS.trim),
    dome: k.mat(k.KIND.roof, '#4A5156', { pattern: k.PATTERN.seams, param: 70 }),
    gold: k.M.gold,
    glass: k.M.glass,
    granite: k.mat(k.KIND.stone, '#8E8A86', { pattern: k.PATTERN.ashlar, param: 35 }),
    barrel: k.mat(k.KIND.bronze, '#4A4A3A'),
    chain: k.mat(k.KIND.iron, '#2B2C29'),
  };
}

function portico(k, g, M) {
  const W = WEST;
  const w = (W.cols - 1) * W.step + W.d * 2;
  const depth = W.stand + W.d;
  g.push().at(W.x, 0, W.z - depth);
  // steps and floor
  g.mat(M.granite);
  g.box({ w: w + 1.4, h: LV.plinth, d: depth + 1.0, z: depth / 2 + 0.5 });
  const colH = 12.0;
  for (let i = 0; i < W.cols; i++) {
    g.push().at((i - (W.cols - 1) / 2) * W.step, LV.plinth, 0);
    column(k, g, { order: 'ionic', h: colH - LV.plinth, d: W.d, stand: W.stand, capMat: M.trim });
    g.pop();
  }
  // entablature and pediment over the portico
  g.mat(M.trim);
  g.box({ w: w + 0.6, h: LV.entH, d: depth + 0.3, y: colH, z: (depth + 0.3) / 2 });
  const py = colH + LV.entH;
  // the pediment: a gable whose ridge runs from the front back to the wall
  g.push().at(0, py, (depth + 0.3) / 2).rotY(90);
  g.wedge({ w: depth + 0.3, h: 3.4, d: w + 0.6, apex: 0.5 });
  g.pop();
  if (!g.far) {
    // the tympanum a shade darker than the cornice, and a gilt glory in it
    g.mat(M.wall);
    g.face([[-w / 2 + 0.6, py + 0.35, depth + 0.02], [w / 2 - 0.6, py + 0.35, depth + 0.02], [0, py + 3.0, depth + 0.02]]);
    g.mat(M.gold);
    g.cyl({ r: 0.7, h: 0.08, y: py + 1.45, z: depth + 0.05, sides: g.seg(16, 8) });
  }
  g.pop();
}

function cupola(k, g, M, x, z, o) {
  g.push().at(x, 0, z);
  g.mat(M.wall);
  g.lathe({ profile: [[o.r + 0.4, o.y0 - 0.8], [o.r, o.y0], [o.r, o.y1], [o.r + 0.3, o.y1 + 0.2], [o.r + 0.3, o.y1 + 0.6], [0, o.y1 + 0.6]], sides: o.sides || 16 });
  if (!g.far && o.windows) {
    g.mat(M.glass);
    for (let i = 0; i < o.windows; i++) {
      g.push().rotY((i * 360) / o.windows);
      g.face(k.openingOutline({ x: 0, y: o.y0 + 1.6, w: o.ww, h: o.wh, head: 'round' }, g.seg(8, 4)).map((p) => [p[0], p[1], o.r + 0.03]));
      g.pop();
    }
  }
  const y = o.y1 + 0.6;
  g.mat(M.dome);
  g.lathe({ profile: [[o.r + 0.2, y], [o.r * 0.95, y + o.h * 0.35], [o.r * 0.75, y + o.h * 0.7], [o.r * 0.35, y + o.h * 0.95], [0, y + o.h]], segments: g.seg(24, 12, 8), rings: g.seg(6, 4, 3) });
  let top = y + o.h;
  if (o.lantern) {
    g.mat(M.wall);
    g.lathe({ profile: [[o.lantern, top - 0.2], [o.lantern, top + 2.2], [o.lantern + 0.2, top + 2.4], [0, top + 2.4]], sides: 8 });
    g.mat(M.dome);
    g.lathe({ profile: [[o.lantern + 0.15, top + 2.4], [o.lantern * 0.6, top + 3.2], [0, top + 3.6]], segments: g.seg(12, 8, 6) });
    top += 3.6;
  }
  g.mat(M.gold);
  g.ball({ r: o.cross * 0.07, y: top + 0.1, segments: 8, rings: 5 });
  g.push().at(0, top + 0.15, 0);
  if (g.far) farCross(g, o.cross);
  else g.cross({ h: o.cross, w: o.cross * 0.5 });
  g.pop();
  g.pop();
}

/** The cannon fence: 34 groups of three barrels on granite bases, chains between them. */
function cannonFence(k, g, env, M) {
  const pts = FENCE.map(([e, n]) => toLocal(env.frame, E0 + e, N0 + n));
  const gates = GATES.map(([e, n]) => toLocal(env.frame, E0 + e, N0 + n));
  // walk the closed ring, put a group every `step` metres away from the gates
  let L = 0;
  const segs = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({ a, b, len, s0: L });
    L += len;
  }
  const at = (s) => {
    const q = segs.find((q) => s >= q.s0 && s < q.s0 + q.len) || segs[segs.length - 1];
    const t = (s - q.s0) / q.len;
    return { x: q.a[0] + (q.b[0] - q.a[0]) * t, z: q.a[1] + (q.b[1] - q.a[1]) * t, deg: (Math.atan2(-(q.b[1] - q.a[1]), q.b[0] - q.a[0]) * 180) / Math.PI };
  };
  const nearGate = (p) => gates.some((q) => Math.hypot(p.x - q[0], p.z - q[1]) < GATE_R);
  const spots = [];
  const step = L / (GROUPS + GATES.length);
  for (let s = step / 2; s < L && spots.length < GROUPS; s += step) {
    const p = at(s);
    if (!nearGate(p)) spots.push({ ...p, s });
  }
  const group = g.far
    ? null
    : g.part((p) => {
        p.mat(M.granite);
        p.box({ w: 1.5, h: 0.75, d: 0.95 });
        p.box({ w: 1.6, h: 0.12, d: 1.05, y: 0.75 });
        p.mat(M.barrel);
        for (const i of [-1, 0, 1]) {
          const lift = i === 0 ? 0.6 : 0;
          // muzzle down: the barrel tapers to the muzzle in the base, the breech and its knob on top
          p.lathe({ profile: [[0.12, 0.87], [0.15, 1.0], [0.17, 2.3 + lift], [0.21, 2.36 + lift], [0.2, 2.5 + lift], [0.12, 2.62 + lift], [0.07, 2.66 + lift], [0.07, 2.76 + lift], [0, 2.8 + lift]], x: i * 0.42, segments: p.seg(9, 6), crease: 60 });
          if (p.near) p.torus({ R: 0.175, r: 0.03, x: i * 0.42, y: 1.6, tube: 3, segments: 8 });
        }
        p.mat(M.gold);
        p.push().at(0, 3.45, 0);
        if (p.near) p.eagle({ h: 0.55, heads: 2, crown: true });
        else p.box({ w: 0.5, h: 0.5, d: 0.1 });
        p.pop();
      });
  for (const sp of spots) {
    if (group) g.put(group, sp.x, 0, sp.z, sp.deg);
    else {
      g.push().at(sp.x, 0, sp.z).rotY(sp.deg);
      g.mat(M.barrel);
      g.box({ w: 1.3, h: 3.0, d: 0.4 });
      g.pop();
    }
  }
  // chains from the outer barrels of one group to the next
  if (!g.far) {
    g.mat(M.chain);
    for (let i = 0; i < spots.length; i++) {
      const a = spots[i], b = spots[(i + 1) % spots.length];
      if (b.s - a.s > step * 1.5 || (i === spots.length - 1 && L - a.s + b.s > step * 1.5)) continue;
      const ra = (a.deg * Math.PI) / 180, rb = (b.deg * Math.PI) / 180;
      const pa = [a.x + Math.cos(ra) * 0.62, 1.9, a.z - Math.sin(ra) * 0.62];
      const pb = [b.x - Math.cos(rb) * 0.62, 1.9, b.z + Math.sin(rb) * 0.62];
      const path = [];
      for (let j = 0; j <= 8; j++) {
        const t = j / 8;
        path.push([pa[0] + (pb[0] - pa[0]) * t, 1.9 - 0.55 * 4 * t * (1 - t), pa[2] + (pb[2] - pa[2]) * t]);
      }
      chain(g, path, { link: 0.36, wire: 0.028 });
    }
  }
}

export function build(k, env) {
  const g = k.geo(env);
  const M = mats(k);
  buildBlock(k, g, env, spec());
  portico(k, g, M);
  cupola(k, g, M, 0, DOME.z, { r: DOME.r, y0: DOME.y0, y1: DOME.y1, h: DOME.h, windows: 8, ww: 1.8, wh: 4.6, lantern: 1.6, cross: 4.4 });
  for (const [x, z] of CUPOLAS) cupola(k, g, M, x, z, { r: 2.3, y0: LV.top, y1: LV.top + 5.6, h: 2.8, sides: 8, windows: g.near ? 4 : 0, ww: 0.9, wh: 2.4, cross: 2.2 });
  cannonFence(k, g, env, M);
  return g;
}

export function collision(c, env) {
  blockCollision(c, env, spec());
  c.cylinder({ x: 0, z: DOME.z, r: DOME.r, n: 16, y0: LV.top, y1: DOME.y1 + DOME.h });
  const W = WEST;
  c.box({ x: W.x, z: W.z - (W.stand + W.d) / 2, w: (W.cols - 1) * W.step + W.d * 2, d: W.stand + W.d + 1.0, y0: 0, y1: LV.plinth });
  // the cannon groups
  const pts = FENCE.map(([e, n]) => toLocal(env.frame, E0 + e, N0 + n));
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (GATES.some(([e, n]) => {
      const q = toLocal(env.frame, E0 + e, N0 + n);
      return Math.hypot((a[0] + b[0]) / 2 - q[0], (a[1] + b[1]) / 2 - q[1]) < GATE_R + Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 6;
    })) continue;
    c.wall(a, b, 0, 1.9);
  }
}
