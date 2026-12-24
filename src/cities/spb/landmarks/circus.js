/**
 * The Circus on the Fontanka (Ciniselli's, V. Kenel, 1876–1877; ranges behind it and the round wall refaced 1959–1962), Fontanka 3.
 * Dossier: docs/style/landmarks.md §4.3 (row `circus`). The decorated front to Belinsky Square: three big arched windows with Muses
 * before them, arms and trophies on the corner parts, an entablature on brackets, masks in the attic, curved pediments with horses'
 * heads, the lyre group; the wrought canopy; behind it the round wall under the shallow dome 49.7 m wide.
 *
 * The front is drawn as Kenel built it (and as it has been put back); the round wall and the ranges stand as they do today: three
 * even rows of windows between string courses. Plan and heights: circus/plan.js; the front: front.js; the sculpture: ornament.js.
 */
import { canopy, plinth, top, walls } from './circus/front.js';
import { ARCS, CANOPY, DOME, LINE, REAR_RING, RING, RUNS, S, Y, at, facing, onDrum } from './circus/plan.js';
import { parapetHead } from './circus/ornament.js';
import { offsetPath } from '../../../world/landmark/kit/facade.js';
import { onRun } from '../../../world/landmark/ext/south-west/common.js';

export const meta = {
  id: 'circus',
  name: 'Цирк Чинизелли',
  replaces: [28691685],
  at,
  facing,
  ground: 'curb',
  radius: 92,
  height: 27,
  midTo: 600,
  flood: { color: '#FFE4B8', strength: 0.75 },
  glass: { use: 'room', look: [40, 30, 14, 30], trade: null },
  studio: { detail: [0, 9, 0, 14, 8, 26] },
};

function materials(k) {
  const K = k.KIND, T = k.PATTERN, wall = '#EAD09A', trim = '#EFE8D8';
  return {
    wall: k.mat(K.plaster, wall),
    stone: k.mat(K.plaster, wall, { pattern: T.ashlar, param: 46 }),
    ground: k.mat(K.plaster, '#E4C992', { pattern: T.rustic, param: 52 }),
    side: k.mat(K.plaster, '#ECD4A0', { flood: 0.35 }),
    sideGround: k.mat(K.plaster, '#ECD4A0', { flood: 0.35, pattern: T.rustic, param: 52 }),
    recess: k.mat(K.plaster, '#B79D6C', { ao: 0.7 }),
    trim: k.mat(K.plaster, trim),
    sideTrim: k.mat(K.plaster, trim, { flood: 0.35 }),
    sculpture: k.mat(K.plaster, '#F3EDDF'),
    dark: k.mat(K.flat, '#6E6552'),
    dim: k.mat(K.flat, '#5A5648'),
    doorFar: k.mat(K.flat, '#4A3426'),
    farWall: k.mat(K.plaster, '#EADFC6'),
    plinth: k.mat(K.stone, '#A39C90'),
    frame: k.mat(K.wood, '#54402E'),
    door: k.mat(K.wood, '#6B432A'),
    gate: k.mat(K.wood, '#5E4C40', { pattern: T.planks, param: 16 }),
    letters: k.mat(K.flat, '#4A3B2A'),
    iron: k.mat(K.iron, '#2B302E'),
    canopyRoof: k.mat(K.roof, '#6F7D78', { pattern: T.seams, param: 60 }),
    canopyUnder: k.mat(K.roof, '#8B8F86', { ao: 0.8, pattern: T.seams, param: 60 }),
    lamp: k.mat(K.lamp, '#FFF0D0'),
    bill: k.mat(K.flat, '#E7DDC2'),
    billRed: k.mat(K.flat, '#A8322A'),
    pipe: k.mat(K.flat, '#E4CA92'),
    sheet: k.mat(K.roof, '#7E8A8C', { pattern: T.seams, param: 62 }),
    dome: k.mat(K.roof, '#7F8A90', { pattern: T.ribs, param: 160 }),
    domeSoft: k.mat(K.roof, '#7F8A90'),
    ring: k.mat(K.plaster, '#C9CBC4', { flood: 0 }),
    stack: k.mat(K.plaster, '#DEC48C', { flood: 0 }),
    slat: ['#C98A2E', '#D9D5CB', '#B14A46', '#5868A8'].map((c) => k.mat(K.flat, c)),
  };
}

