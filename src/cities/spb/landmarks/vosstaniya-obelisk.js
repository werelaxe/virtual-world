/**
 * Обелиск «Городу-герою Ленинграду» on Vosstaniya Square (1985). Dossier: docs/style/landmarks.md §4.3 (row
 * `vosstaniya-obelisk`): a five-sided grey granite needle, 36 m [S:O], a bronze wreath belt at its foot, bronze
 * reliefs on the base and a gold star on top; base perimeter 49.9 m [M] (the OSM outline, a pentagon with sides
 * of 9.8 to 10.2 m). It answers the Admiralty spire at the other end of Nevsky.
 *
 * Block-out [E for every level and size except the height and the base]: three granite steps on the OSM
 * pentagon, a pedestal with a bronze relief on each face, the laurel wreath round the foot of the needle, the
 * tapering five-sided needle, a small pyramidion and the star (two crossed stars, so that it reads from every
 * side).
 *
 * Local frame: origin = the centroid of the OSM pentagon on the pavement, facing 175.7: +z = out of the face
 * that looks towards the station (the faces look 31.8°, 103.5°, 175.7°, 248.7°, 320.2°).
 *
 * The model also carries the rooftop letters «ГОРОД-ГЕРОЙ ЛЕНИНГРАД» on the Oktyabrskaya Hotel (dossier §3.24,
 * "Vosstaniya Square"): the hotel is a generic OSM building (-1598177, wall top 23.5 m = 27.6 − roof 4.1 [S:O]);
 * the letters stand on an iron frame 2 m behind the middle of its 96 m front on the square, so they read from
 * the square and from Nevsky. Letter height 2.4 m and the gilt colour are [E].
 */
import { kitOrder } from '../../../world/landmark/ext/nevsky/common.js';
import { toLocal } from '../../../world/landmark/frame.js';

export const meta = {
  id: 'vosstaniya-obelisk',
  name: 'Обелиск «Городу-герою Ленинграду»',
  replaces: [1214651508],
  at: { e: 2570.641, n: -900.465 },
  facing: 175.7,
  ground: 'curb',
  radius: 100, // the hotel letters stand 80 m away
  height: 36.3,
  flood: { color: '#FFF1E0', strength: 1.2 },
  studio: { detail: [0, 5, 0, 14, 20, 10] },
};

const DEG = Math.PI / 180;
const STEPS = [8.5, 8.1, 7.7]; // circumradius of each step, 0.45 m high
const STEP_H = 0.45;
const PED = { r: 4.4, y0: 3 * STEP_H, y1: 5.6 };
const NEEDLE = { r0: 2.2, r1: 0.95, y0: 5.6, y1: 33.9 };
const STAR = { y: 35.5, r: 0.9 };

/** Pentagon of circumradius r, kit order, a face normal on +z. */
function pent(r) {
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const a = (36 + 72 * i) * DEG;
    pts.push([r * Math.sin(a), r * Math.cos(a)]);
  }
  return kitOrder(pts);
}

/**
 * Night (life.md §10.2): the needle is grey granite and must read a step darker than the pale plaster of the
 * station and the hotel round the square, not white. Under the full floodlight weight it rose to the soft cap of
 * the plaster walls (luma 0.70 against 0.68 for the station); the granite takes about a third of it (the gilded
 * star keeps the kit's spot). [E], tuned on the night pictures.
 */
const FLOOD = { needle: 0.3, granite: 0.38, steps: 0.32 };

function materials(k) {
  const K = k.KIND;
  return {
    granite: k.mat(K.polished, '#7B7E80', { pattern: k.PATTERN.ashlar, param: 60, flood: FLOOD.granite }),
    steps: k.mat(K.stone, '#6E7173', { flood: FLOOD.steps }),
    needle: k.mat(K.polished, '#868A8C', { pattern: k.PATTERN.ashlar, param: 180, flood: FLOOD.needle }),
    bronze: k.mat(K.bronze, '#4A4433'),
    gold: k.M.gold,
  };
}

/** The tapering five-sided needle from y0 (circumradius r0) to y1 (r1), and the pyramidion. */
function needle(g, M) {
  g.mat(M.needle);
  const A = pent(NEEDLE.r0), B = pent(NEEDLE.r1);
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5;
    g.quad([A[i][0], NEEDLE.y0, A[i][1]], [A[j][0], NEEDLE.y0, A[j][1]], [B[j][0], NEEDLE.y1, B[j][1]], [B[i][0], NEEDLE.y1, B[i][1]]);
  }
  const apex = NEEDLE.y1 + 1.0;
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5;
    g.face([[B[i][0], NEEDLE.y1, B[i][1]], [B[j][0], NEEDLE.y1, B[j][1]], [0, apex, 0]]);
  }
}

/** A five-pointed star in the x-y plane, `t` thick, centred on (0, y). */
function star(g, y, r, t) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * 36) * DEG;
    const rr = i % 2 ? r * 0.42 : r;
    pts.push([rr * Math.sin(a), y + rr * Math.cos(a)]);
  }
  g.extrude({ pts, z0: -t / 2, z1: t / 2 });
}

/**
 * A laurel garland lying round the five-sided needle of circumradius `r`, `gap` metres off its faces with
 * rounded corners, `t` thick, its axis at height `y`. Alternating fat and thin rings read as bunches of leaves.
 */
