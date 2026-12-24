/**
 * The season on the ground: a shader extension stacked on the shared land material
 * (`ctx.world.tiles.materials.land`, drawn by src/world/roads/groundShader.js), as materials.js invites.
 *
 * - lawns (`MAT.GRASS`, `FOREST`, `WORN`) take the colour of the season (street.md §11.5): `#6A8446` in June,
 *   yellowing in a dry August, brown-green from November to April, fresh in May;
 * - the gravel of the garden the city's rules name (`gravel`: a colour and four corners) takes its colour;
 * - flower beds (`MAT.FLOWERBED`) are dug earth outside the season of the bedding plants (late May to the end of
 *   September, tulips in May);
 * - autumn leaves lie under the crowns (litter.js) from the first yellow of late September until they are raked
 *   and the snow comes (species.js `leafLitter`): thick on lawns, thin on paths and pavements, large and small
 *   leaves near the eye and a carpet of their colour further away.
 *
 * Reads the ground extension's attribute `aGround` and varyings `vGnd`, `vVwWorldPos`, `vVwWorldNormal`.
 */
import { Color, Vector3, Vector4 } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { MAT } from '../roads/surfaces.js';
import { ROAD_COLORS } from '../palette.js';
import { lawnColor, leafLitter, bedFlowers } from './species.js';

const JUNE = lawnColor(172);

/**
 * The four sides of a convex quadrilateral (planar metres) as half-planes a, b, c: a e + b n + c is the distance
 * inside. Without one: planes that hold nothing.
 * @param {number[][]|null} [ring]
 * @returns {Vector3[]}
 */
