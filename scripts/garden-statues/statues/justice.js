/**
 * Правосудие (ЛС-25, position 31 of the Summer Garden) as one implicit sculpt.
 * Frame: metres, y up, the slab stands on y = 0, IVSTITIA faces +z, her left is +x.
 */
import { V, M3, sphere, ellipsoid, cone, tube, spline, box, union, add, carve, move, scale, offset, smoothstep, castRay } from '../../horse-tamers/lib/sdf.js';
import { foot, hold, limb } from '../lib/anatomy.js';
import { trunk, leg, arm, frame, shoulders, armpit, breast, nipple, navel, furrow, wide } from '../lib/body.js';
import { ear } from '../lib/face.js';
import { visage } from '../lib/visage.js';
import { waveLock, snail, loop, plait, combed } from '../lib/hair.js';
import { photo } from '../lib/photo.js';
import { wrap, net, mantle } from '../lib/mantle.js';
import { slab } from '../lib/plinth.js';

export const MUSEUM = photo({ eye: [0.947, 0.870, 3.046], yaw: 17.36, pitch: -1.40, roll: 0.56, focal: 1787.8, size: [765, 1200] });
export const GARDEN1 = photo({ eye: [1.045, 0.651, 2.697], yaw: 21.29, pitch: -5.81, roll: 0.71, focal: 801.2, size: [411, 600] });
export const GARDEN2 = photo({ eye: [0.076, 0.645, 2.985], yaw: 1.26, pitch: -5.70, roll: -0.53, focal: 850.1, size: [412, 600] });

export const CLOSED = true;
export const FINE = 1.5;
/** The tip of the nose, both eyes and the lips are cast finer (lib/cast.js `closer`). */
export const CLOSE = [{ box: [0.08, 1.668, 0.17, 0.165, 1.695, 0.27] }, { box: [0.07, 1.698, 0.15, 0.18, 1.7375, 0.26], rounds: 2 }, { box: [0.092, 1.636, 0.15, 0.149, 1.67, 0.26], rounds: 2 }];
export const BOUNDS = [-0.42, -0.01, -0.3, 0.42, 1.93, 0.42];
const EDGE = 0.066;

const J = {
  hipR: [0.04, 0.98, 0.075], kneeR: [-0.058, 0.592, 0.15], ankleR: [-0.163, 0.152, 0.03],
  hipL: [0.175, 0.985, 0.05], kneeL: [0.108, 0.55, 0.02], ankleL: [0.042, 0.148, -0.055],
  shR: [-0.098, 1.482, 0.005], elR: [-0.172, 1.215, -0.045], wrR: [-0.21, 1.08, 0.14],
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
    [0.107, 1.21, 0.078, 0.145, 0.115, 0.092, -13], [0.1, 1.29, 0.082, 0.142, 0.106, 0.09, -17], [0.08, 1.38, 0.082, 0.156, 0.104, 0.096, -21], [0.06, 1.46, 0.076, 0.163, 0.094, 0.096, -23], [0.05, 1.53, 0.07, 0.142, 0.074, 0.082, -24], [0.047, 1.58, 0.066, 0.09, 0.052, 0.062, -20], [0.048, 1.62, 0.066, 0.046, 0.034, 0.04, -10]]);
}
const legs = () => [leg({ hip: J.hipR, knee: J.kneeR, ankle: J.ankleR, front: [-0.18, 0.1, 1], side: -1, thigh: 0.93, s: 1.13, dimples: 0 }), leg({ hip: J.hipL, knee: J.kneeL, ankle: J.ankleL, front: [0.1, 0, 1], side: 1, thigh: 1.06, s: 1.16, dimples: 0 })];

function nude() {
  let f = trunkOnly();
  const C = frame([0.05, 1.552, 0.108], [0.02, 1, 0.02], [-0.4, -0.04, 0.92]);
  f = shoulders(f, { C, head: J.head, skull, sh: { L: J.shL, R: J.shR }, el: { L: J.elL, R: J.elR }, neck: 0.057, turn: 1, pit: 0.35 });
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

const armR = () => arm({ sh: J.shR, el: J.elR, wr: J.wrR, front: [-0.3, 0.3, 1], s: 1.02, into: V.lerp(J.wrR, SWORD.hand, 0.35) });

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
    cone([0.16, 1.04, -0.034], [0.14, 0.5, -0.085], 0.08, 0.056), cone([0.14, 0.5, -0.085], [0.12, -0.02, -0.15], 0.056, 0.06),   // the curtain behind the legs
    cone([0.055, 1.0, -0.038], [-0.05, 0.5, -0.088], 0.082, 0.055), cone([-0.05, 0.5, -0.088], [-0.125, -0.02, -0.138], 0.055, 0.062), cone([0.12, 0.0, -0.148], [-0.12, 0.0, -0.138], 0.056, 0.06),
    cone([0.05, 1.24, -0.0], [0.125, 0.9, -0.034], 0.085, 0.096));
}

