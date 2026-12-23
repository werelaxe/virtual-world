/**
 * Александровская колонна (1830–1834, Auguste Montferrand; angel by Boris Orlovsky) — the reference model of the
 * landmark kit. Dossier: docs/style/landmarks.md §3.2; candelabra: docs/style/street.md §6.2 (`L14`), the fence:
 * street.md (Palace Square, "column"); night: docs/style/life.md §10.2.
 *
 * Local frame: origin = centre of the OSM footprint of relation 2000648 on the ground of the square, +z = the
 * palace face (323.5°, the azimuth of the mapped square; the dossier gives 324°), +x = towards 233.5°.
 *
 * Heights bottom to top: three granite steps to 1.6 m and a red granite block to 3.1 m; from there up to the shaft all is
 * dark bronze: a plain block, a base moulding, the die with its four reliefs 5.24 x 3.1 m, a cornice with eagles on the corners
 * holding oak garlands, the attic, and at 10 m the ring wound in laurel (heights in `alexander-column/layout.js`); the
 * polished shaft 25.6 m, 3.66 → 3.17 m; bronze Doric capital to 38.2 m (abacus 5.2 m); bronze cylinder with a
 * hemispherical top to 41.2 m; the angel 4.26 m with a cross of 6.4 m (top 47.6 m).
 *
 * The reliefs, the ornament of the mouldings and the All-Seeing Eye are a model of their own, `alexander-column-reliefs.js`,
 * drawn within some 300 m; here the panels are their plain ground.
 */

import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import eagleFar from './eagles/column-eagle.far.js';
import { Finish, plate } from '../../../world/landmark/kit/beast/mesh.js';
import { BRONZE, CORNICE, DIE, GROUND, PLACE, Y } from './alexander-column/layout.js';

const R2 = Math.SQRT2;

/**
 * A rope of leaves (the oak garlands, the laurel wreath): `path(t)` = the axis, t = 0..1, `r` its radius, `rows`
 * overlapping rows of `round` leaves each, `leaf` = [length, width];
 * `seen(P, N)`: false for a leaf that looks at the wall. Near level.
 */
function leafRope(g, path, r, rows, round, leaf, seen) {
  const F = new Finish(g, 1.6, true);
  F.brown = true;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (let i = 0; i < rows; i++) {
    const t = i / rows, P = path(t), T = unit(sub(path(t + 0.5 / rows), path(t - 0.5 / rows)));
    const A = unit(cross(T, [0, 1, 0])), B = cross(A, T);
    for (let j = 0; j < round; j++) {
      const a = ((j + (i % 2) / 2) / round) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
      const N = [0, 1, 2].map((k) => A[k] * c + B[k] * d);
      if (!seen(P, N)) continue;
      // the leaf grows out of the rope, bends back over the next row and stands its tip well off it; no two alike
      const S = cross(N, T), v = ((i * 7 + j * 3) % 5) / 4, w = ((i * 3 + j * 5) % 7) / 3 - 1;
      const from = P.map((q, k) => q + N[k] * r * 0.8), to = P.map((q, k) => q + T[k] * leaf[0] + S[k] * leaf[1] * 0.28 * w + N[k] * r * (1.16 + 0.22 * v));
      plate(g, F, from, to, { w: leaf[1], side: S, out: N, n: 2, rib: leaf[1] * 0.16, bow: r * 0.22, root: 0.55, tip: 0.5 });
    }
  }
}

export const meta = {
  id: 'alexander-column',
  name: 'Александровская колонна',
  replaces: [-2000648],
  // the centre of the mapped footprint (the city origin, the dossier's point, is 3 m to the south-west of it)
  at: PLACE.at,
  facing: PLACE.facing,
  ground: 'curb',
  radius: 24,
  height: 47.6,
  clear: [
    // the fence of 2004 is drawn here; the outer square of the mapped barriers (about 24 m) is left alone
    { r: 14, props: false, barriers: true },
    // the four L14 candelabra outside the corners are drawn here
    { r: 17, props: ['lamp'], barriers: false },
  ],
  // life.md §10.2: four narrow beams, the angel the brightest thing on the square, 4000 K
  flood: { color: '#FFF1DC', strength: 1.15 },
  // the candelabra, five lanterns each (landmark/pools.js)
  lamps: [45, 135, 225, 315].map((deg) => ({ x: Math.sin((deg * Math.PI) / 180) * 15, y: 4.5, z: Math.cos((deg * Math.PI) / 180) * 15, I: 150, R: 27 })),
  studio: { detail: [0, 42.6, 0, 9, 28, 4] },
};

