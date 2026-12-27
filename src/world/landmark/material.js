/**
 * The one lit material of every landmark model (main thread).
 *
 * A `MeshStandardMaterial` extended with `core/shader.js`, driven entirely by the vertex attributes the kit
 * writes (kit/geo.js, mats.js), so a whole model is one draw call however many materials it shows:
 * - `aCol` (sRGB albedo + ambient occlusion) and `aMat` (kind, pattern, parameter, aux);
 * - the kind sets roughness, metalness, porosity and grain: plaster, dressed and polished granite, porous
 *   limestone and Pudost stone, marble, bronze and patina, sheet iron, gilding (metal 1: it mirrors the sun and
 *   `scene.environment`, the sky), glass, cast iron, lantern glass, glaze, wood, brick, plain paint;
 * - the pattern draws fine relief by bump mapping (flutes, rustication, ashlar and brick joints, roof seams,
 *   scales, dome ribs, coffers, planks, dentils, and the windows of the far level). Lines are widened to at
 *   least a pixel and lose strength instead, and the whole pattern fades out before its period gets under a few
 *   pixels, so nothing shimmers;
 * - weather from `ctx.env`: rain darkens the porous kinds and makes everything glossier; snow settles on what faces up
 *   (ledges, cornices, sills, steps, flat tops) by the same rule and with the same look as on the ordinary houses
 *   (render/weather/snow.js), and thinly on the head, the shoulders and the arms of a statue;
 * - night (docs/style/life.md §10.2): floodlights wash the model when the street lamps are on (`uLampsOn`, with
 *   a fallback to `uNight` when no system drives the lamps), warm 3000 K `#FFE2B8` by default, with a colour and
 *   strength per model (`meta.flood`) and a weight per surface (`aux`: `g.flood(v)`); light from below, so the
 *   wash is strongest near the foot and on walls, weakest on what faces the sky; a weight above 1 is an aimed
 *   spot (no fall-off with height, up to 3.5x at weight 2); a soft cap on the luminance of the light
 *   (`FLOOD_CAP`) keeps a pale wall from burning white; sculpture is modelled by lamps standing round the
 *   model, its occlusion (`aCol.a`) keeps the folds dark; lanterns glow; window panes
 *   whose `aux` holds a lit seed come on one after another as `uWindowLight` rises;
 * - windows by day (glass.js, glazing.js): a pane that knows its place in its window mirrors the sky, the square or the
 *   houses opposite, and shows a blind, a dim room or a shop behind the glass, at every level of detail.
 *
 * - up to some 25 m plaster, granite, porous stone and brick have the grain of the photo textures (render/phototex.js, `lmPhoto`):
 *   relative colour, tilt of the normal, roughness; the procedural grain steps back there. Statues, plain marble and metal have none.
 * - photo surfaces (kit/photo.js, photos.js, docs/photos.md): what carries the pattern `photo` takes its albedo from the atlas
 *   of its landmark (`uLmPhotoMap`, one sampler; `uLmPhotoMix` 0..1 fades it in over the coarse colours of the vertices, which
 *   stay when there is no atlas). Light, shade, floodlight, fog, rain and snow fall on it as on any wall. A mosaic has a broad
 *   sheen, and its gold smalt flashes tessera by tessera in the sun as one walks past ([E], `param` = how strongly).
 *
 * Every mesh gets its own clone (`forMesh`) that shares the compiled program but has its own small uniforms:
 * the screen-door fade between levels of detail and the floodlight colour of its model.
 */
import { Color, MeshStandardMaterial, Vector2, Vector3, Vector4 } from 'three';
import { extendMaterial, cloneExtended } from '../../core/shader.js';
import { FACADE_DETAIL } from '../facade/material.js';
import { SHOP_UNIFORMS } from '../facade/hours.js';
import { PHOTO, PHOTO_UNIFORMS } from '../../render/phototex.js';
import '../../render/weather/snow.js'; // registers the vw_snow chunk
import { GLASS_GLSL, GLASS_IBL, GLASS_UNIFORMS } from './glass.js';

export const LANDMARK_EXT_ID = 'vw-landmark';

/** Default floodlight colour (3000 K) and strength. */
export const FLOOD_DEFAULT = Object.freeze({ color: '#FFE2B8', strength: 1 });

/**
 * Soft cap of the floodlight's own luminance on a surface (display units, before the night exposure): `wash` for
 * the walls a model floods, `spot` for what it aims a spot at (a weight above 1). `FLOOD_GAIN` is the light itself
 * (radiance per albedo at weight and strength 1). In photographs a pale floodlit wall reads 150-185 of 255, brightest
 * near the lamps at its foot and falling off upwards, with the folds and reveals dark; so the light stays under the
 * cap for all but the palest surfaces: a wall at the cap is one flat glow. The gilded spire or the angel on its column
 * still outshines the walls. [E], tuned on night pictures beside photographs (life.md 10.2).
 */
export const FLOOD_CAP = Object.freeze({ wash: 0.62, spot: 1.4 });
export const FLOOD_GAIN = Object.freeze({ wash: 0.75, spot: 1.1, figure: 0.58 });

const VERTEX_HEADER = /* glsl */ `
attribute vec4 aCol;
attribute vec4 aMat;
centroid varying vec4 vLmCol; // or multisampling extrapolates it past the edge of a sliver: red sparks on dark bronze
flat varying vec4 vLmMat;
varying vec2 vLmUv;
varying vec3 vLmPos;
varying vec3 vLmON;`;

const VERTEX_BEGIN = /* glsl */ `
vLmCol = aCol;
vLmMat = aMat;
vLmUv = uv;
vLmPos = position;
vLmON = objectNormal;`;

