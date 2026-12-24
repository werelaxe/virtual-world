import { describe, it, expect } from 'vitest';
import {
  PerspectiveCamera,
  OrthographicCamera,
  Matrix4,
  Vector3,
  Box3,
  Sphere,
  Scene,
  DirectionalLight,
  Mesh,
  InstancedMesh,
  BoxGeometry,
  MeshBasicMaterial,
} from 'three';
import { projectedBoxRadius, lineBlocked, boxHidden } from '../src/world/landmark/screenSize.js';
import { Cascades, nearShadowsOnly, castsFarShadow } from '../src/render/sky/cascades.js';
import { WaterVisibility, WaterReflection } from '../src/world/water/reflection.js';
import { QueryStore } from '../src/world/query.js';
import { buildItemGrid } from '../src/world/geom/grid.js';
import { groundLayers } from '../src/world/layers/ground.js';
import { Group, BatchedMesh } from 'three';

/* -------------------------------------------------------------------------- landmark size on screen */

const cam = new PerspectiveCamera(70, 16 / 9, 0.2, 25000);
const K = 360 / Math.tan((35 * Math.PI) / 180);

function measure(box, pos, look) {
  cam.position.copy(pos);
  cam.lookAt(look);
  cam.updateMatrixWorld(true);
  const m = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const px = projectedBoxRadius(box, m.elements, 640, 360, 0.2);
  const s = box.getBoundingSphere(new Sphere());
  const sphere = (s.radius / Math.max(pos.distanceTo(s.center), s.radius)) * K;
  return { px, sphere };
}

describe('projectedBoxRadius (landmark size measure)', () => {
  it('a compact box measures close to its bounding sphere', () => {
    const r = measure(new Box3(new Vector3(-10, 0, -110), new Vector3(10, 20, -90)), new Vector3(0, 10, 0), new Vector3(0, 10, -100));
    expect(r.px).toBeGreaterThan(0.5 * r.sphere);
    expect(r.px).toBeLessThan(1.1 * r.sphere);
  });

  it('a long low model seen from afar measures far below its sphere', () => {
    // about the General Staff arc: 580 x 36 x 100 m, 950 m away and off to the side
    const r = measure(new Box3(new Vector3(400, 0, -900), new Vector3(980, 36, -800)), new Vector3(0, 1.7, 0), new Vector3(-300, 30, -900));
    expect(r.px).toBeLessThan(0.4 * r.sphere);
  });

  it('a box behind the camera measures 0, one around it fills the screen', () => {
    const behind = measure(new Box3(new Vector3(-10, 0, 90), new Vector3(10, 20, 110)), new Vector3(0, 10, 0), new Vector3(0, 10, -100));
    expect(behind.px).toBe(0);
    const inside = measure(new Box3(new Vector3(-300, 0, -300), new Vector3(300, 36, 300)), new Vector3(0, 1.7, 0), new Vector3(0, 1.7, -100));
    // the whole viewport: sqrt(1280 * 720 / pi)
    expect(inside.px).toBeGreaterThan(500);
    expect(inside.px).toBeLessThan(545);
    expect(Number.isFinite(inside.px)).toBe(true);
  });
});

/* ------------------------------------------------------------------------------- small shadow casters */

