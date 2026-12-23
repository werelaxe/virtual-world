/**
 * The faces of the beasts pressed in clay (clay.js): the carved step of head.js. One function per kind of face:
 *
 * - `lionFace`: the lions of the Empire and their Italian models: a broad flat nose bridge running down from the
 *   furrow between two swollen brows, deep-set round eyes with lids and a drilled pupil, the nose leather with its
 *   comma-shaped nostrils, two whisker pads with the cleft between them, an open mouth with the lips drawn back
 *   from the teeth. The same masses, drawn longer and smoother, make the lioness of Bank Bridge;
 * - `guardianFace`: the Manchurian guardian lions (Shi-Tsza): a wide mask with bulging eyes under cloud-shaped
 *   brows, a short flat nose with round wings, a mouth like a frog's, open to the ears, the tongue on its floor.
 *
 * Head units: 1 = half the width of the skull (`hs` metres), +x across, +y the crown, +z the nose; `H = { C, R, hs }`
 * places them. Every function returns the key points of head.js `lionHead` (`mouth`, `nose`, `chin`, `crown`,
 * `brow`) and `region`, the box the face is skinned in.
 */
import { add, sub, mv, DEG, mix } from '../../src/world/landmark/kit/beast/mesh.js';

/** Placing helpers for the head frame `H`: points, lengths and axes from head units. */
export function headFrame(H) {
  // `sy`: a broad, short face (or a long one): the heights in the head, scaled; `sz`: a deep head: the same from ear to nose
  const hs = H.hs, sy = H.sy || 1, sz = H.sz || 1;
  const at = (x, y, z) => add(H.C, mv(H.R, [x * hs, y * hs * sy, z * hs * sz]));
  const ax = [mv(H.R, [1, 0, 0]), mv(H.R, [0, 1, 0]), mv(H.R, [0, 0, 1])];
  return { hs, at, ax, s: (v) => v * hs, r: (a, b, c) => [a * hs, b * hs * sy, c * hs * sz] };
}

/**
 * The head of a lion. `f`: the proportions (head.js `FACES`: `long`, `wide`, `brow`, `pads`, `eye`, `nose`, `cheek`,
 * `chin`, and `sad`: how far the inner ends of the brows are drawn up, `smile`: how far the corners of the mouth, `fang`: how
 * long the fangs are, 0.6; `eyeX`, `eyeY`: where the eyes sit, 0.5 and 0.36, the brows go with them; `jowl`: flesh beside
 * the mouth, 0; `iris: false`: only the drilled pupil, for a face looked at from close by, where the thin ring of the
 * iris is finer than the triangles; `plane`: how far the forehead is filled out to one line with the nose, 0; `soft`: how far
 * the brows melt into the forehead, 0; `grind`: blunt small teeth, and none in the upper row but the fangs;
 * `teeth: false`: none at all).
 * `o`: `open` (degrees the jaw drops), `tongue: false`, `ears`, `pupil: false` (blank eyeballs, as the antique lions
 * have).
 */
