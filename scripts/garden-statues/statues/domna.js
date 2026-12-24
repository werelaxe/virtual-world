/** ЛС-42, a woman in a diadem, called Julia Domna (Summer Garden): a tall crescent diadem over waved hair, locks on both shoulders, a shift with an embroidered border, a mantle in deep loops. Photographs of the museum. */
import { bareLens, hair, headClay, neckOn, neckStrokes, person, seatFrom, shape } from '../lib/head/index.js';
import { M3, V, add, backCloth, bowl, breast, carve, crease, ellipsoid, intersect, limb, mortar, nipple, offset, planCut, plate, rounded, sideCut, silhouette, socleMesh, torso, tunic, union, worked } from '../lib/bust.js';
import { mantle, wrap } from '../lib/mantle.js';
import { photo } from '../lib/photo.js';
import { SPECS } from '../../../src/cities/spb/landmarks/summer-garden/specs.js';
import { smoothstep } from '../../horse-tamers/lib/sdf.js';

const R = 'ls42-zhenschina-v-diademe-yuliya-domna';
export const PERSON = {
  before: (M) => shape(M, { nose: 0.84, neck: 0.95 }),
  photos: [{
    file: `${R}/mainfoto_04.jpg`, zoom: [240, 10, 3], box: [0, 0, 900, 1330], sigma: 2, under: 25,
    pose: { yaw: 34, pitch: -4, roll: -1, s: 4.1, x: 412, y: 824, dist: 2930 },
    marks: {
      'e1.0': [288, 843], 'e1.8': [400, 844], 'e1.4~': [124, 826], 'e1.8~': [98, 842, 4], 'n5.0': [150, 996, 3], 'n6.0': [174, 1027, 3], k2: [250, 1000], k3: [245, 1016],
      'm1.5': [309, 1083], 'm1.0': [188, 1090, 3], 'm3.0': [184, 1060, 5], 'm3.10': [196, 1130, 3], 'g6.10': [206, 1196, 7], 'g7.10': [226, 1240, 6], '@75,28,-5': [694, 806, 6], '@73,-33,1': [634, 992, 4], '@73,-4,3': [630, 905, 5],
    },
    lines: {
      'e1.1-7': [[290, 832], [298, 820], [312, 814], [331, 813], [351, 820], [371, 831], [390, 841]], 'e1.9-15': [[400, 845], [385, 851], [362, 856], [335, 857], [312, 853], [298, 848], [288, 844]],
      'e4.2-6': [[293, 804], [308, 793], [330, 793], [356, 802], [384, 818]], 'e1.3-6~': [[150, 831], [140, 827], [124, 825], [108, 832]], 'e5.2-6': [[222, 792], [250, 779], [290, 773], [330, 779], [376, 793]],
      'g8.7-9': [[492, 1196], [425, 1240], [340, 1257], [265, 1254]], 'g9.6': [[600, 1048], [555, 1125], [492, 1196]], 'n1-4.1~': [[160, 830], [152, 880], [148, 920], [143, 960], [140, 990]], 'n1-4.1': [[193, 840], [189, 900], [188, 950], [187, 990]], 'm1.1-4': [[205, 1091], [230, 1091], [262, 1090], [290, 1088]], 'm3.1-4': [[200, 1062], [230, 1066], [264, 1075], [296, 1083]], 'm3.6-9': [[205, 1132], [240, 1131], [262, 1126], [282, 1115]],
    },
    outline: { head: [[[66, 742], [62, 780], [68, 806], [84, 832], [92, 855]]], jaw: [[[84, 890], [84, 940], [90, 990], [102, 1040], [120, 1090], [140, 1130], [160, 1165], [178, 1195], [198, 1220]]], hair: [[[35, 590], [45, 520], [65, 480], [100, 440]], [[750, 480], [780, 540], [810, 590], [820, 640], [808, 700], [790, 770], [760, 830]]] },
  }, {
    file: `${R}/foto_1_03.jpg`, zoom: [105, 5, 5], box: [0, 0, 750, 1230], sigma: 2, under: 25, pose: { yaw: -3, pitch: -4, roll: -3, s: 3.2, x: 368, y: 665, dist: 2600 },
    marks: {
      'e1.0~': [300, 671], 'e1.8~': [216, 672], 'e1.0': [413, 656], 'e1.8': [507, 658], 'n5.0': [369, 772, 3], 'n6.0': [369, 800, 3], 'k2~': [332, 782], k2: [410, 780], 'k3~': [336, 794], k3: [406, 793],
      'm1.5~': [308, 851], 'm1.5': [448, 839], 'm1.0': [375, 850], 'm3.0': [372, 828, 4], 'm3.10': [380, 885], 'g6.10': [376, 946, 8], 'g7.10': [378, 992, 5], 'e5.0~': [330, 690, 7], '@-73,-33,1': [168, 812, 6], '@73,-33,1': [590, 788, 6],
    },
    lines: {
      'e1.1-7~': [[299, 668], [294, 655], [284, 645], [268, 640], [250, 643], [234, 651], [222, 664]], 'e1.9-15~': [[218, 674], [230, 680], [247, 684], [267, 685], [285, 680], [299, 672]],
      'e1.1-7': [[414, 652], [422, 643], [434, 634], [450, 627], [470, 625], [487, 632], [499, 646]], 'e1.9-15': [[506, 659], [494, 664], [474, 668], [452, 668], [430, 664], [414, 657]],
      'e4.2-6~': [[302, 648], [286, 635], [264, 630], [246, 634], [226, 645]], 'e4.2-6': [[424, 630], [438, 616], [460, 609], [482, 612], [498, 628]],
      'e5.1-6~': [[325, 655], [322, 630], [315, 606], [296, 598], [270, 599], [240, 607], [212, 621]], 'e5.1-6': [[392, 650], [393, 622], [399, 603], [428, 591], [456, 589], [490, 597], [522, 612]],
      'n1-5.1~': [[344, 640], [343, 700], [342, 760], [341, 776]], 'n1-5.1': [[384, 635], [383, 700], [384, 760], [387, 773]], 'n1-4.2~': [[327, 640], [327, 700], [324, 750]], 'n1-4.2': [[399, 640], [399, 700], [408, 750]], 'm1.1-4~': [[362, 851], [345, 851], [328, 851], [314, 851]], 'm1.1-4': [[390, 850], [408, 849], [424, 847], [438, 843]], 'm3.6-9~': [[365, 887], [346, 886], [332, 878], [318, 864]], 'm3.6-9': [[396, 883], [414, 878], [428, 869], [440, 855]], 'm3.1-4': [[386, 826], [406, 828], [426, 833], [444, 838]], 'm3.1-4~': [[360, 827], [340, 831], [324, 838], [312, 847]],
    },
    outline: { head: [[[148, 520], [149, 580], [152, 640], [156, 700], [166, 755]], [[584, 520], [583, 580], [582, 640], [580, 700], [576, 760]]], jaw: [[[166, 755], [180, 810], [205, 870], [240, 920], [280, 960], [330, 988], [380, 997], [430, 990], [480, 963], [520, 918], [548, 870], [570, 800], [576, 760]]], hair: [[[50, 450], [40, 500], [45, 580], [70, 620]], [[660, 470], [685, 550], [670, 610]]] },
  }],
  // a Greek profile: the forehead runs into the nose without a dent, the brow stands less far out than the tip
  push: { 'g12.n0': [0, null, -4], 'g11.n0': [0, null, -1], 'g10.n0': [0, null, 0], 'g11.e4': [null, null, -1], 'g11.e4~': [null, null, -1], 'e5.2': [null, null, 2], 'e5.2~': [null, null, 2], 'e5.4': [null, null, 1], 'e5.4~': [null, null, 1], 'n0.0': [0, null, 5], 'n1.0': [0, null, 5], 'n5.0': [0, null, 0] },
  eye: { up: 2.2, low: 1, high: 4.2, bag: 0.8 }, lips: { up: 1.6, low: 2.8, back: 1.2, full: 1 }, part: 1.2,
  ear: { flare: 14, roll: 6, lobe: 0.9 },
  drill: [{ head: 'nostril' }],
  strokes: [
    // the brow runs into the nose in one bow; the sockets shallow towards the temples and deeper beside the nose
    { photo: 1, on: [[334, 646], [322, 600], [300, 585], [270, 583], [238, 592], [208, 612]], h: 1.2, w: 9, ends: [0.15, 0.4], fold: 'brow' }, { photo: 1, on: [[386, 642], [396, 594], [426, 576], [458, 573], [494, 581], [528, 600]], h: 1.2, w: 9, ends: [0.15, 0.4], fold: 'brow' },
    { photo: 1, on: [[324, 660], [314, 618], [294, 607], [266, 607], [236, 618]], h: -1.3, w: 6, ends: [0.2, 0.4], fold: 'pit' }, { photo: 1, on: [[397, 654], [406, 612], [430, 599], [460, 597], [494, 608]], h: -1.3, w: 6, ends: [0.2, 0.4], fold: 'pit' },
    // the back of the nose a flat band with two edges, its sides planes
    { photo: 1, on: [[345, 650], [344, 700], [343, 755]], h: 0.7, w: 2.4, ends: [0.2, 0.2], fold: 'n' }, { photo: 1, on: [[383, 646], [383, 700], [384, 755]], h: 0.7, w: 2.4, ends: [0.2, 0.2], fold: 'n' },
    // full lips, the lower one short, deep corners, the hollow over a round chin; full cheeks
    { photo: 1, on: [[340, 896], [378, 899], [415, 892]], h: -1.7, w: 5, ends: [0.2, 0.2], fold: 'm' }, { photo: 1, on: [[371, 806], [372, 822]], h: -0.8, w: 2.6, fold: 'm' },
    { photo: 1, on: [[379, 940]], h: 2.2, w: 12, fold: 'm' }, { photo: 1, on: [[212, 790], [228, 845], [262, 892]], h: 2, w: 14, ends: [0, 0], fold: 'm' }, { photo: 1, on: [[546, 780], [530, 835], [498, 886]], h: 2, w: 14, ends: [0, 0], fold: 'm' },
    ...neckStrokes({ k: 0.4, r: 0.4, apple: 0, pit: 0.7, clav: 0.7 }),
  ],
  hair(o) {
    const { mass, lay, lock, from, tuft, hash, aim, lineOf, drawn } = hair, J = (i, k, a) => (hash(i, k, 42) - 0.5) * a;
    // waves rolled back over a pad round the face, up to the diadem; behind it the hair is drawn down to a knot in the nape
    const line = lineOf(o, [[205, 572], [250, 570], [300, 578], [345, 586], [400, 592], [440, 606], [490, 636], [530, 666], [560, 700], [588, 735], [592, 775], [606, 812], [630, 828]], { rest: [[100, -14], [112, -34], [135, -46], [180, -50]], other: { photo: 1, on: [[368, 446], [330, 446], [290, 448], [250, 456], [215, 470], [186, 498], [163, 535], [152, 580], [150, 620], [140, 656]] } });
    const side = (az) => smoothstep(35, 80, Math.abs(az)) * (1 - 0.35 * smoothstep(115, 150, Math.abs(az)));
    const G = mass(o.skin, o.G, line, (az, el, over) => (11 + 11 * side(az)) * (0.75 + 0.25 * smoothstep(0, 16, over)) * (1 - 0.4 * smoothstep(38, 60, over)), 9, 1.5); o.G = G;
    const to = aim(o, 0, { line, G }), to1 = aim(o, 1, { line, G });
    const L = drawn(G, to, [
      { on: [[205, 572], [192, 530], [186, 480], [215, 430]], w: 5, lift: 2.2 }, { on: [[226, 570], [217, 517], [240, 465], [290, 425]], w: 6, lift: 4 }, { on: [[262, 572], [250, 530], [262, 480], [320, 425]], w: 4.5, lift: 2 }, { on: [[300, 577], [292, 525], [322, 472], [380, 425]], w: 6, lift: 4.4 }, { on: [[328, 582], [322, 535], [345, 490], [400, 440]], w: 4.5, lift: 2 },
      { on: [[352, 587], [360, 540], [390, 487], [430, 435]], w: 5.5, lift: 4 }, { on: [[376, 590], [392, 548], [410, 500], [452, 445]], w: 4.5, lift: 2.4 }, { on: [[398, 592], [422, 538], [442, 495], [500, 440]], w: 6, lift: 5 }, { on: [[428, 600], [470, 575], [492, 530], [515, 480], [545, 450]], w: 5.5, lift: 3 },
      { on: [[465, 624], [525, 616], [562, 577], [577, 536], [625, 500]], w: 7, lift: 6 }, { on: [[500, 645], [560, 640], [600, 600], [615, 560], [650, 520]], w: 5, lift: 3 }, { on: [[525, 662], [600, 652], [652, 615], [675, 570], [705, 530]], w: 7, lift: 6 }, { on: [[545, 685], [610, 682], [670, 642], [700, 590], [728, 550]], w: 5, lift: 3.4 },
      { on: [[557, 706], [637, 705], [697, 660], [728, 600], [748, 560]], w: 6.5, lift: 6 }, { on: [[575, 730], [650, 732], [715, 690], [750, 625], [765, 580]], w: 5, lift: 3.4 }, { on: [[586, 752], [660, 757], [735, 715], [772, 652], [784, 600]], w: 7, lift: 6.4 }, { on: [[592, 776], [668, 780], [742, 740], [785, 680], [795, 625]], w: 5, lift: 3.6 },
      { on: [[594, 796], [675, 802], [752, 762], [796, 700], [804, 640]], w: 6.5, lift: 6 }, { on: [[604, 818], [675, 826], [735, 806], [772, 765]], w: 5.5, lift: 4.4 }, { on: [[165, 570], [150, 525], [140, 480], [160, 440]], w: 5, lift: 3.4 }, { on: [[128, 568], [110, 525], [104, 480], [126, 440]], w: 5, lift: 4 },
    ], { seed: 2, both: false }), R = drawn(G, to1, [
      { on: [[340, 446], [326, 415], [318, 370], [335, 335]], w: 5, lift: 2.4 }, { on: [[318, 446], [298, 410], [290, 368], [305, 335]], w: 5.5, lift: 4 }, { on: [[294, 448], [270, 412], [258, 370], [272, 335]], w: 4.5, lift: 2.2 }, { on: [[270, 451], [240, 420], [226, 375], [240, 340]], w: 6, lift: 5 }, { on: [[250, 456], [216, 430], [200, 390], [208, 350]], w: 4.5, lift: 2.6 },
      { on: [[230, 463], [195, 440], [172, 400], [175, 360]], w: 6, lift: 5.4 }, { on: [[210, 474], [172, 455], [148, 415], [145, 375]], w: 4.5, lift: 3 }, { on: [[192, 492], [152, 476], [124, 435], [116, 395]], w: 6.5, lift: 6 }, { on: [[178, 512], [138, 498], [104, 455], [95, 415]], w: 4.5, lift: 3.2 }, { on: [[167, 530], [126, 520], [90, 478], [76, 435]], w: 6.5, lift: 6 },
      { on: [[158, 552], [116, 545], [78, 505], [62, 460]], w: 5, lift: 3.4 }, { on: [[153, 574], [108, 572], [68, 532], [50, 485]], w: 6.5, lift: 6 }, { on: [[151, 596], [106, 598], [66, 562], [46, 515]], w: 5, lift: 3.6 }, { on: [[149, 620], [108, 626], [70, 596], [48, 550]], w: 6.5, lift: 5.6 }, { on: [[142, 650], [108, 656], [78, 632], [60, 590]], w: 5, lift: 4 },
    ], { seed: 3, both: false }); for (const l of [...L, ...R]) Object.assign(l, { strands: 4, deep: 1.25, round: 0.42, twist: 0.5 });
    const seen = [...L, ...R], go = from(G, [180, 2]), waves = [], near = (az, el) => L.near(az, el) || R.near(az, el);
    for (let i = 0; i < 34; i++) for (const r of [0, 1]) {
      const b = (i + 0.5 * r + J(i, 20 + r, 0.5)) / 34 * 360 - 180; let d1 = 0; for (let d = 14; d < 170; d++) { const [az, el] = go(b, d); if (el > line(az) + 1) d1 = d; else if (d > 40) break; } if (d1 < 26) continue;
      const n = Math.max(5, Math.round((d1 - 16) / 7)), ph = 1.4 * Math.sin(b / 33) + J(i, 30, 0.9), k = [], W = 7 * (1 + J(i, 31 + r, 0.8)); for (let j = 0; j <= n; j++) { const t = j / n, d = d1 - (d1 - 16) * t, a = b + (5 + J(i, 32, 4)) * Math.sin(6.2832 * d / 50 + ph) * smoothstep(0, 0.2, t) / Math.max(0.6, Math.sin(d / 57.3)), [az, el] = go(a, d); k.push([az, el, (r ? 1.4 : 3.2) * smoothstep(0, 0.15, t) + 0.4, W * (0.45 + 0.55 * smoothstep(0, 0.2, t)) * Math.max(0.5, Math.min(1, Math.sin(d / 57.3) * 1.15))]); }
      waves.push(lock(G, k, { round: 0.5, strands: 3, deep: 1.2, twist: 0.4, lean: J(i, 34, 0.8), seed: i + 40 * r }));
    }
    lay(o.skin, [...waves.map((w) => { let j = 0; for (let i = 0; i < w.pts.length; i++) { const g = G.at(w.pts[i].slice(0, 3).map((v) => v / 1000)); if (near(g[0], g[1])) j = i; } const pts = w.pts.slice(j); if (j) { pts[0] = [...pts[0].slice(0, 3), 0.6, pts[0][4] * 0.6]; } return { ...w, pts }; }).filter((w) => w.pts.length > 3), ...seen]);
    // the knot in the nape: the hair twisted to a rope and wound in a snail, its end tucked in
    const rope = Array.from({ length: 19 }, (_, i) => { const t = i / 18, g = (200 - 640 * t) / 57.3, q = 25 * (1 - t) ** 0.8 + 1; return [q * Math.cos(g) * 1.12, 2 + q * Math.sin(g), -101 - 21 * t, 12.5 - 2.5 * t].map((v) => v / 1000); });
    return [[limb([[0, 0.002, -0.09, 0.03], [0, 0.002, -0.106, 0.022]]), 0.004], ...hair.plait(rope, { n: 5, turns: 2.6, seed: 8, k: 0.0012 }), [diadem(), 0.0015]];
  },
};

