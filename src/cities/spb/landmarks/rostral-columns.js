/**
 * Ростральные колонны (J.-F. Thomas de Thomon, 1805–1810) on the Strelka of Vasilievsky Island: the two
 * lighthouse columns in front of the Exchange. Dossier docs/style/landmarks.md §3.11; night: life.md §10.2 (3 000 K;
 * the gas torches burn only on holidays and are not drawn).
 *
 * One model for both columns. Local frame: origin half-way between them; +z = azimuth 59° (the axis of the
 * Exchange, towards the tip of the island and the river), +x = 329° (the north column, Malaya Neva side),
 * −x = the south column (Bolshaya Neva side). The Exchange stands ≈ 88 m behind the origin (−z), own model `exchange`.
 *
 * Each column (outlines: relations 19710429 and 3084697, 31.96 m; heights and shapes of the foot: photographs, dossier §3.11): a terrace with notched
 * corners 21.9 x 17.8 m with bollards and chains, a base of grey granite to 2.2 m with a ledge and a step before each river and a doorway under a heavy
 * lintel on the other two sides, a pedestal of grey granite 6.1 m square to 5.65 m, a round granite foot of two courses, and only then the red shaft.
 * Eight rostra in four tiers, each tier turned 90° to the next: the lowest pair with winged sirens comes out of the pedestal, three pairs out of the shaft.
 *
 * The rivers, the prows, the oars and the chains are models of their own: `rostral-rivers-north.js`, `rostral-rivers-south.js`.
 */
import { hashFloat as hash } from '../../../core/rng.js';
import { AT, FACING, COLS as TWO, H as Y, PED as HALF, BASE as FOOT, LEDGE, STEP, R0, R1, TER, CLAY, DROP, TIERS, GREEN, radiusAt, bollards } from './rostral-columns/plan.js';

const COLS = [TWO.north, TWO.south];

/**
 * The granite spheres at the foot of the two ramps of the quay (dossier 59.94467, 30.30666 and 59.94383, 30.30767
 * [M]), ≈ 2 m across on cubic pedestals; set 1.6 m back from the baked water edge, which runs through them.
 */
const SPHERES = [{ x: 54.6, z: 76.6 }, { x: -54.5, z: 76.7 }];

export const meta = {
  id: 'rostral-columns',
  name: 'Ростральные колонны',
  replaces: [-19710429, -3084697],
  at: AT,
  facing: FACING,
  ground: 'curb',
  radius: 115,
  height: 32,
  clear: [
    { x: 101.4, z: 0.3, r: 12, props: true },
    { x: -101.7, z: -0.2, r: 12, props: true },
  ],
  flood: { color: '#FFE2B8', strength: 1.05 },
  studio: { detail: [101.4, 16, 0.3, 26, 20, 10] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 45 }),
    granitePlain: k.mat(KIND.stone, '#A8938B'),
    // from close by the granite of the foot is laid stone by stone, its crystals to be seen (param 3); from further away the joints are a pattern
    grey: k.mat(KIND.stone, '#A7A099', { pattern: PATTERN.ashlar, param: 69 }),
    greyPlain: k.mat(KIND.stone, '#A19A93'),
    stones: ['#B0A79E', '#A79F98', '#B5A99D', '#9F9993'].map((c) => k.mat(KIND.stone, c, { param: 3 })),
    joint: k.mat(KIND.stone, '#5E5A55'),
    lead: k.mat(KIND.stone, '#6A696A'),
    drum: k.mat(KIND.stone, '#B3A496', { pattern: PATTERN.ashlar, param: 62 }),
    red: k.mat(KIND.plaster, '#B0523F'),
    green: k.mat(KIND.patina, GREEN),
    greenIron: k.mat(KIND.iron, '#2F4339'),
    door: k.M.wood('#3A2A20'),
    ball: k.mat(KIND.polished, '#9E7468'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  for (const c of COLS) {
    g.push().at(c.x, 0, c.z);
    column(g, k, Q, c);
    g.pop();
  }
  for (const sp of SPHERES) sphere(g, Q, sp);
  return g;
}

