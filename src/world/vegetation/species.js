/**
 * Species of the city's trees and shrubs, their shapes and their year (docs/style/street.md §11.2, §11.6;
 * life.md §2.1). Pure data and pure functions: used in the workers (choosing a species) and on the main thread
 * (seasonal colours for the shaders).
 *
 * A species is drawn by one of five geometry families (`FAMILY`): the family gives the branch architecture, the
 * species the crown proportions, leaf texture, bark, colours and calendar.
 */

/** Geometry families. */
export const FAMILY = Object.freeze({ EGG: 0, DOME: 1, NARROW: 2, CONIFER: 3, SHRUB: 4 });
export const FAMILY_COUNT = 5;

/** Leaf texture cells of the atlas (src/world/vegetation/textures.js). */
export const LEAF = Object.freeze({
  HEART: 0, // lime, lilac
  PALMATE: 1, // Norway maple, box elder
  OVATE: 2, // poplar, glossy
  SMALL: 3, // elm, birch: small serrate leaves
  PINNATE: 4, // ash, rowan
  CHESTNUT: 5, // horse chestnut: palmate compound
  OAK: 6,
  NARROW: 7, // willow
  SPRUCE: 8,
  LARCH: 9,
  PINE: 10,
  SHRUB: 11, // cotoneaster, privet: tiny dense leaves
});

/**
 * @typedef {Object} Species
 * @property {string} id
 * @property {string} ru Russian name
 * @property {number} family `FAMILY`
 * @property {number} leaf `LEAF` cell
 * @property {number} width crown width as a fraction of the height (street.md §11.2 "crown envelope")
 * @property {number} base bare trunk as a fraction of the height
 * @property {number} trunk trunk diameter, metres, for a tree of 15 m
 * @property {string} bark bark colour (sRGB hex)
 * @property {number} barkStyle 0 furrowed, 1 birch (white with black cracks), 2 smooth, 3 scaly (pine, larch)
 * @property {number} tint summer leaf tint relative to the season's green: multiplier per channel
 * @property {string} autA autumn colour of most leaves (sRGB hex)
 * @property {string} autB autumn colour of the rest (maples go red)
 * @property {number[]} pheno day of the year: [leaf-out, colour starts, colour complete, bare]; evergreens null
 * @property {number} gloss 0 matt .. 1 glossy leaves (poplar)
 * @property {[string, number, number]|null} flower colour and the days it starts and ends
 */

