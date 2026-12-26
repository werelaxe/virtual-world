/**
 * Open fires on top of high columns: a gas flame of three to five metres on holiday nights (docs/style/life.md 10.2).
 * One instanced draw of upright quads that face the camera; each fire is also a source of lamp light for the ground
 * under it.
 */
import { InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, Mesh, ShaderMaterial, Sphere, Vector3, AdditiveBlending } from 'three';

export class Torches {
  /** @param {{x: number, y: number, z: number}[]} at world @param {number} height metres @param {Object} env */
  constructor(at, height, env) {
    this.at = at;
    this.height = height;
    this._lights = null;
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iAt', new InstancedBufferAttribute(new Float32Array(at.flatMap((p, i) => [p.x, p.y, p.z, i * 7.3])), 4));
    g.instanceCount = at.length;
    g.boundingSphere = new Sphere(new Vector3(), 1e7);
    const U = env.uniforms;
    this.material = new ShaderMaterial({
      name: 'torches',
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: 2,
      uniforms: { uTime: U.uTime, uWind: U.uWind, uFogDensity: U.uFogDensity, uPx: { value: 800 }, uH: { value: height } },
      vertexShader: /* glsl */ `
attribute vec4 iAt;
uniform float uPx, uH, uFogDensity;
uniform vec3 uWind;
varying vec2 vQ;
varying float vSeed;
varying float vK;
void main() {
  vec4 mv0 = viewMatrix * vec4(iAt.xyz, 1.0);
  float depth = max(-mv0.z, 0.1);
  float mpp = 2.0 * depth / (projectionMatrix[1][1] * uPx);
  vec2 d = cameraPosition.xz - iAt.xz;
  float l = length(d);
  d = l > 0.01 ? d / l : vec2(0.0, 1.0);
  float wide = max(uH * 0.42, 1.6 * mpp);
  float tall = max(uH * 1.25, 3.0 * mpp);
  float y = position.y;
  vec3 p = iAt.xyz + vec3(d.y, 0.0, -d.x) * (position.x * wide);
  p.y += y * tall - 0.12 * tall;
  // the wind up there lays it over
  p.xz += uWind.xz * (0.13 * y * y * uH * 0.4);
  vQ = vec2(position.x, y);
  vSeed = iAt.w;
  float f = depth * uFogDensity;
  vK = exp(-f * f) * min(1.0, 0.3 + 0.7 * uH * 0.42 / wide);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
      fragmentShader: /* glsl */ `
uniform float uTime;
varying vec2 vQ;
varying float vSeed;
varying float vK;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float y = vQ.y;
  float t = uTime * 1.9;
  vec2 q = vec2(vQ.x * 1.7 + vSeed, y * 2.6 - t);
  float n = 0.62 * n2(q + vec2(0.0, 40.0)) + 0.38 * n2(q * 2.3 + vec2(9.0, 0.0));
  // tongues: wide at the bowl, torn at the top
  float x = vQ.x + (n - 0.5) * 0.9 * y;
  float half_ = 0.62 * (1.0 - y) * (0.55 + 1.6 * y * (1.0 - y)) + 0.05;
  float body = 1.0 - smoothstep(half_ * 0.35, half_, abs(x));
  body *= smoothstep(0.0, 0.1, y) * (1.0 - smoothstep(0.35 + 0.75 * n, 0.6 + 0.75 * n, y + 0.1));
  float a = clamp(body, 0.0, 1.0);
  float hot = a * a * (1.0 - 0.6 * y);
  vec3 c = mix(vec3(1.0, 0.2, 0.02), vec3(1.0, 0.66, 0.24), hot);
  // the air glows about it
  float halo = 0.05 * max(0.0, 1.0 - length(vec2(vQ.x, (y - 0.42) * 1.9)));
  gl_FragColor = vec4((c * a * (2.2 + 2.6 * hot) + vec3(1.0, 0.4, 0.1) * halo) * vK, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new Mesh(g, this.material);
    this.mesh.name = 'torches';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }

  /** @param {boolean} on @param {Object} [lampLight] `ctx.world.lampLight` @param {number} px height of the picture */
  set(on, lampLight, px) {
    this.mesh.visible = on;
    this.material.uniforms.uPx.value = Math.max(200, px);
    if (on && !this._lights && lampLight && lampLight.addSource) {
      this._lights = this.at.map((p) => lampLight.addSource({ x: p.x, y: p.y + this.height * 0.4, z: p.z, color: 0xff9a3c, intensity: 900, radius: 60 }));
    } else if (!on && this._lights) this._drop();
  }

  _drop() {
    if (this._lights) for (const h of this._lights) h && h.remove && h.remove();
    this._lights = null;
  }

  dispose() {
    this._drop();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