const FRAGMENT_HEADER = /* glsl */ `
uniform float uLmFlood;
uniform float uLmWin;
uniform vec2 uLmFade;
uniform vec3 uLmFloodCol;
uniform vec2 uLmFloodY;
uniform float uLmFloodAxes;
uniform vec4 uLmFloodRows;
uniform vec2 uLmFloodRake;
uniform float uWetness;
uniform float uSnow;
uniform sampler2D uLmPhotoMap;
uniform float uLmPhotoMix;
${GLASS_UNIFORMS}centroid varying vec4 vLmCol;
flat varying vec4 vLmMat;
varying vec2 vLmUv;
varying vec3 vLmPos;
varying vec3 vLmON;
#include <vw_noise>
#include <vw_snow>
#include <vw_photo>

//                                  plas  ston  poli  poro  marb  bron  pati  roof  gold  glas  iron  lamp  glaz  wood  bric  flat
const float LM_ROUGH[16] = float[16](0.92, 0.82, 0.24, 0.95, 0.52, 0.48, 0.70, 0.64, 0.30, 0.05, 0.55, 0.25, 0.28, 0.80, 0.90, 0.72);
const float LM_METAL[16] = float[16](0.00, 0.00, 0.00, 0.00, 0.00, 0.80, 0.30, 0.15, 1.00, 0.35, 0.55, 0.00, 0.00, 0.00, 0.00, 0.10);
const float LM_PORE[16]  = float[16](0.35, 0.30, 0.08, 0.45, 0.20, 0.08, 0.12, 0.04, 0.00, 0.00, 0.04, 0.00, 0.04, 0.30, 0.40, 0.08);

float lmKind;
float lmPat;
float lmRough;
float lmMetal;
float lmAo;
float lmWet;
vec3 lmAlbedo;
vec2 lmGrad;      // slope of the relief along uv (metres of height per uv unit)
vec3 lmEmit;
uniform mat3 normalMatrix;
vec3 lmTilt = vec3(0.0); // tilt of the normal by the photograph, in the space of the model
float lmPk = 0.0;        // how much of the photograph there is, 0..1

vec3 lmToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}

// A line of half width hw at distance d, with px = size of a pixel in the same unit: widened to a pixel, and
// weaker instead of thinner, so it never flickers.
float lmLine(float d, float hw, float px) {
  float w = max(hw, px);
  return (1.0 - smoothstep(0.5 * w, w, d)) * min(1.0, hw / max(px, 1e-5));
}

// The relief of a pattern: x = height in metres (negative = groove), y = albedo factor, z = mortar share.
// px = pixel footprint in uv units.
vec3 lmRelief(vec2 uv, float pat, float par, vec2 px) {
  if (pat < 1.5) {
    // flutes round a shaft: uv.x 0..1 around, param = number of flutes
    float n = max(par, 1.0);
    float p = fract(uv.x * n);
    float q = 1.0 - (2.0 * p - 1.0) * (2.0 * p - 1.0);
    float arris = lmLine(min(p, 1.0 - p), 0.03, px.x * n);
    return vec3(-0.02 * q, 1.0 - 0.12 * q + 0.06 * arris, 0.0);
  }
  if (pat < 2.5) {
    // rustication: horizontal grooves every param cm (uv.y metres)
    float c = max(par, 5.0) * 0.01;
    float p = fract(uv.y / c);
    float d = min(p, 1.0 - p) * c;
    float g = lmLine(d, 0.03, px.y);
    return vec3(-0.025 * g, 1.0 - 0.28 * lmLine(d, 0.012, px.y), 0.0);
  }
  if (pat < 4.5) {
    // ashlar (param = course cm) or brick (param = course mm / 2)
    // (ashlar with param - 200: rough blocks, whose dark open joints and differing tones read from across a square;
    // brick with param - 200: glazed facing brick laid with wide raked joints, read from across a street)
    bool brick = pat > 3.5, split = !brick && par > 200.0, raked = brick && par > 200.0;
    float c = brick ? max(raked ? par - 200.0 : par, 10.0) * 0.002 : max(split ? par - 200.0 : par, 5.0) * 0.01;
    float L = brick ? c * 3.45 : split ? c * 1.518 : c * 2.2;
    float j = raked ? 0.01 : brick ? 0.005 : split ? 0.013 : 0.004;
    float row = floor(uv.y / c);
    float x = uv.x + mod(row, 2.0) * 0.5 * L;
    float col = floor(x / L);
    float py = fract(uv.y / c) * c, pxl = fract(x / L) * L;
    float m = max(lmLine(min(py, c - py), j, px.y), lmLine(min(pxl, L - pxl), j, px.x));
    float tint = 1.0 + (brick ? 0.16 : split ? 0.24 : 0.07) * (vwHash12(vec2(row, col)) - 0.5);
    return vec3((split ? -0.014 : -0.008) * m, tint * (brick ? 1.0 : 1.0 - (split ? 0.6 : 0.3) * m), brick ? m : 0.0);
  }
  if (pat < 5.5) {
    // standing seams every param cm along uv.x
    float s = max(par, 10.0) * 0.01;
    float p = fract(uv.x / s);
    float d = min(p, 1.0 - p) * s;
    float r = lmLine(d, 0.012, px.x);
    return vec3(0.018 * r, 1.0 + 0.08 * r, 0.0);
  }
  if (pat < 6.5) {
    // fish scales of param cm
    float s = max(par, 5.0) * 0.01;
    float row = floor(uv.y / s);
    float u = fract(uv.x / s + 0.5 * mod(row, 2.0)) - 0.5;
    float v = fract(uv.y / s);
    float d = length(vec2(u, min(v - 0.5, 0.0)));
    float e = lmLine(abs(0.5 - d) * s, 0.008, max(px.x, px.y));
    return vec3(-0.006 * e + 0.004 * (0.5 - d), 1.0 - 0.25 * e, 0.0);
  }
  if (pat < 7.5) {
    // raised ribs round a dome: uv.x 0..1 around, param = number of ribs
    float n = max(par, 1.0);
    float p = fract(uv.x * n);
    float d = min(p, 1.0 - p);
    float r = 1.0 - smoothstep(0.0, max(0.05, px.x * n * 1.5), d);
    return vec3(0.05 * r, 1.0 + 0.1 * r, 0.0);
  }
  if (pat < 8.5) {
    // coffers of param dm
    float s = max(par, 2.0) * 0.1;
    vec2 q = fract(uv / s);
    float d = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)) * s;
    float sunk = smoothstep(0.1 * s, 0.17 * s, d);
    return vec3(-0.06 * sunk, 1.0 - 0.16 * sunk, 0.0);
  }
  if (pat < 9.5) {
    // planks of param cm along uv.x
    float w = max(par, 4.0) * 0.01;
    float p = fract(uv.x / w);
    float d = min(p, 1.0 - p) * w;
    float g = lmLine(d, 0.004, px.x);
    float tint = 1.0 + 0.12 * (vwHash12(vec2(floor(uv.x / w), 3.7)) - 0.5);
    return vec3(-0.006 * g, tint * (1.0 - 0.45 * g), 0.0);
  }
  if (pat < 10.5) {
    // dentils: dark slots every param cm along uv.x
    float s = max(par, 2.0) * 0.01;
    float p = fract(uv.x / s);
    float slot = smoothstep(0.52, 0.58, p) * (1.0 - smoothstep(0.94, 1.0, p));
    return vec3(-0.04 * slot, 1.0 - 0.6 * slot, 0.0);
  }
  return vec3(0.0, 1.0, 0.0);
}

// Period of a pattern along u and v in uv units (0 = none): the relief fades out before it is under ~3 pixels.
vec2 lmPeriod(float pat, float par) {
  if (pat < 0.5) return vec2(0.0);
  if (pat < 1.5) return vec2(1.0 / max(par, 1.0), 0.0);
  if (pat < 2.5) return vec2(0.0, max(par, 5.0) * 0.01);
  if (pat < 3.5) return vec2(0.0, max(par > 200.0 ? par - 200.0 : par, 5.0) * 0.01);
  if (pat < 4.5) return vec2(0.0, max(par > 200.0 ? par - 200.0 : par, 10.0) * 0.002);
  if (pat < 5.5) return vec2(max(par, 10.0) * 0.01, 0.0);
  if (pat < 6.5) return vec2(max(par, 5.0) * 0.01);
  if (pat < 7.5) return vec2(1.0 / max(par, 1.0), 0.0);
  if (pat < 8.5) return vec2(max(par, 2.0) * 0.1);
  if (pat < 9.5) return vec2(max(par, 4.0) * 0.01, 0.0);
  if (pat < 10.5) return vec2(max(par, 2.0) * 0.01, 0.0);
  return vec2(1.0, 1.0);
}
${GLASS_GLSL}
// The crystal of a stone a point lies in, f of them to the metre. The lattice stands askew and is warped: parallel to
// the axes a flat face would cut it into squares, like the pixels of a picture.
vec3 lmCrystal(vec3 p, float f) {
  vec3 q = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * p * f;
  return floor(q + 1.1 * (vwNoise3(q * 0.9) - 0.5));
}
// The photograph on a surface: cut along the uv where they are metres (blocks, brick), so that every block has
// its own piece; else laid flat on the side of the model the surface faces most. Sets lmPk and
// lmTilt (or adds to lmGrad) and the roughness, returns the relative colour. k: vwPhotoNear.
vec3 lmPhoto(int kind, float pat, float par, vec3 albedo, float k) {
  if (!(k > 0.0) || pat > 10.5) return vec3(1.0);
  float red = albedo.r / max(albedo.g, 0.004);
  int layer = -1;
  float amt = 0.8, tilt = 1.0;
  if (kind == 0) layer = ${PHOTO.plaster};
  else if (kind == 1 || kind == 2) {
    // (plain stone with a parameter: a figure, a boulder or a pedestal with crystals of its own)
    if (pat < 0.5 && par > 0.5) return vec3(1.0);
    bool sand = albedo.g > 0.72 * albedo.r && albedo.b < 0.78 * albedo.g;
    layer = sand ? ${PHOTO.limestone} : red > 1.15 ? ${PHOTO.graniteRed} : ${PHOTO.graniteGrey};
    if (kind == 2) { amt = 0.6; tilt = 0.08; }
  } else if (kind == 3) { layer = ${PHOTO.limestone}; amt = 1.0; }
  // (the brick of the landmarks is smooth facing brick with even courses: it keeps the drawn joints and takes only a
  // fine grain, its own piece on every brick; the photo of the old wall, PHOTO.brick, is for ordinary houses)
  else if (kind == 14) { layer = ${PHOTO.plasterRough}; amt = 0.8; tilt = 0.6; }
  else if (kind == 4 && pat > 2.5 && pat < 3.5) { layer = ${PHOTO.plaster}; amt = 0.6; tilt = 0.35; } // weathered marble slabs; statues stay as they are
  if (layer < 0) return vec3(1.0);
  VwPhoto ph;
  lmPk = k;
  if (pat > 2.5 && pat < 4.5) {
    vec2 q = vLmUv, cut = vec2(0.0);
    bool split = par > 200.0;
    float c = pat > 3.5 ? max(par > 200.0 ? par - 200.0 : par, 10.0) * 0.002 : max(split ? par - 200.0 : par, 5.0) * 0.01;
    float L = pat > 3.5 ? c * 3.45 : split ? c * 1.518 : c * 2.2;
    float row = floor(q.y / c);
    cut = vwHash22(vec2(floor((q.x + mod(row, 2.0) * 0.5 * L) / L), row) + 0.5);
    ph = vwPhoto(layer, q, dFdx(vLmUv), dFdy(vLmUv), vec2(1.0, 0.0), cut, k);
    lmGrad -= ph.tilt * tilt; // the slope of the relief; NORMAL_FRAGMENT turns it into the normal
  } else {
    // (a little in favour of z: the walls of an octagon stand just between two sides)
    vec3 n = abs(vLmON) * vec3(1.0, 1.0, 1.07);
    vec3 X = dFdx(vLmPos), Y = dFdy(vLmPos);
    vec2 q, dx, dy;
    bool top = n.y > n.x && n.y > n.z, side = !top && n.x > n.z;
    if (top) { q = vLmPos.xz; dx = X.xz; dy = Y.xz; }
    else if (side) { q = vLmPos.zy; dx = X.zy; dy = Y.zy; }
    else { q = vLmPos.xy; dx = X.xy; dy = Y.xy; }
    // Porous stone is carved into figures and capitals too: on what turns away from the axes the photo would be drawn
    // out into streaks and its pits would eat the modelling, so there it fades (a flat wall keeps all of it).
    if (kind == 3) {
      float flatness = smoothstep(0.86, 0.985, max(n.x, max(n.y, n.z)) / max(length(vLmON), 1e-4));
      lmPk = k *= mix(0.25, 1.0, flatness);
      tilt = 0.55 * flatness;
    }
    if (kind == 0) ph = vwPhotoSpread(layer, q, dx, dy, k);
    else ph = vwPhoto(layer, q, dx, dy, vec2(1.0, 0.0), vec2(0.0), k);
    vec2 t = ph.tilt * tilt;
    lmTilt = top ? vec3(t.x, 0.0, t.y) : side ? vec3(0.0, t.y, t.x) : vec3(t, 0.0);
  }
  lmRough = clamp(lmRough + ph.rough * (kind == 2 ? 0.2 : 1.0), 0.05, 1.0);
  return mix(vec3(1.0), ph.col, amt);
}
// Grain of a kind on the object-space position p; fp = size of a pixel in metres.
float lmGrain(int k, vec3 p, float fp) {
  float fine = 1.0 - smoothstep(0.01, 0.05, fp);
  float speck = 1.0 - smoothstep(0.005, 0.025, fp); // crystals of a centimetre: gone before they flicker
  float mid = 1.0 - smoothstep(0.08, 0.4, fp);
  float big = vwNoise3(p * 0.45) - 0.5;
  if (k == 0) return 1.0 + 0.10 * big + 0.05 * mid * (vwNoise3(p * 3.1) - 0.5);
  if (k == 1) return 1.0 + 0.06 * big + 0.16 * speck * (vwHash13(lmCrystal(p, 125.0)) - 0.5);
  if (k == 2) return 1.0 + 0.05 * big + 0.24 * speck * (vwHash13(lmCrystal(p, 100.0)) - 0.5);
  if (k == 3) return 1.0 + 0.10 * big + 0.14 * mid * (vwNoise3(p * 6.0) - 0.5) - 0.12 * fine * step(0.8, vwHash13(lmCrystal(p, 40.0)));
  if (k == 4) return 1.0 + 0.06 * big + 0.10 * mid * (abs(sin(p.x * 2.1 + p.y * 1.3 + 6.0 * vwNoise3(p * 0.8))) - 0.5);
  if (k == 5 || k == 6) return 1.0 + 0.12 * big;
  if (k == 7) return 1.0 + 0.08 * big;
  if (k == 13) return 1.0 + 0.10 * mid * (vwNoise2(vec2(p.x * 30.0 + p.z * 30.0, p.y * 1.5)) - 0.5);
  return 1.0;
}
`;

