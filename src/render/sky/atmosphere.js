/**
 * The atmosphere model: everything about the *look* of light that follows from the clock, the calendar and the
 * weather. One call per frame (`updateAtmosphere(ctx)`, shared by the `sky` and `lighting` systems; the first
 * caller in a frame does the work) reads `env.sunAltitude`, `env.dayOfYear`, `env.time`, `env.cloudCover` and
 * writes
 *
 * - to `ctx.env` (public, other systems read these): `sunColor`, `sunIntensity`, `ambientSky`,
 *   `ambientGround`, `ambientIntensity`, `skyZenith`, `skyHorizon`, `skyHorizonSun`, `skyGlow`, `skyShape`,
 *   `fogColor`, `fogSunColor`, `fogSun`, `windowLight`, `exposure`;
 * - to the returned state (private to the sky dome and the lights): clear-sky colours, cloud colours, the
 *   second ("side") hemisphere light, sun disc, moon, stars.
 *
 * Where the numbers come from: docs/style/life.md §9.1 (sun), §9.2 (White Nights; sky brightness follows
 * `skyDark`, not `night`), §9.3 (sky palette: the hex values below are its display colours, the rows between
 * them are interpolated estimates), §10.5 (windows).
 *
 * Units. Colours are linear and scene referred with a display-like scale: a white wall facing the noon sun is
 * about 1.15, the noon zenith about 0.2. `diffuse = albedo / PI * (sunColor * sunIntensity * NdotL +
 * hemisphere(ambientGround, ambientSky) * ambientIntensity)`; `ambientIntensity` is always PI, so `ambientSky`
 * is directly "what a white upward surface shows in the shade". Adaptation of the eye is mostly baked into
 * these levels (twilight and night are far brighter than physics says); `env.exposure` adds a gentle rest.
 */
import { Color } from 'three';
import { DEG2RAD, RAD2DEG, clamp, lerp, smoothstep, sunPosition } from '../../core/geo.js';

/* ------------------------------------------------------------------------------------------- key tables */

const _c = new Color();

/** Display hex -> linear RGB triple. */
function hex(s) {
  _c.set('#' + s);
  return [_c.r, _c.g, _c.b];
}

/**
 * One row per sun elevation `e` (degrees). Display colours ("neutral exposure" of life.md §9.3):
 * z zenith, h horizon away from the sun, hs pale horizon band on the sun's side, g glow at the horizon under
 * the sun (ga its amount), cl / cs sunlit and shaded cloud, ch high cloud, oz / oh overcast zenith / horizon,
 * s sunlight (si its intensity). After dark the city lights the clouds from below: cs (their bases) is the lighter. Shape: hp exponent of the horizon band, gp of the glow band, ap how tightly
 * both keep to the sun's azimuth. x: automatic exposure for this elevation.
 *
 * The clear sky of a high sun, measured on photographs of the city (life.md §9.3 [V]): 40-50° up display 54-71 /
 * 102-122 / 147-193, saturation 0.56-0.72; 8-12° over the roofs still 73-96 / 121-154 / 153-222, saturation
 * 0.52-0.57, only 1.4-1.6 times as light. The rows of 20° and more follow that: before, the lower sky was a pale
 * band of saturation 0.28, twice as light as the zenith, and read as a painted backdrop.
 */
function row(e, o) {
  const r = { e, hp: o.hp, gp: o.gp, ap: o.ap, ga: o.ga, si: o.si || 0, x: o.x };
  for (const k of ['z', 'h', 'hs', 'g', 'cl', 'cs', 'ch', 'oz', 'oh', 's']) r[k] = hex(o[k]);
  return r;
}

