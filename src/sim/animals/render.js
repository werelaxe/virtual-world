/**
 * Drawing the small animals: four draw calls however many there are (five with the yard containers).
 *
 * - the rats: one instanced mesh (models.js `rat`), re-posed in the vertex shader from `STRIDE` floats each;
 * - the cats: the same for the cat model, the coat drawn in the fragment shader (tabby stripes, white, patches);
 * - eye glints: additive sprites where an animal's eyes catch the light at night (a pair of eyes in an arch);
 * - dark decals: the soft contact shadow under each animal, and the holes the rats use (basement vents in the
 *   plinth of a yard wall, drain outlets in an embankment wall), which no other system draws yet;
 * - a fifth, only while no props system draws yard furniture: the garbage containers where the yard rats feed
 *   (bins.js).
 *
 * The animal materials are lit three.js Lambert materials extended through core/shader.js, so lights, fog,
 * received shadows and tone mapping apply. See pose.js for the instance layout.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  DynamicDrawUsage,
  FrontSide,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { DecalLevel, makeDecalMaterial, setupDecalMesh } from '../../core/decal.js';
import { animalModel } from './models.js';
import { STRIDE } from './pose.js';
import { CAT_COATS, RAT_LOOKS } from './species.js';
import { containerModel, CONTAINER_COLOURS } from './bins.js';

export { STRIDE };

/** Floats per glint (x, y, z, size | r, g, b, intensity). */
export const GLINT_STRIDE = 8;
/** Floats per decal (x, y, z, half width | half height, yaw, opacity, kind). */
export const DECAL_STRIDE = 8;
/** Decal kinds. */
export const DECAL = Object.freeze({ SHADOW: 0, VENT: 1, DRAIN: 2 });
/** Floats per container: x, y, z, compass yaw; colour index, seed, 0, 0. */
export const BIN_STRIDE = 8;

