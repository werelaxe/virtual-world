/**
 * Wakes on the water: whoever moves a boat leaves "puffs" behind it with `ctx.world.water.addWake`, and this
 * module paints all living puffs into one small texture around the camera every frame (one draw call, only
 * while there are any). The water shader reads it: R = extra ripples, G = foam.
 *
 * A puff widens at the rate of a Kelvin wake (half-angle 19.5 degrees: tan = 0.354 of the boat's speed), so a
 * chain of them dropped along a course draws the V with a churned core that calms down in a few seconds
 * (life.md 9.10).
 */
import {
  WebGLRenderTarget,
  Scene,
  Camera,
  Mesh,
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  BufferAttribute,
  ShaderMaterial,
  Vector4,
  LinearFilter,
  AdditiveBlending,
  Color,
} from 'three';
import { WAKE_TEXELS, wakeExtent, wakeLevel } from './wakeSpan.js';

const VERT = /* glsl */ `
attribute vec4 aPuff;   // x, z, birth, width
attribute vec2 aPuff2;  // speed, strength
uniform vec4 uRect;     // minX, minZ, 1 / extent, 1 / extent
uniform float uTime;
uniform float uLife;
varying vec2 vUv;
varying vec4 vAge;      // age / life, strength, core radius / radius, share of one ring
void main() {
  float age = uTime - aPuff.z;
  float t = age / uLife;
  float core = aPuff.w * 0.5 + 0.12 * age;
  float radius = aPuff.w * 0.5 + min(0.354 * aPuff2.x * age, 40.0) + 0.25 * age;
  if (t < 0.0 || t > 1.0) radius = 0.0;
  vUv = position.xy;
  // the rings of a chain of puffs lie over each other, the more of them the wider they are: each gives its share,
  // or a fast boat drags a grey sheet behind it instead of two arms
  vAge = vec4(t, aPuff2.y, core / max(radius, 0.01), clamp(1.6 * aPuff.w / max(radius, 0.01), 0.0, 1.0));
  vec2 p = (aPuff.xy + position.xy * radius - uRect.xy) * uRect.zw;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
varying vec2 vUv;
varying vec4 vAge;
void main() {
  float d = length(vUv);
  if (d > 1.0) discard;
  float t = vAge.x;
  float fade = (1.0 - t) * (1.0 - t);
  // churned water behind the stern: strong and short-lived
  float core = (1.0 - smoothstep(0.0, vAge.z, d)) * exp(-t * 6.5);
  // the widening edge of the V
  float ring = smoothstep(0.62, 0.88, d) * (1.0 - smoothstep(0.9, 1.0, d)) * fade * vAge.w;
  float s = vAge.y;
  gl_FragColor = vec4(s * (core * 0.6 + ring * 0.5), s * (core * 0.5 + ring * 0.09 * (1.0 - t)), 0.0, 1.0);
}
`;

export class Wakes {
  /**
   * @param {{uTime: {value: number}}} uniforms shared env uniforms
   * @param {{max?: number, life?: number}} [opts] number of puffs kept, seconds a puff lives. The covered square and
   *   its texels follow the height of the camera (wakeSpan.js)
   */
  constructor(uniforms, opts = {}) {
    this.level = 0;
    this.size = WAKE_TEXELS[0];
    this.extent = wakeExtent(0);
    this.max = opts.max || 2000;
    this.life = opts.life || 26;
    this._time = uniforms.uTime;
    /** World rectangle of the texture: minX, minZ, 1 / extent, 1 / extent. */
    this.rect = new Vector4(0, 0, 1 / this.extent, 1 / this.extent);
    this.target = null;
    this._next = 0;
    this._newest = -Infinity;
    this._count = 0;
    this._mesh = null;
    this._scene = null;
    this._camera = null;
    this._clear = new Color(0, 0, 0);
    this._prevClear = new Color();
    /** True while the texture holds something. */
    this.active = false;
  }

  get texture() {
    return this.target ? this.target.texture : null;
  }

