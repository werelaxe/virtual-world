/**
 * Materials of the landmark kit, as data (DOM-free: used by the worker that writes them into the vertex
 * attributes, and by the main thread that shades them, see material.js).
 *
 * A material is `{ kind, rgb, pattern, param, aux, ao }`:
 * - `kind`: how the surface is shaded (roughness, metalness, grain, reflection): one of `KIND`;
 * - `rgb`: sRGB albedo, three bytes (a hex string in the helpers);
 * - `pattern` + `param`: fine relief drawn by the shader instead of geometry (flutes, joints, seams): `PATTERN`;
 * - `aux`: floodlight weight in 1/127.5 (127 = normal, 255 = twice as bright, 0 = never lit by the floodlights);
 *   on glass it is the lit seed (see `Geo.litAux`), on lamps their strength;
 * - `ao`: ambient occlusion 0..1.
 *
 * Colours follow docs/style/landmarks.md §1.3 and docs/style/README.md §4.7. A dossier's own colour wins:
 * `M.plaster('#9CC4B4')`.
 */

/** Shading kinds (`aMat.x`). */
export const KIND = Object.freeze({
  plaster: 0, // painted stucco: matt, faintly uneven
  stone: 1, // hammered granite and other dressed stone: matt, speckled
  polished: 2, // polished granite: speckled, mirrors the sky
  porous: 3, // Pudost stone, limestone, tufa: matt, pitted
  marble: 4, // weathered marble: streaked, half matt
  bronze: 5, // dark bronze: metal, dull highlights
  patina: 6, // green copper and bronze: greener in the folds (where `ao` is low)
  roof: 7, // painted sheet iron
  gold: 8, // gilding: mirrors sun and sky
  glass: 9, // window glass: dark, reflective, lit at night by `aux`
  iron: 10, // black cast and wrought iron
  lamp: 11, // lantern glass: glows once the street lamps are on
  glazed: 12, // enamel, glazed tiles, lacquered wood: coloured and glossy
  wood: 13, // doors, planks
  brick: 14, // facing brick (use with PATTERN.brick)
  flat: 15, // no grain at all: painted metal, plain colour
});

/** Shader relief (`aMat.y`), with what `param` (`aMat.z`) means. */
export const PATTERN = Object.freeze({
  none: 0,
  flutes: 1, // vertical flutes round a shaft; param = number of flutes; uv.x runs 0..1 round the shaft
  rustic: 2, // horizontal grooves; param = course height in centimetres; uv.y in metres
  ashlar: 3, // stone blocks; param = course height in centimetres; blocks are 2.2 courses long; + 200: rough blocks with open joints
  brick: 4, // brick bond with mortar; param = course height in millimetres / 2 (38 = 76 mm)
  seams: 5, // standing seams up a metal roof; param = seam spacing in centimetres; uv.x in metres
  scales: 6, // fish-scale tiles or shingles; param = scale size in centimetres
  ribs: 7, // raised ribs round a dome; param = number of ribs; uv.x runs 0..1 round
  coffers: 8, // sunk square panels (vault soffits, ceilings); param = coffer size in decimetres
  planks: 9, // boards or door panels; param = board width in centimetres; uv.x in metres
  dentils: 10, // a row of dark slots (dentils, balusters seen from afar, louvres); param = pitch in centimetres
  windows: 11, // far level only: dark window openings, one per unit cell of uv (uv.x = bays, uv.y = storeys)
  // (12..17: the same with what hangs behind the glass and open ones; on glass 16 and up: a pane, glazing.js)
  photo: 40, // a photograph (kit/photo.js, not on glass): uv = its place in the atlas of the landmark; param = glint of gold smalt 0..255
});

/**
 * @typedef {Object} Mat
 * @property {number} [kind] @property {number[]} [rgb] @property {number} [pattern] @property {number} [param]
 * @property {number} [aux] @property {number} [ao]
 */