const VERT_HEADER = /* glsl */ `
attribute vec4 aRig;
attribute vec4 aPaint;
attribute vec4 iA;
attribute vec4 iB;
attribute vec4 iC;
attribute vec4 iD;
attribute vec4 iE;
attribute vec4 iF;
attribute vec4 iG;
attribute vec4 iH;
attribute vec4 iI;
uniform float uTime;
uniform vec4 uAnRest0;  // rest hip y, z, shoulder y, z
uniform vec4 uAnRest1;  // rest head joint y, z, tail base y, z
uniform vec4 uAnFront;  // front leg: upper, lower, paw lengths
uniform vec4 uAnHind;   // hind leg: thigh, shank, metatarsus lengths
uniform vec4 uAnTail;   // length, base radius, tip radius, sway speed (rad/s)
uniform vec4 uAnEar;    // right ear base x, y, z; flattening angle
uniform vec4 uAnEye;    // right eye centre x, y, z; radius
uniform vec4 uAnMisc;   // eye yaw (outwards), ear twitch, -, -
varying vec4 vAnPaint;
varying vec3 vAnObj;
varying vec3 vAnEye;
varying vec2 vAnLook;   // look, seed
varying float vAnWater;

vec2 vwAnRot(vec2 v, float c, float s) { return vec2(v.x * c + v.y * s, -v.x * s + v.y * c); }
float vwAnHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

void vwAnSpine(float s, out vec2 C, out vec2 T) {
  vec2 H = iB.xy;
  vec2 D = iB.zw - H;
  float L = max(length(D), 1e-4);
  vec2 t = D / L;
  vec2 up = vec2(t.y, -t.x);
  float sc = clamp(s, 0.0, 1.0);
  float a = iI.x * L * 4.0;
  C = H + D * sc + up * (a * sc * (1.0 - sc));
  T = normalize(D + up * (a * (1.0 - 2.0 * sc)));
  if (s >= 0.0) {
    C += T * ((s - sc) * L);
  } else {
    // behind the hip the rump turns towards the level when the spine is steep (sitting): it rests on the
    // ground instead of digging into it
    float e0 = atan(T.x, T.y);
    float beta = max(e0, 0.0) * 0.85;
    float Lr = 0.4 * L;
    float d = -s * L;
    float f = min(d, Lr) / Lr;
    float em = e0 - beta * f * 0.5;
    C -= vec2(sin(em), cos(em)) * min(d, Lr);
    float e1 = e0 - beta * f;
    vec2 T1 = vec2(sin(e1), cos(e1));
    C -= T1 * max(d - Lr, 0.0);
    T = T1;
  }
}

void vwAnBody(vec3 p, vec3 n, out vec3 q, out vec3 qn) {
  vec2 H0 = uAnRest0.xy;
  vec2 D0 = uAnRest0.zw - H0;
  float L0 = length(D0);
  vec2 t0 = D0 / L0;
  vec2 u0 = vec2(t0.y, -t0.x);
  vec2 r = p.yz - H0;
  float s = dot(r, t0) / L0;
  float ou = dot(r, u0);
  vec2 C;
  vec2 T;
  vwAnSpine(s, C, T);
  q = vec3(p.x, C + vec2(T.y, -T.x) * ou);
  float ang = atan(T.x, T.y) - atan(t0.x, t0.y);
  qn = vec3(n.x, vwAnRot(n.yz, cos(ang), sin(ang)));
}

void vwAnHead(vec3 p, vec3 n, out vec3 q, out vec3 qn) {
  vec3 o = p - vec3(0.0, uAnRest1.xy);
  float hp = iC.z + iI.w * 0.06 * sin(uTime * 19.0 + iI.y * 40.0);
  float c = cos(hp);
  float s = sin(hp);
  o.yz = vwAnRot(o.yz, c, s);
  n.yz = vwAnRot(n.yz, c, s);
  float cy = cos(iC.w);
  float sy = sin(iC.w);
  o.xz = vwAnRot(o.xz, cy, sy);
  n.xz = vwAnRot(n.xz, cy, sy);
  q = vec3(0.0, iC.xy) + o;
  qn = n;
}

vec3 vwAnTailDir(float u, float ph) {
  float pitch = iG.x + iG.y * u;
  float yaw = iG.z * (0.25 + 0.75 * u) * min(1.0, u * 8.0) + iG.w * sin(ph - u * 3.5) * u;
  float cp = cos(pitch);
  return vec3(sin(yaw) * cp, sin(pitch), -cos(yaw) * cp);
}

void vwAnimal(out vec3 wp, out vec3 wn) {
  int part = int(aRig.x + 0.5);
  vec3 p = position;
  vec3 n = normal;
  vec3 q;
  vec3 qn;
  vAnEye = vec3(0.0);
  if (part == 0) {
    vwAnBody(p, n, q, qn);
    if (aRig.y > 0.0) {
      vec3 hq;
      vec3 hn;
      vwAnHead(p, n, hq, hn);
      q = mix(q, hq, aRig.y);
      qn = normalize(mix(qn, hn, aRig.y));
    }
  } else if (part == 1 || part == 4) {
    if (part == 1 && abs(aRig.y) > 0.5) {
      // ears: flattened back and out when afraid or angry; a twitch now and then
      float side = aRig.y;
      vec3 eb = vec3(side * uAnEar.x, uAnEar.yz);
      vec3 e = p - eb;
      float tt = uTime * 0.7 + iI.y * 17.0 + side * 0.31;
      float tw = step(0.9, vwAnHash(floor(tt) + iI.y * 9.0 + side)) * sin(fract(tt) * 3.14159) * uAnMisc.y;
      float back = iH.z * uAnEar.w + tw;
      float cb = cos(back);
      float sb = sin(back);
      e.yz = vwAnRot(e.yz, cb, sb);
      n.yz = vwAnRot(n.yz, cb, sb);
      float sp = iH.z * 0.7;
      float cs = cos(sp);
      float ss = side * sin(sp);
      e.xy = vwAnRot(e.xy, cs, ss);
      n.xy = vwAnRot(n.xy, cs, ss);
      p = eb + e;
    }
    if (part == 4) {
      float side = aRig.y;
      vec3 ec = vec3(side * uAnEye.x, uAnEye.yz);
      vec3 e = p - ec;
      float yaw = side * uAnMisc.x;
      vec2 l = vwAnRot(e.xz, cos(-yaw), sin(-yaw));
      vAnEye = vec3(l.x * side, e.y, l.y) / uAnEye.w;
      // a blink every few seconds, plus the eyes the simulation asks for (dozing)
      float bt = uTime * 0.23 + iI.y * 5.0;
      float blink = 1.0 - step(0.975, fract(bt)) * sin((fract(bt) - 0.975) / 0.025 * 3.14159);
      e.y *= max(iH.w * blink, 0.06);
      p = ec + e;
    }
    vwAnHead(p, n, q, qn);
  } else if (part == 2) {
    int leg = int(aRig.y + 0.5);
    int sg = int(aRig.z + 0.5);
    bool front = leg < 2;
    vec3 L = front ? uAnFront.xyz : uAnHind.xyz;
    vec2 J = front ? iB.zw : iB.xy;
    vec2 J0 = front ? uAnRest0.zw : uAnRest0.xy;
    vec2 T = leg == 0 ? iD.xy : (leg == 1 ? iD.zw : (leg == 2 ? iE.xy : iE.zw));
    float psi = leg == 0 ? iF.x : (leg == 1 ? iF.y : (leg == 2 ? iF.z : iF.w));
    float bend = front ? -1.0 : 1.0;
    vec2 W = T - vec2(-cos(psi), sin(psi)) * L.z;
    vec2 d = W - J;
    float dl = max(length(d), 1e-5);
    vec2 dn = d / dl;
    float dc = clamp(dl, abs(L.x - L.y) + 1e-4, L.x + L.y - 1e-4);
    W = J + dn * dc;
    float th = atan(dn.y, -dn.x);
    float ca = clamp((L.x * L.x + dc * dc - L.y * L.y) / (2.0 * L.x * dc), -1.0, 1.0);
    float th0 = th + bend * acos(ca);
    vec2 K = J + L.x * vec2(-cos(th0), sin(th0));
    vec2 dk = W - K;
    float th1 = atan(dk.y, -dk.x);
    vec2 R0 = J0;
    vec2 R1 = J0 - vec2(L.x, 0.0);
    vec2 R2 = J0 - vec2(L.x + L.y, 0.0);
    // the toes stay flat on the ground when the paw is angled forward and curl with it when it folds back
    vec2 R3 = J0 - vec2(L.x + L.y + L.z, 0.0);
    vec2 Tp = W + vec2(-cos(psi), sin(psi)) * L.z;
    vec2 Jk = sg == 0 ? J : (sg == 1 ? K : (sg == 2 ? W : Tp));
    vec2 Rk = sg == 0 ? R0 : (sg == 1 ? R1 : (sg == 2 ? R2 : R3));
    float tk = sg == 0 ? th0 : (sg == 1 ? th1 : (sg == 2 ? psi : min(psi, 0.0) + 0.15 * max(psi, 0.0)));
    float ck = cos(tk);
    float sk = sin(tk);
    q = vec3(p.x, Jk + vwAnRot(p.yz - Rk, ck, sk));
    qn = vec3(n.x, vwAnRot(n.yz, ck, sk));
    float w = aRig.w;
    if (w > 0.0) {
      vec3 qb;
      vec3 nb;
      if (sg == 0) {
        vwAnBody(p, n, qb, nb);
      } else {
        vec2 Jp = sg == 1 ? J : (sg == 2 ? K : W);
        vec2 Rp = sg == 1 ? R0 : (sg == 2 ? R1 : R2);
        float tp = sg == 1 ? th0 : (sg == 2 ? th1 : psi);
        qb = vec3(p.x, Jp + vwAnRot(p.yz - Rp, cos(tp), sin(tp)));
        nb = vec3(n.x, vwAnRot(n.yz, cos(tp), sin(tp)));
      }
      q = mix(q, qb, w);
      qn = normalize(mix(qn, nb, w));
    }
  } else {
    // the tail: a curve integrated from the base, kept on or above the ground
    float u = aRig.y;
    vec3 bp;
    vec3 bn;
    vwAnBody(vec3(0.0, uAnRest1.zw), vec3(0.0, 1.0, 0.0), bp, bn);
    float ph = uTime * uAnTail.w + iI.y * 30.0;
    vec3 P = bp;
    for (int i = 0; i < 8; i++) {
      float ua = float(i) * 0.125;
      if (ua >= u) break;
      float du = min(0.125, u - ua);
      P += vwAnTailDir(ua + du * 0.5, ph) * (du * uAnTail.x);
      // on the ground the tail lies on it; a perched animal (waterline < 0) lets it hang
      if (iI.z >= 0.0) P.y = max(P.y, mix(uAnTail.y, uAnTail.z, ua + du) * 0.95);
    }
    vec3 D = vwAnTailDir(u, ph);
    vec3 ax = abs(D.y) < 0.85 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 e1 = normalize(cross(D, ax));
    vec3 e2 = cross(e1, D);
    float along = p.z - (uAnRest1.w - u * uAnTail.x);
    q = P + e1 * p.x + e2 * (p.y - uAnRest1.z) - D * along;
    qn = e1 * n.x + e2 * n.y - D * n.z;
  }
  vAnWater = iI.z > 0.0 ? q.y - iI.z : 1.0;
  vec3 m = q * iH.y;
  float cy = cos(iA.w);
  float sy = sin(iA.w);
  wp = iA.xyz + vec3(cy * m.x + sy * m.z, m.y, sy * m.x - cy * m.z);
  wn = normalize(vec3(cy * qn.x + sy * qn.z, qn.y, sy * qn.x - cy * qn.z));
  vAnPaint = aPaint;
  vAnObj = position;
  vAnLook = iH.x < 0.0 ? vec2(0.0) : vec2(iH.x, iI.y);
}
`;

