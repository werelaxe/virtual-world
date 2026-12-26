/**
 * Materials of the street furniture (main thread): one lit material for every model, one for the water of the
 * fountains and one for the faces (signs, dials, posters, stop names) of the atlas. All three are
 * MeshStandardMaterials extended with core/shader.js, so shadows, fog and tone mapping keep working.
 *
 * Model vertices carry (models.js, geom.js): `color` sRGB bytes, `aMat` = (roughness, metalness, flags, part)
 * in 0..255, `aAux` (pivot of a clock hand, distance from the pole of a flag, height along a water jet).
 * Instances carry `aState` = (seed, tint, A, B): `tint` an sRGB colour packed as r·65536 + g·256 + b for the
 * TINT parts (0: keep), A and B the state of a signal head (nav.js codes: LIGHT for vehicle heads, WALK for
 * pedestrian heads; B = seconds left).
 */
import { MeshStandardMaterial, DoubleSide, FrontSide, NoToneMapping, Vector2 } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { FLAG, PART } from './geom.js';
import { FACE_FLAG } from './kinds.js';

/**
 * Uniforms shared by the three materials.
 * @param {Object} env ctx.env.uniforms
 */
export function makeUniforms(env) {
  return {
    uTime: env.uTime,
    uWind: env.uWind,
    uSnow: env.uSnow,
    uWetness: env.uWetness,
    uLampsOn: env.uLampsOn,
    uNight: env.uNight,
    uPropClock: { value: 12 }, // local clock hours
    uPropDay: { value: 172 }, // day of the year
    uPropFade: { value: new Vector2(150, 180) }, // dither-out band of the draw distance, metres
    // 1: the frame is multisampled, glass covers part of the samples of a pixel (alpha to coverage); 0: it is a
    // screen door of whole pixels
    uPropMsaa: { value: 0 },
  };
}

/**
 * Whether the picture is drawn with several samples a pixel, by the post chain or by the canvas itself.
 * @param {import('../../core/engine.js').Ctx} ctx
 * @returns {boolean}
 */
export function multisampled(ctx) {
  const r = ctx.renderer;
  if (!r) return false;
  // (the post chain does the tone mapping itself: post.js)
  if (r.toneMapping === NoToneMapping) return /msaa/.test(String(ctx.settings.get('post.aa') || ''));
  const gl = r.getContext && r.getContext();
  const a = gl && gl.getContextAttributes && gl.getContextAttributes();
  return !!(a && a.antialias);
}

const COMMON_V = /* glsl */ `
uniform float uTime;
uniform vec3 uWind;
uniform float uPropClock;
uniform float uPropDay;
uniform float uLampsOn;
uniform float uNight;
attribute vec4 aMat;
attribute vec3 aAux;
attribute vec4 aState;
varying vec3 vPropWorld;
varying vec4 vPropMat;
varying vec3 vPropEmit;
varying vec3 vPropNormalW;
varying vec3 vPropPat;
float propSrgb(float c) { return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4); }
vec3 propLinear(vec3 c) { c = clamp(c, 0.0, 1.0); return vec3(propSrgb(c.r), propSrgb(c.g), propSrgb(c.b)); }
bool propHas(float flags, float bit) { return mod(floor(flags / bit), 2.0) > 0.5; }
`;

/**
 * The lit material of every model.
 * @param {ReturnType<typeof makeUniforms>} U
 */
