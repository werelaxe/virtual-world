/** ЛС-63, Аполлон: a frontal round face, long curls to the neck, a high wreath of laurel whose leaves stand up like rays, a mantle buttoned on his left shoulder, the strap and the quiver. Photographs of the museum. */
import { bareLens, hair, headClay, neckOn, neckStrokes, person, seatFrom, shape } from '../lib/head/index.js';
import { V, add, before, bowl, carve, ellipsoid, frontCut, furrow, hang, intersect, limb, offset, planCut, sideCut, silhouette, socleMesh, swathe, torso, union, worked } from '../lib/bust.js';
import { photo } from '../lib/photo.js';
import { castRay } from '../../horse-tamers/lib/sdf.js';
import { SPECS } from '../../../src/cities/spb/landmarks/summer-garden/specs.js';

/** Pixels of an enlargement of the hair (230, 25, 2.6 times) to the pixels of the marks. */
const CURL = ([x, y, ...r]) => [1.5385 * x - 160, 1.5385 * y - 420, ...r];
/** A curl wound up in a plane of its own, `[across, up, half width, height]` for `hair.strand`: `R` its radius, `hand` which way it turns, `a0` degrees where the band comes in out of the hair behind. One fat turn of a full lock round a small drilled eye, longer than wide, each with a turn, a slant and a length of its own: a thin band wound twice is a paper scroll. */
const whorl = (R, hand, a0, i) => { const h = (k) => hair.hash(i, k, 6), T = 0.86 + 0.26 * h(3), e = 0.78 + 0.2 * h(5), q = 6.28 * h(6), pts = [];
  for (let k = 0; k <= 19; k++) { const t = k / 19, a = a0 / 57.3 + hand * t * T * 6.283, r = R * (0.66 - 0.22 * t ** 0.9) * (1 + 0.5 * Math.max(0, 0.14 - t) / 0.14), u = Math.cos(a) * r, v = Math.sin(a) * r, m = u * Math.cos(q) + v * Math.sin(q), d = (e - 1) * m; pts.push([u + d * Math.cos(q), v + d * Math.sin(q), R * (0.43 - 0.17 * t) * (k ? 1 : 0.7), R * (0.34 * Math.sin(2.2 * t) - 0.75 * Math.max(0, 0.2 - t) / 0.2)]); }
  return pts; };
