/**
 * The horse tamers of the city: the four groups of P. K. Klodt on Anichkov Bridge (anichkov-bridge.js) and the marble
 * Dioscuri before the Manege (manege-dioscuri.js), sculpted by scripts/horse-tamers/ and baked into `.vws` files. The
 * files and their recipes, the models with and without them, the way every group faces, the pedestals and the terrace.
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildBridges } from '../src/world/bridges/build.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { openSculpt, decodeSculpt, fromBase64 } from '../src/world/landmark/sculptFormat.js';
import { toWorld, frameOf as landmarkFrame } from '../src/world/landmark/frame.js';
import { PEDESTALS as POSTS, POST, RAIL, RAILINGS } from '../src/world/embankments/rules.js';
import { railingPattern, patternGeometry, buildKit } from '../src/world/embankments/patterns.js';
import * as bridge from '../src/cities/spb/landmarks/anichkov-bridge.js';
import * as dioscuri from '../src/cities/spb/landmarks/manege-dioscuri.js';
import * as manege from '../src/cities/spb/landmarks/manege.js';
import { TERRACE, STEPS, FLANKS, DIOSCURI, PED } from '../src/cities/spb/landmarks/manege/plan.js';
import { makeGrid, rootsOf, sampleBand, closeBand, surfaceNets } from '../scripts/horse-tamers/lib/mesh.js';

vi.setConfig({ testTimeout: 120000 });

const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const DIR = fileURLToPath(new URL('../src/cities/spb/landmarks/', import.meta.url));
const FILES = [
  ...['walk', 'bridle', 'thrown', 'kneel'].map((n) => ({ dir: `${DIR}anichkov-bridge/sculpts/`, name: `klodt-${n}`, near: 67000, mid: 12500 })),
  ...['south', 'north'].map((n) => ({ dir: `${DIR}manege/sculpts/`, name: `dioscuri-${n}`, near: 61000, mid: 9500 })),
];
const read = async (f, level) => openSculpt(new Uint8Array(readFileSync(`${f.dir}${f.name}.${level}.vws`)));

describe('the caster', () => {
  it('closes the skin where the clay rises faster than its distance (the throat of a horse had a slot)', () => {
    // a ball whose field is five times as steep on one side
    const ball = (x, y, z) => { const d = Math.hypot(x, y, z) - 0.3; return d * (z > 0 ? 5 : 1); };
    const open = (m) => { const e = new Map(); for (let t = 0; t < m.idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = m.idx[t + k], b = m.idx[t + ((k + 1) % 3)], q = a < b ? `${a},${b}` : `${b},${a}`; e.set(q, (e.get(q) || 0) + 1); } return [...e.values()].filter((v) => v !== 2).length; };
    const grid = makeGrid([-0.4, -0.4, -0.4, 0.4, 0.4, 0.4], 0.01), blocks = sampleBand(ball, grid, rootsOf(grid));
    expect(open(surfaceNets(grid, blocks))).toBeGreaterThan(0);
    expect(closeBand(ball, grid, blocks)).toBeGreaterThan(0);
    expect(open(surfaceNets(grid, blocks))).toBe(0);
    expect(closeBand(ball, grid, blocks)).toBe(0);
  });
});

describe('the baked groups', () => {
  for (const f of FILES) {
    it(`${f.name}: every level is there, sound and within its budget`, async () => {
      const recipe = JSON.parse(readFileSync(`${f.dir}${f.name}.sculpt.json`, 'utf8'));
      expect(recipe.name).toBe(f.name);
      // the source is our own: a file of scripts/horse-tamers
      const src = recipe.source.split(' ')[0];
      expect(src.startsWith('scripts/horse-tamers/groups/')).toBe(true);
      expect(existsSync(fileURLToPath(new URL(`../${src}`, import.meta.url)))).toBe(true);
      const far = decodeSculpt(fromBase64((await import(/* @vite-ignore */ `${f.dir}${f.name}.far.js`)).default));
      const levels = { near: await read(f, 'near'), lite: await read(f, 'lite'), mid: await read(f, 'mid'), far };
      const max = { near: f.near, lite: 28000, mid: f.mid, far: 600 };
      for (const l in levels) {
        const { pos, nrm, idx, bounds } = levels[l];
        expect(idx.length / 3, l).toBeLessThanOrEqual(max[l]);
        expect(bounds[4], l).toBeGreaterThan(recipe.height - 0.06);
        expect(bounds[4], l).toBeLessThan(recipe.height + 0.06);
        // it stands on its slab: nothing far under it, something on it
        expect(bounds[1], l).toBeGreaterThan(-0.09);
        expect(bounds[1], l).toBeLessThan(0.03);
        let bad = 0;
        for (const v of pos) if (!Number.isFinite(v)) bad++;
        for (let i = 0; i < nrm.length; i += 3) if (Math.abs(Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) - 1) > 0.02) bad++;
        expect(bad, l).toBe(0);
      }
    });
  }
});

