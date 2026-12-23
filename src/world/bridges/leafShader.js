/**
 * Shader side of the drawbridges (main thread).
 *
 * Three things, all fed from one set of shared uniforms in `ctx.env.uniforms` (`drawUniforms`):
 *
 * - `leafCarryExt`: an extension for materials of OTHER systems whose things stand or lie on a leaf: the street
 *   decals (lane lines, tram rails, manholes), the contact and span wires, the railing kit (iron bays, cards,
 *   posts and lamp columns). In the vertex shader every vertex that is inside the volume of a raised leaf is
 *   turned about the leaf's axis by the leaf's angle, so all of it rises with the deck it is bolted to, with no
 *   change to how those systems build their geometry. A primitive that reaches from one leaf to the other (or
 *   from a single leaf to the deck beyond its free end) would be stretched across the open water: it is
 *   discarded. Costs nothing while every leaf is down (`uDrawLeafN` = 0).
 *   Limits: shadows and frustum culling of those meshes still use the positions with the leaf down.
 * - `gapCutExt`: for the far ground, which paints bridge decks flat on its picture: over an open draw span the
 *   painted deck becomes river, so the far level shows the gap too. Needs `vVwWorldPos` (core/shader.js worldPosExt)
 *   and `vFarGround` (far/material.js).
 * - `createLeafMaterial`: the material of a leaf's own mesh while it is not down: the granite / steel / asphalt
 *   material of the bridges plus the light of the leaf's own lamps (baked per vertex, `aLeaf.x`) and the white
 *   floodlight on the steel under the deck (`aLeaf.y`). It opts out of the plan-projected lamp light map, which
 *   cannot follow a tilted deck.
 */
import { Vector4 } from 'three';
import { extendMaterial, cloneExtended } from '../../core/shader.js';
import { WATER_LOOK } from '../water/material.js';

/** Leaves carried by the vertex extension at once (the nearest ones). */
export const MAX_CARRIED = 6;
/** Open draw spans cut out of the far ground at once. */
export const MAX_GAPS = 8;

/**
 * The shared uniforms (created once per `ctx.env.uniforms`).
 * - `uDrawLeafN`: number of leaves in the arrays; `uDrawLeafP[i]`: pivot x, y, z and the angle in radians;
 *   `uDrawLeafD[i]`: unit direction x, z of the leaf, its length, its half-width; `uDrawLeafE[i]`: tail length,
 *   parity (0 or 1: which component of the joint mark it sets), how far beyond its free end and how far behind
 *   its tail the other mark is set (the zones of two leaves must not overlap).
 * - `uDrawGapN`, `uDrawGapA[i]`: centre x, z and unit direction x, z of an open span; `uDrawGapB[i]`: half-length,
 *   half-width, 0, 0.
 * - `uLeafLight`: x = strength of the baked lamp light, y = of the floodlight.
 * @param {{uniforms: Object}} env
 */
export function drawUniforms(env) {
  const U = env.uniforms;
  if (!U.uDrawLeafN) {
    const vecs = (n) => Array.from({ length: n }, () => new Vector4());
    U.uDrawLeafN = { value: 0 };
    U.uDrawLeafP = { value: vecs(MAX_CARRIED) };
    U.uDrawLeafD = { value: vecs(MAX_CARRIED) };
    U.uDrawLeafE = { value: vecs(MAX_CARRIED) };
    U.uDrawGapN = { value: 0 };
    U.uDrawGapA = { value: vecs(MAX_GAPS) };
    U.uDrawGapB = { value: vecs(MAX_GAPS) };
    U.uLeafLight = { value: new Vector4(0, 0, 0, 0) };
  }
  return {
    uDrawLeafN: U.uDrawLeafN,
    uDrawLeafP: U.uDrawLeafP,
    uDrawLeafD: U.uDrawLeafD,
    uDrawLeafE: U.uDrawLeafE,
    uDrawGapN: U.uDrawGapN,
    uDrawGapA: U.uDrawGapA,
    uDrawGapB: U.uDrawGapB,
    uLeafLight: U.uLeafLight,
  };
}

/**
 * Vertex code of the carry extension.
 * @param {boolean} instance true: instanced kit pieces, decided as a whole by where the instance stands (on the
 *   tail only what stands inside the deck, a guard rail along the roadway: the railing and the lamps at the edge
 *   stand on the walls of the pit); false: every vertex for itself, tail included (decals, wires)
 */
