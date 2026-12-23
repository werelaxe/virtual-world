/**
 * The two lying lions before the house of Countess Laval (English Embankment, 4), red granite, about 1810: after the Egyptian lions of
 * Nectanebo that stood at the fountain of Acqua Felice in Rome. Read off three photographs (Wikimedia Commons, category
 * "Sculptures of lions at Laval House"): the beast lies on its outer hip with its head turned square to the flank, the
 * soles of both hind feet on that side, one forepaw laid over the other; no locks: a smooth mantle over the shoulders with
 * its edge cut as a line, two flat lappets beside the cheeks, a roll of hair over the brow, ears like round dishes level with the eyes, a broad
 * snub nose and a drawn-in smile. The head is half as high again as the back.
 *
 * `u` = the length from the rump to the toes over 1.87, as with the sphinxes. The beast faces +z and looks to +x; its
 * twin is the mirror image.
 */
import { skeleton } from '../../src/world/landmark/kit/beast/cat.js';
import { faceOf } from '../../src/world/landmark/kit/beast/head.js';
import { paw } from './body.js';
import { headFrame, lionFace } from './face.js';

const TURN = 82, BOW = 9;

export function pressLaval(C, o = {}) {
  const u = o.unit || 1.42 / 1.87, p = (x, y, z) => [x * u, y * u, z * u];
  const f = { ...faceOf('classical'), long: 0.72, wide: 1.12, brow: 1.15, pads: 1.02, eye: 0.86, nose: 1.3, cheek: 1.08, chin: 1.1, jowl: 0.7, smile: 1.6, sad: 0, soft: 1, plane: 0, gaze: 0.55, iris: false, teeth: false, eyeX: 0.47, ...(o.f || {}) };
  const S = skeleton(u, { pose: 'lie', turn: TURN, bow: BOW, headU: 0.192, headAt: [0.655, 0.37, 0.15] });
  // the legs are not a pair: `F`, `H` of the side +1 are those the beast turns its head to
  const pt = (l) => l.map((q) => p(...q));
  S.legs = {
    F: { 1: pt([[0.16, 0.42, 0.2], [0.24, 0.32, 0.3], [0.22, 0.2, 0.34], [0.06, 0.2, 0.62], [0.015, 0.165, 0.68]]), [-1]: pt([[-0.18, 0.4, 0.16], [-0.27, 0.26, 0.3], [-0.27, 0.12, 0.34], [-0.06, 0.09, 0.66], [0.12, 0.075, 0.67]]) },
    H: { 1: pt([[0.13, 0.3, -0.62], [0.27, 0.34, -0.3], [0.33, 0.12, -0.6], [0.33, 0.075, -0.36]]), [-1]: pt([[-0.1, 0.25, -0.55], [0.1, 0.2, -0.3], [0.2, 0.08, -0.4], [0.3, 0.06, -0.2]]) },
  };
  const side = [-1, 0, 0];

  // the trunk: a long even barrel that sinks from the shoulders to the rump, the outer flank falling straight to the slab
  C.chain([[0.0, 0.17, -0.87], [0.0, 0.21, -0.8], [-0.01, 0.255, -0.62], [-0.02, 0.265, -0.36], [-0.02, 0.29, -0.1], [-0.01, 0.34, 0.08], [0.0, 0.4, 0.22], [0.02, 0.46, 0.31]].map((q) => p(...q)),
    [[0, 0.1 * u, 0.1 * u, 0.12 * u], [1, 0.2 * u, 0.17 * u, 0.2 * u], [2, 0.245 * u, 0.195 * u, 0.25 * u], [3, 0.245 * u, 0.22 * u, 0.26 * u], [4, 0.265 * u, 0.275 * u, 0.29 * u], [5, 0.29 * u, 0.29 * u, 0.34 * u], [6, 0.285 * u, 0.3 * u, 0.4 * u], [7, 0.235 * u, 0.25 * u, 0.36 * u]], { x: side, n: 8, cap: 0.6 });
  // the mantle: from the back of the skull over the shoulders, one smooth fall
  C.chain([p(0.02, 0.7, 0.33), p(-0.02, 0.62, 0.23), p(-0.02, 0.47, 0.08), p(-0.02, 0.36, -0.1)], [[0, 0.15 * u, 0.17 * u], [1, 0.225 * u, 0.2 * u], [2, 0.27 * u, 0.19 * u], [3, 0.24 * u, 0.15 * u]], { x: side, n: 8, k: 0.1 * u });
  // the block it was cut from: what lies on the slab is broad and flat below
  C.chain([p(-0.02, 0.07, -0.76), p(-0.03, 0.08, -0.55), p(-0.03, 0.08, -0.2), p(-0.03, 0.1, 0.2)], [[0, 0.17 * u, 0.12 * u], [1, 0.215 * u, 0.15 * u], [3, 0.24 * u, 0.15 * u]], { x: side, n: 3, k: 0.16 * u });
  // the breast under the chin, and the outer shoulder
  C.ell(p(0.02, 0.34, 0.36), [0.22 * u, 0.25 * u, 0.2 * u], { k: 0.1 * u });
  C.ell(p(-0.05, 0.54, 0.35), [0.2 * u, 0.22 * u, 0.2 * u], { k: 0.12 * u });
  C.ell(p(-0.16, 0.3, 0.2), [0.185 * u, 0.34 * u, 0.28 * u], { k: 0.09 * u });
  C.ell(p(0.18, 0.36, 0.2), [0.13 * u, 0.2 * u, 0.2 * u], { k: 0.07 * u });

  // the outer foreleg comes round the front along the slab; the other lies over it with its toes to the front
  const limb = (pts, st, k = 0.03, more = {}) => C.chain(pts, st.map((q) => [q[0], ...q.slice(1).map((v) => v * u)]), { k: k * u, n: 5, ...more });
  const A = S.legs.F[-1], B = S.legs.F[1];
  limb([p(-0.23, 0.3, 0.2), p(-0.29, 0.15, 0.3), p(-0.27, 0.11, 0.5), p(-0.14, 0.095, 0.64), A[4]], [[0, 0.1, 0.13], [1, 0.1, 0.13], [2, 0.09, 0.1], [3, 0.08, 0.085], [4, 0.075, 0.075]], 0.035);
  // (no light between the arms and the breast)
  C.ell(p(-0.12, 0.1, 0.44), [0.17 * u, 0.11 * u, 0.19 * u], { k: 0.05 * u });
  limb([B[0], p(0.27, 0.27, 0.32), p(0.2, 0.2, 0.47), p(0.09, 0.195, 0.6), B[4]], [[0, 0.09, 0.1], [1, 0.1, 0.12], [2, 0.09, 0.1], [3, 0.082, 0.08], [4, 0.08, 0.07]], 0.025);

  // the haunch turned up: the thigh from the rump to the knee, the shanks folded under it, both feet at the edge of the slab
  const H1 = S.legs.H[1], H2 = S.legs.H[-1];
  C.ell(p(0.13, 0.3, -0.58), [0.19 * u, 0.2 * u, 0.26 * u], { k: 0.06 * u });
  C.muscle(p(0.14, 0.33, -0.66), p(0.28, 0.35, -0.33), 0.15 * u, 0.11 * u, [1, 0.35, 0], { k: 0.035 * u });
  C.ell(p(0.285, 0.33, -0.31), [0.08 * u, 0.105 * u, 0.09 * u], { k: 0.04 * u });
  limb([p(0.29, 0.27, -0.29), p(0.32, 0.16, -0.46), H1[2], p(0.35, 0.085, -0.5), H1[3]], [[0, 0.07, 0.08], [1, 0.066, 0.075], [2, 0.062, 0.068], [3, 0.064, 0.06], [4, 0.068, 0.055]], 0.022);
  limb([p(0.12, 0.2, -0.2), p(0.2, 0.1, -0.33), p(0.26, 0.075, -0.26), H2[3]], [[0, 0.08, 0.1], [1, 0.07, 0.08], [2, 0.066, 0.065], [3, 0.066, 0.055]], 0.03);
  // on the outer side the other hip shows as a low swelling, and over the rump the round of the thigh
  C.ell(p(-0.14, 0.24, -0.58), [0.12 * u, 0.2 * u, 0.24 * u], { k: 0.07 * u });
  C.ell(p(0.03, 0.42, -0.68), [0.12 * u, 0.08 * u, 0.13 * u], { k: 0.05 * u });
  // the tail: round the rump and forward along the edge, a plain cord that lies on the thigh
  limb([p(0.0, 0.32, -0.83), p(0.12, 0.42, -0.78), p(0.24, 0.39, -0.7), p(0.325, 0.27, -0.68), p(0.36, 0.14, -0.7), p(0.375, 0.05, -0.68)], [[0, 0.05], [3, 0.048], [5, 0.04]], 0.02);
  C.ell(p(0.27, 0.14, -0.62), [0.1 * u, 0.14 * u, 0.1 * u], { k: 0.04 * u });

  // the feet: long flat Egyptian ones in front, blunt rounds behind
  const P = (kind, s, fwd, more) => paw(C, S, kind, s, { claws: false, cleft: 0.3, web: true, fwd, ...more });
  P('F', -1, [1, 0, 0.12], { size: 0.86, high: 0.95, long: 0.8, ground: 0.075 * u });
  P('F', 1, [-0.3, -0.28, 1], { size: 1.02, high: 0.9, long: 0.82, ground: 0.12 * u });
  P('H', 1, [0.18, 0, 1], { size: 0.95, high: 0.9, long: 0.8 });
  P('H', -1, [0.42, 0, 1], { size: 0.88, high: 0.85, long: 0.8 });

  // sawn off flat where it lies on the slab
  C.box([0, -0.5 * u, 0], [u, 0.49 * u, 1.3 * u], { cut: true });

  // ------------------------------------------------------------------------------------------------ the head
  const Hd = { C: S.headC, R: S.Rh, hs: S.hs, sy: 0.98 }, { at, ax, hs } = headFrame(Hd);
  // a cap of hair, wide and low, with no strand on it: from the brow over the skull into the mantle
  C.ell(at(0, 0.28, -0.3), [1.16 * hs, 0.92 * hs, 1.06 * hs], { ax, k: 0.12 * hs });
  C.ell(at(0, -0.35, -0.45), [1.24 * hs, 1.25 * hs, 0.95 * hs], { ax, k: 0.15 * hs });
  const kp = lionFace(C, Hd, f, { ears: false, open: 0, whiskers: false, pupil: false, beard: 0 });
  // two flat lappets of hair, from under the ears down beside the cheeks to the level of the chin, with a groove along the middle
  for (const q of [-1, 1]) {
    const run = [[1.16, 0.22, 0.26], [1.12, -0.25, 0.48], [1.02, -0.75, 0.62], [0.84, -1.24, 0.66]];
    C.chain(run.map(([a, b, c]) => at(q * a, b, c)), [[0, 0.17 * hs, 0.13 * hs], [1, 0.23 * hs, 0.16 * hs], [2, 0.23 * hs, 0.17 * hs], [3, 0.15 * hs, 0.12 * hs]], { k: 0.05 * hs, n: 4, x: ax[0], cap: 0.4 });
    C.dent(at(q * 1.12, -0.05, 0.62), 0.05 * hs, -0.05 * hs, { to: at(q * 0.96, -0.95, 0.82) });
  }
  // one round chin right under the lip, no jaw that stands out, and the smile cut deep into the cheeks
  C.ell(at(0, -0.8, 0.86), [0.66 * hs, 0.44 * hs, 0.44 * hs], { ax, k: 0.12 * hs });
  C.ell(at(0, -1.0, 0.4), [0.8 * hs, 0.5 * hs, 0.5 * hs], { ax, k: 0.2 * hs });
  // the edge of the hair over the brow, one flat arch from ear to ear
  C.chain([[-1.02, 0.42, 0.34], [-0.86, 0.78, 0.52], [-0.48, 0.98, 0.66], [0, 1.03, 0.7], [0.48, 0.98, 0.66], [0.86, 0.78, 0.52], [1.02, 0.42, 0.34]].map((q) => at(...q)), [[0, 0.08 * hs], [3, 0.1 * hs], [6, 0.08 * hs]], { k: 0.07 * hs, n: 4, x: ax[2] });
  // it swells over either eye
  for (const q of [-1, 1]) C.chain([[0.2, 0.84, 0.86], [0.56, 0.9, 0.78], [0.88, 0.66, 0.6]].map((v) => at(q * v[0], v[1], v[2])), [[0, 0.07 * hs], [1, 0.1 * hs], [2, 0.08 * hs]], { k: 0.12 * hs, n: 4 });
  // the ears: round dishes with a thick rim, set level with the eyes, open to the front and the side
  const dir = (v) => [0, 1, 2].map((q) => ax[0][q] * v[0] + ax[1][q] * v[1] + ax[2][q] * v[2]);
  for (const s of [-1, 1]) {
    const N = dir([s * 0.62, 0.1, 0.778]), U = dir([s * -0.08, 0.995, -0.064]);
    const X = [U[1] * N[2] - U[2] * N[1], U[2] * N[0] - U[0] * N[2], U[0] * N[1] - U[1] * N[0]], o1 = at(s * 1.26, 0.42, 0.0);
    const q = (a, b, e) => o1.map((v, i) => v + hs * (X[i] * a + U[i] * b + N[i] * e));
    C.ell(q(0, 0, -0.04), [0.4 * hs, 0.46 * hs, 0.2 * hs], { ax: [X, U, N], k: 0.09 * hs });
    C.ell(q(0, 0, 0.15), [0.29 * hs, 0.35 * hs, 0.17 * hs], { ax: [X, U, N], k: 0.05 * hs, cut: true });
  }

  // ------------------------------------------------------------------------------------------ what is cut into the stone
  C.table = null;
  // (a curve through the points, laid on the skin at every centimetre: a line of few points runs under it)
  const cut = [];
  const line = (pts, r, a) => {
    const q = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [m, b, c, n] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
      for (let j = 0; j < 10; j++) {
        const t = j / 10;
        q.push([0, 1, 2].map((e) => 0.5 * (2 * b[e] + (c[e] - m[e]) * t + (2 * m[e] - 5 * b[e] + 4 * c[e] - n[e]) * t * t + (3 * b[e] - m[e] - 3 * c[e] + n[e]) * t ** 3)));
      }
    }
    q.push(pts[pts.length - 1]);
    cut.push([q.map((v) => C.onto(p(...v), u).p), [r * u, r * u, r * u], a * u]);
  };
  // the hem of the mantle on the outer side: from the back behind the shoulder down to the elbow, and a second line inside it
  line([[0.0, 0.66, -0.2], [-0.2, 0.56, -0.17], [-0.32, 0.4, -0.06], [-0.38, 0.27, 0.06], [-0.4, 0.17, 0.2], [-0.38, 0.17, 0.42], [-0.26, 0.17, 0.62]], 0.017, -0.02);
  // and on the inner side, to the flank
  line([[0.0, 0.66, -0.2], [0.2, 0.55, -0.14], [0.32, 0.42, -0.04], [0.36, 0.3, 0.08]], 0.017, -0.02);
  // the smile, from the middle of the lip up into the cheeks
  for (const q of [-1, 1]) cut.push([Array.from({ length: 15 }, (_, i) => {
    const t = i / 14, v = [0.02 + 0.74 * t, -0.6 - 0.08 * Math.sin(t * Math.PI * 0.8) + 0.3 * t ** 3, 1.4 - 0.8 * t ** 1.5];
    return C.onto(at(q * v[0], v[1], v[2]), u).p;
  }), [0.05 * hs, 0.05 * hs, 0.05 * hs], -0.075 * hs]);
  for (const [pts, r, a] of cut) C.crease(pts, r, a);
  return { u, S, H: Hd, f, kp, C };
}