/** The rim of the mantle where it stands off the left hip, and the slope from it down to the skin. */
const RIM = [[533, 542, 0.125], [548, 527, 0.095], [560, 509, 0.055], [567, 491, 0.01], [558, 475, -0.035], [544, 461, -0.07], [529, 448, -0.1], [513, 436, -0.12]].map((p) => MUSEUM.atZ(...p));
function slope(body) {
  const skin = [[524, 549, 0.14], [534, 535, 0.115], [541, 517, 0.08], [543, 500, 0.045], [538, 481, 0.01], [528, 462, -0.025], [517, 446, -0.06], [508, 434, -0.085]].map((p) => MUSEUM.atZ(...p)), rows = [skin.map((p, i) => V.add(V.lerp(p, RIM[i], -0.25), [0, -0.012, 0])), skin, skin.map((p, i) => V.add(V.lerp(p, RIM[i], 0.5), [0, 0.003, 0])), RIM.map((p) => V.add(p, [-0.001, -0.001, 0]))];
  return mantle(net(rows, { cell: 0.008 }), { photo: MUSEUM, against: body, clear: -0.004, step: 0.003, lines: [{ ridge: [{ u: 0.3, v: 0.4 }, { u: 0.36, v: 0.7 }, { u: 0.42, v: 1 }], h: 0.004, w: 0.02 }, { dart: [{ u: 0.62, v: 0.35 }, { u: 0.6, v: 0.6 }, { u: 0.6, v: 0.85 }], h: 0.005, w: 0.02 }] });
}

/** The part of the mantle that lies over the right forearm: from the fist over the elbow, and down behind it. */
function sleeve(body) {
  const mass = union(0.05, offset(armR().field, 0.012),
    cone([-0.14, 1.41, 0.0], [-0.2, 1.21, 0.03], 0.05, 0.1), cone([-0.09, 1.31, 0.165], [-0.2, 1.23, 0.1], 0.05, 0.085),
    cone([-0.11, 1.3, 0.15], [-0.11, 1.185, 0.15], 0.036, 0.03), cone([-0.235, 1.2, 0.0], [-0.235, 0.92, -0.05], 0.095, 0.075));
  const base = wrap(mass, { axis: [[-0.17, 1.47, 0.02], [-0.2, 1.2, 0.05], [-0.23, 0.82, -0.03]], up: [0, 1, 0], reach: 0.4, soft: 3 }), G = (x, y) => ({ px: [x, y], in: GARDEN2 });
  const n = 0.0014, L = (points, h, up, o = {}) => ({ lap: points, h: h.map((v) => v * n), up, ends: [0, 0], ...o });
  return mantle(base, {
    photo: MUSEUM, against: body, clear: -0.003,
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
      L([{ t: 168, y: 1.4 }, { t: 186, y: 1.28 }, { t: 208, y: 1.14 }, { t: 218, y: 1.0 }, { t: 218, y: 0.885 }], [0, 14, 24, 24, 18], [1, 0], { over: 0.011 }),
      L([{ t: 212, y: 1.41 }, { t: 226, y: 1.33 }, { t: 240, y: 1.23 }, { t: 246, y: 1.12 }], [0, 12, 14, 0], [1, 0]),
      L([{ t: 124, y: 1.32 }, { t: 138, y: 1.2 }, { t: 154, y: 1.07 }, { t: 164, y: 0.89 }], [0, 14, 20, 16], [1, 0], { over: 0.011 }),
      L([{ t: -92, y: 1.1 }, { t: -84, y: 1.03 }, { t: -72, y: 0.98 }], [0, 14, 10], [1, 0]),
    ],
    hem: { top: { r: 0.005, out: false, turn: 130 }, bottom: { r: 0.0045, turn: 180 } },
  });
}