describe('nearShadowsOnly (cascade 0 only)', () => {
  const scene = new Scene();
  const sun = new DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  const cascades = new Cascades(scene, sun);
  const near = sun.shadow.camera;
  const wide = new OrthographicCamera(-160, 160, 160, -160, 1, 1000);
  const R = {};

  it('an InstancedMesh draws no instances into a wider map, all into cascade 0', () => {
    const mesh = nearShadowsOnly(new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 8));
    mesh.count = 5;
    mesh.onBeforeShadow(R, mesh, cam, wide, mesh.geometry, null, null);
    expect(mesh.count).toBe(0);
    mesh.onAfterShadow(R, mesh, cam, wide, mesh.geometry, null, null);
    expect(mesh.count).toBe(5);
    mesh.onBeforeShadow(R, mesh, cam, near, mesh.geometry, null, null);
    expect(mesh.count).toBe(5);
    mesh.onAfterShadow(R, mesh, cam, near, mesh.geometry, null, null);
    expect(mesh.count).toBe(5);
  });

  it('a Mesh gets a negative draw range for the wider map, and keeps the hooks it had', () => {
    const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    const calls = [];
    mesh.onBeforeShadow = () => calls.push('before');
    mesh.onAfterShadow = () => calls.push('after');
    nearShadowsOnly(mesh);
    nearShadowsOnly(mesh); // idempotent
    mesh.onBeforeShadow(R, mesh, cam, wide, mesh.geometry, null, null);
    expect(mesh.geometry.drawRange.count).toBe(-1);
    mesh.onAfterShadow(R, mesh, cam, wide, mesh.geometry, null, null);
    expect(mesh.geometry.drawRange.count).toBe(Infinity);
    expect(calls).toEqual(['before', 'after']);
  });

  it('the size rule keeps masts, shelters and walls in the wide maps, not benches and railings', () => {
    const b = (w, h, d) => [0, 0, 0, w, h, d];
    expect(castsFarShadow(b(0.44, 6.68, 0.44))).toBe(true); // traffic-light mast
    expect(castsFarShadow(b(5.6, 2.76, 2.06))).toBe(true); // shelter
    expect(castsFarShadow(b(3, 2.26, 0.46))).toBe(true); // brick wall bay
    expect(castsFarShadow(b(2.7, 0.94, 0.68))).toBe(false); // bench
    expect(castsFarShadow(b(2.4, 1.39, 0.05))).toBe(false); // garden railing bay
    expect(castsFarShadow(b(1.5, 1.55, 1.5))).toBe(false); // pedestal
    expect(castsFarShadow(undefined)).toBe(true);
  });

  it('no map is drawn while the light is too faint, all again once it is back', () => {
    cascades.configure({ enabled: true, count: 4 });
    for (const l of cascades.lights) l.shadow.map = { dispose() {} }; // as after the first frame
    const look = new PerspectiveCamera();
    look.position.set(0, 1.7, 0);
    look.updateMatrixWorld();
    sun.intensity = 0;
    cascades.update(new Vector3(0.3, 0.05, 0.2), look, 0, 1 / 30);
    expect(cascades.faint).toBe(true);
    expect(cascades.lights.every((l) => l.shadow.autoUpdate === false && l.shadow.needsUpdate === false)).toBe(true);
    sun.intensity = 0.2; // the moon
    cascades.update(new Vector3(0.3, 0.3, 0.2), look, 0, 1 / 30);
    expect(cascades.faint).toBe(false);
    expect(cascades.lights[0].shadow.autoUpdate).toBe(true);
    expect(cascades.lights[1].shadow.autoUpdate).toBe(true);
    expect(cascades.lights[2].shadow.needsUpdate).toBe(true);
    expect(cascades.lights[3].shadow.needsUpdate).toBe(true);
  });

  it('turning on the spot redraws no far map, a changed city at most one of them in a frame', () => {
    cascades.configure({ enabled: true, count: 4 });
    sun.intensity = 3;
    const look = new PerspectiveCamera();
    look.position.set(0, 1.7, 0);
    const dir = new Vector3(0.4, 0.6, 0.3).normalize();
    const drawn = () => {
      const n = [0, 1, 2, 3].map((i) => (cascades.lights[i].shadow.autoUpdate || cascades.lights[i].shadow.needsUpdate ? 1 : 0));
      for (const l of cascades.lights) {
        l.shadow.map = l.shadow.map || { dispose() {} };
        l.shadow.needsUpdate = false;
      }
      return n;
    };
    for (let k = 0; k < 12; k++) {
      look.updateMatrixWorld();
      cascades.update(dir, look, 0, 1 / 60);
      drawn();
    }
    let far = 0;
    for (let k = 0; k < 60; k++) {
      look.rotation.y = (k / 60) * Math.PI * 2;
      look.updateMatrixWorld();
      cascades.update(dir, look, 0, 1 / 60);
      const n = drawn();
      expect(n[0]).toBe(1); // the map round the player: every frame
      far += n[2] + n[3];
    }
    expect(far).toBe(0);
    cascades.invalidate();
    let sum = 0;
    let skipped = 0;
    for (let k = 0; k < 8; k++) {
      cascades.update(dir, look, 0, 1 / 60);
      const n = drawn();
      expect(n[2] + n[3]).toBeLessThanOrEqual(1);
      if (!n[1]) skipped++;
      sum += n[2] + n[3];
    }
    expect(sum).toBe(2);
    expect(skipped).toBeLessThanOrEqual(2);
  });
});