/** @type {Species[]} */
export const SPECIES = [
  { id: 'lime', ru: 'липа', family: FAMILY.EGG, leaf: LEAF.HEART, width: 0.6, base: 0.3, trunk: 0.5, bark: '#4a4844', barkStyle: 0, tint: [1, 1, 1], autA: '#d9b63a', autB: '#c9a83a', pheno: [135, 258, 282, 302], gloss: 0.2, flower: ['#c8c86a', 183, 197] },
  { id: 'poplar', ru: 'тополь', family: FAMILY.NARROW, leaf: LEAF.OVATE, width: 0.4, base: 0.35, trunk: 0.85, bark: '#6a645a', barkStyle: 0, tint: [0.88, 0.96, 0.9], autA: '#a9a848', autB: '#c4b048', pheno: [135, 268, 292, 304], gloss: 0.7, flower: null },
  { id: 'maple', ru: 'клён', family: FAMILY.DOME, leaf: LEAF.PALMATE, width: 0.8, base: 0.25, trunk: 0.45, bark: '#57534c', barkStyle: 0, tint: [1.04, 1.02, 0.96], autA: '#e0a030', autB: '#c9552a', pheno: [125, 262, 280, 298], gloss: 0.3, flower: ['#b8c83a', 118, 130] },
  { id: 'boxelder', ru: 'клён ясенелистный', family: FAMILY.DOME, leaf: LEAF.PINNATE, width: 0.75, base: 0.2, trunk: 0.3, bark: '#6b6658', barkStyle: 0, tint: [1.08, 1.06, 0.9], autA: '#c9b040', autB: '#a8a440', pheno: [128, 258, 278, 296], gloss: 0.2, flower: null },
  { id: 'elm', ru: 'вяз', family: FAMILY.DOME, leaf: LEAF.SMALL, width: 0.7, base: 0.4, trunk: 0.7, bark: '#4c463e', barkStyle: 0, tint: [0.95, 0.98, 0.92], autA: '#c8a838', autB: '#b09a3a', pheno: [130, 262, 284, 300], gloss: 0.15, flower: null },
  { id: 'ash', ru: 'ясень', family: FAMILY.EGG, leaf: LEAF.PINNATE, width: 0.6, base: 0.4, trunk: 0.55, bark: '#6a6860', barkStyle: 2, tint: [1.0, 1.0, 0.9], autA: '#b0a848', autB: '#c8b04a', pheno: [145, 258, 272, 286], gloss: 0.25, flower: null },
  { id: 'chestnut', ru: 'каштан', family: FAMILY.DOME, leaf: LEAF.CHESTNUT, width: 0.8, base: 0.22, trunk: 0.55, bark: '#5a5048', barkStyle: 3, tint: [0.92, 1.0, 0.92], autA: '#9a6a30', autB: '#c08a38', pheno: [128, 236, 278, 292], gloss: 0.3, flower: ['#efe8dc', 145, 160] },
  { id: 'oak', ru: 'дуб', family: FAMILY.DOME, leaf: LEAF.OAK, width: 0.9, base: 0.25, trunk: 1.0, bark: '#3e3a35', barkStyle: 0, tint: [0.9, 0.95, 0.85], autA: '#8a5a2c', autB: '#9c6a34', pheno: [145, 270, 290, 322], gloss: 0.35, flower: null },
  { id: 'birch', ru: 'берёза', family: FAMILY.NARROW, leaf: LEAF.SMALL, width: 0.42, base: 0.35, trunk: 0.32, bark: '#dcd8cc', barkStyle: 1, tint: [1.08, 1.06, 0.9], autA: '#d8b83a', autB: '#e0c448', pheno: [125, 250, 270, 292], gloss: 0.3, flower: null },
  { id: 'willow', ru: 'ива', family: FAMILY.DOME, leaf: LEAF.NARROW, width: 0.85, base: 0.2, trunk: 0.6, bark: '#5c5648', barkStyle: 0, tint: [1.0, 1.04, 0.95], autA: '#a8a848', autB: '#c0b44a', pheno: [122, 272, 296, 312], gloss: 0.2, flower: null },
  { id: 'larch', ru: 'лиственница', family: FAMILY.CONIFER, leaf: LEAF.LARCH, width: 0.35, base: 0.25, trunk: 0.5, bark: '#6a4a3a', barkStyle: 3, tint: [1.12, 1.12, 0.92], autA: '#d8a030', autB: '#c89030', pheno: [128, 280, 292, 305], gloss: 0.1, flower: null },
  { id: 'spruce', ru: 'ель', family: FAMILY.CONIFER, leaf: LEAF.SPRUCE, width: 0.38, base: 0.04, trunk: 0.45, bark: '#4e4038', barkStyle: 3, tint: [0.6, 0.78, 0.72], autA: '#2f4a32', autB: '#2f4a32', pheno: null, gloss: 0.2, flower: null },
  { id: 'pine', ru: 'сосна', family: FAMILY.CONIFER, leaf: LEAF.PINE, width: 0.45, base: 0.45, trunk: 0.5, bark: '#8a5a3e', barkStyle: 3, tint: [0.72, 0.85, 0.7], autA: '#3e5a38', autB: '#3e5a38', pheno: null, gloss: 0.2, flower: null },
  { id: 'rowan', ru: 'рябина', family: FAMILY.EGG, leaf: LEAF.PINNATE, width: 0.55, base: 0.3, trunk: 0.2, bark: '#6e6a62', barkStyle: 2, tint: [1.0, 1.0, 0.92], autA: '#c04a2a', autB: '#d0782e', pheno: [130, 250, 275, 296], gloss: 0.2, flower: ['#c8402a', 245, 320] },
  { id: 'lilac', ru: 'сирень', family: FAMILY.SHRUB, leaf: LEAF.HEART, width: 1.0, base: 0, trunk: 0.08, bark: '#5a5650', barkStyle: 2, tint: [0.92, 0.98, 0.9], autA: '#6a7040', autB: '#7a7a44', pheno: [122, 285, 305, 318], gloss: 0.3, flower: ['#a77fc0', 140, 166] },
  { id: 'shrub', ru: 'кустарник', family: FAMILY.SHRUB, leaf: LEAF.SHRUB, width: 1.0, base: 0, trunk: 0.06, bark: '#5a5248', barkStyle: 2, tint: [1.0, 1.04, 0.92], autA: '#b8662e', autB: '#9a8a3a', pheno: [128, 268, 290, 305], gloss: 0.25, flower: null },
];