const FRAG_HEADER = /* glsl */ `
varying vec4 vAnPaint;
varying vec3 vAnObj;
varying vec3 vAnEye;
varying vec2 vAnLook;
varying float vAnWater;
uniform vec4 uAnCoat[LOOKS_N];
uniform vec4 uAnFur;    // grain amount, dorsal darkening, slit pupils 0/1, grain scale
uniform vec4 uAnNose;   // nose leather: front z, centre y, half width, half height (rest model space)
uniform float uNight;
#include <vw_noise>
`;

const FRAG_COLOR = /* glsl */ `
  if (vAnWater < 0.0) discard;
  float vwAnCatch = 0.0;
  {
    int L = int(vAnLook.x + 0.5) * 4;
    vec4 cB = uAnCoat[L];
    vec4 cD = uAnCoat[L + 1];
    vec4 cW = uAnCoat[L + 2];
    vec4 cE = uAnCoat[L + 3];
    float region = vAnPaint.x;
    vec3 obj = vAnObj + vec3(vAnLook.y * 3.1, 0.0, vAnLook.y * 1.7);
    float grain = vwNoise3(vAnObj * uAnFur.w);
    vec3 col;
    if (region < 0.5) {
      float n1 = vwNoise3(obj * 55.0);
      float st = sin((vAnPaint.z + (n1 - 0.5) * 0.9) * 6.2832) * 0.5 + 0.5;
      float ventral = vAnPaint.y;
      float stripe = smoothstep(0.42, 0.78, st) * cB.a * (1.0 - smoothstep(0.45, 0.8, ventral));
      float dorsal = (1.0 - smoothstep(0.02, 0.1, ventral)) * cB.a;
      col = mix(cB.rgb, cD.rgb, max(stripe, dorsal * 0.85));
      col = mix(col, cD.rgb, uAnFur.y * (1.0 - smoothstep(0.0, 0.55, ventral)));
      // patches (calico, white with patches): the share of the coat they cover grows with the amount
      float patchN = vwFbm3(obj * 11.0);
      float pt = 0.5 + (0.5 - cW.a) * 0.4;
      col = mix(col, cD.rgb, smoothstep(pt - 0.015, pt + 0.015, patchN) * step(0.001, cW.a));
      float wn = ventral + (vwNoise3(obj * 22.0 + 7.0) - 0.5) * 0.24;
      float white = smoothstep(0.97 - cD.a, 1.03 - cD.a, wn);
      col = mix(col, cW.rgb, white);
      col *= 1.0 - uAnFur.x * 0.5 + uAnFur.x * grain;
      // nose leather (an inverted triangle on the front of the muzzle) and the line of the mouth below it
      if (uAnNose.z > 0.0 && vAnObj.z > uAnNose.x) {
        float ny = vAnObj.y - uAnNose.y;
        float halfW = uAnNose.z * clamp((ny + uAnNose.w) / (2.0 * uAnNose.w), 0.15, 1.0);
        float nose = step(abs(vAnObj.x), halfW) * step(-uAnNose.w, ny) * step(ny, uAnNose.w);
        vec3 leather = mix(vec3(0.36, 0.15, 0.14), vec3(0.025, 0.022, 0.022), cE.a);
        col = mix(col, leather, nose);
        float mouth = step(abs(vAnObj.x), 0.0011) * step(ny, -uAnNose.w) * step(-uAnNose.w - 0.007, ny);
        col = mix(col, cD.rgb * 0.35, mouth * 0.85);
      }
    } else if (region < 1.5) {
      col = mix(vec3(0.36, 0.15, 0.14), vec3(0.025, 0.022, 0.022), cE.a);
    } else if (region < 2.5) {
      col = mix(vec3(0.55, 0.32, 0.3), cB.rgb, 0.35) * 0.8;
    } else if (region < 3.5) {
      vec3 e = vAnEye;
      float r = length(e.xy);
      if (uAnFur.z > 0.5) {
        float w = mix(0.13, 0.62, uNight);
        float pupil = 1.0 - smoothstep(0.85, 1.15, length(vec2(e.x / w, e.y / 0.9)));
        vec3 iris = cE.rgb * (0.75 + 0.35 * smoothstep(0.9, 0.2, r));
        col = mix(iris, vec3(0.01), pupil);
        col = mix(col, vec3(0.03), smoothstep(0.88, 1.0, r));
      } else {
        col = vec3(0.025, 0.018, 0.016);
      }
      vwAnCatch = smoothstep(0.2, 0.07, distance(e.xy, vec2(-0.32, 0.36))) * step(0.0, e.z);
    } else if (region < 4.5) {
      col = vec3(0.16, 0.11, 0.1);
    } else {
      // bare skin of the rat: tail scales in rings, feet, ears
      // (the tail is dark grey on top and pale below: paint y)
      col = mix(cE.rgb * 0.42 + cB.rgb * 0.18, cE.rgb, vAnPaint.y) * (0.84 + 0.16 * step(0.5, fract(vAnPaint.z))) * (0.9 + 0.2 * grain);
    }
    diffuseColor.rgb = col * vAnPaint.w;
  }
`;

