/**
 * First colour rules for buildings and the ground (DOM-free: used inside the mesh workers).
 *
 * Wall and roof colours come from the tags when OpenStreetMap has them (`c`, `rc`); otherwise they are
 * picked by seed from the weighted palettes of docs/style/architecture.md (section 5) for the building's style
 * class `ar`, or from the city's `style.facadePalette` when the class is unknown. Courtyard walls and exposed
 * party walls get the plain courtyard palette of section 6, as in the real city.
 *
 * This is the simple look that ships with the tile system. A facade system can replace `buildingColors`
 * wholesale (it is called from one place, src/world/geom/buildings.js).
 */
import { Rng, seedFrom } from '../core/rng.js';

/** Style classes of the data format, in the order used for the `aSurf.w` vertex attribute (index 1..14). */
export const STYLE_CLASSES = [
  'petrine_baroque',
  'baroque',
  'classicism',
  'eclectic',
  'brick_style',
  'art_nouveau',
  'neoclassical_revival',
  'constructivism',
  'stalinist',
  'khrushchev',
  'soviet_modernism',
  'contemporary',
  'industrial',
  'utility',
];
/** Era classes in the order used for the vertex attribute. */
export const ERAS = ['historic', 'soviet', 'modern'];

/** Index of a style class, 1..14; 0 when unknown. */
export function styleIndex(ar) {
  return STYLE_CLASSES.indexOf(ar) + 1;
}

/** Master wall palette (architecture.md 5.2). */
const M = {
  Y1: '#e8d9b0', Y2: '#e6d08c', Y3: '#e0bf72', Y4: '#d6a852', Y5: '#c9973f', Y7: '#cdbf98', Y8: '#d8c39a',
  R1: '#e6c3b2', R2: '#d9a48a', R3: '#c27e62', R4: '#a9503f', R5: '#8e4338', R6: '#c9a09a',
  G1: '#bcd0bc', G2: '#a3b79c', G3: '#9aa693', G4: '#8fbfae', G5: '#8f9370', G6: '#c3cca0',
  B1: '#b9ccd9', B2: '#9db0bf', B3: '#8db7d6',
  N1: '#d3d1c9', N2: '#a7abac', N3: '#b5ac9e', N4: '#9b978d', N5: '#7a7873', N6: '#66655f',
  W1: '#efece2', W2: '#eadfc4', W3: '#d9c8a6',
  M1: '#a88668', M2: '#8d6f5a', M4: '#9c8257', L1: '#b7adb5',
  // materials (5.5)
  brickRed: '#9b4b3a', brickDark: '#7e3f33', brickYellow: '#d9b979', brickCream: '#e2cfa3',
  silicate: '#cfcdc5', silicateDirty: '#b9b6ad', sovietBrick: '#9a5442',
  panel: '#bebdb6', panelBeige: '#cfc6b2', panelYellow: '#d8cf9e', panelBlue: '#afc3cf', panelGreen: '#b4c8b5', panelPink: '#d6bfb3',
  newBeige: '#d8cdb8', newGrey: '#8e9196', newWhite: '#e6e5e0', newTerracotta: '#b5694c', glass: '#7c8a92',
  cement: '#9e9a91',
  // courtyards (6.2)
  C1: '#d9b45f', C2: '#cfae6b', C3: '#e2cf96',
};