export function gravelEdges(ring) {
  if (!ring || ring.length !== 4) return [0, 1, 2, 3].map(() => new Vector3(0, 0, -1));
  let area = 0;
  for (let k = 0; k < 4; k++) area += ring[k][0] * ring[(k + 1) % 4][1] - ring[(k + 1) % 4][0] * ring[k][1];
  const s = area > 0 ? 1 : -1;
  return ring.map((p, k) => {
    const q = ring[(k + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const a = (-(q[1] - p[1]) / l) * s, b = ((q[0] - p[0]) / l) * s;
    return new Vector3(a, b, -(a * p[0] + b * p[1]));
  });
}

/**
 * @param {import('three').Material} land
 * @param {{color: string, ring: number[][]}|null} [gravel]
 * @param {Object} [env] `ctx.env.uniforms`: gets `uLawnTint`, the colour of the season over that of June, which the
 *   grass banks of the canals and ponds take too (embankments/materials.js)
 * @param {import('./litter.js').LitterMask|null} [mask] where the leaves lie
 * @returns {{update: (day: number) => void, extend: (material: import('three').Material) => Object, uniforms: Object}}
 */
export function applyGroundSeason(land, gravel = null, env = {}, mask = null) {
  if (!env.uLawnTint) env.uLawnTint = { value: new Vector3(1, 1, 1) };
  const uniforms = {
    uVegLawnTint: env.uLawnTint,
    uVegLitter: { value: 0 },
    uVegLitterMap: { value: mask ? mask.texture : null },
    uVegLitterRect: { value: mask ? mask.rect : new Vector4(0, 0, 0, 0) },
    uVegBeds: { value: 1 },
    uVegGravel: { value: new Vector3(1, 1, 1) },
    uVegGravelEdge: { value: gravelEdges(gravel && gravel.ring) },
  };
  if (gravel) {
    const a = new Color(gravel.color), b = new Color(ROAD_COLORS.gravel);
    uniforms.uVegGravel.value.set(a.r / b.r, a.g / b.g, a.b / b.b);
  }
  const lawnMats = `vegMat == ${MAT.GRASS} || vegMat == ${MAT.FOREST} || vegMat == ${MAT.WORN}`;
  const extension = {
    id: 'vegetation-ground',
    uniforms,
    vertexHeader: 'attribute vec4 aGround;\nuniform vec3 uVegLawnTint;\nuniform vec3 uVegGravel;\nuniform vec3 uVegGravelEdge[4];',
    vertex: {
      color_vertex: /* glsl */ `
      #ifdef USE_COLOR
      {
        int vegMat = int(aGround.z + 0.5);
        if (${lawnMats}) vColor.rgb *= uVegLawnTint;
        else if (vegMat == ${MAT.GRAVEL}) {
          vec3 vegP = (modelMatrix * vec4(position, 1.0)).xyz;
          float vegIn = 1.0;
          for (int k = 0; k < 4; k++) vegIn *= step(0.0, dot(uVegGravelEdge[k], vec3(vegP.x, -vegP.z, 1.0)));
          vColor.rgb *= mix(vec3(1.0), uVegGravel, vegIn);
        }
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
uniform sampler2D uVegLitterMap;
uniform vec4 uVegLitterRect;
#include <vw_noise>
bool vegLeafy(int m) {
  return m != ${MAT.BALLAST} && m != ${MAT.METAL} && m != ${MAT.SAND} && m != ${MAT.STEPS};
}
// single leaves scattered over cells of c metres: colour, cover
vec4 vegLeaves(vec2 p, float c, float amount, float brown) {
  vec2 q = p / c;
  vec2 h = vwHash22(floor(q));
  vec2 f = fract(q) - 0.5 - (h - 0.5) * 0.5;
  float a = h.x * 43.98;
  f = vec2(f.x * cos(a) - f.y * sin(a), f.x * sin(a) + f.y * cos(a));
  float size = 0.24 + 0.14 * fract(h.x * 13.7 + h.y);
  float r = length(f * vec2(1.0, 1.5));
  float leaf = (1.0 - smoothstep(size - 0.05, size + 0.05, r)) * step(h.y, amount);
  float tone = fract(h.x * 7.3 + h.y * 3.1);
  vec3 lc = tone < 0.6 - 0.45 * brown ? vec3(0.68, 0.47, 0.05) : tone < 0.85 - 0.3 * brown ? vec3(0.55, 0.3, 0.05) : vec3(0.27, 0.15, 0.06);
  return vec4(lc * (0.7 + 0.5 * fract(h.y * 17.0)), leaf);
}`,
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
        if (lit > 0.001 && vegLeafy(vm)) {
          vec2 p = vec2(vVwWorldPos.x, -vVwWorldPos.z);
          vec2 fw2 = fwidth(p);
          float fw = max(fw2.x, fw2.y);
          // under the crowns; beyond the painted square a thin even cover
          vec2 lu = (vVwWorldPos.xz - uVegLitterRect.xy) * uVegLitterRect.z;
          vec2 le = min(lu, 1.0 - lu);
          vec2 crown = mix(vec2(0.35, 0.3), texture2D(uVegLitterMap, lu).rg, uVegLitterRect.w * smoothstep(0.0, 0.03, min(le.x, le.y)));
          bool lawn = vm == ${MAT.GRASS} || vm == ${MAT.FOREST} || vm == ${MAT.WORN} || vm == ${MAT.FLOWERBED};
          // the wind heaps them; paths, pavements and roadways are swept and driven
          float heap = vwNoise2(p * 0.23) * 0.5 + vwNoise2(p * 0.9 + 3.0) * 0.5;
          float lies = lawn ? 1.0 : vm == ${MAT.GRAVEL} || vm == ${MAT.EARTH} || vm == ${MAT.YARD} ? 0.5 : vm == ${MAT.ASPHALT} ? 0.12 : 0.26;
          float amount = lit * lies * crown.r * mix(smoothstep(0.38, 0.78, heap), 1.0, 0.45 * crown.r * lies);
          float near = 1.0 - smoothstep(0.025, 0.1, fw);
          vec4 leaf = vec4(0.0);
          if (near > 0.0) {
            leaf = vegLeaves(p, 0.21, amount * 0.8, crown.g);
            vec4 small = vegLeaves(p + 7.3, 0.083, amount * 0.95, crown.g);
            leaf = mix(leaf, small, small.a * (1.0 - leaf.a));
          }
          vec3 carpet = mix(vec3(0.5, 0.34, 0.06), vec3(0.36, 0.2, 0.06), crown.g);
          diffuseColor.rgb = mix(diffuseColor.rgb, leaf.rgb, leaf.a * near);
          diffuseColor.rgb = mix(diffuseColor.rgb, carpet, amount * 0.8 * (1.0 - near));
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