/** Parse `#rrggbb` (or `#rgb`) into three sRGB bytes. An array is returned as it is. */
export function hex(c) {
  if (Array.isArray(c)) return c;
  let s = String(c).trim().replace(/^#/, '');
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const v = parseInt(s, 16);
  if (!Number.isFinite(v) || s.length !== 6) return [200, 200, 200];
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** Mix two colours (`t` = share of `b`). @returns {number[]} sRGB bytes */
export function mix(a, b, t) {
  const p = hex(a), q = hex(b);
  return [Math.round(p[0] + (q[0] - p[0]) * t), Math.round(p[1] + (q[1] - p[1]) * t), Math.round(p[2] + (q[2] - p[2]) * t)];
}

/**
 * Make a material.
 * @param {number|string} kind a `KIND` value or its name
 * @param {string|number[]} color `#rrggbb` or sRGB bytes
 * @param {{pattern?: number|string, param?: number, flood?: number, ao?: number}} [o]
 * @returns {Mat}
 */
export function mat(kind, color, o = {}) {
  const k = typeof kind === 'string' ? KIND[kind] : kind;
  const m = { kind: k === undefined ? 0 : k, rgb: hex(color), pattern: 0, param: 0, aux: 127 };
  if (o.pattern !== undefined) m.pattern = typeof o.pattern === 'string' ? PATTERN[o.pattern] || 0 : o.pattern;
  if (o.param !== undefined) m.param = o.param;
  if (o.flood !== undefined) m.aux = Math.round(o.flood * 127.5);
  if (m.kind === KIND.glass) m.aux = 0;
  if (o.ao !== undefined) m.ao = o.ao;
  return m;
}

/** A copy of a material with a shader pattern: `withPattern(M.plaster('#E8D08C'), 'rustic', 50)`. */
export function withPattern(m, pattern, param = 0) {
  return { ...m, pattern: typeof pattern === 'string' ? PATTERN[pattern] || 0 : pattern, param };
}

/** A copy of a material in another colour. */
export function tint(m, color) {
  return { ...m, rgb: hex(color) };
}

/**
 * The palette. Functions take a colour; constants are ready materials.
 * Everything here is an estimate from the style bible ([E]); pass your dossier's own hex where it gives one.
 */
export const M = Object.freeze({
  /** Painted stucco wall in the dossier's colour. */
  plaster: (color) => mat(KIND.plaster, color),
  /** White trim of columns, cornices and surrounds (`#F1EDE2`). */
  trim: mat(KIND.plaster, '#F1EDE2'),
  /** Petersburg yellow of classicism (`#E8CC78`). */
  yellow: mat(KIND.plaster, '#E8CC78'),
  /** Rusticated stucco: horizontal grooves every `course` metres. */
  rustic: (color, course = 0.5) => mat(KIND.plaster, color, { pattern: PATTERN.rustic, param: course * 100 }),
  /** Dressed stone blocks in any colour, courses `course` metres high. */
  ashlar: (color, course = 0.4) => mat(KIND.stone, color, { pattern: PATTERN.ashlar, param: course * 100 }),
  /** Any dressed stone. */
  stone: (color) => mat(KIND.stone, color),
  /** Polished red rapakivi granite: the Alexander Column, St Isaac's columns (`#8E4A45`). */
  granitePolished: mat(KIND.polished, '#8E4A45'),
  /** The same red granite unpolished: pedestals (`#A0685E`). */
  graniteRed: mat(KIND.stone, '#A0685E'),
  /** Pink embankment granite, hammered (`#A8938B`). */
  granitePink: mat(KIND.stone, '#A8938B'),
  /** Pink granite as coursed blocks. */
  granitePinkBlocks: mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 32 }),
  /** Grey Serdobol granite, polished (`#5C6064`). */
  graniteGrey: mat(KIND.polished, '#5C6064'),
  /** Grey granite, hammered (`#7B7C7F`). */
  graniteGreyRough: mat(KIND.stone, '#7B7C7F'),
  /** Pudost stone: porous lime tufa (`#A69C88`). */
  pudost: mat(KIND.porous, '#A69C88'),
  /** Putilov limestone: plinths and steps (`#8F8D82`). */
  limestone: mat(KIND.porous, '#8F8D82'),
  /** Weathered grey Ruskeala marble (`#9A9C98`). */
  marble: mat(KIND.marble, '#9A9C98'),
  /** Marble in another colour. */
  marbleOf: (color) => mat(KIND.marble, color),
  /** Unplastered red brick (`#9C4F3D`). */
  brick: mat(KIND.brick, '#9C4F3D', { pattern: PATTERN.brick, param: 38 }),
  /** Brick in another colour. */
  brickOf: (color) => mat(KIND.brick, color, { pattern: PATTERN.brick, param: 38 }),
  /** Dark bronze (`#3B3A33`). */
  bronze: mat(KIND.bronze, '#3B3A33'),
  /** Hammered copper sculpture, near black (`#2B2B28`). */
  copperDark: mat(KIND.bronze, '#2B2B28'),
  /** Bronze or copper with green patina (`#4F6F62`). */
  patina: mat(KIND.patina, '#4F6F62'),
  /** Garden statue marble: warm white Carrara (`#E4DFD3`); kit `figure` greys its folds and weathers it. */
  statueMarble: mat(KIND.marble, '#E4DFD3'),
  /** Monument bronze: dark olive-brown patina (`#5A563F`), greener in the folds, rubbed brighter where it stands out. */
  statueBronze: mat(KIND.patina, '#5A563F'),
  /** Black cast or wrought iron (`#1C1E1F`). */
  iron: mat(KIND.iron, '#1C1E1F'),
  /** Sheet-iron roof with standing seams, in any paint. */
  roof: (color = '#6E7478') => mat(KIND.roof, color, { pattern: PATTERN.seams, param: 60 }),
  roofGrey: mat(KIND.roof, '#6E7478', { pattern: PATTERN.seams, param: 60 }),
  roofGreen: mat(KIND.roof, '#6B8076', { pattern: PATTERN.seams, param: 60 }),
  roofRed: mat(KIND.roof, '#7A4034', { pattern: PATTERN.seams, param: 60 }),
  /** Sheet metal without seams (domes, flashings). */
  metal: (color) => mat(KIND.roof, color),
  /** Gilding (`#D4AF37`): floodlit twice as strongly as stone. */
  gold: mat(KIND.gold, '#E0B24E', { flood: 1.6 }),
  /** Gilded dome with raised ribs. */
  goldRibs: (ribs = 24) => mat(KIND.gold, '#E0B24E', { pattern: PATTERN.ribs, param: ribs, flood: 1.6 }),
  /** Window glass. `lit` is set per pane by the window helpers. */
  glass: mat(KIND.glass, '#1B2430'),
  /** Lantern glass, glows when the street lamps are on (`#FFE2B8` lit). */
  lamp: mat(KIND.lamp, '#F2EEDF', { flood: 1 }),
  /** Enamel, glazed tile: glossy colour. */
  glazed: (color) => mat(KIND.glazed, color),
  /** Wood: doors and gates. */
  wood: (color = '#4A3426') => mat(KIND.wood, color, { pattern: PATTERN.planks, param: 14 }),
  /** Plain colour, no grain. */
  flat: (color) => mat(KIND.flat, color),
});
