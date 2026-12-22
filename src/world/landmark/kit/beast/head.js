/**
 * The head of a carved lion: the skull and the upper jaw as one loft from the occiput to the nose with the face
 * cut into it (knitted brows over deep sockets, the broad bridge of the nose, the nose leather with its nostrils,
 * the whisker pads split by the cleft of the lip, the cheekbones), eyes with lids and a drilled pupil, round ears,
 * and the lower jaw as its own piece hinged under the cheeks, so the mouth can stand open on its teeth and tongue
 * (a chain or a cable comes out between them).
 *
 * The head is built in its own units (1 = half the width of the skull, `hs` metres): +z the nose, +y the crown,
 * x across; `H = { C, R, hs }` places it (centre of the skull between the ears, 3x3 rotation, size).
 *
 * Faces by period (`face`): `'classical'` (the lions of the Empire, after the Medici lions: a broad humanised
 * face, heavy knitted brows, wide open eyes), `'lioness'` (a longer, smoother head with a light brow: the winged
 * lions of Bank Bridge), `'archaic'` (a flat mask with big eyes and a short square muzzle: the Chinese guardian
 * lions, heraldic beasts).
 */
import { Loft, TAU, DEG, add, sub, mul, madd, norm, cross, mv, mix, grid, tube, blob, carve, turned } from './mesh.js';

/** Counts per detail step (see cat.js `resOf`): the skull grid, the jaw grid, and what is modelled apart. */
const RES = [
  { U: 8, V: 7, jawU: 0, jawV: 0, eyes: 0, ears: 0, teeth: 0 },
  { U: 12, V: 11, jawU: 6, jawV: 4, eyes: 0, ears: 1, teeth: 0 },
  { U: 26, V: 24, jawU: 10, jawV: 7, eyes: 1, ears: 1, teeth: 1 },
  { U: 48, V: 42, jawU: 18, jawV: 11, eyes: 2, ears: 2, teeth: 2 },
];

/**
 * Proportions of a face: `long` the muzzle length, `wide` its width, `deep` its depth, `brow` the weight of the
 * brows, `pads` of the whisker pads, `eye` the eye size, `gaze` (how wide the eyes are open: 1 = round and
 * staring, 0.72 = hooded under the upper lid), `cheek` the cheek width, `chin`, `stop` (how far the
 * forehead stands above the nose), `bridge` (0 = the narrow nose of a cat, 1 = the broad flat nose of the carved
 * lions), `ear` (ear size; under 1 the ears are also laid back), `size` = half the skull width in units of the
 * beast.
 */
export const FACES = {
  classical: { long: 1, wide: 1, deep: 1, brow: 1.25, pads: 1, eye: 1.2, gaze: 0.72, cheek: 1, nose: 1.15, chin: 1, stop: 1, bridge: 1, size: 0.175 },
  lioness: { long: 1.1, wide: 0.92, deep: 0.95, brow: 0.95, pads: 0.9, eye: 1.0, gaze: 0.8, cheek: 0.92, nose: 1.0, chin: 0.9, stop: 0.85, bridge: 0.5, ear: 0.8, size: 0.15 },
  archaic: { long: 0.72, wide: 1.2, deep: 1.1, brow: 1.3, pads: 1.2, eye: 1.35, cheek: 1.05, nose: 1.25, chin: 1.1, stop: 1.2, bridge: 1, size: 0.2 },
};

/** The proportions of a face by name, or a table of overrides on the classical one. */
export function faceOf(face) {
  return typeof face === 'object' && face ? { ...FACES.classical, ...face } : FACES[face] || FACES.classical;
}

const lipY = (f) => -0.38 - 0.05 * f.deep;

/** Where the face is: the plane of the eyes and the tip of the nose, along the head's axis (head units). */
const EYE_Z = 0.93, NOSE_Z = 1.64;

/**
 * Stations of the skull and upper jaw: `[z, top, bottom, w, e, tp]`. The cranium is a round box; in front of the
 * cheekbones it steps in to the root of the muzzle (the eyes sit on that step), and the muzzle is a pear in
 * section: the narrow bridge of the nose above, the whisker pads below, cut off blunt at the nose.
 */
