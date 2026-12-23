import { describe, it, expect } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { listIds, loadModule, loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, toLocal, toWorld, worldToLocal, azimuthOf, outlineOf, orientedBox, kitRing } from '../src/world/landmark/frame.js';
import { setReplaced, stripTile, isReplaced } from '../src/world/landmark/replace.js';

const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };

describe('landmark frame', () => {
  const f = frameOf({ at: { e: 100, n: 50 }, facing: 90 }, CONST);
  it('local +z points along the facing azimuth', () => {
    // facing east: local +z goes to world +x
    const [x, z] = toWorld(f, 0, 10);
    expect(x - f.x).toBeCloseTo(10, 6);
    expect(z - f.z).toBeCloseTo(0, 6);
    expect(azimuthOf(f, 0, 1)).toBeCloseTo(90, 6);
    // local +x is to the right of a viewer looking at the facade (who looks west): north
    expect(azimuthOf(f, 1, 0)).toBeCloseTo(0, 6);
  });
  it('round-trips planar, local and world', () => {
    const [x, z] = toLocal(f, 123.4, 61.2);
    const [X, Z] = toWorld(f, x, z);
    expect(X).toBeCloseTo(123.4, 6);
    expect(Z).toBeCloseTo(-61.2, 6);
    const [x2, z2] = worldToLocal(f, X, Z);
    expect(x2).toBeCloseTo(x, 6);
    expect(z2).toBeCloseTo(z, 6);
  });
  it('anchors by lat/lon and ground', () => {
    const g = frameOf({ at: { lat: 59.93903, lon: 30.31577 }, facing: 0, ground: 'road' }, CONST);
    expect(g.e).toBeCloseTo(0, 6);
    expect(g.n).toBeCloseTo(0, 6);
    expect(g.y).toBe(0);
    expect(frameOf({ at: { e: 0, n: 0 } }, CONST).y).toBe(0.15);
  });
  it('orients boxes and rings', () => {
    const ring = [[0, 0], [10, 0], [10, 4], [0, 4]];
    const b = orientedBox(ring);
    expect(b.w).toBeCloseTo(10, 6);
    expect(b.d).toBeCloseTo(4, 6);
    expect(b.cx).toBeCloseTo(5, 6);
    expect(b.cz).toBeCloseTo(2, 6);
    // kit order: left to right seen from outside = clockwise seen from above (+y) in x-z
    const k = kitRing(ring);
    let a = 0;
    for (let i = 0; i < k.length; i++) a += k[i][0] * k[(i + 1) % k.length][1] - k[(i + 1) % k.length][0] * k[i][1];
    expect(a).toBeLessThan(0);
  });
  it('turns an outline file into local outlines with outward edges', () => {
    const side = { volumes: [{ id: 7, h: 20, ring: [[90, 40], [110, 40], [110, 60], [90, 60]] }, { id: 8, b: 7, h: 30, mh: 20, ring: [[95, 45], [105, 45], [105, 55], [95, 55]] }] };
    const o = outlineOf(f, side, 7);
    expect(o.parts.length).toBe(1);
    expect(o.box.w).toBeCloseTo(20, 6);
    for (const e of o.edges) {
      // the normal points away from the centre of the square (the anchor)
      expect(e.normal[0] * e.mid[0] + e.normal[1] * e.mid[1]).toBeGreaterThan(0);
    }
    const az = o.edges.map((e) => Math.round(e.azimuth)).sort((p, q) => p - q);
    expect(az).toEqual([0, 90, 180, 270]);
  });
});

