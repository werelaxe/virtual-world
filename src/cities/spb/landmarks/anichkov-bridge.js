/**
 * Аничков мост: the four "Horse Tamers" (P. K. Klodt, 1841–1850) on their pink granite pedestals. Dossier:
 * docs/style/landmarks.md §3.23 with its note "What the photographs say".
 *
 * The bridge itself (vaults, deck, piers, the cast-iron railing `RAIL.ANI`) is drawn by the bridges layer
 * (src/world/bridges/), and so is the core of each pedestal (`POST.PED_HORSE`, with its collision). This model puts on
 * the granite skin of the pedestals (one block each, no mouldings), the bronze slabs with the founder's inscription, the
 * groups, and the low granite posts that break the railing over the river piers, so it replaces no OSM building.
 *
 * Where the pedestals are: the bridges layer publishes them at run time as `ctx.world.bridges.anchors('horse-tamer')`, but
 * a model is built in a worker without the bridges, so the four anchors are written below as the bridges builder computes
 * them from the bake (tests/anichkov.test.js fails if the pedestals move). They stand 4 to 7 m off the OSM statue nodes.
 *
 * Local frame: origin = the middle of the four pedestals on the roadway level (ground 'road', so local y = world y),
 * facing 90: +z = east, +x = north.
 *
 * Which way the groups face: away from the middle of the bridge, the western pair west, the eastern pair east, and the
 * youth always on the side of the roadway (photographs of all four corners). The horses that look west, "towards the
 * Admiralty", are shod, those that look east are not: the raised hooves of the photographs, and the town legend.
 *
 * The groups are sculpted in clay by scripts/horse-tamers/ (every pose, strap and fold read off photographs) and baked by
 * scripts/pack-statue.mjs into anichkov-bridge/sculpts/. When a file has not arrived, the kit's horse and athlete stand in.
 * Group frame: origin = the middle of the slab's top, +z = where the horse looks, +x = the horse's left.
 * - SW "Юноша, берущий коня под уздцы" (1841): the youth, legs braced wide, hangs on the bridle;
 * - SE "Юноша, поверженный конём" (1850): thrown under the hooves, he still holds the rein;
 * - NE "Юноша, осаживающий коня" (cast 1849): on one knee, he masters the horse with a rope;
 * - NW "Конь с идущим юношей" (1841): the horse, a lion's skin on its back, goes beside him.
 */
import { klodtHorse, athlete, horseSection } from '../../../world/landmark/ext/nevsky/sculpt.js';
import { hash01 } from '../../../world/landmark/ext/nevsky/russian.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { verdigris } from '../../../world/landmark/ext/equestrian/verdigris.js';
import { noise3 } from '../../../world/landmark/kit/figure/mesh.js';
import walkFar from './anichkov-bridge/sculpts/klodt-walk.far.js';
import bridleFar from './anichkov-bridge/sculpts/klodt-bridle.far.js';
import thrownFar from './anichkov-bridge/sculpts/klodt-thrown.far.js';
import kneelFar from './anichkov-bridge/sculpts/klodt-kneel.far.js';

/**
 * The pedestal tops of the bridges layer: planar metres, world y of the top, azimuth (degrees from north,
 * clockwise) of the bridge axis pointing away from the middle of the bridge.
 */
export const PEDESTALS = Object.freeze([
  { corner: 'NW', e: 1517.582, n: -616.099, y: 2.102, away: -75.7 },
  { corner: 'NE', e: 1573.062, n: -628.489, y: 2.101, away: 101.97 },
  { corner: 'SW', e: 1505.092, n: -656.2, y: 2.1, away: -75.2 },
  { corner: 'SE', e: 1562.024, n: -670.033, y: 2.103, away: 107.12 },
]);
/** The pedestal size of the bridges layer (src/world/embankments/rules.js `PEDESTALS[POST.PED_HORSE]`). */
export const PED = Object.freeze({ top: 1.95, along: 3.05, across: 1.9 });
/**
 * The low granite posts that break the railing over the river piers: planar metres of the railing line of the bridges
 * layer at the middle of each pier, and the height of the deck there (tests/landmark.klodt-groups.test.js holds them to it).
 */
