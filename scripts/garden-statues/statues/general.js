/** ЛС-53, «Римский полководец» (Summer Garden; JULIO CESARE cut into his socle): a lean broad-jawed man in a wreath of large leaves, a paludamentum pinned on his left shoulder with a round brooch, a corselet with straps. Photographs of the museum. */
import { bareLens, hair, headClay, neckOn, neckStrokes, person, seatFrom, shape } from '../lib/head/index.js';
import { V, add, backCloth, bowl, carve, crease, ellipsoid, furrow, intersect, limb, offset, planCut, sideCut, silhouette, socleMesh, torso, trim, tube, union, worked } from '../lib/bust.js';
import { mantle, wrap } from '../lib/mantle.js';
import { photo } from '../lib/photo.js';
import { SPECS } from '../../../src/cities/spb/landmarks/summer-garden/specs.js';

export const PERSON = {
  before: (M) => shape(M, { nose: 1.14, jaw: 1.05 }),
  photos: [{
    file: 'ls53-rimskiy-polkovodec/mainfoto_04.jpg', zoom: [250, 45, 4], box: [-20, -40, 1120, 1320], sigma: 2.4, under: 9,
    pose: { yaw: -45, pitch: -2, roll: -2, s: 4.2, x: 570, y: 760, dist: 2900 },
    marks: {
      'e1.0~': [780, 747], 'e1.8~': [672, 751], 'n5.0': [994, 916, 4], 'n6.0': [948, 958, 6], 'k2~': [826, 928], 'k3~': [840, 954], 'm1.5~': [785, 1025], 'm1.0': [914, 1039, 5], 'm1.5': [954, 1036, 4], 'm3.10': [908, 1082, 5],
      'g7.10': [880, 1242, 8], '@-73,-33,1': [310, 1002, 12], '@-75,28,-5': [246, 770, 20],
    },
    lines: {
      'e1.1-7~': [[780, 747], [770, 727], [757, 714], [732, 704], [710, 708], [691, 724], [672, 751]], 'e1.9-15~': [[672, 751], [692, 762], [715, 766], [740, 766], [762, 762], [780, 747]], 'e1.2-6': [[952, 725], [975, 714], [992, 718], [999, 730]],
      'e4.2-6~': [[768, 708], [750, 690], [730, 681], [706, 685], [676, 706]], 'e5.2-7~': [[890, 704], [838, 700], [794, 684], [750, 667], [706, 662], [654, 680], [610, 728]],
      'm1.1-4~': [[900, 1038], [868, 1037], [830, 1033], [786, 1025]], 'm3.6-9~': [[798, 1042], [840, 1062], [870, 1076], [906, 1082]], 'g8.7-9~': [[430, 1165], [470, 1204], [530, 1232], [640, 1250]], 'g9.6~': [[370, 1075], [398, 1125], [430, 1165]],
    },
    outline: { head: [[[1010, 480], [1007, 525], [996, 565], [1000, 595], [1012, 630], [1020, 670], [1012, 710], [1002, 740]]], jaw: [[[950, 1130], [947, 1180], [932, 1205], [905, 1228], [850, 1250]], [[600, 1245], [530, 1232], [460, 1198], [410, 1140], [370, 1075], [350, 1020]]], hair: [[[75, 560], [85, 480], [120, 380], [180, 300], [250, 220], [310, 180], [380, 160], [460, 137], [560, 137], [680, 158], [780, 196], [870, 250], [940, 320], [978, 390]], [[100, 980], [160, 1050], [210, 1100]]] },
  }, {
    file: 'ls53-rimskiy-polkovodec/foto_1_03.jpg', zoom: [135, 65, 12], box: [-560, -660, 1100, 1330], sigma: 5,
    pose: { yaw: -18, pitch: -12, roll: 3, s: 7, x: 430, y: 490, dist: 2600 },
    marks: { 'e1.0~': [386, 370], 'e1.8~': [168, 390], 'e1.0': [706, 394], 'e1.8': [890, 408], 'n5.0': [606, 566, 8], 'k2~': [478, 572], 'k2': [726, 572], 'k3~': [486, 640], 'k3': [724, 632], 'm1.5~': [400, 775], 'm1.5': [780, 776], 'm1.0': [608, 752], 'm3.10': [606, 838, 7], 'e5.0~': [508, 356, 9], 'e5.0': [650, 368, 9], '@73,-33,1': [950, 812, 14] },
    lines: {
      'e1.1-7~': [[386, 368], [350, 330], [310, 306], [260, 305], [212, 332], [186, 366], [168, 390]], 'e1.9-15~': [[168, 392], [220, 410], [290, 415], [350, 400], [386, 372]], 'e1.1-7': [[706, 394], [740, 352], [780, 332], [825, 336], [860, 360], [890, 406]], 'e1.9-15': [[890, 410], [860, 430], [810, 440], [760, 434], [706, 398]],
      'e4.2-6~': [[372, 322], [330, 286], [275, 268], [232, 280], [195, 312]], 'e5.2-7~': [[520, 266], [474, 246], [430, 232], [360, 226], [290, 230], [220, 248], [165, 288]], 'e5.2-7': [[608, 266], [640, 248], [690, 230], [740, 224], [800, 230], [850, 248], [902, 292]],
      'm1.1-4~': [[596, 753], [540, 753], [470, 765], [402, 775]], 'm1.1-4': [[620, 750], [670, 752], [722, 765], [778, 777]], 'm3.6-9~': [[420, 800], [480, 825], [540, 838], [598, 839]], 'm3.6-9': [[612, 838], [670, 834], [722, 820], [768, 796]],
    },
    under: 8,
    outline: { hair: [[[430, -305], [523, -325], [610, -305]]], jaw: [[[943, 386], [969, 506], [948, 643], [926, 763], [917, 883], [886, 1020], [831, 1106], [746, 1178], [643, 1221], [489, 1243], [351, 1217], [214, 1166], [111, 1114], [9, 1029]]] },
  }],
  part: 1, lips: { up: 1.2, low: 2.4, back: 1.2, full: 0.7 },
  strokes: [
    // the bony ledge of the brow, the deep hollow under its inner half, the frown and two lines over the root of the nose
    { photo: 1, on: [[540, 262], [512, 206], [474, 166], [424, 146], [360, 146], [290, 162], [220, 202], [165, 258]], h: 2.8, w: 9, ends: [0.1, 0.4], fold: 'brow' }, { photo: 1, on: [[592, 262], [616, 206], [650, 166], [696, 146], [748, 144], [804, 158], [862, 200], [906, 262]], h: 2.8, w: 9, ends: [0.1, 0.4], fold: 'brow' },
    { photo: 1, on: [[504, 330], [478, 268], [430, 242], [366, 238], [296, 246]], h: -2, w: 7, ends: [0.2, 0.4], fold: 'pit' }, { photo: 1, on: [[640, 336], [662, 270], [698, 246], [750, 238], [808, 248]], h: -2, w: 7, ends: [0.2, 0.4], fold: 'pit' },
    { on: [[890, 570], [897, 615], [906, 665]], h: -1.4, w: 3, ends: [0.3, 0.3], fold: 'brow' }, { photo: 1, on: [[588, 100], [584, 140], [592, 185]], h: -1.1, w: 3, ends: [0.3, 0.3], fold: 'brow' },
    { photo: 1, on: [[470, 66], [530, 88], [600, 90], [660, 72]], h: -0.9, w: 2.6, ends: [0.3, 0.3], fold: 'f' }, { photo: 1, on: [[480, 28], [540, 44], [610, 46], [670, 30]], h: -0.6, w: 2.6, ends: [0.3, 0.3], fold: 'f' },
    // the square back of the nose, cheek bones and the hollow under them, mouth, chin
    { photo: 1, on: [[553, 262], [564, 350], [576, 450], [586, 535]], h: 0.7, w: 4.4, ends: [0.2, 0.1], fold: 'n' }, { photo: 1, on: [[594, 262], [612, 350], [628, 450], [640, 535]], h: 0.7, w: 4.4, ends: [0.2, 0.1], fold: 'n' },
    { photo: 1, on: [[190, 505], [255, 530], [330, 545]], h: 2, w: 12, ends: [0, 0], fold: 'cheek' }, { photo: 1, on: [[830, 520], [890, 498]], h: 1.8, w: 11, ends: [0, 0], fold: 'cheek' }, { photo: 1, on: [[235, 740], [290, 850], [330, 950]], h: -1.6, w: 17, ends: [0, 0], fold: 'cheek' }, { photo: 1, on: [[846, 740], [838, 850], [810, 950]], h: -1.5, w: 15, ends: [0, 0], fold: 'cheek' },
    { photo: 1, on: [[470, 590], [446, 650], [418, 715]], h: -0.8, w: 3.6, lip: 0.9, over: 1, ends: [0.25, 0.6], fold: 'nl' }, { photo: 1, on: [[735, 590], [766, 650], [792, 715]], h: -0.8, w: 3.6, lip: 0.9, over: -1, ends: [0.25, 0.6], fold: 'nl' },
    { photo: 1, on: [[500, 892], [606, 908], [700, 890]], h: -2, w: 5.5, ends: [0.4, 0.4], fold: 'm' }, { photo: 1, on: [[540, 1030], [620, 1045], [690, 1025]], h: 2.2, w: 13, ends: [0, 0], fold: 'm' },
    ...neckStrokes({ k: 1, r: 1, apple: 0.7 })],
  drill: [{ head: 'nostril' }],
  hair(o) {
    const { V, limb, aim, curve, drawn, free, from, hash, lay, leaf, lineOf, lock, mass, reach } = hair, J = (i, k, a) => (hash(i, k, 53) - 0.5) * a, out = [], C0 = [0, 20, -12];
    const lineOf0 = lineOf(o, [[880, 330], [800, 372], [700, 392], [612, 430], [560, 506], [520, 578], [482, 650], [446, 720], [420, 790], [402, 870]], { rest: [[90, -12], [100, -30], [114, -48], [140, -58], [180, -60]], other: { photo: 1, on: [[523, -225], [660, -163], [763, -94], [831, -9], [883, 94], [917, 197], [926, 369]] } }), left = curve([[36, 0], [50, 0], [60, -4], [70, -18], [78, -27], [86, -20], [94, -13], [104, -30]]), line = (az) => lineOf0(az) + (az > 40 && az < 100 ? Math.min(1, (az - 40) / 12, (100 - az) / 5) * (left(az) - lineOf0(az)) : 0);
    const G = mass(o.skin, o.G, line, reach(o, 0, { rest: 9, share: 0.7, least: 3, most: 24 }), 9, 1), to = aim(o, 0, { line, G, below: 16 }), to1 = aim(o, 1, { line, G, below: 16 });
    // combed from the crown to all sides in long soft strands, few and broad
    const go = from(G, [170, 58]), end = (b) => { for (let d = 10; d < 170; d++) { const [az, el] = go(b, d); if (el < line(az) - 1) return d; } return 170; }, comb = [];
    for (let i = 0; i < 46; i++) for (const r of [0, 1, 2]) { const b = (i + 0.33 * r + J(i, r, 0.7)) / 46 * 360, E = end(b), a = r === 0 ? 0 : E * (0.26 * r + J(i, 5 + r, 0.12)), e = Math.min(E, a + E * (0.62 + J(i, 8 + r, 0.3))), ph = 1.3 * Math.sin(b / 34) + J(i, 11, 1), K = []; if (e - a < 14) continue; for (let j = 0; j <= 8; j++) { const t = j / 8, d = e - (e - a) * t, s = b + (5 + J(i, 14, 4)) * Math.sin(d / 13 + ph) / Math.max(0.35, Math.sin(d / 57.3)), [az, el] = go(s, Math.max(3, d)); K.push([az, Math.max(el, line(az) - 1.5), (1.6 + J(i, 17 + r, 1.2)) * (0.5 + 0.5 * Math.min(1, 3 * t)), (6.6 + J(i, 20 + r, 3)) * Math.min(1, 0.3 + 2.2 * t, 0.35 + d / 40)]); } comb.push(lock(G, K, { round: 0.42, strands: 3, deep: 1.1, twist: 0.35, lean: J(i, 23 + r, 1.2), seed: i * 3 + r })); }
    // the thin wisps at the forehead, the hooks at the temples and before the ears, what lies on the neck behind the ear
    const wisps = []; for (let i = 0; i < 26; i++) { const az = -52 + 104 * (i + J(i, 30, 0.7)) / 25; if (az > 38) continue; const h = line(az), s = J(i, 31, 9) - 0.06 * az; wisps.push(lock(G, [[az + s, h - 1.5 + J(i, 32, 2.4), 0.3, 0.8], [az + s * 0.5, h + 3, 0.7, 2.4], [az, h + 9, 0.9, 3.2], [az - s * 0.6, h + 17, 0.9, 3.6]], { round: 0.35, strands: 2, deep: 0.6, lean: J(i, 33, 1.4), seed: 300 + i })); }
    const side = drawn(G, to, [{ on: [[474, 684], [468, 640], [446, 604], [412, 586], [370, 590]], w: 4.4, lift: 2.6 }, { on: [[446, 700], [436, 652], [408, 622], [372, 616]], w: 4, lift: 3 }, { on: [[414, 770], [412, 722], [388, 686], [352, 670]], w: 5, lift: 3.4 }, { on: [[400, 826], [384, 770], [350, 732], [320, 720]], w: 4.6, lift: 3 }, { on: [[402, 904], [372, 862], [336, 830], [300, 822]], w: 4.4, lift: 2.6 }, { on: [[560, 520], [536, 494], [500, 470], [460, 470]], w: 4, lift: 1.8 }], { both: true, seed: 4 });
    const nape = drawn(G, to, [{ on: [[268, 1150], [232, 1096], [196, 1046], [150, 1000]], w: 5, lift: 3 }, { on: [[240, 1130], [200, 1080], [156, 1036], [116, 990]], w: 5, lift: 3.6 }, { on: [[280, 1100], [246, 1040], [206, 980], [180, 930]], w: 4.6, lift: 3 }], { both: true, seed: 9 });
    lay(o.skin, [...comb, ...wisps, ...nape, ...side], { blend: 0.8 });
    // the wreath: large leaves, those of the photographs one by one. A place seen in both pictures is where the two lines of sight meet
    const sight = (k, x, y) => { const a = free(o, k, 120)(x, y).p, b = free(o, k, -120)(x, y).p; return [a, V.norm(V.sub(b, a))]; }, meet = (p, q) => { const [a, d] = sight(0, ...p), [b, e] = sight(1, ...q), w = V.sub(a, b), k = V.dot(d, e), m = V.dot(d, w), n = V.dot(e, w), D = 1 - k * k, t = (k * n - m) / D, u = (n - k * m) / D; return V.lerp(V.mad(a, d, t), V.mad(b, e, u), 0.5); };
    const look = (p) => V.norm(V.sub(p, C0)), up = (p) => V.norm([p[0] - C0[0], 0.1 * (p[1] - C0[1]), p[2] - C0[2]]), on = (k, x, y, l) => { const q = (k ? to1 : to)(x, y, l); return q && q.p; }, put = (pts, w, { to: face = look, ...q } = {}) => { const l = pts.filter(Boolean); if (l.length < 3) return; const e = l.length - 1, a = l[e], m = (t) => [...V.mul(V.lerp(a, l[e - 1], t), 0.001), 0.0031 + 0.0008 * t]; out.push([leaf(l, face, w * 1.22, { bent: true, thick: 5.4, rib: 1.3, seed: Math.round(l[0][0] * 7), ...q }), 0.002], [limb([m(0), m(0.35), m(0.8)]), 0.003]); };
    put([on(0, 520, 330, 6), on(0, 610, 250, 14), on(0, 690, 200, 24), meet([775, 36], [411, -600])], 20, { turn: -6, to: up, thick: 5.8 });
    put([on(0, 545, 325, 10), on(0, 640, 300, 15), on(0, 750, 270, 18), meet([880, 250], [509, -377])], 18, { turn: 8, to: (p) => V.norm(V.add(look(p), up(p))) });
    put([on(0, 270, 565, 8), on(0, 360, 490, 13), on(0, 460, 420, 14), on(0, 582, 325, 10)], 18.5, { turn: 6 });
    put([on(0, 95, 775, 8), on(0, 170, 730, 13), on(0, 260, 690, 15), on(0, 372, 622, 9)], 19, { turn: 4 });
    put([on(0, 165, 620, 6), on(0, 185, 530, 12), on(0, 214, 432, 14)], 9, { turn: 40 });
    put([on(1, 820, -50, 5), on(1, 760, -150, 11), on(1, 690, -260, 16), meet([850, 150], [560, -471])], 17, { turn: -10, thick: 6, to: up });
    put([on(1, 880, -40, 3), on(1, 830, -170, 10), on(1, 740, -330, 18), meet([885, 76], [643, -540])], 18, { turn: 14, thick: 6, to: up });
    // behind and under his right ear, and three on his left in front of the ear
    put([on(0, 60, 770, 10), on(0, 110, 830, 12), on(0, 190, 872, 9)], 14, { turn: -14 }); put([on(0, 40, 850, 8), on(0, 92, 912, 13), on(0, 150, 980, 12)], 13, { turn: 10 }); put([on(0, 60, 650, 12), on(0, 48, 710, 14), on(0, 40, 770, 12)], 11, { turn: 24 });
    const at = (az, el, l) => { const z = V.mul(G.on(az, el), 1000); return V.mad(z, look(z), l); };
    put([at(92, 4, 5), at(84, 22, 9), at(74, 38, 10), at(61, 51, 9)], 15, { turn: -8 }); put([at(110, -10, 5), at(101, 6, 9), at(91, 21, 11), at(80, 32, 10)], 13.5, { turn: 10 });
    // clay under those on his left, so that no black gap stands between them and the hair
    out.push([limb([[112, -12], [102, 0], [92, 11], [80, 25], [68, 38], [54, 50], [38, 60]].map(([az, el]) => [...V.mul(at(az, el, 1.5), 0.001), 0.0072])), 0.004]);
    // round the back no photograph shows them: the branches go on under the crown and meet low, leaves by turns up and down, none like its neighbour
    const way = curve([[60, 30], [80, 16], [100, 4], [130, -14], [180, -24]]);
    for (const sd of [1, -1]) for (let i = 0; i < 6; i++) { const a = (sd > 0 ? 100 : 108) + 14.5 * i + J(i, 60 + sd, 7), q = i % 2 ? 1 : -1, L = 26 + J(i, 62 + sd, 7), e = way(a) + q * 3, g = q * (11 + J(i, 64 + sd, 9)), P = [0, 0.5, 1].map((t) => { const az = a - L * t, z = V.mul(G.on(sd * az, e + (way(az) - way(a)) + g * t), 1000); return V.mad(z, look(z), [7, 12, q > 0 ? 15 : 11][Math.round(t * 2)]); }); put(P, 13.5 + J(i, 66 + sd, 5), { turn: q * 14 }); }
    return out;
  },
};

