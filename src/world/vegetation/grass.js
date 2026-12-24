/**
 * Grass around the player: instanced tufts of blades on the lawns within the grass distance, and flowers in the
 * beds in season (street.md §11.5, §10.11).
 *
 * Two instanced meshes (a dense ring near the feet, a sparser one out to the grass distance) whose instances
 * sit on a fixed grid that wraps around the camera (a torus): every tuft keeps its place in the world while the
 * player walks, and the ones that wrap over do so at the edge, where they have shrunk into the ground.
 *
 * Where grass grows comes from a lawn mask around the camera, painted on a canvas from the lawn polygons of the
 * loaded tiles (classify.js `lawns`, minus the buildings that stand on them) and repainted when the player has
 * walked away from its centre:
 *   R grass (0 none), G length class (0 mown, ~0.6 rough, 1 wild), B flower bed.
 * The vertex shader reads the mask, so tufts off the lawn collapse to nothing.
 */
import {
  BufferAttribute,
  CanvasTexture,
  DynamicDrawUsage,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  Sphere,
  Vector3,
  Vector4,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { Rng } from '../../core/rng.js';
import { LAWN } from './classify.js';
import { lawnColor, bedFlowers } from './species.js';

const MASK_PX = 512;

/**
 * A tuft: `blades` blades of three triangles each, on a disc of radius `spread`; canonical height 1.
 * @param {number} blades
 * @param {number} spread metres
 * @param {number} seed
 * @param {number} [wide] share of the full width of a blade (2.4-5.2 cm at 1: a few strands in one)
 * @returns {{position: Float32Array, normal: Float32Array, blade: Float32Array, index: Uint16Array, triangles: number}}
 */
export function tuftGeometry(blades, spread, seed, wide = 1) {
  const r = new Rng(seed);
  const pos = [];
  const nrm = [];
  const bl = [];
  const idx = [];
  for (let b = 0; b < blades; b++) {
    const a = r.next() * Math.PI * 2;
    const d = Math.sqrt(r.next()) * spread;
    const cx = Math.cos(a) * d;
    const cz = Math.sin(a) * d;
    const face = r.next() * Math.PI;
    const w = (0.012 + r.next() * 0.014) * wide;
    const lean = 0.15 + r.next() * 0.35;
    const la = a + (r.next() - 0.5) * 1.2;
    const lx = Math.cos(la) * lean;
    const lz = Math.sin(la) * lean;
    const hgt = 0.65 + r.next() * 0.35;
    const fx = Math.cos(face);
    const fz = Math.sin(face);
    const phase = r.next();
    const v0 = pos.length / 3;
    // base pair, middle pair, tip
    const rows = [
      [0, w],
      [0.5, w * 0.7],
    ];
    for (const [t, ww] of rows) {
      for (const s of [-1, 1]) {
        pos.push(cx + fx * ww * s, t * hgt, cz + fz * ww * s);
        nrm.push(0, 1, 0);
        bl.push(lx * hgt, lz * hgt, phase, t);
      }
    }
    pos.push(cx, hgt, cz);
    nrm.push(0, 1, 0);
    bl.push(lx * hgt, lz * hgt, phase, 1);
    idx.push(v0, v0 + 1, v0 + 3, v0, v0 + 3, v0 + 2, v0 + 2, v0 + 3, v0 + 4);
  }
  return {
    position: Float32Array.from(pos),
    normal: Float32Array.from(nrm),
    blade: Float32Array.from(bl),
    index: Uint16Array.from(idx),
    triangles: idx.length / 3,
  };
}

/**
 * Instances of one ring: a jittered grid of spacing `step` over a square of side `size`.
 * @returns {Float32Array} x, z (0..size), seed, seed2 per instance
 */
export function ringInstances(size, step, seed) {
  const n = Math.max(1, Math.floor(size / step));
  const s = size / n;
  const r = new Rng(seed);
  const out = new Float32Array(n * n * 4);
  let o = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      out[o++] = (i + 0.15 + 0.7 * r.next()) * s;
      out[o++] = (j + 0.15 + 0.7 * r.next()) * s;
      out[o++] = r.next();
      out[o++] = r.next();
    }
  }
  return out;
}

