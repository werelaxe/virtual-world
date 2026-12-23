/**
 * Spray: the white water a boat throws up on the plane and a hydrofoil at its struts. One `Points` draw for all of it;
 * the drops fly on the main thread in fixed arrays (a few hundred at most, only near the player).
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, NormalBlending, Points, ShaderMaterial, Sphere, Vector3 } from 'three';

const MAX = 1100;
/** Metres from the player to which spray is thrown. */
const REACH = 420;

export class Spray {
  /** @param {Object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.p = new Float32Array(MAX * 3);
    this.v = new Float32Array(MAX * 3);
    /** size, age 0..1, how thick it is */
    this.a = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.head = 0;
    this.alive = 0;
    this.seed = 1;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.p, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('drop', new BufferAttribute(this.a, 3).setUsage(DynamicDrawUsage));
    g.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.a.fill(1);
    const u = ctx.env.uniforms;
    this.light = { value: new Vector3(1, 1, 1) };
    this.scale = { value: 600 };
    this.mat = new ShaderMaterial({
      uniforms: { uLight: this.light, uScale: this.scale, uNight: u.uNight },
      vertexShader: /* glsl */ `
        attribute vec3 drop;
        uniform float uScale;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float k = clamp(drop.y, 0.0, 1.0);
          vA = (1.0 - k) * smoothstep(0.0, 0.12, k) * drop.z;
          gl_PointSize = drop.y >= 1.0 ? 0.0 : clamp(uScale * drop.x * (0.6 + 1.1 * k) / max(1.0, -mv.z), 0.0, 120.0);
          gl_Position = drop.y >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uLight;
        varying float vA;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r = dot(p, p);
          if (r > 1.0) discard;
          float a = (1.0 - r) * (1.0 - r) * vA;
          gl_FragColor = vec4(uLight, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
    });
    this.mesh = new Points(g, this.mat);
    this.mesh.name = 'boats-spray';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    ctx.scene.add(this.mesh);
    this.geo = g;
  }

  _r() {
    // looks of a splash, not of the city: a cheap running generator
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  _drop(x, y, z, vx, vy, vz, size, life, thick) {
    const i = this.head;
    this.head = (i + 1) % MAX;
    this.p[i * 3] = x;
    this.p[i * 3 + 1] = y;
    this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx;
    this.v[i * 3 + 1] = vy;
    this.v[i * 3 + 2] = vz;
    this.a[i * 3] = size;
    this.a[i * 3 + 1] = 0;
    this.a[i * 3 + 2] = thick;
    this.life[i] = life;
  }

  /** What a boat throws up in this frame. @param {number} dt @param {import('./sim.js').Boat} b */
  emit(dt, b, px, pz) {
    const t = b.t;
    const foils = t.foils > 0;
    if (b.v < (foils ? 5.5 : 4.2) || t.length > 40 || (!foils && t.length > 12)) return;
    if ((b.x - px) ** 2 + (b.z - pz) ** 2 > REACH * REACH) return;
    const k = Math.min(1.4, (b.v - 3) / 9);
    // how far it is up on its foils
    const lift = foils ? b.lift / t.foils : 0;
    b.spray = (b.spray || 0) + dt * (foils ? 110 + 190 * lift : 26) * k;
    const rx = -b.hz, rz = b.hx;
    let thick = 0.5;
    while (b.spray > 1) {
      b.spray -= 1;
      const s = this._r() < 0.5 ? -1 : 1;
      let along, side, up, out, size;
      if (foils) {
        // where the struts of the bow foil and the stern foil cut the water, and the plume of the propellers
        const q = this._r();
        const plume = q > 0.62;
        thick = 0.5 + 0.35 * lift;
        if (plume) {
          along = -t.length * (0.45 + 0.06 * this._r());
          side = this._r() * 1.7;
          up = 1.4 + this._r() * (1.6 + 2.2 * lift) * k;
          out = this._r() * 1.1;
          size = 0.9 + this._r() * (0.9 + 0.9 * lift);
        } else {
          along = (q < 0.34 ? 9 : -8.8) + this._r() * 0.8 - 0.4;
          side = 2.7 + lift * 1.3 + this._r() * 0.6;
          up = 1.2 + this._r() * 2.6 * k;
          out = 0.8 + this._r() * 2.8 * k;
          size = 0.6 + this._r() * 1.1;
        }
      } else {
        along = t.length * (0.18 - this._r() * 0.42);
        side = t.beam * 0.46;
        up = 0.7 + this._r() * 1.2 * k;
        out = 0.8 + this._r() * 1.8 * k;
        size = 0.22 + this._r() * 0.35;
      }
      // (all along the way it made since the last frame)
      along -= this._r() * b.v * dt;
      const drag = b.v * (foils ? 0.3 : 0.4);
      this._drop(b.x + b.hx * along + rx * side * s, -2.55, b.z + b.hz * along + rz * side * s, b.hx * drag + rx * out * s, up, b.hz * drag + rz * out * s, size, (foils ? 0.7 : 0.55) + this._r() * (0.7 + 0.5 * lift), thick);
    }
  }

  /** The drops fly on. */
  fly(dt) {
    let n = 0;
    const { p, v, a, life } = this;
    for (let i = 0; i < MAX; i++) {
      if (a[i * 3 + 1] >= 1) continue;
      a[i * 3 + 1] += dt / life[i];
      v[i * 3 + 1] -= 7 * dt;
      const f = 1 - Math.min(0.9, dt * 1.6);
      v[i * 3] *= f;
      v[i * 3 + 2] *= f;
      for (let k = 0; k < 3; k++) p[i * 3 + k] += v[i * 3 + k] * dt;
      if (p[i * 3 + 1] < -2.8) a[i * 3 + 1] = 1;
      n++;
    }
    this.alive = n;
  }

  /** @param {number} dt @param {number} height pixels of the view */
  update(dt, height) {
    this.fly(dt);
    this.mesh.visible = this.alive > 0;
    if (!this.alive) return;
    const env = this.ctx.env;
    const day = 1 - (env.night || 0);
    this.light.value.set(0.05 + 0.78 * day, 0.06 + 0.8 * day, 0.08 + 0.83 * day);
    this.scale.value = height * 0.75;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.drop.needsUpdate = true;
  }

  dispose() {
    this.ctx.scene.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
  }
}