/* ---------------------------------------------------------------------------------- water visibility */

function fakeGl() {
  const gl = {
    ANY_SAMPLES_PASSED: 0x8c2f,
    ANY_SAMPLES_PASSED_CONSERVATIVE: 0x8d6a,
    QUERY_RESULT: 0x8866,
    QUERY_RESULT_AVAILABLE: 0x8867,
    made: 0,
    active: null,
    results: new Map(),
    createQuery() {
      this.made++;
      return { id: this.made, ready: false };
    },
    beginQuery(t, q) {
      this.active = q;
    },
    endQuery() {
      this.active.ready = false;
      this.active = null;
    },
    getQueryParameter(q, p) {
      if (p === this.QUERY_RESULT_AVAILABLE) return q.ready;
      return this.results.get(q.id) ? 1 : 0;
    },
    deleteQuery() {},
  };
  return gl;
}

describe('WaterVisibility (reflection only while water shows)', () => {
  it('reads the answer of a query a frame later and counts the time water is hidden', () => {
    const gl = fakeGl();
    const renderer = { getContext: () => gl };
    const v = new WaterVisibility();
    expect(v.visible).toBe(true);
    v.begin(renderer);
    v.end(renderer);
    expect(gl.made).toBe(1);
    // the answer is not there yet: nothing changes
    v.update(0.1);
    expect(v.visible).toBe(true);
    // no water passed the depth test
    gl.results.set(1, false);
    v._pending[0].ready = true;
    v.update(0.1);
    expect(v.visible).toBe(false);
    v.update(0.5);
    expect(v.hiddenFor).toBeCloseTo(0.6, 5);
    // the query object is reused, and a visible answer resets the clock
    v.begin(renderer);
    v.end(renderer);
    expect(gl.made).toBe(1);
    gl.results.set(1, true);
    v._pending[0].ready = true;
    v.update(0.1);
    expect(v.visible).toBe(true);
    expect(v.hiddenFor).toBe(0);
    v.dispose();
  });

  it('stays "visible" without query support', () => {
    const v = new WaterVisibility();
    v.begin({ getContext: () => ({}) });
    v.end();
    v.update(1);
    expect(v.visible).toBe(true);
    expect(v.hiddenFor).toBe(0);
  });
});

/* ------------------------------------------------------------------------------ landmarks behind houses */

describe('lineBlocked / boxHidden (landmark occlusion)', () => {
  // two 20 m walls across the view, 60 and 70 m north of the eye (world z = -60, -70), x 40..80
  const store = new QueryStore(250);
  const segs = Float32Array.from([40, -60, 80, -60, 0, 20, 40, -70, 80, -70, 0, 20]);
  store.addSolids('b:0_0', 0, 0, segs, buildItemGrid(segs, 2, 6, 0, 1, 2, 2, 8), null, null);
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

  it('a wall cuts a line through it, not one over it, beside it or of a set left out', () => {
    expect(lineBlocked(store, 60, 1.7, 0, 60, 10, -100)).toBe(true);
    expect(lineBlocked(store, 0, 1.7, 0, 120, 10, -120)).toBe(true); // diagonal, crosses x = 60 at z = -60
    expect(lineBlocked(store, 60, 1.7, 0, 60, 60, -100)).toBe(false); // over the eaves
    expect(lineBlocked(store, 20, 1.7, 0, 20, 10, -100)).toBe(false);
    expect(lineBlocked(store, 60, 1.7, 0, 60, 10, -100, segs)).toBe(false);
    expect(lineBlocked(store, 60, 1.7, 0, 60, 10, -50)).toBe(false); // ends before the wall
  });

  it('a box is hidden only when every line to it is cut', () => {
    const low = { min: { x: 50, y: 0, z: -95 }, max: { x: 70, y: 15, z: -80 } };
    expect(boxHidden(store, low, I, 60, 1.7, 0)).toBe(true);
    // a dome over the houses, or the same box seen from the air or from the side, is seen
    expect(boxHidden(store, { min: low.min, max: { x: 70, y: 45, z: -80 } }, I, 60, 1.7, 0)).toBe(false);
    expect(boxHidden(store, low, I, 60, 90, 0)).toBe(false);
    expect(boxHidden(store, low, I, -60, 1.7, -88)).toBe(false);
    // the model's matrix moves the box: 100 m east it is clear of the walls
    const east = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 100, 0, 0, 1];
    expect(boxHidden(store, low, east, 60, 1.7, 0)).toBe(false);
  });
});

