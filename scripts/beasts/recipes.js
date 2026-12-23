/**
 * The carved beasts of the city, one recipe each: what is pressed in clay (press.js and the modules beside it), how
 * big it is, and how many triangles its levels get. `node scripts/pack-beasts.mjs <name>` bakes them.
 *
 * A recipe: `title`, `cell` (the finest grid, in units of the beast), `faceCell` (a finer one round the head), `dense`
 * (triangles handed to the packer, 260 000), `floor` (half the top of the pedestal, metres),
 * `levels` / `face` (triangles of the levels, and of the head within them), `press(clay)` → `{ u, S, H, kp }` for the
 * stone, and `more`: further parts in another material (a gilded wing, a chain), each baked into a file of its own.
 */
import { press } from './press.js';
import './stand.js';
import { castEars } from './cast.js';
import { bowlEars, fenceChin } from './fence.js';
import { ruff, shoulders, griffinGold, GLOBE } from './griffin.js';
import { monopod } from './quay.js';
import { guardianDress, cub } from './guardian.js';
import { noise3 } from '../../src/world/landmark/kit/beast/mesh.js';
import { pressLaval } from './laval.js';
import { empireDress, empireGold, empireHaunch, pharaohDress, pharaohHaunch, dachaDress, dachaHaunch, pleatedCap } from './sphinx.js';

/** Triangles of the levels: the whole beast, and its head and mane within that. */
const LEVELS = { near: 44000, lite: 17000, mid: 1000, far: 300 };
/** (`mid: 0, far: 0`: a head kept dense there leaves the body too few triangles, and the simplifier folds it to a tent) */
const HEAD = { near: 17000, lite: 6500, mid: 0, far: 0 };

/** Львиный мост, P. Sokolov, 1825: seated far back, broad face, round eyes, wide open mouth, long waving locks. */
export const LION_BRIDGE = {
  total: 2.1, pose: 'sit', seat: 'long', girth: 1.15, brawn: 1.3, lean: 0.4, open: 15, headSize: 1.12, tail: 1,
  wide: 1.03, long: 1.05, chin: 1.15, pads: 1.34, cheek: 1.05, nose: 1.24, eye: 1.0, eyeX: 0.6, eyeY: 0.42, iris: false, gaze: 1.12, brow: 1.25, jowl: 0.85, smile: 1, sad: 0.2, fang: 0.05,
  beard: 0.95, whiskers: false, volume: 1.1, browBare: 0.46,
};

/** Львы Дворцовой пристани, hammered copper, 1832, after the Medici lions: a sorrowful face, a great mane of short thick
 * curls, the right forepaw on a ball, the head turned to that side. The twin is its mirror image. */
export const PIER_LION = {
  total: 1.85, pose: 'stand', ball: -1, orb: true, turn: -24, bow: 9, open: 9, girth: 1.2, brawn: 1.22, lean: 0.45, headSize: 1.1, tail: 1,
  wide: 1.12, long: 1.08, chin: 1.05, pads: 1.14, cheek: 1.06, nose: 1.18, eye: 1.14, smile: 0.1, sad: 0.65, fang: 0.2, beard: 1,
  volume: 1.1, lockSize: 1.02, lockLong: 0.82, lockThick: 1.3, curl: 1.45, wave: 1, tuck: 0.85, seed: 31,
};

/** Львы дома Лобанова-Ростовского, P. Triscorni, about 1810, Carrara marble: the same model by another hand: the head
 * carried low, the mane in dense small curls, a rough stump of the block left under the belly. */
