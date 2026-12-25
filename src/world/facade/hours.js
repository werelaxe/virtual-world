/**
 * Opening hours by trade (DOM-free, pure): when the shops of a street are open after dark, when only the display
 * keeps its lamps and when the glass is dark. One table for three users: the shop windows of the houses
 * (facade/material.js), those of the landmark models (landmark/glass.js) and the light the windows throw on the
 * pavement (signage.js), so a dark bank throws none.
 *
 * The numbers are [E], tuned to street.md 4.5 (55 % of the windows lit until 23:00, 20 % all night; closed shops are
 * dark) and life.md 10.3 (lit until 22:00-23:00, up to a third all night): cafes and bars late, a pharmacy, a flower
 * shop or a grocer in three round the clock, clothes, shoes and jewels with the display lit on after closing, banks dark
 * by 20:00 under their lit sign. A first-class street (the floodlit fronts of facade/streets.js) keeps open three
 * quarters of an hour longer and leaves more displays on.
 */

/** Per trade (trades.js TRADE_*): opens between two clock hours, closes between two (over 24: after midnight); share open
 * round the clock; share whose display stays lit until about midnight, and all night; brightness of its lamps. */
const HOURS = [
  { open: [10, 11], close: [20, 22], all: 0.05, eve: 0.6, night: 0.25, lamp: 1 }, // goods
  { open: [8, 10], close: [22, 23.5], all: 0.25, eve: 0.3, night: 0.12, lamp: 1.1 }, // food
  { open: [10, 11], close: [20.5, 22], all: 0, eve: 0.8, night: 0.3, lamp: 1 }, // clothes
  { open: [9, 10], close: [21, 22.5], all: 0.4, eve: 0.4, night: 0.15, lamp: 1 }, // flowers
  { open: [9.5, 10.5], close: [20.5, 22.5], all: 0.05, eve: 0.6, night: 0.2, lamp: 0.95 }, // books
  { open: [8, 9.5], close: [21, 23], all: 0.33, eve: 0.3, night: 0.12, lamp: 1.1 }, // pharmacy
  { open: [8, 11], close: [22.5, 27], all: 0.06, eve: 0.1, night: 0.05, lamp: 0.95 }, // cafe, bar
  { open: [9, 10], close: [18, 20], all: 0, eve: 0.1, night: 0.1, lamp: 0.9 }, // bank, office
  { open: [30, 30], close: [6, 6], all: 0, eve: 0, night: 0, lamp: 0 }, // vacant
  { open: [10, 10.5], close: [20, 22], all: 0, eve: 0.35, night: 0.12, lamp: 1 }, // beauty
  { open: [8, 9], close: [20.5, 22.5], all: 0.03, eve: 0.4, night: 0.15, lamp: 1 }, // bakery
  { open: [6, 6], close: [30, 30], all: 1, eve: 1, night: 1, lamp: 0.75 }, // hotel lobby, theatre
  { open: [10, 11], close: [20.5, 22], all: 0, eve: 0.85, night: 0.35, lamp: 1 }, // shoes, bags, jewels
];
const BANK = 7;
/** Light of a display after closing, and of the standby lamp of a dark shop, as shares of the open shop. */
export const DISPLAY = 0.6;
export const STANDBY = 0.045;
/** A first-class street: hours it keeps open longer, displays it leaves on besides. */
const FIRST_LATE = 0.75;
const FIRST_KEEP = 0.12;
/** The displays that go out do so from this clock hour on, over an hour and a half. */
const EVE_END = 23;

const fract = (x) => x - Math.floor(x);
/** Clock hour as hours since 06:00, 0..24: the trading day does not break at midnight. */
export const shopHour = (h) => (Number.isFinite(h) ? (((h - 6) % 24) + 24) % 24 : 14);

/** The uniform of the shaders: hours since 06:00 (`shopHour`); the building layer keeps it at the clock. */
export const SHOP_UNIFORMS = { uShopHour: { value: 14 } };