describe('Anichkov Bridge', () => {
  const at = (corner) => bridge.PEDESTALS.find((p) => p.corner === corner);
  it('turns the western pair west and the eastern pair east, the youths to the roadway', () => {
    for (const p of bridge.PEDESTALS) {
      const f = bridge.frameOf(p), a = (f.ry * Math.PI) / 180;
      // where the horse looks, in the model's frame (+z = east), and where the youth stands (local +x times side; +x = north)
      const east = Math.cos(a);
      expect(Math.sign(east), p.corner).toBe(p.corner[1] === 'E' ? 1 : -1);
      const youthNorth = Math.cos(a) * f.side;
      expect(Math.sign(youthNorth), p.corner).toBe(p.corner[0] === 'N' ? -1 : 1);
    }
    expect(at('NW').y).toBeGreaterThan(2);
  });

  it('has the youth of every group on the side the frame says', async () => {
    // below the withers and off the middle line there is more bronze on the side of the man
    const files = { NW: 'walk', SW: 'bridle', SE: 'thrown', NE: 'kneel' };
    for (const corner in files) {
      const { pos } = await read(FILES.find((f) => f.name === `klodt-${files[corner]}`), 'mid');
      const { side } = bridge.frameOf(at(corner));
      let man = 0, other = 0;
      for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] > 0.3 && pos[i + 1] < 1.4 && Math.abs(pos[i]) > 0.35) pos[i] * side > 0 ? man++ : other++;
      expect(man, corner).toBeGreaterThan(other * 1.2);
    }
  });

  it('wears the pedestal of the bridges layer as its skin', () => {
    expect(bridge.PED).toEqual(POSTS[POST.PED_HORSE]);
  });

  it('stands its granite posts in the line of the railing, over the piers', () => {
    // the railing of the bridges layer in the tile of the bridge (6, -3)
    const root = fileURLToPath(new URL('../public/data/spb/', import.meta.url)), m = JSON.parse(readFileSync(`${root}manifest.json`, 'utf8'));
    let raw = readFileSync(`${root}chunks/1_-1.vwz`);
    try { raw = gunzipSync(raw); } catch { /* plain JSON */ }
    const tile = JSON.parse(raw.toString('utf8')).tiles['6_-3'], T = m.tileSize;
    const out = buildBridges(tile, { i: 6, j: -3, tileSize: T, curbHeight: m.curbHeight, waterLevel: m.waterLevel, lod: 'near' }), B = out.bays;
    const b = out.bridges.find((q) => q.n === 'Аничков мост'), [e0, n0, e1, n1] = b.ax, L = Math.hypot(e1 - e0, n1 - n0);
    for (const p of bridge.PIER_POSTS) {
      let best = 9, y = 0;
      for (let k = 0; k < B.length; k += 8) {
        if (B[k + 6] !== RAIL.ANI) continue;
        const [x0, z0, x1, z1] = [B[k] + 6 * T, -B[k + 2] - 3 * T, B[k + 3] + 6 * T, -B[k + 5] - 3 * T], l = Math.hypot(x1 - x0, z1 - z0);
        const t = Math.max(0, Math.min(1, ((p.e - x0) * (x1 - x0) + (p.n - z0) * (z1 - z0)) / (l * l))), d = Math.hypot(x0 + (x1 - x0) * t - p.e, z0 + (z1 - z0) * t - p.n);
        if (d < best) { best = d; y = B[k + 1] + (B[k + 4] - B[k + 1]) * t; }
      }
      expect(best).toBeLessThan(0.06);
      expect(Math.abs(y - p.y)).toBeLessThan(0.05);
      const s = ((p.e - e0) * (e1 - e0) + (p.n - n0) * (n1 - n0)) / L;
      expect(b.piers.some((q) => s > q.a + 1 && s < q.b - 1)).toBe(true);
    }
  });

  it.each([['a light one', false, 10000], ['a close one', true, 44000]])('has the railing of seahorses and mermaids, %s, inside the bay', (_, close, most) => {
    const { clear, height, prims } = railingPattern(RAIL.ANI, close), casts = prims.filter((p) => p[0] === 'm');
    expect([clear, height]).toEqual([RAILINGS[RAIL.ANI].clear, RAILINGS[RAIL.ANI].ironH]);
    // two figures front and back, what they hold, four rosettes; twice
    expect(casts.length).toBe(18);
    const g = patternGeometry(prims);
    expect(g.triangles).toBeLessThan(most);
    expect(g.triangles).toBeGreaterThan(most * 0.8);
    for (const [, pos, nor, idx] of casts) {
      for (let i = 0; i < pos.length; i += 3) {
        expect(pos[i] > 0 && pos[i] < clear && pos[i + 1] > 0.2 && pos[i + 1] < height - 0.12 && Math.abs(pos[i + 2]) < 0.09).toBe(true);
        expect(Math.abs(Math.hypot(nor[i], nor[i + 1], nor[i + 2]) - 1)).toBeLessThan(1e-6);
      }
      // the faces look the way their normals do; the packing of the normals may turn a sliver
      let turned = 0;
      for (let k = 0; k < idx.length; k += 3) {
        const [a, b, c] = [idx[k] * 3, idx[k + 1] * 3, idx[k + 2] * 3], u = [0, 1, 2].map((q) => pos[b + q] - pos[a + q]), v = [0, 1, 2].map((q) => pos[c + q] - pos[a + q]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (n.reduce((s, w, q) => s + w * (nor[a + q] + nor[b + q] + nor[c + q]), 0) < 0) turned += Math.hypot(...n) / 2;
      }
      expect(turned).toBeLessThan(0.0002);
    }
    // the first panel is not the second
    const xs = (from, to) => casts.filter((p) => p[1][0] > from && p[1][0] < to).reduce((s, p) => s + p[3].length, 0);
    expect(xs(0, clear / 2)).not.toBe(xs(clear / 2, clear));
  });

  it('gives the close carving to this railing alone', () => {
    const { rails } = buildKit();
    for (const [type, r] of Object.entries(rails)) expect(!!r.close).toBe(Number(type) === RAIL.ANI);
    expect(rails[RAIL.ANI].close.triangles).toBeGreaterThan(rails[RAIL.ANI].triangles * 3);
  });

  it('keeps its budgets, says the words of the plaque, and stands without its files', async () => {
    const out = {};
    for (const lod of ['near', 'mid', 'far']) out[lod] = await buildLandmark({ city: 'spb', id: 'anichkov-bridge', lod, constants: CONST, collision: lod === 'near' });
    expect(out.near.missing).toEqual([]);
    expect(out.near.tris).toBeLessThan(300000);
    expect(out.near.tris).toBeGreaterThan(240000);
    expect(out.mid.tris).toBeLessThan(out.near.tris * 0.2);
    expect(out.far.tris).toBeLessThan(2500);
    const said = out.near.items.filter((i) => i.type === 'text').map((i) => i.text).join('|');
    expect(said).toContain('148478 СНАРЯДОВ');
    expect(said).toContain('1849');
    // the silhouette holds: the levels agree on the box of the four groups
    for (let i = 0; i < 6; i++) {
      expect(Math.abs(out.mid.bounds[i] - out.near.bounds[i])).toBeLessThan(0.08);
      expect(Math.abs(out.far.bounds[i] - out.near.bounds[i])).toBeLessThan(0.15);
    }
    const gone = await buildLandmark({ city: 'spb', id: 'anichkov-bridge', lod: 'near', constants: CONST, read: async () => null });
    expect(gone.missing.length).toBe(4);
    expect(gone.main.triangles).toBeGreaterThan(20000);
    expect(gone.bounds[4]).toBeGreaterThan(4.5);
  });
});

