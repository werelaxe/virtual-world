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
import { fineHorse } from '../../../world/landmark/ext/isaac-admiralty/index.js';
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
 * The four compositions in the group frame: origin = the middle of the pedestal top, +z = where the horse
 * looks (the middle of the bridge), the youth on the +x side. `horse`: place and pose (see the kit's `horse`);
 * `youth`: place, turn, `drop` (how far the figure sinks: kneeling, lying), `roll` (degrees about its own
 * forward axis), pose of the kit's `figure`; `cloth`: where the cloth lies.
 */
const GROUPS = {
  walk: {
    horse: { x: -0.32, z: -0.25, pose: { pitch: 30, FL: [64, -104], FR: [36, -66], HL: [12, -16], HR: [-3, 1], neck: 20 } },
    youth: { x: 0.5, z: 0.62, ry: -22, drop: 0, roll: 0, pose: { base: 'stride', armR: [118, 38, 30], armL: [112, -22, 34], legR: [-20, 10, 4], legL: [26, 22, 4], lean: 4, look: -28, bow: -14 } },
    cloth: 'back',
  },
  haul: {
    horse: { x: -0.3, z: -0.55, pose: { pitch: 47, FL: [80, -118], FR: [54, -98], HL: [14, -18], HR: [-5, 2], neck: 34 } },
    youth: { x: 0.42, z: 1.12, ry: 205, drop: 0.04, roll: 0, pose: { base: 'stand', armR: [104, 8, 14], armL: [98, 22, 22], legR: [26, 10, 15], legL: [-26, 16, 13], lean: -16, twist: -8, look: 8, bow: -18 } },
    cloth: 'ground',
  },
  thrown: {
    horse: { x: -0.2, z: -0.7, pose: { pitch: 44, FL: [70, -112], FR: [40, -86], HL: [12, -16], HR: [-6, 2], neck: 24 } },
    youth: { x: 0.36, z: 0.95, ry: 160, drop: 0.43, roll: 16, pose: { base: 'stand', armR: [150, 18, 16], armL: [-34, 30, 8], legR: [88, 4, 10], legL: [118, -100, 14], lean: -40, look: -16, bow: -24 } },
    cloth: 'ground',
  },
  kneel: {
    horse: { x: -0.25, z: -0.5, pose: { pitch: 18, FL: [52, -88], FR: [14, -22], HL: [6, -8], HR: [-6, 2], neck: -4 } },
    youth: { x: 0.48, z: 0.98, ry: 208, drop: 0.235, roll: 0, pose: { base: 'stand', armR: [86, 10, 30], armL: [80, 28, 38], legR: [86, -86, 8], legL: [-6, 94, 6], lean: -6, look: 4, bow: -12 } },
    cloth: 'back',
  },
};

/**
 * Where the bit of `fineHorse` is (the horse's frame: standing on the origin, facing +z), so that the reins
 * meet the mouth. Mirrors the construction of the neck and head in `fineHorse`.
 */
function mouthOf(h, P) {
  const hipY = h * 0.66, hipZ = -h * 0.36;
  const nk = (P.neck || 0) * DEG;
  const n1y = h * (1.2 + 0.04 * Math.sin(nk)) - hipY, n1z = h * (0.6 + 0.06 * Math.sin(nk)) - hipZ;
  const a0y = n1y + h * 0.03, a0z = n1z - h * 0.01;
  const my = a0y + 0.82 * (-h * 0.27) - h * 0.02, mz = a0z + 0.82 * (h * 0.22);
  const p = (P.pitch || 0) * DEG;
  return [0, hipY + Math.cos(p) * my + Math.sin(p) * mz, hipZ - Math.sin(p) * my + Math.cos(p) * mz];
}

/**
 * The hoof soles of the front legs of `fineHorse` (pitched hip frame), with their direction, for horseshoes.
 * Mirrors the leg construction in `fineHorse`.
 */
function frontSoles(h, P) {
  const pr = (P.pitch || 0) * DEG;
  const dirAt = (a) => [0, -Math.cos(a - pr), Math.sin(a - pr)];
  const out = [];
  for (const [x, A] of [[-h * 0.1, P.FR], [h * 0.1, P.FL]]) {
    const p0 = [x, h * 0.62 - h * 0.66, h * 0.3 + h * 0.36];
    const d1 = dirAt(A[0] * DEG), d2 = dirAt((A[0] + A[1]) * DEG);
    const end = [x, p0[1] + d1[1] * h * 0.3 + d2[1] * h * 0.26, p0[2] + d1[2] * h * 0.3 + d2[2] * h * 0.26];
    out.push({ p: [x, end[1] + d2[1] * h * 0.067, end[2] + d2[2] * h * 0.067], d: d2 });
  }
  return out;
}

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

/** Body of `fineHorse` round its back (z, centre y, half width, half height; in h, horse frame). */
const BACK = [[-0.2, 0.755, 0.19, 0.215], [-0.04, 0.745, 0.2, 0.225], [0.12, 0.755, 0.205, 0.23], [0.26, 0.785, 0.185, 0.225]];

/**
 * The cloth thrown over the horse's back (pitched hip frame of `fineHorse`): it follows the barrel over the top
 * and falls in two flaps down the flanks.
 */
function backCloth(g, h, seed) {
  const cols = g.near ? 12 : 6;
  const e = 2 / 2.3; // the superellipse of the body sections
  const rows = [];
  for (let i = 0; i < BACK.length; i++) {
    const [z, yc, rx, ry] = BACK[i];
    const row = [];
    for (let j = 0; j <= cols; j++) {
      const s = (j / cols) * 2 - 1;
      const a = (Math.max(-1, Math.min(1, s / 0.62)) * 82) * DEG;
      const sx = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e), sy = Math.pow(Math.abs(Math.cos(a)), e);
      const off = h * 0.018;
      let x = sx * (rx * h + off), y = yc * h + sy * (ry * h + off);
      const flap = Math.max(0, Math.abs(s) - 0.62) / 0.38; // 0 on the back, 1 at the hem
      const wob = (hash01(seed + i, j) - 0.5) * h * 0.025;
      x += Math.sign(s) * flap * h * 0.02 + (flap ? wob * 0.5 : 0);
      y -= flap * h * 0.2 + (flap ? Math.abs(wob) : 0);
      row.push([x, y - h * 0.66, z * h + h * 0.36 + flap * wob]);
    }
    rows.push(row);
  }
  sheet(g, rows);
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

/** A horseshoe on the sole `s` (pitched hip frame), near level only. */
function shoe(g, s, h) {
  g.push().at(s.p[0], s.p[1], s.p[2]).aim(s.d[0], s.d[1], s.d[2]);
  const r = h * 0.007;
  const prof = [];
  for (let i = 0; i <= 4; i++) {
    const t = (-90 + 45 * i) * DEG;
    prof.push([h * 0.04 + r * Math.cos(t), r * Math.sin(t)]);
  }
  g.lathe({ profile: prof, segments: 10, sweep: 250, start: -35 });
  g.pop();
}

/** Noseband, browband and cheek straps of the bridle (pitched hip frame of `fineHorse`). */
function bridle(g, h, P, M) {
  const hipY = h * 0.66, hipZ = -h * 0.36;
  const nk = (P.neck || 0) * DEG;
  const n1 = [h * (1.2 + 0.04 * Math.sin(nk)) - hipY, h * (0.6 + 0.06 * Math.sin(nk)) - hipZ];
  const a0 = [n1[0] + h * 0.03, n1[1] - h * 0.01];
  const d = [-h * 0.27, h * 0.22];
  const at = (t) => [0, a0[0] + d[0] * t, a0[1] + d[1] * t];
  const len = Math.hypot(d[0], d[1]);
  g.mat(M.bronzeDark);
  for (const [t, R, rr] of [[0.12, 0.075, 0.009], [0.72, 0.06, 0.01]]) {
    const p = at(t);
    g.push().at(p[0], p[1], p[2]).aim(0, d[0] / len, d[1] / len);
    g.torus({ R: R * h, r: rr * h, tube: 4, segments: 12 });
    g.pop();
  }
  // cheek straps down both sides of the face from the browband to the noseband
  for (const s of [-1, 1]) {
    const p0 = at(0.12), p1 = at(0.72);
    g.tube({ path: [[s * h * 0.07, p0[1], p0[2]], [s * h * 0.06, p1[1], p1[2]]], r: h * 0.008, segments: 4 });
  }
}

/**
 * One group on its pedestal top (the current frame: origin on the top, +z where the horse looks).
 * @param {Object} g @param {{kind: string, shod: boolean, seed: number}} o @param {Object} M materials
 */
function tamer(g, o, M) {
  const G = GROUPS[o.kind];
  const h = HORSE_H, H = YOUTH_H;
  const mG = g.m;
  g.mat(M.bronze);
  // the horse
  const P = G.horse.pose;
  g.push().at(G.horse.x, 0, G.horse.z);
  if (g.near) fineHorse(g, { h, pose: P });
  else g.horse({ h, pose: P });
  const mouth = g.local(g.point(...mouthOf(h, P)), mG);
  if (!g.far && G.cloth === 'back') {
    g.push().at(0, h * 0.66, -h * 0.36).rotX(-P.pitch);
    backCloth(g, h, o.seed);
    g.pop();
  }
  if (g.near && o.shod) {
    g.push().at(0, h * 0.66, -h * 0.36).rotX(-P.pitch);
    for (const s of frontSoles(h, P)) shoe(g, s, h);
    g.pop();
  }
  // the bridle: the noseband and the browband round the head (near)
  if (g.near) {
    g.push().at(0, h * 0.66, -h * 0.36).rotX(-P.pitch);
    bridle(g, h, P, M);
    g.pop();
  }
  g.pop();
  // the youth
  const Y = G.youth;
  g.push().at(Y.x, 0, Y.z).rotY(Y.ry);
  if (Y.roll) g.rotZ(Y.roll);
  if (Y.drop) g.at(0, -Y.drop * H, 0);
  // Klodt's youths are athletes: a broader, deeper build than the kit's figure
  g.scale(1.16, 1, 1.12);
  const f = g.figure({ h: H, pose: Y.pose, robe: 'none' });
  const hr = g.local(g.point(...f.handR), mG), hl = g.local(g.point(...f.handL), mG);
  g.pop();
  if (G.cloth === 'ground' && g.near) {
    // under the fallen youth; behind the youth who hauls, where it slid off the horse
    const at = o.kind === 'thrown' ? [Y.x - 0.15, Y.z - 0.25] : [0.55, -1.2];
    groundCloth(g, at[0], at[1], 0.5, o.seed);
  }
  // the reins: from the bit on both sides of the mouth to the hands, with a little sag (near: thin at a distance)
  if (g.near) {
    g.mat(M.bronzeDark);
    for (const [hand, sx] of [[hr, -1], [hl, 1]]) {
      const a = [mouth[0] + sx * h * 0.045, mouth[1], mouth[2]];
      const mid = [(a[0] + hand[0]) / 2, (a[1] + hand[1]) / 2 - 0.08, (a[2] + hand[2]) / 2];
      g.tube({ path: [a, mid, hand], r: 0.018, segments: 5 });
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
    g.cyl({ r, r2: r * 0.7, h: 0.012, segments: 6 });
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
    bronze: k.mat(k.KIND.bronze, '#3B3A33'),
    bronzeDark: k.mat(k.KIND.bronze, '#2E2D27'),
    scar: k.mat(k.KIND.stone, '#5E4B47'),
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
