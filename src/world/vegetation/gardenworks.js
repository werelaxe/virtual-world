/**
 * The green architecture of the formal gardens on the main thread: one mesh per tile for the timber, lattice and
 * stone work that treillage.js built in the worker, one for the water of its fountains, one for the gravel round
 * their basins (a ground decal, core/decal.js), and the collision of both.
 *
 * The material is a lit standard material extended through core/shader.js: the lattice (a square mesh for gates
 * and screens, a diamond one for the walls of the berceaux, hoops and laths for the vaults and domes) is cut out
 * of plain quads in the fragment shader from the surface's metres (`aGw`), filtered with distance (a mesh finer
 * than a pixel becomes a dithered veil instead of noise); the linden trained over them is drawn leaf by leaf
 * (leafwall.js); planks, tufa, marble, the tiled floors of the basins are drawn the same way.
 *
 * Seasons (the fountains of the Summer Garden run from May to mid-October, landmarks.md §3.16): the water shows
 * on days `WATER_DAYS`; from mid-November to late April the basins are boarded over with planks (`aGw.w` = 1
 * geometry), three weeks after the statues went into their cases; between the two they stand dry. The linden on the berceaux follows
 * the hedges' calendar.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Vector4 } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { DecalLevel, makeDecalMaterial, setupDecalMesh } from '../../core/decal.js';
import { buildItemGrid } from '../geom/grid.js';
import { GROUND_KIND } from '../geom/terrain.js';
import { createGroundMaterial } from '../roads/groundShader.js';
import { MAT } from '../roads/surfaces.js';
import { HEDGE_STRIDE, HEDGE_STYLE } from './classify.js';
import { wallLeaves } from './leafwall.js';

/** First and last day of the year the fountains run (1 May .. 15 October). */
export const WATER_DAYS = [121, 288];
/** The works of a tile further than this throw no shadow anybody sees over the walls, m. */
const SHADOW_DISTANCE = 130;
/**
 * The basins are boarded from this day of the year to that one of the next (15 November .. 21 April): the photograph
 * of the Crown fountain shows it dry and open among the statues' cases (up from 24 October), half the leaves down.
 */
export const BOARDED_DAYS = [319, 111];

/** What the fountains do on a day of the year. */
export function fountainSeason(day) {
  const d = ((Math.floor(day) - 1) % 365 + 365) % 365 + 1;
  return { water: d >= WATER_DAYS[0] && d <= WATER_DAYS[1], boarded: d >= BOARDED_DAYS[0] || d <= BOARDED_DAYS[1] };
}

const VERT = /* glsl */ `
attribute vec3 aGwCol;
attribute vec4 aGw; // u, v (m), kind, season
uniform vec4 uGwSeason; // boarded, leaves 0..1, turned 0..1, snow
varying vec4 vGw;
varying vec3 vGwCol;
varying vec3 vGwW;
varying vec3 vGwN;
`;

const VERT_BODY = /* glsl */ `
vGw = aGw;
vGwCol = aGwCol;
vGwW = position;
vGwN = normal;
// the winter boarding is not there the rest of the year
if (aGw.w > 0.5 && uGwSeason.x < 0.5) transformed = vec3(0.0, -200.0, 0.0);
`;

/** The shadow pass sinks what is solid a little into itself: both faces are drawn, a level top would shade itself. */
const DEPTH_BODY = /* glsl */ `
${VERT_BODY}
if (aGw.z < 0.5 || (aGw.z > 2.5 && aGw.z < 7.5) || (aGw.z > 9.5 && aGw.z < 10.5)) transformed -= normal * 0.03;
`;

const FRAG_HEAD = /* glsl */ `
#include <vw_noise>
uniform vec4 uGwSeason;
uniform vec4 uGwFade; // fade start, fade end, water runs 0 | 1
uniform vec3 uVegCam;
uniform float uTime;
varying vec4 vGw;
varying vec3 vGwCol;
varying vec3 vGwW;
varying vec3 vGwN;
float gwDither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// share of a mesh of laths (centre lines 'cell' apart, 'lath' wide) at p, filtered over fw metres
float gwMesh(vec2 p, vec2 cell, float lath, float fw) {
  vec2 d = (0.5 - abs(fract(p / cell) - 0.5)) * cell;
  vec2 m = 1.0 - smoothstep(vec2(lath * 0.5 - fw), vec2(lath * 0.5 + fw), d);
  return max(m.x, m.y);
}
// how much of a berceau or a dome is grown over at a place (0..1): thick at the walls, windows left in the vault
float gwGrown(vec3 w, float share, float up) {
  float slow = vwNoise3(w * 0.75 + 7.0) * 0.7 + vwNoise3(w * 2.1 + 1.0) * 0.3;
  return clamp((share + 0.1 * up + (slow - 0.5) * 1.5) , 0.0, 1.0);
}
// the timber of a lattice at p (metres on the panel): x = coverage, y = the mesh is finer than a pixel (0..1)
vec2 gwWood(vec2 uv, float kind, float fw) {
  bool berceau = kind > 1.5 && kind < 2.5;
  bool low = kind > 7.5 && kind < 8.5;
  bool vault = kind > 10.75 && kind < 11.75;
  vec2 cell = berceau ? vec2(0.2) : (low ? vec2(0.16) : (vault ? vec2(0.6, 0.17) : vec2(0.19)));
  vec2 p = (berceau || low) ? vec2(uv.x + uv.y, uv.x - uv.y) * 0.70710678 : uv;
  float cov = gwMesh(p, cell, vault ? 0.036 : 0.028, fw * 0.7);
  if (vault) return vec2(cov, smoothstep(0.25, 0.8, fw / cell.y));
  // posts, a foot rail and a cap rail on the upright screens
  float rib = berceau ? 0.95 : 1.25;
  float du = (0.5 - abs(fract(uv.x / rib) - 0.5)) * rib;
  cov = max(cov, 1.0 - smoothstep(0.036 - fw, 0.036 + fw, du));
  if (!berceau) cov = max(cov, 1.0 - smoothstep(0.07 - fw, 0.07 + fw, uv.y - 0.05));
  return vec2(cov, smoothstep(0.25, 0.8, fw / cell.x));
}
`;