export const PIER_POSTS = Object.freeze([
  { e: 1535.29, n: -621.9, y: 1.05 }, { e: 1554.12, n: -626.03, y: 1.06 }, { e: 1526.0, n: -658.54, y: 1.06 }, { e: 1544.68, n: -663.29, y: 1.05 },
]);
const POST = { along: 0.92, across: 0.46, h: 1.12, cap: 0.13 };
/** The bronze slab under each group, metres. */
const SLAB = { w: 1.4, h: 0.22, d: 2.44 };

const E0 = 1539.44, N0 = -642.705;

/** Planar (e, n) of the OSM `artwork=statue` nodes of the four groups: the props layer would draw a generic statue on each. */
const OSM_STATUES = [[1521.0, -617.9], [1556.0, -666.8], [1511.2, -656.1], [1567.4, -628.5]];

export const meta = {
  id: 'anichkov-bridge',
  name: 'Аничков мост',
  replaces: [],
  at: { e: E0, n: N0 },
  facing: 90,
  ground: 'road',
  radius: 36,
  height: 6.2,
  // the near level is as dense as four cathedrals of bronze: it is drawn while a walker is on the bridge or beside it
  nearTo: 78,
  midTo: 240, // (a group is some twenty pixels tall there: the far level looks the same)
  clear: [
    ...PEDESTALS.map((p) => ({ x: p.n - N0, z: p.e - E0, r: 2.2, props: true })),
    ...OSM_STATUES.map(([e, n]) => ({ x: n - N0, z: e - E0, r: 1.2, props: ['artwork'] })),
  ],
  flood: { color: '#FFE4C0', strength: 0.75 },
  studio: { detail: [26.3, 3.9, -24.2, 8, 200, 4] },
};

/** Which group stands where; `kit`: the pose of the stand-in, `mirror`: the youth stands on the horse's right. */
const CORNERS = {
  NW: { name: 'klodt-walk', far: walkFar, kit: 'walk', shod: true, mirror: false },
  SW: { name: 'klodt-bridle', far: bridleFar, kit: 'haul', shod: true, mirror: true },
  SE: { name: 'klodt-thrown', far: thrownFar, kit: 'thrown', shod: false, mirror: false },
  NE: { name: 'klodt-kneel', far: kneelFar, kit: 'kneel', shod: false, mirror: true },
};

/** The baked groups a level needs (src/world/landmark/sculpt.js). */
export const sculpts = (q) => sculptFiles(Object.values(CORNERS).map((c) => c.name), q, (name) => new URL(`./anichkov-bridge/sculpts/${name}.vws`, import.meta.url));

const HORSE_H = 2.0; // at the withers
const YOUTH_H = 2.2;

/**
 * The stand-ins, posed with the kit: origin = the middle of the slab, +z = where the horse looks, the youth on the +x side. `horse`: where the horse stands and its pose (see
 * `klodtHorse`); `youth`: the pose of `athlete`, with the hands given relative to the bit (`grip`: offsets in
 * metres from the bit ring on the youth's side, `pole`: where the elbow points); `cloth`: where the cloth lies.
 */