const FRAG_EMISSIVE = /* glsl */ `
  totalEmissiveRadiance += vec3(vwAnCatch * 0.55);
`;

function hexToLinear(hex, out, o) {
  const v = parseInt(hex.slice(1), 16);
  for (let k = 0; k < 3; k++) {
    const c = ((v >> (16 - 8 * k)) & 255) / 255;
    out[o + k] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
}

/** Coat table of the cats: four vec4 per look (base + stripes, dark + white extent, white + patches, eye + nose). */
function catCoats() {
  const a = new Float32Array(CAT_COATS.length * 16);
  CAT_COATS.forEach((c, k) => {
    const o = k * 16;
    hexToLinear(c.base, a, o);
    a[o + 3] = c.stripe;
    hexToLinear(c.dark, a, o + 4);
    a[o + 7] = c.whiteAmt;
    hexToLinear(c.white, a, o + 8);
    a[o + 11] = c.patch;
    hexToLinear(c.eye, a, o + 12);
    a[o + 15] = c.nose;
  });
  return a;
}

/** Rat looks: base, dorsal, belly (white extent 0.36), skin in the eye slot. */
function ratLooks() {
  const a = new Float32Array(RAT_LOOKS.length * 16);
  RAT_LOOKS.forEach((c, k) => {
    const o = k * 16;
    hexToLinear(c.base, a, o);
    a[o + 3] = 0;
    hexToLinear(c.dark, a, o + 4);
    a[o + 7] = 0.36;
    hexToLinear(c.white, a, o + 8);
    a[o + 11] = 0;
    hexToLinear(c.skin, a, o + 12);
    a[o + 15] = 0;
  });
  return a;
}

function instancedAnimal(model, capacity) {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(model.position, 3));
  g.setAttribute('normal', new BufferAttribute(model.normal, 3));
  g.setAttribute('aRig', new BufferAttribute(model.rig, 4));
  g.setAttribute('aPaint', new BufferAttribute(model.paint, 4));
  g.setIndex(new BufferAttribute(model.index, 1));
  const array = new Float32Array(capacity * STRIDE);
  const buffer = new InstancedInterleavedBuffer(array, STRIDE, 1);
  buffer.setUsage(DynamicDrawUsage);
  const names = ['iA', 'iB', 'iC', 'iD', 'iE', 'iF', 'iG', 'iH', 'iI'];
  names.forEach((name, k) => g.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, k * 4)));
  g.instanceCount = 0;
  return { geometry: g, buffer, array };
}

