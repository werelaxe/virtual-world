/**
 * What stands behind the glass of the landmark models, and what is opposite (DOM-free: the worker that builds the models
 * writes it into the vertices, the main thread hands it to the shader, glass.js).
 *
 * **A pane that knows its place.** The glass of a window is one quad behind the frame. Its vertices carry, with no
 * attribute of their own (`Geo.pane`, `Geo.face`):
 * - `uv`: metres from the lower left corner of the opening;
 * - `aCol.rgb`: width and height of the opening (`PANE_W`, `PANE_H` metres a step), panes across and up (four bits each);
 * - `aMat`: kind `glass`, `pattern` = `PANE` + use + 6 x frame colour + 48 x what the shader draws of the frame (0 nothing:
 *   it is geometry; 1 all of it and the arch of the head, at the middle level; 2 the outer frame only), `param` = 0..63
 *   a number of the window + 64 x shape of the head (0 flat, 1 round, 2 segment), `aux` = the lit seed as ever.
 * Pattern 0 is glass without a place: roof lights, lanterns, portholes, curved glass.
 *
 * The number of the window comes from where it stands on the front (`Geo.finish`), so the near and the middle level hang
 * the same blind in the same window: its upper three bits are shared by the windows of a hall (13.7 m of one floor), the
 * lower three are the window's own.
 *
 * **What is opposite** is one row of four distances per model: from its front, right, back and left side (local axes) to
 * the houses over there, measured from the baked footprints; negative = over water. The mirrored ray is followed to them
 * (facade/interior.js `facMirror`). A model may bring its own row: `meta.glass = { use, look, trade }`.
 */

/** What hangs behind a pane. */
export const GLASS_USE = Object.freeze({
  room: 0, // a house: tulle, a curtain, a blind here and there
  palace: 1, // gathered white festoon blinds, whole halls alike (Winter Palace)
  state: 2, // plain white roller blinds, most of them down (General Staff, Admiralty)
  church: 3, // dark glass before a dark church
  shop: 4, // a lit shop (facade/interior.js facShop)
  hall: 5, // stations, theatres, museums: bare glass, a blind now and then
  none: 6, // no window: portholes, lanterns
});

/** First pattern code of a pane that knows its place; metres of one step of its width and height. */
export const PANE = 16;
export const PANE_W = 0.04;
export const PANE_H = 0.06;
/** Smallest and largest sheet of glass taken for a window (metres). */
export const PANE_MIN = 0.5;
export const PANE_MAX = Object.freeze([255 * PANE_W, 255 * PANE_H]);

/** As the number of panes up (`bars: [2, TRANSOM]`): leaves under one transom at this share of the height, no small panes. */
export const TRANSOM = 15;
export const TRANSOM_AT = 0.7;

/** Colours a frame is drawn in at the middle level (sRGB bytes): the nearest one is taken. */
export const FRAME_COLORS = Object.freeze([
  [226, 221, 208], [240, 240, 236], [122, 86, 54], [62, 43, 31], [27, 29, 31], [38, 58, 46], [84, 72, 50], [128, 130, 128],
]);