const GROUPS = {
  // NW: the horse rears, the youth strides beside its head holding the bridle short with both hands
  walk: {
    horse: { x: -0.3, z: -0.55, pose: { pitch: 26, drop: 0.02, FL: [100, -112, 30], FR: [46, -70, 30], HL: [-0.28, -8], HR: [-0.42, 2], neck: 60, arch: 0.05, turn: 12, head: 24, ears: 0.6, mouth: 10, tail: { ground: false, lift: 10 } } },
    youth: {
      pelvis: { p: [0.62, 1.04, 0.62], yaw: -28, lean: -6, roll: -4 },
      spine: { bend: -6, twist: -18, side: 6 },
      head: { yaw: -20, nod: -14 },
      grip: { R: [0.05, -0.05, -0.18], L: [0.1, -0.34, -0.3] },
      poles: { R: [1, -0.6, -0.4], L: [1, -0.8, 0.2] },
      feet: { R: { at: [0.82, 0.07, 0.05], pole: [0.2, 0, 1], dir: [-0.2, 0, 1], toe: 30 }, L: { at: [0.5, 0.07, 1.12], pole: [0, 0.2, 1], dir: [-0.3, 0, 1] } },
    },
    cloth: 'ground',
  },
  // SW: the horse rears higher, head thrown back; the youth, feet braced wide, hauls on the rein with his weight
  haul: {
    horse: { x: -0.3, z: -0.7, pose: { pitch: 44, drop: 0.07, FL: [108, -128, 40], FR: [86, -112, 36], HL: [-0.22, -20], HR: [-0.38, -14], neck: 74, arch: 0.02, turn: 18, head: 92, ears: -0.6, mouth: 24, tail: { ground: true, swing: 10 } } },
    youth: {
      pelvis: { p: [0.5, 0.94, 1.15], yaw: 196, lean: -24, roll: 6 },
      spine: { bend: 10, twist: 12, side: -4 },
      head: { yaw: 10, nod: -24 },
      grip: { R: [0.05, -0.12, 0.05], L: [0.12, -0.32, 0.2] },
      poles: { R: [1, -0.5, 0.3], L: [1, -1, 0.4] },
      feet: { R: { at: [0.18, 0.07, 1.62], pole: [0, 0.3, -1], dir: [0.1, 0, -1], toe: 0 }, L: { at: [0.86, 0.07, 0.52], pole: [0.2, 0.2, -1], dir: [0.3, 0, -1], toe: 18 } },
    },
    cloth: 'ground',
  },
  // SE: the youth thrown to the ground on one hip, propped on one arm, the other still gripping the rein
  thrown: {
    horse: { x: -0.25, z: -0.85, pose: { pitch: 48, drop: 0.08, FL: [96, -120, 36], FR: [120, -136, 30], HL: [-0.2, -22], HR: [-0.34, -16], neck: 64, arch: 0.06, turn: 22, head: 52, ears: -0.8, mouth: 20, tail: { ground: true, swing: -12 } } },
    youth: {
      pelvis: { p: [0.42, 0.2, 1.0], yaw: 170, lean: -52, roll: 14 },
      spine: { bend: 18, twist: -16, side: -6 },
      head: { yaw: -16, nod: -18, tilt: 8 },
      grip: { R: [0.06, -0.15, -0.02], L: null },
      poles: { R: [1, -0.4, 0.2], L: [0.6, 0.4, 1] },
      handL: [0.92, 0.12, 1.5],
      feet: { R: { at: [0.05, 0.07, 1.82], pole: [0, 0.6, -0.4], dir: [0, 0, -1], toe: -30 }, L: { at: [0.78, 0.07, 1.95], pole: [0.4, 1, 0], dir: [0.2, 0, -1], toe: -10 } },
    },
    cloth: 'ground',
  },
  // NE: the youth kneels on one knee holding the rein with both hands; the horse is nearly mastered
  kneel: {
    horse: { x: -0.32, z: -0.5, pose: { pitch: 14, drop: 0.01, FL: [62, -84, 30], FR: [12, -10, 28], HL: [-0.3, -2], HR: [-0.44, 4], neck: 36, arch: 0.07, turn: 24, head: 18, ears: 0.2, mouth: 12, tail: { ground: false, lift: -10, swing: 8 } } },
    youth: {
      pelvis: { p: [0.5, 0.66, 1.2], yaw: 200, lean: -10, roll: 0 },
      spine: { bend: 8, twist: 10 },
      head: { yaw: 8, nod: -10 },
      grip: { R: [0.06, -0.14, 0.05], L: [0.1, -0.38, 0.22] },
      poles: { R: [1, -0.6, 0.2], L: [1, -0.8, 0.2] },
      feet: { R: { at: [0.32, 0.07, 1.68], pole: [0, -0.3, -1], dir: [0, 0, 1], toe: 50 }, L: { at: [0.72, 0.07, 0.66], pole: [0, 0.3, -1], dir: [0.1, 0, -1] } },
    },
    cloth: 'ground',
  },
};

