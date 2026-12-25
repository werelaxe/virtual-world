/**
 * The line of the route on the ground: one ribbon mesh over the next stretch of the route, a decal that follows the
 * heights of `ctx.world.ground` (kerbs included). Its geometry has a fixed size and is refilled when the player has
 * walked on a little; the soft ends move every frame in the shader.
 */
import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial } from 'three';
import { DecalLevel, makeDecalMaterial, setupDecalMesh } from '../../core/decal.js';
import { extendMaterial } from '../../core/shader.js';

/** Longest stretch the setting allows, metres. */
export const MAX_DISTANCE = 300;
const WIDTH = 0.26;
const STEP = 1; // metres between rows
const ROWS = Math.ceil(MAX_DISTANCE / STEP) + 180; // the rest is for kerbs
/** A height difference that is a kerb (two rows close together) and not a slope, and one that is a gap in the ground. */
const KERB = 0.05;
const GAP = 1.2;

export class Ribbon {
  constructor() {
    this.position = new Float32Array(ROWS * 6);
    this.uv = new Float32Array(ROWS * 6); // metres along the route, side -1 .. 1, 1 = drawn
    const normal = new Int8Array(ROWS * 6);
    for (let k = 1; k < normal.length; k += 3) normal[k] = 127;
    const index = new Uint16Array((ROWS - 1) * 6);
    for (let r = 0, q = 0; r < ROWS - 1; r++) {
      const a = r * 2;
      index[q++] = a;
      index[q++] = a + 1;
      index[q++] = a + 2;
      index[q++] = a + 1;
      index[q++] = a + 3;
      index[q++] = a + 2;
    }
    const g = (this.geometry = new BufferGeometry());
    g.setAttribute('position', new BufferAttribute(this.position, 3));
    g.setAttribute('normal', new BufferAttribute(normal, 3, true));
    g.setAttribute('aGuide', new BufferAttribute(this.uv, 3));
    g.setIndex(new BufferAttribute(index, 1));
    g.setDrawRange(0, 0);
    /** Where the drawn stretch begins and ends, and what the light of the line is divided by. */
    this.uniforms = { uGuideFrom: { value: 0 }, uGuideTo: { value: 0 }, uGuideGlow: { value: 0.1 } };
    const mat = makeDecalMaterial(new MeshLambertMaterial({ color: 0xffffff, transparent: true }), DecalLevel.OVERLAY);
    mat.name = 'guide-line';
    extendMaterial(mat, {
      id: 'guide',
      uniforms: this.uniforms,
      vertexHeader: 'attribute vec3 aGuide;\nvarying vec3 vGuide;',
      vertex: { begin_vertex: 'vGuide = aGuide;' },
      fragmentHeader: 'uniform float uGuideFrom;\nuniform float uGuideTo;\nuniform float uGuideGlow;\nvarying vec3 vGuide;',
      fragment: {
        color_fragment: `
  // strokes 1.5 m long with 0.6 m between them, their ends pointed the way to go; gold with a dark rim, so that the
  // line reads on grey paving and on snow alike
  float guS = vGuide.x + abs(vGuide.y) * 0.16;
  float guP = mod(guS, 2.1);
  float guW = max(fwidth(vGuide.x), 1e-4) + max(fwidth(vGuide.y), 1e-4) * 0.17;
  float guE = min(min(guP, 1.5 - guP), (1.0 - abs(vGuide.y)) * ${(WIDTH / 2).toFixed(3)});
  float guIn = smoothstep(-0.5 * guW, 0.5 * guW, guE - 0.004);
  float guCore = smoothstep(-0.5 * guW, 0.5 * guW, guE - 0.03);
  // far away the strokes run together into an even line instead of flickering
  float guFar = smoothstep(0.25, 0.9, guW);
  guIn = mix(guIn, 0.62, guFar);
  guCore = mix(guCore, 0.8, guFar);
  vec3 guGold = vec3(0.68, 0.44, 0.13);
  diffuseColor.rgb = mix(vec3(0.020, 0.024, 0.055), guGold, guCore);
  float guEnds = smoothstep(uGuideFrom, uGuideFrom + 3.0, vGuide.x) * (1.0 - smoothstep(uGuideTo - 25.0, uGuideTo, vGuide.x));
  diffuseColor.a = guIn * guEnds * 0.8 * step(0.999, vGuide.z);`,
        emissivemap_fragment: 'totalEmissiveRadiance += diffuseColor.rgb * uGuideGlow;',
      },
    });
    this.material = mat;
    this.mesh = setupDecalMesh(new Mesh(g, mat), DecalLevel.OVERLAY);
    this.mesh.name = 'guide-line';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this._p = { x: 0, z: 0, hx: 1, hz: 0 };
    this._row = 0;
  }

