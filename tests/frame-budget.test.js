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
import { projectedBoxRadius } from '../src/world/landmark/screenSize.js';
import { Cascades, nearShadowsOnly, castsFarShadow } from '../src/render/sky/cascades.js';
import { WaterVisibility } from '../src/world/water/reflection.js';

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
