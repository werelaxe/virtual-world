/**
 * The street lamps: the catalogue of docs/style/street.md 6.2 (Saint Petersburg) and the plain modern posts any city has, as
 * numbers the builders and the renderer share. Which city sets which of them: key `lamps` of its module. DOM-free and three-free: the worker task and the tests import it.
 *
 * Model space of every type: metres, +Y up, +Z towards the road (the prop's bearing `d`), +X to the left of it.
 * The origin is the foot of the post on the pavement; for a wall-mounted type the point on the wall at the
 * mounting height (+Z out of the wall); for the cable pendant the point where it hangs on its cable.
 *
 * `heads` are the light sources (the centre of a globe, a lantern or a lens) in model space; `light` gives the
 * intensity `I` (irradiance `I / (d² + 36)` straight below at `d` metres, in the display-referred units of the
 * sky: a white wall in the noon sun gets about 3.6) and the radius `R` of its pool on the ground. The intensities
 * [E] give each post a pool of about 1.6 on the pavement under it (the heads of a post together; lamps/light.js
 * `LAMP_PROFILE` spreads it and `LAMP_CAP` softens its top), the low garden lanterns a little less. The tall road
 * luminaires (L11, L11d, L12, L13, street.md 6.2-6.4) light a carriageway of 15-30 m from 30-40 m apart: they are
 * stronger and reach further (about 1.7 under the head, the pool still more than a quarter of that 12 m out). Four or
 * five of them reach any place of the road, so the sum must stay below `LAMP_CAP`: pressed against it, the pools and
 * the ground between them come out alike, and the avenue is lit like the floor of a stage.
 */

/** Lamp types. The comment names the id of street.md 6.2. */
export const TYPE = Object.freeze({
  /** L1 Nevsky twin: black post, two S-scrolled arms, two pendant opal globes at 8.5 m. */
  NEVSKY: 0,
  /** L2 crook post: the same base and shaft, a swan neck with one pendant globe at about 8.2 m. */
  CROOK: 1,
  /** L3 Field of Mars torchère: octagonal pedestal, column, glazed octagonal lantern at 4.5 m. */
  TORCH: 2,
  /** L7 park hexagon lantern at about 3.9 m. */
  PARK: 3,
  /** L8 1950s globe post, one upright globe at 4.5 m (gardens). */
  GLOBE: 4,
  /** L8 cluster: a ring of four upright globes round a central one (squares). */
  CLUSTER: 5,
  /** L9 wall bracket: a scrolled iron bracket on the facade, one pendant globe. */
  WALL: 6,
  /** L10 pendant on a cable across the street (the cable is a wire of the wires system). */
  CABLE: 7,
  /** L11 modern mast, one arm, flat LED head at about 10 m. */
  MAST: 8,
  /** L11 with two arms (roadway of 16 m and more, or a central reserve). */
  MAST2: 9,
  /** L12 trolleybus / tram pole carrying a lamp arm (the span wires hang on it). */
  POLE: 10,
  /** L13 Soviet concrete mast with a sodium head. */
  CONCRETE: 11,
  /** Tier D: a bare LED flood on the wall over a door or in an arch. */
  FLOOD: 12,
  /** Anchor plate ("розетка") of a cable or a span wire on a facade (no light). */
  ANCHOR: 13,
  /** A plain wire pole (span wires, no lamp). */
  WIREPOLE: 14,
  /** ML9 of docs/style-msk/street.md 6: the low lamp of a path or a yard, a straight steel post with a flat LED head at 4.3 m. */
  PATH: 15,
});

export const TYPE_COUNT = 16;

/** Names of the types (debug and statistics). */
export const TYPE_NAMES = Object.freeze([
  'nevsky', 'crook', 'torch', 'park', 'globe', 'cluster', 'wall', 'cable', 'mast', 'mast2', 'pole', 'concrete', 'flood', 'anchor', 'wirepole', 'path',
]);

/** Light colour groups (street.md 6.4). */
export const LIGHT = Object.freeze({ WARM: 0, SODIUM: 1, NEUTRAL: 2 });

/** sRGB hex of the lit shade of each group (street.md 6.4): warm LED, high-pressure sodium, neutral LED. */
export const LIGHT_HEX = Object.freeze([0xffd9a0, 0xffb25a, 0xfff1dc]);