/** A sheet through a grid of points `rows[i][j]` (both faces), for cloths. */
function sheet(g, rows) {
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j + 1 < rows[i].length; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
      g.quad(a, b, c, d);
      g.quad(d, c, b, a);
    }
  }
}

/** A quad turned to face up (+y), whatever the order of its points. */
function upQuad(g, a, b, c, d) {
  const ux = b[0] - a[0], uz = b[2] - a[2], vx = d[0] - a[0], vz = d[2] - a[2];
  if (uz * vx - ux * vz > 0) g.quad(a, b, c, d);
  else g.quad(d, c, b, a);
}

/**
 * The cloth thrown over the horse's back: it follows the barrel of `klodtHorse` over the top and falls in two
 * flaps down the flanks. `H` is the horse's returned `body(x, y, z)` (rest coordinates in h → current frame).
 */
function backCloth(g, h, body, seed) {
  const cols = g.near ? 12 : 6;
  const e = 2 / 2.3;
  const rows = [];
  for (const z of [-0.22, -0.08, 0.06, 0.18]) {
    const s = horseSection(z);
    const row = [];
    for (let j = 0; j <= cols; j++) {
      const u = (j / cols) * 2 - 1;
      const a = (Math.max(-1, Math.min(1, u / 0.62)) * 84) * DEG;
      const sx = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e), sy = Math.pow(Math.abs(Math.cos(a)), e);
      const off = 0.018;
      let x = sx * (s.w + off), y = s.y + sy * (s.hh + off);
      const flap = Math.max(0, Math.abs(u) - 0.62) / 0.38; // 0 on the back, 1 at the hem
      const wob = (hash01(seed + Math.round(z * 100), j) - 0.5) * 0.03;
      x += Math.sign(u) * flap * 0.025 + (flap ? wob * 0.5 : 0);
      y -= flap * 0.2 + (flap ? Math.abs(wob) : 0);
      row.push(body(x, y, z + flap * wob));
    }
    rows.push(row);
  }
  // one smooth skin, its outer side out (the underside of the flaps faces the flank)
  g.loft({ rings: rows, closed: false, smooth: true });
}

/** A cloth lying crumpled on the pedestal top round (x, z): an irregular patch with a fold or two. */
function groundCloth(g, x, z, R, seed) {
  const n = g.near ? 12 : 6;
  const ring = (k, f, hgt) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const r = R * f * (0.7 + 0.5 * hash01(seed + k, i)) * (1 + 0.35 * Math.cos(t * 2 + seed));
      out.push([x + Math.sin(t) * r, hgt(i), z + Math.cos(t) * r * 0.75]);
    }
    return out;
  };
  const edge = ring(2, 1, () => 0.03);
  const mid = ring(1, 0.55, (i) => 0.06 + 0.09 * hash01(seed + 5, i) * (i % 2 ? 1 : 0.4));
  const top = [x, 0.1, z];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    upQuad(g, edge[i], edge[j], mid[j], mid[i]);
    const ux = mid[j][0] - top[0], uz = mid[j][2] - top[2], vx = mid[i][0] - top[0], vz = mid[i][2] - top[2];
    if (uz * vx - ux * vz > 0) g.face([top, mid[j], mid[i]]);
    else g.face([top, mid[i], mid[j]]);
  }
}