const QUAY = RUNS.findIndex((r) => r.kind === 'quay');
/** What stands on the ground storey of the long side: the public entrance under its canopy, gates for the animals, a small door. */
const ON_QUAY = { 3: 'entrance', 4: 'entrance', 9: 'gate', 11: 'door', 13: 'gate' };
const WINDOWS = [{ w: 1.25, h: 2.95, sill: 2.1 }, { w: 1.25, h: 3.0, sill: 0.72 }, { w: 1.2, h: 1.95, sill: 0.5 }];

/** The round wall and the ranges behind it: three storeys, string courses, a cornice on brackets, downpipes, the parapet. */
function ranges(g, M) {
  const win = (w) => ({ ...w, bars: [2, 0.36], frameMat: M.frame, frame: 0.075, reveal: 0.24, lit: 0.35, sill: w.sill, surround: { type: 'band', w: 0.1, proj: 0.025 } });
  const W = WINDOWS.map(win);
  const segments = {};
  RUNS.forEach((r, i) => {
    if (r.kind === 'blank' || r.kind === 'P' || r.kind === 'joint') segments[i] = { blank: true };
    else if (r.kind === 'W') segments[i] = { bays: 1 };
    else if (r.bays) segments[i] = { bays: r.bays, margin: r.margin };
    else segments[i] = { bay: r.kind === 'side' ? 3.4 : 3.6, margin: 0.8 };
  });
  g.facade({
    path: LINE, y: 0, bay: 2.9, segments, trimMat: M.sideTrim,
    storeys: [
      { h: S.h[0], mat: M.sideGround, window: W[0], belt: { h: 0.32, proj: 0.16 } },
      { h: S.h[1], mat: M.side, window: W[1], belt: { h: 0.26, proj: 0.13 } },
      { h: S.h[2], mat: M.side, window: W[2] },
    ],
    cornice: { h: S.cornice, proj: 0.72, modillions: g.near },
    each: ({ seg, bay, storey }) => {
      const what = seg === QUAY && storey === 0 && ON_QUAY[bay];
      if (what === 'entrance') return { door: { w: 1.9, h: 3.7, transom: 0.9, leaves: 2, mat: M.door, reveal: 0.3 } };
      if (what === 'gate') return { door: { w: 2.0, h: 4.6, transom: 1.1, leaves: 2, mat: M.gate, reveal: 0.2 } };
      if (what === 'door') return { door: { w: 1.3, h: 3.4, transom: 0.9, mat: M.gate, reveal: 0.2 } };
      return undefined;
    },
  });
  // under the pavement line, the plinth; the band under the windows of the ground storey
  if (g.near) {
    // left out before the doors: the sides of the quay's openings and of the door between the round wall and the front
    LINE.slice(1).forEach((b, i) => onRun(g, LINE[i], b, (len) => {
      const quay = Object.entries(ON_QUAY).map(([n, what]) => [0.9 + (Number(n) + 0.5) * ((len - 1.8) / 19), { entrance: 1.9, gate: 2.0, door: 1.3 }[what]]);
      plinth(g, M, 0, len, i === QUAY ? quay : i === RUNS.length - 1 ? [[len / 2, 1.3]] : []);
    }));
  } else g.mat(M.plinth).sweep({ path: LINE, y: Y.foot, profile: [[0.06, 0], [0.06, 1.0]] });
  if (!g.far) onRun(g, LINE[QUAY], LINE[QUAY + 1], (len) => {
    const bw = (len - 1.8) / 19, cut = [2.95, 5.05, 8.95, 10.05, 11.05, 11.95, 12.95, 14.05].map((n) => 0.9 + n * bw), at = [0, ...cut, len];
    for (let i = 0; i < at.length; i += 2) g.mat(M.sideTrim).sweep({ path: [[at[i], 0], [at[i + 1], 0]], y: 1.84, profile: [[0, 0], [0.07, 0.04], [0.07, 0.2], [0, 0.24]] });
  });
  if (!g.near) return;
  onRun(g, [-16.07, -8.39], LINE[LINE.length - 1], (len) => {
    g.mat(M.side).door({ x: len / 2, y: 0.15, w: 1.3, h: 3.1, transom: 0.7, mat: M.door, reveal: -0.02, trimMat: M.sideTrim, surround: { w: 0.16 } });
  });
  // downpipes on the piers
  const pipe = g.part((p) => {
    p.mat(M.pipe).tube({ path: [[0, 16.2, 0.62], [0, 15.75, 0.5], [0, 15.2, 0.14], [0, 14.6, 0.14], [0, 0.75, 0.14], [0, 0.42, 0.32]], r: 0.08, segments: 7 });
    for (const y of [2.6, 5.4, 8.6, 11.2, 14.2]) p.cyl({ r: 0.1, h: 0.07, y, z: 0.14, segments: 7 });
  });
  RUNS.forEach((r, i) => {
    const spots = r.kind === 'P' ? [0.5] : r.kind === 'quay' ? [0.4 / 55.4, 5.29 / 19, 10.2 / 19, 15.1 / 19] : r.kind === 'side' ? [0.25, 0.5, 0.75] : [];
    onRun(g, LINE[i], LINE[i + 1], (len) => { for (const t of spots) g.put(pipe, r.kind === 'quay' && t > 0.01 ? 0.9 + (Math.round(t * 19) * (len - 1.8)) / 19 : t * len, 0, 0); });
  });
}

