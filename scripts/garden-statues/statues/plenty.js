/** ЛС-64, Plenty (Summer Garden, on its socle COPIA): a head turned hard to her left under a tall crest of scrolls, waves rolled back over the temples, a lock on the bare right shoulder, a mantle from the left one. Photographs of the museum. */
import { M3, V, add, backCloth, bowl, breast, ellipsoid, intersect, limb, mortar, offset, planCut, sideCut, silhouette, socleMesh, torso, union, worked } from '../lib/bust.js';
import { mantle, wrap } from '../lib/mantle.js';
import { photo } from '../lib/photo.js';
import { SPECS } from '../../../src/cities/spb/landmarks/summer-garden/specs.js';
import { bareLens, hair, headClay, neckOn, neckStrokes, person, seatFrom, shape } from '../lib/head/index.js';

const R = 'ls64-izobilie', at = (x0, y0, k) => (...p) => p.map(([x, y, ...r]) => [(x - x0) * k, (y - y0) * k, ...r]), A = at(330, 20, 3), B = at(130, 50, 5), a = (...p) => A(p)[0], b = (...p) => B(p)[0];
export const PERSON = {
  before: (M) => shape(M, { nose: 0.88, neck: 0.95 }),
  photos: [{
    file: `${R}/mainfoto_04.jpg`, zoom: [330, 20, 3], box: [0, 0, 700, 1250], sigma: 2, under: 14,
    pose: { yaw: -65, pitch: -4, roll: 3, s: 3.5, x: 291, y: 795, dist: 2930 },
    marks: {
      'e1.0~': a(487.5, 286), 'e1.8~': a(461, 287), 'n5.0': a(526, 335, 2), 'n6.0': a(520, 343, 2), 'k2~': a(487, 333), 'k3~': a(491, 341),
      'm1.5~': a(481.6, 361), 'm1.0': a(505, 364.5, 3), 'm3.10': a(503, 376, 3), 'g6.10': a(500, 396, 5), 'g7.10': a(492, 407, 4), '@-73,-33,1': a(371, 334, 5), '@-73,-4,3': a(376, 308, 6),
    },
    lines: {
      'e1.1-7~': A([487, 284], [485, 282], [481, 281], [476, 281], [471, 282.2], [467, 284], [463.5, 285.8]), 'e1.9-15~': A([462.5, 288.5], [465.5, 290.5], [470, 293], [475, 295], [480, 295.6], [484, 293.6], [486.5, 290]),
      'e4.2-6~': A([484, 276.5], [480, 275.6], [475, 276], [469, 278], [463, 281.5]), 'e5.2-6~': A([494, 268], [484, 268], [474, 269.6], [463, 272], [452, 276]),
      'n1-4.1': A([520, 300], [521.4, 312], [523.6, 322], [525.6, 330]), 'm1.1-4~': A([500, 363.8], [494, 362.8], [489, 362], [484.6, 361.5]), 'm3.6-9~': A([497, 375.5], [491, 373.5], [486.6, 370], [483.4, 365.5]), 'm3.1-4~': A([500, 354.5], [494, 355.6], [489, 357.2], [485, 359.3]),
      'g8.7-9~': A([424, 406], [447, 413.5], [470, 412.5], [486, 408.5]), 'g9.6~': A([387, 366], [403, 390], [424, 406]),
    },
    outline: { head: [A([526, 185], [531, 205], [533, 235], [533.5, 262], [532, 272])], jaw: [A([518, 350], [514, 362], [509, 375], [504, 388], [500.5, 396], [496, 404])] },
  }, {
    file: `${R}/foto_1_03.jpg`, zoom: [130, 50, 5], box: [0, 0, 600, 900], sigma: 2, under: 14, fixed: ['yaw'], pose: { yaw: -26, pitch: -7, roll: 4, s: 2.6, x: 305, y: 555, dist: 2600 },
    marks: {
      'e1.0~': b(204.5, 162), 'e1.8~': b(185.5, 160), 'e1.0': b(219.5, 163.5), 'e1.8': b(231.5, 162, 2), 'n5.0': b(214, 181, 3), 'n6.0': b(213.5, 186, 3), 'k2~': b(204.5, 181), 'k3~': b(206.5, 184.5), 'k2': b(220, 181.5, 3),
      'm1.5~': b(200.4, 194.4), 'm1.5': b(218.4, 196, 3), 'm1.0': b(210.5, 194.7), 'm3.10': b(211, 202), 'm3.0': b(211.5, 190.5, 4), 'g6.10': b(209, 211, 6), 'g7.10': b(206, 218, 5), 'e5.0~': b(208.6, 163, 5), '@-73,-33,1': b(164, 187, 4), '@-73,-4,3': b(163.5, 171, 5),
    },
    lines: {
      'e1.1-7~': B([203.5, 160], [201.5, 158.2], [198.5, 157], [195.3, 156.6], [192, 157.2], [189.3, 158.3], [187, 159.4]), 'e1.9-15~': B([187.3, 162], [189.6, 163.8], [192.5, 165.3], [195.8, 166.3], [199, 166.4], [201.6, 165.4], [203.6, 163.7]),
      'e1.1-7': B([220.3, 161], [221.6, 159.1], [223.4, 157.8], [225.4, 157.4], [227.4, 157.9], [229.2, 159], [230.6, 160.5]), 'e5.1-6~': B([210, 156], [207, 152.4], [203, 150.4], [197, 150], [191, 151.4], [185, 154.4]),
      'n1-4.1~': B([212.6, 163], [212.4, 169], [212, 174], [211.4, 178]), 'm1.1-4~': B([207.6, 194.2], [205.6, 194], [203.6, 194], [202, 194.2]), 'g8.7-9~': B([176, 208], [183, 215.5], [191, 219], [200, 219.5]), 'g9.6~': B([168, 188], [170.5, 198], [176, 208]), 'm3.6-9~': B([208, 201.8], [205.6, 200.9], [203.6, 199], [201.8, 196.6]),
    },
    outline: { jaw: [B([232.4, 172], [232, 180], [230.6, 188], [228, 197], [224.6, 205], [219, 212.5])] },
  }],
  side: 0.1, push: { 'g11.e4': [null, null, 0], 'g11.e4~': [null, null, 0], 'e5.2': [null, null, 1], 'e5.2~': [null, null, 1], 'e5.4': [null, null, 1], 'e5.4~': [null, null, 1], 'e5.6': [null, null, 1], 'e5.6~': [null, null, 1] },
  eyeLeft: { ahead: true }, eyeRight: { ahead: false }, eye: { up: 2.2, low: 1, high: 4.2, bag: 0.8 }, lips: { up: 1.5, low: 2.7, back: 1.2, full: 1 }, part: 1.6,
  ear: { flare: 14, roll: 6, lobe: 0.9 },
  drill: [{ head: 'nostril' }],
  strokes: [
    // long calm lids, a short full upper lip, a cushion of a lower one, a broad heavy jaw and a round chin
    { photo: 1, on: B([213, 157], [209, 150], [203, 147], [196, 146.6], [189, 148.4], [182.5, 152.5]), h: 1.2, w: 9, ends: [0.15, 0.4], fold: 'brow' }, { photo: 1, on: B([218, 158], [221, 152], [225, 150], [229, 151.5], [232, 155]), h: 1, w: 8, ends: [0.15, 0.4], fold: 'brow' }, { photo: 1, on: B([211, 159.5], [207, 153.8], [202, 152], [195, 152], [188, 154.8]), h: -1.2, w: 6, ends: [0.2, 0.4], fold: 'pit' },
    { photo: 1, on: B([204, 204.4], [211, 205.2], [216, 203.6]), h: -1.3, w: 5, ends: [0.2, 0.2], fold: 'm' },
    { photo: 1, on: B([208, 211]), h: 2, w: 12, fold: 'm' }, { photo: 1, on: B([175, 180], [177, 190], [184, 202]), h: 2.4, w: 14, ends: [0, 0], fold: 'm' },
    ...neckStrokes({ k: 0.4, r: 0.4, apple: 0, pit: 0.7, clav: 0.7 })],
  hair(o) {
    const { mass, lay, lock, from, tuft, hash, aim, lineOf, drawn, smoothstep } = hair, J = (i, k, a) => (hash(i, k, 64) - 0.5) * a;
    // parted in the middle and rolled back over the temples in deep waves to a roll in the nape; on it stands the crest
    // her left temple stands on the outline of the garden photograph, too steep to be read: it is the right one, a little higher
    const right = lineOf(o, A([508, 201.5], [495, 209.5], [480, 219], [466, 227], [452, 231], [442, 241], [428, 249], [412, 258], [396, 269], [380, 280], [364, 284]), { rest: [[99, 6], [110, -20], [122, -46], [140, -53], [180, -57]] }), line = (az) => right(-Math.abs(az)) + (az > 0 ? 2 * Math.sin(Math.min(az, 90) / 28.7) : 0);
    const G = mass(o.skin, o.G, line, (az, el, over) => (9 + 13 * smoothstep(35, 80, Math.abs(az)) * (1 - 0.3 * smoothstep(115, 150, Math.abs(az)))) * (0.6 + 0.4 * smoothstep(0, 14, over)), 8, 1.4); o.G = G;
    const to = aim(o, 0, { line, G }), to1 = aim(o, 1, { line, G });
    const L = drawn(G, to, [
      { on: A([508, 199], [495, 208], [480, 220], [462, 226], [446, 216], [432, 196], [418, 182], [404, 176]), w: 8, lift: 5.6 }, { on: A([502, 192], [487, 201], [474, 213], [460, 217], [449, 206], [440, 190], [432, 174]), w: 6.5, lift: 4 }, { on: A([495, 184], [480, 193], [468, 202], [458, 201], [452, 187], [450, 170]), w: 6, lift: 4 }, { on: A([486, 176], [474, 180], [464, 174], [460, 160]), w: 5, lift: 2.6 },
      { on: A([454, 235], [435, 240], [418, 234], [406, 219], [398, 202], [384, 193], [370, 199]), w: 9, lift: 5.6 }, { on: A([444, 244], [424, 249], [408, 241], [396, 226], [390, 210], [378, 202]), w: 7.5, lift: 3.4 }, { on: A([430, 252], [408, 257], [393, 249], [383, 234], [378, 215], [366, 205], [350, 206]), w: 9, lift: 5.6 }, { on: A([418, 260], [396, 265], [376, 257], [365, 241], [360, 224], [348, 213]), w: 7.5, lift: 3.4 },
      { on: A([408, 267], [386, 272], [364, 264], [351, 247], [345, 229], [332, 217], [316, 214]), w: 9, lift: 5.6 }, { on: A([396, 275], [374, 279], [354, 272], [340, 254], [331, 238], [318, 227]), w: 7.5, lift: 3.4 }, { on: A([384, 281], [362, 285], [342, 277], [328, 259], [314, 244], [300, 234]), w: 9, lift: 5.4 },
      { on: A([346, 290], [334, 285], [322, 270], [307, 255], [294, 247]), w: 8.5, lift: 4.4 }, { on: A([346, 304], [333, 300], [318, 290], [302, 276], [289, 266]), w: 9, lift: 5.2 }, { on: A([352, 320], [338, 314], [322, 305], [304, 295], [291, 284]), w: 8, lift: 3.4 }, { on: A([360, 335], [344, 329], [326, 319], [308, 308]), w: 9, lift: 5 },
      { on: A([356, 196], [342, 200], [326, 202], [310, 206]), w: 6, lift: 5 }, { on: A([352, 182], [336, 184], [320, 190], [304, 198]), w: 6.5, lift: 6 },
    ], { seed: 2, both: false }), R = drawn(G, to1, [
      { on: B([210, 122], [206, 115], [198, 110], [190, 109]), w: 8, lift: 3.4 }, { on: B([212, 115], [206, 108.5], [198, 105], [189, 105.5]), w: 7.5, lift: 3 }, { on: B([206, 122], [201, 117], [194, 114], [187, 114.5]), w: 7, lift: 3.8 },
    ], { seed: 3, both: false }); for (const l of [...L, ...R]) Object.assign(l, { strands: 4, deep: 1.25, round: 0.42, twist: 0.35 });
    // the same waves on her left side, which no photograph shows: other lengths, another swing
    const other = []; for (let i = 0; i < 12; i++) { const az0 = 12 + 8.4 * i, end = 56 - 8 * i, k = []; for (let j = 0; j <= 9; j++) { const t = j / 9, az = az0 + (92 - 3 * i) * t, el = (line(az0) + 2) * (1 - t) + end * t + (4 + 5 * Math.sin(Math.PI * t)) * Math.sin(6 * t + 0.5 * i + J(i, 5, 0.8)) * Math.min(1, 4 * t); k.push([az, Math.max(el, line(Math.min(az, 180)) + 1.5), (i % 2 ? 3.4 : 5.4) * Math.min(1, 0.35 + 3 * t), (i % 2 ? 8 : 10) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t + 0.15)))]); } other.push(lock(G, k, { strands: 4, deep: 1.25, round: 0.42, twist: 0.35, seed: i + 300 })); }
    const seen = [...L, ...R, ...other], go = from(G, [180, -6]), waves = [], near = (az, el) => L.near(az, el) || R.near(az, el) || (az > 14 && az < 118 && el > line(az) && el < 60);
    for (let i = 0; i < 34; i++) for (const r of [0, 1]) {
      const b = (i + 0.5 * r + J(i, 20 + r, 0.5)) / 34 * 360 - 180; let d1 = 0; for (let d = 14; d < 170; d++) { const [az, el] = go(b, d); if (el > line(az) + 1) d1 = d; else if (d > 40) break; } if (d1 < 26) continue;
      const n = Math.max(5, Math.round((d1 - 16) / 7)), ph = 1.4 * Math.sin(b / 33) + J(i, 30, 0.9), k = [], W = 7.5 * (1 + J(i, 31 + r, 0.8)); for (let j = 0; j <= n; j++) { const t = j / n, d = d1 - (d1 - 16) * t, a = b + (6 + J(i, 32, 4)) * Math.sin(6.2832 * d / 46 + ph) * smoothstep(0, 0.2, t) / Math.max(0.6, Math.sin(d / 57.3)), [az, el] = go(a, d); k.push([az, el, (r ? 1.6 : 4) * smoothstep(0, 0.15, t) + 0.4, W * (0.45 + 0.55 * smoothstep(0, 0.2, t)) * Math.max(0.5, Math.min(1, Math.sin(d / 57.3) * 1.15))]); }
      waves.push(lock(G, k, { round: 0.5, strands: 3, deep: 1.2, twist: 0.4, lean: J(i, 34, 0.8), seed: i + 40 * r }));
    }
    lay(o.skin, [...waves.map((w) => { let j = 0; for (let i = 0; i < w.pts.length; i++) { const g = G.at(w.pts[i].slice(0, 3).map((v) => v / 1000)); if (near(g[0], g[1])) j = i; } const pts = w.pts.slice(j); if (j) pts[0] = [...pts[0].slice(0, 3), 0.6, pts[0][4] * 0.6]; return { ...w, pts }; }).filter((w) => w.pts.length > 3), ...seen]);
    // the roll in the nape, wound across
    const bun = tuft({ c: [-4, -14, -98], rx: 38, rz: 32, R: M3.rotZ(86), rows: [[-54, 0], [-50, 0.42], [-32, 0.84], [0, 1], [32, 0.84], [50, 0.42], [54, 0]] }), coils = []; for (let i = 0; i < 11; i++) { const k = [], w = 10 * (1 + J(i, 70, 0.7)); for (let j = 0; j <= 9; j++) { const t = 0.05 + 0.9 * j / 9; k.push(bun.on(i / 11 * 360 - 60 * t + 10 * Math.sin(5 * t + i), t, 3.6 * Math.min(1, 6 * t, 6 * (1 - t)), w * (0.5 + 0.5 * Math.sin(Math.PI * t)))); } coils.push(hair.at(k, { strands: 3, deep: 1.5, lean: J(i, 71, 1.2), seed: i + 200 })); } lay(bun, coils);
    return [[bun, 0.003], [crest(o), 0.002]];
  },
};

