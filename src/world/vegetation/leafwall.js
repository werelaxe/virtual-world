/**
 * Clipped linden drawn leaf by leaf in the fragment shader: the walls of the trellis hedges (hedges.js) and the
 * greenery trained over the berceaux (gardenworks.js) are flat boxes and vaults, and a walker stands a metre from
 * them. `#include <vw_veg_leafwall>` gives:
 *
 * - `float lwLeaves(vec2 p, float cell, float full, float twigs, out vec4 leaf)`: the top leaf at the point `p`
 *   (metres on the surface, y up) of a layer of leaves about one `cell` long, each at its own place, angle, size
 *   and height in the layer. `full` 0..1 is the share of the leaves that are there (evaluate it from slow noise:
 *   the edge of a gap is then made of whole leaves). Returns 1 on a leaf, 0.5 on a bare twig (`twigs` 0..1: how
 *   many of the missing leaves left one), 0 in a gap. `leaf`: xy the tilt of the leaf in the plane of the wall
 *   (add to the normal), z its shade (edge, midrib, depth in the layer), w its own hash.
 * - `vec2 lwShoots(vec2 p, float on, float size, float fw)`: the bare wood: long stems half a metre apart (times
 *   `size`) and shoots aslant either way, ever thinner, `on` 0..1 of them there. Returns x the coverage over a pixel
 *   of `fw` metres, y the shoot's own tone.
 * - `vec2 lwLath(vec2 p, float cell, float half, float fw)`: coverage of the upright and of the level laths of a
 *   square lattice at p, filtered over a pixel of `fw` metres.
 *
 * Meant for close range: fade it out (`lwNear(fw, cell)`) before a leaf is smaller than about two pixels.
 */
import { defineChunk } from '../../core/shader.js';

/** Length of a linden leaf of the walls, metres (4-8 cm on clipped shoots). */
export const LEAF_CELL = 0.038;

/**
 * The calendar of the clipped lindens of the Summer Garden (walls and berceaux): leaves out, turning from, turned,
 * bare. Young wood that is cut every month keeps its leaves long after the old trees: in the photographs the walls
 * are still green when the trees over them are golden (mid-October), and yellow-green when those stand half bare and
 * the statues are in their winter cases (the end of October).
 */
export const WALL_PHENO = Object.freeze([133, 274, 316, 326]);
const ramp = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/**
 * The leaves of those walls on a day of the year: how many are on (0..1, small ones in May count for less) and how
 * far they have turned (0..1).
 * @param {number} day
 */
export function wallLeaves(day) {
  const [out, t0, t1, bare] = WALL_PHENO;
  if (day < 200) return { leaves: ramp(out - 12, out + 2, day) * (0.55 + 0.45 * (0.4 + 0.6 * ramp(out - 8, out + 16, day))), turned: 0 };
  return { leaves: 1 - ramp(t0 + (t1 - t0) * 0.6, bare, day), turned: ramp(t0, t1, day) };
}

defineChunk(
  'vw_veg_leafwall',
  /* glsl */ `
#include <vw_noise>
float lwNear(float fw, float cell) { return 1.0 - smoothstep(0.22, 0.55, fw / cell); }
float lwLeaves(vec2 p, float cell, float full, float twigs, out vec4 leaf) {
  vec2 q = p / cell;
  vec2 ci = floor(q);
  float best = -1.0;
  float hit = 0.0;
  leaf = vec4(0.0, 0.0, 0.0, 0.5);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 c = ci + vec2(float(i), float(j));
      vec2 h = vwHash22(c + 0.5);
      vec2 g = vwHash22(c * 1.37 + 21.7);
      bool there = g.y < full;
      // bare twigs lie under the leaves
      float z = there ? g.x : g.x * 0.5 - 0.5;
      if (z <= best || (!there && h.x > twigs)) continue;
      vec2 d = q - (c + 0.15 + 0.7 * h);
      // the tips hang, each a little its own way
      float a = -1.5708 + (h.y - 0.5) * 2.8;
      float ca = cos(a);
      float sa = sin(a);
      vec2 e = vec2(ca * d.x + sa * d.y, ca * d.y - sa * d.x);
      if (there) {
        float s = 0.78 + 0.34 * h.x;
        float u = e.x / s;
        if (abs(u) >= 1.0) continue;
        // broad at the stalk, drawn out to a point
        float w = s * 0.8 * sqrt(1.0 - u * u) * (1.0 - 0.42 * u);
        float v = e.y / max(w, 0.03);
        if (abs(v) >= 1.0) continue;
        best = z;
        hit = 1.0;
        float fold = v > 0.0 ? 0.32 : -0.32;
        vec2 tilt = (vec2(g.y * 7.0 - floor(g.y * 7.0), h.x) - 0.5) * 1.1 + fold * vec2(-sa, ca);
        float shade = (0.5 + 0.5 * g.x) * (1.0 - 0.3 * v * v * v * v) + 0.12 * (1.0 - smoothstep(0.0, 0.12, abs(v)));
        leaf = vec4(tilt, shade, fract(g.x * 13.0 + h.y * 7.0));
      } else if (abs(e.x) < 1.35 && abs(e.y) < 0.09) {
        best = z;
        hit = 0.5;
        leaf = vec4(-sa * e.y * 6.0, ca * e.y * 6.0, 0.55 + 0.45 * g.x, h.y);
      }
    }
  }
  return hit;
}
vec2 lwShoots(vec2 p, float on, float size, float fw) {
  vec2 r = vec2(0.0, 0.5);
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float a = k == 0 ? 0.0 : (k == 1 ? 0.62 : (k == 2 ? -0.55 : 1.2));
    float s = (k == 0 ? 0.5 : (k == 3 ? 0.085 : 0.12)) * size;
    vec2 q = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
    vec2 o = q / size;
    // they bend together and never run straight
    q.x += (vwNoise2(o * vec2(1.3, 1.9) + fk * 9.1) - 0.5) * (k == 0 ? 0.24 * size : s * 1.7) + (vwNoise2(o * vec2(4.0, 6.0) + fk * 5.3) - 0.5) * 0.06 * size;
    float id = floor(q.x / s);
    float h = vwHash12(vec2(id, fk * 3.7 + 1.0));
    float d = abs(q.x - (id + 0.3 + 0.4 * h) * s);
    float there = k == 0 ? 1.0 : step(vwNoise2(vec2(id * 7.3 + fk, o.y * 1.5 + h * 20.0)), on);
    float w = (k == 0 ? 0.0085 : (k == 3 ? 0.002 : 0.0034)) * (0.7 + 0.6 * h);
    float c = (1.0 - smoothstep(w - fw * 0.6, w + fw * 0.6, d)) * min(1.0, 3.0 * w / fw) * there;
    if (c > r.x) r = vec2(c, h);
  }
  return r;
}
vec2 lwLath(vec2 p, float cell, float hw, float fw) {
  vec2 d = (0.5 - abs(fract(p / cell) - 0.5)) * cell;
  return 1.0 - smoothstep(vec2(hw - fw * 0.7), vec2(hw + fw * 0.7), d);
}
`
);