/** Index of the frame colour nearest to `rgb`. */
export function frameIndex(rgb) {
  if (!rgb) return 0;
  let best = 0, bd = Infinity;
  for (let i = 0; i < FRAME_COLORS.length; i++) {
    const c = FRAME_COLORS[i];
    const d = (c[0] - rgb[0]) ** 2 + (c[1] - rgb[1]) ** 2 + (c[2] - rgb[2]) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

const b255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
const nib = (v) => Math.max(1, Math.min(15, Math.round(v || 1)));

/**
 * The bytes of a pane: `[pattern, param, r, g, b]` (the number of the window in `param` is filled in by `Geo.finish`).
 * @param {{w: number, h: number, use?: number, head?: string, bars?: number[], frame?: number[], drawn?: number}} o
 */
export function paneBytes(o) {
  const head = o.head === 'round' ? 1 : o.head === 'segment' ? 2 : 0;
  const bars = o.bars || [1, 1];
  return [PANE + Math.min(o.use || 0, 5) + 6 * frameIndex(o.frame) + 48 * (o.drawn || 0), head * 64, b255(o.w / PANE_W), b255(o.h / PANE_H), nib(bars[0]) * 16 + nib(bars[1])];
}

/** Is this pattern byte of a glass vertex that of a pane with a place? */
export const isPane = (pattern) => pattern >= PANE;

const HALL = 'hall', PALACE = 'palace', STATE = 'state', CHURCH = 'church', ROOM = 'room', NONE = 'none';

/** use and `[front, right, back, left]`: metres to the houses opposite, negative over water. */
const TABLE = {
  // Palace Square and the Hermitage
  'winter-palace': [PALACE, 181, 13, -600, 137],
  'small-hermitage': [PALACE, -600, 8, 35, 9],
  'old-hermitage': [PALACE, -600, 8, 116, 26],
  'winter-canal': [PALACE, -600, 25, 19, 35],
  atlantes: [PALACE, 28, 23, 32, 10],
  'general-staff': [STATE, 226, 58, 33, 111],
  admiralty: [STATE, 148, 18, 16, 43],
  // palaces
  'anichkov-palace': [PALACE, 46, 55, 209, 37],
  'beloselsky-palace': [PALACE, 41, 88, 53, 25],
  'lobanov-house': [PALACE, 145, 68, 66, 24],
  'marble-palace': [PALACE, -570, 22, 49, 37],
  'mariinsky-palace': [STATE, 341, 67, 48, 11],
  'menshikov-palace': [PALACE, -369, 50, 59, 45],
  'mikhailovsky-castle': [PALACE, 195, 121, 600, 412],
  'russian-museum': [PALACE, 225, 25, 600, 69],
  'stroganov-palace': [PALACE, 39, 62, 20, 28],
  'summer-palace': [PALACE, 600, 61, 600, 600],
  'tauride-palace': [PALACE, 116, 138, 440, 110],
  'yusupov-palace': [PALACE, 70, 81, 59, 42],
  // offices, academies, museums
  'academy-of-arts': [STATE, -418, 188, 124, 41],
  'academy-of-sciences': [STATE, -330, 19, 25, 72],
  'boat-house': [STATE, 84, 28, 74, 52],
  'duma-tower': [STATE, 46, 14, 14, 151],
  kunstkamera: [STATE, -348, 16, 17, 20],
  'lavra-ranges': [STATE, 394, 64, 600, 114],
  'pushkin-house': [STATE, -415, 29, 29, 15],
  'rossi-street': [STATE, 22, 28, 50, 49],
  'senate-synod': [STATE, 232, -473, 42, 148],
  'smolny-institute': [STATE, 128, 58, 202, 59],
  'twelve-collegia': [STATE, 73, -600, 30, 337],
  'wawelberg-bank': [STATE, 26, 46, 28, 28],
  'zoological-museum': [STATE, 57, 41, 19, 45],
  // churches
  'armenian-church': [CHURCH, 26, 15, 15, 15],
  isaac: [CHURCH, 345, 51, 600, 59],
  kazan: [CHURCH, 129, 103, 54, 70],
  'lavra-gate-church': [CHURCH, 484, 221, 159, 278],
  mosque: [CHURCH, 366, 41, 72, 344],
  'nevsky-lavra': [CHURCH, 99, 14, 68, 68],
  nikolsky: [CHURCH, 139, 37, 112, 490],
  'nikolsky-bell-tower': [CHURCH, 52, 60, 75, 130],
  petrikirche: [CHURCH, 117, 25, 34, 22],
  'peter-paul': [CHURCH, 83, 37, 196, 60],
  'prince-vladimir-cathedral': [CHURCH, 60, 393, 130, 91],
  'savior-on-blood': [CHURCH, 27, 600, 200, 196],
  smolny: [CHURCH, 307, 122, 600, 129],
  'smolny-convent-churches': [CHURCH, 120, 120, 120, 120],
  'st-catherine-church': [CHURCH, 53, 20, 54, 22],
  synagogue: [CHURCH, 25, 15, 63, 27],
  'transfiguration-cathedral': [CHURCH, 106, 46, 75, 38],
  trinity: [CHURCH, 129, 63, 99, 51],
  // theatres, stations, halls, shops
  'alexandrinsky-theatre': [HALL, 260, 43, 49, 47],
  'benois-wing': [STATE, -46, 19, 18, 24],
  eliseev: [HALL, 60, 24, 10, 20],
  exchange: [HALL, -600, 25, 59, 27],
  'finlyandsky-station': [HALL, 600, 100, 600, 66],
  'gostiny-dvor': [HALL, 58, 16, 13, 25],
  manege: [HALL, 495, 63, 63, 33],
  mariinsky: [HALL, 183, 73, 34, 88],
  'moskovsky-station': [HALL, 147, 24, 57, 32],
  'north-warehouse': [HALL, -453, 15, 63, 25],
  'ploshchad-vosstaniya-metro': [HALL, 79, 15, 25, 47],
  singer: [HALL, 136, 46, 25, 30],
  'vitebsky-station': [HALL, 37, 135, 51, 349],
  'new-holland': [HALL, 196, 9, 177, 9],
  'new-holland-bottle': [HALL, 78, 19, 56, 87],
  'new-holland-north': [HALL, 47, 31, 180, 45],
  'new-holland-warehouses': [HALL, 63, 49, 149, 258],
  'peter-cabin': [HALL, 60, 60, 43, 60],
  'narva-gate': [HALL, 207, 34, 118, 92],
  // ships, bridges and the like
  'palace-bridge': [NONE, 300, 300, 300, 300],
  aurora: [NONE, 286, 286, 286, 286],
  blagodat: [NONE, 350, 350, 350, 350],
  krasin: [NONE, 300, 300, 300, 300],
  magadan: [NONE, 400, 400, 400, 400],
  'shi-tsza': [NONE, 100, 100, 100, 100],
  'submarine-d2': [NONE, 150, 150, 150, 150],
  'submarine-s189': [NONE, 200, 200, 200, 200],
};

/** Shops that fill all the shop windows of a model (facade/trades.js); elsewhere they are mixed. */
const TRADES = { singer: 4, eliseev: 1 };

/** Galleries of paintings: a green blind down in every tall window, upright bars before it, this many metres apart. */
const GRILLES = { 'benois-wing': 0.2 };

const DEFAULT = Object.freeze({ use: GLASS_USE.room, look: Object.freeze([40, 40, 40, 40]) });

/**
 * The glazing of a model: `use` (a value of `GLASS_USE`) and `look` (`[front, right, back, left]`).
 * @param {string} id @param {Object} [meta] the model's meta; `meta.glass = { use: 'palace', look: [..] }` wins
 * @returns {{use: number, look: number[], trade: number, grille?: number}} `trade`: -1 = mixed; `grille`: metres between
 *   the bars of a gallery (`GRILLES`, `meta.glass.grille`)
 */
export function glazingOf(id, meta) {
  const row = TABLE[id];
  let use = row ? GLASS_USE[row[0]] : DEFAULT.use;
  let look = row ? row.slice(1) : DEFAULT.look;
  let trade = id in TRADES ? TRADES[id] : -1;
  const own = meta && meta.glass;
  if (own) {
    if (own.use in GLASS_USE) use = GLASS_USE[own.use];
    if (Array.isArray(own.look) && own.look.length === 4 && own.look.every(Number.isFinite)) look = own.look;
    if (Number.isInteger(own.trade)) trade = own.trade;
  }
  const grille = (own && own.grille) || GRILLES[id];
  return grille > 0 ? { use, look, trade, grille } : { use, look, trade };
}
