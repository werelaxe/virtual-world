/** ЛС-62, Caesonia (Summer Garden): curls piled up over the brow with a loose lock on it, puffs of hair over the ears, a chain of jewelled links across the breast to a brooch, a mantle with a broad lapel. Photographs of the museum. */
import { M3, V, add, backCloth, bowl, breast, crease, ellipsoid, intersect, limb, mortar, offset, planCut, sideCut, silhouette, socleMesh, torso, union, worked } from '../lib/bust.js';
import { mantle, wrap } from '../lib/mantle.js';
import { photo } from '../lib/photo.js';
import { SPECS } from '../../../src/cities/spb/landmarks/summer-garden/specs.js';
import { smoothstep } from '../../horse-tamers/lib/sdf.js';
import { bareLens, hair, headClay, neckOn, neckStrokes, person, seatFrom, shape } from '../lib/head/index.js';

const R = 'ls62-cezoniya', at = (x0, y0, k) => (...p) => p.map(([x, y, ...r]) => [(x - x0) * k, (y - y0) * k, ...r]), A = at(180, 20, 3), B = at(50, 5, 5), a = (...p) => A(p)[0], b = (...p) => B(p)[0];
export const PERSON = {
  before: (M) => shape(M, { nose: 0.84, neck: 0.95 }),
  photos: [{
    file: `${R}/mainfoto_04.jpg`, zoom: [180, 20, 3], box: [0, 0, 1140, 1200], sigma: 2, under: 9,
    pose: { yaw: -50, pitch: -4, roll: 4, s: 4.6, x: 510, y: 564, dist: 2930 },
    marks: {
      'e1.0~': a(433, 208), 'e1.8~': a(392, 201), 'n5.0': a(485, 257, 2), 'n6.0': a(478, 271.5, 3), 'n3.0': a(481, 233, 3), 'k2~': a(438, 262), 'k3~': a(445, 269),
      'm1.5~': a(427, 298.5), 'm1.0': a(457, 300, 3), 'm1.5': a(463, 303, 5), 'm3.10': a(456, 317, 3), 'g6.10': a(459, 356, 5), 'g7.10': a(447, 367, 5), '@-75,28,-5': a(282, 196, 5), '@-73,-33,1': a(317, 268, 5), '@-73,-4,3': a(310, 235, 6),
    },
    lines: {
      'e1.1-7~': A([432, 205], [428, 201.5], [421, 198.8], [414, 198.2], [407, 199.4], [400, 201], [394, 201.5]), 'e1.9-15~': A([393, 203], [397, 206], [403, 210], [410, 214], [418, 216], [425, 214], [431, 210]),
      'e4.2-6~': A([429, 193], [421, 188], [412, 187], [403, 190], [395, 194]), 'e5.2-6~': A([438, 188], [428, 180], [414, 178], [400, 181], [388, 188]),
      'n1-4.1': A([468, 214], [474, 229], [478, 238], [482, 250]), 'm3.6-9~': A([452, 317], [444, 314], [436, 308], [430, 302]), 'm3.1-4~': A([452, 290], [445, 291], [437, 293], [430, 297]), 'm1.1-4~': A([453, 300], [446, 299], [438, 298.5], [431, 298.5]), 'g8.7-9~': A([356, 328], [385, 350], [415, 362], [438, 367]),
    },
    outline: { head: [A([481, 100], [483, 130], [486, 150], [488, 165])], jaw: [A([481, 225], [479, 233]), A([479, 275], [478, 290], [475, 305], [470, 320], [465, 336], [461, 349], [457, 358])], hair: [A([296, 86], [340, 73], [386, 69])] },
  }, {
    file: `${R}/foto_1_03.jpg`, zoom: [50, 5, 5], box: [0, 0, 850, 975], sigma: 2, under: 9, pose: { yaw: 10, pitch: -4, roll: 3, s: 3.66, x: 430, y: 520, dist: 2600 },
    marks: {
      'e1.0~': b(113, 108), 'e1.8~': b(92.5, 109), 'e1.0': b(134, 110), 'e1.8': b(159, 112), 'n5.0': b(119, 134, 3), 'n6.0': b(118.5, 141, 3), 'k2~': b(110.3, 135), k2: b(129.6, 136.5), 'k3~': b(112, 139), k3: b(128.6, 140),
      'm1.5~': b(108, 151.5), 'm1.5': b(134.5, 154.5), 'm1.0': b(119, 152.5), 'm3.0': b(119.5, 147.5, 4), 'm3.10': b(120.5, 161), 'g6.10': b(122.5, 181, 6), 'g7.10': b(123.5, 190.5, 4), 'e5.0~': b(115.3, 114, 5), 'e5.0': b(127, 116, 5), '@73,-33,1': b(171, 141, 6),
    },
    lines: {
      'e1.1-7~': B([112, 107.4], [109.5, 106.4], [106, 105.2], [102, 104.9], [98.5, 105.4], [95.5, 106.6], [93.5, 108]), 'e4.2-6~': B([110, 102.8], [106.4, 100.8], [102, 100.2], [98, 101], [94.6, 103]), 'e1.9-15~': B([93.5, 111], [96, 113], [99, 114], [103, 114], [107, 113], [110, 111], [112, 109.5]),
      'e1.1-7': B([136, 109], [139, 107.8], [142, 106.8], [146, 106.3], [150, 107], [154, 108.8], [157, 111.2]), 'e4.2-6': B([138, 103.6], [142, 102], [146.4, 101.6], [151, 102.8], [155, 105.4]), 'e1.9-15': B([157, 114.5], [154, 116.8], [150, 118.4], [146, 118.7], [142, 117.4], [138.5, 114.8], [135.5, 112]),
      'e5.1-6~': B([116.5, 103], [115, 97], [111.5, 93], [106, 90.7], [99, 91.5], [92, 95.5]), 'e5.1-6': B([129, 104], [130, 97.5], [134, 93.8], [142, 92.4], [151, 94.6], [159, 100]),
      'n1-4.1~': B([116.5, 107], [115.5, 115], [114, 124], [112.5, 131]), 'n1-4.1': B([125, 108], [125, 116], [125, 125], [126, 131]), 'm1.1-4~': B([117, 152.4], [114.5, 152.3], [112, 152], [109.8, 151.7]), 'm1.1-4': B([122, 152.8], [125.5, 153], [129, 153.6], [132, 154.2]),
      'm3.6-9~': B([117, 160.7], [114, 159.3], [111.5, 157], [109.5, 154]), 'm3.6-9': B([124, 161], [128, 160], [131, 158.3], [133.3, 156]), 'm3.1-4': B([123, 148], [126.5, 149.4], [130, 151], [132.8, 153]), 'm3.1-4~': B([116.5, 147.6], [114, 148.6], [111.5, 149.6], [109.5, 150.6]),
      'g8.7-9': B([165, 156], [158, 173], [148, 183], [135, 189]),
    },
    outline: { head: [B([82.5, 118], [83.5, 128], [84, 138])], jaw: [B([84, 138], [84, 148], [84.5, 156], [87, 164], [91.5, 171], [96, 180])], hair: [B([88, 52], [97, 47], [105, 44])] },
  }],
  push: { 'g11.e4': [null, null, 0], 'g11.e4~': [null, null, 0], 'e5.2': [null, null, 1], 'e5.2~': [null, null, 1], 'e5.4': [null, null, 1], 'e5.4~': [null, null, 1], 'e5.6': [null, null, 1], 'e5.6~': [null, null, 1] },
  eyeLeft: { ahead: true }, eyeRight: { ahead: false }, eye: { up: 2.2, low: 1, high: 4.2, bag: 0.8 }, lips: { up: 1.6, low: 3, back: 1.2, full: 1 }, part: 1.6,
  ear: { flare: 16, roll: 6, lobe: 1 }, earLeft: null,
  drill: [{ head: 'nostril' }],
  strokes: [
    // a high smooth brow that runs into the nose in one bow, the sockets hardly sunk
    { photo: 1, on: B([117.5, 101], [115, 92.5], [110, 88], [103, 86.5], [95, 89], [88.5, 95]), h: 1.2, w: 9, ends: [0.15, 0.4], fold: 'brow' }, { photo: 1, on: B([127, 104], [129.5, 94], [135, 89.5], [143, 88], [152, 90.5], [161, 97]), h: 1.2, w: 9, ends: [0.15, 0.4], fold: 'brow' },
    { photo: 1, on: B([115.5, 106], [113.5, 98], [108, 94.5], [101, 94.5], [93.5, 98.5]), h: -1.2, w: 6, ends: [0.2, 0.4], fold: 'pit' }, { photo: 1, on: B([129, 108], [131.5, 100], [138, 96.5], [147, 96.5], [156, 101.5]), h: -1.2, w: 6, ends: [0.2, 0.4], fold: 'pit' },
    // a small full mouth, a heavy round chin and full cheeks
    { photo: 1, on: B([113, 164.5], [121, 166.5], [130, 164.5]), h: -1.6, w: 5, ends: [0.3, 0.3], fold: 'm' },
    { photo: 1, on: B([122, 174]), h: 2.4, w: 13, fold: 'm' }, { photo: 1, on: B([93, 135], [92, 148], [96, 160]), h: 2.2, w: 14, ends: [0, 0], fold: 'm' }, { photo: 1, on: B([157, 132], [156, 147], [151, 160]), h: 2.2, w: 14, ends: [0, 0], fold: 'm' },
    ...neckStrokes({ k: 0.4, r: 0.4, apple: 0, pit: 0.7, clav: 0.7 }),
  ],
  hair(o) {
    const { mass, lay, lock, from, tuft, hash, aim, lineOf, drawn, strand } = hair, J = (i, k, a) => (hash(i, k, 62) - 0.5) * a;
    // short waves combed up from a high round line to a band across the head; behind it a knot like a shell, a great puff over each ear, a smaller one behind it
    const line = lineOf(o, A([458, 112], [440, 108], [420, 100], [402, 99], [385, 104], [370, 118], [358, 135], [349, 152], [336, 168], [318, 180], [300, 187], [286, 189]), { rest: [[102, -4], [107, -26], [118, -46], [140, -54], [180, -56]], other: { photo: 1, on: B([137, 60], [150, 62], [160, 64], [167, 70], [172, 78], [175, 88], [174, 100], [171, 112], [170, 125], [168, 138]) } });
    const G = mass(o.skin, o.G, line, (az, el, over) => (5 + 4 * smoothstep(50, 90, Math.abs(az))) * (0.7 + 0.3 * smoothstep(0, 16, over)), 7, 1.2); o.G = G;
    const to = aim(o, 0, { line, G }), to1 = aim(o, 1, { line, G });
    // along the face the hair falls in flat commas, each turned up at its end
    const L = drawn(G, to, [
      { on: A([444, 104], [434, 92], [420, 80], [404, 74]), w: 5, lift: 3 }, { on: A([396, 74], [398, 87], [408, 98], [420, 101], [427, 94], [421, 88]), w: 6.5, lift: 6 }, { on: A([374, 76], [371, 90], [378, 104], [390, 109], [399, 102], [392, 95]), w: 7, lift: 7 }, { on: A([351, 81], [349, 98], [355, 114], [366, 122], [375, 114], [368, 106]), w: 7, lift: 6.5 },
      { on: A([331, 86], [328, 104], [334, 124], [345, 133], [354, 125], [347, 116]), w: 7, lift: 7 }, { on: A([317, 94], [315, 114], [321, 134], [334, 149], [347, 151], [351, 142]), w: 6.5, lift: 6 }, { on: A([305, 118], [309, 142], [324, 158], [340, 163], [350, 172], [345, 181]), w: 6, lift: 6 }, { on: A([340, 88], [339, 104], [346, 114]), w: 4, lift: 2.4 }, { on: A([362, 80], [361, 94], [368, 101]), w: 4, lift: 2.4 }, { on: A([385, 76], [384, 88], [391, 93]), w: 4, lift: 2.4 },
    ], { seed: 2, both: false }), R = drawn(G, to1, [
      { on: B([140, 47], [140, 55], [145, 61], [151, 60], [152, 55]), w: 6, lift: 5.4 }, { on: B([153, 49], [152, 57], [157, 65], [163, 65], [165, 60]), w: 6.5, lift: 6 }, { on: B([167, 53], [164, 62], [168, 72], [174, 74], [177, 68]), w: 7, lift: 6.5 }, { on: B([181, 60], [175, 70], [173, 82], [177, 90], [183, 87], [182, 81]), w: 7, lift: 7 }, { on: B([147, 48], [147, 55], [150, 59]), w: 3.6, lift: 2.4 }, { on: B([160, 51], [159, 58], [162, 62]), w: 4, lift: 2.4 }, { on: B([174, 57], [170, 66], [172, 71]), w: 4, lift: 2.4 },
    ], { seed: 3, both: false }); for (const l of [...L, ...R]) Object.assign(l, { strands: 3, deep: 1.25, round: 0.45, twist: 0.4 });
    const seen = [...L, ...R], near = (az, el) => L.near(az, el) || R.near(az, el), go = from(G, [152, 60]), waves = [];
    for (let i = 0; i < 30; i++) for (const r of [0, 1]) {
      const b = (i + 0.5 * r + J(i, 20 + r, 0.5)) / 30 * 360 - 180; let d1 = 0; for (let d = 14; d < 170; d++) { const [az, el] = go(b, d); if (el > line(az) + 1) d1 = d; else if (d > 40) break; } if (d1 < 26) continue;
      const n = Math.max(5, Math.round((d1 - 16) / 7)), ph = 1.4 * Math.sin(b / 33) + J(i, 30, 0.9), k = [], W = 7 * (1 + J(i, 31 + r, 0.8)); for (let j = 0; j <= n; j++) { const t = j / n, d = d1 - (d1 - 16) * t, a = b + (5 + J(i, 32, 4)) * Math.sin(6.2832 * d / 50 + ph) * smoothstep(0, 0.2, t) / Math.max(0.6, Math.sin(d / 57.3)), [az, el] = go(a, d); k.push([az, el, (r ? 1.4 : 3.2) * smoothstep(0, 0.15, t) + 0.4, W * (0.45 + 0.55 * smoothstep(0, 0.2, t)) * Math.max(0.5, Math.min(1, Math.sin(d / 57.3) * 1.15))]); }
      waves.push(lock(G, k, { round: 0.5, strands: 3, deep: 1.2, twist: 0.4, lean: J(i, 34, 0.8), seed: i + 40 * r }));
    }
    const back = waves.map((w) => { let j = 0; for (let i = 0; i < w.pts.length; i++) { const g = G.at(w.pts[i].slice(0, 3).map((v) => v / 1000)); if (near(g[0], g[1])) j = i; } const pts = w.pts.slice(j); if (j) pts[0] = [...pts[0].slice(0, 3), 0.6, pts[0][4] * 0.6]; return { ...w, pts }; }).filter((w) => w.pts.length > 3);
    // the curls before the ears: locks that roll up on themselves
    const low = aim(o, 0, { G }), rolls = [...drawn(G, low, [{ on: A([318, 152], [305, 172], [306, 194], [317, 212], [331, 214], [338, 202], [332, 190]), w: 8.5, lift: 10 }, { on: A([328, 166], [322, 182], [326, 198]), w: 7, lift: 8 }, { on: A([338, 180], [345, 198], [341, 216], [328, 224], [322, 236], [332, 243], [338, 235]), w: 5, lift: 6 }], { seed: 5, both: false })];
    lay(o.skin, [...back, ...seen, ...rolls]);
    // a puff: a bag of hair, a few broad strands turned over it, no two alike
    const puff = (c, R, rx, rz, h, n, { wind = 95, w = 16, seed = 1, s = 1, lean = 0, sway = 10 } = {}) => {
      const m = tuft({ c, rx, rz, R, rows: [[-h, 0], [-0.93 * h, 0.4], [-0.6 * h, 0.8, 0, lean], [0, 1, 0, 0.5 * lean], [0.6 * h, 0.92], [0.92 * h, 0.5], [h, 0]] }), l = [];
      for (let i = 0; i < n; i++) for (const r of [0, 1]) { const k = [], q = w * [1, 0.55][r] * (1 + J(i, 70 + 7 * seed + r, 0.7)); for (let j = 0; j <= 9; j++) { const t = 0.05 + 0.88 * j / 9; k.push(m.on((i + [0, 0.42, 0.72][r] + J(i, 60 + seed + r, 0.35)) / n * 360 + s * wind * t + (sway + J(i, 66 + seed, 14)) * Math.sin((sway > 15 ? 7.5 : 4.4) * t + (sway > 15 ? 0.5 : 2) * i + seed), t, [6.5, 4, 2][r] * (1 + J(i, 50 + seed + r, 0.6)) * Math.min(1, 5 * t, 5 * (1 - t)), q * (0.35 + 0.65 * Math.sin(Math.PI * t)))); } l.push(hair.at(k, { round: 0.5, strands: 2 + r, deep: 0.8, twist: 0.7, lean: J(i, 71 + seed, 1.8), seed: i + 100 * seed + 50 * r })); }
      lay(m, l); return m;
    };
    const out = M3.rotZ(90), parts = [[puff([-68, 50, 13], M3.mul(M3.rotY(14), M3.mul(M3.rotX(-62), M3.rotZ(12))), 20, 23, 31, 8, { seed: 1, wind: 80, sway: 20, w: 9.5 }), 0.005], [puff([-55, 8, -38], M3.mul(M3.rotY(46), out), 21, 24, 24, 7, { seed: 3, wind: 120, w: 9 }), 0.005], [puff([86, 40, -2], M3.mul(M3.rotY(-12), M3.mul(M3.rotX(-66), M3.rotZ(-24))), 25, 26, 31, 7, { seed: 9, s: -1, wind: 55, sway: 9, w: 10 }), 0.005], [puff([74, -2, -18], M3.mul(M3.rotY(-36), out), 20, 25, 24, 6, { seed: 4, s: -1, w: 9 }), 0.005], [puff([12, -27, -69], M3.rotZ(84), 21, 21, 28, 5, { seed: 5, wind: 90, w: 10 }), 0.006]];
    // on her left no ear shows: a string of small round curls comes down before it from the temple to the jaw, one half over the other, and the earring hangs from the last
    { const w = (l) => l.map((v) => v / 1000), D = V.norm([1, 0.05, 0.32]), U = V.norm(V.cross(V.cross(D, [0, 1, 0]), D)), E = V.cross(U, D), skin = (x, y, z, up) => { const d = o.field([x, y, z]); return V.mad([x + d[0], y + d[1], z + d[2]], D, up); }; parts.push([limb([[74, 36, 30, 8], [75, 16, 22, 9], [75, -4, 15, 10], [73, -20, 10, 8], [72, -29, 8, 5]].map(([x, y, z, r]) => w([...skin(x, y, z, 1), r]))), 0.003]);
      [[74, 31, 33, 8.6, 1, 40], [75, 17, 25, 10, -1, 150], [75, 1, 20, 9.6, 1, 320], [74, -13, 14, 9, -1, 200], [72, -26, 9, 7.4, 1, 60]].forEach(([X, Y, Z, r, hand, at]) => { const l = [], [x, y, z] = skin(X, Y, Z, 0.62 * r); for (let j = 0; j <= 11; j++) { const t = j / 11, g = (at + hand * 500 * t) / 57.3, q = r * (0.74 - 0.62 * t); l.push(w([...V.add([x, y, z], V.add(V.add(V.mul(E, q * Math.cos(g)), V.mul(U, q * Math.sin(g))), V.mul(D, r * (0.55 * t - 0.12)))), r * (0.3 + 0.12 * Math.sin(Math.PI * t))])); } parts.push([limb([w([x, y, z, r * 0.62]), w([x - 1, y, z, r * 0.62])]), 0.002], [limb(l), 0.0005]); }); }
    // clay under the place where the roll, the puff and the ear meet
    parts.push([limb([[306, 166], [298, 174], [290, 182], [284, 190], [282, 198], [291, 194], [299, 187], [304, 178]].map(([x, y]) => low(...A([x, y])[0], -3)).filter(Boolean).map((q) => [...q.p.map((v) => v / 1000), 0.008])), 0.003]);
    // the knot: strands drawn up out of the band and turned over in lobes like shells
    for (const [c, rx, rz, H, seed, tip] of [[[44, 90, -46], 25, 30, 50, 6, -8], [[18, 90, -62], 25, 29, 51, 7, -14], [[-6, 88, -40], 21, 24, 38, 8, 0]]) {
      const m = tuft({ c, rx, rz, R: M3.mul(M3.rotX(tip), M3.rotZ(-0.35 * c[0])), rows: [[0, 0.5], [0.15 * H, 0.75], [0.45 * H, 0.95], [0.7 * H, 1], [0.88 * H, 0.8], [0.97 * H, 0.45], [H, 0]] }), l = [];
      for (let i = 0; i < 5; i++) for (const r of [0, 1]) { const k = []; for (let j = 0; j <= 9; j++) { const t = 0.04 + 0.9 * j / 9; k.push(m.on((i + 0.5 * r + J(i, 90 + seed + r, 0.4)) / 5 * 360 + 50 * t * t, t, (r ? 1 : 5) * smoothstep(0, 0.5, t) * Math.min(1, 5 * (1 - t)) + 0.5, (r ? 6 : 11) * (0.6 + 0.4 * Math.sin(Math.PI * t)))); } l.push(hair.at(k, { round: 0.5, strands: 4, deep: 1.1, twist: 0.5, lean: J(i, 80 + seed, 1.6), seed: i + 700 + 30 * r + 60 * seed })); }
      lay(m, l); parts.push([m, 0.005]);
    }
    // the band before it
    const across = [...A([298, 88], [318, 80], [340, 74], [364, 71], [387, 70]).map((q) => to(q[0], q[1], 3)), ...B([163, 47], [174, 53], [183, 62]).map((q) => to1(q[0], q[1], 3))].filter(Boolean); parts.push([limb(across.map((q) => [...q.p.map((v) => v / 1000), 0.005])), 0.001]);
    // curls heaped over the brow, one of them come loose and hanging on it
    const heap = tuft({ c: [0, 78, 76], rx: 32, rz: 24, R: M3.rotX(32), rows: [[-25, 0], [-23.3, 0.42], [-15, 0.84], [0, 1], [15, 0.84], [23.3, 0.42], [25, 0]] }), onHeap = (x, y) => { let best = null, d = 1e9; for (let i = 0; i < heap.pos.length; i += 3) { if (heap.nrm[i + 2] < 0.05) continue; const e = Math.hypot(heap.pos[i] - x, heap.pos[i + 1] - y); if (e < d) { d = e; best = [heap.pos[i], heap.pos[i + 1], heap.pos[i + 2]]; } } return best; };
    const snails = [[-20, 92, 13, 1, 60, 1.1], [2, 98, 14, -1, 200, 1], [22, 90, 12, 1, 20, 1.2], [-25, 74, 10, -1, 100, 1], [-7, 78, 12, 1, 300, 1.15], [12, 74, 12, -1, 150, 1], [27, 73, 9, 1, 90, 1], [-13, 61, 9, -1, 20, 1], [6, 58, 9.5, 1, 240, 1.1]].flatMap(([x, y, r, hand, at, turns], i) => { const k = []; for (let j = 0; j <= 8; j++) { const t = j / 8, g = at * Math.PI / 180 + hand * t * turns * 6.28, q = r * (0.68 - 0.5 * t); k.push([...onHeap(x + q * Math.cos(g), y + q * Math.sin(g)), (6 + 4.5 * hash(x, y, 3)) * (0.6 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.2 + t))), r * (0.55 - 0.16 * t)]); } return [hair.at(k, { round: 0.6, strands: 2, deep: 1.1, twist: 0.15, lean: 0.6 * hand, seed: i + 900 }), { hole: onHeap(x + r * 0.12, y), r: r * 0.16, deep: 3.5 }]; }); lay(heap, snails); parts.push([heap, 0.003]);
    const drop = B([125.2, 55.5], [126, 59.5], [126.5, 63.5], [126.6, 67.5]).map((q, i) => { const p = to1(q[0], q[1], 4) || hair.free(o, 1, 100)(q[0], q[1]); return [...p.p.map((v) => v / 1000), [0.0035, 0.0048, 0.0064, 0.0062][i]]; }); parts.push([limb(drop), 0.001]);
    // earrings: a stem and a pear
    for (const g of [-1, 1]) { const e = [73 * g, -33, g > 0 ? 8 : 1], d = o.field(e), [x, y, z] = e.map((v, i) => v + d[i] + [2.5 * g, 0, 1][i]); parts.push([limb([[0, 3, 2.4], [0.6, -4, 1.9], [1.4, -9, 2.2], [2, -13, 4.4], [2.4, -18, 6.6], [2.6, -24, 7.2], [2.4, -30, 5.8], [2, -34, 3.2]].map(([u, v, r]) => [x + u * g, y + v, z + 0.8 * u, r].map((q) => q / 1000))), 0.001]); }
    return parts;
  },
};

