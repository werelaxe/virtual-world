// The light of the night: columns of the lamps on the water, the glow of floodlit fronts on the ground before them.
import { describe, it, expect } from 'vitest';
import { LampColumns, lampsByWater, BINS, PER_BIN, BANK } from '../src/world/water/lampColumns.js';
import { cutRays, frontSources, frontStep, FrontLight, FRONT_RANGE } from '../src/world/landmark/frontLight.js';
import { LIGHT_STRIDE, RAYS } from '../src/world/lamps/catalog.js';
import { FLOOD_CAP, FLOOD_GAIN } from '../src/world/landmark/material.js';

/** Lights of a tile: x, y, z, R, I, group, threshold, flags. */
const lights = (list) => new Float32Array(list.flatMap(([x, y, z, I = 294, g = 0, thr = 0]) => [x, y, z, 42, I, g, thr, 0]));
// a canal 24 m wide along x, its axis at z = 0
const shore = (x, z) => 12 - Math.abs(z);

describe('lamp columns on the water', () => {
  it('takes the street lamps by the water, not those behind the houses nor a flood over a door', () => {
    expect(LIGHT_STRIDE).toBe(8);
    const own = lampsByWater(lights([[0, 8, 14], [30, 8, -14], [0, 8, 12 + BANK + 5], [5, 3, 13, 20]]), shore);
    expect(own.length / 6).toBe(2);
    expect([own[0], own[1], own[2]]).toEqual([0, 8, 14]);
  });

  it('puts every lamp in its compass sector, the nearest first, and keeps the nearest few', () => {
    const c = new LampColumns();
    const row = []; // along +x from the camera: all in one sector
    for (let k = 0; k < 7; k++) row.push([140 - 20 * k, 8, 0.4]);
    const lamps = { version: 1, tiles: new Map([['a', { lights: lights(row) }], ['b', { lights: lights([[0, 8, 14]]) }]]) };
    const on = c.update({ x: 0, y: 1, z: 0 }, 1, lamps, () => 5);
    expect(on).toBe(1);
    const texel = (bin, k) => Array.from(c.data.subarray((k * BINS + bin) * 4, (k * BINS + bin) * 4 + 4));
    expect([0, 1, 2, 3].map((k) => texel(0, k)[0])).toEqual([20, 40, 60, 80]);
    // +z is a quarter of the circle on (atan(z, x), as in the shader)
    expect(texel(BINS / 4, 0).slice(0, 3)).toEqual([0, 8, 14]);
    expect(texel(BINS / 4, 1)[3]).toBe(0);
    // a near lamp also stands in the sectors its column reaches into, a far one in the next
    expect(texel(BINS / 4 + 4, 0)[2]).toBe(14);
    expect(texel(BINS / 4 + 5, 0)[3]).toBe(0);
    expect(texel(BINS - 1, 0)[0]).toBe(20);
    // colours lie PER_BIN rows below
    expect(c.data[((PER_BIN * BINS + BINS / 4) * 4)]).toBeGreaterThan(0.5);
  });

  it('is off by day, without lamps and until the shore is known, and sorts again only when something changed', () => {
    const c = new LampColumns();
    const lamps = { version: 1, tiles: new Map([['a', { lights: lights([[40, 8, 14]]) }]]) };
    const cam = { x: 0, y: 1, z: 0 };
    expect(c.update(cam, 0, lamps, shore)).toBe(0);
    expect(c.update(cam, 1, null, shore)).toBe(0);
    expect(c.update(cam, 1, lamps, null)).toBe(0);
    c.update(cam, 1, lamps, shore);
    const v = c.texture.version;
    c.update(cam, 1, lamps, shore);
    expect(c.texture.version).toBe(v);
    c.update({ x: 3, y: 1, z: 0 }, 1, lamps, shore);
    expect(c.texture.version).toBe(v + 1);
    lamps.tiles.clear();
    lamps.version++;
    expect(c.update(cam, 1, lamps, shore)).toBe(0);
  });
});