function skullStations(f, merged) {
  const W = f.wide, D = f.deep, st = f.stop;
  const mz = muzzleZ(f);
  // the pear of the muzzle: a broad bridge keeps the top of the section wide
  const tq = 1 - 0.38 * (f.bridge === undefined ? 1 : f.bridge);
  // with the jaw merged in (the cheapest head) the muzzle sections reach down to the chin
  const jl = merged ? 0.44 : 0;
  const lip = -0.38;
  const rows = [
    [-1.02, 0.17, 0.07, 0.05, 1, 0], [-0.9, 0.6, -0.42, 0.52, 1, 0], [-0.55, 0.9, -0.62, 0.9, 1, 0], [-0.15, 0.99, -0.7, 1.0 * f.cheek, 1, 0],
    [0.25, 1.0, -0.7, 1.0 * f.cheek, 0.95, 0], [0.6, 0.96, -0.66 - jl * 0.3, 0.98 * f.cheek, 0.92, 0.04], [0.8, 0.88, -0.52 - jl * 0.7, 0.92 * f.cheek, 0.9, 0.1],
    [0.97, 0.74 - 0.02 * st, lip - jl, 0.5 * W, 0.85, 0.45 * tq], [1.2, 0.63 - 0.04 * st, lip - 0.02 * D - jl, 0.5 * W, 0.82, 0.42 * tq],
    [1.42, 0.5 - 0.05 * st, lip - 0.05 * D - jl, 0.5 * W, 0.8, 0.36 * tq], [1.55, 0.41 - 0.05 * st, lip - 0.04 * D - jl * 0.9, 0.45 * W, 0.85, 0.25 * tq],
    [1.62, 0.3 - 0.04 * st, lip + 0.08 - jl * 0.8, 0.33 * W, 0.9, 0.15], [1.655, 0.13, -0.16 - jl * 0.5, 0.14 * W, 1, 0], [1.66, 0.0, -0.04 - jl * 0.3, 0.012, 1, 0],
  ];
  return rows.map(([z, top, bot, w, e, tp]) => ({ p: [0, (top + bot) / 2, mz(z)], w, up: (top - bot) / 2, lo: (top - bot) / 2, e, tp }));
}

/** The muzzle stretched or shortened by the face's `long`, from the plane of the eyes forward. */
const muzzleZ = (f) => (v) => (v > EYE_Z ? EYE_Z + (v - EYE_Z) * f.long : v);