/**
 * A granite sphere of the quay on its cubic pedestal, where a ramp of the Strelka meets the water. The pedestal is
 * carried down to the water so that it never floats over the embankment edge.
 */
function sphere(g, Q, { x, z }) {
  const PW = 2.3, PH = 1.35, R = 1.0; // pedestal width and height above the quay, sphere radius [E]
  g.flood(1);
  g.mat(Q.granite);
  g.box({ w: PW + 0.5, h: 0.3, d: PW + 0.5, x, z, y: -0.15 });
  g.box({ w: PW, h: PH - 0.25 + 2.9, d: PW, x, z, y: -2.9, open: 'b' });
  g.mat(Q.granitePlain);
  g.box({ w: PW + 0.24, h: 0.25, d: PW + 0.24, x, z, y: PH - 0.25 });
  if (g.near) g.box({ w: PW - 0.3, h: 0.08, d: PW - 0.3, x, z, y: PH });
  // the polished ball on a short neck
  g.mat(Q.ball);
  g.cyl({ r: 0.32, r2: 0.45, h: 0.2, x, z, y: PH, segments: g.seg(16, 8, 6) });
  g.push().at(x, PH + 0.1 + R, z);
  g.ball({ r: R, y: 0, segments: g.seg(24, 12, 8), rings: g.seg(14, 7, 5) });
  g.pop();
}

/**
 * A wall of granite blocks round a plan outline (counter-clockwise from above), `courses` of them from `y0` up to `y1`: from close by every stone stands
 * by itself, a centimetre before the joints. `skip` leaves out the side of that number.
 */