/**
 * @typedef {Object} Bucket
 * @property {Float32Array} array @property {number} count @property {number} cap @property {number} stride
 * @property {number} triangles per instance @property {Mesh} mesh @property {InstancedInterleavedBuffer} buffer
 */

export class AnimalRenderer {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {{rat?: number, cat?: number, glint?: number, decal?: number}} [caps]
   */
  constructor(ctx, caps = {}) {
    this.ctx = ctx;
    this.meshes = [];
    this._materials = [];
    const env = ctx.env;
    const uTime = env.uniforms.uTime;
    const uNight = env.uniforms.uNight;
    /** @type {Object<string, Bucket>} */
    this.animals = {};
    for (const kind of ['rat', 'cat']) {
      const model = animalModel(kind);
      const R = model.R;
      const cap = kind === 'rat' ? caps.rat || 16 : caps.cat || 16;
      const inst = instancedAnimal(model, cap);
      const coats = kind === 'rat' ? ratLooks() : catCoats();
      const material = new MeshLambertMaterial({ side: FrontSide });
      material.userData.lampBody = true;
      material.name = `animal-${kind}`;
      extendMaterial(material, {
        id: 'vw-animal',
        uniforms: {
          uTime,
          uNight,
          uAnRest0: { value: [R.hip[0], R.hip[1], R.shoulder[0], R.shoulder[1]] },
          uAnRest1: { value: [R.neck[0], R.neck[1], R.tailBase[0], R.tailBase[1]] },
          uAnFront: { value: [R.front[0], R.front[1], R.front[2], 0] },
          uAnHind: { value: [R.hind[0], R.hind[1], R.hind[2], 0] },
          uAnTail: { value: [R.tail.length, R.tail.r0, R.tail.r1, kind === 'rat' ? 9 : 1.6] },
          uAnEar: { value: [R.ear[0], R.ear[1], R.ear[2], kind === 'rat' ? 0.6 : 1.1] },
          uAnEye: { value: [model.eye[0], model.eye[1], model.eye[2], model.eye[3]] },
          uAnMisc: { value: [kind === 'rat' ? 1.15 : 0.32, kind === 'rat' ? 0.25 : 0.45, 0, 0] },
          uAnCoat: { value: coats },
          uAnFur: { value: kind === 'rat' ? [0.5, 0.55, 0, 520] : [0.26, 0, 1, 420] },
          uAnNose: { value: kind === 'rat' ? [0, 0, 0, 0] : [0.2627, 0.2823, 0.0073, 0.0045] },
        },
        defines: { LOOKS_N: (kind === 'rat' ? RAT_LOOKS.length : CAT_COATS.length) * 4 },
        vertexHeader: VERT_HEADER,
        vertex: {
          beginnormal_vertex: { before: 'vec3 vwAnP; vec3 vwAnN; vwAnimal(vwAnP, vwAnN);', after: 'objectNormal = vwAnN;' },
          begin_vertex: 'transformed = vwAnP;',
        },
        fragmentHeader: FRAG_HEADER,
        fragment: { color_fragment: FRAG_COLOR, emissivemap_fragment: FRAG_EMISSIVE },
      });
      const mesh = this._mesh(inst.geometry, material, `animals-${kind}`);
      this.animals[kind] = { array: inst.array, count: 0, cap, stride: STRIDE, triangles: model.triangles, mesh, buffer: inst.buffer, model };
    }

    // ---- eye glints
    const gCap = caps.glint || 48;
    const gg = new InstancedBufferGeometry();
    gg.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    gg.setIndex(new BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
    const gArray = new Float32Array(gCap * GLINT_STRIDE);
    const gBuf = new InstancedInterleavedBuffer(gArray, GLINT_STRIDE, 1);
    gBuf.setUsage(DynamicDrawUsage);
    gg.setAttribute('gA', new InterleavedBufferAttribute(gBuf, 4, 0));
    gg.setAttribute('gB', new InterleavedBufferAttribute(gBuf, 4, 4));
    gg.instanceCount = 0;
    this.uniforms = { uGlintPx: { value: 0.0015 } };
    const gMat = new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false });
    gMat.name = 'animal-glint';
    extendMaterial(gMat, {
      id: 'vw-animal-glint',
      uniforms: { uGlintPx: this.uniforms.uGlintPx },
      vertexHeader: 'attribute vec4 gA;\nattribute vec4 gB;\nuniform float uGlintPx;\nvarying vec4 vGlint;\nvarying vec2 vGlintUv;',
      vertex: {
        project_vertex: {
          replace: /* glsl */ `
            vec4 mvPosition = modelViewMatrix * vec4(gA.xyz, 1.0);
            float gDist = max(-mvPosition.z, 0.01);
            mvPosition.z += min(0.03, gDist * 0.5);
            mvPosition.xy += position.xy * max(gA.w, uGlintPx * gDist * 1.3);
            gl_Position = projectionMatrix * mvPosition;
            vGlint = gB;
            vGlintUv = position.xy;`,
        },
      },
      fragmentHeader: 'varying vec4 vGlint;\nvarying vec2 vGlintUv;',
      fragment: {
        color_fragment: /* glsl */ `
          float gr = dot(vGlintUv, vGlintUv);
          diffuseColor = vec4(vGlint.rgb, vGlint.a * exp(-gr * 5.0) * (1.0 - smoothstep(0.7, 1.0, gr)));`,
      },
    });
    const gMesh = this._mesh(gg, gMat, 'animals-glints');
    gMesh.renderOrder = 120;
    gMesh.receiveShadow = false;
    /** @type {Bucket} */
    this.glint = { array: gArray, count: 0, cap: gCap, stride: GLINT_STRIDE, triangles: 2, mesh: gMesh, buffer: gBuf };

