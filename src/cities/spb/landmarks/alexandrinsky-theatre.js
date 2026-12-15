/**
 * Александринский театр (Carlo Rossi, Empire, opened 1832), the theatre behind the Catherine garden on Nevsky.
 * Dossier: docs/style/landmarks.md §4.3 (P1).
 *
 * The OSM outline (`28893849`, 76.9 x 42.7 m, h 20.9) is the main block with a shallow projection 32.2 m long
 * in the middle of each side. The model follows it [M]: a rusticated ground floor with arched openings all
 * round; on the main front (facing 13° across the garden to Nevsky) a deep loggia with **six Corinthian
 * columns** through the two upper storeys, a niche with a muse at each side of it; on each side projection
 * an eight-column loggia; one entablature round the whole building whose frieze carries garlands and theatre
 * masks on the fronts; an attic over the front loggia with **Apollo's chariot and four horses** (S. Pimenov)
 * [K]. Wall `#ECD27C`, columns, trim and muses white [dossier]. The chariot is hammered copper and reads dark
 * from the square (the dossier's "sculpture white" is read as the muses and the frieze). Heights are
 * estimates [E] fitted to the OSM eaves (20.9 m): ground floor 6.8 m, columns 10.6 m, entablature 2.7 m.
 *
 * Local frame: origin = the middle of the main block on the pavement, facing 13.4: +z = out of the main front
 * towards Nevsky, +x = west (towards Sadovaya St), −x = east (towards the Anichkov garden).
 */

export const meta = {
  id: 'alexandrinsky-theatre',
  name: 'Александринский театр',
  replaces: [28893849],
  at: { e: 1138.11, n: -805.64 },
  facing: 13.4,
  ground: 'curb',
  radius: 46,
  height: 31,
  flood: { color: '#FFE6C4', strength: 0.75 },
  studio: { detail: [0, 17, 36, 34, 25, 8] },
};

/** Half width and half depth of the main block, the side projections [M]. */
const W = 21.33, D = 38.45, P = 28.08, PZ0 = -15.68, PZ1 = 16.52;
/** Heights [E]. */
const G = 6.8; // top of the rusticated ground floor = floor of the loggias
const COL_H = 10.6, COL_D = 1.06;
const ENT_Y = 18.2, ENT_H = 2.7, EAVES = ENT_Y + ENT_H; // 20.9 = the OSM height
/** Withers height of the chariot horses [E]: the group spans about a third of the loggia. */
const QH = 3.3;
/** Front loggia: the opening between the side sections, the recess, the column axes. */
const LOG = { half: 11.9, recess: 3.4, axis: 0.7 };

/** The whole outline, kit order (left to right seen from outside), from the front left corner. */
const RING = [
  [-W, D], [W, D], [W, PZ1], [P, PZ1], [P, PZ0], [W, PZ0], [W, -D], [-W, -D], [-W, PZ0], [-P, PZ0], [-P, PZ1], [-W, PZ1],
];

function materials(k) {
  const K = k.KIND;
  return {
    wall: k.mat(K.plaster, '#ECD27C'),
    rustic: k.mat(K.plaster, '#E8CC72', { pattern: k.PATTERN.rustic, param: 48 }),
    plain: k.mat(K.plaster, '#E6CD7C', { pattern: k.PATTERN.windows, param: 6 * 16 + 9 }),
    trim: k.mat(K.plaster, '#F4F1E8'),
    col: k.mat(K.plaster, '#F2EFE6'),
    stucco: k.mat(K.stone, '#EEEBE3'),
    ceiling: k.mat(K.plaster, '#E9E3D0', { pattern: k.PATTERN.coffers, param: 12 }),
    floor: k.mat(K.stone, '#9A958F', { pattern: k.PATTERN.ashlar, param: 60 }),
    granite: k.mat(K.stone, '#8E8780', { pattern: k.PATTERN.ashlar, param: 45 }),
    roof: k.mat(K.roof, '#6C7377', { pattern: k.PATTERN.seams, param: 55 }),
    copper: k.mat(K.bronze, '#3C4038'),
    door: k.mat(K.wood, '#5A3E2A', { pattern: k.PATTERN.planks, param: 14 }),
  };
}

