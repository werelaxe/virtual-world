/**
 * Правосудие (ЛС-25, position 31 of the Summer Garden) as one implicit sculpt.
 * Frame: metres, y up, the slab stands on y = 0, IVSTITIA faces +z, her left is +x.
 */
import { V, M3, sphere, ellipsoid, cone, tube, spline, box, union, add, carve, move, scale, offset, smax, smin, smoothstep, castRay, hash } from '../../horse-tamers/lib/sdf.js';
import { foot, hold, limb } from '../lib/anatomy.js';
import { trunk, leg, arm, frame, shoulders, armpit, breast, nipple, navel, furrow, wide } from '../lib/body.js';
import { ear } from '../lib/face.js';
import { portrait } from '../lib/portrait.js';
import { loop, plait, waved, tress } from '../lib/hair.js';
import { photo } from '../lib/photo.js';
import { wrap, net, mantle, fall } from '../lib/mantle.js';
import { slab } from '../lib/plinth.js';

export const MUSEUM = photo({ eye: [0.947, 0.870, 3.046], yaw: 17.36, pitch: -1.40, roll: 0.56, focal: 1787.8, size: [765, 1200] });
export const GARDEN1 = photo({ eye: [1.045, 0.651, 2.697], yaw: 21.29, pitch: -5.81, roll: 0.71, focal: 801.2, size: [411, 600] });
export const GARDEN2 = photo({ eye: [0.076, 0.645, 2.985], yaw: 1.26, pitch: -5.70, roll: -0.53, focal: 850.1, size: [412, 600] });

export const CLOSED = true;
export const FINE = 1.5;
/** The tip of the nose, both eyes, the lips, the waves of hair beside the face, the hilt with the hand on it and the thin folds at the fist are cast finer (lib/cast.js `closer`). */
export const CLOSE = [{ box: [0.08, 1.668, 0.17, 0.165, 1.695, 0.27] }, { box: [0.07, 1.698, 0.15, 0.18, 1.7375, 0.26], rounds: 2 }, { box: [0.092, 1.636, 0.15, 0.149, 1.67, 0.26], rounds: 2 },
  { box: [0.0, 1.69, 0.08, 0.055, 1.775, 0.25] }, { box: [-0.36, 0.855, 0.16, -0.082, 1.17, 0.42] }, { box: [-0.045, 1.115, 0.12, 0.03, 1.23, 0.35] }];
export const BOUNDS = [-0.42, -0.01, -0.3, 0.42, 1.93, 0.42];
const EDGE = 0.066;

const WR = [-0.193, 1.066, 0.222];
const J = {
  hipR: [0.04, 0.98, 0.075], kneeR: [-0.058, 0.592, 0.15], ankleR: [-0.163, 0.152, 0.03],
  hipL: [0.175, 0.985, 0.05], kneeL: [0.108, 0.55, 0.02], ankleL: [0.042, 0.148, -0.055],
  shR: [-0.098, 1.482, 0.005], elR: [-0.172, 1.215, -0.045], wrR: WR,
  shL: [0.207, 1.458, 0.135], elL: [0.207, 1.238, 0.3], wrL: [-0.022, 1.268, 0.222],
  head: [0.0915, 1.7245, 0.1235],
};
const HEAD_S = 0.942, HEAD_R = M3.mul(M3.euler(28.2, 8, 0), M3.rotZ(-5));      // from headFrom() of photo.js: 13 marks on three photographs, 1.5 px
const skull = (p) => M3.apply(HEAD_R, V.mul(p, HEAD_S));
const orth = (v, y) => V.norm(V.sub(v, V.mul(y, V.dot(v, y))));
const handFrame = (dir, back, side) => { const y = V.norm(dir), z = orth(back, y); return M3.fromAxes(V.mul(V.cross(y, z), side), y, z); };   // side +1 = left hand
const FIST = [-0.09, 1.292, 0.2];                                         // the middle of the bunch in the left hand

function trunkOnly() {
  return trunk([
    [0.1, 0.87, 0.06, 0.05, 0.04, 0.05, -8], [0.1, 0.91, 0.06, 0.13, 0.085, 0.1, -8], [0.112, 0.97, 0.06, 0.16, 0.108, 0.122, -8], [0.112, 1.05, 0.062, 0.168, 0.118, 0.122, -8], [0.103, 1.13, 0.07, 0.172, 0.122, 0.108, -10],
    [0.107, 1.21, 0.078, 0.145, 0.115, 0.092, -13], [0.1, 1.29, 0.082, 0.142, 0.106, 0.09, -17], [0.08, 1.38, 0.082, 0.156, 0.104, 0.096, -21], [0.06, 1.46, 0.076, 0.163, 0.094, 0.096, -23], [0.05, 1.53, 0.07, 0.142, 0.074, 0.082, -24], [0.047, 1.58, 0.066, 0.088, 0.05, 0.058, -20], [0.052, 1.63, 0.075, 0.035, 0.028, 0.03, -10], [0.06, 1.68, 0.09, 0.006, 0.006, 0.006, 0]]);      // the last sections run out inside the neck: a flat end draws a ring round it
}
const legs = () => [leg({ hip: J.hipR, knee: J.kneeR, ankle: J.ankleR, front: [-0.18, 0.1, 1], side: -1, thigh: 0.93, s: 1.13, dimples: 0 }), leg({ hip: J.hipL, knee: J.kneeL, ankle: J.ankleL, front: [0.1, 0, 1], side: 1, thigh: 1.06, s: 1.16, dimples: 0 })];

function nude() {
  let f = trunkOnly();
  const C = frame([0.05, 1.552, 0.108], [0.02, 1, 0.02], [-0.4, -0.04, 0.92]);
  f = shoulders(f, { C, head: J.head, skull, sh: { L: J.shL, R: J.shR }, el: { L: J.elL, R: J.elR }, neck: 0.057, turn: 1, pit: 0.35 });
  f = add(f, [[limb([[...C.at(0.03, -0.03, -0.036), 0.05], [...V.lerp(C.at(0.03, -0.03, -0.036), V.add(J.head, skull([0.014, -0.06, -0.02])), 0.5), 0.0545], [...V.add(J.head, skull([0.012, -0.06, -0.02])), 0.054]]), 0.03]]);      // the photograph shows a fuller neck on her left
  const aR = armR();
  const aL = arm({ sh: J.shL, el: J.elL, wr: J.wrL, front: [-0.6, 0.4, 0.4], s: 1.06, into: V.lerp(J.wrL, FIST, 0.3) });
  f = add(f, [[aR.field, 0.034], [aL.field, 0.034]]);
  const [lR, lL] = legs();
  f = add(f, [[union(0, lR.field, lL.field), 0.045]]);
  const bR = breast([-0.03, 1.412, 0.145], M3.rotY(-46), 0.056), bL = breast([0.105, 1.408, 0.193], M3.rotY(-8), 0.057);
  f = add(f, [[bR.field, 0.022], [bL.field, 0.02]]);
  f = add(f, [...nipple(f, bR.tip, bR.out, 0.55), ...nipple(f, bL.tip, bL.out, 0.55)]);
  const n = MUSEUM.onto(f, 402, 479); if (n) f = carve(f, [navel(f, n, 1.1)]);
  return add(f, [[foot(J.ankleR, [-0.2, 0, 1], -1, EDGE + 0.004, 0.98), 0.024], [foot(J.ankleL, [0.18, 0, 1], 1, EDGE + 0.004, 0.96), 0.024]]);
}

const armR = () => {
  const a = arm({ sh: J.shR, el: J.elR, wr: J.wrR, front: [-0.3, 0.3, 1], s: 1.02, into: V.lerp(J.wrR, SWORD.hand, 0.35) });
  return { ...a, field: add(a.field, [[cone(V.lerp(J.elR, J.wrR, 0.3), V.lerp(J.elR, J.wrR, 0.96), 0.046, 0.0365), 0.03]]) };      // the photograph looks along a full forearm
};

