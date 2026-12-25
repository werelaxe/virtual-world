/**
 * GLSL of a wall at 1 to 25 m (spliced into the fragment header of material.js): what one sees on plaster, brick and
 * stone near by, where the wall used to be one flat colour (docs/style/architecture.md 2.6, 5):
 *
 * - `facStreak`: where the rain washes dirt down a wall: broad zones broken into thin runs (one even noise across the wall
 *   read as the folds of a curtain);
 * - `facGroove`: a rustication joint as a channel with a dark upper and a lit lower face, not a painted line;
 * - `facPlasterNear`: uneven trowelling lit from above, grain, repaired patches in a slightly other tone, splashed dirt
 *   over the plinth; on neglected walls hairline cracks and flaking down to the undercoat and the brick, in courtyards
 *   also the rising damp and the rectangles of paint rolled over graffiti;
 * - `facBrickNear`, `facStoneNear`, `facSlab`: the face of a brick, the crystals of granite, the slabs of a plinth with
 *   their joints, stains and air vents (limestone is bedded and pitted);
 * - `facWear`: the streaks the rain leaves under window sills, at their ends and under ledges, from what emit.js `wear`
 *   wrote about the piece of wall; `facFittings`: cable boxes on yard walls, seen in depth.
 *
 * How worn a wall is: `cond` 0 fresh .. 1 tired (colors.js) and `yard` 1 for the courtyard, firewall and passage finishes.
 * Parade fronts stay clean: a fresh front gets the trowel marks, the foot splashes and a rare patch, nothing else.
 *
 * `FAC_DETAIL` (material.js): 2 everything, 1 the relief of the plaster and the joints, the dirt and the rain streaks
 * without patches, flaking, cracks, vents and boxes, 0 none of it.
 *
 * No textures here (the photographs of render/phototex.js are laid on by material.js). Each part fades out before a pixel is as wide as the part is fine, so there is no edge between a near
 * and a far wall, and nothing is computed where it cannot be seen. px: metres per pixel.
 */
