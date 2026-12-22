import { describe, it, expect, vi } from 'vitest';
import { createKit } from '../src/world/landmark/kit/index.js';
import { trubetskoy } from '../src/world/landmark/ext/equestrian/trubetskoy.js';
import { thunderStone, topAt, INSCR } from '../src/world/landmark/ext/equestrian/thunder-stone.js';

// the near level of each monument is about 300 000 triangles of carved bronze: seconds each, more on a shared machine
vi.setConfig({ testTimeout: 180000 });

const IDS = ['bronze-horseman', 'nicholas-monument', 'peter-castle-monument', 'alexander-nevsky-monument'];
const load = (id) => import(`../src/cities/spb/landmarks/${id}.js`);
const draw = (mod, lod) => mod.build(createKit(), { lod, quality: 1, seed: 1 });

/** The first fault in what a Geo holds (a NaN here blacks out the whole frame), and its box. */
function look(g) {
  let fault = '';
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.nv && !fault; i++) {
    for (let a = 0; a < 3; a++) {
      const v = g.pos[i * 3 + a];
      if (!Number.isFinite(v)) fault = `position of vertex ${i}`;
      box[a] = Math.min(box[a], v);
      box[a + 3] = Math.max(box[a + 3], v);
    }
    const l = Math.hypot(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]);
    if (!(Math.abs(l - 1) < 2e-3)) fault = `normal of vertex ${i}: length ${l}`;
  }
  return { fault, box };
}

describe('equestrian monuments', () => {
  for (const id of IDS) {
    it(`${id}: three sound levels within the budget, one silhouette`, async () => {
      const mod = await load(id);
      const near = draw(mod, 'near'), mid = draw(mod, 'mid'), far = draw(mod, 'far');
      const seen = { near: look(near), mid: look(mid), far: look(far) };
      for (const [lod, s] of Object.entries(seen)) expect(`${lod}: ${s.fault}`).toBe(`${lod}: `);
      expect(near.tris).toBeLessThan(300000);
      expect(near.tris).toBeGreaterThan(150000); // carved, not a stand-in
      expect(mid.tris).toBeLessThan(near.tris * 0.2);
      expect(far.tris).toBeLessThan(2500);
      // the same group from afar: no head, crest or tail lost with the detail
      const [, n0, , , n1] = seen.near.box;
      expect(n1).toBeGreaterThan(mod.meta.height - 0.7);
      expect(n1).toBeLessThan(mod.meta.height + 0.7);
      for (const s of [seen.mid, seen.far]) {
        expect(Math.abs(s.box[4] - n1)).toBeLessThan(0.45);
        for (const a of [0, 2, 3, 5]) expect(Math.abs(s.box[a] - seen.near.box[a])).toBeLessThan(1.3);
      }
      expect(n0).toBeLessThan(0.05);
    });
  }

  it('draws the same bronze every time', async () => {
    for (const id of ['bronze-horseman', 'nicholas-monument']) {
      const mod = await load(id);
      const a = draw(mod, 'mid'), b = draw(mod, 'mid');
      expect(b.nv).toBe(a.nv);
      let d = 0;
      for (let i = 0; i < a.nv * 3; i++) if (a.pos[i] !== b.pos[i]) d++;
      expect(d).toBe(0);
    }
  });

  it('Alexander III: a heavy horse on four legs, the rider upright, at every level', () => {
    const tris = {};
    for (const lod of ['near', 'mid', 'far']) {
      const k = createKit(), g = k.geo({ lod });
      g.mat(k.mat(k.KIND.patina, '#4C5A50'));
      trubetskoy(g);
      const s = look(g);
      expect(`${lod}: ${s.fault}`).toBe(`${lod}: `);
      expect(s.box[4]).toBeGreaterThan(3.2);
      expect(s.box[4]).toBeLessThan(4.6);
      tris[lod] = g.tris;
    }
    expect(tris.near).toBeLessThan(170000);
    expect(tris.mid).toBeLessThan(tris.near * 0.2);
    expect(tris.far).toBeLessThan(2300);
  });
});

describe('the Thunder Stone', () => {
  const C = thunderStone();
  it('carries the letters on two flat planes', () => {
    for (const side of [-1, 1]) for (let z = INSCR.z - 1.35; z <= INSCR.z + 1.4; z += 0.25) for (const y of [3.55, INSCR.y, 4.35]) {
      const p = [side * INSCR.x(y), y, z];
      // the letters stand 2 cm proud: the granite must neither swallow them nor leave them hanging
      expect(Math.abs(C.at(...p))).toBeLessThan(0.03);
    }
  });
  it('is a wave: a nose over a hollow, a back that runs down to the ground', () => {
    expect(C.at(0, 4.4, 4.3)).toBeLessThan(0); // the nose
    expect(C.at(0, 3.0, 4.3)).toBeGreaterThan(0); // the hollow under it
    expect(C.at(0, 1.2, 4.3)).toBeLessThan(0); // the block in front
    for (let z = -8; z < 0; z += 0.5) expect(topAt(z + 0.5)).toBeGreaterThan(topAt(z));
    expect(topAt(0.5)).toBeGreaterThan(5);
  });
});