  _create() {
    this.target = new WebGLRenderTarget(this.size, this.size, { depthBuffer: false, stencilBuffer: false });
    this.target.texture.name = 'water-wakes';
    this.target.texture.minFilter = LinearFilter;
    this.target.texture.magFilter = LinearFilter;
    this.target.texture.generateMipmaps = false;
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this._puff = new InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
    this._puff2 = new InstancedBufferAttribute(new Float32Array(this.max * 2), 2);
    // Unused slots are born long ago.
    for (let k = 0; k < this.max; k++) this._puff.array[k * 4 + 2] = -1e9;
    g.setAttribute('aPuff', this._puff);
    g.setAttribute('aPuff2', this._puff2);
    g.instanceCount = 0;
    const m = new ShaderMaterial({
      name: 'water-wakes',
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uRect: { value: this.rect }, uTime: this._time, uLife: { value: this.life } },
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    this._mesh = new Mesh(g, m);
    this._mesh.frustumCulled = false;
    this._scene = new Scene();
    this._scene.matrixWorldAutoUpdate = false;
    this._scene.add(this._mesh);
    this._camera = new Camera();
  }

  /**
   * Leave a puff. Call it for a moving boat every 2 to 4 metres of its way, at the stern.
   * @param {number} x world x @param {number} z world z
   * @param {{width?: number, speed?: number, strength?: number}} [opts] hull width in metres (3), speed in m/s
   *   (3), strength 0..1 (1)
   */
  add(x, z, opts) {
    if (!this.target) this._create();
    const k = this._next;
    this._next = (k + 1) % this.max;
    if (this._count < this.max) this._count++;
    const a = this._puff.array;
    const now = this._time.value;
    a[k * 4] = x;
    a[k * 4 + 1] = z;
    a[k * 4 + 2] = now;
    a[k * 4 + 3] = opts && opts.width > 0 ? opts.width : 3;
    this._puff2.array[k * 2] = opts && opts.speed >= 0 ? opts.speed : 3;
    this._puff2.array[k * 2 + 1] = opts && opts.strength >= 0 ? Math.min(1, opts.strength) : 1;
    this._puff.needsUpdate = true;
    this._puff2.needsUpdate = true;
    this._mesh.geometry.instanceCount = this._count;
    this._newest = now;
  }

  /**
   * Paint the texture around the camera when there is anything to paint.
   * @param {import('three').WebGLRenderer} renderer
   * @param {import('three').Vector3} camPos
   * @param {number} [waterY] height of the water surface
   * @returns {boolean} true while the texture is in use
   */
  update(renderer, camPos, waterY = -2.6) {
    if (!this.target || this._time.value - this._newest > this.life) {
      this.active = false;
      return false;
    }
    const level = wakeLevel(camPos.y - waterY, this.level);
    if (level !== this.level) {
      this.level = level;
      this.extent = wakeExtent(level);
      this.size = WAKE_TEXELS[level > 0 ? 1 : 0];
      this.target.setSize(this.size, this.size);
      this.rect.z = this.rect.w = 1 / this.extent;
    }
    const texel = this.extent / this.size;
    this.rect.x = Math.round((camPos.x - this.extent / 2) / texel) * texel;
    this.rect.y = Math.round((camPos.z - this.extent / 2) / texel) * texel;
    const prevTarget = renderer.getRenderTarget();
    const prevAuto = renderer.autoClear;
    const prevAlpha = renderer.getClearAlpha();
    renderer.getClearColor(this._prevClear);
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(this._clear, 1);
    renderer.autoClear = true;
    renderer.render(this._scene, this._camera);
    renderer.autoClear = prevAuto;
    renderer.setClearColor(this._prevClear, prevAlpha);
    renderer.setRenderTarget(prevTarget);
    this.active = true;
    return true;
  }

  dispose() {
    if (this.target) this.target.dispose();
    if (this._mesh) {
      this._mesh.geometry.dispose();
      this._mesh.material.dispose();
    }
    this.target = null;
    this._mesh = null;
  }
}
