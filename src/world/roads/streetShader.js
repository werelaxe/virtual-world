/**
 * The shader of the street decal mesh (src/world/roads/street.js): kerb stones, gutters, paint, rails, cast
 * iron, tactile paving and stains are told apart by `aGround.x` (`DECAL`) and drawn from `uv`.
 *
 * Every pattern is filtered by the footprint of the pixel; paint wears by a seeded noise; the whole layer
 * fades out towards `uStreetFade` metres (the setting `roads.detailDistance`), goes dark and glossy with
 * `uWetness` and disappears under `uSnow`.
 */
import { MeshStandardMaterial } from 'three';
import { extendMaterial, worldPosExt } from '../../core/shader.js';
import { DecalLevel, makeDecalMaterial } from '../../core/decal.js';
import { DECAL, DASH } from './street.js';
import { glslColor } from './groundShader.js';

const dashGlsl = DASH.map((d, k) => `if (sV == ${k}) sDash = vec2(${d[0].toFixed(2)}, ${d[1].toFixed(2)});`).join('\n        ');

const HEADER = /* glsl */ `
varying vec4 vGnd;
varying vec2 vStUv;
varying vec3 vVwWorldPos;
uniform float uWetness;
uniform float uSnow;
uniform float uStreetFade;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
#include <vw_noise>
float stRough = 0.85;
float stSky = 0.0;
// coverage of the part x < w of a pattern with period 1, filtered over f
float stStripe(float x, float w, float f) {
  float t = fract(x);
  float a = smoothstep(0.0, f, t) * (1.0 - smoothstep(w, w + f, t));
  return mix(a, w, smoothstep(0.35, 0.9, f));
}
float stJoint(float x, float j, float f) {
  float e = 0.5 - abs(fract(x) - 0.5);
  return mix(1.0 - smoothstep(j - 0.5 * f, j + 0.5 * f + 1e-4, e), 2.0 * j, smoothstep(0.2, 0.7, f));
}
`;