/** The canopy of the public entrance on the quay: a sheet on two scroll brackets with a striped board along its edge. */
function quayCanopy(g, M) {
  if (g.far) return;
  onRun(g, LINE[QUAY], LINE[QUAY + 1], (len) => {
    const bw = (len - 1.8) / 19, x = 0.9 + 4 * bw, w = 7.4, d = 2.1, y = 4.75;
    g.push().at(x, 0, 0);
    g.mat(M.iron).box({ w, h: 0.16, d, y, z: d / 2, open: 'k' });
    g.mat(M.sheet).box({ w: w + 0.1, h: 0.04, d: d + 0.05, y: y + 0.16, z: d / 2, open: 'kb' });
    const n = 7;
    for (let i = 0; i < n; i++) {
      const q = -w / 2 + ((i + 0.5) * w) / n;
      for (let j = 0; j < (g.near ? 5 : 1); j++) g.mat(M.slat[i === 0 || i === n - 1 ? 0 : 1]).box({ w: w / n - 0.3, h: g.near ? 0.12 : 0.85, d: 0.07, x: q, y: y + 0.24 + j * 0.17, z: d - 0.05 });
      if (i) g.mat(M.slat[2 + (i % 2)]).box({ w: 0.26, h: 1.25, d: 0.12, x: q - w / n / 2, y: y + 0.18, z: d - 0.02 });
    }
    if (g.near) for (const s of [-1, 1]) {
      g.mat(M.iron);
      const T = (path) => g.tube({ path: path.map(([z, yy]) => [s * (w / 2 - 0.35), yy, z]), r: 0.035, segments: 5 });
      T([[0.04, 3.1], [0.35, 3.5], [0.95, 4.1], [1.75, 4.7]]);
      T([[0.04, 4.65], [0.3, 4.45], [0.42, 4.1], [0.24, 3.85], [0.1, 4.05], [0.22, 4.22]]);
      T([[1.7, 4.55], [1.35, 4.62], [1.02, 4.48], [1.0, 4.3], [1.18, 4.32]]);
    }
    g.pop();
    // the little one over the door
    const z = 0.9 + 11.5 * bw;
    g.mat(M.iron).box({ w: 2.1, h: 0.08, d: 1.1, x: z, y: 3.75, z: 0.55 });
    if (g.near) for (const s of [-1, 1]) g.tube({ path: [[z + s * 0.9, 3.0, 0.03], [z + s * 0.9, 3.25, 0.4], [z + s * 0.9, 3.7, 0.95]], r: 0.025, segments: 4 });
  });
}