/** The sword: the hilt leans to her front, the point stands on the slab behind the foot. */
const SWORD = (() => {
  const top = [-0.215, 1.136, 0.35], root = [-0.223, 0.936, 0.288], y = V.norm(V.sub(top, root)), x = orth([0.192, -0.026, 0.102], y), z = V.cross(x, y), R = M3.fromAxes(x, y, z), at = (u, h, w = 0) => V.add(root, M3.apply(R, [u, h, w]));
  return { R, x, y, z, at, long: (root[1] - EDGE + 0.002) / y[1], hand: at(-0.012, 0.045, -0.035) };
})();

/** What the mantle hangs on: the hips and thighs, and clay where the cloth stands off the body. */
function hull() {
  const edge = (x, y) => smoothstep(0, 0.07, (1.235 - y - Math.max(0, Math.min(0.27, x + 0.04)) * 0.86) * 0.76), [lR, lL] = legs(), core = union(0.05, trunkOnly(), lR.field, lL.field), skin = (x, y, z) => core(x, y, z) - 0.005 - 0.021 * (z < 0.02 ? 1 : edge(x, y)) * (0.1 + 0.9 * smoothstep(-0.1, 0.0, x));
  skin.b = core.b.map((v, i) => v + (i < 3 ? -0.03 : 0.03));
  return union(0.05, skin,
    cone([-0.09, 1.27, 0.165], [-0.035, 1.05, 0.13], 0.036, 0.075),              // from the fist to the belly
    cone([0.235, 1.09, 0.02], [0.196, 0.82, 0.03], 0.085, 0.068), cone([0.24, 1.11, 0.0], [0.15, 1.2, -0.05], 0.08, 0.075), cone([0.196, 0.82, 0.03], [0.18, 0.6, 0.01], 0.068, 0.05),   // over the left hip
    cone([0.18, 0.6, 0.01], [0.236, 0.36, -0.075], 0.05, 0.03),                   // and down to the corner of the hem
    cone([0.16, 1.04, -0.034], [0.12, -0.02, -0.15], 0.08, 0.06),   // the curtain behind the legs
    cone([0.055, 1.0, -0.038], [-0.125, -0.02, -0.138], 0.082, 0.062), cone([0.12, 0.0, -0.148], [-0.12, 0.0, -0.138], 0.056, 0.06),
    cone([0.05, 1.24, -0.0], [0.125, 0.9, -0.034], 0.085, 0.096));
}

const CLOSE_GAP = 0.0075;      // no groove of the cloth narrower than half of this: the cells of the cast are 3.3 mm

/** The rim of the mantle where it stands off the left hip, and the slope from it down to the skin. */
const RIM = [[531, 545, 0.128], [541, 530, 0.1], [548, 511, 0.06], [558, 492, 0.01], [555, 472, -0.035], [545, 455, -0.07], [529, 442, -0.1], [512, 435, -0.12]].map((p) => MUSEUM.atZ(...p));
function slope(body, main) {
  const line = [[506, 559, 0.15], [519, 555, 0.135], [528, 546, 0.115], [536, 532, 0.085], [540.5, 517, 0.05], [540, 503, 0.02], [534, 488, -0.005], [526, 468, -0.035], [518, 451, -0.06], [509, 437, -0.085]], edge = main.edges.top, n = line.length;
  // the edge as the sheet really has it, from the fold in front of the hip to the waist behind
  const at = (p) => edge.reduce((m, q, i) => { const d = V.dist(q, p); return d < m[0] ? [d, i] : m; }, [9, 0])[1], from = at(MUSEUM.atZ(505, 562, 0.155)), to = at(RIM[RIM.length - 1]), span = (to - from + edge.length) % edge.length;
  const up = line.map((_, i) => edge[(from + Math.round(span * i / (n - 1))) % edge.length]);
  const skin = line.map(([x, y, z]) => { let p = MUSEUM.atZ(x, y, z); for (let k = 0; k < 6; k++) { const q = MUSEUM.atZ(x, y, p[2] - 0.7 * body(...p)); if (Math.abs(q[2] - z) > 0.03) break; p = q; } return p; }), row = (t, h) => skin.map((p, i) => V.add(V.lerp(p, up[i], t), [0, h * Math.min(1, V.dist(p, up[i]) / 0.05), 0]));
  return mantle(net([skin.map((p) => { const q = 0.004, d = body(...p), g = V.norm([body(p[0] + q, p[1], p[2]) - d, body(p[0], p[1] + q, p[2]) - d, body(p[0], p[1], p[2] + q) - d]); return V.mad(V.add(p, [0, -0.006, 0]), g, -0.02); }), row(0.02, 0), row(0.5, -0.004), row(0.9, -0.001), up], { cell: 0.006 }), { photo: MUSEUM, half: 0.005, step: 0.003, lines: [{ ridge: [{ u: 0.52, v: 0.45 }, { u: 0.55, v: 0.7 }, { u: 0.6, v: 1 }], h: 0.003, w: 0.02 }] });
}

/** The part of the mantle that lies over the right forearm: from the fist over the elbow, and down behind it. */
function sleeve(body) {
  const mass = union(0.05, offset(armR().field, 0.012),
    cone([-0.14, 1.41, 0.0], [-0.2, 1.21, 0.03], 0.05, 0.1), cone([-0.09, 1.31, 0.165], [-0.2, 1.23, 0.1], 0.05, 0.085),
    cone([-0.11, 1.3, 0.15], [-0.11, 1.185, 0.15], 0.036, 0.03), cone([-0.235, 1.2, 0.0], [-0.235, 0.92, -0.05], 0.095, 0.075));
  const base = wrap(mass, { axis: [[-0.17, 1.47, 0.02], [-0.2, 1.2, 0.05], [-0.23, 0.82, -0.03]], up: [0, 1, 0], reach: 0.4, soft: 3 }), G = (x, y) => ({ px: [x, y], in: GARDEN2 });
  const n = 0.0014, L = (points, h, up, o = {}) => ({ lap: points, h: h.map((v) => v * n), up, ends: [0, 0], ...o });
  return mantle(base, {
    photo: MUSEUM, against: body, clear: -0.003, belly: 0.2, close: CLOSE_GAP,
    top: [{ t: 33, y: 1.32 }, { t: 60, y: 1.33 }, { t: 90, y: 1.35 }, { t: 140, y: 1.395 }, { t: 180, y: 1.39 }, { t: 220, y: 1.43 }, { t: 255, y: 1.41 }, { t: 290, y: 1.43 }, { t: 330, y: 1.39 }, { t: 360, y: 1.34 }],
    bottom: [[303, 481], [309, 470], { t: 60, y: 1.17 }, { t: 90, y: 1.12 }, { t: 120, y: 1.0 }, { t: 150, y: 0.91 }, { t: 180, y: 0.885 }, { t: 215, y: 0.88 }, { t: 245, y: 0.93 }, { t: 265, y: 1.0 }, { t: 285, y: 1.09 }, { t: 303, y: 1.17 }, [214, 462], [228, 465], [247, 472], [270, 478], [290, 482]],
    lines: [
      L([{ t: 300, y: 1.225 }, { t: 322, y: 1.25 }, [248, 413], [262, 402]], [0, 16, 22, 16], [0, -1]),
      L([{ t: 296, y: 1.335 }, { t: 318, y: 1.325 }, [262, 385]], [0, 12, 8], [0, -1]),
      L([[268, 340], [272, 355], [279, 368], [286, 378]], [3, 10, 10, 4], [-1, 0]),
      L([[260, 374], [270, 382], [282, 388]], [6, 12, 6], [0, -1]),
      { ridge: [[218, 456], [240, 462], [262, 468], [285, 474]], h: 0.006, w: 0.014 },
      // round the elbow to the back
      L([{ t: -52, y: 1.2 }, { t: -76, y: 1.14 }, { t: -100, y: 1.09 }, { t: -122, y: 1.03 }, { t: -138, y: 0.96 }], [0, 14, 20, 14, 0], [0, -1], { over: 0.01 }),
      L([{ t: -44, y: 1.36 }, { t: -62, y: 1.3 }, { t: -84, y: 1.24 }, { t: -104, y: 1.19 }, { t: -118, y: 1.13 }], [0, 12, 20, 16, 0], [0, -1], { over: 0.01 }),
      L([{ t: -70, y: 1.385 }, { t: -92, y: 1.345 }, { t: -112, y: 1.29 }, { t: -124, y: 1.23 }], [0, 12, 12, 0], [0, -1]),
      // the end that hangs from the arm at the back
      ...fall({ t: [112, 268], y: [1.37, 0.885], n: 3, seed: 1, h: 0.022, r: 0.12, hold: 262, spread: 2 }),
      L([{ t: -92, y: 1.1 }, { t: -84, y: 1.03 }, { t: -72, y: 0.98 }], [0, 14, 10], [1, 0]),
    ],
    hem: { top: { r: 0.005, out: false, turn: 130 }, bottom: { r: 0.0045, turn: 180 } },
  });
}

