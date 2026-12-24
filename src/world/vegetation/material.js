/**
 * Materials of the trees and shrubs: lit three.js materials (MeshStandardMaterial) extended through
 * core/shader.js, so lights, received shadows, fog and tone mapping keep working.
 *
 * One canonical model per geometry family is drawn instanced; everything that makes a tree *this* tree happens in
 * the vertex shader from three per-instance vec4 attributes (classify.js `INST`):
 *
 * ```
 * iPos  x, y, z, h           foot of the trunk (world), height (m)
 * iShp  cr, rot, seed, sp    crown radius (m), turn about the vertical (rad), random 0..1, species index
 * iExt  flags, lean, dir, d  TREE_FLAG bits, lean (rad) and its direction, trunk diameter (m)
 * ```
 * - scale: height from `h`, crown width from `cr`, trunk girth from `d` (the bark carries `aRadial`), the bare
 *   trunk stretched to the species' crown base (and lifted over the road on boulevards);
 * - each limb turned and stretched a little about its own pivot (every tree its own crown);
 * - clipped crowns pressed into a box (`TREE_FLAG.CLIPPED`);
 * - wind: the trunk bends with the square of the height, gusts travel across the city with the wind, limbs sway
 *   about their pivots, leaf clusters flutter (`uWind`, `uTime`);
 * - season: per species and day (species.js `foliage`, recomputed here per instance with a few days of jitter):
 *   leaves unfold small in May, turn colour leaf by leaf, fall in the order they turned; the twigs show through;
 *   lime blossom, lilac, chestnut candles, rowan berries; snow on the upper side of branches (`uSnow`);
 * - level of detail: every instance fades in and out over distance bands. Leaves change over cluster by cluster: in a
 *   band the cards of the leaving level shrink into their twigs one after another while those of the next level
 *   unfold in the complementary share (`vegCards`), the pictures of the far trees fill in clump by clump; only the
 *   wood, the same in both levels, fades by its share of the pixel (alpha to coverage, render/coverage.js; a dither
 *   where the frame has no samples). (A crown dithered pixel by pixel dissolved into dust.) Vertices of
 *   what is not shown collapse to one point. Shadows switch hard at the middle of a band.
 *
 * Species data lives in a small float texture (`speciesTexture`), one row per species, rewritten when the day
 * changes; see `SPECIES_TEXELS`.
 *
 * Impostors (far trees) are camera-facing quads whose pictures are baked at start-up from the full models into an
 * atlas (impostor.js): a side and a top view per family, leaves and wood apart, so a far tree is bare in winter.
 */
