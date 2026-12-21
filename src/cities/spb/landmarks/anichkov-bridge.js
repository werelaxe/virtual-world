/**
 * Аничков мост: the four "Horse Tamers" (Конные группы, P. K. Klodt, 1841–1850). Dossier:
 * docs/style/landmarks.md §3.23.
 *
 * The bridge itself (pink granite vaults, deck, piers, the cast-iron railing `RAIL.ANI` and the four granite
 * pedestals `POST.PED_HORSE`, 4.0 × 2.4 m, 2.6 m high) is drawn by the bridges layer (src/world/bridges/). This
 * model only puts the bronze groups on the tops of those pedestals, so it replaces no OSM building.
 *
 * Where the pedestals are: the bridges layer publishes them at run time as `ctx.world.bridges.anchors
 * ('horse-tamer')`, but a model is built in a worker without the bridges, so the four anchors are written below
 * as the bridges builder computes them from the bake (`buildBridges` on the tiles of the bridge; the check in
 * tests/anichkov.test.js fails if the pedestals move). They stand 4 to 7 m off the OSM statue nodes of the
 * dossier (the eastern pair most), because the bridges layer puts them at the ends of its railings.
 *
 * Local frame: origin = the middle of the four pedestals on the roadway level (ground 'road', so local y = world
 * y), facing 90: +z = east, +x = north.
 *
 * Which way the groups face is not verified (dossier). The town legend (the shod eastern horses "look towards
 * the Admiralty", the unshod western ones towards the forges of Liteyny) has all four turned towards the middle
 * of the bridge; that reading is followed. Each youth is drawn on the side of his horse that faces the roadway.
 *
 * Groups (corner, the order of making), poses from the dossier's table:
 * - NW "Horse with a walking youth": the horse rears, the youth strides beside it holding the bridle short;
 * - SW "Youth taking the horse by the bridle": the horse rears higher, head thrown back; the youth, feet braced
 *   wide, hauls on the rein with his whole weight;
 * - SE "Youth thrown down by the horse": the youth on the ground on one hip, one arm propping him, the other
 *   still gripping the rein; the horse towers over him;
 * - NE "Youth reining in the horse": the youth kneels on one knee holding the rein with both hands.
 * The eastern horses (1850) are shod, the western ones (1841) are not. Dark bronze `#3B3A33`, horse ≈ 1.25 ×
 * life (2.0 m at the withers), group ≈ 3.4 m. The bronze plaque about the 1941 shell (1972) on the NW pedestal is
 * drawn without its text: the wording is not verified.
 */
import { klodtHorse, athlete, horseSection } from '../../../world/landmark/ext/nevsky/sculpt.js';
import { hash01 } from '../../../world/landmark/ext/nevsky/russian.js';

const DEG = Math.PI / 180;

/**
 * The pedestal tops of the bridges layer: planar metres, world y of the top, azimuth (degrees from north,
 * clockwise) of the bridge axis pointing away from the middle of the bridge.
 */
export const PEDESTALS = Object.freeze([
  { corner: 'NW', e: 1517.06, n: -616.224, y: 2.752, away: -75.7 },
  { corner: 'NE', e: 1573.475, n: -628.832, y: 2.751, away: 101.97 },
  { corner: 'SW', e: 1513.883, n: -654.539, y: 2.954, away: -75.75 },
  { corner: 'SE', e: 1562.552, n: -669.934, y: 2.753, away: 107.12 },
]);
/** The pedestal size of the bridges layer (src/world/embankments/rules.js `PEDESTALS[POST.PED_HORSE]`). */
const PED = { top: 2.6, along: 4.0, across: 2.4 };

const E0 = 1541.7425, N0 = -642.382;

/**
 * Planar (e, n) of the OSM `artwork=statue` nodes of the four groups (NW walking, SE thrown, SW taking the bridle,
 * NE reining in): the props layer would draw a generic statue on each.
 */
const OSM_STATUES = [[1521.0, -617.9], [1556.0, -666.8], [1511.2, -656.1], [1567.4, -628.5]];

export const meta = {
  id: 'anichkov-bridge',
  name: 'Аничков мост',
  replaces: [],
  at: { e: E0, n: N0 },
  facing: 90,
  ground: 'road',
  radius: 36,
  height: 7,
  clear: [
    ...PEDESTALS.map((p) => ({ x: p.n - N0, z: p.e - E0, r: 2.8, props: true })),
    // the OSM statue nodes, 4 to 7.5 m off the pedestals: their generic statue props go too
    ...OSM_STATUES.map(([e, n]) => ({ x: n - N0, z: e - E0, r: 1.2, props: ['artwork'] })),
  ],
  flood: { color: '#FFE4C0', strength: 0.75 },
  studio: { detail: [26.2, 4.6, -24.7, 9, 150, 8] },
};