/** Noseband and cheek straps of the bridle, from the head frame that `klodtHorse` returns (near). */
function bridle(g, K, h) {
  const at = (t, up, side) => [
    K.poll[0] + K.headDir[0] * t * K.headLen + K.headUp[0] * up * h + K.headSide[0] * side * h,
    K.poll[1] + K.headDir[1] * t * K.headLen + K.headUp[1] * up * h + K.headSide[1] * side * h,
    K.poll[2] + K.headDir[2] * t * K.headLen + K.headUp[2] * up * h + K.headSide[2] * side * h,
  ];
  const ringAt = (t, w, d, up) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pts.push(at(t, up + Math.sin(a) * (d + 0.008), Math.cos(a) * (w + 0.008)));
    }
    return pts;
  };
  g.tube({ path: ringAt(0.7, 0.05, 0.064, -0.002), r: 0.012, segments: 4, closed: true });
  g.tube({ path: ringAt(0.04, 0.056, 0.075, 0.0), r: 0.012, segments: 4, closed: true });
  for (const s of [-1, 1]) g.tube({ path: [at(0.06, 0.0, s * 0.066), at(0.4, -0.01, s * 0.056), at(0.7, -0.005, s * 0.058)], r: 0.011, segments: 4 });
  // the bit rings
  for (const p of K.bit) g.ball({ r: 0.03, x: p[0], y: p[1], z: p[2], segments: 6, rings: 4 });
}

/** A horseshoe on a hoof sole (near level): a thin arc round the toe. */
function shoe(g, tip, h) {
  g.push().at(tip[0], tip[1] - 0.012 * h, tip[2]);
  g.torus({ R: 0.042 * h, r: 0.007 * h, segments: 10, tube: 4, half: true });
  g.pop();
}

/**
 * One group on its pedestal top (the current frame: origin on the top, +z where the horse looks).
 * @param {Object} g @param {{kind: string, shod: boolean, seed: number}} o @param {Object} M materials
 */
function tamer(g, o, M) {
  const G = GROUPS[o.kind];
  const h = HORSE_H;
  g.mat(M.bronze);
  if (!g.near) {
    // beyond the near distance (600 m) the kit's horse and figure keep the silhouette, the shadow and the
    // reflection at a tenth of the triangles
    const HP = G.horse.pose;
    g.push().at(G.horse.x, 0, G.horse.z);
    g.horse({ h, pose: { pitch: HP.pitch, FL: HP.FL.slice(0, 2), FR: HP.FR.slice(0, 2) } });
    g.pop();
    const Y = G.youth;
    const s = Math.min(1, Y.pelvis.p[1] / 1.1);
    g.push().at(Y.pelvis.p[0], 0, Y.pelvis.p[2]).rotY(Y.pelvis.yaw).rotX(Y.pelvis.lean * 0.5).scale(1, s, 1);
    g.figure({ h: YOUTH_H, pose: 'stand', robe: 'none' });
    g.pop();
    return;
  }
  // the horse
  g.push().at(G.horse.x, 0, G.horse.z);
  const mH = g.m;
  const K = klodtHorse(g, { h, pose: G.horse.pose, seed: o.seed });
  if (G.cloth === 'back') backCloth(g, h, K.body, o.seed);
  if (g.near) {
    g.mat(M.bronzeDark);
    bridle(g, K, h);
    if (o.shod) for (const t of [K.hoofL, K.hoofR]) shoe(g, t, h);
    g.mat(M.bronze);
  }
  // the bit rings in the group frame
  const toGroup = (p) => [p[0] + G.horse.x, p[1], p[2] + G.horse.z];
  const bitY = toGroup(K.bit[0]); // the ring on the horse's left (+x), the youth's side
  const bitF = toGroup(K.bit[1]);
  void mH;
  g.pop();
  // the youth
  const Y = G.youth;
  const hands = {};
  for (const k of ['R', 'L']) {
    if (Y.grip[k]) hands[k] = { at: [bitY[0] + Y.grip[k][0], bitY[1] + Y.grip[k][1], bitY[2] + Y.grip[k][2]], pole: Y.poles[k] };
  }
  if (Y.handL) hands.L = { at: Y.handL, pole: Y.poles.L, dir: [0.3, -1, 0.2] };
  const f = athlete(g, { h: YOUTH_H, pelvis: Y.pelvis, spine: Y.spine, head: Y.head, hands, feet: Y.feet });
  if (G.cloth === 'ground' && g.near) {
    const at = o.kind === 'thrown' ? [Y.pelvis.p[0] - 0.1, Y.pelvis.p[2] - 0.35] : [0.6, -1.3];
    groundCloth(g, at[0], at[1], 0.5, o.seed);
  }
  // the reins: from the bit rings to the fists, with a little sag
  if (g.near) {
    g.mat(M.bronzeDark);
    const grips = [];
    if (Y.grip.R) grips.push([bitY, f.handR]);
    if (Y.grip.L) grips.push([bitY, f.handL]);
    if (!Y.grip.L) grips.push([bitF, f.handR]);
    for (const [a, hand] of grips) {
      const mid = [(a[0] + hand[0]) / 2, (a[1] + hand[1]) / 2 - 0.06, (a[2] + hand[2]) / 2];
      g.tube({ path: [a, mid, hand], r: 0.016, segments: 5 });
    }
  }
}

