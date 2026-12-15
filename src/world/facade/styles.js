/**
 * The style table of the facade generator: one row of parameters per style class `ar` (DOM-free, pure data).
 *
 * Numbers come from docs/style/architecture.md: section 3.0 (master table), 3.1 (decoration programme by
 * floor), 3.2 to 3.15 (per style) and 2.1 to 2.4 (shared rules). Everything here is data: to deepen a style,
 * change its row; to add an ornament, add an id to the catalogue lists at the bottom and teach the element
 * module (src/world/facade/elements/) to draw it.
 *
 * Probability rows `treat.*` are `[none, band, architrave, +sandrik, +pediment, round head]` and sum to 1;
 * `key.*` is the probability of a keystone on that floor.
 */

/** Window treatments, poorest first (a risalit takes the next richer one). */
export const T_NONE = 0;
export const T_BAND = 1;
export const T_ARCH = 2;
export const T_SANDRIK = 3;
export const T_PED = 4;
export const T_ROUND = 5;

/** Window head shapes (also the 2-bit `shape` field of the `aWin` attribute). */
export const HEAD_FLAT = 0;
export const HEAD_SEG = 1;
export const HEAD_ROUND = 2;

/** Glazing patterns (the 3-bit `pattern` field of `aWin`). */
export const GLZ_T = 0; // two casements and a transom
export const GLZ_GRID = 1; // 2 x 3 / 2 x 4 small panes
export const GLZ_FINE_TOP = 2; // large lower panes, upper third in small panes
export const GLZ_PLASTIC = 3; // white plastic, one mullion, no bars
export const GLZ_SHOP = 4; // plate glass
export const GLZ_THREE = 5; // three-part wide window
export const GLZ_STAIR = 6; // small plain pane
export const GLZ_INDUSTRIAL = 7; // many small iron panes

/** Wall materials (`aSurf.y` of panels and plain wall pieces). */
export const MAT_PLASTER = 0;
export const MAT_RUST_BANDED = 1;
export const MAT_RUST_BLOCK = 2;
export const MAT_RUST_ROCK = 3;
export const MAT_BRICK = 4;
export const MAT_BRICK_BANDED = 5;
export const MAT_TERRAZZITE = 6;
export const MAT_TILE = 7;
export const MAT_PANEL = 8;
export const MAT_SILICATE = 9;
export const MAT_GLASS = 10;
export const MAT_SHEET = 11;
export const MAT_COURT = 12;
export const MAT_FIREWALL = 13;
export const MAT_PASSAGE = 14;
export const MAT_CONCRETE = 15;

/** Crown cornice profiles (architecture.md 2.3). `h` and `proj` are multiplied by the style's own size. */
export const CORNICES = {
  simple: { dentils: 0, brackets: 0 },
  dentil: { dentils: 1, brackets: 0 },
  modillion: { dentils: 1, brackets: 1 },
  bracket: { dentils: 0, brackets: 2 },
  eaves: { dentils: 0, brackets: 3 },
  brick: { dentils: 2, brackets: 0 },
  slab: { dentils: 0, brackets: 0 },
  parapet: { dentils: 0, brackets: 0 },
};

const NONE = [1, 0, 0, 0, 0, 0];

/**
 * @typedef {Object} FacadeStyle
 * @property {number} index 1..14, as in `aSurf.w`
 * @property {boolean} pre1917 the shared rules of the Petersburg house apply (cap of 23.5 m, carriage arch...)
 * @property {number[]} f middle floor height range, metres floor to floor
 * @property {number} fMax above this the solver adds an attic band
 * @property {number} g @property {number} b @property {number} t ground, second and top floor relative to `f`
 * @property {number[]} plinth range
 * @property {number[]} pitch axis pitch range
 * @property {number[]} winW window width range (main floors)
 * @property {number[]} winH window height range (main floors)
 * @property {Array<[string, number]>} cornice weighted cornice ids
 * @property {number} corH cornice height @property {number} corP projection @property {number} frieze
 */