/** Which group stands where, and whether the youth is on the group's +x side (towards the roadway). */
const CORNERS = {
  NW: { kind: 'walk', shod: false },
  SW: { kind: 'haul', shod: false },
  SE: { kind: 'thrown', shod: true },
  NE: { kind: 'kneel', shod: true },
};

const HORSE_H = 2.0; // at the withers
const YOUTH_H = 2.2;

/**
 * The four compositions in the group frame: origin = the middle of the pedestal top, +z = where the horse looks
 * (the middle of the bridge), the youth on the +x side. `horse`: where the horse stands and its pose (see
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

/** The bronze plaque (1972) and the shell scars on the north-west pedestal, on its roadway face (near). */
function shellScars(g, M, side) {
  const x = side * (PED.across / 2 - 0.12 + 0.012);
  g.push().at(x, 0, 0).rotY(side * 90);
  // the plaque: a raised frame and a field (its text is not verified, so it is not written)
  g.mat(M.bronze);
  g.box({ w: 0.62, h: 0.42, d: 0.02, x: 0, y: -1.5, z: 0.01 });
  g.mat(M.bronzeDark);
  for (let i = 0; i < 4; i++) g.box({ w: i === 0 ? 0.44 : 0.5, h: 0.025, d: 0.01, x: 0, y: -1.2 - i * 0.07, z: 0.025 });
  // the scars: chips knocked out of the granite round the plaque
  g.mat(M.scar);
  const pts = [[-0.62, -0.95], [-0.35, -0.72], [0.48, -0.86], [0.7, -1.2], [-0.78, -1.55], [0.55, -1.75], [-0.2, -1.9], [0.15, -0.66]];
  for (let i = 0; i < pts.length; i++) {
    const r = 0.035 + hash01(i, 19) * 0.05;
    g.push().at(pts[i][0], pts[i][1], 0.004).rotX(90);
    g.cyl({ r, r2: r * 0.7, h: 0.005, segments: 6 });
    g.pop();
  }
  g.pop();
}

/** Stand-in pedestals for the studio, where the bridges layer is absent (never drawn in the city). */
function studioPedestal(g, M) {
  const a = PED.along / 2, c = PED.across / 2, t = PED.top;
  g.mat(M.granite);
  g.box({ w: PED.across, h: 0.3, d: PED.along, y: -t });
  g.box({ w: PED.across - 0.24, h: t - 0.52, d: PED.along - 0.24, y: -t + 0.3 });
  g.box({ w: PED.across - 0.1, h: 0.12, d: PED.along - 0.1, y: -0.22 });
  g.box({ w: c * 2, h: 0.1, d: a * 2, y: -0.1 });
}

function materials(k) {
  return {
    // Klodt's bronze: dark brown with a green patina in the hollows, dull, not polished metal; as near-black
    // metal (`#3B3A33`) the groups read as black cut-outs [E]
    bronze: k.mat(k.KIND.patina, '#4A463A'),
    bronzeDark: k.mat(k.KIND.patina, '#3A372E'),
    scar: k.mat(k.KIND.stone, "#4A3C39"),
    granite: k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 1 }),
  };
}

/** Group frame of a pedestal in the model frame: position and the turn `rotY` (degrees). */
function frameOf(p) {
  const A = p.away + 180; // where the horse looks
  return { x: p.n - N0, y: p.y, z: p.e - E0, ry: 90 - A, side: sideOf(p) };
}

/** +1 when the group's +x side (azimuth `A − 90`) faces the roadway of Nevsky, −1 when the youth goes on −x. */
function sideOf(p) {
  const north = p.corner[0] === 'N';
  const A = p.away + 180;
  const xAz = (((A - 90) % 360) + 360) % 360; // azimuth of the group's +x
  const xPointsNorth = Math.cos(xAz * DEG) > 0;
  // the roadway is south of the northern pedestals and north of the southern ones
  return xPointsNorth === north ? -1 : 1;
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  for (let i = 0; i < PEDESTALS.length; i++) {
    const p = PEDESTALS[i];
    const f = frameOf(p);
    const c = CORNERS[p.corner];
    g.push().at(f.x, f.y, f.z).rotY(f.ry);
    if (env.studio) g.with(() => studioPedestal(g, M));
    if (g.near && p.corner === 'NW') shellScars(g, M, f.side);
    if (f.side < 0) g.mirrorX();
    tamer(g, { kind: c.kind, shod: c.shod, seed: 17 + i * 31 }, M);
    g.pop();
  }
  return g;
}

export function collision(c) {
  for (const p of PEDESTALS) {
    const f = frameOf(p);
    // the bronze on the top of the pedestal (the pedestal itself is the bridges layer's)
    c.box({ x: f.x, z: f.z, w: 1.7, d: 3.0, deg: f.ry, y0: f.y, y1: f.y + 3.2 });
  }
}