/** Wall colour weights per style class (5.3, and materials of 5.5 for the classes without plaster). */
const WALLS = {
  petrine_baroque: { R4: 0.3, R3: 0.2, Y4: 0.2, Y3: 0.15, W1: 0.1, Y2: 0.05 },
  baroque: { B3: 0.25, G4: 0.15, Y3: 0.15, G1: 0.1, Y2: 0.1, B1: 0.1, R1: 0.1, R2: 0.05 },
  classicism: { Y3: 0.25, Y2: 0.17, Y4: 0.1, Y1: 0.08, N1: 0.08, R1: 0.07, N2: 0.05, Y7: 0.05, G1: 0.05, B1: 0.03, W1: 0.03, R3: 0.02, R2: 0.02 },
  eclectic: { Y3: 0.12, W3: 0.1, Y8: 0.09, Y2: 0.08, R1: 0.07, R2: 0.06, G2: 0.06, W2: 0.05, G3: 0.05, N3: 0.05, R3: 0.04, N1: 0.04, M1: 0.04, R6: 0.03, G6: 0.03, B1: 0.03, B2: 0.03, M4: 0.02, R4: 0.01 },
  art_nouveau: { N3: 0.12, N4: 0.12, G3: 0.1, W3: 0.1, N1: 0.06, G5: 0.06, Y8: 0.06, Y7: 0.06, N5: 0.05, G2: 0.05, M1: 0.05, R6: 0.05, M2: 0.03, R1: 0.03, B2: 0.03, L1: 0.02, Y3: 0.01 },
  neoclassical_revival: { N4: 0.25, N3: 0.15, Y3: 0.12, N5: 0.1, Y4: 0.08, Y7: 0.08, R4: 0.08, W3: 0.07, R3: 0.04, G3: 0.03 },
  constructivism: { N3: 0.25, N1: 0.15, N4: 0.15, Y7: 0.12, Y8: 0.1, Y3: 0.08, R6: 0.05, R2: 0.05, N6: 0.05 },
  stalinist: { W3: 0.18, Y8: 0.15, N3: 0.12, Y3: 0.1, Y7: 0.1, N1: 0.08, R1: 0.08, R2: 0.05, W2: 0.05, R6: 0.04, G3: 0.03, brickCream: 0.02 },
  brick_style: { brickRed: 0.5, brickDark: 0.25, brickYellow: 0.15, brickCream: 0.1 },
  khrushchev: { silicate: 0.35, silicateDirty: 0.2, panel: 0.15, panelBeige: 0.1, panelYellow: 0.08, sovietBrick: 0.12 },
  soviet_modernism: { panel: 0.3, panelBeige: 0.2, silicate: 0.2, N4: 0.1, panelBlue: 0.08, panelGreen: 0.07, panelPink: 0.05 },
  contemporary: { newBeige: 0.25, newGrey: 0.2, newWhite: 0.15, glass: 0.15, newTerracotta: 0.1, Y2: 0.05, W3: 0.05, N3: 0.05 },
  industrial: { brickRed: 0.35, brickDark: 0.2, panel: 0.2, silicate: 0.15, N4: 0.1 },
  utility: { silicateDirty: 0.3, cement: 0.3, silicate: 0.2, brickRed: 0.2 },
};
const COURT = { C1: 0.45, C2: 0.2, cement: 0.1, C3: 0.08, N3: 0.08, G2: 0.04, R1: 0.03, R2: 0.02 };
/** Exposed party walls (6.4); `street` means "repainted in the street colour". */
const FIREWALL = { C1: 0.25, C2: 0.15, cement: 0.25, brickDark: 0.25, street: 0.1 };
/** Classes whose courtyard side is plain plaster while the street front is dressed. */
const HAS_COURT_SIDE = new Set(['petrine_baroque', 'baroque', 'classicism', 'eclectic', 'art_nouveau', 'neoclassical_revival', 'stalinist', 'constructivism']);
/** Buildings that are dressed on every side. */
const FREE_STANDING = new Set(['church', 'cathedral', 'chapel', 'temple', 'mosque', 'synagogue', 'palace', 'museum', 'theatre', 'monastery', 'triumphal_arch', 'castle', 'government', 'train_station', 'university']);

/** Roof colours (5.4). */
const ROOF_PITCHED = { '#a7adb0': 0.27, '#8b9195': 0.28, '#8a4636': 0.18, '#6e4b3b': 0.1, '#5a5e61': 0.1, '#4f6b57': 0.07 };
const ROOF_TURRET = { '#8b9195': 0.4, '#5b6166': 0.3, '#6fa28f': 0.2, '#a7adb0': 0.1 };
const ROOF_FLAT_SOVIET = { '#3c3d3e': 0.7, '#4a4b4c': 0.3 };
const ROOF_FLAT_NEW = { '#8d8c86': 0.6, '#3c3d3e': 0.25, '#77777a': 0.15 };

const hexCache = new Map();

/**
 * `#rrggbb` to sRGB bytes.
 * @param {string} hex
 * @returns {number[]|null} `[r, g, b]`, 0..255
 */
export function hexToRgb(hex) {
  let c = hexCache.get(hex);
  if (c !== undefined) return c;
  c = null;
  if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex)) {
    const v = parseInt(hex.slice(1), 16);
    c = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  hexCache.set(hex, c);
  return c;
}

const LIN = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  const s = i / 255;
  const l = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  LIN[i] = Math.round(l * 255);
}

