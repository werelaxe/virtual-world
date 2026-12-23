/**
 * The waves of a boat near the player: a real Kelvin wake instead of a stain. Far off, the wakes are the soft trails
 * of wakes.js; within some sixty metres one stands above the water and sees the waves themselves, a V of short crests
 * 19.5 degrees to each side (life.md 8.4), the long ones across the course inside it, and on a canal all of them
 * coming back off the granite.
 *
 * Every boat draws a trail of nodes (`trail`, called each frame with where its bow is). Two neighbouring nodes make one
 * strip of water, and the pattern is known in closed form at any point of it: with `X` metres behind the bow and `Y`
 * metres off the course, the two waves that stand there relative to the boat run at `tan a = (-X -+ sqrt(X^2 - 8 Y^2))
 * / 4Y` to it, with the wave number `g / v^2 * (1 + tan^2 a)`. `X` is speed times age, so the waves of a boat that has
 * stopped still run on. A wall mirrors the pattern: the same formula at `2 W - Y`.
 *
 * The strips are painted into one square around the camera (one draw call, only while boats move there):
 * RG = slope of the surface along world x and z, B = foam, A = churned water.
 */
import {
  AddEquation,
  BufferAttribute,
  Camera,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  HalfFloatType,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OneFactor,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector4,
  WebGLRenderTarget,
} from 'three';

/** Seconds a wave is followed. */
const LIFE = 30;
/** Numbers of one strip: two nodes (place, course), births and speeds, hull, walls. */
const STRIDE = 20;
/** Side of the square, metres, by the height of the eye over the water; texels along it. */
const SPAN = [[0, 128], [9, 224], [24, 420]];
const TEXELS = 1024;
/** Walls farther off than this do not matter: the waves are gone before they are back. */
const OPEN = 60;

