/**
 * Drawing the birds: at most eight draw calls however many there are.
 *
 * - one detailed instanced model per family (pigeon, gull, crow, small, duck), for the birds close by;
 * - one far model for every species (15 triangles, shaped per instance in the vertex shader);
 * - one two-triangle flapping sprite for the flocks in the distance;
 * - one soft contact shadow under the birds that stand on something.
 *
 * All motion that repeats (wing beats, the head bob of a walking pigeon, the hop of a sparrow, pecking,
 * looking around) happens in the vertex shader from per-instance attributes; the simulation only writes
 * sixteen floats per bird and frame:
 *
 * ```
 * iA  x, y, z, scale          position of the feet (standing) or of the body centre (flying); scale 0..1 fades
 * iB  yaw, pitch, roll, fold  compass yaw (rad), nose up, bank to the right; fold 0 flying .. 1 standing
 * iC  phase, flap, walk, act  random phase 0..1; flap amplitude 0 glide .. 1; walk cycle (strides); pecking 0..1
 * iD  look, flapHz, swim, still  palette row (detailed: variant of the family, far: look id); beats per second;
 *                             swim 1 = afloat (legs hidden, drawn from the waterline up); still 1 = asleep
 * ```
 * Materials are lit three.js materials extended through core/shader.js, so fog, lights, received shadows
 * and tone mapping apply.
 */
