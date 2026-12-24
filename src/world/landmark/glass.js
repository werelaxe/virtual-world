/**
 * GLSL of the window glass of the landmark models by day (spliced into the fragment program of material.js).
 *
 * A pane that knows its place in its window (glazing.js) is drawn as the windows of the houses are (facade/material.js
 * `facWindow`), with their functions (facade/interior.js): the mirrored houses opposite, or the square, or the sky above
 * the roofs, by Fresnel, every casement tilted by a hair; behind it blinds and curtains in the light of the street, a dim
 * room, or a shop. What hangs there follows the use of the building; the middle level draws the frame here too, the far
 * level the mean of it all. The mirror, the blinds and the room hang on the light of the sky and the street alone, so in
 * the dusk an unlit pane keeps a blue sheen, later the lit windows opposite, and falls dark by itself with the night.
 * Behind a lit pane (`on`, its lit seed; `d`: 1 by day, 0 after dark) the same room stands in the light of its own lamp,
 * the blind glows in it, and the shops are lit as those of the houses are.
 */
import { FRAME_COLORS, PANE, PANE_W, PANE_H, TRANSOM, TRANSOM_AT } from './glazing.js';
import { INTERIOR_GLSL, PANE_GLSL } from '../facade/interior.js';

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const glColor = (c) => `vec3(${c.map((v) => lin(v / 255).toFixed(4)).join(', ')})`;

/** Uniforms the functions need besides those of the material. */
export const GLASS_UNIFORMS = /* glsl */ `
uniform float uNight;
uniform float uWindowLight;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uAmbientGround;
uniform vec3 uAmbientSky;
uniform float uAmbientIntensity;
uniform vec3 uLightDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec4 uLmLook;   // metres to the houses opposite the front, right, back, left side; negative = over water
uniform float uLmTrade; // the trade of all its shop windows, -1 = mixed
uniform float uLmGrille; // a gallery: metres between the upright bars behind its glass, 0 = no bars
`;