function mainSheet(body) {
  const base = wrap(hull(), { axis: [[-0.02, 1.36, 0.015], [0.02, 1.16, 0.02], [0.1, 0.92, 0.02], [0.04, 0.05, -0.05]], reach: 0.45, cell: 0.007, soft: 9 });
  const n = 0.0014, L = (points, h, up, o = {}) => ({ lap: points, h: h.map((v) => v * n), up, ends: [0, 0], ...o });
  return mantle(base, {
    name: 'main', photo: MUSEUM, against: body, clear: -0.003,
    top: [[292, 396], [310, 396], [328, 402], [341, 420], [348, 446], [356, 478], [373, 514], [406, 538], [444, 554], [482, 563], [508, 556], [524, 548], ...RIM.map((xyz) => ({ xyz })), { t: 150, y: 1.245 }, { t: 180, y: 1.27 }, { t: 225, y: 1.3 }, { t: 265, y: 1.29 }, { t: 290, y: 1.28 }],
    bottom: [[310, 655], [316, 667], [325, 683], [333, 698], [341, 721], [351, 743], [363, 763], [381, 784], [400, 805], [420, 822], [445, 842], [470, 859], [492, 874], [508, 886], [522, 900], [533, 920], [537, 940], { t: 126, y: 0.2 }, { t: 131, y: 0.075 }, { t: 150, y: 0.064 }, { t: 180, y: 0.064 }, { t: 215, y: 0.064 }, { t: 243, y: 0.07 }, { t: 251, y: 0.3 }, { t: 254, y: 0.6 }, { t: 262, y: 0.76 }, { t: 274, y: 0.806 }, { t: 288, y: 0.842 }, { t: 302, y: 0.858 }],
    lines: [
      L([[322, 414], [329, 441], [336, 459], [343, 474], [352, 491], [362, 507], [376, 524], [395, 539], [416, 549], [438, 558]], [5, 8, 12, 15, 19, 21, 22, 20, 13, 0], [0.5, -1]),
      L([[309, 412], [315, 440], [321, 460], [330, 479], [342, 497], [356, 514], [375, 531], [395, 548], [415, 562], [432, 571]], [4, 9, 12, 14, 15, 14, 10, 8, 5, 0], [1, -1]),
      L([[299, 410], [304, 434], [311, 458], [317, 482], [321, 507], [324, 530], [329, 550], [340, 566], [355, 579], [372, 588], [395, 592], [420, 591], [445, 587], [470, 580], [497, 571], [520, 562], [538, 551],
        { t: 88, y: 1.035 }, { t: 106, y: 1.05 }, { t: 132, y: 1.045 }, { t: 166, y: 1.02 }, { t: 205, y: 1.04 }, { t: 238, y: 1.1 }, { t: 262, y: 1.2 }], [6, 12, 15, 16, 16, 17, 20, 26, 28, 29, 29, 27, 24, 20, 17, 15, 14, 14, 15, 19, 26, 28, 18, 4], [0, -1]),      // on round the hip and across the back to the right elbow
      L([[366, 596], [385, 607], [405, 615], [430, 622], [455, 627], [480, 630], [505, 630], [527, 626], [543, 617], [552, 600],
        { t: 96, y: 0.94 }, { t: 114, y: 0.945 }, { t: 141, y: 0.92 }, { t: 172, y: 0.905 }, { t: 205, y: 0.93 }, { t: 232, y: 0.985 }, { t: 250, y: 1.06 }], [4, 20, 27, 28, 28, 26, 24, 19, 15, 12, 12, 13, 18, 24, 22, 12, 0], [0, -1]),
      L([[492, 623], [505, 612], [520, 597], [533, 578], [542, 556], [548, 535], [553, 512]], [0, 13, 19, 20, 16, 10, 0], [-1, -1]),
      L([[566, 495], [560, 520], [553, 545], [546, 568], [541, 590]], [3, 10, 12, 8, 0], [-1, 0]),
      L([[430, 656], [448, 659], [470, 658], [492, 653], [512, 646], [530, 634], [545, 618], { t: 84, y: 0.912 }, { t: 95, y: 0.926 }], [0, 11, 15, 15, 13, 12, 11, 8, 0], [0, -1]),
      L([[370, 600], [385, 618], [400, 635], [415, 650], [430, 664], [447, 676], [467, 687], [487, 695], [504, 699]], [8, 18, 23, 25, 25, 23, 20, 13, 0], [0.7, -1]),
      L([[466, 735], [480, 724], [495, 713], [510, 699], [524, 683], [535, 668], [546, 647], { t: 92, y: 0.878 }, { t: 103, y: 0.904 }, { t: 113, y: 0.928 }], [0, 15, 21, 21, 17, 15, 14, 12, 7, 0], [-1, -1]),
      L([[466, 776], [482, 768], [498, 759], [513, 746], [525, 728], [534, 705], { t: 87, y: 0.79 }, { t: 96, y: 0.835 }, { t: 107, y: 0.88 }], [2, 10, 13, 13, 12, 11, 10, 6, 0], [-1, -1]),
      L([[384, 622], [395, 648], [408, 675], [422, 702], [436, 726], [450, 748], [463, 768], [478, 786], [494, 804]], [4, 10, 10, 9, 8, 8, 8, 8, 3], [-1, 1], { lip: 0.12, scoop: 0.25 }),
      { ridge: [[326, 690], [336, 716], [350, 745], [368, 770], [392, 798], [420, 822], [450, 846], [480, 868], [508, 886], [530, 912]], h: [0, 0.008, 0.012, 0.014, 0.014, 0.014, 0.012, 0.01, 0.008, 0], w: [[0.045, 0.045], [0.03, 0.03]] },
      L([[312, 658], [326, 680], [340, 700], [357, 717], [378, 732], [402, 747], [427, 761], [448, 773], [463, 786], [480, 802], [496, 820]], [4, 14, 24, 30, 32, 32, 30, 26, 18, 9, 0], [0, -1]),
      L([[400, 797], [420, 800], [443, 806], [465, 811], [488, 815]], [0, 9, 13, 10, 0], [0, -1]),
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
      // the back, which no photograph shows: the two swags come round from the left hip; falls to the ground
      L([{ t: 228, y: 1.2 }, { t: 205, y: 1.15 }, { t: 178, y: 1.135 }, { t: 150, y: 1.15 }], [0, 12, 13, 0], [0, -1]),
      L([{ t: 196, y: 0.9 }, { t: 186, y: 0.8 }, { t: 166, y: 0.62 }, { t: 146, y: 0.42 }, { t: 132, y: 0.24 }, { t: 124, y: 0.12 }], [0, 18, 30, 34, 30, 18], [1, 0], { over: 0.012 }),
      L([{ t: 222, y: 0.93 }, { t: 216, y: 0.76 }, { t: 205, y: 0.56 }, { t: 192, y: 0.36 }, { t: 178, y: 0.18 }, { t: 168, y: 0.08 }], [0, 14, 26, 32, 30, 24], [1, 0], { over: 0.012 }),
      L([{ t: 178, y: 0.66 }, { t: 172, y: 0.48 }, { t: 160, y: 0.28 }, { t: 146, y: 0.09 }], [0, 12, 18, 14], [1, 0]),
      L([{ t: 238, y: 0.92 }, { t: 234, y: 0.8 }, { t: 225, y: 0.66 }, { t: 216, y: 0.54 }], [0, 13, 14, 0], [1, 0]),
      L([{ t: 152, y: 0.88 }, { t: 146, y: 0.74 }, { t: 133, y: 0.56 }, { t: 118, y: 0.4 }], [0, 14, 20, 8], [1, 0], { over: 0.012 }),
      { dart: [[299, 498], [305, 517], [310, 533], [314, 545]], h: 0.014, w: 0.011 },
      L([{ t: 112, y: 0.85 }, { t: 100, y: 0.81 }, [541, 688], [533, 714], [523, 751], [509, 783], [497, 806]], [0, 8, 13, 15, 18, 20, 14], [-1, 0]),       // the back seen past the edge of the front
      { dart: [[454, 739], [465, 742], [476, 746]], h: 0.004, w: 0.016, ends: [0.015, 0.015] }, { dart: [[468, 753], [484, 751], [500, 746]], h: 0.004, w: 0.016, ends: [0.015, 0.015] },
    ],
    hem: { top: { r: 0.0045, out: false, turn: ([, y, z]) => 130 * smoothstep(0.08, 0.0, z) }, bottom: { r: 0.005, out: false, turn: ([x, y]) => (y < 0.1 ? 40 : 40 + 110 * smoothstep(0.3, 0.42, y)) * Math.max(smoothstep(-0.06, 0.02, x + (y < 0.5 ? 1 : 0)), 0.8 * smoothstep(-0.075, -0.095, x)) } },
  });
}