function carryVertex(instance) {
  const lo = instance ? 'dlLo' : '-dlE.x - 0.03';
  const hi = instance ? 'dlD.z - 0.08' : 'dlD.z + 0.03';
  const body = /* glsl */ `
  if (uDrawLeafN > 0) {
    dlW = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      dlW = batchingMatrix * dlW;
    #endif
    #ifdef USE_INSTANCING
      dlW = instanceMatrix * dlW;
    #endif
    dlW = modelMatrix * dlW;
    ${instance ? 'vec3 dlT = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;' : 'vec3 dlT = dlW.xyz;'}
    vec2 dlU = vec2(1.0, 0.0);
    vec2 dlK = vec2(1.0, 0.0);
    for (int dlI = 0; dlI < ${MAX_CARRIED}; dlI++) {
      if (dlI >= uDrawLeafN) break;
      vec4 dlP = uDrawLeafP[dlI];
      vec4 dlD = uDrawLeafD[dlI];
      vec4 dlE = uDrawLeafE[dlI];
      vec2 dlR = dlT.xz - dlP.xz;
      float dlA = dot(dlR, dlD.xy);
      float dlC = dot(dlR, vec2(-dlD.y, dlD.x));
      float dlH = dlT.y - dlP.y;
      if (abs(dlC) > dlD.w + 1.2 || dlH < -3.0 || dlH > 13.0) continue;
${instance ? '      float dlLo = abs(dlC) < dlD.w - 1.0 ? -dlE.x - 0.03 : 0.08;\n' : ''}      if (dlA > ${lo} && dlA < ${hi}) {
        // turn the vertex itself about the axis of the leaf
        vec2 dlQ = dlW.xz - dlP.xz;
        ${instance ? '// a bay that reaches over the joint ends at the tip of its leaf\n        float dlVa = min(dot(dlQ, dlD.xy), dlD.z + 0.1);' : 'float dlVa = dot(dlQ, dlD.xy);'}
        float dlVc = dot(dlQ, vec2(-dlD.y, dlD.x));
        float dlVh = dlW.y - dlP.y;
        float dlCs = cos(dlP.w);
        float dlSn = sin(dlP.w);
        dlW.xz = dlP.xz + dlD.xy * (dlVa * dlCs - dlVh * dlSn) + vec2(-dlD.y, dlD.x) * dlVc;
        dlW.y = dlP.y + dlVa * dlSn + dlVh * dlCs;
        if (dlE.y < 0.5) vDrawLeafM.x = 1.0; else vDrawLeafM.y = 1.0;
        dlMoved = true;
        dlU = dlD.xy;
        dlK = vec2(dlCs, dlSn);
        break;
      } else if ((dlA >= ${hi} && dlA < dlD.z + dlE.z) || (dlA <= ${lo} && dlA > -dlE.x - dlE.w)) {
        // what stays beside a leaf that is up: a primitive reaching from here onto the leaf is cut out
        if (dlE.y < 0.5) vDrawLeafM.y = 1.0; else vDrawLeafM.x = 1.0;
      }
    }
    if (dlMoved) {
      mvPosition = viewMatrix * dlW;
      gl_Position = projectionMatrix * mvPosition;
      vDrawLeafL = 1.0;
      #if (defined(STANDARD) || defined(LAMBERT) || defined(PHONG)) && !defined(FLAT_SHADED)
        // and the normal with it
        vec3 dlN = vNormal * mat3(viewMatrix);
        float dlNa = dot(dlN.xz, dlU);
        float dlNc = dot(dlN.xz, vec2(-dlU.y, dlU.x));
        dlN = vec3(0.0, dlNa * dlK.y + dlN.y * dlK.x, 0.0)
          + vec3(dlU.x, 0.0, dlU.y) * (dlNa * dlK.x - dlN.y * dlK.y) + vec3(-dlU.y, 0.0, dlU.x) * dlNc;
        vNormal = mat3(viewMatrix) * dlN;
        transformedNormal = vNormal;
      #endif
    }
  }`;
  const head = 'vDrawLeafM = vec2(0.0);\nvDrawLeafL = 0.0;\nbool dlMoved = false;\nvec4 dlW = vec4(0.0);';
  if (!instance) return head + body;
  return `${head}\n#ifdef USE_INSTANCING${body}\n#endif`;
}

/** The place in the shadow maps follows (the chunk declares `worldPosition` under the same condition). */
const CARRY_WORLDPOS = /* glsl */ `
#if defined(USE_ENVMAP) || defined(DISTANCE) || defined(USE_SHADOWMAP) || defined(USE_TRANSMISSION) || NUM_SPOT_LIGHT_COORDS > 0
  if (dlMoved) worldPosition = dlW;
#endif`;