export const LOBANOV_LION = {
  unit: 1.32, pose: 'stand', seat: 'low', ball: 1, orb: true, turn: 32, bow: 2, open: 10, girth: 1.06, brawn: 1.12, lean: 0.7, headSize: 1.08, tail: -1,
  wide: 1.12, long: 1.1, chin: 1.05, pads: 1.15, cheek: 1.08, nose: 1.22, eye: 1.18, smile: 0, sad: 0.4, fang: 0.15, beard: 1,
  volume: 1, core: 'short', edge: [7.0, 7.8, 7.1], lockSize: 0.96, lockLong: 0.64, lockThick: 1.3, curl: 1.6, wave: 1.1, fall: 0.95, tuck: 0.85, clear: 0.135, seed: 21,
  dress(C, S) {
    const u = S.u, z = -0.07 * u;
    const bark = (t, a) => 0.012 * u * noise3(t * 3.1 + 1.3, Math.cos(a) * 1.7, Math.sin(a) * 1.7 + 5) + 0.006 * u * Math.cos(a * 5 + t * 2);
    C.chain([[0, -0.02 * u, z], [0.01 * u, 0.2 * u, z + 0.01 * u], [0, 0.42 * u, z], [0, 0.62 * u, z + 0.02 * u]], [[0, 0.15 * u, 0.185 * u], [0.5, 0.125 * u, 0.15 * u], [2, 0.12 * u, 0.14 * u], [3, 0.15 * u, 0.18 * u]], { k: 0.05 * u, n: 5, disp: bark });
    // the knots where branches were lopped off, and the fringe of belly hair that hangs over the top of the stump
    for (const [a, y, r] of [[0.2, 0.36, 0.03], [1.25, 0.2, 0.034], [1.75, 0.41, 0.026], [2.9, 0.28, 0.032], [4.3, 0.22, 0.034], [4.95, 0.4, 0.028], [5.6, 0.12, 0.028]])
      C.ell([Math.cos(a) * 0.115 * u, y * u, z + Math.sin(a) * 0.135 * u], r * u, { k: 0.02 * u });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), d = noise3(i * 1.7, 4.1, 0.3) * 0.03;
      const at = (r, y, s) => [c * 0.12 * r * u, y * u, z + (q * 0.15 * r + s) * u];
      C.chain([at(1.2, 0.6, 0), at(1.24, 0.52, 0.008), at(1.1, 0.445 + d, 0.02)], [[0, 0.026 * u, 0.022 * u], [1, 0.022 * u, 0.02 * u], [2, 0.006 * u, 0.006 * u]], { x: [-q, 0, c], k: 0.008 * u, n: 4 });
    }
  },
};

/** Львы у Михайловского дворца (Русский музей), cast iron painted white, St Petersburg foundry, 1824 (cast.js): the pair is
 * not one model mirrored: the western lion looks along the stair, the eastern one has turned its head to the square. */
const CAST = {
  unit: 1.12, pose: 'stand', seat: 'cast', girth: 1, brawn: 1.06, lean: 0.3, headSize: 0.19 / 0.175, claws: true, orb: true,
  wide: 1.06, long: 1.04, chin: 0.98, pads: 1.05, cheek: 1.02, nose: 1, eye: 1.2, eyeY: 0.4, gaze: 1.15, brow: 0.95, plane: 1, soft: 1, grind: true, beard: false, whiskers: false,
  volume: 1, crest: 0.5, crestZ: -0.36, hairline: 0.2, oval: 0.92, dense: 0.74, edge: [5.7, 6.5, 6.0], fringe: [2.6, 6.7, 50, 78], elbow: 1.5, faceTop: 0.92, trim: 0.55, bareY: 0.33, clear: 0.12,
  lockSize: 0.82, lockLong: 1.05, lockThick: 1.5, hairs: 4, strands: 0.7, curl: 1.5, wave: 1.4, fall: 1, tuck: 0.95,
  dress: (C, S, H) => castEars(C, H),
};
export const MIKHAILOVSKY_WEST = { ...CAST, ball: -1, tail: -1, turn: -12, bow: 16, open: 4, smile: 0.3, sad: 0.6, fang: 0.1, headAt: [0.82, 0.985, -0.02], seed: 47 };
export const MIKHAILOVSKY_EAST = {
  ...CAST, ball: 1, tail: 1, turn: 48, bow: 20, open: 13, smile: 0.9, sad: 0.6, fang: 0.25, headAt: [0.86, 0.9, 0.11], seed: 53,
  edge: [4.3, 6.8, 6.4], neck: [[0.79, 0.65, 0.165, 0.2, 0.28, 0.01], [0.82, 0.74, 0.15, 0.17, 0.2, 0.05], [0.84, 0.81, 0.14, 0.15, 0.16, 0.09]],
};