export function makeModelMaterial(U) {
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: FrontSide });
  mat.userData.lampBody = true;
  mat.alphaToCoverage = true; // glass on a multisampled frame (uPropMsaa); without samples it does nothing
  mat.name = 'props';
  extendMaterial(mat, {
    id: 'props',
    uniforms: U,
    vertexHeader: COMMON_V,
    vertex: {
      beginnormal_vertex: /* glsl */ `
float propPart = aMat.w;
vec3 propPivot = aAux;
float propAng = 0.0;
// clock hands turn around their pivot (front: clockwise seen from +z, back: from -z)
if (propPart > 5.5 && propPart < 7.5) {
  float hrs = mod(uPropClock, 12.0);
  propAng = -(propPart < 6.5 ? hrs / 12.0 : fract(uPropClock)) * 6.2831853;
} else if (propPart > 11.5 && propPart < 13.5) {
  float hrs = mod(uPropClock, 12.0);
  propAng = (propPart < 12.5 ? hrs / 12.0 : fract(uPropClock)) * 6.2831853;
}
float propC = cos(propAng);
float propS = sin(propAng);
objectNormal = vec3(objectNormal.x * propC - objectNormal.y * propS, objectNormal.x * propS + objectNormal.y * propC, objectNormal.z);
// the flag turns downwind
float propFlagYaw = 0.0;
float propWindS = length(uWind.xz);
if (propPart > 7.5 && propPart < 8.5) {
  propFlagYaw = propWindS > 0.05 ? atan(-uWind.z, uWind.x) : 0.0;
  float cy = cos(propFlagYaw);
  float sy = sin(propFlagYaw);
  objectNormal = vec3(objectNormal.x * cy + objectNormal.z * sy, objectNormal.y, -objectNormal.x * sy + objectNormal.z * cy);
}`,
      begin_vertex: /* glsl */ `
if (propAng != 0.0) {
  vec2 d = transformed.xy - propPivot.xy;
  transformed.xy = propPivot.xy + vec2(d.x * propC - d.y * propS, d.x * propS + d.y * propC);
}
if (propPart > 7.5 && propPart < 8.5) {
  float x = aAux.x;
  float lift = clamp(propWindS / 7.0, 0.12, 1.0);
  float ph = aState.x * 6.2831853;
  float wave = sin(x * 3.4 - uTime * (5.0 + 5.0 * lift) + ph) * (0.05 + 0.1 * lift) * (x / 1.5);
  // weak wind: the cloth hangs down along the pole
  transformed = vec3(x * lift, transformed.y - x * (1.0 - lift) * 0.92, transformed.z + wave);
  float cy = cos(propFlagYaw);
  float sy = sin(propFlagYaw);
  transformed = vec3(transformed.x * cy + transformed.z * sy, transformed.y, -transformed.x * sy + transformed.z * cy);
}
// flowers of the planters only in season
if (propPart > 10.5 && propPart < 11.5) {
  float bloom = smoothstep(128.0, 145.0, uPropDay) * (1.0 - smoothstep(268.0, 285.0, uPropDay));
  transformed = mix(propPivot, transformed, bloom);
}`,
      color_vertex: /* glsl */ `
{
  vec3 c = vColor.rgb;
  float tint = aState.y;
  if (tint > 0.5 && propHas(aMat.z, ${FLAG.TINT}.0)) {
    float r = floor(tint / 65536.0);
    float g = floor(mod(tint, 65536.0) / 256.0);
    float b = mod(tint, 256.0);
    c = vec3(r, g, b) / 255.0;
  }
  vColor.rgb = propLinear(c);
  vPropMat = aMat;
  // lamps of the signal heads: A = state of the head (nav.js), B = seconds left
  vec3 e = vec3(0.0);
  float p = aMat.w;
  float st = floor(aState.z + 0.5);
  float blink = step(0.5, fract(uTime));
  float k = mix(5.0, 2.6, uNight);
  if (p > 0.5 && p < 1.5) { if (st > 2.5) e = vec3(1.0, 0.07, 0.03) * k; }
  else if (p > 1.5 && p < 2.5) { if (st > 1.5 && st < 2.5 || st > 3.5 || st < 0.5 && blink > 0.5) e = vec3(1.0, 0.5, 0.04) * k; }
  else if (p > 2.5 && p < 3.5) { if (st > 0.5 && st < 1.5 && (aState.w > 3.0 || blink > 0.5)) e = vec3(0.12, 1.0, 0.55) * k; }
  else if (p > 3.5 && p < 4.5) { if (st > 2.5) e = vec3(1.0, 0.1, 0.05) * k; }
  else if (p > 4.5 && p < 5.5) { if (st > 0.5 && st < 1.5 || st > 1.5 && st < 2.5 && blink > 0.5) e = vec3(0.15, 1.0, 0.6) * k; }
  else if (p > 8.5 && p < 9.5) e = c * 2.2 * clamp(max(uLampsOn, uNight), 0.0, 1.0);
  else if (p > 9.5 && p < 10.5) e = vec3(1.0, 0.55, 0.08) * mix(0.6, 1.6, uNight);
  else if (p > 21.5 && p < 22.5) e = c * mix(0.8, 0.45, uNight);
  vPropEmit = e;
  if (dot(e, e) > 0.0) vColor.rgb = mix(vColor.rgb, normalize(e + 1e-4) * 0.6, 0.7);
}`,
      worldpos_vertex: /* glsl */ `
vPropWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
vPropNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal + 1e-6);
{
  // coordinates of the surface patterns: metres along the instance's x and up from its base
  vec3 ax = vec3(instanceMatrix[0].x, 0.0, instanceMatrix[0].z);
  float al = length(ax);
  vec2 dir = al > 1e-5 ? ax.xz / al : vec2(1.0, 0.0);
  vPropPat = vec3(dot(vPropWorld.xz, dir), vPropWorld.y - instanceMatrix[3].y, aMat.w);
}`,
    },
    fragmentHeader: /* glsl */ `
#include <vw_noise>
varying vec3 vPropPat;
uniform float uSnow;
uniform float uWetness;
uniform vec2 uPropFade;
uniform float uPropMsaa;
varying vec3 vPropWorld;
varying vec4 vPropMat;
varying vec3 vPropEmit;
varying vec3 vPropNormalW;
float propDither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// (the varying is a hair off the whole number on some pixels: round it first, or a flag flickers from pixel to pixel)
bool propHasF(float flags, float bit) { return mod(floor(floor(flags + 0.5) / bit), 2.0) > 0.5; }`,
    fragment: {
      clipping_planes_fragment: /* glsl */ `
{
  float d = length(vPropWorld.xz - cameraPosition.xz);
  float fade = clamp((uPropFade.y - d) / max(uPropFade.y - uPropFade.x, 1.0), 0.0, 1.0);
  if (fade < propDither(gl_FragCoord.xy)) discard;
  // glass: screen-door transparency; clear walls (no snow lies on them) keep one pixel in four, roof sheet two
  if (uPropMsaa < 0.5 && propHasF(vPropMat.z, ${FLAG.GLASS}.0)) {
    vec2 gp = mod(floor(gl_FragCoord.xy), 2.0);
    if (propHasF(vPropMat.z, ${FLAG.NOSNOW}.0) ? gp.x + gp.y > 0.5 : abs(gp.x - gp.y) < 0.5) discard;
  }
}`,
      color_fragment: /* glsl */ `
{
  float pp = vPropPat.z;
  if (pp > 16.5 && pp < 21.5) {
    float u = vPropPat.x;
    float v = vPropPat.y;
    float pFw = max(fwidth(v), 0.3 * fwidth(u));
    if (pp < 17.5) {
      // brickwork: 65 mm bricks in 77 mm courses, stretcher bond, dusty mortar; from afar, where a course is under
      // three pixels, the mean tone (the bare joints broke up into white dashes)
      float row = floor(v / 0.077);
      float uu = u / 0.26 + 0.5 * mod(row, 2.0);
      vec2 cell = vec2(floor(uu), row);
      float m = min(min(fract(uu), 1.0 - fract(uu)) * 0.26, min(fract(v / 0.077), 1.0 - fract(v / 0.077)) * 0.077);
      float var = vwHash12(cell);
      float far = smoothstep(0.012, 0.03, pFw);
      diffuseColor.rgb *= 0.82 + 0.32 * mix(var, 0.5, far);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.29, 0.26), mix(1.0 - smoothstep(0.004, 0.008, m), 0.19, far));
    } else if (pp < 18.5) {
      // PO-2: rows of raised diamonds, stained concrete
      vec2 q = vec2(u / 0.33, v / 0.24);
      vec2 f = abs(fract(q) - 0.5);
      float d = f.x + f.y;
      diffuseColor.rgb *= 0.86 + 0.16 * smoothstep(0.5, 0.18, d) + 0.06 * smoothstep(0.42, 0.5, d);
      diffuseColor.rgb *= 0.85 + 0.25 * vwNoise2(vec2(u, v) * 1.7);
      diffuseColor.rgb *= 1.0 - 0.25 * smoothstep(0.9, 0.0, v) * vwNoise2(vec2(u * 3.0, 0.5));
    } else if (pp < 19.5) {
      // profiled sheet: trapezoid ribs every 0.2 m
      float f = fract(u / 0.2);
      diffuseColor.rgb *= 0.78 + 0.3 * smoothstep(0.1, 0.2, f) * (1.0 - smoothstep(0.45, 0.55, f)) + 0.08 * step(0.55, f);
      diffuseColor.rgb *= 0.9 + 0.15 * vwNoise2(vec2(u * 0.5, v * 2.0));
    } else if (pp > 20.5) {
      // dressed granite: 1.5 m blocks in two courses under the coping, no two of one shade; coarse grain near by,
      // rain runs from the coping, the foot dark with road dirt
      // (a tread or a coping lies flat: there the height says nothing, slabs across and the grain of the plan)
      bool sFlat = abs(vPropNormalW.y) > 0.7;
      vec2 sG = sFlat ? vPropWorld.xz : vec2(u, v);
      if (sFlat) v = 0.8;
      float sRow = floor(v / 0.46);
      float sU = u / 1.5 + 0.5 * mod(sRow, 2.0);
      float sPx = max(fwidth(sG.x), fwidth(sG.y));
      float sJ = min(min(fract(sU), 1.0 - fract(sU)) * 1.5, min(fract(v / 0.46), 1.0 - fract(v / 0.46)) * 0.46);
      float sTone = vwHash12(vec2(floor(sU), sRow + 3.7));
      float sGrain = vwNoise2(sG * 95.0) * (1.0 - smoothstep(0.004, 0.02, sPx))
        + 0.7 * (vwNoise2(sG * 23.0 + 4.1) - 0.5) * (1.0 - smoothstep(0.02, 0.09, sPx)) + 0.5 * smoothstep(0.004, 0.02, sPx);
      vec2 sP = sFlat ? vPropWorld.xz : vec2(vPropWorld.x + vPropWorld.z, v);
      float sBlot = vwNoise2(sP * vec2(0.9, 1.4)) * 0.6 + vwNoise2(sP * vec2(2.7, 3.6) + 9.2) * 0.4;
      float sRun = smoothstep(0.52, 0.85, vwNoise2(vec2(sP.x * 4.3, v * 0.5))) * smoothstep(0.05, 0.75, v);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), 0.35);
      diffuseColor.rgb *= (0.72 + 0.26 * sTone) * (0.8 + 0.36 * sGrain) * (0.72 + 0.5 * sBlot) * (1.0 - 0.32 * sRun);
      diffuseColor.rgb *= 1.0 - 0.4 * smoothstep(0.32, 0.0, v);
      diffuseColor.rgb *= 1.0 - 0.6 * (1.0 - smoothstep(0.005, 0.009 + sPx, sJ)) * clamp(0.02 / max(sPx, 0.001), 0.0, 1.0);
    } else {
      // planks: 0.12 m boards, 0.015 m gaps
      float f = fract(u / 0.135);
      float id = floor(u / 0.135);
      diffuseColor.rgb *= 0.78 + 0.35 * vwHash12(vec2(id, 3.1));
      diffuseColor.rgb *= 1.0 - 0.75 * step(0.89, f);
      diffuseColor.rgb *= 0.88 + 0.2 * vwNoise2(vec2(u * 8.0, v * 0.7));
    }
  }
  float up = clamp(vPropNormalW.y, 0.0, 1.0);
  float snow = propHasF(vPropMat.z, ${FLAG.NOSNOW}.0) ? 0.0 : uSnow * smoothstep(0.55, 0.9, up);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.88, 0.9), snow);
  diffuseColor.rgb *= 1.0 - 0.25 * uWetness * (1.0 - snow);
  if (uPropMsaa > 0.5 && propHasF(vPropMat.z, ${FLAG.GLASS}.0)) diffuseColor.a = propHasF(vPropMat.z, ${FLAG.NOSNOW}.0) ? 0.27 : 0.52;
}`,
      roughnessmap_fragment: /* glsl */ `
roughnessFactor = clamp(vPropMat.x / 255.0, 0.04, 1.0);
roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45, uWetness);
roughnessFactor = mix(roughnessFactor, 0.85, uSnow * smoothstep(0.55, 0.9, clamp(vPropNormalW.y, 0.0, 1.0)));`,
      metalnessmap_fragment: 'metalnessFactor = clamp(vPropMat.y / 255.0, 0.0, 1.0);',
      // the raised diamonds of the PO-2 panels: a bump from the pattern (screen-space derivatives, as three's
      // bump map does), guarded against a zero determinant
      normal_fragment_maps: /* glsl */ `
if (vPropPat.z > 17.5 && vPropPat.z < 18.5) {
  vec2 pq = vec2(vPropPat.x / 0.33, vPropPat.y / 0.24);
  vec2 pf = abs(fract(pq) - 0.5);
  float ph = 0.035 * max(0.0, 0.44 - (pf.x + pf.y));
  vec2 pdH = vec2(dFdx(ph), dFdy(ph));
  vec3 psx = dFdx(-vViewPosition);
  vec3 psy = dFdy(-vViewPosition);
  vec3 pr1 = cross(psy, normal);
  vec3 pr2 = cross(normal, psx);
  float pdet = dot(psx, pr1) * faceDirection;
  vec3 pn = abs(pdet) * normal - sign(pdet) * (pdH.x * pr1 + pdH.y * pr2);
  float pl = length(pn);
  if (abs(pdet) > 1e-14 && pl > 1e-14) normal = pn / pl;
}`,
      emissivemap_fragment: 'totalEmissiveRadiance += vPropEmit;',
      // glass and polycarbonate let the light of the far side through: a shelter roof is bright from below
      lights_fragment_end: {
        after: /* glsl */ `
#if NUM_HEMI_LIGHTS > 0
if (propHasF(vPropMat.z, ${FLAG.GLASS}.0)) reflectedLight.indirectDiffuse += 0.8 * getHemisphereLightIrradiance(hemisphereLights[0], -normal) * BRDF_Lambert(diffuseColor.rgb);
#endif`,
      },
    },
  });
  return mat;
}