const CAM = photo({ eye: [-0.007, 0.539, 2.916], yaw: -0.01, pitch: 5.6, roll: 0, focal: 3559.2, size: [719, 1200] });
export const PHOTOS = [{ file: PERSON.photos[0].file, cam: CAM, crop: [15, 5, 709, 1190] }];
export const SOCLE = () => socleMesh(SPECS[64].socle || { h: 0.197, w: 0.218, plinth: 0.25, cap: 0.72, waist: 0.47, text: 'CAESONIA' });
const OUTLINE = [[262, 300], [240, 340], [222, 385], [200, 414], [176, 424], [150, 452], [95, 471], [98, 505], [80, 545], [70, 590], [58, 625], [47, 665], [41, 710], [40, 745], [62, 776], [95, 804], [130, 831], [180, 853], [215, 881], [255, 903], [330, 905], [420, 907], [500, 901], [545, 879], [590, 841], [630, 806], [660, 766], [679, 712], [673, 660], [663, 590], [650, 540], [625, 490], [590, 460], [540, 430], [505, 417], [490, 407], [470, 404], [462, 385], [452, 300]];
/** The broad lapel of the mantle, turned over on her right side, as the photograph draws it. */
const LAPEL = [[95, 470], [100, 506], [150, 553], [200, 603], [250, 653], [300, 706], [345, 759], [382, 802], [414, 828], [434, 815], [430, 788], [396, 738], [360, 680], [330, 632], [300, 580], [280, 540], [262, 498], [250, 455], [242, 412], [200, 412], [176, 422], [150, 450]];