/** The face as carving features in head units (see mesh.js `carve`). `r` = the detail step. */
function faceFeatures(f, r, open) {
  const W = f.wide;
  const z = muzzleZ(f);
  const b = f.brow, pd = f.pads, ey = f.eye, ns = f.nose;
  const back = [0, 0, -1], fwd = [0, 0, 1];
  const feats = [
    // the sockets: pushed straight back into the step of the face, deepest at the inner corner
    { c: [0.47, 0.4, EYE_Z], r: [0.21 * ey, 0.16 * ey, 0.24], a: 0.13, dir: back, cav: 0.6, mirror: true },
    { c: [0.3, 0.37, EYE_Z + 0.04], r: [0.1, 0.1, 0.14], a: 0.05, dir: back, cav: 0.5, mirror: true },
    // the brows: heavy folds knitted over the root of the nose, lifting towards the temples, overhanging the eyes
    { c: [0.16, 0.63, 1.0], to: [0.76, 0.72, 0.72], r: [0.14, 0.1, 0.16], a: 0.12 * b, cav: 0, mirror: true },
    { c: [0.44, 0.66, 0.9], r: [0.26, 0.1, 0.2], a: 0.06 * b, dir: fwd, cav: 0, mirror: true },
    // the bosses of the forehead and the furrow between them
    { c: [0.3, 0.9, 0.55], r: [0.22, 0.15, 0.25], a: 0.04 * b, cav: 0, mirror: true },
    { c: [0, 0.66, 0.98], to: [0, 0.96, 0.45], r: [0.06, 0.1, 0.12], a: -0.05 * b, cav: 0.5 },
    // the bridge of the nose: broad and flat, down to the leather
    { c: [0, 0.66, z(1.0)], to: [0, 0.44, z(1.5)], r: [0.16, 0.12, 0.2], a: 0.03 * ns, cav: 0 },
    // the fold from the inner corner of the eye down the side of the nose
    { c: [0.27, 0.36, z(1.02)], to: [0.31, 0.12, z(1.45)], r: [0.07, 0.08, 0.12], a: -0.04, cav: 0.35, mirror: true },
    // the nose leather, the wings of the nostrils, the nostrils
    { c: [0, 0.25, z(1.6)], r: [0.26 * ns, 0.14, 0.14], a: 0.08 * ns, cav: 0 },
    { c: [0.2 * ns, 0.17, z(1.55)], r: [0.1, 0.1, 0.11], a: 0.04 * ns, cav: 0, mirror: true },
    { c: [0.15 * ns, 0.17, z(1.64)], r: [0.065, 0.05, 0.08], a: 0.07, dir: back, cav: 2.2, mirror: true },
    // the whisker pads and the cleft between them
    { c: [0.3 * W, -0.15, z(1.52)], r: [0.27, 0.22, 0.24], a: 0.11 * pd, cav: 0, mirror: true },
    { c: [0, 0.06, z(1.66)], to: [0, -0.4, z(1.6)], r: [0.04, 0.07, 0.1], a: 0.045, dir: back, cav: 1.5 },
    // cheekbones, the hollow under them, the temples
    { c: [0.9 * f.cheek, 0.14, 0.55], r: [0.3, 0.26, 0.36], a: 0.06, cav: 0, mirror: true },
    { c: [0.68, -0.25, 0.95], r: [0.2, 0.22, 0.22], a: -0.05, cav: 0.2, mirror: true },
    { c: [0.88, 0.62, 0.3], r: [0.2, 0.22, 0.3], a: -0.04, cav: 0.1, mirror: true },
  ];
  // a coarse head keeps the masses and loses the small cuts
  if (r <= 1) return feats.filter((q) => Math.abs(q.a) >= 0.07 && Math.min(q.r[0], q.r[1], q.r[2]) >= 0.14);
  // where no eyeball is modelled apart, the carving gives one
  if (r === 2) feats.push({ c: [0.47, 0.4, EYE_Z], r: [0.12 * ey, 0.085 * ey, 0.14], a: 0.08, dir: fwd, cav: -0.3, mirror: true });
  // a closed mouth: the line of the lips
  if (!open) feats.push({ c: [0.12, lipY(f) + 0.02, z(1.56)], to: [0.56 * W, -0.4, z(0.92)], r: [0.05, 0.045, 0.08], a: -0.025, cav: 1.2, mirror: true });
  return feats;
}

/**
 * Draw the head. `H = { C, R, hs }`, `o` = `{ face, open (degrees the jaw drops; true = 16), tongue, ears }`,
 * `R` = the resolution table of cat.js. Returns key points in the caller's frame: `mouth` (between the front
 * teeth), `crown`, `nose`, `chin`, `jaw` (the hinge), `brow`, and `W` / `Wd` (head units to the caller's frame).
 */