const VERT = /* glsl */ `
attribute vec4 aA;     // the older node: x, z, course
attribute vec4 aB;     // the newer one
attribute vec4 aTime;  // births, speeds
attribute vec4 aHull;  // length, beam, strength, -
attribute vec4 aWall;  // water to the left and to the right: older node, newer node
uniform vec4 uRect;
uniform float uTime;
varying vec2 vXY;
varying vec3 vAge;     // age, speed, -
varying vec2 vWall;
varying vec2 vDir;
varying vec3 vHull;
void main() {
  float n = position.x;
  vec4 node = mix(aA, aB, n);
  vec2 dir = normalize(node.zw + vec2(1e-5, 0.0));
  float age = max(uTime - mix(aTime.x, aTime.y, n), 0.0);
  float v = max(mix(aTime.z, aTime.w, n), 0.2);
  float X = age * v;
  vec2 wall = mix(aWall.xy, aWall.zw, n);
  float reach = 0.42 * X + 0.6 * aHull.y + 1.2;
  float Y = position.y * min(reach, position.y < 0.0 ? wall.x : wall.y);
  // a strip that is all too old is folded away
  if (uTime - aTime.y > ${LIFE.toFixed(1)} || uTime < aTime.x - 0.5) Y = 0.0;
  vXY = vec2(X, Y);
  vAge = vec3(age, v, 0.0);
  vWall = wall;
  vDir = dir;
  vHull = aHull.xyz;
  vec2 p = (node.xy + vec2(-dir.y, dir.x) * Y - uRect.xy) * uRect.zw;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform float uTexel;
varying vec2 vXY;
varying vec3 vAge;
varying vec2 vWall;
varying vec2 vDir;
varying vec3 vHull;

// slope along and across the course (xy) and height (z) of a wave system of amplitude 1 that starts X metres ahead
vec3 kelvin(float X, float Y, float k0, float beam) {
  if (X < 0.05) return vec3(0.0);
  float ay = max(abs(Y), 1e-3);
  float q = ay / X;
  float disc = 1.0 - 8.0 * q * q;
  float r = sqrt(max(disc, 0.0));
  float iq = 0.25 / max(q, 2e-3);
  // outside the V the waves die within a length of them
  float inside = exp(-max(q - 0.35355, 0.0) * X * k0 * 1.6);
  // on the lines of the V both waves add up to the highest crests
  float edge = 1.0 + 1.1 * exp(-max(disc, 0.0) * 5.0);
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 2; j++) {
    float T = j == 0 ? -(1.0 - r) * iq : -(1.0 + r) * iq;
    float c2 = 1.0 + T * T;
    float k = k0 * c2;
    // too short for the texels, or for a hull this broad to raise
    float w = 1.0 - smoothstep(1.1, 2.1, k * uTexel);
    w *= j == 0 ? 0.55 : exp(-max(T * T - 0.5, 0.0) * 0.55);
    if (w < 0.004) continue;
    float c = sqrt(c2);
    float ph = k0 * c * (X + ay * T);
    float s = sin(ph);
    float h = cos(ph);
    // crests sharper than troughs
    float g = -s * (1.0 + 0.5 * h) * w;
    sum += vec3(g * k0 * c, g * k0 * c * T * sign(Y), h * w);
  }
  return sum * inside * edge;
}

void main() {
  float X = vXY.x;
  float Y = vXY.y;
  float age = vAge.x;
  float v = vAge.y;
  float len = vHull.x;
  float beam = vHull.y;
  float str = vHull.z;
  if (age > ${LIFE.toFixed(1)} || X < 0.0) discard;
  float k0 = 9.81 / max(v * v, 0.16);
  // height of the first crest: 0.1 m each way at 2 m/s, never steeper than water stands
  float amp = min(0.052 * v, 0.34) * smoothstep(0.7, 1.8, v) * str * min(1.0, beam / 3.6);
  float fade = (1.0 - smoothstep(${(LIFE * 0.55).toFixed(1)}, ${LIFE.toFixed(1)}, age)) / sqrt(1.0 + X * 0.035);
  vec3 w = kelvin(X, Y, k0, beam);
  // the stern raises its own, weaker
  w += 0.6 * kelvin(X - len * 0.94, Y, k0, beam);
  // back off the walls, once and once more off the other one
  if (vWall.y < ${OPEN.toFixed(1)}) {
    w += 0.72 * kelvin(X, 2.0 * vWall.y - Y, k0, beam) * vec3(1.0, -1.0, 1.0);
    if (vWall.x < ${OPEN.toFixed(1)}) w += 0.5 * kelvin(X, 2.0 * (vWall.x + vWall.y) + Y, k0, beam);
  }
  if (vWall.x < ${OPEN.toFixed(1)}) {
    w += 0.72 * kelvin(X, -2.0 * vWall.x - Y, k0, beam) * vec3(1.0, -1.0, 1.0);
    if (vWall.y < ${OPEN.toFixed(1)}) w += 0.5 * kelvin(X, Y - 2.0 * (vWall.x + vWall.y), k0, beam);
  }
  w *= amp * fade;
  float steep = length(w.xy);
  w.xy *= min(1.0, 0.42 / max(steep, 1e-4));

  // ---- foam
  float ay = abs(Y);
  // the wash of the screw behind the stern, broad as the transom and slowly broader
  float back = X - len * 0.92;
  float since = max(back, 0.0) / max(v, 0.3);
  float half_ = beam * 0.34 + 0.13 * since;
  float core = smoothstep(-0.8, 0.6, back) * (1.0 - smoothstep(half_ * 0.45, half_ * 1.25, ay));
  float foam = core * exp(-since * 0.26) * (0.42 + 0.1 * min(v, 5.0)) * str;
  float churn = core * exp(-since * 0.1) * str;
  // the water the bow throws aside, a thin white edge along the side
  float side = 0.5 * beam * sqrt(clamp(X / (0.3 * len), 0.0, 1.0));
  float off = (ay - side) / (0.16 + 0.03 * X);
  foam += exp(-off * off) * exp(-X / (0.3 * len)) * smoothstep(1.0, 3.5, v) * str * 0.9;
  // the crests of a fast boat break
  foam += smoothstep(0.12, 0.3, w.z) * smoothstep(0.2, 0.42, steep) * smoothstep(3.0, 6.0, v) * 0.5;
  // and a wave slaps the granite
  float gap = min(vWall.y - Y, vWall.x + Y);
  foam += smoothstep(0.7, 0.05, gap) * smoothstep(0.02, 0.12, w.z) * 0.55;

  vec2 d = normalize(vDir + vec2(1e-5, 0.0));
  vec2 slope = -d * w.x + vec2(-d.y, d.x) * w.y;
  gl_FragColor = vec4(slope, foam, churn);
}
`;

/** Index of the square for an eye `h` metres over the water; it is left only when the eye is well below its height. */
export function kelvinLevel(h, was = 0) {
  let k = 0;
  while (k + 1 < SPAN.length && h > SPAN[k + 1][0] * (k + 1 <= was ? 0.8 : 1)) k++;
  return k;
}

/** Metres around the camera within which a boat should lay its trail, for an eye `h` metres over the water. */
export const kelvinReach = (h) => (SPAN[kelvinLevel(h)][1] / 2) * 1.5;