  /** Height of the ground on the line: at or a little above the last height, so that arches and roofs stay above. */
  _height(ground, x, z, y) {
    return ground.heightAt(x, z, y + 0.9);
  }

  _put(s, y0, y1, drawn) {
    const r = this._row;
    if (r >= ROWS) return;
    const p = this._p;
    const { position, uv } = this;
    const w = WIDTH / 2;
    const o = r * 6;
    position[o] = p.x + p.hz * w; // left edge
    position[o + 1] = y0;
    position[o + 2] = p.z - p.hx * w;
    position[o + 3] = p.x - p.hz * w;
    position[o + 4] = y1;
    position[o + 5] = p.z + p.hx * w;
    uv[o] = s;
    uv[o + 1] = -1;
    uv[o + 2] = drawn;
    uv[o + 3] = s;
    uv[o + 4] = 1;
    uv[o + 5] = drawn;
    this._row++;
  }

  /**
   * Lay the ribbon over `from` .. `to` metres of a route.
   * @param {import('./path.js').RouteLine} line @param {Object} ground `ctx.world.ground`
   * @param {number} from @param {number} to @param {number} y height of the feet of the player at `from`
   */
  fill(line, ground, from, to, y) {
    this._row = 0;
    const p = this._p;
    const w = WIDTH / 2;
    let ys = y;
    let last = from;
    let l0 = 0;
    let l1 = 0;
    const s0 = Math.floor(from / STEP) * STEP;
    for (let s = s0; s <= to + STEP && this._row < ROWS - 4; s += STEP) {
      const at = Math.min(line.length, Math.max(0, s));
      line.sample(at, p);
      let y0 = this._height(ground, p.x + p.hz * w, p.z - p.hx * w, ys);
      let y1 = this._height(ground, p.x - p.hz * w, p.z + p.hx * w, ys);
      const first = this._row === 0;
      const drop = first ? 0 : Math.max(Math.abs(y0 - l0), Math.abs(y1 - l1));
      if (drop > KERB && drop < GAP && at > last) {
        // a kerb: find it, and put one row before it and one behind
        let a = last;
        let b = at;
        for (let k = 0; k < 5; k++) {
          const m = (a + b) / 2;
          line.sample(m, p);
          const m0 = this._height(ground, p.x + p.hz * w, p.z - p.hx * w, ys);
          if (Math.abs(m0 - l0) < Math.abs(m0 - y0)) a = m;
          else b = m;
        }
        line.sample(a, p);
        this._put(a, l0, l1, 1);
        line.sample(b, p);
        this._put(b, y0, y1, 1);
        line.sample(at, p);
      }
      const ok = drop < GAP ? 1 : 0;
      if (!ok) {
        // water, or ground that is not loaded: the line is broken there
        y0 = ys;
        y1 = ys;
      }
      this._put(at, y0, y1, ok);
      l0 = y0;
      l1 = y1;
      ys = (y0 + y1) / 2;
      last = at;
      if (at >= line.length) break;
    }
    const g = this.geometry;
    g.setDrawRange(0, Math.max(0, this._row - 1) * 6);
    for (const name of ['position', 'aGuide']) {
      const a = g.attributes[name];
      a.clearUpdateRanges();
      a.addUpdateRange(0, this._row * 6);
      a.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
