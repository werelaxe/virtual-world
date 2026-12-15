/**
 * The atlas of the New Hermitage portico (A. Terebenev, 1846; docs/style/landmarks.md §4.2 `atlantes`): a naked
 * giant of polished grey granite carrying the entablature on raised, bent arms, the head bowed between them, a
 * fur cloth round the hips. Sculpted from overlapping ellipsoids (the muscle masses a visitor reads at 3 m:
 * pectorals, the rectus of the belly, obliques, lats, trapezius, deltoids, biceps, quadriceps, calves, glutes)
 * over capsule limbs, so the body reads as carved stone and not as a jointed mannequin.
 *
 * Stands on the origin of the current frame and faces +z; uses the current material. `free` picks the relaxed
 * leg (-1 right, +1 left) so neighbours are not clones. Near: about 8 000 triangles; mid: about 400.
 */

/**
 * @param {Object} k the landmark kit
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{h?: number, free?: number, furMat?: Object}} [o] `h`: height of the figure standing upright (4.65);
 *   `furMat`: material of the pelt (default: the current one)
 * @returns {{hands: number, toes: number[][]}} `hands`: height of the top of the hands (where the load sits);
 *   `toes`: tips of the two big toes (x, y, z), for the polished spots
 */
export function atlas(k, g, o = {}) {
  const H = o.h || 4.65;
  const fr = o.free === -1 ? -1 : 1;
  const near = g.near;
  const S = (n, m = 4) => g.seg(n, m, 3);
  const P = (p) => [p[0] * H, p[1] * H, p[2] * H];
  /** an ellipsoid in figure units; `aim` turns its y axis along a direction, `rz`/`rx` tilt it (degrees) */
  const blob = (c, r, opt = {}) => {
    if (opt.near && !near) return;
    g.push().at(c[0] * H, c[1] * H, c[2] * H);
    if (opt.aim) g.aim(opt.aim[0], opt.aim[1], opt.aim[2]);
    if (opt.rz) g.rotZ(opt.rz);
    if (opt.rx) g.rotX(opt.rx);
    k.ball(g, { rx: r[0] * H, ry: r[1] * H, rz: r[2] * H, segments: opt.seg || S(10, 5), rings: opt.rings || S(7, 3) });
    g.pop();
  };
  const limb = (a, b, ra, rb) => k.capsule(g, P(a), P(b), ra * H, rb * H, { segments: S(10, 5), rings: near ? 2 : 1 });
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const dir = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const toes = [];

  // ---------------------------------------------------------------- legs: one carries, the other is relaxed
  for (const side of [-1, 1]) {
    const relaxed = side === fr;
    const hip = [side * 0.085, 0.5, 0];
    const knee = relaxed ? [side * 0.1, 0.275, 0.045] : [side * 0.082, 0.272, 0.012];
    const ankle = relaxed ? [side * 0.112, 0.045, -0.004] : [side * 0.078, 0.045, -0.006];
    limb(hip, knee, 0.064, 0.044);
    limb(knee, ankle, 0.043, 0.027);
    const th = dir(hip, knee), sh = dir(knee, ankle);
    // quadriceps (front and outer swell of the thigh), the inner thigh, the knee cap
    blob(lerp(hip, knee, 0.5).map((v, i) => v + (i === 2 ? 0.024 : i === 0 ? side * 0.008 : 0)), [0.056, 0.12, 0.05], { aim: th, near: true });
    blob(lerp(hip, knee, 0.62).map((v, i) => v + (i === 0 ? -side * 0.03 : i === 2 ? 0.005 : 0)), [0.04, 0.085, 0.04], { aim: th, near: true });
    blob([knee[0], knee[1] + 0.012, knee[2] + 0.035], [0.024, 0.028, 0.018], { near: true, seg: 7, rings: 5 });
    // the calf: two heads behind the upper shin; the shin bone in front
    blob(lerp(knee, ankle, 0.3).map((v, i) => v + (i === 2 ? -0.026 : i === 0 ? -side * 0.006 : 0)), [0.042, 0.085, 0.04], { aim: sh, near: true });
    blob(lerp(knee, ankle, 0.38).map((v, i) => v + (i === 2 ? -0.018 : i === 0 ? side * 0.014 : 0)), [0.03, 0.07, 0.03], { aim: sh, near: true });
    // the foot, slightly turned out, and its toes
    const fz = ankle[2] + 0.05, fx = ankle[0] + side * 0.008;
    blob([fx, 0.027, fz], [0.037, 0.028, 0.072], { rz: 0, seg: S(9, 5), rings: S(6, 3) });
    blob([ankle[0], 0.05, ankle[2] - 0.01], [0.03, 0.03, 0.035], { near: true, seg: 7, rings: 5 });
    if (near) {
      for (let t = 0; t < 4; t++) {
        const tx = fx - side * 0.022 + side * t * 0.014, r = 0.009 - t * 0.0008;
        blob([tx, 0.011, fz + 0.07 - t * 0.006], [r, r, r * 1.3], { seg: 6, rings: 4 });
      }
      toes.push([(fx - side * 0.024) * H, 0.012 * H, (fz + 0.083) * H]);
    }
  }

  // ---------------------------------------------------------------- pelvis, buttocks and the fur cloth
  blob([0, 0.525, -0.005], [0.112, 0.075, 0.078]);
  for (const side of [-1, 1]) blob([side * 0.05, 0.49, -0.045], [0.06, 0.072, 0.055], { near: true });
  // the fur: a thick ragged band round the hips, longer in front, tied over one hip; carved matt against the
  // polished skin, so it reads as a pelt
  g.push();
  if (o.furMat) g.mat(o.furMat);
  g.push().at(0, 0, 0.002 * H).scale(1, 1, 0.86);
  k.lathe(g, {
    profile: [[0.124 * H, 0.425 * H], [0.132 * H, 0.465 * H], [0.128 * H, 0.525 * H], [0.112 * H, 0.565 * H], [0.098 * H, 0.578 * H]],
    segments: S(18, 8),
    lobes: near ? 15 : 0,
    lobeDepth: 0.18,
    crease: 50,
  });
  g.pop();
  blob([-fr * 0.025, 0.44, 0.1], [0.05, 0.055, 0.03], { rz: fr * 10, near: true, seg: 8, rings: 5 });
  blob([fr * 0.118, 0.54, 0.04], [0.034, 0.03, 0.034], { near: true, seg: 7, rings: 5 });
  if (near) {
    // a paw of the pelt hanging from the knot
    limb([fr * 0.126, 0.53, 0.045], [fr * 0.136, 0.42, 0.055], 0.017, 0.011);
  }
  g.pop();

  // ---------------------------------------------------------------- torso
  g.push().at(0, 0, -0.008 * H).scale(1, 1, 0.64);
  k.lathe(g, {
    profile: [
      [0.098 * H, 0.555 * H], [0.104 * H, 0.62 * H], [0.122 * H, 0.69 * H], [0.136 * H, 0.75 * H], [0.128 * H, 0.795 * H],
      [0.085 * H, 0.83 * H], [0.045 * H, 0.845 * H],
    ],
    segments: S(14, 8),
    crease: 70,
  });
  g.pop();
  for (const side of [-1, 1]) {
    // pectorals, pulled up towards the raised arms
    blob([side * 0.052, 0.748, 0.056], [0.06, 0.042, 0.03], { rz: side * -18 });
    // obliques over the hips
    blob([side * 0.082, 0.6, 0.018], [0.034, 0.055, 0.05], { near: true });
    // serratus under the arm, lats down the back
    blob([side * 0.098, 0.7, 0.025], [0.028, 0.05, 0.035], { near: true, rz: side * 15 });
    blob([side * 0.072, 0.7, -0.038], [0.058, 0.095, 0.04], { rz: side * 10, near: true });
    // trapezius rising to the neck under the load
    blob([side * 0.055, 0.822, -0.012], [0.07, 0.034, 0.045], { rz: side * -22 });
    // the rectus of the belly: three pairs of blocks
    if (near) for (const y of [0.615, 0.655, 0.695]) blob([side * 0.024, y, 0.06 - (y - 0.615) * 0.05], [0.022, 0.019, 0.013], { seg: 7, rings: 5 });
  }
  if (near) blob([0, 0.582, 0.058], [0.035, 0.022, 0.012], { seg: 7, rings: 4 });

  // ---------------------------------------------------------------- arms: raised, bent, the hands over the head
  let hands = 0;
  for (const side of [-1, 1]) {
    const sh = [side * 0.13, 0.812, 0];
    const elbow = [side * 0.203, 0.962, 0.042];
    const wrist = [side * 0.078, 1.055, 0.006];
    const hand = [side * 0.048, 1.075, 0.0];
    blob([side * 0.128, 0.812, 0.002], [0.05, 0.058, 0.052], { aim: dir(sh, elbow) });
    limb(sh, elbow, 0.042, 0.032);
    limb(elbow, wrist, 0.034, 0.024);
    // biceps in front, triceps behind, the forearm swelling below the elbow
    blob(lerp(sh, elbow, 0.55).map((v, i) => v + (i === 2 ? 0.02 : i === 0 ? -side * 0.006 : 0)), [0.034, 0.06, 0.034], { aim: dir(sh, elbow), near: true });
    blob(lerp(sh, elbow, 0.5).map((v, i) => v + (i === 2 ? -0.018 : i === 0 ? side * 0.008 : 0)), [0.03, 0.06, 0.03], { aim: dir(sh, elbow), near: true });
    blob(lerp(elbow, wrist, 0.28).map((v, i) => v + (i === 1 ? 0.008 : 0)), [0.036, 0.065, 0.036], { aim: dir(elbow, wrist), near: true });
    // the hand lies flat, palm up, under the load
    blob(hand, [0.036, 0.017, 0.032], { rz: side * 12, seg: S(8, 5), rings: S(5, 3) });
    hands = Math.max(hands, (hand[1] + 0.017) * H);
  }

  // ---------------------------------------------------------------- neck and the bowed head
  g.push().at(0, 0.832 * H, -0.004 * H).rotX(34);
  k.capsule(g, [0, 0, 0], [0, 0.05 * H, 0.004 * H], 0.042 * H, 0.036 * H, { segments: S(10, 6), rings: near ? 2 : 1 });
  // the head, its curly hair, brow, nose, jaw and ears
  blob([0, 0.098, 0.01], [0.047, 0.06, 0.054]);
  blob([0, 0.112, -0.006], [0.05, 0.054, 0.055], { seg: S(10, 6), rings: S(6, 4) });
  if (near) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, ring = i % 2;
      const yy = 0.12 + ring * 0.025, rr = ring ? 0.036 : 0.05;
      blob([Math.cos(a) * rr, yy, -0.006 + Math.sin(a) * rr * 0.95], [0.015, 0.013, 0.015], { seg: 6, rings: 4 });
    }
    blob([0, 0.113, 0.05], [0.04, 0.011, 0.014], { seg: 8, rings: 4 });
    blob([0, 0.09, 0.056], [0.009, 0.019, 0.013], { rx: -14, seg: 6, rings: 4 });
    blob([0, 0.06, 0.038], [0.032, 0.026, 0.03], { seg: 8, rings: 5 });
    for (const side of [-1, 1]) blob([side * 0.047, 0.098, 0.004], [0.008, 0.016, 0.011], { seg: 6, rings: 4 });
  }
  g.pop();

  return { hands, toes };
}