/** Surface codes of the lamp geometry (vertex attribute), read by the lamp material. */
export const MAT = Object.freeze({
  /** Cast iron painted black `#18191B` with a graphite cast. */
  IRON: 0,
  /** Fluted cast iron (the shader cuts the flutes). */
  FLUTED: 1,
  /** Opal white globe `#F2EEDF`: glows at night. */
  OPAL: 2,
  /** Clear lantern glass: glows at night. */
  GLASS: 3,
  /** Galvanised steel `#6E7276`. */
  STEEL: 4,
  /** Grey painted wire pole `#5E6266`. */
  POLEPAINT: 5,
  /** Precast concrete `#9A9A96`. */
  CONCRETE: 6,
  /** LED lens: glows at night. */
  LENS: 7,
  /** Pink-grey granite. */
  GRANITE: 8,
  /** Dark housing of a luminaire. */
  HOUSING: 9,
  /** Sodium head bowl: glows orange at night. */
  BOWL: 10,
  /** Padding of the vertex textures: never drawn. */
  NONE: 15,
});

/** True for the codes that emit light at night. */
export function emits(code) {
  return code === MAT.OPAL || code === MAT.GLASS || code === MAT.LENS || code === MAT.BOWL;
}

/**
 * @typedef {Object} LampType
 * @property {string} name
 * @property {number[][]} heads light sources `[x, y, z]` in model space
 * @property {{I: number, R: number}} light intensity of one head and radius of its pool, metres
 * @property {number} halo radius of the glow sprite around one head, metres (0: none)
 * @property {number} height top of the model above its origin, metres (bounding)
 * @property {number} light0 default colour group
 * @property {boolean} [wall] mounted on a facade (origin on the wall)
 * @property {boolean} [hung] hangs on a cable (origin at the cable)
 */

/** @type {LampType[]} */
export const TYPES = [
  { name: 'L1', heads: [[0, 8.5, 1.1], [0, 8.5, -1.1]], light: { I: 118, R: 42 }, halo: 0.9, height: 9.7, light0: LIGHT.WARM },
  { name: 'L2', heads: [[0, 8.25, 1.2]], light: { I: 200, R: 40 }, halo: 0.95, height: 9.4, light0: LIGHT.WARM },
  { name: 'L3', heads: [[0, 4.45, 0]], light: { I: 88, R: 24 }, halo: 0.9, height: 5.35, light0: LIGHT.WARM },
  { name: 'L7', heads: [[0, 3.88, 0]], light: { I: 80, R: 23 }, halo: 0.75, height: 4.5, light0: LIGHT.WARM },
  { name: 'L8', heads: [[0, 4.47, 0]], light: { I: 82, R: 23 }, halo: 0.8, height: 4.75, light0: LIGHT.WARM },
  {
    name: 'L8c',
    heads: [[0, 7.15, 0], [0.78, 6.55, 0], [-0.78, 6.55, 0], [0, 6.55, 0.78], [0, 6.55, -0.78]],
    light: { I: 32, R: 27 },
    halo: 0.75,
    height: 7.45,
    light0: LIGHT.WARM,
  },
  { name: 'L9', heads: [[0, -0.52, 1.42]], light: { I: 118, R: 31 }, halo: 0.85, height: 0.4, light0: LIGHT.WARM, wall: true },
  { name: 'L10', heads: [[0, -0.34, 0]], light: { I: 158, R: 36 }, halo: 0.75, height: 0.1, light0: LIGHT.SODIUM, hung: true },
  { name: 'L11', heads: [[0, 9.92, 2.05]], light: { I: 310, R: 48 }, halo: 0.8, height: 10.2, light0: LIGHT.NEUTRAL },
  { name: 'L11d', heads: [[0, 9.92, 2.05], [0, 9.92, -2.05]], light: { I: 170, R: 48 }, halo: 0.8, height: 10.2, light0: LIGHT.NEUTRAL },
  { name: 'L12', heads: [[0, 9.45, 1.85]], light: { I: 298, R: 48 }, halo: 0.8, height: 10.6, light0: LIGHT.SODIUM },
  { name: 'L13', heads: [[0, 8.62, 1.55]], light: { I: 278, R: 47 }, halo: 0.85, height: 9.1, light0: LIGHT.SODIUM },
  { name: 'flood', heads: [[0, -0.14, 0.27]], light: { I: 54, R: 9 }, halo: 0.45, height: 0.15, light0: LIGHT.NEUTRAL, wall: true },
  { name: 'anchor', heads: [], light: { I: 0, R: 0 }, halo: 0, height: 0.2, light0: LIGHT.WARM, wall: true },
  { name: 'wirepole', heads: [], light: { I: 0, R: 0 }, halo: 0, height: 10.6, light0: LIGHT.WARM },
  // (its light [E]: that of the low garden lanterns)
  { name: 'ML9', heads: [[0, 4.28, 0]], light: { I: 86, R: 24 }, halo: 0.6, height: 4.45, light0: LIGHT.NEUTRAL },
];

