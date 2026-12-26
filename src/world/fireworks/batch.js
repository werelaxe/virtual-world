/**
 * Fireworks on the GPU: every star of every shell in one instanced draw, the smoke in another.
 *
 * A star is a ribbon of `SEG` pieces along the last fractions of a second of its way. Nothing is simulated: where a star
 * is at any moment is a formula of its number, the shell's age and the shell's kind (show.js `travel`), so a picture of
 * a given second is always the same. Up to `SHELLS` shells burn at once, five vec4 of uniforms each. On its way up a
 * shell is one more ribbon, the comet; at the burst one star swells to a white flash.
 *
 * The smoke of a burst stays where it opened, spreads and drifts with the wind; the shells that burst later light it
 * from inside (`uLit`). Both are additive or half-transparent, write no depth and fade with the fog.
 */
import {
  InstancedBufferGeometry,
  BufferAttribute,
  InstancedBufferAttribute,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3,
  Vector4,
  AdditiveBlending,
  DynamicDrawUsage,
} from 'three';
import { KIND, KINDS, SPLIT, COLOURS } from './show.js';

/** Shells that may burn or rise at once. */
export const SHELLS = 30;
/** Stars of one shell on the best quality; a multiple of four (a star of a crossette breaks into four). */
export const STARS = 200;
const SEG = 5;
const PUFFS = 132;
/** Puffs of smoke a burst leaves. */
export const PUFFS_PER = 4;
const PUFF_LIFE = 46;
const LIT = 6;

const FOG = /* glsl */ `
uniform float uFogDensity;
float fwClear(float d) { float f = d * uFogDensity; return exp(-f * f); }
`;