/** The diadem (metres of the head): a tall crescent plate bent round the head, leaning back; a rim with a groove along its edge, an arc over its foot, and in the middle a cord knotted into three loops whose ends run out to both sides. */
function diadem() {
  const T = 0.0075, edge = [[-86, 30], [-86, 75], [-87, 100], [-85, 121], [-79, 142], [-68, 161], [-50, 177], [-28, 186.5], [0, 190], [27, 186.5], [48, 177], [66, 159], [77, 141], [84, 118], [86, 97], [87, 75], [87, 30]].map((p) => p.map((v) => v / 1000)), P = plate(rounded(edge), 0.0015), z0 = (x, y) => 0.0336 - 0.276 * (y - 0.1) - 0.047 * x - 0.0385 * (x / 0.087) ** 2;
  const f = (X, y, z) => { const x = X - 0.005, g = 1 / Math.hypot(1, 0.276, 0.047 + 2 * 0.0385 * x / 0.087 / 0.087), s = (z - z0(x, y)) * g, e = P(x, y), rim = 0.0006 * smoothstep(-0.0095, -0.0085, e) - 0.0005 * Math.exp(-(((e + 0.0105) / 0.0011) ** 2)), arc = Math.hypot(x * 0.9, y - 0.02) - 0.108, d = Math.abs(s) - T / 2 - (s > 0 ? rim + 0.0009 * smoothstep(0.0006, -0.0006, arc) : 0), k = 0.003, m = k - Math.abs(d - e); return m > 0 ? Math.max(d, e) + m * m / (4 * k) - 0.0003 : Math.max(d, e); };
  f.b = [-0.09, 0.02, -0.04, 0.1, 0.196, 0.07]; f.slack = 0.003;
  const on = (x, y, l = 0) => { const X = x / 1000, Y = y / 1000; return [X + 0.005, Y, z0(X, Y) + T / 2 + l / 1000]; }, cord = [], r = 1.35;
  // two thin cords cross four times: three small round loops, the ends hang down straight to both sides
  for (const s of [1, -1]) { const p = []; for (let i = 0; i <= 48; i++) { const t = i / 48, x = -23 + 46 * t, w = Math.min(1, 9 * t, 9 * (1 - t)), y = 143 + s * 7 * w * Math.sign(Math.sin(3 * Math.PI * t)) * Math.abs(Math.sin(3 * Math.PI * t)) ** 0.75 - 0.003 * x * x; p.push([...on(x, y, 0.2 + 0.7 * s * Math.cos(3 * Math.PI * t)), r / 1000]); } cord.push(p); }
  for (const s of [1, -1]) cord.push([[22, 142, r], [34, 136, r], [48, 127, 1.2], [62, 117, 0.9]].map(([x, y, w]) => [...on(s * x, y, 0.1), w / 1000]), [[24, 139, r], [35, 132, 1.2], [47, 124, 0.8]].map(([x, y, w]) => [...on(s * x, y, 0), w / 1000]));
  return add(f, cord.map((p) => [limb(p), 0.0007]));
}