export class Kelvin {
  /**
   * @param {{uTime: {value: number}}} uniforms shared env uniforms
   * @param {{max?: number, bank?: (x: number, z: number) => number}} [opts] strips kept; distance to the nearest bank
   *   at a point, metres, positive on water (none: open water)
   */
  constructor(uniforms, opts = {}) {
    this.max = opts.max || 1600;
    this.bank = opts.bank || null;
    this.level = 0;
    this.extent = SPAN[0][1];
    /** World rectangle of the texture: minX, minZ, 1 / extent, 1 / extent. */
    this.rect = new Vector4(0, 0, 1 / this.extent, 1 / this.extent);
    this.target = null;
    /** True while the texture holds something. */
    this.active = false;
    this._time = uniforms.uTime;
    this._next = 0;
    this._count = 0;
    this._newest = -Infinity;
    /** The open end of every trail: `{ k, x, z, at, seen }` by the id of the boat. */
    this._trails = new Map();
    this._clear = new Color(0, 0, 0);
    this._prevClear = new Color();
    this.data = new Float32Array(this.max * STRIDE);
    for (let k = 0; k < this.max; k++) this.data[k * STRIDE + 8] = this.data[k * STRIDE + 9] = -1e6;
  }

  get texture() {
    return this.target ? this.target.texture : null;
  }