/* eslint-disable prettier/prettier */
const KEYS = [
  // the lamps of five million people: a dim warm haze over the roofs, dark blue-grey overhead, never black
  row(-18, { z: '0F1626', h: '4A3E39', hs: '4A3E39', g: '2A2630', ga: 0.0, hp: 3.4, gp: 5, ap: 2.0, cl: '2C2A31', cs: '4A4144', ch: '1C1E28', oz: '4A4144', oh: '6E5548', s: 'C8D4E8', si: 0, x: 1.7 }),
  row(-12, { z: '0F1A36', h: '323346', hs: '3A3D53', g: '4E4250', ga: 0.35, hp: 2.2, gp: 5, ap: 2.2, cl: '2E303E', cs: '45404A', ch: '2A2E40', oz: '4A4246', oh: '6A544A', s: 'C8D4E8', si: 0, x: 1.6 }),
  row(-9, { z: '142852', h: '273A66', hs: '4E5674', g: '9A6E62', ga: 0.6, hp: 2.0, gp: 5, ap: 2.4, cl: '3E4256', cs: '383A4A', ch: '4A4E66', oz: '47454C', oh: '60524E', s: 'C8D4E8', si: 0, x: 1.5 }),
  row(-6.6, { z: '213C74', h: '3F5688', hs: '8F8690', g: 'D08E6E', ga: 0.8, hp: 1.9, gp: 5, ap: 2.4, cl: '505672', cs: '2B3350', ch: '8E7C8C', oz: '444851', oh: '565962', s: 'FF8C3C', si: 0, x: 1.4 }),
  row(-4, { z: '34558F', h: '5E77A8', hs: 'C79A8E', g: 'E9A27A', ga: 0.9, hp: 1.8, gp: 5, ap: 2.2, cl: '6E6C86', cs: '3E4868', ch: 'D8A49A', oz: '4C525E', oh: '5E636E', s: 'FF8C3C', si: 0, x: 1.25 }),
  row(-2, { z: '46669E', h: '8088A6', hs: 'E3A27E', g: 'F08A4E', ga: 0.95, hp: 1.8, gp: 5, ap: 2.0, cl: 'A48A8E', cs: '505878', ch: 'F0B090', oz: '5A606C', oh: '6E737D', s: 'FF8C3C', si: 0, x: 1.15 }),
  row(0, { z: '5578A8', h: 'B4A6AC', hs: 'EFA56E', g: 'F68F48', ga: 0.9, hp: 1.9, gp: 5, ap: 1.8, cl: 'F0A878', cs: '666C88', ch: 'FFC8A0', oz: '666C75', oh: '7E8288', s: 'FF8C3C', si: 1.1, x: 1.1 }),
  row(3, { z: '5F86B9', h: 'D8BEAE', hs: 'F2B27A', g: 'F9A85A', ga: 0.75, hp: 2.0, gp: 5, ap: 1.6, cl: 'FFCB9A', cs: '7A8098', ch: 'FFE0C0', oz: '747A82', oh: '8E9298', s: 'FFB869', si: 2.3, x: 1.05 }),
  row(6, { z: '6A94C6', h: 'E0D2C2', hs: 'EFCFA8', g: 'F8C88E', ga: 0.55, hp: 2.2, gp: 5, ap: 1.5, cl: 'FFE3C0', cs: '878FA2', ch: 'FFF0DC', oz: '7F858C', oh: '9A9EA3', s: 'FFD7A0', si: 2.8, x: 1.0 }),
  row(10, { z: '5788C7', h: 'BDCBDE', hs: 'DDD6CA', g: 'F6DDB8', ga: 0.35, hp: 2.8, gp: 5, ap: 1.5, cl: 'FBEEDD', cs: '8F97A6', ch: 'FFFFFF', oz: '8A9098', oh: 'A4A9AE', s: 'FFE2B8', si: 3.1, x: 1.0 }),
  row(20, { z: '457CC3', h: '9EC0E6', hs: 'B7CEE6', g: 'F4E6D0', ga: 0.15, hp: 3.3, gp: 5, ap: 1.5, cl: 'F6F3EC', cs: '98A0AA', ch: 'FFFFFF', oz: '9CA2A9', oh: 'B6BABF', s: 'FFEFD6', si: 3.4, x: 1.0 }),
  row(35, { z: '3B75C2', h: '90BAE8', hs: 'A4C6EA', g: 'FFFFFF', ga: 0.0, hp: 3.6, gp: 5, ap: 1.5, cl: 'F4F5F4', cs: '9AA1A8', ch: 'FFFFFF', oz: 'A6ABB1', oh: 'C0C3C6', s: 'FFF5E4', si: 3.55, x: 1.0 }),
  row(60, { z: '3973C1', h: '8DB8E8', hs: '9FC3EA', g: 'FFFFFF', ga: 0.0, hp: 3.6, gp: 5, ap: 1.5, cl: 'F4F5F4', cs: '9AA1A8', ch: 'FFFFFF', oz: 'A9AEB4', oh: 'C2C5C8', s: 'FFF7EA', si: 3.6, x: 1.0 }),
];