/**
 * GLSL for a raw shader that places points of its own in world space (the glow sprites of the lamps): the uniforms
 * and `vec3 drawLeafPoint(vec3 p)`, which turns a world point that stands on a raised leaf with it. The material
 * takes the uniforms of `leafPointUniforms(env)`.
 */
export const LEAF_POINT_GLSL = /* glsl */ `
uniform int uDrawLeafN;
uniform vec4 uDrawLeafP[${MAX_CARRIED}];
uniform vec4 uDrawLeafD[${MAX_CARRIED}];
vec3 drawLeafPoint(vec3 p) {
  for (int i = 0; i < ${MAX_CARRIED}; i++) {
    if (i >= uDrawLeafN) break;
    vec4 P = uDrawLeafP[i];
    vec4 D = uDrawLeafD[i];
    vec2 r = p.xz - P.xz;
    float a = dot(r, D.xy);
    float c = dot(r, vec2(-D.y, D.x));
    float h = p.y - P.y;
    if (a < 0.08 || a > D.z - 0.08 || abs(c) > D.w + 1.2 || h < -3.0 || h > 13.0) continue;
    float cs = cos(P.w);
    float sn = sin(P.w);
    return vec3(P.x, P.y + a * sn + h * cs, P.z) + vec3(D.x, 0.0, D.y) * (a * cs - h * sn) + vec3(-D.y, 0.0, D.x) * c;
  }
  return p;
}
`;

/** The uniforms of `LEAF_POINT_GLSL`. @param {{uniforms: Object}} env */
export function leafPointUniforms(env) {
  const u = drawUniforms(env);
  return { uDrawLeafN: u.uDrawLeafN, uDrawLeafP: u.uDrawLeafP, uDrawLeafD: u.uDrawLeafD };
}

/**
 * The extension that carries foreign geometry on the leaves. Apply it once to a lit material:
 * `extendMaterial(material, leafCarryExt(ctx.env))` for geometry in world or tile coordinates (decals, wires:
 * every vertex inside the volume of a raised leaf turns with it), `leafCarryExt(ctx.env, true)` for the materials
 * of instanced pieces (the railing kit: a piece turns as a whole when it stands on a leaf; the same material on
 * a plain mesh is left alone).
 * @param {{uniforms: Object}} env @param {boolean} [instance] @param {boolean} [lit] the material has emission
 * @returns {import('../../core/shader.js').MaterialExtension}
 */
export function leafCarryExt(env, instance = false, lit = true) {
  const u = drawUniforms(env);
  return {
    id: instance ? 'vw-draw-leaf-carry-kit' : 'vw-draw-leaf-carry',
    uniforms: { uDrawLeafN: u.uDrawLeafN, uDrawLeafP: u.uDrawLeafP, uDrawLeafD: u.uDrawLeafD, uDrawLeafE: u.uDrawLeafE, uLeafLight: u.uLeafLight },
    vertexHeader: /* glsl */ `
      uniform int uDrawLeafN;
      uniform vec4 uDrawLeafP[${MAX_CARRIED}];
      uniform vec4 uDrawLeafD[${MAX_CARRIED}];
      uniform vec4 uDrawLeafE[${MAX_CARRIED}];
      varying vec2 vDrawLeafM;
      varying float vDrawLeafL;`,
    vertex: { project_vertex: carryVertex(instance), worldpos_vertex: CARRY_WORLDPOS },
    fragmentHeader: 'uniform vec4 uLeafLight;\nvarying vec2 vDrawLeafM;\nvarying float vDrawLeafL;',
    fragment: {
      clipping_planes_fragment: 'if (vDrawLeafM.x * vDrawLeafM.y > 0.002) discard;',
      // the lamps of the leaf light what it carries as they light its roadway (their mean light there)
      ...(lit ? { emissivemap_fragment: { after: `totalEmissiveRadiance += diffuseColor.rgb * ${LAMP_RGB} * (vDrawLeafL * ${CARRIED_LIGHT} * uLeafLight.x);` } } : {}),
    },
  };
}

/** The colour of the Neva itself, linear, as the water plane has it. */
const RIVER_BODY = `vec3(${WATER_LOOK.bodyRiver.map((v) => v.toFixed(4)).join(', ')})`;

/**
 * The extension that opens the draw spans in a flat painted ground (the far ground). The painted deck becomes river:
 * it must not merely be cut away, for the water plane leaves out everything the city picture shows as land, bridge
 * decks too, wherever no tile is loaded, and the sky would shine through the hole. The river is painted with what the
 * water plane shows from afar (its body colour and the sky it mirrors); the shore walls along the deck are cut.
 * @param {{uniforms: Object}} env
 * @returns {import('../../core/shader.js').MaterialExtension}
 */