/** Run `fn` in the frame of a wall from `a` to `b` (plan points, kit order): x along it, z out of it. */
function onWall(g, a, b, fn) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
  fn(Math.hypot(dx, dz));
  g.pop();
}

/** Upper storeys of a plain stretch of wall (sides, back, returns): two rows of windows. */
function upperWall(g, M, path, bay = 4.3) {
  g.mat(M.wall);
  g.facade({
    path,
    y: G,
    bay,
    margin: 0.6,
    storeys: [
      { h: 6.4, mat: M.wall, window: { w: 1.75, h: 3.5, sill: 1.1, surround: 'architrave', pediment: 'triangle', bars: [2, 3], lit: 0.35 } },
      { h: ENT_Y - G - 6.4, mat: M.wall, window: { w: 1.6, h: 2.3, sill: 1.0, surround: 'band', bars: [2, 2], lit: 0.3 } },
    ],
    trimMat: M.trim,
  });
}

/**
 * A loggia in the frame of its wall (wall plane z = 0 from x = 0 to `len`, facing +z): solid end piers, the
 * opening from `e0` to `e1` with a recessed wall of doors and windows, its floor and coffered ceiling, and a
 * row of `n` Corinthian columns on the outer plane. `piers: false` leaves the end piers to the caller.
 */
function loggia(g, k, M, len, e0, e1, n, piers = true) {
  const r = LOG.recess, top = ENT_Y;
  // piers at both ends (unless the caller draws them), and the returns into the recess
  g.mat(M.wall);
  if (piers) for (const [x0, x1] of [[0, e0], [e1, len]]) if (x1 - x0 > 0.05) {
    g.quad([x0, G, 0], [x1, G, 0], [x1, top, 0], [x0, top, 0]);
  }
  g.quad([e0, G, 0], [e0, G, -r], [e0, top, -r], [e0, top, 0]);
  g.quad([e1, G, -r], [e1, G, 0], [e1, top, 0], [e1, top, -r]);
  // the recessed wall: tall arched doors onto the loggia, small windows above
  g.facade({
    path: [[e0, -r], [e1, -r]],
    y: G,
    bay: (e1 - e0) / Math.max(1, n - 1),
    margin: (e1 - e0) / Math.max(1, n - 1) / 2 - 0.01,
    segments: { 0: { bays: n - 1 } },
    storeys: [
      { h: 6.4, mat: M.wall, window: { w: 1.9, h: 4.4, sill: 0.15, head: 'round', surround: 'band', keystone: true, bars: [2, 4], lit: 0.45 } },
      { h: top - G - 6.4, mat: M.wall, window: { w: 1.7, h: 2.2, sill: 1.0, surround: 'band', bars: [2, 2], lit: 0.35 } },
    ],
    trimMat: M.trim,
  });
  // floor and ceiling of the loggia
  g.mat(M.floor);
  g.quad([e0, G + 0.02, 0], [e1, G + 0.02, 0], [e1, G + 0.02, -r], [e0, G + 0.02, -r]);
  g.mat(M.ceiling);
  g.quad([e0, top, -r], [e1, top, -r], [e1, top, 0], [e0, top, 0]);
  // the columns: a low plinth course, then the order
  const inset = (e1 - e0) / (2 * n);
  g.mat(M.col);
  const c = g.colonnade({
    path: [[e0 + inset, -LOG.axis], [e1 - inset, -LOG.axis]],
    n,
    inset: 0,
    order: 'corinthian',
    h: COL_H,
    d: COL_D,
    y: G + 0.3,
    fluted: false,
    mat: M.col,
    entablature: false,
  });
  g.mat(M.trim);
  g.box({ w: e1 - e0, h: 0.3, d: 1.5, x: (e0 + e1) / 2, y: G, z: -LOG.axis });
  return c;
}