    // ---- decals: contact shadows on the ground, holes in walls
    const dCap = caps.decal || 96;
    const dg = new InstancedBufferGeometry();
    dg.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3));
    dg.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    dg.setIndex(new BufferAttribute(new Uint16Array([0, 2, 1, 0, 3, 2]), 1));
    const dArray = new Float32Array(dCap * DECAL_STRIDE);
    const dBuf = new InstancedInterleavedBuffer(dArray, DECAL_STRIDE, 1);
    dBuf.setUsage(DynamicDrawUsage);
    dg.setAttribute('dA', new InterleavedBufferAttribute(dBuf, 4, 0));
    dg.setAttribute('dB', new InterleavedBufferAttribute(dBuf, 4, 4));
    dg.instanceCount = 0;
    this.uniforms.uDecalLight = { value: 1 };
    const dMat = makeDecalMaterial(new MeshBasicMaterial({ color: 0x000000, transparent: true }), DecalLevel.STAIN);
    dMat.name = 'animal-decal';
    extendMaterial(dMat, {
      id: 'vw-animal-decal',
      uniforms: { uDecalLight: this.uniforms.uDecalLight },
      vertexHeader: 'attribute vec4 dA;\nattribute vec4 dB;\nvarying vec3 vDec;\nvarying float vDecK;\nvarying float vDecOp;',
      vertex: {
        begin_vertex: /* glsl */ `
          float dc = cos(dB.y);
          float ds = sin(dB.y);
          if (dB.w < 0.5) {
            // on the ground: x across, z along the heading
            vec2 dp = vec2(position.x * dA.w, position.z * dB.x);
            transformed = vec3(dA.x + dc * dp.x - ds * dp.y, dA.y, dA.z + ds * dp.x + dc * dp.y);
          } else {
            // on a wall whose outward normal has the compass bearing dB.y
            vec3 right = vec3(dc, 0.0, ds);
            transformed = vec3(dA.x, dA.y, dA.z) + right * (position.x * dA.w) + vec3(0.0, position.z * dB.x, 0.0);
          }
          vDec = vec3(position.x, position.z, 0.0);
          vDecK = dB.w;
          vDecOp = dB.z;`,
      },
      fragmentHeader: 'varying vec3 vDec;\nvarying float vDecK;\nvarying float vDecOp;\nuniform float uDecalLight;',
      fragment: {
        color_fragment: /* glsl */ `
          vec2 dq = vDec.xy;
          if (vDecK < 0.5) {
            float r = dot(dq, dq);
            diffuseColor = vec4(0.0, 0.0, 0.0, vDecOp * (1.0 - smoothstep(0.05, 1.0, r)));
          } else if (vDecK < 1.5) {
            // a basement vent: a dark slot in the plinth behind a few iron bars
            float inside = (1.0 - smoothstep(0.86, 0.96, abs(dq.x))) * (1.0 - smoothstep(0.78, 0.92, abs(dq.y)));
            float bar = step(0.62, abs(fract(dq.x * 2.5 + 0.5) - 0.5) * 2.0) * step(abs(dq.y), 0.8);
            vec3 c = mix(vec3(0.012, 0.011, 0.01), vec3(0.04, 0.035, 0.03) * uDecalLight, bar * 0.85);
            float rim = (1.0 - inside) * (1.0 - smoothstep(0.96, 1.0, max(abs(dq.x), abs(dq.y))));
            diffuseColor = vec4(mix(c, vec3(0.05) * uDecalLight, rim), vDecOp * max(inside, rim * 0.45));
          } else {
            // a drain outlet just above the water: a round hole and a rust stain fanning down below it
            vec2 hc = vec2(dq.x, dq.y - 0.45);
            float hole = 1.0 - smoothstep(0.42, 0.5, length(hc * vec2(1.0, 1.15)));
            float fan = (1.0 - smoothstep(0.0, 0.9, abs(dq.x) / max(0.15, 0.55 - dq.y * 0.6))) * smoothstep(0.45, -0.2, dq.y) * smoothstep(-1.0, -0.6, dq.y);
            vec3 c = mix(vec3(0.24, 0.13, 0.06) * uDecalLight, vec3(0.008), hole);
            diffuseColor = vec4(c, vDecOp * max(hole, fan * 0.42));
          }`,
      },
    });
    const dMesh = new Mesh(dg, dMat);
    dMesh.name = 'animals-decals';
    dMesh.frustumCulled = false;
    dMesh.matrixAutoUpdate = false;
    setupDecalMesh(dMesh, DecalLevel.STAIN, 6);
    dMesh.visible = false;
    dMesh.userData.noWaterReflection = true;
    ctx.scene.add(dMesh);
    this.meshes.push(dMesh);
    this._materials.push(dMat);
    /** @type {Bucket} */
    this.decal = { array: dArray, count: 0, cap: dCap, stride: DECAL_STRIDE, triangles: 2, mesh: dMesh, buffer: dBuf };

    // ---- the garbage containers of the yards (only while no props system draws them)
    const cm = containerModel();
    const bCap = caps.bins || 32;
    const bg = new InstancedBufferGeometry();
    bg.setAttribute('position', new BufferAttribute(cm.position, 3));
    bg.setAttribute('normal', new BufferAttribute(cm.normal, 3));
    bg.setAttribute('aReg', new BufferAttribute(cm.region, 1));
    bg.setIndex(new BufferAttribute(cm.index, 1));
    const bArray = new Float32Array(bCap * BIN_STRIDE);
    const bBuf = new InstancedInterleavedBuffer(bArray, BIN_STRIDE, 1);
    bBuf.setUsage(DynamicDrawUsage);
    bg.setAttribute('bA', new InterleavedBufferAttribute(bBuf, 4, 0));
    bg.setAttribute('bB', new InterleavedBufferAttribute(bBuf, 4, 4));
    bg.instanceCount = 0;
    const colours = new Float32Array(CONTAINER_COLOURS.length * 8);
    CONTAINER_COLOURS.forEach((c, k) => {
      hexToLinear(c.body, colours, k * 8);
      hexToLinear(c.lid, colours, k * 8 + 4);
      colours[k * 8 + 3] = c.id === 'steel' ? 1 : 0;
    });
    const bMat = new MeshLambertMaterial({ side: FrontSide });
    bMat.userData.lampBody = true;
    bMat.name = 'animal-bins';
    extendMaterial(bMat, {
      id: 'vw-animal-bins',
      uniforms: { uBinCol: { value: colours } },
      defines: { BIN_COLS: CONTAINER_COLOURS.length * 2 },
      vertexHeader: /* glsl */ `
        attribute vec4 bA;
        attribute vec4 bB;
        attribute float aReg;
        varying vec3 vBinL;
        varying vec3 vBinN;
        varying vec2 vBinC;
        varying float vBinR;`,
      vertex: {
        beginnormal_vertex: {
          before: 'float vbC = cos(bA.w);\nfloat vbS = sin(bA.w);',
          after: 'objectNormal = vec3(vbC * normal.x - vbS * normal.z, normal.y, vbS * normal.x + vbC * normal.z);',
        },
        begin_vertex: /* glsl */ `
          transformed = vec3(vbC * position.x - vbS * position.z, position.y, vbS * position.x + vbC * position.z) + bA.xyz;
          vBinL = position;
          vBinN = normal;
          vBinC = bB.xy;
          vBinR = aReg;`,
      },
      fragmentHeader: /* glsl */ `
        uniform vec4 uBinCol[BIN_COLS];
        varying vec3 vBinL;
        varying vec3 vBinN;
        varying vec2 vBinC;
        varying float vBinR;
        #include <vw_noise>`,
      fragment: {
        color_fragment: /* glsl */ `
          {
            int bk = int(vBinC.x + 0.5) * 2;
            vec4 body = uBinCol[bk];
            vec3 c = vBinR < 0.5 ? body.rgb : vBinR < 1.5 ? uBinCol[bk + 1].rgb : vBinR < 2.5 ? vec3(0.03) : vec3(0.32, 0.33, 0.34);
            vec2 q = vec2(vBinL.x + vBinL.z * 0.7 + vBinC.y * 17.0, vBinL.y);
            if (vBinR < 1.5) {
              // moulded ribs on the plastic tub (vertical on the sides), ridges on galvanised steel
              float side = 1.0 - abs(vBinN.y);
              float rib = smoothstep(0.35, 0.5, abs(fract((abs(vBinN.x) > 0.5 ? vBinL.z : vBinL.x) * 5.0) - 0.5)) * side * step(vBinL.y, 1.13);
              c *= 1.0 - 0.16 * rib;
              // grime: dark at the foot, run-down streaks, a dusty pale top, scuffs
              float foot = 1.0 - smoothstep(0.2, 0.75, vBinL.y);
              float streak = vwNoise2(vec2(q.x * 9.0, q.y * 0.8)) * smoothstep(1.2, 0.5, vBinL.y);
              c *= 1.0 - 0.45 * foot - 0.25 * smoothstep(0.55, 0.85, streak) * side;
              float dust = vwFbm2(q * 6.0);
              c = mix(c, vec3(0.32, 0.3, 0.27), 0.25 * smoothstep(0.55, 0.8, dust) * (vBinN.y > 0.5 ? 1.0 : 0.4));
              if (body.w > 0.5) c *= 0.85 + 0.3 * vwNoise2(q * 3.0);
            }
            diffuseColor.rgb = c;
          }`,
      },
    });
    const bMesh = this._mesh(bg, bMat, 'animals-bins');
    /** @type {Bucket} */
    this.bins = { array: bArray, count: 0, cap: bCap, stride: BIN_STRIDE, triangles: cm.triangles, mesh: bMesh, buffer: bBuf };

    this.buckets = [this.animals.rat, this.animals.cat, this.glint, this.decal, this.bins];
  }

  _mesh(geometry, material, name) {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    mesh.userData.noWaterReflection = true; // rats and cats are a few pixels: no draw call in the water reflection
    this.ctx.scene.add(mesh);
    this.meshes.push(mesh);
    if (!this._materials.includes(material)) this._materials.push(material);
    return mesh;
  }

  /** Start a frame: every bucket is empty. */
  begin() {
    for (let k = 0; k < this.buckets.length; k++) this.buckets[k].count = 0;
    const cam = this.ctx.camera;
    const h = (this.ctx.renderer && this.ctx.renderer.domElement && this.ctx.renderer.domElement.height) || 720;
    this.uniforms.uGlintPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / h;
    const env = this.ctx.env;
    this.uniforms.uDecalLight.value = 1 - 0.85 * (env.night || 0);
  }

  /**
   * Room for one more instance in a bucket: its offset in the array, or -1 when full.
   * @param {Bucket} b
   */
  take(b) {
    if (b.count >= b.cap) return -1;
    return b.count++ * b.stride;
  }

  /** Finish a frame: upload what was written and hide the empty buckets. */
  commit() {
    for (let k = 0; k < this.buckets.length; k++) {
      const b = this.buckets[k];
      b.mesh.geometry.instanceCount = b.count;
      b.mesh.visible = b.count > 0;
      if (b.count > 0) {
        b.buffer.clearUpdateRanges();
        b.buffer.addUpdateRange(0, b.count * b.stride);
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
    return { triangles, draws, drawnRats: this.animals.rat.count, drawnCats: this.animals.cat.count, glints: this.glint.count, decals: this.decal.count, bins: this.bins.count };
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
