/**
 * The ground shader: every surface under the player's feet drawn procedurally in world space.
 *
 * It is a shader extension (src/core/shader.js) for a lit three.js material. The mesh gives it, per vertex,
 * `color` (the mean colour of the surface) and `aGround` (see src/world/geom/terrain.js): x kind, z material code
 * `MAT`, w lay direction. The shader multiplies the mean colour by the pattern of the material (joints, stones,
 * grain, patches, cracks), so that a surface keeps its mean when the pattern is too small to see: every
 * pattern is filtered by the footprint of the pixel (`fwidth`) and fades into its average, which is what keeps
 * the ground free of shimmer at a distance and makes the mid level agree with the near one.
 *
 * Also here: wetness (`uWetness`: darker albedo, low roughness, puddles in the hollows, the sky mirrored at
 * grazing angles) and the snow cover (`uSnow`).
 *
 * The wear of years of feet and wheels lies over every paved surface: grease stains and the tide lines of dried puddles,
 * chewing gum, slabs that differ in tone and gloss, chipped corners, old trenches in the cast asphalt. How much of it is
 * drawn is `GROUND_WEAR` (setting `roads.wear`): it costs 3 value noises and up to 2 hashes in full, 2 noises and 1 hash in the simple form, no texture reads.
 * What gathers along kerbs and walls is a decal (streetShader, DECAL.DIRT).
 *
 * Near by, the grain of asphalt and stone is that of photographs (src/render/phototex.js, `gPh`): spread over asphalt, cut
 * anew for every slab, sett and kerb stone; the procedural grain steps back as much (`gPr`). Joints, stains, cracks stay.
 *
 * Kinds that belong to other systems (embankment walls, deck sides, parapets, the bed) are left alone.
 * Names of the extension: attribute `aGround`, varying `vGnd`, fragment globals `gndRough`, `gndTilt`,
 * `gndMetal`, `gndBare`; another extension stacked on the same material may read them after `color_fragment`.
 */
import { MeshStandardMaterial } from 'three';
import { extendMaterial, worldPosExt } from '../../core/shader.js';
import { PHOTO, PHOTO_UNIFORMS } from '../../render/phototex.js';
import { hexToRgb, PAVING_COLORS, ROAD_COLORS } from '../palette.js';
import { MAT } from './surfaces.js';
import { reliefMode } from '../relief.js';

/** How the wear of the paving is drawn, one uniform for all ground materials: 0 none, 1 simple, 2 full (`roads.wear`). */
export const GROUND_WEAR = { value: 2 };

/** A hex colour as a GLSL `vec3` in linear space. */
export function glslColor(hex) {
  const c = hexToRgb(hex);
  const f = (v) => {
    const s = v / 255;
    return (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)).toFixed(4);
  };
  return `vec3(${f(c[0])}, ${f(c[1])}, ${f(c[2])})`;
}

const NO_PLAZA = /* glsl */ `
vec2 vwPlaza(vec2 p, float fw) { return vec2(0.0); }
`;

const HEADER = /* glsl */ `
varying vec4 vGnd;
varying vec3 vVwWorldPos;
varying vec3 vVwWorldNormal;
uniform float uWetness;
uniform float uSnow;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform float uGndWear;
#include <vw_noise>
#include <vw_photo>
float gndRough = -1.0;
float gndMetal = 0.0;
vec2 gndTilt = vec2(0.0);
float gndSky = 0.0;
// the share of the sky's sheen at a glancing angle (src/render/sky/patches.js SHEEN) that this surface throws back
float gndSheen = 1.0;
#define VW_SHEEN_GAIN gndSheen
vec3 gndBare = vec3(0.0); // the surface before any snow: the weather lets it show where the snow is worn through

// Joints of a unit grid, box-filtered: q cell coordinate, j half width of the joint (cell units), f = fwidth.
float gndJoint(vec2 q, vec2 j, vec2 f) {
  vec2 e = 0.5 - abs(fract(q) - 0.5);
  vec2 m = 1.0 - smoothstep(j - 0.5 * f, j + 0.5 * f + 1e-4, e);
  m = mix(m, 2.0 * j, smoothstep(0.2, 0.7, f));
  return max(m.x, m.y);
}
// How visible single cells are at this footprint: 1 near, 0 where a cell is smaller than a pixel or two.
float gndCells(vec2 f) {
  return 1.0 - smoothstep(0.3, 0.9, max(f.x, f.y));
}
`;

const cEarth = glslColor(ROAD_COLORS.ground);
const cGravel = glslColor(ROAD_COLORS.gravel);
const cFresh = glslColor('#46474a'); // docs/style/street.md 9.1: fresh asphalt
const cPink = glslColor('#a8968e');
const cRed = glslColor('#8e5a4e');
const cStrip = glslColor('#b9a79c');
const cDiabase = glslColor(PAVING_COLORS.plaza);
const cMoss = glslColor('#5a6238');
const cCobble = glslColor('#77726b');

