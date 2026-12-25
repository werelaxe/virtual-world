/**
 * The stains of the courtyards (main thread): one lit, blended decal material for the patch on the ground under a drainpipe
 * and the green streak on the wall behind it (yards/models.js `stain`, `streak`).
 *
 * The patch is a tide mark in dry weather, dark and shining while the city is wet (`uWetness`), a tongue of pale ice when snow
 * lies (`uSnow`). `aAux` = (x -1..1, y, 1 on a wall / 0 on the ground); `aState.x` the seed of the instance.
 */
import { MeshStandardMaterial, FrontSide } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { makeDecalMaterial, DecalLevel } from '../../core/decal.js';

/** @param {ReturnType<typeof import('../props/material.js').makeUniforms>} U */
export function makeStainMaterial(U) {
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, transparent: true, side: FrontSide });
  mat.name = 'yards-stain';
  extendMaterial(mat, {
    id: 'yards-stain',
    uniforms: { uSnow: U.uSnow, uWetness: U.uWetness, uPropFade: U.uPropFade },
    vertexHeader: /* glsl */ `
attribute vec3 aAux;
attribute vec4 aState;
varying vec4 vStain;
varying vec3 vStainW;`,
    vertex: {
      worldpos_vertex: /* glsl */ `
vStain = vec4(aAux, aState.x);
vStainW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`,
    },
    fragmentHeader: /* glsl */ `
#include <vw_noise>
uniform float uSnow;
uniform float uWetness;
uniform vec2 uPropFade;
varying vec4 vStain;
varying vec3 vStainW;
float stainWet;
float stainIce;`,
    fragment: {
      color_fragment: /* glsl */ `
{
  float sd = vStain.w * 37.0;
  float d = length(vStainW.xz - cameraPosition.xz);
  float fade = clamp((uPropFade.y - d) / max(uPropFade.y - uPropFade.x, 1.0), 0.0, 1.0);
  vec3 col;
  float a;
  stainWet = 0.0;
  stainIce = 0.0;
  if (vStain.z > 0.5) {
    // the wall: algae and splashes, widest at the foot, in runs
    float u = vStain.x;
    float v = vStain.y;
    float n = vwNoise2(vec2(u * 2.3 + sd, v * 1.6)) * 0.6 + vwNoise2(vec2(u * 9.0 + sd, v * 2.6 + sd)) * 0.4;
    float w = mix(0.95, 0.35, smoothstep(0.0, 1.0, v)) * (0.65 + 0.7 * n);
    a = (1.0 - smoothstep(w * 0.25, w, abs(u))) * (1.0 - smoothstep(0.35, 1.0, v + 0.35 * (n - 0.5)));
    float green = smoothstep(0.3, 0.7, vwNoise2(vec2(u * 3.1 - sd, v * 3.7)));
    col = mix(vec3(0.075, 0.066, 0.052), vec3(0.075, 0.105, 0.04), green);
    a *= 0.62 * (0.55 + 0.6 * n);
    stainWet = uWetness * 0.6;
  } else {
    vec2 q = vStain.xy;
    float n = vwNoise2(vStainW.xz * 2.1 + sd) * 0.6 + vwNoise2(vStainW.xz * 6.3 - sd) * 0.4;
    // a tongue from the wall (y = -1) outwards
    float r = length(vec2(q.x * mix(1.5, 1.0, smoothstep(-1.0, 0.4, q.y)), q.y * 0.96)) + (n - 0.5) * 0.55;
    float body = 1.0 - smoothstep(0.55, 0.86, r);
    float rim = smoothstep(0.5, 0.74, r) * (1.0 - smoothstep(0.74, 0.9, r));
    stainWet = smoothstep(0.05, 0.5, uWetness) * smoothstep(0.1, 0.5, body);
    stainIce = smoothstep(0.15, 0.5, uSnow) * smoothstep(0.1, 0.45, body);
    float moss = smoothstep(0.45, 0.75, vwNoise2(vStainW.xz * 3.7 + 5.0 + sd)) * smoothstep(0.35, 0.7, r);
    col = mix(vec3(0.05, 0.046, 0.04), vec3(0.07, 0.09, 0.035), moss);
    a = body * 0.42 + rim * 0.16 + body * moss * 0.2;
    a = mix(a, body * 0.72, stainWet);
    col = mix(col, vec3(0.018, 0.019, 0.02), stainWet);
    col = mix(col, vec3(0.5, 0.56, 0.6), stainIce);
    a = mix(a, body * 0.7, stainIce);
  }
  diffuseColor = vec4(col, clamp(a, 0.0, 1.0) * fade);
}`,
      roughnessmap_fragment: /* glsl */ `
roughnessFactor = mix(0.92, 0.22, stainWet);
roughnessFactor = mix(roughnessFactor, 0.2, stainIce);`,
    },
  });
  return makeDecalMaterial(mat, DecalLevel.STAIN);
}
