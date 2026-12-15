/**
 * Wet and snowy surfaces: one shader extension for any lit material (docs/style/life.md §9.7-§9.9).
 *
 * `WeatherSurfaces.apply(material, options)` stacks the extension `vw-weather` on a material of another system
 * without touching its file. What it adds depends on what the material already does:
 *
 * - **ground** (the material carries the ground shader `vw-ground`, which already darkens and glosses wet
 *   ground, stands puddles in the hollows, mirrors the sky and lays snow): only what is missing is added —
 *   gutter puddles along the kerbs (from the cover map), rings of drops on standing water, the houses across
 *   the street and their lit windows in the mirror instead of open sky, the streaks of the street lamps on
 *   wet asphalt, and the puddle switch. The snow of the ground shader is fed the "trodden" snow amount, so the
 *   roadway is cleared between snowfalls while lawns stay white;
 * - **anything else** (walls and roofs, and whatever other systems pass in: car roofs, tree crowns, parapets):
 *   snow on what faces up, growing in patches with the cover; rain darkening the walls in streaks; wet gloss on
 *   what faces up unless the material has its own wetness. On the roof shader `vw-roof` the snow also switches
 *   the metal's reflection off.
 *
 * Everything sits behind uniform tests, so a dry snowless day costs two comparisons per pixel.
 */
import { Color, Vector4 } from 'three';
import { extendMaterial, getExtensions, worldPosExt } from '../../core/shader.js';
import { MAX_LAMPS } from './particles.js';
import './cover.js'; // registers the vw_weather_cover chunk

/** Id of the extension on a material. */
export const WX_EXT_ID = 'vw-weather';
const GROUND_EXT_ID = 'vw-ground';
const ROOF_EXT_ID = 'vw-roof';

/* ------------------------------------------------------------------------------------------ ground mode */

const GROUND_HEADER = /* glsl */ `
uniform vec4 uWxState;   // x rain 0..1, y puddles on, z snow cover, w snow on trodden ground
uniform vec4 uWxSnow;    // x fresh snow on the roadway, y fresh snow on pavements, z thaw, all 0..1
uniform vec4 uWxLight;   // x lamps on wet ground 0..1, y share of lit windows, z houses in the mirror 0..1
uniform vec4 uWxLamps[${MAX_LAMPS}];
uniform vec3 uWxLampColor;
uniform vec3 uWxWall;    // what a house front sends back by day (linear)
uniform float uTime;
uniform float uWetness;
varying vec4 vGnd;
varying vec3 vVwWorldPos;
varying vec3 vVwWorldNormal;
#include <vw_noise>
#include <vw_weather_cover>
float wxPud = 0.0;

// Rings of drops on standing water: tilt of the normal (world x, z). rate: share of cells hit per cycle.
vec2 wxRings(vec2 p, float rate) {
  vec2 tilt = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    vec2 q = p * (3.1 + 1.2 * fk) + fk * 17.3;
    vec2 id = floor(q);
    vec2 f = fract(q) - 0.5;
    vec2 h = vwHash22(id + fk * 5.7);
    float t = uTime * (0.9 + 0.5 * h.x) + h.y * 7.0;
    float age = fract(t);
    vec2 hh = vwHash22(id + floor(t) * 0.37 + 3.1);
    vec2 d = f - (hh - 0.5) * 0.5;
    float r = length(d) + 1e-4;
    float ring = r - age * 0.45;
    float w = sin(ring * 42.0) * exp(-ring * ring * 380.0) * (1.0 - age) * (1.0 - age);
    tilt += step(hh.x, rate) * w * d / r;
  }
  return tilt;
}
`;