describe('the glow of floodlit fronts', () => {
  const box = (e0, n0, e1, n1, h) => ({ h, mh: 0, ring: [[e0, n0], [e1, n0], [e1, n1], [e0, n1]] });

  it('hangs a row of sources before every outer wall, open only to the outside', () => {
    const s = frontSources([box(0, 0, 100, 40, 20)]);
    const step = frontStep(20);
    expect(s.length).toBeGreaterThanOrEqual(Math.floor(280 / step) - 1);
    expect(s.length).toBeLessThanOrEqual(Math.ceil(280 / step) + 1);
    const south = s.filter((o) => o.z > 0); // north n = 0 side: world z = -n
    expect(south.length).toBeGreaterThan(3);
    for (const o of south) {
      expect(o.rays.length).toBe(RAYS);
      expect(o.rays[RAYS / 2]).toBeGreaterThan(200); // south, away from the wall
      expect(o.rays[0]).toBe(0); // north, into the house
      expect(o.y).toBeGreaterThan(10);
    }
    // the turn of the ring does not matter
    const back = frontSources([{ h: 20, ring: box(0, 0, 100, 40, 20).ring.slice().reverse() }]);
    expect(back.filter((o) => o.z > 0).length).toBeGreaterThan(3);
  });

  it('leaves out party walls, low walls and parts high over the ground', () => {
    const one = frontSources([box(0, 0, 60, 40, 20)]).length;
    const two = frontSources([box(0, 0, 60, 40, 20), box(60, 0, 120, 40, 20)]);
    expect(two.length).toBeLessThan(2 * one);
    expect(two.some((o) => Math.abs(o.x - 60) < 2 && -o.z > 3 && -o.z < 37)).toBe(false);
    expect(frontSources([box(0, 0, 60, 40, 4)])).toEqual([]);
    expect(frontSources([{ ...box(0, 0, 60, 40, 20), mh: 12 }])).toEqual([]);
    expect(frontSources(undefined)).toEqual([]);
  });

  it('stops at the house across the street, and stays dark inside the neighbour', () => {
    const o = frontSources([box(0, 0, 100, 40, 20)]).find((s) => s.z > 0 && Math.abs(s.x - 50) < 12);
    const across = (ax, az, bx, bz) => az < 30 && bz >= 30; // a long wall 30 m south
    const out = new Uint8Array(RAYS);
    expect(cutRays(o, across, out)).toBe(true);
    const reach = (out[RAYS / 2] / 255) * o.radius;
    expect(o.z + reach).toBeGreaterThan(29);
    expect(o.z + reach).toBeLessThan(32.5);
    expect(out[0]).toBe(0);
    expect(cutRays(o, across, out)).toBe(false);

    const made = [];
    const light = { addSource: (p) => { const h = { p: { ...p }, update(q) { Object.assign(h.p, q); }, remove() {} }; made.push(h); return h; } };
    const m = { meta: { flood: {} }, sidecar: { volumes: [box(0, 0, 60, 40, 20)] }, distance: 10 };
    const world = { tiles: { query: { T: 250, reach: new Map(), version: 1 } }, ground: { heightAt: (x) => (x > 60 ? 18 : 0.15) } };
    const f = new FrontLight();
    for (let i = 0; i < 200 && (i < 2 || f.casting); i++) f.update(light, [m], 1, world);
    expect(f.casting).toBe(false);
    const east = made.filter((h) => h.p.x > 60);
    expect(east.length).toBeGreaterThan(0);
    expect(east.every((h) => h.p.intensity === 0)).toBe(true);
    expect(made.filter((h) => h.p.x < 60).every((h) => h.p.intensity > 0)).toBe(true);
  });

  it('comes and goes with the floodlights and with the distance', () => {
    const made = [];
    const light = { addSource: (p) => { const h = { p: { ...p }, gone: false, update(q) { Object.assign(h.p, q); }, remove() { h.gone = true; } }; made.push(h); return h; } };
    const m = { meta: { flood: { color: '#FFE2B8', strength: 0.5 } }, sidecar: { volumes: [box(0, 0, 60, 40, 20)] }, distance: 10 };
    const f = new FrontLight();
    f.update(light, [m], 0);
    expect(made.length).toBe(0);
    f.update(light, [m], 1);
    expect(f.count).toBe(made.length);
    expect(made[0].p.raw).toBe(true);
    const full = made[0].p.intensity;
    expect(full).toBeGreaterThan(0);
    f.update(light, [m], 0.5);
    expect(made[0].p.intensity).toBeCloseTo(full / 2, 6);
    m.distance = FRONT_RANGE * 2;
    f.update(light, [m], 1);
    expect(f.count).toBe(0);
    expect(made.every((h) => h.gone)).toBe(true);
    // a model without floodlights, or without outlines, lights nothing
    f.update(light, [{ meta: {}, sidecar: m.sidecar, distance: 0 }, { meta: m.meta, distance: 0 }], 1);
    expect(f.count).toBe(0);
  });
});

describe('floodlit stone', () => {
  it('stays under its cap, so that a lit wall keeps light and shade', () => {
    // a pale wall (albedo 0.6) at full weight, brightest at its foot (1.25)
    expect(0.6 * FLOOD_GAIN.wash * 0.93).toBeLessThan(0.75 * FLOOD_CAP.wash); // half-way up the wall
    // an aimed spot outshines the walls
    expect(FLOOD_CAP.spot).toBeGreaterThan(2 * FLOOD_CAP.wash);
  });
});