import {
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { DecalLevel, makeDecalMaterial, setupDecalMesh } from '../../core/decal.js';
import { FAMILIES, LOOKS, STRIDE, hexToLinear } from './species.js';
import { familyModel, farModel, spriteModel, MAX_REGIONS, MAX_VARIANTS } from './models.js';

/** Floats per instance (defined in species.js so that the simulation needs no three.js). */
export { STRIDE };

const COMMON_VERT = /* glsl */ `
attribute vec4 aBird;
attribute vec4 aPaint;
attribute vec4 iA;
attribute vec4 iB;
attribute vec4 iC;
attribute vec4 iD;
uniform float uTime;
varying vec3 vBirdCol;
varying vec3 vBirdCol2;
varying vec4 vBirdFx;
varying vec3 vBirdObj;
float vwBirdHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
// 'hold' in units of one stride: a foot (or a hopping bird, or a pigeon's head) stays put in the world for
// the share 'duty' of the cycle while the body moves on at constant speed, then catches up.
float vwBirdHold(float h, float duty) {
  return h < duty ? duty * 0.5 - h : -duty * 0.5 + (h - duty) * duty / (1.0 - duty);
}
float vwBirdSwing(float h, float duty) {
  return h < duty ? 0.0 : sin((h - duty) / (1.0 - duty) * 3.14159265);
}
void vwBirdPlace(inout vec3 m, inout vec3 n) {
  // roll (bank to the right is positive), pitch (nose up is positive), then the heading
  float cr = cos(iB.z); float sr = sin(iB.z);
  m.xy = vec2(m.x * cr + m.y * sr, m.y * cr - m.x * sr);
  n.xy = vec2(n.x * cr + n.y * sr, n.y * cr - n.x * sr);
  float cp = cos(iB.y); float sp = sin(iB.y);
  m.yz = vec2(m.y * cp + m.z * sp, m.z * cp - m.y * sp);
  n.yz = vec2(n.y * cp + n.z * sp, n.z * cp - n.y * sp);
  float cy = cos(iB.x); float sy = sin(iB.x);
  m = vec3(cy * m.x + sy * m.z, m.y, sy * m.x - cy * m.z);
  n = vec3(cy * n.x + sy * n.z, n.y, sy * n.x - cy * n.z);
}
`;

const FULL_VERT = /* glsl */ `
attribute vec3 aFold;
attribute vec3 aFoldN;
uniform vec4 uBirdPal[${MAX_REGIONS * MAX_VARIANTS}];
uniform vec4 uBirdWing;   // flap amplitude, glide dihedral, extra swing of the tip, droop of the outer wing
uniform vec4 uBirdPivot;  // shoulder x, shoulder y, hip y, hip z
uniform vec4 uBirdGait;   // stride, head bob 0..1, hop height, body roll
uniform vec4 uBirdGait2;  // 1 = hops, foot lift, peck angle, drop when afloat
uniform vec4 uBirdHead;   // head pivot y, head pivot z, body length, -
void vwBird(out vec3 wp, out vec3 wn) {
  float fold = iB.w;
  float side = sign(aBird.x);
  float s = max(abs(aBird.x) - 1.0, 0.0);
  float isWing = step(0.5, abs(aBird.x));
  float headW = aBird.y;
  float legSide = sign(aBird.z);
  float legW = max(abs(aBird.z) - 1.0, 0.0);
  float isLeg = step(0.5, abs(aBird.z));
  float phase = iC.x;
  float flap = iC.y;

  // ---- flying
  vec3 p = position;
  vec3 n = normal;
  float w = (uTime * iD.y + phase) * 6.2831853;
  if (isWing > 0.5) {
    float lag = w - s * 1.1;
    float beat = sin(lag);
    float rise = max(0.0, cos(lag));
    float a = uBirdWing.y * (1.0 - 0.7 * flap) + flap * uBirdWing.x * beat * (1.0 + uBirdWing.z * s)
      - uBirdWing.w * (1.0 - 0.8 * flap) * smoothstep(0.3, 1.0, s);
    vec2 d = p.xy - vec2(side * uBirdPivot.x, uBirdPivot.y);
    d.x *= 1.0 - 0.3 * flap * rise * s;             // the hand folds in on the way up
    float ca = cos(a); float sa = sin(a);
    p.xy = vec2(side * uBirdPivot.x, uBirdPivot.y) + vec2(d.x * ca - side * d.y * sa, side * d.x * sa + d.y * ca);
    n.xy = vec2(n.x * ca - side * n.y * sa, side * n.x * sa + n.y * ca);
  }
  p.y -= flap * sin(w) * 0.05 * uBirdHead.z;        // the body rides the beat

  // ---- standing
  vec3 q = aFold;
  vec3 qn = aFoldN;
  float cyc = iC.z;
  float notLeg = 1.0 - isLeg;
  if (uBirdGait2.x > 0.5) {
    float h = fract(cyc);
    q.z += uBirdGait.x * vwBirdHold(h, 0.55);
    q.y += uBirdGait.z * vwBirdSwing(h, 0.55);
  } else {
    float hl = fract(cyc + (legSide > 0.0 ? 0.0 : 0.5));
    q.z += isLeg * legW * uBirdGait.x * vwBirdHold(hl, 0.6);
    q.y += isLeg * legW * uBirdGait2.y * vwBirdSwing(hl, 0.6);
    q.z += headW * uBirdGait.y * uBirdGait.x * 0.5 * vwBirdHold(fract(cyc * 2.0), 0.72);
    float rr = uBirdGait.w * sin(cyc * 6.2831853) * notLeg;
    float cr = cos(rr); float sr = sin(rr);
    vec2 dr = q.xy - vec2(0.0, uBirdPivot.z);
    q.xy = vec2(0.0, uBirdPivot.z) + vec2(dr.x * cr - dr.y * sr, dr.x * sr + dr.y * cr);
  }
  // looking around
  float tl = uTime * 0.8 + phase * 53.0;
  float l0 = vwBirdHash(floor(tl) + phase * 3.0) - 0.5;
  float l1 = vwBirdHash(floor(tl) + 1.0 + phase * 3.0) - 0.5;
  float look = mix(l0, l1, smoothstep(0.0, 0.22, fract(tl))) * 1.7 * headW * (1.0 - iC.w) * (1.0 - iD.w);
  float cl = cos(look); float sl = sin(look);
  vec2 dh = q.xz - vec2(0.0, uBirdHead.y);
  q.xz = vec2(0.0, uBirdHead.y) + vec2(dh.x * cl + dh.y * sl, dh.y * cl - dh.x * sl);
  qn.xz = vec2(qn.x * cl + qn.z * sl, qn.z * cl - qn.x * sl);
  // pecking: the body tips about the hips and the neck reaches down
  float tp = uTime * 2.3 + phase * 31.0;
  float pulse = step(0.42, vwBirdHash(floor(tp) + phase * 7.0)) * pow(max(sin(fract(tp) * 3.14159265), 0.0), 2.0);
  float pk = iC.w * pulse * uBirdGait2.z;
  float a1 = pk * 0.42 * notLeg;
  float c1 = cos(a1); float s1 = sin(a1);
  vec2 d1 = q.yz - uBirdPivot.zw;
  q.yz = uBirdPivot.zw + vec2(d1.x * c1 - d1.y * s1, d1.y * c1 + d1.x * s1);
  qn.yz = vec2(qn.y * c1 - qn.z * s1, qn.z * c1 + qn.y * s1);
  float a2 = pk * 0.75 * headW;
  float c2 = cos(a2); float s2 = sin(a2);
  vec2 hp = uBirdPivot.zw + vec2((uBirdHead.x - uBirdPivot.z) * c1 - (uBirdHead.y - uBirdPivot.w) * s1,
                                 (uBirdHead.y - uBirdPivot.w) * c1 + (uBirdHead.x - uBirdPivot.z) * s1);
  vec2 d2 = q.yz - hp;
  q.yz = hp + vec2(d2.x * c2 - d2.y * s2, d2.y * c2 + d2.x * s2);
  qn.yz = vec2(qn.y * c2 - qn.z * s2, qn.z * c2 + qn.y * s2);
  // afloat: no legs, and the body sits down into the water
  float swim = iD.z;
  q = mix(q, vec3(q.x * 0.4, uBirdPivot.z, uBirdPivot.w), isLeg * swim);
  q.y -= swim * uBirdGait2.w;

  vec3 m = mix(p, q, fold) * iA.w;
  vec3 mn = normalize(mix(n, qn, fold));
  vwBirdPlace(m, mn);
  wp = iA.xyz + m;
  wn = mn;

  int row = int(iD.x + 0.5) * ${MAX_REGIONS};
  vec4 k1 = uBirdPal[row + int(aPaint.x + 0.5)];
  vec4 k2 = uBirdPal[row + int(aPaint.y + 0.5)];
  vBirdCol = k1.rgb * aPaint.z;
  vBirdCol2 = k2.rgb * aPaint.z;
  vBirdFx = vec4(aPaint.w, k1.a, swim > 0.5 ? m.y : 1.0, k2.a);
  vBirdObj = position;
}
`;

const FAR_VERT = /* glsl */ `
uniform vec4 uFarPal[${LOOKS.length * 4}];
uniform vec4 uFarShape[${LOOKS.length}];   // half span, sweep, chord (body lengths), stance (rad)
uniform vec4 uFarShape2[${LOOKS.length}];  // body length (m), stand height (lengths), flap amplitude, dihedral
uniform float uBirdPx;                      // world metres per pixel at distance 1
uniform float uBirdMinPx;
void vwBird(out vec3 wp, out vec3 wn) {
  int look = int(iD.x + 0.5);
  vec4 shp = uFarShape[look];
  vec4 shp2 = uFarShape2[look];
  float fold = iB.w;
  float side = sign(aBird.x);
  float s = max(abs(aBird.x) - 1.0, 0.0);
  float isWing = step(0.5, abs(aBird.x));
  vec3 p = position;
  vec3 n = normal;
  if (isWing > 0.5) {
    float c = -position.z;
    float chord = shp.z * (1.0 - 0.5 * s);
    vec3 f = vec3(side * (0.09 + s * shp.x), 0.03, 0.17 - c * chord - shp.y * s * s);
    float w = (uTime * iD.y + iC.x) * 6.2831853;
    float flap = iC.y;
    float a = shp2.w * (1.0 - 0.7 * flap) + flap * shp2.z * sin(w - s * 1.1) * (1.0 + 0.3 * s);
    vec2 d = f.xy - vec2(side * 0.09, 0.03);
    float ca = cos(a); float sa = sin(a);
    f.xy = vec2(side * 0.09, 0.03) + vec2(d.x * ca - side * d.y * sa, side * d.x * sa + d.y * ca);
    vec3 fn = vec3(-side * sa, ca, 0.0);
    vec3 g = vec3(side * (0.125 - 0.05 * s), 0.06 - 0.09 * c * (1.0 - 0.6 * s), 0.14 - s * 0.62 - c * 0.06);
    p = mix(f, g, fold);
    n = normalize(mix(fn, vec3(side, 0.35, 0.0), fold));
  }
  // standing: tilt the body and lift it onto its legs
  float st = shp.w * fold;
  float cs = cos(st); float ss = sin(st);
  p.yz = vec2(p.y * cs + p.z * ss, p.z * cs - p.y * ss);
  n.yz = vec2(n.y * cs + n.z * ss, n.z * cs - n.y * ss);
  p.y += fold * shp2.y;
  // never smaller than a couple of pixels: far birds are specks, but specks that can be seen
  float dist = length(iA.xyz - cameraPosition);
  float size = shp2.x * mix(2.0 * shp.x + 0.18, 1.0, fold);
  float grow = max(1.0, uBirdMinPx * uBirdPx * dist / size);
  vec3 m = p * (shp2.x * grow * iA.w);
  vwBirdPlace(m, n);
  wp = iA.xyz + m;
  wn = n;
  vec4 k1 = uFarPal[look * 4 + int(aPaint.x + 0.5)];
  vBirdCol = k1.rgb * aPaint.z;
  vBirdCol2 = vBirdCol * 0.92;
  vBirdFx = vec4(0.0, 0.0, 1.0, 0.0);
  vBirdObj = position;
}
`;

const FRAG_HEADER = /* glsl */ `
varying vec3 vBirdCol;
varying vec3 vBirdCol2;
varying vec4 vBirdFx;
varying vec3 vBirdObj;
uniform vec3 uBirdIridA;
uniform vec3 uBirdIridB;
uniform float uBirdMottle;
#include <vw_noise>
`;

const FRAG_COLOR = /* glsl */ `
  if (vBirdFx.z < -0.004) discard;                       // afloat: nothing below the waterline
  vec3 birdCol = gl_FrontFacing ? vBirdCol : vBirdCol2;
  float birdMottle = gl_FrontFacing ? vBirdFx.y : vBirdFx.w;
  if (birdMottle > 0.001) {
    float bn = vwNoise3(vBirdObj * uBirdMottle);
    birdCol *= 1.0 - birdMottle * smoothstep(0.38, 0.62, bn);
  }
  if (vBirdFx.x > 0.001) {
    float bf = pow(max(1.0 - abs(dot(vNormal * inversesqrt(max(dot(vNormal, vNormal), 1e-12)), normalize(vViewPosition))), 0.0), 1.3);
    birdCol = mix(birdCol, mix(uBirdIridA, uBirdIridB, clamp(bf * 1.6, 0.0, 1.0)), vBirdFx.x * 0.7);
  }
  diffuseColor.rgb = birdCol;
`;

function birdExtension(kind, uniforms) {
  return {
    id: 'vw-bird-' + kind,
    uniforms,
    vertexHeader: COMMON_VERT + (kind === 'full' ? FULL_VERT : FAR_VERT),
    vertex: {
      beginnormal_vertex: {
        before: 'vec3 vwBirdP; vec3 vwBirdN; vwBird(vwBirdP, vwBirdN);',
        after: 'objectNormal = vwBirdN;',
      },
      begin_vertex: 'transformed = vwBirdP;',
    },
    fragmentHeader: FRAG_HEADER,
    fragment: { color_fragment: FRAG_COLOR },
  };
}

function paletteArray(palettes) {
  const out = new Float32Array(MAX_REGIONS * MAX_VARIANTS * 4);
  palettes.forEach((row, v) => {
    row.forEach((entry, r) => {
      const hex = Array.isArray(entry) ? entry[0] : entry;
      const o = (v * MAX_REGIONS + r) * 4;
      hexToLinear(hex, out, o);
      out[o + 3] = Array.isArray(entry) ? entry[1] : 0;
    });
  });
  return out;
}

function instanced(geometryData, capacity, full) {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(geometryData.position, 3));
  g.setAttribute('normal', new BufferAttribute(geometryData.normal, 3));
  if (full) {
    g.setAttribute('aFold', new BufferAttribute(geometryData.fold, 3));
    g.setAttribute('aFoldN', new BufferAttribute(geometryData.foldNormal, 3));
  }
  g.setAttribute('aBird', new BufferAttribute(geometryData.bird, 4));
  g.setAttribute('aPaint', new BufferAttribute(geometryData.paint, 4));
  g.setIndex(new BufferAttribute(geometryData.index, 1));
  const array = new Float32Array(capacity * STRIDE);
  const buffer = new InstancedInterleavedBuffer(array, STRIDE, 1);
  buffer.setUsage(DynamicDrawUsage);
  g.setAttribute('iA', new InterleavedBufferAttribute(buffer, 4, 0));
  g.setAttribute('iB', new InterleavedBufferAttribute(buffer, 4, 4));
  g.setAttribute('iC', new InterleavedBufferAttribute(buffer, 4, 8));
  g.setAttribute('iD', new InterleavedBufferAttribute(buffer, 4, 12));
  g.instanceCount = 0;
  return { geometry: g, buffer, array };
}

