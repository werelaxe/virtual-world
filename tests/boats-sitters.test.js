/**
 * The passengers of the boats from forty metres on (src/sim/boats/figures.js `putSitter`): light enough that a flotilla
 * at an open bridge fits the triangle budget, and the same people as at the close level.
 */
import { describe, it, expect } from 'vitest';
import { Matrix4, PerspectiveCamera, Scene } from 'three';
import { Rng } from '../src/core/rng.js';
import { Soup, CODE, PERSON_FROM } from '../src/sim/boats/kit.js';
import { putFigure, putSitter, somebody } from '../src/sim/boats/figures.js';
import { buildModel, LEVELS } from '../src/sim/boats/models.js';
import { BoatBatch, withoutPeople } from '../src/sim/boats/batch.js';
import { TYPES } from '../src/sim/boats/types.js';

/** Box of the vertices of a soup, without the blanket. */
function box(g) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.p.length / 3; i++) {
    if (g.a[i * 2] === CODE.BLANKET) continue;
    for (let k = 0; k < 3; k++) {
      b[k] = Math.min(b[k], g.p[i * 3 + k]);
      b[k + 3] = Math.max(b[k + 3], g.p[i * 3 + k]);
    }
  }
  return b;
}

const people = Array.from({ length: 60 }, (_, i) => {
  const rng = new Rng(900 + i);
  return somebody(rng, { seat: 0.45, yaw: rng.pick([0, 0, Math.PI, Math.PI / 2, -0.6]), lean: rng.range(-0.14, 0.05) });
});

describe('the light sitter', () => {
  it('takes no more than ninety triangles, blanket and all, every one finite', () => {
    for (const p of people) {
      const g = new Soup();
      putSitter(g, 1, 0.8, -3, 7, p);
      expect(g.i.length / 3).toBeLessThanOrEqual(90);
      expect(g.p.every(Number.isFinite) && g.n.every(Number.isFinite)).toBe(true);
      expect(g.a.filter((_, i) => i % 2 === 0).includes(CODE.BLANKET)).toBe(true);
    }
  });

  it('sits where the full figure sits, as tall and as wide, facing the same way', () => {
    for (const p of people) {
      const far = new Soup();
      const near = new Soup();
      putSitter(far, 1, 0.8, -3, 7, p);
      putFigure(near, 2, 1, 0.8, -3, 7, p);
      const a = box(far);
      const b = box(near);
      expect(Math.abs(a[4] - b[4]), 'top of the head').toBeLessThan(0.09);
      expect(a[1], 'soles').toBeGreaterThan(0.79);
      for (const k of [0, 2, 3, 5]) expect(Math.abs(a[k] - b[k]), `side ${k}`).toBeLessThan(0.24);
    }
  });

  it('is wound outwards', () => {
    let wrong = 0;
    let all = 0;
    for (const p of people) {
      const g = new Soup();
      putSitter(g, 0, 0, 0, 1, p);
      const I = g.i;
      for (let t = 0; t < I.length; t += 3) {
        const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
        const e = [0, 1, 2].map((k) => g.p[b * 3 + k] - g.p[a * 3 + k]);
        const f = [0, 1, 2].map((k) => g.p[c * 3 + k] - g.p[a * 3 + k]);
        const x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        const d = [0, 1, 2].reduce((q, k) => q + x[k] * (g.n[a * 3 + k] + g.n[b * 3 + k] + g.n[c * 3 + k]), 0);
        all++;
        if (d < 0) wrong++;
      }
    }
    expect(wrong / all).toBeLessThan(0.002);
  });

  it('keeps every passenger of the close level on board, and makes the middle level light', () => {
    // what a flotilla by an open bridge is made of; before, 35 541, 15 427 and 22 101
    for (const [id, most] of [['neva', 16000], ['fontanka', 8000], ['moika', 10000]]) {
      const seats = (lod) => {
        const m = buildModel(TYPES[id], lod);
        const s = new Set();
        const n = m.position.length / 3;
        const step = m.aux.length / n;
        for (let i = 0; i < n; i++) if (m.aux[i * step] === CODE.TOP) s.add(m.aux[i * step + 1]);
        return { s, tris: m.triangles };
      };
      const a = seats(0);
      const b = seats(1);
      expect(b.tris, id).toBeLessThan(most);
      expect(b.s.size, id).toBeGreaterThan(20);
      for (const n of b.s) expect(a.s.has(n), `${id} ${n}`).toBe(true);
    }
  }, 60000);
});