export const GLASS_GLSL = /* glsl */ `
float lmEnvK = 1.0;  // scale of the sky three.js mirrors itself
float lmFrameF = 0.0; // share of the pixel a drawn frame covers (it is floodlit at night)
vec3 lmFrameC = vec3(0.0);
#ifndef USE_ALPHATEST
${PANE_GLSL}
${INTERIOR_GLSL}
const vec3 LM_FRAME[8] = vec3[8](${FRAME_COLORS.map(glColor).join(', ')});
const vec3 LM_GLASS = vec3(0.011, 0.0176, 0.0296);

float lmDay() {
  return 1.0 - smoothstep(0.55, 0.95, uNight);
}
vec3 lmSky(vec3 d) {
  return mix(uSkyHorizon, uSkyZenith, pow(clamp(d.y, 0.0, 1.0), 0.55));
}

// What a pane at wp mirrors: the houses opposite this side of the model, the paving or the river before them.
vec3 lmMirror(vec3 wp, vec3 N, vec3 R, float ang, out float skyK) {
  vec2 n = vLmON.xz * inversesqrt(max(dot(vLmON.xz, vLmON.xz), 1e-8));
  vec4 w = vec4(max(n.y, 0.0), max(n.x, 0.0), max(-n.y, 0.0), max(-n.x, 0.0));
  w *= w;
  float W = clamp(dot(w, abs(uLmLook)), 6.0, 600.0);
  vec3 col = facMirror(wp, N, R, 5.0, ang, W, skyK);
  if (dot(w, vec4(lessThan(uLmLook, vec4(0.0)))) > 0.5 && R.y < 0.0) {
    // the quay, then the river, which mirrors the sky in its turn
    float d = max(dot(R, N), 0.03) * wp.y / max(-R.y, 1e-3);
    vec3 river = facLightOn(vec3(0.0, 1.0, 0.0), 0.0) * vec3(0.035, 0.045, 0.045) + 0.3 * mix(uSkyHorizon, uSkyZenith, 0.4);
    col = mix(col, river, smoothstep(22.0, 30.0, d) * (1.0 - smoothstep(0.9 * W, W, d)));
  }
  return col;
}

// Blinds and curtains 12 cm behind the glass: colour and cover. hall: 0..7 a number of the hall (the windows of a hall
// are dressed alike), h: three numbers of the window itself.
vec4 lmCloth(int use, vec2 p, vec2 size, vec2 k, float hall, float one, vec3 h, float px) {
  vec2 pc = p + k * 0.12;
  float ff = 1.0 - smoothstep(0.02, 0.06, px);
  float ys = pc.y / size.y;
  float edge = 2.0; // height of the lower edge, a share of the window; over 1: none
  if (use == 1) {
    // a palace: white festoon blinds, gathered on cords; in the state rooms with tall windows nearly everywhere
    float tall = smoothstep(2.6, 3.0, size.y);
    edge = hall < 0.5 + 3.0 * tall ? 0.03 : hall < 1.5 + 4.0 * tall ? 0.38 + 0.3 * fract(hall * 0.377) : 2.0;
    if (one < 0.5) edge = 2.0;
    else if (one < 1.5 && tall > 0.5) edge = 0.25 + 0.5 * h.y;
    else edge += 0.05 * (h.y - 0.5);
    // in some windows only one of the two leaves has its blind down
    if (one > 1.5 && one < 3.5 && (pc.x > 0.5 * size.x) == (h.z > 0.5)) edge = 2.0;
    float cw = size.x / max(floor(size.x / 0.42 + 0.5), 1.0);
    float sx = fract(pc.x / cw) - 0.5;
    float swag = 1.0 - 4.0 * sx * sx;
    float y = pc.y + 0.085 * swag;
    float a = smoothstep(-px, px, y - edge * size.y);
    float ph = fract(y / 0.23);
    float shade = mix(0.8, 0.52 + 0.5 * ph + 0.14 * (swag - 0.5), ff);
    vec3 c = mix(vec3(0.76, 0.77, 0.74), vec3(0.62, 0.63, 0.62), step(5.5, one));
    return vec4(c * shade, a * 0.97);
  }
  if (use == 2 && uLmGrille > 0.0 && size.y > 2.0) {
    // a gallery of paintings: a dim green blind down over the whole window, pale green upright bars before it
    vec3 c = vec3(0.17, 0.205, 0.185) * (1.0 - 0.18 * ff * vwNoise2(pc * vec2(4.0, 0.5) + h.xy * 30.0) + 0.25 * (ys - 0.5));
    float bar = facLine(abs(fract((p.x + k.x * 0.06) / uLmGrille) - 0.5) * uLmGrille, 0.036, px);
    return vec4(mix(c, vec3(0.42, 0.48, 0.42), bar), 0.97);
  }
  if (use == 2 || use == 5) {
    // an office of state: plain roller blinds, whole rows of them down; a station or a theatre: a few
    if (use == 2) edge = hall < 4.5 ? 0.02 + 0.08 * step(5.0, one) : hall < 5.5 ? 0.3 + 0.4 * h.y : 2.0;
    else edge = hall < 1.5 ? 0.45 + 0.3 * h.y : 2.0;
    if (one < 0.5) edge = 2.0;
    else if (one < 1.5) edge = 0.2 + 0.6 * h.x;
    float y = pc.y - edge * size.y;
    float a = smoothstep(-px, px, y);
    vec3 c = mix(vec3(0.66, 0.71, 0.685), vec3(0.72, 0.71, 0.67), step(0.7, h.z));
    c *= 1.0 - 0.3 * facIn(y, 0.0, 0.03, px) - 0.06 * ff * vwNoise2(pc * vec2(1.3, 0.6) + h.xy * 30.0);
    return vec4(c, a * 0.97);
  }
  if (use == 0) {
    // rooms: tulle, tulle parted, a blind part of the way down, nothing
    float w = 28.0 + 22.0 * h.y;
    float fold = mix(0.5, 0.5 + 0.5 * sin(pc.x * w + 1.7 * sin(pc.x * w * 0.29 + h.y * 30.0)), ff);
    if (h.x < 0.6) {
      float mx = abs(pc.x / size.x - 0.5) * 2.0;
      float hang = h.x > 0.42 ? smoothstep(0.0, 0.06, mx - 0.1 - 0.35 * h.y) : 1.0;
      return vec4(mix(vec3(0.7, 0.7, 0.67), vec3(0.64, 0.58, 0.47), step(0.65, h.z)) * (0.74 + 0.26 * fold), hang * (0.62 + 0.3 * fold));
    }
    if (h.x < 0.76) return vec4(vec3(0.56, 0.54, 0.48), 0.95 * smoothstep(-px, px, ys - 0.25 - 0.5 * h.y));
  }
  return vec4(0.0);
}

// The window of the pane at this fragment: sets lmAlbedo, lmEmit, lmRough, lmMetal, lmEnvK and the drawn frame.
// px: metres in a pixel.
void lmWindow(float px) {
  float code = lmPat - ${PANE.toFixed(1)};
  float draw = floor(code / 48.0 + 0.01);
  code -= draw * 48.0;
  int fi = int(clamp(floor(code / 6.0 + 0.01), 0.0, 7.0));
  int use = int(code - 6.0 * float(fi) + 0.5);
  float par = floor(vLmMat.z + 0.5);
  float head = floor(par / 64.0);
  float s = par - 64.0 * head;
  vec3 cb = floor(vLmCol.rgb * 255.0 + 0.5);
  vec2 size = max(vec2(cb.x * ${PANE_W.toFixed(3)}, cb.y * ${PANE_H.toFixed(3)}), vec2(0.1));
  vec2 bars = max(vec2(floor(cb.z / 16.0), mod(cb.z, 16.0)), vec2(1.0));
  vec2 p = clamp(vLmUv, vec2(0.0), size);
  lmFrameC = LM_FRAME[fi];

  // ---- frame, bars and the arch of the head
  bool transom = bars.y > ${TRANSOM - 0.5}; // two or more leaves under one transom instead of small panes
  float ys = size.y;
  if (draw > 0.5) {
    float e = min(min(p.x, size.x - p.x), p.y);
    float top = size.y - p.y;
    if (head > 0.5) {
      float r = head > 1.5 ? size.x / 6.0 : size.x * 0.5;
      ys = size.y - r;
      float RR = head > 1.5 ? (0.25 * size.x * size.x + r * r) / (2.0 * r) : r;
      top = p.y > ys ? RR - length(p - vec2(0.5 * size.x, size.y - RR)) : 1e3;
      if (draw < 1.5 && top < 0.0) discard;
    }
    e = min(e, top);
    lmFrameF = clamp((0.07 - e) / px + 0.5, 0.0, 1.0) * min(1.0, 0.16 / px);
    if (draw < 1.5) {
      float cw = size.x / bars.x, rh = ys / (transom ? 1.0 : bars.y);
      if (bars.x > 1.5 && p.x > 0.5 * cw && p.x < size.x - 0.5 * cw) lmFrameF = max(lmFrameF, facLine(abs(fract(p.x / cw + 0.5) - 0.5) * cw, transom ? 0.05 : 0.027, px));
      if (transom) lmFrameF = max(lmFrameF, facLine(abs(p.y - ${TRANSOM_AT} * size.y), 0.05, px));
      else if (p.y > 0.5 * rh && (p.y < ys - 0.5 * rh || head > 0.5) && p.y < ys + 0.5 * rh) lmFrameF = max(lmFrameF, facLine(abs(fract(p.y / rh + 0.5) - 0.5) * rh, 0.027, px));
    }
  }
  lmAlbedo = LM_GLASS;

  float d = lmDay();
  // the lamp of the room (seed: aux; a shop, which has none, goes by the hour, the whole shop at once)
  float seed = vLmMat.w / 255.0;
  float ten = fract(floor(s / 8.0) * 0.137 + 0.11 + 0.031 * uLmTrade);
  float on = (use == 4 ? 1.0 : step(0.002, seed) * step(seed, uLmWin)) * (1.0 - d);
  vec3 bulbCol = mix(vec3(1.0, 0.74, 0.42), vec3(1.0, 0.88, 0.7), fract(seed * 7.31)) * (0.24 + 0.26 * fract(seed * 3.7));
  {
    vec3 toEye = (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
    float dist = max(length(toEye), 0.3);
    vec3 V = toEye / dist;
    vec3 wp = cameraPosition - toEye;
    vec3 N = (vec4(vNormal, 0.0) * viewMatrix).xyz;
    float nl = dot(N, N);
    N = nl > 1e-12 ? N * inversesqrt(nl) : vec3(0.0, 0.0, 1.0);
    vec3 T = vec3(N.z, 0.0, -N.x) + vec3(1e-5, 0.0, 0.0);
    T *= inversesqrt(max(dot(T, T), 1e-12));
    float vn = clamp(dot(V, N), 0.06, 1.0);
    vec2 k = clamp(vec2(-dot(V, T), -V.y) / vn, -14.0, 14.0);
    float ik = 1.0 / (dist * vn);
    float hall = floor(s / 8.0), one = s - 8.0 * hall;
    vec3 h = vec3(vwHash22(vec2(s + 0.5, 3.1 + size.y)), vwHash12(vec2(s * 1.7 + 1.5, 7.7)));
    vec3 sky = facLightOn(N, 0.0);
    // the lintel shades the upper edge of the glass
    float recess = 1.0 - 0.35 * smoothstep(size.y - 0.25, size.y, p.y);

    vec4 front = vec4(0.0);
    vec3 inner;
    if (use == 4) {
      // a shop, as in the houses: lit by day in nine of ten
      int trade = uLmTrade > -0.5 ? int(uLmTrade + 0.5) : hall < 2.5 ? 2 : hall < 3.5 ? 12 : hall < 4.5 ? 0 : hall < 5.5 ? 9 : hall < 6.5 ? 6 : 3;
      vec3 lamp = mix(vec3(1.0, 0.83, 0.6), vec3(0.92, 0.95, 1.0), step(0.62, fract(ten * 9.1))) * (0.8 + 0.4 * fract(ten * 29.3));
      float lampK = mix(0.36 * max(step(fract(ten * 43.7 + 0.31), clamp((uWindowLight - 0.1) / 0.35, 0.33, 0.85)), 0.075), 0.24, d);
      float far = smoothstep(0.07, 0.14, px);
      vec3 mean = (trade == 6 || trade == 4 ? vec3(0.27, 0.19, 0.12) : vec3(0.36, 0.34, 0.31)) * (lamp * lampK * 0.85 + sky * 0.12);
      inner = mean * (0.75 + 0.5 * p.y / size.y);
#if FAC_DETAIL > 0
      if (far < 1.0) {
        inner = facShop(p, size, k, trade, one, ten, px, ik, -0.35, false, lamp, lampK, sky * 0.35 + vec3(0.004), front);
        inner = mix(inner, front.rgb * lamp * lampK * mix(1.0, 0.5, d), front.a);
        inner = mix(inner, mean, far);
        front.a *= 1.0 - far;
      }
#endif
    } else if (use == 3) {
      // a church: darkness, a little light from the windows across the nave
      inner = sky * vec3(0.022, 0.02, 0.018) + bulbCol * on * (0.35 + 0.3 * p.y / size.y);
    } else {
      front = lmCloth(use, p, size, k, hall, one, h, px);
      inner = vec3(0.0);
      // the cloth with the lamp behind it, brighter to the ceiling
      vec3 night = front.rgb * front.a * (1.1 + 0.6 * p.y / size.y);
      if (front.a < 0.95) {
        float day, lampS, bulb;
#if FAC_DETAIL > 0
        vec3 c = facRoom(p, size, k, h, px, ik, day, lampS, bulb);
#else
        vec3 c = mix(vec3(0.34, 0.31, 0.25), vec3(0.3, 0.33, 0.33), h.x);
        day = 0.2 + 0.16 * p.y / size.y;
        lampS = 0.5 + 0.3 * p.y / size.y;
        bulb = 0.0;
#endif
        inner = c * day * sky * ((use == 5 ? 0.3 : 0.42) * (1.0 - front.a));
        night += (c * lampS * 3.3 + bulb * 4.0) * (1.0 - front.a);
      }
      inner += night * bulbCol * on;
    }

    // ---- the mirror: each casement hangs a hair out of the plane, old glass is a little wavy
    vec2 pid = vec2(floor(p.x / (0.5 * size.x) + 0.001), step(0.68 * size.y, p.y));
    vec2 tilt = (vwHash22(pid * 1.7 + h.xy * 61.0 + 0.5) - 0.5) * (use == 4 ? 0.008 : 0.03);
    if (use != 4 && px < 0.02) tilt += (vec2(vwNoise2(p * vec2(5.0, 3.0) + h.x * 70.0), vwNoise2(p * vec2(3.0, 6.0) + h.y * 70.0)) - 0.5) * 0.014 * (1.0 - px * 50.0);
    vec3 Nw = normalize(N + T * tilt.x + vec3(0.0, tilt.y, 0.0));
    vec3 R = reflect(-V, Nw);
    float vw = clamp(1.0 - dot(V, Nw), 0.0, 1.0);
    float gz = vw * vw * vw * vw * vw;
    float r0 = use == 3 ? 0.1 : use == 4 ? 0.12 : 0.19; // four faces of a double window, more or less; plate glass has two
    float fres = r0 + (1.0 - r0) * gz;
    float skyK;
    vec3 mir = lmMirror(wp, N, R, px * vn / dist, skyK);
#ifdef USE_ENVMAP
    float env = skyK * mix(r0 * 24.5, 1.0, gz);
    mir *= 1.0 - skyK;
#else
    float env = 1.0;
    mir = mix(mir, lmSky(R), skyK);
#endif
    float open = 0.35 + 0.65 * lmAo; // under a portico
    vec3 out1 = (mir * (fres * open) + inner * ((1.0 - fres) * 0.92 * mix(1.0, open, d))) * recess;
    // cloth, and the film of dust on the glass that the sun lights
    lmAlbedo = (front.rgb * (front.a * (1.0 - fres) * (use == 2 ? 1.0 : 0.85)) + vec3(0.022)) * recess;
    lmMetal = 0.0;
    lmEnvK = env * recess;
    lmEmit += out1 * (1.0 - lmFrameF);
  }
  lmAlbedo = mix(lmAlbedo, lmFrameC, lmFrameF);
  lmRough = mix(lmRough, 0.6, lmFrameF);
  lmMetal *= 1.0 - lmFrameF;
  lmEnvK = mix(lmEnvK, 1.0, lmFrameF);
}

// The far level: the mean of a painted window. use: glazing.js, cell: which window, win: cover of the pixel, blur: 1
// where windows run together.
vec3 lmFarWindow(int use, vec2 cell, float blur) {
  vec3 dark = vec3(0.012, 0.014, 0.018);
  float d = lmDay();
  if (d <= 0.0) return dark;
  float share = use == 1 ? 0.52 : use == 2 ? 0.62 : use == 0 ? 0.42 : use == 5 ? 0.12 : 0.0;
  float on = step(vwHash12(vec2(floor(cell.x / 4.0) + 0.5, cell.y * 3.1 + 1.5)) * 0.8 + 0.2 * vwHash12(cell + 7.5), share);
  vec3 cloth = use == 2 ? vec3(0.52, 0.56, 0.54) : vec3(0.41, 0.41, 0.4);
  vec3 day = mix(vec3(0.02), cloth, mix(on, share, blur));
  day = mix(day, vec3(0.6, 0.56, 0.48), use == 3 ? 0.05 : 0.2);
  return mix(dark, day, d);
}
#endif
`;

/** After three.js has gathered the mirrored environment: a window mirrors it by its own reflectance, and dully. */
export const GLASS_IBL = /* glsl */ `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
if (lmKind > 8.5 && lmKind < 9.5 && lmPat > ${(PANE - 0.5).toFixed(1)}) radiance = mix(radiance, vec3(dot(radiance, vec3(0.3, 0.59, 0.11))), 0.5) * lmEnvK;
else {
  // gilding: a wrinkled leaf on ribbed copper mirrors half the city, not a pure blue sky (which turns gold olive)
  if (lmKind > 7.5 && lmKind < 8.5) radiance = mix(radiance, vec3(dot(radiance, vec3(0.3, 0.59, 0.11))), 0.6);
  radiance *= lmEnvK;
}
#endif`;