function mainSheet(body) {
  const base = wrap(hull(), { axis: [[-0.02, 1.36, 0.015], [0.02, 1.16, 0.02], [0.1, 0.92, 0.02], [0.04, 0.05, -0.05]], reach: 0.45, cell: 0.007, soft: 9 });
  const n = 0.0014, L = (points, h, up, o = {}) => ({ lap: points, h: h.map((v) => v * n), up, ends: [0, 0], ...o });
  return mantle(base, {
    name: 'main', photo: MUSEUM, against: body, clear: -0.003, belly: 0.12, close: CLOSE_GAP,
    top: [[292, 396], [310, 396], [328, 402], [341, 420], [348, 446], [356, 478], [373, 514], [406, 538], [444, 554], [482, 563], [508, 556], [524, 548], ...RIM.map((xyz) => ({ xyz })), { t: 150, y: 1.245 }, { t: 180, y: 1.27 }, { t: 225, y: 1.3 }, { t: 265, y: 1.29 }, { t: 290, y: 1.28 }],
    bottom: [[310, 655], [316, 667], [325, 683], [333, 698], [341, 721], [351, 743], [363, 763], [381, 784], [400, 805], [420, 822], [445, 842], [470, 860], [486, 876], [498, 895], [510, 914], [522, 931], [532, 945], { t: 122, y: 0.2 }, { t: 131, y: 0.075 }, { t: 150, y: 0.064 }, { t: 180, y: 0.064 }, { t: 215, y: 0.064 }, { t: 243, y: 0.07 }, { t: 251, y: 0.3 }, { t: 254, y: 0.6 }, { t: 262, y: 0.76 }, { t: 274, y: 0.806 }, { t: 288, y: 0.842 }, { t: 302, y: 0.858 }],
    lines: [
      L([[322, 414], [329, 441], [336, 459], [343, 474], [352, 491], [362, 507], [376, 524], [395, 539], [416, 549], [438, 558]], [0, 4, 9, 14, 19, 21, 22, 20, 13, 0], [0.5, -1]),
      L([[309, 412], [315, 440], [321, 460], [330, 479], [342, 497], [356, 514], [375, 531], [395, 548], [415, 562], [432, 571]], [0, 4, 10, 14, 15, 14, 10, 8, 5, 0], [1, -1]),
      { dart: [[338, 462], [345, 473], [355, 487], [369, 504], [386, 521], [402, 531]], h: 0.006, w: 0.009, ends: [0.03, 0.05] },   // it parts the roll along the belly in two: a crease only, for the cloth stands edge on to the grid there and a lap comes out as a ladder
      { dart: [[343, 488], [349, 500], [356, 513], [364, 524]], h: 0.007, w: 0.008, ends: [0.015, 0.02] },
      { ridge: [[331, 545], [342, 551], [362, 561], [386, 569], [412, 573], [440, 574]], h: 0.0055, w: [[0.012, 0.012], [0.02, 0.02]], ends: [0.01, 0.05] }, { dart: [[368, 585], [388, 583], [410, 581], [432, 578], [454, 574], [472, 568]], h: 0.0065, w: 0.011, ends: [0.04, 0.03] },
      { dart: [[322, 502], [324, 517], [326, 531], [329, 545]], h: 0.009, w: 0.009, ends: [0.02, 0.012] },
      { ridge: [[430, 613], [440, 602], [450, 592], [462, 583]], h: 0.006, w: [[0.014, 0.014], [0.03, 0.03]], ends: [0.02, 0.02] }, { ridge: [[474, 624], [486, 613], [499, 601], [513, 588]], h: 0.0075, w: [[0.013, 0.013], [0.032, 0.03]], ends: [0.02, 0.02] },      // facets that cross the swag
      { dart: [[497, 884], [508, 891], [522, 899]], h: 0.006, w: 0.014, ends: [0.01, 0.01] },
      L([[299, 410], [304, 434], [311, 458], [317, 482], [321, 507], [324, 530], [329, 550], [340, 566], [355, 579], [372, 588], [395, 592], [420, 591], [445, 587], [470, 580], [497, 571], [520, 562], [538, 551],
        { t: 88, y: 1.035 }, { t: 106, y: 1.05 }, { t: 132, y: 1.045 }, { t: 166, y: 1.02 }, { t: 205, y: 1.04 }, { t: 238, y: 1.1 }, { t: 262, y: 1.2 }], [4, 9, 12, 13, 13, 14, 17, 21, 23, 24, 24, 23, 21, 18, 16, 14, 13, 13, 15, 19, 25, 27, 18, 4], [0, -1]),      // on round the hip and across the back to the right elbow
      L([[366, 596], [385, 607], [405, 615], [430, 622], [455, 627], [480, 630], [505, 630], [527, 626], [543, 617], [552, 600],
        { t: 96, y: 0.94 }, { t: 114, y: 0.945 }, { t: 141, y: 0.92 }, { t: 172, y: 0.905 }, { t: 205, y: 0.93 }, { t: 232, y: 0.985 }, { t: 250, y: 1.06 }], [0, 7, 14, 19, 22, 22, 21, 18, 14, 11, 11, 12, 17, 23, 22, 12, 0], [0, -1]),
      L([[468, 634], [486, 625], [503, 612], [520, 595], [533, 575], [543, 550], [549, 528], [554, 505]], [0, 3, 8, 12, 14, 12, 8, 0], [-1, -1]),
      L([[566, 495], [560, 520], [553, 545], [546, 568], [541, 590]], [3, 10, 12, 8, 0], [-1, 0]),
      L([[431, 652], [441, 655], [453, 657], [470, 656], [492, 651], [512, 643], [530, 631], [545, 615], { t: 84, y: 0.912 }, { t: 95, y: 0.926 }], [0, 4, 9, 12, 13, 12, 11, 10, 7, 0], [0, -1]),
      L([[370, 600], [385, 618], [400, 635], [415, 650], [430, 664], [447, 676], [467, 687], [487, 695], [504, 699]], [0, 6, 12, 17, 18, 17, 14, 8, 0], [0.7, -1]),
      L([[446, 748], [464, 737], [480, 725], [495, 713], [510, 698], [524, 681], [535, 665], [546, 645], { t: 92, y: 0.878 }, { t: 103, y: 0.904 }, { t: 113, y: 0.928 }], [0, 4, 10, 14, 15, 14, 13, 12, 10, 6, 0], [-1, -1]),
      L([[466, 776], [482, 768], [498, 759], [513, 746], [525, 728], [534, 705], { t: 87, y: 0.79 }, { t: 96, y: 0.835 }, { t: 107, y: 0.88 }], [0, 4, 8, 10, 11, 11, 9, 6, 0], [-1, -1]),
      L([[390, 636], [398, 654], [409, 677], [422, 702], [435, 724], [447, 742], [457, 756]], [0, 5, 7, 7, 6, 3, 0], [-1, 1], { lip: 0.12, scoop: 0.25 }),
      { ridge: [[326, 690], [336, 716], [350, 745], [368, 770], [392, 798], [420, 822], [450, 846], [480, 868], [508, 886], [530, 912]], h: [0, 0.005, 0.008, 0.01, 0.011, 0.011, 0.01, 0.009, 0.007, 0], w: [[0.05, 0.05], [0.036, 0.036]] },
      L([[312, 658], [326, 680], [340, 700], [357, 717], [378, 732], [402, 747], [427, 761], [448, 773], [463, 786], [480, 802], [496, 820]], [2, 9, 15, 20, 22, 23, 22, 20, 16, 9, 0], [0, -1]),
      L([[400, 797], [420, 800], [443, 806], [465, 811], [488, 815]], [0, 4, 7, 6, 0], [0, -1]),
      L([[320, 515], [319, 545], [313, 565], [305, 583], [300, 598]], [4, 14, 14, 9, 0], [-1, 0]),
      L([[331, 574], [331, 605], [334, 632], [342, 655], [352, 675], [361, 691]], [4, 8, 9, 7, 4, 0], [-1, 0], { scoop: 0.4 }),
      L([[338, 578], [352, 605], [366, 628], [378, 645], [389, 660], [400, 682], [408, 700]], [5, 11, 13, 12, 9, 4, 0], [-1, 1], { scoop: 0.45 }),
      // the curtain between and beside the legs: the photograph shows its inside
      L([[345, 838], [347, 870], [352, 905], [359, 935], [366, 965], [371, 998], [378, 1028], [388, 1056]], [6, 14, 16, 16, 14, 14, 12, 8], [-1, 0], { inside: [180, 262] }),
      L([[361, 822], [365, 850], [368, 880], [367, 900]], [0, 10, 8, 0], [1, 0], { inside: [180, 262] }),
      L([[338, 950], [342, 985], [349, 1020], [352, 1062]], [0, 8, 9, 6], [-1, 0], { inside: [180, 262] }),
      // the right hip, half hidden by the sword: the cloth is drawn up from it to the fist
      L([{ t: 323, y: 1.14 }, { t: 306, y: 1.095 }, { t: 287, y: 1.05 }, { t: 266, y: 1.02 }], [0, 17, 23, 12], [0, -1]),
      L([{ t: 319, y: 1.06 }, { t: 304, y: 0.98 }, { t: 287, y: 0.925 }, { t: 268, y: 0.89 }], [0, 19, 28, 16], [0, -1], { over: 0.01 }),
      L([{ t: 326, y: 0.95 }, { t: 315, y: 0.905 }, { t: 301, y: 0.868 }, { t: 288, y: 0.845 }], [0, 14, 19, 13], [0, -1]),
      L([{ t: 247, y: 0.86 }, { t: 244, y: 0.66 }, { t: 240, y: 0.44 }, { t: 235, y: 0.2 }, { t: 233, y: 0.07 }], [0, 12, 17, 17, 12], [1, 0]),
      // the back, which no photograph shows: the two swags come round from the left hip, below them the cloth falls to the ground
      L([{ t: 228, y: 1.2 }, { t: 205, y: 1.15 }, { t: 178, y: 1.135 }, { t: 150, y: 1.15 }], [0, 12, 13, 0], [0, -1]),
      ...fall({ t: [128, 212], y: [0.94, 0.066], n: 3, seed: 1, h: 0.026, r: 0.17, hold: 214, spread: 2.6 }),
      // between them and the front the cloth is drawn from the left hip back to the heel
      L([{ t: 101, y: 0.86 }, { t: 114, y: 0.7 }, { t: 125, y: 0.5 }, { t: 131, y: 0.3 }, { t: 129, y: 0.1 }], [0, 9, 14, 14, 8], [1, 0.4], { over: 0.009 }), L([{ t: 124, y: 0.9 }, { t: 136, y: 0.76 }, { t: 147, y: 0.6 }, { t: 154, y: 0.45 }], [0, 9, 11, 0], [1, 0.5]),
      L([{ t: 92, y: 0.7 }, { t: 100, y: 0.56 }, { t: 109, y: 0.42 }, { t: 116, y: 0.3 }], [0, 7, 8, 0], [1, 0.5]), { ridge: [{ t: 118, y: 0.82 }, { t: 131, y: 0.62 }, { t: 141, y: 0.42 }, { t: 146, y: 0.22 }], h: [0, 0.007, 0.009, 0.006], w: [[0.05, 0.05], [0.03, 0.03]] },
      { dart: [[299, 498], [305, 517], [310, 533], [314, 545]], h: 0.014, w: 0.011 },
      L([{ t: 112, y: 0.85 }, { t: 100, y: 0.81 }, [541, 688], [533, 714], [523, 751], [509, 783], [497, 806]], [0, 8, 13, 15, 18, 20, 14], [-1, 0]),       // the back seen past the edge of the front
      { dart: [[500, 728], [484, 738], [468, 747], [455, 756]], h: 0.006, w: [[0.018, 0.018], [0.009, 0.009]], ends: [0.02, 0.012] }, { dart: [[446, 704], [456, 716], [464, 729]], h: 0.005, w: [[0.014, 0.014], [0.009, 0.009]], ends: [0.015, 0.012] },
    ],
    hem: { top: { r: 0.0045, out: false, turn: ([, y, z]) => 130 * smoothstep(0.08, 0.0, z) }, bottom: { r: 0.005, out: false, turn: ([x, y]) => (y < 0.1 ? 40 : 40 + 110 * smoothstep(0.3, 0.42, y)) * Math.max(smoothstep(-0.06, 0.02, x + (y < 0.5 ? 1 : 0)), 0.8 * smoothstep(-0.075, -0.095, x)) } },
  });
}

