/**
 * The hills on the main thread: nothing changes in a flat city (docs/design/relief.md §9.1), and what is installed for a hilly one.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

const three = Object.keys(THREE.ShaderChunk).sort();
const libs = Object.keys(THREE.ShaderLib).sort();
/** Everything three.js compiles from: chunks, library shaders and their uniforms, the hook, the culling. */
const stateOf = () => {
  const h = createHash('sha256');
  for (const k of three) h.update(k).update(THREE.ShaderChunk[k]);
  for (const k of libs) {
    const l = THREE.ShaderLib[k];
    h.update(k).update(l.vertexShader).update(l.fragmentShader).update(Object.keys(l.uniforms).sort().join());
  }
  h.update(THREE.Material.prototype.onBeforeCompile.toString());
  h.update(THREE.Frustum.prototype.intersectsSphere.toString()).update(THREE.Frustum.prototype.intersectsBox.toString());
  return h.digest('hex');
};
const STOCK = stateOf(); // before any module of the project is loaded

const { extendMaterial } = await import('../src/core/shader.js');
const { Relief, RELIEF_FIX, currentRelief, loadRelief, reliefMode, reliefSpec, setCurrentRelief } = await import('../src/world/relief.js');
const { STEP, UNIT, reliefTable } = await import('../src/world/relief/field.js');
const { PATCHED, REBUILT, installRelief, rebuildFlat, reliefGLSL, reliefTexture } = await import('../src/world/relief/shader.js');
const { Cascades } = await import('../src/render/sky/cascades.js');
const { insideCascade, needlessIn, trackCascades } = await import('../src/world/facade/shadowCull.js');
await import('../src/core/engine.js');

function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** 4 x 3 km of steep hills, a river along the west. */
function hills() {
  const w = 161;
  const h = 121;
  const data = new Uint16Array(2 * w * h);
  const r = rng(5);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = 2 * (j * w + i);
      data[k] = Math.round((160 + 35 * Math.sin(i / 6) * Math.cos(j / 8) + 2 * r()) / UNIT);
      data[k + 1] = i < 12 ? Math.round(8 / UNIT) : 0;
    }
  }
  return { e0: -2000, n0: -1500, w, h, data };
}

const fakeRenderer = () => ({
  calls: [],
  capabilities: { maxTextures: 16 },
  getContext: () => ({ MAX_COMBINED_TEXTURE_IMAGE_UNITS: 1, getParameter: () => 32 }),
  render(scene, camera) {
    this.calls.push(['render', scene, Array.from(this.relief.K)]);
    if (this.shadowMap.enabled) this.shadowMap.render([], scene, camera);
    this.calls.push(['after', scene, Array.from(this.relief.K)]);
  },
  shadowMap: {
    enabled: true,
    render() {
      this.owner.calls.push(['shadow', null, Array.from(this.owner.relief.K)]);
    },
  },
});