import {
  DataTexture,
  DoubleSide,
  FloatType,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NearestFilter,
  RGBADepthPacking,
  RGBAFormat,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { extendMaterial, defineChunk } from '../../core/shader.js';
import { coverageMaterial, coverageUniform } from '../../render/coverage.js';
import { SPECIES, SPECIES_COUNT, foliage, summerColor } from './species.js';
import { ATLAS_GRID, LEAF_CELL_PX } from './textures.js';
import { IMPOSTOR_MARGIN, IMPOSTOR_TOP, IMPOSTOR_CELL } from './impostor.js';

/** Texels per species row of the species texture. */
export const SPECIES_TEXELS = 8;
/*
 * x0 pheno: leaf-out, colour starts, colour complete, bare (evergreens: -999, 999, 999, 9999)
 * x1 summer leaf colour (linear rgb), gloss
 * x2 autumn colour A (linear), flower amount today
 * x3 autumn colour B (linear), leaf atlas cell
 * x4 bark colour (linear), bark style
 * x5 flower colour (linear), family
 * x6 width, crown base, evergreen, -
 */

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
function hexLinear(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [srgbToLinear(((v >> 16) & 255) / 255), srgbToLinear(((v >> 8) & 255) / 255), srgbToLinear((v & 255) / 255)];
}
const bytesLinear = (rgb) => [srgbToLinear(rgb[0] / 255), srgbToLinear(rgb[1] / 255), srgbToLinear(rgb[2] / 255)];

/**
 * The species texture (float RGBA, `SPECIES_TEXELS` x species).
 * @returns {{texture: DataTexture, update: (day: number) => void}}
 */
export function createSpeciesTexture() {
  const data = new Float32Array(SPECIES_TEXELS * SPECIES_COUNT * 4);
  const texture = new DataTexture(data, SPECIES_TEXELS, SPECIES_COUNT, RGBAFormat, FloatType);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.name = 'vegetation-species';
  const put = (s, x, a, b, c, d) => {
    const o = (s * SPECIES_TEXELS + x) * 4;
    data[o] = a;
    data[o + 1] = b;
    data[o + 2] = c;
    data[o + 3] = d;
  };
  for (let s = 0; s < SPECIES_COUNT; s++) {
    const sp = SPECIES[s];
    if (sp.pheno) put(s, 0, sp.pheno[0], sp.pheno[1], sp.pheno[2], sp.pheno[3]);
    else put(s, 0, -999, 999, 999, 9999);
    const a = hexLinear(sp.autA);
    const b = hexLinear(sp.autB);
    const k = hexLinear(sp.bark);
    const f = sp.flower ? hexLinear(sp.flower[0]) : [1, 1, 1];
    put(s, 3, b[0], b[1], b[2], sp.leaf);
    put(s, 4, k[0], k[1], k[2], sp.barkStyle);
    put(s, 5, f[0], f[1], f[2], sp.family);
    put(s, 6, sp.width, sp.base, sp.pheno ? 0 : 1, 0);
    put(s, 2, a[0], a[1], a[2], 0);
  }
  let last = NaN;
  function update(day) {
    const d = Math.round(day * 4) / 4;
    if (d === last) return;
    last = d;
    for (let s = 0; s < SPECIES_COUNT; s++) {
      const sp = SPECIES[s];
      const c = bytesLinear(summerColor(s, d));
      put(s, 1, c[0], c[1], c[2], sp.gloss);
      const o = (s * SPECIES_TEXELS + 2) * 4;
      data[o + 3] = foliage(s, d).flower;
    }
    texture.needsUpdate = true;
  }
  return { texture, update };
}

/* ------------------------------------------------------------------------------------------------ GLSL */

defineChunk(
  'vw_veg_common',
  /* glsl */ `
uniform sampler2D uVegSpecies;
uniform float uVegDay;
float vegHash(float n) { return fract(sin(n) * 43758.5453); }
bool vegFlag(float flags, float bit) { return mod(floor(flags / bit + 0.001), 2.0) > 0.5; }
vec4 vegSp(int x, float s) { return texelFetch(uVegSpecies, ivec2(x, int(s + 0.5)), 0); }
// fallen, turned, grow of an instance on a day (species.js foliage)
vec3 vegFoliage(vec4 ph, float d) {
  if (ph.x < -500.0) return vec3(0.0, 0.0, 1.0);
  float fall0 = ph.y + (ph.z - ph.y) * 0.6;
  if (d < 200.0) {
    return vec3(1.0 - smoothstep(ph.x - 12.0, ph.x + 2.0, d), 0.0, 0.4 + 0.6 * smoothstep(ph.x - 8.0, ph.x + 16.0, d));
  }
  return vec3(smoothstep(fall0, ph.w, d), smoothstep(ph.y, ph.z, d), 1.0);
}
// interleaved gradient noise: the dither of the level-of-detail cross-fade
float vegDither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`,
);

defineChunk(
  'vw_veg_vertex',
  /* glsl */ `
attribute vec4 iPos;
attribute vec4 iShp;
attribute vec4 iExt;
uniform vec3 uVegCam;
uniform vec4 uVegBand;
uniform vec3 uWind;
uniform float uTime;
varying vec4 vVegB; // fade in, fade out, height above the foot (m), flags
varying vec4 vVegC; // fallen, turned, grow, seed
// fade of this instance by its distance from the main camera: x fade in, y fade out
vec2 vegFade() {
  vec3 c = iPos.xyz + vec3(0.0, iPos.w * 0.5, 0.0);
  float d = distance(c, uVegCam);
  return vec2(smoothstep(uVegBand.x, uVegBand.y, d), 1.0 - smoothstep(uVegBand.z, uVegBand.w, d));
}
void vegSeason() {
  float sp = iShp.w;
  float d = uVegDay + (iShp.z - 0.5) * 9.0;
  vec3 f = vegFoliage(vegSp(0, sp), d);
  if (vegFlag(iExt.x, 4.0)) f.x = 1.0; // dead elm
  vVegC = vec4(f, iShp.z);
}
// trunk bend and gusts: horizontal displacement at height fraction y01
vec2 vegBend(float y01, float h, out vec2 wd, out float wn) {
  float ws = length(uWind.xz);
  wd = ws > 0.05 ? uWind.xz / ws : vec2(0.7071, 0.7071);
  wn = clamp(ws / 10.0, 0.0, 1.6);
  float ph = iShp.z * 6.2832;
  float g = 0.5 + 0.5 * sin(dot(iPos.xz, wd) * 0.045 - uTime * (0.4 + 0.12 * ws) + ph * 0.15);
  g *= g;
  float stiff = clamp(14.0 / max(h, 3.0), 0.6, 2.5);
  float bend = (0.003 + 0.02 * wn * wn) * (0.35 + 0.65 * g);
  float osc = (0.0025 + 0.006 * wn) * (sin(uTime * (1.6 + 0.5 * iShp.z) * stiff + ph) + 0.4 * sin(uTime * 3.1 * stiff + ph * 2.3));
  return wd * h * (bend + osc * (0.4 + g)) * y01 * y01;
}
`,
);

defineChunk(
  'vw_veg_tree_vertex',
  /* glsl */ `
#include <vw_veg_common>
#include <vw_veg_vertex>
attribute vec4 aBranch;
attribute vec4 aInfo;
attribute vec3 aRadial;
uniform vec4 uVegFam; // canonical crown radius, canonical crown base, canonical girth, -
varying vec4 vVegA; // kind (0 bark, 1 card), ao, card id, species
varying vec2 vVegUv;
varying vec3 vVegN;
void vegPlace(vec3 p, vec3 n, out vec3 op, out vec3 on) {
  vec2 fade = vegFade();
  vVegB = vec4(fade, 0.0, iExt.x);
  vVegA = vec4(aInfo.x, aInfo.y, aInfo.w, iShp.w);
  vVegUv = uv;
  vegSeason();
  on = vec3(0.0, 1.0, 0.0);
  op = iPos.xyz;
  if (fade.x <= 0.0 || fade.y <= 0.0) return;
  float h = iPos.w;
  float cr = iShp.x;
  float flags = iExt.x;
  vec4 shape = vegSp(6, iShp.w);
  float level = aBranch.w;
  vec3 piv = aBranch.xyz;
  vec3 axis = p - aRadial;
  vec3 rad = aRadial;
  vec3 nn = n;
  // every limb turned and stretched a little about its pivot
  if (level > 0.5) {
    float hs = vegHash(dot(piv, vec3(127.1, 311.7, 74.7)) + iShp.z * 91.3);
    float a = (hs - 0.5) * 0.9;
    float ca = cos(a);
    float sa = sin(a);
    float st = 0.86 + 0.26 * fract(hs * 7.13);
    vec2 d = axis.xz - piv.xz;
    axis.xz = piv.xz + vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca) * st;
    axis.y = piv.y + (axis.y - piv.y) * (0.5 + 0.5 * st);
    rad.xz = vec2(rad.x * ca - rad.z * sa, rad.x * sa + rad.z * ca);
    nn.xz = vec2(nn.x * ca - nn.z * sa, nn.x * sa + nn.z * ca);
  }
  // the bare trunk stretched to the species' crown base (lifted over the roadway on boulevards)
  float fb = uVegFam.y;
  float sb = shape.y;
  if (vegFlag(flags, 2.0)) sb = max(sb, min(0.5, 4.2 / h));
  float y = axis.y;
  float yr = y < fb ? y * sb / max(fb, 0.001) : sb + (y - fb) * (1.0 - sb) / max(1.0 - fb, 0.001);
  float sxz = cr / uVegFam.x;
  vec3 q = vec3(axis.x * sxz, yr * h, axis.z * sxz);
  // clipped crowns: walls and a flat top
  if (vegFlag(flags, 1.0) && level > 0.5) {
    float lim = cr * 0.78;
    q.xz = clamp(q.xz, vec2(-lim), vec2(lim));
    q.y = min(q.y, h * 0.95);
    nn = normalize(nn + vec3(sign(q.x) * step(lim * 0.98, abs(q.x)), 0.0, sign(q.z) * step(lim * 0.98, abs(q.z))) * 2.0);
  }
  float gs = 0.5 * iExt.w / uVegFam.z;
  q += rad * gs;
  nn = normalize(vec3(nn.x / sxz, nn.y / h, nn.z / sxz) * h);
  // turn and lean
  float c = cos(iShp.y);
  float s = sin(iShp.y);
  q.xz = vec2(q.x * c - q.z * s, q.x * s + q.z * c);
  nn.xz = vec2(nn.x * c - nn.z * s, nn.x * s + nn.z * c);
  vec2 ld = vec2(cos(iExt.z), sin(iExt.z));
  q.xz += ld * q.y * iExt.y;
  // wind
  vec2 wd;
  float wn;
  q.xz += vegBend(q.y / h, h, wd, wn);
  float ph = aInfo.z * 6.2832 + iShp.z * 17.0;
  if (level > 0.5) {
    float rb = length(p - piv) * h;
    float sw = rb * (0.006 + 0.014 * wn) * sin(uTime * (1.9 + aInfo.z) + ph);
    q += vec3(wd.x, 0.25, wd.y) * sw + vec3(-wd.y, 0.0, wd.x) * sw * 0.5 * sin(uTime * 1.3 + ph * 1.7);
  }
  if (aInfo.x > 0.5) {
    float fl = (0.01 + 0.035 * wn) * sin(uTime * (7.0 + 3.0 * aInfo.z) + aInfo.w * 40.0 + ph);
    q += nn * fl;
  }
  vVegB.z = q.y;
  op = iPos.xyz + q;
  on = nn;
  vVegN = nn;
}
// the share of each leaf card in the bands: 1 the whole cluster, 0 gone; a card has its own turn (all but the shadows)
void vegCards(inout vec3 op) {
  if (aInfo.x < 0.5) return;
  float turn = fract(aInfo.w * 37.719 + iShp.z * 5.31);
  float s = min(clamp((vVegB.y * 1.25 - turn) * 4.0, 0.0, 1.0), clamp((vVegB.x * 1.25 - 1.0 + turn) * 4.0, 0.0, 1.0));
  if (s <= 0.02) op = iPos.xyz;
  vVegC.z *= max(s, 0.02);
}
`,
);

defineChunk(
  'vw_veg_tree_fragment',
  /* glsl */ `
#include <vw_veg_common>
uniform sampler2D uVegLeaves;
uniform sampler2D uVegBarkTex;
uniform vec4 uVegFam;
varying vec4 vVegA;
varying vec4 vVegB;
varying vec4 vVegC;
varying vec2 vVegUv;
varying vec3 vVegN;
float vegRidge; // the relief of the bark, 0 in a fissure to 1 on a plate
float vegCov; // the share of the pixel that is covered
float vegFar; // 0 the leaves are seen one by one .. 1 a leaf is smaller than a pixel: their mean
// colour of a leaf: order the place of the leaf in the turn of the year (also its hash), blossom the share in flower
vec3 vegLeaf(float sp, float order, float soft, float blossom) {
  vec4 ab = vegSp(3, sp);
  vec4 aa = vegSp(2, sp);
  vec3 aut = fract(order * 7.31) < 0.35 ? ab.rgb : aa.rgb;
  float turn = (1.0 - smoothstep(vVegC.y - soft, vVegC.y + 0.12 + soft, order)) * smoothstep(0.0, 0.04, vVegC.y);
  return mix(mix(vegSp(1, sp).rgb, aut, turn), vegSp(5, sp).rgb, blossom);
}
// colour of the leaf or twig pixel of a card, or of the bark; kind: 2 leaf, 1 twig, 0 bark; false = nothing
bool vegSurface(out vec3 col, out float kind) {
  float sp = vVegA.w;
  col = vec3(0.0);
  kind = 0.0;
  vegRidge = 0.0;
  vegCov = 1.0;
  vegFar = 0.0;
  vec4 bark = vegSp(4, sp);
  if (vVegA.x < 0.5) {
    vec4 t = texture2D(uVegBarkTex, vec2(vVegUv.x, vVegUv.y * 0.6));
    // furrows, and over the plates the same again, finer: cracks for whoever stands at the trunk
    t.r = texture2D(uVegBarkTex, vec2(vVegUv.x, vVegUv.y * 1.7)).r
      * (0.68 + 0.5 * texture2D(uVegBarkTex, vec2(vVegUv.x * 3.0 + 0.37, vVegUv.y * 6.3)).r);
    float st = bark.w;
    vec3 b = bark.rgb;
    vegRidge = st < 1.5 ? t.r : t.b;
    if (st < 0.5) col = b * (0.5 + 0.85 * t.r);
    else if (st < 1.5) {
      col = mix(vec3(0.03, 0.03, 0.028), b, t.g);
      col = mix(b * (0.35 + 0.4 * t.r), col, smoothstep(0.6, 2.2, vVegB.z)); // dark, cracked foot of a birch
    } else if (st < 2.5) col = b * (0.8 + 0.3 * t.r * t.b);
    else col = b * (0.45 + 0.65 * t.b);
    if (vegFlag(vVegB.w, 8.0) && vVegB.z < 1.4) {
      // limewash: brushed on up to the chest with an uneven edge, thin in the furrows, splashed with earth at the foot
      float line = 1.2 + 0.05 * sin(vVegUv.x * 18.85 + vVegC.w * 40.0) + 0.06 * (t.g - 0.5);
      float wash = (1.0 - smoothstep(line - 0.02, line + 0.03, vVegB.z)) * (0.5 + 0.5 * smoothstep(0.1, 0.45, t.r)) * (0.45 + 0.55 * smoothstep(0.03, 0.3, vVegB.z));
      col = mix(col, vec3(0.63, 0.63, 0.59), wash);
    }
    return true;
  }
  float cell = vegSp(3, sp).w;
  vec2 c0 = vec2(mod(cell, ${ATLAS_GRID}.0), floor(cell / ${ATLAS_GRID}.0));
  vec2 uv = vVegUv;
  // young leaves unfold small: the cluster shrinks towards its twig
  vec2 lu = uv;
  float part = 0.0;
  // the cards of the cheap broad-leaved model are twice as big: four clusters each, turned four ways, so that a leaf
  // keeps its size from one level to the next
  float four = uVegFam.w > 0.5 && uVegFam.x > 0.2 ? 2.0 : 1.0;
  if (four > 1.5) {
    vec2 q = step(vec2(0.5), uv);
    lu = fract(uv * 2.0);
    if (q.x + q.y > 1.5) lu = 1.0 - lu;
    else if (q.x > 0.5) lu = vec2(1.0 - lu.y, lu.x);
    else if (q.y > 0.5) lu = vec2(lu.y, 1.0 - lu.x);
    part = dot(q, vec2(0.37, 0.59));
  }
  vec2 gu = (lu - vec2(0.5, 0.0)) / vVegC.z + vec2(0.5, 0.0);
  float inside = step(0.0, gu.x) * step(gu.x, 1.0) * step(gu.y, 1.0);
  float scale = four / (max(vVegC.z, 0.05) * ${ATLAS_GRID}.0);
  vec4 t = textureGrad(uVegLeaves, (c0 + clamp(gu, 0.004, 0.996)) / ${ATLAS_GRID}.0, dFdx(vVegUv) * scale, dFdy(vVegUv) * scale);
  float cover = t.r * inside;
  float id = t.g / max(t.r, 0.004);
  float order = fract(id * 0.731 + vVegA.z * 0.618 + vVegC.w * 0.27 + part);
  vec2 fw = fwidth(vVegUv) * ${LEAF_CELL_PX}.0;
  float texels = max(fw.x, fw.y);
  // Leaves of a pixel or less: drawn one by one they are confetti (a hash picks another leaf for every pixel). Their
  // mean instead: what the cluster covers, less the share that has fallen, in the tone of the cluster.
  float small = texels * four / max(vVegC.z, 0.3);
  vegFar = smoothstep(3.0, 11.0, small);
  float leafy = mix(
    clamp((cover - 0.42) / max(fwidth(cover), 0.06) + 0.5, 0.0, 1.0) * step(vVegC.x, order),
    smoothstep(0.1, 0.5, cover) * (1.0 - vVegC.x), vegFar);
  // fine twigs melt away down the mip chain: once the cell is minified their coverage counts for more, so a
  // bare crown keeps its grey haze of twigs at any distance instead of turning into a few sticks
  float tw = four < 1.5 && inside > 0.5 && vVegC.z > 0.99 ? t.a : texture2D(uVegLeaves, (c0 + clamp(uv, 0.004, 0.996)) / ${ATLAS_GRID}.0).a;
  float mip = clamp(log2(max(texels, 1.0)) * 0.5, 0.0, 1.0);
  float twiggy = mix(clamp((tw - 0.42) / max(fwidth(tw), 0.06) + 0.5, 0.0, 1.0), clamp(tw * 5.0 - 0.08, 0.0, 1.0), mip);
  if (leafy > 0.02 && leafy >= twiggy * (1.0 - leafy)) {
    vec4 aa = vegSp(2, sp);
    float tuft = fract(vVegA.z * 7.713 + vVegC.w * 3.1 + part * 2.7); // the cluster's own hash
    vec3 one = vec3(0.0), all = vec3(0.0);
    if (vegFar < 1.0) {
      // blossom and the tone of single leaves, too, are only told apart while a leaf is some pixels wide
      float blur = smoothstep(1.2, 5.0, small);
      one = vegLeaf(sp, order, 0.0, mix(step(fract(order * 13.7), aa.w * 0.3), aa.w * 0.36 * tuft, blur)) * mix(0.78 + 0.42 * fract(order * 17.3), 0.99, 0.75 * blur);
    }
    if (vegFar > 0.0) all = vegLeaf(sp, tuft, 0.1, aa.w * 0.36 * tuft) * (0.9 + 0.18 * fract(tuft * 5.7));
    col = mix(one, all, vegFar) * (0.88 + 0.24 * fract(vVegC.w * 7.7));
    kind = 2.0;
    vegCov = leafy;
    return true;
  }
  if (twiggy > 0.02) {
    col = bark.rgb * 0.7;
    kind = 1.0;
    vegCov = twiggy;
    return true;
  }
  return false;
}
`,
);

/**
 * @typedef {Object} TreeMaterialSet
 * @property {MeshStandardMaterial} material
 * @property {MeshDepthMaterial} depth
 * @property {{value: Vector4}} band fade band (in start, in end, out start, out end), metres
 */

/**
 * Shared uniforms of every vegetation material. `uVegCam` is the main camera (the shadow pass needs it too).
 * @param {Object} envUniforms `ctx.env.uniforms`
 * @param {Object} tex `{ leaves, bark, species }`
 */
export function createSharedUniforms(envUniforms, tex) {
  return {
    uVegSpecies: { value: tex.species },
    uVegLeaves: { value: tex.leaves },
    uVegBarkTex: { value: tex.bark },
    uVegDay: { value: 172 },
    uVegCam: { value: new Vector3() },
    uTime: envUniforms.uTime,
    uWind: envUniforms.uWind,
    uSnow: envUniforms.uSnow,
    uWetness: envUniforms.uWetness,
    uVwA2C: coverageUniform,
  };
}

/**
 * The leaves of a crown hide the sky from each other: without this the sheen of a grey sky lay on whole clumps deep in
 * the crown and turned them grey (`vegSheen`, set where the colour is).
 */
const SHEEN = 'material.specularColor *= vegSheen; material.specularColorBlended *= vegSheen; material.specularF90 *= vegSheen;';

/** Plates 1.2 cm proud of their fissures: the slope of `vegRidge` over the surface, off its change from pixel to pixel. */
const BARK_RELIEF = /* glsl */ `
if (vegKind < 0.5) {
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
  vec3 r1 = cross(py, normal), r2 = cross(normal, px);
  float det = dot(px, r1);
  vec2 dh = vec2(dFdx(vegRidge), dFdy(vegRidge)) * 0.012;
  vec3 bent = abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2);
  float bl = length(bent);
  if (bl > 1e-7) normal = normalize(mix(normal, bent / bl, 0.8) + vec3(0.0, 0.0, 1e-5));
}`;

/**
 * Material and shadow material of the instanced tree models of one family and level.
 * @param {Object} shared createSharedUniforms
 * @param {{radius: number, base: number, girth: number}} fam canonical shape of the family (treegeom.js)
 * @param {number} lod 0 | 1
 * @returns {TreeMaterialSet}
 */
export function createTreeMaterial(shared, fam, lod) {
  const band = { value: new Vector4(-2, -1, 40, 50) };
  const famU = { value: new Vector4(fam.radius, fam.base, fam.girth, lod) };
  const uniforms = { ...shared, uVegBand: band, uVegFam: famU };
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, side: DoubleSide });
  material.name = `vegetation-tree-${lod}`;
  material.shadowSide = DoubleSide;
  extendMaterial(material, {
    id: 'vegetation-tree',
    uniforms,
    vertexHeader: '#include <vw_veg_tree_vertex>\nvec3 vegP; vec3 vegN;',
    vertex: {
      beginnormal_vertex: { after: 'vegPlace(position, normal, vegP, vegN); objectNormal = vegN;' },
      begin_vertex: { after: 'vegCards(vegP); transformed = vegP;' },
    },
    fragmentHeader: '#include <vw_veg_tree_fragment>\n#include <vw_coverage>\nuniform float uSnow;\nuniform float uWetness;\nfloat vegKind; float vegSheen;',
    fragment: {
      map_fragment: {
        after: /* glsl */ `
        {
          vec3 vc;
          if (!vegSurface(vc, vegKind)) discard;
          // one of the two levels always holds its wood whole: their limbs do not lie quite on each other, and a
          // complementary dither let the sky through along every edge
          if (vVegA.x < 0.5) vegCov = clamp(vVegB.y * 2.0, 0.0, 1.0) * clamp(vVegB.x * 2.0, 0.0, 1.0);
          // without multisampling a leaf is there or not; every cluster has a dither of its own, so that two layers
          // of twigs hide more than one
          if (uVwA2C < 0.5 && vegKind > 1.5) vegCov = step(0.5, vegCov);
          diffuseColor.a = vwCoverage(vegCov, vegDither(gl_FragCoord.yx + 5.3 + floor(vVegA.z * 61.0) * 7.0));
          if (diffuseColor.a <= 0.0) discard;
          // snow lies on the upper side of limbs; on twigs it clings all round, so a snowy crown is white even
          // seen from below
          float ny = normalize(vVegN).y;
          float evergreen = vegSp(6, vVegA.w).z;
          float snow = vegKind < 0.5 ? uSnow * smoothstep(-0.05, 0.55, ny)
            : vegKind < 1.5 ? uSnow * (0.55 + 0.4 * smoothstep(-0.3, 0.6, ny))
            : uSnow * evergreen * 0.85 * smoothstep(0.2, 0.75, ny);
          if (vegKind < 1.5) vc *= 1.0 - 0.35 * uWetness;
          vc = mix(vc, vec3(0.86, 0.88, 0.92), clamp(snow, 0.0, 0.92));
          diffuseColor.rgb = vc * mix(vegKind < 0.5 ? 0.62 : 0.42, 1.0, vVegA.y);
          vegSheen = (vegKind > 1.5 ? 0.5 : 0.85) * (0.3 + 0.7 * vVegA.y);
        }`,
      },
      roughnessmap_fragment: { after: 'roughnessFactor = vegKind > 1.5 ? 0.87 - 0.3 * vegSp(1, vVegA.w).w : 0.92;' },
      normal_fragment_begin: { after: `normal *= faceDirection;\n${BARK_RELIEF}` },
      lights_physical_fragment: { after: SHEEN },
    },
  });

  coverageMaterial(material);

  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  depth.name = `vegetation-tree-depth-${lod}`;
  extendMaterial(depth, {
    id: 'vegetation-tree-depth',
    uniforms,
    vertexHeader: '#include <vw_veg_tree_vertex>\nvec3 vegP; vec3 vegN;',
    vertex: {
      begin_vertex: {
        after: /* glsl */ `vegPlace(position, normal, vegP, vegN);
        // shadows switch hard in the middle of the fade band
        if (vVegB.x < 0.5 || vVegB.y <= 0.5) vegP = iPos.xyz;
        transformed = vegP;`,
      },
    },
    fragmentHeader: '#include <vw_veg_tree_fragment>',
    fragment: {
      clipping_planes_fragment: {
        after: '{ vec3 vc; float vk; if (!vegSurface(vc, vk) || vegCov <= (vk > 1.5 ? 0.5 : 0.96 * vegDither(gl_FragCoord.yx + 5.3))) discard; }',
      },
    },
  });
  return { material, depth, band };
}