/** sRGB byte to linear byte: three.js treats vertex colours as linear. */
export function srgbToLinearByte(v) {
  return LIN[v < 0 ? 0 : v > 255 ? 255 : v | 0];
}

function pickWeighted(table, r) {
  let total = 0;
  for (const k in table) total += table[k];
  let x = r.next() * total;
  for (const k in table) {
    x -= table[k];
    if (x < 0) return k;
  }
  for (const k in table) return k;
  return null;
}

const resolve = (key) => hexToRgb(M[key] || key);

function jitter(rgb, r, amount) {
  const k = 1 + (r.next() - 0.5) * 2 * amount;
  const g = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const sat = 1 + (r.next() - 0.5) * 0.16;
  const f = (v) => Math.max(0, Math.min(255, Math.round((g + (v - g) * sat) * k)));
  return [f(rgb[0]), f(rgb[1]), f(rgb[2])];
}

const hsvOf = (c) => {
  const mx = Math.max(c[0], c[1], c[2]);
  const mn = Math.min(c[0], c[1], c[2]);
  const d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === c[0]) h = ((c[1] - c[2]) / d + 6) % 6;
    else if (mx === c[1]) h = (c[2] - c[0]) / d + 2;
    else h = (c[0] - c[1]) / d + 4;
  }
  return [h * 60, mx ? d / mx : 0, mx / 255];
};
/** Plaster paints of the master palette (5.2) a tagged colour can stand for, by hue family. */
const TAG_FAMILIES = {
  N: ['W1', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6'],
  Y: ['Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y7', 'Y8', 'W2', 'W3'],
  R: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'],
  G: ['G1', 'G2', 'G3', 'G4', 'G5', 'G6'],
  B: ['B1', 'B2', 'B3'],
  L: ['L1', 'R6', 'B2'],
};
const DULL = ['M1', 'M2', 'M4', 'G5'];
/** The paint a pure web colour of each family stands for: [light, dark (value under 0.6)]. */
const WEB_PAINT = { R: ['R4', 'R5'], Y: ['Y4', 'G5'], G: ['G2', 'G3'], B: ['B3', 'B2'], L: ['L1', 'L1'] };
const tagPaintCache = new Map();

/**
 * The paint a tagged wall colour stands for (architecture.md 5.6: no wall above HSV saturation 0.55 or value
 * 0.92). OpenStreetMap colours are often CSS names (`red` #ff0000, `yellow` #ffff00, `olive`, `blue`): they say
 * which family the paint belongs to, not its shade. A colour over the saturation ceiling becomes the nearest
 * master paint of its hue family; one that is only too bright is dimmed to the value ceiling; the rest is kept.
 * @param {number[]} c sRGB bytes
 * @returns {number[]} sRGB bytes
 */
export function tagPaint(c) {
  const key = (c[0] << 16) | (c[1] << 8) | c[2];
  let out = tagPaintCache.get(key);
  if (out) return out;
  const [h, s, v] = hsvOf(c);
  const fam = s < 0.12 ? 'N' : h < 20 || h >= 330 ? 'R' : h < 70 ? 'Y' : h < 175 ? 'G' : h < 260 ? 'B' : 'L';
  if (s >= 0.85 && fam !== 'N') {
    // a pure web colour (`red`, `yellow`, `olive`, `blue`) names a hue only: the usual paint of that hue
    out = resolve(v >= 0.6 ? WEB_PAINT[fam][0] : WEB_PAINT[fam][1]);
  } else if (s > 0.55) {
    const cands = v < 0.6 && fam !== 'N' ? TAG_FAMILIES[fam].concat(DULL) : TAG_FAMILIES[fam];
    let best = null;
    let bd = Infinity;
    for (const k of cands) {
      const p = resolve(k);
      const [ph, ps, pv] = hsvOf(p);
      let dh = Math.abs(ph - h);
      if (dh > 180) dh = 360 - dh;
      const dw = (dh / 60) * Math.min(s, ps);
      const d = (pv - v) * (pv - v) + 0.25 * (ps - s) * (ps - s) + dw * dw;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    out = best;
  } else if (v > 0.92) {
    const k = 0.92 / v;
    out = c.map((x) => Math.floor(x * k));
  } else out = c;
  tagPaintCache.set(key, out);
  return out;
}

/**
 * @typedef {Object} BuildingColors
 * @property {number[]} wall street front, sRGB bytes
 * @property {number[]} court walls facing a courtyard
 * @property {number[]} party exposed party walls
 * @property {number[]} roof
 * @property {string|null} key palette id of the wall colour (null: tagged colour or city palette)
 * @property {string} courtKey palette id of the courtyard walls
 * @property {string} fireKey finish of the exposed party walls (`street` = the street colour)
 */

/**
 * Colours of one building volume.
 * @param {Object} b Building or Part of the data format
 * @param {Object} style `manifest.style` of the city
 * @param {number} [rank] 0 = the building's own choice; 1, 2 = its alternatives, used when a neighbour that
 *   shares a party wall already wears the first choice (see `tileColorRanks` in facade/colors.js)
 * @returns {BuildingColors}
 */
export function buildingColors(b, style, rank = 0) {
  // Parts share the choices of their building.
  const bid = b.b !== undefined ? b.b : b.id;
  const r = new Rng(seedFrom('colors', bid));
  const ar = b.ar;
  const era = b.era || 'historic';
  let wall;
  let key = null;
  const table = WALLS[ar] || (era === 'modern' ? WALLS.contemporary : era === 'soviet' ? WALLS.khrushchev : null);
  if (table) {
    key = pickWeighted(table, r);
    wall = resolve(key);
  } else {
    const pal = style && Array.isArray(style.facadePalette) && style.facadePalette.length ? style.facadePalette : null;
    if (pal) wall = hexToRgb(r.pick(pal));
    else {
      key = pickWeighted(WALLS.eclectic, r);
      wall = resolve(key);
    }
  }
  if (rank > 0 && key && table) {
    // Second choice (a neighbour already wears the first): another palette id, preferably another hue family.
    const r2 = new Rng(seedFrom('colors2', bid, rank));
    let alt = key;
    for (let k = 0; k < 12 && (alt === key || (k < 8 && paletteFamily(alt) === paletteFamily(key))); k++) alt = pickWeighted(table, r2);
    key = alt;
    wall = resolve(key);
  }
  if (!wall) wall = [200, 190, 170];
  wall = jitter(wall, r, 0.05);
  const courtKey = pickWeighted(COURT, r);
  const fireKey = pickWeighted(FIREWALL, r);
  const tagC = hexToRgb(b.c);
  const tagged = tagC && tagPaint(tagC);
  let court = wall;
  let party = wall;
  if (tagged) {
    wall = tagged;
    court = tagged;
    party = tagged;
  } else if ((HAS_COURT_SIDE.has(ar) || (!ar && era === 'historic')) && !FREE_STANDING.has(b.k)) {
    court = jitter(resolve(courtKey), r, 0.05);
    party = fireKey === 'street' ? wall : jitter(resolve(fireKey), r, 0.06);
  }

  let roof = hexToRgb(b.rc);
  if (!roof) {
    const rs = b.rs;
    let t;
    if (rs === 'flat' || !(b.rh > 0)) t = era === 'modern' ? ROOF_FLAT_NEW : era === 'soviet' ? ROOF_FLAT_SOVIET : ROOF_PITCHED;
    else if (rs === 'dome' || rs === 'onion' || rs === 'cone' || rs === 'pyramidal') t = ROOF_TURRET;
    else t = ROOF_PITCHED;
    // The roof is chosen per volume, so wings of one building may differ as re-roofed halves do.
    const rr = new Rng(seedFrom('roof', b.id));
    const pick = pickWeighted(t, rr);
    roof = jitter(hexToRgb(pick), rr, 0.04);
    // oxide red fades towards #9a5f4c and greys a little, as on the near roofs (geom/roofscape.js `fadeRed`)
    if (pick === '#8a4636') {
      const f = 0.3 + 0.7 * rr.next();
      const to = [0x9a, 0x5f, 0x4c];
      const c = roof.map((v, i) => v + (to[i] - v) * f);
      const g = (c[0] + c[1] + c[2]) / 3;
      roof = c.map((v) => Math.round(g + (v - g) * (0.92 - 0.12 * f)));
    }
  }
  return { wall, court, party, roof, key: tagged ? null : key, courtKey, fireKey };
}

/**
 * Palette id of the wall colour a building picks by itself (rank 0) or as its n-th alternative; null when the
 * colour comes from a tag. Two neighbours with the same id look like one house: see facade/colors.js.
 */
export function wallPaletteKey(b, style, rank = 0) {
  return buildingColors(b, style, rank).key;
}

/** Hue family of a palette id: `Y`, `R`, `G`, `B`, `N`, `W`, `M`, `L`, or the material name. */
export function paletteFamily(key) {
  if (!key) return '';
  return /^[A-Z]\d$/.test(key) ? key[0] : key.replace(/[A-Z].*$/, '');
}

/** The master palette and the weight tables, for the facade system. */
export { M as MASTER, WALLS as WALL_WEIGHTS, COURT as COURT_WEIGHTS, FIREWALL as FIREWALL_WEIGHTS, HAS_COURT_SIDE, FREE_STANDING, pickWeighted, jitter };

/**
 * Roadway colours by surface (sRGB hex): the mean colour of the material in dry, overcast daylight
 * (docs/style/street.md 9.1 and 12). The ground shader draws its patterns around this mean, so the same
 * colour is what the surface fades to in the distance and at the mid level.
 */
export const ROAD_COLORS = {
  asphalt: '#626365',
  sett: '#847c77',
  paving_stones: '#8b8a86',
  concrete: '#9b9a95',
  gravel: '#b0957c',
  ground: '#6b5e50',
  wood: '#7a6a58',
  metal: '#5f6266',
};

/**
 * Paving that is chosen by rule rather than read from a surface tag (docs/style/street.md 9.5, 9.6):
 * `pavement` cast asphalt of ordinary pavements and yards, `slabs` sawn granite slabs of the parade streets,
 * `pavers` concrete pavers, `flags` old stone flags along the canal railings, `plaza` the diabase setts of
 * Palace Square, `steps` granite steps, `ballast` crushed stone under rails.
 */
export const PAVING_COLORS = {
  pavement: '#5d5e5f',
  slabs: '#9a9792',
  pavers: '#8b8a86',
  flags: '#9a968c',
  plaza: '#595a5d',
  steps: '#9c9891',
  ballast: '#6e665c',
};

/** Colour of the raised land where no area lies on it: pavement. */
export const LAND_COLOR = PAVING_COLORS.pavement;
/** Kerb stones and embankment walls: grey and pink granite. */
export const KERB_COLOR = '#9b948e';
export const EMBANKMENT_COLOR = '#8e8580';
export const WATER_COLOR = '#3c5260';
export const DECK_COLOR = '#646567';
export const DECK_SIDE_COLOR = '#8a857f';

/** Area colours by kind; a surface `s` refines some of them (see `areaColor`). Mean colours, as above. */
export const AREA_COLORS = {
  steps: PAVING_COLORS.steps,
  footway: PAVING_COLORS.pavement,
  platform: PAVING_COLORS.pavers,
  pier: '#857b6c',
  flowerbed: '#5d6a3a',
  playground: '#b89f72',
  pitch: '#4f7f38',
  sand: '#cdb98a',
  scrub: '#52683a',
  grass: '#4c7a34',
  parking: ROAD_COLORS.asphalt,
  pedestrian: PAVING_COLORS.slabs,
  forest: '#40582f',
  garden: '#4a7636',
  cemetery: '#4a6a39',
  railway: PAVING_COLORS.ballast,
  construction: '#8a7a64',
  industrial: '#8d8c88',
  park: '#55793a',
};

const AREA_SURFACES = {
  asphalt: PAVING_COLORS.pavement,
  sett: ROAD_COLORS.sett,
  paving_stones: PAVING_COLORS.pavers,
  concrete: ROAD_COLORS.concrete,
  gravel: ROAD_COLORS.gravel,
  ground: ROAD_COLORS.ground,
  wood: ROAD_COLORS.wood,
  metal: ROAD_COLORS.metal,
  grass: '#4f7f38',
  sand: '#cdb98a',
  artificial_turf: '#3f8648',
  tartan: '#a5503f',
  clay: '#b0694a',
  rubber: '#7d5a4c',
  ice: '#dfe7ea',
};
const SURFACED_KINDS = new Set(['footway', 'pedestrian', 'steps', 'parking', 'pitch']);

/**
 * Colour of an area.
 * @param {string} kind @param {string} [surface]
 * @returns {number[]} sRGB bytes
 */
export function areaColor(kind, surface) {
  if (surface && SURFACED_KINDS.has(kind) && AREA_SURFACES[surface]) {
    if (kind === 'parking' && surface === 'asphalt') return hexToRgb(ROAD_COLORS.asphalt);
    return hexToRgb(AREA_SURFACES[surface]);
  }
  return hexToRgb(AREA_COLORS[kind] || PAVING_COLORS.pavement);
}