const COLOR_FRAGMENT = /* glsl */ `
{
  lmKind = floor(vLmMat.x + 0.5);
  lmPat = floor(vLmMat.y + 0.5);
  int lmK = int(clamp(lmKind, 0.0, 15.0));
  lmRough = LM_ROUGH[lmK];
  lmMetal = LM_METAL[lmK];
  lmAo = vLmCol.a;
  lmAlbedo = lmToLinear(clamp(vLmCol.rgb, 0.0, 1.0));
  lmGrad = vec2(0.0);
  lmEmit = vec3(0.0);
  vec2 lmFw = max(fwidth(vLmUv), vec2(1e-6));
  vec2 lmPhDx = dFdx(vLmUv), lmPhDy = dFdy(vLmUv); // for the photograph: taken here, outside every branch
  float lmFp = length(fwidth(vLmPos));
  vec3 lmGN = (vec4(vNormal, 0.0) * viewMatrix).xyz;
  float lmGl = dot(lmGN, lmGN);
  lmGN = lmGl > 1e-12 ? lmGN * inversesqrt(lmGl) : vec3(0.0, 1.0, 0.0);
#ifdef USE_ALPHATEST
  vec3 lmPhC = vec3(1.0); // inscriptions
#else
  vec3 lmPhC = lmPhoto(lmK, lmPat, vLmMat.z, lmAlbedo, vwPhotoNear(cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz));
#endif
  lmAlbedo *= mix(lmGrain(lmK, vLmPos, lmFp), 1.0, lmK == 3 ? 0.4 * lmPk : lmPk); // (Pudost stone keeps most of its pits and stains)
  if ((lmK == 1 || lmK == 2) && lmPat < 0.5 && vLmMat.z > 2.5) {
    // plain (or polished) stone with param 3: cut coarse granite, crystals of 7 mm and black flecks, clouded further away. The
    // lattice stands askew and is warped: parallel to the axes a flat face would cut it into squares
    vec3 q = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * vLmPos, w = q + 0.0076 * (vwNoise3(q * 64.0) - 0.5);
    // (as the crystals fade into one another the clouds take over, or a slanting face looks bare beside one seen square)
    float fine = 1.0 - smoothstep(0.004, 0.016, lmFp);
    lmAlbedo *= 1.0 + 0.85 * fine * (0.5 * (vwHash13(floor(w * 150.0)) - 0.5) - 0.62 * (step(0.75, vwHash13(floor(w.yzx * 124.0 + 11.0))) - 0.25))
      + (0.6 - 0.26 * fine) * (1.0 - smoothstep(0.018, 0.06, lmFp)) * (vwNoise3(q * 48.0) - 0.5) + 0.2 * (1.0 - smoothstep(0.05, 0.2, lmFp)) * (vwNoise3(q * 5.0) - 0.5);
  } else if (lmK == 1 && lmPat < 0.5 && vLmMat.z > 1.5) {
    // plain stone with param 2: a boulder of coarse granite, its crystals read from across a square
    lmAlbedo *= 1.0 + 0.55 * (1.0 - smoothstep(0.02, 0.06, lmFp)) * (vwHash13(floor(vLmPos * 30.0)) - 0.5) + 0.5 * (1.0 - smoothstep(0.04, 0.13, lmFp)) * (vwNoise3(vLmPos * 11.0) - 0.5);
  }
#ifndef USE_ALPHATEST
  if (lmK == 9 && lmPat > 15.5) {
    lmWindow(max(lmFw.x, lmFw.y));
  } else if (lmK == 9 && lmPat < 0.5) {
    // glass without a window: roof lights, curved glass
    lmEnvK = 2.2;
  } else
#endif
  if (lmPat > 39.5 && lmK != 9) {
    // a photograph (kit/photo.js): its colours over the coarse ones of the vertices, which stay where the atlas is not
    // (yet) there and outside the shape it was cut to (alpha)
#ifndef USE_ALPHATEST
    if (uLmPhotoMix > 0.0) {
      vec4 lmPhT = textureGrad(uLmPhotoMap, vLmUv, lmPhDx, lmPhDy);
      lmAlbedo = mix(lmAlbedo, lmPhT.rgb, clamp(lmPhT.a * uLmPhotoMix, 0.0, 1.0));
    }
    if (lmK == 12) {
      // a mosaic: thousands of small mirrors, each set a little askew. From afar a broad sheen; near, the tesserae
      // (14 mm) catch the sun one by one. Gold smalt (yellow and saturated: red over green over hardly any blue) is
      // half a metal and flashes as one walks past. All [E], tuned on the west front of the Savior on Blood.
      float lmPhN = 1.0 - smoothstep(0.004, 0.014, lmFp);
      float lmPhM = max(lmAlbedo.r, 1e-3), lmPhQ = lmAlbedo.g / lmPhM;
      float lmPhGold = (vLmMat.z / 255.0) * smoothstep(0.22, 0.45, (min(lmAlbedo.r, lmAlbedo.g) - lmAlbedo.b) / lmPhM)
        * smoothstep(0.38, 0.5, lmPhQ) * (1.0 - smoothstep(0.78, 0.92, lmPhQ)) * smoothstep(0.03, 0.12, lmAlbedo.g);
      vec3 lmPhC3 = floor(vLmPos * 70.0);
      lmTilt = (vec3(vwHash13(lmPhC3), vwHash13(lmPhC3 + 17.0), vwHash13(lmPhC3 + 41.0)) - 0.5) * (0.45 * lmPhN) * mix(0.4, 1.0, lmPhGold);
      lmPk = max(lmPk, 0.001);
      lmMetal = 0.35 * lmPhGold;
      lmRough = mix(0.5, mix(0.42, 0.27, lmPhN), lmPhGold);
    }
#endif
  } else if (lmPat > 10.5) {
    // far level: window openings (uv.x = bays, uv.y = storeys), lit at night
    float wsh = floor(vLmMat.z / 16.0) / 15.0, hsh = mod(vLmMat.z, 16.0) / 15.0;
    vec2 q = fract(vLmUv) - 0.5;
    vec2 cov = vec2(
      1.0 - smoothstep(0.5 * wsh - 0.5 * lmFw.x, 0.5 * wsh + 0.5 * lmFw.x, abs(q.x)),
      1.0 - smoothstep(0.5 * hsh - 0.5 * lmFw.y, 0.5 * hsh + 0.5 * lmFw.y, abs(q.y)));
    float win = cov.x * cov.y;
    float lmFarW = smoothstep(0.35, 0.7, max(lmFw.x, lmFw.y));
    win = mix(win, wsh * hsh, lmFarW);
#ifdef USE_ALPHATEST
    lmAlbedo = mix(lmAlbedo, vec3(0.012, 0.014, 0.018), win * 0.9);
    float lmFarN = 1.0;
#else
    // an opening without glass ("open" of the kit's facade) is the wall behind it, in shade
    bool lmFarO = lmPat > 16.5;
    lmAlbedo = lmFarO ? lmAlbedo * (1.0 - 0.6 * win) : mix(lmAlbedo, lmFarWindow(int(lmPat - 10.5), floor(vLmUv), lmFarW), win * 0.9);
    float lmFarD = lmFarO ? 0.0 : lmDay();
    float lmFarN = lmFarO ? 0.0 : 1.0 - lmFarD;
    lmEnvK = lmFarO ? 1.0 : mix(1.0, 1.8, win);
    // from afar the panes mirror the sky over the opposite roofs or the roofs themselves, in the dusk too
    if (!lmFarO) lmEmit += win * mix(0.12, 0.05, lmFarD) * mix(uSkyHorizon, uSkyZenith, 0.35) * lmAo;
#endif
    lmRough = mix(lmRough, 0.2, lmPat > 16.5 ? 0.0 : win);
    float seed = vwHash12(floor(vLmUv) + floor(vLmPos.xz * 0.01) * 17.0);
    float lit = step(seed, uLmWin * 0.55);
    lmEmit += vec3(1.0, 0.72, 0.42) * 0.36 * lmFarN * win * mix(lit, uLmWin * 0.55, lmFarW);
  } else if (lmPat > 0.5) {
    vec2 per = lmPeriod(lmPat, vLmMat.z);
    vec2 ratio = vec2(per.x > 0.0 ? lmFw.x / per.x : 0.0, per.y > 0.0 ? lmFw.y / per.y : 0.0);
    float fade = 1.0 - smoothstep(0.22, 0.45, max(ratio.x, ratio.y));
    if (fade > 0.0) {
      vec2 e = max(lmFw * 0.5, vec2(1e-4));
      vec3 r0 = lmRelief(vLmUv, lmPat, vLmMat.z, lmFw);
      vec3 ru = lmRelief(vLmUv + vec2(e.x, 0.0), lmPat, vLmMat.z, lmFw);
      vec3 rv = lmRelief(vLmUv + vec2(0.0, e.y), lmPat, vLmMat.z, lmFw);
      lmGrad += fade * vec2((ru.x - r0.x) / e.x, (rv.x - r0.x) / e.y);
      float shade = mix(1.0, r0.y, fade);
      lmAlbedo *= shade;
      // brick mortar is lighter than the brick
      lmAlbedo = mix(lmAlbedo, vec3(0.30, 0.28, 0.25), r0.z * fade * 0.8);
      // in the grooves less sky reaches
      lmAo *= mix(1.0, clamp(1.0 + r0.x * 12.0, 0.6, 1.0), fade);
    }
    if (lmPat > 3.5 && lmPat < 4.5) lmAlbedo = mix(lmAlbedo, mix(lmAlbedo, vec3(0.30, 0.28, 0.25), 0.18), 1.0 - fade);
  }
  lmAlbedo *= lmPhC;
  // patina gathers in the folds
  if (lmK == 6) lmAlbedo = mix(lmAlbedo, lmAlbedo * vec3(0.75, 1.15, 1.05), clamp(1.0 - lmAo, 0.0, 1.0) * 1.5);
  // rain: porous kinds darken, everything gets glossier, most on what faces up
  float up = clamp(lmGN.y, 0.0, 1.0);
  lmWet = uWetness * (0.55 + 0.45 * up);
  lmAlbedo *= 1.0 - LM_PORE[lmK] * lmWet;
  lmRough = mix(lmRough, lmRough * 0.35, lmWet * (lmK == 9 ? 0.0 : 1.0));
  // snow on what faces up (not on glass or lanterns), as on the houses (vwSnowOn)
  float snow = 0.0;
  float lmFold = fwidth(lmGN.y);
  if (uSnow > 0.003 && lmGN.y > 0.1 && lmK != 9 && lmK != 11) {
    // sculpture: the kinds a statue is made of, or stone with param 1 (see the floodlight below). It is steep, smooth and
    // swept by the wind: snow keeps to the head, the shoulders and the arms, and lies thinner; a flat slab of marble or a
    // gilded ledge holds as much as any other
    bool lmFig = lmK == 4 || lmK == 5 || lmK == 6 || lmK == 8 || ((lmK == 1 || lmK == 2) && lmPat < 0.5 && vLmMat.z > 0.5);
    float lmFlat = smoothstep(0.45, 0.75, lmGN.y);
    // (folds and locks finer than a pixel: their mean, or the figure is strewn with white dots)
    if (lmFig) lmFlat = mix(smoothstep(0.5, 0.82, lmGN.y), 0.25 * smoothstep(0.1, 0.9, lmGN.y), smoothstep(0.1, 0.4, lmFold));
    vec2 lmSn = vwSnowOn((cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz).xz, uSnow * (lmFig ? 0.8 : 1.0), lmFlat);
    // (in a deep fold and under a vault less falls)
    snow = lmSn.x * (0.4 + 0.6 * smoothstep(0.35, 0.8, lmAo));
    lmAlbedo = mix(lmAlbedo, vwSnowColor(lmSn.y), snow);
    lmRough = mix(lmRough, 0.9, snow);
    lmMetal *= 1.0 - snow;
    // it levels the joints and the grain and is bright in itself: less of the shade of the corners
    lmGrad *= 1.0 - snow;
    lmTilt *= 1.0 - snow;
    lmAo = mix(lmAo, 1.0, 0.6 * snow);
  }
  // ambient occlusion also darkens a little in direct light
  diffuseColor.rgb *= lmAlbedo * mix(1.0, lmAo, 0.3);

  // night
  float aux = vLmMat.w;
  if (lmK == 9) {
    // window glass: aux 1..255 = a pane that is lit at night, in the order of its seed
    // (a pane that knows its place has shown its lit room above: lmWindow)
    if (aux > 0.5 && lmPat < 15.5) {
      float s = aux / 255.0;
      float lit = step(s, uLmWin);
      vec3 lamp = mix(vec3(1.0, 0.74, 0.42), vec3(1.0, 0.88, 0.7), fract(s * 7.31));
      // a lit room is no lamp: photographs show panes of 120-190 of 255, uneven (ceiling, curtain, furniture)
      float room = 0.8 + 0.4 * vwNoise3(vec3(vLmPos.xz * 0.9, vLmPos.y * 1.3) + s * 40.0);
      lmEmit += lamp * lit * (0.2 + 0.24 * fract(s * 3.7)) * room;
    }
    // the frame the shader draws has the floodlight weight of a built one
    if (lmFrameF > 0.0) {
      aux = 100.0;
      lmAlbedo = lmFrameC;
    }
  } else if (lmK == 11) {
    // lantern glass glows with the street lamps
    lmEmit += vec3(1.0, 0.82, 0.58) * 3.0 * uLmFlood * (aux / 127.5);
  }
  if (lmK != 11 && (lmK != 9 || lmFrameF > 0.0) && aux > 0.5 && uLmFlood > 0.0) {
    float h = clamp((vLmPos.y - uLmFloodY.x) * uLmFloodY.y, 0.0, 1.0);
    // a weight above 1 is an aimed spot: it does not fade with height and grows faster than the weight, so
    // that 2 (a figure on top of a column) outshines the washed walls even in dark bronze
    float fw = aux / 127.5;
#ifdef USE_ALPHATEST
    // gilt letters: no projector is aimed at them (the weight of a gilded spire), they burned like the letters of a shop sign
    if (lmK == 8) fw = min(fw, 0.12);
#endif
    float spot = clamp(fw - 1.0, 0.0, 1.0);
    // the lamps stand at the foot of the wall: most light low down, a third of it under the cornice, in soft scallops
    // of one lamp every 3.6 m that run into one another higher up
    float wash = mix(1.35, 0.42, smoothstep(0.0, 1.0, h));
    vec2 beat = 0.5 - 0.5 * cos(vLmPos.xz * 1.745);
    float dip = mix(beat.y, beat.x, clamp(vLmON.z * vLmON.z / max(dot(vLmON.xz, vLmON.xz), 1e-6), 0.0, 1.0));
    wash *= 1.0 - 0.42 * dip * (1.0 - smoothstep(0.05, 0.5, h)) * (1.0 - smoothstep(0.6, 1.8, lmFp));
    float prof = mix(wash, 1.0, spot);
    fw += spot * 1.5;
    float face = mix(1.0, 0.3, smoothstep(0.35, 0.9, lmGN.y));
    // from below: soffits and the undersides of cornices catch more; and the rows of lamps stand square to the fronts,
    // so the flanks of a round column are dimmer than its face, or a colonnade reads as one flat sheet
    face *= 1.0 + 0.3 * smoothstep(0.15, 0.9, -lmGN.y);
    face *= 1.0 - 0.35 * clamp(2.0 * abs(vLmON.x * vLmON.z) / max(dot(vLmON, vLmON), 1e-6), 0.0, 1.0);
    if (uLmFloodRake.x > 0.0) {
      // a front with its rows of lamps named (meta.flood.rows): the first stands on the ground, uLmFloodRake.x before the wall,
      // and each cornice named after it throws its shadow on what stands above it and gives way to light from steeply below.
      // So the undersides burn, what leans back goes dark and a relief is drawn by its shadows instead of drowning in an
      // even glow; the wash starts anew above every row
      vec4 lmR = step(uLmFloodRows, vec4(vLmPos.y)), lmU = mix(uLmFloodRows, vec4(1e4), lmR);
      lmR *= uLmFloodRows;
      float base = max(max(lmR.x, lmR.y), max(lmR.z, lmR.w));
      float top = min(min(min(lmU.x, lmU.y), min(lmU.z, lmU.w)), uLmFloodY.x + 1.0 / uLmFloodY.y);
      float s = max(vLmPos.y - base, 0.0), q = clamp(s / max(top - base, 1.0), 0.0, 1.0);
      vec3 on = vLmON * inversesqrt(max(dot(vLmON, vLmON), 1e-12));
      // how much of the lamps a wall that faces sideways gets: uLmFloodRake.y (1: lamps before every side)
      float level = max(max(on.z, uLmFloodRake.y * max(abs(on.x), abs(on.z))), 0.0) + 0.4 * min(abs(on.x), abs(on.z)) * step(0.0, on.z + uLmFloodRake.y);
      bool foot = base <= uLmFloodRows.x;
      float steep = foot ? clamp(s / uLmFloodRake.x, 0.15, 1.5) : 1.25;
      wash = foot ? mix(1.35, 0.6, smoothstep(0.0, 1.0, q)) * (1.0 - 0.35 * dip * (1.0 - smoothstep(0.1, 0.6, q)) * (1.0 - smoothstep(0.6, 1.8, lmFp)))
        : mix(0.22, 1.05, smoothstep(0.0, 1.3, s)) * mix(1.0, 0.7, q);
      prof = mix(wash, 1.0, spot);
      face = 0.1 + 0.9 * clamp(level - on.y * steep, 0.0, 1.5);
    }
    // the lamps do not reach into the folds; after the cap, which would even them out
    float fold = mix(1.0, lmAo, 0.8);
    float gain = mix(${FLOOD_GAIN.wash.toFixed(3)}, ${FLOOD_GAIN.spot.toFixed(3)}, spot);
    vec3 lmFlA = lmAlbedo;
    // sculpture (marble, bronze, patina, gilding) is modelled by three lamps on the ground round it, a strong one,
    // one of half its light and a weak one, so that every side has light and shade (a ring of equal lamps made a
    // statue one flat white shape). Several statues in one model have an axis each (meta.flood.axes): then uv is the
    // offset from it, and each has its lamps turned another way. A statue of granite is plain stone or polished
    // granite with param 1: it keeps its grain and is modelled too
    if (lmK == 4 || lmK == 5 || lmK == 6 || lmK == 8 || ((lmK == 1 || lmK == 2) && vLmMat.y < 0.5 && vLmMat.z > 0.5)) {
      vec2 axis = uLmFloodAxes > 0.5 && vLmMat.y < 0.5 ? floor(vLmPos.xz - vLmUv + 0.5) : vec2(0.0);
      float turn = 0.75 + (dot(axis, axis) > 0.0 ? 6.2832 * vwHash12(axis) : 0.0);
      vec3 lmOn = vLmON * inversesqrt(max(dot(vLmON, vLmON), 1e-12));
      // a boulder or a granite pedestal stands on the ground among the lamps, a figure stands above them
      vec2 lamp = lmK < 3 ? vec2(0.985, -0.17) : vec2(0.857, -0.515);
      vec3 lam = max(vec3(
        dot(lmOn, vec3(lamp.x * sin(turn), lamp.y, lamp.x * cos(turn))),
        dot(lmOn, vec3(lamp.x * sin(turn + 2.2), lamp.y, lamp.x * cos(turn + 2.2))),
        dot(lmOn, vec3(lamp.x * sin(turn - 2.0), lamp.y, lamp.x * cos(turn - 2.0)))), 0.0);
      face = 0.1 + dot(lam, vec3(1.25, 0.7, 0.45));
      fold = mix(1.0, lmAo, 0.75);
      gain = mix(${FLOOD_GAIN.figure.toFixed(3)} * (lmK == 4 ? 1.0 : 1.7), ${FLOOD_GAIN.spot.toFixed(3)}, spot);
      // bronze is nearly black by its colour; at night it is drawn by the sheen where it faces a lamp: in photographs
      // 0.14-0.28 of the lit stone under it, with bright edges
      if (lmK == 5 || lmK == 6) lmFlA += vec3(0.105, 0.1, 0.088) * (0.12 + dot(lam * lam * lam, vec3(1.0, 0.7, 0.5)));
    }
    vec3 lmFl = lmFlA * uLmFloodCol * fw * prof * face * uLmFlood * (1.0 - 0.6 * snow) * gain;
    // the soft cap (FLOOD_CAP): a pale wall in the floodlight glows, it does not burn white at close range
    float lmFlL = dot(lmFl, vec3(0.2126, 0.7152, 0.0722));
    float lmFlCap = mix(${FLOOD_CAP.wash.toFixed(3)}, ${FLOOD_CAP.spot.toFixed(3)}, spot);
    lmEmit += lmFl * fold * inversesqrt(1.0 + lmFlL * lmFlL * (1.0 / (lmFlCap * lmFlCap))) * (lmK == 9 ? lmFrameF : 1.0);
  }
}`;

