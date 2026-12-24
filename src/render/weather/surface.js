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
import { MAT } from '../../world/roads/surfaces.js';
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
#include <vw_weather_kerb>
float wxPud = 0.0;
// What the mirror of the wet ground shows of a house by day: q where the ray meets it (world plane), y how high.
// Each front some 15 m long has its own plaster, dark windows and a pale band between the storeys; sharp 0..1.
vec3 wxFront(vec2 q, float y, float sharp) {
  float h = vwHash12(floor(q / 15.0) + 5.0);
  vec3 c = h < 0.3 ? vec3(1.12, 0.98, 0.72) : h < 0.5 ? vec3(1.0, 0.84, 0.72) : h < 0.68 ? vec3(0.86, 0.96, 0.9) : h < 0.85 ? vec3(1.08, 1.05, 0.98) : vec3(0.72, 0.7, 0.68);
  float wx = abs(fract(dot(q, vec2(0.7071)) / 2.1) - 0.5);
  float win = (1.0 - smoothstep(0.17, 0.27, wx)) * mix(0.62, 1.0 - smoothstep(0.24, 0.34, abs(fract(y / 3.4) - 0.5)), sharp);
  return c * (1.0 - (0.35 + 0.3 * sharp) * win) * (1.0 + 0.12 * sharp);
}