describe('a flat city', () => {
  it('has the shaders of three.js, byte for byte, also with the whole engine loaded', () => {
    expect(stateOf()).toBe(STOCK);
  });

  it('starts without asking for anything, and every answer is the flat one', async () => {
    const relief = new Relief({ waterLevel: -2.6 });
    const nobody = { call: () => { throw new Error('no worker may be asked'); } };
    for (const manifest of [{}, { relief: { file: 'relief.vwz', step: 25 } }]) {
      const back = await loadRelief({ relief, city: { manifest, dataUrl: (f) => f }, params: { raw: {} }, workers: nobody });
      expect(back).toBe(relief);
      expect(relief.on).toBe(false);
      expect(relief.problem).toBe('');
    }
    expect([relief.h(5, 5), relief.waterY(5, 5), relief.lift(5, 5), relief.cam, relief.patch(0, 0, 250, 250), relief.chunkPatch('0_0', {})]).toEqual([0, -2.6, 0, 0, null, null]);
    expect(relief.range(0, 0, 100)).toEqual([0, 0]);
    relief.frame(100, 100);
    expect(relief.ref).toBe(0);
    const m = new THREE.MeshStandardMaterial();
    expect(reliefMode(m, 'normal', relief).defines).toEqual(new THREE.MeshStandardMaterial().defines);
    expect(stateOf()).toBe(STOCK);
  });

  it('switches: the manifest, the address', () => {
    const spec = { relief: { file: 'h.vwz', step: 25 } };
    const on = { relief: { file: 'h.vwz', step: 25, on: true } };
    expect(reliefSpec({}, {})).toBe(null);
    expect(reliefSpec(spec, {})).toBe(null);
    expect(reliefSpec(on, {})).toEqual({ file: 'h.vwz', test: false });
    expect(reliefSpec(on, { relief: '0' })).toBe(null);
    expect(reliefSpec(spec, { relief: '1' })).toEqual({ file: 'h.vwz', test: false });
    expect(reliefSpec({}, { relief: 'test' })).toEqual({ file: 'relief.vwz', test: true });
  });

  it('a file that cannot be had leaves the city flat and says so', async () => {
    const relief = new Relief();
    const warn = console.warn;
    console.warn = () => {};
    await loadRelief({ relief, city: { manifest: {}, dataUrl: (f) => f }, params: { raw: { relief: '1' } }, workers: { call: () => Promise.reject(new Error('HTTP 404')) } });
    console.warn = warn;
    expect(relief.on).toBe(false);
    expect(relief.problem).toMatch(/Рельеф выключен/);
    expect(stateOf()).toBe(STOCK);
  });
});