/** A square moulding drawn as a 4-sided lathe: `prof` = `[[half width, y], ...]` bottom to top. */
function squareMould(g, prof, y = 0) {
  g.lathe({ profile: prof.map(([a, h]) => [a * R2, h]), sides: 4, y, crease: 20 });
}

/** One of the twelve cannon barrels standing upright as fence posts, crowned with a three-headed eagle. */
function cannon(g, M) {
  g.push().mat(M.iron).flood(0.6);
  g.box({ w: 0.62, h: 0.32, d: 0.62 });
  g.lathe({
    profile: [[0.27, 0.32], [0.29, 0.36], [0.27, 0.42], [0.26, 0.9], [0.28, 0.95], [0.25, 1.0], [0.21, 1.72], [0.24, 1.76], [0.245, 1.86], [0.2, 1.9], [0.12, 1.92]],
    segments: g.seg(14, 7, 5),
    capTop: true,
  });
  g.mat(M.gold).flood(0.8); // the beams aim at the column: the gilding of the fence only catches the spill
  g.push().at(0, 1.92, 0);
  if (g.near) g.eagle({ h: 0.55, heads: 3, crown: true, detail: 'medium' }); // at arm's length of a walker
  else g.box({ w: 0.4, h: 0.4, d: 0.1 });
  g.pop();
  g.pop();
}

/**
 * The fence (recreated 2004): 16.5 m square, 1.5 m high; cannon posts at the corners and flanking the double gate
 * in the middle of each side; between them spear pickets and staffs, every staff crowned with a small gilded
 * double-headed eagle (34 a side, 136 in all).
 */
function fence(g, M) {
  const F = 8.25, gate = 1.45, H = 1.5;
  // a staff with its eagle, drawn once and stamped
  const staff = g.near
    ? g.part((p) => {
        p.mat(M.iron).flood(0.5);
        p.cyl({ r: 0.024, h: 1.62, segments: 5, caps: false });
        p.lathe({ profile: [[0.04, 1.6], [0.045, 1.64], [0.02, 1.68]], segments: 5 });
        p.mat(M.gold).flood(0.8);
        p.push().at(0, 1.66, 0);
        p.eagle({ h: 0.26, heads: 2, crown: true });
        p.pop();
      })
    : null;
  const spear = g.near
    ? g.part((p) => {
        p.mat(M.iron).flood(0.5);
        p.box({ w: 0.022, h: 1.42, d: 0.022, open: 'tb' });
        p.lathe({ profile: [[0.05, 1.42], [0.012, 1.58]], sides: 4 });
      })
    : null;
  for (let s = 0; s < 4; s++) {
    g.push().rotY(s * 90).at(0, 0, F);
    // the granite curb under the fence (pink granite)
    g.mat(M.granitePink).flood(0.6);
    g.box({ w: 2 * F + 0.6, h: 0.3, d: 0.45 });
    // corner cannon (one per side, the side's left end)
    g.push().at(-F, 0.3, 0);
    cannon(g, M);
    g.pop();
    for (const x of [-gate, gate]) {
      g.push().at(x, 0.3, 0);
      cannon(g, M);
      g.pop();
    }
    // rails and pickets of the two panels and the gate
    const runs = [[-F + 0.35, -gate - 0.35, 15], [-gate + 0.35, gate - 0.35, 4], [gate + 0.35, F - 0.35, 15]];
    g.mat(M.iron).flood(0.5);
    for (const [a, b, nStaff] of runs) {
      const L = b - a, mid = (a + b) / 2;
      g.box({ w: L, h: 0.06, d: 0.05, x: mid, y: 0.45 });
      g.box({ w: L, h: 0.06, d: 0.05, x: mid, y: 0.3 + H - 0.22 });
      const slot = L / nStaff;
      for (let i = 0; i < nStaff; i++) {
        const x = a + (i + 0.5) * slot;
        if (g.near) {
          g.put(staff, x, 0.3, 0);
          g.put(spear, x - slot / 3, 0.3, 0);
          g.put(spear, x + slot / 3, 0.3, 0);
        } else if (g.mid) {
          g.box({ w: 0.04, h: 1.62, d: 0.04, x, y: 0.3, open: 'b' });
        }
      }
    }
    g.pop();
  }
}

