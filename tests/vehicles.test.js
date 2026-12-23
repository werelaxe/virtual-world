/**
 * Road vehicles: the catalog (life.md §3.1-3.3), the procedural bodies at three levels and their packing for the
 * batch renderer (src/sim/vehicles/).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { Rng } from '../src/core/rng.js';
import {
  BODY,
  BODY_INDEX,
  MOVING_SHARES,
  PARKED_SHARES,
  COLOURS,
  LIVERY,
  MAT,
  pickMovingVehicle,
  pickParkedVehicle,
  pickColour,
  taxiShare,
  pickDirt,
  frontAxleZ,
  rearAxleZ,
  wheelX,
} from '../src/sim/vehicles/catalog.js';
import { LOD_DEFS, buildBody, buildAllLods, packLod } from '../src/sim/vehicles/build.js';
import { build as workerBuild } from '../src/workers/tasks/vehicles.js';

describe('vehicle catalog', () => {
  it('has the body types with sane dimensions', () => {
    expect(BODY.length).toBe(28);
    for (const b of BODY) {
      expect(BODY_INDEX[b.id]).toBe(BODY.indexOf(b));
      // the motorcycles, working machines and coaches of special.js: tests/traffic.special.test.js
      if (b.build) continue;
      expect(b.L).toBeGreaterThan(3);
      expect(b.L).toBeLessThan(b.id === 'limo' ? 10 : 8.5); // (the stretch limousine of the newlyweds, life.md 3.3)
      expect(b.W).toBeGreaterThan(1.5);
      expect(b.W).toBeLessThan(2.6);
      expect(b.H).toBeGreaterThan(1.3);
      expect(b.H).toBeLessThan(3.6);
      // the axles are inside the body, the front one ahead of the rear one
      expect(frontAxleZ(b)).toBeGreaterThan(-b.L / 2);
      expect(rearAxleZ(b)).toBeLessThan(b.L / 2);
      expect(rearAxleZ(b) - frontAxleZ(b)).toBeCloseTo(b.wb, 6);
      expect(wheelX(b)).toBeGreaterThan(0.4);
      expect(wheelX(b) + b.ww / 2).toBeLessThanOrEqual(b.W / 2 + 1e-6);
    }
  });

  it('every share names a body type', () => {
    for (const k of Object.keys(MOVING_SHARES)) expect(BODY_INDEX[k]).toBeGreaterThanOrEqual(0);
    for (const k of Object.keys(PARKED_SHARES)) expect(BODY_INDEX[k]).toBeGreaterThanOrEqual(0);
    expect(PARKED_SHARES.truck).toBe(0);
  });

  it('is deterministic for a seed', () => {
    const a = pickMovingVehicle(new Rng(42), { hour: 13 });
    const b = pickMovingVehicle(new Rng(42), { hour: 13 });
    expect(a).toEqual(b);
    const c = pickParkedVehicle(new Rng(7), { tier: 'C' });
    const d = pickParkedVehicle(new Rng(7), { tier: 'C' });
    expect(c).toEqual(d);
  });

  it('draws the moving mix in the shares of life.md §3.1', () => {
    const rng = new Rng(1);
    const N = 30000;
    const count = new Array(BODY.length).fill(0);
    let taxis = 0;
    let liveried = 0;
    for (let i = 0; i < N; i++) {
      const l = pickMovingVehicle(rng, { hour: 13 });
      count[l.type]++;
      if (BODY[l.type].id === 'taxi' || BODY[l.type].id === 'taxix') taxis++;
      if (l.livery !== LIVERY.NONE) liveried++;
    }
    // taxis 15 % by day, the rest in the table's proportions
    expect(taxis / N).toBeGreaterThan(0.12);
    expect(taxis / N).toBeLessThan(0.18);
    const rest = N - taxis - count[BODY_INDEX.police] - count[BODY_INDEX.ambulance];
    let total = 0;
    for (const k in MOVING_SHARES) total += MOVING_SHARES[k];
    for (const k of ['sedan', 'crossover', 'suv', 'bigsedan']) {
      const want = MOVING_SHARES[k] / total;
      expect(count[BODY_INDEX[k]] / rest).toBeGreaterThan(want * 0.85);
      expect(count[BODY_INDEX[k]] / rest).toBeLessThan(want * 1.15);
    }
    expect(liveried).toBeGreaterThan(taxis);
  });

  it('has more taxis at night', () => {
    expect(taxiShare(13)).toBeCloseTo(0.15, 6);
    expect(taxiShare(3)).toBeCloseTo(0.6, 6);
    expect(taxiShare(23)).toBeGreaterThan(0.15);
    expect(taxiShare(23)).toBeLessThan(0.6);
  });

  it('paints in the colour shares of life.md §3.2', () => {
    const rng = new Rng(3);
    const byHex = new Map();
    COLOURS.forEach((c, i) => c.hex.forEach((h) => byHex.set(h, i)));
    const n = new Array(COLOURS.length).fill(0);
    const N = 20000;
    for (let i = 0; i < N; i++) n[byHex.get(pickColour(rng, 'sedan'))]++;
    let wsum = 0;
    for (const c of COLOURS) wsum += c.w;
    COLOURS.forEach((c, i) => {
      if (c.w < 5) return;
      expect(n[i] / N).toBeGreaterThan((c.w / wsum) * 0.85);
      expect(n[i] / N).toBeLessThan((c.w / wsum) * 1.15);
    });
    // vans: 60 % white before the table
    let white = 0;
    for (let i = 0; i < N; i++) if (byHex.get(pickColour(rng, 'van')) === 0) white++;
    expect(white / N).toBeGreaterThan(0.62);
  });

  it('dirties cars in winter', () => {
    const rng = new Rng(5);
    let winter = 0;
    let summer = 0;
    for (let i = 0; i < 2000; i++) {
      winter += pickDirt(rng, 20, 0);
      summer += pickDirt(rng, 190, 0);
    }
    expect(winter / 2000).toBeGreaterThan(0.4);
    expect(summer / 2000).toBeLessThan(0.15);
  });

  it('parks no trucks', () => {
    const rng = new Rng(9);
    for (let i = 0; i < 5000; i++) expect(BODY[pickParkedVehicle(rng, { tier: 'C' }).type].id).not.toBe('truck');
  });
});

describe('vehicle geometry', () => {
  let lods;
  beforeAll(() => {
    lods = buildAllLods(BODY);
  });

  it('builds every type at every level within the triangle budget', () => {
    expect(lods.length).toBe(LOD_DEFS.length);
    // near: the rounded, auto-smoothed body of the second pass (about 3 600 at most; a near car is within 45 m)
    const limits = [3700, 900, 120];
    lods.forEach((lod, li) => {
      lod.perType.forEach((t) => {
        expect(t.tris).toBeGreaterThan(li === 2 ? 10 : 300);
        expect(t.tris).toBeLessThanOrEqual(limits[li]);
        expect(t.pos.length).toBe(t.tris * 9);
        expect(t.nrm.length).toBe(t.pos.length);
        expect(t.code.length).toBe(t.tris * 3);
      });
    });
    // fewer triangles at each level
    for (let k = 0; k < BODY.length; k++) {
      expect(lods[1].perType[k].tris).toBeLessThan(lods[0].perType[k].tris);
      expect(lods[2].perType[k].tris).toBeLessThan(lods[1].perType[k].tris);
    }
  });

  it('gives the near level its close-up parts (plates, door handles, mirror glass), the others none', () => {
    const has = (t, m) => t.code.some((c) => c % 16 === m);
    for (let k = 0; k < BODY.length; k++) {
      const near = lods[0].perType[k];
      if (!BODY[k].build) {
        expect(has(near, MAT.PLATE)).toBe(true);
        expect(has(near, MAT.HANDLE)).toBe(true);
        expect(has(near, MAT.CHROME)).toBe(true);
      }
      for (const li of [1, 2]) {
        expect(has(lods[li].perType[k], MAT.PLATE)).toBe(false);
        expect(has(lods[li].perType[k], MAT.HANDLE)).toBe(false);
      }
    }
  });

  it('keeps every body inside its footprint, on the ground, with finite unit normals', () => {
    BODY.forEach((b, k) => {
      for (const lod of lods) {
        const t = lod.perType[k];
        let minY = Infinity;
        let maxY = -Infinity;
        let maxX = 0;
        let maxZ = 0;
        let worstNormal = 0;
        for (let v = 0; v < t.pos.length; v += 3) {
          // the water a washing truck throws, and a snow blade wider than the truck, reach out of the footprint
          if (Math.abs(t.code[v / 3] - MAT.SPRAY) < 0.1 || b.id === 'plough') continue;
          maxX = Math.max(maxX, Math.abs(t.pos[v]));
          maxZ = Math.max(maxZ, Math.abs(t.pos[v + 2]));
          minY = Math.min(minY, t.pos[v + 1]);
          maxY = Math.max(maxY, t.pos[v + 1]);
          const n = Math.hypot(t.nrm[v], t.nrm[v + 1], t.nrm[v + 2]);
          // NaN fails this as well: Math.max(x, NaN) is NaN
          worstNormal = Math.max(worstNormal, Math.abs(n - 1));
        }
        // mirrors stand out of the body by a hand's width
        if (b.id === 'plough') continue;
        expect(maxX).toBeLessThanOrEqual(b.W / 2 + (b.build ? 0.4 : 0.25));
        expect(maxZ).toBeLessThanOrEqual(b.L / 2 + (b.build ? 0.2 : 0.05));
        // the shader normalises; averaged normals may be a little short
        expect(worstNormal).toBeLessThan(0.08);
        expect(minY).toBeGreaterThanOrEqual(-0.01);
        expect(minY).toBeLessThan(0.05);
        // roof lamps and light bars may rise above the catalogue height
        expect(maxY).toBeGreaterThan(b.H * 0.9);
        expect(maxY).toBeLessThan(b.H + 0.35);
      }
    });
  });

  it('winds every triangle to face where its normals point, with no stray triangles across the body', () => {
    BODY.forEach((b, k) => {
      for (const lod of lods) {
        const t = lod.perType[k];
        const p = t.pos;
        let inverted = 0;
        let area = 0;
        let stray = 0;
        const tris = t.pos.length / 9;
        for (let q = 0; q < tris; q++) {
          const o = q * 9;
          const ux = p[o + 3] - p[o];
          const uy = p[o + 4] - p[o + 1];
          const uz = p[o + 5] - p[o + 2];
          const vx = p[o + 6] - p[o];
          const vy = p[o + 7] - p[o + 1];
          const vz = p[o + 8] - p[o + 2];
          const fx = uy * vz - uz * vy;
          const fy = uz * vx - ux * vz;
          const fz = ux * vy - uy * vx;
          const a = Math.hypot(fx, fy, fz) / 2;
          let d = 0;
          for (let j = 0; j < 3; j++) d += fx * t.nrm[o + j * 3] + fy * t.nrm[o + j * 3 + 1] + fz * t.nrm[o + j * 3 + 2];
          area += a;
          if (d < 0) inverted += a;
          // a triangle longer than the body is wide joins vertices of different parts; the boxes of the far
          // level, a truck's chassis and the contact shadow under the body (MAT.UNDER) are the only long ones
          const m = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz));
          if (m > Math.max(b.W, 2.6) + 0.3 && !lod.name.startsWith('far') && t.code[q * 3] % 16 !== MAT.UNDER) stray++;
        }
        expect(inverted / area).toBeLessThan(0.01);
        if (!b.build) expect(stray).toBe(0);
      }
    });
  });

  it('is deterministic', () => {
    const a = buildBody(BODY[0], LOD_DEFS[0]);
    const b = buildBody(BODY[0], LOD_DEFS[0]);
    expect(a.tris).toBe(b.tris);
    expect(Array.from(a.pos.slice(0, 300))).toEqual(Array.from(b.pos.slice(0, 300)));
  });

  it('packs a level into fixed-size vertex textures padded with degenerate vertices', () => {
    const p = packLod(lods[1], 256);
    let maxV = 0;
    for (const t of lods[1].perType) maxV = Math.max(maxV, t.code.length);
    expect(p.vertices).toBe(maxV);
    expect(p.rows).toBe(Math.ceil(maxV / 256));
    expect(p.pos.length).toBe(256 * p.rows * BODY.length * 4);
    // the first vertex of type 3, its code in w
    const base = 3 * p.rows * 256 * 4;
    const t = lods[1].perType[3];
    expect(p.pos[base]).toBeCloseTo(t.pos[0], 6);
    expect(p.pos[base + 3]).toBe(t.code[0]);
    // padding: at the origin
    const n = t.code.length;
    if (n < p.rows * 256) {
      const o = base + n * 4;
      expect(p.pos[o]).toBe(0);
      expect(p.pos[o + 1]).toBe(0);
      expect(p.pos[o + 2]).toBe(0);
    }
  });

  it('builds in the worker task', () => {
    const r = workerBuild({ width: 512 });
    expect(r.lods.length).toBe(3);
    expect(r.lods[0].width).toBe(512);
    expect(r.lods[0].tris.length).toBe(BODY.length);
  });
});