/**
 * Water of the fountains: a surface with ripples and jets that flicker; dry out of season (May to mid-October).
 * @param {ReturnType<typeof makeUniforms>} U
 */
export function makeWaterMaterial(U) {
  const mat = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.85, depthWrite: false, side: DoubleSide });
  mat.name = 'props-water';
  extendMaterial(mat, {
    id: 'props-water',
    uniforms: U,
    vertexHeader: COMMON_V + 'varying vec3 vPropAux;',
    vertex: {
      begin_vertex: /* glsl */ `
{
  float season = step(121.0, uPropDay) * step(uPropDay, 288.0);
  vPropAux = aAux;
  if (season < 0.5) transformed = vec3(0.0);
  else if (aAux.y > 0.0) {
    // the jet sways and pulses a little
    float t = aAux.y;
    float ph = aState.x * 6.2831853;
    transformed.xz += vec2(sin(uTime * 2.3 + ph), cos(uTime * 1.9 + ph)) * 0.04 * t;
    transformed.y *= 1.0 + 0.04 * sin(uTime * 3.1 + ph);
  }
}`,
      color_vertex: 'vColor.rgb = propLinear(vColor.rgb); vPropMat = aMat; vPropEmit = vec3(0.0);',
      worldpos_vertex: /* glsl */ `
vPropWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
vPropNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal + 1e-6);`,
    },
    fragmentHeader: /* glsl */ `
uniform vec2 uPropFade;
uniform float uTime;
varying vec3 vPropWorld;
varying vec3 vPropAux;
#include <vw_noise>`,
    fragment: {
      clipping_planes_fragment: /* glsl */ `
{
  float d = length(vPropWorld.xz - cameraPosition.xz);
  if (d > uPropFade.y) discard;
}`,
      color_fragment: /* glsl */ `
{
  float t = vPropAux.y;
  if (t > 0.0) {
    // streaks running down the jet and the falling veil
    float n = vwNoise2(vec2(vPropAux.z * 3.0, t * 6.0 - uTime * 4.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), 0.35 * n);
    diffuseColor.a *= mix(0.55, 0.85, n) * (1.0 - smoothstep(1.6, 2.0, t));
  }
}`,
      normal_fragment_maps: /* glsl */ `
if (vPropAux.y <= 0.0) {
  vec2 q = vPropWorld.xz * 2.2;
  float a = vwNoise2(q + vec2(uTime * 0.6, uTime * 0.4));
  float b = vwNoise2(q * 1.7 - vec2(uTime * 0.5, -uTime * 0.7));
  normal = normalize(normal + vec3(a - 0.5, 0.0, b - 0.5) * 0.35);
}`,
    },
  });
  return mat;
}