const STAR_VERTEX = /* glsl */ `
#define PER 5
uniform vec4 uS[${SHELLS * 5}];
uniform float uStars;
uniform float uPx;
uniform vec4 uKind[${KINDS.length}]; // k, tail, 0, 0
attribute vec2 aAt; // 0 the head .. 1 the end of the tail; the side
varying vec2 vQ;
varying float vTail;
varying vec3 vC;
${FOG}
float h1(float x) { x = fract(x * 0.1031); x *= x + 33.33; x *= x + x; return fract(x); }
vec3 ball(float q, float n) {
  float y = 1.0 - 2.0 * (q + 0.5) / n;
  float a = q * 2.3999632;
  float r = sqrt(max(0.0, 1.0 - y * y));
  return vec3(r * cos(a), y, r * sin(a));
}
vec4 A, B, C, D, E;
float kind, k, q, rnd, group;
vec3 dir, dir2;

/** Where the star is, from the burst, t seconds after it. */
vec3 at(float t) {
  float e = 1.0 - exp(-k * t);
  vec3 p = dir * (D.x * e);
  p.y -= 9.8 / k * (t - e / k);
  if (kind == ${KIND.CROSSETTE}.0 && t > ${SPLIT.toFixed(2)}) p += dir2 * (D.x * 0.42 * (1.0 - exp(-2.2 * (t - ${SPLIT.toFixed(2)}))));
  return p;
}
/** On the way up: from the mortar to the burst, u 0..1. */
vec3 climb(float u) {
  float up = u * (1.65 - 0.65 * u);
  return vec3(E.y * (1.0 - u), -E.w * (1.0 - up), 0.0);
}

void main() {
  int id = gl_InstanceID;
  int per = int(uStars);
  int s = id / per;
  q = float(id - s * per);
  A = uS[s * PER]; B = uS[s * PER + 1]; C = uS[s * PER + 2]; D = uS[s * PER + 3]; E = uS[s * PER + 4];
  float age = A.w;
  float seed = B.w;
  kind = C.w;
  vec4 K = uKind[int(kind + 0.5)];
  k = K.x;
  float tail = K.y;
  float n = uStars;
  rnd = h1(q * 1.37 + seed * 211.0 + 3.0);
  float rnd2 = h1(q * 2.11 + seed * 97.0 + 41.0);
  float bright = 1.0;
  float wide = 0.55;       // metres, half the width of a star with its glow
  float life = D.y;
  vec3 col = B.rgb;
  dir2 = vec3(0.0);

  /* ---- which way this star flies */
  dir = ball(q, n);
  group = 0.0;
  if (kind == ${KIND.CROSSETTE}.0) {
    float parents = floor(n * 0.25);
    float p = floor(q * 0.25);
    float c = q - p * 4.0;
    dir = ball(p, parents);
    vec3 side = normalize(cross(dir, abs(dir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 other = cross(dir, side);
    dir2 = c < 0.5 ? side : c < 1.5 ? -side : c < 2.5 ? other : -other;
    rnd = h1(p * 1.7 + seed * 131.0);
    // until it breaks there is one star, not four
    if (c > 0.5 && age < ${SPLIT.toFixed(2)}) bright = 0.0;
    wide = 0.7;
  } else if (kind == ${KIND.PALM}.0) {
    // nine thick fronds, a few stars one behind another in each
    float f = mod(q, 9.0);
    float along = floor(q / 9.0) / floor(n / 9.0);
    float a = f * 0.698 + seed * 6.0;
    float up = 0.15 + 0.6 * h1(f + seed * 17.0);
    dir = normalize(vec3(cos(a), up, sin(a))) * (0.34 + 0.7 * along) + 0.05 * (vec3(rnd, rnd2, h1(q + 9.0)) - 0.5);
    wide = 0.75;
    bright = 0.4 + 0.5 * along;
  } else if (kind == ${KIND.RING}.0) {
    if (mod(q, 5.0) < 2.5) {
      float a = (floor(q / 5.0) * 3.0 + mod(q, 5.0)) * 6.2831853 / (0.6 * n) + rnd * 0.05;
      dir = vec3(cos(a), 0.0, sin(a));
      group = 1.0;
    } else dir *= 0.46;
  } else if (kind == ${KIND.MINE}.0) {
    // a fan of fire from the ground
    float a = rnd * 6.2831853;
    float lean = 0.42 * sqrt(rnd2);
    dir = vec3(sin(lean) * cos(a), cos(lean), sin(lean) * sin(a)) * (0.72 + 0.5 * h1(q + 5.0));
  } else if (kind == ${KIND.PEONY}.0 && mod(q, 4.0) < 0.5) {
    dir *= 0.5; // the heart
    group = 1.0;
  }
  if (kind != ${KIND.MINE}.0 && kind != ${KIND.PALM}.0) {
    // no two shells lie the same way
    float t1 = seed * 6.2831853, t2 = seed * 41.0;
    float c1 = cos(t1), s1 = sin(t1), c2 = cos(t2) * 0.9, s2 = sqrt(max(0.0, 1.0 - c2 * c2));
    mat3 R = mat3(c1, 0.0, -s1, 0.0, 1.0, 0.0, s1, 0.0, c1) * mat3(1.0, 0.0, 0.0, 0.0, c2, s2, 0.0, -s2, c2);
    dir = R * dir;
    dir2 = R * dir2;
    dir *= 0.95 + 0.09 * rnd2;
  }

  /* ---- when, how bright and of what colour */
  float u = clamp(aAt.x, 0.0, 1.0);
  float t = age;
  bool rising = age < 0.0;
  bool flash = false;
  vec3 p0, p1;
  if (rising) {
    float done = 1.0 + age / max(E.x, 0.1);
    bool gold = kind == ${KIND.WILLOW}.0 || kind == ${KIND.PALM}.0 || kind == ${KIND.BROCADE}.0;
    tail = gold ? 0.16 : 0.07;
    if (q > 0.5 || done < 0.0) bright = 0.0;
    // the comet dies away towards the top; a shell without a golden stem is hardly seen
    bright *= (gold ? 0.9 : 0.3) * (1.0 - 0.6 * done);
    col = vec3(1.0, 0.56, 0.2);
    float a = max(0.0, done - u * tail);
    p0 = climb(a);
    p1 = climb(max(0.0, a - 0.01));
    wide = 0.5;
  } else {
    if (q < 0.5 && age < 0.22 && kind != ${KIND.MINE}.0) flash = true;
    float dies = life * (0.86 + 0.14 * rnd);
    float a = max(0.0, age - u * tail * min(1.0, 0.4 + age * 0.5));
    p0 = at(a);
    p1 = at(max(0.0, a - 0.03));
    float x = age / max(dies, 0.1);
    // the colour changes at about half its life, all at once
    float turn = smoothstep(0.44, 0.5, x + 0.05 * (rnd - 0.5));
    col = group > 0.5 ? C.rgb : mix(B.rgb, C.rgb, turn);
    bright *= x < 1.0 ? 1.0 - 0.45 * x * x : 0.0;
    if (kind == ${KIND.WILLOW}.0 || kind == ${KIND.BROCADE}.0) {
      // charcoal burns red in the end, and glitters
      bright *= (1.0 - 0.75 * x) * (0.7 + 0.6 * h1(floor(age * 14.0) + q));
      col = mix(col, vec3(1.0, 0.3, 0.06), smoothstep(0.35, 1.0, x));
      if (kind == ${KIND.BROCADE}.0 && x > 0.62) {
        float on = step(0.72, h1(floor(age * 17.0 + rnd * 8.0) + q * 3.0));
        col = mix(col, vec3(1.0, 0.95, 0.85), on);
        bright = mix(bright, 2.0 * (1.0 - smoothstep(0.9, 1.0, x)), on * (1.0 - step(0.01, u)));
      }
    } else if (kind == ${KIND.STROBE}.0) {
      bright *= step(0.5, fract(age * (4.2 + 2.0 * rnd) + rnd2)) * 1.6;
      if (age < 0.25) bright = 0.6;
    }
    // a star is white-hot when it lights
    col = mix(col, vec3(1.0, 0.95, 0.88), 0.7 * (1.0 - smoothstep(0.0, 0.25, age)));
  }

  vec3 world = A.xyz + p0;
  vec4 v0 = viewMatrix * vec4(world, 1.0);
  vec4 v1 = viewMatrix * vec4(A.xyz + p1, 1.0);
  float depth = max(-v0.z, 0.1);
  float mpp = 2.0 * depth / (projectionMatrix[1][1] * uPx); // metres per pixel there
  vec2 along = v0.xy - v1.xy;
  float l = length(along);
  along = l > 1e-4 ? along / l : vec2(0.0, 1.0);
  vec2 across = vec2(-along.y, along.x);
  // never thinner than the eye sees it; what is widened gives its light over the greater width
  float w = max(wide, 1.2 * mpp);
  float keep = min(1.0, 0.35 + 0.65 * wide / w);
  if (flash) {
    w = 26.0 * (0.4 + age * 6.0);
    v0 = viewMatrix * vec4(A.xyz, 1.0);
    along = vec2(0.0, 1.0);
    across = vec2(1.0, 0.0);
    col = vec3(1.0, 0.93, 0.82);
    bright = 0.55 * (1.0 - age / 0.22);
    keep = 1.0;
    vTail = 0.0;
    vQ = vec2(aAt.y, aAt.x < 0.5 ? -1.0 : 1.0);
    v0.xy += across * (aAt.y * w) - along * (vQ.y * w);
  } else {
    float cap = aAt.x < 0.0 ? 1.0 : aAt.x > 1.0 ? -1.0 : 0.0;
    // a star that hardly moves is a round dot, without a tail
    vTail = u * (rising ? 1.0 : smoothstep(1.0, 5.0, length(p0 - p1) / 0.03 * tail / w));
    vQ = vec2(aAt.y, -abs(cap));
    v0.xy += across * (aAt.y * w) + along * (cap * w);
  }
  vC = col * (bright * keep * fwClear(depth) * E.z);
  gl_Position = projectionMatrix * v0;
  if (bright <= 0.001 || -v0.z < 0.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
}
`;

