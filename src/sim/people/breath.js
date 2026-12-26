/**
 * Breath on a cold day: a small cloud before the mouth of everyone near the eye (and the nostrils of a carriage horse) that
 * comes, drifts and thins out. One instanced draw for all of it and only below `WARM` degrees; the whole cycle is worked
 * out in the vertex shader from the time and the seed, so nothing is simulated. How thick it looks is an estimate.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh, NormalBlending, ShaderMaterial, Sphere, Vector3 } from 'three';
import { LAYOUT, STRIDE } from './look.js';
import { hipDrop } from './rig.js';

const L = LAYOUT;
const MAX = 96;
const PUFFS = 4;
/** Metres from the eye, and the air temperature above which nothing shows. */
export const BREATH_REACH = 16;
const WARM = 5;

const VERT = /* glsl */ `
attribute vec2 puff;
attribute vec4 iP;
attribute vec4 iV;
uniform float uTime;
uniform float uCold;
uniform vec2 uDrift;
varying vec2 vQ;
varying float vA;
varying float vS;
void main() {
  float seed = iV.w;
  float period = 3.1 + 0.9 * fract(seed * 7.3);
  // each cloud of the plume leaves the mouth a little later than the one before
  float age = fract(uTime / period + seed) * period - puff.y * 0.24;
  float life = 1.7;
  float k = clamp(age / life, 0.0, 1.0);
  vQ = position.xy;
  vS = seed * 13.0 + puff.y * 3.7;
  vA = age <= 0.0 || age >= life ? 0.0 : uCold * smoothstep(0.0, 0.1, k) * (1.0 - k) * (1.0 - k) * (1.0 - 0.12 * puff.y);
  if (vA <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float big = iP.w;
  vec3 ahead = vec3(iV.x, 0.0, iV.y);
  vec3 c = iP.xyz + ahead * (0.3 * big * (1.0 - exp(-2.6 * age)) - iV.z * age * 0.75);
  c.y += (0.1 * age - 0.05 * (1.0 - exp(-4.0 * age))) * big;
  c.xz += uDrift * age * age * 0.35;
  vec4 mv = viewMatrix * vec4(c, 1.0);
  mv.xy += position.xy * (0.035 + 0.155 * sqrt(k)) * big;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 uLight;
varying vec2 vQ;
varying float vA;
varying float vS;
void main() {
  float r = dot(vQ, vQ);
  if (r >= 1.0 || vA <= 0.0) discard;
  float w = 0.72 + 0.28 * sin(vQ.x * 4.1 + vS) * sin(vQ.y * 3.7 + vS * 1.7);
  gl_FragColor = vec4(uLight, clamp(0.52 * vA * (1.0 - r) * (1.0 - r) * w, 0.0, 1.0));
}`;