defineChunk(
  'vw_veg_impostor_vertex',
  /* glsl */ `
#include <vw_veg_common>
#include <vw_veg_vertex>
varying vec4 vVegA; // -, -, top view weight, species
varying vec4 vVegI; // atlas cell origin of the family (x, y), quad uv
varying vec3 vVegN;
void vegImpostor(vec3 p, out vec3 op, out vec3 on) {
  vec2 fade = vegFade();
  vVegB = vec4(fade, 0.0, iExt.x);
  vegSeason();
  float sp = iShp.w;
  float fam = vegSp(5, sp).w;
  // every other tree shows the picture mirrored: a far row of one species does not repeat one crown
  vVegI = vec4(0.0, fam, iShp.z > 0.5 ? 1.0 - uv.x : uv.x, uv.y);
  op = iPos.xyz;
  on = vec3(0.0, 1.0, 0.0);
  vVegA = vec4(0.0, 0.0, 0.0, sp);
  vVegN = on;
  if (fade.x <= 0.0 || fade.y <= 0.0) return;
  float h = iPos.w;
  float cr = iShp.x;
  vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 camF = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  float top = smoothstep(0.55, 0.9, camF.y);
  vVegA.z = top;
  vec3 right = normalize(vec3(camR.x, 0.0, camR.z) + vec3(0.0001, 0.0, 0.0));
  vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), camU, top));
  float mg = ${IMPOSTOR_MARGIN.toFixed(3)};
  float ty = ${IMPOSTOR_TOP.toFixed(3)};
  vec2 hs2 = mix(vec2(cr * mg, h * 0.5 * ty), vec2(cr * mg), top);
  vec3 centre = iPos.xyz + vec3(0.0, mix(h * 0.5 * ty, h * 0.62, top), 0.0);
  vec2 wd;
  float wn;
  vec2 bend = vegBend(p.y, h, wd, wn);
  op = centre + right * p.x * 2.0 * hs2.x + up * (p.y - 0.5) * 2.0 * hs2.y;
  op.xz += bend * (1.0 - top);
  vec3 back = normalize(camF + vec3(0.0, 0.0001, 0.0));
  on = normalize(right * p.x * 1.4 + up * (p.y - 0.4) * 1.1 + back * 0.75 + vec3(0.0, 0.35, 0.0));
  vVegB.z = op.y - iPos.y;
  vVegN = on;
}
`,
);