describe('a city with hills', () => {
  const grid = hills();
  let relief;
  let renderer;
  let scene;
  let undo;

  beforeEach(() => {
    relief = setCurrentRelief(new Relief({ waterLevel: -2.6 }));
    relief.use(grid, reliefTable(grid));
    renderer = fakeRenderer();
    renderer.relief = relief;
    renderer.shadowMap.owner = renderer;
    scene = new THREE.Scene();
    undo = installRelief(relief, renderer, scene, reliefTexture(grid));
  });
  afterEach(() => {
    undo();
    setCurrentRelief(new Relief());
  });

  it('patches what it says and puts everything back', () => {
    const now = stateOf();
    expect(now).not.toBe(STOCK);
    expect(THREE.ShaderChunk.project_vertex).toContain('viewMatrix[1] * vVwReliefLift');
    expect(THREE.ShaderChunk.project_vertex.match(/mvPosition = modelViewMatrix \* mvPosition;/g).length).toBe(1);
    const other = three.filter((k) => !PATCHED.includes(k));
    const ref = createHash('sha256');
    for (const k of other) ref.update(k).update(THREE.ShaderChunk[k]);
    const patched = ref.digest('hex');
    undo();
    expect(stateOf()).toBe(STOCK);
    const ref2 = createHash('sha256');
    for (const k of other) ref2.update(k).update(THREE.ShaderChunk[k]);
    expect(patched).toBe(ref2.digest('hex'));
    undo = installRelief(relief, renderer, scene, reliefTexture(grid));
  });

  it('every way to a uniform: built-in, hand-written, extended', () => {
    for (const id of ['standard', 'physical', 'lambert', 'basic', 'depth', 'points']) {
      expect(THREE.ShaderLib[id].uniforms.uReliefK.value).toBe(relief.K);
      const copy = THREE.UniformsUtils.clone(THREE.ShaderLib[id].uniforms);
      expect(copy.uReliefK.value).toBe(relief.K); // by reference: the engine writes one place
      expect(copy.uRelief.value).toBe(THREE.ShaderLib[id].uniforms.uRelief.value);
    }
    const shader = () => ({ uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}', fragmentShader: 'void main() {}' });
    const hand = shader();
    new THREE.ShaderMaterial().onBeforeCompile(hand, null);
    expect(hand.uniforms.uReliefK.value).toBe(relief.K);
    const ext = shader();
    extendMaterial(new THREE.MeshStandardMaterial(), { id: 'x', uniforms: { uOwn: { value: 1 } }, vertex: { project_vertex: 'float own;' } }).onBeforeCompile(ext, null);
    expect(ext.uniforms.uReliefK.value).toBe(relief.K);
    expect(ext.uniforms.uOwn.value).toBe(1);
  });

  it('the fragment code that rebuilds a world point is still written as expected', () => {
    // these two files say it for a flat city; when one of the lines changes, change REBUILT too
    expect(readFileSync('src/render/sky/patches.js', 'utf8')).toContain(REBUILT[0][0]);
    expect(readFileSync('src/world/lamps/light.js', 'utf8')).toContain(REBUILT[1][0]);
    const out = rebuildFlat(`#include <lights_fragment_begin>\n${REBUILT[1][0]}`);
    expect(out).not.toContain('#include <lights_fragment_begin>');
    expect(out).toContain('vVwReliefLift');
    expect(rebuildFlat('void main() {}')).toBe('void main() {}');
  });

  it('draws the world against the ground under the camera, its shadows in the fixed frame, everything else flat', () => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(300, 1.7, -420);
    camera.updateMatrixWorld();
    const K = Array.from(relief.K);
    renderer.render(scene, camera);
    renderer.render(new THREE.Scene(), camera);
    const [[, , a], [, , b], [, , c], [, , d]] = renderer.calls;
    expect(a[0]).toBeCloseTo(relief.h(300, -420), 3);
    expect(b[0]).toBe(RELIEF_FIX);
    expect(b[2]).toBe(a[2]);
    expect(c).toEqual(a);
    expect(d).toEqual([0, 0, 0, 0]);
    expect(Array.from(relief.K)).toEqual(K);
    expect(renderer.capabilities.maxTextures).toBe(32);
  });

  it('GLSL and page have the same numbers', () => {
    const glsl = reliefGLSL(grid);
    expect(glsl).toContain('xz.x - (-2000.0)');
    expect(glsl).toContain('-xz.y - (-1500.0)');
    expect(glsl).toContain(`ivec2(${grid.w - 1}, ${grid.h - 1})`);
    expect(glsl).toContain(`/ ${STEP}.0`);
  });

  /** §9.8 in numbers: whatever part of a thing is in the picture, its sphere passes. */
  it('culling never drops what is seen, in the main view, the water mode and the shadow map', () => {
    const r = rng(23);
    const frustum = new THREE.Frustum();
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const sphere = new THREE.Sphere();
    const box = new THREE.Box3();
    let seen = 0;
    let passed = 0;
    let boxes = 0;
    let lost = 0; // what three.js alone would have thrown away
    const N = 8000;
    for (let k = 0; k < N; k++) {
      const shadow = k % 3 === 0;
      const cx = -1500 + 3000 * r();
      const cz = -1200 + 2400 * r();
      let camera;
      if (shadow) {
        camera = new THREE.OrthographicCamera(-160, 160, 160, -160, 1, 900);
        const y = relief.h(cx, cz) - RELIEF_FIX;
        camera.position.set(cx + 200, y + 200, cz + 90);
        camera.lookAt(cx, y, cz);
        relief.K[0] = RELIEF_FIX;
      } else {
        camera = new THREE.PerspectiveCamera(70, 1.8, 0.2, 2500);
        camera.position.set(cx, 1.7 + (k % 5 === 0 ? 60 * r() : 0), cz);
        camera.rotation.set(-0.6 + r(), 6.3 * r(), 0, 'YXZ');
        relief.frame(cx, cz);
      }
      camera.updateMatrixWorld();
      m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(m);
      // a thing of the flat frame: points of a ball or of a flat tile
      const radius = [0.6, 2, 4, 10, 30, 180, 600][k % 7]; // a lamp, a car, a tree, a house, a street, a tile
      const span = radius < 100 ? 250 : 700;
      const x = cx + span * (2 * r() - 1);
      const z = cz + span * (2 * r() - 1);
      const y = -2 + 10 * r();
      let inside = false;
      for (let q = 0; q < 40; q++) {
        const u = 6.3 * r();
        const v = Math.acos(2 * r() - 1);
        const at = radius * Math.cbrt(r());
        const px = x + at * Math.sin(v) * Math.cos(u);
        const pz = z + at * Math.sin(v) * Math.sin(u);
        const py = y + at * Math.cos(v);
        const down = q % 4 === 0 ? relief.drop(px, pz) + (relief.drop(px, pz) > 0 ? -2.6 : 0) : 0;
        p.set(px, py + relief.lift(px, pz) - down, pz);
        if (frustum.containsPoint(p)) inside = true;
      }
      sphere.center.set(x, y, z);
      sphere.radius = radius;
      const pass = frustum.intersectsSphere(sphere);
      box.min.set(x - radius, y - radius, z - radius);
      box.max.set(x + radius, y + radius, z + radius);
      const passBox = frustum.intersectsBox(box);
      expect(box.max.y).toBe(y + radius);
      if (inside) {
        seen++;
        expect(pass).toBe(true);
        expect(passBox).toBe(true);
        if (!frustum.planes.every((q) => q.distanceToPoint(sphere.center) >= -radius)) lost++;
      }
      if (pass) passed++;
      if (passBox) boxes++;
    }
    expect(seen).toBeGreaterThan(500);
    expect(lost).toBeGreaterThan(20);
    // and it is no blanket pass: a sphere at most half as often again as really seen
    expect(passed).toBeLessThan(seen * 1.6);
    expect(boxes).toBeLessThan(seen * 1.9);
  });

  it('a foreign scene is culled as ever', () => {
    const frustum = new THREE.Frustum();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const inFront = new THREE.Sphere(new THREE.Vector3(0, 0, -10), 1);
    relief.frame(1000, 0);
    relief.K[2] = 0;
    expect(frustum.intersectsSphere(inFront)).toBe(true);
    expect(frustum.intersectsBox(new THREE.Box3(new THREE.Vector3(-1, -1, -11), new THREE.Vector3(1, 1, -9)))).toBe(true);
    relief.K[2] = UNIT;
  });

  /** §9.9: a map drawn from one place serves another; every receiver and caster near the eye lies inside it. */
  it('shadow maps lie in a frame of the city: walking uphill moves them by whole texels only, and they hold the hill', () => {
    const world = new THREE.Scene();
    const sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.castShadow = true;
    world.add(sun);
    const cascades = new Cascades(world, sun);
    cascades.configure({ enabled: true, count: 4 });
    const camera = new THREE.PerspectiveCamera(70, 1.6, 0.2, 5000);
    const dir = new THREE.Vector3(0.6, 0.35, 0.45).normalize();
    const y = new THREE.Vector3().crossVectors(dir, new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize());
    const p = new THREE.Vector3();
    const r = rng(3);
    let steepest = 0;
    let last = null;
    for (let step = 0; step < 100; step++) {
      const x = -200 + 2 * step;
      const z = 60;
      camera.position.set(x, 1.7, z);
      camera.rotation.set(0, -Math.PI / 2, 0, 'YXZ');
      camera.updateMatrixWorld();
      relief.frame(x, z);
      cascades.update(dir, camera, 0, 1 / 60);
      for (const l of cascades.lights) l.shadow.map = l.shadow.map || { dispose() {} };
      const near = cascades.lights[0];
      near.shadow.updateMatrices(near);
      // the light-space height of the box is a whole number of texels of a grid that never moves
      const texel = (2 * near.shadow.camera.right) / near.shadow.mapSize.x;
      const across = near.target.position.dot(y) / texel;
      expect(Math.abs(across - Math.round(across))).toBeLessThan(1e-3);
      // the ground and things on it round the eye are inside the box and between its planes
      const cam = near.shadow.camera;
      for (let q = 0; q < 30; q++) {
        const px = x + 22 * r();
        const pz = z - 14 + 28 * r();
        p.set(px, 12 * r() + relief.h(px, pz) - RELIEF_FIX, pz).applyMatrix4(cam.matrixWorldInverse);
        expect(Math.abs(p.x)).toBeLessThan(cam.right);
        expect(Math.abs(p.y)).toBeLessThan(cam.right);
        expect(-p.z).toBeGreaterThan(cam.near);
        expect(-p.z).toBeLessThan(cam.far);
      }
      if (last !== null) steepest = Math.max(steepest, Math.abs(relief.h(x, z) - last));
      last = relief.h(x, z);
    }
    expect(steepest).toBeGreaterThan(0.2); // it was a climb
    // the wide map drawn on the way is still the one drawn: it was not asked for again every step
    expect(cascades.state[2].radius).toBe(640);
    cascades.dispose();
  });

  it('a far map leaves a caster out only by the ground it stands on', () => {
    const world = new THREE.Scene();
    const light = (half) => {
      const l = new THREE.DirectionalLight(0xffffff, 1);
      l.castShadow = true;
      l.shadow.autoUpdate = false;
      const c = l.shadow.camera;
      c.left = c.bottom = -half;
      c.right = c.top = half;
      c.near = 1;
      c.far = 4000;
      c.updateProjectionMatrix();
      const y = relief.h(0, 0) - RELIEF_FIX;
      l.position.set(600, y + 700, 300);
      l.target.position.set(0, y, 0);
      l.updateMatrixWorld();
      l.target.updateMatrixWorld();
      world.add(l);
      l.shadow.updateMatrices(l);
      return l;
    };
    const inner = light(400);
    const outer = light(1600);
    trackCascades(world);
    let kept = 0;
    let left = 0;
    for (let k = 0; k < 400; k++) {
      const x = -500 + (k % 20) * 50;
      const z = -500 + Math.floor(k / 20) * 50;
      const box = [x, 0, z, x + 40, 20, z + 40];
      if (!needlessIn(box, outer.shadow.camera)) {
        kept++;
        continue;
      }
      left++;
      // then all of it, on the real ground, lies inside the inner map
      for (const [px, pz] of [[x, z], [x + 40, z], [x, z + 40], [x + 40, z + 40], [x + 20, z + 20]]) {
        for (const h of [0, 20]) {
          const Y = h + relief.h(px, pz) - RELIEF_FIX;
          expect(insideCascade([px, Y, pz, px, Y, pz], inner.shadow.camera, 0)).toBe(true);
        }
      }
    }
    expect(left).toBeGreaterThan(20);
    expect(kept).toBeGreaterThan(20);
  });

  it('gives a chunk its ground', () => {
    const p = relief.chunkPatch('-1_1', { chunkTiles: 2, tileSize: 250 });
    expect([p.e0, p.n0, p.w, p.h]).toEqual([-800, 200, 45, 45]);
    expect(currentRelief()).toBe(relief);
  });

  it('modes put their define on a material, once', () => {
    const m = new THREE.MeshStandardMaterial();
    const v = m.version;
    reliefMode(m, 'normal');
    expect(m.defines).toEqual({ STANDARD: '', VW_RELIEF_NORMAL: 1 });
    expect(m.version).toBeGreaterThan(v);
    expect(() => reliefMode(m, 'sideways')).toThrow(/unknown mode/);
  });
});