/** The crest: a tall crown of two great leaves that meet in a ridge over the brow, their edges rolled into scrolls; measured on both photographs. */
function crest(o) {
  const { tuft, lay, hash } = hair, m = tuft({ c: [-5, 58, -2], rx: 86, rz: 60, edge: 1.2, rows: [[-14, 0.5], [-12, 0.8], [-6, 0.96], [4, 1], [52, 1.0, -2, 2], [80, 0.94, -3, 4], [96, 0.85, -3, 7], [111, 0.71, -3, 11], [125, 0.53, -4, 16], [136, 0.34, -5, 21], [143, 0.17, -6, 25], [147, 0, -6, 27]] });
  // a pixel of a photograph on the skin of the crest: the nearest of its points that look at the camera
  const eye = [0, 1].map((k) => { const c = o.cams[k], [zx, zy, zs] = o.p.photos[k].zoom, l = []; for (let i = 0; i < m.pos.length; i += 3) { const p = [m.pos[i], m.pos[i + 1], m.pos[i + 2]], n = [m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]], q = c.project(...p.map((v, j) => v + 0.5 * n[j])), d = V.dot(n, c.R[2]); if (Math.abs(d) < 0.03) continue; l.push([q[0] / zs + zx, q[1] / zs + zy, p, d]); } const s = Math.sign(l.reduce((a, q) => (q[2][2] > 40 ? a + q[3] : a), 0)); return l.filter((q) => q[3] * s > 0.03); });
  const on = (k, x, y) => { let b = null, d = 1e9; for (const q of eye[k]) { const e = Math.hypot(q[0] - x, q[1] - y); if (e < d) { d = e; b = q[2]; } } return b; };
  const S = (k, l, w, lift, x = {}) => { const p = l.map(([u, v]) => on(k, u, v)), n = p.length - 1; return hair.at(p.map((q, i) => [...q, lift * (i && i < n ? 1 : 0.6), w * (i === n ? 0.6 : i ? 1 : 0.75)]), { round: 0.5, strands: 2, deep: 1, twist: 0.1, seed: Math.round(l[0][0] + l[0][1]), ...x }); }, mir = (l) => l.map((q) => q);
  const list = [
    // the rim of the leaf on her right side, from the ear up to the point, and the hook it ends in
    S(0, [[334, 190], [337, 160], [344, 132], [356, 108], [374, 90], [396, 74], [420, 59], [444, 50], [462, 52]], 10, 8), S(0, [[438, 50], [431, 58], [430, 67], [437, 71], [443, 66]], 6, 7), S(0, [[345, 176], [349, 150], [358, 126], [370, 108]], 7, 4),
    // the folds that run down from the point to the middle of the brow
    S(0, [[462, 48], [468, 70], [466, 98], [455, 124], [444, 148]], 10, 7, { strands: 1 }), S(0, [[478, 46], [483, 72], [481, 100], [472, 128], [460, 152]], 11, 8, { strands: 1 }), S(0, [[448, 80], [450, 104], [441, 128], [432, 150]], 9, 5, { strands: 1 }), S(0, [[430, 84], [434, 108], [430, 130], [424, 150]], 8, 3.5, { strands: 1 }),
    // the great scroll over the temple, a shell of acanthus under it
    S(0, [[426, 156], [431, 136], [425, 116], [408, 104], [388, 103], [372, 112], [366, 127], [372, 141], [385, 144], [393, 135]], 9, 6), S(0, [[416, 152], [417, 136], [410, 122], [398, 117], [388, 122]], 8, 4), S(0, [[356, 170], [362, 154], [376, 148], [390, 150], [396, 162], [404, 170]], 8, 7), S(0, [[352, 190], [362, 176], [376, 172], [388, 178], [398, 184]], 8, 6), S(0, [[424, 160], [412, 172], [398, 180], [384, 192]], 8, 5), S(0, [[446, 154], [432, 164], [418, 176], [408, 188]], 8, 5), S(0, [[372, 188], [360, 196], [350, 208]], 8, 5), S(0, [[466, 156], [452, 162], [440, 174]], 7, 4), S(0, [[410, 164], [416, 176], [408, 188]], 6, 3),
    // the other leaf, as the second photograph shows it
    S(1, [[210, 62], [218, 65], [226, 74], [231, 88], [233, 104], [233, 118]], 9, 6), S(1, [[218, 66], [223, 72], [223, 79], [219, 80], [217, 76]], 4, 7), S(1, [[208, 64], [209, 80], [213, 96], [220, 110]], 10, 6, { strands: 1 }), S(1, [[215, 80], [217, 94], [224, 107]], 9, 4, { strands: 1 }), S(1, [[221, 116], [220, 102], [225, 94], [231, 96], [231, 104], [226, 107]], 7.5, 7), S(1, [[204, 62], [204.5, 78], [206, 94], [209, 108]], 6, 9, { strands: 1 }),
    { hole: on(0, 397, 128), r: 5, deep: 7 }, { hole: on(0, 383, 157), r: 4, deep: 6 }, { hole: on(0, 436, 76), r: 4, deep: 5 }, { hole: on(0, 372, 184), r: 4, deep: 5 }, { hole: on(1, 220, 86), r: 4, deep: 5 }, { hole: on(1, 228, 101), r: 3.5, deep: 5 },
  ];
  // her left side behind what is seen, and the back: broad plain flutes from the foot to the point
  for (let i = 0; i < 13; i++) { const az = 78 + 17 * i + 6 * (hash(i, 3, 9) - 0.5), k = []; for (let j = 0; j <= 7; j++) { const t = 0.16 + 0.76 * j / 7; k.push(m.on(az + 5 * Math.sin(3 * t + i), t, 3.4 * Math.min(1, 4 * (t - 0.12), 5 * (0.98 - t)), 11 * (1 - 0.55 * t))); } if (az < 262) list.push(hair.at(k, { round: 0.8, strands: 2, deep: 0.7, twist: 0, seed: i + 500 })); }
  lay(m, list); return m;
}