const GROUND_COLOR = /* glsl */ `
// ---- winter (street.md §9.10, life.md §9.9): the roadway black and wet between brown slush ridges, heaps
// along the kerb, white only for the first hours of a snowfall; pavements trodden grey with sanded streaks.
float wxRoadSnow = 0.0;
if (gndRough >= 0.0 && uWxState.z > 0.003 && vVwWorldNormal.y > 0.7) {
  float wxKind = floor(vGnd.x + 0.5);
  float wxMat = floor(vGnd.z + 0.5);
  vec2 wxPl = vec2(vVwWorldPos.x, -vVwWorldPos.z);
  // The axis of the street. The lay angle of the ground belongs to the rectangle family of the polygon and may
  // as well lie across the street, so the axis is read from the map: ground of the other kind (land seen from
  // the roadway, roadway seen from a pavement) lies to both sides, across the street. Doubled angles, so that
  // the two sides add up instead of cancelling.
  float wxAng = vGnd.w * (3.14159265 / 256.0);
  // how sure the axis is: at crossings and on squares the ground all around tells nothing, and lanes drawn
  // the wrong way would be worse than none
  float wxConf = 0.3;
  if (wxCoverValid(vVwWorldPos.xz) > 0.5 && (wxKind == 1.0 || wxMat < 6.5 || wxMat == 13.0)) {
    vec2 q = vVwWorldPos.xz;
    // what this pixel is, from its own kind (a sample of the map would blur across the kerb)
    float wxHere = wxKind == 1.0 ? 0.0 : 1.0;
    vec2 wxAx = vec2(0.0);
    float wxSum = 0.0;
    for (int k = 0; k < 4; k++) {
      float a = float(k) * 0.785398;
      vec2 d = vec2(cos(a), sin(a));
      // 6 m finds the near kerb, 14 m both sides of a roadway up to 28 m wide
      float l = abs(wxCoverSample(q + d * 6.0).g - wxHere) + abs(wxCoverSample(q - d * 6.0).g - wxHere)
              + 0.8 * (abs(wxCoverSample(q + d * 14.0).g - wxHere) + abs(wxCoverSample(q - d * 14.0).g - wxHere));
      wxAx += l * vec2(cos(2.0 * a), sin(2.0 * a));
      wxSum += l;
    }
    // world xz -> planar (east, north): the across angle a in xz is -a in the plane; along is a quarter turn on
    if (wxSum > 0.4) {
      // + 1e-5: on a refuge island every direction weighs the same, wxAx is exactly 0 and atan(0, 0) is NaN on fast math
      wxAng = -0.5 * atan(wxAx.y, wxAx.x + 1e-5) + 1.5707963;
      wxConf = smoothstep(0.15, 0.35, length(wxAx) / wxSum);
    }
  }
  vec2 wxDir = vec2(cos(wxAng), sin(wxAng));
  vec2 wxAcr = vec2(-wxDir.y, wxDir.x);
  float wxAl = dot(wxPl, wxDir);
  float wxAc = dot(wxPl, wxAcr);
  float wxFw = max(fwidth(wxAc), 1e-4);
  float wxCov = smoothstep(0.05, 0.5, uWxState.z);
  float wxN1 = vwNoise2(wxPl * 0.35 + 7.0);
  float wxN2 = vwNoise2(wxPl * 2.3 + 1.0);
  if (wxKind == 1.0) {
    // lanes of 3.5 m that wander a little; two wheel tracks in each, worn black and wet, slush between them
    float wxW = wxAc + (vwNoise2(vec2(wxAl * 0.025, 5.0)) - 0.5) * 1.4;
    float wxL = fract(wxW / 3.5);
    float wxTw = 0.11 + 0.5 * wxFw / 3.5;
    float wxT = max(1.0 - smoothstep(0.05, wxTw, abs(wxL - 0.27)), 1.0 - smoothstep(0.05, wxTw, abs(wxL - 0.73)));
    wxT = mix(0.5, mix(wxT, 0.5, smoothstep(0.1, 0.6, wxFw)), wxConf);
    float wxSl = (1.0 - wxT) * smoothstep(0.3, 0.62, wxN1 * 0.55 + wxN2 * 0.3 + vwNoise2(vec2(wxAl * 0.4, wxAc * 3.0)) * 0.15);
    // heaps of grey snow along the kerb, broken where cars park and people cross
    float wxHeap = 0.0;
    if (wxCoverValid(vVwWorldPos.xz) > 0.0) {
      vec2 q = vVwWorldPos.xz;
      float wxLand = max(max(wxCoverSample(q + vec2(1.1, 0.0)).g, wxCoverSample(q - vec2(1.1, 0.0)).g),
                         max(wxCoverSample(q + vec2(0.0, 1.1)).g, wxCoverSample(q - vec2(0.0, 1.1)).g));
      wxHeap = smoothstep(0.15, 0.55, wxLand) * smoothstep(0.38, 0.5, vwNoise2(vec2(wxAl * 0.12, 9.0)) * 0.7 + wxN2 * 0.3);
    }
    vec3 wxBlack = vec3(0.022, 0.024, 0.027);
    vec3 wxSlushC = vec3(0.15, 0.13, 0.105) * (0.8 + 0.45 * wxN2);
    vec3 wxHeapC = vec3(0.34, 0.33, 0.31) * (0.8 + 0.35 * wxN2);
    vec3 wxCol = mix(mix(wxBlack, wxSlushC, wxSl), wxHeapC, wxHeap);
    // fresh snow: the whole roadway white at night (uWxSnow.x near 1); by day under traffic (about 0.7) the wheel
    // tracks are black slush and only the strips between them stay white; below 0.3 white is left in patches
    float wxNew = smoothstep(0.0, 0.2, uWxSnow.x * 1.5 - 0.35 - wxT * 0.75 - wxN2 * 0.2);
    wxCol = mix(wxCol, vec3(0.78, 0.81, 0.86) * (0.94 + 0.08 * wxN2), wxNew);
    float wxSoft = max(max(wxSl, wxHeap), wxNew);
    diffuseColor.rgb = mix(diffuseColor.rgb, wxCol, wxCov);
    gndRough = mix(gndRough, mix(0.2, 0.8, wxSoft), wxCov);
    gndSky = mix(gndSky, 0.6 * (1.0 - wxSoft), wxCov);
    gndTilt *= 1.0 - wxCov;
    wxRoadSnow = wxCov;
  } else if (wxMat < 6.5 || wxMat == 13.0) {
    // pavements and squares: trodden paths along the way, grey, with streaks of sand
    float wxPath = smoothstep(0.4, 0.75, vwNoise2(vec2(wxAl * 0.05, wxAc * 0.5) + 13.0) * 0.75 + wxN2 * 0.25) * mix(0.4, 1.0, wxConf);
    float wxSand = smoothstep(0.62, 0.8, vwNoise2(vec2(wxAl * 0.08, wxAc * 0.9) + 41.0)) * wxPath;
    float wxTrod = wxCov * (1.0 - 0.8 * uWxSnow.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.26, 0.245) * (0.85 + 0.3 * wxN2), wxPath * wxTrod * 0.75);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.135, 0.08), wxSand * wxTrod * 0.6);
  }
}
if (gndRough >= 0.0 && uWetness > 0.002) {
  vec2 wxP = vVwWorldPos.xz;
  float wxUp = step(0.7, vVwWorldNormal.y);
  // the standing water the ground shader made itself
  float wxTheirs = wxUp * smoothstep(0.62, 0.95, gndSky);
  if (uWxState.y < 0.5) {
    // puddles are switched off: take that water back out, the wet film stays
    diffuseColor.rgb /= mix(1.0, 0.6, wxTheirs);
    gndRough = max(gndRough, 0.27 * wxTheirs);
    gndSky = min(gndSky, 0.55);
  } else {
    float wxGut = 0.0;
    float wxOk = wxCoverValid(wxP);
    if (wxUp > 0.5 && floor(vGnd.x + 0.5) == 1.0 && wxOk > 0.0) {
      // the roadway within a metre of raised ground: the gutter, where the water runs and stands (§9.8: 0.3-0.8
      // wide, broken at the gratings). The share of land on a circle of 0.85 m: 0.46 at the kerb, 0.39 at 0.3 m
      // out, 0.11 at 0.8 m; eight taps also smooth away the 1 m steps of the map.
      float wxL = 0.0;
      for (int k = 0; k < 8; k++) {
        float a = float(k) * 0.785398 + 0.39;
        wxL += wxCoverSample(wxP + vec2(cos(a), sin(a)) * 0.85).g;
      }
      wxL *= 0.125;
      float wxN = vwNoise2(wxP * 0.31 + 31.0) * 0.75 + vwNoise2(wxP * 1.9 + 3.0) * 0.25;
      float wxGap = smoothstep(0.6, 0.68, vwNoise2(wxP * 0.07 + 57.0));
      float wxTh = 0.24 + 0.45 * (1.0 - uWetness) + (wxN - 0.5) * 0.32 + wxGap;
      wxGut = wxOk * (1.0 - wxRoadSnow) * smoothstep(0.0, 0.05, wxL - wxTh) * step(0.02, wxL);
    }
    diffuseColor.rgb *= mix(1.0, 0.6, wxGut * (1.0 - wxTheirs));
    gndRough = mix(gndRough, 0.04, wxGut);
    gndTilt *= 1.0 - wxGut;
    gndSky = max(gndSky, wxGut);
    wxPud = max(wxTheirs, wxGut);
    if (uWxState.x > 0.02 && wxPud > 0.02) {
      vec2 wxFw = fwidth(wxP);
      float wxNear = 1.0 - smoothstep(0.015, 0.07, max(wxFw.x, wxFw.y));
      if (wxNear > 0.0) gndTilt += wxRings(wxP, 0.25 + 0.75 * uWxState.x) * (wxPud * wxNear * (0.22 + 0.3 * uWxState.x));
      // further away the rings are smaller than a pixel: the water only looks ruffled
      gndRough = max(gndRough, 0.11 * wxPud * (1.0 - wxNear) * uWxState.x);
    }
  }
}
`;

