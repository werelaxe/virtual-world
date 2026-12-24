/** ЛС-33, Camilla (Summer Garden, CAMILLA on the socle): a mantle under one bare breast, waved hair up under a ribbon into a fan. Photographs of the museum. */
import { bareLens, hair, headClay, neckOn, neckStrokes, person, seatFrom, shape } from '../lib/head/index.js';
import { backCloth, M3, V, add, band, breast, ellipsoid, intersect, lace, limb, nipple, offset, sideCut, silhouette, socleMesh, torso, union, worked } from '../lib/bust.js';
import { mantle, wrap } from '../lib/mantle.js';
import { photo } from '../lib/photo.js';
import { SPECS } from '../../../src/cities/spb/landmarks/summer-garden/specs.js';
import { smoothstep } from '../../horse-tamers/lib/sdf.js';
import { tress } from '../lib/hair.js';

export const PERSON = {
  before: (M) => shape(M, { nose: 0.84, jaw: 0.95, neck: 0.88, brow: 2, lips: 1.6 }),
  photos: [{
    file: 'ls33-kamilla/mainfoto_04.jpg', zoom: [300, 30, 3], box: [20, 40, 860, 1320], sigma: 2,
    pose: { yaw: 48, pitch: -5, roll: 1, s: 3.3, x: 400, y: 735, dist: 3200 },
    marks: {
      'e1.0': [265, 739], 'e1.8': [352, 737], 'n5.0': [129, 864, 3], 'n6.0': [145, 888], k2: [233, 870], k3: [220, 894], 'm1.5': [265, 961], 'm1.0': [178, 962, 3], 'm3.0': [164, 921, 4], 'm3.10': [180, 1000, 4], 'm5.0': [165, 902, 4],
      'c4.0': [262, 1300, 14], 'g6.10': [196, 1040, 6], '@75,28,-5': [630, 669, 4], '@73,-33,1': [606, 876, 4],
    },
    lines: {
      'e1.1-7': [[265, 739], [275, 717], [290, 706], [303, 706], [320, 715], [336, 727], [352, 737]], 'e1.9-15': [[352, 737], [335, 748], [315, 757], [295, 757], [278, 751], [265, 739]],
      'e4.3-5': [[275, 700], [298, 692], [322, 701]], 'e1.3-5~': [[106, 722], [122, 723], [140, 731], [151, 741]], 'e5.2-7': [[214, 700], [226, 680], [250, 666], [285, 661], [325, 669], [360, 688], [390, 712]],
      'n1-4.0': [[158, 700], [152, 760], [142, 800], [133, 832], [127, 852]], 'm1.1-4': [[178, 962], [190, 961], [207, 958], [235, 958], [256, 960], [265, 963]], 'm3.1-4': [[170, 921], [200, 926], [233, 939], [264, 960]], 'm3.6-9': [[180, 1000], [215, 1001], [243, 993], [264, 966]],
    },
    outline: { jaw: [[[122, 800], [118, 850], [120, 900], [131, 950], [146, 1000], [163, 1045], [173, 1072], [188, 1087], [218, 1106]]], head: [[[96, 580], [93, 640], [94, 690], [99, 715], [112, 745], [124, 782]]], neck: [[[612, 900], [622, 1000], [638, 1130]], [[218, 1130], [214, 1190], [216, 1250]]] },
  }, {
    file: 'ls33-kamilla/foto_1_03.jpg', zoom: [120, 20, 6], box: [80, 40, 920, 1240], sigma: 4, pose: { yaw: 74, pitch: -10, roll: 4, s: 2.75, x: 420, y: 640, dist: 3000 },
    marks: { 'n5.0': [139, 742], 'n6.0': [154, 768], k2: [217, 768], 'e1.0': [243, 652], 'e1.8': [312, 638], 'm1.5': [243, 832], 'm1.0': [203, 829], 'g6.10': [199, 902], '@75,28,-5': [562, 552, 6], '@73,-33,1': [553, 746, 6] },
    outline: { head: [[[214, 460], [196, 530], [186, 590]]], jaw: [[[176, 670], [160, 705], [140, 738]], [[205, 925], [240, 955], [300, 985], [370, 995]]] },
  }],
  push: { 'm1.5': [-4, null, -7.5], 'm3.5': [-4, null, -7.5], 'm5.5': [-3, null, -6], 'n5.1': [-1, null, null], 'n5.2': [-1.6, null, null], 'n4.1': [-0.8, null, null], 'n4.2': [-1.2, null, null], w1: [-2, null, null], w2: [-2, null, null], k2: [-2.4, null, null], k3: [-2.4, null, null] },
  side: 0.05, part: 1.5, eye: { up: 2.8, low: 0.7, fold: 1.2 },
  strokes: [
    { on: [[232, 688], [255, 672], [290, 664], [330, 672], [366, 694]], h: 1.2, w: 4.5, both: true, fold: 'eye' }, { on: [[222, 680], [250, 658], [290, 648], [335, 656], [376, 684]], h: -0.3, w: 4, both: true, fold: 'eye' }, { on: [[205, 660], [240, 634], [290, 624], [345, 636]], h: 1.2, w: 7, both: true, fold: 'eye' },
    { on: [[262, 762], [285, 775], [318, 776]], h: -0.8, w: 3, both: true, fold: 'eye' },
    // the upper lip a full cushion, the lower one shorter, the hollow under it, dimples at the corners
    { on: [[166, 938], [190, 940], [222, 946], [250, 954]], h: 1.6, w: 4, ends: [0, 0.35], both: true, fold: 'm' }, { on: [[172, 982], [205, 982], [240, 974]], h: 1.3, w: 3.4, ends: [0, 0.35], both: true, fold: 'm' },
    { on: [[271, 966]], h: -1.5, w: 4, both: true, fold: 'm' }, { on: [[185, 1010], [212, 1014], [240, 1004]], h: -2, w: 4, both: true, fold: 'm' }, { on: [[196, 1055]], h: 2, w: 10, both: true, fold: 'm' },
    ...neckStrokes({ k: 0.4, r: 0.4, apple: 0, pit: 0.7, clav: 0.7 }),
    { head: [[-44, -128, 22], [-20, -141, 42], [0, -144, 46], [20, -141, 42], [44, -128, 22]], h: -0.8, w: 2.4, ends: [0.3, 0.3] },
  ],
  ear: { flare: 14, roll: 6, lobe: 0.9 },
  drill: [{ head: 'nostril' }],
  hair(o) {
    const { mirrored, mass, lay, lock, from, tuft, hash, aim, lineOf, drawn } = hair, J = (i, k, a) => (hash(i, k, 33) - 0.5) * a;
    // waved hair drawn back from an arched line, over the temple down to the ear, and up under a double ribbon; its top stands up behind the ribbon like a fan
    const line = lineOf(o, [[118, 528], [150, 506], [205, 508], [260, 504], [330, 500], [385, 517], [430, 545], [472, 578], [512, 628], [545, 655], [592, 668]], { rest: [[92, 6], [98, -12], [108, -36], [120, -48], [140, -54], [180, -56]] });
    const ribbon = mirrored([[0, 57], [45, 54], [90, 50], [135, 55], [180, 61]]), reach = mirrored([[0, 118], [45, 117], [90, 113], [135, 101], [180, 93]]), base = o.G;
    const G = mass(o.skin, base, line, (az, el, over) => { const t = smoothstep(0, 1, over / Math.max(8, ribbon(az) - line(az))), puff = 6 + 7 * Math.min(1, Math.abs(az) / 110); return Math.max(3, puff + (reach(az) - base.rad(az, ribbon(az)) * 1000 - puff) * t); }, 7, 1.6); o.G = G;
    // the waves: from the hair line back and up to the ribbon, all bending together, no two of a width
    const go = from(G, [180, 36]), waves = [];
    for (let i = 0; i < 31; i++) for (const r of [0, 1]) {
      const b = (i + 0.5 * r + J(i, 20 + r, 0.5)) / 31 * 360 - 180; let d1 = 0, d0 = 0; for (let d = 10; d < 165; d++) { const [az, el] = go(b, d); if (!d0 && el < ribbon(az) - 2) d0 = d; if (el > line(az) + 1) d1 = d; } if (!d0 || d1 - d0 < 12) continue;
      const n = Math.max(5, Math.round((d1 - d0) / 7)), ph = 1.6 * Math.sin(b / 37) + J(i, 30, 0.9), k = [], W = 6.4 * (1 + J(i, 31 + r, 0.9)); for (let j = 0; j <= n; j++) { const t = j / n, d = d1 - (d1 - d0) * t, a = b + (6 + J(i, 32, 4)) * Math.sin(6.2832 * d / 54 + ph) * smoothstep(0, 0.25, t) / Math.max(0.6, Math.sin(d / 57.3)), [az, el] = go(a, d); k.push([az, el, (r ? 1.4 : 3) * smoothstep(0, 0.18, t) + 0.4, W * (0.45 + 0.55 * smoothstep(0, 0.25, t)) * Math.max(0.6, Math.min(1, Math.sin(d / 57.3) * 1.15))]); }
      waves.push(lock(G, k, { round: 0.5, strands: 3, deep: 1.1, twist: 0.4, lean: J(i, 34, 0.8), seed: i + 40 * r }));
    }
    // the great waves over the temple and the ear as the photograph shows them, from the tip on the forehead back and up to the ribbon
    const seen = drawn(G, aim(o, 0, { line, G }), [
      { on: [[150, 512], [140, 480], [165, 440], [200, 395]], w: 5 }, { on: [[205, 510], [196, 470], [215, 420], [250, 375]], w: 6 }, { on: [[262, 506], [240, 470], [252, 420], [300, 365]], w: 6 }, { on: [[325, 502], [300, 470], [315, 420], [360, 365]], w: 6 },
      { on: [[380, 516], [432, 502], [462, 462], [452, 412], [430, 365]], w: 8, lift: 6 }, { on: [[375, 492], [410, 478], [428, 440], [405, 395], [385, 362]], w: 6, lift: 5 }, { on: [[455, 560], [505, 545], [535, 498], [520, 435], [480, 375]], w: 7, lift: 5 },
      { on: [[480, 585], [560, 560], [612, 520], [625, 465], [595, 420], [560, 385]], w: 8, lift: 6 }, { on: [[505, 618], [590, 595], [650, 555], [665, 500], [640, 440], [605, 405]], w: 8, lift: 6 }, { on: [[530, 645], [615, 625], [685, 590], [708, 530], [690, 475], [655, 430]], w: 8, lift: 6 },
      { on: [[575, 655], [650, 650], [722, 620], [745, 560], [730, 500]], w: 8, lift: 6 }, { on: [[668, 668], [715, 660], [758, 610], [766, 550]], w: 8, lift: 5, both: false }, { on: [[690, 715], [735, 700], [765, 650]], w: 7, lift: 4, both: false },
    ], { seed: 3 });
    lay(o.skin, [...waves.filter((w) => { const g = G.at(w.pts[Math.floor(w.pts.length / 3)].slice(0, 3).map((v) => v / 1000)); return !seen.near(g[0], g[1]); }), ...seen]);
    // the fan: a drum that swells over the ribbon and closes on top, cut into waved strands
    const fan = tuft({ c: [0, 0, -4], rx: 80, rz: 56, rows: [[100, 0], [101, 0.6], [104, 0.8], [118, 0.82], [134, 0.92], [150, 1, 1], [164, 0.94, 2], [177, 0.74, 5, -1], [186, 0.46, 9, -2], [190, 0.2, 11, -3], [190, 0, 12, -3]] }), strands = [];
    for (let i = 0; i < 34; i++) for (const r of [0, 1]) { const a = (i + 0.5 * r + J(i, 60 + r, 0.5)) / 34 * 360, ph = 1.2 * Math.sin(a / 40) + J(i, 62, 1), w = (r ? 3.6 : 6.6) * (1 + J(i, 63 + r, 0.7)), k = []; for (let j = 0; j <= 9; j++) { const t = 0.2 + 0.72 * j / 9; k.push(fan.on(a + (8 + J(i, 65, 6)) * Math.sin(6.5 * t + ph), t, (r ? 0.5 : 5) * Math.min(1, 2.5 * (1 - j / 9) + 0.3), w * (j > 7 ? 0.7 : 1))); } strands.push(hair.at(k, { round: 0.5, strands: 3, deep: 1.9, twist: 0.45, lean: J(i, 66, 1.4), seed: i + 60 * r })); }
    lay(fan, strands);
    // the knot behind it, wound across
    const bun = tuft({ c: [6, 90, -78], rx: 40, rz: 38, R: M3.rotZ(90), rows: [[-42, 0], [-39, 0.42], [-26, 0.82], [0, 1], [26, 0.82], [39, 0.42], [42, 0]] }), coils = []; for (let i = 0; i < 13; i++) { const k = [], w = 9 * (1 + J(i, 70, 0.7)); for (let j = 0; j <= 9; j++) { const t = 0.05 + 0.9 * j / 9; k.push(bun.on(i / 13 * 360 + 60 * t + 10 * Math.sin(5 * t + i), t, 3 * Math.min(1, 6 * t, 6 * (1 - t)), w * (0.5 + 0.5 * Math.sin(Math.PI * t)))); } coils.push(hair.at(k, { strands: 3, deep: 1.5, lean: J(i, 71, 1.2), seed: i + 200 })); } lay(bun, coils);
    // two ribbons stand upright round the foot of the fan, higher in front than behind; their ends hang behind the left ear
    const ring = (h) => { const p = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.2832 - 3.1416, c = 0.0592 * Math.cos(a) - 0.002; p.push([(0.073 + 0.0006 * Math.sin(5 * a)) * Math.sin(a), 0.1165 + 0.2 * c + h, c, 0.0074 + 0.0006 * Math.sin(3 * a + 40 * h)]); } return p; }, up = (v) => [v[0] / 0.0715, 0, (v[2] + 0.002) / 0.0575], S = { flat: 0.42, strands: 1, deep: 0.0004, wave: 0, twist: 0, steps: 128 };
    return [[fan, 0.0016], [bun, 0.003], [tress(ring(-0.0066), up, S), 0.0008], [tress(ring(0.0072), up, S), 0.0008]];
  },
};