/** Whether a piece throws a shadow: all but the gaps of the lattices, where they are not grown over. */
const DEPTH_FRAG = /* glsl */ `
${FRAG_HEAD}
bool gwCasts() {
  float dith = gwDither(gl_FragCoord.xy);
  if (dith < smoothstep(uGwFade.x, uGwFade.y, distance(vGwW, uVegCam))) return false;
  float kind = vGw.z;
  bool vault = kind > 10.75 && kind < 11.75;
  bool berceau = kind > 1.5 && kind < 2.5;
  if (!(vault || berceau || (kind > 0.5 && kind < 1.5) || (kind > 7.5 && kind < 8.5))) return true;
  float fw = clamp(max(fwidth(vGw.x), fwidth(vGw.y)), 1e-4, 1.0);
  vec2 wood = gwWood(vGw.xy, kind, fw);
  float cov = mix(wood.x, 0.34, wood.y);
  if (vault || berceau) {
    float g = gwGrown(vGwW, vault ? (kind - 11.0) * 2.0 : 0.5, vault ? 0.0 : smoothstep(0.3, 2.0, vGw.y)) * uGwSeason.y;
    cov = max(cov, step(vwNoise3(vGwW * 17.0), 1.0 - exp(-2.2 * g)));
  }
  return cov > mix(0.5, dith, wood.y);
}
`;