const NORMAL_FRAGMENT = /* glsl */ `
{
  // bump mapping from the slope of the relief along uv (after three's perturbNormalArb). The derivatives are
  // taken outside the branch: inside it (non-uniform control flow) they are undefined, and SwiftShader gives
  // zeros there, which made normalize(0) = NaN and blacked out the whole post-processed frame.
  vec3 lmSp = -vViewPosition;
  vec3 lmSx = dFdx(lmSp), lmSy = dFdy(lmSp);
  vec2 lmUx = dFdx(vLmUv), lmUy = dFdy(vLmUv);
  // a vertex without a normal (the kit fixes them, this is the last guard): the flat normal of the face
  if (!(dot(vNormal, vNormal) > 1e-12)) {
    vec3 lmF = cross(lmSx, lmSy);
    normal = dot(lmF, lmF) > 1e-30 ? normalize(lmF) : vec3(0.0, 0.0, 1.0);
  }
  if (lmGrad.x != 0.0 || lmGrad.y != 0.0) {
    vec2 lmDH = vec2(dot(lmGrad, lmUx), dot(lmGrad, lmUy));
    vec3 lmR1 = cross(lmSy, normal), lmR2 = cross(normal, lmSx);
    float lmDet = dot(lmSx, lmR1) * faceDirection;
    vec3 lmG = (lmDet < 0.0 ? -1.0 : 1.0) * (lmDH.x * lmR1 + lmDH.y * lmR2);
    vec3 lmNb = abs(lmDet) * normal - lmG;
    float lmL2 = dot(lmNb, lmNb);
    if (lmL2 > 1e-30) normal = lmNb * inversesqrt(lmL2);
  }
  if (lmPk > 0.0) normal = normalize(normal + normalMatrix * (lmTilt * (1.0 - 0.6 * uWetness)));
}`;