const COLOR = /* glsl */ `
{
  float gKind = floor(vGnd.x + 0.5);
  if (gKind < 2.5 || gKind == 4.0 || gKind == 6.0 || gKind > 9.5) {
    int gMat = int(vGnd.z + 0.5);
    vec3 gP = vVwWorldPos;
    vec2 gPl = vec2(gP.x, -gP.z);
    float gAng = vGnd.w * (3.14159265 / 256.0);
    vec2 gDir = vec2(cos(gAng), sin(gAng));
    vec2 gAcr = vec2(-gDir.y, gDir.x);
    vec2 gL = vec2(dot(gPl, gDir), dot(gPl, gAcr));
    vec2 gFw2 = fwidth(gPl);
    float gFw = max(gFw2.x, gFw2.y);
    float gUp = step(0.7, vVwWorldNormal.y);
    vec3 gCol = diffuseColor.rgb;
    float gN1 = vwNoise2(gPl * 0.045);
    float gN2 = vwNoise2(gPl * 0.31 + 17.0);
    float gFine = 1.0 - smoothstep(0.015, 0.07, gFw);
    float gMid = 1.0 - smoothstep(0.12, 0.6, gFw);
    bool gHard = gMat <= ${MAT.CONCRETE} || gMat == ${MAT.PLAZA} || gMat == ${MAT.YARD} || gMat == ${MAT.KERB} || gMat == ${MAT.STEPS};
    float gPk = gHard ? vwPhotoNear(gP) : 0.0; // how much of the grain is the photograph's, and the rest
    float gPr = 1.0 - gPk;
    VwPhoto gPh = VwPhoto(vec3(1.0), 1.0, vec2(0.0), 0.0);
    float gGrain = gFine * gPr > 0.0 ? vwNoise2(gPl * 71.0) : 0.5;
    float gFiner = 1.0 - smoothstep(0.004, 0.014, gFw);
    float gGrit = gFiner * gPr > 0.0 ? vwNoise2(gPl * 173.0 + 5.0) : 0.5;
    float gRough = 0.93;
    float gPor = 1.0;   // how much the surface darkens when wet
    float gPud = 1.0;   // how readily puddles stand on it
    float gSnowKeep = 1.0;
    vec2 gTl = vec2(0.0); // tilt of the normal in the local frame (along, across)

    if (gMat == ${MAT.ASPHALT} || gMat == ${MAT.PAVEMENT} || gMat == ${MAT.YARD} || gMat == ${MAT.RUBBER}) {
      bool gRoad = gMat == ${MAT.ASPHALT};
      // The three asphalts of a street are told apart by tone and grain (street.md 9.1, 9.5): the roadway pale with dust
      // and coarse, the cast asphalt of the pavement darker, a shade warmer and fine.
      gCol *= gRoad ? vec3(1.17, 1.165, 1.15) : gMat == ${MAT.PAVEMENT} ? vec3(0.95, 0.935, 0.915) : vec3(1.0);
      // tone at three scales: stretches laid in different years, the mottle of a metre, the grain
      float gMot = vwNoise2(gPl * 0.85 + 3.1);
      float gMotV = 1.0 - smoothstep(0.25, 1.1, gFw);
      gCol *= 1.0 + ((gN1 - 0.5) * 0.3 + (gN2 - 0.5) * 0.2 * gMid) * (gRoad ? 0.8 : 0.7) + (gMot - 0.5) * (gMat == ${MAT.YARD} ? 0.24 : 0.13) * gMotV;
      gCol *= 1.0 + ((gGrain - 0.5) * (gRoad ? 0.34 : 0.12) * gFine + (gGrit - 0.5) * (gRoad ? 0.4 : 0.16) * gFiner) * gPr;
      // worn asphalt shows its aggregate: pale chips of granite in the black binder, seen only close up
      float gAgg = smoothstep(0.7, 0.78, gGrit) * gFiner * gPr * (gRoad ? 0.6 : 0.12);
      gCol = mix(gCol, gCol * 1.5 + 0.015, gAgg);
      gPh = vwPhotoSpread(gRoad ? ${PHOTO.asphalt} : ${PHOTO.asphaltFine}, gPl, dFdx(gPl), dFdy(gPl), gPk);
      gCol *= gPh.col;
      gGrain = mix(gGrain, clamp(0.5 + (gPh.lum - 1.0) * 0.8, 0.0, 1.0), gPk);
      gTl = vec2(dot(gPh.tilt, gDir), dot(gPh.tilt, gAcr));
      // yards are patched wall to wall (street.md 9.4 D); the repairs of a street are decals (street.js, DECAL.PATCH),
      // laid clear of its painted lines
      float pm = 0.0;
      float pFresh = 0.0;
      if (gMat == ${MAT.YARD} || (gMat == ${MAT.PAVEMENT} && uGndWear > 0.5)) {
        // (the pavements: long strips along the fronts, where the trench of a pipe was closed again, street.md 9.5)
        vec2 pcs = gMat == ${MAT.YARD} ? vec2(6.0, 2.2) : vec2(13.0, 1.9);
        vec2 pc = gL / pcs;
        vec2 pf = fract(pc);
        vec2 ph = vwHash22(floor(pc) + 3.7);
        float pOn = step(ph.x, 0.26);
        vec2 pLo = vec2(0.06 + 0.3 * ph.y, 0.08 + 0.3 * fract(ph.x * 7.3));
        vec2 pHi = vec2(0.5 + 0.44 * fract(ph.y * 5.1), 0.55 + 0.4 * fract(ph.x * 13.7));
        vec2 pe = min(pf - pLo, pHi - pf);
        vec2 pw = fwidth(gL) / pcs + 1e-4;
        pm = pOn * clamp(min(pe.x / pw.x, pe.y / pw.y) + 0.5, 0.0, 1.0);
        pFresh = 1.0 - step(0.55, fract(ph.y * 9.7));
        vec3 pCol = mix(gCol * 1.1, mix(gCol, ${cFresh}, 0.6) * (0.92 + 0.16 * gN2), pFresh);
        gCol = mix(gCol, pCol, pm * (gMat == ${MAT.YARD} ? 0.85 : 0.6));
        // the sawn edge of a patch, sealed with a band of tar that runs over it a little
        vec2 pem = abs(pe) * pcs;
        float pd = min(pem.x, pem.y);
        float pSeam = pOn * (1.0 - smoothstep(0.012, 0.035 + gFw, pd)) * (1.0 - smoothstep(0.05, 0.25, gFw)) * step(-0.05, min(pe.x * pcs.x, pe.y * pcs.y));
        gCol = mix(gCol, ${cFresh} * 0.6, 0.65 * pSeam);
      }
      // hair cracks: the contour lines of a noise field, in the tired stretches only
      float cn = vwNoise2(gL * vec2(0.21, 0.8) + 40.0);
      float cf = fwidth(cn) + 1e-5;
      float cMask = smoothstep(0.52, 0.66, vwNoise2(gPl * 0.06 + 9.0)) * (1.0 - pm) * smoothstep(0.4, 0.56, vwNoise2(gL * vec2(0.5, 0.25) + 77.0));
      // the distance in metres, from the slope of the field; where the field is flat the line would spread into a blot
      float cg = cf / max(gFw, 1e-4);
      float crack = (1.0 - smoothstep(0.004, 0.006 + gFw, abs(cn - 0.5) / cg)) * smoothstep(0.05, 0.16, cg) * (1.0 - smoothstep(0.03, 0.12, gFw));
      // cracks sealed with tar across the street every dozen metres where the frost breaks it, and the joints between the
      // strips it was laid in, filled with pale dust. Lines that run, wander a little and die out: never a loop
      float tId = floor(gL.x / 12.0), tJd = floor(gL.y / 3.4);
      vec2 tH = vwHash22(vec2(tId, 17.0));
      float tX = abs(12.0 * (fract(gL.x / 12.0) - 0.3 - 0.4 * tH.x) - 1.5 * (vwNoise2(vec2(gL.y * 0.45, tId * 7.1)) - 0.5) - 0.25 * (vwNoise2(vec2(gL.y * 2.7, tId * 3.7)) - 0.5));
      float tY = abs(3.4 * (fract(gL.y / 3.4) - 0.5) - 0.7 * (vwNoise2(vec2(gL.x * 0.14, tJd * 5.3)) - 0.5) - 0.12 * (vwNoise2(vec2(gL.x * 1.3, tJd * 2.9)) - 0.5));
      float tWx = 0.028 * step(tH.y, 0.55) * smoothstep(0.42, 0.56, vwNoise2(vec2(gL.y * 0.16, tId * 3.3)));
      float tWy = 0.024 * smoothstep(0.55, 0.64, vwNoise2(vec2(gL.x * 0.05, tJd * 9.1)));
      float tFar = 1.0 - smoothstep(0.05, 0.22, gFw);
      float tar = clamp((tWx - tX) / (gFw + 0.006) + 0.5, 0.0, 1.0) * step(0.004, tWx) * tFar;
      float tDust = clamp((tWy - tY) / (gFw + 0.006) + 0.5, 0.0, 1.0) * step(0.004, tWy) * tFar;
      float tMask = smoothstep(0.5, 0.62, vwNoise2(gPl * 0.035 + 21.0)) * (1.0 - pm * pFresh);
      gCol *= 1.0 - 0.45 * crack * cMask;
      gCol = mix(gCol, ${cFresh} * 0.6, 0.72 * tar * tMask * (gRoad ? 1.0 : 0.5));
      gCol = mix(gCol, gCol * 1.3 + 0.02, 0.8 * tDust * (gRoad ? 1.0 : 0.6));
      gRough = gRoad ? 0.9 - 0.25 * tar * tMask : 0.94;
      gSnowKeep = gRoad ? 0.5 : 0.85;
      if (gMat == ${MAT.YARD}) {
        // courtyard: the asphalt is broken through to earth, here and there old cobbles show
        float yb = vwFbm2(gPl * 0.11 + 5.0);
        float yEarth = smoothstep(0.6, 0.67, yb + (gGrain - 0.5) * 0.08 * gFine);
        vec3 yCol = ${cEarth} * (0.8 + 0.4 * gN2) * (1.0 + (gGrain - 0.5) * 0.5 * gFine);
        gCol = mix(gCol, yCol, yEarth);
        float yR = vwNoise2(gPl * 0.09 + 23.0);
        if (yR > 0.66) {
          // field stones set by hand: rows that wander, no two stones of one size or shape. The nearest centre (F1) and the
          // way to the next one (F2) give the stone and its joint; every row has its own shift
          vec2 cs = vec2(0.165, 0.13);
          vec2 cq = (gPl + 0.09 * (vec2(vwNoise2(gPl * 0.8 + 2.0), vwNoise2(gPl * 0.8 + 31.0)) - 0.5)) / cs;
          float cVis = 1.0 - smoothstep(0.3, 0.9, gFw / cs.y);
          float cF1 = 9.0, cF2 = 9.0;
          vec2 cId = vec2(0.0), cTo = vec2(0.0);
          if (cVis > 0.0) for (int r = -1; r <= 1; r++) {
            float cRow = floor(cq.y) + float(r);
            float cSh = 0.5 * mod(cRow, 2.0) + 0.4 * vwHash12(vec2(cRow, 5.3));
            for (int k = -1; k <= 1; k++) {
              vec2 id = vec2(floor(cq.x - cSh) + float(k), cRow);
              vec2 cj = vwHash22(id + 1.7);
              vec2 to = (id + 0.5 + vec2(cSh, 0.0) + 0.42 * (cj - 0.5) - cq) * cs;
              float d = length(to) * (0.84 + 0.32 * fract(cj.x * 7.7 + cj.y));
              if (d < cF1) { cF2 = cF1; cF1 = d; cId = id; cTo = to; }
              else if (d < cF2) cF2 = d;
            }
          }
          vec2 cH = vwHash22(cId + 9.1);
          float cB = min(0.5 * (cF2 - cF1), 0.094 - cF1);
          // moss in the joints, thick in the damp stretches, and tufts of grass that hang over the stones
          float cMoss = smoothstep(0.34, 0.6, vwNoise2(gPl * 0.7 + 60.0));
          float cTuft = cMoss * smoothstep(0.52, 0.72, vwNoise2(gPl * 4.7 + 8.0));
          float cLeaf = mix(0.5, vwNoise2(gPl * 95.0), 1.0 - smoothstep(0.004, 0.02, gFw));
          float cStone = clamp((cB - 0.004 - 0.007 * cH.x - cTuft * (0.012 + 0.05 * cLeaf)) / (0.006 + gFw) + 0.5, 0.0, 1.0);
          cStone = mix(0.62 - 0.3 * cTuft, cStone, cVis);
          // granite of every colour the fields gave: grey, pinkish, brown, near black
          vec3 cCol = ${cCobble} * mix(1.0, 0.66 + 0.68 * cH.y, cVis);
          cCol *= mix(vec3(1.0), cH.x < 0.24 ? vec3(1.14, 0.95, 0.86) : cH.x > 0.86 ? vec3(0.66, 0.7, 0.76) : vec3(1.02, 1.0, 0.95), cVis);
          cCol *= mix(1.0, 0.5 + 0.5 * smoothstep(0.0, 0.04, cB), cVis);
          if (gPk > 0.0) cCol *= vwPhoto(${PHOTO.graniteGrey}, gPl, dFdx(gPl), dFdy(gPl), vec2(1.0, 0.0), cH, gPk).col;
          vec3 cJnt = mix(${cEarth} * 0.5, vec3(0.05, 0.072, 0.022) * (0.55 + 0.95 * cLeaf), 0.2 + 0.8 * cMoss);
          // the patch ends with whole stones: each asks the field at its own middle
          float yOn = mix(smoothstep(0.7, 0.75, yR), step(0.715, vwNoise2((gPl + cTo) * 0.09 + 23.0) + 0.03 * (cH.y - 0.5)), cVis);
          float yBed = smoothstep(0.69, 0.725, yR);
          float yCob = max(yOn * cStone, yBed);
          gCol = mix(gCol, mix(cJnt, cCol, cStone * mix(1.0, yOn, cVis)), yCob);
          // round on top, every stone sunk to its own side
          vec2 cDome = (-cTo * (3.0 + 40.0 * smoothstep(0.045, 0.0, cB)) * 0.16 + 0.1 * (cH - 0.5)) * cStone * yOn * cVis * (1.0 - smoothstep(0.02, 0.07, gFw));
          gTl = mix(gTl, vec2(dot(cDome, gDir), dot(cDome, gAcr)), yCob);
          gRough = mix(gRough, 0.78, cStone * yCob);
        }
        gPud = 1.6;
      }
      if (gMat == ${MAT.RUBBER}) gRough = 0.97;
    } else if (gMat == ${MAT.SETT} || gMat == ${MAT.PLAZA} || gMat == ${MAT.PAVERS}) {
      bool gPav = gMat == ${MAT.PAVERS};
      vec2 pc = gL.yx / vec2(0.2, 0.1);
      vec2 f = fwidth(pc);
      vec2 q = vec2(pc.x + 0.5 * mod(floor(pc.y), 2.0), pc.y);
      float vis = gndCells(f);
      float jt = gndJoint(q, gPav ? vec2(0.012, 0.024) : vec2(0.035, 0.07), f);
      float h = mix(0.5, vwHash12(floor(q)), vis);
      vec3 base = gCol;
      float strip = 0.0;
      if (gMat == ${MAT.PLAZA}) {
        vec2 pz = vwPlaza(gPl, gFw);
        strip = pz.x;
        // dust and the stones re-laid every spring make the square greyer than the wet stone
        base = mix(${cDiabase} * (1.04 + 0.1 * smoothstep(0.55, 0.7, vwNoise2(gPl * 0.07 + 13.0))), ${cStrip}, strip);
      } else if (gPav) {
        // bands of red pavers: a frame every few metres
        float bq = gL.x / 4.8;
        float bf = fwidth(bq);
        float be = 0.5 - abs(fract(bq) - 0.5);
        float band = mix(1.0 - smoothstep(0.0208 - 0.5 * bf, 0.0208 + 0.5 * bf + 1e-4, be), 0.0416, smoothstep(0.2, 0.7, bf));
        base = mix(base, ${cRed}, band * 0.6);
      }
      gCol = base * (gPav ? 0.93 + 0.14 * h : 0.84 + 0.32 * h);
      gCol *= 1.0 - (gPav ? 0.3 : 0.5) * jt * (1.0 - 0.5 * strip);
      // stretches that were re-laid, and the dirt of the street
      float relaid = smoothstep(0.62, 0.66, vwNoise2(gPl * 0.13 + 3.0));
      gCol *= 1.0 + (gN1 - 0.5) * 0.14 + (gN2 - 0.5) * 0.12 * gMid + relaid * 0.07;
      gCol *= 1.0 + (gGrain - 0.5) * 0.2 * gFine * gPr;
      // every stone its own cut of the granite
      gPh = vwPhoto(gPav ? ${PHOTO.asphaltFine} : strip > 0.5 ? ${PHOTO.graniteRed} : ${PHOTO.graniteGrey}, gL, dFdx(gL), dFdy(gL), vec2(1.0, 0.0), vwHash22(floor(q) + 3.0), gPk);
      gCol *= gPh.col;
      vec2 e = fract(q) - 0.5;
      gTl = (gPav ? 0.05 : 0.3) * vis * vec2(e.y * e.y * e.y * 8.0, e.x * e.x * e.x * 8.0) + (gPav ? 0.0 : 0.08) * vis * (vec2(h, fract(h * 7.1)) - 0.5) + gPh.tilt * (gPav ? 0.8 : 0.6);
      gRough = gPav ? 0.9 : 0.74;
      gPor = gPav ? 1.0 : 1.25;
      gPud = 0.6;
    } else if (gMat == ${MAT.SLABS} || gMat == ${MAT.FLAGS} || gMat == ${MAT.CONCRETE} || gMat == ${MAT.KERB} || gMat == ${MAT.STEPS}) {
      vec2 sz = vec2(0.8, 0.5);
      vec2 jw = vec2(0.004, 0.004);
      float tone = 0.21;
      if (gMat == ${MAT.FLAGS}) { sz = vec2(0.9, 0.62); jw = vec2(0.014); tone = 0.24; }
      else if (gMat == ${MAT.CONCRETE}) { sz = vec2(3.0, 1.75); jw = vec2(0.012); tone = 0.1; }
      else if (gMat == ${MAT.KERB}) { sz = vec2(1.15, 4.0); jw = vec2(0.0055, 0.0); tone = 0.26; }
      else if (gMat == ${MAT.STEPS}) { sz = vec2(1.2, 0.34); jw = vec2(0.004, 0.012); tone = 0.08; }
      vec2 lp = gMat == ${MAT.STEPS} ? gL.yx : gL;
      vec2 pc = lp / sz;
      vec2 f = fwidth(pc);
      float row = floor(pc.y);
      // kerb stones are not shifted by row and take their tone from the index along only: the street decals
      // lay the kerb tops by the same rule (streetShader, DECAL.KERB)
      bool kb = gMat == ${MAT.KERB};
      vec2 q = vec2(pc.x + (kb ? 0.0 : vwHash12(vec2(row, 7.0))), pc.y);
      float vis = gndCells(f);
      vec2 id = floor(q);
      float h = mix(0.5, vwHash12(kb ? vec2(id.x, 7.0) : id), vis);
      float h2 = vwHash12(id + 31.0);
      float jt = gndJoint(q, jw / sz, f);
      if (gMat == ${MAT.SLABS}) gCol = mix(gCol, ${cPink}, step(h2, 0.15) * vis * 0.5);
      gCol *= 1.0 - tone * 0.5 + tone * h;
      // the speckle of granite, the pores of limestone
      float sp = gFine * gPr > 0.0 ? vwNoise2(gPl * 97.0) : 0.5;
      gCol *= 1.0 + ((gGrain - 0.5) * 0.16 + (sp - 0.5) * 0.2) * gFine * gPr;
      // every slab its own cut, turned by quarters; the face of a kerb has its height for the second axis
      vec2 gPp = gUp > 0.5 ? gL : vec2(gL.x, gP.y);
      float gTurn = floor(fract(h2 * 7.7) * 4.0) * 1.5707963;
      gPh = vwPhoto(gMat == ${MAT.FLAGS} ? ${PHOTO.limestone} : gMat == ${MAT.CONCRETE} ? ${PHOTO.asphaltFine} : gMat == ${MAT.SLABS} && h2 < 0.15 ? ${PHOTO.graniteRed} : ${PHOTO.graniteGrey},
        gPp, dFdx(gPp), dFdy(gPp), vec2(cos(gTurn), sin(gTurn)), vwHash22(id + 3.0), gPk);
      gCol *= gPh.col;
      gGrain = mix(gGrain, clamp(0.5 + (gPh.lum - 1.0) * 0.8, 0.0, 1.0), gPk);
      gTl = gPh.tilt;
      gCol *= 1.0 + (gN1 - 0.5) * 0.12 + (gN2 - 0.5) * 0.1 * gMid;
      vec3 jc = gMat == ${MAT.FLAGS} ? mix(${cEarth} * 0.7, ${cMoss}, smoothstep(0.45, 0.6, gN2)) : gCol * 0.42;
      gCol = mix(gCol, jc, jt * (gMat == ${MAT.CONCRETE} || kb ? 0.9 : 0.75));
      float gSlab = gMat == ${MAT.SLABS} || gMat == ${MAT.FLAGS} || gMat == ${MAT.CONCRETE} ? min(uGndWear, 1.0) : 0.0;
      if (gSlab > 0.0) {
        // one stone is a little warmer, the next one bluer
        gCol *= 1.0 + (h2 - 0.5) * vis * gSlab * vec3(0.05, 0.005, -0.045);
        // metres to the nearest joint; damp dirt keeps the stone dark beside it
        vec2 em = (0.5 - abs(fract(q) - 0.5)) * sz;
        float ed = min(em.x, em.y);
        gCol *= 1.0 - 0.2 * gSlab * (1.0 - smoothstep(0.0, 0.045, ed)) * (1.0 - smoothstep(0.02, 0.09, gFw)) * smoothstep(0.25, 0.7, gN2);
        // a corner knocked off, ragged, full of dirt: one corner in nine
        float ch = vwHash12(id * 2.0 + step(0.5, fract(q)) + 53.0);
        float cs = (ch - 0.89) * 0.9 * step(0.89, ch);
        float chip = smoothstep(0.0, 0.006 + gFw, cs - (em.x + em.y) + (gGrain - 0.5) * 0.03) * step(0.001, cs);
        // a slab cracked across: one in thirty
        float cd = abs((fract(q.x) - 0.35 - 0.3 * h2) * sz.x + (fract(q.y) - 0.5) * sz.y * (h2 - 0.5) * 1.8 + (gGrain - 0.5) * 0.012);
        float crk = step(fract(h2 * 17.3), 0.034) * (1.0 - smoothstep(0.002, 0.005 + gFw, cd)) * (1.0 - smoothstep(0.01, 0.05, gFw));
        gCol *= 1.0 - gSlab * vis * max(0.42 * chip, 0.5 * crk);
      }
      if (gMat == ${MAT.FLAGS}) {
        // worn hollows hold dirt; the stone itself is uneven
        gCol *= 1.0 - 0.18 * smoothstep(0.55, 0.8, vwNoise2(gPl * 1.7 + 11.0)) * gMid;
        gTl += 0.1 * vis * (vec2(h, h2) - 0.5);
        gPud = 1.3;
      } else if (gMat == ${MAT.KERB}) {
        // the face stands in the shade of its own edge: dark and grimy at the foot, black smears of tyres, the worn
        // arris pale at the top (the top itself is a decal, streetShader DECAL.KERB): so the edge reads from afar too
        float y = gP.y;
        float smear = smoothstep(0.52, 0.72, vwNoise2(vec2(lp.x * 0.7, 3.0))) * smoothstep(0.02, 0.05, y) * (1.0 - smoothstep(0.08, 0.12, y));
        float face = mix(0.42, 0.72, smoothstep(0.0, 0.08, y)) * (1.0 - 0.3 * smear) * (1.0 + 0.45 * smoothstep(0.13, 0.15, y));
        gCol *= mix(1.0, face, 1.0 - gUp);
        gPud = 0.0;
      } else if (gMat == ${MAT.STEPS}) {
        // each tread: a lit nosing and the shadow of the riser behind it
        float t = fract(pc.y);
        float sv = 1.0 - smoothstep(0.25, 0.8, f.y);
        gCol *= 1.0 + sv * (0.1 * smoothstep(0.8, 0.95, t) - 0.3 * (1.0 - smoothstep(0.0, 0.12, t)));
        gPud = 0.0;
      } else {
        gPud = 0.5;
      }
      // some stones are walked smooth, others keep the grain of the flame
      gRough = gMat == ${MAT.CONCRETE} ? 0.93 : 0.8 + (h2 - 0.6) * 0.26 * vis * min(uGndWear, 1.0);
    } else if (gMat == ${MAT.GRASS} || gMat == ${MAT.FOREST} || gMat == ${MAT.FLOWERBED} || gMat == ${MAT.WORN}) {
      float g1 = vwFbm2(gPl * 0.085 + 2.0);
      gCol *= 0.82 + 0.3 * g1;
      // a lawn at 60 degrees north is never one green: duller, with darker lush hollows and paler dry humps
      float gL0 = dot(gCol, vec3(0.3, 0.59, 0.11));
      gCol = mix(vec3(gL0), gCol, 0.82);
      float gLush = vwNoise2(gPl * 0.55 + 7.0);
      gCol = mix(gCol, gCol * vec3(0.78, 0.86, 0.8), smoothstep(0.55, 0.8, gLush) * 0.7 * (1.0 - smoothstep(0.25, 1.1, gFw)));
      gCol = mix(gCol, gCol * vec3(1.18, 1.1, 0.78), smoothstep(0.6, 0.85, 1.0 - gLush) * 0.5 * (1.0 - smoothstep(0.25, 1.1, gFw)));
      // sun-bleached and clover patches, bare earth where people cut the corner
      gCol = mix(gCol, gCol * vec3(1.16, 1.06, 0.7), smoothstep(0.5, 0.8, gN2) * 0.4 * gMid);
      float bare = smoothstep(0.7, 0.78, vwNoise2(gPl * 0.19 + 31.0) * 0.72 + gN2 * 0.28);
      float blade = gFine > 0.0 ? vwNoise2(gPl * vec2(31.0, 67.0) + gN2 * 3.0) : 0.5;
      float clump = vwNoise2(gPl * 5.3);
      gCol *= 1.0 + (clump - 0.5) * 0.34 * (1.0 - smoothstep(0.05, 0.3, gFw)) + (blade - 0.5) * 0.6 * gFine;
      if (gMat == ${MAT.GRASS}) gCol = mix(gCol, ${cEarth} * (0.85 + 0.3 * gGrain), bare * 0.6);
      else if (gMat == ${MAT.WORN}) {
        // the edge of a lawn along a path: trodden to earth, tufts surviving further out
        float wv = vGnd.w / 255.0;
        float wn = vwNoise2(gPl * 1.7 + 17.0) * 0.6 + vwNoise2(gPl * 6.0 + 3.0) * 0.4;
        // patches of bare earth: a quarter of the outer band, three quarters of the inner one, ragged edges
        float wth = 0.7 - 0.32 * wv;
        float wa = smoothstep(wth - 0.05, wth + 0.05, wn) * (1.0 - smoothstep(0.3, 1.2, gFw)) + 0.5 * wv * smoothstep(0.3, 1.2, gFw);
        gCol = mix(gCol, ${cEarth} * (0.82 + 0.3 * gGrain + 0.1 * wn), wa * 0.92);
      }
      else if (gMat == ${MAT.FOREST}) {
        // under trees and scrub: moss and old leaves over earth, mottled finely rather than in blotches
        float lit = vwNoise2(gPl * 2.1 + 9.0) * 0.55 + vwNoise2(gPl * 9.0 + 2.0) * 0.45;
        gCol = mix(gCol, ${cEarth} * (0.72 + 0.25 * gGrain), smoothstep(0.42, 0.75, lit) * 0.38 * (1.0 - smoothstep(0.1, 0.6, gFw)) + 0.15 * smoothstep(0.1, 0.6, gFw));
      }
      else {
        // flowers: dots of colour over dark earth and leaves
        vec2 fq = gPl / 0.11;
        float fv = gndCells(fwidth(fq));
        vec2 fh = vwHash22(floor(fq));
        // beds are planted in drifts of one colour
        float drift = vwNoise2(gPl * 0.6 + 5.0);
        vec3 fc = drift < 0.4 ? vec3(0.5, 0.05, 0.07) : drift < 0.62 ? vec3(0.62, 0.42, 0.04) : vec3(0.55, 0.5, 0.56);
        float dot1 = smoothstep(0.4, 0.2, length(fract(fq) - 0.5 - (fh - 0.5) * 0.5)) * step(fh.x, 0.4);
        gCol = mix(gCol * 0.7, fc, 0.14 * (1.0 - fv));
        gCol = mix(gCol, fc, dot1 * fv);
      }
      gRough = 0.96;
      gPor = 0.3;
      gPud = 0.15;
      gSnowKeep = 1.3;
    } else if (gMat == ${MAT.GRAVEL} || gMat == ${MAT.SAND} || gMat == ${MAT.EARTH} || gMat == ${MAT.BALLAST}) {
      float coarse = gMat == ${MAT.BALLAST} ? 1.0 : gMat == ${MAT.GRAVEL} ? 0.6 : 0.3;
      gCol *= 1.0 + (gN1 - 0.5) * 0.2 + (gN2 - 0.5) * 0.2 * gMid;
      float sp = gFine > 0.0 ? vwNoise2(gPl * mix(110.0, 28.0, coarse)) : 0.5;
      gCol *= 1.0 + ((gGrain - 0.5) * 0.3 + (sp - 0.5) * mix(0.3, 0.7, coarse)) * gFine;
      // trodden and washed stretches
      float trod = smoothstep(0.45, 0.75, vwNoise2(gPl * 0.9 + 13.0));
      gCol *= 1.0 - 0.14 * trod * gMid;
      if (gMat == ${MAT.EARTH}) gCol = mix(gCol, ${cGravel} * 0.7, smoothstep(0.68, 0.74, vwNoise2(gPl * 0.37 + 51.0)) * 0.5);
      gRough = 0.97;
      gPor = 1.3;
      gPud = gMat == ${MAT.EARTH} ? 1.5 : 0.9;
      gSnowKeep = 1.1;
    } else if (gMat == ${MAT.WOOD}) {
      vec2 pc = gL / vec2(3.2, 0.14);
      vec2 f = fwidth(pc);
      vec2 q = vec2(pc.x + vwHash12(vec2(floor(pc.y), 3.0)), pc.y);
      float vis = gndCells(f);
      float h = mix(0.5, vwHash12(floor(q)), vis);
      gCol *= 0.82 + 0.36 * h;
      gCol *= 1.0 + (vwNoise2(gL * vec2(3.0, 90.0)) - 0.5) * 0.3 * gFine;
      gCol *= 1.0 - 0.6 * gndJoint(q, vec2(0.002, 0.04), f);
      gRough = 0.88;
      gPud = 0.0;
    } else if (gMat == ${MAT.METAL}) {
      vec2 pc = (gL.x * vec2(1.0, 1.0) + gL.y * vec2(1.0, -1.0)) / 0.045;
      vec2 f = fwidth(pc);
      float vis = gndCells(f);
      vec2 e = abs(fract(pc) - 0.5);
      float lug = smoothstep(0.2, 0.1, min(e.x * 3.0 + e.y, e.y * 3.0 + e.x)) * vis;
      gCol *= 0.85 + 0.5 * lug + (gN2 - 0.5) * 0.2;
      gCol = mix(gCol, vec3(0.19, 0.09, 0.04), smoothstep(0.55, 0.8, gN2) * 0.5);
      gRough = 0.5;
      gndMetal = 0.7;
      gPud = 0.0;
      gPor = 0.4;
    }

    gRough += gPh.rough;

    // ---- the wear of the years on everything paved: old grease, tide lines of dried puddles, gum
    bool gPaved = gMat <= ${MAT.CONCRETE} || gMat == ${MAT.PLAZA} || gMat == ${MAT.YARD};
    if (uGndWear > 0.5 && gPaved && gUp > 0.5) {
      bool gRd = gMat == ${MAT.ASPHALT};
      vec2 wp = vec2(0.812 * gPl.x + 0.583 * gPl.y, 0.812 * gPl.y - 0.583 * gPl.x);
      float w1 = vwNoise2(wp * 0.93 + 61.0);
      float w2 = 0.5;
      float w3 = 0.5;
      float wVis = 1.0 - smoothstep(0.2, 0.9, gFw);
      if (wVis > 0.0) {
        w2 = vwNoise2(wp * 3.1 + 12.0); // (without it the stains are round and read as shadows of nothing)
        if (uGndWear > 1.5) w3 = vwNoise2(gPl * 10.7 + 7.0);
      }
      float wf = w1 * 0.56 + w2 * 0.29 + w3 * 0.15;
      // thicker in some stretches of a street than in others; dry stains fade under the film of rain
      float wk = wVis * (uGndWear > 1.5 ? 1.0 : 0.75) * (0.5 + 0.5 * smoothstep(0.35, 0.65, gN1 * 0.65 + gN2 * 0.35)) * (1.0 - 0.6 * uWetness);
      float wt = 0.65 - 0.06 * gN2 + (gRd ? 0.03 : 0.0);
      float wEdge = (uGndWear > 1.5 ? 0.012 : 0.03) + 0.12 * gFw;
      // grease and spilt drinks: a dark core with ragged rims, half worn off inside
      float stain = smoothstep(wt - wEdge, wt + wEdge, wf);
      float worn = 0.62 + 0.38 * smoothstep(0.3, 0.62, w3 * 0.6 + w2 * 0.4);
      gCol *= 1.0 - (gMat == ${MAT.PLAZA} ? 0.17 : gRd ? 0.24 : gMat == ${MAT.PAVEMENT} || gMat == ${MAT.PAVERS} ? 0.26 : 0.34) * wk * stain * worn * vec3(0.94, 1.0, 1.06);
      // where a puddle dried: a fine dark rim, dust left inside
      float wd = 0.335 + 0.03 * gN2;
      float tide = smoothstep(wd + 0.02, wd - 0.03, wf);
      float rim = 1.0 - smoothstep(0.0, 0.011 + 0.1 * gFw, abs(wf - wd));
      gCol *= 1.0 + wk * (0.07 * tide - 0.13 * rim * (1.0 - smoothstep(0.03, 0.15, gFw)));
      gRough -= 0.12 * wk * stain;
      // chewing gum trodden flat: only where many people walk, a few to the square metre
      float gumFar = 1.0 - smoothstep(0.012, 0.035, gFw);
      if (uGndWear > 1.5 && gumFar > 0.0 && (gMat == ${MAT.SLABS} || gMat == ${MAT.PAVERS} || gMat == ${MAT.PAVEMENT})) {
        vec2 gq = gPl / 0.36;
        vec2 gh = vwHash22(floor(gq) + 19.0);
        float gd = length(fract(gq) - 0.5 - (gh - 0.5) * 0.8) * 0.36;
        float gr = 0.011 + 0.012 * fract(gh.x * 9.3);
        float gOn = step(fract(gh.y * 23.7), (gMat == ${MAT.PAVEMENT} ? 0.12 : 0.3) * smoothstep(0.25, 0.75, gN2));
        float gum = gOn * (1.0 - smoothstep(gr - 0.5 * gFw, gr + 0.5 * gFw + 0.003, gd)) * gumFar;
        gCol = mix(gCol, fract(gh.x * 5.1) < 0.75 ? gCol * 0.5 : gCol * 1.12 + 0.02, 0.75 * gum);
      }
    }

    // ---- rain: damp first in patches, then dark and glossy, water standing in the hollows
    float gW = uWetness;
    // grass and earth drink the rain: no film, no mirror; setts and slabs are polished by feet and wheels
    bool gSoft = gMat == ${MAT.GRASS} || gMat == ${MAT.FOREST} || gMat == ${MAT.FLOWERBED} || gMat == ${MAT.WORN};
    bool gBlocks = gMat == ${MAT.SETT} || gMat == ${MAT.PLAZA} || gMat == ${MAT.PAVERS} || gMat == ${MAT.SLABS} || gMat == ${MAT.FLAGS};
    // (a lawn seen along the ground is a little paler, never a mirror, and no more of one in the rain: 2.2 is SHEEN_WET of
    // patches.js, which the wet weather multiplies the sheen by; without this a wet lawn read as hoarfrost)
    if (gSoft) gndSheen = 0.35 / (1.0 + 2.2 * gW);
    if (gW > 0.002) {
      float damp = clamp(gW * 1.6 - (1.0 - gW) * (gN2 * 0.7 + gN1 * 0.3), 0.0, 1.0);
      float pn = vwNoise2(gPl * 0.27 + 71.0) * 0.6 + gN1 * 0.25 + gN2 * 0.15;
      float pth = mix(0.9, 0.67, gW) + (1.0 - gPud) * 0.12; // life.md §9.8: 5-15 % of pavements, 20-30 % of yards
      float pud = gUp * step(0.01, gPud) * smoothstep(pth, pth + 0.03, pn);
      gCol *= mix(1.0, mix(1.0, 0.64, clamp(gPor, 0.0, 1.0)) / (gPor > 1.0 ? gPor * 0.5 + 0.5 : 1.0), damp);
      // the film is never even: where water runs it lies smooth as glass and mirrors the fronts across the street, on
      // the grain between it is broken (docs/style/life.md 9.8)
      float sheet = gUp * damp * smoothstep(0.34, 0.6, pn) * smoothstep(0.35, 1.0, gW);
      gRough = mix(gRough, gSoft ? 0.85 : gBlocks ? 0.3 - 0.12 * sheet : mix(0.6, 0.27, clamp(gPor, 0.0, 1.0)) * (1.0 - 0.5 * sheet), damp);
      gTl *= 1.0 - 0.6 * sheet;
      gCol = mix(gCol, gCol * 0.6, pud);
      gRough = mix(gRough, 0.04, pud);
      gndSheen = mix(gndSheen, 1.0, pud);
      gTl *= 1.0 - pud;
      gndSky = mix((gSoft ? 0.12 : 0.55 + 0.06 * sheet) * damp, 1.0, pud); // above 0.62 the weather takes it for standing water
    }
    gndBare = gCol;
    // ---- snow: lies on what is not driven or trodden, grey slush where it is
    float gS = uSnow;
    if (gS > 0.002) {
      float sn = gUp * smoothstep(0.0, 0.3, gS * gSnowKeep * 1.7 - (gN2 * 0.6 + gGrain * 0.15 + gN1 * 0.25) * (1.0 - gS * 0.6));
      vec3 sc = mix(vec3(0.42, 0.4, 0.37), vec3(0.82, 0.85, 0.9), clamp(gSnowKeep * 0.9 - 0.2 + (gN2 - 0.5) * 0.3, 0.0, 1.0));
      gCol = mix(gCol, sc, sn);
      gRough = mix(gRough, 0.82, sn);
      gndSheen = mix(gndSheen, 1.0, sn);
      gTl *= 1.0 - sn;
    }
    diffuseColor.rgb = gCol;
    gndRough = gRough;
    vec2 tp = gDir * gTl.x + gAcr * gTl.y;
    gndTilt = vec2(tp.x, -tp.y) * gUp;
  }
}
`;

