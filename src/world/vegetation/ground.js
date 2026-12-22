/**
 * The season on the ground: a shader extension stacked on the shared land material
 * (`ctx.world.tiles.materials.land`, drawn by src/world/roads/groundShader.js), as materials.js invites.
 *
 * - lawns (`MAT.GRASS`, `FOREST`, `WORN`) take the colour of the season (street.md §11.5): `#4C7A34` in June,
 *   yellowing in a dry August, brown-green from November to April, fresh in May;
 * - flower beds (`MAT.FLOWERBED`) are dug earth outside the season of the bedding plants (late May to the end of
 *   September, tulips in May);
 * - autumn leaves lie on lawns, earth and gravel from the first yellow of late September until they are raked
 *   and the snow comes (species.js `leafLitter`), single leaves near the eye and a tint further away.
 *
 * Reads the ground extension's attribute `aGround` and varyings `vGnd`, `vVwWorldPos`, `vVwWorldNormal`.
 */
import { Color, Vector3 } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { MAT } from '../roads/surfaces.js';
import { lawnColor, leafLitter, bedFlowers } from './species.js';

const JUNE = lawnColor(172);

/**
 * @param {import('three').Material} land
 * @returns {{update: (day: number) => void, extend: (material: import('three').Material) => Object, uniforms: Object}}
 */
export function applyGroundSeason(land) {
  const uniforms = {
    uVegLawnTint: { value: new Vector3(1, 1, 1) },
    uVegLitter: { value: 0 },
    uVegBeds: { value: 1 },
  };
  const lawnMats = `vegMat == ${MAT.GRASS} || vegMat == ${MAT.FOREST} || vegMat == ${MAT.WORN}`;
  const extension = {
    id: 'vegetation-ground',
    uniforms,
    vertexHeader: 'attribute vec4 aGround;\nuniform vec3 uVegLawnTint;',
    vertex: {
      color_vertex: /* glsl */ `
      #ifdef USE_COLOR
      {
        int vegMat = int(aGround.z + 0.5);
        if (${lawnMats}) vColor.rgb *= uVegLawnTint;
      }
      #endif`,
    },
    fragmentHeader: /* glsl */ `
varying vec4 vGnd;
varying vec3 vVwWorldPos;
varying vec3 vVwWorldNormal;
uniform float uVegLitter;
uniform float uVegBeds;
uniform float uSnow;
#include <vw_noise>`,
    fragment: {
      color_fragment: /* glsl */ `
      {
        int vm = int(vGnd.z + 0.5);
        float vegUp = step(0.6, vVwWorldNormal.y);
        float vegSnow = smoothstep(0.05, 0.45, uSnow);
        if (vm == ${MAT.FLOWERBED} && uVegBeds < 0.99) {
          vec2 bp = vec2(vVwWorldPos.x, -vVwWorldPos.z);
          vec3 earth = vec3(0.075, 0.055, 0.04) * (0.8 + 0.4 * vwNoise2(bp * 3.1));
          diffuseColor.rgb = mix(diffuseColor.rgb, earth, (1.0 - uVegBeds) * 0.9 * (1.0 - vegSnow) * vegUp);
        }
        float lit = uVegLitter * (1.0 - vegSnow) * vegUp;
        if (lit > 0.001 && (vm == ${MAT.GRASS} || vm == ${MAT.FOREST} || vm == ${MAT.WORN} || vm == ${MAT.GRAVEL} || vm == ${MAT.EARTH} || vm == ${MAT.FLOWERBED})) {
          vec2 p = vec2(vVwWorldPos.x, -vVwWorldPos.z);
          vec2 fw2 = fwidth(p);
          float fw = max(fw2.x, fw2.y);
          // drifts, thinner on the paths (they are swept)
          float drift = vwNoise2(p * 0.07) * 0.6 + vwNoise2(p * 0.45 + 3.0) * 0.4;
          float amount = lit * smoothstep(0.2, 0.7, drift) * ((vm == ${MAT.GRAVEL} || vm == ${MAT.EARTH}) ? 0.45 : 1.0);
          vec2 q = p / 0.11;
          vec2 h = vwHash22(floor(q));
          vec2 f = fract(q) - 0.5 - (h - 0.5) * 0.4;
          float a = h.x * 6.2832;
          f = vec2(f.x * cos(a) - f.y * sin(a), f.x * sin(a) + f.y * cos(a));
          float leaf = smoothstep(0.42, 0.3, length(f * vec2(1.0, 1.45))) * step(h.y, amount * 1.2);
          float tone = fract(h.x * 7.3 + h.y * 3.1);
          vec3 lc = tone < 0.55 ? vec3(0.66, 0.46, 0.05) : tone < 0.8 ? vec3(0.52, 0.24, 0.04) : vec3(0.27, 0.17, 0.07);
          lc *= 0.75 + 0.4 * h.y;
          float near = 1.0 - smoothstep(0.025, 0.1, fw);
          diffuseColor.rgb = mix(diffuseColor.rgb, lc, leaf * near);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.3, 0.06), amount * 0.6 * (1.0 - near));
        }
      }`,
    },
  };
  extendMaterial(land, extension);
  const june = new Color().setRGB(JUNE[0] / 255, JUNE[1] / 255, JUNE[2] / 255).convertSRGBToLinear();
  const c = new Color();
  let last = NaN;
  return {
    uniforms,
    /** Give another ground material the same season (the gravel round the fountains, gardenworks.js). */
    extend(material) {
      return extendMaterial(material, extension);
    },
    update(day) {
      const d = Math.round(day * 2) / 2;
      if (d === last) return;
      last = d;
      const l = lawnColor(d);
      c.setRGB(l[0] / 255, l[1] / 255, l[2] / 255).convertSRGBToLinear();
      uniforms.uVegLawnTint.value.set(c.r / june.r, c.g / june.g, c.b / june.b);
      uniforms.uVegLitter.value = leafLitter(d);
      const b = bedFlowers(d);
      uniforms.uVegBeds.value = Math.min(1, b.annuals + b.tulips);
    },
  };
}
