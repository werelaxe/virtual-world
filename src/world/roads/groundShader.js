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
 * Kinds that belong to other systems (embankment walls, deck sides, parapets, the bed) are left alone.
 * Names of the extension: attribute `aGround`, varying `vGnd`, fragment globals `gndRough`, `gndTilt`,
 * `gndMetal`, `gndBare`; another extension stacked on the same material may read them after `color_fragment`.
 */
import { MeshStandardMaterial } from 'three';
import { extendMaterial, worldPosExt } from '../../core/shader.js';
import { hexToRgb, PAVING_COLORS, ROAD_COLORS } from '../palette.js';
import { MAT } from './surfaces.js';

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
#include <vw_noise>
float gndRough = -1.0;
float gndMetal = 0.0;
vec2 gndTilt = vec2(0.0);
float gndSky = 0.0;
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
    float gGrain = gFine > 0.0 ? vwNoise2(gPl * 71.0) : 0.5;
    float gFiner = 1.0 - smoothstep(0.004, 0.014, gFw);
    float gGrit = gFiner > 0.0 ? vwNoise2(gPl * 173.0 + 5.0) : 0.5;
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
      gCol *= 1.0 + ((gN1 - 0.5) * 0.3 + (gN2 - 0.5) * 0.2 * gMid) * (gRoad ? 0.8 : 0.7) + (gMot - 0.5) * 0.13 * gMotV;
      gCol *= 1.0 + (gGrain - 0.5) * (gRoad ? 0.34 : 0.12) * gFine + (gGrit - 0.5) * (gRoad ? 0.4 : 0.16) * gFiner;
      // worn asphalt shows its aggregate: pale chips of granite in the black binder, seen only close up
      float gAgg = smoothstep(0.7, 0.78, gGrit) * gFiner * (gRoad ? 0.6 : 0.12);
      gCol = mix(gCol, gCol * 1.5 + 0.015, gAgg);
      // yards are patched wall to wall (street.md 9.4 D); the repairs of a street are decals (street.js, DECAL.PATCH),
      // laid clear of its painted lines
      float pm = 0.0;
      float pFresh = 0.0;
      if (gMat == ${MAT.YARD}) {
        vec2 pcs = vec2(6.0, 2.2);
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
        gCol = mix(gCol, pCol, pm * 0.85);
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
        vec2 cq = gPl / vec2(0.16, 0.13);
        vec2 cfw = fwidth(cq);
        cq.x += 0.5 * mod(floor(cq.y), 2.0);
        float cVis = gndCells(cfw);
        float cStone = smoothstep(0.5, 0.3, length(fract(cq) - 0.5)) * cVis + 0.6 * (1.0 - cVis);
        float cTone = mix(0.5, vwHash12(floor(cq)), cVis);
        float yCob = smoothstep(0.7, 0.75, vwNoise2(gPl * 0.09 + 23.0));
        yCol = mix(yCol, mix(${cEarth} * 0.6, ${cCobble} * (0.75 + 0.5 * cTone), cStone), yCob);
        gCol = mix(gCol, yCol, max(yEarth, yCob * 0.9));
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
      gCol *= 1.0 + (gGrain - 0.5) * 0.2 * gFine;
      vec2 e = fract(q) - 0.5;
      gTl = (gPav ? 0.05 : 0.3) * vis * vec2(e.y * e.y * e.y * 8.0, e.x * e.x * e.x * 8.0) + (gPav ? 0.0 : 0.08) * vis * (vec2(h, fract(h * 7.1)) - 0.5);
      gRough = gPav ? 0.9 : 0.74;
      gPor = gPav ? 1.0 : 1.25;
      gPud = 0.6;
    } else if (gMat == ${MAT.SLABS} || gMat == ${MAT.FLAGS} || gMat == ${MAT.CONCRETE} || gMat == ${MAT.KERB} || gMat == ${MAT.STEPS}) {
      vec2 sz = vec2(0.8, 0.5);
      vec2 jw = vec2(0.004, 0.004);
      float tone = 0.14;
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
      float sp = gFine > 0.0 ? vwNoise2(gPl * 97.0) : 0.5;
      gCol *= 1.0 + ((gGrain - 0.5) * 0.16 + (sp - 0.5) * 0.2) * gFine;
      gCol *= 1.0 + (gN1 - 0.5) * 0.12 + (gN2 - 0.5) * 0.1 * gMid;
      vec3 jc = gMat == ${MAT.FLAGS} ? mix(${cEarth} * 0.7, ${cMoss}, smoothstep(0.45, 0.6, gN2)) : gCol * 0.42;
      gCol = mix(gCol, jc, jt * (gMat == ${MAT.CONCRETE} || kb ? 0.9 : 0.75));
      if (gMat == ${MAT.FLAGS}) {
        // worn hollows hold dirt; the stone itself is uneven
        gCol *= 1.0 - 0.18 * smoothstep(0.55, 0.8, vwNoise2(gPl * 1.7 + 11.0)) * gMid;
        gTl = 0.1 * vis * (vec2(h, h2) - 0.5);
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
      gRough = gMat == ${MAT.CONCRETE} ? 0.93 : 0.8;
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

    // ---- rain: damp first in patches, then dark and glossy, water standing in the hollows
    float gW = uWetness;
    // grass and earth drink the rain: no film, no mirror; setts and slabs are polished by feet and wheels
    bool gSoft = gMat == ${MAT.GRASS} || gMat == ${MAT.FOREST} || gMat == ${MAT.FLOWERBED} || gMat == ${MAT.WORN};
    bool gBlocks = gMat == ${MAT.SETT} || gMat == ${MAT.PLAZA} || gMat == ${MAT.PAVERS} || gMat == ${MAT.SLABS} || gMat == ${MAT.FLAGS};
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
      gTl *= 1.0 - sn;
    }
    diffuseColor.rgb = gCol;
    gndRough = gRough;
    vec2 tp = gDir * gTl.x + gAcr * gTl.y;
    gndTilt = vec2(tp.x, -tp.y) * gUp;
  }
}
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
    uniforms: { uWetness: u.uWetness, uSnow: u.uSnow, uSkyZenith: u.uSkyZenith, uSkyHorizon: u.uSkyHorizon },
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
  return m;
}