describe('the ground in the tiles', () => {
  it('a chunk loaded with a patch gives every tile its field, the same as on the page; without one nothing is added', async () => {
    const tasks = await import('../src/workers/tasks/tiles.js');
    const { fieldOf } = await import('../src/world/relief/field.js');
    const file = 'public/data/spb/chunks/0_0.vwz';
    const bytes = readFileSync(file);
    const real = globalThis.fetch;
    globalThis.fetch = async () => new Response(bytes);
    try {
      const relief = new Relief();
      const grid = hills();
      relief.use(grid, reliefTable(grid));
      const city = { chunkTiles: 4, tileSize: 250 };
      const flat = await tasks.loadChunk({ url: 'x', relief: null });
      const hilly = await tasks.loadChunk({ url: 'x', relief: relief.chunkPatch('0_0', city) });
      const old = await tasks.loadChunk({ url: 'x' });
      expect(old.keys).toEqual(flat.keys);
      flat.tiles.forEach((b, k) => expect(Buffer.compare(b, old.tiles[k])).toBe(0));
      let n = 0;
      for (const [k, key] of hilly.keys.entries()) {
        const tile = JSON.parse(new TextDecoder().decode(hilly.tiles[k]));
        const f = fieldOf(tile);
        delete tile.h;
        expect(createHash('md5').update(JSON.stringify(tile)).digest('hex')).toBe(createHash('md5').update(flat.tiles[k]).digest('hex'));
        const [i, j] = key.split('_').map(Number);
        for (const [x, z] of [[0, 0], [130, -77], [250, -250], [-290, 280], [540, -540]]) {
          expect(f.h(x, z)).toBeCloseTo(relief.h(i * 250 + x, -j * 250 + z), 6);
        }
        n++;
      }
      expect(n).toBe(16);
    } finally {
      globalThis.fetch = real;
    }
  });
});