/** An L14 candelabrum: granite pedestal, a dark bronze standard, a lantern on top and four on arms. */
function candelabrum(g, M) {
  g.push();
  g.mat(M.granitePink).flood(0.4);
  g.box({ w: 1.1, h: 0.25, d: 1.1 });
  g.box({ w: 0.85, h: 0.75, d: 0.85, y: 0.25 });
  g.box({ w: 1.0, h: 0.12, d: 1.0, y: 1.0 });
  g.mat(M.bronze).flood(0.6);
  g.lathe({
    profile: [[0.32, 1.12], [0.3, 1.3], [0.2, 1.42], [0.22, 1.6], [0.16, 1.75], [0.15, 3.6], [0.2, 3.7], [0.14, 3.8], [0.13, 4.3], [0.2, 4.4], [0.1, 4.5]],
    segments: g.seg(14, 7, 4),
    capTop: true,
  });
  const lantern = (x, y, z, s) => {
    g.mat(M.bronze);
    g.box({ w: 0.3 * s, h: 0.06, d: 0.3 * s, x, y, z });
    g.mat(M.lamp);
    g.lathe({ profile: [[0.12 * s, y + 0.06], [0.2 * s, y + 0.42 * s], [0.18 * s, y + 0.5 * s]], x, z, sides: 6, capTop: true });
    g.mat(M.bronze);
    g.lathe({ profile: [[0.24 * s, y + 0.5 * s], [0.08 * s, y + 0.68 * s], [0.02 * s, y + 0.8 * s]], x, z, sides: 6 });
  };
  for (let i = 0; i < 4; i++) {
    const a = (i * 90 + 45) * (Math.PI / 180);
    const ex = Math.sin(a) * 0.75, ez = Math.cos(a) * 0.75;
    g.mat(M.bronze);
    if (!g.far) g.tube({ path: [[0, 3.75, 0], [ex * 0.5, 3.95, ez * 0.5], [ex, 3.9, ez]], r: 0.035, segments: g.seg(5, 4) });
    lantern(ex, 3.9, ez, 0.85);
  }
  lantern(0, 4.5, 0, 1.1);
  g.pop();
}