const FRAG = /* glsl */ `
${FRAG_HEAD}
#include <vw_veg_leafwall>
float gwRough;
float gwSheen; // the mirror of a low sun at a glancing angle: 1 of a smooth face, near none of leaves
float gwThrough = 1.0; // skylight that comes through the leaves of a gallery from their other side
vec3 gwNrm; // the normal of what is drawn, world, looking at the eye
// rockwork: round lumps grown together. xyz out of the lump the point lies on, w how deep it lies between two of
// them (0 in the crack, 1 on the lump); own: the lump's own number
vec4 gwLumps(vec3 p, out float own) {
  vec3 c = floor(p), f = p - c;
  float d1 = 9.0, d2 = 9.0;
  vec3 out1 = vec3(0.0, 1.0, 0.0);
  own = 0.5;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 h = vec3(vwHash13(c + o), vwHash13(c + o + 17.3), vwHash13(c + o + 41.7));
    vec3 v = f - o - 0.12 - h * 0.76;
    float d = dot(v, v);
    if (d < d1) { d2 = d1; d1 = d; out1 = v; own = h.x; } else if (d < d2) d2 = d;
  }
  return vec4(out1 / max(sqrt(d1), 1e-3), clamp((sqrt(d2) - sqrt(d1)) * 2.4, 0.0, 1.0));
}
float gwBump(vec2 p, vec2 s) {
  p /= s;
  return exp(-dot(p, p));
}
// an ochre grotesque of the Crown (p -1..1, y up): x its relief, y how open to the light, z on it or off
vec3 gwMask(vec2 p) {
  float ax = abs(p.x), r = length(p);
  float an = atan(ax + 1e-4, -p.y);
  float curl = cos(an * 13.0 + 2.5 * sin(r * 9.0));
  float lock = smoothstep(0.52, 0.72, r + 0.12 * p.y); // locks and leaves round the face
  float eye = gwBump(vec2(ax - 0.25, p.y - 0.2), vec2(0.12, 0.075));
  float ball = gwBump(vec2(ax - 0.25, p.y - 0.2), vec2(0.05, 0.04));
  float mouth = gwBump(vec2(ax, p.y + 0.45), vec2(0.2, 0.095));
  float h = 0.55 * sqrt(max(1.0 - 0.8 * r * r, 0.0)) + lock * 0.07 * curl
    + 0.17 * gwBump(vec2(ax - 0.26, p.y - 0.37 + 0.5 * (ax - 0.26) * (ax - 0.26)), vec2(0.24, 0.07))
    + 0.24 * gwBump(vec2(ax, p.y - 0.06), vec2(0.085, 0.26)) + 0.13 * gwBump(vec2(ax - 0.08, p.y + 0.15), vec2(0.07, 0.06))
    + 0.12 * gwBump(vec2(ax - 0.36, p.y + 0.06), vec2(0.15, 0.16)) - 0.24 * eye + 0.13 * ball - 0.42 * mouth
    + 0.13 * gwBump(vec2(ax - 0.2, p.y + 0.3 + 0.5 * ax * ax), vec2(0.17, 0.05));
  float light = clamp(1.0 - 1.15 * mouth - 0.62 * eye + 0.35 * ball - 0.2 * lock * (1.0 - curl), 0.05, 1.0);
  return vec3(h, light, 0.86 + 0.075 * cos(an * 9.0 + 0.6) + 0.05 * cos(an * 4.0) - r);
}
// a white whelk, its point down: whorls aslant, a wide lip
vec3 gwShell(vec2 p) {
  float t = clamp((p.y + 1.0) * 0.5, 0.0, 1.0);
  float w = 0.12 + 0.72 * sin(pow(t + 1e-4, 0.8) * 2.35);
  float over = max(t - 0.68, 0.0) / 0.32;
  w *= sqrt(max(1.0 - over * over, 0.0));
  float u = (p.x + 0.12 * sin(t * 5.0)) / max(w, 0.05);
  float rib = cos((p.y - 0.35 * p.x) * 19.0), lip = gwBump(p - vec2(0.3, 0.3), vec2(0.12, 0.3));
  float h = 0.6 * w * sqrt(max(1.0 - u * u, 0.0)) + 0.05 * rib * (1.0 - t * 0.5) - 0.25 * lip;
  return vec3(h, (1.0 - 0.35 * smoothstep(0.1, 0.5, -rib) * (1.0 - t * 0.6)) * (1.0 - 0.55 * lip), min(1.0 - abs(u), w - 0.1));
}
bool gwSurface(out vec3 col) {
  vec3 toEye = uVegCam - vGwW;
  float dist = length(toEye);
  vec3 V = toEye / max(dist, 0.05);
  float dith = gwDither(gl_FragCoord.xy);
  if (dith < smoothstep(uGwFade.x, uGwFade.y, dist)) return false;
  float kind = vGw.z;
  vec2 uv = vGw.xy;
  col = vGwCol;
  gwRough = 0.85;
  gwSheen = 1.0;
  vec3 N = normalize(vGwN);
  bool outside = dot(N, V) > 0.0;
  if (!outside) N = -N;
  gwNrm = N;
  float n1 = vwNoise3(vGwW * 5.5);
  float n2 = mix(vwNoise3(vGwW * 21.0 + 4.0), 0.5, smoothstep(15.0, 50.0, dist));
  bool up = N.y > 0.5;
  bool vault = kind > 10.75 && kind < 11.75;
  if (kind < 0.5) {
    // painted timber
    col *= 0.84 + 0.32 * n2;
    gwRough = 0.6;
  } else if (vault || kind < 2.5 || (kind > 7.5 && kind < 8.5)) {
    // lattice: the square mesh of a screen, the diamond mesh of the walls of a berceau or of a low fence, the
    // hoops and laths of a vault
    bool berceau = kind > 1.5 && kind < 2.5;
    float fw = clamp(max(fwidth(uv.x), fwidth(uv.y)), 1e-4, 1.0);
    vec2 wood = gwWood(uv, kind, fw);
    float far = wood.y;
    float cov = mix(wood.x, 0.34, far);
    col *= 0.84 + 0.32 * n2;
    gwRough = 0.62;
    if (berceau || vault) {
      // the linden trained over the gallery, on the outer side of the timber; twigs in winter
      float leaves = uGwSeason.y;
      float share = vault ? (kind - 11.0) * 2.0 : 0.5;
      float grown = gwGrown(vGwW, share, vault ? 0.0 : smoothstep(0.3, 2.0, uv.y));
      float full = grown * leaves;
      // under a tenth nothing but a few shoots
      full *= smoothstep(0.02, 0.2, full);
      float cell = 0.042;
      // seen along a wall the pixels stretch: judge by the finer side, a leaf more than two pixels high is drawn;
      // further off tufts of leaves twice, four, eight times the size stand for them, so that the greenery stays
      // greenery down a gallery and does not end in a flat colour
      float fine = clamp(min(fwidth(uv.x), fwidth(uv.y)), 1e-5, fw);
      float veil = vwNoise3(vGwW * 13.0) * 0.6 + n1 * 0.4;
      float tuft = max(0.0, floor(log2(sqrt(fine * fw) / (0.32 * cell)) + 0.4 + veil));
      float close = tuft < 0.5 ? 1.0 : 0.6;
      float slow = vwNoise3(vGwW * 0.35 + 2.0);
      vec4 leaf = vec4(0.0, 0.0, 0.7, n2);
      float hit;
      vec3 dp1 = dFdx(vGwW), dp2 = dFdy(vGwW);
      vec2 du1 = dFdx(uv), du2 = dFdy(uv);
      vec3 T = dp1 * du2.y - dp2 * du1.y;
      float tl = length(T);
      T = tl > 1e-9 ? T / tl : vec3(1.0, 0.0, 0.0);
      if (du1.x * du2.y - du1.y * du2.x < 0.0) T = -T;
      if (tuft < 4.5) hit = lwLeaves(uv + (outside ? vec2(0.0) : vec2(0.013, 0.021)), cell * exp2(tuft), full, 0.0, leaf);
      else hit = 0.0;
      if (tuft > 0.5) leaf.z = mix(leaf.z, 0.7, 0.3);
      // beyond the reach of the tufts: their share as a dithered cover
      float cover = 1.0 - exp(-2.27 * full);
      float shown = tuft < 4.5 ? hit : step(mix(mix(veil, dith, 0.15), 0.5, 0.25), cover);
      bool behind = !outside && cov > 0.5; // from inside the timber hides the leaves
      vec2 shoot = shown < 0.75 && !behind ? lwShoots(uv, (0.36 + 0.42 * grown) * (1.0 - 0.75 * leaves), 1.0, fw) : vec2(0.0);
      if ((shown > 0.75 && !behind) || shoot.x > mix(0.5, dith, clamp((fw - 0.002) / 0.005, 0.0, 1.0))) {
        if (shown > 0.75) {
          float turned = clamp((uGwSeason.z * 1.25 - 0.12 + (slow - 0.5) * 0.45 + (leaf.w - 0.5) * 0.7) * smoothstep(0.0, 0.12, uGwSeason.z), 0.0, 1.0);
          vec3 green = mix(vec3(0.045, 0.115, 0.022), vec3(0.125, 0.25, 0.042), clamp(leaf.w * leaf.w + 0.3 * smoothstep(1.2, 2.4, uv.y) * float(!vault) + (vault ? 0.25 : 0.0), 0.0, 1.0));
          col = mix(green, mix(vec3(0.52, 0.4, 0.045), vec3(0.36, 0.21, 0.03), n1), turned) * leaf.z * (0.7 + 0.5 * n1) * 1.1;
          // seen from inside the leaves glow through: what lights them is the sky and the sun on their outer side
          if (!outside) { col *= vec3(1.2, 1.25, 0.7); gwThrough = 1.8; }
          vec3 B = cross(N, T);
          gwNrm = normalize((outside ? N : -N) + (T * leaf.x + B * leaf.y) * 0.8 * close);
          gwRough = lwRough - 0.05;
        } else {
          // bare wood, dark against the sky from inside, with lumps of snow on it
          col = mix(vec3(0.25, 0.213, 0.175), vec3(0.26, 0.17, 0.125), n1) * (0.55 + 0.6 * shoot.y) * (outside ? 1.0 : 0.6);
          col = mix(col, vec3(0.8, 0.83, 0.88), uGwSeason.w * smoothstep(0.67, 0.71, vwNoise2(uv * vec2(13.0, 21.0) + 3.0)) * (outside ? 1.0 : 0.4));
        }
        gwSheen = 0.12;
        cov = 1.0;
        far = 0.0;
      }
    }
    if (cov < mix(0.5, dith, far)) return false;
  } else if (kind < 3.5) {
    // dressed stone: light and dark clouds, veins in the marble
    float lum = dot(col, vec3(0.333));
    float vein = abs(vwNoise3(vGwW * vec3(1.9, 3.1, 1.9) + n1 * 0.7) - 0.5);
    col *= (0.88 + 0.14 * n2) * (0.9 + 0.2 * vwNoise3(vGwW * 1.7));
    col *= 1.0 - 0.16 * smoothstep(0.35, 0.6, lum) * (1.0 - smoothstep(0.0, 0.045, vein));
    gwRough = lum < 0.1 ? 0.42 : 0.5;
  } else if (kind < 4.5) {
    // planks: upright boards on a wall, radial ones on a lid
    float bw = 0.13;
    float b = fract(uv.x / bw);
    float gap = smoothstep(0.42, 0.5, abs(b - 0.5));
    float tone = 0.8 + 0.3 * vwHash12(vec2(floor(uv.x / bw), 3.0));
    float grain = vwNoise2(vec2(uv.x * 70.0, uv.y * 3.0));
    col *= tone * (1.0 - 0.55 * gap * (1.0 - smoothstep(20.0, 45.0, dist))) * (0.86 + 0.16 * n2 + 0.12 * grain);
  } else if (kind < 5.5) {
    // gilding
    col *= 0.9 + 0.25 * n1;
    gwRough = 0.34;
  } else if (kind > 11.75) {
    // a mask or a shell set into the rockwork: its outline cut out of the plate, its relief in the normal
    bool mask = kind < 12.5;
    vec3 m = mask ? gwMask(uv) : gwShell(uv);
    if (m.z < 0.0) return false;
    float even = smoothstep(9.0, 26.0, dist);
    const float E = 0.03;
    float hx = (mask ? gwMask(uv + vec2(E, 0.0)).x : gwShell(uv + vec2(E, 0.0)).x) - m.x;
    float hy = (mask ? gwMask(uv + vec2(0.0, E)).x : gwShell(uv + vec2(0.0, E)).x) - m.x;
    vec2 g = clamp(vec2(hx, hy) / E * 0.8, -3.0, 3.0) * (1.0 - even);
    vec3 side = normalize(vec3(N.z + 1e-5, 0.0, -N.x));
    gwNrm = normalize(N - side * g.x - vec3(0.0, 1.0, 0.0) * g.y);
    col *= mix(m.y, 0.8, even) * (0.8 + 0.3 * n2);
    gwRough = 0.6;
  } else if (kind < 7.5 && kind > 6.5) {
    // tufa: lumps the size of a fist grown together, black in the cracks between them, pitted, pale on top
    float near = 1.0 - smoothstep(14.0, 40.0, dist);
    float shade = 0.62, own = n2;
    if (near > 0.0) {
      // no two lumps of a size, their outlines crumbled
      float w3 = vwNoise3(vGwW * 13.0 + 8.0), w4 = vwNoise3(vGwW * 47.0);
      vec3 wp = vGwW + (vec3(n1, w3, 1.0 - n1) - 0.5) * 0.05 + (vec3(w4, n2, 1.0 - w4) - 0.5) * 0.014;
      float o2;
      // the dark rockwork of the Crown is grown together of small lumps; the pale mounds of the other basins are
      // stacked of loose stones, longer than high
      bool stones = vGwCol.r > 0.25;
      vec4 l = gwLumps(stones ? wp / vec3(0.15, 0.105, 0.15) : wp / 0.1, own);
      float fine = 1.0 - smoothstep(4.0, 12.0, dist);
      vec4 s = fine > 0.0 ? gwLumps(wp / 0.037 + 3.0, o2) : vec4(0.0, 0.3, 0.0, 1.0);
      vec3 b = l.xyz * 0.95 + s.xyz * (stones ? 0.22 : 0.5) * fine;
      gwNrm = normalize(N + (b - N * min(dot(b, N), 0.0)) * near);
      // the light of the sky reaches the round of a lump, less its sides, not the cracks
      // (in places the big lumps give way to rubble of the small ones)
      float big = stones ? 1.0 : smoothstep(0.3, 0.55, vwNoise3(vGwW * 3.1 + 2.0));
      float lump = mix(1.0, 0.16 + 0.84 * smoothstep(0.0, 0.9, l.w), mix(0.35, 1.0, big)) * mix(0.8, stones ? 0.76 + 0.24 * smoothstep(0.0, 0.5, s.w) : 0.45 + 0.55 * smoothstep(0.0, 0.8, s.w), fine) * (0.85 + 0.35 * l.y + 0.25 * s.y * fine);
      shade = mix(shade, 0.1 + 1.25 * max(lump, 0.0), near);
    }
    // the tops are bleached, moss sits in the shade
    float up = clamp(gwNrm.y, 0.0, 1.0);
    col *= shade * (0.75 + 0.5 * own) * (0.85 + 0.55 * up * up);
    col *= mix(vec3(1.0), vec3(0.86, 1.0, 0.66), 0.7 * smoothstep(0.6, 0.8, n2) * (1.0 - up));
    gwRough = 0.95;
  } else {
    // the floor of a basin: a chequer of dark green and white marble, or pale tiles, with the light of the water
    bool cheq = kind < 6.5;
    float cell = cheq ? 0.5 : 0.42;
    float fw = clamp(max(fwidth(uv.x), fwidth(uv.y)), 1e-4, 1.0);
    vec2 q = uv / cell;
    float joint = 1.0 - smoothstep(0.004, 0.004 + fw, min((0.5 - abs(fract(q.x) - 0.5)) * cell, (0.5 - abs(fract(q.y) - 0.5)) * cell));
    float own = vwHash12(floor(q) + 3.0);
    if (cheq) {
      float c = mod(floor(q.x) + floor(q.y), 2.0);
      col = mix(vec3(0.02, 0.032, 0.028), vec3(0.62, 0.63, 0.58), mix(c, 0.5, smoothstep(0.3, 1.0, fw / cell)));
    }
    col *= (0.86 + 0.16 * own) * (0.88 + 0.2 * n2) * (1.0 - 0.45 * joint * (1.0 - smoothstep(0.2, 0.7, fw / cell)));
    if (uGwFade.z > 0.5 && dist < 45.0) {
      // the light the ripples gather on the floor
      vec2 w = uv * 2.6;
      float a = vwNoise2(w + vec2(uTime * 0.55, uTime * 0.35) + vwNoise2(w * 0.7) * 1.4);
      float b = vwNoise2(w * 1.3 - vec2(uTime * 0.45, -uTime * 0.3) + 11.0);
      float net = pow(clamp(1.0 - abs(a - b) * 3.2, 0.0, 1.0), 4.0);
      col *= 0.86 + 0.75 * net;
    }
    gwRough = 0.4;
  }
  if (up) {
    float snow = uGwSeason.w * 0.9;
    col = mix(col, vec3(0.86, 0.88, 0.92), snow);
    gwNrm = normalize(mix(gwNrm, N, snow));
  }
  return true;
}
`;

