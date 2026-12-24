/**
 * What the two near levels show beyond the colours of look.js: how the clothes are cut, their pattern, the kind of trousers and shoes, the face and the
 * hair. Four numbers at the end of a figure's record (`LAYOUT.CLOTHES`, `LAYOUT.FACE`, `LAYOUT.HAIRDO`), worked out from the record itself (sex, age,
 * colours, flags, seed), so `dressUp` may be called again after roles.js has changed the clothes (a new record holds -1 in `CLOTHES`). Pure, no three.js; the codes are read by paint.js.
 */
import { FEAT, REGION } from './model.js';
import { FACES, facesOf, HAIR, HAIR_OF, HAIR_ROW } from './shapes.js';
import { LAYOUT } from './look.js';

/** How the top is made. */
export const CUT = Object.freeze({ TEE: 0, SHIRT: 1, JACKET: 2, COAT: 3, HOODIE: 4, SWEATER: 5, DENIM: 6, DRESS: 7, PUFFER: 8, BLAZER: 9, VEST: 10, NONE: 15 });
/** How many of the winter jackets and coats are quilted down, about zero and in a frost: the rest are parkas and wool (render.js asks the seed the same). */
export const QUILTED = Object.freeze([0.34, 0.5]);
export const PATTERN = Object.freeze({ NONE: 0, STRIPES: 1, CHECK: 2, PRINT: 3, FLORAL: 4, MELANGE: 5, BLOCK: 6 });
export const LEGS = Object.freeze({ CHINO: 0, JEANS: 1, SWEAT: 2, TIGHTS: 3, FORMAL: 4, WIDE: 5 });
export const SHOE = Object.freeze({ LEATHER: 0, SNEAKER: 1, BOOT: 2 });
/** Marks beside the trousers and the shoes: dark glasses, painted lips. */
export const MARK = Object.freeze({ SUN: 64, LIPS: 128 });

const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const grey = (r, g, b) => (r << 16) | (g << 8) | b;
/** Second colours of prints, checks and stripes on a light and on a dark cloth: ink, navy, brick, moss, ochre; cream, pale blue, sand, rose. */
const ON_LIGHT = [grey(0x26, 0x2b, 0x38), grey(0x1e, 0x3a, 0x6e), grey(0x8c, 0x3a, 0x30), grey(0x4e, 0x5e, 0x46), grey(0xa8, 0x7a, 0x3a), grey(0x5e, 0x61, 0x66)];
const ON_DARK = [grey(0xd8, 0xd4, 0xc8), grey(0x8f, 0xa4, 0xb8), grey(0xb0, 0x9a, 0x7a), grey(0xa8, 0x6a, 0x6e), grey(0x6a, 0x70, 0x78)];