/** The lions of the pier on the western spit of Yelagin Island, white-painted stone, naive cousins of the same model: a flatter
 * mane of fine wavy locks combed back from the forehead, round staring eyes, a jaw that hangs open without teeth, ribs
 * cut into the flank. One model and its mirror image. */
export const SPIT_LION = {
  ...CAST, unit: 0.99, ball: -1, tail: -1, turn: -10, bow: 12, open: 19, smile: 0.55, sad: 0.2, fang: 0, teeth: false, headAt: [1.0, 0.95], brawn: 1.02, eye: 1.36, gaze: 1.35, brow: 0.85, seed: 71,
  crest: 0.6, hairline: 0.14, lockSize: 0.86, lockLong: 1.1, lockThick: 1.0, strands: 1.15, hairs: 5, wave: 1.5, curl: 1.1, fringe: [2.6, 6.7, 54, 84],
  dress(C, S, H) {
    castEars(C, H);
    C.table = null;
    const u = S.u, cuts = [];
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) cuts.push([0.9, 0.8, 0.7, 0.62].map((y, q) => C.onto([s * 0.3 * u, y * u, (0.27 - i * 0.075 - q * 0.012) * u], u).p));
    for (const l of cuts) C.crease(l, [0.02 * u, 0.011 * u, 0.02 * u], -0.008 * u);
  },
};

/** Львы ограды дачи Безбородко, 1780s (fence.js): plain, soft, seated bolt upright, twenty-nine casts of one model with a
 * chain from mouth to mouth. */
export const FENCE_LION = {
  total: 1.03, pose: 'sit', seat: 'fence', headAt: [1.235, 0.42], bow: -4, girth: 1, brawn: 1.16, lean: 0.25, open: 0, headSize: 0.185 / 0.175, tail: 1, tuft: false,
  wide: 1.12, long: 1.12, chin: 0.84, pads: 1.3, cheek: 1.06, nose: 1.1, eye: 1.05, eyeX: 0.54, iris: false, gaze: 0.8, brow: 1.1, plane: 1, soft: 1, smile: -0.2, sad: 0.1, fang: 0, teeth: false,
  beard: false, whiskers: false, volume: 0.8, crest: 0.2, hairline: 0.06, faceTop: 0.95, lockSize: 1, lockLong: 1.45, lockThick: 1.05, dense: 0.66, strands: 0.7, wave: 1.7, curl: 0.4, fall: 1.5, stray: 0.4,
  edge: [5.9, 6.6, 6.5], trim: 0.7, tuck: 0.85, seed: 31,
  dress(C, S, H) {
    fenceChin(C, H, this.long);
    bowlEars(C, H);
  },
};

/** Ши-цза, Jilin, 1906: `inner` = the side of the paw on the ball (the male, his right) or on the cub (the female). */
export const SHI_TSZA = (male) => ({
  total: 1.55, pose: 'sit', seat: 'guardian', headAt: [1.19, 0.29], headSize: 0.25 / 0.175, bow: 2, brawn: 1.4, lean: 0, plain: true, mane: 'snails',
  face: 'classical', size: 0.175, head3: 'guardianFace', ball: male ? -1 : 1, orb: male, tail: false,
  dress(C, S, H, o) {
    guardianDress(C, S, H, o);
    // the ball is carved with a ribbon; the cub lies on its back across the front of the plinth
    const b = S.ball;
    if (male) for (const t of [-0.35, 0.35]) C.chain(ringOf(b.c, b.r, t), [[0, 0.018 * S.u, 0.011 * S.u], [40, 0.018 * S.u, 0.011 * S.u]], { k: 0.006 * S.u, n: 1 });
    else cub(C, [b.c[0] - 0.02 * S.u, 0.12 * S.u, b.c[2] + 0.03 * S.u], 0.125 * S.u, -1.25);
  },
});
const ringOf = (c, r, t) => Array.from({ length: 41 }, (_, i) => {
  const a = (i / 40) * Math.PI * 2, q = Math.sqrt(1 - t * t);
  return [c[0] + r * t, c[1] + Math.cos(a) * r * q, c[2] + Math.sin(a) * r * q];
});