/** The edge of the mantle that has turned over at the corner of the hem: it shows its inside and runs down to the ground. */
function turned(body) {
  const z = [-0.028, -0.046, -0.07, -0.094, -0.116, -0.134, -0.14], left = [[482, 862], [470, 908], [459, 950], [449, 990], [440, 1026], [434, 1050], [438, 1072]], right = [[540, 922], [524, 962], [508, 990], [495, 1011], [483, 1031], [471, 1051], [459, 1074]];
  // from behind the shin to the free edge: a fan of cloth, hollow towards the leg and full towards the edge
  const rows = left.map((l, i) => { const a = MUSEUM.atZ(...l, z[i] - 0.012), b = MUSEUM.atZ(...right[i], z[i] - 0.03 + 0.004 * i - (i === 0 ? 0.036 : 0)), q = 1 - i / 8, up = Math.max(0, 1 - i / 3), m = (t, h) => V.add(V.lerp(a, b, t), [-0.004 * q, 0, h * q]); return [V.add(a, [-0.012, 0.002, -0.03]), a, m(0.28, 0.006), m(0.55, 0.018), m(0.82, 0.016), b, V.add(b, [-0.014 - 0.012 * up, 0.003, -0.036 + 0.02 * up]), V.add(b, [-0.03 - 0.035 * up, 0.006, -0.085 + 0.006 * i + 0.045 * up])]; /* and back out of sight, to the curtain */ });
  const n = 0.001, L = (points, h, up, o) => ({ lap: points, h: h.map((v) => v * n), up, ends: [0, 0], ...o });
  return mantle(net(rows, { cell: 0.008 }), { photo: MUSEUM, against: body, clear: -0.002, step: 0.0028, spread: 0.05, lines: [
    L([[497, 892], [482, 935], [468, 975], [456, 1012], [447, 1046]], [0, 9, 13, 11, 5], [-1, -0.3]),
    L([[517, 920], [501, 953], [484, 985], [468, 1018], [455, 1052]], [0, 10, 15, 13, 6], [-1, -0.4]),
    { ridge: [[532, 944], [514, 970], [497, 996], [480, 1022], [464, 1052]], h: [0.002, 0.006, 0.008, 0.007, 0.003], w: 0.016, ends: [0, 0] }, { dart: [[499, 984], [492, 990], [484, 999]], h: 0.005, w: 0.012 },
  ] });
}