const GROUND_LIGHTS = /* glsl */ `
if (gndRough >= 0.0 && uWetness > 0.01 && vVwWorldNormal.y > 0.7) {
  float wxG = (1.0 - gndRough) * (1.0 - gndRough);
  if (wxG > 0.1) {
    vec3 wxV = normalize(cameraPosition - vVwWorldPos);
    vec3 wxN = normalize(vec3(gndTilt.x, 1.0, gndTilt.y));
    float wxF = 0.04 + 0.96 * pow(1.0 - clamp(dot(wxN, wxV), 0.0, 1.0), 5.0);
    vec3 wxR = reflect(-wxV, wxN);
    float wxRh = max(length(wxR.xz), 1e-4);

    // ---- the houses across the street stand in the mirror instead of the sky
    if (uWxLight.z > 0.0 && wxR.y > 0.02) {
      float wxOk = wxCoverValid(vVwWorldPos.xz);
      if (wxOk > 0.0) {
        vec2 wxDir = wxR.xz / wxRh;
        float wxSlope = wxR.y / wxRh;
        // march the reflected ray over the height map; the first house it meets, softly (a ray that only
        // grazes a cornice or a corner half sees it), so that the mirror image has no hard outline
        float wxHit = -1.0;
        float wxSeen = 0.0;
        float wxT = 1.5;
        for (int i = 0; i < 6; i++) {
          float wxH = wxCoverHeight(wxCoverSample(vVwWorldPos.xz + wxDir * wxT));
          float wxIn = smoothstep(-0.6, 1.4 + 0.08 * wxT, wxH - vVwWorldPos.y - max(wxSlope * wxT + 0.6, 2.5));
          if (wxHit < 0.0 && wxIn > 0.5) wxHit = wxT;
          wxSeen = max(wxSeen, wxIn * (1.0 - smoothstep(30.0, 37.0, wxT)));
          wxT *= 1.9;
        }
        if (wxHit < 0.0 && wxSeen > 0.0) wxHit = 3.0;
        if (wxSeen > 0.0) {
          float wxY = wxSlope * wxHit;
          vec2 wxQ = vVwWorldPos.xz + wxDir * wxHit;
          // windows: bays of 1.7 m, storeys of 3.3 m; a stable share of them is lit
          vec3 wxC = vec3(wxQ / 1.7, wxY / 3.3);
          vec3 wxI = floor(wxC);
          vec3 wxJ = fract(wxC) - 0.5;
          // on a rough wet surface a window smears into a vertical streak (§9.8); a puddle shows it sharp
          float wxRows = mix(1.0 - smoothstep(0.22, 0.34, abs(wxJ.z)), 0.5, smoothstep(0.08, 0.3, gndRough));
          float wxWin = (1.0 - smoothstep(0.2, 0.42, max(abs(wxJ.x), abs(wxJ.y)))) * wxRows;
          float wxLit = step(vwHash13(wxI + 11.0), uWxLight.y);
          float wxSharp = smoothstep(0.4, 0.85, wxG);
          float wxGlow = mix(uWxLight.y * 0.22, wxLit * wxWin, wxSharp);
          vec3 wxTone = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.85, 0.6), vwHash13(wxI + 3.0));
          vec3 wxRefl = uWxWall + wxTone * (wxGlow * 0.9);
          float wxOcc = wxOk * uWxLight.z * wxSeen * mix(0.55, 1.0, wxSharp);
          reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, wxRefl * (wxF * wxG * (0.35 + 0.65 * gndSky)), wxOcc);
        }
      }
    }

    // ---- street lamps: each one drawn out into a streak towards the eye
    if (uWxLight.x > 0.003) {
      float wxEye = max(cameraPosition.y - vVwWorldPos.y, 0.3);
      vec2 wxDP = vVwWorldPos.xz - cameraPosition.xz;
      float wxLP = length(wxDP) + 1e-3;
      float wxElP = atan(wxEye, wxLP);
      float wxSAz = 0.012 + 0.11 * gndRough;
      float wxSEl = 0.03 + 0.55 * gndRough;
      float wxSum = 0.0;
      for (int i = 0; i < ${MAX_LAMPS}; i++) {
        vec4 wxLm = uWxLamps[i];
        if (wxLm.w > 0.002) {
          float wxHL = max(wxLm.y - vVwWorldPos.y, 0.5);
          vec2 wxDL = wxLm.xz - cameraPosition.xz;
          float wxLL = length(wxDL) + 1e-3;
          // the mirror image of the lamp lies on the ground between the eye and the lamp
          float wxElQ = atan(wxEye, wxLL * wxEye / (wxEye + wxHL));
          float wxAz = (wxDP.x * wxDL.y - wxDP.y * wxDL.x) / (wxLP * wxLL);
          float wxDEl = wxElP - wxElQ;
          float wxS = wxSEl * (wxDEl > 0.0 ? 2.2 : 1.0);
          wxSum += wxLm.w * step(0.0, dot(wxDP, wxDL)) * exp(-wxAz * wxAz / (wxSAz * wxSAz) - wxDEl * wxDEl / (wxS * wxS));
        }
      }
      reflectedLight.directSpecular += uWxLampColor * (wxSum * uWxLight.x * wxF * (5.0 * wxG * wxG + 0.6 * wxG));
    }
  }
}
`;

