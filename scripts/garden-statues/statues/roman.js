/** ЛС-55, «Римлянин» (Summer Garden): a young man with a smooth round face turned to his right, a cap of short curls under a plaited ring, a tunic with a frilled neck and a scalloped collar, a leather sleeve worked in bands on his left arm, a heavy cloak wound across the breast. Photograph of the museum. */
import { bareLens, hair, headClay, neckOn, neckStrokes, person, seatFrom, shape } from '../lib/head/index.js';
import { V, add, backCloth, bowl, carve, crease, ellipsoid, furrow, intersect, limb, offset, planCut, sideCut, silhouette, socleMesh, torso, trim, union, worked } from '../lib/bust.js';
import { relief } from '../lib/relief.js';
import { photo } from '../lib/photo.js';
import { SPECS } from '../../../src/cities/spb/landmarks/summer-garden/specs.js';

export const PERSON = {
  before: (M) => shape(M, { nose: 0.98, jaw: 0.97 }),
  photos: [{
    file: 'ls55-rimlyanin/mainfoto_04.jpg', zoom: [270, 50, 4], box: [100, 20, 1420, 1600], sigma: 2.4, under: 8,
    pose: { yaw: 25, pitch: -2, roll: 1, s: 4.9, x: 760, y: 800, dist: 2900 },
    marks: {
      'e1.0': [692, 806], 'e1.8': [846, 804], 'e1.0~': [517, 796], 'e1.8~': [407, 794], 'n5.0': [562, 1000, 5], 'n6.0': [578, 1040, 5], 'k2': [672, 992], 'k3': [652, 1021],
      'm1.5': [712, 1121], 'm1.5~': [527, 1121, 4], 'm1.0': [603, 1121, 4], 'm3.10': [608, 1181, 5], 'g6.10': [622, 1306, 9], 'g7.10': [668, 1369, 7], 'e5.1': [628, 800, 7], '@73,-33,1': [1078, 1034, 14], '@75,28,-5': [1200, 850, 26],
    },
    lines: {
      'g8.7-9': [[960, 1262], [880, 1322], [790, 1356], [710, 1370]],
      'e1.1-7': [[692, 806], [706, 788], [730, 768], [762, 757], [802, 769], [846, 802]], 'e1.9-15': [[846, 806], [812, 830], [766, 841], [720, 829], [694, 808]],
      'e1.1-7~': [[517, 795], [498, 774], [462, 764], [430, 773], [407, 792]], 'e1.9-15~': [[408, 798], [438, 830], [470, 831], [500, 816], [517, 798]],
      'e4.2-6': [[688, 778], [718, 752], [760, 740], [802, 752], [842, 784]], 'e4.2-6~': [[522, 780], [505, 764], [474, 745], [440, 746], [408, 768]],
      'e5.2-7': [[616, 762], [640, 726], [690, 710], [760, 712], [832, 736], [908, 786]], 'e5.2-7~': [[536, 770], [520, 736], [490, 716], [450, 712], [418, 726]],
      'm1.1-4': [[615, 1119], [645, 1116], [680, 1115], [708, 1120]], 'm3.6-9': [[622, 1181], [656, 1168], [684, 1146], [702, 1126]],
    },
    outline: { jaw: [[[382, 905], [395, 1000], [420, 1080], [450, 1160], [490, 1230], [530, 1285], [600, 1342], [700, 1369], [800, 1352], [900, 1310]]], hair: [[[325, 780], [315, 650], [292, 560], [290, 480], [310, 400], [360, 310], [400, 230], [440, 185], [500, 150], [600, 120], [700, 108]], [[740, 100], [820, 88], [900, 98], [1000, 130], [1090, 190], [1180, 290], [1250, 400], [1280, 500], [1293, 600], [1280, 700], [1245, 800], [1220, 900], [1160, 1000]]] },
  }],
  part: 0.8, lips: { up: 1.3, low: 2.3, back: 1.1, full: 1 },
  strokes: [
    { on: [[636, 722], [684, 694], [756, 692], [838, 712], [924, 760]], h: 1.2, w: 9, ends: [0.15, 0.4], fold: 'brow' }, { on: [[640, 770], [656, 746], [696, 734], [752, 734], [820, 752]], h: -1.2, w: 6.5, ends: [0.2, 0.4], fold: 'pit' }, { on: [[532, 744], [506, 704], [474, 694], [440, 696], [410, 716]], h: 1, w: 8, ends: [0.15, 0.4], fold: 'brow' }, { on: [[520, 758], [492, 736], [454, 732]], h: -1.1, w: 6, ends: [0.2, 0.4], fold: 'pit' },
    { on: [[820, 940], [838, 1040], [820, 1130]], h: 2.2, w: 20, ends: [0, 0], fold: 'cheek' }, { on: [[600, 1255], [660, 1268], [720, 1252]], h: 2.4, w: 13, ends: [0, 0], fold: 'm' }, { on: [[570, 1206], [614, 1212], [664, 1200]], h: -1.2, w: 5, ends: [0.4, 0.4], fold: 'm' }, { on: [[728, 1096], [720, 1122], [726, 1146]], h: -0.4, w: 3.2, ends: [0.3, 0.3], fold: 'm' },
    ...neckStrokes({ k: 0.8, r: 1.1, apple: 0.3 })],
  drill: [{ head: 'nostril' }],
  hair(o) {
    const { aim, curls, curve, drawn, from, hash, lay, lineOf, lock, mass, reach } = hair, J = (i, k, a) => (hash(i, k, 211) - 0.5) * a;
    const line = lineOf(o, [[590, 505], [700, 494], [780, 500], [860, 530], [940, 600], [985, 680], [1030, 745], [1052, 830], [1070, 900], [1086, 944]], { rest: [[96, -14], [106, -34], [120, -48], [146, -56], [180, -58]] });
    const low = (az) => line(az) + 2, G = mass(o.skin, o.G, low, reach(o, 0, { rest: 9, share: 0.8, least: 3, most: 20 }), 28, 1), to = aim(o, 0, { line, G, below: 16 });
    // the plaited ring that goes round the head: where the photograph has it, down to the nape behind
    const seen = (l) => l.map(([x, y]) => to(x, y)).filter(Boolean).map((q) => G.at(q.p.map((v) => v / 1000)).slice(0, 2)), knots = seen([[430, 268], [510, 240], [590, 208], [680, 180], [765, 192], [850, 236], [930, 280], [1000, 328], [1062, 382], [1112, 452], [1160, 522], [1196, 610]]).sort((a, b) => a[0] - b[0]), L = knots[knots.length - 1], R = knots[0];
    const ring = curve([[-180, -6], [-140, 2], [-112, 14], ...(R[0] > -84 ? [[-90, Math.min(R[1] - 4, 34)]] : []), ...knots.filter((q, i) => !i || q[0] > knots[i - 1][0] + 2), ...(L[0] < 104 ? [[112, Math.min(12, L[1] - 3)]] : []), [140, 1], [180, -6]]);
    const locks = [], beads = []; let az = -180, n = 0; while (az < 178) { const e = ring(az), c = Math.max(0.3, Math.cos(e / 57.3)), w = 7.4 + J(n, 1, 2), h = 7.6 + J(n, 2, 1.8), t = (az < 0 ? 1 : -1) * (6.5 + J(n, 3, 3)) / c; beads.push(lock(G, [[az - t, e + 6, 1.8, w * 0.6], [az - t * 0.5, e + 3.6, h * 0.8, w * 0.95], [az, e, h, w * 1.05], [az + t * 0.45, e - 3.4, h * 0.95, w * 0.95], [az + t * 0.8, e - 5.4, h * 0.5, w * 0.5]], { round: 0.8, strands: 2, deep: 1, twist: 0.5, lean: az < 0 ? 0.5 : -0.5, seed: 700 + n })); az += (w * 1.42) / 1.62 / c; n++; }
    // over the ring the hair lies close to the head, hardly more than scratched in
    const go = from(G, [178, 62]); for (let i = 0; i < 44; i++) for (const r of [0, 1]) { const b = (i + 0.5 * r + J(i, r, 0.7)) / 44 * 360; let E = 8; while (E < 150) { const [a, el] = go(b, E); if (el < ring(a) + 7) break; E++; } const a = r ? E * 0.45 : 0, K = []; if (E - a < 10) continue; for (let j = 0; j <= 6; j++) { const t = j / 6, d = Math.max(3, E - (E - a) * t), [u, v] = go(b + 5 * Math.sin(d / 11 + i) / Math.max(0.35, Math.sin(d / 57.3)), d); K.push([u, v, 0.8 * (0.5 + 0.5 * Math.min(1, 3 * t)), (6 + J(i, 8 + r, 2.4)) * Math.min(1, 0.4 + 2 * t, 0.35 + d / 40)]); } locks.push(lock(G, K, { round: 0.35, strands: 3, deep: 0.8, twist: 0.4, seed: 40 + i * 2 + r })); }
    // under it the fringe, low and soft: short bent locks with hooked ends in two rows, as on the photograph, tip first; no two end at one height, a shorter one lies between every pair
    const fringe = drawn(G, to, [
      { on: [[404, 524], [376, 484], [372, 424], [394, 350]], w: 5, lift: 2.4 }, { on: [[458, 506], [428, 466], [418, 400], [434, 312]], w: 5.6, lift: 2.6 }, { on: [[512, 506], [478, 476], [464, 410], [482, 290]], w: 5.8, lift: 2.8 }, { on: [[570, 500], [528, 482], [510, 420], [524, 330], [548, 262]], w: 6.4, lift: 3 },
      { on: [[626, 496], [584, 490], [562, 440], [570, 350], [604, 240]], w: 6.6, lift: 2.8 }, { on: [[668, 474], [636, 456], [622, 400], [640, 310], [662, 226]], w: 6.4, lift: 2.4 }, { on: [[678, 482], [712, 496], [744, 466], [736, 390], [728, 250]], w: 7, lift: 3.4 },
      { on: [[776, 494], [812, 520], [836, 480], [806, 390], [776, 256]], w: 6.8, lift: 2.8 }, { on: [[852, 530], [892, 550], [908, 494], [876, 400], [838, 278]], w: 6.8, lift: 3 }, { on: [[916, 582], [958, 596], [968, 534], [934, 430], [898, 316]], w: 6.6, lift: 2.8 }, { on: [[964, 632], [1010, 610], [1010, 540], [984, 450], [956, 356]], w: 6, lift: 2.6 },
    ].flatMap((l, i, all) => { const up = [0, 14, 5, 20, 2, 16, 8, 0, 18, 6, 12][i], cut = (on, a, b) => on.map(([x, y], j) => [x, y - (j < 2 ? a : 0) + (j === on.length - 1 ? b : 0)]), next = all[i + 1]?.on, one = { ...l, on: cut(l.on, up, 0), w: l.w * 0.8 }; if (!next) return [one]; const n = Math.min(l.on.length, next.length); return [one, { on: Array.from({ length: n }, (_, j) => [(l.on[j][0] + next[j][0]) / 2 + (j ? 0 : 6), (l.on[j][1] + next[j][1]) / 2 - 34 - 10 * hash(i, 9, 17)]), w: l.w * 0.68, lift: l.lift + 1.2 }]; }).map((l, i) => ({ strands: 2, deep: 0.55 + 0.25 * hash(i, 3, 17), twist: 0.5, ...l, on: l.on.map(([x, y], j) => [x + (j > 1 ? (j % 2 ? 13 : -13) * (hash(i, 5, 17) < 0.5 ? 1 : 0.5) : 0), y]) })), { both: false, seed: 31 });
    // at the temples and round the sides thick turned curls with a drilled eye; those of the photograph first
    const mine = [[1016, 652, 11, -1, 200], [1066, 850, 11, 1, 40], [1112, 760, 12, -1, 160], [1186, 640, 11, 1, 90], [1160, 860, 10, -1, 200], [1226, 760, 11, 1, 20], [366, 520, 10, 1, 200], [352, 640, 9, -1, 60]].map(([x, y, r, hand, at]) => { const q = to(x, y); return q && { p: q.p, r, hand, at }; }).filter(Boolean);
    const sides = curls(G, { line, r: 12.5, lift: 4.6, turns: 0.66, eye: 0.16, gap: 1.18, fall: 0.8, seed: 5, list: mine, strands: 3, hole: 3, skip: (a, el) => (a > -46 && a < 58) || el > ring(a) - 9 });
    const nape = drawn(G, to, [{ on: [[1118, 1092], [1160, 1010], [1200, 940], [1226, 860]], w: 4.6, lift: 2.6 }, { on: [[1090, 1110], [1124, 1030], [1150, 960]], w: 4, lift: 1.6 }], { both: true, seed: 21 });
    lay(o.skin, [...locks, ...nape, ...sides, ...fringe, ...beads], { blend: 0.7 });
    return [];
  },
};