export const WEAR_GLSL = /* glsl */ `
// normal of the wall and light of the sun on it, set at the top of the colour fragment (material.js):
// facSunU: from which end of the wall the sun comes, -1..1 along m.x; facRake: how much relief shows, 1..2 in raking light
float facSunU = 0.0;
float facRake = 1.0;
float facPlate(vec2 p, vec2 h, float w) {
  vec2 d = abs(p) - h;
  return (1.0 - smoothstep(-w, w, d.x)) * (1.0 - smoothstep(-w, w, d.y));
}
float facStreak(vec2 m, float seed, float px) {
  float a = vwNoise2(vec2(m.x * 0.43 + seed, m.y * 0.12));
  float b = 0.5;
#if FAC_DETAIL > 0
  float k = 1.0 - smoothstep(0.05, 0.14, px);
  if (k > 0.0) b = mix(0.5, vwNoise2(vec2(m.x * 4.7 + seed * 1.7, m.y * 0.21)) * 0.65 + vwNoise2(vec2(m.x * 13.0 + seed, m.y * 0.33)) * 0.35, k);
#endif
  return clamp((a + b - 1.0) * 0.75 + 0.5, 0.0, 1.0);
}
// Shade of a joint at the signed distance d from its axis (positive: the face that looks away from the light, half
// width hw). A far one is its mean, 0.58.
float facGroove(float d, float hw, float px) {
  float g = facLine(abs(d), hw, px);
#if FAC_DETAIL > 0
  float k = 1.0 - smoothstep(0.5 * hw, 1.4 * hw, px);
  if (k > 0.0) {
    float t = clamp(d / hw, -1.0, 1.0);
    float s = mix(mix(0.55, 1.04, max(-t, 0.0)), mix(0.27, 0.42, max(t, 0.0)), smoothstep(-0.12, 0.12, t));
    // the lower arris is worn round and catches the light
    float lip = facLine(abs(d + hw * 1.25), 0.22 * hw, px);
    return mix(1.0 - 0.42 * g, (1.0 - (1.0 - s) * g) * (1.0 + 0.09 * lip), k);
  }
#endif
  return 1.0 - 0.42 * g;
}
vec3 facPlasterNear(vec3 c, vec2 m, float y, float seed, float cond, float px, float stone, float yard) {
#if FAC_DETAIL > 0
  float kp = 1.0 - smoothstep(0.03, 0.075, px);
  if (kp <= 0.0) return c;
  if (stone < 0.5) {
    // paint a little uneven, and the hand of the plasterer: shallow waves a few decimetres wide and trowel marks,
    // light on the side that looks up or to the sun
    float dab = vwNoise2(m * vec2(1.1, 3.3) + seed * 1.3);
    c *= 1.0 + kp * 0.07 * (dab - 0.5);
    vec2 ld = vec2(-0.22 * facSunU, -0.3);
    vec2 q0 = m * vec2(1.9, 2.4) + seed * 0.7;
    c *= 1.0 + kp * 0.085 * facRake * (vwNoise2(q0) - vwNoise2(q0 - ld));
    float kt = (1.0 - smoothstep(0.012, 0.035, px)) * (1.0 - 0.6 * facPk);
    if (kt > 0.0) {
      vec2 q1 = vec2(m.x * 6.1 + m.y * 1.9, m.y * 9.3 - m.x * 1.3) + seed;
      c *= 1.0 + kt * 0.07 * facRake * (vwNoise2(q1) - vwNoise2(q1 - ld * 1.5));
    }
    float worn = max(cond, 0.6 * yard);
#if FAC_DETAIL > 1
    // a repaired patch: rare on a fresh front, one cell of wall in three on a tired one; half of them cut square
    vec2 cs = vec2(2.7, 2.3);
    vec2 g = m / cs + vec2(0.37, 0.61) * mod(seed, 53.0);
    vec2 id = floor(g);
    vec2 hp = vwHash22(id + 0.5);
    if (hp.x < 0.05 + 0.3 * worn) {
      vec2 f = (fract(g) - 0.5) * cs;
      float hq = fract(hp.x * 91.7);
      vec2 sz = vec2(0.12 + 0.6 * hp.y * hp.y, 0.1 + 0.45 * hq * hq);
      vec2 d2 = abs(f - (vec2(hq, fract(hp.y * 37.0)) - 0.5) * 0.7) - sz;
      float ragged = fract(hp.y * 7.0) < 0.5 ? 0.25 : 1.0;
      float d = length(max(d2, 0.0)) + min(max(d2.x, d2.y), 0.0) + ragged * (0.14 * (vwNoise2(m * 4.0 + seed) - 0.5) + 0.05 * (vwNoise2(m * 17.0) - 0.5));
      float w = max(px, 0.006);
      float a = (1.0 - smoothstep(-w, w, d)) * kp;
      vec3 tone = fract(hp.y * 13.0) < 0.5 ? vec3(1.1, 1.09, 1.06) : vec3(0.86, 0.87, 0.89);
      c = mix(c, c * tone, a);
      c *= 1.0 - 0.13 * facLine(abs(d), 0.004, px) * kp;
    }
    // what the janitor rolled over graffiti: rectangles with the lap marks of the roller, the paint never quite the same
    if (y < 2.6 && yard + cond > 0.9) {
      float gx = m.x / 3.3 + 0.17 * mod(seed, 71.0);
      vec2 ho = vwHash22(vec2(floor(gx) + 0.5, seed + 9.5));
      if (ho.x < 0.16 + 0.3 * yard) {
        float hr = fract(ho.x * 57.3);
        vec2 sz = vec2(0.45 + 0.75 * ho.y, 0.22 + 0.3 * hr);
        vec2 f = vec2((fract(gx) - 0.5) * 3.3, y - 1.0 - 0.5 * hr);
        f += 0.13 * (vec2(vwNoise2(vec2(m.y * 6.0, seed)), vwNoise2(vec2(m.x * 5.0, seed + 3.0))) - 0.5);
        vec2 d2 = abs(f) - sz;
        float w = max(px, 0.012);
        float a = (1.0 - smoothstep(-w, w, d2.x)) * (1.0 - smoothstep(-w, w, d2.y)) * kp;
        float lum = dot(c, vec3(0.3, 0.59, 0.11));
        vec3 pt = ho.y < 0.4 ? mix(c, vec3(lum), 0.55) * 0.82 : ho.y < 0.75 ? c * vec3(1.12, 1.08, 0.98) : vec3(lum) * vec3(0.98, 0.93, 0.82);
        float lap = facLine(abs(fract(f.y / 0.19 + 0.3) - 0.5) * 0.19, 0.008, px);
        c = mix(c, pt * (1.0 + 0.05 * lap), a * 0.85);
      }
    }
    // flaking: paint and render come off low on the wall and in a few damp zones, on some tired houses and in every
    // second courtyard; under the paint the grey undercoat, under that the brick
    if (vwHash12(vec2(seed, 41.3)) < 0.5 * yard + 0.25 * step(0.9, cond) * (1.0 - yard)) {
      float zn = max((1.0 - smoothstep(0.7, 2.0, y)) * (0.35 + 0.65 * vwNoise2(vec2(m.x * 0.55, seed))), smoothstep(0.7, 0.86, vwNoise2(m * vec2(0.17, 0.24) + seed * 5.3)));
      if (zn > 0.05) {
        vec2 q = m * vec2(1.7, 2.3) + seed * 4.1;
        float fn = vwNoise2(m * 34.0);
        float n = vwNoise2(q) * 0.62 + vwNoise2(q * 4.3) * 0.27 + fn * 0.11;
        float up = vwNoise2(q + vec2(0.0, 0.06)) * 0.62 + vwNoise2((q + vec2(0.0, 0.06)) * 4.3) * 0.27 + fn * 0.11;
        float thr = mix(0.92, 0.61, zn);
        float w = 0.006 + 0.9 * px;
        float off = smoothstep(thr - w, thr + w, n);
        float deep = smoothstep(thr + 0.1 - w, thr + 0.1 + w, n) * yard;
        vec3 under = mix(vec3(dot(c, vec3(0.33))), vec3(0.42, 0.39, 0.33), 0.6) * (0.85 + 0.25 * fn);
        float row = floor(m.y / 0.077);
        vec2 bq = vec2(m.x / 0.26 + 0.5 * mod(row, 2.0), m.y / 0.077);
        vec2 bf = fract(bq);
        float bj = max(facLine(min(bf.x, 1.0 - bf.x) * 0.26, 0.006, px), facLine(min(bf.y, 1.0 - bf.y) * 0.077, 0.006, px));
        vec3 brick = mix(vec3(0.33, 0.135, 0.085) * (0.75 + 0.5 * vwHash12(floor(bq))), vec3(0.36, 0.34, 0.29), bj * 0.75);
        vec3 cu = mix(under, brick, deep);
        // the broken edge above throws its shadow, the one below catches the light
        cu *= 1.0 - 0.42 * off * (1.0 - smoothstep(thr - w, thr + w, up));
        c *= 1.0 + 0.1 * (1.0 - off) * smoothstep(thr - w, thr + w, up);
        c = mix(c, cu, off * kp);
      }
    }
    if (yard > 0.5 && vwHash12(vec2(seed, 17.9)) < 0.6) {
      // rising damp: the wall is darker up to a wandering line with a pale rim of salt
      float yt = 0.75 + 0.7 * vwNoise2(vec2(m.x * 0.7, seed)) + 0.16 * vwNoise2(vec2(m.x * 4.0, seed + 5.0));
      c *= mix(vec3(1.0), vec3(0.8, 0.82, 0.8), kp * smoothstep(yt + 0.03, yt - 0.15, y));
      c = mix(c, vec3(dot(c, vec3(0.4))), 0.3 * kp * facLine(abs(y - yt - 0.03), 0.045, px) * dab);
    }
#endif
    // splashes and dust over the plinth, up to the height a lorry throws them
    float sp = vwNoise2(m * vec2(9.0, 12.0) + seed) * 0.6 + vwNoise2(m * vec2(31.0, 27.0)) * 0.4;
    float low = 1.0 - smoothstep(0.3, 1.7, y + 0.5 * (vwNoise2(vec2(m.x * 1.3, seed)) - 0.5));
    c *= 1.0 - kp * low * (0.1 + 0.14 * worn);
    c = mix(c, c * 0.6 + vec3(0.02, 0.018, 0.015), kp * low * smoothstep(0.62 - 0.35 * low, 0.86 - 0.3 * low, sp) * (0.4 + 0.3 * worn));
#if FAC_DETAIL > 1
    // hairline cracks on neglected walls: a wandering line down one cell in five, with a branch
    float kc = 1.0 - smoothstep(0.006, 0.015, px);
    if (kc > 0.0 && worn > 0.55) {
      vec2 cc = vec2(1.7, 1.9);
      vec2 gc = m / cc + vec2(0.23, 0.47) * mod(seed, 41.0);
      vec2 ic = floor(gc);
      vec2 hc = vwHash22(ic + 11.5);
      if (hc.x < 0.08 + 0.12 * cond + 0.12 * yard) {
        vec2 f = (fract(gc) - 0.5) * cc;
        float yy = f.y + ic.y * 3.0;
        float lean = (hc.y - 0.5) * 0.9;
        float path = lean * f.y + 0.08 * (vwNoise2(vec2(yy * 2.7, hc.x * 90.0)) - 0.5) + 0.04 * (vwNoise2(vec2(yy * 14.0, hc.y * 70.0)) - 0.5) + 0.016 * (vwNoise2(vec2(yy * 53.0, hc.y * 31.0)) - 0.5);
        float len = 0.35 + 0.5 * fract(hc.y * 7.0);
        // (it opens and closes: an even smooth line reads as a wire hanging on the wall)
        float line = facLine(abs(f.x - path), 0.0011, px) * smoothstep(0.2, 0.65, vwNoise2(vec2(yy * 7.0, hc.x * 20.0))) * (1.0 - smoothstep(len - 0.25, len, abs(f.y)));
        float br = lean * f.y - (f.y - 0.1) * 0.8 + 0.06 * (vwNoise2(vec2(yy * 9.0, hc.x * 50.0)) - 0.5);
        line = max(line, 0.8 * facLine(abs(f.x - br), 0.001, px) * step(f.y, 0.1) * (1.0 - smoothstep(0.1, 0.4, 0.1 - f.y)));
        c *= 1.0 - 0.5 * line * kc;
      }
    }
#endif
  }
  // the grain, lit from above (facPk: the photograph has its own, material.js)
  float kg = (1.0 - smoothstep(0.0035, 0.011, px)) * (1.0 - facPk);
  if (kg > 0.0) {
    vec2 q = m * 170.0;
    float e = vwNoise2(q) - vwNoise2(q + vec2(0.3, 0.6));
    vec2 q2 = m * 57.0 + 7.0;
    float e2 = vwNoise2(q2) - vwNoise2(q2 + vec2(0.25, 0.5));
    c *= 1.0 + kg * facRake * (0.15 * e * (1.0 - smoothstep(0.0015, 0.005, px)) + 0.085 * e2) * (1.0 + 1.6 * stone);
  }
#endif
  return c;
}
vec3 facBrickNear(vec3 c, vec2 f, vec2 b, vec2 m, vec2 id, float px, float cond) {
#if FAC_DETAIL > 0
  float k = 1.0 - smoothstep(0.004, 0.014, px);
  if (k <= 0.0) return c;
  // the upper edge of a brick catches the light over the recessed joint, the lower one throws a shadow in it
  float up = (1.0 - f.y) * b.y;
  float dn = f.y * b.y;
  c *= 1.0 + k * (0.16 * facLine(abs(up - 0.011), 0.004, px) - 0.24 * facLine(abs(dn - 0.004), 0.004, px));
  vec2 q = m * vec2(120.0, 150.0);
  c *= 1.0 + k * 0.26 * (vwNoise2(q) - vwNoise2(q + vec2(0.3, 0.6)));
  // some bricks burnt dark, some with a chipped corner
  float h = vwHash12(id + 3.7);
  c *= 1.0 - k * 0.25 * step(0.93, h);
  float chip = step(h, 0.12 + 0.12 * cond) * step(length(vec2(f.x * b.x, (1.0 - f.y) * b.y)), 0.022 + 0.02 * vwNoise2(m * 40.0));
  c = mix(c, c * 1.25 + 0.02, chip * k * 0.7);
#endif
  return c;
}
vec3 facStoneNear(vec3 c, vec2 m, float seed, float px, float grain) {
#if FAC_DETAIL > 0
  float k = 1.0 - smoothstep(0.003, 0.012, px);
  if (k <= 0.0) return c;
  // granite: crystals of feldspar among dark mica
  vec2 q = m * 95.0 + seed;
  float a = vwNoise2(q);
  float b = vwNoise2(q * 1.9 + 31.0);
  c = mix(c, c * vec3(1.32, 1.2, 1.12), k * grain * smoothstep(0.6, 0.75, a));
  c *= 1.0 - 0.5 * k * grain * smoothstep(0.68, 0.8, b);
#endif
  return c;
}
// The face of a plinth: slabs of stone about 1.2 m long, one or two courses, each of its own tone, their joints pointed
// and stained, dirt from the pavement below and dust on the upper edge. lime: 1 for Putilov limestone, bedded and pitted.
// top: height of the plinth (0 unknown). y: metres over the pavement.
vec3 facSlab(vec3 c, vec2 m, float y, float top, float seed, float px, float lime, float cond) {
  float bl = 1.25;
  float row = top > 0.62 && y > 0.52 * top ? 1.0 : 0.0;
  float bx = m.x / bl + seed * 0.13 + 0.45 * row;
  float fx = fract(bx);
  float dj = min(fx, 1.0 - fx) * bl;
#if FAC_DETAIL > 0
  float k = 1.0 - smoothstep(0.03, 0.08, px);
  if (top > 0.62) dj = min(dj, mix(1.0, abs(y - 0.52 * top), k));
  c *= 1.0 + k * 0.2 * (vwHash12(vec2(floor(bx), row + seed)) - 0.5);
#endif
  c *= 1.0 - 0.35 * facLine(dj, 0.008, px);
#if FAC_DETAIL > 0
  if (k <= 0.0) return c;
  // stains drawn out of the joints, a pale smear of lime here and there
  float st = vwNoise2(vec2(m.x * 7.0 + seed, y * 1.3)) * 0.6 + vwNoise2(m * vec2(2.3, 3.1) + seed) * 0.4;
  c *= 1.0 - k * (0.2 + 0.15 * cond) * smoothstep(0.52, 0.8, st);
  c *= 1.0 - k * 0.18 * exp(-dj * 22.0);
  c = mix(c, vec3(dot(c, vec3(0.45))), k * 0.35 * smoothstep(0.72, 0.9, vwNoise2(m * vec2(1.7, 4.0) + seed * 3.1)));
  if (lime > 0.5) {
    float ky = 1.0 - smoothstep(0.006, 0.02, px);
    c *= 1.0 + 0.2 * ky * (vwNoise2(vec2(m.x * 3.0, y * 38.0) + seed) - 0.5);
    c *= 1.0 - 0.4 * ky * smoothstep(0.74, 0.82, vwNoise2(m * vec2(26.0, 44.0)));
  }
  // wet and dirty at the pavement, dusty along the upper edge
  c *= 1.0 - k * 0.34 * (1.0 - smoothstep(0.02, 0.3 + 0.2 * st, y));
  if (top > 0.0) c = mix(c, c * 0.72, k * 0.6 * (1.0 - smoothstep(0.0, 0.05, top - 0.02 - y)));
#if FAC_DETAIL > 1
  // a vent of the cellar behind a cast grille, one stretch of wall in three
  float vx = m.x / 4.7 + seed * 0.29;
  vec2 hv = vwHash22(vec2(floor(vx) + 0.5, seed + 2.5));
  float kv = 1.0 - smoothstep(0.012, 0.03, px);
  if (hv.x < 0.35 && top > 0.4 && kv > 0.0) {
    vec2 q = vec2((fract(vx) - 0.3 - 0.4 * hv.y) * 4.7, y - 0.5 * top - 0.04);
    float fr = facPlate(q, vec2(0.15, 0.1), px);
    float ho = facPlate(q, vec2(0.125, 0.075), px);
    float bar = facLine(abs(fract(q.x / 0.036) - 0.5) * 0.036, 0.006, px);
    c = mix(c, vec3(0.075, 0.072, 0.068) * (1.0 + 0.5 * step(0.09, q.y)), fr * kv);
    c = mix(c, vec3(0.012), ho * (1.0 - bar) * kv);
  }
#endif
#endif
  return c;
}
// Where the ray of sight (k: metres sideways and up per metre into the wall) meets a box of half sizes h and depth D
// that stands out of the wall at c: 0 nothing, 1 its front, 2 its top, 3 its underside, 4 a side; q: the point on the front.
float facBoxOut(vec2 p, vec2 k, vec2 c, vec2 h, float D, out vec2 q) {
  vec2 a = p - k * D - c;
  q = a;
  if (abs(a.x) < h.x && abs(a.y) < h.y) return 1.0;
  vec2 d = k * D;
  vec2 dd = vec2(abs(d.x) < 1e-5 ? 1e-5 : d.x, abs(d.y) < 1e-5 ? 1e-5 : d.y);
  vec2 t1 = (-h - a) / dd;
  vec2 t2 = (h - a) / dd;
  vec2 tn = min(t1, t2);
  vec2 tf = min(max(t1, t2), 1.0);
  float t = max(tn.x, tn.y);
  if (t < 0.0 || t > min(tf.x, tf.y)) return 0.0;
  if (tn.x > tn.y) return 4.0;
  return dd.y < 0.0 ? 2.0 : 3.0;
}
// Cable and meter boxes on the ground floor of a courtyard wall: one pier in four carries a steel box with its conduit.
// k: the ray of sight as in facWindow; cell: see emit.js wear().
vec3 facFittings(vec3 c, vec2 uv, vec4 cell, vec2 k, float seed, float px) {
#if FAC_DETAIL > 1
  int bits = int(cell.w + 0.5);
  float w = cell.y * 0.02;
  float kv = 1.0 - smoothstep(0.02, 0.045, px);
  if ((bits & 16) == 0 || w < 1.0 || kv <= 0.0 || uv.y > 3.4) return c;
  float lx = mod(uv.x - cell.x * 0.02 + 0.3, 5.12) - 0.3;
  vec2 h = vwHash22(vec2(floor((uv.x - lx) * 4.0 + 0.5) + 0.5, seed + 6.5));
  if (h.x > 0.26) return c;
  float hs = fract(h.x * 63.7);
  vec2 bc = vec2(0.3 + (w - 0.6) * h.y, 1.25 + 0.35 * hs);
  vec2 bh = vec2(0.13 + 0.1 * hs, 0.2 + 0.1 * fract(h.y * 9.1));
  vec2 p = vec2(lx, uv.y);
  vec3 paint = h.y < 0.55 ? vec3(0.32, 0.33, 0.33) : h.y < 0.8 ? c * 0.9 : vec3(0.2, 0.24, 0.22);
  // conduit up the wall, its shadow, the soft shade under the box
  float cd = p.x - bc.x - 0.3 * bh.x;
  float up = step(bc.y, p.y);
  c *= 1.0 - 0.35 * kv * up * facLine(abs(cd - 0.022), 0.018, px);
  c = mix(c, vec3(0.13), kv * up * facLine(abs(cd), 0.012, px));
  c *= 1.0 - 0.4 * kv * facPlate(p - bc + vec2(0.0, 0.05), bh, 0.05);
  vec2 q;
  float f = facBoxOut(p, k, bc, bh, 0.16, q);
  if (f < 0.5) return c;
  if (f > 1.5) return mix(c, paint * (f < 2.5 ? 1.15 : f < 3.5 ? 0.4 : 0.68), kv);
  vec2 e = bh - abs(q);
  float ed = min(e.x, e.y);
  vec3 b = paint * (0.92 + 0.14 * vwNoise2(q * 11.0 + h * 30.0));
  b *= 1.0 - 0.45 * facLine(abs(ed - 0.018), 0.003, px);
  b = mix(b, vec3(0.03), facLine(length(q - vec2(bh.x - 0.045, 0.0)), 0.011, px));
  // a yellow warning triangle on some, rust runs from the hinges
  vec2 tq = (q - vec2(0.0, bh.y * 0.45)) / 0.075;
  if (hs < 0.6) b = mix(b, vec3(0.62, 0.42, 0.03), step(-0.5, tq.y) * step(abs(tq.x) * 1.73 + tq.y, 0.45) * (1.0 - smoothstep(0.012, 0.03, px)));
  b = mix(b, vec3(0.2, 0.09, 0.04), 0.4 * smoothstep(0.62, 0.8, vwNoise2(vec2(q.x * 40.0, q.y * 3.0) + h * 17.0)));
  return mix(c, b, kv);
#else
  return c;
#endif
}
// uv: metres along the wall and up; cell and sill: see emit.js wear().
vec3 facWear(vec3 c, vec2 uv, vec4 cell, float sill, float cond, float px) {
#if FAC_DETAIL > 0
  float k = 1.0 - smoothstep(0.03, 0.085, px);
  if (k <= 0.0) return c;
  int bits = int(cell.w + 0.5);
  float w = cell.y * 0.02;
  float lx = mod(uv.x - cell.x * 0.02 + 0.3, 5.12) - 0.3;
  float dTop = max(mod(cell.z * 0.04 - uv.y + 0.2, 10.24) - 0.2, 0.0);
  float fine = vwNoise2(vec2(uv.x * 27.0, uv.y * 0.7));
  float wide = vwNoise2(vec2(uv.x * 7.0 + 3.0, uv.y * 0.35));
  // the dirt comes in stretches: between them the wall under the same ledge is clean
  float zone = smoothstep(0.25, 0.7, vwNoise2(vec2(uv.x * 0.8 + 11.0, uv.y * 0.15)));
  float s = 0.0;
  if ((bits & 1) != 0) {
    // under a sill: a thin wash, two darker tongues from its ends
    float ends = exp(-max(lx, 0.0) * 13.0) + exp(-max(w - lx, 0.0) * 13.0);
    s = exp(-dTop * 1.5) * (0.35 + 0.5 * fine) * (0.55 + ends);
  }
  if ((bits & 2) != 0) s = max(s, exp(-dTop * 1.3) * smoothstep(0.35, 0.85, 0.6 * wide + 0.4 * fine) * (0.25 + 0.8 * zone));
  if ((bits & 12) != 0) {
    // beside a window, from the ends of its sill down
    float ds = mod(sill * 0.04 - uv.y + 0.2, 10.24) - 0.2;
    float e = 0.0;
    if ((bits & 4) != 0) e = exp(-abs(lx - 0.05) * 18.0);
    if ((bits & 8) != 0) e = max(e, exp(-abs(w - lx - 0.05) * 18.0));
    s = max(s, step(0.0, ds) * step(ds, 6.0) * exp(-max(ds, 0.0) * 1.4) * e * (0.5 + 0.6 * fine));
  }
  s = clamp(s * (0.18 + 0.5 * cond) * k, 0.0, 0.7);
  c = mix(c, c * vec3(0.52, 0.51, 0.5), s);
#endif
  return c;
}
`;