/**
 * The same elevations as they look in the White Nights, when the eye has had hours to adapt and the sky
 * never leaves twilight (life.md §9.2: horizon under the glow #F3B48E, 25° up #B9CFC8, zenith #6E8FB5,
 * southern horizon #6A7895 at 01:00 on 21 June). Blended in by `whiteNight(dayOfYear)`.
 */
const KEYS_WN = [
  row(-18, { z: '0C1428', h: '1B2234', hs: '222A40', g: '3A3440', ga: 0.2, hp: 2.4, gp: 4, ap: 2.0, cl: '2C2A31', cs: '4A4144', ch: '1C1E28', oz: '4A4144', oh: '6E5548', s: 'C8D4E8', si: 0, x: 1.7 }),
  row(-12, { z: '1E2F58', h: '222F50', hs: '4A5670', g: '8A6A64', ga: 0.6, hp: 2.0, gp: 4, ap: 2.2, cl: '3E4458', cs: '262B3E', ch: '5A5E70', oz: '4A4E58', oh: '5A5C64', s: 'C8D4E8', si: 0, x: 1.6 }),
  row(-9, { z: '4A6898', h: '4C5C80', hs: '9DB0AE', g: 'E0A080', ga: 0.9, hp: 1.7, gp: 3.5, ap: 2.0, cl: '6C748C', cs: '424A66', ch: 'B8A8A8', oz: '6A707C', oh: '7A7E88', s: 'C8D4E8', si: 0, x: 1.5 }),
  row(-6.6, { z: '6E8FB5', h: '6A7895', hs: 'C8DCCB', g: 'F3B48E', ga: 1.0, hp: 1.5, gp: 3.2, ap: 1.8, cl: '98A0B0', cs: '5E6880', ch: 'F0C0A8', oz: '8D94A0', oh: '959AA4', s: 'FF8C3C', si: 0, x: 1.4 }),
  row(-4, { z: '6C8EB8', h: '7C88A2', hs: 'DCD2BA', g: 'F3B48E', ga: 0.95, hp: 1.6, gp: 3.5, ap: 1.8, cl: 'A8A6B0', cs: '646C86', ch: 'F6C0A0', oz: '8C929C', oh: '989CA6', s: 'FF8C3C', si: 0, x: 1.25 }),
  row(-2, { z: '6688BA', h: '8E98B0', hs: 'E6CDB0', g: 'F3A878', ga: 0.95, hp: 1.7, gp: 4, ap: 1.8, cl: 'C0A8A4', cs: '687090', ch: 'FAC0A0', oz: '868C96', oh: '969AA4', s: 'FF8C3C', si: 0, x: 1.15 }),
  KEYS[6],
];
/* eslint-enable prettier/prettier */

const COLOR_FIELDS = ['z', 'h', 'hs', 'g', 'cl', 'cs', 'ch', 'oz', 'oh', 's'];
const SCALAR_FIELDS = ['hp', 'gp', 'ap', 'ga', 'si', 'x'];

function makeSample() {
  const o = {};
  for (const k of COLOR_FIELDS) o[k] = [0, 0, 0];
  for (const k of SCALAR_FIELDS) o[k] = 0;
  return o;
}