/* ----------------------------------------------------------------------------------------- generic mode */

const GENERIC_HEADER = /* glsl */ `
uniform vec4 uWxState;   // x rain 0..1, y puddles on, z snow cover, w snow on trodden ground
uniform float uWetness;
varying vec3 vVwWorldPos;
varying vec3 vVwWorldNormal;
#include <vw_noise>
float wxSnowAmt = 0.0;
float wxWetAmt = 0.0;
`;

const f = (x) => Number(x).toFixed(3);

/**
 * The code of the generic variant.
 * @param {{snow: boolean, keep: number, up: number, wetUp: boolean, wetWall: boolean, roof: boolean, standard: boolean}} v
 */
function genericExtension(v) {
  const up0 = f(Math.max(0.05, v.up - 0.15));
  const up1 = f(Math.min(0.99, v.up + 0.15));
  let color = /* glsl */ `
{
  float wxNy = normalize(vVwWorldNormal).y;
  float wxUp = smoothstep(${up0}, ${up1}, wxNy);`;
  // rails, ladders and aerials of the roofscape are cut-out cards: nothing lies on them
  if (v.roof) color += /* glsl */ `
  if (roofOn && roofCode > 75.5) wxUp = 0.0;`;
  if (v.snow) color += /* glsl */ `
  float wxCover = uWxState.z * ${f(v.keep)};
  if (wxCover > 0.003 && wxUp > 0.0) {
    vec2 wxP = vVwWorldPos.xz;
    float wxN = vwNoise2(wxP * 0.31 + 5.0) * 0.55 + vwNoise2(wxP * 2.7) * 0.3 + vwNoise2(wxP * 11.0) * 0.15;
    wxSnowAmt = wxUp * smoothstep(0.0, 0.22, min(wxCover, 1.0) * 1.5 - wxN * (1.0 - 0.75 * min(wxCover, 1.0)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.83, 0.88) * (0.95 + 0.07 * wxN), wxSnowAmt);
  }`;
  if (v.wetUp || v.wetWall) {
    color += /* glsl */ `
  if (uWetness > 0.003) {`;
    if (v.wetWall) color += /* glsl */ `
    // rain runs down a wall in streaks and soaks the plaster
    float wxWall = 1.0 - smoothstep(0.15, 0.5, abs(wxNy));
    float wxStreak = vwNoise2(vec2(dot(vVwWorldPos.xz, vec2(0.83, 0.56)) * 1.4, vVwWorldPos.y * 0.09 + 3.0));
    float wxSoak = uWetness * wxWall * (0.07 + 0.17 * wxStreak)${v.roof ? ' * (roofOn ? 0.0 : 1.0)' : ''};
    diffuseColor.rgb *= 1.0 - wxSoak;`;
    if (v.wetUp) color += /* glsl */ `
    wxWetAmt = uWetness * wxUp * (1.0 - wxSnowAmt)${v.roof ? ' * (roofOn ? 0.0 : 1.0)' : ''};
    diffuseColor.rgb *= 1.0 - 0.3 * wxWetAmt;`;
    color += /* glsl */ `
  }`;
  }
  if (v.roof && v.snow) color += /* glsl */ `
  if (roofOn && wxSnowAmt > 0.0) {
    // snow hides the metal: no mirror, no seams
    roofEnv *= 1.0 - wxSnowAmt;
    roofDiff = mix(roofDiff, 1.0, wxSnowAmt);
    roofF0 = mix(roofF0, vec3(0.04), wxSnowAmt);
    roofBump *= 1.0 - wxSnowAmt;
    roofRough = mix(roofRough, 0.9, wxSnowAmt);
  }`;
  color += '\n}';

  const fragment = { color_fragment: color };
  if (v.standard) {
    fragment.roughnessmap_fragment = {
      after: 'roughnessFactor = mix(mix(roughnessFactor, min(roughnessFactor, 0.38), wxWetAmt), 0.9, wxSnowAmt);',
    };
    fragment.metalnessmap_fragment = { after: 'metalnessFactor *= 1.0 - wxSnowAmt;' };
  }
  return { id: WX_EXT_ID, fragmentHeader: GENERIC_HEADER, fragment };
}

