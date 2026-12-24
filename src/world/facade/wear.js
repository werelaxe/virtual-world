/**
 * GLSL of a wall at arm's length (spliced into the fragment header of material.js): what one sees on plaster, brick and
 * stone nearer than about 10 m, where the wall used to be one flat colour (docs/style/architecture.md 5):
 *
 * - `facPlasterNear`: the grain of the plaster lit from above, uneven paint, repaired patches in a slightly other tone,
 *   hairline cracks, splashed dirt over the plinth;
 * - `facBrickNear`, `facStoneNear`: the face of a brick and its rounded edges over the joint, the crystals of granite;
 * - `facWear`: the streaks the rain leaves under window sills, at their ends and under ledges, from what emit.js `wear`
 *   wrote about the piece of wall.
 *
 * `FAC_DETAIL` (material.js): 2 everything, 1 the grain, the dirt and the rain streaks without patches and cracks, 0 none
 * of it.
 *
 * No textures. Each part fades out before a pixel is as wide as the part is fine, so there is no edge between a near
 * and a far wall, and nothing is computed where it cannot be seen. px: metres per pixel.
 */
export const WEAR_GLSL = /* glsl */ `
vec3 facPlasterNear(vec3 c, vec2 m, float y, float seed, float cond, float px, float stone) {
#if FAC_DETAIL > 0
  float kp = 1.0 - smoothstep(0.018, 0.045, px);
  if (kp <= 0.0) return c;
  if (stone < 0.5) {
    // paint a little uneven: broad strokes and dabs
    float dab = vwNoise2(m * vec2(1.1, 3.3) + seed * 1.3);
    float dab2 = vwNoise2(m * vec2(7.0, 5.0) + seed * 2.1);
    c *= 1.0 + kp * (0.07 * (dab - 0.5) + 0.06 * (dab2 - 0.5));
#if FAC_DETAIL > 1
    // a repaired patch in one cell of wall in eight, in four on a tired front
    vec2 cs = vec2(2.7, 2.3);
    vec2 g = m / cs + vec2(0.37, 0.61) * mod(seed, 53.0);
    vec2 id = floor(g);
    vec2 hp = vwHash22(id + 0.5);
    if (hp.x < 0.12 + 0.3 * cond) {
      vec2 f = (fract(g) - 0.5) * cs;
      float hq = fract(hp.x * 91.7);
      vec2 sz = vec2(0.12 + 0.5 * hp.y * hp.y, 0.1 + 0.45 * hq * hq);
      vec2 d2 = abs(f - (vec2(hq, fract(hp.y * 37.0)) - 0.5) * 0.7) - sz;
      float d = length(max(d2, 0.0)) + min(max(d2.x, d2.y), 0.0) + 0.14 * (vwNoise2(m * 4.0 + seed) - 0.5) + 0.05 * (vwNoise2(m * 17.0) - 0.5);
      float w = max(px, 0.006);
      float a = (1.0 - smoothstep(-w, w, d)) * kp;
      vec3 tone = fract(hp.y * 13.0) < 0.5 ? vec3(1.09, 1.08, 1.06) : vec3(0.88, 0.885, 0.9);
      c = mix(c, c * tone, a);
      c *= 1.0 - 0.13 * facLine(abs(d), 0.004, px) * kp;
    }
#endif
    // splashes and dust over the plinth, up to the height a lorry throws them
    float sp = vwNoise2(m * vec2(9.0, 12.0) + seed) * 0.6 + vwNoise2(m * vec2(31.0, 27.0)) * 0.4;
    float low = 1.0 - smoothstep(0.25, 1.25, y);
    c = mix(c, c * 0.6 + vec3(0.02, 0.018, 0.015), kp * low * smoothstep(0.62 - 0.35 * low, 0.86 - 0.3 * low, sp) * (0.35 + 0.3 * cond));
#if FAC_DETAIL > 1
    // hairline cracks: a wandering line down one cell in seven, with a branch
    float kc = 1.0 - smoothstep(0.006, 0.015, px);
    if (kc > 0.0) {
      vec2 cc = vec2(1.7, 1.9);
      vec2 gc = m / cc + vec2(0.23, 0.47) * mod(seed, 41.0);
      vec2 ic = floor(gc);
      vec2 hc = vwHash22(ic + 11.5);
      if (hc.x < 0.09 + 0.3 * cond) {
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
  // the grain, lit from above
  float kg = 1.0 - smoothstep(0.0035, 0.011, px);
  if (kg > 0.0) {
    vec2 q = m * 170.0;
    float e = vwNoise2(q) - vwNoise2(q + vec2(0.3, 0.6));
    vec2 q2 = m * 57.0 + 7.0;
    float e2 = vwNoise2(q2) - vwNoise2(q2 + vec2(0.25, 0.5));
    c *= 1.0 + kg * (0.15 * e * (1.0 - smoothstep(0.0015, 0.005, px)) + 0.085 * e2) * (1.0 + 1.6 * stone);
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
  float s = 0.0;
  if ((bits & 1) != 0) {
    // under a sill: a thin wash, two darker tongues from its ends
    float ends = exp(-max(lx, 0.0) * 13.0) + exp(-max(w - lx, 0.0) * 13.0);
    s = exp(-dTop * 1.5) * (0.35 + 0.5 * fine) * (0.55 + ends);
  }
  if ((bits & 2) != 0) s = max(s, exp(-dTop * 1.3) * smoothstep(0.35, 0.85, 0.6 * wide + 0.4 * fine) * 0.9);
  if ((bits & 12) != 0) {
    // beside a window, from the ends of its sill down
    float ds = mod(sill * 0.04 - uv.y + 0.2, 10.24) - 0.2;
    float e = 0.0;
    if ((bits & 4) != 0) e = exp(-abs(lx - 0.05) * 18.0);
    if ((bits & 8) != 0) e = max(e, exp(-abs(w - lx - 0.05) * 18.0));
    s = max(s, step(0.0, ds) * step(ds, 6.0) * exp(-max(ds, 0.0) * 1.4) * e * (0.5 + 0.6 * fine));
  }
  s = clamp(s * (0.2 + 0.45 * cond) * k, 0.0, 0.7);
  c = mix(c, c * vec3(0.52, 0.51, 0.5), s);
#endif
  return c;
}
`;