/** The edge of the mantle that has turned over at the corner of the hem: it shows its inside and runs down to the ground. */
function turned(body, main) {
  const hem = main.edges.bottom, near = (p) => hem.reduce((m, q, i) => { const d = V.dist(q, p); return d < m[0] ? [d, i] : m; }, [9, 0])[1], from = near(MUSEUM.atZ(484, 874, 0.032)), to = near(MUSEUM.atZ(531, 942, -0.075));
  const zl = [0.0, -0.028, -0.055, -0.082, -0.106, -0.125], zr = [-0.078, -0.086, -0.097, -0.11, -0.125, -0.14], left = [[477, 906], [467, 950], [456, 990], [447, 1026], [441, 1050], [441, 1072]], right = [[533, 949], [520, 971], [507, 991], [494, 1012], [482, 1032], [461, 1074]];
  // it starts from the very edge of the hem: from behind the shin to the free edge, a fan of cloth, hollow towards the leg and full towards the edge; and back out of sight, to the curtain
  const back = (b, i) => { const up = Math.max(0, 1 - i / 3); return [V.add(b, [-0.014 - 0.012 * up, 0.003, -0.03]), V.add(b, [-0.035 - 0.03 * up, 0.006, -0.07 + 0.006 * i + 0.03 * up])]; };
  const first = [0, 0.28, 0.55, 0.82, 1].map((t) => V.add(hem[Math.round(from + (to - from) * t)], [0, -0.002, -0.002]));
  const rows = [[V.add(first[0], [-0.012, 0.002, -0.03]), ...first, ...back(first[4], 0)], ...left.map((l, i) => { const a = MUSEUM.atZ(...l, zl[i]), b = MUSEUM.atZ(...right[i], zr[i]), q = 1 - i / 7, m = (t, h) => V.add(V.lerp(a, b, t), [-0.004 * q, 0, h * q]); return [V.add(a, [-0.012, 0.002, -0.03]), a, m(0.28, 0.004), m(0.55, 0.014), m(0.82, 0.014), b, ...back(b, i + 1)]; })];
  const n = 0.001, L = (points, h, up, o) => ({ lap: points, h: h.map((v) => v * n), up, ends: [0, 0], ...o });
  return mantle(net(rows, { cell: 0.008 }), { photo: MUSEUM, against: body, clear: -0.002, step: 0.0028, spread: 0.05, belly: 0.2, close: CLOSE_GAP, lines: [
    L([[494, 896], [482, 935], [470, 975], [459, 1012], [450, 1046]], [0, 7, 11, 9, 4], [-1, -0.3]),
    L([[513, 930], [499, 960], [484, 990], [470, 1019], [457, 1052]], [0, 7, 11, 10, 5], [-1, -0.4]),
    { ridge: [[524, 954], [510, 975], [495, 998], [479, 1023], [464, 1052]], h: [0.001, 0.005, 0.007, 0.006, 0.002], w: 0.018, ends: [0, 0] }, { dart: [[496, 983], [489, 986], [478, 994]], h: 0.005, w: 0.012 },
  ] });
}