const WATER_VERT = /* glsl */ `
attribute vec4 aGwWater; // kind, along 0..1, phase, radius
uniform float uTime;
varying vec4 vGwWater;
varying vec3 vGwWaterW;
`;

const WATER_FRAG = /* glsl */ `
#include <vw_noise>
uniform float uTime;
uniform vec4 uGwFade;
uniform vec3 uVegCam;
varying vec4 vGwWater;
varying vec3 vGwWaterW;
`;

/**
 * The two faces of every trellis wall of a tile as collision segments (`[x1, z1, x2, z2, y0, y1]`, tile-local,
 * each blocking from its own side): the walls are opaque the year round, so they also hide what stands behind
 * them from the landmark system's visibility test.
 * @param {Float32Array} hedges classify.js `hedges` (world) @param {number} ox @param {number} oz world origin
 * @returns {number[]}
 */
export function trellisSolids(hedges, ox, oz) {
  const out = [];
  if (!hedges) return out;
  for (let o = 0; o + HEDGE_STRIDE <= hedges.length; o += HEDGE_STRIDE) {
    if (hedges[o + 6] !== HEDGE_STYLE.TRELLIS) continue;
    const x0 = hedges[o] - ox, z0 = hedges[o + 1] - oz, x1 = hedges[o + 2] - ox, z1 = hedges[o + 3] - oz;
    const l = Math.hypot(x1 - x0, z1 - z0);
    if (l < 0.05) continue;
    const tx = (x1 - x0) / l, tz = (z1 - z0) / l;
    const hw = hedges[o + 5] / 2 - 0.08, h = hedges[o + 4];
    // a segment blocks from the side of (-dz, dx)
    for (const sd of [1, -1]) {
      const nx = -tz * sd, nz = tx * sd;
      const ax = x0 + nx * hw - tx * 0.15, az = z0 + nz * hw - tz * 0.15, bx = x1 + nx * hw + tx * 0.15, bz = z1 + nz * hw + tz * 0.15;
      if (sd > 0) out.push(ax, az, bx, bz, 0, h);
      else out.push(bx, bz, ax, az, 0, h);
    }
  }
  return out;
}