describe('replacing generic buildings', () => {
  it('strips replaced buildings, their parts and the furniture of clear zones', () => {
    setReplaced({ replaced: [-5, 11], zones: [{ e: 260, n: 10, r: 20, props: ['lamp'], barriers: true }], tileSize: 250 });
    const tile = {
      buildings: [{ id: -5 }, { id: 3 }],
      parts: [{ id: 11, b: 3 }, { id: 12, b: -5 }, { id: 13, b: 3 }],
      // tile 1_0 starts at e = 250: (10 m, 10 m) is inside the zone, (100 m, 100 m) is not
      props: [{ k: 'lamp', x: 1000, y: 1000 }, { k: 'tree', x: 1000, y: 1000 }, { k: 'lamp', x: 10000, y: 10000 }],
      barriers: [{ k: 'fence', pl: [500, 500, 1500, 1500] }, { k: 'fence', pl: [500, 500, 9000, 9000] }],
    };
    stripTile(tile, '1_0');
    expect(tile.buildings.map((b) => b.id)).toEqual([3]);
    expect(tile.parts.map((p) => p.id)).toEqual([13]);
    expect(tile.props.map((p) => p.k + p.x)).toEqual(['tree1000', 'lamp10000']);
    expect(tile.barriers.length).toBe(1);
    expect(isReplaced(-5)).toBe(true);
    expect(isReplaced(3)).toBe(false);
    setReplaced({});
    const t2 = { buildings: [{ id: -5 }] };
    stripTile(t2, '0_0');
    expect(t2.buildings.length).toBe(1);
  });
});

describe('landmark models', () => {
  const ids = listIds('spb');
  it('finds the models of the city', () => {
    expect(ids).toContain('alexander-column');
  });

  for (const id of ids) {
    it(`${id}: meta and every level build`, async () => {
      const mod = await loadModule('spb', id);
      expect(mod).toBeTruthy();
      const meta = mod.meta;
      expect(meta.id).toBe(id);
      expect(Number.isFinite(meta.at.e) || Number.isFinite(meta.at.lat)).toBe(true);
      expect(Number.isFinite(meta.facing)).toBe(true);
      const side = await loadSidecar('spb', id);
      for (const osm of meta.replaces || []) expect(side && side.volumes.some((v) => v.id === osm)).toBe(true);
      const out = {};
      for (const lod of ['near', 'mid', 'far']) {
        const r = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'far' });
        out[lod] = r;
        expect(r.main).toBeTruthy();
        expect(r.main.triangles).toBeGreaterThan(0);
        // every index in range, normals unit length, colours and kinds valid
        const n = r.main.count;
        let maxIdx = 0;
        for (const i of r.main.index) if (i > maxIdx) maxIdx = i;
        expect(maxIdx).toBeLessThan(n);
        let badKind = 0, badPos = 0;
        for (let i = 0; i < n * 4; i += 4) if (!(r.main.attributes.aMat[i] < 16)) badKind++;
        for (const v of r.main.attributes.position) if (!Number.isFinite(v)) badPos++;
        expect(badKind).toBe(0);
        expect(badPos).toBe(0);
        // no vertex without a normal (it is NaN in the shader and blacks out the post-processed frame)
        const nrm = r.main.attributes.normal;
        let zero = 0;
        for (let i = 0; i < nrm.length; i += 3) if (nrm[i] === 0 && nrm[i + 1] === 0 && nrm[i + 2] === 0) zero++;
        expect(zero).toBe(0);
      }
      // budgets: near up to 300k, mid about a tenth of near, far 1-2k
      expect(out.near.tris).toBeLessThan(300000);
      expect(out.mid.tris).toBeLessThan(out.near.tris * 0.2);
      expect(out.far.tris).toBeLessThan(2500);
      expect(out.far.collision.segs.length).toBeGreaterThan(0);
    }, 60000);
  }

  it('alexander-column: proportions of the dossier', async () => {
    const r = await buildLandmark({ city: 'spb', id: 'alexander-column', lod: 'near', constants: CONST, collision: true });
    const b = r.bounds;
    // 47.5 m to the top of the cross
    expect(b[4]).toBeGreaterThan(47);
    expect(b[4]).toBeLessThan(48.2);
    // the fence is 16.5 m square, the candelabra stand outside its corners
    expect(b[3] - b[0]).toBeGreaterThan(20);
    // the inscription is a text item of the reliefs (the years on the shield are carved in theirs)
    const reliefs = await buildLandmark({ city: 'spb', id: 'alexander-column-reliefs', lod: 'near', constants: CONST, collision: false });
    expect(reliefs.items.filter((i) => i.type === 'text').map((i) => i.text).join('|')).toContain('БЛАГОДАРНАЯ');
    // collision: walkable steps under 0.55 m each and the fence
    expect(r.collision.tris.length / 9).toBeGreaterThan(10);
    expect(r.collision.segGrid).toBeTruthy();
  }, 60000);
});
