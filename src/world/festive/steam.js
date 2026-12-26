/**
 * Steam over the hot counters of the fair: a few soft puffs above each food chalet that rise, spread and drift with the
 * wind, lit by the lamps of the counter. One instanced draw of camera-facing quads.
 */
import { InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, Mesh, ShaderMaterial, Sphere, Vector3, DynamicDrawUsage } from 'three';

const PUFFS = 6;
const REACH = 70;

export class SteamBatch {
  /** @param {Object} env `ctx.env` */
  constructor(env) {
    this.points = new Float32Array(0);
    this.cap = 0;
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.boundingSphere = new Sphere(new Vector3(), 1e7);
    g.instanceCount = 0;
    this.geom = g;
    const U = env.uniforms;
    this.material = new ShaderMaterial({
      name: 'festive-steam',
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: U.uTime, uWind: U.uWind, uNight: U.uNight, uLampsOn: U.uLampsOn },
      vertexShader: /* glsl */ `
attribute vec4 iPuff; // place, phase
uniform float uTime;
uniform vec3 uWind;
varying vec2 vQ;
varying float vA;
varying float vT;
void main() {
  float t = fract(uTime * 0.21 + iPuff.w);
  float size = 0.14 + 0.62 * t;
  vec3 p = iPuff.xyz;
  p.y += 1.75 * t;
  p.xz += uWind.xz * 0.16 * t * t + 0.12 * vec2(sin(iPuff.w * 40.0 + t * 3.0), cos(iPuff.w * 57.0 + t * 2.6)) * t;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float d = max(-mv.z, 0.01);
  vA = smoothstep(0.0, 0.12, t) * pow(1.0 - t, 1.6) * (1.0 - smoothstep(${(REACH * 0.6).toFixed(1)}, ${REACH.toFixed(1)}, d)) * smoothstep(0.4, 1.4, d);
  vT = t;
  float a = iPuff.w * 20.0 + t * 0.8;
  vec2 q = vec2(position.x * cos(a) - position.y * sin(a), position.x * sin(a) + position.y * cos(a));
  mv.xy += q * size;
  vQ = position.xy;
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: /* glsl */ `
uniform float uNight;
uniform float uLampsOn;
varying vec2 vQ;
varying float vA;
varying float vT;
void main() {
  float r = length(vQ);
  float lump = 0.75 + 0.25 * sin(vQ.x * 5.0 + vT * 9.0) * sin(vQ.y * 4.0 - vT * 7.0);
  float a = vA * smoothstep(1.0, 0.15, r) * lump * 0.42;
  if (a < 0.004) discard;
  vec3 lit = vec3(0.95, 0.66, 0.4) * 0.55 * uLampsOn * (1.0 - 0.75 * vT);
  vec3 sky = vec3(0.62, 0.66, 0.7) * (1.0 - uNight) + vec3(0.035, 0.033, 0.034);
  gl_FragColor = vec4(lit + sky, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new Mesh(g, this.material);
    this.mesh.name = 'festive-steam';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  /** @param {Float32Array} points x, y, z of every counter that steams */
  set(points) {
    this.points = points;
    const need = (points.length / 3) * PUFFS;
    if (need <= this.cap) return;
    this.cap = need;
    this.attr = new InstancedBufferAttribute(new Float32Array(need * 4), 4).setUsage(DynamicDrawUsage);
    this.geom.setAttribute('iPuff', this.attr);
    this.geom._maxInstanceCount = undefined;
  }

  /** Show the counters near the camera. */
  near(cam) {
    const P = this.points;
    let n = 0;
    for (let k = 0; k < P.length; k += 3) {
      if ((P[k] - cam.x) ** 2 + (P[k + 2] - cam.z) ** 2 > (REACH + 6) ** 2) continue;
      for (let q = 0; q < PUFFS; q++) {
        const s = (k * 0.0731 + q / PUFFS + 0.031 * ((k * 5 + q * 3) % 7)) % 1;
        this.attr.setXYZW(n++, P[k] + 0.5 * Math.sin(q * 2.4 + k), P[k + 1], P[k + 2] + 0.3 * Math.cos(q * 1.9 + k), s);
      }
    }
    this.geom.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) this.attr.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geom.dispose();
    this.material.dispose();
  }
}