/** Species index by id. */
export const SP = Object.freeze(Object.fromEntries(SPECIES.map((s, i) => [s.id, i])));
export const SPECIES_COUNT = SPECIES.length;

/** Contexts of a tree, the columns of street.md §11.2. */
export const CONTEXT = Object.freeze({ STREET: 0, CANAL: 1, GARDEN: 2, YARD: 3, SOVIET: 4 });

// Weights by context [street row, canal bank, old garden, historic yard, tier E] (street.md §11.2, E).
// Lilac is a shrub here; its yard share goes to the shrubs.
const BROAD_WEIGHTS = {
  lime: [0.7, 0.2, 0.55, 0.1, 0.18],
  poplar: [0.02, 0.55, 0.02, 0.35, 0.25],
  maple: [0.1, 0.1, 0.12, 0.15, 0.12],
  boxelder: [0, 0, 0, 0.2, 0.05],
  elm: [0.05, 0, 0.06, 0, 0.03],
  ash: [0.05, 0.05, 0.05, 0, 0.05],
  chestnut: [0.05, 0, 0.04, 0, 0.03],
  oak: [0.03, 0, 0.12, 0, 0.02],
  birch: [0, 0, 0.02, 0.1, 0.18],
  willow: [0, 0.1, 0.01, 0, 0.04],
  rowan: [0, 0, 0.01, 0.05, 0.08],
};
// Needle-leaved trees (`lt: "n"`): the bible gives larch for gardens; spruce and pine are what is planted
// in squares and Soviet districts [E].
const NEEDLE_WEIGHTS = {
  spruce: [0.7, 0.6, 0.5, 0.6, 0.5],
  larch: [0.2, 0.2, 0.3, 0.2, 0.2],
  pine: [0.1, 0.2, 0.2, 0.2, 0.3],
};

function table(weights) {
  const out = [];
  for (let c = 0; c < 5; c++) {
    const w = new Float64Array(SPECIES_COUNT);
    for (const id in weights) w[SP[id]] = weights[id][c];
    out.push(w);
  }
  return out;
}
const BROAD_TABLE = table(BROAD_WEIGHTS);
const NEEDLE_TABLE = table(NEEDLE_WEIGHTS);

/**
 * Weights of the species for a tree.
 * @param {number} context `CONTEXT`
 * @param {boolean} needle needle-leaved (`lt: "n"`)
 * @param {Object<string, number>|null} [override] species id -> weight (a named garden)
 * @returns {Float64Array} one weight per species
 */
export function speciesWeights(context, needle, override = null) {
  if (override && !needle) {
    const w = new Float64Array(SPECIES_COUNT);
    for (const id in override) if (SP[id] !== undefined) w[SP[id]] = override[id];
    return w;
  }
  return (needle ? NEEDLE_TABLE : BROAD_TABLE)[context] || BROAD_TABLE[CONTEXT.GARDEN];
}

/**
 * Choose a species with a uniform number in [0, 1).
 * @param {ArrayLike<number>} weights
 * @param {number} u
 * @returns {number} species index
 */
export function pickSpecies(weights, u) {
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i];
  if (!(total > 0)) return SP.lime;
  let x = u * total;
  for (let i = 0; i < weights.length; i++) {
    x -= weights[i];
    if (x < 0 && weights[i] > 0) return i;
  }
  for (let i = weights.length - 1; i >= 0; i--) if (weights[i] > 0) return i;
  return SP.lime;
}

/* ----------------------------------------------------------------------------------------------- seasons */