defineChunk(
  'vw_veg_impostor_fragment',
  /* glsl */ `
#include <vw_veg_common>
uniform sampler2D uVegImpAtlas;
uniform vec2 uVegImpGrid; // columns, rows of the atlas
float vegCov; // the share of the pixel that is covered
vec3 vegFacing; // which way the leaf of this pixel faces, off the round of the crown
varying vec4 vVegA;
varying vec4 vVegB;
varying vec4 vVegC;
varying vec4 vVegI;
varying vec3 vVegN;
// colour of a leaf: order the place of the leaf in the turn of the year (also its hash), blossom the share in flower
vec3 vegLeaf(float sp, float order, float soft, float blossom) {
  vec4 ab = vegSp(3, sp);
  vec4 aa = vegSp(2, sp);
  vec3 aut = fract(order * 7.31) < 0.35 ? ab.rgb : aa.rgb;
  float turn = (1.0 - smoothstep(vVegC.y - soft, vVegC.y + 0.12 + soft, order)) * smoothstep(0.0, 0.04, vVegC.y);
  return mix(mix(vegSp(1, sp).rgb, aut, turn), vegSp(5, sp).rgb, blossom);
}
// clumps of leaves in the picture of a crown: 0..1, about evenly spread
float vegClump(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(12.9898, 78.233)), dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233)), dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233)), dot(i + 1.0, vec2(12.9898, 78.233)))) * 43758.5453);
  return smoothstep(0.12, 0.88, mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y));
}
vec4 vegImpCell(float col, vec2 uv) {
  vec2 c = vec2(col, vVegI.y);
  return texture2D(uVegImpAtlas, (c + clamp(uv, 0.003, 0.997)) / uVegImpGrid);
}
bool vegImpSurface(out vec3 col, out float kind, out float ao) {
  float sp = vVegA.w;
  vec2 uv = vVegI.zw;
  float top = vVegA.z;
  vec4 ls = vegImpCell(0.0, uv);
  vec4 lt = vegImpCell(1.0, uv);
  vec4 l = mix(ls, lt, top);
  col = vec3(0.0);
  kind = 0.0;
  ao = 1.0;
  vegCov = 1.0;
  vegFacing = vec3(0.0);
  float order = fract(l.g / max(l.r, 0.004) + vVegC.w * 0.27);
  vec2 fw = fwidth(uv) * ${IMPOSTOR_CELL}.0;
  float texels = max(fw.x, fw.y);
  // a leaf of the picture is some four texels: under a pixel or so only the clumps and the mean of the leaves show
  float far = smoothstep(0.8, 2.6, texels);
  float tuft = vegClump(uv * vec2(7.0, 9.0) + vVegC.w * 53.0);
  float leafy = mix(
    clamp((l.r - 0.4) / max(fwidth(l.r), 0.08) + 0.5, 0.0, 1.0) * step(vVegC.x, order),
    smoothstep(0.08, 0.5, l.r) * (1.0 - vVegC.x), far);
  vec4 w = mix(vegImpCell(2.0, uv), vegImpCell(3.0, uv), top);
  // the wood cells hold the twigs as a coverage: the haze of a bare crown
  float twiggy = clamp((w.r - 0.1) / 0.6, 0.0, 1.0);
  if (leafy > 0.02 && leafy >= twiggy * (1.0 - leafy)) {
    vec4 aa = vegSp(2, sp);
    vec3 one = vec3(0.0), all = vec3(0.0);
    if (far < 1.0) one = vegLeaf(sp, order, 0.0, step(fract(order * 13.7), aa.w * 0.3)) * (0.8 + 0.4 * fract(order * 17.3));
    if (far > 0.0) all = vegLeaf(sp, tuft, 0.1, aa.w * 0.36 * tuft) * (0.9 + 0.18 * tuft);
    col = mix(one, all, far) * (0.88 + 0.24 * fract(vVegC.w * 7.7));
    ao = l.b / max(l.r, 0.004);
    kind = 2.0;
    vegCov = leafy;
    // the leaves of the full model face every way: against the sun some of them catch it, others are in shade; from
    // afar whole clumps do
    vec3 lone = vec3(fract(order * 23.1), fract(order * 41.7), fract(order * 67.3)) - 0.5;
    vec3 lump = vec3(tuft, vegClump(uv * vec2(6.0, 8.0) + vVegC.w * 19.0), vegClump(uv * vec2(5.0, 7.0) + vVegC.w * 83.0)) - 0.5;
    vegFacing = mix(lone * 1.7, lump * 0.8, far);
    return true;
  }
  if (twiggy > 0.02) {
    col = vegSp(4, sp).rgb * 0.75;
    ao = w.b / max(w.r, 0.004);
    kind = 1.0;
    vegCov = twiggy;
    return true;
  }
  return false;
}
`,
);