export const PERSON = {
  before: (M) => shape(M, { jaw: 1.05 }),
  photos: [{
    file: 'ls63-apollon/mainfoto_04.jpg', zoom: [270, 130, 4], box: [-180, -440, 1240, 1280], sigma: 2.5, under: 15,
    pose: { yaw: 4, pitch: 5, roll: 2, s: 5.3, x: 410, y: 440, dist: 2600 },
    marks: {
      'e1.0~': [300, 445], 'e1.8~': [148, 445], 'e1.0': [480, 452], 'e1.8': [638, 450], 'n5.0': [374, 645, 3], 'n6.0': [372, 690, 3], 'k2~': [304, 662], 'k3~': [326, 690], k2: [462, 660], k3: [440, 686], 'n0.0': [385, 380, 6],
      'm1.5~': [280, 775], 'm1.5': [512, 787], 'm1.0': [388, 786], 'm3.0': [388, 746], 'm3.10': [396, 862], 'g6.10': [406, 984, 10], 'g7.10': [420, 1047, 7], 'e5.1~': [346, 450, 8], 'e5.1': [424, 450, 8],
    },
    lines: {
      'g8.7-9~': [[210, 985], [280, 1022], [350, 1041], [390, 1046]], 'g8.7-9': [[650, 960], [580, 1010], [500, 1040], [450, 1047]], 'g9.6~': [[106, 868], [150, 930], [210, 985]], 'g9.6': [[744, 840], [708, 900], [650, 960]],
      'e1.1-7~': [[300, 443], [276, 419], [246, 407], [215, 404], [186, 410], [162, 425], [148, 443]], 'e1.9-15~': [[150, 447], [170, 465], [200, 474], [235, 476], [268, 470], [300, 448]],
      'e1.1-7': [[480, 450], [504, 425], [534, 409], [565, 404], [596, 409], [622, 425], [638, 448]], 'e1.9-15': [[636, 453], [610, 468], [580, 475], [545, 475], [510, 467], [480, 455]],
      'e5.2-7~': [[338, 420], [325, 380], [295, 356], [250, 347], [200, 350], [150, 366], [110, 396]], 'e5.2-7': [[430, 420], [436, 385], [462, 362], [510, 352], [565, 355], [620, 372], [665, 402]],
      'm1.1-4~': [[280, 775], [312, 782], [348, 780], [386, 786]], 'm1.1-4': [[390, 786], [430, 783], [470, 787], [512, 787]], 'm3.0-4~': [[386, 746], [360, 740], [330, 750], [302, 764], [282, 773]], 'm3.0-4': [[390, 746], [416, 740], [450, 752], [482, 770], [508, 784]],
      'm3.6-10~': [[290, 788], [312, 814], [340, 838], [370, 856], [396, 862]], 'm3.6-10': [[396, 862], [430, 856], [462, 838], [490, 812], [506, 794]],
    },
    outline: {
      jaw: [[[106, 868], [150, 930], [210, 985], [280, 1022], [350, 1041], [420, 1048], [500, 1040], [580, 1010], [650, 960], [708, 900], [744, 840], [766, 760], [776, 680]]],
      hair: [[[45, 640], [38, 540], [42, 400], [70, 290], [130, 200], [220, 150], [350, 134], [450, 142], [560, 176], [650, 262], [700, 350], [730, 480], [735, 560]].map(CURL)],
    },
  }, {
    file: 'ls63-apollon/foto_1_03.jpg', zoom: [135, 85, 9], box: [-100, -300, 960, 1200], sigma: 5, pose: { yaw: -20, pitch: -8, roll: 3, s: 6, x: 460, y: 500, dist: 2600 },
    marks: { 'e1.0~': [400, 470], 'e1.8~': [238, 470], 'e1.0': [605, 490], 'e1.8': [745, 486], 'n5.0': [530, 660], 'n6.0': [520, 715], 'k2~': [420, 682], k2: [586, 690], 'n0.0': [525, 420, 9], 'm1.5~': [370, 815], 'm1.5': [612, 826], 'm1.0': [500, 812], 'm3.10': [498, 900, 7] },
    lines: { 'e1.1-7~': [[400, 465], [376, 431], [346, 413], [315, 410], [282, 420], [256, 445], [238, 470]], 'e1.1-7': [[605, 488], [625, 456], [655, 439], [690, 435], [718, 448], [736, 468], [745, 485]], 'e5.2-7~': [[470, 372], [420, 351], [350, 346], [290, 356], [240, 386], [206, 430]], 'e5.2-7': [[575, 400], [620, 379], [680, 379], [740, 400], [775, 448]] },
    outline: { head: [[[800, 380], [796, 480], [789, 560], [786, 640], [776, 740], [750, 830], [716, 920], [690, 960]]] },
  }, {
    file: 'ls63-apollon/foto_2_03.jpg', zoom: [140, 70, 9], box: [-100, -300, 960, 1200], sigma: 5, pose: { yaw: -38, pitch: -8, roll: 3, s: 6, x: 420, y: 460, dist: 2600 },
    marks: { 'e1.0~': [478, 430], 'e1.8~': [325, 426], 'e1.8': [768, 482, 6], 'n5.0': [642, 632], 'n6.0': [602, 700], 'k2~': [510, 656], 'k3~': [530, 690], 'n0.0': [620, 400, 10], 'm1.5~': [442, 790], 'm1.0': [580, 802], 'm1.5': [655, 816, 7], 'm3.10': [560, 886, 7] },
    lines: { 'e1.1-7~': [[478, 425], [460, 391], [431, 369], [400, 367], [366, 380], [341, 400], [325, 425]], 'e5.2-7~': [[560, 345], [520, 321], [460, 309], [400, 315], [340, 340], [290, 380], [252, 428]] },
    outline: { head: [[[785, 240], [795, 320], [790, 400], [780, 480], [757, 540], [746, 620], [736, 700], [716, 790], [692, 850], [670, 920], [640, 980], [592, 1032]]] },
  }],
  push: {}, eye: { gaze: [0, 3] }, lips: { up: 1.5, low: 2.6, back: 1.2, full: 1, clear: 1.7 }, part: 0.9,
  strokes: [
    // a calm brow in one arch with the lid, the bridge straight down from it; full round cheeks; the corners of the mouth just turned up
    { on: [[336, 398], [322, 362], [292, 336], [244, 324], [188, 330], [130, 352], [96, 392]], h: 1.1, w: 9, ends: [0.15, 0.4], fold: 'brow' }, { on: [[434, 398], [440, 364], [466, 342], [514, 331], [570, 334], [630, 354], [676, 392]], h: 1.1, w: 9, ends: [0.15, 0.4], fold: 'brow' },
    { on: [[330, 440], [312, 392], [286, 368], [250, 362]], h: -1, w: 6.5, ends: [0.2, 0.4], fold: 'pit' }, { on: [[446, 444], [458, 396], [482, 376], [516, 368]], h: -1, w: 6.5, ends: [0.2, 0.4], fold: 'pit' },
    { on: [[384, 380], [380, 470], [376, 560], [374, 620]], h: 0.8, w: 4.5, ends: [0.2, 0.1] },
    { on: [[150, 640], [196, 706], [206, 790]], h: 0.9, w: 15, ends: [0, 0], fold: 'cheek' }, { on: [[656, 650], [618, 716], [610, 802]], h: 0.9, w: 15, ends: [0, 0], fold: 'cheek' },
    { on: [[340, 882], [396, 892], [452, 880]], h: -1.4, w: 5, ends: [0, 0], fold: 'm' }, { on: [[386, 712], [387, 734]], h: -0.8, w: 2.8, fold: 'm' }, { on: [[404, 970]], h: 1.4, w: 12, fold: 'm' },
    { on: [[296, 700], [272, 726], [256, 760]], h: -0.15, w: 5, ends: [0.2, 0.6], fold: 'nl' }, { on: [[472, 690], [500, 722], [530, 764]], h: -0.15, w: 5, ends: [0.2, 0.6], fold: 'nl' },
    ...neckStrokes({ k: 0.6, r: 0.6, apple: 0.3 })],
  ear: null,
  hair(o) {
    const { aim, curls, drawn, free, leaf, lineOf, mass, lay, reach, rows, hash } = hair, out = [], C0 = [0, 20, -12], look = (p) => V.norm(V.sub(p, C0));
    // round the whole face down to the jaw, both sides off the photograph
    const line = lineOf(o, [[352, 306], [296, 326], [236, 342], [186, 362], [150, 400], [134, 460], [128, 540]].map(CURL), { rest: [[70, -30], [84, -44], [112, -52], [140, -58], [180, -60]], other: { on: [[352, 306], [420, 312], [476, 336], [536, 356], [572, 412], [600, 480], [606, 560], [610, 640], [606, 720], [600, 790]].map(CURL) } });
    const G = mass(o.skin, o.G, line, reach(o, 0, { rest: 15, share: 0.7, least: 4, most: 30 }), 6, 1.6), to = aim(o, 0, { line, G, reach: 14, below: 12 }), bare = aim(o, 0, {});
    // the locks that swing from the parting to both sides, then the curls as they stand on the photograph (pixels of a fourfold enlargement, radius there): each one band of hair wound up round a drilled eye
    const BIG = ([x, y]) => CURL([0.646 * x, 0.646 * y]), swing = drawn(G, to, [[[590, 350], [650, 356], [700, 410], [742, 486], [830, 520]], [[586, 420], [640, 446], [690, 488], [770, 524]], [[546, 350], [496, 380], [452, 430], [404, 520]], [[560, 436], [500, 460], [440, 500], [370, 556]], [[596, 330], [612, 276], [700, 244], [800, 236], [860, 214]], [[610, 340], [690, 306], [780, 300]], [[540, 330], [500, 290], [430, 280]]]
      .map((l, i) => ({ on: l.map(BIG), w: [7.5, 6.5, 7, 6.5, 10, 7, 7][i], lift: [6.5, 5.5, 6.5, 5.5, 9, 7, 6][i], strands: [4, 3, 4, 3, 5, 3, 3][i], deep: 1.6, round: 0.42 })), { both: false, seed: 5 });
    const snail = ([x, y, R0, hand, a0 = 90], i) => { const q = to(...BIG([x, y])); if (!q) return []; const c = q.p, R = 0.1876 * R0, n = look(c), up = V.norm(V.sub([0, 1, 0], V.mul(n, n[1]))), X = V.cross(up, n), T = 1.2 + 0.25 * hash(i, 2, 6), pts = [], squash = 0.86 + 0.2 * hash(i, 4, 6);
      for (let k = 0; k <= 16; k++) { const t = k / 16, a = (a0 / 57.3) + hand * t * T * 6.283, r = R * (0.74 - 0.52 * t ** 0.9), g = G.at(V.mul(V.add(c, V.add(V.mul(X, Math.cos(a) * r), V.mul(up, Math.sin(a) * r * squash))), 0.001)); pts.push([...G.on(g[0], g[1]).map((v) => v * 1000), R * (0.34 + 0.26 * Math.sin(Math.PI * Math.min(1, 0.25 + 0.6 * t))), R * (0.31 - 0.08 * t) * (k === 0 ? 0.6 : 1)]); }
      return [{ pts, strands: 2, deep: 1.1, round: 0.5, lean: 0.35 * hand, twist: 0.1, seed: 300 + i }, { hole: c, r: 0.16 * R, deep: 0.31 * R }]; };
    const stands = [[232, 440, 76, 1, 80, 0.9, 0.1], [172, 528, 84, -1, 60, 0.8, -0.1], [140, 634, 72, 1, 100, 1, 0.15], [160, 730, 80, -1, 80, 0.7, 0], [116, 826, 70, 1, 120, 0.9, -0.15], [164, 906, 78, -1, 70, 1, 0.1], [128, 1004, 74, 1, 90, 0.8, 0.1], [166, 1098, 80, -1, 100, 0.9, -0.1], [214, 1190, 66, 1, 90, 0.8, 0],
      [842, 452, 70, -1, 90, 1, 0.1], [896, 552, 92, 1, 110, 0.8, -0.1], [1012, 640, 82, -1, 100, 0.9, 0.1], [966, 742, 74, 1, 80, 0.7, 0], [1050, 822, 78, -1, 90, 1, -0.15], [980, 900, 74, 1, 100, 0.8, 0.1], [1066, 972, 76, -1, 80, 0.9, 0], [996, 1056, 80, 1, 90, 0.8, 0.1], [1076, 1136, 68, -1, 90, 1, 0], [1010, 1212, 70, 1, 90, 0.8, -0.1]], spot = stands.map(([x, y, R]) => { const q = to(...BIG([x, y])) || bare(...BIG([x, y])); return q && [q.p, 0.1876 * R]; }).filter(Boolean);
    const seen = [[365, 480, 82, 1, 100], [425, 375, 60, -1, 60], [300, 310, 60, 1, 60], [235, 440, 72, 1, 80], [182, 522, 74, -1, 60], [150, 632, 64, 1, 90], [155, 726, 60, -1, 90], [90, 800, 58, 1, 70], [146, 862, 70, -1, 80], [160, 972, 66, 1, 90], [100, 1010, 56, -1, 60], [154, 1086, 74, -1, 90], [230, 1176, 64, 1, 90], [282, 1300, 66, -1, 80], [306, 1420, 60, 1, 90],
      [735, 380, 60, -1, 110], [768, 474, 70, 1, 120], [846, 428, 60, -1, 90], [884, 548, 92, 1, 110], [1046, 652, 72, -1, 100], [972, 742, 64, 1, 90], [994, 852, 72, -1, 90], [1116, 832, 62, 1, 90], [1066, 950, 64, 1, 80], [996, 1050, 70, -1, 90], [1092, 1086, 60, 1, 90], [1036, 1186, 70, 1, 90], [1128, 1240, 58, -1, 90], [1012, 1316, 64, -1, 90]], from = seen.filter(([x, y]) => !stands.some(([a, b, r]) => Math.hypot(a - x, b - y) < r * 1.1)), done = [...spot, ...from.map(([x, y, R]) => { const q = to(...BIG([x, y])); return q && [q.p, 0.1876 * R]; }).filter(Boolean)];
    const taken = (az, el) => { const p = G.on(az, el).map((v) => v * 1000); return done.some(([c, R], i) => V.dist(c, p) < (i < spot.length ? R * 1.25 + 7 : R * 0.95 + 5)); };
    lay(o.skin, [...curls(G, { line, r: 13, lift: 6.5, turns: 0.95, gap: 1.12, eye: 0.6, fall: 0.6, seed: 13, strands: 2.6, deep: 1.2, hole: 7, vary: 0.4, skip: (az, el) => Math.abs(az) > 80 || el > 56 || swing.near(az, el) || taken(az, el) }), ...swing,
      ...rows(G, { pole: [180, 76], line, long: 34, step: 15, wide: 8, n: 26, lift: 4.2, hook: (b) => 13 * Math.sin(b * 0.11), skip: (az, el) => Math.abs(az) < 76 && el < 54, seed: 8, last: 12, lock: { strands: 3, deep: 1.3, round: 0.5, twist: 0.3 } }), ...from.flatMap(snail)], { blend: 0.7 });
    // those along the edge of the face stand off the head and turn their eye to who looks from in front: a lock of three strands wound up in a plane of its own, its beginning in the hair behind
    stands.forEach(([x, y, R0, hand, a0, face, tilt], i) => {
      const q = to(...BIG([x, y])) || bare(...BIG([x, y])); if (!q) return; const R = 0.206 * R0, l = look(q.p), n = V.norm([0.6 * l[0] + 0.5 * (hash(i, 7, 6) - 0.5), 0.6 * l[1] + 2 * tilt, 0.6 * l[2] + face]), low = y > 990 ? 1 : 0, c = V.add(q.p, [(0.12 + 0.35 * low) * R * Math.sign(l[0]), 0, (0.5 - 0.9 * low) * R]), up = V.norm(V.sub([0, 1, 0], V.mul(n, n[1]))), X = V.cross(up, n);
      const plane = (u, v, w = 0) => ({ p: V.add(c, V.add(V.add(V.mul(X, u), V.mul(up, v)), V.mul(n, w))), n });
      out.push([union(0.0015, hair.strand(plane, whorl(R, hand, a0, i), { strands: 4, wind: 0.25, steps: 28, phase: i }), ellipsoid(V.mul(V.mad(c, n, -0.66 * R), 0.001), [0.0008 * R, 0.0008 * R, 0.00056 * R], frameOf(n))), 0.002]);
    });
    // the wreath: leaves that stand up from the head like the rays of a crown; those over the forehead as the photograph has them (depth in mm before the ears), the rest in pairs round to the nape
    const put = (l, w, q = {}) => out.push([leaf(l.map(([x, y, d]) => free(o, 0, d)(...CURL([x, y])).p), q.out || look, w, { thick: 5, seed: l[0][0], ...q }), 0.003]), on = (az, el, l) => G.on(az, el, l / 1000).map((v) => v * 1000), face = V.norm([0, 0.25, 1]);
    put([[262, 150, 52], [310, 96, 60], [358, 22, 62]], 13, { out: face }); put([[552, 104, 44], [450, 60, 58], [342, 52, 66]], 12.5, { out: face }); put([[160, 160, 30], [196, 104, 36], [232, 44, 38]], 9, { out: face, turn: 40 }); put([[640, 176, 28], [586, 104, 38], [524, 32, 42]], 11, { out: face, turn: -30 });
    put([[660, 300, 40], [588, 226, 62], [498, 186, 72]], 14); put([[150, 236, 50], [196, 172, 66], [262, 150, 72]], 11); put([[74, 330, 34], [120, 240, 50], [182, 160, 58]], 13); 
    put([[56, 340, 14], [54, 262, 20], [66, 194, 22]], 10, { turn: 24 }); put([[684, 336, 20], [668, 268, 30], [640, 172, 34]], 11, { turn: -20 }); put([[716, 424, 6], [706, 370, 10], [682, 290, 14]], 10); put([[712, 536, 14], [738, 486, 16], [768, 436, 14]], 9, { turn: 20 });
    const path = (s, t) => [s * (44 + 128 * t), 50 - 34 * t ** 1.1];
    for (const s of [1, -1]) for (let i = 0; i < 6; i++) for (const q of [1, -1]) {
      const t = (i + 0.72 + 0.24 * q) / 6, J = (k, a) => (hash(i * 3 + q, k, s > 0 ? 4 : 9) - 0.5) * a; if (t > 1.02 || (t < 0.24 && q > 0)) continue;
      const [az, el] = path(s, t), long = 17 + J(1, 4), up = q * 7 + J(2, 4), tall = q > 0 ? 11 : 7;
      out.push([leaf([on(az, el - 3, 4), on(az - s * long * 0.6, el + 10 + up * 0.6, 6 + tall * 0.4), on(az - s * long * 1.15, el + 22 + up + J(5, 5), 5 + tall)], look, 11.5 + J(3, 2.5), { thick: 4.8, turn: s * q * 16 + J(4, 12), seed: i * 3 + q + 30 * s }), 0.002]);
    }
    out.push([limb([-1, -0.8, -0.6, -0.4, 0.4, 0.6, 0.8, 1].slice(0, 4).map((t) => [...V.mul(on(...path(-1, -t), 4), 0.001), 0.0045])), 0.002], [limb([0.4, 0.6, 0.8, 1].map((t) => [...V.mul(on(...path(1, t), 4), 0.001), 0.0045])), 0.002]);
    // the hair on the nape
    const m = (l) => l.map((p) => p.map((v) => v / 1000));
    [[-62, 11], [-40, 12], [-14, 13], [14, 14], [40, 15]].forEach(([x, seed]) => { const z = -84 + 0.011 * x * x, low = seed % 2 ? 6 : -4; out.push(...hair.tress(m([[x, -24, z + 6, 17], [x * 1.04, -50, z - 4, 19], [x, -78, z - 2, 19], [x * 0.94, -108 + low, z + 6, 15]]), { face: V.norm([x / 45, 0, -1]), locks: 5, fan: 1.6, turn: seed % 2 ? 0.7 : -0.6, wide: 0.5, wave: 0.95, waves: 2.1, strands: 3, loose: 1, seed })); });
    return out;
  },
};