const VERT = /* glsl */ `
attribute vec4 aBlade;
attribute vec4 iGrass;
uniform vec4 uGrassRing; // wrap size, radius where it has thinned out, inner fade start, 1 inner / 0 outer
uniform vec4 uGrassCam; // camera x, z, ground y, grass density
uniform vec4 uGrassMask; // x0, z0, size, -
uniform sampler2D uGrassMaskTex;
uniform vec4 uGrassSeason; // flowers in the beds, tulips, winter (flattened, brown), snow
uniform vec3 uWind;
uniform float uTime;
varying vec4 vGrass; // height along the blade, length class, bed, seed
varying vec2 vGrassW;
void grassPlace(inout vec3 p, inout vec3 n) {
  float W = uGrassRing.x;
  vec2 off = mod(iGrass.xy - uGrassCam.xy + 0.5 * W, W) - 0.5 * W;
  vec2 wp = uGrassCam.xy + off;
  float d = length(off);
  float R = uGrassRing.y;
  // thin out towards the edge of the ring (and the inner ring towards its own edge)
  float keep = 1.0 - smoothstep(uGrassRing.z, R, d);
  vec2 muv = (wp - uGrassMask.xy) / uGrassMask.z;
  vec4 m = texture2D(uGrassMaskTex, muv);
  float inside = step(0.0, muv.x) * step(muv.x, 1.0) * step(0.0, muv.y) * step(muv.y, 1.0);
  float lawn = m.r * inside;
  float bed = m.b * inside * (1.0 - uGrassSeason.z); // beds are dug over and empty in winter
  float present = max(lawn, bed);
  float dens = uGrassCam.w;
  float snow = uGrassSeason.w;
  vGrass = vec4(aBlade.w, m.g, bed, iGrass.z);
  vGrassW = wp;
  if (iGrass.w > keep || iGrass.z > present * min(1.0, dens) || iGrass.z < snow * 2.0 - 0.15 || d > R) {
    p = vec3(wp.x, -100.0, wp.y);
    return;
  }
  // length: mown 5-9 cm (street.md §11.5), rough up to 20, wild up to 40; in beds stems of flowers
  float len = mix(0.065, 0.17, smoothstep(0.1, 0.65, m.g)) + 0.2 * smoothstep(0.7, 1.0, m.g);
  len *= 0.7 + 0.6 * fract(iGrass.z * 13.7);
  if (bed > 0.5) len = 0.18 + 0.14 * fract(iGrass.z * 7.1);
  len *= mix(1.0, 0.45, uGrassSeason.z);
  len *= 1.0 - 0.75 * smoothstep(R * 0.7, R, d); // shrink into the ground at the edge
  float rot = iGrass.z * 6.2832 * 7.0;
  float c = cos(rot);
  float s = sin(rot);
  vec3 q = vec3(p.x * c - p.z * s, p.y * len, p.x * s + p.z * c);
  vec2 lean = vec2(aBlade.x * c - aBlade.y * s, aBlade.x * s + aBlade.y * c);
  // winter: the grass lies flat
  lean *= 1.0 + 1.5 * uGrassSeason.z;
  float t = aBlade.w;
  q.xz += lean * len * t * t;
  // wind
  float ws = length(uWind.xz);
  vec2 wd = ws > 0.05 ? uWind.xz / ws : vec2(0.7071);
  float wn = clamp(ws / 10.0, 0.0, 1.5);
  float g = 0.5 + 0.5 * sin(dot(wp, wd) * 0.35 - uTime * (1.2 + 0.25 * ws));
  float sway = (0.15 + 0.6 * wn * g) * len + 0.03 * sin(uTime * 3.0 + aBlade.z * 6.2832 + wp.x * 0.7) * (0.3 + wn);
  q.xz += wd * sway * t * t;
  p = vec3(wp.x, uGrassCam.z, wp.y) + q;
  n = normalize(vec3(lean.x * 0.4, 1.0, lean.y * 0.4));
}
`;

