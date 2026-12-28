/**
 * The water surface material: one raw ShaderMaterial for the single city-wide water plane.
 *
 * What it draws, in the order of the fragment shader:
 * - where: the shore field (src/world/water/field.js) cuts the plane away over land that no tile covers;
 * - waves: four layers of the wave slope texture. Open water (the Neva) gets a wind sea whose strength
 *   follows `env.wind`; narrow water (canals) only a faint ripple, so it stays a mirror. Waves shorter than what one
 *   pixel spans of the water (tens of metres near the horizon) are not drawn but widen the glints and blur the mirror;
 * - Fresnel mix of the lit water body (life.md 9.10) and what the surface reflects: the planar reflection of
 *   the city when the water system renders one, otherwise the sky from the env colours with a stand-in for the
 *   dark banks of a canal;
 * - the glitter path of the sun or the moon, the columns of the lamps by the water at night (lampColumns.js);
 * - boat wakes (foam and extra ripples from the wake texture), ice and snow in winter;
 * - scene fog, tone mapping and the output colour space through the three.js chunks, exactly like the lit
 *   materials.
 */
import { ShaderMaterial, UniformsLib, UniformsUtils, Matrix4, Vector2, Vector4, Color } from 'three';
import '../../core/shader.js'; // registers <vw_noise>
import { BINS, PER_BIN } from './lampColumns.js';

/**
 * Colours of the look, linear RGB, in one place (every colour of the bible is an estimate: tune here).
 * `body*`: what the water itself sends back under white light of strength 1 (its diffuse albedo).
 */
export const WATER_LOOK = {
  /**
   * The Neva: blue-grey, a little murky; the sky does the rest (steel under cloud, blue in the sun). In
   * photographs of the city (life.md 9.10) river water by day reads a third to a half as light as the low sky.
   */
  bodyRiver: [0.066, 0.089, 0.112],
  /**
   * Canals and small rivers: opaque green-brown. Darker and browner since 28 Dec 2026: in photographs of the Griboedov
   * canal (PastVu 2142619, 2293657) the water under the walls is a dull olive brown, darker than the granite in shade.
   */
  bodyCanal: [0.083, 0.096, 0.056],
  /** What a canal reflects where houses hide the sky (planar reflections off): a dull facade tone. */
  bank: [0.3, 0.27, 0.22],
  /** Snow on ice, bare grey ice. */
  snow: [0.8, 0.83, 0.88],
  ice: [0.42, 0.5, 0.56],
  /** Foam of a wake. */
  foam: [0.75, 0.8, 0.8],
};

