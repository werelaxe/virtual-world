/**
 * Materials of the far level (src/world/far.js): lit standard materials with shader extensions
 * (src/core/shader.js), so the sun, the fog, the exposure and the tone mapping treat the far city exactly like
 * the near one.
 *
 * - `createFarBuildingMaterial(ctx)`: the volumes of src/world/far/build.js and the towers of outer.js. The
 *   vertex colour is the paint of the wall or the roof (the colours of the tiles). On top of it, from `uv`
 *   (metres along the wall, storeys up) and `aFar` (`[kind, levels, seed, flags]`):
 *   - windows as a grid of dark glass that mirrors the sky, a belt over the ground floor and the cornice band
 *     under the eaves on street fronts. Every pattern is box-filtered over the pixel's footprint (the exact
 *     integral of a pulse train), so it turns into its average colour instead of shimmering when the windows
 *     get smaller than a pixel;
 *   - after dark a share `uWindowLight` of the windows is lit (warm, neutral, cold, as life.md 10.5); seen from
 *     afar the lit windows merge into the average glow of the wall;
 *   - roofs weathered like the roof shader of the tiles (METAL_GRIME), snow on roofs (`uSnow`), wet walls;
 *   - gilding is metal (reflects `scene.environment`, or the sky colours without one) and is floodlit at night,
 *     glass curtain walls mirror the sky.
 * - `createFarGroundMaterial(ctx, opts)`: the overview picture (remapped to the colours of the tile ground)
 *   over the data, cut where it is water and in the tiles the tile system shows; shore skirts in embankment
 *   granite; the street lamps make the roadway glow at night.
 * - `createOuterLandMaterial(ctx, opts)`: the land beyond the data from the outer map (src/world/far/outer.js):
 *   city, fields and forest melting into haze, cut where the map says water (the water plane draws there).
 */
import { MeshStandardMaterial, Vector4 } from 'three';
import { extendMaterial, worldPosExt } from '../../core/shader.js';
import { reliefMode } from '../relief.js';

const GLSL_COMMON = /* glsl */ `
#include <vw_noise>
// Integral of a pulse train that is 1 on [o, o + d] of every unit period.
float farPulse(float x, float o, float d) { return floor(x) * d + clamp(fract(x) - o, 0.0, d); }
// Share of [x - w / 2, x + w / 2] covered by the pulse train: the pattern box-filtered over a pixel.
float farBox(float x, float w, float o, float d) {
  w = max(w, 1e-4);
  return (farPulse(x + 0.5 * w, o, d) - farPulse(x - 0.5 * w, o, d)) / w;
}
// Share of [x - w / 2, x + w / 2] inside [a, b].
float farRange(float x, float w, float a, float b) {
  w = max(w, 1e-4);
  return max(0.0, min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w;
}
// The sky seen in a direction, from the shared colours (no NaN: d need not be normalised).
vec3 farSky(vec3 d) {
  float up = clamp(d.y / max(length(d), 1e-4), -1.0, 1.0);
  vec3 c = mix(uSkyHorizon, uSkyZenith, pow(max(up, 0.0), 0.55));
  vec3 city = uAmbientGround * 0.5 + uSkyHorizon * 0.1;
  return mix(city, c, smoothstep(-0.02, 0.22, up));
}`;

const BUILDING_VERTEX_HEADER = /* glsl */ `
attribute vec4 aFar;
varying vec4 vFar;
varying vec2 vFarUv;`;

const BUILDING_VERTEX = /* glsl */ `
vFar = aFar;
vFarUv = uv;`;