/** The works of the loaded tiles. */
export class GardenWorks {
  /**
   * @param {Object} o
   * @param {import('three').Object3D} o.parent
   * @param {Object} o.shared createSharedUniforms (material.js): uVegCam, uTime
   * @param {Object} [o.query] the tiles' collision query (`addSolids`, `removeSolids`)
   * @param {Object} o.env `ctx.env`: the shared uniforms of the ground shader
   * @param {{extend: Function}|null} [o.season] `applyGroundSeason` (ground.js): autumn leaves on the gravel
   */
  constructor(o) {
    this.parent = o.parent;
    this.query = o.query || null;
    this.season = { value: new Vector4(0, 1, 0, 0) };
    this.fade = { value: new Vector4(280, 350, 0, 0) };
    const uniforms = { uGwSeason: this.season, uGwFade: this.fade, uVegCam: o.shared.uVegCam, uTime: o.shared.uTime };
    this.material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: DoubleSide });
    this.material.name = 'vegetation-gardenworks';
    extendMaterial(this.material, {
      id: 'vegetation-gardenworks',
      uniforms,
      vertexHeader: VERT,
      vertex: { begin_vertex: { after: VERT_BODY } },
      fragmentHeader: FRAG,
      fragment: {
        map_fragment: { after: '{ vec3 gc; if (!gwSurface(gc)) discard; diffuseColor.rgb = gc; }' },
        roughnessmap_fragment: { after: 'roughnessFactor = gwRough;' },
        normal_fragment_begin: { after: 'normal = normalize((viewMatrix * vec4(gwNrm, 0.0)).xyz);' },
        lights_physical_fragment: { after: 'material.specularF90 = gwSheen;' },
        lights_fragment_end: { after: 'reflectedLight.indirectDiffuse *= gwThrough;' },
      },
    });
    // the gravel round the basins lies in the plane of the ground: a decal over the area overlays of the land
    // (the shader of the gravel of the paths, so that the two cannot be told apart, wet, snowed on or under leaves)
    this.apron = makeDecalMaterial(createGroundMaterial('vegetation-gardenworks-apron', { uniforms: o.env.uniforms }), DecalLevel.AREA);
    this.apron.side = DoubleSide;
    if (o.season) o.season.extend(this.apron);
    this.depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
    extendMaterial(this.depth, {
      id: 'vegetation-gardenworks-depth',
      uniforms,
      vertexHeader: VERT,
      vertex: { begin_vertex: { after: DEPTH_BODY } },
      fragmentHeader: DEPTH_FRAG,
      fragment: { clipping_planes_fragment: { after: 'if (!gwCasts()) discard;' } },
    });
    this.water = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0, transparent: true, depthWrite: false, side: DoubleSide });
    this.water.name = 'vegetation-gardenworks-water';
    this.water.forceSinglePass = true; // the jets are not sorted anyway: one draw a tile, not back faces, then front
    extendMaterial(this.water, {
      id: 'vegetation-gardenworks-water',
      uniforms: { uTime: o.shared.uTime, uGwFade: this.fade, uVegCam: o.shared.uVegCam },
      vertexHeader: WATER_VERT,
      vertex: {
        begin_vertex: {
          after: /* glsl */ `
vGwWater = aGwWater;
if (aGwWater.x > 0.5) {
  // the jets breathe and sway a little
  float ph = aGwWater.z * 6.2831853;
  float k = aGwWater.x > 1.5 ? 1.0 - 0.6 * aGwWater.y : aGwWater.y;
  if (aGwWater.x < 2.5) {
    transformed.xz += vec2(sin(uTime * 2.3 + ph), cos(uTime * 1.9 + ph)) * 0.03 * k;
    transformed.y += 0.04 * k * sin(uTime * 3.1 + ph);
  }
}
vGwWaterW = transformed;`,
        },
      },
      fragmentHeader: WATER_FRAG,
      fragment: {
        color_fragment: {
          after: /* glsl */ `
{
  float gwD = distance(vGwWaterW, uVegCam);
  if (gwD > uGwFade.y) discard;
  float gwK = vGwWater.x;
  float gwT = vGwWater.y;
  if (gwK < 0.5) {
    // the surface: clear water over the tiles, foam where the jets fall
    vec3 gwV = normalize(uVegCam - vGwWaterW);
    float fres = pow(1.0 - clamp(abs(gwV.y), 0.0, 1.0), 3.0);
    float rr = gwT * vGwWater.w;
    float rip = vwNoise2(vGwWaterW.xz * 6.0 + vec2(uTime * 0.7, -uTime * 0.5));
    float foam = smoothstep(1.5, 0.35, rr) * smoothstep(0.35, 0.75, vwNoise2(vGwWaterW.xz * 11.0 + vec2(-uTime * 0.9, uTime * 1.1)));
    diffuseColor.rgb = mix(vec3(0.17, 0.26, 0.225) * (0.8 + 0.4 * rip), vec3(0.8, 0.86, 0.86), foam * 0.8);
    diffuseColor.a = clamp(0.22 + 0.4 * fres + 0.6 * foam, 0.0, 0.95);
  } else if (gwK > 2.5) {
    // a sheet running over the steps: white and streaky at the lips
    float n = vwNoise2(vec2((vGwWaterW.x + vGwWaterW.z * 1.3) * 13.0, (vGwWaterW.x * 0.7 - vGwWaterW.z) * 5.0 - uTime * 5.0));
    float m = vwNoise2(vec2((vGwWaterW.x - vGwWaterW.z) * 31.0, vGwWaterW.y * 9.0 + uTime * 8.0));
    diffuseColor.rgb = vec3(0.86, 0.91, 0.92);
    diffuseColor.a = clamp(0.3 + 1.1 * n * m + 0.3 * gwT, 0.0, 0.92);
  } else {
    // foam: dense along the middle of the plume, torn into strings and drops at its edge
    float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    if (gwK < 1.5) {
      float n = vwNoise2(vec2(vGwWaterW.x * 37.0 + vGwWaterW.z * 29.0, vGwWaterW.y * 6.0 - uTime * 11.0));
      diffuseColor.rgb = vec3(0.86, 0.91, 0.94);
      diffuseColor.a = (0.45 + 0.5 * n) * smoothstep(0.0, 0.35, facing) * (1.0 - 0.75 * smoothstep(0.82, 1.0, gwT));
    } else {
      float str = vwNoise2(vec2((vGwWaterW.x - vGwWaterW.z * 1.31) * 27.0 + vGwWater.z * 40.0, vGwWaterW.y * 2.2 + uTime * 4.5));
      float drop = vwNoise2(vec2((vGwWaterW.x + vGwWaterW.z * 0.83) * 43.0, vGwWaterW.y * 13.0 + uTime * 21.0));
      float body = mix(0.95, 0.42, gwT);
      diffuseColor.rgb = vec3(0.84, 0.9, 0.93);
      diffuseColor.a = body * smoothstep(0.3 + 0.32 * gwT, 0.95, str * 0.6 + drop * 0.55) * smoothstep(0.0, 0.45, facing);
    }
    // far away the plume is a soft white streak
    diffuseColor.a = mix(diffuseColor.a, 0.34 * (1.0 - 0.5 * gwT), smoothstep(25.0, 80.0, gwD));
  }
}`,
        },
        normal_fragment_maps: {
          after: /* glsl */ `
if (vGwWater.x < 0.5) {
  vec2 gwQ = vGwWaterW.xz * 3.1;
  float gwA = vwNoise2(gwQ + vec2(uTime * 0.6, uTime * 0.4));
  float gwB = vwNoise2(gwQ * 1.7 - vec2(uTime * 0.5, -uTime * 0.7));
  normal = normalize(normal + vec3(gwA - 0.5, 0.0, gwB - 0.5) * 0.4);
}`,
        },
      },
    });
    /** @type {Map<Object, {mesh: Mesh, water: Mesh|null, apron: Mesh|null, key: string, triangles: number, waterTriangles: number}>} */
    this.tiles = new Map();
    this.distance = 350;
    this.waterOn = true;
    this.shadows = true;
  }

  /** Draw distance, metres. */
  setDistance(d) {
    this.distance = d;
    this.fade.value.set(d * 0.8, d, this.fade.value.z, 0);
  }

  setShadows(on) {
    this.shadows = !!on;
  }

  /**
   * The works of a tile: `entry.works` is the worker's result (treillage.js `buildWorks`), `entry.key` "i_j",
   * `entry.ox`, `entry.oz` the world origin of the tile.
   */
  add(entry) {
    const w = entry.works;
    this.remove(entry);
    // what stops a walker on this tile: the faces of the trellis walls (opaque the year round) and the works
    const solids = trellisSolids(entry.hedges, entry.ox, entry.oz);
    if (w && w.solids) {
      for (let k = 0; k < w.solids.length; k += 6) solids.push(w.solids[k] - entry.ox, w.solids[k + 1] - entry.oz, w.solids[k + 2] - entry.ox, w.solids[k + 3] - entry.oz, w.solids[k + 4], w.solids[k + 5]);
    }
    let solid = false;
    if (this.query && solids.length) {
      const segs = Float32Array.from(solids);
      const grid = buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8);
      if (grid) {
        this.query.addSolids(`gardenworks:${entry.key}`, entry.ox, entry.oz, segs, grid, null, null);
        solid = true;
      }
    }
    if (!w || !w.geometry || !w.geometry.index.length) {
      if (solid) this.tiles.set(entry, { mesh: null, water: null, key: entry.key, triangles: 0, waterTriangles: 0, solid });
      return;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(w.geometry.position, 3));
    g.setAttribute('normal', new BufferAttribute(w.geometry.normal, 3));
    g.setAttribute('aGwCol', new BufferAttribute(w.geometry.color, 3));
    g.setAttribute('aGw', new BufferAttribute(w.geometry.aux, 4));
    g.setIndex(new BufferAttribute(w.geometry.index, 1));
    g.computeBoundingSphere();
    const mesh = new Mesh(g, this.material);
    mesh.name = 'gardenworks';
    mesh.customDepthMaterial = this.depth;
    mesh.castShadow = this.shadows;
    mesh.receiveShadow = true;
    mesh.userData.vegetation = true;
    // the far shadow cascades do not need it (render/sky/cascades.js)
    const n = w.geometry.index.length;
    mesh.onBeforeShadow = (renderer, object, camera, shadowCamera, geometry) => {
      if (shadowCamera.right >= 400) geometry.setDrawRange(0, 0);
    };
    mesh.onAfterShadow = (renderer, object, camera, shadowCamera, geometry) => {
      geometry.setDrawRange(0, n);
    };
    this.parent.add(mesh);
    let water = null;
    if (w.water && w.water.index.length) {
      const wg = new BufferGeometry();
      wg.setAttribute('position', new BufferAttribute(w.water.position, 3));
      wg.setAttribute('aGwWater', new BufferAttribute(w.water.aux, 4));
      wg.setIndex(new BufferAttribute(w.water.index, 1));
      wg.computeVertexNormals();
      wg.computeBoundingSphere();
      water = new Mesh(wg, this.water);
      water.name = 'gardenworks-water';
      water.renderOrder = 2;
      water.visible = this.waterOn;
      water.userData.vegetation = true;
      this.parent.add(water);
    }
    let apron = null;
    if (w.apron && w.apron.index.length) {
      const ag = new BufferGeometry();
      ag.setAttribute('position', new BufferAttribute(w.apron.position, 3));
      ag.setAttribute('normal', new BufferAttribute(w.apron.normal, 3));
      ag.setAttribute('color', new BufferAttribute(w.apron.color, 3));
      const code = new Uint8Array((w.apron.position.length / 3) * 4);
      for (let i = 0; i < code.length; i += 4) {
        code[i] = GROUND_KIND.AREA;
        code[i + 2] = MAT.GRAVEL;
      }
      ag.setAttribute('aGround', new BufferAttribute(code, 4));
      ag.setIndex(new BufferAttribute(w.apron.index, 1));
      ag.computeBoundingSphere();
      apron = setupDecalMesh(new Mesh(ag, this.apron), DecalLevel.AREA, 6);
      apron.name = 'gardenworks-apron';
      apron.userData.vegetation = true;
      this.parent.add(apron);
    }
    this.tiles.set(entry, { mesh, water, apron, key: entry.key, triangles: n / 3 + (apron ? w.apron.index.length / 3 : 0), waterTriangles: water ? w.water.index.length / 3 : 0, solid });
  }

  remove(entry) {
    const t = this.tiles.get(entry);
    if (!t) return;
    this.tiles.delete(entry);
    if (this.query && t.solid) this.query.removeSolids(`gardenworks:${t.key}`);
    if (!t.mesh) return;
    t.mesh.removeFromParent();
    t.mesh.geometry.dispose();
    if (t.water) {
      t.water.removeFromParent();
      t.water.geometry.dispose();
    }
    if (t.apron) {
      t.apron.removeFromParent();
      t.apron.geometry.dispose();
    }
  }

  /**
   * @param {import('three').Vector3} cam @param {number} day day of the year (fractional) @param {number} snow 0..1
   */
  update(cam, day, snow) {
    const s = fountainSeason(day);
    const w = wallLeaves(day);
    this.season.value.set(s.boarded ? 1 : 0, w.leaves, w.turned, snow);
    this.waterOn = s.water;
    this.fade.value.z = s.water ? 1 : 0;
    for (const t of this.tiles.values()) {
      if (!t.mesh) continue;
      const bs = t.mesh.geometry.boundingSphere;
      const d = bs ? cam.distanceTo(bs.center) - bs.radius : 0;
      const near = d < this.distance;
      t.mesh.visible = near;
      t.mesh.castShadow = this.shadows && d < SHADOW_DISTANCE;
      if (t.water) t.water.visible = near && s.water;
      if (t.apron) t.apron.visible = near;
    }
  }

  /** Triangles drawn now. */
  triangles() {
    let n = 0;
    for (const t of this.tiles.values()) {
      if (t.mesh && t.mesh.visible) n += t.triangles;
      if (t.water && t.water.visible) n += t.waterTriangles;
    }
    return n;
  }

  dispose() {
    for (const e of [...this.tiles.keys()]) this.remove(e);
    this.material.dispose();
    this.apron.dispose();
    this.depth.dispose();
    this.water.dispose();
  }
}