/* -------------------------------------------------------------------------------- the mirror's camera */

describe('WaterReflection camera', () => {
  it('marks its camera, so that objects can draw a cheaper level in the mirror', () => {
    const r = new WaterReflection({ world: {} }, -2.6);
    expect(r.camera.userData.waterReflection).toBe(true);
    r.dispose();
  });
});

/* ------------------------------------------------------------------------------- mid ground in batches */

describe('ground layer: mid tiles in batches', () => {
  /** A worker result of a flat square of ground (layout of geom/terrain.js). */
  const landData = (n) => {
    const v = n * 4;
    const position = new Float32Array(v * 3);
    for (let k = 0; k < n; k++) {
      const o = k * 12;
      position.set([k, 0.15, 0, k + 1, 0.15, 0, k + 1, 0.15, -1, k, 0.15, -1], o);
    }
    const index = new Uint32Array(n * 6);
    for (let k = 0; k < n; k++) index.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3], k * 6);
    return {
      attributes: { position, normal: new Int8Array(v * 3).fill(127), color: new Uint8Array(v * 3).fill(128), aGround: new Uint8Array(v * 4) },
      index,
      bounds: [0, 0.15, -1, n, 0.15, 0],
      triangles: n * 2,
    };
  };
  const setup = () => {
    const root = new Group();
    const land = new MeshBasicMaterial();
    const tiles = { root, materials: { land, water: new MeshBasicMaterial() } };
    const ctx = { camera: new PerspectiveCamera(), city: { id: 'spb' }, workers: {} };
    const [ground] = groundLayers(ctx, tiles);
    const tile = (i, j, lod) => {
      const group = new Group();
      group.position.set(i * 250, 0, -j * 250);
      root.add(group);
      const res = { land: landData(50), water: null };
      return { i, j, bytes: new Uint8Array(1), origin: { x: i * 250, z: -j * 250 }, group, objects: new Map(), share: () => Promise.resolve(res), lod };
    };
    return { root, land, ground, tile };
  };

  it('draws the mid tiles in one batch (no shadows, slot of the land material) and the near ones as meshes', async () => {
    const { root, land, ground, tile } = setup();
    const a = tile(1, 2, 'mid');
    const b = tile(2, 2, 'mid');
    const oa = await ground.build(a, 'mid', {});
    const ob = await ground.build(b, 'mid', {});
    // built, not shown: the hidden mesh under it carries the bytes for the upload allowance
    expect(oa.isGroup).toBe(true);
    expect(oa.children.length).toBe(1);
    expect(oa.children[0].visible).toBe(false);
    a.group.add(oa);
    b.group.add(ob);
    const batches = root.children.filter((o) => o instanceof BatchedMesh);
    expect(batches.length).toBe(1);
    const bm = batches[0];
    expect(bm.instanceCount).toBe(2);
    expect(bm.material).toBe(land);
    expect(bm.castShadow).toBe(false);
    expect(bm.receiveShadow).toBe(true);
    expect(bm.userData.materialSlot).toBe('land');
    expect(oa.children.length).toBe(0); // the batch has its copy
    const m = new (bm.matrixWorld.constructor)();
    bm.getMatrixAt(ob.userData.midGround.handle.instance, m);
    expect([m.elements[12], m.elements[14]]).toEqual([500, -500]);
    // a tile that leaves gives its slot back; the last one takes the batch with it
    a.group.remove(oa);
    ground.dispose(oa);
    expect(bm.instanceCount).toBe(1);
    b.group.remove(ob);
    ground.dispose(ob);
    expect(root.children.filter((o) => o instanceof BatchedMesh).length).toBe(0);
    // the near level is a mesh of its own, as before
    const n = tile(3, 3, 'near');
    const on = await ground.build(n, 'near', {});
    expect(on.isMesh).toBe(true);
    expect(on.userData.materialSlot).toBe('land');
  });
});