const COLOR = /* glsl */ `
// A flat decal seen from below its own plane (a bridge deck from the water) or edge-on is thinner than a pixel; its
// corners snapped to the sub-pixel grid can turn it over, so back-face culling lets it through, and its varyings are
// extrapolated to garbage: a string of glaring dots along every bridge. The plane test and a value that is constant
// over a decal (its type, a whole number) tell such a fragment.
if (!(dot(vNormal, vViewPosition) > 0.0) || !(abs(fract(vGnd.x + 0.5) - 0.5) < 0.02)) discard;
{
  int sT = int(vGnd.x + 0.5);
  int sV = int(vGnd.y + 0.5);
  float sWear = vGnd.z / 255.0;
  // the strip between the two tracks of a double line is two ribbons, one from each track, meeting on the midline:
  // one seed for both, or their tone, paving and slush would not agree across it
  float sSeed = sT == ${DECAL.TRACKBED} && sV == 1 ? 61.0 : vGnd.w;
  vec2 sUv = vStUv;
  vec2 sF = fwidth(sUv) + 1e-5;
  vec2 sP = vec2(vVwWorldPos.x, -vVwWorldPos.z);
  float sDist = distance(cameraPosition, vVwWorldPos);
  vec2 sPf = fwidth(sP);
  float sFine = 1.0 - smoothstep(0.015, 0.07, max(sPf.x, sPf.y));
  float sN = vwNoise2(sP * 1.3 + sSeed) * 0.65 + vwNoise2(sP * 7.0) * 0.35;
  float sG = sFine > 0.0 ? vwNoise2(sP * 47.0) : 0.5;
  vec3 sCol = diffuseColor.rgb;
  float sA = 1.0;
  float sSnowHide = 1.0;
  float sWetDark = 0.85;
  stRough = 0.85;

  if (sT == ${DECAL.KERB}) {
    // stones of 1.15 m counted along the edge's direction in world space, exactly as the ground shader
    // lays the kerb face (MAT.KERB), so the joints and the tone of each stone run over top and face
    float kAng = float(sV) * (3.14159265 / 256.0);
    float q = dot(sP, vec2(cos(kAng), sin(kAng))) / 1.15;
    float qf = fwidth(q) + 1e-5;
    float id = floor(q);
    float kVis = 1.0 - smoothstep(0.12, 0.45, qf);
    float h = mix(0.5, vwHash12(vec2(id, 7.0)), kVis);
    sCol *= 0.92 + 0.16 * h;
    sCol *= 1.0 + (sG - 0.5) * 0.3 * sFine + (vwNoise2(sP * 0.4) - 0.5) * 0.12;
    sCol *= 1.0 - 0.6 * stJoint(q, 0.0035, qf);
    // the joint against the pavement, the worn arris over the roadway
    sCol *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.04 + sF.y, 1.0 - sUv.y)) * (1.0 - smoothstep(0.3, 1.0, sF.y));
    sCol *= 1.0 + 0.1 * (1.0 - smoothstep(0.0, 0.25, sUv.y));
    stRough = 0.78;
    sSnowHide = 0.0;
    sWetDark = 0.68;
  } else if (sT == ${DECAL.GUTTER}) {
    float d = 1.0 - sUv.y;
    float dirt = d * d * d * (0.1 + 0.5 * vwNoise2(vec2(sUv.x * 0.35, sSeed)));
    sCol = vec3(0.05, 0.045, 0.038);
    sA = dirt * (0.6 + 0.4 * sG);
    // rain runs along the kerb
    float water = uWetness * smoothstep(0.25, 0.75, d + (vwNoise2(vec2(sUv.x * 0.6, sSeed + 9.0)) - 0.5) * 0.7);
    sA = max(sA, water * 0.75);
    stRough = mix(0.9, 0.05, water);
    stSky = water;
    sWetDark = 1.0;
  } else if (sT == ${DECAL.LINE} || sT == ${DECAL.PAINT} || sT == ${DECAL.ZEBRA} || sT == ${DECAL.BUMP}) {
    if (sT == ${DECAL.LINE}) {
      sA = 1.0 - smoothstep(1.0 - sF.y * 1.5, 1.0 + 1e-4, abs(sUv.y));
      vec2 sDash = vec2(0.0);
      ${dashGlsl}
      if (sDash.y > 0.0) {
        float per = sDash.x + sDash.y;
        sA *= stStripe(sUv.x / per, sDash.x / per, sF.x / per);
      }
    } else if (sT == ${DECAL.ZEBRA}) {
      float st = stStripe(sUv.y + 0.2, 0.4, sF.y);
      if (sV == 1) sCol = mix(${glslColor('#e9b000')} * 0.9, sCol, st);
      else sA = st;
      // tyres wear the paint in the wheel tracks
      sWear = clamp(sWear + 0.25 * vwNoise2(vec2(sUv.y * 0.6, sSeed)), 0.0, 1.0);
    } else if (sT == ${DECAL.BUMP}) {
      float st = stStripe(sUv.y * 2.0, 0.5, sF.y * 2.0);
      sCol = mix(vec3(0.02), sCol, st) * mix(0.75, 1.2, sUv.x);
      sWear *= 0.4;
    }
    // worn paint: gone where the noise is below the wear, thin and grey elsewhere
    float keep = smoothstep(sWear * 0.8 - 0.12, sWear * 0.8 + 0.12, sN * 0.75 + sG * 0.25);
    float far = smoothstep(0.1, 0.5, max(sPf.x, sPf.y));
    sA *= mix(keep, 1.0 - sWear * 0.55, far);
    sCol *= 0.74 + 0.26 * sN;
    sCol *= 1.0 + (sG - 0.5) * 0.2 * sFine;
    stRough = 0.7;
  } else if (sT == ${DECAL.TRACKBED}) {
    float ax = abs(sUv.y);
    bool setts = sSeed < 110.0;
    vec2 q = setts ? vec2(sUv.y / 0.2 + 0.5 * mod(floor(sUv.x / 0.1), 2.0), sUv.x / 0.1) : vec2(sUv.y / 1.2 + 0.5, sUv.x / 2.2);
    vec2 f = setts ? sF.yx / vec2(0.2, 0.1) : sF.yx / vec2(1.2, 2.2);
    float vis = 1.0 - smoothstep(0.3, 0.9, max(f.x, f.y));
    float h = mix(0.5, vwHash12(floor(q) + sSeed), vis);
    sCol = setts ? ${glslColor('#5e6063')} * (0.8 + 0.4 * h) : ${glslColor('#7a7873')} * (0.92 + 0.16 * h);
    float jt = max(stJoint(q.x, setts ? 0.035 : 0.012, f.x), stJoint(q.y, setts ? 0.07 : 0.008, f.y));
    sCol *= 1.0 - 0.5 * jt;
    sCol *= 0.85 + 0.3 * sN;
    sCol *= 1.0 + (sG - 0.5) * 0.25 * sFine;
    // rust and dirt along the rails
    float byRail = 1.0 - smoothstep(0.0, 0.22, abs(ax - 0.77));
    sCol = mix(sCol, vec3(0.06, 0.04, 0.03), byRail * 0.55);
    // variant 1 paves the strip between the two tracks of a double line: no ragged edge of its own
    sA = sV == 1 ? 1.0 : 1.0 - smoothstep(1.12, 1.3, ax + (sN - 0.5) * 0.25);
    stRough = setts ? 0.75 : 0.9;
    sWetDark = 0.66;
    sSnowHide = 0.0;
  } else if (sT == ${DECAL.RAIL}) {
    float y = sUv.y;
    float head = sV == 1 ? 1.0 : smoothstep(-0.38, -0.3 + sF.y, y);
    float shine = 1.0 - smoothstep(0.0, 0.55, abs(y - (sV == 1 ? 0.0 : 0.3)));
    vec3 steel = mix(vec3(0.1, 0.07, 0.05), sCol, 0.35 + 0.65 * shine);
    sCol = mix(vec3(0.012), steel, head);
    float far = smoothstep(0.3, 1.5, sF.y);
    sCol = mix(sCol, diffuseColor.rgb * 0.5, far);
    stRough = mix(0.85, 0.28, head * shine);
    stSky = 0.6 * head * shine;
    sSnowHide = 0.5;
    sWetDark = 0.95;
  } else if (sT == ${DECAL.COVER}) {
    float fw = max(sF.x, sF.y);
    float vis = 1.0 - smoothstep(0.08, 0.3, fw);
    vec3 iron = sCol * (0.8 + 0.5 * sN);
    vec3 worn = vec3(0.16, 0.155, 0.15);
    float pat = 0.5;
    if (sV == 0) {
      float r = length(sUv);
      sA = 1.0 - smoothstep(1.0 - fw, 1.0, r);
      float rings = step(0.5, fract(r * 6.0 + 0.25));
      float spokes = step(0.5, fract(atan(sUv.y, sUv.x) * 2.546 + sSeed * 0.1));
      pat = r < 0.18 ? 1.0 : r < 0.7 ? abs(rings - spokes) : 0.35;
      // the slot between lid and frame, the collar of the frame
      pat *= 1.0 - (1.0 - smoothstep(0.0, 0.025 + fw, abs(r - 0.74)));
    } else if (sV == 1) {
      vec2 a = abs(sUv);
      float edge = max(a.x, a.y);
      vec2 d = (sUv.xy + vec2(sUv.y, -sUv.x)) * 4.0;
      pat = edge > 0.84 ? 0.3 : step(0.5, fract(d.x)) * step(0.5, fract(d.y)) + 0.25;
      pat *= 1.0 - (1.0 - smoothstep(0.0, 0.03 + fw, abs(edge - 0.84)));
    } else if (sV == 2) {
      vec2 a = abs(sUv);
      float slot = step(0.45, fract(sUv.x * 5.0)) * step(a.y, 0.78) * step(a.x, 0.9) * step(0.06, abs(a.y - 0.0) + 1.0);
      pat = 0.55;
      iron = mix(iron, vec3(0.004), slot * vis + 0.45 * (1.0 - vis));
      sA = 1.0;
    } else {
      pat = 0.9;
      iron = vec3(0.3, 0.3, 0.29);
    }
    sCol = mix(iron * 0.8, mix(iron, worn, 0.75), mix(0.5, pat, vis));
    stRough = mix(0.75, 0.45, pat);
    stSky = 0.2;
    sSnowHide = 0.8;
    sWetDark = 0.8;
  } else if (sT == ${DECAL.TACTILE}) {
    vec2 q = sUv / 0.06;
    vec2 f = sF / 0.06;
    float vis = 1.0 - smoothstep(0.3, 0.9, max(f.x, f.y));
    float dome = smoothstep(0.34, 0.24, length(fract(q) - 0.5)) * vis;
    sCol *= 0.62 + 0.25 * sN;
    sCol *= 1.0 + 0.3 * dome - 0.18 * vis * smoothstep(0.24, 0.42, length(fract(q) - vec2(0.5, 0.42)));
    sCol *= 1.0 - 0.45 * max(stJoint(sUv.x / 0.3, 0.012, sF.x / 0.3), stJoint(sUv.y / 0.3, 0.012, sF.y / 0.3));
    stRough = 0.8;
    sSnowHide = 0.9;
  } else if (sT == ${DECAL.STAIN}) {
    float r = length(sUv) + (vwNoise2(sUv * 2.3 + sSeed) - 0.5) * 0.7;
    sA = (1.0 - smoothstep(0.25, 0.95, r)) * 0.62;
    sCol = vec3(0.022, 0.021, 0.022);
    stRough = 0.35;
    stSky = 0.3;
    sWetDark = 1.0;
  } else if (sT == ${DECAL.RUT}) {
    // variant 0: a shallow trough, the middle polished pale by the tyres, broken up along its length;
    // variant 1: the dark band of oil drips down the middle of a lane, between the wheel tracks
    float y = sUv.y;
    float prof = 1.0 - y * y;
    prof *= prof;
    float along = vwNoise2(vec2(sUv.x * 0.11, sSeed * 0.37)) * 0.7 + vwNoise2(vec2(sUv.x * 0.9, sSeed)) * 0.3;
    float k = smoothstep(0.25, 0.65, along) * (0.55 + 0.45 * sWear);
    if (sV == 1) {
      float drip = vwNoise2(sP * 2.3 + sSeed) * 0.6 + vwNoise2(sP * 0.7) * 0.4;
      sCol = ${glslColor('#303133')} * (0.9 + 0.2 * sN);
      sA = prof * smoothstep(0.3, 0.7, along * 0.6 + drip * 0.4) * (0.18 + 0.2 * sWear);
    } else {
      sCol = ${glslColor('#848484')} * (0.92 + 0.16 * sN);
      sA = prof * k * 0.42;
    }
    stRough = sV == 1 ? 0.6 : 0.78;
    // after rain the water stays in the troughs longest
    // (in stretches: the water gathers in the low spots; a thin dark film that mirrors the sky like the wet road)
    float wet = uWetness * smoothstep(0.42, 0.62, along) * smoothstep(0.25, 0.7, prof) * (sV == 1 ? 0.0 : 1.0);
    sCol = mix(sCol, vec3(0.032, 0.033, 0.036), wet);
    sA = mix(sA, 0.45 * prof, wet);
    stRough = mix(stRough, 0.03, wet);
    stSky = wet;
    sWetDark = 1.0;
    sSnowHide = 0.6;
  } else if (sT == ${DECAL.BALLAST}) {
    float ax = abs(sUv.y);
    float sp = sFine > 0.0 ? vwNoise2(sP * 19.0) : 0.5;
    sCol *= 0.8 + 0.4 * sN;
    sCol *= 1.0 + ((sG - 0.5) * 0.5 + (sp - 0.5) * 0.6) * sFine;
    float tie = stStripe(sUv.x / 0.55, 0.42, sF.x / 0.55) * step(ax, 1.35);
    sCol = mix(sCol, ${glslColor('#77736b')} * (0.85 + 0.3 * sN), tie);
    sA = 1.0 - smoothstep(1.4, 1.7, ax + (sN - 0.5) * 0.4);
    stRough = 0.95;
    sSnowHide = 1.0;
  }

  // rain and snow
  sCol *= mix(1.0, sWetDark, uWetness);
  stRough = mix(stRough, min(stRough, 0.3), uWetness * (1.0 - step(0.99, sWetDark)) );
  stSky = max(stSky, 0.5 * uWetness);
  float sSnow = smoothstep(0.15, 0.6, uSnow * 1.3 - sN * 0.3);
  if (sT == ${DECAL.TRACKBED}) {
    // winter (street.md 9.10): the trams keep their tracks swept, dark and wet, the rails shining; slush lies in
    // a ridge between the rails and on the strip between two tracks
    // (variant 1, the strip between two tracks, starts 1.1 m off the axis: its ridge is the middle of the strip)
    float sAy = abs(sUv.y);
    float sRidge = sV == 1 ? smoothstep(1.1, 1.45, sAy) : max(1.0 - smoothstep(0.3, 0.5, sAy), 0.6 * smoothstep(1.0, 1.25, sAy));
    // the strip is two ribbons, one from each track, meeting on the midline; each counts uv.x from its own track:
    // a noise by uv would not agree across that line, so the strip takes the distance off the axis (the same on
    // both sides of it) and the world position
    float sSlN = sV == 1 ? vwNoise2(vec2(sAy * 1.6, 0.0) + sP * 0.07 + 5.0) : vwNoise2(vec2(sUv.x * 0.07, sUv.y * 1.6) + sSeed);
    float sSl = sRidge * smoothstep(0.24, 0.46, sSlN * 0.75 + sN * 0.25);
    sCol = mix(sCol, mix(sCol * 0.32, vec3(0.16, 0.14, 0.115) * (0.8 + 0.4 * sN), sSl), sSnow);
    stRough = mix(stRough, mix(0.25, 0.8, sSl), sSnow);
    stSky = max(stSky, 0.5 * sSnow * (1.0 - sSl));
  }
  if (sT == ${DECAL.KERB}) {
    sCol = mix(sCol, vec3(0.82, 0.85, 0.9), sSnow);
    stRough = mix(stRough, 0.85, sSnow);
  }
  sA *= 1.0 - sSnow * sSnowHide;
  sA *= 1.0 - smoothstep(uStreetFade * 0.8, uStreetFade, sDist);
  diffuseColor.rgb = clamp(sCol, 0.0, 1.0);
  diffuseColor.a = clamp(diffuseColor.a * sA, 0.0, 1.0);
}
`;