const BUILDING_FRAGMENT_HEADER = /* glsl */ `
uniform float uTime;
uniform float uNight;
uniform float uWindowLight;
uniform float uLampsOn;
uniform float uSnow;
uniform float uWetness;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uAmbientGround;
varying vec4 vFar;
varying vec2 vFarUv;
varying vec3 vVwWorldPos;
varying vec3 vVwWorldNormal;
${GLSL_COMMON}
// One soft dot of light in a cell of c x c windows (p in windows, px the size of a pixel in windows): its colour and
// strength. Four cells in ten are dark, most of the others faint; warm but for one in eight.
vec4 farPoints(vec2 p, vec2 px, float c, float seed) {
  vec2 q = p / c;
  vec2 k = floor(q);
  vec2 h = vwHash22(k * 1.7 + vec2(seed * 0.113 + 3.5, seed * 0.031 + 1.7));
  vec2 g = vwHash22(k * 2.3 + vec2(seed * 0.071 + 9.1, seed * 0.017 + 4.3));
  vec2 d = (q - k - (0.25 + 0.5 * h)) * c / px;
  float a = clamp((g.x - 0.4) / 0.6, 0.0, 1.0);
  a = (0.1 * step(0.4, g.x) + 0.5 * a * a * a + 1.7 * pow(a, 14.0)) * exp(-min(dot(d, d), 40.0) * 0.8);
  vec3 col = g.y < 0.6 ? vec3(1.0, 0.66, 0.3) : g.y < 0.87 ? vec3(1.0, 0.8, 0.52) : vec3(0.86, 0.92, 1.0);
  return vec4(col * a, a);
}`;

/*
 * Kinds (aFar.x): 0 street wall, 1 courtyard wall, 2 blind wall, 3 roof, 4 gilding, 5 glass curtain wall,
 * 6 lattice mast.
 * Flags (aFar.w): 1 modern, 2 soviet, 4 landmark.
 */