/** Interpolate a key table at elevation `e` (degrees) into `out`. */
function sampleKeys(keys, e, out) {
  const n = keys.length;
  const ec = clamp(e, keys[0].e, keys[n - 1].e);
  let i = 0;
  while (i < n - 2 && ec > keys[i + 1].e) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const t = (ec - a.e) / (b.e - a.e);
  for (const k of COLOR_FIELDS) {
    const o = out[k];
    const p = a[k];
    const q = b[k];
    o[0] = p[0] + (q[0] - p[0]) * t;
    o[1] = p[1] + (q[1] - p[1]) * t;
    o[2] = p[2] + (q[2] - p[2]) * t;
  }
  for (const k of SCALAR_FIELDS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

/* ------------------------------------------------------------------------------------------ small maths */

const LUMA = [0.2126, 0.7152, 0.0722];
const luma = (c) => c[0] * LUMA[0] + c[1] * LUMA[1] + c[2] * LUMA[2];

function mix3(out, a, b, t) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
}
function scale3(out, a, s) {
  out[0] = a[0] * s;
  out[1] = a[1] * s;
  out[2] = a[2] * s;
  return out;
}
/** Pull a colour towards its own luminance: `amount` 0 keeps it, 1 makes it grey. */
function desat3(out, a, amount) {
  const l = luma(a);
  out[0] = a[0] + (l - a[0]) * amount;
  out[1] = a[1] + (l - a[1]) * amount;
  out[2] = a[2] + (l - a[2]) * amount;
  return out;
}

/* ------------------------------------------------------------------------------------- calendar and clock */

const _sp = { azimuth: 0, altitude: 0 };

/**
 * How much of a White Night this date is, 0..1: 1 around the solstice, about 0.9 on 25 May and 17 July (the
 * common dates of life.md §9.2), 0 before early May and after early August. It follows the lowest sun of the
 * night, `lat + declination - 90`.
 * @param {number} dayOfYear 1..365
 * @param {number} lat degrees
 * @param {number} [lon]
 * @param {number} [tz] clock offset from UTC, hours
 */
export function whiteNight(dayOfYear, lat, lon = 30.32, tz = 3) {
  // Solar midnight is within an hour of 01:00 on the clock here; sample around it and keep the lowest.
  let low = Infinity;
  for (let h = 0; h <= 2.01; h += 0.5) {
    const a = sunPosition(lat, lon, dayOfYear, h, tz, _sp).altitude * RAD2DEG;
    if (a < low) low = a;
  }
  return smoothstep(-13, -8, low);
}

/** life.md §10.5: lit share of residential windows by clock hour in the dark season, per cent. */
const WINDOW_TABLE = [28, 14, 4, 4, 4, 4, 12, 35, 40, 25, 22, 20, 20, 20, 20, 20, 20, 35, 50, 60, 68, 70, 62, 45];

/**
 * Share of residential windows that are lit, 0..0.7 (life.md §10.5).
 * @param {number} hours clock time, 0..24
 * @param {number} sunAltDeg
 * @param {number} dayOfYear
 * @param {number} cloudCover 0..1
 * @returns {number}
 */
export function windowLightAt(hours, sunAltDeg, dayOfYear, cloudCover) {
  const h = ((hours % 24) + 24) % 24;
  const i = Math.floor(h) % 24;
  const share = lerp(WINDOW_TABLE[i], WINDOW_TABLE[(i + 1) % 24], h - Math.floor(h)) / 100;
  // Lit only when the sun is below +3° ...
  let gate = 1 - smoothstep(1.5, 3, sunAltDeg);
  // ... or all day at half strength under a heavy overcast from November to January.
  const winter = dayOfYear >= 305 || dayOfYear <= 31 ? 1 : 0;
  gate = Math.max(gate, 0.5 * winter * smoothstep(0.8, 0.95, cloudCover));
  // Half as many in the White Nights (25 May .. 17 July).
  const wn = smoothstep(140, 150, dayOfYear) * (1 - smoothstep(193, 203, dayOfYear));
  return share * gate * (1 - 0.5 * wn);
}

/* ---------------------------------------------------------------------------------------------- the model */

/**
 * @typedef {Object} Atmosphere
 * @property {number[]} zenith clear-sky zenith (linear, scene referred)
 * @property {number[]} horizon clear-sky horizon away from the sun
 * @property {number[]} horizonSun clear-sky pale band on the sun's side
 * @property {number[]} glow clear-sky glow under the sun
 * @property {number[]} shape `[hp, gp, ap, ga]`
 * @property {number[]} effZenith zenith with the cloud cover mixed in (this is `env.skyZenith`)
 * @property {number[]} effHorizon
 * @property {number[]} effHorizonSun
 * @property {number[]} effGlow
 * @property {number} effGlowAmount
 * @property {number[]} cloudLit
 * @property {number[]} cloudShade
 * @property {number[]} cloudHigh
 * @property {number[]} sunColor colour of the directional light (sun or moon)
 * @property {number} sunIntensity
 * @property {number[]} sunDisc radiance of the sun's disc (HDR)
 * @property {number[]} sunAureole colour of the glow around the sun
 * @property {number[]} moonDisc radiance of the moon's disc
 * @property {number[]} ambientSky
 * @property {number[]} ambientGround
 * @property {number[]} sideSun irradiance colour of the second hemisphere light, sun's side
 * @property {number[]} sideAnti the same, opposite side (bounce from sunlit fronts)
 * @property {number[]} fog
 * @property {number[]} fogSun
 * @property {number} fogSunAmount
 * @property {number} sunVisible 0..1 how much direct sun gets through the cloud
 * @property {number} overcast 0..1
 * @property {number} stars 0..1
 * @property {number} whiteNight 0..1
 * @property {number} exposure
 * @property {number} windowLight
 * @property {number} ambientDesat how grey the ambient light was made (0 sky colour .. 1 grey)
 */

/** @returns {Atmosphere} */
export function createAtmosphere() {
  const v = () => [0, 0, 0];
  return {
    zenith: v(), horizon: v(), horizonSun: v(), glow: v(), shape: [3, 5, 1.5, 0],
    effZenith: v(), effHorizon: v(), effHorizonSun: v(), effGlow: v(), effGlowAmount: 0,
    cloudLit: v(), cloudShade: v(), cloudHigh: v(),
    sunColor: v(), sunIntensity: 0, sunDisc: v(), sunAureole: v(), moonDisc: v(),
    ambientSky: v(), ambientGround: v(), sideSun: v(), sideAnti: v(),
    fog: v(), fogSun: v(), fogSunAmount: 0,
    sunVisible: 1, overcast: 0, stars: 0, whiteNight: 0, exposure: 1, windowLight: 0, ambientDesat: 0.8,
  }; // prettier-ignore
}

/** Tunable estimates (life.md marks all of the look as [E]). */
export const TUNE = {
  /**
   * Sky radiance -> ambient light under a closed cloud deck. Above 1 because the shade of a street is also lit
   * by its own walls.
   */
  ambientGain: 1.3,
  /**
   * ... under a clear sky: a street sees only a strip of it, so the shade is darker for its sky; sun and shade
   * then differ about four times on the ground, as in a photograph of a sunny street.
   */
  ambientGainClear: 1.0,
  /**
   * ... and without the sun: a street sees only a strip of the sky (view factor about a half) and its walls
   * throw nothing back. Keeps the White Night at about a fifth of an overcast noon (life.md §9.2).
   */
  ambientGainNight: 0.62,
  /**
   * ... in twilight (sun 0 to -9 degrees: every dusk, and the whole of a White Night): the sky is one even dome
   * without a sun, and a photograph of such an hour shows the roadway at about half the brightness of the sky
   * overhead (life.md §9.2 [V]: 97 against 131 of 255); with the night's gain it was a seventh.
   */
  ambientGainDusk: 1.0,
  /**
   * How grey the ambient light is by day (1 = no colour of the sky at all). Shade is lit by the blue sky: on
   * photographs a wall in the shade reads red : blue 0.89-0.93 where the same street in the sun reads 1.4, paving
   * in the shade about 1.0 (life.md §9.3). 0.84 gave warm grey shade (1.2); lower than this and asphalt goes navy.
   */
  ambientDesatDay: 0.6,
  /** ... and in twilight, where the blue is the look. */
  ambientDesatDusk: 0.55,
  /** Mean albedo of what the street is made of, warm grey: tints the light bounced back up. */
  groundAlbedo: [0.34, 0.31, 0.28],
  /** Share of the ground that is in the sun in an average street. */
  groundSunlit: 0.5,
  /** Albedo x form factor of the sunlit fronts across the street. */
  wallBounce: 0.13,
  /** Ambient floor of a clear night: starlight plus the city's own scattered light (radiance). */
  nightFloor: [0.014, 0.018, 0.028],
  /** Lamp light that the fronts of a street hand on to one another, on a clear night (radiance). */
  lampBounce: [0.024, 0.0178, 0.0115],
  /** Extra light under cloud at night (the cloud is lit by the city): radiance added per unit overcast. */
  nightCloudGlow: [0.012, 0.009, 0.007],
  /**
   * Exposure under a daytime overcast (a clear day has 1) when the grey sky overhead is as light as at a sun of 45
   * degrees (`overcastLuma`). A darker deck, of a low winter sun, is met by a longer exposure, not in full
   * (`overcastPower` of the ratio), up to `overcastMax`.
   */
  overcastExposure: 1.42,
  overcastLuma: 0.41,
  overcastPower: 0.75,
  overcastMax: 1.95,
  /** Sun disc radiance relative to the sunlight colour. */
  sunDisc: 42,
  moonLight: 0.2,
};

const _n = makeSample();
const _w = makeSample();
const _k = makeSample();
const _t0 = [0, 0, 0];
const _t1 = [0, 0, 0];
const _t2 = [0, 0, 0];
const _t3 = [0, 0, 0];
const MOON = hex('C8D4E8');
/** Light thrown back by sunlit plaster is a little warmer than the sun. */
const WALL_TINT = [1, 0.93, 0.82];

/**
 * Pure model: the atmosphere for a sun elevation, a date, an hour and a cloud cover.
 * @param {Object} i
 * @param {number} i.sunAltDeg sun elevation, degrees
 * @param {number} i.dayOfYear 1..365
 * @param {number} i.hours clock time
 * @param {number} i.cloudCover 0..1
 * @param {number} [i.lat]
 * @param {number} [i.lon]
 * @param {number} [i.tz]
 * @param {number} [i.moonUp] 0..1 how much of a moon is in the sky (default 1)
 * @param {number} [i.lampsOn] 0..1
 * @param {Atmosphere} [out]
 * @returns {Atmosphere}
 */
export function computeAtmosphere(i, out = createAtmosphere()) {
  const e = i.sunAltDeg;
  const cover = clamp(i.cloudCover, 0, 1);
  const wn = whiteNight(i.dayOfYear, i.lat !== undefined ? i.lat : 59.94, i.lon, i.tz);
  sampleKeys(KEYS, e, _n);
  if (wn > 0 && e < 0) {
    sampleKeys(KEYS_WN, Math.min(e, 0), _w);
    for (const k of COLOR_FIELDS) mix3(_k[k], _n[k], _w[k], wn);
    for (const k of SCALAR_FIELDS) _k[k] = lerp(_n[k], _w[k], wn);
  } else {
    for (const k of COLOR_FIELDS) mix3(_k[k], _n[k], _n[k], 0);
    for (const k of SCALAR_FIELDS) _k[k] = _n[k];
  }
  const k = _k;

  // Cloud: how overcast the sky reads, and how much direct sun still gets through.
  const overcast = smoothstep(0.55, 0.97, cover);
  const sunVisible = 1 - smoothstep(0.4, 0.9, cover);
  const day = smoothstep(-2, 6, e);
  const dark = smoothstep(-4, -12, e) * (1 - wn * 0.6);

  // Exposure: the keys, more under a daytime overcast: a camera (and the eye) opens up on a grey day until the sky
  // over the roofs is nearly white (display 200-225) and wet and dry asphalt keep their greys (docs/style/life.md 9.3).
  // The deck of a winter noon is a third darker than that of June and still white in photographs, snow under it too.
  const deck = Math.pow(TUNE.overcastLuma / Math.max(luma(k.oz), 0.02), TUNE.overcastPower);
  const exposure = k.x + (Math.min(TUNE.overcastExposure * deck, TUNE.overcastMax) - 1) * overcast * day;
  const inv = 1 / k.x; // the keys are display colours: take the key's own exposure out again

  /* ---- clear sky ---- */
  scale3(out.zenith, k.z, inv);
  scale3(out.horizon, k.h, inv);
  scale3(out.horizonSun, k.hs, inv);
  scale3(out.glow, k.g, inv);
  out.shape[0] = k.hp;
  out.shape[1] = k.gp;
  out.shape[2] = k.ap;
  out.shape[3] = k.ga;

  /* ---- cloud colours ---- */
  // A broken cloud shows a sunlit side and a grey base; a closed deck shows only its underside, which is the
  // overcast palette with a little relief.
  const oz = scale3(_t0, k.oz, inv);
  const oh = scale3(_t1, k.oh, inv);
  // (two scratch vectors: with one, both arguments of the mix were the overcast colour and no cloud was ever white)
  // A closed night cover keeps the colour of the zenith: darker than the lamp-lit street under it.
  mix3(out.cloudLit, scale3(_t2, k.cl, inv), scale3(_t3, oh, lerp(0.7, 1.1, smoothstep(-8, 0, e))), overcast);
  mix3(out.cloudShade, scale3(_t2, k.cs, inv), scale3(_t3, oz, 0.84), overcast);
  scale3(out.cloudHigh, k.ch, inv);

  /* ---- the sky as a whole (what fog, water and windows see) ---- */
  const cw = smoothstep(0.25, 1, cover); // share of the sky that is cloud, weighted to the horizon
  mix3(out.effZenith, out.zenith, oz, cw);
  mix3(out.effHorizon, out.horizon, oh, cw);
  mix3(out.effHorizonSun, out.horizonSun, oh, cw);
  mix3(out.effGlow, out.glow, oh, overcast * 0.85);
  out.effGlowAmount = k.ga * (1 - 0.55 * overcast);

  /* ---- sun and moon ---- */
  const direct = k.si * smoothstep(-1.5, 0, e) * sunVisible;
  const moon = TUNE.moonLight * smoothstep(-4, -9, e) * (1 - overcast) * (1 - 0.7 * wn) * (i.moonUp !== undefined ? i.moonUp : 1);
  if (e > -4) {
    out.sunColor[0] = k.s[0];
    out.sunColor[1] = k.s[1];
    out.sunColor[2] = k.s[2];
    out.sunIntensity = direct;
  } else {
    out.sunColor[0] = MOON[0];
    out.sunColor[1] = MOON[1];
    out.sunColor[2] = MOON[2];
    out.sunIntensity = moon;
  }
  const discFade = smoothstep(-1.2, 1.5, e);
  scale3(out.sunDisc, k.s, TUNE.sunDisc * discFade * (0.25 + 0.75 * smoothstep(0, 12, e)));
  // The aureole: wide and white at noon, tight and coloured at the horizon; it survives thin cloud.
  scale3(out.sunAureole, k.s, (0.2 + 0.5 * smoothstep(20, 0, e)) * smoothstep(-5, 1, e) * (0.35 + 0.65 * sunVisible) * inv);
  scale3(out.moonDisc, MOON, 1.6 * smoothstep(1, -6, e) * (1 - 0.6 * wn));

  /* ---- ambient light ---- */
  // Cosine-weighted share of the horizon band seen by an upward surface: 2 / ((p + 1)(p + 2)).
  const wH = 2 / ((k.hp + 1) * (k.hp + 2));
  const up = _t2;
  mix3(up, out.effZenith, out.effHorizon, wH + 0.12);
  // Night floor: starlight and the city's own glow, more of it under cloud.
  const f = TUNE.nightFloor;
  const cg = TUNE.nightCloudGlow;
  up[0] += dark * (f[0] + cg[0] * overcast);
  up[1] += dark * (f[1] + cg[1] * overcast);
  up[2] += dark * (f[2] + cg[2] * overcast);
  const desat = lerp(TUNE.ambientDesatDusk, lerp(TUNE.ambientDesatDay, 0.9, overcast), day);
  desat3(out.ambientSky, up, desat);
  // The sky of a White Night is bright low in the north only: streets get less of it than its look says.
  const gainDark = lerp(TUNE.ambientGainNight, TUNE.ambientGainDusk, smoothstep(-13, -8, e));
  const gain = lerp(gainDark, lerp(TUNE.ambientGainClear, TUNE.ambientGain, overcast), smoothstep(-6, 3, e)) * (1 - 0.2 * wn * smoothstep(0, -4, e));
  scale3(out.ambientSky, out.ambientSky, gain);
  out.ambientDesat = desat;

  // Light bounced off the ground and the lower walls: albedo x (sunlit share of the sun + the sky).
  const sinAlt = Math.max(0, Math.sin(e * DEG2RAD));
  const cosAlt = Math.cos(Math.max(e, 0) * DEG2RAD);
  const ga = TUNE.groundAlbedo;
  const sunOnGround = (direct * sinAlt * TUNE.groundSunlit) / Math.PI;
  for (let c = 0; c < 3; c++) out.ambientGround[c] = ga[c] * (sunOnGround * k.s[c] + out.ambientSky[c]);
  // Lamps warm the underside of things a little at night.
  const lamps = (i.lampsOn || 0) * dark;
  // And their light goes on from front to front: paving between two lamps, or round a corner from one, reads 15-25 of
  // 255 in photographs, not black. Under cloud the glow of the whole city already does it (nightCloudGlow).
  const L = TUNE.lampBounce;
  for (let c = 0; c < 3; c++) out.ambientSky[c] += L[c] * lamps * (1 - 0.75 * overcast);
  out.ambientGround[0] += 0.012 * lamps;
  out.ambientGround[1] += 0.008 * lamps;
  out.ambientGround[2] += 0.004 * lamps;

  // Second hemisphere light, lying on its side along the sun's azimuth: the bright half of the sky on one
  // side (the glow of dusk, dawn and the White Nights gives shadowless light a direction), sunlit fronts
  // bouncing light back from the other.
  const wSide = 0.3;
  for (let c = 0; c < 3; c++) {
    const sunSide = lerp(out.effHorizonSun[c], out.effGlow[c], 0.45 * out.effGlowAmount);
    out.sideSun[c] = Math.max(0, (sunSide - out.effHorizon[c]) * wSide) * gain;
    out.sideAnti[c] = ((TUNE.wallBounce * direct * cosAlt * k.s[c] * WALL_TINT[c]) / Math.PI) * 1.2;
  }
  desat3(out.sideSun, out.sideSun, 0.25);

  /* ---- fog ---- */
  mix3(out.fog, out.effHorizon, out.effZenith, 0.1);
  mix3(out.fogSun, out.effHorizonSun, out.effGlow, 0.5 * out.effGlowAmount);
  out.fogSunAmount = 1;

  out.sunVisible = sunVisible;
  out.overcast = overcast;
  out.whiteNight = wn;
  out.stars = smoothstep(-5, -14, e);
  out.exposure = exposure;
  out.windowLight = windowLightAt(i.hours, e, i.dayOfYear, cover);
  return out;
}

/* --------------------------------------------------------------------------------- binding to ctx.env */

/** @type {WeakMap<object, {frame: number, atmo: Atmosphere, key: string}>} */
const BOUND = new WeakMap();

/**
 * How strong lamp light and floodlights are drawn, 0..1, by the height of the sun (degrees, lowered under cloud).
 * The city by night is painted with an eye that has got used to the dark. When the lamps come on, at -2°, the sky
 * still gives the street twice the light of its lamps and they hardly show on the paving; at -6° they win, and from
 * -7.5° they are all there is. In photographs of dusk the paving reads 0.05-0.15 of the light of the sky.
 */
export function lampAdapt(altDeg) {
  return 0.25 + 0.75 * (1 - smoothstep(-7.5, -2.5, altDeg));
}

/**
 * Compute the atmosphere for this frame (once per frame, whoever calls first) and write the public part to
 * `ctx.env`. Returns the full state for the dome and the lights.
 * @param {import('../../core/engine.js').Ctx} ctx
 * @returns {Atmosphere}
 */
export function updateAtmosphere(ctx) {
  const env = ctx.env;
  let b = BOUND.get(env);
  if (!b) {
    b = { frame: -1, atmo: createAtmosphere(), key: '' };
    BOUND.set(env, b);
  }
  const frame = ctx.engine ? ctx.engine.frame : b.frame + 1;
  if (b.frame === frame) return b.atmo;
  b.frame = frame;

  const a = computeAtmosphere(
    {
      sunAltDeg: env.sunAltitude * RAD2DEG,
      dayOfYear: env.dayOfYear,
      hours: env.time,
      cloudCover: env.cloudCover,
      lat: env.lat,
      lon: env.lon,
      tz: env.timezoneOffsetHours,
      moonUp: smoothstep(0.0, 0.12, env.moonDir.y),
      lampsOn: env.lampsOn,
    },
    b.atmo,
  );

  env.skyZenith.fromArray(a.effZenith);
  env.skyHorizon.fromArray(a.effHorizon);
  env.skyHorizonSun.fromArray(a.effHorizonSun);
  env.skyGlow.fromArray(a.effGlow);
  env.skyShape.set(a.shape[0], a.shape[1], a.shape[2], a.effGlowAmount);
  env.sunColor.fromArray(a.sunColor);
  env.sunIntensity = a.sunIntensity;
  env.ambientSky.fromArray(a.ambientSky);
  env.ambientGround.fromArray(a.ambientGround);
  env.ambientIntensity = Math.PI;
  env.fogColor.fromArray(a.fog);
  env.fogSunColor.fromArray(a.fogSun);
  // Horizontal direction towards the sun. It also serves below the horizon: the glow stands over the sun.
  const sx = env.sunDir.x;
  const sz = env.sunDir.z;
  const sl = Math.hypot(sx, sz);
  if (sl > 1e-4) env.fogSun.set(sx / sl, sz / sl, a.shape[2], a.fogSunAmount);
  else env.fogSun.set(0, -1, a.shape[2], 0);
  env.windowLight = a.windowLight;
  env.exposure = a.exposure;
  // The lamps are switched by light sensors: -2° under a clear sky (life.md §10.1), earlier under a heavy
  // cloud, which can take a winter afternoon below the switching level an hour before sunset (§9.3).
  if (a.overcast > 0.01) {
    const alt = env.sunAltitude * RAD2DEG - 3.5 * a.overcast;
    env.lampsOn = Math.max(env.lampsOn, 1 - smoothstep(-2.5, -2, alt));
  }
  env.lampAdapt = lampAdapt(env.sunAltitude * RAD2DEG - 3.5 * (a.overcast || 0));
  return a;
}
