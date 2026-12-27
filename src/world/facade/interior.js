/**
 * GLSL of what one sees in and behind the glass of a facade (spliced into the fragment header of material.js):
 *
 * - `facStreet`: what a pane mirrors. The mirrored ray is followed to the houses across the street, a plane 15-26 m
 *   away, so the picture in the glass moves as one walks: a skyline of houses of different height and paint with
 *   rows of windows, lit by the sun where the sun reaches them, the street below them, the sky above;
 * - `facRoom`: the room of a flat behind its window, a box met by the ray of sight (interior mapping): ceiling, side
 *   walls, back wall with a picture or a bookcase, a lamp that hangs 1.6 m in;
 * - `facShop`: a shop, cafe, bank... behind plate glass (street.md 4.5), chosen by the trade on its sign (trades.js):
 *   a deck with the display at the glass, furniture a metre or two in, walls with shelves, floor, ceiling lamps.
 *
 * `FAC_DETAIL` (a define of the material, setting `facade.detail`, see material.js) says how much of it is compiled:
 * 2 everything; 1 rooms and shops as plain boxes with shelves, no goods at the glass, no furniture; 0 no rooms at all, a
 * mean tone behind the glass and a mirrored street without windows. Within one level the parts that a pixel cannot
 * resolve any more are skipped, not only faded: flats beyond about 80 m draw no furniture and no lamp.
 *
 * No textures: every thing is a few comparisons on the point where the ray meets a plane. Every edge is as wide as a
 * pixel at its depth, and things narrower than that give their average, so nothing shimmers as one walks.
 * Coordinates: metres in the opening, x to the right, y up from its lower edge, z into the house.
 */
import { HOURS_GLSL } from './hours.js';

/** Small helpers of `INTERIOR_GLSL`, to be spliced in before it (also by the landmark glass, landmark/glass.js). */
export const PANE_GLSL = /* glsl */ `// Coverage of a line of half width hw at distance d from its axis, px = units per pixel: a line thinner than a
// pixel keeps a pixel of width and loses strength instead of flickering.
float facLine(float d, float hw, float px) {
  float w = max(hw, 0.5 * px);
  return (1.0 - smoothstep(w - 0.5 * px, w + 0.5 * px, d)) * min(1.0, hw / (0.5 * px));
}
// Colour of a thing on display in a lit shop at night (linear), from one random number: half pale packaging (white,
// grey, kraft), half a hue of the wheel at a middle value and saturation.
vec3 facPackCol(float k) {
  vec3 pale = mix(vec3(0.74, 0.73, 0.7), vec3(0.5, 0.38, 0.24), step(0.72, fract(k * 5.3)));
  pale *= 0.75 + 0.25 * fract(k * 11.7);
  vec3 hue = clamp(abs(fract(k * 3.7 + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  vec3 col = mix(vec3(0.42), hue * 0.62, 0.62 + 0.25 * fract(k * 7.1));
  return k < 0.5 ? pale : col;
}
`;

