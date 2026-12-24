/**
 * Обелиск «Городу-герою Ленинграду» on Vosstaniya Square (1985). Dossier: docs/style/landmarks.md §4.3 (row
 * `vosstaniya-obelisk`): a five-sided granite needle, 36 m [S:O], a bronze wreath round its lower part, bronze
 * high reliefs under it and a gold star on top; base perimeter 49.9 m [M] (the OSM outline, a pentagon with sides
 * of 9.8 to 10.2 m). It answers the Admiralty spire at the other end of Nevsky.
 *
 * As the photographs show it (1996, and KartaView 2016–2026) [E for every size except the height and the outline]:
 * there is no pedestal. A low kerb on the OSM pentagon carries a low granite base about 10 m across whose top slopes
 * up to the shaft; the needle rises straight out of it, splayed at the foot, with chamfered edges; a thick laurel
 * wreath rings it at about a fifth of the height (8 m above the base) and under the wreath a bronze oval in high relief hangs
 * on every face, standing out clearly in the outline; above the wreath the shaft is a little slimmer and runs up
 * to a sharp tip, a small ball and the star (two crossed stars, so that it reads from every side). The granite is a
 * faintly warm grey.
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
/** Kerb on the OSM pentagon and the base with its sloping top: circumradii and heights. */
const KERB = [{ r: 8.5, y: 0.18 }, { r: 8.05, y: 0.36 }];
const BASE = { r0: 5.75, r1: 5.6, y0: 0.36, y1: 1.3, top: 1.65 };
/** The shaft: [height, circumradius of the pentagon]; the wreath covers the step at 9.3 m. */
const FOOT = [[1.6, 2.02], [3.4, 1.82], [6.0, 1.66], [9.3, 1.56]];
const SHAFT = [[9.3, 1.47], [32.2, 0.9]];
const TIP = 34.1;
const WREATH = 9.3;
/** The bronze ovals: middle, half height, half width, how far they stand out. */
const OVAL = { y: 6.35, h: 1.55, w: 0.95, d: 0.62 };
const STAR = { y: 35.45, r: 0.85 };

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
const FLOOD = { needle: 0.32, steps: 0.32 };

function materials(k) {
  const K = k.KIND;
  return {
    steps: k.mat(K.stone, '#7A7570', { flood: FLOOD.steps }),
    needle: k.mat(K.polished, '#837D77', { pattern: k.PATTERN.ashlar, param: 180, flood: FLOOD.needle }),
    bronze: k.mat(K.bronze, '#3A3830'),
    gold: k.M.gold,
  };
}

/** Pentagon of circumradius `r` with its corners cut `c` metres back along both sides (kit order). */
function cutPent(r, c) {
  const P = pent(r), out = [];
  for (let i = 0; i < 5; i++) {
    const a = P[(i + 4) % 5], b = P[i], d = P[(i + 1) % 5];
    for (const q of [a, d]) {
      const l = Math.hypot(q[0] - b[0], q[1] - b[1]);
      out.push([b[0] + ((q[0] - b[0]) * c) / l, b[1] + ((q[1] - b[1]) * c) / l]);
    }
  }
  return out;
}

/** Rings one above the other: `[[y, r], ...]` with chamfered corners. */
function shaft(g, rows, cut) {
  for (let i = 0; i + 1 < rows.length; i++) {
    const [y0, r0] = rows[i], [y1, r1] = rows[i + 1];
    const A = cutPent(r0, cut), B = cutPent(r1, cut);
    for (let j = 0; j < A.length; j++) {
      const n = (j + 1) % A.length;
      g.quad([A[j][0], y0, A[j][1]], [A[n][0], y0, A[n][1]], [B[n][0], y1, B[n][1]], [B[j][0], y1, B[j][1]]);
    }
  }
}

/** The five-sided needle: the splayed foot, the shaft above the wreath, the tip. */
function needle(g, M) {
  g.mat(M.needle);
  shaft(g, g.far ? [FOOT[0], FOOT[3]] : FOOT, 0.16);
  shaft(g, SHAFT, 0.16);
  const [y, r] = SHAFT[1], B = cutPent(r, 0.16);
  for (let i = 0; i < B.length; i++) {
    const a = B[i], b = B[(i + 1) % B.length];
    g.face([[a[0], y, a[1]], [b[0], y, b[1]], [0, TIP, 0]]);
  }
}

/** Apothem of the foot of the needle at the height `y`. */
function faceAt(y) {
  let i = 0;
  while (i < FOOT.length - 2 && y > FOOT[i + 1][0]) i++;
  const [y0, r0] = FOOT[i], [y1, r1] = FOOT[i + 1];
  return (r0 + ((r1 - r0) * (y - y0)) / (y1 - y0)) * Math.cos(36 * DEG);
}

/**
 * A bronze oval on every face under the wreath: a bulging shield in a laurel rim with a pair of figures standing out of
 * it (near); mid and far keep the shield, which carries the outline.
 */
function ovals(g, M) {
  g.mat(M.bronze);
  for (let i = 0; i < 5; i++) {
    g.push().rotY(72 * i).at(0, 0, faceAt(OVAL.y));
    g.ball({ rx: OVAL.w, ry: OVAL.h, rz: OVAL.d * 0.62, y: OVAL.y, segments: g.seg(16, 10, 6), rings: g.seg(8, 5, 4) });
    if (!g.far) {
      const n = g.seg(26, 12), path = [], radii = [];
      for (let j = 0; j < n; j++) {
        const a = (2 * Math.PI * j) / n;
        path.push([OVAL.w * 0.98 * Math.sin(a), OVAL.y + OVAL.h * 0.98 * Math.cos(a), 0.12]);
        radii.push(j % 2 ? 0.2 : 0.14);
      }
      g.tube({ path, radii, closed: true, segments: g.seg(6, 4) });
    }
    if (g.near) {
      g.withLod('mid', () => {
        for (const [x, ry, pose, h] of [[-0.34, 20, 'stand', 2.1], [0.33, -28, 'contrapposto', 2.3]]) {
          g.push().at(x, OVAL.y - 1.2, 0.36).scale(1, 1, 0.8).rotY(ry);
          g.figure({ h, pose, robe: 'short', helmet: x < 0 });
          g.pop();
        }
      });
    }
    g.pop();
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
  // the kerb and the base with its sloping top
  g.mat(M.steps);
  KERB.forEach((s, i) => g.prism({ pts: pent(s.r), y0: i ? KERB[i - 1].y : 0, y1: s.y, bottom: false }));
  shaft(g, [[BASE.y0, BASE.r0], [BASE.y1, BASE.r1], [BASE.top, FOOT[0][1] - 0.02]], 0.25);
  needle(g, M);
  ovals(g, M);
  // the laurel wreath round the shaft
  g.mat(M.bronze);
  laurel(g, FOOT[3][1], 0.3, 0.34, WREATH);
  // the ball and the gold star
  g.mat(M.gold);
  g.ball({ r: 0.2, y: TIP + 0.1, segments: g.seg(10, 6, 4) });
  g.cyl({ r: 0.07, h: STAR.y - STAR.r * 0.5 - TIP, y: TIP, segments: g.seg(8, 5, 3) });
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
  KERB.forEach((s, i) => {
    c.ring(pent(s.r), i ? KERB[i - 1].y : 0, s.y);
    c.floor(pent(s.r), s.y);
  });
  c.ring(pent(BASE.r0), BASE.y0, BASE.y1);
  c.floor(pent(BASE.r0), BASE.y1);
  c.ring(pent(FOOT[0][1]), BASE.y1, TIP);
}