const VERT = /* glsl */ `
varying vec3 vWorld;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
uniform sampler2D uWaves;
uniform sampler2D uField;
uniform vec4 uFieldRect;
uniform float uFieldOn;
uniform float uFieldPixel;
uniform sampler2D uTileMask;
uniform vec4 uTileRect;
uniform float uTileSize;
uniform sampler2D uFarOuter;
uniform vec4 uFarOuterRect;
uniform vec4 uFarOuterData;
uniform float uFarOuterOn;
uniform sampler2D uRefl;
uniform mat4 uReflMatrix;
uniform float uReflOn;
uniform vec2 uReflDistort;
uniform sampler2D uWake;
uniform vec4 uWakeRect;
uniform float uWakeOn;
uniform sampler2D uKelvin;
uniform vec4 uKelvinRect;
uniform float uKelvinOn;
uniform float uTime;
uniform vec3 uLightDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uAmbientSky;
uniform float uAmbientIntensity;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform float uNight;
uniform float uLampsOn;
uniform float uRain;
uniform float uCloudCover;
uniform vec2 uWindDir;
uniform vec2 uWindDir2;
uniform float uWindAmp;
uniform vec2 uFlow;
uniform float uIce;
uniform float uIceDrift;
uniform float uCanalLeaves;
uniform float uLevel;
uniform vec3 uBodyRiver;
uniform vec3 uBodyCanal;
uniform vec3 uBank;
uniform highp sampler2D uLampCols;
uniform float uLampColsOn;
uniform vec3 uSnowColor;
uniform vec3 uIceColor;
uniform vec3 uFoam;
varying vec3 vWorld;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <vw_noise>

vec2 seaLayer(vec2 p, vec2 dir, float tile, float speed) {
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 s = texture2D(uWaves, vec2(dot(p, dir) - speed * uTime, dot(p, perp)) / tile).rg - 0.5;
  return dir * s.x + perp * s.y;
}

vec2 rippleLayer(vec2 p, float tile, vec2 vel) {
  return texture2D(uWaves, (p - vel * uTime) / tile).ba - 0.5;
}

// how much of a wave of length l is left when a pixel spans f metres of the water
float resolved(float f, float l) {
  float x = f / l;
  return 1.0 / (1.0 + 4.0 * x * x);
}

// Beckmann distribution for a surface whose slopes have the standard deviation a
float glitter(float nh, float a) {
  float c2 = max(nh * nh, 1e-4);
  float t2 = (1.0 - c2) / c2;
  float a2 = a * a;
  return exp(-t2 / (2.0 * a2)) / (6.2832 * a2 * c2 * c2);
}

// distance to the nearest and second nearest cell point: ice plates
vec2 plates(vec2 p) {
  vec2 ip = floor(p);
  vec2 fp = fract(p);
  float d1 = 9.0;
  float d2 = 9.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = vwHash22(ip + g);
      float d = length(g + o - fp);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  return vec2(d1, d2);
}

void main() {
  #include <logdepthbuf_fragment>
  vec3 P = vec3(vWorld.x, uLevel, vWorld.z);
  vec3 toCam = cameraPosition - P;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec2 px = dFdx(P.xz), py = dFdy(P.xz);
  float foot = sqrt(max(dot(px, px), dot(py, py)));

  // ---- where, how open, how near the bank
  vec2 fld = texture2D(uField, (P.xz - uFieldRect.xy) * uFieldRect.zw).rg * 255.0;
  float shore = mix(40.0, (fld.r - 40.0) * 0.2 * uFieldPixel, uFieldOn);
  // beyond the data the far system's map decides (src/world/far/outer.js: r water, g openness)
  bool farOut = uFarOuterOn > 0.5 && (P.x < uFarOuterData.x || P.z < uFarOuterData.y || P.x > uFarOuterData.z || P.z > uFarOuterData.w);
  vec2 farMap = vec2(1.0, 0.6);
  if (farOut) {
    farMap = textureLod(uFarOuter, (P.xz - uFarOuterRect.xy) * uFarOuterRect.zw, 0.0).rg;
    if (farMap.r < 0.5) discard;
    shore = 40.0;
  }
  if (shore < -2.0 * uFieldPixel) {
    // over land by the overview: cut away, unless the tile is shown (its ground hides the plane where there is
    // land, and the overview draws bridge decks as land)
    vec2 tij = vec2(floor(P.x / uTileSize), floor(-P.z / uTileSize)) - uTileRect.xy;
    if (texture2D(uTileMask, (tij + 0.5) / uTileRect.zw).r < 0.5) discard;
  }
  float open = mix(0.6, clamp((fld.g * 0.2 * uFieldPixel - 17.0) / 45.0, 0.0, 1.0), uFieldOn);
  if (farOut) open = farMap.g;
  open = open * open * (3.0 - 2.0 * open);

  // ---- ice: canals close completely, the open river keeps dark leads between plates
  float iceCover = 0.0;
  float iceTone = 0.0;
  #ifdef WATER_ICE
  if (uIce > 0.001) {
    vec2 ipos = P.xz - uFlow * uTime * uIceDrift * open;
    vec2 pl = plates(ipos / mix(9.0, 46.0, open));
    float lead = smoothstep(0.02, 0.07 + 0.2 * open * (1.2 - uIce), pl.y - pl.x);
    float thaw = smoothstep(0.80, 0.86, vwNoise2(P.xz / 31.0 + 7.3)) * (1.0 - open);
    float patchy = smoothstep(1.0 - uIce * 1.25, 1.02 - uIce * 0.9, vwNoise2(P.xz / 83.0) * 0.55 + vwNoise2(P.xz / 17.0) * 0.45 + 0.25 * (1.0 - open));
    iceCover = mix(1.0, lead, max(open, 0.25)) * (1.0 - thaw) * patchy;
    iceTone = vwNoise2(P.xz / 6.0) * 0.6 + vwNoise2(P.xz / 1.3) * 0.4;
  }
  #endif

  // ---- waves
  float gust = 0.72 + 0.56 * texture2D(uWaves, P.xz / 907.0 + uTime * vec2(0.0031, 0.0017)).b;
  float big = open * uWindAmp * gust;
  vec2 pf = P.xz - uFlow * uTime;
  float k1 = resolved(foot, 8.0), k2 = resolved(foot, 2.8), k3 = resolved(foot, 0.6), k4 = resolved(foot, 0.2);
  vec2 sl = seaLayer(pf, uWindDir, 41.0, 1.9) * (0.8 * big * k1);
  #ifdef WATER_DETAIL
  sl += seaLayer(pf, uWindDir2, 13.7, 1.2) * (0.62 * big * k2);
  vec2 r1 = rippleLayer(P.xz, 6.3, vec2(0.13, 0.21) + uWindDir * 0.25);
  vec2 r2 = rippleLayer(P.zx, 2.1, vec2(-0.11, 0.07));
  float rip = 0.05 + 0.03 * uWindAmp + 0.3 * big;
  sl += r1 * (rip * k3) + r2 * (rip * 0.8 * k4);
  sl += rippleLayer(P.xz, 23.0, vec2(0.05, -0.04)) * (0.05 * k2);
  #else
  vec2 r1 = rippleLayer(P.xz, 6.3, vec2(0.13, 0.21) + uWindDir * 0.25);
  float rip = 0.07 + 0.3 * big;
  sl += r1 * (rip * k3);
  #endif
  // ---- wakes: near by the waves themselves (kelvin.js), further off the soft trails (wakes.js)
  float foam = 0.0;
  float near = 0.0;
  vec2 swell = vec2(0.0);
  if (uKelvinOn > 0.5) {
    vec2 kuv = (P.xz - uKelvinRect.xy) * uKelvinRect.zw;
    vec2 edge = min(kuv, 1.0 - kuv);
    near = smoothstep(0.0, 0.12, min(edge.x, edge.y));
    vec4 kv = texture2D(uKelvin, kuv);
    if (near > 0.0) {
      swell = kv.xy * near;
      sl += swell + rippleLayer(P.xz, 0.9, vec2(0.3, -0.2)) * (kv.a * 0.75 * near);
      foam = kv.b * near;
    }
  }
  if (uWakeOn > 0.5 && near < 0.999) {
    vec2 wuv = (P.xz - uWakeRect.xy) * uWakeRect.zw;
    if (wuv.x > 0.0 && wuv.y > 0.0 && wuv.x < 1.0 && wuv.y < 1.0) {
      vec4 wk = texture2D(uWake, wuv) * (1.0 - near);
      foam += wk.g;
      sl += rippleLayer(P.xz, 1.3, vec2(0.3, -0.2)) * (wk.r * 1.6);
    }
  }
  if (uRain > 0.01) sl += rippleLayer(P.xz, 0.83, vec2(1.7, -1.3)) * (0.5 * uRain * resolved(foot, 0.08));
  sl *= 1.0 - iceCover;
  // the spread of the slopes that were left out above (each layer has an RMS of 0.15 times its weight)
  vec3 amp = 0.15 * vec3(0.8 * big, 0.62 * big, 1.3 * rip);
  float lost = sqrt(dot(amp * amp, 1.0 - vec3(k1 * k1, k2 * k2, k3 * k3))) * (1.0 - iceCover);
  // RMS slope of everything above, resolved or not: it widens highlights and keeps open water from mirroring
  float rms = (0.15 * big + 0.012 + 0.03 * uRain) * (1.0 - iceCover);

  vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y));
  float nv = max(dot(N, V), 0.0);
  // Schlick's curve with a softer exponent (5 is flat water): on ripples the slopes turned away from the eye mirror the
  // most. In photographs the water at 15-25 degrees gives back 0.14-0.5 of the sky it mirrors. [E]
  float fres = 0.02 + 0.98 * pow(max(1.0 - max(nv, 1.25 * rms), 0.0), 4.2);

  // ---- what the surface reflects
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  R = normalize(R + vec3(0.0, 1.2 * rms, 0.0));
  vec3 L = uLightDir;
  float skyT = pow(max(1.0 - R.y, 0.0), 3.2);
  vec3 sky = mix(uSkyZenith, uSkyHorizon, skyT);
  float sd = max(dot(R, L), 0.0);
  sky += uSunColor * (uSunIntensity / 3.0) * (1.0 - uNight) * pow(sd, 6.0) * 0.2 * (0.35 + skyT);
  float bankAo = smoothstep(-1.0, 9.0, shore);
  vec3 irr = uAmbientSky * uAmbientIntensity + uSunColor * uSunIntensity * max(L.y, 0.0);
  // The lamps along a canal light its murk a little: between the columns the water reads 4-18 of 255, not black.
  irr += vec3(1.0, 0.68, 0.38) * (uLampColsOn * mix(0.08, 0.02, open));
  // Houses along a canal hide the low sky: a stand-in when there is no real reflection.
  // The roofs stand 20-35 degrees over the water; the ripples break their edge, or the canal is one even plate.
  float canyon = (1.0 - open) * smoothstep(0.6, 0.36, R.y + 1.6 * dot(sl, normalize(P.xz - cameraPosition.xz + 1e-4)));
  vec3 bank = uBank * (uAmbientSky * uAmbientIntensity + 0.35 * uSunColor * uSunIntensity * max(L.y, 0.0)) * RECIPROCAL_PI;
  vec3 refl = mix(sky, bank, canyon * 0.85) * mix(0.72, 1.0, bankAo);
  #ifdef WATER_REFLECTION
  if (uReflOn > 0.003) {
    vec4 rc = uReflMatrix * vec4(P, 1.0);
    vec2 ruv = rc.xy / rc.w;
    vec2 vdir = normalize(P.xz - cameraPosition.xz + 1e-4);
    vec2 vright = vec2(-vdir.y, vdir.x);
    // A slope along the line of sight tilts the mirror image by twice its angle; a slope across it moves the
    // image sideways only as far as the eye is above the water. So reflections smear into vertical streaks.
    vec2 off = vec2(dot(sl, vright) * 2.0 * V.y, -dot(sl, vdir) * 1.3) * uReflDistort;
    // A steep facet would fetch some unrelated part of the picture (the parapet at one's feet, the clamped
    // edge): limit the jump, and let such facets show the modelled sky instead.
    // Far off there is nothing unrelated to fetch, and a rough river draws what stands on the other bank out towards
    // the eye.
    float reach = mix(0.035, 0.12, smoothstep(40.0, 220.0, dist));
    // the mirror ends at the horizon: no slope looks under it
    float horizon = 0.9 * V.y * abs(dFdy(ruv.y)) / max(abs(dFdy(V.y)), 1e-6);
    float jump = length(off);
    off *= min(1.0, reach / max(jump, 1e-4));
    off.y = min(off.y, horizon);
    // The slopes too fine to draw smear the picture. At a flat angle one sees the sides of the waves that face the eye,
    // which mirror what stands higher: the smear runs from the mirrored bank towards the eye. Four looks along it, their
    // spread broken into dashes a few pixels wide.
    float blur = min(lost * 1.5 * uReflDistort.y, reach);
    vec3 pr;
    if (blur > 0.003) {
      vec2 at = clamp(ruv + off, vec2(0.002), vec2(0.998));
      blur *= 0.5 + vwNoise2(vec2(atan(vdir.y, vdir.x) * 55.0, V.y * 260.0));
      pr = 0.3 * texture2D(uRefl, clamp(at + vec2(0.0, min(0.15 * blur, horizon - off.y)), vec2(0.002), vec2(0.998))).rgb;
      pr += 0.3 * texture2D(uRefl, clamp(at - vec2(0.0, 0.2 * blur), vec2(0.002), vec2(0.998))).rgb;
      pr += 0.25 * texture2D(uRefl, clamp(at - vec2(0.0, 0.6 * blur), vec2(0.002), vec2(0.998))).rgb;
      pr += 0.15 * texture2D(uRefl, clamp(at - vec2(0.0, 1.2 * blur), vec2(0.002), vec2(0.998))).rgb;
    } else pr = texture2D(uRefl, clamp(ruv + off, vec2(0.002), vec2(0.998))).rgb;
    // a NaN/Inf texel of the mirror pass would smear over the water through the filter: exponent bits, not
    // isnan(), which fast math (Metal, D3D) folds away
    if (any(equal(floatBitsToUint(pr) & uvec3(0x7f800000u), uvec3(0x7f800000u)))) pr = vec3(0.0);
    float reflW = mix(1.0, 0.6, clamp(rms * 5.0, 0.0, 1.0)) * (1.0 - 0.65 * smoothstep(reach, reach + 0.085, jump));
    refl = mix(refl, pr * mix(0.8, 1.0, bankAo), uReflOn * reflW);
  }
  #endif

  // ---- the water itself
  vec3 body = mix(uBodyCanal, uBodyRiver, open);
  vec3 col = body * irr * RECIPROCAL_PI * mix(0.6, 1.0, bankAo);
  // a wave takes in more light on the side it turns to it: from a bridge or the air that is what one sees of a wake,
  // where the surface mirrors next to nothing
  col *= 1.0 + clamp(-1.8 * dot(swell, normalize(L.xz + vec2(1e-4, 0.0))), -0.3, 0.6);
  col = mix(col, refl, fres);

  // ---- sun or moon on the water
  float sunVis = 1.0 - smoothstep(0.55, 0.95, uCloudCover) * 0.9;
  vec3 H = normalize(V + L);
  float haze = smoothstep(30.0, 500.0, dist);
  float dNear = glitter(max(dot(N, H), 0.0), 0.02 + 0.25 * rms + 0.7 * lost);
  float dFar = glitter(max(H.y, 0.0), 0.012 + 1.1 * rms);
  float spec = mix(dNear, dFar, haze) * (0.02 + 0.98 * pow(max(1.0 - dot(V, H), 0.0), 5.0));
  spec /= 4.0 * max(nv, 0.08) * max(L.y, 0.12);
  // At night the light is the moon, which the night exposure lifts so that moonlit streets read; its glitter
  // then came out as a flat white plate (the ceiling of 12) as bright as the floodlit palaces. In life the moon's
  // path on the Neva is a faint silver band, many times dimmer than a floodlit facade: a lower ceiling and
  // strength at night. [E], tuned on the August night picture over the Strelka.
  float specMax = mix(12.0, 2.0, uNight);
  spec = min(spec, specMax);
  float broken = smoothstep(12.0, 90.0, dist);
  if (spec > 0.01 && broken > 0.0) {
    // Where the waves are smaller than a pixel the path of the sun is not a white sheet but a crowd of glints, dense in
    // its middle and scattered along its sides: flat dashes of an angle, whatever the distance, that live a second.
    vec2 vh = -V.xz;
    vec2 lh = L.xz + vec2(1e-4, 0.0);
    float az = atan(vh.x * lh.y - vh.y * lh.x, dot(vh, lh));
    float g = 0.6 * vwNoise3(vec3(az * 34.0, V.y * 190.0, uTime * 0.9)) + 0.4 * vwNoise3(vec3(az * 90.0 + 7.0, V.y * 430.0, uTime * 1.6));
    float dens = 1.0 - 0.74 * spec / (spec + 1.7);
    spec = mix(spec, smoothstep(dens - 0.1, dens + 0.12, clamp((g - 0.5) * 1.7 + 0.5, 0.0, 1.0)) * (0.8 + 0.8 * spec), broken);
  }
  col += uSunColor * uSunIntensity * sunVis * spec * mix(1.0, 0.3, uNight) * (1.0 - iceCover);

  // ---- the lamps by the water, each a long broken column: the glint of a lamp on a rough mirror. A column lies in the
  // vertical plane through the eye and its lamp, so only the lamps of the compass sector of this pixel can
  // shine here (lampColumns.js)
  float lcOn = uLampColsOn * (1.0 - iceCover);
  vec2 lcF = vec2(0.0);
  if (uLampColsOn > 0.003) lcF = rippleLayer(P.xz, 0.9, vec2(0.12, -0.09)); // read outside the branch that ice decides
  if (lcOn > 0.003) {
    vec2 lcD = normalize(P.xz - cameraPosition.xz + 1e-4);
    vec2 lcC = vec2(-lcD.y, lcD.x);
    float lcB = (atan(lcD.y, lcD.x) / 6.283185307 + 1.0) * ${BINS}.0;
    int lcA = int(floor(lcB)) % ${BINS};
    // near by the ripples are drawn and break the column into slats; what they leave out, far off all of them,
    // widens the glint instead
    float lcR = 1.0 - smoothstep(12.0, 110.0, dist);
    vec2 lcW = sl + lcF * (0.12 * lcR);
    float sa = mix(0.05, 0.028, lcR) + 0.9 * rms;
    float sc = mix(0.022, 0.015, lcR) + 0.35 * rms;
    vec3 lcS = vec3(0.0);
    for (int i = 0; i < ${PER_BIN}; i++) {
      ivec2 at = ivec2(lcA, i);
      vec4 lc = texelFetch(uLampCols, at, 0);
      vec3 toL = lc.xyz - P;
      if (lc.w <= 0.0) break; // the rest of the sector is empty
      if (dot(toL.xz, lcD) <= 0.0) continue;
      float d2 = max(dot(toL, toL), 1.0);
      vec3 Lc = toL * inversesqrt(d2);
      vec3 Hc = Lc + V;
      vec2 need = Hc.xz / max(Hc.y, 1e-3) + lcW;
      float al = dot(need, lcD) / sa;
      float ac = dot(need, lcC) / sc;
      float lobe = exp(-0.5 * (al * al + ac * ac));
      if (lobe < 0.004) continue;
      vec4 lcK = texelFetch(uLampCols, at + ivec2(0, ${PER_BIN}), 0);
      vec2 lcT = lc.xz - cameraPosition.xz;
      lobe *= 1.0 - smoothstep(0.45, 0.95, abs(dot(lcT, lcC)) / max(length(lcT) * lcK.a, 1e-3));
      float fr = 0.02 + 0.98 * pow(clamp(1.0 - dot(V, normalize(Hc)), 0.0, 1.0), 5.0);
      float g = lc.w / d2 * fr * lobe / (6.2832 * sa * sc * 4.0 * max(nv, 0.03));
      // houses between the water here and the lamp (round a bend of the canal) hide it
      vec2 way = toL.xz * max(0.0, 1.0 - 14.0 / max(length(toL.xz), 14.0));
      for (int k = 1; k <= 3; k++) {
        vec2 q = P.xz + way * (float(k) * 0.3);
        float sh = (textureLod(uField, (q - uFieldRect.xy) * uFieldRect.zw, 0.0).r * 255.0 - 40.0) * 0.2 * uFieldPixel;
        g *= mix(1.0, smoothstep(-10.0, -5.0, sh), uFieldOn);
      }
      lcS += lcK.rgb * g;
    }
    // never brighter than the lamp's own globe
    float lcL = max(lcS.r, max(lcS.g, lcS.b));
    col += lcS * (lcOn * 0.35 / (1.0 + 0.35 * lcL / 0.9));
  }

  // ---- autumn: the leaves of the trees of the banks lie on the still water of canals and small rivers, thick along
  // the walls and where the wind has driven them together, a scatter further out; each a fleck of 9 x 5 cm that
  // drifts with the flow (plain arithmetic on hashes: nothing here can make a NaN)
  #ifdef WATER_DETAIL
  if (uCanalLeaves > 0.01 && open < 0.98) {
    float lvSeen = resolved(foot, 0.1);
    float lvDrift = smoothstep(0.5, 0.8, vwNoise2(P.xz / 7.0 + 3.1) * 0.6 + vwNoise2(P.xz / 1.9 - 1.7) * 0.4);
    float lvDens = (1.0 - open) * uCanalLeaves * (0.02 + 0.3 * (1.0 - smoothstep(0.15, 2.2, shore)) + 0.2 * lvDrift) * (1.0 - iceCover);
    vec2 lvQ = (P.xz - uFlow * uTime * 0.35) / 0.2;
    vec2 lvC = floor(lvQ);
    vec3 lvH = vec3(vwHash12(lvC + 0.5), vwHash22(lvC));
    vec2 lvO = (fract(lvQ) - 0.5 - (lvH.yz - 0.5) * 0.4) * 0.2;
    float lvA = lvH.y * 6.2832;
    lvO = vec2(lvO.x * cos(lvA) + lvO.y * sin(lvA), lvO.y * cos(lvA) - lvO.x * sin(lvA));
    // an oval with a pointed tip (the leaf of the garden pools: vegetation/pond.js)
    float lvL = lvO.x / 0.052, lvW = lvO.y / (0.031 * (1.0 - 0.55 * smoothstep(0.0, 1.0, lvL)));
    float lvLeaf = (1.0 - smoothstep(0.8, 1.05, lvL * lvL + lvW * lvW)) * step(lvH.x, lvDens);
    // far off a leaf is smaller than a pixel: the share of the water they cover tints it instead
    float lvOn = mix(lvDens * 0.11, lvLeaf * 0.92, lvSeen);
    vec3 lvCol = mix(vec3(0.42, 0.27, 0.035), vec3(0.2, 0.085, 0.025), mix(0.4, lvH.z, lvSeen));
    col = mix(col, lvCol * irr * RECIPROCAL_PI * mix(0.6, 1.0, bankAo), lvOn);
  }
  #endif

  // ---- wake foam: air beaten into the water makes it milky, bubbles lie on it as a lace whose holes grow as it dies
  if (foam > 0.004) {
    float f = clamp(foam, 0.0, 1.0);
    vec2 fp = P.xz + sl * 1.6;
    float lace = vwNoise2(fp / 0.85 + uTime * 0.07) * 0.56 + vwNoise2(fp / 0.31 - uTime * 0.05) * 0.44;
    float seen = 1.0 - smoothstep(0.12, 0.6, dist * 0.0016 / max(V.y, 0.06));
    float web = smoothstep(0.8 - 0.95 * f, 1.02 - 0.75 * f, lace) * smoothstep(0.0, 0.12, f);
    col = mix(col, uFoam * vec3(0.42, 0.55, 0.52) * irr * RECIPROCAL_PI, f * 0.3 * (1.0 - iceCover));
    col = mix(col, uFoam * irr * RECIPROCAL_PI, mix(f * 0.62, web * 0.88, seen) * (1.0 - iceCover));
  }

  // ---- ice and snow
  #ifdef WATER_ICE
  if (iceCover > 0.001) {
    vec3 alb = mix(uIceColor, uSnowColor, smoothstep(0.25, 0.6, iceTone + 0.35 * (1.0 - open)));
    vec3 iceLit = alb * irr * RECIPROCAL_PI + sky * 0.04;
    col = mix(col, iceLit, iceCover);
  }
  #endif

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

/**
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {{waves: import('three').Texture, field: import('three').Texture, level: number}} opts
 * @returns {ShaderMaterial} with `userData.set*` helpers left to the water system (plain uniforms)
 */
export function createWaterMaterial(ctx, opts) {
  const eu = ctx.env.uniforms;
  const L = WATER_LOOK;
  const col = (a) => ({ value: new Color(a[0], a[1], a[2]) });
  const uniforms = {
    // every shared env uniform by reference: chunks of other systems (fog, exposure) may read any of them
    ...eu,
    ...UniformsUtils.clone(UniformsLib.fog),
    uWaves: { value: opts.waves },
    uField: { value: opts.field },
    uFieldRect: { value: new Vector4(0, 0, 1, 1) },
    uFieldOn: { value: 0 },
    uFieldPixel: { value: 2.75 },
    uTileMask: { value: null },
    uTileRect: { value: new Vector4(0, 0, 1, 1) },
    uTileSize: { value: 250 },
    // set by the far system (src/world/far.js): the map of the world beyond the data
    uFarOuter: { value: null },
    uFarOuterRect: { value: new Vector4(0, 0, 1, 1) },
    uFarOuterData: { value: new Vector4(0, 0, 0, 0) },
    uFarOuterOn: { value: 0 },
    uRefl: { value: null },
    uReflMatrix: { value: new Matrix4() },
    uReflOn: { value: 0 },
    uReflDistort: { value: new Vector2(0.6, 1) },
    uWake: { value: null },
    uWakeRect: { value: new Vector4(0, 0, 1, 1) },
    uWakeOn: { value: 0 },
    uKelvin: { value: null },
    uKelvinRect: { value: new Vector4(0, 0, 1, 1) },
    uKelvinOn: { value: 0 },
    uTime: eu.uTime,
    uLightDir: eu.uLightDir,
    uSunColor: eu.uSunColor,
    uSunIntensity: eu.uSunIntensity,
    uAmbientSky: eu.uAmbientSky,
    uAmbientIntensity: eu.uAmbientIntensity,
    uSkyZenith: eu.uSkyZenith,
    uSkyHorizon: eu.uSkyHorizon,
    uNight: eu.uNight,
    // The sky system adds uLampsOn; until it exists the water system drives its own copy from uNight.
    uLampsOn: eu.uLampsOn || { value: 0 },
    uRain: eu.uRain,
    uCloudCover: eu.uCloudCover,
    uWindDir: { value: new Vector2(1, 0) },
    uWindDir2: { value: new Vector2(0.85, 0.52) },
    uWindAmp: { value: 0.8 },
    uFlow: { value: new Vector2(-1, 0) },
    uIce: { value: 0 },
    // (not `uLeaves`: the garden pools add a uniform of that name to their copy of this shader, vegetation/pond.js)
    uCanalLeaves: { value: 0 },
    uIceDrift: { value: 0 },
    uLevel: { value: opts.level },
    uBodyRiver: col(L.bodyRiver),
    uBodyCanal: col(L.bodyCanal),
    uBank: col(L.bank),
    // the lamps by the water, sorted round the camera (lampColumns.js, set by the water system)
    uLampCols: { value: null },
    uLampColsOn: { value: 0 },
    uSnowColor: col(L.snow),
    uIceColor: col(L.ice),
    uFoam: col(L.foam),
  };
  const material = new ShaderMaterial({
    name: 'water',
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    fog: true,
    defines: { WATER_DETAIL: 1 },
  });
  return material;
}

const PROBE_FRAG = /* glsl */ `
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uField;
uniform vec4 uFieldRect;
uniform float uFieldOn;
uniform float uFieldPixel;
uniform float uProbeReach;
uniform float uProbeEvery;
void main() {
  #include <logdepthbuf_fragment>
  // one pixel in uProbeEvery, evenly strewn: a few specks of water between balusters are no reason for a mirror
  if (fract(floor(gl_FragCoord.x) * 0.7548777 + floor(gl_FragCoord.y) * 0.5698403) * uProbeEvery >= 1.0) discard;
  vec2 d = vWorld.xz - cameraPosition.xz;
  if (dot(d, d) > uProbeReach * uProbeReach) discard;
  float shore = 40.0;
  if (uFieldOn > 0.5) shore = (texture2D(uField, (vWorld.xz - uFieldRect.xy) * uFieldRect.zw).r * 255.0 - 40.0) * 0.2 * uFieldPixel;
  // land by the overview (a pixel's slack at the bank): a crack between two road meshes there is no water
  if (shore < -uFieldPixel) discard;
  gl_FragColor = vec4(0.0);
}
`;

/**
 * The water probe: the water plane drawn once more without colour or depth writes, only where the shore field
 * has water within `uProbeReach` metres of the camera. An occlusion query around it tells whether real water shows
 * (src/world/water/reflection.js `WaterVisibility`); the plane itself also passes the depth test in sub-pixel
 * cracks between the road and pavement meshes far down a street, which would keep the reflection on for nothing.
 * Shares the field uniforms of the water material. `uProbeEvery`: one pixel in so many is asked, so that water must
 * fill about that many pixels to count.
 * @param {ShaderMaterial} water the water material
 * @returns {ShaderMaterial}
 */
export function createWaterProbeMaterial(water) {
  const u = water.uniforms;
  return new ShaderMaterial({
    name: 'water-probe',
    uniforms: { uField: u.uField, uFieldRect: u.uFieldRect, uFieldOn: u.uFieldOn, uFieldPixel: u.uFieldPixel, uProbeReach: { value: 600 }, uProbeEvery: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: PROBE_FRAG,
    colorWrite: false,
    depthWrite: false,
    fog: false,
  });
}

/**
 * Switch shader features. Only recompiles when something changed.
 * @param {ShaderMaterial} material
 * @param {{detail: boolean, reflection: boolean, ice: boolean}} f
 */
export function setWaterFeatures(material, f) {
  const want = {};
  if (f.detail) want.WATER_DETAIL = 1;
  if (f.reflection) want.WATER_REFLECTION = 1;
  if (f.ice) want.WATER_ICE = 1;
  const cur = material.defines || {};
  const keys = ['WATER_DETAIL', 'WATER_REFLECTION', 'WATER_ICE'];
  let same = true;
  for (const k of keys) if (!!cur[k] !== !!want[k]) same = false;
  if (same) return;
  material.defines = want;
  material.needsUpdate = true;
}