/** The bronze lion monopods that end the benches of the sphinx landing (quay.js): only the head and its short mane are the
 * big cat's; breast, leg and wings are pressed by `monopod`. */
export const QUAY_LION = {
  total: 1.22, pose: 'sit', body: false, open: 7, bow: 8, headSize: 1.1, tail: false,
  wide: 1.04, chin: 1.04, pads: 1.05, nose: 1.05, eye: 1.2, smile: 0, sad: 0.35, fang: 0.1, beard: 1,
  mane: 'short', volume: 0.9, lockSize: 0.95, lockLong: 0.8, lockThick: 1.3, curl: 1.4, wave: 0.8, seed: 64,
  dress: (C, S) => monopod(C, S),
};

/** Банковский мост, P. Sokolov, 1826: a lioness with a long neck and muzzle, a ruff along the jaw. */
export const BANK_BRIDGE = {
  total: 1.85, pose: 'sit', seat: 'griffin', headAt: [1.345, 0.3], bow: 3, headSize: 0.155 / 0.175, size: 0.175, brawn: 1.05, lean: 0.35, tail: 1, tuft: false,
  mane: false, face: 'lioness', open: 17, long: 1.24, wide: 0.95, deep: 1, chin: 1.06, pads: 0.95, cheek: 0.95, nose: 0.95, brow: 0.95, eye: 0.95, smile: 0.3, sad: -0.8, fang: 0.35, ear: 0.9,
  dress(C, S, H, o) {
    shoulders(C, S);
    ruff(C, H, o);
  },
};

/** Египетский мост, P. Sokolov, 1826: a woman's classical face and bust on a lying lion, on a plate 2.9 m long. */
export const EGYPTIAN_BRIDGE = {
  unit: 1.37, pose: 'lie', seat: 'empire', headAt: [0.941, 0.262], headSize: 0.135 / 0.175, headTall: 1, headDeep: 1.07, claws: false, size: 0.175, mane: false, head3: 'humanFace', plain: true, breast: false, melt: 0.07, brawn: 0.86, lean: 0, tail: 1, tuft: false,
  human: { bold: 1.6, lidLow: 0.95, duct: 1, greek: 1, mouthUp: 0.05, skull: 0.75, full: 1, lips: 1.2, mouth: 0.82, noseLong: 1.04, noseWide: 0.92, cheeks: 1.1, eyeLong: 1.08, eyeHigh: 1.32, jaw: 0.98, ears: 1.12, earTall: 1.04, earFront: 0.2, earUp: -0.135, earOut: 0.45, earSide: 0.07, brow: 0.8, browIn: 0.05, smile: 0 },
  pawF: { size: 0.94, high: 1.05, long: 0.92, web: true }, pawH: { size: 0.92, high: 1.05, long: 0.95, web: true },
  hollow: empireHaunch, dress: empireDress, flow: true,
};