const CAM = photo({ eye: [0.033, 0.572, 2.936], yaw: 0.84, pitch: 5.52, roll: 0.08, focal: 3622.4, size: [728, 1200] });
export const PHOTOS = [{ file: PERSON.photos[0].file, cam: CAM, crop: [20, 10, 710, 1200] }];
export const SOCLE = () => socleMesh(SPECS[65].socle || { h: 0.176, w: 0.236, plinth: 0.256, cap: 0.776, waist: 0.54 });
const OUTLINE = [[300, 380], [288, 400], [262, 424], [228, 430], [205, 452], [165, 480], [130, 515], [100, 552], [85, 585], [58, 608], [42, 640], [36, 690], [44, 725], [72, 752], [104, 788], [140, 822], [180, 852], [204, 885], [235, 915], [268, 945], [300, 957], [420, 963], [490, 952], [532, 926], [572, 888], [602, 852], [616, 836], [656, 806], [684, 774], [686, 735], [692, 655], [690, 612], [672, 578], [658, 545], [656, 505], [636, 484], [600, 464], [565, 452], [540, 438], [500, 414], [482, 396], [474, 340]];

export function build({ parts = null } = {}) {
  const on = (n) => !parts || parts.includes(n), o = person(PERSON, { level: 4 }), pit = [-0.003, 0.366, 0.02], seat = seatFrom(CAM, bareLens(o.cams[0], PERSON.photos[0].zoom), { z: -0.02 }), s = seat.k * 1000, look = (yaw, pitch) => M3.mul(M3.rotY(yaw), M3.rotX(-pitch));
  const T = torso({ pit, s, wide: 0.18, male: 0, neck: 0.047, raise: [-0.022, 0] }), L = breast([0.1, 0.236, 0.051], look(12, -4), 0.053 * s), Q = breast([-0.075, 0.24, 0.05], look(-12, -4), 0.051 * s);
  const arm = (d, x, w, top = 0.36) => limb([[0.165 * d, top, -0.04, 0.055], [x * d, 0.29, -0.03, w], [x * d, 0.2, -0.02, w + 0.006], [(x - 0.035) * d, 0.1, -0.01, w], [0.09 * d, 0.03, 0, 0.07]]);
  let body = add(T.field, [[L.field, 0.048], [Q.field, 0.048], [limb([[0.04, 0.41, -0.04, 0.026], [0.108, 0.352, -0.035, 0.03], [0.165, 0.333, -0.04, 0.042]]), 0.03], [arm(1, 0.197, 0.066, 0.326), 0.03], [arm(-1, 0.192, 0.069), 0.03]]); body = add(body, nipple(body, L.tip, L.out, 1));
  const inner = silhouette(CAM, OUTLINE.map(([x, y]) => (y < 470 ? [x + (x < 370 ? -26 : 26), y - 18] : [x, y])), [0, 0.2, 0]), cut = (f, d, k) => intersect(intersect(intersect(f, offset(inner, -d), k), sideCut([[0.085, -0.01], [0.125, 0.05], [0.165, 0.14], [0.185, 0.25], [0.175, 0.36], [0.16, 0.5], [0.16, 1], [-0.25, 1], [-0.2, 0.5], [-0.15, 0.38], [-0.135, 0.25], [-0.12, 0.1], [-0.085, -0.01]], d), k), planCut(0.285, 0.2, -0.01), k), flesh = cut(body, 0.008, 0.03);
  // plain clay under the mantle: both arms, the belly, the shoulders behind
  const heap = cut(union(0.05, offset(body, 0.004), ellipsoid([0.0, 0.11, 0.015], [0.24, 0.12, 0.1]), arm(1, 0.2, 0.07), arm(-1, 0.195, 0.073)), 0.008, 0.045);
  const base = wrap(heap, { axis: [[0, 0.42, -0.02], [0, 0.25, -0.02], [0, -0.02, 0]], reach: 0.45, cell: 0.007, soft: 3 });
  const cloth = mantle(base, {
    photo: CAM, step: 0.003, half: 0.0045, belly: 0.2, close: 0.004, spread: 0.05, against: flesh, clear: 0.002, sleek: 12,
    top: [...[[200, 500], [206, 545], [213, 590], [222, 640], [236, 686], [260, 722], [292, 747], [332, 766], [376, 778], [420, 780], [464, 770], [508, 750], [546, 722], [576, 690], [600, 650], [620, 606], [631, 565], [630, 528]], { t: 88, y: 0.372 }, { t: 125, y: 0.395 }, { t: 160, y: 0.402 }, { t: 200, y: 0.402 }, { t: 235, y: 0.395 }, { t: 266, y: 0.375 }],
    bottom: [{ t: 0, y: 0 }, { t: 90, y: 0 }, { t: 180, y: 0 }, { t: 270, y: 0 }], hem: { top: { r: 0.0032, turn: 70 } },
    lines: [
      // the long folds that come down from her right shoulder and swing over to the left hip
      { lap: [[104, 560], [108, 610], [120, 662], [143, 720], [170, 782], [200, 838], [232, 876], [272, 906], [312, 931], [352, 947], [392, 957]], h: [0.012, 0.02, 0.024, 0.024, 0.022, 0.014], ends: 0.02, up: [1, -0.4] },
      { lap: [[128, 535], [130, 590], [146, 645], [176, 706], [212, 768], [250, 818], [296, 854], [350, 884], [410, 905], [470, 908]], h: [0.012, 0.022, 0.026, 0.024, 0.018, 0.006], ends: 0.02, up: [1, -0.4] },
      { lap: [[176, 600], [190, 655], [214, 706], [242, 750], [272, 792], [304, 828], [340, 858], [378, 880], [416, 889], [466, 884], [520, 873], [566, 861], [606, 846]], h: [0.004, 0.016, 0.022, 0.028, 0.03, 0.026, 0.018], ends: 0.02 },
      { lap: [[232, 716], [262, 746], [302, 777], [346, 806], [398, 830], [450, 847], [504, 854], [556, 855], [600, 846], [630, 832]], h: [0.008, 0.018, 0.024, 0.028, 0.026, 0.014], ends: 0.02 },
      // what comes over her left arm: a broad roll from the shoulder under the breast, the deep hollow below it, the next one
      { lap: [[400, 806], [440, 806], [490, 794], [540, 776], [586, 750], [630, 716], [668, 682], [692, 658]], h: [0.004, 0.018, 0.03, 0.036, 0.034, 0.024], ends: 0.02 },
      { lap: [[500, 814], [560, 817], [616, 806], [660, 784], [688, 760]], h: [0.004, 0.02, 0.026, 0.018], ends: 0.02 },
      { ridge: [[650, 530], [654, 575], [648, 625], [630, 675], [604, 716]], h: 0.012, w: 0.012 },
      { dart: [[540, 800], [566, 792], [592, 772]], h: 0.016, w: 0.014 }, { ridge: [[636, 740], [664, 716], [686, 700]], h: 0.012, w: 0.014 }, { ridge: [[668, 600], [676, 640], [668, 672]], h: 0.01, w: 0.014 },
      { ridge: [[640, 548], [634, 600], [616, 652], [588, 698], [552, 736]], h: 0.01, w: 0.014 },
      // the sleeve of cloth on her right arm, the under edge
      { lap: [[78, 610], [80, 655], [92, 702], [116, 752], [142, 790]], h: [0.006, 0.014, 0.014, 0.004], up: [1, 0], ends: 0.02 },
      { lap: [[50, 734], [104, 782], [160, 822], [206, 852], [246, 884]], h: [0.012, 0.022, 0.022, 0.006], ends: 0.015 },
      { lap: [[190, 872], [226, 893], [262, 920], [296, 946]], h: [0.01, 0.016, 0.01], ends: 0.015 }, { ridge: [[400, 936], [460, 924], [516, 900], [556, 874]], h: 0.012, w: 0.013 }, { dart: [[330, 900], [390, 922], [450, 916]], h: 0.007, w: 0.012 },
      { ridge: [[160, 560], [166, 625], [190, 690], [226, 745]], h: 0.008, w: 0.014 }, { ridge: [[236, 780], [276, 826], [330, 866]], h: 0.007, w: 0.012 }, { ridge: [[60, 650], [66, 700], [90, 742]], h: 0.007, w: 0.013 }, { dart: [[150, 760], [180, 815], [214, 856]], h: 0.008, w: 0.01 },
      // round the arms, where no photograph looks: long falls from the shoulders, the stuff gathered under them
      { lap: [{ t: 64, y: 0.36 }, { t: 73, y: 0.27 }, { t: 66, y: 0.17 }], h: [0.004, 0.011, 0.008], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 86, y: 0.375 }, { t: 97, y: 0.28 }, { t: 88, y: 0.16 }], h: [0.007, 0.014, 0.01], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 112, y: 0.37 }, { t: 118, y: 0.27 }, { t: 106, y: 0.14 }], h: [0.006, 0.012, 0.009], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 68, y: 0.125 }, { t: 90, y: 0.09 }, { t: 116, y: 0.085 }], h: [0.006, 0.013, 0.008], ends: 0.03 },
      { lap: [{ t: 292, y: 0.35 }, { t: 284, y: 0.26 }, { t: 292, y: 0.16 }], h: [0.005, 0.012, 0.008], ends: 0.04, up: [1, 0] }, { lap: [{ t: 268, y: 0.36 }, { t: 260, y: 0.27 }, { t: 270, y: 0.15 }], h: [0.007, 0.014, 0.01], ends: 0.04, up: [1, 0] }, { lap: [{ t: 292, y: 0.125 }, { t: 270, y: 0.09 }, { t: 244, y: 0.085 }], h: [0.006, 0.013, 0.008], ends: 0.03 },
    ],
  });
  // the shift under the breasts: an embroidered border in low relief, bundles of three curved stalks that lean now one way, now the other, dots drilled between them, a double cord under it, and small gathers below
  const TOP = [[236, 706], [260, 703], [290, 702], [330, 705], [370, 703], [410, 706], [450, 712], [490, 720], [530, 718], [556, 706], [580, 690]], LOW = [[236, 728], [280, 732], [310, 737], [345, 735], [375, 731], [410, 735], [450, 742], [490, 748], [520, 743], [548, 727], [580, 712]], of = (l, x) => { let i = 1; while (i < l.length - 1 && x > l[i][0]) i++; const [p, q] = [l[i - 1], l[i]]; return p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); };
  const belly = union(0.05, flesh, ellipsoid([0.012, 0.155, 0.0], [0.17, 0.075, 0.099])), shift = intersect(offset(belly, 0.0035), silhouette(CAM, [...TOP, [600, 830], [220, 830]], [0, 0.2, 0.1], 0, { round: 0 }), 0.002), border = intersect(offset(belly, 0.0062), silhouette(CAM, [...TOP, ...LOW.slice().reverse()], [0, 0.2, 0.1], 0, { round: 0 }), 0.002), under = add(shift, [[border, 0.002]]);
  const thread = (l, r, up = 0.0004) => { const p = l.map(([x, y]) => CAM.onto(under, x, y, up)); return p.every(Boolean) ? [[limb(p.map((q) => [...q, r])), 0.0008]] : []; }, vine = [], span = (l, d) => Array.from({ length: 23 }, (_, i) => [244 + i * 14.4, of(l, 244 + i * 14.4) + d]); const dots = []; vine.push(...thread(span(LOW, -1), 0.0015), ...thread(span(LOW, -5), 0.0011));
  for (let i = 0; i < 10; i++) { const x0 = 250 + 30 * i, u = i % 2 ? 1 : -1, y = (x, t) => of(TOP, x) + 3 + (of(LOW, x) - of(TOP, x) - 11) * t;
    for (const k of [0, 1, 2]) vine.push(...thread([0, 0.25, 0.5, 0.75, 1].map((t) => { const x = x0 + 3 + k * 2.5 + (22 - 5 * k) * t; return [x, y(x, (u > 0 ? 1 - t : t) * (1 - 0.18 * k)) + u * 3.4 * Math.sin(Math.PI * 2 * t)]; }), 0.00125));
    for (const [a, b] of [[7, u > 0 ? 0.15 : 0.85], [14, u > 0 ? 0.1 : 0.95], [24, u > 0 ? 0.9 : 0.15]]) { const p = CAM.onto(under, x0 + a, y(x0 + a, b)); if (p) dots.push(limb([[p[0], p[1], p[2] + 0.001, 0.0019], [p[0], p[1], p[2] - 0.004, 0.0012]])); } }
  // the mouth of the fold on her left arm, stopped a little under the cloth round it
  const plug = limb([[0.2512, 0.266, 0.0085, 0.008], [0.2498, 0.2575, 0.0148, 0.0102], [0.2482, 0.249, 0.022, 0.0102], [0.2488, 0.2435, 0.0275, 0.0078]]);
  // rolls of clay behind the free edge of the mantle, so that it does not gape
  const fill = (l) => limb(l.map(([x, y, r]) => { const p = CAM.onto(heap, x, y, -0.7 * r); return p && [...p, r]; }).filter(Boolean)), ground = union(0.004, offset(heap, -0.004), under, fill([[634, 512, 0.012], [634, 540, 0.014], [629, 575, 0.014], [618, 618, 0.012]]), fill([[196, 505, 0.012], [202, 550, 0.013], [210, 600, 0.013], [222, 650, 0.011]]), fill([[232, 446, 0.014], [222, 478, 0.014], [228, 512, 0.014], [226, 548, 0.012]]), plug);
  let f = add(ground, [...[[318, 330], [346, 350], [372, 372], [398, 402], [430, 428], [458, 452], [486, 474]].map(([a, b], i) => [crease(ground, CAM, [[a, 744, 3, -0.6], [(a + b) / 2, 760, 3.6, 0.6], [b, 782, 3, -0.6]], { seed: i }), 0.004]), ...vine]); f = add(carve(f, dots.map((d) => [d, 0.0005])), [[cloth.field, 0.002]]);
  const back = add(backCloth(heap, { z: -0.045, lift: 0.02, top: 0.412, wide: 0.075, amp: 0.015, seed: 3 }), [[limb([[-0.17, 0.375, -0.05, 0.012], [-0.12, 0.4, -0.085, 0.014], [-0.05, 0.413, -0.11, 0.014], [0.03, 0.414, -0.112, 0.014], [0.11, 0.402, -0.09, 0.014], [0.17, 0.375, -0.05, 0.012]]), 0.01]]);
  f = intersect(union(0.006, f, back), silhouette(CAM, OUTLINE, [0, 0.2, 0], -0.005), 0.005); f = intersect(f, bowl({ a: 0.125, b: 0.1, up: 0.16, wide: 0.38, deep: 0.26 }), 0.015);
  // the black slits between a free edge and what lies under it, too narrow for a chisel, are stopped
  const open = f; f = union(0.0006, f, ...mortar(f, [[0.13, 0.2, -0.12, 0.27, 0.42, 0.12], [-0.21, 0.22, -0.12, -0.08, 0.43, 0.14]], { r: 0.0055, cell: 0.0025, sink: 0.003 }));
  if (!on('head')) return worked(f);
  const head = headClay(o, { ...seat, neck: neckOn(pit, seat.k) }), at = (x, y, z) => { const r = CAM.ray(x, y); return V.mad(r.o, r.d, (z - r.o[2]) / r.d[2]); }, bed = add(open, [[head.field, 0.004]]), lie = (x, y, up, z = -0.03) => CAM.onto(bed, x, y, up) || at(x, y, z);
  // the locks: from the knot in the nape forward over the right shoulder on the breast, and behind the neck down on the left shoulder
  const fall = (root, l) => [[...head.to(root.slice(0, 3)), root[3]], ...l.map(([x, y, r, z]) => [...(z === undefined ? lie(x, y, r * 0.35) : at(x, y, z)), r])], O = (l, q) => hair.tress(l, q);
  f = add(f, [
    ...O(fall([-38, -48, -88, 0.02], [[390, 384, 0.02, -0.126], [360, 402, 0.02, -0.124], [326, 411, 0.02, -0.112], [290, 420, 0.0195, -0.082], [268, 430, 0.0185, -0.05], [248, 442, 0.018], [232, 462, 0.0165], [240, 492, 0.014], [256, 516, 0.011], [250, 538, 0.007]]), { locks: 5, strands: 3, fan: 2.3, face: V.norm([-0.3, 0.3, 0.9]), wave: 1, waves: 3, loose: 2, seed: 1, wide: 0.46 }),
    ...O(fall([-30, -46, -96, 0.018], [[380, 392, 0.018, -0.13], [350, 412, 0.018, -0.126], [316, 420, 0.018, -0.108], [276, 430, 0.0175, -0.08], [240, 440, 0.017, -0.048], [218, 454, 0.0165], [203, 480, 0.015], [212, 514, 0.013], [208, 540, 0.01], [224, 562, 0.006]]), { locks: 5, strands: 3, fan: 2.3, face: V.norm([-0.4, 0.3, 0.85]), wave: 1, waves: 2.8, loose: 2, seed: 2, wide: 0.48 }),
    // seen from behind: the same fall of hair from the knot over the edge of the mantle
    ...hair.plait(fall([-34, -40, -100, 0.022], [[390, 382, 0.023, -0.128], [360, 401, 0.0225, -0.126], [326, 410, 0.0215, -0.114], [292, 420, 0.02, -0.084], [268, 430, 0.017, -0.055]]), { n: 6, turns: 0.7, seed: 4 }),
    ...O(fall([36, -44, -92, 0.02], [[474, 352, 0.02, -0.075], [485, 388, 0.019, -0.07], [494, 420, 0.018, -0.06], [518, 432, 0.017, -0.045], [540, 456, 0.014, -0.03]]), { locks: 5, strands: 3, fan: 2.3, face: V.norm([0.5, 0.2, 0.85]), wave: 0.6, waves: 1.6, seed: 3, wide: 0.5 }),
  ]);
  const a = add(union(0.014, head.field, flesh), [[worked(f), 0.004]]); a.head = head; return a;
}
export const CLOSED = true, BOUNDS = [-0.33, -0.01, -0.21, 0.33, 0.78, 0.22], FINE = 0.4;
/** For the packer (bust.mjs --recipe): `floor` half the width of what the bust stands on, shares of the head, regions of the breast. */
export const RECIPE = { title: 'Женщина в диадеме, Юлия Домна (ЛС-42), бюст', floor: 0.09, regions: { hair: 5000, fringe: 2100, more: [{ name: 'border', box: [-0.1, 0.17, 0.03, 0.18, 0.235, 0.17], tris: { near: 2200, lite: 900, mid: 160 } }] } };