export function lionHead(g, F, H, R, o = {}) {
  const r = R.r;
  const res = RES[r];
  const f = faceOf(o.face);
  const hs = H.hs;
  const W = (p) => add(H.C, mv(H.R, [p[0] * hs, p[1] * hs, p[2] * hs]));
  const Wd = (d) => mv(H.R, d);
  const open = Math.max(0, o.open === true ? 16 : o.open || 0);
  const merged = res.jawU === 0;
  const zf = muzzleZ(f);

  // ------------------------------------------------------------------ the skull and the upper jaw
  const loft = new Loft(skullStations(f, merged), { axis: [0, 0, 1] });
  const nphi = R.k(res.U, 6) & ~1;
  const ns = R.k(res.V, 5);
  // two thirds of the rows on the face (from the brow line forward)
  // a fifth of the rows on the cranium, the rest on the face; the blunt end of the muzzle gets its own share
  const knots = [[0, 0], [0.2, 5], [0.42, 7], [0.74, 10], [0.9, 12], [1, 13]];
  const sAt = (t) => {
    for (let i = 1; i < knots.length; i++) if (t <= knots[i][0]) return knots[i - 1][1] + ((t - knots[i - 1][0]) / (knots[i][0] - knots[i - 1][0])) * (knots[i][1] - knots[i - 1][1]);
    return 13;
  };
  const { rows } = loft.rows({ ns, nphi, sAt });
  const cv = carve(rows, faceFeatures(f, r, open > 0), { closed: true, flip: true });
  // the roof of the mouth is in shade when the jaw is down
  const cav = cv.cav.map((row, i) => row.map((c, j) => {
    const p = rows[i][j];
    return c + (open > 0 && p[2] > 0.75 && p[1] < -0.32 && Math.abs(p[0]) < 0.45 * f.wide ? 1.2 : 0);
  }));
  grid(g, F, cv.P.map((row) => row.map(W)), { closed: true, flip: true, cav });

  // ------------------------------------------------------------------------------------ the eyes
  if (res.eyes >= 1) {
    const e = f.eye, gz = f.gaze === undefined ? 1 : f.gaze;
    for (const s of [-1, 1]) {
      // the floor of the carved socket: the grid point nearest to the eye's place on the face
      const want = [s * 0.47, 0.4];
      let best = null, bd = 1e9;
      for (let i = 0; i < cv.P.length; i++) {
        for (let j = 0; j < cv.P[i].length; j++) {
          const p = cv.P[i][j];
          const d = (p[0] - want[0]) ** 2 + (p[1] - want[1]) ** 2 + ((p[2] - EYE_Z) * 0.5) ** 2;
          if (d < bd) {
            bd = d;
            best = p;
          }
        }
      }
      const zs = best ? best[2] : 0.9;
      // the ball looks a little outwards
      const fw = norm([s * 0.3, 0.0, 1]);
      const ax = [norm(cross([0, 1, 0], fw)), [0, 1, 0], fw];
      const c = [s * 0.47, 0.4, zs - 0.05];
      if (res.eyes === 1) {
        // a drilled pupil alone on the carved ball
        blob(g, F, W(madd(c, fw, 0.13)), [0.035 * hs, 0.035 * hs, 0.02 * hs], { seg: 5, rings: 3, axes: ax.map(Wd), cav: 2.2 });
        continue;
      }
      blob(g, F, W(c), [0.15 * e * hs, 0.125 * e * hs, 0.125 * hs], { seg: 12, rings: 8, axes: ax.map(Wd), cav: 0.05 });
      // the drilled pupil and the incised ring of the iris
      blob(g, F, W(madd(add(c, [0, 0.02 * (1 - gz) * e, 0]), fw, 0.108)), [0.04 * e * hs, 0.04 * e * hs, 0.024 * hs], { seg: 7, rings: 4, axes: ax.map(Wd), cav: 2.4 });
      // the lids: two folds from the inner to the outer corner
      const side = ax[0];
      const P = (x, y, zz) => add(add(add(c, mul(side, x * s)), [0, y, 0]), mul(fw, zz));
      const inner = P(-0.17 * e, -0.035, 0.07), outer = P(0.18 * e, 0.02, 0.03);
      const lid = (lift, rad, fwd) => {
        // an arc of nine points: an almond, not a hexagon
        const pts = [], rr = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8, arch = Math.sin(Math.PI * t) ** 0.8;
          pts.push(P(mix(-0.17, 0.18, t) * e, mix(-0.035, 0.02, t) + lift * arch, mix(0.07, 0.03, t) + (fwd - 0.05) * arch));
          const r0 = rad * (0.4 + 0.7 * arch) * hs;
          rr.push([i, r0, r0]);
        }
        tube(g, F, pts.map(W), rr, {
          seg: 6,
          ref: Wd(fw),
          startCap: 'pole',
          endCap: 'pole',
          cav: (t, a) => 0.1 + 0.3 * Math.max(0, -Math.cos(a)),
        });
      };
      // hooded under a heavy upper lid (the stern look of the Empire lions), or wide open and staring
      lid(0.118 * e * gz, 0.044 * (1.5 - 0.5 * gz), 0.105);
      lid(-0.1 * e * (0.5 + 0.5 * gz), 0.03, 0.095);
    }
  }

  // ------------------------------------------------------------------------------------ the ears
  if (res.ears && o.ears !== false) {
    const m = res.ears >= 2 ? 12 : 8;
    const ek = f.ear || 1, laid = ek < 1 ? 1 : 0;
    for (const s of [-1, 1]) {
      const c = [s * (0.74 + 0.06 * laid), 0.8 - 0.1 * laid, -0.2 - 0.14 * laid];
      // the cup opens forwards and outwards (sideways when the ears are laid back)
      const n = norm([s * (0.5 + 0.35 * laid), 0.1 + 0.1 * laid, 0.86 - 0.3 * laid]);
      const up = norm(sub([s * 0.3, 1, 0], mul(n, n[0] * s * 0.3 + n[1])));
      const sd = cross(up, n);
      const ring = (k, back) => {
        const row = [];
        for (let j = 0; j < m; j++) {
          const a = (j / m) * TAU;
          row.push(W(add(add(c, mul(n, back * ek)), add(mul(sd, Math.sin(a) * 0.25 * k * ek), mul(up, Math.cos(a) * 0.3 * k * ek)))));
        }
        return row;
      };
      const pole = (back) => new Array(m).fill(W(add(c, mul(n, back * ek))));
      // front (concave, shaded) to back (convex)
      const P = [pole(-0.05), ring(0.62, 0.0), ring(1, 0.06), ring(0.86, -0.1), ring(0.45, -0.2), pole(-0.24)];
      const cav2 = [1.0, 0.75, 0.15, 0.1, 0.1, 0.1].map((v) => new Array(m).fill(v));
      grid(g, F, P, { closed: true, flip: s < 0, cav: cav2 });
    }
  }

  // ------------------------------------------------------------------------------------- the jaw
  const hinge = [0, -0.3, 0.1];
  const co = Math.cos(open * DEG), si = Math.sin(open * DEG);
  // rotate a point about the hinge (x axis): the chin drops
  const J = (p) => {
    const y = p[1] - hinge[1], zz = p[2] - hinge[2];
    return [p[0], hinge[1] + y * co - zz * si, hinge[2] + y * si + zz * co];
  };
  const jw = f.wide * f.chin;
  const top = -0.39, D = f.deep;
  // points on the cranium and on the jaw for what lies on them (a row of curls): station, angle, lift (head units)
  const Jd = (d) => [d[0], d[1] * co - d[2] * si, d[1] * si + d[2] * co];
  const skullAt = (st, phi, d = 0) => ({ p: W(loft.at(st, phi, d)), n: Wd(loft.normal(st, phi)) });
  let jawAt = skullAt;
  if (!merged) {
    const jst = [
      [0.1, top, -0.74, 0.7], [0.5, top, -0.82, 0.68], [0.85, top, -0.88 * D, 0.58 * jw], [zf(1.1), top, -0.93 * D, 0.5 * jw],
      [zf(1.28), top - 0.01, -0.95 * D, 0.46 * jw], [zf(1.4), top - 0.03, -0.9 * D, 0.38 * jw], [zf(1.46), top - 0.12, -0.78 * D, 0.2 * jw], [zf(1.48), -0.6, -0.66, 0.03],
    ].map(([z, tp, bt, w]) => ({ p: [0, (tp + bt) / 2, z], w, up: (tp - bt) / 2, lo: (tp - bt) / 2, e: 0.82 }));
    const jl = new Loft(jst, { axis: [0, 0, 1] });
    jawAt = (st, phi, d = 0) => ({ p: W(J(jl.at(st, phi, d))), n: Wd(Jd(jl.normal(st, phi))) });
    const ju = R.k(res.jawU, 5) & ~1;
    const jr = jl.rows({ ns: R.k(res.jawV, 3), nphi: ju, capStart: 0.1 });
    const feats = r >= 2 ? [
      // the chin and the lower lip
      { c: [0, -0.8 * D, zf(1.4)], r: [0.26, 0.18, 0.2], a: 0.07 * f.chin, cav: 0 },
      { c: [0.2, top - 0.05, zf(1.42)], to: [0.5 * jw, top - 0.04, zf(0.95)], r: [0.08, 0.05, 0.1], a: 0.03, cav: 0, mirror: true },
    ] : [];
    const jc = carve(jr.rows, feats, { closed: true, flip: true });
    const jcav = jc.cav.map((row) => row.map((c, j) => {
      const phi = (j / ju) * TAU;
      // the top of the jaw (inside the mouth) is dark
      return c + (Math.cos(phi) > 0.6 ? (open > 0 ? 1.2 : 0.7) : 0);
    }));
    grid(g, F, jc.P.map((row) => row.map((p) => W(J(p)))), { closed: true, flip: true, cav: jcav });
    if (open > 0 && r >= 2 && o.tongue !== false) {
      // the tongue, lying in the jaw
      const pts = [[0, top + 0.02, 0.45], [0, top + 0.05, zf(0.9)], [0, top + 0.05, zf(1.2)], [0, top + 0.02, zf(1.34)]].map((p) => W(J(p)));
      tube(g, F, pts, [[0, 0.3 * hs, 0.08 * hs], [1, 0.28 * hs, 0.07 * hs], [2, 0.24 * hs, 0.06 * hs], [3, 0.12 * hs, 0.035 * hs]], {
        seg: r >= 3 ? 8 : 6,
        ref: Wd([0, 1, 0]),
        endCap: true,
        capRings: 1,
        startCap: 'pole',
        cav: () => 0.8,
      });
    }
    if (res.teeth && open > 0) {
      // canines above and below, the front teeth between them, the cheek teeth behind
      const tooth = (p, d, h, rad) => turned(g, F, W(p), Wd(d), [[rad * hs, 0], [rad * 0.72 * hs, h * 0.5 * hs], [rad * 0.12 * hs, h * hs]], res.teeth >= 2 ? 6 : 4);
      const upD = norm([0, co, si]);
      for (const s of [-1, 1]) {
        tooth([s * 0.3 * f.wide, -0.36, zf(1.47)], [0, -1, 0.05], 0.3, 0.07);
        tooth(J([s * 0.23 * f.wide, top - 0.02, zf(1.36)]), upD, 0.25, 0.06);
      }
      if (res.teeth >= 2) {
        for (let i = 0; i < 6; i++) {
          const x = (i - 2.5) * 0.066 * f.wide;
          tooth(J([x, top - 0.02, zf(1.42) - Math.abs(x) * 0.2]), upD, 0.075, 0.03);
          tooth([x, -0.38, zf(1.54) - Math.abs(x) * 0.3], [0, -1, 0], 0.07, 0.03);
        }
        for (const s of [-1, 1]) for (const zz of [0.9, 1.08]) tooth(J([s * 0.38 * f.wide, top - 0.02, zf(zz)]), upD, 0.09, 0.05);
      }
    }
  }
  const lipU = [0, lipY(f), zf(1.56)], lipL = J([0, top, zf(1.42)]);
  return {
    mouth: W([0, (lipU[1] + lipL[1]) / 2, (lipU[2] + lipL[2]) / 2 - 0.1]),
    mouthSide: (s) => W([s * 0.52 * f.wide, (lipU[1] + lipL[1]) / 2 + 0.02, zf(1.05)]),
    crown: W([0, 1.0, -0.1]),
    nose: W([0, 0.2, zf(NOSE_Z + 0.06)]),
    brow: W([0, 0.72, 0.95]),
    chin: W(J([0, -0.86 * D, zf(1.25)])),
    jaw: W(hinge),
    skullAt,
    jawAt,
    W,
    Wd,
  };
}

export { RES as HEAD_RES };