/** What of it lies on the slab in a heap at the corner. */
function heap() {
  const P = (x, y, z) => MUSEUM.atZ(x, y, z);
  const rows = [[P(452, 1062, -0.17), P(470, 1040, -0.18), P(503, 1014, -0.2), P(532, 1026, -0.215), P(541, 1034, -0.225)], [P(452, 1072, -0.155), P(476, 1056, -0.15), P(505, 1034, -0.165), P(528, 1043, -0.185), P(541, 1050, -0.215)],
    [P(454, 1080, -0.15), P(480, 1074, -0.125), P(508, 1062, -0.125), P(526, 1062, -0.15), P(538, 1066, -0.2)], [P(458, 1085, -0.15), P(482, 1086, -0.13), P(506, 1088, -0.115), P(522, 1078, -0.14), P(534, 1072, -0.195)]];
  rows.push(rows[3].map((p) => [p[0], EDGE - 0.012, p[2] - 0.004]));            // it stands in the slab, no gap under it
  const n = 0.001, L = (points, h, up) => ({ lap: points, h: h.map((v) => v * n), up, ends: [0, 0] });
  return mantle(net(rows, { cell: 0.007 }), { photo: MUSEUM, step: 0.0025, spread: 0.05, belly: 0.2, close: CLOSE_GAP, lines: [
    L([[456, 1064], [468, 1046], [480, 1030], [492, 1020]], [4, 11, 11, 3], [1, 0.4]), L([[470, 1070], [481, 1052], [492, 1036], [500, 1024]], [3, 8, 8, 2], [1, 0.4]), L([[533, 1038], [522, 1050], [511, 1061], [498, 1070], [482, 1078]], [2, 12, 16, 12, 2], [-1, -1]), { ridge: [[466, 1068], [480, 1052], [494, 1036], [505, 1024]], h: [0.002, 0.006, 0.007, 0.002], w: 0.013 }, { dart: [[474, 1070], [488, 1056], [500, 1042]], h: 0.006, w: 0.012, ends: [0.01, 0.01] }, { ridge: [[490, 1080], [506, 1070], [520, 1058]], h: 0.005, w: 0.011 },
  ] });
}

/**
 * The end of the cloth in her left hand: it comes from behind the wrist, wells up over the fist in a broad roll, goes down in front
 * of the knuckles and hangs below the hand in a bag that is open towards it. One sheet: the first two rows are its outer lip.
 */
function cuff() {
  const P = (x, y, z) => MUSEUM.atZ(x, y, z);
  const lip = [[338, 398, 0.17], [335, 380, 0.175], [326, 365, 0.18], [313, 357, 0.186], [300, 355, 0.19], [287, 358, 0.19], [273, 362, 0.186], [264, 371, 0.184], [258, 386, 0.188], [255, 404, 0.196], [256, 422, 0.204], [261, 440, 0.211], [271, 456, 0.215], [286, 470, 0.212], [301, 481, 0.2]];
  const top = [[329, 396, 0.196], [327, 382, 0.2], [319, 371, 0.205], [309, 365, 0.21], [299, 363, 0.213], [289, 366, 0.214], [277, 370, 0.211], [269, 378, 0.209], [265, 391, 0.211], [262, 407, 0.214], [264, 423, 0.217], [270, 439, 0.22], [280, 453, 0.22], [293, 465, 0.215], [305, 476, 0.202]];
  const deep = [[320, 394, 0.2], [319, 385, 0.202], [313, 377, 0.206], [307, 373, 0.21], [300, 373, 0.212], [292, 376, 0.212], [283, 380, 0.209], [276, 388, 0.206], [273, 400, 0.203], [276, 413, 0.2], [285, 426, 0.196], [294, 437, 0.195], [302, 447, 0.194], [308, 457, 0.19], [313, 468, 0.184]];
  const inner = [[316, 400, 0.18], [314, 394, 0.18], [310, 388, 0.182], [306, 385, 0.185], [301, 385, 0.186], [296, 388, 0.186], [290, 393, 0.184], [285, 400, 0.18], [288, 406, 0.178], [296, 412, 0.176], [306, 418, 0.174], [314, 427, 0.174], [319, 438, 0.174], [321, 450, 0.172], [321, 464, 0.168]];
  for (const row of [lip, top, deep, inner]) row.reverse();                // the outside to the left of the way down
  const L1 = lip.map((q) => P(...q)), T1 = top.map((q) => P(...q)), back = L1.map((q, i) => V.add(V.lerp(q, T1[i], 0.35), [0, 0, -0.03]));
  return mantle(net([back, L1, T1, deep.map((q) => P(...q)), inner.map((q) => P(...q))], { cell: 0.006 }), { photo: MUSEUM, step: 0.0024, spread: 0.04, close: 0.005, lines: [
    { ridge: [[297, 379], [295, 370], [298, 363], [304, 362], [305, 369]], h: 0.005, w: 0.0075, ends: [0.004, 0.008] },       // the small curl where the roll folds back
    { dart: [[301, 376], [300, 370], [301, 367]], h: 0.004, w: 0.006, ends: [0.004, 0.004] }, { dart: [[309, 366], [317, 373], [323, 384]], h: 0.004, w: 0.01 },
    { ridge: [[284, 446], [292, 455], [300, 462]], h: 0.004, w: 0.014 },
    { dart: [[276, 372], [284, 377], [290, 383]], h: 0.004, w: 0.01 },
  ] });
}

const SHEETS = { main: (body, main) => main(), slope: (body, main) => slope(body, main()), sleeve, turned: (body, main) => turned(body, main()), heap, cuff };
/** The sheets as plain triangles, for a quick look while the lines are being drawn. */
export function sheets(names) { const body = nude(); let m = null; const main = () => (m ||= mainSheet(body)); return Object.fromEntries(Object.entries(SHEETS).filter(([n]) => !names || names.includes(n)).map(([n, f]) => [n, f(body, main)])); }