export function build({ parts = null } = {}) {
  const on = (n) => !parts || parts.includes(n), o = person(PERSON, { level: 4 }), pit = [0.012, 0.345, 0.02], seat = seatFrom(CAM, bareLens(o.cams[0], PERSON.photos[0].zoom), { z: -0.02 }), s = seat.k * 900, look = (yaw, pitch) => M3.mul(M3.rotY(yaw), M3.rotX(-pitch)), at3 = (x, y, z) => { const r = CAM.ray(x, y); return V.mad(r.o, r.d, (z - r.o[2]) / r.d[2]); };
  const T = torso({ pit, s, wide: 0.185, male: 0, neck: 0.05 }), L = breast([0.114, 0.198, 0.062], look(10, -4), 0.06 * s), Q = breast([-0.075, 0.196, 0.048], look(-12, -4), 0.054 * s), head = headClay(o, { ...seat, neck: neckOn(pit, seat.k) }, on('head') ? {} : { hair: null });
  const arm = (d, x, w) => limb([[0.165 * d, 0.35, -0.04, 0.055], [x * d, 0.28, -0.03, w], [x * d, 0.19, -0.02, w + 0.006], [(x - 0.035) * d, 0.1, -0.01, w], [0.09 * d, 0.03, 0, 0.07]]), slope = (d) => limb([[0.05 * d, 0.41, -0.04, 0.03], [0.113 * d, 0.366, -0.035, 0.034], [0.165 * d, 0.35, -0.04, 0.045]]);
  const body = add(T.field, [[L.field, 0.04], [Q.field, 0.045], [slope(1), 0.03], [slope(-1), 0.03], [arm(1, 0.197, 0.066), 0.03], [arm(-1, 0.192, 0.069), 0.03]]);
  const inner = silhouette(CAM, OUTLINE.map(([x, y]) => (y < 440 ? [x + (x < 370 ? -26 : 26), y - 18] : [x, y])), [0, 0.2, 0]), cut = (f, d, k) => intersect(intersect(intersect(f, offset(inner, -d), k), sideCut([[0.085, -0.01], [0.125, 0.05], [0.165, 0.14], [0.185, 0.25], [0.175, 0.36], [0.16, 0.5], [0.16, 1], [-0.25, 1], [-0.2, 0.5], [-0.15, 0.38], [-0.135, 0.25], [-0.12, 0.1], [-0.085, -0.01]], d), k), planCut(0.285, 0.2, -0.01), k), flesh = cut(body, 0.008, 0.03);
  const heap = cut(union(0.05, offset(body, 0.004), ellipsoid([0.02, 0.1, 0.015], [0.24, 0.12, 0.1]), arm(1, 0.2, 0.07), arm(-1, 0.195, 0.073)), 0.008, 0.045), base = wrap(heap, { axis: [[0, 0.42, -0.02], [0, 0.25, -0.02], [0, -0.02, 0]], reach: 0.45, cell: 0.007, soft: 3 });
  const cloth = mantle(base, {
    photo: CAM, step: 0.003, half: 0.0045, belly: 0.2, close: 0.004, spread: 0.05, against: flesh, clear: 0.002, sleek: 12,
    top: [...[[246, 420], [252, 460], [264, 500], [282, 542], [302, 582], [332, 632], [362, 682], [398, 738], [430, 786], [455, 812], [492, 818], [522, 800], [548, 765], [565, 715], [573, 660], [576, 600], [573, 545], [566, 495], [552, 450]], { t: 75, y: 0.392 }, { t: 110, y: 0.4 }, { t: 160, y: 0.405 }, { t: 200, y: 0.41 }, { t: 240, y: 0.41 }, { t: 265, y: 0.405 }],
    bottom: [{ t: 0, y: 0 }, { t: 90, y: 0 }, { t: 180, y: 0 }, { t: 270, y: 0 }], hem: { top: { r: 0.0032, turn: 70 } },
    lines: [
      // under the lapel: folds that hang from her right shoulder, a deep hollow under the breast, rolls that swing round to the brooch
      { ridge: [[92, 565], [82, 620], [88, 690], [108, 752], [134, 808]], h: 0.016, w: 0.014 }, { dart: [[110, 575], [106, 640], [116, 705], [142, 770], [168, 815]], h: 0.013, w: 0.011 }, { ridge: [[130, 590], [128, 650], [142, 712], [172, 770], [210, 808]], h: 0.016, w: 0.015 }, { dart: [[60, 640], [58, 700], [78, 752], [108, 796]], h: 0.012, w: 0.011 }, { ridge: [[48, 690], [54, 736], [80, 776]], h: 0.01, w: 0.012 },
      { dart: [[182, 640], [196, 705], [236, 758], [300, 786], [366, 796]], h: 0.016, w: 0.03 }, { ridge: [[152, 738], [192, 788], [250, 817], [320, 822], [404, 817]], h: 0.02, w: 0.016 }, { dart: [[162, 792], [208, 828], [268, 843], [336, 841], [412, 830]], h: 0.013, w: 0.011 }, { ridge: [[172, 832], [222, 853], [290, 861], [350, 857], [416, 843]], h: 0.015, w: 0.013 },
      { dart: [[204, 864], [262, 877], [330, 875], [418, 853]], h: 0.012, w: 0.01 }, { ridge: [[240, 888], [300, 893], [366, 880], [432, 862]], h: 0.012, w: 0.013 }, { dart: [[330, 905], [390, 890], [436, 874]], h: 0.01, w: 0.01 },
      // what falls from the left shoulder beside the breast and is drawn to the brooch
      { ridge: [[588, 500], [600, 570], [598, 650], [582, 722], [550, 784], [512, 822]], h: 0.015, w: 0.014 }, { dart: [[614, 540], [622, 620], [606, 712], [568, 776], [524, 818]], h: 0.012, w: 0.011 }, { ridge: [[628, 520], [644, 600], [636, 680], [606, 740], [562, 790], [512, 828]], h: 0.017, w: 0.015 }, { dart: [[660, 640], [646, 704], [610, 760], [560, 804], [512, 833]], h: 0.012, w: 0.011 },
      { lap: [[672, 712], [640, 757], [600, 788], [550, 814], [508, 838]], h: [0.012, 0.022, 0.022, 0.016, 0.008], ends: 0.02 }, { lap: [[630, 810], [582, 830], [534, 841], [500, 847]], h: [0.014, 0.022, 0.018, 0.008], ends: 0.02 }, { ridge: [[588, 852], [542, 862], [500, 856]], h: 0.012, w: 0.012 }, { ridge: [[654, 590], [664, 650], [658, 696]], h: 0.01, w: 0.014 },
      // round the arms, where no photograph looks: long falls from the shoulders, the stuff gathered under them
      { lap: [{ t: 64, y: 0.36 }, { t: 73, y: 0.27 }, { t: 66, y: 0.17 }], h: [0.004, 0.011, 0.008], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 86, y: 0.375 }, { t: 97, y: 0.28 }, { t: 88, y: 0.16 }], h: [0.007, 0.014, 0.01], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 112, y: 0.37 }, { t: 118, y: 0.27 }, { t: 106, y: 0.14 }], h: [0.006, 0.012, 0.009], ends: 0.04, up: [-1, 0] }, { lap: [{ t: 68, y: 0.125 }, { t: 90, y: 0.09 }, { t: 116, y: 0.085 }], h: [0.006, 0.013, 0.008], ends: 0.03 },
      { lap: [{ t: 292, y: 0.35 }, { t: 284, y: 0.26 }, { t: 292, y: 0.16 }], h: [0.005, 0.012, 0.008], ends: 0.04, up: [1, 0] }, { lap: [{ t: 268, y: 0.36 }, { t: 260, y: 0.27 }, { t: 270, y: 0.15 }], h: [0.007, 0.014, 0.01], ends: 0.04, up: [1, 0] }, { lap: [{ t: 292, y: 0.125 }, { t: 270, y: 0.09 }, { t: 244, y: 0.085 }], h: [0.006, 0.013, 0.008], ends: 0.03 },
    ],
  });
  // the shift: fine pleats from the right shoulder along the opening and down to the brooch, more of them round the left breast
  const pleat = (f, l, i, w = 3.2, up = 0.4) => [crease(f, CAM, l.map(([x, y], j) => [x, y, w * (j && j < l.length - 1 ? 1 : 0.7), up]), { seed: i }), 0.003], opening = [[262, 430], [278, 474], [298, 516], [322, 556], [350, 594], [378, 624], [398, 646]];
  const shift = intersect(offset(flesh, 0.003), silhouette(CAM, [...opening, [440, 690], [470, 770], [500, 822], [430, 830], [330, 660], [230, 420]], [0, 0.2, 0.08], 0, { round: 0 }), 0.002), under = union(0.004, offset(heap, -0.014), flesh, shift);
  const linen = add(under, [pleat(under, opening, 1, 2.6, 0.8), ...[[[252, 440], [270, 500], [300, 560], [346, 622], [392, 690], [428, 752], [450, 806]], [[246, 448], [262, 510], [292, 572], [336, 636], [380, 704], [420, 766], [442, 806]], [[300, 540], [334, 592], [372, 644], [408, 704], [438, 764], [458, 812]], [[430, 690], [440, 740], [458, 786], [476, 818]], [[438, 684], [452, 740], [472, 784], [492, 814]], [[446, 720], [464, 762], [488, 792], [512, 808]], [[470, 768], [500, 790], [534, 794], [556, 776]]].map((l, i) => pleat(under, l, i + 2))]);
  // clay behind the free edge of the mantle, so that it does not gape
  const sheet = add(offset(heap, -0.02), [[cloth.field, 0.002]]), fill = (l) => limb(l.map(([x, y, r]) => { const p = CAM.onto(sheet, x, y, -r - 0.002); return p && [...p, r]; }).filter(Boolean));
  let f = add(linen, [[fill([[566, 460, 0.013], [578, 500, 0.014], [583, 545, 0.015], [585, 600, 0.015], [582, 660, 0.015], [574, 716, 0.014], [558, 764, 0.013], [532, 802, 0.011], [506, 822, 0.009]]), 0.004], [cloth.field, 0.002]]);
  // the lapel: a second thickness turned over the first, its free edge undercut
  const lapel = intersect(offset(union(0.01, f, heap), 0.0085), silhouette(CAM, LAPEL, [0, 0.2, 0.05], 0, { round: 0 }), 0.003), ahead = (x, y, z) => -0.075 - z; ahead.b = [-2, -2, -2, 2, 2, 2]; ahead.slack = 0; f = union(0.0015, f, intersect(lapel, ahead, 0.01));
  // where its edge dives over her left shoulder: clay up to the level of the cloth
  f = add(f, [[[0.127, 0.402, 0.002], [0.123, 0.402, -0.012], [0.12, 0.402, -0.026], [0.116, 0.402, -0.045]], [[0.147, 0.394, -0.002], [0.147, 0.394, -0.014], [0.1465, 0.394, -0.028], [0.144, 0.394, -0.045]], [[0.1615, 0.386, -0.002], [0.161, 0.386, -0.02], [0.16, 0.386, -0.04]], [[0.106, 0.412, -0.002], [0.103, 0.412, -0.018], [0.098, 0.412, -0.036]]].map((l) => [limb(l.map(([x, y, z]) => [x - 0.0112, y - 0.0112, z, 0.016])), 0.004]));
  const back = add(backCloth(heap, { z: -0.045, lift: 0.02, top: 0.415, wide: 0.08, amp: 0.013, seed: 8 }), [[limb([[-0.2, 0.33, -0.04, 0.01], [-0.17, 0.372, -0.055, 0.012], [-0.12, 0.402, -0.085, 0.015], [-0.05, 0.415, -0.11, 0.016], [0.03, 0.415, -0.112, 0.016], [0.11, 0.4, -0.09, 0.015], [0.17, 0.367, -0.055, 0.012], [0.2, 0.33, -0.04, 0.01]]), 0.01]]);
  f = intersect(union(0.006, f, back), silhouette(CAM, OUTLINE, [0, 0.2, 0], -0.005), 0.005); f = intersect(f, bowl({ a: 0.125, b: 0.1, up: 0.16, wide: 0.38, deep: 0.26 }), 0.015);
  // the chain: links of a goldsmith, ovals round a cabochon and a cartouche between them, small rings where they join
  const oval = (x, y, a, b, turn = 0, n = 20) => Array.from({ length: n }, (_, i) => { const g = i / n * 6.2832, u = a * Math.cos(g), v = b * Math.sin(g), c = Math.cos(turn), q = Math.sin(turn); return [x + u * c - v * q, y + u * q + v * c]; }), box = (x, y, l, turn) => l.map(([u, v]) => [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]), jewels = [];
  const slab = (l, h, e = 0.002) => jewels.push([intersect(offset(linen, h), silhouette(CAM, l, [0.06, 0.3, 0.08], 0, { round: 0 }), e), 0.001]), wire = (l, r, up = 0) => { const p = [...l, l[0]].map(([x, y]) => CAM.onto(linen, x, y, up)); if (p.every(Boolean)) jewels.push([limb(p.map((q) => [...q, r])), 0.0008]); };
  for (const [x, y, w, h, t] of [[474, 516, 25, 28, 0.2], [405, 665, 25, 32, 0.25]]) { slab(oval(x, y, w, h, t), 0.004); wire(oval(x, y, w - 2, h - 2, t), 0.0028, 0.004); slab(oval(x, y, w * 0.62, h * 0.66, t), 0.0075, 0.004); }
  { const c = [[-20, -30], [-12, -36], [0, -32], [12, -36], [20, -30], [17, -18], [25, 0], [17, 18], [20, 30], [12, 36], [0, 32], [-12, 36], [-20, 30], [-17, 18], [-25, 0], [-17, -18]], t = 0.42; slab(box(451, 590, c, t), 0.004); wire(box(451, 590, c.map(([u, v]) => [u * 0.92, v * 0.92]), t), 0.0024, 0.004); slab(box(451, 590, [[-10, -21], [10, -21], [10, 21], [-10, 21]], t), 0.0078, 0.002); wire(box(451, 590, [[-10, -21], [0, -21], [10, -21], [10, 0], [10, 21], [0, 21], [-10, 21], [-10, 0]], t), 0.0018, 0.0065); }
  for (const [x, y] of [[466, 549], [480, 548], [432, 628], [420, 626]]) wire(oval(x, y, 5, 5, 0, 8), 0.0022, 0.0035); slab([[474, 446], [500, 446], [492, 484], [472, 482]], 0.0045); wire([[476, 448], [498, 448], [490, 482], [474, 480]], 0.002, 0.0045);
  f = add(f, jewels);
  // the brooch that gathers it all: a table stone in a frame, a scalloped border, a pearl on every side
  { const P = CAM.onto(f, 456, 846, 0.005) || at3(456, 846, 0.115), n = V.norm([0.12, -0.2, 0.97]), x = V.norm(V.cross([0, 1, 0], n)), y = V.cross(n, x), q = (u, v, w = 0) => V.add(P, V.add(V.add(V.mul(x, u), V.mul(y, v)), V.mul(n, w))), ring = (r, w, h, k = 16) => limb(Array.from({ length: k + 1 }, (_, i) => [...q(r * Math.cos(i / k * 6.2832), r * Math.sin(i / k * 6.2832), h), w])), B = [[ring(0.018, 0.012, -0.004), 0.004], [limb([[...q(-0.006, 0, -0.004), 0.0125], [...q(0.006, 0, -0.004), 0.0125]]), 0.004]];
    for (let i = 0; i < 10; i++) { const g = (i + 0.5) / 10 * 6.2832, d = i % 2 ? 0.0295 : 0.0282, c = Math.cos(g), e = Math.sin(g); B.push([limb([[...q(0.6 * d * c, 0.6 * d * e, 0), 0.0075], [...q(d * c, d * e, -0.001), i % 2 ? 0.0106 : 0.0096]]), 0.0012]); }
    const fr = [[-0.016, -0.012], [0.016, -0.012], [0.016, 0.012], [-0.016, 0.012]]; B.push([limb([...fr, fr[0]].map(([u, v]) => [...q(u, v, 0.0088), 0.0027])), 0.0007], [limb([[...q(-0.0065, 0, 0.0052), 0.0075], [...q(0.0065, 0, 0.0052), 0.0075]]), 0.0008]);
    for (const [u, v] of [[-0.012, 0.045], [-0.045, 0], [0.043, 0.008], [0.0, -0.045], [0.016, 0.042]]) B.push([limb([[...q(u, v, -0.002), 0.0068], [...q(0.75 * u, 0.75 * v, -0.004), 0.005]]), 0.001]);
    f = add(f, B); }
  // the black slits between a free edge and what lies under it, too narrow for a chisel, are stopped
  const open = f; f = union(0.0006, f, ...mortar(f, [[0.08, 0.12, -0.16, 0.26, 0.43, 0.18]], { r: 0.0055, cell: 0.0025, sink: 0.003 }), ...mortar(f, [[0.12, 0.215, -0.12, 0.262, 0.33, 0.06]], { r: 0.0075, cell: 0.0025, sink: 0.002 }), ...mortar(f, [[-0.205, 0.35, -0.125, -0.13, 0.415, -0.035]], { r: 0.0065, cell: 0.0025, sink: 0.001 }));
  if (!on('head')) return worked(f);
  const bed = add(open, [[head.field, 0.004]]), lie = (x, y, up, z = -0.03) => CAM.onto(bed, x, y, up) || at3(x, y, z), put = (l) => l.map(([x, y, r, z]) => [...(z === undefined ? lie(x, y, r * 0.35) : at3(x, y, z)), r]);
  f = add(f, [
    ...hair.tress([[...head.to([-26, -34, -76]), 0.02], ...put([[282, 318, 0.021, -0.012], [266, 348, 0.022, 0.0], [252, 372, 0.021, 0.008], [246, 396, 0.018, 0.016], [252, 416, 0.012, 0.022]])], { locks: 5, strands: 3, fan: 2.6, face: V.norm([-0.5, 0.1, 0.85]), wave: 1, waves: 2, loose: 1, seed: 4, wide: 0.54 }),
    ...hair.plait([[...head.to([40, -26, -62]), 0.018], [...head.to([56, -46, -44]), 0.02], [...head.to([58, -64, -38]), 0.02], ...put([[444, 392, 0.02, -0.03], [454, 412, 0.019, -0.012], [472, 427, 0.017], [492, 424, 0.0155], [508, 438, 0.014], [530, 442, 0.013], [548, 454, 0.0105], [566, 456, 0.007]])], { n: 5, turns: 0.9, seed: 5 }),
  ]);
  const a = add(union(0.014, head.field, flesh), [[worked(f), 0.004]]); a.head = head; return a;
}
export const CLOSED = true, BOUNDS = [-0.33, -0.01, -0.21, 0.33, 0.78, 0.22], FINE = 0.39;
/** The links of the chain and the brooch are cast finer (lib/cast.js `closer`). */
export const CLOSE = [{ box: [0.0, 0.165, 0.04, 0.115, 0.39, 0.2], rounds: 1 }, { box: [0.02, 0.01, 0.06, 0.12, 0.11, 0.2], rounds: 2 }];
/** For the packer (bust.mjs --recipe): `floor` half the width of what the bust stands on, shares of the head, regions of the breast. */
export const RECIPE = { title: 'Цезония (ЛС-62), бюст', floor: 0.09, regions: { hair: 4600, fringe: 1900, more: [{ name: 'chain', box: [0.0, 0.17, 0.04, 0.12, 0.39, 0.2], tris: { near: 3000, lite: 1300, mid: 340 } }, { name: 'brooch', box: [0.02, 0.01, 0.06, 0.13, 0.115, 0.2], tris: { near: 1500, lite: 650, mid: 200 } }] } };