/**
 * The scars the shell of 1941 left in the pedestal of the walking youth: `[x, y, radius, depth]` on its face towards the
 * roadway, metres from the middle of the face and from the pavement.
 */
const SCARS = [
  [0.42, 0.86, 0.3, 0.15], [0.12, 0.62, 0.17, 0.08], [0.86, 0.6, 0.15, 0.07], [-0.34, 0.95, 0.1, 0.045], [0.78, 1.32, 0.12, 0.055], [1.2, 1.02, 0.09, 0.04],
  [-0.72, 0.5, 0.08, 0.035], [0.2, 1.62, 0.07, 0.03], [1.3, 1.7, 0.06, 0.026], [-0.05, 0.28, 0.1, 0.05], [-1.1, 1.2, 0.055, 0.025], [0.6, 0.22, 0.08, 0.035],
];

/** How deep the face is knocked out at a point, metres: broken granite, not a bowl. */
function scarDepth(x, y) {
  let d = 0;
  for (let i = 0; i < SCARS.length; i++) {
    const [cx, cy, r, h] = SCARS[i], dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx);
    const R = r * (1 + 0.28 * Math.sin(a * 3 + i * 1.7) + 0.16 * Math.sin(a * 5 + i * 2.9)), q = Math.hypot(dx, dy) / R;
    if (q < 1) d = Math.max(d, h * Math.min(1, (1 - q) * 2.4) * (0.95 + 0.3 * noise3(x * 9 + i, y * 9, 3) + 0.12 * noise3(x * 31, y * 31, i)));
  }
  return Math.min(0.165, d);
}

/** The granite skin of a pedestal, y = 0 at its top: one plain block with eased edges; `scarred`: its +x face carries the scars. */
function pedestal(g, M, scarred) {
  const { top: t, along: L, across: w } = PED, a = w / 2, b = L / 2, c = 0.016;
  g.mat(M.granite);
  if (!g.near) {
    g.box({ w, h: t, d: L, y: -t, open: 'b' });
    return;
  }
  // round the block, from left to right as seen from outside: front, corner, +x face, corner, back ...
  const ring = (e, y, k) => [[-a + k, b - e], [a - k, b - e], [a - e, b - k], [a - e, -b + k], [a - k, -b + e], [-a + k, -b + e], [-a + e, -b + k], [-a + e, b - k]].map(([x, z]) => [x, y, z]);
  const foot = ring(0, -t, c), edge = ring(0, -c, c), top = ring(c, 0, 1.6 * c);
  for (let i = 0; i < 8; i++) {
    const n = (i + 1) % 8;
    if (!(scarred && i === 2)) g.quad(foot[i], foot[n], edge[n], edge[i]);
    g.quad(edge[i], edge[n], top[n], top[i]);
  }
  g.face(top);
  if (!scarred) return;
  // the scarred face: a net of points pushed into the stone
  const nx = 92, ny = 60, W = L - 2 * c, H = t - c, at = (i, j) => (i > 0 && i < nx && j > 0 && j < ny ? scarDepth((i / nx - 0.5) * W, (j / ny) * H) : 0), v0 = g.nv;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    // the slope of the stone: depth over the run to the neighbours (u to the right, v up as seen from outside)
    const du = ((at(i + 1, j) - at(i - 1, j)) * nx) / (2 * W), dv = ((at(i, j + 1) - at(i, j - 1)) * ny) / (2 * H), l = Math.hypot(1, du, dv);
    const u = (i / nx - 0.5) * W, v = (j / ny) * H;
    g.vert(a - at(i, j), v - t, -u, 1 / l, dv / l, -du / l, u, v);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = v0 + j * (nx + 1) + i;
    g.quadi(q, q + 1, q + nx + 2, q + nx + 1);
  }
}