/** @type {Object<string, FacadeStyle>} */
export const STYLES = {
  petrine_baroque: {
    index: 1, pre1917: true,
    f: [3.6, 4.2], fMax: 4.8, g: 1.0, b: 1.1, t: 1.0,
    plinth: [0.9, 1.5], pitch: [2.6, 3.0], winW: [1.0, 1.2], winH: [1.7, 2.0],
    cornice: [['simple', 1]], corH: 0.3, corP: 0.35, frieze: 0.25,
    symP: 0.95, risalitP: 0.6, archCentreP: 0.5, closedArchP: 0.2,
    rust: { none: 1 }, rust2P: 0, quoinsP: 0.9, pilP: 0.7, pilOrder: false,
    beltSillP: 0.2,
    treat: { g: [0, 0.3, 0.7, 0, 0, 0], b: [0, 0.3, 0.7, 0, 0, 0], m: [0, 0.3, 0.7, 0, 0, 0], t: [0, 0.3, 0.7, 0, 0, 0] },
    key: { g: 0.4, b: 0.4, m: 0.4, t: 0.4 }, eared: true,
    apronP: 0, balcony: { p: 0, min: 0, max: 0 }, bay: { p: 0 }, atticP: 0.6, pedimentP: 0.6,
    glz: GLZ_GRID, wallMat: MAT_PLASTER, shops: false, plasticP: 0.1,
  },
  baroque: {
    index: 2, pre1917: true,
    f: [4.0, 4.8], fMax: 5.4, g: 1.0, b: 1.2, t: 0.9,
    plinth: [0.6, 1.0], pitch: [2.8, 3.4], winW: [1.2, 1.4], winH: [2.3, 2.8],
    cornice: [['modillion', 1]], corH: 0.7, corP: 0.8, frieze: 0.4,
    symP: 0.95, risalitP: 0.85, risalitDepth: [0.4, 0.8], archCentreP: 0.6, closedArchP: 0.5,
    rust: { banded: 0.8, none: 0.2 }, rust2P: 0, quoinsP: 0.5, pilP: 0.8, pilOrder: true,
    beltSillP: 0.5,
    treat: { g: [0.2, 0.4, 0.4, 0, 0, 0], b: [0, 0, 0.2, 0.1, 0.6, 0.1], m: [0, 0.2, 0.6, 0.1, 0.1, 0], t: [0, 0.2, 0.6, 0.1, 0.1, 0] },
    key: { g: 0.5, b: 0.7, m: 0.5, t: 0.5 }, eared: true, pedSeg: 0.7,
    apronP: 0.3, balcony: { p: 0.5, min: 1, max: 1 }, bay: { p: 0 }, atticP: 0.5, balustradeP: 0.5,
    glz: GLZ_GRID, wallMat: MAT_PLASTER, shops: true, plasticP: 0.15,
  },
  classicism: {
    index: 3, pre1917: true,
    f: [3.6, 4.2], fMax: 4.8, g: 1.0, b: 1.2, t: 0.75,
    plinth: [0.6, 0.9], pitch: [2.9, 3.4], winW: [1.15, 1.35], winH: [2.2, 2.5],
    cornice: [['dentil', 0.6], ['modillion', 0.4]], corH: 0.6, corP: 0.8, frieze: 0.6,
    symP: 1, risalitP: 0.6, risalitDepth: [0.12, 0.3], archCentreP: 0.6, closedArchP: 0.7,
    rust: { banded: 0.7, none: 0.3 }, rust2P: 0, quoinsP: 0.15, pilP: 0.35, pilOrder: true,
    beltSillP: 0.6, beltsAbove: false,
    treat: { g: [0.5, 0.2, 0, 0, 0, 0.3], b: [0.15, 0.1, 0.15, 0.35, 0.25, 0], m: [0.5, 0.3, 0.15, 0.05, 0, 0], t: [0.7, 0.3, 0, 0, 0, 0] },
    key: { g: 0.6, b: 0.1, m: 0.05, t: 0 }, mezzanineP: 0.5,
    apronP: 0.3, balcony: { p: 0.4, min: 1, max: 1 }, bay: { p: 0 }, atticP: 0.2, pedimentP: 0.35,
    glz: GLZ_GRID, wallMat: MAT_PLASTER, shops: true, plasticP: 0.45,
  },
  eclectic: {
    index: 4, pre1917: true,
    f: [3.7, 4.2], fMax: 4.8, g: 1.05, b: 1.1, t: 0.95,
    plinth: [0.6, 1.0], pitch: [2.5, 3.0], winW: [1.1, 1.35], winH: [2.0, 2.4],
    cornice: [['bracket', 0.6], ['modillion', 0.3], ['dentil', 0.1]], corH: 0.75, corP: 0.7, frieze: 0.35,
    symP: 0.75, risalitP: 0.5, risalitDepth: [0.15, 0.4], archCentreP: 0.35, closedArchP: 0.7,
    rust: { block: 0.6, banded: 0.25, none: 0.15 }, rust2P: 0.3, quoinsP: 0.5, pilP: 0.35, pilOrder: true,
    beltSillP: 0.85, beltsAbove: true,
    treat: { g: [0.2, 0.3, 0.2, 0, 0, 0.3], b: [0, 0, 0.15, 0.3, 0.45, 0.1], m: [0, 0.1, 0.35, 0.4, 0.1, 0.05], t: [0, 0.3, 0.4, 0.1, 0, 0.2] },
    key: { g: 0.7, b: 0.5, m: 0.4, t: 0.3 }, pedSeg: 0.4,
    apronP: 0.6, balcony: { p: 0.6, min: 2, max: 6 }, bay: { p: 0.3, after: 1876 }, atticP: 0.3, postsP: 0.5,
    glz: GLZ_T, wallMat: MAT_PLASTER, shops: true, plasticP: 0.55,
  },
  brick_style: {
    index: 5, pre1917: true,
    f: [3.5, 4.0], fMax: 4.8, g: 1.0, b: 1.0, t: 1.0,
    plinth: [0.6, 1.0], pitch: [2.5, 3.0], winW: [1.1, 1.3], winH: [1.9, 2.2],
    cornice: [['brick', 1]], corH: 0.7, corP: 0.3, frieze: 0.3,
    symP: 0.7, risalitP: 0.4, risalitDepth: [0.13, 0.25], archCentreP: 0.4, closedArchP: 0.5,
    rust: { none: 1 }, rust2P: 0, quoinsP: 0, pilP: 0.7, pilOrder: false,
    beltSillP: 0.8, beltsAbove: true,
    treat: { g: [0.3, 0.4, 0, 0.2, 0, 0.1], b: [0.3, 0.4, 0, 0.2, 0, 0.1], m: [0.3, 0.4, 0, 0.2, 0, 0.1], t: [0.3, 0.4, 0, 0.2, 0, 0.1] },
    key: { g: 0.3, b: 0.3, m: 0.3, t: 0.3 }, headSegP: 0.7,
    apronP: 0.4, balcony: { p: 0.25, min: 1, max: 3 }, bay: { p: 0.15 }, atticP: 0.4,
    glz: GLZ_T, wallMat: MAT_BRICK, shops: true, plasticP: 0.5,
  },
  art_nouveau: {
    index: 6, pre1917: true,
    f: [3.5, 4.0], fMax: 4.6, g: 1.15, b: 1.0, t: 0.95,
    plinth: [0.8, 1.2], pitch: [2.4, 3.2], winW: [1.2, 1.6], winH: [1.9, 2.3],
    cornice: [['eaves', 0.45], ['parapet', 0.3], ['simple', 0.25]], corH: 0.25, corP: 1.0, frieze: 0.5,
    symP: 0.35, risalitP: 0.3, risalitDepth: [0.15, 0.35], archCentreP: 0.3, closedArchP: 0.7,
    rust: { rock: 0.5, none: 0.5 }, rust2P: 0, quoinsP: 0, pilP: 0.15, pilOrder: false,
    beltSillP: 0.3, beltsAbove: false,
    treat: { g: [0.4, 0.3, 0.1, 0, 0, 0.2], b: [0.2, 0.3, 0.3, 0.05, 0, 0.15], m: [0.4, 0.4, 0.15, 0, 0, 0.05], t: [0.3, 0.3, 0.1, 0, 0, 0.3] },
    key: { g: 0.2, b: 0.25, m: 0.1, t: 0.1 },
    apronP: 0.2, balcony: { p: 0.85, min: 2, max: 6 }, bay: { p: 0.75 }, atticP: 0, gableP: 0.6,
    glz: GLZ_FINE_TOP, wallMat: MAT_PLASTER, twoTexP: 0.8, shops: true, plasticP: 0.5, wideWinP: 0.35,
  },
  neoclassical_revival: {
    index: 7, pre1917: true,
    f: [3.6, 4.1], fMax: 4.6, g: 1.15, b: 1.05, t: 0.9,
    plinth: [0.8, 1.2], pitch: [2.6, 3.2], winW: [1.2, 1.5], winH: [2.0, 2.4],
    cornice: [['modillion', 1]], corH: 0.8, corP: 0.9, frieze: 0.8,
    symP: 0.8, risalitP: 0.6, risalitDepth: [0.15, 0.35], archCentreP: 0.5, closedArchP: 0.7,
    rust: { block: 0.75, banded: 0.25 }, rust2P: 0.5, quoinsP: 0.2, pilP: 0.6, pilOrder: true, pilGiant: true,
    beltSillP: 0.5, beltsAbove: false,
    treat: { g: [0.3, 0.2, 0.2, 0, 0, 0.3], b: [0.1, 0.1, 0.3, 0.3, 0.2, 0], m: [0.5, 0.3, 0.15, 0.05, 0, 0], t: [0.4, 0.25, 0.1, 0.05, 0, 0.2] },
    key: { g: 0.4, b: 0.3, m: 0.1, t: 0.1 },
    apronP: 0.4, balcony: { p: 0.5, min: 1, max: 4, stone: true }, bay: { p: 0.4 }, atticP: 0.3, balustradeP: 0.4,
    glz: GLZ_T, wallMat: MAT_TERRAZZITE, shops: true, plasticP: 0.5,
  },
  constructivism: {
    index: 8, pre1917: false,
    f: [3.1, 3.4], fMax: 3.9, g: 1.0, b: 1.0, t: 1.0,
    plinth: [0.3, 0.6], pitch: [2.8, 3.4], winW: [1.3, 1.8], winH: [1.5, 1.8],
    cornice: [['parapet', 0.7], ['slab', 0.3]], corH: 0.12, corP: 0.25, frieze: 0.5,
    symP: 0.2, risalitP: 0, archCentreP: 0.3, closedArchP: 0,
    rust: { none: 1 }, rust2P: 0, quoinsP: 0, pilP: 0, beltSillP: 0, beltsAbove: false,
    treat: { g: NONE, b: NONE, m: NONE, t: NONE }, key: { g: 0, b: 0, m: 0, t: 0 },
    apronP: 0, balcony: { p: 0.6, min: 2, max: 8, slab: true }, bay: { p: 0 }, atticP: 0, stripP: 0.5,
    glz: GLZ_GRID, wallMat: MAT_PLASTER, shops: false, plasticP: 0.6, tiredP: 0.5,
  },
  stalinist: {
    index: 9, pre1917: false, housePlan: true,
    f: [3.3, 3.6], fMax: 4.2, g: 1.25, b: 1.0, t: 1.0,
    plinth: [0.6, 1.0], pitch: [2.9, 3.5], winW: [1.3, 1.6], winH: [1.9, 2.2],
    cornice: [['modillion', 0.8], ['simple', 0.2]], corH: 0.9, corP: 1.0, frieze: 0.5,
    symP: 0.9, risalitP: 0.5, risalitDepth: [0.15, 0.4], archCentreP: 0.6, closedArchP: 0,
    rust: { block: 0.5, banded: 0.3, none: 0.2 }, rust2P: 0.4, quoinsP: 0.1, pilP: 0.4, pilOrder: true, pilTop: true,
    beltSillP: 0.5, beltsAbove: false,
    treat: { g: [0.6, 0.3, 0.1, 0, 0, 0], b: [0.2, 0.3, 0.3, 0.15, 0.05, 0], m: [0.5, 0.4, 0.1, 0, 0, 0], t: [0.42, 0.34, 0.09, 0, 0, 0.15] },
    key: { g: 0.1, b: 0.15, m: 0.05, t: 0.05 },
    apronP: 0.3, balcony: { p: 0.9, min: 4, max: 12, stone: true, share: 0.4 }, bay: { p: 0.25 }, atticP: 0.4, balustradeP: 0.3,
    glz: GLZ_T, wallMat: MAT_PLASTER, shops: true, shopSquare: true, plasticP: 0.6,
  },
  khrushchev: {
    index: 10, pre1917: false,
    f: [2.7, 2.8], fMax: 3.1, g: 1.0, b: 1.0, t: 1.0,
    plinth: [0.7, 1.2], pitch: [2.6, 3.2], winW: [1.25, 1.5], winH: [1.4, 1.5],
    cornice: [['slab', 1]], corH: 0.2, corP: 0.4, frieze: 0.25,
    symP: 0, risalitP: 0, archCentreP: 0, closedArchP: 0,
    rust: { none: 1 }, rust2P: 0, quoinsP: 0, pilP: 0, beltSillP: 0, beltsAbove: false,
    treat: { g: NONE, b: NONE, m: NONE, t: NONE }, key: { g: 0, b: 0, m: 0, t: 0 },
    apronP: 0, balcony: { p: 0.9, min: 4, max: 40, slab: true, share: 0.42, screens: true }, bay: { p: 0 }, atticP: 0,
    glz: GLZ_PLASTIC, wallMat: MAT_SILICATE, shops: false, plasticP: 0.75, freeStanding: true, wideWinP: 0.4,
  },
  soviet_modernism: {
    index: 11, pre1917: false,
    f: [2.8, 2.8], fMax: 3.4, g: 1.2, b: 1.0, t: 1.0,
    plinth: [0.6, 1.2], pitch: [3.0, 3.6], winW: [1.5, 2.4], winH: [1.5, 1.5],
    cornice: [['parapet', 1]], corH: 0.15, corP: 0.1, frieze: 0.6,
    symP: 0, risalitP: 0, archCentreP: 0, closedArchP: 0,
    rust: { none: 1 }, rust2P: 0, quoinsP: 0, pilP: 0, beltSillP: 0, beltsAbove: false,
    treat: { g: NONE, b: NONE, m: NONE, t: NONE }, key: { g: 0, b: 0, m: 0, t: 0 },
    apronP: 0, balcony: { p: 0.7, min: 4, max: 60, slab: true, share: 0.45, screens: true, loggia: true }, bay: { p: 0 }, atticP: 0,
    glz: GLZ_PLASTIC, wallMat: MAT_PANEL, shops: false, plasticP: 0.8, freeStanding: true, ribbonP: 0.3,
  },
  contemporary: {
    index: 12, pre1917: false,
    f: [3.0, 3.3], fMax: 4.2, g: 1.4, b: 1.0, t: 1.0,
    plinth: [0.3, 0.9], pitch: [3.0, 4.5], winW: [1.5, 1.8], winH: [1.7, 2.0],
    cornice: [['parapet', 1]], corH: 0.15, corP: 0.08, frieze: 0.8,
    symP: 0.3, risalitP: 0, archCentreP: 0.5, closedArchP: 0,
    rust: { none: 1 }, rust2P: 0, quoinsP: 0, pilP: 0, beltSillP: 0.2, beltsAbove: false,
    treat: { g: NONE, b: [0.6, 0.4, 0, 0, 0, 0], m: [0.6, 0.4, 0, 0, 0, 0], t: [0.6, 0.4, 0, 0, 0, 0] }, key: { g: 0, b: 0, m: 0, t: 0 },
    apronP: 0, balcony: { p: 0.3, min: 2, max: 20, slab: true, share: 0.25, glass: true }, bay: { p: 0.2, glass: true }, atticP: 0,
    glz: GLZ_PLASTIC, wallMat: MAT_PLASTER, shops: true, shopSquare: true, plasticP: 1, curtainWallP: 0.25,
  },
  industrial: {
    index: 13, pre1917: false,
    f: [4.5, 6.0], fMax: 7.0, g: 1.0, b: 1.0, t: 1.0,
    plinth: [0.4, 0.8], pitch: [4.0, 6.0], winW: [1.8, 2.6], winH: [2.5, 3.6],
    cornice: [['brick', 0.6], ['slab', 0.4]], corH: 0.5, corP: 0.25, frieze: 0.3,
    symP: 0, risalitP: 0, archCentreP: 0, closedArchP: 0,
    rust: { none: 1 }, rust2P: 0, quoinsP: 0, pilP: 0.8, pilOrder: false, beltSillP: 0, beltsAbove: false,
    treat: { g: NONE, b: NONE, m: NONE, t: NONE }, key: { g: 0, b: 0, m: 0, t: 0 }, headSegP: 0.8,
    apronP: 0, balcony: { p: 0, min: 0, max: 0 }, bay: { p: 0 }, atticP: 0,
    glz: GLZ_INDUSTRIAL, wallMat: MAT_BRICK, shops: false, plasticP: 0.1, blindP: 0.15,
  },
  utility: {
    index: 14, pre1917: false,
    f: [2.4, 3.5], fMax: 4.5, g: 1.0, b: 1.0, t: 1.0,
    plinth: [0, 0.3], pitch: [3.2, 3.6], winW: [0.9, 1.2], winH: [0.8, 1.2],
    cornice: [['slab', 1]], corH: 0.12, corP: 0.3, frieze: 0.15,
    symP: 0, risalitP: 0, archCentreP: 0, closedArchP: 0,
    rust: { none: 1 }, rust2P: 0, quoinsP: 0, pilP: 0, beltSillP: 0, beltsAbove: false,
    treat: { g: NONE, b: NONE, m: NONE, t: NONE }, key: { g: 0, b: 0, m: 0, t: 0 },
    apronP: 0, balcony: { p: 0, min: 0, max: 0 }, bay: { p: 0 }, atticP: 0,
    glz: GLZ_STAIR, wallMat: MAT_SILICATE, shops: false, plasticP: 0.3, windowless: true,
  },
};