/**
 * @typedef {Object} SurfaceOptions
 * @property {boolean} [snow] snow lies on what faces up (default true)
 * @property {number} [snowKeep] how readily it stays, as a factor on the cover: 1 undisturbed (roofs, crowns,
 *   parked cars), below 1 where it is brushed or shaken off (default 1)
 * @property {number} [up] `normal.y` from which a surface counts as facing up (default 0.6; a roof steeper
 *   than about 45 degrees sheds its snow)
 * @property {boolean|'auto'} [wet] wet darkening and gloss on what faces up. `'auto'` (default): only when no
 *   other extension of the material reads `uWetness`
 * @property {boolean} [walls] rain streaks on vertical surfaces (default true)
 */

export class WeatherSurfaces {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {{cover: import('./cover.js').CoverMap, lamps: Vector4[], lampColor: Color, snowGround?: {value: number}}} parts
   */
  constructor(ctx, parts) {
    this.ctx = ctx;
    const eu = ctx.env.uniforms;
    /** x rain, y puddles on, z snow cover, w snow on trodden ground. */
    this.state = new Vector4(0, 1, 0, 0);
    /** x lamps on wet ground, y lit windows, z houses in the mirror. */
    this.light = new Vector4(0, 0, 1, 0);
    /** x fresh snow on the roadway, y fresh snow on pavements, z thaw. */
    this.snow = new Vector4(0, 0, 0, 0);
    this.wall = new Color(0.1, 0.1, 0.1);
    this.lampColor = new Color(0, 0, 0);
    /** Snow on trodden ground, for the ground shader's own snow. */
    this.snowGround = parts.snowGround || { value: 0 };
    this.uniforms = {
      uWxState: { value: this.state },
      uWxLight: { value: this.light },
      uWxSnow: { value: this.snow },
      uWxLamps: { value: parts.lamps },
      uWxLampColor: { value: this.lampColor },
      uWxWall: { value: this.wall },
      uWxCover: parts.cover.uniforms.uWxCover,
      uWxCoverInfo: parts.cover.uniforms.uWxCoverInfo,
      uTime: eu.uTime,
      uWetness: eu.uWetness,
    };
    this._lampBase = parts.lampColor;
    /** material -> { options, key, stack } */
    this._applied = new Map();
    /** materials of `ctx.world.tiles.materials` that were extended, by name */
    this._tiles = new Map();
    this._variants = new Map();
    this._rebound = new Map();
    this._visit = (o) => {
      const m = o.material;
      if (!m) return;
      if (Array.isArray(m)) for (let i = 0; i < m.length; i++) this._mark(m[i]);
      else this._mark(m);
    };
  }