/** A post over a river pier: a plain block under a cap with a sloped top, down into the deck. */
function pierPost(g, M) {
  const { along: d, across: w, h, cap } = POST;
  g.mat(M.granite).box({ w, h: h - cap + 0.3, d, y: -0.3, open: 'bt' });
  g.box({ w: w + 0.07, h: cap * 0.6, d: d + 0.07, y: h - cap });
  if (!g.near) return;
  const a = (w + 0.07) / 2, b = (d + 0.07) / 2, y0 = h - cap * 0.4, k = 0.05, lo = [[-a, y0, b], [a, y0, b], [a, y0, -b], [-a, y0, -b]], hi = [[-a + k, h, b - k], [a - k, h, b - k], [a - k, h, -b + k], [-a + k, h, -b + k]];
  for (let i = 0; i < 4; i++) g.quad(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]);
  g.face(hi);
}

/** The bronze plaque about the shell, beside its scars (1972, architect V. A. Petrov); its words are those of the plaque. */
function plaque(g, k, M) {
  g.push().at(PED.across / 2, 0, 0).rotY(90);
  k.plaque(g, {
    w: 0.6, h: 0.4, x: -0.62, y: -PED.top + 1.42, z: 0, depth: 0.025, mat: M.bronze, border: 0.018, textMat: M.letters, bold: true,
    text: 'ЭТО СЛЕДЫ ОДНОГО\nИЗ 148478 СНАРЯДОВ,\nВЫПУЩЕННЫХ ФАШИСТАМИ\nПО ЛЕНИНГРАДУ\nВ 1941–44 г.г.', textH: 0.032, font: 'sans',
  });
  g.pop();
}

/** The slab of bronze, y = 0 at its bottom, with the founder's words on the side of the roadway (`side` +1: on +x). */
function slab(g, k, M, corner, side) {
  const { w, h, d } = SLAB, c = 0.014;
  g.mat(M.bronze);
  if (!g.near) {
    g.box({ w, h, d, open: 'b' });
    return;
  }
  g.box({ w, h: h - c, d, open: 'bt' });
  g.quad([-w / 2 + c, h, d / 2 - c], [w / 2 - c, h, d / 2 - c], [w / 2 - c, h, -d / 2 + c], [-w / 2 + c, h, -d / 2 + c]);
  for (const [ry, a, b] of [[0, w, d], [90, d, w], [180, w, d], [270, d, w]]) { // the broken edge that catches the light
    g.push().rotY(ry);
    g.quad([-a / 2, h - c, b / 2], [a / 2, h - c, b / 2], [a / 2 - c, h, b / 2 - c], [-a / 2 + c, h, b / 2 - c]);
    g.pop();
  }
  const words = corner[1] === 'W' ? 'ЛѢПИЛЪ И ОТЛИВАЛЪ\nБАРОНЪ ПЕТРЪ КЛОДТЪ\n1841 года' : corner === 'NE' ? 'ЛѢПИЛЪ И ОТЛИВАЛЪ\nБАРОНЪ КЛОДТЪ\n1849 года' : 'ЛѢПИЛЪ И ОТЛИВАЛЪ\nБАРОНЪ КЛОДТЪ';
  g.push().at((side * w) / 2, 0, 0).rotY(side * 90);
  k.text(g, { text: words, h: 0.034, w: 0.62, x: 0.82, y: 0.155, z: -0.008, mat: M.letters });
  g.pop();
}