export function lionFace(C, H, f, o = {}) {
  const { hs, at, ax, r } = headFrame(H);
  const open = Math.max(0, o.open === true ? 16 : o.open || 0);
  const z = (v) => (v > 0.6 ? 0.6 + (v - 0.6) * f.long : v);
  const W = f.wide, b = f.brow, ck = f.cheek, ns = f.nose, pd = f.pads;
  const fang = f.fang === undefined ? 0.6 : f.fang;
  const sad = f.sad || 0, smile = f.smile === undefined ? 0.5 : f.smile;
  const E = (x, y, zz, rx, ry, rz, k, more) => C.ell(at(x, y, zz), r(rx, ry, rz), { ax, k: k * hs, ...more });
  const L = (pts, st, k, more) => C.chain(pts.map((p) => at(p[0], p[1], p[2])), st.map((q) => [q[0], ...q.slice(1).map((v) => v * hs)]), { k: k * hs, x: ax[0], ...more });
  const D = (p, q, rad, a, more) => C.dent(at(p[0], p[1], p[2]), typeof rad === 'number' ? rad * hs : r(...rad), a * hs, { to: q ? at(q[0], q[1], q[2]) : undefined, ax, ...more });
  const two = (fn) => {
    fn(-1);
    fn(1);
  };

  // ------------------------------------------------------------------- the skull, the cheeks, the bar of the nose
  // (heights measured on the lion of Lion Bridge: the eyes at 0.36, the nostrils half a unit under them, the lip a
  // whole unit, the chin two)
  E(0, 0.2, -0.12, 0.98 * ck, 0.86, 1.0, 0.2);
  E(0, 0.14, 0.4, 0.9 * ck, 0.78, 0.56, 0.25);
  two((s) => {
    E(s * 0.6 * ck, -0.26, 0.34, 0.36 * ck, 0.56, 0.52, 0.22);
    E(s * 0.52 * ck, -0.12, 0.62, 0.3 * ck, 0.36, 0.34, 0.2);
    if (f.jowl) E(s * 0.64 * ck, -0.62, 0.32, 0.34 * f.jowl, 0.5 * f.jowl, 0.46 * f.jowl, 0.25);
  });
  // the muzzle: a block rounded in front, and over it the broad flat bridge that widens to the nostrils
  L([[0, -0.06, 0.45], [0, -0.22, z(0.95)], [0, -0.32, z(1.3)]], [[0, 0.62 * W, 0.42, 0.42], [1, 0.52 * W, 0.34, 0.3], [2, 0.42 * W, 0.24, 0.24]], 0.18);
  L([[0, 0.62, 0.58], [0, 0.42, z(0.94)], [0, 0.17, z(1.2)], [0, -0.01, z(1.42)]], [[0, 0.21, 0.14, 0.3], [1, 0.24 * ns, 0.13, 0.3], [2, 0.25 * ns, 0.13, 0.28], [3, 0.27 * ns, 0.12, 0.2]], 0.09);
  if (f.plane) L([[0, 1.2, 0.5], [0, 0.88, 0.62 + 0.14 * f.plane], [0, 0.5, z(0.86 + 0.12 * f.plane)], [0, 0.17, z(1.2)]], [[0, 0.4, 0.05, 0.3], [1, 0.36, 0.08, 0.35], [2, 0.27, 0.12, 0.35], [3, 0.24, 0.1, 0.3]], 0.16, { n: 5 });
  // the whisker pads, swollen like two eggs, hanging over the lower lip; behind them the lip runs to its corner
  two((s) => {
    E(s * 0.31 * W, -0.42, z(1.25), 0.31 * W * pd, 0.3 * pd, 0.31, 0.05);
    E(s * 0.47 * W, -0.42, z(0.98), 0.25 * W, 0.27, 0.36, 0.12);
    E(s * 0.6 * W, -0.42 + 0.05 * smile, 0.66, 0.18, 0.18, 0.28, 0.2);
  });
  // the lower eyelid's cushion and the cheek
  two((s) => E(s * 0.52, 0.08, 0.76, 0.24, 0.16, 0.18, 0.14));

  // ----------------------------------------------------------------------------------- the lower jaw and the mouth
  const hinge = [0, -0.5, 0.0];
  const co = Math.cos(open * DEG), si = Math.sin(open * DEG);
  const J = (x, y, zz) => {
    const dy = y - hinge[1], dz = zz - hinge[2];
    return [x, hinge[1] + dy * co - dz * si, hinge[2] + dy * si + dz * co];
  };
  const jw = W * f.chin;
  const top = -0.64;
  L([J(0, top - 0.18, 0.05), J(0, top - 0.24, 0.55), J(0, top - 0.24, z(0.9)), J(0, top - 0.24, z(1.18))], [[0, 0.7, 0.26, 0.3], [1, 0.62 * jw, 0.26, 0.26], [2, 0.54 * jw, 0.24, 0.25], [3, 0.38 * jw, 0.22, 0.22]], 0.1);
  E(...J(0, top - 0.3, z(1.2)), 0.27 * jw, 0.21 * f.deep, 0.2, 0.1);
  D(J(-0.3 * jw, top - 0.13, z(1.34)), J(0.3 * jw, top - 0.13, z(1.34)), [0.05, 0.05, 0.1], -0.035);
  // where the jaw hangs on the cheeks: the skin stretched over the corner of the mouth
  two((s) => {
    const c = J(s * 0.6 * jw, top - 0.1, 0.45);
    L([[s * 0.68 * ck, -0.3, 0.36], [s * 0.68 * W, (-0.46 + c[1]) / 2, 0.5], c], [[0, 0.2, 0.22], [1, 0.13, 0.17], [2, 0.16, 0.18]], 0.14);
  });
  const lipL = J(0, top, z(1.3));
  const lipU = [0, -0.6, z(1.36)];
  if (open > 2) {
    // the hollow of the mouth: from the throat to the lips, as high as the jaw stands open
    const back = [0, -0.62, 0.42], mid = J(0, top + 0.02, z(0.9)), front = J(0, top + 0.03, z(1.3));
    const cy = (a, y) => (a + y) / 2;
    const hh = (a, y) => Math.max(0.03, (y - a) / 2);
    L([[0, back[1], back[2]], [0, cy(mid[1], -0.55), z(0.88)], [0, cy(front[1], -0.58), z(1.22)], [0, cy(front[1], -0.6), z(1.7)]], [[0, 0.4 * W, 0.05], [1, 0.44 * W, hh(mid[1], -0.53)], [2, 0.38 * W, hh(front[1], -0.56)], [3, 0.4 * W, hh(front[1], -0.6) + 0.02]], 0.05, { cut: true });
    two((s) => L([[s * 0.3 * W, -0.62, 0.5], [s * 0.58 * W, -0.6 + 0.06 * smile, 0.68], [s * 0.62 * W, cy(mid[1], -0.56), z(0.94)]], [[0, 0.1, 0.05], [1, 0.12, 0.05], [2, 0.16, hh(mid[1], -0.56) * 0.8]], 0.05, { cut: true }));
    if (o.tongue !== false) L([J(0, top - 0.04, 0.42), J(0, top + 0.03, z(0.75)), J(0, top + 0.03, z(1.0)), J(0, top - 0.03, z(1.16))], [[0, 0.28, 0.09], [1, 0.26, 0.09], [2, 0.22, 0.08], [3, 0.12, 0.05]], 0.03, { cut: false });
    // the lower lip: a roll round the edge of the jaw
    const roll = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      const x = Math.cos(a), fw = Math.sin(a) ** 0.7;
      roll.push(J(x * mix(0.64, 0.5, fw) * jw, top + 0.0 + 0.05 * (1 - fw), z(mix(0.55, 1.29, fw))));
    }
    L(roll, [[0, 0.05], [4, 0.05], [8, 0.05]], 0.08, { x: ax[1] });
    // teeth: the fangs, the row between them, the cheek teeth behind the lower lip
    const tooth = (p, q, rad) => L([p, [mix(p[0], q[0], 0.5), mix(p[1], q[1], 0.5), mix(p[2], q[2], 0.5) + 0.01], q], [[0, rad], [1, rad * 0.8], [2, rad * 0.25]], 0.015, { n: 2 });
    if (f.teeth !== false) two((s) => {
      tooth([s * 0.27 * W, -0.56, z(1.32)], [s * 0.265 * W, -0.68 - 0.2 * fang, z(1.34)], 0.055 + 0.02 * fang);
      tooth(J(s * 0.27 * jw, top - 0.03, z(1.14)), J(s * 0.27 * jw, top + 0.14 + 0.12 * fang, z(1.18)), 0.065);
      for (const [x, zz, h] of [[0.4, 1.02, 0.11], [0.45, 0.86, 0.12], [0.49, 0.7, 0.09]]) tooth(J(s * x * jw, top - 0.03, z(zz)), J(s * x * jw, top + h, z(zz)), 0.08);
    });
    if (f.teeth !== false) for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.068;
      if (f.grind) {
        E(...J(x * jw, top + 0.05, z(1.21) - Math.abs(x) * 0.25), 0.034, 0.055, 0.034, 0.012);
        continue;
      }
      tooth(J(x * jw, top - 0.03, z(1.2) - Math.abs(x) * 0.25), J(x * jw, top + 0.12, z(1.22) - Math.abs(x) * 0.25), 0.052);
      tooth([x * W, -0.58, z(1.4) - Math.abs(x) * 0.3], [x * W, -0.7, z(1.41) - Math.abs(x) * 0.3], 0.04);
    }
  } else {
    // a closed mouth: the line of the lips, drawn up at its corners
    two((s) => {
      C.chain([at(0, -0.6, z(1.5)), at(s * 0.3 * W, -0.65, z(1.42)), at(s * 0.52 * W, -0.6, z(1.02)), at(s * 0.68 * W, -0.5 + 0.08 * smile, 0.66)], [[0, 0.02 * hs, 0.024 * hs], [1, 0.05 * hs, 0.022 * hs], [2, 0.05 * hs, 0.022 * hs], [3, 0.03 * hs, 0.014 * hs]], { k: 0.05 * hs, cut: true, x: ax[0], n: 4 });
    });
  }

  // ------------------------------------------------------------------------------------------------- the nose
  // the leather grows out of the bridge without a step, spreads in two wings and runs down in a long wedge to the lip
  E(0, -0.03, z(1.46), 0.25 * ns, 0.12, 0.12, 0.07);
  L([[0, -0.06, z(1.47)], [0, -0.24, z(1.49)], [0, -0.42, z(1.42)]], [[0, 0.2 * ns, 0.12], [1, 0.12 * ns, 0.1], [2, 0.045, 0.06]], 0.05);
  two((s) => {
    // the wing of the nostril, and the nostril: a comma opening outwards under it
    L([[s * 0.17 * ns, -0.02, z(1.52)], [s * 0.27 * ns, -0.07, z(1.45)], [s * 0.3 * ns, -0.16, z(1.33)]], [[0, 0.08, 0.07], [1, 0.09, 0.08], [2, 0.05, 0.05]], 0.05);
    L([[s * 0.1 * ns, -0.2, z(1.63)], [s * 0.17 * ns, -0.15, z(1.58)], [s * 0.26 * ns, -0.17, z(1.48)], [s * 0.33 * ns, -0.25, z(1.38)]], [[0, 0.025], [1, 0.045], [2, 0.042], [3, 0.02]], 0.03, { cut: true, x: ax[1] });
    // from the nostril the edge of the pad swings out and down
    D([s * 0.3 * ns, -0.24, z(1.42)], [s * 0.46 * W, -0.14, z(1.12)], 0.06, -0.03);
    // three rows of the roots of the whiskers
    if (o.whiskers !== false) for (let i = 0; i < 7; i++) C.dent(at(s * (0.36 + 0.1 * (i % 3) - 0.02 * Math.floor(i / 3)) * W, -0.32 - 0.095 * Math.floor(i / 3), z(1.52 - 0.1 * (i % 3))), 0.028 * hs, -0.016 * hs, { ax });
  });
  // the cleft from the nose to the lip
  D([0, -0.4, z(1.54)], [0, -0.68, z(1.48)], [0.05, 0.05, 0.14], -0.1);
  // the flat top of the bridge and the hollows on either side of it
  D([0, 0.46, z(1.02)], [0, 0.12, z(1.38)], [0.1, 0.08, 0.1], -0.016);
  two((s) => D([s * 0.35 * ns, 0.22, z(0.95)], [s * 0.38 * ns, -0.06, z(1.2)], [0.09, 0.1, 0.12], -0.05));

  // -------------------------------------------------------------------------------------------- the eyes, the brows
  const ey = f.eye;
  const ex = f.eyeX || 0.5, eyy = f.eyeY || 0.36, ez = 0.82 - 0.35 * (ex - 0.5);
  const bx = ex - 0.5, by = eyy - 0.36; // the brows go with the eyes
  two((s) => {
    // the socket and the ball in it, looking a little outwards
    E(s * (ex + 0.02), eyy, ez + 0.22, 0.27 * ey, 0.2 * ey, 0.17, 0.1, { cut: true });
    const R = 0.17 * ey, yaw = 0.2;
    E(s * ex, eyy, ez, R, R, R, 0.014);
    // a point on a ball of the radius `rr` round the eye: `a` = towards the temple, `e` = up (degrees)
    const on = (rr, a, e) => {
      const al = a * DEG + yaw, el = e * DEG;
      return [s * (ex + Math.sin(al) * Math.cos(el) * rr), eyy + Math.sin(el) * rr, ez + Math.cos(al) * Math.cos(el) * rr];
    };
    if (o.pupil !== false) {
      // the drilled pupil and the ring of the iris
      const pin = f.iris === false ? 1.35 : 1;
      E(...on(R * 1.04, -3, 3), 0.055 * ey * pin, 0.06 * ey * pin, 0.06, 0.012, { cut: true });
      const ring = [];
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ring.push(on(R * 1.03, -3 + 40 * Math.cos(a), 3 + 40 * Math.sin(a)));
      }
      if (f.iris !== false) L(ring, [[0, 0.024], [8, 0.024]], 0.016, { cut: true, x: ax[2] });
    }
    // the lids: two folds lying on the ball from the inner to the outer corner, the upper one heavier
    const lid = (peak, rad, out) => {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, a = Math.sin(Math.PI * t) ** 0.8;
        pts.push(on(R + 0.012 + out * a, mix(-78, 74, t), mix(-14 + 6 * sad, 4 - 16 * sad, t) + peak * a));
      }
      L(pts, [[0, rad * 0.6], [4, rad], [8, rad * 0.6]], 0.045, { x: ax[2] });
    };
    lid(40 * (f.gaze === undefined ? 1 : f.gaze), 0.05, 0.012);
    lid(-31, 0.036, 0.004);
    // the brow: a swollen boss beside the furrow, then the arch running out over the eye to the temple
    E(s * (0.27 + bx * 0.5), 0.68 + by + 0.08 * sad, 0.84, 0.18, 0.2 + 0.03 * sad, 0.17 * b, 0.06 + 0.14 * (f.soft || 0));
    L([[s * (0.26 + bx * 0.5), 0.64 + by + 0.12 * sad, 0.88], [s * (0.47 + bx), 0.72 + by + 0.02 * sad, 0.84 - 0.35 * bx], [s * (0.7 + bx), 0.64 + by - 0.05 * sad, 0.68 - 0.6 * bx], [s * (0.86 + bx * 0.6), 0.42 + by - 0.1 * sad, 0.46]], [[0, 0.09 * b, 0.1], [1, 0.08 * b, 0.085], [2, 0.075 * b, 0.08], [3, 0.05, 0.06]], 0.06);
    // the bosses of the forehead above
    E(s * 0.32, 0.82, 0.55, 0.27, 0.19, 0.26, 0.12);
    // the fold under the eye
    D([s * (0.33 + bx), 0.24 + by, 0.98], [s * (0.66 + bx), 0.16 + by, 0.84 - 0.5 * bx], [0.05, 0.045, 0.08], -0.03);
    // the temple
    D([s * 0.86, 0.36, 0.3], null, [0.2, 0.25, 0.25], -0.05);
  });
  // the furrow between the brows, running up over the forehead
  D([0, 0.46, 1.0], [0, 0.98, 0.5], [0.07, 0.1, 0.14], -0.1 * b);
  if (sad > 0.2) two((s) => D([s * 0.08, 0.86, 0.74], [s * 0.4, 0.82, 0.72], [0.05, 0.035, 0.08], -0.03 * sad));

  // --------------------------------------------------------------------------------- the beard: small locks under the chin
  if (o.beard) {
    const n = 9, locks = [];
    // the hair of the throat stands out as far as the chin: a lock that would run inside it lies on it instead
    const lie = (p, lift) => {
      let q = at(...p);
      const step = sub(at(0, 0, 0.05), at(0, 0, 0));
      for (let i = 0; i < 16; i++) {
        const act = C.near(q, 0.3 * hs);
        if (!act.length || C.dist(act, q[0], q[1], q[2]) > lift * hs) break;
        q = add(q, step);
      }
      return q;
    };
    for (let i = 0; i < n; i++) {
      const v = (i / (n - 1)) * 2 - 1, lag = i % 2 ? 0.16 : 0, len2 = (0.42 - 0.1 * v * v + (i % 3) * 0.04) * o.beard;
      const x = v * 0.44 * jw, zz = z(1.22) - 0.42 * v * v - lag;
      const p = [J(x * 0.9, top - 0.34, zz), J(x + 0.03 * Math.sin(i * 2.1), top - 0.5 - 0.3 * len2, zz + 0.05), J(x * 1.05 - 0.04 * Math.sin(i * 2.1), top - 0.5 - 0.75 * len2, zz + 0.02), J(x * 1.1 + 0.05 * Math.sin(i * 1.3), top - 0.5 - len2, zz - 0.06)];
      locks.push([at(...p[0]), lie(p[1], 0.035), lie(p[2], 0.035), lie(p[3], 0.02)]);
    }
    C.table = null;
    for (const p of locks) C.chain(p, [[0, 0.09 * hs, 0.06 * hs], [1, 0.11 * hs, 0.07 * hs], [2, 0.08 * hs, 0.055 * hs], [3, 0.03 * hs, 0.03 * hs]], { k: 0.02 * hs, x: ax[0], strands: 3, sd: 0.016 * hs, n: 4 });
  }

  // ------------------------------------------------------------------------------------------------- the ears
  if (o.ears) {
    const ek = f.ear || 1, laid = ek < 1 ? 1 : 0;
    two((s) => {
      // a cupped leaf: a shell round the hollow; laid back on a snarling lioness
      const root = [s * 0.68, 0.62, -0.1 - 0.12 * laid], tip = laid ? [s * 0.98, 0.98, -0.75] : [s * 0.92, 1.18, -0.2];
      const mid = [(root[0] + tip[0]) / 2 + s * 0.05, (root[1] + tip[1]) / 2 + 0.06, (root[2] + tip[2]) / 2];
      const face = laid ? [s * 0.8, 0.35, 0.35] : [s * 0.3, 0.05, 0.95];
      const hx = [ax[0], ax[1], ax[2]];
      const dir = (v) => [0, 1, 2].map((q) => hx[0][q] * v[0] + hx[1][q] * v[1] + hx[2][q] * v[2]);
      // across the ear: square to its run and to the way it opens
      const run = [tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]];
      const cr = [run[1] * face[2] - run[2] * face[1], run[2] * face[0] - run[0] * face[2], run[0] * face[1] - run[1] * face[0]];
      const X = dir(cr);
      L([root, mid, tip], [[0, 0.2 * ek, 0.13], [1, 0.25 * ek, 0.11], [2, 0.06, 0.05]], 0.08, { x: X });
      const off = 0.09;
      const sh = (p) => [p[0] + face[0] * off, p[1] + face[1] * off, p[2] + face[2] * off];
      L([sh([mix(root[0], mid[0], 0.35), mix(root[1], mid[1], 0.35), mix(root[2], mid[2], 0.35)]), sh(mid), sh([mix(mid[0], tip[0], 0.75), mix(mid[1], tip[1], 0.75), mix(mid[2], tip[2], 0.75)])], [[0, 0.09 * ek, 0.08], [1, 0.15 * ek, 0.09], [2, 0.05, 0.04]], 0.04, { cut: true, x: X });
    });
  }
  const mouthY = (lipU[1] + lipL[1]) / 2, mouthZ = (lipU[2] + lipL[2]) / 2;
  return {
    mouth: at(0, mouthY, mouthZ - 0.1),
    mouthSide: (s) => at(s * 0.54 * W, mouthY + 0.02, z(0.95)),
    nose: at(0, -0.02, z(1.58)),
    crown: at(0, 1.06, -0.1),
    brow: at(0, 0.72, 0.95),
    chin: at(...J(0, top - 0.48, z(1.12))),
    J: (x, y, zz) => at(...J(x, y, zz)),
    // the eyes are skinned finer than the face
    eyes: [-1, 1].map((s) => ({ c: at(s * ex, eyy, ez + 0.05), half: r(0.3 * ey, 0.24 * ey, 0.2), ax })),
    region: { c: at(0, -0.2, 0.82), half: r(1.12, 1.4, 0.98 + 0.7 * (f.long - 1)), ax },
  };
}