/** Height of the mounting point of a wall bracket above the pavement (globe at about 6.7 m, street.md 6.2: 6.5-8). */
export const WALL_MOUNT_HEIGHT = 7.25;
/** Height of a wall flood over a door. */
export const FLOOD_HEIGHT = 3.4;
/** Height of the light of a cable pendant above the roadway (street.md 6.2 L10: 8-9.5). */
export const CABLE_LAMP_HEIGHT = 8.7;
/** Cable anchors on the facades (street.md 6.2: 9-11), metres above the pavement. */
export const CABLE_ANCHOR = Object.freeze([9.3, 10.6]);
/** Sag of a lamp cable, share of its span (street.md 6.2: 3-4 %). */
export const CABLE_SAG = 0.035;

/**
 * World position of head `h` of a lamp placed at `(x, y, z)` turned to compass bearing `yaw` (radians): the
 * rotation about +Y that takes model +Z to `(sin yaw, 0, -cos yaw)` (and model +X to `(-cos yaw, 0, -sin yaw)`),
 * i.e. three.js `makeRotationY(PI - yaw)`.
 * @param {number} type @param {number} h head index
 * @param {number} x @param {number} y @param {number} z @param {number} yaw
 * @param {number[]} [out]
 * @returns {number[]} `[x, y, z]`
 */
export function headWorld(type, h, x, y, z, yaw, out = [0, 0, 0]) {
  const p = TYPES[type].heads[h];
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out[0] = x - p[0] * c + p[2] * s;
  out[1] = y + p[1];
  out[2] = z - p[0] * s - p[2] * c;
  return out;
}

/** sRGB hex to linear [r, g, b]. */
export function linearRgb(hex) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}

/** Linear colours of the light groups. */
export const LIGHT_RGB = Object.freeze(LIGHT_HEX.map(linearRgb));

/**
 * Linear colours of the light on what it falls on. The eye (and a camera) sets its white by the light of the street:
 * the lamp itself is orange, the paving under it a warm brown. On the ground under street lamps photographs show red
 * to blue about 5 : 1 (street.md 6.4), the bare lamp colour of sodium gives 10 : 1 and an orange sheet. The luminance
 * is that of `LIGHT_RGB`.
 */
export const LIGHT_SURFACE_RGB = Object.freeze([LIGHT_RGB[0], Object.freeze([0.9, 0.468, 0.165]), LIGHT_RGB[2]]);

/**
 * Instance layout of a lamp record (worker output, batch input), 8 floats:
 * `x, y, z` world position of the origin, `yaw` compass radians, `type`, `light` colour group,
 * `on` the value of `uLampsOn` at which this street switches on (0..1), `flags` (FLAG bits + seed in the fraction).
 */
export const LAMP_STRIDE = 8;

/** Bits of the lamp flags (integer part). */
export const FLAG = Object.freeze({ DEAD: 1, FLICKER: 2 });

/**
 * Light record (one per head), 8 floats: `x, y, z` of the source, `R` pool radius, `I` intensity,
 * `light` colour group, `on` switching threshold, `flags`. Followed in a separate array by `RAYS` bytes per light:
 * the free distance in each direction (ray k points at compass bearing `k / RAYS * 360°`) as a share of `R`.
 */
export const LIGHT_STRIDE = 8;
export const RAYS = 32;

/** Wire span record (wires system input), 8 floats: `x0, y0, z0, x1, y1, z1, sag (m), kind` (see wires/build.js). */
export const SPAN_STRIDE = 8;
