/**
 * The materials of the tile layers, created in one place: `createWorldMaterials(ctx)`.
 *
 * The result is exposed as `ctx.world.tiles.materials`. To restyle a surface, either stack another shader
 * extension on the material (`extendMaterial(ctx.world.tiles.materials.building, {...})`) or replace it:
 * `ctx.world.tiles.setMaterial('building', myMaterial)` also updates the tiles that are already shown.
 *
 * The building material is a deliberately simple first treatment: plaster colour from the vertex colour, a
 * window grid from `uv` (see geom/buildings.js for what the attributes mean), light trim, plinth and cornice
 * bands, standing seams on pitched roofs, lit windows at night. A facade system is expected to replace it.
 */
import { MeshLambertMaterial, MeshStandardMaterial } from 'three';
import { extendMaterial, worldPosExt } from '../core/shader.js';
import { DecalLevel, makeDecalMaterial } from '../core/decal.js';

const BUILDING_EXT = {
  id: 'vw-building-basic',
  vertexHeader: /* glsl */ `
    attribute vec4 aSurf;
    attribute float aSeed;
    varying vec2 vBldUv;
    varying vec4 vBldSurf;
    varying float vBldSeed;`,
  vertex: {
    begin_vertex: /* glsl */ `
      vBldUv = uv;
      vBldSurf = aSurf;
      vBldSeed = aSeed;`,
  },
  fragmentHeader: /* glsl */ `
    uniform float uNight;
    varying vec2 vBldUv;
    varying vec4 vBldSurf;
    varying float vBldSeed;
    #include <vw_noise>`,
  fragment: {
    color_fragment: /* glsl */ `
      float bldSurf = floor(vBldSurf.x + 0.5);
      // An integer per building: hashing the interpolated value itself would flicker from pixel to pixel.
      float bldSeedI = floor(vBldSeed * 1024.0 + 0.5);
      float bldGlass = 0.0;
      vec3 bldEmissive = vec3(0.0);
      if (bldSurf < 0.5 || bldSurf > 2.5) {
        // A little unevenness in the plaster.
        diffuseColor.rgb *= 0.95 + 0.1 * vwNoise2(vBldUv * vec2(1.3, 1.7) + vBldSeed * 37.0);
      }
      if (bldSurf < 0.5 && vBldUv.x > -0.5) {
        float bldLevels = floor(vBldSurf.y + 0.5);
        float bldEra = floor(vBldSurf.w / 16.0 + 0.01);
        vec2 bldFw = fwidth(vBldUv) + 1e-5;
        vec2 bldCell = fract(vBldUv);
        vec2 bldId = floor(vBldUv);
        float bldRows = step(0.0, vBldUv.y) * step(vBldUv.y, bldLevels);
        // 1 where a bay is only a pixel or two wide: replace the pattern by its average, no moire
        float bldFar = clamp(max(bldFw.x, bldFw.y) * 2.5 - 0.5, 0.0, 1.0);
        float bldWx = smoothstep(0.30 - bldFw.x, 0.30 + bldFw.x, bldCell.x) - smoothstep(0.70 - bldFw.x, 0.70 + bldFw.x, bldCell.x);
        float bldWy = smoothstep(0.22 - bldFw.y, 0.22 + bldFw.y, bldCell.y) - smoothstep(0.80 - bldFw.y, 0.80 + bldFw.y, bldCell.y);
        float bldSx = smoothstep(0.24 - bldFw.x, 0.24 + bldFw.x, bldCell.x) - smoothstep(0.76 - bldFw.x, 0.76 + bldFw.x, bldCell.x);
        float bldSy = smoothstep(0.18 - bldFw.y, 0.18 + bldFw.y, bldCell.y) - smoothstep(0.87 - bldFw.y, 0.87 + bldFw.y, bldCell.y);
        float bldWin = mix(clamp(bldWx * bldWy, 0.0, 1.0), 0.23, bldFar) * bldRows;
        float bldTrim = mix(clamp(bldSx * bldSy - bldWx * bldWy, 0.0, 1.0), 0.14, bldFar) * bldRows;
        float bldEdge = min(bldCell.y, 1.0 - bldCell.y);
        float bldCourse = (1.0 - smoothstep(0.025, 0.025 + bldFw.y, bldEdge)) * bldRows * (1.0 - bldFar);
        float bldPlinth = 1.0 - smoothstep(-bldFw.y, bldFw.y, vBldUv.y);
        float bldCornice = smoothstep(bldLevels - bldFw.y, bldLevels + bldFw.y, vBldUv.y);
        // Historic fronts carry light plaster trim; later ones barely any.
        float bldTrimAmt = bldEra < 0.5 ? 0.6 : 0.18;
        if (mod(floor(vBldSurf.z + 0.5), 4.0) < 1.5) bldTrimAmt *= 0.35; // courtyard side: plain
        vec3 bldWall = diffuseColor.rgb;
        vec3 bldTrimCol = mix(bldWall, vec3(0.78, 0.76, 0.70), 0.75);
        vec3 bldCol = bldWall;
        bldCol = mix(bldCol, bldTrimCol, bldTrim * bldTrimAmt);
        bldCol = mix(bldCol, bldTrimCol, bldCourse * bldTrimAmt * 0.7);
        bldCol = mix(bldCol, bldTrimCol, bldCornice * bldTrimAmt);
        bldCol = mix(bldCol, bldWall * 0.5 + vec3(0.02), bldPlinth);
        float bldH = vwHash12(bldId + bldSeedI * 3.0);
        vec3 bldGlassCol = mix(vec3(0.02, 0.028, 0.035), vec3(0.07, 0.10, 0.13), bldH);
        bldCol = mix(bldCol, bldGlassCol, bldWin);
        diffuseColor.rgb = bldCol;
        bldGlass = bldWin;
        // Lit windows after dark: a stable random share of them, warm, slightly different in tone.
        float bldLitShare = 0.4 * uNight;
        float bldLit = mix(step(vwHash12(bldId * 2.0 + bldSeedI * 5.0 + 0.5), bldLitShare), bldLitShare, bldFar);
        vec3 bldLamp = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.85, 0.6), vwHash12(bldId + bldSeedI + 7.0));
        bldEmissive = bldLamp * (bldLit * bldWin * 0.9);
      } else if (bldSurf > 0.5 && bldSurf < 1.5) {
        if (vBldSurf.z < 0.5) {
          // Pitched metal roof: standing seams up the slope, sheets of slightly different tone.
          float bldS = vBldUv.x / 0.6;
          float bldFs = fwidth(bldS) + 1e-5;
          float bldD = 0.5 - abs(fract(bldS) - 0.5);
          float bldSeam = (1.0 - smoothstep(0.05, 0.05 + bldFs, bldD)) * (1.0 - clamp(bldFs * 2.5, 0.0, 1.0));
          float bldSheet = vwHash12(vec2(floor(bldS), floor(vBldUv.y / 2.2)) + bldSeedI * 7.0);
          diffuseColor.rgb *= (0.94 + 0.1 * bldSheet * (1.0 - clamp(bldFs * 2.5, 0.0, 1.0))) * (1.0 - 0.22 * bldSeam);
        } else {
          diffuseColor.rgb *= 0.92 + 0.14 * vwNoise2(vBldUv * 0.35 + vBldSeed * 11.0);
        }
      }`,
    roughnessmap_fragment: /* glsl */ `
      roughnessFactor = mix(roughnessFactor, 0.12, bldGlass);
      if (bldSurf > 0.5 && bldSurf < 1.5 && vBldSurf.z < 0.5) roughnessFactor = 0.55;`,
    emissivemap_fragment: /* glsl */ `
      totalEmissiveRadiance += bldEmissive;`,
  },
};