  /**
   * Stack the weather on a lit material (Standard, Physical, Lambert, Phong). Safe to call again: the
   * extension is replaced, not doubled. Works for instanced and batched meshes.
   * @template {import('three').Material} T
   * @param {T} material
   * @param {SurfaceOptions} [options]
   * @returns {T} the same material
   */
  apply(material, options = {}) {
    if (!material || material.isShaderMaterial || material.isMeshBasicMaterial) return material;
    const exts = getExtensions(material);
    const others = exts.filter((e) => e.id !== WX_EXT_ID);
    const ground = others.find((e) => e.id === GROUND_EXT_ID);
    const roof = others.some((e) => e.id === ROOF_EXT_ID);
    let ext;
    let key;
    if (ground) {
      key = 'ground';
      ext = this._variants.get(key);
      if (!ext) {
        ext = {
          id: WX_EXT_ID,
          fragmentHeader: GROUND_HEADER,
          fragment: { color_fragment: GROUND_COLOR, lights_fragment_end: { after: GROUND_LIGHTS } },
        };
        this._variants.set(key, ext);
      }
      // The ground shader's snow reads the shared uSnow; give it the snow of trodden ground instead.
      const shared = this.ctx.env.uniforms.uSnow;
      if (ground.uniforms && ground.uniforms.uSnow === shared) {
        this._rebound.set(material, ground);
        extendMaterial(material, { ...ground, uniforms: { ...ground.uniforms, uSnow: this.snowGround } });
      }
    } else {
      const ownWet = others.some((e) => e.id !== ROOF_EXT_ID && e.uniforms && 'uWetness' in e.uniforms);
      const v = {
        snow: options.snow !== false,
        keep: options.snowKeep !== undefined ? options.snowKeep : 1,
        up: options.up !== undefined ? options.up : 0.6,
        wetUp: options.wet === true || ((options.wet === undefined || options.wet === 'auto') && !ownWet),
        wetWall: options.walls !== false && !(ownWet && options.walls === undefined),
        roof,
        standard: !!material.isMeshStandardMaterial,
      };
      key = `g|${v.snow ? 1 : 0}|${f(v.keep)}|${f(v.up)}|${v.wetUp ? 1 : 0}|${v.wetWall ? 1 : 0}|${v.roof ? 1 : 0}|${v.standard ? 1 : 0}`;
      ext = this._variants.get(key);
      if (!ext) {
        ext = genericExtension(v);
        this._variants.set(key, ext);
      }
      if (!others.some((e) => e.id === worldPosExt.id)) extendMaterial(material, worldPosExt);
    }
    extendMaterial(material, { ...ext, uniforms: this.uniforms });
    this._applied.set(material, { options, key, stack: this._stackKey(material) });
    return material;
  }