  _create() {
    this.target = new WebGLRenderTarget(TEXELS, TEXELS, {
      depthBuffer: false,
      stencilBuffer: false,
      type: HalfFloatType,
      format: RGBAFormat,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      generateMipmaps: true,
      anisotropy: 4,
    });
    this.target.texture.name = 'water-kelvin';
    const g = new InstancedBufferGeometry();
    // two quads, one on either side of the course, so that the V is not cut across by a diagonal
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3));
    g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]);
    const ib = (this._buffer = new InstancedInterleavedBuffer(this.data, STRIDE, 1));
    ib.setUsage(DynamicDrawUsage);
    ['aA', 'aB', 'aTime', 'aHull', 'aWall'].forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(ib, 4, i * 4)));
    g.instanceCount = 0;
    const m = new ShaderMaterial({
      name: 'water-kelvin',
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uRect: { value: this.rect }, uTime: this._time, uTexel: { value: this.extent / TEXELS } },
      depthTest: false,
      depthWrite: false,
      side: 2,
      transparent: true,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneFactor,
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
   * Water from a node to the wall on one side, metres (`s` = 1 the right one). The map of the banks has the decks of the
   * bridges as land: under one, and close to it, the walls are where they were before (`was`).
   */
  _wall(x, z, dx, dz, s, was) {
    if (!this.bank) return OPEN * 4;
    let d = 0;
    for (let k = 0; k < 16 && d < OPEN; k++) {
      const c = this.bank(x - dz * s * d, z + dx * s * d);
      if (c < 0.4) return d < 2 ? was : Math.max(1, d + c);
      d += Math.max(0.7, c * 0.95);
    }
    return d < OPEN ? was : OPEN * 4;
  }

  _strip(x0, z0, dx0, dz0, t0, v0, l0, r0) {
    const k = this._next;
    this._next = (k + 1) % this.max;
    if (this._count < this.max) this._count++;
    const a = this.data;
    const o = k * STRIDE;
    a[o] = x0;
    a[o + 1] = z0;
    a[o + 2] = dx0;
    a[o + 3] = dz0;
    a[o + 8] = t0;
    a[o + 10] = v0;
    a[o + 16] = l0;
    a[o + 17] = r0;
    return o;
  }

  _head(o, x, z, dx, dz, t, v, l, r, b) {
    const a = this.data;
    a[o + 4] = x;
    a[o + 5] = z;
    a[o + 6] = dx;
    a[o + 7] = dz;
    a[o + 9] = t;
    a[o + 11] = v;
    a[o + 12] = b.length;
    a[o + 13] = b.beam;
    a[o + 14] = b.strength;
    a[o + 18] = l;
    a[o + 19] = r;
  }

  /**
   * Where the bow of a boat is now. Call it every frame while the boat is within `kelvinReach` of the camera.
   * @param {number|string} id of the boat @param {number} x @param {number} z the bow at the waterline
   * @param {number} dx @param {number} dz the way it moves, a unit vector
   * @param {{length: number, beam: number, speed: number, strength: number, behind?: (d: number, out: {x: number,
   *   z: number}) => boolean}} b `behind` gives the point of its way `d` metres back: with it a boat that has just come
   *   into sight has its waves behind it already
   */
  trail(id, x, z, dx, dz, b) {
    if (!this.target) this._create();
    const now = this._time.value;
    let T = this._trails.get(id);
    if (T && (now < T.seen || now - T.seen > 1.5)) T = null;
    if (!T) {
      T = { o: -1, x, z, seen: now, l: 0, r: 0 };
      this._trails.set(id, T);
      T.l = this._wall(x, z, dx, dz, -1, OPEN * 4);
      T.r = this._wall(x, z, dx, dz, 1, OPEN * 4);
      if (b.behind && b.speed > 0.6) this._past(T, x, z, dx, dz, b, now);
      T.o = this._strip(x, z, dx, dz, now, b.speed, T.l, T.r);
      T.x = x;
      T.z = z;
      this._head(T.o, x, z, dx, dz, now, b.speed, T.l, T.r, b);
    }
    T.seen = now;
    const gone = Math.hypot(x - T.x, z - T.z);
    this._head(T.o, x, z, dx, dz, now, b.speed, T.l, T.r, b);
    if (gone > Math.max(1.8, Math.min(6, b.speed * 0.8))) {
      const l = (T.l = this._wall(x, z, dx, dz, -1, T.l));
      const r = (T.r = this._wall(x, z, dx, dz, 1, T.r));
      this._head(T.o, x, z, dx, dz, now, b.speed, l, r, b);
      T.o = this._strip(x, z, dx, dz, now, b.speed, l, r);
      this._head(T.o, x, z, dx, dz, now, b.speed, l, r, b);
      T.x = x;
      T.z = z;
    }
    this._newest = now;
    this._dirty = true;
  }

  /** The way a boat has come before anybody looked. */
  _past(T, x, z, dx, dz, b, now) {
    const step = Math.max(3, b.speed * 1.2);
    const far = Math.min(b.speed * LIFE * 0.9, 26 * step);
    let x1 = x;
    let z1 = z;
    let dx1 = dx;
    let dz1 = dz;
    let l1 = T.l;
    let r1 = T.r;
    for (let d = step; d < far; d += step) {
      if (!b.behind(d, _p)) break;
      const l = Math.hypot(x1 - _p.x, z1 - _p.z);
      if (l < 0.3) break;
      const ux = (x1 - _p.x) / l;
      const uz = (z1 - _p.z) / l;
      const wl = this._wall(_p.x, _p.z, ux, uz, -1, l1);
      const wr = this._wall(_p.x, _p.z, ux, uz, 1, r1);
      const o = this._strip(_p.x, _p.z, ux, uz, now - d / b.speed, b.speed, wl, wr);
      this._head(o, x1, z1, dx1, dz1, now - (d - step) / b.speed, b.speed, l1, r1, b);
      x1 = _p.x;
      z1 = _p.z;
      dx1 = ux;
      dz1 = uz;
      l1 = wl;
      r1 = wr;
    }
  }

  /**
   * Paint the square around the camera when there is anything to paint.
   * @param {import('three').WebGLRenderer} renderer @param {import('three').Camera} camera
   * @param {number} waterY height of the water surface
   * @returns {boolean} true while the texture is in use
   */
  update(renderer, camera, waterY) {
    const now = this._time.value;
    if (!this.target || now - this._newest > LIFE) {
      this.active = false;
      if (this._trails.size) this._trails.clear();
      return false;
    }
    if (this._trails.size > 40) for (const [id, T] of this._trails) if (now - T.seen > 2) this._trails.delete(id);
    const eye = camera.position;
    this.level = kelvinLevel(eye.y - waterY, this.level);
    this.extent = SPAN[this.level][1];
    this.rect.z = this.rect.w = 1 / this.extent;
    const texel = this.extent / TEXELS;
    this._mesh.material.uniforms.uTexel.value = texel;
    // most of the square lies ahead of the eye
    const e = camera.matrixWorld.elements;
    const fl = Math.hypot(e[8], e[10]) || 1;
    const ahead = this.extent * 0.3;
    this.rect.x = Math.round((eye.x - (e[8] / fl) * ahead - this.extent / 2) / texel) * texel;
    this.rect.y = Math.round((eye.z - (e[10] / fl) * ahead - this.extent / 2) / texel) * texel;
    if (this._dirty) {
      this._buffer.needsUpdate = true;
      this._dirty = false;
    }
    this._mesh.geometry.instanceCount = this._count;
    const prevTarget = renderer.getRenderTarget();
    const prevAuto = renderer.autoClear;
    const prevAlpha = renderer.getClearAlpha();
    renderer.getClearColor(this._prevClear);
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(this._clear, 0);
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
    this._trails.clear();
  }
}

const _p = { x: 0, z: 0 };
