/**
 * The carved beasts of the city, one recipe each: what is pressed in clay (press.js and the modules beside it), how
 * big it is, and how many triangles its levels get. `node scripts/pack-beasts.mjs <name>` bakes them.
 *
 * A recipe: `title`, `cell` (the finest grid, in units of the beast), `floor` (half the top of the pedestal, metres),
 * `levels` / `face` (triangles of the levels, and of the head within them), `press(clay)` → `{ u, S, H, kp }` for the
 * stone, and `more`: further parts in another material (a gilded wing, a chain), each baked into a file of its own.
 */
import { press } from './press.js';
import { ruff, shoulders, griffinGold, GLOBE } from './griffin.js';
import { guardianDress, cub } from './guardian.js';
import { noise3 } from '../../src/world/landmark/kit/beast/mesh.js';
import { empireDress, empireGold, pharaohDress } from './sphinx.js';

/** Triangles of the levels: the whole beast, and its head and mane within that. */
const LEVELS = { near: 44000, lite: 17000, mid: 3400, far: 300 };
const HEAD = { near: 17000, lite: 6500, mid: 1100, far: 90 };

/** Львиный мост, P. Sokolov, 1825: seated far back, broad face, round eyes, wide open mouth, long waving locks. */
export const LION_BRIDGE = {
  total: 2.1, pose: 'sit', seat: 'long', girth: 1.15, brawn: 1.3, lean: 0.4, open: 15, headSize: 1.12, tail: 1,
  wide: 1.08, chin: 1.08, pads: 1.1, cheek: 1.05, nose: 0.98, eye: 1.2, smile: 1, sad: 0.25, fang: 0.05, beard: 1,
  volume: 1.1,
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
  total: 1.6, pose: 'stand', ball: 1, orb: true, turn: 30, bow: 15, open: 10, girth: 1.12, brawn: 1.16, lean: 0.7, headSize: 1.06, tail: -1,
  wide: 1.12, long: 1.1, chin: 1.05, pads: 1.15, cheek: 1.08, nose: 1.22, eye: 1.18, smile: 0.5, sad: 0.4, fang: 0.15, beard: 1,
  volume: 1.05, lockSize: 0.92, lockLong: 0.88, lockThick: 1.25, curl: 1.8, wave: 0.6, fall: 0.95, tuck: 0.85, clear: 0.115, seed: 21,
  dress(C, S) {
    const u = S.u, z = 0.02 * u;
    const bark = (t, a) => 0.012 * u * noise3(t * 3.1 + 1.3, Math.cos(a) * 1.7, Math.sin(a) * 1.7 + 5) + 0.006 * u * Math.cos(a * 5 + t * 2);
    C.chain([[0, -0.02 * u, z], [0.01 * u, 0.2 * u, z + 0.01 * u], [0, 0.42 * u, z], [0, 0.62 * u, z + 0.02 * u]], [[0, 0.15 * u, 0.13 * u], [0.5, 0.115 * u, 0.1 * u], [2, 0.105 * u, 0.095 * u], [3, 0.14 * u, 0.13 * u]], { k: 0.05 * u, n: 5, disp: bark });
  },
};

/** Львы у Михайловского дворца (Русский музей), cast iron, 1825: bulky, the jaws open, the mane in longer waving locks
 * that hang from the breast. */
export const MIKHAILOVSKY_LION = {
  total: 1.44, pose: 'stand', ball: -1, orb: true, turn: -30, bow: 8, open: 15, girth: 1.26, brawn: 1.34, lean: 0.35, headSize: 1.12, tail: -1,
  wide: 1.1, long: 0.98, chin: 1.05, pads: 1.08, cheek: 1.06, nose: 1.05, eye: 1.1, smile: 0.3, sad: 0.7, fang: 0.35, beard: 1,
  volume: 1.15, lockSize: 1.0, lockLong: 0.95, lockThick: 1.1, curl: 1.2, wave: 1.0, tuck: 0.85, seed: 47,
};

/** Ши-цза, Jilin, 1906: `inner` = the side of the paw on the ball (the male, his right) or on the cub (the female). */
export const SHI_TSZA = (male) => ({
  total: 1.55, pose: 'sit', seat: 'guardian', headAt: [1.19, 0.29], headSize: 0.25 / 0.175, bow: 2, brawn: 1.4, lean: 0, plain: true, mane: 'snails',
  face: 'classical', size: 0.175, head3: 'guardianFace', ball: male ? -1 : 1, orb: male, tail: false,
  dress(C, S, H, o) {
    guardianDress(C, S, H, o);
    // the ball is carved with a ribbon; the cub lies on its back across the front of the plinth
    const b = S.ball;
    if (male) for (const t of [-0.35, 0.35]) C.chain(ringOf(b.c, b.r, t), [[0, 0.012 * S.u, 0.008 * S.u], [16, 0.012 * S.u, 0.008 * S.u]], { k: 0.004 * S.u, n: 1 });
    else cub(C, [b.c[0] - 0.02 * S.u, 0.12 * S.u, b.c[2] + 0.03 * S.u], 0.125 * S.u, -1.25);
  },
});
const ringOf = (c, r, t) => Array.from({ length: 17 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2, q = Math.sqrt(1 - t * t);
  return [c[0] + r * t, c[1] + Math.cos(a) * r * q, c[2] + Math.sin(a) * r * q];
});

