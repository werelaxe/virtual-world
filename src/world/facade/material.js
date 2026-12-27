/**
 * Facade shading: a shader extension on the building material (`applyFacadeMaterial(material, ctx)`).
 *
 * It shades the surfaces written by the facade builders (codes 0, 2, 3 and 16..63 of `aSurf.x`, documented in
 * writer.js) and the plain roof of code 1; the roof system stacks its own extension for codes 64..127 after it.
 *
 * What it draws (docs/style/architecture.md 2.6, 5; docs/style/life.md 10.5):
 * - wall finishes by `MAT_*`: uneven painted plaster with streaks under ledges and damp at the foot, banded and
 *   block rustication, rock-faced stone, facing brick and silicate brick, concrete panels with their joints,
 *   the patched yellow of courtyards, stained firewalls;
 * - windows, by one function for all levels of detail: frame and glazing bars of the pattern of the house
 *   (T-shaped, small panes, fine upper panes, white plastic replacements chosen per window), glass that mirrors
 *   the street and the sky over it, every pane at its own angle, before a room one looks into: a flat with its
 *   curtains, a shop with the interior of its trade (interior.js, trades.js). After dark the rooms are lit: each
 *   window has its own seeded state
 *   (warm, neutral or cold lamp, tinted curtains, the flicker of a television, never lit), stair windows burn
 *   all night, shop windows by the hours of their trade (hours.js), offices in office hours. The share of lit windows follows `uWindowLight`;
 * - at the flat and mid levels the dressing of a window (band, sandrik, pediment, sill) is painted where the
 *   relief level builds it;
 * - plaster ornament patterns (dentils, mouldings, balusters, flutes), granite, cast-iron railings and gates cut
 *   out of quads, panelled doors, plank and iron gates, the arched heads of openings.
 *
 * - near by (up to about 25 m) the relief and grain of the plaster, joints with depth, dirt, repairs, flaking, cracks, plinth
 *   slabs with vents and the cable boxes of the yards (wear.js); windows with their second frame, a leaf ajar here and there.
 *
 * How much of what lies behind the glass and of the wear on the walls is compiled is the define `FAC_DETAIL`
 * (0 none, 1 simple, 2 everything), the setting `facade.detail`: `setFacadeDetail(material, name)`.
 *
 * - up to some 25 m the grain of real plaster, stone and brick from the photo textures (render/phototex.js, facPhoto
 *   below): relative colour, tilt of the normal, roughness; where they are present the procedural grain steps back.
 *
 * Wet weather (`uWetness`) darkens the walls and makes them glossier.
 */
import { MeshDepthMaterial, RGBADepthPacking } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { MODERN_HEADER, MODERN_SHEET } from './modern/glsl.js';
import { INTERIOR_GLSL, PANE_GLSL } from './interior.js';
import { SHOP_UNIFORMS, DOOR_SHEET } from './hours.js';
import { WEAR_GLSL } from './wear.js';
import { PHOTO, PHOTO_UNIFORMS } from '../../render/phototex.js';

export const FACADE_EXT_ID = 'vw-facade';

/**
 * Uniforms of the facade shading driven by the buildings layer every frame (src/world/layers/buildings.js):
 * `uFacFlood` 0..1, the architectural lighting of the parade fronts (life.md 10.1: on at a sun of −3°, off at 01:00);
 * `uFacFloodNeva` 0..1, the same on the Neva fronts (flag 128), which stay lit to sunrise in the navigation season;
 * `uFacNights`, the night clock in days (layers/buildings.js `nightClock`: day of the year + hours from noon / 24),
 * so that the flats that light up are not the same every night (life.md 10.5: the state of a window is seeded with
 * the day of the year); `uFacOffice` 0..0.85, the share of lit windows in buildings that keep office hours (bit 128 of
 * `aWin.y`, layers/buildings.js `officeLight`), and `uFacCleaner`, -1 or 0..1 from 19:00 to 21:00, the floor the
 * cleaner is on.
 */
export const FACADE_UNIFORMS = {
  uFacFlood: { value: 0 },
  uFacFloodNeva: { value: 0 },
  uFacNights: { value: 172 },
  uFacOffice: { value: 0 },
  uFacCleaner: { value: -1 },
};

/** Values of the setting `facade.detail` and of the define `FAC_DETAIL` they compile. */
export const FACADE_DETAIL = Object.freeze({ off: 0, simple: 1, full: 2 });

/**
 * Compile a facade material with more or less of the rooms behind the glass and of the wear of the walls. The code left
 * out is not in the program at all (a graphics driver may run both sides of a branch).
 * @param {import('three').Material} material a material `applyFacadeMaterial` was called on
 * @param {'off'|'simple'|'full'} name
 * @returns {boolean} whether the program changes
 */
export function setFacadeDetail(material, name) {
  const v = FACADE_DETAIL[name] === undefined ? FACADE_DETAIL.full : FACADE_DETAIL[name];
  if (!material.defines) material.defines = {};
  if (material.defines.FAC_DETAIL === v) return false;
  material.defines.FAC_DETAIL = v;
  material.needsUpdate = true;
  return true;
}

const VERTEX_HEADER = /* glsl */ `
attribute vec4 aSurf;
attribute float aSeed;
attribute vec4 aTrim;
attribute vec4 aCell;
attribute vec4 aWin;
varying vec2 vFacUv;
flat varying vec4 vFacSurf;
flat varying float vFacSeed;
flat varying vec4 vFacTrim;
flat varying vec4 vFacCell;
flat varying vec4 vFacWin;
varying vec3 vFacWPos;`;

const VERTEX_BEGIN = /* glsl */ `
vFacUv = uv;
vFacSurf = aSurf;
vFacSeed = aSeed;
vFacTrim = aTrim;
vFacCell = aCell;
vFacWin = aWin;`;

const VERTEX_PROJECT = /* glsl */ `
#ifdef USE_BATCHING
vFacWPos = (modelMatrix * batchingMatrix * vec4(transformed, 1.0)).xyz; // mid tiles: facade/midBatch.js
#else
vFacWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`;