/** The museum photograph; the camera from the corners of the socle (camera.mjs, 1.5 px), y = 0 on its top. */
const CAM = photo({ eye: [0.015, 0.558, 2.91], yaw: 0.27, pitch: 5.54, roll: 0.04, focal: 3298.9, size: [925, 1200] });
export const PHOTOS = [{ file: PERSON.photos[0].file, cam: CAM, crop: [70, 50, 830, 1190] }];
export const SOCLE = () => socleMesh(SPECS[57].socle);
const OUTLINE = [[402, 364], [345, 375], [312, 385], [292, 402], [268, 432], [215, 480], [190, 505], [165, 535], [130, 560], [100, 592], [88, 615], [88, 635], [98, 655], [112, 675], [122, 698], [135, 712], [162, 722], [163, 750], [172, 770], [190, 785], [215, 792], [266, 801], [280, 820], [300, 850], [320, 880], [340, 898], [368, 905], [400, 911], [470, 914], [540, 912], [580, 905], [620, 890], [648, 873], [662, 862], [672, 872], [690, 878], [710, 872], [735, 850], [745, 820], [745, 790], [740, 765], [743, 725], [760, 708], [765, 690], [785, 670], [805, 650], [808, 630], [803, 610], [790, 580], [775, 555], [758, 525], [752, 490], [742, 465], [725, 445], [712, 424], [690, 402], [652, 380], [620, 362], [543, 364]];
/** The cloak in front, drawn on the photograph: its outline, its crests, valleys and edges with their heights in mm (lib/relief.js). */
const CLOAK = [[386, 372], [386, 387], [350, 405], [325, 430], [314, 450], [311, 480], [312, 520], [314, 560], [318, 577], [345, 591], [375, 610], [410, 638], [450, 665], [490, 694], [512, 691], [530, 684], [560, 665], [600, 652], [650, 648], [680, 655], [700, 668], [710, 690], [716, 712], [744, 728], [810, 740], [810, 930], [60, 930], [60, 340], [386, 340]], FOLDS = [
  // the cloth over the shoulder and the crease where the roll of the breast comes out from under it
  { on: [[372, 380, 10], [320, 392, 14], [280, 424, 18], [245, 460, 20]], w: 8 }, { lap: [[384, 388, 9, 7], [350, 406, 13, 8], [316, 438, 16, 10], [288, 462, 19, 14], [268, 476, 21, 20]], side: 1 },
  // the first roll: a keen crest on the left, a shallow bed, a crest on the right
  { on: [[270, 468, 22], [255, 488, 27], [250, 512, 30], [255, 550, 32], [268, 598, 33], [290, 656, 33], [312, 700, 32], [340, 742, 30], [372, 774, 26], [406, 794, 20]], w: 5 },
  { on: [[286, 484, 22], [282, 530, 25], [294, 590, 27], [318, 650, 28], [348, 706, 28], [384, 756, 26]] },
  { on: [[309, 452, 18], [306, 500, 24], [306, 552, 28], [316, 600, 31], [336, 650, 33], [364, 702, 35], [392, 750, 36], [418, 796, 36], [438, 832, 34], [466, 856, 32], [506, 864, 31], [552, 857, 28], [596, 843, 25], [624, 823, 21]], w: 5 },
  // the shadow on its left, from the point of a dart down to the pit
  { on: [[213, 528, 20], [236, 580, 16], [258, 634, 15], [280, 684, 14], [304, 724, 14], [326, 748, 15]] },
  // the thin crest and the bed between the two rolls
  { on: [[330, 598, 22], [342, 632, 21], [360, 682, 22], [386, 736, 25], [406, 772, 29]] }, { on: [[354, 622, 23], [374, 668, 25], [398, 728, 28], [414, 768, 31]] }, { on: [[396, 660, 23], [420, 712, 26], [444, 752, 28]], w: 14, drop: 2 },
  // the second roll: a straight crest from under the first to the left arm, the pit under it, the cloth that falls away below
  { on: [[322, 582, 20], [345, 597, 23], [375, 617, 25], [410, 645, 27], [450, 672, 29], [490, 701, 31], [530, 735, 31], [565, 767, 29], [600, 800, 24], [614, 814, 18]], w: 4 },
  { on: [[427, 664, 9], [440, 682, 6], [456, 700, 11], [474, 722, 17]] }, { on: [[474, 722, 17], [496, 746, 19], [530, 776, 18], [572, 802, 14], [604, 818, 11]] },
  { lap: [[424, 768, 29, 29], [446, 774, 28, 24], [480, 786, 27, 21], [516, 799, 25, 19], [560, 814, 22, 16], [602, 827, 17, 13]], side: -1 },
  { on: [[446, 806, 30], [486, 832, 32], [532, 842, 30], [580, 836, 25]], w: 10 },
  // under it the lower fold and the hem that goes round the foot
  { lap: [[416, 806, 34, 20], [440, 846, 33, 17], [470, 866, 32, 15], [508, 872, 30, 14], [554, 866, 27, 13], [600, 851, 24, 12], [628, 830, 20, 12]], side: -1 },
  { on: [[336, 752, 15], [360, 782, 21], [390, 808, 22], [428, 836, 20], [456, 862, 18]], w: 5 }, { on: [[372, 776, 9], [394, 787, 7], [410, 794, 12]] },
  { on: [[470, 880, 16], [520, 893, 17], [580, 890, 16], [640, 874, 12]], w: 5 }, { on: [[300, 826, 9], [350, 838, 11], [410, 848, 12], [440, 856, 12]], w: 4 }, { on: [[300, 842, 4], [350, 856, 5], [410, 872, 6], [460, 888, 7], [520, 906, 7]] }, { on: [[310, 862, 8], [350, 880, 10], [400, 896, 10], [450, 904, 8]], w: 4 },
  // over his right arm: the plane, the thick fold with its keen lower edge, the second one under it
  { on: [[92, 610, 20], [100, 640, 27], [126, 668, 30], [165, 690, 30], [210, 712, 29], [250, 738, 27], [290, 758, 22], [330, 770, 17]], w: 7 }, { on: [[160, 650, 21], [200, 682, 19], [246, 722, 15], [290, 748, 10], [322, 758, 10]] },
  { lap: [[110, 686, 22, 17], [150, 714, 22, 15], [196, 734, 22, 14], [240, 756, 20, 13], [282, 775, 18, 13], [320, 782, 16, 15]], side: -1 },
  { on: [[164, 742, 20], [184, 768, 22], [226, 782, 22], [280, 787, 20], [336, 789, 17], [380, 794, 15]], w: 5 }, { lap: [[176, 786, 16, 6], [220, 796, 18, 6], [268, 802, 18, 5], [326, 804, 16, 6], [384, 805, 13, 9]], side: -1 },
  { on: [[108, 626, 14], [138, 614, 13], [164, 605, 15], [176, 590, 19]] }, { on: [[96, 596, 24], [130, 574, 23], [166, 562, 23]], w: 6 }, { on: [[140, 632, 23], [168, 622, 23]], w: 5 },
  { lap: [[242, 470, 21, 20], [212, 506, 23, 18], [192, 548, 24, 18], [178, 590, 23, 18], [168, 616, 22, 20]], side: 1 }, { on: [[204, 580, 20], [216, 640, 19], [240, 690, 14]], w: 8, drop: 1 },
  // the loop over the left arm: its round back, its keen lower edge
  { on: [[508, 700, 25], [540, 694, 26], [580, 675, 28], [622, 662, 30], [664, 660, 29], [694, 670, 26]], w: 5 }, { on: [[552, 700, 24], [592, 690, 24], [634, 676, 25]] }, { lap: [[530, 731, 30, 20], [564, 726, 27, 12], [600, 718, 28, 11], [640, 698, 29, 13], [672, 680, 26, 17], [692, 676, 22, 21]], side: -1 },
  // the end that hangs down: the flap with its keen edge, the valley, the narrow roll beside it
  { lap: [[580, 726, 22, 16], [598, 744, 26, 17], [622, 764, 28, 17], [652, 788, 29, 15], [684, 818, 28, 14], [712, 844, 25, 15], [728, 858, 20, 16]], side: -1 }, { on: [[620, 736, 26], [664, 742, 29], [704, 764, 30], [724, 806, 27]], w: 16, drop: 3 },
  { on: [[606, 764, 22], [620, 796, 28], [640, 830, 30], [664, 858, 28], [688, 872, 20]], w: 5 }, { on: [[594, 768, 16], [604, 784, 9], [612, 798, 11]] }, { on: [[640, 796, 14], [668, 826, 12], [698, 856, 12]] }, { on: [[744, 730, 16], [744, 780, 18], [742, 824, 16]] },
];
/** A pixel that misses the clay by a little is moved in towards the middle of the breast. */
const inside = (f, [x, y, ...q]) => { for (let i = 0; i < 40; i++) { const u = x + (460 - x) * i / 80, v = y + (680 - y) * i / 80; if (CAM.onto(f, u, v)) return [u, v, ...q]; } return [x, y, ...q]; };