const BUILDING_COLOR = /* glsl */ `
int farKind = int(vFar.x + 0.5);
float farLv = vFar.y;
float farSeed = vFar.z;
int farFlags = int(vFar.w + 0.5);
vec3 farN = normalize(vVwWorldNormal + vec3(0.0, 1e-5, 0.0));
vec3 farV = cameraPosition - vVwWorldPos;
float farDist = max(length(farV), 1e-3);
farV /= farDist;
vec3 farBase = diffuseColor.rgb;
vec3 farCol = farBase;
float farRough = 0.88;
float farMetal = 0.0;
vec3 farEmis = vec3(0.0);
float farSnowCover = 0.0;
if (farKind <= 1 || farKind == 5) {
  // ---- walls with windows (uv.y < -0.5: no window grid)
  float s = vFarUv.y;
  bool grid = s > -0.5 && farLv > 0.5;
  bool modern = (farFlags & 1) != 0;
  bool soviet = (farFlags & 2) != 0;
  float cw = modern ? 3.3 : soviet ? 3.0 : 2.8;
  float u = vFarUv.x / cw;
  float wu = fwidth(u) + 1e-5;
  float ws = fwidth(s) + 1e-5;
  // window shares of a column and of a storey (estimates matching the analytic windows of the mid level)
  float ox = modern ? 0.12 : 0.29;
  float dx = modern ? 0.76 : 0.42;
  float oy = modern ? 0.18 : 0.3;
  float dy = modern ? 0.64 : 0.5;
  if (farKind == 5) { ox = 0.03; dx = 0.94; oy = 0.24; dy = 0.74; }
  float win = 0.0;
  if (grid) win = farBox(u, wu, ox, dx) * farBox(s, ws, oy, dy) * farRange(s, ws, 0.0, farLv);
  vec3 wall = farBase;
  if (grid && farKind == 0 && farLv > 1.5) {
    // belt over the ground floor, cornice band under the eaves and its shadow (street fronts only)
    vec3 trim = mix(farBase, vec3(0.78, 0.76, 0.7), 0.5);
    wall = mix(wall, trim, 0.8 * farRange(s, ws, 0.95, 1.05));
    wall = mix(wall, trim * 0.95, 0.85 * farRange(s, ws, farLv - 0.12, farLv + 0.5));
    wall *= 1.0 - 0.3 * farRange(s, ws, farLv - 0.19, farLv - 0.13);
  }
  // the glass: a dark room behind a mirror of the sky; lit after dark
  vec3 R = reflect(-farV, farN);
  float fres = 0.06 + 0.94 * pow(1.0 - clamp(dot(farV, farN), 0.0, 1.0), 5.0);
  vec3 sky = farSky(R) * (0.55 + fres * 0.9) * (farKind == 5 ? 0.8 : 0.5);
  // Lit windows. Up close every window is lit or not on its own. Once windows shrink under a pixel, averaging
  // them would read as a floodlit facade, and lighting whole blocks of them read as white static. What a night
  // photograph from a tower shows is a field of small separate lights, most of them faint and warm, a few bright,
  // over dark masses in a faint warm haze. So far away a wall carries points: one at most in a block of 2^L x 2^L
  // windows, L chosen so that a block always spans some 3 px or more, crossfading between L and L + 1 as with a
  // mipmap (stable while the camera moves). A point is a soft dot of about 1.5 px; the rest of the light of the
  // windows is the glow of the wall. Each building has its own share (some dark, some busy) around uWindowLight.
  float bldShare = 0.45 + 1.1 * vwHash12(vec2(farSeed * 0.37 + 1.3, farSeed * 0.011 + 7.1));
  float share = clamp(uWindowLight * bldShare, 0.0, 0.95) * (farKind == 5 ? 0.6 : 0.9);
  float lod = max(log2(max(max(wu, ws), 1e-4)) + 1.3, 0.0);
  float lod0 = floor(lod);
  float lodT = lod - lod0;
  float c0 = exp2(lod0);
  vec2 k0 = floor(vec2(u, s) / c0);
  float on0 = step(vwHash12(k0 * 1.7 + vec2(farSeed * 0.113 + 3.5 + lod0 * 7.3, lod0 * 3.1)), share);
  float far01 = smoothstep(0.3, 1.6, lod);
  vec2 farPx = vec2(max(wu, 1e-5), max(ws, 1e-5));
  vec4 pts = mix(farPoints(vec2(u, s), farPx, c0 * 2.0, farSeed + lod0 * 7.3), farPoints(vec2(u, s), farPx, c0 * 4.0, farSeed + lod0 * 7.3 + 7.3), lodT);
  float haze = share * 0.055 * farRange(s, ws, 0.0, farLv);
  vec2 h = vwHash22(k0 + farSeed * 0.731 + 0.5);
  float tone = fract(h.x * 13.7 + h.y * 3.1);
  vec3 lamp = vec3(1.0, 0.71, 0.36);
  if (tone > 0.95) lamp = vec3(0.45, 0.6, 1.0);
  else if (tone > 0.85) lamp = vec3(1.0, 0.6, 0.45);
  else if (tone > 0.75) lamp = vec3(0.8, 0.88, 1.0);
  else if (tone > 0.55) lamp = vec3(1.0, 0.89, 0.72);
  vec3 room = vec3(0.025, 0.024, 0.022);
  farCol = mix(wall, room, win);
  float farLit = grid ? step(1e-4, share) * smoothstep(0.0, 0.12, share) * farRange(s, ws, 0.0, farLv) : 0.0;
  farEmis = win * sky + mix(win * on0 * lamp * 2.0, pts.rgb * farLit * (0.45 + share) + vec3(1.0, 0.62, 0.3) * haze, far01);
  farRough = mix(0.9, 0.12, win);
  if (farKind == 1) farCol *= 0.93; // courtyards: plainer, in the shade of the yard
} else if (farKind == 2) {
  // ---- blind walls: firewalls, gables, towers
  farCol = farBase * (0.94 + 0.08 * vwNoise2(vVwWorldPos.xz * 0.05 + vVwWorldPos.y * 0.07 + farSeed));
} else if (farKind == 3) {
  // ---- roofs: weathered sheet metal and membranes, as the roof shader of the tiles has them from afar
  float pitched = 1.0 - smoothstep(0.93, 0.99, farN.y);
  farCol = farBase * mix(0.86, 0.72, pitched);
  farRough = mix(0.9, 0.55, pitched);
  farSnowCover = smoothstep(0.25, 0.6, farN.y);
} else if (farKind == 6) {
  // ---- the lattice mast of the TV tower: steel, red and white bands over the top third, coloured LEDs at night
  float y = vVwWorldPos.y;
  float wy = fwidth(y) + 1e-3;
  float top = farRange(y, wy, 205.0, 1000.0);
  float red = farBox((y - 205.0) / 34.0, wy / 34.0, 0.0, 0.5) * top;
  farCol = vec3(0.3, 0.32, 0.33) * (1.0 - top) + vec3(0.74, 0.73, 0.7) * (top - red) + vec3(0.5, 0.05, 0.035) * red;
  farRough = 0.6;
  float led = floor(uTime / 5.0);
  vec3 hue = clamp(abs(fract(vwHash12(vec2(led, floor(y / 60.0))) + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  farEmis += hue * 0.35 * clamp(max(uLampsOn, uNight), 0.0, 1.0);
} else if (farKind == 4) {
  // ---- gilding: a metal that mirrors the sky; floodlit at night (life.md 10.2)
  vec3 F0 = vec3(1.0, 0.77, 0.32);
  farCol = F0 * 0.9;
  farMetal = 1.0;
  farRough = 0.3;
  #ifndef USE_ENVMAP
    vec3 Rg = reflect(-farV, farN);
    farEmis += F0 * farSky(Rg) * 0.55;
  #endif
  farEmis += vec3(1.0, 0.82, 0.48) * 0.16 * clamp(max(uLampsOn, uNight), 0.0, 1.0);
}
// rain: darker, shinier walls and roofs; snow on whatever faces up
float farWet = clamp(uWetness, 0.0, 1.0) * (1.0 - farMetal);
farCol *= 1.0 - 0.28 * farWet;
farRough = mix(farRough, farRough * 0.55, farWet);
float farSnowAmt = clamp(uSnow, 0.0, 1.0) * farSnowCover * (0.75 + 0.25 * vwNoise2(vVwWorldPos.xz * 0.11 + farSeed));
farCol = mix(farCol, vec3(0.82, 0.85, 0.9), farSnowAmt);
farRough = mix(farRough, 0.8, farSnowAmt);
diffuseColor.rgb = farCol;`;