/** The museum photograph; the camera from the corners of the socle (camera.mjs, 1.3 px), y = 0 on its top. */
const CAM = photo({ eye: [0.037, 0.563, 2.924], yaw: 0.46, pitch: 5.38, roll: 0.05, focal: 3030.7, size: [836, 1200] });
export const PHOTOS = [{ file: PERSON.photos[0].file, cam: CAM, crop: [70, 30, 780, 1180] }];
export const SOCLE = () => socleMesh(SPECS[72].socle);
const OUTLINE = [[300, 415], [240, 427], [215, 440], [198, 460], [175, 500], [147, 550], [120, 588], [108, 612], [96, 645], [92, 680], [97, 706], [120, 740], [150, 770], [180, 795], [205, 811], [238, 834], [254, 856], [270, 880], [292, 889], [340, 895], [400, 897], [450, 897], [500, 892], [538, 880], [570, 852], [610, 815], [645, 781], [663, 762], [666, 748], [712, 722], [732, 700], [743, 670], [757, 634], [746, 600], [726, 560], [702, 516], [690, 500], [664, 466], [638, 424], [612, 404], [588, 390], [540, 379], [490, 374], [462, 376], [458, 320], [326, 320], [318, 404]];

/** A pixel that misses the clay by a little is moved in towards the middle of the breast. */
const inside = (f, [x, y, ...q]) => { for (let i = 0; i < 40; i++) { const u = x + (410 - x) * i / 80, v = y + (640 - y) * i / 80; if (CAM.onto(f, u, v)) return [u, v, ...q]; } return [x, y, ...q]; };

