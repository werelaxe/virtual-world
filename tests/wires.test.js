import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { ShaderLib } from 'three';
import { contactLines, contactWires, linesForTile } from '../src/world/wires/contact.js';
import { WIRE, WIRE_STYLE, WIRE_KIND_COUNT, CONTACT_HEIGHT, PAIR_SPACING, festive } from '../src/world/wires/kinds.js';
import { WireBatch } from '../src/world/wires/batch.js';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';

/** A stand-in nav graph: straight edges along x, one lane each way, at roadway height 0. */
function fakeGraph(edges) {
  return {
    edgeCount: edges.length,
    lanes: () => 2,
    laneOffset: (de, lane) => 1.75 + lane * 3.5,
    polylineSize: (de, step) => Math.floor(edges[de >> 1] / step) + 1,
    polyline(de, off, out, mode, step) {
      const len = edges[de >> 1];
      const n = Math.floor(len / step) + 1;
      const dir = de & 1 ? -1 : 1;
      for (let k = 0; k < n; k++) {
        const s = Math.min(len, k * step);
        out[k * 3] = dir > 0 ? s : len - s;
        out[k * 3 + 1] = 0;
        // to the right of the direction of travel (south of an eastbound edge)
        out[k * 3 + 2] = 100 + dir * off;
      }
      return n;
    },
  };
}

function fakeNav() {
  const streets = fakeGraph([120, 80]);
  const tram = fakeGraph([60]);
  return {
    empty: false,
    transit: {
      graphs: { streets, tram },
      routes: [
        { type: 'trolleybus', graph: 'streets', runs: [{ des: [0, 1] }] },
        { type: 'bus', graph: 'streets', runs: [{ des: [2] }] },
        { type: 'tram', graph: 'tram', runs: [{ des: [0] }] },
      ],
    },
  };
}

describe('wires: contact lines', () => {
  it('runs a trolleybus pair over the kerb lane of every wired edge and a tram wire over every track', () => {
    const C = contactLines(fakeNav(), { tileSize: 250, step: 4 });
    const pairs = C.lines.filter((l) => l.pair);
    const trams = C.lines.filter((l) => !l.pair);
    expect(pairs.length).toBe(2); // both directions of edge 0, not the bus-only edge
    expect(trams.length).toBe(1);
    for (const l of C.lines) for (let k = 1; k < l.pts.length; k += 3) expect(l.pts[k]).toBeCloseTo(CONTACT_HEIGHT, 5);
    // over the kerb lane (lane 1 of 2): 5.25 m from the axis
    expect(pairs[0].pts[2]).toBeCloseTo(100 + 5.25, 5);
    // exactly one direction of a street seeds span stations
    expect(pairs.filter((l) => l.primary).length).toBe(1);
    // memoised per nav object
    const nav = fakeNav();
    expect(contactLines(nav)).toBe(contactLines(nav));
  });

  it('indexes the lines by tile and packs them for the worker', () => {
    const C = contactLines(fakeNav(), { tileSize: 250 });
    // the lines run at north = -100: tile j = -1
    const packed = linesForTile(C, 0, -1);
    expect(packed).not.toBeNull();
    expect(packed.offs.length).toBe(packed.pair.length + 1);
    expect(packed.pts.length).toBe(packed.offs[packed.offs.length - 1] * 3);
    expect(linesForTile(C, 5, 5)).toBeNull();
    // the 40 m margin reaches into the neighbour tile
    expect(linesForTile(C, 0, 0)).toBeNull();
    expect(linesForTile(C, -1, -1)).not.toBeNull();
  });

  it('hangs the two wires of a pair 0.52 m apart, sagging between the hangers', () => {
    const C = contactLines(fakeNav(), { tileSize: 250, step: 2 });
    const W = contactWires(C, { bay: 30, sag: 0.1 });
    const pair = W.find((w) => w.wires.length === 2);
    const [a, b] = pair.wires;
    for (let k = 0; k < a.length; k += 3) {
      expect(Math.hypot(a[k] - b[k], a[k + 2] - b[k + 2])).toBeCloseTo(PAIR_SPACING, 4);
      expect(a[k + 1]).toBeCloseTo(b[k + 1], 6);
      expect(a[k + 1]).toBeLessThanOrEqual(CONTACT_HEIGHT + 1e-5);
      expect(a[k + 1]).toBeGreaterThanOrEqual(CONTACT_HEIGHT - 0.1 - 1e-5);
    }
    let lowest = Infinity;
    for (let k = 1; k < a.length; k += 3) lowest = Math.min(lowest, a[k]);
    expect(lowest).toBeLessThan(CONTACT_HEIGHT - 0.09);
    expect(W.find((w) => w.wires.length === 1)).toBeTruthy();
  });

  it('is empty without a nav', () => {
    expect(contactLines(null).lines).toEqual([]);
    expect(contactWires({ lines: [] })).toEqual([]);
  });
});