/** Garlands and masks on the frieze from x = 0 to `len` of a wall frame (z = 0 is the wall), near only. */
function friezeDecor(g, M, len, fy, fh, step = 2.15) {
  if (!g.near) return;
  const n = Math.max(1, Math.round(len / step));
  const s = len / n, y = fy + fh * 0.78, z = 0.12;
  g.mat(M.stucco);
  for (let i = 0; i < n; i++) {
    const x0 = i * s, x1 = (i + 1) * s;
    g.garland([x0 + 0.2, y, z], [x1 - 0.2, y, z], fh * 0.4, 0.09);
    // a theatre mask at every hanging point: a flattened face with a crown of hair
    g.ball({ rx: 0.24, ry: 0.3, rz: 0.1, x: x1, y: y - 0.03, z: z + 0.02, segments: 7 });
  }
}

/** A muse in a niche of a front side section (the section's frame, x along it). */
function museNiche(g, k, M, len, x, seed) {
  const nw = 2.5, nh = 5.0, ny = G + 1.6;
  g.mat(M.wall);
  g.wallOpenings({ x0: 0, y0: G, w: len, h: ENT_Y - G, holes: [{ x, y: ny, w: nw, h: nh, head: 'round' }], depth: 0 });
  g.niche({ w: nw, h: nh, x, y: ny, z: 0, segments: g.seg(10, 6, 4) });
  g.mat(M.trim);
  g.arch({ w: nw + 0.3, rise: (nw + 0.3) / 2, thick: 0.22, depth: 0.08, x, y: ny + nh - nw / 2, z: 0.02 });
  g.box({ w: nw + 0.6, h: 0.25, d: 0.3, x, y: ny - 0.25, z: 0.05 });
  // the panel with a garland over the niche
  g.box({ w: nw + 0.4, h: 1.6, d: 0.08, x, y: ny + nh + 0.9, z: 0.04 });
  if (g.near) {
    g.mat(M.stucco);
    g.garland([x - nw / 2, ny + nh + 2.2, 0.15], [x + nw / 2, ny + nh + 2.2, 0.15], 0.7, 0.1);
  }
  // the muse (white), out of reach: mid detail is enough
  g.mat(M.stucco);
  g.push().at(x, ny + 0.02, -nw / 4);
  g.withLod('mid', () => {
    const f = g.figure({ h: 3.1, pose: seed ? 'contrapposto' : { base: 'stand', armR: [70, 20, 40], armL: [20, 15, 30], look: 10 }, robe: 'long', female: true });
    if (!g.far && seed) g.ball({ rx: 0.13, ry: 0.16, rz: 0.06, x: f.handR[0], y: f.handR[1] + 0.12, z: f.handR[2] + 0.05, segments: 6 }); // Melpomene's mask
    if (!g.far && !seed) lyre(g, f.handR, 0.55);
  });
  g.pop();
}

/** A lyre standing on a hand point `p`, `h` high, in the plane x-y. */
function lyre(g, p, h) {
  const [x, y, z] = p;
  for (const s of [-1, 1]) g.capsule([x + s * 0.06 * h, y, z], [x + s * 0.32 * h, y + h, z], 0.035 * h, 0.03 * h, { segments: 4 });
  g.capsule([x - 0.34 * h, y + 0.86 * h, z], [x + 0.34 * h, y + 0.86 * h, z], 0.03 * h, 0.03 * h, { segments: 4 });
}