const box3 = (c, h, r = 0.003) => box(c, h, r, SWORD.R);
const GUARD = 0.012;           // the guard sits a little towards its right end on the grip
/** Blade with its midrib, guard with the volutes and the lion's mask, the ribbed grip and the collared pommel. */
function sword() {
  const { at, R, long } = SWORD, Rt = M3.transpose(R), local = (x, y, z) => M3.apply(Rt, V.sub([x, y, z], at(0, 0)));
  // the blade is a flat lozenge: two broad facets that meet in a midrib with a fine fillet on it; it springs wide from the guard and draws in with a curve
  const wide = (h) => 0.0405 - 0.015 * smoothstep(0.1, 1, h / long) + 0.0165 * (1 - smoothstep(0.036, 0.1, h)), shift = (h) => GUARD + 0.006 + 0.082 * h;            // the blade stands four degrees off the line of the grip, as in the photograph
  const cross = (x, y, z) => {
    const q = local(x, y, z), h = Math.min(long, Math.max(0, -q[1])), w = wide(h), d = 0.0165 - 0.004 * h / long, u = Math.abs(q[0] - shift(h)), v = Math.abs(q[2]), e = 0.0042, l = Math.hypot(w, d - e);
    const facet = ((v - d) * w + u * (d - e)) / l, rib = Math.hypot(u * 0.62, v - d + 0.0022) - 0.0032, edge = u - w;
    return Math.max(smin(Math.max(facet, edge), rib, 0.0022), q[1], -q[1] - long) * 0.92 - 0.0012;
  };
  cross.b = (() => { const a = at(0, 0), b = at(0, -long); return [0, 1, 2].map((k) => Math.min(a[k], b[k]) - 0.08).concat([0, 1, 2].map((k) => Math.max(a[k], b[k]) + 0.08)); })();
  const RO = 0.0225, vol = [-1, 1].map((s) => [at(GUARD + s * 0.105, 0.001), s]);
  const drum = (c) => { const f = (x, y, z) => { const q = M3.apply(Rt, V.sub([x, y, z], c)), r = Math.hypot(q[0], q[1]) - RO + 0.0015, d = Math.abs(q[2]) - 0.0195 + 0.05 * Math.max(0, r + 0.012); return Math.min(Math.max(r, d), 0) + Math.hypot(Math.max(r, 0), Math.max(d, 0)) - 0.0015; }; f.b = c.map((v) => v - 0.035).concat(c.map((v) => v + 0.035)); return f; };
  let f = union(0.004, cross, box3(at(GUARD, 0.003), [0.1, 0.0125, 0.0155]), ...vol.map(([c]) => drum(c)));
  f = add(f, [[box3(at(GUARD, 0.0175), [0.103, 0.0045, 0.0185], 0.002), 0.002]]);
  // one line: the groove under the upper moulding runs out along the bar, over the roll and winds into it, a turn and a half
  for (const face of [1, -1]) f = carve(f, vol.map(([, s]) => {
    const p = [[GUARD + s * 0.034, 0.0118, 0.0012], [GUARD + s * 0.05, 0.0118, 0.0022], [GUARD + s * 0.078, 0.0118, 0.0026], [GUARD + s * 0.092, 0.0138, 0.0028]];
    for (let i = 0; i <= 40; i++) { const t = i / 40, a = (0.5 - 2.75 * t) * Math.PI, q = 0.0148 - 0.0105 * t ** 0.85; p.push([GUARD + s * (0.105 + Math.cos(a) * q), 0.001 + Math.sin(a) * q, 0.003 - 0.0011 * t]); }
    return [tube(p.map(([u, h, r]) => [...at(u, h, face * (Math.abs(u - GUARD) < 0.084 ? 0.0168 : 0.0208)), r * 1.2])), 0.0012];
  }));
  // the grip: four-sided with blunt corners, a little thicker towards the guard; between plain edges every side is ribbed
  const grip = (x, y, z) => {
    const q = local(x, y, z), h = q[1], t = Math.min(1, Math.max(0, h / 0.158)), g = 0.0186 - 0.0024 * t, a = Math.abs(q[0]), b = Math.abs(q[2]) * 1.06, body = Math.hypot(Math.max(0, a - g + 0.006), Math.max(0, b - g + 0.006)) + Math.min(0, Math.max(a, b) - g + 0.006) - 0.006;
    const side = Math.min(a, b), rib = (1 - smoothstep(0.0078, 0.0102, side)) * smoothstep(0.012, 0.018, h) * (1 - smoothstep(0.15, 0.155, h));
    return Math.max(body + rib * (0.0009 + 0.0013 * Math.cos(2 * Math.PI * h / 0.0074)), h - 0.158, -h) * 0.8;
  };
  { const p = at(0, 0), q = at(0, 0.16); grip.b = [0, 1, 2].map((k) => Math.min(p[k], q[k]) - 0.03).concat([0, 1, 2].map((k) => Math.max(p[k], q[k]) + 0.03)); }
  // the pommel is turned: a collar with a sharp rim that swings up into a tall cap
  const PROF = spline([[0.0165, 0.1535], [0.0205, 0.156], [0.025, 0.1605], [0.0272, 0.1645], [0.0262, 0.1672], [0.0215, 0.1705], [0.018, 0.1752], [0.017, 0.1815], [0.0165, 0.189], [0.015, 0.197], [0.0112, 0.2042], [0.0055, 0.2083], [0, 0.2092]], 48), ring = PROF.concat([[0, 0.1535]]);
  const pommel = (x, y, z) => {
    const q = local(x, y, z), r = Math.hypot(q[0], q[2]), h = q[1]; let d = 9, inside = false;
    for (let i = 0; i < ring.length; i++) { const [a, b] = ring[i], [c, e] = ring[(i + 1) % ring.length], ux = c - a, uy = e - b, t = Math.max(0, Math.min(1, ((r - a) * ux + (h - b) * uy) / (ux * ux + uy * uy || 1e-12))); if (i < PROF.length - 1) d = Math.min(d, Math.hypot(r - a - t * ux, h - b - t * uy)); if ((b > h) !== (e > h) && r < a + (h - b) / (e - b) * ux) inside = !inside; }
    return (inside ? -d : d) - 0.0006;
  };
  { const c = at(0, 0.18); pommel.b = c.map((v) => v - 0.045).concat(c.map((v) => v + 0.045)); }
  f = add(f, [[grip, 0.002], [pommel, 0.0025]]);
  // the lion: a furrowed brow over deep eyes, a broad nose, a heavy muzzle with the mouth open, a beard, and a mane that flows back in locks
  const L0 = [GUARD, -0.0235], K = 1.22, W0 = 0.0135, P = (u, h, w) => at(L0[0] + u * K, L0[1] + h * K, W0 + w * K), E = (u, h, w, r, k = 0.003) => [ellipsoid(P(u, h, w), r.map((v) => v * K), R), k * K], both = (q) => [q(1), q(-1)];
  const mane = [];
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) {
    const a = (0.47 - i * 0.108) * Math.PI, c = Math.cos(a), q = Math.sin(a), n = 0.7 + 0.5 * hash(i, 3, s + 5), p = [], row = i % 2;
    for (let j = 0; j <= 7; j++) { const t = j / 7, l = 0.0135 + (0.0085 + 0.003 * n) * t; p.push([...P(s * (c * l + 0.001), 0.001 + q * l * 1.1 - 0.0065 * t * t * n, 0.0082 - 0.0016 * row - 0.0085 * t * t), (0.0046 - 0.002 * t * t) * K]); }
    mane.push([tube(p), 0.0007]);
  }
  let lion = add(ellipsoid(P(0, 0, 0), [0.0165 * K, 0.0205 * K, 0.0115 * K], R), [...both((s) => E(0.0075 * s, -0.0065, 0.0095, [0.0072, 0.006, 0.0058])), ...both((s) => E(0.0112 * s, 0.0005, 0.0065, [0.0055, 0.0075, 0.0052])), E(0, -0.0205, 0.0065, [0.0072, 0.0058, 0.0062], 0.002),
    [cone(P(0, 0.009, 0.0108), P(0, -0.0035, 0.0168), 0.0036 * K, 0.0046 * K), 0.003], E(0, -0.0045, 0.0172, [0.0062, 0.0034, 0.0036], 0.0016), ...both((s) => [cone(P(0.0028 * s, 0.0072, 0.0125), P(0.0125 * s, 0.0112, 0.0085), 0.0031 * K, 0.0026 * K), 0.002]), ...both((s) => E(0.0145 * s, 0.0165, 0.001, [0.0045, 0.0045, 0.0035])), ...mane]);
  lion = carve(lion, [...both((s) => E(0.0066 * s, 0.0032, 0.0135, [0.0042, 0.0028, 0.0042], 0.0012)), E(0, -0.0142, 0.0165, [0.0074, 0.0024, 0.0075], 0.001), [cone(P(0, 0.0145, 0.0125), P(0, 0.0085, 0.0148), 0.0008 * K, 0.0011 * K), 0.0012]]);
  lion = add(lion, both((s) => [sphere(P(0.0064 * s, 0.003, 0.0098), 0.0023 * K), 0.0006]));
  return add(f, [[lion, 0.0025]]);
}

