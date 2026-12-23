/**
 * The water surface material: one raw ShaderMaterial for the single city-wide water plane.
 *
 * What it draws, in the order of the fragment shader:
 * - where: the shore field (src/world/water/field.js) cuts the plane away over land that no tile covers;
 * - waves: four layers of the wave slope texture. Open water (the Neva) gets a wind sea whose strength
 *   follows `env.wind`; narrow water (canals) only a faint ripple, so it stays a mirror;
 * - Fresnel mix of the lit water body (life.md 9.10) and what the surface reflects: the planar reflection of
 *   the city when the water system renders one, otherwise the sky from the env colours with a stand-in for the
 *   dark banks of a canal;
 * - the glitter path of the sun or the moon, the shimmer of the embankment lamps at night;
 * - boat wakes (foam and extra ripples from the wake texture), ice and snow in winter;
 * - scene fog, tone mapping and the output colour space through the three.js chunks, exactly like the lit
 *   materials.
 */
import { ShaderMaterial, UniformsLib, UniformsUtils, Matrix4, Vector2, Vector4, Color } from 'three';
import '../../core/shader.js'; // registers <vw_noise>

/**
 * Colours of the look, linear RGB, in one place (every colour of the bible is an estimate: tune here).
 * `body*`: what the water itself sends back under white light of strength 1 (its diffuse albedo).
 */