const CAM = photo({ eye: [1.995, 0.537, 2.102], yaw: 43.12, pitch: 5.3, roll: 0.04, focal: 3297.4, size: [826, 1200] });
/** Pens for the sides that no photograph shows: 1 pixel is 1 mm, (500, 500) is y 0.3 (BACK: 0.4) on the axis. The ray starts close to the clay: from 3 m aside the cone of the photograph (`silhouette`) says it is farther off than it is, and the ray jumps through. */
const seen = (yaw, x, y, z) => { const c = photo({ eye: [x, y, z], yaw, pitch: 0, roll: 0, focal: 3000, size: [1000, 1000] }); return { ...c, onto: (f, px, py, lift = 0) => { const { o, d } = c.ray(px, py), a = V.mad(o, d, 2.55), t = castRay((X, Y, Z) => f(X, Y, Z) - lift, a, d, 1); return t < 0 ? null : V.mad(a, d, t); } }; }, SIDE_L = seen(90, 3, 0.3, 0), SIDE_R = seen(-90, -3, 0.3, 0), BACK = seen(180, 0, 0.4, -3);
/** What lies behind the plane z = `z`. */
const after = (z) => { const g = before(z), h = (x, y, q) => -g(x, y, q); h.b = g.b; h.slack = 0; return h; };
export const PHOTOS = [{ file: PERSON.photos[0].file, cam: CAM, crop: [150, 15, 790, 1170] }];
export const SOCLE = () => socleMesh(SPECS[13].socle || { h: 0.197, w: 0.208, plinth: 0.25, cap: 0.78, waist: 0.62, text: 'APOLLO' });
/** Pixels of an enlargement of the breast (180, 420, 1.8 times) to pixels of the photograph; the third number is half a width there, the rest stays. */
const Q = (l) => l.map(([x, y, w, ...r]) => (w === undefined ? [180 + x / 1.8, 420 + y / 1.8] : [180 + x / 1.8, 420 + y / 1.8, w / 1.8, ...r]));
const OUTLINE = Q([[272, -60], [270, 80], [180, 128], [108, 190], [78, 260], [76, 306], [43, 360], [20, 420], [26, 490], [48, 566], [70, 592], [80, 648], [130, 655], [126, 700], [153, 746], [161, 800], [188, 842], [250, 872], [330, 882], [430, 885], [520, 874], [600, 860], [672, 840], [690, 815], [670, 770], [702, 725], [792, 670], [870, 632], [980, 607], [1022, 552], [1030, 510], [1002, 440], [972, 370], [947, 310], [902, 270], [880, 215], [902, 195], [887, 150], [887, 100], [837, 50], [800, -60]]);
/** The same from in front, off a garden photograph: up his left side from the foot, and his right. */
const LEFT = [[0.09, -0.02], [0.115, 0.0], [0.165, 0.044], [0.24, 0.08], [0.295, 0.13], [0.312, 0.18], [0.298, 0.244], [0.272, 0.337], [0.24, 0.39], [0.16, 0.42], [0.12, 0.5]], RIGHT = [[-0.08, -0.02], [-0.085, 0.0], [-0.1, 0.02], [-0.135, 0.062], [-0.2, 0.123], [-0.23, 0.188], [-0.238, 0.234], [-0.22, 0.29], [-0.17, 0.355], [-0.12, 0.4], [-0.09, 0.5]];