const FRAGMENT_HEADER = /* glsl */ `
#ifndef FAC_DETAIL
#define FAC_DETAIL 2
#endif
uniform float uNight;
uniform float uWindowLight;
uniform float uFacFlood;
uniform float uFacFloodNeva;
uniform float uFacNights;
uniform float uFacOffice;
uniform float uFacCleaner;
uniform float uWetness;
uniform float uSnow;
uniform float uTime;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uAmbientGround;
uniform vec3 uAmbientSky;
uniform float uAmbientIntensity;
uniform vec3 uLightDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
varying vec2 vFacUv;
flat varying vec4 vFacSurf;
flat varying float vFacSeed;
flat varying vec4 vFacTrim;
flat varying vec4 vFacCell;
flat varying vec4 vFacWin;
varying vec3 vFacWPos;
#include <vw_noise>
#include <vw_photo>
// the photograph on this fragment (facPhoto) and how much of it there is, 0..1; the tilt of the normal in the world
VwPhoto facPh = VwPhoto(vec3(1.0), 1.0, vec2(0.0), 0.0);
float facPk = 0.0;
vec3 facTilt = vec3(0.0);
// scale of the environment (sky) reflection of three.js on this fragment, set by facWindow on glass
float facEnvK = 1.0;
// set by the caller of facWindow: an office window (lit class 4) on the floor the cleaner is on (uFacCleaner)
bool facClean = false;
// set by the caller of facWindow for a shop (lit class 2): the trade (trades.js, -1 unknown), the number of the tenant
// 0..1 and the place of this window in the tenant's row
int facTrade = -1;
float facTenant = 0.0;
float facNth = 0.0;
// a number of the building, for the houses its panes mirror (interior.js facStreet)
float facSide = 0.0;
// 1 on a first-class street (its fronts are floodlit): the shops keep open longer (hours.js)
float facFirst = 0.0;
#define FAC_FLOOD_GAIN 0.45
// Lamp light inside a lit room: of a flat after dark, of a shop after dark and by day (a white thing in it, as a share
// of the light of a white wall in the sun, about 1). In photographs of
// the city at night a lit pane reads 120-190 of 255 beside a road of 80-115 under the lamps: a room keeps the colour of
// its lamp (life.md 10.5), only the bulbs themselves burn. The night exposure is about 1.7.
#define FAC_ROOM_NIGHT 0.36
// A shop window is the brightest thing of the street after the lamps: in photographs three times the lamp-lit wall
// beside it and seven times the road (Grivtsova Lane, winter evening). hours.js says when it burns.
#define FAC_SHOP_NIGHT 1.05
#define FAC_SHOP_DAY 0.24

${PANE_GLSL}float facDither(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
vec3 facSky(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uSkyHorizon, uSkyZenith, pow(up, 0.55));
  // below the horizon and just above it a window mirrors the houses across the street
  vec3 city = uAmbientGround * 0.5 + uSkyHorizon * 0.1;
  return mix(city, c, smoothstep(-0.02, 0.22, d.y));
}
${MODERN_HEADER}
${WEAR_GLSL}
// ------------------------------------------------------------------------------------------------- photo textures
// Which photograph lies on a surface (code and finish as in writer.js), how it is cut and how strong it is. m: metres
// along and up, dx, dy: their derivatives. Sets facPh and facPk; both stay neutral where there is no fitting photograph.
void facPhoto(int code, int mat, vec3 base, vec2 m, vec2 dx, vec2 dy, float seed, float cond, float y, bool lies) {
  float k = facPk;
  facPk = 0.0;
  int layer = -1;
  float amt = 1.0;
  float tilt = 1.0;
  bool wide = false; // no joints: two samples in patches
  vec2 cut = vec2(0.0);
  float red = base.r / max(base.g, 0.004);
  // (a house in one piece: every house has its own cut)
  vec2 p = m + vec2(mod(seed, 61.0) * 0.37, mod(seed, 47.0) * 0.29);
  if (code == 19) {
    if (vFacCell.x < 0.5) {
      // slabs as facSlab draws them, each cut from another place of the rock
      bool lime = step(0.93 * base.r, base.g) * step(base.b, 0.87 * base.r) > 0.5;
      layer = lime ? ${PHOTO.limestone} : red > 1.12 ? ${PHOTO.graniteRed} : ${PHOTO.graniteGrey};
      float top = vFacCell.y * 0.02;
      float row = top > 0.62 && y > 0.52 * top ? 1.0 : 0.0;
      cut = lies ? vec2(0.31, 0.77) : vwHash22(vec2(floor(m.x / 1.25 + seed * 0.13 + 0.45 * row), row) + 3.5);
    } else {
      layer = ${PHOTO.plasterRough};
      wide = true;
    }
  } else if (code == 18) {
    layer = ${PHOTO.plaster};
    amt = 0.7;
  } else if (code == 2) {
    layer = ${PHOTO.plasterRough};
  } else if (mat == 4 || mat == 5) {
    // our courses are 77 mm high, those of the photograph 78.6: the same rows near and far
    layer = ${PHOTO.brick};
    p = m * 1.02041 + vec2(floor(mod(seed, 31.0)) * 0.61, 0.0069);
    dx *= 1.02041;
    dy *= 1.02041;
  } else if (mat == 3) {
    float row = floor(m.y / 0.5);
    cut = vwHash22(vec2(floor(m.x / 1.05 + 0.5 * mod(row, 2.0)), row) + 1.5);
    layer = red > 1.35 ? ${PHOTO.graniteRed} : ${PHOTO.graniteGrey};
    amt = 0.8;
    tilt = 1.6;
  } else if (mat == 8 || mat == 15 || mat == 16 || mat == 18) {
    layer = ${PHOTO.asphaltFine};
    amt = 0.6;
    wide = true;
  } else if (mat == 20) {
    layer = ${PHOTO.limestone};
    wide = true;
  } else if (mat == 23) {
    layer = ${PHOTO.graniteGrey};
    amt = 0.7;
    tilt = 0.0; // polished
  } else if (mat == 9) {
    layer = ${PHOTO.plasterRough};
    amt = 0.6;
  } else if (mat < 3 || mat == 6 || mat == 12 || mat == 13 || mat == 14 || mat == 22) {
    // painted plaster: trowelled smooth on a kept front, coarse and weathered on a tired one and in the yards
    layer = cond > 0.6 || mat > 2 ? ${PHOTO.plasterRough} : ${PHOTO.plaster};
    // (a kept front less: from across the street its trowelling must not read as dirt)
    amt = mat > 2 || cond > 0.6 ? 0.85 : 0.55;
    tilt = mat > 2 || cond > 0.6 ? 0.8 : 0.7;
    wide = true;
  }
  if (layer < 0) return;
  facPk = k;
  if (wide) facPh = vwPhotoSpread(layer, p, dx, dy, k);
  else facPh = vwPhoto(layer, p, dx, dy, vec2(1.0, 0.0), cut, k);
  if (layer == ${PHOTO.brick}) {
    // the mortar of the photograph is pale beside its red bricks; on brick of another colour only its light and shade
    facPh.col = mix(vec3(1.0 + 0.4 * (facPh.lum - 1.0)), facPh.col, smoothstep(1.3, 2.0, red));
  } else facPh.col = mix(vec3(1.0), facPh.col, amt);
  facPh.tilt *= tilt;
}
// ---------------------------------------------------------------------------------------------- wall finishes
// m: metres along the wall and up; returns the colour, sets the roughness.
vec3 facWall(int mat, vec3 base, vec2 m, vec3 wp, float seed, float cond, float px, out float rough) {
  if (mat >= 16) return modWall(mat, base, m, wp, seed, cond, px, rough) * facPh.col;
  rough = 0.92;
  vec3 c = base;
  float far = clamp(px * 6.0 - 0.3, 0.0, 1.0); // 1 where a decimetre is under a pixel
  float blot = vwNoise2(m * vec2(0.23, 0.31) + seed * 3.7);
  float fine = vwNoise2(m * vec2(2.1, 2.9) + seed);
  float streak = facStreak(m, seed, px);
  float foot = 1.0 - smoothstep(0.1, 1.6, wp.y);
  if (mat == 4 || mat == 5 || mat == 9) {
    // brick: 65 mm courses (88 mm for silicate), stretcher bond
    float ch = mat == 9 ? 0.1 : 0.077;
    float bl = 0.26;
    float row = floor(m.y / ch);
    vec2 q = vec2(m.x / bl + 0.5 * mod(row, 2.0), m.y / ch);
    vec2 f = fract(q);
    float jx = facLine(min(f.x, 1.0 - f.x) * bl, 0.006, px);
    float jy = facLine(min(f.y, 1.0 - f.y) * ch, 0.006, px);
    float joint = max(jx, jy) * (1.0 - far);
    float tone = vwHash12(floor(q) + seed);
    c *= mix(1.0, 0.82 + 0.34 * tone, 1.0 - far);
    vec3 mortar = mat == 9 ? base * 0.78 : mix(base, vec3(0.48, 0.45, 0.39), 0.75);
    c = mix(c, mortar, joint * 0.85);
    c = mix(c, mortar, far * 0.16);
    // near by the bricks and the mortar of the photograph instead
    if (mat != 9) c = mix(c, mix(base, mortar, 0.16) * facPh.col, facPk);
    if (mat == 5) c *= 1.0 - 0.12 * step(0.75, fract(m.y / 1.3));
    c *= 0.93 + 0.12 * blot - 0.12 * cond * streak * streak;
#if FAC_DETAIL > 0
    c = facSooted(c, facSoot(m, seed, px), 0.6 * facSootAmp(cond, 0.0, facFirst));
#endif
    if (mat == 9) c = facBrickNear(c, f, vec2(bl, ch), m, floor(q) + seed, px, cond) * facPh.col;
    else if (facPk < 1.0) c = mix(facBrickNear(c, f, vec2(bl, ch), m, floor(q) + seed, px, cond), c, facPk);
    rough = 0.95;
  } else if (mat == 8) {
    // concrete panels 3.2 x 2.8 m with dark joints
    vec2 q = vec2(m.x / 3.2, m.y / 2.8);
    vec2 f = fract(q);
    float joint = max(facLine(min(f.x, 1.0 - f.x) * 3.2, 0.02, px), facLine(min(f.y, 1.0 - f.y) * 2.8, 0.02, px));
    c *= 0.93 + 0.1 * vwHash12(floor(q) + seed) + 0.05 * fine * (1.0 - far);
    c = mix(c, vec3(0.16, 0.16, 0.15), joint * 0.8);
    c *= (1.0 - 0.2 * cond * streak * streak) * facPh.col;
  } else if (mat == 10) {
    // curtain wall: handled as glass by the caller
    c = base;
  } else if (mat == 11) {
    float rib = abs(fract(m.x / 0.2) - 0.5);
    c *= 0.9 + 0.2 * smoothstep(0.1, 0.4, rib) * (1.0 - far);
    rough = 0.55;
  } else {
    // painted plaster in its variants
    float amp = mat == 12 ? 1.5 : mat == 13 ? 2.0 : mat == 14 ? 1.3 : 1.0;
    c *= 1.0 + amp * (0.11 * (blot - 0.5) + 0.035 * (fine - 0.5) * (1.0 - far));
    // dirt washed down the wall, heavier on tired fronts
    // (in stretches: between them the wall is clean, or a tired yard wall reads as an even curtain of stripes)
    c *= 1.0 - (0.05 + 0.16 * cond) * amp * smoothstep(0.45, 0.95, streak) * mix(0.2, 1.1, smoothstep(0.3, 0.75, blot));
#if FAC_DETAIL > 0
    // the soot of a whole front and the paths the rain washes in it, repairs in another tone (wear.js; architecture.md 2.8)
    float yardK = mat >= 12 && mat <= 14 ? 1.0 : 0.0;
    if (mat != 7) {
      c = facSooted(c, facSoot(m, seed, px), facSootAmp(cond, yardK, facFirst) * (mat == 3 || mat == 6 || mat == 15 ? 0.7 : 1.0));
      if (mat != 3 && mat != 14) c = facRepair(c, m, seed, max(cond, 0.75 * yardK) * (1.0 - 0.5 * facFirst), px);
    }
#endif
    if (mat == 12 || mat == 13) {
      // patches of newer and older paint
      float pch = vwNoise2(m * vec2(0.11, 0.16) + seed * 9.1);
      c = mix(c, c * vec3(1.08, 1.03, 0.9), smoothstep(0.62, 0.7, pch) * 0.6);
      c = mix(c, vec3(dot(c, vec3(0.33))) * 0.85, (1.0 - smoothstep(0.2, 0.3, pch)) * (mat == 13 ? 0.55 : 0.3));
    }
    // a carriage passage: a dark tunnel lit only from its two ends (no sky, no sun inside), worn and sooty
    if (mat == 14) c = mix(c, vec3(dot(c, vec3(0.33))), 0.4) * 0.62 * mix(0.72, 1.0, smoothstep(1.5, 1.56, wp.y));
    if (mat == 1 || mat == 2) {
      // rustication: grooves every 0.42 m, bevelled; blocks staggered for the block kind
      float gh = 0.42;
      float fy = fract(m.y / gh);
      float g = facGroove((fy > 0.5 ? fy - 1.0 : fy) * gh, 0.022, px);
      float row = floor(m.y / gh);
      float bn = 0.0;
      if (mat == 2) {
        float bx = m.x / 0.95 + 0.5 * mod(row, 2.0);
        float fx = fract(bx);
        bn = floor(bx);
        g = min(g, facGroove((fx > 0.5 ? fx - 1.0 : fx) * 0.95 * (facSunU < 0.0 ? -1.0 : 1.0), 0.018, px));
      }
      // every block or course took the paint a little differently; soot stays in the joints
      c *= 1.0 + (mat == 2 ? 0.07 : 0.035) * (vwHash12(vec2(bn + 0.5, row + seed)) - 0.5) * (1.0 - far);
      c *= 1.0 - (1.0 - g) * (1.0 - far * 0.7);
    } else if (mat == 3 || mat == 15) {
      // rock-faced stone: rough blocks
      float gh = 0.5;
      float row = floor(m.y / gh);
      vec2 q = vec2(m.x / 1.05 + 0.5 * mod(row, 2.0), m.y / gh);
      vec2 f = fract(q);
      float g = max(facLine(min(f.x, 1.0 - f.x) * 1.05, 0.02, px), facLine(min(f.y, 1.0 - f.y) * gh, 0.02, px));
      float rock = vwNoise2(m * 9.0 + seed) * 0.6 + vwNoise2(m * 23.0) * 0.4;
      c *= (0.86 + 0.2 * vwHash12(floor(q) + seed)) * (1.0 + (mat == 3 ? 0.3 : 0.1) * (rock - 0.5) * (1.0 - far) * (1.0 - 0.6 * facPk));
      c *= 1.0 - 0.45 * g * (1.0 - far * 0.7);
      rough = 0.85;
    } else if (mat == 6) {
      c *= 0.95 + 0.1 * vwNoise2(m * 40.0) * (1.0 - far);
    } else if (mat == 7) {
      vec2 f = fract(m / 0.15);
      float g = max(facLine(min(f.x, 1.0 - f.x) * 0.15, 0.004, px), facLine(min(f.y, 1.0 - f.y) * 0.15, 0.004, px));
      c *= 1.0 - 0.3 * g * (1.0 - far);
      rough = 0.3;
    }
    // damp and splashes at the foot of the wall
    c *= 1.0 - foot * (0.1 + 0.14 * cond) * (0.6 + 0.8 * fine);
    if (mat != 7 && mat != 3 && mat != 15 && mat != 6) c = facFlake(c, m, wp.y, seed, cond, px, mat >= 12 && mat <= 14 ? 1.0 : 0.0);
    if (mat != 7) c = facPlasterNear(c, m, wp.y, seed, cond, px, mat == 3 || mat == 15 || mat == 6 ? 1.0 : 0.0, mat >= 12 && mat <= 14 ? 1.0 : 0.0) * facPh.col;
  }
  return c;
}

// --------------------------------------------------------------------------------------------------- windows
vec3 facFrameCol(int idx) {
  if (idx == 1) return vec3(0.11, 0.05, 0.025);
  if (idx == 2) return vec3(0.07, 0.04, 0.024);
  if (idx == 3) return vec3(0.03, 0.07, 0.045);
  return vec3(0.82, 0.81, 0.76);
}
// Things on the inner sill of a flat's window, seen against the room (life.md 10.5): pot plants in a quarter of the
// windows, a cat in one in sixty. p: metres from the lower left corner of the opening; k: a random number of the
// window. Returns how much of the room they hide (0..1) and their colour; a few pixels wide they give their average,
// so nothing shimmers.
float facSill(vec2 p, vec2 size, float k, float px, out vec3 col) {
  col = vec3(0.02, 0.032, 0.016);
  if (k >= 0.25 && k < 0.9833) return 0.0;
  float pr = max(px, 1e-4);
  float far = smoothstep(0.02, 0.06, pr);
  if (k >= 0.25) {
    // a cat sitting on the sill, side on: body, head and two ears
    col = vec3(0.012, 0.011, 0.01);
    float dir = fract(k * 517.0) < 0.5 ? -1.0 : 1.0;
    float cx = size.x * (0.3 + 0.4 * fract(k * 211.0));
    vec2 b = (p - vec2(cx, 0.12)) / vec2(0.15, 0.12);
    float dB = (length(b) - 1.0) * 0.12;
    vec2 hc = vec2(cx + 0.09 * dir, 0.27);
    float dH = length(p - hc) - 0.065;
    float ey = p.y - (hc.y + 0.035);
    float dE = 1.0;
    for (int s = 0; s < 2; s++) {
      float ex = hc.x + (s == 0 ? -0.035 : 0.035);
      dE = min(dE, max(max(-ey, ey - 0.06), abs(p.x - ex) - (0.06 - ey) * 0.45));
    }
    float cat = 1.0 - smoothstep(-pr, pr, min(min(dB, dH), dE));
    return mix(cat, 0.12 * step(p.y, 0.34) * step(abs(p.x - cx), 0.2), far);
  }
  // one to three pots along the sill, leaves over each
  float n = 1.0 + floor(fract(k * 13.7) * 2.99);
  float slot = size.x / n;
  float i = floor(p.x / slot);
  float cx = (i + 0.5) * slot + (fract(k * 29.3 + i * 0.37) - 0.5) * slot * 0.35;
  float r = 0.06 + 0.05 * fract(k * 7.9 + i * 0.61);
  float x = p.x - cx;
  float dP = max(abs(x) - (0.8 * r + 0.25 * p.y), p.y - 0.13);
  float hgt = 0.16 + 0.3 * fract(k * 41.1 + i * 0.73);
  vec2 rad = vec2(r * (1.6 + 0.8 * fract(k * 3.1 + i)), hgt * 0.55);
  vec2 d = vec2(x, p.y - 0.12 - 0.75 * rad.y) / rad;
  // leaves poke out of the crown (a smooth ball over a pot read as a head)
  float ang = atan(d.y, d.x);
  float leaf = 0.45 * pow(abs(sin(ang * (2.5 + 2.0 * fract(k * 5.7 + i)) + k * 40.0 + i)), 6.0) * smoothstep(-0.3, 0.4, d.y);
  float lump = 0.4 * (vwNoise2(p * 30.0 + k * 50.0 + i * 3.1) - 0.5);
  float dL = (length(d) + lump - 1.0 - leaf) * min(rad.x, rad.y);
  float plant = 1.0 - smoothstep(-pr, pr, min(dP, dL));
  col = mix(vec3(0.02, 0.032, 0.016), vec3(0.06, 0.035, 0.025), step(dP, 0.0));
  return mix(plant, 0.3 * step(p.y, 0.12 + 2.0 * rad.y) * step(abs(x), rad.x), far);
}
// 1 inside an opening with an arched head. p: metres from the lower left corner of its bounding box.
float facArch(vec2 p, vec2 size, int shape, float rise, float px) {
  if (shape == 0 || rise < 0.02) return 1.0;
  float y = p.y - (size.y - rise);
  if (y < 0.0) return 1.0;
  float x = p.x - 0.5 * size.x;
  float d;
  if (shape == 2) {
    vec2 e = vec2(x / (0.5 * size.x), y / rise);
    d = (1.0 - length(e)) * min(0.5 * size.x, rise);
  } else {
    float rc = (0.25 * size.x * size.x + rise * rise) / (2.0 * rise);
    d = rc - length(vec2(x, y - (rise - rc)));
  }
  return smoothstep(-0.5 * px, 0.5 * px, d);
}
// Frame and glazing bars: 1 on wood, 0 on glass. p in metres, size of the opening in metres.
float facBars(vec2 p, vec2 size, int glz, float px) {
  float edge = min(min(p.x, size.x - p.x), min(p.y, size.y - p.y));
  float fw = glz == 3 ? 0.07 : glz == 4 ? 0.045 : 0.055;
  float f = 1.0 - smoothstep(fw - 0.5 * px, fw + 0.5 * px, edge);
  float cx = abs(p.x - 0.5 * size.x);
  if (glz == 0 || glz == 2) {
    float ty = size.y * (size.y > 1.7 ? 0.7 : 1.5);
    f = max(f, facLine(abs(p.y - ty), 0.03, px));
    f = max(f, facLine(cx, 0.028, px) * step(p.y, ty));
    // a low window (courtyards, Soviet houses) has a fortochka in its left leaf instead of a transom
    if (glz == 0 && size.y <= 1.75) f = max(f, facLine(abs(p.y - size.y * 0.68), 0.026, px) * step(p.x, 0.5 * size.x));
    if (glz == 2 && p.y > ty) {
      vec2 g = vec2(p.x / (size.x / 4.0), (p.y - ty) / max(0.2, (size.y - ty) / 2.0));
      vec2 gf = abs(fract(g) - 0.5);
      f = max(f, max(facLine((0.5 - gf.x) * size.x / 4.0, 0.012, px), facLine((0.5 - gf.y) * 0.25, 0.012, px)));
    }
  } else if (glz == 1 || glz == 6) {
    float rows = max(2.0, floor(size.y / 0.55 + 0.5));
    float gy = abs(fract(p.y / (size.y / rows)) - 0.5);
    f = max(f, facLine(cx, 0.022, px));
    f = max(f, facLine((0.5 - gy) * size.y / rows, 0.016, px));
  } else if (glz == 3) {
    f = max(f, facLine(abs(p.x - size.x * (size.x > 1.5 ? 0.36 : 0.5)), 0.04, px));
  } else if (glz == 4) {
    // plate glass: a transom light over the door height, mullions about every 2 m on a wide front
    float ty = max(size.y * 0.74, size.y - 0.75);
    f = max(f, facLine(abs(p.y - ty), 0.035, px) * step(1.9, size.y));
    float nm = floor(size.x / 2.0);
    if (nm >= 1.0) {
      float pw = size.x / (nm + 1.0);
      float mx = abs(fract(p.x / pw + 0.5) - 0.5) * pw;
      f = max(f, facLine(mx, 0.032, px) * step(0.5 * pw, p.x) * step(p.x, size.x - 0.5 * pw));
    }
  } else if (glz == 5) {
    f = max(f, facLine(abs(cx - size.x * 0.22), 0.03, px));
    f = max(f, facLine(abs(p.y - size.y * 0.68), 0.026, px) * step(p.x, 0.28 * size.x));
  } else {
    vec2 g = abs(fract(p / 0.42) - 0.5);
    f = max(f, max(facLine((0.5 - g.x) * 0.42, 0.012, px), facLine((0.5 - g.y) * 0.42, 0.012, px)));
  }
  return clamp(f, 0.0, 1.0);
}
${INTERIOR_GLSL}
// The whole window. q: 0..1 in the opening, size metres, h: three random numbers of this window.
// Returns the surface colour (frame, and what hangs or stands right behind the glass, in the light of the street);
// emis receives the light that comes out of the room and the mirrored street, gloss the amount of glass.
vec3 facWindow(vec2 q, vec2 size, int glz, int frameIdx, int lit, vec3 h, vec3 wallCol, vec3 V, vec3 N, float px, out vec3 emis, out float gloss) {
  vec2 p = q * size;
  // plastic replacements, window by window, in the share of this building (modern/glsl.js)
  bool plastic = glz == 3 || ((glz < 3 || glz == 5) && h.z < facPlasticShare() && lit != 1 && facKeepJoinery == 0);
  int g = plastic ? 3 : glz;
  vec3 frameCol = plastic ? vec3(0.86, 0.87, 0.86) : glz == 4 ? vec3(0.05, 0.045, 0.04) : glz == 7 ? vec3(0.06, 0.07, 0.07) : facFrameCol(frameIdx);
  int trade = facTrade;
  float ten = facTenant;
  float nth = facNth;
  if (lit == 2) {
    if (trade < 0) {
      // no tenant in the data of this window (the far levels): the mix of trades of street.md 4.3
      ten = h.y;
      nth = floor(h.x * 4.0);
      float w = fract(h.y * 13.7 + 0.1);
      trade = w < 0.22 ? 6 : w < 0.34 ? 1 : w < 0.42 ? 10 : w < 0.54 ? 9 : w < 0.62 ? 5 : w < 0.7 ? 3 : w < 0.76 ? 4 : w < 0.86 ? 2 : w < 0.94 ? 0 : 8;
    }
    float fk = fract(ten * 47.3 + 0.13);
    if (glz == 4) frameCol = fk < 0.5 ? vec3(0.05, 0.045, 0.04) : fk < 0.7 ? vec3(0.8, 0.8, 0.78) : fk < 0.84 ? vec3(0.17, 0.09, 0.045) : fk < 0.93 ? vec3(0.035, 0.08, 0.06) : vec3(0.2, 0.2, 0.2);
  }
  float bars = facBars(p, size, g, px);
  vec2 pane = g == 7 ? modPaneState(p, h) : vec2(0.0);
  // near by: the frame stands out of the glass by some centimetres. shadeB: its shadow on what is behind the glass and
  // the edge of its profile that catches the light
  float shadeB = 0.0;
#if FAC_DETAIL > 0
  float kb = g == 7 ? 0.0 : 1.0 - smoothstep(0.012, 0.028, px);
  if (kb > 0.0) {
    float b2 = facBars(clamp(p + vec2(facSunU < 0.0 ? -0.016 : 0.016, 0.022), vec2(0.0), size), size, g, px);
    shadeB = kb * (1.0 - bars) * b2;
    // paint gone grey, darker where the wood is in the shade of its own profile
    frameCol *= 1.0 - kb * (0.26 * b2 * step(0.02, min(min(p.x, size.x - p.x), min(p.y, size.y - p.y))) + 0.08);
    if (!plastic && g < 3) frameCol *= 1.0 - kb * 0.22 * smoothstep(0.45, 0.85, vwNoise2(p * vec2(23.0, 9.0) + h.xy * 70.0)) * (0.4 + 0.6 * h.x);
  }
#endif
  float glass = (1.0 - bars) * (1.0 - pane.y);
  float curDay = 1.0 - clamp(uNight * 2.5, 0.0, 1.0);
  // the reveal keeps the upper edge of the glass in shadow
  float recess = 1.0 - 0.35 * smoothstep(size.y - 0.22, size.y, p.y);

  // ---- the ray of sight: metres sideways and up per metre into the room
  vec3 T = normalize(vec3(N.z, 0.0, -N.x) + vec3(1e-5, 0.0, 0.0));
  float vn = clamp(dot(V, N), 0.06, 1.0);
  vec2 k = clamp(vec2(-dot(V, T), -V.y) / vn, -14.0, 14.0);
  float dist = max(length(cameraPosition - vFacWPos), 0.3);
  float ik = 1.0 / (dist * vn);
  // daylight at the glass, as the light of a white wall there
  vec3 sky = facLightOn(N, 0.0);
  float share = clamp(uWindowLight, 0.0, 1.0);

  // ---- what is behind the glass: front lies in the light of the street, inner is light from the room
  vec4 front = vec4(0.0);
  vec3 inner = vec3(0.0);
  if (lit == 2) {
    // after dark by the opening hours of its trade (hours.js), the whole shop at once. By day the lamps are on in
    // nine of ten.
    float th = fract(ten * 43.7 + 0.31);
    float lampK = max(facShopOn(trade, ten, facFirst) * FAC_SHOP_NIGHT * (1.0 - curDay), curDay * step(th, 0.92) * FAC_SHOP_DAY);
    vec3 lamp = mix(vec3(1.0, 0.83, 0.6), vec3(0.92, 0.95, 1.0), step(0.62, fract(ten * 9.1)));
    if (trade == 6 || trade == 10 || trade == 11) lamp = vec3(1.0, 0.78, 0.5);
    if (trade == 5 || trade == 7 || trade == 14) lamp = vec3(0.92, 0.96, 1.0);
    lamp *= 0.8 + 0.4 * fract(ten * 29.3);
#if FAC_DETAIL > 0
    float far = smoothstep(0.07, 0.14, px);
#else
    float far = 1.0;
#endif
    vec3 mean = (trade == 6 || trade == 4 ? vec3(0.27, 0.19, 0.12) : trade == 8 ? vec3(0.1) : vec3(0.36, 0.34, 0.31)) * (lamp * lampK * 0.85 + sky * 0.12);
#if FAC_DETAIL > 0
    if (far < 1.0) {
      inner = facShop(p, size, k, trade, nth, ten, px, ik, -0.35, false, lamp, lampK, sky * 0.35 + vec3(0.004), front);
      // the display has spotlights of its own
      inner = mix(inner, front.rgb * lamp * lampK * mix(1.0, 0.5, curDay), front.a);
      inner = mix(inner, mean, far);
      front.a *= 1.0 - far;
    } else inner = mean;
#else
    // no room: brighter to the ceiling, where the lamps are, a darker foot
    inner = mean * (0.75 + 0.5 * q.y);
#endif
  } else {
    float day;
    float lampS;
    float bulb;
#if FAC_DETAIL > 0
    vec3 c = facRoom(p, size, k, h, px, ik, day, lampS, bulb);
#else
    // no room: a mean wall, lit more to the ceiling
    vec3 c = mix(vec3(0.34, 0.31, 0.25), vec3(0.3, 0.33, 0.33), h.x);
    day = 0.2 + 0.16 * q.y;
    lampS = 0.4 + 0.25 * q.y;
    bulb = 0.0;
#endif
    if (lit == 4) c = mix(c, vec3(0.62, 0.62, 0.6), 0.7);
    vec3 roomDay = c * sky * 0.5 * day;
    // cloth at the window, 10-15 cm behind the glass (life.md 10.5: tulle in 60 %, heavy curtains half drawn in 30 %,
    // the rest bare or with a roller blind; slat blinds belong to offices)
    float cur = 0.0;
    vec3 curCol = vec3(0.74, 0.73, 0.69);
    vec2 pc = p + k * 0.1;
    float xs = pc.x / size.x;
    float ys = pc.y / size.y;
#if FAC_DETAIL > 0
    float ff = 1.0 - smoothstep(0.012, 0.035, px); // folds
#endif
    if (lit == 0) {
      float kind = h.x;
      float d2 = fract(h.x * 17.3 + h.y * 5.7);
      if (kind < 0.6) {
        // tulle: over the whole window, parted, tied back to the sides, or a short one on the lower half
        float fold = 0.5;
#if FAC_DETAIL > 0
        if (ff > 0.0) {
          float w = 28.0 + 26.0 * fract(h.x * 91.0);
          fold += ff * 0.5 * sin(pc.x * w + 1.7 * sin(pc.x * w * 0.29 + h.y * 30.0) + 0.5 * sin(pc.y * 1.3 + h.z * 9.0));
        }
#endif
        float hang = 1.0;
        float mx = abs(xs - 0.5) * 2.0;
        if (kind > 0.5) hang = smoothstep(0.0, 0.06, mx - 0.1 - 0.35 * h.y);
        else if (kind > 0.475) {
          float tb = clamp((1.0 - ys) / 0.58, 0.0, 1.0);
          hang = smoothstep(0.0, 0.05, mx - 0.02 - (0.5 + 0.25 * h.y) * tb * tb + 0.08 * (1.0 - smoothstep(0.2, 0.42, ys)));
        }
        else if (kind > 0.33 && kind < 0.4) hang = 1.0 - smoothstep(-px, px, pc.y - size.y * (0.42 + 0.2 * h.y));
        cur = hang * (0.62 + 0.3 * fold) * (0.84 + 0.22 * fract(h.y * 11.0));
        // washed white, cream or greyed with years; the lining in the shade of the folds
        curCol = mix(vec3(0.78, 0.78, 0.76), vec3(0.72, 0.66, 0.54), step(0.6, fract(h.z * 17.0)) * 0.7) * (0.74 + 0.26 * fold);
#if FAC_DETAIL > 0
        if (ff > 0.0) curCol *= 1.0 - 0.12 * ff * vwNoise2(pc * vec2(9.0, 3.0) + h.x * 40.0);
#endif
      }
      if (d2 < 0.3) {
        // heavy curtains, half drawn
        float side = fract(h.y * 23.0);
        float gap = 0.45 + 0.35 * h.z;
        float mx = abs(xs - 0.5 + (side - 0.5) * 0.25) * 2.0;
        float dr = smoothstep(gap - 0.03, gap + 0.01, mx + 0.03 * sin(pc.y * 3.0 + h.x * 9.0));
        float hue = fract(h.z * 29.0);
        vec3 dc = hue < 0.25 ? vec3(0.42, 0.28, 0.16) : hue < 0.45 ? vec3(0.3, 0.07, 0.06) : hue < 0.62 ? vec3(0.1, 0.17, 0.12) : hue < 0.8 ? vec3(0.5, 0.45, 0.36) : vec3(0.17, 0.2, 0.28);
        float fold = 0.5;
#if FAC_DETAIL > 0
        if (ff > 0.0) fold += ff * 0.5 * sin(pc.x * 46.0 + 1.2 * sin(pc.x * 13.0 + h.x * 20.0));
#endif
        curCol = mix(curCol, dc * (0.55 + 0.6 * fold), dr);
        cur = max(cur, dr * 0.96);
      } else if (kind > 0.6 && kind < 0.68) {
        // a roller blind part of the way down
        float r = smoothstep(-px, px, pc.y - size.y * (0.35 + 0.45 * h.y));
        cur = r * 0.95;
        curCol = mix(vec3(0.6, 0.56, 0.47), vec3(0.4, 0.42, 0.4), step(0.6, h.z));
      } else if (kind >= 0.68 && kind < 0.71) {
        float sl = abs(fract(pc.y / 0.05) - 0.5);
        cur = mix(0.8, smoothstep(0.08, 0.2, sl), 1.0 - smoothstep(0.015, 0.035, px)) * 0.95 * step(1.0 - 0.9 * h.y - 0.1, ys);
        curCol = vec3(0.6, 0.59, 0.55);
      }
    } else if (lit == 4) {
      // an office: grey slat blinds half down in a third of the windows, bare glass in the rest
      float sl = abs(fract(pc.y / 0.05) - 0.5);
      cur = step(0.66, h.x) * step(1.0 - (0.3 + 0.5 * h.y), ys) * mix(0.62, 0.35 + 0.55 * smoothstep(0.1, 0.22, sl), 1.0 - smoothstep(0.015, 0.035, px));
      curCol = vec3(0.62, 0.62, 0.6);
    }
    // ---- lamps of the room
    float on = 0.0;
    vec3 lamp = vec3(1.0, 0.71, 0.36);
    float gain = 1.0;
    if (lit == 0) {
      on = step(h.y, share / 0.9) * step(0.1, h.z); // one window in ten is never lit
      float tone = fract(h.x * 13.7 + h.y * 3.1);
      // life.md 10.5: warm 55 %, neutral 20 %, cold 10 %, tinted by curtains 10 %, the blue flicker of a TV 5 %
      if (tone > 0.95) lamp = vec3(0.45, 0.6, 1.0) * (0.55 + 0.45 * vwNoise2(vec2(uTime * 2.3 + h.x * 50.0, h.y * 9.0)));
      else if (tone > 0.85) lamp = mix(vec3(1.0, 0.6, 0.45), vec3(0.86, 0.92, 0.66), step(0.9, tone)); // red or green curtains
      else if (tone > 0.75) lamp = vec3(0.8, 0.88, 1.0);
      else if (tone > 0.55) lamp = vec3(1.0, 0.89, 0.72);
    } else if (lit == 1) {
      on = step(0.02, max(share, uNight)) * step(0.12, h.z);
      // a dim bulb on each landing, yellowish or cold
      lamp = mix(vec3(0.95, 0.85, 0.6), vec3(0.78, 0.86, 1.0), step(0.6, h.x)) * 0.5;
    } else if (lit == 4) {
      // offices, schools, museums (life.md 10.5): lit in office hours, then a guard's window or two, and from 19:00 to
      // 21:00 the cleaner's floor; cold white tubes and panels, some warm
      on = max(step(h.y, uFacOffice / 0.95) * step(0.05, h.z), facClean ? step(0.3, h.z) * step(0.015, uFacOffice) : 0.0);
      lamp = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.9, 0.74), step(0.8, h.x)) * 1.05;
      // an office ceiling: a row of tubes or panels across the top of the window
      float ty = size.y - 0.12 - 0.1 * h.y;
      bulb = facLine(abs(p.y - ty), 0.018, px) * step(0.12 * size.x, p.x) * step(p.x, 0.88 * size.x) * 0.8;
      lampS = max(lampS, 0.5);
    }
    // the lamp lights the room; seen from the street a lit room is as bright as before, only now with its walls in
    // it. Curtains glow in their own colour. A lamp in a flat is a faint thing by day.
    vec3 roomL = c * lampS * 3.0 * (0.75 + 0.5 * h.z);
    float far = smoothstep(0.05, 0.12, px);
    roomL = mix(roomL, vec3(dot(roomL, vec3(0.33))), 0.25 * far);
    vec3 clothL = curCol * (0.75 + 0.35 * q.y) * (0.75 + 0.5 * h.z) * 0.85;
    vec3 lampL = lamp * FAC_ROOM_NIGHT * mix(roomL, clothL, cur * 0.8) + bulb * lamp * 1.8 * (1.0 - 0.65 * cur);
    inner = roomDay * (1.0 - cur) + on * lampL * mix(1.0, 0.4, curDay);
    front = vec4(curCol, cur * mix(0.5, 1.0, curDay));
    // pot plants and the odd cat on the sill, in front of the curtains (flats only)
#if FAC_DETAIL > 0
    if (lit == 0 && px < 0.1) {
      vec3 sillCol;
      float sill = facSill(p, size, fract(h.x * 31.7 + h.z * 13.1), px, sillCol) * (1.0 - smoothstep(0.06, 0.1, px));
      front = mix(front, vec4(sillCol * mix(1.0, 3.2, curDay), 1.0), sill);
      inner *= 1.0 - 0.92 * sill;
    }
#endif
  }

  // ---- the depth of the window: Petersburg windows are double, the second frame stands a hand behind the first, and
  // the reveal shows round it. And in one window of a flat in ten a leaf is ajar (more of them in summer).
  float ajar = 0.0;
  float cut = 0.0;
#if FAC_DETAIL > 1
  if (kb > 0.0 && lit != 2 && g < 7 && g != 4) {
    vec2 pi = p + k * (plastic ? 0.045 : 0.13);
    vec2 ov = min(pi, size - pi);
    float rim = 1.0 - smoothstep(-px, px, min(ov.x, ov.y));
    float in2 = plastic ? 0.0 : facBars(clamp(pi, vec2(0.0), size), size, g, px) * (1.0 - rim);
    vec3 white = plastic ? frameCol * 0.55 : frameIdx == 0 ? vec3(0.6, 0.59, 0.55) : mix(frameCol, vec3(0.45, 0.42, 0.36), 0.4);
    vec3 rc = mix(white, vec3(0.5, 0.48, 0.44) * (pi.y > size.y ? 0.5 : pi.y < 0.0 ? 1.1 : 0.75), rim);
    float a = max(rim, in2) * kb;
    // against a lit room the inner frame is a dark cross, by day it takes the light of the street
    front = mix(front, vec4(rc * 0.62, mix(0.55, 1.0, curDay)), a);
    inner *= 1.0 - 0.9 * a;
    float summer = 0.5 - 0.5 * cos((fract(uFacNights / 365.25) - 0.04) * 6.2832);
    float hj = fract(h.x * 71.3 + h.z * 29.9);
    if (lit == 0 && hj < 0.05 + 0.09 * summer) {
      float hk = fract(hj * 311.0);
      float ty = size.y * (size.y > 1.7 ? 0.7 : 1.0);
      // which leaf: the light over the transom tilts, or a lower leaf turns inwards
      vec4 r = plastic ? vec4(0.05, 0.05, size.x * (size.x > 1.5 ? 0.36 : 0.5) - 0.04, size.y - 0.05)
        : hk < 0.45 && size.y > 1.7 && g != 1 ? vec4(0.05, ty + 0.03, 0.5 * size.x, size.y - 0.05)
        : vec4(hk < 0.7 ? 0.05 : 0.5 * size.x + 0.028, 0.05, hk < 0.7 ? 0.5 * size.x - 0.028 : size.x - 0.05, ty - 0.03);
      vec2 q = p - r.xy;
      vec2 rs = r.zw - r.xy;
      float inR = step(0.0, min(min(q.x, q.y), min(rs.x - q.x, rs.y - q.y)));
      if (plastic || r.y > 0.5) {
        // tilted in at the top: a black wedge over the leaf and up both sides
        float gap = (0.02 + 0.11 * clamp(q.y / rs.y, 0.0, 1.0)) * 0.55;
        cut = inR * max(1.0 - smoothstep(gap * 0.35 - px, gap * 0.35 + px, min(q.x, rs.x - q.x)), smoothstep(-px, px, q.y - rs.y + gap));
        ajar = inR * (1.0 - cut);
      } else {
        // turned inwards on its hinge at the side of the window: a narrow leaf seen aslant, and beside it no glass at all
        float left = hk < 0.7 ? 1.0 : 0.0;
        float qx = left > 0.5 ? q.x : rs.x - q.x;
        float lw = rs.x * (0.3 + 0.4 * fract(hk * 13.0));
        float yy = min(q.y, rs.y - q.y) - 0.09 * qx / lw;
        float leaf = step(qx, lw) * step(0.0, yy);
        float lf = leaf * max(max(1.0 - smoothstep(0.03, 0.03 + px, lw - qx), 1.0 - smoothstep(0.03, 0.03 + px, qx)), 1.0 - smoothstep(0.045, 0.045 + px, yy));
        cut = inR * (1.0 - leaf);
        ajar = inR * leaf * 0.999;
        front = mix(front, vec4(frameCol * 0.62, 1.0), inR * lf);
        inner *= 1.0 - 0.9 * inR * lf;
      }
      front.a *= 1.0 - 0.75 * cut;
    }
  }
#endif

  // ---- the mirror: every pane of old glass hangs a hair out of the plane and is a little wavy; new glass is flat
  float ty = g == 4 ? max(size.y * 0.74, size.y - 0.75) : size.y * 0.7;
  vec2 pid = vec2(floor(p.x / (0.5 * size.x) + 0.001), step(ty, p.y));
  vec2 tilt = (vwHash22(pid * 1.7 + h.xy * 61.0 + 0.5) - 0.5) * (g == 3 ? 0.006 : g == 4 || g == 7 ? 0.008 : 0.03);
#if FAC_DETAIL > 1
  if (g < 3 && px < 0.02) tilt += (vec2(vwNoise2(p * vec2(5.0, 3.0) + h.x * 70.0), vwNoise2(p * vec2(3.0, 6.0) + h.y * 70.0)) - 0.5) * 0.024 * (1.0 - px * 50.0);
  tilt += ajar * vec2(0.05, -0.13);
#endif
  vec3 Nw = normalize(N + T * tilt.x + vec3(0.0, tilt.y, 0.0));
  vec3 R = reflect(-V, Nw);
  float vw = clamp(1.0 - dot(V, Nw), 0.0, 1.0);
  float gz = vw * vw * vw * vw * vw;
  float fres = (0.11 + 0.89 * gz) * (1.0 - cut); // four faces of a double window
  float skyK;
  vec3 mir = facStreet(vFacWPos, N, R, facSide, px * vn / dist, skyK);
#ifdef USE_ENVMAP
  // three.js mirrors the environment (the sky) itself with the reflectance of one face: raise it to that of the window
  // where the ray leaves over the roofs, drop it where the houses across are seen instead
  facEnvK = mix(1.0, skyK * mix(2.7, 1.0, gz) * (1.0 - 0.9 * pane.x) * (1.0 - cut), glass);
  mir *= 1.0 - skyK;
#else
  mir = mix(mir, facSky(R), skyK);
#endif
  emis = glass * (mir * fres * recess * (1.0 - 0.9 * pane.x) + inner * (1.0 - fres) * 0.92 * recess);
  gloss = glass * (1.0 - pane.x);
  vec3 painted = mix(vec3(0.55, 0.6, 0.62), vec3(0.4, 0.35, 0.28), step(0.5, fract(h.x * 5.0)));
  vec3 behind = front.rgb * (front.a * (1.0 - fres) * 0.86 * recess);
#if FAC_DETAIL > 0
  behind *= 1.0 - 0.5 * shadeB;
  emis *= 1.0 - 0.45 * shadeB;
  // the film of dust on the glass, not the same on two windows: thick in the corners and along the lower bar
  float film = 0.012 + 0.05 * h.x * h.x;
  if (kb > 0.0) {
    vec2 pe = min(p, size - p);
    film *= 1.0 + kb * (1.4 * exp(-min(pe.x, p.y) * 9.0) + 0.9 * (vwNoise2(p * vec2(3.0, 1.7) + h.yz * 40.0) - 0.5));
  }
  behind += vec3(0.62, 0.6, 0.55) * film * (1.0 - cut) * (lit == 2 ? 0.4 : 1.0);
#endif
  return mix(mix(behind, painted, pane.y), frameCol, bars);
}
vec3 facWinHash(float k, float fl, float sh, float seed) {
  vec2 a = vwHash22(vec2(k * 1.31 + sh * 17.0 + 0.5, fl * 2.17 + seed * 0.731 + 0.5));
  float b = vwHash12(vec2(k * 3.7 + seed * 0.113 + 1.5, fl * 5.3 + sh + 0.5));
  // y orders the windows for lighting up: the windows of one flat (2-4 axes of a floor) share most of it, so
  // lit windows come in rooms of a flat, not as an even sprinkle; still uniform over the facade (life.md 10.5)
  float fw = 2.0 + floor(fract(sh * 7.31 + seed * 3.7) * 2.99);
  float fo = floor(fract(sh * 3.17 + seed * 1.9) * fw);
  float fid = floor((k + fo) / fw) * 1.73 + sh * 11.0 + 0.5;
  float fh = vwHash12(vec2(fid, fl * 3.1 + seed * 0.37 + 0.5));
  // and the night: most households keep their hours, some are out or up late tonight (life.md 10.5); a flat takes
  // up the next night's habits at its own moment after noon, never all windows at once
  float night = floor(uFacNights + 0.1 * fh);
  float fn = vwHash12(vec2(fid + fract(night * 0.618034) * 97.0, fl * 1.7 + seed * 0.53 + 3.5));
  a.y = fract(fh + 0.22 * a.y + 0.45 * fn);
  return vec3(a, b);
}
`;

