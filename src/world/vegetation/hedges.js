/**
 * Hedges and hanging flower baskets.
 *
 * Hedges (classify.js `hedges`, from the mapped `barrier=hedge`): straight pieces of at most 12 m, one instanced
 * subdivided box shaped in the vertex shader. Styles (classify.js `HEDGE_STYLE`):
 * - CLIPPED: privet and hawthorn cut to a box with softened top edges;
 * - TRELLIS: the Summer Garden's clipped walls (street.md §11.4, landmarks.md 3.16): the green-painted square
 *   lattice of the treillage, the linden behind it, through it and over its top;
 * - LILAC: the loose, lumpy lilac walls of the Field of Mars and of the squares, in flower in late May and June.
 * Deciduous: bare and see-through twigs in winter, snow on top. Close to the eye the leaves are drawn one by one
 * (leafwall.js), the laths of the trellis stand a few centimetres in front of them; further off both melt into
 * the even tone they have on average.
 *
 * Baskets (street.md §6.3): one or two per street lamp on the parade streets, at about 3 m, each hanging on three
 * rods from the arm of a bracket clamped round the post, from late May to the end of September. They hang on the lamp posts only: until a system draws the posts of the
 * mapped `lamp` props and says so with `ctx.world.lampPosts` (any truthy value), no basket is drawn, so that none
 * floats in the air (`Baskets.posts`).
 */