export class Breath {
  /** @param {import('three').Scene} scene @param {Object} uniforms `ctx.env.uniforms` */
  constructor(scene, uniforms) {
    const g = new InstancedBufferGeometry();
    const pos = [], puff = [], idx = [];
    for (let k = 0; k < PUFFS; k++) {
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); puff.push(0, k); }
      idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('puff', new BufferAttribute(new Float32Array(puff), 2));
    g.setIndex(idx);
    this.p = new Float32Array(MAX * 4);
    this.v = new Float32Array(MAX * 4);
    this.ap = new InstancedBufferAttribute(this.p, 4).setUsage(DynamicDrawUsage);
    this.av = new InstancedBufferAttribute(this.v, 4).setUsage(DynamicDrawUsage);
    g.setAttribute('iP', this.ap);
    g.setAttribute('iV', this.av);
    g.boundingSphere = new Sphere(new Vector3(), 1e7);
    g.instanceCount = 0;
    this.u = uniforms;
    this.light = { value: new Vector3(1, 1, 1) };
    this.cold = { value: 0 };
    this.drift = { value: { x: 0, y: 0 } };
    this.material = new ShaderMaterial({ uniforms: { uTime: uniforms.uTime, uCold: this.cold, uLight: this.light, uDrift: this.drift }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: NormalBlending });
    this.mesh = new Mesh(g, this.material);
    this.mesh.name = 'people-breath';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    this.geometry = g;
    this.count = 0;
    this.eye = { x: 0, y: 0, z: 0 };
    scene.add(this.mesh);
  }

  /**
   * One mouth. @param {number} x @param {number} y @param {number} z
   * @param {number} fx @param {number} fz the way it blows (unit) @param {number} v speed that way, m/s
   * @param {number} seed 0..1 @param {number} [size] 1 a person
   */
  add(x, y, z, fx, fz, v, seed, size = 1) {
    if (this.count >= MAX) return;
    const e = this.eye;
    if ((x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2 > BREATH_REACH * BREATH_REACH) return;
    const o = this.count++ * 4;
    this.p[o] = x; this.p[o + 1] = y; this.p[o + 2] = z; this.p[o + 3] = size;
    this.v[o] = fx; this.v[o + 1] = fz; this.v[o + 2] = v; this.v[o + 3] = seed;
  }

  /**
   * After every figure of the frame is written.
   * @param {import('./render.js').PeopleRenderer} R @param {{x: number, y: number, z: number}} eye
   * @param {number} temp degrees @param {{breath?: (b: Breath) => void}[]} crews
   */
  update(R, eye, temp, crews) {
    this.count = 0;
    const cold = Number.isFinite(temp) ? Math.min(1, Math.max(0, (WARM - temp) / 9)) : 0;
    if (cold > 0) {
      this.eye.x = eye.x; this.eye.y = eye.y; this.eye.z = eye.z;
      for (let i = 0; i < 2; i++) this._figures(R.lods[i]);
      for (const c of crews) if (c.breath) c.breath(this);
    }
    const n = this.count;
    this.mesh.visible = n > 0;
    this.geometry.instanceCount = n;
    if (!n) return;
    this.cold.value = 0.35 + 0.65 * cold;
    const u = this.u, a = u.uAmbientIntensity ? u.uAmbientIntensity.value : 1, s = u.uSunIntensity ? u.uSunIntensity.value : 1;
    const A = u.uAmbientSky && u.uAmbientSky.value, S = u.uSunColor && u.uSunColor.value;
    if (A && S) this.light.value.set(0.34 * a * A.r + 0.12 * s * S.r, 0.34 * a * A.g + 0.12 * s * S.g, 0.34 * a * A.b + 0.12 * s * S.b);
    // (at night the lamps of the street shine through it: an estimate)
    const lamps = u.uLampsOn ? 0.04 * u.uLampsOn.value : 0;
    this.light.value.x += lamps;
    this.light.value.y += lamps * 0.8;
    this.light.value.z += lamps * 0.55;
    const w = u.uWind && u.uWind.value;
    if (w) { this.drift.value.x = w.x || 0; this.drift.value.y = w.z !== undefined ? w.z : w.y || 0; }
    for (const b of [this.ap, this.av]) {
      b.clearUpdateRanges();
      b.addUpdateRange(0, n * 4);
      b.needsUpdate = true;
    }
  }

  _figures(l) {
    const d = l.data, e = this.eye, R2 = BREATH_REACH * BREATH_REACH;
    for (let i = 0; i < l.count; i++) {
      const o = i * STRIDE;
      const dx = d[o + L.X] - e.x, dz = d[o + L.Z] - e.z;
      // (behind the glass of a bus the air is warm)
      if (dx * dx + dz * dz > R2 || d[o + L.FADE] > 1.5) continue;
      const h = d[o + L.H], k = h / 1.75, a = d[o + L.YAW] + d[o + L.HEAD];
      const fx = -Math.sin(a), fz = -Math.cos(a), y = d[o + L.YAW], bx = -Math.sin(y), bz = -Math.cos(y);
      const lean = 0.03 + 0.16 * d[o + L.OLD];
      this.add(d[o + L.X] + fx * 0.12 + bx * lean, d[o + L.Y] + h - 0.205 * Math.sqrt(k) - hipDrop(d[o + L.SIT], k), d[o + L.Z] + fz * 0.12 + bz * lean, fx, fz, d[o + L.SPEED], d[o + L.SEED], 1);
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