/**
 * @typedef {Object} Bucket
 * @property {Float32Array} array instance data, `STRIDE` floats per bird
 * @property {number} count birds written this frame
 * @property {number} cap capacity
 * @property {number} triangles triangles per bird
 * @property {Mesh} mesh
 */

export class BirdRenderer {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {{full?: Object<string, number>, far?: number, sprite?: number, shadow?: number}} [caps] instance capacities
   */
  constructor(ctx, caps = {}) {
    this.ctx = ctx;
    const uTime = ctx.env.uniforms.uTime;
    const fullCaps = { pigeon: 260, gull: 90, crow: 60, small: 120, duck: 120, ...(caps.full || {}) };
    /** Detailed buckets by family name. @type {Object<string, Bucket>} */
    this.full = {};
    /** @type {Mesh[]} */
    this.meshes = [];
    this._materials = [];

    for (const family of FAMILIES) {
      const model = familyModel(family);
      const inst = instanced(model, fullCaps[family], true);
      const material = new MeshLambertMaterial({ side: DoubleSide });
      material.userData.lampBody = true;
      material.name = `bird-${family}`;
      extendMaterial(
        material,
        birdExtension('full', {
          uTime,
          uBirdPal: { value: paletteArray(model.palettes) },
          uBirdWing: { value: [model.wing.amp, model.wing.dihedral, model.wing.outer, model.wing.droop] },
          uBirdPivot: { value: [model.wing.pivot[0], model.wing.pivot[1], model.hip[0], model.hip[1]] },
          uBirdGait: { value: [model.gait.stride, model.gait.bob, model.gait.hop, model.gait.roll] },
          uBirdGait2: { value: [model.gait.kind, model.gait.lift, model.peck, model.swimDrop] },
          uBirdHead: { value: [model.headPivot[0], model.headPivot[1], model.length, 0] },
          uBirdIridA: { value: hexToLinear(model.irid[0]) },
          uBirdIridB: { value: hexToLinear(model.irid[1]) },
          uBirdMottle: { value: model.mottleFreq },
        }),
      );
      const mesh = this._mesh(inst.geometry, material, `birds-${family}`);
      this.full[family] = { array: inst.array, count: 0, cap: fullCaps[family], triangles: model.triangles, mesh, buffer: inst.buffer, model };
    }

    // The far model and the sprite share one material (and one shader program).
    const farPal = new Float32Array(LOOKS.length * 16);
    const shape = new Float32Array(LOOKS.length * 4);
    const shape2 = new Float32Array(LOOKS.length * 4);
    LOOKS.forEach((look, k) => {
      for (let c = 0; c < 4; c++) hexToLinear(look.far[c], farPal, (k * 4 + c) * 4);
      const model = look.family ? familyModel(look.family) : null;
      shape.set([look.aspect, look.sweep, look.chord, look.stance], k * 4);
      shape2.set([look.length, look.stand, model ? model.wing.amp : 0.7, model ? model.wing.dihedral : 0.1], k * 4);
    });
    this.uniforms = { uBirdPx: { value: 0.0015 }, uBirdMinPx: { value: 1.7 } };
    const farMaterial = new MeshLambertMaterial({ side: DoubleSide });
    farMaterial.userData.lampBody = true;
    farMaterial.name = 'bird-far';
    extendMaterial(
      farMaterial,
      birdExtension('far', {
        uTime,
        uFarPal: { value: farPal },
        uFarShape: { value: shape },
        uFarShape2: { value: shape2 },
        uBirdPx: this.uniforms.uBirdPx,
        uBirdMinPx: this.uniforms.uBirdMinPx,
        uBirdIridA: { value: [0, 0, 0] },
        uBirdIridB: { value: [0, 0, 0] },
        uBirdMottle: { value: 1 },
      }),
    );
    const farCap = caps.far || 900;
    const far = instanced(farModel(), farCap, false);
    /** @type {Bucket} */
    this.far = { array: far.array, count: 0, cap: farCap, triangles: farModel().triangles, mesh: this._mesh(far.geometry, farMaterial, 'birds-far'), buffer: far.buffer };
    const spriteCap = caps.sprite || 600;
    const sprite = instanced(spriteModel(), spriteCap, false);
    /** @type {Bucket} */
    this.sprite = { array: sprite.array, count: 0, cap: spriteCap, triangles: 2, mesh: this._mesh(sprite.geometry, farMaterial, 'birds-sprite'), buffer: sprite.buffer };

    // Contact shadows: x, y, z, radius | opacity
    const shadowCap = caps.shadow || 500;
    const sg = new InstancedBufferGeometry();
    sg.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3));
    sg.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    sg.setIndex(new BufferAttribute(new Uint16Array([0, 2, 1, 0, 3, 2]), 1));
    const sArray = new Float32Array(shadowCap * 8);
    const sBuffer = new InstancedInterleavedBuffer(sArray, 8, 1);
    sBuffer.setUsage(DynamicDrawUsage);
    sg.setAttribute('iS', new InterleavedBufferAttribute(sBuffer, 4, 0));
    sg.setAttribute('iT', new InterleavedBufferAttribute(sBuffer, 4, 4));
    sg.instanceCount = 0;
    const shadowMaterial = makeDecalMaterial(new MeshBasicMaterial({ color: 0x000000, transparent: true }), DecalLevel.STAIN);
    shadowMaterial.name = 'bird-shadow';
    extendMaterial(shadowMaterial, {
      id: 'vw-bird-shadow',
      vertexHeader: 'attribute vec4 iS;\nattribute vec4 iT;\nvarying vec3 vBirdSh;',
      vertex: {
        begin_vertex: /* glsl */ `
          float bsc = cos(iT.y); float bss = sin(iT.y);
          vec2 bsp = vec2(position.x * iS.w, position.z * iS.w * iT.z);
          transformed = vec3(iS.x + bsc * bsp.x - bss * bsp.y, iS.y, iS.z + bss * bsp.x + bsc * bsp.y);
          vBirdSh = vec3(position.xz, iT.x);`,
      },
      fragmentHeader: 'varying vec3 vBirdSh;',
      fragment: {
        color_fragment: /* glsl */ `
          float bsr = dot(vBirdSh.xy, vBirdSh.xy);
          diffuseColor.a *= vBirdSh.z * (1.0 - smoothstep(0.05, 1.0, bsr));`,
      },
    });
    const shadowMesh = new Mesh(sg, shadowMaterial);
    shadowMesh.name = 'birds-shadow';
    shadowMesh.frustumCulled = false;
    shadowMesh.matrixAutoUpdate = false;
    setupDecalMesh(shadowMesh, DecalLevel.STAIN, 5);
    shadowMesh.visible = false;
    shadowMesh.userData.noWaterReflection = true;
    ctx.scene.add(shadowMesh);
    this.meshes.push(shadowMesh);
    this._materials.push(shadowMaterial);
    /** Contact shadows: 8 floats per shadow (x, y, z, radius, opacity, yaw, stretch, 0). */
    this.shadow = { array: sArray, count: 0, cap: shadowCap, triangles: 2, mesh: shadowMesh, buffer: sBuffer };

    /** Every bucket, for loops. */
    this.buckets = [...FAMILIES.map((f) => this.full[f]), this.far, this.sprite, this.shadow];
    this._strides = [...FAMILIES.map(() => STRIDE), STRIDE, STRIDE, 8];
  }

  _mesh(geometry, material, name) {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    // a bird is a few pixels: not worth a draw call in the water reflection (water/reflection.js)
    mesh.userData.noWaterReflection = true;
    this.ctx.scene.add(mesh);
    this.meshes.push(mesh);
    if (!this._materials.includes(material)) this._materials.push(material);
    return mesh;
  }

  /** Start a frame: every bucket is empty. */
  begin() {
    for (let k = 0; k < this.buckets.length; k++) this.buckets[k].count = 0;
    const cam = this.ctx.camera;
    const h = this.ctx.renderer.domElement.height || 720;
    this.uniforms.uBirdPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / h;
  }

  /** Finish a frame: upload what was written and hide the empty buckets. */
  commit() {
    for (let k = 0; k < this.buckets.length; k++) {
      const b = this.buckets[k];
      b.mesh.geometry.instanceCount = b.count;
      b.mesh.visible = b.count > 0;
      if (b.count > 0) {
        b.buffer.clearUpdateRanges();
        b.buffer.addUpdateRange(0, b.count * this._strides[k]);
        b.buffer.needsUpdate = true;
      }
    }
  }

  /** Triangles and draw calls submitted by the last `commit`. */
  stats() {
    let triangles = 0;
    let draws = 0;
    for (const b of this.buckets) {
      if (b.count > 0) {
        draws++;
        triangles += b.count * b.triangles;
      }
    }
    return { triangles, draws };
  }

  dispose() {
    for (const mesh of this.meshes) {
      this.ctx.scene.remove(mesh);
      mesh.geometry.dispose();
    }
    for (const m of this._materials) m.dispose();
    this.meshes.length = 0;
  }
}