/**
 * The light of the sky on the ground of a street comes past the fronts, which send back the sun on their plaster: in
 * open shade grey stone is grey, not navy, and a third lighter (street.md 9.1: a roadway in open shade has about a
 * quarter of the light of the wall beside it). Only the ground: walls look at the street and have that light already
 * (`ambientGround`). Under cloud and at night, when the light is grey or warm, it changes next to nothing.
 */
export const SHADE = /* glsl */ `
#if defined( RE_IndirectDiffuse )
  {
    float gLum = dot(irradiance, vec3(0.2126, 0.7152, 0.0722));
    float gBlue = clamp((irradiance.b - irradiance.r) / max(gLum, 1e-4) * 4.0, 0.0, 1.0);
    irradiance = mix(irradiance, gLum * 1.3 * vec3(1.05, 1.0, 0.94), 0.85 * gBlue);
  }
#endif
`;

const SKY = /* glsl */ `
#ifndef USE_ENVMAP
  if (gndRough >= 0.0) {
    // no environment map in this world: the sky itself is mirrored by wet and polished ground
    vec3 gV = normalize(vViewPosition);
    float gNoV = clamp(dot(normal, gV), 0.0, 1.0);
    vec3 gRw = inverseTransformDirection(reflect(-gV, normal), viewMatrix);
    float gF = 0.04 + 0.96 * pow(1.0 - gNoV, 5.0);
    float gGl = (1.0 - gndRough) * (1.0 - gndRough);
    vec3 gSkyC = mix(uSkyHorizon, uSkyZenith, sqrt(clamp(gRw.y, 0.0, 1.0)));
    reflectedLight.indirectSpecular += gSkyC * gF * gGl * (0.35 + 0.65 * gndSky);
  }
#endif
`;