/** Сфинкс Аменхотепа III, XIV c. BC: broad and full-lipped, long eyes under raised brows, a smile; 4.9 m long. */
export const PHARAOH = {
  unit: 4.9 / 1.87, pose: 'lie', seat: 'pharaoh', headAt: [0.713, 0.314], headSize: 0.145 / 0.175, headTall: 0.72, claws: false, size: 0.175, mane: false, head3: 'humanFace', plain: true, brawn: 1.0, lean: 0, tail: 1, tuft: false,
  human: { bold: 1.9, lips: 1.15, mouth: 0.9, noseWide: 1.02, noseLong: 1.12, noseOut: 0.72, eyeLong: 1.36, eyeHigh: 1.12, lidLow: 0.55, ballTall: 1.15, slant: 0.03, cheeks: 1.0, jaw: 0.88, smile: 1, ears: 1.24, earTall: 1.14, earUp: 0.0, earOut: 0.45, earFront: 0.28, brow: 0.6, browIn: 0.1, browUp: 0.1, cosmetic: 0.7 },
  pawF: { cut: 'egypt', high: 0.85, size: 1.0 }, pawH: { cut: 'egypt', high: 0.98 },
  hollow: pharaohHaunch, dress: pharaohDress, flow: true,
};

/** The four of the pier of the Kushelev-Bezborodko dacha, grey granite, 1959-1960: a stout beast with the broad face of a man. */
export const DACHA = {
  unit: 1.5 / 1.87, pose: 'lie', seat: 'dacha', headAt: [0.922, 0.31], headSize: 0.155 / 0.175, headTall: 1.0, claws: false, size: 0.175, mane: false, head3: 'humanFace', plain: true, brawn: 1.05, lean: 0, tail: 1, tuft: false,
  human: { bold: 1.7, lips: 1.2, mouth: 0.95, noseWide: 1.15, noseLong: 1.0, noseOut: 0.8, eyeLong: 1.2, eyeHigh: 1.3, lidLow: 0.9, cheeks: 1.3, jaw: 1.25, smile: -0.5, ears: 0, brow: 1.3, browIn: 0.02, full: 0.8, skullTop: 0.76 },
  pawF: { high: 0.95, size: 1.06, long: 0.86, cleft: 0.35 }, pawH: { size: 0.95, high: 0.85, long: 0.85, cleft: 0.35 },
  hollow: dachaHaunch, dress: (C, S, H, o) => dachaDress(C, S, H, o), flow: true,
};
/** Their models, the pair in the court of the Stroganov Palace, pink granite, late 18th century: slimmer in the face, the head-cloth pleated. */
export const STROGANOV = {
  ...DACHA, stripes: true, brawn: 1.0, hollow: (C, S) => { dachaHaunch(C, S); pleatedCap(C, S); },
  human: { ...DACHA.human, bold: 1.5, noseWide: 0.98, noseOut: 0.95, cheeks: 0.98, jaw: 0.98, full: 0.5, lips: 1.05, smile: 0.35, skullTop: 0.8 },
};