const SKY = /* glsl */ `
#ifndef USE_ENVMAP
  {
    vec3 sVd = normalize(vViewPosition);
    float sNoV = clamp(dot(normal, sVd), 0.0, 1.0);
    vec3 sRw = inverseTransformDirection(reflect(-sVd, normal), viewMatrix);
    float sFr = 0.04 + 0.96 * pow(1.0 - sNoV, 5.0);
    float sGl = (1.0 - stRough) * (1.0 - stRough);
    reflectedLight.indirectSpecular += mix(uSkyHorizon, uSkyZenith, sqrt(clamp(sRw.y, 0.0, 1.0))) * sFr * sGl * (0.35 + 0.65 * stSky);
  }
#endif
`;

/**
 * The material of the street decal meshes: one for all tiles.
 * @param {{uniforms: Object, fade: {value: number}}} opts `uniforms`: `ctx.env.uniforms`; `fade`: uniform object
 *   with the distance in metres at which the layer has faded out
 * @returns {MeshStandardMaterial}
 */
export function createStreetMaterial(opts) {
  const u = opts.uniforms;
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, transparent: true });
  m.name = 'street';
  extendMaterial(m, worldPosExt);
  extendMaterial(m, {
    id: 'vw-street',
    uniforms: { uWetness: u.uWetness, uSnow: u.uSnow, uSkyZenith: u.uSkyZenith, uSkyHorizon: u.uSkyHorizon, uStreetFade: opts.fade },
    vertexHeader: /* glsl */ `
      attribute vec4 aGround;
      varying vec4 vGnd;
      varying vec2 vStUv;`,
    vertex: { begin_vertex: 'vGnd = aGround;\nvStUv = uv;' },
    fragmentHeader: HEADER,
    fragment: {
      color_fragment: COLOR,
      roughnessmap_fragment: { after: 'roughnessFactor = stRough;' },
      lights_fragment_end: { after: SKY },
    },
  });
  return makeDecalMaterial(m, DecalLevel.PATCH);
}