function materials(k) {
  return {
    // Klodt's bronze as it is today: dark, neutral, with the grey sheen of the sky on it. The base is much lighter than the eye
    // expects: without a mirrored sky a truly dark metal reads as a black cut-out against the light (medians of the
    // photographs 60 to 117 of 255; `#4E4A40` gave 18 to 58)
    // at night the bridge has its lanterns and a few weak lamps at the pedestals: more light than this turns bronze into plaster
    bronze: k.mat(k.KIND.patina, '#827C7A', { flood: 0.16 }),
    bronzeDark: k.mat(k.KIND.patina, '#5B5654', { flood: 0.18 }),
    letters: k.mat(k.KIND.patina, '#ADA598', { flood: 0.32 }),
    granite: k.mat(k.KIND.stone, '#AE8E82', { flood: 0.16 }),
  };
}

/** The skin of the casts (verdigris.js). */
const SKIN = { dark: '#6A625D', worn: '#96908C', green: '#76857A', edge: 0.16, run: 0.1, scale: 1.3 };

/** Group frame of a pedestal in the model frame: position, the turn `rotY` (degrees), the side of the roadway (+1: +x). */
export function frameOf(p) {
  return { x: p.n - N0, y: p.y, z: p.e - E0, ry: 90 - p.away, side: p.corner === 'NW' || p.corner === 'SE' ? 1 : -1 };
}

export function build(k, env) {
  const g = k.geo(env), M = materials(k);
  for (let i = 0; i < PEDESTALS.length; i++) {
    const p = PEDESTALS[i], f = frameOf(p), c = CORNERS[p.corner], scarred = p.corner === 'NW';
    g.push().at(f.x, f.y, f.z).rotY(f.ry);
    pedestal(g, M, scarred);
    if (scarred && g.near) plaque(g, k, M);
    slab(g, k, M, p.corner, f.side);
    g.at(0, SLAB.h, 0).mat(M.bronze);
    const from = g.nv;
    // brown-black in the hollows, grey where the sky lies on it, a breath of green on the backs
    if (drawSculpt(g, env, c.name, { far: c.far, height: 4 })) verdigris(g, from, SKIN);
    else {
      if (c.mirror) g.mirrorX();
      tamer(g, { kind: c.kit, shod: c.shod, seed: 17 + i * 31 }, M);
    }
    g.pop();
  }
  for (const p of PIER_POSTS) { // (at every level: seen from the quay they stand out of the railing)
    g.push().at(p.n - N0, p.y, p.e - E0).rotY(RAIL_RY[p.n > N0 ? 0 : 1]);
    pierPost(g, M);
    g.pop();
  }
  return g;
}

/** The turn of the two railings (north, south) in the model frame: the posts stand along them. */
const RAIL_RY = [-12.37, -14.25];

export function collision(c) {
  for (const p of PIER_POSTS) c.box({ x: p.n - N0, z: p.e - E0, w: POST.across, d: POST.along, deg: RAIL_RY[p.n > N0 ? 0 : 1], y0: p.y - 0.3, y1: p.y + POST.h });
  for (const p of PEDESTALS) {
    const f = frameOf(p);
    // the bronze on the top of the pedestal (the pedestal itself is the bridges layer's)
    c.box({ x: f.x, z: f.z, w: 1.6, d: 2.7, deg: f.ry, y0: f.y, y1: f.y + 3.6 });
  }
}