const FRAGMENT_COLOR = /* glsl */ `
float facCode = floor(vFacSurf.x + 0.5);
bool facOn = facCode < 0.5 || (facCode > 1.5 && facCode < 63.5);
float facRough = -1.0;
float facGloss = 0.0;
float facGlassK = 0.0;
vec3 facEmis = vec3(0.0);
if (facOn) {
  int fcode = int(facCode);
  float fSeed = floor(vFacSeed * 1024.0 + 0.5);
  float fCond = vFacTrim.a;
  vec3 fBase = diffuseColor.rgb;
  vec3 fTrim = vFacTrim.rgb;
  vec3 fN = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);
  vec3 fV = normalize(cameraPosition - vFacWPos);
  // metres along the wall (from the world position, so that every surface of a wall agrees) and up
  vec2 fM = vec2(dot(vFacWPos.xz, vec2(-fN.z, fN.x)), vFacWPos.y);
  if (abs(fN.y) > 0.7) fM = vFacWPos.xz;
  float fPx = max(length(fwidth(vFacWPos)), 1e-4);
  // relief shows most in raking light: the sun along the wall (wear.js)
  float fSun = dot(uLightDir, fN);
  facSunU = clamp(dot(uLightDir.xz, vec2(-fN.z, fN.x)), -1.0, 1.0);
  facRake = 1.0 + smoothstep(0.02, 0.12, fSun) * (1.0 - smoothstep(0.3, 0.7, fSun));
  facSide = mod(fSeed, 97.0);
  int fMat = int(vFacSurf.y + 0.5);
  int fFlags = int(vFacSurf.z + 0.5);
#ifdef FAC_COND_TEST
  // a test hook (never defined by the game): every house in one condition, material.defines.FAC_COND_TEST = '1.0'; '2.0' besides
  // pastes notices on every pier that can carry them
  fCond = min(float(FAC_COND_TEST), 1.0);
#endif
  // the yard side of a house is kept worse than its front, whatever the front (architecture.md 6.2: tired .5, normal .4, fresh .1)
  float fYard = (fcode == 16 || fcode == 20 || fcode == 24) && fMat >= 12 && fMat <= 14 ? 1.0 : 0.0;
#if FAC_DETAIL > 0
  if (fYard > 0.5) {
    float fYh = vwHash12(vec2(fSeed, 23.7));
    fCond = fYh < 0.1 ? 0.5 * fCond : fYh < 0.5 ? max(fCond, 0.5) : 1.0;
  }
#endif
  int fFrame = (fFlags / 16) % 4;
  facFirst = float((fFlags / 64) % 2);
  vec3 fCol = fBase;
  float fR = 0.92;
  // the photograph on it: its footprint from the position in view space, which is exact far from the origin of the city
  bool fLies = abs(fN.y) > 0.7;
  vec3 fPt = fLies ? vec3(1.0, 0.0, 0.0) : vec3(-fN.z, 0.0, fN.x);
  vec3 fPu = fLies ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 fVx = dFdx(-vViewPosition);
  vec3 fVy = dFdy(-vViewPosition);
  facPk = vwPhotoNear(vFacWPos);
  if (facPk > 0.0 && (fcode == 2 || fcode == 3 || fcode == 16 || fcode == 18 || fcode == 19 || fcode == 20 || fcode == 24)) {
    vec3 fTv = (viewMatrix * vec4(fPt, 0.0)).xyz;
    vec3 fUv = (viewMatrix * vec4(fPu, 0.0)).xyz;
    facPhoto(fcode, fMat, fBase, fM, vec2(dot(fVx, fTv), dot(fVx, fUv)), vec2(dot(fVy, fTv), dot(fVy, fUv)), fSeed, fCond, vFacWPos.y, fLies);
  } else facPk = 0.0;

  // ---- the wall itself, under whatever the surface draws on it: worked out once, here, for every surface that shows it. (It
  // stood as three calls in the branches below, which made three copies of all the wall code in the compiled shader; the
  // software renderer of the picture tools slowed down 2.5 times when the wear of architecture.md 2.8 was added to each.)
  if (fcode == 0) fMat = 0; // the whole wall at mid carries its levels there, and is plaster
  bool fOther = !(fcode == 0 || (fcode >= 16 && fcode <= 19) || (fcode >= 21 && fcode <= 25) || fcode == 2);
  vec3 fWallC = fBase;
  if (fcode == 0 || fcode == 16 || fcode == 24 || (fOther && fMat != 10)) fWallC = facWall(fMat, fBase, fM, vFacWPos, fSeed, fCond, fPx, fR);
  if (fcode == 0 || fcode == 16) {
    // ---- a wall with windows drawn here: the whole wall at mid (0), one floor of it at the flat level (16)
    bool mid = fcode == 0;
    float k = floor(vFacUv.x);
    float cx = fract(vFacUv.x);
    int bits = int(vFacWin.y + 0.5);
    int shape = bits % 4;
    int lit = (bits / 4) % 4;
    if (lit == 0 && bits >= 128) lit = 4; // office hours
    int treat = (bits / 16) % 8;
    int wz = int(vFacWin.z + 0.5);
    int glz = wz % 8;
    float fl = vFacWin.x;
    float cw;
    float sill;
    float head;
    float y;
    float fh = 1.0;
    bool has = true;
    bool front = true;
    bool sillBelt = false;
    float levels = 1.0;
    if (mid) {
      levels = max(1.0, vFacSurf.y);
      fMat = 0;
      float n = vFacWin.w;
      fl = floor(vFacUv.y);
      fh = 3.4;
      y = fract(vFacUv.y) * fh;
      sill = vFacCell.y / 255.0 * fh;
      head = vFacCell.z / 255.0 * fh;
      cw = 2.8;
      has = n > 0.5 && k >= 0.0 && k < n && vFacUv.y >= 0.0 && vFacUv.y < levels;
      front = (wz / 16) % 2 == 1;
      // x: raised + stair columns (emit.js midStairBits): a door at the foot, a landing window lit all night above
      int sx = int(vFacWin.x + 0.5);
      // (15 in bits 1-4: this face is a strip of one more stair axis cut out of the wall, emit.js midStairStrips)
      int s0 = (sx / 2) % 16 - 1;
      int sd = sx / 32;
      int ki = int(k);
      if (s0 == 14 || (s0 >= 0 && (ki == s0 || (sd > 0 && ki == s0 + sd)))) {
        if (fl < 0.5) has = false;
        else lit = 1;
      }
      if ((wz / 8) % 2 == 1 && fl < 0.5 && sx % 2 == 0) {
        // shop fronts along the ground floor
        sill = 0.1 * fh;
        head = 0.8 * fh;
        lit = 2;
        glz = 4;
        treat = 0;
        shape = 0;
      }
    } else {
      cw = vFacWin.w * 0.02;
      sill = vFacCell.y * 0.04;
      head = vFacCell.z * 0.04;
      y = vFacUv.y;
      front = (wz / 8) / 4 % 2 == 0;
      sillBelt = (wz / 8) % 2 == 1;
    }
    float wf = vFacCell.x / 255.0;
    if (mid && (wz / 8) % 2 == 1 && fl < 0.5) wf = min(0.8, wf * 1.7);
    vec2 size = vec2(max(0.05, wf * cw), max(0.05, head - sill));
    vec2 p = vec2((cx - 0.5) * cw + 0.5 * size.x, y - sill);
    float pxU = fwidth(vFacUv.x) * cw + 1e-5;
    float pxV = mid ? fwidth(vFacUv.y) * fh + 1e-5 : fwidth(vFacUv.y) + 1e-5;
    float px = max(pxU, pxV);
    float rise = shape == 2 ? min(0.5 * size.x, size.y - 0.5) : shape == 1 ? min(size.x * 0.13, size.y * 0.25) : 0.0;
    float inX = smoothstep(-0.5 * pxU, 0.5 * pxU, p.x) * smoothstep(-0.5 * pxU, 0.5 * pxU, size.x - p.x);
    float inY = smoothstep(-0.5 * pxV, 0.5 * pxV, p.y) * smoothstep(-0.5 * pxV, 0.5 * pxV, size.y - p.y);
    float inside = has ? inX * inY * facArch(p, size, shape, rise, px) : 0.0;
    // the wall around
    vec3 wall = fWallC;
    if (!mid && fMat >= 16 && fMat <= 18) wall = modPanelJoints(wall, cx, vFacUv.y, cw, pxU, pxV);
    if (mid) {
      // plinth, belt over the ground floor, frieze and cornice as bands of colour
      float fwY = fwidth(vFacUv.y) + 1e-5;
      wall = mix(wall, fBase * 0.45 + 0.02, 1.0 - smoothstep(-fwY, fwY, vFacUv.y));
      if (front && vFacSurf.y > 1.5) {
        wall = mix(wall, fTrim, 0.8 * facLine(abs(vFacUv.y - 1.0), 0.05, fwY) * step(mod(vFacWin.x, 2.0), 0.5));
        float top = smoothstep(levels - 0.12 - fwY, levels - 0.12 + fwY, vFacUv.y);
        wall = mix(wall, fTrim * 0.95, top * 0.85);
        wall *= 1.0 - 0.3 * facLine(abs(vFacUv.y - (levels - 0.16)), 0.03, fwY);
      }
    }
    if (has) {
      // painted dressing where the relief level has geometry
      float dx = max(-p.x, p.x - size.x);
      float dy = max(-p.y, p.y - size.y);
      float dOut = max(dx, dy);
      float small = clamp(px * 5.0 - 0.4, 0.0, 1.0);
      if (front && treat >= 1) {
        float bw = treat >= 2 ? 0.17 : 0.13;
        float band = (1.0 - smoothstep(bw - 0.5 * px, bw + 0.5 * px, dOut)) * step(-p.y, 0.02);
        wall = mix(wall, fTrim, band * (1.0 - 0.5 * small));
        if (treat == 3 || treat == 4) {
          float sy = p.y - size.y - bw - 0.12;
          float sx = max(-p.x - bw - 0.14, p.x - size.x - bw - 0.14);
          float shelf = step(0.0, sy) * (1.0 - smoothstep(0.2 - 0.5 * px, 0.2 + 0.5 * px, sy)) * step(sx, 0.0);
          if (treat == 4) {
            float wHalf = 0.5 * size.x + bw + 0.14;
            float tri = sy - 0.2 - (wHalf - abs(p.x - 0.5 * size.x)) * 0.42;
            shelf = max(shelf, step(0.2, sy) * step(tri, 0.0) * step(sx, 0.0));
          }
          wall = mix(wall, fTrim, shelf * (1.0 - 0.5 * small));
          wall *= 1.0 - 0.3 * step(sx, 0.0) * facLine(abs(sy + 0.03), 0.03, px);
        }
      }
      // sill: a light ledge with its shadow
      float sl = facLine(abs(p.y + 0.04), 0.045, pxV) * step(dx, 0.08);
      if (sillBelt) sl = facLine(abs(p.y + 0.05), 0.05, pxV);
      wall = mix(wall, front ? fTrim : fBase * 1.1, sl * 0.9);
      wall *= 1.0 - 0.28 * facLine(abs(p.y + 0.13), 0.04, pxV) * step(dx, 0.1) * (1.0 - small);
    }
    fCol = wall;
    if (inside > 0.0) {
      vec3 h = facWinHash(k, fl, vFacCell.w, fSeed);
      vec3 em;
      float gl;
      if (lit == 2 && fMat == 0 && mid) {
        // two or three axes share a shop
        vec3 ht = facWinHash(floor(k / 2.0), 9.0, vFacCell.w, fSeed);
        h.y = ht.x;
        facTrade = -1;
      } else if (lit == 2 && vFacCell.w >= 0.0) h.y = facWinHash(floor(k / 2.0), 9.0, vFacCell.w, fSeed).x;
      facClean = lit == 4 && uFacCleaner >= 0.0 && abs(mod(floor(uFacCleaner * 6.0 + fSeed * 7.0), 6.0) + 1.0 - fl) < 0.5;
      vec3 win = facWindow(clamp(p / size, 0.0, 1.0), size, glz, fFrame, lit, h, wall, fV, fN, px, em, gl);
      // the reveal: the glass sits back, so its upper and one side edge lie in shadow
      float rv = 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.16, size.y - p.y - rise * 0.5));
      win *= rv;
      fCol = mix(wall, win, inside);
      facGlassK = inside;
      facEmis = em * inside;
      facGloss = gl * inside;
      facEnvK = mix(1.0, facEnvK, inside);
      fR = mix(fR, 0.1, gl * inside);
    }
  } else if (fcode == 17) {
    // ---- one window as its own quad (relief level)
    vec2 size = vec2(vFacCell.x * 0.02, vFacCell.y * 0.04);
    int bits = int(vFacWin.y + 0.5);
    int wz = int(vFacWin.z + 0.5);
    vec2 pxv = fwidth(vFacUv) * size + 1e-5;
    vec3 h = facWinHash(vFacCell.z, vFacWin.x, vFacCell.w, fSeed);
    vec3 em;
    float gl;
    facKeepJoinery = (wz / 64) % 2;
    int lit = (bits / 4) % 4;
    if (lit == 0 && bits >= 128) lit = 4; // office hours
    if (lit == 2 && vFacWin.x > 0.5) {
      int tb = int(vFacWin.w + 0.5);
      facTrade = tb % 16;
      facNth = float(tb / 16);
      facTenant = vFacWin.x / 255.0;
    }
    facClean = lit == 4 && uFacCleaner >= 0.0 && abs(mod(floor(uFacCleaner * 6.0 + fSeed * 7.0), 6.0) + 1.0 - vFacWin.x) < 0.5;
    fCol = facWindow(vFacUv, size, wz % 8, fFrame, lit, h, fBase, fV, fN, max(pxv.x, pxv.y), em, gl);
    facEmis = em;
    facGloss = gl;
    fR = mix(0.6, 0.1, gl);
  } else if (fcode == 24) {
    // ---- the arched head of an opening, cut out of a piece of wall
    int shape = int(vFacCell.x + 0.5);
    vec2 size = vec2(vFacCell.z * 0.02, vFacCell.w * 0.02);
    vec2 p = vFacUv * size;
    vec2 pxv = fwidth(vFacUv) * size + 1e-5;
    float px = max(pxv.x, pxv.y);
    float x = p.x - 0.5 * size.x;
    float d;
    if (shape == 2) d = (1.0 - length(vec2(x / (0.5 * size.x), p.y / size.y))) * min(0.5 * size.x, size.y);
    else {
      float rc = (0.25 * size.x * size.x + size.y * size.y) / (2.0 * size.y);
      d = rc - length(vec2(x, p.y - (size.y - rc)));
    }
    fCol = fWallC;
    if (vFacCell.y > 0.5) fCol = mix(fCol, fTrim, facLine(abs(d + 0.09), 0.08, px));
    if (d > 0.0) {
      if (vFacWin.x > 0.5) fCol = vec3(0.03, 0.028, 0.025);
      else discard;
    }
  } else if (fcode == 18) {
    // ---- plaster ornament
    int pat = int(vFacCell.x + 0.5);
    vec2 m = vFacUv;
    vec2 pxv = fwidth(m) + 1e-5;
    float px = max(pxv.x, pxv.y);
    float far = clamp(px * 14.0 - 0.3, 0.0, 1.0);
    fCol = fBase * (0.96 + 0.08 * vwNoise2(fM * 1.3 + fSeed));
    fCol *= 1.0 - (0.04 + 0.14 * fCond) * smoothstep(0.5, 0.95, facStreak(fM, fSeed, fPx));
#if FAC_DETAIL > 0
    // soot lies on whatever looks up, and in the corners of the relief
    float fKt = 1.0 - smoothstep(0.02, 0.06, fPx);
    if (fKt > 0.0) {
      float dirt = vwNoise2(fM * vec2(9.0, 2.1) + fSeed) * 0.6 + vwNoise2(fM * vec2(31.0, 13.0)) * 0.4;
      fCol *= 1.0 - fKt * (0.03 + 0.12 * fCond) * smoothstep(0.4, 0.9, dirt);
      if (fN.y > 0.5) fCol *= 1.0 - fKt * (0.16 + 0.2 * fCond) * (0.5 + 0.5 * dirt);
    }
#endif
    if (pat == 1) {
      float t = fract(m.x / 0.17);
      fCol *= mix(1.0 - 0.5 * step(0.56, t), 0.78, far);
    } else if (pat == 2) {
      // mouldings: lines along the piece (up a jamb, whose cell says so); an underside has none
      fCol *= 1.0 + 0.07 * sin((vFacCell.y > 0.5 ? m.x : m.y) * 60.0) * (1.0 - far) * step(abs(fN.y), 0.7);
    } else if (pat == 3) {
      float t = abs(fract(m.x / 0.2) - 0.5) * 2.0;
      float prof = 0.42 + 0.26 * sin(fract(m.y / 0.85) * 6.283 + 1.2);
      float gap = smoothstep(prof - 0.06, prof + 0.06, t);
      fCol = mix(fCol * (1.0 - 0.25 * t), fBase * 0.22, gap * (1.0 - far * 0.6));
    } else if (pat == 4) {
      fCol *= 1.0 - 0.16 * (0.5 + 0.5 * cos(m.x / 0.085 * 6.283)) * (1.0 - far);
    } else if (pat == 5) {
      float row = floor(m.y / 0.42);
      float fy = fract(m.y / 0.42);
      fCol *= facGroove((fy > 0.5 ? fy - 1.0 : fy) * 0.42, 0.02, px);
      fCol *= 0.96 + 0.06 * mod(row, 2.0);
    } else if (pat == 6 && vFacCell.y > 0.5) {
      vec2 size = vec2(vFacCell.y, vFacCell.z) * 0.02;
      vec2 p = m * size;
      float e = min(min(p.x, size.x - p.x), min(p.y, size.y - p.y));
      fCol *= 1.0 - 0.22 * facLine(abs(e - 0.09), 0.012, max(pxv.x * size.x, pxv.y * size.y)) - 0.06 * step(0.09, e);
    }
    fCol *= facPh.col;
    fR = 0.9;
  } else if (fcode == 19) {
    // ---- stone: plinths, steps, wheel guards
    float kind = vFacCell.x;
    float far = clamp(fPx * 20.0 - 0.3, 0.0, 1.0);
    float grain = vwNoise2(fM * 55.0 + fSeed) * 0.6 + vwNoise2(fM * 140.0) * 0.4;
    fCol = fBase * (0.92 + 0.14 * vwNoise2(fM * 0.8 + fSeed * 2.0));
    if (kind < 0.5) {
      fCol *= 1.0 + 0.22 * (grain - 0.5) * (1.0 - far) * (1.0 - facPk);
      fR = 0.7;
      if (abs(fN.y) < 0.7) {
        // Putilov limestone is grey with a yellow-green cast (architecture.md 2.6); the granites are pink, red or bluish
        float lime = step(0.93 * fBase.r, fBase.g) * step(fBase.b, 0.87 * fBase.r);
        fCol = facSlab(fCol, fM, vFacWPos.y, vFacCell.y * 0.02, fSeed, fPx, lime, fCond);
        if (lime > 0.5) fR = 0.85;
      }
    } else fR = 0.9;
    fCol = facStoneNear(fCol, fM, fSeed, fPx, (kind < 0.5 ? 1.0 : 0.5) * (1.0 - facPk)) * facPh.col;
    fCol *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.5, vFacWPos.y)) * (0.5 + vwNoise2(fM * 3.0));
  } else if (fcode == 21) {
    // ---- cast and wrought iron, cut out
    int pat = int(vFacCell.x + 0.5);
    vec2 m = vFacUv;
    vec2 pxv = fwidth(m) + 1e-5;
    float px = max(pxv.x, pxv.y);
    // The rails and posts are measured along their own axis (a front seen along the street is foreshortened in
    // x only: with the larger of the two footprints its handrail dropped out as well) and never get thinner
    // than about a pixel, so that a railing far away still reads as rails and posts. The fine bars and the
    // ornament drop out with distance instead of turning into a screen of black dots.
    float hrX = 0.6 * pxv.x;
    float hrY = 0.6 * pxv.y;
    float a;
    if (vFacCell.y > 0.5) {
      // flat level (far): the handrail, the bottom rail and the posts; the fine bars are not resolved there
      a = max(facLine(abs(m.y - 0.96), max(0.04, hrY), pxv.y), facLine(abs(m.y - 0.08), max(0.035, hrY), pxv.y));
      a = max(a, facLine(abs(fract((m.x - 0.06) / 0.48) - 0.5) * 0.48, max(0.018, hrX), pxv.x));
    }
    else if (pat == 4) {
      // a cast console: the wall bar, the strap under the slab and a web between them whose lower edge curves
      // in (a quarter ellipse from the foot on the wall to the tip under the slab), with a scroll cut through it
      // as a thin C that closes up with distance. (An outline of thin bars read as a wireframe triangle, a solid
      // straight web as a black pennant with a hole.)
      float web = step(1.0, length(vec2(m.x / 0.8 - 1.0, m.y / 0.5)));
      vec2 sc = m - vec2(0.115, 0.395);
      float slit = facLine(abs(length(sc) - 0.045), 0.009, px) * (1.0 - step(0.0, sc.x) * step(sc.y, 0.0));
      a = web * (1.0 - slit);
      a = max(a, facLine(abs(m.x), 0.035, px));
      a = max(a, step(0.465, m.y));
    } else if (pat == 5) {
      // a gate leaf: frame, bars, a rail in the middle. The bars are held at about a pixel (they broke into
      // dashes near the threshold): far away the leaf reads as a dense dark grating, as a real one does.
      float bx = abs(fract(m.x / 0.13) - 0.5) * 0.13;
      a = facLine(bx, max(0.011, hrX), pxv.x);
      a = max(a, facLine(abs(fract(m.y / 1.4) - 0.5) * 1.4, max(0.03, hrY), pxv.y));
      a = max(a, step(m.y, 0.5) * 0.9);
    } else {
      float bx = abs(fract(m.x / 0.12) - 0.5) * 0.12;
      a = facLine(bx, 0.009, pxv.x);
      a = max(a, facLine(abs(m.y - 0.97), max(0.025, hrY), pxv.y));
      a = max(a, facLine(abs(m.y - 0.08), max(0.02, hrY), pxv.y));
      a = max(a, facLine(abs(m.y - 0.8), 0.012, pxv.y));
      // every fourth bar a heavier post, as at the flat level, so the railing keeps rails and posts when its
      // fine bars drop out (and does not change at the swap)
      a = max(a, facLine(abs(fract((m.x - 0.06) / 0.48) - 0.5) * 0.48, max(0.016, hrX), pxv.x));
      if (pat == 1) {
        vec2 c = vec2(fract(m.x / 0.24) * 0.24 - 0.12, m.y - 0.885);
        a = max(a, facLine(abs(length(c) - 0.07), 0.009, px));
      } else if (pat == 2) {
        float d1 = abs(fract((m.x + m.y) / 0.24) - 0.5) * 0.17;
        float d2 = abs(fract((m.x - m.y) / 0.24) - 0.5) * 0.17;
        a = max(a, min(facLine(d1, 0.008, px), 1.0) * step(m.y, 0.8) * step(0.08, m.y));
        a = max(a, min(facLine(d2, 0.008, px), 1.0) * step(m.y, 0.8) * step(0.08, m.y));
      } else if (pat == 3) {
        float w = 0.05 * sin(m.y * 9.0 + floor(m.x / 0.36) * 3.14159);
        float d = abs(fract(m.x / 0.36) - 0.5) * 0.36 - 0.09 - w;
        a = max(a, facLine(abs(d), 0.01, px) * step(m.y, 0.8) * step(0.08, m.y));
      }
    }
    // A hard threshold, not a dither: a bar thinner than half a pixel drops out cleanly far away instead of
    // turning into a screen of black dots; the rails and posts, held at a pixel or more, stay.
    if (a < 0.5) discard;
    fCol = fBase;
    fR = 0.6;
  } else if (fcode == 22) {
    // ---- doors and gates
    int variant = int(vFacCell.x + 0.5);
    vec2 size = vec2(vFacCell.y * 0.02, vFacCell.z * 0.04);
    vec2 p = vFacUv * size;
    vec2 pxv = fwidth(vFacUv) * size + 1e-5;
    float px = max(pxv.x, pxv.y);
    float hsh = vwHash12(vec2(vFacCell.w, fSeed));
    vec3 wood = fBase * (0.85 + 0.3 * vwNoise2(vec2(p.x * 30.0, p.y * 1.5 + hsh * 9.0)));
    fCol = wood;
    fR = 0.55;
    if (variant >= 8) {
      // A shut gate in a carriage arch, as Petersburg has them: an iron frame, boards (8) or sheet steel (9) welded
      // on below, and above it open bars against the dark of the passage; a meeting stile and a wicket in one leaf.
      // Frame, rails and bars are held at about a pixel, so from across the street the leaf keeps its drawing
      // instead of reading as one flat brown plank.
      float hp = 0.5 * px;
      float lx = abs(p.x - 0.5 * size.x);
      float edge = min(min(p.x, size.x - p.x), size.y - p.y);
      float solidTop = variant == 8 ? max(0.62 * size.y, size.y - 1.0) : min(2.1, 0.62 * size.y);
      vec3 paint = variant == 8 ? fBase * 0.8 : fBase * vec3(0.5, 0.55, 0.5);
      vec3 lower;
      if (variant == 8) {
        float bi = floor(p.x / 0.16);
        float pl = abs(fract(p.x / 0.16) - 0.5) * 0.16;
        lower = wood * (0.86 + 0.24 * vwHash12(vec2(bi, hsh * 31.0 + 7.0)));
        lower *= 1.0 - 0.45 * facLine(0.08 - pl, max(0.006, 0.3 * px), px);
      } else {
        lower = paint * (0.9 + 0.14 * vwNoise2(p * vec2(0.8, 2.3) + hsh * 5.0));
        // two pressed panels per leaf, their lower edges in shadow and the upper ones catching the light
        float pw = 0.5 * size.x;
        vec2 pp = vec2(fract(p.x / pw) * pw, p.y);
        float ph = 0.5 * solidTop;
        vec2 pc = vec2(pp.x - 0.18, fract(p.y / ph) * ph - 0.14);
        vec2 pz = vec2(pw - 0.36, ph - 0.28);
        float ein = min(min(pc.x, pz.x - pc.x), min(pc.y, pz.y - pc.y));
        lower *= 1.0 - 0.32 * facLine(abs(ein), max(0.014, 0.4 * px), px) * step(0.0, pc.y + 0.02) + 0.06 * step(0.02, ein);
      }
      // the open part: bars every 12 cm, a twisted collar band, on the dark passage (a little light from the top)
      float bx = abs(fract((lx + 0.06) / 0.12) - 0.5) * 0.12;
      float bar = facLine(bx, max(0.011, 0.42 * px), px);
      bar = max(bar, facLine(abs(p.y - mix(solidTop, size.y, 0.55)), max(0.02, hp), px));
      vec3 dark = vec3(0.016, 0.015, 0.014) * (1.0 + 1.5 * smoothstep(solidTop, size.y + 0.5, p.y));
      fCol = p.y < solidTop ? lower : mix(dark, paint * 0.75, bar);
      // frame, meeting stile, the rail over the solid part and the one in its middle
      float fm = facLine(edge, max(0.07, hp), px);
      fm = max(fm, facLine(lx, max(0.05, hp), px));
      fm = max(fm, facLine(abs(p.y - solidTop), max(0.05, hp), px));
      fm = max(fm, facLine(abs(p.y - 0.5 * solidTop), max(0.035, hp), px) * step(p.y, solidTop));
      fCol = mix(fCol, paint * 0.82, fm);
      // the shadow line inside the frame and along the meeting stile
      fCol *= 1.0 - 0.35 * facLine(abs(edge - 0.085), max(0.012, 0.4 * px), px) * step(p.y, solidTop);
      // a wicket in the left leaf
      float wh = min(1.95, solidTop - 0.08);
      vec2 wk = vec2(abs(p.x - 0.27 * size.x) - 0.42, p.y - wh);
      fCol *= 1.0 - 0.45 * facLine(abs(max(wk.x, wk.y)), max(0.014, 0.4 * px), px) * step(p.y, wh + 0.02);
      fCol = mix(fCol, vec3(0.55, 0.5, 0.42), facLine(length(vec2(p.x - 0.27 * size.x - 0.3, (p.y - 1.0) * 0.5)), 0.02, px));
      fCol *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.5, p.y));
      fR = 0.5;
    } else if (variant == 7) {
      fCol = fBase * (0.9 + 0.2 * vwNoise2(p * 3.0 + hsh));
      fCol *= 1.0 - 0.4 * facLine(min(p.x, size.x - p.x), 0.03, px);
    } else {
      float leafH = min(size.y, variant == 6 ? 2.15 : 2.35);
      float edge = min(p.x, size.x - p.x);
      bool transom = p.y > leafH;
      float frame = 1.0 - smoothstep(0.06, 0.06 + px, min(edge, size.y - p.y));
      frame = max(frame, facLine(abs(p.y - leafH), 0.04, px) * step(leafH + 0.1, size.y));
      float glassA = 0.0;
      if (transom) {
        float bx = abs(fract(p.x / (size.x / 3.0)) - 0.5) * size.x / 3.0;
        frame = max(frame, facLine(size.x / 6.0 - bx, 0.018, px));
        glassA = 1.0 - frame;
      } else if (variant == 6) {
        // A glazed shop door (street.md 4.5), its make by the tenant: dark or white aluminium with a steel pull
        // and a kick plate, or stained oak, half glazed over a panel, with a brass pull. Two leaves from 1.25 m.
        float dt = vFacWin.x > 0.5 ? vFacWin.x / 255.0 : hsh;
        float mk = fract(dt * 61.7 + 0.13);
        // a first-class street keeps its doors dark or of oak
        bool oak = mk > (facFirst > 0.5 ? 0.45 : 0.66);
        bool white = !oak && mk < 0.3 && facFirst < 0.5;
        bool two = size.x > 1.25;
        float lx = two ? abs(p.x - 0.5 * size.x) : size.x - p.x; // from the meeting or the lock edge
        float gx = min(p.x, size.x - p.x);
        float st = oak ? 0.13 : 0.085;
        float lowRail = oak ? 0.98 : 0.24;
        glassA = step(st, gx) * step(lowRail, p.y) * step(p.y, leafH - st) * (two ? step(st * 0.6, lx) : 1.0);
        vec3 fr = oak ? mix(vec3(0.16, 0.075, 0.032), vec3(0.24, 0.13, 0.06), fract(dt * 7.9)) * (0.85 + 0.3 * vwNoise2(vec2(p.x * 40.0, p.y * 3.0) + hsh * 9.0))
          : white ? vec3(0.74, 0.74, 0.72) : mix(vec3(0.05, 0.05, 0.052), vec3(0.16, 0.165, 0.17), step(0.6, fract(dt * 3.3)));
        fCol = fr;
        // the line where the leaf meets its frame, and where two leaves meet
        fCol *= 1.0 - 0.5 * facLine(abs(gx - 0.035), 0.004, px);
        if (two) fCol *= 1.0 - 0.6 * facLine(lx, 0.005, px);
        if (oak) {
          // a pressed panel under the glass
          vec2 pw = vec2(two ? 0.5 * size.x : size.x, lowRail);
          vec2 pq = vec2(two ? mod(p.x, pw.x) : p.x, p.y);
          float ein = min(min(pq.x - 0.16, pw.x - 0.16 - pq.x), min(pq.y - 0.16, pw.y - 0.13 - pq.y));
          fCol *= 1.0 - 0.35 * facLine(abs(ein), 0.012, px) * step(p.y, lowRail) + 0.07 * step(0.03, ein) * step(p.y, lowRail);
        } else {
          // a kick plate of brushed steel
          float kick = step(p.y, 0.19) * step(0.03, p.y) * step(0.05, gx);
          fCol = mix(fCol, vec3(0.5, 0.51, 0.52) * (0.9 + 0.2 * vwNoise2(vec2(p.x * 3.0, p.y * 90.0))), kick * step(0.4, fract(dt * 11.3)));
        }
        // the pull: a bar that stands off the leaf, its shadow beside it
        float hx = two ? lx - 0.5 * st - 0.02 : lx - 0.5 * st;
        float hh = oak ? 0.17 : 0.3;
        float bar = facLine(hx, 0.014, px) * step(abs(p.y - 1.1), hh);
        float sh = facLine(hx - 0.02, 0.016, px) * step(abs(p.y - 1.085), hh);
        fCol *= 1.0 - 0.45 * sh * (1.0 - bar);
        fCol = mix(fCol, oak ? vec3(0.62, 0.47, 0.2) : vec3(0.62, 0.63, 0.64), bar);
        glassA *= 1.0 - max(bar, 0.0);
        fCol *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.2, p.y));
      } else {
        // two leaves with panels
        float two = step(1.15, size.x);
        float lx = two > 0.5 ? abs(p.x - 0.5 * size.x) : p.x;
        float lw = two > 0.5 ? 0.5 * size.x : size.x;
        fCol *= 1.0 - 0.55 * two * facLine(lx, 0.006, px);
        float rows = variant % 3 == 0 ? 2.0 : 3.0;
        float ry = p.y / (leafH / rows);
        vec2 pp = vec2(lx - 0.09, fract(ry) * leafH / rows - 0.09);
        vec2 ps = vec2(lw - 0.18, leafH / rows - 0.18);
        float ein = min(min(pp.x, ps.x - pp.x), min(pp.y, ps.y - pp.y));
        fCol *= 1.0 - 0.3 * facLine(abs(ein), 0.012, px) + 0.08 * step(0.03, ein);
        // glazed upper panels with a grille on some doors
        if (variant % 2 == 1 && floor(ry) > rows - 1.5 && ein > 0.02) {
          glassA = 1.0;
          float gr = abs(fract((pp.x + pp.y) / 0.14) - 0.5) * 0.1;
          float gr2 = abs(fract((pp.x - pp.y) / 0.14) - 0.5) * 0.1;
          glassA = 1.0 - max(facLine(gr, 0.006, px), facLine(gr2, 0.006, px));
        }
        // the handle
        fCol = mix(fCol, vec3(0.55, 0.42, 0.18), facLine(length(vec2(lx - 0.07, (p.y - 1.05) * 0.35)), 0.02, px));
        fCol *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.25, p.y));
      }
      fCol = mix(fCol, wood * 0.9, frame * step(float(variant), 5.5));
      if (glassA > 0.0) {
        // the glass of a door: the street in it, and behind it the shop or a dark hall with a bulb
        vec3 R = reflect(-fV, fN);
        float vn = clamp(dot(fV, fN), 0.06, 1.0);
        float dist = max(length(cameraPosition - vFacWPos), 0.3);
        float gz = pow(1.0 - vn, 5.0);
        float fres = 0.1 + 0.9 * gz;
        float curDay = 1.0 - clamp(uNight * 2.5, 0.0, 1.0);
        float on = step(0.03, max(uWindowLight, uNight * 0.5)) * step(hsh, 0.8) * (1.0 - curDay);
        vec3 room = on * vec3(0.9, 0.75, 0.5) * 0.35 + vec3(0.006);
        vec4 stuck = vec4(0.0);
        if (variant == 6) {
          int tb = int(vFacWin.w + 0.5);
          float ten = vFacWin.x > 0.5 ? vFacWin.x / 255.0 : hsh;
          int trade = vFacWin.x > 0.5 ? tb % 16 : 7;
          float th = fract(ten * 43.7 + 0.31);
          float lampK = max(facShopOn(trade, ten, facFirst) * FAC_SHOP_NIGHT * (1.0 - curDay), curDay * step(th, 0.92) * FAC_SHOP_DAY);
          vec3 lamp = trade == 6 || trade == 10 || trade == 11 ? vec3(1.0, 0.78, 0.5) : trade == 5 || trade == 7 || trade == 14 ? vec3(0.92, 0.96, 1.0) : mix(vec3(1.0, 0.83, 0.6), vec3(0.92, 0.95, 1.0), step(0.62, fract(ten * 9.1)));
          vec3 T = normalize(vec3(fN.z, 0.0, -fN.x) + vec3(1e-5, 0.0, 0.0));
          vec2 kr = clamp(vec2(-dot(fV, T), -fV.y) / vn, -14.0, 14.0);
          vec3 sky = facLightOn(fN, 0.0);
#if FAC_DETAIL > 0
          if (px < 0.14) room = facShop(p, size, kr, trade, 3.0 + floor(hsh * 5.0), ten, px, 1.0 / (dist * vn), -0.02, true, lamp * (0.8 + 0.4 * fract(ten * 29.3)), lampK, sky * 0.35 + vec3(0.004), stuck);
          else
#endif
          room = vec3(0.34, 0.31, 0.27) * (lamp * lampK * 0.85 + sky * 0.12);
          // The sheet with the hours on the glass of half the doors (${DOOR_SHEET.share}; on the leaf at the right of two), a
          // sticker under it. Its lines are grey bars from afar; near by the signage system prints the real hours
          // on it (signage/shopfront.js), so the bars fade where the letters can be read.
          vec2 pc = p - vec2((size.x > 1.25 ? 0.75 : 0.5) * size.x, ${DOOR_SHEET.y.toFixed(3)});
          float a = facRect(pc, vec2(0.0), vec2(${DOOR_SHEET.hw.toFixed(3)}, ${DOOR_SHEET.hh.toFixed(3)}), px) * step(fract(ten * 5.9 + 0.7), ${DOOR_SHEET.share.toFixed(2)}) * step(0.5, vFacWin.x);
          float ln = step(abs(pc.x), 0.066) * step(0.5, fract(pc.y / 0.026)) * step(abs(pc.y), 0.1) * (1.0 - smoothstep(0.006, 0.013, px)) * smoothstep(0.004, 0.008, px);
          stuck = vec4(mix(vec3(0.8), vec3(0.25), ln * 0.7), a);
          float a2 = 1.0 - smoothstep(0.045 - px, 0.045 + px, length(pc + vec2(0.0, 0.22)));
          stuck = mix(stuck, vec4(facPackCol(0.5 + 0.5 * fract(ten * 5.3)), 1.0), a2);
        }
        fCol = mix(fCol, stuck.rgb * stuck.a * 0.86, glassA);
        float skyK;
        vec3 mir = facStreet(vFacWPos, fN, R, facSide, px * vn / dist, skyK);
#ifdef USE_ENVMAP
        facEnvK = mix(1.0, skyK * mix(2.5, 1.0, gz), glassA);
        mir *= 1.0 - skyK;
#else
        mir = mix(mir, facSky(R), skyK);
#endif
        facEmis = glassA * (mir * fres + room * (1.0 - fres) * (1.0 - stuck.a));
        facGloss = glassA;
        fR = mix(fR, 0.1, glassA);
      }
    }
  } else if (fcode == 23) {
    // ---- sheet metal and the glass of modern balconies
    float seam = abs(fract(fM.x / 0.6) - 0.5) * 0.6;
    fCol = fBase * (0.92 + 0.12 * vwNoise2(fM * 2.0 + fSeed)) * (1.0 - 0.2 * facLine(seam, 0.008, fPx));
    fR = 0.45;
    if (fMat == 1) {
      vec3 R = reflect(-fV, fN);
      float fres = 0.08 + 0.92 * pow(1.0 - clamp(dot(fV, fN), 0.0, 1.0), 5.0);
      facEmis = facSky(R) * fres * 0.6;
      fR = 0.12;
    }
  } else if (fcode == 25) {
    // ---- sheet steel, louvres, shutters, garage doors, glass blocks, nets, air conditioners (modern/glsl.js)
${MODERN_SHEET}
  } else if (fcode == 2) {
    // an underside: the ceiling of a carriage passage or the soffit of a volume over the ground. Only the light
    // thrown up from the ground reaches it, and in a passage hardly that: sooty, darker than the walls around
    fCol = mix(fBase, vec3(dot(fBase, vec3(0.33))), 0.35) * 0.5 * (0.9 + 0.2 * vwNoise2(vFacWPos.xz * 0.7)) * facPh.col;
    fR = 0.95;
  } else {
    // ---- plain wall (20), wall above the eaves (3)
    if (fMat == 10) {
      // a glass curtain wall: mullions and floor bands over mirrored sky
      vec2 q = vec2(fM.x / 1.35, fM.y / 3.3);
      vec2 f = fract(q);
      float mull = max(facLine(min(f.x, 1.0 - f.x) * 1.35, 0.03, fPx), facLine(min(f.y, 1.0 - f.y) * 3.3, 0.05, fPx));
      float spandrel = step(f.y, 0.22);
      vec3 R = reflect(-fV, fN);
      float fres = 0.1 + 0.9 * pow(1.0 - clamp(dot(fV, fN), 0.0, 1.0), 5.0);
      vec3 hh = facWinHash(floor(q.x), floor(q.y), 3.0, fSeed);
      float on = step(hh.y, uWindowLight * 0.6) * (1.0 - spandrel);
      fCol = mix(mix(vec3(0.02, 0.03, 0.035), fBase * 0.35, spandrel), vec3(0.12, 0.13, 0.14), mull);
      // a lit room behind it is as bright as one behind any other window, brightest under its ceiling
      vec3 lampG = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.84, 0.6), step(0.45, hh.x));
      facEmis = (1.0 - mull) * (facSky(R) * fres * 0.8 + on * lampG * FAC_ROOM_NIGHT * (0.18 + 0.5 * f.y * f.y) * (0.5 + 0.9 * hh.z));
      facGloss = 1.0 - mull;
      fR = 0.12;
    } else {
      fCol = fWallC;
      if (fcode == 20) {
        if (vFacCell.w > 0.5) fCol = facWear(fCol, vFacUv, vFacCell, vFacWin.x, fSeed, fCond, fPx, fYard);
        fCol = modGraffiti(fCol, fMat, vFacUv, fSeed, fCond);
#if FAC_DETAIL > 1
        if (vFacCell.w > 15.5) fCol = facNotices(fCol, vFacUv, vFacCell, fSeed, fCond, fPx);
        if (vFacCell.w > 15.5 && mod(floor(vFacCell.w / 16.0 + 0.01), 2.0) > 0.5) {
          vec3 fT = normalize(vec3(fN.z, 0.0, -fN.x) + vec3(1e-5, 0.0, 0.0));
          fCol = facFittings(fCol, vFacUv, vFacCell, clamp(vec2(-dot(fV, fT), -fV.y) / clamp(dot(fV, fN), 0.06, 1.0), -14.0, 14.0), fSeed, fPx);
        }
#endif
      }
    }
  }
  // rain: wet walls are darker and shinier (glass stays as it is)
  float fWet = clamp(uWetness, 0.0, 1.0) * (1.0 - facGloss);
  fCol *= 1.0 - 0.3 * fWet * (0.6 + 0.4 * vwNoise2(fM * vec2(1.7, 0.25) + fSeed));
#if FAC_DETAIL > 0
  // (the foot of a wall is splashed by the pavement and by every car: wet to knee height and above in tongues)
  if (fWet > 0.01 && abs(fN.y) < 0.7) fCol *= 1.0 - 0.3 * fWet * (1.0 - smoothstep(0.1, 0.5 + 1.3 * vwNoise2(vec2(fM.x * 1.3, fSeed)), vFacWPos.y - 0.15));
  // winter: the slush of the pavement is thrown at the foot of a wall and dries there, grey-brown to the height of a hip, and
  // the salt in it blooms pale along the bottom
  if (uSnow > 0.01 && abs(fN.y) < 0.7 && facGlassK < 0.5) {
    float fH = vFacWPos.y - 0.15;
    float fTop = 0.45 + 0.7 * vwNoise2(vec2(fM.x * 0.9, fSeed + 3.0));
    float fK = clamp(uSnow * 1.5, 0.0, 1.0);
    // (two grains of noise, or the cells of one show as squares on a plain plinth)
    float fSn = 0.6 * vwNoise2(fM * vec2(2.3, 3.9) + fSeed) + 0.4 * vwNoise2(fM * vec2(9.7, 13.1) + fSeed * 3.0);
    float fSpl = (1.0 - smoothstep(0.5 * fTop, fTop + 0.5, fH)) * (0.45 + 0.55 * fSn);
    fCol = mix(fCol, fCol * vec3(0.66, 0.63, 0.6), 0.8 * fK * fSpl);
    float fSalt = (1.0 - smoothstep(0.3 * fTop, 0.8 * fTop, fH + 0.25 * (fSn - 0.5))) * smoothstep(0.25, 0.75, fSn);
    fCol = mix(fCol, vec3(0.62, 0.62, 0.61) * (0.6 + dot(fCol, vec3(0.33))), 0.45 * fK * fSalt);
  }
#endif
  fR = clamp(fR + facPh.rough * (1.0 - facGlassK), 0.05, 1.0);
  fR = mix(fR, fR * 0.55, fWet);
  facTilt = (fPt * facPh.tilt.x + fPu * facPh.tilt.y) * ((1.0 - facGlassK) * (1.0 - 0.6 * fWet));
  // Floodlit fronts after dark (life.md 10.2): a row of small floods on the first-floor belt shines up and another
  // on the main cornice shines down, 3 000 K #FFE2B8. Not an even wash: the storey over the belt is brightest at its
  // foot, each flood's cone a soft fan, and fades upwards; the frieze and the top storey glow under the cornice and
  // fade down; the storeys between stay dim. Ledges catch the light, glass and window reveals stay dark, and the
  // ground floor is left to its shop windows and the street lamps. The heights of the belt and of the cornice are
  // not in the vertex data: they are taken per building in the usual range [E] (tier-A fronts are 16-23 m high
  // between the quartiles of the data, the belt over the shops at 4.4-5.4 m).
  float fFlood = (fFlags / 128) % 2 == 1 ? uFacFloodNeva : uFacFlood;
  if (fFlood > 0.001 && (fFlags / 64) % 2 == 1 && fcode != 17) {
    float fy = vFacWPos.y;
    float fBelt = 4.4 + fract(fSeed * 0.618034);
    float fCorn = 17.5 + 3.0 * fract(fSeed * 0.381966 + 0.27);
    float fOver = max(fy - fBelt - 0.4, 0.0);
    float upL = smoothstep(fBelt - 0.3, fBelt + 0.4, fy) * exp(-fOver * 0.36);
    // one flood every 3.5 m along the belt: close over it the cones are separate fans, higher up they merge
    upL *= 1.0 + 0.5 * cos(fM.x * 1.795 + fSeed) * exp(-fOver * 0.55);
    // the cornice band is wide: with the height unknown it has to reach under the cornice of a 15 m house and of a 25 m one
    float dnL = smoothstep(fCorn - 5.0, fCorn, fy) * (1.0 - smoothstep(fCorn + 3.5, fCorn + 6.0, fy));
    float fl = 0.035 + 1.15 * upL + 0.75 * dnL;
    fl *= 1.0 + 1.1 * max(-fN.y, 0.0) * (upL + 0.15) + 0.5 * max(fN.y, 0.0) * dnL;
    facEmis += fCol * (1.0 - 0.92 * facGlassK) * vec3(1.0, 0.76, 0.48) * (fl * fFlood * FAC_FLOOD_GAIN);
  }
  diffuseColor.rgb = fCol;
  facRough = fR;
} else if (facCode > 0.5 && facCode < 1.5) {
  // ---- a plain roof (the roof system recolours roofs to its own codes; this is what is left without it)
  float fSeedR = floor(vFacSeed * 1024.0 + 0.5);
  if (vFacSurf.z < 0.5) {
    float bldS = vFacUv.x / 0.6;
    float bldFs = fwidth(bldS) + 1e-5;
    float bldD = 0.5 - abs(fract(bldS) - 0.5);
    float bldSeam = (1.0 - smoothstep(0.05, 0.05 + bldFs, bldD)) * (1.0 - clamp(bldFs * 2.5, 0.0, 1.0));
    float bldSheet = vwHash12(vec2(floor(bldS), floor(vFacUv.y / 2.2)) + fSeedR * 7.0);
    diffuseColor.rgb *= (0.94 + 0.1 * bldSheet * (1.0 - clamp(bldFs * 2.5, 0.0, 1.0))) * (1.0 - 0.22 * bldSeam);
    facRough = 0.55;
  } else {
    diffuseColor.rgb *= 0.92 + 0.14 * vwNoise2(vFacUv * 0.35 + vFacSeed * 11.0);
  }
}`;