// Footprints of one grid (trodden snow): p planar metres in the grid's own frame, cell its size, dens the share of
// cells with a print, way the unit direction of walking in that frame, spread the scatter of the turn. Returns x how
// deep the print is at p (0..1), yz the gradient of that depth in the grid's frame (1 / m), for the light on its
// walls. A sole 0.28-0.34 x 0.11-0.14 m, the heel narrower than the ball, always fits its cell (no cut edges).
vec3 wxPrintGrid(vec2 p, float cell, float seed, float dens, vec2 way, float spread) {
  vec2 q = p / cell;
  vec2 h = vwHash22(floor(q) + seed);
  float h3 = fract(h.x * 13.7 + h.y * 7.3);
  if (h3 > dens) return vec3(0.0);
  float sc = 1.0 + 0.2 * fract(h.y * 5.17);
  vec2 o = (fract(q) - 0.5 - (h - 0.5) * 0.2) * cell;
  float a = (h.x - 0.5) * spread;
  float ca = cos(a);
  float sa = sin(a);
  float c = way.x * ca - way.y * sa;
  float s = way.y * ca + way.x * sa;
  vec2 l = vec2(c * o.x + s * o.y, -s * o.x + c * o.y);
  vec2 ax = vec2(0.14, 0.058 + 0.012 * clamp(l.x * 7.0, -1.0, 1.0)) * sc;
  vec2 r = l / ax;
  float t = clamp((dot(r, r) - 0.15) / 0.85, 0.0, 1.0);
  float k = 0.55 + 0.45 * fract(h3 * 31.1);
  vec2 gl = -k * 6.0 * t * (1.0 - t) / 0.85 * 2.0 * r / ax;
  return vec3(k * (1.0 - t * t * (3.0 - 2.0 * t)), c * gl.x - s * gl.y, s * gl.x + c * gl.y);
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
// ---- derivatives, all taken here in uniform control flow: inside the branches below, which depend on the pixel
// (the kind of ground, its normal, the weather of the moment), dFdx and fwidth are undefined.
vec2 wxPl = vec2(vVwWorldPos.x, -vVwWorldPos.z);
vec2 wxDpx = dFdx(wxPl);
vec2 wxDpy = dFdy(wxPl);
vec2 wxFwP = abs(wxDpx) + abs(wxDpy);   // fwidth of the planar position
float wxFoot = max(wxFwP.x, wxFwP.y);   // the footprint of the pixel on the ground, metres
// The kerb map (cover.js): metres from the roadway to the kerb (x), from the pavement to the kerb (y), from open
// ground to the house fronts or the water (z). The winter patterns are laid by these distances, never by a
// direction: they follow every kerb, bend round the corners of a junction and do not jump where two ground
// polygons meet. Out of the map (beyond some 100 m, so also on every mid tile) they fade into their mean.
vec3 wxKd = vec3(30.0);
float wxKb = 0.0;             // the bend of the kerb field on the roadway (cover.js), 1 / m
vec3 wxKfw = vec3(1.0);
vec2 wxKw = vec2(1.0, 0.0);   // along the house fronts (unit, world planar), from the gradient of z
float wxKwSure = 0.0;
float wxKv = 0.0;
if (uWxState.z > 0.003) {
  vec4 wxKall = wxKerbAll(vVwWorldPos.xz);
  wxKd = wxKall.xyz;
  wxKb = wxKall.w;
  vec3 wxKx = dFdx(wxKd);
  vec3 wxKy = dFdy(wxKd);
  wxKfw = abs(wxKx) + abs(wxKy);
  vec2 wxKdd = abs(vVwWorldPos.xz - uWxCoverInfo.yz);
  wxKv = 1.0 - smoothstep(uWxCoverInfo.w - 34.0, uWxCoverInfo.w - 4.0, max(wxKdd.x, wxKdd.y));
  // the gradient of the distance to the house fronts on the ground: [dpx; dpy] g = [dx; dy]
  float wxDet = wxDpx.x * wxDpy.y - wxDpx.y * wxDpy.x;
  float wxDs = abs(wxDet) > 1e-9 ? 1.0 / wxDet : 0.0;
  vec2 wxGr = vec2(wxKx.z * wxDpy.y - wxDpx.y * wxKy.z, wxDpx.x * wxKy.z - wxKx.z * wxDpy.x) * wxDs;
  float wxGl = length(wxGr);
  if (wxGl > 1e-4) wxKw = vec2(-wxGr.y, wxGr.x) / wxGl;
  wxKwSure = smoothstep(0.4, 0.8, wxGl) * (1.0 - smoothstep(1.3, 2.0, wxGl));
}

// ---- winter (street.md §9.10, life.md §9.9): the roadway black and wet in the wheel tracks between brown slush
// ridges, grey heaps along the kerb, white only for the first hours of a snowfall; pavements trodden grey down the
// middle with a sanded streak, white along the kerb and the house fronts; courtyards packed white with ruts.
float wxRoadSnow = 0.0;
if (gndRough >= 0.0 && uWxState.z > 0.003 && vVwWorldNormal.y > 0.7) {
  float wxKind = floor(vGnd.x + 0.5);
  float wxMat = floor(vGnd.z + 0.5);
  bool wxDeck = wxKind == 6.0;
  float wxCov = smoothstep(0.05, 0.5, uWxState.z);
  float wxN1 = vwNoise2(wxPl * 0.35 + 7.0);
  float wxN2 = vwNoise2(wxPl * 2.3 + 1.0);
  bool wxYard = wxMat == ${MAT.YARD}.0;
  // the paths of gardens: nobody sweeps them down to the ground, but they are walked, unlike the lawns beside them
  bool wxPark = wxKind != 1.0 && (wxMat == ${MAT.GRAVEL}.0 || wxMat == ${MAT.EARTH}.0 || wxMat == ${MAT.WORN}.0);
  if ((wxKind == 1.0 && !wxYard) || (wxDeck && wxMat == ${MAT.ASPHALT}.0)) {
    // ---- the roadway: lanes of 3.5 m counted from the kerb, two wheel tracks in each, worn black and wet,
    // slush between them; a band of slush in the gutter and grey heaps along the kerb, broken where cars park and
    // people cross. A bridge deck has no kerb map of its own (the decks are all one in it): no lanes there.
    float wxK = wxDeck ? 0.0 : wxKv;
    float wxDr = wxKd.x;
    // drivers keep their line to a few decimetres over tens of metres
    float wxU = wxDr + (vwNoise2(wxPl * 0.02 + 3.0) - 0.5) * 0.5 + (vwNoise2(wxPl * 0.12 + 19.0) - 0.5) * 0.36;
    float wxLane = (wxU - 1.6) / 3.5;
    float wxLf = fract(wxLane);
    float wxLw = wxKfw.x / 3.5;
    // metres to the nearer wheel track (two in a lane, 1.6 m apart): black and wet 0.45 m wide, slush from 0.55 m
    float wxTd = min(abs(wxLf - 0.27), abs(wxLf - 0.73)) * 3.5;
    float wxTr = 1.0 - smoothstep(0.2, 0.55 + wxKfw.x, wxTd);
    // lanes from 1.6 m off the kerb, as far as 16 m from one (the middle of a square or a wide junction has none:
    // it is driven every way), sharp near, their mean further away. Not where the kerb field bends round the
    // corner of a junction (counted from the kerb, they would swirl round it; cars cross it straight or turn in
    // one sweep), nor down the middle of a street, where the lanes counted from the two kerbs meet: a ridge of
    // slush lies there between the two directions instead of a joint.
    float wxRidge = wxK * smoothstep(0.25, 0.45, (wxN2 - 0.5) * 0.1 - wxKb);
    float wxLaneOn = wxK * smoothstep(1.2, 1.8, wxDr) * (1.0 - smoothstep(12.0, 17.0, wxDr))
                   * (1.0 - smoothstep(0.022, 0.05, wxKb)) * (1.0 - wxRidge);
    float wxLaneSharp = wxLaneOn * (1.0 - smoothstep(0.15, 0.5, wxLw));
    float wxT = mix(0.38, wxTr, wxLaneSharp);
    // Slush is lumpy and has an edge. One field of lumps (0.6 m, 0.17 m and 4 cm across, each only while it is
    // larger than a pixel) is cut at the share of slush wanted at the place: sharp clots and ridges near by, their
    // mean far off. Between the tracks the share follows long streaks along the lane, broken now and then; elsewhere
    // (a square, the middle of a junction, anything off the kerb map, every mid tile) it wanders. Either way some four
    // tenths of the roadway are slush, so no line shows where the map or the near tiles end.
    float wxStk = vwNoise3(vec3(wxU * 1.7, wxPl * 0.05));
    float wxMedK = 1.0 - smoothstep(0.05, 0.16, wxFoot);
    float wxFinK = 1.0 - smoothstep(0.012, 0.035, wxFoot);
    float wxL1 = vwNoise2(wxPl * 1.7 + 11.0);
    float wxL2 = 0.5;
    float wxL3 = 0.5;
    vec2 wxLg = vec2(0.0);   // gradient of the lumps, planar, height units per metre
    if (wxMedK > 0.0) {
      vec2 wxQ2 = wxPl * 6.1 + 3.0;
      float wxA = vwNoise2(wxQ2);
      wxL2 = mix(0.5, wxA, wxMedK);
      wxLg = vec2(vwNoise2(wxQ2 + vec2(0.2, 0.0)) - wxA, vwNoise2(wxQ2 + vec2(0.0, 0.2)) - wxA) * (30.5 * wxMedK);
    }
    if (wxFinK > 0.0) wxL3 = mix(0.5, vwNoise2(wxPl * 24.0 + 17.0), wxFinK);
    float wxLm = wxL1 * 0.5 + wxL2 * 0.32 + wxL3 * 0.18;
    float wxShLane = mix(0.28 + 0.4 * smoothstep(0.2, 0.7, wxStk), 0.27, wxTr);
    float wxShClot = 0.47 + 0.3 * (vwNoise2(wxPl * 0.21 + 11.0) - 0.5);
    float wxSh = mix(wxShClot, wxShLane, wxLaneSharp);
    wxSh = max(wxSh, wxRidge * (0.42 + 0.3 * wxStk));
    // the gutter: slush pushed off the lanes
    float wxGut = wxK * (1.0 - smoothstep(1.4, 2.1, wxDr + (wxN2 - 0.5) * 0.3));
    wxSh = max(wxSh, wxGut * 0.6);
    // a fresh fall is churned to more of it within the hour, least in the tracks themselves
    float wxFall = uWxSnow.x;
    wxSh += 0.3 * min(wxFall, 0.75) * (1.0 - 0.7 * wxT);
    float wxCut = 0.025 + 0.22 * smoothstep(0.05, 0.5, wxFoot);
    float wxTk = wxSh - wxLm;
    float wxSl = smoothstep(-wxCut, wxCut, wxTk);
    // heaps along the kerb (street.md 9.10: grey, 0.5-1.2 m high), 0.9-1.5 m wide on the roadway, broken by gaps
    // where cars park and people cross; shovelled there in clods, so the foot is a ragged line
    float wxHw = 1.0 + 0.4 * vwNoise2(wxPl * 0.15 + 9.0) + (wxN2 - 0.5) * 0.2;
    float wxGap = smoothstep(0.66, 0.72, vwNoise2(wxPl * 0.06 + 57.0));
    float wxHe = wxDr + (wxL1 - 0.5) * 0.5 + (wxL2 - 0.5) * 0.3 - wxHw;
    float wxHeap = wxK * (1.0 - smoothstep(-0.03 - wxKfw.x, 0.03 + wxKfw.x, wxHe)) * (1.0 - wxGap);
    // Between the clots the asphalt is black and wet, a film of melt water on it here, only damp there, its grain
    // showing near by; the slush is grey-brown, thin and soaked at its edges, paler where it lies thick.
    float wxWet = smoothstep(0.35, 0.68, vwNoise2(wxPl * 0.8 + 71.0) * 0.7 + wxN1 * 0.3);
    vec3 wxBlack = vec3(0.033, 0.0315, 0.0295) * (1.25 - 0.45 * wxWet) * (0.7 + 0.6 * wxL3);
    float wxThick = smoothstep(0.0, 0.2, wxTk);
    vec3 wxSlushC = mix(vec3(0.081, 0.074, 0.065), vec3(0.262, 0.244, 0.218), wxThick) * (0.62 + 0.35 * wxL2 + 0.4 * wxL3);
    // the heap: grey snow, lighter on its crest by the kerb, crusted with the dirt of the road towards its foot
    float wxHf = smoothstep(0.25, 1.0, wxDr / max(wxHw, 0.3));
    vec3 wxHeapC = mix(vec3(0.62, 0.62, 0.62), vec3(0.26, 0.235, 0.2), clamp(smoothstep(0.45, 0.85, wxN1 * 0.5 + wxN2 * 0.5) * 0.35 + smoothstep(0.55, 1.0, wxHf) * 0.75, 0.0, 1.0));
    wxHeapC *= 0.72 + 0.32 * wxL2 + 0.24 * wxL3;
    wxHeapC = mix(wxHeapC, vec3(0.1, 0.088, 0.074), smoothstep(0.66, 0.78, wxL3) * wxFinK * (0.25 + 0.5 * wxHf));
    // Its relief (0.5-1.2 m high): a bank across the kerb, the crest a few decimetres out on the roadway, the foot
    // here at the edge of the heap and 0.7 m in on the pavement (the white rim there is its inner flank). The
    // slope of that profile tilts the normal across the kerb, so the low sun lights one flank and leaves the other
    // in shade, and the foot sees less sky than the crest: it reads as a bank on the flat ground.
    vec3 wxKa = wxKerbDist(vVwWorldPos.xz + vec2(0.25, 0.0));
    vec3 wxKc = wxKerbDist(vVwWorldPos.xz + vec2(0.0, 0.25));
    vec2 wxHg = vec2(wxKa.x - wxDr, wxKc.x - wxDr);
    float wxHgl = length(wxHg);
    wxHg = wxHgl > 1e-4 ? wxHg / wxHgl : vec2(0.0);
    float wxHa = 0.5 * (wxHw + 0.7);
    float wxHx = clamp((wxDr - 0.5 * (wxHw - 0.7)) / wxHa, -1.0, 1.0);
    float wxHs = sqrt(max(1.0 - wxHx * wxHx, 0.0));
    float wxHH = 0.55 + 0.45 * vwNoise2(wxPl * 0.13 + 23.0);
    float wxHr = wxHeap * (1.0 - smoothstep(0.2, 0.6, wxKfw.x));
    wxHeapC *= mix(1.0, 0.72 + 0.36 * wxHs * wxHs * wxHs, wxHr);
    vec3 wxCol = mix(wxBlack, wxSlushC, wxSl);
    // the shadow at the foot of the heap
    wxCol *= 1.0 - 0.45 * wxK * (1.0 - wxGap) * (1.0 - smoothstep(0.0, 0.2 + wxKfw.x, max(wxHe, 0.0)));
    wxCol = mix(wxCol, wxHeapC, wxHeap);
    // Fresh snow. At night (uWxSnow.x from 0.85) the whole roadway is white, the tracks of the few cars half filled.
    // By day under traffic (0.75 while it falls, less in the hours after) it stays only where no wheel goes: grey
    // patches with torn edges between the lanes, fewer by the hour, never a clean stripe from kerb to kerb.
    float wxLie = mix(smoothstep(0.35, 0.92, wxFall), smoothstep(0.8, 1.05, wxFall), wxT);
    float wxTorn = clamp((wxStk * 0.4 + wxLm * 0.6 - 0.28) / 0.44, 0.0, 1.0);
    float wxTcut = 0.06 + 0.3 * smoothstep(0.05, 0.5, wxFoot);
    float wxNew = smoothstep(-wxTcut, wxTcut, wxLie * (1.0 + 2.0 * wxTcut) - wxTcut - wxTorn);
    vec3 wxNewC = mix(vec3(0.43, 0.42, 0.405), vec3(0.78, 0.81, 0.86), smoothstep(0.6, 0.9, wxFall)) * (0.84 + 0.14 * wxN2 + 0.14 * wxL2);
    wxCol = mix(wxCol, wxNewC, wxNew * (1.0 - wxHeap));
    // (a heap is dusted over, its foot still splashed by the road)
    wxCol = mix(wxCol, vec3(0.7, 0.72, 0.76) * (0.72 + 0.2 * wxL2 + 0.16 * wxL3), wxHeap * smoothstep(0.2, 0.9, wxFall) * (0.9 - 0.6 * wxHf));
    wxNew = max(wxNew * (1.0 - wxHeap), 0.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, wxCol, wxCov);
    float wxDry = max(max(wxSl * (0.55 + 0.45 * wxThick), wxHeap), wxNew);
    gndRough = mix(gndRough, mix(0.4 - 0.26 * wxWet, 0.8, wxDry), wxCov);
    gndSky = mix(gndSky, (0.5 + 0.11 * wxWet) * (1.0 - wxDry), wxCov);
    gndTilt *= 1.0 - wxCov;
    // the clods catch the light on one side (a height falls away where its gradient points: planar y is -z)
    gndTilt += vec2(-wxLg.x, wxLg.y) * (wxCov * (1.0 - 0.7 * wxNew) * (0.028 * wxSl * (1.0 - wxHeap) + 0.075 * wxHeap));
    gndTilt += wxHg * (3.0 * wxHH * wxHx * wxHs / wxHa) * (wxHr * wxCov);
    wxRoadSnow = wxCov;
  } else if (wxKind == 1.0 && wxYard) {
    // ---- the drive of a courtyard or a lane: packed snow, white-grey, two brown ruts a car width apart counted
    // from either side of it; heaps along its edges
    float wxK = wxKv;
    float wxDr = wxKd.x;
    float wxU = wxDr + (vwNoise2(wxPl * 0.11 + 5.0) - 0.5) * 0.5;
    float wxRw = 0.2 + 0.5 * wxKfw.x;
    float wxRut = max(1.0 - smoothstep(0.08, wxRw, abs(wxU - 1.05)), 1.0 - smoothstep(0.08, wxRw, abs(wxU - 2.65)));
    float wxRutOn = wxK * (1.0 - smoothstep(4.0, 6.0, wxDr)) * (1.0 - smoothstep(0.2, 0.8, wxKfw.x));
    wxRut = mix(0.12, wxRut * smoothstep(0.25, 0.5, vwNoise2(wxPl * 0.3 + 2.0) * 0.7 + wxN2 * 0.3), wxRutOn);
    float wxBank = wxK * (1.0 - smoothstep(0.35, 0.8, wxDr + (wxN2 - 0.5) * 0.3));
    vec3 wxPack = vec3(0.58, 0.58, 0.59) * (0.86 + 0.24 * wxN2) * (0.9 + 0.2 * wxN1);
    vec3 wxRutC = vec3(0.17, 0.15, 0.13) * (0.8 + 0.4 * wxN2);
    vec3 wxCol = mix(mix(wxPack, wxRutC, wxRut), vec3(0.72, 0.73, 0.76), wxBank * 0.8);
    float wxNew = smoothstep(0.0, 0.25, max(uWxSnow.x, uWxSnow.y) * 1.4 - 0.3 - wxRut * 0.6);
    wxCol = mix(wxCol, vec3(0.78, 0.81, 0.86) * (0.94 + 0.08 * wxN2), wxNew);
    diffuseColor.rgb = mix(diffuseColor.rgb, wxCol, wxCov);
    gndRough = mix(gndRough, mix(0.45, 0.85, 1.0 - wxRut), wxCov);
    gndSky = mix(gndSky, 0.25 * wxRut, wxCov);
    gndTilt *= 1.0 - wxCov;
    wxRoadSnow = wxCov;
  } else if (wxYard || wxPark || wxMat < 6.5 || wxMat == ${MAT.PLAZA}.0) {
    // ---- pavements, squares and courtyards: snow over the whole of it first (whatever the stone underneath,
    // so a joint between two kinds of paving shows no step), then the trodden ways
    bool wxOnMap = !wxDeck && wxKind != 1.0;
    float wxK = wxOnMap ? wxKv : 0.0;
    float wxDl = wxKd.y;
    float wxDe = wxKd.z;
    float wxMelt = uWxSnow.z * smoothstep(0.1, 0.6, uWetness);
    // (a courtyard is walked less and swept never: its snow is cleaner)
    vec3 wxSnowC = (wxYard || wxPark ? vec3(0.8, 0.815, 0.85) : vec3(0.72, 0.74, 0.78)) * (0.93 + 0.1 * wxN2);
    diffuseColor.rgb = mix(diffuseColor.rgb, wxSnowC, wxCov * (1.0 - 0.7 * wxMelt));
    gndRough = mix(gndRough, 0.85, wxCov * (1.0 - wxMelt));
    gndTilt *= 1.0 - wxCov * (1.0 - wxMelt);
    float wxEdgeN = (vwNoise2(wxPl * 1.3 + 5.0) - 0.5) * 0.4 + (wxN2 - 0.5) * 0.15;
    // paths that wander without a direction (squares, wide yards, anything off the map)
    float wxPi = vwNoise2(wxPl * 0.17 + 13.0);
    float wxSi = vwNoise2(wxPl * 0.3 + 41.0);
    float wxPath = smoothstep(0.4, 0.75, wxPi * 0.75 + wxN2 * 0.25) * 0.6;
    // a garden path is walked over its whole width, more here than there
    if (wxPark) wxPath = 0.42 + 0.4 * smoothstep(0.25, 0.7, wxPi * 0.6 + wxN1 * 0.25 + wxN2 * 0.15);
    float wxSand = smoothstep(0.62, 0.8, wxSi) * wxPath;
    // A pavement along a street (narrower than some 10 m between the kerb and the houses): the trodden way, a
    // band at a set distance from the house fronts (the middle of a narrow pavement, 2.5-3.5 m out on a wide one),
    // a metre clear of the kerb and half a metre of the fronts, which keep a white rim nobody walks on; a sanded
    // streak down its middle. Laid from the fronts, it follows them and rounds the corner of a house as a band; the
    // line halfway to the kerb would swing out in arcs across the wide corner of a junction. Where the corner opens
    // towards the crossings (wider than 8-12 m) it fades into the trodden patches of a square.
    float wxW = wxDl + wxDe;
    float wxPave = wxYard || wxPark ? 0.0 : wxK * (1.0 - smoothstep(8.0, 12.0, wxW));
    float wxRimK = 1.0 - smoothstep(0.5, 1.05, wxDl + wxEdgeN);
    float wxRimH = 1.0 - smoothstep(0.3, 0.75, wxDe + wxEdgeN);
    float wxHalf = clamp(0.5 * wxW - 0.7, 0.45, 1.0 + 0.12 * wxW);
    float wxAc = (wxDe - min(0.5 * wxW, 1.3 + 0.2 * wxW)) / wxHalf;   // across the way: -1 .. 1
    // one way holds everybody up to some 6 m of width; a wider pavement (Nevsky) is walked from the fronts to the kerb
    float wxOne = wxPave * (1.0 - smoothstep(5.5, 8.5, wxW));
    // (streaks along the way; on wide ground along the fronts too, by the distance from them)
    float wxStk = vwNoise3(vec3(mix(wxDe * 0.8, wxAc * 1.4, wxOne), wxPl * 0.06 + 3.0));
    float wxBand = 1.0 - smoothstep(0.7, 1.15, abs(wxAc) + (wxStk - 0.5) * 0.5 + wxEdgeN * 0.6);
    float wxWay = wxBand * (1.0 - wxRimK) * (1.0 - wxRimH) * smoothstep(0.15, 0.4, wxStk * 0.5 + wxN1 * 0.3 + 0.3);
    float wxMid = abs(wxAc) * wxHalf + (vwNoise3(vec3(wxAc * 2.5, wxPl * 0.11)) - 0.5) * 0.7;
    float wxSandW = (1.0 - smoothstep(0.15, 0.45, wxMid)) * wxWay * smoothstep(0.4, 0.62, wxStk * 0.7 + wxN1 * 0.3);
    // most feet go down the middle of the way: greyer there than at its edges
    wxWay *= 0.72 + 0.28 * (1.0 - smoothstep(0.3, 1.0, abs(wxAc)));
    // A pavement or a square too wide for one way is walked all over but for its rims: ways side by side along the
    // fronts, packed grey, paler snow between them, sand down some of them.
    if (!wxYard && !wxPark) {
      float wxWalk = wxStk * 0.55 + wxN1 * 0.25 + wxN2 * 0.2;
      float wxIn = 1.0 - wxK * max(wxRimK, wxRimH);
      wxPath = max(wxPath, (0.34 + 0.6 * smoothstep(0.36, 0.56, wxWalk)) * wxIn);
      wxSand = max(wxSand, 0.8 * smoothstep(0.52, 0.62, wxWalk + (wxN2 - 0.5) * 0.12) * wxIn);
    }
    wxPath = mix(wxPath, wxWay, wxOne);
    wxSand = mix(wxSand, wxSandW, wxOne);
    // courtyards: packed snow, a path from every door, a white drift along the walls
    if (wxYard) wxPath *= 1.0 - (1.0 - smoothstep(0.4, 1.1, wxDe + wxEdgeN)) * wxK;
    // on a fresh fall the first hours of walkers have pressed a way already, pale still
    float wxTrod = wxCov * (1.0 - (wxYard ? 0.8 : 0.3) * uWxSnow.y);
    float wxTr = wxPath * wxTrod;
    // Trodden snow from close by: three scattered grids of prints in world axes, turned against each other so that
    // no row shows, along the house fronts where their direction is sure, any way elsewhere; many and overlapping
    // in the trodden way, none in the white beside it (single prints there read as dots). Each print is a dent:
    // greyer, its walls lit and shaded by the light through the tilt of the normal. Further away (where a print
    // would be a few pixels and so a dot) only the lumps of packed snow stay; further still their mean.
    float wxNear = 1.0 - smoothstep(0.02, 0.045, wxFoot);
    float wxLump = 1.0 - smoothstep(0.06, 0.22, wxFoot);
    float wxDens = 0.85 * smoothstep(0.12, 0.5, wxPath);
    vec3 wxPrint = vec3(0.0);
    float wxStep = 0.5;
    if (wxLump > 0.0) {
      wxStep = vwNoise2(wxPl * vec2(2.6, 3.3) + 77.0) * 0.6 + vwNoise2(wxPl * 7.1 + 5.0) * 0.4;
    }
    if (wxNear > 0.0 && wxDens > 0.01) {
      float wxSure = wxPave * wxKwSure;
      float wxSpread = mix(3.14159, 0.5, wxSure);
      // grid 1 turned by 18 degrees, grid 2 by 52 and shifted, grid 3 by -27
      vec2 wxF1 = vec2(0.951 * wxPl.x + 0.309 * wxPl.y, -0.309 * wxPl.x + 0.951 * wxPl.y);
      vec2 wxW1 = vec2(0.951 * wxKw.x + 0.309 * wxKw.y, -0.309 * wxKw.x + 0.951 * wxKw.y);
      vec2 wxF2 = vec2(0.616 * wxPl.x + 0.788 * wxPl.y, -0.788 * wxPl.x + 0.616 * wxPl.y) + 0.22;
      vec2 wxW2 = vec2(0.616 * wxKw.x + 0.788 * wxKw.y, -0.788 * wxKw.x + 0.616 * wxKw.y);
      vec2 wxF3 = vec2(0.891 * wxPl.x - 0.454 * wxPl.y, 0.454 * wxPl.x + 0.891 * wxPl.y) + 0.37;
      vec2 wxW3 = vec2(0.891 * wxKw.x - 0.454 * wxKw.y, 0.454 * wxKw.x + 0.891 * wxKw.y);
      vec3 wxP1 = wxPrintGrid(wxF1, 0.5, 19.0, wxDens, wxW1, wxSpread);
      vec3 wxP2 = wxPrintGrid(wxF2, 0.44, 47.0, wxDens, wxW2, wxSpread);
      vec3 wxP3 = wxPrintGrid(wxF3, 0.57, 83.0, wxDens, wxW3, wxSpread);
      // the deepest of them, its gradient turned back to planar axes
      wxPrint = vec3(wxP1.x, 0.951 * wxP1.y - 0.309 * wxP1.z, 0.309 * wxP1.y + 0.951 * wxP1.z);
      if (wxP2.x > wxPrint.x) wxPrint = vec3(wxP2.x, 0.616 * wxP2.y - 0.788 * wxP2.z, 0.788 * wxP2.y + 0.616 * wxP2.z);
      if (wxP3.x > wxPrint.x) wxPrint = vec3(wxP3.x, 0.891 * wxP3.y + 0.454 * wxP3.z, -0.454 * wxP3.y + 0.891 * wxP3.z);
      wxPrint *= wxNear;
    }
    // the mean darkening of the prints where single ones are too small
    float wxPrints = mix(0.3 * wxDens, wxPrint.x, wxNear);
    // trodden snow is grey, packed; in a thaw grey-brown slush, dark and wet, shining under the lamps (life.md §9.9)
    vec3 wxTrodC = mix(wxYard || wxPark ? vec3(0.47, 0.465, 0.455) : vec3(0.3, 0.29, 0.275), vec3(0.11, 0.1, 0.088), wxMelt)
                 * (0.85 + 0.3 * wxN2) * (1.0 + (wxStep - 0.5) * 0.45 * wxLump);
    diffuseColor.rgb = mix(diffuseColor.rgb, wxTrodC, wxTr * 0.78);
    // under the most feet the packed snow is worn through to the wet stone, in ragged patches: its slabs show there
    float wxWear = clamp((wxN1 * 0.4 + wxN2 * 0.35 + wxStep * 0.25 - 0.28) / 0.44, 0.0, 1.0);
    float wxWorn = wxYard || wxPark ? 0.0 : wxCov * smoothstep(-0.1, 0.1, 0.62 * smoothstep(0.35, 0.9, wxPath) * (1.0 - 0.55 * uWxSnow.y) * 1.2 - 0.1 - wxWear);
    diffuseColor.rgb = mix(diffuseColor.rgb, gndBare * 0.85, 0.8 * wxWorn);
    gndRough = mix(gndRough, 0.42, wxWorn);
    gndSky = max(gndSky, 0.4 * wxWorn);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.17, 0.11) * (1.0 - 0.4 * wxMelt), wxSand * wxTrod * 0.6);
    // a print is a dent of packed snow, a little greyer than what is round it, the snow pressed up round its edge
    // lighter; in slush it holds water
    float wxRim = wxNear * clamp(wxPrint.x * (1.0 - wxPrint.x) * 4.0, 0.0, 1.0);
    diffuseColor.rgb *= (1.0 - wxPrints * wxCov * mix(0.08 + 0.08 * uWxSnow.y, 0.3, wxMelt)) * (1.0 + 0.04 * wxRim * wxCov * (1.0 - wxMelt));
    // its walls catch the light on one side, softly (stronger, a field of prints reads as slits at a grazing view)
    gndTilt += vec2(wxPrint.y, -wxPrint.z) * (0.0045 * wxCov);
    float wxSlush = wxTr * wxMelt;
    gndRough = mix(gndRough, 0.3 + 0.25 * wxStep - 0.15 * wxPrint.x, wxSlush);
    gndSky = max(gndSky, 0.5 * wxSlush);
    // the inner flank of the bank along the kerb (see the roadway above): the white rim rises to its crest
    if (!wxYard && !wxPark && wxK > 0.0 && wxDl < 0.8) {
      vec3 wxKa = wxKerbDist(vVwWorldPos.xz + vec2(0.25, 0.0));
      vec3 wxKc = wxKerbDist(vVwWorldPos.xz + vec2(0.0, 0.25));
      vec2 wxHg = vec2(wxKa.y - wxDl, wxKc.y - wxDl);
      float wxHgl = length(wxHg);
      wxHg = wxHgl > 1e-4 ? wxHg / wxHgl : vec2(0.0);
      float wxHw = 1.0 + 0.4 * vwNoise2(wxPl * 0.15 + 9.0) + (wxN2 - 0.5) * 0.2;
      float wxHa = 0.5 * (wxHw + 0.7);
      float wxHx = clamp((-wxDl - 0.5 * (wxHw - 0.7)) / wxHa, -1.0, 1.0);
      float wxHs = sqrt(max(1.0 - wxHx * wxHx, 0.0));
      float wxHH = 0.55 + 0.45 * vwNoise2(wxPl * 0.13 + 23.0);
      float wxGap = smoothstep(0.66, 0.72, vwNoise2(wxPl * 0.06 + 57.0));
      float wxHr = wxK * wxCov * (1.0 - wxGap) * (1.0 - smoothstep(0.55, 0.75, wxDl)) * (1.0 - smoothstep(0.2, 0.6, wxKfw.y));
      diffuseColor.rgb *= mix(1.0, 0.8 + 0.28 * wxHs * wxHs * wxHs, wxHr);
      gndTilt -= wxHg * (3.0 * wxHH * wxHx * wxHs / wxHa) * wxHr;
    }
  }
}
if (gndRough >= 0.0 && uWxState.z > 0.003 && vVwWorldNormal.y < 0.7 && floor(vGnd.z + 0.5) == ${MAT.KERB}.0) {
  // the face of a kerb, buried in the bank along it where the bank is not broken
  float wxGapF = smoothstep(0.66, 0.72, vwNoise2(wxPl * 0.06 + 57.0));
  float wxF = smoothstep(0.05, 0.5, uWxState.z) * wxKv * (1.0 - wxGapF);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58, 0.58, 0.58) * (0.9 + 0.2 * vwNoise2(wxPl * 2.3 + 1.0)), wxF);
  gndRough = mix(gndRough, 0.85, wxF);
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
      float wxNear = 1.0 - smoothstep(0.015, 0.07, wxFoot);
      if (wxNear > 0.0) gndTilt += wxRings(wxP, 0.25 + 0.75 * uWxState.x) * (wxPud * wxNear * (0.22 + 0.3 * uWxState.x));
      // further away the rings are smaller than a pixel: the water only looks ruffled
      gndRough = max(gndRough, 0.11 * wxPud * (1.0 - wxNear) * uWxState.x);
    }
  }
}
`;

const GROUND_LIGHTS = /* glsl */ `
if (gndRough >= 0.0 && (uWetness > 0.01 || wxRoadSnow > 0.01) && vVwWorldNormal.y > 0.7) {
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
        float wxBlur = 0.55 * smoothstep(0.05, 0.3, gndRough);   // the rougher the ground, the softer the outline
        float wxT = 1.5;
        for (int i = 0; i < 6; i++) {
          float wxH = wxCoverHeight(wxCoverSample(vVwWorldPos.xz + wxDir * wxT));
          float wxIn = smoothstep(-0.6 - 0.5 * wxBlur * wxT, 1.4 + (0.08 + wxBlur) * wxT, wxH - vVwWorldPos.y - max(wxSlope * wxT + 0.6, 2.5));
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
          vec3 wxRefl = uWxWall * wxFront(wxQ, wxY, wxSharp) + wxTone * (wxGlow * 0.9);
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
      uWxKerb: parts.cover.uniforms.uWxKerb,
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