/** Банковский мост, P. Sokolov, 1826: a lioness with a long neck and muzzle, a ruff along the jaw. */
export const BANK_BRIDGE = {
  total: 1.85, pose: 'sit', seat: 'griffin', headAt: [1.345, 0.3], bow: 3, headSize: 0.155 / 0.175, size: 0.175, brawn: 1.05, lean: 0.35, tail: 1, tuft: false,
  mane: false, face: 'lioness', open: 17, long: 1.24, wide: 0.95, deep: 1, chin: 1.06, pads: 0.95, cheek: 0.95, nose: 0.95, brow: 0.95, eye: 0.95, smile: 0.3, sad: -0.8, fang: 0.35, ear: 0.9,
  dress(C, S, H, o) {
    shoulders(C, S);
    ruff(C, H, o);
  },
};

/** Египетский мост, P. Sokolov, 1826: a woman's classical face and bust on a lying lion, 2.8 m long. */
export const EGYPTIAN_BRIDGE = {
  unit: 2.8 / 1.87, pose: 'lie', seat: 'empire', headAt: [1.02, 0.32], headSize: 0.145 / 0.175, claws: false, size: 0.175, mane: false, head3: 'humanFace', plain: true, breast: false, melt: 0.11, brawn: 0.86, lean: 0.1, tail: 1, tuft: false,
  human: { lips: 1.1, mouth: 0.88, noseLong: 0.94, noseWide: 0.9, cheeks: 1.05, eyeLong: 1.0, eyeHigh: 1.1, jaw: 0.88, ears: 0.95, earFront: 0.12, earUp: 0.06, brow: 0.7, smile: 0.2 },
  dress: empireDress,
};

/** Сфинкс Аменхотепа III, XIV c. BC: broad and full-lipped, long eyes under raised brows, a smile; 4.9 m long. */
export const PHARAOH = {
  unit: 4.9 / 1.87, pose: 'lie', seat: 'pharaoh', headAt: [0.84, 0.32], headSize: 0.15 / 0.175, claws: false, size: 0.175, mane: false, head3: 'humanFace', plain: true, brawn: 1.12, lean: 0, tail: 1, tuft: false,
  human: { lips: 1.3, mouth: 1.12, noseWide: 1.2, noseLong: 0.88, eyeLong: 1.25, eyeHigh: 0.9, slant: 0.05, cheeks: 1.06, jaw: 0.98, smile: 1, ears: 1.35, earUp: 0.14, earOut: 0.55, brow: 0.7, cosmetic: 1 },
  dress: pharaohDress,
};

export const RECIPES = {
  'palace-pier-lion': { title: 'Лев Дворцовой пристани', floor: 1.3, levels: LEVELS, face: HEAD, press: (C) => press(C, PIER_LION) },
  'lobanov-lion': { title: 'Лев дома Лобанова-Ростовского', floor: 1.0, levels: LEVELS, face: HEAD, press: (C) => press(C, LOBANOV_LION) },
  'mikhailovsky-lion': { title: 'Лев Михайловского дворца', floor: 0.9, levels: { near: 34000, lite: 13000, mid: 2600, far: 220 }, face: { near: 14000, lite: 5200, mid: 900, far: 70 }, press: (C) => press(C, MIKHAILOVSKY_LION) },
  'egyptian-bridge': {
    title: 'Сфинкс Египетского моста', cell: 0.0045, floor: 0.7, levels: { near: 36000, lite: 14000, mid: 2800, far: 260 }, face: { near: 14000, lite: 5200, mid: 1000, far: 80 }, press: (C) => press(C, EGYPTIAN_BRIDGE),
    more: { gold: { floor: 0, levels: { near: 11000, lite: 5000, mid: 1100, far: 90 }, press: empireGold } },
  },
  'sphinx-amenhotep': { title: 'Сфинкс Аменхотепа III', floor: 0.9, levels: { near: 60000, lite: 24000, mid: 5600, far: 420 }, face: { near: 26000, lite: 10000, mid: 2000, far: 160 }, press: (C) => press(C, PHARAOH) },
  'bank-bridge': {
    title: 'Грифон Банковского моста', floor: 0.85, levels: { near: 34000, lite: 13000, mid: 2600, far: 240 }, face: { near: 14000, lite: 5200, mid: 900, far: 70 },
    press(C) {
      const b = press(C, BANK_BRIDGE);
      return { ...b, keys: { globe: [0, GLOBE.y * b.u, GLOBE.z * b.u], globeR: GLOBE.r * b.u } };
    },
    more: { gold: { floor: 0, levels: { near: 26000, lite: 11000, mid: 2400, far: 200 }, press: griffinGold } },
  },
  'shi-tsza-male': { title: 'Ши-цза с шаром', floor: 0.4, levels: LEVELS, face: HEAD, press: (C) => press(C, SHI_TSZA(true)) },
  'shi-tsza-female': { title: 'Ши-цза с детёнышем', floor: 0.4, levels: LEVELS, face: HEAD, press: (C) => press(C, SHI_TSZA(false)) },
  'lion-bridge': { title: 'Лев Львиного моста', floor: 0.9, levels: LEVELS, face: HEAD, press: (C) => press(C, LION_BRIDGE) },
};