/**
 * The extension code; the uniforms are filled in per material.
 * @param {Object} uniforms
 */
function extension(uniforms) {
  return {
    id: LANDMARK_EXT_ID,
    uniforms,
    vertexHeader: VERTEX_HEADER,
    vertex: { begin_vertex: VERTEX_BEGIN },
    fragmentHeader: FRAGMENT_HEADER,
    fragment: {
      clipping_planes_fragment: /* glsl */ `
if (uLmFade.y != 0.0) {
  // screen-door cross-fade between two levels of detail: complementary pixel sets
  float lmH = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (uLmFade.y > 0.0 ? lmH >= uLmFade.x : lmH < uLmFade.x) discard;
}`,
      // inscriptions: the empty texels of the atlas are black, a mip level mixes them into the letters: take them out again,
      // and give the thinned strokes a little of their weight back
      map_fragment: { after: /* glsl */ `
#ifdef USE_ALPHATEST
{
  vec2 lmTq = vMapUv * vec2(textureSize(map, 0));
  float lmTl = 0.5 * log2(max(1.0, max(dot(dFdx(lmTq), dFdx(lmTq)), dot(dFdy(lmTq), dFdy(lmTq)))));
  sampledDiffuseColor.rgb = min(sampledDiffuseColor.rgb / max(sampledDiffuseColor.a, 0.004), vec3(1.0));
  diffuseColor = vec4(diffuse * sampledDiffuseColor.rgb, min(sampledDiffuseColor.a * (1.0 + 0.15 * lmTl), 1.0));
}
#endif` },
      color_fragment: COLOR_FRAGMENT,
      roughnessmap_fragment: 'roughnessFactor = lmRough;',
      metalnessmap_fragment: 'metalnessFactor = lmMetal;',
      normal_fragment_maps: NORMAL_FRAGMENT,
      lights_fragment_maps: { after: GLASS_IBL },
      // the floodlight falls on what the atlas draws (the numerals and hands of a dial), not on the white quad under it
      emissivemap_fragment: '#ifdef USE_MAP\n  totalEmissiveRadiance += lmEmit * sampledDiffuseColor.rgb;\n#else\n  totalEmissiveRadiance += lmEmit;\n#endif',
      aomap_fragment: 'reflectedLight.indirectDiffuse *= lmAo;\nreflectedLight.indirectSpecular *= mix(1.0, lmAo, 0.8);',
    },
  };
}