export const WATER_LOOK = {
  /**
   * The Neva: dark blue-grey; the sky does the rest (steel under cloud, deep blue in the sun). The values
   * allow for the toe of the neutral tone mapping, which takes about 0.03 off dark colours.
   */
  bodyRiver: [0.034, 0.066, 0.105],
  /** Canals and small rivers: opaque green-brown (`#4A5A3C` in the sun on screen). */
  bodyCanal: [0.07, 0.095, 0.055],
  /** What a canal reflects where houses hide the sky (planar reflections off): a dull facade tone. */
  bank: [0.3, 0.27, 0.22],
  /** Sodium shimmer of the embankment lamps at night (street.md 6.4 `#FFB25A`). */
  lamp: [1.0, 0.45, 0.1],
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
uniform float uLevel;
uniform vec3 uBodyRiver;
uniform vec3 uBodyCanal;
uniform vec3 uBank;
uniform vec3 uLamp;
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
  vec2 sl = seaLayer(pf, uWindDir, 41.0, 1.9) * (0.8 * big);
  #ifdef WATER_DETAIL
  sl += seaLayer(pf, uWindDir2, 13.7, 1.2) * (0.62 * big);
  vec2 r1 = rippleLayer(P.xz, 6.3, vec2(0.13, 0.21) + uWindDir * 0.25);
  vec2 r2 = rippleLayer(P.zx, 2.1, vec2(-0.11, 0.07));
  float rip = 0.05 + 0.03 * uWindAmp + 0.3 * big;
  sl += r1 * rip + r2 * (rip * 0.8);
  sl += rippleLayer(P.xz, 23.0, vec2(0.05, -0.04)) * 0.05;
  #else
  vec2 r1 = rippleLayer(P.xz, 6.3, vec2(0.13, 0.21) + uWindDir * 0.25);
  sl += r1 * (0.07 + 0.3 * big);
  #endif
  float foam = 0.0;
  if (uWakeOn > 0.5) {
    vec2 wuv = (P.xz - uWakeRect.xy) * uWakeRect.zw;
    if (wuv.x > 0.0 && wuv.y > 0.0 && wuv.x < 1.0 && wuv.y < 1.0) {
      vec4 wk = texture2D(uWake, wuv);
      foam = wk.g;
      sl += rippleLayer(P.xz, 1.3, vec2(0.3, -0.2)) * (wk.r * 1.6);
    }
  }
  if (uRain > 0.01) sl += rippleLayer(P.xz, 0.83, vec2(1.7, -1.3)) * (0.5 * uRain);
  sl *= 1.0 - iceCover;
  // RMS slope of everything above, resolved or not: it widens highlights and keeps open water from mirroring
  float rms = (0.15 * big + 0.012 + 0.03 * uRain) * (1.0 - iceCover);

  vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y));
  float nv = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.98 * pow(max(1.0 - max(nv, 1.25 * rms), 0.0), 5.0);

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
  // Houses along a canal hide the low sky: a stand-in when there is no real reflection.
  float canyon = (1.0 - open) * smoothstep(0.8, 0.3, R.y);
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
    float jump = length(off);
    off *= min(1.0, 0.035 / max(jump, 1e-4));
    ruv = clamp(ruv + off, vec2(0.002), vec2(0.998));
    vec3 pr = texture2D(uRefl, ruv).rgb;
    // a NaN/Inf texel of the mirror pass would smear over the water through the filter: exponent bits, not
    // isnan(), which fast math (Metal, D3D) folds away
    if (any(equal(floatBitsToUint(pr) & uvec3(0x7f800000u), uvec3(0x7f800000u)))) pr = vec3(0.0);
    float reflW = mix(1.0, 0.6, clamp(rms * 5.0, 0.0, 1.0)) * (1.0 - 0.65 * smoothstep(0.035, 0.12, jump));
    refl = mix(refl, pr * mix(0.8, 1.0, bankAo), uReflOn * reflW);
  }
  #endif

  // ---- the water itself
  vec3 body = mix(uBodyCanal, uBodyRiver, open);
  vec3 col = body * irr * RECIPROCAL_PI * mix(0.6, 1.0, bankAo);
  col = mix(col, refl, fres);

  // ---- sun or moon on the water
  float sunVis = 1.0 - smoothstep(0.55, 0.95, uCloudCover) * 0.9;
  vec3 H = normalize(V + L);
  float haze = smoothstep(30.0, 500.0, dist);
  float dNear = glitter(max(dot(N, H), 0.0), 0.02 + 0.25 * rms);
  float dFar = glitter(max(H.y, 0.0), 0.012 + 1.1 * rms);
  float spec = mix(dNear, dFar, haze) * (0.02 + 0.98 * pow(max(1.0 - dot(V, H), 0.0), 5.0));
  spec /= 4.0 * max(nv, 0.08) * max(L.y, 0.12);
  // At night the light is the moon, which the night exposure lifts so that moonlit streets read; its glitter
  // then came out as a flat white plate (the ceiling of 12) as bright as the floodlit palaces. In life the moon's
  // path on the Neva is a faint silver band, many times dimmer than a floodlit facade: a lower ceiling and
  // strength at night. [E], tuned on the August night picture over the Strelka.
  float specMax = mix(12.0, 2.0, uNight);
  col += uSunColor * uSunIntensity * sunVis * min(spec, specMax) * mix(1.0, 0.3, uNight) * (1.0 - iceCover);

  // ---- lamps of the embankments shimmering along the banks
  float lampBand = uLampsOn * exp(-max(shore, 0.0) / 7.0) * (1.0 - iceCover);
  if (lampBand > 0.003) {
    // a lamp mirrors where the water is seen at its own low angle, across the canal, in broken glints on black water:
    // at one's feet the water shows the sky
    float graze = 1.0 - smoothstep(0.16, 0.5, V.y);
    float streak = pow(clamp(0.2 + 2.4 * r1.x + 1.8 * sl.y, 0.0, 1.0), 3.0);
    col += uLamp * lampBand * graze * streak * mix(0.35, 0.12, uReflOn);
  }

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
    uIceDrift: { value: 0 },
    uLevel: { value: opts.level },
    uBodyRiver: col(L.bodyRiver),
    uBodyCanal: col(L.bodyCanal),
    uBank: col(L.bank),
    uLamp: col(L.lamp),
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
void main() {
  #include <logdepthbuf_fragment>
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
 * Shares the field uniforms of the water material.
 * @param {ShaderMaterial} water the water material
 * @returns {ShaderMaterial}
 */
export function createWaterProbeMaterial(water) {
  const u = water.uniforms;
  return new ShaderMaterial({
    name: 'water-probe',
    uniforms: { uField: u.uField, uFieldRect: u.uFieldRect, uFieldOn: u.uFieldOn, uFieldPixel: u.uFieldPixel, uProbeReach: { value: 600 } },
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