const CAM = photo({ eye: [-0.051, 0.549, 2.919], yaw: -0.84, pitch: 5.49, roll: -0.1, focal: 3367.3, size: [869, 1200] });
export const PHOTOS = [{ file: PERSON.photos[0].file, cam: CAM, crop: [70, 15, 780, 1190] }];
export const SOCLE = () => socleMesh(SPECS[45].socle || { h: 0.197, w: 0.218, plinth: 0.245, cap: 0.72, waist: 0.485, text: 'COPIA' });
const OUTLINE = [[335, 345], [318, 365], [290, 395], [285, 430], [262, 455], [235, 475], [205, 505], [165, 540], [130, 565], [120, 600], [119, 635], [113, 660], [113, 700], [121, 740], [130, 770], [165, 795], [225, 828], [275, 840], [300, 858], [330, 885], [365, 905], [380, 910], [510, 910], [560, 880], [610, 828], [640, 795], [655, 775], [700, 752], [728, 725], [736, 700], [728, 680], [730, 640], [727, 605], [700, 580], [688, 555], [665, 520], [650, 490], [620, 475], [590, 455], [560, 440], [530, 425], [505, 408], [495, 395], [490, 340]];

export function build({ parts = null } = {}) {
  const on = (n) => !parts || parts.includes(n), o = person(PERSON, { level: 4 }), pit = [-0.02, 0.365, 0.02], seat = seatFrom(CAM, bareLens(o.cams[0], PERSON.photos[0].zoom), { z: -0.02 }), s = seat.k * 1060, look = (yaw, pitch) => M3.mul(M3.rotY(yaw), M3.rotX(-pitch)), at3 = (x, y, z) => { const r = CAM.ray(x, y); return V.mad(r.o, r.d, (z - r.o[2]) / r.d[2]); };
  const T = torso({ pit, s, wide: 0.185, male: 0, neck: 0.05 }), L = breast([0.072, 0.236, 0.047], look(12, -4), 0.053 * s), Q = breast([-0.104, 0.233, 0.045], look(-14, -4), 0.055 * s), head = headClay(o, { ...seat, neck: neckOn(pit, seat.k) }, on('head') ? {} : { hair: null });
  const arm = (d, x, w) => limb([[0.17 * d - 0.01, 0.35, -0.04, 0.055], [x * d - 0.01, 0.28, -0.03, w], [x * d - 0.01, 0.19, -0.02, w + 0.006], [(x - 0.035) * d - 0.01, 0.1, -0.01, w], [0.09 * d, 0.03, 0, 0.07]]), slope = (d) => limb([[0.05 * d - 0.015, 0.415, -0.04, 0.03], [0.113 * d - 0.015, 0.373, -0.035, 0.034], [0.17 * d - 0.012, 0.35, -0.04, 0.045]]);
  const body = add(T.field, [[L.field, 0.045], [Q.field, 0.042], [slope(1), 0.03], [slope(-1), 0.03], [arm(1, 0.205, 0.066), 0.03], [arm(-1, 0.2, 0.07), 0.022], [ellipsoid([-0.196, 0.305, -0.012], [0.07, 0.07, 0.068]), 0.03]]);
  const inner = silhouette(CAM, OUTLINE.map(([x, y]) => (y < 470 ? [x + (x < 400 ? -26 : 26), y - 18] : [x, y])), [0, 0.2, 0]), cut = (f, d, k) => intersect(intersect(intersect(f, offset(inner, -d), k), sideCut([[0.085, -0.01], [0.125, 0.05], [0.165, 0.14], [0.185, 0.25], [0.175, 0.36], [0.16, 0.5], [0.16, 1], [-0.25, 1], [-0.2, 0.5], [-0.15, 0.38], [-0.135, 0.25], [-0.12, 0.1], [-0.085, -0.01]], d), k), planCut(0.29, 0.2, -0.01), k), flesh = cut(body, 0.008, 0.03);
  const heap = cut(union(0.05, offset(body, 0.004), ellipsoid([0.0, 0.1, 0.015], [0.25, 0.12, 0.1]), arm(1, 0.21, 0.07), arm(-1, 0.205, 0.072)), 0.008, 0.045), base = wrap(heap, { axis: [[0, 0.42, -0.02], [0, 0.25, -0.02], [0, -0.02, 0]], reach: 0.45, cell: 0.007, soft: 3 });
  const cloth = mantle(base, {
    photo: CAM, step: 0.003, half: 0.0045, belly: 0.2, close: 0.004, spread: 0.05, against: flesh, clear: 0.002, sleek: 12,
    top: [...[[131, 566], [123, 600], [125, 632], [146, 666], [176, 698], [205, 712], [236, 697], [267, 680], [292, 692], [322, 711], [360, 707], [410, 690], [460, 668], [508, 648], [540, 630], [555, 598], [562, 550], [562, 502], [556, 474], [540, 452], [516, 430]], { t: 110, y: 0.42 }, { t: 160, y: 0.422 }, { t: 200, y: 0.42 }, { t: 235, y: 0.4 }, { t: 258, y: 0.35 }],
    bottom: [{ t: 0, y: 0 }, { t: 90, y: 0 }, { t: 180, y: 0 }, { t: 270, y: 0 }], hem: { top: { r: 0.0022, turn: 60 } },
    lines: [
      // under her right breast the edge is turned down; two flat folds under it swing up to the left shoulder
      { lap: [[228, 716], [274, 734], [330, 734], [400, 723], [470, 701], [522, 675], [558, 640]], h: [0.006, 0.018, 0.022, 0.022, 0.018, 0.006], ends: 0.02 }, { dart: [[268, 684], [250, 700], [228, 708]], h: 0.008, w: 0.01 }, { ridge: [[268, 686], [280, 704], [276, 728]], h: 0.008, w: 0.01 },
      { lap: [[206, 724], [256, 747], [320, 762], [400, 766], [462, 757], [512, 732], [546, 692], [567, 640], [580, 590], [590, 540]], h: [0.006, 0.016, 0.02, 0.018, 0.022, 0.026, 0.022, 0.008], ends: 0.02 },
      // the great roll: from the right arm across the body and up over the left one, everything below it in its shadow
      { lap: [[122, 662], [160, 706], [205, 746], [260, 777], [320, 802], [376, 825], [414, 836], [452, 825], [492, 801], [532, 786], [572, 774], [606, 745], [627, 705], [646, 655], [659, 600], [658, 545]], h: [0.012, 0.022, 0.028, 0.03, 0.032, 0.034, 0.034, 0.028, 0.012], ends: 0.02 },
      { lap: [[226, 818], [286, 844], [345, 850], [402, 844], [446, 830]], h: [0.01, 0.018, 0.018, 0.006], ends: 0.02 }, { lap: [[436, 852], [500, 849], [552, 840], [606, 828]], h: [0.006, 0.02, 0.022, 0.016], ends: 0.035 }, { lap: [[546, 838], [572, 806], [598, 766], [616, 722]], h: [0.006, 0.018, 0.018, 0.006], up: [-1, -0.4], ends: 0.02 },
      { lap: [[116, 672], [124, 708], [140, 750], [160, 786]], h: [0.008, 0.016, 0.016, 0.006], up: [1, -0.4], ends: 0.02 }, { lap: [[134, 682], [158, 730], [190, 772], [224, 806]], h: [0.006, 0.016, 0.018, 0.006], up: [1, -0.5], ends: 0.02 },
      { ridge: [[322, 858], [352, 880], [392, 900]], h: 0.012, w: 0.013 }, { dart: [[350, 854], [386, 882], [428, 900]], h: 0.01, w: 0.01 }, { ridge: [[392, 858], [440, 878], [500, 890], [540, 882]], h: 0.012, w: 0.015 },
      { ridge: [[132, 701], [151, 756], [206, 811], [283, 844]], h: 0.012, w: 0.014 }, { dart: [[165, 720], [202, 778], [253, 819]], h: 0.01, w: 0.01 }, { lap: [[393, 854], [481, 872], [584, 824], [650, 784]], h: [0.008, 0.018, 0.018, 0.008], ends: 0.03 },
      // over her left shoulder and arm
      { ridge: [[576, 470], [610, 526], [624, 590], [612, 652], [584, 706], [540, 752]], h: 0.012, w: 0.016 }, { dart: [[566, 480], [592, 526], [604, 585], [596, 640]], h: 0.007, w: 0.012 }, { lap: [[676, 556], [684, 610], [678, 670], [664, 724], [652, 774]], h: [0.006, 0.014, 0.018, 0.014, 0.006], up: [-1, 0], ends: 0.02 }, { dart: [[722, 608], [712, 650], [696, 700], [676, 742]], h: 0.012, w: 0.012 }, { ridge: [[732, 690], [712, 722], [682, 752]], h: 0.01, w: 0.013 }, { dart: [[628, 706], [634, 742], [646, 776]], h: 0.01, w: 0.01 }, { ridge: [[650, 500], [679, 588], [665, 676], [613, 749]], h: 0.014, w: 0.015 }, { dart: [[634, 520], [660, 600], [647, 670], [602, 735]], h: 0.01, w: 0.01 }, { ridge: [[690, 566], [702, 610], [698, 660], [686, 710]], h: 0.01, w: 0.013 },
      // round the arms, where no photograph looks: long falls from the shoulders, the stuff gathered under them
      { lap: [{ t: 64, y: 0.36 }, { t: 73, y: 0.27 }, { t: 66, y: 0.17 }], h: [0.004, 0.011, 0.008], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 86, y: 0.375 }, { t: 97, y: 0.28 }, { t: 88, y: 0.16 }], h: [0.007, 0.014, 0.01], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 112, y: 0.37 }, { t: 118, y: 0.27 }, { t: 106, y: 0.14 }], h: [0.006, 0.012, 0.009], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 68, y: 0.125 }, { t: 90, y: 0.09 }, { t: 116, y: 0.085 }], h: [0.006, 0.013, 0.008], ends: 0.03 },
      { lap: [{ t: 268, y: 0.3 }, { t: 262, y: 0.24 }, { t: 270, y: 0.15 }], h: [0.007, 0.013, 0.01], ends: 0.04, up: [1, 0] }, { lap: [{ t: 292, y: 0.125 }, { t: 270, y: 0.09 }, { t: 244, y: 0.085 }], h: [0.006, 0.013, 0.008], ends: 0.03 },
    ],
  });
  // clay behind the free edge of the mantle all the way round, so that it does not gape
  const sheet = add(offset(heap, -0.02), [[cloth.field, 0.002]]), fill = (l) => limb(l.map(([x, y, r]) => { const p = CAM.onto(sheet, x, y, -r - 0.002); return p && [...p, r]; }).filter(Boolean));
  let f = add(union(0.004, offset(heap, -0.014), flesh), [[fill([[532, 434, 0.012], [552, 456, 0.013], [568, 478, 0.014], [573, 520, 0.015], [572, 570, 0.017], [563, 612, 0.018], [546, 638, 0.018], [508, 658, 0.018], [460, 680, 0.02], [410, 701, 0.02], [360, 718, 0.019], [322, 721, 0.017], [292, 703, 0.014], [268, 692, 0.01], [236, 708, 0.012], [205, 723, 0.013], [173, 708, 0.013], [142, 676, 0.013], [122, 640, 0.012]]), 0.004], [cloth.field, 0.002]]);
  // where its edge dives over her left shoulder: clay up to the level of the cloth
  f = add(f, [[[0.122, 0.402, -0.002], [0.122, 0.402, -0.012], [0.121, 0.4025, -0.025], [0.115, 0.402, -0.043]], [[0.14, 0.39, -0.002], [0.1435, 0.39, -0.016], [0.143, 0.39, -0.03], [0.14, 0.39, -0.046]], [[0.104, 0.412, 0], [0.103, 0.412, -0.014], [0.099, 0.412, -0.03]]].map((l) => [limb(l.map(([x, y, z]) => [x - 0.0112, y - 0.0112, z, 0.016])), 0.004]));
  const back = add(backCloth(heap, { z: -0.045, lift: 0.02, top: 0.425, wide: 0.08, amp: 0.013, seed: 12 }), [[limb([[-0.215, 0.32, -0.05, 0.01], [-0.19, 0.36, -0.062, 0.012], [-0.135, 0.4, -0.085, 0.015], [-0.065, 0.422, -0.11, 0.016], [0.02, 0.424, -0.112, 0.016], [0.1, 0.41, -0.09, 0.015], [0.17, 0.38, -0.06, 0.013], [0.205, 0.34, -0.045, 0.011]]), 0.01]]);
  f = intersect(union(0.006, f, back), silhouette(CAM, OUTLINE, [0, 0.2, 0], -0.005), 0.005); f = intersect(f, bowl({ a: 0.125, b: 0.1, up: 0.16, wide: 0.38, deep: 0.26 }), 0.015);
  // the black slits between a free edge and what lies under it, too narrow for a chisel, are stopped
  const open = f; f = union(0.0006, f, ...mortar(f, [[0.06, 0.2, -0.1, 0.24, 0.43, 0.16], [-0.26, 0.13, -0.08, -0.1, 0.3, 0.16]], { r: 0.0055, cell: 0.0025, sink: 0.003 }));
  if (!on('head')) return worked(f);
  const bed = add(open, [[head.field, 0.004]]), lie = (x, y, up, z = -0.03) => CAM.onto(bed, x, y, up) || at3(x, y, z), put = (l) => l.map(([x, y, r, z]) => [...(z === undefined ? lie(x, y, r * 0.35) : at3(x, y, z)), r]);
  f = add(f, [
    ...hair.tress([[...head.to([-34, -50, -72]), 0.016], ...put([[326, 372, 0.02, -0.036], [309, 402, 0.022, -0.03], [303, 430, 0.02, -0.022], [282, 453, 0.0155], [258, 470, 0.013], [240, 485, 0.01]])], { locks: 5, strands: 3, fan: 2.3, face: V.norm([-0.5, 0.2, 0.82]), wave: 1, waves: 2.4, loose: 1, seed: 6, wide: 0.54 }),
  ]);
  const a = add(union(0.014, head.field, flesh), [[worked(f), 0.004]]); a.head = head; return a;
}
export const CLOSED = true, BOUNDS = [-0.34, -0.01, -0.21, 0.33, 0.79, 0.22], FINE = 0.39;
/** For the packer (bust.mjs --recipe): `floor` half the width of what the bust stands on, shares of the head. */
export const RECIPE = { title: 'Изобилие (ЛС-64), бюст', floor: 0.09, regions: { hair: 5200, fringe: 1900, more: [] } };