import {
  BufferAttribute,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  Sphere,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { coverageMaterial, coverageUniform } from '../../render/coverage.js';
import { HEDGE_STRIDE } from './classify.js';
import { wallLeaves } from './leafwall.js';
import { foliage, bedFlowers, SP } from './species.js';
import { hashFloat } from '../../core/rng.js';

/** Height of the pavement the partner posts of Nevsky stand on (classify.js puts the data's baskets there too). */
const BASKET_CURB = 0.15;

/**
 * A box subdivided for the hedge shader: x along 0..1, y up 0..1, z across -0.5..0.5.
 * @param {number} nx segments along @param {number} ny segments up @param {number} nz segments across
 */
export function hedgeBox(nx, ny, nz) {
  const pos = [];
  const nrm = [];
  const idx = [];
  const face = (origin, du, dv, nu, nv, n) => {
    const v0 = pos.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        pos.push(origin[0] + du[0] * (i / nu) + dv[0] * (j / nv), origin[1] + du[1] * (i / nu) + dv[1] * (j / nv), origin[2] + du[2] * (i / nu) + dv[2] * (j / nv));
        nrm.push(n[0], n[1], n[2]);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = v0 + j * (nu + 1) + i;
        const b = a + 1;
        const c = a + nu + 1;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
  };
  face([0, 0, 0.5], [1, 0, 0], [0, 1, 0], nx, ny, [0, 0, 1]); // front
  face([1, 0, -0.5], [-1, 0, 0], [0, 1, 0], nx, ny, [0, 0, -1]); // back
  face([0, 1, 0.5], [1, 0, 0], [0, 0, -1], nx, nz, [0, 1, 0]); // top
  face([0, 0, -0.5], [0, 0, 1], [0, 1, 0], nz, ny, [-1, 0, 0]); // west end
  face([1, 0, 0.5], [0, 0, -1], [0, 1, 0], nz, ny, [1, 0, 0]); // east end
  return { position: Float32Array.from(pos), normal: Float32Array.from(nrm), index: Uint16Array.from(idx), triangles: idx.length / 3 };
}

/** The hedge list is rebuilt when the camera has moved this far (metres). */
const HEDGE_REBUILD = 20;

const HEDGE_VERT = /* glsl */ `
#include <vw_noise>
attribute vec4 iHA; // x0, z0, x1, z1
attribute vec4 iHB; // height, width, style, seed
uniform vec4 uHedge; // ground y, fade start, fade end, -
uniform vec3 uVegCam;
varying vec4 vHedge; // along (m), up (m), style, seed
varying vec3 vHedgeN;
varying vec3 vHedgeW;
varying vec4 vHedgeT; // xz the way along runs on this face (world), y the height of the wall, w metres across the piece
void hedgePlace(vec3 p, vec3 n, out vec3 op, out vec3 on) {
  // rows bunched towards the top, where the clipped edge is rounded (0, 1/3, 2/3, 1 -> 0, 0.61, 0.92, 1)
  p.y = 1.0 - pow(max(1.0 - p.y, 0.0), 2.3);
  vec2 a = iHA.xy;
  vec2 b = iHA.zw;
  vec2 dv = b - a;
  float L = max(length(dv), 0.01);
  vec2 t = dv / L;
  vec2 s = vec2(-t.y, t.x);
  float h = iHB.x;
  float w = iHB.y;
  float style = iHB.z;
  float along = p.x * L;
  float seed = iHB.w * 97.0;
  vec2 mid = 0.5 * (a + b);
  float dist = distance(vec3(mid.x, uHedge.x + h * 0.5, mid.y), uVegCam);
  // the lattice of a trellis runs on round the end of a wall
  vHedge = vec4(along + abs(n.x) * (p.z + 0.5) * w + iHB.w * 50.0, p.y * h, style, iHB.w);
  vHedgeT = vec4(1.0, h, 0.0, 0.0);
  op = vec3(mid.x, -100.0, mid.y);
  on = n;
  if (dist > uHedge.z) return;
  float across = p.z * w;
  float up = p.y * h;
  // ends of a piece overlap the next one a little: no seams at corners
  along += (p.x - 0.5) * 0.3;
  float bump;
  if (style > 1.5) {
    // lilac: loose and lumpy, uneven top
    bump = (vwNoise2(vec2(along * 0.9 + seed, up * 0.9)) - 0.5) * 0.7;
    up += (vwNoise2(vec2(along * 0.35 + seed, 3.0)) - 0.5) * 0.9 * p.y * p.y + 0.25 * p.y;
    across *= 1.0 - 0.35 * smoothstep(0.6, 1.0, p.y);
  } else {
    // clipped: small leafy relief, softened top edges
    bump = (vwNoise2(vec2(along * 3.0 + seed, up * 3.0)) - 0.5) * 0.06;
    // the linden of a trellis wall bulges out over the top of its lattice
    if (style > 0.5) across *= 1.0 + 0.13 * smoothstep(1.4, 2.0, up);
    float r = 0.18 * min(h, w);
    float e = smoothstep(h - r, h, up);
    across *= 1.0 - 0.25 * e * e;
  }
  float side = sign(p.z + 1e-4);
  vec2 xz = a + t * along + s * (across + bump * side * step(0.01, abs(p.z)));
  op = vec3(xz.x, uHedge.x + up, xz.y);
  vec3 nw = vec3(t.x * n.x + s.x * n.z, n.y, t.y * n.x + s.y * n.z);
  on = normalize(nw + vec3(0.0, 0.15, 0.0));
  vHedgeN = on;
  vHedgeW = op;
  vHedgeT = vec4(abs(n.x) > 0.5 ? vec3(s.x, h, s.y) : vec3(t.x, h, t.y), across);
}
`;

const HEDGE_FRAG_HEAD = /* glsl */ `
#include <vw_noise>
uniform vec4 uHedgeSeason; // leaves (0 bare .. 1 full), turned, lilac flowers, snow
uniform vec4 uHedge;
uniform vec3 uVegCam;
varying vec4 vHedge;
varying vec3 vHedgeN;
varying vec3 vHedgeW;
varying vec4 vHedgeT;
float vHedgeDither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

/** What of a hedge throws a shadow: all of it, less the gaps between the bare twigs of an open hedge in winter. */
const HEDGE_DEPTH_FRAG = /* glsl */ `
${HEDGE_FRAG_HEAD}
bool hedgeCasts() {
  float d = distance(vHedgeW, uVegCam);
  if (vHedgeDither(gl_FragCoord.xy) < smoothstep(uHedge.y, uHedge.z, d)) return false;
  bool trellis = vHedge.z > 0.5 && vHedge.z < 1.5;
  if (!trellis && uHedgeSeason.x < 0.5 && vwNoise3(vHedgeW * 41.0 + 9.0) < 0.3 && vwNoise3(vHedgeW * 5.5) < 0.5) return false;
  return true;
}
`;

const HEDGE_FRAG = /* glsl */ `
${HEDGE_FRAG_HEAD}
#include <vw_veg_leafwall>
#include <vw_coverage>
uniform vec2 uHedgeWall; // the linden walls of the Summer Garden: leaves, turned
vec3 hedgeNrm; // the normal of the leaf or lath, world
float hedgeRough;
float hedgeCov; // the share of the pixel that is covered
bool hedgeSurface(out vec3 col) {
  float d = distance(vHedgeW, uVegCam);
  hedgeCov = 1.0 - smoothstep(uHedge.y, uHedge.z, d);
  if (hedgeCov <= 0.02) return false;
  vec3 wp = vHedgeW;
  vec3 N = normalize(vHedgeN);
  vec3 T = normalize(vec3(vHedgeT.x + 1e-5, 0.0, vHedgeT.z));
  vec3 V = (uVegCam - wp) / max(d, 0.05);
  float n1 = vwNoise3(wp * 5.5);
  float n2 = vwNoise3(wp * 17.0 + 3.0);
  // leaf-sized grain, calmed with distance so it does not shimmer
  vec3 dw = fwidth(wp);
  float grain = max(smoothstep(12.0, 45.0, d), smoothstep(0.006, 0.02, max(dw.x, max(dw.y, dw.z))));
  float n3 = mix(vwNoise3(wp * 41.0 + 9.0), 0.5, grain);
  float slow = vwNoise3(wp * 0.55 + 1.7);
  float style = vHedge.z;
  bool trellis = style > 0.5 && style < 1.5;
  bool lilac = style > 1.5;
  // the lindens of the walls have a calendar of their own
  float leaves = trellis ? uHedgeWall.x : uHedgeSeason.x;
  float turning = trellis ? uHedgeWall.y : uHedgeSeason.y;
  bool roof = abs(N.y) > 0.6;
  // metres on the face: along the wall and up it (or across its top)
  vec2 uv = vec2(vHedge.x, roof ? vHedgeT.w : vHedge.y);
  vec3 B = roof ? vec3(-T.z, 0.0, T.x) : vec3(0.0, 1.0, 0.0);
  float fw = clamp(max(fwidth(uv.x), fwidth(uv.y)), 1e-5, 1.0);
  float cell = lilac ? 0.065 : 0.038;
  float close = lwNear(fw, cell);
  // clumps and hollows of the clipped shoots
  float lump = n1 * 0.6 + slow * 0.4;
  hedgeNrm = N;
  hedgeRough = 0.9;

  // the share of the leaves that is on the twigs
  float full = clamp(leaves * 1.12 - 0.05 + (lump - 0.5) * 0.16, 0.0, 1.0);
  // what a leaf looks like: dark old leaves, bright young ones, lightest on top where the shears go every month
  float top = trellis ? smoothstep(2.05, 2.6, vHedge.y) : smoothstep(0.55, 1.0, vHedge.y / 1.2) * 0.6;
  vec3 dark = lilac ? vec3(0.035, 0.085, 0.024) : (trellis ? vec3(0.036, 0.092, 0.02) : vec3(0.055, 0.135, 0.026));
  vec3 light = lilac ? vec3(0.08, 0.17, 0.045) : (trellis ? vec3(0.112, 0.225, 0.04) : vec3(0.135, 0.29, 0.05));
  vec3 autumn = trellis ? mix(vec3(0.52, 0.4, 0.045), vec3(0.36, 0.21, 0.03), n2) : mix(vec3(0.42, 0.27, 0.03), vec3(0.3, 0.14, 0.03), n2);
  // bare lime shoots: grey-brown, the youngest reddish
  vec3 twig = mix(vec3(0.25, 0.213, 0.175), vec3(0.26, 0.17, 0.125), n2);

  // snow lies on the top and, on the rounded shoulder of a high wall, hangs over the edge in a ragged lip
  float snow = uHedgeSeason.w * smoothstep(0.3, 0.8, vHedgeN.y);
  if (trellis && !roof) snow = uHedgeSeason.w * smoothstep(-0.19, -0.11, vHedge.y - vHedgeT.y + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.07);

  vec4 leaf;
  float hit = 1.0;
  if (close > 0.0) hit = lwLeaves(uv, cell, full, 0.0, leaf);
  // the wall turns together, a little ahead here and behind there, leaf by leaf at the edge of the change
  float own = close > 0.0 ? mix(n3, leaf.w, close) : n3;
  float turned = clamp((turning * 1.25 - 0.12 + (slow - 0.5) * 0.45 + (own - 0.5) * 0.7) * smoothstep(0.0, 0.12, turning), 0.0, 1.0);
  // from afar: the tone of the leaves and of the shade between them
  float tone = clamp(0.32 + 0.3 * top + (n2 - 0.5) * 0.7 + (n3 - 0.5) * 0.6, 0.0, 1.0);
  vec3 farLeaf = mix(mix(dark, light, tone), autumn, turned) * (0.5 + 0.6 * lump) * (0.62 + 0.5 * n3);
  vec3 farTwig = twig * (0.34 + 0.6 * n3) * (0.75 + 0.4 * n1);
  // what the snow leaves in the twigs of a bare wall
  farTwig = mix(farTwig, vec3(0.8, 0.83, 0.88), uHedgeSeason.w * 0.11 * smoothstep(0.35, 0.65, n3));
  vec3 farCol = mix(farTwig, farLeaf, full);
  // daylight between the bare twigs: a gap here and there close by, their share of the pixel from afar
  float gap = !trellis && leaves < 0.5 ? mix(1.0 - smoothstep(0.27, 0.33, n3), 0.3, grain) * (1.0 - smoothstep(0.42, 0.58, n1)) : 0.0;
  if (close > 0.0) {
    vec3 c;
    if (hit > 0.75) {
      c = mix(mix(dark, light, clamp(leaf.w * leaf.w * 0.95 + 0.32 * top, 0.0, 1.0)), autumn * (0.75 + 0.5 * leaf.w), turned);
      c *= leaf.z * (0.62 + 0.62 * lump) * 1.12;
      hedgeRough = lwRough + 0.02;
    } else if (full < 0.9) {
      // the bare wood of the wall: its shoots, those behind them, deeper and dimmer, and the daylight of the far
      // side coming through here and there
      vec2 back = vec2(dot(V, T), dot(V, B)) / max(dot(V, N), 0.3);
      c = mix(vec3(0.05, 0.043, 0.037) * (0.7 + 0.6 * n1), vec3(0.24, 0.25, 0.27), smoothstep(0.52, 0.8, vwNoise2(uv * 9.0)) * (1.0 - full));
      vec2 w = lwShoots(uv - back * 0.16 + vec2(3.7, 1.1), 0.8, 0.42, fw);
      c = mix(c, twig * (0.2 + 0.22 * w.y), w.x);
      w = lwShoots(uv - back * 0.07 + vec2(9.2, 4.3), 0.8, 0.5, fw);
      c = mix(c, twig * (0.34 + 0.36 * w.y), w.x);
      w = lwShoots(uv, 0.72, 0.55, fw);
      c = mix(c, twig * (0.55 + 0.6 * w.y), w.x);
      hit = w.x > 0.4 ? 0.5 : 0.0;
      // a little snow caught in lumps where the shoots cross
      float lumps = vwNoise2(uv * vec2(13.0, 21.0) + 3.0) * 0.75 + vwNoise2(uv * 57.0) * 0.25;
      c = mix(c, vec3(0.8, 0.83, 0.88) * (0.8 + 0.2 * n1), uHedgeSeason.w * smoothstep(0.745, 0.785, lumps));
    } else c = mix(vec3(0.034, 0.029, 0.025) * (0.7 + 0.6 * n1), dark * 0.3, full);
    // the top of the wall ends in leaves, not in an edge (the back of the far face behind a gap is not drawn)
    float edge = trellis ? vHedgeT.y - 0.09 : 1e3;
    if (close > 0.5 && !roof && hit < 0.25 && snow < 0.5 && vHedge.y > edge - 0.05 * n2) return false;
    if (close > 0.5 && dot(V, N) < -0.02) return false;
    if (hit < 0.25) hedgeCov *= 1.0 - gap;
    col = mix(farCol, c, close);
    hedgeNrm = normalize(N + (T * leaf.x + B * leaf.y) * 0.85 * close * step(0.25, hit));
  } else {
    hedgeCov *= 1.0 - gap;
    col = farCol;
  }
  // lilac panicles in late May and June
  if (lilac && uHedgeSeason.z > 0.0 && vwNoise3(wp * 3.2 + 7.0) > 1.0 - 0.45 * uHedgeSeason.z && vHedge.y > 0.9)
    col = vec3(0.3, 0.17, 0.42) * (0.7 + 0.6 * n2);

  // the treillage of the Summer Garden (landmarks.md §3.16): a green-painted lattice of upright and level laths, a
  // square mesh on posts, in front of the clipped linden, which pushes through it in clumps and hangs over its top
  if (trellis && !roof && vHedge.y < 2.3) {
    float mesh = 0.18;
    // the laths stand clear of the leaves: seen from the side they slide over them, and they throw a shade
    float nv = max(dot(V, N), 0.22);
    vec2 slide = vec2(dot(V, T), V.y) / nv * 0.035;
    vec2 lp = vec2(uv.x + slide.x, vHedge.y + slide.y);
    float veil = smoothstep(0.2, 0.75, fw / mesh); // a mesh finer than a pixel is an even tone, not noise
    vec2 m = lwLath(lp, mesh, 0.0125, fw);
    float pd = (0.5 - abs(fract(lp.x / 2.16) - 0.5)) * 2.16;
    float post = 1.0 - smoothstep(0.036 - fw, 0.036 + fw, pd);
    float rail = 1.0 - smoothstep(0.03 - fw, 0.03 + fw, abs(lp.y - 2.2));
    float lath = mix(max(m.x, m.y), 0.24, veil);
    float below = 1.0 - smoothstep(2.2, 2.2 + 0.03 + fw, lp.y);
    float wood = max(max(lath * below, post * below), rail);
    // leaves in front of the lattice: clumps here and there, nearly all of it under the top
    float over = full * clamp((vwNoise2(uv * vec2(0.75, 0.95) + 31.0) - 0.5) * 2.3 + 0.1 + 1.25 * smoothstep(1.15, 2.05, vHedge.y), 0.0, 1.0);
    float front = close > 0.0 ? mix(over, step(leaf.w, over) * step(0.75, hit), close) : over;
    wood *= 1.0 - front;
    vec2 ms = lwLath(lp - vec2(0.02, -0.03), mesh, 0.02, fw + 0.008);
    float shade = mix(max(ms.x, ms.y), 0.24, veil) * (1.0 - front) * below;
    col *= 1.0 - 0.45 * shade;
    col *= 1.0 - 0.22 * (1.0 - front) * below; // and the leaves behind it get less of the sky
    vec3 paint = vec3(0.046, 0.135, 0.06) * (0.8 + 0.3 * n2 + 0.2 * vwNoise2(vec2(lp.x * 3.0, lp.y * 3.0)));
    paint *= 1.0 - 0.3 * max(post, rail); // the timbers are thicker and older coats of paint show darker on them
    // the laths are planed square: their edges catch the light
    vec2 e = (fract(lp / mesh + 0.5) - 0.5) * mesh / 0.0125;
    vec2 bev = smoothstep(vec2(0.45), vec2(1.0), abs(e)) * sign(e) * (1.0 - veil) * (1.0 - smoothstep(0.003, 0.012, fw));
    vec3 wn = m.x > m.y ? N - T * bev.x * 0.7 : N - B * bev.y * 0.7;
    // snow lies along the level laths and the rail
    float ly = (fract(lp.y / mesh + 0.5) - 0.5) * mesh;
    float ledge = max(m.y * below * smoothstep(0.001, 0.008, ly + fw * 0.5), rail * smoothstep(0.008, 0.02, lp.y - 2.2 + fw * 0.5));
    paint = mix(paint, vec3(0.8, 0.83, 0.88), uHedgeSeason.w * ledge * smoothstep(0.35, 0.55, vwNoise2(uv * vec2(2.3, 5.0) + 11.0) + 0.12) * (1.0 - 0.6 * veil));
    col = mix(col, paint, wood);
    hedgeNrm = normalize(mix(hedgeNrm, wn, wood));
    hedgeRough = mix(hedgeRough, 0.75, wood);
  }
  col = mix(col, vec3(0.86, 0.88, 0.92), snow * 0.9);
  hedgeNrm = normalize(mix(hedgeNrm, roof ? N : N * 0.7 + vec3(0.0, 1.0, 0.0), snow));
  return true;
}
`;

/** Hedges of the loaded tiles around the camera. */
export class Hedges {
  /**
   * @param {Object} o
   * @param {import('three').Object3D} o.parent
   * @param {Object} o.shared createSharedUniforms (material.js): uVegCam
   * @param {number} o.groundY
   */
  constructor(o) {
    this.parent = o.parent;
    const box = hedgeBox(4, 3, 1);
    this.trianglesPer = box.triangles;
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(box.position, 3));
    g.setAttribute('normal', new BufferAttribute(box.normal, 3));
    g.setIndex(new BufferAttribute(box.index, 1));
    this.base = g;
    // a 3 m hedge is a couple of pixels high at 200 m: fade out there
    this.hedge = { value: new Vector4(o.groundY, 150, 210, 0) };
    this.season = { value: new Vector4(1, 0, 0, 0) };
    /** Leaves and turning of the linden walls (leafwall.js `wallLeaves`). */
    this.wall = { value: new Vector2(1, 0) };
    const uniforms = { uHedge: this.hedge, uHedgeSeason: this.season, uHedgeWall: this.wall, uVegCam: o.shared.uVegCam, uVwA2C: coverageUniform };
    this.material = coverageMaterial(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, side: DoubleSide }));
    this.material.name = 'vegetation-hedge';
    extendMaterial(this.material, {
      id: 'vegetation-hedge',
      uniforms,
      vertexHeader: HEDGE_VERT + '\nvec3 hedgeP; vec3 hedgeN;',
      vertex: {
        beginnormal_vertex: { after: 'hedgePlace(position, objectNormal, hedgeP, hedgeN); objectNormal = hedgeN;' },
        begin_vertex: { after: 'transformed = hedgeP;' },
      },
      fragmentHeader: HEDGE_FRAG,
      fragment: {
        map_fragment: { after: '{ vec3 hc; if (!hedgeSurface(hc)) discard; diffuseColor = vec4(hc, vwCoverage(hedgeCov, vHedgeDither(gl_FragCoord.xy))); if (diffuseColor.a <= 0.0) discard; }' },
        roughnessmap_fragment: { after: 'roughnessFactor = hedgeRough;' },
        normal_fragment_begin: { after: 'normal = normalize((viewMatrix * vec4(hedgeNrm, 0.0)).xyz);' },
        // leaves and twigs turned every way are no mirror for a low sun along the wall, as a flat face would be
        lights_physical_fragment: { after: 'material.specularF90 = 0.12;' },
      },
    });
    this.depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
    extendMaterial(this.depth, {
      id: 'vegetation-hedge-depth',
      uniforms,
      vertexHeader: HEDGE_VERT + '\nvec3 hedgeP; vec3 hedgeN;',
      vertex: { begin_vertex: { after: 'hedgePlace(position, normal, hedgeP, hedgeN); transformed = hedgeP;' } },
      fragmentHeader: HEDGE_DEPTH_FRAG,
      fragment: { clipping_planes_fragment: { after: 'if (!hedgeCasts()) discard;' } },
    });
    this.capacity = 0;
    this.count = 0;
    this.sphere = new Sphere(new Vector3(), 1);
    this.mesh = new Mesh(g, this.material);
    this.mesh.name = 'hedges';
    this.mesh.customDepthMaterial = this.depth;
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = true;
    this.mesh.visible = false;
    this.mesh.userData.vegetation = true;
    this._cand = [];
    /** distance of each piece from the camera at the last rebuild, ascending */
    this.dist = new Float32Array(512);
    // shadow cascades (render/sky/cascades.js): the 40 m one draws the pieces whose shadows can reach it, the
    // 160 m one all of them, the far ones none (a hedge's shadow is not seen from there)
    this.mesh.onBeforeShadow = (renderer, object, camera, shadowCamera, geometry) => {
      const r = shadowCamera.right;
      if (r >= 400) geometry.instanceCount = 0;
      else if (r < 70) {
        const lim = r * 1.6 + HEDGE_REBUILD;
        let lo = 0;
        let hi = this.count;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (this.dist[mid] <= lim) lo = mid + 1;
          else hi = mid;
        }
        geometry.instanceCount = lo;
      }
    };
    this.mesh.onAfterShadow = (renderer, object, camera, shadowCamera, geometry) => {
      geometry.instanceCount = this.count;
    };
    this._alloc(512);
    this.parent.add(this.mesh);
    this._dirty = true;
    this._last = new Vector3(1e9, 0, 0);
  }

  _alloc(n) {
    this.capacity = n;
    this.data = new Float32Array(n * HEDGE_STRIDE);
    const g = new InstancedBufferGeometry();
    for (const k in this.base.attributes) g.setAttribute(k, this.base.attributes[k]);
    g.setIndex(this.base.index);
    this.buffer = new InstancedInterleavedBuffer(this.data, HEDGE_STRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    g.setAttribute('iHA', new InterleavedBufferAttribute(this.buffer, 4, 0));
    g.setAttribute('iHB', new InterleavedBufferAttribute(this.buffer, 4, 4));
    g.boundingSphere = this.sphere;
    g.instanceCount = 0;
    const prev = this.mesh.geometry;
    this.mesh.geometry = g;
    if (prev && prev !== this.base) prev.dispose();
    return g;
  }

  tilesChanged() {
    this._dirty = true;
  }

  setShadows(on) {
    this.mesh.castShadow = on;
  }

  /**
   * @param {Map<any, Object>} tiles @param {Vector3} cam @param {number} day
   * @param {number} snow 0..1
   */
  update(tiles, cam, day, snow) {
    const far = this.hedge.value.z;
    if (this._dirty || this._last.distanceToSquared(cam) > HEDGE_REBUILD * HEDGE_REBUILD) {
      this._dirty = false;
      this._last.copy(cam);
      const reach = far + 30;
      let n = 0;
      for (const e of tiles.values()) {
        if (!e.hedges || !e.hedges.length) continue;
        if (Math.abs(e.cx - cam.x) > reach + 180 || Math.abs(e.cz - cam.z) > reach + 180) continue;
        n += e.hedges.length / HEDGE_STRIDE;
      }
      if (n > this.capacity) this._alloc(Math.max(n, this.capacity * 2));
      // pieces sorted near to far, so that a near shadow cascade draws only the first ones
      const cand = this._cand;
      cand.length = 0;
      for (const e of tiles.values()) {
        const h = e.hedges;
        if (!h || !h.length) continue;
        if (Math.abs(e.cx - cam.x) > reach + 180 || Math.abs(e.cz - cam.z) > reach + 180) continue;
        for (let o = 0; o < h.length; o += HEDGE_STRIDE) {
          const mx = (h[o] + h[o + 2]) / 2 - cam.x;
          const mz = (h[o + 1] + h[o + 3]) / 2 - cam.z;
          const d2 = mx * mx + mz * mz;
          if (d2 > reach * reach) continue;
          cand.push({ d: Math.sqrt(d2), h, o });
        }
      }
      cand.sort((a, b) => a.d - b.d);
      if (cand.length > this.dist.length) this.dist = new Float32Array(cand.length * 2);
      let c = 0;
      const out = this.data;
      for (const q of cand) {
        for (let k = 0; k < HEDGE_STRIDE; k++) out[c * HEDGE_STRIDE + k] = q.h[q.o + k];
        this.dist[c] = q.d;
        c++;
      }
      cand.length = 0;
      this.count = c;
      this.mesh.geometry.instanceCount = c;
      this.mesh.visible = c > 0;
      this.sphere.center.copy(cam);
      this.sphere.radius = reach + 20;
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, c * HEDGE_STRIDE);
      this.buffer.needsUpdate = true;
    }
    // privet follows the lime's calendar closely enough; lilac flowers from the species table
    const f = foliage(SP.shrub, day);
    const l = foliage(SP.lilac, day);
    this.season.value.set((1 - f.fallen) * (0.55 + 0.45 * f.grow), f.turned, l.flower, snow);
    const w = wallLeaves(day);
    this.wall.value.set(w.leaves, w.turned);
  }

  triangles() {
    return this.mesh.visible ? this.count * this.trianglesPer : 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.base.dispose();
    this.material.dispose();
    this.depth.dispose();
  }
}

/* ---------------------------------------------------------------------------------------------- baskets */

/**
 * One lamp's pair of baskets (street.md §6.3: a ring bracket at about 3 m carries one or two round baskets 0.6
 * across): per side `aSide` -1 / +1 a bowl (part 0), the flower mound (1), the bracket (2: a collar clamped on the
 * post, an arm out over the basket with a scrolled strut under it) and three hanger rods from the end of the arm
 * to the rim of the bowl (3: they swing with the bowl about the end of the arm). Origin: the axis of the post at
 * the centre height of the bowls.
 */
export function basketModel() {
  const pos = [];
  const nrm = [];
  const info = []; // side, part (0 bowl, 1 flowers, 2 bracket, 3 hangers), -, -
  const idx = [];
  const sphere = (cx, cy, cz, rx, ry, rz, lat0, lat1, segU, segV, side, part) => {
    const v0 = pos.length / 3;
    for (let j = 0; j <= segV; j++) {
      const la = lat0 + (lat1 - lat0) * (j / segV);
      for (let i = 0; i <= segU; i++) {
        const lo = (i / segU) * Math.PI * 2;
        const nx = Math.cos(la) * Math.cos(lo);
        const ny = Math.sin(la);
        const nz = Math.cos(la) * Math.sin(lo);
        pos.push(cx + nx * rx, cy + ny * ry, cz + nz * rz);
        nrm.push(nx, ny, nz);
        info.push(side, part, i / segU, j / segV);
      }
    }
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = v0 + j * (segU + 1) + i;
        idx.push(a, a + segU + 1, a + 1, a + 1, a + segU + 1, a + segU + 2);
      }
    }
  };
  // a flat quad a-b-c-d facing `n` (wound counter-clockwise seen from that side)
  const quad = (a, b, c, d, n, side, part) => {
    const v0 = pos.length / 3;
    for (const q of [a, b, c, d]) {
      pos.push(q[0], q[1], q[2]);
      nrm.push(n[0], n[1], n[2]);
      info.push(side, part, 0, 0);
    }
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const g = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
    if (g >= 0) idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    else idx.push(v0, v0 + 2, v0 + 1, v0, v0 + 3, v0 + 2);
  };
  // a straight bar of `sides` flat faces from a to b
  const bar = (a, b, r, sides, side, part, rot = Math.PI / 4) => {
    const ax = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const al = Math.hypot(ax[0], ax[1], ax[2]) || 1;
    ax[0] /= al;
    ax[1] /= al;
    ax[2] /= al;
    const up = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let e1 = [ax[1] * up[2] - ax[2] * up[1], ax[2] * up[0] - ax[0] * up[2], ax[0] * up[1] - ax[1] * up[0]];
    const l1 = Math.hypot(e1[0], e1[1], e1[2]);
    e1 = [e1[0] / l1, e1[1] / l1, e1[2] / l1];
    const e2 = [ax[1] * e1[2] - ax[2] * e1[1], ax[2] * e1[0] - ax[0] * e1[2], ax[0] * e1[1] - ax[1] * e1[0]];
    const dir = (t) => [e1[0] * Math.cos(t) + e2[0] * Math.sin(t), e1[1] * Math.cos(t) + e2[1] * Math.sin(t), e1[2] * Math.cos(t) + e2[2] * Math.sin(t)];
    for (let k = 0; k < sides; k++) {
      const t0 = rot + (k / sides) * Math.PI * 2;
      const t1 = rot + ((k + 1) / sides) * Math.PI * 2;
      const o0 = dir(t0);
      const o1 = dir(t1);
      const n = dir(0.5 * (t0 + t1));
      const P = (p, o) => [p[0] + o[0] * r, p[1] + o[1] * r, p[2] + o[2] * r];
      quad(P(a, o0), P(b, o0), P(b, o1), P(a, o1), n, side, part);
    }
  };
  const ARM_Y = 0.5; // the arm runs level at the pivot of the swing (BASKET_VERT)
  // the collar clamped round the post (shaft radius about 0.095 at 3.6 m, street.md §6.2 L1)
  bar([0, ARM_Y - 0.06, 0], [0, ARM_Y + 0.06, 0], 0.12, 8, 0, 2, Math.PI / 8);
  for (const side of [-1, 1]) {
    const x = side * 0.62;
    // bowl hangs below the bracket, flowers spill over and down
    sphere(x, 0, 0, 0.26, 0.24, 0.26, -Math.PI / 2, 0, 10, 3, side, 0);
    sphere(x, 0.02, 0, 0.36, 0.3, 0.36, -Math.PI / 2.6, Math.PI / 2, 10, 5, side, 1);
    // the arm from the collar out over the basket, a knob at its end
    bar([side * 0.1, ARM_Y, 0], [side * 0.66, ARM_Y, 0], 0.017, 4, side, 2);
    bar([side * 0.66, ARM_Y - 0.025, 0], [side * 0.7, ARM_Y + 0.025, 0], 0.024, 4, side, 2);
    // the scrolled strut under the arm, from the shaft up to the middle of the arm
    const strut = [
      [0.1, ARM_Y - 0.42],
      [0.17, ARM_Y - 0.2],
      [0.29, ARM_Y - 0.07],
      [0.46, ARM_Y - 0.01],
    ];
    for (let k = 0; k + 1 < strut.length; k++) bar([side * strut[k][0], strut[k][1], 0], [side * strut[k + 1][0], strut[k + 1][1], 0], 0.011, 4, side, 2);
    // three hanger rods from the end of the arm to the rim of the bowl
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * Math.PI * 2) / 3;
      bar([x, ARM_Y - 0.01, 0], [x + Math.cos(a) * 0.25, 0.0, Math.sin(a) * 0.25], 0.007, 3, side, 3, 0);
    }
  }
  return { position: Float32Array.from(pos), normal: Float32Array.from(nrm), info: Float32Array.from(info), index: Uint16Array.from(idx), triangles: idx.length / 3 };
}

const BASKET_VERT = /* glsl */ `
#include <vw_noise>
attribute vec4 aBasket;
attribute vec4 iBA; // x, y, z, count
attribute vec2 iBB; // direction (rad), seed
uniform vec4 uBasket; // flowers 0..1, draw distance, height of the bowl, -
uniform vec3 uVegCam;
uniform vec3 uWind;
uniform float uTime;
varying vec4 vBasket;
varying vec3 vBasketW;
void basketPlace(vec3 p, vec3 n, out vec3 op, out vec3 on) {
  op = vec3(iBA.x, -100.0, iBA.z);
  on = n;
  vBasket = aBasket;
  float d = distance(iBA.xyz, uVegCam);
  if (uBasket.x < 0.02 || d > uBasket.y || (iBA.w < 1.5 && aBasket.x > 0.0)) return;
  vec3 q = p;
  if (aBasket.y > 0.5 && aBasket.y < 1.5) {
    // trailing petunias: lumpy, spilling down
    float bump = vwNoise3(p * 9.0 + iBB.y * 40.0);
    q += n * (bump - 0.4) * 0.12 * uBasket.x;
    q.y -= 0.18 * smoothstep(0.0, -0.3, p.y) * bump;
    q *= mix(0.5, 1.0, uBasket.x);
  }
  // a gentle swing in the wind
  float sw = sin(uTime * 1.7 + iBB.y * 30.0) * 0.03 * (0.3 + length(uWind) * 0.08);
  if (aBasket.y < 1.5 || aBasket.y > 2.5) q.x += sw * (0.5 - q.y); // bowl, flowers and hangers swing on the arm
  float c = cos(iBB.x);
  float s = sin(iBB.x);
  vec3 r = vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c);
  on = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
  op = vec3(iBA.x, iBA.y + uBasket.z, iBA.z) + r;
  vBasketW = op;
}
`;

const BASKET_FRAG = /* glsl */ `
#include <vw_noise>
varying vec4 vBasket;
varying vec3 vBasketW;
`;

/** Hanging baskets on the lamp posts of the parade streets. */
export class Baskets {
  /**
   * @param {Object} o
   * @param {import('three').Object3D} o.parent
   * @param {Object} o.shared createSharedUniforms (material.js)
   */
  constructor(o) {
    const m = basketModel();
    this.trianglesPer = m.triangles;
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(m.position, 3));
    g.setAttribute('normal', new BufferAttribute(m.normal, 3));
    g.setAttribute('aBasket', new BufferAttribute(m.info, 4));
    g.setIndex(new BufferAttribute(m.index, 1));
    this.base = g;
    this.basket = { value: new Vector4(1, 220, 3.1, 0) };
    this.material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0 });
    this.material.name = 'vegetation-baskets';
    extendMaterial(this.material, {
      id: 'vegetation-baskets',
      uniforms: { uBasket: this.basket, uVegCam: o.shared.uVegCam, uWind: o.shared.uWind, uTime: o.shared.uTime },
      vertexHeader: BASKET_VERT + '\nvec3 basketP; vec3 basketN;',
      vertex: {
        beginnormal_vertex: { after: 'basketPlace(position, objectNormal, basketP, basketN); objectNormal = basketN;' },
        begin_vertex: { after: 'transformed = basketP;' },
      },
      fragmentHeader: BASKET_FRAG,
      fragment: {
        map_fragment: {
          after: /* glsl */ `
          {
            vec3 col;
            if (vBasket.y < 0.5) col = vec3(0.025, 0.035, 0.03); // dark green steel bowl
            else if (vBasket.y > 1.5) col = vec3(0.02, 0.02, 0.022);
            else {
              float n = vwNoise3(vBasketW * 22.0);
              float n2 = vwNoise3(vBasketW * 7.0 + 5.0);
              vec3 leaf = vec3(0.05, 0.12, 0.03);
              // petunias and geraniums: magenta, red, white
              vec3 fl = n2 < 0.45 ? vec3(0.62, 0.05, 0.3) : n2 < 0.75 ? vec3(0.7, 0.04, 0.05) : vec3(0.8, 0.78, 0.8);
              col = mix(leaf, fl, smoothstep(0.45, 0.6, n));
            }
            diffuseColor.rgb = col;
          }`,
        },
      },
    });
    this.capacity = 256;
    this.data = new Float32Array(this.capacity * 6);
    this.sphere = new Sphere(new Vector3(), 1);
    this.mesh = new Mesh(this._geometry(), this.material);
    this.mesh.name = 'baskets';
    this.mesh.userData.noWaterReflection = true; // small, high on the posts: not worth a reflection pass draw
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    o.parent.add(this.mesh);
    this._dirty = true;
    this._last = new Vector3(1e9, 0, 0);
    this.count = 0;
    /** True while the lamp posts the baskets hang on are drawn (vegetation.js reads `ctx.world.lampPosts`). */
    this.posts = false;
  }

  _geometry() {
    const g = new InstancedBufferGeometry();
    for (const k in this.base.attributes) g.setAttribute(k, this.base.attributes[k]);
    g.setIndex(this.base.index);
    this.buffer = new InstancedInterleavedBuffer(this.data, 6, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    g.setAttribute('iBA', new InterleavedBufferAttribute(this.buffer, 4, 0));
    g.setAttribute('iBB', new InterleavedBufferAttribute(this.buffer, 2, 4));
    g.boundingSphere = this.sphere;
    g.instanceCount = 0;
    return g;
  }

  tilesChanged() {
    this._dirty = true;
  }

  /** Double the instance buffer (keeping what is in it). */
  _grow() {
    const old = this.data;
    this.capacity *= 2;
    this.data = new Float32Array(this.capacity * 6);
    this.data.set(old);
    const prev = this.mesh.geometry;
    this.mesh.geometry = this._geometry();
    prev.dispose();
  }

  update(tiles, cam, day) {
    const f = bedFlowers(day).annuals;
    this.basket.value.x = f;
    const far = this.basket.value.y;
    if (f < 0.02 || !this.posts) {
      this.mesh.visible = false;
      this.count = 0;
      this._dirty = true;
      return;
    }
    // the lamp system places its posts tile by tile: look again when that changes
    const pv = this.posts && this.posts.version;
    if (pv !== this._postsVersion) {
      this._postsVersion = pv;
      this._dirty = true;
    }
    if (this._dirty || this._last.distanceToSquared(cam) > 40 * 40) {
      this._dirty = false;
      this._last.copy(cam);
      const reach = far + 50;
      let c = 0;
      for (const e of tiles.values()) {
        const b = e.baskets;
        if (!b || !b.length) continue;
        for (let o = 0; o < b.length; o += 6) {
          const dx = b[o] - cam.x;
          const dz = b[o + 2] - cam.z;
          if (dx * dx + dz * dz > reach * reach) continue;
          // only where a post really stands (a wall lamp has none), and where it stands now (lamps.js `at`)
          let at = null;
          if (typeof this.posts.at === 'function') {
            at = this.posts.at(b[o], b[o + 2], 1.0, this._at || (this._at = { x: 0, z: 0 }));
            if (!at) continue;
          } else if (typeof this.posts.has === 'function' && !this.posts.has(b[o], b[o + 2], 1.0)) continue;
          if (c >= this.capacity) this._grow();
          for (let k = 0; k < 6; k++) this.data[c * 6 + k] = b[o + k];
          if (at) {
            this.data[c * 6] = at.x;
            this.data[c * 6 + 2] = at.z;
          }
          c++;
        }
      }
      // Nevsky's partner posts (lamps place.js `_pairs`) stand where the data has no lamp prop and so no basket:
      // they carry one or two like every other post of the parade street
      if (typeof this.posts.partners === 'function') {
        this.posts.partners(cam.x, cam.z, reach, (x, z, yaw) => {
          if (c >= this.capacity) this._grow();
          const o = c * 6;
          const r = hashFloat('basket-partner', Math.round(x * 10), Math.round(z * 10));
          this.data[o] = x;
          this.data[o + 1] = BASKET_CURB;
          this.data[o + 2] = z;
          this.data[o + 3] = r < 0.6 ? 2 : 1;
          this.data[o + 4] = yaw;
          this.data[o + 5] = hashFloat('basket-partner-seed', Math.round(x * 10), Math.round(z * 10));
          c++;
        });
      }
      this.count = c;
      this.mesh.geometry.instanceCount = c;
      this.sphere.center.copy(cam);
      this.sphere.radius = reach + 10;
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, c * 6);
      this.buffer.needsUpdate = true;
    }
    this.mesh.visible = this.count > 0 && cam.y < 120;
  }

  triangles() {
    return this.mesh.visible ? this.count * this.trianglesPer : 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.base.dispose();
    this.material.dispose();
  }
}