/** A number 0..1 of the person for a question `k`: always the same answer to the same question. */
function ask(seed, k) {
  let x = Math.imul((seed * 16777216) | 0, 0x9e3779b1) ^ Math.imul(k + 11, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
}
const pickOf = (list, u) => list[Math.min(list.length - 1, Math.floor(u * list.length))];
/** The first key whose share of 100 covers `u`. */
const share = (u, table) => { let x = u * 100; for (const [k, w] of table) { x -= w; if (x < 0) return k; } return table[table.length - 1][0]; };

/** The row of the face: a head of the sex and the age, of a look that goes with the skin and the hair. */
export function faceOf(out, o) {
  const L = LAYOUT, seed = out[o + L.SEED], q = (k) => ask(seed, k);
  const child = out[o + L.CHILD] > 0.05, old = out[o + L.OLD], sex = out[o + L.FEM] > 0.2 ? 1 : 0;
  const age = child ? 'c' : old >= 0.42 ? 'o' : old > 0.02 ? 'm' : q(1) < 0.56 ? 'y' : 'm';
  const [hr] = rgb(out[o + L.COL + REGION.HAIR]), [sr] = rgb(out[o + L.COL + REGION.SKIN]);
  const dark = hr < 0x40, brown = sr < 0xba;
  const kin = brown ? (q(2) < 0.5 ? 'c' : 'a') : dark && old < 0.42 ? share(q(2), [['e', 60], ['a', 21], ['c', 19]]) : 'e';
  let rows = facesOf(sex, age, kin);
  if (!rows.length) rows = facesOf(sex, age);
  if (!rows.length) rows = FACES.map((_, i) => i);
  return pickOf(rows, q(3));
}

/** The row of the hair (the next one is the same style under a hat), or -1: a shaven head. */
export function hairOf(out, o) {
  const L = LAYOUT, seed = out[o + L.SEED], F = out[o + L.FLAGS], q = ask(seed, 4);
  const old = out[o + L.OLD] >= 0.42, child = out[o + L.CHILD] > 0.05, woman = out[o + L.FEM] > 0.2;
  const peak = (F & FEAT.PEAKED) === FEAT.PEAKED;
  let list;
  if (F & FEAT.PONYTAIL) list = !woman || peak ? [HAIR.indexOf('lowpony')] : HAIR_OF.pony;
  else if (F & FEAT.HAIR_BUN) list = peak ? [HAIR.indexOf('lowbun')] : HAIR_OF.bun;
  else if (F & FEAT.HAIR_LONG) list = HAIR_OF.long;
  else if (F & FEAT.HAIR_SHORT) list = woman ? (old ? HAIR_OF.oldShort : HAIR_OF.short) : child ? HAIR_OF.boy : peak ? [HAIR.indexOf('crew')] : old ? HAIR_OF.oldMan : HAIR_OF.man;
  else if (q < 0.35 && !old) return -1;
  else list = HAIR_OF.bald;
  return HAIR_ROW + 2 * pickOf(list, ask(seed, 5));
}

/**
 * Write the four numbers. The two colours of a pattern are the top's and the slot of the inner layer, which a closed garment does not show.
 * @param {Float32Array} out @param {number} o offset of the record
 * @param {{sun?: boolean, cut?: number}} [hint] dark glasses; the cut, where the clothes were chosen for it
 */
export function dressUp(out, o, hint) {
  const L = LAYOUT, C = o + L.COL, seed = out[o + L.SEED], q = (k) => ask(seed, k);
  let F = out[o + L.FLAGS];
  const c = (r) => out[C + r];
  const skin = c(REGION.SKIN), top = c(REGION.TOP), bulk = out[o + L.BULK], woman = out[o + L.FEM] > 0.5, child = out[o + L.CHILD] > 0.05, old = out[o + L.OLD] >= 0.42;
  const peak = (F & FEAT.PEAKED) === FEAT.PEAKED, costume = !peak && (F & (FEAT.TRICORN | FEAT.WIG)) !== 0;
  const [r, g, b] = rgb(top), lum = 0.3 * r + 0.59 * g + 0.11 * b, denim = b > 1.3 * r && b - r > 36 && b < 170;
  // (asked again, a closed garment holds the second colour of its pattern in the slot of the inner layer)
  const was = out[o + L.CLOTHES], shows = was < 0 || was >= 256 || (was & 15) === CUT.COAT || (was & 15) === CUT.BLAZER;
  const layered = shows && c(REGION.INNER) !== top, tail = (F & FEAT.SKIRT) !== 0 && c(REGION.SKIRT) === top;
  const bareArm = c(REGION.UARM) === skin, bareHand = c(REGION.FARM) === skin;

  // the cut
  let cut;
  if (hint && hint.cut !== undefined) cut = hint.cut;
  else if (costume || top === skin) cut = CUT.NONE;
  else if (F & FEAT.BROOM) cut = CUT.VEST;
  else if (peak) cut = tail ? CUT.COAT : bulk < 0.3 ? CUT.SHIRT : CUT.JACKET;
  else if (F & FEAT.CUBE) cut = bulk > 0.6 ? CUT.PUFFER : CUT.JACKET;
  else if (tail && (bareArm || bareHand || bulk < 0.15)) cut = CUT.DRESS;
  else if (tail) cut = bulk > 0.6 ? share(q(10), [[CUT.PUFFER, 55], [CUT.COAT, 45]]) : bulk > 0.2 ? CUT.COAT : CUT.DRESS;
  else if (bulk < 0.15) cut = woman ? share(q(10), [[CUT.TEE, 58], [CUT.SHIRT, 22], [CUT.DRESS, 20]]) : share(q(10), [[CUT.TEE, 70], [CUT.SHIRT, 30]]);
  else if (bulk < 0.4) {
    if (!layered) cut = child ? share(q(10), [[CUT.HOODIE, 45], [CUT.SWEATER, 35], [CUT.TEE, 20]]) : old ? share(q(10), [[CUT.SWEATER, 50], [CUT.SHIRT, 50]]) : share(q(10), [[CUT.HOODIE, 32], [CUT.SWEATER, 34], [CUT.SHIRT, 34]]);
    else if (denim) cut = CUT.DENIM;
    else cut = child ? CUT.JACKET : share(q(10), old ? [[CUT.JACKET, 65], [CUT.BLAZER, 35]] : [[CUT.JACKET, 58], [CUT.BLAZER, 24], [CUT.SHIRT, 18]]);
  } else cut = bulk > 0.6 ? share(q(10), [[CUT.PUFFER, 62], [CUT.JACKET, 30], [CUT.COAT, 8]]) : share(q(10), [[CUT.JACKET, 60], [CUT.PUFFER, 16], [CUT.BLAZER, 10], [CUT.DENIM, denim ? 14 : 0]]);
  // (down is quilted where the renderer quilts it: render.js, the same question of the seed)
  if (bulk > 0.6 && cut !== CUT.NONE && !peak) cut = (seed * 5.31) % 1 < QUILTED[bulk > 0.9 ? 1 : 0] ? CUT.PUFFER : cut === CUT.PUFFER ? (tail ? CUT.COAT : CUT.JACKET) : cut;

  // how far it is open, 0..15
  const lapel = cut === CUT.COAT || cut === CUT.BLAZER;
  let open = 0;
  if (layered && (cut === CUT.JACKET || cut === CUT.DENIM || cut === CUT.SHIRT || cut === CUT.BLAZER || cut === CUT.PUFFER)) open = bulk < 0.4 ? 3 + Math.floor(q(11) * 12) : bulk < 0.6 ? (q(11) < 0.4 ? 2 + Math.floor(q(12) * 8) : 0) : 0;
  else if (layered && cut === CUT.COAT && bulk < 0.6 && q(11) < 0.45) open = 3 + Math.floor(q(12) * 9);

  // the pattern, and its second colour where nothing of an inner layer shows
  let pattern = PATTERN.NONE;
  const u = q(13);
  const sailor = lum > 0xe8 && c(REGION.INNER) === 0x1e3a6e && bulk < 0.15;
  if (cut === CUT.TEE) pattern = sailor ? PATTERN.STRIPES : u < 0.36 ? PATTERN.PRINT : u < 0.41 ? PATTERN.STRIPES : u < 0.55 ? PATTERN.MELANGE : PATTERN.NONE;
  else if (cut === CUT.SHIRT) pattern = u < 0.3 ? PATTERN.CHECK : u < 0.38 && woman ? PATTERN.FLORAL : PATTERN.NONE;
  else if (cut === CUT.DRESS) pattern = u < 0.42 ? PATTERN.FLORAL : u < 0.5 ? PATTERN.STRIPES : PATTERN.NONE;
  else if (cut === CUT.SWEATER) pattern = u < 0.12 ? PATTERN.STRIPES : u < 0.62 ? PATTERN.MELANGE : PATTERN.NONE;
  else if (cut === CUT.HOODIE) pattern = u < 0.3 ? PATTERN.PRINT : u < 0.62 ? PATTERN.MELANGE : PATTERN.NONE;
  else if (cut === CUT.JACKET && (child || u < 0.1) && open === 0) pattern = PATTERN.BLOCK;
  else if (lapel) pattern = u < 0.4 ? PATTERN.MELANGE : u < (cut === CUT.BLAZER ? 0.58 : 0.46) ? PATTERN.CHECK : PATTERN.NONE;
  if (peak || F & (FEAT.CUBE | FEAT.BROOM)) pattern = PATTERN.NONE;
  if (hint && hint.plain) pattern = PATTERN.NONE;
  if (pattern !== PATTERN.NONE && pattern !== PATTERN.MELANGE && !sailor && open === 0 && !lapel) out[C + REGION.INNER] = pickOf(lum > 120 ? ON_LIGHT : ON_DARK, q(14));

  // a collar that folds down over a shirt, a jacket or a coat; none over a scarf or a hood
  if ((cut === CUT.SHIRT || cut === CUT.DENIM || lapel) && !costume && !(F & (FEAT.SCARF | FEAT.HOOD))) F |= FEAT.COLLAR;
  else if (cut === CUT.TEE || cut === CUT.DRESS || cut === CUT.SWEATER || cut === CUT.HOODIE) F &= ~FEAT.COLLAR;
  out[o + L.FLAGS] = F;

  // trousers and shoes
  const [tr, , tb] = rgb(c(REGION.THIGH)), dark = tr < 0x40, warm = tr > tb + 20;
  let legs = LEGS.CHINO;
  if (c(REGION.THIGH) === skin) legs = LEGS.CHINO;
  else if (costume) legs = LEGS.FORMAL;
  else if (F & FEAT.SKIRT && !tail) legs = LEGS.TIGHTS;
  else if (c(REGION.THIGH) === top && lapel) legs = LEGS.FORMAL; // a suit
  else if (tb > tr * 1.25 && tb - tr > 40 && !peak) legs = LEGS.JEANS;
  else if (peak || (lapel && !warm && q(15) < 0.6) || (old && q(15) < 0.7)) legs = LEGS.FORMAL;
  else if (dark && woman && !child) legs = share(q(15), [[LEGS.TIGHTS, 28], [LEGS.JEANS, 40], [LEGS.WIDE, 20], [LEGS.CHINO, 12]]);
  else if (warm) legs = woman && q(15) < 0.4 ? LEGS.WIDE : LEGS.CHINO;
  else legs = share(q(15), [[LEGS.JEANS, 48], [LEGS.SWEAT, child ? 40 : 18], [LEGS.CHINO, 34]]);
  const [sr, sg, sb] = rgb(c(REGION.SHOES)), white = Math.min(sr, sg, sb) > 0xc0, black = Math.max(sr, sg, sb) < 0x40;
  let shoe = SHOE.SNEAKER;
  if (costume || peak || (legs === LEGS.FORMAL && !white)) shoe = SHOE.LEATHER;
  else if (white) shoe = SHOE.SNEAKER;
  else if (black || sr > sb + 18) shoe = bulk > 0.4 ? share(q(16), [[SHOE.BOOT, 62], [SHOE.SNEAKER, 18], [SHOE.LEATHER, 20]]) : share(q(16), [[SHOE.SNEAKER, 48], [SHOE.LEATHER, 42], [SHOE.BOOT, 10]]);

  const before = out[o + L.CLOTHES + 1];
  const sun = hint && hint.sun !== undefined ? hint.sun : (before & MARK.SUN) !== 0;
  const lips = woman && !child && !old && q(17) < 0.4;
  out[o + L.CLOTHES] = cut + 16 * pattern + 256 * open;
  out[o + L.CLOTHES + 1] = legs + 8 * shoe + (sun ? MARK.SUN : 0) + (lips ? MARK.LIPS : 0);
  out[o + L.FACE] = faceOf(out, o);
  out[o + L.HAIRDO] = hairOf(out, o);
}