/** What of it lies on the slab in a heap at the corner. */
function heap() {
  const P = (x, y, z) => MUSEUM.atZ(x, y, z);
  const rows = [[P(452, 1062, -0.17), P(470, 1040, -0.18), P(503, 1014, -0.2), P(532, 1026, -0.215), P(541, 1034, -0.225)], [P(452, 1072, -0.155), P(476, 1056, -0.15), P(505, 1034, -0.165), P(528, 1043, -0.185), P(541, 1050, -0.215)],
    [P(454, 1080, -0.15), P(480, 1074, -0.125), P(508, 1062, -0.125), P(526, 1062, -0.15), P(538, 1066, -0.2)], [P(458, 1085, -0.15), P(482, 1086, -0.13), P(506, 1088, -0.115), P(522, 1078, -0.14), P(534, 1072, -0.195)]];
  const n = 0.001, L = (points, h, up) => ({ lap: points, h: h.map((v) => v * n), up, ends: [0, 0] });
  return mantle(net(rows, { cell: 0.007 }), { photo: MUSEUM, step: 0.0025, spread: 0.05, lines: [
    L([[456, 1064], [468, 1046], [480, 1030], [492, 1020]], [4, 11, 11, 3], [1, 0.4]), L([[533, 1038], [522, 1050], [511, 1061], [498, 1070], [482, 1078]], [2, 12, 16, 12, 2], [-1, -1]), { ridge: [[466, 1068], [480, 1052], [494, 1036], [505, 1024]], h: [0.002, 0.006, 0.007, 0.002], w: 0.013 }, { dart: [[474, 1070], [488, 1056], [500, 1042]], h: 0.006, w: 0.012, ends: [0.01, 0.01] }, { ridge: [[490, 1080], [506, 1070], [520, 1058]], h: 0.005, w: 0.011 },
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
  return mantle(net([back, L1, T1, deep.map((q) => P(...q)), inner.map((q) => P(...q))], { cell: 0.006 }), { photo: MUSEUM, step: 0.0024, spread: 0.04, lines: [
    { ridge: [[297, 379], [295, 370], [298, 363], [304, 362], [305, 369]], h: 0.005, w: 0.0075, ends: [0.004, 0.008] },       // the small curl where the roll folds back
    { dart: [[301, 376], [300, 370], [301, 367]], h: 0.004, w: 0.006, ends: [0.004, 0.004] }, { dart: [[309, 366], [317, 373], [323, 384]], h: 0.004, w: 0.01 },
    { ridge: [[284, 446], [292, 455], [300, 462]], h: 0.004, w: 0.014 },
    { dart: [[276, 372], [284, 377], [290, 383]], h: 0.004, w: 0.01 },
  ] });
}

const SHEETS = { main: mainSheet, slope, sleeve, turned, heap, cuff };
/** The sheets as plain triangles, for a quick look while the lines are being drawn. */
export function sheets(names) { const body = nude(); return Object.fromEntries(Object.entries(SHEETS).filter(([n]) => !names || names.includes(n)).map(([n, f]) => [n, f(body)])); }

const box3 = (c, h, r = 0.003) => box(c, h, r, SWORD.R);
/** Blade, guard with its volutes and the lion's mask, the ribbed grip and the pommel. */
function sword() {
  const { at, R, long } = SWORD, blade = [];
  // six-sided: a flat down the middle and two bevels, narrowing to the point
  const cross = (x, y, z) => { const q = M3.apply(M3.transpose(R), V.sub([x, y, z], at(0, 0))), t = Math.min(1, Math.max(0, -q[1] / long)), w = 0.043 - 0.0125 * t, d = 0.014 - 0.003 * t, u = Math.abs(q[0] - 0.05 * t), v = Math.abs(q[2]); return Math.max(v - d, (u + (v - 0.0035) * 1.15 - w) / 1.52, u - w, q[1], -q[1] - long) - 0.0012; };
  cross.b = (() => { const a = at(0, 0), b = at(0, -long); return [0, 1, 2].map((k) => Math.min(a[k], b[k]) - 0.06).concat([0, 1, 2].map((k) => Math.max(a[k], b[k]) + 0.06)); })();
  blade.push([cross, 0]);
  const vol = [-1, 1].map((s) => { const c = at(s * 0.094, 0.006), f = cone(V.mad(c, SWORD.z, -0.018), V.mad(c, SWORD.z, 0.018), 0.001, 0.001); return [c, s, f]; });
  const drum = (c) => { const f = (x, y, z) => { const q = M3.apply(M3.transpose(R), V.sub([x, y, z], c)), r = Math.hypot(q[0], q[1]) - 0.0215, d = Math.abs(q[2]) - 0.021; return Math.min(Math.max(r, d), 0) + Math.hypot(Math.max(r, 0), Math.max(d, 0)) - 0.0015; }; f.b = c.map((v) => v - 0.035).concat(c.map((v) => v + 0.035)); return f; };
  const spiral = (c, s) => { const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * 4.1 * Math.PI, r = 0.0185 * (1 - i / 26 * 0.82); p.push([...V.add(c, M3.apply(R, [-s * Math.cos(a) * r, Math.sin(a) * r, 0.0232])), 0.0026 - 0.0008 * i / 26]); } return tube(p); };
  let f = union(0.004, cross, box3(at(0, 0.004), [0.09, 0.0125, 0.016]), ...vol.map(([c]) => drum(c)));
  f = add(f, [[box3(at(0, 0.017), [0.082, 0.004, 0.0185], 0.002), 0.002]]);
  f = carve(f, vol.map(([c, s]) => [spiral(c, s), 0.001]));
  // the grip: four sides, a frame and short bars across every one
  const grip = box3(at(0, 0.0925), [0.0165, 0.0725, 0.0145]), notch = [];
  for (let i = 0; i < 15; i++) { const h = 0.034 + i * 0.0088; notch.push([box3(at(0, h, 0.0155), [0.0095, 0.0022, 0.0035], 0.001), 0.0006], [box3(at(0, h, -0.0155), [0.0095, 0.0022, 0.0035], 0.001), 0.0006], [box3(at(0.0175, h, 0), [0.0035, 0.0022, 0.0085], 0.001), 0.0006], [box3(at(-0.0175, h, 0), [0.0035, 0.0022, 0.0085], 0.001), 0.0006]); }
  f = add(f, [[carve(grip, notch), 0.002], [cone(at(0, 0.164), at(0, 0.1725), 0.0265, 0.0195), 0.003], [cone(at(0, 0.172), at(0, 0.196), 0.0185, 0.0165), 0.007], [cone(at(0, 0.2), at(0, 0.21), 0.008, 0.007), 0.004]]);
  // the lion: a round brow, a broad nose, cheeks and a mane in tufts
  const m = (u, h, w, r, k = 0.004) => [ellipsoid(at(u, h, 0.0125 + w), r, R), k];
  const mane = [...Array(11)].map((_, i) => { const a = (-0.35 + i / 10 * 1.7) * Math.PI, c = Math.cos(a), q = Math.sin(a); return [cone(at(c * 0.017, -0.034 + q * 0.019, 0.016), at(c * 0.027, -0.034 + q * 0.029, 0.013), 0.0058, 0.0036), 0.002]; });
  const eyes = [1, -1].map((s) => [ellipsoid(at(0.0072 * s, -0.0295, 0.0285), [0.0042, 0.003, 0.004], R), 0.002]);
  let lion = add(ellipsoid(at(0, -0.034, 0.0125), [0.0185, 0.022, 0.014], R), [m(0.0075, -0.024, 0.012, [0.0065, 0.004, 0.005]), m(-0.0075, -0.024, 0.012, [0.0065, 0.004, 0.005]), m(0, -0.034, 0.0135, [0.0048, 0.011, 0.0058]), m(0.0062, -0.0435, 0.012, [0.0068, 0.0055, 0.0058]), m(-0.0062, -0.0435, 0.012, [0.0068, 0.0055, 0.0058]), m(0, -0.054, 0.008, [0.0085, 0.007, 0.0065]), ...mane]);
  lion = carve(lion, [...eyes, [ellipsoid(at(0, -0.0492, 0.0265), [0.0085, 0.0016, 0.006], R), 0.0016]]);
  return add(f, [[lion, 0.003]]);
}

/** The right hand round the grip, the forefinger under the pommel. */
const handR = () => hold({ wrist: V.lerp(J.wrR, SWORD.hand, 0.1), at: SWORD.at(0, 0.055), dir: SWORD.y, r: 0.0195, side: -1, back: V.add(V.mul(SWORD.z, -1), V.mul(SWORD.x, -0.45)), s: 0.94, fan: [0.004, 0.0, -0.002, -0.003], thumb: [[30, 0.022, 0.006], [62, 0.036, 0.004], [92, 0.034, 0.006], [112, 0.018, 0.013]] });
/** The left hand closed on the bunch of cloth. */
const handL = () => hold({ wrist: J.wrL, at: FIST, dir: [-0.12, 0.9, -0.25], r: [0.021, 0.022, 0.02, 0.017], side: 1, back: [0.35, 0.05, 1], s: 0.98, thumb: null });

/** The face, by the photograph: broad and full, a high smooth forehead, wide-set blank eyes under heavy lids, a long soft nose, a small mouth. */
function headLocal() {
  return add(visage({
    width: 0.985, jaw: 1.02, taper: 1.17, cheek: 0.0056, bone: 0.0006, chin: 0.004, under: 0.004, high: { brow: 0.027, eye: 0.0045, nose: -0.0425, mouth: -0.0625, chin: -0.119, crown: 0.119 },
    eye: { gap: 0.0342, w: 0.016, open: 0.0136, tilt: 0.0004, lid: 0.0034, fold: 0.0026 }, brow: { edge: 0.9, arch: 0.007, deep: 0.0112, out: 0.0012 },
    nose: { root: 0.0118, tip: 0.0258, bridge: 0.0068, ball: 0.0092, wings: 0.0152 }, mouth: { w: 0.0205, upper: 0.0072, lower: 0.0102, full: 0.0056, bow: 0.001, part: 0.0009 } }),
    [[ear(1, [0.0765, -0.01, 0.005], 0.98), 0.004], [ear(-1, [0.0775, -0.011, 0.007], 0.98), 0.004], [ellipsoid([0, 0.029, -0.025], [0.083, 0.096, 0.109]), 0.01]]);
}
/** Her hair, in the frame of the head: combed up to a knot of loops with a plait round its foot, and rolled up at the sides over the ears. */
function hair() {
  const P = (x, y, z) => headPx(x, y, z), c = [0, 0.031, -0.024], r = [0.088, 0.101, 0.114], cap = ellipsoid(c, r);
  const K = [0.008, 0.118, -0.036], full = union(0.028, cap, cone(V.add(K, [0, 0.004, 0]), V.add(K, [0, -0.05, 0.004]), 0.036, 0.07));      // the knot stands on a cone of combed hair
  // the cap ends along the hairline: an oval round the face, and behind the ears
  const edge = (x, y, z) => { const q = ((Math.abs(x / 0.0735) ** 2.6 + Math.abs((y + 0.004) / (y > -0.004 ? 0.079 : 0.099)) ** 2.6) ** (1 / 2.6) - 1) * 0.07, back = 0.012 - z, low = y + 0.075; return Math.max(full(x, y, z), -Math.max(q, back), -low); };
  edge.b = full.b;
  const crown = combed(edge, { pole: K, up: [0, 1, -0.05], n: 32, deep: 0.003, seed: 25 });
  const out = (p) => V.norm([p[0] / 0.09 ** 2, (p[1] - 0.02) / 0.12 ** 2, (p[2] + 0.02) / 0.12 ** 2]), px = (list, w) => list.map(([x, y, z, k = 1]) => [...P(x, y, z), w * k]);
  const parts = [], lay = (list, w, o) => parts.push([waveLock(px(list, w), out, o), 0.0022]);
  // over the forehead the hair rises from the hairline in a soft roll of waves and runs back to the foot of the knot
  const on = (az, el, l) => { const a = az * Math.PI / 180, e = el * Math.PI / 180, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], t = castRay(full, V.mad(c, d, 0.3), V.mul(d, -1), 0.3); return V.mad(c, d, 0.3 - t + l); };
  for (let i = -8; i <= 8; i++) {
    const a = i * 7.6 + 1.3 * Math.sin(i * 2.3), e = 24 - 0.105 * i * i + 1.1 * Math.sin(i * 3.7), w = 0.0086 * (1 + 0.16 * Math.sin(i * 4.1)), sw = Math.tanh(i / 2);
    parts.push([waveLock([[...on(a - 1.2 * sw, e - 1.5, -0.0085), w * 0.3], [...on(a, e + 4, -0.0062), w * 0.85], [...on(a + 1.5 * sw, e + 11, -0.0036), w * 1.1], [...on(a + 2.2 * sw, e + 20, -0.002), w * 1.05], [...on(a * 0.94 + sw, e + 31, -0.0018), w * 0.9], [...on(a * 0.78, e + 44, -0.003), w * 0.7]], out, { strands: 2, wind: 0.3, wave: 0.2, waves: 1.4, phase: i * 1.7 }), 0.003]);
  }
  // her right side: strands from the temple that swell out, turn down and run back over the ear
  parts.push([ellipsoid([-0.082, 0.034, -0.014], [0.028, 0.052, 0.046]), 0.01], [ellipsoid([-0.072, 0.046, 0.016], [0.012, 0.032, 0.03]), 0.008], [ellipsoid([-0.071, -0.036, -0.045], [0.021, 0.036, 0.03]), 0.01]);
  lay([[394, 93, 0.05, 0.36], [380, 97, 0.026], [368, 105, 0.004, 1.15], [360, 119, -0.012, 1.2], [359, 135, -0.018, 1.2], [364, 149, -0.02, 1], [373, 158, -0.018, 0.7]], 0.0125, { strands: 3, wind: 0.8, wave: 0.3, waves: 1.6 });
  lay([[388, 101, 0.052, 0.36], [377, 106, 0.034], [367, 116, 0.016, 1.15], [363, 130, 0.006, 1.2], [366, 143, 0.002, 1.05], [376, 149, 0.004, 0.7]], 0.0115, { strands: 3, wind: 0.9, wave: 0.32, waves: 1.5, phase: 1 });
  lay([[385, 111, 0.052, 0.36], [377, 116, 0.038], [370, 125, 0.026, 1.1], [369, 136, 0.018, 1.1], [376, 144, 0.014, 0.8], [383, 143, 0.016, 0.5]], 0.0105, { strands: 3, wind: 0.8, wave: 0.3, waves: 1.3, phase: 2 });
  lay([[384, 121, 0.05, 0.36], [378, 126, 0.042], [375, 133, 0.034, 1], [379, 139, 0.028, 0.8], [385, 138, 0.028, 0.5]], 0.0085, { strands: 2, wind: 0.5, phase: 0.5 });
  lay([[361, 146, -0.03, 0.7], [363, 158, -0.032, 1.1], [370, 169, -0.036, 1.1], [379, 178, -0.042, 0.9], [388, 184, -0.05, 0.6]], 0.0135, { strands: 3, wind: 0.6, phase: 1.4 });
  lay([[366, 152, -0.014, 0.7], [370, 162, -0.02, 1], [377, 171, -0.028, 1], [386, 178, -0.038, 0.7]], 0.0105, { strands: 2, wind: 0.6, phase: 0.2 });
  // her left side, seen from the front of the roll
  parts.push([ellipsoid([0.08, 0.034, -0.016], [0.026, 0.05, 0.046]), 0.01], [ellipsoid([0.071, 0.046, 0.016], [0.012, 0.032, 0.03]), 0.008], [ellipsoid([0.07, -0.03, -0.045], [0.02, 0.034, 0.03]), 0.01]);
  lay([[453, 92, 0.05, 0.36], [462, 96, 0.03], [471, 105, 0.01, 1.05], [478, 116, -0.008, 1.15], [482, 130, -0.018, 1.1], [478, 143, -0.022, 1], [470, 151, -0.02, 0.7]], 0.012, { strands: 3, wind: 0.8, wave: 0.3, waves: 1.6, phase: 0.8 });
  lay([[459, 102, 0.052, 0.36], [467, 109, 0.034], [474, 121, 0.014, 1.1], [476, 134, 0.004, 1.1], [470, 144, 0.004, 0.8], [463, 146, 0.01, 0.5]], 0.011, { strands: 3, wind: 0.9, wave: 0.32, waves: 1.4, phase: 1.7 });
  lay([[462, 114, 0.05, 0.36], [469, 122, 0.034, 1], [470, 132, 0.024, 1], [464, 139, 0.022, 0.6]], 0.0095, { strands: 2, wind: 0.5, phase: 0.4 });
  lay([[481, 140, -0.026, 0.7], [479, 152, -0.03, 1.1], [472, 162, -0.034, 1.1], [464, 170, -0.04, 0.8]], 0.013, { strands: 3, wind: 0.6, phase: 2.2 });
  // under both rolls the hair of the temple runs back over the top of the ear
  for (const s of [1, -1]) for (const [y, w, f] of [[0.05, 0.0105, 0.3], [0.031, 0.0105, 1.6], [0.013, 0.009, 2.5]]) parts.push([waveLock([[0.0685, y + 0.004, 0.047, w * 0.35], [0.079, y, 0.028, w], [0.087, y - 0.01, 0.004, w * 1.1], [0.087, y - 0.022, -0.022, w]].map(([a, b, d, q]) => [a * s, b, d, q]), out, { strands: 3, wind: 0.6, wave: 0.3, waves: 1.2, phase: f }), 0.003]);
  // the back of both rolls goes over into the combed hair
  for (const s of [1, -1]) for (const [y, w, f] of [[0.062, 0.013, 0], [0.036, 0.0145, 1.3], [0.008, 0.0145, 2.1], [-0.022, 0.013, 0.6]]) parts.push([waveLock([[0.098 * s, y, -0.02, w * 0.9], [0.103 * s, y + 0.006, -0.045, w], [0.086 * s, y + 0.02, -0.08, w * 0.95], [0.054 * s, y * 0.8 + 0.058, -0.11, w * 0.75], [0.03 * s, y * 0.4 + 0.094, -0.09, w * 0.5]].map(([a, b, d, q]) => { const p = [a, b, d], g = cap(...p), o = out(p); return [...(g < -0.002 ? V.mad(p, o, -g + 0.002) : p), q]; }), out, { strands: 3, wind: 0.5, phase: f }), 0.003]);
  // the plait round the foot of the knot
  const ring = [];
  for (let i = 0; i <= 12; i++) { const a = (-170 + i * 340 / 12) * Math.PI / 180; ring.push([K[0] + Math.sin(a) * 0.053, K[1] - 0.012 - 0.008 * Math.cos(a) * Math.cos(a), K[2] + Math.cos(a) * 0.05, 0.0098]); }
  parts.push([plait(ring, (p) => [p[0] - K[0], 0.02, p[2] - K[2]], { turns: 9, steps: 6 }), 0.002]);
  // the knot: a dome of broad loops in three tiers, each lying on the one below, with a few small snails between
  const D = V.add(K, [0, 0.01, 0]), dome = [0.053, 0.045, 0.05];
  parts.push([ellipsoid(D, dome), 0.006]);
  for (const [n, el, R, L, off] of [[8, -16, 0.021, 1.75, 0.42], [7, 16, 0.0195, 1.7, 0.0], [4, 50, 0.018, 1.5, 0.2]]) for (let i = 0; i < n; i++) {
    const a = (i + off + 0.12 * Math.sin(i * 2.7 + el)) / n * 2 * Math.PI, at = (d) => { const e = (el + 4 * Math.sin(i * 1.9 + el) + d) * Math.PI / 180; return V.add(D, [Math.sin(a) * Math.cos(e) * dome[0], Math.sin(e) * dome[1], Math.cos(a) * Math.cos(e) * dome[2]]); };
    const foot = at(0), up = V.sub(at(42), foot), o = V.norm(V.sub(at(16), D));
    parts.push([loop(V.mad(foot, o, 0.001), V.add(up, V.mul([Math.cos(a), 0, -Math.sin(a)], 0.012 * Math.sin(i * 4.3 + el))), o, R * (1 + 0.14 * Math.sin(i * 3.1 + el)), { long: L, thick: 0.33, fill: 0.52 }), 0.0025]);
  }
  for (const [az, el, R, t] of [[-38, 22, 0.011, 160], [58, 30, 0.0105, 250], [150, 24, 0.011, 90], [-125, 28, 0.011, 200], [100, 78, 0.013, 30]]) { const e = el * Math.PI / 180, a = az * Math.PI / 180, o = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; parts.push([snail(V.add(D, [o[0] * dome[0] * 1.06, o[1] * dome[1] * 1.06, o[2] * dome[2] * 1.06]), o, R, { turns: 1.3, thick: 0.34, at: t }), 0.0014]); }
  return add(crown, parts);
}

export const headPx = (x, y, z) => { const { o, d } = MUSEUM.ray(x, y), Q = (v) => V.mul(M3.apply(M3.transpose(HEAD_R), v), 1 / HEAD_S), a = Q(V.sub(o, J.head)), b = Q(d), t = (z - a[2]) / b[2]; return V.mad(a, b, t); };       // a pixel of the museum photograph in the frame of the head, at depth z
const headOn = () => move(scale(add(headLocal(), [[hair(), 0.004]]), HEAD_S), HEAD_R, J.head);

/** The two tresses that fall from the nape over the shoulders. */
function tresses(body) {
  const lie = (x, y, up) => MUSEUM.onto(body, x, y, up) || MUSEUM.onto(body, x, y, up + 0.012) || MUSEUM.atZ(x, y, 0.02), w = (x, y, z) => V.add(J.head, M3.apply(HEAD_R, V.mul(headPx(x, y, z), HEAD_S)));
  const out = (p) => V.norm([p[0] - 0.05, 0.05, p[2] - 0.02]);
  // the left one starts behind the ear (z 0.06), falls free beside the neck and comes forward onto the shoulder, whose outline in the photograph lies at z 0.1
  const at = (x, y, z) => MUSEUM.atZ(x, y, z), L = [[...w(451, 172, -0.034), 0.012], [...at(459, 181, 0.046), 0.0175], [...at(467, 191, 0.036), 0.0195], [...at(469, 202, 0.04), 0.0175], [...at(469, 213, 0.052), 0.017], [...at(473, 224, 0.066), 0.0165], [...at(481, 235, 0.084), 0.0135], [...lie(489, 245, 0.004), 0.011], [...lie(496, 257, 0.002), 0.005]];
  const R = [[...w(385, 194, -0.055), 0.014], [...w(379, 208, -0.06), 0.0165], [...w(379, 221, -0.066), 0.0165], [...w(371, 235, -0.072), 0.0155], [...w(359, 249, -0.082), 0.0135], [...w(349, 262, -0.095), 0.008]];
  return union(0.004, waveLock(L, out, { strands: 3, wind: 1.5, wave: 0.2, waves: 2.2, steps: 10 }), waveLock(R, out, { strands: 3, wind: 0.9, wave: 0.25, waves: 1.6, phase: 1, steps: 10 }));
}

function ground() { return slab({ half: [0.208, 0.207], cut: 0, h: EDGE, seed: 25, name: ['\u0130VST\u0130T\u0130A', -0.136, 0.118, 0.0165, 0.2075, 0.026, 0.0024] }); }

export function build(params = {}) {
  const want = (name) => !params.parts || params.parts.includes(name), parts = [], body = nude();
  if (want('ground')) parts.push([ground(), 0.004]);
  if (want('nude')) parts.push([body, 0.004]);
  if (params.parts && want('hull')) parts.push([hull(), 0.004]);
  if (want('main')) parts.push([mainSheet(body).field, 0.003], [slope(body).field, 0.004]);
  if (want('sleeve')) parts.push([sleeve(body).field, 0.003]);
  if (want('sleeve')) parts.push([turned(body).field, 0.004], [heap().field, 0.004]);
  if (want('sleeve')) parts.push([cuff().field, 0.003]);
  if (want('hands')) parts.push([handL().field, 0.006], [handR().field, 0.006]);
  if (want('sword')) parts.push([sword(), 0.002]);
  if (want('head')) parts.push([headOn(), 0.013], [tresses(body), 0.004]);
  const [first, ...rest] = parts;
  return add(first[0], rest);
}

export const VIEWS = {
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