const STAR_FRAGMENT = /* glsl */ `
varying vec2 vQ;
varying float vTail;
varying vec3 vC;
void main() {
  float d2 = dot(vQ, vQ);
  float core = exp(-d2 * 7.0);
  float a = (core + 0.12 * max(0.0, 1.0 - d2)) * (1.0 - vTail) * (1.0 - 0.72 * vTail);
  // the middle of a star is too bright for its colour
  vec3 c = vC * a + vec3(max(vC.r, max(vC.g, vC.b))) * (0.1 * core * core * (1.0 - smoothstep(0.0, 0.25, vTail)));
  gl_FragColor = vec4(min(c, vec3(60.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SMOKE_VERTEX = /* glsl */ `
attribute vec4 iPuff;  // place, the second it was born
attribute vec4 iPuff2; // size at first and at last, seed, how thick
uniform float uNow;
uniform vec3 uDrift;
uniform vec4 uLit[${LIT}];  // place, reach
uniform vec3 uLitC[${LIT}];
uniform vec3 uFogColor;
uniform float uSmoke;
varying vec2 vQ;
varying vec4 vC;
varying float vSeed;
${FOG}
void main() {
  float age = uNow - iPuff.w;
  float u = clamp(age / ${PUFF_LIFE.toFixed(1)}, 0.0, 1.0);
  float size = mix(iPuff2.x, iPuff2.y, 1.0 - (1.0 - u) * (1.0 - u));
  vec3 p = iPuff.xyz + uDrift * age;
  p.y -= 5.0 * u;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float a = iPuff2.z * 40.0 + age * 0.03 * (iPuff2.z - 0.5);
  vec2 q = vec2(position.x * cos(a) - position.y * sin(a), position.x * sin(a) + position.y * cos(a));
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 corner = p + (right * q.x + up * q.y) * (size * 0.7);
  vec3 lit = vec3(0.0);
  for (int i = 0; i < ${LIT}; i++) {
    vec3 d = uLit[i].xyz - corner;
    lit += uLitC[i] / (1.0 + dot(d, d) / max(uLit[i].w * uLit[i].w, 1.0));
  }
  float depth = max(-mv.z, 0.1);
  float clear = fwClear(depth);
  mv.xy += q * size;
  vQ = position.xy;
  vSeed = iPuff2.z;
  float alpha = age < 0.0 ? 0.0 : iPuff2.w * smoothstep(0.0, 0.5, age) * (1.0 - u) * (1.0 - 0.5 * u) * uSmoke * clear * smoothstep(10.0, 60.0, depth);
  vC = vec4(uFogColor * 0.9 + lit, alpha);
  gl_Position = projectionMatrix * mv;
  if (alpha < 0.003) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
}
`;

const SMOKE_FRAGMENT = /* glsl */ `
varying vec2 vQ;
varying vec4 vC;
varying float vSeed;
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(1.0, 57.0)), dot(i, vec2(1.0, 57.0)) + 1.0, dot(i, vec2(1.0, 57.0)) + 57.0, dot(i, vec2(1.0, 57.0)) + 58.0)) * 437.585);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
void main() {
  float r = length(vQ);
  if (r >= 1.0) discard;
  vec2 p = vQ * 2.1 + vSeed * 31.0;
  float n = 0.6 * n2(p) + 0.4 * n2(p * 2.3 + 7.0);
  float a = vC.a * smoothstep(0.98, 0.1, r + 0.55 * (n - 0.45)) * (0.55 + 0.9 * n);
  if (a < 0.003) discard;
  gl_FragColor = vec4(vC.rgb * (0.7 + 0.6 * n), min(a, 0.9));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const BIG = new Sphere(new Vector3(), 1e7);

export class FireworksBatch {
  /** @param {Object} env `ctx.env` */
  constructor(env) {
    const U = env.uniforms;
    /** Shells that are drawn. */
    this.count = 0;
    this.stars = STARS;

    /* ---- stars */
    const rows = SEG + 3; // a cap before the head and one after the tail
    const at = new Float32Array(rows * 4);
    const idx = [];
    for (let r = 0; r < rows; r++) {
      const u = r === 0 ? -0.001 : r === rows - 1 ? 1.001 : (r - 1) / SEG;
      at.set([u, -1, u, 1], r * 4);
      if (r + 1 < rows) idx.push(r * 2, r * 2 + 1, r * 2 + 2, r * 2 + 1, r * 2 + 3, r * 2 + 2);
    }
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(rows * 2 * 3), 3));
    g.setAttribute('aAt', new BufferAttribute(at, 2));
    g.setIndex(idx);
    g.boundingSphere = BIG;
    g.instanceCount = 0;
    this.trianglesPer = idx.length / 3;
    this.uS = Array.from({ length: SHELLS * 5 }, () => new Vector4());
    this.starMaterial = new ShaderMaterial({
      name: 'fireworks-stars',
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: 2,
      uniforms: {
        uS: { value: this.uS },
        uKind: { value: KINDS.map((k) => new Vector4(k.k, k.trail, 0, 0)) },
        uStars: { value: STARS },
        uPx: { value: 800 },
        uFogDensity: U.uFogDensity,
      },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
    });
    this.starMesh = new Mesh(g, this.starMaterial);

    /* ---- smoke */
    const s = new InstancedBufferGeometry();
    s.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    s.setIndex([0, 1, 2, 0, 2, 3]);
    s.boundingSphere = BIG;
    this.puffA = new InstancedBufferAttribute(new Float32Array(PUFFS * 4).fill(-1e6), 4).setUsage(DynamicDrawUsage);
    this.puffB = new InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4).setUsage(DynamicDrawUsage);
    s.setAttribute('iPuff', this.puffA);
    s.setAttribute('iPuff2', this.puffB);
    s.instanceCount = PUFFS;
    this._puff = 0;
    this._lastPuff = -Infinity;
    this.lit = Array.from({ length: LIT }, () => new Vector4(0, 0, 0, 1));
    this.litC = Array.from({ length: LIT }, () => new Vector3());
    this.drift = new Vector3();
    this.smokeMaterial = new ShaderMaterial({
      name: 'fireworks-smoke',
      transparent: true,
      depthWrite: false,
      uniforms: {
        uNow: { value: 0 },
        uDrift: { value: this.drift },
        uLit: { value: this.lit },
        uLitC: { value: this.litC },
        uSmoke: { value: 1 },
        uFogColor: U.uFogColor,
        uFogDensity: U.uFogDensity,
      },
      vertexShader: SMOKE_VERTEX,
      fragmentShader: SMOKE_FRAGMENT,
    });
    this.smokeMesh = new Mesh(s, this.smokeMaterial);
    [this.smokeMesh, this.starMesh].forEach((m, i) => {
      m.name = m.material.name;
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = false;
      m.renderOrder = 7 + i;
      m.visible = false;
    });
  }

  /** @param {number} share 0..1 of the stars of a shell */
  setStars(share) {
    this.stars = Math.max(40, Math.round((STARS * share) / 4) * 4);
    this.starMaterial.uniforms.uStars.value = this.stars;
  }

  begin() {
    this.count = 0;
  }

  /**
   * One shell of this frame.
   * @param {import('./show.js').Shell} s @param {number} x @param {number} y @param {number} z where it bursts, world
   * @param {number} age seconds after the burst, negative on the way up @param {number} glow how bright its stars are
   */
  add(s, x, y, z, age, glow) {
    if (this.count >= SHELLS) return;
    const o = this.count++ * 5;
    const a = COLOURS[s.a];
    const b = COLOURS[s.b];
    this.uS[o].set(x, y, z, age);
    this.uS[o + 1].set(a[0], a[1], a[2], s.seed);
    this.uS[o + 2].set(b[0], b[1], b[2], s.kind);
    this.uS[o + 3].set(s.R, s.life, 0, 0);
    this.uS[o + 4].set(s.rise, -s.dx, glow, s.h);
  }

  /** The smoke of a burst: a few puffs within its ball. `born` in the clock of `end`. */
  smoke(s, x, y, z, born, random) {
    const A = this.puffA.array;
    const B = this.puffB.array;
    const R = s.R;
    for (let i = 0; i < PUFFS_PER; i++) {
      const o = this._puff * 4;
      this._puff = (this._puff + 1) % PUFFS;
      const a = (i + random(s.seed, i)) * 2.4;
      const r = i ? R * (0.3 + 0.4 * random(s.seed, i, 1)) : 0;
      A[o] = x + Math.cos(a) * r;
      A[o + 1] = Math.max(12, y + (random(s.seed, i, 2) - 0.5) * R * 0.9);
      A[o + 2] = z + Math.sin(a) * r;
      A[o + 3] = born;
      B[o] = R * 0.32;
      B[o + 1] = R * (0.85 + 0.5 * random(s.seed, i, 3));
      B[o + 2] = random(s.seed, i, 4);
      B[o + 3] = 0.2 + 0.1 * random(s.seed, i, 5);
    }
    this._lastPuff = Math.max(this._lastPuff, born);
    this.puffA.needsUpdate = this.puffB.needsUpdate = true;
  }

  clearSmoke() {
    this.puffA.array.fill(-1e6);
    this.puffA.needsUpdate = true;
    this._lastPuff = -Infinity;
  }

  /** @param {number} now the clock of the smoke @param {number} height of the picture in pixels */
  end(now, height) {
    this.starMesh.geometry.instanceCount = this.count * this.stars;
    this.starMesh.visible = this.count > 0;
    this.starMaterial.uniforms.uPx.value = Math.max(200, height);
    this.smokeMaterial.uniforms.uNow.value = now;
    this.smokeMesh.visible = this.smokeMaterial.uniforms.uSmoke.value > 0 && now - this._lastPuff < PUFF_LIFE;
  }

  dispose() {
    for (const m of [this.starMesh, this.smokeMesh]) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