describe('the passes of the boats', () => {
  const uniform = { value: 0 };
  const ctx = { scene: new Scene(), env: { uniforms: new Proxy({}, { get: () => uniform }) } };
  const models = { launch: [], runabout: [] };
  for (const id in models) for (let lod = 0; lod < LEVELS; lod++) models[id].push(buildModel(TYPES[id], lod));
  const B = new BoatBatch(ctx, models, { capacity: 8 });
  const at = new Matrix4();
  const add = (type, lod, x) => {
    const id = B.add(type, lod);
    B.mesh.setMatrixAt(id, at.makeTranslation(x, 0, -60));
    return id;
  };
  add('launch', 0, -10);
  add('launch', 1, 0);
  add('runabout', 2, 10);
  B.setVisible(add('launch', 0, 5), false);
  const t = (id, lod) => models[id][lod].triangles;
  const own = t('launch', 0) + t('launch', 1) + t('runabout', 2);
  /** Triangles a pass would draw. */
  const drawn = (pass) => {
    const camera = new PerspectiveCamera(60, 1.7, 0.1, 1000);
    camera.updateMatrixWorld();
    if (pass === 'mirror') camera.userData.waterReflection = true;
    B.mesh.updateMatrixWorld();
    if (pass === 'shadow') B.mesh.onBeforeShadow({}, B.mesh, camera, camera, B.mesh.geometry, B.mesh.customDepthMaterial, null);
    else B.mesh.onBeforeRender({}, ctx.scene, camera, B.mesh.geometry, B.mesh.material, null);
    let n = 0;
    for (let i = 0; i < B.mesh._multiDrawCount; i++) n += B.mesh._multiDrawCounts[i];
    return n / 3;
  };

  it('mirrors every boat in the water one level coarser, and draws the frame from its own', () => {
    expect(drawn('frame')).toBe(own);
    expect(drawn('mirror')).toBe(t('launch', 1) + t('launch', 2) + t('runabout', 2));
    // ... and nothing of it stays behind
    expect(drawn('frame')).toBe(own);
  });

  it('casts the shadow of a farther boat without the people on it', () => {
    const bare = withoutPeople(models.launch[1]);
    expect(bare.triangles).toBeLessThan(t('launch', 1) * 0.65);
    expect(bare.triangles).toBeGreaterThan(50);
    expect(drawn('shadow')).toBe(t('launch', 1) + bare.triangles + t('runabout', 2));
    expect(drawn('frame')).toBe(own);
  });

  it('leaves out the people and nothing else', () => {
    const m = models.launch[1];
    const bare = withoutPeople(m);
    let people = 0;
    for (let k = 0; k < m.index.length; k += 3) if (m.aux[m.index[k] * 2] >= PERSON_FROM) people++;
    expect(bare.triangles).toBe(m.triangles - people);
    expect(bare.index.length).toBe(bare.triangles * 3);
    const n = bare.position.length / 3;
    expect([bare.normal.length / 4, bare.color.length / 4, bare.uv.length / 2, bare.aux.length / 2]).toEqual([n, n, n, n]);
    expect(Math.max(...bare.index)).toBe(n - 1);
    // the first triangle is still where it was
    const first = m.index.findIndex((v, k) => k % 3 === 0 && m.aux[v * 2] < PERSON_FROM);
    for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) expect(bare.position[bare.index[k] * 3 + c]).toBe(m.position[m.index[first + k] * 3 + c]);
  });
});