const FRAG = /* glsl */ `
uniform vec3 uGrassColor;
uniform vec3 uGrassDry;
uniform vec4 uGrassSeason;
varying vec4 vGrass;
varying vec2 vGrassW;
float grassHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

/**
 * The grass field.
 */
export class Grass {
  /**
   * @param {Object} o
   * @param {import('three').Object3D} o.parent
   * @param {Object} o.envUniforms ctx.env.uniforms
   * @param {number} o.groundY y of the lawns (curb height)
   * @param {number} o.tileSize
   */
  constructor(o) {
    this.parent = o.parent;
    this.groundY = o.groundY;
    this.tileSize = o.tileSize;
    this.distance = 30;
    this.density = 1;
    this.canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(MASK_PX, MASK_PX) : Object.assign(document.createElement('canvas'), { width: MASK_PX, height: MASK_PX });
    this.g2d = this.canvas.getContext('2d', { willReadFrequently: true });
    this.maskTex = new CanvasTexture(this.canvas);
    this.maskTex.flipY = false;
    this.maskTex.generateMipmaps = false;
    this.maskTex.minFilter = LinearFilter;
    this.maskTex.magFilter = LinearFilter;
    this.maskTex.name = 'vegetation-lawn-mask';
    this.mask = { value: new Vector4(0, 0, 1, 0) };
    this.cam = { value: new Vector4(0, 0, o.groundY, 1) };
    this.season = { value: new Vector4(0, 0, 0, 0) };
    this.color = { value: new Color() };
    this.dry = { value: new Color() };
    this._maskCentre = new Vector3(1e9, 0, 0);
    this._maskDirty = true;
    this.rings = [];
    this.envUniforms = o.envUniforms;
    this._build();
  }

  _material(u, ring) {
    const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, side: DoubleSide });
    m.name = 'vegetation-grass';
    extendMaterial(m, {
      id: 'vegetation-grass',
      uniforms: {
        uGrassRing: ring,
        uGrassCam: this.cam,
        uGrassMask: this.mask,
        uGrassMaskTex: { value: this.maskTex },
        uGrassSeason: this.season,
        uGrassColor: this.color,
        uGrassDry: this.dry,
        uWind: u.uWind,
        uTime: u.uTime,
      },
      vertexHeader: VERT + '\nvec3 grassP; vec3 grassN;',
      vertex: {
        beginnormal_vertex: { after: 'grassP = position; grassN = objectNormal; grassPlace(grassP, grassN); objectNormal = grassN;' },
        begin_vertex: { after: 'transformed = grassP;' },
      },
      fragmentHeader: FRAG,
      fragment: {
        map_fragment: {
          after: /* glsl */ `
          {
            float t = vGrass.x;
            float h = vGrass.w;
            vec3 base = uGrassColor * (0.8 + 0.4 * fract(h * 31.7));
            // rough grass is paler and yellower at the tips, mown grass darker and even
            vec3 tip = mix(base * 1.08, uGrassDry, 0.08 + 0.4 * vGrass.y);
            vec3 col = mix(base * 0.55, tip, smoothstep(0.0, 1.0, t));
            if (vGrass.z > 0.5) {
              // a bed: leafy stems, heads of flowers in season, in drifts of one colour
              float drift = grassHash(floor(vGrassW / 1.7));
              vec3 fc = drift < 0.3 ? vec3(0.62, 0.03, 0.04) : drift < 0.5 ? vec3(0.85, 0.45, 0.02) : drift < 0.7 ? vec3(0.42, 0.1, 0.4) : drift < 0.85 ? vec3(0.8, 0.78, 0.7) : vec3(0.75, 0.2, 0.32);
              vec3 tul = drift < 0.5 ? vec3(0.7, 0.04, 0.05) : vec3(0.85, 0.65, 0.04);
              col = mix(vec3(0.05, 0.12, 0.03), vec3(0.09, 0.2, 0.05), t);
              float head = smoothstep(0.62, 0.8, t);
              col = mix(col, fc, head * uGrassSeason.x);
              col = mix(col, tul, head * uGrassSeason.y);
            }
            diffuseColor.rgb = col;
          }`,
        },
        normal_fragment_begin: { after: 'normal *= faceDirection;' },
      },
    });
    return m;
  }

  _build() {
    for (const r of this.rings) {
      r.mesh.removeFromParent();
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
    }
    this.rings = [];
    if (this.distance <= 0) return;
    const R = this.distance;
    const dens = Math.max(0.2, this.density);
    const inner = Math.min(R, 7);
    const specs = [
      { size: 2 * inner + 1, step: 0.24 / Math.sqrt(dens), radius: inner, fade: inner * 0.55, blades: 8, spread: 0.15, seed: 11, wide: 0.5 },
      { size: 2 * R + 2, step: 0.6 / Math.sqrt(dens), radius: R, fade: R * 0.6, blades: 4, spread: 0.2, seed: 12, wide: 0.9 },
    ];
    for (const s of specs) {
      const t = tuftGeometry(s.blades, s.spread, s.seed, s.wide);
      const g = new InstancedBufferGeometry();
      g.setAttribute('position', new BufferAttribute(t.position, 3));
      g.setAttribute('normal', new BufferAttribute(t.normal, 3));
      g.setAttribute('aBlade', new BufferAttribute(t.blade, 4));
      g.setIndex(new BufferAttribute(t.index, 1));
      // all the tufts of the ring; only those on a lawn near the camera are uploaded (see _compact)
      const all = ringInstances(s.size, s.step, s.seed * 7);
      const attr = new InstancedBufferAttribute(new Float32Array(all.length), 4);
      attr.setUsage(DynamicDrawUsage);
      g.setAttribute('iGrass', attr);
      g.instanceCount = 0;
      g.boundingSphere = new Sphere(new Vector3(), s.radius + 2);
      // each ring has its own material (same program) so that its wrap size and radius are its own uniforms
      const ring = { value: new Vector4(s.size, s.radius, s.fade, 0) };
      const mesh = new Mesh(g, this._material(this.envUniforms, ring));
      mesh.name = 'grass';
      // tufts at one's feet: nothing of them would show in the rippled reflection (water/reflection.js)
      mesh.userData.noWaterReflection = true;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.userData.vegetation = true;
      this.parent.add(mesh);
      this.rings.push({ mesh, ring, trianglesPer: t.triangles, spec: s, all, attr });
    }
  }

  /** Apply the settings `vegetation.grassDistance` and `vegetation.grassDensity`. */
  configure(distance, density) {
    if (distance === this.distance && density === this.density) return;
    this.distance = distance;
    this.density = density;
    this._build();
    this._maskCentre.set(1e9, 0, 0);
  }

  tilesChanged() {
    this._maskDirty = true;
  }

  /**
   * @param {Map<any, Object>} tiles vegetation tile entries
   * @param {Vector3} cam
   * @param {number} day day of the year
   * @param {Object} env ctx.env
   * @param {number} groundY ground under the camera
   */
  update(tiles, cam, day, env, groundY) {
    const show = this.rings.length > 0 && cam.y - groundY < 25;
    for (const r of this.rings) r.mesh.visible = show;
    if (!show) return;
    this.cam.value.set(cam.x, cam.z, this.groundY, this.density);
    for (const r of this.rings) r.mesh.geometry.boundingSphere.center.set(cam.x, this.groundY, cam.z);
    const M = this.distance * 2 + 40;
    const dx = cam.x - this._maskCentre.x;
    const dz = cam.z - this._maskCentre.z;
    if (this._maskDirty || dx * dx + dz * dz > 12 * 12) {
      this._maskDirty = false;
      this._paint(tiles, cam.x, cam.z, M);
    }
    // season
    const lc = lawnColor(day);
    this.color.value.setRGB(lc[0] / 255, lc[1] / 255, lc[2] / 255).convertSRGBToLinear();
    this.dry.value.setRGB(0.62, 0.6, 0.36).convertSRGBToLinear();
    const f = bedFlowers(day);
    const winter = day < 110 || day > 318 ? 1 : day < 130 ? 1 - (day - 110) / 20 : day > 300 ? (day - 300) / 18 : 0;
    this.season.value.set(f.annuals, f.tulips, winter, Math.min(1, (env.uniforms.uSnow && env.uniforms.uSnow.value) || 0));
  }

  _paint(tiles, cx, cz, M) {
    const g = this.g2d;
    const N = MASK_PX;
    const x0 = Math.round(cx) - M / 2;
    const z0 = Math.round(cz) - M / 2;
    this._maskCentre.set(x0 + M / 2, 0, z0 + M / 2);
    this.mask.value.set(x0, z0, M, 0);
    const k = N / M;
    const T = this.tileSize;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
    const order = [
      [LAWN.ROUGH, 'rgb(255,150,0)'],
      [LAWN.WILD, 'rgb(170,255,0)'],
      [LAWN.SCRUB, 'rgb(200,240,0)'],
      [LAWN.MOWN, 'rgb(255,0,0)'],
      [LAWN.BED, 'rgb(0,0,255)'],
    ];
    const reach = M / 2 + T;
    const near = [];
    for (const e of tiles.values()) {
      if (!e.lawns || !e.lawns.length) continue;
      if (Math.abs(e.cx - cx) > reach || Math.abs(e.cz - cz) > reach) continue;
      near.push(e);
    }
    const path = (ring, ox, oy) => {
      for (let i = 0; i < ring.length; i += 2) {
        const px = (ox + ring[i] - x0) * k;
        const py = (-(oy + ring[i + 1]) - z0) * k;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
    };
    for (const [kind, style] of order) {
      g.fillStyle = style;
      for (const e of near) {
        const ox = e.i * T;
        const oy = e.j * T;
        for (const l of e.lawns) {
          if (l.k !== kind) continue;
          g.beginPath();
          for (const r of l.rings) path(r, ox, oy);
          g.fill('evenodd');
        }
      }
    }
    g.fillStyle = '#000';
    for (const e of near) {
      if (!e.holes) continue;
      const ox = e.i * T;
      const oy = e.j * T;
      g.beginPath();
      for (const r of e.holes) path(r, ox, oy);
      g.fill('nonzero');
    }
    this.maskTex.needsUpdate = true;
    this._compact(g.getImageData(0, 0, N, N).data, cx, cz, x0, z0, M);
  }

  /**
   * Upload the tufts of each ring that stand on a lawn (or a bed) of the mask, at their place for a camera at
   * (cx, cz). The camera may then walk a little: tufts only change place where they wrap, at the edge of the
   * ring, where they have shrunk into the ground.
   */
  _compact(px, cx, cz, x0, z0, M) {
    const N = MASK_PX;
    const k = N / M;
    for (const r of this.rings) {
      const W = r.spec.size;
      const R = r.spec.radius + 14;
      const all = r.all;
      const out = r.attr.array;
      let c = 0;
      for (let i = 0; i < all.length; i += 4) {
        let ox = all[i] - cx + 0.5 * W;
        let oz = all[i + 1] - cz + 0.5 * W;
        ox = ox - Math.floor(ox / W) * W - 0.5 * W;
        oz = oz - Math.floor(oz / W) * W - 0.5 * W;
        if (ox * ox + oz * oz > R * R) continue;
        const u = Math.floor((cx + ox - x0) * k);
        const v = Math.floor((cz + oz - z0) * k);
        if (u < 0 || v < 0 || u >= N || v >= N) continue;
        const p = (v * N + u) * 4;
        if (px[p] < 8 && px[p + 2] < 8) continue;
        out[c * 4] = all[i];
        out[c * 4 + 1] = all[i + 1];
        out[c * 4 + 2] = all[i + 2];
        out[c * 4 + 3] = all[i + 3];
        c++;
      }
      r.mesh.geometry.instanceCount = c;
      r.count = c;
      r.attr.clearUpdateRanges();
      r.attr.addUpdateRange(0, c * 4);
      r.attr.needsUpdate = true;
    }
  }

  triangles() {
    let t = 0;
    for (const r of this.rings) if (r.mesh.visible) t += (r.count || 0) * r.trianglesPer;
    return t;
  }

  stats() {
    return { rings: this.rings.length, instances: this.rings.reduce((a, r) => a + (r.count || 0), 0), triangles: this.triangles() };
  }

  dispose() {
    for (const r of this.rings) {
      r.mesh.removeFromParent();
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
    }
    this.maskTex.dispose();
  }
}