/**
 * The material of the far buildings and of the towers beyond the data.
 * @param {import('../../core/engine.js').Ctx} ctx
 * @returns {MeshStandardMaterial}
 */
export function createFarBuildingMaterial(ctx) {
  const u = envUniforms(ctx);
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  m.name = 'far-building';
  extendMaterial(m, worldPosExt);
  extendMaterial(m, {
    id: 'vw-far-building',
    uniforms: {
      uTime: u.uTime,
      uNight: u.uNight,
      uWindowLight: u.uWindowLight,
      uLampsOn: u.uLampsOn,
      uSnow: u.uSnow,
      uWetness: u.uWetness,
      uSkyZenith: u.uSkyZenith,
      uSkyHorizon: u.uSkyHorizon,
      uAmbientGround: u.uAmbientGround,
    },
    vertexHeader: BUILDING_VERTEX_HEADER,
    vertex: { begin_vertex: BUILDING_VERTEX },
    fragmentHeader: BUILDING_FRAGMENT_HEADER,
    fragment: {
      color_fragment: BUILDING_COLOR,
      roughnessmap_fragment: { after: 'roughnessFactor = farRough;' },
      metalnessmap_fragment: { after: 'metalnessFactor = farMetal;' },
      emissivemap_fragment: { after: 'totalEmissiveRadiance += farEmis;' },
    },
  });
  return m;
}

/* ------------------------------------------------------------------------------------------- ground */

const GROUND_VERTEX_HEADER = /* glsl */ `
attribute float aFarGround;
varying float vFarGround;`;

const GROUND_FRAGMENT_HEADER = /* glsl */ `
uniform sampler2D uFarMap;
uniform sampler2D uFarCut;
uniform vec4 uFarMapRect;
uniform float uFarMapOn;
uniform sampler2D uFarMask;
uniform vec4 uFarMaskRect;
uniform float uFarTile;
uniform float uLampsOn;
uniform float uNight;
uniform float uSnow;
uniform float uWetness;
uniform vec3 uFarEmbankment;
uniform vec3 uFarLand;
varying float vFarGround;
varying vec3 vVwWorldPos;
varying vec3 vVwWorldNormal;
#include <vw_noise>`;

/*
 * aFarGround: 0 the ground itself (from the overview), 1 a shore skirt (granite), 2 the skirt round the data edge
 * (cut where the overview is water, coloured like the land at the edge).
 */