export const INTERIOR_GLSL = /* glsl */ `
#ifndef FAC_DETAIL
#define FAC_DETAIL 2
#endif
${HOURS_GLSL}// Radiance of a white wall of normal n in the light of the street (hemisphere light and the sun or moon).
vec3 facLightOn(vec3 n, float sun) {
  return (mix(uAmbientGround, uAmbientSky, 0.5 + 0.5 * n.y) * uAmbientIntensity + uSunColor * uSunIntensity * max(dot(n, uLightDir), 0.0) * sun) * 0.3183;
}
// 1 inside [a, b], with edges of width w.
float facIn(float x, float a, float b, float w) {
  return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x));
}
// 1 inside a rectangle of half sizes h at c.
float facRect(vec2 p, vec2 c, vec2 h, float w) {
  vec2 d = abs(p - c) - h;
  return (1.0 - smoothstep(-w, w, d.x)) * (1.0 - smoothstep(-w, w, d.y));
}
// The street mirrored in a pane at wp with the normal N of its wall. R: the mirrored ray, s: a number of the house,
// ang: angle of a pixel, W: metres to the houses opposite (over 60: a square, paved from wall to wall). skyK: 1 where the
// ray leaves over the roofs.
vec3 facMirror(vec3 wp, vec3 N, vec3 R, float s, float ang, float W, out float skyK) {
  vec3 T = vec3(N.z, 0.0, -N.x);
  float rn = max(dot(R, N), 0.03);
  float t = W / rn;
  float hy = wp.y + R.y * t;
  float hx = dot(wp, T) + dot(R, T) * t + s * 3.7;
  float aw = clamp(ang * (t + length(cameraPosition - wp)) / rn + 0.11, 0.11, 6.0);
  float c = floor(hx / 17.0);
  vec2 hh = vwHash22(vec2(c + 0.5, floor(s) * 0.71 + 3.5));
  float H = 12.5 + 9.5 * hh.x;
  skyK = R.y > 0.0 ? smoothstep(H - aw, H + aw, hy) : 0.0;
  float ln = dot(uLightDir, N);
  float ly = max(uLightDir.y, 0.02);
  vec3 col;
  if (hy < 0.0) {
    // the street: this pavement, the roadway, the far pavement
    float d = clamp(rn * wp.y / max(-R.y, 1e-3), 0.0, W);
    float road = smoothstep(2.6, 2.6 + 4.0 * aw, d) * (1.0 - smoothstep(W - 3.0 - 4.0 * aw, W - 2.6, d));
    float lit = smoothstep(-0.8, 0.8, (ln < 0.0 ? d : W - d) - 17.0 * abs(ln) / ly);
    col = facLightOn(vec3(0.0, 1.0, 0.0), lit) * mix(vec3(0.27, 0.26, 0.25), vec3(0.12, 0.12, 0.125), road * (1.0 - 0.6 * smoothstep(40.0, 90.0, W)));
  } else {
    float pk = hh.y;
    vec3 paint = pk < 0.3 ? vec3(0.62, 0.45, 0.2) : pk < 0.55 ? vec3(0.66, 0.6, 0.48) : pk < 0.75 ? vec3(0.55, 0.36, 0.27) : vec3(0.45, 0.47, 0.44);
    // the sun reaches the far fronts over our own roof
    float lit = smoothstep(-0.8, 0.8, hy - 17.0 + ly * W / max(-ln, 0.04));
    float up = step(4.5, hy);
    // the share of glass in a wall, and its windows one by one while a pixel resolves them
    float win = up > 0.5 ? 0.24 : 0.4;
    float glow = up > 0.5 ? 0.11 * uWindowLight : 0.21 * step(0.04, uWindowLight);
    float band = win;
    float cloth = 0.4;
#if FAC_DETAIL > 0
    float kw = 1.0 - smoothstep(1.3, 2.2, aw);
    if (kw > 0.0) {
    vec2 g = up > 0.5 ? vec2(hx / 2.83, (hy - 4.5) / 3.5) : vec2(hx / 3.4, hy / 4.5);
    vec2 ga = abs(fract(g) - 0.5);
    vec2 gw = aw / vec2(up > 0.5 ? 2.83 : 3.4, up > 0.5 ? 3.5 : 4.5);
    vec2 gh = up > 0.5 ? vec2(0.19, 0.31) : vec2(0.33, 0.3);
    float w1 = (1.0 - smoothstep(gh.x - gw.x, gh.x + gw.x, ga.x)) * (1.0 - smoothstep(gh.y - gw.y, gh.y + gw.y, ga.y));
    band = mix(band, (1.0 - smoothstep(gh.x + 0.05 - gw.x, gh.x + 0.05 + gw.x, ga.x)) * (1.0 - smoothstep(gh.y + 0.05 - gw.y, gh.y + 0.05 + gw.y, ga.y)), kw);
    // after dark their lit windows and shops
    float hg = vwHash12(floor(g) + s);
    float on = up > 0.5 ? step(hg, 0.5 * uWindowLight) * 0.22 : 0.3 * step(0.04, uWindowLight) * step(vwHash12(vec2(floor(g.x), s)), 0.7);
    win = mix(win, w1, kw);
    glow = mix(glow, on, kw);
    cloth = mix(cloth, step(0.6, hg), kw);
    }
#endif
    paint = mix(paint, vec3(0.62, 0.59, 0.52), max((band - win) * up * 0.6, facIn(hy, H - 0.9, H + 1.0, aw) * 0.7));
    paint *= 1.0 - 0.35 * facIn(hy, H - 1.35, H - 0.9, aw) - 0.25 * (1.0 - up);
    col = facLightOn(-N, lit) * mix(paint, vec3(0.05, 0.055, 0.065) * (1.0 + 2.0 * cloth), win * 0.94);
    col += win * glow * vec3(1.0, 0.74, 0.42) * clamp(uNight * 1.6, 0.0, 1.0);
  }
  col += vec3(0.02, 0.014, 0.008) * uNight;
  return col;
}
vec3 facStreet(vec3 wp, vec3 N, vec3 R, float s, float ang, out float skyK) {
  return facMirror(wp, N, R, s, ang, 15.0 + 11.0 * fract(s * 0.137 + 0.31), skyK);
}
// Depth at which the ray from o (k: metres sideways and up per metre in) meets the box b (x0, y0, x1, y1) of depth D.
// face: 0 back wall, 1 side wall, 2 floor, 3 ceiling.
float facBox(vec2 o, vec2 k, vec4 b, float D, out int face) {
  vec2 kk = vec2(abs(k.x) < 1e-3 ? 1e-3 : k.x, abs(k.y) < 1e-3 ? 1e-3 : k.y);
  float zx = max(((kk.x > 0.0 ? b.z : b.x) - o.x) / kk.x, 0.0);
  float zy = max(((kk.y > 0.0 ? b.w : b.y) - o.y) / kk.y, 0.0);
  float z = min(D, min(zx, zy));
  face = z >= D ? 0 : zx < zy ? 1 : kk.y > 0.0 ? 3 : 2;
  return z;
}
// Colour of the room of a flat at the end of the ray, and the light on it: L daylight (a share of the sky's light at
// the window), lamp: light of its lamp, 0..1. s: two numbers of the room.
vec3 facRoom(vec2 p, vec2 size, vec2 k, vec3 h, float px, float ik, out float day, out float lamp, out float bulb) {
  vec2 s = vec2(fract(h.x * 57.1 + h.z * 3.3), fract(h.z * 41.7 + h.x * 5.9));
  float D = 3.4 + 1.6 * s.x;
  vec4 b = vec4(-0.5 - 0.9 * s.x, -0.85, size.x + 0.5 + 0.9 * s.y, size.y + 0.3 + 0.55 * s.y);
  int face;
  float z = facBox(p, k, b, D, face);
  vec3 q = vec3(p + k * z, z);
  float w = px * (1.0 + z * ik);
  // wallpaper: cream, faded green, blue or rose, a dado and a cornice line; a pale ceiling, a brown floor
  vec3 paper = s.y < 0.4 ? vec3(0.58, 0.52, 0.41) : s.y < 0.6 ? vec3(0.42, 0.47, 0.38) : s.y < 0.8 ? vec3(0.4, 0.46, 0.52) : vec3(0.55, 0.41, 0.38);
  vec3 c = face == 3 ? vec3(0.76, 0.75, 0.71) : face == 2 ? vec3(0.26, 0.17, 0.1) : paper;
#if FAC_DETAIL > 1
  // furniture and the lamp, while a pixel is small enough to show them
  float near = 1.0 - smoothstep(0.06, 0.12, px);
#endif
  if (face < 2) {
    c = mix(c, vec3(0.72, 0.7, 0.64), facIn(q.y, b.w - 0.14, b.w + 1.0, w));
#if FAC_DETAIL > 1
    if (face == 0 && near > 0.0) {
      vec3 bare = c;
      // a bookcase, a wardrobe or a picture against the far wall, a dark doorway
      float fx = mix(b.x + 0.7, b.z - 0.7, fract(s.x * 7.3));
      if (s.x < 0.55) {
        float in1 = facRect(q.xy, vec2(fx, 0.25), vec2(0.6, 1.1 + 0.25 * s.y), w);
        float bk = 0.5 + 0.5 * vwHash12(vec2(floor(q.x / 0.05), floor(q.y / 0.31) + s.x));
        c = mix(c, vec3(0.2, 0.12, 0.07) * mix(bk, 0.7, smoothstep(0.02, 0.05, w)), in1);
      } else {
        c = mix(c, vec3(0.3, 0.22, 0.13), facRect(q.xy, vec2(fx, 0.95), vec2(0.36, 0.27), w));
        c = mix(c, vec3(0.35, 0.4, 0.4), facRect(q.xy, vec2(fx, 0.95), vec2(0.3, 0.21), w));
      }
      float dx = mix(b.z - 0.7, b.x + 0.7, fract(s.x * 7.3));
      c = mix(c, vec3(0.08, 0.06, 0.05), facRect(q.xy, vec2(dx, 0.1), vec2(0.42, 1.0), w) * 0.8);
      c = mix(bare, c, near);
    }
#endif
  }
  // corners are darker
  float e = min(min(q.x - b.x, b.z - q.x), min(q.y - b.y, b.w - q.y));
  if (face == 0) e = min(e, 9.0);
  else if (face == 1) e = min(min(q.y - b.y, b.w - q.y), D - z);
  else e = min(min(q.x - b.x, b.z - q.x), D - z);
  c *= 1.0 - 0.3 * exp(-max(e, 0.0) * 4.0);
  day = exp(-z * 0.45) * (face == 3 ? 1.15 : face == 2 ? 1.2 : 0.8);
  // the lamp: a chandelier or a shade in most rooms, in the middle of the ceiling
  vec3 lp = vec3(mix(b.x, b.z, 0.35 + 0.3 * h.y), b.w - 0.45 - 0.2 * s.x, 1.5 + 0.4 * s.y);
  vec3 dl = q - lp;
  lamp = 2.3 / (1.3 + dot(dl, dl)) * (face == 2 ? 1.1 : 1.0);
  bulb = 0.0;
#if FAC_DETAIL > 1
  float u = fract(h.x * 7.31 + h.z * 3.17);
  if (u < 0.72 && z > lp.z && near > 0.0) {
    bool chand = u < 0.33;
    vec2 d = p + k * lp.z - lp.xy;
    float wl = px * (1.0 + lp.z * ik);
    float r = chand ? 0.15 : u < 0.58 ? 0.11 : 0.05;
    bulb = (1.0 - smoothstep(r - wl, r + wl, length(d * vec2(chand ? 0.65 : 0.8, chand ? 1.5 : 1.0)))) * min(1.0, r * r / max(wl * wl, 1e-6)) * near;
    float rod = facLine(abs(d.x), 0.008, wl) * step(0.0, d.y);
    c = mix(c, vec3(0.1, 0.09, 0.08), rod * near);
  }
#endif
  return c;
}
// A row of shelves with goods. q: metres along and up from the floor; books, shoes, boxes of medicine or packs by
// trade. cov: how much the goods and the boards themselves cover (the rest is the back of the shelf).
vec3 facShelf(vec2 q, int trade, float s, vec3 back, float w, out float cov) {
  float rh = trade == 4 ? 0.33 : trade == 12 ? 0.4 : 0.37;
  float sy = q.y / rh;
  float rw = floor(sy);
  float fy = fract(sy);
  float r1 = vwHash12(vec2(rw + 0.5, s + 2.5));
  float iw = trade == 4 ? 0.035 + 0.02 * r1 : trade == 12 ? 0.27 : trade == 5 ? 0.07 + 0.05 * r1 : trade == 10 ? 0.17 : trade == 13 ? 0.15 + 0.05 * r1 : trade == 14 ? 0.115 : 0.075 + 0.1 * r1;
  float ix = q.x / iw + r1 * 13.0;
  float ci = floor(ix);
  float fx = fract(ix);
  vec2 h2 = vwHash22(vec2(ci + 0.5, rw * 1.3 + s));
  float av = smoothstep(0.3, 0.8, w / iw);
  float ex = max(w / iw, 0.02);
  float ey = max(w / rh, 0.02);
  float top = trade == 4 ? 0.62 + 0.25 * h2.x : trade == 12 ? 0.42 : trade == 10 ? 0.42 : trade == 14 ? 0.52 : 0.34 + 0.44 * h2.x;
  float there = step(trade == 12 ? 0.3 : trade == 4 ? 0.04 : trade == 14 ? 0.22 : 0.1, h2.y);
  // outlines: boxes, bottles with a neck, vases
  float hy = clamp(fy / max(top, 0.1), 0.0, 1.0);
  float hw = trade == 12 ? 0.34 : 0.45;
  bool round1 = false;
  if (trade == 1 && h2.x > 0.62) {
    round1 = true;
    hw = 0.33 - 0.2 * smoothstep(0.55, 0.72, hy);
  } else if (trade == 0 && h2.x > 0.5) {
    round1 = true;
    hw = 0.14 + 0.26 * sin(3.1416 * (0.15 + 0.7 * hy)) * (0.6 + 0.4 * h2.y);
  } else if (trade == 13 && h2.x > 0.3) {
    // a nesting doll: the body swells under a round head (street.md 4.5)
    round1 = true;
    float hd = (hy - 0.83) / 0.17;
    hw = hy < 0.7 ? 0.2 + 0.22 * sin(3.1416 * (0.12 + 0.8 * hy / 0.7)) : 0.04 + 0.24 * sqrt(max(1.0 - hd * hd, 0.0));
  } else if (trade == 14) hw = 0.3;
  float item = facIn(fx, 0.515 - hw, 0.515 + hw, ex) * facIn(fy, 0.05, top, ey) * there;
  vec3 ic;
  if (trade == 4) ic = 0.12 + 0.45 * vec3(h2.x, fract(h2.x * 5.3 + 0.2) * 0.8, fract(h2.y * 7.1) * 0.7);
  else if (trade == 5) ic = mix(vec3(0.78, 0.8, 0.8), vec3(0.45, 0.68, 0.62), step(0.6, h2.x));
  else if (trade == 10) ic = mix(vec3(0.55, 0.32, 0.13), vec3(0.72, 0.52, 0.28), h2.x);
  else if (trade == 12) ic = h2.y < 0.5 ? vec3(0.045, 0.04, 0.038) : h2.x < 0.45 ? vec3(0.24, 0.12, 0.055) : h2.x < 0.65 ? vec3(0.42, 0.31, 0.19) : h2.x < 0.85 ? vec3(0.6, 0.58, 0.54) : vec3(0.32, 0.06, 0.06);
  else if (trade == 13) {
    if (round1) {
      // the shawl red, blue, ochre or green; a pale face, an apron with a flower on the belly
      float dk = fract(h2.y * 7.3);
      ic = dk < 0.5 ? vec3(0.5, 0.045, 0.035) : dk < 0.7 ? vec3(0.05, 0.11, 0.36) : dk < 0.87 ? vec3(0.6, 0.38, 0.05) : vec3(0.06, 0.26, 0.12);
      float dx = fx - 0.515;
      float apron = 1.0 - smoothstep(0.75, 1.0, length(vec2(dx / 0.25, (hy - 0.36) / 0.24)));
      ic = mix(ic, vec3(0.74, 0.62, 0.3), apron);
      ic = mix(ic, dk < 0.5 ? vec3(0.08, 0.2, 0.42) : vec3(0.52, 0.06, 0.05), 1.0 - smoothstep(0.5, 1.0, length(vec2(dx / 0.09, (hy - 0.36) / 0.085))));
      ic = mix(ic, vec3(0.78, 0.6, 0.47), 1.0 - smoothstep(0.75, 1.0, length(vec2(dx / 0.17, (hy - 0.83) / 0.11))));
    } else {
      // lacquer boxes black with a spot of red and gold, blue and white china
      ic = h2.y < 0.55 ? mix(vec3(0.03), vec3(0.55, 0.2, 0.04), step(0.62, fract(fx * 2.0 + hy * 3.0 + h2.x * 9.0))) : mix(vec3(0.72, 0.73, 0.74), vec3(0.08, 0.16, 0.45), step(0.6, fract(fx * 3.0 - hy * 2.0 + h2.x * 7.0)));
    }
  } else if (trade == 14) {
    // handsets on their stands: a dark slab, its screen lit
    float scr = step(abs(fx - 0.515), 0.24) * facIn(hy, 0.07, 0.93, 0.03);
    ic = mix(vec3(0.025), mix(vec3(0.1, 0.2, 0.42), facPackCol(h2.x), 0.45) * (0.6 + 0.6 * hy), scr);
  }
  else {
    // bottles green, brown or clear; packs in the colours of print, dulled by the lamps
    ic = round1 && trade == 1 ? mix(vec3(0.05, 0.1, 0.045), h2.y < 0.55 ? vec3(0.16, 0.07, 0.025) : vec3(0.42, 0.44, 0.42), step(0.35, h2.y)) : facPackCol(h2.x);
    if (trade == 0) ic = mix(ic, h2.y < 0.5 ? vec3(0.62, 0.6, 0.55) : vec3(0.3, 0.2, 0.12), 0.55);
    ic = mix(vec3(dot(ic, vec3(0.33))), ic, 0.62);
  }
  // round tops of loaves and shoes, a label on packs, the light falls from above
  if (trade == 10 || trade == 12) item *= smoothstep(0.0, 0.25, 1.0 - abs(fx - 0.5) * 1.6 - max(fy - 0.12, 0.0) * 1.7);
  else if (trade == 13 || trade == 14) {
    float ax = abs(fx - 0.515) / max(hw, 0.05);
    if (round1) ic *= 1.0 - 0.45 * ax * ax * (1.0 - smoothstep(0.004, 0.02, w));
  } else {
    ic *= 0.72 + 0.5 * step(0.4, fract(h2.y * 9.0 + hy * 0.8));
    if (w < 0.012) {
      // near by: a label with its lines, the turn of a bottle, the edge of a box
      float nr = 1.0 - smoothstep(0.004, 0.012, w);
      float lab = facIn(hy, 0.24, 0.56, 0.02) * step(abs(fx - 0.515), hw * 0.8);
      float ln = step(0.55, fract(hy * 17.0)) * step(abs(fx - 0.515), hw * (0.35 + 0.35 * vwHash12(vec2(floor(hy * 17.0), ci))));
      if (trade != 4) ic = mix(ic, mix(vec3(0.66, 0.63, 0.56), ic * 0.35, ln * 0.7), lab * nr * step(0.3, h2.y));
      float ax = abs(fx - 0.515) / max(hw, 0.05);
      ic *= 1.0 - nr * (round1 ? 0.5 * ax * ax : 0.3 * smoothstep(0.8, 1.0, ax));
      if (round1) ic += nr * 0.12 * (1.0 - smoothstep(0.05, 0.12, abs((fx - 0.515) / max(hw, 0.05) + 0.4)));
    }
  }
  ic *= 0.75 + 0.35 * clamp(fy / top, 0.0, 1.0);
  vec3 c = back * (0.5 + 0.3 * fy);
  c = mix(c, ic, item);
  vec3 mean = mix(back * 0.6, trade == 4 ? vec3(0.27, 0.21, 0.17) : trade == 5 ? vec3(0.62, 0.72, 0.7) : trade == 10 ? vec3(0.5, 0.35, 0.19) : trade == 13 ? vec3(0.46, 0.27, 0.2) : trade == 14 ? vec3(0.2, 0.22, 0.26) : vec3(0.42, 0.4, 0.38), 0.55);
  c = mix(c, mean, av);
  float board = 1.0 - smoothstep(0.045 - ey * 0.5, 0.045 + ey * 0.5, fy);
  cov = max(mix(item, 0.5, av), board);
  return mix(c, trade == 4 ? vec3(0.22, 0.13, 0.07) : vec3(0.62, 0.6, 0.56), board * (1.0 - 0.5 * av));
}
// Dyed cloth: navy, wine, olive, camel, dusty blue, now and then a brighter one.
vec3 facCloth(float g) {
  float f = fract(g);
  return f < 0.2 ? vec3(0.045, 0.06, 0.12) : f < 0.36 ? vec3(0.23, 0.05, 0.06) : f < 0.52 ? vec3(0.16, 0.17, 0.08) : f < 0.7 ? vec3(0.4, 0.27, 0.14)
    : f < 0.86 ? vec3(0.2, 0.28, 0.36) : f < 0.93 ? vec3(0.5, 0.12, 0.1) : vec3(0.55, 0.48, 0.2);
}
// Clothes on a rail at height 1.55 over the floor. Returns coverage.
float facRail(vec2 q, float s, float w, out vec3 col) {
  float iw = 0.055 + 0.03 * fract(s * 3.1);
  float ix = q.x / iw;
  vec2 h2 = vwHash22(vec2(floor(ix * 0.5) + 0.5, s + 0.7));
  float lo = 0.5 + 0.45 * h2.x;
  float fx = abs(fract(ix) - 0.5);
  float av = smoothstep(0.3, 0.8, w / iw);
  col = (h2.y < 0.45 ? vec3(0.05 + 0.3 * fract(h2.y * 9.0)) : h2.y < 0.65 ? vec3(0.62, 0.56, 0.45) : facCloth(h2.y * 5.0));
  col *= mix(1.0 - 0.9 * fx, 0.7, av);
  col = mix(col, vec3(0.25, 0.23, 0.22), av * 0.7);
  float a = facIn(q.y, lo, 1.5, w) * (0.93 - 0.1 * av);
  float rail = facLine(abs(q.y - 1.56), 0.012, w);
  col = mix(col, vec3(0.5, 0.5, 0.48), rail);
  return max(a, rail);
}
// A standing figure from the front, q metres from the point between its feet: a mannequin (doll) at the glass or a
// person in the shop. g: its number. Returns coverage.
float facFigure(vec2 q, float g, bool doll, float w, out vec3 col) {
  col = vec3(0.0);
  if (abs(q.x) > 0.42 || q.y < -0.02 || q.y > 1.95) return 0.0;
  float hs = 1.76 / (doll ? 1.8 : 1.6 + 0.2 * fract(g * 7.1));
  vec2 s = q * hs;
  float lean = 0.02 * sin(g * 40.0);
  float ax = abs(s.x - lean * s.y);
  float y = s.y;
  float skirt = step(fract(g * 3.3), 0.5);
  float hem = 0.42 + 0.35 * fract(g * 5.7);
  // half width of the body by height
  float hw = mix(0.165, 0.125, smoothstep(0.92, 1.12, y));
  hw = mix(hw, 0.185, smoothstep(1.12, 1.36, y));
  hw = mix(hw, 0.045, smoothstep(1.4, 1.5, y));
  float body = max(ax - hw, max(0.86 - y, y - 1.56));
  float sk = max(ax - mix(0.24, 0.14, smoothstep(hem, 1.08, y)), max(hem - y, y - 1.1));
  float leg = max(abs(ax - 0.085) - 0.035 - 0.035 * y, y - 0.92);
  float arm = max(abs(ax - 0.21 - 0.06 * (1.42 - y)) - 0.036, max(0.78 - y, y - 1.41));
  float head = (length(vec2(ax, (y - 1.655) * 0.74)) - 0.078);
  if (doll && fract(g * 11.3) < 0.35) head = 1.0;
  float d = min(min(body, arm), min(leg, head));
  if (skirt > 0.5) d = min(d, sk);
  vec3 skin = doll ? (fract(g * 13.7) < 0.7 ? vec3(0.72, 0.7, 0.67) : vec3(0.06)) : vec3(0.55, 0.37, 0.28);
  float g1 = fract(g * 17.3);
  vec3 cloth = g1 < 0.3 ? vec3(0.06, 0.06, 0.075) : g1 < 0.5 ? vec3(0.66, 0.62, 0.54) : facCloth(g * 23.1);
  vec3 low = skirt > 0.5 ? skin : fract(g * 29.7) < 0.6 ? vec3(0.05, 0.06, 0.09) : vec3(0.34, 0.29, 0.22);
  float isLow = step(y, 0.9) * (1.0 - skirt * step(hem, y));
  col = mix(cloth, low, isLow);
  if (y > 1.5) col = skin;
  if (!doll) {
    // people have hair, longer on half of them, a collar and hands
    float side = fract(g * 37.0) < 0.5 ? 0.05 : -0.05;
    float hairTop = 1.695 - 1.2 * max(ax - 0.035, 0.0) + side * 0.15 * s.x / 0.08;
    bool lng = skirt > 0.5 && ax > 0.05 && y > 1.5;
    if (y > hairTop || lng) col = vec3(0.07, 0.045, 0.03) * (1.0 + fract(g * 31.0) * 4.5);
    else if (y > 1.56) col = mix(col, vec3(0.12, 0.07, 0.05), (1.0 - smoothstep(0.004, 0.012, w)) * (facRect(vec2(ax, y), vec2(0.03, 1.665), vec2(0.011, 0.005), w) + 0.5 * facRect(vec2(ax, y), vec2(0.0, 1.615), vec2(0.02, 0.004), w)));
    if (y > 1.36 && y < 1.5 && ax < 0.055 - 0.35 * (1.48 - y)) col = skin;
    if (ax > 0.19 && y < 0.87) col = skin;
  }
  if (y < 0.06) col = vec3(0.05);
  // rounded: darker to the edges, folds
  col *= 0.68 + 0.42 * smoothstep(0.0, 0.09, -d) - 0.12 * step(y, 1.4) * (0.5 + 0.5 * sin(s.x * 55.0 + y * 6.0 + g * 9.0)) * step(w, 0.012);
  return 1.0 - smoothstep(-w, w, d / hs);
}
// A plant or a bouquet: a crown of leaves and flowers of radius r over q = (0, 0). fl: share of flowers.
float facBunch(vec2 q, vec2 r, float g, float fl, float w, out vec3 col) {
  vec2 d = q / r;
  float l = length(d);
  col = vec3(0.05, 0.1, 0.035);
  if (l > 1.5) return 0.0;
  float n = vwNoise2(q * 26.0 + g * 37.0);
  float n2 = vwNoise2(q * 61.0 + g * 11.0);
  float a = 1.0 - smoothstep(0.92 - w * 6.0, 0.96 + w * 6.0, l + 0.75 * (n - 0.5) + 0.35 * (n2 - 0.5));
  col = mix(vec3(0.03, 0.065, 0.02), vec3(0.12, 0.2, 0.06), n2) * (0.65 + 0.5 * clamp(d.y * 0.5 + 0.5, 0.0, 1.0));
  if (fl > 0.0) {
    vec2 c = floor(q * 17.0 + g * 5.0);
    vec2 f = fract(q * 17.0 + g * 5.0) - 0.5;
    float hc = vwHash12(c + g * 3.0);
    vec3 fc = hc < 0.35 ? vec3(0.8, 0.77, 0.7) : hc < 0.6 ? vec3(0.7, 0.13, 0.2) : hc < 0.8 ? vec3(0.78, 0.42, 0.5) : vec3(0.8, 0.55, 0.1);
    col = mix(col, fc * (0.7 + 0.4 * n2), step(fract(hc * 7.7), fl) * (1.0 - smoothstep(0.3, 0.46, length(f))));
  }
  return a;
}
// A shop behind its window. p, size: the opening; floorY: the floor of the shop below its lower edge; ten: number of
// the tenant 0..1, nth: which of its windows; night 0..1; glassA: things stuck on the glass or standing at it, lit by
// the light of the street (rgb their colour, a how much of the room they hide). Returns the light that comes out of
// the room for lamps of brightness 1; sky: the daylight that falls in at the glass.
vec3 facShop(vec2 p, vec2 size, vec2 k, int trade, float nth, float ten, float px, float ik, float floorY, bool door, vec3 lampCol, float lampK, vec3 sky, out vec4 front) {
  vec3 t = vec3(fract(ten * 7.13 + 0.17), fract(ten * 23.7 + 0.41), fract(ten * 61.3 + 0.07));
  float wn = fract(ten * 91.7 + nth * 0.381966 + 0.2);
  float wm = fract(ten * 37.9 + nth * 0.754877 + 0.6);
  // the colour of the firm: red, blue, green, ochre, plum or black, none of them loud
  vec3 accent = t.z < 0.2 ? vec3(0.36, 0.05, 0.045) : t.z < 0.4 ? vec3(0.05, 0.12, 0.26) : t.z < 0.58 ? vec3(0.07, 0.2, 0.11)
    : t.z < 0.72 ? vec3(0.45, 0.28, 0.07) : t.z < 0.86 ? vec3(0.22, 0.07, 0.16) : vec3(0.06);
  front = vec4(0.0);
#if FAC_DETAIL > 1
  // What stands and hangs at the glass comes first: where it covers the pixel nothing is seen of the room
  if (!door) {
    float cov;
  // ---- the display on its deck behind the glass
  float dk = 0.04 + 0.16 * t.y;
  float dd = 0.75 + 0.25 * t.x; // depth of the deck
  bool deck = trade != 6 && trade != 8 && trade != 11;
  vec3 deckCol = trade == 4 || trade == 10 ? vec3(0.42, 0.27, 0.14) : trade == 3 ? vec3(0.4, 0.42, 0.38) : mix(vec3(0.72, 0.71, 0.68), accent * 0.7, 0.35 * step(0.6, t.z));
  float zDeck = p.y <= dk ? 0.02 : k.y < -1e-3 ? (dk - p.y) / k.y : 99.0;
  if (deck) {
    // a board closes the back of some displays, hung with a picture in the colour of the shop
    float bh = dk + (t.z < 0.22 ? 0.9 + 0.5 * t.x : 0.0);
    vec2 r = p + k * dd;
    float wb = px * (1.0 + dd * ik);
    if (bh > 0.5 && zDeck > dd) {
      float a = 1.0 - smoothstep(bh - wb, bh + wb, r.y);
      vec3 bc = mix(vec3(0.56, 0.53, 0.48), mix(vec3(dot(accent, vec3(0.33))), accent, 0.7) * 0.7, step(0.35, fract(t.z * 9.0)));
      // slats, and a poster with a picture of what is sold
      bc *= 0.9 + 0.1 * smoothstep(0.03, 0.06, abs(fract(r.x / 0.13) - 0.5) + wb);
      vec2 ph = vec2(min(0.5, 0.3 * size.x), 0.3 * bh);
      vec2 pc = vec2(r.x - (0.3 + 0.4 * wm) * size.x, r.y - dk - 0.55 * (bh - dk)) / ph;
      // a poster: a block of colour with a pale disc, a headline and lines under it
      vec3 pic = mix(vec3(0.64, 0.62, 0.56), accent, step(-0.1, pc.y));
      pic = mix(pic, vec3(0.66, 0.6, 0.48), 1.0 - smoothstep(0.36, 0.4, length(vec2(pc.x - 0.25, (pc.y - 0.45) * ph.y / ph.x))));
      float ink = max(facRect(pc, vec2(-0.1, -0.32), vec2(0.7, 0.09), 0.02), step(0.5, fract(pc.y / 0.11)) * step(pc.y, -0.5) * step(-0.85, pc.y) * step(abs(pc.x + 0.2), 0.6) * 0.6);
      pic = mix(pic, vec3(0.1), ink * (1.0 - smoothstep(0.02, 0.05, wb)));
      bc = mix(bc, pic, facRect(pc, vec2(0.0), vec2(1.0), wb / ph.y));
      front = vec4(bc * 0.8, a);
    }
    if (zDeck < dd) {
      // the deck itself, darker toward the back and where things stand on it
      front = vec4(deckCol * (p.y <= dk ? 0.62 : 0.95 - 0.3 * zDeck / dd), 1.0);
    }
  }
  float zd = 0.38 + 0.12 * wm;
  if (zDeck > zd || !deck) {
    vec2 r = p + k * zd;
    float wd = px * (1.0 + zd * ik);
    vec2 g = vec2(r.x, r.y - dk);
    vec3 fc = vec3(0.0);
    float fa = 0.0;
    if (trade == 2) {
      float n = max(1.0, floor(size.x / 0.85));
      float cw = size.x / n;
      float ci = clamp(floor(g.x / cw), 0.0, n - 1.0);
      float hi = fract(ten * 41.0 + nth * 0.618 + ci * 0.37);
      if (hi > 0.22) fa = facFigure(vec2(g.x - (ci + 0.5) * cw - (hi - 0.6) * 0.2, g.y), hi, true, wd, fc);
      else {
        // a low cube with a bag or folded clothes
        fa = facRect(g, vec2((ci + 0.5) * cw, 0.22), vec2(0.2, 0.22), wd);
        fc = vec3(0.7);
        float a2 = facRect(g, vec2((ci + 0.5) * cw, 0.55), vec2(0.13, 0.1), wd);
        fc = mix(fc, accent * 0.7, a2);
        fa = max(fa, a2);
      }
    } else if (trade == 3) {
      for (int i = 0; i < 2; i++) {
        float cw = i == 0 ? 0.5 : 0.36;
        float ci = floor(g.x / cw + float(i) * 0.4);
        float hi = vwHash12(vec2(ci + 0.5 + float(i) * 17.0, ten * 53.0 + nth));
        vec2 r2 = vec2((fract(g.x / cw + float(i) * 0.4) - 0.5) * cw, g.y - (i == 0 ? 0.62 : 0.34) - 0.45 * hi * (i == 0 ? 1.0 : 0.3));
        vec3 bc;
        float a = facBunch(r2, vec2(0.6 * cw, i == 0 ? 0.33 : 0.19), hi, i == 0 ? 0.25 : 0.75, wd, bc);
        float pot = facRect(vec2(r2.x, g.y), vec2(0.0, 0.13), vec2(0.13 - 0.05 * float(i) + 0.12 * g.y, 0.13), wd);
        bc = mix(bc, hi < 0.5 ? vec3(0.45, 0.46, 0.45) : vec3(0.4, 0.2, 0.12), pot * (1.0 - a));
        a = max(a, pot);
        fc = mix(fc, bc, a);
        fa = max(fa, a);
      }
    } else if (trade == 1 || trade == 0 || trade == 12 || trade == 10 || trade == 5 || trade == 4 || trade == 13 || trade == 14) {
      // steps or glass shelves with goods, their outline uneven from window to window
      float hgt = (trade == 0 || trade == 12 || trade == 13 ? 1.45 : trade == 1 && wn > 0.55 ? 1.12 : 0.74);
      float x0 = size.x * 0.08 * wm;
      float x1 = size.x * (1.0 - 0.25 * wn);
      float stepH = hgt - 0.37 * floor(2.99 * vwHash12(vec2(floor(g.x / 0.62 + wm), ten * 19.0 + nth)));
      vec2 sq = vec2(g.x + 0.7 * nth, g.y);
      fc = facShelf(sq, trade, ten * 77.0 + nth, deckCol, wd, cov);
      fa = facIn(g.x, x0, x1, wd) * (1.0 - smoothstep(stepH - wd, stepH + wd, g.y));
      if (trade == 0 || trade == 12 || trade == 13) fa *= max(cov, 0.12); // glass shelves: only the goods and the edge of the glass
    } else if (trade == 7 || trade == 9) {
      // a poster on a stand; in a salon a picture of its goods
      float cx = size.x * (0.3 + 0.4 * wn);
      vec2 hs = vec2(min(0.42, size.x * 0.3), min(0.6, size.y * 0.27));
      vec2 pc = g - vec2(cx, 0.35 + hs.y);
      fa = facRect(pc, vec2(0.0), hs, wd);
      fc = mix(vec3(0.76, 0.75, 0.73), accent, trade == 7 ? step(pc.y, -0.25 * hs.y) : 0.25 + 0.3 * step(pc.x, 0.0));
      if (trade == 9) {
        // a wash of two quiet colours, tall flasks on a pale shelf, the name in one line above them
        vec2 f = pc / hs;
        vec3 tint = wm < 0.3 ? vec3(0.2, 0.42, 0.4) : wm < 0.55 ? vec3(0.5, 0.3, 0.3) : wm < 0.8 ? vec3(0.32, 0.36, 0.5) : vec3(0.52, 0.42, 0.24);
        fc = mix(tint, vec3(0.72, 0.7, 0.66), smoothstep(-0.9, 0.9, f.x * 0.5 + f.y));
        fc = mix(fc, vec3(0.7, 0.68, 0.64), step(f.y, -0.62));
        for (int i = 0; i < 3; i++) {
          float fi = float(i), bh = 0.34 + 0.22 * fract(wm * 13.0 + fi * 0.43);
          vec2 b = vec2(f.x - (fi - 1.0) * 0.5 - 0.1 * (wn - 0.5), f.y + 0.62);
          float fl = max(facRect(b, vec2(0.0, bh * 0.5), vec2(0.13 + 0.05 * fract(wm * 7.0 + fi * 0.31), bh * 0.5), wd / hs.x), facRect(b, vec2(0.0, bh + 0.07), vec2(0.05, 0.08), wd / hs.x));
          fc = mix(fc, mix(tint * 0.45, vec3(0.62, 0.52, 0.3), step(bh, b.y)), fl);
        }
        fc = mix(fc, tint * 0.35, facRect(f, vec2(0.0, 0.62), vec2(0.5, 0.035), wd / hs.y) * (1.0 - smoothstep(0.02, 0.05, wd)));
      } else {
        float ln = step(abs(pc.x), hs.x * 0.7) * step(0.5, fract(pc.y / 0.07)) * step(0.0, pc.y) * step(pc.y, hs.y * 0.7);
        fc = mix(fc, vec3(0.2), ln * 0.6 * (1.0 - smoothstep(0.015, 0.03, wd)));
      }
      fc *= 1.0 - 0.6 * facRect(pc, vec2(0.0), hs + 0.02, wd) * (1.0 - facRect(pc, vec2(0.0), hs - 0.012, wd));
    } else if (trade == 6 || trade == 11) {
      // a table at the window with a guest, a plant on the sill
      float ug = r.y - floorY;
      float cx = size.x * (0.35 + 0.3 * wn);
      float mx = r.x - cx;
      float table = max(facRect(vec2(mx, ug), vec2(0.0, 0.76), vec2(0.38, 0.02), wd), facRect(vec2(mx, ug), vec2(0.13 * (wm - 0.5), 0.83), vec2(0.035, 0.045), wd));
      vec3 pc;
      float who = facFigure(vec2(abs(mx) < 2.0 ? mx + (wn < 0.5 ? 0.6 : -0.6) : 9.0, ug + 0.42), wm, false, wd, pc) * step(wm, 0.6);
      fc = mix(pc, mix(vec3(0.4, 0.26, 0.14), vec3(0.75), step(0.785, ug)), table);
      fa = max(who, table);
      vec3 bc;
      float gx = wn < 0.5 ? size.x - 0.25 : 0.25;
      float a = facBunch(vec2(r.x - gx, r.y - 0.42), vec2(0.2, 0.33), wm, 0.0, wd, bc) * step(0.45, t.y);
      float pot = facRect(r, vec2(gx, 0.08), vec2(0.1, 0.08), wd) * step(0.45, t.y);
      fc = mix(fc, mix(vec3(0.5, 0.48, 0.44), bc, a), max(a, pot));
      fa = max(fa, max(a, pot));
    }
    front = mix(front, vec4(fc, 1.0), fa);
  }
  // ---- cloth, film and paper at the glass itself
  if (trade == 6 && t.z < 0.38) {
    // half curtains on a brass rod
    float ch = 0.7 + 0.35 * t.x;
    float fold = 0.8 + 0.19 * sin(p.x * 52.0 + 2.4 * sin(p.x * 9.0 + ten * 30.0) + 0.6 * sin(p.y * 4.0 + p.x * 5.0)) * (1.0 - smoothstep(0.015, 0.04, px));
    fold *= 0.82 + 0.18 * smoothstep(0.0, 0.25, ch - p.y);
    float a = (1.0 - smoothstep(ch - px, ch + px, p.y)) * 0.92;
    front = mix(front, vec4((t.x < 0.5 ? vec3(0.66, 0.62, 0.53) : t.x < 0.75 ? vec3(0.24, 0.045, 0.04) : vec3(0.1, 0.15, 0.1)) * fold, 1.0), a);
    front = mix(front, vec4(0.5, 0.36, 0.14, 1.0), facLine(abs(p.y - ch - 0.02), 0.012, px));
  } else if (trade == 11 && t.x < 0.7) {
    float edge = min(p.x, size.x - p.x);
    float a = 1.0 - smoothstep(0.24 + 0.1 * p.y / size.y - px, 0.24 + 0.1 * p.y / size.y + px, edge);
    front = mix(front, vec4((t.y < 0.5 ? vec3(0.26, 0.06, 0.05) : vec3(0.36, 0.29, 0.18)) * (0.72 + 0.3 * sin(p.x * 60.0) * (1.0 - smoothstep(0.012, 0.03, px))), 1.0), a * 0.95);
  } else if ((trade == 7 || trade == 9 || trade == 5) && t.x < 0.6) {
    // frosted film with a stripe in the colour of the firm
    float fh = 0.55 + 0.5 * t.y;
    front = mix(front, vec4(0.66, 0.68, 0.69, 1.0), 0.8 * (1.0 - smoothstep(fh - px, fh + px, p.y)));
    front = mix(front, vec4(accent, 1.0), facLine(abs(p.y - fh - 0.06), 0.03, px));
  } else if (trade == 8) {
    // empty premises: the glass papered over from inside, or bare with a notice
    if (t.x < 0.55) {
      vec2 sh = vec2(0.62, 0.86);
      vec2 g = vec2(p.x + 0.13 * floor(p.y / sh.y), p.y) / sh;
      vec2 f = abs(fract(g) - 0.5);
      float seam = max(facLine((0.5 - f.x) * sh.x, 0.004, px), facLine((0.5 - f.y) * sh.y, 0.004, px));
      float gap = step(vwHash12(floor(g) + ten * 91.0 + nth), 0.12);
      front = mix(front, vec4(vec3(0.6, 0.56, 0.48) * (0.88 + 0.18 * vwHash12(floor(g) + ten * 13.0)) * (1.0 - 0.25 * seam), 1.0), 0.96 * (1.0 - gap));
    }
    if (nth < 0.5 || wn < 0.5) {
      vec2 pc = p - vec2(0.5 * size.x, min(1.25, 0.55 * size.y));
      float a = facRect(pc, vec2(0.0), vec2(0.42, 0.29), px);
      vec3 pcol = mix(vec3(0.82, 0.8, 0.76), vec3(0.62, 0.05, 0.05), step(0.06, pc.y));
      pcol = mix(pcol, vec3(0.15), step(abs(pc.x), 0.3) * step(0.55, fract(pc.y / 0.085)) * step(pc.y, 0.02) * step(-0.24, pc.y) * 0.8);
      front = mix(front, vec4(pcol, 1.0), a);
    }
  }
  // opening hours and stickers by the edge of the first window of a shop, a poster on some others
  if (nth < 0.5 && trade != 8) {
    float sx = wn < 0.5 ? 0.24 : size.x - 0.24;
    vec2 pc = p - vec2(sx, 0.92);
    float a = facRect(pc, vec2(0.0), vec2(0.095, 0.125), px);
    float ln = step(abs(pc.x), 0.07) * step(0.5, fract(pc.y / 0.026)) * step(-0.1, pc.y) * step(pc.y, 0.1);
    front = mix(front, vec4(mix(vec3(0.8), vec3(0.25), ln * 0.7 * (1.0 - smoothstep(0.006, 0.013, px))), 1.0), a);
    for (int i = 0; i < 3; i++) {
      vec2 sc = p - vec2(sx + (float(i) - 1.0) * 0.1, 0.69 - 0.015 * float(i % 2));
      float hs = fract(ten * 71.0 + float(i) * 0.41);
      float s1 = hs < 0.5 ? 1.0 - smoothstep(0.038 - px, 0.038 + px, length(sc)) : facRect(sc, vec2(0.0), vec2(0.036, 0.026), px);
      front = mix(front, vec4(facPackCol(0.5 + 0.5 * fract(hs * 5.3)), 1.0), s1);
    }
  } else if ((trade == 1 || trade == 0 || trade == 5 || trade == 14) && wn < 0.4) {
    vec2 pc = p - vec2(size.x * (0.25 + 0.5 * wm), 1.3);
    float a = facRect(pc, vec2(0.0), vec2(0.21, 0.297), px);
    vec3 pcol = mix(mix(vec3(0.8, 0.79, 0.76), accent, step(0.08, pc.y)), facPackCol(fract(wm * 9.0)), 1.0 - smoothstep(0.1 - px, 0.1 + px, length(pc + vec2(0.0, 0.08))));
    front = mix(front, vec4(pcol, 1.0), a);
  }
    if (front.a > 0.995) return vec3(0.0);
  }
#endif
  // ---- the box: walls, floor, ceiling
  float D = 2.7 + 2.2 * t.x;
  vec4 b = vec4(-0.35 - 1.3 * wn, floorY, size.x + 0.35 + 1.3 * wm, size.y + 0.12 + 0.35 * t.y);
  int face;
  float z = facBox(p, k, b, D, face);
  vec3 q = vec3(p + k * z, z);
  float w = px * (1.0 + z * ik);
  float up = q.y - floorY;
  vec3 wall = trade == 6 ? (t.x < 0.35 ? vec3(0.32, 0.21, 0.155) : t.x < 0.6 ? vec3(0.13, 0.2, 0.16) : vec3(0.62, 0.55, 0.42))
    : trade == 8 ? vec3(0.42, 0.41, 0.38) : trade == 4 ? vec3(0.45, 0.34, 0.22) : trade == 5 ? vec3(0.72, 0.78, 0.76)
    : trade == 2 && t.x > 0.7 ? vec3(0.15, 0.15, 0.16) : trade == 11 ? vec3(0.56, 0.47, 0.35) : mix(vec3(0.74, 0.72, 0.67), vec3(0.66, 0.69, 0.71), t.y);
  vec3 c = wall;
  float glow = 0.0;
  float cov;
  // shelves: where the ray meets them, their goods, a number, the colour behind, the light on them. facShelf is long:
  // one call serves the walls, the bar and the stands in the middle
  vec2 sq = vec2(0.0);
  int st = trade;
  float sn = 0.0;
  vec3 sb = wall;
  float sw = w;
  float sk = 0.0;
  bool shelves = trade == 0 || trade == 1 || trade == 4 || trade == 5 || trade == 10 || trade == 12 || trade == 13;
  if (face == 3) {
    // ceiling: white or painted dark, spotlights on tracks or panels of light
    c = trade == 6 && t.y > 0.4 ? vec3(0.12) : vec3(0.7);
    vec2 g = vec2(q.x / 1.15 + t.z * 3.0, z / 1.05 + 0.5);
    if (trade == 5 || trade == 7 || trade == 14 || (trade == 1 && t.x < 0.6)) {
      glow = facRect(abs(fract(g) - 0.5), vec2(0.0), vec2(0.36, 0.13), w) * 1.6;
    } else {
      vec2 f = (fract(g) - 0.5) * vec2(1.15, 1.05);
      glow = (1.0 - smoothstep(0.05 - w, 0.05 + w, length(f))) * min(1.0, 0.0025 / max(w * w, 1e-6)) * 4.0 + 0.25 * exp(-dot(f, f) * 30.0);
    }
  } else if (face == 2) {
    // floor: tiles, boards or carpet, with a soft shine of the lamps
    bool wood = trade == 6 || trade == 4 || trade == 10 || trade == 11 || t.z < 0.25;
    vec2 g = wood ? vec2(q.x / 0.14, z / 1.1 + 0.37 * floor(q.x / 0.14)) : vec2(q.x, z) / 0.45;
    vec2 f = abs(fract(g) - 0.5);
    float line = max(smoothstep(0.47, 0.5, f.x), smoothstep(wood ? 0.49 : 0.47, 0.5, f.y)) * (1.0 - smoothstep(0.01, 0.03, w));
    c = wood ? vec3(0.34, 0.2, 0.1) * (0.8 + 0.4 * vwHash12(floor(g))) : vec3(0.42, 0.41, 0.39) * (0.94 + 0.12 * vwHash12(floor(g)));
    c *= 1.0 - 0.3 * line;
    if (trade == 8) c = vec3(0.25, 0.24, 0.22);
  } else {
    float along = face == 0 ? q.x : z;
    float s = ten * 57.0 + (face == 0 ? 0.0 : q.x > 0.5 * size.x ? 3.0 : 7.0);
    if (shelves && up < 2.25) {
      sq = vec2(along, up);
      sn = s;
      sk = 1.0;
    }
    else if (trade == 2 && up < 2.3) {
      vec3 rc;
      float hi = step(1.62, up) * step(0.4, t.y);
      float a = facRail(vec2(along + s, hi > 0.5 ? up - 0.72 : up), s + hi, w, rc);
      c = mix(c, rc, a * step(0.12, fract(along / 1.7 + t.x)));
    } else if (trade == 3) {
      // green stands with buckets
      vec3 bc;
      float cl = floor(along / 0.42);
      float a = facBunch(vec2((fract(along / 0.42) - 0.5) * 0.42, fract(up / 0.75) * 0.75 - 0.42), vec2(0.24, 0.3), fract(cl * 0.37 + floor(up / 0.75) * 0.61 + ten), 0.5, w, bc);
      c = mix(c, bc, a * step(up, 2.2));
      c = mix(c, vec3(0.2, 0.22, 0.2), step(fract(up / 0.75) * 0.75, 0.12) * step(up, 2.2) * 0.8);
    } else if (trade == 6 || trade == 11) {
      // panelling to the waist, pictures, behind the bar rows of bottles
      c = mix(c, c * 0.45 + vec3(0.06, 0.035, 0.02), step(up, 1.0));
      c *= 1.0 - 0.3 * facLine(abs(up - 1.0), 0.02, w);
      if (face == 0 && trade == 6 && up > 1.25 && up < 2.3 && fract(t.y * 5.0) < 0.6) {
        sq = vec2(along * 0.8, up);
        st = 1;
        sn = s;
        sb = vec3(0.2, 0.13, 0.09);
        sk = 0.8;
      } else {
        float cell = floor(along / 1.05);
        float hp = vwHash12(vec2(cell + 0.5, s));
        vec2 pc = vec2((fract(along / 1.05) - 0.5) * 1.05, up - 1.65);
        vec2 ph = vec2(0.2 + 0.16 * hp, 0.22 + 0.12 * fract(hp * 7.0));
        c = mix(c, hp < 0.5 ? vec3(0.06, 0.05, 0.04) : vec3(0.5, 0.38, 0.18), facRect(pc, vec2(0.0), ph, w));
        c = mix(c, mix(vec3(0.6, 0.57, 0.5), facPackCol(hp) * 0.7, 0.6), facRect(pc, vec2(0.0), ph - 0.045, w));
      }
    } else if (trade == 7 || trade == 9) {
      // a panel in the colour of the firm, posters or mirrors
      c = mix(c, accent * 0.8, face == 0 ? facIn(up, 1.9, 2.35, w) : 0.0);
      float cell = floor(along / 1.2);
      vec2 pc = vec2((fract(along / 1.2) - 0.5) * 1.2, up - 1.45);
      c = mix(c, trade == 9 ? vec3(0.78, 0.8, 0.8) : mix(vec3(0.75), accent, 0.4 * step(0.1, pc.y)), facRect(pc, vec2(0.0), vec2(0.32, trade == 9 ? 0.55 : 0.42), w));
    } else if (trade == 14) {
      // screens in a row on the wall, a band in the colour of the firm over them
      c = mix(c, accent * 0.8, face == 0 ? facIn(up, 2.05, 2.4, w) : 0.0);
      float hp = vwHash12(vec2(floor(along / 1.3) + 0.5, s));
      vec2 pc = vec2((fract(along / 1.3) - 0.5) * 1.3, up - 1.45);
      vec3 pic = mix(vec3(0.06, 0.16, 0.42), facPackCol(hp), 0.3 + 0.5 * smoothstep(-0.25, 0.25, pc.y + 0.2 * sin(pc.x * 7.0 + hp * 6.0)));
      c = mix(c, vec3(0.025), facRect(pc, vec2(0.0), vec2(0.5, 0.3), w) * step(0.15, hp));
      c = mix(c, pic * 1.3, facRect(pc, vec2(0.0), vec2(0.47, 0.27), w) * step(0.15, hp));
    } else if (trade == 8) {
      c *= 0.85 + 0.3 * vwNoise2(vec2(along, up) * 1.7 + s);
      c = mix(c, vec3(0.3, 0.29, 0.27), smoothstep(0.55, 0.6, vwNoise2(vec2(along, up) * 0.9 + s * 1.7)) * 0.6);
    }
  }
  float e = face == 0 ? min(min(q.x - b.x, b.z - q.x), min(up, b.w - q.y)) : face == 1 ? min(min(up, b.w - q.y), D - z) : min(min(q.x - b.x, b.z - q.x), D - z);
  float corner = 1.0 - 0.32 * exp(-max(e, 0.0) * 3.5);
  float zs = z; // depth of what is seen, for the daylight
  // ---- things in the middle of the shop
  float zm = 1.25 + 0.5 * t.y;
  vec3 mc = vec3(0.0);
  float ma = 0.0;
  vec2 pl = vec2(0.0); // pendant lamps: shade, cord
#if FAC_DETAIL > 1
  if (z > zm && trade != 8) {
    vec2 m = p + k * zm;
    float um = m.y - floorY;
    float wz = px * (1.0 + zm * ik);
    float stand = 0.0;
    float slot = floor(m.x / 2.1 + wn);
    float hm = vwHash12(vec2(slot + 0.5, ten * 31.0));
    float mx = (fract(m.x / 2.1 + wn) - 0.5) * 2.1;
    if (um > 0.0 && um < 1.95) {
      if ((shelves || trade == 3) && hm < 0.62) {
        bool low = trade == 4 || trade == 12 || trade == 3;
        float hgt = low ? 0.78 : 1.3;
        ma = facIn(mx, -0.7, 0.7, wz) * (1.0 - smoothstep(hgt - wz, hgt + wz, um));
        if (low) mc = mix(vec3(0.4, 0.27, 0.15), facPackCol(vwHash12(vec2(floor(mx / 0.13), slot))), step(hgt - 0.1, um));
        else {
          // the stand hides the wall behind it: its shelf is the one that is drawn
          if (ma > 0.5) {
            sq = vec2(mx + 5.0, um);
            sn = hm * 40.0;
            sw = wz;
            sk = 1.0;
            corner = 1.0;
            zs = zm;
            stand = 1.0;
          }
          ma = 0.0;
        }
      } else if (trade == 2 && hm < 0.7) {
        ma = facRail(vec2(m.x, um * 1.08), hm * 9.0, wz, mc) * facIn(mx, -0.62, 0.62, wz);
        float post = facLine(abs(abs(mx) - 0.63), 0.012, wz) * step(um, 1.45);
        mc = mix(mc, vec3(0.5), post);
        ma = max(ma, post);
      } else if (trade == 7 || trade == 9 || trade == 11 || (trade == 6 && hm < 0.4) || trade == 5 || trade == 14) {
        ma = facIn(mx, -0.95, 0.95, wz) * (1.0 - smoothstep(1.04 - wz, 1.04 + wz, um));
        mc = mix(trade == 6 || trade == 11 ? vec3(0.22, 0.12, 0.06) : mix(vec3(0.6), accent, 0.35), vec3(0.7, 0.68, 0.64), step(0.98, um));
      } else if (trade == 6) {
        // a table with two chairs
        float table = max(facRect(vec2(mx, um), vec2(0.0, 0.74), vec2(0.36, 0.018), wz), facLine(abs(mx), 0.025, wz) * step(um, 0.74));
        float chair = max(facRect(vec2(abs(mx), um), vec2(0.62, 0.66), vec2(0.17, 0.22), wz), facRect(vec2(abs(mx), um), vec2(0.62, 0.22), vec2(0.16, 0.2), wz) * step(0.13, abs(abs(mx) - 0.62)));
        ma = max(table, chair);
        mc = mix(vec3(0.1, 0.06, 0.04), vec3(0.45, 0.3, 0.17), table);
      }
      // somebody in the shop
      float hp = fract(hm * 13.7 + t.z);
      if (hp < 0.36) {
        vec3 fc;
        float fa = facFigure(vec2(mx - (hp - 0.18) * 3.0, um - (trade == 6 ? -0.42 : 0.0)), fract(hm * 7.7), false, wz, fc) * (1.0 - max(ma, stand));
        mc = mix(mc, fc, fa);
        ma = max(ma, fa);
      }
    }
    glow *= 1.0 - max(ma, stand);
    zs = mix(zs, zm, ma);
    // pendant lamps over the tables and the bar
    if (trade == 6 || trade == 10 || trade == 11) {
      float px1 = (fract(m.x / 0.95 + t.x) - 0.5) * 0.95;
      float ly = b.w - floorY - 0.75 - 0.35 * t.y;
      float r = 0.09 + 0.06 * t.z;
      vec2 d = vec2(px1, um - ly);
      float shade = (1.0 - smoothstep(r - wz, r + wz, max(length(d), -d.y * 2.0 + 0.3 * r)));
      pl = vec2(shade, facLine(abs(px1), 0.006, wz) * step(ly, um));
      glow = max(glow * (1.0 - shade), facRect(d, vec2(0.0, -0.02), vec2(r * 0.7, 0.022), wz) * 3.0 + 0.5 * shade * step(0.5, t.x));
    }
  }
#endif
  if (sk > 0.0) c = facShelf(sq, st, sn, sb, sw, cov) * sk;
  c = mix(c * corner, mc, ma);
  c = mix(mix(c, vec3(0.08), pl.y), accent * 0.4 + 0.1, pl.x);
  // ---- light: lamps, stronger under the ceiling, and the day that comes in at the glass
  vec3 col = c * (lampCol * lampK * (0.62 + 0.4 * clamp((up + 0.2) / 2.6, 0.0, 1.0)) * (trade == 8 ? 0.25 : 1.0) + sky * exp(-zs * 0.75));
  col += glow * lampCol * lampK * (trade == 8 ? 0.0 : 1.0);
  return col;
}
`;