describe('wires: kinds and renderer', () => {
  it('styles every kind with a thin dark wire', () => {
    expect(WIRE_STYLE.length).toBe(WIRE_KIND_COUNT);
    for (const s of WIRE_STYLE) {
      expect(s.radius).toBeGreaterThan(0.001);
      expect(s.radius).toBeLessThan(0.015);
    }
    expect(Object.keys(WIRE).length).toBe(WIRE_KIND_COUNT);
    // the light strings hang only from 1 December to 15 January
    expect(festive(335)).toBe(true);
    expect(festive(350)).toBe(true);
    expect(festive(10)).toBe(true);
    expect(festive(16)).toBe(false);
    expect(festive(172)).toBe(false);
  });

  it('builds a lit, transparent ribbon batch that grows on demand', () => {
    const b = new WireBatch({}, { segments: 6, capacity: 2 });
    expect(b.geom.index.count).toBe(6 * 2 * 2 * 3);
    expect(b.trianglesPer).toBe(24);
    b.begin();
    for (let k = 0; k < 5; k++) b.add(0, 6, 0, 10, 6, k, 0.2, WIRE.SPAN);
    b.end();
    expect(b.count).toBe(5);
    expect(b.capacity).toBeGreaterThanOrEqual(5);
    expect(b.geom.instanceCount).toBe(5);
    expect(b.a[4 * 4 + 3]).toBeCloseTo(0.2, 6);
    expect(b.b[4 * 4 + 2]).toBe(4);
    expect(b.material.isMeshStandardMaterial).toBe(true);
    expect(b.material.transparent).toBe(true);
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    b.material.onBeforeCompile(shader, null);
    expect(shader.vertexShader).toContain('wirePlace(wireP, objectNormal)');
    expect(shader.fragmentShader).toContain('diffuseColor.a *= vWireAlpha');
    // every quad of the ribbon turns the same face to the camera (counter-clockwise in (t, across))
    const idx = b.geom.index.array;
    const aw = b.geom.attributes.aWire.array;
    for (let t = 0; t < idx.length; t += 3) {
      const [p, q, r] = [idx[t], idx[t + 1], idx[t + 2]].map((v) => [aw[v * 2], aw[v * 2 + 1]]);
      const cross = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      expect(cross).toBeLessThan(0);
    }
    b.dispose();
  });
});

const NAV = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));

describe.skipIf(!existsSync(NAV))('wires: the real city', () => {
  let nav;
  beforeAll(() => {
    const bytes = readFileSync(NAV);
    const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
    nav = createNav(buildNav(JSON.parse(text)));
  }, 60000);

  it('wires Nevsky for the trolleybuses and the tram tracks for the trams', () => {
    const C = contactLines(nav, { tileSize: 250 });
    const pairs = C.lines.filter((l) => l.pair);
    const trams = C.lines.filter((l) => !l.pair);
    expect(pairs.length).toBeGreaterThan(50);
    expect(trams.length).toBeGreaterThan(50);
    // a pair over Nevsky by the Kazan Cathedral (world x 600-700, z 400-440)
    const onNevsky = pairs.some((l) => {
      for (let k = 0; k < l.pts.length; k += 3) if (l.pts[k] > 600 && l.pts[k] < 700 && l.pts[k + 2] > 395 && l.pts[k + 2] < 445) return true;
      return false;
    });
    expect(onNevsky).toBe(true);
    for (const l of C.lines.slice(0, 200)) {
      for (let k = 0; k < l.pts.length; k++) expect(Number.isFinite(l.pts[k])).toBe(true);
      // 5.8 m above the roadway (bridges lift it)
      for (let k = 1; k < l.pts.length; k += 3) expect(l.pts[k]).toBeGreaterThan(CONTACT_HEIGHT - 3);
    }
  });
});