describe('the Dioscuri before the Manege', () => {
  it('stand where the map has them, on the terrace of the hall', () => {
    const hall = landmarkFrame(manege.meta, CONST), own = landmarkFrame(dioscuri.meta, CONST);
    // the two OSM nodes «Диоскур», planar metres
    const nodes = { south: [-674.36, -535.46], north: [-687.44, -513.92] };
    for (const k of ['south', 'north']) {
      const [x, z] = toWorld(hall, ...DIOSCURI[k]);
      expect(Math.hypot(x - nodes[k][0], -z - nodes[k][1]), k).toBeLessThan(0.15);
      const mid = [(DIOSCURI.south[0] + DIOSCURI.north[0]) / 2, (DIOSCURI.south[1] + DIOSCURI.north[1]) / 2];
      const [x2, z2] = toWorld(own, DIOSCURI[k][0] - mid[0], DIOSCURI[k][1] - mid[1]);
      expect(Math.hypot(x2 - x, z2 - z), k).toBeLessThan(0.01);
      // the whole pedestal is on its block
      const b = FLANKS[k === 'south' ? 0 : 1];
      expect(DIOSCURI[k][0] - PED.base / 2).toBeGreaterThan(b[0]);
      expect(DIOSCURI[k][0] + PED.base / 2).toBeLessThan(b[1]);
      expect(DIOSCURI[k][1] + PED.base / 2).toBeLessThan(b[3]);
    }
  });

  it('keep their budgets and are not twins', async () => {
    const out = {};
    for (const lod of ['near', 'mid', 'far']) out[lod] = await buildLandmark({ city: 'spb', id: 'manege-dioscuri', lod, constants: CONST });
    expect(out.near.missing).toEqual([]);
    expect(out.near.tris).toBeLessThan(130000);
    expect(out.mid.tris).toBeLessThan(out.near.tris * 0.2);
    expect(out.far.tris).toBeLessThan(1400);
    const top = TERRACE + PED.h + PED.slab;
    expect(out.near.bounds[4]).toBeGreaterThan(top + 3.4);
    expect(out.near.bounds[4]).toBeLessThan(dioscuri.meta.height + CONST.curbHeight);
    // turned round, the northern group is not the southern one: the men stand differently
    const [s, n] = [await read(FILES[4], 'mid'), await read(FILES[5], 'mid')];
    const cells = (m, mirror) => { const set = new Set(); for (let i = 0; i < m.pos.length; i += 3) set.add([mirror ? -m.pos[i] : m.pos[i], m.pos[i + 1], m.pos[i + 2]].map((v) => Math.round(v / 0.25)).join()); return set; };
    const a = cells(s, true), b = cells(n, false);
    let same = 0;
    for (const c of a) if (b.has(c)) same++;
    expect(same / Math.max(a.size, b.size)).toBeLessThan(0.8);
  });

  it('are reached by steps a walker can climb', () => {
    expect(TERRACE / STEPS.n).toBeLessThan(0.2);
    expect((STEPS.z1 - STEPS.z0) / STEPS.n).toBeGreaterThan(0.28);
  });
});