const FRAGMENT_ROUGH = /* glsl */ `
if (facRough >= 0.0) roughnessFactor = facRough;`;

const FRAGMENT_NORMAL = /* glsl */ `
normal = normalize(normal + (viewMatrix * vec4(facTilt, 0.0)).xyz);`;

const FRAGMENT_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += facEmis;`;

// With the sky's reflection environment three.js mirrors the sky on the glass: facWindow scales it (facEnvK).
const FRAGMENT_IBL = /* glsl */ `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
if (facOn) radiance = mix(radiance, vec3(dot(radiance, vec3(0.3, 0.59, 0.11))), 0.35 * facGloss) * facEnvK; // old glass is a dull mirror
#endif`;

/**
 * Stack the facade shading on a lit material with vertex colours.
 * @param {import('three').Material} material
 * @param {import('../../core/engine.js').Ctx} [ctx] gives the shared uniforms of `ctx.env.uniforms`
 * @returns {import('three').Material}
 */
export function applyFacadeMaterial(material, ctx) {
  const u = (ctx && ctx.env && ctx.env.uniforms) || {};
  const night = u.uNight || { value: 0 };
  extendMaterial(material, {
    id: FACADE_EXT_ID,
    uniforms: {
      ...PHOTO_UNIFORMS,
      uNight: night,
      // The sky system drives the share of lit windows; without it the windows follow the darkness.
      uWindowLight: u.uWindowLight || night,
      uFacFlood: FACADE_UNIFORMS.uFacFlood,
      uFacFloodNeva: FACADE_UNIFORMS.uFacFloodNeva,
      uFacNights: FACADE_UNIFORMS.uFacNights,
      uFacOffice: FACADE_UNIFORMS.uFacOffice,
      uFacCleaner: FACADE_UNIFORMS.uFacCleaner,
      uShopHour: SHOP_UNIFORMS.uShopHour,
      uWetness: u.uWetness || { value: 0 },
      uSnow: u.uSnow || { value: 0 },
      uTime: u.uTime || { value: 0 },
      uSkyZenith: u.uSkyZenith || { value: [0.25, 0.45, 0.8] },
      uSkyHorizon: u.uSkyHorizon || { value: [0.7, 0.8, 0.9] },
      uAmbientGround: u.uAmbientGround || { value: [0.3, 0.3, 0.28] },
      uAmbientSky: u.uAmbientSky || { value: [0.6, 0.7, 0.85] },
      uAmbientIntensity: u.uAmbientIntensity || { value: 1.5 },
      uLightDir: u.uLightDir || { value: [0.4, 0.75, 0.53] },
      uSunColor: u.uSunColor || { value: [1, 0.95, 0.88] },
      uSunIntensity: u.uSunIntensity || { value: 3 },
    },
    vertexHeader: VERTEX_HEADER,
    vertex: { begin_vertex: VERTEX_BEGIN, project_vertex: VERTEX_PROJECT },
    fragmentHeader: FRAGMENT_HEADER,
    fragment: {
      color_fragment: FRAGMENT_COLOR,
      roughnessmap_fragment: FRAGMENT_ROUGH,
      normal_fragment_maps: { after: FRAGMENT_NORMAL },
      emissivemap_fragment: FRAGMENT_EMISSIVE,
      lights_fragment_maps: { after: FRAGMENT_IBL },
    },
  });
  return material;
}

/**
 * Shadow depth material of the near building meshes (`mesh.customDepthMaterial`): iron (railings, grilles,
 * consoles, gates), which the colour shader cuts out, casts no shadow instead of a solid sheet.
 * @returns {import('three').MeshDepthMaterial}
 */
export function facadeDepthMaterial() {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  extendMaterial(m, {
    id: 'vw-facade-depth',
    vertexHeader: 'attribute vec4 aSurf;\nflat varying float vFacDepthCode;',
    vertex: { begin_vertex: { after: 'vFacDepthCode = aSurf.x;' } },
    fragmentHeader: 'flat varying float vFacDepthCode;',
    fragment: { clipping_planes_fragment: { after: 'if (abs(vFacDepthCode - 21.0) < 0.5) discard;' } },
  });
  return m;
}
