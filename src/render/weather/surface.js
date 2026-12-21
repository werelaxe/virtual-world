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

// 1 where the map shows ground of the other kind at a world point. From the roadway (road true): raised land, a
// pavement or a house. From a pavement: the roadway or water, or a wall rising above y. Unknown cells: nothing.
float wxOther(vec2 xz, float y, bool road) {
  vec4 c = wxCoverSample(xz);
  float o = road ? c.g : max(1.0 - c.g, smoothstep(1.0, 2.5, wxCoverHeight(c) - y));
  return o * smoothstep(0.2, 0.45, c.a);
}

// Footprints of one grid (pavements in snow): p planar metres in the grid's own frame, cell its size, dens the
// share of cells with a print, way the direction of walking in that frame, spread the scatter of the turn.
// Returns how deep the print is at p, 0..1. A print 0.26 x 0.11 m always fits its cell (no cut edges).
float wxPrintGrid(vec2 p, float cell, float seed, float dens, float way, float spread) {
  vec2 q = p / cell;
  vec2 h = vwHash22(floor(q) + seed);
  float h3 = fract(h.x * 13.7 + h.y * 7.3);
  if (h3 > dens) return 0.0;
  float sc = 0.85 + 0.25 * fract(h.y * 5.17);
  vec2 o = (fract(q) - 0.5 - (h - 0.5) * 0.24) * cell;
  float a = way + (h.x - 0.5) * spread;
  float c = cos(a);
  float s = sin(a);
  vec2 r = vec2(c * o.x + s * o.y, -s * o.x + c * o.y) / (vec2(0.13, 0.055) * sc);
  return (0.45 + 0.55 * fract(h3 * 31.1)) * (1.0 - smoothstep(0.4, 1.0, dot(r, r)));
}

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
  // The frame of the street. Lanes and trodden paths are laid along one of the two axes of the polygon's lay
  // family (vGnd.w, the same over the whole polygon), never along an angle estimated per pixel: the patterns are
  // read at world coordinates of up to kilometres, and there the smallest wobble of a per-pixel angle swings the
  // noise by metres and draws contour lines. The map only says which of the two axes the street runs along and
  // how sure that is.
  float wxLay = vGnd.w * (3.14159265 / 256.0);
  float wxSide = 0.0;   // 1: the street runs across the lay axis
  // how well the frame fits the street: at crossings and on squares the ground all around tells nothing, and a
  // street at a slant to its polygon's axes gets no lanes at all, since lanes drawn the wrong way would be worse
  float wxConf = 0.3;   // roadway lanes
  float wxConfP = 0.3;  // pavement paths (soft, so a looser fit will do)
  if (wxCoverValid(vVwWorldPos.xz) > 0.5 && (wxKind == 1.0 || wxMat < 6.5 || wxMat == 13.0)) {
    // Look along both axes for ground of the other kind (land seen from the roadway; roadway, water or a wall
    // seen from a pavement): along the street it stays away, across it comes at once. A street at a slant to
    // the axes, a crossing or a square finds it along both, or along neither, and gets no frame.
    vec2 q = vVwWorldPos.xz;
    bool wxRd = wxKind == 1.0;
    float wxY = vVwWorldPos.y;
    vec2 wxD0 = vec2(cos(wxLay), -sin(wxLay)); // the lay axis in world xz
    vec2 wxD1 = vec2(-wxD0.y, wxD0.x);         // the other axis
    // 6 m finds the near kerb, 14 m and 24 m both sides of a roadway up to 28 m wide and a slant of the street
    float wxL0 = wxOther(q + wxD0 * 6.0, wxY, wxRd) + wxOther(q - wxD0 * 6.0, wxY, wxRd)
               + 0.8 * (wxOther(q + wxD0 * 14.0, wxY, wxRd) + wxOther(q - wxD0 * 14.0, wxY, wxRd))
               + 0.6 * (wxOther(q + wxD0 * 24.0, wxY, wxRd) + wxOther(q - wxD0 * 24.0, wxY, wxRd));
    float wxL1 = wxOther(q + wxD1 * 6.0, wxY, wxRd) + wxOther(q - wxD1 * 6.0, wxY, wxRd)
               + 0.8 * (wxOther(q + wxD1 * 14.0, wxY, wxRd) + wxOther(q - wxD1 * 14.0, wxY, wxRd))
               + 0.6 * (wxOther(q + wxD1 * 24.0, wxY, wxRd) + wxOther(q - wxD1 * 24.0, wxY, wxRd));
    float wxHi = max(wxL0, wxL1);
    float wxRatio = min(wxL0, wxL1) / max(wxHi, 1e-3);
    // the street runs along the axis that stays clear (the side flips where both are equal, and there both
    // confidences below are 0, so the flip is never seen)
    wxSide = step(wxL1 + 1e-3, wxL0);
    wxConf = smoothstep(0.6, 1.4, wxHi) * (1.0 - smoothstep(0.1, 0.35, wxRatio));
    wxConfP = smoothstep(0.5, 1.2, wxHi) * (1.0 - smoothstep(0.2, 0.6, wxRatio));
  }
  // Two polygons whose lay axes are a quarter turn apart give the same frame (taken modulo a half turn), so a
  // street made of both shows no seam. Polygons whose axes differ by a degree do not agree that way: lanes would
  // jump where they meet, which is mostly at the tile edges, so the lanes and the directed noise of the pavements
  // fade out for a few metres there (the trodden way itself is read from the map and runs on).
  float wxAng = wxLay + 1.5707963 * wxSide;
  if (wxAng >= 3.1415926) wxAng -= 3.1415926;
  vec2 wxTq = abs(mod(vVwWorldPos.xz, VW_TILE) - 0.5 * VW_TILE);
  float wxTile = smoothstep(1.0, 7.0, 0.5 * VW_TILE - max(wxTq.x, wxTq.y));
  wxConf *= wxTile;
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
    // the streaky part of the slush follows the lanes only where they are sure (where the side flips it is 0)
    float wxStk = wxConf > 0.01 ? (vwNoise2(vec2(wxAl * 0.4, wxAc * 3.0)) - 0.5) * wxConf + 0.5 : 0.5;
    float wxSl = (1.0 - wxT) * smoothstep(0.3, 0.62, wxN1 * 0.55 + wxN2 * 0.3 + wxStk * 0.15);
    // heaps of grey snow along the kerb, broken where cars park and people cross (round breaks of some
    // metres: the band is a metre wide, so it needs no direction)
    float wxHeap = 0.0;
    if (wxCoverValid(vVwWorldPos.xz) > 0.0) {
      vec2 q = vVwWorldPos.xz;
      float wxLand = max(max(wxCoverSample(q + vec2(1.1, 0.0)).g, wxCoverSample(q - vec2(1.1, 0.0)).g),
                         max(wxCoverSample(q + vec2(0.0, 1.1)).g, wxCoverSample(q - vec2(0.0, 1.1)).g));
      wxHeap = smoothstep(0.15, 0.55, wxLand) * smoothstep(0.38, 0.5, vwNoise2(wxPl * 0.12 + 9.0) * 0.7 + wxN2 * 0.3);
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
    // pavements and squares: trodden paths along the way, grey, with streaks of sand. Where the frame does not
    // fit (squares, crossings, a pavement at a slant to its polygon) the paths wander without a direction.
    float wxK = wxConfP;
    float wxKn = wxConfP * wxTile;
    float wxPa = 0.5;
    float wxSa = 0.5;
    if (wxKn > 0.01) {
      wxPa = vwNoise2(vec2(wxAl * 0.05, wxAc * 0.5) + 13.0);
      wxSa = vwNoise2(vec2(wxAl * 0.08, wxAc * 0.9) + 41.0);
    }
    float wxPi = 0.5;
    float wxSi = 0.5;
    if (wxKn < 0.99) {
      wxPi = vwNoise2(wxPl * 0.17 + 13.0);
      wxSi = vwNoise2(wxPl * 0.3 + 41.0);
    }
    // the mix of two unrelated noises is flatter than either: give it its contrast back
    float wxGain = inversesqrt(wxKn * wxKn + (1.0 - wxKn) * (1.0 - wxKn));
    float wxPn = 0.5 + (mix(wxPi, wxPa, wxKn) - 0.5) * wxGain;
    float wxSn = 0.5 + (mix(wxSi, wxSa, wxKn) - 0.5) * wxGain;
    float wxPath = smoothstep(0.4, 0.75, wxPn * 0.75 + wxN2 * 0.25) * mix(0.6, 1.0, wxKn);
    // The trodden way down the middle of a pavement (street.md §9.10): a metre or more clear of the kerb and of
    // the house fronts, which keep a white rim of snow nobody walks on. Read across the street from the map:
    // the roadway (or water) on one side, a wall on the other.
    if (wxK > 0.05 && wxCoverValid(vVwWorldPos.xz) > 0.5) {
      vec2 q = vVwWorldPos.xz;
      vec2 wxX = vec2(wxAcr.x, -wxAcr.y); // across, in world xz
      float wxY = vVwWorldPos.y;
      float wxE1 = max(wxOther(q + wxX * 1.15, wxY, false), wxOther(q - wxX * 1.15, wxY, false));
      float wxE0 = max(wxOther(q + wxX * 0.5, wxY, false), wxOther(q - wxX * 0.5, wxY, false));
      float wxWay = (1.0 - wxE1) * smoothstep(0.25, 0.5, wxPn * 0.4 + wxN1 * 0.3 + 0.3);
      wxPath = mix(wxPath, max(wxPath * 0.5, wxWay) * (1.0 - 0.85 * wxE0), wxK);
    }
    float wxSand = smoothstep(0.62, 0.8, wxSn) * wxPath;
    float wxTrod = wxCov * (1.0 - 0.8 * uWxSnow.y);
    float wxTr = wxPath * wxTrod;
    // Footprints, seen from close by: two scattered grids of prints, turned against each other so that no row
    // shows; along the way where it is sure, any way where not. Many and overlapping in the trodden way, single
    // prints in the white snow beside it; further away they fade into the mean they make. The grids are laid on
    // the lay axis itself, so they never jump where the way turns a quarter.
    float wxLc = cos(wxLay);
    float wxLs = sin(wxLay);
    vec2 wxF1 = vec2(dot(wxPl, vec2(wxLc, wxLs)), dot(wxPl, vec2(-wxLs, wxLc)));
    vec2 wxFw2 = fwidth(wxF1);
    float wxNear = 1.0 - smoothstep(0.05, 0.16, max(wxFw2.x, wxFw2.y));
    float wxPrint = 0.0;
    float wxStep = 0.5;
    if (wxNear > 0.0) {
      float wxWay = 1.5707963 * wxSide;
      float wxSpread = mix(3.14159, 0.6, wxK);
      float wxDens = 0.08 + 0.45 * smoothstep(0.05, 0.6, wxPath);
      // (square cells, the second grid shifted by half a cell: a quarter turn of the frame maps each grid onto itself)
      vec2 wxF2 = vec2(0.825 * wxF1.x - 0.565 * wxF1.y, 0.565 * wxF1.x + 0.825 * wxF1.y) + 0.22;
      wxPrint = max(wxPrintGrid(wxF1, 0.5, 19.0, wxDens, wxWay, wxSpread),
                    wxPrintGrid(wxF2, 0.44, 47.0, wxDens, wxWay - 0.6, wxSpread));
      wxStep = vwNoise2(wxPl * vec2(2.6, 3.3) + 77.0) * 0.6 + vwNoise2(wxPl * 7.1 + 5.0) * 0.4;
    }
    // the mean darkening of the prints where single ones are too small; in the trodden way they run together
    float wxPrints = mix(0.06 * (0.25 + 0.75 * wxPath), wxPrint * (1.0 - 0.45 * wxPath), wxNear);
    // in a thaw the trodden snow is grey-brown slush, dark and wet, and shines under the lamps (life.md §9.9)
    float wxMelt = uWxSnow.z * smoothstep(0.1, 0.6, uWetness);
    vec3 wxTrodC = mix(vec3(0.27, 0.26, 0.245), vec3(0.11, 0.1, 0.088), wxMelt) * (0.85 + 0.3 * wxN2) * (1.0 + (wxStep - 0.5) * 0.4 * wxNear);
    diffuseColor.rgb = mix(diffuseColor.rgb, wxTrodC, wxTr * 0.75);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.135, 0.08) * (1.0 - 0.4 * wxMelt), wxSand * wxTrod * 0.6);
    // a print is a dent of packed snow in shade, greyer than what is round it; in slush it holds water
    diffuseColor.rgb *= 1.0 - wxPrints * wxCov * mix(0.22, 0.35, wxMelt);
    float wxSlush = wxTr * wxMelt;
    gndRough = mix(gndRough, 0.3 + 0.25 * wxStep - 0.15 * wxPrint, wxSlush);
    gndSky = max(gndSky, 0.5 * wxSlush);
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
      // wide, broken at the gratings). The share of land on a circle of 1.6 m: 0.5 at the kerb, 0.45 at 0.3 m
      // out, 0.33 at 0.8 m, 0.12 at 1.5 m. The circle is wider than the 1 m steps of the map, so a kerb at a
      // slant to the map leaves no saw teeth on the edge of the water (a circle of 0.85 m did).
      float wxL = 0.0;
      for (int k = 0; k < 8; k++) {
        float a = float(k) * 0.785398 + 0.39;
        wxL += wxCoverSample(wxP + vec2(cos(a), sin(a)) * 1.6).g;
      }
      wxL *= 0.125;
      float wxN = vwNoise2(wxP * 0.31 + 31.0) * 0.75 + vwNoise2(wxP * 1.9 + 3.0) * 0.25;
      float wxGap = smoothstep(0.6, 0.68, vwNoise2(wxP * 0.07 + 57.0));
      float wxTh = 0.35 + 0.13 * (1.0 - uWetness) + (wxN - 0.5) * 0.14 + wxGap;
      wxGut = wxOk * (1.0 - wxRoadSnow) * smoothstep(0.0, 0.025, wxL - wxTh) * step(0.02, wxL);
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
        const city = this.ctx.city;
        const tile = Number((city && city.tileSize) || 250).toFixed(1);
        ext = {
          id: WX_EXT_ID,
          fragmentHeader: GROUND_HEADER,
          fragment: { color_fragment: GROUND_COLOR.replace(/VW_TILE/g, tile), lights_fragment_end: { after: GROUND_LIGHTS } },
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