/** Head, breast, corselet and cloth. */
export function build({ parts = null } = {}) {
  const on = (n) => !parts || parts.includes(n), o = person(PERSON, { level: 4 }), pit = [-0.012, 0.428, -0.015], seat = seatFrom(CAM, bareLens(o.cams[0], PERSON.photos[0].zoom), { z: -0.06 }), s = seat.k * 1000;
  if (!on('breast')) { const h = headClay(o, { ...seat, neck: neckOn(pit, seat.k) }); return Object.assign(h.field, { head: h }); }
  const T = torso({ pit, s, wide: 0.19, male: 0.75, neck: 0.052, raise: [0.016, 0] }), inner = silhouette(CAM, OUTLINE.map(([x, y]) => (y < 420 ? [x + (x < 400 ? -24 : 24), y - 18] : [x, y])), [0, 0.25, 0]);
  const cut = (f, d, k) => intersect(intersect(intersect(f, offset(inner, -d), k), sideCut([[0.085, -0.01], [0.12, 0.05], [0.155, 0.14], [0.17, 0.25], [0.155, 0.36], [0.14, 0.5], [0.14, 1], [-0.28, 1], [-0.22, 0.5], [-0.175, 0.38], [-0.15, 0.25], [-0.125, 0.1], [-0.088, -0.01]], d), k), offset(planCut(0.36, 0.19, -0.02), d), k), flesh = cut(T.field, 0.01, 0.03);
  // what the cloak hangs on: the breast, both arms, the heap below down to the foot
  const mass = cut(union(0.04, offset(T.field, 0.006), limb([[-0.17, 0.41, -0.03, 0.045], [-0.225, 0.33, -0.02, 0.062], [-0.245, 0.23, -0.005, 0.062], [-0.2, 0.14, 0.01, 0.06]]), limb([[0.1, 0.45, -0.06, 0.04], [0.19, 0.42, -0.04, 0.05], [0.255, 0.345, -0.025, 0.062], [0.28, 0.25, -0.01, 0.056], [0.2, 0.17, 0.01, 0.06]]), ellipsoid([-0.005, 0.17, -0.005], [0.29, 0.14, 0.122]), ellipsoid([0, 0.22, -0.085], [0.23, 0.3, 0.075]), ellipsoid([0, 0.05, 0.0], [0.2, 0.1, 0.1])), 0.008, 0.045);
  const under = (l, r, up) => limb(l.map(([x, y, k = 1]) => { const p = CAM.onto(mass, x, y); return [p[0], p[1], p[2] + up - r * k, r * k]; }));
  // the great swing is a heap of its own that hangs from shoulder to brooch; so is the round fold at the foot
  const heap = union(0.016, mass, under([[176, 545, 0.8], [184, 610], [214, 670], [262, 712], [330, 738], [400, 742], [470, 722], [530, 684], [574, 624, 0.85], [598, 556, 0.6]], 0.028, 0.004));
  const base = wrap(heap, { axis: [[0.01, 0.52, -0.045], [0.01, 0.3, -0.03], [0, -0.02, -0.01]], reach: 0.5, cell: 0.007, soft: 3 });
  const cloak = mantle(base, {
    photo: CAM, step: 0.003, half: 0.0045, belly: 0.2, close: 0.006, spread: 0.055, against: flesh, clear: 0.002,
    top: [[298, 418], [282, 450], [272, 505], [272, 560], [296, 592], [340, 605], [400, 598], [460, 586], [508, 558], [552, 522], [588, 500], [622, 492], [656, 480], [684, 496], { t: 84, y: 0.43 }, { t: 100, y: 0.45 }, { t: 145, y: 0.47 }, { t: 180, y: 0.475 }, { t: 215, y: 0.475 }, { t: 245, y: 0.474 }, { t: 280, y: 0.468 }],
    bottom: [{ t: 0, y: 0.0 }, { t: 90, y: 0.0 }, { t: 180, y: 0.0 }, { t: 270, y: 0.0 }], sleek: 14,
    lines: [
      // the great swing from the right shoulder under the breast up to the brooch
      { lap: [[166, 520], [152, 580], [162, 624], [196, 682], [240, 728], [300, 758], [350, 770], [400, 773], [440, 765], [480, 748], [522, 720], [560, 688], [584, 640], [598, 590]], h: [0.01, 0.016, 0.018, 0.018, 0.016, 0.014, 0.008], ends: [0.02, 0.03] },
      { lap: [[204, 560], [224, 600], [242, 642], [270, 675], [304, 703], [350, 734], [402, 760]], h: [0.008, 0.012, 0.013, 0.011, 0.005], ends: [0.012, 0.03], up: [0.6, -0.8] },
      { lap: [[214, 546], [238, 588], [260, 624]], h: [0.01, 0.012, 0.004], ends: 0.02, up: [0.8, -0.6] },
      { lap: [[246, 630], [290, 664], [330, 690], [370, 710], [402, 719], [436, 718]], h: [0.008, 0.012, 0.012, 0.005], ends: [0.02, 0.03] },
      { lap: [[572, 516], [546, 548], [528, 580], [482, 614], [430, 645], [366, 680]], h: [0.008, 0.012, 0.013, 0.011, 0.006], ends: [0.012, 0.012] },
      { ridge: [[172, 560], [190, 624], [232, 690], [300, 735], [370, 752]], h: 0.004, w: 0.018 }, { ridge: [[290, 604], [330, 640], [384, 660]], h: 0.006, w: 0.02 }, { dart: [[404, 606], [390, 624], [362, 632]], h: 0.004, w: 0.012 },
      // the arm on the right: its cloth falls behind the great swing, a hollow between them
      { lap: [[122, 588], [130, 634], [152, 668], [178, 694], [212, 726], [252, 756]], h: [0.01, 0.014, 0.012, 0.006], ends: 0.02, up: [-0.8, 0.5] }, { dart: [[180, 692], [204, 722], [238, 744]], h: 0.012, w: 0.016 },
      { lap: [[150, 766], [178, 783], [206, 789], [240, 790], [290, 784], [340, 778]], h: [0.014, 0.018, 0.016, 0.008], ends: [0.01, 0.03] }, { ridge: [[112, 716], [146, 716], [172, 696]], h: 0.004, w: 0.014 },
      // his left arm: a broad plane, the hollow where it leaves the hanging folds
      { lap: [[664, 590], [686, 646], [712, 718]], h: [0.004, 0.012, 0.014], ends: [0.03, 0.006], up: [1, -0.4] }, { lap: [[664, 752], [640, 772], [610, 788], [586, 804]], h: [0.012, 0.012, 0.004], ends: [0.006, 0.02], up: [-0.3, -1] }, { ridge: [[676, 590], [712, 610], [745, 634]], h: 0.005, w: 0.02 },
      // the round foot: a last broad fold under the rest
      { lap: [[222, 828], [252, 848], [290, 857], [340, 863], [400, 866], [452, 863], [500, 849], [550, 823], [590, 796]], h: [0.014, 0.018, 0.018, 0.016, 0.008], ends: [0.006, 0.03] }, { ridge: [[190, 760], [260, 768], [340, 772]], h: 0.008, w: 0.016 }, { lap: [[330, 800], [420, 804], [500, 786], [552, 752], [584, 706]], h: [0.004, 0.01, 0.012, 0.008], ends: 0.03 }, { ridge: [[260, 812], [330, 812], [410, 806], [470, 786]], h: 0.004, w: 0.02 },
      // round the arms, where no photograph looks: a few long falls from the shoulders, the stuff gathered under them
      { lap: [{ t: 283, y: 0.44 }, { t: 277, y: 0.33 }, { t: 284, y: 0.21 }], h: [0.006, 0.011, 0.009], ends: 0.04, up: [1, 0] }, { lap: [{ t: 262, y: 0.42 }, { t: 258, y: 0.29 }, { t: 268, y: 0.15 }], h: [0.008, 0.013, 0.01], ends: 0.04, up: [1, 0] }, { lap: [{ t: 304, y: 0.15 }, { t: 280, y: 0.095 }, { t: 252, y: 0.085 }], h: [0.006, 0.012, 0.008], ends: 0.03 },
      { lap: [{ t: 96, y: 0.4 }, { t: 103, y: 0.3 }, { t: 94, y: 0.19 }], h: [0.007, 0.012, 0.009], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 60, y: 0.13 }, { t: 82, y: 0.085 }, { t: 108, y: 0.08 }], h: [0.006, 0.012, 0.008], ends: 0.03 }, { ridge: [{ t: 82, y: 0.38 }, { t: 88, y: 0.28 }, { t: 80, y: 0.2 }], h: 0.006, w: 0.02 },
      { lap: [[228, 436], [230, 480], [220, 524], [208, 556]], h: [0.004, 0.008, 0.008], ends: 0.02, up: [1, 0] },
    ],
  });
  // the corselet: a plate whose edge runs in two arcs over the breast, a frilled shirt over it, broad straps
  const chest = union(0.004, flesh, offset(heap, -0.0055)), skin = (x, y, l = 0) => CAM.onto(chest, x, y, l), low = silhouette(CAM, [[290, 540], [318, 531], [348, 532], [372, 541], [396, 560], [422, 540], [444, 531], [470, 528], [500, 530], [540, 560], [560, 680], [400, 760], [260, 700], [262, 560]], [0, 0.35, 0.08], 0, { round: 0 }), shirt = silhouette(CAM, [[290, 484], [340, 481], [400, 482], [450, 481], [510, 484], [560, 560], [560, 700], [400, 760], [260, 700], [262, 560]], [0, 0.35, 0.08], 0, { round: 0 });
  let f = add(chest, [[intersect(offset(chest, 0.0024), shirt, 0.001), 0.0006], [intersect(offset(chest, 0.0056), low, 0.0015), 0.0006]]);
  f = add(f, [[trim(chest, [skin(306, 485), skin(340, 482), skin(400, 484), skin(450, 482), skin(498, 485)], { w: 0.0065, thick: 0.0038, step: 0.0165, deep: 0.0026, kind: 'rib' }), 0.001]]);
  for (const l of [[[294, 446], [291, 490], [289, 540], [288, 572]], [[500, 436], [505, 490], [509, 540], [512, 580]]]) f = add(f, [[trim(chest, [V.add(skin(...l[0]), [0, 0.018, -0.06]), V.add(skin(...l[0]), [0, 0.014, -0.022]), ...l.map(([x, y]) => skin(x, y))], { w: 0.0185, thick: 0.0056, deep: 0.0012, kind: 'plain' }), 0.0008]]);
  f = add(f, [[cloak.field, 0.002]]);
  f = union(0.014, f, backCloth(mass, { z: -0.075, lift: 0.027, top: 0.5, wide: 0.098, amp: 0.013, spread: 0.9, seed: 14 }));
  // over his left shoulder the cloak comes from behind the neck and is drawn together into the brooch; one deep fold in it
  const shoulder = limb([[0.045, 0.492, -0.115, 0.018], [0.09, 0.49, -0.095, 0.027], [0.15, 0.473, -0.07, 0.034], [0.205, 0.437, -0.05, 0.038], [0.245, 0.4, -0.045, 0.04]]);
  f = union(0.012, f, shoulder); f = add(f, [[limb([[0.195, 0.455, -0.03, 0.02], [0.2, 0.436, 0.0, 0.0185], [0.203, 0.415, 0.016, 0.017]]), 0.01]]);
  f = carve(f, [furrow(f, [[508, 407], [550, 402], [596, 398]].map(([x, y]) => CAM.onto(f, x, y)), 0.012, 0.007, 0.3)]);
  // the folds that hang from the brooch, one beside the other, each its own way to the foot
  for (const [l, q] of [[[[588, 508, 7, 2], [566, 546, 9, 5], [546, 592, 9, 5], [520, 640, 8, 3], [486, 688, 5, 0]], 1], [[[604, 508, 7, 3], [594, 562, 10, 7], [582, 622, 11, 8], [566, 682, 11, 6], [546, 742, 9, 4], [526, 782, 6, 0]], 2], [[[622, 508, 7, 4], [626, 566, 10, 8], [618, 636, 11, 9], [606, 700, 11, 7], [594, 760, 9, 4], [580, 800, 6, 0]], 3], [[[638, 506, 7, 3], [650, 560, 11, 5], [654, 630, 12, 7], [644, 700, 12, 7], [620, 760, 10, 4], [586, 806, 6, 0]], 4]]) f = add(f, [[crease(f, CAM, l.map((p) => inside(f, p)), { keen: 0.45, seed: q }), 0.006]]);
  f = carve(f, [[limb([[616, 520], [619, 545], [621, 562]].map(([x, y], i) => [...CAM.onto(f, x, y), [0.003, 0.0042, 0.002][i]])), 0.003]]);
  // the round brooch, a ring with a boss in it
  const at = CAM.onto(f, 613, 485), n = V.norm([0.28, 0.16, 1]), u = V.norm(V.cross([0, 1, 0], n)), v = V.cross(n, u), c = V.mad(at, n, 0.003);
  f = add(f, [[intersect(ellipsoid(c, [0.03, 0.03, 0.013]), offset(ellipsoid(c, [0.029, 0.029, 0.029]), 0), 0.002), 0.002], [tube(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 6.2832; return [...V.add(V.mad(c, n, 0.006), V.add(V.mul(u, Math.cos(a) * 0.0235), V.mul(v, Math.sin(a) * 0.0235))), 0.0062]; })), 0.0015], [ellipsoid(V.mad(c, n, 0.009), [0.0135, 0.0125, 0.0075]), 0.001]]);
  f = intersect(f, silhouette(CAM, OUTLINE, [0, 0.25, 0], -0.006), 0.006); f = intersect(f, bowl({ a: 0.152, b: 0.1, up: 0.15, wide: 0.42, deep: 0.27 }), 0.015);
  if (!on('head')) return worked(f);
  const head = headClay(o, { ...seat, neck: neckOn(pit, seat.k) }), a = add(head.field, [[worked(f), 0.004]]); a.head = head; return a;
}
export const CLOSED = true, BOUNDS = [-0.37, -0.01, -0.25, 0.39, 0.86, 0.22], FINE = 0.44;
/** For the packer (bust.mjs --recipe): `floor` half the width of what the bust stands on, shares of the head, regions of the breast. */
export const RECIPE = { title: 'Римский полководец (ЛС-53), бюст', floor: 0.094, regions: { hair: 4600, fringe: 2800, more: [{ name: 'corselet', box: [-0.12, 0.31, -0.02, 0.23, 0.41, 0.17], tris: { near: 2200, lite: 900, mid: 420 } }] } };