const GROUND_EXT = {
  id: 'vw-ground-basic',
  vertexHeader: /* glsl */ `
    attribute vec4 aGround;
    varying vec4 vGnd;`,
  vertex: { begin_vertex: 'vGnd = aGround;' },
  fragmentHeader: /* glsl */ `
    varying vec4 vGnd;
    varying vec3 vVwWorldPos;
    #include <vw_noise>`,
  fragment: {
    color_fragment: /* glsl */ `
      {
        vec2 gndP = vVwWorldPos.xz;
        float gndDist = distance(cameraPosition, vVwWorldPos);
        float gndNear = 1.0 - smoothstep(40.0, 160.0, gndDist);
        float gndN = vwNoise2(gndP * 0.11) * 0.6 + vwNoise2(gndP * 1.9) * 0.4 * gndNear + 0.2 * (1.0 - gndNear);
        diffuseColor.rgb *= 0.9 + 0.2 * gndN;
        float gndKind = floor(vGnd.x + 0.5);
        if (gndKind < 0.5 && gndNear > 0.0) {
          // Pavement slabs.
          vec2 gndQ = gndP / 0.5;
          vec2 gndF = fwidth(gndQ) + 1e-5;
          vec2 gndE = 0.5 - abs(fract(gndQ) - 0.5);
          float gndJoint = max(1.0 - smoothstep(0.012, 0.012 + gndF.x, gndE.x), 1.0 - smoothstep(0.012, 0.012 + gndF.y, gndE.y));
          gndJoint *= 1.0 - clamp(max(gndF.x, gndF.y) * 3.0, 0.0, 1.0);
          diffuseColor.rgb *= 1.0 - 0.12 * gndJoint * gndNear;
        }
      }`,
  },
};

/**
 * @typedef {Object} WorldMaterials
 * @property {MeshStandardMaterial} building walls and roofs, near and mid
 * @property {MeshLambertMaterial} land raised land, kerbs, embankment walls (and the roadway at mid LOD)
 * @property {MeshLambertMaterial} road roadway at near LOD
 * @property {MeshLambertMaterial} area area overlays (a decal at `DecalLevel.AREA`)
 * @property {MeshStandardMaterial} water placeholder water surface
 * @property {MeshLambertMaterial} bridge decks, their sides and parapets
 */

/**
 * @param {import('../core/engine.js').Ctx} ctx
 * @returns {WorldMaterials}
 */
export function createWorldMaterials(ctx) {
  const building = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  building.name = 'building';
  extendMaterial(building, { ...BUILDING_EXT, uniforms: { uNight: ctx.env.uniforms.uNight } });

  const ground = (name) => {
    const m = new MeshLambertMaterial({ vertexColors: true });
    m.name = name;
    extendMaterial(m, worldPosExt);
    extendMaterial(m, GROUND_EXT);
    return m;
  };
  const land = ground('land');
  const road = ground('road');
  const area = makeDecalMaterial(ground('area'), DecalLevel.AREA);

  const water = new MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0 });
  water.name = 'water';

  const bridge = ground('bridge');
  // A deck lies in the plane of the land at its ends: let it win there instead of flickering.
  bridge.polygonOffset = true;
  bridge.polygonOffsetFactor = -1;
  bridge.polygonOffsetUnits = -2;

  return { building, land, road, area, water, bridge };
}
