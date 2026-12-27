/**
 * Cars seen from beside them: the number plates each car composes from its seed, the old Zhiguli in the mix, the
 * close-up level of the geometry (src/sim/vehicles/close.js) and which vehicles get it.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng.js';
import { BODY, BODY_INDEX, MAT, MOVING_SHARES, OLD_COLOURS, PARKED_SHARES, pickMovingVehicle, pickParkedVehicle } from '../src/sim/vehicles/catalog.js';
import { LOD_DEFS, buildBody } from '../src/sim/vehicles/build.js';
import { buildClose, buildCloseLod, hasClose, packCloseLod, toHalf } from '../src/sim/vehicles/close.js';
import { Nearest } from '../src/sim/vehicles/nearest.js';
import { PLATE_LETTERS, PLATE_REGIONS, TYPE_TEXELS, VehicleBatch, plateOf, plateRegions, typeParams } from '../src/sim/vehicles/batch.js';
import { buildClose as workerBuildClose } from '../src/workers/tasks/vehicles.js';
import spb from '../src/cities/spb/index.js';
import msk from '../src/cities/msk/index.js';

const BATCH_SRC = readFileSync(fileURLToPath(new URL('../src/sim/vehicles/batch.js', import.meta.url)), 'utf8');

describe('number plates', () => {
  const table = plateRegions(spb.plates);

  it('have the Russian format: a letter, three digits, two letters and the region', () => {
    const rng = new Rng(11);
    for (let i = 0; i < 2000; i++) {
      const p = plateOf(rng.next(), table);
      expect(p.text).toMatch(new RegExp(`^[${PLATE_LETTERS}] \\d{3} [${PLATE_LETTERS}]{2} \\d{2,3}$`));
    }
    // only the twelve letters that have a Latin twin
    expect(PLATE_LETTERS).toBe('АВЕКМНОРСТУХ');
  });

  it('are the car\'s own: the same from the same seed, different between cars', () => {
    expect(plateOf(0.3712, table)).toEqual(plateOf(0.3712, table));
    const rng = new Rng(5);
    const seen = new Set();
    const N = 4000;
    for (let i = 0; i < N; i++) seen.add(plateOf(rng.next(), table).text);
    // (the old atlas held 56 plates for the whole city)
    expect(seen.size).toBeGreaterThan(N * 0.985);
  });

  it('use every letter and every digit', () => {
    const rng = new Rng(9);
    const letters = new Set();
    const digits = new Set();
    const triples = new Set();
    for (let i = 0; i < 20000; i++) {
      const p = plateOf(rng.next(), table);
      for (const c of p.letters) letters.add(c);
      for (const c of p.digits) digits.add(c);
      triples.add(p.digits);
    }
    expect(letters.size).toBe(12);
    expect(digits.size).toBe(10);
    // no sign follows from the others: every number from 000 to 999 turns up
    expect(triples.size).toBe(1000);
  });

  it('carry the regions of Petersburg, the region around it now and then, a visitor seldom (life.md §3.2)', () => {
    expect(table.length).toBe(PLATE_REGIONS);
    const rng = new Rng(3);
    const count = {};
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const r = plateOf(rng.next(), table).region;
      count[r] = (count[r] || 0) + 1;
    }
    const share = (...codes) => codes.reduce((a, c) => a + (count[c] || 0), 0) / N;
    expect(share('78', '98', '178', '198')).toBeGreaterThan(0.62);
    expect(share('78', '98', '178', '198')).toBeLessThan(0.8);
    expect(share('47', '147')).toBeGreaterThan(0.17);
    expect(share('47', '147')).toBeLessThan(0.3);
    const guests = 1 - share('78', '98', '178', '198', '47', '147');
    expect(guests).toBeGreaterThan(0.03);
    expect(guests).toBeLessThan(0.1);
    for (const g of spb.plates.guests) expect(count[g] || 0).toBeGreaterThan(0);
  });

  it('take the list of another city as it stands', () => {
    const t = plateRegions(msk.plates);
    expect(t).toEqual(msk.plates.regions.map(Number));
    expect(plateRegions({ regions: ['77'] })).toEqual([77]);
    expect(plateRegions(null)).toEqual([99]);
    // a list longer than the table is thinned evenly, never cut
    const long = plateRegions({ regions: Array.from({ length: 200 }, (_, i) => String(i + 1)) });
    expect(long.length).toBe(PLATE_REGIONS);
    expect(long[long.length - 1]).toBeGreaterThan(190);
  });

  it('are blue with a letter and four digits on a police car', () => {
    const p = plateOf(0.28, table, true);
    expect(p.text).toMatch(new RegExp(`^[${PLATE_LETTERS}] \\d{4} \\d{2,3}$`));
  });

  it('are the same front and rear in the shader, composed from the one seed', () => {
    // (before, the rear plate was drawn from another seed than the front one)
    expect(BATCH_SRC).not.toMatch(/vvPlate\([^;]*fract\(seed \* 3\.1/);
    const calls = BATCH_SRC.match(/vvAlbedo = vvPlate\([^;]*;/g) || [];
    expect(calls.length).toBe(2);
    for (const c of calls) expect(c).toMatch(/, seed, police\);$/);
    // the twin of the JavaScript hash
    expect(BATCH_SRC).toContain('float vvPH(float seed, float k) { return fract(seed * VV_PM[int(k)] + 0.618 * k); }');
    expect(BATCH_SRC).toContain('f32(f32(f32(seed) * f32(PLATE_MULT[k])) + f32(0.618 * k))');
  });
});

describe('the old Zhiguli in the mix', () => {
  const Z = BODY_INDEX.zhiguli;

  it('is a small boxy saloon that comes last, so that the other indices stay', () => {
    expect(Z).toBe(BODY.length - 1);
    const b = BODY[Z];
    expect(b.cls).toBe('car');
    expect(b.L).toBeGreaterThan(4.0);
    expect(b.L).toBeLessThan(4.25);
    expect(b.W).toBeLessThan(1.66);
    expect(b.nose).toBeLessThan(0.15);
    expect(b.old && b.whip && b.flaps).toBe(true);
  });

  it('drives now and then: under one car in a hundred, the shares still summing to 100', () => {
    expect(Object.values(MOVING_SHARES).reduce((a, c) => a + c, 0)).toBeCloseTo(100, 6);
    expect(MOVING_SHARES.zhiguli).toBeGreaterThan(0.4);
    expect(MOVING_SHARES.zhiguli).toBeLessThan(1.5);
    expect(MOVING_SHARES.sedan + MOVING_SHARES.zhiguli).toBeCloseTo(26, 6);
    expect(PARKED_SHARES.zhiguli).toBe(MOVING_SHARES.zhiguli);
    const rng = new Rng(21);
    const N = 40000;
    let moving = 0;
    let parked = 0;
    for (let i = 0; i < N; i++) {
      if (pickMovingVehicle(rng, { hour: 13 }).type === Z) moving++;
      if (pickParkedVehicle(rng, { tier: 'C' }).type === Z) parked++;
    }
    expect(moving / N).toBeGreaterThan(0.003);
    expect(moving / N).toBeLessThan(0.013);
    expect(parked / N).toBeGreaterThan(0.003);
    expect(parked / N).toBeLessThan(0.014);
  });

  it('wears the solid paints of its years, never metallic, never a livery', () => {
    const rng = new Rng(4);
    let n = 0;
    for (let i = 0; i < 60000 && n < 60; i++) {
      const l = i % 2 ? pickMovingVehicle(rng, { hour: 13 }) : pickParkedVehicle(rng, { tier: 'B' });
      if (l.type !== Z) continue;
      n++;
      expect(OLD_COLOURS).toContain(l.colour);
      expect(l.metallic).toBe(false);
      expect(l.livery).toBe(0);
    }
    expect(n).toBeGreaterThan(20);
  });

  it('tells the shader that its lamps are plain glass', () => {
    const tp = typeParams(BODY);
    const flags = (i) => tp.data[i * TYPE_TEXELS * 4 + 9 * 4 + 3];
    expect(flags(Z)).toBe(2);
    expect(flags(BODY_INDEX.crossover) % 2).toBe(1);
    expect(flags(BODY_INDEX.sedan)).toBe(0);
    // where the wheels stand across the car and how wide they are, for the tread of the close-up tyre
    expect(tp.data[Z * TYPE_TEXELS * 4 + 10 * 4 + 3]).toBeCloseTo(BODY[Z].ww, 6);
  });
});

describe('the close-up level', () => {
  const lod = buildCloseLod(BODY);

  it('exists for the lofted cars and vans, not for the machines of special.js or the dressed wedding car', () => {
    for (const id of ['sedan', 'hatch', 'crossover', 'suv', 'bigsedan', 'estate', 'minivan', 'van', 'smallvan', 'truck', 'gazelle', 'niva', 'citycar', 'taxi', 'taxix', 'police', 'ambulance', 'zhiguli']) {
      expect(hasClose(BODY[BODY_INDEX[id]]), id).toBe(true);
      expect(lod.index[BODY_INDEX[id]], id).toBeGreaterThanOrEqual(0);
    }
    for (const id of ['moto', 'moped', 'washer', 'plough', 'sweeper', 'refuse', 'firetruck', 'coach', 'citytour', 'wedcar', 'limo']) {
      expect(lod.index[BODY_INDEX[id]], id).toBe(-1);
    }
    // one block of geometry per body that has the level, in the order of the catalogue
    const blocks = lod.index.filter((k) => k >= 0);
    expect(blocks).toEqual(blocks.map((_, i) => i));
    expect(lod.perType.length).toBe(blocks.length);
  });

  it('spends about three times the nearest level, within its budget', () => {
    for (let i = 0; i < BODY.length; i++) {
      const k = lod.index[i];
      if (k < 0) continue;
      const near = buildBody(BODY[i], LOD_DEFS[0]).tris;
      const close = lod.perType[k].tris;
      expect(close, BODY[i].id).toBeGreaterThan(near * 2);
      expect(close, BODY[i].id).toBeLessThanOrEqual(11500);
    }
  });

  it('keeps the footprint of the nearest level and has sound normals', () => {
    for (const id of ['sedan', 'crossover', 'gazelle', 'zhiguli']) {
      const b = BODY[BODY_INDEX[id]];
      const t = lod.perType[lod.index[BODY_INDEX[id]]];
      let minZ = Infinity;
      let maxZ = -Infinity;
      let maxX = 0;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let v = 0; v < t.code.length; v++) {
        const x = t.pos[v * 3];
        const y = t.pos[v * 3 + 1];
        const z = t.pos[v * 3 + 2];
        expect(Number.isFinite(x + y + z)).toBe(true);
        const n = Math.hypot(t.nrm[v * 3], t.nrm[v * 3 + 1], t.nrm[v * 3 + 2]);
        expect(n).toBeGreaterThan(0.98);
        expect(n).toBeLessThan(1.02);
        if (t.code[v] % 16 === MAT.UNDER && y < 0.05) continue; // the blob of shade on the road
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
        maxX = Math.max(maxX, Math.abs(x));
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
      expect(minZ, id).toBeGreaterThan(-b.L / 2 - 0.05);
      expect(maxZ, id).toBeLessThan(b.L / 2 + 0.05);
      expect(maxZ - minZ, id).toBeGreaterThan(b.L - 0.12);
      // the mirrors stand out of the body, nothing else does
      expect(maxX, id).toBeLessThan(b.hw + 0.32);
      expect(maxX, id).toBeGreaterThan(b.hw - 0.02);
      expect(minY, id).toBeGreaterThan(-0.02);
      // (a whip aerial stands over the roof of the old car)
      expect(maxY, id).toBeLessThan(b.H + (b.whip ? 0.25 : 0.12));
    }
  });

  it('faces outwards: no triangle is wound against its normals', () => {
    for (const id of ['sedan', 'suv', 'smallvan', 'zhiguli']) {
      const t = lod.perType[lod.index[BODY_INDEX[id]]];
      let flipped = 0;
      for (let q = 0; q < t.tris; q++) {
        const o = q * 9;
        const ax = t.pos[o + 3] - t.pos[o];
        const ay = t.pos[o + 4] - t.pos[o + 1];
        const az = t.pos[o + 5] - t.pos[o + 2];
        const bx = t.pos[o + 6] - t.pos[o];
        const by = t.pos[o + 7] - t.pos[o + 1];
        const bz = t.pos[o + 8] - t.pos[o + 2];
        const gx = ay * bz - az * by;
        const gy = az * bx - ax * bz;
        const gz = ax * by - ay * bx;
        if (Math.hypot(gx, gy, gz) < 1e-9) continue;
        const d = gx * (t.nrm[o] + t.nrm[o + 3] + t.nrm[o + 6]) + gy * (t.nrm[o + 1] + t.nrm[o + 4] + t.nrm[o + 7]) + gz * (t.nrm[o + 2] + t.nrm[o + 5] + t.nrm[o + 8]);
        if (d < 0) flipped++;
      }
      expect(flipped, id).toBe(0);
    }
  });

  it('has what one sees at two metres: a round tyre, an open wheel with a disc behind it, wipers, a pipe', () => {
    const b = BODY[BODY_INDEX.sedan];
    const t = lod.perType[lod.index[BODY_INDEX.sedan]];
    const near = buildBody(b, LOD_DEFS[0]);
    const count = (g, test) => {
      let n = 0;
      for (let v = 0; v < g.code.length; v += 3) if (test(g.code[v] % 16, g.code[v] >= 16, g.pos[v * 3 + 1], g.pos[v * 3 + 2])) n++;
      return n;
    };
    // the wheels: more of everything, and parts the nearest level has not (barrel: trim, disc: chrome, both on a wheel)
    expect(count(t, (m, w) => w && m === MAT.TYRE)).toBeGreaterThan(count(near, (m, w) => w && m === MAT.TYRE) * 2);
    expect(count(t, (m, w) => w && m === MAT.TRIM)).toBeGreaterThan(100);
    expect(count(t, (m, w) => w && m === MAT.CHROME)).toBeGreaterThan(50);
    expect(count(near, (m, w) => w && m === MAT.CHROME)).toBe(0);
    // the pipe: chrome off the wheels, low at the rear
    expect(count(t, (m, w, y, z) => !w && m === MAT.CHROME && y < b.gc + 0.14 && z > b.L / 2 - 0.3)).toBeGreaterThan(10);
    // the wipers: black trim standing on the screen
    const cowl = 1.42 - b.L / 2;
    expect(count(t, (m, w, y, z) => !w && m === MAT.TRIM && y > 0.95 && y < 1.35 && z > cowl - 0.1 && z < cowl + 0.7)).toBeGreaterThan(count(near, (m, w, y, z) => !w && m === MAT.TRIM && y > 0.95 && y < 1.35 && z > cowl - 0.1 && z < cowl + 0.7) + 20);
  });

  it('is deterministic', () => {
    const a = buildClose(BODY[BODY_INDEX.crossover]);
    const b = buildClose(BODY[BODY_INDEX.crossover]);
    expect(a.tris).toBe(b.tris);
    expect(Array.from(a.pos.slice(0, 600))).toEqual(Array.from(b.pos.slice(0, 600)));
    expect(Array.from(a.code.slice(0, 600))).toEqual(Array.from(b.code.slice(0, 600)));
  });

  it('packs its blocks with half-float normals and the index of the types', () => {
    const p = packCloseLod(lod, 512);
    expect(p.types).toBe(lod.perType.length);
    expect(p.index).toEqual(lod.index);
    expect(p.pos).toBeInstanceOf(Float32Array);
    expect(p.nrm).toBeInstanceOf(Uint16Array);
    expect(p.nrm.length).toBe(p.pos.length);
    expect(p.pos.length).toBe(512 * p.rows * p.types * 4);
    // half floats: exact for the simple values, within a thousandth for a normal
    expect(toHalf(0)).toBe(0);
    expect(toHalf(1)).toBe(0x3c00);
    expect(toHalf(-1)).toBe(0xbc00);
    expect(toHalf(0.5)).toBe(0x3800);
    const fromHalf = (h) => {
      const s = h & 0x8000 ? -1 : 1;
      const e = (h >> 10) & 31;
      const m = h & 1023;
      return s * (e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15));
    };
    const k = lod.index[BODY_INDEX.sedan];
    const t = lod.perType[k];
    const base = k * p.rows * 512 * 4;
    for (let v = 0; v < 900; v += 7) for (let c = 0; c < 3; c++) expect(fromHalf(p.nrm[base + v * 4 + c])).toBeCloseTo(t.nrm[v * 3 + c], 3);
    expect(p.pos[base + 3]).toBe(t.code[0]);
  });

  it('builds in the worker task', () => {
    const r = workerBuildClose({ width: 512 });
    expect(r.lod.name).toBe('close');
    expect(r.lod.width).toBe(512);
    expect(r.lod.index.length).toBe(BODY.length);
    expect(r.ms).toBeGreaterThan(0);
  });
});

describe('which vehicles get the close-up level', () => {
  it('the nearest few of those offered, whatever the order', () => {
    const near = new Nearest(16);
    near.reset(4);
    const d = [9, 2, 30, 4, 1, 25, 3, 8];
    d.forEach((d2, i) => near.offer(d2, 'row', i));
    expect(near.n).toBe(4);
    expect(Array.from(near.d.slice(0, 4))).toEqual([1, 2, 3, 4]);
    for (let i = 0; i < d.length; i++) expect(near.has('row', i)).toBe(d[i] <= 4);
    expect(near.has('other', 1)).toBe(false);
    // fewer candidates than room: all of them
    near.reset(10);
    near.offer(5, 'a', 0);
    near.offer(1, 'b', 0);
    expect(near.n).toBe(2);
    expect(near.has('a', 0) && near.has('b', 0)).toBe(true);
    // none when the level is off or full
    near.reset(0);
    near.offer(1, 'a', 0);
    expect(near.n).toBe(0);
    expect(near.has('a', 0)).toBe(false);
    // never more than it was made for
    near.reset(99);
    expect(near.max).toBe(16);
  });

  const u = { value: 0 };
  const ctx = { env: { uniforms: { uTime: u, uNight: u, uWetness: u } } };
  const flat = (name, types, extra = {}) => ({ name, vertices: 3, width: 3, rows: 1, types, pos: new Float32Array(12 * types), nrm: new Float32Array(12 * types), tris: new Array(types).fill(1), ...extra });
  const look = (id) => ({ type: BODY_INDEX[id], colour: 0xffffff, accent: 0, livery: 0, metallic: false, dirt: 0 });

  it('a close-up vehicle is drawn once there and leaves a stand-in at the nearest level for its shadow', () => {
    const batch = new VehicleBatch(ctx, [flat('near', BODY.length), flat('mid', BODY.length), flat('far', BODY.length)], { capacity: [8, 8, 8], atlas: null });
    // no close-up level yet: the caller falls back to level 0
    expect(batch.addClose(0, 0, 0, 0, 0, 0, look('sedan'), 0.5, 0, 0, 0)).toBe(false);
    const index = BODY.map((b) => (hasClose(b) ? 1 : -1));
    let k = 0;
    for (let i = 0; i < index.length; i++) if (index[i] >= 0) index[i] = k++;
    const mesh = batch.setClose(flat('close', k, { index }), 3);
    expect(mesh.castShadow).toBe(false);
    expect(batch.meshes).toContain(mesh);
    expect(mesh.material.defines.VV_CLOSE).toBe(1);
    expect(batch.lods[0].mesh.material.defines.VV_CLOSE).toBeUndefined();
    expect(batch.lods.length).toBe(3);

    batch.beginStatic();
    expect(batch.addClose(1, 0, 0, 0, 0, 0, look('crossover'), 0.5, 0, 0, 0)).toBe(true);
    batch.endStatic();
    batch.beginDynamic();
    expect(batch.addClose(2, 0, 0, 0, 0, 0, look('zhiguli'), 0.5, 0, 0, 0)).toBe(true);
    // a machine without a close-up model
    expect(batch.closeRoom(BODY_INDEX.washer)).toBe(false);
    expect(batch.addClose(3, 0, 0, 0, 0, 0, look('washer'), 0.5, 0, 0, 0)).toBe(false);
    expect(batch.add(0, 3, 0, 0, 0, 0, 0, look('washer'), 0.5, 0, 0, 0)).toBe(true);
    expect(batch.addClose(4, 0, 0, 0, 0, 0, look('sedan'), 0.5, 0, 0, 0)).toBe(true);
    // full
    expect(batch.closeRoom(BODY_INDEX.sedan)).toBe(false);
    expect(batch.addClose(5, 0, 0, 0, 0, 0, look('sedan'), 0.5, 0, 0, 0)).toBe(false);
    batch.endDynamic();

    expect(batch.closeCount()).toBe(3);
    expect(batch.counts()).toEqual([4, 0, 0]);
    expect(mesh.count).toBe(3);
    const c = batch.close;
    const n = batch.lods[0];
    // the close-up instance names its block of geometry; the stand-in is flagged and keeps the type
    expect(c.move[0 * 4 + 2]).toBe(index[BODY_INDEX.crossover] + 1);
    expect(c.move[1 * 4 + 2]).toBe(index[BODY_INDEX.zhiguli] + 1);
    expect(c.move[0 * 4 + 3]).toBe(0);
    expect(Array.from({ length: 4 }, (_, i) => n.move[i * 4 + 3])).toEqual([1, 1, 0, 1]);
    expect(Array.from({ length: 4 }, (_, i) => n.move[i * 4 + 2])).toEqual([0, 0, 0, 0]);
    expect(n.body[0]).toBe(BODY_INDEX.crossover);
    expect(n.matrices[12]).toBe(1);
    expect(c.matrices[12]).toBe(1);
    // the next frame keeps the parked one and starts the moving ones afresh
    batch.beginDynamic();
    batch.endDynamic();
    expect(batch.closeCount()).toBe(1);
    expect(batch.counts()).toEqual([1, 0, 0]);
    batch.dispose();
  });

  it('without shadows the stand-in is still there, for the reflection in the water', () => {
    const batch = new VehicleBatch(ctx, [flat('near', BODY.length)], { capacity: [8], atlas: null, shadows: false });
    const index = BODY.map((b, i) => (hasClose(b) ? i : -1));
    const mesh = batch.setClose(flat('close', BODY.length, { index }), 4);
    batch.beginStatic();
    batch.endStatic();
    batch.beginDynamic();
    expect(batch.addClose(1, 0, 0, 0, 0, 0, look('sedan'), 0.5, 0, 0, 0)).toBe(true);
    batch.endDynamic();
    expect(batch.closeCount()).toBe(1);
    expect(batch.counts()).toEqual([1]);
    expect(batch.lods[0].move[3]).toBe(1);
    // the water leaves the close-up level out of its pass and has the stand-ins drawn whole
    expect(mesh.userData.noWaterReflection).toBe(true);
    const near = batch.lods[0].mesh;
    const u = near.material.userData.vvUniforms || batch._shared;
    near.onBeforeRender(null, null, { userData: { waterReflection: true } });
    expect(batch._shared.uVStandIn.value).toBe(1);
    near.onBeforeRender(null, null, { userData: {} });
    expect(batch._shared.uVStandIn.value).toBe(0);
    expect(u).toBeTruthy();
    batch.dispose();
  });

  it('the shader hides the stand-in in the picture and draws it, shrunk, into the shadow maps', () => {
    expect(BATCH_SRC).toMatch(/#ifdef VV_DEPTH\s+if \(aVMove\.w > 0\.5\) \{ p\.x \*= 0\.93;/);
    expect(BATCH_SRC).toMatch(/#else\s+if \(aVMove\.w > 0\.5 && uVStandIn < 0\.5\) p = vec3\(0\.0\);/);
  });
});