/**
 * Faces of the atlas: quads with the sign, dial, poster or text; back sides grey (sign backs) unless the face
 * has art on the back. Instances carry `aUv` (u0, v0, u1, v1) and `aFace` (flags, seed).
 * @param {ReturnType<typeof makeUniforms>} U
 * @param {import('three').Texture} map
 */
export function makeFaceMaterial(U, map) {
  const mat = new MeshStandardMaterial({ map, roughness: 0.5, metalness: 0, side: DoubleSide, alphaTest: 0.5, transparent: false });
  mat.name = 'props-faces';
  extendMaterial(mat, {
    id: 'props-faces',
    uniforms: U,
    vertexHeader: /* glsl */ `
attribute vec4 aUv;
attribute vec2 aFace;
varying vec2 vFaceInfo;
varying vec3 vFaceWorld;`,
    vertex: {
      uv_vertex: { after: 'vMapUv = mix(aUv.xy, aUv.zw, uv);' },
      worldpos_vertex: 'vFaceWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vFaceInfo = aFace;',
    },
    fragmentHeader: /* glsl */ `
uniform float uLampsOn;
uniform float uNight;
uniform float uSnow;
uniform vec2 uPropFade;
varying vec2 vFaceInfo;
varying vec3 vFaceWorld;
float faceDither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
bool faceHas(float flags, float bit) { return mod(floor(floor(flags + 0.5) / bit), 2.0) > 0.5; }`,
    fragment: {
      clipping_planes_fragment: /* glsl */ `
{
  float d = length(vFaceWorld.xz - cameraPosition.xz);
  float fade = clamp((uPropFade.y - d) / max(uPropFade.y - uPropFade.x, 1.0), 0.0, 1.0);
  if (fade < faceDither(gl_FragCoord.xy)) discard;
}`,
      map_fragment: {
        after: /* glsl */ `
if (!gl_FrontFacing && !faceHas(vFaceInfo.x, ${FACE_FLAG.BACKART}.0)) diffuseColor.rgb = vec3(0.27, 0.29, 0.30);`,
      },
      roughnessmap_fragment: 'roughnessFactor = faceHas(vFaceInfo.x, 4.0) ? 0.18 : 0.45;',
      // a poster is a paper bill behind glass, not a screen: it stays below the floodlit fronts
      emissivemap_fragment: /* glsl */ `
if (gl_FrontFacing && faceHas(vFaceInfo.x, ${FACE_FLAG.LIT}.0)) totalEmissiveRadiance += diffuseColor.rgb * (faceHas(vFaceInfo.x, ${FACE_FLAG.POSTER}.0) ? 0.28 : 0.7) * clamp(max(uLampsOn, uNight), 0.0, 1.0);`,
    },
  });
  return mat;
}

export { PART };