/** Head, tunic with its collar and sleeve, cloak. */
export function build({ parts = null } = {}) {
  const on = (n) => !parts || parts.includes(n), o = person(PERSON, { level: 4 }), pit = [0.008, 0.402, -0.01], seat = seatFrom(CAM, bareLens(o.cams[0], PERSON.photos[0].zoom), { z: -0.055 }), s = 1;
  if (!on('breast')) { const h = headClay(o, { ...seat, neck: neckOn(pit, seat.k) }); return Object.assign(h.field, { head: h }); }
  const T = torso({ pit, s, wide: 0.182, male: 0.5, neck: 0.056, raise: [0.02, 0.02] }), trimmed = silhouette(CAM, OUTLINE.map(([x, y]) => (y < 372 ? [x + (x < 460 ? -20 : 20), y - 18] : [x, y])), [0, 0.25, 0]);
  const cut = (f, d, k) => intersect(intersect(intersect(f, offset(trimmed, -d), k), sideCut([[0.085, -0.01], [0.136, 0.05], [0.166, 0.13], [0.17, 0.22], [0.15, 0.34], [0.125, 0.46], [0.125, 1], [-0.27, 1], [-0.21, 0.48], [-0.175, 0.36], [-0.155, 0.23], [-0.13, 0.09], [-0.088, -0.01]], d), k), offset(planCut(0.375, 0.19, -0.02), d), k);
  const pile = (d) => limb([[0.055 * d, 0.45, -0.1, 0.03], [0.1 * d, 0.45, -0.07, 0.036], [0.17 * d, 0.412, -0.045, 0.046], [0.215 * d, 0.355, -0.035, 0.05]]), body = union(0.03, T.field, pile(1), pile(-1), limb([[0.205, 0.38, -0.04, 0.05], [0.238, 0.3, -0.03, 0.052], [0.246, 0.24, -0.025, 0.05], [0.232, 0.17, -0.02, 0.046]]), ellipsoid([0, 0.12, -0.01], [0.2, 0.16, 0.11]), ellipsoid([0, 0.05, 0.002], [0.16, 0.09, 0.112])), flesh = cut(body, 0, 0.022);
  const poly = (l) => silhouette(CAM, l, [0, 0.3, 0.08], 0, { round: 0 }), px = (f, l) => l.map((p) => CAM.onto(f, ...inside(f, p.slice(0, 2))));
  // the tunic: it lies smooth over the breast, pulled in long low folds from the left shoulder to the middle
  let f = add(flesh, [[intersect(offset(flesh, 0.0034), poly([[404, 366], [396, 440], [408, 478], [432, 492], [470, 497], [508, 492], [544, 478], [566, 448], [574, 420], [548, 366], [900, 366], [900, 960], [60, 960], [60, 366]]), 0.001), 0.0008]]);
  // a flat band from the left shoulder down to the middle, where the loop of the cloak covers it
  f = add(f, [[trim(f, px(f, [[651, 408], [648, 452], [628, 516], [594, 580], [554, 638], [508, 694]]), { w: 0.0085, thick: 0.0036, kind: 'plain', deep: 0.0016 }), 0.0015]]);
  f = carve(f, [furrow(f, px(f, [[694, 570], [676, 600], [666, 636], [662, 660]]), 0.014, 0.0036, 0.5), furrow(f, px(f, [[596, 432], [606, 470], [600, 510]]), 0.008, 0.002, 0.3), furrow(f, px(f, [[356, 440], [348, 490], [366, 540], [410, 600]]), 0.012, 0.002, 0.3)]);
  // the frill at the neck, the collar cut in two scallops with a worked edge
  const cloth = f, lay = (l, q) => { f = add(f, [[trim(cloth, px(cloth, l), q), 0.0008]]); };
  lay([[391, 390], [392, 430], [402, 466], [424, 490], [448, 497], [472, 499], [500, 496], [536, 486], [562, 460], [573, 428], [566, 396]], { w: 0.0072, thick: 0.0042, step: 0.0125, deep: 0.0034, kind: 'rib' });
  lay([[372, 396], [370, 434], [377, 470], [394, 504], [424, 522], [450, 524], [470, 513]], { w: 0.0112, thick: 0.0034, step: 0.02, deep: 0.0013, kind: 'key' }); lay([[471, 513], [494, 522], [528, 516], [562, 494], [584, 458], [592, 426], [578, 392]], { w: 0.0112, thick: 0.0034, step: 0.02, deep: 0.0013, kind: 'key' });
  // the leather sleeve: strips with ladders pressed into them, seams between, a rolled edge over them, the knot on the shoulder
  f = add(f, [[intersect(offset(cloth, 0.0045), poly([[700, 600], [712, 556], [738, 530], [770, 520], [860, 600], [860, 760], [700, 740], [694, 660]]), 0.0015), 0.0008]]); const leather = f, strap = (l, q) => { f = add(f, [[trim(leather, px(leather, l), q), 0.0006]]); };
  for (const l of [[[727, 572], [735, 620], [742, 684]], [[752, 556], [766, 604], [776, 664]], [[776, 570], [791, 606], [799, 640]]]) strap(l, { w: 0.0078, thick: 0.0018, step: 0.0085, deep: 0.0024, kind: 'rib' });
  for (const l of [[[714, 580], [721, 630], [728, 690]], [[740, 560], [751, 612], [760, 676]], [[764, 552], [780, 604], [790, 650]]]) strap(l, { w: 0.0026, thick: 0.0032, kind: 'plain', deep: 0.001 });
  f = add(f, [[crease(leather, CAM, [[700, 598, 4, 2], [712, 562, 6, 4], [734, 534, 7, 5], [756, 524, 6, 4], [764, 536, 4, 2]].map((p) => inside(leather, p)), { keen: 0.5, seed: 9 }), 0.002]]);
  // the knot of the sleeve on his left shoulder: a small bunch of loops
  const tie = CAM.onto(f, ...inside(f, [694, 424])); f = add(f, [[0.006, 0.002, 0.004, 0.015, 0.011, 0.012], [-0.014, 0.01, -0.004, 0.012, 0.01, 0.01], [0.021, -0.012, 0.002, 0.0095, 0.013, 0.01], [-0.006, -0.014, 0.008, 0.008, 0.013, 0.008]].map(([x, y, z, a, b, c]) => [ellipsoid(V.add(tie, [x, y, z]), [a, b, c]), 0.0015]));
  // the cloak is heavy: flat bands with keen crests thrown over each other, a relief over the body with the arms filled smooth
  const heap = cut(union(0.03, offset(flesh, 0.007), limb([[-0.09, 0.44, -0.07, 0.04], [-0.17, 0.4, -0.04, 0.045], [-0.232, 0.32, -0.03, 0.046], [-0.258, 0.25, -0.02, 0.046], [-0.225, 0.165, 0.0, 0.048]]), limb([[-0.2, 0.15, 0.01, 0.045], [-0.13, 0.12, 0.035, 0.045], [-0.05, 0.09, 0.045, 0.045], [0.06, 0.1, 0.045, 0.045], [0.14, 0.13, 0.03, 0.045]]), ellipsoid([0, 0.06, 0.002], [0.16, 0.09, 0.114])), 0.006, 0.02);
  f = add(f, [[relief(heap, CAM, { region: CLOAK, lines: FOLDS, back: [0, -0.085], rest: 14 }), 0.0015]]);
  f = union(0.002, f, offset(heap, -0.0055));
  f = union(0.012, f, intersect(backCloth(heap, { z: -0.075, lift: 0.024, top: 0.47, wide: 0.085, amp: 0.013, seed: 23 }), poly([[290, 360], [600, 360], [650, 420], [690, 520], [760, 640], [900, 660], [900, 1000], [0, 1000], [0, 560], [180, 460]]), 0.012));
  f = intersect(f, silhouette(CAM, OUTLINE, [0, 0.25, 0], -0.006), 0.006); f = intersect(f, bowl({ a: 0.165, b: 0.105, up: 0.15, wide: 0.42, deep: 0.28 }), 0.015);
  if (!on('head')) return worked(f);
  const head = headClay(o, { ...seat, neck: neckOn(pit, seat.k) }), a = add(head.field, [[worked(f), 0.004]]); a.head = head; return a;
}
export const CLOSED = true, BOUNDS = [-0.36, -0.01, -0.26, 0.34, 0.78, 0.21], FINE = 0.42;
/** For the packer (bust.mjs --recipe): `floor` half the width of what the bust stands on, shares of the head, regions of the breast. */
export const RECIPE = { title: 'Римлянин (ЛС-55), бюст', floor: 0.09, regions: { hair: 4600, fringe: 2800, more: [{ name: 'collar', box: [-0.09, 0.31, 0.0, 0.12, 0.45, 0.17], tris: { near: 1700, lite: 700, mid: 360 } }, { name: 'sleeve', box: [0.17, 0.19, -0.03, 0.33, 0.33, 0.15], tris: { near: 900, lite: 380, mid: 170 } }] } };