const GROUND_COLOR = /* glsl */ `
// the tiles the tile system shows draw their own ground
vec2 fgTile = floor(vec2(vVwWorldPos.x, -vVwWorldPos.z) / uFarTile) - uFarMaskRect.xy;
if (fgTile.x >= 0.0 && fgTile.y >= 0.0 && fgTile.x < uFarMaskRect.z && fgTile.y < uFarMaskRect.w) {
  if (texture2D(uFarMask, (fgTile + 0.5) / uFarMaskRect.zw).r > 0.5) discard;
}
int fgKind = int(vFarGround + 0.5);
vec2 fgUv = (vVwWorldPos.xz - uFarMapRect.xy) * uFarMapRect.zw;
vec3 fgCol = uFarLand;
float fgLamp = 0.0;
float fgRough = 0.93;
if (fgKind == 1) {
  fgCol = uFarEmbankment * (0.9 + 0.1 * vwNoise2(vVwWorldPos.xz * 0.3));
  fgRough = 0.85;
} else if (uFarMapOn > 0.5) {
  // water is read unfiltered (a stable edge at any distance, where the skirts stand), the colour mipmapped
  float a = textureLod(uFarCut, clamp(fgUv, vec2(0.0), vec2(1.0)), 0.0).r;
  if (a < 0.5) discard;
  vec4 fgMap = texture2D(uFarMap, fgUv);
  fgCol = fgMap.rgb;
  fgLamp = fgMap.a;
}
float fgWet = clamp(uWetness, 0.0, 1.0);
fgCol *= 1.0 - 0.3 * fgWet;
fgRough = mix(fgRough, 0.45, fgWet * 0.7);
float fgSnow = clamp(uSnow, 0.0, 1.0) * step(0.5, vVwWorldNormal.y) * (1.0 - 0.6 * fgLamp);
fgCol = mix(fgCol, vec3(0.72, 0.75, 0.8), fgSnow * (0.8 + 0.2 * vwNoise2(vVwWorldPos.xz * 0.02)));
diffuseColor.rgb = fgCol;
// street lamps: the roadway glows sodium-warm under them (life.md 10.1)
vec3 fgEmis = vec3(1.0, 0.72, 0.4) * 0.06 * fgLamp * clamp(uLampsOn, 0.0, 1.0);`;

/**
 * The far ground over the data.
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {{embankment: number[], land: number[], tileSize: number}} opts linear colours
 * @returns {MeshStandardMaterial} `userData.farUniforms` holds the uniforms to fill in (map, mask)
 */
export function createFarGroundMaterial(ctx, opts) {
  const u = envUniforms(ctx);
  const m = new MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
  m.name = 'far-ground';
  const own = {
    uFarMap: { value: null },
    uFarCut: { value: null },
    uFarMapRect: { value: new Vector4(0, 0, 1, 1) },
    uFarMapOn: { value: 0 },
    uFarMask: { value: null },
    uFarMaskRect: { value: new Vector4(0, 0, 1, 1) },
    uFarTile: { value: opts.tileSize || 250 },
    uFarEmbankment: { value: opts.embankment },
    uFarLand: { value: opts.land },
  };
  extendMaterial(m, worldPosExt);
  extendMaterial(m, {
    id: 'vw-far-ground',
    uniforms: { ...own, uLampsOn: u.uLampsOn, uNight: u.uNight, uSnow: u.uSnow, uWetness: u.uWetness },
    vertexHeader: GROUND_VERTEX_HEADER,
    vertex: { begin_vertex: 'vFarGround = aFarGround;' },
    fragmentHeader: GROUND_FRAGMENT_HEADER,
    fragment: {
      color_fragment: GROUND_COLOR,
      roughnessmap_fragment: { after: 'roughnessFactor = fgRough;' },
      emissivemap_fragment: { after: 'totalEmissiveRadiance += fgEmis;' },
    },
  });
  m.userData.farUniforms = own;
  return reliefMode(m, 'normal'); // on hills the slope of the ground (nothing in a flat city)
}

/* -------------------------------------------------------------------------------------- outer land */

const OUTER_FRAGMENT_HEADER = /* glsl */ `
uniform sampler2D uFarOuterMap;
uniform vec4 uFarOuterMapRect;
uniform float uLampsOn;
uniform float uNight;
uniform float uSnow;
uniform float uWetness;
uniform vec3 uFarUrban;
uniform vec3 uFarRural;
uniform vec3 uFarForest;
uniform vec3 uFarField;
varying vec3 vVwWorldPos;
varying vec3 vVwWorldNormal;
#include <vw_noise>`;