function laurel(g, r, gap, t, y) {
  const P = pent(r);
  const nE = g.seg(9, 4, 1), nC = g.seg(3, 2, 1);
  const path = [], radii = [];
  for (let i = 0; i < 5; i++) {
    const a = P[i], b = P[(i + 1) % 5], c = P[(i + 2) % 5];
    // outward normals of edges a-b and b-c (kit order: outside on the right of the walk)
    const n1 = norm(b[1] - a[1], -(b[0] - a[0])), n2 = norm(c[1] - b[1], -(c[0] - b[0]));
    const s1 = Math.sign(n1[0] * a[0] + n1[1] * a[1]) || 1, s2 = Math.sign(n2[0] * b[0] + n2[1] * b[1]) || 1;
    const m1 = [n1[0] * s1, n1[1] * s1], m2 = [n2[0] * s2, n2[1] * s2];
    for (let j = 1; j < nE; j++) {
      const f = j / nE;
      path.push([a[0] + (b[0] - a[0]) * f + m1[0] * gap, y, a[1] + (b[1] - a[1]) * f + m1[1] * gap]);
    }
    const a1 = Math.atan2(m1[1], m1[0]);
    let a2 = Math.atan2(m2[1], m2[0]);
    while (a2 - a1 > Math.PI) a2 -= 2 * Math.PI;
    while (a1 - a2 > Math.PI) a2 += 2 * Math.PI;
    for (let j = 0; j <= nC; j++) {
      const ang = a1 + (a2 - a1) * (j / nC);
      path.push([b[0] + Math.cos(ang) * gap, y, b[1] + Math.sin(ang) * gap]);
    }
  }
  for (let i = 0; i < path.length; i++) radii.push(t * (g.far ? 1 : i % 2 ? 1.2 : 0.8));
  g.tube({ path, radii, closed: true, segments: g.seg(6, 4, 3) });
}

function norm(x, z) {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  // the steps
  g.mat(M.steps);
  STEPS.forEach((r, i) => g.prism({ pts: pent(r), y0: i * STEP_H, y1: (i + 1) * STEP_H, bottom: false }));
  // the pedestal with a plinth and a cornice
  g.mat(M.granite);
  g.prism({ pts: pent(PED.r + 0.25), y0: PED.y0, y1: PED.y0 + 0.4, bottom: false });
  g.prism({ pts: pent(PED.r), y0: PED.y0 + 0.4, y1: PED.y1 - 0.45, bottom: false });
  g.prism({ pts: pent(PED.r + 0.3), y0: PED.y1 - 0.45, y1: PED.y1, bottom: false });
  // bronze reliefs on the five faces of the pedestal
  if (!g.far) {
    const P = pent(PED.r);
    for (let i = 0; i < 5; i++) {
      const a = P[i], b = P[(i + 1) % 5];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      g.push().at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2).rotY(Math.atan2(-dz, dx) / DEG);
      g.relief({ w: len - 1.0, h: 2.6, x: 0, y: PED.y0 + 0.75, z: 0, mat: M.bronze, figures: 4, seed: 11 + i * 7, frame: 0.1 });
      g.pop();
    }
  }
  needle(g, M);
  // the laurel wreath round the foot of the needle, lying on the pedestal
  g.mat(M.bronze);
  laurel(g, NEEDLE.r0, 0.32, 0.3, PED.y1 + 0.24);
  // the gold star
  g.mat(M.gold);
  g.cyl({ r: 0.12, h: STAR.y - STAR.r - NEEDLE.y1 - 0.6, y: NEEDLE.y1 + 0.85, segments: g.seg(8, 5, 3) });
  for (const ry of [0, 90]) {
    g.push().rotY(ry);
    star(g, STAR.y, STAR.r, 0.22);
    g.pop();
  }
  hotelLetters(g, k, env);
  return g;
}

/** The front of the Oktyabrskaya Hotel on the square, planar (e, n), left to right seen from the square. */
const HOTEL_FRONT = [[2569.03, -818.86], [2646.53, -875.46]];
const HOTEL_WALL = 23.5;

function hotelLetters(g, k, env) {
  if (g.far || !env.frame) return;
  const a = toLocal(env.frame, HOTEL_FRONT[0][0], HOTEL_FRONT[0][1]);
  const b = toLocal(env.frame, HOTEL_FRONT[1][0], HOTEL_FRONT[1][1]);
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  // outward normal: towards the obelisk
  let nx = -dz / len, nz = dx / len;
  const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  if (nx * -mx + nz * -mz < 0) { nx = -nx; nz = -nz; }
  const back = 2.0, w = 42, h = 2.4, y0 = HOTEL_WALL + 1.6;
  g.push().at(mx - nx * back, 0, mz - nz * back).rotY(Math.atan2(nx, nz) / DEG);
  // the iron frame: posts down into the roof, a rail under the letters
  g.mat(k.mat(k.KIND.iron, '#2E3030'));
  if (g.near) for (let i = 0; i <= 14; i++) g.box({ w: 0.12, h: y0 - HOTEL_WALL + 0.5, d: 0.12, x: -w / 2 + (i * w) / 14, y: HOTEL_WALL - 0.5, z: -0.15 });
  g.box({ w: w + 0.4, h: 0.16, d: 0.16, y: y0 - 0.2, z: -0.15 });
  g.text({ text: 'ГОРОД-ГЕРОЙ ЛЕНИНГРАД', h, w, x: 0, y: y0, z: 0, mat: k.M.gold, font: 'sans', bold: true, spacing: 0.04 });
  g.pop();
}

export function collision(c) {
  STEPS.forEach((r, i) => {
    c.ring(pent(r), i * STEP_H, (i + 1) * STEP_H);
    c.floor(pent(r), (i + 1) * STEP_H);
  });
  c.ring(pent(PED.r + 0.25), PED.y0, NEEDLE.y1);
}