const smooth = (a, b, x) => {
  if (a === b) return x < a ? 0 : 1;
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Day of the year (1..365) of the season names of life.md §2.1. */
export const SEASONS = Object.freeze({ winter: [335, 74], spring: [75, 140], summer: [141, 253], autumn: [254, 334] });

/**
 * Russian name of the season of a day (life.md §2.1).
 * @param {number} day 1..365
 * @returns {'winter'|'spring'|'summer'|'autumn'}
 */
export function seasonOf(day) {
  if (day >= 75 && day <= 140) return 'spring';
  if (day >= 141 && day <= 253) return 'summer';
  if (day >= 254 && day <= 334) return 'autumn';
  return 'winter';
}

/**
 * State of a species' foliage on a day (street.md §11.6).
 * - `fallen`: share of the leaves that are not on the tree (1 = bare). Leaves fall in the order they turn.
 * - `grow`: size of the young leaves, 0.25 .. 1 (they unfold over three weeks in May).
 * - `turned`: share of the leaves that have their autumn colour.
 * - `flower`: 0..1 how much of the crown is in flower (lilac, chestnut candles, lime blossom, rowan berries).
 * @param {number} speciesIndex
 * @param {number} day day of the year, fractional allowed
 * @returns {{fallen: number, grow: number, turned: number, flower: number}}
 */
export function foliage(speciesIndex, day) {
  const s = SPECIES[speciesIndex] || SPECIES[0];
  let fallen = 0;
  let grow = 1;
  let turned = 0;
  if (s.pheno) {
    const [out, t0, t1, bare] = s.pheno;
    const fall0 = t0 + (t1 - t0) * 0.6;
    fallen = day < 200 ? 1 - smooth(out - 8, out + 4, day) : smooth(fall0, bare, day);
    grow = day < 200 ? 0.25 + 0.75 * smooth(out - 6, out + 20, day) : 1;
    turned = day < 200 ? 0 : smooth(t0, t1, day);
  }
  let flower = 0;
  if (s.flower) {
    const [, f0, f1] = s.flower;
    const len = f1 - f0;
    flower = smooth(f0 - 4, f0 + len * 0.25, day) * (1 - smooth(f1 - len * 0.2, f1 + 4, day));
  }
  return { fallen, grow, turned, flower };
}

/** The green of the season as street.md §11.6 gives it, by the age of the leaves (days after leaf-out). */
const GREENS = [
  [0, '#8db24a'], // fresh yellow-green
  [12, '#7aa444'],
  [24, '#5f8f3a'], // full young green
  [45, '#4a7434'], // deep green
];
const TIRED = '#55703a'; // August

function hexRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Summer leaf colour of a species on a day, sRGB bytes (before the autumn turn, which the shader mixes in).
 * @param {number} speciesIndex
 * @param {number} day
 * @returns {number[]} [r, g, b] 0..255
 */
export function summerColor(speciesIndex, day) {
  const s = SPECIES[speciesIndex] || SPECIES[0];
  let c;
  if (!s.pheno) c = hexRgb('#4a7434');
  else {
    const age = Math.max(0, day - s.pheno[0]);
    c = hexRgb(GREENS[GREENS.length - 1][1]);
    for (let k = 0; k < GREENS.length - 1; k++) {
      const [a0, h0] = GREENS[k];
      const [a1, h1] = GREENS[k + 1];
      if (age < a1) {
        c = mixRgb(hexRgb(h0), hexRgb(h1), (age - a0) / (a1 - a0));
        break;
      }
    }
    // August: tired, dusty green
    c = mixRgb(c, hexRgb(TIRED), smooth(205, 230, day));
  }
  return [Math.min(255, c[0] * s.tint[0]), Math.min(255, c[1] * s.tint[1]), Math.min(255, c[2] * s.tint[2])];
}

/**
 * Colour of a lawn on a day (street.md §11.5): `#4C7A34` in June, yellowing `#7F8A45` in a dry August, brown-green
 * `#6B6A45` November–April, with the fresh green of May in between.
 * @param {number} day
 * @returns {number[]} sRGB bytes
 */
export function lawnColor(day) {
  const winter = hexRgb('#6b6a45');
  const may = hexRgb('#5d8a38');
  const june = hexRgb('#4c7a34');
  const aug = hexRgb('#6f8040');
  if (day < 105 || day > 320) return winter;
  if (day < 135) return mixRgb(winter, may, smooth(105, 135, day));
  if (day < 165) return mixRgb(may, june, smooth(135, 165, day));
  if (day < 245) return mixRgb(june, aug, smooth(200, 235, day));
  return mixRgb(aug, winter, smooth(270, 320, day));
}

/**
 * How much fallen foliage lies on lawns and garden paths (0..1): from the first yellow in late September to
 * the cleaning and the snow of November.
 * @param {number} day
 */
export function leafLitter(day) {
  return smooth(262, 290, day) * (1 - smooth(305, 330, day));
}

/**
 * Whether flowers are out in beds, tubs and baskets (street.md §10.11, §6.3: late May to the end of September;
 * tulips in May).
 * @param {number} day
 * @returns {{annuals: number, tulips: number}} 0..1 each
 */
export function bedFlowers(day) {
  return {
    annuals: smooth(146, 158, day) * (1 - smooth(268, 280, day)),
    tulips: smooth(122, 130, day) * (1 - smooth(150, 158, day)),
  };
}
