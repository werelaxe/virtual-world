/**
 * The kerbs of the canal embankments (docs/style/street.md 2.2, "Canal embankments"): both kerbs lined with parked cars
 * whatever the tier of the street, by a rule of the city (`parking.lined` of src/cities/spb/parking.js) that the shared
 * code asks at run time (src/sim/traffic/parked.js `parkingRows`, clock.js `kerbOccupancy`). No new bake of the map.
 * A row that the rule adds stands half on the pavement, so its cars keep off the narrow footway by the railing of the
 * water (`opts.shore` of `parkedOnEdge`, which the traffic system fills from the shore field of the water).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { useCity, theCity } from '../src/cities/index.js';
import { parkingRows, parkedOnEdge, REC, P } from '../src/sim/traffic/parked.js';
import { kerbOccupancy, streetTier } from '../src/sim/traffic/clock.js';
import { BODY } from '../src/sim/vehicles/catalog.js';

let g;
beforeAll(async () => {
  await useCity('spb');
  const bytes = readFileSync(new URL('../public/data/spb/nav.vwz', import.meta.url));
  const text = bytes[0] === 0x1f ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
  g = createNav(buildNav(JSON.parse(text))).streets;
}, 120000);

/** Driven edges of a street inside a box of world metres. */
function edgesOf(name, x0, x1, z0, z1) {
  const out = [];
  for (let e = 0; e < g.edgeCount; e++) {
    if (g.nameOf(e) !== name || g.deLanes[2 * e] + g.deLanes[2 * e + 1] === 0) continue;
    const x = (g.nodeX[g.edgeA[e]] + g.nodeX[g.edgeB[e]]) / 2, z = (g.nodeZ[g.edgeA[e]] + g.nodeZ[g.edgeB[e]]) / 2;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) out.push(e);
  }
  return out;
}

describe('parked cars on the canal embankments', () => {
  it('the city names the lined embankments, and not the through roads', () => {
    const { lined } = theCity().parking;
    for (const n of ['набережная канала Грибоедова', 'набережная реки Мойки', 'набережная реки Фонтанки', 'набережная Крюкова канала']) expect(lined(n)).toBeGreaterThan(0.85);
    for (const n of ['Дворцовая набережная', 'набережная Обводного канала', 'Невский проспект', 'Итальянская улица', '']) expect(lined(n)).toBe(0);
    // the share is the city's, whatever the tier (the Griboedov embankment is a show street: tier A, 12 % elsewhere)
    expect(kerbOccupancy('A', 'набережная канала Грибоедова', true)).toBeGreaterThan(0.85);
    expect(kerbOccupancy('A', 'Малая Конюшенная улица', true)).toBeLessThan(0.2);
    expect(kerbOccupancy('A', 'Невский проспект', true)).toBe(0);
  });

  it('both kerbs of the Griboedov embankment between Nevsky and the Italian bridge carry a row, clear of the lane', () => {
    // the east bank from the Savior down to Nevsky (world metres: x east, z south)
    const edges = edgesOf('набережная канала Грибоедова', 560, 700, -180, 400);
    expect(edges.length).toBeGreaterThan(5);
    let len = 0, cars = 0, two = 0;
    const out = new Float32Array(600 * REC);
    for (const e of edges) {
      expect(streetTier(g, e)).toBe('A');
      const rows = parkingRows(g, e);
      if (rows.length === 2) two++;
      const w = g.edgeWidth[e];
      for (const r of rows) {
        if (!r.lined) continue;
        expect(r.half).toBe(true);
        // its outer wheels on the pavement, at most 1.6 m of the car beyond the kerb
        expect(Math.abs(r.offset)).toBeGreaterThanOrEqual(w / 2 + 0.35 - 1e-6);
        expect(Math.abs(r.offset)).toBeLessThanOrEqual(w / 2 + 0.7 + 1e-6);
        // clear of a car in the nearest lane: 0.9 + 0.9 m of bodies and 0.15 m of air between the centre lines
        const de = r.side > 0 ? 2 * e : 2 * e + 1, lanes = g.deLanes[de];
        const centre = lanes > 0 ? g.laneOffset(de, lanes - 1) : -g.laneOffset(de ^ 1, 0);
        expect(Math.abs(r.offset) - centre).toBeGreaterThanOrEqual(1.95 - 1e-6);
      }
      const n = parkedOnEdge(g, e, { dayOfYear: 172 }, out, 0, 600);
      for (let k = 0; k < n; k++) expect(BODY[out[k * REC + P.TYPE]]).toBeTruthy();
      cars += n;
      len += g.edgeLen[e];
    }
    expect(two).toBeGreaterThan(edges.length * 0.6);
    // nose to tail at both kerbs: a car every 6 m or so of each row where rows can stand (corners, bridges and bends
    // cut out); before the rule this stretch held about 2 cars per 100 m
    expect((cars / len) * 100).toBeGreaterThan(14);
    expect((cars / len) * 100).toBeLessThan(36);
    // the setting scales it, down to nothing
    let none = 0;
    for (const e of edges) none += parkedOnEdge(g, e, { dayOfYear: 172, density: 0 }, out, 0, 600);
    expect(none).toBe(0);
  });

  it('keeps the added row off the footway by the railing: no car of it within 2.2 m of the water', () => {
    const edges = edgesOf('набережная канала Грибоедова', 560, 700, -180, 400);
    const out = new Float32Array(600 * REC);
    let free = 0, wet = 0, dry = 0, asked = 0;
    for (const e of edges) {
      free += parkedOnEdge(g, e, { dayOfYear: 172 }, out, 0, 600);
      // water one metre from every car of an added row: none of them stands; the rows of the map stay
      wet += parkedOnEdge(g, e, { dayOfYear: 172, shore: () => (asked++, -1) }, out, 0, 600);
      // no water anywhere near: as without the question
      dry += parkedOnEdge(g, e, { dayOfYear: 172, shore: () => -15 }, out, 0, 600);
    }
    expect(asked).toBeGreaterThan(20);
    expect(dry).toBe(free);
    expect(wet).toBeLessThan(free * 0.75);
    expect(wet).toBeGreaterThan(free * 0.25);
  });

  it('is the same every time (the cars come from the geometry and the name)', () => {
    const e = edgesOf('набережная канала Грибоедова', 560, 700, -180, 400)[2];
    const a = new Float32Array(200 * REC), b = new Float32Array(200 * REC);
    const n = parkedOnEdge(g, e, { dayOfYear: 172 }, a, 0, 200);
    expect(parkedOnEdge(g, e, { dayOfYear: 172 }, b, 0, 200)).toBe(n);
    expect(Array.from(a.subarray(0, n * REC))).toEqual(Array.from(b.subarray(0, n * REC)));
  });
});