describe('the readback at the start', () => {
  /** A card that reckons `lattice` itself; `wrong` metres off. */
  const card = (relief, wrong) => {
    let last = null;
    return {
      ...fakeRenderer(),
      getRenderTarget: () => null,
      setRenderTarget() {},
      clear() {},
      render(scene) {
        last = scene.children[0];
      },
      readRenderTargetPixels(target, x, y, w, h, out) {
        const at = last.geometry.attributes.aAt.array;
        const water = !!last.material.defines.VW_RELIEF_WATER;
        for (let k = 0; k < w * h; k++) {
          const H = relief.h(at[2 * k], at[2 * k + 1]) - (water ? relief.drop(at[2 * k], at[2 * k + 1]) - 2.6 : 0) + wrong;
          const mm = Math.round(H * 1000);
          out.set([mm & 255, (mm >> 8) & 255, (mm >> 16) & 255, 255], 4 * k);
        }
      },
    };
  };
  const start = async (wrong) => {
    const relief = new Relief();
    const grid = hills();
    const warn = console.warn;
    console.warn = () => {};
    await loadRelief({
      relief, city: { manifest: {}, dataUrl: (f) => f }, params: { raw: { relief: '1' } }, scene: new THREE.Scene(),
      workers: { call: async () => ({ grid, table: reliefTable(grid) }) }, renderer: card(relief, wrong),
    });
    console.warn = warn;
    return relief;
  };

  it('a card that reckons rightly gets the hills', async () => {
    const relief = await start(0);
    expect(relief.test.ok).toBe(true);
    expect(relief.on).toBe(true);
    expect(relief.problem).toBe('');
    relief.uninstall();
    expect(stateOf()).toBe(STOCK);
  });

  it('a card that is 5 cm off gets a flat city and a word on the screen; three.js stays untouched', async () => {
    const relief = await start(0.05);
    expect(relief.on).toBe(false);
    expect(relief.h(100, 100)).toBe(0);
    expect(relief.chunkPatch('0_0', { chunkTiles: 2, tileSize: 250 })).toBe(null);
    expect(relief.problem).toMatch(/видеокарта считает высоты неверно \(наибольшее расхождение 5\d\.\d мм\)/);
    expect(stateOf()).toBe(STOCK);
  });
});