export const RECIPES = {
  'laval-lion': { title: 'Лев дома Лаваль', floor: 0.35, levels: { near: 36000, lite: 14000, mid: 900, far: 260 }, face: { near: 15000, lite: 6000, mid: 0, far: 0 }, faceBox: [1.7, 1.8, 1.7, 2.2, 1.6, 1.7], press: (C) => pressLaval(C) },
  'palace-pier-lion': { title: 'Лев Дворцовой пристани', floor: 1.3, levels: LEVELS, face: HEAD, press: (C) => press(C, PIER_LION) },
  'lobanov-lion': { title: 'Лев дома Лобанова-Ростовского', floor: 1.0, levels: LEVELS, face: HEAD, press: (C) => press(C, LOBANOV_LION) },
  'dacha-sphinx': { title: 'Сфинкс пристани дачи Кушелева-Безбородко', floor: 0.45, levels: LEVELS, face: HEAD, press: (C) => press(C, DACHA) },
  'stroganov-sphinx': { title: 'Сфинкс во дворе Строгановского дворца', floor: 0.45, levels: LEVELS, face: HEAD, press: (C) => press(C, STROGANOV) },
  'fence-lion': { title: 'Лев ограды дачи Безбородко', floor: 0.25, levels: { near: 12500, lite: 5200, mid: 340, far: 80 }, face: { near: 5600, lite: 2200, mid: 0, far: 0 }, press: (C) => press(C, FENCE_LION) },
  'spit-lion': { title: 'Лев пристани на стрелке Елагина острова', floor: 0.55, levels: { ...LEVELS, near: 48000 }, face: HEAD, press: (C) => press(C, SPIT_LION) },
  'mikhailovsky-west': { title: 'Лев Михайловского дворца, западный', floor: 0.55, levels: { ...LEVELS, near: 41000 }, face: { ...HEAD, near: 18000 }, press: (C) => press(C, MIKHAILOVSKY_WEST) },
  'mikhailovsky-east': { title: 'Лев Михайловского дворца, восточный', floor: 0.55, levels: { ...LEVELS, near: 41000 }, face: { ...HEAD, near: 18000 }, press: (C) => press(C, MIKHAILOVSKY_EAST) },
  'egyptian-bridge': {
    title: 'Сфинкс Египетского моста', cell: 0.0038, faceCell: 0.0024, dense: 420000, floor: 0.7, levels: { near: 49000, lite: 17000, mid: 1200, far: 280 }, face: { near: 18000, lite: 5200, mid: 420, far: 0 }, press: (C) => press(C, EGYPTIAN_BRIDGE),
    // (the low steps of the hood and of the shoulder blade want triangles of their own)
    regions: [{ name: 'hood', box: [-0.36, 0.26, -0.29, 0.36, 1.2, 0.5], tris: { near: 21000, lite: 7600, mid: 420, far: 0 } }], smooth: true,
    // (the plume of the two on the Malaya Nevka bends forward, that of the four on the bridge back)
    more: Object.fromEntries([['gold', 'back'], ['gold-fore', 'fore']].map(([k, lean]) => [k, { floor: 0, levels: { near: 17000, lite: 6000, mid: 500, far: 90 }, press: (C, B) => empireGold(C, B, lean) }])),
  },
  'sphinx-amenhotep': { title: 'Сфинкс Аменхотепа III', floor: 0.9, faceCell: 0.0032, dense: 420000, levels: { near: 90000, lite: 30000, mid: 2200, far: 420 }, face: { near: 48000, lite: 15000, mid: 900, far: 0 }, press: (C) => press(C, PHARAOH) },
  'quay-lion': { title: 'Крылатый лев скамьи на пристани со сфинксами', floor: 0.3, levels: { near: 12000, lite: 5200, mid: 600, far: 110 }, face: { near: 5000, lite: 2100, mid: 0, far: 0 }, press: (C) => press(C, QUAY_LION) },
  'bank-bridge': {
    title: 'Грифон Банковского моста', floor: 0.85, levels: { near: 34000, lite: 13000, mid: 1000, far: 240 }, face: { near: 14000, lite: 5200, mid: 360, far: 0 },
    press(C) {
      const b = press(C, BANK_BRIDGE);
      return { ...b, keys: { globe: [0, GLOBE.y * b.u, GLOBE.z * b.u], globeR: GLOBE.r * b.u } };
    },
    more: { gold: { floor: 0, levels: { near: 26000, lite: 11000, mid: 700, far: 200 }, press: griffinGold } },
  },
  'shi-tsza-male': { title: 'Ши-цза с шаром', floor: 0.4, levels: LEVELS, face: HEAD, press: (C) => press(C, SHI_TSZA(true)) },
  'shi-tsza-female': { title: 'Ши-цза с детёнышем', floor: 0.4, levels: LEVELS, face: HEAD, press: (C) => press(C, SHI_TSZA(false)) },
  'lion-bridge': { title: 'Лев Львиного моста', floor: 0.9, cell: 0.0048, levels: { ...LEVELS, near: 62000 }, face: { ...HEAD, near: 32000 }, press: (C) => press(C, LION_BRIDGE) },
};