const F32 = Math.fround;
const fract32 = (x) => F32(x - Math.floor(x));
/** `vwHash22` of core/shader.js on the CPU, in single precision. */
function hash22(x, y) {
  let a = fract32(F32(F32(x) * F32(0.1031)));
  let b = fract32(F32(F32(y) * F32(0.103)));
  let c = fract32(F32(F32(x) * F32(0.0973)));
  const d = F32(a * F32(b + F32(33.33)) + b * F32(c + F32(33.33)) + c * F32(a + F32(33.33)));
  a = F32(a + d);
  b = F32(b + d);
  c = F32(c + d);
  return [fract32(F32(F32(a + b) * c)), fract32(F32(F32(a + c) * b))];
}

/**
 * The box that `facFittings` draws on a pier of the ground floor of a courtyard wall, for whatever is hung there as geometry
 * (src/world/yards/place.js): keep in step with the GLSL above.
 * @param {number} seed `vp.seed` of the volume
 * @param {number} xa where the pier starts along the wall @param {number} xb where it ends
 * @returns {{x0: number, x1: number, y0: number, y1: number}|null} metres along the wall and above the foot of the volume
 */
export function cableBoxOn(seed, xa, xb) {
  const w = Math.round(Math.min(255, (xb - xa) / 0.02)) * 0.02;
  if (w < 1) return null;
  const start = Math.floor(xa / 5.12) * 5.12 + Math.round((xa % 5.12) / 0.02) * 0.02;
  const [hx, hy] = hash22(Math.floor(start * 4 + 0.5) + 0.5, Math.floor(seed * 1024) + 6.5);
  if (hx > 0.26) return null;
  const hs = (hx * 63.7) % 1;
  const x = start + 0.3 + (w - 0.6) * hy;
  const y = 1.25 + 0.35 * hs;
  const rx = 0.13 + 0.1 * hs;
  const ry = 0.2 + 0.1 * ((hy * 9.1) % 1);
  return { x0: x - rx, x1: x + rx, y0: y - ry, y1: y + ry };
}