/**
 * Material and shadow material of the impostors.
 * @param {Object} shared createSharedUniforms
 * @param {{atlas: import('three').Texture, cols: number, rows: number}} imp impostor.js
 * @returns {TreeMaterialSet}
 */
export function createImpostorMaterial(shared, imp) {
  const band = { value: new Vector4(100, 140, 1500, 1600) };
  const uniforms = {
    ...shared,
    uVegBand: band,
    uVegImpAtlas: { value: imp.atlas },
    uVegImpGrid: { value: new Vector2(imp.cols, imp.rows) },
  };
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: DoubleSide });
  material.name = 'vegetation-impostor';
  extendMaterial(material, {
    id: 'vegetation-impostor',
    uniforms,
    vertexHeader: '#include <vw_veg_impostor_vertex>\nvec3 vegP; vec3 vegN;',
    vertex: {
      beginnormal_vertex: { after: 'vegImpostor(position, vegP, vegN); objectNormal = vegN;' },
      begin_vertex: { after: 'transformed = vegP;' },
    },
    fragmentHeader: '#include <vw_veg_impostor_fragment>\n#include <vw_coverage>\nuniform float uSnow;\nfloat vegKind; float vegSheen;',
    fragment: {
      map_fragment: {
        after: /* glsl */ `
        {
          vec3 vc;
          float ao;
          if (!vegImpSurface(vc, vegKind, ao)) discard;
          // the leaves of the picture fill in clump by clump, the wood evenly
          if (vegKind > 1.5) vegCov *= step(1.0 - vVegB.x, vegClump(vVegI.zw * vec2(9.0, 12.0) + vVegC.w * 37.0));
          else vegCov *= clamp(vVegB.x * 2.0, 0.0, 1.0);
          if (uVwA2C < 0.5 && vegKind > 1.5) vegCov = step(0.5, vegCov);
          diffuseColor.a = vwCoverage(vegCov * clamp(vVegB.y * 1.02, 0.0, 1.0), vegDither(gl_FragCoord.yx + 5.3 + floor(vVegC.w * 61.0) * 7.0));
          if (diffuseColor.a <= 0.0) discard;
          float evergreen = vegSp(6, vVegA.w).z;
          float snow = uSnow * (vegKind < 1.5 ? 0.55 : evergreen * 0.5) * (0.5 + 0.5 * vVegA.z);
          vc = mix(vc, vec3(0.86, 0.88, 0.92), snow);
          diffuseColor.rgb = vc * mix(0.45, 1.0, ao);
          vegSheen = 0.5 * (0.3 + 0.7 * ao);
        }`,
      },
      normal_fragment_begin: { after: 'normal = normalize(normal * faceDirection + vegFacing + vec3(0.0, 0.0, 1e-4));' },
      lights_physical_fragment: { after: SHEEN },
    },
  });
  coverageMaterial(material);
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  depth.name = 'vegetation-impostor-depth';
  extendMaterial(depth, {
    id: 'vegetation-impostor-depth',
    uniforms,
    vertexHeader: '#include <vw_veg_impostor_vertex>\nvec3 vegP; vec3 vegN;',
    vertex: {
      begin_vertex: {
        after: 'vegImpostor(position, vegP, vegN); if (vVegB.x < 0.5 || vVegB.y <= 0.5) vegP = iPos.xyz; transformed = vegP;',
      },
    },
    fragmentHeader: '#include <vw_veg_impostor_fragment>',
    fragment: {
      clipping_planes_fragment: { after: '{ vec3 vc; float vk; float ao; if (!vegImpSurface(vc, vk, ao) || vegCov <= (vk > 1.5 ? 0.5 : 0.96 * vegDither(gl_FragCoord.yx + 5.3))) discard; }' },
    },
  });
  return { material, depth, band };
}