/** The courtyard side of every plastered house (architecture.md 6.2): bare. */
export const COURT_STYLE = {
  pitch: [2.2, 3.0],
  winW: [0.9, 1.2],
  winH: [1.6, 2.0],
  plinth: [0.3, 0.6],
  corH: 0.25,
  corP: 0.25,
  bandP: 0.3,
  frameP: 0.2,
  headSegP: 0.3,
  blindP: 0.14,
  stairEvery: [12, 18],
  plasticP: 0.6,
};

/** Building kinds that are never dressed as houses: no window grid at all. */
export const WINDOWLESS_KINDS = new Set([
  'garage', 'garages', 'shed', 'roof', 'carport', 'transformer_tower', 'service', 'container', 'ruins', 'bunker',
  'storage_tank', 'silo', 'chimney', 'gasometer', 'cooling_tower', 'hut', 'toilets', 'kiosk', 'greenhouse',
  'garbage_shed', 'guardhouse', 'canopy', 'porch', 'tent', 'bridge', 'tower', 'water_tower', 'communications_tower',
  'lighthouse', 'triumphal_arch', 'gate', 'city_gate', 'wall', 'ship', 'tank', 'monument', 'obelisk',
]);

/**
 * OSM "buildings" that are not houses although they carry a style (docs/style/sources.md, sections 8 and 10
 * item 14): three curtain walls of the Peter and Paul Fortress and four museum ships and submarines.
 */
export const NOT_HOUSES = new Set([-227969, -2594679, -2594690, -3272566, -3283438, -14595064, 133084707]);

/** Sacral and palace kinds: until a hand-built model replaces them they get tall plain windows only. */
export const SACRAL_KINDS = new Set(['church', 'cathedral', 'chapel', 'temple', 'mosque', 'synagogue', 'monastery', 'shrine', 'bell_tower', 'basilica']);
export const PALACE_KINDS = new Set(['palace', 'museum', 'theatre', 'government', 'castle', 'train_station', 'university', 'public', 'civic']);

/** Roof shapes of drums, domes and spires: a part with one of these and a small footprint has no windows. */
export const CURVED_ROOFS = new Set(['dome', 'onion', 'cone', 'round', 'pyramidal']);

/**
 * The style row of a building; unknown classes fall back by era.
 * @param {Object} b Building or Part
 * @returns {FacadeStyle & {name: string}}
 */
export function styleOf(b) {
  let name = b.ar;
  if (!STYLES[name]) name = b.era === 'modern' ? 'contemporary' : b.era === 'soviet' ? 'khrushchev' : 'eclectic';
  const s = STYLES[name];
  if (!s.name) s.name = name;
  return s;
}