/**
 * The ground extension.
 * @param {{uniforms: Object, plazaGlsl?: string}} opts `uniforms`: `ctx.env.uniforms`; `plazaGlsl`: the city's
 *   `vec2 vwPlaza(vec2 planar, float footprint)` (see src/cities/spb/ground.js)
 * @returns {import('../../core/shader.js').MaterialExtension}
 */
export function groundExtension(opts) {
  const u = opts.uniforms;
  return {
    id: 'vw-ground',
    uniforms: { uWetness: u.uWetness, uSnow: u.uSnow, uSkyZenith: u.uSkyZenith, uSkyHorizon: u.uSkyHorizon, uGndWear: GROUND_WEAR, ...PHOTO_UNIFORMS },
    vertexHeader: /* glsl */ `
      attribute vec4 aGround;
      varying vec4 vGnd;`,
    vertex: { begin_vertex: 'vGnd = aGround;' },
    fragmentHeader: HEADER + (opts.plazaGlsl || NO_PLAZA),
    fragment: {
      color_fragment: COLOR,
      roughnessmap_fragment: { after: 'if (gndRough >= 0.0) roughnessFactor = gndRough;' },
      metalnessmap_fragment: { after: 'if (gndRough >= 0.0) metalnessFactor = gndMetal;' },
      normal_fragment_maps: {
        after: 'if (gndRough >= 0.0) normal = normalize(normal + (viewMatrix * vec4(gndTilt.x, 0.0, gndTilt.y, 0.0)).xyz);',
      },
      lights_fragment_maps: { before: SHADE },
      lights_fragment_end: { after: SKY },
    },
  };
}

/**
 * A ground material: lit, vertex-coloured, with the ground shader.
 * @param {string} name
 * @param {{uniforms: Object, plazaGlsl?: string}} opts as for `groundExtension`
 * @returns {MeshStandardMaterial}
 */
export function createGroundMaterial(name, opts) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 });
  m.name = name;
  extendMaterial(m, worldPosExt);
  extendMaterial(m, groundExtension(opts));
  return reliefMode(m, 'normal'); // on a hill the slope of the ground (nothing in a flat city)
}