/** A point of the right hand: the pixel of the museum photograph, and the metres it lies in front of the middle of the grip. */
const grasp = (x, y, e) => { const { o, d } = MUSEUM.ray(x, y), c = SWORD.at(0, 0.08), t = V.dot(V.sub(c, o), MUSEUM.dir) / V.dot(d, MUSEUM.dir); return V.mad(V.mad(o, d, t), MUSEUM.dir, e); };
/** The right hand round the lower half of the grip: the forefinger bent higher than the rest, three fingers side by side across the front, the thumb on the other side. */
const handR = () => {
  const h = hold({ carved: true, wrist: J.wrR, at: SWORD.at(0, 0.055), dir: SWORD.y, r: 0.0195, side: -1, back: V.add(V.mul(SWORD.z, -1), V.mul(SWORD.x, -0.45)), s: 0.96, thick: [[1.3, 1.34, 1.14, 1.0], [1.2, 1.08, 1.06, 1.08], [1.1, 0.98, 0.98, 1.0], [1.0, 0.86, 0.86, 0.9]],
    joints: [[[199, 544, -0.034], [184, 550.5, 0.0], [188, 556.5, 0.0195], [194.5, 561.5, 0.0255]], [[200, 558, -0.034], [183.5, 567, 0.006], [198, 568.5, 0.0262], [211.5, 569.5, 0.0245]], [[202, 570, -0.034], [186, 579, 0.006], [198, 580.5, 0.0252], [209, 581.5, 0.024]], [[205, 581, -0.032], [190.5, 588.5, 0.006], [197, 589.5, 0.0215], [203.5, 590.5, 0.0215]]].map((f) => f.map((q) => grasp(...q))),
    thumb: [[234, 527, -0.048, 1], [226, 530, -0.02, 1.1], [223, 536, -0.001, 1.12], [222.5, 545, 0.004, 1.16]].map(([x, y, e, r]) => ({ xyz: grasp(x, y, e), r, out: MUSEUM.dir })) });
  // the back of the hand behind the grip: broad, and running straight into the forearm
  return { ...h, field: add(h.field, [[union(0.02, cone(J.wrR, grasp(203, 552, -0.034), 0.034, 0.0205), cone(J.wrR, grasp(212, 570, -0.034), 0.03, 0.0165)), 0.012]]) };
};
/** The left hand closed on the bunch of cloth. */
const handL = () => hold({ wrist: J.wrL, at: FIST, dir: [-0.12, 0.9, -0.25], r: [0.021, 0.022, 0.02, 0.017], side: 1, back: [0.35, 0.05, 1], s: 0.98, thumb: null });

/** The face, by the photograph: a broad soft oval with a full chin, wide-set blank eyes under heavy lids, a straight nose with clear wings, full lips at rest. */
function headLocal() {
  return add(portrait('matron', {
    high: { crown: 0.119 } }),
    [[ear(1, [0.0765, -0.01, 0.005], 0.98), 0.004], [ear(-1, [0.0775, -0.011, 0.007], 0.98), 0.004], [ellipsoid([0, 0.029, -0.025], [0.083, 0.096, 0.109]), 0.01]]);
}
/**
 * Her hair, in the frame of the head: combed up from the forehead to a knot of loops with a plait round its foot; at the sides it swells out in one broad
 * mass that grows out of the crown, falls over the top of the ear in deep waves and goes back into the nape.
 */
function hair() {
  const c = [0, 0.031, -0.024], K = [0.008, 0.118, -0.036], cap = ellipsoid(c, [0.088, 0.101, 0.114]);
  const crown = union(0.03, cap, cone(V.add(K, [0, 0.004, 0]), V.add(K, [0, -0.05, 0.004]), 0.036, 0.07)), side = (s) => union(0.024, ellipsoid([0.079 * s, 0.036 + 0.006 * s, -0.012], [0.044, 0.056, 0.05], M3.rotZ(-4 * s)), ellipsoid([0.066 * s, 0.075, 0.004], [0.026, 0.036, 0.042], M3.rotZ(24 * s)), ellipsoid([0.067 * s, -0.014 + 0.006 * s, -0.048], [0.031, 0.054, 0.034], M3.rotZ(-20 * s)));
  const full = union(0.026, crown, side(1), side(-1));
  // it ends along the hairline: an oval round the face, open behind the ears
  const mass = (x, y, z) => { const q = ((Math.abs(x / 0.0715) ** 2.5 + Math.abs((y + 0.004) / (y > -0.004 ? 0.092 : 0.099)) ** 2.5) ** 0.4 - 1) * 0.07, back = (0.008 - z) * 0.9, low = y + 0.075; return smax(full(x, y, z), -Math.min(Math.max(q, back), low), 0.007); };
  mass.b = full.b; mass.slack = 0;
  const sides = (x, y, z) => smoothstep(0.6, 1.0, Math.atan2(Math.abs(x), y - 0.024)) * smoothstep(-0.115, -0.07, z);
  const up = (x, y, z) => { const a = Math.atan2(x - K[0], z - K[2] + 0.05 * (y - K[1])), r = Math.hypot(x - K[0], z - K[2]); return [a * 11 + 0.35 * Math.sin(5 * a) + 0.2 * Math.sin(11 * a + 1) + 0.22 * Math.sin(r / 0.026 * 6.283 + 4 * a), r, (1 - sides(x, y, z)) * smoothstep(0.012, 0.03, r)]; };
  const flow = (x, y, z) => {
    const f = Math.atan2(Math.abs(x), y - 0.024), u = 0.052 - z, on = sides(x, y, z); if (on <= 0) return [0, 0, 0];
    // from the temple down and out, then in waves to the back
    const s = x < 0 ? 0.4 : 0, v = f - 0.5 * (1 - Math.exp(-Math.max(0, u) / 0.034)) + 0.11 * Math.sin(u / 0.056 * 6.283 + 0.6 + s - 0.8 * f) + 0.035 * Math.sin(3.3 * f + s * 7);
    return [v * 4.3 + s, u + 0.02 * f, on];
  };
  const parts = [[waved(waved(mass, { flow: up, deep: 0.0034, fine: 0.35, teeth: 2, swell: 0.0008, every: 0.026, seed: 25 }), { flow, deep: 0.0072, fine: 0.22, teeth: 3, swell: 0.0018, every: 0.056, seed: 4 }), 0]];
  // the knot: hair drawn up into a dome, its strands turned over at the top; in front loops lie on it in three tiers, on the back a few more
  const D = V.add(K, [0.002, 0.012, 0.002]), dome = [0.056, 0.053, 0.051], loops = [];
  const bun = waved(ellipsoid(D, dome), { flow: (x, y, z) => { const a = Math.atan2(x - D[0], z - D[2]), t = (y - D[1]) / dome[1]; return [a * 2.4 + 0.5 * t * t + 0.3 * Math.sin(3 * a), y, smoothstep(0.99, 0.8, t)]; }, deep: 0.0075, fine: 0.25, teeth: 3, seed: 9 });
  for (const [az, el, R, L, lean] of [[-31, -13, 0.0165, 1.6, 0.1], [4, -15, 0.0175, 1.65, -0.1], [38, -13, 0.0165, 1.6, 0.05], [-14, 19, 0.0185, 1.7, 0.12], [24, 21, 0.019, 1.75, -0.15], [4, 56, 0.0165, 1.3, 0], [-52, 24, 0.017, 1.7, 0.25], [66, 22, 0.0165, 1.7, -0.25], [-72, -10, 0.0165, 1.7, 0], [78, -12, 0.0165, 1.7, 0], [128, 4, 0.02, 1.8, 0.2], [180, 6, 0.021, 1.8, 0], [-128, 5, 0.02, 1.8, -0.2], [154, 46, 0.018, 1.5, 0], [-150, 48, 0.018, 1.5, 0]]) {
    const a = az * Math.PI / 180, at = (d) => { const e = (el + d) * Math.PI / 180; return V.add(D, [Math.sin(a) * Math.cos(e) * dome[0], Math.sin(e) * dome[1], Math.cos(a) * Math.cos(e) * dome[2]]); }, foot = at(0), up = V.sub(at(40), foot), o = V.norm(V.sub(at(14), D));
    loops.push([loop(V.mad(foot, o, -0.0035), V.add(up, V.mul([Math.cos(a), 0, -Math.sin(a)], 0.02 * lean)), o, R, { long: L, thick: 0.27, fill: 0.44 }), 0.002]);
  }
  parts.push([add(bun, loops), 0.004]);
  // the plait round the foot of the knot
  const ring = [];
  for (let i = 0; i <= 12; i++) { const a = (-170 + i * 340 / 12) * Math.PI / 180; ring.push([D[0] + Math.sin(a) * 0.0585, D[1] - 0.026 - 0.006 * Math.cos(a), D[2] + Math.cos(a) * 0.0565, 0.0088]); }
  parts.push([plait(ring, (p) => [p[0] - K[0], 0.02, p[2] - K[2]], { turns: 9, steps: 6 }), 0.002]);
  return add(parts[0][0], parts.slice(1));
}