/** The attic over the front loggia and Apollo's chariot on it. */
function attic(g, k, M) {
  const aw = 2 * LOG.half + 1.6, ah = 2.6, ad = 8.6;
  g.mat(M.wall);
  g.box({ w: aw, h: ah, d: ad, y: EAVES, z: D - ad / 2 - 0.35, open: 'b' });
  g.mat(M.trim);
  g.box({ w: aw + 0.3, h: 0.35, d: ad + 0.3, y: EAVES + ah, z: D - ad / 2 - 0.35 });
  // the pedestal of the group
  g.mat(M.wall);
  g.box({ w: 10.6, h: 1.1, d: 7.4, y: EAVES + ah + 0.35, z: D - 4.4, open: 'b' });
  g.mat(M.trim);
  g.box({ w: 10.9, h: 0.25, d: 7.7, y: EAVES + ah + 1.45, z: D - 4.4 });
  const y0 = EAVES + ah + 1.7;
  g.mat(M.copper);
  g.push().at(0, y0, D - 5.2);
  const group = () => g.quadriga({
    h: QH,
    horses: 4,
    spread: 6,
    figure: { pose: { base: 'drive', armR: [150, 25, 20] }, robe: 'long', cloak: true },
  });
  // beyond the near level the far silhouette of the group is enough (seen from 600 m and more)
  if (g.near) group();
  else g.withLod('far', group);
  // the lyre raised in Apollo's right hand
  if (g.near) lyre(g, [-0.28 * QH, QH * 0.48 + QH * 1.5 * 0.98, -QH * 0.58], 0.26 * QH);
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);

  // ground floor all round: rusticated, arched windows, the doors of the theatre under the front loggia
  g.mat(M.rustic);
  g.facade({
    path: RING,
    closed: true,
    y: 0,
    bay: 4.3,
    plinth: { h: 0.45, proj: 0.08, mat: M.granite },
    segments: { 0: { bays: 9, margin: (2 * W - 9 * 4.3) / 2 } },
    storeys: [
      { h: G, mat: M.rustic, window: { w: 2.0, h: 3.6, sill: 1.1, head: 'round', keystone: true, bars: [2, 3], lit: 0.4 }, belt: { h: 0.5, proj: 0.22 } },
    ],
    trimMat: M.trim,
    each: ({ seg, bay }) => (seg === 0 && bay >= 2 && bay <= 6 ? { door: { w: 2.2, h: 4.4, head: 'round', mat: M.door, transom: 1.4 } } : undefined),
  });

  // main front above the ground floor: the side sections with the muses, the six-column loggia
  onWall(g, [-W, D], [W, D], (len) => {
    const e0 = W - LOG.half, e1 = W + LOG.half;
    g.push();
    museNiche(g, k, M, e0, e0 / 2, 0);
    g.pop();
    g.push().at(e1, 0, 0);
    museNiche(g, k, M, len - e1, (len - e1) / 2, 1);
    g.pop();
    loggia(g, k, M, len, e0, e1, 6, false);
  });

  // the side projections with eight-column loggias, and the plain stretches of the sides and back
  for (const [a, b] of [[[P, PZ1], [P, PZ0]], [[-P, PZ0], [-P, PZ1]]]) {
    onWall(g, a, b, (len) => {
      loggia(g, k, M, len, 1.6, len - 1.6, 8);
    });
  }
  upperWall(g, M, [[W, D], [W, PZ1], [P, PZ1]]);
  upperWall(g, M, [[P, PZ0], [W, PZ0], [W, -D], [-W, -D], [-W, PZ0], [-P, PZ0]]);
  upperWall(g, M, [[-P, PZ1], [-W, PZ1], [-W, D]]);

  // the entablature round the whole building, garlands and masks on the frieze of the fronts
  g.mat(M.trim);
  const ent = g.entablature({ path: RING, closed: true, y: ENT_Y, h: ENT_H, order: 'corinthian', dentils: true, mat: M.trim, friezeMat: M.wall });
  onWall(g, [-W, D], [W, D], (len) => friezeDecor(g, M, len, ent.friezeY, ent.friezeH));
  onWall(g, [P, PZ1], [P, PZ0], (len) => friezeDecor(g, M, len, ent.friezeY, ent.friezeH));
  onWall(g, [-P, PZ0], [-P, PZ1], (len) => friezeDecor(g, M, len, ent.friezeY, ent.friezeH));

  // the roof: hipped over the main block, its slopes running down over the projections
  g.roof({ path: RING, y: EAVES - 0.1, h: 4.5, run: 9, inset: 0.7, mat: M.roof });
  attic(g, k, M);
  return g;
}