export function gapCutExt(env) {
  const u = drawUniforms(env);
  const U = env.uniforms;
  const light = {};
  for (const k of ['uLightDir', 'uSunColor', 'uSunIntensity', 'uAmbientSky', 'uAmbientIntensity', 'uSkyZenith', 'uSkyHorizon']) light[k] = U[k];
  return {
    id: 'vw-draw-gap-cut',
    uniforms: { uDrawGapN: u.uDrawGapN, uDrawGapA: u.uDrawGapA, uDrawGapB: u.uDrawGapB, ...light },
    fragmentHeader: /* glsl */ `
      uniform int uDrawGapN;
      uniform vec4 uDrawGapA[${MAX_GAPS}];
      uniform vec4 uDrawGapB[${MAX_GAPS}];
      uniform vec3 uLightDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec3 uAmbientSky;
      uniform float uAmbientIntensity;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyHorizon;
      varying float vFarGround;
      varying vec3 vVwWorldPos;`,
    fragment: {
      clipping_planes_fragment: /* glsl */ `
        bool dgRiver = false;
        for (int dgI = 0; dgI < ${MAX_GAPS}; dgI++) {
          if (dgI >= uDrawGapN) break;
          vec2 dgR = vVwWorldPos.xz - uDrawGapA[dgI].xy;
          vec2 dgD = uDrawGapA[dgI].zw;
          if (abs(dot(dgR, dgD)) < uDrawGapB[dgI].x && abs(dot(dgR, vec2(-dgD.y, dgD.x))) < uDrawGapB[dgI].y) dgRiver = true;
        }
        if (dgRiver && vFarGround > 0.5) discard;`,
      emissivemap_fragment: {
        after: /* glsl */ `
        if (dgRiver) {
          vec3 dgV = (cameraPosition - vVwWorldPos) / max(length(cameraPosition - vVwWorldPos), 0.01);
          float dgUp = clamp(dgV.y, 0.0, 1.0);
          // rough water seen from afar never quite mirrors: material.js, with the waves of a mean wind
          float dgFres = 0.02 + 0.98 * pow(1.0 - max(dgUp, 0.15), 5.0);
          vec3 dgSky = mix(uSkyZenith, uSkyHorizon, pow(1.0 - min(dgUp + 0.12, 1.0), 3.2));
          vec3 dgIrr = uAmbientSky * uAmbientIntensity + uSunColor * uSunIntensity * max(uLightDir.y, 0.0);
          diffuseColor.rgb = vec3(0.0);
          totalEmissiveRadiance = mix(${RIVER_BODY} * dgIrr * RECIPROCAL_PI, dgSky, dgFres);
        }`,
      },
    },
  };
}

/** Warm light of the bridge lanterns and the cold white of the floodlights (linear). */
const LAMP_RGB = 'vec3(1.0, 0.72, 0.44)';
const FLOOD_RGB = 'vec3(0.9, 0.95, 1.0)';
/** Grey the painted steel tends to under the floodlights, and by how much (an estimate for the picture). */
const FLOOD_GREY = 'vec3(0.30)';
const FLOOD_MIX = '0.45';
/** Mean of the baked lamp light over the roadway of a leaf (leaf.js `bakeLight`: 0.21 to 0.23 on all bridges). */
const CARRIED_LIGHT = '0.23';

/**
 * The material of a leaf that is not down.
 * @param {import('three').Material} stone the bridge stone material (embankments/materials.js)
 * @param {{uniforms: Object}} env
 */
export function createLeafMaterial(stone, env) {
  const u = drawUniforms(env);
  const m = cloneExtended(stone);
  m.name = 'bridge-leaf';
  m.userData.lampLight = false;
  extendMaterial(m, {
    id: 'vw-draw-leaf-light',
    uniforms: { uLeafLight: u.uLeafLight },
    vertexHeader: 'attribute vec2 aLeaf;\nvarying vec2 vLeafL;',
    vertex: { begin_vertex: 'vLeafL = aLeaf;' },
    fragmentHeader: 'uniform vec4 uLeafLight;\nvarying vec2 vLeafL;',
    fragment: {
      emissivemap_fragment: {
        after: `totalEmissiveRadiance += diffuseColor.rgb * ${LAMP_RGB} * (vLeafL.x * uLeafLight.x);
  totalEmissiveRadiance += mix(diffuseColor.rgb, ${FLOOD_GREY}, ${FLOOD_MIX}) * ${FLOOD_RGB} * (vLeafL.y * uLeafLight.y);`,
      },
    },
  });
  return m;
}