const OUTER_COLOR = /* glsl */ `
vec2 ouUv = (vVwWorldPos.xz - uFarOuterMapRect.xy) * uFarOuterMapRect.zw;
vec4 ouMap = textureLod(uFarOuterMap, ouUv, 0.0);
if (ouMap.r >= 0.5) discard;
float ouCity = texture2D(uFarOuterMap, ouUv).b;
vec2 ouP = vec2(vVwWorldPos.x, -vVwWorldPos.z);
// fields, woods and villages: soft patches a few hundred metres to kilometres across, filtered by distance
float ouDist = length(cameraPosition - vVwWorldPos);
float ouFine = 1.0 - smoothstep(4000.0, 12000.0, ouDist);
float ouN1 = vwFbm2(ouP / 2600.0 + 3.1);
float ouN2 = mix(0.5, vwNoise2(ouP / 420.0 + 7.7), ouFine);
float ouWood = smoothstep(0.42, 0.62, ouN1 * 0.75 + ouN2 * 0.25);
vec3 ouRural = mix(mix(uFarField, uFarRural, smoothstep(0.3, 0.7, ouN2)), uFarForest, ouWood);
float ouUrban = smoothstep(0.15, 0.75, ouCity + (ouN2 - 0.5) * 0.25);
vec3 ouCol = mix(ouRural, uFarUrban * (0.9 + 0.2 * ouN2), ouUrban);
ouCol *= 1.0 - 0.3 * clamp(uWetness, 0.0, 1.0);
float ouSnow = clamp(uSnow, 0.0, 1.0) * (1.0 - 0.35 * ouUrban) * (1.0 - 0.45 * ouWood);
ouCol = mix(ouCol, vec3(0.74, 0.77, 0.82), ouSnow);
diffuseColor.rgb = ouCol;
// the suburbs at night: the average glow of their street lamps, brighter near the city
vec3 ouEmis = vec3(1.0, 0.7, 0.38) * 0.03 * ouUrban * (0.6 + 0.8 * ouN2) * clamp(uLampsOn, 0.0, 1.0);`;

/**
 * The land beyond the data.
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {{urban: number[], rural: number[], forest: number[], field: number[]}} colors linear colours
 * @returns {MeshStandardMaterial} `userData.farUniforms` holds the map uniforms
 */
export function createOuterLandMaterial(ctx, colors) {
  const u = envUniforms(ctx);
  const m = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  m.name = 'far-outer-land';
  const own = {
    uFarOuterMap: { value: null },
    uFarOuterMapRect: { value: new Vector4(0, 0, 1, 1) },
    uFarUrban: { value: colors.urban },
    uFarRural: { value: colors.rural },
    uFarForest: { value: colors.forest },
    uFarField: { value: colors.field },
  };
  extendMaterial(m, worldPosExt);
  extendMaterial(m, {
    id: 'vw-far-outer',
    uniforms: { ...own, uLampsOn: u.uLampsOn, uNight: u.uNight, uSnow: u.uSnow, uWetness: u.uWetness },
    fragmentHeader: OUTER_FRAGMENT_HEADER,
    fragment: {
      color_fragment: OUTER_COLOR,
      emissivemap_fragment: { after: 'totalEmissiveRadiance += ouEmis;' },
    },
  });
  m.userData.farUniforms = own;
  return m;
}

/** The shared uniforms with stand-ins for the ones a missing system would have made. */
function envUniforms(ctx) {
  const u = (ctx && ctx.env && ctx.env.uniforms) || {};
  const night = u.uNight || { value: 0 };
  return {
    uTime: u.uTime || { value: 0 },
    uNight: night,
    // the sky system drives these two; without it they follow the darkness
    uWindowLight: u.uWindowLight || night,
    uLampsOn: u.uLampsOn || night,
    uSnow: u.uSnow || { value: 0 },
    uWetness: u.uWetness || { value: 0 },
    uSkyZenith: u.uSkyZenith || { value: [0.25, 0.45, 0.8] },
    uSkyHorizon: u.uSkyHorizon || { value: [0.7, 0.8, 0.9] },
    uAmbientGround: u.uAmbientGround || { value: [0.3, 0.3, 0.28] },
  };
}