const CAM = photo({ eye: [0.001, 0.546, 2.885], yaw: 0.09, pitch: 5.57, roll: 0.16, focal: 3291.8, size: [889, 1200] });
export const PHOTOS = [{ file: PERSON.photos[0].file, cam: CAM, crop: [110, 25, 800, 1190] }];
export const SOCLE = () => socleMesh(SPECS[37].socle);
const OUTLINE = [[395, 330], [392, 372], [372, 392], [340, 410], [310, 440], [270, 452], [236, 466], [212, 485], [196, 540], [180, 596], [150, 650], [142, 690], [146, 725], [141, 748], [160, 788], [215, 822], [280, 848], [340, 878], [385, 902], [430, 908], [545, 906], [580, 895], [620, 865], [680, 832], [712, 806], [756, 780], [762, 756], [772, 700], [765, 660], [748, 620], [730, 570], [722, 530], [700, 498], [660, 470], [610, 444], [585, 432], [570, 400], [568, 330]];

export function build({ parts = null } = {}) {
  const on = (n) => !parts || parts.includes(n), o = person(PERSON, { level: 4 }), pit = [0.014, 0.372, 0.012], seat = seatFrom(CAM, bareLens(o.cams[0], PERSON.photos[0].zoom), { z: -0.02 }), s = seat.k * 1000;
  const T = torso({ pit, s, wide: 0.178, male: 0, neck: 0.045 }), look = (yaw, pitch) => M3.mul(M3.rotY(yaw), M3.rotX(-pitch)), L = breast([0.102, 0.25, 0.04], look(14, -6), 0.058 * s), Q = breast([-0.09, 0.254, 0.04], look(-14, -6), 0.055 * s);
  let body = add(T.field, [[L.field, 0.05], [Q.field, 0.05]]); body = add(body, nipple(body, L.tip, L.out, 1.1));
  const inner = silhouette(CAM, OUTLINE.map(([x, y]) => (y < 470 ? [x + (x < 470 ? -26 : 26), y - 18] : [x, y])), [0, 0.2, 0]), cut = (f, d, k) => intersect(intersect(f, offset(inner, -d), k), sideCut([[0.08, -0.01], [0.12, 0.05], [0.16, 0.14], [0.18, 0.25], [0.17, 0.36], [0.16, 0.5], [0.16, 1], [-0.25, 1], [-0.2, 0.5], [-0.15, 0.38], [-0.13, 0.25], [-0.115, 0.1], [-0.08, -0.01]], d), k), flesh = cut(body, 0.008, 0.03);
  const heap = cut(union(0.05, offset(body, 0.004), ellipsoid([0.0, 0.12, 0.01], [0.24, 0.12, 0.1]), limb([[-0.2, 0.28, -0.025, 0.07], [-0.2, 0.2, -0.02, 0.078], [-0.17, 0.1, -0.01, 0.075], [-0.09, 0.03, 0, 0.07]]), limb([[0.205, 0.28, -0.025, 0.07], [0.205, 0.2, -0.02, 0.078], [0.175, 0.1, -0.01, 0.075], [0.09, 0.03, 0, 0.07]])), 0.008, 0.045);
  const base = wrap(heap, { axis: [[0, 0.42, -0.02], [0, 0.25, -0.02], [0, -0.02, 0]], reach: 0.45, cell: 0.007, soft: 3 });
  const cloth = mantle(base, {
    photo: CAM, step: 0.003, half: 0.0045, belly: 0.2, close: 0.004, spread: 0.05, against: flesh, clear: 0.002, sleek: 12,
    top: [...[[258, 514], [305, 525], [333, 557], [369, 590], [407, 633], [438, 675], [473, 702], [517, 718], [561, 725], [600, 715], [633, 693], [665, 662], [686, 633], [702, 600], [713, 567], [712, 538]], { t: 88, y: 0.375 }, { t: 125, y: 0.385 }, { t: 160, y: 0.39 }, { t: 200, y: 0.39 }, { t: 235, y: 0.385 }, { t: 268, y: 0.37 }],
    bottom: [{ t: 0, y: 0 }, { t: 90, y: 0 }, { t: 180, y: 0 }, { t: 270, y: 0 }], hem: { top: { r: 0.0028, turn: 70 } },
    lines: [
      // the broad roll under the hem, the great swinging fold, the one below it, the two that come up from the left foot
      { lap: [[315, 560], [357, 612], [398, 660], [448, 707], [494, 733], [548, 748], [607, 743], [657, 718], [707, 680], [742, 633]], h: [0.005, 0.016, 0.026, 0.028, 0.026, 0.016], ends: 0.02 },
      { lap: [[183, 675], [219, 718], [258, 753], [298, 767], [348, 775], [407, 793], [473, 806], [540, 800], [607, 778], [673, 742], [723, 702], [757, 652]], h: [0.014, 0.028, 0.03, 0.032, 0.032, 0.028, 0.018], ends: 0.01 },
      { lap: [[357, 868], [407, 872], [473, 865], [540, 846], [607, 817], [673, 777], [732, 747], [767, 705]], h: [0.006, 0.022, 0.028, 0.026, 0.016], ends: 0.02 },
      { lap: [[147, 743], [182, 785], [232, 810], [282, 837], [332, 864], [373, 890], [402, 905]], h: [0.022, 0.028, 0.024, 0.014], ends: 0.012 },
      { lap: [[203, 758], [248, 805], [307, 833], [365, 847], [415, 850]], h: [0.008, 0.02, 0.018, 0.006], ends: 0.03 },
      { lap: [[507, 837], [573, 810], [640, 777], [707, 730], [748, 688]], h: [0.004, 0.016, 0.02, 0.012], ends: 0.02 },
      // the pulls that hang from the shoulder and run into the great fold
      { lap: [[268, 521], [271, 583], [282, 650], [295, 708], [320, 760]], h: [0.012, 0.026, 0.024, 0.01], up: [-1, 0], ends: 0.015 },
      { dart: [[292, 617], [318, 670], [360, 723], [407, 772]], h: 0.017, w: 0.012 }, { ridge: [[308, 600], [345, 667], [393, 727], [440, 768]], h: 0.013, w: 0.013 }, { dart: [[333, 633], [373, 693], [425, 740]], h: 0.012, w: 0.01 },
      { ridge: [[240, 533], [233, 600], [240, 675], [267, 730]], h: 0.014, w: 0.014 }, { lap: [[213, 522], [193, 592], [187, 650], [203, 705]], h: [0.006, 0.018, 0.016, 0.006], up: [-1, 0], ends: 0.02 }, { ridge: [[173, 683], [203, 742], [248, 780]], h: 0.009, w: 0.012 },
      { ridge: [[573, 772], [640, 750], [698, 710], [737, 667]], h: 0.012, w: 0.012 }, { dart: [[507, 767], [590, 763], [673, 720], [723, 675]], h: 0.009, w: 0.008 }, { ridge: [[432, 837], [507, 827], [590, 797]], h: 0.009, w: 0.014 }, { lap: [[728, 567], [742, 617], [737, 663]], h: 0.016, up: [1, 0], ends: 0.02 },
    ],
  });
  // the edge of the shift: a border of lace between the mantle and the skin
  const ground = union(0.004, flesh, offset(heap, -0.008)); let f = add(ground, [[lace(ground, CAM, [[407, 633], [448, 653], [494, 672], [532, 685], [573, 687], [607, 673], [627, 648], [645, 627], [675, 608], [707, 585]], { w: 0.016 }), 0.0008], [cloth.field, 0.002]]);
  // the ribbon: from the hair on both shoulders, tied to a bow on the right one
  const over = add(flesh, [[cloth.field, 0.01]]), at = (x, y, z) => { const r = CAM.ray(x, y), t = (z - r.o[2]) / r.d[2]; return V.mad(r.o, r.d, t); };
  f = intersect(union(0.006, f, backCloth(heap, { z: -0.045, lift: 0.02, top: 0.386, wide: 0.085, amp: 0.011, seed: 3 })), silhouette(CAM, OUTLINE, [0, 0.2, 0], -0.005), 0.005);
  f = add(f, [
    // it comes down from the neck and widens, a broad loop goes round it, a small one stands off towards the arm
    [band(over, [at(380, 407, -0.045), at(352, 424, -0.025), at(328, 446, 0.0), at(308, 464, 0.014), at(296, 480, 0.022)], [0.01, 0.014, 0.018, 0.02, 0.019], { thick: 0.34, folds: 2, deep: 0.0007, free: [0, 1], lift: 0.005 }), 0.002],
    [ellipsoid(at(292, 486, 0.02), [0.022, 0.012, 0.009]), 0.004],
    [band(over, [at(262, 486, 0.022), at(268, 503, 0.032), at(290, 510, 0.037), at(313, 503, 0.036), at(327, 486, 0.028), at(328, 466, 0.014)], [0.011, 0.0135, 0.014, 0.014, 0.0125, 0.01], { thick: 0.36, folds: 1, lift: 0.0085 }), 0.0015],
    [band(over, [at(272, 484, 0.03), at(258, 470, 0.028), at(238, 467, 0.02), at(219, 480, 0.018), at(208, 505, 0.012)], [0.0115, 0.0105, 0.0105, 0.01, 0.006], { thick: 0.42, folds: 1, free: [1, 2, 3], lift: 0.004 }), 0.002],
    [band(over, [at(520, 225, -0.085), at(528, 293, -0.075), at(540, 347, -0.06), at(533, 393, -0.045), at(530, 432, -0.032), at(545, 440, -0.024)], [0.009, 0.011, 0.014, 0.014, 0.013, 0.012], { thick: 0.5, folds: 2, free: [0, 1, 2, 3, 4, 5], twist: 0.6 }), 0.0015],
    [band(over, [at(543, 440, -0.024), at(582, 427, -0.03), at(615, 453, -0.02), at(642, 483, 0.0), at(673, 508, 0.01), at(685, 523, 0.012)], [0.012, 0.015, 0.018, 0.018, 0.016, 0.01], { thick: 0.45, folds: 2, free: [0], lift: 0.005, seed: 3 }), 0.0015],
  ]);
  if (!on('head')) return worked(f);
  const head = headClay(o, { ...seat, neck: neckOn(pit, seat.k) }), a = add(head.field, [[worked(f), 0.004]]); a.head = head; return a;
}
export const CLOSED = true, BOUNDS = [-0.33, -0.01, -0.2, 0.33, 0.78, 0.2], FINE = 0.4;
/** For the packer (bust.mjs --recipe): `floor` half the width of what the bust stands on, shares of the head, regions of the breast. */
export const RECIPE = { title: 'Камилла (ЛС-33), бюст', floor: 0.083, regions: { hair: 5000, fringe: 1900, more: [{ name: 'breast', box: [0.03, 0.18, 0.04, 0.19, 0.33, 0.2], tris: { near: 1000, lite: 420, mid: 110 } }, { name: 'lace', box: [-0.11, 0.18, 0.04, 0.19, 0.3, 0.2], tris: { near: 2200, lite: 800, mid: 160 } }] } };