  /** True when `apply` has been called for the material (and it has not been disposed of since). */
  has(material) {
    return this._applied.has(material);
  }

  /**
   * Keep the shared tile materials extended: called now and then, it notices a material that was replaced
   * (`tiles.setMaterial`) or whose extensions changed, and applies the weather to it.
   */
  track() {
    const tiles = this.ctx.world && this.ctx.world.tiles;
    const mats = tiles && tiles.materials;
    if (mats) {
      for (const name of ['land', 'bridge', 'building']) {
        const m = mats[name];
        if (!m) continue;
        const rec = this._applied.get(m);
        if (!rec || rec.stack !== this._stackKey(m)) this.apply(m, rec ? rec.options : {});
        this._tiles.set(name, m);
      }
    }
    // Materials that asked for the weather by a mark: `material.userData.weather = true` or `= { ...options }`
    // (for systems that initialise before this one and so cannot call `ctx.world.weather.apply` themselves).
    const scene = this.ctx.scene;
    if (scene && typeof scene.traverse === 'function') {
      scene.traverse(this._visit);
    }
  }

  /** Apply the weather to a marked material that has not got it yet. */
  _mark(material) {
    if (!material || !material.userData) return;
    const want = material.userData.weather;
    if (!want) return;
    const rec = this._applied.get(material);
    if (rec && rec.stack === this._stackKey(material)) return;
    this.apply(material, want === true ? {} : want);
  }

