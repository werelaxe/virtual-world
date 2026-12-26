/**
 * The material of the festive models (main thread): the lit material of the street furniture (props/material.js) with
 * a second extension for the part codes of festive/models.js: boards, fir twigs, lamplit insides, small lamps, glossy
 * balls, ice, and the turning carousel.
 */
import { extendMaterial } from '../../core/shader.js';
import { makeModelMaterial } from '../props/material.js';
import { FPART } from './models.js';

const P = FPART;
const is = (v, code) => `(${v} > ${code - 1}.5 && ${v} < ${code}.5)`;

/**
 * @param {Object} U uniforms of props/material.js `makeUniforms`, with `uFestTurn` (angle of the carousel, radians)
 */
export function makeFestiveMaterial(U) {
  const mat = makeModelMaterial(U);
  mat.name = 'festive';
  extendMaterial(mat, {
    id: 'festive',
    uniforms: { uFestTurn: U.uFestTurn, uFestLit: U.uFestLit },
    vertexHeader: /* glsl */ `
uniform float uFestTurn;
varying vec4 vFest;   // aux of the part, seed of the instance
varying vec3 vFestP;  // place in the model`,
    vertex: {
      // an instance with state A turns about its own axis (the carousel)
      beginnormal_vertex: /* glsl */ `
float festA = aState.z > 0.5 ? uFestTurn : 0.0;
float festC = cos(festA);
float festS = sin(festA);
objectNormal = vec3(objectNormal.x * festC + objectNormal.z * festS, objectNormal.y, -objectNormal.x * festS + objectNormal.z * festC);`,
      begin_vertex: /* glsl */ `
if (${is('aMat.w', P.GALLOP)}) transformed.y += 0.17 * sin(uFestTurn * 9.0 + aAux.x);
transformed = vec3(transformed.x * festC + transformed.z * festS, transformed.y, -transformed.x * festS + transformed.z * festC);
vFest = vec4(aAux, aState.x);
vFestP = position;`,
    },
    fragmentHeader: /* glsl */ `
uniform float uLampsOn;
uniform float uNight;
uniform float uTime;
uniform float uFestLit;
varying vec4 vFest;
varying vec3 vFestP;
float festHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`,
    fragment: {
      color_fragment: /* glsl */ `
{
  float fp = vPropMat.w;
  if (${is('fp', P.HPLANK)}) {
    float v = vPropPat.y;
    float px = max(fwidth(v), 1e-4);
    float id = floor(v / 0.14);
    float f = fract(v / 0.14);
    float far = smoothstep(0.03, 0.1, px);
    diffuseColor.rgb *= 0.78 + 0.34 * mix(vwHash12(vec2(id, 7.3 + floor(vFest.w * 31.0))), 0.5, far);
    diffuseColor.rgb *= 1.0 - (1.0 - far) * 0.6 * (1.0 - smoothstep(0.03, 0.03 + px / 0.14 + 0.05, min(f, 1.0 - f)));
    diffuseColor.rgb *= 0.86 + 0.24 * vwNoise2(vec2(vPropPat.x * 1.3 + vPropWorld.y * 0.2, v * 11.0));
  } else if (${is('fp', P.NEEDLES)}) {
    // a flat bough: side shoots on both sides of the spine, each a stem with a fringe of needles; from afar only the
    // depth of the crown
    float along = vFest.x;
    float q = abs(vFest.y);
    float shoots = along * 9.0 - q * 4.0;
    float rim = clamp(q / max(1.0 - along, 0.06), 0.0, 1.0); // 0 the spine .. 1 the ends of the shoots
    float near = 1.0 - smoothstep(0.45, 1.05, fwidth(shoots));
    float off = 1.0 - abs(fract(shoots) - 0.5) * 2.0; // 0 the stem of a shoot .. 1 the middle of the gap
    float wide = 0.95 - 0.6 * rim;
    float row = q * 13.0 + along * 9.0 - off * 0.9;
    float fine = 1.0 - smoothstep(0.45, 1.1, fwidth(q * 13.0 + along * 9.0));
    float needle = mix(0.5, abs(fract(row) - 0.5) * 2.0, fine);
    float fringe = off / max(wide, 0.05); // 0 the stem .. 1 the tips of the needles
    float depth = clamp(vFest.z, 0.0, 1.0);
    if (near > 0.5 && along > 0.04 && fringe > 0.22 + 0.78 * needle) discard;
    diffuseColor.rgb *= (0.25 + 0.95 * depth * depth) * mix(0.85, 0.62 + 0.45 * needle + 0.2 * (1.0 - fringe), near);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.2, 0.8), 0.35 * along);
    // snow lies in patches along the stems of the outer shoots, the lamps keep the rest free
    float lie = uSnow * smoothstep(0.35, 0.75, vPropNormalW.y) * smoothstep(0.46, 0.7, vwNoise2(vPropWorld.xz * 5.3 + vPropWorld.y * 3.7)) * depth * mix(0.5, smoothstep(0.62, 0.12, fringe), near);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.83, 0.87), 0.72 * lie);
  } else if (${is('fp', P.CANDY)}) {
    float s = fract((vFestP.y + vFestP.x * 0.9 + vFestP.z * 0.5) * 5.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.012, 0.02), smoothstep(0.45, 0.5, s) * (1.0 - smoothstep(0.95, 1.0, s)));
  } else if (${is('fp', P.ICE)}) {
    float sc = vwNoise2(vPropWorld.xz * vec2(1.3, 9.0)) * vwNoise2(vPropWorld.xz * vec2(7.0, 1.1) + 3.0);
    diffuseColor.rgb *= 0.86 + 0.3 * sc;
  } else if (${is('fp', P.INNER)} && (vFestP.z < -0.98 || abs(vFestP.x) > 1.4)) {
    // the boards of the inside
    float f = fract(vFestP.y / 0.15);
    float px = max(fwidth(vFestP.y) / 0.15, 1e-4);
    diffuseColor.rgb *= 1.0 - 0.5 * (1.0 - smoothstep(0.05, 0.05 + px, min(f, 1.0 - f))) * (1.0 - smoothstep(0.3, 0.8, px));
    diffuseColor.rgb *= 0.82 + 0.3 * vwHash12(vec2(floor(vFestP.y / 0.15), 3.7));
  } else if (${is('fp', P.GLOW)} && vFest.x > 0.5) {
    float bn = vwNoise2(vec2(vFest.w * 40.0, vFestP.y * 7.0 + 0.7 * vwNoise2(vFestP.xz * 2.3)));
    diffuseColor.rgb *= 0.5 + 0.8 * bn;
  }
  if (${is('fp', P.BULB)} || ${is('fp', P.SPARK)}) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.47, 0.42), 0.5);
}`,
      roughnessmap_fragment: `if (${is('vPropMat.w', P.ICE)}) roughnessFactor = mix(0.12, 0.6, uSnow);`,
      emissivemap_fragment: /* glsl */ `
{
  float fp = vPropMat.w;
  float on = uFestLit * smoothstep(0.05, 0.5, uLampsOn);
  if (${is('fp', P.INNER)}) {
    // a lamp under the ceiling: brighter above and behind the counter
    float k = 0.25 + 0.75 * smoothstep(0.7, 2.3, vFestP.y);
    float back = 0.55 + 0.45 * smoothstep(-0.95, 0.6, vFestP.z);
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.46) * (0.06 + 0.42 * on) * uFestLit * k * back;
  } else if (${is('fp', P.BULB)}) {
    totalEmissiveRadiance += vec3(1.0, 0.66, 0.32) * (0.25 + 7.5 * on) * uFestLit;
  } else if (${is('fp', P.SPARK)}) {
    float h = festHash(floor(vFestP * 9.0) + floor(vFest.w * 97.0));
    float tw = 0.45 + 0.55 * sin(uTime * (1.2 + h * 2.1) + h * 40.0);
    totalEmissiveRadiance += mix(vec3(1.0, 0.66, 0.32), vec3(1.0, 0.86, 0.66), h) * (0.2 + 7.5 * on * max(0.12, tw)) * uFestLit;
  } else if (${is('fp', P.NEEDLES)}) {
    // the twigs in the light of the lamps that hang on them
    totalEmissiveRadiance += min(diffuseColor.rgb, vec3(0.22)) * vec3(1.0, 0.74, 0.46) * 0.95 * on;
  } else if (${is('fp', P.PANEL)}) {
    totalEmissiveRadiance += diffuseColor.rgb * (0.1 + 1.9 * on) * uFestLit;
  } else if (${is('fp', P.GLOW)}) {
    float rim = 0.55 + 0.45 * abs(dot(normalize(vPropNormalW + 1e-5), normalize(cameraPosition - vPropWorld + 1e-4)));
    totalEmissiveRadiance += diffuseColor.rgb * rim * (0.06 + 1.5 * on) * uFestLit;
  } else if (${is('fp', P.GLOSS)}) {
    // the lights of the street in a glossy ball: a few warm points and a band, by the direction it mirrors
    vec3 gn = normalize(vPropNormalW + 1e-5);
    vec3 gv = normalize(vPropWorld - cameraPosition + 1e-4);
    vec3 gr = reflect(gv, gn);
    float gb = smoothstep(0.35, 0.0, abs(gr.y - 0.12)) * (0.4 + 0.6 * vwNoise2(gr.xz * 7.0 + vFest.w * 13.0));
    float sk = smoothstep(0.1, 0.9, gr.y);
    totalEmissiveRadiance += (diffuseColor.rgb + 0.12) * (vec3(1.0, 0.72, 0.42) * gb * (0.05 + 0.5 * on) + vec3(0.55, 0.62, 0.7) * sk * 0.16 * (1.0 - uNight));
  }
}`,
    },
  });
  return mat;
}