export const headPx = (x, y, z) => { const { o, d } = MUSEUM.ray(x, y), Q = (v) => V.mul(M3.apply(M3.transpose(HEAD_R), v), 1 / HEAD_S), a = Q(V.sub(o, J.head)), b = Q(d), t = (z - a[2]) / b[2]; return V.mad(a, b, t); };       // a pixel of the museum photograph in the frame of the head, at depth z
const headOn = () => move(scale(add(headLocal(), [[hair(), 0.004]]), HEAD_S), HEAD_R, J.head);

/** The two tresses that fall from the nape over the shoulders. */
function tresses(body) {
  const lie = (x, y, up) => MUSEUM.onto(body, x, y, up) || MUSEUM.onto(body, x, y, up + 0.012) || MUSEUM.atZ(x, y, 0.02), w = (x, y, z) => V.add(J.head, M3.apply(HEAD_R, V.mul(headPx(x, y, z), HEAD_S)));
  const out = (p) => V.norm([p[0] - 0.05, 0.05, p[2] - 0.02]);
  // the left one starts behind the ear and lies on the side of the neck, then over its slope and forward onto the shoulder, whose outline in the photograph lies at z 0.1
  const at = (x, y, z) => MUSEUM.atZ(x, y, z), L = [[...w(451, 173, -0.03), 0.012], [...at(459, 184, 0.074), 0.0165], [...at(464, 197, 0.07), 0.0175], [...at(466, 210, 0.07), 0.0165], [...at(471, 223, 0.074), 0.0155], [...at(480, 235, 0.082), 0.013], [...at(488, 246, 0.09), 0.0105], [...at(494, 257, 0.096), 0.005]];
  const R = [[...w(385, 194, -0.055), 0.014], [...w(379, 208, -0.06), 0.0165], [...w(379, 221, -0.066), 0.0165], [...w(371, 235, -0.072), 0.0155], [...w(359, 249, -0.082), 0.0135], [...w(349, 262, -0.095), 0.008]];
  const flat = (p) => V.norm([p[0] - 0.09, 0.1, p[2] + 0.12]);
  // no sculptor leaves a lock hanging free: stone stands between it and the neck
  const web = limb(L.slice(0, 8).map(([x, y, z, r], i) => [x - 0.018 - (i > 3 ? 0.002 : 0), y - (i > 3 ? 0.016 : 0.002), z - 0.012, r * 1.05]));
  return { web, field: union(0.004, tress(L, flat, { flat: 0.5, strands: 5, deep: 0.0036, wave: 0.3, waves: 1.7, twist: 20, steps: 14, seed: 3 }), tress(R, flat, { flat: 0.42, strands: 5, deep: 0.0036, wave: 0.36, waves: 1.6, phase: 1, twist: 22, seed: 8 })) };
}

function ground() { return slab({ half: [0.208, 0.207], cut: 0, h: EDGE, seed: 25, name: ['\u0130VST\u0130T\u0130A', -0.136, 0.118, 0.0165, 0.2075, 0.026, 0.0024] }); }

export function build(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name), parts = [], body = nude();
  if (want('ground')) parts.push([ground(), 0.004]);
  if (want('nude')) parts.push([body, 0.004]);
  if (params.parts && want('hull')) parts.push([hull(), 0.004]);
  if (want('main')) { const main = mainSheet(body); parts.push([main.field, 0.003], [slope(body, main).field, 0.01], [turned(body, main).field, 0.004]); }
  if (want('sleeve')) parts.push([sleeve(body).field, 0.003]);
  if (want('sleeve')) parts.push([heap().field, 0.004]);
  if (want('sleeve')) parts.push([cuff().field, 0.003]);
  if (want('hands')) parts.push([handL().field, 0.006], [handR().field, 0.006]);
  if (want('sword')) parts.push([sword(), 0.002]);
  if (want('head')) { const t = tresses(body); parts.push([t.web, 0.03], [headOn(), 0.02], [t.field, 0.004]); }
  const [first, ...rest] = parts;
  return add(first[0], rest);
}

export const VIEWS = {
  neckB: { yaw: 180, target: [0.07, 1.68, 0.1], span: 0.44, dist: 4, aspect: 0.9 }, neckL: { yaw: 90, target: [0.07, 1.68, 0.1], span: 0.44, dist: 4, aspect: 0.9 }, neckR: { yaw: 265, target: [0.07, 1.68, 0.1], span: 0.44, dist: 4, aspect: 0.9 }, neckF: { yaw: 17.4, target: [0.07, 1.68, 0.1], span: 0.44, dist: 4, aspect: 0.9 },
  hip: { yaw: 17.36, pitch: -1.4, target: [0.13, 0.95, 0.1], span: 0.62, dist: 3, aspect: 0.8 },
  museum: MUSEUM.view(), garden1: GARDEN1.view(), garden2: GARDEN2.view(),
  front: { yaw: 0, target: [0, 0.96, 0], span: 2.02, dist: 7, aspect: 0.48 },
  left: { yaw: 90, target: [0, 0.96, 0], span: 2.02, dist: 7, aspect: 0.42 },
  back: { yaw: 180, target: [0, 0.96, 0], span: 2.02, dist: 7, aspect: 0.48 },
  // the skirt from the sides no photograph shows
  s80: { yaw: 80, target: [0.08, 0.7, 0], span: 1.3, dist: 7, aspect: 0.55 }, s125: { yaw: 125, target: [0.08, 0.7, 0], span: 1.3, dist: 7, aspect: 0.6 }, s180: { yaw: 180, target: [0.05, 0.7, 0], span: 1.3, dist: 7, aspect: 0.55 },
  s230: { yaw: 230, target: [0, 0.7, 0], span: 1.3, dist: 7, aspect: 0.55 }, s265: { yaw: 265, target: [0, 0.75, 0], span: 1.3, dist: 7, aspect: 0.5 }, s310: { yaw: 310, target: [0, 0.75, 0], span: 1.3, dist: 7, aspect: 0.55 },
  right: { yaw: -90, target: [0, 0.96, 0], span: 2.02, dist: 7, aspect: 0.42 },
};