  /**
   * @param {Object} v
   * @param {number} v.rain @param {boolean} v.puddles @param {number} v.snowCover @param {number} v.snowGround
   * @param {number} v.lamps 0..1 @param {number} v.windows share of lit windows @param {boolean} v.reflections
   * @param {number} [v.roadSnow] fresh snow on the roadway 0..1 @param {number} [v.paveSnow] on pavements
   * @param {number} [v.thaw] 0..1
   */
  update(v) {
    this.state.set(v.rain, v.puddles ? 1 : 0, v.snowCover, v.snowGround);
    this.snow.set(v.roadSnow || 0, v.paveSnow || 0, v.thaw || 0, 0);
    this.snowGround.value = v.snowGround;
    this.light.set(v.reflections ? v.lamps : 0, v.windows, v.reflections ? 1 : 0, 0);
    this.lampColor.copy(this._lampBase);
    // A plastered front in the shade: a third of what an upward white surface gets, and never quite black.
    const a = this.ctx.env.ambientSky;
    this.wall.setRGB(a.r * 0.3 + 0.004, a.g * 0.29 + 0.004, a.b * 0.27 + 0.004);
  }

  /** A string that changes when the extensions of other systems on a material change. */
  _stackKey(material) {
    let s = '';
    for (const e of getExtensions(material)) {
      if (e.id === WX_EXT_ID) continue;
      s += e.id + (e.uniforms && e.uniforms.uSnow === this.snowGround ? '*' : '') + ',';
    }
    return s;
  }

  dispose() {
    // Hand the ground shader its own snow uniform back; our extension stays inert (all uniforms at rest).
    for (const [material, ground] of this._rebound) {
      const now = getExtensions(material).find((e) => e.id === GROUND_EXT_ID);
      if (now && now.uniforms && now.uniforms.uSnow === this.snowGround) extendMaterial(material, ground);
    }
    this._rebound.clear();
    this.state.set(0, 1, 0, 0);
    this.light.set(0, 0, 0, 0);
    this.snow.set(0, 0, 0, 0);
    this._applied.clear();
    this._tiles.clear();
  }
}