/**
 * Light of the shop behind a window: 1 open (times the brightness of the trade), `DISPLAY` closed with the display
 * lit, `STANDBY` dark, 0 vacant. The GLSL below is the same.
 * @param {number} trade TRADE_* @param {number} ten number of the tenant 0..1
 * @param {number} t hours since 06:00 @param {number} first 1 on a first-class street
 */
export function shopOn(trade, ten, t, first = 0) {
  const i = Math.max(0, Math.min(HOURS.length - 1, trade | 0));
  const H = HOURS[i];
  const r = fract(ten * 43.7 + 0.31);
  const q = fract(ten * 17.9 + 0.53);
  if (q < H.all) return H.lamp;
  const late = i === BANK ? 0 : FIRST_LATE * first;
  const o = H.open[0] - 6 + (H.open[1] - H.open[0]) * r;
  const c = H.close[0] - 6 + (H.close[1] - H.close[0]) * r + late;
  if (t >= o && t < c) return H.lamp;
  const keep = t >= 11 && t < EVE_END - 6 + 1.5 * q ? H.eve : H.night;
  return fract(ten * 71.3 + 0.19) < keep + (H.eve > 0.15 ? FIRST_KEEP * first : 0) ? H.lamp * DISPLAY : H.lamp * STANDBY;
}

/** sRGB colour of the light a shop throws on the pavement: warm, or the cold white of a pharmacy, a bank and a third of the rest. */
export function shopLamp(trade, ten) {
  if (trade === 6 || trade === 10 || trade === 11) return 0xffcf94;
  if (trade === 5 || trade === 7) return 0xeef4ff;
  return fract(ten * 9.1) >= 0.62 ? 0xf2f5ff : 0xffe2b8;
}

/**
 * The light a lit shop window throws on the pavement (life.md 10.3: 3-4 m in front), for `ctx.world.lampLight.addSource`:
 * the reach of the source (m), and its intensity for a window `width` metres wide whose shop burns at `on` (`shopOn`). The
 * ground under a street lamp gets about 1.8; an open shop of 2.5 m of glass gives about as much at the foot of the glass, a
 * third of it at 3 m. One rule for the houses (signage.js) and the landmark models (landmark/shopLight.js).
 */
export const SPILL_R = 6;
export function spillLight(width, on) {
  return on > 0.1 ? 8 * (Math.min(Math.max(width, 1), 4) / 2.5) * on : 0;
}

const f = (v) => v.toFixed(3);
const vec4s = (rows) => rows.map((r) => `vec4(${r.map(f).join(', ')})`).join(', ');
/** GLSL: `facShopOn(trade, ten, first)`, the twin of `shopOn`, with its uniform. */
export const HOURS_GLSL = /* glsl */ `
uniform float uShopHour; // hours since 06:00
const vec4 FAC_HOURS[${HOURS.length}] = vec4[${HOURS.length}](${vec4s(HOURS.map((h) => [h.open[0] - 6, h.open[1] - h.open[0], h.close[0] - 6, h.close[1] - h.close[0]]))});
const vec4 FAC_KEEP[${HOURS.length}] = vec4[${HOURS.length}](${vec4s(HOURS.map((h) => [h.all, h.eve, h.night, h.lamp]))});
float facShopOn(int trade, float ten, float first) {
  int i = clamp(trade, 0, ${HOURS.length - 1});
  vec4 a = FAC_HOURS[i];
  vec4 b = FAC_KEEP[i];
  float r = fract(ten * 43.7 + 0.31);
  float q = fract(ten * 17.9 + 0.53);
  float late = i == ${BANK} ? 0.0 : ${f(FIRST_LATE)} * first;
  float open = step(a.x + a.y * r, uShopHour) * (1.0 - step(a.z + a.w * r + late, uShopHour));
  if (q < b.x || open > 0.5) return b.w;
  float keep = uShopHour >= 11.0 && uShopHour < ${f(EVE_END - 6)} + 1.5 * q ? b.y : b.z;
  return b.w * (fract(ten * 71.3 + 0.19) < keep + (b.y > 0.15 ? ${f(FIRST_KEEP)} * first : 0.0) ? ${f(DISPLAY)} : ${f(STANDBY)});
}
`;