export function build({ parts = null } = {}) {
  const on = (n) => !parts || parts.includes(n), o = person(PERSON, { level: 4 }), pit = [0.022, 0.338, 0.05], seat = seatFrom(CAM, bareLens(o.cams[0], PERSON.photos[0].zoom), { z: 0 }), s = seat.k * 1000;
  const T = torso({ pit, s: s * 0.96, wide: 0.176, lean: 3, male: 0.55, neck: 0.05, belly: 0, raise: [0.012, 0], elbow: { L: [0.06, -0.26, -0.01], R: [0.03, -0.26, 0.0] } });
  const trim0 = (f, d, k) => intersect(intersect(intersect(f, silhouette(CAM, OUTLINE, [0, 0.2, 0], d, { round: 0.008, deep: 0.26 }), k), frontCut(LEFT.map(([x, y]) => [x * 1.22, y]), RIGHT, d - 0.012), k), intersect(sideCut([[0.085, -0.01], [0.12, 0.05], [0.155, 0.14], [0.17, 0.25], [0.16, 0.36], [0.14, 0.5], [0.14, 1], [-0.26, 1], [-0.2, 0.5], [-0.195, 0.38], [-0.185, 0.25], [-0.15, 0.1], [-0.08, -0.01]], d, { round: 0.012, deep: 0.3 }), planCut(0.36 - d, 0.24 - d, -0.035, 0.025), 0.04), k);
  // under the mantle: the breast, his covered left shoulder and arm as one thick mass
  const shell = union(0.04, T.field, limb([[0.11, 0.355, -0.045, 0.044], [0.18, 0.352, -0.045, 0.056], [0.204, 0.305, -0.048, 0.078], [0.232, 0.252, -0.046, 0.094]]), ellipsoid([0.25, 0.182, -0.047], [0.106, 0.1, 0.1]), ellipsoid([pit[0], pit[1] - 0.004, pit[2] - 0.022], [0.02, 0.016, 0.02]), limb([[-0.172, 0.3, -0.018, 0.048], [-0.182, 0.235, -0.014, 0.06], [-0.178, 0.18, -0.014, 0.062], [-0.13, 0.12, 0.0, 0.066]]), ellipsoid([0.03, 0.14, 0.01], [0.15, 0.14, 0.11]), ellipsoid([0.02, 0.04, 0.0], [0.11, 0.1, 0.085]));
  const body = trim0(hang(shell, { az: [110, 250], y: [0.02, 0.4], wide: 0.07, amp: 0.009, soft: 24, seed: 13 }), 0.005, 0.016);
  if (parts && parts[0] === 'body') return body;
  const half = (n, c) => { const h = (x, y, z) => c - (n[0] * x + n[1] * z); h.b = [-2, -2, -2, 2, 2, 2]; h.slack = 0; return h; }, laid = (d, cam, line, ...cuts) => cuts.reduce((g, h) => intersect(g, h, 0.012), intersect(offset(body, d), silhouette(cam, line, [0, 0.2, 0], 0, { round: 0 }), 0.006));
  const cloth = laid(0.006, CAM, Q([[84, 296], [92, 360], [98, 446], [118, 464], [150, 438], [200, 402], [262, 386], [300, 384], [340, 420], [362, 472], [400, 415], [450, 345], [540, 262], [640, 180], [700, 150], [770, 130], [850, 40], [920, 40], [1080, 300], [1080, 640], [700, 940], [100, 940], [-20, 640], [-20, 296]]), half([0.683, 0.731], -0.13)),
    behind = laid(0.0065, BACK, [[180, 480], [380, 494], [470, 520], [560, 560], [680, 600], [820, 620], [820, 1000], [180, 1000]], after(-0.05)), aside = laid(0.006, SIDE_R, [[640, 660], [604, 600], [598, 586], [586, 556], [572, 528], [548, 508], [496, 494], [400, 498], [300, 520], [250, 1000], [700, 1000]], half([-1, 0], 0.09));
  const f0 = add(body, [[union(0.0001, cloth, aside, behind), 0.003]]), rolls = [
    // from the brooch: the hem that swings under the strap and up again, the broad fold that falls to the edge, those over the arm, the bunch behind the brooch
    [[645, 186, 13, 0.3], [560, 252, 18, 0.35], [474, 338, 20, 0.35], [404, 426, 20, 0.3], [364, 474, 18, 0.25]], [[326, 412, 15, 0.4], [306, 470, 17, 0.5], [326, 540, 19, 0.6], [390, 574, 19, 0.6], [456, 546, 17, 0.5], [520, 490, 16, 0.45], [580, 400, 15, 0.45], [632, 290, 13, 0.45], [672, 206, 10, 0.4]],
    [[690, 206, 11, 0.4], [672, 290, 15, 0.45], [628, 390, 20, 0.45], [572, 480, 24, 0.45], [532, 570, 25, 0.5], [518, 636, 21, 0.55], [552, 684, 16, 0.5], [600, 714, 11, 0.35]], [[704, 208, 10, 0.4], [718, 300, 16, 0.4], [722, 400, 20, 0.4], [698, 490, 22, 0.35], [656, 566, 20, 0.3], [610, 620, 16, 0.25]],
    [[742, 204, 12, 0.35], [782, 300, 24, 0.35], [806, 420, 30, 0.35], [806, 540, 30, 0.3], [770, 622, 22, 0.3]], [[762, 192, 12, 0.35], [850, 262, 20, 0.4], [908, 370, 26, 0.45], [934, 480, 26, 0.4], [926, 556, 18, 0.3]], [[728, 164, 11, 0.4], [800, 160, 17, 0.55], [862, 148, 17, 0.5]], [[740, 184, 9, 0.4], [820, 196, 12, 0.5], [866, 190, 12, 0.4]],
    // the great folds round the body below
    [[250, 566, 12, 0.4], [300, 656, 19, 0.5], [398, 716, 23, 0.55], [510, 746, 21, 0.5], [620, 742, 17, 0.45], [712, 704, 12, 0.3]], [[222, 640, 14, 0.35], [250, 736, 19, 0.45], [330, 806, 23, 0.5], [424, 846, 23, 0.45], [520, 842, 19, 0.35], [606, 800, 14, 0.25]], [[200, 700, 12, 0.3], [208, 790, 16, 0.3], [260, 846, 16, 0.3]],
    // his right: what comes round the arm and gathers under the strap
    [[116, 470, 14, 0.4], [196, 432, 19, 0.45], [276, 404, 14, 0.4]], [[104, 516, 14, 0.4], [190, 500, 20, 0.5], [262, 470, 14, 0.4]], [[70, 566, 12, 0.35], [134, 566, 17, 0.45], [206, 556, 14, 0.4]], [[84, 622, 13, 0.3], [150, 624, 16, 0.35], [186, 606, 10, 0.3]], [[140, 662, 13, 0.35], [146, 724, 13, 0.3]],
  ];
  let f = add(f0, [[swathe(f0, CAM, { k: 0.005, rolls: rolls.map(Q), pits: [[410, 498, 40, 9, 6, 0.6], [668, 330, 5, 60, 8, 0.6]].map(([x, y, a, b, ...r]) => [180 + x / 1.8, 420 + y / 1.8, a / 1.8, b / 1.8, ...r]) }), 0.005]]);
  const bulge = (cam, l) => limb(l.map(([x, y, r, h]) => { const p = cam.onto(f0, x, y, 0); if (!p) return null; const e = 0.003, g = V.norm([0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return f0(...a) - f0(...b); })); return [...V.mad(p, g, (2 * h - 1) * 0.8 * r / 1000), r / 1000]; }).filter(Boolean));
  f = add(f, [[bulge(SIDE_L, [[474, 442, 8, 0], [546, 476, 13, 0.4], [588, 536, 16, 0.4], [606, 590, 16, 0.3], [602, 636, 10, -0.2]]), 0.006], [bulge(SIDE_L, [[478, 434, 7, 0], [560, 440, 11, 0.4], [610, 474, 14, 0.4], [634, 530, 14, 0.3], [640, 584, 9, -0.2]]), 0.006], [bulge(SIDE_R, [[430, 514, 8, -0.2], [452, 536, 12, 0.25], [490, 572, 15, 0.4], [540, 604, 13, 0.3], [566, 618, 7, -0.2]]), 0.006], [bulge(SIDE_R, [[424, 572, 8, -0.2], [446, 602, 12, 0.25], [484, 638, 15, 0.38], [540, 664, 12, 0.25], [566, 672, 7, -0.2]]), 0.006]]);
  const pen = (l) => Q(l).map(([x, y]) => CAM.onto(f, x, y, 0)).filter(Boolean), cut = (l, deep, w, e = 0.3, cam = null) => { const p = cam ? l.map(([x, y]) => cam.onto(f, x, y, 0)).filter(Boolean) : pen(l); return p.length > 1 && furrow(f, p, deep, w, e); };
  f = carve(f, [
    cut([[660, 214], [640, 300], [596, 400], [548, 470], [514, 560], [500, 640]], 0.008, 0.007), cut([[676, 224], [672, 330], [684, 400], [692, 446]], 0.007, 0.006), cut([[736, 222], [744, 330], [734, 430], [700, 510], [640, 590]], 0.006, 0.008), cut([[764, 214], [832, 290], [868, 390], [888, 490], [896, 580]], 0.007, 0.009), cut([[872, 284], [910, 318], [944, 334]], 0.005, 0.008), cut([[742, 176], [812, 182], [880, 170]], 0.005, 0.007),
    cut([[516, 662], [600, 662], [700, 658], [760, 648]], 0.006, 0.009), cut([[290, 580], [340, 660], [440, 706], [560, 722], [640, 716]], 0.007, 0.009), cut([[232, 636], [280, 726], [370, 790], [470, 812], [560, 800]], 0.008, 0.01), cut([[214, 650], [230, 760], [290, 824], [390, 872]], 0.005, 0.009),
    cut([[120, 490], [200, 466], [274, 434]], 0.006, 0.007), cut([[100, 542], [186, 532], [240, 510]], 0.006, 0.008), cut([[76, 592], [140, 596], [196, 580]], 0.006, 0.008), cut([[84, 320], [80, 430], [92, 530]], 0.006, 0.007), cut([[350, 498], [420, 504], [484, 500]], 0.006, 0.009),
    // the arms from the side, the back: the mantle hangs from his left shoulder to his right flank
    cut([[506, 460], [552, 510], [582, 580], [584, 640]], 0.007, 0.008, 0.3, SIDE_L), cut([[520, 440], [588, 468], [628, 530], [636, 610]], 0.007, 0.008, 0.3, SIDE_L), cut([[410, 540], [470, 590], [540, 626], [580, 632]], 0.007, 0.01, 0.3, SIDE_R), cut([[410, 600], [470, 656], [540, 690]], 0.007, 0.011, 0.3, SIDE_R), cut([[440, 510], [500, 540], [550, 560]], 0.005, 0.009, 0.3, SIDE_R),
    cut([[282, 560], [300, 660], [350, 770], [430, 850]], 0.007, 0.013, 0.3, BACK), cut([[690, 700], [640, 790], [560, 860]], 0.006, 0.013, 0.3, BACK),
  ].filter(Boolean));
  // the strap: flat over the shoulder, a twisted rope from the breast down; the round button; the quiver on his back with its arrows
  const lie = (l, up) => Q(l).map(([x, y, r]) => { const p = CAM.onto(f, x, y, up); return p && [...p, r]; }).filter(Boolean);
  f = add(f, [[limb(lie([[768, 82, 0], [700, 66, 0], [610, 104, 0], [508, 208, 0], [412, 318, 0], [324, 406, 0]].map(([x, y]) => [x, y, 1]), -0.0005).map(([x, y, z]) => [x, y, z, 0.0092])), 0.002], [limb(lie([[790, 100, 1], [712, 84, 1], [626, 126, 1], [528, 228, 1], [432, 336, 1], [336, 424, 1]], -0.001).map(([x, y, z]) => [x, y, z, 0.0085])), 0.002]]);
  const rope = [[322, 400], [282, 456], [240, 544], [204, 622], [176, 700], [160, 750]]; f = add(f, [-1, 0, 1].map((k) => [limb(lie(rope.map(([x, y], i) => [x + 10 * k * Math.cos(1.1 * i + 0.4), y + 5 * k * Math.cos(1.1 * i + 0.4), 1]), 0.0015).map(([x, y, z], i) => [x, y, z, 0.0062])), 0.0012]));
  const knob = CAM.onto(f, ...Q([[684, 165]])[0], 0.003); f = add(f, [[ellipsoid(knob, [0.0185, 0.0185, 0.0105], frameOf(V.norm([0.45, 0.25, 0.86]))), 0.0015]]);
  f = intersect(f, bowl({ a: 0.1, b: 0.09, x: 0.01, z: 0.0, up: 0.2, wide: 0.38, deep: 0.3 }), 0.02);
  const rim = [0.158, 0.424, -0.088], up = V.norm([0.2, 0.96, -0.05]), side = V.norm(V.cross(up, V.norm([-0.35, 0.05, -1]))), deepq = V.cross(side, up), q = (a, b, c) => V.add(rim, V.add(V.mul(side, a), V.add(V.mul(up, b), V.mul(deepq, c))));
  // the case: a round body cut flat at its mouth, a lip, two bands, a knob at the foot; in it seven arrows, their feathers close together
  const foot = V.add(rim, [-0.125, -0.26, -0.04]), axis = V.norm(V.sub(rim, foot)), F = [side[0], up[0], deepq[0], side[1], up[1], deepq[1], side[2], up[2], deepq[2]], lidB = (x, y, z) => V.dot(V.sub([x, y, z], rim), up); lidB.b = [-2, -2, -2, 2, 2, 2]; lidB.slack = 0;
  const bow = (v) => Math.sign(v) * Math.abs(v) ** 0.45, round = (c, a, b, u, v, r) => limb(Array.from({ length: 25 }, (_, i) => { const t = i * Math.PI / 12; return [...V.add(c, V.add(V.mul(u, a * bow(Math.cos(t))), V.mul(v, b * bow(Math.sin(t))))), r]; }));
  const e1 = V.norm(V.sub(side, V.mul(axis, V.dot(side, axis)))), e2 = V.cross(axis, e1), edge = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => limb([0, 0.33, 0.66, 1].map((t) => { const p = V.add(V.lerp(V.mad(rim, axis, 0.05), foot, t), V.add(V.mul(e1, i * (0.026 - 0.008 * t)), V.mul(e2, j * (0.026 - 0.008 * t)))); return [...p, 0.02 - 0.004 * t]; })));
  const quiver = carve(intersect(union(0.012, limb([[...V.mad(rim, axis, 0.05), 0.04], [...V.lerp(rim, foot, 0.5), 0.037], [...foot, 0.032]]), ...edge), lidB, 0.002), [[ellipsoid(rim, [0.036, 0.016, 0.034], F), 0.003]]);
  f = add(f, [[limb([[0.166, 0.362, -0.095, 0.014], [0.157, 0.325, -0.102, 0.017], [0.143, 0.285, -0.112, 0.014]]), 0.01], [quiver, 0.01], [round(q(0, 0.0005, 0), 0.0455, 0.0455, side, deepq, 0.0068), 0.001], [round(q(0, -0.0065, 0), 0.0445, 0.0445, side, deepq, 0.0072), 0.004], ...[0.2, 0.27, 0.78, 0.85].map((t) => [round(V.lerp(rim, foot, t), 0.0455 - 0.012 * t, 0.0455 - 0.012 * t, e1, e2, 0.0042), 0.001]), [ellipsoid(V.mad(foot, axis, -0.034), [0.013, 0.013, 0.013]), 0.004]]);
  f = add(f, [...[-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((i) => {
    const x = i * 0.0068, c = i % 2 ? -0.007 : 0.012, h = 0.081 - 0.0012 * Math.abs(i) - 0.0026 * i + (i % 2 ? 0.005 : 0), lean = 1.08 + 0.02 * Math.abs(i), a = (20 * i) / 57.3, bar = (u, v, lo, hi, r) => [limb([[...q(x * 0.88 + u, lo, c + v), r], [...q(x * lean + u * 1.1, hi, c + v), r]]), 0.0012];
    return [bar(0, 0, -0.016, h, 0.0066), ...[-1, 1].flatMap((e) => [bar(e * 0.0078 * Math.cos(a), e * 0.0078 * Math.sin(a), 0.004, h * 0.94, 0.0042), bar(-e * 0.0074 * Math.sin(a), e * 0.0074 * Math.cos(a), 0.004, h * 0.9, 0.0042)])];
  })]);
  if (!on('head')) return worked(f);
  const head = headClay(o, { ...seat, neck: neckOn(pit, seat.k) });
  // the lock that falls behind his left ear on the shoulder, strand by strand off an enlargement of the photograph (400, 200, 3.75 times): a core as wide as its outline, on it bands that swing across and end in curls round a drilled eye
  const A = (l) => head.to(l), down = V.add(pit, [0.105, 0.075, -0.07]), L = ([x, y]) => [400 + x / 3.75, 200 + y / 3.75], deep = (x, y, P) => { const { o: e, d } = CAM.ray(...L([x, y])); return V.mad(e, d, V.dot(V.sub(P, e), CAM.dir) / V.dot(d, CAM.dir)); };
  const spine = [[330, 330, A([58, -20, -34]), 0.02], [345, 440, A([61, -54, -44]), 0.0225], [385, 560, V.lerp(A([60, -62, -46]), down, 0.4), 0.0235], [425, 680, V.lerp(A([60, -62, -46]), down, 0.75), 0.0245], [440, 770, down, 0.02]].map(([x, y, P, r]) => [...deep(x, y, P), r]), soft = (l) => l.flatMap((p, i) => (i + 1 < l.length ? [...(i ? [] : [p]), p.map((v, k) => 0.75 * v + 0.25 * l[i + 1][k]), p.map((v, k) => 0.25 * v + 0.75 * l[i + 1][k])] : [p])), bent = soft(soft(spine)), core = limb(bent), rest = add(f, [[core, 0.004], [head.field, 0.004]]);
  const band = (l, i, q = {}) => { const k = l.map(([x, y, w, up = 0.3]) => { const g = CAM.onto(rest, ...L([x, y]), 0) || deep(x, y, spine[2]); return [...V.mul(V.mad(g, CAM.dir, up * w / 1000), 1000), w]; }); return [hair.strand((u) => ({ p: k[u].slice(0, 3), n: CAM.dir }), k.map((p, u) => [u, 0, p[3]]), { strands: 4, wind: 0.3, steps: 9, phase: i * 1.7, ...q }), 0.0015]; };
  // the side no photograph shows: the same lock in long strands that wind down round the core
  const wind = Array.from({ length: 7 }, (_, j) => { const n = 20; return [limb(Array.from({ length: n + 1 }, (_, i) => { const t = i / n * (bent.length - 1.001), a = Math.floor(t), u = t - a, P = V.lerp(bent[a], bent[a + 1], u), R = bent[a][3] + (bent[a + 1][3] - bent[a][3]) * u, ax = V.norm(V.sub(bent[Math.min(bent.length - 1, a + 3)], bent[Math.max(0, a - 2)])), back = V.norm(V.mad(V.mul(CAM.dir, -1), ax, V.dot(CAM.dir, ax))), g = (-84 + 28 * j + 34 * (i / n - 0.5) + 7 * Math.sin(i * 1.1 + j * 2)) / 57.3, d = V.add(V.mul(back, Math.cos(g)), V.mul(V.cross(ax, back), Math.sin(g))); return [...V.mad(P, d, R - 0.0022 + 0.0012 * Math.sin(j * 2.4)), 0.0056 + 0.0012 * Math.sin(j * 1.9 + i * 0.5)]; })), 0.001]; });
  f = add(f, [[core, 0.004], ...wind, band([[300, 250, 7, 0], [255, 320, 9], [262, 384, 10], [330, 432, 11], [405, 440, 11], [436, 500, 11], [440, 560, 9], [420, 610, 7, 0]], 1), band([[238, 392, 6, 0], [236, 450, 9], [272, 492, 10], [334, 512, 9], [362, 556, 8.5, 0.5], [338, 604, 8, 0.6], [292, 600, 7, 0.6], [284, 566, 5.5, 0.5]], 2),
    band([[374, 470, 6, 0], [382, 530, 8, 0], [430, 580, 8, 0]], 3), band([[280, 640, 7, 0], [342, 622, 9.5], [420, 606, 11], [500, 616, 11, 0.5], [540, 668, 9.5, 0.6], [520, 722, 8, 0.6], [478, 712, 7, 0.6], [474, 676, 5.5, 0.5]], 4), band([[284, 676, 7, 0], [344, 684, 10], [410, 696, 10.5, 0.5], [470, 738, 10, 0.7], [486, 798, 9, 0.7], [444, 836, 8, 0.7], [402, 810, 7, 0.7], [402, 772, 5.5, 0.6]], 5), band([[300, 722, 6, 0], [336, 776, 8.5, 0.2], [392, 836, 8, 0.2], [430, 868, 6, 0]], 6)]);
  f = carve(f, [[324, 566, 3.2], [502, 676, 3.6], [440, 790, 4.4]].map(([x, y, r]) => { const g = CAM.onto(f, ...L([x, y]), 0); return g && [limb([[...V.mad(g, CAM.dir, 0.006), r / 1000], [...V.mad(g, CAM.dir, -0.009), 0.8 * r / 1000]]), 0.0012]; }).filter(Boolean));
  // the skin over his left nostril is thinner than a cell of the cast: a little clay behind it
  const plug = [[370.6, 298], [373.2, 298.4], [375.8, 298.2]].map(([x, y]) => CAM.onto(head.field, x, y, 0)).filter(Boolean).map((g) => [ellipsoid(V.mad(g, CAM.dir, -0.0019), [0.0014, 0.0014, 0.0014]), 0.0002]);
  const a = add(head.field, [[worked(f), 0.004], ...plug]); a.head = head; return a;
}
/** The turn that brings +z to `n`, +y up. */
function frameOf(n) { const x = V.norm(V.cross([0, 1, 0], n)), y = V.cross(n, x); return [x[0], y[0], n[0], x[1], y[1], n[1], x[2], y[2], n[2]]; }
export const CLOSED = true, BOUNDS = [-0.28, -0.01, -0.24, 0.35, 0.79, 0.22], FINE = 0.38;
/** For the packer (bust.mjs --recipe): `floor` half the width of what the bust stands on, shares of the head, regions of the breast. */
export const RECIPE = { title: 'Аполлон (ЛС-63), бюст', floor: 0.1, regions: { ears: false, hair: 2600, fringe: 2000, more: [
  { name: 'quiver', box: [0.1, 0.37, -0.16, 0.26, 0.54, -0.02], tris: { near: 1100, lite: 420, mid: 150 } },
  { name: 'button', box: [0.1, 0.27, -0.06, 0.26, 0.38, 0.12], tris: { near: 500, lite: 180, mid: 60 } },
  { name: 'crown', box: [-0.17, 0.69, -0.16, 0.14, 0.79, 0.14], tris: { near: 2300, lite: 780, mid: 250 } },
  { name: 'left-curls', box: [0.045, 0.56, -0.14, 0.14, 0.69, 0.07], tris: { near: 1800, lite: 600, mid: 180 } },
  { name: 'right-curls', box: [-0.16, 0.45, 0, -0.045, 0.69, 0.12], tris: { near: 1500, lite: 500, mid: 150 } },
  { name: 'lock', box: [-0.02, 0.41, -0.14, 0.14, 0.56, 0.03], tris: { near: 2400, lite: 800, mid: 240 } },
  { name: 'nape', box: [-0.18, 0.41, -0.17, -0.02, 0.56, 0], tris: { near: 800, lite: 260, mid: 80 } }] } };