/** The eagles at the corners, carved offline (scripts/beasts/eagles.js); the kit's bird stands in without the file. */
export const sculpts = (q) => sculptFiles('column-eagle', q, (name) => new URL(`./eagles/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  // (the photographs show the steps of the same dark red granite as the shaft, not the pink of the fence's curb)
  const stepMat = { ...M.graniteRed, aux: Math.round(0.45 * 127.5) };

  /* -------------------------------------------------------------------- steps and block (granite) */
  g.mat(stepMat).flood(0.45).ao(0.95);
  const steps = [[10.1, 0], [9.1, 0.533], [8.1, 1.066]];
  for (const [w, y] of steps) g.box({ w, h: 0.534, d: w, y, open: 'b' });
  // the four granite blocks at the corners of the second step (mapped as parts)
  if (!g.far) for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) g.box({ w: 0.95, h: 0.75, d: 0.95, x: sx * 4.58, y: 1.066, z: sz * 4.58 });

  // red granite, unpolished: under the full wash it read a pale salmon pink brighter than the shaft; a little less light
  // keeps it the warm red of the stone (night only) [E]
  g.mat({ ...M.graniteRed, aux: Math.round(0.45 * 127.5) });
  if (g.far) g.box({ w: 6.7, h: Y.bronze - Y.block, d: 6.7, y: Y.block, open: 'b' });
  else {
    squareMould(g, [[3.35, Y.block], [3.35, Y.bronze - 0.03], [3.32, Y.bronze], [3.1, Y.bronze]]);
    // two courses of great blocks: fine joints
    g.push().mat({ ...M.graniteRed, aux: 30 }).ao(0.35);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      g.box({ w: 6.71, h: 0.012, d: 0.02, y: 2.34, z: 3.345, open: 'k' });
      for (const [x, y] of [[-1.7, 1.61], [1.7, 1.61], [0, 2.35]]) g.box({ w: 0.012, h: 0.74, d: 0.02, x, y, z: 3.345, open: 'k' });
      g.pop();
    }
    g.pop();
  }

  /* ------------------------------------------------------------------------------- pedestal (bronze) */
  g.mat(k.mat(k.KIND.bronze, BRONZE.plain)).flood(0.28).ao(1); // brown metal in the beams, not plaster
  if (g.far) {
    g.box({ w: 6.4, h: Y.base - Y.bronze, d: 6.4, y: Y.bronze, open: 'tb' });
    g.box({ w: 6.1, h: Y.die - Y.base, d: 6.1, y: Y.base, open: 'b' });
    g.box({ w: 2 * DIE, h: Y.cornice - Y.die, d: 2 * DIE, y: Y.die, open: 'tb' });
    g.box({ w: 2 * CORNICE, h: Y.attic - Y.cornice, d: 2 * CORNICE, y: Y.cornice });
  } else {
    // the plain block and the base moulding: fillet, a leafed ogee, a bead (their ornament is with the reliefs)
    squareMould(g, [[3.2, Y.bronze], [3.2, Y.base], [3.24, Y.base + 0.005], [3.24, Y.base + 0.05], [3.2, Y.base + 0.07], [3.17, Y.base + 0.13], [3.07, Y.base + 0.22], [2.96, Y.base + 0.29], [2.92, Y.base + 0.34], [2.94, Y.base + 0.36], [2.92, Y.base + 0.4], [DIE, Y.die]]);
    // the die: a frame of plain strips at the corners, the ground of the reliefs set back between them
    g.ao(0.62).box({ w: 2 * GROUND, h: Y.cornice - Y.die, d: 2 * GROUND, y: Y.die, open: 'tb' }).ao(1);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) g.box({ w: 0.2, h: Y.cornice - Y.die, d: 0.2, x: sx * (DIE - 0.1), y: Y.die, z: sz * (DIE - 0.1), open: 'tb' });
    // the cornice: a bead, a leafed cavetto, eggs, the deep soffit, the plain corona and a small ogee
    squareMould(g, [[GROUND, Y.cornice - 0.02], [DIE + 0.02, Y.cornice - 0.02], [DIE + 0.04, Y.cornice + 0.02], [DIE + 0.02, Y.cornice + 0.05], [DIE + 0.03, Y.cornice + 0.1], [DIE + 0.07, Y.cornice + 0.2], [DIE + 0.15, Y.cornice + 0.27], [DIE + 0.16, Y.cornice + 0.3], [DIE + 0.2, Y.cornice + 0.34], [CORNICE - 0.05, Y.cornice + 0.36], [CORNICE - 0.05, Y.cornice + 0.48], [CORNICE - 0.03, Y.cornice + 0.5], [CORNICE, Y.cornice + 0.57], [CORNICE, Y.attic], [2.5, Y.attic]]);
  }
  // the attic: a low step behind the garlands, over it the block that carries the ring
  g.box({ w: 5.1, h: Y.attic2 - Y.attic, d: 5.1, y: Y.attic, open: 'b' });
  g.box({ w: 4.78, h: Y.ring - Y.attic2, d: 4.78, y: Y.attic2, open: 'b' });
  // bronze double-headed eagles on the four corners, oak garlands swagging between them along the attic
  g.flood(0.3);
  // (each bird stands on a small block, its wings raised and laid back along the attic; the garland is a rope of oak leaves
  // 0.35 m thick that hangs from claw to claw down on to the cornice)
  const swag = (t) => { const x = 2 * t - 1; return [2.78 * x, Y.attic + 0.2 + 0.36 * x * x * x * x + 0.1 * x * x, 2.92 + 0.04 * x * x]; };
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90 + 45).at(0, Y.attic, 3.92);
    if (!g.far) g.lathe({ profile: [[0.4, 0], [0.36, 0.12], [0.26, 0.3], [0.24, 0.44]], sides: 4, capTop: true });
    g.at(0, g.far ? 0 : 0.42, 0);
    if (!drawSculpt(g, env, 'column-eagle', { far: eagleFar, brown: true })) g.eagle({ h: 1.12, heads: 2, crown: false, spread: 1.2, wings: 'half', raise: 30, sweep: 42, detail: 'medium' });
    g.pop();
    if (!g.far) {
      g.push().rotY(i * 90).ao(g.near ? 0.35 : 0.9); // near: what shows between the leaves
      g.tube({ path: Array.from({ length: g.seg(13, 7) }, (_, j, a = g.seg(13, 7)) => swag(j / (a - 1))), r: g.near ? 0.14 : 0.18, segments: g.seg(8, 5) });
      g.ao(1);
      if (g.near) leafRope(g, swag, 0.17, 40, 7, [0.21, 0.17], (P, N) => N[2] > -0.2 && N[1] > -0.93);
      g.pop();
    }
  }

  /* ------------------------------------------------------------------------------ base ring and shaft */
  // the thick laurel wreath the shaft stands in, tied with ribbons
  g.flood(0.28);
  const RING = 2.02, TUBE = 0.36, yRing = Y.ring + TUBE * 0.92;
  g.lathe({ profile: [[RING + 0.2, Y.ring], [RING + TUBE, yRing - 0.1], [RING + TUBE, yRing + 0.08], [RING + 0.2, yRing + 0.31], [1.96, yRing + 0.35], [1.9, Y.shaft - 0.06], [1.83, Y.shaft]], segments: g.seg(48, 24, 8) });
  if (g.near) {
    leafRope(g, (t) => [Math.sin(t * Math.PI * 2) * RING, yRing, Math.cos(t * Math.PI * 2) * RING], TUBE - 0.04, 60, 11, [0.36, 0.27], (P, N) => (P[0] * N[0] + P[2] * N[2]) / RING > -0.15 && N[1] > -0.7);
    for (let i = 0; i < 8; i++) {
      // the ribbon goes round the rope
      const a0 = i * 45 + 22.5, path = [];
      for (let t = 0; t <= 8; t++) {
        const a = ((a0 + (i % 2 ? t - 4 : 4 - t) * 1.1) * Math.PI) / 180, b = ((-62 + t * 22) * Math.PI) / 180, q = RING + Math.cos(b) * (TUBE + 0.045);
        path.push([Math.sin(a) * q, yRing + Math.sin(b) * (TUBE + 0.045), Math.cos(a) * q]);
      }
      g.tube({ path, r: 0.045, segments: 5 });
    }
  }

  // the polished monolith: smooth, tapering with entasis, no flutes
  // life.md §10.2: four narrow beams, the angel (weight 2, below) the brightest thing on the square. The beams
  // rise from the corners of the square round the column (where the candelabra stand, 45° + 90° i): each paints
  // a soft vertical band of warm light up the red granite, strongest at the foot; between the bands the stone
  // stays a deep polished red. One even weight made the shaft a flat painted red. Weights [E], tuned on the
  // night pictures.
  g.mat(M.granitePolished).flood(0.45);
  const shaft = [];
  const R0 = 1.83, R1 = 1.585, y0 = 10.0, H = 25.6;
  const nProf = g.far ? 3 : 12;
  for (let i = 0; i <= nProf; i++) {
    const t = i / nProf;
    shaft.push([k.entasis(R0, R1, t), y0 + t * H]);
  }
  const beamW = (a01, t) => {
    const m = (((a01 * 360 - 45) % 90) + 90) % 90;
    const d = Math.min(m, 90 - m); // degrees from the nearest beam axis
    const beam = Math.exp(-((d / 17) ** 2));
    return { aux: Math.round((0.35 + 0.85 * beam) * (1.12 - 0.42 * t) * 127.5) };
  };
  g.lathe({ profile: shaft, segments: g.seg(96, 32, 8), crease: 60, paint: g.far ? undefined : beamW });
  // astragal
  g.mat(M.bronze).flood(1.1);
  g.torus({ R: R1 + 0.02, r: 0.1, y: 35.5, segments: g.seg(48, 24, 8), tube: g.seg(6, 4, 3) });

  /* ------------------------------------------------------------------------------- capital and above */
  // necking with annulets, echinus, square abacus (5.2 m)
  g.lathe({
    profile: [[1.6, 35.6], [1.6, 36.35], [1.66, 36.38], [1.64, 36.44], [1.7, 36.47], [1.68, 36.55], [1.9, 36.78], [2.15, 37.02], [2.36, 37.22], [2.48, 37.35]],
    segments: g.seg(48, 24, 8),
    crease: 50,
  });
  if (g.near) g.torus({ R: 2.0, r: 0.12, y: 36.9, segments: 48, tube: 6, lobes: 36, lobeDepth: 0.08 }); // egg and dart
  g.box({ w: 5.2, h: 0.55, d: 5.2, y: 37.35 });
  if (!g.far) squareMould(g, [[2.6, 37.9], [2.66, 37.96], [2.66, 38.02], [1.7, 38.02]]);
  g.box({ w: 3.0, h: 0.18, d: 3.0, y: 38.02, open: 'b' });

  // the bronze cylinder with its hemispherical top (≈ 3 m, ⌀ 2.5 m)
  const rc = 1.25;
  g.lathe({
    profile: [[1.42, 38.2], [1.42, 38.3], [1.32, 38.4], [rc, 38.48], [rc, 39.72], [1.32, 39.78], [1.42, 39.86], [1.42, 39.95], [rc, 39.95]],
    segments: g.seg(40, 20, 8),
    crease: 40,
  });
  g.push().at(0, 39.95, 0);
  g.dome({ type: 'hemisphere', r: rc, h: 1.25, mat: M.bronze });
  g.pop();

  /* ------------------------------------------------------------------------------------------ angel */
  // head bowed, right hand to the sky, the left holds a Latin cross 6.4 m high planted like a staff on a
  // serpent; two folded wings; faces the palace (+z). The brightest thing on the square at night.
  g.mat(M.bronze).flood(2);
  g.push().at(0, 41.2, 0);
  const angel = g.figure({
    h: 4.26,
    pose: 'pointUp',
    robe: 'long',
    wings: { span: 0.56, raise: -62, sweep: 76 },
    holdL: { type: 'cross', h: 6.4 / 4.26, w: 0.44 },
  });
  if (g.far) {
    // the silhouette figure carries nothing: the cross, taller than the angel, is what reads from afar
    g.box({ w: 0.16, h: 6.4, d: 0.16, x: 0.55, z: 0.1 });
    g.box({ w: 1.9, h: 0.16, d: 0.16, x: 0.55, y: 5.55, z: 0.1 });
  }
  if (g.near) {
    // the serpent crushed under the foot of the cross
    const hx = angel.handL[0] - 0.09, hz = angel.handL[2] + 0.09;
    const path = [];
    for (let t = 0; t <= 14; t++) {
      const a = t * 0.75;
      path.push([hx + Math.cos(a) * (0.42 - t * 0.012), 0.05 + Math.sin(t * 1.3) * 0.03, hz + Math.sin(a) * (0.42 - t * 0.012)]);
    }
    g.tube({ path, radii: path.map((_, t) => 0.07 - t * 0.003), segments: 6 });
  }
  g.pop();

  /* --------------------------------------------------------------------------- fence and candelabra */
  if (!g.far) {
    fence(g, M);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90 + 45).at(0, 0, 15.0);
      candelabrum(g, M);
      g.pop();
    }
  }
  return g;
}

/**
 * Walls and walkable tops: the steps (each 0.53 m, climbable), the pedestal and the column as solids, the fence
 * as a wall from both sides (the gates are closed), the four candelabra.
 */
export function collision(c) {
  c.steps({ x: 0, z: 0, w: 10.1, d: 10.1, n: 3, rise: 0.533, run: 0.5 });
  c.box({ w: 6.7, d: 6.7, y0: Y.block, y1: Y.bronze });
  c.box({ w: 6.4, d: 6.4, y0: Y.bronze, y1: Y.attic });
  c.box({ w: 4.9, d: 4.9, y0: Y.attic, y1: Y.ring });
  c.cylinder({ r: 2.1, n: 16, y0: Y.ring, y1: 38.2 });
  c.box({ w: 5.2, d: 5.2, y0: 37.35, y1: 38.2 });
  const F = 8.25 + 0.22;
  const sq = [[-F, F], [F, F], [F, -F], [-F, -F]];
  c.ring(sq, 0, 1.8);
  c.ring(sq, 0, 1.8, { inside: true });
  for (let i = 0; i < 4; i++) {
    const a = ((i * 90 + 45) * Math.PI) / 180;
    c.cylinder({ x: Math.sin(a) * 15, z: Math.cos(a) * 15, r: 0.6, n: 8, y0: 0, y1: 5 });
  }
}