/**
 * The materials of the landmark system: one shared program for the models and one for their inscriptions.
 */
export class LandmarkMaterials {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   */
  constructor(ctx) {
    this.ctx = ctx;
    const u = ctx.env.uniforms;
    const own = (k, v) => u[k] || { value: v };
    /** Uniforms shared by every landmark material. */
    this.shared = {
      ...PHOTO_UNIFORMS,
      uLmFlood: { value: 0 },
      uLmWin: { value: 0 },
      uWetness: u.uWetness,
      uSnow: u.uSnow,
      uNight: own('uNight', 0),
      uWindowLight: u.uWindowLight || own('uNight', 0),
      uShopHour: SHOP_UNIFORMS.uShopHour,
      uSkyZenith: own('uSkyZenith', [0.25, 0.45, 0.8]),
      uSkyHorizon: own('uSkyHorizon', [0.7, 0.8, 0.9]),
      uAmbientGround: own('uAmbientGround', [0.3, 0.3, 0.28]),
      uAmbientSky: own('uAmbientSky', [0.6, 0.7, 0.85]),
      uAmbientIntensity: own('uAmbientIntensity', 1.5),
      uLightDir: own('uLightDir', [0.4, 0.75, 0.53]),
      uSunColor: own('uSunColor', [1, 0.95, 0.88]),
      uSunIntensity: own('uSunIntensity', 3),
    };
    this.base = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    this.base.name = 'landmark';
    extendMaterial(this.base, extension(this.ownUniforms()));
    // blended, not cut: at an alpha test the thin strokes of a small inscription fall to bits from across the street
    this.textBase = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, alphaTest: 0.02, transparent: true, depthWrite: false });
    this.textBase.name = 'landmark-text';
    extendMaterial(this.textBase, extension(this.ownUniforms()));
    /** Materials handed out and not yet released. */
    this.live = 0;
    this.given = new Set();
    /** How much is compiled of the rooms behind the glass: the setting `facade.detail` of the houses. */
    this.detail = FACADE_DETAIL.full;
    /** Floodlights on, 0..1 (after the fallback). */
    this.flood = 0;
  }

  /** @returns {Object} a fresh set of per-mesh uniforms joined to the shared ones */
  ownUniforms() {
    return {
      ...this.shared,
      uLmFade: { value: new Vector2(1, 0) },
      uLmFloodCol: { value: new Vector3(1, 0.76, 0.48) },
      uLmFloodY: { value: new Vector2(0, 1 / 30) },
      uLmFloodAxes: { value: 0 },
      uLmFloodRows: { value: new Vector4(1e4, 1e4, 1e4, 1e4) },
      uLmFloodRake: { value: new Vector2(0, 1) },
      uLmLook: { value: new Vector4(40, 40, 40, 40) },
      uLmTrade: { value: -1 },
      uLmGrille: { value: 0 },
      // the atlas of the landmark's photo surfaces and how much of it shows (photos.js sets both; null: three's empty texture)
      uLmPhotoMap: { value: null },
      uLmPhotoMix: { value: 0 },
    };
  }

  /**
   * A material for one mesh: same program, own fade and floodlight uniforms. Release it with `release`.
   * @param {Object} o
   * @param {boolean} [o.text] the inscriptions mesh (needs `map`)
   * @param {import('three').Texture} [o.map]
   * @param {string} [o.floodColor] `#rrggbb` (sRGB)
   * @param {number} [o.floodStrength] 1 = an ordinary floodlit facade
   * @param {number} [o.y0] local height of the foot of the model
   * @param {number} [o.height] its height in metres (the floodlight wash fades over it)
   * @param {boolean} [o.floodAxes] the uv of its plain marble and bronze is the offset (x, z) from the axis of the
   *   statue the vertex belongs to: each statue is lit from round itself, not from round the middle of the model
   * @param {number[]} [o.floodRows] local heights of the foot of the lit front and of the cornices that throw their shadow
   *   upwards on it, ascending, at most four (`meta.flood.rows`); without them the wash is even
   * @param {number} [o.floodFrom] how far before the wall the lamps on the ground stand, metres (default 6)
   * @param {number} [o.floodSides] 0..1 how much of the light the walls get that do not face +z (default 1: lamps all round)
   * @param {{look: number[], trade: number, grille?: number}} [o.glazing] what is opposite its windows (glazing.js `glazingOf`)
   * @returns {MeshStandardMaterial & {lm: Object}}
   */
  forMesh(o = {}) {
    const m = cloneExtended(o.text ? this.textBase : this.base);
    const own = this.ownUniforms();
    const c = new Color(o.floodColor || FLOOD_DEFAULT.color); // linear after parsing (colour management on)
    const k = o.floodStrength > 0 ? o.floodStrength : FLOOD_DEFAULT.strength;
    own.uLmFloodCol.value.set(c.r * k, c.g * k, c.b * k);
    own.uLmFloodY.value.set(o.y0 || 0, 1 / Math.max(3, o.height || 30));
    own.uLmFloodAxes.value = o.floodAxes ? 1 : 0;
    if (o.floodRows && o.floodRows.length) {
      own.uLmFloodRows.value.fromArray([...o.floodRows, 1e4, 1e4, 1e4]);
      own.uLmFloodRake.value.set(o.floodFrom > 0 ? o.floodFrom : 6, o.floodSides >= 0 ? o.floodSides : 1);
    }
    if (o.glazing) {
      own.uLmLook.value.fromArray(o.glazing.look);
      own.uLmTrade.value = o.glazing.trade;
      own.uLmGrille.value = o.glazing.grille || 0;
    }
    extendMaterial(m, extension(own));
    if (o.map) m.map = o.map;
    m.lm = own;
    this.live++;
    this.given.add(m);
    return /** @type {any} */ (m);
  }

  /**
   * Screen-door fade of a mesh's material: `mode` 1 = coming in (shows `t` of its pixels), -1 = going out (hides
   * the same pixels the incoming one shows), 0 = solid.
   */
  static setFade(material, t, mode) {
    if (material && material.lm) material.lm.uLmFade.value.set(t, mode);
  }

  /** @param {import('three').Material} material */
  release(material) {
    if (!material) return;
    material.dispose();
    this.live--;
    this.given.delete(material);
  }

  /**
   * Once a frame: floodlights follow the street lamps (`env.lampsOn`), or the night when nothing drives the
   * lamps; windows follow `env.windowLight` (the lighting system), or the night without it.
   */
  update() {
    const env = this.ctx.env, settings = this.ctx.settings;
    const detail = settings && settings.has && settings.has('facade.detail') ? FACADE_DETAIL[settings.get('facade.detail')] : undefined;
    if (detail !== undefined && detail !== this.detail) {
      this.detail = detail;
      for (const m of [this.base, ...this.given]) {
        m.defines.FAC_DETAIL = detail;
        m.needsUpdate = true;
      }
    }
    const night = env.night || 0;
    const lamps = Number.isFinite(env.lampsOn) ? env.lampsOn : 0;
    this.flood = Math.max(lamps, smooth(0.75, 0.95, night));
    // in the dusk the sky still outshines the projectors (atmosphere.js `lampAdapt`), but a floodlit front shows
    // sooner than the pools of the street lamps
    this.shared.uLmFlood.value = this.flood * (Number.isFinite(env.lampAdapt) ? Math.sqrt(env.lampAdapt) : 1);
    const sys = this.ctx.engine && this.ctx.engine.systems;
    const lighting = sys && typeof sys.isReady === 'function' && sys.isReady('lighting');
    const wl = lighting ? (env.windowLight || 0) / 0.6 : smooth(0.4, 0.85, night) * 0.9;
    this.shared.uLmWin.value = Math.min(1, Math.max(0, wl));
  }

  dispose() {
    this.base.dispose();
    this.textBase.dispose();
  }
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