/** The roofs: the sheet over the ranges, the parapet of the round wall with its chimneys, the dome with the flat lantern. */
function roofs(g, M) {
  const ang = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => onDrum(a + ((b - a) * i) / n));
  const nBack = g.near ? 36 : g.mid ? 18 : 10;
  const right = LINE.slice(0, 2 + ARCS.right.kinds.length + 1), left = LINE.slice(LINE.length - 3 - ARCS.left.kinds.length);
  const ring = [...right, ...ang(ARCS.right.to, ARCS.left.from - 360, nBack).slice(1, -1), ...left];
  g.roof({ path: REAR_RING, y: S.eaves, h: 0.7, run: 4.5, mat: M.sheet });
  // the parapet stands a little back from the wall's face and runs round the whole circle
  const wall = offsetPath(ring, false, -0.35), h = S.top - S.eaves;
  g.mat(M.side).sweep({ path: wall, y: S.eaves - 0.05, profile: g.far ? [[0, 0], [0, h], [-0.4, h]] : [[0, 0], [0, h - 0.18], [0.07, h - 0.14], [0.07, h], [-0.36, h], [-0.36, 0]], caps: false });
  g.mat(M.sheet).face([[-12.55, -12], ...[], [-12.55, -5], [10.42, -5], ...ring.slice(1), [-12.55, -8.4]].slice(2).map(([x, z]) => [x, S.eaves + 0.1, z]), { concave: true });
  // the dome: a shallow cap of sheet metal on its ring
  const { r, y, rise, eye } = DOME, R = (r * r + rise * rise) / (2 * rise), hAt = (q) => y + Math.sqrt(R * R - q * q) - (R - rise);
  const prof = [[r + 0.25, S.eaves], [r + 0.25, y - 0.05], [r, y]];
  const n = g.near ? 10 : g.mid ? 6 : 3;
  for (let i = 1; i <= n; i++) { const q = r + ((eye - r) * i) / n; prof.push([q, hAt(q)]); }
  g.push().at(DOME.x, 0, DOME.z);
  g.mat(g.far ? M.domeSoft : M.dome).lathe({ profile: prof, segments: g.near ? 80 : g.mid ? 40 : 24, crease: 50 });
  // the lantern: a low ring of small lights under a flat cone, a spike
  const y0 = hAt(eye) - 0.1;
  g.mat(M.ring).lathe({ profile: [[eye, y0], [eye, y0 + 1.5], [eye + 0.4, y0 + 1.56], [eye + 0.4, y0 + 1.72]], segments: g.near ? 40 : g.mid ? 20 : 12 });
  g.mat(M.domeSoft).lathe({ profile: [[eye + 0.45, y0 + 1.7], [eye * 0.5, y0 + 2.15], [0.3, y0 + 2.45], [0, y0 + 2.5]], segments: g.near ? 40 : g.mid ? 20 : 12 });
  if (!g.far) {
    const light = g.part((p) => { if (p.near) p.mat(M.ring).box({ w: 0.2, h: 1.4, d: 0.16, x: -0.55, z: 0.08, open: 'kbt' }); p.mat(M.dim).quad([-0.32, 0.4, 0.03], [0.32, 0.4, 0.03], [0.32, 1.1, 0.03], [-0.32, 1.1, 0.03]); });
    for (let i = 0; i < 32; i++) { const a = (i * 11.25 * Math.PI) / 180; g.put(light, Math.sin(a) * eye, y0, Math.cos(a) * eye, i * 11.25); }
    g.mat(M.iron).lathe({ profile: [[0.22, y0 + 2.4], [0.1, y0 + 2.8], [0.05, y0 + 4.2], [0, y0 + 4.3]], segments: 6 });
  }
  g.pop();
  // chimneys on the piers with the heads before them
  const stack = g.part((p) => {
    p.mat(M.stack).box({ w: 0.95, h: 2.0, d: 0.95, y: S.eaves + 0.05, z: -0.95, open: 'b' });
    p.mat(M.trim).box({ w: 1.15, h: 0.16, d: 1.15, y: S.eaves + 2.0, z: -0.95 });
    if (p.far) return;
    p.mat(M.sculpture).push().at(0, S.eaves + 0.05, -0.42);
    parapetHead(p);
    p.pop();
  });
  RUNS.forEach((run, i) => { if (run.kind === 'P') onRun(g, LINE[i], LINE[i + 1], (len) => g.put(stack, len / 2, 0, 0)); });
}

export function build(k, env) {
  const M = materials(k), g = k.geo(env);
  walls(g, M);
  top(g, M);
  canopy(g, M);
  ranges(g, M);
  quayCanopy(g, M);
  roofs(g, M);
  return g;
}

export function collision(c) {
  c.ring(RING, -1, S.eaves);
  c.floor(RING, S.eaves);
  c.cylinder({ x: DOME.x, z: DOME.z, r: 14, y0: S.eaves, y1: DOME.y + 4.4, n: 16 });
  c.box({ x: 0, z: -6.8, w: 25.2, d: 13.4, y0: S.eaves, y1: Y.block, top: true });
  for (const s of [-1, 1]) for (const x of CANOPY.posts) c.cylinder({ x: s * x, z: CANOPY.d - 0.1, r: 0.12, y0: 0, y1: CANOPY.edge, n: 6 });
}