function masonry(g, Q, pts, y0, y1, courses, { seed = 1, long = 1.5, skip = -1 } = {}) {
  if (!g.near) { g.mat(Q.grey); g.prism({ pts, y0, y1, bottom: false, top: false }); return; }
  g.mat(Q.joint);
  g.prism({ pts, y0, y1, bottom: false, top: false });
  const h = (y1 - y0) / courses, gap = 0.007, out = 0.012;
  let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
  const list = area > 0 ? pts.slice().reverse() : pts;
  list.forEach((a, e) => {
    const b = list[(e + 1) % list.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux;
    if (L < 0.12 || e === skip) return;
    for (let c = 0; c < courses; c++) {
      const n = Math.max(1, Math.round(L / long + (hash(seed, e, c) - 0.5) * 0.8)), cut = [-out];
      for (let i = 1; i < n; i++) cut.push((L * (i + (hash(seed + 7, e * 31 + i, c) - 0.5) * 0.42 + (c % 2 ? 0.16 : -0.16))) / n);
      cut.push(L + out);
      const q0 = y0 + h * c + gap, q1 = y0 + h * (c + 1) - gap;
      for (let i = 0; i < n; i++) {
        const u0 = cut[i] + (i ? gap : 0), u1 = cut[i + 1] - (i < n - 1 ? gap : 0), P = (u, y, d) => [a[0] + ux * u + nx * d, y, a[1] + uz * u + nz * d];
        g.mat(Q.stones[Math.floor(hash(seed + 3, e * 17 + i, c) * 3.999)]);
        g.face([P(u0, q0, out), P(u1, q0, out), P(u1, q1, out), P(u0, q1, out)]);
        g.face([P(u0, q1, out), P(u1, q1, out), P(u1, q1, 0), P(u0, q1, 0)]);
        g.face([P(u1, q0, out), P(u1, q0, 0), P(u1, q1, 0), P(u1, q1, out)]);
        g.face([P(u0, q0, 0), P(u0, q0, out), P(u0, q1, out), P(u0, q1, 0)]);
      }
    }
  });
}

/** A flat top, covered with sheet lead that is dressed over the edge. */
function cover(g, Q, pts, y, over = 0.03) {
  g.mat(g.near ? Q.lead : Q.greyPlain);
  const cx = pts.reduce((t, p) => t + p[0], 0) / pts.length, cz = pts.reduce((t, p) => t + p[1], 0) / pts.length;
  const wide = pts.map(([x, z]) => [x + Math.sign(x - cx) * over, z + Math.sign(z - cz) * over]);
  g.prism({ pts: wide, y0: y - 0.05, y1: y, bottom: false });
}

/** The base with what is built on to it, the pedestal and its round foot. */
function foot(g, k, Q, c) {
  const { x: tw, z: td, nx, nz } = TER;
  g.mat(Q.granite);
  const terrace = [[-tw, -td + nz], [-tw + nx, -td + nz], [-tw + nx, -td], [tw - nx, -td], [tw - nx, -td + nz], [tw, -td + nz], [tw, td - nz], [tw - nx, td - nz], [tw - nx, td], [-tw + nx, td], [-tw + nx, td - nz], [-tw, td - nz]];
  g.prism({ pts: terrace, y0: -0.3, y1: Y.terrace, bottom: false });
  // the base: three courses under a cover of lead
  const square = (w, d) => [[-w, d], [w, d], [w, -d], [-w, -d]];
  masonry(g, Q, square(FOOT.w, FOOT.d), Y.terrace, Y.slab - 0.03, 3, { seed: c.id, long: 1.7 });
  cover(g, Q, square(FOOT.w, FOOT.d), Y.slab);
  for (const s of [1, -1]) {
    // before a river: the wide ledge with cut corners, on it the step of the front foot
    const who = s > 0 ? c.man : c.woman, top = Y.slab - DROP[who] * CLAY, X = (d) => s * (HALF + d), L = LEDGE, S = STEP, cut = 0.55;
    const poly = (o, h, q) => { const p = [[X(1.5), -h], [X(o - q), -h], [X(o), -h + q], [X(o), h - q], [X(o - q), h], [X(1.5), h]]; return s > 0 ? p : p.reverse(); };
    masonry(g, Q, poly(L.out, L.half, g.far ? 0.01 : cut), Y.terrace, Y.ledge - 0.03, 2, { seed: c.id + s, long: 1.5 });
    cover(g, Q, poly(L.out, L.half, g.far ? 0.01 : cut), Y.ledge);
    masonry(g, Q, poly(S.out, S.half, g.far ? 0.01 : 0.35), Y.ledge, top - 0.03, 1, { seed: c.id + 2 * s, long: 1.15 });
    cover(g, Q, poly(S.out, S.half, g.far ? 0.01 : 0.35), top);
  }
  if (!g.far) {
    // the doorways: jambs, a lintel of wedge stones with its key, a roof that slopes to both sides
    for (const turn of [0, 180]) {
      g.push().rotY(turn).mat(g.near ? Q.stones[1] : Q.greyPlain);
      const z0 = FOOT.d - 0.1, z1 = FOOT.d + 0.55;
      for (const s of [1, -1]) {
        g.box({ w: 0.55, h: 1.55, d: z1 - z0, x: s * 1.02, y: Y.terrace, z: (z0 + z1) / 2, open: 'b' });
        if (g.near) g.box({ w: 0.62, h: 0.26, d: z1 - z0 + 0.1, x: s * 1.3, y: 1.78, z: (z0 + z1) / 2 });
      }
      g.extrude({ pts: [[-1.75, 1.95], [-1.02, 1.95], [-0.72, 1.7], [0.72, 1.7], [1.02, 1.95], [1.75, 1.95], [1.75, 2.28], [0, 2.78], [-1.75, 2.28]], z0: 2.9, z1: z1 + 0.08 });
      if (g.near) {
        g.mat(Q.stones[2]);
        g.extrude({ pts: [[-0.16, 1.66], [0.16, 1.66], [0.27, 2.78], [-0.27, 2.78]], z0: z1, z1: z1 + 0.16 });
        for (const s of [1, -1]) g.extrude({ pts: [[s * 0.42, 1.7], [s * 0.68, 1.7], [s * 0.98, 2.42], [s * 0.62, 2.5]], z0: z1, z1: z1 + 0.12 });
      }
      g.mat(Q.door).flood(0.3);
      g.box({ w: 1.5, h: 1.45, d: 0.1, y: Y.terrace, z: FOOT.d + 0.06, open: 'b' });
      g.pop();
    }
    // bollards of pink granite with a low cap
    g.mat(Q.granitePlain).flood(0.6);
    for (const [x, z] of bollards()) {
      g.push().at(x, Y.terrace, z);
      g.lathe({ profile: g.near ? [[0.37, 0], [0.355, 0.34], [0.32, 0.38], [0.295, 0.98], [0.235, 1.04]] : [[0.38, 0], [0.31, 1.0]], sides: 4, capTop: true });
      g.pop();
    }
    g.flood(1);
  }
  // the pedestal, five courses of grey granite; the round foot of the shaft
  masonry(g, Q, square(HALF, HALF), Y.slab, Y.ped, 5, { seed: c.id + 9, long: 1.3 });
  g.mat(g.near ? Q.stones[3] : Q.greyPlain);
  g.prism({ pts: square(HALF + 0.012, HALF + 0.012), y0: Y.ped - 0.02, y1: Y.ped, bottom: false });
  g.mat(Q.drum);
  const r = R0 + 0.42, half = Y.ped + 0.64;
  if (g.far) g.cyl({ r, h: Y.drum - Y.ped, y: Y.ped, segments: 8, caps: false });
  else g.lathe({ profile: [[r, Y.ped], [r, half - 0.03], [r - 0.03, half], [r - 0.1, half + 0.01], [r - 0.1, Y.drum - 0.16], [r - 0.15, Y.drum - 0.06], [r - 0.26, Y.drum], [R0 - 0.05, Y.drum + 0.02]], segments: g.seg(32, 16, 8), crease: 40 });
}

/** One column in its own frame: +x = north, +z = towards the river. */
function column(g, k, Q, c) {
  const segs = g.seg(32, 14, 8);
  const SHAFT0 = Y.drum, SHAFT1 = Y.shaft, CAP = Y.cap, PLAT = Y.plat, BOWL = Y.bowl;
  g.flood(1);
  foot(g, k, Q, c);

  /* ------------------------------------------------------------------ the shaft */
  g.mat(Q.red);
  if (g.far) g.cyl({ r: R0, r2: R1, h: SHAFT1 - SHAFT0, y: SHAFT0, segments: 8, caps: false });
  else g.lathe({ profile: [[R0, SHAFT0], [R0 - 0.01, SHAFT0 + 5], [(R0 + R1) / 2 + 0.05, (SHAFT0 + SHAFT1) / 2], [R1, SHAFT1]], segments: segs, crease: 60 });
  if (g.near) {
    // the iron cramps in the shaft, by which it is climbed
    g.mat(Q.red).flood(0.8);
    for (let i = 0; i < 9; i++) for (const a of [0.35, 0.62]) { const y = SHAFT0 + 1.2 + i * 2.05, r = R0 - 0.017 * (y - SHAFT0) + 0.03, x = Math.sin(a) * r, z = Math.cos(a) * r, u = Math.cos(a) * 0.12, v = -Math.sin(a) * 0.12, o = 1 + 0.09 / r; g.tube({ path: [[x - u, y, z - v], [(x - u) * o, y - 0.02, (z - v) * o], [(x + u) * o, y - 0.02, (z + v) * o], [x + u, y, z + v]], r: 0.018, segments: 3 }); }
    g.flood(1);
  }

  /* ------------------------------------------------------------------ anchors, between the prows of every tier */
  if (!g.far) {
    for (const t of TIERS) for (const s of [90, 270]) {
      g.push().at(0, t.y - 0.2, 0).rotY(t.turn + s);
      anchor(g, Q, radiusAt(t.y));
      g.pop();
    }
  }

  /* ------------------------------------------------------------------ capital, platform with its railing */
  g.mat(Q.green);
  // three rings and a wide cushion of copper, on it a thin square slab
  if (g.far) g.cyl({ r: 2.3, r2: R1, h: 0.8, y: SHAFT1, segments: 8, caps: false });
  else if (!g.near) g.lathe({ profile: [[R1, SHAFT1 - 0.02], [R1 + 0.16, SHAFT1 + 0.02], [R1 + 0.23, SHAFT1 + 0.29], [R1 + 0.5, SHAFT1 + 0.42], [R1 + 0.8, SHAFT1 + 0.74], [R1 + 0.76, SHAFT1 + 0.82]], segments: segs, crease: 34 });
  else g.lathe({ profile: [[R1, SHAFT1 - 0.02], [R1 + 0.09, SHAFT1], [R1 + 0.09, SHAFT1 + 0.09], [R1 + 0.16, SHAFT1 + 0.1], [R1 + 0.16, SHAFT1 + 0.19], [R1 + 0.23, SHAFT1 + 0.2], [R1 + 0.23, SHAFT1 + 0.29], [R1 + 0.5, SHAFT1 + 0.42], [R1 + 0.72, SHAFT1 + 0.6], [R1 + 0.8, SHAFT1 + 0.76], [R1 + 0.76, SHAFT1 + 0.82]], segments: segs, crease: 34 });
  g.box({ w: 4.98, h: CAP - SHAFT1 - 0.8, d: 4.98, y: SHAFT1 + 0.8 });
  if (g.near) g.box({ w: 5.1, h: 0.07, d: 5.1, y: CAP - 0.07 });
  g.box({ w: 2.66, h: PLAT - CAP, d: 2.66, y: CAP });
  if (g.near) {
    g.push().mat(Q.greenIron).flood(0.6);
    const hw = 2.35, ry = CAP + 1.0;
    for (const [x, z, w, d] of [[0, hw, 2 * hw, 0.06], [0, -hw, 2 * hw, 0.06], [hw, 0, 0.06, 2 * hw], [-hw, 0, 0.06, 2 * hw]]) {
      g.box({ w: w + 0.06, h: 0.06, d: d + 0.06, x, y: ry, z });
      g.box({ w: w + 0.04, h: 0.04, d: d + 0.04, x, y: CAP + 0.15, z });
    }
    if (g.near) {
      for (let i = 0; i < 8; i++) {
        const t = -hw + (i * 2 * hw) / 7;
        for (const [x, z] of [[t, hw], [t, -hw], [hw, t], [-hw, t]]) g.box({ w: 0.035, h: 1.0, d: 0.035, x, y: CAP, z });
      }
    }
    g.pop();
  }

  /* ------------------------------------------------------------------ the tripod and the bowl */
  g.mat(Q.green);
  g.box({ w: 1.11, h: 0.4, d: 1.11, y: PLAT });
  const legTop = BOWL + 0.15;
  for (let i = 0; i < 3; i++) {
    const a = ((i * 120 + 30) * Math.PI) / 180;
    const bx = Math.sin(a) * 0.45, bz = Math.cos(a) * 0.45, tx = Math.sin(a) * 0.95, tz = Math.cos(a) * 0.95;
    if (!g.near) g.box({ w: 0.2, h: legTop - PLAT - 0.4, d: 0.2, x: (bx + tx) / 2, y: PLAT + 0.4, z: (bz + tz) / 2 });
    else {
      const mid = [Math.sin(a) * 0.5, (PLAT + legTop) / 2 + 0.2, Math.cos(a) * 0.5];
      g.tube({ path: [[bx, PLAT + 0.4, bz], [mid[0] * 1.25, mid[1] - 0.6, mid[2] * 1.25], [mid[0], mid[1], mid[2]], [tx, legTop, tz]], r: 0.09, segments: g.seg(6, 4, 3) });
    }
  }
  if (g.near) g.ball({ r: 0.32, y: PLAT + 1.05, segments: 10, rings: 6 });
  // the bowl: a hemisphere with a rolled rim
  const br = 1.3;
  g.lathe({ profile: g.far
    ? [[0.2, BOWL - 0.1], [br, BOWL + 0.6], [br - 0.1, BOWL + 0.7]]
    : [[0, BOWL - 0.12], [0.5, BOWL - 0.08], [0.95, BOWL + 0.15], [1.2, BOWL + 0.42], [br + 0.08, BOWL + 0.62], [br + 0.08, BOWL + 0.72], [br - 0.08, BOWL + 0.72], [br - 0.15, BOWL + 0.6]], segments: g.seg(20, 12, 8), capTop: true });
}

/** An anchor hung on the shaft, facing +z at radius `rf`: ring, stock, shank with its cable wound round it, arms with pointed flukes. */
function anchor(g, Q, rf) {
  g.mat(Q.green);
  const z = rf + 0.1;
  g.box({ w: 0.15, h: 1.75, d: 0.12, y: -1.05, z, open: 'k' });
  if (!g.near) g.box({ w: 0.86, h: 0.13, d: 0.16, y: 0.33, z: z + 0.01, open: 'k' });
  else g.extrude({ pts: [[-0.46, 0.4], [-0.36, 0.33], [0.36, 0.33], [0.46, 0.4], [0.36, 0.47], [-0.36, 0.47]], z0: z - 0.07, z1: z + 0.09 });
  if (g.near) {
    g.push().at(0, 0.84, z).rotX(90);
    g.torus({ R: 0.14, r: 0.036, segments: 10, tube: 4 });
    g.pop();
    const cable = []; for (let i = 0; i <= 26; i++) { const a = i * 0.95, y = 0.62 - i * 0.058; cable.push([Math.sin(a) * 0.12, y, z + 0.02 + Math.cos(a) * 0.1]); }
    g.tube({ path: cable, r: 0.036, segments: 4 });
  }
  const N = g.near ? 10 : 3, arc = (r, x) => { const p = []; for (let i = 0; i <= N; i++) { const a = Math.PI * (0.02 + (0.96 * i) / N); p.push([-Math.cos(a) * x, -0.72 - Math.sin(a) * r]); } return p; };
  g.extrude({ pts: [...arc(0.52, 0.78), ...arc(0.36, 0.64).reverse()], z0: z - 0.06, z1: z + 0.07 });
  for (const s of [1, -1]) {
    const fluke = [[s * 0.72, -0.42], [s * 0.95, -0.72], [s * 0.7, -0.86], [s * 0.52, -0.66]];
    if (g.near) g.extrude({ pts: fluke, z0: z - 0.08, z1: z + 0.1 });
    else g.face((s > 0 ? fluke.slice().reverse() : fluke).map(([x, y]) => [x, y, z + 0.1]));
  }
}

export function collision(c) {
  for (const sp of SPHERES) c.box({ x: sp.x, z: sp.z, w: 2.4, d: 2.4, y0: -0.2, y1: 3.4 });
  for (const col of COLS) {
    const at = (o) => c.box({ ...o, x: col.x + o.x, z: col.z + o.z });
    at({ x: 0, z: 0, w: 2 * TER.x, d: 2 * (TER.z - TER.nz), y0: -0.2, y1: Y.terrace });
    at({ x: 0, z: 0, w: 2 * (TER.x - TER.nx), d: 2 * TER.z, y0: -0.2, y1: Y.terrace });
    at({ x: 0, z: 0, w: 2 * FOOT.w, d: 2 * FOOT.d, y0: 0, y1: Y.slab });
    at({ x: 0, z: 0, w: 2 * HALF, d: 2 * HALF, y0: Y.slab, y1: Y.ped });
    at({ x: 0, z: 0, w: 2 * R0, d: 2 * R0, y0: Y.ped, y1: Y.shaft });
    for (const s of [1, -1]) {
      at({ x: s * (HALF + LEDGE.out / 2), z: 0, w: LEDGE.out, d: 2 * LEDGE.half, y0: 0, y1: Y.ledge });
      at({ x: s * (HALF + STEP.out / 2), z: 0, w: STEP.out, d: 2 * STEP.half, y0: Y.ledge, y1: Y.slab - 0.33 });
      at({ x: 0, z: s * (FOOT.d + 0.25), w: 3.4, d: 0.7, y0: 0, y1: 2.6 });
    }
    for (const [x, z] of bollards()) at({ x, z, w: 0.6, d: 0.6, y0: 0, y1: Y.terrace + 1.1 });
  }
}
